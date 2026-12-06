'use strict';

/* =========================================================
   Beachplaner – Kalender, Training, Heute, Push
   – Kalender (Monat/Woche): angemeldete/bestätigte Turniere automatisch,
     Trainingstermine (auch wiederkehrend) mit Ort, Gruppe, Trainer·in, Kategorie,
     abonnierte Kalender (Verein, SpielerPlus …) über den Beach-Dienst oder als Datei
   – Überschneidungen, Export des ganzen Kalenders (.ics)
   – Startseite „Heute“
   – Push-Erinnerungen über den Beach-Dienst
   Wird vor app.js geladen; nutzt dessen Funktionen erst beim Aufruf.
   ========================================================= */
const KCAT = { beach: { label: 'Beachvolleyball', icon: '🏖️' }, halle: { label: 'Hallenvolleyball', icon: '🏟️' } };
const PALETTE = ['#1a7f99', '#e07a1f', '#7b4bb7', '#2e8b57', '#c0392b', '#b8860b', '#3a6ea5', '#d6336c'];
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const wdOf = (s) => (parse(s).getDay() + 6) % 7;
const mondayOf = (s) => addDays(s, -wdOf(s));
const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
let kalMode = 'monat', kalDay = null, kalArgSeen = null;
const ensureK = () => { state.plans = state.plans || []; state.groups = state.groups || []; state.trainers = state.trainers || []; state.subs = state.subs || []; state.hiddenOcc = state.hiddenOcc || {}; };
function groupColor(name) {
  ensureK();
  const g = state.groups.find((x) => x.name === name);
  if (g && g.color) return g.color;
  let h = 0; for (const c of String(name || 'x')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/* ---------------- Termine im Zeitraum ---------------- */
const MY = ['angemeldet', 'bestaetigt'];
function trainingOcc(from, to) {
  ensureK();
  const out = [];
  for (const p of state.plans) {
    const add = (date) => out.push({ id: `tp-${p.id}@${date}`, kind: 'training', plan: p, date, s: toMin(p.start), e: toMin(p.end), allDay: false,
      title: p.group || (p.cat === 'halle' ? 'Hallentraining' : 'Beachtraining'), loc: p.place || '', color: groupColor(p.group), cat: p.cat });
    if (!p.repeat || p.repeat === 'none') { if (p.date >= from && p.date <= to) add(p.date); continue; }
    const step = p.repeat === 'biweekly' ? 14 : 7;
    let d = p.date;
    if (d < from) d = addDays(d, Math.floor(daysBetween(d, from) / step) * step);
    for (let i = 0; i < 400 && d <= to; i++, d = addDays(d, step)) {
      if (d < p.date || d < from) continue;
      if (p.until && d > p.until) break;
      if ((p.skip || []).includes(d)) continue;
      add(d);
    }
  }
  return out;
}
function tournamentOcc(from, to) {
  const out = [];
  for (const t of tournaments()) {
    const e = state.entries[t.id] || {};
    if (!MY.includes(e.status) || t.end < from || t.date > to) continue;
    for (let d = t.date < from ? from : t.date, i = 0; d <= t.end && d <= to && i < 10; d = addDays(d, 1), i++) {
      out.push({ id: `tu-${t.id}@${d}`, kind: 'turnier', t, date: d, s: t.time && d === t.date ? toMin(t.time) : 0, e: 1440, allDay: true, title: `🏐 ${tTitle(t)}`, loc: t.city, color: '#f0a202' });
    }
  }
  return out;
}
function subOcc(from, to) {
  ensureK();
  const out = [];
  for (const sub of state.subs) {
    if (sub.off) continue;
    for (const o of sub.occ || []) {
      const sd = new Date(o.s), ed = new Date(o.e - 1);
      const first = iso(sd), last = iso(ed);
      if (last < from || first > to) continue;
      if (state.hiddenOcc[`${sub.id}:${o.uid}:${o.s}`]) continue;
      for (let d = first < from ? from : first, i = 0; d <= last && d <= to && i < 14; d = addDays(d, 1), i++) {
        const allDay = o.allDay || (d !== first && d !== last);
        out.push({ id: `ab-${sub.id}:${o.uid}:${o.s}@${d}`, kind: 'abo', sub, o, date: d, allDay, s: allDay ? 0 : d === first ? sd.getHours() * 60 + sd.getMinutes() : 0,
          e: allDay ? 1440 : d === last ? new Date(o.e).getHours() * 60 + new Date(o.e).getMinutes() || 1440 : 1440, title: o.title, loc: o.loc, color: sub.color || (sub.cat === 'halle' ? '#7b4bb7' : '#3a6ea5'), cat: sub.cat });
      }
    }
  }
  return out;
}
function kalOcc(from, to) {
  return [...tournamentOcc(from, to), ...trainingOcc(from, to), ...subOcc(from, to)].sort((a, b) => a.date.localeCompare(b.date) || (b.allDay - a.allDay) || a.s - b.s);
}
/* Überschneidungen: Training/Abo-Termin am Turniertag, zwei Turniere am selben Tag, Trainings, die sich zeitlich überlappen */
function conflicts(list) {
  const byDay = {}, map = new Map();
  for (const o of list) (byDay[o.date] = byDay[o.date] || []).push(o);
  for (const [d, items] of Object.entries(byDay)) {
    const tu = items.filter((o) => o.kind === 'turnier');
    const other = items.filter((o) => o.kind !== 'turnier');
    if (tu.length > 1) tu.forEach((o) => map.set(o.id, `${tu.length} Turniere am selben Tag`));
    if (tu.length) other.forEach((o) => map.set(o.id, `Turniertag: ${tu[0].t ? tTitle(tu[0].t) : ''}`));
    const timed = other.filter((o) => !o.allDay).sort((a, b) => a.s - b.s);
    for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length && timed[j].s < timed[i].e; j++) { map.set(timed[i].id, `Überschneidung mit ${timed[j].title}`); map.set(timed[j].id, `Überschneidung mit ${timed[i].title}`); }
  }
  return map;
}
const timeTxt = (o) => (o.allDay ? (o.kind === 'turnier' && o.s ? `ab ${fromMin(o.s)}` : 'ganztägig') : `${fromMin(o.s)}–${o.e >= 1440 ? '24:00' : fromMin(o.e)}`);

/* ---------------- Kalender-Ansicht ---------------- */
function occRow(o, conf) {
  const c = conf.get(o.id);
  const sub = o.kind === 'training' ? [KCAT[o.cat] ? KCAT[o.cat].icon + ' ' + KCAT[o.cat].label : '', o.loc, o.plan.trainer && '👤 ' + o.plan.trainer].filter(Boolean).join(' · ')
    : o.kind === 'turnier' ? [o.t.cat, seriesTxt(o.t.series), o.loc].filter(Boolean).join(' · ') : [o.sub.name, o.loc].filter(Boolean).join(' · ');
  return `<button class="occ" data-occ="${esc(o.id)}" style="--c:${o.color}"><span class="occ-t">${esc(timeTxt(o))}</span><span class="occ-b"><b>${esc(o.title)}</b><small>${esc(sub)}</small>${c ? `<small class="warn">⚠️ ${esc(c)}</small>` : ''}</span></button>`;
}
function viewKal(arg) {
  ensureK();
  const t0 = today();
  if (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg !== kalArgSeen) { kalDay = arg; kalArgSeen = arg; }
  kalDay = kalDay || t0;
  const head = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:6px 0">📅 Kalender</h1>
      <span style="display:flex;gap:6px"><a class="icon-btn" href="#/plan" aria-label="Training eintragen">＋</a><button class="icon-btn" data-action="ics-all" aria-label="Kalender exportieren">⤓</button><a class="icon-btn" href="#/abos" aria-label="Kalender-Einstellungen">⚙️</a></span></div>
    <div class="seg" role="group" aria-label="Ansicht"><button data-kmode="monat" aria-pressed="${kalMode === 'monat'}">Monat</button><button data-kmode="woche" aria-pressed="${kalMode === 'woche'}">Woche</button></div>`;
  const legend = `<div class="legend" style="margin:8px 0"><span><i style="background:#f0a202"></i>Turnier</span>${state.groups.map((g) => `<span><i style="background:${g.color}"></i>${esc(g.name)}</span>`).join('')}${state.subs.filter((s) => !s.off).map((s) => `<span><i style="background:${s.color || '#3a6ea5'}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  return head + (kalMode === 'woche' ? weekView(mondayOf(kalDay)) : monthView(kalDay.slice(0, 7))) + legend +
    `${!state.plans.length ? `<section class="card small"><b>Noch keine Trainingstermine.</b> Trag dein Training ein (auch wöchentlich wiederkehrend) oder abonniere den Kalender deines Vereins, z. B. aus SpielerPlus. <div class="btn-row" style="margin-top:8px"><a class="btn btn-primary btn-sm" href="#/plan">＋ Training</a><a class="btn btn-sm" href="#/abos">🔗 Kalender abonnieren</a></div></section>` : ''}`;
}
function monthView(ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`, last = iso(new Date(y, m, 0));
  const start = mondayOf(first), end = addDays(mondayOf(last), 6);
  const list = kalOcc(start, end), conf = conflicts(list);
  const prev = iso(new Date(y, m - 2, 1)), next = iso(new Date(y, m, 1)), t0 = today();
  let cells = WD.map((w) => `<div class="m-wd">${w}</div>`).join('');
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const items = list.filter((o) => o.date === d);
    cells += `<button class="m-cell ${d.slice(0, 7) !== ym ? 'other' : ''} ${d === t0 ? 'today' : ''} ${d === kalDay ? 'sel' : ''}" data-kday="${d}" aria-label="${esc(fmtDate(d))}: ${items.length} Termine">
      <span class="m-num">${parse(d).getDate()}${items.some((o) => conf.has(o.id)) ? '<span class="m-warn">!</span>' : ''}</span>
      <span class="m-dots">${items.slice(0, 4).map((o) => `<i style="background:${o.color}" class="${o.kind === 'turnier' ? 'big' : ''}"></i>`).join('')}</span></button>`;
  }
  const dayItems = list.filter((o) => o.date === kalDay);
  return `<div class="cal-nav"><button class="icon-btn" data-kday="${prev}" aria-label="Vorheriger Monat">‹</button><b>${parse(first).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</b><button class="icon-btn" data-kday="${next}" aria-label="Nächster Monat">›</button></div>
    <div class="month">${cells}</div>
    <h2 class="sec">${esc(fmtDate(kalDay, { weekday: 'long', day: 'numeric', month: 'long' }))}${kalDay !== t0 ? ` <button class="link small" data-kday="${t0}">heute</button>` : ''}</h2>
    <section class="card dayl">${dayItems.length ? dayItems.map((o) => occRow(o, conf)).join('') : '<p class="small muted" style="margin:0">Keine Termine.</p>'}
      <a class="btn btn-sm" href="#/plan?d=${kalDay}" style="margin-top:8px">＋ Training an diesem Tag</a></section>`;
}
function weekView(mon) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const list = kalOcc(mon, days[6]), conf = conflicts(list), t0 = today();
  let sH = 8, eH = 21;
  list.filter((o) => !o.allDay).forEach((o) => { sH = Math.min(sH, Math.floor(o.s / 60)); eH = Math.max(eH, Math.ceil(o.e / 60)); });
  eH = Math.min(24, Math.max(eH, sH + 1));
  const PX = 0.75, H = (eH - sH) * 60 * PX;
  const col = (d) => {
    const items = list.filter((o) => o.date === d && !o.allDay);
    const lanes = []; const placed = items.map((o) => { let l = lanes.findIndex((end) => end <= o.s); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = o.e; return { o, l }; });
    const n = Math.max(1, lanes.length);
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    return `<div class="w-col ${d === t0 ? 'today' : ''}" style="height:${H}px" data-wday="${d}">${placed.map(({ o, l }) => `<button class="w-ev ${conf.has(o.id) ? 'conflict' : ''}" data-occ="${esc(o.id)}" style="--c:${o.color};top:${(o.s - sH * 60) * PX}px;height:${Math.max(18, (Math.min(o.e, eH * 60) - o.s) * PX - 2)}px;left:calc(${l * 100 / n}% + 1px);width:calc(${100 / n}% - 3px)"><b>${esc(o.title)}</b><span>${fromMin(o.s)}${o.loc ? ' · ' + esc(o.loc) : ''}</span></button>`).join('')}
      ${d === t0 && nowMin >= sH * 60 && nowMin <= eH * 60 ? `<i class="now" style="top:${(nowMin - sH * 60) * PX}px"></i>` : ''}</div>`;
  };
  const allDay = days.some((d) => list.some((o) => o.date === d && o.allDay));
  return `<div class="cal-nav"><button class="icon-btn" data-kday="${addDays(mon, -7)}" aria-label="Vorherige Woche">‹</button><b>KW ${kw(mon)} · ${fmtDate(mon, { day: 'numeric', month: 'short' })} – ${fmtDate(days[6], { day: 'numeric', month: 'short' })}</b><button class="icon-btn" data-kday="${addDays(mon, 7)}" aria-label="Nächste Woche">›</button></div>
    <div class="wgrid"><div class="w-head"><span></span>${days.map((d) => `<button class="${d === t0 ? 'today' : ''}" data-kday="${d}" data-kmode2="monat"><small>${WD[wdOf(d)]}</small><b>${parse(d).getDate()}</b></button>`).join('')}</div>
      ${allDay ? `<div class="w-all"><span class="small muted">ganzt.</span>${days.map((d) => `<div>${list.filter((o) => o.date === d && o.allDay).map((o) => `<button class="w-ad" data-occ="${esc(o.id)}" style="--c:${o.color}">${esc(o.title.replace('🏐 ', ''))}</button>`).join('')}</div>`).join('')}</div>` : ''}
      <div class="w-body"><div class="w-times" style="height:${H}px">${Array.from({ length: eH - sH }, (_, i) => `<span style="top:${i * 60 * PX}px">${pad(sH + i)}</span>`).join('')}</div>${days.map(col).join('')}</div></div>`;
}
function kalAfter() { /* Platz für spätere Erweiterungen (z. B. zur aktuellen Uhrzeit scrollen) */ }
function occById(id) {
  const date = id.split('@').pop();
  return kalOcc(date, date).find((o) => o.id === id);
}
function occDialog(id) {
  const o = occById(id);
  if (!o) return;
  const conf = conflicts(kalOcc(o.date, o.date)).get(o.id);
  const dlg = $('dlg');
  let body = '';
  if (o.kind === 'training') {
    const p = o.plan, tr = state.trainers.find((x) => x.name === p.trainer);
    body = `<dl class="kv"><dt>Kategorie</dt><dd>${KCAT[p.cat] ? KCAT[p.cat].icon + ' ' + KCAT[p.cat].label : '–'}</dd>${p.group ? `<dt>Gruppe</dt><dd>${esc(p.group)}</dd>` : ''}${p.place ? `<dt>Ort</dt><dd>${esc(p.place)}<br><a href="https://maps.apple.com/?q=${encodeURIComponent(p.place)}" target="_blank" rel="noopener">🗺️ Karte</a></dd>` : ''}
      ${p.trainer ? `<dt>Trainer·in</dt><dd>${esc(p.trainer)}</dd>` : ''}${p.repeat && p.repeat !== 'none' ? `<dt>Wiederholung</dt><dd>${p.repeat === 'weekly' ? 'jede Woche' : 'alle 2 Wochen'}${p.until ? ` bis ${fmtDate(p.until)}` : ''}</dd>` : ''}${p.note ? `<dt>Notiz</dt><dd>${esc(p.note)}</dd>` : ''}</dl>
      ${tr && (tr.phone || tr.email) ? `<div class="btn-row" style="margin-top:10px">${tr.phone ? `<a class="btn btn-sm" href="tel:${esc(tr.phone.replace(/[^\d+]/g, ''))}">📞 Anrufen</a><a class="btn btn-sm" href="sms:${esc(tr.phone.replace(/[^\d+]/g, ''))}&body=${encodeURIComponent(`Hallo ${tr.name}, ich kann am ${fmtDate(o.date, { weekday: 'long', day: 'numeric', month: 'long' })} leider nicht zum Training kommen.`)}">💬 Absage</a>` : ''}${tr.email ? `<a class="btn btn-sm" href="mailto:${esc(tr.email)}?subject=${encodeURIComponent('Training ' + fmtDate(o.date))}">✉️ E-Mail</a>` : ''}</div>` : ''}
      <div class="btn-row" style="margin-top:10px">${p.repeat && p.repeat !== 'none' ? `<button class="btn btn-sm" data-skip="${esc(o.id)}">Nur diesen Termin ausfallen lassen</button>` : ''}<button class="btn btn-sm" data-log="${esc(o.id)}">✓ War da – ins Trainingsprotokoll</button><a class="btn btn-sm" href="#/plan/${encodeURIComponent(p.id)}" data-close>✏️ Bearbeiten</a></div>`;
  } else if (o.kind === 'turnier') {
    body = `<p>${esc(o.t.cat)} · ${esc(seriesTxt(o.t.series))} · ${esc(o.t.city || '')}</p><a class="btn btn-primary btn-sm" href="#/t/${encodeURIComponent(o.t.id)}" data-close>Zum Turnier</a>`;
  } else {
    body = `<p class="small muted">Aus dem abonnierten Kalender „${esc(o.sub.name)}“</p>${o.loc ? `<p>📍 ${esc(o.loc)}</p>` : ''}${o.o.desc ? `<p class="small" style="white-space:pre-wrap">${esc(o.o.desc)}</p>` : ''}
      <div class="btn-row"><button class="btn btn-sm" data-log="${esc(o.id)}">✓ War da – ins Trainingsprotokoll</button><button class="btn btn-sm" data-hideocc="${esc(`${o.sub.id}:${o.o.uid}:${o.o.s}`)}">Ausblenden</button></div>`;
  }
  dlg.innerHTML = `<div class="d-head" style="border-left:6px solid ${o.color};padding-left:10px"><div><h2>${esc(o.title)}</h2><p class="small muted" style="margin:2px 0 0">${esc(fmtDate(o.date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${esc(timeTxt(o))}</p></div><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    ${conf ? `<p class="small" style="color:var(--red)">⚠️ ${esc(conf)}${o.kind !== 'turnier' && /Turniertag/.test(conf) && o.kind === 'training' && o.plan.repeat !== 'none' ? ' – Training ausfallen lassen?' : ''}</p>` : ''}${body}`;
  dlg.showModal();
}

/* ---------------- Training eintragen ---------------- */
function viewPlanForm(id) {
  ensureK();
  const qd = (location.hash.match(/[?&]d=(\d{4}-\d{2}-\d{2})/) || [])[1];
  const p = state.plans.find((x) => x.id === id) || { cat: (+today().slice(5, 7) >= 10 || +today().slice(5, 7) <= 3) ? 'halle' : 'beach', group: '', trainer: '', place: '', date: qd || today(), start: '18:00', end: '20:00', repeat: 'weekly', until: '', note: '', skip: [] };
  const places = [...new Set(state.plans.map((x) => x.place).filter(Boolean))];
  return `<a class="back" href="#/kalender">‹ Kalender</a><h1>${state.plans.some((x) => x.id === id) ? 'Training bearbeiten' : 'Training eintragen'}</h1>
    <form id="planForm" class="card" data-id="${esc(id || '')}">
      <div class="seg" role="group" aria-label="Kategorie">${Object.entries(KCAT).map(([k, c]) => `<button type="button" data-pcat="${k}" aria-pressed="${p.cat === k}">${c.icon} ${c.label}</button>`).join('')}</div><input type="hidden" name="cat" value="${p.cat}">
      <div class="grid2"><label class="field">Trainingsgruppe<input name="group" value="${esc(p.group)}" list="grpList" placeholder="z. B. Damen 1"></label><label class="field">Trainer·in<input name="trainer" value="${esc(p.trainer)}" list="trList"></label></div>
      <datalist id="grpList">${state.groups.map((g) => `<option value="${esc(g.name)}">`).join('')}</datalist><datalist id="trList">${state.trainers.map((t) => `<option value="${esc(t.name)}">`).join('')}</datalist>
      <label class="field">Ort<input name="place" value="${esc(p.place)}" list="plList" placeholder="z. B. Beachanlage Stadtpark"></label><datalist id="plList">${places.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="grid3"><label class="field">Datum${p.repeat !== 'none' ? ' (ab)' : ''}<input type="date" name="date" value="${p.date}" required></label><label class="field">Beginn<input type="time" name="start" value="${p.start}" required></label><label class="field">Ende<input type="time" name="end" value="${p.end}" required></label></div>
      <div class="grid2"><label class="field">Wiederholung<select name="repeat"><option value="none" ${p.repeat === 'none' ? 'selected' : ''}>einmalig</option><option value="weekly" ${p.repeat === 'weekly' ? 'selected' : ''}>jede Woche (${WD[wdOf(p.date)]})</option><option value="biweekly" ${p.repeat === 'biweekly' ? 'selected' : ''}>alle 2 Wochen</option></select></label>
        <label class="field">Bis (optional)<input type="date" name="until" value="${p.until || ''}"></label></div>
      ${(p.skip || []).length ? `<p class="small">Fällt aus am: ${p.skip.slice().sort().map((d) => `<button type="button" class="chip" data-unskip="${d}">${fmtDate(d, { day: 'numeric', month: 'short' })} ✕</button>`).join(' ')}</p>` : ''}
      <label class="field">Notiz<textarea name="note" rows="2" class="inp">${esc(p.note || '')}</textarea></label>
      <div class="btn-row"><button class="btn btn-primary">Speichern</button>${state.plans.some((x) => x.id === id) ? '<button type="button" class="btn btn-danger" data-action="plan-del">Löschen</button>' : ''}</div>
    </form>
    <p class="small muted">Gruppen (mit Farbe) und Trainer·innen (mit Telefon und E-Mail) verwaltest du unter <a href="#/abos">Kalender-Einstellungen</a>.</p>`;
}

/* ---------------- Kalender-Einstellungen: Abos, Gruppen, Trainer·innen ---------------- */
function viewSubs() {
  ensureK();
  return `<a class="back" href="#/kalender">‹ Kalender</a><h1>⚙️ Kalender-Einstellungen</h1>
    <section class="card"><h2>🔗 Kalender abonnieren</h2>
      <p class="small muted">Trainings- und Vereinstermine aus einem Kalender-Abo übernehmen, z. B. aus <b>SpielerPlus</b> (in SpielerPlus unter Termine → „Kalender abonnieren“ bzw. „Export“ den iCal-Link kopieren), Google Kalender oder der Vereinsseite. Der Abruf läuft über den Beach-Dienst; ohne Dienst lässt sich eine .ics-Datei importieren.</p>
      ${state.subs.map((s) => `<div class="member"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b><i class="dot" style="background:${s.color || '#3a6ea5'}"></i>${esc(s.name)}</b><label class="small"><input type="checkbox" data-subon="${s.id}" ${s.off ? '' : 'checked'}> sichtbar</label></div>
        <small class="muted">${(s.occ || []).length} Termine · ${KCAT[s.cat] ? KCAT[s.cat].label : 'Sonstiges'}${s.lastSync ? ` · aktualisiert ${new Date(s.lastSync).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}${s.url ? '' : ' · importierte Datei'}</small>${s.error ? `<br><small style="color:var(--red)">⚠️ ${esc(s.error)}</small>` : ''}
        <div class="btn-row" style="margin-top:6px">${s.url ? `<button class="btn btn-sm" data-subsync="${s.id}">⟳</button>` : ''}<button class="btn btn-sm btn-danger" data-subdel="${s.id}">Entfernen</button></div></div>`).join('')}
      <form id="subForm" style="margin-top:10px"><div class="grid2"><label class="field">Name<input name="name" required placeholder="z. B. SpielerPlus Verein"></label><label class="field">Kategorie<select name="cat"><option value="beach">🏖️ Beachvolleyball</option><option value="halle">🏟️ Hallenvolleyball</option></select></label></div>
        <label class="field">Abo-Link (https:// oder webcal://)<input name="url" type="url" placeholder="https://…/kalender.ics" inputmode="url"></label>
        <div class="btn-row"><button class="btn btn-primary">Abonnieren</button><label class="btn">.ics-Datei importieren<input type="file" id="icsIn" accept=".ics,text/calendar" hidden></label></div></form>
    </section>
    <section class="card"><h2>👥 Trainingsgruppen</h2>
      ${state.groups.map((g) => `<div class="goalrow"><input type="color" value="${g.color}" data-gcolor="${esc(g.name)}" aria-label="Farbe ${esc(g.name)}" class="swatch"><span><b>${esc(g.name)}</b></span><button class="icon-btn" data-gdel="${esc(g.name)}" aria-label="Entfernen">✕</button></div>`).join('') || '<p class="small muted">Gruppen entstehen auch automatisch, wenn du sie beim Training einträgst.</p>'}
      <form id="groupForm" style="display:flex;gap:8px;margin-top:8px"><input class="inp" name="name" placeholder="Neue Gruppe" required style="margin:0"><button class="btn btn-primary">＋</button></form></section>
    <section class="card"><h2>👤 Trainer·innen</h2>
      ${state.trainers.map((t) => `<div class="member"><b>${esc(t.name)}</b><br><small class="muted">${[t.phone && '📞 ' + esc(t.phone), t.email && '✉️ ' + esc(t.email)].filter(Boolean).join(' · ') || 'ohne Kontakt'}</small> <button class="link small" data-tredit="${esc(t.name)}">bearbeiten</button> · <button class="link small" data-trdel="${esc(t.name)}">entfernen</button></div>`).join('')}
      <form id="trainerForm" style="margin-top:8px"><div class="grid2"><label class="field">Name<input name="name" required></label><label class="field">Telefon<input name="phone" type="tel" inputmode="tel"></label></div><label class="field">E-Mail<input name="email" type="email" inputmode="email"></label><button class="btn btn-primary btn-sm">Speichern</button></form></section>`;
}
async function fetchIcsText(url) {
  const target = url.trim().replace(/^webcal:\/\//i, 'https://');
  const tries = svc() ? [`${svc()}/ics?url=${encodeURIComponent(target)}`, target] : [target];
  let err;
  for (const u of tries) {
    try { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error('Fehler ' + r.status); const t = await r.text(); if (!/BEGIN:VCALENDAR/i.test(t)) throw new Error('Unter dem Link liegt kein Kalender.'); return t; } catch (e) { err = e; }
  }
  throw new Error(err instanceof TypeError ? (svc() ? 'Abruf fehlgeschlagen – Link prüfen.' : 'Abruf nur über den Beach-Dienst möglich (Einstellungen) oder per .ics-Datei.') : err.message);
}
function applyIcs(sub, text) {
  const from = new Date(); from.setDate(from.getDate() - 60);
  const to = new Date(); to.setDate(to.getDate() + 300);
  sub.occ = ICS.expand(ICS.parse(text), from, to).slice(0, 1500).map((o) => ({ uid: o.uid, title: o.title, loc: o.loc, desc: (o.desc || '').slice(0, 400), s: o.s, e: o.e, allDay: o.allDay }));
  sub.lastSync = Date.now(); sub.error = '';
}
async function syncSub(sub) { if (!sub.url) return; try { applyIcs(sub, await fetchIcsText(sub.url)); } catch (e) { sub.error = e.message; } save(false); }
let subsBusy = false;
async function syncSubs(force) {
  ensureK();
  if (subsBusy || navigator.onLine === false) return;
  const due = state.subs.filter((s) => s.url && (force || !s.lastSync || Date.now() - s.lastSync > 6 * 36e5));
  if (!due.length) return;
  subsBusy = true; await Promise.all(due.map(syncSub)); subsBusy = false;
  if (/^#\/(kalender|abos|heute)/.test(location.hash)) route(true);
}

/* ---------------- Export des ganzen Kalenders ---------------- */
function exportAll() {
  const from = addDays(today(), -7), to = addDays(today(), 180);
  const list = kalOcc(from, to).filter((o) => o.kind !== 'turnier');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const dt = (d, m) => `${d.replace(/-/g, '')}T${pad(Math.floor(m / 60) % 24)}${pad(m % 60)}00`;
  const L = icsFor(tournaments().filter((t) => MY.includes((state.entries[t.id] || {}).status) && t.end >= from)).split('\r\n').filter((l) => l !== 'END:VCALENDAR');
  for (const o of list) {
    const sub = o.kind === 'training' ? [KCAT[o.cat] && KCAT[o.cat].label, o.plan.trainer && 'Trainer·in: ' + o.plan.trainer, o.plan.note].filter(Boolean).join('\n') : (o.sub ? o.sub.name : '');
    L.push('BEGIN:VEVENT', `UID:beach-${o.id.replace(/[^\w@.-]/g, '')}@btv`, `DTSTAMP:${stamp}`,
      ...(o.allDay ? [`DTSTART;VALUE=DATE:${o.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(o.date, 1).replace(/-/g, '')}`] : [`DTSTART:${dt(o.date, o.s)}`, `DTEND:${dt(o.date, Math.min(o.e, 1439))}`]),
      `SUMMARY:${icsEsc((o.kind === 'training' ? (o.cat === 'halle' ? '🏟️ ' : '🏖️ ') : '') + o.title)}`, `LOCATION:${icsEsc(o.loc || '')}`, `DESCRIPTION:${icsEsc(sub)}`,
      ...(o.allDay ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT1H', `DESCRIPTION:${icsEsc(o.title)}`, 'END:VALARM']), 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  download('beachplaner-kalender.ics', L.join('\r\n'), 'text/calendar');
  toast('Kalender exportiert (Turniere und Training der nächsten 6 Monate)');
}

/* ---------------- Heute ---------------- */
function viewToday() {
  ensureK();
  const t0 = today(), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  const h = now.getHours();
  const myT = tournaments().filter((t) => MY.includes((state.entries[t.id] || {}).status) && t.end >= t0);
  const nextT = myT[0];
  const tr = kalOcc(t0, addDays(t0, 14)).filter((o) => o.kind !== 'turnier' && (o.date > t0 || o.e > nowMin));
  const nextTr = tr[0];
  const weekEnd = addDays(t0, 7);
  const dls = tournaments().filter((t) => t.deadline && t.deadline >= t0 && t.deadline <= weekEnd && !MY.includes((state.entries[t.id] || {}).status) && ((state.entries[t.id] || {}).fav || (state.entries[t.id] || {}).status === 'interessiert'));
  const conf = conflicts(kalOcc(t0, addDays(t0, 30)));
  const confList = kalOcc(t0, addDays(t0, 30)).filter((o) => conf.has(o.id) && o.kind !== 'turnier');
  const days = nextT ? daysBetween(t0, nextT.date) : null;
  return `<p class="hello">${h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'}${state.settings.name ? ', ' + esc(state.settings.name.split(' ')[0]) : ''}! 🏐</p>
    ${nextT ? `<a class="card next-t" href="#/t/${encodeURIComponent(nextT.id)}" style="--c:${catColor(nextT)}"><p class="eyebrow">Nächstes Turnier</p><h2>${esc(tTitle(nextT))}</h2>
        <p class="small muted" style="margin:0">${fmtDate(nextT.date, { weekday: 'long', day: 'numeric', month: 'long' })}${nextT.time ? `, ${nextT.time} Uhr` : ''} · ${esc(nextT.cat)} ${esc(seriesTxt(nextT.series))}${(state.entries[nextT.id] || {}).partner ? ' · mit ' + esc(state.entries[nextT.id].partner) : ''}</p>
        <div class="countdown"><b>${days === 0 ? 'Heute!' : days === 1 ? 'Morgen' : days}</b>${days > 1 ? '<span>Tage</span>' : ''}</div></a>
      ${days <= 15 ? '<section class="card" id="wxCard"><h2>🌤️ Wetter</h2><p class="small muted">Wird geladen …</p></section>' : ''}`
    : `<section class="card"><p class="eyebrow">Nächstes Turnier</p><p class="small muted" style="margin:0 0 8px">Du bist gerade für kein Turnier angemeldet.</p><a class="btn btn-primary btn-sm" href="#/turniere">🏐 Turniere ansehen</a></section>`}
    ${nextTr ? `<button class="card next-tr" data-occ="${esc(nextTr.id)}" style="--c:${nextTr.color}"><p class="eyebrow">Nächstes Training</p><h2>${esc(nextTr.title)}</h2><p class="small muted" style="margin:0">${nextTr.date === t0 ? 'Heute' : nextTr.date === addDays(t0, 1) ? 'Morgen' : fmtDate(nextTr.date, { weekday: 'long', day: 'numeric', month: 'short' })}, ${esc(timeTxt(nextTr))}${nextTr.loc ? ' · ' + esc(nextTr.loc) : ''}</p></button>`
    : `<section class="card small muted">Kein Training in den nächsten zwei Wochen. <a href="#/plan">＋ Training eintragen</a></section>`}
    ${dls.length ? `<section class="card warnbox"><h2>📝 Meldeschluss diese Woche</h2>${dls.map((t) => `<a class="r-line" href="#/t/${encodeURIComponent(t.id)}"><span>${esc(tTitle(t))}<small>${esc(t.cat)} ${esc(seriesTxt(t.series))} · ${fmtDate(t.date, { day: 'numeric', month: 'short' })}</small></span><b>${fmtDate(t.deadline, { weekday: 'short', day: 'numeric', month: 'short' })}</b></a>`).join('')}</section>` : ''}
    ${confList.length ? `<section class="card warnbox"><h2>⚠️ Überschneidungen</h2>${confList.slice(0, 5).map((o) => `<button class="r-line" data-occ="${esc(o.id)}"><span>${esc(o.title)}<small>${fmtDate(o.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${esc(conf.get(o.id))}</small></span><b>›</b></button>`).join('')}</section>` : ''}
    <h2 class="sec">Die nächsten Tage <a href="#/kalender" class="small">Kalender ›</a></h2>
    <section class="card dayl">${kalOcc(t0, addDays(t0, 6)).filter((o) => o.date > t0 || o.allDay || o.e > nowMin).slice(0, 8).map((o) => `${occRow(o, conf).replace('<span class="occ-t">', `<span class="occ-t"><small>${o.date === t0 ? 'heute' : WD[wdOf(o.date)]}</small><br>`)}`).join('') || '<p class="small muted" style="margin:0">Keine Termine in den nächsten 7 Tagen.</p>'}</section>
    ${state.push && state.push.on ? '' : `<p class="small muted center">Tipp: <a href="#/einstellungen">Push-Erinnerungen</a> für Meldeschluss, Turniere und Training einschalten.</p>`}`;
}
function todayAfter() {
  const t0 = today();
  const nextT = tournaments().find((t) => MY.includes((state.entries[t.id] || {}).status) && t.end >= t0);
  if (nextT && $('wxCard')) loadWeather(nextT);
}

/* ---------------- Push-Erinnerungen ---------------- */
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
/* Schlüsselpaar für den Beach-Dienst erzeugen (bleibt auf dem Gerät; der private Teil kommt nur in Cloudflare) */
async function makeVapid() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const raw = await crypto.subtle.exportKey('raw', kp.publicKey);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub: b64u(raw), priv: jwk.d };
}
function pushReminders() {
  const t0 = today(), end = addDays(t0, 14), rd = state.settings.remindDays || 3;
  const at = (d, hm) => new Date(`${d}T${hm}:00`).toISOString();
  const out = [];
  for (const t of tournaments()) {
    const e = state.entries[t.id] || {};
    if (t.deadline && !MY.includes(e.status) && (e.fav || e.status === 'interessiert')) {
      const d = addDays(t.deadline, -rd);
      if (d >= t0 && d <= end) out.push({ key: `ms-${t.id}`, at: at(d, '09:00'), title: '📝 Meldeschluss in ' + rd + ' Tagen', body: `${tTitle(t)} (${t.cat} ${seriesTxt(t.series)}) – Meldeschluss ${fmtDate(t.deadline, { weekday: 'short', day: 'numeric', month: 'short' })}`, url: `#/t/${encodeURIComponent(t.id)}` });
    }
    if (MY.includes(e.status) && t.date > t0 && t.date <= end) out.push({ key: `tu-${t.id}`, at: at(addDays(t.date, -1), '18:00'), title: '🏐 Morgen Turnier', body: `${tTitle(t)}${t.time ? ' ab ' + t.time + ' Uhr' : ''}${t.city ? ' in ' + t.city : ''}. Packliste checken!`, url: `#/t/${encodeURIComponent(t.id)}` });
  }
  for (const o of kalOcc(t0, end).filter((x) => x.kind !== 'turnier' && !x.allDay)) {
    const when = new Date(`${o.date}T${fromMin(o.s)}:00`); when.setMinutes(when.getMinutes() - 120);
    if (when > new Date()) out.push({ key: `tr-${o.id}`.slice(0, 80), at: when.toISOString(), title: `${o.cat === 'halle' ? '🏟️' : '🏖️'} Training um ${fromMin(o.s)}`, body: `${o.title}${o.loc ? ' · ' + o.loc : ''}`, url: '#/kalender' });
  }
  return out.slice(0, 80);
}
async function pushSync() {
  if (!state.push || !state.push.on || !svc()) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await svcPost('/push/subscribe', { id: state.push.id, sub: sub.toJSON(), reminders: pushReminders() });
    const c = await caches.open('beach-config'); await c.put('push-config', new Response(JSON.stringify({ svc: svc(), id: state.push.id })));
    state.push.synced = Date.now(); localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* später erneut */ }
}
let pushTimer = null;
function schedulePushSync() { clearTimeout(pushTimer); pushTimer = setTimeout(pushSync, 5000); }
async function enablePush() {
  if (!svc()) { toast('Zuerst den Beach-Dienst einrichten'); return; }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    toast(isIOS && !isStandalone ? 'Auf dem iPhone: App erst zum Home-Bildschirm hinzufügen und von dort öffnen' : 'Dieser Browser unterstützt keine Push-Nachrichten'); return;
  }
  let key;
  try { key = (await svcGet('/push/vapid')).key; } catch { toast('Im Beach-Dienst fehlen noch die Push-Schlüssel (siehe unten)'); return; }
  if ((await Notification.requestPermission()) !== 'granted') { toast('Benachrichtigungen wurden nicht erlaubt'); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(key) });
    state.push = { on: true, id: (state.push && state.push.id) || (uid() + uid()).replace(/[^\w]/g, '').slice(0, 24) };
    save(false); await pushSync();
    toast('Push-Erinnerungen sind an 🔔'); route(true);
  } catch { toast('Push konnte nicht eingerichtet werden'); }
}
async function disablePush() {
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch { /* egal */ }
  state.push = { ...(state.push || {}), on: false }; save(false); route(true); toast('Push-Erinnerungen sind aus');
}
function pushCard() {
  const on = state.push && state.push.on;
  return `<section class="card"><h2>🔔 Push-Erinnerungen</h2>
    <p class="small muted">Meldeschluss gemerkter Turniere (${state.settings.remindDays || 3} Tage vorher, 9 Uhr), Vorabend vor deinen Turnieren (18 Uhr) und 2 Stunden vor jedem Training. Läuft über den Beach-Dienst. Auf dem iPhone nur mit installierter App (Home-Bildschirm, ab iOS 16.4).</p>
    ${on ? `<p class="small"><b>✓ Eingeschaltet</b>${state.push.synced ? ` · zuletzt abgeglichen ${new Date(state.push.synced).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</p><div class="btn-row"><button class="btn btn-sm" data-action="push-test">Test-Nachricht</button><button class="btn btn-sm" data-action="push-off">Ausschalten</button></div>`
      : `<button class="btn btn-primary btn-block" data-action="push-on">Push-Erinnerungen einschalten</button>`}
    <details style="margin-top:10px"><summary class="small">Push-Schlüssel für den Beach-Dienst erzeugen (einmalig)</summary>
      <p class="small muted">Erzeugt ein Schlüsselpaar direkt auf diesem Gerät. Trage beide Werte im Cloudflare-Worker ein (Anleitung im PDF, Schritt 4e): <span class="mono">VAPID_PUBLIC</span> als Text, <span class="mono">VAPID_PRIVATE</span> als Geheimnis.</p>
      <button class="btn btn-sm" data-action="vapid">🔑 Schlüssel erzeugen</button><div id="vapidOut"></div></details></section>`;
}

/* ---------------- Ereignisse (Ansicht und Dialog) ---------------- */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  ensureK();
  if (t.dataset.kmode) { kalMode = t.dataset.kmode; route(true); return; }
  if (t.dataset.kday) { kalDay = t.dataset.kday; if (t.dataset.kmode2) kalMode = 'monat'; route(true); return; }
  if (t.dataset.occ) { e.preventDefault(); occDialog(t.dataset.occ); return; }
  if (t.dataset.skip) { const o = occById(t.dataset.skip); if (o && o.plan) { o.plan.skip = [...new Set([...(o.plan.skip || []), o.date])]; save(); $('dlg').close(); route(true); toast('Dieser Termin fällt aus'); } return; }
  if (t.dataset.log) {
    const o = occById(t.dataset.log); if (!o) return;
    const min = o.allDay ? 90 : Math.max(15, o.e - o.s);
    state.training.push({ id: uid(), date: o.date, type: o.cat === 'halle' ? 'technik' : 'technik', min, rpe: null, ex: [], note: `${o.title}${o.loc ? ' · ' + o.loc : ''}${o.cat === 'halle' ? ' (Halle)' : ''}`, done: true, ref: o.id });
    save(false); $('dlg').close(); toast('Ins Trainingsprotokoll übernommen 💪'); return;
  }
  if (t.dataset.hideocc) { state.hiddenOcc[t.dataset.hideocc] = true; save(false); $('dlg').close(); route(true); return; }
  if (t.dataset.pcat) { const f = t.closest('form'); f.querySelector('[name=cat]').value = t.dataset.pcat; f.querySelectorAll('[data-pcat]').forEach((b) => b.setAttribute('aria-pressed', b === t)); return; }
  if (t.dataset.unskip) { const id = t.closest('form').dataset.id; const p = state.plans.find((x) => x.id === id); if (p) { p.skip = p.skip.filter((d) => d !== t.dataset.unskip); save(); t.remove(); } return; }
  if (t.dataset.action === 'plan-del') { const id = t.closest('form').dataset.id; if (!confirm('Dieses Training (mit allen Wiederholungen) löschen?')) return; state.plans = state.plans.filter((x) => x.id !== id); save(); location.hash = '#/kalender'; return; }
  if (t.dataset.action === 'ics-all') { exportAll(); return; }
  if (t.dataset.subsync) { const s = state.subs.find((x) => x.id === t.dataset.subsync); t.textContent = '…'; await syncSub(s); route(true); toast(s.error ? 'Aktualisierung fehlgeschlagen' : `${s.occ.length} Termine geladen`); return; }
  if (t.dataset.subdel) { if (confirm('Abo entfernen?')) { state.subs = state.subs.filter((x) => x.id !== t.dataset.subdel); save(false); route(true); } return; }
  if (t.dataset.gdel) { state.groups = state.groups.filter((g) => g.name !== t.dataset.gdel); save(false); route(true); return; }
  if (t.dataset.trdel) { state.trainers = state.trainers.filter((x) => x.name !== t.dataset.trdel); save(false); route(true); return; }
  if (t.dataset.tredit) { const tr = state.trainers.find((x) => x.name === t.dataset.tredit); const f = $('trainerForm'); f.name.value = tr.name; f.phone.value = tr.phone || ''; f.email.value = tr.email || ''; f.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (t.dataset.action === 'push-on') { enablePush(); return; }
  if (t.dataset.action === 'push-off') { disablePush(); return; }
  if (t.dataset.action === 'push-test') { await pushSync(); try { const r = await svcPost('/push/test', { id: state.push.id }); toast(r.ok ? 'Test-Nachricht verschickt' : 'Push-Dienst antwortet mit Fehler ' + r.status); } catch { toast('Test fehlgeschlagen'); } return; }
  if (t.dataset.action === 'vapid') {
    const k = await makeVapid();
    $('vapidOut').innerHTML = `<label class="field">VAPID_PUBLIC (Text)<textarea class="inp mono" rows="2" readonly>${k.pub}</textarea></label><label class="field">VAPID_PRIVATE (Geheimnis)<textarea class="inp mono" rows="1" readonly>${k.priv}</textarea></label><p class="small muted">Beide Werte jetzt in Cloudflare eintragen. Der private Schlüssel wird nirgends gespeichert – bei Verlust einfach neu erzeugen.</p>`;
  }
});
document.addEventListener('submit', async (e) => {
  const fm = e.target;
  if (!['planForm', 'subForm', 'groupForm', 'trainerForm'].includes(fm.id)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  ensureK();
  const fd = new FormData(fm), v = (k) => String(fd.get(k) ?? '').trim();
  if (fm.id === 'planForm') {
    if (toMin(v('end')) <= toMin(v('start'))) { toast('Das Ende muss nach dem Beginn liegen'); return; }
    const id = fm.dataset.id || uid();
    const old = state.plans.find((x) => x.id === id);
    const p = { id, cat: v('cat') || 'beach', group: v('group'), trainer: v('trainer'), place: v('place'), date: v('date'), start: v('start'), end: v('end'), repeat: v('repeat'), until: v('repeat') !== 'none' && v('until') >= v('date') ? v('until') : '', note: v('note'), skip: old ? old.skip || [] : [] };
    if (old) Object.assign(old, p); else state.plans.push(p);
    if (p.group && !state.groups.some((g) => g.name === p.group)) state.groups.push({ name: p.group, color: PALETTE[state.groups.length % PALETTE.length] });
    if (p.trainer && !state.trainers.some((x) => x.name === p.trainer)) state.trainers.push({ name: p.trainer, phone: '', email: '' });
    const clash = kalOcc(p.date, addDays(p.date, 120)).filter((o) => o.kind === 'turnier' && trainingOcc(o.date, o.date).some((x) => x.plan.id === id));
    save(); kalDay = p.date;
    toast(clash.length ? `Gespeichert – ⚠️ ${clash.length}× am Turniertag` : 'Training gespeichert');
    location.hash = '#/kalender'; return;
  }
  if (fm.id === 'subForm') {
    const sub = { id: uid(), name: v('name'), url: v('url'), cat: v('cat'), color: v('cat') === 'halle' ? '#7b4bb7' : '#3a6ea5', occ: [] };
    if (!sub.url) { toast('Bitte einen Abo-Link eintragen oder eine .ics-Datei importieren'); return; }
    state.subs.push(sub); save(false);
    fm.querySelector('.btn-primary').textContent = 'Lädt …';
    await syncSub(sub); route(true);
    toast(sub.error ? 'Abo gespeichert, aber noch nicht geladen: ' + sub.error : `${sub.occ.length} Termine abonniert`); return;
  }
  if (fm.id === 'groupForm') { if (!state.groups.some((g) => g.name === v('name'))) state.groups.push({ name: v('name'), color: PALETTE[state.groups.length % PALETTE.length] }); save(false); route(true); return; }
  if (fm.id === 'trainerForm') {
    const tr = { name: v('name'), phone: v('phone'), email: v('email') };
    const i = state.trainers.findIndex((x) => x.name === tr.name);
    if (i >= 0) state.trainers[i] = tr; else state.trainers.push(tr);
    save(false); toast('Gespeichert'); route(true);
  }
}, true);
document.addEventListener('change', (e) => {
  const t = e.target;
  ensureK();
  if (t.dataset.subon) { const s = state.subs.find((x) => x.id === t.dataset.subon); s.off = !t.checked; save(false); return; }
  if (t.dataset.gcolor) { const g = state.groups.find((x) => x.name === t.dataset.gcolor); g.color = t.value; save(false); return; }
  if (t.name === 'repeat' && t.form && t.form.id === 'planForm') { const lbl = t.form.querySelector('[name=date]').closest('label'); lbl.firstChild.textContent = t.value === 'none' ? 'Datum' : 'Datum (ab)'; return; }
  if (t.id === 'icsIn' && t.files[0]) {
    const f = t.files[0], cat = (t.form && t.form.cat && t.form.cat.value) || 'beach';
    f.text().then((txt) => {
      if (!/BEGIN:VCALENDAR/i.test(txt)) { toast('Das ist keine Kalender-Datei'); return; }
      const sub = { id: uid(), name: f.name.replace(/\.ics$/i, ''), url: '', cat, color: cat === 'halle' ? '#7b4bb7' : '#3a6ea5' };
      applyIcs(sub, txt); state.subs.push(sub); save(false); route(true); toast(`${sub.occ.length} Termine importiert`);
    });
    t.value = '';
  }
});
