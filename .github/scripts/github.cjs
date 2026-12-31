'use strict';

// Only called on a GitHub-hosted runner. The workflow token is scoped to this job.
const {createHash} = require('node:crypto');
const REPO = 'Maviyaa/car-app';
const APK = 'Altis-Studio.apk';
const APK_PATH = 'downloads/' + APK;
const MAIN = 'git/ref/heads/main';
const ID = /^[0-9a-f]{40}$/;
const INVALID = 'The app version, package, file details or notes are invalid.';
const STALE = 'The main branch changed. Refresh the current release before publishing.';
const CONFLICT = 'This version already has different release data. Choose a new version or retry the original file and notes.';
const RETRY = 'GitHub could not complete the request. Retry the same file and notes to resume safely.';

class PublishError extends Error {}
function check(ok, message = RETRY) {
  if (!ok) throw new PublishError(message);
}
async function protect(fn) {
  try { return await fn(); }
  catch (err) { throw err instanceof PublishError ? err : new PublishError(RETRY); }
}

function github() {
  const token = process.env.GITHUB_TOKEN;
  check(token, 'The release workflow needs repository write permission.');
  return async (endpoint, method = 'GET', data, allowMissing = false) => {
    const upload = Buffer.isBuffer(data);
    const base = 'https://' + (upload ? 'uploads' : 'api') + '.github.com/repos/' + REPO + '/';
    const response = await fetch(base + endpoint, {
      method, redirect:'error', signal:AbortSignal.timeout(method==='GET' ? 20000 : 120000),
      headers:{
        Authorization:'Bearer '+token, Accept:'application/vnd.github+json',
        'User-Agent':'Altis-Studio-Release', 'Cache-Control':'no-cache',
        'Content-Type':upload?'application/vnd.android.package-archive':'application/json'
      },
      body:data === undefined ? undefined : upload ? data : JSON.stringify(data)
    });
    if (allowMissing && response.status===404) return null;
    if (response.status===401 || response.status===403)
      throw new PublishError('Check GitHub Actions write permissions and request limits.');
    if (response.status===409 || response.status===422)
      throw new PublishError('GitHub reported a conflict. Refresh the release and retry the same file and notes.');
    check(response.ok);
    return response.json();
  };
}

function validate(feed) {
  check(feed?.schema===1 && feed.package==='work.altis.studio' &&
    typeof feed.versionName==='string' && /^\d{1,4}(?:\.\d{1,4}){1,3}$/.test(feed.versionName) &&
    Number.isInteger(feed.versionCode) && feed.versionCode>=1 && feed.versionCode<=2100000000 &&
    Number.isInteger(feed.size) && feed.size>=65536 && feed.size<=64*1024*1024 &&
    typeof feed.sha256==='string' && /^[a-f0-9]{64}$/.test(feed.sha256) &&
    typeof feed.notes==='string' && feed.notes.length<=240 &&
    !/[<>\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(feed.notes), INVALID);
  return feed;
}
function newer(candidate, previous) {
  const a = candidate.split('.').map(Number), b = previous.split('.').map(Number);
  for (let i=0;i<4;i++) {
    const delta = (a[i] || 0) - (b[i] || 0);
    if (delta) return delta>0;
  }
  return false;
}
async function readHead(api) {
  const ref = await api(MAIN);
  check(ref?.object?.type==='commit' && ID.test(ref.object.sha));
  return ref.object.sha;
}
async function readFeed(api, sha) {
  check(ID.test(sha));
  const file = await api('contents/updates.json?ref='+sha);
  check(file?.type==='file' && file.encoding==='base64' && file.size<=16384, INVALID);
  const bytes = Buffer.from(file.content,'base64');
  check(bytes.length===file.size && bytes.length<=16384, INVALID);
  try { return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))); }
  catch { throw new PublishError('The existing release metadata is invalid. Check updates.json.'); }
}
// A Git blob ID checks the bytes sent to the Git database. The APK's SHA-256 separately
// checks the local artifact and the release download reported by GitHub.
function blobId(bytes) {
  return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
async function blob(api,bytes) {
  const result = await api('git/blobs','POST',{encoding:'base64',content:bytes.toString('base64')});
  check(result.sha===blobId(bytes), 'GitHub did not confirm the expected file contents.');
  return result.sha;
}
async function commitFor(api, base, feed, bytes, existing) {
  const parent = await api('git/commits/'+base);
  check(parent.sha===base && ID.test(parent.tree?.sha));
  const data = Buffer.from(JSON.stringify(feed,null,2)+'\n');
  check(data.length<=16384,'The updated release metadata is too large.');
  const apkBlob = await blob(api,bytes);
  const metadataBlob = await blob(api,data);
  const tree = await api('git/trees','POST',{
    base_tree:parent.tree.sha,
    tree:[
      {path:APK_PATH,mode:'100644',type:'blob',sha:apkBlob},
      {path:'updates.json',mode:'100644',type:'blob',sha:metadataBlob}
    ]
  });
  check(ID.test(tree.sha));
  let commit;
  if (existing) {
    check(ID.test(existing.target_commitish),CONFLICT);
    commit = await api('git/commits/'+existing.target_commitish);
    check(commit.sha===existing.target_commitish,CONFLICT);
  } else {
    commit = await api('git/commits','POST',{
      message:'Release Altis Studio '+feed.versionName+' Beta', parents:[base], tree:tree.sha
    });
  }
  check(ID.test(commit.sha) && commit.tree?.sha===tree.sha && commit.parents?.length===1 &&
    commit.parents[0].sha===base,CONFLICT);
  return commit.sha;
}

async function priorRelease(api,tag) {
  // Authenticated listing includes unfinished drafts, unlike a public tag lookup.
  for (let page=1;page<=20;page++) {
    const list = await api('releases?per_page=100&page='+page);
    check(Array.isArray(list));
    const matches = list.filter(item=>item.tag_name===tag);
    check(matches.length<=1,CONFLICT);
    if (matches.length) return matches[0];
    if (list.length<100) return null;
  }
  throw new PublishError('There are too many releases to check safely.');
}
async function tagCommit(api,tag) {
  const ref = await api('git/ref/tags/'+tag,'GET',undefined,true);
  if (!ref) return null;
  let obj = ref.object;
  check(ID.test(obj?.sha),CONFLICT);
  if (obj.type==='tag') obj = (await api('git/tags/'+obj.sha)).object;
  check(obj?.type==='commit' && ID.test(obj.sha),CONFLICT);
  return obj.sha;
}
function verifyAsset(asset,feed) {
  check(asset?.name===APK && asset.state==='uploaded' && asset.size===feed.size &&
    asset.digest==='sha256:'+feed.sha256,
    'The release asset is missing or its size or digest does not match. The existing file was not replaced.');
}
async function verifyRelease(api,tag,commit,feed,id) {
  const release = await api('releases/tags/'+tag);
  check(release.id===id && release.tag_name===tag && release.draft===false &&
    release.prerelease===true && await tagCommit(api,tag)===commit, CONFLICT);
  const assets = release.assets.filter(a=>a.name===APK);
  check(assets.length===1,CONFLICT);
  verifyAsset(assets[0],feed);
}
async function prepareRelease(api,tag,commit,feed,bytes,prior,base) {
  const label = 'Altis Studio '+feed.versionName+' Beta';
  const body = feed.notes+'\n\nSHA-256 · \u0060'+feed.sha256+'\u0060';
  let release = prior;
  if (!release) {
    release = await api('releases','POST',{
      tag_name:tag, target_commitish:commit, name:label, body,
      draft:true, prerelease:true, make_latest:'false'
    });
  }
  check(Number.isSafeInteger(release.id) && release.id>0 && release.target_commitish===commit &&
    release.tag_name===tag && release.prerelease===true && Array.isArray(release.assets),CONFLICT);
  if (release.draft) {
    // Never publish an unrelated draft or replace a failed/foreign upload.
    check(release.name===label && release.body?.replace(/\r\n/g,'\n')===body &&
      release.assets.length<=1,CONFLICT);
    const asset = release.assets.length ? release.assets[0] :
      await api('releases/'+release.id+'/assets?name='+APK,'POST',bytes);
    verifyAsset(asset,feed);
    check(await readHead(api)===base,STALE);
    await api('releases/'+release.id,'PATCH',{draft:false,prerelease:true,make_latest:'false'});
  }
  await verifyRelease(api,tag,commit,feed,release.id);
}

function sameRelease(feed,info,notes) {
  return ['versionCode','versionName','package','size','sha256'].every(k=>feed[k]===info[k]) &&
    feed.notes===notes;
}
async function alreadyPublished(api,release,head,tag,feed,bytes) {
  check(release && !release.draft && ID.test(release.target_commitish),CONFLICT);
  const target = release.target_commitish;
  await verifyRelease(api,tag,target,feed,release.id);
  const apk = await api('contents/'+APK_PATH+'?ref='+head);
  check(apk.type==='file' && apk.size===feed.size && apk.sha===blobId(bytes),CONFLICT);
  if (target!==head) {
    const tagged = await readFeed(api,target);
    check(sameRelease(tagged,feed,feed.notes),CONFLICT);
    const compare = await api('compare/'+target+'...'+head);
    check(compare.status==='ahead' && compare.merge_base_commit?.sha===target,CONFLICT);
  }
}

let publishing = false;
async function publish(input) {
  return protect(async () => {
    check(!publishing,'A release is already being published. Wait for it to finish.');
    publishing = true;
    try {
      const {bytes,notes,expectedHead,info={}} = input || {};
      check(ID.test(expectedHead) && typeof notes==='string' && !!notes.trim(),INVALID);
      const candidate = validate({schema:1, package:info.package, versionName:info.versionName,
        versionCode:info.versionCode,size:info.size,sha256:info.sha256,notes});
      check(Buffer.isBuffer(bytes) && bytes.length===candidate.size &&
        createHash('sha256').update(bytes).digest('hex')===candidate.sha256, INVALID);
      const api = github(), base = await readHead(api), old = await readFeed(api,base);
      const tag = 'v'+candidate.versionName;
      const result = {head:base,versionName:candidate.versionName,versionCode:candidate.versionCode,
        url:'https://github.com/'+REPO+'/releases/tag/'+tag};
      if (sameRelease(old,candidate,notes)) {
        await alreadyPublished(api,await priorRelease(api,tag),base,tag,candidate,bytes);
        return result;
      }
      check(expectedHead===base,STALE);
      check(candidate.versionCode>old.versionCode && newer(candidate.versionName,old.versionName),
        'Both the version number and Android version code must increase.');
      const feed = {...old,...candidate};
      const prior = await priorRelease(api,tag), tagTarget = await tagCommit(api,tag);
      check(!tagTarget || (prior && tagTarget===prior.target_commitish),CONFLICT);
      const commit = await commitFor(api,base,feed,bytes,prior);
      check(await readHead(api)===base,STALE);
      await prepareRelease(api,tag,commit,feed,bytes,prior,base);

      // The new commit has exactly one parent, base. A concurrent main update after this
      // last check therefore also fails GitHub's fast-forward requirement.
      const latest = await readHead(api);
      check(latest===base || latest===commit,STALE);
      if (latest===base) {
        const ref = await api('git/refs/heads/main','PATCH',{sha:commit,force:false});
        check(ref.object?.sha===commit);
      }
      check(await readHead(api)===commit,STALE);
      return {...result,head:commit};
    } finally { publishing = false; }
  });
}

module.exports = { publish, PublishError };
