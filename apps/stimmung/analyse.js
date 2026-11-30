'use strict';

/* =========================================================
   Stimmungstagebuch – zusätzliche Faktoren, Zusammenhänge,
   Jahr in Pixeln und Bericht (Drucken / als PDF speichern).
   Wird vor app.js geladen; nutzt dessen Funktionen erst beim Aufruf.
   ========================================================= */

const FACTORS = {
  sleep: { label: '😴 Schlaf', unit: 'Std.', kind: 'hours', more: 'mehr Schlaf' },
  move: { label: '🏃 Bewegung', unit: 'Min.', kind: 'minutes', opts: [0, 15, 30, 45, 60, 90, 120], more: 'mehr Bewegung' },
  energy: { label: '⚡ Energie', kind: 'scale', more: 'mehr Energie', scale: ['sehr wenig', 'wenig', 'mittel', 'viel', 'sehr viel'] },
  stress: { label: '😣 Stress', kind: 'scale', more: 'mehr Stress', scale: ['keiner', 'wenig', 'mittel', 'viel', 'sehr viel'] },
  screen: { label: '📱 Bildschirmzeit', unit: 'Std.', kind: 'screen', more: 'mehr Bildschirmzeit' }
};
const PEOPLE = ['❤️ Partner/in', '👨‍👩‍👧 Familie', '👫 Freunde', '💼 Kolleg/innen', '🧑‍🎓 Mitschüler/innen', '🙋 Allein'];
const DEFAULT_FACTORS = { sleep: true, move: true, energy: false, stress: true, screen: false, people: true };

function fset() { return { ...DEFAULT_FACTORS, ...(state.settings.factors || {}) }; }
const allTags = () => [...TAGS, ...(state.settings.customTags || [])];

/* ---------------- Eingabe im Eintrag ---------------- */
function factorInputs(d) {
  const f = fset();
  const parts = [];
  if (f.sleep) {
    parts.push(`<div class="fac"><span class="fac-l">${FACTORS.sleep.label}</span>
      <div class="stepper"><button type="button" data-step="sleep" data-d="-0.5" aria-label="weniger">−</button><b id="v-sleep">${d.sleep != null ? fmtH(d.sleep) : '–'}</b><button type="button" data-step="sleep" data-d="0.5" aria-label="mehr">+</button></div></div>`);
  }
  if (f.screen) {
    parts.push(`<div class="fac"><span class="fac-l">${FACTORS.screen.label}</span>
      <div class="stepper"><button type="button" data-step="screen" data-d="-0.5" aria-label="weniger">−</button><b id="v-screen">${d.screen != null ? fmtH(d.screen) : '–'}</b><button type="button" data-step="screen" data-d="0.5" aria-label="mehr">+</button></div></div>`);
  }
  if (f.move) {
    parts.push(`<div class="fac col"><span class="fac-l">${FACTORS.move.label}</span><div class="chips">${FACTORS.move.opts.map((v) => `<button type="button" class="chip" data-fac="move" data-v="${v}" aria-pressed="${d.move === v}">${v === 0 ? 'keine' : v === 120 ? '2 Std.+' : v + ' Min.'}</button>`).join('')}</div></div>`);
  }
  for (const k of ['energy', 'stress']) {
    if (!f[k]) continue;
    parts.push(`<div class="fac col"><span class="fac-l">${FACTORS[k].label}</span><div class="chips">${FACTORS[k].scale.map((l, i) => `<button type="button" class="chip" data-fac="${k}" data-v="${i + 1}" aria-pressed="${d[k] === i + 1}">${l}</button>`).join('')}</div></div>`);
  }
  if (f.people) {
    parts.push(`<div class="fac col"><span class="fac-l">👥 Mit wem warst du zusammen?</span><div class="chips">${PEOPLE.map((p) => `<button type="button" class="chip" data-person="${esc(p)}" aria-pressed="${(d.people || []).includes(p)}">${esc(p)}</button>`).join('')}</div></div>`);
  }
  if (!parts.length) return '';
  return `<p class="label">Mehr zu deinem Tag <span class="muted small">(optional)</span></p><div class="facs">${parts.join('')}</div>`;
}
const fmtH = (h) => (h % 1 ? String(h).replace('.', ',') : h) + ' Std.';
function factorClick(t) {
  if (!draft) return false;
  if (t.dataset.step) {
    const k = t.dataset.step;
    const def = k === 'sleep' ? 7 : 2;
    const cur = draft[k] != null ? draft[k] : def - +t.dataset.d;
    draft[k] = Math.max(0, Math.min(k === 'sleep' ? 14 : 16, cur + +t.dataset.d));
    $('v-' + k).textContent = fmtH(draft[k]);
    return true;
  }
  if (t.dataset.fac) {
    const k = t.dataset.fac, v = +t.dataset.v;
    draft[k] = draft[k] === v ? null : v;
    t.parentNode.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', +c.dataset.v === draft[k]));
    return true;
  }
  if (t.dataset.person) {
    const p = t.dataset.person;
    draft.people = draft.people || [];
    draft.people = draft.people.includes(p) ? draft.people.filter((x) => x !== p) : [...draft.people, p];
    t.setAttribute('aria-pressed', draft.people.includes(p));
    return true;
  }
  return false;
}
/* Felder aus dem Entwurf in den Eintrag übernehmen (nur gesetzte) */
function factorFields(d) {
  const o = {};
  for (const k of Object.keys(FACTORS)) if (d[k] != null) o[k] = d[k];
  if (d.people && d.people.length) o.people = d.people;
  return o;
}

/* ---------------- Zusammenhänge ---------------- */
function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}
const strength = (r) => { const a = Math.abs(r); return a >= 0.5 ? 'deutlich' : a >= 0.3 ? 'mittel' : a >= 0.15 ? 'leicht' : 'kaum'; };
const fmt2 = (r) => r.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function buckets(k) {
  if (k === 'sleep') return [['unter 6 Std.', (v) => v < 6], ['6 bis 7,5 Std.', (v) => v >= 6 && v < 7.5], ['7,5 Std. und mehr', (v) => v >= 7.5]];
  if (k === 'screen') return [['unter 2 Std.', (v) => v < 2], ['2 bis 4 Std.', (v) => v >= 2 && v < 4], ['4 Std. und mehr', (v) => v >= 4]];
  if (k === 'move') return [['keine', (v) => v === 0], ['bis 30 Min.', (v) => v > 0 && v <= 30], ['mehr als 30 Min.', (v) => v > 30]];
  return [['niedrig (1–2)', (v) => v <= 2], ['mittel (3)', (v) => v === 3], ['hoch (4–5)', (v) => v >= 4]];
}
function correlations(days) {
  const out = [];
  for (const [k, f] of Object.entries(FACTORS)) {
    const ds = days.filter((d) => state.entries[d][k] != null);
    if (ds.length < 7) continue;
    const xs = ds.map((d) => state.entries[d][k]), ys = ds.map((d) => state.entries[d].m);
    const r = pearson(xs, ys);
    const bs = buckets(k).map(([l, test]) => { const sel = ds.filter((d) => test(state.entries[d][k])); return { l, n: sel.length, a: sel.length ? sel.reduce((s, d) => s + state.entries[d].m, 0) / sel.length : null }; });
    const st = strength(r);
    const sentence = st === 'kaum' ? `Zwischen ${f.label.slice(2).trim()} und Stimmung zeigt sich bei dir bisher kaum ein Zusammenhang.`
      : `${r > 0 ? 'Mit' : 'Bei'} ${f.more} ist deine Stimmung ${r > 0 ? 'meist besser' : 'meist schlechter'} (${st}er Zusammenhang).`;
    out.push(`<div class="corr"><div class="corr-h"><b>${f.label}</b><span class="rbadge ${st}" title="Korrelation r">r = ${fmt2(r)}</span></div>
      <p class="small">${esc(sentence)}</p>
      ${bs.map((b) => `<div class="row"><span>${b.l}</span><span class="track"><span class="fill" style="width:${b.a ? (b.a - 1) / 4 * 100 : 0}%"></span></span><span class="val">${b.a ? 'Ø ' + fmt1(b.a) : '–'} <small>(${b.n})</small></span></div>`).join('')}
    </div>`);
  }
  if (!out.length) {
    const any = Object.values(fset()).some(Boolean);
    return any ? '<section class="card"><h2>🔎 Zusammenhänge</h2><p class="muted small">Sobald du an mindestens 7 Tagen Schlaf, Bewegung oder andere Faktoren eingetragen hast, siehst du hier, was mit deiner Stimmung zusammenhängt.</p></section>' : '';
  }
  return `<section class="card bars"><h2>🔎 Zusammenhänge</h2>${out.join('')}
    <p class="muted small" style="margin:6px 0 0">r reicht von −1 bis +1. Je weiter von 0 entfernt, desto enger hängen beide zusammen. Ein Zusammenhang ist kein Beweis für eine Ursache.</p></section>`;
}
/* Stichworte und Personen: Stimmung mit und ohne */
function influenceRows(days, list, key) {
  const has = (d, t) => (state.entries[d][key] || []).includes(t);
  return list.map((t) => {
    const w = days.filter((d) => has(d, t)), wo = days.filter((d) => !has(d, t));
    const avg = (ds) => (ds.length ? ds.reduce((s, d) => s + state.entries[d].m, 0) / ds.length : null);
    return { t, n: w.length, a: avg(w), b: avg(wo) };
  }).filter((r) => r.n >= 2 && r.b !== null).sort((x, y) => (y.a - y.b) - (x.a - x.b));
}
function influenceHtml(rows) {
  return rows.map((r) => {
    const diff = r.a - r.b;
    return `<div class="row infl"><span>${esc(r.t)}</span><span class="track"><span class="fill" style="width:${(r.a - 1) / 4 * 100}%"></span></span>
      <span class="val">Ø ${fmt1(r.a)} <small class="${diff >= 0.2 ? 'up' : diff <= -0.2 ? 'down' : ''}">${diff >= 0 ? '+' : '−'}${fmt1(Math.abs(diff))}</small></span></div>`;
  }).join('');
}

/* ---------------- Jahr in Pixeln ---------------- */
let pixYear = null;
function pixels(year, compact) {
  const now = new Date();
  let html = '<div class="pix"><div></div>' + ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m) => `<div class="pm">${m}</div>`).join('');
  for (let d = 1; d <= 31; d++) {
    html += `<div class="pd">${d % 5 === 0 || d === 1 ? d : ''}</div>`;
    for (let m = 0; m < 12; m++) {
      const len = new Date(year, m + 1, 0).getDate();
      if (d > len) { html += '<div class="px none"></div>'; continue; }
      const key = `${year}-${pad(m + 1)}-${pad(d)}`;
      const e = state.entries[key];
      const fut = key > today();
      html += compact || fut ? `<div class="px ${e ? 'm' + e.m : ''} ${fut ? 'fut' : ''}"></div>`
        : `<button class="px ${e ? 'm' + e.m : ''}" data-day="${key}" aria-label="${esc(fmtDay(key))}${e ? ': ' + mood(e.m).l : ''}" data-tip="${esc(fmtDay(key))}: ${e ? mood(e.m).e + ' ' + mood(e.m).l : 'kein Eintrag'}"></button>`;
    }
  }
  return html + '</div>';
}
function viewPixels() {
  const now = new Date();
  pixYear = pixYear || now.getFullYear();
  const keys = Object.keys(state.entries).filter((d) => d.startsWith(pixYear + '-'));
  const counts = [1, 2, 3, 4, 5].map((v) => keys.filter((d) => state.entries[d].m === v).length);
  const years = [...new Set(Object.keys(state.entries).map((d) => +d.slice(0, 4)))];
  const minY = Math.min(now.getFullYear(), ...years);
  const monthAvg = Array.from({ length: 12 }, (_, m) => {
    const ks = keys.filter((d) => +d.slice(5, 7) === m + 1);
    return ks.length ? ks.reduce((s, d) => s + state.entries[d].m, 0) / ks.length : null;
  });
  const best = monthAvg.reduce((b, v, i) => (v !== null && (b === -1 || v > monthAvg[b]) ? i : b), -1);
  return `<a class="back" href="#/verlauf">‹ Verlauf</a>
    <div class="cal-head"><button data-pixyear="-1" ${pixYear <= minY ? 'disabled style="opacity:.3"' : ''} aria-label="Vorheriges Jahr">‹</button><h1 style="margin:0">Jahr in Pixeln ${pixYear}</h1><button data-pixyear="1" ${pixYear >= now.getFullYear() ? 'disabled style="opacity:.3"' : ''} aria-label="Nächstes Jahr">›</button></div>
    <section class="card">${pixels(pixYear)}
      <div class="legend-scale">${MOODS.map((md, i) => `<span><i class="m${md.v}"></i>${md.e} ${counts[i]}</span>`).join('')}</div>
      <p class="muted small" style="margin:8px 0 0">${keys.length} Einträge in ${pixYear}${best >= 0 ? ` · bester Monat: ${new Date(pixYear, best, 1).toLocaleDateString('de-DE', { month: 'long' })} (Ø ${fmt1(monthAvg[best])})` : ''}. Tippe auf einen Tag, um ihn zu öffnen.</p>
    </section>
    <a class="btn btn-soft btn-block" href="#/bericht">🖨️ Bericht als PDF speichern</a>`;
}

/* ---------------- Bericht zum Drucken / als PDF ---------------- */
let reportRange = '90', reportNotes = false;
function viewReport() {
  const now = new Date();
  const from = reportRange === 'jahr' ? `${now.getFullYear()}-01-01` : iso(addDays(now, -(+reportRange - 1)));
  const days = Object.keys(state.entries).filter((d) => d >= from && d <= today()).sort();
  const avg = days.length ? days.reduce((s, d) => s + state.entries[d].m, 0) / days.length : null;
  const good = days.length ? Math.round(days.filter((d) => state.entries[d].m >= state.settings.threshold).length / days.length * 100) : 0;
  const tagRows = influenceRows(days, allTags(), 'tags');
  const pplRows = influenceRows(days, PEOPLE, 'people');
  const label = { 30: 'letzte 30 Tage', 90: 'letzte 3 Monate', 365: 'letzte 12 Monate', jahr: 'Jahr ' + now.getFullYear() }[reportRange];
  const pts = reportRange === '30' ? series('30') : null;
  return `<div class="no-print">
      <a class="back" href="#/verlauf">‹ Verlauf</a>
      <div class="seg" role="group" aria-label="Zeitraum">${[['30', '30 Tage'], ['90', '3 Monate'], ['365', '12 Monate'], ['jahr', 'Dieses Jahr']].map(([v, l]) => `<button data-rrange="${v}" aria-pressed="${reportRange === v}">${l}</button>`).join('')}</div>
      <label class="row"><span>Notizen mit ausdrucken</span><input type="checkbox" id="repNotes" ${reportNotes ? 'checked' : ''}></label>
      <button class="btn btn-primary btn-block" data-action="print" style="margin:10px 0 6px">🖨️ Drucken oder als PDF speichern</button>
      <p class="muted small">Im Druckdialog „Als PDF speichern“ wählen. Praktisch auch für ein Gespräch mit Ärztin, Arzt oder Therapeut.</p>
    </div>
    <article class="report">
      <h1>Stimmungstagebuch</h1>
      <p class="muted">${esc(label)} · ${fmtDay(from, { day: 'numeric', month: 'long', year: 'numeric' })} bis ${fmtDay(today(), { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <div class="stats">
        <div class="stat"><b>${days.length}</b><span>Einträge</span></div>
        <div class="stat"><b>${avg === null ? '–' : `${mood(avg).e} ${fmt1(avg)}`}</b><span>Durchschnitt</span></div>
        <div class="stat"><b>${good} %</b><span>gute Tage</span></div>
      </div>
      ${pts && pts.some((p) => p.v !== null) ? `<section class="card"><h2>Verlauf</h2>${chart(pts, '30')}</section>` : ''}
      ${reportRange !== '30' ? `<section class="card"><h2>Jahr in Pixeln ${now.getFullYear()}</h2>${pixels(now.getFullYear(), true)}<div class="legend-scale">${MOODS.map((md) => `<span><i class="m${md.v}"></i>${md.l}</span>`).join('')}</div></section>` : ''}
      ${correlations(days)}
      ${tagRows.length ? `<section class="card bars"><h2>Stichworte</h2><p class="muted small">Ø Stimmung an Tagen mit dem Stichwort und Unterschied zu Tagen ohne.</p>${influenceHtml(tagRows)}</section>` : ''}
      ${pplRows.length ? `<section class="card bars"><h2>Menschen</h2>${influenceHtml(pplRows)}</section>` : ''}
      <section class="card"><h2>Einträge</h2><table class="rtab"><thead><tr><th>Datum</th><th>Stimmung</th><th>Faktoren</th>${reportNotes ? '<th>Notiz</th>' : ''}</tr></thead><tbody>
        ${days.slice().reverse().map((d) => {
          const e = state.entries[d];
          const fx = [e.sleep != null && `Schlaf ${fmtH(e.sleep)}`, e.move != null && `Bewegung ${e.move} Min.`, e.energy && `Energie ${e.energy}/5`, e.stress && `Stress ${e.stress}/5`, e.screen != null && `Bildschirm ${fmtH(e.screen)}`, ...(e.tags || []), ...(e.people || [])].filter(Boolean).join(', ');
          return `<tr><td>${esc(fmtDay(d, { day: '2-digit', month: '2-digit', year: '2-digit' }))}</td><td>${mood(e.m).e} ${e.m}</td><td>${esc(fx)}</td>${reportNotes ? `<td>${esc(e.note || '')}</td>` : ''}</tr>`;
        }).join('')}</tbody></table></section>
      <p class="muted small">Erstellt mit dem Stimmungstagebuch aus dem BTV-App-Store am ${fmtDay(today(), { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
    </article>`;
}
