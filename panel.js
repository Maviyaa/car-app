(() => {
 'use strict';
 const native=window.AltisNative,storageKey='studio.panel.mode.v1';
 const names={ultra:'Ultra Lite',lite:'Lite',balanced:'Balanced',premium:'Premium'};
 const tiers=Object.keys(names);
 const descriptions={
   ultra:'Smaller images and app icons, static music effects and no transitions.',
   lite:'Compact graphics and static music effects use less memory.',
   balanced:'Standard graphics with a lighter music visualizer.',
   premium:'Full graphics and smoother music effects when Reduce motion is off.'
 };
 const $=id=>document.getElementById(id);
 const show=(id,value)=>{$(id).textContent=value};
 let info={},detected=false;
 // Resolve once, before the launcher creates its first car image. No app scan or network here.
 if(native&&typeof native.panelInfo==='function')try{
   const result=JSON.parse(native.panelInfo());
   if(result&&typeof result==='object'&&!Array.isArray(result)&&tiers.includes(result.mode)){
     info=result;detected=true;
   }
 }catch{}
 const recommended=detected?info.mode:native?'lite':'balanced';
 let selected='auto',saved=true,sending=false,sent=false,view;
 try{const value=sessionStorage.getItem(storageKey);if(tiers.includes(value))selected=value}catch{}
 function active(){return selected==='auto'?recommended:selected}
 function sync(){
   document.documentElement.dataset.performance=active();
   if($('panelSummary'))show('panelSummary',(native?'':'Preview · ')+(selected==='auto'?'Auto · ':'')+names[active()]+(saved?'':' · This session only'));
 }
 sync();
 const api={
   get selected(){return selected},get active(){return active()},info:Object.freeze(info),open
 };
 window.PanelMode=api;
 function choose(tier){
   if(tier===selected||!(tier==='auto'||tiers.includes(tier)))return;
   selected=tier;
   try{sessionStorage.setItem(storageKey,tier);saved=true}catch{saved=false}
   sync();paint();
   window.dispatchEvent(new Event('panelmodechange'));
 }
 function paint(){
   const current=active();
   show('pcName',names[current]);
   show('pcDescription',descriptions[current]);
   show('pcStatus',!saved?'Session only':selected==='auto'?'Automatic':'Manual');
   show('pcAutoNote',!native?'Preview default':!detected||!info.ramMiB?'Safe default':'Recommended');
   show('pcRecommendation',names[recommended]);
   $('pcSteps').setAttribute('data-level',String(tiers.indexOf(current)+1));
   for(const el of view.querySelectorAll('[data-tier]'))el.setAttribute('aria-pressed',String(el.dataset.tier===selected));
 }
 const amount=value=>Number.isFinite(value)&&value>0?
   value<768?Math.round(value)+' MB':(value/1024).toFixed(1).replace(/\.0$/,'')+' GB':'Unknown';
 function device(){
   if(!detected){
     show('pcModel',native?'Device info unavailable':'Browser preview');
     show('pcAndroid',native?'Using a safe default':'Try different visual settings');
     show('pcUnavailableTitle',native?'Panel details unavailable':'Try this on your car screen');
     show('pcUnavailableText',native?'This version could not read the panel. You can choose a performance mode manually.':'The installed Android app checks RAM, storage and hardware. Preview a mode here to see how the launcher looks.');
     $('pcHardware').hidden=true;
     $('pcFallback').hidden=false;
     $('pcReport').hidden=true;
     return;
   }
   show('pcModel',info.model||'Android panel');
   show('pcAndroid',[info.android?'Android '+info.android:'Android',info.api?'API '+info.api:''].filter(Boolean).join(' · '));
   show('pcRam',amount(info.ramMiB));
   show('pcStorage',amount(info.freeMiB));
   show('pcResolution',info.width>0&&info.height>0?info.width+' × '+info.height:'Unknown');
   const cpu=info.cpu||info.abi||'';
   show('pcCpu',[cpu,info.cores>0?info.cores+' core'+(info.cores===1?'':'s'):''].filter(Boolean).join(' · ')||'Unknown');
   show('pcWebView',info.webView||'Unknown');
   for(const badge of view.querySelectorAll('[data-feature]')){
     const flag=info[badge.dataset.feature],detected=flag===true;
     const title=badge.textContent+' · '+(detected?'Detected':flag===false?'Not detected':'Unknown');
     badge.classList.toggle('pcFound',detected);badge.title=title;badge.setAttribute('aria-label',title);
   }
   show('pcCarService',info.automotive?'Built-in car service detected. Check live signals separately.':'Car service unconfirmed. A compatible reader may be needed.');
   $('pcShare').disabled=sent||sending||typeof native.sharePanelReport!=='function';
   $('pcApps').disabled=typeof native.panelApps!=='function';
 }
 function findApps(){
   let message='Unable to check apps on this panel.';
   try{
     const list=JSON.parse(native.panelApps());
     if(Array.isArray(list)){
       const found=list.filter(k=>typeof k==='string'&&k.trim()).slice(0,8);
       message=found.length?'Found on this panel · '+found.join(', '):'No supported apps were visible to the launcher.';
     }
   }catch{}
   show('pcAppNames',message);$('pcAppNames').hidden=false;
   $('pcApps').lastElementChild.textContent='Check again';
   $('pcAppNames').scrollIntoView({block:'nearest'});
 }
 const results={
   sent:'Report sent. Thank you for helping us test this panel.',
   cancelled:'Cancelled. No report was sent.',
   recent:'This panel has already sent a recent report. Try again tomorrow.',
   failed:'Could not send the report. Check your connection and try again.'
 };
 window.onPanelReport=status=>{
   if(!view||!sending)return;
   sending=false;
   show('pcReportResult',results[status]||results.failed);
   $('pcReportResult').hidden=false;
   sent=status==='sent'||status==='recent';$('pcShare').disabled=sent;
   show('pcShareLabel',status==='sent'?'Sent':status==='recent'?'Already sent':'Review report');
   if(!view.hidden)$('pcReportResult').scrollIntoView({block:'nearest'});
 };
 function review(){
   if(sent||sending||!detected||!native||typeof native.sharePanelReport!=='function')return;
   sending=true;$('pcShare').disabled=true;$('pcReportResult').hidden=true;
   show('pcShareLabel','Reviewing…');
   try{native.sharePanelReport()}catch{window.onPanelReport('failed')}
 }
 function create(){
   const icon=window.symbol;
   const section=document.createElement('section');
   section.className='view sub';section.id='panelCheck';section.hidden=true;
   section.setAttribute('aria-labelledby','pcHeading');
   section.innerHTML='<header class="bar"><button class="orb" id="pcBack" aria-label="Back to Settings">'+icon('left')+'</button>'+
     '<h1 id="pcHeading">Panel check</h1><div class="pcIdentity"><b id="pcModel"></b><span id="pcAndroid"></span></div></header>'+
     '<div id="pcScroll"><div class="pcColumns">'+
     '<article class="panel pcCard pcChoice"><div class="pcEyebrow"><span>Performance</span><span id="pcStatus"></span></div>'+
      '<div class="pcHero"><strong id="pcName" role="status"></strong><div id="pcSteps" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>'+
      '<p id="pcDescription"></p>'+
      '<div class="pcModeList" role="group" aria-label="Performance mode">'+
      '<button id="pcAuto" data-tier="auto"><span>'+icon('sliders')+'Auto</span><small><span id="pcAutoNote"></span> · <span id="pcRecommendation"></span></small></button>'+
      tiers.map(t=>'<button data-tier="'+t+'">'+names[t]+'</button>').join('')+'</div></article>'+
     '<article class="panel pcCard pcDevice"><div id="pcHardware">'+
      '<div class="pcEyebrow"><span>Panel details</span></div>'+
      '<dl class="pcSpecs"><div><dt>RAM</dt><dd id="pcRam"></dd></div><div><dt>Free storage</dt><dd id="pcStorage"></dd></div>'+
      '<div><dt>Display</dt><dd id="pcResolution"></dd></div></dl>'+
      '<dl class="pcInfo"><div><dt>Processor</dt><dd id="pcCpu"></dd></div><div><dt>WebView</dt><dd id="pcWebView"></dd></div></dl>'+
      '<div class="pcFeatures" aria-label="Hardware reported by Android">'+
        [['gps','gps','GPS'],['wifi','wifi','Wi-Fi'],['bluetooth','bt','Bluetooth'],['usb','devices','USB host']].map(([key,id,label])=>'<span data-feature="'+key+'">'+icon(id)+label+'</span>').join('')+
      '</div><p class="pcHint"><span class="pcKey"></span>Detected by Android <span class="pcKey unknown"></span>Unconfirmed</p>'+
      '<p id="pcCarService"></p><div class="pcActions">'+
      '<button id="pcApps">'+icon('apps')+'<span>Check apps</span></button>'+
      '<button class="pcConnection">'+icon('car')+'Vehicle signals</button></div>'+
      '<p id="pcAppNames" role="status" hidden></p></div>'+
      '<div id="pcFallback" hidden>'+icon('display')+'<h2 id="pcUnavailableTitle"></h2><p id="pcUnavailableText"></p>'+
      '<button class="pcConnection">'+icon('car')+'Vehicle signals</button></div></article></div>'+
     '<aside id="pcReport" class="panel"><div><strong>Optional panel report</strong>'+
      '<p>Review your model, Android API, RAM, recommended mode and app version before sharing with the owner. The report excludes apps, location and device IDs.</p>'+
      '<p id="pcReportResult" role="status" hidden></p></div>'+
      '<button id="pcShare"><span id="pcShareLabel">Review report</span>'+icon('right')+'</button></aside></div>';
   document.body.appendChild(section);view=section;
   $('pcBack').onclick=()=>{window.go('settings');$('panelOpen').focus({preventScroll:true})};
   for(const el of view.querySelectorAll('[data-tier]'))el.onclick=()=>choose(el.dataset.tier);
   for(const el of view.querySelectorAll('.pcConnection'))el.onclick=()=>{window.go('vehicle');$('sourceOpen').click()};
   $('pcApps').onclick=findApps;$('pcShare').onclick=review;
 }
 function open(){
   if(typeof window.go!=='function'||typeof window.symbol!=='function')return;
   if(!view)create();
   $('pcAppNames').hidden=true;$('pcAppNames').textContent='';$('pcApps').lastElementChild.textContent='Check apps';
   paint();device();window.go('panelCheck');$('pcScroll').scrollTop=0;
 }
 function ready(){sync();if($('panelOpen'))$('panelOpen').onclick=open}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});
 else ready();
})();
