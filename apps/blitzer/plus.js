'use strict';

/* =========================================================
   Blitzer-Warner – Erweiterungen
   1. Tempolimit der aktuellen Straße (online, OpenStreetMap über Overpass)
   2. Route vorab prüfen: feste Blitzer entlang einer Strecke
      (Adresssuche: Nominatim, Routing: OSRM, beides OpenStreetMap-Dienste)
   Wird nach app.js geladen und nutzt dessen Funktionen (dist, bearing, cams …).
   ========================================================= */

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const ROUTERS = ['https://routing.openstreetmap.de/routed-car', 'https://router.project-osrm.org'];
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

/* ---------------- Gemeinsame Geometrie ---------------- */
/* Lokale Projektion in Meter um einen Bezugspunkt (für kurze Strecken genau genug) */
function project(lat0, lon0) {
  const kx = 111320 * Math.cos(rad(lat0)), ky = 110540;
  return (lat, lon) => [(lon - lon0) * kx, (lat - lat0) * ky];
}
/* Abstand Punkt–Strecke in Metern, dazu der Anteil t entlang der Strecke */
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
  return { d: Math.sqrt(x * x + y * y), t };
}
async function overpass(query) {
  let err;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(query), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return (await res.json()).elements || [];
    } catch (e) { err = e; }
  }
  throw err || new Error('offline');
}

/* =========================================================
   1. Tempolimit der aktuellen Straße
   Die App lädt die Straßen im Umkreis von 600 m (mit Form und Tempo-Angaben)
   und ordnet die GPS-Position der passenden Straße zu. Erst wenn man sich
   350 m vom Mittelpunkt entfernt hat, wird neu geladen.
   ========================================================= */
const ROAD_TYPES = 'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link';
let roadArea = null;     // { lat, lon, ways: [{ id, tags, pts: [[lat, lon], …] }] }
let roadBusy = false, roadLastTry = 0, roadCurrent = null, roadOverWarned = 0;

function parseLimit(v) {
  if (!v) return null;
  v = String(v).trim();
  const named = { 'DE:urban': 50, 'DE:rural': 100, 'DE:zone30': 30, 'DE:zone:30': 30, 'DE:zone20': 20, 'DE:zone:20': 20, 'DE:zone10': 10, 'AT:urban': 50, 'AT:rural': 100, 'AT:motorway': 130, 'CH:urban': 50, 'CH:rural': 80, 'CH:motorway': 120 };
  if (named[v]) return named[v];
  if (/^(none|DE:motorway|signals)$/i.test(v)) return v === 'signals' ? null : 'none';
  if (/^(walk|DE:living_street|DE:walk)$/i.test(v)) return 'walk';
  const z = v.match(/^[A-Z]{2}:(?:zone:?)?(\d+)$/i);
  if (z) return +z[1];
  const m = v.match(/^(\d+)\s*(mph)?/);
  if (!m) return null;
  const n = +m[1];
  return m[2] ? Math.round(n * 1.609) : n;
}
/* Tempo für eine Straße in Fahrtrichtung (forward = in Zeichenrichtung des Wegs) */
function wayLimit(tags, forward) {
  const dirKey = forward ? 'maxspeed:forward' : 'maxspeed:backward';
  let v = parseLimit(tags[dirKey]) ?? parseLimit(tags.maxspeed);
  let implicit = false;
  if (v === null) {
    v = parseLimit(tags['zone:maxspeed']) ?? parseLimit(tags['maxspeed:type']) ?? parseLimit(tags['source:maxspeed']);
    if (v === null && tags.highway === 'living_street') v = 'walk';
    if (v === null && tags.highway === 'motorway') v = 'none';
    implicit = v !== null;
  }
  return { v, implicit, conditional: !!(tags['maxspeed:conditional']) };
}
async function loadRoads(lat, lon) {
  roadBusy = true; roadLastTry = Date.now();
  try {
    const els = await overpass(`[out:json][timeout:20];way(around:600,${lat.toFixed(5)},${lon.toFixed(5)})["highway"~"^(${ROAD_TYPES})$"];out tags geom;`);
    roadArea = { lat, lon, ways: els.filter((e) => e.type === 'way' && e.geometry).map((e) => ({ id: e.id, tags: e.tags || {}, pts: e.geometry.map((g) => [g.lat, g.lon]) })) };
  } catch { /* offline: später erneut */ }
  roadBusy = false;
}
function matchRoad(lat, lon, hdg) {
  if (!roadArea) return null;
  const P = project(lat, lon), me = [0, 0];
  let best = null;
  for (const w of roadArea.ways) {
    for (let i = 1; i < w.pts.length; i++) {
      const a = P(...w.pts[i - 1]), b = P(...w.pts[i]);
      const { d } = segDist(me, a, b);
      if (d > 35) continue;
      const brg = bearing(w.pts[i - 1][0], w.pts[i - 1][1], w.pts[i][0], w.pts[i][1]);
      let score = d, forward = true;
      if (hdg !== null) {
        const f = angleDiff(brg, hdg), r = angleDiff(brg + 180, hdg);
        forward = f <= r;
        const off = Math.min(f, r);
        if (off > 60) continue; // quer verlaufende Straße (Kreuzung)
        score += off * 0.4;
        if (w.tags.oneway === 'yes' && !forward) score += 25;
      }
      if (roadCurrent && roadCurrent.id === w.id) score -= 6; // nicht bei jedem Ruckler wechseln
      if (!best || score < best.score) best = { score, w, forward, d };
    }
  }
  return best;
}
function roadTick(lat, lon, kmh) {
  const sign = $('roadSign');
  if (!prefs.roadLimit) { sign.hidden = true; return; }
  const far = !roadArea || dist(roadArea.lat, roadArea.lon, lat, lon) > 350;
  if (far && !roadBusy && navigator.onLine !== false && Date.now() - roadLastTry > 8000) loadRoads(lat, lon).then(() => roadTick(lat, lon, kmh));
  const m = (!roadArea || dist(roadArea.lat, roadArea.lon, lat, lon) > 600) ? null : matchRoad(lat, lon, heading);
  sign.hidden = false;
  if (!m) {
    sign.className = 'road-sign none-yet';
    $('roadVal').textContent = roadBusy ? '…' : '?';
    $('roadName').textContent = roadBusy ? 'Straße wird geladen' : navigator.onLine === false ? 'offline' : 'Straße unbekannt';
    roadCurrent = null;
    return;
  }
  roadCurrent = m.w;
  const lim = wayLimit(m.w.tags, m.forward);
  const t = m.w.tags;
  $('roadName').textContent = [t.ref, t.name].filter(Boolean).join(' · ') || ({ motorway: 'Autobahn', residential: 'Wohnstraße', living_street: 'Verkehrsberuhigt' }[t.highway] || 'Straße');
  let cls = 'road-sign', txt = lim.v;
  if (lim.v === null) { cls += ' unknown'; txt = '?'; }
  else if (lim.v === 'none') { cls += ' nolimit'; txt = ''; }
  else if (lim.v === 'walk') { cls += ' walk'; txt = 'Schritt'; }
  if (lim.conditional) cls += ' cond';
  sign.className = cls;
  sign.title = lim.v === 'none' ? 'Kein Tempolimit eingetragen (Autobahn: Richtgeschwindigkeit 130 km/h)' : lim.implicit ? 'Aus der Straßenart abgeleitet' : 'Tempolimit laut OpenStreetMap';
  $('roadVal').textContent = txt;
  const limitNum = typeof lim.v === 'number' ? lim.v : lim.v === 'walk' ? 7 : null;
  const over = limitNum && kmh > limitNum + (limitNum >= 100 ? 5 : 3);
  $('spd').parentNode.classList.toggle('over-road', !!over);
  if (over && prefs.overWarn && Date.now() - roadOverWarned > 30000) {
    roadOverWarned = Date.now();
    beep(520, 0.25, 1);
    if (prefs.voice) say(`Erlaubt sind ${limitNum}`);
  }
}

/* =========================================================
   2. Route vorab prüfen
   ========================================================= */
let routeMap = null, routeLayer = null, lastRoute = null;
const RKEY = 'blitzer.route';
const fmtKm = (m) => (m < 10000 ? (m / 1000).toFixed(1).replace('.', ',') : Math.round(m / 1000)) + ' km';
const fmtMin = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`; };
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function geocode(q) {
  const m = q.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (m) return { lat: +m[1], lon: +m[2], name: q.trim() };
  const url = `${NOMINATIM}?format=jsonv2&limit=1&accept-language=de&countrycodes=de,at,ch,nl,be,lu,fr,pl,cz,dk&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('geo');
  const j = await res.json();
  if (!j.length) return null;
  return { lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name.split(',').slice(0, 3).join(',') };
}
function myPosition() {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
    (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, name: 'Mein Standort' }), reject, { enableHighAccuracy: true, timeout: 15000 }));
}
async function osrm(a, b) {
  let err;
  for (const base of ROUTERS) {
    try {
      const res = await fetch(`${base}/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson&alternatives=false&steps=false`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      if (j.code !== 'Ok' || !j.routes || !j.routes.length) throw new Error(j.code || 'keine Route');
      const r = j.routes[0];
      return { pts: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]), distance: r.distance, duration: r.duration };
    } catch (e) { err = e; }
  }
  throw err;
}
/* Blitzer entlang der Route: höchstens 30 m neben der Linie */
function camsOnRoute(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  // Segmente nach Rasterzellen ordnen
  const segCells = new Map();
  for (let i = 1; i < pts.length; i++) {
    for (const p of [pts[i - 1], pts[i]]) {
      const k = cellKey(p[0], p[1]);
      if (!segCells.has(k)) segCells.set(k, new Set());
      segCells.get(k).add(i);
    }
  }
  const found = new Map();
  for (const [k, segs] of segCells) {
    const [y, x] = k.split(':').map(Number);
    const list = grid.get(k) || [];
    for (const c of list) {
      const P = project(c[1], c[2]), me = [0, 0];
      // auch Segmente der Nachbarzellen prüfen (Segmente können Zellgrenzen überspannen)
      const cand = new Set(segs);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const s of segCells.get(`${y + dy}:${x + dx}`) || []) cand.add(s);
      for (const i of cand) {
        const a = P(...pts[i - 1]), b = P(...pts[i]);
        const { d, t } = segDist(me, a, b);
        if (d > 30) continue;
        const prev = found.get(c[0]);
        if (!prev || d < prev.d) {
          const brg = bearing(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
          found.set(c[0], { c, d, at: cum[i - 1] + t * (cum[i] - cum[i - 1]), other: c[4] >= 0 && angleDiff(c[4], brg) > 100 });
        }
      }
    }
  }
  return [...found.values()].sort((a, b) => a.at - b.at);
}
function initRouteMap() {
  if (routeMap) { routeMap.invalidateSize(); return; }
  routeMap = L.map('routeMap', { zoomControl: true }).setView([51.16, 10.45], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende' }).addTo(routeMap);
  routeLayer = L.layerGroup().addTo(routeMap);
}
function showRoute(r) {
  initRouteMap();
  routeLayer.clearLayers();
  const line = L.polyline(r.pts, { color: '#4f8cff', weight: 5, opacity: 0.85 }).addTo(routeLayer);
  L.circleMarker(r.pts[0], { radius: 7, color: '#fff', weight: 2, fillColor: '#2fbf71', fillOpacity: 1 }).bindPopup('Start: ' + escHtml(r.from)).addTo(routeLayer);
  L.circleMarker(r.pts[r.pts.length - 1], { radius: 7, color: '#fff', weight: 2, fillColor: '#ffb703', fillOpacity: 1 }).bindPopup('Ziel: ' + escHtml(r.to)).addTo(routeLayer);
  r.cams.forEach((f, i) => L.circleMarker([f.c[1], f.c[2]], { radius: 8, color: '#fff', weight: 2, fillColor: f.other ? '#ff8a93' : '#e63946', fillOpacity: 1 })
    .bindPopup(`<b>${i + 1}. Blitzer</b> nach ${fmtKm(f.at)}<br>${f.c[3] ? `Tempo ${f.c[3]} km/h` : 'Tempolimit unbekannt'}${f.other ? '<br>Blickrichtung weicht ab – gilt evtl. nur für die Gegenrichtung' : ''}`).addTo(routeLayer));
  routeMap.fitBounds(line.getBounds(), { padding: [20, 20] });
  const outside = r.pts.some(([la, lo]) => la < 47.2 || la > 55.1 || lo < 5.8 || lo > 15.1);
  $('routeResult').innerHTML = `
    <div class="route-sum"><div><b>${fmtKm(r.distance)}</b><span>Strecke</span></div><div><b>${fmtMin(r.duration)}</b><span>Fahrzeit ca.</span></div><div class="${r.cams.length ? 'hot' : 'ok'}"><b>${r.cams.length}</b><span>feste Blitzer</span></div></div>
    <p class="muted small">${escHtml(r.from)} → ${escHtml(r.to)}</p>
    ${outside ? '<p class="small warnline">Die Route verlässt Deutschland. Blitzer im Ausland sind nur in Grenznähe enthalten.</p>' : ''}
    ${r.cams.length ? `<ol class="route-cams">${r.cams.map((f, i) => `<li data-i="${i}"><span class="rc-km">${fmtKm(f.at)}</span><span class="mini-sign ${f.c[3] ? '' : 'unk'}">${f.c[3] || '?'}</span><span class="rc-txt">${f.c[3] ? `${f.c[3]} km/h` : 'Tempo unbekannt'}${f.other ? '<small>evtl. nur Gegenrichtung</small>' : ''}</span><span class="chev">›</span></li>`).join('')}</ol>`
      : '<p>Auf dieser Strecke ist kein fester Blitzer in OpenStreetMap eingetragen. Mobile Kontrollen sind trotzdem jederzeit möglich.</p>'}`;
}
async function checkRoute() {
  if (!cams.length) { toast('Noch keine Blitzerdaten. Bitte zuerst aktualisieren.'); return; }
  const fromQ = $('routeFrom').value.trim(), toQ = $('routeTo').value.trim();
  if (!toQ) { toast('Bitte ein Ziel eingeben'); return; }
  if (navigator.onLine === false) { toast('Für die Routenberechnung braucht es Internet'); return; }
  const btn = $('routeBtn');
  btn.disabled = true; btn.textContent = 'Route wird berechnet …';
  try {
    const a = fromQ && !/^mein standort$/i.test(fromQ) ? await geocode(fromQ) : await myPosition().catch(() => null);
    if (!a) throw new Error(fromQ ? 'Start nicht gefunden' : 'Standort nicht verfügbar – bitte einen Startort eingeben');
    const b = await geocode(toQ);
    if (!b) throw new Error('Ziel nicht gefunden');
    const r = await osrm(a, b);
    lastRoute = { ...r, from: a.name, to: b.name, cams: camsOnRoute(r.pts), fromQ, toQ };
    try { localStorage.setItem(RKEY, JSON.stringify({ fromQ, toQ })); } catch { /* egal */ }
    showRoute(lastRoute);
  } catch (e) {
    toast(/nicht|Standort/.test(e.message) ? e.message : 'Route konnte nicht berechnet werden. Bitte später erneut versuchen.');
  } finally {
    btn.disabled = false; btn.textContent = '🔎 Route prüfen';
  }
}
$('routeForm').addEventListener('submit', (e) => { e.preventDefault(); checkRoute(); });
$('routeSwap').addEventListener('click', () => { const a = $('routeFrom').value; $('routeFrom').value = $('routeTo').value; $('routeTo').value = a; });
$('routeResult').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-i]');
  if (!li || !lastRoute) return;
  const f = lastRoute.cams[+li.dataset.i];
  routeMap.setView([f.c[1], f.c[2]], 16);
  routeMap.getContainer().scrollIntoView({ behavior: 'smooth', block: 'center' });
});
try { const s = JSON.parse(localStorage.getItem(RKEY)); if (s) { $('routeFrom').value = s.fromQ || ''; $('routeTo').value = s.toQ || ''; } } catch { /* egal */ }
