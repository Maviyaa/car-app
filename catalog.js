(() => {
 'use strict';
 // No remote code, assets, links or permissions. Only reviewed fields enter the UI.
 const key='studio.catalog.v1';
 function parse(raw){
   if(typeof raw!=='string'||raw.length>8192)return null;
   try{
     const data=JSON.parse(raw);
     if(!data||!Array.isArray(data.themes)||data.themes.length>6)return null;
     const variants=[];
     if(Array.isArray(data.variants)){
       for(const entry of data.variants.slice(0,12)){
         if(!entry||!['altis','alto'].includes(entry.car)||typeof entry.id!=='string'||
            !/^[a-z][a-z0-9-]{1,15}$/.test(entry.id)||typeof entry.name!=='string'||
            !/^[A-Za-z0-9][A-Za-z0-9 .+-]{0,23}$/.test(entry.name))continue;
         variants.push({car:entry.car,id:entry.id,name:entry.name});
       }
     }
     return {themes:data.themes,variants};
   }catch{return null}
 }
 const starter=/* bundled */{"themes":[{"name":"Solar Gold","color":"#ffd369"},{"name":"Lagoon","color":"#4ee7de"},{"name":"Lime","color":"#b3ef6c"},{"name":"Blossom","color":"#ff9fda"}]};
 let saved;
 try{saved=parse(sessionStorage.getItem(key))}catch{}
 window.StudioCatalog=window.StudioCatalog||saved||starter;
 let queued=null;
 function apply(candidate){
   if(!candidate)return;
   if(!window.onStudioCatalog){
     if(window.ProfileSetup&&ProfileSetup.variants)ProfileSetup.variants(candidate);
     queued=candidate;return;
   }
   if(window.onStudioCatalog(candidate)===false)return;
   window.StudioCatalog=candidate;
   if(window.ProfileSetup&&ProfileSetup.variants)ProfileSetup.variants(candidate);
   try{sessionStorage.setItem(key,JSON.stringify(candidate))}catch{}
 }
 window.applyStudioCatalog=raw=>apply(parse(raw));
 window.addEventListener('studiostarted',()=>{if(queued){apply(queued);queued=null}});
 // Android reads the same catalog through a bounded native release check.
 // The hosted preview uses its own origin. The desktop preview is self-contained.
 if(!window.AltisNative&&/^https?:$/.test(location.protocol)){
   fetch('updates.json',{credentials:'omit',cache:'no-store',redirect:'error'})
     .then(r=>r.ok?r.text():'').then(raw=>{
       if(!raw||raw.length>16384)return;
       const feed=JSON.parse(raw);
       if(feed.schema===1&&feed.package==='work.altis.studio')window.applyStudioCatalog(JSON.stringify(feed.catalog));
     }).catch(()=>{});
 }
})();
