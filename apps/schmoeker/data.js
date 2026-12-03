'use strict';

/* =========================================================
   Schmöker – Daten & Dienste
   – Gerätespeicher (IndexedDB): Bücher und Bilder (Cover, Seitenfotos)
   – ISBN prüfen und umrechnen
   – Buchdaten online: Google Books und Open Library (ohne Schlüssel)
   – CSV-Export und Goodreads-Import
   ========================================================= */

/* ---------------- Gerätespeicher ---------------- */
const DB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('schmoeker', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('books', { keyPath: 'id' }); d.createObjectStore('images'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const q = fn(t.objectStore(store));
      let out;
      if (q) q.onsuccess = () => { out = q.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  };
  return {
    all: () => tx('books', 'readonly', (s) => s.getAll()),
    put: (b) => tx('books', 'readwrite', (s) => s.put(b)),
    del: (id) => tx('books', 'readwrite', (s) => s.delete(id)),
    img: (id) => tx('images', 'readonly', (s) => s.get(id)),
    putImg: (id, blob) => tx('images', 'readwrite', (s) => s.put(blob, id)),
    delImg: (id) => tx('images', 'readwrite', (s) => s.delete(id)),
    clear: () => Promise.all([tx('books', 'readwrite', (s) => s.clear()), tx('images', 'readwrite', (s) => s.clear())])
  };
})();

/* ---------------- ISBN ---------------- */
const ISBN = {
  clean: (s) => String(s || '').replace(/[^0-9Xx]/g, '').toUpperCase(),
  valid13(s) {
    if (!/^\d{13}$/.test(s)) return false;
    const sum = [...s].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0);
    return sum % 10 === 0;
  },
  valid10(s) {
    if (!/^\d{9}[\dX]$/.test(s)) return false;
    const sum = [...s].reduce((a, c, i) => a + (c === 'X' ? 10 : +c) * (10 - i), 0);
    return sum % 11 === 0;
  },
  to13(s10) {
    const base = '978' + s10.slice(0, 9);
    const sum = [...base].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0);
    return base + ((10 - (sum % 10)) % 10);
  },
  /* Liefert eine gültige ISBN-13 oder null */
  norm(s) {
    const c = ISBN.clean(s);
    if (c.length === 13 && ISBN.valid13(c)) return c;
    if (c.length === 10 && ISBN.valid10(c)) return ISBN.to13(c);
    return null;
  },
  isBook: (s13) => /^97[89]/.test(s13)
};

/* ---------------- Übersetzungen ---------------- */
const LANGS = { de: 'Deutsch', en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', nl: 'Niederländisch', sv: 'Schwedisch', da: 'Dänisch', no: 'Norwegisch', pl: 'Polnisch', tr: 'Türkisch', ru: 'Russisch', pt: 'Portugiesisch', ja: 'Japanisch', la: 'Latein',
  ger: 'Deutsch', eng: 'Englisch', fre: 'Französisch', spa: 'Spanisch', ita: 'Italienisch', dut: 'Niederländisch', swe: 'Schwedisch', dan: 'Dänisch', nor: 'Norwegisch', pol: 'Polnisch', tur: 'Türkisch', rus: 'Russisch', por: 'Portugiesisch', jpn: 'Japanisch', lat: 'Latein' };
const GENRES = ['Roman', 'Krimi', 'Thriller', 'Fantasy', 'Science-Fiction', 'Liebesroman', 'Historischer Roman', 'Kinder- & Jugendbuch', 'Comic', 'Lyrik', 'Biografie', 'Sachbuch', 'Ratgeber', 'Geschichte', 'Wissenschaft', 'Philosophie', 'Psychologie', 'Kochen', 'Reisen', 'Kunst', 'Wirtschaft', 'Religion', 'Schule & Lernen', 'Sport'];
function genreFrom(cats) {
  const s = (cats || []).join(' / ').toLowerCase();
  if (!s) return '';
  const map = [[/mystery|detective|crime|krimi/, 'Krimi'], [/thriller|suspense/, 'Thriller'], [/fantasy/, 'Fantasy'], [/science fiction|sci-fi/, 'Science-Fiction'], [/romance|liebes/, 'Liebesroman'],
    [/historical fiction/, 'Historischer Roman'], [/juvenile|young adult|children|kinder|jugend/, 'Kinder- & Jugendbuch'], [/comic|graphic novel|manga/, 'Comic'], [/poetry|lyrik/, 'Lyrik'],
    [/biography|autobiography|biografie/, 'Biografie'], [/self-help|ratgeber|health|family/, 'Ratgeber'], [/history|geschichte/, 'Geschichte'], [/science|mathemat|nature|technology/, 'Wissenschaft'],
    [/philosoph/, 'Philosophie'], [/psycholog/, 'Psychologie'], [/cook|kochen/, 'Kochen'], [/travel|reise/, 'Reisen'], [/art|music|design|photograph/, 'Kunst'], [/business|econom/, 'Wirtschaft'],
    [/religion|bible|theolog/, 'Religion'], [/education|study aids|language arts|foreign language/, 'Schule & Lernen'], [/sport/, 'Sport'], [/fiction|roman|literature|literary/, 'Roman']];
  const hit = map.find(([re]) => re.test(s));
  return hit ? hit[1] : 'Sachbuch';
}
const yearOf = (d) => { const m = String(d || '').match(/(\d{4})/); return m ? +m[1] : null; };
const https = (u) => (u ? String(u).replace(/^http:\/\//, 'https://') : '');

/* ---------------- Online-Dienste ---------------- */
async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
function fromGoogle(v) {
  const vi = v.volumeInfo || {};
  const ids = vi.industryIdentifiers || [];
  const i13 = ids.find((x) => x.type === 'ISBN_13'), i10 = ids.find((x) => x.type === 'ISBN_10');
  const img = vi.imageLinks ? (vi.imageLinks.thumbnail || vi.imageLinks.smallThumbnail) : '';
  return {
    title: vi.title || '', subtitle: vi.subtitle || '', authors: vi.authors || [], publisher: vi.publisher || '', year: yearOf(vi.publishedDate),
    pages: vi.pageCount || null, language: vi.language || '', genre: genreFrom(vi.categories), isbn: i13 ? i13.identifier : i10 ? ISBN.norm(i10.identifier) : '',
    coverUrl: img ? https(img).replace('&edge=curl', '') : '', desc: (vi.description || '').replace(/<[^>]+>/g, '').slice(0, 1200), source: 'Google Books'
  };
}
function fromOpenLibraryData(d, isbn) {
  return {
    title: d.title || '', subtitle: d.subtitle || '', authors: (d.authors || []).map((a) => a.name), publisher: ((d.publishers || [])[0] || {}).name || '', year: yearOf(d.publish_date),
    pages: d.number_of_pages || null, language: '', genre: genreFrom((d.subjects || []).map((s) => s.name)), isbn,
    coverUrl: d.cover ? https(d.cover.large || d.cover.medium) : '', desc: '', source: 'Open Library'
  };
}
function fromOpenLibrarySearch(d) {
  const isbn = (d.isbn || []).map(ISBN.norm).find(Boolean) || '';
  return {
    title: d.title || '', subtitle: d.subtitle || '', authors: d.author_name || [], publisher: (d.publisher || [])[0] || '', year: d.first_publish_year || null,
    pages: d.number_of_pages_median || null, language: (d.language || [])[0] || '', genre: genreFrom(d.subject), isbn,
    coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '', desc: '', source: 'Open Library'
  };
}
/* Felder zusammenführen: das erste nicht leere gewinnt */
function mergeInfo(a, b) {
  if (!a) return b; if (!b) return a;
  const out = { ...a };
  for (const k of Object.keys(b)) if (out[k] == null || out[k] === '' || (Array.isArray(out[k]) && !out[k].length)) out[k] = b[k];
  out.source = [a.source, b.source].filter(Boolean).join(' + ');
  return out;
}
async function lookupIsbn(isbn) {
  const [g, o] = await Promise.allSettled([
    getJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`),
    getJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`)
  ]);
  const gi = g.status === 'fulfilled' && g.value.items && g.value.items.length ? fromGoogle(g.value.items[0]) : null;
  const od = o.status === 'fulfilled' ? o.value[`ISBN:${isbn}`] : null;
  const oi = od ? fromOpenLibraryData(od, isbn) : null;
  if (g.status === 'rejected' && o.status === 'rejected') throw new Error('offline');
  const info = mergeInfo(gi, oi);
  if (info) { info.isbn = isbn; if (!info.coverUrl) info.coverUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`; }
  return info;
}
async function searchBooks(q) {
  const [g, o] = await Promise.allSettled([
    getJson(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=20&printType=books`),
    getJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=20&fields=title,subtitle,author_name,first_publish_year,isbn,cover_i,number_of_pages_median,language,subject,publisher`)
  ]);
  if (g.status === 'rejected' && o.status === 'rejected') throw new Error('offline');
  const list = [...(g.status === 'fulfilled' ? (g.value.items || []).map(fromGoogle) : []), ...(o.status === 'fulfilled' ? (o.value.docs || []).map(fromOpenLibrarySearch) : [])];
  const seen = new Map();
  for (const r of list) {
    if (!r.title) continue;
    const key = r.isbn || `${r.title.toLowerCase()}|${(r.authors[0] || '').toLowerCase()}`;
    seen.set(key, mergeInfo(seen.get(key), r));
  }
  return [...seen.values()].slice(0, 30);
}
/* Cover herunterladen (falls der Server es erlaubt) und als Bild verkleinern */
async function fetchCover(url) {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const blob = await res.blob();
  if (!/^image\//.test(blob.type) || blob.size < 1200) throw new Error('kein Bild');
  return shrinkImage(blob, 700);
}
async function shrinkImage(fileOrBlob, max = 1400, q = 0.85) {
  const bmp = await createImageBitmap(fileOrBlob).catch(() => null);
  if (!bmp) return fileOrBlob;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b || fileOrBlob), 'image/jpeg', q));
}

/* ---------------- CSV ---------------- */
function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  const firstLine = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : 2000);
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
/* Goodreads-Export (Einstellungen → Import/Export → Export Library) */
function goodreadsToBooks(text) {
  const rows = parseCsv(text.replace(/^﻿/, ''));
  const head = rows.shift().map((h) => h.trim());
  const col = (r, name) => { const i = head.indexOf(name); return i < 0 ? '' : (r[i] || '').trim(); };
  if (!head.includes('Title') || !head.includes('Exclusive Shelf')) throw new Error('kein Goodreads-Export');
  return rows.map((r) => {
    const shelf = col(r, 'Exclusive Shelf');
    const owned = +col(r, 'Owned Copies') > 0;
    const dRead = col(r, 'Date Read').replace(/\//g, '-'), dAdd = col(r, 'Date Added').replace(/\//g, '-');
    const isbn = ISBN.norm(col(r, 'ISBN13').replace(/[="]/g, '')) || ISBN.norm(col(r, 'ISBN').replace(/[="]/g, '')) || '';
    const tags = col(r, 'Bookshelves').split(',').map((t) => t.trim()).filter((t) => t && !['read', 'to-read', 'currently-reading'].includes(t));
    const status = shelf === 'read' ? 'gelesen' : shelf === 'currently-reading' ? 'lese' : 'will';
    const authors = [col(r, 'Author'), ...col(r, 'Additional Authors').split(',')].map((a) => a.trim()).filter(Boolean);
    const series = col(r, 'Title').match(/\(([^()#]+),?\s*#(\d+(?:\.\d+)?)\)\s*$/);
    const binding = col(r, 'Binding').toLowerCase();
    const count = Math.max(status === 'gelesen' ? 1 : 0, +col(r, 'Read Count') || 0);
    return {
      title: col(r, 'Title').replace(/\s*\([^()]*#\d+(?:\.\d+)?\)\s*$/, ''), authors, isbn, publisher: col(r, 'Publisher'),
      year: +col(r, 'Original Publication Year') || +col(r, 'Year Published') || null, pages: +col(r, 'Number of Pages') || null,
      series: series ? series[1].replace(/,\s*$/, '').trim() : '', seriesNo: series ? series[2] : '',
      format: /kindle|ebook|e-book/.test(binding) ? 'ebook' : /audio/.test(binding) ? 'hoerbuch' : 'buch',
      list: shelf === 'to-read' && !owned ? 'wunsch' : 'regal', status, rating: +col(r, 'My Rating') || 0, tags,
      notes: [col(r, 'My Review'), col(r, 'Private Notes')].filter(Boolean).join('\n\n').replace(/<br\s*\/?>/gi, '\n'),
      end: status === 'gelesen' ? (dRead || '') : '', reads: Array.from({ length: count }, (_, i) => ({ start: '', end: i === count - 1 ? dRead : '' })),
      created: dAdd ? new Date(dAdd).getTime() || Date.now() : Date.now()
    };
  });
}
