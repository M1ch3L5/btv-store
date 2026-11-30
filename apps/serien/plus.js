'use strict';

/* =========================================================
   Serienmarathon – Erweiterungen
   – Serien-Infos von TVmaze nachladen (deutscher Titel, nächste Folge, neue Folgen)
   – Merkliste und Gesamtfortschritt
   – Marathon mit Freunden per Link oder Datei (Plan + Fortschritt)
   – Snack-Rezepte und Serien-Bingo
   Wird vor app.js geladen und nutzt dessen Funktionen erst beim Aufruf.
   ========================================================= */

/* ---------------- TVmaze-Infos ---------------- */
async function refreshInfo(m, force) {
  if (!m.show.tvmaze || navigator.onLine === false) return false;
  if (!force && m.info && Date.now() - m.info.at < 24 * 36e5) return false;
  const id = m.show.tvmaze;
  try {
    const [showRes, akaRes, epRes] = await Promise.all([
      fetch(`${API}/shows/${id}?embed=nextepisode`), fetch(`${API}/shows/${id}/akas`), fetch(`${API}/shows/${id}/episodes`)
    ]);
    if (!showRes.ok) throw new Error();
    const s = await showRes.json();
    const akas = akaRes.ok ? await akaRes.json() : [];
    const de = akas.find((a) => a.country && a.country.code === 'DE') || akas.find((a) => a.country && ['AT', 'CH'].includes(a.country.code));
    const nx = s._embedded && s._embedded.nextepisode;
    const ch = s.webChannel || s.network;
    m.info = {
      at: Date.now(), status: s.status, deTitle: de && de.name !== s.name ? de.name : '',
      channel: ch ? ch.name : '', country: ch && ch.country ? ch.country.name : (ch && s.webChannel ? 'weltweit' : ''),
      official: s.officialSite || '', next: nx ? { s: nx.season, e: nx.number, name: nx.name, date: nx.airdate } : null
    };
    m.show.status = s.status;
    let added = 0;
    if (epRes.ok) {
      const fallback = s.averageRuntime || s.runtime || 45;
      const fresh = (await epRes.json()).filter((e) => e.number);
      const known = new Set(m.episodes.map((e) => e.id));
      for (const e of fresh) if (!known.has(e.id)) { m.episodes.push({ id: e.id, s: e.season, e: e.number, name: e.name || `Folge ${e.number}`, runtime: e.runtime || fallback }); added++; }
      if (added) m.episodes.sort((a, b) => a.s - b.s || a.e - b.e);
    }
    save();
    if (added) toast(`${added} neue ${added === 1 ? 'Folge' : 'Folgen'} gefunden`);
    return true;
  } catch { return false; }
}
const STATUS_DE = { Running: 'läuft noch', Ended: 'abgeschlossen', 'To Be Determined': 'Zukunft offen', 'In Development': 'in Entwicklung' };
function infoCard(m) {
  const i = m.info;
  const s = m.show;
  if (!s.tvmaze) return '';
  if (!i) {
    refreshInfo(m).then((ok) => { if (ok && current === m) route(); });
    return '';
  }
  const fmtD = (d) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  const q = i.deTitle || s.name;
  return `<section class="card info">
      <h2>📡 Wo und wie läuft die Serie?</h2>
      <ul class="facts">
        ${i.deTitle ? `<li><span>Deutscher Titel</span><b>${esc(i.deTitle)}</b></li>` : ''}
        ${i.channel ? `<li><span>Ursprünglich bei</span><b>${esc(i.channel)}${i.country ? ` <small>(${esc(i.country)})</small>` : ''}</b></li>` : ''}
        <li><span>Status</span><b>${esc(STATUS_DE[i.status] || i.status || '–')}</b></li>
        ${i.next ? `<li><span>Nächste neue Folge</span><b>${code(i.next)} am ${esc(fmtD(i.next.date))}</b></li>` : ''}
      </ul>
      <div class="btn-row">
        <a class="btn btn-soft btn-sm" href="https://www.justwatch.com/de/Suche?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">🔎 JustWatch</a>
        <a class="btn btn-soft btn-sm" href="https://www.werstreamt.es/filme-serien/?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">🔎 WerStreamt.es</a>
        <button class="btn btn-soft btn-sm" data-action="refresh">⟳</button>
      </div>
      <p class="small muted" style="margin:8px 0 0">Wo eine Serie in Deutschland gerade streambar ist, ändert sich oft. Die beiden Links suchen tagesaktuell danach${i.deTitle ? ' mit dem deutschen Titel' : ''}. Stand der Infos: ${esc(new Date(i.at).toLocaleDateString('de-DE'))}.</p>
    </section>`;
}

/* ---------------- Merkliste & Statistik ---------------- */
function watchlistHtml() {
  const wl = state.watchlist || [];
  if (!wl.length) return '';
  return `<h2 style="margin-top:20px">📌 Merkliste</h2><section class="card mlist">${wl.map((s, i) => `<div class="wl">${poster(s)}<div class="info"><b>${esc(s.name)}</b>
      <small>${[s.year, s.network || s.webChannel, s.genres.slice(0, 2).join(', ')].filter(Boolean).map(esc).join(' · ')}</small></div>
      <button class="btn btn-primary btn-sm" data-wlplan="${i}">Planen</button><button class="x" data-wldel="${i}" aria-label="Von der Merkliste entfernen">✕</button></div>`).join('')}</section>`;
}
function statsHtml() {
  let eps = 0, min = 0;
  for (const m of state.marathons) for (const e of m.episodes) if (m.watched.includes(e.id)) { eps++; min += e.runtime; }
  const done = state.marathons.filter((m) => { const l = selected(m); return l.length && l.every((e) => m.watched.includes(e.id)); }).length;
  if (!eps) return '';
  return `<section class="card"><div class="kpis"><div class="kpi"><b>${eps}</b><span>Folgen geschaut</span></div><div class="kpi"><b>${hm(min)}</b><span>Serienzeit</span></div><div class="kpi"><b>${done}</b><span>Marathons geschafft</span></div></div></section>`;
}
function continueHtml() {
  const open = state.marathons.filter((m) => m.watched.length && selected(m).some((e) => !m.watched.includes(e.id)))
    .sort((a, b) => (b.lastWatch || 0) - (a.lastWatch || 0));
  if (!open.length) return '';
  const m = open[0], next = selected(m).find((e) => !m.watched.includes(e.id));
  return `<a class="card cont" href="#/m/${m.id}/schauen">${poster(m.show)}<div><small class="muted">Weiterschauen</small><b>${esc(m.show.name)}</b><small>${code(next)} · ${esc(next.name)}</small></div><span class="play">▶</span></a>`;
}

/* ---------------- Zusammen schauen (Link / Datei) ----------------
   Der Link enthält den Plan (bei TVmaze-Serien nur die ID, bei eigenen Serien die Eckdaten),
   den Namen und den Fortschritt der Person, die teilt. Kein Server nötig. */
const b64e = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
function sharePayload(m) {
  m.key = m.key || uid();
  const manual = !m.show.tvmaze;
  const seasonsList = seasons(m);
  return {
    v: 1, k: m.key, by: state.me || 'Jemand', at: Date.now(),
    show: manual ? { name: m.show.name, n: seasonsList.length, e: m.episodes.filter((x) => x.s === seasonsList[0]).length, r: m.episodes[0].runtime } : { id: m.show.tvmaze, name: m.show.name },
    from: m.from, to: m.to, start: m.start, h: m.hoursPerDay, be: m.breakEvery, bm: m.breakMin, p: m.people, pv: m.provider,
    w: m.episodes.filter((e) => m.watched.includes(e.id)).map((e) => `${e.s}.${e.e}`).join(',')
  };
}
function shareLink(m) { return `${location.origin}${location.pathname}#/zusammen/${b64e(JSON.stringify(sharePayload(m)))}`; }
async function askName() {
  if (state.me) return state.me;
  const n = (prompt('Wie heißt du? (Damit deine Freunde deinen Fortschritt erkennen)') || '').trim().slice(0, 30);
  if (n) { state.me = n; save(); }
  return state.me || 'Jemand';
}
async function shareMarathon(m, kind) {
  await askName();
  const link = shareLink(m);
  if (kind === 'file') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'serienmarathon', ...sharePayload(m) })], { type: 'application/json' }));
    a.download = `marathon-${m.show.name.replace(/[^\wäöüß-]+/gi, '-').toLowerCase()}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  const text = `🍿 Serienmarathon „${m.show.name}“ – schaust du mit? Mein Stand: ${m.watched.length} Folgen.`;
  try {
    if (navigator.share) await navigator.share({ title: 'Serienmarathon', text, url: link });
    else { await navigator.clipboard.writeText(link); toast('Link kopiert – schick ihn deinen Freunden'); }
  } catch { /* abgebrochen */ }
  save();
}
/* Eingehenden Plan bzw. Fortschritt übernehmen */
async function receiveShared(p) {
  if (!p || p.v !== 1 || !p.k || !p.show) throw new Error('ungültig');
  let m = state.marathons.find((x) => x.key === p.k) || state.marathons.find((x) => p.show.id && x.show.tvmaze === p.show.id);
  let created = false;
  if (!m) {
    let show, eps;
    if (p.show.id) {
      const res = await fetch(`${API}/shows/${p.show.id}`);
      if (!res.ok) throw new Error('offline');
      const s = await res.json();
      show = compactShow(s); eps = await loadEpisodes(s);
    } else {
      show = { tvmaze: null, name: p.show.name, image: '', year: '', ended: '', genres: [], network: '', webChannel: '', summary: '', url: '' };
      eps = [];
      for (let s = 1; s <= p.show.n; s++) for (let e = 1; e <= p.show.e; e++) eps.push({ id: `${s}-${e}`, s, e, name: `Folge ${e}`, runtime: p.show.r });
    }
    m = newMarathon(show, eps);
    Object.assign(m, { key: p.k, from: p.from, to: p.to, start: p.start, hoursPerDay: p.h, breakEvery: p.be, breakMin: p.bm, people: p.p, provider: p.pv || m.provider });
    state.marathons.push(m);
    created = true;
  }
  m.key = m.key || p.k;
  m.friends = m.friends || [];
  if (p.by && p.by !== state.me) {
    const codes = new Set((p.w || '').split(',').filter(Boolean));
    const fr = m.friends.find((f) => f.name === p.by);
    const entry = { name: p.by, codes: [...codes], at: p.at };
    if (fr) { if ((fr.at || 0) <= p.at) Object.assign(fr, entry); } else m.friends.push(entry);
  }
  save();
  return { m, created };
}
function friendsCard(m) {
  const eps = selected(m);
  const mine = eps.filter((e) => m.watched.includes(e.id)).length;
  const rows = [{ name: state.me ? state.me + ' (du)' : 'Du', n: mine, me: true }, ...(m.friends || []).map((f) => ({ name: f.name, n: eps.filter((e) => f.codes.includes(`${e.s}.${e.e}`)).length, at: f.at }))];
  const max = Math.max(...rows.map((r) => r.n));
  return `<section class="card friends">
      <h2>👫 Zusammen schauen</h2>
      ${rows.length > 1 ? rows.sort((a, b) => b.n - a.n).map((r) => `<div class="fr"><span class="fname">${r.n === max && max > 0 ? '👑 ' : ''}${esc(r.name)}</span><span class="bar"><span style="width:${eps.length ? r.n / eps.length * 100 : 0}%"></span></span><span class="fn">${r.n}/${eps.length}</span></div>`).join('')
        + (rows.some((r) => !r.me && r.n < mine) ? '<p class="small muted">🤫 Achtung Spoiler: Du bist weiter als manche deiner Freunde.</p>' : '')
        : '<p class="small muted">Lade Freunde ein: Sie bekommen den gleichen Plan. Wenn ihr euch gegenseitig den Link schickt, seht ihr hier, wer wie weit ist – ganz ohne Konto und Server.</p>'}
      <div class="btn-row"><button class="btn btn-primary btn-sm" data-action="share">📤 ${rows.length > 1 ? 'Meinen Stand teilen' : 'Freunde einladen'}</button><button class="btn btn-soft btn-sm" data-action="sharefile">💾 Als Datei</button></div>
    </section>`;
}
function viewTogether(payload) {
  let p = null;
  try { p = JSON.parse(b64d(payload)); } catch { /* kaputt */ }
  if (!p || !p.show) return '<section class="card"><p>Dieser Link ist leider unvollständig.</p><a class="btn btn-soft" href="#/">Zur Startseite</a></section>';
  const known = state.marathons.find((x) => x.key === p.k || (p.show.id && x.show.tvmaze === p.show.id));
  const n = (p.w || '').split(',').filter(Boolean).length;
  return `<div class="hero"><div class="big">🍿👫</div><h1>${esc(p.by)} lädt dich ein</h1>
      <p class="muted">Serienmarathon „${esc(p.show.name)}“${n ? ` · ${esc(p.by)} hat schon ${n} ${n === 1 ? 'Folge' : 'Folgen'} geschaut` : ''}</p></div>
    <button class="btn btn-primary btn-block" data-accept="${esc(payload)}">${known ? 'Fortschritt übernehmen' : 'Plan übernehmen'}</button>
    <p class="small muted center" style="margin-top:10px">${known ? 'Du hast diesen Marathon schon. Es wird nur der Stand von ' + esc(p.by) + ' aktualisiert.' : 'Du bekommst denselben Zeitplan. Deinen eigenen Fortschritt hakst du selbst ab.'}</p>`;
}

/* ---------------- Snack-Rezepte ---------------- */
const RECIPES = [
  { id: 'popcorn', name: 'Popcorn aus dem Topf', e: '🍿', min: 10, base: 4, tags: ['süß', 'salzig'],
    ing: [[100, 'g', 'Popcornmais'], [2, 'EL', 'Rapsöl'], [1, 'Prise', 'Salz oder 2 EL Zucker']],
    steps: ['Öl und 3 Maiskörner in einem großen Topf mit Deckel erhitzen, bis sie aufpoppen.', 'Restlichen Mais dazugeben, Deckel drauf, Topf ab und zu rütteln.', 'Wenn es nur noch selten knallt, vom Herd nehmen. Mit Salz oder Zucker mischen.'] },
  { id: 'zimtpopcorn', name: 'Zimt-Honig-Popcorn', e: '🍯', min: 15, base: 4, tags: ['süß'],
    ing: [[80, 'g', 'Popcornmais'], [2, 'EL', 'Butter'], [2, 'EL', 'Honig'], [1, 'TL', 'Zimt']],
    steps: ['Popcorn wie im Grundrezept zubereiten.', 'Butter mit Honig und Zimt kurz aufkochen.', 'Über das Popcorn geben und gut mischen, kurz abkühlen lassen.'] },
  { id: 'nachos', name: 'Nachos mit Käse überbacken', e: '🧀', min: 15, base: 4, tags: ['salzig', 'warm'],
    ing: [[200, 'g', 'Tortilla-Chips'], [150, 'g', 'geriebener Käse'], [1, '', 'Paprika'], [0.5, 'Glas', 'Jalapeños (optional)'], [200, 'g', 'Salsa oder Schmand zum Dippen']],
    steps: ['Ofen auf 200 °C vorheizen.', 'Chips auf ein Blech legen, Paprika würfeln und mit dem Käse darüber verteilen.', '5–7 Minuten backen, bis der Käse schmilzt. Mit Dip servieren.'] },
  { id: 'gemuese', name: 'Gemüsesticks mit Kräuterquark', e: '🥕', min: 15, base: 4, tags: ['gesund'],
    ing: [[2, '', 'Möhren'], [1, '', 'Gurke'], [1, '', 'Paprika'], [250, 'g', 'Quark'], [3, 'EL', 'Milch'], [2, 'EL', 'Kräuter (TK)'], [1, 'Prise', 'Salz und Pfeffer']],
    steps: ['Gemüse in fingerlange Stifte schneiden.', 'Quark mit Milch glatt rühren, Kräuter, Salz und Pfeffer unterrühren.', 'Sticks in Gläser stellen, Dip in die Mitte.'] },
  { id: 'pizzaschnecken', name: 'Pizzaschnecken', e: '🍕', min: 35, base: 4, tags: ['salzig', 'warm', 'Hauptsnack'],
    ing: [[1, 'Rolle', 'Pizzateig (Kühlregal)'], [4, 'EL', 'Tomatenmark oder Pizzasoße'], [100, 'g', 'Kochschinken oder Paprika'], [100, 'g', 'geriebener Käse'], [1, 'TL', 'Oregano']],
    steps: ['Ofen auf 200 °C vorheizen.', 'Teig ausrollen, mit Soße bestreichen, Belag und Käse verteilen, Oregano drüber.', 'Von der langen Seite aufrollen, in 2 cm dicke Scheiben schneiden.', 'Auf dem Blech 15–20 Minuten goldbraun backen.'] },
  { id: 'energy', name: 'Energy Balls', e: '🟤', min: 15, base: 4, tags: ['süß', 'gesund', 'ohne Backen'],
    ing: [[150, 'g', 'Datteln (entsteint)'], [100, 'g', 'Haferflocken'], [50, 'g', 'Nüsse oder Kerne'], [1, 'EL', 'Kakao'], [2, 'EL', 'Kokosraspeln']],
    steps: ['Datteln, Haferflocken, Nüsse und Kakao im Mixer zu einer klebrigen Masse zerkleinern.', 'Walnussgroße Kugeln formen und in Kokosraspeln wälzen.', 'Mindestens 30 Minuten kalt stellen.'] },
  { id: 'eistee', name: 'Eistee selbst gemacht', e: '🧊', min: 10, base: 4, tags: ['Getränk'],
    ing: [[1, 'l', 'Wasser'], [4, 'Beutel', 'Früchte- oder Schwarztee'], [2, 'EL', 'Honig oder Zucker'], [1, '', 'Zitrone'], [0.5, 'l', 'kaltes Wasser und Eiswürfel']],
    steps: ['Tee mit heißem Wasser 5 Minuten ziehen lassen, süßen.', 'Mit kaltem Wasser und Zitronensaft auffüllen.', 'Abkühlen lassen und mit Eiswürfeln servieren.'] },
  { id: 'wraps', name: 'Mini-Wraps', e: '🌯', min: 20, base: 4, tags: ['salzig', 'Hauptsnack'],
    ing: [[4, '', 'Tortilla-Fladen'], [150, 'g', 'Frischkäse'], [100, 'g', 'Putenbrust oder Hummus'], [1, 'Handvoll', 'Salat'], [0.5, '', 'Gurke']],
    steps: ['Fladen mit Frischkäse bestreichen.', 'Belag in Streifen darauf verteilen und fest aufrollen.', 'In 3 cm breite Stücke schneiden, mit Zahnstochern feststecken.'] }
];
let recipeOpen = null;
function fmtQty(q) { return q === 0 ? '' : (Math.round(q * 4) / 4).toLocaleString('de-DE'); }
function recipesHtml(m) {
  const p = Math.max(1, m.people);
  return `<section class="card recipes"><h2>🍳 Snack-Rezepte <span class="muted small">für ${p} ${p === 1 ? 'Person' : 'Personen'}</span></h2>
    ${RECIPES.map((r) => {
      const open = recipeOpen === r.id;
      const k = p / r.base;
      return `<div class="rec ${open ? 'open' : ''}"><button class="rec-h" data-recipe="${r.id}" aria-expanded="${open}"><span class="re">${r.e}</span><span><b>${esc(r.name)}</b><small>${r.min} Min. · ${r.tags.map(esc).join(', ')}</small></span><span class="chev">${open ? '▾' : '▸'}</span></button>
        ${open ? `<div class="rec-b"><ul>${r.ing.map(([q, u, n]) => `<li><b>${`${fmtQty(q * k)} ${esc(u)}`.trim()}</b> ${esc(n)}</li>`).join('')}</ul><ol>${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          <button class="btn btn-soft btn-sm" data-recipe-shop="${r.id}">🛒 Zutaten auf die Checkliste</button></div>` : ''}</div>`;
    }).join('')}</section>`;
}
function recipeToChecklist(m, id) {
  const r = RECIPES.find((x) => x.id === id);
  const k = Math.max(1, m.people) / r.base;
  const cat = '🍳 Zutaten';
  let n = 0;
  for (const [q, u, name] of r.ing) {
    const text = `${fmtQty(q * k)} ${u} ${name} (${r.name})`.replace(/\s+/g, ' ').trim();
    if (!m.checklist.some((c) => c.text === text)) { m.checklist.push({ id: uid(), cat, text, done: false }); n++; }
  }
  save();
  toast(`${n} Zutaten auf der Checkliste`);
}

/* ---------------- Serien-Bingo ---------------- */
const BINGO = {
  alle: ['Jemand sagt „Wir müssen reden“', 'Cliffhanger am Folgenende', 'Rückblende', 'Jemand telefoniert dramatisch', 'Eine Tür knallt', 'Jemand weint', 'Kuss-Szene', 'Jemand lügt offensichtlich',
    'Neue Figur taucht auf', 'Jemand rennt weg', 'Musik wird plötzlich laut', 'Ein Handy klingelt im falschen Moment', 'Jemand sagt „Vertrau mir“', 'Jemand trinkt Kaffee', 'Streit beim Essen',
    'Es regnet', 'Jemand schaut lange aus dem Fenster', 'Ein Geheimnis kommt raus', 'Autofahrt mit ernstem Gespräch', 'Jemand sagt den Serientitel', 'Zeitsprung', 'Jemand wacht schweißgebadet auf',
    'Ein Brief oder eine Nachricht wird gefunden', 'Jemand verlässt wütend den Raum', 'Ein Gruppenfoto'],
  Crime: ['Leiche gleich in den ersten Minuten', 'Jemand sagt „Er hat ein Alibi“', 'Pinnwand mit Fotos und Fäden', 'Verhör im dunklen Raum', 'Jemand zoomt auf ein unscharfes Bild', 'Fingerabdrücke', 'Falscher Verdächtiger', 'Durchsuchungsbeschluss'],
  Comedy: ['Jemand fällt hin', 'Peinliches Missverständnis', 'Jemand verkleidet sich', 'Lacher bei der Pointe', 'Jemand versteckt sich', 'Running Gag kommt wieder'],
  'Science-Fiction': ['Raumschiff im Bild', 'Jemand erklärt Technik mit Fachbegriffen', 'Laser oder Energiewaffe', 'Zeitreise', 'Hologramm', 'Alien'],
  Fantasy: ['Magie wird benutzt', 'Ein Drache oder Fabelwesen', 'Prophezeiung', 'Schwertkampf', 'Burg im Bild', 'Jemand reitet'],
  Drama: ['Jemand sitzt allein im Auto', 'Krankenhausszene', 'Hochzeit oder Beerdigung', 'Familienstreit', 'Jemand packt einen Koffer', 'Versöhnung'],
  Horror: ['Licht flackert', 'Jemand sagt „Hallo? Ist da jemand?“', 'Jump-Scare', 'Jemand geht allein in den Keller', 'Spiegel-Szene', 'Kinderlied'],
  Anime: ['Verwandlung', 'Jemand schreit eine Attacke', 'Flashback zur Kindheit', 'Freundschaft rettet den Tag', 'Essen sieht unglaublich lecker aus', 'Kirschblüten']
};
function seeded(seed) { let s = seed % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function makeCard(m, seed) {
  const pool = [...BINGO.alle];
  for (const g of m.show.genres || []) {
    const key = Object.keys(BINGO).find((k) => k !== 'alle' && (g === k || (k === 'Crime' && /Crime|Thriller|Mystery/.test(g)) || (k === 'Science-Fiction' && /Science/.test(g))));
    if (key) pool.unshift(...BINGO[key]);
  }
  const uniq = [...new Set(pool)];
  const rnd = seeded(seed);
  const genreFirst = uniq.slice(0, Math.min(8, uniq.length - 16));
  const rest = uniq.slice(genreFirst.length).sort(() => rnd() - 0.5);
  const pick = [...genreFirst.sort(() => rnd() - 0.5).slice(0, 6), ...rest].slice(0, 16).sort(() => rnd() - 0.5);
  return pick;
}
function bingoLines(marks) {
  const L = [];
  for (let i = 0; i < 4; i++) { L.push([0, 1, 2, 3].map((j) => i * 4 + j)); L.push([0, 1, 2, 3].map((j) => j * 4 + i)); }
  L.push([0, 5, 10, 15], [3, 6, 9, 12]);
  return L.filter((l) => l.every((x) => marks.includes(x)));
}
function bingoHtml(m) {
  m.bingo = m.bingo || { seed: Math.floor(Math.random() * 1e9), marks: [], wins: 0 };
  const card = makeCard(m, m.bingo.seed);
  const lines = bingoLines(m.bingo.marks);
  const inLine = new Set(lines.flat());
  return `<section class="card bingo"><h2>🎲 Serien-Bingo</h2>
    <p class="small muted">Tippe ein Feld an, sobald es in der Folge passiert. Vier in einer Reihe, Spalte oder Diagonale: Bingo! Jede Person hat auf ihrem Handy eine eigene Karte.</p>
    <div class="bgrid">${card.map((t, i) => `<button class="bcell ${m.bingo.marks.includes(i) ? 'on' : ''} ${inLine.has(i) ? 'win' : ''}" data-bingo="${i}">${esc(t)}</button>`).join('')}</div>
    <div class="btn-row" style="margin-top:10px"><button class="btn btn-soft btn-sm" data-action="bingo-new">🔄 Neue Karte</button><button class="btn btn-soft btn-sm" data-action="bingo-clear">Markierungen löschen</button></div>
    ${lines.length ? `<p class="bingo-msg">🎉 BINGO${lines.length > 1 ? ` ×${lines.length}` : ''}!</p>` : ''}
  </section>`;
}
function bingoTap(m, i) {
  const before = bingoLines(m.bingo.marks).length;
  m.bingo.marks = m.bingo.marks.includes(i) ? m.bingo.marks.filter((x) => x !== i) : [...m.bingo.marks, i];
  const after = bingoLines(m.bingo.marks).length;
  if (after > before) { m.bingo.wins = (m.bingo.wins || 0) + 1; toast('🎉 BINGO!'); if (navigator.vibrate) navigator.vibrate([100, 60, 100, 60, 200]); }
  save();
}
function viewFun(m) {
  return `<h1>🎲 Spaß & Snacks</h1>${bingoHtml(m)}${recipesHtml(m)}`;
}
