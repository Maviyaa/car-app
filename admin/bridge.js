(() => {
 'use strict';
 // Only the signed-in dashboard calls this API. The release runner handles GitHub access.
 async function request(action,payload={},signal){
   const timeout=new AbortController();
   const stop=()=>timeout.abort();
   if(signal?.aborted)throw Error('Upload stopped.');
   signal?.addEventListener('abort',stop,{once:true});
   const timer=setTimeout(stop,action==='inspect'||action==='publish'?120000:45000);
   let response,data;
   try{
     response=await fetch('/api/publish?action='+action,{
       method:'POST',headers:{'Content-Type':'application/json'},mode:'same-origin',credentials:'same-origin',
       cache:'no-store',redirect:'error',referrerPolicy:'strict-origin-when-cross-origin',signal:timeout.signal,body:JSON.stringify(payload)
     });
     data=await response.json().catch(()=>null);
   }catch{
     const error=Error(action==='publish'?'Could not confirm submission. Check the release before trying again.':'Connection interrupted. Please try again.');
     error.transient=!signal?.aborted;
     throw error;
   }finally{
     clearTimeout(timer);
     signal?.removeEventListener('abort',stop);
   }
   if(!response.ok||!data||typeof data!=='object'){
     const error=Error(typeof data?.error==='string'&&data.error.trim()?data.error.slice(0,420):
       response.status===401?'Sign in again to publish an update.':'The update service did not respond. Please try again.');
     error.transient=[408,429,500,502,503,504].includes(response.status);
     throw error;
   }
   return data;
 }
 async function sendPart(payload,signal){
   // An indexed part is safe to resend. Never automatically retry a publish request.
   for(let attempt=0;;attempt++){
     try{return await request('chunk',payload,signal)}
     catch(error){
       if(!error.transient||attempt>=2||signal.aborted)throw error;
       await new Promise(resolve=>setTimeout(resolve,500*2**attempt));
     }
   }
 }
 function encode(buffer){
   const bytes=new Uint8Array(buffer);
   let result='';
   for(let i=0;i<bytes.length;i+=16384)result+=String.fromCharCode(...bytes.subarray(i,i+16384));
   return btoa(result);
 }
 async function inspect(file,head,onProgress,signal){
   if(file.size<65536||file.size>67108864)throw Error('Choose a signed APK between 64 KB and 64 MB.');
   const {upload,partSize}=await request('start',{size:file.size,head},signal);
   if(typeof upload!=='string'||!upload||!Number.isSafeInteger(partSize)||partSize<65536||partSize>393216)
     throw Error('Unable to start the upload. Please try again.');
   const count=Math.ceil(file.size/partSize),group=new AbortController(),stop=()=>group.abort();
   if(signal?.aborted)throw Error('Upload stopped.');
   signal?.addEventListener('abort',stop,{once:true});
   let next=0,done=0;
   async function worker(){
     while(next<count&&!group.signal.aborted){
       const part=next++,offset=part*partSize;
       const bytes=await file.slice(offset,offset+partSize).arrayBuffer();
       await sendPart({upload,part,data:encode(bytes)},group.signal);
       done+=bytes.byteLength;
       onProgress?.(Math.floor(done/file.size*100));
     }
   }
   try{
     await Promise.all(Array.from({length:Math.min(count,3)},worker));
     return await request('inspect',{upload,head},signal);
   }finally{
     group.abort();
     signal?.removeEventListener('abort',stop);
   }
 }
 window.PublishBridge={
   current:()=>request('current'),
   inspect,
   publish:({ticket,notes,expectedHead})=>request('publish',{ticket,notes,expectedHead}),
   cancel:job=>request('cancel',{job})
 };
})();
