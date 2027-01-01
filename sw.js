const cacheName='altis-demo-f48bdbe74ae883',shell=["/visits.js","/privacy.html","/panel.css","/panel.js","/catalog.js","/updates.css","/updates.js","/profile.css","/profile.js","/main.css","/atlas.css","/music.css","/vehicle.css","/controls.css","/parking-art.css","/instruments.css","/symbols.js","/garage.js","/atlas.js","/music.js","/location.js","/vehicle-art.js","/vehicle.js","/controls.js","/parking-art.js","/car-devices.js","/instruments.js","/app.js","/assets/inter.woff2","/assets/toyota.svg","/assets/suzuki.svg","/assets/blue-hour.webp","/assets/afterglow.webp","/assets/open-road.webp","/demo.js","/demo.css","/icons/icon.svg","/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/apple-touch-icon.png","/assets/rides/altis-0.webp","/assets/rides/compact/altis-0.webp","/assets/rides/altis-1.webp","/assets/rides/compact/altis-1.webp","/assets/rides/altis-2.webp","/assets/rides/compact/altis-2.webp","/assets/rides/altis-3.webp","/assets/rides/compact/altis-3.webp","/assets/rides/altis-4.webp","/assets/rides/compact/altis-4.webp","/assets/rides/altis-5.webp","/assets/rides/compact/altis-5.webp","/assets/rides/altis-6.webp","/assets/rides/compact/altis-6.webp","/assets/rides/alto-0.webp","/assets/rides/compact/alto-0.webp","/assets/rides/alto-1.webp","/assets/rides/compact/alto-1.webp","/assets/rides/alto-2.webp","/assets/rides/compact/alto-2.webp","/assets/rides/alto-3.webp","/assets/rides/compact/alto-3.webp","/assets/rides/alto-4.webp","/assets/rides/compact/alto-4.webp","/assets/rides/alto-5.webp","/assets/rides/compact/alto-5.webp","/assets/rides/alto-6.webp","/assets/rides/compact/alto-6.webp","/manifest.webmanifest","/"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(shell.map(x=>new Request(x,{cache:'reload'})));await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('altis-demo-')&&k!==cacheName)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||e.request.headers.has('Range'))return;
 const key=u.pathname==='/index.html'?'/':u.pathname;
 if(!shell.includes(key))return;
 e.respondWith(caches.open(cacheName).then(c=>c.match(key)).then(r=>r||fetch(e.request)));
});
