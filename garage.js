// A live colour preview on the existing Altis studio artwork. The source stays unchanged.
(() => {
 const paints = [
  ['Pearl white','#f3f5fa'],['Silver metallic','#9aabba'],['Graphite','#4c5363'],
  ['Attitude black','#222432'],['Midnight blue','#21569b'],['Ruby red','#be2033'],['Champagne','#c2aa8a']
 ];
 const on = new Image(), off = new Image(), mask = new Path2D(
  'M105 767 L116 734 L110 657 Q105 573 135 546 Q133 502 151 480 L190 457 Q250 396 355 366 L339 353 Q330 323 401 317 L412 324 Q540 224 607 197 Q684 148 1027 161 Q1188 161 1239 198 Q1286 228 1358 296 L1386 307 L1406 332 L1431 393 Q1469 527 1418 615 C1439 403 1348 393 1318 649 L1013 752 C1043 465 874 461 868 791 Q795 812 662 808 L160 778 L131 779Z '+
  'M358 372 Q460 296 600 204 L1004 207 L964 323 Q946 386 901 386 L404 382 Z '+
  'M976 379 Q992 291 1030 223 Q1053 167 1199 196 Q1272 231 1318 297 L1291 335 L1138 376 Q1144 350 1083 338 Q1021 325 1024 354 L1028 389 L1137 376 Q1126 403 1063 405 L981 429Z '+
  'M693 181 Q749 148 1036 164 L965 180Z '+
  'M137 548 L152 481 Q178 519 372 540 Q684 531 870 462 L867 491 L800 574 Q731 569 580 601 Q367 664 137 548Z '+
  'M116 648 L153 675 L131 744 L115 734Z M691 697 L799 675 L804 774 L742 779Z M176 683 L615 698 L655 782 L163 770Z'
 );
 const work = document.createElement('canvas');
 work.width=1536; work.height=1024;
 const c = work.getContext('2d',{willReadFrequently:true});
 let active={}, custom='', booting=false;
 const holders=[...document.querySelectorAll('.carWrap')];
 for(const host of holders){
   host.innerHTML='<canvas width="1536" height="1024" aria-label="Corolla Altis studio view"></canvas><span class="flare beamLeft"></span><span class="flare beamRight"></span><img class="customCar" alt="Your selected vehicle" hidden>';
 }
 function render(){
   draw(false);
   if(typeof active.liveLights==='boolean' && active.liveLights!==active.lights)draw(true);
 }
 function draw(liveOnly){
   const lights=liveOnly?active.liveLights:active.lights;
   const base=lights?on:off;
   if(!base.naturalWidth) return;
   c.drawImage(base,0,0);
   const paint=paints[active.paint] || paints[0];
   if(active.paint){
     // Keep chrome, glass and wheels distinct. Compress only midtones so the highlights still read as metallic.
     const rgb=paint[1].slice(1).match(/../g).map(n=>parseInt(n,16)/255);
     const layer=c.getImageData(0,0,1536,1024), data=layer.data;
     const table=Array.from({length:256},(_,v)=>rgb.map(x=>{
       const l=v/255, shine=Math.pow(l,10);
       return Math.round(255*(Math.pow(l,1.55)*x+shine*(1-x)*.9));
     }));
     for(let i=0;i<data.length;i+=4){
       const lum=Math.round(data[i]*.24+data[i+1]*.65+data[i+2]*.11);
       if(lum<42)continue;
       const t=table[lum];
       data[i]=t[0];data[i+1]=t[1];data[i+2]=t[2];
     }
     c.putImageData(layer,0,0);
     c.save(); c.beginPath();c.rect(0,0,1536,1024);
     const outer=new Path2D();outer.rect(0,0,1536,1024);outer.addPath(mask);
     c.clip(outer,'evenodd');c.drawImage(base,0,0);c.restore();
   }
   c.save();c.transform(1,.026,-.012,1,286,642);
   c.fillStyle='#151922';c.fillRect(0,0,190,85);
   c.strokeStyle='#535966';c.lineWidth=2;c.strokeRect(4,4,182,77);
   c.fillStyle='#eff3fb';c.textAlign='center';c.textBaseline='middle'; c.font='italic 700 42px Arial';
   c.fillText((active.plate||'ALTIS').toUpperCase(),94,45,164);
   c.restore();
   holders.forEach(host=>{
     if(liveOnly&&host.id!=='mainCar')return;
     const cv=host.firstElementChild;
     cv.getContext('2d').drawImage(work,0,0);
     host.classList.toggle('lit',!!lights && !custom);
     host.classList.toggle('photo',!!custom);
     const pic=host.lastElementChild;pic.hidden=!custom;
     if(custom && pic.getAttribute('src')!==custom) pic.src=custom;
     if(!custom) pic.removeAttribute('src');
   });
 }
 const update=(opts,photo)=>{active=opts;custom=photo||'';render()};
 on.onload=off.onload=render;
 on.src='assets/studio.webp'; off.src='assets/lights-off.webp';
 window.Garage={paints,update};
})();
