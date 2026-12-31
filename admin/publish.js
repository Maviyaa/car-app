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
   <div id="publishProblem" hidden>
    <p id="publishError" role="alert"></p>
    <p id="publishSupport" hidden>Open this panel on your build PC with Laragon running. Allow local network access if your browser asks.</p>
    <a id="publishLocal" target="_blank" rel="noopener noreferrer" hidden>Open on this PC ↗</a>
   </div>
   <div id="publishSuccess" hidden>
    <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
    <h3 id="publishLive"></h3>
    <p>The app checks within 12 hours while online. Drivers can also open <b>Settings → System → Check for updates</b>.</p>
    <a id="publishRelease" target="_blank" rel="noopener noreferrer">View release ↗</a>
   </div>
  </div>
  <div class="pubActions">
   <button type="button" id="publishCancel">Cancel</button>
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
 let restore=[];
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
   generation++;current=null;verified=null;file=null;reviewedNotes='';mode='';
   picker.value='';notes.value='';$('publishDetails').open=false;
   for(const id of ['Filename','Hash','ShortHash','Package','Copy','Error','Status','Live','Current','Candidate','Size'])text(id,'');
   for(const id of ['publishLocal','publishRelease'])$(id).removeAttribute('href');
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
   if(force||mode!=='publishing')clear();
 }
 window.PublisherUI={close:()=>close(true)};
 function phase(next,title,intro=''){
   mode=next;
   text('Title',title);text('Intro',intro);show('Intro',!!intro);
   const ready=next==='ready',editing=ready||next==='choose',review=next==='review',complete=next==='success';
   const busy=['connecting','checking','publishing'].includes(next);
   for(const name of ['Local','Problem','Support','Retry'])show(name,false);
   show('Working',busy);show('Success',complete);show('Versions',!!current&&!complete);
   show('Arrow',!!verified);show('Next',!!verified);
   show('Upload',next==='choose');show('Build',!!verified&&!complete);show('Change',ready);
   show('Edit',editing);show('Summary',review||next==='publishing');
   show('Review',editing);show('Back',review);show('Confirm',review);show('Done',complete);
   show('Cancel',!review&&!complete);
   text('Cancel',next==='publishing'?'Hide':'Cancel');
   $('publishConfirm').disabled=!review;
   if(current)text('Current',buildLabel(current));
   if(verified)text('Candidate',buildLabel(verified));
   $('publishDetails').open=false;body.scrollTop=0;
   if(open()&&(review||complete||busy))moveFocus($('publishTitle'));
 }
 function problem(message,local=false){
   text('Error',message);show('Problem',true);show('Support',local);
   if(local&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
     try{
       const url=new URL(bridge().localURL);
       if(['http:','https:'].includes(url.protocol)&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.username&&!url.password){
         $('publishLocal').href=url.href;show('Local',true);
       }
     }catch{}
   }
 }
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
 async function connect(recheck=false){
   const id=++generation;
   current=null;verified=null;
   phase('connecting','New update');text('Status','Checking the current release…');
   try{
     if(!bridge()?.current)throw Error('The local publisher is unavailable.');
     const result=await bridge().current();
     if(id!==generation)return;
     if(!result?.versionName||!result.head||!Number.isSafeInteger(result.versionCode))throw Error('Could not verify the current release.');
     current=result;
     if(recheck&&file){await inspect(file);return}
     edit();
     if(open()&&document.activeElement===$('publishTitle'))moveFocus($('publishChoose'));
   }catch(e){
     if(id!==generation)return;
     phase('failed','Connect to the build PC');
     problem(message(e,'Connection failed.'),true);
     show('Retry',true);text('Retry','Reconnect');
   }
 }
 async function inspect(chosen){
   if(!chosen||!current||!['choose','ready','connecting'].includes(mode))return;
   const id=++generation;
   file=chosen;verified=null;picker.value='';
   if(!/\.apk$/i.test(file.name)||!file.size){
     file=null;edit();problem('Choose a non-empty Android .apk file.');return;
   }
   phase('checking','Verify build');text('Status','Checking file, signature and version…');
   try{
     const result=await bridge().inspect(chosen,current.head);
     if(id!==generation)return;
     if(!result?.ticket||!result.versionName||!Number.isSafeInteger(result.versionCode)||result.versionCode<=current.versionCode||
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
   }
 }
 function review(){
   if(!validate())return;
   reviewedNotes=cleanNotes();
   text('Copy',reviewedNotes);
   phase('review','Review update','Publishing makes this APK and its release notes public. Drivers can choose when to install it.');
 }
 async function publish(){
   if(mode!=='review'||!verified||!current||!reviewedNotes)return;
   const id=++generation;
   phase('publishing','Publishing update','You can hide this window while publishing continues.');
   text('Status','Uploading the APK and updating the release…');
   try{
     const result=await bridge().publish({ticket:verified.ticket,notes:reviewedNotes,expectedHead:current.head});
     if(id!==generation)return;
     if(result?.versionCode!==verified.versionCode||result.versionName!==verified.versionName||!result.head)
       throw Error('Could not confirm the published version. Refresh the report before trying again.');
     let link;
     try{
       const url=new URL(result.url);
       if(url.protocol==='https:'&&url.hostname==='github.com'&&url.pathname.toLowerCase().startsWith('/maviyaa/car-app/releases/')&&!url.username&&!url.password)link=url.href;
     }catch{}
     $('publishRelease').href=link||'https://github.com/Maviyaa/car-app/releases';
     text('Live',buildLabel(result)+' is live');
     verified=null;current=null;file=null;reviewedNotes='';notes.value='';
     phase('success','Update published');
     window.dispatchEvent(new Event('studio-published'));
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
