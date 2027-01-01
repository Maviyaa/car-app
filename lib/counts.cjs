'use strict';

// Only daily APK request totals leave the function. No visitor, device or profile IDs.
const cars = ['altis', 'alto', 'direct'];
const dayCount = 30;
const ttl = dayCount * 86400;
const budget = 2500;
const pkt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit'
});

function dates() {
  const last = Date.parse(pkt.format(Date.now()) + 'T00:00:00Z');
  return Array.from({length: dayCount}, (_, i) =>
    new Date(last - (dayCount - 1 - i) * 86400000).toISOString().slice(0, 10));
}

function backend() {
  const e = process.env;
  const project = e.VERCEL_PROJECT_ID || e.VERCEL_PROJECT_PRODUCTION_URL ||
    e.VERCEL_PROJECT_NAME || e.VERCEL_URL || 'altis-studio';
  const environment = e.VERCEL_TARGET_ENV || e.VERCEL_ENV || 'local';
  const prefix = 'altis:apk:v1:{' + encodeURIComponent(project) + ':' + encodeURIComponent(environment) + '}:';
  const pairs = [
    [e.UPSTASH_REDIS_REST_URL, e.UPSTASH_REDIS_REST_TOKEN],
    [e.KV_REST_API_URL, e.KV_REST_API_TOKEN]
  ];
  const pair = pairs.find(([url, token]) => url && token);
  if (pair) {
    const url = new URL(pair[0]);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw Error();
    return {source:'redis', prefix, base:url.href.replace(/\/+$/, ''), token:pair[1]};
  }
  // Never split an existing data series between two backends on a configuration failure.
  if (pairs.some(([url, token]) => url || token) || e.VERCEL !== '1' || e.VERCEL_ENV === 'development') throw Error();
  const {getCache} = require('@vercel/functions');
  return {source:'cache', prefix, cache:getCache()};
}

async function redis(store, command, batch = false) {
  const response = await fetch(store.base + (batch ? '/multi-exec' : ''), {
    method:'POST', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(budget),
    headers:{'Content-Type':'application/json', Authorization:'Bearer ' + store.token},
    body:JSON.stringify(command)
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!data || data.error) throw Error();
  return data;
}

function count(value) {
  if (value == null) return 0;
  if (typeof value !== 'number' &&
      (typeof value !== 'string' || !/^[0-9]{1,16}$/.test(value))) return 0;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}

async function bounded(deadline, operation) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw Error();
  let timer;
  try {
    return await Promise.race([operation(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error()), remaining);
    })]);
  } finally { clearTimeout(timer); }
}

// Runtime Cache is regional and evictable. This queue only serializes writes within
// one function instance. Other instances can race, so cache totals are estimates.
const pending = new Map();
async function incrementCache(store, car, keys) {
  const key = store.prefix + car;
  const deadline = Date.now() + budget;
  const previous = pending.get(key);
  const job = (previous || Promise.resolve()).catch(() => {}).then(async () => {
    const old = await bounded(deadline, () => store.cache.get(key));
    const next = {};
    for (const day of keys) {
      const value = count(old?.[day]);
      if (value) next[day] = value;
    }
    const today = keys[keys.length - 1];
    next[today] = (next[today] || 0) + 1;
    await bounded(deadline, () => store.cache.set(key, next, {ttl}));
  });
  pending.set(key, job);
  try {
    await job;
    return true;
  } finally {
    if (pending.get(key) === job) pending.delete(key);
  }
}

async function record(car) {
  if (!cars.includes(car)) return false;
  try {
    const store = backend();
    if (store.source === 'cache') return await incrementCache(store, car, dates());
    const key = store.prefix + pkt.format(Date.now()) + ':' + car;
    const result = await redis(store, [['INCR', key], ['EXPIRE', key, ttl]], true);
    return Array.isArray(result) && result.length === 2 &&
      count(result[0]?.result) > 0 && result[1]?.result === 1;
  } catch { return false; }
}

async function history() {
  try {
    const store = backend();
    const keys = dates();
    let values;
    if (store.source === 'redis') {
      const names = keys.flatMap(date => cars.map(car => store.prefix + date + ':' + car));
      const {result} = await redis(store, ['MGET', ...names]);
      if (!Array.isArray(result) || result.length !== names.length) throw Error();
      values = result;
    } else {
      const series = await bounded(Date.now() + budget, () => Promise.all(
        cars.map(car => store.cache.get(store.prefix + car))
      ));
      values = keys.flatMap(date => series.map(byDate => byDate?.[date]));
    }
    const days = [];
    for (const [i, date] of keys.entries()) {
      const index = i * cars.length;
      const [altis, alto, direct] = values.slice(index, index + cars.length).map(count);
      if (altis || alto || direct) days.push({date, altis, alto, direct});
    }
    return {source:store.source, days, since:days[0]?.date || ''};
  } catch { return {source:'unavailable', days:[], since:''}; }
}

module.exports = {record, history, backend, redis, bounded};
