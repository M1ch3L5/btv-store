'use strict';

/* =========================================================
   Schmöker – ISBN-Barcode scannen
   – Browser mit eingebauter Erkennung (BarcodeDetector, z. B. Chrome auf Android) nutzen diese
   – sonst (iPhone/Safari) die freie Bibliothek ZXing (vendor/zxing.min.js, Apache-2.0),
     die erst beim ersten Scannen geladen wird
   – Alternative: Foto vom Barcode auswerten
   ========================================================= */
const Scanner = (() => {
  let stream = null, timer = null, reader = null, active = false, lastCode = '', lastAt = 0;
  const loadZxing = () => new Promise((res, rej) => {
    if (window.ZXing) return res();
    const s = document.createElement('script');
    s.src = 'vendor/zxing.min.js'; s.onload = () => res(); s.onerror = () => rej(new Error('ZXing nicht geladen'));
    document.head.appendChild(s);
  });
  const hints = () => {
    const h = new Map();
    h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A]);
    h.set(ZXing.DecodeHintType.TRY_HARDER, true);
    return h;
  };
  async function nativeDetector() {
    if (!('BarcodeDetector' in window)) return null;
    try {
      const f = await BarcodeDetector.getSupportedFormats();
      return f.includes('ean_13') ? new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }) : null;
    } catch { return null; }
  }
  /* Gleichen Code nicht mehrfach hintereinander melden */
  const emit = (code, cb) => {
    const now = Date.now();
    if (code === lastCode && now - lastAt < 2500) return;
    lastCode = code; lastAt = now;
    cb(code);
  };
  async function start(video, onCode) {
    stop();
    active = true;
    const constraints = { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false };
    const det = await nativeDetector();
    if (det) {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      await video.play().catch(() => {});
      const loop = async () => {
        if (!active) return;
        try { const r = await det.detect(video); if (r && r[0]) emit(r[0].rawValue, onCode); } catch { /* nächster Versuch */ }
        timer = setTimeout(loop, 220);
      };
      loop();
      return 'native';
    }
    await loadZxing();
    reader = new ZXing.BrowserMultiFormatReader(hints(), 250);
    await reader.decodeFromConstraints(constraints, video, (res) => { if (res && active) emit(res.getText(), onCode); });
    stream = video.srcObject;
    return 'zxing';
  }
  function stop() {
    active = false;
    clearTimeout(timer);
    if (reader) { try { reader.reset(); } catch { /* egal */ } reader = null; }
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  }
  /* Barcode aus einem Foto lesen */
  async function fromImage(file) {
    const det = await nativeDetector();
    const bmp = await createImageBitmap(file);
    if (det) { const r = await det.detect(bmp).catch(() => []); if (r[0]) return r[0].rawValue; }
    await loadZxing();
    const c = document.createElement('canvas');
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.92);
    const r = new ZXing.BrowserMultiFormatReader(hints());
    try { return (await r.decodeFromImageUrl(url)).getText(); } catch { return null; } finally { try { r.reset(); } catch { /* egal */ } }
  }
  return { start, stop, fromImage, get active() { return active; } };
})();
