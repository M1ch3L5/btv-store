/* =========================================================
   Speicher für Fernweh & Nähe
   – IndexedDB „fernweh“ mit den Bereichen entries, images, meta
   – Schutz: 'none' | 'pin' (nur Sperre) | 'crypt' (alles AES-GCM-verschlüsselt,
     Schlüssel per PBKDF2 aus dem Passwort; ohne Passwort keine Wiederherstellung)
   – Sperr-Einstellungen liegen in localStorage „fernweh.lock“
   ========================================================= */
self.DB = (() => {
  const NAME = 'fernweh', VER = 1, STORES = ['entries', 'images', 'meta'];
  const LOCK_KEY = 'fernweh.lock';
  const ITER = 210000;
  let db = null, key = null;
  const te = new TextEncoder(), td = new TextDecoder();

  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

  function open() {
    if (db) return Promise.resolve(db);
    return new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => STORES.forEach((s) => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); });
      r.onsuccess = () => { db = r.result; res(db); };
      r.onerror = () => rej(r.error);
    });
  }
  const tx = (store, mode, fn) => open().then((d) => new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => res(out && 'result' in out ? out.result : out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));

  /* ---------- Kryptografie ---------- */
  async function deriveKey(pass, salt, iter = ITER) {
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function hashPin(pin, salt) {
    const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, base, 256));
  }
  async function enc(k, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes);
    return { iv, ct };
  }
  const dec = (k, iv, ct) => crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, ct);

  /* Datensatz (JSON + optional Blobs) in einen Puffer packen */
  async function pack(rec) {
    const blobs = {};
    const plain = {};
    for (const [k, v] of Object.entries(rec)) { if (v instanceof Blob) blobs[k] = v; else plain[k] = v; }
    const parts = [];
    const meta = { j: plain, b: [] };
    for (const [k, v] of Object.entries(blobs)) { const ab = new Uint8Array(await v.arrayBuffer()); meta.b.push([k, v.type, ab.length]); parts.push(ab); }
    const head = te.encode(JSON.stringify(meta));
    const total = 4 + head.length + parts.reduce((a, p) => a + p.length, 0);
    const out = new Uint8Array(total);
    new DataView(out.buffer).setUint32(0, head.length);
    out.set(head, 4);
    let o = 4 + head.length;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  function unpack(buf) {
    const u = new Uint8Array(buf);
    const hl = new DataView(u.buffer, u.byteOffset).getUint32(0);
    const meta = JSON.parse(td.decode(u.subarray(4, 4 + hl)));
    const rec = meta.j;
    let o = 4 + hl;
    for (const [k, type, len] of meta.b) { rec[k] = new Blob([u.subarray(o, o + len)], { type }); o += len; }
    return rec;
  }

  async function put(store, rec) {
    if (!key) return tx(store, 'readwrite', (s) => s.put(rec));
    const { iv, ct } = await enc(key, await pack(rec));
    return tx(store, 'readwrite', (s) => s.put({ id: rec.id, iv, ct }));
  }
  async function decode(raw) {
    if (!raw) return null;
    if (raw.ct) {
      if (!key) throw new Error('gesperrt');
      return unpack(await dec(key, raw.iv, raw.ct));
    }
    return raw;
  }
  async function get(store, id) { return decode(await tx(store, 'readonly', (s) => s.get(id))); }
  async function all(store) {
    const raws = await tx(store, 'readonly', (s) => s.getAll());
    const out = [];
    for (const r of raws) { try { out.push(await decode(r)); } catch { /* unlesbar */ } }
    return out;
  }
  const del = (store, id) => tx(store, 'readwrite', (s) => s.delete(id));
  const clear = (store) => tx(store, 'readwrite', (s) => s.clear());

  /* ---------- Sperre ---------- */
  const lockInfo = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || { mode: 'none' }; } catch { return { mode: 'none' }; } };
  const setLockInfo = (o) => localStorage.setItem(LOCK_KEY, JSON.stringify(o));

  /* Entsperren: true bei richtigem Code */
  async function unlock(code) {
    const L = lockInfo();
    if (L.mode === 'none') return true;
    const salt = unb64(L.salt);
    if (L.mode === 'pin') return (await hashPin(code, salt)) === L.hash;
    try {
      const k = await deriveKey(code, salt, L.iter || ITER);
      const txt = td.decode(await dec(k, unb64(L.viv), unb64(L.vct)));
      if (txt !== 'fernweh-ok') return false;
      key = k; return true;
    } catch { return false; }
  }
  function lock() { if (lockInfo().mode === 'crypt') key = null; }

  /* Schutzart wechseln; alle Daten werden dabei (ent-)schlüsselt neu geschrieben */
  async function setProtection(mode, code) {
    const data = {};
    for (const s of STORES) data[s] = await all(s);       // mit aktuellem Schlüssel lesen
    const salt = crypto.getRandomValues(new Uint8Array(16));
    if (mode === 'none') { key = null; setLockInfo({ mode: 'none' }); }
    else if (mode === 'pin') { key = null; setLockInfo({ mode: 'pin', salt: b64(salt), hash: await hashPin(code, salt) }); }
    else {
      const k = await deriveKey(code, salt);
      const { iv, ct } = await enc(k, te.encode('fernweh-ok'));
      key = k;
      setLockInfo({ mode: 'crypt', salt: b64(salt), iter: ITER, viv: b64(iv), vct: b64(ct) });
    }
    for (const s of STORES) { await clear(s); for (const r of data[s]) await put(s, r); }
  }

  /* ---------- Austauschdateien (optional mit Passwort) ---------- */
  async function sealFile(obj, pass) {
    const json = te.encode(JSON.stringify(obj));
    if (!pass) return json;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const k = await deriveKey(pass, salt, 150000);
    const { iv, ct } = await enc(k, json);
    return te.encode(JSON.stringify({ app: 'fernweh', enc: 1, salt: b64(salt), iv: b64(iv), data: b64(ct) }));
  }
  async function openFile(text, pass) {
    const o = JSON.parse(text);
    if (!o.enc) return o;
    if (!pass) { const e = new Error('passwort'); e.code = 'PASS'; throw e; }
    try {
      const k = await deriveKey(pass, unb64(o.salt), 150000);
      return JSON.parse(td.decode(await dec(k, unb64(o.iv), unb64(o.data))));
    } catch { const e = new Error('falsch'); e.code = 'WRONG'; throw e; }
  }
  const isEncryptedFile = (text) => { try { return !!JSON.parse(text).enc; } catch { return false; } };

  return { open, put, get, all, del, clear, unlock, lock, lockInfo, setProtection, sealFile, openFile, isEncryptedFile, b64, unb64, locked: () => lockInfo().mode === 'crypt' && !key };
})();
