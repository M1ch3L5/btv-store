'use strict';

/* =========================================================
   Rumpf & Beine – 5 Minuten
   – tägliches Mobilisierungs- und Stabilisierungs-Workout (höchstens 5 Minuten)
   – großer Übungskatalog für Rumpf und Beine mit animierten Figuren
   – eigene Workouts zusammenstellen
   – Player mit Timer, Signalton, Sprachansage; Serie & Statistik
   Alle Daten bleiben auf dem Gerät.
   ========================================================= */

const { exercises, zones, cats } = self.RUMPF;
const EX = Object.fromEntries(exercises.map((e) => [e.id, e]));
const PREP = 5;                 // Sekunden Vorbereitung vor jeder Übung / Seite
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = (s) => `${Math.floor(s / 60)}:${pad(Math.max(0, s) % 60)}`;
const LEVEL = ['', 'leicht', 'mittel', 'anspruchsvoll'];
const GROUPS = ['Rumpf Mobilisation', 'Beine Mobilisation', 'Rumpf Stabilisation', 'Beine Stabilisation'];
const GROUP_COLOR = { 'Rumpf Mobilisation': 'var(--c1)', 'Beine Mobilisation': 'var(--c2)', 'Rumpf Stabilisation': 'var(--c3)', 'Beine Stabilisation': 'var(--c4)' };
const group = (e) => `${e.zone} ${e.cat}`;
const colorOf = (e) => GROUP_COLOR[group(e)];

/* ---------------- Speicher ---------------- */
const KEY = 'rumpf.v1';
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

/* Dauer eines Workouts in Sekunden (inklusive Vorbereitung) */
const stepSecs = ([id, secs]) => (EX[id].sides ? 2 : 1) * (secs + PREP);
const totalSecs = (steps) => steps.reduce((a, s) => a + (EX[s[0]] ? stepSecs(s) : 0), 0);

/* Tägliches Workout, höchstens 5 Minuten (inklusive Vorbereitung):
   erst mobilisieren (Rumpf, Beine), dann stabilisieren (Rumpf und Beine im Wechsel).
   Die Auswahl hängt vom Datum ab: jeden Tag neu, aber am selben Tag immer gleich. */
const MAX_SECS = 5 * 60;
function buildDaily(seed) {
  const rnd = mulberry(seed);
  const used = new Set();
  const pick = (zone, cat) => {
    const pool = exercises.filter((e) => e.zone === zone && e.cat === cat && !used.has(e.id) && e.level < 3);
    if (!pool.length) return null;
    const e = pool[Math.floor(rnd() * pool.length)];
    used.add(e.id);
    return e;
  };
  const order = [['Rumpf', 'Mobilisation'], ['Beine', 'Mobilisation'], ['Rumpf', 'Stabilisation'], ['Beine', 'Stabilisation'], ['Rumpf', 'Stabilisation'], ['Beine', 'Stabilisation'], ['Rumpf', 'Mobilisation'], ['Rumpf', 'Stabilisation']];
  const steps = [];
  for (const [zone, cat] of order) {
    const e = pick(zone, cat);
    if (!e) continue;
    const secs = cat === 'Mobilisation' ? 30 : 30;
    if (totalSecs([...steps, [e.id, 20]]) > MAX_SECS) continue; // passt auch mit kürzester Dauer nicht mehr
    steps.push([e.id, secs]);
    if (totalSecs(steps) > MAX_SECS) steps[steps.length - 1][1] = 20;
    if (totalSecs(steps) > MAX_SECS) steps.pop();
  }
  // verbleibende Zeit gleichmäßig auf die Stabilisationsübungen verteilen (bis 45 s)
  for (let guard = 0; guard < 60; guard++) {
    const free = MAX_SECS - totalSecs(steps);
    const j = steps.findIndex(([id, s]) => EX[id].cat === 'Stabilisation' && s < 45 && (EX[id].sides ? 10 : 5) <= free && s === Math.min(...steps.filter(([i2]) => EX[i2].cat === 'Stabilisation').map(([, s2]) => s2)));
    if (j < 0) break;
    steps[j][1] += 5;
  }
  return steps;
}
const dailyWorkout = () => ({ id: 'tag', name: 'Workout des Tages', steps: buildDaily(dayNumber() * 7919 + 3) });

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
const catChip = (e) => `<span class="chip cat" style="background:${colorOf(e)}">${esc(e.zone)} · ${esc(e.cat)}</span>`;

function viewToday() {
  const w = dailyWorkout();
  const total = totalSecs(w.steps);
  const done = state.log.includes(isoDay());
  return `<div class="stats">
      <div class="stat"><b>${streak()}</b><span>Tage in Folge</span></div>
      <div class="stat"><b>${state.log.length}</b><span>Trainingstage</span></div>
      <div class="stat"><b>${Math.round(state.minutes)}</b><span>Minuten gesamt</span></div>
    </div>
    <section class="card workout">
      <p class="eyebrow">Workout des Tages · ${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div class="dur">${fmtTime(total)} <small>Minuten · ${w.steps.length} Übungen</small></div>
      <div class="wk-strip" aria-hidden="true">${w.steps.map(([id, s]) => `<i style="background:${colorOf(EX[id])};flex:${stepSecs([id, s])}"></i>`).join('')}</div>
      <p class="small muted">Erst mobilisieren, dann Rumpf und Beine stabilisieren. Morgen gibt es neue Übungen.</p>
      ${done ? '<p class="small"><b>✅ Heute schon geschafft. Stark!</b></p>' : ''}
      <button class="btn btn-primary btn-block" data-start="tag">▶ ${done ? 'Noch einmal' : 'Jetzt starten'}</button>
    </section>
    <h2>Die Übungen von heute</h2>
    <div class="today-list">${w.steps.map(([id, s], i) => { const e = EX[id]; return `<a class="tl-item" href="#/uebung/${id}">
      <span class="num">${i + 1}</span><div class="figbox">${still(e)}</div>
      <div class="tl-txt"><b>${esc(e.name)}</b><small>${esc(e.zone)} · ${esc(e.cat)}</small><span class="t">${e.sides ? `2 × ${s}` : s} s</span></div></a>`; }).join('')}</div>
    <button class="btn btn-soft btn-block" data-copy="tag" style="margin-top:12px">Als eigenes Workout speichern und anpassen</button>`;
}

let fZone = 'Alle', fCat = 'Alle';
function viewExercises() {
  const list = exercises.filter((e) => (fZone === 'Alle' || e.zone === fZone) && (fCat === 'Alle' || e.cat === fCat));
  return `<h1>Übungen <span class="muted small">(${list.length} von ${exercises.length})</span></h1>
    <div class="filters" role="group" aria-label="Bereich">${['Alle', ...zones].map((c) => `<button data-fzone="${c}" aria-pressed="${fZone === c}">${c === 'Alle' ? 'Rumpf & Beine' : c}</button>`).join('')}</div>
    <div class="filters" role="group" aria-label="Art">${['Alle', ...cats].map((c) => `<button data-fcat="${c}" aria-pressed="${fCat === c}">${c === 'Alle' ? 'Alle Arten' : c}</button>`).join('')}</div>
    <div class="grid">${list.map((e) => `<a class="tile" href="#/uebung/${e.id}"><div class="figbox">${still(e)}</div>
      <div class="bar" style="background:${colorOf(e)}"></div>
      <div class="tb"><h3>${esc(e.name)}</h3><p>${esc(e.zone)} · ${esc(e.cat)} · ${LEVEL[e.level]}</p></div></a>`).join('')}</div>`;
}

function viewExercise(id) {
  const e = EX[id];
  if (!e) return viewNotFound();
  return `<div class="detail">
    <a class="back" href="javascript:history.back()">‹ Zurück</a>
    <h1>${esc(e.name)}</h1>
    <div class="chips">${catChip(e)}<span class="chip">${esc(e.pos)}</span><span class="chip">${LEVEL[e.level]}</span><span class="chip">${e.sides ? `2 × ${e.secs}` : e.secs} Sek.${e.sides ? ' (je Seite)' : ''}</span></div>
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
    <p class="muted small">Stell dir aus allen ${exercises.length} Übungen dein eigenes Programm zusammen, so lang oder kurz du möchtest.</p>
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
        <div class="nm">${esc(e.name)}<small>${esc(e.zone)} · ${esc(e.cat)}${e.sides ? ' · je Seite' : ''}</small></div>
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
      <li><b>Workout des Tages:</b> jeden Tag neu, nie länger als 5 Minuten (inklusive kurzer Vorbereitung vor jeder Übung). Es beginnt mit Mobilisation für Rumpf und Beine und geht dann zur Stabilisation über.</li>
      <li><b>Übungen:</b> ${exercises.length} Übungen, filterbar nach Bereich (Rumpf, Beine) und Art (Mobilisation, Stabilisation). Die Figur zeigt jede Bewegung.</li>
      <li><b>Eigene Workouts:</b> Übungen auswählen, sortieren und die Dauer festlegen.</li>
      <li>Der Player zeigt immer die aktuelle Übung als animierte Figur, mit Timer, Signalton und auf Wunsch Sprachansage.</li>
    </ul></section>
    <section class="card"><h2>Mobilisation und Stabilisation</h2><ul class="small">
      <li><b>Mobilisation</b> bewegt Gelenke und Wirbelsäule durch ihren Bewegungsumfang: ruhig, ohne Schwung, im Atemrhythmus.</li>
      <li><b>Stabilisation</b> kräftigt die Muskeln, die Rumpf, Hüfte, Knie und Sprunggelenk halten. Saubere Ausführung ist wichtiger als Tempo.</li>
      <li>Täglich 5 Minuten wirken mehr als einmal pro Woche eine Stunde.</li>
    </ul></section>
    <section class="card"><h2>Gesundheitshinweis</h2>
      <p class="small">Übungen dürfen anstrengen, aber nicht schmerzen. Bei akuten Beschwerden, nach Verletzungen oder Operationen, in der Schwangerschaft oder bei Vorerkrankungen sprich vorher mit einer Ärztin, einem Arzt oder deiner Physiotherapie.</p></section>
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
  if (!page) view.innerHTML = viewToday(); else if (page === 'uebungen') view.innerHTML = viewExercises();
  else if (page === 'uebung') { view.innerHTML = viewExercise(arg); if (EX[arg]) animateIn($('detailFig'), EX[arg]); }
  else if (page === 'eigene') view.innerHTML = arg ? viewBuilder(arg) : viewCustomList();
  else if (page === 'info') view.innerHTML = viewInfo();
  else view.innerHTML = viewNotFound();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
const findWorkout = (id) => id === 'tag' ? dailyWorkout() : state.custom.find((w) => w.id === id);
const currentCustom = () => { const [p, id] = location.hash.replace(/^#\/?/, '').split('/'); return p === 'eigene' && state.custom.find((w) => w.id === id); };

view.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const w = currentCustom();
  if (t.dataset.fzone) { fZone = t.dataset.fzone; route(); }
  else if (t.dataset.fcat) { fCat = t.dataset.fcat; route(); }
  else if (t.dataset.start) { const wk = findWorkout(t.dataset.start); if (wk) startPlayer(wk.name, wk.steps); }
  else if (t.dataset.single) { const e = EX[t.dataset.single]; startPlayer(e.name, [[e.id, e.secs]]); }
  else if (t.dataset.copy) {
    const src = findWorkout(t.dataset.copy);
    const nw = { id: Math.random().toString(36).slice(2, 9), name: `Workout vom ${new Date().toLocaleDateString('de-DE')}`, steps: src.steps.map((s) => [...s]) };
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
    const list = exercises.filter((e) => pickFilter === 'Alle' || group(e) === pickFilter);
    dlg.innerHTML = `<div class="dlg-head"><h2 style="margin:0">Übung hinzufügen</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
      <div class="filters">${['Alle', ...GROUPS].map((c) => `<button data-pf="${c}" aria-pressed="${pickFilter === c}">${c}</button>`).join('')}</div>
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
  $('pDoneText').textContent = `${P.name}: ${Math.max(1, Math.round(min))} Minuten Training. ${streak() > 1 ? `Das ist dein ${streak()}. Tag in Folge!` : 'Toll, dass du dir Zeit für Rumpf und Beine genommen hast.'}`;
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
