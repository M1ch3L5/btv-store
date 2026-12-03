// Service Worker: Schmöker offline verfügbar machen. Online geladene Cover werden begrenzt zwischengespeichert.
const CACHE = 'schmoeker-v1';
const COVERS = 'schmoeker-cover';
const FILES = ['./', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './data.js', './scan.js', './app.js',
  './vendor/zxing.min.js', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && x !== COVERS).map((x) => caches.delete(x)))));
  self.clients.claim();
});
async function trim(cache) { const keys = await cache.keys(); for (let i = 0; i < keys.length - 400; i++) await cache.delete(keys[i]); }
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Cover-Bilder von Open Library und Google Books: aus dem Zwischenspeicher, sonst laden und merken
  if (req.destination === 'image' && /(^|\.)covers\.openlibrary\.org$|(^|\.)books\.google\.com$|googleusercontent\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(COVERS).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()).then(() => trim(c)); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
