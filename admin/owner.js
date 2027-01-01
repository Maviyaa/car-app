(() => {
 'use strict';
 const $=id=>document.getElementById(id),set=(id,text)=>{$(id).textContent=text};
 const timeZone='Asia/Karachi',fmt=new Intl.NumberFormat('en-US');
 const dayKey=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 const fullDate=new Intl.DateTimeFormat('en-GB',{timeZone,day:'numeric',month:'short',year:'numeric'});
 const shortDate=new Intl.DateTimeFormat('en-GB',{timeZone,day:'numeric',month:'short'});
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit'});
 const number=x=>Number.isSafeInteger(x)?fmt.format(x):'—';
 const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el};
 let data=null,days=[],range=7,loading=false,current=0;
 function mode(name){
   for(const id of ['loading','signIn','dashboard'])$(id).hidden=id!==name;
   $('session').hidden=name!=='dashboard';$('private').hidden=name==='dashboard';
 }
 function error(id,msg=''){set(id,msg);$(id).hidden=!msg}
 function clear(){
   if(window.PublisherUI)PublisherUI.close();
   window.dispatchEvent(new Event('studio-signed-out'));
   current++;data=null;days=[];loading=false;$('refresh').disabled=false;$('ownerLogin').reset();
   $('releases').replaceChildren();$('chart').replaceChildren();
   for(const id of ['total','period','latestCount','today','altis','alto','direct','stamp','periodNote','chartInfo','latestNote','source'])set(id,'');
   $('altisBar').style.width=$('altoBar').style.width='0';
   mode('signIn');
 }
 async function api(method,key){
   const options={method,credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)};
   if(method==='POST'){options.headers={'Content-Type':'application/json'};options.body=JSON.stringify({key})}
   const response=await fetch('/api/owner',options);
   if(!response.ok)throw Object.assign(new Error('Service unavailable'),{status:response.status});
   return response.json();
 }
 function releaseRows(){
   const list=data.releases,latest=list&&list[0],body=$('releases');
   body.replaceChildren();
   set('total',list?number(list.reduce((s,r)=>s+r.downloads,0)):'—');
   set('totalNote',list?'All tracked GitHub releases':'GitHub counts unavailable');
   set('latestCount',latest?number(latest.downloads):'—');
   set('latestNote',latest?'v'+latest.version+' · '+fullDate.format(new Date(latest.published)):'No release data');
   if(!latest){
     const row=make('tr'),cell=make('td',list?'No tracked releases yet.':'GitHub is unavailable. Refresh to retry.');
     cell.colSpan=4;row.append(cell);body.append(row);return;
   }
   for(const r of list){
     const row=make('tr'),name=make('td'),link=make('a','v'+r.version+' ↗');
     link.href='https://github.com/Maviyaa/car-app/releases/tag/v'+encodeURIComponent(r.version);
     link.target='_blank';link.rel='noopener noreferrer';name.append(link);
     row.append(name,make('td',fullDate.format(new Date(r.published))),make('td',(r.size/1000000).toFixed(2)+' MB'),make('td',number(r.downloads)));
     body.append(row);
   }
 }
 function chart(canRead){
   const canvas=$('chart');canvas.replaceChildren();
   const max=Math.max(...days.map(d=>d.total)),step=Math.max(1,Math.ceil(max/4));
   const graph=make('div',null,'graph');
   for(let i=0;i<=4;i++){
     const line=make('div',null,'gridLine');line.style.bottom=i*25+'%';
     line.append(make('span',canRead?number(i*step):''));graph.append(line);
   }
   const group=make('div',null,'columns');
   days.forEach((day,i)=>{
     const col=make('div',null,'column'),bar=make('i');
     const date=shortDate.format(new Date(day.date+'T00:00Z'));
     if(day.total){bar.style.height=day.total*100/(step*4)+'%'}else bar.className='noValue';
     col.append(bar);
     if(max&&canRead){
       col.setAttribute('role','img');col.tabIndex=0;
       col.setAttribute('aria-label',date+' · '+number(day.total)+' requests');
     }
     if(range===7 || [1,7,14,21,28].includes(i))col.append(make('span',range===7?date.split(' ')[0]:date));
     group.append(col);
   });
   graph.append(group);canvas.append(graph);
   if(!max||!canRead){
     const empty=make('div',null,'empty');
     empty.append(make('span',canRead?'No requests recorded in this period':'Website counts unavailable'));canvas.append(empty);
   }
 }
 function draw(){
   const {source,days:observed}=data.history,available=['redis','cache'].includes(source);
   const today=Date.parse(dayKey.format(new Date(data.asOf))+'T00:00:00Z');
   days=Array.from({length:range},(_,i)=>{
     const date=new Date(today-(range-1-i)*86400000).toISOString().slice(0,10);
     const r=observed.find(d=>d.date===date)||{altis:0,alto:0,direct:0};
     return {date,altis:r.altis,alto:r.alto,direct:r.direct,total:r.altis+r.alto+r.direct};
   });
   const sum=key=>days.reduce((s,d)=>s+d[key],0);
   const total=sum('total');
   for(const id of ['altis','alto','direct']){
     set(id,available?number(sum(id)):'—');
     if(id!=='direct')$(id+'Bar').style.width=(available&&total?sum(id)*100/total:0)+'%';
   }
   set('period',available?number(total):'—');set('today',available?number(days.at(-1).total):'—');
   set('todayNote',source==='cache'?'Estimate since midnight PKT':available?'Since midnight in Pakistan':'Storage unavailable');
   set('periodNote',shortDate.format(new Date(days[0].date+'T00:00Z'))+' – '+shortDate.format(new Date(today)));
   set('source',source==='cache'?'Estimated':available?'Recorded':'Unavailable');
   set('dateNote','Last '+range+' days');
   set('chartInfo',source==='cache'?'Estimates use short-term storage. Older or simultaneous requests may be missing.':available?'Requests from the website, grouped by day in Pakistan.':'The release totals above are tracked separately.');
   chart(available);
   for(const b of document.querySelectorAll('[data-range]'))b.setAttribute('aria-pressed',String(+b.dataset.range===range));
 }
 async function refresh(){
   if(loading)return;
   const request=++current;loading=true;$('refresh').disabled=true;
   try{
     const report=await api('GET');
     if(request!==current)return;
     data=report;
     releaseRows();draw();
     set('stamp','Updated '+clock.format(new Date(report.asOf))+' PKT');
     mode('dashboard');error('error');error('loginError');
     window.dispatchEvent(new CustomEvent('studio-report-ready',{detail:{range}}));
   }catch(e){
     if(request!==current)return;
     if(e.status===401||!data){
       const expired=!!data;clear();
       error('loginError',e.status===401?(expired?'Your session expired. Sign in again.':''):'Dashboard unavailable. Check your connection and retry.');
     }else error('error','Could not refresh. Showing your last report.');
   }finally{if(request===current){loading=false;$('refresh').disabled=false}}
 }
 $('ownerLogin').onsubmit=async e=>{
   e.preventDefault();if($('submit').disabled)return;
   const key=$('ownerKey').value.trim();if(!key)return;
   $('submit').disabled=true;error('loginError');
   try{await api('POST',key);$('ownerKey').value='';await refresh()}
   catch(e){error('loginError',e.status===401?'That owner key was not recognised.':e.status===429?'Try again in a minute.':'Sign in failed. Please try again.')}
   finally{$('submit').disabled=false}
 };
 $('logout').onclick=async()=>{
   $('logout').disabled=true;
   try{await api('DELETE');clear();error('loginError')}
   catch{clear();error('loginError','Could not end the server session. Reconnect or clear this site’s cookies.')}
   finally{$('logout').disabled=false}
 };
 $('refresh').onclick=refresh;
 window.addEventListener('studio-published',()=>{refresh();setTimeout(()=>{if(data&&!document.hidden)refresh()},70000)});
 window.addEventListener('studio-session-expired',()=>{
   if(data){clear();error('loginError','Your session expired. Sign in again.')}
 });
 for(const b of document.querySelectorAll('[data-range]'))b.onclick=()=>{
   if(data){
     range=+b.dataset.range;draw();
     window.dispatchEvent(new CustomEvent('studio-range-changed',{detail:{range}}));
   }
 };
 $('export').onclick=()=>{
   if(!data)return;
   const rows=[['Date (PKT)','Altis requests','Alto requests','Unselected','Requests','Source']];
   if(data.history.source!=='unavailable')for(const d of days)rows.push([d.date,d.altis,d.alto,d.direct,d.total,data.history.source==='cache'?'Estimate':'Recorded']);
   rows.push([],['Version','Published (PKT)','APK bytes','GitHub downloads']);
   for(const r of data.releases||[])rows.push(['v'+r.version,dayKey.format(new Date(r.published)),r.size,r.downloads]);
   const uri=URL.createObjectURL(new Blob([rows.map(row=>row.join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
   const link=make('a');link.href=uri;link.download='Altis-downloads-'+days.at(-1).date+'-'+range+'d.csv';link.click();setTimeout(()=>URL.revokeObjectURL(uri),5000);
 };
 window.addEventListener('pageshow',e=>{if(e.persisted){clear();refresh()}});
 document.addEventListener('visibilitychange',()=>{if(data&&!document.hidden)refresh()});
 setInterval(()=>{if(data&&!document.hidden)refresh()},120000);
 refresh();
})();
