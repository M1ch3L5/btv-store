/* =========================================================
   iCalendar (.ics) lesen und schreiben
   – parse(text):  VEVENTs mit DTSTART/DTEND/DURATION, RRULE, EXDATE,
                   RECURRENCE-ID (geänderte Einzeltermine), STATUS
   – expand(events, from, to): Serientermine im Zeitraum auflösen
   – build(events): .ics-Datei erzeugen (für den Export)
   Zeitzonen: Zeiten mit „Z“ sind UTC und werden umgerechnet; Zeiten mit
   TZID oder ohne Angabe werden als lokale Zeit gelesen (passt für
   Kalender aus derselben Zeitzone, z. B. Europe/Berlin).
   ========================================================= */
self.ICS = (() => {
  const DAY = 864e5;
  const unfold = (t) => t.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
  const unescape = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

  /* Eine Zeile „NAME;PARAM=WERT:INHALT“ zerlegen (Doppelpunkte in Anführungszeichen beachten) */
  function splitLine(line) {
    let inQ = false, i = 0;
    for (; i < line.length; i++) {
      const c = line[i];
      if (c === '"') inQ = !inQ;
      else if (c === ':' && !inQ) break;
    }
    const head = line.slice(0, i), value = line.slice(i + 1);
    const parts = head.split(';');
    const params = {};
    parts.slice(1).forEach((p) => { const [k, v = ''] = p.split('='); params[k.toUpperCase()] = v.replace(/^"|"$/g, ''); });
    return { name: parts[0].toUpperCase(), params, value };
  }

  function parseDate(val, params = {}) {
    const v = val.trim();
    let m = /^(\d{4})(\d\d)(\d\d)$/.exec(v);
    if (m || params.VALUE === 'DATE') {
      m = m || /^(\d{4})(\d\d)(\d\d)/.exec(v);
      return { d: new Date(+m[1], m[2] - 1, +m[3]), allDay: true };
    }
    m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)?(Z)?$/.exec(v);
    if (!m) return null;
    const args = [+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)];
    return { d: m[7] ? new Date(Date.UTC(...args)) : new Date(...args), allDay: false };
  }
  function parseDuration(s) {
    const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s.trim());
    if (!m) return 0;
    const ms = (((+m[2] || 0) * 7 + (+m[3] || 0)) * 24 * 3600 + (+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) * 1000;
    return m[1] === '-' ? -ms : ms;
  }

  function parse(text) {
    const lines = unfold(text).split('\n');
    const events = [];
    let cur = null, skipDepth = 0;
    for (const raw of lines) {
      const line = raw.trimEnd();
      if (!line) continue;
      if (/^BEGIN:VEVENT$/i.test(line)) { cur = { exdates: [] }; continue; }
      if (/^END:VEVENT$/i.test(line)) { if (cur && cur.start) events.push(cur); cur = null; continue; }
      if (!cur) continue;
      if (/^BEGIN:/i.test(line)) { skipDepth++; continue; }      // z. B. VALARM
      if (/^END:/i.test(line)) { skipDepth = Math.max(0, skipDepth - 1); continue; }
      if (skipDepth) continue;
      const { name, params, value } = splitLine(line);
      switch (name) {
        case 'UID': cur.uid = value; break;
        case 'SUMMARY': cur.title = unescape(value); break;
        case 'LOCATION': cur.loc = unescape(value); break;
        case 'DESCRIPTION': cur.desc = unescape(value); break;
        case 'STATUS': cur.status = value.toUpperCase(); break;
        case 'DTSTART': { const p = parseDate(value, params); if (p) { cur.start = p.d; cur.allDay = p.allDay; } break; }
        case 'DTEND': { const p = parseDate(value, params); if (p) cur.end = p.d; break; }
        case 'DURATION': cur.duration = parseDuration(value); break;
        case 'RRULE': cur.rrule = value; break;
        case 'EXDATE': value.split(',').forEach((v) => { const p = parseDate(v, params); if (p) cur.exdates.push(p); }); break;
        case 'RECURRENCE-ID': { const p = parseDate(value, params); if (p) cur.recurId = p; break; }
        default: break;
      }
    }
    return events;
  }

  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const WD = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 0 };

  function parseRule(r) {
    const o = {};
    r.split(';').forEach((p) => { const [k, v] = p.split('='); o[k.toUpperCase()] = v; });
    return {
      freq: o.FREQ, interval: Math.max(1, +o.INTERVAL || 1), count: o.COUNT ? +o.COUNT : null,
      until: o.UNTIL ? (parseDate(o.UNTIL) || {}).d : null,
      byday: o.BYDAY ? o.BYDAY.split(',').map((d) => WD[d.replace(/^[+-]?\d+/, '')]).filter((x) => x !== undefined) : null,
      bymonthday: o.BYMONTHDAY ? o.BYMONTHDAY.split(',').map(Number) : null
    };
  }

  /* Startzeitpunkte einer Serie erzeugen (in lokaler Zeit, damit Sommer-/Winterzeit stimmt) */
  function* occurrences(ev, to) {
    const s = ev.start;
    const at = (y, m, d) => new Date(y, m, d, s.getHours(), s.getMinutes(), s.getSeconds());
    if (!ev.rrule) { yield s; return; }
    const r = parseRule(ev.rrule);
    let n = 0;
    const stop = (d) => (r.until && d > new Date(r.until.getTime() + (ev.allDay ? DAY - 1 : 0))) || d > to || (r.count !== null && n >= r.count);
    if (r.freq === 'DAILY') {
      for (let i = 0; ; i += r.interval) {
        const d = at(s.getFullYear(), s.getMonth(), s.getDate() + i);
        if (stop(d)) return;
        if (r.byday && !r.byday.includes(d.getDay())) continue;
        n++; yield d;
      }
    } else if (r.freq === 'WEEKLY') {
      const days = (r.byday && r.byday.length ? r.byday : [s.getDay()]).map((d) => (d + 6) % 7).sort((a, b) => a - b); // 0 = Montag
      const monday = new Date(s.getFullYear(), s.getMonth(), s.getDate() - ((s.getDay() + 6) % 7));
      for (let w = 0; ; w += r.interval) {
        for (const wd of days) {
          const d = at(monday.getFullYear(), monday.getMonth(), monday.getDate() + w * 7 + wd);
          if (d < s) continue;
          if (stop(d)) return;
          n++; yield d;
        }
        if (w > 2000) return;
      }
    } else if (r.freq === 'MONTHLY') {
      const mdays = r.bymonthday || [s.getDate()];
      for (let i = 0; ; i += r.interval) {
        for (const md of mdays) {
          const d = at(s.getFullYear(), s.getMonth() + i, md);
          if (d.getDate() !== md || d < s) continue;
          if (stop(d)) return;
          n++; yield d;
        }
        if (i > 1200) return;
      }
    } else if (r.freq === 'YEARLY') {
      for (let i = 0; ; i += r.interval) {
        const d = at(s.getFullYear() + i, s.getMonth(), s.getDate());
        if (stop(d)) return;
        n++; yield d;
        if (i > 200) return;
      }
    } else { yield s; }
  }

  /* Alle Termine im Zeitraum [from, to] als Einzeltermine */
  function expand(events, from, to, max = 6000) {
    const out = [];
    const overrides = new Map();
    events.filter((e) => e.recurId).forEach((e) => overrides.set(`${e.uid}|${e.recurId.d.getTime()}`, e));
    const push = (e, s) => {
      const dur = e.end ? e.end - e.start : e.duration || (e.allDay ? DAY : 3600e3);
      const end = new Date(s.getTime() + Math.max(dur, 0));
      if (end < from || s > to || e.status === 'CANCELLED') return;
      out.push({ uid: e.uid || '', title: e.title || '(ohne Titel)', loc: e.loc || '', desc: e.desc || '', s: s.getTime(), e: end.getTime(), allDay: !!e.allDay });
    };
    for (const e of events) {
      if (out.length >= max) break;
      if (e.recurId) {
        // geänderter Einzeltermin ohne passende Serie → einzeln übernehmen
        const master = events.find((m) => m.uid === e.uid && !m.recurId);
        if (!master) push(e, e.start);
        continue;
      }
      for (const s of occurrences(e, to)) {
        if (out.length >= max) break;
        if (e.exdates.some((x) => (x.allDay || e.allDay ? sameDay(x.d, s) : x.d.getTime() === s.getTime()))) continue;
        const ov = overrides.get(`${e.uid}|${s.getTime()}`) || (e.allDay ? [...overrides.values()].find((o) => o.uid === e.uid && sameDay(o.recurId.d, s)) : null);
        if (ov) push(ov, ov.start); else push(e, s);
      }
    }
    return out;
  }

  /* ---------------- Export ---------------- */
  const pad = (n) => String(n).padStart(2, '0');
  const fmtLocal = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const fmtDate = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  function fold(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const out = []; let cur = '';
    for (const ch of line) {
      if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
      cur += ch;
    }
    out.push(cur);
    return out.join('\r\n ');
  }
  /* events: [{ uid, title, start: Date, end: Date, allDay, loc, desc, alarmMin }] */
  function build(events, name = 'Studi-Kalender') {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Studi-Kalender PWA//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`];
    for (const e of events) {
      L.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp}`);
      if (e.allDay) {
        L.push(`DTSTART;VALUE=DATE:${fmtDate(e.start)}`, `DTEND;VALUE=DATE:${fmtDate(new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate() + 1))}`);
      } else {
        L.push(`DTSTART:${fmtLocal(e.start)}`, `DTEND:${fmtLocal(e.end)}`);
      }
      L.push(fold(`SUMMARY:${esc(e.title)}`));
      if (e.loc) L.push(fold(`LOCATION:${esc(e.loc)}`));
      if (e.desc) L.push(fold(`DESCRIPTION:${esc(e.desc)}`));
      if (e.alarmMin !== null && e.alarmMin !== undefined) {
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(e.title)}`), `TRIGGER:-PT${Math.max(0, Math.round(e.alarmMin))}M`, 'END:VALARM');
      }
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }

  return { parse, expand, build };
})();
