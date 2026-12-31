'use strict';
const {record}=require('../lib/counts.cjs');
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
  const browserProbe=/prefetch|prerender/i.test([h['sec-purpose'],h.purpose,h['x-purpose']].join(' '));
  if(req.method==='GET' && !browserProbe && !h.range && !/bot\b|crawler|spider|unfurl|preview/i.test(h['user-agent']||'')){
    let car='direct';
    try{
      const selected=new URL(req.url,'https://launcher.invalid').searchParams.get('car');
      if((selected==='altis'||selected==='alto')&&h['sec-fetch-site']!=='cross-site')car=selected;
    }catch{}
    const pending=record(car).catch(()=>false);
    try{require('@vercel/functions').waitUntil(pending)}catch{}
  }
  res.statusCode=302;res.setHeader('Location',release);res.end();
};
