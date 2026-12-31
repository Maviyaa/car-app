'use strict';

const {dashboardSession}=require('./owner.js');
const {panels,parseReport}=require('../lib/panel-reports.cjs');
const HOST='car-app-psi-rose.vercel.app',MAX=512;
let service;
function store(){
  if(!service){
    const {getCache}=require('@vercel/functions');
    service=panels(getCache({namespace:'altis-panel-reports-v1'}));
  }
  return service;
}
async function read(req){
  const size=req.headers['content-length'];
  if(size!==undefined&&(!/^\d+$/.test(size)||Number(size)>MAX))throw 413;
  let value=req.body;
  if(value===undefined){
    let length=0;
    const parts=[];
    for await(const piece of req){
      const buffer=Buffer.from(piece);
      if((length+=buffer.length)>MAX)throw 413;
      parts.push(buffer);
    }
    value=Buffer.concat(parts);
  }
  if(Buffer.isBuffer(value))value=value.toString('utf8');
  if(typeof value==='string'){
    if(Buffer.byteLength(value)>MAX)throw 413;
    value=JSON.parse(value);
  }
  if(Buffer.byteLength(JSON.stringify(value))>MAX)throw 413;
  if(!parseReport(value))throw 400;
  return value;
}
function handler(getStore=store){
  let minute=0,attempts=0;
  return async function reports(req,res){
    const h=req.headers;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','private, no-store, max-age=0');
    res.setHeader('CDN-Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('Vary','Cookie, Origin');
    const reply=(status,data)=>{res.statusCode=status;return res.end(JSON.stringify(data))};
    const deny=(code,error)=>reply(code,{error});
    const busy=()=>{res.setHeader('Retry-After','60');return deny(429,'Please try again later.')};
    if(h.host!==HOST||(process.env.VERCEL_ENV&&process.env.VERCEL_ENV!=='production'))
      return deny(403,'Use the production dashboard.');
    if(req.method!=='GET'&&req.method!=='POST'){
      res.setHeader('Allow','GET, POST');
      return deny(405,'Unsupported request.');
    }
    try{
      if(req.method==='GET'){
        if(!dashboardSession(h))return deny(401,'Sign in to view panel reports.');
        return reply(200,await getStore().summary());
      }
      // The native app sends a one-off HTTPS request after the driver's confirmation.
      // No cross-origin or browser submissions, no owner cookie, and no query data.
      if(h.origin!==undefined||h['sec-fetch-site']!==undefined||h.cookie!==undefined||
         h.authorization!==undefined||String(req.url||'').includes('?'))return deny(403,'Use the Android app.');
      if(!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/i.test(h['content-type']||'')||
         (h['content-encoding']&&h['content-encoding']!=='identity'))return deny(415,'Use UTF-8 JSON.');
      let body;
      try{body=await read(req)}catch(e){return deny(e===413?413:400,'Invalid panel report.')}
      // A small per-instance burst limit complements bounded daily counters.
      // No IP address or device fingerprint is needed.
      const now=Math.floor(Date.now()/60000);
      if(now!==minute){minute=now;attempts=0}
      if(++attempts>20)return busy();
      if(!await getStore().record(body))return busy();
      return reply(200,{ok:true});
    }catch{return deny(503,'Panel reports are temporarily unavailable.')}
  };
}
module.exports=handler();
module.exports.forTests=handler;
