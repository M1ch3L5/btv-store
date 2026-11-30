'use strict';

/* =========================================================
   Mutmacher – Erweiterungen
   – Spruch als teilbares Bild (Canvas, mehrere Farbwelten)
   – Zitat des Tages von Wikiquote (abschaltbar, online)
   Wird vor app.js geladen; Funktionen nutzen app.js erst beim Aufruf.
   ========================================================= */

/* ---------------- Spruch als Bild ---------------- */
const THEMES = {
  sonne: { name: 'Sonne', bg: ['#ffd98a', '#f0844c'], text: '#3a1d08', glow: 'rgba(255,255,255,.55)' },
  meer: { name: 'Meer', bg: ['#8fd8ff', '#1e3a8a'], text: '#ffffff', glow: 'rgba(255,255,255,.35)' },
  wald: { name: 'Wald', bg: ['#b5f0cf', '#0f5c46'], text: '#ffffff', glow: 'rgba(255,255,255,.35)' },
  abend: { name: 'Abend', bg: ['#ffb4c6', '#6b2a8a'], text: '#ffffff', glow: 'rgba(255,230,240,.4)' },
  nacht: { name: 'Nacht', bg: ['#3b3a8f', '#0b1024'], text: '#fdf6e3', glow: 'rgba(255,255,255,.15)', stars: true },
  papier: { name: 'Papier', bg: ['#fffaf0', '#f3e6cf'], text: '#3a2a1e', glow: 'rgba(255,255,255,.6)' }
};
function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawQuoteImage(canvas, text, author, themeKey) {
  const th = THEMES[themeKey] || THEMES.sonne;
  const W = 1080, H = 1350;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, th.bg[0]); g.addColorStop(1, th.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, W * 0.6);
  r.addColorStop(0, th.glow); r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  if (th.stars) {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 90; i++) { ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.9, rnd() * 2.6 + 0.6, 0, Math.PI * 2); ctx.fill(); }
  }
  // Text so groß wie möglich, aber passend
  const maxW = W - 180, maxH = 760;
  let size = 92, lines, lh;
  for (; size > 34; size -= 4) {
    ctx.font = `700 ${size}px Georgia, "Iowan Old Style", "Times New Roman", serif`;
    lines = wrapLines(ctx, `„${text}“`, maxW);
    lh = size * 1.28;
    if (lines.length * lh <= maxH) break;
  }
  const blockH = lines.length * lh + (author ? 90 : 0);
  let y = (H - blockH) / 2 + size * 0.85 - 30;
  ctx.fillStyle = th.text; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const l of lines) { ctx.fillText(l, 90, y); y += lh; }
  if (author) {
    ctx.font = `italic 400 ${Math.max(30, Math.round(size * 0.5))}px Georgia, serif`;
    ctx.globalAlpha = 0.85;
    ctx.fillText('— ' + author, 90, y + 30);
    ctx.globalAlpha = 1;
  }
  ctx.font = '600 32px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.globalAlpha = 0.7;
  ctx.fillText('☀️ Mutmacher', 90, H - 80);
  ctx.globalAlpha = 1;
}
let imgState = null;
function imageDialog(text, author = '') {
  const dlg = $('dlg');
  imgState = { text, author, theme: (state && state.imgTheme) || 'sonne' };
  dlg.innerHTML = `<div class="img-dlg">
      <h2>Als Bild teilen</h2>
      <canvas id="qCanvas" class="q-canvas" aria-label="Vorschau"></canvas>
      <div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="theme-dot" data-theme="${k}" aria-pressed="${k === imgState.theme}" title="${t.name}" style="background:linear-gradient(160deg,${t.bg[0]},${t.bg[1]})"><span class="sr">${t.name}</span></button>`).join('')}</div>
      <div class="btn-row"><button class="btn btn-primary" data-img="share">📤 Teilen</button><button class="btn btn-soft" data-img="save">⬇ Speichern</button></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn btn-soft" data-img="text">📋 Nur Text</button><button class="btn btn-soft" data-img="close">Schließen</button></div>
    </div>`;
  drawQuoteImage($('qCanvas'), text, author, imgState.theme);
  dlg.showModal();
}
async function imageAction(kind) {
  const canvas = $('qCanvas');
  const plain = `„${imgState.text}“${imgState.author ? ' — ' + imgState.author : ''}`;
  if (kind === 'close') { $('dlg').close(); return; }
  if (kind === 'text') {
    try {
      if (navigator.share) await navigator.share({ text: plain });
      else { await navigator.clipboard.writeText(plain); toast('Spruch kopiert'); }
    } catch { /* abgebrochen */ }
    return;
  }
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  const file = new File([blob], 'mutmacher.png', { type: 'image/png' });
  if (kind === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: plain }); } catch { /* abgebrochen */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'mutmacher.png';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  toast(kind === 'share' ? 'Teilen wird hier nicht unterstützt – Bild wurde gespeichert' : 'Bild gespeichert');
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('#dlg button');
  if (!t || !imgState) return;
  if (t.dataset.theme) {
    imgState.theme = t.dataset.theme;
    if (state) { state.imgTheme = imgState.theme; save(); }
    document.querySelectorAll('#dlg .theme-dot').forEach((b) => b.setAttribute('aria-pressed', b === t));
    drawQuoteImage($('qCanvas'), imgState.text, imgState.author, imgState.theme);
  } else if (t.dataset.img) imageAction(t.dataset.img);
});

/* ---------------- Zitat des Tages (Wikiquote) ----------------
   Quelle: de.wikiquote.org, Lizenz CC BY-SA 4.0. Ein Abruf pro Tag,
   das Ergebnis wird gemerkt und ist dann auch offline da. */
const WQ_API = 'https://de.wikiquote.org/w/api.php';
const WQ_KEY = 'mutmacher.wq';
let wqBusy = false;
function wqCached() { try { return JSON.parse(localStorage.getItem(WQ_KEY)) || null; } catch { return null; } }
const clean = (s) => String(s || '').replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
/* Aus dem HTML der Hauptseite: Kasten „Zitat des Tages“ suchen, Zitat und Autor herauslösen */
function findWqBox(doc) {
  const cand = doc.querySelector('#zitat-des-tages, #Zitat_des_Tages, [id*="itat_des_Tages"], [id*="itat-des-tages"]')
    || [...doc.querySelectorAll('h1,h2,h3,h4,h5,th,b,strong,span,div,p')].find((el) => /^\s*Zitat des Tages\s*:?\s*$/i.test(el.textContent));
  if (!cand) return null;
  // Enthält das Element selbst schon das Zitat (Kasten mit ID)? Dann direkt nehmen.
  if (clean(cand.textContent).length > 40) { const c = cand.cloneNode(true); c.querySelectorAll('h1,h2,h3,h4,h5').forEach((n) => n.remove()); return c; }
  const title = cand.closest('h1,h2,h3,h4,h5,th') || cand;
  let node = title;
  const tl = clean(title.textContent).length;
  while (node.parentElement && clean(node.parentElement.textContent).length < tl + 25) node = node.parentElement;
  // Inhalt = Geschwister nach der Überschrift (bis zur nächsten Überschrift), notfalls eine Ebene höher
  const parts = [];
  let cur = node;
  for (let depth = 0; depth < 4 && !parts.length && cur; depth++) {
    for (let x = cur.nextElementSibling; x && !/^H[1-5]$/.test(x.tagName); x = x.nextElementSibling) parts.push(x);
    cur = cur.parentElement;
  }
  if (!parts.length) return null;
  const box = doc.createElement('div');
  parts.forEach((x) => box.appendChild(x.cloneNode(true)));
  return box;
}
/* Aus dem HTML der Hauptseite: Kasten „Zitat des Tages“ suchen, Zitat und Autor herauslösen */
function parseWq(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const box = findWqBox(doc);
  if (!box) return null;
  box.querySelectorAll('.mw-editsection,sup.reference,style,script').forEach((n) => n.remove());
  box.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  let quote = '', author = '';
  const bq = box.querySelector('blockquote, .zitat, .quote, i, em');
  const authorEl = box.querySelector('.autor, .author, cite');
  if (bq) quote = clean(bq.textContent);
  if (authorEl) author = clean(authorEl.textContent);
  // Einzelne Zeilen (Absätze bzw. Zeilenumbrüche)
  const blocks = [...box.querySelectorAll('p, li, dd')];
  const lines = (blocks.length ? blocks.map((b) => b.textContent) : box.textContent.split('\n')).map(clean).filter(Boolean);
  if (!quote) quote = lines.find((t) => t.length > 12 && !/^[-–—]/.test(t)) || '';
  if (!author) {
    const dash = lines.find((t) => /^[-–—]\s*\S/.test(t));
    if (dash) author = dash;
    else {
      const m = clean(box.textContent).replace(quote, '').match(/[-–—]\s*([A-ZÄÖÜ][^\n,;.()]{2,60})/);
      if (m) author = m[1];
    }
  }
  quote = quote.replace(/^[„"»«“‚']+|[“"«»”‘']+$/g, '').trim();
  author = clean(author.replace(/^[-–—\s]+/, '').replace(/\(.*$/, '').replace(/\s*(Archiv|mehr|weitere).*$/i, ''));
  if (quote.length < 8 || quote.length > 600) return null;
  return { text: quote, author };
}
async function loadWq(force) {
  const today = MM.iso(new Date());
  const c = wqCached();
  if (!force && c && c.date === today && (c.text || c.failedAt > Date.now() - 3 * 36e5)) return c;
  if (wqBusy || navigator.onLine === false) return c;
  wqBusy = true;
  let out = { date: today, failedAt: Date.now() };
  try {
    const q = new URLSearchParams({ action: 'parse', page: 'Hauptseite', prop: 'text', format: 'json', formatversion: '2', origin: '*', disablelimitreport: '1' });
    const res = await fetch(`${WQ_API}?${q}`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const r = parseWq((j.parse && j.parse.text) || '');
    if (r) out = { date: today, ...r, url: 'https://de.wikiquote.org/wiki/Hauptseite' };
  } catch { /* offline oder Dienst nicht erreichbar */ }
  try { localStorage.setItem(WQ_KEY, JSON.stringify(out)); } catch { /* egal */ }
  wqBusy = false;
  return out;
}
function wqCard() {
  if (!state.wq) return '';
  const c = wqCached();
  const today = MM.iso(new Date());
  if (!c || c.date !== today || (!c.text && !(c.failedAt > Date.now() - 3 * 36e5))) {
    loadWq().then(() => { const el = document.querySelector('[data-wq]'); if (el) el.outerHTML = wqCard(); });
    return '<section class="card wq" data-wq><p class="muted small">Zitat des Tages wird von Wikiquote geladen …</p></section>';
  }
  if (!c.text) return `<section class="card wq" data-wq><p class="muted small">Das Zitat des Tages konnte gerade nicht geladen werden${navigator.onLine === false ? ' (offline)' : ''}.</p></section>`;
  return `<section class="card wq" data-wq>
      <div class="wq-head"><span>📜 Zitat des Tages</span><span><button class="icon-btn sm" data-wqshare aria-label="Als Bild teilen">📤</button><button class="icon-btn sm" data-wqfav aria-label="In eigene Sprüche übernehmen" title="In eigene Sprüche übernehmen">➕</button></span></div>
      <blockquote>${esc(c.text)}</blockquote>
      ${c.author ? `<p class="wq-author">— ${esc(c.author)}</p>` : ''}
      <p class="muted tiny">Quelle: <a href="${esc(c.url)}" target="_blank" rel="noopener">Wikiquote</a> · CC BY-SA 4.0</p>
    </section>`;
}
