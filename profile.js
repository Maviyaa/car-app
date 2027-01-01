(() => {
 'use strict';
 const $=id=>document.getElementById(id),n=window.AltisNative,web=!n;
 const model={
   altis:{make:'Toyota',name:'Corolla Altis',badge:'assets/toyota.svg',plate:'ALTIS',type:'Sedan',trims:[['','Altis'],['16','Altis 1.6'],['18','Altis 1.8'],['grande','Altis Grande']]},
   alto:{make:'Suzuki',name:'Alto',badge:'assets/suzuki.svg',plate:'ALTO',type:'Hatchback',trims:[['','AGS'],['vxr','VXR AGS'],['vxl','VXL AGS']]}
 };
 // Extra trim labels share their model's artwork. Never execute remote model code.
 function variants(catalog){
   if(!catalog||!Array.isArray(catalog.variants))return;
   for(const item of catalog.variants){
     const list=model[item.car].trims;
     if(list.length>=16||list.some(([id])=>id===item.id))continue;
     list.push([item.id,item.name]);
     if(opened&&selection&&selection.car===item.car)$('setupTrim').add(new Option(item.name,item.id));
   }
 }
 const key='studio.profile.v1';
 const maxYear=Math.min(2100,Math.max(2027,new Date().getFullYear()));
 const settingsKey=car=>car==='alto'?'altis.studio.alto.v1':'altis.studio.settings.v1';
 const text=(s,max)=>typeof s==='string'?s.replace(/[<>\u0000-\u001F\u007F-\u009F\u2028-\u202E\u2066-\u2069\uFFFD]/g,'').trim().slice(0,max).replace(/[\uD800-\uDBFF]$/,''):'';
 const get=k=>{try{return JSON.parse(sessionStorage.getItem(k)||'null')}catch{return null}};
 const store=(k,item)=>{try{sessionStorage.setItem(k,JSON.stringify(item));return true}catch{return false}};
 function validate(p){
   if(!p||typeof p!=='object'||Array.isArray(p)||Number(p.v)!==1||!['altis','alto'].includes(p.car)||!Number.isInteger(p.paint)||!Garage.paints[p.paint])return null;
   const m=model[p.car];
   if(p.trim&&!m.trims.some(t=>t[0]===p.trim))return null;
   let year=String(p.year||'');
   if(year&&(!/^\d{4}$/.test(year)||+year<(p.car==='altis'?2014:2019)||+year>maxYear))return null;
   return {v:1,car:p.car,year,trim:p.trim||'',name:text(p.name,22),plate:text(text(p.plate,9).toUpperCase(),9),paint:p.paint};
 }
 function defaults(car){
   const prefs=get(settingsKey(car))||{},saved=validate({...get(key+'.'+car),v:1,car,paint:0});
   return validate({v:1,car,year:saved?saved.year:'',trim:saved?saved.trim:'',name:prefs.driver==='Driver'?'':prefs.driver,plate:prefs.plate===model[car].plate?'':prefs.plate,paint:Number.isInteger(prefs.paint)&&Garage.paints[prefs.paint]?prefs.paint:0});
 }
 function current(){
   const c=get(key);
   return ['altis','alto'].includes(c)?defaults(c):null;
 }
 let selection,opened=false,started=false,boot,notice='',drafts={};
 const colours=['#71dbff','#8ba9ff','#c2a0ff','#ff7b9e','#ffb162','#64e6b2'];
 const names=['Ice','Glacier','Orchid','Rose','Ember','Mint'];
 variants(window.StudioCatalog);
 const host=$('setup');
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened&&!started)cancel()});
 const dIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
 function mount(){
   if($('studioStart'))return;
   host.innerHTML=`
   <div class="setupShell">
    <header class="setupTop">
     <div class="setupBrand"><svg viewBox="0 0 44 37" fill="none" aria-hidden="true"><path d="M1 32 18 4h9L10 32Z" fill="currentColor"/><path d="m30 8 13 24H18l5-8h7l-5-8Z" fill="currentColor"/></svg><strong>Altis Studio</strong><small>1.7</small></div>
     <div class="setupActions">
      ${web?'<a class="getApk" id="apkDownload" download="Altis-Studio.apk" href="/api/download">'+dIcon+' Download APK</a>':''}
      <button id="setupClose" aria-label="Cancel changes">${symbol('close')}</button>
     </div>
    </header>
    <section class="vehicleChoice" id="vehicleChoice">
      <div class="choiceIntro"><h1>Choose your car</h1>
        <p>${web?'Preview the dashboard here, or install the Android app on your car screen.':'Set up your dashboard while parked. You can change these details later.'}</p>
      </div>
      <div class="rideCards">${Object.keys(model).map(id=>'<button class="rideCard" id="select-'+id+'"><span class="choicePhoto carWrap"></span><span class="rideCaption"><img alt="" src="'+model[id].badge+'"><span><small>'+model[id].make+'</small><strong>'+model[id].name+(id==='alto'?' AGS':'')+'</strong></span><i>'+symbol('right')+'</i></span></button>').join('')}</div>
      <p class="choiceNote">${web?'Android 6+ with a compatible System WebView. Test audio and the camera before changing Home. <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Website privacy</a>':'Your car profile stays on this device.'}</p>
    </section>
    <div class="setupBody" id="personalise" hidden>
     <section class="setupStage">
      <div class="setupHeading"><span id="studioMake"></span><h1 id="studioName"></h1></div>
      <div class="setupShowroom"><div class="carWrap" id="studioArt"></div></div>
      <div class="setupColours"><div id="studioPaints"></div><span id="studioFinish"></span></div>
     </section>
     <section class="setupOptions">
      <div class="setupChoose"><button id="chooseAgain">${symbol('left')} Change car</button><h2>Your dashboard</h2></div>
      <div class="setupFields">
       <label>Year<select id="setupYear"></select></label><label>Variant<select id="setupTrim"></select></label>
       <label>Driver name<input id="setupName" autocomplete="off" maxlength="22" placeholder="Optional"></label><label>Number plate<input placeholder="Optional" id="setupPlate" autocomplete="off" maxlength="9" spellcheck="false"></label>
      </div>
      <div class="appearance">
       <label>Theme<select id="setupTheme"><option value="">Choose theme</option><option value="studio">Studio</option><option value="midnight">Midnight</option><option value="graphite">Graphite</option></select></label>
       <div class="ambient"><span>Accent light</span><div id="setupAccents"></div></div>
      </div>
      <div class="setupFoot">
       <p id="setupNotice" role="status" hidden></p>
       <button class="studioPrimary" id="studioStart">${symbol(web?'play':'car')}<span>${web?'Preview dashboard':'Start launcher'}</span></button>
      </div>
     </section>
    </div>
   </div>`;
   if(web&&location.protocol==='file:')$('apkDownload').href='Altis-Studio.apk';
   names.forEach((name,i)=>{
     const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);
     b.style.setProperty('--light',colours[i]);b.onclick=()=>{selection.accent=i;draw()};
     $('setupAccents').appendChild(b);
   });
   $('setupTheme').onchange=e=>{selection.theme=e.target.value;draw()};
   $('chooseAgain').onclick=chooseModel;
   Garage.paints.forEach(([name,colour],index)=>{
     const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);
     b.style.setProperty('--paint',colour);b.onclick=()=>{selection.paint=index;draw()};$('studioPaints').appendChild(b);
   });
   for(const id of Object.keys(model))$('select-'+id).onclick=()=>{
     selection=drafts[id]||draft(id);showForm();
   };
   $('setupYear').onchange=e=>{selection.year=e.target.value;draw()};
   $('setupTrim').onchange=e=>{selection.trim=e.target.value;draw()};
   $('setupName').oninput=e=>{selection.name=e.target.value};
   $('setupPlate').oninput=e=>{selection.plate=e.target.value;draw()};
   $('setupClose').onclick=cancel;
   $('studioStart').onclick=apply;
 }
 function draft(id,base){
   const prefs=get(settingsKey(id))||{},saved=get(key+'.'+id);
   const p=base||defaults(id);
   const known=!!(base||saved);
   return Object.assign({},p,{
     paint:known?p.paint:-1,trim:known?(p.trim||'base'):'',
     theme:known?(prefs.theme||'studio'):'',
     accent:known?(Number.isInteger(prefs.accent)?prefs.accent:0):-1,
     originalAccent:prefs.accent
   });
 }
 // Send only the model selected for this link. A draft must not change the active preview.
 function downloadCar(link,car){
   if(!web||!link||location.protocol==='file:')return;
   link.setAttribute('href','/api/download'+(car==='altis'||car==='alto'?'?car='+car:''));
 }
 function chooseModel(){
   downloadCar($('apkDownload'));
   if(selection)drafts[selection.car]=selection;
   selection=null;
   Garage.release($('studioArt'));
   $('personalise').hidden=true;$('vehicleChoice').hidden=false;
   host.dataset.stage='choice';delete host.dataset.theme;host.style.removeProperty('--mint');host.scrollTop=0;
   for(const id of Object.keys(model)){
     const node=$('select-'+id).querySelector('.choicePhoto');
     Garage.draw(node,id,0,'',false,'');
   }
 }
 function showForm(){
   downloadCar($('apkDownload'),selection.car);
   for(const node of host.querySelectorAll('.choicePhoto'))Garage.release(node);
   $('vehicleChoice').hidden=true;$('personalise').hidden=false;host.scrollTop=0;
   host.dataset.stage='form';message('');fill();
 }
 function message(s){notice=s;if($('setupNotice')){$('setupNotice').hidden=!s;$('setupNotice').textContent=s}}
 function draw(){
   const p=selection,m=model[p.car];
   $('studioMake').textContent=[m.make,p.year,m.type].filter(Boolean).join('  ·  ');
   $('studioName').textContent=m.name;
   $('studioFinish').textContent=p.paint<0?'Choose a paint colour':Garage.paints[p.paint][0];
   [...$('studioPaints').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===p.paint)));
   [...$('setupAccents').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===p.accent)));
   host.style.setProperty('--mint',colours[p.accent]||'#73e2ff');host.dataset.theme=p.theme;
   Garage.draw($('studioArt'),p.car,Math.max(0,p.paint),text(p.plate,9),false,'');
   if(notice)message('');
 }
 function fill(){
   const p=selection,m=model[p.car];
   const year=$('setupYear');year.textContent='';year.add(new Option('Choose year',''));
   for(let y=maxYear;y>=(p.car==='altis'?2014:2019);y--)year.add(new Option(y,y));
   year.value=p.year;
   const variant=$('setupTrim');variant.textContent='';variant.add(new Option('Choose variant',''));
   for(const [id,name] of m.trims)variant.add(new Option(name,id||'base'));
   variant.value=p.trim;$('setupName').value=p.name;$('setupPlate').value=p.plate;
   $('setupTheme').value=p.theme;draw();
 }
 function open(imported){
   mount();opened=true;selection=null;drafts={};
   if(started){window.onAltisHome();if(window.Player&&(!Player.source||Player.source()==='local'))Player.pause()}
   host.hidden=false;host.scrollTop=0;$('setupClose').hidden=!started;
   const known=imported||current();
   if(!known){chooseModel();return}
   selection=draft(known.car,known);showForm();
   if(imported)message('Check your details before continuing.');
 }
 function cancel(){
   if(!opened)return false;
   if(selection&&!started){chooseModel();return true}
   if(!started)return false;
   opened=false;host.hidden=true;for(const el of host.querySelectorAll('.carWrap'))Garage.release(el);return true;
 }
 function apply(){
   const required=[['year','Choose the model year.'],['trim','Choose a variant.'],['paint','Choose a paint colour under the car.'],['theme','Choose a dashboard theme.'],['accent','Choose an accent light colour.']];
   const missing=required.find(([k])=>selection[k]===''||selection[k]===-1);
   if(missing){
     message(missing[1]);
     const target={year:'setupYear',trim:'setupTrim',paint:'studioPaints',theme:'setupTheme',accent:'setupAccents'}[missing[0]];
     const el=$(target);(el.querySelector('button')||el).focus();return;
   }
   const p=validate(Object.assign({},selection,{trim:selection.trim==='base'?'':selection.trim}));
   if(!p){message('Check your car and model year.');return}
   const k=settingsKey(p.car),prefs=get(k)||{};
   Object.assign(prefs,{driver:p.name||'Driver',plate:p.plate||model[p.car].plate,paint:p.paint,theme:selection.theme,accent:selection.accent});
   if(selection.accent!==selection.originalAccent)delete prefs.accentColor;
   if(!store(k,prefs)||!store(key+'.'+p.car,{year:p.year,trim:p.trim})||!store(key,p.car)){
     message('Storage is unavailable. Allow site data or free some space, then retry.');return;
   }
   opened=false;
   if(!started){begin(p);return}
   location.reload();
 }
 function begin(p){
   downloadCar(document.querySelector('#demoActions a[download]'),p.car);
   const m=model[p.car],trim=m.trims.find(t=>t[0]===p.trim)[1];
   const sub=p.car==='alto'?[p.year,trim].filter(Boolean).join(' · '):[p.year,p.trim?trim.replace('Altis ',''):''].filter(Boolean).join(' · ');
   window.CarProfile={id:p.car,make:m.make,name:m.name,sub,trim,year:p.year,plate:m.plate,key:settingsKey(p.car)};
   document.body.classList.toggle('alto',p.car==='alto');
   $('badge').querySelector('img').src=m.badge;$('badge').querySelector('img').alt=m.make;
   document.querySelector('.modelName').textContent=m.name;document.querySelector('.modelSub').textContent=sub;
   document.querySelector('.preview h2').textContent=m.name;
   document.querySelector('.splashMark').textContent=(m.make+' · '+m.name).toUpperCase();
   $('editProfile').onclick=()=>open(null);$('appsCar').onclick=()=>open(null);
   host.hidden=true;if($('studioArt'))Garage.release($('studioArt'));started=true;boot();window.dispatchEvent(new Event('studiostarted'));
 }
 function pending(){
   if(!n||!n.takeCarSetup)return null;
   try{return validate(JSON.parse(n.takeCarSetup()))}catch{return null}
 }
 window.onAltisSetupReady=()=>{const p=pending();if(p)open(p);else message('Choose a valid Alto or Altis profile.')};
 window.onAltisSetupError=reason=>{if(reason!=='cancelled')message('Profile unavailable. Choose a small Altis Studio JSON file.')};
 window.ProfileSetup={variants,open:()=>open(null),back:cancel,active:()=>opened,start(fn){
   boot=fn;
   const incoming=pending(),p=current();
   const fallback=$('downloadFallback');if(fallback)fallback.remove();
   if(incoming||!p){
     window.onAltisHome=()=>{};window.onAltisBack=cancel;
     open(incoming);if(n&&n.ready)n.ready();
   }else begin(p);
 }};
})();
