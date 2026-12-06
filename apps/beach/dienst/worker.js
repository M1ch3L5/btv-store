/* =========================================================
   Beach-Dienst für den Beachplaner (Cloudflare Worker)
   – holt Turniertermine aus dem WVV-Beachportal und dem DVV-Beachportal,
     speichert sie zwischen und liefert sie gebündelt als JSON
   – liest Rang und Punkte aus einem WVV-Spielerprofil und die Top-20-Ranglisten
   – Team- und Vereinsdaten teilen (geschützt durch geheimen Schlüssel)

   Endpunkte:
     GET  /ping                         Test
     GET  /turniere                     alle Turniere (aus dem Zwischenspeicher, wird bei Bedarf aufgefrischt)
     GET  /spieler?id=<Profil-ID>       Rang und Punkte eines WVV-Spielerprofils
     GET  /rangliste?liste=women|men|mixed   Top 20 der WVV-Rangliste
     POST /team/register  { t, keyHash, name }       Team/Gruppe anlegen
     POST /team/member    { t, k, m, doc }           eigene Daten eines Mitglieds speichern
     GET  /team?t=…&k=…                              alle Mitgliedsdaten abrufen
     GET  /ics?url=<Abo-Link>           Kalender (.ics) weiterreichen, z. B. Vereins- oder SpielerPlus-Kalender
     GET  /push/vapid                   öffentlicher Schlüssel für Push
     POST /push/subscribe { id, sub, reminders }     Push-Adresse und anstehende Erinnerungen speichern
     GET  /push/pending?id=…            fällige Erinnerungen abholen (vom Service Worker nach einem Push)

   Einstellungen im Worker:
     Bindung (KV-Namespace):  BEACH
     Variable:                ALLOWED_ORIGINS = https://m1ch3l5.github.io
     Zeitgesteuert (Cron):    stündlich (für Push-Erinnerungen); Termine werden höchstens alle 6 Stunden neu geladen
     Für Push (optional):     VAPID_PUBLIC (Text) und VAPID_PRIVATE (Geheimnis) – erzeugt die App unter Einstellungen
   ========================================================= */
const WVV = 'https://www.beachvolleyball.nrw';
const DVV = 'https://beach.volleyball-verband.de/public/';
const UA = { 'User-Agent': 'Beachplaner-Dienst/1.0 (BTV-App-Store)' };
const STALE = 6 * 3600e3;          // nach 6 Stunden neu laden
const DETAILS_PER_RUN = 25;        // Detailseiten pro Durchlauf (Grenze für Unteranfragen)
const TTL_TEAM = 60 * 60 * 24 * 400;

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = !allowed.length || allowed.includes(origin) || !origin;
    const cors = { 'Access-Control-Allow-Origin': allowed.length ? (allowed.includes(origin) ? origin : 'null') : '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
    const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors, ...extra } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (!okOrigin) return json({ error: 'origin' }, 403);
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (p === '/ping' || p === '/') return json({ ok: true, dienst: 'beachplaner' });
      if (p === '/turniere' && req.method === 'GET') {
        let data = await env.BEACH.get('turniere', 'json');
        if (!data || url.searchParams.has('neu')) data = await refresh(env);
        else if (Date.now() - (data.at || 0) > STALE) ctx.waitUntil(refresh(env));
        return json(data, 200, { 'Cache-Control': 'public, max-age=600' });
      }
      if (p === '/spieler') {
        const id = url.searchParams.get('id') || '';
        if (!/^\w{10,24}$/.test(id)) return json({ error: 'id' }, 400);
        const s = await get(`${WVV}/players/${id}`);
        const pick = (re) => { const m = s.match(re); return m ? m[1] : null; };
        const title = pick(/<title>([^<|]+)/);
        return json({
          id, name: title ? title.trim() : '', wvvRank: num(pick(/wvvRank:(\d+)/)), wvvScore: num(pick(/wvvRank:\d+,wvvScore:(\d+)/) || pick(/wvvScore:(\d+)/)),
          dvvRank: num(pick(/dvvScore:\d+,dvvRank:(\d+)/) || pick(/dvvRank:(\d+)/)), dvvScore: num(pick(/dvvScore:(\d+),dvvRank:\d+/)), club: pick(/playerClub:"([^"]+)"/) || pick(/clubCache:\$R\[\d+\]=\{_id:"\w+",name:"([^"]+)"/), at: Date.now()
        });
      }
      if (p === '/rangliste') {
        const liste = ['women', 'men', 'mixed'].includes(url.searchParams.get('liste')) ? url.searchParams.get('liste') : 'women';
        const key = 'rl:' + liste;
        const cached = await env.BEACH.get(key, 'json');
        if (cached && Date.now() - cached.at < 12 * 3600e3) return json(cached);
        const s = await get(`${WVV}/rankings/${{ women: 'd', men: 'h', mixed: 'm' }[liste]}`);
        const rows = [...s.matchAll(/wvvRank:(\d+),wvvScore:(\d+),playerName:"([^"]+)",playerClub:"([^"]*)"/g)].map((m) => ({ rank: +m[1], score: +m[2], name: m[3], club: m[4] }));
        const ids = [...s.matchAll(/\{player:"(\w+)",wvvRank:(\d+)/g)].reduce((o, m) => { o[m[2]] = m[1]; return o; }, {});
        rows.forEach((r) => { r.id = ids[r.rank] || ''; });
        const out = { liste, at: Date.now(), rows };
        await env.BEACH.put(key, JSON.stringify(out));
        return json(out);
      }
      if (p === '/ics') {
        let target;
        try { target = new URL((url.searchParams.get('url') || '').trim().replace(/^webcal:\/\//i, 'https://')); } catch { return json({ error: 'url' }, 400); }
        if (!['http:', 'https:'].includes(target.protocol) || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|169\.254\.)/i.test(target.hostname)) return json({ error: 'url' }, 400);
        const r = await fetch(target.toString(), { headers: { ...UA, Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5' }, redirect: 'follow', cf: { cacheTtl: 300 } });
        if (!r.ok) return json({ error: 'quelle', status: r.status }, 502);
        const text = await r.text();
        if (text.length > 5e6) return json({ error: 'gross' }, 413);
        if (!/BEGIN:VCALENDAR/i.test(text)) return json({ error: 'keinkalender' }, 422);
        return new Response(text, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...cors } });
      }
      /* ---------- Push-Erinnerungen ---------- */
      if (p === '/push/vapid') return env.VAPID_PUBLIC ? json({ key: env.VAPID_PUBLIC }) : json({ error: 'novapid' }, 501);
      if (p === '/push/subscribe' && req.method === 'POST') {
        const { id, sub, reminders } = await req.json();
        if (!/^\w{16,64}$/.test(id || '') || !sub || !/^https:\/\//.test(sub.endpoint || '')) return json({ error: 'bad' }, 400);
        const old = (await env.BEACH.get('push:' + id, 'json')) || {};
        const sent = new Set(old.sent || []);
        const list = (Array.isArray(reminders) ? reminders : []).slice(0, 80).map((r) => ({ key: String(r.key || '').slice(0, 80), at: +new Date(r.at), title: String(r.title || '').slice(0, 80), body: String(r.body || '').slice(0, 200), url: String(r.url || '').slice(0, 200) }))
          .filter((r) => r.key && r.at && !sent.has(r.key));
        await env.BEACH.put('push:' + id, JSON.stringify({ sub, reminders: list, sent: [...sent].slice(-200), pending: old.pending || [], t: Date.now() }), { expirationTtl: 60 * 60 * 24 * 60 });
        return json({ ok: true, count: list.length });
      }
      if (p === '/push/pending') {
        const id = url.searchParams.get('id') || '';
        if (!/^\w{16,64}$/.test(id)) return json({ error: 'bad' }, 400);
        const d = await env.BEACH.get('push:' + id, 'json');
        if (!d) return json({ items: [] });
        const items = d.pending || [];
        d.pending = [];
        await env.BEACH.put('push:' + id, JSON.stringify(d), { expirationTtl: 60 * 60 * 24 * 60 });
        return json({ items });
      }
      if (p === '/push/test' && req.method === 'POST') {
        const { id } = await req.json();
        const d = /^\w{16,64}$/.test(id || '') && await env.BEACH.get('push:' + id, 'json');
        if (!d) return json({ error: 'unbekannt' }, 404);
        d.pending = [...(d.pending || []), { key: 'test-' + Date.now(), title: '🏐 Beachplaner', body: 'Push-Erinnerungen funktionieren!', url: '#/heute' }];
        await env.BEACH.put('push:' + id, JSON.stringify(d), { expirationTtl: 60 * 60 * 24 * 60 });
        const r = await sendPush(env, d.sub);
        return json({ ok: r.ok, status: r.status });
      }
      /* ---------- Team & Verein ---------- */
      if (p === '/team/register' && req.method === 'POST') {
        const { t, keyHash, name } = await req.json();
        if (!/^\w{8,40}$/.test(t || '') || !/^[a-f0-9]{64}$/.test(keyHash || '')) return json({ error: 'bad' }, 400);
        const meta = await env.BEACH.get(`team:${t}`, 'json');
        if (meta && meta.keyHash !== keyHash) return json({ error: 'exists' }, 409);
        if (!meta) await env.BEACH.put(`team:${t}`, JSON.stringify({ keyHash, name: String(name || '').slice(0, 60), t: Date.now() }), { expirationTtl: TTL_TEAM });
        return json({ ok: true });
      }
      if (p === '/team/member' && req.method === 'POST') {
        const { t, k, m, doc } = await req.json();
        const meta = await auth(env, t, k);
        if (!meta) return json({ error: 'auth' }, 403);
        if (!/^\w{6,40}$/.test(m || '')) return json({ error: 'bad' }, 400);
        const body = JSON.stringify({ ...doc, m, updated: Date.now() });
        if (body.length > 200000) return json({ error: 'gross' }, 413);
        await env.BEACH.put(`mem:${t}:${m}`, body, { expirationTtl: TTL_TEAM });
        return json({ ok: true });
      }
      if (p === '/team' && req.method === 'GET') {
        const t = url.searchParams.get('t'), k = url.searchParams.get('k');
        const meta = await auth(env, t, k);
        if (!meta) return json({ error: 'auth' }, 403);
        const list = await env.BEACH.list({ prefix: `mem:${t}:` });
        const members = [];
        for (const key of list.keys) { const d = await env.BEACH.get(key.name, 'json'); if (d) members.push(d); }
        return json({ name: meta.name, members });
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: 'fehler', detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
  },
  /* Zeitgesteuert: Termine regelmäßig auffrischen */
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      const cur = await env.BEACH.get('turniere', 'json');
      if (!cur || Date.now() - (cur.at || 0) > STALE - 10 * 60e3) await refresh(env);
      await pushDue(env);
    })());
  }
};

const num = (v) => (v == null ? null : +v);
async function get(url) {
  const res = await fetch(url, { headers: UA, cf: { cacheTtl: 300 } });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.text();
}
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function auth(env, t, k) {
  if (!/^\w{8,40}$/.test(t || '') || !k) return null;
  const meta = await env.BEACH.get(`team:${t}`, 'json');
  return meta && meta.keyHash === (await sha256(k)) ? meta : null;
}

/* ---------- WVV-Beachportal ---------- */
function parseWvv(s) {
  const out = [];
  const re = /\{_id:"(\w{17})",series:"(\w+)",category:"(\w+)"([\s\S]*?)resolvedName:"([^"]*)"/g;
  for (const m of s.matchAll(re)) {
    const [, id, ser, cat, body, rname] = m;
    const d = (k) => { const x = body.match(new RegExp(k + ':\\$R\\[\\d+\\]=new Date\\("([^"]+)"\\)')); return x ? x[1] : null; };
    const n = (k) => { const x = body.match(new RegExp(k + ':(\\d+)')); return x ? +x[1] : null; };
    const city = (body.match(/cityCache:"([^"]*)"/) || [])[1] || '';
    const name = (body.match(/,name:"([^"]*)",publishedAt/) || [])[1] || rname;
    out.push({ id: 'wvv-' + id, src: 'wvv', url: `${WVV}/tournaments/${id}`, series: ser, cat: cat.toUpperCase(), start: d('gameDate'), deadline: d('checkInDeadline'),
      maxTeams: n('maxTeams'), teams: n('teamCountCurrent') || 0, city, name });
  }
  return out;
}
async function wvvUpcoming() {
  const all = new Map();
  for (const ser of ['d', 'h', 'm']) {
    let list = parseWvv(await get(`${WVV}/tournaments/upcoming?series=${ser}`));
    if (list.length >= 20) for (const cat of ['a', 'b', 'c', 'd']) list = list.concat(parseWvv(await get(`${WVV}/tournaments/upcoming?series=${ser}&category=${cat}`)));
    for (const t of list) all.set(t.id, t);
  }
  return [...all.values()];
}
async function wvvDetail(t) {
  const s = await get(t.url);
  const m = s.match(/application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!m) return {};
  const j = JSON.parse(m[1]);
  const loc = j.location || {}, adr = loc.address || {}, geo = loc.geo || {};
  return { place: loc.name || '', street: adr.streetAddress || '', zip: adr.postalCode || '', lat: geo.latitude, lon: geo.longitude, fee: (j.offers || {}).price, org: (j.organizer || {}).name || '', end: j.endDate };
}

/* ---------- DVV-Beachportal ---------- */
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
function parseDvv(s, kat) {
  const out = []; let head = null;
  for (const r of s.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => strip(c[1]));
    if (cells[0] === 'Datum') { head = cells; continue; }
    const link = r[1].match(/tur-show\.php\?id=(\d+)/);
    if (!head || !link) continue;
    const c = Object.fromEntries(head.map((h, i) => [h, cells[i] || '']));
    const m = (c.Datum || '').match(/(\d\d)\.(\d\d)\.\s*-\s*(\d\d)\.(\d\d)\.(\d{4})/);
    if (!m) continue;
    const [, d1, m1, d2, m2, y] = m;
    const y1 = +y - (+m1 > +m2 ? 1 : 0);
    const katTxt = c.Kategorie || '';
    const cat = katTxt.split('\\').pop().replace('Kategorie ', '').trim();
    out.push({ id: 'dvv-' + link[1], src: kat === 1 ? 'gbt' : 'dvv', lv: c.Bereich || (kat === 1 ? 'DVV' : ''), url: `${DVV}tur-show.php?id=${link[1]}`, cat,
      tour: kat === 1 ? katTxt.split('\\')[0] : '', series: { Männer: 'h', Frauen: 'd', Mixed: 'm' }[c.Geschlecht] || c.Geschlecht, start: `${y1}-${m1}-${d1}`, end: `${y}-${m2}-${d2}`,
      city: c.Ort || '', teams: /^\d+$/.test(c.Teams || '') ? +c.Teams : null, name: kat === 1 ? cat : `${c.Ort} – Kategorie ${cat}` });
  }
  return out;
}

/* ---------- Auffrischen ---------- */
async function refresh(env) {
  const y = new Date().getFullYear() % 100;
  const errors = [];
  let wvv = [], dvv = [];
  try { wvv = await wvvUpcoming(); } catch (e) { errors.push('wvv: ' + e.message); }
  for (const saison of [y, y + 1]) {
    try { dvv = dvv.concat(parseDvv(await get(`${DVV}tur.php?kat=1&saison=${saison}`), 1)); } catch (e) { errors.push('gbt: ' + e.message); }
    try { dvv = dvv.concat(parseDvv(await get(`${DVV}tur.php?kat=2&saison=${saison}`), 2).filter((t) => t.lv === 'WVV')); } catch (e) { errors.push('dvv: ' + e.message); }
  }
  // Details (Adresse, Koordinaten, Startgeld) nur für neue Turniere, in kleinen Portionen
  let fetched = 0;
  for (const t of wvv) {
    const key = 'det:' + t.id;
    let det = await env.BEACH.get(key, 'json');
    if (!det && fetched < DETAILS_PER_RUN) {
      try { det = await wvvDetail(t); fetched++; await env.BEACH.put(key, JSON.stringify(det), { expirationTtl: 60 * 60 * 24 * 120 }); } catch (e) { errors.push('detail: ' + e.message); }
    }
    if (det) Object.assign(t, det);
  }
  const old = (await env.BEACH.get('turniere', 'json')) || { tournaments: [] };
  // Wenn eine Quelle ausfällt, die alten Daten dieser Quelle behalten
  const keepOld = (src) => old.tournaments.filter((t) => t.src === src);
  const tournaments = [...(wvv.length ? wvv : keepOld('wvv')), ...(dvv.some((t) => t.src === 'gbt') ? [] : keepOld('gbt')), ...(dvv.some((t) => t.src === 'dvv') ? [] : keepOld('dvv')), ...dvv];
  const data = { at: Date.now(), stand: new Date().toISOString(), tournaments, errors };
  if (tournaments.length) await env.BEACH.put('turniere', JSON.stringify(data));
  return data;
}

/* ---------- Web-Push (ohne Inhalt; der Service Worker holt die Texte über /push/pending) ---------- */
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function vapidJwt(env, aud) {
  const pub = unb64u(env.VAPID_PUBLIC);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: env.VAPID_PRIVATE, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'https://m1ch3l5.github.io' });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head));
  return head + '.' + b64u(sig);
}
async function sendPush(env, sub) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return { ok: false, status: 501 };
  const aud = new URL(sub.endpoint).origin;
  const jwt = await vapidJwt(env, aud);
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC}`, TTL: '86400', Urgency: 'normal', 'Content-Length': '0' } });
  return { ok: r.ok, status: r.status };
}
async function pushDue(env) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return;
  const list = await env.BEACH.list({ prefix: 'push:' });
  const now = Date.now();
  for (const k of list.keys) {
    const d = await env.BEACH.get(k.name, 'json');
    if (!d || !d.sub) continue;
    const due = (d.reminders || []).filter((r) => r.at <= now && r.at > now - 36 * 3600e3);
    if (!due.length) continue;
    d.reminders = d.reminders.filter((r) => !due.includes(r) && r.at > now - 36 * 3600e3);
    d.pending = [...(d.pending || []), ...due].slice(-20);
    d.sent = [...(d.sent || []), ...due.map((r) => r.key)].slice(-200);
    const r = await sendPush(env, d.sub).catch(() => ({ ok: false, status: 0 }));
    if (r.status === 404 || r.status === 410) { await env.BEACH.delete(k.name); continue; }
    await env.BEACH.put(k.name, JSON.stringify(d), { expirationTtl: 60 * 60 * 24 * 60 });
  }
}
