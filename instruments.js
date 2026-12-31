(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const tabs=[['engine','gauge','Engine'],['tyres','tyre','Tyres'],['parking','parking','Parking'],['devices','devices','Devices']];
 const wheels=[['fl','Front left'],['fr','Front right'],['rl','Rear left'],['rr','Rear right']];
 const switches=[['left','leftTurn','Left signal'],['brake','brake','Handbrake'],['reverse','reverseGear','Reverse'],['right','rightTurn','Right signal']];
 const distances=['p1','p2','p3','p4'];
 const metrics=[['coolant','thermometer','Coolant','°C'],['voltage','battery','Battery','V'],['average','fuel','Average','km/L'],['range','road','Range','km']];
 const bounds={rpm:[0,12000],coolant:[-60,220],voltage:[0,60],fuel:[0,100],average:[0,200],range:[0,5000]};
 for(const [k] of wheels)bounds[k]=[0,150];
 for(const k of distances)bounds[k]=[0,2000];
 const keys=Object.keys(bounds).concat(switches.map(s=>s[0]));
 const count=t=>keys.filter(k=>t[k]!=null).length;
 function clean(t){
   const result={};
   for(const key of keys){
     const v=t?t[key]:null,b=bounds[key];
     result[key]=(b?Number.isFinite(v)&&v>=b[0]&&v<=b[1]:typeof v==='boolean')?v:null;
   }
   return result;
 }
 const sample=()=>({rpm:2350,coolant:88,voltage:13.9,fuel:68,average:12.4,range:416,fl:32,fr:32.5,rl:31.5,rr:31,p1:133,p2:75,p3:24,p4:55,left:true,right:false,reverse:false,brake:false});
 const fmt=(x,n=0)=>x==null?'—':x.toFixed(n);
 const set=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
 function dial(){
   const at=(i,r)=>{const a=(138+i*264)*Math.PI/180;return [225+r*Math.cos(a),211+r*Math.sin(a)]};
   const line=(i,r)=>at(i,r).map(v=>v.toFixed(2)).join(' ');
   const arc=r=>'M'+line(0,r)+'A'+r+' '+r+' 0 1 1 '+line(1,r);
   let marks='';
   for(let i=0;i<=60;i++){
     const pos=i/60,major=i%5===0;
     marks+='<path d="M'+line(pos,166)+' L'+line(pos,major?151:158)+'" stroke="'+(major?'#e5eefb':'#91a7c1')+'" stroke-width="'+(major?2.7:1.3)+'"/>';
     if(major){const [x,y]=at(pos,130);marks+='<text x="'+x+'" y="'+(y+6)+'">'+i/5+'</text>'}
   }
   return '<svg id="iDial" viewBox="0 0 450 371" aria-hidden="true"><defs><linearGradient id="rpmInk" x1="0" x2="1"><stop stop-color="var(--accent)"/><stop offset="1" stop-color="#a5abff"/></linearGradient></defs><path d="'+arc(182)+'" class="rpmTrack"/><path d="'+arc(182)+'" class="rpmLit" id="rpmLit" pathLength="100" stroke-dasharray="0 100"/><g>'+marks+'</g><g id="rpmTip"><path d="M220 36 225 55 230 36Z" fill="white"/></g><text id="iRpm" x="225" y="216">—</text><text x="225" y="252" class="rpmLabel">RPM</text><text x="225" y="314" class="rpmScale">× 1000</text></svg>';
 }
 window.createInstruments=({prefs,save,stopWelcome})=>{
   let live=clean(null),demo=null,bodyLive=false,visible=false,tab='engine',previous='vehicle',source='auto',stamp='';
   let parkEligible=false,autoShown=false;
   let unit=['psi','bar','kPa'].includes(prefs.pressureUnit)?prefs.pressureUnit:'psi';
   const root=$('instruments');
   root.innerHTML=`
   <div id="iBody">
    <header class="bar" id="iHeader">
     <button class="orb" id="iBack" aria-label="Back">${symbol('left')}</button>
     <nav id="iTabs" aria-label="Instruments">${tabs.map(([id,icon,label])=>'<button id="tab-'+id+'">'+symbol(icon)+'<span>'+label+'</span></button>').join('')}</nav>
     <button class="capsule" id="iTest">${symbol('play')}<span>Test</span></button>
    </header>
    <div class="iState" id="iState"><strong id="iSignal"></strong><span id="iExplain"></span><button id="iConnect" aria-label="Vehicle connection">Connection ${symbol('right')}</button></div>
    <section id="i-engine" class="iPage">
      <div class="iEngine">
       <div class="iTach panel">${dial()}
        <div id="iFuel"><div>${symbol('fuel')}<span>Fuel level</span><b id="iFuelText"></b></div><div class="fuelTrack"><i id="fuelFill"></i></div></div>
        <div id="iRPMtest" hidden><label for="iRPMslider">Sample RPM</label><input id="iRPMslider" type="range" min="0" max="8000" step="50" value="2350"></div>
       </div>
       <div class="iGauges">${metrics.map(([key,icon,label,u])=>'<section class="panel" id="gauge-'+key+'"><div>'+symbol(icon)+label+'</div><div><strong id="val-'+key+'">—</strong><span>'+u+'</span></div></section>').join('')}</div>
      </div>
      <div id="iSwitches">${switches.map(([key,icon,label])=>'<button class="panel" id="flag-'+key+'">'+symbol(icon)+'<span>'+label+'</span><strong>—</strong></button>').join('')}</div>
    </section>
    <section id="i-tyres" class="iPage" hidden>
      <div class="panel iPressure"><div class="icTitle">${symbol('tyre')}<h2>Tyre pressure</h2><div id="iUnits">${['psi','bar','kPa'].map(k=>'<button id="unit-'+k+'">'+k+'</button>').join('')}</div></div>
       <div class="iWheelMap"><div id="iTyreArt"></div>${wheels.map(([k,label])=>'<button class="iWheel" id="tyre-'+k+'"><span>'+label+'</span><div><strong>—</strong><small>psi</small></div></button>').join('')}</div>
       <p id="tyreHint"></p>
      </div>
    </section>
    <section id="i-parking" class="iPage" hidden>
     <div class="panel iRadar"><div id="iSonar"></div></div>
     <section class="panel icParking">
       <div class="icTitle">${symbol('parking')}<h2>Rear sensors</h2></div>
       <div class="iParkLine"><span>Reverse gear</span><b id="iReverse"></b></div>
       <div class="iParkLine"><span>Closest reading</span><b id="iClosest">—</b></div>
       <div id="iDemoRange" hidden><label for="iParkSlider">Sample distance · cm</label><input id="iParkSlider" type="range" min="0" max="200" step="1" value="24"></div>
       <div id="iCamActions"><button id="iCamera" class="capsule">${symbol('camera')} Camera preview</button><button id="iRearApp"><span id="iRearLaunch">Link camera app</span>${symbol('right')}</button></div>
       <p>Check your surroundings directly. Missing readings can hide obstacles. Keep the factory camera enabled.</p>
     </section>
    </section>
    <section id="i-devices" class="iPage" hidden></section>
   </div>
   <div id="iOverlay" hidden></div>`;
   $('roadFlags').innerHTML=switches.map(([k,icon,label])=>'<button id="road-'+k+'" aria-label="'+label+' active" hidden>'+(k==='reverse'?'R':symbol(icon))+'</button>').join('');
   let drawPark,drawTyres;
   const devices=createCarDevices({prefs,save});
   const paint=()=>((Garage.paints[prefs.paint]||Garage.paints[0])[1]);
   const bits=()=>bodyLive||count(live)>0;
   function flags(){
     let active=false;
     for(const [key] of switches){const on=live[key]===true;$('road-'+key).hidden=!on;active=active||on}
     $('roadFlags').hidden=!active;
   }
   function engine(s){
     const rpm=s.rpm,ratio=rpm==null?0:rpm/12000;
     set('iRpm',rpm==null?'—':Math.round(rpm).toLocaleString('en-US'));
     $('rpmLit').setAttribute('stroke-dasharray',(ratio*100).toFixed(3)+' 100');
     $('rpmTip').style.opacity=rpm==null?'0':'1';
     $('rpmTip').setAttribute('transform','rotate('+(-132+ratio*264)+' 225 211)');
     set('iFuelText',s.fuel==null?'—':fmt(s.fuel)+'%');$('fuelFill').style.width=(s.fuel||0)+'%';
     $('iRPMtest').hidden=!demo;if(demo)$('iRPMslider').value=rpm;
     for(const [key] of metrics)set('val-'+key,fmt(s[key],key==='voltage'||key==='average'?1:0));
     for(const [key] of switches){
       const button=$('flag-'+key),v=s[key];
       button.disabled=!demo;button.classList.toggle('active',v===true);
       button.querySelector('strong').textContent=v==null?'—':v?'On':'Off';
       if(demo)button.setAttribute('aria-pressed',String(v));else button.removeAttribute('aria-pressed');
     }
   }
   function tyres(s){
     if(!drawTyres)drawTyres=installVehicleArt($('iTyreArt'));
     drawTyres({},paint());
     const scale=unit==='psi'?1:unit==='kPa'?6.894757293:.068947573;
     for(const name of ['psi','bar','kPa'])$('unit-'+name).setAttribute('aria-pressed',String(unit===name));
     for(const [k] of wheels){
       const b=$('tyre-'+k);b.disabled=!demo;
       b.querySelector('strong').textContent=s[k]==null?'—':fmt(s[k]*scale,unit==='psi'?1:unit==='bar'?2:0);
       b.querySelector('small').textContent=unit;
     }
     set('tyreHint',demo?'Tap a wheel to change its sample pressure.':'Use the pressure shown on the vehicle placard. A dash means no reading.');
   }
   function parking(s){
     const data=s;
     if(!drawPark)drawPark=installParkingArt($('iSonar'));
     drawPark(data,paint());
     set('iReverse',data.reverse==null?'Unknown':data.reverse?'Selected':'Not selected');
     const values=distances.map(k=>s[k]).filter(Number.isFinite);
     set('iClosest',values.length?Math.round(Math.min(...values))+' cm':'—');
     $('iDemoRange').hidden=!demo;$('iCamActions').hidden=!!demo;
     if(demo)$('iParkSlider').value=s.p3;
   }
   function render(){
     if(!visible)return;
     const s=demo||live,keysForTab=tab==='engine'?['rpm','fuel','range','average','voltage','coolant','left','right','brake','reverse']:tab==='tyres'?wheels.map(w=>w[0]):distances.concat('reverse');
     const total=keysForTab.filter(k=>s[k]!=null).length;
     $('iState').hidden=tab==='devices';$('iTest').hidden=tab==='devices'||bits();
     $('iTest').querySelector('span').textContent=demo?'End test':'Test';
     root.classList.toggle('iDemo',!!demo);root.classList.toggle('iLive',!demo&&total>0);
     set('iSignal',demo?'Display test':total>0?(source==='usb'?'Live · USB':'Live · Car'):'No signal');
     set('iExplain',demo?(tab==='engine'?'Sample readings · Tap a signal or move the RPM slider.':tab==='parking'?'Simulated reverse gear and distances':'Simulated tyre pressures'):total?total+' of '+keysForTab.length+' inputs available':bits()?'This source has no readings for this screen.':'Connect a compatible source or try Test while parked.');
     $('iConnect').hidden=!!demo;
     if(tab==='engine')engine(s);else if(tab==='parking')parking(s);else if(tab==='tyres')tyres(s);
   }
   function select(id){
     if(id!=='parking')autoShown=false;
     if(!tabs.some(item=>item[0]===id))return;
     if(id==='devices')demo=null;
     if(demo&&id==='parking')demo.reverse=true;
     tab=id;
     for(const [k] of tabs){$('tab-'+k).setAttribute('aria-pressed',String(k===tab));$('i-'+k).hidden=k!==tab}
     devices.change(tab,visible);root.scrollTop=0;render();
   }
   function open(id){autoShown=false;tab=id;window.go('instruments')}
   function back(){
     if(devices.back())return true;
     if(demo){demo=null;render();return true}
     window.go(previous);return true;
   }
   $('iBack').onclick=back;
   $('iConnect').onclick=()=>{window.go('vehicle');$('sourceOpen').click()};
   for(const [id] of tabs)$('tab-'+id).onclick=()=>select(id);
   for(const [key] of switches){
     $('flag-'+key).onclick=()=>{if(demo){demo[key]=!demo[key];render()}};
     $('road-'+key).onclick=()=>open(key==='reverse'?'parking':'engine');
   }
   for(const [key] of wheels)$('tyre-'+key).onclick=()=>{if(demo){demo[key]=demo[key]<=25?32:demo[key]-1;render()}};
   for(const name of ['psi','bar','kPa'])$('unit-'+name).onclick=()=>{unit=name;prefs.pressureUnit=name;save();render()};
   $('iTest').onclick=()=>{if(!bits()&&tab!=='devices'){demo=demo?null:sample();if(demo&&tab==='parking')demo.reverse=true;render()}};
   $('iRPMslider').oninput=e=>{if(demo){demo.rpm=+e.target.value;render()}};
   $('iParkSlider').oninput=e=>{if(demo){const d=+e.target.value;distances.forEach((k,i)=>demo[k]=d+[109,51,0,31][i]);render()}};
   document.addEventListener('visibilitychange',()=>{if(document.hidden){demo=null;live=clean(null);bodyLive=false;stamp='';parkEligible=false;flags();render()}});
   return {open,back,
     page(next,from){
       visible=next==='instruments';
       if(visible){
         if(from!=='instruments')previous=from||'home';
         stopWelcome();select(tab);
       }else{demo=null;autoShown=false;devices.change(tab,false)}
     },
     receive(t,hasBody,mode){
       const v=clean(t),sig=JSON.stringify([v,hasBody,mode]);
       if(stamp===sig)return count(live);
       const wasReverse=live.reverse===true;
       stamp=sig;live=v;source=mode;bodyLive=hasBody;
       if(bits())demo=null;
       if(live.reverse===true&&!wasReverse)stopWelcome();
       const eligible=live.reverse===true&&distances.some(k=>live[k]!=null);
       if(eligible!==parkEligible){
         parkEligible=eligible;
         // Never launch another activity or replace a foreground map, receiver or camera.
         Promise.resolve().then(()=>{
           if(eligible!==parkEligible)return;
           if(eligible&&prefs.autoPark&&!document.hidden&&!$('home').hidden){
             open('parking');autoShown=true;
           }else if(!eligible&&autoShown){
             autoShown=false;
             if(visible&&tab==='parking'&&$('iOverlay').hidden)window.go('home');
           }
         });
       }
       flags();render();return count(live);
     }
   };
 };
})();
