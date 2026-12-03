'use strict';

/* =========================================================
   Schmöker – deine Bücher
   Regal & Wunschliste, Lesestatus mit Fortschritt, Sterne, Notizen, Zitate,
   Seitenfotos, Schlagwörter, Standort, Verleihen, Leseziel & Statistik.
   Alles bleibt auf dem Gerät (IndexedDB), nur die Buchsuche fragt online nach.
   ========================================================= */

const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtDate = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (s ? new Date(s + 'T12:00').toLocaleDateString('de-DE', o) : '');
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmtNum = (n) => (n == null ? '–' : n.toLocaleString('de-DE', { maximumFractionDigits: 1 }));

const STATUS = {
  will: { label: 'Will ich lesen', short: 'Will lesen', icon: '🔖' },
  lese: { label: 'Lese ich', short: 'Lese ich', icon: '📖' },
  gelesen: { label: 'Gelesen', short: 'Gelesen', icon: '✅' },
  abgebrochen: { label: 'Abgebrochen', short: 'Abgebr.', icon: '⏸️' }
};
const FORMATS = { buch: { label: 'Gedrucktes Buch', icon: '📕' }, ebook: { label: 'E-Book', icon: '📱' }, hoerbuch: { label: 'Hörbuch', icon: '🎧' } };

/* ---------------- Zustand ---------------- */
let books = [];
const SKEY = 'schmoeker.settings';
let settings = { goal: 12, view: 'grid', sort: 'added', ...(() => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch { return {}; } })() };
const saveSettings = () => { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch { /* egal */ } };
const byId = (id) => books.find((b) => b.id === id);
async function saveBook(b) {
  b.updated = Date.now();
  const i = books.findIndex((x) => x.id === b.id);
  if (i >= 0) books[i] = b; else books.push(b);
  try { await DB.put(b); } catch { toast('Speichern nicht möglich (Speicher voll?)'); }
}
function newBook(info = {}, list = 'regal') {
  return {
    id: uid(), created: Date.now(), updated: Date.now(), list,
    title: info.title || '', subtitle: info.subtitle || '', authors: info.authors || [], series: info.series || '', seriesNo: info.seriesNo || '',
    isbn: info.isbn || '', publisher: info.publisher || '', year: info.year || null, pages: info.pages || null, hours: info.hours || null,
    language: info.language || '', genre: info.genre || '', tags: info.tags || [], format: info.format || 'buch', location: info.location || '',
    status: info.status || 'will', start: info.start || '', end: info.end || '', reads: info.reads || [], page: info.page || 0,
    rating: info.rating || 0, notes: info.notes || '', quotes: [], photos: [], cover: null, coverUrl: info.coverUrl || '', desc: info.desc || '', lent: null, lentLog: []
  };
}
const authorTxt = (b) => (b.authors || []).join(', ');
const lastName = (a) => { const s = String(a || '').trim(); if (s.includes(',')) return s.split(',')[0].trim(); return s.split(/\s+/).pop(); };

/* ---------------- Bilder ---------------- */
const imgUrls = new Map();
async function fillImages(root = view) {
  for (const el of root.querySelectorAll('img[data-img]')) {
    const id = el.dataset.img;
    if (!imgUrls.has(id)) { try { const b = await DB.img(id); if (b) imgUrls.set(id, URL.createObjectURL(b)); } catch { /* egal */ } }
    if (imgUrls.has(id)) el.src = imgUrls.get(id);
  }
}
async function storeImage(blob) { const id = uid(); await DB.putImg(id, blob); return id; }
function hashColor(s) {
  let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pal = [['#8a4b2a', '#5b2e17'], ['#2f5d50', '#1d3b33'], ['#6b3f7a', '#3f2249'], ['#9a6a1f', '#6a4510'], ['#2f4f7a', '#1c304d'], ['#8a2f3c', '#561c25'], ['#556b2f', '#34421b'], ['#5a5a6e', '#35353f']];
  return pal[h % pal.length];
}
function cover(b, extra = '') {
  const prog = b.status === 'lese' && b.pages && b.page ? `<span class="prog"><i style="width:${Math.min(100, b.page / b.pages * 100)}%"></i></span>` : '';
  if (b.cover) return `<span class="cover">${extra}<img data-img="${b.cover}" alt="">${prog}</span>`;
  if (b.coverUrl) return `<span class="cover">${extra}<img src="${esc(b.coverUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('gen');this.remove()">${prog}</span>`;
  const [c1, c2] = hashColor(b.title + authorTxt(b));
  return `<span class="cover gen" style="--c1:${c1};--c2:${c2}">${extra}<b>${esc(b.title || 'Ohne Titel')}</b><small>${esc(authorTxt(b))}</small>${prog}</span>`;
}
function stars(r, size = '') {
  let h = '';
  for (let i = 1; i <= 5; i++) h += `<i class="${r >= i ? 'f' : r >= i - 0.5 ? 'h' : ''}">★</i>`;
  return `<span class="stars" style="${size ? 'font-size:' + size : ''}" aria-label="${fmtNum(r)} von 5 Sternen">${h}</span>`;
}
function bookTile(b) {
  const badge = b.status === 'gelesen' ? '<span class="badge">✓</span>' : b.status === 'lese' ? '<span class="badge">📖</span>' : b.lent ? '<span class="badge">🤝</span>' : '';
  return `<a class="bk" href="#/buch/${b.id}">${cover(b, badge)}<span class="t">${esc(b.title)}</span><span class="a">${esc(authorTxt(b))}</span>${b.rating ? stars(b.rating, '.7rem') : ''}</a>`;
}
function bookRow(b) {
  return `<a class="row" href="#/buch/${b.id}">${cover(b)}<span class="info"><b>${esc(b.title)}</b><small>${esc(authorTxt(b))}${b.series ? ` · ${esc(b.series)}${b.seriesNo ? ' ' + esc(b.seriesNo) : ''}` : ''}</small>
    <small>${STATUS[b.status].icon} ${STATUS[b.status].short}${b.rating ? ' · ' + stars(b.rating, '.72rem') : ''}${b.location ? ' · 📍 ' + esc(b.location) : ''}</small></span></a>`;
}

/* ---------------- Lesen: Status & Durchgänge ---------------- */
function setStatus(b, st) {
  const t = today();
  if (st === b.status) return;
  if (st === 'lese') { if (!b.start || b.status === 'gelesen') b.start = t; if (b.status === 'gelesen') b.page = 0; b.end = ''; }
  if (st === 'gelesen') {
    b.end = b.end && b.status === 'gelesen' ? b.end : t;
    if (b.pages) b.page = b.pages;
    b.reads = [...(b.reads || []), { start: b.start || '', end: b.end }];
  }
  if (st === 'abgebrochen') b.end = t;
  if (st === 'will') { b.start = ''; b.end = ''; b.page = 0; }
  b.status = st;
}
const finishedReads = () => books.flatMap((b) => (b.reads || []).filter((r) => r.end).map((r) => ({ b, ...r })));

/* ---------------- Start ---------------- */
function viewHome() {
  const reg = books.filter((b) => b.list === 'regal');
  const reading = reg.filter((b) => b.status === 'lese').sort((a, b) => b.updated - a.updated);
  const y = new Date().getFullYear();
  const doneYear = finishedReads().filter((r) => r.end.startsWith(String(y))).length;
  const goal = settings.goal || 0;
  const recent = books.slice().sort((a, b) => b.created - a.created).slice(0, 12);
  const overdue = books.filter((b) => b.lent && b.lent.due && b.lent.due < today());
  const h = new Date().getHours();
  if (!books.length) {
    return `<p class="hello">${h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'}! 📚</p>
      <section class="card empty"><div class="big">📖</div><h2>Dein Regal ist noch leer</h2>
        <p class="muted">Scanne den Barcode hinten auf einem Buch, suche nach Titel oder Autor oder trag es von Hand ein.</p>
        <div class="btn-row"><a class="btn btn-primary" href="#/neu/scan">📷 Barcode scannen</a><a class="btn" href="#/neu/suche">🔎 Suchen</a></div></section>
      <section class="card small"><h3>So funktioniert Schmöker</h3><ul style="margin:0;padding-left:18px">
        <li>Regal und Wunschliste mit Lesestatus, Sternen, Notizen, Zitaten und Seitenfotos</li>
        <li>Leseziel und Statistik, Verleihen mit Erinnerung</li><li>Alles bleibt auf deinem Gerät. Sichere es ab und zu unter „Mehr“.</li></ul></section>`;
  }
  return `<p class="hello">${h < 11 ? 'Guten Morgen' : h < 18 ? 'Schön, dass du da bist' : 'Guten Abend'} 📚</p>
    <p class="muted small">${reg.length} ${reg.length === 1 ? 'Buch' : 'Bücher'} im Regal${books.length - reg.length ? ` · ${books.length - reg.length} auf der Wunschliste` : ''}</p>
    ${overdue.length ? `<a class="card lent-box" href="#/verliehen" style="display:block;text-decoration:none;color:inherit">🤝 <b>${overdue.length} ${overdue.length === 1 ? 'Buch ist' : 'Bücher sind'} überfällig</b><br><span class="small muted">${overdue.map((b) => `${esc(b.title)} bei ${esc(b.lent.to)}`).join(' · ')}</span></a>` : ''}
    <h2 class="sec">Lese ich gerade</h2>
    ${reading.length ? reading.map((b) => `<section class="card reading">${`<a href="#/buch/${b.id}">${cover(b)}</a>`}
      <div class="info"><a href="#/buch/${b.id}" style="color:inherit;text-decoration:none"><b>${esc(b.title)}</b><span class="small muted">${esc(authorTxt(b))}</span></a>
        ${progressHtml(b)}
        <form class="page-in" data-pageform="${b.id}"><input type="number" inputmode="numeric" min="0" ${b.pages ? `max="${b.pages}"` : ''} value="${b.page || ''}" placeholder="${b.format === 'hoerbuch' ? 'Prozent' : 'Seite'}" aria-label="Aktuelle Seite"><button class="btn btn-sm">Speichern</button><button type="button" class="btn btn-sm" data-finish="${b.id}">✓ Fertig</button></form>
      </div></section>`).join('')
    : `<section class="card small muted">Gerade liest du nichts. Wähle im Regal ein Buch und setze es auf „Lese ich“. ${reg.some((b) => b.status === 'will') ? `<a href="#/regal?st=will">Deine ungelesenen Bücher ›</a>` : ''}</section>`}
    ${goal ? `<a class="card goal" href="#/statistik" style="text-decoration:none;color:inherit">${ring(doneYear, goal)}<div><b style="font-family:var(--serif);font-size:1.1rem">Leseziel ${y}</b><p class="small muted" style="margin:2px 0 0">${doneYear} von ${goal} Büchern gelesen${doneYear >= goal ? ' – geschafft! 🎉' : (() => { const left = goal - doneYear; const weeks = Math.max(1, Math.ceil((new Date(y, 11, 31) - new Date()) / 6048e5)); return ` · noch ${left}, etwa ${fmtNum(left / weeks)} pro Woche`; })()}</p></div></a>` : ''}
    <h2 class="sec">Zuletzt hinzugefügt <a href="#/regal">Alle ›</a></h2>
    <div class="hrow">${recent.map(bookTile).join('')}</div>`;
}
function progressHtml(b) {
  if (b.format === 'hoerbuch') { const p = Math.min(100, b.page || 0); return `<div class="pbar"><i style="width:${p}%"></i></div><span class="small muted">${p} % gehört${b.hours ? ` · ca. ${fmtNum(b.hours * (100 - p) / 100)} Std. übrig` : ''}</span>`; }
  if (!b.pages) return `<span class="small muted">${b.page ? `Seite ${b.page}` : 'Seitenzahl unbekannt'}</span>`;
  const p = Math.min(100, (b.page || 0) / b.pages * 100);
  return `<div class="pbar"><i style="width:${p}%"></i></div><span class="small muted">Seite ${b.page || 0} von ${b.pages} · ${Math.round(p)} %${b.page < b.pages ? ` · noch ${b.pages - (b.page || 0)} Seiten` : ''}</span>`;
}
function ring(v, max) {
  const r = 36, c = 2 * Math.PI * r, p = Math.min(1, max ? v / max : 0);
  return `<svg class="ring" viewBox="0 0 86 86"><circle class="bgc" cx="43" cy="43" r="${r}"/><circle class="fg" cx="43" cy="43" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/><text x="43" y="51">${v}</text></svg>`;
}

/* ---------------- Regal & Wunschliste ---------------- */
let F = { q: '', st: '', min: 0, tag: '', genre: '', lang: '', format: '', loc: '' };
const SORTS = { added: 'Zuletzt hinzugefügt', title: 'Titel A–Z', author: 'Autor A–Z', series: 'Reihe & Band', year: 'Erscheinungsjahr', rating: 'Bewertung', pages: 'Seitenzahl', read: 'Zuletzt gelesen' };
function filtered(list) {
  const q = F.q.trim().toLowerCase();
  let out = books.filter((b) => b.list === list);
  if (q) out = out.filter((b) => [b.title, b.subtitle, authorTxt(b), b.series, b.isbn, b.publisher, (b.tags || []).join(' '), b.notes].join(' ').toLowerCase().includes(q));
  if (F.st) out = out.filter((b) => b.status === F.st);
  if (F.min) out = out.filter((b) => b.rating >= F.min);
  if (F.tag) out = out.filter((b) => (b.tags || []).includes(F.tag));
  if (F.genre) out = out.filter((b) => b.genre === F.genre);
  if (F.lang) out = out.filter((b) => (LANGS[b.language] || b.language) === F.lang);
  if (F.format) out = out.filter((b) => b.format === F.format);
  if (F.loc) out = out.filter((b) => b.location === F.loc);
  const s = settings.sort, cmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'de', { sensitivity: 'base', numeric: true });
  const lastRead = (b) => ((b.reads || []).map((r) => r.end).sort().pop() || '');
  const sorters = {
    added: (a, b) => b.created - a.created, title: (a, b) => cmp(a.title.replace(/^(der|die|das|the|ein|eine) /i, ''), b.title.replace(/^(der|die|das|the|ein|eine) /i, '')),
    author: (a, b) => cmp(lastName(a.authors[0]), lastName(b.authors[0])) || cmp(a.series, b.series) || (num(a.seriesNo) || 0) - (num(b.seriesNo) || 0) || cmp(a.title, b.title),
    series: (a, b) => (!a.series - !b.series) || cmp(a.series, b.series) || (num(a.seriesNo) || 0) - (num(b.seriesNo) || 0) || cmp(a.title, b.title),
    year: (a, b) => (b.year || 0) - (a.year || 0), rating: (a, b) => b.rating - a.rating || cmp(a.title, b.title),
    pages: (a, b) => (b.pages || 0) - (a.pages || 0), read: (a, b) => cmp(lastRead(b), lastRead(a))
  };
  return out.sort(sorters[s] || sorters.added);
}
const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
function viewShelf(list) {
  const all = books.filter((b) => b.list === list);
  const items = filtered(list);
  const wish = list === 'wunsch';
  const active = [['st', F.st && STATUS[F.st].label], ['min', F.min && `ab ${fmtNum(F.min)} ★`], ['tag', F.tag && '🏷️ ' + F.tag], ['genre', F.genre], ['lang', F.lang], ['format', F.format && FORMATS[F.format].label], ['loc', F.loc && '📍 ' + F.loc]].filter(([, v]) => v);
  let body;
  if (!all.length) {
    body = wish ? `<section class="card empty"><div class="big">🎁</div><h2>Noch keine Wünsche</h2><p class="muted">Bücher, die du haben oder lesen möchtest, landen hier. Beim Hinzufügen einfach „Auf die Wunschliste“ wählen.</p><a class="btn btn-primary" href="#/neu/suche">🔎 Buch suchen</a></section>`
      : `<section class="card empty"><div class="big">📚</div><h2>Noch keine Bücher</h2><a class="btn btn-primary" href="#/neu">＋ Erstes Buch hinzufügen</a></section>`;
  } else if (!items.length) body = '<p class="muted center">Keine Bücher passen zu Suche und Filter.</p>';
  else if (settings.view === 'list') body = `<section class="card blist">${items.map(bookRow).join('')}</section>`;
  else if (settings.sort === 'series') {
    let lastS = null; body = `<div class="shelf">${items.map((b) => { const head = b.series && b.series !== lastS ? `<div class="series-head">${esc(b.series)}</div>` : !b.series && lastS ? '<div class="series-head">Ohne Reihe</div>' : ''; lastS = b.series || ''; return head + bookTile(b); }).join('')}</div>`;
  } else body = `<div class="shelf">${items.map(bookTile).join('')}</div>`;
  return `<h1>${wish ? '🎁 Wunschliste' : '📚 Mein Regal'}</h1>
    ${all.length ? `<form class="search-row" id="shelfSearch"><input type="search" id="q" value="${esc(F.q)}" placeholder="Titel, Autor, Reihe, ISBN …" autocomplete="off" enterkeyhint="search"><button type="button" class="icon-btn" data-action="filters" aria-label="Filter">⚙️</button></form>
    ${wish ? '' : `<div class="filters">${[['', 'Alle'], ...Object.entries(STATUS).map(([k, s]) => [k, s.icon + ' ' + s.short])].map(([k, l]) => `<button class="chip" data-fst="${k}" aria-pressed="${F.st === k}">${l}</button>`).join('')}</div>`}
    ${active.filter(([k]) => k !== 'st' || wish).length ? `<div class="chips" style="margin:0 0 10px">${active.filter(([k]) => k !== 'st').map(([k, v]) => `<button class="chip on" data-fclear="${k}">${esc(v)} ✕</button>`).join('')}</div>` : ''}
    <div class="toolbar"><span id="shelfCount">${items.length} von ${all.length}</span><span style="display:flex;gap:6px;align-items:center"><select id="sort" aria-label="Sortierung">${Object.entries(SORTS).map(([k, l]) => `<option value="${k}" ${settings.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button class="icon-btn" data-action="view" aria-label="Ansicht wechseln">${settings.view === 'list' ? '▦' : '☰'}</button></span></div>` : ''}
    <div id="shelfBody">${body}</div>`;
}
function filterDialog() {
  const all = books;
  const opts = (vals, cur) => `<option value="">alle</option>${vals.map((v) => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('')}`;
  const dlg = $('dlg');
  dlg.innerHTML = `<form id="filterForm"><div class="d-head"><h2>Filter</h2><button type="button" class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    <label class="field">Bewertung mindestens<select name="min">${[0, 1, 2, 3, 3.5, 4, 4.5, 5].map((v) => `<option value="${v}" ${F.min === v ? 'selected' : ''}>${v ? fmtNum(v) + ' ★' : 'egal'}</option>`).join('')}</select></label>
    <label class="field">Schlagwort<select name="tag">${opts(uniq(all.flatMap((b) => b.tags || [])), F.tag)}</select></label>
    <div class="grid2"><label class="field">Genre<select name="genre">${opts(uniq(all.map((b) => b.genre)), F.genre)}</select></label>
      <label class="field">Sprache<select name="lang">${opts(uniq(all.map((b) => LANGS[b.language] || b.language)), F.lang)}</select></label></div>
    <div class="grid2"><label class="field">Format<select name="format"><option value="">alle</option>${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}" ${F.format === k ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>
      <label class="field">Standort<select name="loc">${opts(uniq(all.map((b) => b.location)), F.loc)}</select></label></div>
    <div class="btn-row"><button type="button" class="btn" data-action="filter-reset">Zurücksetzen</button><button class="btn btn-primary">Anwenden</button></div></form>`;
  dlg.showModal();
}

/* ---------------- Hinzufügen ---------------- */
let addTab = 'scan', lastResults = [], pending = null, batch = false;
function viewAdd(tab) {
  addTab = tab || addTab;
  const tabs = [['scan', '📷 Scannen'], ['suche', '🔎 Suchen'], ['isbn', '🔢 ISBN'], ['hand', '✍️ Von Hand']];
  let body = '';
  if (addTab === 'scan') {
    body = `<div class="scan-box" id="scanBox"><video id="scanVideo" playsinline muted autoplay></video><div class="frame"></div><div class="laser"></div><div class="scan-msg" id="scanMsg">Kamera wird gestartet …</div></div>
      <label class="field" style="display:flex;gap:10px;align-items:center;font-weight:500"><input type="checkbox" id="batch" ${batch ? 'checked' : ''} style="width:20px;height:20px"> Stapel-Modus: jedes erkannte Buch direkt ins Regal und weiter scannen</label>
      <p class="small muted">Halte den Strichcode (ISBN, meist hinten unten) in den Rahmen. Klappt es nicht, mach ein Foto vom Barcode:</p>
      <label class="btn btn-block">📸 Barcode-Foto auswählen<input type="file" accept="image/*" capture="environment" id="scanPhoto" hidden></label>
      <div id="scanResult" style="margin-top:12px"></div>`;
  } else if (addTab === 'suche') {
    body = `<form id="searchForm" class="search-row"><input type="search" id="sq" placeholder="Titel, Autor oder beides" autocomplete="off" enterkeyhint="search" required><button class="btn btn-primary">Suchen</button></form>
      <div id="results"></div><p class="small muted">Buchdaten von Google Books und Open Library.</p>`;
  } else if (addTab === 'isbn') {
    body = `<form id="isbnForm" class="search-row"><input id="isbnIn" inputmode="numeric" placeholder="ISBN, z. B. 978-3-…" autocomplete="off" required><button class="btn btn-primary">Suchen</button></form>
      <p class="small muted">Die ISBN steht über dem Strichcode oder im Impressum. 10- und 13-stellige ISBN funktionieren.</p><div id="isbnResult"></div>`;
  } else body = editForm(null);
  return `<h1>Buch hinzufügen</h1><div class="seg" role="group" aria-label="Wie hinzufügen?">${tabs.map(([k, l]) => `<button data-addtab="${k}" aria-pressed="${addTab === k}">${l}</button>`).join('')}</div>${body}`;
}
function haveIsbn(isbn) { return isbn && books.find((b) => b.isbn === isbn); }
function resultRow(r, i) {
  const have = haveIsbn(r.isbn);
  const tmp = { ...newBook(r), id: 'r' + i };
  return `<button class="res" data-pick="${i}">${cover(tmp)}<span style="flex:1;min-width:0"><b>${esc(r.title)}</b><small>${esc(r.authors.join(', '))}${r.year ? ' · ' + r.year : ''}</small>
    <small>${[r.pages && r.pages + ' Seiten', LANGS[r.language] || r.language, r.publisher].filter(Boolean).map(esc).join(' · ')}</small>${have ? `<small class="have">✓ schon ${have.list === 'wunsch' ? 'auf der Wunschliste' : 'im Regal'}</small>` : ''}</span></button>`;
}
function previewHtml(info) {
  const tmp = { ...newBook(info), id: 'prev' };
  const have = haveIsbn(info.isbn);
  return `<section class="card preview"><div class="bhead">${cover(tmp)}<div style="min-width:0"><h1>${esc(info.title)}</h1>${info.subtitle ? `<p class="sub">${esc(info.subtitle)}</p>` : ''}<p class="by">${esc(info.authors.join(', '))}</p>
      <p class="meta">${[info.year, info.publisher, info.pages && info.pages + ' Seiten', LANGS[info.language] || info.language, info.isbn && 'ISBN ' + info.isbn].filter(Boolean).map(esc).join(' · ')}</p></div></div>
    ${have ? `<p class="have small">✓ Dieses Buch ist schon ${have.list === 'wunsch' ? 'auf deiner Wunschliste' : 'in deinem Regal'}. <a href="#/buch/${have.id}">Ansehen ›</a></p>` : ''}
    <div class="grid2"><label class="field">Format<select id="pvFormat">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}">${f.icon} ${f.label}</option>`).join('')}</select></label>
      <label class="field">Status<select id="pvStatus">${Object.entries(STATUS).map(([k, s]) => `<option value="${k}">${s.icon} ${s.label}</option>`).join('')}</select></label></div>
    <div class="btn-row"><button class="btn btn-primary" data-add="regal">📚 Ins Regal</button><button class="btn" data-add="wunsch">🎁 Auf die Wunschliste</button></div>
    <p class="small muted" style="margin:8px 0 0">Daten von ${esc(info.source || 'online')}. Alles lässt sich danach bearbeiten.</p></section>`;
}
async function addFromInfo(info, list, opts = {}) {
  const b = newBook({ ...info, format: opts.format || 'buch' }, list);
  if (opts.status) setStatus(b, opts.status);
  await saveBook(b);
  if (info.coverUrl) fetchCover(info.coverUrl).then(async (blob) => { b.cover = await storeImage(blob); await saveBook(b); }).catch(() => { /* Cover bleibt als Link */ });
  return b;
}
async function handleCode(code) {
  const isbn = ISBN.norm(code);
  const box = $('scanResult'), msg = $('scanMsg');
  if (!isbn || !ISBN.isBook(isbn)) { if (msg) msg.textContent = 'Das ist kein Buch-Barcode (ISBN beginnt mit 978 oder 979).'; return; }
  if (navigator.vibrate) navigator.vibrate(80);
  const have = haveIsbn(isbn);
  if (batch && have) { if (msg) msg.textContent = `„${have.title}“ ist schon da – nächstes Buch …`; return; }
  if (!batch) Scanner.stop();
  if (msg) msg.textContent = `ISBN ${isbn} erkannt – suche Buchdaten …`;
  let info = null;
  try { info = await lookupIsbn(isbn); } catch { /* offline */ }
  if (batch) {
    const b = await addFromInfo(info || { isbn, title: `ISBN ${isbn}` }, 'regal');
    if (msg) msg.textContent = `✓ „${b.title}“ ins Regal gestellt – nächstes Buch …`;
    if (box) box.insertAdjacentHTML('afterbegin', `<a class="res" href="#/buch/${b.id}" style="text-decoration:none">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc(authorTxt(b))}</small><small class="have">✓ im Regal</small></span></a>`);
    return;
  }
  showInfo(info, isbn, box);
}
function showInfo(info, isbn, box) {
  if (!box) return;
  if (!info) {
    pending = { isbn, title: '', authors: [] };
    box.innerHTML = `<section class="card"><p><b>Zu ISBN ${esc(isbn)} wurde nichts gefunden${navigator.onLine === false ? ' (offline)' : ''}.</b></p><p class="small muted">Du kannst das Buch von Hand anlegen, die ISBN ist schon eingetragen.</p><button class="btn btn-primary" data-manual-isbn="${esc(isbn)}">✍️ Von Hand anlegen</button></section>`;
    return;
  }
  pending = info;
  box.innerHTML = previewHtml(info);
}
let scanStarted = false;
async function startScan() {
  const video = $('scanVideo'), msg = $('scanMsg');
  if (!video) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { scanOff('Die Kamera ist in diesem Browser nicht verfügbar. Nutze das Barcode-Foto, die Suche oder die ISBN-Eingabe.'); return; }
  try {
    await Scanner.start(video, handleCode);
    scanStarted = true;
    if (msg) msg.textContent = 'Barcode in den Rahmen halten';
  } catch (e) {
    scanOff(e && e.name === 'NotAllowedError' ? 'Der Kamerazugriff wurde nicht erlaubt. Du kannst ihn in den Einstellungen des iPhones (Safari → Kamera) erlauben oder ein Barcode-Foto auswählen.' : 'Die Kamera konnte nicht gestartet werden. Nutze das Barcode-Foto, die Suche oder die ISBN-Eingabe.');
  }
}
function scanOff(text) {
  const box = $('scanBox');
  if (box) { box.className = 'scan-box scan-off'; box.innerHTML = `<div><div style="font-size:2.4rem">📷</div><p style="margin:6px 0 0">${esc(text)}</p></div>`; }
}

/* ---------------- Buch-Detail ---------------- */
function viewBook(id) {
  const b = byId(id);
  if (!b) return '<p>Buch nicht gefunden. <a href="#/regal">Zum Regal</a></p>';
  const reads = (b.reads || []).filter((r) => r.end);
  const isWish = b.list === 'wunsch';
  return `<a class="back" href="#/${isWish ? 'wunsch' : 'regal'}">‹ ${isWish ? 'Wunschliste' : 'Regal'}</a>
    <div class="bhead"><button class="cover-btn" data-action="cover" aria-label="Cover ändern" style="border:0;background:none;padding:0;cursor:pointer">${cover(b)}</button>
      <div style="min-width:0;flex:1"><h1>${esc(b.title)}</h1>${b.subtitle ? `<p class="sub">${esc(b.subtitle)}</p>` : ''}
        <p class="by">${esc(authorTxt(b)) || '<span class="muted">Autor unbekannt</span>'}</p>
        ${b.series ? `<p class="small" style="margin:0 0 4px">📚 ${esc(b.series)}${b.seriesNo ? `, Band ${esc(b.seriesNo)}` : ''}</p>` : ''}
        <p class="meta">${FORMATS[b.format].icon} ${FORMATS[b.format].label}${b.pages && b.format !== 'hoerbuch' ? ` · ${b.pages} Seiten` : ''}${b.hours && b.format === 'hoerbuch' ? ` · ${fmtNum(b.hours)} Std.` : ''}${b.year ? ` · ${b.year}` : ''}</p>
        <div class="rate" aria-label="Bewertung">${stars(b.rating, '1.9rem')}<span class="hits">${Array.from({ length: 10 }, (_, i) => `<button data-rate="${(i + 1) / 2}" aria-label="${fmtNum((i + 1) / 2)} Sterne"></button>`).join('')}</span></div>
      </div></div>
    ${isWish ? `<section class="card"><p class="small" style="margin:0 0 8px">🎁 Dieses Buch steht auf deiner Wunschliste.</p><button class="btn btn-primary btn-block" data-action="to-regal">✓ Gekauft – ins Regal stellen</button></section>` : ''}
    <section class="card">
      <div class="seg status-seg" role="group" aria-label="Lesestatus">${Object.entries(STATUS).map(([k, s]) => `<button data-status="${k}" aria-pressed="${b.status === k}">${s.icon} ${s.short}</button>`).join('')}</div>
      ${b.status === 'lese' ? `${progressHtml(b)}<form class="page-in" data-pageform="${b.id}"><input type="number" inputmode="numeric" min="0" ${b.format === 'hoerbuch' ? 'max="100"' : b.pages ? `max="${b.pages}"` : ''} value="${b.page || ''}" placeholder="${b.format === 'hoerbuch' ? 'Prozent' : 'Seite'}" aria-label="Fortschritt"><button class="btn btn-sm">Speichern</button></form>` : ''}
      <div class="grid2" style="margin-top:10px">
        ${b.status !== 'will' ? `<label class="field">Angefangen<input type="date" data-date="start" value="${b.start || ''}" max="${today()}"></label>` : ''}
        ${['gelesen', 'abgebrochen'].includes(b.status) ? `<label class="field">${b.status === 'gelesen' ? 'Beendet' : 'Abgebrochen am'}<input type="date" data-date="end" value="${b.end || ''}" max="${today()}"></label>` : ''}
      </div>
      ${reads.length ? `<p class="small muted" style="margin:0">${reads.length > 1 ? `${reads.length}× gelesen: ` : 'Gelesen: '}${reads.map((r) => fmtDate(r.end)).join(', ')}</p>` : ''}
      ${b.status === 'gelesen' ? '<button class="btn btn-sm" data-action="reread" style="margin-top:8px">🔁 Nochmal lesen</button>' : ''}
    </section>
    <section class="card"><h2>📝 Notizen</h2>
      <textarea class="inp note-area" id="notes" placeholder="Gedanken, Zusammenfassung, Lieblingsfiguren …">${esc(b.notes)}</textarea><div class="saved-hint" id="savedHint"></div></section>
    <section class="card"><h2>💬 Lieblingszitate</h2>
      ${(b.quotes || []).map((q) => `<div class="quote"><p>${esc(q.text)}${q.page ? `<small>Seite ${esc(q.page)}</small>` : ''}</p><button class="icon-btn" data-delquote="${q.id}" aria-label="Zitat löschen">✕</button></div>`).join('')}
      <form id="quoteForm"><label class="field">Neues Zitat<textarea name="text" rows="2" required placeholder="„…“"></textarea></label>
        <div style="display:flex;gap:8px;align-items:flex-end"><label class="field" style="flex:1;margin:0">Seite<input name="page" inputmode="numeric" placeholder="optional"></label><button class="btn btn-primary">＋ Speichern</button></div></form></section>
    <section class="card"><h2>📸 Seitenfotos</h2>
      ${(b.photos || []).length ? `<div class="photos">${b.photos.map((p) => `<div class="ph"><img data-img="${p}" alt="Seitenfoto" data-zoom="${p}"><button data-delphoto="${p}" aria-label="Foto löschen">✕</button></div>`).join('')}</div>` : '<p class="small muted">Fotografiere Seiten oder Markierungen, die du dir merken willst.</p>'}
      <label class="btn btn-block" style="margin-top:10px">📷 Foto hinzufügen<input type="file" accept="image/*" capture="environment" id="photoIn" hidden></label></section>
    <section class="card ${b.lent ? 'lent-box' : ''}"><h2>🤝 Verliehen</h2>
      ${b.lent ? `<p>An <b>${esc(b.lent.to)}</b> seit ${fmtDate(b.lent.since)}${b.lent.due ? `, zurück bis ${fmtDate(b.lent.due)}${b.lent.due < today() ? ' <b style="color:var(--red)">(überfällig)</b>' : ''}` : ''}.</p>
        <div class="btn-row"><button class="btn btn-primary" data-action="returned">✓ Zurückbekommen</button>${b.lent.due ? '<button class="btn" data-action="lent-ics">📅 Erinnerung</button>' : ''}</div>`
      : `<form id="lendForm"><div class="grid2"><label class="field">An wen?<input name="to" required placeholder="Name"></label><label class="field">Zurück bis<input type="date" name="due" min="${today()}"></label></div><button class="btn btn-block">Als verliehen markieren</button></form>`}
      ${(b.lentLog || []).length ? `<p class="small muted" style="margin:8px 0 0">Früher verliehen: ${b.lentLog.map((l) => `${esc(l.to)} (${fmtDate(l.since, { month: 'short', year: 'numeric' })})`).join(', ')}</p>` : ''}
    </section>
    <section class="card"><h2>ℹ️ Details</h2>
      <dl class="kv">${[['Schlagwörter', (b.tags || []).map((t) => `<a class="tag" href="#/regal?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')], ['Genre', esc(b.genre)], ['Standort', b.location ? '📍 ' + esc(b.location) : ''], ['Sprache', esc(LANGS[b.language] || b.language)],
        ['Verlag', esc(b.publisher)], ['ISBN', esc(b.isbn)], ['Hinzugefügt', fmtDate(iso(new Date(b.created)))]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${b.desc ? `<p class="desc" id="desc" style="margin-top:10px">${esc(b.desc)}</p><button class="link small" data-action="desc">mehr lesen</button>` : ''}
      <div class="btn-row" style="margin-top:12px"><a class="btn" href="#/bearbeiten/${b.id}">✏️ Bearbeiten</a>${!isWish ? '<button class="btn" data-action="to-wunsch">🎁 Auf Wunschliste</button>' : ''}</div>
    </section>
    <button class="btn btn-danger btn-block" data-action="delete">Buch löschen</button>
    <input type="file" accept="image/*" id="coverIn" hidden>`;
}

/* ---------------- Bearbeiten / Von Hand ---------------- */
function editForm(b) {
  const e = b || newBook(pending && addTab === 'hand' ? pending : {});
  const tagsAll = uniq(books.flatMap((x) => x.tags || []));
  const locs = uniq(books.map((x) => x.location));
  return `<form id="editForm" class="card" data-id="${b ? b.id : ''}">
    ${b ? '' : '<p class="small muted">Alles außer dem Titel ist freiwillig.</p>'}
    <label class="field">Titel *<input name="title" value="${esc(e.title)}" required></label>
    <label class="field">Untertitel<input name="subtitle" value="${esc(e.subtitle)}"></label>
    <label class="field">Autor·innen <span class="muted">(mehrere mit Komma)</span><input name="authors" value="${esc(authorTxt(e))}"></label>
    <div class="grid2"><label class="field">Reihe<input name="series" value="${esc(e.series)}" list="seriesList"></label><label class="field">Band<input name="seriesNo" value="${esc(e.seriesNo)}" inputmode="decimal"></label></div>
    <datalist id="seriesList">${uniq(books.map((x) => x.series)).map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <div class="grid2"><label class="field">Format<select name="format">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}" ${e.format === k ? 'selected' : ''}>${f.icon} ${f.label}</option>`).join('')}</select></label>
      <label class="field">Liste<select name="list"><option value="regal" ${e.list === 'regal' ? 'selected' : ''}>📚 Regal</option><option value="wunsch" ${e.list === 'wunsch' ? 'selected' : ''}>🎁 Wunschliste</option></select></label></div>
    <div class="grid3"><label class="field">Seiten<input name="pages" inputmode="numeric" value="${e.pages || ''}"></label><label class="field">Std. (Hörbuch)<input name="hours" inputmode="decimal" value="${e.hours || ''}"></label><label class="field">Jahr<input name="year" inputmode="numeric" value="${e.year || ''}"></label></div>
    <div class="grid2"><label class="field">Genre<input name="genre" value="${esc(e.genre)}" list="genreList"></label><label class="field">Sprache<input name="language" value="${esc(LANGS[e.language] || e.language)}" list="langList"></label></div>
    <datalist id="genreList">${uniq([...GENRES, ...books.map((x) => x.genre)]).map((g) => `<option value="${esc(g)}">`).join('')}</datalist>
    <datalist id="langList">${uniq(Object.values(LANGS)).map((l) => `<option value="${l}">`).join('')}</datalist>
    <label class="field">Standort<input name="location" value="${esc(e.location)}" list="locList" placeholder="z. B. Wohnzimmer, Regal 2"></label>
    <datalist id="locList">${locs.map((l) => `<option value="${esc(l)}">`).join('')}</datalist>
    <label class="field">Schlagwörter <span class="muted">(mit Komma trennen)</span><input name="tags" value="${esc((e.tags || []).join(', '))}" placeholder="z. B. Urlaub, Lieblingsbuch"></label>
    ${tagsAll.length ? `<div class="chips" style="margin:-6px 0 12px">${tagsAll.slice(0, 16).map((t) => `<button type="button" class="chip" data-addtag="${esc(t)}">＋ ${esc(t)}</button>`).join('')}</div>` : ''}
    <div class="grid2"><label class="field">ISBN<input name="isbn" value="${esc(e.isbn)}" inputmode="numeric"></label><label class="field">Verlag<input name="publisher" value="${esc(e.publisher)}"></label></div>
    ${b ? '' : '<label class="field">Cover-Foto <span class="muted">(optional)</span><input type="file" name="coverFile" accept="image/*" capture="environment"></label>'}
    <div class="btn-row"><button class="btn btn-primary">${b ? 'Speichern' : '＋ Buch anlegen'}</button>${b ? `<a class="btn" href="#/buch/${b.id}">Abbrechen</a>` : ''}</div>
  </form>`;
}
async function submitEdit(fm) {
  const f = new FormData(fm);
  const v = (k) => String(f.get(k) || '').trim();
  const id = fm.dataset.id;
  const b = id ? byId(id) : newBook({}, v('list'));
  const langRev = Object.fromEntries(Object.entries(LANGS).filter(([k]) => k.length === 2).map(([k, l]) => [l.toLowerCase(), k]));
  Object.assign(b, {
    title: v('title'), subtitle: v('subtitle'), authors: v('authors').split(',').map((s) => s.trim()).filter(Boolean), series: v('series'), seriesNo: v('seriesNo'),
    format: v('format') || 'buch', list: v('list') || 'regal', pages: num(v('pages')) ? Math.round(num(v('pages'))) : null, hours: num(v('hours')), year: num(v('year')) ? Math.round(num(v('year'))) : null,
    genre: v('genre'), language: langRev[v('language').toLowerCase()] || v('language'), location: v('location'),
    tags: [...new Set(v('tags').split(',').map((s) => s.trim()).filter(Boolean))], isbn: ISBN.norm(v('isbn')) || v('isbn').replace(/[^0-9Xx]/g, ''), publisher: v('publisher')
  });
  if (!b.title) { toast('Bitte einen Titel eingeben'); return; }
  const file = f.get('coverFile');
  if (file && file.size) { try { b.cover = await storeImage(await shrinkImage(file, 900)); } catch { /* egal */ } }
  await saveBook(b);
  pending = null;
  toast(id ? 'Gespeichert' : `„${b.title}“ angelegt`);
  location.hash = `#/buch/${b.id}`;
}

/* ---------------- Statistik ---------------- */
let statYear = new Date().getFullYear();
function viewStats() {
  const reads = finishedReads();
  const years = [...new Set([new Date().getFullYear(), ...reads.map((r) => +r.end.slice(0, 4))])].sort((a, b) => b - a);
  const yr = reads.filter((r) => r.end.startsWith(String(statYear)));
  const pages = yr.filter((r) => r.b.format !== 'hoerbuch').reduce((a, r) => a + (r.b.pages || 0), 0);
  const hours = yr.filter((r) => r.b.format === 'hoerbuch').reduce((a, r) => a + (r.b.hours || 0), 0);
  const rated = yr.filter((r) => r.b.rating);
  const avg = rated.length ? rated.reduce((a, r) => a + r.b.rating, 0) / rated.length : null;
  const months = Array.from({ length: 12 }, (_, m) => yr.filter((r) => +r.end.slice(5, 7) === m + 1).length);
  const max = Math.max(1, ...months);
  const top = (fn) => Object.entries(yr.reduce((o, r) => { for (const k of fn(r.b)) if (k) o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const genres = top((b) => [b.genre]), authors = top((b) => b.authors.slice(0, 1));
  const longest = yr.slice().sort((a, b) => (b.b.pages || 0) - (a.b.pages || 0))[0];
  const best = yr.filter((r) => r.b.rating >= 4.5);
  const goal = settings.goal || 0;
  const reg = books.filter((b) => b.list === 'regal');
  return `<a class="back" href="#/mehr">‹ Mehr</a>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:6px 0">📊 Statistik</h1><select id="statYear" class="inp" style="width:auto;margin:0">${years.map((y) => `<option ${y === statYear ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
    ${goal && statYear === new Date().getFullYear() ? `<section class="card goal">${ring(yr.length, goal)}<div><b style="font-family:var(--serif)">Leseziel ${statYear}: ${goal} Bücher</b><p class="small muted" style="margin:2px 0 0">${yr.length >= goal ? 'Geschafft! 🎉' : `Noch ${goal - yr.length} ${goal - yr.length === 1 ? 'Buch' : 'Bücher'}`}</p><button class="link small" data-action="goal">Ziel ändern</button></div></section>` : ''}
    <div class="kpis"><div class="kpi"><b>${yr.length}</b><span>Bücher gelesen</span></div><div class="kpi"><b>${pages.toLocaleString('de-DE')}</b><span>Seiten${hours ? ` + ${fmtNum(hours)} Std.` : ''}</span></div><div class="kpi"><b>${avg ? fmtNum(avg) + ' ★' : '–'}</b><span>Ø Bewertung</span></div></div>
    <section class="card"><h2>Gelesen pro Monat</h2><div class="bars">${months.map((n) => `<div style="height:${n / max * 100}%">${n ? `<span>${n}</span>` : ''}</div>`).join('')}</div>
      <div class="bars-l">${['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m) => `<span>${m}</span>`).join('')}</div></section>
    ${genres.length ? `<section class="card toplist"><h2>Lieblingsgenres</h2>${genres.map(([g, n]) => `<div class="r"><span>${esc(g)}</span><b>${n}</b></div>`).join('')}</section>` : ''}
    ${authors.length ? `<section class="card toplist"><h2>Meistgelesene Autor·innen</h2>${authors.map(([g, n]) => `<div class="r"><span>${esc(g)}</span><b>${n}</b></div>`).join('')}</section>` : ''}
    ${yr.length ? `<section class="card"><h2>Jahresrückblick ${statYear}</h2>
      <p class="small">${yr.length} ${yr.length === 1 ? 'Buch' : 'Bücher'}${pages ? `, ${pages.toLocaleString('de-DE')} Seiten (≈ ${Math.round(pages / 365)} pro Tag)` : ''}${longest && longest.b.pages ? `. Dickstes Buch: „${esc(longest.b.title)}“ mit ${longest.b.pages} Seiten` : ''}${best.length ? `. ${best.length} Highlight${best.length === 1 ? '' : 's'} mit 4,5 Sternen oder mehr` : ''}.</p>
      <div class="collage">${yr.sort((a, b) => a.end.localeCompare(b.end)).map((r) => `<a href="#/buch/${r.b.id}" style="text-decoration:none;font-size:16px">${cover(r.b)}</a>`).join('')}</div></section>`
    : '<p class="muted center">In diesem Jahr ist noch kein Buch als gelesen markiert.</p>'}
    <section class="card"><h2>Dein Regal</h2><dl class="kv">
      <dt>Bücher im Regal</dt><dd>${reg.length}</dd><dt>davon ungelesen</dt><dd>${reg.filter((b) => b.status === 'will').length}</dd>
      <dt>Seiten im Regal</dt><dd>${reg.reduce((a, b) => a + (b.pages || 0), 0).toLocaleString('de-DE')}</dd><dt>E-Books / Hörbücher</dt><dd>${reg.filter((b) => b.format === 'ebook').length} / ${reg.filter((b) => b.format === 'hoerbuch').length}</dd>
      <dt>Wunschliste</dt><dd>${books.length - reg.length}</dd></dl></section>`;
}

/* ---------------- Verliehen ---------------- */
function viewLent() {
  const list = books.filter((b) => b.lent).sort((a, b) => (a.lent.due || '9').localeCompare(b.lent.due || '9'));
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>🤝 Verliehen</h1>
    ${list.length ? `<section class="card blist">${list.map((b) => `<a class="row" href="#/buch/${b.id}">${cover(b)}<span class="info"><b>${esc(b.title)}</b><small>an ${esc(b.lent.to)} seit ${fmtDate(b.lent.since)}</small>
      <small>${b.lent.due ? (b.lent.due < today() ? `<b style="color:var(--red)">überfällig seit ${fmtDate(b.lent.due)}</b>` : `zurück bis ${fmtDate(b.lent.due)}`) : 'ohne Rückgabedatum'}</small></span></a>`).join('')}</section>`
    : '<section class="card empty"><div class="big">🤝</div><p class="muted">Gerade ist kein Buch verliehen. Beim Buch unter „Verliehen“ trägst du ein, wer es hat.</p></section>'}`;
}
function lentIcs(b) {
  const d = b.lent.due.replace(/-/g, '');
  const nd = iso(new Date(new Date(b.lent.due + 'T12:00').getTime() + 864e5)).replace(/-/g, '');
  const t = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BTV-App-Store//Schmoeker//DE', 'BEGIN:VEVENT', `UID:schmoeker-${b.id}-${d}@btv`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${nd}`, `SUMMARY:${t(`📚 „${b.title}“ von ${b.lent.to} zurückholen`)}`, `DESCRIPTION:${t(`Verliehen am ${fmtDate(b.lent.since)}.`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT9H', `DESCRIPTION:${t(`„${b.title}“ zurückholen`)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  download(`rueckgabe-${b.title.slice(0, 30).replace(/[^\wäöüß-]+/gi, '-')}.ics`, ics, 'text/calendar');
}

/* ---------------- Mehr & Einstellungen ---------------- */
function viewMore() {
  const lent = books.filter((b) => b.lent).length;
  return `<h1>Mehr</h1><div class="more-grid">
    <a class="card more-tile" href="#/statistik"><span>📊</span><span><b>Statistik & Leseziel</b><small>Gelesene Bücher, Seiten, Lieblingsgenres, Jahresrückblick</small></span></a>
    <a class="card more-tile" href="#/verliehen"><span>🤝</span><span><b>Verliehen</b><small>${lent ? `${lent} ${lent === 1 ? 'Buch' : 'Bücher'} verliehen` : 'Wer hat welches Buch?'}</small></span></a>
    <a class="card more-tile" href="#/einstellungen"><span>⚙️</span><span><b>Einstellungen & Sicherung</b><small>Leseziel, Sicherung, CSV, Goodreads-Import</small></span></a>
  </div>`;
}
function viewSettings() {
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>⚙️ Einstellungen</h1>
    <section class="card"><h2>🎯 Leseziel</h2><label class="field">Bücher pro Jahr<input type="number" id="goal" min="0" max="999" value="${settings.goal || 0}"></label><p class="small muted" style="margin:0">0 = kein Leseziel anzeigen.</p></section>
    <section class="card"><h2>💾 Sichern & Übertragen</h2>
      <p class="small muted">${books.length} Bücher, nur auf diesem Gerät gespeichert. Die Sicherung enthält alle Daten inklusive Cover und Fotos – ideal vor einem Handywechsel.</p>
      <button class="btn btn-primary btn-block" data-action="backup">💾 Sicherung speichern</button>
      <label class="btn btn-block" style="margin-top:8px">📂 Sicherung laden<input type="file" id="backupIn" accept="application/json,.json" hidden></label></section>
    <section class="card"><h2>📄 Export & Import</h2>
      <button class="btn btn-block" data-action="csv">Tabelle (CSV) exportieren</button>
      <label class="btn btn-block" style="margin-top:8px">Goodreads-Bibliothek importieren<input type="file" id="grIn" accept=".csv,text/csv" hidden></label>
      <p class="small muted" style="margin:8px 0 0">Goodreads: Am Computer unter „My Books“ → „Import and export“ → „Export Library“ die CSV-Datei herunterladen und hier auswählen. Bewertungen, Regale, Lesedaten und Rezensionen werden übernommen; „to-read“ ohne eigenes Exemplar landet auf der Wunschliste.</p></section>
    <section class="card"><h2>Über Schmöker</h2><p class="small">Buchdaten und Cover von Google Books und Open Library. Barcode-Erkennung mit ZXing (Apache-2.0). Alle deine Einträge bleiben auf diesem Gerät.</p></section>
    <button class="btn btn-danger btn-block" data-action="reset">Alle Daten löschen</button>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}
function download(name, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
const blobToData = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
async function exportBackup() {
  const images = {};
  for (const b of books) for (const id of [b.cover, ...(b.photos || [])].filter(Boolean)) { try { const bl = await DB.img(id); if (bl) images[id] = await blobToData(bl); } catch { /* egal */ } }
  download(`schmoeker-${today()}.json`, JSON.stringify({ app: 'schmoeker', version: 1, saved: new Date().toISOString(), settings, books, images }), 'application/json');
  toast('Sicherung gespeichert');
}
async function importBackup(file) {
  try {
    const j = JSON.parse(await file.text());
    if (j.app !== 'schmoeker' || !Array.isArray(j.books)) throw new Error();
    if (!confirm(`Sicherung mit ${j.books.length} Büchern laden? Gleiche Bücher werden aktualisiert, alle anderen bleiben erhalten.`)) return;
    for (const [id, data] of Object.entries(j.images || {})) { const bl = await (await fetch(data)).blob(); await DB.putImg(id, bl); imgUrls.delete(id); }
    let n = 0;
    for (const b of j.books) { const cur = byId(b.id); if (!cur || (b.updated || 0) >= (cur.updated || 0)) { const i = books.findIndex((x) => x.id === b.id); if (i >= 0) books[i] = b; else books.push(b); await DB.put(b); n++; } }
    if (j.settings && j.settings.goal != null && !settings.goal) { settings.goal = j.settings.goal; saveSettings(); }
    toast(`${n} Bücher geladen`); route();
  } catch { toast('Diese Datei ist keine Schmöker-Sicherung'); }
}
function exportCsv() {
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const head = ['Titel', 'Untertitel', 'Autor', 'Reihe', 'Band', 'ISBN', 'Verlag', 'Jahr', 'Seiten', 'Format', 'Liste', 'Status', 'Begonnen', 'Beendet', 'Mal gelesen', 'Bewertung', 'Genre', 'Sprache', 'Schlagwörter', 'Standort', 'Verliehen an', 'Notizen'];
  const rows = books.slice().sort((a, b) => a.title.localeCompare(b.title, 'de')).map((b) => [b.title, b.subtitle, authorTxt(b), b.series, b.seriesNo, b.isbn, b.publisher, b.year || '', b.pages || '', FORMATS[b.format].label, b.list === 'wunsch' ? 'Wunschliste' : 'Regal',
    STATUS[b.status].label, b.start, b.end, (b.reads || []).filter((r) => r.end).length, b.rating ? String(b.rating).replace('.', ',') : '', b.genre, LANGS[b.language] || b.language, (b.tags || []).join(', '), b.location, b.lent ? b.lent.to : '', b.notes].map(q).join(';'));
  download(`schmoeker-${today()}.csv`, '﻿' + [head.join(';'), ...rows].join('\r\n'), 'text/csv;charset=utf-8');
}
async function importGoodreads(file) {
  let list;
  try { list = goodreadsToBooks(await file.text()); } catch { toast('Das ist kein Goodreads-Export'); return; }
  let added = 0, skipped = 0;
  for (const info of list) {
    if ((info.isbn && haveIsbn(info.isbn)) || books.some((b) => b.title.toLowerCase() === info.title.toLowerCase() && authorTxt(b).toLowerCase() === info.authors.join(', ').toLowerCase())) { skipped++; continue; }
    const b = newBook(info, info.list);
    Object.assign(b, { status: info.status, end: info.end, reads: info.reads.filter((r) => r.end || info.status === 'gelesen'), rating: info.rating, notes: info.notes, created: info.created });
    if (b.status === 'gelesen' && !b.reads.length) b.reads = [{ start: '', end: info.end || '' }];
    if (info.isbn) b.coverUrl = `https://covers.openlibrary.org/b/isbn/${info.isbn}-M.jpg?default=false`;
    await saveBook(b); added++;
  }
  toast(`${added} Bücher importiert${skipped ? `, ${skipped} schon vorhanden` : ''}`);
  route();
}

/* ---------------- Router ---------------- */
function route() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg] = path.split('/');
  const params = new URLSearchParams(query);
  if (page !== 'neu' || addTab !== 'scan') { Scanner.stop(); scanStarted = false; }
  if (page === 'regal' && (params.get('st') || params.get('tag'))) { F = { ...F, st: params.get('st') || '', tag: params.get('tag') || '' }; history.replaceState(null, '', '#/regal'); }
  const tab = { '': '', regal: 'regal', buch: 'regal', bearbeiten: 'regal', neu: 'neu', wunsch: 'wunsch', mehr: 'mehr', statistik: 'mehr', verliehen: 'mehr', einstellungen: 'mehr' }[page] ?? '';
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  if (page === 'buch' && byId(arg) && byId(arg).list === 'wunsch') document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === 'wunsch'));
  view.innerHTML =
    page === 'regal' ? viewShelf('regal') :
    page === 'wunsch' ? viewShelf('wunsch') :
    page === 'neu' ? viewAdd(arg) :
    page === 'buch' ? viewBook(arg) :
    page === 'bearbeiten' ? (byId(arg) ? `<a class="back" href="#/buch/${arg}">‹ Zurück</a><h1>Bearbeiten</h1>${editForm(byId(arg))}` : '<p>Nicht gefunden.</p>') :
    page === 'mehr' ? viewMore() :
    page === 'statistik' ? viewStats() :
    page === 'verliehen' ? viewLent() :
    page === 'einstellungen' ? viewSettings() : viewHome();
  fillImages();
  if (page === 'neu' && addTab === 'scan') setTimeout(startScan, 50);
  if (page === 'neu' && addTab === 'suche') setTimeout(() => $('sq') && $('sq').focus(), 50);
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------------- Interaktion ---------------- */
let noteTimer = null;
const currentBook = () => { const m = location.hash.match(/^#\/buch\/([^/?]+)/); return m ? byId(m[1]) : null; };
view.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) { const z = e.target.closest('[data-zoom]'); if (z) zoomImage(z.dataset.zoom); return; }
  const b = currentBook();
  if (t.dataset.addtab) { location.hash = '#/neu/' + t.dataset.addtab; return; }
  if (t.dataset.fst !== undefined) { F.st = t.dataset.fst; route(); return; }
  if (t.dataset.fclear) { F[t.dataset.fclear] = t.dataset.fclear === 'min' ? 0 : ''; route(); return; }
  if (t.dataset.pick !== undefined) {
    const r = lastResults[+t.dataset.pick];
    pending = r;
    const box = $('results');
    box.innerHTML = `<button class="link small" data-action="back-results" style="margin-bottom:8px">‹ zurück zu den Treffern</button>${previewHtml(r)}`;
    fillImages(box); box.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  if (t.dataset.action === 'back-results') { $('results').innerHTML = `<section class="card">${lastResults.map(resultRow).join('')}</section>`; return; }
  if (t.dataset.add && pending) {
    const nb = await addFromInfo(pending, t.dataset.add, { format: $('pvFormat') && $('pvFormat').value, status: $('pvStatus') && $('pvStatus').value });
    pending = null;
    toast(t.dataset.add === 'wunsch' ? `„${nb.title}“ steht auf der Wunschliste` : `„${nb.title}“ steht im Regal`);
    location.hash = `#/buch/${nb.id}`;
    return;
  }
  if (t.dataset.manualIsbn) { pending = { isbn: t.dataset.manualIsbn, title: '', authors: [] }; addTab = 'hand'; location.hash = '#/neu/hand'; route(); return; }
  if (t.dataset.addtag) { const inp = document.querySelector('#editForm [name=tags]'); const cur = inp.value.split(',').map((s) => s.trim()).filter(Boolean); if (!cur.includes(t.dataset.addtag)) inp.value = [...cur, t.dataset.addtag].join(', '); return; }
  if (t.dataset.finish) { const bk = byId(t.dataset.finish); setStatus(bk, 'gelesen'); await saveBook(bk); toast(`🎉 „${bk.title}“ fertig gelesen!`); ratePrompt(bk); route(); return; }
  if (t.dataset.action === 'filters') { filterDialog(); return; }
  if (t.dataset.action === 'view') { settings.view = settings.view === 'list' ? 'grid' : 'list'; saveSettings(); route(); return; }
  if (t.dataset.action === 'backup') { exportBackup(); return; }
  if (t.dataset.action === 'csv') { exportCsv(); return; }
  if (t.dataset.action === 'goal') { location.hash = '#/einstellungen'; return; }
  if (t.dataset.action === 'reset') { if (confirm('Wirklich alle Bücher, Notizen und Fotos löschen?') && confirm('Ganz sicher? Das lässt sich nicht rückgängig machen.')) { await DB.clear(); books = []; toast('Alles gelöscht'); location.hash = '#/'; route(); } return; }
  if (!b) return;
  /* Buch-Detail */
  if (t.dataset.rate) { const r = +t.dataset.rate; b.rating = b.rating === r ? 0 : r; await saveBook(b); const box = t.closest('.rate'); box.firstElementChild.outerHTML = stars(b.rating, '1.9rem'); toast(b.rating ? `${fmtNum(b.rating)} ★` : 'Bewertung entfernt'); return; }
  if (t.dataset.status) { const was = b.status; setStatus(b, t.dataset.status); await saveBook(b); route(); if (t.dataset.status === 'gelesen' && was !== 'gelesen') { toast(`🎉 „${b.title}“ gelesen!`); if (!b.rating) ratePrompt(b); } return; }
  if (t.dataset.action === 'reread') { b.status = 'gelesen'; setStatus(b, 'lese'); await saveBook(b); route(); toast('Viel Spaß beim Wiederlesen!'); return; }
  if (t.dataset.action === 'to-regal') { b.list = 'regal'; b.created = Date.now(); await saveBook(b); toast('Ins Regal gestellt 📚'); route(); return; }
  if (t.dataset.action === 'to-wunsch') { b.list = 'wunsch'; await saveBook(b); toast('Auf die Wunschliste gesetzt'); route(); return; }
  if (t.dataset.delquote) { b.quotes = b.quotes.filter((q) => q.id !== t.dataset.delquote); await saveBook(b); route(); return; }
  if (t.dataset.delphoto) { if (!confirm('Foto löschen?')) return; b.photos = b.photos.filter((p) => p !== t.dataset.delphoto); await DB.delImg(t.dataset.delphoto).catch(() => {}); await saveBook(b); route(); return; }
  if (t.dataset.action === 'returned') { b.lentLog = [...(b.lentLog || []), { ...b.lent, back: today() }]; b.lent = null; await saveBook(b); toast('Schön, dass es wieder da ist!'); route(); return; }
  if (t.dataset.action === 'lent-ics') { lentIcs(b); return; }
  if (t.dataset.action === 'cover') { $('coverIn').click(); return; }
  if (t.dataset.action === 'desc') { $('desc').classList.toggle('open'); t.textContent = $('desc').classList.contains('open') ? 'weniger' : 'mehr lesen'; return; }
  if (t.dataset.action === 'delete') {
    if (!confirm(`„${b.title}“ mit Notizen, Zitaten und Fotos löschen?`)) return;
    for (const id of [b.cover, ...(b.photos || [])].filter(Boolean)) await DB.delImg(id).catch(() => {});
    await DB.del(b.id); books = books.filter((x) => x.id !== b.id);
    toast('Buch gelöscht'); location.hash = b.list === 'wunsch' ? '#/wunsch' : '#/regal';
  }
});
function ratePrompt(b) {
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="center"><div style="font-size:2.6rem">🎉</div><h2>„${esc(b.title)}“ geschafft!</h2><p class="muted">Wie hat es dir gefallen?</p>
    <div class="rate" style="font-size:2.4rem">${stars(b.rating, '2.4rem')}<span class="hits">${Array.from({ length: 10 }, (_, i) => `<button data-dlgrate="${(i + 1) / 2}" aria-label="${fmtNum((i + 1) / 2)} Sterne"></button>`).join('')}</span></div>
    <form method="dialog" style="margin-top:12px"><button class="btn btn-primary btn-block">Fertig</button></form></div>`;
  dlg.dataset.book = b.id;
  dlg.showModal();
}
function zoomImage(id) {
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="d-head"><h2>Seitenfoto</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div><img class="big-img" data-img="${id}" alt="">`;
  dlg.showModal(); fillImages(dlg);
}
$('dlg').addEventListener('click', async (e) => {
  const dlg = $('dlg');
  if (e.target === dlg || e.target.closest('[data-close]')) { dlg.close(); return; }
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.dlgrate) { const b = byId(dlg.dataset.book); b.rating = +t.dataset.dlgrate; await saveBook(b); t.closest('.rate').firstElementChild.outerHTML = stars(b.rating, '2.4rem'); return; }
  if (t.dataset.action === 'filter-reset') { F = { ...F, min: 0, tag: '', genre: '', lang: '', format: '', loc: '' }; dlg.close(); route(); }
});
$('dlg').addEventListener('close', () => { if (location.hash.startsWith('#/buch/') || location.hash === '' || location.hash === '#/') route(); });
$('dlg').addEventListener('submit', (e) => {
  if (e.target.id !== 'filterForm') return;
  e.preventDefault();
  const f = new FormData(e.target);
  F = { ...F, min: +f.get('min') || 0, tag: f.get('tag') || '', genre: f.get('genre') || '', lang: f.get('lang') || '', format: f.get('format') || '', loc: f.get('loc') || '' };
  $('dlg').close(); route();
});
view.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fm = e.target;
  if (fm.id === 'shelfSearch') { fm.querySelector('input').blur(); return; }
  if (fm.id === 'editForm') { submitEdit(fm); return; }
  if (fm.id === 'searchForm') {
    const q = $('sq').value.trim();
    const box = $('results');
    box.innerHTML = '<p class="muted">Suche …</p>';
    try {
      lastResults = await searchBooks(q);
      box.innerHTML = lastResults.length ? `<section class="card">${lastResults.map(resultRow).join('')}</section>` : '<p class="muted">Nichts gefunden. Versuch es mit weniger Wörtern oder lege das Buch von Hand an.</p>';
      fillImages(box);
    } catch { box.innerHTML = '<p class="muted">Die Suche hat nicht geklappt. Bist du online?</p>'; }
    return;
  }
  if (fm.id === 'isbnForm') {
    const isbn = ISBN.norm($('isbnIn').value);
    const box = $('isbnResult');
    if (!isbn) { box.innerHTML = '<p class="small" style="color:var(--red)">Das ist keine gültige ISBN. Bitte prüfe die Ziffern.</p>'; return; }
    box.innerHTML = '<p class="muted">Suche …</p>';
    let info = null;
    try { info = await lookupIsbn(isbn); } catch { /* offline */ }
    showInfo(info, isbn, box); fillImages(box);
    return;
  }
  if (fm.dataset.pageform) {
    const bk = byId(fm.dataset.pageform);
    let p = num(fm.querySelector('input').value);
    if (p == null) return;
    const max = bk.format === 'hoerbuch' ? 100 : bk.pages || Infinity;
    bk.page = Math.max(0, Math.min(max, Math.round(p)));
    if (bk.status !== 'lese') setStatus(bk, 'lese');
    await saveBook(bk);
    if (bk.page >= max && max !== Infinity) { setStatus(bk, 'gelesen'); await saveBook(bk); toast(`🎉 „${bk.title}“ fertig gelesen!`); route(); ratePrompt(bk); return; }
    toast(bk.format === 'hoerbuch' ? `${bk.page} % gehört` : `Seite ${bk.page} gespeichert`);
    route();
    return;
  }
  const b = currentBook();
  if (!b) return;
  if (fm.id === 'quoteForm') {
    const f = new FormData(fm);
    const text = String(f.get('text') || '').trim();
    if (!text) return;
    b.quotes = [...(b.quotes || []), { id: uid(), text, page: String(f.get('page') || '').trim() }];
    await saveBook(b); toast('Zitat gespeichert'); route();
  } else if (fm.id === 'lendForm') {
    const f = new FormData(fm);
    b.lent = { to: String(f.get('to')).trim(), since: today(), due: f.get('due') || '' };
    await saveBook(b); toast(`An ${b.lent.to} verliehen`); route();
  }
});
view.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') {
    F.q = t.value;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      const list = location.hash.startsWith('#/wunsch') ? 'wunsch' : 'regal';
      const tmp = document.createElement('div'); tmp.innerHTML = viewShelf(list);
      const nb = tmp.querySelector('#shelfBody'), nc = tmp.querySelector('#shelfCount');
      if (nb && $('shelfBody')) $('shelfBody').replaceWith(nb);
      if (nc && $('shelfCount')) $('shelfCount').textContent = nc.textContent;
      fillImages();
    }, 200);
    return;
  }
  if (t.id === 'notes') {
    const b = currentBook(); if (!b) return;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(async () => { b.notes = t.value; await saveBook(b); const h = $('savedHint'); if (h) { h.textContent = '✓ gespeichert'; setTimeout(() => { h.textContent = ''; }, 1500); } }, 600);
  }
});
view.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'sort') { settings.sort = t.value; saveSettings(); route(); return; }
  if (t.id === 'batch') { batch = t.checked; return; }
  if (t.id === 'statYear') { statYear = +t.value; route(); return; }
  if (t.id === 'goal') { settings.goal = Math.max(0, Math.round(num(t.value) || 0)); saveSettings(); toast('Leseziel gespeichert'); return; }
  if (t.id === 'backupIn' && t.files[0]) { importBackup(t.files[0]); t.value = ''; return; }
  if (t.id === 'grIn' && t.files[0]) { importGoodreads(t.files[0]); t.value = ''; return; }
  if (t.id === 'scanPhoto' && t.files[0]) {
    const msg = $('scanMsg'); if (msg) msg.textContent = 'Foto wird ausgewertet …';
    const code = await Scanner.fromImage(t.files[0]).catch(() => null);
    t.value = '';
    if (code) handleCode(code); else { if (msg) msg.textContent = 'Im Foto wurde kein Barcode erkannt. Versuch es näher und scharf.'; toast('Kein Barcode erkannt'); }
    return;
  }
  const b = currentBook();
  if (!b) return;
  if (t.dataset.date) { b[t.dataset.date] = t.value; if (t.dataset.date === 'end' && b.status === 'gelesen' && b.reads.length) b.reads[b.reads.length - 1].end = t.value; if (t.dataset.date === 'start' && b.status === 'gelesen' && b.reads.length) b.reads[b.reads.length - 1].start = t.value; await saveBook(b); toast('Gespeichert'); return; }
  if (t.id === 'photoIn' && t.files[0]) { try { const id = await storeImage(await shrinkImage(t.files[0], 1600)); b.photos = [...(b.photos || []), id]; await saveBook(b); toast('Foto gespeichert'); route(); } catch { toast('Foto konnte nicht gespeichert werden'); } t.value = ''; return; }
  if (t.id === 'coverIn' && t.files[0]) { try { const old = b.cover; b.cover = await storeImage(await shrinkImage(t.files[0], 900)); if (old) DB.delImg(old).catch(() => {}); await saveBook(b); toast('Cover gespeichert'); route(); } catch { toast('Cover konnte nicht gespeichert werden'); } t.value = ''; }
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
document.addEventListener('visibilitychange', () => { if (document.hidden) Scanner.stop(); else if (location.hash.startsWith('#/neu') && addTab === 'scan' && !batch) route(); });
(async () => {
  try { books = await DB.all(); } catch { books = []; toast('Gerätespeicher nicht verfügbar'); }
  route();
})();
