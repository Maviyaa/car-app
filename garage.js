(() => {
 'use strict';
 const paints=[['Pearl white','#f3f5fa'],['Silver metallic','#9aabba'],['Graphite','#4c5363'],['Attitude black','#222432'],['Midnight blue','#21569b'],['Ruby red','#be2033'],['Champagne','#c2aa8a']];
 const compact=()=>['ultra','lite'].includes(document.documentElement.dataset.performance);
 const src=id=>window.studioFiles?window.studioFiles[id]:'assets/rides/'+id+'.webp';
 // All paintwork is baked during packaging. Each visible copy shares the browser's decoded bitmap.
 const views=new WeakMap();
 function draw(host,car,paint,plate,lit,photo){
   let view=views.get(host);
   if(!view){
     host.innerHTML='<img class="carFrame" draggable="false" alt=""><svg class="carPlate" viewBox="0 0 1536 1024" aria-hidden="true"><g><rect fill="#131922" stroke="#5d6879" stroke-width="3" rx="4"/><text font-family="Arial,sans-serif" font-weight="bold" font-style="italic" fill="#f0f5ff" text-anchor="middle" dominant-baseline="central"></text></g></svg><span class="flare beamLeft"></span><span class="flare beamRight"></span><img class="customCar" alt="Your selected vehicle" hidden>';
     view={img:host.querySelector('.carFrame'),g:host.querySelector('g'),box:host.querySelector('rect'),text:host.querySelector('text'),custom:host.lastElementChild};
     views.set(host,view);
   }
   if(view.car!==car){
     const small=car==='alto',w=small?171:190,h=small?98:85;
     host.classList.toggle('isAlto',small);view.img.alt=small?'Suzuki Alto AGS':'Toyota Corolla Altis';
     view.g.setAttribute('transform',small?'matrix(1 .014 -.01 1 378 675)':'matrix(1 .026 -.012 1 286 642)');
     view.box.setAttribute('width',w);view.box.setAttribute('height',h);
     view.text.setAttribute('x',w/2);view.text.setAttribute('y',h/2+1);
     view.car=car;
   }
   const label=(plate||car).toUpperCase();
   if(view.text.textContent!==label){
     view.text.textContent=label;
     view.text.setAttribute('font-size',Math.min(42,Math.floor((car==='alto'?167:185)/(.86*Array.from(label).length))));
   }
   const id=(compact()?'compact/':'')+car+'-'+paint;
   if(view.last!==id&&!photo){
     view.img.decoding='async';view.img.src=src(id);view.last=id;
   }
   host.classList.toggle('lit',!!lit&&!photo);host.classList.toggle('photo',!!photo);
   view.custom.hidden=!photo;
   if(photo&&view.custom.getAttribute('src')!==photo)view.custom.src=photo;
   if(!photo&&view.custom.hasAttribute('src'))view.custom.removeAttribute('src');
 }
 let last=null;
 function update(options,photo){
   last={options,photo};refresh();
 }
 function refresh(){
   if(!last)return;
   const {options,photo}=last;
   for(const id of ['mainCar','smallCar','splashCar']){
     const host=document.getElementById(id);
     if(!host||host.closest('[hidden]'))continue;
     draw(host,window.CarProfile.id,options.paint,options.plate,id==='mainCar'?options.liveLights:options.lights,photo);
   }
 }
 function release(host){views.delete(host);host.textContent=""}
 window.addEventListener('panelmodechange',()=>{
   for(const id of ['mainCar','smallCar','splashCar']){
     const host=document.getElementById(id);
     if(host&&host.closest('[hidden]')&&views.has(host))release(host);
   }
   refresh();
 });
 window.Garage={paints,draw,update,refresh,release};
})();
