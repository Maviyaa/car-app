(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const links=[['wifi','wifi','Wi-Fi','Join a network'],['bluetooth','bt','Bluetooth','Pair a phone'],['internet','globe','Internet','Network settings'],['location','gps','Location','GPS settings']];
 const shortcuts=[['hotspot','hotspot','Hotspot'],['dial','phone','Phone'],['files','folder','Files / USB'],['sound','speaker','Sound'],['display','display','Display'],['date','clock','Date & time']];
 const builtins=[['navigation','nav','Maps'],['library','note','Music'],['vehicle','car','Vehicle'],['apps','apps','All apps'],['drive','gauge','Drive'],['weather','weather','Weather'],['trip','timer','Trip'],['settings','gear','Settings'],['engine','gauge','Engine'],['tyres','tyre','Tyres'],['parking','parking','Parking'],['devices','devices','Car devices']];
 const defaultPins=builtins.slice(0,4).map(item=>item[0]);
 window.createQuickControls=({prefs,save,configure,applyBrightness,setNight})=>{
   const root=$('controls'),n=window.AltisNative,connected=!!(n&&n.quickStatus);
   let view='home',status={},editing=false,slot=-1,selectedApps=[],remembered=null;
   let pins=defaultPins.map((k,i)=>Array.isArray(prefs.pins)&&typeof prefs.pins[i]==='string'?prefs.pins[i]:k);
   root.innerHTML=`
    <header class="bar">
      <button id="qBack" class="orb" aria-label="Back">${symbol('left')}</button>
      <h1 id="qTitle">Quick controls</h1>
      <label class="capsule qNight"><i>${symbol('moon')}</i><span id="qNightText">Night · Off</span><select id="qNight" aria-label="Night dimming"></select></label>
      <button id="qSystem" class="capsule" aria-label="Settings">${symbol('gear')}<span>${n?'Android settings':'Settings'}</span></button>
    </header>
    <div id="qMain">
     <div class="qNetwork">${links.map(([key,icon,label,sub])=>'<button class="qCard" id="q-'+key+'" data-open="'+key+'"><i>'+symbol(icon)+'</i><strong>'+label+'</strong><small>'+sub+'</small>'+symbol('right')+'</button>').join('')}</div>
     <div class="qSliders">
      <section class="qBlock">
       <div><button id="qMute" aria-label="Mute media">${symbol('speaker')}</button><label for="qVolume">${n?'Media volume':'Music volume'}</label><output id="qVolText" for="qVolume"></output></div>
       <input type="range" id="qVolume" min="0" max="100" step="1">
      </section>
      <section class="qBlock">
       <div><i>${symbol('sun')}</i><label for="qBrightness">Brightness</label><button id="qAuto" aria-label="Use system brightness">Auto</button><output id="qLightText" for="qBrightness"></output></div>
       <input type="range" id="qBrightness" min="25" max="100" step="1">
      </section>
     </div>
     <div class="qActions">${shortcuts.map(([key,icon,label])=>'<button data-open="'+key+'">'+symbol(icon)+'<span>'+label+'</span></button>').join('')}</div>
     <div class="qBottom">
      <div class="qTitleRow"><h2 id="qPinHeading">Favourites</h2>
       <button id="qAllow" hidden>${symbol('bt')} Show Bluetooth status</button>
       <button id="qDevices">${symbol('devices')} Car devices</button>
       <button id="qEdit">${symbol('edit')} Edit</button>
      </div>
      <div id="qPins"></div>
     </div>
    </div>
    <div id="qChoose" hidden><div id="qChoices"></div></div>`;
   function open(key){
     if(n&&n.quickOpen){try{n.quickOpen(key);return}catch{}}
     if(key==='bluetooth'&&n&&n.bluetoothSettings){n.bluetoothSettings();return}
     if(key==='settings')return configure('system');
     if(key==='location')return configure('location');
     if(key==='display')return configure('display');
     if(key==='sound'&&!n)return window.go('library');
     const label=links.concat(shortcuts).find(item=>item[0]===key);
     window.showToast((label?label[2]:'This shortcut')+(n?' is unavailable on this panel.':' opens in Android. Try the APK on your panel.'));
   }
   for(const el of root.querySelectorAll('[data-open]'))el.onclick=()=>open(el.dataset.open);
   $('qNight').innerHTML=$('nightMode').innerHTML;
   $('qNight').onchange=e=>setNight(e.target.value);
   $('qSystem').onclick=()=>open('settings');
   for(const key of ['wifi','bluetooth'])$(key).onclick=()=>{if(n)open(key);else window.go('controls')};
   $('qAllow').onclick=()=>{if(n&&n.requestBluetooth)n.requestBluetooth()};
   function card(key,text,active){
     const el=$('q-'+key);
     el.classList.toggle('on',!!active);
     const detail=el.querySelector('small');
     if(detail.textContent!==text)detail.textContent=text;
     if(key==='wifi'||key==='bluetooth'){
       $(key).classList.toggle('on',!!active);
       $(key).title=text;
       $(key).setAttribute('aria-label',(key==='wifi'?'Wi-Fi':'Bluetooth')+' settings, '+text);
     }
   }
   function renderNetwork(){
     if(!connected)return;
     const s=status,access=s.btPermission===false&&s.btSupported!==false;
     card('wifi',s.wifiConnected?'Connected':s.wifiEnabled===true?(s.wifiConnected===false?'On · Not connected':'On'):s.wifiEnabled===false?'Off':'Open settings',s.wifiConnected||s.wifiEnabled);
     card('bluetooth',s.btSupported===false?'Unavailable':access?'Open settings':s.btConnected?'Device connected':s.btEnabled===false?'Off':s.btEnabled?('On'+(Number.isInteger(s.paired)?' · '+s.paired+' paired':'')):'Open settings',s.btEnabled);
     const transport={wifi:'Wi-Fi',mobile:'Mobile',ethernet:'Ethernet',vpn:'VPN',bluetooth:'Bluetooth'}[s.network];
     card('internet',s.internet===true?(transport||'Online'):s.network==='offline'?'Offline':s.internet===false?'No internet':'Open settings',s.internet===true);
     card('location',s.locationEnabled===true?'On':s.locationEnabled===false?'Off':'Open settings',s.locationEnabled);
     $('qAllow').hidden=!access||!n.requestBluetooth;
   }
   function ranged(input){
     input.style.setProperty('--pct',100*(input.value-input.min)/Math.max(1,input.max-input.min)+'%');
   }
   function volume(){
     const input=$('qVolume'),s=status;
     const min=n&&Number.isInteger(s.min)?s.min:0,max=n?s.max:100,level=n?s.volume:Math.round(Player.level()*100);
     const known=Number.isInteger(level)&&Number.isInteger(max)&&max>min&&level>=min&&level<=max;
     input.min=min;input.max=known?max:100;input.value=known?level:min;
     input.disabled=!!(n&&(!known||s.fixed||!n.mediaVolume));
     $('qMute').disabled=input.disabled||min>0;
     const muteLabel=known&&!level?'Unmute media':'Mute media';
     if($('qMute').getAttribute('aria-label')!==muteLabel){
       $('qMute').innerHTML=symbol(known&&!level?'mute':'speaker');
       $('qMute').setAttribute('aria-label',muteLabel);
     }
     $('qVolText').textContent=s.fixed?'Fixed':known?Math.round((level-min)*100/(max-min))+'%':'—';
     if(known&&level>min)remembered=level;
     ranged(input);
   }
   function setVolume(value){
     if($('qVolume').disabled)return;
     if(n){
       let ok=false;
       try{ok=n.mediaVolume(value)}catch{}
       if(!ok){window.showToast('Use the panel’s volume controls.');refresh();return}
       status.volume=value;lastState='';
     }else Player.volumeTo(value/100);
     volume();
   }
   $('qVolume').oninput=e=>setVolume(Number(e.target.value));
   $('qMute').onclick=()=>{
     const v=$('qVolume');
     setVolume(+v.value===0?Math.min(+v.max,remembered||Math.max(1,Math.round(+v.max*.25))):0);
   };
   function light(){
     $('qAuto').setAttribute('aria-pressed',String(!!prefs.sysLight));
     $('qBrightness').value=prefs.brightness;
     $('qLightText').textContent=prefs.sysLight?'System':prefs.brightness+'%';
     $('qBrightness').classList.toggle('automatic',!!prefs.sysLight);
     ranged($('qBrightness'));
   }
   function setLight(auto){
     prefs.sysLight=auto;$('sysLight').checked=auto;
     $('brightness').value=prefs.brightness;save();applyBrightness();light();
   }
   $('qBrightness').oninput=e=>{prefs.brightness=+e.target.value;setLight(false)};
   $('qAuto').onclick=()=>setLight(!prefs.sysLight);
   // Android's status bridge is synchronous. Avoid blocking first paint, and
   // coalesce activity-resume, focus and rapid view changes into one reading.
   let timer=0,frame=0,lastRead=-Infinity,lastState='',listedAt=-Infinity;
   const shown=()=>!document.hidden&&(view==='home'||view==='controls');
   function refresh(force=true){
     clearTimeout(timer);timer=0;
     if(!shown())return;
     const now=performance.now();
     if(connected&&(force||now-lastRead>1000)){
       let raw;
       try{raw=n.quickStatus()||'{}'}catch{raw='{}'}
       lastRead=now;
       if(raw!==lastState){
         try{status=JSON.parse(raw)||{}}catch{status={}}
         lastState=raw;renderNetwork();
       }
     }
     if(view==='controls'){volume();light()}
     if(connected){
       const mode=document.documentElement.dataset.performance;
       const interval=view==='controls'?5000:mode==='ultra'?20000:mode==='lite'?15000:10000;
       timer=setTimeout(refresh,Math.max(300,interval-(now-lastRead)));
     }
   }
   function resume(){
     if(!shown()){
       clearTimeout(timer);timer=0;
       if(frame)cancelAnimationFrame(frame);
       frame=0;
       if(document.hidden)lastRead=-Infinity;
       return;
     }
     if(!connected){if(view==='controls'){volume();light()}return}
     if(!frame)frame=requestAnimationFrame(()=>{
       frame=0;
       if(lastRead===-Infinity){
         clearTimeout(timer);timer=setTimeout(()=>refresh(false),0);
       }else refresh(false);
     });
   }
   window.onAltisQuickChanged=()=>refresh(true);
   window.addEventListener('focus',resume);
   document.addEventListener('visibilitychange',resume);
   function apps(reload){
     if(reload&&n&&n.apps&&performance.now()-listedAt>=15000){
       try{
         selectedApps=JSON.parse(n.apps()).filter(a=>a&&a.label&&a.packageName).map(a=>['pkg:'+a.packageName,'apps',a.label,a.icon]);
         listedAt=performance.now();
       }catch{selectedApps=[]}
     }
     return builtins.concat(selectedApps);
   }
   function appButton(target,item,handler,edit){
     const b=document.createElement('button'),cap=document.createElement('span');
     const [id,icon,title,url]=item;
     if(typeof url==='string'&&url.startsWith('data:image/png;base64,')){
       const img=new Image();img.alt='';img.decoding='async';img.loading='lazy';img.src=url;b.appendChild(img);
     }else b.innerHTML=symbol(icon);
     cap.textContent=title;b.appendChild(cap);
     if(edit){const mark=document.createElement('i');mark.innerHTML=symbol('edit');b.appendChild(mark)}
     b.dataset.app=id;b.onclick=handler;target.appendChild(b);
   }
   function start(id){
     if(['engine','tyres','parking','devices'].includes(id)){window.showInstruments(id);return}
     if(builtins.some(entry=>entry[0]===id)){window.go(id);return}
     try{if(n&&id.startsWith('pkg:')&&n.launch(id.slice(4)))return}catch{}
     window.showToast('App unavailable. Tap Edit to replace it.');
   }
   function drawPins(){
     const list=apps(false);$('qPins').textContent='';
     $('qPinHeading').textContent=editing?'Choose a shortcut to replace':'Favourites';
     $('qEdit').innerHTML=editing?symbol('check')+' Done':symbol('edit')+' Edit';
     $('qEdit').setAttribute('aria-pressed',String(editing));
     pins.forEach((id,i)=>{
       const item=list.find(a=>a[0]===id);
       appButton($('qPins'),item||['','plus','Choose app'],()=>editing||!item?choose(i):start(id),editing);
     });
   }
   function choose(index){
     slot=index;$('qChoose').hidden=false;$('qMain').hidden=true;$('qSystem').hidden=true;$('qNight').parentNode.hidden=true;
     $('qTitle').textContent='Choose favourite '+(index+1);$('qChoices').textContent='';root.scrollTop=0;
     for(const item of apps(true)){
       appButton($('qChoices'),item,()=>{
         const old=pins.indexOf(item[0]);
         if(old>=0)pins[old]=pins[index];
         pins[index]=item[0];prefs.pins=pins.slice();save();editing=false;closeList();
       });
       if(item[0]===pins[index])$('qChoices').lastChild.setAttribute('aria-current','true');
     }
   }
   function closeList(){
     slot=-1;$('qChoose').hidden=true;$('qChoices').textContent='';$('qMain').hidden=false;
     $('qSystem').hidden=false;$('qNight').parentNode.hidden=false;$('qTitle').textContent='Quick controls';drawPins();root.scrollTop=0;
   }
   function back(){
     if(slot>=0){closeList();return true}
     if(editing){editing=false;drawPins();return true}
     return false;
   }
   $('qDevices').onclick=()=>window.showInstruments('devices');
   $('qEdit').onclick=()=>{editing=!editing;drawPins()};
   $('qBack').onclick=()=>{if(!back())window.go('home')};
   if(connected)resume();
   return {back,page(next){
     view=next;
     if(next==='controls'){
       editing=false;
       apps(pins.some(id=>id.startsWith('pkg:')));closeList();refresh(false);
     }else resume();
   }};
 };
})();
