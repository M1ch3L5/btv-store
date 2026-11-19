'use strict';

/* =========================================================
   Mutmacher – jeden Tag zur gewählten Uhrzeit ein neuer Spruch.
   Die Sprüche laufen ab dem Startdatum der Reihe nach durch:
   373 Sprüche → innerhalb von 373 Tagen keine Wiederholung.
   ========================================================= */

const S = self.SPRUECHE;
const N = S.length;
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { iso, parse, dayDiff, indexFor, unlocked, pad } = MM;

/* ---------------- Zustand ---------------- */
let state = (() => { try { return JSON.parse(localStorage.getItem('mutmacher.v1')) || null; } catch { return null; } })();
function save() {
  try { localStorage.setItem('mutmacher.v1', JSON.stringify(state)); } catch { /* egal */ }
  MM.put('state', state).catch(() => {}); // für den Service Worker
}
if (state) MM.get('state').then((s) => { // Benachrichtigungsstand vom Service Worker übernehmen
  if (s && s.lastNotified && s.lastNotified > (state.lastNotified || '')) { state.lastNotified = s.lastNotified; save(); }
}).catch(() => {});

const fmtDay = (d) => d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
/* Der Spruch des heutigen Tages ist sichtbar, sobald die Uhrzeit erreicht ist (am ersten Tag sofort). */
const todayOpen = (now = new Date()) => unlocked(state, now) || state.start === iso(now);
const dayNo = (d) => dayDiff(parse(state.start), d) + 1; // 1 = erster Tag

/* ---------------- Ansichten ---------------- */
function viewSetup() {
  return `<div class="welcome"><div class="sun">☀️</div>
      <h1>Jeden Tag ein Mutmacher</h1>
      <p class="muted">Ab heute bekommst du jeden Tag einen neuen Aufmunterungsspruch. ${N} Stück, keiner kommt im ganzen Jahr doppelt.</p></div>
    <form class="card" id="setupForm">
      <label class="field">Wann soll dein Spruch kommen?<input type="time" name="time" value="07:30" required></label>
      <button class="btn btn-primary btn-block">Los geht’s</button>
    </form>
    <p class="muted small center">Alles bleibt auf deinem Gerät.</p>`;
}

function quoteCard(d, idx, label) {
  const fav = state.favs.includes(idx);
  return `<section class="quote">
      <div class="date">${esc(label || fmtDay(d))}</div>
      <blockquote>${esc(S[idx])}</blockquote>
      <div class="meta"><span>Tag ${dayNo(d)}</span>
        <span><button class="icon-btn" data-share="${idx}" aria-label="Teilen">📤</button>
        <button class="icon-btn" data-fav="${idx}" aria-pressed="${fav}" aria-label="${fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'}">${fav ? '❤️' : '🤍'}</button></span></div>
    </section>`;
}

function viewToday() {
  const now = new Date();
  const seen = Math.min(N, dayNo(now) - (todayOpen(now) ? 0 : 1));
  const progress = `<div class="count"><span>${seen} von ${N} Sprüchen</span><div class="bar"><div style="width:${seen / N * 100}%"></div></div></div>`;
  if (todayOpen(now)) {
    return quoteCard(now, indexFor(state, now)) + progress +
      `<p class="muted small center">Morgen um ${esc(state.time)} Uhr wartet ein neuer Spruch auf dich.</p>`;
  }
  const [h, m] = state.time.split(':').map(Number);
  const at = new Date(now); at.setHours(h, m, 0, 0);
  const mins = Math.max(1, Math.ceil((at - now) / 60000));
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  return `<section class="card waiting">
      <p class="muted">Dein neuer Spruch kommt um</p>
      <div class="clock">${esc(state.time)}</div>
      <p class="muted small">noch ${mins >= 60 ? `${Math.floor(mins / 60)} Std. ${mins % 60} Min.` : `${mins} Min.`}</p>
    </section>
    ${dayNo(yesterday) >= 1 ? quoteCard(yesterday, indexFor(state, yesterday), 'Gestern') : ''}
    ${progress}`;
}

let collFilter = 'alle';
function viewCollection() {
  const now = new Date();
  const days = [];
  const last = todayOpen(now) ? 0 : 1;
  for (let k = last; k < Math.min(dayNo(now), N); k++) {
    const d = new Date(now); d.setDate(now.getDate() - k);
    days.push(d);
  }
  const items = days.map((d) => ({ d, idx: indexFor(state, d) }))
    .filter((x) => collFilter === 'alle' || state.favs.includes(x.idx));
  return `<h1>Deine Sammlung</h1>
    <div class="seg"><button data-filter="alle" aria-pressed="${collFilter === 'alle'}">Alle bisherigen</button>
      <button data-filter="favs" aria-pressed="${collFilter === 'favs'}">❤️ Favoriten (${state.favs.length})</button></div>
    <section class="card">${items.length ? items.map(({ d, idx }) => {
      const fav = state.favs.includes(idx);
      return `<div class="entry"><p>${esc(S[idx])}<small>${esc(fmtDay(d))}</small></p>
        <button class="icon-btn" data-fav="${idx}" aria-pressed="${fav}" aria-label="Favorit">${fav ? '❤️' : '🤍'}</button></div>`;
    }).join('') : `<p class="muted">${collFilter === 'favs' ? 'Tippe auf das Herz bei einem Spruch, um ihn hier zu sammeln.' : 'Hier erscheinen alle Sprüche, die du schon bekommen hast.'}</p>`}</section>
    <p class="muted small center">Kommende Sprüche bleiben eine Überraschung.</p>`;
}

function viewSettings() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const notifyText = perm === 'unsupported'
    ? 'Dieser Browser unterstützt keine Benachrichtigungen. Nutze den Kalender unten.'
    : state.notify && perm === 'granted' ? '<span class="ok">✓ Benachrichtigungen sind an.</span>'
      : perm === 'denied' ? 'Benachrichtigungen sind in den Browser-Einstellungen blockiert.' : 'Benachrichtigungen sind aus.';
  return `<h1>Einstellungen</h1>
    <form class="card" id="timeForm">
      <label class="field">Uhrzeit für deinen täglichen Spruch<input type="time" name="time" value="${esc(state.time)}" required></label>
      <button class="btn btn-soft btn-block">Uhrzeit speichern</button>
    </form>

    <section class="card">
      <h2>📅 Zuverlässige Erinnerung über den Kalender</h2>
      <p class="small">Am sichersten kommt dein Spruch pünktlich, wenn du ihn in deinen Kalender übernimmst: Jeder Tag bekommt einen Termin um ${esc(state.time)} Uhr mit dem Spruch als Titel und einer Erinnerung. Das funktioniert auf jedem Handy, auch ohne Internet und ohne dass die App offen ist.</p>
      <button class="btn btn-primary btn-block" data-action="ics">Kalender-Datei herunterladen (${N} Tage)</button>
      <ol class="steps">
        <li><b>iPhone:</b> Datei in Safari öffnen → „Alle hinzufügen“ → Kalender wählen.</li>
        <li><b>Android:</b> Datei mit dem Kalender des Handys öffnen (z.&nbsp;B. Samsung Kalender). Beim Google Kalender: am Computer unter calendar.google.com → Einstellungen → Importieren.</li>
      </ol>
      <p class="muted small">Tipp: Lege dafür einen eigenen Kalender „Mutmacher“ an, dann kannst du die Termine bei Bedarf mit einem Klick wieder entfernen. Nach einer Änderung der Uhrzeit die Datei neu laden.</p>
    </section>

    <section class="card">
      <h2>🔔 Benachrichtigung</h2>
      <p class="small">${notifyText}</p>
      ${perm !== 'unsupported' && !(state.notify && perm === 'granted') && perm !== 'denied' ? '<button class="btn btn-soft btn-block" data-action="notify">Benachrichtigungen erlauben</button>' : ''}
      ${state.notify && perm === 'granted' ? '<button class="btn btn-soft btn-block" data-action="notify-off">Benachrichtigungen ausschalten</button>' : ''}
      <p class="muted small" id="bgInfo">Ohne eigenen Server kann eine Web-App keine pünktliche Benachrichtigung garantieren. Sie kommt, wenn die App zur Uhrzeit geöffnet ist, und auf Android (Chrome, installierte App) zusätzlich gelegentlich im Hintergrund. Für eine pünktliche Erinnerung jeden Tag nutze den Kalender.</p>
    </section>

    <section class="card">
      <h2>Über die App</h2>
      <p class="small">Du hast am ${esc(parse(state.start).toLocaleDateString('de-DE'))} angefangen. Die ${N} Sprüche kommen der Reihe nach, keiner doppelt. Nach ${N} Tagen beginnt die Reihe von vorn.</p>
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

/* ---------------- Router ---------------- */
function route() {
  const page = location.hash.replace(/^#\/?/, '');
  document.querySelector('.tabbar').hidden = !state;
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === page));
  view.innerHTML = !state ? viewSetup()
    : page === 'sammlung' ? viewCollection()
      : page === 'einstellungen' ? viewSettings() : viewToday();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
view.addEventListener('submit', (e) => {
  e.preventDefault();
  const time = new FormData(e.target).get('time');
  if (e.target.id === 'setupForm') {
    state = { time, start: iso(new Date()), favs: [], notify: false, lastNotified: iso(new Date()) };
    save();
    location.hash = '#/';
    route();
  } else if (e.target.id === 'timeForm') {
    state.time = time;
    save();
    toast(`Gespeichert: täglich um ${time} Uhr`);
    route();
  }
});

view.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.fav) {
    const i = +t.dataset.fav;
    state.favs = state.favs.includes(i) ? state.favs.filter((x) => x !== i) : [...state.favs, i];
    save(); route();
  } else if (t.dataset.share) {
    const text = S[+t.dataset.share];
    try {
      if (navigator.share) await navigator.share({ text: `„${text}“` });
      else { await navigator.clipboard.writeText(text); toast('Spruch kopiert'); }
    } catch { /* abgebrochen */ }
  } else if (t.dataset.filter) {
    collFilter = t.dataset.filter; route();
  } else if (t.dataset.action === 'ics') {
    downloadIcs();
  } else if (t.dataset.action === 'notify') {
    const p = await Notification.requestPermission();
    state.notify = p === 'granted';
    save();
    if (state.notify) { await registerPeriodic(); toast('Benachrichtigungen sind an'); }
    route();
  } else if (t.dataset.action === 'notify-off') {
    state.notify = false; save(); route();
  }
});

/* ---------------- Kalender-Datei (.ics) ---------------- */
function icsEscape(s) { return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
function fold(line) { // Zeilen nach RFC 5545 auf höchstens 75 Bytes umbrechen
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}
function downloadIcs() {
  const now = new Date();
  const first = new Date(now);
  if (todayOpen(now)) first.setDate(first.getDate() + 1); // heutiger Spruch ist schon da
  const [h, m] = state.time.split(':').map(Number);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mutmacher PWA//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Mutmacher'];
  for (let k = 0; k < N; k++) {
    const d = new Date(first); d.setDate(first.getDate() + k);
    const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const t = `${pad(h)}${pad(m)}00`;
    const text = S[indexFor(state, d)];
    lines.push('BEGIN:VEVENT', `UID:mutmacher-${ymd}@pwa-store`, `DTSTAMP:${stamp}`,
      `DTSTART:${ymd}T${t}`, 'DURATION:PT5M', fold(`SUMMARY:☀️ ${icsEscape(text)}`),
      fold(`DESCRIPTION:${icsEscape('Dein Mutmacher für heute: ' + text)}`), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${icsEscape(text)}`), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mutmacher.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Kalender-Datei wird heruntergeladen');
}

/* ---------------- Benachrichtigungen ---------------- */
async function registerPeriodic() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) {
      const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
      if (st.state === 'granted') await reg.periodicSync.register('mutmacher-daily', { minInterval: 3 * 36e5 });
    }
  } catch { /* nicht unterstützt */ }
}
/* Solange die App offen ist: jede halbe Minute prüfen, ob der neue Spruch fällig ist */
let wasOpen = state ? todayOpen() : false;
setInterval(async () => {
  if (!state) return;
  const open = todayOpen();
  if (open !== wasOpen) { wasOpen = open; if (!location.hash.includes('einstellungen')) route(); }
  if (open && state.notify && 'Notification' in window && Notification.permission === 'granted' && state.lastNotified !== iso(new Date())) {
    try {
      const reg = await navigator.serviceWorker.ready;
      reg.active && reg.active.postMessage('check');
      state.lastNotified = iso(new Date());
      try { localStorage.setItem('mutmacher.v1', JSON.stringify(state)); } catch { /* egal */ }
    } catch { /* egal */ }
  }
}, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state) route(); });

let toastTimer;
function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Installation & Start ---------------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(() => { if (state && state.notify) registerPeriodic(); }).catch(() => {});
}
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
route();
