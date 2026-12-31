(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const card=$('panelReports'),table=$('panelTable'),rows=$('panelRows'),notice=$('panelNotice');
 const format=new Intl.NumberFormat('en-US');
 const modes=new Map([['ultra','Ultra Lite'],['lite','Lite'],['balanced','Balanced'],['premium','Premium']]);
 let request;
 function reset(){
   request?.abort();request=null;
   card.removeAttribute('aria-busy');
   rows.replaceChildren();table.hidden=true;
   notice.textContent='Loading panel reports…';
 }
 function cell(value,label){
   const element=document.createElement('td');
   element.textContent=value;element.dataset.label=label;return element;
 }
 function draw(report){
   if(!report||report.days!==30||report.estimated!==true||!Number.isSafeInteger(report.total)||
      report.total<0||!Array.isArray(report.rows)||report.rows.length>12)throw Error();
   const children=document.createDocumentFragment();
   for(const item of report.rows){
     if(typeof item.model!=='string'||!modes.has(item.mode)||!Number.isInteger(item.api)||
       !Number.isInteger(item.ram)||!Number.isSafeInteger(item.reports)||item.reports<1)throw Error();
     const row=document.createElement('tr');
     const model=document.createElement('th');model.scope='row';model.textContent=item.model;
     const mode=cell('','Auto mode'),badge=document.createElement('span');
     badge.textContent=modes.get(item.mode);mode.append(badge);
     row.append(model,cell('API '+item.api,'Android'),cell(item.ram?item.ram+' GB':'Unknown','RAM'),mode,
       cell(format.format(item.reports),'Reports'));
     if(item.reports===1)row.lastElementChild.dataset.single='';
     children.append(row);
   }
   rows.replaceChildren(children);
   table.hidden=report.rows.length===0;
   const count=format.format(report.total)+(report.total===1?' report':' reports');
   notice.textContent=!report.total?'No drivers have shared a panel report in this period.':
     count+' received'+(report.rows.length===12?' · Top 12 configurations':'');
 }
 async function refresh(){
   if($('dashboard').hidden)return;
   request?.abort();
   const current=request=new AbortController();
   card.setAttribute('aria-busy','true');
   const timer=setTimeout(()=>current.abort(),12000);
   try{
     const result=await fetch('/api/panels',{cache:'no-store',credentials:'same-origin',redirect:'error',signal:current.signal});
     if(!result.ok)throw Error();
     const report=await result.json();
     if(current===request&&!$('dashboard').hidden)draw(report);
   }catch{
     if(current!==request)return;
     rows.replaceChildren();table.hidden=true;
     notice.textContent='Panel reports are unavailable. Refresh the dashboard to try again.';
   }finally{
     clearTimeout(timer);
     if(current===request){request=null;card.removeAttribute('aria-busy')}
   }
 }
 window.addEventListener('studio-signed-out',reset);
 window.addEventListener('studio-report-ready',refresh);
})();
