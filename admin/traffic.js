(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const card=$('traffic'),stamp=$('trafficStamp'),toggle=$('trafficToggle'),table=$('trafficTable');
 const search=$('trafficSearch'),rows=$('trafficRows'),notice=$('trafficEmpty'),error=$('trafficError');
 const tabs=card.querySelectorAll('[data-traffic]'),pageSize=6;
 const timeZone='Asia/Karachi';
 const date=new Intl.DateTimeFormat('en-GB',{timeZone,day:'numeric',month:'short',year:'numeric'});
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 const regions=Intl.DisplayNames?new Intl.DisplayNames(['en'],{type:'region'}):null;
 let range=7,page=0,filter='all',paused=false,report=null,request,timer;
 function make(tag,value,style){
   const el=document.createElement(tag);
   if(value)el.textContent=value;
   if(style)el.className=style;
   return el;
 }
 function format(event){
   if(!event||!['visit','download'].includes(event.type)||!Number.isSafeInteger(event.at)||
      event.at<0||event.at>8640000000000000)throw Error('Unexpected traffic event');
   const text=v=>typeof v==='string'?v.slice(0,255).trim():'';
   const code=/^[A-Z]{2}$/.test(event.country)?event.country:'';
   const country=code&&(regions?.of(code)||code);
   const city=text(event.city),device=text(event.device),os=text(event.os),browser=text(event.browser);
   const download=event.type==='download';
   const car=event.car==='altis'?'Corolla Altis':event.car==='alto'?'Alto AGS':'No car selected';
   const fields=[
     [download?'APK request':'Page visit',download?car:''],
     [city||country||'Unknown',city?country:''],
     [text(event.source)||'Direct or unknown'],
     [[device,os].filter(Boolean).join(' · ')||'Unknown',browser],
     [clock.format(event.at),date.format(event.at)]
   ];
   return {day:day.format(event.at),type:event.type,fields,terms:[code,...fields.flat()].join(' ').toLowerCase()};
 }
 function eventRow(event){
   const row=make('tr');
   row.dataset.event=event.type;
   for(const [i,[main,detail]] of event.fields.entries()){
     const cell=make('td'),info=make('div');
     info.append(make('bdi',main));
     if(detail)info.append(make('span',detail));
     if(i===0){
       const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
       const use=document.createElementNS(icon.namespaceURI,'use');
       use.setAttribute('href',event.type==='download'?'#downloadIcon':'#visitIcon');
       icon.setAttribute('aria-hidden','true');icon.append(use);info.prepend(icon);
     }
     cell.append(info);row.append(cell);
   }
   return row;
 }
 function draw(){
   if(!report)return;
   const today=Date.parse(day.format(report.asOf)+'T00:00:00Z');
   const start=new Date(today-(range-1)*86400000).toISOString().slice(0,10);
   const period=report.events.filter(e=>e.day>=start);
   const terms=search.value.toLowerCase().trim().split(/\s+/);
   const found=period.filter(e=>terms.every(word=>e.terms.includes(word)));
   for(const b of tabs){
     const type=b.dataset.traffic;
     b.setAttribute('aria-pressed',String(filter===type));
     b.querySelector('span').textContent=type==='all'?found.length:found.filter(e=>e.type===type).length;
   }
   const selected=filter==='all'?found:found.filter(e=>e.type===filter);
   const total=selected.length;
   page=Math.min(page,Math.max(0,Math.ceil(total/pageSize)-1));
   const first=page*pageSize,last=Math.min(total,first+pageSize);
   rows.replaceChildren(...selected.slice(first,last).map(eventRow));
   table.hidden=!total;
   notice.hidden=!!total;
   notice.textContent=total?'':!period.length?'No activity recorded in the last '+range+' days. New visits and APK requests will appear here.':
     search.value.trim()?'No matching activity. Try another search or filter.':
     filter==='download'?'No APK requests in this period.':'No page visits in this period.';
   $('trafficPager').hidden=total<=pageSize;
   $('trafficPosition').textContent=total?(first+1)+'–'+last+' of '+total:'';
   $('trafficPrev').disabled=page===0;
   $('trafficNext').disabled=last===total;
   $('trafficNote').textContent='Last '+range+' days · Up to '+report.limit+' recent events. Locations are approximate. '+
     (report.estimated?'Some events may be missing. ':'')+'Requests can include repeats.';
 }
 function updateStamp(){
   toggle.hidden=!report;
   toggle.textContent=paused?'Resume':'Pause';
   toggle.setAttribute('aria-label',paused?'Resume automatic traffic updates':'Pause automatic traffic updates');
   card.dataset.state=!error.hidden?'error':paused?'paused':report?'live':'loading';
   stamp.textContent=report?(paused?'Paused at ':error.hidden?'Updated ':'Last update ')+clock.format(report.asOf)+' PKT':
     error.hidden?'Checking for activity…':'Updates unavailable';
 }
 function cancel(){
   clearTimeout(timer);
   request?.abort();request=null;
   card.removeAttribute('aria-busy');
 }
 function reset(){
   cancel();
   report=null;filter='all';page=0;paused=false;search.value='';
   for(const b of tabs){
     b.setAttribute('aria-pressed',String(b.dataset.traffic==='all'));
     b.querySelector('span').textContent='—';
   }
   rows.replaceChildren();table.hidden=true;
   $('trafficPager').hidden=true;$('trafficPosition').textContent='';$('trafficNote').textContent='';
   error.hidden=true;error.textContent='';notice.hidden=false;notice.textContent='Loading recent activity…';
   updateStamp();
 }
 async function refresh(){
   if(request||paused||document.hidden||$('dashboard').hidden)return;
   clearTimeout(timer);
   const current=request=new AbortController();
   const timeout=setTimeout(()=>current.abort(),12000);
   card.setAttribute('aria-busy','true');
   try{
     const result=await fetch('/api/traffic',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:current.signal});
     if(current!==request)return;
     if(result.status===401){
       reset();window.dispatchEvent(new Event('studio-session-expired'));return;
     }
     if(!result.ok)throw Error('Traffic unavailable');
     const data=await result.json();
     if(current!==request||$('dashboard').hidden)return;
     if(!Array.isArray(data.events)||!Number.isInteger(data.limit)||data.limit<1||data.limit>1000||
        data.events.length>data.limit||!Number.isSafeInteger(data.asOf)||!Number.isFinite(new Date(data.asOf).getTime()))
       throw Error('Unexpected traffic report');
     const events=data.events.map(format);
     report={events,limit:data.limit,asOf:data.asOf,estimated:data.estimated};
     error.hidden=true;error.textContent='';
     draw();
   }catch{
     if(current!==request)return;
     if(!report)notice.hidden=true;
     error.hidden=false;
     error.textContent=report?'Could not refresh traffic. Showing the last available data.':
       'Traffic is temporarily unavailable. Retrying in 15 seconds.';
   }finally{
     clearTimeout(timeout);
     if(current===request){
       request=null;card.removeAttribute('aria-busy');updateStamp();
       timer=setTimeout(refresh,15000);
     }
   }
 }
 for(const b of tabs)b.onclick=()=>{filter=b.dataset.traffic;page=0;draw()};
 search.oninput=()=>{page=0;draw()};
 $('trafficPrev').onclick=()=>{page=Math.max(0,page-1);draw()};
 $('trafficNext').onclick=()=>{page++;draw()};
 toggle.onclick=()=>{
   paused=!paused;cancel();updateStamp();
   if(!paused)refresh();
 };
 window.addEventListener('studio-report-ready',event=>{
   range=event.detail?.range===30?30:7;
   refresh();
 });
 window.addEventListener('studio-range-changed',event=>{
   range=event.detail.range;page=0;draw();
 });
 window.addEventListener('studio-signed-out',reset);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();else refresh()});
})();
