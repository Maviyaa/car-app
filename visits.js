// Only included in the public website. No tracking cookie, account or visitor ID.
(() => {
 'use strict';
 if(!/^https?:$/.test(location.protocol)||!window.fetch||navigator.doNotTrack==='1'||
    navigator.globalPrivacyControl||window.doNotTrack==='1')return;
 function cleanSource(value,ownHost){
  function hostname(value){
    if(typeof value!=='string'||!value||value.length>4096||/[\s\\\u0000-\u001f\u007f]/.test(value))return '';
    const address=/^https?:\/\//i.test(value);
    if(!address&&/[/?#@]/.test(value))return '';
    const authority=value.replace(/^https?:\/\//i,'').split(/[/?#]/,1)[0];
    if(!authority||/[%@]/.test(authority))return '';
    try{
      const url=new URL(address?value:'https://'+value);
      const host=url.hostname.replace(/\.$/,'').replace(/^www\./,'');
      if(host.length>253||!host.includes('.')||!/\.(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(host))return '';
      if(/\.(?:localhost|local|lan|home|internal|corp|invalid|test|arpa|onion|example)$/.test(host))return '';
      if(/(?:^|[.-])(?:\d{1,3}[.-]){3}\d{1,3}(?:[.-]|$)/.test(host))return '';
      if(host.split('.').some(label=>!(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))))return '';
      return host;
    }catch{return ''}
  }
  const host=hostname(value);
  return host&&host!==hostname(ownHost)?host:'';
}
 const ref=cleanSource(document.referrer,location.host);
 function visit(){
   if(document.visibilityState==='hidden'||document.prerendering)return;
   document.removeEventListener('visibilitychange',visit);
   document.removeEventListener('prerenderingchange',visit);
   fetch('/api/traffic',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
     referrerPolicy:'origin',keepalive:true,headers:{'Content-Type':'application/json'},
     body:JSON.stringify({ref})}).catch(()=>{});
 }
 document.addEventListener('visibilitychange',visit);
 document.addEventListener('prerenderingchange',visit);
 visit();
 if(!ref)return;
 // The receiver otherwise sees only this website as the referrer. Add the
 // original domain for the activation, keeping copied links free of attribution.
 function attribute(event){
   const a=event.target.closest?.('a[download]');
   if(!a||a.origin!==location.origin||a.pathname!=='/api/download')return;
   const href=a.getAttribute('href'),target=new URL(a.href);
   if(target.searchParams.has('src'))return;
   target.searchParams.set('src',ref);
   const attributed=target.pathname+target.search;
   a.setAttribute('href',attributed);
   setTimeout(()=>{if(a.getAttribute('href')===attributed)a.setAttribute('href',href)},0);
 }
 document.addEventListener('click',attribute,true);
 document.addEventListener('auxclick',attribute,true);
})();
