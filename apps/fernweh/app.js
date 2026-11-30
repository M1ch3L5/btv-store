'use strict';

/* =========================================================
   Fernweh & Nähe – Fernbeziehungstagebuch
   – Einträge mit Text und bis zu 10 Bildern, Arten: Treffen, Alltag, Meilenstein, Brief
   – Datum und Ort werden aus den Foto-Metadaten (EXIF) übernommen,
     Ortsnamen über OpenStreetMap (Nominatim)
   – Timeline, Karte, Galerie, Kalender, Statistik
   – Countdown zum Wiedersehen, zwei Uhren & Entfernung, Jahrestage, Impulse
   – Austausch per Datei (optional mit Passwort), Sperre per PIN oder Verschlüsselung
   Alle Daten bleiben auf dem Gerät.
   ========================================================= */

const $ = (id) => document.getElementById(id);
const view = $('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return isoDay(d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const fmtDay = (s, opt = { day: 'numeric', month: 'long', year: 'numeric' }) => parseDay(s).toLocaleDateString('de-DE', opt);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const MAX_IMAGES = 10, IMG_MAX = 1600, THUMB_MAX = 420;

const TYPES = {
  treffen: { label: 'Treffen', icon: '💞', color: 'var(--t-treffen)', hint: 'Zusammen verbrachte Zeit (von–bis)' },
  alltag: { label: 'Alltag', icon: '🏠', color: 'var(--t-alltag)', hint: 'Dein Tag, während ihr getrennt seid' },
  meilenstein: { label: 'Meilenstein', icon: '⭐', color: 'var(--t-meilenstein)', hint: 'Besondere Momente eurer Beziehung' },
  brief: { label: 'Brief', icon: '💌', color: 'var(--t-brief)', hint: 'An deinen Schatz, optional als Zeitkapsel' }
};
const MOODS = ['😍', '😊', '🙂', '😐', '😔', '😢'];

/* ---------------- Zustand ---------------- */
let S = null;                  // Einstellungen
let E = [];                    // Einträge (entschlüsselt im Speicher)
const urlCache = new Map();    // Bild-URLs
const defaults = () => ({
  me: { id: uuid(), name: '' }, partner: { id: null, name: '' },
  homes: { me: null, partner: null }, since: '', next: { date: '', time: '', place: '' },
  impulseDays: 3, exchangePass: '', lastExport: 0, autoLock: 3, setup: false, deleted: [], geo: {}
});
async function loadAll() {
  const st = await DB.get('meta', 'settings');
  S = { ...defaults(), ...(st || {}) };
  S.id = 'settings';
  E = (await DB.all('entries')).sort(byDate);
}
const saveSettings = () => DB.put('meta', { ...S, id: 'settings' });
const byDate = (a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || b.created - a.created;
const isMine = (e) => e.authorId === S.me.id;
const authorName = (e) => isMine(e) ? (S.me.name || 'Ich') : (S.partner.name || e.authorName || 'Partner');
const sealed = (e) => e.type === 'brief' && e.unlock && e.unlock > isoDay() && !isMine(e);
const meName = () => S.me.name || 'Ich';
const partnerName = () => S.partner.name || 'Dein Schatz';

/* ---------------- Bilder ---------------- */
async function imgURL(id, thumb = true) {
  const k = id + (thumb ? ':t' : ':f');
  if (urlCache.has(k)) return urlCache.get(k);
  const rec = draftImages.get(id) || await DB.get('images', id);
  if (!rec) return '';
  const u = URL.createObjectURL(thumb ? (rec.thumb || rec.blob) : rec.blob);
  urlCache.set(k, u);
  return u;
}
function clearUrls() { urlCache.forEach((u) => URL.revokeObjectURL(u)); urlCache.clear(); }
/* Bilder in einem Bereich nachladen: <img data-img="id" data-full> */
async function hydrate(root = view) {
  for (const el of root.querySelectorAll('img[data-img]:not([src])')) {
    el.src = await imgURL(el.dataset.img, !('full' in el.dataset));
  }
}
async function scaleImage(file, max, q) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const w0 = bmp.width, h0 = bmp.height, f = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * f); c.height = Math.round(h0 * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
  return { blob, w: c.width, h: c.height };
}
async function processFile(file) {
  const meta = await EXIF.read(file);
  const big = await scaleImage(file, IMG_MAX, 0.84);
  const th = await scaleImage(file, THUMB_MAX, 0.72);
  return { id: uuid(), blob: big.blob, thumb: th.blob, w: big.w, h: big.h, taken: meta.taken, lat: meta.lat, lon: meta.lon, name: file.name };
}

/* ---------------- Orte (OpenStreetMap / Nominatim) ---------------- */
let geoChain = Promise.resolve();
const geoKey = (lat, lon) => `${lat.toFixed(3)},${lon.toFixed(3)}`;
function nominatim(url) {
  // höchstens eine Anfrage pro Sekunde (Nutzungsbedingungen von Nominatim)
  const p = geoChain.then(() => fetch(url, { headers: { 'Accept-Language': 'de' } }).then((r) => { if (!r.ok) throw new Error('http'); return r.json(); }));
  geoChain = p.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1100)));
  return p;
}
function placeName(d) {
  const a = d.address || {};
  const town = a.city || a.town || a.village || a.municipality || a.hamlet || a.county || '';
  const sub = (a.city || a.town) ? (a.suburb || a.city_district || a.quarter || '') : '';
  const poiCats = ['tourism', 'amenity', 'leisure', 'historic', 'natural', 'building'];
  const poi = d.name && poiCats.includes(d.category) && d.name !== town ? d.name : '';
  const head = poi ? `${poi}, ${town}` : sub ? `${town}-${sub}` : town;
  return [head || d.display_name?.split(',').slice(0, 2).join(','), a.country].filter(Boolean).join(', ');
}
async function reverseGeocode(lat, lon) {
  const k = geoKey(lat, lon);
  if (S.geo[k]) return S.geo[k];
  if (!navigator.onLine) return '';
  try {
    const d = await nominatim(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=17&addressdetails=1`);
    const name = placeName(d);
    if (name) { S.geo[k] = name; saveSettings(); }
    return name;
  } catch { return ''; }
}
async function searchPlaces(q) {
  try {
    const d = await nominatim(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`);
    return d.map((x) => ({ name: placeName(x), lat: +(+x.lat).toFixed(6), lon: +(+x.lon).toFixed(6) }));
  } catch { return null; }
}
/* Ortsnamen nachholen, sobald wieder online */
async function fillMissingPlaces() {
  if (!navigator.onLine || !S) return;
  for (const e of E.filter((x) => x.place && x.place.lat != null && !x.place.name)) {
    const n = await reverseGeocode(e.place.lat, e.place.lon);
    if (n) { e.place.name = n; await DB.put('entries', e); }
  }
}
window.addEventListener('online', () => fillMissingPlaces().then(() => !editing() && rerender()));
const haversine = (a, b) => {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const fmtKm = (k) => `${Math.round(k).toLocaleString('de-DE')} km`;

/* ---------------- Auswertungen ---------------- */
const today = () => isoDay();
const meetings = () => E.filter((e) => e.type === 'treffen').map((e) => ({ e, from: e.date, to: e.end && e.end >= e.date ? e.end : e.date }));
function togetherDays(upTo = today()) {
  const set = new Set();
  for (const m of meetings()) for (let d = m.from; d <= m.to && d <= upTo; d = addDays(d, 1)) set.add(d);
  return set;
}
function currentMeeting() { const t = today(); return meetings().find((m) => m.from <= t && m.to >= t); }
function nextMeeting() {
  const t = today();
  const planned = meetings().filter((m) => m.from > t).sort((a, b) => a.from.localeCompare(b.from))[0];
  const manual = S.next.date && S.next.date >= t ? { from: S.next.date, time: S.next.time, place: S.next.place, manual: true } : null;
  if (planned && (!manual || planned.from <= manual.from)) return { from: planned.from, time: planned.e.time || '', place: planned.e.place?.name || '', e: planned.e };
  return manual;
}
function stats() {
  const t = today();
  const ms = meetings().filter((m) => m.from <= t).sort((a, b) => a.from.localeCompare(b.from));
  const first = [S.since, ...E.map((e) => e.date)].filter(Boolean).sort()[0] || t;
  const total = Math.max(1, daysBetween(first, t) + 1);
  const tog = togetherDays().size;
  // längste Trennung
  let longest = 0, prevEnd = first <= (ms[0]?.from || t) ? addDays(first, -1) : null;
  const gaps = [];
  for (const m of ms) {
    if (prevEnd && m.from > prevEnd) { const g = daysBetween(prevEnd, m.from) - 1; if (g > 0) gaps.push(g); }
    if (!prevEnd || m.to > prevEnd) prevEnd = m.to < t ? m.to : t;
  }
  if (prevEnd && prevEnd < t) gaps.push(daysBetween(prevEnd, t));
  longest = Math.max(0, ...gaps);
  const avgGap = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 0;
  const placesWith = E.filter((e) => e.place && e.place.lat != null && !sealed(e));
  const distinct = new Set(placesWith.map((e) => geoKey(Math.round(e.place.lat * 50) / 50, Math.round(e.place.lon * 50) / 50)));
  const route = ms.filter((m) => m.e.place && m.e.place.lat != null);
  let routeKm = 0;
  for (let i = 1; i < route.length; i++) routeKm += haversine(route[i - 1].e.place, route[i].e.place);
  const homeKm = S.homes.me && S.homes.partner ? haversine(S.homes.me, S.homes.partner) : null;
  const visitKm = homeKm ? ms.length * homeKm * 2 : null;
  return { first, total, tog, apart: total - tog, meetings: ms.length, planned: meetings().filter((m) => m.from > t).length, longest, avgGap,
    places: distinct.size, routeKm, homeKm, visitKm, entries: E.length, mine: E.filter(isMine).length, photos: E.reduce((a, e) => a + (e.images?.length || 0), 0),
    byType: Object.fromEntries(Object.keys(TYPES).map((k) => [k, E.filter((e) => e.type === k).length])) };
}

/* ---------------- Bausteine ---------------- */
const typeBadge = (e) => `<span class="tbadge" style="background:${TYPES[e.type].color}">${TYPES[e.type].icon} ${TYPES[e.type].label}</span>`;
const dateRange = (e) => e.type === 'treffen' && e.end && e.end > e.date
  ? `${fmtDay(e.date, { day: 'numeric', month: 'short' })} – ${fmtDay(e.end, { day: 'numeric', month: 'short', year: 'numeric' })} · ${daysBetween(e.date, e.end) + 1} Tage`
  : fmtDay(e.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) + (e.time ? `, ${e.time} Uhr` : '');
function entryCard(e) {
  if (sealed(e)) {
    return `<a class="ecard sealed" href="#/eintrag/${e.id}" style="--tc:${TYPES.brief.color}">
      <div class="ec-body"><div class="ec-head">${typeBadge(e)}<span class="who">von ${esc(authorName(e))}</span></div>
      <h3>🔒 Ein Brief für dich</h3><p class="muted small">Öffnet sich am ${fmtDay(e.unlock)} · noch ${daysBetween(today(), e.unlock)} Tage</p></div></a>`;
  }
  const imgs = e.images || [];
  return `<a class="ecard" href="#/eintrag/${e.id}" style="--tc:${TYPES[e.type].color}">
    <div class="ec-body">
      <div class="ec-head">${typeBadge(e)}<span class="who">${esc(authorName(e))}${e.mood ? ' · ' + e.mood : ''}</span></div>
      <h3>${esc(e.title || TYPES[e.type].label)}</h3>
      <p class="meta">${dateRange(e)}${e.place && (e.place.name || e.place.lat != null) ? ` · 📍 ${esc(e.place.name || 'Ort wird ermittelt …')}` : ''}</p>
      ${e.text ? `<p class="excerpt">${esc(e.text.slice(0, 180))}${e.text.length > 180 ? ' …' : ''}</p>` : ''}
    </div>
    ${imgs.length ? `<div class="ec-imgs n${Math.min(imgs.length, 4)}">${imgs.slice(0, 4).map((id, i) => `<div class="ph"><img data-img="${id}" alt="" loading="lazy">${i === 3 && imgs.length > 4 ? `<span class="more">+${imgs.length - 4}</span>` : ''}</div>`).join('')}</div>` : ''}
  </a>`;
}
function tzTime(tz) {
  try { return new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: tz || undefined }); } catch { return new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
}
function tzHour(tz) { try { const h = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz || undefined }).formatToParts(new Date()).find((x) => x.type === 'hour'); return h ? +h.value : new Date().getHours(); } catch { return new Date().getHours(); } }
function tzOffsetMin(tz) {
  try {
    const d = new Date();
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map((x) => [x.type, x.value]));
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - d.getTime() + d.getSeconds() * 1000) / 60000);
  } catch { return -new Date().getTimezoneOffset(); }
}
const dayIcon = (h) => (h >= 6 && h < 20 ? '☀️' : '🌙');
const myTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

/* ---------------- Ansichten ---------------- */
let ticker = null;
function viewToday() {
  const t = today();
  const cur = currentMeeting();
  const nx = nextMeeting();
  const st = stats();
  const lastMine = E.filter(isMine).map((e) => e.created).sort((a, b) => b - a)[0];
  const sinceLast = lastMine ? Math.floor((Date.now() - lastMine) / 864e5) : Infinity;
  const showImpulse = S.impulseDays > 0 && sinceLast >= S.impulseDays;
  const prompt = PROMPTS[(Math.floor(Date.now() / 864e5) + PROMPTS.length) % PROMPTS.length];
  const md = t.slice(5);
  const yearAgo = E.filter((e) => e.date.slice(5) === md && e.date < t && !sealed(e));
  const opened = E.filter((e) => e.type === 'brief' && e.unlock === t && !isMine(e));
  let anniv = '';
  if (S.since && S.since <= t) {
    const days = daysBetween(S.since, t);
    const y = parseDay(t).getFullYear();
    let next = `${y}${S.since.slice(4)}`; if (next < t) next = `${y + 1}${S.since.slice(4)}`;
    const years = parseDay(next).getFullYear() - parseDay(S.since).getFullYear();
    anniv = next === t ? `<p class="big-line">🎉 Heute ist euer <b>${years}. Jahrestag</b>!</p>` :
      `<p class="small muted">Noch ${daysBetween(t, next)} Tage bis zum ${years}. Jahrestag (${fmtDay(next, { day: 'numeric', month: 'long' })}).</p>`;
    anniv = `<section class="card anniv"><p class="eyebrow">Zusammen seit ${fmtDay(S.since)}</p><p class="big-line"><b>${days.toLocaleString('de-DE')}</b> Tage ${days % 100 === 0 && days ? '🎊' : '💜'}</p>${anniv}</section>`;
  }
  const H = S.homes;
  const clocks = (H.me || H.partner) ? `<section class="card clocks">
      <div class="clock"><span class="ico">${dayIcon(tzHour(H.me?.tz || myTz))}</span><b data-clock="${esc(H.me?.tz || myTz)}">${tzTime(H.me?.tz || myTz)}</b><small>${esc(meName())}${H.me ? ' · ' + esc(H.me.name.split(',')[0]) : ''}</small>${wxSlot('me')}</div>
      <div class="dist">${st.homeKm != null ? `<b>${fmtKm(st.homeKm)}</b><small>Luftlinie</small>` : '💞'}${H.partner?.tz && (H.me?.tz || myTz) !== H.partner.tz ? `<small>${diffText(H.me?.tz || myTz, H.partner.tz)}</small>` : ''}</div>
      <div class="clock"><span class="ico">${dayIcon(tzHour(H.partner?.tz || myTz))}</span><b data-clock="${esc(H.partner?.tz || myTz)}">${tzTime(H.partner?.tz || myTz)}</b><small>${esc(partnerName())}${H.partner ? ' · ' + esc(H.partner.name.split(',')[0]) : ''}</small>${wxSlot('partner')}</div>
      ${S.weather !== false && H.me && H.partner ? '<p class="wx-hint" id="wxHint"></p>' : ''}
    </section>` : '';
  return `${!S.setup ? `<section class="card setup"><h2>Willkommen bei Fernweh & Nähe 💜</h2>
      <p class="small">Trag eure Namen und Wohnorte ein, dann zeigt die App eure Uhrzeiten, die Entfernung und den Countdown zum Wiedersehen.</p>
      <div class="btn-row"><a class="btn btn-primary" href="#/einstellungen">Einrichten</a><button class="btn btn-soft" data-action="skipsetup">Später</button></div></section>` : ''}
    ${cur ? `<section class="card count together"><p class="eyebrow">Gerade zusammen 💞</p>
        <p class="big-line">Noch <b>${daysBetween(t, cur.to) + 1}</b> ${daysBetween(t, cur.to) ? 'Tage' : 'Tag'} gemeinsam</p>
        <p class="small">${esc(cur.e.title || 'Treffen')}${cur.e.place?.name ? ' · ' + esc(cur.e.place.name) : ''}</p>
        <a class="btn btn-soft btn-sm" href="#/eintrag/${cur.e.id}">Zum Eintrag</a></section>` : ''}
    ${nx ? `<section class="card count"><p class="eyebrow">Wiedersehen in</p>
        <div class="cd" id="cd" data-at="${nx.from}T${nx.time || '00:00'}"></div>
        <p class="small">${fmtDay(nx.from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${nx.time ? `, ${nx.time} Uhr` : ''}${nx.place ? ` · 📍 ${esc(nx.place)}` : ''}</p>
        <div class="btn-row">${nx.e ? `<a class="btn btn-soft btn-sm" href="#/eintrag/${nx.e.id}">Geplantes Treffen</a>` : ''}<button class="btn btn-soft btn-sm" data-action="ics-next">📅 In den Kalender</button></div></section>`
      : !cur ? `<section class="card count empty"><p class="eyebrow">Nächstes Wiedersehen</p><p class="small">Noch kein Termin. Plane ein Treffen in der Zukunft oder trag das Datum in den Einstellungen ein.</p>
        <a class="btn btn-primary btn-sm" href="#/neu/treffen">💞 Treffen planen</a></section>` : ''}
    ${clocks}
    ${opened.map((e) => `<section class="card letter-open"><p class="eyebrow">💌 Ein Brief hat sich geöffnet</p><h2>${esc(e.title || 'Brief')}</h2><a class="btn btn-primary btn-sm" href="#/eintrag/${e.id}">Jetzt lesen</a></section>`).join('')}
    ${showImpulse ? `<section class="card impulse"><p class="eyebrow">💭 Impuls${lastMine ? ` · ${sinceLast} Tage ohne Eintrag` : ''}</p><p class="q">${esc(prompt)}</p>
        <a class="btn btn-primary btn-sm" href="#/neu/alltag?q=${encodeURIComponent(prompt)}">Darauf antworten</a></section>` : ''}
    ${anniv}
    ${yearAgo.length ? `<h2 class="sec">📆 An diesem Tag</h2>${yearAgo.map((e) => `<p class="small muted ago">vor ${parseDay(t).getFullYear() - parseDay(e.date).getFullYear()} ${parseDay(t).getFullYear() - parseDay(e.date).getFullYear() === 1 ? 'Jahr' : 'Jahren'}</p>${entryCard(e)}`).join('')}` : ''}
    <h2 class="sec">Neueste Einträge</h2>
    ${E.length ? E.filter((e) => e.date <= t || e.type !== 'treffen').slice(0, 3).map(entryCard).join('') + '<a class="btn btn-soft btn-block" href="#/timeline">Zur Timeline</a>'
      : `<section class="card empty"><p>Noch keine Einträge. Fang mit einem Foto an – Datum und Ort übernimmt die App automatisch aus den Bild-Metadaten.</p></section>`}`;
}
function diffText(a, b) {
  const d = (tzOffsetMin(b) - tzOffsetMin(a)) / 60;
  if (!d) return 'gleiche Uhrzeit';
  return `${partnerName()} ist ${Math.abs(d).toLocaleString('de-DE')} Std. ${d > 0 ? 'voraus' : 'zurück'}`;
}
function startTicker() {
  clearInterval(ticker);
  const tick = () => {
    const cd = $('cd');
    if (cd) {
      const ms = new Date(cd.dataset.at) - Date.now();
      if (ms <= 0) cd.innerHTML = '<b class="now">Heute ist es so weit! 💞</b>';
      else {
        const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
        cd.innerHTML = [[d, 'Tage'], [h, 'Std.'], [m, 'Min.'], [s, 'Sek.']].map(([v, l]) => `<span><b>${v}</b><small>${l}</small></span>`).join('');
      }
    }
    document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = tzTime(el.dataset.clock); });
  };
  tick();
  ticker = setInterval(tick, 1000);
}

let tlType = 'alle', tlWho = 'alle', tlText = '';
function viewTimeline() {
  const q = tlText.trim().toLowerCase();
  const list = E.filter((e) => (tlType === 'alle' || e.type === tlType) && (tlWho === 'alle' || (tlWho === 'ich') === isMine(e)) &&
    (!q || (!sealed(e) && `${e.title} ${e.text} ${e.place?.name || ''}`.toLowerCase().includes(q))));
  const groups = [];
  for (const e of list) {
    const k = e.date.slice(0, 7);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] });
    groups[groups.length - 1].items.push(e);
  }
  const t = today();
  return `<div class="tl-top"><h1>Timeline</h1><a class="btn btn-primary btn-sm" href="#/neu">＋ Eintrag</a></div>
    <input class="search" id="tlText" type="search" placeholder="Suchen in Titel, Text und Orten …" value="${esc(tlText)}">
    <div class="filters">${[['alle', 'Alle'], ...Object.entries(TYPES).map(([k, v]) => [k, `${v.icon} ${v.label}`])].map(([k, l]) => `<button data-tltype="${k}" aria-pressed="${tlType === k}">${l}</button>`).join('')}</div>
    <div class="filters">${[['alle', 'Von beiden'], ['ich', meName()], ['partner', partnerName()]].map(([k, l]) => `<button data-tlwho="${k}" aria-pressed="${tlWho === k}">${esc(l)}</button>`).join('')}</div>
    ${groups.length ? `<div class="timeline">${groups.map((g) => `<h2 class="month">${parseDay(g.k + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}${g.k > t.slice(0, 7) ? ' <small>geplant</small>' : ''}</h2>
      ${g.items.map((e) => `<div class="tl-row"><span class="tl-dot" style="background:${TYPES[e.type].color}"></span>${entryCard(e)}</div>`).join('')}`).join('')}</div>`
      : `<p class="muted">${E.length ? 'Keine passenden Einträge.' : 'Noch keine Einträge.'}</p>`}`;
}

function viewEntry(id) {
  const e = E.find((x) => x.id === id);
  if (!e) return viewNotFound();
  if (sealed(e)) {
    return `<a class="back" href="javascript:history.back()">‹ Zurück</a>
      <section class="card sealed-big"><div class="env">💌</div><h1>Ein Brief von ${esc(authorName(e))}</h1>
      <p>Er öffnet sich am <b>${fmtDay(e.unlock)}</b>.</p><p class="muted">Noch ${daysBetween(today(), e.unlock)} Tage Geduld …</p></section>`;
  }
  const imgs = e.images || [];
  return `<a class="back" href="javascript:history.back()">‹ Zurück</a>
    <article class="entry" style="--tc:${TYPES[e.type].color}">
      <div class="ec-head">${typeBadge(e)}<span class="who">${esc(authorName(e))}${e.mood ? ' · ' + e.mood : ''}</span></div>
      <h1>${esc(e.title || TYPES[e.type].label)}</h1>
      <p class="meta">${dateRange(e)}</p>
      ${e.place && (e.place.name || e.place.lat != null) ? `<p class="meta">📍 ${esc(e.place.name || 'Ort wird ermittelt, sobald du online bist')}${e.place.lat != null ? ` · <a href="#/karte/${e.id}">Auf der Karte</a>` : ''}</p>` : ''}
      ${e.type === 'brief' ? `<p class="meta">💌 An ${esc(isMine(e) ? partnerName() : meName())}${e.unlock ? ` · Zeitkapsel bis ${fmtDay(e.unlock)}` : ''}</p>` : ''}
      ${imgs.length ? `<div class="gal n${Math.min(imgs.length, 3)}">${imgs.map((iid, i) => `<button class="ph" data-lightbox="${e.id}" data-idx="${i}"><img data-img="${iid}" alt="Foto ${i + 1}"></button>`).join('')}</div>` : ''}
      ${e.text ? `<div class="text">${esc(e.text).replace(/\n/g, '<br>')}</div>` : ''}
    </article>
    <div class="btn-row" style="margin-top:14px">
      ${isMine(e) ? `<a class="btn btn-primary" href="#/bearbeiten/${e.id}">✏️ Bearbeiten</a>` : ''}
      ${e.type === 'treffen' ? '<button class="btn btn-soft" data-action="ics-entry" data-id="' + e.id + '">📅 Kalender</button>' : ''}
      ${isMine(e) ? `<button class="btn btn-danger" data-action="delete" data-id="${e.id}">Löschen</button>` : ''}
    </div>
    ${!isMine(e) ? `<p class="small muted center">Eintrag von ${esc(authorName(e))} – nur ${esc(authorName(e))} kann ihn bearbeiten.</p>` : ''}`;
}

/* ---------- Editor ---------- */
const draftImages = new Map();      // neue, noch nicht gespeicherte Bilder
let draft = null;
const editing = () => !!draft;
function newDraft(type = 'alltag', q = '') {
  return { id: uuid(), type, title: q ? '' : '', text: q ? `${q}\n\n` : '', date: today(), end: '', time: '', mood: '', place: null, images: [], unlock: '',
    authorId: S.me.id, authorName: S.me.name, created: Date.now(), updated: Date.now(), _new: true, _dateAuto: true, _placeAuto: true, _prompt: q };
}
function viewEditor() {
  const d = draft;
  return `<a class="back" href="javascript:history.back()">‹ Abbrechen</a>
    <h1>${d._new ? 'Neuer Eintrag' : 'Eintrag bearbeiten'}</h1>
    <div class="types">${Object.entries(TYPES).map(([k, v]) => `<button data-type="${k}" aria-pressed="${d.type === k}" style="--tc:${v.color}"><span>${v.icon}</span>${v.label}</button>`).join('')}</div>
    <p class="small muted">${TYPES[d.type].hint}</p>
    <section class="card form">
      <label>Titel<input id="fTitle" maxlength="100" value="${esc(d.title)}" placeholder="${d.type === 'treffen' ? 'z. B. Wochenende in Hamburg' : d.type === 'brief' ? 'z. B. Für dich, wenn du mich vermisst' : 'Worum geht’s?'}"></label>
      <div class="row2">
        <label>${d.type === 'treffen' ? 'Von' : 'Datum'}<input type="date" id="fDate" value="${d.date}"></label>
        ${d.type === 'treffen' ? `<label>Bis<input type="date" id="fEnd" value="${d.end || d.date}" min="${d.date}"></label>` : `<label>Uhrzeit <small class="muted">(optional)</small><input type="time" id="fTime" value="${d.time}"></label>`}
      </div>
      ${d.type === 'brief' ? `<label>Zeitkapsel: erst lesbar ab <small class="muted">(optional)</small><input type="date" id="fUnlock" value="${d.unlock}" min="${today()}"></label>` : ''}
      <div class="placebox">
        <label for="fPlace">Ort</label>
        <div class="place-in"><input id="fPlace" value="${esc(d.place?.name || '')}" placeholder="${d.place && d.place.lat != null && !d.place.name ? 'Ort wird ermittelt …' : 'Ort suchen oder aus Foto übernehmen'}" autocomplete="off">
          <button class="icon-btn" data-action="locate" title="Aktueller Standort" aria-label="Aktueller Standort">📍</button>
          ${d.place ? '<button class="icon-btn" data-action="clearplace" aria-label="Ort entfernen">✕</button>' : ''}</div>
        <div id="placeHits" class="hits" hidden></div>
        ${d.place && d.place.src ? `<p class="small muted src">${d.place.src === 'foto' ? '📷 Aus den Foto-Metadaten übernommen' : d.place.src === 'gps' ? '📡 Aktueller Standort' : ''}${d.place.lat != null ? ` · ${d.place.lat.toFixed(4)}, ${d.place.lon.toFixed(4)}` : ''}</p>` : ''}
      </div>
      <label>Text<textarea id="fText" rows="7" placeholder="${d.type === 'brief' ? 'Liebe/r …' : 'Was ist passiert, was hast du gefühlt?'}">${esc(d.text)}</textarea></label>
      <div class="moods" role="group" aria-label="Stimmung"><span class="small muted">Stimmung</span>${MOODS.map((m) => `<button data-mood="${m}" aria-pressed="${d.mood === m}">${m}</button>`).join('')}</div>
    </section>
    <section class="card">
      <div class="img-head"><h2>Bilder <small class="muted">${d.images.length}/${MAX_IMAGES}</small></h2>
        <label class="btn btn-soft btn-sm ${d.images.length >= MAX_IMAGES ? 'disabled' : ''}">📷 Hinzufügen<input type="file" id="fFiles" accept="image/*" multiple hidden ${d.images.length >= MAX_IMAGES ? 'disabled' : ''}></label></div>
      <p class="small muted">Datum und Ort werden automatisch aus den Fotos übernommen, solange du sie nicht selbst geändert hast.</p>
      <div id="imgBusy" class="small" hidden>Bilder werden verarbeitet …</div>
      <div class="ed-imgs">${d.images.map((id, i) => `<div class="ed-img"><img data-img="${id}" alt=""><div class="ed-ctl">
        ${i ? `<button data-imgleft="${i}" aria-label="Nach vorn">◀</button>` : '<span class="cover">Titelbild</span>'}
        <button data-imgdel="${i}" aria-label="Entfernen">✕</button></div>${imgInfo(id)}</div>`).join('')}</div>
    </section>
    <button class="btn btn-primary btn-block" data-action="save">💾 Speichern</button>`;
}
function imgInfo(id) {
  const r = draftImages.get(id) || imgMeta.get(id);
  if (!r) return '';
  return `<small class="exif">${r.taken ? '🕓 ' + new Date(r.taken).toLocaleDateString('de-DE') : ''}${r.lat != null ? ' 📍' : ''}</small>`;
}
const imgMeta = new Map();
function readForm() {
  const d = draft;
  if (!d) return;
  const v = (id) => ($(id) ? $(id).value : undefined);
  if (v('fTitle') !== undefined) d.title = v('fTitle').trim();
  if (v('fText') !== undefined) d.text = v('fText');
  if (v('fDate')) { if (v('fDate') !== d.date) d._dateAuto = false; d.date = v('fDate'); }
  if (v('fEnd') !== undefined) d.end = v('fEnd') && v('fEnd') >= d.date ? v('fEnd') : '';
  if (v('fTime') !== undefined) d.time = v('fTime');
  if (v('fUnlock') !== undefined) d.unlock = v('fUnlock');
  if (v('fPlace') !== undefined && d.place && v('fPlace').trim() !== (d.place.name || '') && v('fPlace').trim()) { d.place.name = v('fPlace').trim(); }
  if (v('fPlace') !== undefined && !d.place && v('fPlace').trim()) d.place = { name: v('fPlace').trim(), lat: null, lon: null, src: 'hand' };
}
async function addFiles(files) {
  const d = draft;
  const room = MAX_IMAGES - d.images.length;
  const list = [...files].slice(0, room);
  if (files.length > room) toast(`Höchstens ${MAX_IMAGES} Bilder pro Eintrag – ${files.length - room} wurden nicht übernommen.`, 4000);
  $('imgBusy').hidden = false;
  const recs = [];
  for (const f of list) {
    try { const r = await processFile(f); draftImages.set(r.id, r); d.images.push(r.id); recs.push(r); }
    catch { toast(`„${f.name}“ konnte nicht gelesen werden (Format nicht unterstützt?).`, 4000); }
  }
  // Datum aus den Fotos
  const dates = [...d.images.map((id) => (draftImages.get(id) || imgMeta.get(id) || {}).taken).filter(Boolean)].sort();
  if (d._dateAuto && dates.length) {
    d.date = dates[0].slice(0, 10);
    if (d.type !== 'treffen') d.time = dates[0].slice(11, 16);
    if (d.type === 'treffen') d.end = dates[dates.length - 1].slice(0, 10) > d.date ? dates[dates.length - 1].slice(0, 10) : '';
  }
  // Ort aus dem ersten Foto mit GPS
  const gps = recs.find((r) => r.lat != null);
  if (gps && (!d.place || d._placeAuto)) {
    d.place = { name: '', lat: gps.lat, lon: gps.lon, src: 'foto' };
    d._placeAuto = true;
    rerender();
    const n = await reverseGeocode(gps.lat, gps.lon);
    if (draft === d && d.place && d.place.lat === gps.lat) { d.place.name = n; if ($('fPlace')) { $('fPlace').value = n; } if (!n) $('fPlace').placeholder = 'Ortsname folgt, sobald du online bist'; }
    return;
  }
  if (recs.length && !gps && !d.place) toast('Die Fotos enthalten keine Ortsangabe – such den Ort einfach oben.', 3500);
  rerender();
}
async function saveDraft() {
  readForm();
  const d = draft;
  if (!d.title && !d.text.trim() && !d.images.length) { toast('Schreib etwas oder füge ein Bild hinzu.'); return; }
  if (d._prompt && !d.title) d.title = d._prompt;
  for (const id of d.images) { const r = draftImages.get(id); if (r) await DB.put('images', r); }
  const old = E.find((x) => x.id === d.id);
  if (old) for (const id of old.images || []) if (!d.images.includes(id)) await DB.del('images', id);
  const rec = { ...d, updated: Date.now(), authorName: S.me.name };
  for (const k of Object.keys(rec)) if (k.startsWith('_')) delete rec[k];
  await DB.put('entries', rec);
  E = E.filter((x) => x.id !== rec.id).concat(rec).sort(byDate);
  draftImages.clear(); draft = null;
  toast('Gespeichert 💜');
  location.hash = `#/eintrag/${rec.id}`;
}

/* ---------- Karte ---------- */
let map = null;
function viewMap() {
  return `<div class="map-wrap"><div id="map"></div>
    <div class="legend">${Object.values(TYPES).map((t) => `<span><i style="background:${t.color}"></i>${t.label}</span>`).join('')}<span><i class="home"></i>Zuhause</span></div></div>`;
}
function initMap(focusId) {
  if (map) { map.remove(); map = null; }
  if (!window.L) { $('map').innerHTML = '<p class="muted" style="padding:20px">Die Karte konnte nicht geladen werden.</p>'; return; }
  map = L.map('map', { zoomControl: true }).setView([51.16, 10.45], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende' }).addTo(map);
  const pts = [];
  const cssVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const col = Object.fromEntries(Object.keys(TYPES).map((k) => [k, cssVar(`--t-${k}`)]));
  for (const [who, h] of [['me', S.homes.me], ['partner', S.homes.partner]]) {
    if (!h) continue;
    L.marker([h.lat, h.lon], { icon: L.divIcon({ className: 'home-pin', html: '🏠', iconSize: [30, 30] }) })
      .bindPopup(`<b>Zuhause ${esc(who === 'me' ? meName() : partnerName())}</b><br>${esc(h.name)}`).addTo(map);
    pts.push([h.lat, h.lon]);
  }
  if (S.homes.me && S.homes.partner) L.polyline([[S.homes.me.lat, S.homes.me.lon], [S.homes.partner.lat, S.homes.partner.lon]], { color: '#999', weight: 2, dashArray: '2 8' }).addTo(map);
  const withPlace = E.filter((e) => e.place && e.place.lat != null && !sealed(e));
  const route = withPlace.filter((e) => e.type === 'treffen').sort((a, b) => a.date.localeCompare(b.date));
  if (route.length > 1) L.polyline(route.map((e) => [e.place.lat, e.place.lon]), { color: col.treffen, weight: 3, opacity: 0.7, dashArray: '6 6' }).addTo(map);
  let focus = null;
  for (const e of withPlace) {
    const m = L.circleMarker([e.place.lat, e.place.lon], { radius: e.type === 'treffen' ? 10 : 7, color: '#fff', weight: 2, fillColor: col[e.type], fillOpacity: 0.95 }).addTo(map);
    m.bindPopup(() => {
      const div = document.createElement('div');
      div.className = 'pop';
      div.innerHTML = `${e.images?.length ? `<img data-img="${e.images[0]}" alt="">` : ''}<b>${TYPES[e.type].icon} ${esc(e.title || TYPES[e.type].label)}</b><br><small>${dateRange(e)}<br>${esc(e.place.name || '')}</small><br><a href="#/eintrag/${e.id}">Eintrag öffnen</a>`;
      hydrate(div);
      return div;
    });
    pts.push([e.place.lat, e.place.lon]);
    if (e.id === focusId) focus = m;
  }
  if (focus) { map.setView(focus.getLatLng(), 13); focus.openPopup(); }
  else if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 12 });
  else if (pts.length) map.setView(pts[0], 11);
  setTimeout(() => map && map.invalidateSize(), 50);
}

/* ---------- Galerie ---------- */
function galleryItems() {
  const out = [];
  for (const e of E) if (!sealed(e)) (e.images || []).forEach((id, i) => out.push({ id, e, i }));
  return out;
}
function viewGallery() {
  const items = galleryItems();
  return `<h1>Galerie <span class="muted small">(${items.length} Bilder)</span></h1>
    ${items.length ? `<div class="gallery">${items.map((it, k) => `<button class="ph" data-galidx="${k}" title="${esc(it.e.title || '')}"><img data-img="${it.id}" alt="" loading="lazy"><span class="gdot" style="background:${TYPES[it.e.type].color}"></span></button>`).join('')}</div>`
      : '<p class="muted">Noch keine Bilder. Füge in einem Eintrag Fotos hinzu.</p>'}`;
}

/* ---------- Lightbox ---------- */
let lb = null;
async function openLightbox(list, idx) {
  lb = { list, idx };
  $('lightbox').hidden = false;
  document.body.style.overflow = 'hidden';
  await showLb();
}
async function showLb() {
  const it = lb.list[lb.idx];
  $('lbImg').src = await imgURL(it.id, false);
  $('lbCap').innerHTML = `${it.e ? `${TYPES[it.e.type].icon} <a href="#/eintrag/${it.e.id}" data-lbclose>${esc(it.e.title || TYPES[it.e.type].label)}</a> · ${fmtDay(it.e.date, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''} <span class="muted">${lb.idx + 1}/${lb.list.length}</span>`;
  $('lbPrev').disabled = lb.idx === 0;
  $('lbNext').disabled = lb.idx === lb.list.length - 1;
}
function closeLightbox() { $('lightbox').hidden = true; document.body.style.overflow = ''; lb = null; }
$('lbClose').addEventListener('click', closeLightbox);
$('lbPrev').addEventListener('click', () => { if (lb && lb.idx > 0) { lb.idx--; showLb(); } });
$('lbNext').addEventListener('click', () => { if (lb && lb.idx < lb.list.length - 1) { lb.idx++; showLb(); } });
$('lightbox').addEventListener('click', (ev) => { if (ev.target.id === 'lightbox' || ev.target.closest('[data-lbclose]')) closeLightbox(); });
document.addEventListener('keydown', (ev) => {
  if (!lb) return;
  if (ev.key === 'Escape') closeLightbox();
  if (ev.key === 'ArrowLeft') $('lbPrev').click();
  if (ev.key === 'ArrowRight') $('lbNext').click();
});
let touchX = null;
$('lightbox').addEventListener('touchstart', (ev) => { touchX = ev.touches[0].clientX; }, { passive: true });
$('lightbox').addEventListener('touchend', (ev) => { if (touchX == null) return; const dx = ev.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 50) (dx < 0 ? $('lbNext') : $('lbPrev')).click(); touchX = null; });

/* ---------- Kalender ---------- */
let calM = null;
function viewCalendar() {
  if (!calM) calM = today().slice(0, 7);
  const first = parseDay(calM + '-01');
  const startOff = (first.getDay() + 6) % 7;
  const dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const tog = togetherDays('9999-12-31');
  const t = today();
  const cells = [];
  for (let i = 0; i < startOff; i++) cells.push('<i class="blank"></i>');
  for (let d = 1; d <= dim; d++) {
    const k = `${calM}-${pad(d)}`;
    const es = E.filter((e) => e.date === k || (e.type === 'treffen' && e.date <= k && (e.end || e.date) >= k));
    const dots = [...new Set(es.map((e) => e.type))].map((ty) => `<b style="background:${TYPES[ty].color}"></b>`).join('');
    cells.push(`<button class="${tog.has(k) ? 'tog' : ''}${k === t ? ' today' : ''}${k === calSel ? ' sel' : ''}${k > t && tog.has(k) ? ' plan' : ''}" data-calday="${k}"><span>${d}</span><em>${dots}</em></button>`);
  }
  const selList = calSel ? E.filter((e) => e.date === calSel || (e.type === 'treffen' && e.date <= calSel && (e.end || e.date) >= calSel)) : [];
  const monthTog = [...tog].filter((k) => k.startsWith(calM) && k <= t).length;
  return `<a class="back" href="#/mehr">‹ Mehr</a>
    <div class="cal-head"><button class="icon-btn" data-calnav="-1" aria-label="Vorheriger Monat">‹</button>
      <h1>${first.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h1>
      <button class="icon-btn" data-calnav="1" aria-label="Nächster Monat">›</button></div>
    <div class="calendar"><div class="wd">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<span>${w}</span>`).join('')}</div><div class="days">${cells.join('')}</div></div>
    <p class="small muted"><span class="lg tog"></span> zusammen <span class="lg plan"></span> geplant · Punkte = Einträge · ${monthTog} Tage zusammen in diesem Monat</p>
    ${calSel ? `<h2 class="sec">${fmtDay(calSel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${selList.length ? selList.map(entryCard).join('') : '<p class="muted small">Keine Einträge an diesem Tag.</p>'}
      <a class="btn btn-soft btn-block" href="#/neu/alltag?d=${calSel}">＋ Eintrag für diesen Tag</a>` : ''}`;
}
let calSel = null;

/* ---------- Statistik ---------- */
function viewStats() {
  const s = stats();
  const raw = s.tog / s.total * 100, pct = Math.round(raw), pctTxt = raw > 0 && raw < 10 ? raw.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : String(pct);
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>Statistik</h1>
    <section class="card"><p class="eyebrow">Seit ${fmtDay(s.first)}</p>
      <div class="ring" style="--p:${raw}"><div><b>${pctTxt} %</b><small>zusammen</small></div></div>
      <div class="kpis">
        <div><b>${s.tog}</b><span>Tage zusammen</span></div>
        <div><b>${s.apart}</b><span>Tage getrennt</span></div>
        <div><b>${s.meetings}</b><span>Treffen${s.planned ? ` (+${s.planned} geplant)` : ''}</span></div>
        <div><b>${s.longest}</b><span>Tage längste Trennung</span></div>
        <div><b>${s.avgGap || '–'}</b><span>Tage Ø zwischen Treffen</span></div>
        <div><b>${s.places}</b><span>Orte</span></div>
      </div></section>
    <section class="card"><h2>Kilometer</h2><div class="kpis">
      <div><b>${s.homeKm != null ? fmtKm(s.homeKm) : '–'}</b><span>zwischen euren Wohnorten</span></div>
      <div><b>${s.visitKm != null ? fmtKm(s.visitKm) : '–'}</b><span>für ${s.meetings} Treffen (hin & zurück, geschätzt)</span></div>
      <div><b>${s.routeKm ? fmtKm(s.routeKm) : '–'}</b><span>entlang eurer Treffpunkte</span></div></div>
      ${s.homeKm == null ? '<p class="small muted">Trag in den Einstellungen eure Wohnorte ein, um die Entfernung zu sehen.</p>' : ''}</section>
    <section class="card"><h2>Tagebuch</h2><div class="kpis">
      <div><b>${s.entries}</b><span>Einträge</span></div><div><b>${s.photos}</b><span>Bilder</span></div>
      <div><b>${s.mine}</b><span>von ${esc(meName())}</span></div><div><b>${s.entries - s.mine}</b><span>von ${esc(partnerName())}</span></div></div>
      <div class="bars">${Object.entries(TYPES).map(([k, v]) => `<div class="b"><span>${v.icon} ${v.label}</span><i style="width:${s.entries ? s.byType[k] / s.entries * 100 : 0}%;background:${v.color}"></i><b>${s.byType[k]}</b></div>`).join('')}</div></section>`;
}

/* ---------- Mehr & Einstellungen ---------- */
function viewMore() {
  return `<h1>Mehr</h1>
    <section class="card wlist">
      <a href="#/kalender"><span>📅 <b>Kalender</b><small>Tage zusammen und Einträge im Monat</small></span><span>›</span></a>
      <a href="#/statistik"><span>📊 <b>Statistik</b><small>Tage, Treffen, Kilometer</small></span><span>›</span></a>
      <a href="#/austausch"><span>🔄 <b>Austausch & Sicherung</b><small>Einträge mit ${esc(partnerName())} teilen</small></span><span>›</span></a>
      <a href="#/einstellungen"><span>⚙️ <b>Einstellungen</b><small>Namen, Wohnorte, Wiedersehen, Schutz</small></span><span>›</span></a>
      <a href="#/info"><span>ℹ️ <b>Info & Datenschutz</b><small>So funktioniert die App</small></span><span>›</span></a>
    </section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}
function homeField(who) {
  const h = S.homes[who];
  return `<div class="placebox" data-home="${who}"><label>Wohnort ${who === 'me' ? esc(meName()) : esc(partnerName())}</label>
    <div class="place-in"><input class="homeIn" data-homein="${who}" value="${esc(h?.name || '')}" placeholder="Stadt suchen …" autocomplete="off">
    ${h ? `<button class="icon-btn" data-homeclear="${who}" aria-label="Entfernen">✕</button>` : ''}</div>
    <div class="hits" data-homehits="${who}" hidden></div>
    <label class="small">Zeitzone<select data-tz="${who}">${tzOptions(h?.tz || myTz)}</select></label></div>`;
}
function tzOptions(sel) {
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['Europe/Berlin', 'Europe/London', 'Europe/Vienna', 'Europe/Zurich', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney']; }
  if (!zones.includes(sel)) zones.unshift(sel);
  return zones.map((z) => `<option ${z === sel ? 'selected' : ''}>${z}</option>`).join('');
}
function viewSettings() {
  const L = DB.lockInfo();
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>Einstellungen</h1>
    <section class="card form"><h2>Wir zwei</h2>
      <div class="row2"><label>Dein Name<input id="sMe" value="${esc(S.me.name)}" maxlength="30"></label>
      <label>Name deines Schatzes<input id="sPartner" value="${esc(S.partner.name)}" maxlength="30"></label></div>
      ${homeField('me')}${homeField('partner')}
      <label>Zusammen seit <small class="muted">(für Jahrestage)</small><input type="date" id="sSince" value="${S.since}"></label>
    </section>
    <section class="card form"><h2>Nächstes Wiedersehen</h2>
      <p class="small muted">Geplante Treffen aus der Timeline (Datum in der Zukunft) werden automatisch erkannt. Hier kannst du alternativ ein Datum eintragen.</p>
      <div class="row2"><label>Datum<input type="date" id="sNextDate" value="${S.next.date}"></label><label>Uhrzeit<input type="time" id="sNextTime" value="${S.next.time}"></label></div>
      <label>Ort<input id="sNextPlace" value="${esc(S.next.place)}" maxlength="60" placeholder="z. B. Hauptbahnhof Köln"></label>
    </section>
    <section class="card form"><h2>Wetter</h2>
      <label class="chk"><input type="checkbox" id="sWeather" ${S.weather !== false ? 'checked' : ''}> Aktuelles Wetter an beiden Wohnorten neben den Uhren zeigen</label>
      <p class="small muted">Dafür werden nur die auf etwa 1 km gerundeten Koordinaten der Wohnorte an Open-Meteo geschickt, keine Namen.</p>
    </section>
    <section class="card form"><h2>Fragen & Impulse</h2>
      <label>Impuls zeigen, wenn ich so lange nichts geschrieben habe<select id="sImpulse">${[[0, 'Nie'], [1, '1 Tag'], [2, '2 Tage'], [3, '3 Tage'], [5, '5 Tage'], [7, '1 Woche'], [14, '2 Wochen']].map(([v, l]) => `<option value="${v}" ${S.impulseDays === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </section>
    <section class="card form"><h2>Schutz</h2>
      <div class="radios">
        <label><input type="radio" name="lock" value="none" ${L.mode === 'none' ? 'checked' : ''}> Kein Schutz</label>
        <label><input type="radio" name="lock" value="pin" ${L.mode === 'pin' ? 'checked' : ''}> PIN-Sperre <small class="muted">– schützt vor neugierigen Blicken</small></label>
        <label><input type="radio" name="lock" value="crypt" ${L.mode === 'crypt' ? 'checked' : ''}> PIN + verschlüsselte Speicherung <small class="muted">– alle Einträge und Bilder werden verschlüsselt</small></label>
      </div>
      <p class="small note">Bei der Verschlüsselung gilt: <b>Ohne Passwort sind die Daten nicht wiederherstellbar.</b> Leg regelmäßig eine Sicherung an.</p>
      <label>Automatisch sperren nach<select id="sAutoLock">${[[1, '1 Minute'], [3, '3 Minuten'], [10, '10 Minuten'], [30, '30 Minuten']].map(([v, l]) => `<option value="${v}" ${S.autoLock === v ? 'selected' : ''}>${l} im Hintergrund</option>`).join('')}</select></label>
      ${L.mode !== 'none' ? '<button class="btn btn-soft btn-sm" data-action="changecode">PIN/Passwort ändern</button>' : ''}
    </section>
    <section class="card"><h2>Kalender</h2>
      <p class="small muted">Wiedersehen, Jahrestag und alle Treffen als Kalenderdatei – dein Kalender erinnert dich dann.</p>
      <button class="btn btn-soft btn-block" data-action="ics-all">📅 Kalenderdatei herunterladen</button></section>
    <section class="card"><h2>Alles löschen</h2><p class="small muted">Löscht alle Einträge, Bilder und Einstellungen auf diesem Gerät.</p>
      <button class="btn btn-danger btn-block" data-action="wipe">Alle Daten löschen</button></section>`;
}
function viewExchange() {
  const mine = E.filter(isMine);
  const fresh = mine.filter((e) => e.updated > S.lastExport).length + S.deleted.filter((d) => d.t > S.lastExport).length;
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>Austausch & Sicherung</h1>
    <section class="card"><h2>So teilt ihr euer Tagebuch</h2><ol class="small">
      <li>Du schreibst Einträge auf deinem Handy, ${esc(partnerName())} auf ihrem/seinem.</li>
      <li>Tipp auf <b>„Neue Einträge senden“</b> und schick die Datei per Messenger oder Mail.</li>
      <li>${esc(partnerName())} öffnet „Fernweh & Nähe“ und tippt auf <b>„Datei empfangen“</b>. Eure Einträge erscheinen in einer gemeinsamen Timeline.</li>
    </ol></section>
    <section class="card form"><h2>Austausch-Passwort <small class="muted">(empfohlen)</small></h2>
      <p class="small muted">Vereinbart ein gemeinsames Passwort. Damit werden die Dateien verschlüsselt, bevor sie durch Messenger oder Mail gehen.</p>
      <input id="xPass" type="password" value="${esc(S.exchangePass)}" placeholder="Gemeinsames Passwort" autocomplete="new-password">
      <label class="small"><input type="checkbox" id="xShow"> Passwort anzeigen</label></section>
    <section class="card"><h2>Senden</h2>
      <button class="btn btn-primary btn-block" data-action="export-new" ${fresh ? '' : 'disabled'}>📤 Neue Einträge senden (${fresh})</button>
      <button class="btn btn-soft btn-block" data-action="export-mine" style="margin-top:8px" ${mine.length ? '' : 'disabled'}>Alle meine Einträge senden (${mine.length})</button>
      <p class="small muted">${S.lastExport ? `Zuletzt gesendet am ${new Date(S.lastExport).toLocaleString('de-DE')}.` : 'Noch nichts gesendet.'}</p></section>
    <section class="card"><h2>Empfangen</h2>
      <label class="btn btn-primary btn-block">📥 Datei empfangen<input type="file" id="xFile" accept=".json,application/json,text/plain,*/*" hidden></label>
      <p class="small muted">Auch Sicherungsdateien kannst du hier wiederherstellen. Doppelte Einträge werden erkannt.</p></section>
    <section class="card"><h2>Sicherung</h2>
      <p class="small muted">Komplette Sicherung aller Einträge (auch die deines Schatzes), Bilder und Einstellungen.</p>
      <button class="btn btn-soft btn-block" data-action="export-backup">💾 Sicherung erstellen</button>
      <p class="small muted" id="storeInfo"></p></section>`;
}
function viewInfo() {
  return `<a class="back" href="#/mehr">‹ Mehr</a><h1>Info & Datenschutz</h1>
    <section class="card"><h2>So funktioniert’s</h2><ul class="small">
      <li><b>Einträge:</b> Treffen (mit Von–Bis), Alltag, Meilensteine und Briefe – ein Brief kann als Zeitkapsel erst ab einem bestimmten Tag lesbar sein.</li>
      <li><b>Fotos:</b> bis zu ${MAX_IMAGES} pro Eintrag, verkleinert auf ${IMG_MAX} Pixel. Aufnahmedatum und GPS-Ort werden automatisch übernommen.</li>
      <li><b>iPhone:</b> Damit der Ort erhalten bleibt, wähle beim Hinzufügen unter „Optionen“ den Punkt „Standort“ an. Fotos ohne Ortsdaten bekommen keinen automatischen Ort.</li>
      <li><b>Timeline, Karte, Galerie, Kalender, Statistik</b> zeigen eure gemeinsame Geschichte.</li>
      <li><b>Impulse</b> erscheinen nur, wenn du eine eingestellte Zeit lang nichts geschrieben hast.</li>
    </ul></section>
    <section class="card"><h2>Datenschutz</h2><ul class="small">
      <li>Alle Einträge und Bilder bleiben auf deinem Gerät. Es gibt kein Konto und keinen Server.</li>
      <li>Für Ortsnamen und die Ortssuche schickt die App nur die Koordinaten bzw. den Suchbegriff an OpenStreetMap (Nominatim). Für die Karte werden Kartenkacheln von OpenStreetMap geladen.</li>
      <li>Für das Wetter schickt die App die auf etwa 1 km gerundeten Koordinaten eurer Wohnorte an Open-Meteo (abschaltbar in den Einstellungen).</li>
      <li>Geteilt wird nur, was du selbst als Datei exportierst – am besten mit Austausch-Passwort.</li>
      <li>Wenn du den Browserspeicher löschst oder die App entfernst, sind die Daten weg. Leg deshalb Sicherungen an.</li>
    </ul></section>
    <p class="center"><a href="../../">← Zurück zum App-Store</a></p>`;
}
const viewNotFound = () => `<h1>Nicht gefunden</h1><p><a href="#/">Zur Startseite</a></p>`;

/* ---------------- Router ---------------- */
function parseHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg] = path.split('/');
  return { page: page || '', arg, q: new URLSearchParams(qs || '') };
}
function route() {
  clearInterval(ticker);
  if (map && parseHash().page !== 'karte') { map.remove(); map = null; }
  const { page, arg, q } = parseHash();
  if (page !== 'neu' && page !== 'bearbeiten' && draft) { draft = null; draftImages.clear(); }
  const tab = { '': '', timeline: 'timeline', eintrag: 'timeline', neu: 'timeline', bearbeiten: 'timeline', karte: 'karte', galerie: 'galerie' }[page] ?? 'mehr';
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  document.body.classList.toggle('mapmode', page === 'karte');
  if (!page) { view.innerHTML = viewToday(); startTicker(); fillWeather(); }
  else if (page === 'timeline') view.innerHTML = viewTimeline();
  else if (page === 'eintrag') view.innerHTML = viewEntry(arg);
  else if (page === 'neu' || page === 'bearbeiten') {
    if (!draft) {
      if (page === 'neu') { draft = newDraft(TYPES[arg] ? arg : 'alltag', q.get('q') || ''); if (q.get('d')) { draft.date = q.get('d'); draft._dateAuto = false; } }
      else { const e = E.find((x) => x.id === arg); if (!e || !isMine(e)) { view.innerHTML = viewNotFound(); return; } draft = { ...JSON.parse(JSON.stringify(e)), _dateAuto: false, _placeAuto: false }; }
    }
    view.innerHTML = viewEditor();
  }
  else if (page === 'karte') { view.innerHTML = viewMap(); initMap(arg); }
  else if (page === 'galerie') view.innerHTML = viewGallery();
  else if (page === 'mehr') view.innerHTML = viewMore();
  else if (page === 'kalender') view.innerHTML = viewCalendar();
  else if (page === 'statistik') view.innerHTML = viewStats();
  else if (page === 'einstellungen') view.innerHTML = viewSettings();
  else if (page === 'austausch') { view.innerHTML = viewExchange(); storageInfo(); }
  else if (page === 'info') view.innerHTML = viewInfo();
  else view.innerHTML = viewNotFound();
  hydrate();
}
window.addEventListener('hashchange', () => { if (!unlocked) return; route(); window.scrollTo(0, 0); });
function rerender() { const y = window.scrollY; route(); window.scrollTo(0, y); }

/* ---------------- Interaktion ---------------- */
view.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const d = draft;
  if (t.dataset.tltype) { tlType = t.dataset.tltype; rerender(); }
  else if (t.dataset.tlwho) { tlWho = t.dataset.tlwho; rerender(); }
  else if (t.dataset.type && d) { readForm(); d.type = t.dataset.type; if (d.type !== 'treffen') d.end = ''; rerender(); }
  else if (t.dataset.mood !== undefined && d) { readForm(); d.mood = d.mood === t.dataset.mood ? '' : t.dataset.mood; rerender(); }
  else if (t.dataset.imgdel !== undefined && d) { readForm(); d.images.splice(+t.dataset.imgdel, 1); rerender(); }
  else if (t.dataset.imgleft !== undefined && d) { readForm(); const i = +t.dataset.imgleft; [d.images[i - 1], d.images[i]] = [d.images[i], d.images[i - 1]]; rerender(); }
  else if (t.dataset.hit !== undefined) pickHit(t);
  else if (t.dataset.lightbox) { const e = E.find((x) => x.id === t.dataset.lightbox); openLightbox(e.images.map((id) => ({ id, e })), +t.dataset.idx); }
  else if (t.dataset.galidx) openLightbox(galleryItems(), +t.dataset.galidx);
  else if (t.dataset.calnav) { const [y, m] = calM.split('-').map(Number); const nd = new Date(y, m - 1 + +t.dataset.calnav, 1); calM = `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}`; calSel = null; rerender(); }
  else if (t.dataset.calday) { calSel = calSel === t.dataset.calday ? null : t.dataset.calday; rerender(); }
  else if (t.dataset.homeclear) { S.homes[t.dataset.homeclear] = null; await saveSettings(); rerender(); }
  else {
    const a = t.dataset.action;
    if (a === 'save') saveDraft();
    else if (a === 'skipsetup') { S.setup = true; await saveSettings(); rerender(); }
    else if (a === 'clearplace' && d) { readForm(); d.place = null; d._placeAuto = false; rerender(); }
    else if (a === 'locate' && d) locate();
    else if (a === 'delete') delEntry(t.dataset.id);
    else if (a === 'ics-next') icsDownload('next');
    else if (a === 'ics-entry') icsDownload('entry', t.dataset.id);
    else if (a === 'ics-all') icsDownload('all');
    else if (a === 'export-new') exportFile('new');
    else if (a === 'export-mine') exportFile('mine');
    else if (a === 'export-backup') exportFile('backup');
    else if (a === 'changecode') setLock(DB.lockInfo().mode);
    else if (a === 'wipe') wipe();
  }
});
view.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.id === 'fFiles') { readForm(); await addFiles(el.files); return; }
  if (el.id === 'xFile') { if (el.files[0]) importFile(el.files[0]); el.value = ''; return; }
  if (el.id === 'xShow') { $('xPass').type = el.checked ? 'text' : 'password'; return; }
  if (el.id === 'xPass') { S.exchangePass = el.value; await saveSettings(); return; }
  if (el.id === 'fDate' && draft) { readForm(); rerender(); return; }
  if (el.name === 'lock') { setLock(el.value); return; }
  if (el.id === 'sWeather') { S.weather = el.checked; await saveSettings(); toast(el.checked ? 'Wetter wird angezeigt' : 'Wetter ausgeschaltet'); return; }
  const map2 = { sMe: () => { S.me.name = el.value.trim(); }, sPartner: () => { S.partner.name = el.value.trim(); }, sSince: () => { S.since = el.value; },
    sNextDate: () => { S.next.date = el.value; }, sNextTime: () => { S.next.time = el.value; }, sNextPlace: () => { S.next.place = el.value.trim(); },
    sImpulse: () => { S.impulseDays = +el.value; }, sAutoLock: () => { S.autoLock = +el.value; } };
  if (map2[el.id]) { map2[el.id](); S.setup = true; await saveSettings(); if (el.id === 'sMe' || el.id === 'sPartner') rerender(); return; }
  if (el.dataset.tz) { const w = el.dataset.tz; if (S.homes[w]) { S.homes[w].tz = el.value; await saveSettings(); } else toast('Wähl zuerst den Wohnort.'); }
});
/* Ortssuche (Eintrag und Wohnorte) */
let searchTimer = null;
view.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.id === 'tlText') { tlText = el.value; const p = el.selectionStart; rerender(); const i = $('tlText'); i.focus(); i.setSelectionRange(p, p); return; }
  const isPlace = el.id === 'fPlace', home = el.dataset.homein;
  if (!isPlace && !home) return;
  const box = isPlace ? $('placeHits') : view.querySelector(`[data-homehits="${home}"]`);
  clearTimeout(searchTimer);
  const q = el.value.trim();
  if (q.length < 3) { box.hidden = true; return; }
  searchTimer = setTimeout(async () => {
    box.hidden = false; box.innerHTML = '<p class="small muted">Suche …</p>';
    const hits = await searchPlaces(q);
    if (!hits) { box.innerHTML = '<p class="small muted">Offline – der Ort wird so übernommen, wie du ihn schreibst.</p>'; return; }
    box.innerHTML = hits.length ? hits.map((h, i) => `<button data-hit="${i}" data-target="${isPlace ? 'entry' : home}">${esc(h.name)}</button>`).join('') : '<p class="small muted">Nichts gefunden.</p>';
    box._hits = hits;
  }, 500);
});
async function pickHit(btn) {
  const box = btn.parentElement, h = box._hits[+btn.dataset.hit], target = btn.dataset.target;
  if (target === 'entry' && draft) { readForm(); draft.place = { ...h, src: 'suche' }; draft._placeAuto = false; rerender(); }
  else { S.homes[target] = { ...h, tz: (S.homes[target] && S.homes[target].tz) || (target === 'me' ? myTz : myTz) }; S.setup = true; await saveSettings(); rerender(); toast('Wohnort gespeichert. Prüfe die Zeitzone darunter.'); }
}
function locate() {
  if (!navigator.geolocation) { toast('Standort wird von diesem Gerät nicht unterstützt.'); return; }
  toast('Standort wird ermittelt …');
  navigator.geolocation.getCurrentPosition(async (p) => {
    if (!draft) return;
    readForm();
    const lat = +p.coords.latitude.toFixed(6), lon = +p.coords.longitude.toFixed(6);
    draft.place = { name: '', lat, lon, src: 'gps' }; draft._placeAuto = false; rerender();
    const n = await reverseGeocode(lat, lon);
    if (draft && draft.place && draft.place.lat === lat) { draft.place.name = n; rerender(); }
  }, () => toast('Standort nicht verfügbar. Bitte erlaube den Zugriff oder such den Ort.'), { enableHighAccuracy: true, timeout: 15000 });
}
async function delEntry(id) {
  const e = E.find((x) => x.id === id);
  if (!e || !confirm(`„${e.title || TYPES[e.type].label}“ wirklich löschen?`)) return;
  for (const iid of e.images || []) await DB.del('images', iid);
  await DB.del('entries', id);
  E = E.filter((x) => x.id !== id);
  S.deleted.push({ id, t: Date.now() }); S.deleted = S.deleted.slice(-500);
  await saveSettings();
  toast('Gelöscht');
  location.hash = '#/timeline';
}

/* ---------------- Kalender (.ics) ---------------- */
function icsDownload(kind, id) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const ev = [];
  const allDay = (uid, from, to, sum, loc, rrule) => ev.push(['BEGIN:VEVENT', `UID:${uid}@fernweh`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${from.replace(/-/g, '')}`,
    `DTEND;VALUE=DATE:${addDays(to, 1).replace(/-/g, '')}`, `SUMMARY:${escI(sum)}`, loc ? `LOCATION:${escI(loc)}` : '', rrule || '',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escI(sum)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'].filter(Boolean).join('\r\n'));
  const nx = nextMeeting();
  if ((kind === 'next' || kind === 'all') && nx) {
    if (nx.time) {
      const [h, m] = nx.time.split(':');
      ev.push(['BEGIN:VEVENT', `UID:wiedersehen-${nx.from}@fernweh`, `DTSTAMP:${stamp}`, `DTSTART:${nx.from.replace(/-/g, '')}T${h}${m}00`, `DURATION:PT1H`,
        `SUMMARY:${escI(`💞 Wiedersehen mit ${partnerName()}`)}`, nx.place ? `LOCATION:${escI(nx.place)}` : '', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Wiedersehen', 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT'].filter(Boolean).join('\r\n'));
    } else allDay(`wiedersehen-${nx.from}`, nx.from, nx.e?.end || nx.from, `💞 Wiedersehen mit ${partnerName()}`, nx.place);
  }
  if (kind === 'entry') { const e = E.find((x) => x.id === id); allDay(e.id, e.date, e.end || e.date, `💞 ${e.title || 'Treffen'}`, e.place?.name); }
  if (kind === 'all') {
    for (const m of meetings()) if (!nx || !nx.e || nx.e.id !== m.e.id) allDay(m.e.id, m.from, m.to, `💞 ${m.e.title || 'Treffen'}`, m.e.place?.name);
    if (S.since) allDay('jahrestag', S.since, S.since, `💜 Jahrestag mit ${partnerName()}`, '', 'RRULE:FREQ=YEARLY');
  }
  if (!ev.length) { toast('Es gibt noch keine Termine.'); return; }
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fernweh & Naehe//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  saveBlob(new Blob([txt], { type: 'text/calendar;charset=utf-8' }), kind === 'all' ? 'fernweh-termine.ics' : 'fernweh-wiedersehen.ics');
}
function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------------- Austausch ---------------- */
async function exportFile(kind) {
  const pass = ($('xPass') && $('xPass').value) || S.exchangePass;
  if (kind !== 'backup' && !pass && !confirm('Ohne Austausch-Passwort ist die Datei unverschlüsselt. Trotzdem senden?')) return;
  const list = kind === 'new' ? E.filter((e) => isMine(e) && e.updated > S.lastExport) : kind === 'mine' ? E.filter(isMine) : E;
  toast('Datei wird erstellt …', 6000);
  const images = [];
  for (const e of list) for (const id of e.images || []) {
    const r = await DB.get('images', id);
    if (r) images.push({ id: r.id, w: r.w, h: r.h, taken: r.taken, lat: r.lat, lon: r.lon,
      data: DB.b64(await r.blob.arrayBuffer()), thumb: r.thumb ? DB.b64(await r.thumb.arrayBuffer()) : null });
  }
  const obj = { app: 'fernweh', v: 1, kind, from: { id: S.me.id, name: S.me.name, home: S.homes.me }, created: Date.now(), entries: list, images,
    deleted: kind === 'backup' ? S.deleted : S.deleted.filter((d) => kind === 'mine' || d.t > S.lastExport) };
  if (kind === 'backup') obj.settings = { ...S, exchangePass: '' };
  let usePass = pass;
  if (kind === 'backup') usePass = prompt('Passwort für die Sicherung (leer lassen = unverschlüsselt):', '') || '';
  const bytes = await DB.sealFile(obj, usePass);
  const name = `fernweh-${kind === 'backup' ? 'sicherung' : (S.me.name || 'eintraege').toLowerCase().replace(/[^a-z0-9äöüß]+/gi, '-')}-${today()}.json`;
  const file = new File([bytes], name, { type: 'application/json' });
  let shared = false;
  if (kind !== 'backup' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Fernweh & Nähe', text: `Neue Tagebuch-Einträge von ${meName()} 💜` }); shared = true; }
    catch (err) { if (err.name === 'AbortError') { toast('Senden abgebrochen.'); return; } }
  }
  if (!shared) saveBlob(file, name);
  if (kind !== 'backup') { S.lastExport = Date.now(); await saveSettings(); }
  toast(`${list.length} Einträge mit ${images.length} Bildern ${shared ? 'geteilt' : 'gespeichert'}${usePass ? ' (verschlüsselt)' : ''}.`, 4000);
  rerender();
}
async function importFile(file) {
  const text = await file.text();
  let obj;
  try {
    if (DB.isEncryptedFile(text)) {
      try { obj = await DB.openFile(text, S.exchangePass); }
      catch {
        const p = prompt('Die Datei ist verschlüsselt. Passwort:');
        if (!p) return;
        obj = await DB.openFile(text, p);
      }
    } else obj = await DB.openFile(text);
  } catch (err) { toast(err.code === 'WRONG' ? 'Falsches Passwort.' : 'Die Datei konnte nicht gelesen werden.', 4000); return; }
  if (!obj || obj.app !== 'fernweh') { toast('Das ist keine Datei von Fernweh & Nähe.', 4000); return; }
  let added = 0, updated = 0, imgs = 0, removed = 0;
  for (const im of obj.images || []) {
    if (await DB.get('images', im.id)) continue;
    await DB.put('images', { id: im.id, w: im.w, h: im.h, taken: im.taken, lat: im.lat, lon: im.lon,
      blob: new Blob([DB.unb64(im.data)], { type: 'image/jpeg' }), thumb: im.thumb ? new Blob([DB.unb64(im.thumb)], { type: 'image/jpeg' }) : null });
    imgs++;
  }
  for (const e of obj.entries || []) {
    const old = E.find((x) => x.id === e.id);
    if (!old) { added++; } else if ((e.updated || 0) > (old.updated || 0)) { updated++; } else continue;
    await DB.put('entries', e);
    E = E.filter((x) => x.id !== e.id).concat(e);
  }
  for (const dl of obj.deleted || []) {
    const old = E.find((x) => x.id === dl.id);
    if (old && (old.updated || 0) < dl.t && !isMine(old)) { for (const iid of old.images || []) await DB.del('images', iid); await DB.del('entries', old.id); E = E.filter((x) => x.id !== old.id); removed++; }
  }
  if (obj.from && obj.from.id !== S.me.id) {
    S.partner.id = obj.from.id;
    if (!S.partner.name && obj.from.name) S.partner.name = obj.from.name;
    if (!S.homes.partner && obj.from.home) S.homes.partner = obj.from.home;
  }
  if (obj.kind === 'backup' && obj.settings && obj.settings.me) {
    const sameDevice = obj.settings.me.id === S.me.id;
    if (sameDevice || confirm('Diese Sicherung stammt von einem anderen Gerät. Sollen Namen, Wohnorte und Einstellungen daraus übernommen werden? (Du schreibst dann als „' + (obj.settings.me.name || 'Ich') + '“ weiter.)')) {
      const keepGeo = S.geo;
      S = { ...defaults(), ...obj.settings, id: 'settings', exchangePass: S.exchangePass, geo: { ...keepGeo, ...(obj.settings.geo || {}) } };
    }
  }
  E.sort(byDate);
  await saveSettings();
  toast(`Empfangen: ${added} neu, ${updated} aktualisiert, ${imgs} Bilder${removed ? `, ${removed} gelöscht` : ''}.`, 5000);
  location.hash = '#/timeline';
  rerender();
}
async function storageInfo() {
  const el = $('storeInfo');
  if (!el || !navigator.storage || !navigator.storage.estimate) return;
  const { usage, quota } = await navigator.storage.estimate();
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
  el.textContent = `Belegt: ${(usage / 1048576).toFixed(1)} MB von ca. ${Math.round(quota / 1048576).toLocaleString('de-DE')} MB.${persisted ? ' Speicher ist vor automatischem Löschen geschützt.' : ''}`;
}

/* ---------------- Schutz ---------------- */
let unlocked = false, hiddenAt = 0;
function askCode(title, { confirmTwice = false, minLen = 4, numeric = true } = {}) {
  return new Promise((resolve) => {
    const dlg = $('dlg');
    dlg.innerHTML = `<form method="dialog" class="codeform"><h2>${esc(title)}</h2>
      <input id="c1" type="password" ${numeric ? 'inputmode="numeric"' : ''} autocomplete="new-password" minlength="${minLen}" placeholder="${numeric ? 'PIN' : 'Passwort'} (mind. ${minLen} Zeichen)" required>
      ${confirmTwice ? `<input id="c2" type="password" ${numeric ? 'inputmode="numeric"' : ''} autocomplete="new-password" placeholder="Wiederholen" required>` : ''}
      <p class="small err" id="cErr"></p>
      <div class="btn-row"><button type="button" class="btn btn-soft" value="cancel" id="cCancel">Abbrechen</button><button class="btn btn-primary" value="ok">OK</button></div></form>`;
    dlg.showModal();
    $('cCancel').onclick = () => { dlg.close(); resolve(null); };
    dlg.querySelector('form').onsubmit = (ev) => {
      ev.preventDefault();
      const a = $('c1').value, b = confirmTwice ? $('c2').value : a;
      if (a.length < minLen) { $('cErr').textContent = `Mindestens ${minLen} Zeichen.`; return; }
      if (a !== b) { $('cErr').textContent = 'Die Eingaben stimmen nicht überein.'; return; }
      dlg.close(); resolve(a);
    };
  });
}
async function setLock(mode) {
  const cur = DB.lockInfo().mode;
  let code = '';
  if (mode === 'crypt' && !confirm('Verschlüsselte Speicherung: Ohne dein Passwort sind alle Einträge und Bilder unwiederbringlich verloren. Weiter?')) { rerender(); return; }
  if (mode !== 'none') {
    code = await askCode(mode === 'crypt' ? 'Passwort für die Verschlüsselung' : 'Neue PIN', { confirmTwice: true, minLen: mode === 'crypt' ? 6 : 4, numeric: mode === 'pin' });
    if (code === null) { rerender(); return; }
  } else if (cur !== 'none' && !confirm('Schutz wirklich ausschalten?')) { rerender(); return; }
  toast('Wird eingerichtet …', 8000);
  await DB.setProtection(mode, code);
  await loadAll();
  toast(mode === 'none' ? 'Schutz ausgeschaltet.' : mode === 'pin' ? 'PIN-Sperre ist aktiv.' : 'Alle Daten sind jetzt verschlüsselt. 🔐', 4000);
  rerender();
}
async function wipe() {
  if (!confirm('Wirklich ALLE Einträge, Bilder und Einstellungen auf diesem Gerät löschen?')) return;
  if (prompt('Zur Bestätigung bitte LÖSCHEN eintippen:') !== 'LÖSCHEN') return;
  for (const s of ['entries', 'images', 'meta']) await DB.clear(s);
  localStorage.removeItem('fernweh.lock');
  clearUrls();
  location.hash = '#/';
  location.reload();
}
function showLock() {
  const L = DB.lockInfo();
  unlocked = false;
  draft = null; draftImages.clear();
  if (L.mode === 'crypt') { DB.lock(); E = []; clearUrls(); }
  view.innerHTML = '';
  $('lock').hidden = false;
  const inp = $('lockIn');
  inp.value = ''; $('lockErr').textContent = '';
  inp.setAttribute('inputmode', L.mode === 'pin' ? 'numeric' : 'text');
  inp.placeholder = L.mode === 'pin' ? 'PIN' : 'Passwort';
  setTimeout(() => inp.focus(), 100);
}
$('lockForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  $('lockBtn').disabled = true;
  const ok = await DB.unlock($('lockIn').value);
  $('lockBtn').disabled = false;
  if (!ok) { $('lockErr').textContent = 'Falsch. Bitte noch einmal.'; $('lockIn').select(); return; }
  $('lock').hidden = true;
  await afterUnlock();
});
$('lockForgot').addEventListener('click', () => {
  const L = DB.lockInfo();
  alert(L.mode === 'crypt' ? 'Die Daten sind mit deinem Passwort verschlüsselt und lassen sich ohne es nicht öffnen. Du kannst die App zurücksetzen und eine Sicherung wiederherstellen.' : 'Ohne PIN kommst du nicht ins Tagebuch. Du kannst die App zurücksetzen und eine Sicherung wiederherstellen.');
  if (confirm('App zurücksetzen und ALLE Daten auf diesem Gerät löschen?') && prompt('Zur Bestätigung bitte LÖSCHEN eintippen:') === 'LÖSCHEN') {
    Promise.all(['entries', 'images', 'meta'].map((s) => DB.clear(s))).then(() => { localStorage.removeItem('fernweh.lock'); location.reload(); });
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (unlocked && DB.lockInfo().mode !== 'none' && hiddenAt && Date.now() - hiddenAt > (S?.autoLock || 3) * 60000 && !lb) showLock();
});
async function afterUnlock() {
  await loadAll();
  unlocked = true;
  route();
  fillMissingPlaces();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

/* ---------------- Hinweise ---------------- */
let toastTimer;
function toast(text, ms = 2400) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Start ---------------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
(async () => {
  try { await DB.open(); } catch { view.innerHTML = '<section class="card"><h2>Speicher nicht verfügbar</h2><p>Dieser Browser erlaubt keinen lokalen Speicher (z. B. privater Modus).</p></section>'; return; }
  if (DB.lockInfo().mode !== 'none') showLock();
  else await afterUnlock();
})();
