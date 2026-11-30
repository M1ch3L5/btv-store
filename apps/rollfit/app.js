'use strict';

/* =========================================================
   Roll dich fit – Faszientraining mit Rolle und Ball
   – Übung des Tages, Workout des Tages (5/10/15 Min.), Workout der Woche (ca. 30 Min.)
   – Schwerpunkt: Profil und/oder Körperteile (beides freiwillig)
   – Ausstattung und Intensität einstellbar
   – alle Übungen nach Körperteil, eigene Workouts, Verlauf, Player mit Ansage,
     Erinnerung als Kalendereintrag (.ics)
   Alle Daten bleiben auf dem Gerät.
   ========================================================= */

const { exercises, parts, regions, profiles, tools, contra } = self.ROLL;
const EX = Object.fromEntries(exercises.map((e) => [e.id, e]));
const PART = Object.fromEntries(parts.map((p) => [p.id, p]));
const TOOL = Object.fromEntries(tools.map((t) => [t.id, t]));
const PROFILE = Object.fromEntries(profiles.map((p) => [p.id, p]));
const PREP = 8;                 // Sekunden zum Einnehmen der Position
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = (s) => `${Math.floor(s / 60)}:${pad(Math.max(0, Math.round(s)) % 60)}`;
const LEVEL = ['', 'sanft', 'normal', 'intensiv'];
const MODE = { rollen: 'Rollen', punkt: 'Druckpunkt halten', bewegen: 'Bewegen auf dem Gerät' };
const INTENSITY = {
  sanft: { label: 'Sanft', secs: 30, w: { 1: 3, 2: 1.2, 3: 0.15 }, text: 'Wenig Druck, langsam, je Stelle etwa 30 Sekunden.' },
  normal: { label: 'Normal', secs: 45, w: { 1: 1.2, 2: 2, 3: 0.8 }, text: 'Mittlerer Druck, je Stelle etwa 45 Sekunden.' },
  intensiv: { label: 'Intensiv', secs: 60, w: { 1: 0.5, 2: 1.3, 3: 2.5 }, text: 'Kräftiger Druck, intensivere Varianten, je Stelle etwa 60 Sekunden.' }
};
const REGION_COLOR = { 'Füße & Unterschenkel': 'var(--r1)', 'Oberschenkel & Hüfte': 'var(--r2)', 'Rumpf': 'var(--r3)', 'Schultern, Nacken & Arme': 'var(--r4)' };
const colorOf = (e) => REGION_COLOR[PART[e.part].region];
const POS_ORDER = ['Stand', 'Wand', 'Kniestand', 'Vierfüßler', 'Sitz', 'Rückenlage', 'Seitlage', 'Bauchlage'];
const WD = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const WD_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/* ---------------- Speicher ---------------- */
const KEY = 'rollfit.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.settings = { tools: ['roll', 'mini', 'ball', 'duo'], profile: '', parts: [], intensity: 'normal', dur: 10, setup: false,
  remindTime: '19:00', remindDays: [0, 1, 2, 3, 4, 5, 6], ...(state.settings || {}) };
state.custom = state.custom || [];
state.log = state.log || [];
state.sessions = state.sessions || [];
state.minutes = state.minutes || 0;
state.sound = state.sound ?? true;
state.voice = state.voice ?? false;
const S = state.settings;
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* egal */ } }

/* ---------------- Auswahl-Logik ---------------- */
const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const weekNumber = (d = new Date()) => Math.floor((dayNumber(d) + 3) / 7); // Woche beginnt am Montag
function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hashStr = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
/* Schwerpunkt: Körperteile aus Profil + selbst gewählte; nichts gewählt = Ganzkörper */
function focusParts() {
  const set = new Set(S.parts);
  if (S.profile && PROFILE[S.profile]) PROFILE[S.profile].parts.forEach((p) => set.add(p));
  return set;
}
const hasFocus = () => focusParts().size > 0 && focusParts().size < parts.length;
const owned = (e) => !S.tools.length || S.tools.includes(e.tool);
const pool = () => { const p = exercises.filter(owned); return p.length ? p : exercises; };
const levelW = (e) => INTENSITY[S.intensity].w[e.level];
const settingsSeed = () => hashStr(`${S.profile}|${[...S.parts].sort().join(',')}|${S.tools.join(',')}|${S.intensity}`);
const stdSecs = () => INTENSITY[S.intensity].secs;
const stepSecs = ([id, secs]) => (EX[id].sides ? 2 : 1) * (secs + PREP);
const totalSecs = (steps) => steps.reduce((a, s) => a + (EX[s[0]] ? stepSecs(s) : 0), 0);

function pickWeighted(rnd, list, wfn) {
  const ws = list.map(wfn);
  let sum = ws.reduce((a, b) => a + b, 0);
  if (sum <= 0) return list[Math.floor(rnd() * list.length)];
  let r = rnd() * sum;
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

/* Übung des Tages: aus dem Schwerpunkt, passend zu Ausstattung und Intensität, nicht dieselbe wie gestern */
function exerciseOfDay(day = dayNumber(), avoid = true) {
  const focus = focusParts();
  const list = pool();
  const rnd = mulberry(day * 7919 + settingsSeed());
  const w = (e) => (focus.size === 0 || focus.has(e.part) ? 3 : 0.25) * levelW(e);
  let e = pickWeighted(rnd, list, w);
  if (avoid) {
    const y = exerciseOfDay(day - 1, false);
    for (let g = 0; g < 6 && e.id === y.id && list.length > 1; g++) e = pickWeighted(rnd, list, w);
  }
  return e;
}

/* Workout zusammenstellen: Schwerpunkt bevorzugt, etwas Abwechslung, nach Ausgangslage sortiert */
function buildWorkout(seed, minutes) {
  const target = minutes * 60;
  const focus = focusParts();
  const rnd = mulberry(seed);
  const base = stdSecs();
  const steps = [];
  const used = new Set();
  const count = {};
  for (let guard = 0; guard < 80; guard++) {
    const left = target - totalSecs(steps);
    if (left < 40) break;
    const cand = pool().filter((e) => !used.has(e.id));
    if (!cand.length) break;
    const e = pickWeighted(rnd, cand, (x) => (focus.size === 0 || focus.has(x.part) ? 3 : 0.35) * levelW(x) / (1 + (count[x.part] || 0) * 1.6));
    used.add(e.id);
    let secs = base;
    while (secs > 25 && stepSecs([e.id, secs]) > left) secs -= 5;
    if (stepSecs([e.id, secs]) > left) continue;
    steps.push([e.id, secs]);
    count[e.part] = (count[e.part] || 0) + 1;
  }
  // Restzeit gleichmäßig verteilen (bis zu 20 s mehr je Übung)
  for (let guard = 0; guard < 200 && steps.length; guard++) {
    const free = target - totalSecs(steps);
    const i = steps.findIndex(([id, s]) => s < base + 20 && (EX[id].sides ? 10 : 5) <= free && s === Math.min(...steps.map(([, s2]) => s2)));
    if (i < 0) break;
    steps[i][1] += 5;
  }
  const ri = (id) => regions.indexOf(PART[EX[id].part].region);
  return steps.sort((a, b) => POS_ORDER.indexOf(EX[a[0]].pos) - POS_ORDER.indexOf(EX[b[0]].pos) || ri(a[0]) - ri(b[0]));
}
/* Vor dem Sport: kurz und zügig (20 s je Stelle), nach dem Sport: langsam und länger */
const SPORT_PARTS = ['wade', 'ovorn', 'ohinten', 'gesaess', 'ruecken-o', 'schulter'];
function sportProgram(kind) {
  const focus = [...(focusParts().size && hasFocus() ? focusParts() : new Set(SPORT_PARTS))];
  const rnd = mulberry(dayNumber() * 31337 + settingsSeed() + (kind === 'vor' ? 1 : 2));
  const order = (p) => regions.indexOf(PART[p].region);
  const chosen = focus.sort((a, b) => order(a) - order(b)).slice(0, kind === 'vor' ? 6 : 7);
  const steps = [];
  for (const p of chosen) {
    let cand = pool().filter((e) => e.part === p && (kind === 'vor' ? e.mode === 'rollen' && e.level <= 2 : true));
    if (!cand.length) cand = pool().filter((e) => e.part === p);
    if (!cand.length) continue;
    const e = pickWeighted(rnd, cand, (x) => (kind === 'vor' ? (x.tool === 'roll' ? 2 : 1) : levelW(x)));
    steps.push([e.id, kind === 'vor' ? 20 : Math.max(45, stdSecs())]);
  }
  const ri = (id) => regions.indexOf(PART[EX[id].part].region);
  steps.sort((a, b) => POS_ORDER.indexOf(EX[a[0]].pos) - POS_ORDER.indexOf(EX[b[0]].pos) || ri(a[0]) - ri(b[0]));
  return { id: kind, name: kind === 'vor' ? 'Vor dem Sport' : 'Nach dem Sport', steps, pre: kind === 'vor' };
}
const dailyWorkout = () => ({ id: 'tag', name: 'Workout des Tages', steps: buildWorkout(dayNumber() * 104729 + settingsSeed() + S.dur, S.dur) });
const weeklyWorkout = () => ({ id: 'woche', name: 'Workout der Woche', steps: buildWorkout(weekNumber() * 15485863 + settingsSeed(), 30) });

/* ---------------- Figuren ---------------- */
let stopAnims = [];
function stopAll() { stopAnims.forEach((f) => f()); stopAnims = []; }
const still = (e) => FIG.svg(e.B || e.A);
function animateIn(el, e) { if (el) stopAnims.push(FIG.animate(el, e.A, e.B)); }

/* ---------------- Serie ---------------- */
function streak() {
  const log = new Set(state.log);
  const d = new Date();
  if (!log.has(isoDay(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (log.has(isoDay(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- Bausteine ---------------- */
const partChip = (e) => `<span class="chip cat" style="background:${colorOf(e)}">${esc(PART[e.part].name)}</span>`;
const toolChip = (e) => `<span class="chip tool">${esc(TOOL[e.tool].name)}</span>`;
function focusSummary() {
  const bits = [];
  if (S.profile && PROFILE[S.profile]) bits.push(`${PROFILE[S.profile].icon} ${PROFILE[S.profile].name}`);
  const extra = S.parts.filter((p) => !(S.profile && PROFILE[S.profile] && PROFILE[S.profile].parts.includes(p)));
  if (extra.length) bits.push(extra.map((p) => PART[p].name).join(', '));
  return bits.length ? bits.join(' + ') : 'Ganzkörper';
}
const toolSummary = () => (S.tools.length ? S.tools.map((t) => TOOL[t].short).join(', ') : 'alle Hilfsmittel');
function stepList(steps) {
  return `<div class="today-list">${steps.map(([id, s], i) => { const e = EX[id]; return `<a class="tl-item" href="#/uebung/${id}">
    <span class="num">${i + 1}</span><div class="figbox">${still(e)}</div>
    <div class="tl-txt"><b>${esc(e.name)}</b><small>${esc(PART[e.part].name)} · ${esc(TOOL[e.tool].short)}</small><span class="t">${e.sides ? `2 × ${s}` : s} s</span></div></a>`; }).join('')}</div>`;
}
const strip = (steps) => `<div class="wk-strip" aria-hidden="true">${steps.map(([id, s]) => `<i style="background:${colorOf(EX[id])};flex:${stepSecs([id, s])}"></i>`).join('')}</div>`;

/* ---------------- Ansichten ---------------- */
function viewToday() {
  const e = exerciseOfDay();
  const w = dailyWorkout();
  const wk = weeklyWorkout();
  const done = state.log.includes(isoDay());
  return `${!S.setup ? `<section class="card setup">
      <h2>Willkommen bei Roll dich fit! 👋</h2>
      <p class="small">Sag der App, welche Rollen und Bälle du hast, worauf du den Schwerpunkt legen möchtest und wie intensiv es sein darf. Alles ist freiwillig.</p>
      <div class="btn-row"><a class="btn btn-primary" href="#/einstellungen">Jetzt einrichten</a><button class="btn btn-soft" data-action="skipsetup">Später</button></div>
    </section>` : ''}
    <div class="stats">
      <div class="stat"><b>${streak()}</b><span>Tage in Folge</span></div>
      <div class="stat"><b>${state.log.length}</b><span>Trainingstage</span></div>
      <div class="stat"><b>${Math.round(state.minutes)}</b><span>Minuten gesamt</span></div>
    </div>
    <p class="focusline small">🎯 <b>${esc(focusSummary())}</b> · ${INTENSITY[S.intensity].label} · ${esc(toolSummary())} <a href="#/einstellungen">ändern</a></p>

    <section class="card hero-ex">
      <p class="eyebrow">Übung des Tages</p>
      <div class="figbox" id="dayFig"></div>
      <h2>${esc(e.name)}</h2>
      <div class="chips">${partChip(e)}${toolChip(e)}<span class="chip">${esc(e.pos)}</span><span class="chip">${e.sides ? `2 × ${stdSecs()}` : stdSecs()} s</span></div>
      <p class="small muted">${esc(e.focus)}</p>
      <div class="btn-row"><button class="btn btn-primary" data-single="${e.id}">▶ Üben</button><a class="btn btn-soft" href="#/uebung/${e.id}">Anleitung</a></div>
    </section>

    <section class="card workout">
      <p class="eyebrow">Workout des Tages · ${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div class="dur-pick" role="group" aria-label="Dauer">${[5, 10, 15].map((m) => `<button data-dur="${m}" aria-pressed="${S.dur === m}">${m} Min.</button>`).join('')}</div>
      <div class="dur">${fmtTime(totalSecs(w.steps))} <small>Minuten · ${w.steps.length} Übungen</small></div>
      ${strip(w.steps)}
      <p class="small muted">Passend zu deinem Schwerpunkt, mit etwas Abwechslung. Morgen gibt es eine neue Auswahl.</p>
      ${done ? '<p class="small"><b>✅ Heute schon gerollt. Super!</b></p>' : ''}
      <button class="btn btn-primary btn-block" data-start="tag">▶ ${done ? 'Noch einmal' : 'Workout starten'}</button>
      <details class="steps-more"><summary>Die Übungen ansehen</summary>${stepList(w.steps)}
        <button class="btn btn-soft btn-block" data-copy="tag" style="margin-top:10px">Als eigenes Workout speichern und anpassen</button></details>
    </section>

    ${(() => { const v = sportProgram('vor'), n = sportProgram('nach'); const sp = S.profile && PROFILE[S.profile] && PROFILE[S.profile].sport ? PROFILE[S.profile] : null;
      return `<section class="card workout sportprog">
      <p class="eyebrow">${sp ? sp.icon + ' ' + esc(sp.name) : '🏅'} · Vor & nach dem Sport</p>
      <div class="two-btn">
        <button class="btn btn-primary" data-start="vor" ${v.steps.length ? '' : 'disabled'}>⚡ Vor dem Sport<small>${fmtTime(totalSecs(v.steps))} Min. · zügig</small></button>
        <button class="btn btn-soft" data-start="nach" ${n.steps.length ? '' : 'disabled'}>🌙 Nach dem Sport<small>${fmtTime(totalSecs(n.steps))} Min. · langsam</small></button>
      </div>
      <p class="small muted">Vorher kurz und zügig rollen weckt die Muskeln ohne sie zu ermüden. Nachher langsam und länger rollen hilft beim Runterkommen.${sp ? '' : ' Tipp: Wähle in den Einstellungen deine Sportart, z. B. Volleyball.'}</p>
    </section>`; })()}
    <section class="card workout">
      <p class="eyebrow">Workout der Woche · KW ${isoWeek(new Date())}</p>
      <div class="dur">${fmtTime(totalSecs(wk.steps))} <small>Minuten · ${wk.steps.length} Übungen</small></div>
      ${strip(wk.steps)}
      <p class="small muted">Ein ausführliches Programm, das die ganze Woche gleich bleibt. Ideal für einen ruhigen Abend oder das Wochenende.</p>
      <button class="btn btn-soft btn-block" data-start="woche">▶ Workout der Woche starten</button>
      <details class="steps-more"><summary>Die Übungen ansehen</summary>${stepList(wk.steps)}
        <button class="btn btn-soft btn-block" data-copy="woche" style="margin-top:10px">Als eigenes Workout speichern</button></details>
    </section>`;
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 864e5 + 1) / 7);
}

let fTool = 'Alle', fText = '';
function viewExercises() {
  const q = fText.trim().toLowerCase();
  const list = exercises.filter((e) => (fTool === 'Alle' || e.tool === fTool) &&
    (!q || `${e.name} ${PART[e.part].name} ${TOOL[e.tool].name}`.toLowerCase().includes(q)));
  const body = regions.map((r) => {
    const ps = parts.filter((p) => p.region === r).map((p) => {
      const xs = list.filter((e) => e.part === p.id);
      if (!xs.length) return '';
      return `<h3 class="part-h" id="p-${p.id}"><span class="dot" style="background:${REGION_COLOR[r]}"></span>${esc(p.name)} <small class="muted">${xs.length}</small></h3>
        <div class="grid">${xs.map((e) => `<a class="tile${owned(e) ? '' : ' notowned'}" href="#/uebung/${e.id}"><div class="figbox">${still(e)}</div>
          <div class="bar" style="background:${colorOf(e)}"></div>
          <div class="tb"><h4>${esc(e.name)}</h4><p>${esc(TOOL[e.tool].short)} · ${LEVEL[e.level]}${owned(e) ? '' : ' · nicht in deiner Ausstattung'}</p></div></a>`).join('')}</div>`;
    }).join('');
    return ps ? `<h2 class="region-h">${esc(r)}</h2>${ps}` : '';
  }).join('');
  return `<h1>Übungen <span class="muted small">(${list.length} von ${exercises.length})</span></h1>
    <input class="search" id="fText" type="search" placeholder="Übung oder Körperteil suchen …" value="${esc(fText)}" aria-label="Suchen">
    <div class="filters" role="group" aria-label="Hilfsmittel">${[['Alle', 'Alle Hilfsmittel'], ...tools.map((t) => [t.id, t.name])].map(([v, l]) => `<button data-ftool="${v}" aria-pressed="${fTool === v}">${esc(l)}</button>`).join('')}</div>
    <div class="jump">${parts.filter((p) => list.some((e) => e.part === p.id)).map((p) => `<a href="#p-${p.id}" data-jump="${p.id}">${esc(p.name)}</a>`).join('')}</div>
    ${body || '<p class="muted">Keine Übung gefunden.</p>'}`;
}

function viewExercise(id) {
  const e = EX[id];
  if (!e) return viewNotFound();
  const secs = stdSecs();
  return `<div class="detail">
    <a class="back" href="javascript:history.back()">‹ Zurück</a>
    <h1>${esc(e.name)}</h1>
    <div class="chips">${partChip(e)}${toolChip(e)}<span class="chip">${esc(e.pos)}</span><span class="chip">${LEVEL[e.level]}</span><span class="chip">${esc(MODE[e.mode])}</span></div>
    <div class="figbox" id="detailFig"></div>
    ${owned(e) ? '' : `<p class="note">Für diese Übung brauchst du: ${esc(TOOL[e.tool].name)}. Sie ist nicht in deiner Ausstattung und wird deshalb nicht vorgeschlagen.</p>`}
    <button class="btn btn-primary btn-block" data-single="${e.id}">▶ Übung starten (${e.sides ? `2 × ${secs}` : secs} s)</button>
    <section class="card" style="margin-top:14px"><h2>So geht’s</h2><ol class="howto">${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="small"><b>Tempo:</b> ${esc(e.tempo)}<br><b>Druck:</b> ${esc(e.druck)}</p>
      ${e.caution ? `<p class="note">${esc(e.caution)}</p>` : ''}</section>
    <section class="card"><h2>Varianten</h2>
      <p class="small var${S.intensity === 'sanft' ? ' on' : ''}"><b>Sanfter:</b> ${esc(e.leichter)}</p>
      <p class="small var${S.intensity === 'intensiv' ? ' on' : ''}"><b>Intensiver:</b> ${esc(e.schwerer)}</p></section>
    <section class="card"><h2>Typische Fehler</h2><ul class="small">${e.fehler.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></section>
    <section class="card"><h2>Das bringt’s</h2><p>${esc(e.focus)}</p></section>
    <button class="btn btn-soft btn-block" data-addto="${e.id}">＋ Zu einem eigenen Workout hinzufügen</button>
  </div>`;
}

function viewCustomList() {
  return `<h1>Eigene Workouts</h1>
    <p class="muted small">Stell dir aus allen ${exercises.length} Übungen dein eigenes Programm zusammen.</p>
    ${state.custom.length ? `<section class="card wlist">${state.custom.map((w) => `<a href="#/eigene/${w.id}"><span><b>${esc(w.name)}</b>
      <small>${w.steps.length} Übungen · ${Math.round(totalSecs(w.steps) / 60)} Min.</small></span><span class="muted">›</span></a>`).join('')}</section>` : ''}
    <button class="btn btn-primary btn-block" data-action="new">＋ Neues Workout</button>`;
}

function viewBuilder(id) {
  const w = state.custom.find((x) => x.id === id);
  if (!w) return viewNotFound();
  const secsOpts = (s) => [20, 25, 30, 40, 45, 50, 60, 75, 90, 120].map((v) => `<option value="${v}" ${v === s ? 'selected' : ''}>${v} s</option>`).join('');
  return `<a class="back" href="#/eigene">‹ Eigene Workouts</a>
    <input class="name" id="wName" value="${esc(w.name)}" maxlength="40" aria-label="Name des Workouts">
    <div class="total"><span class="muted">Dauer inkl. Positionswechsel</span><b>${fmtTime(totalSecs(w.steps))} Min.</b></div>
    <section class="card builder">${w.steps.length ? w.steps.map(([eid, s], i) => {
      const e = EX[eid];
      return `<div class="row"><div class="thumb">${still(e)}</div>
        <div class="nm">${esc(e.name)}<small>${esc(PART[e.part].name)} · ${esc(TOOL[e.tool].short)}${e.sides ? ' · je Seite' : ''}</small></div>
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

function viewHistory() {
  const since = isoDay(new Date(Date.now() - 29 * 864e5));
  const recent = state.sessions.filter((s) => s.d >= since);
  const pc = {};
  recent.forEach((s) => Object.entries(s.parts || {}).forEach(([p, n]) => { pc[p] = (pc[p] || 0) + n; }));
  const max = Math.max(1, ...Object.values(pc));
  const days = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5), k = isoDay(d);
    const min = state.sessions.filter((s) => s.d === k).reduce((a, s) => a + s.min, 0);
    days.push(`<i class="${min ? 'on' : ''}${i === 0 ? ' today' : ''}" title="${d.toLocaleDateString('de-DE')}: ${Math.round(min)} Min." style="${min ? `opacity:${Math.min(1, 0.35 + min / 20)}` : ''}"></i>`);
  }
  const focus = focusParts();
  const missing = [...(focus.size ? focus : new Set(parts.map((p) => p.id)))].filter((p) => !pc[p]);
  return `<h1>Verlauf</h1>
    <div class="stats">
      <div class="stat"><b>${streak()}</b><span>Tage in Folge</span></div>
      <div class="stat"><b>${state.log.length}</b><span>Trainingstage</span></div>
      <div class="stat"><b>${Math.round(state.minutes)}</b><span>Minuten gesamt</span></div>
    </div>
    <section class="card"><h2>Die letzten 4 Wochen</h2><div class="cal">${days.join('')}</div>
      <p class="small muted">Jedes Kästchen ist ein Tag, je dunkler, desto länger hast du gerollt.</p></section>
    <section class="card"><h2>Körperteile (30 Tage)</h2>
      ${Object.keys(pc).length ? `<div class="bars">${parts.filter((p) => pc[p.id]).sort((a, b) => pc[b.id] - pc[a.id]).map((p) => `<div class="b"><span>${esc(p.name)}</span><i style="width:${pc[p.id] / max * 100}%;background:${REGION_COLOR[p.region]}"></i><b>${pc[p.id]}×</b></div>`).join('')}</div>` : '<p class="muted small">Noch keine Einheiten. Starte mit der Übung des Tages!</p>'}
      ${missing.length && Object.keys(pc).length ? `<p class="small">Noch nicht dran${focus.size ? ' (aus deinem Schwerpunkt)' : ''}: ${missing.map((p) => esc(PART[p].name)).join(', ')}</p>` : ''}
    </section>
    <section class="card"><h2>Letzte Einheiten</h2>${state.sessions.length ? `<ul class="mini-list">${state.sessions.slice(-10).reverse().map((s) => `<li><span>${new Date(s.d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} · ${esc(s.name || 'Training')}</span><span class="t">${Math.max(1, Math.round(s.min))} Min.</span></li>`).join('')}</ul>` : '<p class="muted small">Noch nichts eingetragen.</p>'}</section>`;
}

function viewSettings() {
  const prof = S.profile && PROFILE[S.profile];
  return `<h1>Einstellungen</h1>
    <section class="card"><h2>Meine Ausstattung</h2>
      <p class="small muted">Vorschläge nutzen nur, was du hast. In der Übungsliste bleiben alle Übungen sichtbar.</p>
      <div class="toggles">${tools.map((t) => `<label class="tog"><input type="checkbox" data-tool="${t.id}" ${S.tools.includes(t.id) ? 'checked' : ''}><span>${esc(t.name)}</span></label>`).join('')}</div>
    </section>
    <section class="card"><h2>Schwerpunkt</h2>
      <p class="small muted">Wähl ein Profil, einzelne Körperteile oder beides – oder nichts für ein Ganzkörper-Training.</p>
      <h3 class="sub">Profil <small class="muted">(optional)</small></h3>
      <p class="reg">Alltag & Ziele</p>
      <div class="profiles"><button data-profile="" aria-pressed="${!S.profile}"><span>➖</span>Kein Profil</button>${profiles.filter((p) => !p.sport).map((p) => `<button data-profile="${p.id}" aria-pressed="${S.profile === p.id}"><span>${p.icon}</span>${esc(p.name)}</button>`).join('')}</div>
      <p class="reg">Sportarten</p>
      <div class="profiles">${profiles.filter((p) => p.sport).map((p) => `<button data-profile="${p.id}" aria-pressed="${S.profile === p.id}"><span>${p.icon}</span>${esc(p.name)}</button>`).join('')}</div>
      ${prof ? `<p class="small muted">${esc(prof.name)}: ${prof.parts.map((p) => esc(PART[p].name)).join(', ')}</p>` : ''}
      <h3 class="sub">Körperteile <small class="muted">(optional, mehrere möglich)</small></h3>
      ${regions.map((r) => `<p class="reg">${esc(r)}</p><div class="toggles">${parts.filter((p) => p.region === r).map((p) => {
        const viaProf = prof && prof.parts.includes(p.id);
        return `<label class="tog${viaProf ? ' via' : ''}"><input type="checkbox" data-part="${p.id}" ${S.parts.includes(p.id) || viaProf ? 'checked' : ''} ${viaProf ? 'disabled' : ''}><span>${esc(p.name)}${viaProf ? ' · Profil' : ''}</span></label>`;
      }).join('')}</div>`).join('')}
      ${S.parts.length ? '<button class="btn btn-soft btn-sm" data-action="clearparts" style="margin-top:8px">Körperteile zurücksetzen</button>' : ''}
      <p class="small"><b>Aktuell:</b> ${esc(focusSummary())}</p>
    </section>
    <section class="card"><h2>Intensität</h2>
      <div class="seg" role="group" aria-label="Intensität">${Object.entries(INTENSITY).map(([k, v]) => `<button data-int="${k}" aria-pressed="${S.intensity === k}">${v.label}</button>`).join('')}</div>
      <p class="small muted">${esc(INTENSITY[S.intensity].text)}</p>
    </section>
    <section class="card"><h2>Workout des Tages</h2>
      <div class="seg" role="group" aria-label="Dauer">${[5, 10, 15].map((m) => `<button data-dur="${m}" aria-pressed="${S.dur === m}">${m} Minuten</button>`).join('')}</div>
    </section>
    <section class="card"><h2>Player</h2>
      <div class="toggles"><label class="tog"><input type="checkbox" id="sVoice" ${state.voice ? 'checked' : ''}><span>Sprachansage</span></label>
      <label class="tog"><input type="checkbox" id="sSound" ${state.sound ? 'checked' : ''}><span>Signalton</span></label></div>
    </section>
    <section class="card"><h2>Erinnerung</h2>
      <p class="small muted">Lade einen Kalendereintrag herunter und öffne ihn: Dein Kalender erinnert dich dann zuverlässig zur gewählten Uhrzeit, auch wenn die App geschlossen ist.</p>
      <label class="row-l">Uhrzeit <input type="time" id="rTime" value="${esc(S.remindTime)}"></label>
      <div class="days">${WD_DE.map((d, i) => `<label class="tog sm"><input type="checkbox" data-rday="${i}" ${S.remindDays.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
      <button class="btn btn-primary btn-block" data-action="ics" ${S.remindDays.length ? '' : 'disabled'}>📅 Kalendereintrag herunterladen</button>
    </section>
    ${viewInfo()}`;
}

function viewInfo() {
  return `<section class="card" id="info"><h2>So funktioniert Faszientraining</h2><ul class="small">
      <li><b>Langsam rollen:</b> etwa 2–5 Sekunden pro Richtung. Je langsamer, desto besser kann das Gewebe reagieren.</li>
      <li><b>Atmen:</b> ruhig weiteratmen, nie die Luft anhalten.</li>
      <li><b>Druck:</b> angenehm bis „gut weh“ (auf einer Skala bis 10 höchstens 6–7), niemals stechend oder brennend.</li>
      <li><b>Feste Stellen:</b> dort kurz verweilen, bis der Druck nachlässt, oder das Gelenk darüber langsam bewegen.</li>
      <li><b>Regelmäßig:</b> lieber 5–10 Minuten an mehreren Tagen als einmal lange. Danach viel trinken.</li>
    </ul></section>
    <section class="card"><h2>Wann du nicht rollen solltest</h2><ul class="small">${contra.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="small">Die App ersetzt keine ärztliche oder physiotherapeutische Beratung. Bei Schmerzen, Kribbeln, Taubheit oder anhaltenden Beschwerden hör auf und lass dich untersuchen.</p></section>
    <section class="card"><h2>Über die App</h2>
      <p class="small">${exercises.length} Übungen für ${parts.length} Körperteile mit großer Rolle, Mini-Rolle, Faszienball und Duoball. Alle Daten bleiben auf deinem Gerät. Die Übungen funktionieren mit Rollen und Bällen jeder Marke.</p></section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}
const viewNotFound = () => `<h1>Nicht gefunden</h1><p><a href="#/">Zur Startseite</a></p>`;

/* ---------------- Router ---------------- */
function route() {
  stopAll();
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (page && page.startsWith('p-')) return; // Sprungmarke in der Übungsliste
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (page === 'uebung' ? 'uebungen' : page || '')));
  const s = streak();
  $('streakBadge').hidden = !s;
  $('streakBadge').textContent = `🔥 ${s}`;
  if (!page) { view.innerHTML = viewToday(); animateIn($('dayFig'), exerciseOfDay()); }
  else if (page === 'uebungen') view.innerHTML = viewExercises();
  else if (page === 'uebung') { view.innerHTML = viewExercise(arg); if (EX[arg]) animateIn($('detailFig'), EX[arg]); }
  else if (page === 'eigene') view.innerHTML = arg ? viewBuilder(arg) : viewCustomList();
  else if (page === 'verlauf') view.innerHTML = viewHistory();
  else if (page === 'einstellungen') view.innerHTML = viewSettings();
  else view.innerHTML = viewNotFound();
}
let lastPage = null;
window.addEventListener('hashchange', () => {
  const page = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (page.startsWith('p-')) return;
  route();
  if (page !== lastPage || page === 'uebung') window.scrollTo(0, 0);
  lastPage = page;
});
/* Neu zeichnen, ohne die Scrollposition zu verlieren */
function rerender() { const y = window.scrollY; route(); window.scrollTo(0, y); }

/* ---------------- Interaktion ---------------- */
const findWorkout = (id) => id === 'tag' ? dailyWorkout() : id === 'woche' ? weeklyWorkout() : id === 'vor' || id === 'nach' ? sportProgram(id) : state.custom.find((w) => w.id === id);
const currentCustom = () => { const [p, id] = location.hash.replace(/^#\/?/, '').split('/'); return p === 'eigene' && state.custom.find((w) => w.id === id); };
const newId = () => Math.random().toString(36).slice(2, 9);

view.addEventListener('click', (ev) => {
  const j = ev.target.closest('[data-jump]');
  if (j) { ev.preventDefault(); const h = $(`p-${j.dataset.jump}`); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const t = ev.target.closest('button');
  if (!t) return;
  const w = currentCustom();
  if (t.dataset.ftool) { fTool = t.dataset.ftool; rerender(); }
  else if (t.dataset.dur) { S.dur = +t.dataset.dur; save(); rerender(); }
  else if (t.dataset.int) { S.intensity = t.dataset.int; S.setup = true; save(); rerender(); }
  else if (t.dataset.profile !== undefined) { S.profile = t.dataset.profile; S.parts = S.parts.filter((p) => !(S.profile && PROFILE[S.profile].parts.includes(p))); S.setup = true; save(); rerender(); }
  else if (t.dataset.start) { const wk = findWorkout(t.dataset.start); if (wk && wk.steps.length) startPlayer(wk.name, wk.steps, { pre: !!wk.pre }); }
  else if (t.dataset.single) { const e = EX[t.dataset.single]; startPlayer(e.name, [[e.id, stdSecs()]]); }
  else if (t.dataset.copy) {
    const src = findWorkout(t.dataset.copy);
    const nw = { id: newId(), name: `${src.name} vom ${new Date().toLocaleDateString('de-DE')}`, steps: src.steps.map((s) => [...s]) };
    state.custom.push(nw); save(); toast('Als eigenes Workout gespeichert');
    location.hash = `#/eigene/${nw.id}`;
  } else if (t.dataset.addto) addToDialog(t.dataset.addto);
  else if (t.dataset.action === 'skipsetup') { S.setup = true; save(); rerender(); }
  else if (t.dataset.action === 'clearparts') { S.parts = []; save(); rerender(); }
  else if (t.dataset.action === 'ics') downloadIcs();
  else if (t.dataset.action === 'new') {
    const nw = { id: newId(), name: `Mein Workout ${state.custom.length + 1}`, steps: [] };
    state.custom.push(nw); save(); location.hash = `#/eigene/${nw.id}`;
  } else if (w && t.dataset.action === 'pick') pickDialog(w);
  else if (w && t.dataset.action === 'delw') {
    if (!confirm(`„${w.name}“ löschen?`)) return;
    state.custom = state.custom.filter((x) => x !== w); save(); location.hash = '#/eigene';
  } else if (w && t.dataset.up) { const i = +t.dataset.up; [w.steps[i - 1], w.steps[i]] = [w.steps[i], w.steps[i - 1]]; save(); rerender(); }
  else if (w && t.dataset.down) { const i = +t.dataset.down; [w.steps[i + 1], w.steps[i]] = [w.steps[i], w.steps[i + 1]]; save(); rerender(); }
  else if (w && t.dataset.del) { w.steps.splice(+t.dataset.del, 1); save(); rerender(); }
});
view.addEventListener('input', (ev) => {
  if (ev.target.id === 'fText') {
    fText = ev.target.value;
    const pos = ev.target.selectionStart;
    rerender();
    const inp = $('fText'); inp.focus(); inp.setSelectionRange(pos, pos);
  }
});
view.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.tool) {
    S.tools = tools.map((t) => t.id).filter((id) => (id === el.dataset.tool ? el.checked : S.tools.includes(id)));
    S.setup = true; save(); rerender();
    if (!S.tools.length) toast('Ohne Auswahl schlägt die App alle Hilfsmittel vor.');
    return;
  }
  if (el.dataset.part) {
    S.parts = el.checked ? [...new Set([...S.parts, el.dataset.part])] : S.parts.filter((p) => p !== el.dataset.part);
    S.setup = true; save(); rerender(); return;
  }
  if (el.dataset.rday) {
    const i = +el.dataset.rday;
    S.remindDays = el.checked ? [...new Set([...S.remindDays, i])].sort() : S.remindDays.filter((d) => d !== i);
    save(); rerender(); return;
  }
  if (el.id === 'rTime') { S.remindTime = el.value || '19:00'; save(); return; }
  if (el.id === 'sVoice') { state.voice = el.checked; save(); if (state.voice) say('Sprachansage an.'); return; }
  if (el.id === 'sSound') { state.sound = el.checked; save(); return; }
  const w = currentCustom();
  if (!w) return;
  if (el.dataset.secs !== undefined) { w.steps[+el.dataset.secs][1] = +el.value; save(); rerender(); }
  if (el.id === 'wName') { w.name = el.value.trim() || w.name; save(); }
});

/* Übung auswählen (für den Workout-Baukasten) */
let pickFilter = 'Alle';
function pickDialog(w) {
  const dlg = $('dlg');
  const render = () => {
    const list = exercises.filter((e) => pickFilter === 'Alle' || PART[e.part].region === pickFilter);
    dlg.innerHTML = `<div class="dlg-head"><h2 style="margin:0">Übung hinzufügen</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
      <div class="filters">${['Alle', ...regions].map((c) => `<button data-pf="${c}" aria-pressed="${pickFilter === c}">${c}</button>`).join('')}</div>
      <div class="pick">${list.map((e) => `<button data-pick="${e.id}"><div class="figbox">${still(e)}</div>${esc(e.name)}<small>${esc(PART[e.part].name)}</small></button>`).join('')}</div>`;
  };
  render();
  dlg.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) { if (ev.target === dlg) dlg.close(); return; }
    if (b.dataset.close !== undefined) dlg.close();
    else if (b.dataset.pf) { pickFilter = b.dataset.pf; render(); }
    else if (b.dataset.pick) { w.steps.push([b.dataset.pick, stdSecs()]); save(); toast(`${EX[b.dataset.pick].name} hinzugefügt`); rerender(); }
  };
  dlg.showModal();
}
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
    if (!w) { w = { id: newId(), name: `Mein Workout ${state.custom.length + 1}`, steps: [] }; state.custom.push(w); }
    w.steps.push([eid, stdSecs()]); save(); dlg.close(); toast(`Zu „${w.name}“ hinzugefügt`);
  };
  dlg.showModal();
}

/* ---------------- Erinnerung (.ics) ---------------- */
function downloadIcs() {
  const [hh, mm] = (S.remindTime || '19:00').split(':').map(Number);
  const now = new Date();
  // nächster gewählter Wochentag ab heute (0 = Montag)
  let d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm);
  for (let i = 0; i < 8; i++) { if (S.remindDays.includes((d.getDay() + 6) % 7) && d > now) break; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, hh, mm); }
  const f = (x) => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const end = new Date(d.getTime() + S.dur * 60e3);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const url = location.href.split('#')[0];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Roll dich fit//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:rollfit-${Date.now()}@btv-app-store`, `DTSTAMP:${stamp}`, `DTSTART:${f(d)}`, `DTEND:${f(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${S.remindDays.map((i) => WD[i]).join(',')}`,
    'SUMMARY:Roll dich fit – Faszientraining',
    `DESCRIPTION:Zeit für deine Übung des Tages oder das Workout des Tages (${S.dur} Min.).\\n${url}`,
    `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Roll dich fit – Zeit fürs Faszientraining', 'TRIGGER:PT0S', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'];
  const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'roll-dich-fit-erinnerung.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Kalendereintrag geladen – öffne die Datei, um ihn in deinen Kalender zu übernehmen.', 5000);
}

/* ---------------- Player ---------------- */
const P = { seq: [], i: 0, phase: 'prep', left: 0, running: false, timer: null, name: '', stop: null, done: 0, parts: {} };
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
const varHint = (e) => S.intensity === 'sanft' ? `Sanfter: ${e.leichter}` : S.intensity === 'intensiv' ? `Intensiver: ${e.schwerer}` : `Druck: ${e.druck}`;

function startPlayer(name, steps, { pre = false } = {}) {
  P.pre = pre;
  P.seq = [];
  steps.forEach(([id, secs]) => {
    const e = EX[id];
    if (!e) return;
    if (e.sides) { P.seq.push({ e, secs, side: 'Rechte Seite' }); P.seq.push({ e, secs, side: 'Linke Seite' }); }
    else P.seq.push({ e, secs, side: '' });
  });
  if (!P.seq.length) return;
  P.name = name; P.i = 0; P.done = 0; P.parts = {};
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
    say(switching ? `Seite wechseln. ${it.side}.` : `${it.e.name}. ${TOOL[it.e.tool].name}. ${it.side}`);
  } else {
    beep(880, 0.25);
    say(it.e.mode === 'punkt' ? 'Los. Druck halten und ruhig atmen.' : P.pre ? 'Los. Zügig rollen.' : 'Los. Langsam rollen.');
  }
  renderPlayer(true);
}
function renderPlayer(newItem = false) {
  const it = P.seq[P.i];
  const next = P.seq[P.i + 1];
  if (newItem) {
    if (P.stop) P.stop();
    P.stop = FIG.animate($('pFig'), it.e.A, it.e.B, { period: it.e.mode === 'rollen' ? 4200 : 3600 });
  }
  const prev = P.seq[P.i - 1];
  $('player').classList.toggle('is-prep', P.phase === 'prep');
  $('pPhase').textContent = P.phase === 'prep' ? (prev && prev.e === it.e ? 'Seite wechseln' : 'Position einnehmen') : MODE[it.e.mode];
  $('pName').textContent = it.e.name;
  $('pSide').textContent = [TOOL[it.e.tool].name, it.side].filter(Boolean).join(' · ');
  $('pTime').textContent = fmtTime(P.left);
  $('pReps').textContent = P.phase === 'hold' ? (P.pre ? 'Vor dem Sport: zügiger rollen, etwa 1 Sekunde pro Richtung, wenig Druck' : `Tempo: ${it.e.tempo}`) : it.e.steps[0];
  $('pHint').textContent = P.phase === 'hold' ? varHint(it.e) : (it.e.steps[1] || '');
  $('pNext').textContent = next ? `Danach: ${next.e.name}${next.e === it.e && next.side ? ' (' + next.side + ')' : ''}` : 'Letzte Übung';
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
  if (P.phase === 'hold') {
    P.done++;
    const it = P.seq[P.i];
    if (P.left === Math.floor(it.secs / 2) && it.secs >= 40 && it.e.mode === 'rollen') say('Langsam bleiben. An festen Stellen kurz verweilen.');
  }
  if (P.left > 0 && P.left <= 3) beep(P.phase === 'prep' ? 520 : 660, 0.08);
  if (P.left <= 0) {
    if (P.phase === 'hold') { const p = P.seq[P.i].e.part; P.parts[p] = (P.parts[p] || 0) + (P.seq[P.i].side === 'Linke Seite' ? 0 : 1); }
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
  state.sessions.push({ d: isoDay(), min: Math.round(min * 10) / 10, name: P.name, parts: P.parts });
  state.sessions = state.sessions.slice(-400);
  save();
  say('Geschafft! Trink jetzt etwas Wasser.');
  $('pDoneText').textContent = `${P.name}: ${Math.max(1, Math.round(min))} Minuten gerollt. ${streak() > 1 ? `Das ist dein ${streak()}. Tag in Folge!` : 'Trink jetzt ein Glas Wasser, das tut dem Gewebe gut.'}`;
  $('pDone').hidden = false;
}
function closePlayer() {
  pause();
  if (P.stop) { P.stop(); P.stop = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  $('player').hidden = true;
  document.body.style.overflow = '';
  rerender();
}
$('pPlay').addEventListener('click', () => (P.running ? pause() : play()));
$('pSkip').addEventListener('click', () => { if (P.phase === 'prep') enter('hold'); else if (P.i < P.seq.length - 1) { P.i++; enter('prep'); } else finish(); });
$('pPrev').addEventListener('click', () => { if (P.phase === 'hold') enter('prep'); else if (P.i > 0) { P.i--; enter('prep'); } });
$('pClose').addEventListener('click', () => { if ($('pDone').hidden && P.done > 30 && !confirm('Training wirklich beenden?')) return; closePlayer(); });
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
