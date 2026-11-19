'use strict';

/* =========================================================
   Achte auf deinen Körper
   Bewertet Aktivitäten relativ zu Alter, Fitness und BMI und gibt
   eine Tagesempfehlung: mehr bewegen, gut ausgelastet oder ausruhen.

   Grundlagen (vereinfacht, keine medizinische Diagnose):
   – Absolute Intensität: MET-Werte (Compendium of Physical Activities)
   – Persönliche Leistungsgrenze: geschätzte maximale MET nach Alter,
     angepasst an Fitness und BMI → relative Intensität = MET / MET_max
     (leicht < 40 %, moderat 40–59 %, intensiv 60–84 %, sehr intensiv ≥ 85 %)
   – Wochenziel nach WHO: 150–300 Min. moderat (intensive Minuten zählen doppelt),
     Kräftigung an 2 Tagen, ab 65 Gleichgewicht an 3 Tagen;
     Kinder und Jugendliche: im Schnitt 60 Min. täglich
   – Tagesbelastung in Punkten (Minuten × Zonengewicht 1–4, ähnlich TRIMP),
     persönliche Obergrenze, Erholung nach harten Tagen,
     Wochenbelastung im Vergleich zum 4-Wochen-Schnitt
   ========================================================= */

const { activities, feel: FEEL } = self.KOERPER;
const ACT = Object.fromEntries(activities.map((a) => [a.id, a]));
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const uid = () => Math.random().toString(36).slice(2, 9);
const fmt1 = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const wdIndex = (s) => (parse(s).getDay() + 6) % 7; // 0 = Montag

/* ---------------- Speicher ---------------- */
const KEY = 'koerper.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.profile = { birth: '', fit: 'normal', height: '', weight: '', ...(state.profile || {}) };
delete state.profile.bmi;
/* Ziele: WHO-Empfehlung oder eigene Werte */
state.goals = { mode: 'who', minutes: 150, max: 300, strength: 2, balance: 0, ...(state.goals || {}) };
state.plan = state.plan || [[], [], [], [], [], [], []];
state.days = state.days || {};
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Speichern nicht möglich'); } }

/* ---------------- Profil-Berechnungen ---------------- */
function age() {
  const b = state.profile.birth;
  if (!b) return null;
  const d = parse(b), n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}
const num = (v) => parseFloat(String(v ?? '').replace(',', '.'));
const validHeight = () => { const h = num(state.profile.height); return h >= 100 && h <= 230; };
const validWeight = () => { const w = num(state.profile.weight); return w >= 25 && w <= 300; };
/* BMI = Gewicht (kg) / Größe (m)² – wird automatisch aus dem Profil berechnet */
function bmi() {
  if (!validHeight() || !validWeight()) return null;
  return num(state.profile.weight) / ((num(state.profile.height) / 100) ** 2);
}
const profileComplete = () => !!state.profile.birth && validHeight() && validWeight();
const FIT = { sportlich: { f: 1.2, cap: 1.4, label: 'Sportlich', long: 120 }, normal: { f: 1, cap: 1, label: 'Normal', long: 75 }, unsportlich: { f: 0.85, cap: 0.7, label: 'Unsportlich', long: 45 } };
function bmiFactor() {
  const b = bmi();
  if (!b) return 1;
  if (b >= 35) return 0.82;
  if (b >= 30) return 0.88;
  if (b >= 25) return 0.95;
  if (b < 18.5) return 0.93;
  return 1;
}
/* Geschätzte maximale Leistungsfähigkeit in MET */
function metMax() {
  const a = age() ?? 40;
  const base = a < 18 ? 12.5 : 14.5 - 0.105 * a;      // nimmt mit dem Alter ab (ca. 1 MET pro Jahrzehnt)
  return Math.max(4.5, base * FIT[state.profile.fit].f * bmiFactor());
}
const ageFactor = () => { const a = age() ?? 40; return a < 18 ? 1.1 : a < 40 ? 1 : a < 60 ? 0.9 : a < 75 ? 0.8 : 0.65; };
const youth = () => (age() ?? 40) < 18;
const senior = () => (age() ?? 0) >= 65;
/* Tagesobergrenze und Tagesziel in Belastungspunkten */
const dailyCap = () => Math.round(240 * FIT[state.profile.fit].cap * ageFactor() * bmiFactor() * (youth() ? 1.3 : 1));
/* Aktive Wochenziele: WHO-Empfehlung (abhängig vom Alter) oder eigene Werte */
function whoGoals() {
  if (youth()) return { minutes: 420, max: 420, strength: 3, balance: 0 };
  return { minutes: 150, max: 300, strength: 2, balance: senior() ? 3 : 0 };
}
function goals() {
  if (state.goals.mode !== 'custom') return { ...whoGoals(), custom: false };
  const g = state.goals;
  return { minutes: g.minutes, max: Math.max(g.max || 0, g.minutes), strength: g.strength, balance: g.balance, custom: true };
}
/* Tagesziel in Punkten: Wochenminuten verteilt auf 7 Tage, moderate Minute = 2 Punkte */
const dailyTarget = () => Math.max(10, Math.round(goals().minutes / 7 * 2));

/* ---------------- Aktivität bewerten ---------------- */
const ZONES = [
  { key: 'leicht', label: 'leicht', w: 1, color: 'var(--z1)' },
  { key: 'moderat', label: 'moderat', w: 2, color: 'var(--z2)' },
  { key: 'intensiv', label: 'intensiv', w: 3, color: 'var(--z3)' },
  { key: 'sehr', label: 'sehr intensiv', w: 4, color: 'var(--z4)' }
];
function rate(item) {
  const a = ACT[item.type] || { met: 4, name: item.type };
  const f = (FEEL.find((x) => x.v === item.feel) || FEEL[1]).factor;
  const met = a.met * f;
  const rel = met / metMax();
  const zone = rel < 0.4 ? ZONES[0] : rel < 0.6 ? ZONES[1] : rel < 0.85 ? ZONES[2] : ZONES[3];
  const points = item.min * zone.w;
  const modEq = zone.w === 1 ? 0 : zone.w === 2 ? item.min : item.min * 2;
  return { a, met, rel, zone, points, modEq };
}
function verdict(item) {
  const r = rate(item);
  const fit = FIT[state.profile.fit];
  const a = age();
  const ageTxt = a ? `für ${a} Jahre` : 'für dich';
  if (r.zone.key === 'leicht') return { tone: 'ok', text: `Leichte Belastung ${ageTxt}. Gut für jeden Tag und zur Erholung.` };
  if (r.zone.key === 'moderat') return { tone: 'ok', text: `Passt gut zu deinem Alter und deiner Fitness. Moderate Bewegung zählt voll fürs Wochenziel.` };
  if (r.zone.key === 'intensiv') {
    if (item.min > fit.long) return { tone: 'warn', text: `Intensiv ${ageTxt} und mit ${item.min} Minuten recht lang. Plane danach mindestens einen ruhigeren Tag ein.` };
    return { tone: 'good', text: `Intensiv ${ageTxt}: gutes Training für Herz und Kreislauf. Danach ausreichend erholen.` };
  }
  const risk = (a ?? 0) >= 65 || state.profile.fit === 'unsportlich' || (bmi() ?? 0) >= 30;
  return {
    tone: 'alert',
    text: risk
      ? `Sehr hohe Belastung ${ageTxt} bei deinem Profil. Nur gut aufgewärmt und in kurzen Abschnitten. Wenn du nicht regelmäßig so trainierst, vorher ärztlich durchchecken lassen.`
      : `Sehr hohe Belastung ${ageTxt}, nahe an deiner Leistungsgrenze. Gut aufwärmen, nicht zu lang und danach Erholung einplanen.`
  };
}

/* ---------------- Tage ---------------- */
function day(key) { return state.days[key] || { items: [] }; }
/* Wochenplan für heute übernehmen (einmal pro Tag) */
function ensurePlanned(key) {
  const d = state.days[key] || (state.days[key] = { items: [] });
  if (d.planned) return;
  state.plan[wdIndex(key)].forEach((p) => d.items.push({ id: uid(), type: p.type, min: p.min, feel: p.feel || 2, planned: true, done: false }));
  d.planned = true;
  save();
}
const counted = (key) => day(key).items.filter((i) => !i.planned || i.done);
const dayPoints = (key) => counted(key).reduce((a, i) => a + rate(i).points, 0);
const hardDay = (key) => counted(key).some((i) => rate(i).zone.w >= 3 && i.min >= 30) || dayPoints(key) >= dailyCap() * 0.8;

/* Woche (Montag bis Sonntag) */
function weekKeys(key) {
  const start = addDays(key, -wdIndex(key));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
function weekStats(key) {
  const keys = weekKeys(key);
  let modEq = 0, strength = 0, balance = 0, vigorousDays = 0;
  keys.forEach((k) => {
    const items = counted(k);
    modEq += items.reduce((a, i) => a + rate(i).modEq, 0);
    if (items.some((i) => ACT[i.type] && ACT[i.type].s)) strength++;
    if (items.some((i) => ACT[i.type] && ACT[i.type].b)) balance++;
    if (items.some((i) => rate(i).zone.w >= 3)) vigorousDays++;
  });
  return { modEq, strength, balance, vigorousDays };
}
/* Belastung der letzten 7 Tage im Vergleich zum Schnitt der 4 Wochen davor */
function loadRatio(key) {
  const sum = (from, n) => Array.from({ length: n }, (_, i) => dayPoints(addDays(key, -from - i))).reduce((a, b) => a + b, 0);
  const acute = sum(0, 7) / 7;
  const chronic = sum(7, 28) / 28;
  const daysWithData = Array.from({ length: 35 }, (_, i) => addDays(key, -i)).filter((k) => counted(k).length).length;
  if (daysWithData < 10 || chronic < 10) return null;
  return acute / chronic;
}

/* Tagesempfehlung */
function status(key) {
  const pts = dayPoints(key), cap = dailyCap(), target = dailyTarget();
  const yesterday = addDays(key, -1);
  const ratio = loadRatio(key);
  const ws = weekStats(key);
  const weekGoal = goals().minutes;
  const notes = [];
  if (ratio && ratio > 1.5) notes.push(`Deine Belastung der letzten 7 Tage ist ${fmt1(ratio)}-mal so hoch wie im Schnitt der Wochen davor. Steigere dich lieber langsam (höchstens etwa 10–20 % pro Woche).`);
  if (ws.vigorousDays >= 5 && !youth()) notes.push('Du hattest diese Woche schon viele intensive Tage. Mindestens ein bis zwei ruhige Tage pro Woche helfen deinem Körper, stärker zu werden.');

  if (pts >= cap) return { level: 'ruhe', icon: '🛑', title: 'Für heute ist es genug', text: 'Du hast heute deine persönliche Belastungsgrenze erreicht. Gönn dir Ruhe, trink ausreichend und schlaf gut. Leichtes Dehnen ist in Ordnung.', notes };
  if (pts >= cap * 0.7) return { level: 'voll', icon: '✅', title: 'Gut ausgelastet', text: 'Du hast heute viel getan. Wenn überhaupt, dann nur noch leichte Bewegung wie ein Spaziergang oder Dehnen.', notes };
  const twoHard = hardDay(yesterday) && hardDay(addDays(key, -2));
  if (pts < target && (twoHard || dayPoints(yesterday) >= cap * 0.9)) {
    return { level: 'erholung', icon: '🌿', title: 'Heute eher Erholung', text: twoHard ? 'Die letzten beiden Tage waren anstrengend. Heute tut lockere Bewegung gut: spazieren, Rad fahren im Plauderton, Yoga oder Dehnen.' : 'Gestern war ein sehr anstrengender Tag. Heute lieber locker bewegen statt hart trainieren.', notes, suggest: suggestion(target - pts, 'leicht') };
  }
  if (pts < target) {
    const rest = target - pts;
    return { level: 'mehr', icon: '💪', title: pts ? 'Da geht noch etwas' : 'Heute schon bewegt?', text: `Für dein Tagesziel fehlen noch ${rest} Punkte.${ws.modEq >= weekGoal ? ' Dein Wochenziel hast du aber schon erreicht – alles darüber ist ein Bonus.' : ''}`, notes, suggest: suggestion(rest, 'moderat') };
  }
  return { level: 'gut', icon: '🙂', title: 'Tagesziel erreicht', text: `Prima! Du kannst noch weitere Aktivitäten machen – bis zu deiner Tagesgrenze sind es noch ${cap - pts} Punkte.`, notes, suggest: suggestion(Math.min(cap * 0.7 - pts, 60), 'moderat') };
}
/* Passende Vorschläge: Aktivitäten, die für dieses Profil in der gewünschten Zone liegen */
function suggestion(points, zoneKey) {
  if (points <= 0) return null;
  const opts = ['gehen', 'rad', 'nordic', 'schwimmen', 'gymnastik', 'yoga', 'spazieren', 'tanzen', 'crosstrainer']
    .map((id) => ({ id, r: rate({ type: id, min: 1, feel: 2 }) }))
    .filter((o) => o.r.zone.key === zoneKey)
    .slice(0, 3);
  if (!opts.length) return null;
  return opts.map((o) => ({ name: ACT[o.id].name, icon: ACT[o.id].icon, min: Math.max(10, Math.min(90, Math.round(points / o.r.zone.w / 5) * 5)) }));
}

/* ---------------- Ansichten ---------------- */
let viewDay = today();
const dateLabel = (k) => k === today() ? 'Heute' : k === addDays(today(), -1) ? 'Gestern' : parse(k).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

function itemRow(item) {
  const r = rate(item), v = verdict(item), a = r.a;
  return `<div class="item ${item.planned && !item.done ? 'pending' : ''}">
    <div class="ic" aria-hidden="true">${a.icon || '🏅'}</div>
    <div class="body">
      <div class="top"><b>${esc(a.name)}</b><span class="zone" style="--zc:${r.zone.color}">${r.zone.label}</span></div>
      <small>${item.min} Min. · ${(FEEL.find((f) => f.v === item.feel) || FEEL[1]).label} · ${fmt1(r.met)} MET · ${Math.round(r.rel * 100)} % deiner Leistungsgrenze${item.planned ? ' · aus dem Wochenplan' : ''}</small>
      ${!item.planned || item.done ? `<p class="v ${v.tone}">${esc(v.text)}</p>` : ''}
      ${item.planned && !item.done ? `<div class="btn-row"><button class="btn btn-sm btn-primary" data-done="${item.id}">✓ Erledigt</button><button class="btn btn-sm btn-soft" data-del="${item.id}">Ausgelassen</button></div>` : ''}
    </div>
    ${!item.planned || item.done ? `<button class="x" data-del="${item.id}" aria-label="Entfernen">✕</button>` : ''}
  </div>`;
}

function viewHome() {
  if (!profileComplete()) {
    const missing = [!state.profile.birth && 'Geburtsdatum', !validHeight() && 'Körpergröße', !validWeight() && 'Gewicht'].filter(Boolean);
    return `<section class="card welcome"><div class="big">🧭</div><h1>Willkommen!</h1>
      <p>Damit die App einschätzen kann, was dir guttut, braucht sie ein paar Angaben zu dir. Aus Größe und Gewicht berechnet sie deinen BMI automatisch.</p>
      <p class="small"><b>Noch offen:</b> ${missing.join(', ')}</p>
      <a class="btn btn-primary btn-block" href="#/einstellungen">Zu den Einstellungen</a></section>`;
  }
  if (viewDay === today()) ensurePlanned(viewDay);
  const st = status(viewDay);
  const d = day(viewDay);
  const isToday = viewDay === today();
  const ws = weekStats(viewDay);
  const G = goals();
  const pts = dayPoints(viewDay), cap = dailyCap();
  return `<div class="daynav"><button class="icon-btn" data-day="-1" aria-label="Vorheriger Tag">‹</button><b>${esc(dateLabel(viewDay))}</b>
      <button class="icon-btn" data-day="1" aria-label="Nächster Tag" ${isToday ? 'disabled' : ''}>›</button></div>
    <section class="card status s-${st.level}">
      <div class="st-head"><span class="st-icon" aria-hidden="true">${st.icon}</span><div><h2>${esc(st.title)}</h2><p>${esc(st.text)}</p></div></div>
      <div class="meter" role="img" aria-label="Tagesbelastung ${pts} von ${cap} Punkten">
        <div class="track"><div class="fill" style="width:${Math.min(100, pts / cap * 100)}%"></div>
          <i class="mark" style="left:${Math.min(100, dailyTarget() / cap * 100)}%" title="Tagesziel"></i></div>
        <div class="legend"><span>${pts} Punkte heute</span><span>Ziel ${dailyTarget()} · Grenze ${cap}</span></div>
      </div>
      ${st.suggest ? `<p class="small"><b>Vorschlag:</b> ${st.suggest.map((s) => `${s.icon} ${s.min} Min. ${esc(s.name)}`).join(' oder ')}</p>` : ''}
      ${st.notes.map((n) => `<p class="note">⚠️ ${esc(n)}</p>`).join('')}
    </section>

    <section class="card">
      <div class="row-head"><h2>Aktivitäten</h2><button class="btn btn-primary btn-sm" data-action="add">＋ Hinzufügen</button></div>
      ${d.items.length ? d.items.map(itemRow).join('') : `<p class="muted small">${isToday ? 'Noch nichts eingetragen. Was hast du heute gemacht?' : 'Für diesen Tag ist nichts eingetragen.'}</p>`}
    </section>

    <section class="card">
      <h2>Diese Woche <span class="muted small">(${G.custom ? 'eigene Ziele' : 'WHO-Empfehlung'})</span></h2>
      ${goalRow('🏃', youth() && !G.custom ? 'Bewegung (moderat/intensiv)' : 'Ausdauer: moderate Minuten', ws.modEq, G.minutes, G.max > G.minutes ? G.max : null, 'Min.', G.custom ? `Dein Ziel: ${G.minutes}${G.max > G.minutes ? `–${G.max}` : ''} Min.; intensive Minuten zählen doppelt` : youth() ? 'Ziel: im Schnitt 60 Min. pro Tag' : 'Ziel 150–300 Min.; intensive Minuten zählen doppelt')}
      ${G.strength ? goalRow('🏋️', 'Muskelkräftigung', ws.strength, G.strength, null, 'Tage', `Ziel: an ${G.strength} ${G.strength === 1 ? 'Tag' : 'Tagen'}`) : ''}
      ${G.balance ? goalRow('⚖️', 'Gleichgewicht & Koordination', ws.balance, G.balance, null, 'Tage', G.custom ? `Ziel: an ${G.balance} ${G.balance === 1 ? 'Tag' : 'Tagen'}` : 'Ziel ab 65: an 3 Tagen, beugt Stürzen vor') : ''}
    </section>
    ${chart()}`;
}
function goalRow(icon, label, val, goal, max, unit, hint) {
  const pct = Math.min(100, val / (max || goal) * 100);
  const done = val >= goal;
  return `<div class="goal"><div class="g-top"><span>${icon} ${esc(label)}</span><b>${Math.round(val)} / ${max ? `${goal}–${max}` : goal} ${unit} ${done ? '✓' : ''}</b></div>
    <div class="track"><div class="fill ${done ? 'ok' : ''}" style="width:${pct}%"></div>${max ? `<i class="mark" style="left:${goal / max * 100}%"></i>` : ''}</div>
    <small class="muted">${esc(hint)}</small></div>`;
}

/* Balkendiagramm: Belastung der letzten 14 Tage */
function chart() {
  const keys = Array.from({ length: 14 }, (_, i) => addDays(viewDay, i - 13));
  const vals = keys.map(dayPoints);
  const cap = dailyCap(), target = dailyTarget();
  const max = Math.max(cap * 1.15, ...vals, 10);
  const W = 340, H = 150, L = 6, R = 6, T = 10, B = 22, iw = W - L - R, ih = H - T - B;
  const bw = iw / keys.length;
  const y = (v) => T + ih - v / max * ih;
  const bars = keys.map((k, i) => {
    const v = vals[i];
    const h = Math.max(v ? 3 : 0, v / max * ih);
    const x = L + i * bw + 1;
    const col = v >= cap ? 'var(--z4)' : v >= target ? 'var(--bar-ok)' : 'var(--bar)';
    return `<g class="bar" data-tip="${esc(`${parse(k).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}: ${v} Punkte`)}">
      <rect x="${x}" y="${T}" width="${bw - 2}" height="${ih}" fill="transparent"/>
      ${h ? `<path d="M${x},${T + ih} V${T + ih - h + 4} q0,-4 4,-4 H${x + bw - 6} q4,0 4,4 V${T + ih} Z" fill="${col}" ${k === viewDay ? 'stroke="var(--text)" stroke-width="1.5"' : ''}/>` : ''}
      ${i % 2 === 1 || i === 13 ? `<text x="${x + bw / 2 - 1}" y="${H - 6}" text-anchor="middle">${parse(k).getDate()}.</text>` : ''}
    </g>`;
  }).join('');
  return `<section class="card"><h2>Belastung der letzten 14 Tage</h2>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tagesbelastung der letzten 14 Tage">
      <line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" class="axis"/>
      ${bars}
      <line x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}" class="ref"/>
      <text x="${L + 2}" y="${y(target) - 3}" class="ref-t">Tagesziel</text>
      <line x1="${L}" x2="${W - R}" y1="${y(cap)}" y2="${y(cap)}" class="ref cap"/>
      <text x="${L + 2}" y="${y(cap) - 3}" class="ref-t">Tagesgrenze</text>
    </svg>
    <p class="muted small">Punkte = Minuten × Intensität (leicht 1, moderat 2, intensiv 3, sehr intensiv 4).</p></section>`;
}

function viewSettings() {
  const p = state.profile, b = bmi(), a = age();
  const bmiCat = !b ? '' : b < 18.5 ? 'Untergewicht' : b < 25 ? 'Normalgewicht' : b < 30 ? 'Übergewicht' : 'Adipositas';
  return `<h1>Einstellungen</h1>
    <section class="card">
      <h2>Über dich</h2>
      <label class="field">Geburtsdatum<input type="date" id="pBirth" value="${esc(p.birth)}" max="${today()}"></label>
      ${a !== null ? `<p class="small muted">Alter: ${a} Jahre${a < 18 ? ' · Es gelten die Empfehlungen für Kinder und Jugendliche.' : a >= 65 ? ' · Empfehlungen für Ältere (mit Gleichgewichtstraining).' : ''}</p>` : ''}
      <p class="label">Wie sportlich bist du?</p>
      <div class="seg">${Object.entries(FIT).map(([k, f]) => `<button data-fit="${k}" aria-pressed="${p.fit === k}">${f.label}</button>`).join('')}</div>
      <p class="small muted">${p.fit === 'sportlich' ? 'Du trainierst regelmäßig mehrmals pro Woche.' : p.fit === 'unsportlich' ? 'Du bewegst dich wenig und machst kaum Sport.' : 'Du bewegst dich ab und zu, aber nicht regelmäßig intensiv.'}</p>
      <p class="label">Größe und Gewicht <span class="req">Pflicht</span></p>
      <div class="grid2"><label class="field">Größe (cm)<input id="pHeight" inputmode="decimal" value="${esc(p.height)}" placeholder="z. B. 172" required aria-invalid="${!validHeight() && p.height !== ''}"></label>
        <label class="field">Gewicht (kg)<input id="pWeight" inputmode="decimal" value="${esc(p.weight)}" placeholder="z. B. 68" required aria-invalid="${!validWeight() && p.weight !== ''}"></label></div>
      ${b ? `<div class="bmi"><div><span class="muted small">Dein BMI (automatisch berechnet)</span><b>${fmt1(b)}</b><span class="small">${bmiCat}</span></div>
          <div class="bmi-scale" aria-hidden="true"><i style="left:${Math.min(100, Math.max(0, (b - 15) / 25 * 100))}%"></i></div>
          <p class="small muted" style="margin:6px 0 0">${b >= 25 || b < 18.5 ? 'Fließt in die Berechnung ein: Belastungen werden etwas vorsichtiger eingestuft.' : 'Im Normalbereich, keine Anpassung nötig.'}</p></div>`
        : `<p class="small muted">${p.height || p.weight ? 'Bitte gültige Werte eintragen (Größe 100–230 cm, Gewicht 25–300 kg).' : 'Aus Größe und Gewicht wird dein BMI automatisch berechnet.'}</p>`}
      ${profileComplete() ? `<p class="small muted">Geschätzte Leistungsgrenze: ${fmt1(metMax())} MET · Tagesgrenze: ${dailyCap()} Punkte</p>` : ''}
    </section>
    ${goalSettings()}

    <section class="card">
      <h2>Wöchentliche Sportaktivitäten</h2>
      <p class="small muted">Trag ein, was regelmäßig an bestimmten Tagen stattfindet. Die Termine erscheinen am jeweiligen Tag automatisch und du hakst sie ab.</p>
      ${WD.map((name, i) => `<div class="wd"><div class="wd-head"><b>${name}</b><button class="btn btn-sm btn-soft" data-addplan="${i}">＋</button></div>
        ${state.plan[i].map((pl, j) => { const ac = ACT[pl.type]; const r = rate({ ...pl, feel: pl.feel || 2 });
          return `<div class="pl"><span>${ac.icon} ${esc(ac.name)} · ${pl.min} Min.</span><span class="zone" style="--zc:${r.zone.color}">${r.zone.label}</span><button class="x" data-delplan="${i}:${j}" aria-label="Entfernen">✕</button></div>`; }).join('') || '<p class="muted small" style="margin:0">–</p>'}</div>`).join('')}
      ${planSummary()}
    </section>
    <section class="card">
      <h2>Daten</h2>
      <button class="btn btn-danger btn-block" data-action="reset">Alle Einträge löschen</button>
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}
function goalSettings() {
  const W = whoGoals(), g = state.goals, custom = g.mode === 'custom';
  const num = (id, label, val, min, max, step, unit) => `<label class="field">${label}<span class="numrow"><input type="number" id="${id}" value="${val}" min="${min}" max="${max}" step="${step}" inputmode="numeric"><span class="muted small">${unit}</span></span></label>`;
  const below = custom && (g.minutes < W.minutes || g.strength < W.strength);
  return `<section class="card">
      <h2>Wochenziele</h2>
      <div class="seg"><button data-goalmode="who" aria-pressed="${!custom}">WHO-Empfehlung</button><button data-goalmode="custom" aria-pressed="${custom}">Eigene Ziele</button></div>
      ${custom ? `
        <div class="grid2">
          ${num('gMin', 'Ausdauer pro Woche', g.minutes, 10, 1500, 10, 'Min.')}
          ${num('gMax', 'Obergrenze (opt.)', g.max || '', 0, 2000, 10, 'Min.')}
          ${num('gStr', 'Kräftigung', g.strength, 0, 7, 1, 'Tage')}
          ${num('gBal', 'Gleichgewicht', g.balance, 0, 7, 1, 'Tage')}
        </div>
        <p class="small muted">Moderate Minuten zählen einfach, intensive doppelt. Dein Tagesziel ergibt sich aus dem Wochenziel: ${dailyTarget()} Punkte (≈ ${Math.round(g.minutes / 7)} moderate Minuten pro Tag). 0 Tage blendet ein Ziel aus.</p>
        ${below ? `<p class="note">Zum Vergleich empfiehlt die WHO für dein Alter mindestens ${W.minutes} Minuten Ausdauer${W.strength ? ` und Kräftigung an ${W.strength} Tagen` : ''} pro Woche.</p>` : ''}`
      : `<p class="small">Für dein Alter: <b>${W.minutes === W.max ? `${W.minutes}` : `${W.minutes}–${W.max}`} Minuten</b> moderate Bewegung pro Woche, Kräftigung an <b>${W.strength} Tagen</b>${W.balance ? `, Gleichgewicht an <b>${W.balance} Tagen</b>` : ''}.</p>
        <p class="small muted">Wechsle zu „Eigene Ziele“, wenn du andere Werte möchtest, zum Beispiel nach Absprache mit deiner Ärztin oder für ein Trainingsziel.</p>`}
    </section>`;
}
function planSummary() {
  let modEq = 0, strength = 0, pts = 0, maxDay = 0;
  state.plan.forEach((list) => {
    const dp = list.reduce((a, p) => a + rate({ ...p, feel: p.feel || 2 }).points, 0);
    pts += dp; maxDay = Math.max(maxDay, dp);
    modEq += list.reduce((a, p) => a + rate({ ...p, feel: p.feel || 2 }).modEq, 0);
    if (list.some((p) => ACT[p.type].s)) strength++;
  });
  if (!pts) return '';
  const G = goals();
  const msgs = [];
  msgs.push(modEq >= G.minutes ? `Dein Plan erfüllt das Ausdauer-Ziel (${modEq} von ${G.minutes} Min.).` : `Dein Plan bringt ${modEq} von ${G.minutes} Minuten deines Ziels. Ergänze noch Alltagsbewegung oder eine weitere Einheit.`);
  if (G.strength) msgs.push(strength >= G.strength ? `Kräftigung an ${strength} Tagen – sehr gut.` : `Tipp: Plane an ${G.strength} Tagen Kräftigung ein (z. B. Gymnastik, Krafttraining).`);
  if (maxDay > dailyCap()) msgs.push('Achtung: An mindestens einem Tag liegt dein Plan über deiner persönlichen Tagesgrenze.');
  const restDays = state.plan.filter((l) => !l.length).length;
  if (restDays === 0) msgs.push('Gönn dir mindestens einen trainingsfreien Tag pro Woche.');
  return `<div class="note">${msgs.map(esc).join('<br>')}</div>`;
}

function viewInfo() {
  return `<h1>So rechnet die App</h1>
    <section class="card"><h2>1. Wie anstrengend ist eine Aktivität?</h2>
      <p class="small">Jede Aktivität hat einen MET-Wert: das Vielfache des Energieverbrauchs in Ruhe (Quelle: Compendium of Physical Activities). Zügiges Gehen hat etwa 4,3 MET, lockeres Joggen 7.</p></section>
    <section class="card"><h2>2. Wie anstrengend ist sie für dich?</h2>
      <p class="small">Die App schätzt deine maximale Leistungsfähigkeit. Sie sinkt mit dem Alter um etwa 1 MET pro Jahrzehnt und hängt stark vom Training ab (sportlich +20 %, unsportlich −20 %). Bei Über- oder Untergewicht wird sie etwas niedriger angesetzt. Das Verhältnis ergibt die Zone:</p>
      <ul class="small"><li><b>leicht</b>: unter 40 % deiner Leistungsgrenze</li><li><b>moderat</b>: 40–59 %</li><li><b>intensiv</b>: 60–84 %</li><li><b>sehr intensiv</b>: ab 85 %</li></ul></section>
    <section class="card"><h2>3. Genug, passend oder zu viel?</h2><ul class="small">
      <li><b>Wochenziel</b> – wahlweise eigene Ziele (Einstellungen) oder nach WHO: 150–300 Minuten moderate Bewegung (intensive Minuten zählen doppelt), Kräftigung an 2 Tagen, ab 65 zusätzlich Gleichgewichtstraining an 3 Tagen. Kinder und Jugendliche: im Schnitt 60 Minuten täglich.</li>
      <li><b>Tagesbelastung</b> in Punkten: Minuten × Zone (1–4). Deine persönliche Tagesgrenze hängt von Fitness, Alter und BMI ab.</li>
      <li><b>Erholung</b>: nach zwei harten Tagen oder einem Tag nahe der Grenze empfiehlt die App lockere Bewegung.</li>
      <li><b>Steigerung</b>: Ist deine Belastung der letzten 7 Tage mehr als 1,5-mal so hoch wie im Schnitt der 4 Wochen davor, warnt die App. Plötzliche Steigerungen erhöhen das Verletzungsrisiko.</li></ul></section>
    <section class="card"><h2>⚠️ Wichtig</h2>
      <p class="small">Die App gibt grobe Orientierung und ersetzt keine ärztliche Untersuchung oder Trainingsberatung. Wer lange keinen Sport gemacht hat, Vorerkrankungen hat (z. B. Herz, Blutdruck, Diabetes), schwanger ist oder Medikamente nimmt, sollte vor intensivem Training ärztlich abklären lassen, was passt.</p>
      <p class="small"><b>Sofort aufhören</b> bei Brustschmerz oder Druck auf der Brust, starker Atemnot, Schwindel, Herzstolpern oder Übelkeit, und bei anhaltenden Beschwerden ärztliche Hilfe holen (Notruf 112).</p></section>`;
}

/* ---------------- Dialog: Aktivität hinzufügen ---------------- */
function addDialog(onSave, { title = 'Aktivität hinzufügen', withFeel = true } = {}) {
  const dlg = $('dlg');
  const st = { type: null, min: 30, feel: 2, q: '' };
  const groups = [...new Set(activities.map((a) => a.group))];
  const render = () => {
    const list = activities.filter((a) => !st.q || a.name.toLowerCase().includes(st.q.toLowerCase()));
    const preview = st.type ? (() => { const it = { type: st.type, min: st.min, feel: st.feel }; const r = rate(it), v = verdict(it);
      return `<div class="preview"><span class="zone" style="--zc:${r.zone.color}">${r.zone.label}</span> <b>${Math.round(r.rel * 100)} %</b> deiner Leistungsgrenze · ${r.points} Punkte<p class="v ${v.tone}">${esc(v.text)}</p></div>`; })() : '';
    dlg.innerHTML = `<div class="dlg-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
      ${st.type ? `<div class="chosen"><span>${ACT[st.type].icon} <b>${esc(ACT[st.type].name)}</b></span><button class="btn btn-sm btn-soft" data-change>Ändern</button></div>
        <p class="label">Dauer</p>
        <div class="chips">${[10, 15, 20, 30, 45, 60, 75, 90, 120].map((m) => `<button data-min="${m}" aria-pressed="${st.min === m}">${m} Min.</button>`).join('')}</div>
        ${withFeel ? `<p class="label">Wie anstrengend war es?</p>
        <div class="seg">${FEEL.map((f) => `<button data-feel="${f.v}" aria-pressed="${st.feel === f.v}">${f.label}</button>`).join('')}</div>
        <p class="small muted">${esc(FEEL.find((f) => f.v === st.feel).hint)}</p>` : ''}
        ${preview}
        <button class="btn btn-primary btn-block" data-save>Speichern</button>`
      : `<input class="search" id="actSearch" placeholder="Suchen …" value="${esc(st.q)}" autocomplete="off">
        <div class="actlist">${groups.map((g) => { const l = list.filter((a) => a.group === g); return l.length ? `<p class="label">${g}</p><div class="actgrid">${l.map((a) => `<button data-type="${a.id}"><span>${a.icon}</span>${esc(a.name)}</button>`).join('')}</div>` : ''; }).join('')}</div>`}`;
    const s = $('actSearch');
    if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  };
  render();
  dlg.oninput = (e) => { if (e.target.id === 'actSearch') { st.q = e.target.value; render(); } };
  dlg.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) { if (e.target === dlg) dlg.close(); return; }
    if (b.dataset.close !== undefined) dlg.close();
    else if (b.dataset.type) { st.type = b.dataset.type; render(); }
    else if (b.dataset.change !== undefined) { st.type = null; render(); }
    else if (b.dataset.min) { st.min = +b.dataset.min; render(); }
    else if (b.dataset.feel) { st.feel = +b.dataset.feel; render(); }
    else if (b.dataset.save !== undefined) { onSave({ type: st.type, min: st.min, feel: st.feel }); dlg.close(); }
  };
  dlg.showModal();
}

/* ---------------- Router & Interaktion ---------------- */
function route() {
  const page = location.hash.replace(/^#\/?/, '').split('/')[0];
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === page));
  view.innerHTML = page === 'einstellungen' ? viewSettings() : page === 'info' ? viewInfo() : viewHome();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

view.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = state.days[viewDay] || (state.days[viewDay] = { items: [] });
  if (b.dataset.day) { const n = addDays(viewDay, +b.dataset.day); if (n <= today()) { viewDay = n; route(); } }
  else if (b.dataset.action === 'add') addDialog((it) => {
    d.items.push({ id: uid(), ...it });
    save(); route();
    const v = verdict(it);
    toast(v.tone === 'alert' ? 'Gespeichert – achte auf den Hinweis' : 'Gespeichert');
  });
  else if (b.dataset.done) { const it = d.items.find((i) => i.id === b.dataset.done); it.done = true; save(); route(); }
  else if (b.dataset.del) { d.items = d.items.filter((i) => i.id !== b.dataset.del); save(); route(); }
  else if (b.dataset.fit) { state.profile.fit = b.dataset.fit; save(); route(); }
  else if (b.dataset.goalmode) {
    if (b.dataset.goalmode === 'custom' && state.goals.mode !== 'custom' && !state.goals.edited) Object.assign(state.goals, whoGoals()); // mit WHO-Werten vorbelegen
    state.goals.mode = b.dataset.goalmode; save(); route();
  }
  else if (b.dataset.addplan !== undefined) {
    const i = +b.dataset.addplan;
    addDialog((it) => { state.plan[i].push({ type: it.type, min: it.min, feel: 2 }); syncToday(); save(); route(); }, { title: `Regelmäßig am ${WD[i]}`, withFeel: false });
  } else if (b.dataset.delplan) {
    const [i, j] = b.dataset.delplan.split(':').map(Number);
    state.plan[i].splice(j, 1); syncToday(); save(); route();
  } else if (b.dataset.action === 'reset') {
    if (!confirm('Alle Tageseinträge löschen? Profil und Wochenplan bleiben erhalten.')) return;
    state.days = {}; save(); route();
  }
});
/* Wochenplan geändert: heutige, noch offene Plan-Einträge neu übernehmen */
function syncToday() {
  const d = state.days[today()];
  if (!d) return;
  d.items = d.items.filter((i) => !i.planned || i.done);
  d.planned = false;
}
view.addEventListener('change', (e) => {
  const gmap = { gMin: 'minutes', gMax: 'max', gStr: 'strength', gBal: 'balance' };
  if (gmap[e.target.id]) {
    const lim = { minutes: [10, 1500], max: [0, 2000], strength: [0, 7], balance: [0, 7] }[gmap[e.target.id]];
    const v = Math.round(num(e.target.value) || 0);
    state.goals[gmap[e.target.id]] = Math.min(lim[1], Math.max(lim[0], v));
    state.goals.edited = true;
    save(); route(); toast('Ziel gespeichert');
    return;
  }
  const map = { pBirth: 'birth', pHeight: 'height', pWeight: 'weight' };
  const k = map[e.target.id];
  if (!k) return;
  state.profile[k] = e.target.value.trim();
  save(); route();
});

let toastTimer;
function toast(text, ms = 2400) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}
/* Tooltip für das Diagramm */
view.addEventListener('pointerover', (e) => {
  const g = e.target.closest('.bar');
  const tip = $('tip');
  if (!g) { tip.hidden = true; return; }
  const r = g.getBoundingClientRect();
  tip.textContent = g.dataset.tip; tip.hidden = false;
  tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
  tip.style.top = (r.top - tip.offsetHeight - 6) + 'px';
});
view.addEventListener('pointerleave', () => { $('tip').hidden = true; });

let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && today() !== lastDay) { lastDay = today(); viewDay = today(); route(); }
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
route();
