'use strict';

/* =========================================================
   Hochzeitsplaner
   Von der Verlobung bis zum großen Tag: Termine, Aufgaben,
   Gäste und Budget. Alle Daten bleiben lokal auf dem Gerät.
   ========================================================= */

const W = self.WEDDING;
const EV = W.events;
const EV_KEYS = Object.keys(EV);                                   // feste Reihenfolge
const INVITABLE = ['polterabend', 'standesamt', 'kirche', 'frei', 'feier'];
const CEREMONIES = ['standesamt', 'kirche', 'frei'];
const STORAGE_KEY = 'hochzeit.v1';
const $ = (id) => document.getElementById(id);
const view = $('view');

let state = load();

/* ---------------- Speicher ---------------- */
function load() {
  try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { toast('Speichern nicht möglich'); }
}

/* ---------------- Hilfsfunktionen ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayIso = () => isoOf(new Date());
function parse(iso) { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(iso, n) { const d = parse(iso); d.setDate(d.getDate() + n); return isoOf(d); }
function daysUntil(iso) { return Math.round((parse(iso) - parse(todayIso())) / 86400000); }
const fmtDate = (iso, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => iso ? new Intl.DateTimeFormat('de-DE', opts).format(parse(iso)) : '';
const fmtShort = (iso) => fmtDate(iso, { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtLong = (iso) => fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const euro = (n) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0);
const num = (v) => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
/* Geldbeträge: keine negativen Werte zulassen */
const isNegative = (v) => /-/.test(String(v ?? '')) || num(v) < 0;
const money = (v) => Math.max(0, num(v));

function relDays(iso) {
  if (!iso) return '';
  const d = daysUntil(iso);
  if (d === 0) return 'heute';
  if (d === 1) return 'morgen';
  if (d === -1) return 'gestern';
  if (d > 0) return d > 60 ? `in ${Math.round(d / 7)} Wochen` : `in ${d} Tagen`;
  return -d > 60 ? `vor ${Math.round(-d / 7)} Wochen` : `vor ${-d} Tagen`;
}
const coupleName = () => [state.names.a, state.names.b].filter(Boolean).join(' & ') || 'Unsere Hochzeit';
const whoLabel = (w) => ({ a: state.names.a || 'Partner 1', b: state.names.b || 'Partner 2', beide: 'Beide' }[w] || '');

/* ---------------- Abgeleitete Werte ---------------- */
const isOn = (k) => !!state.events[k]?.on;
const onEvents = () => EV_KEYS.filter(isOn);

/* Hochzeitstag = Feier, sonst die späteste geplante Trauung */
function mainKey() {
  if (isOn('feier') && state.events.feier.date) return 'feier';
  const dated = CEREMONIES.filter((k) => isOn(k) && state.events[k].date).sort((a, b) => state.events[b].date.localeCompare(state.events[a].date));
  return dated[0] || null;
}
const mainDate = () => (mainKey() ? state.events[mainKey()].date : null);
const baseDate = (ev) => (ev === 'main' ? mainDate() : state.events[ev]?.date || null);
/* Fälligkeit: eigenes Datum oder automatisch aus dem Termin berechnet.
   Lag das berechnete Datum schon vor dem Planungsstart, gibt es 14 Tage Zeit
   (aber nie später als der Termin selbst). */
function dueOf(t) {
  if (t.due) return t.due;
  const base = baseDate(t.event);
  if (!base) return null;
  const auto = addDays(base, -t.offset);
  const start = state.created || todayIso();
  if (auto >= start) return auto;
  const grace = addDays(start, 14);
  return grace < base ? grace : (base > start ? base : auto);
}

function taskVisible(t) {
  if (t.event !== 'main' && !isOn(t.event)) return false;
  if (t.konf && t.konf !== state.events.kirche.konf) return false;
  if (t.notKonf && t.notKonf === state.events.kirche.konf) return false;
  if (t.needs && !isOn(t.needs)) return false;
  return true;
}
const visibleTasks = () => state.tasks.filter(taskVisible);
const evName = (k) => (k === 'main' ? 'Allgemein' : EV[k].name);
const evIcon = (k) => (k === 'main' ? '💐' : EV[k].icon);

/* Vorlagen-Aufgaben ergänzen (bestehende bleiben unverändert) */
function ensureTemplates() {
  const have = new Set(state.tasks.map((t) => t.tpl).filter(Boolean));
  const removed = new Set(state.removedTpl || []);
  W.tasks.forEach((tpl) => {
    if (have.has(tpl.id) || removed.has(tpl.id)) return;
    state.tasks.push({ id: uid(), tpl: tpl.id, title: tpl.title, note: tpl.note || '', event: tpl.event, offset: tpl.offset,
      konf: tpl.konf, notKonf: tpl.notKonf, needs: tpl.needs, due: null, done: false, who: '' });
  });
}
function ensureBudgetFor(ev) {
  state.budgetTpl = state.budgetTpl || [];
  W.budget.forEach((b, i) => {
    const key = 'b' + i;
    if ((b.event || null) !== ev || state.budgetTpl.includes(key)) return;
    if (b.event && !isOn(b.event)) return;
    state.budgetTpl.push(key);
    state.budget.items.push({ id: uid(), cat: b.cat, name: b.name, vendor: '', contact: '', planned: 0, actual: 0, paid: false, note: '' });
  });
}

function guestPersons(g) { return 1 + (Number(g.plus) || 0); }
function guestStats(filterEv) {
  const list = state.guests.filter((g) => !filterEv || (g.events || []).includes(filterEv));
  const s = { invited: 0, yes: 0, no: 0, open: 0, entries: list.length };
  list.forEach((g) => {
    const p = guestPersons(g);
    s.invited += p;
    if (g.rsvp === 'ja') s.yes += p; else if (g.rsvp === 'nein') s.no += p; else s.open += p;
  });
  return s;
}
/* Ältere Daten: negative Beträge auf 0 setzen */
function fixNegativeMoney() {
  if (!state || !state.budget) return;
  state.budget.total = money(state.budget.total);
  state.budget.items.forEach((it) => { it.planned = money(it.planned); it.actual = money(it.actual); });
}
function budgetStats() {
  const items = state.budget.items;
  const planned = items.reduce((s, i) => s + num(i.planned), 0);
  const actual = items.reduce((s, i) => s + num(i.actual), 0);
  const expected = items.reduce((s, i) => s + (num(i.actual) || num(i.planned)), 0);
  const paid = items.filter((i) => i.paid).reduce((s, i) => s + (num(i.actual) || num(i.planned)), 0);
  return { planned, actual, expected, paid, total: num(state.budget.total) };
}

/* =========================================================
   Ansichten
   ========================================================= */

/* ---------- Einrichtung ---------- */
function viewSetup() {
  const opt = (k, on) => `
    <label class="opt ${on ? 'checked' : ''}">
      <input type="checkbox" name="on_${k}" ${on ? 'checked' : ''}>
      <span class="opt-icon">${EV[k].icon}</span>
      <span class="opt-text"><strong>${EV[k].name}</strong><small>${esc(EV[k].hint)}</small></span>
    </label>
    <div class="opt-detail" data-for="${k}">
      <label class="field"><span>Datum ${k === 'feier' ? '' : '(falls schon bekannt)'}</span><input type="date" name="date_${k}"></label>
      ${k === 'kirche' ? `<label class="field"><span>Konfession</span>
        <select name="konf"><option>evangelisch</option><option>katholisch</option><option>ökumenisch</option></select></label>` : ''}
    </div>`;
  return `
    <section class="setup">
      <div class="setup-hero">
        <div class="rings">💍</div>
        <h1>Herzlichen Glückwunsch zur Verlobung!</h1>
        <p class="muted">Ein paar Angaben genügen, dann stellen wir euch einen Fahrplan bis zum großen Tag zusammen. Alles lässt sich später ändern.</p>
      </div>
      <form id="setupForm" class="card" autocomplete="off">
        <h2>Ihr zwei</h2>
        <div class="field-row">
          <label class="field"><span>Vorname 1</span><input name="a" maxlength="30" required placeholder="z. B. Anna"></label>
          <label class="field"><span>Vorname 2</span><input name="b" maxlength="30" required placeholder="z. B. Ben"></label>
        </div>
        <label class="field"><span>Verlobt seit</span><input type="date" name="date_verlobung" value="${todayIso()}"></label>

        <h2>Was plant ihr?</h2>
        <p class="muted small">Wählt aus, was zu euch passt. Jede Feier kann an einem eigenen Tag stattfinden.</p>
        <div class="opts">
          ${opt('polterabend', false)}
          ${opt('standesamt', true)}
          ${opt('kirche', false)}
          ${opt('frei', false)}
          ${opt('feier', true)}
        </div>
        <p class="note warn" id="legalNote" hidden>Hinweis: Ohne standesamtliche Trauung ist eure Ehe in Deutschland rechtlich nicht gültig. Plant ihr das Standesamt separat, zum Beispiel im kleinen Kreis, könnt ihr es hier trotzdem auswählen.</p>

        <h2>Budget</h2>
        <label class="field"><span>Gesamtbudget in € (optional)</span><input name="budget" inputmode="decimal" placeholder="z. B. 15000"></label>

        <p class="error" id="setupError" role="alert"></p>
        <button class="btn btn-primary btn-block" type="submit">Planung starten</button>
      </form>
    </section>`;
}

function bindSetup() {
  const form = $('setupForm');
  const sync = () => {
    form.querySelectorAll('.opt').forEach((l) => {
      const cb = l.querySelector('input');
      const k = cb.name.slice(3);
      l.classList.toggle('checked', cb.checked);
      form.querySelector(`.opt-detail[data-for="${k}"]`).hidden = !cb.checked;
    });
    $('legalNote').hidden = form.on_standesamt.checked || !(form.on_kirche.checked || form.on_frei.checked);
  };
  form.addEventListener('change', sync);
  sync();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    if (!CEREMONIES.some((k) => f.get('on_' + k))) {
      $('setupError').textContent = 'Wählt mindestens eine Trauung aus: Standesamt, Kirche oder freie Trauung.';
      return;
    }
    if (isNegative(f.get('budget'))) { $('setupError').textContent = 'Das Gesamtbudget darf nicht negativ sein.'; return; }
    const events = {};
    EV_KEYS.forEach((k) => {
      events[k] = { on: k === 'verlobung' || !!f.get('on_' + k), date: f.get('date_' + k) || '', time: '', place: '', address: '', notes: '', schedule: [] };
    });
    events.kirche.konf = f.get('konf') || 'evangelisch';
    state = {
      v: 1, created: todayIso(),
      names: { a: f.get('a').trim(), b: f.get('b').trim() },
      events, tasks: [], removedTpl: [], guests: [],
      budget: { total: money(f.get('budget')), items: [] }, budgetTpl: []
    };
    ensureTemplates();
    [null, ...INVITABLE].forEach(ensureBudgetFor);
    save();
    location.hash = '#/';
    route();
    toast('Euer Hochzeitsfahrplan steht! 🎉');
  });
}

/* ---------- Übersicht ---------- */
function viewOverview() {
  const md = mainDate();
  const mk = mainKey();
  const tasks = visibleTasks();
  const done = tasks.filter((t) => t.done).length;
  const open = tasks.filter((t) => !t.done);
  const overdue = open.filter((t) => dueOf(t) && daysUntil(dueOf(t)) < 0).length;
  const next = open.filter((t) => dueOf(t)).sort((a, b) => dueOf(a).localeCompare(dueOf(b))).slice(0, 5);
  const gs = guestStats();
  const bs = budgetStats();

  let countdown;
  if (!md) countdown = `<p class="cd-empty">Euer Hochzeitsdatum steht noch nicht fest.</p><a class="btn btn-light" href="#/termine">Datum festlegen</a>`;
  else {
    const d = daysUntil(md);
    countdown = d > 0
      ? `<div class="cd-num">${d}</div><div class="cd-label">${d === 1 ? 'Tag' : 'Tage'} bis zum großen Tag</div><p class="cd-date">${EV[mk].icon} ${fmtLong(md)}</p>`
      : d === 0 ? `<div class="cd-num">💍</div><div class="cd-label">Heute ist euer Hochzeitstag!</div>`
        : `<div class="cd-num">${-d}</div><div class="cd-label">Tage verheiratet</div><p class="cd-date">seit ${fmtLong(md)}</p>`;
  }

  // Zeitstrahl von der Verlobung bis zum Hochzeitstag
  const evs = onEvents().map((k) => ({ k, date: state.events[k].date }))
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const vd = state.events.verlobung.date;
  let pct = null;
  if (vd && md && parse(md) > parse(vd)) pct = Math.min(100, Math.max(0, (parse(todayIso()) - parse(vd)) / (parse(md) - parse(vd)) * 100));

  return `
    <section class="hero">
      <p class="hero-names">${esc(coupleName())}</p>
      ${countdown}
    </section>

    <section class="card">
      <div class="card-head"><h2>Euer Weg zum Ja</h2><a href="#/termine" class="link">Termine ›</a></div>
      ${pct !== null ? `<div class="journey"><div class="journey-fill" style="width:${pct}%"></div></div>
        <p class="muted small">${Math.round(pct)} % der Zeit seit der Verlobung sind vergangen.</p>` : ''}
      <ol class="timeline">
        ${evs.map(({ k, date }) => {
          const past = date && daysUntil(date) < 0;
          return `<li class="${past ? 'past' : ''} ${k === mk ? 'main' : ''}">
            <a href="#/termin/${k}">
              <span class="tl-icon">${EV[k].icon}</span>
              <span class="tl-body"><strong>${EV[k].name}</strong>
                <small>${date ? fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Datum offen'}${state.events[k].place ? ' · ' + esc(state.events[k].place) : ''}</small></span>
              <span class="tl-rel">${date ? (past ? '✓' : relDays(date)) : '–'}</span>
            </a></li>`;
        }).join('')}
      </ol>
    </section>

    <section class="card">
      <div class="card-head"><h2>Aufgaben</h2><a href="#/aufgaben" class="link">Alle ›</a></div>
      <div class="progress"><div style="width:${tasks.length ? done / tasks.length * 100 : 0}%"></div></div>
      <p class="muted small">${done} von ${tasks.length} erledigt${overdue ? ` · <span class="danger">${overdue} überfällig</span>` : ''}</p>
      ${next.length ? `<ul class="tasks compact">${next.map(taskRow).join('')}</ul>`
        : `<p class="muted small">${open.length ? 'Legt eure Termine fest, damit wir Fälligkeiten berechnen können.' : 'Alles erledigt! 🎉'}</p>`}
    </section>

    <section class="stat-grid">
      <a class="card stat" href="#/gaeste">
        <span class="stat-icon">👥</span>
        <strong>${gs.yes} <small>/ ${gs.invited}</small></strong>
        <span class="muted small">Gäste zugesagt${gs.open ? ` · ${gs.open} offen` : ''}</span>
      </a>
      <a class="card stat" href="#/budget">
        <span class="stat-icon">💶</span>
        <strong>${euro(bs.expected)}</strong>
        <span class="muted small">${bs.total ? `von ${euro(bs.total)} Budget` : 'geplante Kosten'}</span>
      </a>
    </section>`;
}

/* ---------- Termine ---------- */
function viewEvents() {
  const legal = !isOn('standesamt') && (isOn('kirche') || isOn('frei'));
  return `
    <h1>Termine</h1>
    <p class="muted">Schaltet ein, was ihr plant. Passende Aufgaben erscheinen automatisch in eurer Checkliste.</p>
    ${legal ? `<p class="note warn">Ohne standesamtliche Trauung ist eure Ehe in Deutschland rechtlich nicht gültig. Plant ihr das Standesamt separat, könnt ihr es hier trotzdem einschalten.</p>` : ''}
    <div class="list">
      ${EV_KEYS.map((k) => {
        const e = state.events[k];
        const on = isOn(k);
        return `<article class="card event ${on ? '' : 'off'}">
          <div class="event-head">
            <span class="event-icon">${EV[k].icon}</span>
            <div class="event-title">
              <h3>${EV[k].name}${k === 'kirche' && on ? ` <small class="muted">(${esc(e.konf)})</small>` : ''}</h3>
              <p class="muted small">${on ? (e.date ? `${fmtLong(e.date)}${e.time ? ', ' + esc(e.time) + ' Uhr' : ''} · ${relDays(e.date)}` : 'Datum noch offen') : esc(EV[k].hint || '')}</p>
            </div>
            ${EV[k].optional ? `<label class="switch" aria-label="${EV[k].name} planen"><input type="checkbox" data-action="toggle-event" data-ev="${k}" ${on ? 'checked' : ''}><span></span></label>` : ''}
          </div>
          ${on ? `<a class="btn btn-soft btn-sm" href="#/termin/${k}">Details & Ablauf ›</a>` : ''}
        </article>`;
      }).join('')}
    </div>`;
}

function viewEvent(k) {
  if (!EV[k] || !isOn(k)) return viewNotFound();
  const e = state.events[k];
  const tasks = visibleTasks().filter((t) => t.event === k);
  const openT = tasks.filter((t) => !t.done).length;
  const gs = INVITABLE.includes(k) ? guestStats(k) : null;
  const sched = [...(e.schedule || [])].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const mapUrl = e.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address)}` : '';
  return `
    <a class="back" href="#/termine">‹ Termine</a>
    <h1>${EV[k].icon} ${EV[k].name}</h1>
    ${e.date ? `<p class="muted">${fmtLong(e.date)} · ${relDays(e.date)}</p>` : ''}

    <section class="card">
      <div class="field-row">
        <label class="field"><span>Datum</span><input type="date" data-ev-field="date" data-ev="${k}" value="${esc(e.date)}"></label>
        <label class="field"><span>Uhrzeit</span><input type="time" data-ev-field="time" data-ev="${k}" value="${esc(e.time)}"></label>
      </div>
      ${k === 'kirche' ? `<label class="field"><span>Konfession</span><select data-ev-field="konf" data-ev="${k}">
        ${['evangelisch', 'katholisch', 'ökumenisch'].map((c) => `<option ${c === e.konf ? 'selected' : ''}>${c}</option>`).join('')}</select></label>` : ''}
      <label class="field"><span>${k === 'standesamt' ? 'Standesamt' : k === 'kirche' ? 'Kirche' : 'Ort'}</span>
        <input data-ev-field="place" data-ev="${k}" value="${esc(e.place)}" maxlength="80" placeholder="Name des Ortes"></label>
      <label class="field"><span>Adresse</span><input data-ev-field="address" data-ev="${k}" value="${esc(e.address)}" maxlength="140" placeholder="Straße, PLZ Ort"></label>
      ${mapUrl ? `<p class="small"><a href="${mapUrl}" target="_blank" rel="noopener">📍 In Karte öffnen</a></p>` : ''}
      <label class="field"><span>Notizen</span><textarea data-ev-field="notes" data-ev="${k}" rows="3" placeholder="Ansprechpartner, Telefonnummern, Ideen …">${esc(e.notes)}</textarea></label>
      <p class="muted small saved-hint">Änderungen werden automatisch gespeichert.</p>
    </section>

    ${k !== 'verlobung' ? `
    <section class="card">
      <h2>Ablauf am ${k === 'polterabend' ? 'Abend' : 'Tag'}</h2>
      ${sched.length ? `<ul class="schedule">${sched.map((s) => `
        <li><span class="sch-time">${esc(s.time || '–')}</span><span class="sch-text">${esc(s.text)}</span>
        <button class="icon-btn" data-action="del-sched" data-ev="${k}" data-id="${s.id}" aria-label="Eintrag löschen">✕</button></li>`).join('')}</ul>`
        : '<p class="muted small">Noch kein Ablauf. Plant hier den Tag Stunde für Stunde, zum Beispiel „14:00 Trauung“ oder „15:00 Sektempfang“.</p>'}
      <form class="sched-add" data-ev="${k}">
        <input type="time" name="time" aria-label="Uhrzeit">
        <input name="text" placeholder="Was passiert?" maxlength="80" required>
        <button class="btn btn-soft btn-sm">+</button>
      </form>
    </section>` : ''}

    <section class="stat-grid">
      ${k !== 'verlobung' ? `<a class="card stat" href="#/aufgaben/${k}"><span class="stat-icon">✅</span><strong>${openT}</strong><span class="muted small">offene Aufgaben</span></a>` : ''}
      ${gs ? `<a class="card stat" href="#/gaeste"><span class="stat-icon">👥</span><strong>${gs.yes} <small>/ ${gs.invited}</small></strong><span class="muted small">Gäste zugesagt</span></a>` : ''}
    </section>`;
}

/* ---------- Aufgaben ---------- */
let showDone = false;
function taskRow(t) {
  const due = dueOf(t);
  const d = due ? daysUntil(due) : null;
  const cls = !t.done && d !== null && d < 0 ? 'overdue' : '';
  return `<li class="task ${t.done ? 'done' : ''} ${cls}">
    <label class="check"><input type="checkbox" data-action="toggle-task" data-id="${t.id}" ${t.done ? 'checked' : ''}><span></span></label>
    <button class="task-body" data-action="edit-task" data-id="${t.id}">
      <span class="task-title">${esc(t.title)}</span>
      <span class="task-meta">${evIcon(t.event)} ${evName(t.event)}${due ? ` · ${fmtShort(due)} (${relDays(due)})` : ' · Datum offen'}${t.who ? ` · ${esc(whoLabel(t.who))}` : ''}${t.note ? ' · 📝' : ''}</span>
    </button>
  </li>`;
}

function viewTasks(filter) {
  const evFilter = filter && (filter === 'main' || isOn(filter)) ? filter : 'alle';
  const all = visibleTasks().filter((t) => evFilter === 'alle' || t.event === evFilter);
  const open = all.filter((t) => !t.done);
  const groups = [
    ['Überfällig', (d) => d !== null && d < 0],
    ['Nächste 30 Tage', (d) => d !== null && d >= 0 && d <= 30],
    ['In 1–3 Monaten', (d) => d !== null && d > 30 && d <= 90],
    ['In 3–6 Monaten', (d) => d !== null && d > 90 && d <= 180],
    ['Später', (d) => d !== null && d > 180],
    ['Ohne Datum', (d) => d === null]
  ];
  const sorted = open.slice().sort((a, b) => (dueOf(a) || '9999').localeCompare(dueOf(b) || '9999'));
  const filters = ['alle', 'main', ...onEvents()];
  const done = all.filter((t) => t.done);
  return `
    <div class="page-head"><h1>Aufgaben</h1><button class="btn btn-primary btn-sm" data-action="new-task">+ Aufgabe</button></div>
    <div class="filter">${filters.map((f) => `<a class="pill" href="#/aufgaben${f === 'alle' ? '' : '/' + f}" aria-pressed="${f === evFilter}">${f === 'alle' ? 'Alle' : evIcon(f) + ' ' + evName(f)}</a>`).join('')}</div>
    <div class="progress"><div style="width:${all.length ? done.length / all.length * 100 : 0}%"></div></div>
    <p class="muted small">${done.length} von ${all.length} erledigt</p>
    ${groups.map(([label, test]) => {
      const items = sorted.filter((t) => test(dueOf(t) ? daysUntil(dueOf(t)) : null));
      if (!items.length) return '';
      return `<section><h2 class="group-title ${label === 'Überfällig' ? 'danger' : ''}">${label} <span class="count">${items.length}</span></h2>
        ${label === 'Ohne Datum' ? '<p class="muted small">Sobald ihr das Datum des jeweiligen Termins eintragt, erscheinen hier Fälligkeiten.</p>' : ''}
        <ul class="tasks">${items.map(taskRow).join('')}</ul></section>`;
    }).join('')}
    ${!open.length ? '<p class="empty">Keine offenen Aufgaben. Super! 🎉</p>' : ''}
    ${done.length ? `<button class="btn btn-ghost btn-block" data-action="toggle-done">${showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen (${done.length})`}</button>
      ${showDone ? `<ul class="tasks">${done.map(taskRow).join('')}</ul>` : ''}` : ''}`;
}

/* ---------- Gäste ---------- */
let guestQuery = '';
let guestFilter = 'alle';
function viewGuests() {
  const s = guestStats();
  const invEvents = INVITABLE.filter(isOn);
  const q = guestQuery.toLowerCase();
  const list = state.guests
    .filter((g) => guestFilter === 'alle' || (g.rsvp || 'offen') === guestFilter)
    .filter((g) => !q || [g.name, g.group, g.note].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const yes = state.guests.filter((g) => g.rsvp === 'ja');
  const diet = {};
  yes.forEach((g) => { if (g.diet && g.diet !== 'alles') diet[g.diet] = (diet[g.diet] || 0) + 1; });
  const rsvpLabel = { offen: 'offen', ja: 'zugesagt', nein: 'abgesagt' };
  return `
    <div class="page-head"><h1>Gäste</h1><button class="btn btn-primary btn-sm" data-action="new-guest">+ Gast</button></div>
    <div class="actions wrap"><a class="btn btn-soft btn-sm" href="#/sitzplan">🪑 Sitzplan</a>${rsvpReady() ? '<button class="btn btn-soft btn-sm" data-action="rsvp-fetch">📥 Online-Antworten abrufen</button>' : '<a class="btn btn-soft btn-sm" href="#/einstellungen">🔗 Online-Zusagen einrichten</a>'}<a class="btn btn-soft btn-sm" href="#/druck/gaeste">🖨️ Gästeliste</a><button class="btn btn-soft btn-sm" data-action="csv-gaeste">📄 CSV</button></div>
    <div class="stats4">
      <div><strong>${s.invited}</strong><span>eingeladen</span></div>
      <div class="ok"><strong>${s.yes}</strong><span>zugesagt</span></div>
      <div class="no"><strong>${s.no}</strong><span>abgesagt</span></div>
      <div><strong>${s.open}</strong><span>offen</span></div>
    </div>
    <p class="muted small">Personen inklusive Begleitung. ${state.guests.length} Einträge.</p>

    ${invEvents.length > 1 ? `<section class="card"><h2>Pro Termin</h2><table class="mini">
      <tr><th></th><th>Eingeladen</th><th>Zugesagt</th></tr>
      ${invEvents.map((k) => { const g = guestStats(k); return `<tr><td>${EV[k].icon} ${EV[k].name}</td><td>${g.invited}</td><td>${g.yes}</td></tr>`; }).join('')}
    </table></section>` : ''}
    ${Object.keys(diet).length ? `<p class="muted small">Essenswünsche (Zusagen): ${Object.entries(diet).map(([k, v]) => `${esc(k)} ${v}×`).join(', ')}</p>` : ''}

    <input class="search" type="search" id="guestSearch" placeholder="Gäste suchen …" value="${esc(guestQuery)}">
    <div class="filter">${['alle', 'offen', 'ja', 'nein'].map((f) => `<button class="pill" data-action="guest-filter" data-f="${f}" aria-pressed="${f === guestFilter}">${f === 'alle' ? 'Alle' : rsvpLabel[f]}</button>`).join('')}</div>
    ${list.length ? `<ul class="guests">${list.map((g) => `
      <li class="guest">
        <button class="guest-body" data-action="edit-guest" data-id="${g.id}">
          <span class="guest-name">${esc(g.name)}${g.plus ? ` <span class="plus">+${g.plus}</span>` : ''}</span>
          <span class="muted small">${esc(g.group || '')}${g.side ? ' · ' + esc(whoLabel(g.side)) : ''} · ${(g.events || []).filter(isOn).map((k) => EV[k].icon).join(' ') || 'keine Einladung'}</span>
        </button>
        ${rsvpReady() ? `<button class="icon-btn small-ic" data-action="rsvp-link" data-id="${g.id}" title="Einladungslink teilen" aria-label="Einladungslink für ${esc(g.name)} teilen">🔗</button>` : ''}
        <button class="rsvp rsvp-${g.rsvp || 'offen'}" data-action="cycle-rsvp" data-id="${g.id}" title="Antippen zum Ändern">${rsvpLabel[g.rsvp || 'offen']}${g.online ? ' 🌐' : ''}</button>
      </li>`).join('')}</ul>`
      : `<p class="empty">${state.guests.length ? 'Keine Treffer.' : 'Noch keine Gäste. Fangt mit der Familie an!'}</p>`}`;
}

/* ---------- Budget ---------- */
function viewBudget() {
  const b = budgetStats();
  const cats = W.categories.filter((c) => state.budget.items.some((i) => i.cat === c));
  const over = b.total && b.expected > b.total;
  const pctPaid = b.total ? Math.min(100, b.paid / b.total * 100) : 0;
  const pctExp = b.total ? Math.min(100, b.expected / b.total * 100) : 0;
  return `
    <div class="page-head"><h1>Budget</h1><button class="btn btn-primary btn-sm" data-action="new-item">+ Posten</button></div>
    <div class="actions wrap"><a class="btn btn-soft btn-sm" href="#/dienstleister">🔎 Dienstleister in der Nähe</a><a class="btn btn-soft btn-sm" href="#/druck/budget">🖨️ Drucken</a><button class="btn btn-soft btn-sm" data-action="csv-budget">📄 CSV</button></div>
    <section class="card">
      <label class="field"><span>Gesamtbudget</span>
        <input id="budgetTotal" inputmode="decimal" value="${b.total || ''}" placeholder="z. B. 15000"></label>
      ${b.total ? `<div class="budget-bar"><div class="bb-exp ${over ? 'over' : ''}" style="width:${pctExp}%"></div><div class="bb-paid" style="width:${pctPaid}%"></div></div>` : ''}
      <div class="budget-sum">
        <div><span>Voraussichtlich</span><strong class="${over ? 'danger' : ''}">${euro(b.expected)}</strong></div>
        <div><span>Bezahlt</span><strong>${euro(b.paid)}</strong></div>
        <div><span>${b.total ? (over ? 'Überzogen' : 'Noch frei') : 'Geplant'}</span><strong class="${over ? 'danger' : ''}">${b.total ? euro(Math.abs(b.total - b.expected)) : euro(b.planned)}</strong></div>
      </div>
      <p class="muted small">„Voraussichtlich“ zählt den tatsächlichen Preis, solange noch keiner feststeht den geplanten.</p>
    </section>
    ${cats.map((c) => {
      const items = state.budget.items.filter((i) => i.cat === c);
      const sum = items.reduce((s, i) => s + (num(i.actual) || num(i.planned)), 0);
      return `<section><h2 class="group-title">${esc(c)} <span class="count">${euro(sum)}</span></h2>
        <ul class="items">${items.map((i) => `
          <li><button class="item" data-action="edit-item" data-id="${i.id}">
            <span class="item-main"><strong>${esc(i.name)}</strong>${i.vendor ? `<small class="muted">${esc(i.vendor)}</small>` : ''}</span>
            <span class="item-amt">${num(i.actual) ? euro(i.actual) : num(i.planned) ? `<span class="muted">~ ${euro(i.planned)}</span>` : '<span class="muted">–</span>'}
            ${i.paid ? '<small class="paid">✓ bezahlt</small>' : ''}</span>
          </button></li>`).join('')}</ul></section>`;
    }).join('')}
    ${!state.budget.items.length ? '<p class="empty">Noch keine Posten.</p>' : ''}`;
}

/* ---------- Einstellungen ---------- */
function viewSettings() {
  return `
    <h1>Einstellungen</h1>
    <section class="card">
      <h2>Ihr zwei</h2>
      <div class="field-row">
        <label class="field"><span>Vorname 1</span><input id="nameA" value="${esc(state.names.a)}" maxlength="30"></label>
        <label class="field"><span>Vorname 2</span><input id="nameB" value="${esc(state.names.b)}" maxlength="30"></label>
      </div>
    </section>
    <section class="card">
      <h2>Gemeinsam planen & sichern</h2>
      <p class="muted small">Eure Planung liegt nur auf diesem Gerät. Schickt sie euch gegenseitig als Datei: Beim <b>Abgleichen</b> werden Gäste, Aufgaben und Budgetposten beider Geräte zusammengeführt – bei Änderungen am selben Eintrag gewinnt die neuere. <b>Ersetzen</b> übernimmt den Stand der Datei komplett.</p>
      <div class="actions wrap">
        <button class="btn btn-primary" data-action="export">📤 Planung senden / sichern</button>
        <button class="btn btn-soft" data-action="import-merge">🔄 Datei abgleichen</button>
        <button class="btn btn-ghost" data-action="import">⬆ Datei ersetzen</button>
      </div>
    </section>
    <section class="card">
      <h2>🔗 Online-Zusagen per Link</h2>
      <p class="muted small">Jeder Gast bekommt einen eigenen Link zu einer kleinen Einladungsseite und kann dort zu- oder absagen, Essenswünsche und Begleitung angeben. Die Antworten holt ihr mit einem Tipp in die Gästeliste. Dafür braucht es einen kleinen kostenlosen Online-Dienst (Cloudflare Worker) – die Anleitung liegt im Ordner <code>apps/hochzeit/rsvp-dienst</code>.</p>
      <label class="field"><span>Adresse des Dienstes</span><input id="rsvpUrl" value="${esc(state.rsvp?.url || '')}" placeholder="https://hochzeit-rsvp.dein-name.workers.dev"></label>
      ${state.rsvp?.url ? `<div class="actions wrap"><button class="btn btn-soft" data-action="rsvp-register">✓ Verbindung prüfen</button><button class="btn btn-soft" data-action="rsvp-fetch">📥 Antworten abrufen</button></div>
        <p class="muted small">${state.rsvp.registered ? '✅ Verbunden. Einladungslinks teilt ihr in der Gästeliste über 🔗.' : 'Noch nicht verbunden – tippt auf „Verbindung prüfen“.'}${state.rsvp.last ? ` Zuletzt abgerufen: ${new Date(state.rsvp.last).toLocaleString('de-DE')}.` : ''}</p>` : ''}
    </section>
    <section class="card">
      <h2>🖨️ Export & Druck</h2>
      <div class="actions wrap">
        <a class="btn btn-soft btn-sm" href="#/druck/gaeste">Gästeliste</a><a class="btn btn-soft btn-sm" href="#/druck/ablauf">Ablaufplan</a>
        <a class="btn btn-soft btn-sm" href="#/druck/budget">Budget</a><a class="btn btn-soft btn-sm" href="#/druck/sitzplan">Sitzplan</a><a class="btn btn-soft btn-sm" href="#/druck/aufgaben">Aufgaben</a>
      </div>
      <p class="muted small">Druckansicht öffnen und „Drucken“ wählen – dort lässt sich auch als PDF speichern. Tabellen für Excel:</p>
      <div class="actions wrap"><button class="btn btn-ghost btn-sm" data-action="csv-gaeste">📄 Gäste (CSV)</button><button class="btn btn-ghost btn-sm" data-action="csv-budget">📄 Budget (CSV)</button><button class="btn btn-ghost btn-sm" data-action="csv-aufgaben">📄 Aufgaben (CSV)</button></div>
    </section>
    <section class="card">
      <h2>Neu beginnen</h2>
      <p class="muted small">Löscht die gesamte Planung auf diesem Gerät.</p>
      <button class="btn btn-danger" data-action="reset">Alles löschen</button>
    </section>
    <p class="center small"><a href="../../">← Zurück zum App-Store</a></p>`;
}

function viewNotFound() { return '<h1>Nicht gefunden</h1><p><a href="#/">Zur Übersicht</a></p>'; }

/* =========================================================
   Router
   ========================================================= */
function route() {
  const nav = document.querySelector('.tabbar');
  if (!state) {
    nav.hidden = true;
    $('settingsBtn').hidden = true;
    view.innerHTML = viewSetup();
    bindSetup();
    return;
  }
  nav.hidden = false;
  $('settingsBtn').hidden = false;
  const [, page = '', arg] = location.hash.split('/');
  const pages = {
    '': viewOverview, termine: viewEvents, termin: () => viewEvent(arg), aufgaben: () => viewTasks(arg),
    gaeste: viewGuests, budget: viewBudget, einstellungen: viewSettings,
    sitzplan: viewSeating, dienstleister: viewVendors, druck: () => viewPrint(arg)
  };
  const y = window.scrollY;
  const same = route.last === location.hash;
  view.innerHTML = (pages[page] || viewNotFound)();
  route.last = location.hash;
  window.scrollTo(0, same ? y : 0);
  const tab = { termin: 'termine', sitzplan: 'gaeste', dienstleister: 'budget' }[page] ?? page;
  if (page === 'dienstleister') bindVendors();
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
}
window.addEventListener('hashchange', route);

/* =========================================================
   Aktionen
   ========================================================= */
view.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || !state) return;
  const a = el.dataset.action;
  const id = el.dataset.id;
  if (a === 'toggle-task') {
    const t = state.tasks.find((x) => x.id === id);
    t.done = el.checked; t.u = Date.now(); save();
    if (t.done) toast('Erledigt ✓');
    setTimeout(route, 250);
  } else if (a === 'edit-task') taskDialog(state.tasks.find((x) => x.id === id));
  else if (a === 'new-task') taskDialog(null);
  else if (a === 'toggle-done') { showDone = !showDone; route(); }
  else if (a === 'new-guest') guestDialog(null);
  else if (a === 'edit-guest') guestDialog(state.guests.find((x) => x.id === id));
  else if (a === 'cycle-rsvp') {
    const g = state.guests.find((x) => x.id === id);
    g.rsvp = { offen: 'ja', ja: 'nein', nein: 'offen' }[g.rsvp || 'offen']; g.u = Date.now(); save(); route();
  } else if (a === 'guest-filter') { guestFilter = el.dataset.f; route(); }
  else if (a === 'new-item') itemDialog(null);
  else if (a === 'edit-item') itemDialog(state.budget.items.find((x) => x.id === id));
  else if (a === 'del-sched') {
    const ev = state.events[el.dataset.ev];
    ev.schedule = ev.schedule.filter((s) => s.id !== id); save(); route();
  } else if (a === 'export') exportData();
  else if (a === 'import') { importMode = 'replace'; $('importFile').click(); }
  else if (a === 'import-merge') { importMode = 'merge'; $('importFile').click(); }
  else if (a === 'csv-gaeste') csvGuests();
  else if (a === 'csv-budget') csvBudget();
  else if (a === 'csv-aufgaben') csvTasks();
  else if (a === 'print') window.print();
  else if (a === 'add-table') tableDialog(null);
  else if (a === 'edit-table') tableDialog(state.tables.find((x) => x.id === id));
  else if (a === 'seat-guest') seatDialog(state.guests.find((x) => x.id === id));
  else if (a === 'unseat') { const g = state.guests.find((x) => x.id === id); g.table = ''; g.u = Date.now(); save(); route(); }
  else if (a === 'auto-seat') autoSeat();
  else if (a === 'seat-filter') { seatAll = !seatAll; route(); }
  else if (a === 'rsvp-register') rsvpRegister();
  else if (a === 'rsvp-fetch') rsvpFetch();
  else if (a === 'rsvp-link') rsvpShare(state.guests.find((x) => x.id === id));
  else if (a === 'vendor-search') vendorSearch();
  else if (a === 'vendor-locate') vendorLocate();
  else if (a === 'vendor-take') vendorTake(+el.dataset.i);
  else if (a === 'vendor-cat') { vendorCat = el.dataset.c; route(); }
  else if (a === 'reset') {
    if (!confirm('Wirklich die gesamte Planung löschen? Das kann nicht rückgängig gemacht werden.')) return;
    state = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* egal */ }
    location.hash = '#/'; route();
  }
});

view.addEventListener('change', (e) => {
  if (!state) return;
  const el = e.target;
  if (el.dataset.action === 'toggle-event') {
    const k = el.dataset.ev;
    state.events[k].on = el.checked;
    if (el.checked) { ensureTemplates(); ensureBudgetFor(k); }
    if (!CEREMONIES.some(isOn)) toast('Hinweis: Es ist keine Trauung mehr geplant.');
    save(); route();
    if (el.checked) toast(`${EV[k].name}: Aufgaben wurden ergänzt`);
  } else if (el.dataset.evField) {
    state.events[el.dataset.ev][el.dataset.evField] = el.value.trim ? el.value.trim() : el.value;
    save();
    if (['date', 'konf'].includes(el.dataset.evField)) route();
  } else if (el.id === 'budgetTotal') {
    if (isNegative(el.value)) { toast('Das Gesamtbudget darf nicht negativ sein.'); el.value = state.budget.total || ''; return; }
    state.budget.total = money(el.value); save(); route();
  } else if (el.id === 'rsvpUrl') {
    state.rsvp = { ...(state.rsvp || {}), url: el.value.trim().replace(/\/+$/, ''), registered: false }; save(); route();
  } else if (el.id === 'nameA' || el.id === 'nameB') {
    state.names[el.id === 'nameA' ? 'a' : 'b'] = el.value.trim(); save(); toast('Gespeichert');
  }
});
view.addEventListener('input', (e) => {
  if (e.target.id === 'guestSearch') {
    guestQuery = e.target.value;
    const pos = e.target.selectionStart;
    route();
    const s = $('guestSearch'); s.focus(); s.setSelectionRange(pos, pos);
  }
});
view.addEventListener('submit', (e) => {
  const form = e.target.closest('.sched-add');
  if (!form) return;
  e.preventDefault();
  const ev = state.events[form.dataset.ev];
  ev.schedule = ev.schedule || [];
  ev.schedule.push({ id: uid(), time: form.time.value, text: form.text.value.trim() });
  save(); route();
  document.querySelector('.sched-add input[name="text"]')?.focus();
});

/* ---------------- Dialoge ---------------- */
const dlg = $('dlg');
function openDialog({ title, body, onSave, onDelete }) {
  dlg.innerHTML = `<form class="dlg-form" autocomplete="off">
    <div class="dlg-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    <div class="dlg-body">${body}</div>
    <p class="error" role="alert"></p>
    <div class="dlg-actions">
      ${onDelete ? '<button type="button" class="btn btn-ghost danger" data-delete>Löschen</button>' : ''}
      <button type="button" class="btn btn-ghost" data-close>Abbrechen</button>
      <button type="submit" class="btn btn-primary">Speichern</button>
    </div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = onSave(new FormData(form), form);
    if (err) { form.querySelector('.error').textContent = err; return; }
    save(); dlg.close(); route();
  });
  dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
  if (onDelete) dlg.querySelector('[data-delete]').addEventListener('click', () => {
    if (!confirm('Wirklich löschen?')) return;
    onDelete(); save(); dlg.close(); route();
  });
  dlg.showModal();
  const first = form.querySelector('input:not([type=checkbox]):not([type=radio]), textarea');
  if (first && !first.value) first.focus();
}
const whoOptions = (sel) => ['', 'a', 'b', 'beide'].map((w) => `<option value="${w}" ${w === (sel || '') ? 'selected' : ''}>${w ? esc(whoLabel(w)) : '– niemand –'}</option>`).join('');

function taskDialog(t) {
  const isNew = !t;
  const evs = ['main', ...onEvents()];
  const due = t ? dueOf(t) : '';
  openDialog({
    title: isNew ? 'Neue Aufgabe' : 'Aufgabe bearbeiten',
    body: `
      <label class="field"><span>Aufgabe</span><input name="title" required maxlength="120" value="${esc(t?.title)}"></label>
      <div class="field-row">
        <label class="field"><span>Gehört zu</span><select name="event">${evs.map((k) => `<option value="${k}" ${k === (t?.event || 'main') ? 'selected' : ''}>${evIcon(k)} ${evName(k)}</option>`).join('')}</select></label>
        <label class="field"><span>Fällig am</span><input type="date" name="due" value="${esc(due || '')}"></label>
      </div>
      <label class="field"><span>Zuständig</span><select name="who">${whoOptions(t?.who)}</select></label>
      <label class="field"><span>Notiz</span><textarea name="note" rows="3">${esc(t?.note)}</textarea></label>
      ${t?.tpl && t.due ? '<p class="muted small">Das Datum wurde von Hand gesetzt. Leert ihr das Feld, wird es wieder automatisch berechnet.</p>' : ''}
      <label class="inline"><input type="checkbox" name="done" ${t?.done ? 'checked' : ''}> erledigt</label>`,
    onSave: (f) => {
      const title = f.get('title').trim();
      if (!title) return 'Bitte einen Titel eingeben.';
      const target = t || { id: uid(), offset: 0, due: null };
      const newDue = f.get('due') || null;
      Object.assign(target, { title, event: f.get('event'), who: f.get('who'), note: f.get('note').trim(), done: !!f.get('done') });
      // Datum nur speichern, wenn es von der automatischen Berechnung abweicht
      const auto = target.tpl ? dueOf({ ...target, due: null }) : null;
      target.due = newDue && newDue !== auto ? newDue : (target.tpl ? null : newDue);
      if (isNew) state.tasks.push(target);
    },
    onDelete: isNew ? null : () => {
      state.tasks = state.tasks.filter((x) => x.id !== t.id);
      if (t.tpl) state.removedTpl.push(t.tpl);
    }
  });
}

function guestDialog(g) {
  const isNew = !g;
  const inv = INVITABLE.filter(isOn);
  const evs = g ? g.events || [] : inv;
  openDialog({
    title: isNew ? 'Gast hinzufügen' : 'Gast bearbeiten',
    body: `
      <label class="field"><span>Name</span><input name="name" required maxlength="80" value="${esc(g?.name)}" placeholder="z. B. Tante Erika"></label>
      <div class="field-row">
        <label class="field"><span>Begleitpersonen</span><input type="number" name="plus" min="0" max="20" value="${g?.plus || 0}"></label>
        <label class="field"><span>Gruppe</span><select name="group">${W.guestGroups.map((x) => `<option ${x === g?.group ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Gast von</span><select name="side">${whoOptions(g?.side)}</select></label>
      <fieldset class="field"><legend>Eingeladen zu</legend>
        <div class="checks">${inv.map((k) => `<label class="inline"><input type="checkbox" name="ev" value="${k}" ${evs.includes(k) ? 'checked' : ''}> ${EV[k].icon} ${EV[k].name}</label>`).join('')}</div>
      </fieldset>
      <fieldset class="field"><legend>Antwort</legend>
        <div class="seg">${[['offen', 'offen'], ['ja', 'zugesagt'], ['nein', 'abgesagt']].map(([v, l]) => `<label><input type="radio" name="rsvp" value="${v}" ${v === (g?.rsvp || 'offen') ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      </fieldset>
      <label class="field"><span>Essen</span><select name="diet">${['alles', 'vegetarisch', 'vegan', 'Kindermenü', 'Allergie/Unverträglichkeit'].map((d) => `<option ${d === (g?.diet || 'alles') ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label class="field"><span>Notiz</span><input name="note" maxlength="140" value="${esc(g?.note)}" placeholder="Adresse, Allergien, Kinder …"></label>`,
    onSave: (f) => {
      const name = f.get('name').trim();
      if (!name) return 'Bitte einen Namen eingeben.';
      const target = g || { id: uid() };
      Object.assign(target, {
        name, plus: Math.max(0, parseInt(f.get('plus'), 10) || 0), group: f.get('group'), side: f.get('side'),
        events: f.getAll('ev'), rsvp: f.get('rsvp'), diet: f.get('diet'), note: f.get('note').trim(), u: Date.now()
      });
      if (isNew) state.guests.push(target);
      if (isNew) setTimeout(() => toast(`${name} hinzugefügt`), 50);
    },
    onDelete: isNew ? null : () => { state.guests = state.guests.filter((x) => x.id !== g.id); }
  });
}

function itemDialog(i) {
  const isNew = !i;
  openDialog({
    title: isNew ? 'Budgetposten' : i.name,
    body: `
      <div class="field-row">
        <label class="field"><span>Bezeichnung</span><input name="name" required maxlength="60" value="${esc(i?.name)}"></label>
        <label class="field"><span>Kategorie</span><select name="cat">${W.categories.map((c) => `<option ${c === (i?.cat || 'Sonstiges') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      </div>
      <div class="field-row">
        <label class="field"><span>Geplant (€)</span><input name="planned" inputmode="decimal" value="${num(i?.planned) || ''}"></label>
        <label class="field"><span>Tatsächlich (€)</span><input name="actual" inputmode="decimal" value="${num(i?.actual) || ''}"></label>
      </div>
      <label class="inline"><input type="checkbox" name="paid" ${i?.paid ? 'checked' : ''}> bezahlt</label>
      <label class="field"><span>Dienstleister</span><input name="vendor" maxlength="80" value="${esc(i?.vendor)}" placeholder="Firma oder Name"></label>
      <label class="field"><span>Kontakt</span><input name="contact" maxlength="120" value="${esc(i?.contact)}" placeholder="Telefon, E-Mail, Website"></label>
      <label class="field"><span>Notiz</span><textarea name="note" rows="2" placeholder="Anzahlung, Fristen, Vertrag …">${esc(i?.note)}</textarea></label>`,
    onSave: (f) => {
      const name = f.get('name').trim();
      if (!name) return 'Bitte eine Bezeichnung eingeben.';
      if (isNegative(f.get('planned')) || isNegative(f.get('actual'))) return 'Beträge dürfen nicht negativ sein.';
      const target = i || { id: uid() };
      Object.assign(target, { name, cat: f.get('cat'), planned: money(f.get('planned')), actual: money(f.get('actual')), paid: !!f.get('paid'),
        vendor: f.get('vendor').trim(), contact: f.get('contact').trim(), note: f.get('note').trim(), u: Date.now() });
      if (isNew) state.budget.items.push(target);
    },
    onDelete: isNew ? null : () => { state.budget.items = state.budget.items.filter((x) => x.id !== i.id); }
  });
}

/* ---------------- Export / Import ---------------- */
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'hochzeitsplaner', exported: new Date().toISOString(), data: state }, null, 2)], { type: 'application/json' });
  const name = `hochzeitsplanung-${todayIso()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Hochzeitsplanung', text: `Unsere Hochzeitsplanung (${coupleName()}) – in der App unter Einstellungen „Datei abgleichen“ öffnen.` })
      .then(() => toast('Geteilt ✓')).catch((e) => { if (e.name !== 'AbortError') downloadBlob(blob, name); });
    return;
  }
  downloadBlob(blob, name);
  toast('Datei wurde gespeichert');
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let importMode = 'replace';
$('importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const json = JSON.parse(await file.text());
    const data = json.app === 'hochzeitsplaner' ? json.data : null;
    if (!data || !data.events || !Array.isArray(data.tasks)) throw new Error('format');
    if (state && importMode === 'merge') {
      const r = mergeState(data);
      ensureTemplates(); save(); route();
      toast(`Abgeglichen: ${r.added} neu, ${r.updated} aktualisiert ✓`, 4000);
      return;
    }
    if (state && !confirm('Die aktuelle Planung auf diesem Gerät wird ersetzt. Fortfahren?')) return;
    state = data;
    ensureTemplates();
    save(); location.hash = '#/'; route();
    toast('Planung importiert ✓');
  } catch {
    toast('Die Datei konnte nicht gelesen werden.');
  }
});

/* =========================================================
   Abgleich zwischen beiden Partnern
   ========================================================= */
function mergeState(other) {
  let added = 0, updated = 0;
  const mergeList = (mine, theirs) => {
    const byId = new Map(mine.map((x) => [x.id, x]));
    for (const t of theirs || []) {
      const m = byId.get(t.id);
      if (!m) { mine.push(t); added++; }
      else if ((t.u || 0) > (m.u || 0)) { Object.assign(m, t); updated++; }
    }
  };
  mergeList(state.guests, other.guests);
  mergeList(state.tasks, other.tasks);
  state.budget.items = state.budget.items || [];
  mergeList(state.budget.items, other.budget && other.budget.items);
  state.tables = state.tables || [];
  mergeList(state.tables, other.tables);
  for (const k of EV_KEYS) {   // Termine: leere Felder ergänzen, Ablaufpunkte zusammenführen
    const a = state.events[k], b = other.events && other.events[k];
    if (!a || !b) continue;
    for (const f of ['date', 'time', 'place', 'address', 'notes']) if (!a[f] && b[f]) { a[f] = b[f]; updated++; }
    if (b.on && !a.on) a.on = true;
    a.schedule = a.schedule || [];
    mergeList(a.schedule, b.schedule);
  }
  if (!state.budget.total && other.budget && other.budget.total) state.budget.total = other.budget.total;
  if (!state.rsvp?.url && other.rsvp?.url) state.rsvp = other.rsvp;
  return { added, updated };
}

/* =========================================================
   Sitzplan
   ========================================================= */
let seatAll = false;
const seatGuests = () => state.guests.filter((g) => seatAll ? g.rsvp !== 'nein' : g.rsvp === 'ja');
const tablePersons = (t) => state.guests.filter((g) => g.table === t.id && g.rsvp !== 'nein').reduce((a, g) => a + guestPersons(g), 0);
function tableSvg(t) {
  const guests = state.guests.filter((g) => g.table === t.id && g.rsvp !== 'nein');
  const persons = tablePersons(t), n = Math.max(t.seats, 1);
  const seats = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const [x, y] = t.shape === 'eckig' ? (() => { const per = Math.ceil(n / 2), col = i % per, top = i < per; return [20 + (col + 0.5) * (120 / per), top ? 22 : 98]; })() : [80 + Math.cos(a) * 46, 60 + Math.sin(a) * 46];
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" class="${i < persons ? 'taken' : 'free'}"/>`;
  }).join('');
  const over = persons > t.seats;
  const kids = guests.filter((g) => g.diet === 'Kindermenü').length, allerg = guests.filter((g) => /Allergie|vegan|vegetarisch/.test(g.diet || '')).length;
  return `<svg viewBox="0 0 160 120" class="table-svg ${over ? 'over' : ''}" aria-hidden="true">
    ${t.shape === 'eckig' ? '<rect x="20" y="36" width="120" height="48" rx="8" class="tbl"/>' : '<circle cx="80" cy="60" r="32" class="tbl"/>'}
    ${seats}<text x="80" y="64" text-anchor="middle">${persons}/${t.seats}</text></svg>
    ${over ? `<p class="small warn">⚠️ ${persons - t.seats} Person(en) zu viel</p>` : ''}${kids ? `<p class="small muted">🧒 ${kids} Kindermenü</p>` : ''}${allerg ? `<p class="small muted">🥗 ${allerg} besondere Essenswünsche</p>` : ''}`;
}
function viewSeating() {
  state.tables = state.tables || [];
  const list = seatGuests();
  const free = list.filter((g) => !g.table || !state.tables.some((t) => t.id === g.table));
  const freeP = free.reduce((a, g) => a + guestPersons(g), 0);
  const seatsTotal = state.tables.reduce((a, t) => a + t.seats, 0);
  const needP = list.reduce((a, g) => a + guestPersons(g), 0);
  return `<a class="back" href="#/gaeste">‹ Gäste</a>
    <div class="page-head"><h1>Sitzplan</h1><button class="btn btn-primary btn-sm" data-action="add-table">+ Tisch</button></div>
    <p class="muted small">${needP} Personen ${seatAll ? '(zugesagt und offen)' : '(zugesagt)'} · ${seatsTotal} Plätze an ${state.tables.length} Tischen${needP > seatsTotal ? ` · <b>es fehlen ${needP - seatsTotal} Plätze</b>` : ''}</p>
    <div class="actions wrap"><button class="btn btn-soft btn-sm" data-action="auto-seat">✨ Automatisch verteilen</button><button class="btn btn-ghost btn-sm" data-action="seat-filter">${seatAll ? 'Nur Zusagen zeigen' : 'Auch offene Antworten einplanen'}</button><a class="btn btn-ghost btn-sm" href="#/druck/sitzplan">🖨️ Drucken</a></div>
    ${free.length ? `<section class="card"><h2>Noch ohne Platz <span class="muted small">(${freeP} Personen)</span></h2>
      <div class="chips">${free.map((g) => `<button class="chip-btn" data-action="seat-guest" data-id="${g.id}">${esc(g.name)}${g.plus ? ` +${g.plus}` : ''}${g.diet === 'Kindermenü' ? ' 🧒' : ''}</button>`).join('')}</div>
      <p class="muted small">Antippen, um einen Tisch zu wählen. Begleitpersonen sitzen automatisch mit am Tisch.</p></section>` : list.length ? '<p class="small">✅ Alle Gäste haben einen Platz.</p>' : '<p class="muted small">Sobald Gäste zusagen, könnt ihr sie hier an Tische setzen.</p>'}
    <div class="tables">${state.tables.map((t) => `<section class="card table-card">
      <div class="page-head"><h2>${esc(t.name)}</h2><button class="icon-btn" data-action="edit-table" data-id="${t.id}" aria-label="Tisch bearbeiten">✎</button></div>
      ${tableSvg(t)}
      <div class="chips">${state.guests.filter((g) => g.table === t.id && g.rsvp !== 'nein').map((g) => `<span class="chip">${esc(g.name)}${g.plus ? ` +${g.plus}` : ''}<button class="x" data-action="unseat" data-id="${g.id}" aria-label="${esc(g.name)} vom Tisch nehmen">✕</button></span>`).join('') || '<span class="muted small">noch leer</span>'}</div>
    </section>`).join('')}</div>
    <p class="muted small">Tipps: Paare und Familien zusammensetzen, Kinder in die Nähe der Eltern, ältere Gäste nicht direkt neben die Musik. Das Brautpaar sitzt oft an einem eigenen Tisch mit Trauzeugen.</p>`;
}
function tableDialog(t) {
  const isNew = !t;
  openDialog({
    title: isNew ? 'Tisch hinzufügen' : 'Tisch bearbeiten',
    body: `<label class="field"><span>Name</span><input name="name" maxlength="40" value="${esc(t?.name || `Tisch ${(state.tables || []).length + 1}`)}"></label>
      <div class="field-row"><label class="field"><span>Plätze</span><input type="number" name="seats" min="2" max="40" value="${t?.seats || 8}"></label>
      <label class="field"><span>Form</span><select name="shape"><option value="rund" ${t?.shape !== 'eckig' ? 'selected' : ''}>rund</option><option value="eckig" ${t?.shape === 'eckig' ? 'selected' : ''}>eckig</option></select></label></div>`,
    onSave: (f) => {
      const target = t || { id: uid() };
      Object.assign(target, { name: f.get('name').trim() || 'Tisch', seats: Math.min(40, Math.max(2, parseInt(f.get('seats'), 10) || 8)), shape: f.get('shape'), u: Date.now() });
      if (isNew) state.tables.push(target);
    },
    onDelete: isNew ? null : () => { state.tables = state.tables.filter((x) => x.id !== t.id); state.guests.forEach((g) => { if (g.table === t.id) g.table = ''; }); }
  });
}
function seatDialog(g) {
  if (!state.tables.length) { toast('Legt zuerst einen Tisch an.'); return; }
  openDialog({
    title: `Platz für ${g.name}${g.plus ? ` (+${g.plus})` : ''}`,
    body: `<div class="seat-pick">${state.tables.map((t) => { const freeS = t.seats - tablePersons(t); return `<label class="inline"><input type="radio" name="table" value="${t.id}" ${freeS < guestPersons(g) ? '' : ''}> ${esc(t.name)} <span class="muted small">(${Math.max(0, freeS)} frei${freeS < guestPersons(g) ? ', zu wenig Platz' : ''})</span></label>`; }).join('')}</div>`,
    onSave: (f) => { const tid = f.get('table'); if (!tid) return 'Bitte einen Tisch wählen.'; g.table = tid; g.u = Date.now(); }
  });
}
function autoSeat() {
  const list = seatGuests().filter((g) => !g.table || !state.tables.some((t) => t.id === g.table));
  if (!list.length) { toast('Alle Gäste haben schon einen Platz.'); return; }
  list.sort((a, b) => (a.side || '').localeCompare(b.side || '') || (a.group || '').localeCompare(b.group || '') || guestPersons(b) - guestPersons(a));
  let created = 0;
  for (const g of list) {
    let t = state.tables.find((x) => x.seats - tablePersons(x) >= guestPersons(g) && state.guests.some((o) => o.table === x.id && o.group === g.group && o.side === g.side))
      || state.tables.find((x) => x.seats - tablePersons(x) >= guestPersons(g));
    if (!t) { t = { id: uid(), name: `Tisch ${state.tables.length + 1}`, seats: Math.max(8, guestPersons(g)), shape: 'rund', u: Date.now() }; state.tables.push(t); created++; }
    g.table = t.id; g.u = Date.now();
  }
  save(); route();
  toast(`${list.length} Gäste verteilt${created ? `, ${created} Tisch(e) neu angelegt` : ''}. Ihr könnt alles anpassen.`, 4000);
}

/* =========================================================
   Druck & CSV
   ========================================================= */
function csvDownload(rows, name) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const txt = '﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n');
  downloadBlob(new Blob([txt], { type: 'text/csv;charset=utf-8' }), name);
  toast('Tabelle gespeichert – öffnet sich in Excel, Numbers oder LibreOffice.');
}
const rsvpText = { offen: 'offen', ja: 'zugesagt', nein: 'abgesagt' };
const tableName = (g) => (state.tables || []).find((t) => t.id === g.table)?.name || '';
function csvGuests() {
  csvDownload([['Name', 'Begleitung', 'Personen', 'Gruppe', 'Gast von', 'Eingeladen zu', 'Antwort', 'Essen', 'Tisch', 'Notiz'],
    ...state.guests.map((g) => [g.name, g.plus || 0, guestPersons(g), g.group || '', g.side ? whoLabel(g.side) : '', (g.events || []).filter(isOn).map((k) => EV[k].name).join(', '), rsvpText[g.rsvp || 'offen'], g.diet || '', tableName(g), g.note || ''])], `gaesteliste-${todayIso()}.csv`);
}
function csvBudget() {
  csvDownload([['Kategorie', 'Posten', 'Geplant (€)', 'Tatsächlich (€)', 'Bezahlt', 'Dienstleister', 'Kontakt', 'Notiz'],
    ...state.budget.items.map((i) => [i.cat, i.name, String(i.planned || 0).replace('.', ','), String(i.actual || 0).replace('.', ','), i.paid ? 'ja' : 'nein', i.vendor || '', i.contact || '', i.note || ''])], `budget-${todayIso()}.csv`);
}
function csvTasks() {
  csvDownload([['Aufgabe', 'Termin', 'Fällig', 'Zuständig', 'Erledigt', 'Notiz'],
    ...visibleTasks().map((t) => [t.title, evName(t.ev || 'main'), dueOf(t) ? fmtShort(dueOf(t)) : '', whoLabel(t.who), t.done ? 'ja' : 'nein', t.note || ''])], `aufgaben-${todayIso()}.csv`);
}
function viewPrint(what) {
  const head = (t) => `<div class="print-bar noprint"><a class="back" href="javascript:history.back()">‹ Zurück</a><button class="btn btn-primary btn-sm" data-action="print">🖨️ Drucken / PDF</button></div>
    <div class="print-page"><h1>${esc(t)}</h1><p class="muted small">${esc(coupleName())}${mainDate() ? ' · ' + fmtLong(mainDate()) : ''} · Stand ${fmtShort(todayIso())}</p>`;
  if (what === 'gaeste') {
    const list = [...state.guests].sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const s = guestStats();
    return head('Gästeliste') + `<p class="small">${s.invited} Personen eingeladen · ${s.yes} zugesagt · ${s.no} abgesagt · ${s.open} offen</p>
      <table class="print-table"><tr><th>Name</th><th>Pers.</th><th>Gruppe</th><th>Antwort</th><th>Essen</th><th>Tisch</th></tr>
      ${list.map((g) => `<tr><td>${esc(g.name)}</td><td>${guestPersons(g)}</td><td>${esc(g.group || '')}</td><td>${rsvpText[g.rsvp || 'offen']}</td><td>${esc(g.diet === 'alles' ? '' : g.diet || '')}</td><td>${esc(tableName(g))}</td></tr>`).join('')}</table></div>`;
  }
  if (what === 'budget') {
    const b = budgetStats();
    return head('Budget') + `<p class="small">Geplant ${euro(b.planned)} · erwartet ${euro(b.expected)} · bezahlt ${euro(b.paid)}${b.total ? ` · Budget ${euro(b.total)}` : ''}</p>
      <table class="print-table"><tr><th>Kategorie</th><th>Posten</th><th>Geplant</th><th>Tatsächlich</th><th>Bezahlt</th><th>Dienstleister</th></tr>
      ${state.budget.items.map((i) => `<tr><td>${esc(i.cat)}</td><td>${esc(i.name)}</td><td>${euro(i.planned)}</td><td>${i.actual ? euro(i.actual) : ''}</td><td>${i.paid ? '✓' : ''}</td><td>${esc(i.vendor || '')}</td></tr>`).join('')}</table></div>`;
  }
  if (what === 'ablauf') {
    return head('Ablaufplan') + onEvents().map((k) => { const e = state.events[k]; return `<h2>${EV[k].icon} ${esc(EV[k].name)}</h2><p class="small">${e.date ? fmtLong(e.date) : 'Datum offen'}${e.time ? `, ${esc(e.time)} Uhr` : ''}${e.place ? ` · ${esc(e.place)}` : ''}${e.address ? `, ${esc(e.address)}` : ''}</p>
      ${(e.schedule || []).length ? `<table class="print-table">${[...e.schedule].sort((a, b) => (a.time || '').localeCompare(b.time || '')).map((x) => `<tr><td style="width:70px">${esc(x.time || '')}</td><td>${esc(x.text)}</td></tr>`).join('')}</table>` : '<p class="muted small">Noch kein Ablauf eingetragen.</p>'}`; }).join('') + '</div>';
  }
  if (what === 'sitzplan') {
    return head('Sitzplan') + `<div class="print-tables">${(state.tables || []).map((t) => `<div class="pt"><h3>${esc(t.name)} <small>(${tablePersons(t)}/${t.seats})</small></h3><ul>${state.guests.filter((g) => g.table === t.id && g.rsvp !== 'nein').map((g) => `<li>${esc(g.name)}${g.plus ? ` + ${g.plus}` : ''}${g.diet && g.diet !== 'alles' ? ` <i>(${esc(g.diet)})</i>` : ''}</li>`).join('')}</ul></div>`).join('') || '<p>Noch keine Tische angelegt.</p>'}</div></div>`;
  }
  if (what === 'aufgaben') {
    const list = visibleTasks().filter((t) => !t.done).sort((a, b) => (dueOf(a) || '9').localeCompare(dueOf(b) || '9'));
    return head('Offene Aufgaben') + `<table class="print-table"><tr><th></th><th>Aufgabe</th><th>Fällig</th><th>Wer</th></tr>${list.map((t) => `<tr><td>☐</td><td>${esc(t.title)}</td><td>${dueOf(t) ? fmtShort(dueOf(t)) : ''}</td><td>${esc(whoLabel(t.who))}</td></tr>`).join('')}</table></div>`;
  }
  return viewNotFound();
}

/* =========================================================
   Online-Zusagen (RSVP) über einen kleinen Cloudflare-Worker
   ========================================================= */
const rsvpReady = () => !!(state && state.rsvp && state.rsvp.url && state.rsvp.registered);
const randKey = (n = 24) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, n);
async function sha256(t) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join(''); }
async function rsvpRegister() {
  const r = state.rsvp || {};
  if (!r.url) return;
  r.w = r.w || randKey(16); r.k = r.k || randKey(32);
  try {
    const res = await fetch(`${r.url}/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ w: r.w, keyHash: await sha256(r.k) }) });
    if (!res.ok) throw new Error(await res.text());
    r.registered = true; state.rsvp = r; save(); route();
    toast('Verbunden ✓ – jetzt könnt ihr Einladungslinks teilen.');
  } catch (e) { state.rsvp = r; save(); toast('Der Dienst antwortet nicht. Stimmt die Adresse und ist eure Seite in ALLOWED_ORIGINS eingetragen?', 6000); }
}
function rsvpLink(g) {
  g.token = g.token || randKey(12);
  const ev = (g.events || []).filter(isOn).map((k) => [EV[k].icon, EV[k].name, state.events[k].date || '', state.events[k].time || '', state.events[k].place || '']);
  const payload = { u: state.rsvp.url, w: state.rsvp.w, g: g.token, n: g.name, p: g.plus || 0, c: coupleName(), e: ev };
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return new URL(`rsvp.html#${b64}`, location.href).href;
}
async function rsvpShare(g) {
  const url = rsvpLink(g); save();
  const text = `Liebe/r ${g.name}, wir heiraten! 💍 Bitte sag uns hier, ob du dabei bist: ${url}`;
  if (navigator.share) { try { await navigator.share({ title: `Einladung von ${coupleName()}`, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Einladungstext mit Link kopiert – jetzt in den Messenger einfügen.', 4000); } catch { prompt('Link kopieren:', url); }
}
async function rsvpFetch() {
  const r = state.rsvp;
  if (!r || !r.url || !r.w) { toast('Richtet zuerst die Online-Zusagen in den Einstellungen ein.'); return; }
  try {
    const res = await fetch(`${r.url}/answers?w=${encodeURIComponent(r.w)}&k=${encodeURIComponent(r.k)}`);
    if (!res.ok) throw new Error('http');
    const list = await res.json();
    let n = 0;
    for (const a of list) {
      const g = state.guests.find((x) => x.token === a.g);
      if (!g || (g.answeredAt || 0) >= a.t) continue;
      g.rsvp = a.rsvp === 'ja' ? 'ja' : a.rsvp === 'nein' ? 'nein' : 'offen';
      if (a.plus !== undefined) g.plus = Math.max(0, Math.min(20, parseInt(a.plus, 10) || 0));
      if (a.diet) g.diet = a.diet;
      if (a.msg) g.note = [g.note, `Nachricht: ${a.msg}`].filter(Boolean).join(' · ').slice(0, 300);
      g.online = true; g.answeredAt = a.t; g.u = Date.now(); n++;
    }
    r.last = Date.now(); save(); route();
    toast(n ? `${n} neue Antwort(en) übernommen 🎉` : 'Keine neuen Antworten.', 4000);
  } catch { toast('Antworten konnten nicht abgerufen werden. Seid ihr online?', 4000); }
}

/* =========================================================
   Dienstleister in der Nähe (OpenStreetMap / Overpass)
   ========================================================= */
const VENDOR_CATS = [
  { id: 'foto', name: 'Fotograf', icon: '📷', budget: 'Fotografie & Video', q: ['["craft"="photographer"]', '["shop"="photo"]'] },
  { id: 'blumen', name: 'Florist', icon: '💐', budget: 'Blumen & Deko', q: ['["shop"="florist"]'] },
  { id: 'torte', name: 'Konditorei', icon: '🎂', budget: 'Location & Catering', q: ['["shop"="pastry"]', '["craft"="confectionery"]', '["shop"="confectionery"]'] },
  { id: 'mode', name: 'Braut- & Festmode', icon: '👗', budget: 'Kleidung & Styling', q: ['["shop"="wedding"]', '["shop"="clothes"]["clothes"~"wedding|bridal"]', '["shop"="bridal"]'] },
  { id: 'friseur', name: 'Friseur & Make-up', icon: '💇', budget: 'Kleidung & Styling', q: ['["shop"="hairdresser"]', '["shop"="beauty"]'] },
  { id: 'schmuck', name: 'Juwelier (Ringe)', icon: '💍', budget: 'Ringe', q: ['["shop"="jewelry"]'] },
  { id: 'location', name: 'Festsaal & Location', icon: '🏰', budget: 'Location & Catering', q: ['["amenity"="events_venue"]', '["amenity"="conference_centre"]', '["tourism"="hotel"]["stars"~"[3-5]"]'] },
  { id: 'druck', name: 'Druckerei (Karten)', icon: '✉️', budget: 'Papeterie', q: ['["shop"="copyshop"]', '["craft"="printer"]'] }
];
let vendorCat = 'foto', vendorRes = [], vendorMsg = '';
function viewVendors() {
  const vp = state.vendorPlace || {};
  return `<a class="back" href="#/budget">‹ Budget</a><h1>Dienstleister in der Nähe</h1>
    <p class="muted small">Daten von OpenStreetMap. Nicht jeder Betrieb ist eingetragen – schaut auch bei Empfehlungen aus dem Freundeskreis.</p>
    <section class="card"><div class="field-row"><label class="field"><span>Ort</span><input id="vPlace" value="${esc(vp.name || state.events[mainKey()]?.place || '')}" placeholder="z. B. Brühl"></label>
      <label class="field"><span>Umkreis</span><select id="vRadius">${[5, 10, 20, 30].map((k) => `<option value="${k}" ${(vp.r || 10) === k ? 'selected' : ''}>${k} km</option>`).join('')}</select></label></div>
      <div class="filter">${VENDOR_CATS.map((c) => `<button class="pill" data-action="vendor-cat" data-c="${c.id}" aria-pressed="${vendorCat === c.id}">${c.icon} ${c.name}</button>`).join('')}</div>
      <div class="actions wrap"><button class="btn btn-primary" data-action="vendor-search">🔎 Suchen</button><button class="btn btn-ghost" data-action="vendor-locate">📍 Mein Standort</button></div></section>
    <div id="vendorList">${vendorList()}</div>`;
}
function vendorList() {
  if (vendorMsg) return `<p class="muted">${esc(vendorMsg)}</p>`;
  if (!vendorRes.length) return '';
  return `<p class="muted small">${vendorRes.length} Treffer, nach Entfernung sortiert.</p>` + vendorRes.map((v, i) => `<section class="card vendor">
    <h3>${esc(v.name)}</h3><p class="small muted">${esc(v.addr || '')}${v.km != null ? ` · ${v.km.toFixed(1).replace('.', ',')} km` : ''}</p>
    <p class="small">${v.phone ? `📞 <a href="tel:${esc(v.phone)}">${esc(v.phone)}</a> ` : ''}${v.web ? `🌐 <a href="${esc(v.web)}" target="_blank" rel="noopener">Website</a> ` : ''}<a href="https://www.openstreetmap.org/${v.type}/${v.id}" target="_blank" rel="noopener">🗺️ Karte</a></p>
    <button class="btn btn-soft btn-sm" data-action="vendor-take" data-i="${i}">＋ Als Budgetposten übernehmen</button></section>`).join('');
}
function bindVendors() { /* Eingaben werden beim Suchen gelesen */ }
const kmBetween = (a, b) => { const R = 6371, r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
async function vendorLocate() {
  if (!navigator.geolocation) { toast('Standort nicht verfügbar.'); return; }
  navigator.geolocation.getCurrentPosition((p) => { state.vendorPlace = { name: 'Mein Standort', lat: p.coords.latitude, lon: p.coords.longitude, r: +$('vRadius').value }; save(); vendorSearch(true); }, () => toast('Standort nicht freigegeben.'));
}
async function vendorSearch(useSaved = false) {
  const name = $('vPlace').value.trim(), r = +$('vRadius').value;
  vendorMsg = 'Suche läuft …'; $('vendorList').innerHTML = vendorList();
  try {
    let vp = state.vendorPlace;
    if (!useSaved || !vp || vp.lat == null) {
      if (!name) { vendorMsg = 'Bitte einen Ort eingeben.'; $('vendorList').innerHTML = vendorList(); return; }
      if (!vp || vp.name !== name || vp.lat == null) {
        const g = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=de,at,ch&q=${encodeURIComponent(name)}`, { headers: { 'Accept-Language': 'de' } }).then((x) => x.json());
        if (!g.length) { vendorMsg = 'Ort nicht gefunden.'; $('vendorList').innerHTML = vendorList(); return; }
        vp = { name, lat: +g[0].lat, lon: +g[0].lon };
      }
    }
    vp.r = r; state.vendorPlace = vp; save();
    const cat = VENDOR_CATS.find((c) => c.id === vendorCat);
    const parts = cat.q.map((f) => `nwr${f}(around:${r * 1000},${vp.lat},${vp.lon});`).join('');
    const data = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(`[out:json][timeout:25];(${parts});out center tags 60;`) }).then((x) => x.json());
    vendorRes = (data.elements || []).filter((e) => e.tags && e.tags.name).map((e) => {
      const t = e.tags, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
      return { id: e.id, type: e.type, name: t.name, phone: t.phone || t['contact:phone'] || '', web: t.website || t['contact:website'] || '', addr: [[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), [t['addr:postcode'], t['addr:city']].filter(Boolean).join(' ')].filter(Boolean).join(', '), km: lat != null ? kmBetween(vp, { lat, lon }) : null, cat };
    }).sort((a, b) => (a.km ?? 99) - (b.km ?? 99)).slice(0, 40);
    vendorMsg = vendorRes.length ? '' : 'Keine Treffer in diesem Umkreis. Probiert einen größeren Umkreis.';
  } catch { vendorMsg = 'Suche nicht möglich – seid ihr online? Der OpenStreetMap-Dienst ist manchmal ausgelastet, dann bitte später noch einmal.'; }
  $('vendorList').innerHTML = vendorList();
}
function vendorTake(i) {
  const v = vendorRes[i];
  if (!v) return;
  const cat = W.categories.includes(v.cat.budget) ? v.cat.budget : 'Sonstiges';
  state.budget.items.push({ id: uid(), cat, name: v.cat.name, vendor: v.name, contact: [v.phone, v.web, v.addr].filter(Boolean).join(' · '), planned: 0, actual: 0, paid: false, note: 'aus der Dienstleistersuche', u: Date.now() });
  save(); toast(`„${v.name}“ im Budget ergänzt ✓`);
}

/* ---------------- Toast, Installation, Offline ---------------- */
let toastTimer;
function toast(text, ms = 3000) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; $('installBtn').hidden = false; });
$('installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt(); await deferredPrompt.userChoice;
  deferredPrompt = null; $('installBtn').hidden = true;
});
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (new URLSearchParams(location.search).has('install') && !isStandalone && isIOS) {
  setTimeout(() => toast('Zum Installieren: Teilen-Symbol antippen → „Zum Home-Bildschirm“', 9000), 600);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden && state && !dlg.open) route(); });

if (state) { ensureTemplates(); fixNegativeMoney(); state.tables = state.tables || []; }
route();
