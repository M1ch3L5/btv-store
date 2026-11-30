'use strict';

/* =========================================================
   Tape-Anleitung
   – Auswahl nach Sportart (u. a. Volleyball), Gelenk und Tape-Art
   – bebilderte Schritt-für-Schritt-Strecke (eigene SVG-Zeichnungen)
   – Link zu Anleitungsvideos (YouTube-Suche)
   – Grundlagen: Tape-Arten, Regeln, wann zum Arzt
   ========================================================= */

const { bodies, techniques, basics, sports } = self.TAPE;
const SPORT = Object.fromEntries(sports.map((x) => [x.id, x]));
const TECH = Object.fromEntries(techniques.map((x) => [x.id, x]));
const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND = { rigid: 'Starres Tape', kinesio: 'Kinesio-Tape' };

/* ---------------- Zeichnung ----------------
   Zeigt die Körperstelle mit allen Streifen bis zum Schritt "upto".
   Streifen des aktuellen Schritts sind kräftig (und werden „aufgeklebt“),
   frühere blass. */
const DEFS = `<defs>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="tsh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.8"/></filter>
  <linearGradient id="skinlight" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="260" y2="290"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#6b3a22" stop-opacity=".22"/></linearGradient>
</defs>`;
function drawing(t, upto, { animate = false, small = false } = {}) {
  const strip = (p, cls) => {
    const edge = `var(--${p.k}-edge)`, core = `var(--${p.k})`;
    const hl = cls === 'tape-now' && !small
      ? `<path d="${p.d}" fill="none" stroke="var(--hl)" stroke-width="${p.w + 12}" stroke-opacity=".6" stroke-linejoin="round"/>` : '';
    const anim = animate ? 'pathLength="1" style="--len:1;stroke-dasharray:1"' : '';
    /* flacher Streifen: weicher Schatten, Kante, Fläche; Kinesio mit feiner Längsstruktur, starres Tape mit Gewebe-Kante */
    const texture = p.k === 'kinesio'
      ? `<path d="${p.d}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1" stroke-dasharray="6 4" stroke-linejoin="round"/>`
      : `<path d="${p.d}" fill="none" stroke="var(--rigid-edge)" stroke-opacity=".18" stroke-width="${p.w - 4}" stroke-dasharray="1 2.5" stroke-linejoin="round"/>`;
    return `<g class="${cls}">${hl}
      <path d="${p.d}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="${p.w + 1}" stroke-linejoin="round" transform="translate(1.2 2)" filter="url(#tsh)"/>
      <path d="${p.d}" fill="none" stroke="${edge}" stroke-width="${p.w + 2}" stroke-linejoin="round"/>
      <path class="core" d="${p.d}" fill="none" stroke="${core}" stroke-width="${p.w}" stroke-linejoin="round" ${anim}/>
      ${small ? '' : texture}
    </g>`;
  };
  let out = '';
  t.steps.forEach((s, i) => {
    if (i > upto) return;
    s.tape.forEach((p) => { out += strip(p, i === upto ? 'tape-now' : 'tape-prev'); });
  });
  return `<svg viewBox="0 0 300 300" role="img" aria-label="${esc(t.title)}, Schritt ${upto + 1}">${DEFS}${bodies[t.body]}${out}</svg>`;
}
/* Für Vorschaubilder: alle Streifen kräftig */
function preview(t) {
  const all = t.steps.reduce((acc, s, i) => (s.tape.length ? i : acc), 0);
  return drawing({ ...t, steps: t.steps.map((s, i) => ({ ...s, tape: s.tape })) }, all, { small: true })
    .replace(/class="tape-prev"/g, 'class=""');
}

/* ---------------- Ansichten ---------------- */
let filter = 'Alle';
let kindFilter = 'alle';
let sportFilter = (() => { try { return localStorage.getItem('tape.sport') || ''; } catch { return ''; } })();
function viewHome() {
  const sp = SPORT[sportFilter];
  const sportIds = sp ? sp.list.map(([id]) => id) : null;
  const byKind = techniques.filter((t) => (kindFilter === 'alle' || t.kind === kindFilter) && (!sportIds || sportIds.includes(t.id)))
    .sort((a, b) => (sportIds ? sportIds.indexOf(a.id) - sportIds.indexOf(b.id) : 0));
  const joints = ['Alle', ...new Set(byKind.map((t) => t.joint))];
  if (!joints.includes(filter)) filter = 'Alle';
  const list = byKind.filter((t) => filter === 'Alle' || t.joint === filter);
  const n = (k) => techniques.filter((t) => k === 'alle' || t.kind === k).length;
  return `<h1>Was möchtest du tapen?</h1>
    <p class="muted small">Wähle eine Technik für eine bebilderte Schritt-für-Schritt-Anleitung mit Videos.</p>
    <p class="label">Sportart</p>
    <div class="filters" role="group" aria-label="Sportart"><button data-sport="" aria-pressed="${!sp}">Alle Sportarten</button>${sports.map((x) => `<button data-sport="${x.id}" aria-pressed="${sportFilter === x.id}">${x.icon} ${esc(x.name)}</button>`).join('')}</div>
    ${sp ? `<section class="card sportrec"><h2>${sp.icon} Häufig getapt im ${esc(sp.name)}</h2><ul class="small">${sp.list.filter(([id]) => TECH[id]).map(([id, why]) => `<li><a href="#/t/${id}"><b>${esc(TECH[id].title)}</b></a> – ${esc(why)}</li>`).join('')}</ul></section>` : ''}
    <div class="seg" role="group" aria-label="Tape-Art">${[['alle', 'Alle'], ['rigid', 'Starres Tape'], ['kinesio', 'Kinesio-Tape']].map(([k, l]) => `<button data-kind="${k}" aria-pressed="${kindFilter === k}">${l} <small>${n(k)}</small></button>`).join('')}</div>
    <div class="filters" role="group" aria-label="Körperstelle">${joints.map((j) => `<button data-filter="${esc(j)}" aria-pressed="${filter === j}">${esc(j)}</button>`).join('')}</div>
    <div class="grid">${list.map((t) => `<a class="tile" href="#/t/${t.id}">${preview(t)}
      <div class="tb"><h3>${t.emoji} ${esc(t.title)}</h3><p>${esc(t.sub)}</p><span class="badge ${t.kind}">${KIND[t.kind]}</span></div></a>`).join('')}</div>
    <div class="notice" style="margin-top:16px"><b>Wichtig:</b> Tapen ersetzt keine Untersuchung. Frische Verletzungen zuerst nach der PECH-Regel versorgen und ärztlich abklären lassen. <a href="#/grundlagen">Mehr in den Grundlagen</a></div>`;
}

let stepIdx = 0;
function viewTechnique(t) {
  const s = t.steps[stepIdx];
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(t.video);
  return `<a class="back" href="#/">‹ Alle Techniken</a>
    <h1>${t.emoji} ${esc(t.title)}</h1>
    <div class="meta"><span>${esc(t.sub)}</span><span>${KIND[t.kind]}</span><span>⏱ ${esc(t.time)}</span><span>${esc(t.level)}</span></div>

    <section class="card player" aria-live="polite">
      <div id="drawing">${drawing(t, stepIdx, { animate: true })}</div>
      <div class="legend"><span><i style="background:var(--hl);opacity:.6"></i>dieser Schritt</span><span><i style="background:var(--${t.kind});border:1px solid var(--${t.kind}-edge)"></i>${KIND[t.kind]}</span></div>
      <div class="pb">
        <div class="count">Schritt ${stepIdx + 1} von ${t.steps.length}</div>
        <h2>${esc(s.t)}</h2>
        <p>${esc(s.d)}</p>
        <div class="nav">
          <button class="btn btn-soft" data-step="${stepIdx - 1}" ${stepIdx === 0 ? 'disabled' : ''}>‹ Zurück</button>
          ${stepIdx < t.steps.length - 1 ? `<button class="btn btn-primary" data-step="${stepIdx + 1}">Weiter ›</button>` : `<a class="btn btn-primary" href="#/">✓ Fertig</a>`}
        </div>
        <div class="dots">${t.steps.map((_, i) => `<button data-step="${i}" aria-label="Schritt ${i + 1}" aria-current="${i === stepIdx}"></button>`).join('')}</div>
      </div>
    </section>

    <a class="btn btn-video btn-block" href="${yt}" target="_blank" rel="noopener">▶ Anleitungsvideos auf YouTube ansehen</a>
    <p class="muted small center" style="margin-top:6px">Öffnet eine YouTube-Suche. Achte auf Videos von Physiotherapeuten oder Sportmedizinern.</p>

    <section class="card"><h2>Wann sinnvoll?</h2><p class="small">${esc(t.when)}</p></section>
    <section class="card"><h2>Material</h2><ul class="small">${t.material.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></section>

    <section class="card"><h2>Alle Schritte im Überblick</h2>
      <div class="strip">${t.steps.map((st, i) => `<button class="sstep ${i === stepIdx ? 'on' : ''}" data-step="${i}">${drawing(t, i, { small: true })}
        <div><b>${i + 1}. ${esc(st.t)}</b><span>${esc(st.d)}</span></div></button>`).join('')}</div>
    </section>

    <div class="notice danger"><b>Sofort abnehmen</b> bei Kribbeln, Taubheit, Blässe, Kälte oder zunehmenden Schmerzen.</div>`;
}

function viewBasics() {
  return `<h1>Grundlagen</h1>
    <section class="card"><h2>🩹 Welches Tape wofür?</h2>${basics.types.map((x) => `<p class="small"><b>${esc(x.t)}</b><br>${esc(x.d)}</p>`).join('')}</section>
    <section class="card"><h2>✅ Regeln fürs Tapen</h2><ul class="small">${basics.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>
    <section class="card"><h2>🏥 Lieber zum Arzt, wenn …</h2><ul class="small">${basics.doctor.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>
    <section class="card"><h2>✂️ Tape abnehmen</h2><ul class="small">${basics.remove.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>
    <p class="muted small">Die Anleitungen und Zeichnungen sind vereinfacht und dienen der Orientierung. Lass dir eine Technik am besten einmal von einer Physiotherapeutin oder einem Physiotherapeuten zeigen.</p>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}

/* ---------------- Router ---------------- */
let currentId = null;
function route() {
  const [page, id] = location.hash.replace(/^#\/?/, '').split('/');
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (page === 't' ? '' : page || '')));
  const t = page === 't' && techniques.find((x) => x.id === id);
  if (t) {
    if (currentId !== id) { stepIdx = 0; currentId = id; }
    view.innerHTML = viewTechnique(t);
  } else {
    currentId = null;
    view.innerHTML = page === 'grundlagen' ? viewBasics() : viewHome();
  }
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

function goStep(i) {
  const t = techniques.find((x) => x.id === currentId);
  if (!t || i < 0 || i >= t.steps.length) return;
  stepIdx = i;
  const y = window.scrollY;
  route();
  window.scrollTo(0, Math.min(y, document.querySelector('.player').offsetTop - 70));
}

view.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.sport !== undefined) { sportFilter = b.dataset.sport; filter = 'Alle'; try { localStorage.setItem('tape.sport', sportFilter); } catch { /* egal */ } route(); }
  else if (b.dataset.filter) { filter = b.dataset.filter; route(); }
  else if (b.dataset.kind) { kindFilter = b.dataset.kind; route(); }
  else if (b.dataset.step !== undefined) goStep(+b.dataset.step);
});

/* Wischen auf der Zeichnung: links = weiter, rechts = zurück */
let touchX = null;
view.addEventListener('touchstart', (e) => { if (e.target.closest('#drawing')) touchX = e.touches[0].clientX; }, { passive: true });
view.addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 50) goStep(stepIdx + (dx < 0 ? 1 : -1));
});
document.addEventListener('keydown', (e) => {
  if (!currentId) return;
  if (e.key === 'ArrowRight') goStep(stepIdx + 1);
  if (e.key === 'ArrowLeft') goStep(stepIdx - 1);
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
route();
