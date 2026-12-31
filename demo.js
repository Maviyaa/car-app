(() => {
 'use strict';
 const $=key=>document.getElementById(key);
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches&&!!navigator.standalone||navigator.standalone===true;
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let offer=null;
 const actions=[...document.querySelectorAll('.installAltis')];
 const panel=$('installInfo');
 function update(){for(const b of actions)b.hidden=standalone()}
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;update()});
 window.addEventListener('appinstalled',()=>{offer=null;actions.forEach(b=>b.hidden=true);if(panel.open)panel.close();showToast('Altis Studio installed')});
 async function install(){
   if(offer){
     const saved=offer;offer=null;
     try{await saved.prompt();await saved.userChoice;return}catch{}
   }
   $('installSteps').textContent=ios?'Open this page in Safari. Tap Share, choose Add to Home Screen, then tap Add.':'Open the browser menu and choose Install Altis Studio or Add to Home screen. If the option is missing, open this link in Chrome or Edge.';
   if(panel.showModal)panel.showModal();else window.showToast($('installSteps').textContent);
 }
 for(const b of actions)b.onclick=install;
 $('installClose').onclick=()=>panel.close();
 panel.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
 update();
 $('demoVehicle').onclick=()=>{window.go('vehicle');if(!$('viewTest').hidden&&!$('vehicle').classList.contains('isTest'))$('viewTest').click()};
 $('linkState').setAttribute('title','Try doors, boot, bonnet and lights');
 $('demoFull').onclick=async()=>{
   try{
     if(document.fullscreenElement)await document.exitFullscreen();
     else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
     else if(document.documentElement.webkitRequestFullscreen)await document.documentElement.webkitRequestFullscreen();
     else await install();
   }catch{window.showToast('Full screen is unavailable in this browser.')}
 };
 function linkDemo(){
   $('linkState').onclick=$('demoVehicle').onclick;
   $('expand').onclick=$('demoFull').onclick;
 }
 linkDemo();window.addEventListener('studiostarted',linkDemo);
 if('serviceWorker' in navigator&&window.isSecureContext){
   navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});
 }
})();
