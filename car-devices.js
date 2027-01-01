(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const routes=[
  ['androidAuto','nav','Android Auto','Select the receiver app on your panel.'],
  ['carPlay','devices','Apple CarPlay','Select the receiver app on your panel.'],
  ['rearApp','camera','Reverse camera','Select your panel’s camera app.']
 ];
 const commands={prev:'Previous track',next:'Next track',play:'Play',pause:'Pause',toggle:'Play / pause',mute:'Mute',raise:'Volume up',lower:'Volume down'};
 window.createCarDevices=({prefs,save})=>{
   const n=window.AltisNative;
   let current='',screen=false,available=[],choosing='',stream=null,generation=0,monitor=0,retryAfter=0;
   if(!prefs.carApps||typeof prefs.carApps!=='object'||Array.isArray(prefs.carApps))prefs.carApps={};
   $('i-devices').innerHTML=`
    <div class="icDevices">
     <section class="panel icRoutes">
       <h2>Panel apps</h2>
       ${routes.map(([id,ic,label])=>'<div class="icRoute"><i>'+symbol(ic)+'</i><div><strong>'+label+'</strong><small id="desc-'+id+'"></small></div><button id="edit-'+id+'" aria-label="Change '+label+' app" class="orb">'+symbol('edit')+'</button><button class="capsule" id="link-'+id+'">Set up</button></div>').join('')}
       <p>Phone projection requires a compatible receiver. Pair the phone inside that app. You can use one receiver for both phones.</p>
     </section>
     <section class="panel icWheel">
       <div class="icTitle">${symbol('wheel')}<h2>Steering controls</h2></div>
       <div class="row"><label for="wheelEnable">Use media keys</label><input type="checkbox" id="wheelEnable"></div>
       <div class="icKeys"><span>Last key received</span><strong id="wheelLast" aria-live="polite">—</strong></div>
       <div id="wheelKeys">${[['prev','skipBack'],['toggle','play'],['next','skip'],['lower','speaker'],['mute','mute'],['raise','plus']].map(([key,icon])=>'<i id="key-'+key+'" title="'+commands[key]+'">'+symbol(icon)+'</i>').join('')}</div>
       <p id="wheelHint"></p>
     </section>
    </div>`;
   $('iOverlay').innerHTML=`
    <div id="receiverPicker" hidden>
     <header class="bar"><button id="receiverBack" class="orb" aria-label="Back">${symbol('left')}</button><h1 id="receiverName"></h1><button class="capsule" id="receiverClear">Unlink</button></header>
     <p id="receiverHint"></p><div id="receiverItems"></div>
    </div>
    <div id="cameraPanel" hidden>
     <div class="icVideoWrap">
      <video id="camVideo" muted playsinline autoplay disablepictureinpicture></video>
      <div id="camEmpty">${symbol('camera')}<h2 id="camTitle">Camera preview</h2><p id="camMessage"></p><button class="capsule" id="camStart">Start camera</button></div>
      <div id="camLive" hidden>Live preview</div>
      <button id="camClose" class="orb" aria-label="Close camera">${symbol('close')}</button>
     </div>
     <div class="icCameraBar"><span>Check surroundings directly. Verify camera and orientation while parked.</span><select id="camSource" aria-label="Select camera" hidden></select><button id="camFlip" class="capsule" aria-pressed="false" hidden>${symbol('mirror')} Mirror</button></div>
    </div>`;
   function loadApps(){
     try{available=n&&n.apps?JSON.parse(n.apps()).filter(a=>typeof a.packageName==='string'&&typeof a.label==='string'):[]}catch{available=[]}
   }
   const linked=id=>available.find(a=>a.packageName===prefs.carApps[id]);
   function routesUI(){
     for(const [id,ic,title,hint] of routes){
       const app=linked(id);
       $('desc-'+id).textContent=app?app.label:prefs.carApps[id]?'App unavailable · Choose again':hint;
       $('link-'+id).textContent=app?'Open':'Set up';
       $('link-'+id).classList.toggle('icConfigured',!!app);
       $('edit-'+id).hidden=!prefs.carApps[id];
     }
     $('iRearLaunch').textContent=linked('rearApp')?'Open camera app':'Link camera app';
   }
   function closeOverlay(){
     stopCamera();choosing='';$('iOverlay').hidden=true;
     $('receiverPicker').hidden=true;$('cameraPanel').hidden=true;
     $('receiverItems').textContent='';$('camSource').textContent='';
     $('iBody').hidden=false;
   }
   function openPicker(id){
     closeOverlay();loadApps();routesUI();
     choosing=id;$('iBody').hidden=true;$('iOverlay').hidden=false;$('receiverPicker').hidden=false;$('instruments').scrollTop=0;
     const title=routes.find(r=>r[0]===id)[2];
     $('receiverName').textContent=title;$('receiverClear').hidden=!prefs.carApps[id];
     $('receiverHint').textContent=!n?'Installed apps are available in the Android APK. Choose a compatible '+(id==='rearApp'?'camera':'phone projection')+' app there.':!available.length?'No launchable Android apps found. Check your panel’s original menu.':'Choose an installed '+(id==='rearApp'?'camera app. Leave the original reverse camera system enabled.':'receiver app that supports '+title+'. This shortcut opens it without changing the receiver.');
     for(const app of available){
       const b=document.createElement('button'),label=document.createElement('span');b.dataset.pkg=app.packageName;
       if(typeof app.icon==='string'&&app.icon.startsWith('data:image/png;base64,')){
         const img=new Image();img.alt='';img.src=app.icon;b.appendChild(img);
       }else b.innerHTML=symbol('apps');
       label.textContent=app.label;b.appendChild(label);
       b.setAttribute('aria-pressed',String(app.packageName===prefs.carApps[id]));
       b.onclick=()=>{prefs.carApps[id]=app.packageName;save();closeOverlay();routesUI();window.showToast(title+' shortcut saved')};
       $('receiverItems').appendChild(b);
     }
   }
   function run(id){
     if(prefs.carApps[id]&&!linked(id))loadApps();
     const app=linked(id);
     if(!app){openPicker(id);return}
     try{if(n.launch(app.packageName))return}catch{}
     window.showToast('This app could not open. Choose another app.');openPicker(id);
   }
   for(const [id] of routes){
     $('edit-'+id).onclick=()=>openPicker(id);
     $('link-'+id).onclick=()=>run(id);
   }
   $('receiverClear').onclick=()=>{if(choosing){delete prefs.carApps[choosing];save()}closeOverlay();routesUI()};
   $('receiverBack').onclick=closeOverlay;
   $('iRearApp').onclick=()=>run('rearApp');
   function notifyKey(k){
     if(!Object.prototype.hasOwnProperty.call(commands,k))return;
     $('wheelLast').textContent=commands[k];
     const key=k==='play'||k==='pause'?'toggle':k;
     for(const el of $('wheelKeys').children)el.classList.toggle('received',el.id==='key-'+key);
     if(k==='toggle'||k==='next'||k==='prev'||k==='pause')Player[k]();
     else if(k==='play'&&!Player.current().playing)Player.toggle();
   }
   const phoneAudio=()=>!!(window.Player&&Player.source&&Player.source()==='bluetooth');
   function wheel(){
     const enabled=!!prefs.wheel;
     $('wheelEnable').checked=enabled;
     $('wheelHint').textContent=n?'While parked, press a steering media button. Only keys forwarded to this launcher control music. Android handles volume.':'Preview with your keyboard’s media keys. On Android, the panel must forward steering buttons as media keys.';
     if(n&&n.enableMediaKeys)n.enableMediaKeys(enabled&&!phoneAudio());
     if(phoneAudio())$('wheelHint').textContent='Android handles steering buttons while Bluetooth audio is selected.';
     if(!enabled){
       $('wheelLast').textContent='—';
       for(const el of $('wheelKeys').children)el.classList.remove('received');
     }
   }
   $('wheelEnable').onchange=e=>{prefs.wheel=e.target.checked;save();wheel()};
   window.addEventListener('altismusicsource',wheel);
   window.onAltisMediaKey=k=>{if(prefs.wheel&&!document.hidden&&!phoneAudio())notifyKey(k)};
   document.addEventListener('keydown',e=>{
     if(n||!prefs.wheel||document.hidden||e.repeat||e.defaultPrevented)return;
     const key={MediaTrackPrevious:'prev',MediaTrackNext:'next',MediaPlayPause:'toggle',MediaPlay:'play',MediaPause:'pause',MediaStop:'pause'}[e.key];
     if(key){e.preventDefault();notifyKey(key)}
   });
   wheel();
   const video=$('camVideo');
   function stopCamera(){
     ++generation;clearInterval(monitor);
     if(stream)stream.getTracks().forEach(track=>{track.onended=null;track.stop()});
     stream=null;video.pause();video.srcObject=null;video.hidden=true;video.style.transform='';
     $('camLive').hidden=true;$('camFlip').hidden=true;$('camFlip').setAttribute('aria-pressed','false');$('camSource').hidden=true;
   }
   function cameraMessage(title,message,button){
     $('camTitle').textContent=title;$('camMessage').textContent=message;
     $('camEmpty').hidden=false;$('camStart').hidden=!button;$('camStart').textContent=button||'';
   }
   function cameraIssue(title,reason){
     stopCamera();cameraMessage(title,reason,'Try again');
   }
   async function connectCamera(device){
     stopCamera();const request=generation;
     if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
       cameraMessage('No camera interface','This screen does not offer a camera to the launcher. Try the panel’s camera app.');return;
     }
     cameraMessage('Opening camera','Allow camera access if prompted.');
     try{
       const input=device?{deviceId:{exact:device}}:{facingMode:{ideal:'environment'}};
       const next=await navigator.mediaDevices.getUserMedia({audio:false,video:input});
       if(request!==generation||!screen||current!=='parking'||document.hidden||$('cameraPanel').hidden){
         next.getTracks().forEach(track=>track.stop());
         if(request===generation)cameraIssue('Preview paused','Return to the launcher and try again.');return;
       }
       stream=next;
       const track=next.getVideoTracks()[0];
       if(!track)throw Error('No video track');
       track.onended=()=>{if(request===generation)cameraIssue('Camera disconnected','The camera stopped sending video.')};
       video.hidden=false;video.muted=true;video.srcObject=next;
       let lastTime=-1;retryAfter=Date.now()+4500;
       monitor=setInterval(()=>{
         if(request!==generation)return;
         if(!track.muted&&video.readyState>=2&&video.currentTime>lastTime){lastTime=video.currentTime;retryAfter=Date.now()+2500}
         if(Date.now()>retryAfter)cameraIssue('Video unavailable','The video stream stopped updating.');
       },400);
       await video.play();
       if(request!==generation)return;
       $('camEmpty').hidden=true;$('camLive').hidden=false;$('camFlip').hidden=false;
       try{
         const sources=(await navigator.mediaDevices.enumerateDevices()).filter(a=>a.kind==='videoinput'&&a.deviceId);
         if(request!==generation)return;
         const active=track.getSettings?track.getSettings().deviceId:device;
         const select=$('camSource');select.textContent='';
         sources.forEach((cam,i)=>select.add(new Option(cam.label||'Camera '+(i+1),cam.deviceId,false,active===cam.deviceId)));
         select.hidden=sources.length<2;
       }catch{}
     }catch(e){
       if(request!==generation)return;
       const blocked=e.name==='NotAllowedError'||e.name==='SecurityError';
       cameraIssue(blocked?'Camera access denied':'Camera unavailable',blocked?'Allow camera access in app settings to preview video.':'Check the camera connection, close other camera apps or use the panel’s camera app.');
     }
   }
   $('camSource').onchange=e=>connectCamera(e.target.value);
   $('camFlip').onclick=()=>{
     if(!stream)return;
     const flipped=$('camFlip').getAttribute('aria-pressed')!=='true';
     $('camFlip').setAttribute('aria-pressed',String(flipped));video.style.transform=flipped?'scaleX(-1)':'';
   };
   $('camStart').onclick=()=>connectCamera('');
   $('iCamera').onclick=()=>{
     closeOverlay();$('iBody').hidden=true;$('iOverlay').hidden=false;$('cameraPanel').hidden=false;$('instruments').scrollTop=0;
     cameraMessage('Camera preview','Use a camera exposed to this device. Verify the view while parked. Video stays on this screen and is not recorded.','Start camera');
   };
   $('camClose').onclick=closeOverlay;
   window.onAltisCameraPause=()=>{if(stream)cameraIssue('Camera paused','Start again when the launcher is in front.')};
   window.addEventListener('pagehide',()=>stopCamera());
   document.addEventListener('visibilitychange',()=>{if(document.hidden)window.onAltisCameraPause()});
   return {
     change(tab,active){
       if(!active||current!==tab)closeOverlay();
       current=tab;screen=active;
       if(active&&tab==='devices'){if(Object.keys(prefs.carApps).length)loadApps();routesUI()}
       if(active&&tab==='parking')$('iRearLaunch').textContent=prefs.carApps.rearApp?'Open camera app':'Link camera app';
     },
     back(){if($('iOverlay').hidden)return false;closeOverlay();return true}
   };
 };
})();
