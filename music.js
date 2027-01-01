(() => {
  'use strict';
  const tracks = [
    {title:'Blue Hour', artist:'Night Drive', src:'assets/blue-hour.mp3', cover:'assets/blue-hour.webp'},
    {title:'Afterglow', artist:'Night Drive', src:'assets/afterglow.mp3', cover:'assets/afterglow.webp'},
    {title:'Open Road', artist:'Night Drive', src:'assets/open-road.mp3', cover:'assets/open-road.webp'}
  ];
  const bundled = tracks.length;
  const icons = {
    back:'M20 12H4m7-7-7 7 7 7',add:'M12 5v14M5 12h14',close:'m6 6 12 12M18 6 6 18',
    queue:'M3 5h18M3 11h11M3 17h7M16 13v8l6-4z',
    play:'M6.8 4.9a1.1 1.1 0 0 1 1.7-.94l11 7.1a1.1 1.1 0 0 1 0 1.88l-11 7.1a1.1 1.1 0 0 1-1.7-.94z',
    pause:'M6 5h3v14H6zM15 5h3v14h-3z',
    next:'M18.5 5v14M5 5.8Q5 4.8 6 5.4l9.4 6q1 .6 0 1.2l-9.4 6q-1 .6-1-.4z',
    prev:'M5.5 5v14M19 5.8q0-1-1-.4l-9.4 6q-1 .6 0 1.2l9.4 6q1 .6 1-.4z',
    shuffle:'M3 6h2c4 0 7 12 12 12h4m-3-3 3 3-3 3M3 18h2c2 0 3.3-2.1 4.3-3.5m5.3-7.1A4.1 4.1 0 0 1 17 6h4m-3-3 3 3-3 3',
    repeat:'m16 2 3 3-3 3m3-3H8a5 5 0 0 0-5 5v2m5 10-3-3 3-3m-3 3h11a5 5 0 0 0 5-5v-2',
    volume:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
    wave:'M2 9v6m4-9v12m4-15v18m4-14v10m4-12v14m4-10v6',
    bt:'M6 6l12 12-6 4V2l6 4L6 18',
    device:'M6 3h12v18H6zM11 17h2',
    local:'M9 17V5l11-2v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
    toggle:'M3 5l9 7-9 7zM16 5v14m5-14v14',
    launch:'M14 4h6v6M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
    choose:'M4 7h16M4 12h16M4 17h16',
    dots:'M3 8h.1M8 5h.1M13 8h.1M18 6h.1M3 13h.1M8 10h.1M13 13h.1M18 11h.1M3 18h.1M8 15h.1M13 18h.1M18 16h.1',
    ribbon:'M2 12c3-14 5 14 10 0s7 14 10 0M2 16c3-14 5 14 10 0s7 14 10 0'
  };
  const icon = k => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(/^(next|prev|play|pause)$/.test(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='dots'?3:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
  const btn = (action, label, glyph, text) => '<button type="button" data-mu="'+action+'" aria-label="'+label+'">'+icon(glyph)+(text ? '<span>'+text+'</span>' : '')+'</button>';
  const limit = n => Math.max(0,Math.min(1,n||0));
  const time = t => {const s=Math.max(0,Math.floor(t||0));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)};
  const pref = (k,v) => {try {const n=sessionStorage.getItem('altis-music-'+k);return n===null?v:Number(n)}catch (_){return v}};
  const save = (k,v) => {try {sessionStorage.setItem('altis-music-'+k,String(v))}catch (_){}};
  const notify = msg => {if (window.showToast) window.showToast(msg)};
  const audio = new Audio();
  audio.preload='metadata';
  audio.volume=limit(pref('volume',.65));
  const styles = [['dots','Ripple'],['ribbon','Silk'],['wave','Spectrum']];
  let i=pref('song',0),style=pref('style',0),shuffle=false,history=[],priorVolume=audio.volume||.65;
  if (!tracks[i]) i=0;
  if (!styles[style]) style=0;
  let home,lib,queue,list,picker,panels,ctx,analyser,bins,raf,lastFrame=0;
  let accent='#71dbff',lastBeat=0,interrupted=false,selectedRow=-1,pending=null,active=null;
  const native=!!window.AltisNative;
  const bridge=window.AltisNative;
  const supportsBT=!!(bridge&&typeof bridge.bluetoothAudioState==='function');
  const btArt='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="7" fill="#124893"/><path transform="translate(6 6)" d="'+icons.bt+'" fill="none" stroke="#c9f0ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  const btTrack={source:'bluetooth',title:'Bluetooth audio',artist:'Phone audio',playing:null,cover:btArt};
  let bt=supportsBT&&pref('bt',0)===1, btState={}, btPicker, resumeTimer;
  const tier=()=>document.documentElement.dataset.performance;
  const compact=()=>tier()==='ultra'||tier()==='lite';
  const lightMode=()=>compact()||reduced.matches||document.body.classList.contains('reduce');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const each=(sel,fn)=>[home,lib].forEach(node=>node.querySelectorAll(sel).forEach(fn));
  const current=()=>bt?btTrack:{source:'local',title:tracks[i].title,artist:tracks[i].artist,playing:!audio.paused&&!audio.ended&&!interrupted,cover:tracks[i].cover};
  const details='<img class="mu-cover" decoding="async" alt=""><span class="mu-meta"><strong class="mu-title"></strong><span class="mu-artist"></span></span>';
  const seek='<div class="mu-timeline"><input type="range" class="mu-seek" aria-label="Seek in track" min="0" max="1000" value="0"><div class="mu-times"><span class="mu-time">0:00</span><span class="mu-total">0:00</span></div></div>';
  const volume='<div class="mu-volume">'+btn('mute','Mute music','volume')+'<input aria-label="Music volume" class="mu-level" type="range" min="0" max="100"><span class="mu-percent"></span></div>';
  const transport='<div class="mu-transport">'+btn('shuffle','Shuffle','shuffle')+btn('prev','Previous track','prev')+btn('toggle','Play','play')+btn('next','Next track','next')+btn('repeat','Repeat track','repeat')+'</div>';
  const wave='<canvas class="mu-wave" aria-hidden="true"></canvas>';
  function mount() {
    if (home) return;
    home=document.getElementById('player');lib=document.getElementById('library');
    home.innerHTML='<div class="mu-mini">'+wave+'<div class="mu-head"><button type="button" class="mu-open" data-mu="open" aria-label="Open music player">'+details+'</button>'+btn('bt-source','Bluetooth audio','bt')+btn('queue','Show queue','queue')+'</div>'+seek+transport+volume+'</div>';
    lib.innerHTML='<div class="mu-library">'+wave+
      '<div class="mu-toolbar">'+btn('back','Back to home','back')+'<strong>Music</strong>'+btn('bt-source','Bluetooth audio','bt','Bluetooth')+btn('files','Add music files','add','Add music')+btn('queue','Show queue','queue','Queue')+'</div>'+
      '<div class="mu-body"><div class="mu-art"><img alt="" decoding="async" class="mu-cover"></div><div class="mu-main">'+
      '<div class="mu-meta"><span class="mu-status"></span><strong class="mu-title"></strong><span class="mu-artist"></span></div>'+
      seek+transport+volume+'</div></div>'+
      '<div class="mu-styles" role="group" aria-label="Visualizer">'+styles.map((s,j)=>btn('mode'+j,s[1]+' visualizer',s[0],s[1])).join('')+'</div>'+
      '<div class="mu-overlay" hidden><button type="button" class="mu-shade" data-mu="dismiss" aria-label="Close queue"></button>'+
      '<section class="mu-drawer" role="dialog" aria-modal="true" aria-label="Play queue"><div class="mu-top"><strong>Play queue</strong>'+btn('close','Close queue','close')+'</div><div class="mu-list"></div>'+
      btn('files','Add music files','add','Add music')+'</section></div><input type="file" hidden multiple accept="audio/*"></div>';
    queue=lib.querySelector('.mu-overlay');list=lib.querySelector('.mu-list');picker=lib.querySelector('input[type=file]');
    mountBT();
    panels=[home,lib].map(node=>({
      node,view:node.closest('.view')||node,c:node.querySelector('.mu-wave'),
      seek:node.querySelector('.mu-seek'),elapsed:node.querySelector('.mu-time'),total:node.querySelector('.mu-total')
    }));
    [home,lib].forEach(node=>node.addEventListener('click',click));
    each('.mu-seek',el=>el.oninput=()=>{
      if (Number.isFinite(audio.duration)) {audio.currentTime=audio.duration*el.value/1000;progress()}
    });
    each('.mu-level',el=>el.oninput=()=>volumeTo(el.value/100));
    picker.onchange=addFiles;
    ['timeupdate','durationchange','loadedmetadata','seeked'].forEach(type=>audio.addEventListener(type,progress));
    ['play','pause','playing'].forEach(type=>audio.addEventListener(type,refresh));
    audio.onended=()=>{if(!bt&&!pending)next()};
    audio.onerror=()=>{
      if (!bt && !pending && audio.error && audio.error.code!==1) {
        interrupted=true;refresh();notify('Unable to play this file. Choose another track.');
      }
    };
    window.addEventListener('resize',visible);
    window.addEventListener('altisperformance',visible);
    window.addEventListener('panelmodechange',visible);
    if(reduced.addEventListener)reduced.addEventListener('change',visible);
    else if(reduced.addListener)reduced.addListener(visible);
    const welcome=document.getElementById('welcomeScreen');
    if(welcome&&window.MutationObserver)new MutationObserver(visible).observe(welcome,{attributes:true,attributeFilter:['hidden']});
    document.addEventListener('visibilitychange',visible);
    if (window.ResizeObserver) {
      const observer=new ResizeObserver(visible);
      panels.forEach(p=>observer.observe(p.c));
    }
    setSession();
    volumeTo(audio.volume);load(i,false);selectMode(style);showSource();
  }
  function setSession(){
    if(!navigator.mediaSession)return;
    const session=navigator.mediaSession;
    const commands={previoustrack:prev,nexttrack:next,play,pause,seekto:d=>{if(Number.isFinite(d.seekTime))audio.currentTime=d.seekTime}};
    Object.keys(commands).forEach(k=>{
      try{session.setActionHandler(k,bt?null:d=>{if(!bt)commands[k](d)})}catch(_){}
    });
    if(bt)try{session.metadata=null;session.playbackState='none'}catch(_){}
    else setMetadata();
  }
  function setMetadata(){
    if(bt||!navigator.mediaSession||!window.MediaMetadata)return;
    const song=tracks[i];
    try{navigator.mediaSession.metadata=new MediaMetadata({title:song.title,artist:song.artist,artwork:[{src:new URL(song.cover,document.baseURI).href}]})}catch(_){}
  }
  // A panel's receiver handles the Bluetooth stream. A dispatched media key
  // never implies playback, a phone connection or a known track.
  function mountBT(){
    const keys='<div class="mb-keys" role="group" aria-label="Android media controls">'+
      btn('bt-prev','Previous track on active media app','prev')+btn('bt-toggle','Play or pause on active media app','toggle')+btn('bt-next','Next track on active media app','next')+'</div>';
    const launch=btn('bt-open','Open BT Music','launch','Open BT Music');
    home.insertAdjacentHTML('beforeend',`
      <section class="mb-mini" hidden>
        <div class="mb-head">
          <button data-mu="open" aria-label="Bluetooth audio settings">
            <i>${icon('bt')}</i><span><strong>Bluetooth</strong><small class="mb-app"></small></span>
          </button>
          ${btn('bt-local','Switch to local music','local','Local')}
        </div>
        ${keys}
        <div class="mb-links">${launch}${btn('open','Bluetooth audio setup','choose')}</div>
      </section>`);
    lib.insertAdjacentHTML('beforeend',`
      <section class="mb-page" hidden>
        <div class="mu-toolbar">${btn('back','Back to home','back')}<strong>Music</strong>
          ${btn('bt-local','Switch to local music','local','Local music')}
        </div>
        <div class="mb-body">
          <div class="mb-source">
            <div class="mb-mark">${icon('bt')}</div>
            <h2>Bluetooth audio</h2>
            <div class="mb-state" role="status"></div>
            ${keys}
            <p class="mb-key-hint">These buttons control the active Android media app. If your phone doesn’t respond, use BT Music.</p>
          </div>
          <section class="mb-setup">
            <h3>Phone music</h3>
            <p class="mb-help"></p>
            <div class="mb-app-choice"><div><small>Panel app</small><strong class="mb-app"></strong></div>
              ${btn('bt-pick','Choose BT Music app','choose','Choose app')}
            </div>
            ${launch}
            ${btn('bt-pair','Open Bluetooth settings','device','Bluetooth settings')}
            <p class="mb-warning" role="status" hidden></p>
          </section>
        </div>
        <div class="mb-picker" hidden>
          <button type="button" class="mu-shade" data-mu="bt-close" aria-label="Dismiss app list"></button>
          <section class="mu-drawer" role="dialog" aria-modal="true" aria-label="Choose BT Music app">
            <div class="mu-top"><strong>Choose BT Music app</strong>${btn('bt-close','Close app list','close')}</div>
            <p>Choose the receiver you use to play music from your phone. You can change it here later.</p>
            <div class="mb-list"></div>
            <div class="mb-footer">${btn('bt-auto','Use automatic selection','bt','Use automatic selection')}${btn('bt-retry','Refresh apps','repeat','Refresh')}</div>
          </section>
        </div>
      </section>`);
    btPicker=lib.querySelector('.mb-picker');
    const update=()=>{
      clearTimeout(resumeTimer);
      if(bt&&!document.hidden)resumeTimer=setTimeout(()=>{if(bt&&!document.hidden)readBT()},220);
    };
    window.addEventListener('focus',update);
    document.addEventListener('visibilitychange',update);
  }
  function showSource(){
    home.querySelector('.mu-mini').hidden=lib.querySelector('.mu-library').hidden=bt;
    home.querySelector('.mb-mini').hidden=lib.querySelector('.mb-page').hidden=!bt;
    window.dispatchEvent(new Event('altismusicsource'));
    if(bt){readBT();visible()}else refresh();
  }
  function source(useBT) {
    if(bt===useBT)return;
    bt=useBT;
    if(supportsBT)save('bt',bt?1:0);
    queue.hidden=btPicker.hidden=true;
    pause();
    if(bt&&ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});
    setSession();showSource();
  }
  function openBluetooth(){
    source(true);
    window.go('library');
  }
  function warning(text){
    const el=lib.querySelector('.mb-warning');
    el.hidden=!text;el.textContent=text||'';
    if(text&&lib.hidden)notify(text);
  }
  function readBT(){
    let state=null;
    if(supportsBT)try{state=JSON.parse(bridge.bluetoothAudioState())}catch(_){}
    if(!state||!Array.isArray(state.apps))state={apps:[],status:'unavailable'};
    state.apps=state.apps.filter(a=>a&&typeof a.id==='string'&&a.id&&typeof a.label==='string');
    btState=state;
    const app=state.apps.find(a=>a.id===state.selected);
    const missing=state.status==='missing';
    const canSend=supportsBT&&typeof bridge.bluetoothMediaKey==='function';
    const title=app?app.label:missing?'App unavailable':supportsBT?'Choose an app':'Android only';
    const instruction=!supportsBT?
      (native?'Install the updated Android launcher to open your panel’s Bluetooth receiver.':'Install Altis Studio on an Android head unit to open its Bluetooth receiver. The browser cannot play audio from your phone.'):
      'Pair your phone in the panel’s Bluetooth app. Turn on Media audio on your phone, open BT Music and start a song.';
    lib.querySelector('.mb-help').textContent=instruction;
    lib.querySelector('.mb-state').textContent=!supportsBT?(native?'Update required':'Browser preview'):
      state.active===true?'Bluetooth input active':state.connected===true?'Bluetooth audio input connected':'Check pairing in the panel app';
    each('.mb-app',el=>el.textContent=title);
    each('.mb-keys, .mb-key-hint',el=>el.hidden=!canSend);
    each('.mb-app-choice, [data-mu=bt-pair]',el=>el.hidden=!supportsBT);
    each('[data-mu=bt-open]',el=>{
      const text=app?'Open BT Music':supportsBT?'Choose BT app':'How to connect';
      el.setAttribute('aria-label',text);el.querySelector('span').textContent=text;
      el.hidden=lib.contains(el)&&!app;
    });
    home.querySelector('.mb-mini').classList.toggle('mb-preview',!canSend);
    warning(missing?'The saved app is unavailable. Choose a different receiver.':
      supportsBT&&!state.apps.length?'No panel apps found. Check the original Bluetooth menu or refresh the app list.':'');
    if(!btPicker.hidden)buildReceivers();
  }
  function buildReceivers() {
    const rows=btPicker.querySelector('.mb-list');
    rows.textContent='';
    btPicker.querySelector('[data-mu=bt-auto]').hidden=!btState.manual;
    if(!btState.apps.length)rows.textContent='No launchable apps found. Use the panel’s original Bluetooth menu.';
    btState.apps.forEach(app=>{
      const row=document.createElement('button');
      row.type='button';row.dataset.mu='bt-select';row.dataset.receiver=app.id;
      const selected=app.id===btState.selected;
      row.setAttribute('aria-pressed',String(selected));
      row.innerHTML=icon(app.preferred||selected?'bt':'device')+'<span><strong></strong><small></small></span>'+(selected?'<b>Selected</b>':'');
      row.querySelector('strong').textContent=app.label;
      row.querySelector('small').textContent=app.id;
      rows.appendChild(row);
    });
  }
  function chooseBT(){
    if(lib.hidden)window.go('library');
    readBT();btPicker.hidden=false;buildReceivers();
    btPicker.querySelector('.mb-list').scrollTop=0;
    btPicker.querySelector('.mu-top button').focus();
  }
  function selectBT(id){
    let ok=false;
    try{ok=bridge.selectBluetoothAudio(id)}catch(_){}
    if(!ok){notify('Could not select this app. Refresh the list and try again.');return}
    back();readBT();
    notify(id?'Bluetooth app saved':'Automatic selection restored');
  }
  function launchBT(){
    if(!supportsBT){window.go('library');return}
    if(!btState.apps.some(a=>a.id===btState.selected)){chooseBT();return}
    pause();
    try{if(bridge.openBluetoothAudio()){warning('');return}}catch(_){}
    readBT();
    warning('Could not open BT Music. Choose another panel app.');
  }
  function keyBT(command){
    if(!supportsBT){notify('Bluetooth controls need the Android app.');return}
    try{if(bridge.bluetoothMediaKey(command)){warning('');return}}catch(_){}
    warning('Media controls are unavailable. Use the panel’s BT Music app.');
  }
  function click(e) {
    const el=e.target.closest('[data-mu]');
    if (!el) return;
    const action=el.dataset.mu;
    if(action.startsWith('bt-')){
      switch(action){
        case 'bt-source':source(true);break;
        case 'bt-local':source(false);break;
        case 'bt-open':launchBT();break;
        case 'bt-pick':chooseBT();break;
        case 'bt-select':selectBT(el.dataset.receiver);break;
        case 'bt-auto':selectBT('');break;
        case 'bt-retry':readBT();break;
        case 'bt-close':back();break;
        case 'bt-pair':
          try{if(bridge.openBluetoothSettings()){warning('');break}}catch(_){}
          warning('Open the panel’s original Bluetooth menu to pair your phone.');break;
        case 'bt-toggle':case 'bt-prev':case 'bt-next':keyBT(action.slice(3));break;
      }
      return;
    }
    if (action.startsWith('track')) {
      const n=Number(action.slice(5));
      if (i===n) toggle();else {history.push(i);load(n,true)}
      back();return;
    }
    if (action.startsWith('mode')) {selectMode(Number(action.slice(4)));return}
    switch(action) {
      case 'prev':prev();break;
      case 'next':next();break;
      case 'toggle':toggle();break;
      case 'repeat':audio.loop=!audio.loop;refresh();break;
      case 'shuffle':shuffle=!shuffle;history=[];refresh();break;
      case 'mute':volumeTo(audio.volume ? 0 : priorVolume);break;
      case 'open':window.go('library');break;
      case 'back':window.go('home');break;
      case 'files':picker.click();break;
      case 'queue':
        if(home.contains(el))window.go('library');
        if(list.children.length!==tracks.length)buildList();
        queue.hidden=false;updateQueue(current().playing);
        queue.querySelector('[data-mu=close]').focus();
        list.scrollTop=list.children[i].offsetTop-list.offsetTop;
        visible();break;
      case 'dismiss':case 'close':back();break;
    }
  }
  function back() {
    if(btPicker&&!btPicker.hidden){
      btPicker.hidden=true;
      lib.querySelector('[data-mu=bt-pick]').focus();
      return true;
    }
    if (!queue||queue.hidden)return false;
    queue.hidden=true;lib.querySelector('[data-mu=queue]').focus();visible();return true;
  }
  function buildList() {
    list.textContent='';selectedRow=-1;
    const fragment=document.createDocumentFragment();
    tracks.forEach((track,j)=>{
      const row=document.createElement('button');
      row.type='button';row.dataset.mu='track'+j;
      row.innerHTML='<img alt="" loading="lazy" decoding="async"><span class="mu-meta"><strong></strong><span></span></span><i>'+icon('play')+'</i>';
      row.querySelector('strong').textContent=track.title;
      row.querySelector('.mu-meta span').textContent=track.artist;
      row.querySelector('img').src=track.cover;
      fragment.appendChild(row);
    });
    list.appendChild(fragment);
  }
  function updateQueue(playing){
    if(queue.hidden)return;
    if(selectedRow!==i&&selectedRow>=0){
      const prev=list.children[selectedRow];
      prev.removeAttribute('aria-current');prev.querySelector('i').innerHTML=icon('play');
    }
    const row=list.children[i];
    if(!row)return;
    row.setAttribute('aria-current','true');
    row.querySelector('i').innerHTML=icon(playing?'pause':'play');
    selectedRow=i;
  }
  function addFiles() {
    if(bt){picker.value='';return}
    const start=tracks.length;
    for(const file of Array.from(picker.files||[])) {
      if (!file.size || (file.type && !file.type.startsWith('audio/') && !/\.(mp3|flac|m4a|wav|aac|ogg|opus)$/i.test(file.name)))continue;
      const title=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim()||'Untitled';
      const color=['#785bf0','#298ba6','#e85c40','#4073ce'][tracks.length%4];
      const art='<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 24 24"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="'+color+'"/><stop offset="1" stop-color="#121526"/></linearGradient></defs><path fill="url(#a)" d="M0 0H24V24H0z"/><path transform="translate(5 5) scale(.58)" fill="none" stroke="white" stroke-width="1.7" stroke-linecap="round" d="'+icons.wave+'"/></svg>';
      tracks.push({title,artist:'On this device',src:URL.createObjectURL(file),cover:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art)});
    }
    picker.value='';
    if(start===tracks.length){notify('Choose an audio file to play.');return}
    back();history.push(i);load(start,true);
  }
  function volumeTo(v) {
    if (audio.volume)priorVolume=audio.volume;
    audio.volume=limit(v);
    const level=Math.round(audio.volume*100);
    each('.mu-level',el=>{el.value=level;el.style.setProperty('--filled',level+'%')});
    each('.mu-percent',el=>el.textContent=level+'%');
    each('[data-mu=mute]',el=>{
      const label=level?'Mute music':'Unmute music';
      if(el.getAttribute('aria-label')!==label){
        el.setAttribute('aria-label',label);el.innerHTML=icon(level?'volume':'muted');
      }
    });
    save('volume',audio.volume);
  }
  function load(index,autoplay,prepare=false) {
    i=(index+tracks.length)%tracks.length;interrupted=false;
    const song=tracks[i];
    // A WebView asset may not support range requests. Materialize only the
    // selected bundled song as a seekable blob, never the whole queue at boot.
    pending=null;
    if(bt||(native&&compact()&&!autoplay&&!prepare&&i<bundled&&!song.prepared)){
      // Paint the player immediately and prepare its audio only on demand.
      pending={deferred:true};
    }else if(native&&window.fetch&&i<bundled&&!song.prepared){
      audio.pause();
      const request=pending={autoplay};
      if(!song.loading)song.loading=fetch(song.src).then(res=>{
        if(!res.ok)throw Error('Audio asset unavailable');
        return res.blob();
      }).then(blob=>{if(blob.size)song.src=URL.createObjectURL(blob)})
        .catch(()=>{}) // Local asset URL remains the fallback.
        .then(()=>{song.prepared=true;song.loading=null});
      song.loading.then(()=>{
        if(request!==pending)return;
        pending=null;audio.src=song.src;
        progress();refresh();
        if(!bt&&request.autoplay)play();
      });
    }else audio.src=song.src;
    if(i<bundled)save('song',i);
    each('.mu-cover',el=>el.src=song.cover);
    each('.mu-title',el=>el.textContent=song.title);
    each('.mu-artist',el=>el.textContent=song.artist);
    setMetadata();
    progress();refresh();if(!bt&&autoplay&&!pending)play();
  }
  function progress() {
    if(document.hidden||!active||active.view.hidden||!queue.hidden)return;
    const duration=!pending&&Number.isFinite(audio.duration)?audio.duration:0;
    const seconds=duration?audio.currentTime:0;
    const step=duration?Math.round(limit(seconds/duration)*1000):0;
    const {seek,elapsed,total}=active;
    if(seek.disabled!==!duration)seek.disabled=!duration;
    if(active.step!==step){
      active.step=step;seek.value=step;seek.style.setProperty('--filled',step/10+'%');
    }
    const now=time(seconds),end=time(duration);
    if(active.now!==now||active.end!==end){
      if(active.now!==now)elapsed.textContent=now;
      if(active.end!==end)total.textContent=end;
      seek.setAttribute('aria-valuetext',now+' of '+end);
      active.now=now;active.end=end;
    }
  }
  function refresh() {
    if(bt){if(!audio.paused)pause();return}
    const playing=current().playing;
    each('[data-mu=toggle]',el=>{
      const label=playing?'Pause':'Play';
      if(el.getAttribute('aria-label')!==label){el.setAttribute('aria-label',label);el.innerHTML=icon(playing?'pause':'play')}
    });
    each('.mu-status',el=>el.textContent=interrupted?'Unable to play':playing?'Now playing':audio.currentTime>0?'Paused':'Ready to play');
    each('[data-mu=repeat]',el=>el.setAttribute('aria-pressed',String(audio.loop)));
    each('[data-mu=shuffle]',el=>el.setAttribute('aria-pressed',String(shuffle)));
    updateQueue(playing);
    visible();
  }
  function play() {
    if(bt)return;
    if(pending&&pending.deferred){load(i,true);return}
    if(pending){pending.autoplay=true;return}
    if(interrupted){interrupted=false;audio.load()}
    // A raw file: resource routed through Web Audio can be silenced by CORS.
    const Engine=window.AudioContext||window.webkitAudioContext;
    if(!ctx&&Engine&&!lightMode()&&(location.protocol!=='file:'||tracks[0].src.startsWith('data:'))) {
      try {
        ctx=new Engine();analyser=ctx.createAnalyser();
        analyser.fftSize=512;analyser.smoothingTimeConstant=.78;
        bins=new Uint8Array(analyser.frequencyBinCount);
        ctx.createMediaElementSource(audio).connect(analyser);
        analyser.connect(ctx.destination);
      } catch(_){analyser=null}
    }
    if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
    const playing=audio.play();
    if(playing)playing.catch(err=>{
      if(err.name==='AbortError'||audio.error)return;
      refresh();notify('Press play to start the track.');
    });
  }
  function pause(){if(pending)pending.autoplay=false;audio.pause()}
  function toggle(){
    if(bt)return keyBT('toggle');
    if(pending&&pending.deferred){load(i,true);return}
    if(pending){pending.autoplay=!pending.autoplay;return}
    if(audio.paused||interrupted)play();else pause();
  }
  function next(){
    if(bt)return keyBT('next');
    history.push(i);if(history.length>200)history.shift();
    load(i+1+(shuffle?Math.floor(Math.random()*(tracks.length-1)):0),true);
  }
  function prev(){if(bt)return keyBT('prev');load(history.length?history.pop():i-1,true)}
  function selectMode(index){
    style=index;save('style',style);
    lib.querySelectorAll('.mu-styles button').forEach((el,n)=>el.setAttribute('aria-pressed',String(n===style)));
    visible();
  }
  // All size reads happen together on a frame, not in the click or audio events.
  function visible() {
    if(!panels)return;
    if(!bt&&pending&&pending.deferred&&!lib.hidden){load(i,false,true);return}
    if(raf)cancelAnimationFrame(raf);
    raf=0;active=null;
    if(lib.hidden&&!queue.hidden)queue.hidden=true;
    if(lib.hidden)btPicker.hidden=true;
    if(document.hidden||bt)return;
    const panel=panels.find(p=>!p.view.hidden);
    if(!panel)return;
    active=panel;progress();
    const welcome=document.getElementById('welcomeScreen');
    if(!queue.hidden||(welcome&&!welcome.hidden))return;
    raf=requestAnimationFrame(measure);
  }
  function measure(stamp){
    raf=0;
    if(!active||active.view.hidden||document.hidden)return;
    const p=active,c=p.c,w=c.clientWidth,h=c.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(window.devicePixelRatio||1,compact()?1:tier()==='premium'?1.65:native?1.25:1.8);
    accent=getComputedStyle(home).getPropertyValue('--accent').trim()||'#71dbff';
    if(!p.g)p.g=c.getContext('2d');
    if(!p.g)return;
    if(w!==p.w||h!==p.h||dpr!==p.dpr){
      c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
      p.g.setTransform(dpr,0,0,dpr,0,0);p.w=w;p.h=h;p.dpr=dpr;
      p.gradient=null;p.staticKey='';
    }
    if(!p.gradient||p.accent!==accent){
      const gradient=p.g.createLinearGradient(0,0,w,0);
      gradient.addColorStop(0,'#4267e5');gradient.addColorStop(.29,accent);
      gradient.addColorStop(.65,'#9395ff');gradient.addColorStop(1,accent);
      p.g.fillStyle=p.g.strokeStyle=p.gradient=gradient;p.accent=accent;
    }
    lastFrame=0;frame(stamp);
  }
  function frame(stamp) {
    raf=0;
    if(!active||active.view.hidden||document.hidden||!queue.hidden)return;
    const running=!audio.paused&&!audio.ended&&!interrupted&&!pending&&!lightMode();
    if(running){
      raf=requestAnimationFrame(frame);
      if(lastFrame&&stamp-lastFrame<(tier()==='premium'?32:native?49:33))return;
    }
    lastFrame=stamp;
    const key=style+'|'+accent;
    if(!running&&active.staticKey===key)return;
    active.staticKey=running?'':key;
    let bass=0;
    if(analyser&&running) {
      analyser.getByteFrequencyData(bins);
      for(let n=0;n<5;n++)bass+=bins[n]/1275;
    }
    lastBeat=running?lastBeat*.32+bass*.68:0;
    const t=running?audio.currentTime:0;
    {
      const {g,w,h}=active;
      g.clearRect(0,0,w,h);
      const k=w>650?1.6:1;
      const band=x=>analyser&&running?bins[2+Math.floor(x*x*110)]/255:0;
      if(style===0) {
        const gap=compact()?Math.max(7*k,w/56):native?Math.max(6*k,w/84):5*k,rows=compact()?8:native?12:w>650?22:15;
        for(let row=0;row<rows;row++) {
          const r=row/rows;
          g.globalAlpha=(1-r)*.62+.03;
          const radius=(1.25-r*.45)*k,f=t*.7+r*3.65;
          g.beginPath();
          for(let x=-1;x<w+gap;x+=gap) {
            const u=x/w,peak=.155*Math.sin(u*8-f)+.11*Math.sin(u*12+1.8+f*.75);
            const y=h*(.5+r*.63+peak*(1+lastBeat*.55)-.12*band(u)-lastBeat*.06);
            g.moveTo(x+radius,y);g.arc(x,y,radius,0,Math.PI*2);
          }
          g.fill();
        }
      } else if(style===1) {
        const lines=native?13:19;
        for(let line=0;line<lines;line++) {
          const r=line/lines;
          g.globalAlpha=.12+(1-r)*.46;g.lineWidth=(.76+.45*Math.cos(r*5))*k;
          g.beginPath();
          for(let x=0;x<w+6;x+=(native?5:3)) {
            const u=x/w,y=h*(.52+r*.28+(.25+lastBeat*.13)*Math.cos(8*u-t*.78-2*r)*Math.sin(3.3*u+2*r)-.12*band(u));
            g.lineTo(x,y);
          }
          g.stroke();
        }
      } else {
        const bars=Math.round(w/(6*k));
        g.lineWidth=2.8*k;g.lineCap='round';g.beginPath();
        for(let n=0;n<bars;n++) {
          const u=(n+.5)/bars;
          const height=.12+.13*Math.abs(Math.sin(13*u+1+t)*Math.cos(37*u+1))+.58*band(Math.abs(2*u-1))+.09*lastBeat;
          g.moveTo(w*u,h);g.lineTo(w*u,h*(1-height));
        }
        g.globalAlpha=.74;g.stroke();
      }
      g.globalAlpha=1;
    }
  }
  window.Player={mount,toggle,next,prev,pause,visible,current,back,volumeTo,level:()=>audio.volume,
    source:()=>bt?'bluetooth':'local',openBluetooth};
})();
