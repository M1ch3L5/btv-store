'use strict';

/* =========================================================
   Babyphasen
   – Schwangerschaft Woche für Woche (ab errechnetem Geburtstermin)
   – Babyphasen der ersten zwei Jahre (ab Geburtsdatum)
   Alle Daten bleiben auf dem Gerät (localStorage).
   ========================================================= */

const { weeks, months, phases, leapsInfo } = self.BABY;
const WEEK = Object.fromEntries(weeks.map((w) => [w.w, w]));
const PHASES = phases.slice().sort((a, b) => a.from - b.from);
const DAY = 864e5;
const $ = (id) => document.getElementById(id);
const view = $('view');

/* ---------------- Hilfsfunktionen ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const diffDays = (a, b) => Math.round((b - a) / DAY); // b − a in Kalendertagen
const fmtDate = (d) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtNum = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------------- Zustand ---------------- */
const KEY = 'baby.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.done = state.done || [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* egal */ } }

const babyName = () => (state.name || '').trim();
const theBaby = () => babyName() || 'dein Baby';
const TheBaby = () => babyName() || 'Dein Baby';

/* ---------------- Berechnungen ---------------- */
/* Schwangerschaftswoche: gezählt ab dem 1. Tag der letzten Periode = Termin − 280 Tage.
   „SSW 12+3“ = 12 vollendete Wochen und 3 Tage, also die 13. Schwangerschaftswoche. */
function pregnancy(on = today()) {
  if (!state.due) return null;
  const due = parse(state.due);
  const lmp = addDays(due, -280);
  const days = diffDays(lmp, on);
  return { due, lmp, days, w: Math.floor(days / 7), d: ((days % 7) + 7) % 7, left: diffDays(on, due) };
}
const weekEntry = (w) => WEEK[Math.min(41, Math.max(4, w))];
const trimester = (w) => (w < 13 ? 1 : w < 27 ? 2 : 3);

/* Alter des Babys. Bei Frühgeborenen auf Wunsch korrigiert (ab errechnetem Termin). */
function useCorrected() {
  return !!(state.corrected && state.birth && state.due && diffDays(parse(state.birth), parse(state.due)) >= 21);
}
function babyAge(on = today()) {
  if (!state.birth) return null;
  const start = useCorrected() ? parse(state.due) : parse(state.birth);
  const days = diffDays(start, on);
  let m = (on.getFullYear() - start.getFullYear()) * 12 + on.getMonth() - start.getMonth();
  if (on.getDate() < start.getDate()) m--;
  const anchor = new Date(start.getFullYear(), start.getMonth() + m, start.getDate());
  return { days, months: Math.max(0, m), restDays: diffDays(anchor, on), weeks: Math.floor(days / 7), weekDays: days % 7 };
}
function ageText(a) {
  if (a.days < 0) return `noch ${plural(-a.days, 'Tag', 'Tage')} bis zum errechneten Termin`;
  if (a.days < 14) return plural(a.days, 'Tag', 'Tage') + ' alt';
  if (a.months < 3) return plural(a.weeks, 'Woche', 'Wochen') + (a.weekDays ? ' und ' + plural(a.weekDays, 'Tag', 'Tage') : '') + ' alt';
  if (a.months < 12) return plural(a.months, 'Monat', 'Monate') + (a.restDays ? ', ' + plural(a.restDays, 'Tag', 'Tage') : '') + ' alt';
  const y = Math.floor(a.months / 12), m = a.months % 12;
  return plural(y, 'Jahr', 'Jahre') + (m ? ' und ' + plural(m, 'Monat', 'Monate') : '') + ' alt';
}
const monthEntry = (m) => months[Math.min(24, Math.max(0, m))];
const MONTH_DAYS = 30.44;
const phasesInMonth = (m) => PHASES.filter((p) => p.from < (m + 1) * MONTH_DAYS && p.to >= m * MONTH_DAYS);
const phaseRange = (p) => {
  const f = (d) => (d < 60 ? plural(Math.round(d / 7) || 1, 'Woche', 'Wochen').replace(/^1 Wochen/, '1 Woche') : plural(Math.round(d / MONTH_DAYS), 'Monat', 'Monate'));
  if (p.to < 21) return `${p.from}. bis ${p.to}. Lebenstag`;
  return `etwa ${f(p.from)} bis ${f(p.to)}`;
};

/* ---------------- Ultraschallbilder von Wikimedia Commons ----------------
   Die App sucht im Browser ein frei lizenziertes Beispielbild (CC0, gemeinfrei,
   CC BY, CC BY-SA), dessen Titel die passende Woche nennt. Der Fund wird gemerkt,
   der Service Worker speichert das Bild für offline. */
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
let US = (() => { try { return JSON.parse(localStorage.getItem('baby.us')) || {}; } catch { return {}; } })();
const saveUS = () => { try { localStorage.setItem('baby.us', JSON.stringify(US)); } catch { /* egal */ } };
const usBusy = new Set();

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
        title: page.title, url: ii.thumburl || ii.url, source: ii.descriptionurl, mime: ii.mime || '',
        width: ii.width || 0, license: lic, licenseUrl: (m.LicenseUrl || {}).value || '',
        author: plainText((m.Artist || {}).value), ok: licenseOk(lic)
      };
    });
}
async function findUltrasound(w, skip) {
  // Der Titel muss Ultraschall und genau diese Woche nennen, z. B. „Ultrasound 12 weeks“ oder „SSW 12“
  const weekRe = new RegExp(`(^|\\D)${w}(\\s|_|-)?(weeks?|wochen|wks?|w\\b|ssw|th week)|(ssw|week|woche)(\\s|_|-)?${w}(\\D|$)`, 'i');
  const usRe = /(ultra|sono|echograph|ecograf|scan|3d|4d)/i;
  const seen = new Set();
  for (const term of [`fetus ultrasound ${w} weeks`, `ultrasound ${w} weeks pregnancy`, `Ultraschall ${w}. SSW`]) {
    const list = await commons({ generator: 'search', gsrsearch: term + ' filetype:bitmap', gsrnamespace: 6, gsrlimit: 30 });
    for (const c of list) {
      if (seen.has(c.title)) continue;
      seen.add(c.title);
      if (c.ok && c.url && ['image/jpeg', 'image/png'].includes(c.mime) && c.width >= 300
          && weekRe.test(c.title) && usRe.test(c.title) && !skip.includes(c.title)) return c;
    }
  }
  return null;
}
async function loadUltrasound(w) {
  if (usBusy.has(w) || !navigator.onLine) return;
  const known = US[w];
  if (known && (known.url || known.retryAt > Date.now())) return;
  usBusy.add(w);
  try {
    const skip = (known && known.skip) || [];
    const c = await findUltrasound(w, skip);
    US[w] = c
      ? { url: c.url, title: c.title, author: c.author, license: c.license, licenseUrl: c.licenseUrl, source: c.source, skip }
      : { retryAt: Date.now() + 7 * DAY, skip };
    saveUS();
  } catch { /* offline oder Wikimedia nicht erreichbar: später erneut */ }
  usBusy.delete(w);
  const slot = document.querySelector(`[data-us="${w}"]`);
  if (slot) slot.outerHTML = ultrasound(w);
}
function ultrasound(w) {
  const u = US[w];
  if (!u || !u.url) {
    if (navigator.onLine && !(u && u.retryAt > Date.now())) {
      queueMicrotask(() => loadUltrasound(w));
      return `<figure class="us loading" data-us="${w}">Beispiel-Ultraschallbild wird gesucht …</figure>`;
    }
    return `<span data-us="${w}" hidden></span>`;
  }
  const lic = u.licenseUrl ? `<a href="${esc(u.licenseUrl)}" target="_blank" rel="noopener">${esc(u.license)}</a>` : esc(u.license);
  return `<figure class="us" data-us="${w}">
    <img src="${esc(u.url)}" crossorigin="anonymous" alt="Beispiel-Ultraschallbild um die ${w}. Woche" loading="lazy" onerror="this.closest('figure').hidden=true">
    <figcaption>Beispielbild um die ${w}. Woche: Jedes Baby sieht im Ultraschall etwas anders aus.<br>
      Bild: <a href="${esc(u.source)}" target="_blank" rel="noopener">${esc(u.author || 'Wikimedia Commons')}</a> · ${lic}
      · <button class="link" data-other-us="${w}">anderes Bild</button></figcaption>
  </figure>`;
}
function otherUltrasound(w) {
  const u = US[w];
  if (!u || !u.url) return;
  US[w] = { skip: [...(u.skip || []), u.title] };
  saveUS();
  const slot = document.querySelector(`[data-us="${w}"]`);
  if (slot) slot.outerHTML = ultrasound(w);
}

/* ---------------- Ansichten ---------------- */
function viewSetup() {
  const mode = viewSetup.mode || 'due';
  const field = {
    due: `<label class="field">Errechneter Geburtstermin<input type="date" name="due" required></label>`,
    lmp: `<label class="field">Erster Tag der letzten Periode<input type="date" name="lmp" required></label>
          <p class="muted small">Der Termin wird nach der Naegele-Regel berechnet (+ 280 Tage). Deine Ärztin oder Hebamme kann ihn per Ultraschall noch anpassen.</p>`,
    born: `<label class="field">Geburtsdatum<input type="date" name="birth" required></label>
           <label class="field">Errechneter Geburtstermin (optional, für Frühgeborene)<input type="date" name="due"></label>`
  }[mode];
  return `
    <div class="welcome">
      <div class="big-emoji">🤰👶</div>
      <h1>Willkommen bei Babyphasen</h1>
      <p class="muted">Woche für Woche durch die Schwangerschaft und danach durch die ersten zwei Lebensjahre.</p>
    </div>
    <form class="card" id="setupForm">
      <div class="seg" role="group" aria-label="Was weißt du?">
        <button type="button" data-mode="due" aria-pressed="${mode === 'due'}">Termin</button>
        <button type="button" data-mode="lmp" aria-pressed="${mode === 'lmp'}">Letzte Periode</button>
        <button type="button" data-mode="born" aria-pressed="${mode === 'born'}">Schon geboren</button>
      </div>
      ${field}
      <label class="field">Name des Babys (optional)<input name="name" maxlength="40" placeholder="z. B. Mia" autocomplete="off"></label>
      <button class="btn btn-primary btn-block">Los geht’s</button>
    </form>
    <p class="center small"><a href="#/sichern">📂 Sicherung von einem anderen Gerät laden</a></p>
    <p class="notice">Deine Angaben bleiben ausschließlich auf diesem Gerät. Die Inhalte ersetzen keine Beratung durch Hebamme, Ärztin oder Arzt.</p>`;
}

function viewHome() {
  if (state.birth) return viewBabyHome();
  return viewPregnancyHome();
}

function viewPregnancyHome() {
  const p = pregnancy();
  const born = p.days >= 37 * 7 ? `<button class="btn btn-soft btn-block" data-action="born">👶 ${TheBaby()} ist da!</button>` : '';
  if (p.days >= 43 * 7) {
    return `<section class="card hero"><p class="eyebrow">Errechneter Termin war am ${fmtDate(p.due)}</p>
      <p class="headline">Ist ${theBaby()} schon da?</p><p class="sub">Trag das Geburtsdatum ein, dann geht es mit den Babyphasen weiter.</p></section>
      <button class="btn btn-primary btn-block" data-action="born">Geburtsdatum eintragen</button>`;
  }
  return weekView(p.w, true) + born;
}

/* Eine Schwangerschaftswoche. current = aktuelle Woche (mit Fortschritt) */
function weekView(w, current) {
  const p = pregnancy();
  const e = weekEntry(w);
  const ww = e.w;
  const early = current && p.w < 4;
  const pct = Math.min(100, Math.max(0, p.days / 280 * 100));
  const left = p.left > 0 ? `Noch ${plural(p.left, 'Tag', 'Tage')} bis zum Termin` : p.left === 0 ? 'Heute ist der errechnete Termin!' : `${plural(-p.left, 'Tag', 'Tage')} über dem Termin`;
  const hero = current
    ? `<section class="card hero">
        <p class="eyebrow">${early ? 'Ganz am Anfang' : `${ww + 1}. Schwangerschaftswoche · ${trimester(ww)}. Drittel`}</p>
        <p class="headline">SSW ${Math.max(0, p.w)}+${p.d}</p>
        <p class="sub">${left} am ${fmtDate(p.due)}</p>
        <div class="progress"><div style="width:${pct}%"></div></div>
        <div class="progress-labels"><span>Beginn</span><span>${Math.round(pct)} %</span><span>Termin</span></div>
      </section>`
    : `<a class="back" href="#/schwangerschaft">‹ Alle Wochen</a>
       <h1>SSW ${ww}+0 bis ${ww}+6</h1>
       <p class="muted">${ww + 1}. Schwangerschaftswoche · ${trimester(ww)}. Drittel${p ? ` · ab ${fmtDate(addDays(p.lmp, ww * 7))}` : ''}</p>`;
  const stats = [
    `<div><b>≈ ${fmtNum(e.cm)} cm</b><span>${ww < 20 ? 'Scheitel–Steiß' : 'Scheitel–Ferse'}</span></div>`,
    e.g ? `<div><b>≈ ${e.g >= 1000 ? fmtNum(e.g / 1000) + ' kg' : e.g + ' g'}</b><span>Gewicht</span></div>` : ''
  ].join('');
  const todos = e.todo.length ? `<section class="card"><h2>📋 Gut zu wissen</h2><ul class="todos">${e.todo.map((t, i) => {
    const id = `w${ww}-${i}`;
    return `<li><label class="check"><input type="checkbox" data-todo="${id}" ${state.done.includes(id) ? 'checked' : ''}><span>${esc(t)}</span></label></li>`;
  }).join('')}</ul></section>` : '';
  const prev = ww > 4 ? `<a class="btn btn-soft btn-sm" href="#/woche/${ww - 1}">‹ Woche ${ww - 1}</a>` : '<span></span>';
  const next = ww < 41 ? `<a class="btn btn-soft btn-sm" href="#/woche/${ww + 1}">Woche ${ww + 1} ›</a>` : '<span></span>';
  return `${hero}
    <section class="card size">
      <div class="fruit" aria-hidden="true">${e.emoji}</div>
      <div><h2>So groß wie ${esc(e.like)}</h2><div class="stats">${stats}</div></div>
    </section>
    ${ww >= 6 ? ultrasound(ww) : ''}
    <section class="card"><h2>👶 ${ww < 10 ? 'Der Embryo' : TheBaby()}</h2><p>${esc(e.baby)}</p></section>
    <section class="card"><h2>🤰 Du</h2><p>${esc(e.mama)}</p></section>
    ${todos}
    <div class="pager">${prev}${next}</div>`;
}

function viewWeeks() {
  const p = pregnancy();
  const cur = p ? Math.min(41, Math.max(4, p.w)) : -1;
  const groups = [[1, 'Erstes Drittel (bis SSW 12+6)'], [2, 'Zweites Drittel (SSW 13+0 bis 26+6)'], [3, 'Drittes Drittel (ab SSW 27+0)']];
  return `<h1>Schwangerschaft</h1>
    ${p ? `<p class="muted">Errechneter Termin: <b>${fmtDate(p.due)}</b></p>` : '<p class="muted">Trag in den Einstellungen einen Termin ein, um deine aktuelle Woche zu sehen.</p>'}
    ${groups.map(([t, label]) => `<p class="trimester">${label}</p><ul class="list card">${weeks.filter((e) => trimester(e.w) === t).map((e) => `
      <li><a href="#/woche/${e.w}" class="${e.w === cur && !state.birth ? 'current' : ''}">
        <span class="num">SSW ${e.w}</span><span class="em" aria-hidden="true">${e.emoji}</span>
        <span class="txt">${esc(e.like.replace(/^eine? /, ''))}<small>≈ ${fmtNum(e.cm)} cm${e.g ? ` · ${e.g >= 1000 ? fmtNum(e.g / 1000) + ' kg' : e.g + ' g'}` : ''}</small></span><span class="chev">›</span></a></li>`).join('')}</ul>`).join('')}`;
}

function phaseCard(p, a) {
  const kindName = { schub: 'Wachstumsschub', phase: 'Phase', termin: 'Termin' }[p.kind];
  const when = a && a.days < p.from ? `beginnt in etwa ${plural(p.from - a.days, 'Tag', 'Tagen')}` : phaseRange(p);
  return `<section class="card phase ${p.kind}">
    <span class="tag ${p.kind}">${kindName}</span>
    <h2>${p.emoji} ${esc(p.title)}</h2>
    <p class="muted small">${esc(when)}</p>
    <p>${esc(p.text)}</p>
    ${p.tips.length ? `<ul>${p.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  </section>`;
}

function monthBody(e) {
  return `<section class="card"><p>${esc(e.intro)}</p>
      <div class="areas">
        <div class="area"><div class="ic">🤸</div><div><h3>Bewegung</h3><p>${esc(e.motorik)}</p></div></div>
        <div class="area"><div class="ic">🗣️</div><div><h3>Sprache</h3><p>${esc(e.sprache)}</p></div></div>
        <div class="area"><div class="ic">💞</div><div><h3>Gefühle & Kontakt</h3><p>${esc(e.sozial)}</p></div></div>
      </div></section>
    <section class="card tip"><h2>💡 Tipp</h2><p>${esc(e.tipp)}</p></section>`;
}

function viewBabyHome() {
  const a = babyAge();
  if (a.days < 0) {
    return `<section class="card hero"><p class="eyebrow">Korrigiertes Alter</p><p class="headline">Bald geht’s los</p>
      <p class="sub">${TheBaby()} ist zu früh geboren und ist ${plural(diffDays(parse(state.birth), today()), 'Tag', 'Tage')} alt. Die Babyphasen richten sich nach dem errechneten Termin, ${ageText(a)}.</p></section>
      ${PHASES.filter((p) => p.from <= 30).slice(0, 3).map((p) => phaseCard(p)).join('')}`;
  }
  const e = monthEntry(a.months);
  const active = PHASES.filter((p) => a.days >= p.from && a.days <= p.to);
  const upcoming = PHASES.filter((p) => p.from > a.days && p.from - a.days <= 45).slice(0, 3);
  const over = a.months >= 24;
  return `<section class="card hero">
      <p class="eyebrow">${useCorrected() ? 'Korrigiertes Alter' : 'Heute'}</p>
      <p class="headline">${esc(babyName() || 'Dein Baby')}</p>
      <p class="sub">${ageText(a)}${over ? ' 🎉' : ''}</p>
      <div class="progress"><div style="width:${Math.min(100, a.days / 730 * 100)}%"></div></div>
      <div class="progress-labels"><span>Geburt</span><span>1 Jahr</span><span>2 Jahre</span></div>
    </section>
    ${homeNextCard()}
    <h2>${e.emoji} ${esc(e.title)} <span class="muted small">· ${a.months >= 24 ? 'mit zwei Jahren' : `${a.months + 1}. Lebensmonat`}</span></h2>
    ${monthBody(e)}
    ${active.length ? `<h2>Gerade aktuell</h2>${active.map((p) => phaseCard(p, a)).join('')}` : ''}
    ${upcoming.length ? `<h2>Demnächst</h2>${upcoming.map((p) => phaseCard(p, a)).join('')}` : ''}
    ${over ? '<section class="card tip"><p>Die ersten zwei Jahre sind geschafft! Alle Phasen kannst du weiter unter „Babyphasen“ nachlesen.</p></section>' : ''}
    <section class="card"><h2>🌀 Unruhige Tage?</h2><p class="small">${esc(leapsInfo)}</p></section>`;
}

function viewPhases() {
  const a = babyAge();
  const curM = a && a.days >= 0 ? Math.min(24, a.months) : -1;
  const max = 730;
  const nowPct = a && a.days >= 0 ? Math.min(100, a.days / max * 100) : null;
  const rows = PHASES.map((p) => `<a class="tl-row" href="#/phase/${p.id}"><span class="tl-label" title="${esc(p.title)}">${p.emoji} ${esc(p.title.replace('Wachstumsschub: ', 'Schub ').replace(/um (die|den) /, '').replace('erste Woche', '1. Woche').replace(' bis ', '–').replace('-Explosion', ''))}</span>
      <span class="bar-wrap"><span class="bar ${p.kind}" style="left:${p.from / max * 100}%;width:${Math.min(max, p.to) / max * 100 - p.from / max * 100}%"></span>
      ${nowPct !== null ? `<span class="now" style="left:${nowPct}%"></span>` : ''}</span></a>`).join('');
  return `<h1>Babyphasen</h1>
    <p class="muted">${a ? `${TheBaby()} ist ${ageText(a)}.` : 'So geht es nach der Geburt weiter. Sobald dein Baby da ist, siehst du hier, was gerade ansteht.'}</p>
    <section class="card">
      <h2>Überblick: die ersten 2 Jahre</h2>
      <div class="legend"><span><i style="background:var(--schub)"></i>Wachstumsschub</span><span><i style="background:var(--phase)"></i>Phase</span><span><i style="background:var(--termin)"></i>Vorsorge & Impfung</span>${nowPct !== null ? '<span><i style="background:var(--peach)"></i>heute</span>' : ''}</div>
      <div class="timeline">${rows}</div>
      <div class="tl-scale"><span></span><div><span>Geburt</span><span>6 M.</span><span>1 J.</span><span>18 M.</span><span>2 J.</span></div></div>
    </section>
    <p class="trimester">Monat für Monat</p>
    <ul class="list card">${months.map((e) => `<li><a href="#/monat/${e.m}" class="${e.m === curM ? 'current' : ''}">
      <span class="num">${e.m === 24 ? '2 Jahre' : e.m === 12 ? '1 Jahr' : e.m + ' Mon.'}</span><span class="em" aria-hidden="true">${e.emoji}</span>
      <span class="txt">${esc(e.title)}</span><span class="chev">›</span></a></li>`).join('')}</ul>
    <section class="card"><h2>🌀 Entwicklungsschübe</h2><p class="small">${esc(leapsInfo)}</p></section>`;
}

function viewMonth(m) {
  const e = months[m];
  if (!e) return viewNotFound();
  const list = phasesInMonth(m);
  const label = m === 0 ? 'Die ersten vier Wochen' : m === 24 ? 'Mit zwei Jahren' : `Im ${m + 1}. Lebensmonat (${m} bis ${m + 1} Monate alt)`;
  return `<a class="back" href="#/phasen">‹ Babyphasen</a>
    <h1>${e.emoji} ${esc(e.title)}</h1>
    <p class="muted">${label}</p>
    ${monthBody(e)}
    ${list.length ? `<h2>Phasen und Termine in dieser Zeit</h2>${list.map((p) => phaseCard(p)).join('')}` : ''}
    <div class="pager">${m > 0 ? `<a class="btn btn-soft btn-sm" href="#/monat/${m - 1}">‹ Vorheriger Monat</a>` : '<span></span>'}${m < 24 ? `<a class="btn btn-soft btn-sm" href="#/monat/${m + 1}">Nächster Monat ›</a>` : '<span></span>'}</div>`;
}

function viewPhase(id) {
  const p = PHASES.find((x) => x.id === id);
  if (!p) return viewNotFound();
  return `<a class="back" href="#/phasen">‹ Babyphasen</a>${phaseCard(p, babyAge())}`;
}

function viewSettings() {
  const canCorrect = state.birth && state.due && diffDays(parse(state.birth), parse(state.due)) >= 21;
  return `<h1>Einstellungen</h1>
    <form class="card" id="settingsForm">
      <label class="field">Name des Babys<input name="name" maxlength="40" value="${esc(state.name || '')}" autocomplete="off"></label>
      <label class="field">Errechneter Geburtstermin<input type="date" name="due" value="${esc(state.due || '')}"></label>
      <label class="field">Geburtsdatum (sobald das Baby da ist)<input type="date" name="birth" value="${esc(state.birth || '')}"></label>
      ${canCorrect ? `<label class="check"><input type="checkbox" name="corrected" ${state.corrected ? 'checked' : ''}><span>Korrigiertes Alter verwenden (für Frühgeborene empfohlen: Die Entwicklung richtet sich in den ersten Jahren eher nach dem errechneten Termin)</span></label>` : ''}
      <button class="btn btn-primary btn-block">Speichern</button>
    </form>
    <section class="card">
      <h2>Über die App</h2>
      <p class="small">Alle Größen-, Gewichts- und Entwicklungsangaben sind Durchschnittswerte. Jedes Kind entwickelt sich in seinem eigenen Tempo. Die Inhalte ersetzen keine Beratung durch Hebamme, Ärztin oder Arzt. Bei Sorgen oder Beschwerden wende dich bitte immer an sie.</p>
      <p class="small">Ultraschall-Beispielbilder stammen von Wikimedia Commons und stehen unter freien Lizenzen. Die App sucht sie bei bestehender Internetverbindung direkt dort; deine Daten werden dabei nicht übertragen.</p>
      <p class="small">Deine Angaben bleiben nur auf diesem Gerät gespeichert.</p>
    </section>
    <button class="btn btn-danger btn-block" data-action="reset">Alle Daten löschen</button>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

function viewNotFound() { return `<h1>Nicht gefunden</h1><p><a href="#/">Zur Startseite</a></p>`; }

/* ---------------- Router ---------------- */
const MORE_PAGES = ['tagebuch', 'wachstum', 'vorsorge', 'fristen', 'elterngeld', 'sichern'];
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [page, arg] = parts;
  const setup = !state.due && !state.birth;
  document.querySelector('.tabbar').hidden = setup;
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (page === 'woche' ? 'schwangerschaft' : page === 'monat' || page === 'phase' ? 'phasen' : MORE_PAGES.includes(page) ? 'mehr' : page || '')));
  let html;
  if (setup && page !== 'einstellungen' && page !== 'sichern') html = viewSetup();
  else if (!page) html = viewHome();
  else if (page === 'schwangerschaft') html = viewWeeks();
  else if (page === 'woche') {
    const w = +arg;
    const p = pregnancy();
    html = WEEK[w] ? weekView(w, !!(p && !state.birth && Math.min(41, Math.max(4, p.w)) === w && p.days < 43 * 7)) : viewNotFound();
  } else if (page === 'phasen') html = viewPhases();
  else if (page === 'monat') html = viewMonth(+arg);
  else if (page === 'phase') html = viewPhase(arg);
  else if (page === 'einstellungen') html = viewSettings();
  else if (page === 'mehr') html = viewMore();
  else if (page === 'tagebuch') html = viewDiary();
  else if (page === 'wachstum') html = viewGrowth();
  else if (page === 'vorsorge') html = viewCheckups();
  else if (page === 'fristen') html = viewDeadlines();
  else if (page === 'elterngeld') html = viewElterngeld();
  else if (page === 'sichern') html = viewBackup();
  else html = viewNotFound();
  view.innerHTML = html;
  if (page === 'tagebuch') fillPhotos(view);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------------- Interaktion ---------------- */
view.addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.mode) { viewSetup.mode = t.dataset.mode; route(); return; }
  if (t.dataset.otherUs) { otherUltrasound(+t.dataset.otherUs); return; }
  if (extraClick(t)) return;
  const act = t.closest('[data-action]');
  if (!act) return;
  if (act.dataset.action === 'born') bornDialog();
  if (act.dataset.action === 'reset') {
    if (!confirm('Wirklich alle Daten löschen?')) return;
    state = { done: [] };
    save();
    location.hash = '#/';
    route();
  }
});
view.addEventListener('change', (e) => {
  if (extraChange(e.target)) return;
  const id = e.target.dataset.todo;
  if (!id) return;
  state.done = e.target.checked ? [...new Set([...state.done, id])] : state.done.filter((x) => x !== id);
  save();
});
view.addEventListener('submit', (e) => {
  e.preventDefault();
  if (extraSubmit(e.target)) return;
  const f = new FormData(e.target);
  const val = (k) => (f.get(k) || '').trim();
  if (e.target.id === 'setupForm') {
    const mode = viewSetup.mode || 'due';
    if (mode === 'lmp') state.due = iso(addDays(parse(val('lmp')), 280));
    else if (val('due')) state.due = val('due');
    if (mode === 'born') { state.birth = val('birth'); state.corrected = true; }
    state.name = val('name');
    if (state.due && !state.birth) {
      const p = pregnancy();
      if (p.days < 0 || p.days > 44 * 7) { toast('Bitte prüfe das Datum.'); delete state.due; return; }
    }
    save();
    location.hash = '#/';
    route();
  }
  if (e.target.id === 'settingsForm') {
    state.name = val('name');
    state.due = val('due') || undefined;
    state.birth = val('birth') || undefined;
    state.corrected = f.get('corrected') === 'on';
    save();
    toast('Gespeichert');
    route();
  }
});

function bornDialog() {
  const dlg = $('dlg');
  dlg.innerHTML = `<form method="dialog" id="bornForm">
      <h2>Herzlichen Glückwunsch! 🎉</h2>
      <label class="field">Geburtsdatum<input type="date" name="birth" value="${iso(today())}" max="${iso(today())}" required></label>
      <label class="field">Name<input name="name" value="${esc(state.name || '')}" maxlength="40" autocomplete="off"></label>
      <div class="dlg-actions"><button class="btn btn-soft" value="cancel" formnovalidate>Abbrechen</button><button class="btn btn-primary" value="ok">Speichern</button></div>
    </form>`;
  dlg.showModal();
  dlg.addEventListener('close', function onClose() {
    dlg.removeEventListener('close', onClose);
    if (dlg.returnValue !== 'ok') return;
    const f = new FormData($('bornForm'));
    state.birth = f.get('birth');
    state.name = (f.get('name') || '').trim();
    state.corrected = true;
    save();
    location.hash = '#/';
    route();
  });
}

let toastTimer;
function toast(text, ms = 2500) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Installation & Offline ---------------- */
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

/* Neuer Tag? Ansicht aktualisieren, wenn die App wieder geöffnet wird */
let lastDay = iso(today());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && iso(today()) !== lastDay) { lastDay = iso(today()); route(); }
});

route();
