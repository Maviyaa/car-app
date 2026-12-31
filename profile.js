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
   if(p.car==='altis'){if(year&&year!=='2015')return null;year='2015'}
   else if(year&&(!/^\d{4}$/.test(year)||+year<2019||+year>maxYear))return null;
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
 let selection,opened=false,started=false,boot,webFile='',notice='',drafts={};
 variants(window.StudioCatalog);
 const host=$('setup');
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened&&!started)cancel()});
 const dIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
 function mount(){
   if($('studioStart'))return;
   host.innerHTML=`
   <div class="setupShell">
    <header class="setupTop">
     <div class="setupBrand"><svg viewBox="0 0 44 37" fill="none" aria-hidden="true"><path d="M1 32 18 4h9L10 32Z" fill="currentColor"/><path d="m30 8 13 24H18l5-8h7l-5-8Z" fill="currentColor"/></svg><strong>Altis Studio</strong><small>Beta</small></div>
     <div class="setupActions"><button id="studioImport" title="Import profile" aria-label="Import profile">${symbol('folder')}<span>Import profile</span></button><button id="setupClose" aria-label="Cancel changes">${symbol('close')}</button></div>
    </header>
    <div class="setupBody">
     <section class="setupStage">
      <div class="setupHeading"><span id="studioMake"></span><h1 id="studioName"></h1></div>
      <div class="setupShowroom"><div class="carWrap" id="studioArt"></div></div>
      <div class="setupColours"><div id="studioPaints"></div><span id="studioFinish"></span></div>
     </section>
     <section class="setupOptions">
      <div class="setupChoose"><h2>Choose your car</h2><div class="setupModels">${Object.keys(model).map(id=>'<button id="select-'+id+'"><img src="'+model[id].badge+'" alt=""><span><small>'+model[id].make+'</small><strong>'+model[id].name+'</strong></span></button>').join('')}</div></div>
      <div class="setupFields">
       <label>Year<select id="setupYear"></select></label><label>Variant<select id="setupTrim"></select></label>
       <label>Driver name<input id="setupName" autocomplete="off" maxlength="22" placeholder="Optional"></label><label>Plate text<input id="setupPlate" autocomplete="off" maxlength="9" spellcheck="false"></label>
      </div>
      <div class="setupFoot">
       <p id="setupNotice" role="status" hidden></p>
       <button class="studioPrimary" id="studioStart">${symbol(web?'play':'car')}<span>${web?'Preview dashboard':'Start launcher'}</span></button>
       <button id="studioGet" class="studioSecondary">${web?dIcon+ ' Free Android APK':symbol('folder')+' Load setup from USB'}</button>
      </div>
     </section>
    </div>
   </div>
   <section id="studioTransfer" hidden>
    <div class="setupSheet" role="dialog" aria-modal="true" aria-labelledby="transferTitle">
     <header><h2 id="transferTitle">Android setup</h2><button id="transferClose" aria-label="Close">${symbol('close')}</button></header>
     <div id="profileReadout"></div>
     <p>Install the same APK for either car. Choose your car on first launch or import your saved profile.</p>
     <a class="studioPrimary" id="apkDownload" download="Altis-Studio.apk" href="downloads/Altis-Studio.apk">${dIcon} Download APK</a>
     <a id="profileDownload" class="studioSecondary" download="Altis-Profile.json">${dIcon} Save car profile</a>
     <a id="backupAPK" download="Altis-Studio.apk" href="/downloads/Altis-Studio.apk">Backup download</a><a id="appOpen">Open in installed app</a>
     <p class="transferNote">Using USB? Copy both files to the drive. Install the APK, then tap Import profile and choose the JSON file. Your profile includes any name and plate you enter. We count website requests by car model. GitHub hosts the APK.</p>
    </div>
   </section>
   <input id="studioFile" type="file" accept=".json,.altis,application/json" hidden>`;
   Garage.paints.forEach(([name,colour],index)=>{
     const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);
     b.style.setProperty('--paint',colour);b.onclick=()=>{selection.paint=index;draw()};$('studioPaints').appendChild(b);
   });
   for(const id of Object.keys(model))$('select-'+id).onclick=()=>{
     if(selection.car===id)return;
     drafts[selection.car]=selection;
     selection=drafts[id]||defaults(id);
     message('');fill();
   };
   $('setupYear').onchange=e=>{selection.year=e.target.value;draw()};
   $('setupTrim').onchange=e=>{selection.trim=e.target.value;draw()};
   $('setupName').oninput=e=>{selection.name=e.target.value};
   $('setupPlate').oninput=e=>{selection.plate=e.target.value;draw()};
   $('setupClose').onclick=cancel;
   $('studioStart').onclick=apply;
   $('studioGet').onclick=web?transfer:choose;
   $('studioImport').onclick=choose;
   $('transferClose').onclick=closeSheet;
   $('studioTransfer').onclick=e=>{if(e.target===$('studioTransfer'))closeSheet()};
   $('studioFile').onchange=async e=>{
     const file=e.target.files&&e.target.files[0];e.target.value='';
     if(!file)return;
     if(file.size>4096){message('Choose a profile saved by Altis Studio.');return}
     try{const data=validate(JSON.parse(await file.text()));if(!data)throw Error();open(data)}catch{message('This profile could not be read. Choose an Altis Studio JSON file.')}
   };
 }
 function choose(){if(n&&n.chooseCarSetup)n.chooseCarSetup();else $('studioFile').click()}
 function message(s){notice=s;if($('setupNotice')){$('setupNotice').hidden=!s;$('setupNotice').textContent=s}}
 function closeSheet(){
   if(!$('studioTransfer'))return;
   $('studioTransfer').hidden=true;host.querySelector('.setupShell').removeAttribute('inert');
   if(webFile)URL.revokeObjectURL(webFile);webFile='';
 }
 function transfer(){
   const p=validate(selection);if(!p)return;
   const m=model[p.car],flat=Object.fromEntries(Object.entries(p).filter(([k,v])=>v!==''));
   $('profileReadout').textContent=[m.make+' '+m.name,p.year,Garage.paints[p.paint][0]].filter(Boolean).join('  ·  ');
   if(webFile)URL.revokeObjectURL(webFile);
   webFile=URL.createObjectURL(new Blob([JSON.stringify(flat,null,2)],{type:'application/json'}));
   $('profileDownload').href=webFile;
   $('appOpen').href='altisstudio://setup?'+new URLSearchParams(flat).toString();
   $('appOpen').hidden=!/Android/i.test(navigator.userAgent);
   if(location.protocol==='file:')$('apkDownload').href='Altis-Studio.apk';else if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))$('apkDownload').href='/api/download?car='+p.car;
   $('studioTransfer').hidden=false;host.querySelector('.setupShell').setAttribute('inert','');$('transferClose').focus();
 }
 function draw(){
   const p=selection,m=model[p.car],trim=m.trims.find(([k])=>k===p.trim)[1];
   $('studioMake').textContent=[m.make,p.year,p.car==='alto'?trim:'Sedan'].filter(Boolean).join('  ·  ');
   $('studioName').textContent=m.name;
   $('studioFinish').textContent=Garage.paints[p.paint][0];
   [...$('studioPaints').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===p.paint)));
   Garage.draw($('studioArt'),p.car,p.paint,text(p.plate,9),false,'');
 }
 function fill(){
   const p=selection,m=model[p.car];
   for(const k of Object.keys(model))$('select-'+k).setAttribute('aria-pressed',String(p.car===k));
   const year=$('setupYear');year.textContent='';
   if(p.car==='altis'){year.add(new Option('2015','2015'));year.disabled=true}
   else{
     year.disabled=false;year.add(new Option('Optional',''));
     for(let y=maxYear;y>=2019;y--)year.add(new Option(y,y));
   }
   year.value=p.year;
   $('setupTrim').textContent='';
   for(const [key,name] of m.trims)$('setupTrim').add(new Option(name,key));
   $('setupTrim').value=p.trim;$('setupName').value=p.name;$('setupPlate').value=p.plate;$('setupPlate').placeholder=m.plate;
   draw();
 }
 function open(imported){
   mount();closeSheet();opened=true;drafts={};
   if(started){window.onAltisHome();if(window.Player)Player.pause()}
   host.hidden=false;host.scrollTop=0;$('setupClose').hidden=!started;
   selection=imported||current()||defaults('altis');
   message(imported?'Profile received. Check your details before continuing.':'');
   fill();
 }
 function cancel(){
   if(!opened)return false;
   if(!$('studioTransfer').hidden){closeSheet();return true}
   if(!started)return false;
   opened=false;host.hidden=true;Garage.release($('studioArt'));return true;
 }
 function apply(){
   const p=validate(selection);
   if(!p){message('Check your car and model year.');return}
   const k=settingsKey(p.car),prefs=get(k)||{};
   Object.assign(prefs,{driver:p.name||'Driver',plate:p.plate||model[p.car].plate,paint:p.paint});
   if(!store(k,prefs)||!store(key+'.'+p.car,{year:p.year,trim:p.trim})||!store(key,p.car)){
     message('Storage is unavailable. Allow site data or free some space, then retry.');return;
   }
   opened=false;
   if(!started){begin(p);return}
   location.reload();
 }
 function begin(p){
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
   if(incoming||!p){
     window.onAltisHome=()=>{};window.onAltisBack=cancel;
     open(incoming);if(n&&n.ready)n.ready();
   }else begin(p);
 }};
})();
