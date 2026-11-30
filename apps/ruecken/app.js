'use strict';

/* =========================================================
   Rückenschule
   – Übung des Tages, Workout des Tages (15 Min.), Workout der Woche (30 Min.)
   – Übungskatalog mit animierten Figuren
   – eigene Workouts zusammenstellen
   – Player mit Timer, Signalton, Sprachansage; Serie & Statistik
   Alle Daten bleiben auf dem Gerät.
   ========================================================= */

const { exercises, categories } = self.RUECKEN;
const EX = Object.fromEntries(exercises.map((e) => [e.id, e]));
const PREP = 5;                 // Sekunden Vorbereitung vor jeder Übung / Seite
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = (s) => `${Math.floor(s / 60)}:${pad(Math.max(0, s) % 60)}`;
const LEVEL = ['', 'leicht', 'mittel', 'anspruchsvoll'];
const CAT_COLOR = { Mobilisation: 'var(--c-mob)', Kräftigung: 'var(--c-kraft)', Dehnung: 'var(--c-dehn)', Entspannung: 'var(--c-ent)' };

/* ---------------- Speicher ---------------- */
const KEY = 'ruecken.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.custom = state.custom || [];
state.log = state.log || [];
state.minutes = state.minutes || 0;
state.sound = state.sound ?? true;
state.voice = state.voice ?? false;
state.checks = state.checks || {};          // Schmerz-Check je Tag: { pain, stiff, radiating }
state.program = state.program || null;      // laufendes Programm: { id, start, done: [ISO-Tage] }
state.remind = { from: '09:00', to: '17:00', every: 2, ...(state.remind || {}) };
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* egal */ } }

/* ---------------- Tag & Woche ---------------- */
const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const weekNumber = (d = new Date()) => Math.floor((dayNumber(d) + 3) / 7); // Woche beginnt am Montag
function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const exerciseOfDay = () => exercises[(dayNumber() * 11) % exercises.length]; // 11 ist teilerfremd → alle Übungen kommen der Reihe nach dran

/* Dauer eines Workouts in Sekunden (inklusive Vorbereitung) */
const stepSecs = ([id, secs]) => (EX[id].sides ? 2 : 1) * (secs + PREP);
const totalSecs = (steps) => steps.reduce((a, s) => a + (EX[s[0]] ? stepSecs(s) : 0), 0);

/* Workout aus den Kategorien zusammenstellen und auf die Zieldauer bringen:
   1. Übungen je Bereich auswählen, 2. so lange weitere hinzufügen, bis die Dauer fast reicht,
   3. Haltezeiten maßvoll anpassen (20–90 s), 4. Rest in 5-Sekunden-Schritten verteilen. */
const ORDER = ['Mobilisation', 'Kräftigung', 'Dehnung', 'Entspannung'];
function buildWorkout(seed, target, plan, maxLevel = 3) {
  const rnd = mulberry(seed);
  const used = new Set(['aufrichten']);
  const pick = (cat) => {
    const pool = exercises.filter((e) => e.cat === cat && !used.has(e.id) && e.level <= maxLevel);
    if (!pool.length) return null;
    const e = pool[Math.floor(rnd() * pool.length)];
    used.add(e.id);
    return e;
  };
  const list = [];
  const add = (cat, n) => { for (let i = 0; i < n; i++) { const e = pick(cat); if (e) list.push(e); } };
  add('Mobilisation', plan.mob); add('Kräftigung', plan.kraft); add('Dehnung', plan.dehn); add('Entspannung', 1);
  const dur = (l) => l.reduce((a, e) => a + (e.sides ? 2 : 1) * (e.secs + PREP), 0);
  const extra = plan.kraft ? ['Kräftigung', 'Mobilisation', 'Kräftigung', 'Dehnung'] : ['Mobilisation', 'Dehnung', 'Entspannung'];
  for (let i = 0; dur(list) * 1.4 < target && i < 30; i++) { const e = pick(extra[i % extra.length]); if (e) list.push(e); }
  list.sort((x, y) => ORDER.indexOf(x.cat) - ORDER.indexOf(y.cat));
  let steps = list.map((e) => [e.id, e.secs]);
  const prep = steps.reduce((a, [id]) => a + (EX[id].sides ? 2 : 1) * PREP, 0);
  const hold = steps.reduce((a, [id, s]) => a + (EX[id].sides ? 2 : 1) * s, 0);
  const k = Math.max(0.7, Math.min(1.5, (target - prep) / hold));
  steps = steps.map(([id, s]) => [id, Math.max(20, Math.min(90, Math.round(s * k / 5) * 5))]);
  let diff = target - totalSecs(steps);
  for (let i = 0; Math.abs(diff) >= 5 && i < 200; i++) {
    const j = i % steps.length;
    const [id, s] = steps[j];
    const unit = EX[id].sides ? 2 : 1;
    const delta = Math.sign(diff) * 5;
    if (EX[id].cat === 'Entspannung' || s + delta < 20 || s + delta > 90 || Math.abs(diff) < 5 * unit) continue;
    steps[j][1] += delta;
    diff -= delta * unit;
  }
  return steps;
}
/* ---------------- Schmerz-Check ----------------
   0–3: normales Training · 4–6: sanft (kürzer, nur leichte Übungen, mehr Mobilisation/Dehnung)
   ab 7 oder ausstrahlende Beschwerden: nur Entspannung und sanfte Mobilisation */
const check = () => state.checks[isoDay()];
function painMode() {
  const c = check();
  if (!c) return 'normal';
  if (c.radiating || c.pain >= 7) return 'pause';
  if (c.pain >= 4 || c.stiff) return 'sanft';
  return 'normal';
}
const MODE = {
  normal: { label: 'Normales Training', dur: 15, plan: { mob: 2, kraft: 4, dehn: 2 }, max: 3 },
  sanft: { label: 'Sanftes Programm', dur: 10, plan: { mob: 3, kraft: 1, dehn: 3 }, max: 1 },
  pause: { label: 'Nur Entspannung', dur: 6, plan: { mob: 2, kraft: 0, dehn: 1 }, max: 1 }
};
const dailyWorkout = () => { const m = MODE[painMode()]; return { id: 'tag', name: painMode() === 'normal' ? 'Workout des Tages' : `Workout des Tages (${m.label.toLowerCase()})`, steps: buildWorkout(dayNumber() * 7919 + (painMode() === 'normal' ? 0 : painMode().length), m.dur * 60, m.plan, m.max) }; };

/* ---------------- Programme über mehrere Wochen ---------------- */
const PROGRAMS = [
  { id: 'start', name: 'Rücken-Start', icon: '🌱', text: '4 Wochen, 3 Einheiten pro Woche. Sanfter Einstieg, Woche für Woche etwas mehr Kräftigung.', perWeek: 3,
    weeks: [{ min: 10, max: 1, plan: { mob: 3, kraft: 2, dehn: 2 } }, { min: 12, max: 1, plan: { mob: 2, kraft: 3, dehn: 2 } }, { min: 15, max: 2, plan: { mob: 2, kraft: 4, dehn: 2 } }, { min: 15, max: 2, plan: { mob: 2, kraft: 5, dehn: 2 } }] },
  { id: 'stark', name: 'Rücken-Stark', icon: '💪', text: '8 Wochen, 3 Einheiten pro Woche. Von 15 auf 25 Minuten, ab Woche 5 auch anspruchsvolle Übungen.', perWeek: 3,
    weeks: [15, 15, 20, 20, 20, 20, 25, 25].map((min, i) => ({ min, max: i < 4 ? 2 : 3, plan: { mob: 2, kraft: 4 + Math.floor(i / 2), dehn: 2 } })) },
  { id: 'buero', name: 'Büro-Rücken', icon: '💻', text: '4 Wochen, 5 kurze Einheiten pro Woche (8–10 Minuten) mit Fokus auf Beweglichkeit und Haltung.', perWeek: 5,
    weeks: [{ min: 8, max: 1, plan: { mob: 3, kraft: 1, dehn: 2 } }, { min: 8, max: 1, plan: { mob: 3, kraft: 2, dehn: 2 } }, { min: 10, max: 2, plan: { mob: 3, kraft: 2, dehn: 2 } }, { min: 10, max: 2, plan: { mob: 2, kraft: 3, dehn: 2 } }] }
];
const PROG = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));
function programState() {
  const ps = state.program;
  if (!ps || !PROG[ps.id]) return null;
  const pr = PROG[ps.id];
  const days = Math.floor((Date.parse(isoDay()) - Date.parse(ps.start)) / 864e5);
  const week = Math.min(pr.weeks.length, Math.floor(days / 7) + 1);
  const weekStart = new Date(Date.parse(ps.start) + (week - 1) * 7 * 864e5).toISOString().slice(0, 10);
  const doneWeek = ps.done.filter((d) => d >= weekStart).length;
  const finished = days >= pr.weeks.length * 7 || (week === pr.weeks.length && doneWeek >= pr.perWeek);
  return { pr, week, doneWeek, session: Math.min(pr.perWeek, doneWeek + 1), finished, total: ps.done.length, all: pr.weeks.length * pr.perWeek, doneToday: ps.done.includes(isoDay()) };
}
function programWorkout() {
  const st = programState();
  if (!st) return null;
  const w = st.pr.weeks[st.week - 1];
  const mode = painMode();
  const max = mode === 'normal' ? w.max : 1;
  const min = mode === 'pause' ? 6 : mode === 'sanft' ? Math.min(w.min, 10) : w.min;
  const plan = mode === 'pause' ? MODE.pause.plan : mode === 'sanft' ? MODE.sanft.plan : w.plan;
  return { id: 'programm', name: `${st.pr.name} · Woche ${st.week}, Einheit ${st.session}`, steps: buildWorkout(st.pr.id.length * 7777 + st.week * 131 + st.session * 17 + st.total, min * 60, plan, max), program: true };
}

/* ---------------- Büro-Pausen (je etwa 2 Minuten) ---------------- */
const BREAKS = [
  { id: 'sitz', name: 'Im Sitzen', icon: '🪑', ex: ['kinn-einziehen', 'schulterblatt', 'katzenbuckel-sitz', 'arme-kreisen'] },
  { id: 'stand', name: 'Im Stehen', icon: '🧍', ex: ['becken-stand', 'arme-kreisen', 'brust', 'aufrichten'] },
  { id: 'nacken', name: 'Nacken & Schultern', icon: '🙆', ex: ['kinn-einziehen', 'arme-kreisen', 'schulterblatt', 'brust'] }
];
const breakWorkout = (id) => { const b = BREAKS.find((x) => x.id === id); return b && { id: 'pause-' + id, name: `Büro-Pause: ${b.name}`, steps: b.ex.filter((e) => EX[e]).map((e) => [e, 20]) }; };
const weeklyWorkout = () => ({ id: 'woche', name: 'Workout der Woche', steps: buildWorkout(weekNumber() * 104729 + 17, 30 * 60, { mob: 3, kraft: 7, dehn: 4 }, painMode() === 'normal' ? 3 : 1) });

/* ---------------- Figuren ---------------- */
let stopAnims = [];
function stopAll() { stopAnims.forEach((f) => f()); stopAnims = []; }
const still = (e) => FIG.svg(e.B || e.A);
function animateIn(el, e) { stopAnims.push(FIG.animate(el, e.A, e.B)); }

/* ---------------- Serie ---------------- */
function streak() {
  const log = new Set(state.log);
  const d = new Date();
  if (!log.has(isoDay(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (log.has(isoDay(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- Ansichten ---------------- */
const catChip = (c) => `<span class="chip cat cat-${c}">${esc(c)}</span>`;
function workoutCard(w, label, dur, note) {
  const total = totalSecs(w.steps);
  return `<section class="card workout">
      <p class="eyebrow">${esc(label)}</p>
      <div class="dur">${Math.round(total / 60)} <small>Minuten · ${w.steps.length} Übungen</small></div>
      <div class="wk-strip" aria-hidden="true">${w.steps.map(([id]) => `<i style="background:${CAT_COLOR[EX[id].cat]};flex:${stepSecs([id, 30])}"></i>`).join('')}</div>
      ${note ? `<p class="small muted">${esc(note)}</p>` : ''}
      <ul class="mini-list">${w.steps.map(([id, s]) => `<li><a href="#/uebung/${id}">${esc(EX[id].name)}</a><span class="t">${EX[id].sides ? `2 × ${s}` : s} s</span></li>`).join('')}</ul>
      <div class="btn-row">
        <button class="btn btn-primary" data-start="${w.id}">▶ Starten</button>
        <button class="btn btn-soft" data-copy="${w.id}">Als eigenes speichern</button>
      </div>
    </section>`;
}

function viewToday() {
  const e = exerciseOfDay();
  const today = state.log.includes(isoDay());
  const nextMonday = (() => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); })();
  return `<div class="stats">
      <div class="stat"><b>${streak()}</b><span>Tage in Folge</span></div>
      <div class="stat"><b>${state.log.length}</b><span>Trainingstage</span></div>
      <div class="stat"><b>${Math.round(state.minutes)}</b><span>Minuten gesamt</span></div>
    </div>
    ${today ? '<p class="small center muted">✅ Heute hast du schon trainiert. Stark!</p>' : ''}
    ${checkCard()}
    ${programCard()}
    <section class="card hero-ex">
      <p class="eyebrow">Übung des Tages</p>
      <a href="#/uebung/${e.id}" class="figbox" id="dayFig" aria-label="${esc(e.name)} ansehen"></a>
      <div><h2>${esc(e.name)}</h2>
        <div class="chips">${catChip(e.cat)}<span class="chip">${esc(e.pos)}</span><span class="chip">${e.sides ? `2 × ${e.secs}` : e.secs} s</span></div>
        <p class="small">${esc(e.focus)}</p></div>
      <div class="btn-row"><button class="btn btn-primary" data-single="${e.id}">▶ Jetzt üben</button><a class="btn btn-soft" href="#/uebung/${e.id}">Anleitung</a></div>
    </section>
    ${painMode() === 'pause' ? '' : workoutCard(dailyWorkout(), `Workout des Tages · ${MODE[painMode()].dur} Minuten`, MODE[painMode()].dur, painMode() === 'normal' ? 'Jeden Tag neu zusammengestellt: Mobilisation, Kräftigung, Dehnung und Entspannung.' : 'An deinen Schmerz-Check angepasst: nur leichte Übungen, mehr Mobilisation und Dehnung.')}
    ${painMode() !== 'normal' ? '' : workoutCard(weeklyWorkout(), 'Workout der Woche · 30 Minuten', 30, `Gilt die ganze Woche, das nächste kommt am ${nextMonday}.`)}`;
}

function checkCard() {
  const c = check();
  if (c && !editCheck) {
    const m = painMode();
    return `<section class="card check s-${m}"><div class="row-head"><p class="eyebrow">Rücken-Check heute</p><button class="btn btn-sm btn-soft" data-action="recheck">Ändern</button></div>
      <p><b>Schmerz ${c.pain}/10</b>${c.stiff ? ' · steif' : ''}${c.radiating ? ' · strahlt aus' : ''} → <b>${MODE[m].label}</b></p>
      ${m === 'pause' ? `<p class="small">Heute lieber schonen: sanfte Entspannung und Mobilisation, viel in Bewegung bleiben (spazieren statt liegen). ${c.radiating ? 'Bei Ausstrahlung ins Bein mit Taubheit, Kribbeln oder Schwäche ärztlich abklären lassen.' : 'Wenn der Schmerz nach einigen Tagen nicht besser wird, ärztlich abklären lassen.'}</p>
        <button class="btn btn-primary btn-block" data-start="tag">▶ Sanfte Entspannung (${MODE.pause.dur} Min.)</button>` : ''}
      ${m === 'normal' ? '' : `<p class="small note">Sofort ärztliche Hilfe: Taubheit im Gesäß- oder Genitalbereich, Probleme beim Wasserlassen oder Stuhlgang, Lähmungen, Fieber oder Rückenschmerz nach einem Sturz.</p>`}</section>`;
  }
  const v = c || { pain: 2, stiff: false, radiating: false };
  return `<section class="card check"><p class="eyebrow">Rücken-Check heute</p>
    <p class="small">Wie geht es deinem Rücken? Das Workout passt sich an.</p>
    <label class="slider">Schmerz: <b id="painVal">${v.pain}</b> / 10<input type="range" id="pain" min="0" max="10" value="${v.pain}"></label>
    <div class="scale small muted"><span>keiner</span><span>mittel</span><span>sehr stark</span></div>
    <label class="cb"><input type="checkbox" id="stiff" ${v.stiff ? 'checked' : ''}> Steif / unbeweglich</label>
    <label class="cb"><input type="checkbox" id="radiating" ${v.radiating ? 'checked' : ''}> Schmerz strahlt ins Bein aus</label>
    <div class="btn-row"><button class="btn btn-primary" data-action="savecheck">Übernehmen</button>${c ? '' : '<button class="btn btn-soft" data-action="skipcheck">Alles gut</button>'}</div></section>`;
}
let editCheck = false;
function programCard() {
  const st = programState();
  if (!st) return `<section class="card prog"><p class="eyebrow">Programme über mehrere Wochen</p>
    <p class="small">Mit einem Programm steigerst du dich Schritt für Schritt.</p>
    ${PROGRAMS.map((p) => `<div class="prog-row"><div><b>${p.icon} ${esc(p.name)}</b><small>${esc(p.text)}</small></div><button class="btn btn-sm btn-soft" data-prog="${p.id}">Starten</button></div>`).join('')}</section>`;
  if (st.finished) return `<section class="card prog"><p class="eyebrow">${st.pr.icon} ${esc(st.pr.name)}</p><h2>🎉 Programm abgeschlossen!</h2>
    <p class="small">${st.total} von ${st.all} Einheiten geschafft. Wähle ein neues Programm oder trainiere mit dem Workout des Tages weiter.</p>
    <button class="btn btn-soft btn-sm" data-action="progend">Programm beenden</button></section>`;
  const w = programWorkout();
  const doneThis = st.doneWeek >= st.pr.perWeek;
  return `<section class="card prog"><div class="row-head"><p class="eyebrow">${st.pr.icon} ${esc(st.pr.name)}</p><button class="btn btn-sm btn-soft" data-action="progend">Beenden</button></div>
    <h2>Woche ${st.week} von ${st.pr.weeks.length}</h2>
    <div class="prog-dots">${Array.from({ length: st.pr.weeks.length * st.pr.perWeek }, (_, i) => `<i class="${i < st.total ? 'on' : ''}"></i>`).join('')}</div>
    <p class="small muted">${st.total} von ${st.all} Einheiten · diese Woche ${Math.min(st.doneWeek, st.pr.perWeek)} von ${st.pr.perWeek}</p>
    ${doneThis ? '<p class="small"><b>✅ Diese Woche geschafft!</b> Nächste Woche geht es weiter.</p>' : st.doneToday ? '<p class="small"><b>✅ Heute erledigt.</b> Gönn deinem Rücken bis zur nächsten Einheit einen Tag Pause.</p>'
      : `<p class="small">Heute: Einheit ${st.session} · ${Math.round(totalSecs(w.steps) / 60)} Minuten${painMode() !== 'normal' ? ' (an deinen Schmerz-Check angepasst)' : ''}</p>
      <button class="btn btn-primary btn-block" data-start="programm">▶ Einheit starten</button>`}</section>`;
}

/* ---------------- Mehr: Büro-Pausen, Ergonomie, Info ---------------- */
const ERGO = [
  { icon: '🖥️', t: 'Arbeitsplatz einstellen', d: ['Stuhlhöhe so, dass die Füße flach stehen und die Knie etwa im rechten Winkel sind.', 'Oberarme hängen locker, Unterarme liegen waagerecht auf dem Tisch.', 'Oberkante des Bildschirms auf Augenhöhe oder etwas darunter, Abstand etwa eine Armlänge.', 'Die Rückenlehne stützt den unteren Rücken.'] },
  { icon: '🔄', t: 'Dynamisch sitzen', d: ['Die beste Haltung ist die nächste: Sitzposition oft wechseln.', 'Alle 30 Minuten kurz aufstehen, z. B. beim Telefonieren.', 'Wenn möglich zwischendurch im Stehen arbeiten.'] },
  { icon: '📱', t: 'Handy und Nacken', d: ['Handy auf Augenhöhe anheben statt den Kopf weit nach vorn zu beugen.', 'Den Kopf zu neigen belastet die Halswirbelsäule mit einem Vielfachen seines Gewichts.', 'Zwischendurch das Kinn sanft nach hinten schieben („Doppelkinn“).'] },
  { icon: '📦', t: 'Richtig heben und tragen', d: ['Nah an die Last herangehen, Füße hüftbreit.', 'In die Knie gehen, Rücken gerade, Bauch leicht anspannen.', 'Aus den Beinen heben, nicht mit rundem Rücken und nicht verdreht.', 'Lasten nah am Körper tragen und auf beide Seiten verteilen.'] },
  { icon: '🛏️', t: 'Schlafen', d: ['Seitenlage mit einem Kissen zwischen den Knien entlastet den unteren Rücken.', 'In Rückenlage hilft ein Kissen unter den Knien.', 'Die Matratze sollte die Wirbelsäule gerade halten – weder zu hart noch zu weich.', 'Morgens langsam über die Seite aufstehen.'] },
  { icon: '🚗', t: 'Autofahren', d: ['Sitz so einstellen, dass die Knie leicht gebeugt sind, wenn die Pedale durchgetreten sind.', 'Lehne fast aufrecht, Kopfstütze auf Höhe der Kopfmitte.', 'Auf langen Fahrten alle 2 Stunden Pause mit Bewegung.'] },
  { icon: '🧍', t: 'Langes Stehen', d: ['Gewicht immer wieder verlagern, ein Bein auf eine Erhöhung stellen.', 'Gedämpfte Schuhe und eine Stehmatte nutzen.', 'Zwischendurch das Becken kippen und die Schultern kreisen.'] }
];
function viewMore() {
  return `<h1>Mehr</h1>
    <section class="card"><h2>💼 Büro-Pausen</h2>
      <p class="small muted">Kurze 2-Minuten-Pausen für zwischendurch – direkt am Schreibtisch.</p>
      <div class="breaks">${BREAKS.map((b) => { const w = breakWorkout(b.id); return `<button data-start="pause-${b.id}"><span>${b.icon}</span><b>${esc(b.name)}</b><small>${String(Math.round(totalSecs(w.steps) / 60 * 2) / 2).replace('.', ',')} Min. · ${w.steps.map(([id]) => esc(EX[id].name)).join(', ')}</small></button>`; }).join('')}</div>
      <h3 class="sub">Erinnerung im Kalender</h3>
      <p class="small muted">Dein Kalender erinnert dich werktags an die Pausen, auch wenn die App geschlossen ist.</p>
      <div class="remind"><label>von <input type="time" id="rFrom" value="${state.remind.from}"></label><label>bis <input type="time" id="rTo" value="${state.remind.to}"></label>
        <label>alle <select id="rEvery">${[1, 1.5, 2, 3].map((h) => `<option value="${h}" ${state.remind.every === h ? 'selected' : ''}>${String(h).replace('.', ',')} Std.</option>`).join('')}</select></label></div>
      <button class="btn btn-soft btn-block" data-action="ics">📅 Pausen-Erinnerungen herunterladen</button>
    </section>
    <section class="card"><h2>🪑 Ergonomie-Tipps</h2>
      ${ERGO.map((x) => `<details class="ergo"><summary>${x.icon} ${esc(x.t)}</summary><ul class="small">${x.d.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></details>`).join('')}
    </section>
    ${viewInfo(true)}`;
}
function downloadIcs() {
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const from = toMin(state.remind.from), to = toMin(state.remind.to), step = Math.round(state.remind.every * 60);
  if (to <= from) { toast('Die Endzeit muss nach der Startzeit liegen.'); return; }
  const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));   // nächster Montag
  const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = [];
  for (let m = from + step; m <= to; m += step) {
    const t = `${pad(Math.floor(m / 60))}${pad(m % 60)}00`;
    ev.push(['BEGIN:VEVENT', `UID:rueckenpause-${t}-${Date.now()}@btv-app-store`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${t}`, 'DURATION:PT5M', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
      'SUMMARY:Rücken-Pause 🧘', `DESCRIPTION:2 Minuten bewegen: ${location.href.split('#')[0]}#/mehr`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Rücken-Pause', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
  }
  if (!ev.length) { toast('Im gewählten Zeitraum passt keine Pause.'); return; }
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rueckenschule//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' })); a.download = 'rueckenpausen.ics';
  document.body.appendChild(a); a.click(); a.remove();
  toast(`${ev.length} tägliche Pausen-Termine geladen – Datei öffnen, um sie in den Kalender zu übernehmen.`, 5000);
}

let filter = 'Alle';
function viewExercises() {
  const list = exercises.filter((e) => filter === 'Alle' || e.cat === filter);
  return `<h1>Übungen <span class="muted small">(${exercises.length})</span></h1>
    <div class="filters" role="group" aria-label="Bereich">${['Alle', ...categories].map((c) => `<button data-filter="${c}" aria-pressed="${filter === c}">${c}</button>`).join('')}</div>
    <div class="grid">${list.map((e) => `<a class="tile" href="#/uebung/${e.id}"><div class="figbox">${still(e)}</div>
      <div class="bar" style="background:${CAT_COLOR[e.cat]}"></div>
      <div class="tb"><h3>${esc(e.name)}</h3><p>${esc(e.pos)} · ${LEVEL[e.level]}</p></div></a>`).join('')}</div>`;
}

function viewExercise(id) {
  const e = EX[id];
  if (!e) return viewNotFound();
  return `<div class="detail">
    <a class="back" href="javascript:history.back()">‹ Zurück</a>
    <h1>${esc(e.name)}</h1>
    <div class="chips">${catChip(e.cat)}<span class="chip">${esc(e.pos)}</span><span class="chip">${LEVEL[e.level]}</span><span class="chip">${e.sides ? `2 × ${e.secs}` : e.secs} Sek.${e.sides ? ' (je Seite)' : ''}</span></div>
    <div class="figbox" id="detailFig"></div>
    <button class="btn btn-primary btn-block" data-single="${e.id}">▶ Übung starten</button>
    <section class="card" style="margin-top:14px"><h2>So geht’s</h2><ol class="howto">${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="small"><b>Tempo:</b> ${esc(e.reps)}</p>
      ${e.caution ? `<p class="note">${esc(e.caution)}</p>` : ''}</section>
    <section class="card"><h2>Das bringt’s</h2><p>${esc(e.focus)}</p></section>
    <button class="btn btn-soft btn-block" data-addto="${e.id}">＋ Zu einem eigenen Workout hinzufügen</button>
  </div>`;
}

function viewCustomList() {
  return `<h1>Eigene Workouts</h1>
    <p class="muted small">Stell dir deine Lieblingsübungen zusammen, zum Beispiel ein kurzes Programm fürs Büro.</p>
    ${state.custom.length ? `<section class="card wlist">${state.custom.map((w) => `<a href="#/eigene/${w.id}"><span><b>${esc(w.name)}</b>
      <small>${w.steps.length} Übungen · ${Math.round(totalSecs(w.steps) / 60)} Min.</small></span><span class="muted">›</span></a>`).join('')}</section>` : ''}
    <button class="btn btn-primary btn-block" data-action="new">＋ Neues Workout</button>`;
}

function viewBuilder(id) {
  const w = state.custom.find((x) => x.id === id);
  if (!w) return viewNotFound();
  const secsOpts = (s) => [20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120].map((v) => `<option value="${v}" ${v === s ? 'selected' : ''}>${v} s</option>`).join('');
  return `<a class="back" href="#/eigene">‹ Eigene Workouts</a>
    <input class="name" id="wName" value="${esc(w.name)}" maxlength="40" aria-label="Name des Workouts">
    <div class="total"><span class="muted">Dauer inkl. Vorbereitung</span><b>${fmtTime(totalSecs(w.steps))} Min.</b></div>
    <section class="card builder">${w.steps.length ? w.steps.map(([eid, s], i) => {
      const e = EX[eid];
      return `<div class="row"><div class="thumb">${still(e)}</div>
        <div class="nm">${esc(e.name)}<small>${esc(e.cat)}${e.sides ? ' · je Seite' : ''}</small></div>
        <div class="ctl"><select data-secs="${i}" aria-label="Dauer">${secsOpts(s)}</select>
          <button class="icon-btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button>
          <button class="icon-btn" data-down="${i}" ${i === w.steps.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button>
          <button class="icon-btn" data-del="${i}" aria-label="Entfernen">✕</button></div></div>`;
    }).join('') : '<p class="muted">Noch keine Übungen. Füge unten welche hinzu.</p>'}</section>
    <button class="btn btn-soft btn-block" data-action="pick">＋ Übung hinzufügen</button>
    <div class="btn-row" style="margin-top:14px">
      <button class="btn btn-primary" data-start="${w.id}" ${w.steps.length ? '' : 'disabled'}>▶ Starten</button>
      <button class="btn btn-danger" data-action="delw">Löschen</button>
    </div>`;
}

function viewInfo(embedded = false) {
  return `${embedded ? '' : '<h1>Info</h1>'}
    <section class="card"><h2>So funktioniert die App</h2><ul class="small">
      <li><b>Übung des Tages:</b> jeden Tag eine andere, nacheinander kommen alle ${exercises.length} Übungen dran.</li>
      <li><b>Workout des Tages:</b> 15 Minuten, jeden Tag neu gemischt aus Mobilisation, Kräftigung, Dehnung und Entspannung. Nach dem <b>Rücken-Check</b> passt es sich an: bei mittleren Schmerzen oder Steifheit sanfter und kürzer, bei starken oder ausstrahlenden Schmerzen nur Entspannung.</li>
      <li><b>Programme:</b> Rücken-Start (4 Wochen), Rücken-Stark (8 Wochen) und Büro-Rücken (4 Wochen) mit schrittweiser Steigerung.</li>
      <li><b>Mehr:</b> 2-Minuten-Büropausen mit Kalender-Erinnerung und Ergonomie-Tipps.</li>
      <li><b>Workout der Woche:</b> 30 Minuten, wechselt jeden Montag.</li>
      <li><b>Eigene Workouts:</b> Übungen auswählen, Reihenfolge und Dauer festlegen.</li>
      <li>Der Player führt dich mit Timer, Signalton und auf Wunsch mit Sprachansage durch jede Übung. Die Figur zeigt die Bewegung.</li>
    </ul></section>
    <section class="card"><h2>Regeln der Rückenschule</h2><ul class="small">
      <li>Langsam und kontrolliert üben, ohne Schwung.</li>
      <li>Ruhig weiteratmen, nicht die Luft anhalten.</li>
      <li>Übungen dürfen anstrengen, aber nicht schmerzen.</li>
      <li>Regelmäßigkeit schlägt Intensität: lieber täglich 15 Minuten als einmal im Monat zwei Stunden.</li>
      <li>Im Alltag: oft die Position wechseln, rückengerecht heben, viel bewegen.</li>
    </ul></section>
    <section class="card"><h2>Gesundheitshinweis</h2>
      <p class="small">Die Übungen ersetzen keine ärztliche Untersuchung und keine Physiotherapie. Bei akuten oder starken Rückenschmerzen, nach Verletzungen, Operationen oder in der Schwangerschaft sprich vorher mit einer Ärztin oder einem Arzt.</p>
      <p class="small"><b>Sofort ärztlich abklären:</b> Rückenschmerzen mit Taubheit oder Lähmungen in den Beinen, Problemen beim Wasserlassen oder Stuhlgang, Fieber oder nach einem Sturz.</p></section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}
const viewNotFound = () => `<h1>Nicht gefunden</h1><p><a href="#/">Zur Startseite</a></p>`;

/* ---------------- Router ---------------- */
function route() {
  stopAll();
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('/');
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (page === 'uebung' ? 'uebungen' : page || '')));
  const s = streak();
  $('streakBadge').hidden = !s;
  $('streakBadge').textContent = `🔥 ${s}`;
  if (!page) {
    view.innerHTML = viewToday();
    animateIn($('dayFig'), exerciseOfDay());
  } else if (page === 'uebungen') view.innerHTML = viewExercises();
  else if (page === 'uebung') { view.innerHTML = viewExercise(arg); if (EX[arg]) animateIn($('detailFig'), EX[arg]); }
  else if (page === 'eigene') view.innerHTML = arg ? viewBuilder(arg) : viewCustomList();
  else if (page === 'info') view.innerHTML = viewInfo();
  else if (page === 'mehr') view.innerHTML = viewMore();
  else view.innerHTML = viewNotFound();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
const findWorkout = (id) => id === 'tag' ? dailyWorkout() : id === 'woche' ? weeklyWorkout() : id === 'programm' ? programWorkout() : id.startsWith('pause-') ? breakWorkout(id.slice(6)) : state.custom.find((w) => w.id === id);
const currentCustom = () => { const [p, id] = location.hash.replace(/^#\/?/, '').split('/'); return p === 'eigene' && state.custom.find((w) => w.id === id); };

view.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const w = currentCustom();
  if (t.dataset.filter) { filter = t.dataset.filter; route(); }
  else if (t.dataset.start) { const wk = findWorkout(t.dataset.start); if (wk) startPlayer(wk.name, wk.steps, { program: !!wk.program }); }
  else if (t.dataset.action === 'savecheck') { state.checks[isoDay()] = { pain: +$('pain').value, stiff: $('stiff').checked, radiating: $('radiating').checked }; editCheck = false; save(); route(); }
  else if (t.dataset.action === 'skipcheck') { state.checks[isoDay()] = { pain: 0, stiff: false, radiating: false }; save(); route(); }
  else if (t.dataset.action === 'recheck') { editCheck = true; route(); }
  else if (t.dataset.prog) { state.program = { id: t.dataset.prog, start: isoDay(), done: [] }; save(); route(); toast(`${PROG[t.dataset.prog].name} gestartet – viel Erfolg!`); }
  else if (t.dataset.action === 'progend') { if (confirm('Programm beenden? Dein Fortschritt geht dabei verloren.')) { state.program = null; save(); route(); } }
  else if (t.dataset.action === 'ics') downloadIcs();
  else if (t.dataset.single) { const e = EX[t.dataset.single]; startPlayer(e.name, [[e.id, e.secs]]); }
  else if (t.dataset.copy) {
    const src = findWorkout(t.dataset.copy);
    const nw = { id: Math.random().toString(36).slice(2, 9), name: `${src.name} (${new Date().toLocaleDateString('de-DE')})`, steps: src.steps.map((s) => [...s]) };
    state.custom.push(nw); save(); toast('Als eigenes Workout gespeichert');
    location.hash = `#/eigene/${nw.id}`;
  } else if (t.dataset.addto) addToDialog(t.dataset.addto);
  else if (t.dataset.action === 'new') {
    const nw = { id: Math.random().toString(36).slice(2, 9), name: `Mein Workout ${state.custom.length + 1}`, steps: [] };
    state.custom.push(nw); save(); location.hash = `#/eigene/${nw.id}`;
  } else if (w && t.dataset.action === 'pick') pickDialog(w);
  else if (w && t.dataset.action === 'delw') {
    if (!confirm(`„${w.name}“ löschen?`)) return;
    state.custom = state.custom.filter((x) => x !== w); save(); location.hash = '#/eigene';
  } else if (w && t.dataset.up) { const i = +t.dataset.up; [w.steps[i - 1], w.steps[i]] = [w.steps[i], w.steps[i - 1]]; save(); route(); }
  else if (w && t.dataset.down) { const i = +t.dataset.down; [w.steps[i + 1], w.steps[i]] = [w.steps[i], w.steps[i + 1]]; save(); route(); }
  else if (w && t.dataset.del) { w.steps.splice(+t.dataset.del, 1); save(); route(); }
});
view.addEventListener('input', (ev) => { if (ev.target.id === 'pain') $('painVal').textContent = ev.target.value; });
view.addEventListener('change', (ev) => {
  if (ev.target.id === 'rFrom' || ev.target.id === 'rTo') { state.remind[ev.target.id === 'rFrom' ? 'from' : 'to'] = ev.target.value; save(); return; }
  if (ev.target.id === 'rEvery') { state.remind.every = +ev.target.value; save(); return; }
  const w = currentCustom();
  if (!w) return;
  if (ev.target.dataset.secs !== undefined) { w.steps[+ev.target.dataset.secs][1] = +ev.target.value; save(); route(); }
  if (ev.target.id === 'wName') { w.name = ev.target.value.trim() || w.name; save(); }
});

/* Übung auswählen (für den Workout-Baukasten) */
let pickFilter = 'Alle';
function pickDialog(w) {
  const dlg = $('dlg');
  const render = () => {
    const list = exercises.filter((e) => pickFilter === 'Alle' || e.cat === pickFilter);
    dlg.innerHTML = `<div class="dlg-head"><h2 style="margin:0">Übung hinzufügen</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
      <div class="filters">${['Alle', ...categories].map((c) => `<button data-pf="${c}" aria-pressed="${pickFilter === c}">${c}</button>`).join('')}</div>
      <div class="pick">${list.map((e) => `<button data-pick="${e.id}"><div class="figbox">${still(e)}</div>${esc(e.name)}</button>`).join('')}</div>`;
  };
  render();
  dlg.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) { if (ev.target === dlg) dlg.close(); return; }
    if (b.dataset.close !== undefined) dlg.close();
    else if (b.dataset.pf) { pickFilter = b.dataset.pf; render(); }
    else if (b.dataset.pick) { w.steps.push([b.dataset.pick, EX[b.dataset.pick].secs]); save(); toast(`${EX[b.dataset.pick].name} hinzugefügt`); route(); }
  };
  dlg.showModal();
}
/* Übung aus der Detailansicht zu einem Workout hinzufügen */
function addToDialog(eid) {
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="dlg-head"><h2 style="margin:0">Zu welchem Workout?</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    <div class="wlist">${state.custom.map((w) => `<a href="#" data-to="${w.id}"><span><b>${esc(w.name)}</b><small>${w.steps.length} Übungen</small></span><span>＋</span></a>`).join('')}</div>
    <button class="btn btn-primary btn-block" data-newwith style="margin-top:12px">＋ Neues Workout mit dieser Übung</button>`;
  dlg.onclick = (ev) => {
    const a = ev.target.closest('[data-to],[data-newwith],[data-close]');
    if (!a) { if (ev.target === dlg) dlg.close(); return; }
    ev.preventDefault();
    if (a.dataset.close !== undefined) { dlg.close(); return; }
    let w = a.dataset.to ? state.custom.find((x) => x.id === a.dataset.to) : null;
    if (!w) { w = { id: Math.random().toString(36).slice(2, 9), name: `Mein Workout ${state.custom.length + 1}`, steps: [] }; state.custom.push(w); }
    w.steps.push([eid, EX[eid].secs]); save(); dlg.close(); toast(`Zu „${w.name}“ hinzugefügt`);
  };
  dlg.showModal();
}

/* ---------------- Player ---------------- */
const P = { seq: [], i: 0, phase: 'prep', left: 0, running: false, timer: null, name: '', stop: null, done: 0 };
let actx = null, wakeLock = null;
function beep(freq = 660, dur = 0.15) {
  if (!state.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, actx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur + 0.05);
  } catch { /* egal */ }
}
function say(text) {
  if (!state.voice || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

function startPlayer(name, steps, { program = false } = {}) {
  P.program = program;
  P.seq = [];
  steps.forEach(([id, secs]) => {
    const e = EX[id];
    if (!e) return;
    if (e.sides) { P.seq.push({ e, secs, side: 'Rechte Seite' }); P.seq.push({ e, secs, side: 'Linke Seite' }); }
    else P.seq.push({ e, secs, side: '' });
  });
  if (!P.seq.length) return;
  P.name = name; P.i = 0; P.done = 0;
  $('pWorkout').textContent = name;
  $('pDone').hidden = true;
  $('player').hidden = false;
  document.body.style.overflow = 'hidden';
  stopAll();
  try { navigator.wakeLock && navigator.wakeLock.request('screen').then((l) => { wakeLock = l; }).catch(() => {}); } catch { /* egal */ }
  beep(520, 0.05);
  enter('prep');
  play();
}
function enter(phase) {
  P.phase = phase;
  const it = P.seq[P.i];
  P.left = phase === 'prep' ? PREP : it.secs;
  if (phase === 'prep') {
    const prev = P.seq[P.i - 1];
    const switching = prev && prev.e === it.e;
    say(switching ? `Seite wechseln. ${it.side}.` : `${it.e.name}. ${it.side}`);
  } else {
    beep(880, 0.25);
  }
  renderPlayer(true);
}
function renderPlayer(newItem = false) {
  const it = P.seq[P.i];
  const next = P.seq[P.i + 1];
  if (newItem) {
    if (P.stop) P.stop();
    P.stop = FIG.animate($('pFig'), it.e.A, it.e.B);
  }
  const prev = P.seq[P.i - 1];
  $('player').classList.toggle('is-prep', P.phase === 'prep');
  $('pPhase').textContent = P.phase === 'prep' ? (prev && prev.e === it.e ? 'Seite wechseln' : 'Gleich geht’s los') : 'Los!';
  $('pName').textContent = it.e.name;
  $('pSide').textContent = it.side;
  $('pTime').textContent = fmtTime(P.left);
  $('pReps').textContent = P.phase === 'hold' ? it.e.reps : it.e.steps[0];
  $('pNext').textContent = next ? `Danach: ${next.e.name}${next.side && next.e !== it.e ? '' : next.side ? ' (' + next.side + ')' : ''}` : 'Letzte Übung';
  $('pCount').textContent = `${P.i + 1} / ${P.seq.length} · noch ${fmtTime(remaining())}`;
  $('pBar').style.width = ((P.i + (P.phase === 'hold' ? 0.5 : 0)) / P.seq.length * 100) + '%';
  $('pPlay').textContent = P.running ? '❚❚' : '▶';
  $('pSound').setAttribute('aria-pressed', state.sound);
  $('pVoice').setAttribute('aria-pressed', state.voice);
}
function remaining() {
  let r = P.left + (P.phase === 'prep' ? P.seq[P.i].secs : 0);
  for (let k = P.i + 1; k < P.seq.length; k++) r += PREP + P.seq[k].secs;
  return r;
}
function tick() {
  P.left--;
  if (P.phase === 'hold') P.done++;
  if (P.left > 0 && P.left <= 3) beep(P.phase === 'prep' ? 520 : 660, 0.08);
  if (P.left <= 0) {
    if (P.phase === 'prep') enter('hold');
    else if (P.i < P.seq.length - 1) { P.i++; enter('prep'); }
    else return finish();
  }
  renderPlayer();
}
function play() { clearInterval(P.timer); P.running = true; P.timer = setInterval(tick, 1000); renderPlayer(); }
function pause() { clearInterval(P.timer); P.running = false; renderPlayer(); }
function finish() {
  pause();
  beep(880, 0.2); setTimeout(() => beep(1175, 0.35), 220);
  const min = P.done / 60;
  if (!state.log.includes(isoDay())) state.log.push(isoDay());
  state.log = state.log.slice(-800);
  state.minutes += min;
  if (P.program && state.program && !state.program.done.includes(isoDay())) state.program.done.push(isoDay());
  save();
  say('Geschafft! Gut gemacht.');
  $('pDoneText').textContent = `${P.name}: ${Math.max(1, Math.round(min))} Minuten Training. ${streak() > 1 ? `Das ist dein ${streak()}. Tag in Folge!` : 'Toll, dass du dir Zeit für deinen Rücken genommen hast.'}`;
  $('pDone').hidden = false;
}
function closePlayer() {
  pause();
  if (P.stop) { P.stop(); P.stop = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  $('player').hidden = true;
  document.body.style.overflow = '';
  route();
}
$('pPlay').addEventListener('click', () => (P.running ? pause() : play()));
$('pSkip').addEventListener('click', () => { if (P.phase === 'prep') enter('hold'); else if (P.i < P.seq.length - 1) { P.i++; enter('prep'); } else finish(); });
$('pPrev').addEventListener('click', () => { if (P.phase === 'hold') enter('prep'); else if (P.i > 0) { P.i--; enter('prep'); } });
$('pClose').addEventListener('click', () => { if ($('pDone').hidden && P.done > 30 && !confirm('Workout wirklich beenden?')) return; closePlayer(); });
$('pDoneBtn').addEventListener('click', closePlayer);
$('pSound').addEventListener('click', () => { state.sound = !state.sound; save(); renderPlayer(); });
$('pVoice').addEventListener('click', () => { state.voice = !state.voice; save(); renderPlayer(); if (state.voice) say('Sprachansage an.'); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('player').hidden && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { wakeLock = l; }).catch(() => {});
});

let toastTimer;
function toast(text, ms = 2400) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
route();
