// Network first with a short wait, the stored copy when offline.
// CACHE is set by ../tools/stamp-sw.js: it changes whenever a listed file changes.
const CACHE='skiffstamp-courier-v1.0c28afd1';
const BASE=new URL('./',self.location.href);
const ASSETS=['./','index.html','style.css','home.js','i18n.js','flight-engine.js','sky-engine.js','sky-art.js','sky-sound.js','sky-app.js','sky3d.js','../music.js','../gift.js','../3d/load.js','../3d/props.js','../3d/g3d.js'].map(p=>new URL(p,BASE).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const old=(await caches.keys()).filter(k=>k.startsWith('skiffstamp-courier-')&&k!==CACHE);
  await Promise.all(old.map(k=>caches.delete(k)));await self.clients.claim();
  // the versions before 1.0 always showed their stored page first: show the new one right away, once (they save their flight when a page closes)
  if(old.some(k=>k.startsWith('skiffstamp-courier-v0')))for(const c of await self.clients.matchAll({type:'window'}))if(c.url.startsWith(BASE.href))c.navigate(c.url).catch(()=>{});
})()));
self.addEventListener('fetch',event=>{
  const url=event.request.url.split(/[?#]/)[0];if(event.request.method!=='GET'||!ASSETS.includes(url))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);
    try{const res=await Promise.race([fetch(event.request),new Promise((_,no)=>setTimeout(no,4000))]);
      // An HTTP outage is not an offline exception. Only reuse this exact navigation's healthy HTML,
      // never another query's page, a cached error, an asset, or a genuine not-found response.
      if(event.request.mode==='navigate'&&res&&res.status>=500&&res.status<=599){
        try{const hit=await cache.match(event.request);
          if(hit&&hit.status===200&&hit.type==='basic'&&/^text\/html(?:;|$)/i.test(hit.headers.get('Content-Type')||''))return hit;
        }catch(_){/* Keep the server response if cache storage is unavailable. */}
      }
      if(res&&res.ok)cache.put(event.request.mode==='navigate'?event.request:url,res.clone());return res;}
    catch{return (await cache.match(url))||fetch(event.request);}})());
});
