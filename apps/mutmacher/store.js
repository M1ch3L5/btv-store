/* Gemeinsamer Speicher für App und Service Worker (IndexedDB),
   damit auch der Hintergrund weiß, welcher Spruch heute dran ist. */
self.MM = (() => {
  let dbp;
  const db = () => (dbp = dbp || new Promise((res, rej) => {
    const r = indexedDB.open('mutmacher', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const get = async (k) => { const d = await db(); return new Promise((res, rej) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
  const put = async (k, v) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const dayDiff = (a, b) => Math.round((parse(iso(b)) - parse(iso(a))) / 864e5);

  /* Spruch für ein Datum: ab dem Startdatum fortlaufend, nach allen Sprüchen beginnt es von vorn */
  function indexFor(state, date) {
    const n = self.SPRUECHE.length;
    const k = dayDiff(parse(state.start), date);
    return ((k % n) + n) % n;
  }
  /* Ist der Spruch für "date" schon freigeschaltet (Uhrzeit erreicht)? */
  function unlocked(state, now = new Date()) {
    const [h, m] = state.time.split(':').map(Number);
    return now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
  }
  return { get, put, iso, parse, dayDiff, indexFor, unlocked, pad };
})();
