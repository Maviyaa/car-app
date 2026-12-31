(() => {
 'use strict';
 const site='https://car-app-psi-rose.vercel.app';
 const localOrigin='http://127.0.0.1';
 const localURL=localOrigin+'/car%20launcher/Altis%20Studio/publisher/';
 const local=location.origin===localOrigin&&location.href.startsWith(localURL);
 const endpoint=localURL+'index.php?action=';
 let child=null,confirm=null;
 const expired='Sign out of the dashboard, then sign back in to enable publishing.';
 async function permit(){
   if(local){
     if(!window.opener||window.opener.closed)throw Error('Open this window from the signed-in owner dashboard.');
     return new Promise((resolve,reject)=>{
       const id=crypto.randomUUID();
       const timer=setTimeout(()=>{confirm=null;reject(Error(expired))},18000);
       confirm={id,resolve:value=>{clearTimeout(timer);confirm=null;value?resolve(value):reject(Error(expired))}};
       window.opener.postMessage({type:'altis-request',id},site);
     });
   }
   if(location.origin!==site)throw Error('Open the production owner dashboard to publish.');
   const response=await fetch('/api/owner?action=publish-permit',{
     cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(15000)
   });
   if(!response.ok)throw Error(expired);
   const data=await response.json();
   if(typeof data.permit!=='string')throw Error('Refresh this page and sign in again.');
   return data.permit;
 }
 async function send(action,body={},head){
   const file=action==='inspect';
   if(file&&(body.size<65536||body.size>67108864))throw Error('Choose a signed APK between 64 KB and 64 MB.');
   const headers={'Content-Type':file?'application/octet-stream':'application/json','X-Altis-Permit':await permit()};
   if(file)headers['X-Altis-Head']=head;
   let response;
   try{
     response=await fetch(endpoint+action,{
       method:'POST',headers,mode:local?'same-origin':'cors',referrerPolicy:'no-referrer',
       credentials:'omit',cache:'no-store',redirect:'error',body:file?body:JSON.stringify(body),
       signal:AbortSignal.timeout(action==='publish'?270000:action==='inspect'?115000:50000)
     });
   }catch{
     throw Error(action==='publish'?'The connection ended. Reopen the manager to check the live version before retrying.':'Cannot reach this PC. Start Laragon and allow local network access, or choose Open on this PC.');
   }
   let result;
   try{result=await response.json()}catch{throw Error('The local publisher did not respond. Check Laragon on the build PC.')}
   if(!response.ok)throw Error(result.error||'Could not complete this request.');
   return result;
 }
 window.PublishBridge={
   localURL,
   current:()=>send('current'),
   inspect:(file,head)=>send('inspect',file,head),
   publish:({ticket,notes,expectedHead})=>send('publish',{ticket,notes,expectedHead})
 };
 // For browsers which require the build tools to run in a separate tab.
 // Only the tab we opened can request the scoped proof. No key or ticket in URLs.
 window.addEventListener('message',async e=>{
   if(local){
     if(e.origin===site&&e.source===window.opener&&e.data?.type==='altis-response'&&confirm&&confirm.id===e.data.id)confirm.resolve(e.data.proof);
     return;
   }
   if(!child||child.closed||e.source!==child||e.origin!==localOrigin||document.getElementById('dashboard').hidden)return;
   if(e.data?.type==='altis-published'){window.dispatchEvent(new Event('studio-published'));return}
   if(e.data?.type!=='altis-request'||typeof e.data.id!=='string'||e.data.id.length>50)return;
   const proof=await permit().catch(()=>null);
   if(e.source===child&&!document.getElementById('dashboard').hidden)
     e.source.postMessage({type:'altis-response',id:e.data.id,proof},localOrigin);
 });
 if(local){
   window.addEventListener('DOMContentLoaded',()=>{
     if(window.opener)document.getElementById('openPublisher').click();
   });
   window.addEventListener('studio-published',()=>window.opener?.postMessage({type:'altis-published'},site));
 }else{
   document.addEventListener('click',event=>{
     if(!event.target.closest('#publishLocal'))return;
     event.preventDefault();
     if(child&&!child.closed)child.close();
     child=window.open(localURL,'_blank');
   });
   window.addEventListener('studio-signed-out',()=>{
     if(child&&!child.closed)child.close();
     child=null;
   });
 }
})();
