'use strict';

const crypto = require('node:crypto');
const COOKIE = '__Host-altis_owner';
const PUBLISH_COOKIE = '__Host-altis_publish';
const LIFETIME = 8 * 60 * 60;
const MAX_BODY = 512;
const REPO = 'Maviyaa/car-app';
const FEED = 'https://api.github.com/repos/' + REPO + '/releases?per_page=100';
const validKey = key => typeof key === 'string' && /^[a-zA-Z0-9_-]{40,128}$/.test(key);
const digest = value => crypto.createHash('sha256').update(value, 'utf8').digest();

// A high-entropy owner key is used only at login. Derive a separate signing seed.
// The public deploy can verify sessions across function instances without retaining the key.
function signingKey(key) {
  const seed = crypto.hkdfSync('sha256', Buffer.from(key), Buffer.from('Altis Studio'),
    Buffer.from('owner-session-v1'), 32);
  // RFC 8410 Ed25519 PKCS#8 wrapper, supported by Node 22 and later.
  return crypto.createPrivateKey({format:'der',type:'pkcs8',key:Buffer.concat([
    Buffer.from('302e020100300506032b657004220420','hex'), Buffer.from(seed)
  ])});
}
function publicConfig(key) {
  if (!validKey(key)) throw new Error('Provide a random URL-safe owner key of at least 40 characters.');
  return {
    digest:digest(key).toString('hex'),
    sessionPublicKey:crypto.createPublicKey(signingKey(key)).export({format:'der',type:'spki'}).toString('base64url')
  };
}
let savedConfig;
function config() {
  if (savedConfig) return savedConfig;
  const value = process.env.ALTIS_OWNER_KEY;
  const cfg = value === undefined ? require('../lib/owner-public.json') : publicConfig(value);
  if (!/^[a-f0-9]{64}$/.test(cfg.digest)) throw new Error('Invalid configuration');
  const pub = crypto.createPublicKey({key:Buffer.from(cfg.sessionPublicKey,'base64url'),format:'der',type:'spki'});
  if (pub.asymmetricKeyType !== 'ed25519') throw new Error('Invalid configuration');
  savedConfig = {hash:Buffer.from(cfg.digest, 'hex'), pub};
  return savedConfig;
}

function now() { return Math.floor(Date.now() / 1000); }
function signable(host, ticket) {
  return Buffer.from(['altis-owner-v1', host.toLowerCase(), ticket].join('\n'));
}
function newSession() {
  return (now() + LIFETIME) + '.' + crypto.randomBytes(16).toString('base64url');
}
function loginTicket(host, key, ticket=newSession()) {
  return ticket + '.' + crypto.sign(null, signable(host,ticket), signingKey(key)).toString('base64url');
}
function readCookie(headers, name) {
  const pair=(headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));
  return pair ? pair.slice(name.length+1) : '';
}
function authorized(headers,pub){
  return verifyTicket(readCookie(headers,COOKIE),headers.host,pub);
}
function verifyTicket(token,host,pub) {
  if (!/^\d{10}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{86}$/.test(token)) return false;
  const [expires,nonce,sig] = token.split('.');
  const remaining = Number(expires) - now();
  if (remaining <= 0 || remaining > LIFETIME + 30) return false;
  const signature = Buffer.from(sig,'base64url');
  return signature.toString('base64url') === sig &&
    crypto.verify(null, signable(host,expires+'.'+nonce),pub,signature);
}
// The local publisher can verify an independent, scoped proof. The owner
// session itself and the GitHub credentials never cross origins.
function setSession(res, key, host) {
  const session=newSession();
  const cookie=(name,scope)=>name+'='+(key?loginTicket(scope,key,session):'')+
    '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(key?LIFETIME:0);
  res.setHeader('Set-Cookie',[cookie(COOKIE,host),cookie(PUBLISH_COOKIE,'publish@'+host)]);
}
function publishPermit(headers,pub){
  const proof=readCookie(headers,PUBLISH_COOKIE);
  const session=readCookie(headers,COOKIE);
  if(proof.split('.').slice(0,2).join('.')!==session.split('.').slice(0,2).join('.'))return null;
  return verifyTicket(proof,'publish@'+headers.host,pub)?proof:null;
}
function sameOrigin(headers) {
  const host = headers.host;
  if (!host || !/^[A-Za-z0-9.:[\]-]+$/.test(host)) return false;
  const site = headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  if (headers.origin === undefined) return true; // Native clients or same-origin GET.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  const origin = headers.origin.toLowerCase();
  return origin === 'https://'+host.toLowerCase() || (local && origin === 'http://'+host.toLowerCase());
}
async function readLogin(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) throw 415;
  if (Number(req.headers['content-length']) > MAX_BODY) throw 413;
  let data = req.body;
  if (data === undefined) {
    const parts = [];
    let size = 0;
    for await (const piece of req) {
      const buf = Buffer.from(piece);
      if ((size += buf.length) > MAX_BODY) throw 413;
      parts.push(buf);
    }
    data = Buffer.concat(parts);
  }
  if (Buffer.isBuffer(data)) data = data.toString('utf8');
  if (typeof data === 'string') {
    if (Buffer.byteLength(data) > MAX_BODY) throw 413;
    data = JSON.parse(data);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw 400;
  if (Buffer.byteLength(JSON.stringify(data)) > MAX_BODY) throw 413;
  return data.key;
}
function reply(res, status, body) {
  res.statusCode = status;
  res.end(JSON.stringify(body));
}
let failures = 0, resetAt = 0;
function badLogin(res) {
  if (now() >= resetAt) { failures = 0; resetAt = now()+60; }
  if (++failures > 12) {
    res.setHeader('Retry-After',String(Math.max(1, resetAt-now())));
    return reply(res,429,{error:'Please wait a minute before trying again.'});
  }
  return reply(res,401,{error:'Invalid owner key.'});
}

let cachedReleases, refreshAt = 0, fetching;
async function fetchReleases() {
  const res = await fetch(FEED, {
    signal:AbortSignal.timeout(5000), redirect:'error',
    headers:{Accept:'application/vnd.github+json','User-Agent':'Altis-Studio'}
  });
  if (!res.ok) throw new Error('Release feed unavailable');
  // Do not present a partial first page as an all-time total.
  if (res.headers?.get?.('link')?.includes('rel="next"')) throw new Error('Release feed paginated');
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('Release feed unavailable');
  const releases = [];
  for (const row of rows) {
    if (!row || row.draft || typeof row.tag_name !== 'string' ||
        !/^v\d{1,4}(?:\.\d{1,4}){1,3}(?:-[a-zA-Z0-9.-]+)?$/.test(row.tag_name)) continue;
    const apk = Array.isArray(row.assets) && row.assets.find(a=>a?.name==='Altis-Studio.apk' &&
      (!a.state || a.state==='uploaded'));
    if (!apk) continue;
    if (!Number.isSafeInteger(apk.download_count) || apk.download_count < 0 ||
        !Number.isSafeInteger(apk.size) || apk.size <= 0 || !Number.isFinite(Date.parse(row.published_at)))
      throw new Error('Invalid asset data');
    releases.push({
      version:row.tag_name.slice(1),published:new Date(row.published_at).toISOString(),
      downloads:apk.download_count, size:apk.size,
      url:'https://github.com/'+REPO+'/releases/download/'+row.tag_name+'/Altis-Studio.apk'
    });
  }
  return releases.sort((a,b)=>b.published.localeCompare(a.published));
}
function releaseData() {
  if (Date.now()<refreshAt) return Promise.resolve(cachedReleases);
  if (!fetching) fetching = fetchReleases().catch(()=>null).then(value=>{
    cachedReleases = value;
    refreshAt = Date.now() + (value===null ? 15000 : 65000);
    return value;
  }).finally(()=>{ fetching = null; });
  return fetching;
}
async function siteHistory() {
  try { return await require('../lib/counts.cjs').history(); }
  catch { return {source:'unavailable',since:null,days:[]}; }
}

async function owner(req,res) {
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('CDN-Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('Vary','Cookie, Origin');
  if (!sameOrigin(req.headers)) return reply(res,403,{error:'Open the dashboard on this site.'});
  if (req.method === 'DELETE') {
    setSession(res,'');
    return reply(res,200,{ok:true});
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow','GET, POST, DELETE');
    return reply(res,405,{error:'Unsupported request.'});
  }
  try {
    const {hash,pub} = config();
    if (req.method === 'POST') {
      let key;
      try { key = await readLogin(req); }
      catch (e) { return reply(res,[413,415].includes(e)?e:400,{error:'Invalid request.'}); }
      if (!validKey(key) || !crypto.timingSafeEqual(digest(key),hash)) return badLogin(res);
      setSession(res,key,req.headers.host);
      return reply(res,200,{ok:true});
    }
    if (!authorized(req.headers,pub)) return reply(res,401,{error:'Please sign in.'});
    if(new URL(req.url||'/api/owner','https://admin.invalid').searchParams.get('action')==='publish-permit'){
      const permit=publishPermit(req.headers,pub);
      if(!permit)return reply(res,401,{error:'Sign out and back in to enable publishing.'});
      return reply(res,200,{permit});
    }
    const [releases,history] = await Promise.all([releaseData(),siteHistory()]);
    return reply(res,200,{asOf:new Date().toISOString(),releases,history});
  } catch {
    return reply(res,503,{error:'Dashboard unavailable. Try again later.'});
  }
}
module.exports = owner;
module.exports.publicConfig = publicConfig;
// Only used by the loopback service on the build machine.
module.exports.verifyPublish = (proof,host,cfg) => verifyTicket(proof,'publish@'+host,
  crypto.createPublicKey({key:Buffer.from(cfg.sessionPublicKey,'base64url'),format:'der',type:'spki'}));
