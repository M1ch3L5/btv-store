/* =========================================================
   Abo-Dienst für den Studi-Kalender (Cloudflare Worker)
   Holt einen Kalender (.ics) von einem fremden Server und gibt ihn mit
   den nötigen CORS-Kopfzeilen an die App weiter. Es wird nichts gespeichert.

   Aufruf:  https://DEIN-DIENST.workers.dev/?url=<Abo-Link>
   Test:    https://DEIN-DIENST.workers.dev/?ping=1

   Optional (empfohlen): Umgebungsvariable ALLOWED_ORIGINS, z. B.
     https://deinname.github.io
   Dann darf nur deine App den Dienst benutzen. Mehrere Adressen mit Komma trennen.
   ========================================================= */
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean);
    const originOk = allowed.includes('*') || allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes('*') ? '*' : (originOk ? origin : 'null'),
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin'
    };
    const reply = (body, status = 200, extra = {}) => new Response(body, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', ...extra } });

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'GET') return reply('Nur GET erlaubt', 405);
    if (!originOk && origin) return reply('Diese App-Adresse ist für den Abo-Dienst nicht freigegeben.', 403);

    const params = new URL(request.url).searchParams;
    if (params.has('ping')) return reply('ok');

    let target;
    try {
      target = new URL((params.get('url') || '').trim().replace(/^webcal:\/\//i, 'https://'));
    } catch {
      return reply('Bitte einen gültigen Abo-Link übergeben (?url=…)', 400);
    }
    if (!['http:', 'https:'].includes(target.protocol)) return reply('Nur http- und https-Links sind erlaubt.', 400);
    // keine internen Adressen abrufen
    if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|169\.254\.|\[?::1\]?$)/i.test(target.hostname)) return reply('Diese Adresse ist nicht erlaubt.', 400);

    let res;
    try {
      res = await fetch(target.toString(), {
        headers: { 'User-Agent': 'StudiKalender-Abo/1.0', Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5' },
        redirect: 'follow',
        cf: { cacheTtl: 300, cacheEverything: true }
      });
    } catch {
      return reply('Der Kalender-Server ist nicht erreichbar.', 502);
    }
    if (!res.ok) return reply(`Der Kalender-Server antwortet mit Fehler ${res.status}.`, 502);
    const len = +res.headers.get('Content-Length') || 0;
    if (len > MAX_BYTES) return reply('Der Kalender ist zu groß.', 413);
    const text = await res.text();
    if (text.length > MAX_BYTES) return reply('Der Kalender ist zu groß.', 413);
    if (!/BEGIN:VCALENDAR/i.test(text)) return reply('Unter dem Link liegt kein Kalender (.ics).', 422);
    return reply(text, 200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
  }
};
