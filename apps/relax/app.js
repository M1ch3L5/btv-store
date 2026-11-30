'use strict';

/* =========================================================
   Relax – Naturklänge & Entspannungsmusik mit Timer
   Quellen:
   1. im Browser erzeugte Klänge (synth.js)
   2. frei lizenzierte Aufnahmen (sounds/catalog.js, per Skript geladen)
   3. eigene Dateien vom Gerät (IndexedDB, bleiben lokal)
   ========================================================= */

const SYN = self.SYNTHS;
const LOCAL_CATALOG = self.SOUND_CATALOG || [];
let REMOTE_SOUNDS = (() => { try { return JSON.parse(localStorage.getItem('relax.net')) || {}; } catch { return {}; } })();
// Mitgelieferte Aufnahmen haben Vorrang, sonst die im Browser auf Wikimedia Commons gefundenen
const catalog = () => [...LOCAL_CATALOG, ...Object.values(REMOTE_SOUNDS).filter((r) => r.url && !LOCAL_CATALOG.some((l) => l.id === r.id))];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FADE_SECS = 30;

const PRESETS = [
  { name: 'Regennacht', icon: '🌧️', mix: { 'syn:regen': 0.8, 'syn:feuer': 0.45, 'syn:rauschen': 0.2 } },
  { name: 'Am Meer', icon: '🏖️', mix: { 'syn:meer': 0.85, 'syn:wind': 0.25, 'syn:voegel': 0.15 } },
  { name: 'Waldbach', icon: '🌲', mix: { 'syn:bach': 0.6, 'syn:voegel': 0.55, 'syn:wind': 0.2 } },
  { name: 'Gewitter', icon: '⛈️', mix: { 'syn:gewitter': 0.85, 'syn:regen': 0.4 } },
  { name: 'Sommernacht', icon: '🌙', mix: { 'syn:grillen': 0.6, 'syn:wind': 0.2, 'syn:feuer': 0.25 } },
  { name: 'Meditation', icon: '🧘', mix: { 'syn:klangschale': 0.7, 'syn:ambient': 0.5 } },
  { name: 'Einschlafen', icon: '😴', mix: { 'syn:rauschen': 0.6, 'syn:regen': 0.3 } }
];

/* ---------------- Zustand ---------------- */
function loadPrefs() {
  try { return JSON.parse(localStorage.getItem('relax.prefs')) || {}; } catch { return {}; }
}
const prefs = Object.assign({ mix: [], vol: {}, master: 0.8, timerMin: 30, gong: true }, loadPrefs());
function savePrefs() { try { localStorage.setItem('relax.prefs', JSON.stringify(prefs)); } catch { /* egal */ } }

let ownFiles = [];              // { id, name, url }
let ctx = null, master = null;
const active = new Map();       // id → { gain, stop }
let playing = false;
let timer = { remaining: 0, endAt: 0, fading: false, tick: null };

/* ---------------- Klangquellen ---------------- */
function channels() {
  const list = [];
  Object.entries(SYN).forEach(([id, s]) => list.push({ id: 'syn:' + id, name: s.name, icon: s.icon, group: s.group, kind: 'synth' }));
  catalog().forEach((c) => list.push({ id: 'net:' + c.id, name: c.name, icon: c.icon || '🎧', group: c.group, kind: 'file', url: c.url || 'sounds/' + c.file, remote: !!c.url, credit: c }));
  ownFiles.forEach((f) => list.push({ id: 'own:' + f.id, name: f.name, icon: '🎵', group: 'eigene', kind: 'file', url: f.url }));
  return list;
}
const channelById = (id) => channels().find((c) => c.id === id);

/* ---------------- Audio-Engine ---------------- */
function ensureCtx() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = prefs.master;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
}

function startChannel(id) {
  if (active.has(id)) return;
  const ch = channelById(id);
  if (!ch) return;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  gain.gain.setTargetAtTime(prefs.vol[id] ?? 0.7, ctx.currentTime, 0.6);  // sanft einblenden
  let stop;
  if (ch.kind === 'synth') {
    stop = SYN[id.slice(4)].start(ctx, gain);
  } else {
    const el = new Audio();
    if (ch.remote) el.crossOrigin = 'anonymous'; // nötig, damit Wikimedia-Audio durch die Web-Audio-Kette läuft
    el.src = ch.url;
    el.loop = true;
    el.preload = 'auto';
    const src = ctx.createMediaElementSource(el);
    src.connect(gain);
    el.play().catch(() => toast(ch.remote && !navigator.onLine ? 'Diese Aufnahme braucht eine Internetverbindung' : 'Datei konnte nicht abgespielt werden'));
    stop = () => { el.pause(); el.removeAttribute('src'); el.load(); src.disconnect(); };
    active.set(id, { gain, stop, el });
    return;
  }
  active.set(id, { gain, stop });
}

function stopChannel(id, fade = 0.4) {
  const a = active.get(id);
  if (!a) return;
  active.delete(id);
  a.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
  setTimeout(() => { try { a.stop(); } catch { /* egal */ } a.gain.disconnect(); }, fade * 1000 + 200);
}

async function play() {
  if (!prefs.mix.length) { toast('Wähle zuerst einen Klang aus'); return; }
  ensureCtx();
  await ctx.resume();
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(prefs.master, ctx.currentTime);
  prefs.mix.forEach(startChannel);
  active.forEach((a) => a.el && a.el.play().catch(() => {}));
  playing = true;
  if (prefs.timerMin && !timer.remaining) timer.remaining = prefs.timerMin * 60000;
  timer.endAt = Date.now() + timer.remaining;
  startTick();
  updateMediaSession();
  render();
}

function pause() {
  if (!ctx) return;
  playing = false;
  active.forEach((a) => a.el && a.el.pause());
  ctx.suspend();
  if (prefs.timerMin) timer.remaining = Math.max(0, timer.endAt - Date.now());
  clearInterval(timer.tick);
  render();
}

function stopAll(keepAudioOn = false) {
  [...active.keys()].forEach((id) => stopChannel(id, 0.1));
  playing = false;
  clearInterval(timer.tick);
  timer = { remaining: 0, endAt: 0, fading: false, tick: null };
  if (!keepAudioOn) setTimeout(() => { if (!playing && ctx) ctx.suspend(); }, 400);
  render();
}

/* ---------------- Timer ---------------- */
function startTick() {
  clearInterval(timer.tick);
  timer.fading = false;
  timer.tick = setInterval(tick, 250);
  tick();
}
function tick() {
  if (!prefs.timerMin || !playing) { renderTimer(); return; }
  const left = timer.endAt - Date.now();
  if (left <= FADE_SECS * 1000 && !timer.fading) {
    timer.fading = true;
    const secs = Math.max(0.5, left / 1000);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + secs);
  }
  if (left <= 0) {
    finishTimer();
    return;
  }
  renderTimer(left);
}
function finishTimer() {
  const gong = prefs.gong;
  stopAll(gong);
  if (gong) playGong();
  toast('Zeit ist um. Schön, dass du dir eine Pause gegönnt hast. 🌙', 6000);
}
function playGong() {
  ensureCtx();
  ctx.resume().then(() => {
    const t = ctx.currentTime + 0.1;
    const out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    [[1, 1, 4], [2.76, 0.4, 2.5], [5.4, 0.15, 1.5]].forEach(([r, a, d]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 196 * r;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(a * 0.15, t + 0.01);
      g.gain.setTargetAtTime(0.0001, t + 0.05, d / 3);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + d * 2);
    });
    setTimeout(() => { if (!playing) ctx.suspend(); }, 9000);
  });
}
function setTimer(min) {
  prefs.timerMin = min;
  savePrefs();
  timer.remaining = min * 60000;
  timer.endAt = Date.now() + timer.remaining;
  if (playing) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(prefs.master, ctx.currentTime);
    startTick();
  }
  render();
}
const fmt = (ms) => { const s = Math.ceil(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const ss = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`; };

/* ---------------- Auswahl ---------------- */
function toggle(id) {
  const i = prefs.mix.indexOf(id);
  if (i >= 0) {
    prefs.mix.splice(i, 1);
    if (playing) stopChannel(id);
    if (playing && !prefs.mix.length) stopAll();
  } else {
    prefs.mix.push(id);
    if (playing) startChannel(id);
    else { savePrefs(); play(); return; }
  }
  savePrefs();
  updateMediaSession();
  render();
}
function applyPreset(p) {
  const ids = Object.keys(p.mix);
  if (playing) prefs.mix.filter((id) => !ids.includes(id)).forEach((id) => stopChannel(id, 1.5));
  prefs.mix = ids;
  ids.forEach((id) => { prefs.vol[id] = p.mix[id]; const a = active.get(id); if (a) a.gain.gain.setTargetAtTime(p.mix[id], ctx.currentTime, 0.3); });
  savePrefs();
  if (playing) ids.forEach(startChannel); else play();
  updateMediaSession();
  render();
}
function setVolume(id, v) {
  prefs.vol[id] = v;
  const a = active.get(id);
  if (a) a.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  savePrefs();
}

/* ---------------- Darstellung ---------------- */
function tile(ch) {
  const on = prefs.mix.includes(ch.id);
  const vol = prefs.vol[ch.id] ?? 0.7;
  const label = ch.kind === 'synth' ? 'erzeugt' : ch.id.startsWith('own:') ? 'eigene Datei' : ch.remote ? 'Aufnahme · online' : 'Aufnahme';
  return `<div class="tile ${on ? 'on' : ''}" data-id="${esc(ch.id)}">
    <button class="tile-hit" data-action="toggle" aria-pressed="${on}" aria-label="${esc(ch.name)} ${on ? 'ausschalten' : 'einschalten'}">
      <span class="tile-icon">${ch.icon}</span>
      <span class="tile-name">${esc(ch.name)}</span>
      <span class="tile-kind">${label}</span>
    </button>
    ${on ? `<input class="tile-vol" type="range" min="0" max="1" step="0.01" value="${vol}" data-action="vol" aria-label="Lautstärke ${esc(ch.name)}">` : ''}
    ${ch.id.startsWith('own:') ? `<button class="tile-del" data-action="del-own" aria-label="${esc(ch.name)} entfernen">✕</button>` : ''}
  </div>`;
}

function render() {
  const all = channels();
  const natur = all.filter((c) => c.group === 'natur');
  const musik = all.filter((c) => c.group === 'musik');
  const eigene = all.filter((c) => c.group === 'eigene');
  const netCount = catalog().length;
  $('presets').innerHTML = PRESETS.map((p, i) => {
    const on = JSON.stringify(Object.keys(p.mix).sort()) === JSON.stringify([...prefs.mix].sort());
    return `<button class="preset ${on ? 'on' : ''}" data-preset="${i}"><span>${p.icon}</span>${esc(p.name)}</button>`;
  }).join('');
  $('gridNatur').innerHTML = natur.map(tile).join('');
  $('gridMusik').innerHTML = musik.map(tile).join('');
  $('gridEigene').innerHTML = eigene.map(tile).join('') +
    `<button class="tile add" id="addOwn"><span class="tile-icon">＋</span><span class="tile-name">Datei hinzufügen</span><span class="tile-kind">MP3, M4A, WAV …</span></button>`;
  $('netHint').hidden = netCount > 0;

  const names = prefs.mix.map((id) => channelById(id)?.name).filter(Boolean);
  $('nowPlaying').textContent = names.length ? names.join(' · ') : 'Tippe auf einen Klang';
  $('playBtn').textContent = playing ? '❚❚' : '▶';
  $('playBtn').setAttribute('aria-label', playing ? 'Pause' : 'Abspielen');
  $('masterVol').value = prefs.master;
  document.body.classList.toggle('playing', playing);
  renderTimer();
}
function renderTimer(left) {
  const btn = $('timerBtn');
  if (!prefs.timerMin) { btn.innerHTML = '⏱ <span>Kein Timer</span>'; return; }
  const ms = left ?? (playing ? timer.endAt - Date.now() : (timer.remaining || prefs.timerMin * 60000));
  btn.innerHTML = `⏱ <span>${fmt(Math.max(0, ms))}</span>`;
  btn.classList.toggle('fading', timer.fading);
}

/* ---------------- Ereignisse ---------------- */
document.querySelector('main').addEventListener('click', (e) => {
  const preset = e.target.closest('[data-preset]');
  if (preset) { applyPreset(PRESETS[+preset.dataset.preset]); return; }
  if (e.target.closest('#addOwn')) { $('fileInput').click(); return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const id = el.closest('.tile')?.dataset.id;
  if (el.dataset.action === 'toggle') toggle(id);
  if (el.dataset.action === 'del-own') deleteOwn(id.slice(4));
});
document.querySelector('main').addEventListener('input', (e) => {
  if (e.target.dataset.action === 'vol') setVolume(e.target.closest('.tile').dataset.id, +e.target.value);
});
$('playBtn').addEventListener('click', () => (playing ? pause() : play()));
$('masterVol').addEventListener('input', (e) => {
  prefs.master = +e.target.value;
  if (master && !timer.fading) master.gain.setTargetAtTime(prefs.master, ctx.currentTime, 0.05);
  savePrefs();
});

/* Timer-Dialog */
const timerDlg = $('timerDlg');
$('timerBtn').addEventListener('click', () => {
  timerDlg.querySelectorAll('[data-min]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.min === prefs.timerMin)));
  $('customMin').value = '';
  $('gongCheck').checked = prefs.gong;
  timerDlg.showModal();
});
timerDlg.addEventListener('click', (e) => {
  const b = e.target.closest('[data-min]');
  if (b) { setTimer(+b.dataset.min); timerDlg.close(); }
  if (e.target === timerDlg || e.target.closest('[data-close]')) timerDlg.close();
});
$('customForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const m = Math.round(+$('customMin').value);
  if (m >= 1 && m <= 600) { setTimer(m); timerDlg.close(); }
});
$('gongCheck').addEventListener('change', (e) => { prefs.gong = e.target.checked; savePrefs(); });

/* Info-Dialog */
$('infoBtn').addEventListener('click', () => {
  const cat = catalog();
  $('credits').innerHTML = cat.length
    ? cat.map((c) => `<li><b>${esc(c.name)}</b>: <a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(c.title || 'Quelle')}</a> von ${esc(c.author || 'unbekannt')}, ${c.licenseUrl ? `<a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener">${esc(c.license)}</a>` : esc(c.license)}</li>`).join('')
    : '<li>Noch keine Aufnahmen aus dem Internet vorhanden.</li>';
  $('infoDlg').showModal();
});
$('infoDlg').addEventListener('click', (e) => { if (e.target === $('infoDlg') || e.target.closest('[data-close]')) $('infoDlg').close(); });

/* Tastatur: Leertaste = Play/Pause */
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.target.closest('input, button, dialog')) { e.preventDefault(); $('playBtn').click(); }
});

/* ---------------- Eigene Dateien (IndexedDB) ---------------- */
function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('relax', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function dbDo(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction('files', mode);
    const r = fn(tx.objectStore('files'));
    tx.oncomplete = () => resolve(r && r.result);
    tx.onerror = () => reject(tx.error);
  });
}
async function loadOwn() {
  try {
    const rows = await dbDo('readonly', (s) => s.getAll());
    ownFiles.forEach((f) => URL.revokeObjectURL(f.url));
    ownFiles = (rows || []).map((r) => ({ id: r.id, name: r.name, url: URL.createObjectURL(r.blob) }));
  } catch { ownFiles = []; }
}
$('fileInput').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  for (const f of files) {
    if (!f.type.startsWith('audio/')) { toast(`${f.name} ist keine Audiodatei`); continue; }
    const name = f.name.replace(/\.[^.]+$/, '').slice(0, 40);
    try { await dbDo('readwrite', (s) => s.put({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, blob: f })); }
    catch { toast('Nicht genug Speicherplatz'); }
  }
  await loadOwn();
  render();
  if (files.length) toast('Hinzugefügt. Die Datei bleibt nur auf diesem Gerät.');
});
async function deleteOwn(id) {
  if (!confirm('Diese Datei aus der App entfernen?')) return;
  const full = 'own:' + id;
  if (prefs.mix.includes(full)) toggle(full);
  await dbDo('readwrite', (s) => s.delete(id));
  await loadOwn();
  render();
}

/* ---------------- Sperrbildschirm-Steuerung ---------------- */
function updateMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const names = prefs.mix.map((id) => channelById(id)?.name).filter(Boolean);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: names.join(' · ') || 'Relax', artist: 'Relax', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('play', play);
    navigator.mediaSession.setActionHandler('pause', pause);
  } catch { /* egal */ }
}

/* ---------------- Toast, Installation, Offline ---------------- */
let toastTimer;
function toast(text, ms = 3000) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; $('installBtn').hidden = false; });
$('installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('installBtn').hidden = true;
});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------------- Aufnahmen von Wikimedia Commons ----------------
   Fehlt eine Aufnahme in sounds/catalog.js, sucht die App sie im Browser auf
   Wikimedia Commons (nur CC0, gemeinfrei, CC BY, CC BY-SA) und spielt die
   MP3-Fassung direkt von dort ab. Das Ergebnis wird 30 Tage gemerkt. */
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const MIN_SECS = 45, MAX_SECS = 1200;
function licenseOk(name) {
  const n = (name || '').toLowerCase();
  if (!n || /\b(nc|nd)\b|-nc|-nd/.test(n)) return false;
  return n.startsWith('cc0') || n.includes('public domain') || n.startsWith('pd') || n.startsWith('cc by') || n.startsWith('cc-by');
}
const plainText = (s) => new DOMParser().parseFromString(s || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
async function commonsAudio(params) {
  const q = new URLSearchParams({
    origin: '*', action: 'query', format: 'json', prop: 'videoinfo',
    viprop: 'url|size|mime|extmetadata|derivatives', viextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist', ...params
  });
  const res = await fetch(COMMONS_API + '?' + q);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  return Object.values((data.query && data.query.pages) || {})
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((page) => {
      const vi = (page.videoinfo || [{}])[0];
      const m = vi.extmetadata || {};
      const mp3 = vi.mime === 'audio/mpeg' ? vi.url
        : ((vi.derivatives || []).find((d) => /mpeg/.test(d.type || '') || d.transcodekey === 'mp3') || {}).src;
      const lic = (m.LicenseShortName || {}).value || '';
      return {
        title: page.title, url: mp3, source: vi.descriptionurl, duration: +vi.duration || 0,
        license: lic, licenseUrl: (m.LicenseUrl || {}).value || '', author: plainText((m.Artist || {}).value), ok: licenseOk(lic)
      };
    });
}
/* Dateiname prüfen: Naturklänge dürfen keine Musik sein (z. B. ein Marsch namens „Brandung“)
   und müssen zum Klang passen (Liste „must“ in sound_search.json) */
const NOT_NATURE = /(march|marsch|milit|anthem|hymn|hymne|song|lied|band|orchest|music|musik|symphon|sinfon|polka|walzer|waltz|choir|chor\b)/i;
function titleOk(title, c) {
  const t = (title || '').toLowerCase();
  if (c.group === 'natur' && NOT_NATURE.test(t)) return false;
  return !c.must || c.must.some((w) => t.includes(w));
}
async function findRemoteSounds() {
  if (!navigator.onLine) return;
  let cfg;
  try { cfg = await fetch('tools/sound_search.json').then((r) => r.json()); } catch { return; }
  const now = Date.now();
  for (const [id, c] of Object.entries(cfg)) {
    if (id.startsWith('_') || LOCAL_CATALOG.some((l) => l.id === id)) continue;
    const known = REMOTE_SOUNDS[id];
    if (known && known.checked > now - 30 * 864e5 && (known.rev || 1) === (c.rev || 1)) continue;
    const taken = new Set(Object.values(REMOTE_SOUNDS).filter((r) => r.id !== id).map((r) => r.title));
    let hit = null;
    try {
      if (c.file) hit = (await commonsAudio({ titles: c.file })).find((x) => x.ok && x.url);
      for (const term of c.terms) {
        if (hit) break;
        const list = await commonsAudio({ generator: 'search', gsrsearch: term + ' filetype:audio', gsrnamespace: 6, gsrlimit: 25 });
        hit = list.find((x) => x.ok && x.url && x.duration >= MIN_SECS && x.duration <= MAX_SECS && !taken.has(x.title) && titleOk(x.title, c));
      }
    } catch { return; } // Wikimedia nicht erreichbar: beim nächsten Öffnen erneut versuchen
    REMOTE_SOUNDS[id] = hit
      ? { id, name: c.name, icon: c.icon, group: c.group, url: hit.url, title: hit.title.replace(/^File:/, ''), author: hit.author,
          license: hit.license, licenseUrl: hit.licenseUrl, source: hit.source, duration: Math.round(hit.duration), checked: now }
      : { id, checked: now };
    REMOTE_SOUNDS[id].rev = c.rev || 1;
    try { localStorage.setItem('relax.net', JSON.stringify(REMOTE_SOUNDS)); } catch { /* egal */ }
    render();
  }
}

/* Gespeicherte Auswahl bereinigen (gelöschte Quellen) und starten */
loadOwn().then(() => {
  prefs.mix = prefs.mix.filter((id) => channelById(id));
  render();
  findRemoteSounds();
});
