'use strict';

// These anonymous counters describe opt-in submissions, never unique vehicles.
// Keep a single bounded cache entry. No account, device, network or app-list identifiers.
const DAYS=30, GROUPS=120, DAY_LIMIT=500, MODEL_LIMIT=40;
const MODES=['ultra','lite','balanced','premium'];
const fields=['model','api','ram','mode','app'];
const key='panels-v1';
const dayNumber=now=>Math.floor((now+5*3600000)/86400000); // Pakistan calendar day.
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
function validFields(row){
  if(!row||typeof row.model!=='string'||!integer(row.api,23,60)||
    !integer(row.ram,0,32)||!MODES.includes(row.mode))return false;
  const model=row.model;
  if(model.length>40||!/^[A-Za-z0-9][A-Za-z0-9 ._+\-]*$/.test(model)||model.trim()!==model)return false;
  const compact=model.replace(/[^A-Za-z0-9]/g,'');
  return compact.length<20&&!/\d{7}|[a-f0-9]{16}/i.test(compact)&&
    !/imei|serial|android[ _.-]?id|mac[ _.-]?address/i.test(model)&&!/^(?:[a-f0-9]{2}[-. ]){5}[a-f0-9]{2}$/i.test(model);
}
function supportedRelease(value){
  if(typeof value!=='string'||!/^\d{1,4}(?:\.\d{1,4}){1,3}$/.test(value))return false;
  const [major,minor]=value.split('.').map(Number);
  return major>1||major===1&&minor>=6;
}
function parseReport(body){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==fields.length||
    !fields.every(k=>Object.hasOwn(body,k))||!supportedRelease(body.app)||!validFields(body))return null;
  const {model,api,ram,mode}=body;
  return {model:model.replace(/ +/g,' ').toUpperCase(),api,ram,mode};
}
const match=(a,b)=>a.model===b.model&&a.api===b.api&&a.ram===b.ram&&a.mode===b.mode;
function clean(raw,day){
  if(raw==null)return [];
  if(!Array.isArray(raw)||raw.length>GROUPS)throw Error('Invalid panel counters');
  const result=[];
  for(const row of raw){
    if(!validFields(row)||!row.byDay||typeof row.byDay!=='object')throw Error('Invalid panel counters');
    const {model,api,ram,mode}=row;
    const byDay={};
    for(let n=day-DAYS+1;n<=day;n++){
      const reports=row.byDay[n];
      if(integer(reports,1,MODEL_LIMIT))byDay[n]=reports;
    }
    if(Object.keys(byDay).length)result.push({model,api,ram,mode,byDay});
  }
  return result;
}
async function bounded(fn){
  let timer;
  try{return await Promise.race([fn(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),3000)})])}
  finally{clearTimeout(timer)}
}
function panels(cache,clock=Date.now){
  // Serialize read-modify-write within a function instance. Other instances and
  // eviction can affect counts, so all numbers are clearly labeled estimates.
  let writes=Promise.resolve(),waiting=0;
  const read=async day=>clean(await bounded(()=>cache.get(key)),day);
  async function append(data){
    const day=dayNumber(clock()),rows=await read(day);
    const count=rows.reduce((sum,r)=>sum+(r.byDay[day]||0),0);
    let row=rows.find(r=>match(r,data));
    if(count>=DAY_LIMIT||(!row&&rows.length>=GROUPS)||
      rows.filter(r=>r.model===data.model).reduce((sum,r)=>sum+(r.byDay[day]||0),0)>=MODEL_LIMIT)return false;
    if(!row){row={...data,byDay:{}};rows.push(row)}
    row.byDay[day]=(row.byDay[day]||0)+1;
    await bounded(()=>cache.set(key,rows,{ttl:DAYS*86400,name:'Voluntary panel counts'}));
    // Runtime Cache may be temporarily unavailable. Avoid acknowledging dropped writes.
    const recorded=(await read(day)).find(r=>match(r,data));
    if(!recorded||!(recorded.byDay[day]>=row.byDay[day]))throw Error('Write not confirmed');
    return true;
  }
  async function record(body){
    const data=parseReport(body);
    if(!data)throw Error('Invalid panel report');
    if(waiting>=6)return false;
    waiting++;
    const operation=writes.then(()=>append(data));
    writes=operation.catch(()=>{});
    try{return await operation}finally{waiting--}
  }
  async function summary(){
    const rows=(await read(dayNumber(clock()))).map(({model,api,ram,mode,byDay})=>({
      model,api,ram,mode,reports:Object.values(byDay).reduce((sum,n)=>sum+n,0)
    })).sort((a,b)=>b.reports-a.reports||a.model.localeCompare(b.model)||a.api-b.api||a.ram-b.ram||a.mode.localeCompare(b.mode));
    return {days:DAYS,estimated:true,total:rows.reduce((count,r)=>count+r.reports,0),rows:rows.slice(0,12)};
  }
  return {summary,record};
}
module.exports={panels,parseReport};
