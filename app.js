window.ProfileSetup.start(function initializeLauncher(){
 'use strict';
 const $=id=>document.getElementById(id), each=(sel,fn)=>document.querySelectorAll(sel).forEach(fn);
 const native=window.AltisNative,auto=window.CarProfile,key=auto.key;
 const tier=()=>document.documentElement.dataset.performance;
 const compact=()=>tier()==='ultra'||tier()==='lite';
 const prefs={driver:'Driver',plate:auto.plate,paint:0,accent:0,hours:false,lights:true,
   gps:false,limit:100,brightness:85,sysLight:true,nightMode:'off',autoPark:false,city:'Islamabad',live:false,
   motion:(!!native&&tier()!=='premium')||matchMedia('(prefers-reduced-motion: reduce)').matches,intro:true,voice:false};
 try{Object.assign(prefs,JSON.parse(sessionStorage.getItem(key)||'{}'))}catch{}
 if(!Number.isInteger(prefs.paint)||!Garage.paints[prefs.paint])prefs.paint=0;
 document.body.classList.toggle('reduce',prefs.motion);
 const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(prefs))}catch{}};
 const same=(sel,str)=>each(sel,el=>{if(el.textContent!==str)el.textContent=str});
 const presets=[['Ice','#71dbff'],['Glacier','#8ba9ff'],['Orchid','#c2a0ff'],['Rose','#ff7b9e'],['Ember','#ffb162'],['Mint','#64e6b2']];
 if(!Number.isInteger(prefs.accent)||!presets[prefs.accent])prefs.accent=0;
 let colors=[];
 let tab='garage',page='home',toneTimer,toastTimer,hideTimer,closeTimer,tripStart=Date.now(),appGeneration=0;

 const isNative=!!native;
 document.body.classList.toggle('native',isNative);
 function showToast(message){
   $('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);
   toastTimer=setTimeout(()=>$('toast').hidden=true,3200);
 }
 window.showToast=showToast;
 function openTab(which){
   tab=which;
   each('#tabs button',el=>el.setAttribute('aria-pressed',String(el.dataset.tab===which)));
   each('#prefs>section',el=>el.hidden=el.id!==which);$('prefs').scrollTop=0;
   if(which==='garage')Garage.refresh();
 }
 function go(next){
   if(!$(next)||!$(next).classList.contains('view'))return;
   if(next==='vehicle')endWelcome(true);
   if(document.activeElement)document.activeElement.blur();
   if(page==='apps'){appGeneration++;window.onPanelAppsReady=null}
   const previous=page;page=next;vehicle.page(next);each('.view',v=>v.hidden=v.id!==page);
   controls.page(next);instruments.page(next,previous);
   if(page==='settings')openTab(tab);
   if(page==='home'||page==='settings')Garage.refresh();
   if(page==='apps')renderApps();
   if(page==='drive')syncTrack();
   if(page==='home'||page==='navigation')Atlas.visible();
   Player.visible();tick();
 }
 window.go=go;
 function configure(which){tab=which;go('settings')}
 window.onAltisHome=()=>{endWelcome(true);go('home')};
 window.onAltisBack=()=>{
   if(ProfileSetup.active())return ProfileSetup.back();
   if(!$('welcomeScreen').hidden){endWelcome(true);return true}
   if(window.StudioUpdates&&StudioUpdates.back())return true;
   if(page==='panelCheck'){go('settings');return true}
   if(page==='instruments')return instruments.back();
   if(page==='controls'&&controls.back())return true;
   if(page==='vehicle'&&vehicle.back())return true;
   if(page==='library'&&Player.back())return true;
   if(page==='navigation'&&Atlas.back())return true;
   if(page==='home')return false;
   go('home');return true;
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape')window.onAltisBack()});
 each('[data-view]',el=>el.onclick=()=>go(el.dataset.view));
 each('[data-tab]',el=>el.onclick=()=>openTab(el.dataset.tab));
 each('[data-os]',el=>el.onclick=()=>native&&native[el.dataset.os]());

 $('locationPrefs').onclick=()=>configure('location');
 $('garageShortcut').onclick=()=>configure('garage');

 $('expand').onclick=async()=>{
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
   catch{showToast('Full screen is unavailable in this browser.')}
 };
 const pad=n=>String(n).padStart(2,'0');
 let dateStamp='',cachedDate='';
 function tick(){
   if(window.StudioUpdates)StudioUpdates.refresh();
   const now=new Date(),h=now.getHours(),mins=Math.max(0,Math.floor((Date.now()-tripStart)/60000));
   same('.time',(prefs.hours?pad(h):h%12||12)+':'+pad(now.getMinutes()));
   same('.meridian',prefs.hours?'':h<12?'AM':'PM');
   const day=now.getFullYear()*10000+now.getMonth()*100+now.getDate();
   if(dateStamp!==day){dateStamp=day;cachedDate=now.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}
   same('.date',cachedDate);
   same('.tripTime',pad(Math.floor(mins/60))+':'+pad(mins%60));
   if(page==='drive')syncTrack();
 }
 $('clock').onclick=()=>{$('hours').checked=prefs.hours=!prefs.hours;save();tick()};
 function syncTrack(){
   const t=Player.current();if($('driveTitle').textContent!==t.title)$('driveTitle').textContent=t.title;
   if($('driveCover').getAttribute('src')!==t.cover)$('driveCover').src=t.cover;
   const button=$('driveToggle'),icon=t.source==='bluetooth'?'toggle':t.playing?'pause':'play';
   button.setAttribute('aria-label',icon==='toggle'?'Send play or pause to the active media app':t.playing?'Pause':'Play');
   if(button.dataset.iconState!==icon){button.innerHTML=icon==='toggle'?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5v14l10-7zm12 0h2.8v14H15zm5 0h2.8v14H20z"/></svg>':symbol(icon);button.dataset.iconState=icon}
 }
 $('driveTrack').onclick=()=>go('library');
 for(const [id,cmd] of [['driveToggle','toggle'],['drivePrev','prev'],['driveNext','next']]){
   $(id).onclick=()=>{Player[cmd]();setTimeout(syncTrack,90)};
 }
 const gpsControl=window.AltisLocation.create({
   prefs,save,configure,
   restart(){tripStart=Date.now();tick();showToast('Trip restarted')},
   hidden(){endWelcome(true)},visible:tick
 });
 const useGPS=gpsControl.enable;
 const mediaCache={};
 for(const k of ['photo','recording'])try{mediaCache[k]=sessionStorage.getItem(key+'.'+k)||''}catch{}
 function renderCar(){
   syncNight();
   Garage.update(Object.assign({},prefs,{liveLights:vehicle.lights()}),mediaCache.photo);
   vehicle.paint(Garage.paints[prefs.paint][1]);
   const custom=!!mediaCache.photo;
   $('finish').textContent=custom?'Your photo':Garage.paints[prefs.paint][0]+' · '+auto.sub;
   $('lampSwitch').setAttribute('aria-pressed',String(prefs.lights));$('lampSwitch').disabled=custom;
   $('plate').disabled=custom;
   $('resetPhoto').hidden=!custom;$('prevPaint').hidden=$('nextPaint').hidden=custom;
   each('#paints button',(el,index)=>{el.setAttribute('aria-pressed',String(!custom&&prefs.paint===index));el.disabled=custom});
 }
 const theme=$('theme');
 function applyTheme(value){
   document.body.dataset.theme=theme.value=['midnight','graphite'].includes(value)?value:'studio';
 }
 applyTheme(prefs.theme);
 theme.onchange=()=>{prefs.theme=theme.value;applyTheme(prefs.theme);save()};
 const swatches=$('accents'),accentName=document.createElement('small');
 accentName.id='accentName';swatches.previousElementSibling.appendChild(accentName);
 swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Accent colour');
 function luminance(hex){
   const [r,g,b]=hex.slice(1).match(/../g).map(pair=>{
     const c=parseInt(pair,16)/255;
     return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
   });
   return .2126*r+.7152*g+.0722*b;
 }
 const minLuminance=4.5*(luminance('#1b2431')+.05)-.05;
 function catalogColors(catalog){
   if(!catalog||!Array.isArray(catalog.themes))return null;
   const list=presets.slice();
   for(const theme of catalog.themes.slice(0,6)){
     if(!theme||typeof theme!=='object'||Array.isArray(theme))continue;
     const keys=Object.keys(theme);
     if(keys.length!==2||!keys.includes('name')||!keys.includes('color'))continue;
     const {name,color}=theme;
     if(typeof name!=='string'||name.length>20||!/^[A-Za-z][A-Za-z0-9]*(?:[ -][A-Za-z0-9]+)*$/.test(name))continue;
     if(typeof color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(color)||luminance(color)<minLuminance)continue;
     const hex=color.toLowerCase();
     if(!list.some(([n,c])=>c===hex||n.toLowerCase()===name.toLowerCase()))list.push([name,hex]);
   }
   // Only an explicitly empty list clears a valid catalog.
   return catalog.themes.length&&list.length===presets.length?null:list;
 }
 function setAccent(index,remember=true){
   const [name,hex]=colors[index],css=document.documentElement.style;
   if(remember){
     // Keep the last built-in index as an offline fallback. Extras may be reordered.
     if(index<presets.length){prefs.accent=index;delete prefs.accentColor}
     else prefs.accentColor=hex;
     save();
   }
   accentName.textContent=name;
   each('#accents button',(el,n)=>el.setAttribute('aria-pressed',String(n===index)));
   if(css.getPropertyValue('--accent')===hex)return;
   css.setProperty('--accent',hex);css.setProperty('--rgb',hex.slice(1).match(/../g).map(x=>parseInt(x,16)).join(','));
   Player.visible();
 }
 function refreshAccents(catalog){
   const validated=catalogColors(catalog);
   if(!validated&&colors.length)return false;
   const next=validated||presets;
   if(next.length===colors.length&&next.every(([n,c],i)=>n===colors[i][0]&&c===colors[i][1]))return;
   const focused=colors[Array.prototype.indexOf.call(swatches.children,document.activeElement)];
   colors=next;swatches.textContent='';addOptions(colors,'accents',setAccent);
   const saved=colors.findIndex(([,hex])=>hex===prefs.accentColor);
   const selected=saved<0?prefs.accent:saved;
   setAccent(selected,false);
   if(focused){
     const index=colors.findIndex(([,hex])=>hex===focused[1]);
     swatches.children[index<0?selected:index].focus();
   }
 }
 function addOptions(list,root,select){
   list.forEach(([name,color],i)=>{
     const b=document.createElement('button');b.style.backgroundColor=color;b.title=name;b.setAttribute('aria-label',name);
     b.onclick=()=>select(i);$(root).appendChild(b);
   });
 }
 const paint=n=>{prefs.paint=(n+Garage.paints.length)%Garage.paints.length;save();renderCar()};
 addOptions(Garage.paints,'paints',paint);
 $('prevPaint').onclick=()=>paint(prefs.paint-1);$('nextPaint').onclick=()=>paint(prefs.paint+1);
 $('mainCar').onclick=()=>go('vehicle');
 $('mainCar').role='button';$('mainCar').tabIndex=0;$('mainCar').setAttribute('aria-label','Vehicle status');
 $('mainCar').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go('vehicle')}};
 $('lampSwitch').onclick=()=>{
   if(mediaCache.photo){configure('garage');return}
   prefs.lights=!prefs.lights;save();renderCar();
 };
 function syncNight(){
   const mode=['on','lights'].includes(prefs.nightMode)?prefs.nightMode:'off';
   const dim=mode==='on'||(mode==='lights'&&vehicle.lights());
   document.body.classList.toggle('night',dim);
   $('nightMode').value=mode;
   if($('qNight')){
     $('qNight').value=mode;
     $('qNightText').textContent=mode==='lights'?'Night · Auto':dim?'Night · On':'Night · Off';
     $('qNight').parentNode.title=mode==='lights'?'Dim with a live headlight signal':'Night dimming';
   }
 }
 function setNight(mode){
   prefs.nightMode=mode;save();syncNight();
   if(mode==='lights')showToast('The launcher will dim when it receives a live headlights-on signal.');
 }
 $('nightMode').onchange=e=>setNight(e.target.value);
 function applyBrightness(){
   const v=prefs.sysLight?-1:prefs.brightness;
   $('brightness').disabled=prefs.sysLight;$('brightnessValue').textContent=prefs.sysLight?'Auto':v+'%';
   if(native)native.setBrightness(v);else $('shade').style.opacity=v<0?0:1-v/100;
 }
 ['intro','hours','voice','gps','sysLight','motion','live','autoPark'].forEach(id=>{
   const field=$(id);field.checked=prefs[id];field.onchange=()=>{
     prefs[id]=field.checked;save();
     if(id==='gps')useGPS(field.checked);
     if(id==='live')weather();
     if(id==='hours')tick();
     if(id==='sysLight')applyBrightness();
     if(id==='motion'){document.body.classList.toggle('reduce',prefs.motion);window.dispatchEvent(new Event('altisperformance'))}
   };
 });
 for(const id of ['driver','plate','limit','brightness']){
   const input=$(id);input.value=prefs[id];
   input.oninput=()=>{
     if(id==='limit')return;
     prefs[id]=id==='brightness'?Number(input.value):input.value.trim();save();
     if(id==='plate')renderCar();
     if(id==='brightness')applyBrightness();
   };
   input.onchange=()=>{
     if(id==='limit'){input.value=prefs.limit=Math.min(250,Math.max(10,Math.round(+input.value||100)));gpsControl.refresh()}
     if(id==='driver'||id==='plate')input.value=prefs[id]=prefs[id]||(id==='driver'?'Driver':auto.plate);
     save();
   };
 }
 function attachPersonal(field,button,remove){
   const photo=field==='photo',update=()=>{
     $(remove).hidden=!mediaCache[field];
     if(photo)renderCar();
     else $(button).textContent=mediaCache[field]?'Replace audio':'Choose audio';
   };
   function storeMedia(url){
     try{
       if(url)sessionStorage.setItem(key+'.'+field,url);else sessionStorage.removeItem(key+'.'+field);
       mediaCache[field]=url;update();
     }catch{showToast('Insufficient space. Choose a smaller file.')}
   }
   $(button).onclick=()=>$(field).click();
   $(remove).onclick=()=>storeMedia('');
   $(field).onchange=()=>{
     const file=$(field).files[0];$(field).value='';if(!file)return;
     if(file.size>(photo?15000000:1700000)){showToast(photo?'Choose a photo smaller than 15 MB.':'Choose a greeting smaller than 1.7 MB.');return}
     if(photo&&!/^image\/(png|webp|jpeg|avif)$/i.test(file.type)){showToast('Choose a JPG, PNG, AVIF or WebP photo.');return}
     if(!photo&&!/^audio\//i.test(file.type)){showToast('Choose a playable audio file.');return}
     const read=new FileReader();read.onerror=()=>showToast('The file could not be read.');
     read.onload=()=>{
       if(!photo){
         const a=new Audio();a.preload='metadata';a.onloadedmetadata=()=>{
           if(a.duration>12||!Number.isFinite(a.duration))showToast('Choose a greeting up to 12 seconds.');
           else{storeMedia(read.result);prefs.voice=$('voice').checked=true;save()}
         };a.onerror=()=>showToast('The recording could not be played.');a.src=read.result;return;
       }
       const img=new Image();img.onerror=()=>showToast('Could not open this photo.');
       img.onload=()=>{
         const canvas=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(img.width,img.height));
         canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
         canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);storeMedia(canvas.toDataURL('image/webp',.88));
       };img.src=read.result;
     };read.readAsDataURL(file);
   };update();
 }


 const welcomeAudio=new Audio();
 window.onAltisSpeechError=()=>showToast('The device voice is unavailable. You can add a personal recording.');
 function endWelcome(stop){
   clearTimeout(closeTimer);clearTimeout(hideTimer);clearTimeout(toneTimer);
   $('welcomeScreen').hidden=true;$('welcomeScreen').classList.remove('fading');
   if(stop){welcomeAudio.pause();if(native)native.stopSpeech();else if(window.speechSynthesis)speechSynthesis.cancel()}
 }
 function welcome(manual){
   endWelcome(true);
   const name=prefs.driver||'Driver',s=$('welcomeScreen');
   $('greetName').previousElementSibling.textContent=name==='Driver'?'Welcome to':'Welcome back,';
   $('greetName').textContent=name==='Driver'?auto.name:name;s.hidden=false;Garage.refresh();
   function fade(){if(prefs.motion||compact()){endWelcome(false);return}s.classList.add('fading');hideTimer=setTimeout(()=>endWelcome(false),480)}
   closeTimer=setTimeout(fade,manual||prefs.voice?(prefs.motion?1150:2650):tier()==='ultra'?550:tier()==='lite'?850:prefs.motion?1150:2650);
   if(!prefs.voice)return;
   if(mediaCache.recording){
     welcomeAudio.src=mediaCache.recording;
     welcomeAudio.onloadedmetadata=()=>{
       if(mediaCache.recording&&!s.hidden){clearTimeout(closeTimer);closeTimer=setTimeout(fade,Math.max(3100,1000*welcomeAudio.duration))}
     };
     welcomeAudio.play().catch(()=>{if(manual&&!s.hidden)showToast('Audio blocked. Check playback settings.')});
   }else if(native){
     if(!native.speak('Welcome back, '+name+'.'))window.onAltisSpeechError();
   }else if(window.speechSynthesis){
     const utterance=new SpeechSynthesisUtterance('Welcome back, '+name+'.');utterance.lang='en-GB';utterance.rate=.93;
     const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));
     if(voice){utterance.voice=voice;speechSynthesis.speak(utterance)}else if(manual)window.onAltisSpeechError();
   }else if(manual)window.onAltisSpeechError();
 }
 $('welcomeScreen').onclick=()=>endWelcome(true);
 $('badge').onclick=$('replay').onclick=()=>welcome(true);
 function renderApps(){
   const holder=$('appGrid');holder.textContent='';
   function add(label,icon,action,url){
     const b=document.createElement('button'),caption=document.createElement('span');
     if(url&&url.startsWith('data:image/png;base64,')){const image=new Image();image.alt='';image.src=url;b.appendChild(image)}
     else b.innerHTML=symbol(icon);
     caption.textContent=label;b.appendChild(caption);b.onclick=action;holder.appendChild(b);
   }
   for(const [title,glyph,id] of [['Maps','nav','navigation'],['Music','note','library'],['Drive','gauge','drive'],['Vehicle','car','vehicle'],['Controls','sliders','controls'],['Weather','weather','weather'],['Trip','timer','trip'],['Settings','gear','settings']])add(title,glyph,()=>go(id));
   for(const [title,glyph,id] of [['Engine','gauge','engine'],['Tyres','tyre','tyres'],['Parking','parking','parking'],['Car devices','devices','devices']])add(title,glyph,()=>instruments.open(id));
   if(!native)return;
   if(native.bluetoothAudioState&&Player.openBluetooth)add('BT Music','bt',()=>Player.openBluetooth());
   const generation=++appGeneration;
   const valid=()=>generation===appGeneration&&page==='apps';
   let consumed=false;
   function displayApps(){
     if(!valid()||consumed)return;
     consumed=true;window.onPanelAppsReady=null;
     try{
       const list=JSON.parse(native.apps());
       let index=0;
       function batch(){
         if(!valid())return;
         const end=Math.min(index+(compact()?6:16),list.length);
         for(;index<end;index++){
           const app=list[index];
           add(app.label,'apps',()=>{
             if(!native.launch(app.packageName))showToast('Could not open this app.');
           },app.icon);
         }
         if(index<list.length)requestAnimationFrame(batch);
       }
       batch();
     }catch{showToast('Could not load installed apps. Android settings are still available.')}
   }
   if(native.preloadApps){
     window.onPanelAppsReady=displayApps;
     try{native.preloadApps()}catch{setTimeout(displayApps,40)}
   }else setTimeout(displayApps,40);
 }
 const cities={Islamabad:[33.69,73.04],Karachi:[24.86,67.01],Lahore:[31.55,74.34],Rawalpindi:[33.60,73.05],Faisalabad:[31.42,73.09],Multan:[30.20,71.47],Peshawar:[34.01,71.52],Quetta:[30.18,66.98],Sialkot:[32.49,74.53],Gujranwala:[32.16,74.19],Hyderabad:[25.39,68.36],Abbottabad:[34.16,73.22],Sargodha:[32.08,72.67],Bahawalpur:[29.4,71.68],Gujrat:[32.57,74.08],Sukkur:[27.7,68.86]};
 for(const city of Object.keys(cities).sort())$('city').add(new Option(city,city));
 $('city').value=prefs.city;$('city').onchange=()=>{prefs.city=$('city').value;save();weather()};
 let request=null,nextForecast;
 function forecastUI(now,note){
   const code=now&&now.weather_code,temp=now?Math.round(now.temperature_2m)+'°C':'– –';
   const condition=!now?'Local forecast':code===0?'Clear sky':code<3?'Partly cloudy':code===3?'Overcast':code<50?'Fog':code<60?'Drizzle':code<70?'Rain':code<80?'Snow':code<90?'Showers':'Thunderstorm';
   const icon=code===0?'sun':code>=50?'rain':'weather';
   $('sky').innerHTML=$('wxIcon').innerHTML=symbol(icon);
   $('temperature').textContent=temp;$('description').textContent=condition;$('updated').textContent=note;
   same('.degrees',now?temp:'Weather');same('.wxPlace',prefs.city);
   const grid=$('weatherGrid');grid.innerHTML='';
   for(const [title,name,unit] of [['Feels like','apparent_temperature','°C'],['Humidity','relative_humidity_2m','%'],['Wind','wind_speed_10m',' km/h'],['Cloud cover','cloud_cover','%']]){
     const tile=document.createElement('div'),label=document.createElement('p');label.textContent=title;
     tile.textContent=now?Math.round(now[name])+unit:'– –';tile.appendChild(label);grid.appendChild(tile);
   }
 }
 async function weather(){
   if(request)request.abort();clearTimeout(nextForecast);
   if(!prefs.live){forecastUI(null,'Switch on live weather to see current conditions.');return}
   const ctrl=request=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
   forecastUI(null,'Updating forecast…');
   const [lat,lon]=cities[prefs.city];
   try{
     const response=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m,cloud_cover',{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
     if(!response.ok)throw new Error('weather');
     const data=(await response.json()).current;
     if(!['temperature_2m','apparent_temperature','weather_code','relative_humidity_2m','wind_speed_10m','cloud_cover'].every(k=>Number.isFinite(data[k])))throw new Error('Missing readings');
     if(ctrl===request&&prefs.live)forecastUI(data,'Updated '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}));
   }catch{if(ctrl===request&&prefs.live)forecastUI(null,'Weather unavailable. Check your connection or switch live weather on again.')}
   finally{clearTimeout(timer);if(ctrl===request&&prefs.live)nextForecast=setTimeout(weather,1200000)}
 }
 const instruments=window.createInstruments({prefs,save,stopWelcome:()=>endWelcome(true)});
 window.showInstruments=instruments.open;
 $('systemDevices').onclick=()=>instruments.open('devices');
 const vehicle=window.createVehicleView({renderCar,instruments,stopWelcome:()=>endWelcome(true)});
 Player.mount();Atlas.mount();openTab('garage');refreshAccents(window.StudioCatalog);applyBrightness();
 window.onStudioCatalog=refreshAccents;
 const controls=window.createQuickControls({prefs,save,configure,applyBrightness,setNight});
 syncNight();
 document.body.classList.toggle('reduce',prefs.motion);
 attachPersonal('photo','choosePhoto','resetPhoto');attachPersonal('recording','pickAudio','resetRecording');
 tick();setInterval(()=>{if(!document.hidden&&['home','drive','trip'].includes(page))tick()},1000);weather();useGPS(!!prefs.gps);
 if(native&&native.ready)native.ready();
 if(native&&native.refreshVehicle)native.refreshVehicle();
 if(prefs.intro)welcome(false);
});
