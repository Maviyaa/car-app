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
  let accent='#71dbff',lastBeat=0,interrupted=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const each=(sel,fn)=>[home,lib].forEach(node=>node.querySelectorAll(sel).forEach(fn));
  const current=()=>({title:tracks[i].title,artist:tracks[i].artist,playing:!audio.paused&&!audio.ended&&!interrupted,cover:tracks[i].cover});
  const details='<img class="mu-cover" alt=""><span class="mu-meta"><strong class="mu-title"></strong><span class="mu-artist"></span></span>';
  const seek='<div class="mu-timeline"><input type="range" class="mu-seek" aria-label="Seek in track" min="0" max="1000" value="0"><div class="mu-times"><span class="mu-time">0:00</span><span class="mu-total">0:00</span></div></div>';
  const volume='<div class="mu-volume">'+btn('mute','Mute music','volume')+'<input aria-label="Music volume" class="mu-level" type="range" min="0" max="100"><span class="mu-percent"></span></div>';
  const transport='<div class="mu-transport">'+btn('shuffle','Shuffle','shuffle')+btn('prev','Previous track','prev')+btn('toggle','Play','play')+btn('next','Next track','next')+btn('repeat','Repeat track','repeat')+'</div>';
  const wave='<canvas class="mu-wave" aria-hidden="true"></canvas>';
  function mount() {
    if (home) return;
    home=document.getElementById('player');lib=document.getElementById('library');
    home.innerHTML='<div class="mu-mini">'+wave+'<div class="mu-head"><button type="button" class="mu-open" data-mu="open" aria-label="Open music player">'+details+'</button>'+btn('queue','Show queue','queue')+'</div>'+seek+transport+volume+'</div>';
    lib.innerHTML='<div class="mu-library">'+wave+
      '<div class="mu-toolbar">'+btn('back','Back to home','back')+'<strong>Music</strong>'+btn('files','Add music files','add','Add music')+btn('queue','Show queue','queue','Queue')+'</div>'+
      '<div class="mu-body"><div class="mu-art"><img alt="" class="mu-cover"></div><div class="mu-main">'+
      '<div class="mu-meta"><span class="mu-status"></span><strong class="mu-title"></strong><span class="mu-artist"></span></div>'+
      seek+transport+volume+'</div></div>'+
      '<div class="mu-styles" role="group" aria-label="Visualizer">'+styles.map((s,j)=>btn('mode'+j,s[1]+' visualizer',s[0],s[1])).join('')+'</div>'+
      '<div class="mu-overlay" hidden><button type="button" class="mu-shade" data-mu="dismiss" aria-label="Close queue"></button>'+
      '<section class="mu-drawer" role="dialog" aria-modal="true" aria-label="Play queue"><div class="mu-top"><strong>Play queue</strong>'+btn('close','Close queue','close')+'</div><div class="mu-list"></div>'+
      btn('files','Add music files','add','Add music')+'</section></div><input type="file" hidden multiple accept="audio/*"></div>';
    queue=lib.querySelector('.mu-overlay');list=lib.querySelector('.mu-list');picker=lib.querySelector('input[type=file]');
    panels=[home,lib].map(node=>{const c=node.querySelector('.mu-wave');return {c,g:c.getContext('2d')}});
    [home,lib].forEach(node=>node.addEventListener('click',click));
    each('.mu-seek',el=>el.oninput=()=>{
      if (Number.isFinite(audio.duration)) {audio.currentTime=audio.duration*el.value/1000;progress()}
    });
    each('.mu-level',el=>el.oninput=()=>volumeTo(el.value/100));
    picker.onchange=addFiles;
    ['timeupdate','durationchange','loadedmetadata','seeked'].forEach(type=>audio.addEventListener(type,progress));
    ['play','pause','playing'].forEach(type=>audio.addEventListener(type,refresh));
    audio.onended=next;
    audio.onerror=()=>{
      if (audio.error && audio.error.code!==1) {
        interrupted=true;refresh();notify('Unable to play this file. Choose another track.');
      }
    };
    window.addEventListener('resize',visible);
    document.addEventListener('visibilitychange',visible);
    if (window.ResizeObserver) {
      const observer=new ResizeObserver(visible);
      panels.forEach(p=>observer.observe(p.c));
    }
    if ('mediaSession' in navigator) {
      const commands={previoustrack:prev,nexttrack:next,play,pause,seekto:d=>{if (Number.isFinite(d.seekTime)) audio.currentTime=d.seekTime}};
      Object.keys(commands).forEach(k=>{try {navigator.mediaSession.setActionHandler(k,commands[k])}catch(_){}});
    }
    buildList();volumeTo(audio.volume);load(i,false);selectMode(style);
    // WebView's bundled asset responses may ignore byte ranges. Blob media
    // supports fast seeking and exact durations without a second HTTP request.
    if (window.AltisNative && window.fetch) {
      tracks.slice(0,bundled).forEach(song=>{
        fetch(song.src).then(res=>{
          if (!res.ok) throw new Error('Audio asset unavailable');
          return res.blob();
        }).then(blob=>{
          if(!blob.size)return;
          song.src=URL.createObjectURL(blob);
          if(tracks[i]===song&&audio.paused&&!audio.currentTime) audio.src=song.src;
        }).catch(()=>{}); // Keep the original bundled path if blob conversion fails.
      });
    }
  }
  function click(e) {
    const el=e.target.closest('[data-mu]');
    if (!el) return;
    const action=el.dataset.mu;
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
      case 'open':window.go('library');visible();break;
      case 'back':window.go('home');visible();break;
      case 'files':picker.click();break;
      case 'queue':
        if(home.contains(el))window.go('library');
        queue.hidden=false;
        queue.querySelector('[data-mu=close]').focus();
        list.scrollTop=list.children[i].offsetTop-list.offsetTop;
        visible();break;
      case 'dismiss':case 'close':back();break;
    }
  }
  function back() {
    if (!queue||queue.hidden)return false;
    queue.hidden=true;lib.querySelector('[data-mu=queue]').focus();return true;
  }
  function buildList() {
    list.textContent='';
    tracks.forEach((track,j)=>{
      const row=document.createElement('button');
      row.type='button';row.dataset.mu='track'+j;
      row.innerHTML='<img alt=""><span class="mu-meta"><strong></strong><span></span></span><i></i>';
      row.querySelector('strong').textContent=track.title;
      row.querySelector('.mu-meta span').textContent=track.artist;
      row.querySelector('img').src=track.cover;
      list.appendChild(row);
    });
  }
  function addFiles() {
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
    buildList();history.push(i);load(start,true);back();
  }
  function volumeTo(v) {
    if (audio.volume)priorVolume=audio.volume;
    audio.volume=limit(v);
    const level=Math.round(audio.volume*100);
    each('.mu-level',el=>{el.value=level;el.style.setProperty('--filled',level+'%')});
    each('.mu-percent',el=>el.textContent=level+'%');
    each('[data-mu=mute]',el=>{
      el.setAttribute('aria-label',level?'Mute music':'Unmute music');
      el.innerHTML=icon(level?'volume':'muted');
    });
    save('volume',audio.volume);
  }
  function load(index,autoplay) {
    i=(index+tracks.length)%tracks.length;interrupted=false;
    const song=tracks[i];
    audio.src=song.src;
    if(i<bundled)save('song',i);
    each('.mu-cover',el=>el.src=song.cover);
    each('.mu-title',el=>el.textContent=song.title);
    each('.mu-artist',el=>el.textContent=song.artist);
    if('mediaSession' in navigator && window.MediaMetadata) {
      try {navigator.mediaSession.metadata=new MediaMetadata({title:song.title,artist:song.artist,artwork:[{src:new URL(song.cover,document.baseURI).href}]})} catch(_){}
    }
    progress();refresh();if(autoplay)play();
  }
  function progress() {
    const duration=Number.isFinite(audio.duration)?audio.duration:0;
    const fraction=duration?limit(audio.currentTime/duration):0;
    each('.mu-seek',el=>{
      el.disabled=!duration;el.value=Math.round(fraction*1000);
      el.style.setProperty('--filled',fraction*100+'%');
      el.setAttribute('aria-valuetext',time(audio.currentTime)+' of '+time(duration));
    });
    each('.mu-time',el=>el.textContent=time(audio.currentTime));
    each('.mu-total',el=>el.textContent=time(duration));
  }
  function refresh() {
    const playing=current().playing;
    each('[data-mu=toggle]',el=>{el.setAttribute('aria-label',playing?'Pause':'Play');el.innerHTML=icon(playing?'pause':'play')});
    each('.mu-status',el=>el.textContent=interrupted?'Unable to play':playing?'Now playing':audio.currentTime>0?'Paused':'Ready to play');
    each('[data-mu=repeat]',el=>el.setAttribute('aria-pressed',String(audio.loop)));
    each('[data-mu=shuffle]',el=>el.setAttribute('aria-pressed',String(shuffle)));
    Array.from(list.children).forEach((row,j)=>{
      row.setAttribute('aria-current',String(i===j));
      row.querySelector('i').innerHTML=icon(j===i&&playing?'pause':'play');
    });
    visible();
  }
  function play() {
    if(interrupted){interrupted=false;audio.load()}
    // A raw file: resource routed through Web Audio can be silenced by CORS.
    const Engine=window.AudioContext||window.webkitAudioContext;
    if(!ctx&&Engine&&(location.protocol!=='file:'||tracks[0].src.startsWith('data:'))) {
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
  function pause(){audio.pause()}
  function toggle(){if(audio.paused||interrupted)play();else pause()}
  function next(){
    history.push(i);if(history.length>200)history.shift();
    load(i+1+(shuffle?Math.floor(Math.random()*(tracks.length-1)):0),true);
  }
  function prev(){load(history.length?history.pop():i-1,true)}
  function selectMode(index){
    style=index;save('style',style);
    lib.querySelectorAll('.mu-styles button').forEach((el,n)=>el.setAttribute('aria-pressed',String(n===style)));
    visible();
  }
  function visible() {
    if(!panels)return;
    accent=getComputedStyle(home).getPropertyValue('--accent').trim()||'#71dbff';
    for(const p of panels) {
      const {c}=p;
      const w=c.clientWidth,h=c.clientHeight,dpr=Math.min(window.devicePixelRatio||1,1.8);
      if(w&&h&&(p.w!==w||p.h!==h||p.dpr!==dpr)) {
        c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
        p.g.setTransform(dpr,0,0,dpr,0,0);p.dpr=dpr;
      }
      p.w=w;p.h=h;
    }
    cancelAnimationFrame(raf);lastFrame=0;
    if(!document.hidden)raf=requestAnimationFrame(frame);
  }
  function frame(stamp) {
    const running=!audio.paused&&!document.hidden&&!interrupted&&!reduced.matches;
    if(running&&panels.some(p=>p.w>0))raf=requestAnimationFrame(frame);
    if(running&&stamp-lastFrame<33)return;
    lastFrame=stamp;
    let bass=0;
    if(analyser&&running) {
      analyser.getByteFrequencyData(bins);
      for(let n=0;n<5;n++)bass+=bins[n]/1275;
    }
    lastBeat=running?lastBeat*.32+bass*.68:0;
    const t=audio.currentTime;
    for(const p of panels) {
      const {g,w,h}=p;
      if(!(w&&h))continue;
      g.clearRect(0,0,w,h);
      const gradient=g.createLinearGradient(0,0,w,0);
      gradient.addColorStop(0,'#4267e5');gradient.addColorStop(.29,accent);
      gradient.addColorStop(.65,'#9395ff');gradient.addColorStop(1,accent);
      g.fillStyle=g.strokeStyle=gradient;
      const k=w>650?1.6:1;
      const band=x=>analyser&&running?bins[2+Math.floor(x*x*110)]/255:0;
      if(style===0) {
        const gap=5*k,rows=w>650?22:15;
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
        for(let line=0;line<19;line++) {
          const r=line/19;
          g.globalAlpha=.12+(1-r)*.46;g.lineWidth=(.76+.45*Math.cos(r*5))*k;
          g.beginPath();
          for(let x=0;x<w+4;x+=3) {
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
  window.Player={mount,toggle,next,prev,pause,visible,current,back,volumeTo,level:()=>audio.volume};
})();
