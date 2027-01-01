'use strict';
const {record}=require('../lib/counts.cjs');
const activity=require('../lib/traffic.cjs');
const {isProbe}=require('../lib/traffic-metadata.cjs');
const version=require('../updates.json').versionName;
const release='https://github.com/Maviyaa/car-app/releases/download/v'+encodeURIComponent(version)+'/Altis-Studio.apk';

// Forward to the one signed asset, even if request tracking is unavailable.
module.exports = function download(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('CDN-Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Robots-Tag','noindex,nofollow,noarchive');
  if(req.method!=='GET' && req.method!=='HEAD'){
    res.setHeader('Allow','GET, HEAD');res.statusCode=405;res.end();return;
  }
  const h=req.headers;
  if(req.method==='GET'&&!isProbe(h)){
    let car='direct',ref='';
    try{
      const search=new URL(req.url,'https://launcher.invalid').searchParams;
      if(h['sec-fetch-site']!=='cross-site'){
        const selected=search.get('car');
        if(selected==='altis'||selected==='alto')car=selected;
        if(h['sec-fetch-site']==='same-origin'||h.referer?.startsWith('https://'+h.host+'/'))ref=search.get('src');
      }
    }catch{}
    const pending=Promise.allSettled([record(car),activity.record(h,{type:'download',car,ref})]);
    try{require('@vercel/functions').waitUntil(pending)}catch{}
  }
  res.statusCode=302;res.setHeader('Location',release);res.end();
};
