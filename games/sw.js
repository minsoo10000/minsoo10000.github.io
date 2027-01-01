/* 작은 게임 상자 — offline support for everything under /games/.
 * VERSION is set by tools/stamp-sw.js (each game's build runs it; hub npm test checks it): it changes whenever a
 * cached file changes, so the old cache is deleted and the new files are stored.
 * Pages are fetched from the network first (so updates show up), and from the cache when offline.
 * Only same-origin GET requests inside this folder are handled; nothing else (ads, other sites) is touched.
 */
'use strict';
const VERSION = '2027-01-01.4317b30e';
const PREFIX = 'games-box-';
const CACHE = PREFIX + VERSION;
const CORE = [
  './', './index.html', './games.js', './hub/i18n.js', './hub/status.js', './hub/backup.js', './hub/dice-backup-native.js', './hub/night-status.js', './hub/art.js', './hub/scenes/lantern.webp', './hub/scenes/dice.webp', './hub/scenes/company.webp', './hub/scenes/ember.webp', './hub/scenes/bounce.webp', './hub/scenes/skiffstamp.webp', './hub/scenes/nightstall.webp', './hub/scenes/walldawn.webp', './hub/stamps.js', './season.js', './music.js', './gift.js', './manifest.webmanifest', './ads-config.js', './game-ads.js', './3d/g3d.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  './wall-dawn/', './wall-dawn/index.html', './wall-dawn/style.css', './wall-dawn/core.mjs', './wall-dawn/meta.mjs', './wall-dawn/art.mjs', './wall-dawn/render.mjs', './wall-dawn/sfx.mjs', './wall-dawn/i18n.mjs', './wall-dawn/ui.mjs',
  './night-stall/', './night-stall/index.html',
  './tower-defense/', './tower-defense/index.html', './tower-defense/src/engine.js', './tower-defense/src/save.js',
  './idle-adventure/', './idle-adventure/index.html',
  './auto-battle/', './auto-battle/index.html',
  './bounce-brigade/', './bounce-brigade/index.html',
  './skiffstamp/', './skiffstamp/index.html', './skiffstamp/style.css', './skiffstamp/home.js', './skiffstamp/i18n.js', './skiffstamp/flight-engine.js', './skiffstamp/sky-engine.js', './skiffstamp/sky-art.js', './skiffstamp/sky-sound.js', './skiffstamp/sky-app.js', './skiffstamp/sky3d.js', './3d/load.js', './3d/props.js',
];
const SCOPE = new URL('./', self.location).pathname;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([fetch(req), timeout(req.mode === 'navigate' ? 4000 : 8000)]);
      // A temporary server failure must not replace this exact page's healthy cached copy.
      // Do not mask 404s, other URLs/query variants, subresources, or cached error responses.
      if (req.mode === 'navigate' && res && res.status >= 500 && res.status <= 599) {
        try {
          const hit = await cache.match(req);
          if (hit && hit.status === 200 && hit.type === 'basic' &&
              /^text\/html(?:;|$)/i.test(hit.headers.get('Content-Type') || '')) return hit;
        } catch (_) { /* If cache storage fails, preserve the server response. */ }
      }
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const page = await cache.match(url.pathname.endsWith('/') ? url.pathname + 'index.html' : './index.html');
        if (page) return page;
      }
      throw err;
    }
  })());
});
