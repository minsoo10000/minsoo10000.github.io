const CACHE='skiffstamp-courier-v1.0.0';
const BASE=new URL('./',self.location.href);
const ASSETS=['./','index.html','style.css','home.js','i18n.js','flight-engine.js','sky-engine.js','sky-art.js','sky-sound.js','sky-app.js','../music.js'].map(p=>new URL(p,BASE).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('skiffstamp-courier-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||!ASSETS.includes(event.request.url))return;event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request))||fetch(event.request)));});
