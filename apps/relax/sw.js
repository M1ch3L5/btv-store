// Service Worker: Relax offline verfügbar machen (inklusive heruntergeladener Aufnahmen).
// Bei Änderungen an Dateien oder neuen Aufnahmen die Versionsnummer erhöhen.
const CACHE = 'relax-v3';
importScripts('sounds/catalog.js');

const CORE = ['./', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './app.js', './synth.js', './sounds/catalog.js', './tools/sound_search.json',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];
const AUDIO = (self.SOUND_CATALOG || []).map((s) => './sounds/' + s.file);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    await Promise.all(AUDIO.map((u) => c.add(u).catch(() => {})));
  })());
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Audiodateien: aus dem Cache (Range-Anfragen ignorieren wir und liefern die ganze Datei)
  if (/\.(mp3|ogg|oga|opus|m4a|wav)$/i.test(new URL(req.url).pathname)) {
    e.respondWith(caches.match(req.url).then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
