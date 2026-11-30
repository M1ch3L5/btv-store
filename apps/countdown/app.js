'use strict';

/* =========================================================
   Countdown – mit Zwischenstopps
   Alle Daten bleiben lokal auf dem Gerät (localStorage).
   ========================================================= */

const STORAGE_KEY = 'countdown.v2';
const OLD_KEY = 'countdown.v1';
const $ = (id) => document.getElementById(id);

const fmtLong = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const fmtShort = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const fmtDay = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', year: 'numeric' });

/* Mehrere Countdowns: data.list = [{ id, title, target, start, milestones, done, bg, src }] */
let data = load();
let state = null;       // gerade geöffneter Countdown (Eintrag aus data.list)
let draft = [];         // Zwischenstopps im Einrichtungsformular
let draftBg = undefined; // neues Hintergrundbild (Blob), null = entfernen
let timer = null;
let lastListSignature = '';

/* ---------------- Speicher ---------------- */
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* neu */ }
  if (!d) {
    d = { list: [], region: 'NW', dismissed: [] };
    try {   // alten Einzel-Countdown übernehmen
      const old = JSON.parse(localStorage.getItem(OLD_KEY));
      if (old && old.target) d.list.push({ id: Math.random().toString(36).slice(2, 10), ...old });
    } catch { /* egal */ }
  }
  d.list = d.list || []; d.dismissed = d.dismissed || []; d.region = d.region || 'NW';
  return d;
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Speicher nicht verfügbar */ }
}

/* Hintergrundbilder in IndexedDB (größer als localStorage erlaubt) */
const bgDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('countdown', 1); r.onupgradeneeded = () => r.result.createObjectStore('bg'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = (mode, fn) => open().then((db) => new Promise((res, rej) => { const t = db.transaction('bg', mode); const q = fn(t.objectStore('bg')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  return { get: (k) => tx('readonly', (s) => s.get(k)), put: (k, v) => tx('readwrite', (s) => s.put(v, k)), del: (k) => tx('readwrite', (s) => s.delete(k)) };
})();
const bgUrls = new Map();
async function bgUrl(id) {
  if (bgUrls.has(id)) return bgUrls.get(id);
  try { const b = await bgDB.get(id); const u = b ? URL.createObjectURL(b) : ''; bgUrls.set(id, u); return u; } catch { return ''; }
}
async function scaleImage(file, max = 1400) {
  const bmp = await createImageBitmap(file);
  const f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}

/* ---------------- Hilfsfunktionen ---------------- */
const pad = (n) => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 10);
const toTs = (date, time) => new Date(`${date}T${time || '00:00'}`).getTime();
const toDateInput = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const toTimeInput = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function split(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
function durationText(ms) {
  const { d, h, m, s } = split(ms);
  if (d > 0) return `${d} ${d === 1 ? 'Tag' : 'Tage'}, ${h} Std., ${m} Min.`;
  if (h > 0) return `${h} Std., ${pad(m)} Min., ${pad(s)} Sek.`;
  return `${m} Min., ${pad(s)} Sek.`;
}
function daysText(ms) {
  const d = Math.ceil(ms / 86400000);
  if (d <= 1) return 'morgen oder früher';
  return `in ${d} Tagen`;
}
function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function sortedMilestones() {
  return [...state.milestones].sort((a, b) => a.at - b.at);
}

/* ---------------- Ansichten ---------------- */
function setTop(mode) {
  $('backBtn').hidden = mode === 'list';
  $('editBtn').hidden = mode !== 'cd';
  $('shareBtn').hidden = mode !== 'cd';
}
function showList() {
  stopTimer();
  state = null;
  $('setupView').hidden = true; $('countdownView').hidden = true; $('listView').hidden = false;
  setTop('list');
  document.title = 'Countdown';
  renderTiles();
  renderSuggest();
  startTimer();
}
function showSetup(editing) {
  stopTimer();
  $('countdownView').hidden = true; $('listView').hidden = true;
  $('setupView').hidden = false;
  setTop('setup');
  $('cancelSetup').hidden = false;
  $('deleteCd').hidden = !editing;
  $('setupTitle').textContent = editing ? 'Countdown bearbeiten' : 'Neuer Countdown';
  $('setupError').textContent = '';
  $('mError').textContent = '';
  draftBg = undefined;
  if (editing && state) {
    $('fTitle').value = state.title;
    $('fDate').value = toDateInput(state.target);
    $('fTime').value = toTimeInput(state.target);
    draft = state.milestones.map((m) => ({ ...m }));
  } else {
    state = null;
    $('setupForm').reset();
    $('fTime').value = '00:00';
    draft = [];
  }
  renderBgPreview();
  $('mTime').value = '00:00';
  $('fDate').min = toDateInput(Date.now());
  renderDraft();
  document.title = 'Countdown';
}
async function renderBgPreview() {
  const url = draftBg ? URL.createObjectURL(draftBg) : draftBg === null || !state || !state.bg ? '' : await bgUrl(state.id);
  $('bgPreview').style.backgroundImage = url ? `url("${url}")` : '';
  $('bgPreview').classList.toggle('empty', !url);
  $('bgRemove').hidden = !url;
}

async function showCountdown() {
  $('setupView').hidden = true; $('listView').hidden = true;
  $('countdownView').hidden = false;
  setTop('cd');
  $('cdTitle').textContent = state.title;
  $('cdDateLabel').textContent = fmtLong.format(state.target) + ' Uhr';
  $('startLabel').textContent = 'Start: ' + fmtDay.format(state.start);
  $('endLabel').textContent = 'Ziel: ' + fmtDay.format(state.target);
  const hero = document.querySelector('#countdownView .hero');
  const url = state.bg ? await bgUrl(state.id) : '';
  hero.classList.toggle('with-bg', !!url);
  hero.style.backgroundImage = url ? `linear-gradient(rgba(10,8,30,.45), rgba(10,8,30,.6)), url("${url}")` : '';
  lastListSignature = '';
  tick();
  startTimer();
}

function startTimer() {
  stopTimer();
  timer = setInterval(tick, 1000);
}
function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

/* ---------------- Übersicht ---------------- */
async function renderTiles() {
  const now = Date.now();
  const list = [...data.list].sort((a, b) => (a.target < now) - (b.target < now) || a.target - b.target);
  $('noCd').hidden = list.length > 0;
  $('cdTiles').innerHTML = list.map((c) => {
    const left = c.target - now, t = split(left);
    const pct = c.target > c.start ? Math.min(100, Math.max(0, (now - c.start) / (c.target - c.start) * 100)) : 100;
    return `<a class="tile ${c.bg ? 'with-bg' : ''}" href="#/cd/${c.id}" data-id="${c.id}">
      <div class="tile-body"><b>${escapeHtml(c.title)}</b><small>${fmtDay.format(c.target)}</small>
        <div class="tile-left" data-left="${c.id}">${left > 0 ? `<span class="big">${t.d}</span> ${t.d === 1 ? 'Tag' : 'Tage'} <span class="hm">${pad(t.h)}:${pad(t.m)}:${pad(t.s)}</span>` : '🎉 erreicht'}</div>
        <div class="mini-track"><i style="width:${pct}%"></i></div></div></a>`;
  }).join('');
  for (const c of list) if (c.bg) { const u = await bgUrl(c.id); const el = document.querySelector(`.tile[data-id="${c.id}"]`); if (el && u) el.style.backgroundImage = `linear-gradient(rgba(10,8,30,.35), rgba(10,8,30,.65)), url("${u}")`; }
}
function tickTiles() {
  const now = Date.now();
  document.querySelectorAll('[data-left]').forEach((el) => {
    const c = data.list.find((x) => x.id === el.dataset.left);
    if (!c) return;
    const left = c.target - now, t = split(left);
    el.innerHTML = left > 0 ? `<span class="big">${t.d}</span> ${t.d === 1 ? 'Tag' : 'Tage'} <span class="hm">${pad(t.h)}:${pad(t.m)}:${pad(t.s)}</span>` : '🎉 erreicht';
  });
}

/* ---------------- Feiertage & Schulferien ---------------- */
const REGIONS = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
const isoD = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function easter(y) {   // Gaußsche Osterformel (Gregorianischer Kalender)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
/* Gesetzliche Feiertage selbst berechnen (funktioniert offline) */
function publicHolidays(y, r) {
  const E = easter(y), off = (n) => { const d = new Date(E); d.setDate(d.getDate() + n); return isoD(d); };
  const bb = (() => { const d = new Date(y, 11, 25); d.setDate(d.getDate() - ((d.getDay() + 7 - 3) % 7 || 7) - 28 + 7); return d; })();
  const buss = (() => { const d = new Date(y, 10, 22); while (d.getDay() !== 3) d.setDate(d.getDate() - 1); return isoD(d); })(); void bb;
  const list = [[`${y}-01-01`, 'Neujahr'], [off(-2), 'Karfreitag'], [off(0), 'Ostersonntag', ['BB']], [off(1), 'Ostermontag'], [`${y}-05-01`, 'Tag der Arbeit'], [off(39), 'Christi Himmelfahrt'],
    [off(49), 'Pfingstsonntag', ['BB']], [off(50), 'Pfingstmontag'], [off(60), 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']], [`${y}-01-06`, 'Heilige Drei Könige', ['BW', 'BY', 'ST']],
    [`${y}-03-08`, 'Internationaler Frauentag', ['BE', 'MV']], [`${y}-08-15`, 'Mariä Himmelfahrt', ['SL']], [`${y}-09-20`, 'Weltkindertag', ['TH']], [`${y}-10-03`, 'Tag der Deutschen Einheit'],
    [`${y}-10-31`, 'Reformationstag', ['BB', 'MV', 'SN', 'ST', 'TH', 'HB', 'HH', 'NI', 'SH']], [`${y}-11-01`, 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']], [buss, 'Buß- und Bettag', ['SN']],
    [`${y}-12-25`, '1. Weihnachtstag'], [`${y}-12-26`, '2. Weihnachtstag']];
  return list.filter(([, , only]) => !only || only.includes(r)).map(([date, name]) => ({ date, name, kind: 'Feiertag' }));
}
const SPECIAL = (y) => [[`${y}-12-24`, 'Heiligabend'], [`${y}-12-31`, 'Silvester'], [`${y}-02-14`, 'Valentinstag']].map(([date, name]) => ({ date, name, kind: 'Besonderer Tag' }));
/* Schulferien online (OpenHolidays), 7 Tage zwischengespeichert */
async function schoolHolidays(r) {
  const key = `countdown.ferien.${r}`;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && c.t > Date.now() - 7 * 864e5) return c.list; } catch { /* egal */ }
  if (!navigator.onLine) return (JSON.parse(localStorage.getItem(key) || 'null') || {}).list || [];
  try {
    const y = new Date().getFullYear();
    const url = `https://openholidaysapi.org/SchoolHolidays?countryIsoCode=DE&subdivisionCode=DE-${r}&languageIsoCode=DE&validFrom=${y}-01-01&validTo=${y + 1}-12-31`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('http');
    const arr = await res.json();
    const list = arr.map((h) => ({ date: h.startDate, end: h.endDate, name: ((h.name || []).find((n) => n.language === 'DE') || (h.name || [])[0] || {}).text || 'Ferien', kind: 'Ferien' }));
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), list }));
    return list;
  } catch { return (JSON.parse(localStorage.getItem(key) || 'null') || {}).list || []; }
}
let ferienCache = null;
async function upcomingDates() {
  const y = new Date().getFullYear(), today = isoD(new Date());
  const ferien = ferienCache && ferienCache.r === data.region ? ferienCache.list : (ferienCache = { r: data.region, list: await schoolHolidays(data.region) }).list;
  const all = [...publicHolidays(y, data.region), ...publicHolidays(y + 1, data.region), ...SPECIAL(y), ...SPECIAL(y + 1), ...ferien]
    .filter((x) => x.date > today && x.date <= isoD(new Date(Date.now() + 400 * 864e5)))
    .sort((a, b) => a.date.localeCompare(b.date));
  return all.map((x) => ({ ...x, key: `${x.kind}|${x.name}|${x.date}` }));
}
const already = (x) => data.list.some((c) => c.src === x.key);
const addFromDate = (x) => {
  const c = { id: uid(), title: x.kind === 'Ferien' ? `${x.name} ${x.date.slice(0, 4)}` : x.name, target: toTs(x.date, '00:00'), start: Date.now(), milestones: [], done: false, src: x.key };
  data.list.push(c); save();
  showToast(`Countdown „${c.title}“ angelegt`);
};
async function renderSuggest() {
  const box = $('suggest');
  box.innerHTML = '<p class="muted small">Feiertage und Ferien werden geladen …</p>';
  const dates = await upcomingDates();
  const nextHol = dates.find((x) => x.kind === 'Feiertag' && !already(x) && !data.dismissed.includes(x.key));
  const nextFer = dates.find((x) => x.kind === 'Ferien' && !already(x) && !data.dismissed.includes(x.key));
  const row = (x) => `<div class="sg-row"><div><b>${x.kind === 'Ferien' ? '🏖️' : '🎉'} ${escapeHtml(x.name)}</b><small>${x.kind} · ${fmtDay.format(toTs(x.date))}${x.end && x.end !== x.date ? ' – ' + fmtDay.format(toTs(x.end)) : ''} · in ${Math.ceil((toTs(x.date) - Date.now()) / 864e5)} Tagen</small></div>
    <div class="sg-btns"><button class="btn btn-soft" data-sgadd="${escapeHtml(x.key)}">+ Countdown</button><button class="btn-icon" data-sgno="${escapeHtml(x.key)}" aria-label="Nicht mehr vorschlagen">✕</button></div></div>`;
  box.innerHTML = `<h2>Als Nächstes in ${escapeHtml(REGIONS[data.region])}</h2>
    ${nextHol ? row(nextHol) : ''}${nextFer ? row(nextFer) : !navigator.onLine ? '<p class="muted small">Schulferien werden geladen, sobald du online bist.</p>' : ''}
    ${!nextHol && !nextFer ? '<p class="muted small">Die nächsten Termine hast du schon als Countdown.</p>' : ''}
    <button class="btn btn-ghost" id="holMore">Alle Feiertage & Ferien auswählen …</button>`;
  box._dates = dates;
}
async function openHolDialog() {
  const dates = await upcomingDates();
  const groups = ['Ferien', 'Feiertag', 'Besonderer Tag'];
  $('holList').innerHTML = groups.map((g) => { const l = dates.filter((x) => x.kind === g); return l.length ? `<h3>${g === 'Ferien' ? '🏖️ Schulferien' : g === 'Feiertag' ? '🎉 Feiertage' : '⭐ Besondere Tage'}</h3>${l.map((x) => `<label class="hol"><input type="checkbox" data-hol="${escapeHtml(x.key)}" ${already(x) ? 'checked disabled' : ''}><span>${escapeHtml(x.name)}<small>${fmtDay.format(toTs(x.date))}${x.end && x.end !== x.date ? ' – ' + fmtDay.format(toTs(x.end)) : ''}</small></span></label>`).join('')}` : ''; }).join('') +
    `<div class="form-actions"><button class="btn btn-primary" id="holAdd">Ausgewählte anlegen</button></div>`;
  $('holList')._dates = dates;
  $('holDialog').showModal();
}

/* ---------------- Teilen ---------------- */
const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
function shareLink() {
  const payload = { t: state.title, d: state.target, m: state.milestones.map((m) => [m.name, m.at]) };
  return `${location.href.split('#')[0].split('?')[0]}?neu=${b64u(JSON.stringify(payload))}`;
}
async function drawShare() {
  const c = $('shareCanvas'), ctx = c.getContext('2d'), W = 1080;
  const url = state.bg ? await bgUrl(state.id) : '';
  if (url) {
    const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; });
    if (img) { const f = Math.max(W / img.width, W / img.height); ctx.drawImage(img, (W - img.width * f) / 2, (W - img.height * f) / 2, img.width * f, img.height * f); }
    ctx.fillStyle = 'rgba(10,8,30,.55)'; ctx.fillRect(0, 0, W, W);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, W); g.addColorStop(0, '#6d5dfc'); g.addColorStop(1, '#e0559b'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  }
  const left = state.target - Date.now(), d = Math.max(0, Math.ceil(left / 864e5));
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = '600 54px system-ui, sans-serif'; ctx.fillText(left > 0 ? 'Noch' : 'Geschafft!', W / 2, 330);
  ctx.font = '800 300px system-ui, sans-serif'; ctx.fillText(left > 0 ? String(d) : '🎉', W / 2, 620);
  ctx.font = '600 60px system-ui, sans-serif'; ctx.fillText(left > 0 ? (d === 1 ? 'Tag bis' : 'Tage bis') : '', W / 2, 710);
  ctx.font = '800 76px system-ui, sans-serif';
  const words = state.title.split(' '); let line = '', y = 820; const lines = [];
  for (const w of words) { if (ctx.measureText(line + w).width > 920) { lines.push(line.trim()); line = ''; } line += w + ' '; }
  lines.push(line.trim()); lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, y + i * 88));
  ctx.font = '500 40px system-ui, sans-serif'; ctx.globalAlpha = .85; ctx.fillText(fmtDay.format(state.target), W / 2, 1010); ctx.globalAlpha = 1;
}
async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: state.title }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------------- Einrichtungsformular ---------------- */
function renderDraft() {
  const list = $('setupMilestones');
  list.innerHTML = '';
  [...draft].sort((a, b) => a.at - b.at).forEach((m) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="me-name">⭐ ${escapeHtml(m.name)}</span>
      <span class="me-date">${fmtShort.format(m.at)}</span>
      <button type="button" class="btn-icon" aria-label="Zwischenstopp ${escapeHtml(m.name)} entfernen">✕</button>`;
    li.querySelector('button').addEventListener('click', () => {
      draft = draft.filter((x) => x.id !== m.id);
      renderDraft();
    });
    list.appendChild(li);
  });
}

$('mAdd').addEventListener('click', () => {
  const name = $('mName').value.trim();
  const date = $('mDate').value;
  const err = $('mError');
  err.textContent = '';
  if (!name) { err.textContent = 'Bitte gib dem Zwischenstopp einen Namen.'; $('mName').focus(); return; }
  if (!date) { err.textContent = 'Bitte wähle ein Datum für den Zwischenstopp.'; $('mDate').focus(); return; }
  const at = toTs(date, $('mTime').value);
  const targetDate = $('fDate').value;
  if (targetDate && at >= toTs(targetDate, $('fTime').value)) {
    err.textContent = 'Der Zwischenstopp muss vor dem Zieldatum liegen.'; return;
  }
  draft.push({ id: uid(), name, at, celebrated: at <= Date.now() });
  $('mName').value = ''; $('mDate').value = ''; $('mTime').value = '00:00';
  renderDraft();
  $('mName').focus();
});
// Enter im Namensfeld fügt den Zwischenstopp hinzu, statt das Formular abzuschicken
['mName', 'mDate', 'mTime'].forEach((id) => $(id).addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('mAdd').click(); }
}));

$('setupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('setupError');
  const title = $('fTitle').value.trim();
  const target = toTs($('fDate').value, $('fTime').value);
  const now = Date.now();

  if (!title) { err.textContent = 'Bitte gib einen Namen für deinen Countdown ein.'; return; }
  if (!Number.isFinite(target)) { err.textContent = 'Bitte gib ein gültiges Zieldatum ein.'; return; }
  if (target <= now) { err.textContent = 'Das Zieldatum muss in der Zukunft liegen.'; return; }
  const late = draft.find((m) => m.at >= target);
  if (late) { err.textContent = `„${late.name}“ liegt nach dem Zieldatum. Bitte entferne oder ändere diesen Zwischenstopp.`; return; }

  const editing = !!state;
  const c = state || { id: uid(), start: now };
  Object.assign(c, { title, target, start: Math.min(c.start, now), milestones: draft.map((m) => ({ ...m })), done: target <= now ? c.done : false });
  if (draftBg) { try { await bgDB.put(c.id, draftBg); bgUrls.delete(c.id); c.bg = true; } catch { showToast('Bild konnte nicht gespeichert werden.'); } }
  else if (draftBg === null) { try { await bgDB.del(c.id); } catch { /* egal */ } bgUrls.delete(c.id); c.bg = false; }
  if (!editing) data.list.push(c);
  save();
  location.hash = `#/cd/${c.id}`;
  if (!editing) showToast('Countdown gestartet! ⏳');
  else route();
});
$('fBg').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { draftBg = await scaleImage(f); renderBgPreview(); } catch { showToast('Dieses Bild kann nicht gelesen werden.'); }
});
$('bgRemove').addEventListener('click', () => { draftBg = null; renderBgPreview(); });

$('cancelSetup').addEventListener('click', () => { history.back(); });
$('deleteCd').addEventListener('click', async () => {
  if (!state || !confirm('Diesen Countdown wirklich löschen?')) return;
  data.list = data.list.filter((x) => x !== state);
  try { await bgDB.del(state.id); } catch { /* egal */ }
  save();
  location.hash = '#/';
});
$('editBtn').addEventListener('click', () => { if (state) location.hash = `#/bearbeiten/${state.id}`; });
$('newBtn').addEventListener('click', () => { location.hash = '#/'; });
$('newCdBtn').addEventListener('click', () => { location.hash = '#/neu'; });
$('backBtn').addEventListener('click', () => { location.hash = '#/'; });
$('region').innerHTML = Object.entries(REGIONS).map(([k, v]) => `<option value="${k}" ${data.region === k ? 'selected' : ''}>${v}</option>`).join('');
$('region').addEventListener('change', (e) => { data.region = e.target.value; ferienCache = null; save(); renderSuggest(); });
$('suggest').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const dates = $('suggest')._dates || [];
  if (b.id === 'holMore') openHolDialog();
  else if (b.dataset.sgadd) { const x = dates.find((d) => d.key === b.dataset.sgadd); if (x) { addFromDate(x); renderTiles(); renderSuggest(); } }
  else if (b.dataset.sgno) { data.dismissed.push(b.dataset.sgno); save(); renderSuggest(); }
});
$('holClose').addEventListener('click', () => $('holDialog').close());
$('holList').addEventListener('click', (e) => {
  if (e.target.id !== 'holAdd') return;
  const dates = $('holList')._dates || [];
  let n = 0;
  document.querySelectorAll('[data-hol]:checked:not(:disabled)').forEach((cb) => { const x = dates.find((d) => d.key === cb.dataset.hol); if (x) { addFromDate(x); n++; } });
  $('holDialog').close();
  if (n) { showToast(`${n} Countdown${n > 1 ? 's' : ''} angelegt`); renderTiles(); renderSuggest(); }
});
$('shareBtn').addEventListener('click', async () => { await drawShare(); $('shareDialog').showModal(); });
$('shareClose').addEventListener('click', () => $('shareDialog').close());
$('shareImg').addEventListener('click', () => $('shareCanvas').toBlob((b) => shareFile(b, 'countdown.png'), 'image/png'));
$('shareLink').addEventListener('click', async () => {
  const url = shareLink();
  if (navigator.share) { try { await navigator.share({ title: state.title, text: `Countdown: ${state.title}`, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); showToast('Link kopiert – jetzt einfügen und verschicken.'); } catch { prompt('Link kopieren:', url); }
});

/* ---------------- Countdown-Logik ---------------- */
function tick() {
  if (!state) { if (!$('listView').hidden) tickTiles(); return; }
  const now = Date.now();
  const left = state.target - now;

  // Erreichte Zwischenstopps feiern (nur einmal)
  let changed = false;
  for (const m of sortedMilestones()) {
    if (!m.celebrated && m.at <= now) {
      m.celebrated = true;
      changed = true;
      celebrate(`🎉 Zwischenstopp erreicht: ${m.name}`, false);
    }
  }
  if (left <= 0 && !state.done) {
    state.done = true;
    changed = true;
    celebrate(`🏁 Ziel erreicht: ${state.title}`, true);
  }
  if (changed) save();

  // Uhr
  const t = split(left);
  $('cdDays').textContent = t.d;
  $('cdHours').textContent = pad(t.h);
  $('cdMinutes').textContent = pad(t.m);
  $('cdSeconds').textContent = pad(t.s);
  $('clock').hidden = left <= 0;
  $('doneBanner').hidden = left > 0;
  document.title = left > 0 ? `${t.d} T ${pad(t.h)}:${pad(t.m)}:${pad(t.s)} – ${state.title}` : `🎉 ${state.title}`;

  // Fortschritt
  const total = state.target - state.start;
  const pct = total > 0 ? Math.min(100, Math.max(0, ((now - state.start) / total) * 100)) : 100;
  $('trackFill').style.width = pct + '%';
  $('cdPercent').textContent = (pct < 10 ? pct.toFixed(1) : Math.floor(pct)).toString().replace('.', ',') + ' %';

  // Nächster Zwischenstopp
  const ms = sortedMilestones();
  const next = ms.find((m) => m.at > now);
  $('nextCard').hidden = !next;
  if (next) {
    $('nextName').textContent = '⭐ ' + next.name;
    $('nextTime').textContent = 'noch ' + durationText(next.at - now);
    $('nextDate').textContent = fmtLong.format(next.at) + ' Uhr';
  }

  renderListIfChanged(ms, next, now);
}

function renderListIfChanged(ms, next, now) {
  const rows = ms.map((m, i) => {
    const status = m.at <= now ? 'reached' : (m === next ? 'next' : 'upcoming');
    const badge = status === 'reached' ? '✓ erreicht' : status === 'next' ? 'als Nächstes' : daysText(m.at - now);
    return { m, i, status, badge };
  });
  const goalBadge = state.target <= now ? '✓ erreicht' : daysText(state.target - now);
  const signature = JSON.stringify([rows.map((r) => [r.m.id, r.m.name, r.m.at, r.status, r.badge]), state.target, goalBadge]);
  if (signature === lastListSignature) return;
  lastListSignature = signature;

  // Markierungen auf dem Fortschrittsbalken
  const total = state.target - state.start;
  const markers = $('trackMarkers');
  markers.innerHTML = '';
  rows.forEach(({ m, status }) => {
    const pos = total > 0 ? Math.min(100, Math.max(0, ((m.at - state.start) / total) * 100)) : 0;
    const el = document.createElement('div');
    el.className = `marker ${status}`;
    el.style.left = pos + '%';
    el.tabIndex = 0;
    el.innerHTML = `${status === 'reached' ? '★' : ''}<span class="tip">${escapeHtml(m.name)} · ${fmtDay.format(m.at)}</span>`;
    el.setAttribute('aria-label', `${m.name}, ${fmtDay.format(m.at)}`);
    markers.appendChild(el);
  });

  // Liste
  const list = $('milestoneList');
  list.innerHTML = '';
  rows.forEach(({ m, i, status, badge }) => {
    const li = document.createElement('li');
    li.className = `ms ${status}`;
    const icon = status === 'reached' ? '★' : status === 'next' ? '⭐' : i + 1;
    li.innerHTML = `
      <div class="ms-dot">${icon}</div>
      <div class="ms-body">
        <div class="ms-name">${escapeHtml(m.name)}</div>
        <div class="ms-meta">${fmtShort.format(m.at)} Uhr</div>
      </div>
      <span class="ms-badge">${badge}</span>
      <button class="btn-icon" aria-label="Zwischenstopp ${escapeHtml(m.name)} löschen">✕</button>`;
    li.querySelector('button').addEventListener('click', () => {
      if (!confirm(`Zwischenstopp „${m.name}“ löschen?`)) return;
      state.milestones = state.milestones.filter((x) => x.id !== m.id);
      save();
      lastListSignature = '';
      tick();
    });
    list.appendChild(li);
  });
  const goal = document.createElement('li');
  goal.className = `ms goal ${state.target <= now ? 'reached' : 'upcoming'}`;
  goal.innerHTML = `
    <div class="ms-dot">🏁</div>
    <div class="ms-body">
      <div class="ms-name">${escapeHtml(state.title)}</div>
      <div class="ms-meta">${fmtShort.format(state.target)} Uhr · Ziel</div>
    </div>
    <span class="ms-badge">${goalBadge}</span>`;
  list.appendChild(goal);
  $('emptyHint').hidden = ms.length > 0;
}

/* ---------------- Schnell-Hinzufügen ---------------- */
const dlg = $('addDialog');
$('quickAddBtn').addEventListener('click', () => {
  $('addForm').reset();
  $('qError').textContent = '';
  const mid = Date.now() + (state.target - Date.now()) / 2;
  $('qDate').value = toDateInput(mid);
  $('qTime').value = '00:00';
  $('qDate').min = toDateInput(state.start);
  $('qDate').max = toDateInput(state.target);
  dlg.showModal();
  $('qName').focus();
});
$('qCancel').addEventListener('click', () => dlg.close());
$('addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('qName').value.trim();
  const at = toTs($('qDate').value, $('qTime').value);
  if (!name) { $('qError').textContent = 'Bitte gib einen Namen ein.'; return; }
  if (!Number.isFinite(at)) { $('qError').textContent = 'Bitte gib ein gültiges Datum ein.'; return; }
  if (at >= state.target) { $('qError').textContent = 'Der Zwischenstopp muss vor dem Ziel liegen.'; return; }
  state.milestones.push({ id: uid(), name, at, celebrated: at <= Date.now() });
  save();
  dlg.close();
  lastListSignature = '';
  tick();
  showToast(`Zwischenstopp „${name}“ hinzugefügt`);
});

/* ---------------- Feiern: Toast + Konfetti ---------------- */
let toastTimer;
function showToast(text, ms = 3500) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

function celebrate(text, big) {
  showToast(text, big ? 8000 : 5000);
  if (navigator.vibrate) navigator.vibrate(big ? [200, 100, 200, 100, 400] : [150, 80, 150]);
  confetti(big ? 260 : 120);
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification('Countdown', { body: text, icon: 'icons/icon-192.png' }); } catch { /* egal */ }
  }
}

function confetti(count) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = $('confetti');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ['#6d5dfc', '#e0559b', '#ffd166', '#3fd39a', '#4cc9f0'];
  const parts = Array.from({ length: count }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * innerWidth * .3,
    y: innerHeight * .35,
    vx: (Math.random() - .5) * 14,
    vy: -Math.random() * 14 - 4,
    r: Math.random() * 6 + 4,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - .5) * .3,
    c: colors[Math.floor(Math.random() * colors.length)]
  }));
  const startT = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts.forEach((p) => {
      p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      ctx.restore();
    });
    if (t - startT < 3500) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(startT);
}

/* ---------------- Installation (PWA) ---------------- */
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
window.addEventListener('appinstalled', () => {
  $('installBtn').hidden = true;
  showToast('App installiert ✓');
});

const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => showToast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline-Modus nicht verfügbar */ });
}

// Nach dem Aufwachen aus dem Hintergrund sofort aktualisieren
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) tick(); });

/* ---------------- Router ---------------- */
function route() {
  const [page, id] = location.hash.replace(/^#\/?/, '').split('/');
  const c = id && data.list.find((x) => x.id === id);
  if (page === 'cd' && c) { state = c; showCountdown(); }
  else if (page === 'bearbeiten' && c) { state = c; showSetup(true); }
  else if (page === 'neu') { state = null; showSetup(false); }
  else showList();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Start ---------------- */
(() => {
  const q = new URLSearchParams(location.search);
  if (q.has('neu')) {
    try {
      const p = JSON.parse(unb64u(q.get('neu')));
      if (p.t && p.d && confirm(`Countdown „${p.t}“ (${fmtDay.format(p.d)}) übernehmen?`)) {
        const c = { id: uid(), title: String(p.t).slice(0, 60), target: +p.d, start: Date.now(), milestones: (p.m || []).map(([name, at]) => ({ id: uid(), name: String(name).slice(0, 50), at: +at, celebrated: +at <= Date.now() })), done: false };
        data.list.push(c); save();
        history.replaceState(null, '', location.pathname + `#/cd/${c.id}`);
      } else history.replaceState(null, '', location.pathname);
    } catch { history.replaceState(null, '', location.pathname); }
  }
  route();
})();
