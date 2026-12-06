'use strict';

/* =========================================================
   Beachplaner
   Turnierkalender (WVV-Beachportal, WVV Premium/A+/A und German Beach Tour aus dem
   DVV-Portal, eigene Turniere), Anmeldungen, Saisonplanung, Ergebnisse, Training,
   Wetter, Ranglisten, Packliste & Regeln, Team- und Vereinsmodus.
   Daten bleiben auf dem Gerät (localStorage); online nur über den eigenen Beach-Dienst,
   Open-Meteo (Wetter, Ortssuche).
   ========================================================= */

const B = self.BEACH;
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso();
const parse = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtDate = (s, o = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) => (s ? parse(s).toLocaleDateString('de-DE', o) : '');
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const euro = (n) => (n == null ? '–' : n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }));
const kw = (s) => { const d = parse(s); const t = new Date(d); t.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const y = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - y) / 864e5 - 3 + ((y.getDay() + 6) % 7)) / 7); };

/* ---------------- Zustand ---------------- */
const KEY = 'beach.v1';
const DEF = {
  settings: { mode: 'spieler', name: '', series: ['d', 'h', 'm'], home: null, service: '', maxStreak: 3, remindDays: 3, profileUrl: '' },
  filter: { chips: { D: true, C: true, B: true, A: true, 'A+': true, Premium: true, GBT: false, own: true }, series: { d: true, h: true, m: true }, only: '', past: false, q: '', maxKm: 0, place: 'alle' },
  own: [], entries: {}, season: {}, training: [], rank: { me: null, history: [], lists: {} }, players: [], team: null, remote: null, geo: {}, pack: {}, plans: [], groups: [], trainers: [], subs: [], hiddenOcc: {}, push: null
};
let state = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...DEF, ...s, settings: { ...DEF.settings, ...s.settings }, filter: { ...DEF.filter, ...s.filter, chips: { ...DEF.filter.chips, ...(s.filter || {}).chips }, series: { ...DEF.filter.series, ...(s.filter || {}).series } } } : JSON.parse(JSON.stringify(DEF)); } catch { return JSON.parse(JSON.stringify(DEF)); } })();
let syncTimer = null;
function save(sync = true) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Speicher voll'); }
  if (sync && state.team && state.settings.service) { clearTimeout(syncTimer); syncTimer = setTimeout(pushTeam, 2500); }
  if (sync && state.push && state.push.on && typeof schedulePushSync === 'function') schedulePushSync();
}
const entry = (id) => state.entries[id] || (state.entries[id] = {});
const MODES = { spieler: '🏐 Spieler·in', team: '👫 Team', trainer: '📋 Trainer·in / Verein' };

/* ---------------- Turniere zusammenführen ---------------- */
function norm(t) {
  const st = t.start || '';
  let date = st.slice(0, 10), time = '';
  if (/T\d\d:\d\d/.test(st)) { const d = new Date(st); date = iso(d); time = `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
  let deadline = '', deadlineTime = '';
  if (t.deadline) { if (/T/.test(t.deadline)) { const d = new Date(t.deadline); deadline = iso(d); deadlineTime = `${pad(d.getHours())}:${pad(d.getMinutes())}`; } else deadline = t.deadline.slice(0, 10); }
  const end = (t.end || '').slice(0, 10) || date;
  const m = +date.slice(5, 7);
  const indoor = /indoor|halle|inner playground|sandhalle/i.test(`${t.name} ${t.place || ''}`) || (t.src === 'wvv' && (m >= 11 || m <= 3));
  return { ...t, date, time, end: end < date ? date : end, deadline, deadlineTime, indoor };
}
let _cache = null;
function tournaments() {
  if (_cache) return _cache;
  const map = new Map();
  for (const t of (self.BEACH_SEASON || {}).tournaments || []) map.set(t.id, t);
  for (const t of ((state.remote || {}).tournaments || [])) map.set(t.id, { ...map.get(t.id), ...t });
  let list = [...map.values()].map(norm);
  // Doppelte (gleiches Turnier im WVV- und im DVV-Portal) zusammenfassen
  const key = (t) => `${t.date}|${(t.city || '').toLowerCase().split(/[\s-]/)[0]}|${t.series}|${String(t.cat).toUpperCase()}`;
  const wvvKeys = new Map(list.filter((t) => t.src === 'wvv').map((t) => [key(t), t]));
  list = list.filter((t) => { if (t.src !== 'dvv') return true; const w = wvvKeys.get(key(t)); if (w) { w.dvvUrl = t.url; return false; } return true; });
  for (const o of state.own) list.push(norm({ ...o, src: 'own' }));
  _cache = list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  return _cache;
}
const invalidate = () => { _cache = null; };
const tById = (id) => tournaments().find((t) => t.id === id);
const catColor = (t) => B.sources[t.src] ? B.sources[t.src].color : '#888';
const seriesTxt = (s) => B.series[s] || s || '';
function tTitle(t) {
  if (t.src === 'gbt') return `${t.cat} ${t.city}`;
  return t.name || t.city;
}

/* ---------------- Entfernung ---------------- */
function distKm(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}
function coordsOf(t) {
  if (t.lat != null && t.lon != null) return { lat: +t.lat, lon: +t.lon };
  const g = state.geo[(t.city || '').toLowerCase()];
  return g && g.lat != null ? g : null;
}
const geoBusy = new Set();
async function geocode(city) {
  const k = (city || '').toLowerCase().trim();
  if (!k || state.geo[k] || geoBusy.has(k) || navigator.onLine === false) return state.geo[k] || null;
  geoBusy.add(k);
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.replace(/\s*\(.*\)/, ''))}&count=1&language=de&countryCode=DE`);
    const j = await res.json();
    const r = (j.results || [])[0];
    state.geo[k] = r ? { lat: r.latitude, lon: r.longitude, name: r.name } : { lat: null };
    save(false);
  } catch { /* offline */ }
  geoBusy.delete(k);
  return state.geo[k];
}

/* ---------------- Filter ---------------- */
/* Jede Kategorie ein eigener Schalter: D, C, B, A, A+, Premium, German Beach Tour, Eigene */
const CHIPS = [['D', 'D'], ['C', 'C'], ['B', 'B'], ['A', 'A'], ['A+', 'A+'], ['Premium', 'Premium'], ['GBT', 'German Beach Tour'], ['own', 'Eigene']];
function chipOf(t) {
  if (t.src === 'gbt') return 'GBT';
  if (t.src === 'own') return 'own';
  const c = String(t.cat || '').toUpperCase().replace('PREMIUM', 'Premium');
  return ['D', 'C', 'B', 'A', 'A+', 'Premium'].includes(c) ? c : 'A';
}
function visible() {
  const f = state.filter, t0 = today();
  const q = f.q.trim().toLowerCase();
  const home = state.settings.home;
  return tournaments().filter((t) => {
    const e = state.entries[t.id] || {};
    if (f.chips[chipOf(t)] === false) return false;
    if (t.series && f.series[t.series] === false) return false;
    if (!f.past && t.end < t0) return false;
    if (f.only === 'fav' && !e.fav) return false;
    if (f.only === 'mine' && !['angemeldet', 'bestaetigt', 'interessiert'].includes(e.status)) return false;
    if (f.place === 'indoor' && !t.indoor) return false;
    if (f.place === 'outdoor' && t.indoor) return false;
    if (q && !`${t.name} ${t.city} ${t.place || ''} ${t.org || ''} ${t.cat}`.toLowerCase().includes(q)) return false;
    if (f.maxKm && home) { const c = coordsOf(t); if (c && distKm(home, c) > f.maxKm) return false; }
    return true;
  });
}

/* ---------------- Ansicht: Turniere ---------------- */
function tCard(t) {
  const e = state.entries[t.id] || {};
  const d = parse(t.date), t0 = today();
  const soon = t.deadline && t.deadline >= t0 && daysBetween(t0, t.deadline) <= 7 && !['angemeldet', 'bestaetigt'].includes(e.status);
  const home = state.settings.home, c = home && coordsOf(t);
  const st = e.status ? B.status[e.status] : null;
  const team = teamStatus(t.id);
  return `<a class="tcard ${t.end < t0 ? 'past' : ''}" href="#/t/${encodeURIComponent(t.id)}" style="--c:${catColor(t)}">
    <span class="date"><small>${d.toLocaleDateString('de-DE', { weekday: 'short' })}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('de-DE', { month: 'short' })}</small></span>
    <span class="body"><b>${esc(tTitle(t))}</b>
      <span class="meta"><span class="badge cat">${esc(t.cat)}</span>${t.series ? `<span>${esc(seriesTxt(t.series))}</span>` : ''}${t.indoor ? '<span>🏠 Indoor</span>' : ''}${t.end !== t.date ? `<span>bis ${fmtDate(t.end, { day: 'numeric', month: 'short' })}</span>` : ''}
        ${t.maxTeams ? `<span>${t.teams || 0}/${t.maxTeams} Teams</span>` : t.teams ? `<span>${t.teams} Teams</span>` : ''}${c ? `<span>${Math.round(distKm(home, c))} km</span>` : ''}</span>
      <span class="meta">${soon ? `<span class="badge warn">Meldeschluss ${fmtDate(t.deadline, { day: 'numeric', month: 'short' })}</span>` : ''}${st ? `<span class="badge ${e.status === 'abgesagt' ? '' : 'ok'}">${st.icon} ${st.label}</span>` : ''}${team ? `<span>👥 ${esc(team)}</span>` : ''}${e.result && e.result.place ? `<span>🏆 Platz ${esc(e.result.place)}</span>` : ''}</span>
    </span>
    <span class="side"><button class="fav" data-fav="${esc(t.id)}" aria-pressed="${!!e.fav}" aria-label="Merken">${e.fav ? '★' : '☆'}</button><span class="badge src" style="background:${catColor(t)}">${B.sources[t.src].short}</span></span>
  </a>`;
}
function viewCalendar() {
  const f = state.filter;
  const list = visible();
  const r = state.remote;
  const stand = r ? new Date(r.at || r.stand).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : fmtDate((self.BEACH_SEASON || {}).stand, { day: 'numeric', month: 'short', year: 'numeric' });
  let months = '', last = '';
  for (const t of list) {
    const m = t.date.slice(0, 7);
    if (m !== last) { months += `<p class="month">${parse(t.date).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</p>`; last = m; }
    months += tCard(t);
  }
  const activeMore = (f.only ? 1 : 0) + (f.past ? 1 : 0) + (f.maxKm ? 1 : 0) + (f.place !== 'alle' ? 1 : 0);
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:6px 0">Turniere</h1>
      <span style="display:flex;gap:6px"><a class="icon-btn" href="#/neu" aria-label="Eigenes Turnier eintragen">＋</a><button class="icon-btn" data-action="ics-mine" aria-label="Meine Turniere in den Kalender">📅</button></span></div>
    <div class="info-line"><span>Stand: ${esc(stand)} · ${r ? 'online aktualisiert' : 'mitgelieferte Liste'}</span>${state.settings.service ? '<button class="link small" data-action="refresh">⟳ aktualisieren</button>' : '<a class="small" href="#/einstellungen">Automatisch aktualisieren?</a>'}</div>
    <div class="scroller">${CHIPS.map(([k, l]) => `<button class="chip" data-chip="${esc(k)}" aria-pressed="${f.chips[k] !== false}">${esc(l)}</button>`).join('')}</div>
    <div class="scroller">${Object.entries(B.series).map(([k, s]) => `<button class="chip" data-ser="${k}" aria-pressed="${f.series[k] !== false}">${s}</button>`).join('')}
      <button class="chip" data-only="fav" aria-pressed="${f.only === 'fav'}">★ Gemerkt</button><button class="chip" data-only="mine" aria-pressed="${f.only === 'mine'}">📝 Meine</button>
      <button class="chip" data-action="filters" aria-pressed="${activeMore > 0}">⚙️ Filter${activeMore ? ` (${activeMore})` : ''}</button></div>
    <input class="inp" id="q" type="search" placeholder="Ort, Turnier, Ausrichter …" value="${esc(f.q)}" autocomplete="off" style="margin:0 0 6px">
    <div id="tlist">${list.length ? months : `<section class="card empty"><div class="big">🏐</div><p class="muted">Keine Turniere für diese Auswahl.${f.chips.GBT === false ? ' Tipp: Die German Beach Tour lässt sich oben dazuschalten.' : ''}</p></section>`}</div>
    <p class="small muted center">Termine: WVV-Beachportal und DVV-Beachportal. Angaben ohne Gewähr – maßgeblich ist das jeweilige Portal.</p>`;
}
function filterDialog() {
  const f = state.filter;
  const dlg = $('dlg');
  dlg.innerHTML = `<form id="filterForm"><div class="d-head"><h2>Filter</h2><button type="button" class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    <label class="field">Ort<select name="place"><option value="alle">Indoor und draußen</option><option value="outdoor" ${f.place === 'outdoor' ? 'selected' : ''}>nur draußen</option><option value="indoor" ${f.place === 'indoor' ? 'selected' : ''}>nur Indoor (Winter)</option></select></label>
    <label class="field">Höchstens entfernt von zu Hause<select name="maxKm">${[[0, 'egal'], [25, '25 km'], [50, '50 km'], [100, '100 km'], [200, '200 km'], [400, '400 km']].map(([v, l]) => `<option value="${v}" ${f.maxKm === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${!state.settings.home ? '<p class="small muted">Für die Entfernung trag in den Einstellungen deinen Wohnort ein.</p>' : ''}
    <label class="check"><input type="checkbox" name="past" ${f.past ? 'checked' : ''}> Vergangene Turniere zeigen</label>
    <div class="btn-row"><button type="button" class="btn" data-action="filter-reset">Zurücksetzen</button><button class="btn btn-primary">Anwenden</button></div></form>`;
  dlg.showModal();
}

/* ---------------- Ansicht: Turnier-Detail ---------------- */
function viewTournament(id) {
  const t = tById(id);
  if (!t) { if (svc() && !refreshing) refreshRemote(true); return `<a class="back" href="#/turniere">‹ Turniere</a><p>${svc() ? 'Turnier wird geladen …' : 'Turnier nicht gefunden.'}</p>`; }
  const e = state.entries[t.id] || {};
  const t0 = today(), past = t.end < t0;
  const c = coordsOf(t);
  if (!c && t.city) geocode(t.city).then((g) => { if (g && g.lat != null && location.hash.includes(encodeURIComponent(t.id))) route(); });
  const home = state.settings.home;
  const dl = t.deadline ? daysBetween(t0, t.deadline) : null;
  const addr = [t.place, t.street, [t.zip, t.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const mapQ = c ? `${c.lat},${c.lon}` : encodeURIComponent(addr || t.city);
  const fee = e.fee != null ? e.fee : t.fee;
  const players = state.settings.mode === 'trainer' ? state.players : [];
  return `<a class="back" href="#/turniere">‹ Turniere</a>
    <div class="thead" style="--c:${catColor(t)}">
      <div class="chips"><span class="badge src" style="background:${catColor(t)}">${esc(B.sources[t.src].label)}</span><span class="badge cat">${esc(t.cat)}</span>${t.series ? `<span class="badge">${esc(seriesTxt(t.series))}</span>` : ''}${t.indoor ? '<span class="badge">🏠 Indoor</span>' : ''}</div>
      <h1>${esc(tTitle(t))}</h1>
      <p class="muted" style="margin:0">${fmtDate(t.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${t.end !== t.date ? ` bis ${fmtDate(t.end, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}${t.time ? `, ${t.time} Uhr` : ''}</p>
    </div>
    <section class="card"><dl class="kv">
      ${addr ? `<dt>Ort</dt><dd>${esc(addr)}${home && c ? ` · ${Math.round(distKm(home, c))} km` : ''}<br><a href="https://maps.apple.com/?q=${mapQ}" target="_blank" rel="noopener">🗺️ Karte & Route</a></dd>` : ''}
      ${t.org ? `<dt>Ausrichter</dt><dd>${esc(t.org)}</dd>` : ''}
      ${t.maxTeams || t.teams ? `<dt>Teams</dt><dd>${t.teams || 0}${t.maxTeams ? ` von ${t.maxTeams} gemeldet` : ' gemeldet'}${t.maxTeams && t.teams >= t.maxTeams ? ' · <b>voll (Warteliste)</b>' : ''}</dd>` : ''}
      ${t.deadline ? `<dt>Meldeschluss</dt><dd class="deadline ${dl != null && dl >= 0 && dl <= 7 ? 'soon' : ''}">${fmtDate(t.deadline)}${t.deadlineTime ? `, ${t.deadlineTime} Uhr` : ''}${dl != null ? (dl > 0 ? ` · noch ${dl} ${dl === 1 ? 'Tag' : 'Tage'}` : dl === 0 ? ' · heute!' : ' · vorbei') : ''}</dd>` : ''}
      ${t.fee != null ? `<dt>Startgeld</dt><dd>${euro(t.fee)} pro Team</dd>` : ''}
      ${t.tour ? `<dt>Serie</dt><dd>${esc(t.tour)}</dd>` : ''}
      ${t.note ? `<dt>Notiz</dt><dd>${esc(t.note)}</dd>` : ''}
    </dl>
    <div class="btn-row" style="margin-top:12px">${t.url ? `<a class="btn btn-primary" href="${esc(t.url)}" target="_blank" rel="noopener">${t.src === 'wvv' ? 'Zum Turnier & Anmeldung' : 'Im Portal ansehen'} ↗</a>` : ''}${t.dvvUrl ? `<a class="btn" href="${esc(t.dvvUrl)}" target="_blank" rel="noopener">DVV-Portal ↗</a>` : ''}
      <button class="btn" data-action="ics-one">📅 In den Kalender</button>${t.src === 'own' ? `<a class="btn" href="#/neu/${encodeURIComponent(t.id)}">✏️ Bearbeiten</a>` : ''}</div></section>

    <section class="card"><h2>${state.settings.mode === 'trainer' ? 'Status' : 'Meine Anmeldung'}</h2>
      <div class="seg status" role="group" aria-label="Status">${Object.entries(B.status).map(([k, s]) => `<button data-status="${k}" aria-pressed="${e.status === k}">${s.icon} ${s.label}</button>`).join('')}</div>
      <form id="entryForm" data-id="${esc(t.id)}">
        <div class="grid2"><label class="field">Partner·in<input name="partner" value="${esc(e.partner || '')}" list="partnerList" autocomplete="off"></label>
          <label class="field">Startgeld (€)<input name="fee" inputmode="decimal" value="${fee != null ? String(fee).replace('.', ',') : ''}"></label></div>
        <datalist id="partnerList">${[...new Set(Object.values(state.entries).map((x) => x.partner).filter(Boolean))].map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
        <div class="grid2"><label class="field">Fahrtkosten (€)<input name="travel" inputmode="decimal" value="${e.travel != null ? String(e.travel).replace('.', ',') : ''}"></label>
          <label class="field">Übernachtung (€)<input name="hotel" inputmode="decimal" value="${e.hotel != null ? String(e.hotel).replace('.', ',') : ''}"></label></div>
        <label class="field">Notiz<textarea name="note" rows="2" class="inp">${esc(e.note || '')}</textarea></label>
        <button class="btn btn-primary btn-block">Speichern</button>
      </form>
      ${players.length ? `<h3 style="margin-top:14px">Wer spielt?</h3><div class="players">${players.map((p) => `<button class="chip" data-player="${p.id}" aria-pressed="${!!(e.players || {})[p.id]}">${esc(p.name)}</button>`).join('')}</div>` : ''}
      ${teamDetail(t.id)}
    </section>
    ${past || e.result ? resultForm(t, e) : ''}
    ${!past ? `<section class="card" id="wxCard"><h2>🌤️ Wetter</h2><p class="small muted">Wird geladen …</p></section>` : ''}
    <button class="btn btn-block" data-action="pack">🎒 Packliste</button>`;
}
function resultForm(t, e) {
  const r = e.result || {};
  return `<section class="card"><h2>🏆 Ergebnis</h2><form id="resultForm" data-id="${esc(t.id)}">
    <div class="grid2"><label class="field">Platz<input name="place" inputmode="numeric" value="${esc(r.place || '')}"></label><label class="field">von Teams<input name="of" inputmode="numeric" value="${esc(r.of || t.teams || '')}"></label></div>
    <div class="grid2"><label class="field">Spiele gewonnen<input name="wins" inputmode="numeric" value="${esc(r.wins ?? '')}"></label><label class="field">Spiele verloren<input name="losses" inputmode="numeric" value="${esc(r.losses ?? '')}"></label></div>
    <div class="grid3"><label class="field">Sätze +<input name="sw" inputmode="numeric" value="${esc(r.sw ?? '')}"></label><label class="field">Sätze −<input name="sl" inputmode="numeric" value="${esc(r.sl ?? '')}"></label><label class="field">Ranglistenpkt.<input name="points" inputmode="numeric" value="${esc(e.points ?? '')}"></label></div>
    <button class="btn btn-primary btn-block">Ergebnis speichern</button></form></section>`;
}
/* Wetter am Turniertag (Open-Meteo, bis 16 Tage im Voraus) */
const WMO = (c) => (c <= 1 ? ['☀️', 'sonnig'] : c <= 3 ? ['⛅', 'wolkig'] : c <= 48 ? ['🌫️', 'Nebel'] : c <= 67 || (c >= 80 && c <= 82) ? ['🌧️', 'Regen'] : c <= 77 || c === 85 || c === 86 ? ['🌨️', 'Schnee'] : ['⛈️', 'Gewitter']);
async function loadWeather(t) {
  const card = $('wxCard');
  if (!card) return;
  const d = daysBetween(today(), t.date);
  if (d > 15) { card.innerHTML = `<h2>🌤️ Wetter</h2><p class="small muted">Die Vorhersage gibt es ab etwa 16 Tage vor dem Turnier (in ${d - 15} ${d - 15 === 1 ? 'Tag' : 'Tagen'}).</p>`; return; }
  let c = coordsOf(t);
  if (!c && t.city) { const g = await geocode(t.city); c = g && g.lat != null ? g : null; }
  if (!c) { card.innerHTML = '<h2>🌤️ Wetter</h2><p class="small muted">Für diesen Ort ist keine Vorhersage möglich.</p>'; return; }
  try {
    const q = new URLSearchParams({ latitude: c.lat.toFixed(2), longitude: c.lon.toFixed(2), daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max', timezone: 'Europe/Berlin', start_date: t.date, end_date: t.date });
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)).json();
    const x = j.daily; if (!x) throw new Error();
    const [ic, txt] = WMO(x.weather_code[0]);
    const wind = Math.round(x.wind_speed_10m_max[0]), gust = Math.round(x.wind_gusts_10m_max[0]);
    card.innerHTML = `<h2>${ic} Wetter am ${fmtDate(t.date, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
      <div class="wx"><div><b>${Math.round(x.temperature_2m_max[0])}°</b><span>bis · min ${Math.round(x.temperature_2m_min[0])}°</span></div><div><b>${x.precipitation_probability_max[0] ?? '–'} %</b><span>Regenrisiko</span></div>
        <div><b>${wind}</b><span>km/h Wind${gust > wind + 8 ? ` (Böen ${gust})` : ''}</span></div><div><b>${x.uv_index_max[0] != null ? Math.round(x.uv_index_max[0]) : '–'}</b><span>UV-Index</span></div></div>
      <p class="small muted" style="margin:8px 0 0">${esc(txt)}${t.indoor ? ' · Indoor-Turnier: Wetter betrifft vor allem die Anreise.' : wind >= 30 ? ' · Viel Wind: Aufschläge und Zuspiel tief halten!' : ''}${x.uv_index_max[0] >= 6 ? ' · Hoher UV-Index: Sonnencreme LSF 50!' : ''} · Open-Meteo</p>`;
  } catch { card.innerHTML = '<h2>🌤️ Wetter</h2><p class="small muted">Die Vorhersage konnte nicht geladen werden.</p>'; }
}

/* ---------------- Eigenes Turnier ---------------- */
function viewOwnForm(id) {
  const o = id ? state.own.find((x) => x.id === id) : null;
  const e = o || { name: '', start: today(), end: '', city: '', place: '', cat: '', series: (state.settings.series || ['m'])[0], fee: '', deadline: '', url: '', note: '' };
  const cats = [...new Set([...B.cats, ...state.own.map((x) => x.cat)].filter(Boolean))];
  return `<a class="back" href="${o ? '#/t/' + encodeURIComponent(o.id) : '#/turniere'}">‹ Zurück</a><h1>${o ? 'Turnier bearbeiten' : 'Eigenes Turnier eintragen'}</h1>
    <form id="ownForm" class="card" data-id="${o ? esc(o.id) : ''}">
      <label class="field">Name *<input name="name" required value="${esc(e.name)}" placeholder="z. B. Vereinsturnier Sandkasten"></label>
      <div class="grid2"><label class="field">Datum *<input type="date" name="start" required value="${esc((e.start || '').slice(0, 10))}"></label><label class="field">Bis (optional)<input type="date" name="end" value="${esc(e.end || '')}"></label></div>
      <div class="grid2"><label class="field">Ort<input name="city" value="${esc(e.city)}"></label><label class="field">Anlage<input name="place" value="${esc(e.place || '')}"></label></div>
      <div class="grid2"><label class="field">Kategorie<input name="cat" value="${esc(e.cat)}" list="catList" placeholder="z. B. Hobby"></label>
        <label class="field">Serie<select name="series">${Object.entries(B.series).map(([k, s]) => `<option value="${k}" ${e.series === k ? 'selected' : ''}>${s}</option>`).join('')}<option value="" ${!e.series ? 'selected' : ''}>andere</option></select></label></div>
      <datalist id="catList">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="grid2"><label class="field">Startgeld (€)<input name="fee" inputmode="decimal" value="${esc(e.fee ?? '')}"></label><label class="field">Meldeschluss<input type="date" name="deadline" value="${esc(e.deadline || '')}"></label></div>
      <label class="field">Link (Anmeldung/Info)<input name="url" type="url" value="${esc(e.url || '')}" placeholder="https://…"></label>
      <label class="field">Notiz<textarea name="note" rows="2" class="inp">${esc(e.note || '')}</textarea></label>
      <div class="btn-row"><button class="btn btn-primary">Speichern</button>${o ? '<button type="button" class="btn btn-danger" data-action="own-del">Löschen</button>' : ''}</div>
    </form>`;
}

/* ---------------- Kalenderdatei ---------------- */
function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
function icsFor(list) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BTV-App-Store//Beachplaner//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Beachturniere'];
  const rd = state.settings.remindDays || 3;
  for (const t of list) {
    const e = state.entries[t.id] || {};
    const desc = [t.cat && `Kategorie ${t.cat}`, t.series && seriesTxt(t.series), e.status && `Status: ${B.status[e.status].label}`, e.partner && `Partner·in: ${e.partner}`, t.url].filter(Boolean).join('\n');
    const loc = [t.place, t.street, [t.zip, t.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    L.push('BEGIN:VEVENT', `UID:beach-${t.id}@btv`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${t.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(t.end, 1).replace(/-/g, '')}`,
      `SUMMARY:${icsEsc(`🏐 ${tTitle(t)}${t.cat ? ` (${t.cat})` : ''}`)}`, `LOCATION:${icsEsc(loc)}`, `DESCRIPTION:${icsEsc(desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15H', `DESCRIPTION:${icsEsc('Morgen Turnier: ' + tTitle(t))}`, 'END:VALARM', 'END:VEVENT');
    if (t.deadline && t.deadline >= today() && !['angemeldet', 'bestaetigt'].includes(e.status)) {
      L.push('BEGIN:VEVENT', `UID:beach-ms-${t.id}@btv`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${t.deadline.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(t.deadline, 1).replace(/-/g, '')}`,
        `SUMMARY:${icsEsc(`📝 Meldeschluss: ${tTitle(t)}`)}`, `DESCRIPTION:${icsEsc(t.url || '')}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-P${rd}D`, `DESCRIPTION:${icsEsc('Meldeschluss in ' + rd + ' Tagen: ' + tTitle(t))}`, 'END:VALARM', 'END:VEVENT');
    }
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}
function download(name, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}

/* ---------------- Beach-Dienst ---------------- */
const svc = () => (state.settings.service || '').trim().replace(/\/+$/, '');
async function svcGet(path) { const r = await fetch(svc() + path); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
async function svcPost(path, body) { const r = await fetch(svc() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
let refreshing = false;
async function refreshRemote(force) {
  if (!svc() || refreshing || navigator.onLine === false) return;
  if (!force && state.remote && Date.now() - (state.remote.at || 0) < 3 * 36e5) return;
  refreshing = true;
  try {
    const d = await svcGet('/turniere' + (force ? '?neu=1' : ''));
    if (d && Array.isArray(d.tournaments) && d.tournaments.length) { state.remote = { at: d.at || Date.now(), tournaments: d.tournaments }; invalidate(); save(false); if (force) toast(`${d.tournaments.length} Turniere geladen`); route(true); }
  } catch { if (force) toast('Der Beach-Dienst ist nicht erreichbar'); }
  refreshing = false;
}

/* ---------------- Team & Verein ---------------- */
const sha256 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
function myDoc() {
  const entries = {};
  for (const [id, e] of Object.entries(state.entries)) if (e.status || e.result) entries[id] = { status: e.status, partner: e.partner, result: e.result, points: e.points, players: e.players };
  const t = tournaments();
  const names = Object.fromEntries(Object.keys(entries).map((id) => { const x = t.find((y) => y.id === id); return [id, x ? { n: tTitle(x), d: x.date, c: x.cat } : null]; }));
  return { name: state.settings.name || 'Ohne Namen', mode: state.settings.mode, entries, names, players: state.settings.mode === 'trainer' ? state.players : undefined };
}
async function pushTeam() {
  const tm = state.team;
  if (!tm || !svc()) return;
  try {
    await svcPost('/team/member', { t: tm.t, k: tm.k, m: tm.m, doc: myDoc() });
    const d = await svcGet(`/team?t=${tm.t}&k=${encodeURIComponent(tm.k)}`);
    tm.members = (d.members || []).filter((x) => x.m !== tm.m); tm.name = d.name || tm.name; tm.synced = Date.now();
    save(false);
    if (/^#\/(team|t\/)/.test(location.hash)) route(true);
  } catch { /* später erneut */ }
}
function teamStatus(id) {
  const tm = state.team; if (!tm || !tm.members) return '';
  return tm.members.filter((m) => m.entries && m.entries[id] && ['angemeldet', 'bestaetigt'].includes(m.entries[id].status)).map((m) => m.name).join(', ');
}
function teamDetail(id) {
  const tm = state.team; if (!tm || !tm.members || !tm.members.length) return '';
  const rows = tm.members.map((m) => { const x = (m.entries || {})[id]; return x && x.status ? `<li>${esc(m.name)}: ${B.status[x.status] ? B.status[x.status].icon + ' ' + B.status[x.status].label : ''}${x.partner ? ` mit ${esc(x.partner)}` : ''}</li>` : ''; }).join('');
  return rows ? `<h3 style="margin-top:14px">👥 ${esc(tm.name || 'Team')}</h3><ul class="small" style="margin:0;padding-left:18px">${rows}</ul>` : '';
}
const b64e = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/* ---------------- Router ---------------- */
function route(keepScroll) {
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg] = path.split('/');
  const y = window.scrollY;
  const pg = page || startId();
  renderTabbar(pg);
  $('modeBadge').textContent = MODES[state.settings.mode];
  const id = arg ? decodeURIComponent(arg) : '';
  if (pg !== page && page === '') history.replaceState(null, '', MENU_ITEMS[pg] ? MENU_ITEMS[pg].href : '#/turniere');
  view.innerHTML =
    pg === 'heute' ? viewToday() :
    pg === 'kalender' ? viewKal(arg) :
    pg === 'plan' ? viewPlanForm(id) :
    pg === 'abos' ? viewSubs() :
    pg === 'turniere' ? viewCalendar() :
    page === 't' ? viewTournament(id) :
    page === 'neu' ? viewOwnForm(id) :
    page === 'saison' ? viewSeason() :
    page === 'ergebnisse' ? viewResults() :
    page === 'training' ? viewTraining() :
    page === 'mehr' ? viewMore() :
    page === 'winter' ? viewWinter() :
    page === 'rangliste' ? viewRanking() :
    page === 'packliste' ? viewPack() :
    page === 'regeln' ? viewRules() :
    page === 'team' ? viewTeam() :
    page === 'join' ? viewJoin(arg) :
    page === 'einstellungen' ? viewSettings() : viewCalendar();
  if (page === 't') { const t = tById(id); if (t && t.end >= today()) loadWeather(t); }
  if (pg === 'heute') todayAfter();
  if (pg === 'kalender') kalAfter();
  if (keepScroll === true) window.scrollTo(0, y);
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
let qTimer = null;
view.addEventListener('input', (e) => {
  if (e.target.id !== 'q') return;
  state.filter.q = e.target.value;
  clearTimeout(qTimer);
  qTimer = setTimeout(() => {
    save(false);
    const tmp = document.createElement('div'); tmp.innerHTML = viewCalendar();
    $('tlist').replaceWith(tmp.querySelector('#tlist'));
  }, 200);
});
view.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const f = state.filter;
  if (t.dataset.fav) { ev.preventDefault(); const e = entry(t.dataset.fav); e.fav = !e.fav; save(); t.setAttribute('aria-pressed', e.fav); t.textContent = e.fav ? '★' : '☆'; return; }
  if (t.dataset.chip) { f.chips[t.dataset.chip] = f.chips[t.dataset.chip] === false; save(false); route(true); return; }
  if (t.dataset.ser) { f.series[t.dataset.ser] = f.series[t.dataset.ser] === false; save(false); route(true); return; }
  if (t.dataset.only) { f.only = f.only === t.dataset.only ? '' : t.dataset.only; save(false); route(true); return; }
  if (t.dataset.action === 'filters') { filterDialog(); return; }
  if (t.dataset.action === 'refresh') { t.textContent = 'lädt …'; refreshRemote(true); return; }
  if (t.dataset.action === 'ics-mine') {
    const list = tournaments().filter((x) => x.end >= today() && (['angemeldet', 'bestaetigt', 'interessiert'].includes((state.entries[x.id] || {}).status) || (state.entries[x.id] || {}).fav));
    if (!list.length) { toast('Merke dir Turniere (☆) oder setze einen Status, dann lassen sie sich exportieren.'); return; }
    download('beachturniere.ics', icsFor(list), 'text/calendar'); toast(`${list.length} Turniere exportiert`); return;
  }
  const m = location.hash.match(/^#\/t\/(.+)$/);
  const tt = m ? tById(decodeURIComponent(m[1])) : null;
  if (t.dataset.status && tt) {
    const e = entry(tt.id); e.status = e.status === t.dataset.status ? '' : t.dataset.status; save(); route(true);
    toast(e.status ? `${B.status[e.status].icon} ${B.status[e.status].label}` : 'Status entfernt'); return;
  }
  if (t.dataset.player && tt) { const e = entry(tt.id); e.players = e.players || {}; e.players[t.dataset.player] = !e.players[t.dataset.player]; if (!e.players[t.dataset.player]) delete e.players[t.dataset.player]; save(); t.setAttribute('aria-pressed', !!e.players[t.dataset.player]); return; }
  if (t.dataset.action === 'ics-one' && tt) { download(`turnier-${tt.date}.ics`, icsFor([tt]), 'text/calendar'); return; }
  if (t.dataset.action === 'pack') { location.hash = '#/packliste'; return; }
  if (t.dataset.action === 'own-del') {
    const id = t.closest('form').dataset.id;
    if (!confirm('Dieses Turnier löschen?')) return;
    state.own = state.own.filter((x) => x.id !== id); delete state.entries[id]; invalidate(); save(); location.hash = '#/turniere'; return;
  }
  if (typeof morePageClick === 'function' && (await morePageClick(t, ev))) return;
});
view.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const fm = ev.target, fd = new FormData(fm);
  const v = (k) => String(fd.get(k) ?? '').trim();
  if (fm.id === 'entryForm') {
    const e = entry(fm.dataset.id);
    Object.assign(e, { partner: v('partner'), fee: num(v('fee')), travel: num(v('travel')), hotel: num(v('hotel')), note: v('note') });
    if (!e.status && (e.partner || e.note)) e.status = 'interessiert';
    save(); toast('Gespeichert'); route(true); return;
  }
  if (fm.id === 'resultForm') {
    const e = entry(fm.dataset.id);
    const n = (k) => (v(k) === '' ? null : Math.max(0, Math.round(num(v(k)) || 0)));
    e.result = { place: n('place'), of: n('of'), wins: n('wins'), losses: n('losses'), sw: n('sw'), sl: n('sl') };
    e.points = n('points');
    if (!e.status || e.status === 'interessiert' || e.status === 'angemeldet') e.status = 'bestaetigt';
    save(); toast(e.result.place === 1 ? '🥇 Turniersieg – Glückwunsch!' : e.result.place && e.result.place <= 3 ? '🏅 Podium – stark!' : 'Ergebnis gespeichert'); route(true); return;
  }
  if (fm.id === 'ownForm') {
    if (!v('name') || !v('start')) { toast('Bitte Name und Datum eintragen'); return; }
    const id = fm.dataset.id || 'own-' + uid();
    const o = { id, name: v('name'), start: v('start'), end: v('end') && v('end') >= v('start') ? v('end') : '', city: v('city'), place: v('place'), cat: v('cat') || 'Eigenes', series: v('series'), fee: num(v('fee')), deadline: v('deadline'), url: v('url'), note: v('note') };
    const i = state.own.findIndex((x) => x.id === id);
    if (i >= 0) state.own[i] = o; else state.own.push(o);
    state.filter.chips.own = true;
    invalidate(); save(); toast('Turnier gespeichert'); location.hash = '#/t/' + encodeURIComponent(id); return;
  }
  if (typeof morePageSubmit === 'function') morePageSubmit(fm, fd);
});
view.addEventListener('change', (ev) => { if (typeof morePageChange === 'function') morePageChange(ev.target); });
$('dlg').addEventListener('click', (e) => {
  if (e.target === $('dlg') || e.target.closest('[data-close]')) { $('dlg').close(); return; }
  const b = e.target.closest('button');
  if (b && b.dataset.action === 'filter-reset') { Object.assign(state.filter, { only: '', past: false, maxKm: 0, place: 'alle' }); save(false); $('dlg').close(); route(); }
});
$('dlg').addEventListener('submit', (e) => {
  if (e.target.id !== 'filterForm') return;
  e.preventDefault();
  const fd = new FormData(e.target);
  Object.assign(state.filter, { place: fd.get('place'), maxKm: +fd.get('maxKm') || 0, past: fd.get('past') === 'on' });
  save(false); $('dlg').close(); route();
  if (state.filter.maxKm) tournaments().filter((t) => !coordsOf(t) && t.city && t.end >= today()).slice(0, 25).forEach((t, i) => setTimeout(() => geocode(t.city).then(() => { if (/^#\/turniere/.test(location.hash)) route(true); }), i * 250));
});

let toastTimer;
function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Start ---------------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshRemote(); if (state.team) pushTeam(); syncSubs(); } });
route();
refreshRemote();
syncSubs();
if (state.team) pushTeam();
