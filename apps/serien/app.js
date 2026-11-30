'use strict';

/* =========================================================
   Serienmarathon-Planer
   1. Serie suchen (TVmaze-API, ohne Schlüssel) oder von Hand anlegen
   2. Anbieter wählen, Staffeln/Folgen eingrenzen
   3. Zeitplan mit Pausen berechnen
   4. Checkliste und Einkaufsliste
   5. Schauen: Fortschritt abhaken, Pausen-Timer
   Alle Daten bleiben auf dem Gerät (localStorage).
   ========================================================= */

const { providers, checklist, shopping, tips } = self.MARATHON;
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const API = 'https://api.tvmaze.com';
const uid = () => Math.random().toString(36).slice(2, 10);
const code = (e) => `S${pad(e.s)}E${pad(e.e)}`;
const hm = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`; };
const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayName = (d) => d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const strip = (html) => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim();

/* ---------------- Zustand ---------------- */
const KEY = 'serien.v1';
let state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
state.marathons = state.marathons || [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Speicher voll – bitte alte Marathons löschen'); } }
const byId = (id) => state.marathons.find((m) => m.id === id);

function defaultStart() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); // nächster Samstag
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T14:00`;
}
function newMarathon(show, episodes) {
  const first = episodes[0], last = episodes.filter((e) => e.s === first.s).pop();
  return {
    id: uid(), created: Date.now(), show, episodes,
    from: { s: first.s, e: first.e }, to: { s: last.s, e: last.e }, // Standard: erste Staffel
    provider: guessProvider(show), cost: '',
    start: defaultStart(), hoursPerDay: 6, breakEvery: 2, breakMin: 15, people: 2,
    checklist: checklist.flatMap((c) => c.items.map((t) => ({ id: uid(), cat: c.cat, text: t, done: false }))),
    bought: {}, watched: []
  };
}
function guessProvider(show) {
  const names = [show.network, show.webChannel].filter(Boolean).map((n) => n.toLowerCase());
  const word = (n, m) => new RegExp(`(^|[^a-z0-9])${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(n);
  for (const p of providers) if (p.match.some((m) => names.some((n) => word(n, m)))) return p.id;
  return '';
}

/* ---------------- Folgen & Zeitplan ---------------- */
const selected = (m) => m.episodes.filter((e) => (e.s > m.from.s || (e.s === m.from.s && e.e >= m.from.e)) && (e.s < m.to.s || (e.s === m.to.s && e.e <= m.to.e)));
const seasons = (m) => [...new Set(m.episodes.map((e) => e.s))];

/* Folgen auf Tage verteilen: jeden Tag ab derselben Uhrzeit, höchstens hoursPerDay,
   nach breakEvery Folgen eine Pause. Eine Folge, die nicht mehr in den Tag passt, kommt auf den nächsten. */
function schedule(m) {
  const eps = selected(m);
  const startAt = new Date(m.start);
  const limit = m.hoursPerDay * 60;
  const days = [];
  let dayStart = new Date(startAt), cur = new Date(startAt), used = 0, inRow = 0, day = { date: new Date(dayStart), items: [] };
  days.push(day);
  for (const ep of eps) {
    if (used > 0 && used + ep.runtime > limit) { // nächster Tag
      dayStart = new Date(dayStart); dayStart.setDate(dayStart.getDate() + 1);
      cur = new Date(dayStart); used = 0; inRow = 0;
      day = { date: new Date(dayStart), items: [] }; days.push(day);
    } else if (inRow > 0 && inRow % m.breakEvery === 0 && m.breakMin > 0) {
      const end = new Date(cur.getTime() + m.breakMin * 60000);
      day.items.push({ type: 'pause', start: new Date(cur), end, len: m.breakMin });
      cur = end; used += m.breakMin;
    }
    const end = new Date(cur.getTime() + ep.runtime * 60000);
    day.items.push({ type: 'ep', ep, start: new Date(cur), end, len: ep.runtime });
    cur = end; used += ep.runtime; inRow++;
  }
  const watchMin = eps.reduce((a, e) => a + e.runtime, 0);
  const sessionMin = days.reduce((a, d) => a + (d.items.length ? (d.items[d.items.length - 1].end - d.items[0].start) / 60000 : 0), 0);
  return { days, eps, watchMin, sessionMin, end: days.length && day.items.length ? day.items[day.items.length - 1].end : startAt };
}

function shoppingList(m, plan) {
  const hours = plan.sessionMin / 60, p = Math.max(1, m.people), nDays = plan.days.length;
  return shopping.map((s) => {
    let n = 0;
    if (s.perPH) n = Math.ceil(p * hours / s.perPH);
    if (s.perDay) n = plan.days.filter((d) => d.items.length && (d.items[d.items.length - 1].end - d.items[0].start) / 36e5 >= (s.minHours || 0)).length * p;
    if (s.perNight) n = Math.max(0, nDays - 1) * p;
    return { ...s, n };
  }).filter((s) => s.n > 0);
}

/* ---------------- TVmaze ---------------- */
async function searchShows(q) {
  const res = await fetch(`${API}/search/shows?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return (await res.json()).map((r) => r.show);
}
async function loadEpisodes(show) {
  const res = await fetch(`${API}/shows/${show.id}/episodes`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const fallback = show.averageRuntime || show.runtime || 45;
  return (await res.json()).filter((e) => e.number).map((e) => ({ id: e.id, s: e.season, e: e.number, name: e.name || `Folge ${e.number}`, runtime: e.runtime || fallback }));
}
function compactShow(s) {
  return {
    tvmaze: s.id, name: s.name, image: s.image ? s.image.medium : '', year: s.premiered ? s.premiered.slice(0, 4) : '',
    ended: s.ended ? s.ended.slice(0, 4) : '', status: s.status, genres: s.genres || [], rating: s.rating && s.rating.average,
    network: s.network ? s.network.name : '', webChannel: s.webChannel ? s.webChannel.name : '',
    summary: strip(s.summary).slice(0, 600), url: s.url || ''
  };
}

/* ---------------- Ansichten ---------------- */
function poster(show, cls = '') {
  return show.image ? `<img class="poster ${cls}" src="${esc(show.image)}" alt="" loading="lazy">` : `<span class="poster ${cls}" aria-hidden="true">📺</span>`;
}

function viewHome() {
  const list = state.marathons.slice().sort((a, b) => b.created - a.created);
  return `<div class="hero"><div class="big">🍿📺</div><h1>Dein Serienmarathon</h1>
      <p class="muted">Serie aussuchen, Anbieter klären, Zeitplan mit Pausen, Snacks und alles, was du sonst brauchst.</p></div>
    ${continueHtml()}
    <a class="btn btn-primary btn-block" href="#/neu">＋ Neuen Marathon planen</a>
    ${list.length ? `<h2 style="margin-top:20px">Deine Marathons</h2><section class="card mlist">${list.map((m) => {
      const n = selected(m).length, w = m.watched.filter((id) => selected(m).some((e) => e.id === id)).length;
      const start = new Date(m.start);
      return `<a href="#/m/${m.id}">${poster(m.show)}<div class="info"><b>${esc(m.show.name)}</b>
        <small>${n} Folgen · ab ${esc(dayName(start))}</small><div class="bar"><div style="width:${n ? w / n * 100 : 0}%"></div></div></div><span class="muted">›</span></a>`;
    }).join('')}</section>` : ''}
    ${watchlistHtml()}
    ${statsHtml()}
    <label class="btn btn-soft btn-block" style="margin:0 0 14px">📂 Marathon-Datei von Freunden öffnen<input type="file" id="mFile" accept="application/json,.json" hidden></label>
    <section class="card"><h2>💡 Marathon-Tipps</h2><ul class="small">${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>`;
}

let lastResults = [];
function viewSearch(q = '') {
  return `<a href="#/" class="small">‹ Zurück</a><h1>Serie aussuchen</h1>
    <form class="search" id="searchForm"><input name="q" placeholder="z. B. Dark, Friends, Stranger Things" value="${esc(q)}" autocomplete="off" required>
      <button class="btn btn-primary">Suchen</button></form>
    <div id="results" style="margin-top:14px"></div>
    <section class="card">
      <h2>✍️ Serie von Hand anlegen</h2>
      <p class="small muted">Falls du die Serie nicht findest oder offline bist.</p>
      <form id="manualForm">
        <label class="field">Name der Serie<input name="name" required maxlength="80"></label>
        <div class="grid2">
          <label class="field">Staffeln<input name="seasons" type="number" min="1" max="50" value="1" required></label>
          <label class="field">Folgen pro Staffel<input name="eps" type="number" min="1" max="200" value="10" required></label>
        </div>
        <label class="field" style="margin-top:12px">Minuten pro Folge<input name="min" type="number" min="5" max="240" value="45" required></label>
        <button class="btn btn-soft btn-block">Anlegen</button>
      </form>
    </section>
    <p class="muted small center">Seriendaten von <a href="https://www.tvmaze.com" target="_blank" rel="noopener">TVmaze</a> (CC BY-SA).</p>`;
}
function renderResults(list) {
  lastResults = list;
  const onWl = (s) => (state.watchlist || []).some((w) => w.tvmaze === s.id);
  $('results').innerHTML = list.length ? `<section class="card results">${list.slice(0, 15).map((s, i) => `<div class="rrow">
    <button class="r" data-pick="${i}">${poster(compactShow(s))}<span><b>${esc(s.name)}</b>
      <small>${[s.premiered && s.premiered.slice(0, 4), s.network && s.network.name, s.webChannel && s.webChannel.name, s.language].filter(Boolean).map(esc).join(' · ')}</small>
      <span class="chips">${(s.genres || []).slice(0, 3).map((g) => `<span class="chip">${esc(g)}</span>`).join('')}</span></span></button>
    <button class="wladd" data-wladd="${i}" aria-pressed="${onWl(s)}" title="Auf die Merkliste">${onWl(s) ? '📌' : '＋📌'}</button></div>`).join('')}</section>
    <p class="small muted">Tippe auf eine Serie, um sofort einen Marathon zu planen, oder merke sie dir mit 📌 für später.</p>`
    : '<p class="muted">Keine Serie gefunden. Probier den Originaltitel oder lege sie unten von Hand an.</p>';
}

function marathonTabs(m, active) {
  const tabs = [['', '🏠', 'Übersicht'], ['plan', '🗓️', 'Zeitplan'], ['liste', '✅', 'Checkliste'], ['schauen', '▶️', 'Schauen'], ['spass', '🎲', 'Spaß']];
  const bar = $('tabbar');
  bar.hidden = false;
  bar.innerHTML = tabs.map(([t, i, l]) => `<a href="#/m/${m.id}${t ? '/' + t : ''}" class="${active === t ? 'on' : ''}"><span aria-hidden="true">${i}</span>${l}</a>`).join('');
}

function viewOverview(m) {
  const plan = schedule(m);
  const prov = providers.find((p) => p.id === m.provider);
  const s = m.show;
  const listDone = m.checklist.filter((c) => c.done).length;
  const sel = plan.eps.length;
  const w = m.watched.filter((id) => plan.eps.some((e) => e.id === id)).length;
  const seas = seasons(m);
  const opt = (sx, ex, cur) => m.episodes.filter((e) => e.s === sx).map((e) => `<option value="${e.e}" ${e.e === cur ? 'selected' : ''}>Folge ${e.e}</option>`).join('');
  return `<a href="#/" class="small">‹ Alle Marathons</a>
    <section class="card show">${poster(s, 'lg')}<div>
      <h1>${esc(s.name)}</h1>
      <p class="small muted">${[s.year && (s.ended && s.ended !== s.year ? `${s.year}–${s.ended}` : s.year), s.network || s.webChannel, s.rating ? `★ ${s.rating}` : ''].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="chips">${s.genres.map((g) => `<span class="chip">${esc(g)}</span>`).join('')}</div>
    </div></section>
    ${s.summary ? `<p class="summary">${esc(s.summary)}</p>` : ''}

    <section class="card">
      <div class="kpis">
        <div class="kpi"><b>${sel}</b><span>Folgen</span></div>
        <div class="kpi"><b>${hm(plan.watchMin)}</b><span>reine Laufzeit</span></div>
        <div class="kpi"><b>${plan.days.length}</b><span>${plan.days.length === 1 ? 'Tag' : 'Tage'}</span></div>
      </div>
      <p class="small muted" style="margin:10px 0 0">Fertig voraussichtlich am <b>${esc(dayName(plan.end))}</b> um ${clock(plan.end)} Uhr.</p>
    </section>

    <section class="card">
      <h2>1 · Welche Folgen?</h2>
      <div class="grid2">
        <label class="field">Von Staffel<select data-set="fromS">${seas.map((x) => `<option ${x === m.from.s ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="field">Folge<select data-set="fromE">${opt(m.from.s, 0, m.from.e)}</select></label>
        <label class="field">Bis Staffel<select data-set="toS">${seas.map((x) => `<option ${x === m.to.s ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="field">Folge<select data-set="toE">${opt(m.to.s, 0, m.to.e)}</select></label>
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn btn-soft btn-sm" data-range="s1">Staffel ${m.from.s}</button>
        <button class="btn btn-soft btn-sm" data-range="all">Alle ${m.episodes.length} Folgen</button>
      </div>
    </section>

    ${infoCard(m)}
    <section class="card">
      <h2>2 · Anbieter & Kosten</h2>
      ${!s.tvmaze && (s.network || s.webChannel) ? `<p class="small muted">Ursprünglich bei: ${esc([s.network, s.webChannel].filter(Boolean).join(', '))}. In Deutschland kann die Serie woanders laufen.</p>` : ''}
      <p class="small muted">Bei welchem Anbieter schaust du?</p>
      <div class="providers">${providers.map((p) => `<button class="prov" data-prov="${p.id}" aria-pressed="${m.provider === p.id}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</button>`).join('')}</div>
      ${s.tvmaze ? '' : `<p class="small" style="margin:10px 0"><a href="https://www.justwatch.com/de/Suche?q=${encodeURIComponent(s.name)}" target="_blank" rel="noopener">🔎 Auf JustWatch nachsehen, wo „${esc(s.name)}“ gerade läuft</a></p>`}
      <label class="field">Abo-Kosten pro Monat (optional)<input type="number" inputmode="decimal" min="0" step="0.01" data-set="cost" value="${esc(m.cost)}" placeholder="z. B. 9,99"></label>
      ${prov && m.cost ? `<p class="small muted" style="margin:0">Tipp: Viele Abos sind monatlich kündbar. Wenn du nur für diesen Marathon abschließt, denk ans Kündigen – die Checkliste erinnert dich.</p>` : ''}
    </section>

    <section class="card">
      <h2>3 · Weiter planen</h2>
      <div class="steps">
        <a class="step ${sel ? 'ok' : ''}" href="#/m/${m.id}/plan"><span class="n">🗓️</span><span>Zeitplan & Pausen<small>${plan.days.length} ${plan.days.length === 1 ? 'Tag' : 'Tage'}, ${m.people} ${m.people === 1 ? 'Person' : 'Personen'}</small></span></a>
        <a class="step ${listDone === m.checklist.length ? 'ok' : ''}" href="#/m/${m.id}/liste"><span class="n">✅</span><span>Checkliste & Einkauf<small>${listDone} von ${m.checklist.length} erledigt</small></span></a>
        <a class="step ${w === sel && sel ? 'ok' : ''}" href="#/m/${m.id}/schauen"><span class="n">▶️</span><span>Los geht’s!<small>${w} von ${sel} Folgen geschaut</small></span></a>
      </div>
    </section>
    ${friendsCard(m)}
    <button class="btn btn-danger btn-block" data-action="delete">Marathon löschen</button>`;
}

function viewPlan(m) {
  const plan = schedule(m);
  const w = new Set(m.watched);
  return `<h1>🗓️ Zeitplan</h1>
    <section class="card">
      <label class="field">Start<input type="datetime-local" data-set="start" value="${esc(m.start)}"></label>
      <div class="grid2">
        <label class="field">Stunden pro Tag<select data-set="hoursPerDay">${[2, 3, 4, 5, 6, 8, 10, 12].map((h) => `<option value="${h}" ${m.hoursPerDay === h ? 'selected' : ''}>${h} Std.</option>`).join('')}</select></label>
        <label class="field">Personen<select data-set="people">${[1, 2, 3, 4, 5, 6, 8, 10].map((h) => `<option value="${h}" ${m.people === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
        <label class="field">Pause nach<select data-set="breakEvery">${[1, 2, 3, 4, 5].map((h) => `<option value="${h}" ${m.breakEvery === h ? 'selected' : ''}>${h} ${h === 1 ? 'Folge' : 'Folgen'}</option>`).join('')}</select></label>
        <label class="field">Pausenlänge<select data-set="breakMin">${[0, 5, 10, 15, 20, 30, 45, 60].map((h) => `<option value="${h}" ${m.breakMin === h ? 'selected' : ''}>${h ? h + ' Min.' : 'keine'}</option>`).join('')}</select></label>
      </div>
    </section>
    <section class="card">
      <div class="kpis">
        <div class="kpi"><b>${plan.eps.length}</b><span>Folgen</span></div>
        <div class="kpi"><b>${hm(plan.watchMin)}</b><span>Laufzeit</span></div>
        <div class="kpi"><b>${hm(plan.sessionMin)}</b><span>mit Pausen</span></div>
      </div>
    </section>
    ${plan.days.map((d, i) => `<section class="card day">
      <h3>Tag ${i + 1} · ${esc(dayName(d.date))}</h3>
      <p class="small muted">${d.items.length ? `${clock(d.items[0].start)} bis ${clock(d.items[d.items.length - 1].end)} Uhr · ${d.items.filter((x) => x.type === 'ep').length} Folgen` : ''}</p>
      ${d.items.map((it) => it.type === 'pause'
        ? `<div class="slot pause"><span class="t">${clock(it.start)}</span><span>☕ Pause – aufstehen, trinken, lüften</span><span class="len">${it.len} Min.</span></div>`
        : `<div class="slot ${w.has(it.ep.id) ? 'done' : ''}"><span class="t">${clock(it.start)}</span><span><b>${code(it.ep)}</b> ${esc(it.ep.name)}</span><span class="len">${it.len} Min.</span></div>`).join('')}
    </section>`).join('')}
    ${plan.days.length > 1 ? '<p class="small muted center">Jeder Tag beginnt zur selben Uhrzeit wie der Start.</p>' : ''}`;
}

function viewList(m) {
  const plan = schedule(m);
  const shop = shoppingList(m, plan);
  const cats = [...new Set(m.checklist.map((c) => c.cat))];
  const done = m.checklist.filter((c) => c.done).length;
  return `<h1>✅ Checkliste</h1>
    <p class="muted small">${done} von ${m.checklist.length} erledigt</p>
    <section class="card">
      <h2>🛒 Einkaufsliste <span class="muted small">für ${m.people} ${m.people === 1 ? 'Person' : 'Personen'}, ${hm(plan.sessionMin)}</span></h2>
      ${shop.map((s) => `<label class="item ${m.bought[s.id] ? 'done' : ''}"><input type="checkbox" data-buy="${s.id}" ${m.bought[s.id] ? 'checked' : ''}>
        <span>${esc(s.text)}</span><span class="qty">${s.n} ${esc(s.unit)}</span></label>`).join('')}
      <p class="small muted" style="margin:8px 0 0">Grobe Richtwerte, die sich an Personen und Dauer anpassen. Ändere die Personenzahl im Zeitplan.</p>
    </section>
    ${cats.map((cat) => `<section class="card cat"><h2>${esc(cat)}</h2>
      ${m.checklist.filter((c) => c.cat === cat).map((c) => `<div class="item ${c.done ? 'done' : ''}">
        <input type="checkbox" data-check="${c.id}" ${c.done ? 'checked' : ''} aria-label="${esc(c.text)}"><span>${esc(c.text)}</span>
        <button class="x" data-remove="${c.id}" aria-label="Entfernen">✕</button></div>`).join('')}
      <form class="add" data-cat="${esc(cat)}"><input name="t" placeholder="Eigener Punkt …" maxlength="120"><button class="btn btn-soft btn-sm">＋</button></form>
    </section>`).join('')}`;
}

let pause = null; // { until, timer }
function viewWatch(m) {
  const eps = selected(m);
  const w = new Set(m.watched);
  const next = eps.find((e) => !w.has(e.id));
  const n = eps.filter((e) => w.has(e.id)).length;
  const restMin = eps.filter((e) => !w.has(e.id)).reduce((a, e) => a + e.runtime, 0);
  const pauseCard = pause && pause.until > Date.now()
    ? `<section class="card pausecard"><p class="muted">☕ Pause</p><div class="clock" id="pauseClock">${pauseLeft()}</div>
        <p class="small">Steh auf, streck dich, trink etwas und schau aus dem Fenster.</p>
        <button class="btn btn-soft btn-sm" data-action="endpause">Pause beenden</button></section>` : '';
  const bySeason = seasons(m).map((s) => [s, eps.filter((e) => e.s === s)]).filter(([, l]) => l.length);
  return `${pauseCard}
    ${next ? `<section class="card now">
        <div class="ep">${code(next)} · ${next.runtime} MIN.</div>
        <h2>${esc(next.name)}</h2>
        <p class="small muted">${n} von ${eps.length} geschaut · noch ${hm(restMin)}</p>
        <div class="bar" style="margin:10px 0 16px"><div style="width:${eps.length ? n / eps.length * 100 : 0}%"></div></div>
        <button class="btn btn-primary btn-block" data-watch="${next.id}">✓ Folge geschaut</button>
      </section>`
    : `<section class="card now"><div style="font-size:3rem">🏆</div><h2>Marathon geschafft!</h2>
        <p class="small muted">Alle ${eps.length} Folgen von „${esc(m.show.name)}“ geschaut. Glückwunsch!</p>
        <a class="btn btn-soft btn-block" href="#/m/${m.id}/liste">Zur Checkliste „Danach“</a></section>`}
    <section class="card eplist"><h2>Alle Folgen</h2>
      ${bySeason.map(([s, list]) => `<div class="s">Staffel ${s}</div>${list.map((e) => `<label class="item ${w.has(e.id) ? 'done' : ''}">
        <input type="checkbox" data-toggle="${e.id}" ${w.has(e.id) ? 'checked' : ''}><span><b>${code(e)}</b> ${esc(e.name)}</span><span class="muted small">${e.runtime}′</span></label>`).join('')}`).join('')}
    </section>`;
}
function pauseLeft() {
  const s = Math.max(0, Math.round((pause.until - Date.now()) / 1000));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}
function startPause(min) {
  clearInterval(pause && pause.timer);
  pause = { until: Date.now() + min * 60000 };
  pause.timer = setInterval(() => {
    const el = $('pauseClock');
    if (pause.until <= Date.now()) {
      clearInterval(pause.timer); pause = null;
      toast('Pause vorbei – weiter geht’s! ▶️');
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      route();
    } else if (el) el.textContent = pauseLeft();
  }, 1000);
}

/* ---------------- Router ---------------- */
let current = null;
function route() {
  const [page, id, sub] = location.hash.replace(/^#\/?/, '').split('/');
  $('tabbar').hidden = true;
  current = null;
  if (page === 'neu') { view.innerHTML = viewSearch(); return; }
  if (page === 'zusammen' && id) { view.innerHTML = viewTogether(id); return; }
  if (page === 'm' && byId(id)) {
    const m = byId(id);
    current = m;
    marathonTabs(m, sub || '');
    view.innerHTML = sub === 'plan' ? viewPlan(m) : sub === 'liste' ? viewList(m) : sub === 'schauen' ? viewWatch(m) : sub === 'spass' ? viewFun(m) : viewOverview(m);
    return;
  }
  view.innerHTML = viewHome();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
view.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  if (f.id === 'searchForm') {
    const q = new FormData(f).get('q').trim();
    $('results').innerHTML = '<p class="muted">Suche …</p>';
    try { renderResults(await searchShows(q)); } catch { $('results').innerHTML = '<p class="muted">Die Suche hat nicht geklappt. Bist du online? Du kannst die Serie auch unten von Hand anlegen.</p>'; }
  } else if (f.id === 'manualForm') {
    const d = new FormData(f);
    const eps = [];
    for (let s = 1; s <= +d.get('seasons'); s++) for (let e = 1; e <= +d.get('eps'); e++) eps.push({ id: `${s}-${e}`, s, e, name: `Folge ${e}`, runtime: +d.get('min') });
    const show = { tvmaze: null, name: d.get('name').trim(), image: '', year: '', ended: '', genres: [], network: '', webChannel: '', summary: '', url: '' };
    const m = newMarathon(show, eps);
    state.marathons.push(m); save();
    location.hash = `#/m/${m.id}`;
  } else if (f.classList.contains('add') && current) {
    const t = new FormData(f).get('t').trim();
    if (!t) return;
    current.checklist.push({ id: uid(), cat: f.dataset.cat, text: t, done: false });
    save(); route();
  }
});

view.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const m = current;
  if (t.dataset.accept) {
    t.disabled = true; t.textContent = 'Wird übernommen …';
    try { const r = await receiveShared(JSON.parse(b64d(t.dataset.accept))); toast(r.created ? 'Marathon übernommen' : 'Fortschritt aktualisiert'); location.hash = `#/m/${r.m.id}`; }
    catch { toast('Das hat nicht geklappt. Bist du online?'); t.disabled = false; t.textContent = 'Nochmal versuchen'; }
    return;
  }
  if (t.dataset.wladd !== undefined) {
    const sh = lastResults[+t.dataset.wladd];
    state.watchlist = state.watchlist || [];
    if (state.watchlist.some((w) => w.tvmaze === sh.id)) state.watchlist = state.watchlist.filter((w) => w.tvmaze !== sh.id);
    else { state.watchlist.push({ ...compactShow(sh), rt: sh.averageRuntime || sh.runtime || 45 }); toast('Auf der Merkliste'); }
    save(); renderResults(lastResults); return;
  }
  if (t.dataset.wldel !== undefined) { state.watchlist.splice(+t.dataset.wldel, 1); save(); route(); return; }
  if (t.dataset.wlplan !== undefined) {
    const w = state.watchlist[+t.dataset.wlplan];
    t.disabled = true;
    try {
      const eps = await loadEpisodes({ id: w.tvmaze, averageRuntime: w.rt });
      const { rt, ...show } = w;
      const mm = newMarathon(show, eps);
      state.marathons.push(mm); state.watchlist.splice(+t.dataset.wlplan, 1); save();
      location.hash = `#/m/${mm.id}`;
    } catch { toast('Folgen konnten nicht geladen werden. Bist du online?'); t.disabled = false; }
    return;
  }
  if (t.dataset.pick !== undefined) {
    const s = lastResults[+t.dataset.pick];
    t.disabled = true;
    try {
      const eps = await loadEpisodes(s);
      if (!eps.length) { toast('Für diese Serie sind keine Folgen hinterlegt'); t.disabled = false; return; }
      const mm = newMarathon(compactShow(s), eps);
      state.marathons.push(mm); save();
      location.hash = `#/m/${mm.id}`;
    } catch { toast('Folgen konnten nicht geladen werden'); t.disabled = false; }
    return;
  }
  if (!m) return;
  if (t.dataset.action === 'refresh') { t.disabled = true; await refreshInfo(m, true); route(); return; }
  if (t.dataset.action === 'share') { shareMarathon(m, 'link'); return; }
  if (t.dataset.action === 'sharefile') { shareMarathon(m, 'file'); return; }
  if (t.dataset.recipe) { recipeOpen = recipeOpen === t.dataset.recipe ? null : t.dataset.recipe; route(); return; }
  if (t.dataset.recipeShop) { recipeToChecklist(m, t.dataset.recipeShop); return; }
  if (t.dataset.bingo) { bingoTap(m, +t.dataset.bingo); const y = window.scrollY; route(); window.scrollTo(0, y); return; }
  if (t.dataset.action === 'bingo-new') { m.bingo = { seed: Math.floor(Math.random() * 1e9), marks: [], wins: 0 }; save(); route(); return; }
  if (t.dataset.action === 'bingo-clear') { m.bingo.marks = []; save(); route(); return; }
  if (t.dataset.prov) { m.provider = m.provider === t.dataset.prov ? '' : t.dataset.prov; save(); route(); }
  else if (t.dataset.range === 's1') { const l = m.episodes.filter((e) => e.s === m.from.s); m.from = { s: l[0].s, e: l[0].e }; m.to = { s: l[l.length - 1].s, e: l[l.length - 1].e }; save(); route(); }
  else if (t.dataset.range === 'all') { const l = m.episodes; m.from = { s: l[0].s, e: l[0].e }; m.to = { s: l[l.length - 1].s, e: l[l.length - 1].e }; save(); route(); }
  else if (t.dataset.remove) { m.checklist = m.checklist.filter((c) => c.id !== t.dataset.remove); save(); route(); }
  else if (t.dataset.watch) {
    m.watched.push(+t.dataset.watch || t.dataset.watch);
    m.lastWatch = Date.now();
    save();
    const eps = selected(m), n = eps.filter((e) => m.watched.includes(e.id)).length;
    if (n < eps.length && m.breakMin > 0 && n % m.breakEvery === 0) startPause(m.breakMin);
    route();
  } else if (t.dataset.action === 'endpause') { clearInterval(pause.timer); pause = null; route(); }
  else if (t.dataset.action === 'delete') {
    if (!confirm(`Marathon „${m.show.name}“ löschen?`)) return;
    state.marathons = state.marathons.filter((x) => x.id !== m.id); save(); location.hash = '#/';
  }
});

view.addEventListener('change', async (ev) => {
  if (ev.target.id === 'mFile' && ev.target.files[0]) {
    try {
      const j = JSON.parse(await ev.target.files[0].text());
      if (j.app !== 'serienmarathon') throw new Error();
      const r = await receiveShared(j);
      toast(r.created ? 'Marathon übernommen' : 'Fortschritt aktualisiert'); location.hash = `#/m/${r.m.id}`;
    } catch { toast('Die Datei konnte nicht gelesen werden'); }
    return;
  }
  const m = current;
  if (!m) return;
  const t = ev.target;
  const k = t.dataset.set;
  if (k) {
    if (k === 'fromS' || k === 'toS') {
      const s = +t.value, l = m.episodes.filter((e) => e.s === s);
      if (k === 'fromS') m.from = { s, e: l[0].e }; else m.to = { s, e: l[l.length - 1].e };
    } else if (k === 'fromE') m.from.e = +t.value;
    else if (k === 'toE') m.to.e = +t.value;
    else if (k === 'start') { if (t.value) m.start = t.value; }
    else if (k === 'cost') m.cost = t.value;
    else m[k] = +t.value;
    // Reihenfolge absichern: "bis" nicht vor "von"
    if (m.to.s < m.from.s || (m.to.s === m.from.s && m.to.e < m.from.e)) m.to = { ...m.from };
    save();
    if (k !== 'cost') route();
    return;
  }
  if (t.dataset.check) { const c = m.checklist.find((x) => x.id === t.dataset.check); c.done = t.checked; save(); t.closest('.item').classList.toggle('done', t.checked); }
  if (t.dataset.buy) { m.bought[t.dataset.buy] = t.checked; save(); t.closest('.item').classList.toggle('done', t.checked); }
  if (t.dataset.toggle) {
    const id = isNaN(+t.dataset.toggle) ? t.dataset.toggle : +t.dataset.toggle;
    m.watched = t.checked ? [...new Set([...m.watched, id])] : m.watched.filter((x) => x !== id);
    if (t.checked) m.lastWatch = Date.now();
    save(); route();
  }
});

let toastTimer;
function toast(text, ms = 2600) {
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
