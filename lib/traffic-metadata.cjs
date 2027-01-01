'use strict';

// Keep coarse labels only. Never copy raw headers, query strings or device identifiers into an event.
const text=value=>typeof value==='string'?value:'';
const countries=new Set((
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '+
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR '+
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP '+
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT '+
  'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW '+
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG '+
  'UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' '));
function cityName(value){
  if(!value||value.length>512)return '';
  try{
    const name=decodeURIComponent(value.replace(/\+/g,' ')).normalize('NFC').trim().replace(/ +/g,' ');
    if(name.length>80||!/^[\p{L}][\p{L}\p{M} .,'’()-]*$/u.test(name)||/^unknown$/i.test(name))return '';
    return name;
  }catch{return ''}
}

// Shared with the website at build time. Keep this function self-contained.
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

function isProbe(headers){
  const purpose=['sec-purpose','purpose','x-purpose','x-moz'].map(k=>text(headers[k])).join(' ');
  return headers.range!==undefined||/prefetch|prerender|preview/i.test(purpose)||
    /bot\b|crawler|spider|unfurl|preview|facebookexternalhit|meta-external|headlesschrome|^WhatsApp\//i.test(text(headers['user-agent']));
}

function client(headers){
  const ua=text(headers['user-agent']).slice(0,2048);
  const android=/Android/i.test(ua),ipad=/iPad|Macintosh.*Mobile\//i.test(ua);
  const os=/Windows Phone/i.test(ua)?'Windows Phone':ipad?'iPadOS':/iPhone|iPod/i.test(ua)?'iOS':
    android?'Android':/CrOS/i.test(ua)?'ChromeOS':/Windows/i.test(ua)?'Windows':
    /Macintosh|Mac OS X/i.test(ua)?'macOS':/Tizen/i.test(ua)?'Tizen':/webOS|web0S/i.test(ua)?'webOS':
    /Linux/i.test(ua)?'Linux':'Unknown';
  const device=/Smart[ -]?TV|Android TV|GoogleTV|AppleTV|HbbTV|\bTV\b|AFT[A-Z]+\b/i.test(ua)?'TV':
    ipad||/Tablet|Kindle|Silk\//i.test(ua)?'Tablet':
    /Mobi|iPhone|iPod|Windows Phone/i.test(ua)||headers['sec-ch-ua-mobile']==='?1'?'Mobile':
    android?'Tablet':/Windows|Macintosh|CrOS|X11/i.test(ua)?'Desktop':'Other';
  // Embedded browsers usually include the underlying browser's tokens as well.
  const browser=/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)?'Facebook':/Instagram/i.test(ua)?'Instagram':
    /TikTok|musical_ly|BytedanceWebview/i.test(ua)?'TikTok':/MicroMessenger/i.test(ua)?'WeChat':
    /(?:Edge|Edg|EdgA|EdgiOS)\//i.test(ua)?'Edge':/OPR\/|Opera/i.test(ua)?'Opera':
    /SamsungBrowser\//i.test(ua)?'Samsung Internet':/Firefox\/|FxiOS\//i.test(ua)?'Firefox':
    android&&(/\bwv\b/i.test(ua)||/Version\/4\.0.*Chrome\//i.test(ua))?'Android WebView':
    /Chrome\/|CriOS\//i.test(ua)?'Chrome':/Safari\//i.test(ua)&&!android?'Safari':
    /MSIE |Trident\//i.test(ua)?'Internet Explorer':'Unknown';
  return {device,os,browser};
}

function eventFrom(headers,{type,car,ref},now=Date.now()){
  if(!['visit','download'].includes(type))throw new TypeError('Unknown traffic event');
  const country=text(headers['x-vercel-ip-country']).toUpperCase();
  return {
    at:now,type,car:car==='altis'||car==='alto'?car:'direct',
    country:countries.has(country)?country:'',city:cityName(text(headers['x-vercel-ip-city'])),
    ...client(headers),
    source:cleanSource(ref,headers.host)||cleanSource(headers.referer,headers.host)
  };
}

module.exports={eventFrom,cleanSource,isProbe};
