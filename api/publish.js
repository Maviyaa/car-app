'use strict';
const {dashboardSession}=require('./owner.js');
const {verifyAction}=require('../lib/action-identity.cjs');
const {queue,Problem}=require('../lib/cloud-queue.cjs');
const {inspect}=require('../lib/verify-release.cjs');
const SITE='https://car-app-psi-rose.vercel.app',ORIGIN=new URL(SITE).host;
const api='https://api.github.com/repos/Maviyaa/car-app';
const OWNER=['current','start','chunk','inspect','publish','cancel'];
const WORKER=['queue','part','result'];
const fallback='scheduled';
let snapshot;
async function live(){
  const {versionName,versionCode,sha256}=require('../updates.json');
  let head=process.env.VERCEL_GIT_COMMIT_SHA;
  if(!/^[a-f0-9]{40}$/.test(head)){
    if(snapshot?.until>Date.now())head=snapshot.head;
    else{
      const r=await fetch(api+'/git/ref/heads/main',{headers:{'User-Agent':'Altis-Studio'},redirect:'error',signal:AbortSignal.timeout(9000)});
      if(!r.ok)throw Error();
      head=(await r.json()).object?.sha;
      if(!/^[a-f0-9]{40}$/.test(head))throw Error();
      snapshot={head,until:Date.now()+20000};
    }
  }
  return {head,versionName,versionCode,sha256};
}
function setup(){
  const {getCache}=require('@vercel/functions');
  const cache=getCache({namespace:'altis-android-production-v2'});
  const token=process.env.ALTIS_DISPATCH_TOKEN;
  const dispatch=token?async()=>{
    // Optional immediate start. A fine-grained token with Actions write for this
    // repository is sufficient. Only the runner receives a contents-write token.
    const r=await fetch(api+'/actions/workflows/publish-android.yml/dispatches',{
      method:'POST',headers:{'Content-Type':'application/json','User-Agent':'Altis-Studio',Authorization:'Bearer '+token},
      body:JSON.stringify({ref:'main',inputs:{check_only:false}}),redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if(!r.ok)throw Error();
  }:null;
  return queue({cache,inspect,live,dispatch,mode:dispatch?'instant':fallback});
}
const assert=(ok,status,message)=>{if(!ok)throw new Problem(status,message)};
async function json(req,max){
  assert(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''),415,'Use JSON.');
  assert(!(Number(req.headers['content-length'])>max),413,'Request too large.');
  try{
    let v=req.body;
    if(v===undefined){
      const chunks=[];let size=0;
      for await(const part of req){size+=part.length;if(size>max)throw Error();chunks.push(part)}
      v=Buffer.concat(chunks);
    }
    if(Buffer.isBuffer(v))v=v.toString('utf8');
    if(typeof v==='string'){ if(Buffer.byteLength(v)>max)throw Error();v=JSON.parse(v) }
    if(!v||typeof v!=='object'||Array.isArray(v)||Buffer.byteLength(JSON.stringify(v))>max)throw Error();
    return v;
  }catch{throw new Problem(400,'Invalid request.')}
}
function handler({service=setup,identity=verifyAction}={}){
  return async function publish(req,res){
    res.setHeader('Cache-Control','private, no-store, max-age=0');
    res.setHeader('CDN-Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('Vary','Cookie, Origin, Authorization');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    try{
      const h=req.headers;
      assert(h.host===ORIGIN&&(!process.env.VERCEL_ENV||process.env.VERCEL_ENV==='production'),403,'Use the production owner dashboard.');
      const q=new URL(req.url,SITE).searchParams;
      const action=q.get('action');
      let reply;
      if(WORKER.includes(action)){
        assert(req.method===(action==='result'?'POST':'GET'),405,'Unsupported request.');
        let proof;
        try{proof=await identity(h.authorization)}catch{throw new Problem(401,'Workflow identity required.')}
        const input=action==='result'?await json(req,4096):Object.fromEntries(q);
        reply=await service().worker(action,input,proof);
      }else{
        assert(OWNER.includes(action),400,'Unknown request.');
        assert(req.method==='POST',405,'Use the owner dashboard.');
        assert(h.origin===SITE||(!h.origin&&h['sec-fetch-site']==='same-origin'),403,'Open the owner dashboard on this site.');
        const binding=dashboardSession(h);
        assert(binding,401,'Sign in again to publish.');
        const input=await json(req,action==='chunk'?530000:4096);
        reply=await service().owner(action,input,binding);
      }
      if(Buffer.isBuffer(reply)){
        res.setHeader('Content-Type','application/octet-stream');res.setHeader('Content-Length',reply.length);
        res.statusCode=200;return res.end(reply);
      }
      res.statusCode=200;res.end(JSON.stringify(reply));
    }catch(error){
      const known=error instanceof Problem;
      res.statusCode=known?error.status:503;
      res.end(JSON.stringify({error:known?error.message:'Cloud publishing is temporarily unavailable. Please retry.'}));
    }
  };
}
module.exports=handler();
module.exports.forTests=handler;
