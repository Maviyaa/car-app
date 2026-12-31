// The trip estimator receives only foreground fixes. It retains no location history on disk.
(function (root) {
  'use strict';
  const maxGap = 5200, maxSpeed = 300;
  const isNumber = Number.isFinite;
  const coords = p => isNumber(p.lat) && isNumber(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
  const precise = p => p.precise !== false && p.provider !== 'network';
  const expiry = p => precise(p) ? 6500 : 30000;

  function separation(a,b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat-a.lat)*rad/2, dLon = (b.lon-a.lon)*rad/2;
    const h = Math.sin(dLat)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon)**2;
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // A single jump (or a jittering stationary fix) is not a speed measurement.
  // Require two consecutive stretches of coherent travel beyond the combined uncertainty.
  function estimate(a,b,c) {
    const dt1 = b.at-a.at, dt2 = c.at-b.at;
    if (dt1 < 800 || dt2 < 800 || dt1+dt2 > 8500) return null;
    const first = separation(a,b), second = separation(b,c), span = separation(a,c);
    const travel = first+second;
    if (span < Math.max(10,1.5*(a.accuracy+c.accuracy)) || span < .82*travel) return null;
    const v1 = first*3600/dt1, v2 = second*3600/dt2;
    if (Math.min(v1,v2) < 3 || Math.max(v1,v2) > maxSpeed ||
        Math.min(v1,v2) < .4*Math.max(v1,v2)) return null;
    return span*3600/(dt1+dt2);
  }

  function createTracker() {
    let points=[], previous=null, latest=null, meters=0, peak=null;
    function breakTrack() { points=[]; previous=null; latest=null; }
    function reset() { breakTrack(); meters=0; peak=null; }
    function totals() { return {meters,peak}; }
    function sample(raw,now) {
      if (!raw || raw.status !== 'active' || !coords(raw) || raw.ageMs >= expiry(raw)) {
        breakTrack();
        return {status:(!raw || raw.status==='active') ? 'searching' : raw.status,
          precise:raw && raw.precise, speedKmh:null};
      }
      const at = isNumber(raw.elapsedMs) ? raw.elapsedMs : now;
      if (!isNumber(at) || (latest !== null && at <= latest)) return null;
      if (latest !== null && at-latest > maxGap) breakTrack();
      latest=at;
      const accuracy=raw.accuracy;
      const quality=isNumber(accuracy) && accuracy>0;
      const reading=Object.assign({},raw,{speedKmh:null,estimated:false});
      if (!precise(raw) || !quality || accuracy > 40) {
        points=[]; previous=null; return reading;
      }
      let speed=raw.speedKmh;
      const validSpeed=isNumber(speed) && speed >= 0 && speed <= maxSpeed;
      const error=raw.speedErrorKmh;
      const reliable=error == null || (isNumber(error) && error >= 0 && error <= 9);
      if (accuracy<=12) {
        const p={at,accuracy,lat:raw.lat,lon:raw.lon};
        // Bound the window even with high-frequency browser updates.
        if (!points.length || at-points[points.length-1].at>=800) {
          points.push(p);
          if (points.length>3) points.shift();
        }
        if ((!validSpeed || !reliable) && points.length===3) {
          speed=estimate(points[0],points[1],p);
          reading.estimated=speed!==null;
        }
      } else points=[];
      if (!reading.estimated && (!validSpeed || !reliable)) speed=null;
      if (speed!==null && !reading.estimated && speed<Math.max(2.5,error||0)) speed=0;
      if (speed!==null && previous) {
        const dt=at-previous.at;
        // Reject a one-fix implausible acceleration before it can contaminate the trip peak.
        if (dt<maxGap && Math.abs(previous.speed-speed)>Math.max(24,dt*.055)) {
          points=[]; return reading;
        }
        if (dt>0 && dt<=maxGap) meters+=dt*(previous.speed+speed)/7200;
      }
      if (speed!==null) peak=Math.max(peak||0,Math.round(speed));
      previous=speed===null ? null : {at,speed};
      reading.speedKmh=speed;
      return reading;
    }
    return {sample,totals,reset,breakTrack};
  }

  function create(options) {
    const {prefs,save,configure,restart,hidden,visible}=options;
    const $=id=>document.getElementById(id);
    const native=root.AltisNative;
    const tracker=createTracker();
    let last={status:'off'}, watch=null, stale=null, generation=0;
    function text(selector,value) {
      document.querySelectorAll(selector).forEach(el=>{if(el.textContent!==value)el.textContent=value;});
    }
    function refresh() {
      const {meters,peak}=tracker.totals();
      const speed=last.speedKmh, hasSpeed=isNumber(speed), value=hasSpeed?Math.round(speed):null;
      const labels={off:'Enable GPS',denied:'GPS denied',disabled:'GPS off',unavailable:'No GPS',searching:'Finding GPS'};
      let label=labels[last.status]||'No GPS';
      if (last.status==='active') {
        if (hasSpeed) label=last.estimated?'Est. speed':'GPS speed';
        else if (!precise(last)) label='Map only';
        else if (!isNumber(last.accuracy)||last.accuracy>40) label='Weak GPS';
        else label='Awaiting speed';
      }
      text('.gpsState',label);
      text('.kmh',hasSpeed?String(value):'– –');
      $('distance').textContent=peak===null?'– –':(meters/1000).toFixed(2);
      $('maxSpeed').textContent=peak===null?'– –':String(peak);
      document.body.classList.toggle('overLimit',hasSpeed && value>prefs.limit);
    }
    function update(raw) {
      if (!prefs.gps) raw={status:'off'};
      else if (document.hidden) raw={status:'searching'};
      const result=tracker.sample(raw,performance.now());
      if (!result) return;
      clearTimeout(stale);
      last=result;
      if (last.status==='active') {
        stale=setTimeout(()=>update({status:'searching'}),expiry(last)-Math.max(0,last.ageMs||0));
      }
      refresh();
      root.Atlas.gps(last);
    }
    function clearWatcher() {
      generation++;
      if (watch!==null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watch);
        watch=null;
      }
    }
    function browserLocation() {
      if (!navigator.geolocation) { update({status:'unavailable'}); return; }
      const token=generation;
      try {
        watch=navigator.geolocation.watchPosition(pos=>{
          if (token!==generation || document.hidden) return;
          const c=pos.coords, age=Math.max(0,Date.now()-pos.timestamp);
          update({status:'active',provider:'browser',elapsedMs:pos.timestamp,ageMs:age,
            lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,speedKmh:isNumber(c.speed)?c.speed*3.6:null});
        },err=>{
          if (token===generation) update({status:err.code===1?'denied':'unavailable'});
        },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
      } catch (_) { update({status:'unavailable'}); }
    }
    function enable(on) {
      $('gps').checked=prefs.gps=!!on;
      save();
      clearWatcher();
      update({status:on?'searching':'off'});
      if (native) native.gps(!!on);
      else if (on && !document.hidden) browserLocation();
    }
    function speedTap() {
      if (!prefs.gps || ['denied','unavailable'].includes(last.status) || last.precise===false) enable(true);
      else if (native && (last.status==='disabled' || last.gpsEnabled===false)) native.locationSettings();
      else configure('location');
    }
    root.onAltisGps=update;
    root.enableGps=()=>enable(true);
    $('gpsMetric').onclick=$('speedFocus').onclick=speedTap;
    $('restart').onclick=()=>{tracker.reset();refresh();restart();};
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden) {
        clearWatcher();
        update({status:'searching'});
        hidden();
      } else {
        if (prefs.gps && !native) browserLocation();
        visible();
      }
    });
    return {enable,refresh};
  }
  root.AltisLocation={create,createTracker};
})(typeof window==='undefined' ? module.exports : window);
