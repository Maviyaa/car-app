'use strict';
const crypto=require('node:crypto');
const PART=384*1024, MAX=64*1024*1024, HOUR=3600000;
const reference=/^[0-9a-f]{40}$/, identifier=/^[0-9a-f]{48}$/;
const mint=()=>crypto.randomBytes(24).toString('hex');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const stale='The release changed. Reopen the update manager and review the APK again.';
const expired='This upload is no longer available. Select the APK again.';
const unavailable='Cloud storage is temporarily unavailable. Please try again.';
class Problem extends Error{
  constructor(status,message){super(message);this.status=status}
}
function check(ok,status,message){if(!ok)throw new Problem(status,message)}
function newer(a,b){
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<4;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0);
  return false;
}
function sizeOfPart(record,n){
  check(Number.isSafeInteger(n)&&n>=0&&n<record.parts,400,'Invalid upload part.');
  return Math.min(record.size-n*PART,PART);
}
function queue({cache,live,inspect,dispatch,mode='manual',now=Date.now}){
  const get=key=>cache.get(key);
  async function save(key,item,ttl=21600,confirm=true){
    await cache.set(key,item,{ttl,name:'Altis Studio release'});
    if(confirm){
      for(let retry=0;retry<3;retry++){
        if(retry)await new Promise(resolve=>setTimeout(resolve,retry*160));
        const stored=await get(key);
        if(stored&&typeof stored==='object'&&stored.marker===item.marker)return;
      }
      throw new Problem(503,unavailable);
    }
  }
  const put=(key,item,ttl)=>save(key,{...item,marker:mint()},ttl);
  async function readPart(record,n){
    const length=sizeOfPart(record,n);
    const item=await get('p:'+record.upload+':'+n);
    check(typeof item==='string'&&item.length===4*Math.ceil(length/3),410,expired);
    const bytes=Buffer.from(item,'base64');
    check(bytes.length===length,410,expired);
    return bytes;
  }
  async function assemble(record){
    const bytes=Buffer.alloc(record.size);
    for(let i=0;i<record.parts;i+=4){
      const batch=await Promise.all(Array.from({length:Math.min(record.parts-i,4)},(_,j)=>readPart(record,i+j)));
      batch.forEach((item,j)=>item.copy(bytes,(i+j)*PART));
    }
    return bytes;
  }
  async function active(){
    const value=await get('current');
    if(!value?.job||value.status==='cancelled'||await get('cancelled:'+value.job))return null;
    if(value.status==='running'&&now()-value.claimed>20*60000)
      return {...value,status:'failed',error:'The release check timed out. Check the live version before retrying.'};
    if(value.expires<=now()&&value.status==='queued')
      return {...value,status:'failed',error:'This request expired. Choose the APK again.'};
    return value;
  }
  function summary(state,item,method=mode){
    const data={versionName:state.versionName,versionCode:state.versionCode,head:state.head,mode:method,pending:null};
    if(!item)return data;
    const {job,info:{versionName,versionCode},created,expires,status}=item;
    if(versionCode<state.versionCode)return data;
    const confirmed=versionCode===state.versionCode&&state.sha256===item.info.sha256;
    if(confirmed && now()-created>HOUR)return data;
    if(!confirmed&&status==='published'&&now()-item.finished>HOUR)return data;
    const pending={job,versionName,versionCode,created,expires,status:confirmed?'published':status};
    if(pending.status==='failed')pending.error=item.error;
    if(pending.status==='published')pending.url='https://github.com/Maviyaa/car-app/releases/tag/v'+versionName;
    if(pending.status==='queued'&&item.mode)data.mode=item.mode;
    return {...data,pending};
  }
  async function getDraft(id,binding){
    check(typeof id==='string'&&identifier.test(id),400,'Invalid upload.');
    const draft=await get('draft:'+id);
    check(draft&&draft.binding===binding&&draft.until>now(),410,expired);
    return draft;
  }
  function available(item,state){
    check(!item||item.info.versionCode<=state.versionCode||!['queued','running'].includes(item.status),409,
      'An update is already queued or running. Refresh to see its status.');
  }
  async function owner(action,input,binding){
    check(binding,401,'Sign in to publish updates.');
    if(action==='current')return summary(await live(),await active());
    if(action==='start'){
      const state=await live();available(await active(),state);
      check(input.head===state.head,409,stale);
      check(Number.isSafeInteger(input.size)&&input.size>=65536&&input.size<=MAX,400,'Choose a signed APK between 64 KiB and 64 MiB.');
      const upload=mint(),size=input.size;
      await put('draft:'+upload,{upload,size,head:state.head,parts:Math.ceil(size/PART),binding,until:now()+HOUR/2},1800);
      return {upload,partSize:PART};
    }
    if(action==='chunk'){
      const draft=await getDraft(input.upload,binding);
      check(!draft.ticket,409,'This upload has already been reviewed.');
      const length=sizeOfPart(draft,input.part);
      check(typeof input.data==='string'&&input.data.length===4*Math.ceil(length/3),400,'Invalid upload part.');
      const bytes=Buffer.from(input.data,'base64');
      check(bytes.length===length&&bytes.toString('base64')===input.data,400,'Invalid upload data.');
      const key='p:'+draft.upload+':'+input.part;
      await save(key,input.data,21600,false);
      check(await get(key)===input.data,503,unavailable);
      return {ok:true,part:input.part};
    }
    if(action==='inspect'){
      const draft=await getDraft(input.upload,binding);
      const state=await live();
      check(input.head===draft.head&&draft.head===state.head,409,stale);
      const bytes=await assemble(draft);
      let info;
      try{ info=await inspect(bytes) }catch(e){throw new Problem(422,e.message)}
      check(info.versionCode>state.versionCode&&newer(info.versionName,state.versionName),409,
        'Choose a newer signed build than v'+state.versionName+' (Android code '+state.versionCode+'). The live app is unchanged.');
      const ticket=draft.ticket||mint();
      await put('draft:'+draft.upload,{...draft,ticket},1800);
      await put('review:'+ticket,{...draft,info,ticket},1800);
      return {...info,ticket};
    }
    if(action==='cancel'){
      const item=await active();
      check(item&&item.job===input.job&&item.status==='queued',409,'Only a queued update can be cancelled. Refresh to check the release.');
      await put('cancelled:'+item.job,{job:item.job},86400);
      return {ok:true};
    }
    check(action==='publish',400,'Unknown action.');
    check(typeof input.ticket==='string'&&identifier.test(input.ticket),400,'Review the APK first.');
    const old=await active(),state=await live();
    if(old&&old.ticket===input.ticket&&old.binding===binding)return summary(state,old);
    available(old,state);
    const record=await get('review:'+input.ticket);
    check(record&&record.binding===binding&&record.until>now(),410,expired);
    check(record.head===input.expectedHead&&state.head===record.head,409,stale);
    check(typeof input.notes==='string'&&input.notes.trim()&&input.notes.length<=240&&
      !/[<>\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(input.notes),400,'Use plain release notes up to 240 characters.');
    check(record.info.versionCode>state.versionCode&&newer(record.info.versionName,state.versionName),409,stale);
    check(digest(await assemble(record))===record.info.sha256,409,'The upload changed after review. Choose the APK again.');
    const previous=await active();
    if(previous?.ticket===record.ticket)return summary(state,previous);
    available(previous,state);
    const job={...record,job:mint(),created:now(),expires:now()+4*HOUR,status:'queued',notes:input.notes.trim(),mode};
    await put('current',job,86400);
    await cache.delete('review:'+input.ticket).catch(()=>{});
    if(dispatch){
      try{await dispatch()}catch{
        const still=await active();
        if(still?.job===job.job&&still.status==='queued'){
          job.mode='manual';
          await put('current',job,86400);
        }
      }
    }
    return summary(state,job);
  }
  async function worker(action,input,identity){
    check(identity?.run&&reference.test(identity.sha),403,'Missing workflow identity.');
    if(action==='queue'&&input.check==='1')return {pending:false};
    const job=await active();
    if(action==='queue'){
      if(!job||!['queued','running'].includes(job.status))return {pending:false};
      if(job.status==='running'&&job.run!==identity.run)return {pending:false};
      if(job.head!==identity.sha){
        if((await live()).head!==job.head)await put('current',{...job,status:'failed',error:stale},86400);
        return {pending:false};
      }
      const claim={...job,status:'running',run:identity.run,claimed:now()};
      await put('current',claim,86400);
      const same=await active();
      if(same?.run!==identity.run||same.job!==job.job)return {pending:false};
      return {pending:true,job:job.job,expectedHead:job.head,info:job.info,parts:job.parts,notes:job.notes};
    }
    check(job&&job.job===input.job&&job.run===identity.run&&job.head===identity.sha&&job.status==='running',409,'Inactive release request.');
    if(action==='part'){
      check(/^(0|[1-9]\d{0,2})$/.test(input.part),400,'Invalid part.');
      return readPart(job,Number(input.part));
    }
    check(action==='result'&&typeof input.success==='boolean',400,'Invalid workflow result.');
    if(input.success){
      check(reference.test(input.head)&&input.url==='https://github.com/Maviyaa/car-app/releases/tag/v'+job.info.versionName,400,'Invalid release destination.');
      await put('current',{...job,status:'published',finished:now(),newHead:input.head},86400);
    }else{
      await put('current',{...job,status:'failed',finished:now(),
        error:'GitHub could not finish this release. Check the workflow and live version before retrying.'},86400);
    }
    return {ok:true};
  }
  return {owner,worker};
}
module.exports={queue,Problem,PART};
