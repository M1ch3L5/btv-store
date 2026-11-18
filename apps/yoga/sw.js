// Service Worker: Yoga-App offline verfügbar machen (inklusive aller Fotos).
// Bei Änderungen an App-Dateien oder Fotos die Versionsnummer erhöhen.
const CACHE = 'yoga-v1';
importScripts('data.js', 'img/credits.js');

const CORE = [
  './', './index.html', './app.css', './app.js', './data.js', './img/credits.js',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'
];
const PHOTOS = Object.values(self.CREDITS || {}).map((c) => './img/' + c.file);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // Fotos einzeln laden, damit ein fehlendes Bild die Installation nicht abbricht
    await Promise.all(PHOTOS.map((url) => cache.add(url).catch(() => {})));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPhoto = new URL(req.url).pathname.includes('/img/') && !req.url.endsWith('.js');
  if (isPhoto) {
    // Fotos: zuerst aus dem Cache (schnell, ändern sich nicht)
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    })));
  } else {
    // Alles andere: Netzwerk zuerst, offline aus dem Cache
    event.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
  }
});
