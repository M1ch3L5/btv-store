'use strict';

/* =========================================================
   Blitzer-Warner
   – feste Blitzer aus OpenStreetMap (data.js, gespeichert in IndexedDB)
   – Warnung per GPS mit Ton, Sprache und Vibration (nur für Beifahrer)
   – Karte mit allen Blitzern
   – Aktualisierung beim Öffnen, beim Online-Gehen / WLAN-Wechsel und im Hintergrund
   ========================================================= */

const $ = (id) => document.getElementById(id);
let cams = [];          // [id, lat, lon, tempo, richtung]
let grid = new Map();   // Rasterindex für schnelle Umkreissuche
let meta = {};
let prefs = {};

/* ---------------- Geometrie ---------------- */
const R = 6371000;
const rad = (d) => d * Math.PI / 180;
function dist(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function bearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
const angleDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
function destination(lat, lon, brg, meters) {
  const d = meters / R, b = rad(brg), p1 = rad(lat), l1 = rad(lon);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [p2 * 180 / Math.PI, l2 * 180 / Math.PI];
}

/* Raster mit Zellen von 0,05° (etwa 5 km) */
const cellKey = (lat, lon) => `${Math.floor(lat * 20)}:${Math.floor(lon * 20)}`;
function buildGrid() {
  grid = new Map();
  for (const c of cams) {
    const k = cellKey(c[1], c[2]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(c);
  }
}
function nearby(lat, lon) {
  const out = [];
  const y = Math.floor(lat * 20), x = Math.floor(lon * 20);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const list = grid.get(`${y + dy}:${x + dx}`);
    if (list) out.push(...list);
  }
  return out;
}

/* ---------------- Daten laden & aktualisieren ---------------- */
async function loadLocal() {
  cams = (await BLITZ.get('cams')) || [];
  meta = (await BLITZ.get('meta')) || {};
  buildGrid();
  renderData();
  if (map) drawCams();
}

const fmtTime = (t) => new Date(t).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 36) return `vor ${h} Std.`;
  return `vor ${Math.round(h / 24)} Tagen`;
}
function renderData() {
  $('dataBadge').textContent = cams.length ? `${cams.length.toLocaleString('de-DE')} Blitzer · ${ago(meta.updated)}` : 'keine Daten';
  $('dataInfo').innerHTML = cams.length
    ? `<b>${cams.length.toLocaleString('de-DE')}</b> feste Blitzer in Deutschland gespeichert.<br>Stand: ${fmtTime(meta.updated)} (${ago(meta.updated)})`
    : 'Noch keine Daten auf dem Gerät. Mit Internetverbindung werden sie automatisch geladen (einige Sekunden, etwa 1 MB).';
  const parts = [];
  if (meta.updated && !meta.first) {
    if (meta.added) parts.push(`${meta.added} neu`);
    if (meta.removed) parts.push(`${meta.removed} entfernt`);
    if (meta.changed) parts.push(`${meta.changed} korrigiert`);
    $('dataDiff').textContent = 'Letzte Aktualisierung: ' + (parts.length ? parts.join(', ') : 'keine Änderungen');
  } else $('dataDiff').textContent = '';
}

let updating = false;
async function runUpdate(reason, minAge = 0) {
  if (updating) return;
  updating = true;
  const btn = $('updateBtn');
  if (reason === 'manual') { btn.disabled = true; btn.textContent = 'Wird geladen …'; }
  else if (!cams.length) $('dataBadge').textContent = 'lade Blitzer …';
  try {
    const r = await BLITZ.update({ reason, minAge });
    if (r.ok) {
      await loadLocal();
      if (reason === 'manual' || r.meta.first) toast(`${r.meta.count.toLocaleString('de-DE')} Blitzer geladen`);
      else if (r.meta.added || r.meta.removed || r.meta.changed) toast('Blitzerdaten aktualisiert');
    } else if (reason === 'manual' && r.skipped === 'offline') toast('Keine Internetverbindung');
  } catch {
    if (reason === 'manual' || !cams.length) toast('Aktualisierung fehlgeschlagen. Später erneut versuchen.');
    registerSync(); // automatisch erneut versuchen, sobald wieder online
  } finally {
    updating = false;
    btn.disabled = false; btn.textContent = '⟳ Jetzt aktualisieren';
    renderData();
  }
}

/* Auslöser für automatische Aktualisierungen */
const HOUR = 36e5;
window.addEventListener('online', () => runUpdate('online', 6 * HOUR));
if (navigator.connection && 'onchange' in navigator.connection) {
  navigator.connection.addEventListener('change', () => { if (BLITZ.onWifi()) runUpdate('wifi', 6 * HOUR); });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') runUpdate('open', 24 * HOUR);
  else registerSync();
});
navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'updated' && e.data.result && e.data.result.ok) loadLocal();
});

/* Hintergrund: einmalig sobald online (Background Sync) und regelmäßig (Periodic Background Sync) */
async function registerSync() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (reg.sync) await reg.sync.register('blitzer-update');
  } catch { /* nicht unterstützt */ }
}
async function registerPeriodic() {
  let text = 'Hintergrund-Aktualisierung: wird von diesem Browser nicht unterstützt. Die Daten werden beim Öffnen aktualisiert.';
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) {
      const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
      if (status.state === 'granted') {
        await reg.periodicSync.register('blitzer-update', { minInterval: 12 * HOUR });
        text = 'Hintergrund-Aktualisierung: aktiv. Der Browser lädt neue Daten gelegentlich automatisch, bevorzugt im WLAN.';
      } else {
        text = 'Hintergrund-Aktualisierung: möglich, sobald die App installiert ist (zum Startbildschirm hinzufügen).';
      }
    }
  } catch { /* nicht unterstützt */ }
  $('bgInfo').textContent = text;
}

/* ---------------- Einstellungen ---------------- */
async function loadPrefs() {
  prefs = await BLITZ.settings();
  $('setSound').checked = prefs.sound;
  $('setVoice').checked = prefs.voice;
  $('setVibrate').checked = prefs.vibrate;
  $('setDistance').value = prefs.distance;
  $('setWifi').checked = prefs.wifiOnly;
  $('setRoad').checked = prefs.roadLimit;
  $('setOver').checked = prefs.overWarn;
}
['setSound', 'setVoice', 'setVibrate', 'setDistance', 'setWifi', 'setRoad', 'setOver'].forEach((id) => $(id).addEventListener('change', () => {
  prefs = { sound: $('setSound').checked, voice: $('setVoice').checked, vibrate: $('setVibrate').checked,
    distance: $('setDistance').value, wifiOnly: $('setWifi').checked, roadLimit: $('setRoad').checked, overWarn: $('setOver').checked };
  BLITZ.saveSettings(prefs);
}));
$('updateBtn').addEventListener('click', () => runUpdate('manual'));

/* ---------------- Ton & Sprache ---------------- */
let actx;
function beep(freq = 880, dur = 0.18, times = 1) {
  if (!prefs.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    actx.resume();
    for (let i = 0; i < times; i++) {
      const t = actx.currentTime + i * (dur + 0.08);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
  } catch { /* egal */ }
}
function say(text) {
  if (!prefs.voice || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function vibrate(p) { if (prefs.vibrate && navigator.vibrate) navigator.vibrate(p); }

/* ---------------- Warner ---------------- */
let watchId = null, demoTimer = null, wakeLock = null;
let last = null;               // letzte Position {lat, lon, t}
let heading = null;
const warned = new Map();      // id → { stage, t }

function warnDistance(kmh) {
  if (prefs.distance !== 'auto') return +prefs.distance;
  return Math.max(300, Math.min(1000, Math.round(kmh * 10 / 50) * 50)); // 50 km/h → 500 m, 100 km/h → 1000 m
}

function onPosition(lat, lon, speedMs, gpsHeading, accuracy) {
  const now = Date.now();
  // Tempo: vom GPS, sonst aus der Bewegung berechnet
  let kmh = Number.isFinite(speedMs) && speedMs !== null ? speedMs * 3.6 : null;
  if (last) {
    const d = dist(last.lat, last.lon, lat, lon);
    const dt = (now - last.t) / 1000;
    if (kmh === null && dt > 0) kmh = d / dt * 3.6;
    if (d > 12) { heading = bearing(last.lat, last.lon, lat, lon); last = { lat, lon, t: now }; }
  } else last = { lat, lon, t: now };
  if (Number.isFinite(gpsHeading) && gpsHeading !== null && (kmh || 0) > 5) heading = gpsHeading;
  kmh = Math.max(0, Math.round(kmh || 0));
  if (typeof roadTick === 'function') roadTick(lat, lon, kmh);

  $('spd').textContent = kmh;
  $('gpsAcc').textContent = accuracy ? `GPS ± ${Math.round(accuracy)} m` : 'GPS';

  // Blitzer vor uns suchen
  const range = warnDistance(kmh);
  let best = null;
  let near = 0;
  for (const c of nearby(lat, lon)) {
    const d = dist(lat, lon, c[1], c[2]);
    if (d < 2000) near++;
    if (d > range) continue;
    const ahead = heading === null ? d < 150 : angleDiff(bearing(lat, lon, c[1], c[2]), heading) <= 35;
    if (!ahead && d > 40) continue;
    if (!best || d < best.d) best = { c, d };
  }
  $('nearInfo').textContent = cams.length ? `${near} Blitzer im Umkreis von 2 km` : 'keine Blitzerdaten';

  // Alte Warnungen vergessen (nach 10 Minuten)
  for (const [id, w] of warned) if (now - w.t > 10 * 60000) warned.delete(id);

  const radar = $('radar');
  const limit = best ? best.c[3] : 0;
  $('spd').parentNode.classList.toggle('over', !!(best && limit && kmh > limit));
  if (!best) {
    radar.className = 'radar clear';
    $('rState').textContent = 'Freie Fahrt';
    $('rDist').textContent = '✓';
    $('rSign').hidden = true;
    $('rSub').textContent = `Kein fester Blitzer in den nächsten ${range} m in Fahrtrichtung.`;
    return;
  }
  const d = Math.round(best.d / 10) * 10;
  radar.className = 'radar alert' + (best.d < 150 ? ' near' : '');
  $('rState').textContent = 'Blitzer voraus';
  $('rDist').textContent = d < 1000 ? `${d} m` : `${(d / 1000).toFixed(1)} km`;
  $('rSign').hidden = false;
  $('rSign').classList.toggle('unknown', !limit);
  $('rLimit').textContent = limit || '?';
  $('rSub').textContent = limit
    ? (kmh > limit ? `Zu schnell: ${kmh} statt ${limit} km/h` : `Erlaubt: ${limit} km/h`)
    : 'Tempolimit an dieser Anlage unbekannt';

  const w = warned.get(best.c[0]) || { stage: 0 };
  if (w.stage < 1) {
    beep(880, 0.18, 3); vibrate([200, 100, 200]);
    say(`Achtung, Blitzer in ${d} Metern${limit ? `. Erlaubt sind ${limit}` : ''}.`);
    warned.set(best.c[0], { stage: 1, t: now });
  } else if (w.stage < 2 && best.d < 150) {
    beep(1200, 0.12, 2); vibrate(300);
    warned.set(best.c[0], { stage: 2, t: now });
  }
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* nicht unterstützt */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (watchId !== null || demoTimer)) keepAwake(); });

function setRunning(on) {
  const b = $('startBtn');
  b.textContent = on ? '■ Warnung beenden' : '▶ Warnung starten';
  b.className = 'btn btn-block ' + (on ? 'btn-stop' : 'btn-go');
  if (!on) {
    $('radar').className = 'radar idle';
    $('rState').textContent = 'Bereit';
    $('rDist').textContent = '–';
    $('rSign').hidden = true;
    $('rSub').textContent = 'Starte die Warnung, um feste Blitzer auf deinem Weg angesagt zu bekommen.';
    $('spd').textContent = '–';
    $('gpsAcc').textContent = 'GPS aus';
    $('nearInfo').textContent = '';
    $('roadSign').hidden = true; $('roadName').textContent = ''; $('spd').parentNode.classList.remove('over-road');
  }
}

function start() {
  if (!cams.length) { toast('Noch keine Blitzerdaten. Bitte zuerst mit Internet aktualisieren.'); return; }
  if (!('geolocation' in navigator)) { toast('Standort wird von diesem Gerät nicht unterstützt'); return; }
  last = null; heading = null; warned.clear();
  beep(660, 0.08); // Audio freischalten (iOS braucht dafür eine Nutzeraktion)
  $('rState').textContent = 'Suche GPS …';
  watchId = navigator.geolocation.watchPosition(
    (p) => onPosition(p.coords.latitude, p.coords.longitude, p.coords.speed, p.coords.heading, p.coords.accuracy),
    (err) => { toast(err.code === 1 ? 'Standortzugriff wurde nicht erlaubt' : 'Kein GPS-Signal'); },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
  );
  keepAwake();
  setRunning(true);
}
function stop() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  setRunning(false);
}

$('startBtn').addEventListener('click', () => {
  if (watchId !== null || demoTimer) { stop(); return; }
  const dlg = $('passengerDlg');
  $('passengerCheck').checked = false;
  dlg.returnValue = '';
  dlg.showModal();
});
$('passengerDlg').addEventListener('close', () => { if ($('passengerDlg').returnValue === 'ok') start(); });

/* Testfahrt: mit 50 km/h auf einen Blitzer zu (ab 700 m davor, etwa 1 Minute) */
$('demoBtn').addEventListener('click', () => {
  if (!cams.length) { toast('Noch keine Blitzerdaten vorhanden'); return; }
  stop();
  const c = cams.find((x) => x[3] === 50) || cams[0];
  const dir = 90; // wir fahren nach Osten auf den Blitzer zu
  let pos = destination(c[1], c[2], dir + 180, 700);
  const ms = 50 / 3.6, step = 0.5; // alle 0,5 s
  last = null; heading = null; warned.clear();
  beep(660, 0.08);
  location.hash = '#/';
  setRunning(true);
  let travelled = 0;
  demoTimer = setInterval(() => {
    pos = destination(pos[0], pos[1], dir, ms * step);
    travelled += ms * step;
    onPosition(pos[0], pos[1], ms, dir, 5);
    if (travelled > 850) { stop(); toast('Testfahrt beendet'); }
  }, step * 1000);
  keepAwake();
  toast('Testfahrt läuft …');
});

/* ---------------- Karte ---------------- */
let map = null, camLayer = null, meMarker = null;
function initMap() {
  if (map) { map.invalidateSize(); return; }
  map = L.map('map', { preferCanvas: true, zoomControl: true }).setView([51.16, 10.45], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende'
  }).addTo(map);
  camLayer = L.layerGroup().addTo(map);
  drawCams();
}
function drawCams() {
  if (!camLayer) return;
  camLayer.clearLayers();
  const renderer = L.canvas({ padding: 0.3 });
  for (const c of cams) {
    L.circleMarker([c[1], c[2]], { renderer, radius: 6, color: '#fff', weight: 1.5, fillColor: '#e63946', fillOpacity: 1 })
      .bindPopup(() => `<b>Fester Blitzer</b><br>${c[3] ? `Tempo ${c[3]} km/h` : 'Tempolimit unbekannt'}`
        + `${c[4] >= 0 ? `<br>Richtung ${Math.round(c[4])}°` : ''}`
        + `<br><a href="https://www.openstreetmap.org/node/${c[0]}" target="_blank" rel="noopener">In OpenStreetMap ansehen oder korrigieren</a>`)
      .addTo(camLayer);
  }
}
$('locateBtn').addEventListener('click', () => {
  navigator.geolocation.getCurrentPosition((p) => {
    const ll = [p.coords.latitude, p.coords.longitude];
    if (meMarker) meMarker.setLatLng(ll);
    else meMarker = L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#2f80ed', fillOpacity: 1 }).addTo(map);
    map.setView(ll, 13);
  }, () => toast('Standort nicht verfügbar'), { enableHighAccuracy: true, timeout: 15000 });
});

/* ---------------- Navigation ---------------- */
function route() {
  const page = location.hash.replace(/^#\/?/, '');
  const tab = ['karte', 'daten', 'route'].includes(page) ? page : '';
  $('v-warner').hidden = tab !== '';
  $('v-karte').hidden = tab !== 'karte';
  $('v-daten').hidden = tab !== 'daten';
  $('v-route').hidden = tab !== 'route';
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  if (tab === 'karte') initMap();
  if (tab === 'route' && typeof initRouteMap === 'function') initRouteMap();
}
window.addEventListener('hashchange', route);

let toastTimer;
function toast(text, ms = 2800) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Start ---------------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(registerPeriodic).catch(() => {});
}
$('bgInfo').textContent = 'Hintergrund-Aktualisierung: nicht verfügbar. Die Daten werden beim Öffnen aktualisiert.';
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}

route();
(async () => {
  await loadPrefs();
  await loadLocal();
  runUpdate('open', cams.length ? 24 * HOUR : 0);
})();
