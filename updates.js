(() => {
 'use strict';
 const native=window.AltisNative,$=id=>document.getElementById(id);
 window.StudioUpdates={back:()=>false,refresh(){}};
 if(!native||!native.checkUpdate||!native.installUpdate||!native.deferUpdate)return;

 const check=$('updateCheck'),status=$('updateStatus'),speed=document.querySelector('#gpsMetric .kmh');
 const visible=id=>{const el=$(id);return el&&!el.hidden};
 const inSystem=()=>visible('settings')&&visible('system');
 let ready=false,manual=false,installing=false,cancelSent=false,pending=false,prompt=null,returnFocus=null;
 $('updateRow').hidden=false;

 // Use the same validated GPS readout and live reverse flag as the dashboard.
 // A test signal in Instruments never changes the live flag.
 const driving=()=>visible('road-reverse')||Number(speed.textContent)>0;
 function safe(){
   return ready&&!document.hidden&&!visible('setup')&&!visible('welcomeScreen')&&
     !visible('iOverlay')&&!visible('cameraPanel')&&!driving();
 }
 function eligible(){return safe()&&((visible('home')&&!visible('overheadHome'))||(manual&&inSystem()))}
 function hide(){
   if(!prompt||prompt.hidden)return;
   const restore=prompt.contains(document.activeElement);
   prompt.hidden=true;
   if(restore&&returnFocus&&returnFocus.isConnected)returnFocus.focus({preventScroll:true});
   returnFocus=null;
 }
 function refresh(){
   // Hiding the progress card must not disable the drive interlock.
   if(installing&&!cancelSent&&native.cancelUpdateForDrive&&driving()){
     cancelSent=true;
     try{native.cancelUpdateForDrive()}catch{status.textContent='Park before continuing with this update.'}
   }
   if(!pending)return;
   if(!eligible()){hide();return}
   if(!prompt.hidden)return;
   prompt.hidden=false;
   // Automatic checks never take keyboard focus away from a dashboard control.
   if(manual&&inSystem()){
     returnFocus=check;
     $('updateLater').focus({preventScroll:true});
   }
 }
 const watcher=new MutationObserver(refresh);
 function watch(){
   watcher.disconnect();
   for(const id of ['setup','home','settings','system','welcomeScreen','iOverlay','cameraPanel','road-reverse','overheadHome']){
     const el=$(id);
     if(el)watcher.observe(el,{attributes:true,attributeFilter:['hidden']});
   }
   watcher.observe(speed,{childList:true,characterData:true,subtree:true});
 }
 function clear(){
   if(!installing)watcher.disconnect();
   check.textContent='Check for updates';
   pending=false;hide();
 }
 function back(){
   if(!prompt||prompt.hidden)return false;
   clear();
   if(!installing){
     manual=false;
     status.textContent='Update postponed. Check again when parked.';
     try{native.deferUpdate()}catch{status.textContent='Could not save the reminder. Check again when parked.'}
   }
   return true;
 }
 function mount(){
   if(prompt)return;
   prompt=document.createElement('section');
   prompt.id='updatePrompt';prompt.hidden=true;
   prompt.setAttribute('role','dialog');prompt.setAttribute('aria-labelledby','updateTitle');
   prompt.setAttribute('aria-describedby','updateInfo updateNotes updateAdvice');
   prompt.innerHTML=`
     <header>
       <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
         <path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>
       </svg>
       <div><h2 id="updateTitle">Update available</h2><p id="updateInfo"></p></div>
     </header>
     <p id="updateNotes" tabindex="0"></p>
     <progress id="updateProgress" max="100" aria-label="Download progress" hidden></progress>
     <p id="updateAdvice">Install only when parked.</p>
     <footer><button id="updateLater">Later</button><button id="updateNow">Update now</button></footer>`;
   document.body.appendChild(prompt);
   $('updateLater').onclick=back;
   $('updateNow').onclick=()=>{
     if(!pending||installing||!eligible()){refresh();return}
     installing=true;
     download();
     try{native.installUpdate()}catch{receive({state:'error',message:'Could not start the update. Try again.'})}
   };
 }
 function offer(data){
   mount();
   pending=true;
   check.textContent='Review update';
   const bytes=Number(data.size),version=String(data.version||'').trim();
   const size=bytes>0&&Number.isFinite(bytes)?' · '+(bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.ceil(bytes/1024)+' KB'):'';
   $('updateTitle').textContent='Update available';
   $('updateInfo').textContent=('Altis Studio '+version).trim()+size;
   $('updateNotes').textContent=String(data.notes||'').trim();
   $('updateNotes').hidden=!$('updateNotes').textContent;
   $('updateNotes').scrollTop=0;
   $('updateProgress').hidden=true;$('updateNow').hidden=false;
   $('updateLater').textContent='Later';
   status.textContent='Update available'+(version?' · '+version:'')+'. Install only when parked.';
   watch();refresh();
 }
 function download(percent){
   const known=Number.isInteger(percent)&&percent>=0&&percent<=100;
   const message=known?'Downloading · '+percent+'%':'Starting download…';
   check.disabled=true;status.textContent=message;
   if(check.textContent!=='Updating…')check.textContent='Updating…';
   if(!pending){refresh();return} // Hidden progress stays in Settings.
   $('updateTitle').textContent=message;
   $('updateNotes').hidden=true;
   if(document.activeElement===$('updateNow'))$('updateLater').focus({preventScroll:true});
   $('updateNow').hidden=true;
   $('updateLater').textContent='Hide';
   const bar=$('updateProgress');
   bar.hidden=!known;
   if(known)bar.value=percent;
   refresh();
 }
 const messages={
   permission:'Allow installs from Altis Studio in Android settings, then return.',
   installing:'Installer opened. Follow the Android prompts while parked.',
   current:'Altis Studio is up to date.',
   error:'Could not check for updates. Try again later.',
   cancelled:'Update cancelled.'
 };
 function receive(data){
   if(!data||typeof data!=='object')return;
   const state=data.state;
   if(state==='checking'){
     manual=manual||data.manual===true;
     if(!installing){check.disabled=true;status.textContent='Checking for updates…'}
     return;
   }
   if(state==='available'){
     if(installing)return;
     manual=manual||data.manual===true;
     check.disabled=false;offer(data);return;
   }
   if(state==='downloading'){
     if(!installing){installing=true;watch()}
     download(data.percent);return;
   }
   if(!Object.prototype.hasOwnProperty.call(messages,state))return;
   const notify=manual||data.manual===true||installing;
   manual=false;installing=state==='permission';check.disabled=installing;
   if(!installing)cancelSent=false;
   clear();
   const message=state==='installing'?messages.installing:String(data.message||messages[state]);
   status.textContent=notify||state==='current'?message:'Check for updates when online.';
   if(notify&&safe()&&visible('home')&&!visible('overheadHome')&&window.showToast)window.showToast(message);
 }
 check.onclick=()=>{
   if(check.disabled)return;
   manual=true;
   if(pending){refresh();return}
   receive({state:'checking',manual:true});
   try{native.checkUpdate()}catch{receive({state:'error'})}
 };
 window.StudioUpdates={back,refresh};
 window.onAltisUpdate=receive;
 window.addEventListener('studiostarted',()=>{ready=true;if(pending||installing){watch();refresh()}});
 document.addEventListener('visibilitychange',refresh);
})();
