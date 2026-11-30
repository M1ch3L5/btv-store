'use strict';

/* =========================================================
   Studi-Kalender – Erweiterungen
   1. Prüfungsphase & Lernplan: Lernblöcke automatisch in freie Zeiten vor der Prüfung legen
   2. Mensa-Speiseplan (OpenMensa, online)
   3. Feiertage (lokal berechnet) und Schulferien (OpenHolidays, online)
   Wird vor app.js geladen und nutzt dessen Funktionen erst beim Aufruf.
   ========================================================= */

/* ---------------- Feiertage & Ferien ---------------- */
const REGIONS = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
const holCache = new Map();
function publicHolidays(y, r) {
  const ck = `${y}-${r}`;
  if (holCache.has(ck)) return holCache.get(ck);
  const E = easter(y), off = (n) => { const d = new Date(E); d.setDate(d.getDate() + n); return iso(d); };
  const buss = (() => { const d = new Date(y, 10, 22); while (d.getDay() !== 3) d.setDate(d.getDate() - 1); return iso(d); })();
  const list = [[`${y}-01-01`, 'Neujahr'], [off(-2), 'Karfreitag'], [off(0), 'Ostersonntag', ['BB']], [off(1), 'Ostermontag'], [`${y}-05-01`, 'Tag der Arbeit'], [off(39), 'Christi Himmelfahrt'],
    [off(49), 'Pfingstsonntag', ['BB']], [off(50), 'Pfingstmontag'], [off(60), 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']], [`${y}-01-06`, 'Heilige Drei Könige', ['BW', 'BY', 'ST']],
    [`${y}-03-08`, 'Internationaler Frauentag', ['BE', 'MV']], [`${y}-08-15`, 'Mariä Himmelfahrt', ['SL']], [`${y}-09-20`, 'Weltkindertag', ['TH']], [`${y}-10-03`, 'Tag der Deutschen Einheit'],
    [`${y}-10-31`, 'Reformationstag', ['BB', 'MV', 'SN', 'ST', 'TH', 'HB', 'HH', 'NI', 'SH']], [`${y}-11-01`, 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']], [buss, 'Buß- und Bettag', ['SN']],
    [`${y}-12-25`, '1. Weihnachtstag'], [`${y}-12-26`, '2. Weihnachtstag']]
    .filter(([, , only]) => !only || only.includes(r)).map(([date, name]) => ({ date, name }));
  holCache.set(ck, list);
  return list;
}
const holOn = () => !!state.settings.region;
function publicHolidayOn(d) {
  if (!holOn()) return null;
  return publicHolidays(+d.slice(0, 4), state.settings.region).find((h) => h.date === d) || null;
}
const FER_KEY = 'studikal.ferien';
function ferienList() {
  try { const c = JSON.parse(localStorage.getItem(FER_KEY)); return c && c.r === state.settings.region ? c.list : []; } catch { return []; }
}
let ferBusy = false;
async function loadFerien(force) {
  const r = state.settings.region;
  if (!r || ferBusy || navigator.onLine === false) return;
  try { const c = JSON.parse(localStorage.getItem(FER_KEY)); if (!force && c && c.r === r && c.t > Date.now() - 7 * 864e5) return; } catch { /* egal */ }
  ferBusy = true;
  try {
    const y = new Date().getFullYear();
    const res = await fetch(`https://openholidaysapi.org/SchoolHolidays?countryIsoCode=DE&subdivisionCode=DE-${r}&languageIsoCode=DE&validFrom=${y - 1}-07-01&validTo=${y + 1}-12-31`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error();
    const list = (await res.json()).map((h) => ({ start: h.startDate, end: h.endDate, name: ((h.name || []).find((n) => n.language === 'DE') || (h.name || [])[0] || {}).text || 'Schulferien' }));
    localStorage.setItem(FER_KEY, JSON.stringify({ r, t: Date.now(), list }));
    route();
  } catch { /* offline: später erneut */ }
  ferBusy = false;
}
/* Ganztägige Einträge für Feiertage und Ferien */
function holidayOccurrences(from, to) {
  if (!holOn()) return [];
  const out = [];
  if (state.settings.showHol !== false) {
    for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) {
      for (const h of publicHolidays(y, state.settings.region)) {
        if (h.date >= from && h.date <= to) out.push({ id: `hol-${h.date}@${h.date}`, src: 'hol', type: 'frei', title: `🎉 ${h.name}`, date: h.date, allDay: true, s: 0, e: 1440, loc: '' });
      }
    }
  }
  if (state.settings.showFer) {
    for (const f of ferienList()) {
      if (f.end < from || f.start > to) continue;
      for (let d = f.start < from ? from : f.start, i = 0; d <= f.end && d <= to && i < 120; d = addDays(d, 1), i++) {
        out.push({ id: `fer-${f.start}@${d}`, src: 'hol', type: 'frei', title: `🏖️ ${f.name}`, date: d, allDay: true, s: 0, e: 1440, loc: '' });
      }
    }
  }
  return out;
}
function viewHolidays() {
  const s = state.settings;
  const t = today();
  const until = addDays(t, 365);
  const y = +t.slice(0, 4);
  const hol = holOn() ? [...publicHolidays(y, s.region), ...publicHolidays(y + 1, s.region)].filter((h) => h.date >= t && h.date <= until) : [];
  const fer = ferienList().filter((f) => f.end >= t && f.start <= until);
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>🎉 Feiertage & Ferien</h1>
    <section class="card">
      <label class="field">Bundesland<select id="region"><option value="">– bitte wählen –</option>${Object.entries(REGIONS).map(([k, n]) => `<option value="${k}" ${s.region === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="check-field small"><input type="checkbox" data-setting="showHol" ${s.showHol !== false ? 'checked' : ''}> Feiertage im Kalender zeigen</label>
      <label class="check-field small"><input type="checkbox" data-setting="holSkip" ${s.holSkip !== false ? 'checked' : ''}> Vorlesungen (nur in der Vorlesungszeit) fallen an Feiertagen aus</label>
      <label class="check-field small"><input type="checkbox" data-setting="showFer" ${s.showFer ? 'checked' : ''}> Schulferien im Kalender zeigen <span class="muted">(online, z. B. für Nebenjob, Training oder Geschwister)</span></label>
    </section>
    ${holOn() ? `<section class="card"><h2>Feiertage in ${esc(REGIONS[s.region])}</h2>
      ${hol.map((h) => `<div class="hrow"><span>${esc(fmtDay(h.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</span><b>${esc(h.name)}</b></div>`).join('')}
      <p class="small muted">Gesetzliche Feiertage berechnet die App selbst, das funktioniert auch offline.</p></section>
    <section class="card"><h2>Schulferien</h2>
      ${fer.length ? fer.map((f) => `<div class="hrow"><span>${esc(fmtDay(f.start, { day: 'numeric', month: 'short' }))} – ${esc(fmtDay(f.end, { day: 'numeric', month: 'short', year: 'numeric' }))}</span><b>${esc(f.name)}</b></div>`).join('')
        : `<p class="small muted">${navigator.onLine === false ? 'Die Schulferien werden geladen, sobald du online bist.' : 'Schulferien werden geladen …'}</p>`}
      <p class="small muted">Quelle: OpenHolidays API (openholidaysapi.org).</p></section>` : '<p class="muted small">Wähle dein Bundesland, dann erscheinen Feiertage im Kalender und Vorlesungen fallen an Feiertagen automatisch aus.</p>'}`;
}

/* ---------------- Prüfungsphase & Lernplan ---------------- */
function examKey(o) { return o.src === 'own' ? o.id : `sub:${o.sub.id}:${o.o.uid}:${o.o.s}`; }
function upcomingExams() {
  const t = today();
  return occurrences(t, addDays(t, 180)).filter((o) => o.type === 'pruefung');
}
function planFor(o) { return Object.values(state.study || {}).find((p) => p.key === examKey(o)); }
const minTxt = (m) => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h} Std.${r ? ` ${r} Min.` : ''}` : `${r} Min.`; };
/* Freie Zeitfenster eines Tages (ohne die Blöcke des Plans selbst) */
function freeSlots(d, plan) {
  const lo = Math.max(state.settings.dayStart * 60, 8 * 60), hi = Math.min(state.settings.dayEnd * 60, 21 * 60);
  let start = lo;
  if (d === today()) { const n = new Date(); start = Math.max(lo, Math.ceil((n.getHours() * 60 + n.getMinutes() + 15) / 30) * 30); }
  const busy = occurrences(d, d).filter((o) => !o.allDay && !(o.src === 'study' && o.plan.id === plan.id)).map((o) => [o.s - 15, o.e + 15]).sort((a, b) => a[0] - b[0]);
  const slots = [];
  let cur = start;
  for (const [s, e] of busy) { if (s > cur) slots.push([cur, Math.min(s, hi)]); cur = Math.max(cur, e); if (cur >= hi) break; }
  if (cur < hi) slots.push([cur, hi]);
  return slots.filter(([s, e]) => e - s >= 30);
}
/* Lernzeit verteilen: zur Prüfung hin etwas mehr, höchstens maxDay Std. pro Tag, Blöcke à blockMin mit Pausen */
function generatePlan(plan) {
  const t = today();
  const keep = plan.blocks.filter((b) => b.done || b.d < t);
  const doneMin = plan.blocks.filter((b) => b.done).reduce((a, b) => a + (b.e - b.s), 0);
  let need = Math.max(0, plan.hours * 60 - doneMin);
  const first = plan.start > t ? plan.start : t;
  const days = [];
  for (let d = first; d < plan.date; d = addDays(d, 1)) {
    if (!plan.weekend && isWeekend(d)) continue;
    if (publicHolidayOn(d) && !plan.weekend) continue;
    const slots = freeSlots(d, plan);
    const cap = Math.min(plan.maxDay * 60, slots.reduce((a, [s, e]) => a + Math.floor((e - s) / 30) * 30, 0));
    if (cap >= 30) days.push({ d, slots, cap, alloc: 0 });
  }
  // Wasserstand-Verteilung mit steigendem Gewicht
  const w = days.map((_, i) => 1 + i / Math.max(1, days.length - 1));
  for (let round = 0; round < 12 && need > 0; round++) {
    const open = days.map((x, i) => i).filter((i) => days[i].alloc < days[i].cap);
    if (!open.length) break;
    const sw = open.reduce((a, i) => a + w[i], 0);
    let used = 0;
    for (const i of open) {
      const add = Math.min(days[i].cap - days[i].alloc, Math.max(30, Math.round(need * w[i] / sw / 30) * 30));
      if (used + add > need) { const rest = Math.floor((need - used) / 30) * 30; days[i].alloc += Math.max(0, rest); used += Math.max(0, rest); break; }
      days[i].alloc += add; used += add;
    }
    need -= used;
    if (used === 0) break;
  }
  // Blöcke in die Zeitfenster legen
  const blocks = [];
  for (const day of days) {
    let left = day.alloc;
    for (const [s0, e0] of day.slots) {
      let s = s0;
      while (left >= 30 && e0 - s >= 30) {
        const len = Math.min(plan.blockMin, left, Math.floor((e0 - s) / 30) * 30);
        if (len < 30) break;
        blocks.push({ d: day.d, s, e: s + len, done: false });
        left -= len; s += len + 15;
      }
      if (left < 30) break;
    }
  }
  plan.blocks = [...keep, ...blocks].sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s);
  plan.missing = Math.max(0, plan.hours * 60 - doneMin - blocks.reduce((a, b) => a + b.e - b.s, 0));
  plan.generated = Date.now();
}
function studyOccurrences(from, to) {
  const out = [];
  for (const p of Object.values(state.study || {})) {
    p.blocks.forEach((b, i) => {
      if (b.d < from || b.d > to) return;
      out.push({ id: `study-${p.id}-${i}@${b.d}`, src: 'study', plan: p, block: b, idx: i, type: 'lernen', title: `${b.done ? '✓ ' : ''}Lernen: ${p.title}`, date: b.d, allDay: false, s: b.s, e: b.e, loc: '' });
    });
  }
  return out;
}
function viewStudy(arg) {
  const exams = upcomingExams();
  const t = today();
  if (arg) {
    const o = exams.find((x) => examKey(x) === decodeURIComponent(arg)) || null;
    if (!o) return '<a class="back" href="#/lernen">‹ Lernen</a><p>Prüfung nicht gefunden.</p>';
    return studyDetail(o);
  }
  const phase = exams.filter((o) => o.date <= addDays(t, 42));
  return `<h1>📚 Lernen</h1>
    ${phase.length ? `<section class="card phase"><p class="eyebrow">Prüfungsphase</p><h2>${phase.length} ${phase.length === 1 ? 'Prüfung' : 'Prüfungen'} in den nächsten 6 Wochen</h2>
      <div class="ptl">${phase.map((o) => `<span style="left:${Math.min(100, (parse(o.date) - parse(t)) / 864e5 / 42 * 100)}%" title="${esc(o.title)}">📝</span>`).join('')}<i></i></div>
      <div class="ptl-l"><span>heute</span><span>+3 Wochen</span><span>+6 Wochen</span></div></section>` : ''}
    ${exams.length ? exams.map((o) => {
      const p = planFor(o);
      const days = Math.round((parse(o.date) - parse(t)) / 864e5);
      const tot = p ? p.blocks.reduce((a, b) => a + b.e - b.s, 0) : 0, done = p ? p.blocks.filter((b) => b.done).reduce((a, b) => a + b.e - b.s, 0) : 0;
      const todayBlocks = p ? p.blocks.filter((b) => b.d === t) : [];
      return `<a class="card exam" href="#/lernen/${encodeURIComponent(examKey(o))}" style="--c:${colorOf(o)}">
        <div class="ex-h"><div><b>📝 ${esc(o.title)}</b><small>${esc(fmtDay(o.date, { weekday: 'short', day: 'numeric', month: 'long' }))}${o.allDay ? '' : `, ${fromMin(o.s)} Uhr`}${o.loc ? ' · ' + esc(o.loc) : ''}</small></div>
          <span class="cd ${days <= 7 ? 'hot' : ''}"><b>${days}</b>${days === 1 ? 'Tag' : 'Tage'}</span></div>
        ${p ? `<div class="bar"><div style="width:${tot ? done / tot * 100 : 0}%"></div></div><small class="muted">${minTxt(done)} von ${minTxt(tot)} gelernt${todayBlocks.length ? ` · heute ${todayBlocks.map((b) => fromMin(b.s)).join(', ')} Uhr` : ''}</small>`
          : '<small class="link-like">＋ Lernplan erstellen</small>'}
      </a>`;
    }).join('') : `<section class="card empty"><h2>Keine Prüfungen eingetragen</h2><p class="small">Trag deine Prüfungen als Termin der Art „📝 Prüfung“ ein oder abonniere sie. Dann kannst du hier mit einem Tipp einen Lernplan erstellen, der deine freien Zeiten nutzt.</p>
      <a class="btn btn-primary" href="#/neu?type=pruefung">＋ Prüfung eintragen</a></section>`}
    <p class="small muted">Lernblöcke landen automatisch in freien Zeiten deines Kalenders (mit 15 Minuten Puffer zu anderen Terminen) und erscheinen in Woche und Monat.</p>`;
}
function studyDetail(o) {
  const key = examKey(o);
  let p = planFor(o);
  const t = today();
  const days = Math.round((parse(o.date) - parse(t)) / 864e5);
  const form = `<form id="studyForm" class="card" data-key="${esc(key)}">
      <h2>${p ? 'Plan anpassen' : 'Lernplan erstellen'}</h2>
      <div class="grid2">
        <label class="field">Lernzeit insgesamt<select name="hours">${[5, 8, 10, 15, 20, 25, 30, 40, 50, 60, 80].map((h) => `<option value="${h}" ${(p ? p.hours : 20) === h ? 'selected' : ''}>${h} Std.</option>`).join('')}</select></label>
        <label class="field">Anfangen am<input type="date" name="start" value="${p ? p.start : addDays(o.date, -Math.min(21, Math.max(1, days)))}" max="${addDays(o.date, -1)}"></label>
        <label class="field">Höchstens pro Tag<select name="maxDay">${[1, 2, 3, 4, 5, 6].map((h) => `<option value="${h}" ${(p ? p.maxDay : 3) === h ? 'selected' : ''}>${h} Std.</option>`).join('')}</select></label>
        <label class="field">Blocklänge<select name="blockMin">${[30, 45, 60, 90, 120].map((m) => `<option value="${m}" ${(p ? p.blockMin : 90) === m ? 'selected' : ''}>${m} Min.</option>`).join('')}</select></label>
      </div>
      <label class="check-field small"><input type="checkbox" name="weekend" ${p && p.weekend ? 'checked' : ''}> auch am Wochenende und an Feiertagen lernen</label>
      <button class="btn btn-primary btn-block" style="margin-top:10px">${p ? '⟳ Neu verteilen' : '📚 Plan erstellen'}</button>
      ${p ? '<p class="small muted" style="margin:6px 0 0">Erledigte Blöcke bleiben, offene werden neu in freie Zeiten gelegt.</p>' : ''}
    </form>`;
  if (!p) return `<a class="back" href="#/lernen">‹ Lernen</a><h1>📝 ${esc(o.title)}</h1><p class="muted">${esc(fmtDay(o.date))} · in ${days} ${days === 1 ? 'Tag' : 'Tagen'}</p>${form}`;
  const tot = p.blocks.reduce((a, b) => a + b.e - b.s, 0), done = p.blocks.filter((b) => b.done).reduce((a, b) => a + b.e - b.s, 0);
  const byDay = [...new Set(p.blocks.map((b) => b.d))];
  return `<a class="back" href="#/lernen">‹ Lernen</a><h1>📝 ${esc(o.title)}</h1>
    <p class="muted">${esc(fmtDay(o.date))}${o.allDay ? '' : `, ${fromMin(o.s)} Uhr`} · in ${days} ${days === 1 ? 'Tag' : 'Tagen'}</p>
    <section class="card"><div class="kpis"><div class="kpi"><b>${minTxt(done)}</b><span>gelernt</span></div><div class="kpi"><b>${minTxt(tot - done)}</b><span>geplant</span></div><div class="kpi"><b>${byDay.filter((d) => d >= t).length}</b><span>Lerntage</span></div></div>
      <div class="bar" style="margin-top:10px"><div style="width:${tot ? done / tot * 100 : 0}%"></div></div>
      ${p.missing ? `<p class="warn small">⚠️ ${minTxt(p.missing)} passen nicht mehr in deinen Kalender. Fang früher an, erlaube mehr Stunden pro Tag oder das Wochenende.</p>` : ''}</section>
    <section class="card"><h2>Lernblöcke</h2>${byDay.map((d) => `<div class="sday ${d < t ? 'past' : ''} ${d === t ? 'is-today' : ''}"><b>${esc(d === t ? 'Heute' : fmtDay(d, { weekday: 'short', day: 'numeric', month: 'short' }))}</b>
      ${p.blocks.map((b, i) => [b, i]).filter(([b]) => b.d === d).map(([b, i]) => `<label class="sblk ${b.done ? 'done' : ''} ${!b.done && b.d < t ? 'missed' : ''}"><input type="checkbox" data-sdone="${p.id}:${i}" ${b.done ? 'checked' : ''}><span>${fromMin(b.s)}–${fromMin(b.e)}</span><small>${minTxt(b.e - b.s)}${!b.done && b.d < t ? ' · verpasst' : ''}</small></label>`).join('')}</div>`).join('') || '<p class="muted small">Keine Blöcke.</p>'}
    </section>
    ${form}
    <button class="btn btn-danger btn-block" data-studydel="${p.id}">Lernplan löschen</button>
    <section class="card tip"><p class="small"><b>Lerntipps:</b> Lieber jeden Tag ein bisschen als alles am Ende. Nach 25–45 Minuten kurz aufstehen. Wiederhole am letzten Tag nur noch, statt Neues zu lernen, und schlaf vor der Prüfung ausreichend.</p></section>`;
}
function studySubmit(fm) {
  const fd = new FormData(fm);
  const key = fm.dataset.key;
  const o = upcomingExams().find((x) => examKey(x) === key);
  if (!o) return;
  state.study = state.study || {};
  let p = planFor(o);
  if (!p) { p = { id: uid(), key, title: o.title, date: o.date, blocks: [] }; state.study[p.id] = p; }
  Object.assign(p, { title: o.title, date: o.date, hours: +fd.get('hours'), start: fd.get('start') || today(), maxDay: +fd.get('maxDay'), blockMin: +fd.get('blockMin'), weekend: fd.get('weekend') === 'on' });
  generatePlan(p);
  save(); route();
  toast(p.missing ? 'Plan erstellt – es passt nicht alles hinein' : `${p.blocks.filter((b) => !b.done && b.d >= today()).length} Lernblöcke eingeplant`);
}

/* ---------------- Mensa (OpenMensa) ---------------- */
const OM = 'https://openmensa.org/api/v2';
const PRICE = { students: 'Studierende', employees: 'Beschäftigte', others: 'Gäste' };
let mensaDay = null, mensaResults = null;
function mensaCacheGet(id, d) { try { const c = JSON.parse(localStorage.getItem(`studikal.mensa.${id}.${d}`)); return c && c.t > Date.now() - 6 * 36e5 ? c : null; } catch { return null; } }
async function loadMeals(id, d) {
  const c = mensaCacheGet(id, d);
  if (c) return c;
  if (navigator.onLine === false) { try { return JSON.parse(localStorage.getItem(`studikal.mensa.${id}.${d}`)); } catch { return null; } }
  let out;
  try {
    const res = await fetch(`${OM}/canteens/${id}/days/${d}/meals`);
    if (res.status === 404) out = { t: Date.now(), closed: true, meals: [] };
    else if (!res.ok) throw new Error();
    else out = { t: Date.now(), closed: false, meals: (await res.json()).map((m) => ({ name: m.name, cat: m.category, prices: m.prices || {}, notes: m.notes || [] })) };
    try { localStorage.setItem(`studikal.mensa.${id}.${d}`, JSON.stringify(out)); } catch { /* egal */ }
  } catch { out = { t: 0, error: true, meals: [] }; }
  return out;
}
const veg = (m) => { const s = (m.name + ' ' + m.cat + ' ' + m.notes.join(' ')).toLowerCase(); return /vegan/.test(s) ? 'vegan' : /vegetar|fleischlos|ohne fleisch/.test(s) ? 'veg' : ''; };
const euro = (v) => (v == null ? '' : v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
function mealsHtml(data, short) {
  if (!data) return '<p class="muted small">Speiseplan wird geladen …</p>';
  if (data.error) return `<p class="muted small">${navigator.onLine === false ? 'Offline – kein gespeicherter Speiseplan für diesen Tag.' : 'Der Speiseplan konnte nicht geladen werden.'}</p>`;
  if (data.closed || !data.meals.length) return '<p class="muted small">Heute geschlossen oder noch kein Speiseplan. 🍽️</p>';
  const pg = state.settings.mensaPrice || 'students';
  const filt = state.settings.mensaVeg;
  let list = data.meals.filter((m) => !filt || veg(m) === 'vegan' || (filt === 'veg' && veg(m)));
  if (short) list = list.filter((m) => !/beilage|dessert|salat|suppe|getränk/i.test(m.cat)).slice(0, 4);
  if (!list.length) return '<p class="muted small">Heute nichts Passendes für deinen Filter.</p>';
  return list.map((m) => `<div class="meal"><div><small class="muted">${esc(m.cat)}</small><span>${veg(m) === 'vegan' ? '🌱 ' : veg(m) ? '🥕 ' : ''}${esc(m.name)}</span></div><b>${euro(m.prices[pg])}</b></div>`).join('');
}
function mensaCard() {
  const m = state.settings.mensa;
  const t = today();
  if (!m || wd(t) > 5) return '';
  const c = mensaCacheGet(m.id, t);
  if (!c) loadMeals(m.id, t).then((d) => { const el = document.querySelector('[data-mensacard]'); if (el) el.querySelector('.meals').innerHTML = mealsHtml(d, true); });
  return `<section class="card mensa-card" data-mensacard><div class="ex-h"><h2>🍽️ ${esc(m.name)}</h2><a class="small" href="#/mensa">ganzer Plan ›</a></div><div class="meals">${mealsHtml(c, true)}</div></section>`;
}
function viewMensa() {
  const s = state.settings;
  const m = s.mensa;
  const t = today();
  mensaDay = mensaDay && mensaDay >= t ? mensaDay : t;
  if (!m) {
    return `<a class="back" href="#/mehr">‹ Mehr</a><h1>🍽️ Mensa</h1>
      <section class="card"><p class="small">Such deine Mensa, dann siehst du den Speiseplan hier und auf der Startseite. Daten von OpenMensa.</p>
        <button class="btn btn-primary btn-block" data-action="mensa-near">📍 Mensen in meiner Nähe</button>
        <form id="mensaForm" class="btn-row" style="margin-top:10px"><input id="mensaCity" class="txt" placeholder="oder Stadt, z. B. Köln" required><button class="btn btn-soft">Suchen</button></form>
        <div id="mensaResults">${mensaResults ? mensaResultsHtml(mensaResults) : ''}</div></section>`;
  }
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i)).filter((d) => wd(d) < 6);
  const c = mensaCacheGet(m.id, mensaDay);
  if (!c) loadMeals(m.id, mensaDay).then((d) => { const el = $('mensaMeals'); if (el) el.innerHTML = mealsHtml(d); });
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>🍽️ ${esc(m.name)}</h1>
    <p class="muted small">${esc(m.city || '')} · <button class="link" data-action="mensa-change">andere Mensa</button></p>
    <div class="daypick">${days.map((d) => `<button data-mday="${d}" aria-pressed="${d === mensaDay}"><small>${d === t ? 'Heute' : WD_SHORT[wd(d)]}</small><b>${parse(d).getDate()}.</b></button>`).join('')}</div>
    <div class="filters"><select id="mensaPrice">${Object.entries(PRICE).map(([k, n]) => `<option value="${k}" ${(s.mensaPrice || 'students') === k ? 'selected' : ''}>Preise: ${n}</option>`).join('')}</select>
      <select id="mensaVeg"><option value="">alle Gerichte</option><option value="veg" ${s.mensaVeg === 'veg' ? 'selected' : ''}>🥕 vegetarisch</option><option value="vegan" ${s.mensaVeg === 'vegan' ? 'selected' : ''}>🌱 vegan</option></select></div>
    <section class="card" id="mensaMeals">${mealsHtml(c)}</section>
    <p class="small muted">Speiseplan von <a href="https://openmensa.org" target="_blank" rel="noopener">OpenMensa</a>. Angaben ohne Gewähr, Kennzeichnungen je nach Mensa.</p>`;
}
function mensaResultsHtml(list) {
  if (!list.length) return '<p class="muted small">Keine Mensa gefunden.</p>';
  return `<div class="mres">${list.slice(0, 20).map((c) => `<button class="mres-row" data-mensapick="${c.id}"><b>${esc(c.name)}</b><small>${esc([c.city, c.address].filter(Boolean).join(' · '))}${c.dist != null ? ` · ${c.dist.toFixed(1).replace('.', ',')} km` : ''}</small></button>`).join('')}</div>`;
}
async function mensaSearch(lat, lng) {
  $('mensaResults').innerHTML = '<p class="muted small">Suche …</p>';
  try {
    const res = await fetch(`${OM}/canteens?near[lat]=${lat}&near[lng]=${lng}&near[dist]=15&limit=50`);
    if (!res.ok) throw new Error();
    const list = (await res.json()).map((c) => {
      const co = c.coordinates;
      const dist = co ? Math.hypot((co[0] - lat) * 111, (co[1] - lng) * 111 * Math.cos(lat * Math.PI / 180)) : null;
      return { id: c.id, name: c.name, city: c.city, address: c.address, dist };
    }).sort((a, b) => (a.dist ?? 99) - (b.dist ?? 99));
    mensaResults = list;
    $('mensaResults').innerHTML = mensaResultsHtml(list);
  } catch { $('mensaResults').innerHTML = '<p class="muted small">Die Suche hat nicht geklappt. Bist du online?</p>'; }
}
async function mensaCity(q) {
  $('mensaResults').innerHTML = '<p class="muted small">Suche …</p>';
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=de&accept-language=de&q=${encodeURIComponent(q)}`);
    const j = await res.json();
    if (!j.length) { $('mensaResults').innerHTML = '<p class="muted small">Ort nicht gefunden.</p>'; return; }
    await mensaSearch(+j[0].lat, +j[0].lon);
  } catch { $('mensaResults').innerHTML = '<p class="muted small">Die Suche hat nicht geklappt. Bist du online?</p>'; }
}

/* ---------------- Mehr ---------------- */
function viewMore() {
  const s = state.settings;
  return `<h1>Mehr</h1>
    <div class="more-grid">
      <a class="card more-tile" href="#/mensa"><span>🍽️</span><span><b>Mensa</b><small>${s.mensa ? esc(s.mensa.name) : 'Speiseplan deiner Mensa (OpenMensa)'}</small></span></a>
      <a class="card more-tile" href="#/ferien"><span>🎉</span><span><b>Feiertage & Ferien</b><small>${s.region ? esc(REGIONS[s.region]) : 'Bundesland wählen'}</small></span></a>
      <a class="card more-tile" href="#/abos"><span>🔗</span><span><b>Kalender-Abos</b><small>${state.subs.length} ${state.subs.length === 1 ? 'Abo' : 'Abos'} · Stundenplan, Spielplan …</small></span></a>
      <a class="card more-tile" href="#/einstellungen"><span>⚙️</span><span><b>Einstellungen</b><small>Wochenende, Semester, Export, Sicherung</small></span></a>
    </div>`;
}
