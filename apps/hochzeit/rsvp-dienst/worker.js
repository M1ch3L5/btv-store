/* =========================================================
   Online-Zusagen für den Hochzeitsplaner – Cloudflare Worker
   Speichert nur die Antworten der Gäste (Zusage/Absage, Begleitung,
   Essen, Nachricht) in einem KV-Speicher „RSVP“.
   Endpunkte:
     POST /register  { w, keyHash }        Hochzeit anmelden (einmalig)
     POST /answer    { w, g, a }           Antwort eines Gastes speichern
     GET  /answers?w=…&k=…                 Antworten abrufen (nur mit Schlüssel)
   Einstellungen (Variablen im Worker):
     ALLOWED_ORIGINS  z. B. https://m1ch3l5.github.io  (mehrere mit Komma)
   ========================================================= */
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = !allowed.length || allowed.includes(origin);
    const cors = { 'Access-Control-Allow-Origin': okOrigin ? origin || '*' : 'null', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (!okOrigin) return json({ error: 'origin' }, 403);
    const url = new URL(req.url);
    const id = (s, n) => typeof s === 'string' && /^[a-z0-9]+$/i.test(s) && s.length <= n;
    try {
      if (req.method === 'POST' && url.pathname === '/register') {
        const { w, keyHash } = await req.json();
        if (!id(w, 40) || !/^[a-f0-9]{64}$/.test(keyHash || '')) return json({ error: 'bad' }, 400);
        const meta = await env.RSVP.get(`meta:${w}`, 'json');
        if (meta && meta.keyHash !== keyHash) return json({ error: 'exists' }, 409);
        if (!meta) await env.RSVP.put(`meta:${w}`, JSON.stringify({ keyHash, t: Date.now() }), { expirationTtl: 60 * 60 * 24 * 730 });
        return json({ ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/answer') {
        const { w, g, a } = await req.json();
        if (!id(w, 40) || !id(g, 40) || !a) return json({ error: 'bad' }, 400);
        if (!(await env.RSVP.get(`meta:${w}`))) return json({ error: 'unknown' }, 404);
        const clean = { g, t: Date.now(), rsvp: a.rsvp === 'ja' ? 'ja' : 'nein', plus: Math.max(0, Math.min(20, parseInt(a.plus, 10) || 0)),
          diet: String(a.diet || '').slice(0, 40), msg: String(a.msg || '').slice(0, 300) };
        await env.RSVP.put(`ans:${w}:${g}`, JSON.stringify(clean), { expirationTtl: 60 * 60 * 24 * 730 });
        return json({ ok: true });
      }
      if (req.method === 'GET' && url.pathname === '/answers') {
        const w = url.searchParams.get('w'), k = url.searchParams.get('k') || '';
        const meta = id(w, 40) && await env.RSVP.get(`meta:${w}`, 'json');
        if (!meta) return json({ error: 'unknown' }, 404);
        const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k))), (b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== meta.keyHash) return json({ error: 'key' }, 403);
        const out = [];
        let cursor;
        do {
          const page = await env.RSVP.list({ prefix: `ans:${w}:`, cursor });
          for (const key of page.keys) { const v = await env.RSVP.get(key.name, 'json'); if (v) out.push(v); }
          cursor = page.list_complete ? null : page.cursor;
        } while (cursor);
        return json(out);
      }
      return json({ error: 'not found' }, 404);
    } catch { return json({ error: 'server' }, 500); }
  }
};
