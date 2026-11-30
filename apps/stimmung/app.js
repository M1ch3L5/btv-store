'use strict';

/* =========================================================
   Stimmungstagebuch
   – einmal am Tag die Stimmung (1–5) mit Stichworten und Notiz festhalten
   – Verlauf über 7 Tage, 30 Tage und 12 Monate, Kalender, Einflüsse
   – aufmunternde Nachricht, wenn mehrere Tage in Folge über dem Grenzwert liegen
   Alle Daten bleiben auf dem Gerät (localStorage).
   ========================================================= */

const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => iso(new Date());
const fmt1 = (n) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtDay = (s, opts = { weekday: 'long', day: 'numeric', month: 'long' }) => parse(s).toLocaleDateString('de-DE', opts);

const MOODS = [
  { v: 1, e: '😞', l: 'Sehr schlecht' },
  { v: 2, e: '🙁', l: 'Schlecht' },
  { v: 3, e: '😐', l: 'Okay' },
  { v: 4, e: '🙂', l: 'Gut' },
  { v: 5, e: '😄', l: 'Sehr gut' }
];
const mood = (v) => MOODS[Math.min(5, Math.max(1, Math.round(v))) - 1];
const TAGS = ['😴 Gut geschlafen', '🏃 Bewegung', '👫 Freunde', '👨‍👩‍👧 Familie', '💼 Arbeit/Schule', '🌳 Natur', '☀️ Sonne',
  '🛋️ Erholung', '🎨 Hobby', '😣 Stress', '🤒 Krank', '🌧️ Trübes Wetter'];

/* ---------------- Zustand ---------------- */
const KEY = 'stimmung.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.entries = state.entries || {};
state.settings = { threshold: 4, streak: 3, reminder: '20:00', ...(state.settings || {}) };
state.celebrated = state.celebrated || {};
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Speichern nicht möglich'); } }

/* ---------------- Serien ---------------- */
/* Anzahl Tage in Folge (bis einschließlich "end"), für die test(eintrag) gilt */
function runBack(end, test) {
  let n = 0, d = parse(end);
  while (state.entries[iso(d)] && test(state.entries[iso(d)])) { n++; d = addDays(d, -1); }
  return { n, start: iso(addDays(d, 1)) };
}
const goodRun = (end) => runBack(end, (e) => e.m >= state.settings.threshold);
const lowRun = (end) => runBack(end, (e) => e.m <= 2);
const entryRun = (end) => runBack(end, () => true);

/* ---------------- Aufmunternde Nachrichten ---------------- */
const CHEERS = {
  first: [
    { t: 'Es läuft richtig gut!', m: 'Schon {n} Tage in Folge geht es dir gut. Das ist kein Zufall: Du machst offenbar vieles richtig.' },
    { t: 'Was für eine schöne Serie!', m: '{n} gute Tage hintereinander! Gönn dir einen Moment, um das bewusst zu genießen.' },
    { t: 'Dir geht es wirklich gut!', m: 'Deine Einträge zeigen es: {n} Tage in Folge mit guter Stimmung. Merk dir, was dir gerade guttut.' },
    { t: 'Sonnige Zeiten!', m: '{n} Tage am Stück gute Laune. Das darfst du feiern!' }
  ],
  week: [
    { t: 'Eine ganze Woche voller guter Tage!', m: '{n} Tage in Folge geht es dir gut. Schau mal in deine Stichworte: Was hat dazu beigetragen?' },
    { t: 'Du bist auf einem richtig guten Weg!', m: 'Seit {n} Tagen liegst du stabil im grünen Bereich. Das ist eine tolle Leistung, auch wenn es sich vielleicht leicht anfühlt.' },
    { t: 'Wow, {n} gute Tage!', m: 'So eine Serie ist etwas Besonderes. Halte fest, was dich gerade trägt, dann kannst du in schwereren Zeiten darauf zurückgreifen.' }
  ],
  long: [
    { t: 'Großartig!', m: '{n} Tage in Folge mit guter Stimmung. Dir geht es schon richtig gut, und das sieht man.' },
    { t: 'Was für eine Zeit!', m: 'Seit {n} Tagen geht es dir gut. Erzähl doch jemandem davon. Gute Laune ist ansteckend.' },
    { t: 'Einfach stark!', m: '{n} gute Tage am Stück. Du darfst richtig stolz auf diese Zeit sein.' }
  ]
};
const EMOJI = ['🎉', '🌟', '☀️', '🥳', '💪', '🌈'];

/* Nach dem Speichern prüfen: Ist eine neue Etappe der guten Serie erreicht? */
function checkCheer(date) {
  if (date !== today()) return; // nur für den heutigen Eintrag
  const { n, start } = goodRun(date);
  const N = state.settings.streak;
  if (n < N) return;
  const milestone = n === N || (n > N && n % 7 === 0);
  const done = state.celebrated[start] || 0;
  if (!milestone || done >= n) return;
  state.celebrated[start] = n;
  save();
  const pool = n >= 14 ? CHEERS.long : n >= 7 ? CHEERS.week : CHEERS.first;
  const c = pool[(n + start.length + Number(start.slice(-2))) % pool.length];
  cheer(c.t.replace('{n}', n), c.m.replace('{n}', n), EMOJI[n % EMOJI.length]);
}
function cheer(title, text, emoji) {
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="burst" aria-hidden="true">${emoji}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>
    <form method="dialog"><button class="btn btn-primary btn-block">Danke! 😊</button></form>`;
  dlg.showModal();
  confetti();
}
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#2a78d6', '#ffd166', '#8fb8ea', '#f0a19f', '#5bc0a8'];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.6 + 's';
    p.style.animationDuration = 2 + Math.random() * 1.4 + 's';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4200);
}

/* ---------------- Ansicht: Heute / Eintrag ---------------- */
let draft = null;
function viewEntry(date) {
  const e = state.entries[date];
  if (!draft || draft.date !== date) draft = { date, m: e ? e.m : 0, tags: e ? [...e.tags] : [], note: e ? e.note : '', people: e && e.people ? [...e.people] : [], ...Object.fromEntries(Object.keys(FACTORS).map((k) => [k, e && e[k] != null ? e[k] : null])) };
  const isToday = date === today();
  return `<section class="card">
      <div class="date-line"><span class="muted small">${isToday ? 'Heute, ' : ''}${esc(fmtDay(date))}</span>
        <input type="date" id="pickDate" value="${date}" max="${today()}" aria-label="Anderen Tag wählen"></div>
      <p class="question">${isToday ? 'Wie geht es dir heute?' : 'Wie ging es dir an diesem Tag?'}</p>
      <div class="moods" role="group" aria-label="Stimmung">${MOODS.map((m) => `
        <button class="mood" data-mood="${m.v}" aria-pressed="${draft.m === m.v}"><span class="e" aria-hidden="true">${m.e}</span><span class="l">${m.l}</span></button>`).join('')}</div>
      <p class="label">Was hat deinen Tag geprägt? <span class="muted small">(optional)</span></p>
      <div class="tags">${allTags().map((t) => `<button class="tagbtn" data-tag="${esc(t)}" aria-pressed="${draft.tags.includes(t)}">${esc(t)}</button>`).join('')}</div>
      ${factorInputs(draft)}
      <p class="label">Notiz <span class="muted small">(optional)</span></p>
      <textarea id="note" maxlength="1000" placeholder="Was war heute los? Was hat dir gutgetan?">${esc(draft.note)}</textarea>
      <div class="btn-row" style="margin-top:14px">
        ${e && isToday ? '<a class="btn btn-soft" href="#/">Abbrechen</a>' : ''}
        <button class="btn btn-primary" data-action="save" ${draft.m ? '' : 'disabled'}>${e ? 'Änderung speichern' : 'Speichern'}</button>
      </div>
      ${e ? '<p class="center small" style="margin:12px 0 0"><button class="btn btn-soft" data-action="delete" style="padding:6px 14px">Eintrag löschen</button></p>' : ''}
    </section>`;
}

function weekStrip() {
  const days = [];
  for (let k = 6; k >= 0; k--) days.push(iso(addDays(new Date(), -k)));
  return `<div class="week">${days.map((d) => {
    const e = state.entries[d];
    return `<div><div class="d">${parse(d).toLocaleDateString('de-DE', { weekday: 'short' })}</div>
      <a class="c ${e ? 'm' + e.m : ''}" href="#/eintrag/${d}" title="${esc(fmtDay(d))}${e ? ': ' + mood(e.m).l : ''}" style="text-decoration:none">${e ? mood(e.m).e : '·'}</a></div>`;
  }).join('')}</div>`;
}

function viewToday() {
  const t = today();
  const e = state.entries[t];
  if (!e) return viewEntry(t) + (Object.keys(state.entries).length ? `<section class="card"><h2>Deine letzten 7 Tage</h2>${weekStrip()}</section>` : intro());
  const good = goodRun(t).n, streak = entryRun(t).n, low = lowRun(t).n;
  const m = mood(e.m);
  const care = low >= 3 ? `<section class="card care"><h2>💙 Ein paar schwere Tage</h2>
      <p>Deine letzten ${low} Einträge waren eher trüb. Das ist in Ordnung und geht vorbei. Vielleicht hilft es, mit jemandem zu reden, dem du vertraust.</p>
      <p class="small muted">Wenn es dir sehr schlecht geht, ist die TelefonSeelsorge rund um die Uhr kostenlos und anonym erreichbar: <a href="tel:08001110111">0800 111 0 111</a> oder <a href="tel:08001110222">0800 111 0 222</a>. Im Notfall: <a href="tel:112">112</a>.</p></section>` : '';
  const N = state.settings.streak;
  return `<section class="card">
      <div class="done"><div class="big" aria-hidden="true">${m.e}</div>
        <div><p class="muted small" style="margin:0">Heute eingetragen</p><h2 style="margin:2px 0">${esc(m.l)}</h2>
          ${e.tags.length ? `<p class="small" style="margin:0">${e.tags.map(esc).join(' · ')}</p>` : ''}
          ${factorSummary(e)}</div></div>
      ${e.note ? `<p class="small" style="margin-top:12px;white-space:pre-wrap">${esc(e.note)}</p>` : ''}
      <a class="btn btn-soft btn-block" href="#/eintrag/${t}" style="margin-top:10px">Bearbeiten</a>
    </section>
    <section class="card">
      <div class="streak">
        <div class="stat"><b>${good}</b><span>gute Tage in Folge</span></div>
        <div class="stat"><b>${streak}</b><span>Tage in Folge eingetragen</span></div>
      </div>
      ${good > 0 && good < N ? `<p class="small muted" style="margin:10px 0 0">Noch ${N - good} gute${N - good === 1 ? 'r Tag' : ' Tage'} bis zu deiner Serie.</p>` : ''}
    </section>
    ${care}
    <section class="card"><h2>Deine letzten 7 Tage</h2>${weekStrip()}</section>
    <p class="center small muted">Bis morgen! Ein Eintrag pro Tag reicht.</p>`;
}
function intro() {
  return `<section class="card"><h2>So funktioniert’s</h2><ul class="small">
    <li>Trag einmal am Tag ein, wie es dir geht. Das dauert nur ein paar Sekunden.</li>
    <li>Unter „Verlauf“ siehst du deine Stimmung über Tage, Wochen und Monate und was dir guttut.</li>
    <li>Hast du ${state.settings.streak} Tage in Folge gute Laune, gibt es eine kleine Überraschung. 🎉</li>
    <li>Alles bleibt nur auf deinem Gerät.</li></ul></section>`;
}

/* ---------------- Ansicht: Verlauf ---------------- */
let range = '30';
let calMonth = null;

function series(rng) {
  const now = new Date();
  if (rng === '365') {
    const pts = [];
    for (let k = 11; k >= 0; k--) {
      const first = new Date(now.getFullYear(), now.getMonth() - k, 1);
      const key = `${first.getFullYear()}-${pad(first.getMonth() + 1)}`;
      const vals = Object.entries(state.entries).filter(([d]) => d.startsWith(key)).map(([, e]) => e.m);
      pts.push({ key, label: first.toLocaleDateString('de-DE', { month: 'short' }), full: first.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }),
        v: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, n: vals.length });
    }
    return pts;
  }
  const n = +rng, pts = [];
  for (let k = n - 1; k >= 0; k--) {
    const d = iso(addDays(now, -k));
    const e = state.entries[d];
    pts.push({ key: d, label: parse(d).toLocaleDateString('de-DE', n <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'numeric' }),
      full: fmtDay(d), v: e ? e.m : null, n: e ? 1 : 0, tags: e ? e.tags : [] });
  }
  return pts;
}

/* Diagramm in der echten Breite zeichnen, damit Schrift und Punkte auf dem Handy lesbar bleiben */
const chartW = () => Math.max(300, Math.min(640, (view.clientWidth || 360) - 36));
function chart(pts, rng) {
  const W = chartW(), H = 220, L = 34, R = 10, T = 12, B = 26;
  const iw = W - L - R, ih = H - T - B;
  const x = (i) => L + (pts.length === 1 ? iw / 2 : i * iw / (pts.length - 1));
  const y = (v) => T + (5 - v) / 4 * ih;
  let grid = '';
  for (let v = 1; v <= 5; v++) grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end" style="font-size:15px">${mood(v).e}</text>`;
  const thr = state.settings.threshold;
  grid += `<line class="thr" x1="${L}" x2="${W - R}" y1="${y(thr)}" y2="${y(thr)}"/>`;
  // Linie mit Lücken an Tagen ohne Eintrag
  let d = '', pen = false;
  pts.forEach((p, i) => { if (p.v === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`; pen = true; });
  const step = Math.ceil(pts.length / Math.max(4, Math.min(rng === '30' ? 6 : 12, Math.floor(W / 52))));
  const labels = pts.map((p, i) => (i % step === 0 || i === pts.length - 1) && !(i !== pts.length - 1 && pts.length - 1 - i < step / 2)
    ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(p.label)}</text>` : '').join('');
  const r = pts.length > 40 ? 3 : 4;
  const dots = pts.map((p, i) => p.v === null ? '' : `<circle class="pt" cx="${x(i)}" cy="${y(p.v)}" r="${r}" fill="var(--m${Math.round(p.v)})"/>`).join('');
  return `<svg class="chart" id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stimmungsverlauf">
      ${grid}<path class="ln" d="${d}"/>${dots}${labels}
      <line class="cross" id="cross" x1="0" x2="0" y1="${T}" y2="${T + ih}" visibility="hidden"/>
      <rect id="hit" x="${L}" y="0" width="${iw}" height="${H}" fill="transparent"/>
    </svg>`;
}

function viewHistory() {
  const pts = series(range);
  const vals = pts.filter((p) => p.v !== null);
  const days = range === '365'
    ? Object.keys(state.entries).filter((d) => d >= iso(new Date(new Date().getFullYear(), new Date().getMonth() - 11, 1)))
    : pts.filter((p) => p.v !== null).map((p) => p.key);
  const avg = days.length ? days.reduce((a, d) => a + state.entries[d].m, 0) / days.length : null;
  const goodShare = days.length ? Math.round(days.filter((d) => state.entries[d].m >= state.settings.threshold).length / days.length * 100) : 0;
  // längste gute Serie im Zeitraum
  let best = 0, cur = 0;
  const all = range === '365' ? 366 : +range;
  for (let k = all - 1; k >= 0; k--) {
    const e = state.entries[iso(addDays(new Date(), -k))];
    cur = e && e.m >= state.settings.threshold ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  const rangeName = { 7: '7 Tage', 30: '30 Tage', 365: '12 Monate' }[range];
  return `<h1>Verlauf</h1>
    <div class="seg" role="group" aria-label="Zeitraum">${[['7', '7 Tage'], ['30', '30 Tage'], ['365', '12 Monate']].map(([v, l]) => `<button data-range="${v}" aria-pressed="${range === v}">${l}</button>`).join('')}</div>
    <div class="stats">
      <div class="stat"><b>${avg === null ? '–' : `${mood(avg).e} ${fmt1(avg)}`}</b><span>Durchschnitt</span></div>
      <div class="stat"><b>${goodShare} %</b><span>gute Tage</span></div>
      <div class="stat"><b>${best}</b><span>längste gute Serie</span></div>
    </div>
    <section class="card">
      <h2>Stimmung · letzte ${rangeName}${range === '365' ? ' (Monatsdurchschnitt)' : ''}</h2>
      ${vals.length ? chart(pts, range) : '<p class="muted">Für diesen Zeitraum gibt es noch keine Einträge.</p>'}
      <div class="legend-scale"><span>– – Grenze für „gute Tage“ (${esc(mood(state.settings.threshold).l)} und besser)</span></div>
    </section>
    ${calendar()}
    <a class="card pix-teaser" href="#/jahr"><div><h2 style="margin:0 0 4px">🟩 Jahr in Pixeln</h2><p class="muted small" style="margin:0">Dein ganzes Jahr auf einen Blick, Tag für Tag.</p></div>${pixels(new Date().getFullYear(), true)}</a>
    ${correlations(days)}
    ${influences(days, avg)}
    <a class="btn btn-soft btn-block" href="#/bericht" style="margin:0 0 14px">🖨️ Bericht als PDF · 📊 Export</a>
    ${entryList(days)}`;
}

function calendar() {
  const now = new Date();
  calMonth = calMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7; // Montag zuerst
  const len = new Date(y, m + 1, 0).getDate();
  let cells = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => `<div class="wd">${d}</div>`).join('');
  for (let i = 0; i < offset; i++) cells += '<div></div>';
  for (let d = 1; d <= len; d++) {
    const key = `${y}-${pad(m + 1)}-${pad(d)}`;
    const e = state.entries[key];
    const fut = key > today();
    const tip = `${fmtDay(key)}: ${e ? `${mood(e.m).e} ${mood(e.m).l}` : 'kein Eintrag'}`;
    cells += `<button class="day ${e ? 'has m' + e.m : ''} ${key === today() ? 'today' : ''} ${fut ? 'future' : ''}" ${fut ? 'disabled' : `data-day="${key}"`} data-tip="${esc(tip)}" aria-label="${esc(tip)}">${d}</button>`;
  }
  const isCur = y === now.getFullYear() && m === now.getMonth();
  return `<section class="card">
    <div class="cal-head"><button data-cal="-1" aria-label="Vorheriger Monat">‹</button>
      <h2 style="margin:0">${first.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h2>
      <button data-cal="1" aria-label="Nächster Monat" ${isCur ? 'disabled style="opacity:.3"' : ''}>›</button></div>
    <div class="cal">${cells}</div>
    <div class="legend-scale">${MOODS.map((md) => `<span><i class="m${md.v}"></i>${md.e} ${md.l}</span>`).join('')}</div>
    <p class="muted small" style="margin:8px 0 0">Tippe auf einen Tag, um ihn einzutragen oder zu ändern.</p>
  </section>`;
}

function influences(days, avg) {
  if (days.length < 5) return '';
  const tags = influenceRows(days, allTags(), 'tags');
  const ppl = influenceRows(days, PEOPLE, 'people');
  if (!tags.length && !ppl.length) return '';
  return `<section class="card bars"><h2>Was dir guttut</h2>
    <p class="muted small">Ø Stimmung an Tagen mit dem Stichwort (insgesamt Ø ${fmt1(avg)}) und der Unterschied zu Tagen ohne.</p>
    ${influenceHtml(tags)}
    ${ppl.length ? `<h3 class="sub">👥 Menschen</h3>${influenceHtml(ppl)}` : ''}
    <p class="muted small" style="margin:6px 0 0">Zusammenhänge, keine Beweise: Ein Stichwort an guten Tagen heißt nicht automatisch, dass es die Ursache ist.</p>
  </section>`;
}
function factorSummary(e) {
  const fx = [e.sleep != null && `😴 ${fmtH(e.sleep)}`, e.move != null && `🏃 ${e.move ? e.move + ' Min.' : 'keine'}`, e.energy && `⚡ ${FACTORS.energy.scale[e.energy - 1]}`,
    e.stress && `😣 ${FACTORS.stress.scale[e.stress - 1]}`, e.screen != null && `📱 ${fmtH(e.screen)}`, ...(e.people || [])].filter(Boolean);
  return fx.length ? `<p class="small muted" style="margin:2px 0 0">${fx.map(esc).join(' · ')}</p>` : '';
}

function entryList(days) {
  if (!days.length) return '';
  const list = [...days].sort().reverse().slice(0, 60);
  return `<section class="card entries"><h2>Einträge</h2>${list.map((d) => {
    const e = state.entries[d];
    return `<a class="e" href="#/eintrag/${d}" style="color:inherit;text-decoration:none"><span class="em" aria-hidden="true">${mood(e.m).e}</span>
      <div><b>${esc(mood(e.m).l)}</b><small>${esc(fmtDay(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))}${e.tags.length ? ' · ' + e.tags.map(esc).join(', ') : ''}</small>
      ${factorSummary(e)}${e.note ? `<div class="note">${esc(e.note)}</div>` : ''}</div></a>`;
  }).join('')}${days.length > 60 ? '<p class="muted small">Ältere Einträge findest du im Kalender oder im Export.</p>' : ''}</section>`;
}

/* Tooltip für Diagramm und Kalender */
function showTip(text, cx, cy) {
  const t = $('tip');
  t.textContent = text;
  t.hidden = false;
  const w = t.offsetWidth;
  t.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, cx - w / 2)) + 'px';
  t.style.top = Math.max(8, cy - t.offsetHeight - 14) + 'px';
}
const hideTip = () => { $('tip').hidden = true; const c = $('cross'); if (c) c.setAttribute('visibility', 'hidden'); };
function bindChart() {
  const svg = $('chart');
  if (!svg) return;
  const pts = series(range);
  const W = +svg.viewBox.baseVal.width, L = 34, R = 10, iw = W - L - R;
  const move = (ev) => {
    const box = svg.getBoundingClientRect();
    const sx = (ev.clientX - box.left) / box.width * W;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((sx - L) / iw * (pts.length - 1))));
    const p = pts[i];
    const px = L + i * iw / (pts.length - 1);
    const cross = $('cross');
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    const txt = p.v === null ? `${p.full}: kein Eintrag`
      : range === '365' ? `${p.full}: Ø ${fmt1(p.v)} ${mood(p.v).e} (${p.n} Einträge)`
        : `${p.full}: ${mood(p.v).e} ${mood(p.v).l}${p.tags && p.tags.length ? ' · ' + p.tags.join(', ') : ''}`;
    showTip(txt, box.left + px / W * box.width, box.top + 10);
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', hideTip);
}

/* ---------------- Ansicht: Einstellungen ---------------- */
function viewSettings() {
  const s = state.settings;
  const n = Object.keys(state.entries).length;
  return `<h1>Einstellungen</h1>
    <section class="card">
      <h2>🎉 Aufmunternde Nachricht</h2>
      <p class="small muted">Du bekommst eine Nachricht, wenn du mehrere Tage in Folge eine gute Stimmung einträgst, und danach jede weitere Woche der Serie.</p>
      <label class="row"><span>Gute Stimmung ab</span>
        <select id="setThr">${[3, 4, 5].map((v) => `<option value="${v}" ${s.threshold === v ? 'selected' : ''}>${mood(v).e} ${mood(v).l}</option>`).join('')}</select></label>
      <label class="row"><span>Tage in Folge</span>
        <select id="setStreak">${[2, 3, 4, 5, 7].map((v) => `<option value="${v}" ${s.streak === v ? 'selected' : ''}>${v} Tage</option>`).join('')}</select></label>
    </section>
    <section class="card">
      <h2>📋 Was möchtest du erfassen?</h2>
      <p class="small muted">Zusätzliche Angaben machen die Zusammenhänge im Verlauf aussagekräftiger. Alles bleibt freiwillig.</p>
      ${[['sleep', '😴 Schlafdauer'], ['move', '🏃 Bewegung'], ['stress', '😣 Stress'], ['energy', '⚡ Energie'], ['screen', '📱 Bildschirmzeit'], ['people', '👥 Mit wem warst du zusammen?']].map(([k, l]) => `<label class="row"><span>${l}</span><input type="checkbox" data-factor="${k}" ${fset()[k] ? 'checked' : ''}></label>`).join('')}
      <p class="label" style="margin-top:12px">Eigene Stichworte</p>
      <div class="tags">${(s.customTags || []).map((t) => `<button class="tagbtn" data-deltag="${esc(t)}" aria-label="${esc(t)} entfernen">${esc(t)} ✕</button>`).join('') || '<span class="muted small">Noch keine – zum Beispiel „🎸 Musik“ oder „🐶 Hund“.</span>'}</div>
      <form id="tagForm" class="btn-row" style="margin-top:10px"><input id="newTag" maxlength="30" placeholder="Neues Stichwort, gern mit Emoji" class="txt"><button class="btn btn-soft">＋</button></form>
    </section>
    <section class="card">
      <h2>⏰ Tägliche Erinnerung</h2>
      <p class="small muted">Eine Web-App kann ohne Server keine pünktliche Erinnerung garantieren. Zuverlässig klappt es über deinen Kalender: Lade einen täglich wiederkehrenden Termin mit Erinnerung herunter.</p>
      <label class="row"><span>Uhrzeit</span><input type="time" id="setTime" value="${esc(s.reminder)}"></label>
      <button class="btn btn-primary btn-block" data-action="ics">Kalender-Erinnerung herunterladen</button>
      <p class="small muted" style="margin:8px 0 0">iPhone: Datei in Safari öffnen → „Hinzufügen“. Android: mit dem Kalender des Handys öffnen oder bei Google Kalender am Computer importieren.</p>
    </section>
    <section class="card">
      <h2>💾 Deine Daten</h2>
      <p class="small muted">${n} Einträge, gespeichert nur auf diesem Gerät. Sichere sie ab und zu, zum Beispiel vor einem Handywechsel.</p>
      <div class="btn-row"><button class="btn btn-soft" data-action="export">Sichern (JSON)</button><button class="btn btn-soft" data-action="csv">Tabelle (CSV)</button></div>
      <a class="btn btn-soft btn-block" href="#/bericht" style="margin-top:10px">🖨️ Bericht als PDF</a>
      <button class="btn btn-soft btn-block" data-action="import" style="margin-top:10px">Sicherung einspielen</button>
      <button class="btn btn-danger btn-block" data-action="reset" style="margin-top:10px">Alle Einträge löschen</button>
    </section>
    <section class="card">
      <h2>Gut zu wissen</h2>
      <p class="small">Das Tagebuch hilft dir, Muster zu erkennen. Es ersetzt keine ärztliche oder psychotherapeutische Hilfe. Wenn es dir über längere Zeit schlecht geht, sprich mit deiner Hausärztin oder deinem Hausarzt. Die TelefonSeelsorge ist rund um die Uhr kostenlos erreichbar: <a href="tel:08001110111">0800 111 0 111</a>.</p>
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function exportCsv() {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const num = (v) => (v == null ? '' : String(v).replace('.', ','));
  const rows = [['Datum', 'Stimmung (1-5)', 'Bezeichnung', 'Schlaf (Std.)', 'Bewegung (Min.)', 'Energie (1-5)', 'Stress (1-5)', 'Bildschirmzeit (Std.)', 'Mit wem', 'Stichworte', 'Notiz'].join(';')];
  Object.keys(state.entries).sort().forEach((d) => {
    const e = state.entries[d];
    rows.push([d, e.m, q(mood(e.m).l), num(e.sleep), num(e.move), num(e.energy), num(e.stress), num(e.screen), q((e.people || []).join(', ')), q(e.tags.join(', ')), q(e.note || '')].join(';'));
  });
  download(`stimmungstagebuch-${today()}.csv`, '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
}
function reminderIcs() {
  const [h, m] = state.settings.reminder.split(':').map(Number);
  const d = new Date();
  const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stimmungstagebuch PWA//DE', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:stimmungstagebuch-erinnerung-${ymd}@pwa-store`, `DTSTAMP:${stamp}`,
    `DTSTART:${ymd}T${pad(h)}${pad(m)}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
    'SUMMARY:📝 Wie geht es dir heute?', 'DESCRIPTION:Kurz ins Stimmungstagebuch eintragen.', 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Wie geht es dir heute?', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  download('stimmung-erinnerung.ics', ics, 'text/calendar;charset=utf-8');
}

/* ---------------- Router ---------------- */
function route() {
  hideTip();
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('/');
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (page === 'eintrag' ? '' : ['jahr', 'bericht'].includes(page) ? 'verlauf' : page || '')));
  if (page === 'eintrag' && /^\d{4}-\d{2}-\d{2}$/.test(arg || '') && arg <= today()) view.innerHTML = viewEntry(arg);
  else if (page === 'verlauf') { view.innerHTML = viewHistory(); bindChart(); }
  else if (page === 'einstellungen') view.innerHTML = viewSettings();
  else if (page === 'jahr') view.innerHTML = viewPixels();
  else if (page === 'bericht') view.innerHTML = viewReport();
  else view.innerHTML = viewToday();
}
window.addEventListener('hashchange', () => { draft = null; route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
view.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  if (factorClick(t)) return;
  if (t.dataset.pixyear) { pixYear += +t.dataset.pixyear; route(); return; }
  if (t.dataset.rrange) { reportRange = t.dataset.rrange; route(); return; }
  if (t.dataset.action === 'print') { window.print(); return; }
  if (t.dataset.deltag) { state.settings.customTags = (state.settings.customTags || []).filter((x) => x !== t.dataset.deltag); save(); route(); return; }
  if (t.dataset.mood) {
    draft.m = +t.dataset.mood;
    draft.note = $('note').value;
    route();
  } else if (t.dataset.tag) {
    const tag = t.dataset.tag;
    draft.tags = draft.tags.includes(tag) ? draft.tags.filter((x) => x !== tag) : [...draft.tags, tag];
    t.setAttribute('aria-pressed', draft.tags.includes(tag));
  } else if (t.dataset.range) {
    range = t.dataset.range; route();
  } else if (t.dataset.cal) {
    calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + +t.dataset.cal, 1); route();
  } else if (t.dataset.day) {
    location.hash = '#/eintrag/' + t.dataset.day;
  } else if (t.dataset.action === 'save') {
    const date = draft.date;
    state.entries[date] = { m: draft.m, tags: draft.tags, note: $('note').value.trim(), ...factorFields(draft), t: Date.now() };
    save();
    toast('Gespeichert');
    draft = null;
    if (location.hash === '#/' || location.hash === '') route(); else location.hash = '#/';
    checkCheer(date);
  } else if (t.dataset.action === 'delete') {
    if (!confirm('Diesen Eintrag löschen?')) return;
    delete state.entries[draft.date];
    save(); draft = null; location.hash = '#/'; route();
  } else if (t.dataset.action === 'export') {
    download(`stimmungstagebuch-${today()}.json`, JSON.stringify({ app: 'stimmungstagebuch', version: 1, ...state }, null, 1), 'application/json');
  } else if (t.dataset.action === 'csv') exportCsv();
  else if (t.dataset.action === 'import') $('importFile').click();
  else if (t.dataset.action === 'ics') reminderIcs();
  else if (t.dataset.action === 'reset') {
    if (!confirm('Wirklich alle Einträge löschen? Das lässt sich nicht rückgängig machen.')) return;
    state.entries = {}; state.celebrated = {}; save(); toast('Alle Einträge gelöscht'); route();
  }
});
view.addEventListener('submit', (ev) => {
  if (ev.target.id !== 'tagForm') return;
  ev.preventDefault();
  const v = $('newTag').value.trim();
  if (!v) return;
  const list = state.settings.customTags || [];
  if (![...TAGS, ...list].includes(v)) state.settings.customTags = [...list, v];
  save(); route();
});
view.addEventListener('input', (ev) => { if (ev.target.id === 'note' && draft) draft.note = ev.target.value; });
view.addEventListener('change', (ev) => {
  const id = ev.target.id;
  if (id === 'pickDate' && ev.target.value && ev.target.value <= today()) location.hash = '#/eintrag/' + ev.target.value;
  if (id === 'setThr') { state.settings.threshold = +ev.target.value; save(); toast('Gespeichert'); }
  if (id === 'setStreak') { state.settings.streak = +ev.target.value; save(); toast('Gespeichert'); }
  if (id === 'setTime') { state.settings.reminder = ev.target.value; save(); }
  if (id === 'repNotes') { reportNotes = ev.target.checked; route(); }
  if (ev.target.dataset.factor) { state.settings.factors = { ...fset(), [ev.target.dataset.factor]: ev.target.checked }; save(); toast('Gespeichert'); }
});
/* Kalender-Tooltip */
view.addEventListener('pointerover', (ev) => {
  const d = ev.target.closest('.day[data-tip], .px[data-tip]');
  if (d && ev.pointerType === 'mouse') { const b = d.getBoundingClientRect(); showTip(d.dataset.tip, b.left + b.width / 2, b.top); }
});
view.addEventListener('pointerout', (ev) => { if (ev.target.closest('.day, .px')) hideTip(); });

$('importFile').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || typeof data.entries !== 'object') throw new Error();
    let n = 0;
    for (const [d, e] of Object.entries(data.entries)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && e && e.m >= 1 && e.m <= 5) {
        state.entries[d] = { m: Math.round(e.m), tags: Array.isArray(e.tags) ? e.tags.filter((x) => typeof x === 'string') : [], note: String(e.note || ''), t: e.t || Date.now() };
        for (const k of Object.keys(FACTORS)) if (typeof e[k] === 'number') state.entries[d][k] = e[k];
        if (Array.isArray(e.people)) state.entries[d].people = e.people.filter((x) => typeof x === 'string');
        n++;
      }
    }
    if (data.settings) state.settings = { ...state.settings, ...data.settings };
    save(); toast(`${n} Einträge eingespielt`); route();
  } catch { toast('Die Datei konnte nicht gelesen werden'); }
});

let toastTimer;
function toast(text, ms = 2400) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* Neuer Tag? Beim Zurückkehren in die App aktualisieren */
let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && today() !== lastDay) { lastDay = today(); draft = null; route(); }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
route();
