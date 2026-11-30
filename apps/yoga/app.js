'use strict';

/* =========================================================
   Yoga am Morgen
   – jeden Tag eine neue Haltung des Tages
   – jede Woche ein neues Workout der Woche
   Alle Daten (Übungsprotokoll, Einstellungen) bleiben lokal.
   ========================================================= */

const { poses, workouts } = self.YOGA;
const CREDITS = self.CREDITS || {};
const POSE = Object.fromEntries(poses.map((p) => [p.id, p]));
const PREP_SECS = 6;                 // Vorbereitungszeit vor jeder Haltung/Seite
const $ = (id) => document.getElementById(id);
const view = $('view');

/* ---------------- Hilfsfunktionen ---------------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function store(key, fallback) {
  try { const v = localStorage.getItem('yoga.' + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
}
function persist(key, value) {
  try { localStorage.setItem('yoga.' + key, JSON.stringify(value)); } catch { /* egal */ }
}

/* Tageszählung nach lokalem Kalenderdatum (wechselt um Mitternacht) */
function dayNumber(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
/* Wochen beginnen am Montag (1.1.1970 war ein Donnerstag → +3) */
function weekNumber(d = new Date()) {
  return Math.floor((dayNumber(d) + 3) / 7);
}
function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
const poseOfDay = () => poses[dayNumber() % poses.length];
const workoutOfWeek = () => workouts[weekNumber() % workouts.length];

function workoutSeconds(w) {
  return w.steps.reduce((sum, [id, secs]) => {
    const n = POSE[id].sides ? 2 : 1;
    return sum + n * (secs + PREP_SECS);
  }, 0);
}
const minutes = (s) => Math.max(1, Math.round(s / 60));
const levelClass = (l) => ({ Einsteiger: 'lv1', Mittel: 'lv2', Fortgeschritten: 'lv3' }[l] || 'lv1');

/* ---------------- Fotos ----------------
   1. Fotos, die mit der App ausgeliefert werden (img/credits.js).
   2. Fehlt ein Foto, sucht die App es im Browser auf Wikimedia Commons
      (nur freie Lizenzen: CC0, gemeinfrei, CC BY, CC BY-SA) und merkt sich
      den Fund samt Bildnachweis. Der Service Worker speichert das Bild für offline. */
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const BAD_WORDS = /(drawing|illustration|diagram|icon|logo|svg|stamp|statue|sculpture|cartoon|clipart|poster|chart|sketch|relief|temple|painting|manuscript|book|page|cover|map)/i;
let REMOTE = store('photos', {});
let searchCfg = null;
let photoQueue = [];
let photoBusy = false;

function creditOf(id) {
  if (CREDITS[id]) return { ...CREDITS[id], url: 'img/' + CREDITS[id].file, local: true };
  const r = REMOTE[id];
  return r && r.url ? r : null;
}
function photoUrl(id) {
  const c = creditOf(id);
  if (!c) queueMicrotask(() => ensurePhoto(id));
  return c ? c.url : null;
}
function credit(id) {
  const c = creditOf(id);
  if (!c) return '';
  const lic = c.licenseUrl ? `<a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener">${esc(c.license)}</a>` : esc(c.license);
  return `Foto: <a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(c.author || 'Wikimedia Commons')}</a> · ${lic}`;
}
/* Bild mit Nachweis. Ohne Foto erscheint ein neutraler Platzhalter. */
/* ---------------- Darstellung: Foto oder animierte Figur ---------------- */
let display = store('display', 'foto');            // 'foto' | 'figur'
const FIGS = self.YOGA_FIG || {};
let figStops = [];
function stopFigs() { figStops.forEach((f) => f()); figStops = []; }
function figure(p, cls = '', still = false) { return still && FIGS[p.id] ? `<figure class="photo fig-mode ${cls}">${FIG.svg(FIGS[p.id].B)}</figure>` : `<figure class="photo fig-mode ${cls}" data-fig="${p.id}"></figure>`; }
/* Figuren in einem Bereich starten */
function hydrateFigs(root = document) {
  root.querySelectorAll('[data-fig]').forEach((el) => {
    const f = FIGS[el.dataset.fig];
    if (!f) { el.innerHTML = '<div class="ph"><span>🧘</span></div>'; return; }
    figStops.push(FIG.animate(el, f.A, f.B, { period: 5200 }));
  });
}
const toggleBtn = () => `<button class="btn btn-soft btn-sm" data-display="${display === 'figur' ? 'foto' : 'figur'}">${display === 'figur' ? '📷 Fotos zeigen' : '🧍‍♀️ Animierte Figur zeigen'}</button>`;
function photo(p, opts = {}) {
  if (display === 'figur') return figure(p, opts.cls || '', !!opts.still);
  const { cls = '', caption = true } = opts;
  const url = photoUrl(p.id);
  const data = `data-photo="${p.id}" data-opts='${esc(JSON.stringify(opts))}'`;
  const ph = `<div class="ph"><span>🧘</span><small>${navigator.onLine ? 'Foto wird gesucht …' : 'Foto folgt'}</small></div>`;
  if (!url) return `<figure class="photo missing ${cls}" ${data}>${ph}</figure>`;
  return `<figure class="photo ${cls}" ${data}>
    <img src="${esc(url)}"${url.startsWith('http') ? ' crossorigin="anonymous"' : ''} alt="${esc(p.name)} (${esc(p.sanskrit)})" loading="lazy"
         onerror="this.parentNode.classList.add('missing')">
    ${ph}
    ${caption ? `<figcaption>${credit(p.id)}</figcaption>` : ''}
  </figure>`;
}
function thumb(p) {
  if (display === 'figur' && FIGS[p.id]) return `<span class="thumb thumb-fig">${FIG.svg(FIGS[p.id].B)}</span>`;
  const url = photoUrl(p.id);
  return url
    ? `<img class="thumb" data-photo="${p.id}" data-kind="thumb" src="${esc(url)}"${url.startsWith('http') ? ' crossorigin="anonymous"' : ''} alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'thumb thumb-ph',textContent:'🧘'}))">`
    : `<span class="thumb thumb-ph" data-photo="${p.id}" data-kind="thumb">🧘</span>`;
}
function refreshPhotos(id) {
  if (display === 'figur') return;
  document.querySelectorAll(`[data-photo="${id}"]`).forEach((el) => {
    el.outerHTML = el.dataset.kind === 'thumb' ? thumb(POSE[id]) : photo(POSE[id], JSON.parse(el.dataset.opts || '{}'));
  });
  const other = $('otherPhoto');
  if (other) other.hidden = !(REMOTE[id] && REMOTE[id].url && other.dataset.id === id);
}

function licenseOk(name) {
  const n = (name || '').toLowerCase();
  if (!n || /\b(nc|nd)\b|-nc|-nd/.test(n)) return false;
  return n.startsWith('cc0') || n.includes('public domain') || n.startsWith('pd') || n.startsWith('cc by') || n.startsWith('cc-by');
}
const plainText = (s) => new DOMParser().parseFromString(s || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

async function commons(params) {
  const q = new URLSearchParams({
    origin: '*', action: 'query', format: 'json', prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata', iiurlwidth: 960,
    iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist', ...params
  });
  const res = await fetch(COMMONS_API + '?' + q);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  return Object.values((data.query && data.query.pages) || {})
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((page) => {
      const ii = (page.imageinfo || [{}])[0];
      const m = ii.extmetadata || {};
      const lic = (m.LicenseShortName || {}).value || '';
      return {
        title: page.title, url: ii.thumburl || ii.url, source: ii.descriptionurl,
        license: lic, licenseUrl: (m.LicenseUrl || {}).value || '', author: plainText((m.Artist || {}).value),
        width: ii.width || 0, height: ii.height || 0, mime: ii.mime || '', ok: licenseOk(lic)
      };
    });
}

async function findPhoto(id) {
  searchCfg = searchCfg || await fetch('tools/image_search.json').then((r) => r.json());
  const cfg = searchCfg[id];
  if (!cfg) return null;
  // Kein Foto doppelt verwenden und abgelehnte Fotos überspringen
  const skip = new Set([
    ...((REMOTE[id] && REMOTE[id].skip) || []),
    ...Object.values(CREDITS).map((c) => c.title),
    ...Object.entries(REMOTE).filter(([k, v]) => k !== id && v.title).map(([, v]) => v.title)
  ]);
  if (cfg.file && !skip.has(cfg.file)) {
    const [c] = await commons({ titles: cfg.file });
    if (c && c.ok && c.url) return c;
  }
  for (const term of cfg.terms) {
    const list = await commons({ generator: 'search', gsrsearch: term + ' filetype:bitmap', gsrnamespace: 6, gsrlimit: 20 });
    const c = list.find((c) => c.ok && c.url && ['image/jpeg', 'image/png'].includes(c.mime)
      && c.width >= 700 && c.height >= 500 && !BAD_WORDS.test(c.title) && !skip.has(c.title));
    if (c) return c;
  }
  return null;
}

function ensurePhoto(id) {
  if (!navigator.onLine || creditOf(id) || photoQueue.includes(id)) return;
  const r = REMOTE[id];
  if (r && r.retryAt > Date.now()) return; // zuletzt nichts gefunden: erst morgen wieder suchen
  photoQueue.push(id);
  pumpPhotos();
}
async function pumpPhotos() {
  if (photoBusy) return;
  photoBusy = true;
  while (photoQueue.length) {
    const id = photoQueue.shift();
    try {
      const c = await findPhoto(id);
      const skip = REMOTE[id] && REMOTE[id].skip;
      REMOTE[id] = c
        ? { title: c.title, url: c.url, author: c.author, license: c.license, licenseUrl: c.licenseUrl, source: c.source, skip }
        : { retryAt: Date.now() + 864e5, skip };
      persist('photos', REMOTE);
      refreshPhotos(id);
    } catch {
      photoQueue = []; // offline oder Wikimedia nicht erreichbar: beim nächsten Öffnen erneut
    }
  }
  photoBusy = false;
}
/* „Anderes Foto“: das aktuelle überspringen und das nächste passende suchen */
function nextPhoto(id) {
  const r = REMOTE[id];
  if (!r || !r.url) return;
  REMOTE[id] = { skip: [...(r.skip || []), r.title] };
  persist('photos', REMOTE);
  refreshPhotos(id);
}

/* ---------------- Übungsprotokoll / Serie ---------------- */
function logPractice(min = 0, name = '') {
  const log = new Set(store('log', []));
  log.add(isoDay());
  persist('log', [...log].slice(-400));
  const ses = store('sessions', []);
  ses.push({ d: isoDay(), min: Math.round(min * 10) / 10, name });
  persist('sessions', ses.slice(-500));
}
function streak() {
  const log = new Set(store('log', []));
  const d = new Date();
  if (!log.has(isoDay(d))) d.setDate(d.getDate() - 1); // heute noch nicht geübt: Serie bis gestern zählen
  let n = 0;
  while (log.has(isoDay(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- Ansichten ---------------- */
function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Gute Nacht';
  if (h < 11) return 'Guten Morgen';
  if (h < 18) return 'Hallo';
  return 'Guten Abend';
}

function chips(p) {
  return `<span class="chip ${levelClass(p.level)}">${esc(p.level)}</span>` +
    p.focus.map((f) => `<span class="chip">${esc(f)}</span>`).join('');
}

function viewToday() {
  const p = poseOfDay();
  const w = workoutOfWeek();
  const s = streak();
  const doneToday = store('log', []).includes(isoDay());
  const dateStr = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  return `
    <section class="hello">
      <p class="eyebrow">${esc(dateStr)}</p>
      <h1>${greeting()}!</h1>
      <div class="stats">
        <div class="stat"><strong>${s}</strong><span>${s === 1 ? 'Tag' : 'Tage'} in Folge</span></div>
        <div class="stat"><strong>${doneToday ? '✓' : '–'}</strong><span>${doneToday ? 'Heute geübt' : 'Heute noch offen'}</span></div>
      </div>
    </section>

    <article class="card feature">
      <p class="eyebrow">Haltung des Tages</p>
      <a href="#/haltung/${p.id}" class="feature-photo">${photo(p, { cls: 'big' })}</a>
      <div class="feature-body">
        <h2>${esc(p.name)}</h2>
        <p class="sanskrit">${esc(p.sanskrit)}</p>
        <div class="chips">${chips(p)}</div>
        <p class="muted">${esc(p.steps[0])}</p>
        <div class="actions">
          <button class="btn btn-primary" data-practice="${p.id}">▶ Jetzt üben · ${p.hold}s${p.sides ? ' je Seite' : ''}</button>
          <a class="btn btn-soft" href="#/haltung/${p.id}">Anleitung</a>
        </div>
      </div>
    </article>

    <article class="card feature">
      <p class="eyebrow">Workout der Woche · KW ${isoWeek()}</p>
      <h2>${esc(w.name)}</h2>
      <p class="muted">${esc(w.description)}</p>
      <div class="chips"><span class="chip ${levelClass(w.level)}">${esc(w.level)}</span><span class="chip">⏱ ${minutes(workoutSeconds(w))} Min.</span><span class="chip">${w.steps.length} Haltungen</span></div>
      <div class="strip">${w.steps.map(([id]) => thumb(POSE[id])).join('')}</div>
      <div class="actions">
        <button class="btn btn-primary" data-workout="${w.id}">▶ Workout starten</button>
        <a class="btn btn-soft" href="#/workout/${w.id}">Ablauf ansehen</a>
      </div>
    </article>

    ${new Date().getHours() >= 17 ? `<article class="card feature evening"><p class="eyebrow">🌙 Abendroutine</p><h2>Zur Ruhe kommen</h2>
      <p class="muted">${esc(WORKOUT.abendruhe ? WORKOUT.abendruhe.description : 'Sanfte Haltungen für den Abend.')} Danach eine kurze 4-7-8-Atmung zum Einschlafen.</p>
      <div class="actions"><button class="btn btn-primary" data-workout="abendruhe">▶ Abend-Yoga · ${WORKOUT.abendruhe ? minutes(workoutSeconds(WORKOUT.abendruhe)) : 10} Min.</button><button class="btn btn-soft" data-breath="478" data-min="3">🌙 4-7-8-Atmung</button></div></article>`
    : `<article class="card feature"><p class="eyebrow">☀️ Guten Start</p><p class="muted">2 Minuten Wach-Atmung bringen Sauerstoff und Energie.</p><div class="actions"><button class="btn btn-soft" data-breath="wach" data-min="2">☀️ Wach-Atmung starten</button></div></article>`}
    ${programCard()}
    <p class="muted small center">Morgen wartet eine neue Haltung auf dich. Am Montag gibt es ein neues Workout.</p>`;
}

function viewWorkouts() {
  const current = workoutOfWeek().id;
  return `
    <h1>Workouts</h1>
    <p class="muted">Jede Woche ist ein anderes Workout an der Reihe. Du kannst aber jederzeit jedes üben.</p>
    <div class="list">
      ${workouts.map((w) => `
        <a class="card row" href="#/workout/${w.id}">
          ${thumb(POSE[w.steps[Math.floor(w.steps.length / 2)][0]])}
          <div class="row-body">
            <h3>${esc(w.name)} ${w.id === current ? '<span class="badge">Diese Woche</span>' : ''}</h3>
            <p class="muted small">${esc(w.level)} · ${minutes(workoutSeconds(w))} Min. · ${w.steps.length} Haltungen</p>
          </div>
          <span class="chev">›</span>
        </a>`).join('')}
    </div>`;
}

function viewWorkout(id) {
  const w = workouts.find((x) => x.id === id);
  if (!w) return viewNotFound();
  return `
    <a class="back" href="#/workouts">‹ Workouts</a>
    <h1>${esc(w.name)}</h1>
    <p class="muted">${esc(w.description)}</p>
    <div class="chips"><span class="chip ${levelClass(w.level)}">${esc(w.level)}</span><span class="chip">⏱ ${minutes(workoutSeconds(w))} Min.</span></div>
    <button class="btn btn-primary btn-block" data-workout="${w.id}">▶ Workout starten</button>
    <ol class="list steps-list">
      ${w.steps.map(([pid, secs], i) => {
        const p = POSE[pid];
        return `<li><a class="card row" href="#/haltung/${p.id}">
          <span class="num">${i + 1}</span>${thumb(p)}
          <div class="row-body"><h3>${esc(p.name)}</h3>
          <p class="muted small">${secs} Sek.${p.sides ? ' je Seite' : ''} · ${esc(p.sanskrit)}</p></div>
          <span class="chev">›</span></a></li>`;
      }).join('')}
    </ol>`;
}

let poseFilter = 'Alle';
function viewPoses() {
  const levels = ['Alle', 'Einsteiger', 'Mittel', 'Fortgeschritten'];
  const list = poses.filter((p) => poseFilter === 'Alle' || p.level === poseFilter)
    .slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return `
    <div class="row-head"><h1>Haltungen</h1>${toggleBtn()}</div>
    <div class="filter">${levels.map((l) => `<button class="pill" data-filter="${l}" aria-pressed="${l === poseFilter}">${l}</button>`).join('')}</div>
    <div class="grid">
      ${list.map((p) => `
        <a class="tile" href="#/haltung/${p.id}">
          ${photo(p, { caption: false, still: true })}
          <div class="tile-body"><h3>${esc(p.name)}</h3><p class="muted small">${esc(p.sanskrit)}</p></div>
        </a>`).join('')}
    </div>`;
}

function viewPose(id) {
  const p = POSE[id];
  if (!p) return viewNotFound();
  const used = workouts.filter((w) => w.steps.some(([pid]) => pid === id));
  return `
    <a class="back" href="javascript:history.back()">‹ Zurück</a>
    ${photo(p, { cls: 'big' })}
    <div class="disp-row">${toggleBtn()}${display === 'foto' ? `<button class="link small" id="otherPhoto" data-id="${p.id}" ${REMOTE[p.id] && REMOTE[p.id].url ? '' : 'hidden'}>Foto passt nicht? Anderes Foto zeigen</button>` : ''}</div>
    <h1>${esc(p.name)}</h1>
    <p class="sanskrit">${esc(p.sanskrit)}</p>
    <div class="chips">${chips(p)}</div>
    <button class="btn btn-primary btn-block" data-practice="${p.id}">▶ Üben · ${p.hold} Sek.${p.sides ? ' je Seite' : ''}</button>

    <section class="card">
      <h2>So geht’s</h2>
      <ol class="howto">${p.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    </section>
    <section class="card">
      <h2>Das bringt’s</h2>
      <ul class="benefits">${p.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
    </section>
    <section class="card caution">
      <h2>⚠️ Achtung</h2>
      <p>${esc(p.caution)}</p>
    </section>
    ${used.length ? `<p class="muted small">Kommt vor in: ${used.map((w) => `<a href="#/workout/${w.id}">${esc(w.name)}</a>`).join(', ')}</p>` : ''}`;
}

/* ---------------- Programme ---------------- */
const PROGRAMS = [
  { id: 'einstieg', name: 'Yoga-Einstieg', icon: '🌱', text: '4 Wochen, 3 Einheiten pro Woche: vom sanften Erwachen zu Kraft und Balance.',
    weeks: [['morgen-erwachen', 'rueckenfit', 'abendruhe'], ['morgen-erwachen', 'hueftoeffner', 'starker-rumpf'], ['kraft-balance', 'herz-oeffnen', 'hueftoeffner'], ['kraft-balance', 'starker-rumpf', 'herz-oeffnen']] },
  { id: 'beweglich', name: 'Beweglich in 4 Wochen', icon: '🤸', text: '4 Wochen, 3 Einheiten pro Woche mit Schwerpunkt Hüfte, Rücken und Brust.',
    weeks: [['rueckenfit', 'hueftoeffner', 'abendruhe'], ['herz-oeffnen', 'hueftoeffner', 'rueckenfit'], ['hueftoeffner', 'herz-oeffnen', 'morgen-erwachen'], ['herz-oeffnen', 'hueftoeffner', 'rueckenfit']] },
  { id: 'balance', name: 'Kraft & Gleichgewicht', icon: '⚖️', text: '4 Wochen für Geübte, 3 Einheiten pro Woche, bis zur Balance für Fortgeschrittene.',
    weeks: [['kraft-balance', 'starker-rumpf', 'abendruhe'], ['kraft-balance', 'starker-rumpf', 'herz-oeffnen'], ['gleichgewicht-plus', 'starker-rumpf', 'kraft-balance'], ['gleichgewicht-plus', 'kraft-balance', 'starker-rumpf']] }
];
const WORKOUT = Object.fromEntries(workouts.map((w) => [w.id, w]));
function programState() {
  const ps = store('program', null);
  const pr = ps && PROGRAMS.find((x) => x.id === ps.id);
  if (!pr) return null;
  const days = Math.floor((Date.parse(isoDay()) - Date.parse(ps.start)) / 864e5);
  const week = Math.min(pr.weeks.length, Math.floor(days / 7) + 1);
  const ws = new Date(Date.parse(ps.start) + (week - 1) * 7 * 864e5).toISOString().slice(0, 10);
  const doneWeek = ps.done.filter((d) => d >= ws).length;
  const total = ps.done.length, all = pr.weeks.flat().length;
  const finished = days >= pr.weeks.length * 7 || total >= all;
  const wid = pr.weeks[week - 1][Math.min(doneWeek, pr.weeks[week - 1].length - 1)];
  return { pr, ps, week, doneWeek, total, all, finished, next: WORKOUT[wid], doneToday: ps.done.includes(isoDay()), weekDone: doneWeek >= pr.weeks[week - 1].length };
}
function programDone() {
  const ps = store('program', null);
  if (!ps || ps.done.includes(isoDay())) return;
  ps.done.push(isoDay()); persist('program', ps);
}
function programCard() {
  const st = programState();
  if (!st) return `<article class="card"><p class="eyebrow">Programme</p>
    ${PROGRAMS.map((p) => `<div class="prog-row"><div><b>${p.icon} ${esc(p.name)}</b><small>${esc(p.text)}</small></div><button class="btn btn-soft btn-sm" data-prog="${p.id}">Starten</button></div>`).join('')}</article>`;
  const dots = Array.from({ length: st.all }, (_, i) => `<i class="${i < st.total ? 'on' : ''}"></i>`).join('');
  if (st.finished) return `<article class="card"><p class="eyebrow">${st.pr.icon} ${esc(st.pr.name)}</p><h2>🎉 Geschafft!</h2><div class="prog-dots">${dots}</div><p class="muted small">${st.total} von ${st.all} Einheiten.</p><button class="btn btn-soft btn-sm" data-action="progend">Programm beenden</button></article>`;
  return `<article class="card"><div class="row-head"><p class="eyebrow">${st.pr.icon} ${esc(st.pr.name)} · Woche ${st.week} von ${st.pr.weeks.length}</p><button class="btn btn-soft btn-sm" data-action="progend">Beenden</button></div>
    <div class="prog-dots">${dots}</div>
    ${st.weekDone ? '<p class="small"><b>✅ Diese Woche geschafft.</b> Nächste Woche geht es weiter.</p>' : st.doneToday ? '<p class="small"><b>✅ Heute erledigt.</b></p>'
      : `<p class="small">Nächste Einheit: <b>${esc(st.next.name)}</b> · ${minutes(workoutSeconds(st.next))} Min.</p><button class="btn btn-primary" data-progstart="1">▶ Einheit starten</button>`}</article>`;
}

/* ---------------- Atmen & Meditation ---------------- */
const BREATHS = [
  { id: 'wach', name: 'Wach-Atmung', icon: '☀️', desc: 'Kurz und belebend – ideal am Morgen.', ph: [['Einatmen', 4], ['Ausatmen', 2]], min: 2 },
  { id: 'bauch', name: 'Bauchatmung', icon: '🫁', desc: 'Langsam in den Bauch atmen, länger aus als ein.', ph: [['Einatmen', 4], ['Ausatmen', 6]], min: 3 },
  { id: 'box', name: 'Box-Atmung', icon: '⬛', desc: 'Gleichmäßig wie ein Quadrat – sammelt die Konzentration.', ph: [['Einatmen', 4], ['Halten', 4], ['Ausatmen', 4], ['Halten', 4]], min: 3 },
  { id: 'kohaerent', name: 'Kohärentes Atmen', icon: '💗', desc: 'Etwa sechs Atemzüge pro Minute – bringt Herz und Atem in Einklang.', ph: [['Einatmen', 5], ['Ausatmen', 5]], min: 5 },
  { id: '478', name: '4-7-8-Atmung', icon: '🌙', desc: 'Zum Runterkommen und Einschlafen.', ph: [['Einatmen', 4], ['Halten', 7], ['Ausatmen', 8]], min: 3 },
  { id: 'wechsel', name: 'Wechselatmung', icon: '🔄', desc: 'Nadi Shodhana: abwechselnd durch ein Nasenloch atmen, das andere mit dem Finger verschließen.', ph: [['Links einatmen', 4], ['Rechts ausatmen', 4], ['Rechts einatmen', 4], ['Links ausatmen', 4]], min: 4 }
];
const MEDS = [
  { id: 'atem', name: 'Atem beobachten', icon: '🍃', min: 3, cues: [[0, 'Setz dich bequem hin und schließ die Augen.'], [15, 'Spür, wie der Atem ganz von allein kommt und geht.'], [50, 'Folge dem Atem: an der Nase, in der Brust, im Bauch.'], [95, 'Wenn Gedanken kommen, ist das in Ordnung. Kehr sanft zum Atem zurück.'], [145, 'Noch ein paar ruhige Atemzüge.'], [170, 'Beweg Finger und Zehen und öffne langsam die Augen.']] },
  { id: 'body', name: 'Body-Scan', icon: '🧘', min: 8, cues: [[0, 'Leg oder setz dich bequem hin und schließ die Augen.'], [20, 'Richte deine Aufmerksamkeit auf die Füße. Spür Wärme, Kribbeln oder Kontakt zum Boden.'], [70, 'Wandere zu den Unterschenkeln und Knien. Lass sie schwer werden.'], [120, 'Jetzt die Oberschenkel und das Becken.'], [170, 'Spür deinen Bauch, wie er sich mit dem Atem hebt und senkt.'], [220, 'Der Rücken: vom Kreuz bis zwischen die Schulterblätter. Lass los.'], [270, 'Brust und Schultern. Lass die Schultern sinken.'], [320, 'Arme und Hände, bis in die Fingerspitzen.'], [370, 'Nacken, Kiefer, Gesicht. Lass die Stirn weich werden.'], [420, 'Spür jetzt den ganzen Körper auf einmal, ruhig und entspannt.'], [465, 'Atme tiefer, beweg dich sanft und komm zurück.']] },
  { id: 'dank', name: 'Dankbarkeit', icon: '🙏', min: 4, cues: [[0, 'Setz dich aufrecht hin und atme dreimal tief ein und aus.'], [30, 'Denk an einen Menschen, für den du dankbar bist. Sieh ihn vor dir.'], [90, 'Denk an etwas Schönes, das heute oder gestern passiert ist.'], [150, 'Denk an etwas an dir selbst, für das du dankbar bist.'], [210, 'Nimm dieses Gefühl mit in deinen Tag. Öffne langsam die Augen.']] },
  { id: 'schlaf', name: 'Zur Ruhe kommen', icon: '🌙', min: 6, cues: [[0, 'Leg dich bequem hin. Der Tag ist vorbei.'], [20, 'Atme langsam aus, länger als du einatmest.'], [70, 'Mit jedem Ausatmen sinkt dein Körper ein Stück tiefer in die Unterlage.'], [130, 'Lass die Gedanken des Tages vorbeiziehen wie Wolken.'], [200, 'Deine Arme und Beine sind schwer und warm.'], [270, 'Du darfst jetzt ganz loslassen.'], [330, 'Bleib einfach liegen und ruh dich aus.']] }
];
function viewBreath() {
  return `<h1>Atmen & Meditation</h1>
    <p class="muted">Geführt mit Animation, Signalton und auf Wunsch Sprachansage.</p>
    <h2 class="sec">🌬️ Atemübungen</h2>
    <div class="breath-grid">${BREATHS.map((b) => `<article class="card br"><h3>${b.icon} ${esc(b.name)}</h3><p class="small muted">${esc(b.desc)}</p>
      <p class="small">${b.ph.map(([n, s]) => `${esc(n)} ${s}`).join(' · ')}</p>
      <div class="br-start"><select data-brmin="${b.id}" aria-label="Dauer">${[1, 2, 3, 5, 10].map((m) => `<option value="${m}" ${m === b.min ? 'selected' : ''}>${m} Min.</option>`).join('')}</select>
      <button class="btn btn-primary btn-sm" data-breath="${b.id}">▶ Start</button></div></article>`).join('')}</div>
    <h2 class="sec">🧘 Geführte Meditationen</h2>
    <div class="breath-grid">${MEDS.map((m) => `<article class="card br"><h3>${m.icon} ${esc(m.name)}</h3><p class="small muted">${m.min} Minuten · ${m.cues.length} Anleitungen</p><button class="btn btn-primary btn-sm" data-med="${m.id}">▶ Start</button></article>`).join('')}
      <article class="card br"><h3>🔔 Stille mit Gong</h3><p class="small muted">Meditieren ohne Anleitung, Gong zu Beginn, zur Hälfte und am Ende.</p>
        <div class="br-start"><select id="silenceMin">${[5, 10, 15, 20, 30].map((m) => `<option value="${m}" ${m === 10 ? 'selected' : ''}>${m} Min.</option>`).join('')}</select><button class="btn btn-primary btn-sm" data-med="stille">▶ Start</button></div></article></div>
    <p class="muted small">Atemübungen nie mit Gewalt. Wird dir schwindelig, atme normal weiter. Bei Atemwegs- oder Herzerkrankungen und in der Schwangerschaft das Atemanhalten weglassen.</p>`;
}
/* Atem- und Meditations-Player */
const B = { timer: null, end: 0, run: null };
function gong(freq = 432, dur = 2.5) {
  if (!P.sound || !audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    [1, 2.01, 3.02].forEach((m, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = freq * m; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 / (i + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (i + 1));
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + dur);
    });
  } catch { /* egal */ }
}
function openBreath(title) {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
  $('breath').hidden = false; document.body.classList.add('no-scroll');
  $('bTitle').textContent = title; $('bText').textContent = ''; $('bCue').textContent = '';
  requestWakeLock();
}
function closeBreath() {
  clearTimeout(B.timer); clearInterval(B.run); B.timer = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $('breath').hidden = true; document.body.classList.remove('no-scroll'); releaseWakeLock();
}
function finishBreath(name, secs) {
  clearTimeout(B.timer); clearInterval(B.run);
  gong(528, 3);
  logPractice(secs / 60, name);
  $('bText').textContent = 'Geschafft 🙏'; $('bCue').textContent = `${Math.max(1, Math.round(secs / 60))} Minuten für dich.`; $('bTime').textContent = '';
  $('bCircle').style.transform = 'scale(.75)';
  say('Geschafft.');
}
function startBreath(id, min) {
  const b = BREATHS.find((x) => x.id === id);
  openBreath(b.name);
  const cycle = b.ph.reduce((a, [, s]) => a + s, 0);
  const rounds = Math.max(1, Math.round(min * 60 / cycle));
  let r = 0, i = -1;
  const total = rounds * cycle; const t0 = Date.now();
  $('bCircle').style.transition = 'transform 1s ease';
  $('bCircle').style.transform = 'scale(.6)';
  const step = () => {
    i++;
    if (i >= b.ph.length) { i = 0; r++; }
    if (r >= rounds) { finishBreath(b.name, total); return; }
    const [name, secs] = b.ph[i];
    const inhale = /einatmen/i.test(name), exhale = /ausatmen/i.test(name);
    $('bText').textContent = name;
    $('bCue').textContent = `Runde ${r + 1} von ${rounds}`;
    $('bCircle').style.transition = `transform ${secs}s ${inhale || exhale ? 'ease-in-out' : 'linear'}`;
    if (inhale) $('bCircle').style.transform = 'scale(1)'; else if (exhale) $('bCircle').style.transform = 'scale(.6)';
    beep(inhale ? 520 : exhale ? 392 : 440, 0.12);
    say(name.replace('Links', 'Links').replace('Rechts', 'Rechts'));
    B.timer = setTimeout(step, secs * 1000);
  };
  clearInterval(B.run);
  B.run = setInterval(() => { const left = Math.max(0, total - (Date.now() - t0) / 1000); $('bTime').textContent = `${Math.floor(left / 60)}:${pad(Math.floor(left % 60))}`; }, 250);
  B.timer = setTimeout(step, 1500);
  $('bText').textContent = 'Gleich geht’s los';
}
function startMed(id) {
  const m = id === 'stille' ? (() => { const min = +($('silenceMin') ? $('silenceMin').value : 10); return { id, name: 'Stille', min, cues: [[0, 'Setz dich bequem hin. Gong.'], [Math.round(min * 30), 'Halbzeit'], [min * 60 - 1, '']] }; })() : MEDS.find((x) => x.id === id);
  openBreath(m.name);
  const total = m.min * 60, t0 = Date.now();
  $('bCircle').style.transition = 'transform 6s ease-in-out';
  let k = 0, up = false;
  gong();
  clearInterval(B.run);
  B.run = setInterval(() => {
    const el = (Date.now() - t0) / 1000;
    if (el >= total) { finishBreath(m.name, total); return; }
    const left = total - el;
    $('bTime').textContent = `${Math.floor(left / 60)}:${pad(Math.floor(left % 60))}`;
    while (k < m.cues.length && m.cues[k][0] <= el) {
      const txt = m.cues[k][1];
      if (txt) { $('bText').textContent = id === 'stille' ? '🔔' : ''; $('bCue').textContent = txt; say(txt); }
      if (id === 'stille' && k > 0 && m.cues[k][0] < total - 2) gong(480, 2.5);
      k++;
    }
    if (Math.floor(el) % 6 === 0 && !up) { up = true; $('bCircle').style.transform = 'scale(.95)'; } else if (Math.floor(el) % 6 === 3 && up) { up = false; $('bCircle').style.transform = 'scale(.7)'; }
  }, 250);
}

/* ---------------- Mehr: Verlauf, Einstellungen, Erinnerung ---------------- */
function viewMore() {
  const ses = store('sessions', []), log = store('log', []);
  const totalMin = Math.round(ses.reduce((a, x) => a + (x.min || 0), 0));
  const days = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5), k = isoDay(d);
    const m = ses.filter((x) => x.d === k).reduce((a, x) => a + x.min, 0);
    days.push(`<i class="${log.includes(k) ? 'on' : ''}${i === 0 ? ' today' : ''}" title="${d.toLocaleDateString('de-DE')}${m ? ': ' + Math.round(m) + ' Min.' : ''}"></i>`);
  }
  const rem = store('remind', { morning: '07:00', evening: '', days: [0, 1, 2, 3, 4, 5, 6] });
  return `<h1>Mehr</h1>
    <section class="card"><h2>📈 Verlauf</h2>
      <div class="stats"><div class="stat"><strong>${streak()}</strong><span>Tage in Folge</span></div><div class="stat"><strong>${log.length}</strong><span>Übungstage</span></div><div class="stat"><strong>${totalMin}</strong><span>Minuten (seit Version 1.3)</span></div></div>
      <div class="cal">${days.join('')}</div>
      <p class="muted small">Die letzten 4 Wochen – jedes Kästchen ist ein Tag.</p>
      ${ses.length ? `<ul class="last">${ses.slice(-6).reverse().map((x) => `<li><span>${new Date(x.d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} · ${esc(x.name || 'Yoga')}</span><b>${Math.max(1, Math.round(x.min))} Min.</b></li>`).join('')}</ul>` : ''}
    </section>
    <section class="card"><h2>🖼️ Darstellung der Haltungen</h2>
      <div class="seg"><button data-display="foto" aria-pressed="${display === 'foto'}">📷 Fotos</button><button data-display="figur" aria-pressed="${display === 'figur'}">🧍‍♀️ Animierte Figur</button></div>
      <p class="muted small">Die animierte Figur zeigt jede Haltung als Bewegung, ist überall gleich und funktioniert ohne Internet. Seitlich geöffnete Haltungen (z. B. Krieger II, Dreieck, Baum) sind dabei vereinfacht von der Seite gezeigt.</p></section>
    <section class="card"><h2>⏰ Erinnerung</h2>
      <p class="muted small">Lade Kalendereinträge herunter: Dein Kalender erinnert dich zuverlässig, auch wenn die App geschlossen ist.</p>
      <div class="remind"><label>Morgens <input type="time" id="remMorning" value="${rem.morning}"></label><label>Abends (optional) <input type="time" id="remEvening" value="${rem.evening}"></label></div>
      <div class="days">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d, i) => `<label class="day"><input type="checkbox" data-remday="${i}" ${rem.days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
      <button class="btn btn-soft" data-action="ics">📅 Kalendereintrag herunterladen</button></section>
    ${viewInfo(true)}`;
}
function downloadIcs() {
  const rem = store('remind', { morning: '07:00', evening: '', days: [0, 1, 2, 3, 4, 5, 6] });
  if (!rem.days.length) { toast('Bitte mindestens einen Tag wählen.'); return; }
  const WDK = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  const d = new Date(Date.now() + 864e5), day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const url = location.href.split('#')[0];
  const ev = (t, sum) => ['BEGIN:VEVENT', `UID:yoga-${t.replace(':', '')}-${Date.now()}@btv-app-store`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${t.replace(':', '')}00`, 'DURATION:PT15M',
    `RRULE:FREQ=WEEKLY;BYDAY=${rem.days.map((i) => WDK[i]).join(',')}`, `SUMMARY:${sum}`, `DESCRIPTION:${url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${sum}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  const events = [rem.morning && ev(rem.morning, 'Yoga am Morgen 🧘'), rem.evening && ev(rem.evening, 'Abendroutine: Yoga & Atmen 🌙')].filter(Boolean);
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yoga am Morgen//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' })); a.download = 'yoga-erinnerung.ics';
  document.body.appendChild(a); a.click(); a.remove();
  toast('Kalendereintrag geladen – Datei öffnen, um ihn zu übernehmen.');
}

function viewInfo(embedded = false) {
  const credited = poses.filter((p) => creditOf(p.id));
  return `
    ${embedded ? '' : '<h1>Info</h1>'}
    <section class="card">
      <h2>So funktioniert die App</h2>
      <ul class="benefits">
        <li>Jeden Tag um Mitternacht wechselt die <b>Haltung des Tages</b>.</li>
        <li>Jeden Montag beginnt ein neues <b>Workout der Woche</b>.</li>
        <li>Der Player führt dich mit Timer, Signalton und auf Wunsch mit Sprachansage durch jede Übung. Der Bildschirm bleibt dabei an.</li>
        <li>Nach der Installation funktioniert alles offline. Dein Übungsprotokoll bleibt auf deinem Gerät.</li>
      </ul>
    </section>
    <section class="card caution">
      <h2>Gesundheitshinweis</h2>
      <p>Die Übungen ersetzen keine ärztliche Beratung und keinen Yoga-Unterricht. Übe achtsam und ohne Schmerzen. Bei Vorerkrankungen, Verletzungen oder in der Schwangerschaft sprich vorher mit einer Ärztin oder einem Arzt.</p>
    </section>
    <section class="card">
      <h2>Bildnachweise</h2>
      ${credited.length
        ? `<p class="muted small">Alle Fotos stammen von Wikimedia Commons und stehen unter freien Lizenzen. Fehlende Fotos sucht die App bei bestehender Internetverbindung direkt auf Wikimedia Commons; dein Gerät ruft dazu Wikimedia direkt auf, ohne Daten aus der App mitzuschicken.</p>
           <ul class="credits">${credited.map((p) => `<li><b>${esc(p.name)}</b> – ${credit(p.id)}</li>`).join('')}</ul>`
        : '<p class="muted">Die Fotos werden noch hinzugefügt.</p>'}
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

function viewNotFound() {
  return `<h1>Nicht gefunden</h1><p><a href="#/">Zur Startseite</a></p>`;
}

/* ---------------- Router ---------------- */
function route() {
  const [, page = '', arg] = location.hash.split('/');
  const html = {
    '': viewToday, workouts: viewWorkouts, workout: () => viewWorkout(arg),
    haltungen: viewPoses, haltung: () => viewPose(arg), info: viewInfo, atmen: viewBreath, mehr: viewMore
  }[page];
  stopFigs();
  view.innerHTML = (html || viewNotFound)();
  hydrateFigs(view);
  const tab = { '': 'heute', workout: 'workouts', haltung: 'haltungen', info: 'mehr' }[page] ?? page;
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
view.addEventListener('change', (e) => {
  const rem = store('remind', { morning: '07:00', evening: '', days: [0, 1, 2, 3, 4, 5, 6] });
  if (e.target.id === 'remMorning') { rem.morning = e.target.value; persist('remind', rem); }
  else if (e.target.id === 'remEvening') { rem.evening = e.target.value; persist('remind', rem); }
  else if (e.target.dataset.remday !== undefined) { const i = +e.target.dataset.remday; rem.days = e.target.checked ? [...new Set([...rem.days, i])].sort() : rem.days.filter((d) => d !== i); persist('remind', rem); }
});
$('bClose').addEventListener('click', closeBreath);

view.addEventListener('click', (e) => {
  if (e.target.id === 'otherPhoto') { nextPhoto(e.target.dataset.id); return; }
  const x = e.target.closest('[data-display],[data-prog],[data-progstart],[data-action],[data-breath],[data-med]');
  if (x) {
    if (x.dataset.display) { display = x.dataset.display; persist('display', display); const y = scrollY; route(); scrollTo(0, y); toast(display === 'figur' ? 'Haltungen werden als animierte Figur gezeigt' : 'Haltungen werden als Foto gezeigt'); }
    else if (x.dataset.prog) { persist('program', { id: x.dataset.prog, start: isoDay(), done: [] }); route(); toast('Programm gestartet – viel Freude!'); }
    else if (x.dataset.progstart) { const st = programState(); if (st && st.next) startPlayer(`${st.pr.name}: ${st.next.name}`, st.next.steps, { program: true }); }
    else if (x.dataset.action === 'progend') { if (confirm('Programm beenden?')) { persist('program', null); route(); } }
    else if (x.dataset.action === 'ics') downloadIcs();
    else if (x.dataset.breath) { const sel = document.querySelector(`[data-brmin="${x.dataset.breath}"]`); startBreath(x.dataset.breath, +(x.dataset.min || (sel && sel.value) || 3)); }
    else if (x.dataset.med) startMed(x.dataset.med);
    return;
  }
  const t = e.target.closest('[data-practice],[data-workout],[data-filter]');
  if (!t) return;
  if (t.dataset.practice) {
    const p = POSE[t.dataset.practice];
    startPlayer(`Haltung des Tages`, [[p.id, p.hold]]);
  } else if (t.dataset.workout) {
    const w = workouts.find((x) => x.id === t.dataset.workout);
    startPlayer(w.name, w.steps);
  } else if (t.dataset.filter) {
    poseFilter = t.dataset.filter;
    route();
  }
});

/* =========================================================
   Player
   ========================================================= */
const P = {
  seq: [], i: 0, phase: 'prep', left: 0, total: 0, running: false, timer: null, lastTs: 0,
  sound: store('sound', true), voice: store('voice', false), wakeLock: null, title: ''
};
let audioCtx = null;

function buildSequence(steps) {
  const seq = [];
  steps.forEach(([id, secs]) => {
    const p = POSE[id];
    if (p.sides) {
      seq.push({ p, secs, side: 'Rechte Seite' });
      seq.push({ p, secs, side: 'Linke Seite' });
    } else {
      seq.push({ p, secs, side: '' });
    }
  });
  return seq;
}

function startPlayer(title, steps, { program = false } = {}) {
  P.program = program;
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
  P.title = title;
  P.seq = buildSequence(steps);
  P.i = 0;
  $('player').hidden = false;
  $('pDone').hidden = true;
  document.body.classList.add('no-scroll');
  $('pTitle').textContent = title;
  updateToggles();
  enterPhase('prep');
  play();
  requestWakeLock();
}

function enterPhase(phase) {
  const item = P.seq[P.i];
  P.phase = phase;
  P.total = phase === 'prep' ? PREP_SECS : item.secs;
  P.left = P.total;
  renderPlayer();
  if (phase === 'prep') {
    const prev = P.seq[P.i - 1];
    const switching = prev && prev.p.id === item.p.id;
    say(switching ? `Seite wechseln. ${item.side}.` : `Als Nächstes: ${item.p.name}${item.side ? ', ' + item.side : ''}.`);
  } else {
    beep(880, 0.25);
    say('Los.');
  }
}

function renderPlayer() {
  const item = P.seq[P.i];
  const p = item.p;
  stopFigs();
  $('pPhoto').innerHTML = photo(p);
  hydrateFigs($('pPhoto'));
  $('pName').textContent = p.name;
  $('pSide').textContent = item.side;
  const prev = P.seq[P.i - 1];
  $('pPhase').textContent = P.phase === 'prep'
    ? (prev && prev.p.id === p.id ? 'Seite wechseln' : 'Mach dich bereit')
    : 'Halten und atmen';
  $('player').classList.toggle('is-prep', P.phase === 'prep');
  $('pCount').textContent = `${P.i + 1} / ${P.seq.length}`;
  $('pBar').style.width = ((P.i + (P.phase === 'hold' ? 0.5 : 0)) / P.seq.length * 100) + '%';
  $('pSteps').innerHTML = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const next = P.seq[P.i + 1];
  $('pNextUp').textContent = next ? `Danach: ${next.p.name}${next.side ? ' · ' + next.side : ''}` : 'Danach: geschafft!';
  renderTime();
}

function renderTime() {
  const secs = Math.ceil(P.left);
  $('pTime').textContent = secs >= 60 ? `${Math.floor(secs / 60)}:${pad(secs % 60)}` : secs;
  const c = 2 * Math.PI * 52;
  const ring = $('pRing');
  ring.style.strokeDasharray = c;
  ring.style.strokeDashoffset = c * (1 - P.left / P.total);
}

function loop(ts) {
  if (!P.running) return;
  const dt = (ts - P.lastTs) / 1000;
  P.lastTs = ts;
  const before = Math.ceil(P.left);
  P.left = Math.max(0, P.left - Math.min(dt, 1));
  const after = Math.ceil(P.left);
  if (after !== before && after <= 3 && after > 0) beep(660, 0.12);
  if (P.left <= 0) advance();
  else renderTime();
  P.timer = requestAnimationFrame(loop);
}

function advance() {
  if (P.phase === 'prep') { enterPhase('hold'); return; }
  if (P.i < P.seq.length - 1) { P.i++; enterPhase('prep'); return; }
  finish();
}

function play() {
  P.running = true;
  P.lastTs = performance.now();
  cancelAnimationFrame(P.timer);
  P.timer = requestAnimationFrame(loop);
  $('pPlay').textContent = '⏸';
  $('pPlay').setAttribute('aria-label', 'Pause');
}
function pause() {
  P.running = false;
  cancelAnimationFrame(P.timer);
  $('pPlay').textContent = '▶';
  $('pPlay').setAttribute('aria-label', 'Fortsetzen');
}

function finish() {
  pause();
  const secs = P.seq.reduce((s, x) => s + x.secs, 0);
  logPractice(secs / 60, P.title);
  if (P.program) programDone();
  $('pDoneText').textContent = `Du hast ${P.seq.length === 1 ? 'die Haltung' : P.seq.length + ' Übungen'} geschafft – ${minutes(secs)} Min. Yoga. Serie: ${streak()} ${streak() === 1 ? 'Tag' : 'Tage'}.`;
  $('pDone').hidden = false;
  beep(523, 0.2); setTimeout(() => beep(784, 0.35), 220);
  say('Geschafft. Namasté.');
  releaseWakeLock();
}

function closePlayer() {
  pause();
  stopFigs();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $('player').hidden = true;
  document.body.classList.remove('no-scroll');
  releaseWakeLock();
  route(); // Statistik aktualisieren
}

$('pPlay').addEventListener('click', () => (P.running ? pause() : play()));
$('pNext').addEventListener('click', () => {
  // Überspringen: direkt zur nächsten Haltung bzw. Seite
  if (P.i < P.seq.length - 1) { P.i++; enterPhase('prep'); play(); } else finish();
});
$('pPrev').addEventListener('click', () => {
  if (P.phase === 'hold' && P.left < P.total - 2) enterPhase('hold');
  else if (P.i > 0) { P.i--; enterPhase('prep'); } else enterPhase('prep');
  play();
});
$('pClose').addEventListener('click', () => {
  if ($('pDone').hidden && !confirm('Workout beenden?')) return;
  closePlayer();
});
$('pDoneBtn').addEventListener('click', closePlayer);
$('pSound').addEventListener('click', () => { P.sound = !P.sound; persist('sound', P.sound); updateToggles(); });
$('pVoice').addEventListener('click', () => { P.voice = !P.voice; persist('voice', P.voice); updateToggles(); if (P.voice) say('Sprachansage an.'); });
document.addEventListener('keydown', (e) => {
  if ($('player').hidden) return;
  if (e.code === 'Space') { e.preventDefault(); $('pPlay').click(); }
  if (e.key === 'ArrowRight') $('pNext').click();
  if (e.key === 'ArrowLeft') $('pPrev').click();
  if (e.key === 'Escape') $('pClose').click();
});

function updateToggles() {
  $('pSound').classList.toggle('off', !P.sound);
  $('pVoice').classList.toggle('off', !P.voice);
  $('pSound').setAttribute('aria-pressed', String(P.sound));
  $('pVoice').setAttribute('aria-pressed', String(P.voice));
}

function beep(freq, dur) {
  if (!P.sound || !audioCtx) return;
  try {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = freq;
    o.type = 'sine';
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur + 0.05);
  } catch { /* egal */ }
}

function say(text) {
  if (!P.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 0.95;
  const de = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith('de'));
  if (de) u.voice = de;
  speechSynthesis.speak(u);
}

async function requestWakeLock() {
  try { if ('wakeLock' in navigator) P.wakeLock = await navigator.wakeLock.request('screen'); } catch { /* egal */ }
}
function releaseWakeLock() {
  try { P.wakeLock && P.wakeLock.release(); } catch { /* egal */ }
  P.wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (!$('player').hidden && $('pDone').hidden) requestWakeLock();
  if ($('player').hidden) route(); // neuer Tag? Haltung des Tages aktualisieren
});

/* ---------------- Installation & Offline ---------------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $('installBtn').hidden = false;
});
$('installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('installBtn').hidden = true;
});

let toastTimer;
function toast(text, ms = 4000) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

route();
