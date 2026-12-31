/* Altis Studio maps. Local illustration until both GPS and map access are enabled. */
(function () {
  'use strict';
  const id = name => document.getElementById(name);
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    work: '<rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M7 7v14m10-14v14"/>',
    back: '<path d="M20 12H4m7 7-7-7 7-7"/>',
    gps: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
    layers: '<path d="m3 6 5-2 8 3 5-2v13l-5 2-8-3-5 2zM8 4v13m8-10v13"/>',
    expand: '<path d="M14 4h6v6m-16 4v6h6M20 4l-7 7M4 20l7-7"/>',
    edit: '<path d="m15 5 4 4M4 20l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15z"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    go: '<path d="m3 10 18-7-7 18-2.7-8.3z"/>',
    recent: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    add: '<path d="M5 12h14M12 5v14"/>',
    less: '<path d="M5 12h14"/>',
    close: '<path d="M5 5l14 14M5 19 19 5"/>',
    turn: '<path d="M4 20v-6a6 6 0 0 1 6-6h10m-5-5 5 5-5 5"/>'
  };
  const icon = key => '<svg aria-hidden="true" class="at-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths[key] + '</svg>';
  const storageKey = 'altis.atlas.1';
  let prefs = {Home:'', Work:'', recent:[], live:false};
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey));
    if (data) {
      for (const key of ['Home','Work']) if (typeof data[key] === 'string') prefs[key] = data[key].slice(0,250);
      if (Array.isArray(data.recent)) prefs.recent = data.recent.filter(q=>typeof q === 'string' && q.length <= 250).slice(0,5);
      prefs.live = data.live === true;
    }
  } catch (_) {}
  const notice = msg => { if (window.showToast) window.showToast(msg); };
  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(prefs)); }
    catch (_) { notice('Storage unavailable. Changes will last for this session.'); }
  }

  // Original, deliberately illustrative Islamabad-inspired city plan. The centre
  // is a fictional junction; a permanent preview tag distinguishes it from GPS.
  function illustration(key) {
    return `<svg class="at-plan" viewBox="-218 -131 436 262" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id="at-blocks-${key}" width="78" height="60" patternUnits="userSpaceOnUse">
          <path fill="#242d39" d="M1 1h76v58H1z"/>
          <path fill="none" stroke="#36414f" stroke-width="3.5" d="M0 0h78v60H0zM0 30h78M36 0v30M53 30v30"/>
          <path fill="#1f2732" d="M5 5h10v18H5zM18 6h13v19H18zM42 6h27v9H42zM44 18h28v7H44zM6 37h21v17H6zM33 36h14v12H33zM59 37h13v18H59z"/>
        </pattern>
        <pattern id="at-lanes-${key}" width="108" height="77" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path fill="#202936" d="M0 0h108v77H0z"/>
          <path fill="none" stroke="#313e4d" stroke-width="4" d="M0 0h108v77H0zM0 24h108M0 51h108M44 0v24M58 24v27M29 51v26M80 51v26"/>
          <path stroke="#263240" stroke-width="9" d="M8 12h28m16 0h46M10 38h38m21 0h30M40 64h30"/>
        </pattern>
        <path id="at-road-${key}" d="M-335 24C-188 39-156 30-75 9S-7-6 52 7 135 18 201 9 257-37 330-45"/>
        <path id="at-stream-${key}" d="M212-270C100-180 204-120 128-70S57-2 124 70 109 137 109 256"/>
        <path id="at-main-${key}" d="M-117-260V-137Q-117-99-94-62L-36 58Q-21 87-21 119V263M-336-97H-111M-332 117H-14M-17-260V-78Q-17-59 1-59H120M-21 117Q-2 105 48 94T165 114L323 212"/>
      </defs>
      <g transform="rotate(-21)">
        <rect x="-335" y="-265" width="670" height="530" fill="url(#at-blocks-${key})"/>
        <path d="M165-260H360V290H90L126 90 76 0 124-70Z" fill="url(#at-lanes-${key})"/>
        <path fill="#20403f" d="M-231-59h73v55h-73zM-154 64h74v48h-74zM3-117h70v47H3zM-334-254h116v120h-116zM-16 126h91v102h-91z"/>
        <path d="M-220-51q38 4 48 38m-51-6q15-18 53-30M-148 75q31-1 63 26M10-75q18-29 52-32" fill="none" stroke="#305251" stroke-width="2"/>
        <g fill="none" stroke-linejoin="round">
          <use href="#at-stream-${key}" stroke="#1c383b" stroke-width="54"/>
          <use href="#at-stream-${key}" stroke="#24474a" stroke-width="33"/>
          <use href="#at-stream-${key}" stroke="#204964" stroke-width="20"/>
          <use href="#at-stream-${key}" stroke="#245576" stroke-width="13"/>
          <path d="M121-261C85-191 151-131 92-93S22-7 97 78L109 90M-270 72H-60L32 46Q64 38 76 63L155 207M-68-260V-115L-18-7M-148-180V-80L-80 62M233-247C221-167 245-92 180-47S140 19 223 90L330 166" stroke="#475462" stroke-width="5"/>
          <use href="#at-main-${key}" stroke="#151e2a" stroke-width="13"/>
          <use href="#at-main-${key}" stroke="#49586a" stroke-width="9"/>
          <path d="M-100-74Q-64-9-36-1M-117-97Q-62-98-34-80L-7-58M-70-14Q-65 19-94 30M-69-14Q-53 24-19 15M-75 9Q-47 3-34 28" stroke="#4b5c6d" stroke-width="3"/>
          <use href="#at-road-${key}" stroke="#141c28" stroke-width="18"/>
          <use href="#at-road-${key}" stroke="#606f80" stroke-width="13"/>
          <use href="#at-road-${key}" stroke="#333e4f" stroke-width="2.6"/>
          <circle cx="-61" cy="6" r="10" fill="#2a4a48" stroke="#647689" stroke-width="5"/>
          <circle cx="-117" cy="-97" r="7" fill="#284744" stroke="#536275" stroke-width="4"/>
        </g>
        <g font-family="Inter,Arial,sans-serif" font-size="10.6" font-weight="550" fill="#a6b4c6" stroke="#202936" stroke-width="3" paint-order="stroke" letter-spacing=".22">
          <text x="-178" y="14" transform="rotate(-11 -178 14)">Jinnah Ave</text>
          <text x="-97" y="-57" transform="rotate(64 -97 -57)">7th Ave</text>
          <text x="12" y="-34" fill="#92a2b4" font-size="9.6" letter-spacing="1.4">F-7</text>
          <text x="-134" y="100" fill="#83acaa" stroke="#213e41" font-size="9.4">Park</text>
          <text x="29" y="85" transform="rotate(-10 29 85)">Nazim-ud-din Rd</text>
          <text x="147" y="-19" fill="#8c9aaa" transform="rotate(35 147 -19)" font-size="10">Blue Area</text>
        </g>
      </g>
    </svg>`;
  }

  function mapWindow(key, small) {
    return `<div id="at-${key}" class="at-map">
      ${small ? illustration(key) : ''}
      <div class="at-tiles" aria-hidden="true"></div>
      <div class="at-shade"></div>
      <div class="at-cursor" aria-hidden="true"><svg viewBox="0 0 48 48">
        <path d="M24 5 40 41 24 34 8 41Z" stroke="#f5fcff" stroke-linejoin="round" stroke-width="2.5" fill="var(--accent)"/>
        <path d="m24 9 13 29-13-6z" fill="#112449" fill-opacity=".36"/></svg></div>
      <div class="at-mode">${icon('layers')}<span>Preview</span></div>
      ${small ? `<button class="at-expand" type="button" data-at="open" aria-label="Open navigation"><span>${icon('expand')}</span></button>`
        : `<div class="at-zoom" hidden><button data-at="plus" type="button" aria-label="Zoom in">${icon('add')}</button><button data-at="minus" type="button" aria-label="Zoom out">${icon('less')}</button></div>`}
      <a class="at-credit" href="https://www.openstreetmap.org/copyright" ${window.AltisNative ? '' : 'target="_blank" rel="noopener"'} hidden>© OpenStreetMap contributors</a>
    </div>`;
  }

  let gps = {status:'off'}, zoom = 15, mounted = false, editing = '', views = [], active = null;
  let scheduled = false, retryAt = 0, retryTimer;
  const webTiles = !!window.AltisNative || /^https?:$/.test(location.protocol);
  function canLocate() {
    return prefs.live && webTiles && gps.status === 'active' &&
      Number.isFinite(gps.lat) && Number.isFinite(gps.lon) && Math.abs(gps.lat) <= 85.0511 && Math.abs(gps.lon) <= 180;
  }
  function mode(view, live) {
    const label = live ? (gps.provider==='network'||gps.precise===false?'Approximate':'Live GPS') : 'Preview';
    if(view.label===label && (!live||view.small||view.zoom===zoom))return;
    view.label=label;view.zoom=zoom;
    view.el.classList.toggle('at-live',live);
    view.el.querySelector('.at-mode span').textContent=label;
    view.el.querySelector('.at-credit').hidden = !live;
    const zoomBar = view.el.querySelector('.at-zoom');
    if (zoomBar) {
      zoomBar.hidden = !live;
      zoomBar.children[0].disabled = zoom >= 18;
      zoomBar.children[1].disabled = zoom <= 11;
    }
  }
  function reset(view) {
    if(view.items.size){
      for(const tile of view.items.values())tile.onload=tile.onerror=null;
      view.items.clear();
      view.layer.textContent='';
    }
    view.position='';
    mode(view,false);
  }
  function updateStatus() {
    const status=id('at-status');let message;
    if (!webTiles) message = 'Live maps are available in the Android app. Saved places and search open in Maps.';
    else if (!prefs.live) message = 'Use GPS and request nearby map tiles from OpenStreetMap. This shares your approximate area.';
    else if (navigator.onLine === false || Date.now() < retryAt) message = 'Map unavailable. Showing the preview until the connection returns.';
    else if (gps.status === 'denied') message = 'Location permission is off. Allow GPS in Settings, then retry.';
    else if (gps.status === 'disabled') message = 'Location is disabled on this device. Turn it on in Settings.';
    else if (gps.status === 'unavailable') message = 'GPS unavailable. You can still search or use a saved place.';
    else if (gps.status === 'off') message = 'Map access is on. Enable GPS to see your position.';
    else if (!canLocate()) message = 'Waiting for GPS. Preview stays on until your location is ready.';
    else if (active && active.el.classList.contains('at-live')) message = (gps.provider==='network' ? 'Approximate network position.' : 'Centered on your GPS position.') + (Number.isFinite(gps.accuracy) ? ' Accuracy ±' + Math.round(gps.accuracy) + ' m.' : '');
    else message = 'Loading nearby streets from OpenStreetMap…';
    if(status.textContent!==message)status.textContent=message;
    const retry=id('at-retry'),hideRetry=!webTiles||!prefs.live||!['off','denied','disabled','unavailable'].includes(gps.status);
    if(retry.hidden!==hideRetry)retry.hidden=hideRetry;
    const btn = id('at-live');
    if(btn.getAttribute('aria-pressed')!==String(prefs.live)){
      btn.setAttribute('aria-pressed',String(prefs.live));
      btn.textContent=prefs.live?'Turn off':'Use live map';
    }
  }
  function schedule() {
    if (!mounted || scheduled || document.hidden) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; render(); });
  }
  function fail() {
    retryAt = Date.now() + 30000;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(schedule,30200);
    views.forEach(reset);
    updateStatus();
  }
  function render() {
    const nextView = document.hidden ? null : views.find(v => v.el.clientWidth && v.el.clientHeight);
    if (active && active !== nextView) reset(active);
    active = nextView;
    if(!active)return;
    // Only the dashboard illustration is needed at startup.
    if(!active.small&&!active.hasIllustration){
      active.el.insertAdjacentHTML('afterbegin',illustration('large'));
      active.hasIllustration=true;
    }
    if (!canLocate() || navigator.onLine === false || retryAt > Date.now()) {
      if (active.items.size) reset(active);
      updateStatus();
      return;
    }
    const view = active, w = view.el.clientWidth, h = view.el.clientHeight;
    const level = view.small ? 15 : zoom, count = Math.pow(2,level), size = 256;
    const lat = gps.lat * Math.PI / 180;
    const px = (gps.lon + 180) / 360 * count * size - w/2;
    const py = (1 - Math.log(Math.tan(lat) + 1/Math.cos(lat))/Math.PI) / 2 * count * size - h/2;
    // Bearings and speed can change without moving the map by even one pixel.
    const position=[level,w,h,Math.round(px),Math.round(py)].join(':');
    if(view.position===position){
      mode(view,view.el.classList.contains('at-live'));
      if(!view.small)updateStatus();
      return;
    }
    view.position=position;
    const needed = new Set();
    const wasLive = view.el.classList.contains('at-live');
    let complete = true, centerReady = false;
    for (let x=Math.floor(px/size); x<Math.ceil((px+w)/size); x++) {
      for (let y=Math.floor(py/size); y<Math.ceil((py+h)/size); y++) {
        if (y < 0 || y >= count) continue;
        const key = level + '/' + ((x%count+count)%count) + '/' + y;
        needed.add(key);
        let tile = view.items.get(key);
        if (!tile) {
          tile = new Image();
          tile.alt = '';
          tile.width = tile.height = size;
          view.items.set(key,tile);
          tile.decoding='async';
          tile.onload = () => {
            if(view.items.get(key)===tile){view.position='';schedule()}
          };
          tile.onerror = () => { if (view.items.get(key) === tile) fail(); };
          if (window.AltisNative) tile.referrerPolicy = 'no-referrer';
          tile.src = 'https://tile.openstreetmap.org/' + key + '.png';
          view.layer.appendChild(tile);
        }
        if (!tile.complete || !tile.naturalWidth) complete = false;
        else if (x === Math.floor((px+w/2)/size) && y === Math.floor((py+h/2)/size)) centerReady = true;
        const offset='translate(' + Math.round(x*size-px) + 'px,' + Math.round(y*size-py) + 'px)';
        if(tile._atOffset!==offset){tile.style.transform=offset;tile._atOffset=offset}
      }
    }
    view.items.forEach((tile,key) => { if (!needed.has(key)) { tile.remove(); view.items.delete(key); } });
    // A new edge tile can arrive slightly later than the centre. Keep a
    // valid GPS map visible instead of flashing the preview on each crossing.
    mode(view,centerReady && (complete || wasLive));
    updateStatus();
  }

  function openPage() {
    window.go('navigation');
    schedule();
  }
  function launch(query) {
    query = String(query || '').trim().slice(0,250);
    if (!query) { id('at-query').focus(); return; }
    let opened = false;
    try {
      if (window.AltisNative) opened = window.AltisNative.maps(query);
      else {
        const tab = window.open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query),'_blank');
        if (tab) { tab.opener = null; opened = true; }
      }
    } catch (_) {}
    if (!opened) { notice('Could not open Maps. Check your maps app or browser settings.'); return; }
    if (![prefs.Home,prefs.Work].includes(query)) {
      prefs.recent = [query].concat(prefs.recent.filter(other => other !== query)).slice(0,5);
      save();
      syncPlaces();
    }
    id('at-query').value = '';
    id('at-query').blur();
  }
  function syncPlaces() {
    ['Home','Work'].forEach(name => {
      id('at-place-'+name).textContent = prefs[name] || 'Add address';
      id('at-place-'+name).title = prefs[name];
    });
    id('at-recents').hidden = !prefs.recent.length;
    const list = id('at-list');
    list.textContent = '';
    prefs.recent.forEach(function (query,i) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'at-recent';
      row.dataset.at = 'recent';
      row.dataset.index = String(i);
      row.innerHTML = icon('recent') + '<span></span>' + icon('go');
      row.querySelector('span').textContent = query;
      list.appendChild(row);
    });
  }
  function back() {
    if (!editing) return false;
    id('at-address').blur();
    id('at-editor').hidden = true;
    editing = '';
    return true;
  }
  function edit(name) {
    openPage();
    editing = name;
    id('at-title').textContent = (prefs[name] ? 'Edit ' : 'Set ') + name.toLowerCase();
    id('at-editor').hidden = false;
    id('at-remove').hidden = !prefs[name];
    id('at-address').value = prefs[name];
    id('at-address').focus();
  }
  function changePlace(query) {
    const previous = prefs[editing];
    prefs[editing] = query;
    prefs.recent = prefs.recent.filter(other => other !== previous && other !== query);
    save();
    syncPlaces();
    back();
  }
  function action(event) {
    const button = event.target.closest('[data-at]');
    if (!button) return;
    const name = button.dataset.place;
    switch (button.dataset.at) {
      case 'open': openPage(); break;
      case 'back': if (!back()) window.go('home'); break;
      case 'place': if (prefs[name]) launch(prefs[name]); else edit(name); break;
      case 'edit': edit(name); break;
      case 'cancel': back(); break;
      case 'remove': changePlace(''); break;
      case 'recent': launch(prefs.recent[Number(button.dataset.index)]); break;
      case 'clear': prefs.recent = []; save(); syncPlaces(); break;
      case 'plus': zoom = Math.min(18,zoom+1); schedule(); break;
      case 'minus': zoom = Math.max(11,zoom-1); schedule(); break;
      case 'retry':
        if (window.AltisNative && gps.status === 'disabled') window.AltisNative.locationSettings();
        else if (window.enableGps) window.enableGps();
        break;
      case 'live':
        prefs.live = !prefs.live;
        retryAt = 0;
        if (!prefs.live) views.forEach(reset);
        else if (gps.status !== 'active' && window.enableGps) window.enableGps();
        save();
        schedule();
        break;
    }
  }
  function mount() {
    if (mounted) return;
    mounted = true;
    const home = id('atlas'), nav = id('navigation');
    const places = ['Home','Work'];
    home.innerHTML = mapWindow('small',true) + '<div class="at-shortcuts">' + places.map(name =>
      `<button type="button" data-at="place" data-place="${name}">${icon(name.toLowerCase())}${name}</button>`).join('') + '</div>';
    nav.innerHTML = `<div class="at-shell">
      <header class="at-head">
        <button type="button" data-at="back" aria-label="Back to dashboard">${icon('back')}</button>
        <h1>Navigation</h1>
      </header>
      <div class="at-body">
        <div class="at-left">
          ${mapWindow('large',false)}
          <div class="at-gps">
            <div><strong>${icon('gps')} Live map</strong><p id="at-status" role="status"></p></div>
            <div class="at-actions"><button type="button" id="at-retry" data-at="retry" hidden>Enable GPS</button>
            <button type="button" id="at-live" data-at="live" ${webTiles ? '' : 'hidden'}>Use live map</button></div>
          </div>
        </div>
        <div class="at-right">
          <form id="at-search">
            <label for="at-query">Where to?</label>
            <div class="at-entry">${icon('search')}<input id="at-query" type="search" autocomplete="off" maxlength="250" enterkeyhint="search" placeholder="Address or place" required>
              <button type="submit" aria-label="Search in Maps">${icon('go')}</button></div>
          </form>
          <p class="at-hint">Searches and directions open in Maps.</p>
          <div class="at-place-list">
            ${places.map(name => `<div class="at-place"><button type="button" data-at="place" data-place="${name}">
              <span class="at-badge">${icon(name.toLowerCase())}</span><span class="at-caption"><strong>${name}</strong><small id="at-place-${name}"></small></span>
            </button><button type="button" data-at="edit" data-place="${name}" aria-label="Edit ${name}">${icon('edit')}</button></div>`).join('')}
          </div>
          <div id="at-recents" hidden>
            <div class="at-row"><h2>Recent searches</h2><button data-at="clear" type="button">Clear</button></div>
            <div id="at-list"></div>
          </div>
        </div>
      </div>
      <div id="at-editor" hidden>
        <form id="at-save" role="dialog" aria-modal="true" aria-labelledby="at-title">
          <div class="at-row"><h2 id="at-title"></h2><button data-at="cancel" type="button" aria-label="Close">${icon('close')}</button></div>
          <label for="at-address">Address or place</label>
          <input id="at-address" type="text" autocomplete="off" maxlength="250" placeholder="Street, sector and city" required>
          <p>Saved on this device. Tap the shortcut to open this place in Maps.</p>
          <div class="at-row"><button type="button" id="at-remove" data-at="remove">Remove</button><button type="submit">Save place</button></div>
        </form>
      </div>
    </div>`;
    views = ['large','small'].map(key => {
      const el = id('at-' + key);
      return {el, layer:el.querySelector('.at-tiles'), small:key==='small', items:new Map()};
    });
    home.addEventListener('click',action);
    nav.addEventListener('click',action);
    id('at-search').addEventListener('submit', e => { e.preventDefault(); launch(id('at-query').value); });
    id('at-save').addEventListener('submit', e => {
      e.preventDefault();
      const query = id('at-address').value.trim();
      if (query && editing) changePlace(query);
      else id('at-address').focus();
    });
    id('at-editor').addEventListener('click',e => { if (e.target === id('at-editor')) back(); });
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(schedule);
      views.forEach(v => observer.observe(v.el));
    }
    window.addEventListener('resize',schedule);
    window.addEventListener('online',()=> { retryAt = 0; schedule(); });
    window.addEventListener('offline',schedule);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        if(active)reset(active);
        active=null;
      }else schedule();
    });
    syncPlaces();
    updateStatus();
    schedule();
  }
  window.Atlas = {
    mount, back, visible: schedule,
    gps(data) {
      const prior=gps;gps=data||{status:'off'};
      if(!prefs.live||document.hidden)return;
      if(id('navigation').hidden&&id('home').hidden)return;
      if(gps.status===prior.status&&gps.lat===prior.lat&&gps.lon===prior.lon&&
         gps.accuracy===prior.accuracy&&gps.precise===prior.precise&&gps.provider===prior.provider)return;
      schedule();
    }
  };
})();
