'use strict';

// Runs only on the hosted release runner. The APK is treated as data and is never executed.
const {tmpdir} = require('node:os');
const {publish, PublishError} = require('./github.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {performance} = require('node:perf_hooks');
const execute = promisify(execFile);
const PACKAGE = 'work.altis.studio';
// The authority to sign a build is independent of the dashboard and upload.
const CERTIFICATE = '2b53b7a472f23de97ca53353f9e53f898d7881fdefa3c7c1b7511eb244a53e4e';
const MIN_SIZE = 65536;
const MAX_SIZE = 64 * 1024 * 1024;
const MIN_SDK = 23;
const MAX_CODE = 2100000000;
const TIME_LIMIT = 32000;

class InspectionError extends Error {}
function reject(reason) { throw new InspectionError(reason); }

function getTools() {
  const home = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  const jdk = process.env.JAVA_HOME_17_X64 || process.env.JAVA_HOME;
  if (!home || !jdk || !path.isAbsolute(home) || !path.isAbsolute(jdk))
    reject('Android SDK and Java are required on the release runner.');
  const sdk = path.join(home, 'build-tools', '35.0.0');
  return {
    java:path.join(jdk, 'bin', 'java'),
    signer:path.join(sdk, 'lib', 'apksigner.jar'),
    aapt:path.join(sdk, 'aapt'),
    align:path.join(sdk, 'zipalign')
  };
}

function remaining(deadline) {
  const ms = Math.floor(deadline - performance.now());
  if (ms < 1) reject('APK verification timed out.');
  return ms;
}

async function toolkit(exe, args, deadline, failure) {
  // Do not expose publisher credentials or accept Java options from the process environment.
  const env = {LANG:'C.UTF-8', PATH:'/usr/bin:/bin'};
  try {
    const {stdout} = await execute(exe, args, {
      encoding:'utf8', shell:false, env, cwd:path.dirname(exe),
      timeout:Math.min(12000, remaining(deadline)), maxBuffer:256 * 1024, killSignal:'SIGKILL'
    });
    return stdout.split(/\r?\n/);
  } catch (error) {
    if (error instanceof InspectionError) throw error;
    if (error.code === 'ENOENT' || error.code === 'EACCES')
      reject('Android SDK Build Tools 35.0.0 are required on the release runner.');
    if (error.killed || error.code === 'ETIMEDOUT') reject('APK verification timed out.');
    // Both the SDK error output and its command line can contain full local paths or upload text.
    reject(failure);
  }
}

function one(lines, pattern) {
  const matches = lines.filter(line => pattern.test(line));
  return matches.length === 1 ? matches[0] : null;
}

async function checkSignatures(tools, file, deadline) {
  const bad = 'The APK signature is invalid or incomplete.';
  async function check(max, schemes) {
    const args = ['-Xmx192m', '-XX:-UsePerfData', '-Dfile.encoding=UTF-8', '-jar', tools.signer,
      'verify', '--verbose', '--print-certs', '--min-sdk-version', String(MIN_SDK)];
    // The full verification treats warnings as errors. Legacy-only SDK ranges can emit an
    // expected warning that an older Android release cannot recognise a newer signing scheme.
    if (max) args.push('--max-sdk-version', String(max));
    else args.push('-Werr');
    args.push('--in', file);
    const lines = await toolkit(tools.java, args, deadline, bad);
    if (!lines.includes('Verifies')) reject(bad);
    for (const v of schemes) {
      const result = one(lines, new RegExp('^Verified using v' + v + ' scheme '));
      if (!result || !result.endsWith(': true')) reject(bad);
    }
    const count = one(lines, /^Number of signers:/);
    const certificate = one(lines, /^Signer #[0-9]+ certificate SHA-256 digest:/);
    if (count !== 'Number of signers: 1' ||
        certificate !== 'Signer #1 certificate SHA-256 digest: ' + CERTIFICATE)
      reject('The APK must have only the original Altis Studio signing certificate.');
    return lines;
  }
  // apksigner prints the *effective* signer for the upper bound. Pin it independently for
  // each generation so a rotation or mismatched legacy identity cannot go unnoticed.
  const full = await check(null, [1, 2, 3]);
  await check(23, [1]);
  await check(27, [1, 2]);
  if (full.some(line => /^Verified using v3\.1 scheme .*: true$/.test(line)))
    await check(32, [1, 2, 3]);
}

async function metadata(tools, file, deadline) {
  const bad = 'Unable to read the signed Android package.';
  const lines = await toolkit(tools.aapt, ['dump','badging',file], deadline, bad);
  const header = one(lines, /^package:/);
  if (!header || !header.startsWith("package: name='" + PACKAGE + "' "))
    reject('Choose an APK for work.altis.studio.');
  const fields = /^package: name='work\.altis\.studio' versionCode='([1-9][0-9]{0,9})' versionName='([0-9]{1,4}(?:\.[0-9]{1,4}){1,3})'(?: |$)/.exec(header);
  if (!fields || Number(fields[1]) > MAX_CODE) reject('The APK version name or version code is invalid.');
  if (one(lines, /^sdkVersion:/) !== "sdkVersion:'" + MIN_SDK + "'")
    reject('This launcher must support Android 6 with minimum SDK 23.');
  if (lines.some(line => /^\s*application-debuggable\b/.test(line)))
    reject('A debuggable APK cannot be published.');
  const tree = await toolkit(tools.aapt, ['dump','xmltree',file,'AndroidManifest.xml'], deadline, bad);
  if (!tree.some(line => /^\s*E: manifest\b/.test(line))) reject(bad);
  if (tree.some(line => /^\s*A: android:debuggable\b/.test(line) && !/\(type 0x12\)0x0\s*$/.test(line)))
    reject('A debuggable APK cannot be published.');
  if (tree.some(line => /^\s*A: (?:android:versionCodeMajor\b|split=)/.test(line)))
    reject('Choose a standalone APK with a standard version code.');
  const entries = await toolkit(tools.aapt, ['list',file], deadline, bad);
  if (!one(entries, /^AndroidManifest\.xml$/) || !one(entries, /^classes\.dex$/))
    reject('The APK must include the launcher manifest and compiled application.');
  return {versionName:fields[2],versionCode:Number(fields[1])};
}

async function verify(bytes, info, tools = getTools()) {
  if (!Buffer.isBuffer(bytes) || bytes.length !== info.size ||
      createHash('sha256').update(bytes).digest('hex') !== info.sha256)
    reject('APK size or SHA-256 did not match the reviewed file. Upload it again.');
  const dir = await fs.mkdtemp(path.join(tmpdir(), 'altis-verify-'));
  const file = path.join(dir, 'package.apk');
  try {
    const deadline = performance.now() + TIME_LIMIT;
    await fs.writeFile(file, bytes, {flag:'wx', mode:0o600});
    await checkSignatures(tools, file, deadline);
    await toolkit(tools.align, ['-c','4',file], deadline, 'The APK is not correctly aligned.');
    const version = await metadata(tools,file,deadline);
    if (info.package !== PACKAGE || version.versionName !== info.versionName ||
        version.versionCode !== info.versionCode) reject('The Android app or version did not match the reviewed file.');
  } finally {
    await fs.rm(file, {force:true});
    await fs.rmdir(dir);
  }
}

const endpoint = 'https://car-app-psi-rose.vercel.app/api/publish';
const MAX_PART = 384 * 1024;
const JOB = /^[A-Za-z0-9_-]{12,128}$/;
const CONNECTION = 'The dashboard could not be reached. Check its queue before retrying.';
const EXPIRED = 'The upload expired or is incomplete. Reopen the dashboard and upload it again.';
const FAILED = 'The release check failed. Check the live version before retrying.';
const REJECTED = 'The dashboard rejected the workflow identity. Check the repository and branch.';
const errorText = e => e instanceof InspectionError || e instanceof PublishError ? e.message : FAILED;

// Never include the OIDC request URL, tokens, response data or exception text in runner logs.
async function oidc(env) {
  const request = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  if (request.protocol !== 'https:' || request.username || request.password ||
      !env.ACTIONS_ID_TOKEN_REQUEST_TOKEN) reject(REJECTED);
  request.searchParams.set('audience',endpoint);
  const res = await fetch(request, {
    headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},
    redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if (!res.ok) reject(REJECTED);
  const {value} = await res.json();
  if (typeof value !== 'string' || !value || value.length > 30000) reject(REJECTED);
  return value;
}

function dashboard(env) {
  let value, renewAt=0;
  return async (params, result) => {
    // One short-lived job identity for concurrent chunk reads. Refresh before expiry.
    if (!value || Date.now() >= renewAt) {
      renewAt = Date.now() + 120000;
      value = oidc(env);
    }
    const headers = {Authorization:'Bearer '+await value,'Cache-Control':'no-store'};
    if (result) headers['Content-Type']='application/json';
    const url = endpoint+'?'+new URLSearchParams(params);
    for (let attempt=0;attempt<3;attempt++) {
      try {
        const response = await fetch(url,{
          method:result?'POST':'GET', headers, redirect:'error', cache:'no-store',
          signal:AbortSignal.timeout(22000), body:result?JSON.stringify(result):undefined
        });
        if (response.status===401 || response.status===403) reject(REJECTED);
        if (response.status===404 || response.status===410) reject(EXPIRED);
        if (response.ok) {
          if (result) return;
          if (params.action==='part') {
            if (Number(response.headers.get('content-length')) > MAX_PART) reject(EXPIRED);
            const chunks=[];
            let size=0;
            for await (const chunk of response.body) {
              size+=chunk.length;
              if (size>MAX_PART) reject(EXPIRED);
              chunks.push(chunk);
            }
            if (!size) reject(EXPIRED);
            return Buffer.concat(chunks,size);
          }
          return await response.json();
        }
        if (response.status!==429 && response.status<500) reject(CONNECTION);
      } catch (error) {
        if (error instanceof InspectionError) throw error;
      }
      if (attempt<2) await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }
    reject(CONNECTION);
  };
}

async function download(queue, api) {
  const {job,info,parts,notes,expectedHead} = queue;
  if (!/^[a-f0-9]{40}$/.test(expectedHead) || typeof notes!=='string' || !notes.trim() ||
      notes.length>240 || /[<>\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(notes) ||
      info?.package!==PACKAGE || !/^[a-f0-9]{64}$/.test(info.sha256) ||
      !Number.isSafeInteger(info.size) || info.size<MIN_SIZE || info.size>MAX_SIZE ||
      !Number.isSafeInteger(parts) || parts<1 || parts>Math.ceil(MAX_SIZE/MAX_PART) ||
      parts*MAX_PART<info.size) reject(EXPIRED);
  const chunks = [];
  let next=0, total=0;
  async function worker() {
    while (next<parts) {
      const part=next++;
      const bytes=await api({action:'part',job,part});
      total+=bytes.length;
      if (total>info.size || bytes.length>MAX_PART || bytes.length<1) reject(EXPIRED);
      chunks[part]=bytes;
    }
  }
  await Promise.all(Array.from({length:Math.min(4,parts)},worker));
  if (total!==info.size) reject(EXPIRED);
  return Buffer.concat(chunks,total);
}

async function run(env=process.env, deps={}) {
  if (env.GITHUB_REPOSITORY!=='Maviyaa/car-app' || env.GITHUB_REF!=='refs/heads/main' ||
      !['schedule','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME) ||
      !['true','false'].includes(env.CHECK_ONLY)) reject(REJECTED);
  const api = dashboard(env);
  const check = env.CHECK_ONLY==='true';
  const request = check ? {action:'queue',check:'1'} : {action:'queue'};
  const queue=await api(request);
  if (!queue || typeof queue.pending!=='boolean') reject(CONNECTION);
  if (check) {
    const root=deps.root||path.resolve(__dirname,'../..');
    const file=await fs.readFile(path.join(root,'downloads','Altis-Studio.apk'));
    const current=JSON.parse(await fs.readFile(path.join(root,'updates.json'),'utf8'));
    await verify(file,current,deps.tools);
    return 'Dashboard identity and current signed APK verified. This is a read-only check.';
  }
  if (!queue.pending) return 'No update is waiting.';
  const {job,info,expectedHead,notes} = queue;
  if (typeof job!=='string' || !JOB.test(job)) reject(EXPIRED);
  let result;
  try {
    const bytes=await download(queue,api);
    await verify(bytes,info,deps.tools);
    result=await (deps.publish || publish)({bytes,expectedHead,notes,info});
  } catch (error) {
    await api({action:'result'},{job,success:false,error:errorText(error)});
    throw error;
  }
  // If reporting fails after a successful push, never report that the push failed.
  await api({action:'result'},{job,success:true,head:result.head,url:result.url});
  return 'Published the signed Android update and verified the live release.';
}

module.exports={run,verify};
if (require.main===module) {
  run().then(message=>console.log(message)).catch(error=>{
    console.error(errorText(error));
    process.exitCode=1;
  });
}
