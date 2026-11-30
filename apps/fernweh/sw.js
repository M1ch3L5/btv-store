// Service Worker: Fernweh & Nähe offline verfügbar machen. Kartenkacheln werden begrenzt zwischengespeichert.
const CACHE = 'fernweh-v2';
const TILES = 'fernweh-tiles';
const FILES = ['./', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './app.js', './db.js', './exif.js', './prompts.js', './weather.js',
  './manifest.webmanifest', './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './vendor/leaflet/images/layers.png', './vendor/leaflet/images/layers-2x.png',
  './vendor/leaflet/images/marker-icon.png', './vendor/leaflet/images/marker-shadow.png', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && x !== TILES).map((x) => caches.delete(x)))));
  self.clients.claim();
});
async function trimTiles(cache) { const keys = await cache.keys(); for (let i = 0; i < keys.length - 500; i++) await cache.delete(keys[i]); }
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(TILES).then((c) => c.put(req, copy).then(() => trimTiles(c))); } return res; }).catch(() => caches.match(req)));
    return;
  }
  if (url.origin !== location.origin) return;   // Nominatim usw. nicht zwischenspeichern
  e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
    .catch(() => caches.match(req, { ignoreSearch: true })));
});
