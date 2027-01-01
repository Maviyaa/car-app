'use strict';

// Private, short-lived event history. It is independent of the daily download
// totals, so older totals never become fabricated visits or downloads.
const {randomUUID}=require('node:crypto');
const {backend,redis,bounded}=require('./counts.cjs');
const {eventFrom,isProbe}=require('./traffic-metadata.cjs');
const DAYS=30,TTL=DAYS*86400,LIMIT=300;
const consent=h=>h.dnt!=='1'&&h['sec-gpc']!=='1';
const kinds=['visit','download'];
const fields=['at','type','car','country','city','device','browser','os','source'];
function recent(rows,now){
  const active=rows.filter(r=>r&&Number.isSafeInteger(r.at)&&r.at>now-TTL*1000&&r.at<=now+5000&&
    kinds.includes(r.type)&&['altis','alto','direct'].includes(r.car)&&
    fields.slice(3).every(k=>typeof r[k]==='string'&&r[k].length<=253));
  return active.sort((a,b)=>b.at-a.at).slice(0,LIMIT)
    .map(r=>Object.fromEntries(fields.map(k=>[k,r[k]])));
}
function traffic(getStore=backend,clock=Date.now,command=redis){
  // A visit and the subsequent download are processed by different functions.
  // Keep their cache keys separate so simultaneous writes can't erase each other.
  const writers=new Map();
  async function append(store,key,event){
    const previous=writers.get(key);
    if(previous&&previous.depth>=10)return false;
    const job={depth:(previous?.depth||0)+1},deadline=Date.now()+3000;
    job.done=(previous?.done||Promise.resolve()).catch(()=>{}).then(()=>bounded(deadline,async()=>{
      if(Date.now()>=deadline)return false;
      const raw=await store.cache.get(key);
      if(Date.now()>=deadline)return false;
      const rows=recent([event,...(Array.isArray(raw)?raw:[])],clock());
      await store.cache.set(key,rows,{ttl:TTL,name:'Altis Studio website activity'});
      return true;
    }));
    writers.set(key,job);
    try{return await job.done}finally{if(writers.get(key)===job)writers.delete(key)}
  }
  async function record(headers,options){
    if(!consent(headers)||isProbe(headers))return false;
    const event=eventFrom(headers,options,clock());
    const store=getStore(),key=store.prefix+'activity-v1';
    if(store.source==='cache'){
      return append(store,key+':'+event.type,event);
    }
    // A random member prefix separates simultaneous events. It never identifies
    // a visitor, leaves this store, or links two requests.
    const result=await command(store,[
      ['ZADD',key,event.at,randomUUID()+JSON.stringify(event)],
      ['ZREMRANGEBYSCORE',key,'-inf',event.at-TTL*1000],
      ['ZREMRANGEBYRANK',key,0,-LIMIT-1],
      ['EXPIRE',key,TTL]
    ],true);
    return Array.isArray(result)&&result.length===4&&result.every(r=>!r.error)&&result[0].result===1;
  }
  async function summary(){
    const store=getStore(),key=store.prefix+'activity-v1',asOf=clock();
    let rows;
    if(store.source==='cache'){
      const buckets=await bounded(Date.now()+3200,()=>Promise.all(kinds.map(type=>store.cache.get(key+':'+type))));
      rows=buckets.filter(Array.isArray).flat();
    }else{
      const {result}=await command(store,['ZREVRANGEBYSCORE',key,'+inf',asOf-TTL*1000,'LIMIT',0,LIMIT]);
      rows=result.map(s=>{try{return JSON.parse(s.slice(36))}catch{return null}});
    }
    return {events:recent(rows,asOf),estimated:store.source==='cache',days:DAYS,limit:LIMIT,asOf};
  }
  return {record,summary};
}
module.exports={traffic,consent,...traffic()};
