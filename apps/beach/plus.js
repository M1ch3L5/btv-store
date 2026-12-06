'use strict';

/* =========================================================
   Beachplaner – weitere Bereiche
   Saisonplanung, Ergebnisse, Training, Winter, Rangliste, Packliste, Regeln,
   Team & Verein, Einstellungen, Sicherung.
   Wird vor app.js geladen; nutzt dessen Funktionen erst beim Aufruf.
   ========================================================= */

let seasonYear = new Date().getFullYear();
let resultYear = new Date().getFullYear();
let trainTab = 'log', libSeason = new Date().getMonth() >= 9 || new Date().getMonth() <= 2 ? 'w' : 's';
let rankList = 'women';
const PLANNED = ['interessiert', 'angemeldet', 'bestaetigt'];
const seasonOf = (y) => (state.season[y] = state.season[y] || { goals: [], rest: [], targetRank: null });

/* ---------------- Saison ---------------- */
function plannedIn(y) {
  return tournaments().filter((t) => t.date.startsWith(String(y)) && PLANNED.includes((state.entries[t.id] || {}).status));
}
function streaks(list, max) {
  const weeks = [...new Set(list.map((t) => kw(t.date)))].sort((a, b) => a - b);
  const runs = []; let run = [];
  for (const w of weeks) { if (run.length && w === run[run.length - 1] + 1) run.push(w); else { if (run.length) runs.push(run); run = [w]; } }
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > max);
}
function costOf(t) { const e = state.entries[t.id] || {}; const fee = e.fee != null ? e.fee : t.fee; return { fee: fee || 0, travel: e.travel || 0, hotel: e.hotel || 0 }; }
function viewSeason() {
  const y = seasonYear, S = seasonOf(y), t0 = today();
  const list = plannedIn(y);
  const max = state.settings.maxStreak || 3;
  const over = streaks(list, max);
  const overWeeks = new Set(over.flat());
  const tw = {}; list.forEach((t) => { tw[kw(t.date)] = (tw[kw(t.date)] || 0) + 1; });
  const restHits = list.filter((t) => S.rest.includes(kw(t.date)));
  const nowW = y === new Date().getFullYear() ? kw(t0) : -1;
  const costs = list.map((t) => ({ t, ...costOf(t) }));
  const sum = (arr, k) => arr.reduce((a, c) => a + c[k], 0);
  const spent = costs.filter((c) => c.t.end < t0 && (state.entries[c.t.id] || {}).status !== 'abgesagt');
  const pts = tournaments().filter((t) => t.date.startsWith(String(y)) && (state.entries[t.id] || {}).points).map((t) => ({ t, p: state.entries[t.id].points }));
  const me = state.rank.me;
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:6px 0">📈 Saison ${y}</h1>
      <span style="display:flex;gap:6px"><button class="icon-btn" data-year="-1" aria-label="Vorheriges Jahr">‹</button><button class="icon-btn" data-year="1" aria-label="Nächstes Jahr">›</button></span></div>
    <div class="kpis"><div class="kpi"><b>${list.length}</b><span>geplante Turniere</span></div><div class="kpi"><b>${list.filter((t) => ['angemeldet', 'bestaetigt'].includes(state.entries[t.id].status)).length}</b><span>angemeldet</span></div><div class="kpi"><b>${euro(sum(costs, 'fee') + sum(costs, 'travel') + sum(costs, 'hotel'))}</b><span>Kosten geplant</span></div></div>
    <section class="card"><h2>🎯 Saisonziele</h2>
      ${S.goals.map((g) => `<div class="goalrow ${g.done ? 'done' : ''}"><input type="checkbox" data-goal="${g.id}" ${g.done ? 'checked' : ''} style="width:20px;height:20px"><span>${esc(g.text)}</span><button class="icon-btn" data-goaldel="${g.id}" aria-label="Ziel löschen">✕</button></div>`).join('') || '<p class="small muted">Zum Beispiel: „Unter die Top 50 der WVV-Rangliste“, „Qualifikation Westdeutsche Meisterschaft“, „3 A-Turniere spielen“.</p>'}
      <form id="goalForm" style="display:flex;gap:8px;margin-top:8px"><input class="inp" name="text" placeholder="Neues Ziel" style="margin:0" required><button class="btn btn-primary">＋</button></form>
      <div class="grid2" style="margin-top:12px"><label class="field">Ziel-Rang (WVV)<input type="number" min="1" id="targetRank" value="${S.targetRank || ''}" placeholder="z. B. 50"></label>
        <div class="field">Aktuell<div style="margin-top:12px;font-weight:700">${me && me.wvvRank ? `Platz ${me.wvvRank} · ${me.wvvScore} Pkt.` : '<a href="#/rangliste">Profil verbinden</a>'}</div></div></div>
      ${S.targetRank && me && me.wvvRank ? `<p class="small ${me.wvvRank <= S.targetRank ? '' : 'muted'}">${me.wvvRank <= S.targetRank ? '🎉 Ziel-Rang erreicht!' : `Noch ${me.wvvRank - S.targetRank} Plätze bis zum Ziel.`}</p>` : ''}
    </section>
    <section class="card ${over.length || restHits.length ? 'warnbox' : ''}"><h2>🗓️ Saisonplan & Belastung</h2>
      <p class="small muted">Jedes Kästchen ist eine Kalenderwoche. Tippe eine Woche an, um sie als Regenerationswoche zu markieren.</p>
      <div class="weeks">${Array.from({ length: 52 }, (_, i) => { const w = i + 1; return `<i class="${tw[w] ? (tw[w] > 1 ? 't2' : 't1') : ''} ${S.rest.includes(w) ? 'rest' : ''} ${overWeeks.has(w) ? 'over' : ''} ${w === nowW ? 'now' : ''}" data-week="${w}" title="KW ${w}${tw[w] ? `: ${tw[w]} Turnier(e)` : ''}${S.rest.includes(w) ? ' · Pause' : ''}" role="button" aria-label="KW ${w}"></i>`; }).join('')}</div>
      <div class="legend"><span><i style="background:var(--brand)"></i>Turnier</span><span><i style="background:var(--sun)"></i>2+ Turniere</span><span><i style="background:color-mix(in srgb,var(--green) 45%,var(--surface))"></i>Pause</span><span><i style="outline:2px solid var(--red);outline-offset:-2px"></i>zu viele hintereinander</span></div>
      ${over.map((r) => `<p class="small" style="color:var(--red);margin:8px 0 0">⚠️ ${r.length} Turnierwochen hintereinander (KW ${r[0]}–${r[r.length - 1]}). Plane danach eine Pause ein.</p>`).join('')}
      ${restHits.map((t) => `<p class="small" style="color:var(--red);margin:6px 0 0">⚠️ „${esc(tTitle(t))}“ liegt in deiner Pause (KW ${kw(t.date)}).</p>`).join('')}
      <div class="rows" style="margin-top:10px">${list.map((t) => `<a class="r" href="#/t/${encodeURIComponent(t.id)}" style="text-decoration:none;color:inherit"><span>${esc(tTitle(t))}<small>KW ${kw(t.date)} · ${fmtDate(t.date)} · ${esc(t.cat)}</small></span><span>${B.status[state.entries[t.id].status].icon}</span></a>`).join('') || '<p class="small muted">Noch nichts geplant. Setze bei Turnieren den Status „Interessiert“ oder „Angemeldet“.</p>'}</div>
    </section>
    <section class="card"><h2>💶 Kosten</h2>
      <table class="tab"><thead><tr><th>Turnier</th><th class="n">Start</th><th class="n">Fahrt</th><th class="n">Hotel</th></tr></thead><tbody>
        ${costs.map((c) => `<tr><td>${esc(tTitle(c.t))}</td><td class="n">${c.fee ? euro(c.fee) : '–'}</td><td class="n">${c.travel ? euro(c.travel) : '–'}</td><td class="n">${c.hotel ? euro(c.hotel) : '–'}</td></tr>`).join('')}
        <tr><td><b>Summe</b></td><td class="n"><b>${euro(sum(costs, 'fee'))}</b></td><td class="n"><b>${euro(sum(costs, 'travel'))}</b></td><td class="n"><b>${euro(sum(costs, 'hotel'))}</b></td></tr></tbody></table>
      <p class="small muted" style="margin:8px 0 0">Davon schon ausgegeben: ${euro(sum(spent, 'fee') + sum(spent, 'travel') + sum(spent, 'hotel'))}. Startgelder aus dem WVV-Portal werden automatisch übernommen; Fahrt und Hotel trägst du beim Turnier ein.</p>
    </section>
    <section class="card"><h2>🏅 Ranglistenpunkte</h2>
      ${pts.length ? `<div class="rows">${pts.map((x) => `<div class="r"><span>${esc(tTitle(x.t))}<small>${fmtDate(x.t.date)}</small></span><b>${x.p}</b></div>`).join('')}<div class="r"><span><b>Summe ${y}</b></span><b>${pts.reduce((a, x) => a + x.p, 0)}</b></div></div>` : '<p class="small muted">Trag nach Turnieren die erspielten Ranglistenpunkte beim Ergebnis ein.</p>'}
      ${spark(state.rank.history.filter((h) => h.date.startsWith(String(y))))}
    </section>`;
}
function spark(hist) {
  const h = hist.filter((x) => x.wvvScore != null);
  if (h.length < 2) return h.length ? `<p class="small muted">WVV-Punkte am ${fmtDate(h[0].date)}: ${h[0].wvvScore}. Der Verlauf erscheint, sobald mehr Werte da sind.</p>` : '';
  const W = 320, H = 90, min = Math.min(...h.map((x) => x.wvvScore)), max = Math.max(...h.map((x) => x.wvvScore)), rng = max - min || 1;
  const x = (i) => 10 + i * (W - 20) / (h.length - 1), y = (v) => H - 14 - (v - min) / rng * (H - 28);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf der WVV-Punkte"><path d="${h.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.wvvScore).toFixed(1)}`).join('')}"/>${h.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.wvvScore)}" r="3"/>`).join('')}
    <text x="10" y="${H - 2}">${fmtDate(h[0].date, { day: 'numeric', month: 'short' })}</text><text x="${W - 10}" y="${H - 2}" text-anchor="end">${fmtDate(h[h.length - 1].date, { day: 'numeric', month: 'short' })} · ${h[h.length - 1].wvvScore} Pkt.</text></svg>`;
}

/* ---------------- Ergebnisse ---------------- */
function viewResults() {
  const y = resultYear, t0 = today();
  const done = tournaments().filter((t) => t.date.startsWith(String(y)) && t.end < t0 && ((state.entries[t.id] || {}).result || ['angemeldet', 'bestaetigt'].includes((state.entries[t.id] || {}).status)));
  const withRes = done.filter((t) => state.entries[t.id].result && state.entries[t.id].result.place);
  const sum = (k) => withRes.reduce((a, t) => a + (state.entries[t.id].result[k] || 0), 0);
  const w = sum('wins'), l = sum('losses'), sw = sum('sw'), sl = sum('sl');
  const avg = withRes.length ? withRes.reduce((a, t) => a + state.entries[t.id].result.place, 0) / withRes.length : null;
  const best = withRes.length ? Math.min(...withRes.map((t) => state.entries[t.id].result.place)) : null;
  const podium = withRes.filter((t) => state.entries[t.id].result.place <= 3).length;
  const byPartner = {};
  for (const t of withRes) { const e = state.entries[t.id], p = e.partner || 'ohne Angabe'; const o = byPartner[p] = byPartner[p] || { n: 0, w: 0, l: 0, places: [] }; o.n++; o.w += e.result.wins || 0; o.l += e.result.losses || 0; o.places.push(e.result.place); }
  const open = done.filter((t) => !(state.entries[t.id].result && state.entries[t.id].result.place));
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:6px 0">🏆 Ergebnisse ${y}</h1>
      <span style="display:flex;gap:6px"><button class="icon-btn" data-ryear="-1" aria-label="Vorheriges Jahr">‹</button><button class="icon-btn" data-ryear="1" aria-label="Nächstes Jahr">›</button></span></div>
    <div class="kpis"><div class="kpi"><b>${withRes.length}</b><span>Turniere</span></div><div class="kpi"><b>${best ? best + '.' : '–'}</b><span>beste Platzierung</span></div><div class="kpi"><b>${podium}</b><span>Podestplätze</span></div></div>
    <div class="kpis"><div class="kpi"><b>${avg ? avg.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : '–'}</b><span>Ø Platz</span></div><div class="kpi"><b>${w}:${l}</b><span>Spiele${w + l ? ` · ${Math.round(w / (w + l) * 100)} %` : ''}</span></div><div class="kpi"><b>${sw}:${sl}</b><span>Sätze</span></div></div>
    ${open.length ? `<section class="card warnbox"><h2>Ergebnis nachtragen</h2>${open.map((t) => `<a class="tcard" href="#/t/${encodeURIComponent(t.id)}" style="--c:${catColor(t)};box-shadow:none"><span class="body"><b>${esc(tTitle(t))}</b><span class="meta">${fmtDate(t.date)} · ${esc(t.cat)}</span></span><span class="side">✏️</span></a>`).join('')}</section>` : ''}
    <section class="card"><h2>Turniere</h2>${withRes.length ? `<div class="rows">${withRes.slice().reverse().map((t) => { const e = state.entries[t.id], r = e.result; return `<a class="r" href="#/t/${encodeURIComponent(t.id)}" style="text-decoration:none;color:inherit"><span>${r.place <= 3 ? ['🥇', '🥈', '🥉'][r.place - 1] + ' ' : ''}${esc(tTitle(t))}<small>${fmtDate(t.date)} · ${esc(t.cat)}${e.partner ? ' · mit ' + esc(e.partner) : ''}${r.wins != null ? ` · ${r.wins}:${r.losses ?? 0} Spiele` : ''}</small></span><b>${r.place}.${r.of ? `<small style="display:inline;font-weight:400"> /${r.of}</small>` : ''}</b></a>`; }).join('')}</div>` : '<p class="small muted">Noch keine Ergebnisse. Öffne ein vergangenes Turnier und trag deine Platzierung ein.</p>'}</section>
    ${Object.keys(byPartner).length ? `<section class="card"><h2>👫 Nach Partner·in</h2><table class="tab"><thead><tr><th>Partner·in</th><th class="n">Turniere</th><th class="n">Spiele</th><th class="n">Ø Platz</th></tr></thead><tbody>${Object.entries(byPartner).sort((a, b) => b[1].n - a[1].n).map(([p, o]) => `<tr><td>${esc(p)}</td><td class="n">${o.n}</td><td class="n">${o.w}:${o.l}</td><td class="n">${(o.places.reduce((a, b) => a + b, 0) / o.places.length).toLocaleString('de-DE', { maximumFractionDigits: 1 })}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
}

/* ---------------- Training ---------------- */
function viewTraining() {
  const t0 = today();
  const mon = addDays(t0, -((parse(t0).getDay() + 6) % 7));
  const week = state.training.filter((s) => s.date >= mon && s.date <= addDays(mon, 6) && s.done);
  const mins = week.reduce((a, s) => a + (s.min || 0), 0);
  const last4 = state.training.filter((s) => s.done && s.date > addDays(t0, -28));
  const list = state.training.slice().sort((a, b) => b.date.localeCompare(a.date));
  const exById = Object.fromEntries(B.exercises.map((x) => [x.id, x]));
  const body = trainTab === 'log'
    ? `<div class="kpis"><div class="kpi"><b>${week.length}</b><span>Einheiten diese Woche</span></div><div class="kpi"><b>${mins}</b><span>Minuten diese Woche</span></div><div class="kpi"><b>${(last4.length / 4).toLocaleString('de-DE', { maximumFractionDigits: 1 })}</b><span>Ø pro Woche (4 Wo.)</span></div></div>
      <button class="btn btn-primary btn-block" data-action="train-new" style="margin-bottom:12px">＋ Einheit eintragen oder planen</button>
      <section class="card">${list.length ? list.map((s) => `<div class="session ${s.done ? '' : 'plan'}"><span style="font-size:1.4rem">${(B.trainTypes[s.type] || '🏐').split(' ')[0]}</span><span class="t"><b>${esc((B.trainTypes[s.type] || s.type).replace(/^\S+ /, ''))} · ${s.min || '?'} Min.</b><small>${fmtDate(s.date)}${s.rpe ? ` · Intensität ${s.rpe}/10` : ''}${s.ex && s.ex.length ? ' · ' + s.ex.map((x) => esc((exById[x] || {}).name || x)).join(', ') : ''}${s.note ? ' · ' + esc(s.note) : ''}</small></span>
        ${s.done ? '' : `<button class="btn btn-sm" data-train-done="${s.id}">✓</button>`}<button class="icon-btn" data-train-edit="${s.id}" aria-label="Bearbeiten">✏️</button></div>`).join('') : '<p class="small muted">Noch keine Einheiten. Trag dein Training ein oder plane die nächste Einheit.</p>'}</section>`
    : `<div class="seg" role="group" aria-label="Saison"><button data-libseason="s" aria-pressed="${libSeason === 's'}">☀️ Sommer (Sand)</button><button data-libseason="w" aria-pressed="${libSeason === 'w'}">❄️ Winter (Halle)</button></div>
      <section class="card">${Object.entries(B.trainTypes).map(([k, l]) => { const ex = B.exercises.filter((x) => x.type === k && x.season.includes(libSeason)); return ex.length ? `<h3 style="margin-top:6px">${l}</h3>${ex.map((x) => `<div class="ex"><h3><span>${esc(x.name)}</span><span class="small muted">${x.min} Min.</span></h3><p>${esc(x.text)}</p></div>`).join('')}` : ''; }).join('')}</section>`;
  return `<h1>🏋️ Training</h1><div class="seg" role="group" aria-label="Ansicht"><button data-traintab="log" aria-pressed="${trainTab === 'log'}">Protokoll & Plan</button><button data-traintab="lib" aria-pressed="${trainTab === 'lib'}">Übungen</button></div>${body}`;
}
function trainDialog(id) {
  const s = state.training.find((x) => x.id === id) || { date: today(), type: 'technik', min: 90, rpe: 6, ex: [], note: '', done: true };
  const season = (+s.date.slice(5, 7) >= 10 || +s.date.slice(5, 7) <= 3) ? 'w' : 's';
  const dlg = $('dlg');
  dlg.innerHTML = `<form id="trainForm" data-id="${s.id || ''}"><div class="d-head"><h2>${id ? 'Einheit bearbeiten' : 'Training'}</h2><button type="button" class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    <div class="grid2"><label class="field">Datum<input type="date" name="date" value="${s.date}"></label><label class="field">Art<select name="type">${Object.entries(B.trainTypes).map(([k, l]) => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="grid2"><label class="field">Dauer (Min.)<input name="min" inputmode="numeric" value="${s.min || ''}"></label><label class="field">Intensität (1–10)<input name="rpe" type="number" min="1" max="10" value="${s.rpe || ''}"></label></div>
    <p class="small muted" style="margin:0 0 6px">Übungen</p><div class="chips" style="margin-bottom:12px">${B.exercises.filter((x) => x.season.includes(season)).map((x) => `<label class="chip"><input type="checkbox" name="ex" value="${x.id}" ${s.ex.includes(x.id) ? 'checked' : ''} style="margin:0 4px 0 0">${esc(x.name)}</label>`).join('')}</div>
    <label class="field">Notiz<textarea name="note" rows="2" class="inp">${esc(s.note || '')}</textarea></label>
    <label class="check"><input type="checkbox" name="done" ${s.done ? 'checked' : ''}> schon erledigt (sonst geplant)</label>
    <div class="btn-row"><button class="btn btn-primary">Speichern</button>${id ? '<button type="button" class="btn btn-danger" data-action="train-del">Löschen</button>' : ''}</div></form>`;
  dlg.showModal();
}

/* ---------------- Winter ---------------- */
function viewWinter() {
  const t0 = today(), now = new Date();
  const wy = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const from = `${wy}-10-01`, to = `${wy + 1}-03-31`;
  const indoor = tournaments().filter((t) => t.indoor && t.date >= from && t.date <= to);
  const upcoming = indoor.filter((t) => t.end >= t0 && state.filter.series[t.series] !== false);
  const played = indoor.filter((t) => (state.entries[t.id] || {}).result && state.entries[t.id].result.place);
  const sum = (k) => played.reduce((a, t) => a + (state.entries[t.id].result[k] || 0), 0);
  const pts = played.reduce((a, t) => a + (state.entries[t.id].points || 0), 0);
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>❄️ Winter ${wy}/${String(wy + 1).slice(2)}</h1>
    <p class="small muted">Die WVV-Indoor-Turniere von Oktober bis März, deine Winterbilanz und das Hallentraining.</p>
    <section class="card"><h2>Meine Winterbilanz</h2>
      ${played.length ? `<table class="tab"><thead><tr><th>Turnier</th><th class="n">Platz</th><th class="n">Spiele</th><th class="n">Sätze</th><th class="n">Pkt.</th></tr></thead><tbody>
        ${played.map((t) => { const e = state.entries[t.id], r = e.result; return `<tr><td><a href="#/t/${encodeURIComponent(t.id)}">${esc(tTitle(t))}</a><br><small class="muted">${fmtDate(t.date, { day: 'numeric', month: 'short' })} · ${esc(t.cat)}</small></td><td class="n">${r.place}.</td><td class="n">${r.wins ?? 0}:${r.losses ?? 0}</td><td class="n">${r.sw ?? 0}:${r.sl ?? 0}</td><td class="n">${e.points ?? '–'}</td></tr>`; }).join('')}
        <tr><td><b>Gesamt (${played.length})</b></td><td class="n"></td><td class="n"><b>${sum('wins')}:${sum('losses')}</b></td><td class="n"><b>${sum('sw')}:${sum('sl')}</b></td><td class="n"><b>${pts || '–'}</b></td></tr></tbody></table>`
      : '<p class="small muted">Noch keine Winterergebnisse. Nach einem Indoor-Turnier trägst du beim Turnier deine Platzierung ein.</p>'}
    </section>
    <h2 class="sec">Kommende Indoor-Turniere <span class="small muted">${upcoming.length}</span></h2>
    ${upcoming.map(tCard).join('') || '<section class="card small muted">Gerade keine kommenden Indoor-Turniere in deiner Auswahl.</section>'}
    <button class="btn btn-block" data-action="winter-train" style="margin-top:8px">🏋️ Hallen- und Sandhallentraining</button>`;
}

/* ---------------- Rangliste ---------------- */
function viewRanking() {
  const me = state.rank.me;
  const L = state.rank.lists[rankList];
  if (svc() && (!L || Date.now() - L.at > 12 * 36e5)) loadList(rankList);
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>🏅 Rangliste</h1>
    <section class="card"><h2>Mein WVV-Profil</h2>
      ${me ? `<div class="kpis" style="margin:0 0 10px"><div class="kpi"><b>${me.wvvRank ? me.wvvRank + '.' : '–'}</b><span>WVV-Rang</span></div><div class="kpi"><b>${me.wvvScore ?? '–'}</b><span>WVV-Punkte</span></div><div class="kpi"><b>${me.dvvRank ? me.dvvRank + '.' : '–'}</b><span>DVV-Rang${me.dvvScore ? ` · ${me.dvvScore} P.` : ''}</span></div></div>
        <p class="small muted" style="margin:0 0 8px">${esc(me.name)}${me.club ? ' · ' + esc(me.club) : ''} · Stand ${new Date(me.at).toLocaleDateString('de-DE')}</p>${spark(state.rank.history)}` : ''}
      <form id="profileForm"><label class="field">Link zu deinem Spielerprofil im WVV-Portal<input name="url" value="${esc(state.settings.profileUrl)}" placeholder="https://www.beachvolleyball.nrw/players/…" autocomplete="off"></label>
        <button class="btn btn-primary btn-block" ${svc() ? '' : 'disabled'}>${me ? '⟳ Aktualisieren' : 'Profil verbinden'}</button></form>
      <p class="small muted" style="margin:8px 0 0">${svc() ? 'So findest du den Link: Im WVV-Beachportal unter „Spielende“ oder in einer Turnier-Ergebnisliste auf deinen Namen tippen und die Adresse kopieren. Das Portal bietet keine Namenssuche für die ganze Rangliste an.' : 'Für Rang und Punkte braucht die App den Beach-Dienst (Einstellungen).'}</p>
    </section>
    <section class="card"><h2>WVV-Rangliste · Top 20</h2>
      <div class="seg" role="group" aria-label="Liste">${[['women', 'Damen'], ['men', 'Herren'], ['mixed', 'Mixed']].map(([k, l]) => `<button data-rl="${k}" aria-pressed="${rankList === k}">${l}</button>`).join('')}</div>
      ${L ? `<table class="tab"><tbody>${L.rows.map((r) => `<tr${me && r.id && me.id === r.id ? ' style="background:color-mix(in srgb,var(--sun) 25%,transparent)"' : ''}><td class="n" style="width:32px">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank + '.'}</td><td>${esc(r.name)}<br><small class="muted">${esc(r.club)}</small></td><td class="n">${r.score.toLocaleString('de-DE')}</td></tr>`).join('')}</tbody></table>
        <p class="small muted" style="margin:8px 0 0">Stand ${new Date(L.at).toLocaleDateString('de-DE')} · Quelle: WVV-Beachportal</p>`
      : `<p class="small muted">${svc() ? 'Wird geladen …' : 'Die Ranglisten lädt die App über den Beach-Dienst (Einstellungen).'}</p>`}
    </section>`;
}
async function loadList(liste) {
  try { const d = await svcGet('/rangliste?liste=' + liste); state.rank.lists[liste] = d; save(false); if (location.hash === '#/rangliste') route(true); } catch { /* offline */ }
}
async function loadProfile(url) {
  const m = String(url).match(/players\/(\w{10,24})/);
  if (!m) { toast('Das ist kein Link zu einem Spielerprofil'); return; }
  try {
    const d = await svcGet('/spieler?id=' + m[1]);
    state.rank.me = d; state.settings.profileUrl = url;
    const day = today();
    state.rank.history = state.rank.history.filter((h) => h.date !== day).concat({ date: day, wvvRank: d.wvvRank, wvvScore: d.wvvScore, dvvRank: d.dvvRank, dvvScore: d.dvvScore });
    if (!state.settings.name && d.name) state.settings.name = d.name;
    save(); toast(d.wvvRank ? `WVV-Rang ${d.wvvRank} · ${d.wvvScore} Punkte` : 'Profil verbunden'); route(true);
  } catch { toast('Das Profil konnte nicht geladen werden'); }
}

/* ---------------- Packliste & Regeln ---------------- */
function viewPack() {
  const all = B.packlist.flatMap((c) => c.items);
  const done = all.filter((i) => state.pack[i]).length;
  return `<a class="back" href="javascript:history.back()">‹ Zurück</a><h1>🎒 Packliste</h1>
    <p class="small muted">${done} von ${all.length} eingepackt · <button class="link small" data-action="pack-reset">alles zurücksetzen</button></p>
    ${B.packlist.map((c) => `<section class="card"><h2>${esc(c.cat)}</h2><ul class="pack">${c.items.map((i) => `<li><label class="check"><input type="checkbox" data-pack="${esc(i)}" ${state.pack[i] ? 'checked' : ''}><span>${esc(i)}</span></label></li>`).join('')}</ul></section>`).join('')}`;
}
function viewRules() {
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>📖 Regeln & Handzeichen</h1>
    <section class="card"><h2>Beachvolleyball-Regeln kompakt</h2>${B.rules.map(([h, t]) => `<div class="rule"><b>${esc(h)}</b><p>${esc(t)}</p></div>`).join('')}</section>
    <section class="card"><h2>Handzeichen hinter dem Rücken</h2>${B.signals.map(([h, t]) => `<div class="rule"><b>${esc(h)}</b><p>${esc(t)}</p></div>`).join('')}</section>
    <p class="small muted">Kurzfassung ohne Gewähr. Maßgeblich sind die offiziellen Beach-Regeln des DVV und die Durchführungsbestimmungen des WVV.</p>`;
}

/* ---------------- Mehr ---------------- */
function viewMore() {
  const mode = state.settings.mode, tm = state.team, bar = menuBar();
  const sub = {
    rangliste: state.rank.me && state.rank.me.wvvRank ? `WVV-Rang ${state.rank.me.wvvRank} · ${state.rank.me.wvvScore} Punkte` : null,
    team: tm ? `${esc(tm.name || 'Team')} · ${(tm.members || []).length + 1} Mitglieder` : mode === 'spieler' ? 'Mit Partner·in oder Verein teilen' : 'Team anlegen oder beitreten'
  };
  const tiles = menuOrder().filter((id) => !bar.includes(id)).map((id) => [MENU_ITEMS[id].href, id === 'team' && mode === 'trainer' ? '📋' : MENU_ITEMS[id].icon, id === 'team' && mode === 'trainer' ? 'Verein & Spieler·innen' : MENU_ITEMS[id].label, sub[id] || MENU_ITEMS[id].desc]);
  tiles.push(['#/abos', '🔗', 'Kalender-Einstellungen', 'Abos (z. B. SpielerPlus), Gruppen, Trainer·innen']);
  tiles.push(['#/einstellungen', '⚙️', 'Einstellungen & Sicherung', `${MODES[mode]} · Beach-Dienst${svc() ? ' verbunden' : ' nicht eingerichtet'} · Push ${state.push && state.push.on ? 'an' : 'aus'}`]);
  return `<h1>Mehr</h1><div class="more-grid">${tiles.map(([h, i, t, s]) => `<a class="card more-tile" href="${h}"><span>${i}</span><span><b>${t}</b><small>${s}</small></span></a>`).join('')}</div>
    <p class="center small"><button class="link" data-menu-edit>☰ Menü anpassen</button></p>`;
}

/* ---------------- Team & Verein ---------------- */
function viewTeam() {
  const mode = state.settings.mode, tm = state.team;
  const trainer = mode === 'trainer';
  const t0 = today();
  let html = `<a class="back" href="#/mehr">‹ Mehr</a><h1>${trainer ? '📋 Verein & Spieler·innen' : '👥 Team'}</h1>`;
  if (mode === 'spieler' && !tm) {
    html += `<section class="card"><p>Du nutzt den Beachplaner gerade als <b>Spieler·in</b>. Für gemeinsame Termine mit Partner·in oder Verein wechsle in den Einstellungen den Modus.</p>
      <div class="btn-row"><button class="btn" data-setmode="team">👫 Team-Modus</button><button class="btn" data-setmode="trainer">📋 Trainer·in / Verein</button></div></section>`;
    return html;
  }
  if (trainer) {
    const assigned = tournaments().filter((t) => t.end >= t0 && Object.keys((state.entries[t.id] || {}).players || {}).length);
    html += `<section class="card"><h2>Spieler·innen</h2>
      ${state.players.map((p) => `<div class="goalrow"><span><b>${esc(p.name)}</b> <small class="muted">${esc(seriesTxt(p.series))}</small></span><button class="icon-btn" data-pdel="${p.id}" aria-label="Entfernen">✕</button></div>`).join('') || '<p class="small muted">Leg die Spieler·innen deines Vereins oder deiner Trainingsgruppe an. Beim Turnier wählst du dann aus, wer spielt.</p>'}
      <form id="playerForm" style="display:flex;gap:8px;margin-top:8px"><input class="inp" name="name" placeholder="Name" required style="margin:0"><select class="inp" name="series" style="margin:0;width:auto">${Object.entries(B.series).map(([k, s]) => `<option value="${k}">${s}</option>`).join('')}</select><button class="btn btn-primary">＋</button></form></section>
      <section class="card"><h2>Wer spielt wo?</h2>${assigned.length ? `<div class="rows">${assigned.map((t) => `<a class="r" href="#/t/${encodeURIComponent(t.id)}" style="text-decoration:none;color:inherit"><span>${esc(tTitle(t))}<small>${fmtDate(t.date)} · ${esc(t.cat)} ${esc(seriesTxt(t.series))}</small></span><span class="small">${Object.keys(state.entries[t.id].players).map((id) => esc((state.players.find((p) => p.id === id) || {}).name || '?')).join(', ')}</span></a>`).join('')}</div>` : '<p class="small muted">Noch niemand eingeplant.</p>'}</section>`;
  }
  if (!tm) {
    html += `<section class="card"><h2>${trainer ? 'Gruppe online teilen' : 'Team anlegen'}</h2>
      ${svc() ? `<p class="small">Lege ${trainer ? 'eine Gruppe für deinen Verein' : 'ein Team'} an und schick den Einladungslink. Alle sehen dann automatisch, wer bei welchem Turnier angemeldet ist${trainer ? ', und du siehst die Ergebnisse deiner Spieler·innen' : ''}.</p>
        <form id="teamForm"><label class="field">Name<input name="name" required placeholder="${trainer ? 'z. B. Beachabteilung TV Musterstadt' : 'z. B. Sandflöhe'}"></label><button class="btn btn-primary btn-block">Anlegen</button></form>`
      : '<p class="small">Für das automatische Teilen braucht die App den Beach-Dienst. Richte ihn unter Einstellungen ein (Anleitung im PDF „Online-Dienste einrichten“).</p><a class="btn btn-block" href="#/einstellungen">Zu den Einstellungen</a>'}
      <p class="small muted" style="margin:10px 0 0">Eine Einladung bekommen? Öffne einfach den Link.</p></section>`;
    return html;
  }
  const link = `${location.origin}${location.pathname}#/join/${b64e(JSON.stringify({ t: tm.t, k: tm.k, n: tm.name, u: svc() }))}`;
  const members = tm.members || [];
  html += `<section class="card"><h2>${esc(tm.name || 'Team')}</h2>
    <p class="small muted">${members.length + 1} Mitglieder · zuletzt abgeglichen ${tm.synced ? new Date(tm.synced).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'noch nie'}</p>
    <div class="btn-row"><button class="btn btn-primary" data-invite="${esc(link)}">📤 Einladen</button><button class="btn" data-action="team-sync">⟳ Abgleichen</button></div>
    <div style="margin-top:10px">${[{ name: (state.settings.name || 'Du') + ' (du)', entries: myDoc().entries, names: myDoc().names }, ...members].map((m) => {
      const up = Object.entries(m.entries || {}).filter(([id, x]) => x && ['angemeldet', 'bestaetigt'].includes(x.status) && ((m.names || {})[id] || {}).d >= t0).sort((a, b) => ((m.names || {})[a[0]] || {}).d.localeCompare(((m.names || {})[b[0]] || {}).d));
      return `<div class="member"><b>${esc(m.name)}</b>${m.mode === 'trainer' ? ' <span class="badge">Trainer·in</span>' : ''}<br><small class="muted">${up.length ? up.map(([id, x]) => `${esc((m.names[id] || {}).n || id)} (${fmtDate((m.names[id] || {}).d, { day: 'numeric', month: 'short' })})${x.partner ? ' mit ' + esc(x.partner) : ''}`).join(' · ') : 'keine kommenden Anmeldungen'}</small></div>`;
    }).join('')}</div>
    <button class="link small" data-action="team-leave" style="margin-top:10px">Team verlassen</button></section>
    <p class="small muted">Geteilt werden nur dein Name, deine Turnier-Status, Partner·innen und Ergebnisse – keine Notizen und Kosten.</p>`;
  return html;
}
function viewJoin(arg) {
  let d = null;
  try { d = JSON.parse(b64d(arg || '')); } catch { /* kaputt */ }
  if (!d || !d.t || !d.k) return '<section class="card"><p>Dieser Einladungslink ist unvollständig.</p><a class="btn" href="#/heute">Zur Startseite</a></section>';
  return `<div class="center" style="padding:20px 0 8px"><div style="font-size:3rem">🏐👫</div><h1>Einladung: ${esc(d.n || 'Team')}</h1><p class="muted">Tritt bei, dann seht ihr gegenseitig, wer bei welchem Turnier angemeldet ist.</p></div>
    <form id="joinForm" class="card"><input type="hidden" name="d" value="${esc(arg)}"><label class="field">Dein Name<input name="name" required value="${esc(state.settings.name)}"></label>
      <label class="field">Ich bin<select name="mode"><option value="team" ${state.settings.mode !== 'trainer' ? 'selected' : ''}>Spieler·in im Team</option><option value="trainer" ${state.settings.mode === 'trainer' ? 'selected' : ''}>Trainer·in</option></select></label>
      <button class="btn btn-primary btn-block">Beitreten</button></form>`;
}

/* ---------------- Einstellungen ---------------- */
function viewSettings() {
  const s = state.settings;
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>⚙️ Einstellungen</h1>
    <section class="card"><h2>Wer nutzt die App?</h2>
      <div class="seg modes" role="group" aria-label="Modus">${Object.entries(MODES).map(([k, l]) => `<button data-setmode="${k}" aria-pressed="${s.mode === k}">${l}</button>`).join('')}</div>
      <p class="small muted" style="margin:0">${s.mode === 'spieler' ? 'Eigene Turniere, Anmeldungen und Ergebnisse.' : s.mode === 'team' ? 'Wie Spieler·in, dazu automatisches Teilen mit deinem Team.' : 'Spieler·innen verwalten, einplanen und deren Anmeldungen und Ergebnisse sehen.'} Jederzeit umschaltbar, deine Daten bleiben erhalten.</p></section>
    <section class="card"><h2>☰ Menü</h2><p class="small muted">Bis zu 5 Einträge in der Leiste, Reihenfolge und Startseite frei wählbar. Tipp: Langes Drücken auf die Leiste öffnet das direkt.</p>${menuEditor()}</section>
    <section class="card"><h2>Ich</h2>
      <label class="field">Name<input id="setName" value="${esc(s.name)}" autocomplete="off"></label>
      <p class="small" style="margin:0 0 6px;font-weight:600">Ich spiele <span class="muted" style="font-weight:400">(Vorauswahl im Kalender)</span></p>
      <div class="chips" style="margin-bottom:12px">${Object.entries(B.series).map(([k, l]) => `<button class="chip" data-myser="${k}" aria-pressed="${s.series.includes(k)}">${l}</button>`).join('')}</div>
      <form id="homeForm"><label class="field">Wohnort (für Entfernungen)<input name="q" value="${esc(s.home ? s.home.name : '')}" placeholder="z. B. Köln"></label><button class="btn btn-sm">Ort übernehmen</button>${s.home ? ` <span class="small muted">✓ ${esc(s.home.name)}</span>` : ''}</form></section>
    <section class="card"><h2>🔄 Beach-Dienst</h2>
      <p class="small muted">Holt die Turniertermine automatisch, lädt Rang und Ranglisten und teilt Team-Daten. Einrichtung kostenlos bei Cloudflare, Schritt für Schritt im PDF „Online-Dienste einrichten“ (Kapitel Beach-Dienst).</p>
      <label class="field">Adresse des Dienstes<input id="setService" value="${esc(s.service)}" placeholder="https://beach-dienst.deinname.workers.dev" autocomplete="off" inputmode="url"></label>
      <button class="btn btn-sm" data-action="svc-test">Verbindung testen</button></section>
    ${pushCard()}
    <section class="card"><h2>Saisonplanung & Erinnerungen</h2>
      <div class="grid2"><label class="field">Warnung ab … Turnierwochen hintereinander<select id="setStreak">${[2, 3, 4, 5, 6].map((n) => `<option ${s.maxStreak === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="field">Meldeschluss-Erinnerung (Tage vorher)<select id="setRemind">${[1, 2, 3, 5, 7].map((n) => `<option ${s.remindDays === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div></section>
    <section class="card"><h2>💾 Sicherung</h2>
      <p class="small muted">Alle Daten bleiben auf diesem Gerät. Speichere ab und zu eine Sicherung.</p>
      <div class="btn-row"><button class="btn" data-action="backup">Sicherung speichern</button><label class="btn">Sicherung laden<input type="file" id="backupIn" accept="application/json,.json" hidden></label></div>
      <button class="btn btn-danger btn-block" data-action="reset" style="margin-top:10px">Alle Daten löschen</button></section>
    <p class="small muted">Termine: WVV-Beachportal (beachvolleyball.nrw) und DVV-Beachportal (beach.volleyball-verband.de). Wetter und Ortssuche: Open-Meteo.</p>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

/* ---------------- Ereignisse dieser Bereiche ---------------- */
async function morePageClick(t, ev) {
  if (t.dataset.year) { seasonYear += +t.dataset.year; route(); return true; }
  if (t.dataset.ryear) { resultYear += +t.dataset.ryear; route(); return true; }
  if (t.dataset.goaldel) { const S = seasonOf(seasonYear); S.goals = S.goals.filter((g) => g.id !== t.dataset.goaldel); save(); route(true); return true; }
  if (t.dataset.traintab) { trainTab = t.dataset.traintab; route(); return true; }
  if (t.dataset.libseason) { libSeason = t.dataset.libseason; route(true); return true; }
  if (t.dataset.action === 'train-new') { trainDialog(); return true; }
  if (t.dataset.trainEdit) { trainDialog(t.dataset.trainEdit); return true; }
  if (t.dataset.trainDone) { const s = state.training.find((x) => x.id === t.dataset.trainDone); s.done = true; save(); toast('Einheit erledigt 💪'); route(true); return true; }
  if (t.dataset.action === 'winter-train') { trainTab = 'lib'; libSeason = 'w'; location.hash = '#/training'; return true; }
  if (t.dataset.rl) { rankList = t.dataset.rl; route(true); return true; }
  if (t.dataset.action === 'pack-reset') { state.pack = {}; save(false); route(true); return true; }
  if (t.dataset.setmode) { state.settings.mode = t.dataset.setmode; save(); route(true); toast(`Modus: ${MODES[t.dataset.setmode]}`); return true; }
  if (t.dataset.myser) {
    const s = state.settings, k = t.dataset.myser;
    s.series = s.series.includes(k) ? s.series.filter((x) => x !== k) : [...s.series, k];
    if (!s.series.length) s.series = [k];
    Object.keys(B.series).forEach((x) => { state.filter.series[x] = s.series.includes(x); });
    save(false); route(true); return true;
  }
  if (t.dataset.action === 'svc-test') {
    state.settings.service = $('setService').value.trim(); save(false);
    try { const d = await svcGet('/ping'); if (!d.ok) throw new Error(); toast('✓ Beach-Dienst erreichbar'); refreshRemote(true); } catch { toast('Beach-Dienst nicht erreichbar – Adresse prüfen'); }
    return true;
  }
  if (t.dataset.pdel) { state.players = state.players.filter((p) => p.id !== t.dataset.pdel); save(); route(true); return true; }
  if (t.dataset.invite) {
    const link = t.dataset.invite;
    try { if (navigator.share) await navigator.share({ title: 'Beachplaner', text: `🏐 Komm in „${state.team.name}“ im Beachplaner:`, url: link }); else { await navigator.clipboard.writeText(link); toast('Einladungslink kopiert'); } } catch { /* abgebrochen */ }
    return true;
  }
  if (t.dataset.action === 'team-sync') { t.textContent = '…'; await pushTeam(); toast('Abgeglichen'); return true; }
  if (t.dataset.action === 'team-leave') { if (confirm('Team verlassen? Deine Daten auf diesem Gerät bleiben erhalten.')) { state.team = null; save(false); route(); } return true; }
  if (t.dataset.action === 'backup') { download(`beachplaner-${today()}.json`, JSON.stringify({ app: 'beachplaner', version: 1, ...state, remote: null }), 'application/json'); toast('Sicherung gespeichert'); return true; }
  if (t.dataset.action === 'reset') { if (confirm('Wirklich alle Daten löschen?')) { localStorage.removeItem(KEY); location.hash = '#/'; location.reload(); } return true; }
  return false;
}
async function morePageSubmit(fm, fd) {
  const v = (k) => String(fd.get(k) ?? '').trim();
  if (fm.id === 'goalForm') { seasonOf(seasonYear).goals.push({ id: uid(), text: v('text'), done: false }); save(); route(true); return; }
  if (fm.id === 'profileForm') { loadProfile(v('url')); return; }
  if (fm.id === 'playerForm') { state.players.push({ id: uid(), name: v('name'), series: v('series') }); save(); route(true); return; }
  if (fm.id === 'homeForm') {
    const g = await geocode(v('q'));
    if (g && g.lat != null) { state.settings.home = { name: g.name || v('q'), lat: g.lat, lon: g.lon }; save(false); toast(`Wohnort: ${state.settings.home.name}`); route(true); } else toast('Ort nicht gefunden');
    return;
  }
  if (fm.id === 'teamForm') {
    const t = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const k = [...crypto.getRandomValues(new Uint8Array(18))].map((x) => x.toString(16).padStart(2, '0')).join('');
    try {
      await svcPost('/team/register', { t, keyHash: await sha256(k), name: v('name') });
      state.team = { t, k, m: uid(), name: v('name'), members: [] };
      if (state.settings.mode === 'spieler') state.settings.mode = 'team';
      save(false); await pushTeam(); toast('Angelegt – jetzt einladen!'); route(true);
    } catch { toast('Anlegen hat nicht geklappt. Ist der Beach-Dienst erreichbar?'); }
    return;
  }
  if (fm.id === 'joinForm') {
    let d; try { d = JSON.parse(b64d(v('d'))); } catch { return; }
    if (d.u && !svc()) state.settings.service = d.u;
    state.settings.name = v('name'); state.settings.mode = v('mode') || 'team';
    state.team = { t: d.t, k: d.k, m: uid(), name: d.n, members: [] };
    save(false); await pushTeam(); refreshRemote(true);
    toast(state.team.synced ? `Willkommen in „${d.n}“!` : 'Beigetreten – Abgleich folgt, sobald der Dienst erreichbar ist');
    location.hash = '#/team'; return;
  }
}
function morePageChange(t) {
  if (t.dataset.goal) { const g = seasonOf(seasonYear).goals.find((x) => x.id === t.dataset.goal); g.done = t.checked; save(); route(true); return; }
  if (t.id === 'targetRank') { seasonOf(seasonYear).targetRank = +t.value || null; save(false); route(true); return; }
  if (t.dataset.pack) { state.pack[t.dataset.pack] = t.checked; save(false); return; }
  if (t.id === 'setName') { state.settings.name = t.value.trim(); save(); return; }
  if (t.id === 'setService') { state.settings.service = t.value.trim(); save(false); return; }
  if (t.id === 'setStreak') { state.settings.maxStreak = +t.value; save(false); return; }
  if (t.id === 'setRemind') { state.settings.remindDays = +t.value; save(false); return; }
  if (t.id === 'backupIn' && t.files[0]) {
    t.files[0].text().then((txt) => {
      try { const d = JSON.parse(txt); if (d.app !== 'beachplaner') throw new Error(); delete d.app; delete d.version; state = { ...JSON.parse(JSON.stringify(DEF)), ...d, settings: { ...DEF.settings, ...d.settings } }; invalidate(); save(false); toast('Sicherung geladen'); route(); }
      catch { toast('Das ist keine Beachplaner-Sicherung'); }
    });
  }
}
document.addEventListener('click', (e) => {
  const w = e.target.closest('.weeks i[data-week]');
  if (!w) return;
  const S = seasonOf(seasonYear), k = +w.dataset.week;
  S.rest = S.rest.includes(k) ? S.rest.filter((x) => x !== k) : [...S.rest, k];
  save(false); route(true);
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'trainForm') return;
  e.preventDefault();
  const fd = new FormData(e.target), id = e.target.dataset.id || uid();
  const s = { id, date: fd.get('date') || today(), type: fd.get('type'), min: Math.round(num(fd.get('min')) || 0), rpe: Math.round(num(fd.get('rpe')) || 0) || null, ex: fd.getAll('ex'), note: String(fd.get('note') || '').trim(), done: fd.get('done') === 'on' };
  const i = state.training.findIndex((x) => x.id === id);
  if (i >= 0) state.training[i] = s; else state.training.push(s);
  save(false); $('dlg').close(); toast(s.done ? 'Training eingetragen 💪' : 'Einheit geplant'); route(true);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#dlg [data-action="train-del"]');
  if (!b) return;
  const id = b.closest('form').dataset.id;
  state.training = state.training.filter((x) => x.id !== id); save(false); $('dlg').close(); route(true);
});
