'use strict';

/* =========================================================
   Fußfit – tägliche und wöchentliche Belastung der Füße
   Belastung in Fußpunkten (FP): Minuten × Belastung pro Minute (Aktivität)
     × Schuhwerk × Untergrund × Körpergewicht; Schritte: 105 Schritte ≈ 1 Minute Gehen.
   Persönliche Tagesgrenze: 750 FP × Sportlichkeit × Alter × Fußprobleme × aktuelle Schmerzen.
   Wochengrenze: 5 × Tagesgrenze (Füße brauchen Ruhetage).
   Vorausschauend: geplante Aktivitäten aus Wochenplan, eigenen Terminen,
   Studi-Kalender, Kalender-Abos und .ics-Import.
   Alle Daten bleiben auf dem Gerät. Keine medizinische Diagnose.
   ========================================================= */

const { activities, shoes: SHOES, surfaces: SURFACES, problems: PROBLEMS, tips: TIPS, exercises: EXERCISES, shoeAdvice: SHOE_ADVICE, problemShoes: PROBLEM_SHOES } = self.FUSS;
const ACT = Object.fromEntries(activities.map((a) => [a.id, a]));
const SHOE = Object.fromEntries(SHOES.map((s) => [s.id, s]));
const SURF = Object.fromEntries(SURFACES.map((s) => [s.id, s]));
const EXE = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const wd = (s) => (parse(s).getDay() + 6) % 7; // 0 = Montag
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fmt1 = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const num = (v) => parseFloat(String(v ?? '').replace(',', '.'));
const toMin = (t) => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.round(m % 60))}`;
const fmtDur = (min) => min >= 60 ? `${Math.floor(min / 60)} Std.${min % 60 ? ` ${Math.round(min % 60)} Min.` : ''}` : `${Math.round(min)} Min.`;
const WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const dayLabel = (d) => d === today() ? 'Heute' : d === addDays(today(), -1) ? 'Gestern' : d === addDays(today(), 1) ? 'Morgen' : parse(d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const STEPS_PER_MIN = 105;

/* ---------------- Speicher ---------------- */
const KEY = 'fussfit.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.profile = { birth: '', height: '', weight: '', fit: 'normal', problems: [], ...(state.profile || {}) };
state.settings = { interval: 45, pauseMin: 3, proxy: '', studikal: true, limitMode: 'auto', customDay: 0, customWeek: 0, painReduce: true, ...(state.settings || {}) };
state.plan = state.plan || [[], [], [], [], [], [], []];
state.days = state.days || {};
state.future = state.future || [];
state.subs = state.subs || [];
state.shoes = state.shoes || [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Speicher voll'); } }

/* ---------------- Profil ---------------- */
function age() {
  const b = state.profile.birth;
  if (!b) return null;
  const d = parse(b), n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}
const validH = () => { const h = num(state.profile.height); return h >= 100 && h <= 230; };
const validW = () => { const w = num(state.profile.weight); return w >= 25 && w <= 300; };
const bmi = () => (validH() && validW() ? num(state.profile.weight) / ((num(state.profile.height) / 100) ** 2) : null);
const profileOk = () => validH() && validW() && !!state.profile.birth;
const weightF = () => { const b = bmi(); return !b ? 1 : b >= 35 ? 1.3 : b >= 30 ? 1.2 : b >= 25 ? 1.1 : 1; };
const FIT = { sportlich: { f: 1.25, label: 'Sportlich' }, normal: { f: 1, label: 'Normal' }, unsportlich: { f: 0.8, label: 'Unsportlich' } };
const ageF = () => { const a = age() ?? 35; return a < 40 ? 1 : a < 60 ? 0.92 : a < 75 ? 0.82 : 0.7; };
const problemF = () => Math.max(0.6, state.profile.problems.reduce((f, id) => f * ((PROBLEMS.find((p) => p.id === id) || {}).f || 1), 1));
const hasProblem = (id) => state.profile.problems.includes(id);

/* Schmerz der letzten 3 Tage senkt die Grenze (pro Schmerzpunkt −5 %) */
function recentPain(date) {
  let p = 0;
  for (let i = 0; i < 3; i++) { const c = (state.days[addDays(date, -i)] || {}).check; if (c && c.pain > p) p = c.pain; }
  return p;
}
const painF = (date) => Math.max(0.5, 1 - 0.05 * recentPain(date));
/* Belastungsgrenze: automatisch berechnet oder selbst festgelegt */
const autoCap = (date = today()) => Math.round(750 * FIT[state.profile.fit].f * ageF() * problemF() * painF(date));
const customMode = () => state.settings.limitMode === 'custom' && state.settings.customDay > 0;
const painAdj = (date) => (state.settings.painReduce ? painF(date) : 1);
const capFor = (date = today()) => customMode() ? Math.round(state.settings.customDay * painAdj(date)) : autoCap(date);
const weekCapFor = (date = today()) => customMode() && state.settings.customWeek > 0 ? Math.round(state.settings.customWeek * painAdj(date)) : capFor(date) * 5;
/* berechnete Werte ohne Schmerz-Absenkung, zum Vergleich */
const autoBase = () => Math.round(750 * FIT[state.profile.fit].f * ageF() * problemF());

/* ---------------- Belastung ---------------- */
function itemPoints(it) {
  const a = ACT[it.type] || { rate: 1.2 };
  const shoe = (SHOE[it.shoe] || SHOE.alltag).f, surf = (SURF[it.surface] || SURF.gemischt).f;
  return Math.round(it.min * a.rate * shoe * surf * weightF());
}
const stepsPoints = (steps) => Math.round((steps || 0) / STEPS_PER_MIN * 1.25 * weightF());
const day = (d) => state.days[d] || { items: [] };
const counted = (d) => day(d).items.filter((i) => !i.planned || i.done);
const dayPoints = (d) => counted(d).reduce((a, i) => a + itemPoints(i), 0) + stepsPoints(day(d).steps);
const impactMin = (d) => counted(d).filter((i) => ACT[i.type] && ACT[i.type].impact).reduce((a, i) => a + i.min, 0);
const weekPoints = (d) => Array.from({ length: 7 }, (_, i) => dayPoints(addDays(d, -i))).reduce((a, b) => a + b, 0); // letzte 7 Tage
function loadRatio(d) {
  const acute = weekPoints(d) / 7;
  const chronic = Array.from({ length: 28 }, (_, i) => dayPoints(addDays(d, -7 - i))).reduce((a, b) => a + b, 0) / 28;
  const days = Array.from({ length: 35 }, (_, i) => addDays(d, -i)).filter((k) => counted(k).length || day(k).steps).length;
  return days >= 10 && chronic > 20 ? acute / chronic : null;
}

/* Wochenplan für heute übernehmen (einmal pro Tag) */
function ensurePlanned(d) {
  const x = state.days[d] || (state.days[d] = { items: [] });
  if (x.planned) return;
  state.plan[wd(d)].forEach((p) => x.items.push({ id: uid(), type: p.type, min: p.min, shoe: p.shoe, surface: p.surface, start: p.start || '', planned: true, done: false }));
  state.future.filter((f) => f.date === d).forEach((f) => x.items.push({ id: uid(), type: f.type, min: f.min, shoe: f.shoe, surface: f.surface, start: f.time || '', title: f.title || '', planned: true, done: false }));
  x.planned = true;
  save();
}

/* ---------------- Geplante Aktivitäten (Vorschau) ---------------- */
function sportFromText(t) {
  const s = (t || '').toLowerCase();
  if (/beach/.test(s)) return 'beachvolleyball';
  if (/volley/.test(s)) return 'volleyball';
  if (/fu(ß|ss)ball|futsal|kick/.test(s)) return 'fussball';
  if (/handball/.test(s)) return 'handball';
  if (/basketball/.test(s)) return 'basketball';
  if (/hockey/.test(s)) return 'hockey';
  if (/rugby|spiel|turnier/.test(s)) return 'ballsport';
  if (/ski|snowboard/.test(s)) return 'ski';
  if (/kletter|boulder/.test(s)) return 'klettern';
  if (/aerobic|step|zumba/.test(s)) return 'aerobic';
  if (/tennis|badminton|squash|tischtennis|padel/.test(s)) return 'rueckschlag';
  if (/lauf|jogg|marathon|cross/.test(s)) return 'joggen';
  if (/wander|hike/.test(s)) return 'wandern';
  if (/schwimm|aqua/.test(s)) return 'schwimmen';
  if (/rad|bike|spinning|cycling/.test(s)) return 'rad';
  if (/tanz|zumba/.test(s)) return 'tanzen';
  if (/yoga|pilates|gymnastik/.test(s)) return 'yoga';
  if (/kraft|gym|fitness/.test(s)) return 'kraft-beine';
  return 'training';
}
/* Studi-Kalender (gleiche Store-Adresse): Training und Spiele übernehmen */
function studikalFor(d) {
  if (!state.settings.studikal) return [];
  let sk;
  try { sk = JSON.parse(localStorage.getItem('studikal.v1')); } catch { return []; }
  if (!sk) return [];
  const out = [];
  const inLecture = (date) => {
    const sems = sk.semesters || [];
    if (!sems.length) return true;
    const sem = sems.find((x) => date >= x.start && date <= x.end);
    return !!sem && !(sem.breaks || []).some((b) => date >= b.start && date <= b.end);
  };
  for (const ev of sk.events || []) {
    if (!['training', 'spiel'].includes(ev.type)) continue;
    let hit = false;
    if (!ev.repeat || ev.repeat === 'none') hit = ev.date === d;
    else {
      const diff = Math.round((parse(d) - parse(ev.date)) / 864e5);
      const step = ev.repeat === 'biweekly' ? 14 : 7;
      hit = diff >= 0 && diff % step === 0 && (!ev.until || d <= ev.until) && !(ev.skip || []).includes(d) && (!ev.semesterOnly || inLecture(d));
    }
    if (!hit) continue;
    const f = ev.f || {};
    const min = ev.allDay ? 90 : Math.max(15, toMin(ev.end) - toMin(ev.start));
    const title = ev.title || (ev.type === 'spiel' ? `Spiel${f.opponent ? ' gegen ' + f.opponent : ''}` : `Training${f.sport ? ' ' + f.sport : ''}`);
    out.push({ title, type: ev.type === 'spiel' ? 'ballsport' : sportFromText(f.sport || ev.title), min, time: ev.allDay ? '' : ev.start, src: 'Studi-Kalender' });
  }
  for (const sub of sk.subs || []) {
    if (sub.off || !['training', 'spiel'].includes(sub.type)) continue;
    for (const o of sub.occ || []) {
      if (iso(new Date(o.s)) !== d) continue;
      out.push({ title: o.title, type: sub.type === 'spiel' ? 'ballsport' : sportFromText(o.title), min: o.allDay ? 90 : Math.max(15, Math.round((o.e - o.s) / 6e4)), time: o.allDay ? '' : fromMin(new Date(o.s).getHours() * 60 + new Date(o.s).getMinutes()), src: 'Studi-Kalender' });
    }
  }
  return out;
}
function plannedFor(d) {
  const out = [];
  if (d > today()) {
    state.plan[wd(d)].forEach((p) => out.push({ title: ACT[p.type].name, type: p.type, min: p.min, shoe: p.shoe, surface: p.surface, time: p.start || '', src: 'Wochenplan' }));
    state.future.filter((f) => f.date === d).forEach((f) => out.push({ title: f.title || ACT[f.type].name, type: f.type, min: f.min, shoe: f.shoe, surface: f.surface, time: f.time || '', src: 'geplant' }));
  }
  out.push(...studikalFor(d));
  for (const sub of state.subs) {
    if (sub.off) continue;
    for (const o of sub.occ || []) {
      if (iso(new Date(o.s)) !== d) continue;
      out.push({ title: o.title, type: sub.activity === 'auto' ? sportFromText(o.title) : sub.activity, min: o.allDay ? 90 : Math.max(15, Math.round((o.e - o.s) / 6e4)), time: o.allDay ? '' : fromMin(new Date(o.s).getHours() * 60 + new Date(o.s).getMinutes()), src: sub.name });
    }
  }
  return out;
}
const plannedPoints = (d) => plannedFor(d).reduce((a, p) => a + itemPoints({ shoe: (ACT[p.type] && ACT[p.type].def && ACT[p.type].def.shoe) || 'sport', surface: (ACT[p.type] && ACT[p.type].def && ACT[p.type].def.surface) || 'gemischt', ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) }), 0);
const plannedImpact = (d) => plannedFor(d).filter((p) => ACT[p.type] && ACT[p.type].impact).reduce((a, p) => a + p.min, 0);
const intenseDay = (d, pts, imp) => imp >= 45 || pts >= capFor(d) * 0.6;

/* ---------------- Status & Empfehlungen ---------------- */
function status(d) {
  const pts = dayPoints(d), cap = capFor(d), wk = weekPoints(d), wcap = weekCapFor(d);
  const check = day(d).check || {};
  const ratio = loadRatio(d);
  const notes = [], tips = [];
  let level = pts >= cap ? 4 : pts >= cap * 0.8 ? 3 : pts >= cap * 0.6 ? 2 : 1;
  if (wk >= wcap) { level = Math.max(level, 3); notes.push(`In den letzten 7 Tagen hast du ${wk} von ${wcap} Wochenpunkten gesammelt. Deine Füße brauchen jetzt Erholung.`); }
  if (ratio && ratio > 1.5) { level = Math.max(level, 2); notes.push(`Deine Belastung ist diese Woche ${fmt1(ratio)}-mal so hoch wie im Schnitt der Wochen davor. Steigere dich lieber langsam.`); }
  if (check.pain >= 6) { level = 4; notes.push(`Du hast heute starke Schmerzen angegeben (${check.pain}/10). Belaste die Füße so wenig wie möglich.`); }
  else if (check.pain >= 3) { level = Math.max(level, 3); notes.push(`Leichte bis mittlere Schmerzen (${check.pain}/10): Deine Grenze ist für die nächsten Tage gesenkt.`); }
  if (check.numb) notes.push(hasProblem('diabetes') ? 'Taubheit oder Kribbeln bei Diabetes bitte zeitnah ärztlich abklären lassen.' : 'Bei anhaltender Taubheit oder Kribbeln lass die Ursache ärztlich abklären.');
  if (check.blisters && hasProblem('diabetes')) notes.push('Blasen oder Druckstellen bei Diabetes: Wunde sauber abdecken, nicht weiter belasten und zeitnah ärztlich anschauen lassen.');
  const L = [null,
    { key: 'gruen', icon: '🟢', title: 'Alles im grünen Bereich', text: `Deine Füße haben heute ${pts} von ${cap} Punkten. Du kannst dich weiter bewegen.` },
    { key: 'gelb', icon: '🟡', title: 'Bald eine Pause einplanen', text: `Schon ${Math.round(pts / cap * 100)} % deiner Tagesgrenze. Gönn deinen Füßen in der nächsten Stunde eine Pause.` },
    { key: 'orange', icon: '🟠', title: 'Heute schonen', text: 'Deine Füße sind heute stark belastet. Weitere Belastung möglichst vermeiden, lieber sitzen oder fußschonend bewegen.' },
    { key: 'rot', icon: '🔴', title: 'Jetzt Ruhe', text: 'Für heute ist die Grenze erreicht. Füße hochlegen, Schuhe aus und den Rest des Tages schonen.' }][level];
  if (level >= 2) tips.push(TIPS.hochlegen);
  if (level >= 2) tips.push(TIPS.uebungen);
  if (check.swelling) tips.push(TIPS.kuehlen);
  if (level >= 3) tips.push(TIPS.schonend);
  if (counted(d).some((i) => ['absatz', 'flach', 'arbeit'].includes(i.shoe)) && level >= 2) tips.push(TIPS.wechseln);
  if (level === 1 && pts < cap * 0.2 && d === today()) tips.push('Ein Spaziergang tut gut – Bewegung hält die Füße fit.');
  return { level, ...L, pts, cap, wk, wcap, notes, tips: [...new Set(tips)] };
}
/* Vorschau: was steht in den nächsten Tagen an? */
function forecast(d) {
  if (d !== today()) return null;
  const cap = capFor(d), msgs = [];
  // heute: bereits eingetragen + noch offene Termine aus dem Kalender; künftige Tage: alles Geplante
  const days = [0, 1, 2, 3].map((i) => {
    const k = addDays(d, i);
    const list = plannedFor(k);
    return i === 0
      ? { k, list, pts: dayPoints(k), imp: impactMin(k) + list.filter((p) => ACT[p.type] && ACT[p.type].impact).reduce((a, p) => a + p.min, 0) }
      : { k, list, pts: plannedPoints(k), imp: plannedImpact(k) };
  });
  const intense = days.map((x) => intenseDay(x.k, x.pts, x.imp));
  if (intense[1]) {
    const what = days[1].list.filter((p) => ACT[p.type] && (ACT[p.type].impact || p.min >= 120)).map((p) => `${p.title}${p.time ? ' um ' + p.time : ''}`).join(', ') || 'eine hohe Belastung';
    msgs.push({ icon: '📅', text: `Morgen steht ${what} an. Schone heute deine Füße: am besten unter ${Math.round(cap * 0.6)} Punkten bleiben (aktuell ${days[0].pts}).` });
  }
  if (intense[0] && intense[1]) msgs.push({ icon: '🛌', text: `Heute und morgen sind intensiv. Plane ${intense[2] ? 'spätestens nach übermorgen' : 'übermorgen'} einen Ruhetag ein.` });
  else if (intense[1] && intense[2]) msgs.push({ icon: '🛌', text: 'Morgen und übermorgen sind intensiv geplant. Danach einen Ruhetag einplanen und heute locker bleiben.' });
  const planned7 = dayPoints(d) + [1, 2, 3, 4, 5, 6].reduce((a, i) => a + plannedPoints(addDays(d, i)), 0);
  if (planned7 > weekCapFor(d)) msgs.push({ icon: '⚠️', text: `Für die nächsten 7 Tage ist mehr geplant (${planned7} FP) als deine Wochengrenze (${weekCapFor(d)} FP). Streich eine Einheit oder ersetze sie durch Radfahren oder Schwimmen.` });
  return { msgs, upcoming: days.slice(1).filter((x) => x.list.length) };
}

/* ---------------- Ansichten ---------------- */
let viewDay = today();
function meter(val, cap, label) {
  const pct = Math.min(100, val / cap * 100);
  const lvl = val >= cap ? 4 : val >= cap * 0.8 ? 3 : val >= cap * 0.6 ? 2 : 1;
  return `<div class="meter l${lvl}"><div class="m-top"><span>${label}</span><b>${val} / ${cap}</b></div>
    <div class="track"><div class="fill" style="width:${pct}%"></div><i class="mark" style="left:60%"></i><i class="mark" style="left:80%"></i></div></div>`;
}
function itemRow(it) {
  const a = ACT[it.type] || { name: it.type, icon: '•' };
  const pts = itemPoints(it);
  const pend = it.planned && !it.done;
  const shoe = state.shoes.find((s) => s.id === it.shoeId);
  return `<div class="item ${pend ? 'pending' : ''}">
    <span class="ic">${a.icon}</span>
    <div class="body"><b>${esc(it.title || a.name)}</b>
      <small>${it.start ? it.start + ' · ' : ''}${fmtDur(it.min)} · ${esc((SHOE[it.shoe] || SHOE.alltag).name)} · ${esc((SURF[it.surface] || SURF.gemischt).name)}${it.km ? ` · ${fmt1(it.km)} km` : ''}${shoe ? ` · 👟 ${esc(shoe.name)}` : ''}${it.steps ? ` · ${it.steps.toLocaleString('de-DE')} Schritte` : ''}${it.source === 'live' ? ' · Live-Messung' : pend ? ' · geplant' : ''}</small>
      ${pend ? `<div class="btn-row"><button class="btn btn-sm btn-primary" data-done="${it.id}">✓ Erledigt</button><button class="btn btn-sm btn-soft" data-del="${it.id}">Fällt aus</button></div>` : ''}</div>
    <span class="pts">${pts}<small>FP</small></span>
    ${pend ? '' : `<button class="x" data-del="${it.id}" aria-label="Entfernen">✕</button>`}
  </div>`;
}

function viewHome() {
  if (!profileOk()) {
    const miss = [!state.profile.birth && 'Geburtsdatum', !validH() && 'Körpergröße', !validW() && 'Gewicht'].filter(Boolean);
    return `<section class="card welcome"><div class="big">🦶</div><h1>Willkommen bei Fußfit</h1>
      <p>Fußfit zeigt dir, wie stark deine Füße belastet sind, und erinnert dich rechtzeitig an Pausen. Dafür braucht die App ein paar Angaben zu dir.</p>
      <p class="small"><b>Noch offen:</b> ${miss.join(', ')}</p>
      <a class="btn btn-primary btn-block" href="#/einstellungen">Profil ausfüllen</a></section>`;
  }
  const d = viewDay, isToday = d === today();
  if (isToday) ensurePlanned(d);
  const st = status(d), fc = forecast(d), x = day(d), check = x.check || {};
  return `<div class="daynav"><button class="icon-btn" data-day="-1" aria-label="Vorheriger Tag">‹</button><b>${esc(dayLabel(d))}</b>
      <button class="icon-btn" data-day="1" aria-label="Nächster Tag" ${isToday ? 'disabled' : ''}>›</button></div>
    <section class="card status s${st.level}">
      <div class="st-head"><span class="st-icon">${st.icon}</span><div><h2>${esc(st.title)}</h2><p>${esc(st.text)}</p></div></div>
      ${meter(st.pts, st.cap, 'Heute')}
      ${meter(st.wk, st.wcap, 'Letzte 7 Tage')}
      ${st.notes.map((n) => `<p class="note">⚠️ ${esc(n)}</p>`).join('')}
      ${st.tips.length ? `<ul class="tips">${st.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${st.level >= 2 && isToday ? '<a class="btn btn-primary btn-block" href="#/pause">⏸ Pause starten</a>' : ''}
    </section>
    ${fc && (fc.msgs.length || fc.upcoming.length) ? `<section class="card forecast"><h2>🔮 Vorausschau</h2>
      ${fc.msgs.map((m) => `<p class="fc-msg">${m.icon} ${esc(m.text)}</p>`).join('')}
      ${fc.upcoming.length ? `<ul class="up">${fc.upcoming.map((u) => `<li><b>${esc(dayLabel(u.k))}</b> ${u.list.map((p) => `${ACT[p.type].icon} ${esc(p.title)}${p.time ? ' ' + p.time : ''} <small class="muted">(${esc(p.src)})</small>`).join(', ')} <span class="muted small">≈ ${u.pts} FP</span></li>`).join('')}</ul>` : ''}
    </section>` : ''}
    <section class="card">
      <div class="row-head"><h2>Belastungen</h2><button class="btn btn-sm btn-primary" data-action="add">＋ Aktivität</button></div>
      ${x.items.length ? x.items.map(itemRow).join('') : '<p class="muted small">Noch nichts eingetragen.</p>'}
      <form class="steps" id="stepsForm"><label>🚶 Schritte im Alltag<small>zusätzlich zu den Aktivitäten oben</small></label>
        <input type="number" inputmode="numeric" id="steps" min="0" max="80000" step="100" value="${x.steps || ''}" placeholder="z. B. 7500"><span class="muted small">${x.steps ? `= ${stepsPoints(x.steps)} FP` : ''}</span></form>
    </section>
    <section class="card check">
      <h2>🩺 Fuß-Check ${check.at ? '<span class="muted small">✓ eingetragen</span>' : ''}</h2>
      ${hasProblem('diabetes') ? '<p class="small note">Bei Diabetes: Schau dir heute deine Füße genau an (auch zwischen den Zehen und die Fußsohle, ggf. mit Spiegel).</p>' : ''}
      <label class="field">Wie fühlen sich deine Füße an? <b id="painVal">${check.pain ?? 0}</b>/10
        <input type="range" id="pain" min="0" max="10" step="1" value="${check.pain ?? 0}"></label>
      <div class="pain-scale"><span>keine Schmerzen</span><span>stark</span></div>
      <div class="checks">
        <label><input type="checkbox" id="cSwell" ${check.swelling ? 'checked' : ''}> geschwollen</label>
        <label><input type="checkbox" id="cBlis" ${check.blisters ? 'checked' : ''}> Blasen / Druckstellen</label>
        <label><input type="checkbox" id="cNumb" ${check.numb ? 'checked' : ''}> Taubheit / Kribbeln</label>
      </div>
      <button class="btn btn-soft btn-block" data-action="check">Fuß-Check speichern</button>
    </section>`;
}

/* Dialog: Aktivität hinzufügen (auch für Wochenplan und geplante Termine) */
function addDialog(onSave, { title = 'Aktivität hinzufügen', date = null, withTime = false, withKm = true, preview = true } = {}) {
  const dlg = $('dlg');
  const st = { type: null, min: 30, shoe: 'alltag', surface: 'gemischt', km: '', shoeId: '', time: '', date, title: '', q: '' };
  const groups = [...new Set(activities.map((a) => a.group))];
  const render = () => {
    if (!st.type) {
      const list = activities.filter((a) => !st.q || a.name.toLowerCase().includes(st.q.toLowerCase()));
      dlg.innerHTML = `<div class="dlg-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
        <input class="search" id="aSearch" placeholder="Suchen …" value="${esc(st.q)}" autocomplete="off">
        <div class="actlist">${groups.map((g) => { const l = list.filter((a) => a.group === g); return l.length ? `<p class="label">${g}</p><div class="actgrid">${l.map((a) => `<button data-type="${a.id}"><span>${a.icon}</span>${esc(a.name)}</button>`).join('')}</div>` : ''; }).join('')}</div>`;
      const s = $('aSearch'); s.focus(); s.setSelectionRange(s.value.length, s.value.length);
      return;
    }
    const a = ACT[st.type];
    const it = { type: st.type, min: st.min, shoe: st.shoe, surface: st.surface };
    const pts = itemPoints(it);
    const target = st.date || today();
    let warn = '';
    if (preview && target <= today()) {
      const cap = capFor(target), after = dayPoints(target) + pts, wAfter = weekPoints(target) + pts;
      warn = after > cap ? `<p class="warn">🔴 Damit überschreitest du deine Tagesgrenze (${after} von ${cap} FP).</p>`
        : wAfter > weekCapFor(target) ? `<p class="warn">🟠 Damit überschreitest du deine Wochengrenze (${wAfter} von ${weekCapFor(target)} FP).</p>`
        : after > cap * 0.8 ? `<p class="warn soft">🟡 Danach bist du bei ${Math.round(after / cap * 100)} % deiner Tagesgrenze.</p>` : `<p class="ok">🟢 Passt: danach ${Math.round(after / cap * 100)} % deiner Tagesgrenze.</p>`;
    } else if (preview) {
      const cap = capFor(target), after = plannedPoints(target) + pts;
      warn = after > cap ? `<p class="warn">🔴 An diesem Tag wäre deine Tagesgrenze überschritten (${after} von ${cap} FP).</p>` : '';
    }
    const durs = st.type.startsWith('stehen') ? [60, 120, 180, 240, 360, 480, 600] : [10, 15, 20, 30, 45, 60, 90, 120, 180];
    const runShoes = state.shoes.filter((s) => !s.retired);
    dlg.innerHTML = `<div class="dlg-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
      <div class="chosen"><span>${a.icon} <b>${esc(a.name)}</b></span><button class="btn btn-sm btn-soft" data-change>Ändern</button></div>
      ${date !== null ? `<div class="grid2"><label class="field">Datum<input type="date" id="aDate" value="${esc(st.date || '')}" min="${addDays(today(), 1)}"></label><label class="field">Uhrzeit (optional)<input type="time" id="aTime" value="${esc(st.time)}"></label></div>
        <label class="field">Bezeichnung (optional)<input id="aTitle" value="${esc(st.title)}" placeholder="z. B. Spiel gegen …"></label>` : withTime ? `<label class="field">Beginn (optional, für Pausen-Erinnerungen)<input type="time" id="aTime" value="${esc(st.time)}"></label>` : ''}
      <p class="label">Dauer</p>
      <div class="chips">${durs.map((m) => `<button data-min="${m}" aria-pressed="${st.min === m}">${fmtDur(m)}</button>`).join('')}</div>
      <div class="grid2" style="margin-top:10px">
        <label class="field">Schuhe<select id="aShoe">${SHOES.map((s) => `<option value="${s.id}" ${st.shoe === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <label class="field">Untergrund<select id="aSurf">${SURFACES.map((s) => `<option value="${s.id}" ${st.surface === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      </div>
      ${withKm && a.km ? `<div class="grid2"><label class="field">Strecke in km (optional)<input id="aKm" inputmode="decimal" value="${esc(st.km)}" placeholder="≈ ${fmt1(a.kmh * st.min / 60)}"></label>
        ${runShoes.length ? `<label class="field">Schuhpaar<select id="aShoeId"><option value="">–</option>${runShoes.map((s) => `<option value="${s.id}" ${st.shoeId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}</div>` : ''}
      <div class="preview"><b>${pts} Fußpunkte</b> <span class="muted small">(${a.rate} FP/Min. × Schuhe × Untergrund × Gewicht)</span>${warn}</div>
      <button class="btn btn-primary btn-block" data-save>Speichern</button>`;
  };
  const sync = () => {
    if ($('aShoe')) st.shoe = $('aShoe').value;
    if ($('aSurf')) st.surface = $('aSurf').value;
    if ($('aKm')) st.km = $('aKm').value;
    if ($('aShoeId')) st.shoeId = $('aShoeId').value;
    if ($('aTime')) st.time = $('aTime').value;
    if ($('aDate')) st.date = $('aDate').value;
    if ($('aTitle')) st.title = $('aTitle').value;
  };
  render();
  dlg.oninput = (e) => { if (e.target.id === 'aSearch') { st.q = e.target.value; render(); } };
  dlg.onchange = (e) => { if (['aShoe', 'aSurf', 'aDate'].includes(e.target.id)) { sync(); render(); } };
  dlg.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) { if (e.target === dlg) dlg.close(); return; }
    if (b.dataset.close !== undefined) { dlg.close(); return; }
    if (b.dataset.type) {
      st.type = b.dataset.type;
      const a = ACT[st.type];
      st.min = st.type.startsWith('stehen') ? 240 : 30;
      st.shoe = a.def ? a.def.shoe : a.group === 'Sport' ? 'sport' : st.type.startsWith('stehen') ? 'arbeit' : 'alltag';
      st.surface = a.def ? a.def.surface : st.type.startsWith('stehen') ? 'hart' : 'gemischt';
      render(); return;
    }
    sync();
    if (b.dataset.change !== undefined) { st.type = null; render(); }
    else if (b.dataset.min) { st.min = +b.dataset.min; render(); }
    else if (b.dataset.save !== undefined) {
      if (date !== null && !st.date) { toast('Bitte ein Datum wählen'); return; }
      const km = num(st.km);
      onSave({ type: st.type, min: st.min, shoe: st.shoe, surface: st.surface, km: km > 0 ? km : (ACT[st.type].km && st.shoeId ? Math.round(ACT[st.type].kmh * st.min / 6) / 10 : undefined), shoeId: st.shoeId || undefined, time: st.time, date: st.date, title: st.title.trim() });
      dlg.close();
    }
  };
  dlg.showModal();
}

/* ---------------- Pause: Steh-Timer, Pausentimer, Übungsprogramm ---------------- */
let session = null;    // laufender Steh-Timer
let countdown = null;  // laufender Pausen-Countdown
function viewPause() {
  const s = state.settings;
  return `<h1>Pause & Timer</h1>
    <section class="card timer-card">
      <h2>⏱ Steh-Timer & Live-Zähler</h2>
      ${session ? `<div class="live"><div><span class="muted small">Unterwegs seit</span><b id="lvTime">0:00</b></div>
          <div><span class="muted small">Nächste Fußpause in</span><b id="lvNext">–</b></div>
          <div><span class="muted small">Schritte</span><b id="lvSteps">${session.counting ? session.steps : '–'}</b></div></div>
        <p class="small muted">${esc(ACT[session.type].name)} · ${esc(SHOE[session.shoe].name)} · ${esc(SURF[session.surface].name)}${session.counting ? '' : ' · Schrittzähler aus'}</p>
        <div class="btn-row"><button class="btn btn-soft" data-action="remind-now">Jetzt Fußpause</button><button class="btn btn-danger" data-action="stop">■ Beenden & speichern</button></div>
        <p class="small muted">Lass die App geöffnet und den Bildschirm an, dann erinnert sie dich zuverlässig. Im Hintergrund kann der Browser den Timer anhalten.</p>`
      : `<p class="small muted">Für Schichten im Stehen oder lange Wege: Die App zählt die Zeit, auf Wunsch die Schritte, und erinnert dich regelmäßig an eine kurze Fußpause. Beim Beenden wird alles als Belastung eingetragen.</p>
        <div class="grid2">
          <label class="field">Was machst du?<select id="tType">${['stehen', 'stehen-gehen', 'gehen', 'wandern', 'tragen'].map((id) => `<option value="${id}">${esc(ACT[id].name)}</option>`).join('')}</select></label>
          <label class="field">Erinnern alle<select id="tInt">${[20, 30, 45, 60, 90].map((m) => `<option value="${m}" ${s.interval === m ? 'selected' : ''}>${m} Min.</option>`).join('')}</select></label>
          <label class="field">Schuhe<select id="tShoe">${SHOES.map((x) => `<option value="${x.id}" ${x.id === 'arbeit' ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
          <label class="field">Untergrund<select id="tSurf">${SURFACES.map((x) => `<option value="${x.id}" ${x.id === 'hart' ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        </div>
        <label class="check-field"><input type="checkbox" id="tCount" checked> Schritte über den Bewegungssensor mitzählen (Handy in der Hosentasche)</label>
        <button class="btn btn-primary btn-block" data-action="start">▶ Starten</button>`}
    </section>
    <section class="card">
      <h2>⏸ Pausentimer</h2>
      ${countdown ? `<div class="cd"><span class="muted small">${esc(countdown.label)}</span><b id="cdTime">${fmtCd(countdown)}</b>
          <p class="small">${esc(countdown.tip)}</p><button class="btn btn-soft" data-action="cd-stop">Beenden</button></div>`
      : `<div class="cd-grid">
          <button data-cd="hochlegen" class="cd-btn"><span>🛋️</span>Füße hoch<small>15 Min.</small></button>
          <button data-cd="hochlegen20" class="cd-btn"><span>🦶</span>Füße hoch<small>20 Min.</small></button>
          <button data-cd="sitzen" class="cd-btn"><span>🪑</span>Sitzpause<small>10 Min.</small></button>
          <button data-cd="kuehlen" class="cd-btn"><span>🧊</span>Kühlen<small>15 Min.</small></button>
        </div>`}
    </section>
    <section class="card">
      <h2>🦶 Fußprogramm</h2>
      <p class="small muted">Geführt mit Timer und Figur, etwa 4 Minuten. Ideal als Pause im Stehen oder nach dem Sport.</p>
      <div class="btn-row"><button class="btn btn-primary" data-prog="kurz">▶ Pausenprogramm (sitzend, 3 Min.)</button><button class="btn btn-soft" data-prog="lang">▶ Komplett (6 Min.)</button></div>
      <div class="ex-grid">${EXERCISES.map((e) => `<button class="ex" data-ex="${e.id}"><div class="figbox">${FIG.svg(e.B)}</div><b>${esc(e.name)}</b><small>${esc(e.pos)} · ${e.sides ? `2 × ${e.secs}` : e.secs} s</small></button>`).join('')}</div>
    </section>`;
}
const fmtCd = (c) => { const s = Math.max(0, Math.round((c.end - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };

/* Signal: Ton, Vibration, Benachrichtigung */
let actx = null;
function beep(freq = 740, dur = 0.18, times = 1) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    actx.resume();
    for (let i = 0; i < times; i++) {
      const t = actx.currentTime + i * (dur + 0.1);
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    }
  } catch { /* egal */ }
}
async function notify(title, body) {
  beep(740, 0.2, 3);
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'fussfit', renotify: true });
    }
  } catch { /* egal */ }
}
let wakeLock = null;
const keepAwake = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').then((l) => { wakeLock = l; }).catch(() => {}); } catch { /* egal */ } };

/* Schrittzähler über den Beschleunigungssensor (vereinfachte Spitzenerkennung) */
let motion = { last: 0, avg: 9.81, up: false };
function onMotion(e) {
  if (!session || !session.counting) return;
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  const mag = Math.hypot(a.x, a.y, a.z);
  motion.avg = motion.avg * 0.9 + mag * 0.1;
  const t = performance.now();
  if (!motion.up && mag > motion.avg + 1.6 && t - motion.last > 280) { motion.up = true; motion.last = t; session.steps++; }
  else if (motion.up && mag < motion.avg) motion.up = false;
}
async function startSession() {
  const counting = $('tCount').checked;
  if (counting && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    try { await DeviceMotionEvent.requestPermission(); } catch { /* abgelehnt */ }
  }
  if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { /* egal */ } }
  session = { start: Date.now(), last: Date.now(), type: $('tType').value, shoe: $('tShoe').value, surface: $('tSurf').value, interval: +$('tInt').value, counting, steps: 0, pauses: 0 };
  state.settings.interval = session.interval; save();
  if (counting) window.addEventListener('devicemotion', onMotion);
  keepAwake(); beep(660, 0.08);
  route();
}
function stopSession() {
  const total = (Date.now() - session.start) / 6e4;
  const walkMin = session.counting ? session.steps / STEPS_PER_MIN : 0;
  const d = today();
  ensurePlanned(d);
  const x = state.days[d];
  const mainMin = Math.round(Math.max(0, total - walkMin - session.pauses * state.settings.pauseMin));
  if (mainMin >= 1) x.items.push({ id: uid(), type: session.type, min: mainMin, shoe: session.shoe, surface: session.surface, source: 'live', start: fromMin(new Date(session.start).getHours() * 60 + new Date(session.start).getMinutes()) });
  if (session.steps >= 50) x.items.push({ id: uid(), type: 'gehen', min: Math.round(walkMin), shoe: session.shoe, surface: session.surface, source: 'live', steps: session.steps });
  window.removeEventListener('devicemotion', onMotion);
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  toast(`Gespeichert: ${fmtDur(Math.round(total))}${session.steps ? `, ${session.steps.toLocaleString('de-DE')} Schritte` : ''}`);
  session = null;
  save();
  location.hash = '#/';
}
function remind() {
  if (!session) return;
  session.last = Date.now();
  session.pauses++;
  notify('Zeit für eine Fußpause 🦶', `Setz dich ${state.settings.pauseMin} Minuten hin, lass die Füße kreisen oder wippe mit Fersen und Zehen.`);
  startProgram('kurz', true);
}
function startCountdown(kind) {
  const C = { hochlegen: [15, 'Füße hoch', TIPS.hochlegen], hochlegen20: [20, 'Füße hoch', TIPS.hochlegen], sitzen: [10, 'Sitzpause', TIPS.sitzen], kuehlen: [15, 'Kühlen', TIPS.kuehlen] }[kind];
  countdown = { end: Date.now() + C[0] * 6e4, label: `${C[1]} · ${C[0]} Min.`, tip: C[2] };
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  keepAwake(); beep(660, 0.08); route();
}
setInterval(() => {
  if (session) {
    const el = $('lvTime'), nx = $('lvNext'), stp = $('lvSteps');
    const sec = Math.round((Date.now() - session.start) / 1000);
    if (el) el.textContent = `${Math.floor(sec / 3600)}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
    const left = Math.max(0, Math.round((session.last + session.interval * 6e4 - Date.now()) / 1000));
    if (nx) nx.textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
    if (stp && session.counting) stp.textContent = session.steps.toLocaleString('de-DE');
    if (left <= 0 && $('player').hidden) remind();
  }
  if (countdown) {
    const el = $('cdTime');
    if (el) el.textContent = fmtCd(countdown);
    if (countdown.end <= Date.now()) { countdown = null; notify('Pause vorbei', 'Deine Füße haben sich erholt. Weiter geht’s – oder gönn dir noch etwas Ruhe.'); if (location.hash.startsWith('#/pause')) route(); }
  }
}, 1000);

/* ---------------- Player für das Fußprogramm ---------------- */
const P = { seq: [], i: 0, phase: 'prep', left: 0, timer: null, stop: null, running: false, fromSession: false };
const PROGRAMS = {
  kurz: [['fusskreisen', 25], ['wippen', 40], ['zehenkrallen', 30], ['igelball', 30]],
  lang: [['fusskreisen', 30], ['wippen', 40], ['zehenkrallen', 30], ['igelball', 30], ['zehenstand', 30], ['fersenstand', 25], ['wade', 30]]
};
function startProgram(kind, fromSession = false, single = null) {
  const steps = single ? [[single, EXE[single].secs]] : PROGRAMS[kind];
  P.seq = [];
  steps.forEach(([id, secs]) => { const e = EXE[id]; if (e.sides) { P.seq.push({ e, secs, side: 'Rechter Fuß' }); P.seq.push({ e, secs, side: 'Linker Fuß' }); } else P.seq.push({ e, secs, side: '' }); });
  P.i = 0; P.fromSession = fromSession;
  $('pTitle').textContent = single ? EXE[single].name : fromSession ? 'Fußpause' : kind === 'kurz' ? 'Pausenprogramm' : 'Fußprogramm komplett';
  $('pDone').hidden = true; $('player').hidden = false; document.body.style.overflow = 'hidden';
  keepAwake(); enter('prep'); play();
}
function enter(ph) {
  P.phase = ph;
  const it = P.seq[P.i];
  P.left = ph === 'prep' ? 4 : it.secs;
  if (ph === 'hold') beep(880, 0.2);
  if (P.stop) P.stop();
  P.stop = FIG.animate($('pFig'), it.e.A, it.e.B);
  renderPlayer();
}
function renderPlayer() {
  const it = P.seq[P.i], next = P.seq[P.i + 1];
  $('player').classList.toggle('is-prep', P.phase === 'prep');
  $('pPhase').textContent = P.phase === 'prep' ? 'Gleich geht’s los' : 'Los!';
  $('pName').textContent = it.e.name;
  $('pSide').textContent = it.side;
  $('pTime').textContent = `${Math.floor(P.left / 60)}:${pad(P.left % 60)}`;
  $('pText').textContent = P.phase === 'prep' ? it.e.steps[0] : it.e.steps.slice(1).join(' ');
  $('pNext').textContent = next ? `Danach: ${next.e.name}` : 'Letzte Übung';
  $('pCount').textContent = `${P.i + 1} / ${P.seq.length}`;
  $('pBar').style.width = `${(P.i + (P.phase === 'hold' ? 0.5 : 0)) / P.seq.length * 100}%`;
  $('pPlay').textContent = P.running ? '❚❚' : '▶';
}
function tick() {
  P.left--;
  if (P.left > 0 && P.left <= 3) beep(560, 0.07);
  if (P.left <= 0) {
    if (P.phase === 'prep') enter('hold');
    else if (P.i < P.seq.length - 1) { P.i++; enter('prep'); }
    else return finishProgram();
  }
  renderPlayer();
}
function play() { clearInterval(P.timer); P.running = true; P.timer = setInterval(tick, 1000); renderPlayer(); }
function pausePl() { clearInterval(P.timer); P.running = false; renderPlayer(); }
function finishProgram() {
  pausePl(); beep(880, 0.2); setTimeout(() => beep(1175, 0.3), 220);
  $('pDoneText').textContent = P.fromSession ? 'Gut gemacht! Der Steh-Timer läuft weiter und erinnert dich an die nächste Pause.' : 'Deine Füße sagen Danke. 🦶';
  $('pDone').hidden = false;
  if (session) session.last = Date.now();
}
function closePlayer() {
  pausePl();
  if (P.stop) { P.stop(); P.stop = null; }
  $('player').hidden = true; document.body.style.overflow = '';
  if (session) session.last = Date.now();
  route();
}
$('pPlay').addEventListener('click', () => (P.running ? pausePl() : play()));
$('pSkip').addEventListener('click', () => { if (P.phase === 'prep') enter('hold'); else if (P.i < P.seq.length - 1) { P.i++; enter('prep'); } else finishProgram(); });
$('pPrev').addEventListener('click', () => { if (P.phase === 'hold') enter('prep'); else if (P.i > 0) { P.i--; enter('prep'); } });
$('pClose').addEventListener('click', closePlayer);
$('pDoneBtn').addEventListener('click', closePlayer);

/* ---------------- Planung ---------------- */
function viewPlan() {
  const sk = (() => { try { return JSON.parse(localStorage.getItem('studikal.v1')); } catch { return null; } })();
  const skCount = sk ? Array.from({ length: 14 }, (_, i) => studikalFor(addDays(today(), i)).length).reduce((a, b) => a + b, 0) : 0;
  return `<h1>Planung</h1>
    <section class="card"><h2>Wochenplan</h2>
      <p class="small muted">Was regelmäßig an bestimmten Tagen vorkommt, zum Beispiel Arbeit im Stehen oder Training. Erscheint automatisch am jeweiligen Tag und fließt in die Vorausschau ein.</p>
      ${WD.map((n, i) => { const list = state.plan[i]; const pts = list.reduce((a, p) => a + itemPoints(p), 0);
        return `<div class="wd"><div class="wd-head"><b>${n}</b><span class="muted small">${pts ? `≈ ${pts} FP` : ''}</span><button class="btn btn-sm btn-soft" data-addplan="${i}">＋</button></div>
        ${list.map((p, j) => `<div class="pl"><span>${ACT[p.type].icon} ${esc(ACT[p.type].name)} · ${fmtDur(p.min)}${p.start ? ' ab ' + p.start : ''}</span><button class="x" data-delplan="${i}:${j}" aria-label="Entfernen">✕</button></div>`).join('') || '<p class="muted small" style="margin:0">Ruhetag</p>'}
        ${pts > capFor() ? '<p class="warn small">Über deiner Tagesgrenze</p>' : ''}</div>`; }).join('')}
      ${planHint()}
    </section>
    <section class="card"><h2>Geplante Einzeltermine</h2>
      <p class="small muted">Zum Beispiel ein Spiel, ein Lauf-Event oder eine Wanderung.</p>
      ${state.future.filter((f) => f.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((f) => `<div class="pl"><span><b>${esc(dayLabel(f.date))}</b>${f.time ? ' ' + f.time : ''} · ${ACT[f.type].icon} ${esc(f.title || ACT[f.type].name)} · ${fmtDur(f.min)}</span><button class="x" data-delfut="${f.id}" aria-label="Entfernen">✕</button></div>`).join('') || '<p class="muted small">Keine geplanten Termine.</p>'}
      <button class="btn btn-soft btn-block" data-action="addfuture" style="margin-top:8px">＋ Termin planen</button>
    </section>
    <section class="card"><h2>Kalender</h2>
      <label class="row-check"><span><b>🎓 Studi-Kalender</b><small class="muted">${sk ? `gefunden · ${skCount} Training/Spiele in den nächsten 2 Wochen` : 'nicht gefunden (muss unter derselben Store-Adresse laufen)'}</small></span>
        <input type="checkbox" id="useSk" ${state.settings.studikal ? 'checked' : ''}></label>
      ${state.subs.map((s) => `<div class="sub"><div><b>🔗 ${esc(s.name)}</b><small class="muted">${s.url ? esc(s.url.replace(/^https?:\/\//, '').slice(0, 44)) : 'importierte Datei'} · ${(s.occ || []).length} Termine · zählt als ${s.activity === 'auto' ? 'automatisch erkannt' : esc(ACT[s.activity].name)}</small>
          ${s.error ? `<small class="warn">⚠️ ${esc(s.error)}</small>` : ''}</div>
        <div class="btn-row">${s.url ? `<button class="btn btn-sm btn-soft" data-subsync="${s.id}">⟳</button>` : ''}<button class="btn btn-sm btn-danger" data-subdel="${s.id}">✕</button></div></div>`).join('')}
      <form id="subForm" class="sub-form">
        <input id="sName" placeholder="Name, z. B. Spielplan Verein" required>
        <input id="sUrl" type="url" placeholder="Abo-Link (https:// oder webcal://)" required>
        <select id="sAct"><option value="auto">Sportart automatisch erkennen</option>${activities.filter((a) => a.group === 'Sport').map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
        <button class="btn btn-soft">＋ Abonnieren</button>
      </form>
      <button class="btn btn-soft btn-block" data-action="import-ics" style="margin-top:8px">.ics-Datei importieren</button>
      <input type="file" id="icsFile" accept=".ics,text/calendar" hidden>
      ${!state.settings.proxy ? '<p class="small muted" style="margin-top:8px">Viele Abo-Links laden nur über den Abo-Dienst (wie beim Studi-Kalender). Die Adresse trägst du in den Einstellungen ein.</p>' : ''}
    </section>
    <section class="card"><h2>⏰ Pausen-Erinnerungen im Kalender</h2>
      <p class="small muted">Für Wochenplan-Einträge mit Uhrzeit (z. B. „Stehen ab 08:00“) erstellt die App Pausen-Termine mit Erinnerung für die nächsten 4 Wochen. Die Datei öffnest du im Handy-Kalender.</p>
      <button class="btn btn-primary btn-block" data-action="pause-ics">.ics-Datei mit Pausen herunterladen</button>
    </section>`;
}
function planHint() {
  const pts = state.plan.map((l) => l.reduce((a, p) => a + itemPoints(p), 0));
  const total = pts.reduce((a, b) => a + b, 0);
  if (!total) return '';
  const msgs = [];
  msgs.push(total > weekCapFor() ? `Dein Wochenplan (${total} FP) liegt über deiner Wochengrenze (${weekCapFor()} FP).` : `Wochenplan: ${total} von ${weekCapFor()} FP – ${Math.round(total / weekCapFor() * 100)} % deiner Wochengrenze.`);
  if (!state.plan.some((l) => !l.length)) msgs.push('Plane mindestens einen Ruhetag ohne große Fußbelastung ein.');
  const impactDays = state.plan.map((l) => l.some((p) => ACT[p.type].impact));
  if (impactDays.some((v, i) => v && impactDays[(i + 1) % 7] && impactDays[(i + 2) % 7])) msgs.push('Drei Tage mit Lauf- oder Sprungbelastung in Folge: Ein Tag dazwischen mit Rad oder Schwimmen schont Sehnen und Gelenke.');
  return `<p class="note">${msgs.map(esc).join('<br>')}</p>`;
}

/* ---------------- Verlauf ---------------- */
let range = '14';
function viewHistory() {
  const n = range === '14' ? 14 : 12;
  const pts = [], pains = [], labels = [], caps = [];
  if (range === '14') {
    for (let i = n - 1; i >= 0; i--) { const d = addDays(today(), -i); pts.push(dayPoints(d)); caps.push(capFor(d)); pains.push((day(d).check || {}).pain ?? null); labels.push({ s: `${parse(d).getDate()}.`, full: dayLabel(d) }); }
  } else {
    const mon = addDays(today(), -wd(today()));
    for (let i = n - 1; i >= 0; i--) {
      const start = addDays(mon, -7 * i);
      const keys = Array.from({ length: 7 }, (_, k) => addDays(start, k)).filter((k) => k <= today());
      pts.push(keys.reduce((a, k) => a + dayPoints(k), 0)); caps.push(weekCapFor(start));
      const p = keys.map((k) => (day(k).check || {}).pain).filter((v) => v !== undefined);
      pains.push(p.length ? Math.max(...p) : null);
      labels.push({ s: `${parse(start).getDate()}.${parse(start).getMonth() + 1}.`, full: `Woche ab ${parse(start).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}` });
    }
  }
  const total = pts.reduce((a, b) => a + b, 0);
  const over = pts.filter((v, i) => v >= caps[i]).length;
  return `<h1>Verlauf</h1>
    <div class="seg"><button data-range="14" aria-pressed="${range === '14'}">14 Tage</button><button data-range="12w" aria-pressed="${range !== '14'}">12 Wochen</button></div>
    <div class="stats"><div class="stat"><b>${Math.round(total / n)}</b><span>Ø FP pro ${range === '14' ? 'Tag' : 'Woche'}</span></div>
      <div class="stat"><b>${over}</b><span>${range === '14' ? 'Tage' : 'Wochen'} über der Grenze</span></div>
      <div class="stat"><b>${capFor()}</b><span>deine Tagesgrenze</span></div></div>
    <section class="card"><h2>Fußbelastung ${range === '14' ? 'pro Tag' : 'pro Woche'}</h2>${barChart(pts, caps, labels)}
      <p class="muted small">Gestrichelt: deine ${range === '14' ? 'Tages' : 'Wochen'}grenze. Balken über der Grenze sind dunkel.</p></section>
    <section class="card"><h2>Schmerzen (Fuß-Check)</h2>${painChart(pains, labels)}</section>
    ${shoeAdvice()}${shoeSummary()}`;
}
function barChart(vals, caps, labels) {
  const W = 340, H = 160, L = 4, R = 4, T = 10, B = 20, iw = W - L - R, ih = H - T - B;
  const max = Math.max(...vals, ...caps) * 1.1 || 10;
  const bw = iw / vals.length, y = (v) => T + ih - v / max * ih;
  const capPath = caps.map((c, i) => `${i ? 'L' : 'M'}${L + i * bw},${y(c)} H${L + (i + 1) * bw}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fußbelastung">
    <line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" class="axis"/>
    ${vals.map((v, i) => { const h = Math.max(v ? 3 : 0, v / max * ih), x = L + i * bw + 1; const col = v >= caps[i] ? 'var(--bar-over)' : v >= caps[i] * 0.8 ? 'var(--bar-high)' : 'var(--bar)';
      return `<g class="bar" data-tip="${esc(`${labels[i].full}: ${v} FP (Grenze ${caps[i]})`)}"><rect x="${x}" y="${T}" width="${bw - 2}" height="${ih}" fill="transparent"/>
      ${h ? `<path d="M${x},${T + ih} V${T + ih - h + 4} q0,-4 4,-4 H${x + bw - 6} q4,0 4,4 V${T + ih} Z" fill="${col}"/>` : ''}
      ${vals.length <= 14 ? (i % 2 === 1 || i === vals.length - 1 ? `<text x="${x + bw / 2 - 1}" y="${H - 5}" text-anchor="middle">${labels[i].s}</text>` : '') : ''}${vals.length === 12 && i % 3 === 2 ? `<text x="${x + bw / 2 - 1}" y="${H - 5}" text-anchor="middle">${labels[i].s}</text>` : ''}</g>`; }).join('')}
    <path d="${capPath}" class="ref"/>
  </svg>`;
}
function painChart(vals, labels) {
  if (!vals.some((v) => v !== null)) return '<p class="muted small">Noch keine Fuß-Checks eingetragen. Trag abends auf der Startseite ein, wie sich deine Füße anfühlen.</p>';
  const W = 340, H = 110, L = 22, R = 6, T = 8, B = 18, iw = W - L - R, ih = H - T - B;
  const x = (i) => L + (vals.length === 1 ? iw / 2 : i * iw / (vals.length - 1)), y = (v) => T + ih - v / 10 * ih;
  let d = '', pen = false;
  vals.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i)},${y(v)}`; pen = true; });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Schmerzverlauf">
    ${[0, 5, 10].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="axis"/><text x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('')}
    <path d="${d}" class="pain-line"/>
    ${vals.map((v, i) => v === null ? '' : `<g class="bar" data-tip="${esc(`${labels[i].full}: Schmerz ${v}/10`)}"><circle cx="${x(i)}" cy="${y(v)}" r="4" class="pain-dot"/><rect x="${x(i) - 8}" y="${T}" width="16" height="${ih}" fill="transparent"/></g>`).join('')}
  </svg>`;
}

/* ---------------- Schuhe ---------------- */
const shoeKm = (s) => (s.kmStart || 0) + Object.values(state.days).reduce((a, d) => a + (d.items || []).filter((i) => i.shoeId === s.id && (!i.planned || i.done)).reduce((b, i) => b + (i.km || 0), 0), 0);
/* Schuh-Empfehlung aus den häufigsten Aktivitäten (4 Wochen + Wochenplan), Fußproblemen und Gewicht */
function shoeAdvice() {
  const mins = {};
  for (let i = 0; i < 28; i++) (day(addDays(today(), -i)).items || []).filter((it) => !it.planned || it.done).forEach((it) => { mins[it.type] = (mins[it.type] || 0) + it.min; });
  state.plan.forEach((list) => list.forEach((p) => { mins[p.type] = (mins[p.type] || 0) + p.min; }));
  const top = Object.entries(mins).filter(([id]) => SHOE_ADVICE[id]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const bad = {};
  let total = 0;
  for (let i = 0; i < 28; i++) (day(addDays(today(), -i)).items || []).forEach((it) => { total += it.min; if (['absatz', 'flach'].includes(it.shoe)) bad[it.shoe] = (bad[it.shoe] || 0) + it.min; });
  const notes = [];
  const badMin = (bad.absatz || 0) + (bad.flach || 0);
  if (total && badMin / total > 0.2) notes.push(`Etwa ${Math.round(badMin / total * 100)} % deiner Zeit trägst du Absatzschuhe, Ballerinas oder Flip-Flops. Wechsle zwischendurch in gedämpfte Schuhe.`);
  if (weightF() >= 1.2) notes.push('Bei deinem Gewicht lohnt sich besonders gut gedämpftes Schuhwerk; Schuhe nutzen sich zudem schneller ab.');
  return `<section class="card"><h2>👟 Schuh-Empfehlung</h2>
    ${top.length ? top.map(([id]) => `<div class="advice"><b>${ACT[id].icon} ${esc(ACT[id].name)}</b><p class="small">${esc(SHOE_ADVICE[id])}</p></div>`).join('') : '<p class="small muted">Sobald du Aktivitäten einträgst, bekommst du hier passende Schuhtipps.</p>'}
    ${state.profile.problems.filter((p) => PROBLEM_SHOES[p]).map((p) => `<p class="note small">🩺 ${esc(PROBLEM_SHOES[p])}</p>`).join('')}
    ${notes.map((n) => `<p class="small">💡 ${esc(n)}</p>`).join('')}
    <p class="small muted">Allgemein: Schuhe nachmittags anprobieren (Füße sind dann größer), vorne einen Daumen breit Platz lassen, neue Schuhe langsam einlaufen. Bei Beschwerden orthopädisch beraten lassen.</p>
  </section>`;
}
function shoeSummary() {
  const list = state.shoes.filter((s) => !s.retired);
  if (!list.length) return '';
  return `<section class="card"><h2>👟 Schuh-Kilometer</h2>${list.map((s) => { const km = shoeKm(s), pct = Math.min(100, km / s.max * 100);
    return `<div class="shoe"><div class="m-top"><span>${esc(s.name)}</span><b>${Math.round(km)} / ${s.max} km</b></div><div class="track"><div class="fill ${km >= s.max * 0.9 ? 'warnfill' : ''}" style="width:${pct}%"></div></div>
      ${km >= s.max ? '<small class="warn">Zeit für neue Schuhe – die Dämpfung lässt nach.</small>' : km >= s.max * 0.9 ? '<small class="warn">Bald neue Schuhe einplanen.</small>' : ''}</div>`; }).join('')}</section>`;
}

/* ---------------- Einstellungen ---------------- */
function viewSettings() {
  const p = state.profile, b = bmi(), a = age();
  return `<h1>Einstellungen</h1>
    <section class="card"><h2>Profil</h2>
      <label class="field">Geburtsdatum <span class="req">Pflicht</span><input type="date" id="pBirth" value="${esc(p.birth)}" max="${today()}"></label>
      <div class="grid2"><label class="field">Größe (cm) <span class="req">Pflicht</span><input id="pHeight" inputmode="decimal" value="${esc(p.height)}" placeholder="z. B. 172" aria-invalid="${!validH() && p.height !== ''}"></label>
        <label class="field">Gewicht (kg) <span class="req">Pflicht</span><input id="pWeight" inputmode="decimal" value="${esc(p.weight)}" placeholder="z. B. 68" aria-invalid="${!validW() && p.weight !== ''}"></label></div>
      ${b ? `<p class="small">BMI (automatisch): <b>${fmt1(b)}</b>${weightF() > 1 ? ` – jeder Schritt zählt ${Math.round((weightF() - 1) * 100)} % mehr` : ''}</p>` : ''}
      <p class="label">Wie sportlich bist du?</p>
      <div class="seg">${Object.entries(FIT).map(([k, f]) => `<button data-fit="${k}" aria-pressed="${p.fit === k}">${f.label}</button>`).join('')}</div>
      <p class="label">Fußprobleme (optional)</p>
      <div class="checks">${PROBLEMS.map((x) => `<label><input type="checkbox" data-prob="${x.id}" ${p.problems.includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div>
      ${p.problems.length ? `<ul class="tips">${p.problems.map((id) => `<li>${esc(PROBLEMS.find((x) => x.id === id).tip)}</li>`).join('')}</ul>` : ''}
      ${profileOk() ? `<p class="small muted">Deine Tagesgrenze: <b>${capFor()} FP</b> · Wochengrenze: <b>${weekCapFor()} FP</b>${a !== null ? ` · Alter ${a}` : ''}${customMode() ? ' (eigene Grenze)' : ''}</p>` : ''}
    </section>
    ${profileOk() ? limitSettings() : ''}
    <section class="card"><h2>Steh-Timer</h2>
      <label class="field">Länge der Fußpause<select id="sPause">${[2, 3, 5].map((m) => `<option value="${m}" ${state.settings.pauseMin === m ? 'selected' : ''}>${m} Minuten</option>`).join('')}</select></label>
    </section>
    <section class="card"><h2>👟 Schuhe</h2>
      <p class="small muted">Lege deine Lauf- oder Sportschuhe an. Beim Eintragen von Gehen, Laufen oder Wandern kannst du das Paar wählen; die Kilometer werden mitgezählt.</p>
      ${state.shoes.map((s) => `<div class="pl"><span>${s.retired ? '🗄️' : '👟'} ${esc(s.name)} · ${Math.round(shoeKm(s))} / ${s.max} km</span>
        <button class="btn btn-sm btn-soft" data-retire="${s.id}">${s.retired ? 'Reaktivieren' : 'Ausmustern'}</button><button class="x" data-shoedel="${s.id}" aria-label="Löschen">✕</button></div>`).join('')}
      <form id="shoeForm" class="sub-form"><input id="shName" placeholder="Name, z. B. Laufschuh blau" required><input id="shStart" type="number" min="0" placeholder="bereits gelaufen (km)"><input id="shMax" type="number" min="100" value="700" placeholder="Lebensdauer (km)"><button class="btn btn-soft">＋ Schuh anlegen</button></form>
    </section>
    <section class="card"><h2>Abo-Dienst</h2>
      <p class="small muted">Derselbe Dienst wie beim Studi-Kalender (Anleitung dort im Ordner <code>abo-dienst</code>).</p>
      <label class="field">Adresse<input id="proxy" type="url" value="${esc(state.settings.proxy)}" placeholder="https://…workers.dev"></label>
    </section>
    <section class="card"><h2>Daten</h2>
      <div class="btn-row"><button class="btn btn-soft" data-action="backup">Sicherung speichern</button><button class="btn btn-soft" data-action="restore">Sicherung einspielen</button></div>
      <button class="btn btn-soft btn-block" data-action="csv" style="margin-top:8px">Tabelle (CSV) für die Physiotherapie</button>
      <button class="btn btn-danger btn-block" data-action="reset" style="margin-top:8px">Alle Einträge löschen</button>
      <input type="file" id="backupFile" accept="application/json,.json" hidden>
    </section>
    <section class="card"><h2>So rechnet Fußfit</h2>
      <p class="small">Jede Aktivität hat eine Fußbelastung pro Minute (Stehen 1,0 · Gehen 1,2–1,5 · Laufen 3–4 · Springen 4,5 · Radfahren 0,4 · Schwimmen 0,2). Sie wird mit Faktoren für Schuhe, Untergrund und Körpergewicht multipliziert. Schritte rechnet die App mit 105 Schritten pro Gehminute um.</p>
      <p class="small">Deine Tagesgrenze: 750 Punkte × Sportlichkeit × Alter × Fußprobleme × aktuelle Schmerzen (pro Schmerzpunkt der letzten 3 Tage −5 %). Die Wochengrenze ist das Fünffache, damit Ruhetage bleiben. Unter „Belastungsgrenze“ kannst du stattdessen eigene Werte festlegen. Die Werte sind Erfahrungs-Schätzungen zur Orientierung.</p>
      <p class="small"><b>Wichtig:</b> Fußfit ersetzt keine ärztliche Untersuchung. Bei anhaltenden Schmerzen, Schwellungen, Wunden, Taubheit oder nach Verletzungen lass dich ärztlich oder physiotherapeutisch beraten.</p>
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

function limitSettings() {
  const s = state.settings, custom = s.limitMode === 'custom', base = autoBase(), pain = recentPain(today());
  const day = s.customDay || base, week = s.customWeek || 0;
  const diff = custom ? Math.round((day / base - 1) * 100) : 0;
  return `<section class="card"><h2>Belastungsgrenze</h2>
    <div class="seg"><button data-limit="auto" aria-pressed="${!custom}">Automatisch berechnen</button><button data-limit="custom" aria-pressed="${custom}">Eigene Grenze</button></div>
    ${custom ? `
      <div class="grid2">
        <label class="field">Tagesgrenze (FP)<input type="number" id="lDay" min="50" max="3000" step="10" value="${day}" inputmode="numeric"></label>
        <label class="field">Wochengrenze (FP)<input type="number" id="lWeek" min="0" max="20000" step="50" value="${week || ''}" placeholder="automatisch ${day * 5}" inputmode="numeric"></label>
      </div>
      <p class="small muted">Berechnet wären es <b>${base} FP</b> pro Tag und <b>${base * 5} FP</b> pro Woche${diff ? ` – deine Tagesgrenze liegt ${Math.abs(diff)} % ${diff > 0 ? 'darüber' : 'darunter'}` : ''}. Wochengrenze leer lassen = 5 × Tagesgrenze.</p>
      ${diff >= 40 ? '<p class="note">Deine Grenze liegt deutlich über dem berechneten Wert. Achte besonders auf Schmerzen, Schwellungen und Ermüdung.</p>' : ''}`
    : `<p class="small">Berechnet aus Sportlichkeit, Alter und Fußproblemen: <b>${base} FP</b> pro Tag, <b>${base * 5} FP</b> pro Woche.</p>
      <p class="small muted">Wähle „Eigene Grenze“, wenn du einen anderen Wert möchtest, zum Beispiel nach Absprache mit deiner Physiotherapie.</p>`}
    <label class="check-field"><input type="checkbox" id="lPain" ${s.painReduce ? 'checked' : ''}> Grenze bei Schmerzen vorübergehend senken (−5 % je Schmerzpunkt der letzten 3 Tage)</label>
    ${pain && s.painReduce ? `<p class="small muted">Wegen deiner Schmerzangabe (${pain}/10) gilt gerade: <b>${capFor()} FP</b> pro Tag.</p>` : ''}
  </section>`;
}

/* ---------------- Abos ---------------- */
async function fetchIcs(url) {
  const target = url.trim().replace(/^webcal:\/\//i, 'https://');
  const proxy = state.settings.proxy.trim().replace(/\/$/, '');
  const tries = proxy ? [`${proxy}/?url=${encodeURIComponent(target)}`, target] : [target];
  let err;
  for (const u of tries) {
    try { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`Fehler ${r.status}`); const t = await r.text(); if (!/BEGIN:VCALENDAR/i.test(t)) throw new Error('Kein Kalender unter dem Link'); return t; }
    catch (e) { err = e; }
  }
  throw err instanceof TypeError ? new Error(proxy ? 'Abruf fehlgeschlagen – Link und Abo-Dienst prüfen.' : 'Abruf blockiert – Abo-Dienst einrichten oder .ics importieren.') : err;
}
function applyIcs(sub, text) {
  const from = new Date(); from.setDate(from.getDate() - 1);
  const to = new Date(); to.setDate(to.getDate() + 60);
  sub.occ = ICS.expand(ICS.parse(text), from, to).map((o) => ({ title: o.title, s: o.s, e: o.e, allDay: o.allDay }));
  sub.lastSync = Date.now(); sub.error = '';
}
async function syncSub(sub) { if (!sub.url) return; try { applyIcs(sub, await fetchIcs(sub.url)); } catch (e) { sub.error = e.message; } save(); }
async function syncAll() {
  if (!navigator.onLine) return;
  const due = state.subs.filter((s) => s.url && (!s.lastSync || Date.now() - s.lastSync > 6 * 36e5));
  if (!due.length) return;
  await Promise.all(due.map(syncSub)); route();
}

/* ---------------- Export ---------------- */
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function exportCsv() {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const rows = [['Datum', 'Fußpunkte', 'Tagesgrenze', 'Schritte', 'Schmerz (0-10)', 'geschwollen', 'Blasen', 'Taubheit', 'Aktivitäten'].join(';')];
  Object.keys(state.days).sort().forEach((d) => {
    const x = state.days[d], c = x.check || {};
    rows.push([d, dayPoints(d), capFor(d), x.steps || 0, c.pain ?? '', c.swelling ? 'ja' : '', c.blisters ? 'ja' : '', c.numb ? 'ja' : '',
      q(counted(d).map((i) => `${ACT[i.type].name} ${i.min} Min.`).join(', '))].join(';'));
  });
  download(`fussfit-${today()}.csv`, '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
}
function pauseIcs() {
  const evs = [];
  for (let i = 0; i < 28; i++) {
    const d = addDays(today(), i);
    for (const p of state.plan[wd(d)]) {
      if (!p.start || !['stehen', 'stehen-gehen', 'gehen', 'tragen'].includes(p.type)) continue;
      for (let m = toMin(p.start) + state.settings.interval; m < toMin(p.start) + p.min - 5; m += state.settings.interval) {
        const s = parse(d); s.setMinutes(m);
        const e = new Date(s.getTime() + state.settings.pauseMin * 6e4);
        evs.push({ uid: `fussfit-${d}-${m}@pwa-store`, title: '🦶 Fußpause', start: s, end: e, desc: 'Kurz setzen, Füße kreisen, Fersen und Zehen wippen.', alarmMin: 0 });
      }
    }
  }
  if (!evs.length) { toast('Trag im Wochenplan Steh- oder Geh-Zeiten mit Uhrzeit ein'); return; }
  download('fussfit-pausen.ics', ICS.build(evs, 'Fußpausen'), 'text/calendar;charset=utf-8');
  toast(`${evs.length} Pausen-Erinnerungen erstellt`);
}

/* ---------------- Router & Interaktion ---------------- */
function route() {
  const page = location.hash.replace(/^#\/?/, '').split('/')[0];
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === page));
  view.innerHTML = page === 'pause' ? viewPause() : page === 'plan' ? viewPlan() : page === 'verlauf' ? viewHistory() : page === 'einstellungen' ? viewSettings() : viewHome();
  $('liveBadge').hidden = !session;
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

view.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = viewDay;
  const x = () => state.days[d] || (state.days[d] = { items: [] });
  if (b.dataset.day) { const n = addDays(d, +b.dataset.day); if (n <= today()) { viewDay = n; route(); } return; }
  if (b.dataset.action === 'add') return addDialog((it) => { x().items.push({ id: uid(), type: it.type, min: it.min, shoe: it.shoe, surface: it.surface, km: it.km, shoeId: it.shoeId }); save(); route(); });
  if (b.dataset.done) { const it = x().items.find((i) => i.id === b.dataset.done); it.done = true; save(); route(); return; }
  if (b.dataset.del) { x().items = x().items.filter((i) => i.id !== b.dataset.del); save(); route(); return; }
  if (b.dataset.action === 'check') {
    x().check = { pain: +$('pain').value, swelling: $('cSwell').checked, blisters: $('cBlis').checked, numb: $('cNumb').checked, at: Date.now() };
    save(); route(); toast('Fuß-Check gespeichert'); return;
  }
  if (b.dataset.fit) { state.profile.fit = b.dataset.fit; save(); route(); return; }
  if (b.dataset.limit) {
    state.settings.limitMode = b.dataset.limit;
    if (b.dataset.limit === 'custom' && !state.settings.customDay) state.settings.customDay = autoBase(); // mit berechnetem Wert vorbelegen
    save(); route(); return;
  }
  if (b.dataset.action === 'start') return startSession();
  if (b.dataset.action === 'stop') return stopSession();
  if (b.dataset.action === 'remind-now') return remind();
  if (b.dataset.cd) return startCountdown(b.dataset.cd);
  if (b.dataset.action === 'cd-stop') { countdown = null; route(); return; }
  if (b.dataset.prog) return startProgram(b.dataset.prog);
  if (b.closest('[data-ex]')) return startProgram(null, false, b.closest('[data-ex]').dataset.ex);
  if (b.dataset.addplan !== undefined) { const i = +b.dataset.addplan; return addDialog((it) => { state.plan[i].push({ type: it.type, min: it.min, shoe: it.shoe, surface: it.surface, start: it.time || '' }); resyncToday(); save(); route(); }, { title: `Regelmäßig am ${WD[i]}`, withTime: true, withKm: false, preview: false }); }
  if (b.dataset.delplan) { const [i, j] = b.dataset.delplan.split(':').map(Number); state.plan[i].splice(j, 1); resyncToday(); save(); route(); return; }
  if (b.dataset.action === 'addfuture') return addDialog((it) => { state.future.push({ id: uid(), date: it.date, time: it.time, type: it.type, min: it.min, shoe: it.shoe, surface: it.surface, title: it.title }); save(); route(); }, { title: 'Termin planen', date: addDays(today(), 1), withKm: false });
  if (b.dataset.delfut) { state.future = state.future.filter((f) => f.id !== b.dataset.delfut); save(); route(); return; }
  if (b.dataset.subsync) { const s = state.subs.find((y) => y.id === b.dataset.subsync); b.disabled = true; await syncSub(s); route(); toast(s.error ? 'Aktualisierung fehlgeschlagen' : 'Aktualisiert'); return; }
  if (b.dataset.subdel) { state.subs = state.subs.filter((y) => y.id !== b.dataset.subdel); save(); route(); return; }
  if (b.dataset.action === 'import-ics') { $('icsFile').click(); return; }
  if (b.dataset.action === 'pause-ics') return pauseIcs();
  if (b.dataset.range) { range = b.dataset.range; route(); return; }
  if (b.dataset.retire) { const s = state.shoes.find((y) => y.id === b.dataset.retire); s.retired = !s.retired; save(); route(); return; }
  if (b.dataset.shoedel) { if (confirm('Schuh löschen?')) { state.shoes = state.shoes.filter((y) => y.id !== b.dataset.shoedel); save(); route(); } return; }
  if (b.dataset.action === 'backup') return download(`fussfit-${today()}.json`, JSON.stringify({ app: 'fussfit', version: 1, ...state }), 'application/json');
  if (b.dataset.action === 'restore') { $('backupFile').click(); return; }
  if (b.dataset.action === 'csv') return exportCsv();
  if (b.dataset.action === 'reset') { if (confirm('Alle Tageseinträge löschen? Profil, Wochenplan und Schuhe bleiben.')) { state.days = {}; save(); route(); } }
});
function resyncToday() { const t = state.days[today()]; if (t) { t.items = t.items.filter((i) => !i.planned || i.done); t.planned = false; } }
view.addEventListener('input', (e) => { if (e.target.id === 'pain') $('painVal').textContent = e.target.value; });
view.addEventListener('change', (e) => {
  const t = e.target, map = { pBirth: 'birth', pHeight: 'height', pWeight: 'weight' };
  if (map[t.id]) { state.profile[map[t.id]] = t.value.trim(); save(); route(); return; }
  if (t.dataset.prob) { const ps = state.profile.problems; state.profile.problems = t.checked ? [...new Set([...ps, t.dataset.prob])] : ps.filter((p) => p !== t.dataset.prob); save(); route(); return; }
  if (t.id === 'steps') { const x = state.days[viewDay] || (state.days[viewDay] = { items: [] }); x.steps = Math.max(0, Math.round(+t.value || 0)); save(); route(); return; }
  if (t.id === 'sPause') { state.settings.pauseMin = +t.value; save(); return; }
  if (t.id === 'lDay') { state.settings.customDay = Math.min(3000, Math.max(50, Math.round(+t.value || 0))); save(); route(); toast('Tagesgrenze gespeichert'); return; }
  if (t.id === 'lWeek') { const v = Math.round(+t.value || 0); state.settings.customWeek = v ? Math.min(20000, Math.max(state.settings.customDay, v)) : 0; save(); route(); toast('Wochengrenze gespeichert'); return; }
  if (t.id === 'lPain') { state.settings.painReduce = t.checked; save(); route(); return; }
  if (t.id === 'proxy') { state.settings.proxy = t.value.trim(); save(); toast('Gespeichert'); return; }
  if (t.id === 'useSk') { state.settings.studikal = t.checked; save(); route(); return; }
  if (t.id === 'icsFile' && t.files[0]) {
    const f = t.files[0];
    f.text().then((text) => { if (!/BEGIN:VCALENDAR/i.test(text)) { toast('Keine Kalender-Datei'); return; } const sub = { id: uid(), name: f.name.replace(/\.ics$/i, ''), url: '', activity: 'auto' }; applyIcs(sub, text); state.subs.push(sub); save(); route(); toast(`${sub.occ.length} Termine importiert`); });
    t.value = '';
  }
  if (t.id === 'backupFile' && t.files[0]) {
    t.files[0].text().then((text) => { try { const d = JSON.parse(text); if (!d || typeof d.days !== 'object') throw new Error(); state = { ...state, ...d }; save(); route(); toast('Sicherung eingespielt'); } catch { toast('Datei konnte nicht gelesen werden'); } });
    t.value = '';
  }
});
view.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'stepsForm') { $('steps').blur(); return; }
  if (f.id === 'subForm') {
    const sub = { id: uid(), name: $('sName').value.trim(), url: $('sUrl').value.trim(), activity: $('sAct').value, occ: [] };
    state.subs.push(sub); save(); await syncSub(sub); route(); toast(sub.error ? 'Gespeichert, aber noch nicht geladen' : `${sub.occ.length} Termine abonniert`);
  }
  if (f.id === 'shoeForm') {
    state.shoes.push({ id: uid(), name: $('shName').value.trim(), kmStart: Math.max(0, +$('shStart').value || 0), max: Math.max(100, +$('shMax').value || 700) });
    save(); route(); toast('Schuh angelegt');
  }
});
/* Tooltip für Diagramme */
view.addEventListener('pointerover', (e) => {
  const g = e.target.closest('.bar'), tip = $('tip');
  if (!g) { tip.hidden = true; return; }
  const r = g.getBoundingClientRect();
  tip.textContent = g.dataset.tip; tip.hidden = false;
  tip.style.left = `${Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
  tip.style.top = `${r.top - tip.offsetHeight - 6}px`;
});
view.addEventListener('pointerleave', () => { $('tip').hidden = true; });

let toastTimer;
function toast(text, ms = 2600) { const el = $('toast'); el.textContent = text; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms); }

let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (today() !== lastDay) { lastDay = today(); viewDay = today(); }
  if (session || countdown || !$('player').hidden) keepAwake();
  route(); syncAll();
});
window.addEventListener('online', syncAll);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
route();
syncAll();
