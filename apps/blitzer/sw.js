// Service Worker: Blitzer-Warner offline verfügbar machen und Daten im Hintergrund aktualisieren.
// Bei Änderungen an den App-Dateien die Versionsnummer erhöhen.
const CACHE = 'blitzer-v3';
const TILES = 'blitzer-tiles'; // zuletzt angesehene Kartenkacheln (begrenzt)
importScripts('data.js');

const FILES = ['./', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './app.js', './data.js', './plus.js', './manifest.webmanifest',
  './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './vendor/leaflet/images/layers.png',
  './vendor/leaflet/images/layers-2x.png', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== TILES).map((k) => caches.delete(k)))));
  self.clients.claim();
});

/* Hintergrund-Aktualisierung
   – periodicsync: Chrome/Android ruft das bei installierter App gelegentlich auf (meist im WLAN)
   – sync: wird ausgelöst, sobald das Gerät wieder online ist */
async function backgroundUpdate(reason) {
  try {
    const r = await BLITZ.update({ reason, minAge: 6 * 36e5 });
    const clients = await self.clients.matchAll();
    clients.forEach((c) => c.postMessage({ type: 'updated', result: r }));
  } catch { /* nächster Versuch beim nächsten Mal */ }
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'blitzer-update') e.waitUntil(backgroundUpdate('periodic')); });
self.addEventListener('sync', (e) => { if (e.tag === 'blitzer-update') e.waitUntil(backgroundUpdate('sync')); });

async function trimTiles(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - 600; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'tile.openstreetmap.org') {
    // Kacheln: Netzwerk zuerst, offline aus dem Zwischenspeicher
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(TILES).then((c) => c.put(req, res.clone()).then(() => trimTiles(c)));
      return res;
    }).catch(() => caches.match(req)));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
