(() => {
 'use strict';
 const $=id=>document.getElementById(id), opener=$('openPublisher');
 if(!opener)return;
 const dialog=document.createElement('dialog');
 dialog.id='publishDialog';
 dialog.setAttribute('aria-labelledby','publishTitle');
 dialog.setAttribute('aria-describedby','publishIntro');
 dialog.setAttribute('aria-modal','true');
 dialog.setAttribute('role','dialog');
 // This template is static. Filenames, release details and errors go through textContent.
 dialog.innerHTML=`
  <div class="pubHeader">
   <div><div class="pubKicker">Android launcher</div><h2 id="publishTitle" tabindex="-1">New update</h2></div>
   <button type="button" id="publishClose" aria-label="Close update manager"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
  </div>
  <div class="pubBody">
   <p id="publishIntro"></p>
   <div id="publishVersions" hidden>
    <div><span>Current release</span><strong id="publishCurrent"></strong></div>
    <svg id="publishArrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>
    <div id="publishNext"><span>New release</span><strong id="publishCandidate"></strong></div>
   </div>
   <div id="publishUpload" hidden>
    <input id="publishFile" type="file" accept=".apk,application/vnd.android.package-archive" aria-label="Signed APK" hidden>
    <button type="button" id="publishChoose">
     <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V3M7 8l5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/></svg>
     <strong>Choose signed APK</strong><span>Or drop your .apk file here</span>
    </button>
   </div>
   <section id="publishBuild" hidden>
    <div class="pubFile">
     <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5l8-3ZM8 12l3 3 5-6"/></svg>
     <div><strong>APK verified</strong><p><span id="publishFilename"></span> <span id="publishSize"></span></p></div>
     <button type="button" id="publishChange">Change</button>
    </div>
    <details id="publishDetails">
     <summary><span>SHA-256</span><code id="publishShortHash"></code></summary>
     <p id="publishPackage"></p><code id="publishHash"></code>
    </details>
   </section>
   <div id="publishEdit" hidden>
    <div class="pubLabel"><label for="publishNotes">Release notes</label><span id="publishLength">0 / 240</span></div>
    <textarea id="publishNotes" rows="3" maxlength="240" required placeholder="What changed in this version?" aria-describedby="publishNoteHelp publishLength"></textarea>
    <p id="publishNoteHelp">Drivers will see this message in the update prompt.</p>
   </div>
   <div id="publishSummary" hidden><h3>Release notes</h3><p id="publishCopy"></p></div>
   <div id="publishWorking" hidden><span class="pubSpin" aria-hidden="true"></span><span id="publishStatus" role="status" aria-live="polite"></span></div>
   <progress id="publishProgress" max="100" value="0" aria-label="Uploading APK" hidden></progress>
   <div id="publishProblem" hidden><p id="publishError" role="alert"></p></div>
   <section id="publishQueue" hidden>
    <h3 id="publishStage" role="status" aria-live="polite"></h3>
    <p id="publishQueueInfo"></p>
    <p id="publishExpiry" hidden></p>
    <a id="publishWorkflow" href="https://github.com/Maviyaa/car-app/actions/workflows/publish-android.yml" target="_blank" rel="noopener noreferrer">Open GitHub Actions ↗</a>
   </section>
   <div id="publishSuccess" hidden>
    <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
    <h3 id="publishLive"></h3>
    <p>The app checks within 12 hours while online. Drivers can also open <b>Settings → System → Check for updates</b>.</p>
    <a id="publishRelease" target="_blank" rel="noopener noreferrer">View release ↗</a>
   </div>
  </div>
  <div class="pubActions">
   <button type="button" id="publishCancel">Cancel</button>
   <button type="button" id="publishStop" hidden>Cancel update</button>
   <button type="button" id="publishRefresh" class="primary" hidden>Refresh</button>
   <button type="button" id="publishRetry" hidden>Try again</button>
   <button type="button" id="publishReview" class="primary" hidden>Review update</button>
   <button type="button" id="publishBack" hidden>Back</button>
   <button type="button" id="publishConfirm" class="primary" hidden>Publish update</button>
   <button type="button" id="publishDone" class="primary" hidden>Done</button>
  </div>`;
 document.body.appendChild(dialog);
 const body=dialog.querySelector('.pubBody'),picker=$('publishFile'),notes=$('publishNotes');
 const text=(name,value)=>{$('publish'+name).textContent=value};
 const show=(name,visible)=>{$('publish'+name).toggleAttribute('hidden',!visible)};
 const moveFocus=el=>{try{el.focus({preventScroll:true})}catch{el.focus()}};
 const bridge=()=>window.PublishBridge;
 const buildLabel=r=>'v'+r.versionName+' · Build '+r.versionCode;
 const sizeLabel=bytes=>bytes<1e6?Math.ceil(bytes/1000)+' KB':(bytes/1e6).toFixed(2)+' MB';
 let current=null,verified=null,file=null,mode='',generation=0,reviewedNotes='',returnTo;
 let restore=[],pollTimer,uploadController,refreshing=false,lastSuccess;
 const sameBuild=(a,b)=>!!a&&!!b&&a.versionCode===b.versionCode&&a.versionName===b.versionName;
 const confirmed=(result,release)=>result.pending
   ?result.pending.status==='published'&&sameBuild(result.pending,release)
   :sameBuild(result,release);
 const queued=p=>p?.status==='queued'||p?.status==='running';
 function newer(name,previous){
   if(!/^\d{1,4}(?:\.\d{1,4}){1,3}$/.test(name))return false;
   const a=name.split('.').map(Number),b=previous.split('.').map(Number);
   for(let i=0;i<4;i++){
     if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0);
   }
   return false;
 }
 const open=()=>dialog.hasAttribute('open');
 const fallback=typeof dialog.showModal!=='function';
 function display(){
   if(open())return;
   returnTo=document.activeElement;
   if(fallback){
     restore=Array.from(document.body.children).filter(el=>el!==dialog&&!el.hasAttribute('inert'));
     for(const el of restore)el.setAttribute('inert','');
     dialog.setAttribute('open','');dialog.classList.add('pubFallback');
   }else dialog.showModal();
   document.documentElement.classList.add('publishingOpen');
   moveFocus($('publishTitle'));
 }
 function clear(){
   clearTimeout(pollTimer);refreshing=false;
   uploadController?.abort();uploadController=null;
   generation++;current=null;verified=null;file=null;reviewedNotes='';mode='';
   picker.value='';notes.value='';$('publishDetails').open=false;
   for(const id of ['Filename','Hash','ShortHash','Package','Copy','Error','Status','Live','Current','Candidate','Size'])text(id,'');
   $('publishRelease').removeAttribute('href');$('publishFilename').removeAttribute('title');
 }
 function close(force=false){
   if(open()){
     if(fallback){
       dialog.removeAttribute('open');
       for(const el of restore)el.removeAttribute('inert');
       restore=[];
     }else dialog.close();
     document.documentElement.classList.remove('publishingOpen');
     if(!force&&returnTo?.isConnected)moveFocus(returnTo);
   }
   if(force)lastSuccess=null;
   if(force||mode!=='publishing')clear();
 }
 window.PublisherUI={close:()=>close(true)};
 function phase(next,title,intro=''){
   mode=next;
   text('Title',title);text('Intro',intro);show('Intro',!!intro);
   const ready=next==='ready',editing=ready||next==='choose',review=next==='review',complete=next==='success';
   const busy=['connecting','checking','publishing'].includes(next);
   clearTimeout(pollTimer);
   for(const name of ['Problem','Retry'])show(name,false);
   const waiting=next==='pending';
   show('Progress',next==='checking');show('Queue',waiting);
   show('Stop',waiting&&current.pending.status==='queued');show('Refresh',waiting);
   show('Working',busy);show('Success',complete);show('Versions',!!current&&!complete);
   const candidate=waiting?current.pending:verified;
   show('Arrow',!!candidate);show('Next',!!candidate);
   show('Upload',next==='choose');show('Build',!!verified&&!complete);show('Change',ready);
   show('Edit',editing);show('Summary',review||next==='publishing');
   show('Review',editing);show('Back',review);show('Confirm',review);show('Done',complete);
   show('Cancel',!review&&!complete&&!waiting);
   text('Cancel',next==='publishing'?'Hide':'Cancel');
   $('publishConfirm').disabled=!review;
   if(current)text('Current',buildLabel(current));
   if(candidate)text('Candidate',buildLabel(candidate));
   $('publishDetails').open=false;body.scrollTop=0;
   if(open()&&(review||complete||busy))moveFocus($('publishTitle'));
 }
 function problem(value){text('Error',value);show('Problem',true)}
 const message=(e,defaultText)=>typeof e?.message==='string'&&e.message.trim()?e.message.slice(0,420):defaultText;
 const cleanNotes=()=>notes.value.replace(/[\n\r\t]+/g,' ').replace(/ +/g,' ').trim();
 function validate(){
   const value=cleanNotes();
   const bad=/[<>\x00-\x1F\x7F-\x9F\u2028\u2029\u202A-\u202E\u2066-\u2069]/.test(value);
   text('Length',notes.value.length+' / 240');
   notes.setAttribute('aria-invalid',String(bad));
   text('NoteHelp',bad?'Use plain text without angle brackets or control characters.':'Drivers will see this message in the update prompt.');
   $('publishReview').disabled=mode!=='ready'||!verified||!value||bad||value.length>240;
   return !$('publishReview').disabled;
 }
 function edit(){
   phase(verified?'ready':'choose','New update',verified?'Check the build and write a short message for drivers.':'Choose the next signed Android build. Its version and signature will be checked automatically.');
   validate();
 }
 function state(result){
   if(!result?.versionName||!result.head||!Number.isSafeInteger(result.versionCode))throw Error('Could not verify the current release.');
   const pending=result.pending;
   if(pending&&(!pending.job||!pending.versionName||!Number.isSafeInteger(pending.versionCode)||
      !['queued','running','failed','published'].includes(pending.status)))throw Error('Unable to confirm release status.');
   return result;
 }
 function success(release){
   lastSuccess=release.job||current?.pending?.job;
   const url='https://github.com/Maviyaa/car-app/releases/tag/v'+encodeURIComponent(release.versionName);
   $('publishRelease').href=url;
   text('Live',buildLabel(release)+' is live');
   verified=null;current=null;file=null;reviewedNotes='';notes.value='';
   phase('success','Update published');
   window.dispatchEvent(new Event('studio-published'));
 }
 function schedule(){
   clearTimeout(pollTimer);
   if(open()&&mode==='pending')pollTimer=setTimeout(()=>document.hidden?schedule():refresh(),25000);
 }
 function setBusy(busy){
   refreshing=busy;$('publishStop').disabled=busy;$('publishRefresh').disabled=busy;
   text('Refresh',busy?'Checking…':'Refresh');
 }
 function showQueue(){
   const {pending:p,mode:delivery}=current;
   const running=p.status==='running',manual=delivery==='manual',instant=delivery==='instant';
   verified=null;file=null;reviewedNotes='';notes.value='';
   const wasWaiting=mode==='pending';
   phase('pending',running?'Publishing update':'Update queued','You can close this window and check progress here later.');
   text('Stage',running?'Checking the release on GitHub':manual?'Start the release on GitHub':instant?'Waiting for GitHub':'Waiting for the next check');
   text('QueueInfo',running?'The signed APK is being checked before release. This page will refresh automatically.':
     manual?'Open GitHub Actions and select Run workflow. Keep the main branch, leave the connection test unchecked and confirm Run workflow.':
     instant?'The release request has been sent. If it stays queued, select Run workflow on GitHub.':
     'GitHub checks about every 15 minutes. Checks can be delayed. To start sooner, select Run workflow on GitHub.');
   show('Workflow',!running);show('Expiry',!running&&Number.isFinite(p.expires));
   if(!running&&Number.isFinite(p.expires)){
     const when=new Date(p.expires).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
     text('Expiry','Queue expires '+when+' · your time');
   }
   setBusy(false);
   if(!wasWaiting&&open())moveFocus($('publishTitle'));
   schedule();
 }
 function failedRelease(p){
   verified=null;file=null;reviewedNotes='';
   edit();
   problem('v'+p.versionName+' could not be published. '+(typeof p.error==='string'&&p.error.trim()?p.error.slice(0,360):'Choose the signed APK again.'));
 }
 async function refresh(cancel=false){
   if(refreshing||mode!=='pending'||!open())return;
   const previous=current.pending,id=++generation;
   clearTimeout(pollTimer);setBusy(true);
   try{
     if(cancel)await bridge().cancel(previous.job);
     if(id!==generation)return;
     const result=state(await bridge().current());
     if(id!==generation)return;
     current=result;
     if(queued(result.pending)){showQueue();return}
     if(confirmed(result,previous)){success(previous);return}
     if(result.pending?.status==='failed'){failedRelease(result.pending);return}
     edit();
     if(!cancel)problem('The queued update is no longer available. Check the current release before trying again.');
     if(open())moveFocus($('publishChoose'));
   }catch(error){
     if(id!==generation)return;
     problem(message(error,'Could not refresh the release. Please try again.'));
     schedule();
   }finally{if(id===generation)setBusy(false)}
 }
 async function connect(recheck=false){
   const id=++generation;
   current=null;verified=null;
   phase('connecting','New update');text('Status','Checking the current release…');
   try{
     if(!bridge()?.current)throw Error('The update service is unavailable. Refresh this page and try again.');
     const result=state(await bridge().current());
     if(id!==generation)return;
     current=result;
     if(queued(result.pending)){showQueue();return}
     if(result.pending?.status==='published'&&result.pending.job!==lastSuccess){success(result.pending);return}
     if(recheck&&file){await inspect(file);return}
     if(result.pending?.status==='failed'){failedRelease(result.pending);return}
     edit();
     if(open()&&document.activeElement===$('publishTitle'))moveFocus($('publishChoose'));
   }catch(e){
     if(id!==generation)return;
     phase('failed','Check current release');
     problem(message(e,'Unable to check the current release.'));
     show('Retry',true);text('Retry','Try again');
   }
 }
 async function inspect(chosen){
   if(!chosen||!current||!['choose','ready','connecting'].includes(mode))return;
   const id=++generation;
   file=chosen;verified=null;picker.value='';
   if(!/\.apk$/i.test(file.name)||!file.size){
     file=null;edit();problem('Choose a non-empty Android .apk file.');return;
   }
   uploadController=new AbortController();
   $('publishProgress').value=0;
   phase('checking','Verify build');text('Status','Preparing the APK…');
   try{
     const result=await bridge().inspect(chosen,current.head,percent=>{
       if(id!==generation)return;
       $('publishProgress').value=percent;
       text('Status',percent===100?'Checking the APK signature and version…':'Uploading APK · '+percent+'%');
     },uploadController.signal);
     if(id!==generation)return;
     if(!result?.ticket||!newer(result.versionName,current.versionName)||!Number.isSafeInteger(result.versionCode)||result.versionCode<=current.versionCode||
        result.size!==chosen.size||!/^[a-f0-9]{64}$/i.test(result.sha256)||result.package!=='work.altis.studio')
       throw Error('Choose a newer signed Altis Studio build.');
     verified=result;
     text('Filename',file.name);$('publishFilename').title=file.name;
     text('Size',' · '+sizeLabel(result.size));text('ShortHash',result.sha256.slice(0,10)+'…'+result.sha256.slice(-8));
     text('Hash',result.sha256);text('Package',result.package);
     edit();
     if(open())moveFocus(notes);
   }catch(e){
     if(id!==generation)return;
     edit();problem(message(e,'Could not verify this APK. Choose a signed build and try again.'));
     show('Retry',true);text('Retry','Recheck');
   }finally{if(id===generation)uploadController=null}
 }
 function review(){
   if(!validate())return;
   reviewedNotes=cleanNotes();
   text('Copy',reviewedNotes);
   const timing=current.mode==='manual'?'You’ll start the release on GitHub after queuing it. ':
     current.mode==='instant'?'':'GitHub checks for queued releases about every 15 minutes. ';
   phase('review','Review update',timing+'The APK and release notes will become public. Drivers choose when to install.');
   text('Confirm',current.mode==='manual'?'Queue update':'Publish update');
 }
 async function publish(){
   if(mode!=='review'||!verified||!current||!reviewedNotes)return;
   const id=++generation;
   phase('publishing','Submitting update','You can hide this window while the request completes.');
   text('Status','Sending the verified build for release…');
   try{
     const result=state(await bridge().publish({ticket:verified.ticket,notes:reviewedNotes,expectedHead:current.head}));
     if(id!==generation)return;
     current=result;
     if(queued(result.pending)){
       showQueue();
       return;
     }
     if(confirmed(result,verified)){
       success(verified);return;
     }
     if(result.pending?.status==='failed'){failedRelease(result.pending);return}
     throw Error('Could not confirm submission. Check the current release before trying again.');
   }catch(e){
     if(id!==generation)return;
     verified=null;
     phase('failed','Check the release','Recheck the latest version before trying again. You will review the APK again before publishing.');
     problem(message(e,'Could not confirm publishing.'));
     show('Retry',true);text('Retry','Recheck');
   }
 }
 const choose=()=>{if(['choose','ready'].includes(mode)){picker.value='';picker.click()}};
 $('publishChoose').onclick=$('publishChange').onclick=choose;
 picker.onchange=()=>inspect(picker.files[0]);
 const zone=$('publishChoose');
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('pubHover')};
 zone.ondragleave=()=>zone.classList.remove('pubHover');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('pubHover');inspect(e.dataTransfer?.files[0])};
 notes.oninput=validate;
 $('publishReview').onclick=review;
 $('publishBack').onclick=()=>{edit();moveFocus(notes)};
 $('publishRetry').onclick=()=>connect(!!file);
 $('publishConfirm').onclick=publish;
 $('publishRefresh').onclick=()=>refresh();
 $('publishStop').onclick=()=>refresh(true);
 for(const id of ['publishCancel','publishClose','publishDone'])$(id).onclick=()=>close();
 dialog.oncancel=e=>{e.preventDefault();close()};
 dialog.addEventListener('keydown',e=>{
   if(!fallback)return;
   if(e.key==='Escape'){e.preventDefault();close();return}
   if(e.key!=='Tab')return;
   const focusable=[...dialog.querySelectorAll('button:not(:disabled), textarea, summary, a[href]')].filter(el=>el.getClientRects().length);
   if(!focusable.length)return;
   const i=focusable.indexOf(document.activeElement);
   if(i<0||(!e.shiftKey&&i===focusable.length-1)||(e.shiftKey&&i===0)){
     e.preventDefault();moveFocus(e.shiftKey?focusable[focusable.length-1]:focusable[0]);
   }
 });
 opener.addEventListener('click',()=>{
   if(open())return;
   const resume=mode==='publishing'||mode==='success'||mode==='failed';
   if(!resume)clear();
   display();
   if(!resume)connect();
 });
})();
