// Service Worker: Yoga-App offline verfügbar machen (inklusive aller Fotos).
// Bei Änderungen an App-Dateien oder Fotos die Versionsnummer erhöhen.
const CACHE = 'yoga-v4';
const PHOTO_CACHE = 'yoga-commons'; // bleibt bei Updates erhalten
importScripts('data.js', 'img/credits.js');

const CORE = [
  './', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './app.js', './figure.js', './figposes.js', './data.js', './img/credits.js',
  './tools/image_search.json', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'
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
    Promise.all(keys.filter((k) => k !== CACHE && k !== PHOTO_CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  // Von Wikimedia Commons nachgeladene Fotos für offline merken
  if (new URL(req.url).hostname === 'upload.wikimedia.org') {
    event.respondWith(caches.open(PHOTO_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (new URL(req.url).origin !== location.origin) return;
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
