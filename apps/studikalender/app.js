'use strict';

/* =========================================================
   Studi-Kalender
   – Vorlesungen, Training, Spiele, Prüfungen, Lerngruppen, Job, Sonstiges
   – manuell (mit Wiederholung, Semester-Bindung, Ausfallterminen) und per Kalender-Abo
   – frei wählbare Wochenendtage (Standard Do–So), farbig hervorgehoben
   – Ansichten: Heute & Demnächst, Woche, Tag, Monat
   – Überschneidungen, Semester & vorlesungsfreie Zeit, .ics-Export mit Erinnerung
   Alle Daten bleiben auf dem Gerät.
   ========================================================= */

const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const wd = (s) => (parse(s).getDay() + 6) % 7;               // 0 = Montag
const mondayOf = (s) => addDays(s, -wd(s));
const toMin = (t) => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const WD_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const fmtDay = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => parse(s).toLocaleDateString('de-DE', o);
const kw = (s) => { const d = parse(s); d.setDate(d.getDate() + 3 - wd(s)); const y = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - y) / 864e5 - 3 + ((y.getDay() + 6) % 7)) / 7); };

/* ---------------- Termin-Arten ---------------- */
const TYPES = [
  { id: 'vorlesung', name: 'Vorlesung', icon: '🎓', color: '#3b6fd8', semester: true,
    fields: [{ k: 'kind', label: 'Art', options: ['Vorlesung', 'Übung', 'Seminar', 'Tutorium', 'Praktikum'] }, { k: 'room', label: 'Raum' }, { k: 'lecturer', label: 'Dozent·in' }, { k: 'module', label: 'Modul' }] },
  { id: 'training', name: 'Training', icon: '🏋️', color: '#1f9a6a',
    fields: [{ k: 'sport', label: 'Sportart' }, { k: 'place', label: 'Ort' }, { k: 'coach', label: 'Trainer·in' }] },
  { id: 'spiel', name: 'Spiel', icon: '⚽', color: '#e0632b',
    fields: [{ k: 'opponent', label: 'Gegner' }, { k: 'home', label: 'Heim/Auswärts', options: ['Heim', 'Auswärts'] }, { k: 'meet', label: 'Treffzeit', time: true }, { k: 'meetPlace', label: 'Treffpunkt' }, { k: 'place', label: 'Spielort' }] },
  { id: 'pruefung', name: 'Prüfung', icon: '📝', color: '#c2364b',
    fields: [{ k: 'module', label: 'Modul' }, { k: 'room', label: 'Raum' }, { k: 'aids', label: 'Hilfsmittel' }] },
  { id: 'lerngruppe', name: 'Lerngruppe', icon: '👥', color: '#8656cf',
    fields: [{ k: 'place', label: 'Ort' }, { k: 'people', label: 'Teilnehmende' }] },
  { id: 'job', name: 'Job', icon: '💼', color: '#a8811a',
    fields: [{ k: 'employer', label: 'Arbeitgeber' }, { k: 'place', label: 'Ort' }] },
  { id: 'sonstiges', name: 'Sonstiges', icon: '📌', color: '#3e8fa6',
    fields: [{ k: 'place', label: 'Ort' }] },
  { id: 'lernen', name: 'Lernen', icon: '📖', color: '#0f8b8d',
    fields: [{ k: 'module', label: 'Fach/Modul' }, { k: 'place', label: 'Ort' }] },
  { id: 'frei', name: 'Feiertag/Ferien', icon: '', color: '#d4a017', hidden: true, fields: [] }
];
const PICK_TYPES = TYPES.filter((t) => !t.hidden);
const TYPE = Object.fromEntries(TYPES.map((t) => [t.id, t]));

/* ---------------- Zustand ---------------- */
const KEY = 'studikal.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.settings = { weekend: [3, 4, 5, 6], proxy: '', dayStart: 7, dayEnd: 22, ...(state.settings || {}) };
state.events = state.events || [];
state.semesters = state.semesters || [];
state.subs = state.subs || [];
state.hidden = state.hidden || {};
state.study = state.study || {};
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { toast('Speicher voll – bitte große Abos entfernen'); }
}
const isWeekend = (s) => state.settings.weekend.includes(wd(s));

/* ---------------- Semester ---------------- */
function semesterOf(s) { return state.semesters.find((x) => s >= x.start && s <= x.end); }
function inLectureTime(s) {
  if (!state.semesters.length) return true;           // ohne Semester keine Einschränkung
  const sem = semesterOf(s);
  return !!sem && !(sem.breaks || []).some((b) => s >= b.start && s <= b.end);
}
function breakOf(s) { const sem = semesterOf(s); return sem && (sem.breaks || []).find((b) => s >= b.start && s <= b.end); }

/* ---------------- Termine im Zeitraum ---------------- */
const locOf = (ev) => (ev.f && (ev.f.room || ev.f.place)) || '';
function titleOf(ev) {
  if (ev.title) return ev.title;
  const f = ev.f || {};
  if (ev.type === 'spiel' && f.opponent) return `${f.home === 'Auswärts' ? 'Auswärts bei' : 'Heimspiel gegen'} ${f.opponent}`;
  if (ev.type === 'training' && f.sport) return `Training ${f.sport}`;
  if (ev.type === 'vorlesung' && f.module) return `${f.kind || 'Vorlesung'} ${f.module}`;
  if (ev.type === 'pruefung' && f.module) return `Prüfung ${f.module}`;
  if (ev.type === 'lernen' && f.module) return `Lernen ${f.module}`;
  return TYPE[ev.type].name;
}
/* Eigene Termine: Einzeltermine und Serien (wöchentlich / alle 2 Wochen) */
function ownOccurrences(from, to) {
  const out = [];
  for (const ev of state.events) {
    const add = (date) => out.push({
      id: `${ev.id}@${date}`, src: 'own', ev, type: ev.type, title: titleOf(ev), date,
      s: ev.allDay ? 0 : toMin(ev.start), e: ev.allDay ? 1440 : toMin(ev.end), allDay: !!ev.allDay, loc: locOf(ev)
    });
    if (ev.repeat === 'none' || !ev.repeat) { if (ev.date >= from && ev.date <= to) add(ev.date); continue; }
    const step = ev.repeat === 'biweekly' ? 14 : 7;
    let d = ev.date;
    if (d < from) { const diff = Math.round((parse(from) - parse(d)) / 864e5); d = addDays(d, Math.floor(diff / step) * step); }
    for (let i = 0; i < 600 && d <= to; i++, d = addDays(d, step)) {
      if (d < ev.date || d < from) continue;
      if (ev.until && d > ev.until) break;
      if ((ev.skip || []).includes(d)) continue;
      if (ev.semesterOnly && !inLectureTime(d)) continue;
      if (ev.semesterOnly && state.settings.holSkip !== false && publicHolidayOn(d)) continue;
      add(d);
    }
  }
  return out;
}
/* Abo-Termine auf Tage aufteilen (mehrtägige Termine erscheinen an jedem Tag) */
function subOccurrences(from, to) {
  const out = [];
  for (const sub of state.subs) {
    if (sub.off) continue;
    for (const o of sub.occ || []) {
      const sd = new Date(o.s), ed = new Date(o.e);
      const first = iso(sd);
      const last = o.allDay ? iso(new Date(o.e - 1)) : iso(new Date(o.e - 1));
      if (last < from || first > to) continue;
      for (let d = first < from ? from : first, i = 0; d <= last && d <= to && i < 60; d = addDays(d, 1), i++) {
        const id = `sub:${sub.id}:${o.uid}:${o.s}:${d}`;
        if (state.hidden[`sub:${sub.id}:${o.uid}:${o.s}`]) continue;
        const allDay = o.allDay || (d !== first && d !== last);
        out.push({
          id, src: 'sub', sub, o, type: sub.type, title: o.title, date: d, allDay,
          s: allDay ? 0 : d === first ? sd.getHours() * 60 + sd.getMinutes() : 0,
          e: allDay ? 1440 : d === iso(ed) ? ed.getHours() * 60 + ed.getMinutes() : 1440,
          loc: o.loc
        });
      }
    }
  }
  return out;
}
function occurrences(from, to) {
  return [...ownOccurrences(from, to), ...subOccurrences(from, to), ...studyOccurrences(from, to), ...holidayOccurrences(from, to)]
    .sort((a, b) => a.date.localeCompare(b.date) || (b.allDay - a.allDay) || a.s - b.s);
}
const colorOf = (o) => (o.src === 'sub' && o.sub.color) || TYPE[o.type].color;
/* Überschneidungen: Map Termin-ID → Titel der überschneidenden Termine */
function conflicts(list) {
  const map = new Map();
  const byDay = {};
  list.filter((o) => !o.allDay).forEach((o) => (byDay[o.date] = byDay[o.date] || []).push(o));
  for (const day of Object.values(byDay)) {
    day.sort((a, b) => a.s - b.s);
    for (let i = 0; i < day.length; i++) {
      for (let j = i + 1; j < day.length && day[j].s < day[i].e; j++) {
        if (day[j].e <= day[i].s) continue;
        (map.get(day[i].id) || map.set(day[i].id, []).get(day[i].id)).push(day[j].title);
        (map.get(day[j].id) || map.set(day[j].id, []).get(day[j].id)).push(day[i].title);
      }
    }
  }
  return map;
}
const timeTxt = (o) => o.allDay ? 'ganztägig' : `${fromMin(o.s)}–${o.e >= 1440 ? '24:00' : fromMin(o.e)}`;

/* ---------------- Kalender-Abos ---------------- */
function normUrl(u) { return u.trim().replace(/^webcal:\/\//i, 'https://'); }
async function fetchIcs(url) {
  const target = normUrl(url);
  const proxy = state.settings.proxy.trim().replace(/\/$/, '');
  const tries = proxy ? [`${proxy}/?url=${encodeURIComponent(target)}`, target] : [target];
  let lastErr;
  for (const u of tries) {
    try {
      const res = await fetch(u, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Server antwortet mit Fehler ${res.status}`);
      const text = await res.text();
      if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('Unter dem Link liegt kein Kalender (.ics).');
      return text;
    } catch (e) { lastErr = e; }
  }
  if (lastErr instanceof TypeError) {
    throw new Error(proxy ? 'Abruf fehlgeschlagen. Prüfe den Link und ob der Abo-Dienst läuft.' : 'Der Anbieter erlaubt keinen direkten Abruf. Richte den Abo-Dienst ein (Einstellungen) oder importiere die .ics-Datei.');
  }
  throw lastErr;
}
function applyIcs(sub, text) {
  const from = new Date(); from.setDate(from.getDate() - 90);
  const to = new Date(); to.setDate(to.getDate() + 400);
  sub.occ = ICS.expand(ICS.parse(text), from, to).map((o) => ({ uid: o.uid, title: o.title, loc: o.loc, desc: o.desc.slice(0, 500), s: o.s, e: o.e, allDay: o.allDay }));
  sub.lastSync = Date.now();
  sub.error = '';
}
async function syncSub(sub) {
  if (!sub.url) return;
  try { applyIcs(sub, await fetchIcs(sub.url)); }
  catch (e) { sub.error = e.message; }
  save();
}
let syncing = false;
async function syncAll(force = false) {
  if (syncing || !navigator.onLine) return;
  const due = state.subs.filter((s) => s.url && (force || !s.lastSync || Date.now() - s.lastSync > 6 * 36e5));
  if (!due.length) return;
  syncing = true;
  await Promise.all(due.map(syncSub));
  syncing = false;
  route();
  const errs = due.filter((s) => s.error).length;
  if (force) toast(errs ? `${errs} Abo(s) konnten nicht aktualisiert werden` : 'Abos aktualisiert');
}

/* ---------------- Ansichten: Bausteine ---------------- */
function occRow(o, conf) {
  const c = conf.get(o.id);
  const t = TYPE[o.type];
  return `<button class="occ" data-occ="${esc(o.id)}" style="--c:${colorOf(o)}">
    <span class="occ-time">${o.allDay ? 'ganztägig' : `${fromMin(o.s)}<small>${o.e >= 1440 ? '24:00' : fromMin(o.e)}</small>`}</span>
    <span class="occ-body"><b>${t.icon ? t.icon + ' ' : ''}${esc(o.title)}</b>
      <small>${[o.loc, o.src === 'sub' ? `Abo: ${o.sub.name}` : '', o.ev && o.ev.type === 'spiel' && o.ev.f.meet ? `Treffen ${o.ev.f.meet}${o.ev.f.meetPlace ? ' · ' + o.ev.f.meetPlace : ''}` : ''].filter(Boolean).map(esc).join(' · ')}</small>
      ${c ? `<small class="warn">⚠️ Überschneidung mit ${esc([...new Set(c)].join(', '))}</small>` : ''}</span>
  </button>`;
}
const dayLabel = (d) => d === today() ? 'Heute' : d === addDays(today(), 1) ? 'Morgen' : fmtDay(d);

function viewHome() {
  const from = today(), to = addDays(from, 20);
  const list = occurrences(from, to);
  const conf = conflicts(list);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const next = list.find((o) => o.src !== 'hol' && (o.date > from || (!o.allDay && o.e > nowMin) || o.allDay));
  const days = [...new Set([from, ...list.map((o) => o.date)])];
  const brk = breakOf(from);
  const sem = semesterOf(from);
  return `<div class="home-head"><div><p class="eyebrow">${esc(fmtDay(from, { weekday: 'long' }))}${isWeekend(from) ? ' · <span class="we-tag">Wochenende</span>' : ''}</p>
      <h1>${esc(fmtDay(from, { day: 'numeric', month: 'long', year: 'numeric' }))}</h1>
      <p class="muted small">KW ${kw(from)}${sem ? ` · ${esc(sem.name)}${brk ? ` · ${esc(brk.name)}` : ''}` : ''}${publicHolidayOn(from) ? ` · 🎉 ${esc(publicHolidayOn(from).name)}` : ''}</p></div></div>
    ${next ? `<section class="card next" style="--c:${colorOf(next)}"><p class="eyebrow">Als Nächstes</p>
      <h2>${TYPE[next.type].icon} ${esc(next.title)}</h2><p class="small">${esc(dayLabel(next.date))}, ${timeTxt(next)}${next.loc ? ' · ' + esc(next.loc) : ''}</p></section>` : ''}
    ${mensaCard()}
    ${!state.events.length && !state.subs.length ? `<section class="card empty"><h2>Willkommen! 👋</h2>
      <p>Trag deine Vorlesungen, dein Training und deine Spiele ein oder abonniere vorhandene Kalender, zum Beispiel den Stundenplan deiner Uni oder den Spielplan deines Vereins.</p>
      <div class="btn-row"><a class="btn btn-primary" href="#/neu">＋ Termin eintragen</a><a class="btn btn-soft" href="#/abos">Kalender abonnieren</a></div>
      <p class="small muted">Tipp: Lege in den Einstellungen dein Semester an, dann laufen Vorlesungen automatisch nur in der Vorlesungszeit.</p></section>` : ''}
    ${days.map((d) => {
      const items = list.filter((o) => o.date === d);
      if (!items.length && d !== from) return '';
      return `<section class="day-group ${isWeekend(d) ? 'is-we' : ''}"><h3><a href="#/tag/${d}">${esc(dayLabel(d))}</a>${d !== from && d !== addDays(from, 1) ? '' : ` <span class="muted small">${esc(fmtDay(d, { day: 'numeric', month: 'short' }))}</span>`}${isWeekend(d) ? ' <span class="we-tag">WE</span>' : ''}</h3>
        ${items.length ? items.map((o) => occRow(o, conf)).join('') : '<p class="muted small">Heute keine Termine. 🎉</p>'}</section>`;
    }).join('')}
    <p class="muted small center">Zeigt die nächsten drei Wochen. Mehr in Woche und Monat.</p>`;
}

/* Zeitraster für Woche und Tag */
function grid(days) {
  const list = occurrences(days[0], days[days.length - 1]);
  const conf = conflicts(list);
  let startH = state.settings.dayStart, endH = state.settings.dayEnd;
  list.filter((o) => !o.allDay).forEach((o) => { startH = Math.min(startH, Math.floor(o.s / 60)); endH = Math.max(endH, Math.ceil(o.e / 60)); });
  endH = Math.min(24, Math.max(endH, startH + 1));
  const PX = 0.9; // Pixel pro Minute
  const H = (endH - startH) * 60 * PX;
  const allDayRow = days.some((d) => list.some((o) => o.date === d && o.allDay));
  const col = (d) => {
    const items = list.filter((o) => o.date === d && !o.allDay);
    // überlappende Termine nebeneinander
    const lanes = [];
    const placed = items.map((o) => {
      let lane = lanes.findIndex((end) => end <= o.s);
      if (lane < 0) { lane = lanes.length; lanes.push(0); }
      lanes[lane] = o.e;
      return { o, lane };
    });
    const clusters = placed.map((p) => Math.max(...placed.filter((q) => q.o.s < p.o.e && q.o.e > p.o.s).map((q) => q.lane)) + 1);
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    return `<div class="g-col ${isWeekend(d) ? 'is-we' : ''} ${d === today() ? 'is-today' : ''}" data-date="${d}" style="height:${H}px">
      ${placed.map(({ o, lane }, i) => {
        const top = (Math.max(o.s, startH * 60) - startH * 60) * PX, h = Math.max(18, (Math.min(o.e, endH * 60) - Math.max(o.s, startH * 60)) * PX - 2);
        const w = 100 / clusters[i];
        return `<button class="g-ev ${conf.has(o.id) ? 'conflict' : ''} ${o.src === 'sub' ? 'is-sub' : ''}" data-occ="${esc(o.id)}" style="--c:${colorOf(o)};top:${top}px;height:${h}px;left:calc(${lane * w}% + 1px);width:calc(${w}% - 3px)">
          <b>${esc(o.title)}</b><span>${fromMin(o.s)}${o.loc ? ' · ' + esc(o.loc) : ''}</span></button>`;
      }).join('')}
      ${d === today() && nowMin >= startH * 60 && nowMin <= endH * 60 ? `<i class="now" style="top:${(nowMin - startH * 60) * PX}px"></i>` : ''}
    </div>`;
  };
  return `<div class="grid-wrap"><div class="grid" style="--cols:${days.length}">
    <div class="g-head"><span></span>${days.map((d) => `<a href="#/tag/${d}" class="${isWeekend(d) ? 'is-we' : ''} ${d === today() ? 'is-today' : ''}"><small>${WD_SHORT[wd(d)]}</small><b>${parse(d).getDate()}</b></a>`).join('')}</div>
    ${allDayRow ? `<div class="g-allday"><span class="muted">ganzt.</span>${days.map((d) => `<div class="${isWeekend(d) ? 'is-we' : ''}">${list.filter((o) => o.date === d && o.allDay).map((o) => `<button class="ad-ev" data-occ="${esc(o.id)}" style="--c:${colorOf(o)}">${esc(o.title)}</button>`).join('')}</div>`).join('')}</div>` : ''}
    <div class="g-body"><div class="g-times" style="height:${H}px">${Array.from({ length: endH - startH }, (_, i) => `<span style="top:${i * 60 * PX}px">${pad(startH + i)}:00</span>`).join('')}</div>
      ${days.map(col).join('')}
      <div class="g-lines" style="height:${H}px;--hpx:${60 * PX}px"></div></div>
  </div></div>`;
}

function viewWeek(d) {
  const mon = mondayOf(d || today());
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const sun = days[6];
  return `<div class="cal-nav"><a class="icon-btn" href="#/woche/${addDays(mon, -7)}" aria-label="Vorherige Woche">‹</a>
      <div><b>KW ${kw(mon)}</b><span class="muted small">${esc(fmtDay(mon, { day: 'numeric', month: 'short' }))} – ${esc(fmtDay(sun, { day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>
      <a class="icon-btn" href="#/woche/${addDays(mon, 7)}" aria-label="Nächste Woche">›</a></div>
    ${mon !== mondayOf(today()) ? `<p class="center"><a class="btn btn-soft btn-sm" href="#/woche">Zur aktuellen Woche</a></p>` : ''}
    ${grid(days)}
    ${legend()}`;
}
function viewDay(d) {
  d = d || today();
  const list = occurrences(d, d);
  const conf = conflicts(list);
  return `<div class="cal-nav"><a class="icon-btn" href="#/tag/${addDays(d, -1)}" aria-label="Vorheriger Tag">‹</a>
      <div><b>${esc(fmtDay(d, { weekday: 'long' }))}${isWeekend(d) ? ' <span class="we-tag">WE</span>' : ''}</b><span class="muted small">${esc(fmtDay(d, { day: 'numeric', month: 'long', year: 'numeric' }))}${breakOf(d) ? ' · ' + esc(breakOf(d).name) : ''}</span></div>
      <a class="icon-btn" href="#/tag/${addDays(d, 1)}" aria-label="Nächster Tag">›</a></div>
    <p class="center small"><a href="#/woche/${d}">Woche</a> · <a href="#/monat/${d.slice(0, 7)}">Monat</a>${d !== today() ? ` · <a href="#/tag">Heute</a>` : ''}</p>
    ${grid([d])}
    ${list.length ? `<section class="card">${list.map((o) => occRow(o, conf)).join('')}</section>` : ''}`;
}
function viewMonth(ym) {
  ym = ym || today().slice(0, 7);
  const first = `${ym}-01`;
  const start = mondayOf(first);
  const [y, m] = ym.split('-').map(Number);
  const lastDay = iso(new Date(y, m, 0));
  const end = addDays(mondayOf(lastDay), 6);
  const list = occurrences(start, end);
  const conf = conflicts(list);
  const prev = iso(new Date(y, m - 2, 1)).slice(0, 7), next = iso(new Date(y, m, 1)).slice(0, 7);
  const cells = [];
  for (let d = start; d <= end; d = addDays(d, 1)) cells.push(d);
  return `<div class="cal-nav"><a class="icon-btn" href="#/monat/${prev}" aria-label="Vorheriger Monat">‹</a>
      <div><b>${esc(parse(first).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }))}</b></div>
      <a class="icon-btn" href="#/monat/${next}" aria-label="Nächster Monat">›</a></div>
    <div class="month">
      ${WD_SHORT.map((w, i) => `<div class="m-wd ${state.settings.weekend.includes(i) ? 'is-we' : ''}">${w}</div>`).join('')}
      ${cells.map((d) => {
        const items = list.filter((o) => o.date === d);
        const hasConf = items.some((o) => conf.has(o.id));
        return `<a class="m-cell ${d.slice(0, 7) !== ym ? 'other' : ''} ${isWeekend(d) ? 'is-we' : ''} ${d === today() ? 'is-today' : ''} ${breakOf(d) ? 'is-break' : ''}" href="#/tag/${d}" aria-label="${esc(fmtDay(d))}: ${items.length} Termine">
          <span class="m-num">${parse(d).getDate()}${hasConf ? ' <span class="m-warn" title="Überschneidung">⚠️</span>' : ''}</span>
          <span class="m-items">${items.slice(0, 3).map((o) => `<i style="--c:${colorOf(o)}"><em>${esc(o.title)}</em></i>`).join('')}${items.length > 3 ? `<small>+${items.length - 3}</small>` : ''}</span></a>`;
      }).join('')}
    </div>
    ${legend()}
    ${state.semesters.length ? '<p class="muted small"><span class="brk-key"></span> vorlesungsfreie Zeit</p>' : ''}`;
}
function legend() {
  const used = new Set([...state.events.map((e) => e.type), ...state.subs.map((s) => s.type), ...(Object.keys(state.study || {}).length ? ['lernen'] : []), ...(state.settings.region ? ['frei'] : [])]);
  return `<div class="legend">${TYPES.filter((t) => used.has(t.id)).map((t) => `<span><i style="background:${t.color}"></i>${t.icon || '🎉'} ${t.name}</span>`).join('')}<span><i class="we-key"></i>Wochenende</span></div>`;
}

/* ---------------- Termin anlegen / bearbeiten ---------------- */
let form = null;
function viewForm(id, params) {
  const ev = id ? state.events.find((e) => e.id === id) : null;
  if (id && !ev) return '<p>Termin nicht gefunden.</p>';
  if (!form || form.id !== (id || 'neu')) {
    const type = (params.get('type') && TYPE[params.get('type')]) ? params.get('type') : 'vorlesung';
    const t = params.get('t') || '10:00';
    form = ev ? JSON.parse(JSON.stringify(ev)) : {
      id: 'neu', type, title: '', date: params.get('d') || today(), allDay: false, start: t, end: fromMin(Math.min(toMin(t) + 90, 1439)),
      repeat: type === 'vorlesung' || type === 'training' ? 'weekly' : 'none', until: '', semesterOnly: !!TYPE[type].semester, skip: [], f: {}, notes: ''
    };
    form.id = id || 'neu';
  }
  const f = form, T = TYPE[f.type];
  const field = (x) => x.options
    ? `<label class="field">${x.label}<select data-ff="${x.k}"><option value="">–</option>${x.options.map((o) => `<option ${f.f[x.k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`
    : `<label class="field">${x.label}<input ${x.time ? 'type="time"' : ''} data-ff="${x.k}" value="${esc(f.f[x.k] || '')}" autocomplete="off"></label>`;
  return `<a class="back" href="javascript:history.back()">‹ Zurück</a>
    <h1>${id ? 'Termin bearbeiten' : 'Neuer Termin'}</h1>
    <form id="evForm" class="card" novalidate>
      <div class="types">${PICK_TYPES.map((t) => `<button type="button" data-type="${t.id}" aria-pressed="${f.type === t.id}" style="--c:${t.color}"><span>${t.icon}</span>${t.name}</button>`).join('')}</div>
      <label class="field">Titel <span class="muted small">(optional – sonst automatisch)</span><input id="fTitle" value="${esc(f.title)}" placeholder="${esc(titleOf({ ...f, title: '' }))}" autocomplete="off"></label>
      <div class="grid2">${T.fields.map(field).join('')}</div>
      <div class="grid2">
        <label class="field">Datum${f.repeat !== 'none' ? ' (erster Termin)' : ''}<input type="date" id="fDate" value="${f.date}" required></label>
        <label class="field check-field"><input type="checkbox" id="fAllDay" ${f.allDay ? 'checked' : ''}> ganztägig</label>
      </div>
      ${f.allDay ? '' : `<div class="grid2"><label class="field">Beginn<input type="time" id="fStart" value="${f.start}" required></label><label class="field">Ende<input type="time" id="fEnd" value="${f.end}" required></label></div>`}
      <label class="field">Wiederholung<select id="fRepeat">
        <option value="none" ${f.repeat === 'none' ? 'selected' : ''}>einmalig</option>
        <option value="weekly" ${f.repeat === 'weekly' ? 'selected' : ''}>jede Woche (${WD_LONG[wd(f.date)]})</option>
        <option value="biweekly" ${f.repeat === 'biweekly' ? 'selected' : ''}>alle 2 Wochen</option></select></label>
      ${f.repeat !== 'none' ? `<div class="grid2"><label class="field">Bis (optional)<input type="date" id="fUntil" value="${f.until || ''}" min="${f.date}"></label>
        <label class="field check-field"><input type="checkbox" id="fSem" ${f.semesterOnly ? 'checked' : ''}> nur in der Vorlesungszeit</label></div>
        ${f.semesterOnly && !state.semesters.length ? '<p class="small muted">Noch kein Semester angelegt – der Termin läuft durchgehend. <a href="#/einstellungen">Semester anlegen</a></p>' : ''}
        ${(f.skip || []).length ? `<p class="small">Fällt aus am: ${f.skip.slice().sort().map((d) => `<button type="button" class="chip-x" data-unskip="${d}">${esc(fmtDay(d, { day: 'numeric', month: 'short' }))} ✕</button>`).join(' ')}</p>` : ''}` : ''}
      <label class="field">Notizen<textarea id="fNotes" rows="2">${esc(f.notes || '')}</textarea></label>
      <div id="confBox"></div>
      <div class="btn-row"><button class="btn btn-primary" type="submit">Speichern</button>${id ? '<button class="btn btn-danger" type="button" data-action="delete">Löschen</button>' : ''}</div>
    </form>`;
}
function readForm() {
  const f = form;
  const v = (id) => ($(id) ? $(id).value : undefined);
  f.title = (v('fTitle') || '').trim();
  f.date = v('fDate') || f.date;
  f.allDay = $('fAllDay').checked;
  if (!f.allDay) { f.start = v('fStart') || f.start; f.end = v('fEnd') || f.end; }
  f.repeat = v('fRepeat');
  if ($('fUntil')) f.until = v('fUntil');
  if ($('fSem')) f.semesterOnly = $('fSem').checked;
  f.notes = v('fNotes') || '';
  document.querySelectorAll('[data-ff]').forEach((el) => { f.f[el.dataset.ff] = el.value.trim(); });
}
/* Überschneidungen des Formular-Termins in den nächsten 120 Tagen */
function formConflicts(f) {
  if (f.allDay) return [];
  const from = f.date < today() ? today() : f.date, to = addDays(from, 120);
  const saved = state.events;
  state.events = [...saved.filter((e) => e.id !== f.id), { ...f, id: '__form' }];
  const list = occurrences(from, to);
  state.events = saved;
  const conf = conflicts(list);
  return list.filter((o) => o.ev && o.ev.id === '__form' && conf.has(o.id)).map((o) => ({ date: o.date, with: [...new Set(conf.get(o.id))] }));
}

/* ---------------- Detail eines Termins ---------------- */
function showOcc(id) {
  const from = id.includes('@') ? id.split('@')[1] : id.split(':').pop();
  const o = occurrences(from, from).find((x) => x.id === id);
  if (!o) return;
  const conf = conflicts(occurrences(o.date, o.date)).get(o.id);
  const t = TYPE[o.type];
  const f = o.ev ? o.ev.f || {} : {};
  const rows = o.ev ? t.fields.filter((x) => f[x.k]).map((x) => `<dt>${x.label}</dt><dd>${esc(f[x.k])}</dd>`).join('') : '';
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="d-head" style="--c:${colorOf(o)}"><span class="d-type">${t.icon ? t.icon + ' ' : ''}${t.name}${o.src === 'sub' ? ` · Abo „${esc(o.sub.name)}“` : ''}</span>
      <button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    <h2>${esc(o.title)}</h2>
    <p>${esc(fmtDay(o.date))}${isWeekend(o.date) ? ' <span class="we-tag">WE</span>' : ''}<br><b>${timeTxt(o)}</b>${o.ev && o.ev.repeat !== 'none' ? ` · ${o.ev.repeat === 'weekly' ? 'jede Woche' : 'alle 2 Wochen'}` : ''}</p>
    ${o.loc ? `<p>📍 ${esc(o.loc)}</p>` : ''}
    ${rows ? `<dl>${rows}</dl>` : ''}
    ${o.ev && o.ev.notes ? `<p class="small">${esc(o.ev.notes)}</p>` : ''}
    ${o.src === 'sub' && o.o.desc ? `<p class="small muted desc">${esc(o.o.desc)}</p>` : ''}
    ${conf ? `<p class="warn">⚠️ Überschneidung mit ${esc([...new Set(conf)].join(', '))}</p>` : ''}
    <div class="btn-row">
      ${o.src === 'own' ? `<a class="btn btn-primary" href="#/bearbeiten/${o.ev.id}" data-close>Bearbeiten</a>` : ''}
      ${o.src === 'own' && o.ev.repeat !== 'none' ? `<button class="btn btn-soft" data-skip="${esc(o.id)}">Nur diesen Termin ausfallen lassen</button>` : ''}
      ${o.src === 'sub' ? `<button class="btn btn-soft" data-hide="${esc(`sub:${o.sub.id}:${o.o.uid}:${o.o.s}`)}">Diesen Termin ausblenden</button>` : ''}
      ${o.src === 'study' ? `<button class="btn btn-primary" data-studytoggle="${o.plan.id}:${o.idx}">${o.block.done ? 'Doch nicht erledigt' : '✓ Erledigt'}</button><a class="btn btn-soft" href="#/lernen/${encodeURIComponent(o.plan.key)}" data-close>Zum Lernplan</a>` : ''}
    </div>`;
  dlg.showModal();
}
$('dlg').addEventListener('click', (e) => {
  const dlg = $('dlg');
  if (e.target === dlg || e.target.closest('[data-close]')) { dlg.close(); return; }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.skip) {
    const [evId, date] = b.dataset.skip.split('@');
    const ev = state.events.find((x) => x.id === evId);
    ev.skip = [...new Set([...(ev.skip || []), date])];
    save(); dlg.close(); route(); toast('Termin fällt an diesem Tag aus');
  } else if (b.dataset.studytoggle) {
    const [pid, i] = b.dataset.studytoggle.split(':');
    const blk = state.study[pid].blocks[+i];
    blk.done = !blk.done;
    save(); dlg.close(); route(); toast(blk.done ? 'Super, Block erledigt! 💪' : 'Wieder offen');
  } else if (b.dataset.hide) {
    state.hidden[b.dataset.hide] = true;
    save(); dlg.close(); route(); toast('Termin ausgeblendet');
  }
});

/* ---------------- Abos ---------------- */
function viewSubs() {
  const proxy = state.settings.proxy;
  return `<h1>Kalender-Abos</h1>
    <p class="muted small">Abonniere Kalender, zum Beispiel deinen Uni-Stundenplan, den Trainingsplan oder den Spielplan deiner Liga. Die Termine werden automatisch aktualisiert und lassen sich hier nicht bearbeiten, nur ausblenden.</p>
    ${!proxy ? `<p class="note">Viele Anbieter erlauben keinen direkten Abruf durch Web-Apps. Falls ein Abo nicht lädt, richte einmalig den <a href="#/einstellungen">Abo-Dienst</a> ein oder importiere die .ics-Datei.</p>` : ''}
    ${state.subs.map((s) => `<section class="card sub ${s.off ? 'off' : ''}" style="--c:${s.color || TYPE[s.type].color}">
      <div class="sub-head"><div><b>${TYPE[s.type].icon} ${esc(s.name)}</b>
        <small class="muted">${s.url ? esc(s.url.replace(/^https?:\/\//, '').slice(0, 48)) + (s.url.length > 56 ? '…' : '') : 'importierte Datei'}</small></div>
        <label class="switch"><input type="checkbox" data-subtoggle="${s.id}" ${s.off ? '' : 'checked'}><span>sichtbar</span></label></div>
      <p class="small">${(s.occ || []).length} Termine · ${TYPE[s.type].name}${s.lastSync ? ` · aktualisiert ${new Date(s.lastSync).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</p>
      ${s.error ? `<p class="warn small">⚠️ ${esc(s.error)}</p>` : ''}
      <div class="btn-row">${s.url ? `<button class="btn btn-soft btn-sm" data-subsync="${s.id}">⟳ Aktualisieren</button>` : ''}
        <select class="btn-sm sel" data-subtype="${s.id}" aria-label="Termin-Art">${PICK_TYPES.map((t) => `<option value="${t.id}" ${s.type === t.id ? 'selected' : ''}>${t.icon} ${t.name}</option>`).join('')}</select>
        <button class="btn btn-danger btn-sm" data-subdel="${s.id}">Entfernen</button></div>
    </section>`).join('')}
    <section class="card"><h2>Neues Abo</h2>
      <form id="subForm">
        <label class="field">Name<input id="sName" placeholder="z. B. Stundenplan WiSe" required autocomplete="off"></label>
        <label class="field">Abo-Link (https:// oder webcal://)<input id="sUrl" type="url" placeholder="https://…/kalender.ics" required autocomplete="off"></label>
        <label class="field">Termine gehören zu<select id="sType">${PICK_TYPES.map((t) => `<option value="${t.id}">${t.icon} ${t.name}</option>`).join('')}</select></label>
        <button class="btn btn-primary btn-block" type="submit">Abonnieren</button>
      </form>
      <p class="small muted" style="margin-top:12px">Wo finde ich den Link? In vielen Uni-Portalen unter „Stundenplan exportieren/abonnieren“, bei Google Kalender unter Einstellungen → Kalender → „Privatadresse im iCal-Format“, bei Liga-Portalen oft als „Kalender abonnieren“.</p>
    </section>
    <section class="card"><h2>.ics-Datei importieren</h2>
      <p class="small muted">Für Kalender ohne Abo-Link. Importierte Dateien werden nicht automatisch aktualisiert.</p>
      <label class="field">Termine gehören zu<select id="iType">${PICK_TYPES.map((t) => `<option value="${t.id}">${t.icon} ${t.name}</option>`).join('')}</select></label>
      <button class="btn btn-soft btn-block" data-action="import-ics">Datei auswählen</button>
    </section>
    ${Object.keys(state.hidden).length ? `<p class="center"><button class="btn btn-soft btn-sm" data-action="unhide">Ausgeblendete Abo-Termine wieder anzeigen (${Object.keys(state.hidden).length})</button></p>` : ''}
    <input type="file" id="icsFile" accept=".ics,text/calendar" hidden>`;
}

/* ---------------- Einstellungen ---------------- */
function viewSettings() {
  const s = state.settings;
  return `<h1>Einstellungen</h1>
    <section class="card"><h2>Wochenende</h2>
      <p class="small muted">Tippe die Tage an, die für dich zum Wochenende gehören. Sie werden im Kalender farbig hervorgehoben.</p>
      <div class="wd-pick">${WD_SHORT.map((w, i) => `<button data-we="${i}" aria-pressed="${s.weekend.includes(i)}" title="${WD_LONG[i]}">${w}</button>`).join('')}</div>
      <p class="small">${s.weekend.length ? `Dein Wochenende: ${s.weekend.slice().sort().map((i) => WD_LONG[i]).join(', ')}` : 'Kein Wochenende ausgewählt.'}
        ${JSON.stringify(s.weekend.slice().sort()) !== '[3,4,5,6]' ? ' · <button class="link" data-action="we-default">Standard (Do–So)</button>' : ''}</p>
    </section>

    <section class="card"><h2>Semester & vorlesungsfreie Zeit</h2>
      <p class="small muted">Vorlesungen mit „nur in der Vorlesungszeit“ laufen nur innerhalb eines Semesters und fallen in Pausen aus.</p>
      ${state.semesters.map((sem) => `<div class="sem"><div class="sem-head"><b>${esc(sem.name)}</b><span class="small muted">${esc(fmtDay(sem.start, { day: 'numeric', month: 'short', year: 'numeric' }))} – ${esc(fmtDay(sem.end, { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
          <button class="x" data-semdel="${sem.id}" aria-label="Semester löschen">✕</button></div>
        ${(sem.breaks || []).map((b, i) => `<div class="brk">🏖️ ${esc(b.name)}: ${esc(fmtDay(b.start, { day: 'numeric', month: 'short' }))}${b.end !== b.start ? ' – ' + esc(fmtDay(b.end, { day: 'numeric', month: 'short' })) : ''}<button class="x" data-brkdel="${sem.id}:${i}" aria-label="Entfernen">✕</button></div>`).join('')}
        <form class="brk-form" data-sem="${sem.id}"><input name="n" placeholder="z. B. Weihnachtspause" required><input name="s" type="date" required min="${sem.start}" max="${sem.end}"><input name="e" type="date" min="${sem.start}" max="${sem.end}"><button class="btn btn-soft btn-sm">＋ Pause</button></form>
      </div>`).join('')}
      <form id="semForm" class="sem-form">
        <input id="semName" placeholder="Name, z. B. WiSe 26/27" required>
        <label class="small">Beginn der Vorlesungen<input id="semStart" type="date" required></label>
        <label class="small">Ende der Vorlesungen<input id="semEnd" type="date" required></label>
        <button class="btn btn-soft">＋ Semester anlegen</button>
      </form>
    </section>

    <section class="card"><h2>Abo-Dienst</h2>
      <p class="small muted">Damit auch Abos von Google, Uni-Systemen und Vereinsseiten laden, braucht die App einen kleinen Weiterleitungsdienst. Er speichert nichts und lässt sich kostenlos einrichten (Anleitung im App-Ordner unter <code>abo-dienst/ANLEITUNG.md</code>).</p>
      <label class="field">Adresse des Abo-Dienstes<input id="proxy" type="url" value="${esc(s.proxy)}" placeholder="https://studi-kalender-abo.DEINNAME.workers.dev" autocomplete="off"></label>
      <button class="btn btn-soft btn-sm" data-action="proxy-test">Verbindung testen</button>
    </section>

    <section class="card"><h2>Export mit Erinnerung</h2>
      <p class="small muted">Exportiere deine eigenen Termine als .ics-Datei und öffne sie im Handy-Kalender. So bekommst du Erinnerungen, auch wenn die App geschlossen ist.</p>
      <div class="grid2"><label class="field">Von<input type="date" id="exFrom" value="${today()}"></label><label class="field">Bis<input type="date" id="exTo" value="${(semesterOf(today()) || {}).end || addDays(today(), 120)}"></label></div>
      <label class="field">Erinnerung<select id="exAlarm"><option value="">keine</option><option value="10">10 Minuten vorher</option><option value="15" selected>15 Minuten vorher</option><option value="30">30 Minuten vorher</option><option value="60">1 Stunde vorher</option></select></label>
      <label class="check-field small"><input type="checkbox" id="exMeet" checked> Bei Spielen zur Treffzeit erinnern (falls eingetragen)</label>
      <label class="check-field small"><input type="checkbox" id="exSubs"> Abo-Termine mit exportieren</label>
      <button class="btn btn-primary btn-block" data-action="export-ics" style="margin-top:10px">.ics-Datei herunterladen</button>
    </section>

    <section class="card"><h2>Ansicht</h2>
      <div class="grid2"><label class="field">Tag beginnt um<select id="dayStart">${Array.from({ length: 13 }, (_, i) => `<option value="${i}" ${s.dayStart === i ? 'selected' : ''}>${pad(i)}:00</option>`).join('')}</select></label>
        <label class="field">Tag endet um<select id="dayEnd">${Array.from({ length: 12 }, (_, i) => i + 13).map((h) => `<option value="${h}" ${s.dayEnd === h ? 'selected' : ''}>${pad(h)}:00</option>`).join('')}</select></label></div>
      <p class="small muted">Liegt ein Termin außerhalb, wird das Raster automatisch erweitert.</p>
    </section>

    <section class="card"><h2>Daten</h2>
      <div class="btn-row"><button class="btn btn-soft" data-action="backup">Sicherung speichern</button><button class="btn btn-soft" data-action="restore">Sicherung einspielen</button></div>
      <button class="btn btn-danger btn-block" data-action="reset" style="margin-top:10px">Alles löschen</button>
      <input type="file" id="backupFile" accept="application/json,.json" hidden>
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

/* ---------------- Router ---------------- */
function route() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg] = path.split('/');
  const params = new URLSearchParams(query);
  const tab = { '': 'heute', woche: 'woche', tag: 'woche', monat: 'monat', lernen: 'lernen', mehr: 'mehr', abos: 'mehr', einstellungen: 'mehr', mensa: 'mehr', ferien: 'mehr' }[page] || '';
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  $('fab').hidden = !['', 'woche', 'tag', 'monat'].includes(page);
  if (page !== 'neu' && page !== 'bearbeiten') form = null;
  if (page === 'ferien' || state.settings.showFer) loadFerien();
  view.innerHTML =
    page === 'woche' ? viewWeek(arg) :
    page === 'tag' ? viewDay(arg) :
    page === 'monat' ? viewMonth(arg) :
    page === 'abos' ? viewSubs() :
    page === 'lernen' ? viewStudy(arg) :
    page === 'mehr' ? viewMore() :
    page === 'mensa' ? viewMensa() :
    page === 'ferien' ? viewHolidays() :
    page === 'einstellungen' ? viewSettings() :
    page === 'neu' ? viewForm(null, params) :
    page === 'bearbeiten' ? viewForm(arg, params) : viewHome();
  if (page === 'woche' || page === 'tag') {
    const body = view.querySelector('.grid-wrap');
    const now = view.querySelector('.now');
    if (body && now && body.scrollHeight > body.clientHeight) body.scrollTop = now.offsetTop - 120;
  }
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
view.addEventListener('click', async (e) => {
  const occ = e.target.closest('[data-occ]');
  if (occ) { showOcc(occ.dataset.occ); return; }
  // Klick in eine freie Stelle des Rasters → neuer Termin zu dieser Zeit
  const colEl = e.target.closest('.g-col');
  if (colEl && e.target === colEl) {
    const r = colEl.getBoundingClientRect();
    const startH = +(view.querySelector('.g-times span') || { textContent: '07' }).textContent.slice(0, 2);
    const min = Math.round(((e.clientY - r.top) / 0.9 + startH * 60) / 15) * 15;
    location.hash = `#/neu?d=${colEl.dataset.date}&t=${fromMin(Math.min(min, 23 * 60))}`;
    return;
  }
  const b = e.target.closest('button');
  if (!b) return;
  /* Mensa & Lernen */
  if (b.dataset.action === 'mensa-near') {
    navigator.geolocation.getCurrentPosition((p) => mensaSearch(p.coords.latitude, p.coords.longitude), () => toast('Standort nicht verfügbar – gib eine Stadt ein'), { timeout: 15000 });
    return;
  }
  if (b.dataset.mensapick) { const c = mensaResults.find((x) => String(x.id) === b.dataset.mensapick); state.settings.mensa = { id: c.id, name: c.name, city: c.city }; save(); route(); toast('Mensa gespeichert'); return; }
  if (b.dataset.action === 'mensa-change') { state.settings.mensa = null; mensaResults = null; save(); route(); return; }
  if (b.dataset.mday) { mensaDay = b.dataset.mday; route(); return; }
  if (b.dataset.studydel) { if (confirm('Lernplan löschen?')) { delete state.study[b.dataset.studydel]; save(); route(); } return; }
  /* Formular */
  if (form && b.dataset.type) {
    readForm();
    form.type = b.dataset.type;
    // Standard-Wiederholung der Termin-Art übernehmen, solange sie nicht selbst gewählt wurde
    if (!form.repeatTouched && form.id === 'neu') form.repeat = ['vorlesung', 'training'].includes(form.type) ? 'weekly' : 'none';
    form.semesterOnly = !!TYPE[form.type].semester && form.repeat !== 'none';
    route(); return;
  }
  if (form && b.dataset.unskip) { readForm(); form.skip = form.skip.filter((d) => d !== b.dataset.unskip); route(); return; }
  if (form && b.dataset.action === 'delete') {
    if (!confirm('Diesen Termin (und alle Wiederholungen) löschen?')) return;
    state.events = state.events.filter((x) => x.id !== form.id); save(); form = null; location.hash = '#/woche'; return;
  }
  /* Einstellungen */
  if (b.dataset.we !== undefined) {
    const i = +b.dataset.we, w = state.settings.weekend;
    state.settings.weekend = w.includes(i) ? w.filter((x) => x !== i) : [...w, i].sort();
    save(); route(); return;
  }
  if (b.dataset.action === 'we-default') { state.settings.weekend = [3, 4, 5, 6]; save(); route(); return; }
  if (b.dataset.semdel) { if (confirm('Semester löschen?')) { state.semesters = state.semesters.filter((s) => s.id !== b.dataset.semdel); save(); route(); } return; }
  if (b.dataset.brkdel) { const [sid, i] = b.dataset.brkdel.split(':'); state.semesters.find((s) => s.id === sid).breaks.splice(+i, 1); save(); route(); return; }
  if (b.dataset.action === 'proxy-test') {
    state.settings.proxy = $('proxy').value.trim(); save();
    try {
      const res = await fetch(`${state.settings.proxy.replace(/\/$/, '')}/?ping=1`);
      toast(res.ok ? '✓ Abo-Dienst erreichbar' : `Abo-Dienst antwortet mit Fehler ${res.status}`);
    } catch { toast('Abo-Dienst nicht erreichbar – Adresse prüfen'); }
    return;
  }
  if (b.dataset.action === 'export-ics') return exportIcs();
  if (b.dataset.action === 'backup') return download(`studi-kalender-${today()}.json`, JSON.stringify({ app: 'studikalender', version: 1, ...state }), 'application/json');
  if (b.dataset.action === 'restore') { $('backupFile').click(); return; }
  if (b.dataset.action === 'reset') { if (confirm('Wirklich alle Termine, Abos und Einstellungen löschen?')) { localStorage.removeItem(KEY); location.reload(); } return; }
  /* Abos */
  if (b.dataset.subsync) { const s = state.subs.find((x) => x.id === b.dataset.subsync); b.disabled = true; b.textContent = 'Lädt …'; await syncSub(s); route(); toast(s.error ? 'Aktualisierung fehlgeschlagen' : `${s.occ.length} Termine geladen`); return; }
  if (b.dataset.subdel) { if (confirm('Abo entfernen?')) { state.subs = state.subs.filter((x) => x.id !== b.dataset.subdel); save(); route(); } return; }
  if (b.dataset.action === 'import-ics') { $('icsFile').click(); return; }
  if (b.dataset.action === 'unhide') { state.hidden = {}; save(); route(); return; }
});
view.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'region') { state.settings.region = t.value; save(); route(); return; }
  if (t.dataset.setting) { state.settings[t.dataset.setting] = t.checked; save(); route(); return; }
  if (t.id === 'mensaPrice' || t.id === 'mensaVeg') { state.settings[t.id] = t.value; save(); route(); return; }
  if (t.dataset.sdone) { const [pid, i] = t.dataset.sdone.split(':'); state.study[pid].blocks[+i].done = t.checked; save(); route(); return; }
  if (form && ['fRepeat', 'fAllDay', 'fSem', 'fDate'].includes(t.id)) {
    readForm();
    if (t.id === 'fRepeat') { form.repeatTouched = true; if (t.value !== 'none' && TYPE[form.type].semester) form.semesterOnly = true; }
    route(); return;
  }
  if (t.dataset.subtoggle) { const s = state.subs.find((x) => x.id === t.dataset.subtoggle); s.off = !t.checked; save(); route(); return; }
  if (t.dataset.subtype) { const s = state.subs.find((x) => x.id === t.dataset.subtype); s.type = t.value; save(); route(); return; }
  if (t.id === 'proxy') { state.settings.proxy = t.value.trim(); save(); toast('Gespeichert'); return; }
  if (t.id === 'dayStart' || t.id === 'dayEnd') { state.settings[t.id] = +t.value; save(); return; }
  if (t.id === 'icsFile' && t.files[0]) {
    const file = t.files[0];
    file.text().then((text) => {
      if (!/BEGIN:VCALENDAR/i.test(text)) { toast('Das ist keine Kalender-Datei'); return; }
      const sub = { id: uid(), name: file.name.replace(/\.ics$/i, ''), url: '', type: $('iType').value };
      applyIcs(sub, text);
      state.subs.push(sub); save(); route(); toast(`${sub.occ.length} Termine importiert`);
    });
    t.value = '';
  }
  if (t.id === 'backupFile' && t.files[0]) {
    t.files[0].text().then((text) => {
      try {
        const d = JSON.parse(text);
        if (!d || !Array.isArray(d.events)) throw new Error();
        state = { settings: { ...state.settings, ...d.settings }, events: d.events, semesters: d.semesters || [], subs: d.subs || [], hidden: d.hidden || {}, study: d.study || {} };
        save(); route(); toast('Sicherung eingespielt');
      } catch { toast('Die Datei konnte nicht gelesen werden'); }
    });
    t.value = '';
  }
});
view.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fm = e.target;
  if (fm.id === 'studyForm') { studySubmit(fm); return; }
  if (fm.id === 'mensaForm') { mensaCity($('mensaCity').value); return; }
  if (fm.id === 'evForm') {
    readForm();
    const f = form;
    if (!f.date) { toast('Bitte ein Datum wählen'); return; }
    if (!f.allDay && toMin(f.end) <= toMin(f.start)) { toast('Das Ende muss nach dem Beginn liegen'); return; }
    if (f.repeat === 'none') { f.until = ''; f.semesterOnly = false; }
    const cs = formConflicts(f);
    if (cs.length && !fm.dataset.confirmed) {
      $('confBox').innerHTML = `<div class="note">⚠️ Überschneidung${cs.length > 1 ? `en an ${cs.length} Tagen` : ''}: ${cs.slice(0, 3).map((c) => `${esc(fmtDay(c.date, { weekday: 'short', day: 'numeric', month: 'short' }))} mit ${esc(c.with.join(', '))}`).join('; ')}${cs.length > 3 ? ' …' : ''}<br><b>Trotzdem speichern?</b> Dann noch einmal auf „Speichern“ tippen.</div>`;
      fm.dataset.confirmed = '1';
      return;
    }
    const rec = { ...f, id: f.id === 'neu' ? uid() : f.id };
    delete rec.repeatTouched;
    const i = state.events.findIndex((x) => x.id === rec.id);
    if (i >= 0) state.events[i] = rec; else state.events.push(rec);
    save(); form = null;
    toast('Gespeichert');
    location.hash = `#/woche/${rec.date < today() ? today() : rec.date}`;
  } else if (fm.id === 'subForm') {
    const sub = { id: uid(), name: $('sName').value.trim(), url: normUrl($('sUrl').value), type: $('sType').value, occ: [] };
    state.subs.push(sub); save();
    const btn = fm.querySelector('button'); btn.disabled = true; btn.textContent = 'Lädt …';
    await syncSub(sub);
    route();
    toast(sub.error ? 'Abo gespeichert, aber noch nicht geladen' : `${sub.occ.length} Termine abonniert`);
  } else if (fm.id === 'semForm') {
    const start = $('semStart').value, end = $('semEnd').value;
    if (end < start) { toast('Das Ende liegt vor dem Beginn'); return; }
    state.semesters.push({ id: uid(), name: $('semName').value.trim(), start, end, breaks: [] });
    state.semesters.sort((a, b) => a.start.localeCompare(b.start));
    save(); route(); toast('Semester angelegt');
  } else if (fm.classList.contains('brk-form')) {
    const sem = state.semesters.find((s) => s.id === fm.dataset.sem);
    const fd = new FormData(fm);
    const s = fd.get('s'), en = fd.get('e') || s;
    if (en < s) { toast('Das Ende liegt vor dem Beginn'); return; }
    sem.breaks.push({ name: fd.get('n').trim(), start: s, end: en });
    sem.breaks.sort((a, b) => a.start.localeCompare(b.start));
    save(); route();
  }
});

/* Wischen in Woche/Tag/Monat */
let touch = null;
view.addEventListener('touchstart', (e) => { if (e.touches.length === 1) touch = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
view.addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || e.target.closest('.grid-wrap') && view.querySelector('.grid-wrap').scrollWidth > view.querySelector('.grid-wrap').clientWidth) return;
  const nav = view.querySelectorAll('.cal-nav a.icon-btn');
  if (nav.length === 2) location.hash = nav[dx < 0 ? 1 : 0].getAttribute('href');
});

/* ---------------- Export ---------------- */
function exportIcs() {
  const from = $('exFrom').value, to = $('exTo').value;
  if (!from || !to || to < from) { toast('Bitte einen gültigen Zeitraum wählen'); return; }
  const alarm = $('exAlarm').value === '' ? null : +$('exAlarm').value;
  const withSubs = $('exSubs').checked, meet = $('exMeet').checked;
  const list = occurrences(from, to).filter((o) => o.src === 'own' || withSubs);
  const at = (d, m) => { const x = parse(d); x.setMinutes(m); return x; };
  const evs = list.map((o) => {
    const f = o.ev ? o.ev.f || {} : {};
    let a = alarm;
    if (meet && o.type === 'spiel' && f.meet && !o.allDay) a = Math.max(0, o.s - toMin(f.meet)) + (alarm || 0);
    const t = TYPE[o.type];
    return {
      uid: `${o.id.replace(/[^a-z0-9@:.-]/gi, '')}@studi-kalender`, title: `${t.icon} ${o.title}`, start: at(o.date, o.s), end: at(o.date, Math.min(o.e, 1439)),
      allDay: o.allDay, loc: o.loc, alarmMin: o.allDay ? null : a,
      desc: [t.name, ...(o.ev ? t.fields.filter((x) => f[x.k]).map((x) => `${x.label}: ${f[x.k]}`) : []), o.ev && o.ev.notes].filter(Boolean).join('\n')
    };
  });
  if (!evs.length) { toast('Keine Termine im Zeitraum'); return; }
  download(`studi-kalender-${from}.ics`, ICS.build(evs), 'text/calendar;charset=utf-8');
  toast(`${evs.length} Termine exportiert`);
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

let toastTimer;
function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Start ---------------- */
$('fab').addEventListener('click', () => {
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  const d = page === 'tag' && arg ? arg : today();
  location.hash = `#/neu?d=${d}`;
});
window.addEventListener('online', () => syncAll());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { route(); syncAll(); } });
setInterval(() => { if (!document.hidden && !form && /^#\/(woche|tag)?/.test(location.hash || '#/')) { const y = window.scrollY; route(); window.scrollTo(0, y); } }, 5 * 60e3);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
route();
syncAll();
