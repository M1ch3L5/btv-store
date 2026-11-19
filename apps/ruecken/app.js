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
function buildWorkout(seed, target, plan) {
  const rnd = mulberry(seed);
  const used = new Set(['aufrichten']);
  const pick = (cat) => {
    const pool = exercises.filter((e) => e.cat === cat && !used.has(e.id));
    if (!pool.length) return null;
    const e = pool[Math.floor(rnd() * pool.length)];
    used.add(e.id);
    return e;
  };
  const list = [];
  const add = (cat, n) => { for (let i = 0; i < n; i++) { const e = pick(cat); if (e) list.push(e); } };
  add('Mobilisation', plan.mob); add('Kräftigung', plan.kraft); add('Dehnung', plan.dehn); add('Entspannung', 1);
  const dur = (l) => l.reduce((a, e) => a + (e.sides ? 2 : 1) * (e.secs + PREP), 0);
  const extra = ['Kräftigung', 'Mobilisation', 'Kräftigung', 'Dehnung'];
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
const dailyWorkout = () => ({ id: 'tag', name: 'Workout des Tages', steps: buildWorkout(dayNumber() * 7919, 15 * 60, { mob: 2, kraft: 4, dehn: 2 }) });
const weeklyWorkout = () => ({ id: 'woche', name: 'Workout der Woche', steps: buildWorkout(weekNumber() * 104729 + 17, 30 * 60, { mob: 3, kraft: 7, dehn: 4 }) });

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
    <section class="card hero-ex">
      <p class="eyebrow">Übung des Tages</p>
      <a href="#/uebung/${e.id}" class="figbox" id="dayFig" aria-label="${esc(e.name)} ansehen"></a>
      <div><h2>${esc(e.name)}</h2>
        <div class="chips">${catChip(e.cat)}<span class="chip">${esc(e.pos)}</span><span class="chip">${e.sides ? `2 × ${e.secs}` : e.secs} s</span></div>
        <p class="small">${esc(e.focus)}</p></div>
      <div class="btn-row"><button class="btn btn-primary" data-single="${e.id}">▶ Jetzt üben</button><a class="btn btn-soft" href="#/uebung/${e.id}">Anleitung</a></div>
    </section>
    ${workoutCard(dailyWorkout(), 'Workout des Tages · 15 Minuten', 15, 'Jeden Tag neu zusammengestellt: Mobilisation, Kräftigung, Dehnung und Entspannung.')}
    ${workoutCard(weeklyWorkout(), 'Workout der Woche · 30 Minuten', 30, `Gilt die ganze Woche, das nächste kommt am ${nextMonday}.`)}`;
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

function viewInfo() {
  return `<h1>Info</h1>
    <section class="card"><h2>So funktioniert die App</h2><ul class="small">
      <li><b>Übung des Tages:</b> jeden Tag eine andere, nacheinander kommen alle ${exercises.length} Übungen dran.</li>
      <li><b>Workout des Tages:</b> 15 Minuten, jeden Tag neu gemischt aus Mobilisation, Kräftigung, Dehnung und Entspannung.</li>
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
  else view.innerHTML = viewNotFound();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
const findWorkout = (id) => id === 'tag' ? dailyWorkout() : id === 'woche' ? weeklyWorkout() : state.custom.find((w) => w.id === id);
const currentCustom = () => { const [p, id] = location.hash.replace(/^#\/?/, '').split('/'); return p === 'eigene' && state.custom.find((w) => w.id === id); };

view.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const w = currentCustom();
  if (t.dataset.filter) { filter = t.dataset.filter; route(); }
  else if (t.dataset.start) { const wk = findWorkout(t.dataset.start); if (wk) startPlayer(wk.name, wk.steps); }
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
view.addEventListener('change', (ev) => {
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

function startPlayer(name, steps) {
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
