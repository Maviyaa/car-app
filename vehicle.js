(() => {
 'use strict';
 const keys=['fl','fr','rl','rr','lights','trunk','hood'];
 const labels=['Front left','Front right','Rear left','Rear right','Headlights','Trunk','Bonnet'];
 const empty=()=>({fl:null,fr:null,rl:null,rr:null,lights:null,trunk:null,hood:null});
 const $=id=>document.getElementById(id);
 const copy={
   browser:'The browser can test the display. Use the Android app for live vehicle inputs.',
   unsupported:'This screen has no standard Android car data service. A compatible reader or a panel-specific connection is needed.',
   restricted:'This screen restricts car data to manufacturer-approved apps. A compatible reader is another option.',
   connecting:'Checking the selected connection…',waiting:'Waiting for a valid vehicle reading.',
   unavailable:'The vehicle service has no readable inputs. Check your panel’s vehicle interface.',
   disconnected:'Vehicle service disconnected. Readings have been cleared.',paused:'Vehicle readings paused.',
   off:'Vehicle input is off. Choose a source to resume.',missing:'The selected USB reader is not connected.',
   asking:'Allow Android to use the selected USB reader.',permission:'USB access is required. Select the reader again to allow it.',
   multiple:'Several identical devices are attached. Leave only the intended reader connected.',
   stale:'The reader stopped sending data. All readings have been cleared.',
   badFrames:'No Altis data received. Check that the reader is sending ALTIS3, ALTIS2 or ALTIS1 snapshots.',
   noHost:'This panel does not report USB host support.',busy:'The USB reader is busy or unavailable.'
 };
 window.createVehicleView=({renderCar,instruments,stopWelcome})=>{
   const native=window.AltisNative;
   const bridge=!!(native&&native.vehicleSource&&native.vehicleDevices);
   let live=empty(),preview=null,source=bridge?'auto':'browser',status=bridge?'connecting':'browser',
       current='home',paint='#f3f5fa',expiry=0,panel={},devices=[],paired='',previousLight=null,lastFrame='',extraCount=0;
   try{if(bridge)panel=JSON.parse(native.deviceInfo())}catch{}
   const view=$('vehicle');
   view.innerHTML=`
   <header class="bar">
     <button id="carBack" class="orb" aria-label="Back">${symbol('left')}</button>
     <h1>Vehicle</h1>
     <button class="capsule" id="vDash" aria-label="Open instruments">${symbol('gauge')}<span>Instruments</span></button>
     <button class="capsule" id="viewTest">${symbol('play')}<span>Test display</span></button>
     <button class="orb" id="sourceOpen" aria-label="Connection settings">${symbol('gear')}</button>
   </header>
   <div id="vehicleMain">
    <div class="v-stage">
     <div id="vIntro"><span id="vFlag"></span><strong id="vHeading"></strong></div>
     <div id="vDrawing"></div>
     <div id="vCaption">Corolla Altis &nbsp; · &nbsp; 2015</div>
    </div>
    <section class="v-list panel">
      <div class="v-source"><span id="vSourceText"></span><button id="allPanels" hidden></button><button id="vManage">Connection ${symbol('right')}</button></div>
      <div id="vChannels">${keys.map((key,i)=>'<button id="channel-'+key+'" data-key="'+key+'"><span class="vMark">'+(i>=4?symbol(['beam','bootLid','hoodLid'][i-4]):'<i></i>')+'</span><span>'+labels[i]+'</span><b>Unknown</b></button>').join('')}</div>
      <p id="vExplanation" aria-live="polite"></p>
    </section>
   </div>
   <div id="vSources" hidden>
    <div class="v-choice">
     <h2>Connection</h2>
     <p id="deviceLabel"></p>
     <div id="vOptions">
      <button id="sourceAuto"><strong>Built-in car service</strong><span>Android Automotive with manufacturer access</span></button>
      <button id="sourceUSB"><strong>USB reader</strong><span>Dedicated USB CDC device with Altis firmware</span></button>
      <button id="sourceOff"><strong>Off</strong><span>Clear readings and stop listening</span></button>
     </div>
     <p id="vSourceHelp"></p>
     <div id="readerList"></div>
    </div>
    <div class="v-about panel"><h2>This screen</h2><div id="vDetails"></div>
      <p>Vehicle inputs are read-only. Check each door, trunk, bonnet and headlights while parked. Use the car’s own instruments for safety.</p>
    </div>
   </div>`;
   let bigDiagram,warningDiagram;
   $('vCaption').textContent=CarProfile.name+'  ·  '+CarProfile.sub;
   function vector(s,hex){
     if(current!=='vehicle'||!$('vSources').hidden)return;
     if(!bigDiagram)bigDiagram=installVehicleArt($('vDrawing'));
     bigDiagram(s,hex);
   }
   function homeVector(s,hex){
     if(current!=='home'||!doors(s).length)return;
     if(!warningDiagram)warningDiagram=installVehicleArt($('homeVector'));
     warningDiagram(s,hex);
   }
   const known=v=>v===true||v===false;
   const readings=s=>keys.filter(k=>known(s[k])).length;
   const panels=keys.filter(k=>k!=='lights');
   const doors=s=>panels.filter(k=>s[k]===true);
   const openText=s=>{
     const list=keys.slice(0,4).filter(k=>s[k]===true),n=list.length;
     const lids=s.hood&&s.trunk?'trunk and bonnet':s.hood?'bonnet':s.trunk?'trunk':'';
     if(lids){
       if(!n)return lids[0].toUpperCase()+lids.slice(1)+' open';
       if(n===4&&s.hood&&s.trunk)return 'All panels open';
       return n+(n===1?' door':' doors')+' + '+lids+' open';
     }
     if(n===1)return labels[keys.indexOf(list[0])]+' door open';
     return n===4?'All four doors open':n+' doors open';
   };
   function refresh(){
     let sample=!!preview,s=preview||live,open=doors(s),realOpen=doors(live),count=readings(s);
     const heading=open.length?openText(s):panels.every(k=>s[k]===false)?'All panels closed':keys.slice(0,4).every(k=>s[k]===false)?'All doors closed':count?'Partial vehicle data':extraCount?'No body readings':'Waiting for car data';
     view.classList.toggle('isTest',sample);
     view.classList.toggle('hasAlert',!!open.length);
     $('vHeading').textContent=heading;
     $('vFlag').textContent=sample?'Display test':count?'Live signal':'No signal';
     $('vFlag').className=sample?'sample':count?'online':'';
     $('sourceOpen').hidden=sample||!$('vSources').hidden;
     $('vSourceText').textContent=sample?'Simulated inputs':source==='usb'?'USB reader':source==='auto'?'Built-in service':source==='off'?'Inputs off':'Browser preview';
     $('viewTest').querySelector('span').textContent=sample?'End test':'Test display';
     $('viewTest').hidden=!sample&&(readings(live)>0||extraCount>0);
     $('vDash').hidden=sample||!$('vSources').hidden;
     $('vManage').hidden=sample;
     $('allPanels').hidden=!sample;
     $('allPanels').textContent=open.length===panels.length?'Close all':'Open all';
     $('vExplanation').textContent=sample?'Tap any panel or the lights to preview the display. No commands are sent to the car.':
      count===keys.length?'All seven inputs are reporting.':count?count+' of '+keys.length+' inputs available. This source does not report the others.':
      (extraCount?'Instrument data is available. This source has no door or light readings.':copy[status]||copy.waiting);
     keys.forEach((key,i)=>{
       const row=$('channel-'+key),v=s[key];
       row.disabled=!sample;
       row.className=!known(v)?'unknown':v===true?(i===4?'beam-on':'is-open'):'is-closed';
       row.querySelector('b').textContent=!known(v)?'Unknown':i===4?(v?'On':'Off'):(v?'Open':'Closed');
       row.setAttribute('aria-label',labels[i]+', '+row.querySelector('b').textContent);
       if(sample)row.setAttribute('aria-pressed',String(v===true));else row.removeAttribute('aria-pressed');
     });
     vector(s,paint);homeVector(live,paint);
     const any=!!realOpen.length;
     $('home').classList.toggle('door-alert',any);
     $('overheadHome').hidden=!any;
     $('homeWarning').textContent=any?openText(live):'';
     $('linkState').classList.toggle('lights-on',live.lights===true);
     $('linkState').classList.toggle('signal-missing',!known(live.lights));
     $('linkState').querySelector('span').textContent=known(live.lights)?(live.lights?'Lights on':'Lights off'):'Test car';
     $('linkState').setAttribute('aria-label','Test doors and lights');
     $('openWarning').hidden=!(any&&current!=='home'&&current!=='vehicle');
     $('openWarning').textContent=any?openText(live):'';
     if(previousLight!==live.lights){previousLight=live.lights;renderCar()}
   }
   function receive(p){
     if(!bridge||!p||!['auto','off','usb'].includes(p.source))return;
     clearTimeout(expiry);
     const next=empty();
     if(p.status==='live'&&!document.hidden){
       keys.forEach(k=>next[k]=known(p[k])?p[k]:null);
       if(p.source==='usb')expiry=setTimeout(()=>receive({source:'usb',reader:paired,status:'stale'}),3000);
     }
     extraCount=instruments.receive(p.status==='live'&&!document.hidden?p.telemetry:null,Object.values(next).some(known),p.source);
     const stamp=JSON.stringify([p.source,p.status,p.reader,next,extraCount]);
     if(stamp===lastFrame)return;
     lastFrame=stamp;
     source=p.source;status=p.status;paired=p.reader||'';live=next;
     if(readings(live)||extraCount)preview=null;
     if(doors(live).length)stopWelcome();
     refresh();
     if(!$('vSources').hidden){$('viewTest').hidden=true;$('vDash').hidden=true;details()}
   }
   window.onAltisVehicle=receive;
   document.addEventListener('visibilitychange',()=>{
     if(document.hidden){
       preview=null;
       if(bridge)receive({source,status:'paused',reader:paired});
       else refresh();
     } else if(bridge&&native.refreshVehicle){
       // An on-change service need not send the same value twice after Android restores the window.
       native.refreshVehicle();
     }
   });
   const feature=x=>x===true?'Available':x===false?'Unavailable':'Unknown';
   function details(){
     const container=$('vDetails');container.textContent='';
     $('deviceLabel').textContent=bridge?(panel.model||'Android')+' · Android '+(panel.android||'–'):'Preview on this device';
     const list=bridge?[['Screen',innerWidth+' × '+innerHeight],['WebView',((navigator.userAgent.match(/Chrome\/([0-9]+)/)||[])[1]||'Unknown')],['GPS receiver',feature(panel.gps)],['Car service',feature(panel.automotive)],['USB host',feature(panel.usbHost)],['Body inputs',readings(live)+' of '+keys.length],['Instrument inputs',extraCount+' of 18']]:
      [['Screen',innerWidth+' × '+innerHeight],['Location API',feature(!!navigator.geolocation)],['Vehicle interface','Android only']];
     for(const [title,value] of list){
       const row=document.createElement('div'),v=document.createElement('strong');
       row.textContent=title;v.textContent=value;row.appendChild(v);container.appendChild(row);
     }
     for(const [id,mode] of [['sourceAuto','auto'],['sourceUSB','usb'],['sourceOff','off']]){
       const el=$(id);el.disabled=!bridge;el.setAttribute('aria-pressed',String(source===mode));
     }
     $('vSourceHelp').textContent=!bridge?copy.browser:(readings(live)||extraCount)?'Receiving vehicle data.':(copy[status]||copy.waiting);
   }
   function sources(on){
     preview=null;$('vehicleMain').hidden=on;$('vSources').hidden=!on;
     $('vDash').hidden=on;$('viewTest').hidden=on||!!readings(live)||!!extraCount;$('sourceOpen').hidden=on;
     if(on){details();$('readerList').textContent='';view.scrollTop=0}
     else refresh();
   }
   function select(mode,id){
     if(!bridge)return;
     receive({source:mode,status:'connecting',reader:id||''});
     native.vehicleSource(mode,id||'');sources(false);
   }
   $('sourceAuto').onclick=()=>select('auto');
   $('sourceOff').onclick=()=>select('off');
   $('sourceUSB').onclick=()=>{
     $('readerList').textContent='';devices=[];
     try{devices=JSON.parse(native.vehicleDevices())}catch{}
     $('vSourceHelp').textContent=panel.usbHost===false?copy.noHost:devices.length?
       'Select only your isolated Altis reader. An ordinary OBD dongle does not send these readings.':
       'No USB CDC reader found. Connect a compatible Altis reader, then tap USB reader again.';
     for(const item of devices){
       const b=document.createElement('button');b.className='capsule';b.textContent='Connect '+item.id;
       b.onclick=()=>select('usb',item.id);$('readerList').appendChild(b);
     }
   };
   $('vDash').onclick=()=>instruments.open('engine');
   $('vManage').onclick=$('sourceOpen').onclick=()=>sources(true);
   $('viewTest').onclick=()=>{
     if(readings(live)||extraCount)return;
     preview=preview?null:{fl:false,fr:false,rl:false,rr:false,lights:true,trunk:true,hood:false};
     refresh();
   };
   $('allPanels').onclick=()=>{
     if(!preview||readings(live))return;
     const open=panels.some(k=>!preview[k]);
     panels.forEach(k=>preview[k]=open);refresh();
   };
   keys.forEach(key=>$('channel-'+key).onclick=()=>{if(preview){preview[key]=!preview[key];refresh()}});
   function back(){
     if(!$('vSources').hidden){sources(false);return true}
     if(preview){preview=null;refresh();return true}
     return false;
   }
   $('carBack').onclick=()=>{if(!back())window.go('home')};
   window.addEventListener('resize',()=>{if(!$('vSources').hidden)details()});
   refresh();
   return {back,page(name){current=name;if(current!=='vehicle')sources(false);else refresh()},
     lights:()=>live.lights===true,paint(hex){paint=hex;vector(preview||live,paint);homeVector(live,paint)}};
 };
})();
