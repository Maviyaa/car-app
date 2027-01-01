'use strict';
const {dashboardSession}=require('./owner.js');
const traffic=require('../lib/traffic.cjs');
const {isProbe,cleanSource}=require('../lib/traffic-metadata.cjs');
const MAX=320;
async function referral(req){
  const length=req.headers['content-length'];
  if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX))throw 413;
  let value=req.body;
  if(value===undefined){
    let size=0;
    const parts=[];
    for await(const piece of req){
      const buf=Buffer.from(piece);
      if((size+=buf.length)>MAX)throw 413;
      parts.push(buf);
    }
    value=Buffer.concat(parts);
  }
  if(Buffer.isBuffer(value))value=value.toString('utf8');
  if(typeof value==='string'){
    if(Buffer.byteLength(value)>MAX)throw 413;
    value=JSON.parse(value);
  }
  if(!value||typeof value.ref!=='string'||Object.keys(value).length!==1||value.ref.length>253)throw 400;
  // The public page sends only the exterior host, never the referring path.
  if(value.ref&&value.ref!==cleanSource(value.ref,req.headers.host))throw 400;
  return value.ref;
}
function handler(store=traffic,authenticated=dashboardSession){
  let minute=0,count=0;
  return async function activity(req,res){
    const h=req.headers;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','private, no-store, max-age=0');
    res.setHeader('CDN-Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('Vary','Cookie, Origin');
    function reply(status,data){
      res.statusCode=status;
      res.end(data?JSON.stringify(data):undefined);
    }
    try{
      if(req.method==='GET'){
        if(!authenticated(h))return reply(401,{error:'Sign in to view website activity.'});
        return reply(200,await store.summary());
      }
      if(req.method!=='POST'){
        res.setHeader('Allow','GET, POST');
        return reply(405);
      }
      if(!h.host||h.origin!=='https://'+h.host||h['sec-fetch-site']&&h['sec-fetch-site']!=='same-origin'||
         h.authorization||String(req.url).includes('?'))return reply(403);
      if(isProbe(h)||!traffic.consent(h))return reply(204);
      if(!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/i.test(h['content-type']||'')||
         h['content-encoding']&&h['content-encoding']!=='identity')return reply(415);
      const slot=Math.floor(Date.now()/60000);
      if(minute!==slot){minute=slot;count=0}
      if(++count>120){res.setHeader('Retry-After','60');return reply(429)}
      let ref;
      try{ref=await referral(req)}catch(e){return reply(e===413?413:400)}
      return reply(await store.record(h,{type:'visit',ref})?204:503);
    }catch{return reply(503,{error:'Website activity is temporarily unavailable.'})}
  };
}
module.exports=handler();
module.exports.forTests=handler;
