// Service Worker: Mutmacher offline und tägliche Benachrichtigung (soweit der Browser es erlaubt).
const CACHE = 'mutmacher-v4';
importScripts('sprueche.js', 'store.js');
const FILES = ['./', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './app.js', './sprueche.js', './store.js', './extras.js', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

/* Heute schon benachrichtigt? Sonst – wenn die Uhrzeit erreicht ist – den Spruch zeigen. */
async function notifyIfDue() {
  const s = await MM.get('state');
  if (!s || !s.notify || Notification.permission !== 'granted') return;
  const now = new Date();
  const today = MM.iso(now);
  if (s.lastNotified === today || !MM.unlocked(s, now)) return;
  const text = self.SPRUECHE[MM.indexFor(s, now)];
  await self.registration.showNotification('Dein Mutmacher für heute ☀️', {
    body: text, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'mutmacher-' + today, data: { url: './' }
  });
  s.lastNotified = today;
  await MM.put('state', s);
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'mutmacher-daily') e.waitUntil(notifyIfDue()); });
self.addEventListener('message', (e) => { if (e.data === 'check') e.waitUntil(notifyIfDue()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
