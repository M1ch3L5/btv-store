/* =========================================================
   Blitzer-Daten: Laden aus OpenStreetMap und Speichern auf dem Gerät.
   Wird von der App UND vom Service Worker benutzt (Hintergrund-Aktualisierung).
   Quelle: OpenStreetMap-Mitwirkende, Lizenz ODbL (openstreetmap.org/copyright)
   ========================================================= */
self.BLITZ = (() => {
  const ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
  ];
  // Rechteck um Deutschland (inklusive kleiner Grenzgebiete der Nachbarländer)
  const BBOX = '47.2,5.8,55.1,15.1';
  const QUERY = `[out:json][timeout:120];node["highway"="speed_camera"](${BBOX});out body qt;`;
  const DAY = 864e5;

  /* ---------- IndexedDB (ein einfacher Schlüssel-Wert-Speicher) ---------- */
  let dbp;
  function db() {
    dbp = dbp || new Promise((resolve, reject) => {
      const req = indexedDB.open('blitzer', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }
  async function get(key) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const r = d.transaction('kv').objectStore('kv').get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function put(key, value) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  const DEFAULTS = { sound: true, voice: true, vibrate: true, distance: 'auto', wifiOnly: true, roadLimit: true, overWarn: false };
  async function settings() { return { ...DEFAULTS, ...((await get('settings')) || {}) }; }
  async function saveSettings(s) { await put('settings', s); }

  /* ---------- Daten umwandeln ---------- */
  function speedOf(tags) {
    const v = tags.maxspeed || tags['maxspeed:forward'] || tags['maxspeed:backward'] || '';
    const map = { 'DE:urban': 50, 'DE:rural': 100, 'DE:living_street': 7, 'DE:zone30': 30, 'DE:zone:30': 30, 'AT:urban': 50, 'AT:rural': 100 };
    if (map[v]) return map[v];
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n > 0 && n < 200 ? n : 0;
  }
  /* Kompakte Form: [OSM-ID, Breite, Länge, Tempo (0 = unbekannt), Richtung in Grad oder -1] */
  function compact(elements) {
    return elements.filter((e) => e.type === 'node').map((e) => {
      const t = e.tags || {};
      const dir = parseFloat(t.direction || t['camera:direction'] || '');
      return [e.id, Math.round(e.lat * 1e5) / 1e5, Math.round(e.lon * 1e5) / 1e5, speedOf(t), Number.isFinite(dir) ? dir : -1];
    });
  }

  /* ---------- Netzwerk ---------- */
  function onCellular() {
    const c = self.navigator && navigator.connection;
    // type gibt es nur in manchen Browsern (Chrome/Android); sonst wissen wir es nicht
    return !!(c && c.type === 'cellular');
  }
  function onWifi() {
    const c = self.navigator && navigator.connection;
    return !!(c && (c.type === 'wifi' || c.type === 'ethernet'));
  }
  async function fetchOverpass() {
    let lastErr;
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(QUERY),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json = await res.json();
        if (!Array.isArray(json.elements) || json.elements.length < 50) throw new Error('Unvollständige Antwort');
        return json.elements;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Keine Verbindung');
  }

  /* ---------- Aktualisieren ----------
     reason: 'manual' | 'open' | 'online' | 'wifi' | 'periodic' | 'sync'
     Automatische Aktualisierungen laufen nur, wenn die Daten älter als minAge sind
     und (falls eingestellt) nicht über mobile Daten. */
  let running = null;
  async function update({ reason = 'manual', minAge = 0 } = {}) {
    if (running) return running;
    running = (async () => {
      const meta = (await get('meta')) || {};
      const s = await settings();
      const auto = reason !== 'manual';
      if (auto && meta.updated && Date.now() - meta.updated < minAge) return { skipped: 'fresh', meta };
      if (auto && s.wifiOnly && onCellular()) return { skipped: 'cellular', meta };
      if (self.navigator && navigator.onLine === false) return { skipped: 'offline', meta };
      const cams = compact(await fetchOverpass());
      const old = (await get('cams')) || [];
      const oldMap = new Map(old.map((c) => [c[0], c]));
      const newIds = new Set(cams.map((c) => c[0]));
      const added = cams.filter((c) => !oldMap.has(c[0])).length;
      const removed = old.filter((c) => !newIds.has(c[0])).length;
      const moved = cams.filter((c) => {
        const o = oldMap.get(c[0]);
        return o && (o[1] !== c[1] || o[2] !== c[2] || o[3] !== c[3]);
      }).length;
      await put('cams', cams);
      const next = { updated: Date.now(), count: cams.length, added: old.length ? added : 0, removed, changed: moved, reason, first: !old.length };
      await put('meta', next);
      return { ok: true, meta: next };
    })();
    try { return await running; } finally { running = null; }
  }

  return { get, put, settings, saveSettings, update, onCellular, onWifi, DAY };
})();
