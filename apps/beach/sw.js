// Service Worker: Beachplaner offline verfügbar machen.
const CACHE = 'beach-v2';
const FILES = ['./', '../../assets/pfau.js', '../../assets/pfau.svg', '../../assets/pfau-dunkel.svg', './index.html', './app.css', './data.js', './season.js', './ics.js', './menu.js', './kal.js', './plus.js', './app.js',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && x !== 'beach-config').map((x) => caches.delete(x)))));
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

/* Push-Erinnerungen: der Beach-Dienst schickt einen leeren Push, die Texte holt der Service Worker selbst */
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let items = [];
    try {
      const c = await caches.open('beach-config');
      const r = await c.match('push-config');
      const cfg = r ? await r.json() : null;
      if (cfg) items = (await (await fetch(`${cfg.svc}/push/pending?id=${encodeURIComponent(cfg.id)}`)).json()).items || [];
    } catch { /* offline */ }
    if (!items.length) items = [{ key: 'x', title: '🏐 Beachplaner', body: 'Du hast eine neue Erinnerung.', url: '#/heute' }];
    for (const it of items.slice(-4)) await self.registration.showNotification(it.title, { body: it.body, tag: it.key, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: it.url || '#/heute' } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = './' + ((e.notification.data && e.notification.data.url) || '#/heute');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
