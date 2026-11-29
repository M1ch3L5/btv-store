/* =========================================================
   EXIF lesen (JPEG): Aufnahmedatum und GPS-Koordinaten
   – liest nur die ersten 256 KB der Datei
   – Rückgabe: { taken: 'YYYY-MM-DDTHH:MM:SS' | null, lat, lon | null }
   ========================================================= */
self.EXIF = (() => {
  async function read(file) {
    const out = { taken: null, lat: null, lon: null };
    try {
      const buf = await file.slice(0, 262144).arrayBuffer();
      const v = new DataView(buf);
      if (v.getUint16(0) !== 0xFFD8) return out;            // kein JPEG
      let off = 2;
      while (off + 4 < v.byteLength) {
        const marker = v.getUint16(off);
        const len = v.getUint16(off + 2);
        if (marker === 0xFFE1 && v.getUint32(off + 4) === 0x45786966) { parseTiff(v, off + 10, out); break; } // „Exif“
        if ((marker & 0xFF00) !== 0xFF00 || marker === 0xFFDA) break;
        off += 2 + len;
      }
    } catch { /* ohne Metadaten weiter */ }
    return out;
  }
  function parseTiff(v, start, out) {
    const le = v.getUint16(start) === 0x4949;
    const u16 = (o) => v.getUint16(start + o, le);
    const u32 = (o) => v.getUint32(start + o, le);
    const ifd = (o) => {
      const n = u16(o), tags = {};
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12;
        tags[u16(e)] = { type: u16(e + 2), count: u32(e + 4), valOff: e + 8 };
      }
      return tags;
    };
    const str = (t) => {
      const o = t.count > 4 ? u32(t.valOff) : t.valOff;
      let s = '';
      for (let i = 0; i < t.count - 1; i++) s += String.fromCharCode(v.getUint8(start + o + i));
      return s;
    };
    const rationals = (t) => {
      const o = u32(t.valOff), r = [];
      for (let i = 0; i < t.count; i++) { const d = u32(o + i * 8 + 4); r.push(d ? u32(o + i * 8) / d : 0); }
      return r;
    };
    const ascii1 = (t) => String.fromCharCode(v.getUint8(start + t.valOff));
    const ifd0 = ifd(u32(4));
    let dt = ifd0[0x0132] ? str(ifd0[0x0132]) : null;
    if (ifd0[0x8769]) {
      const ex = ifd(u32(ifd0[0x8769].valOff));
      if (ex[0x9003]) dt = str(ex[0x9003]);
      else if (ex[0x9004]) dt = str(ex[0x9004]);
    }
    const m = dt && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(dt);
    if (m && m[1] !== '0000') out.taken = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
    if (ifd0[0x8825]) {
      const g = ifd(u32(ifd0[0x8825].valOff));
      if (g[2] && g[4]) {
        const toDeg = (a) => a[0] + a[1] / 60 + a[2] / 3600;
        let lat = toDeg(rationals(g[2])), lon = toDeg(rationals(g[4]));
        if (g[1] && ascii1(g[1]) === 'S') lat = -lat;
        if (g[3] && ascii1(g[3]) === 'W') lon = -lon;
        if (isFinite(lat) && isFinite(lon) && (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) { out.lat = +lat.toFixed(6); out.lon = +lon.toFixed(6); }
      }
    }
  }
  return { read };
})();
