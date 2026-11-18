'use strict';

/* =========================================================
   Countdown – mit Zwischenstopps
   Alle Daten bleiben lokal auf dem Gerät (localStorage).
   ========================================================= */

const STORAGE_KEY = 'countdown.v1';
const $ = (id) => document.getElementById(id);

const fmtLong = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const fmtShort = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const fmtDay = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', year: 'numeric' });

let state = load();     // aktiver Countdown oder null
let draft = [];         // Zwischenstopps im Einrichtungsformular
let timer = null;
let lastListSignature = '';

/* ---------------- Speicher ---------------- */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Speicher nicht verfügbar */ }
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
function showSetup(editing) {
  stopTimer();
  $('countdownView').hidden = true;
  $('setupView').hidden = false;
  $('editBtn').hidden = true;
  $('cancelSetup').hidden = !editing;
  $('deleteCd').hidden = !editing;
  $('setupTitle').textContent = editing ? 'Countdown bearbeiten' : 'Neuer Countdown';
  $('setupError').textContent = '';
  $('mError').textContent = '';

  if (editing && state) {
    $('fTitle').value = state.title;
    $('fDate').value = toDateInput(state.target);
    $('fTime').value = toTimeInput(state.target);
    draft = state.milestones.map((m) => ({ ...m }));
  } else {
    $('setupForm').reset();
    $('fTime').value = '00:00';
    draft = [];
  }
  $('mTime').value = '00:00';
  $('fDate').min = toDateInput(Date.now());
  renderDraft();
  document.title = 'Countdown';
}

function showCountdown() {
  $('setupView').hidden = true;
  $('countdownView').hidden = false;
  $('editBtn').hidden = false;
  $('cdTitle').textContent = state.title;
  $('cdDateLabel').textContent = fmtLong.format(state.target) + ' Uhr';
  $('startLabel').textContent = 'Start: ' + fmtDay.format(state.start);
  $('endLabel').textContent = 'Ziel: ' + fmtDay.format(state.target);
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

$('setupForm').addEventListener('submit', (e) => {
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

  const editing = !$('cancelSetup').hidden && state;
  state = {
    title,
    target,
    start: editing ? Math.min(state.start, now) : now,
    milestones: draft.map((m) => ({ ...m })),
    done: false
  };
  save();
  showCountdown();
  if (!editing) showToast('Countdown gestartet! ⏳');
});

$('cancelSetup').addEventListener('click', () => { if (state) showCountdown(); });
$('deleteCd').addEventListener('click', () => {
  if (!confirm('Diesen Countdown wirklich löschen?')) return;
  state = null;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* egal */ }
  showSetup(false);
});
$('editBtn').addEventListener('click', () => showSetup(true));
$('newBtn').addEventListener('click', () => {
  state = null;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* egal */ }
  showSetup(false);
});

/* ---------------- Countdown-Logik ---------------- */
function tick() {
  if (!state) return;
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

/* ---------------- Start ---------------- */
if (state) showCountdown();
else showSetup(false);
