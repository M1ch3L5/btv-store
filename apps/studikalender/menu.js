'use strict';

/* =========================================================
   Studi-Kalender – anpassbare Menüleiste
   – bis zu 5 frei gewählte Einträge, „Mehr“ immer ganz rechts
   – Einstellungen bleiben fest unter „Mehr“
   – Bearbeiten in den Einstellungen oder per langem Druck auf die Leiste
   – frei wählbare Startseite
   Wird vor app.js geladen und nutzt dessen Funktionen erst beim Aufruf.
   ========================================================= */

const MENU_ITEMS = {
  heute: { label: 'Heute', icon: '📋', href: '#/', pages: [''], desc: 'Die nächsten drei Wochen' },
  tag: { label: 'Tag', icon: '🕘', href: '#/tag', pages: ['tag'], desc: 'Tagesansicht mit Zeitraster' },
  woche: { label: 'Woche', icon: '🗓️', href: '#/woche', pages: ['woche'], desc: 'Wochenansicht mit Zeitraster' },
  monat: { label: 'Monat', icon: '📅', href: '#/monat', pages: ['monat'], desc: 'Monatsübersicht' },
  lernen: { label: 'Lernen', icon: '📚', href: '#/lernen', pages: ['lernen'], desc: 'Prüfungen und Lernpläne' },
  mensa: { label: 'Mensa', icon: '🍽️', href: '#/mensa', pages: ['mensa'], desc: 'Speiseplan deiner Mensa' },
  ferien: { label: 'Ferien', icon: '🎉', href: '#/ferien', pages: ['ferien'], desc: 'Feiertage & Schulferien' },
  abos: { label: 'Abos', icon: '🔗', href: '#/abos', pages: ['abos'], desc: 'Abonnierte Kalender' },
  neu: { label: 'Neu', icon: '➕', href: '#/neu', pages: ['neu', 'bearbeiten'], desc: 'Neuen Termin eintragen' }
};
const MENU_DEFAULT = ['heute', 'woche', 'monat', 'lernen'];
const MENU_MIN = 2, MENU_MAX = 5;

/* Reihenfolge aller Einträge und Auswahl für die Leiste */
function menuOrder() {
  const saved = (state.settings.menuOrder || []).filter((id) => MENU_ITEMS[id]);
  const rest = Object.keys(MENU_ITEMS).filter((id) => !saved.includes(id));
  const base = saved.length ? saved : [...MENU_DEFAULT, ...Object.keys(MENU_ITEMS).filter((id) => !MENU_DEFAULT.includes(id))];
  return [...base, ...rest.filter((id) => !base.includes(id))];
}
function menuOn() {
  const on = (state.settings.menuOn || MENU_DEFAULT).filter((id) => MENU_ITEMS[id]);
  return on.length ? on : [...MENU_DEFAULT];
}
const menuBar = () => { const on = menuOn(); return menuOrder().filter((id) => on.includes(id)); };
const startId = () => (MENU_ITEMS[state.settings.start] ? state.settings.start : 'heute');

/* Welcher Eintrag leuchtet für die aktuelle Seite? */
function activeTab(page) {
  const bar = menuBar();
  const hit = bar.find((id) => MENU_ITEMS[id].pages.includes(page));
  if (hit) return hit;
  if (page === 'tag' && bar.includes('woche')) return 'woche';
  if (page === 'woche' && bar.includes('tag')) return 'tag';
  if (['neu', 'bearbeiten'].includes(page)) return '';
  return 'mehr';
}
function renderTabbar(page) {
  const nav = document.querySelector('.tabbar');
  const act = activeTab(page);
  nav.innerHTML = menuBar().map((id) => { const m = MENU_ITEMS[id]; return `<a href="${m.href}" data-tab="${id}" class="${act === id ? 'on' : ''}"><span aria-hidden="true">${m.icon}</span>${m.label}</a>`; }).join('')
    + `<a href="#/mehr" data-tab="mehr" class="${act === 'mehr' ? 'on' : ''}"><span aria-hidden="true">☰</span>Mehr</a>`;
  nav.dataset.count = menuBar().length + 1;
  const brand = document.querySelector('.brand');
  if (brand) brand.setAttribute('href', MENU_ITEMS[startId()].href);
}

/* ---------------- Mehr-Seite: alles, was nicht in der Leiste ist ---------------- */
function moreTiles() {
  const s = state.settings;
  const bar = menuBar();
  const sub = {
    mensa: s.mensa ? s.mensa.name : 'Speiseplan deiner Mensa (OpenMensa)',
    ferien: s.region ? REGIONS[s.region] : 'Bundesland wählen',
    abos: `${state.subs.length} ${state.subs.length === 1 ? 'Abo' : 'Abos'} · Stundenplan, Spielplan …`
  };
  const tiles = menuOrder().filter((id) => !bar.includes(id) && id !== 'neu')
    .map((id) => ({ href: MENU_ITEMS[id].href, icon: MENU_ITEMS[id].icon, label: id === 'ferien' ? 'Feiertage & Ferien' : id === 'abos' ? 'Kalender-Abos' : MENU_ITEMS[id].label, desc: sub[id] || MENU_ITEMS[id].desc }));
  tiles.push({ href: '#/einstellungen', icon: '⚙️', label: 'Einstellungen', desc: 'Menü, Wochenende, Semester, Export, Sicherung' });
  return `<div class="more-grid">${tiles.map((t) => `<a class="card more-tile" href="${t.href}"><span>${t.icon}</span><span><b>${esc(t.label)}</b><small>${esc(t.desc)}</small></span></a>`).join('')}</div>
    <p class="center small"><button class="link" data-menu-edit>☰ Menü anpassen</button></p>`;
}

/* ---------------- Editor (Einstellungen und Dialog) ---------------- */
function menuEditor() {
  const order = menuOrder(), bar = menuBar();
  const row = (id, isOn, first, last) => { const m = MENU_ITEMS[id]; return `<li class="${isOn ? 'on' : ''}">
      <label><input type="checkbox" data-menu-on="${id}" ${isOn ? 'checked' : ''}><span class="mi">${m.icon}</span><span><b>${m.label}</b><small>${m.desc}</small></span></label>
      ${isOn ? `<span class="mmove"><button type="button" data-menu-up="${id}" ${first ? 'disabled' : ''} aria-label="${m.label} nach links">▲</button><button type="button" data-menu-down="${id}" ${last ? 'disabled' : ''} aria-label="${m.label} nach rechts">▼</button></span>` : ''}</li>`; };
  return `<div class="menu-edit">
    <div class="mprev" aria-label="Vorschau der Menüleiste">${bar.map((id) => `<span><i>${MENU_ITEMS[id].icon}</i>${MENU_ITEMS[id].label}</span>`).join('')}<span class="fix"><i>☰</i>Mehr</span></div>
    <p class="small muted">${bar.length} von ${MENU_MAX} Plätzen belegt · „Mehr“ steht immer rechts und enthält alles andere und die Einstellungen.</p>
    <p class="mhead">In der Leiste</p>
    <ul class="mlist">${bar.map((id, i) => row(id, true, i === 0, i === bar.length - 1)).join('')}
      <li class="fixed"><label><input type="checkbox" checked disabled><span class="mi">☰</span><span><b>Mehr</b><small>immer ganz rechts</small></span></label></li></ul>
    <p class="mhead">Unter „Mehr“</p>
    <ul class="mlist">${order.filter((id) => !bar.includes(id)).map((id) => row(id, false)).join('')}
      <li class="fixed"><label><input type="checkbox" disabled><span class="mi">⚙️</span><span><b>Einstellungen</b><small>bleiben immer unter „Mehr“</small></span></label></li></ul>
    <label class="field">Startseite beim Öffnen<select data-menu-start>${Object.entries(MENU_ITEMS).filter(([id]) => id !== 'neu').map(([id, m]) => `<option value="${id}" ${startId() === id ? 'selected' : ''}>${m.icon} ${m.label === 'Ferien' ? 'Feiertage & Ferien' : m.label}</option>`).join('')}</select></label>
    <button type="button" class="btn btn-soft btn-sm" data-menu-reset>Auf Standard zurücksetzen</button>
  </div>`;
}
function refreshMenuUi() {
  document.querySelectorAll('.menu-edit').forEach((el) => { el.outerHTML = menuEditor(); });
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  renderTabbar(path.split('/')[0]);
  if (path.split('/')[0] === 'mehr') route();
}
function openMenuDialog() {
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="d-head"><span class="d-type">☰ Menü anpassen</span><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>
    ${menuEditor()}<form method="dialog"><button class="btn btn-primary btn-block" style="margin-top:12px">Fertig</button></form>`;
  if (!dlg.open) dlg.showModal();
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.menuOn) {
    const on = menuOn().filter((id) => id !== t.dataset.menuOn);
    if (t.checked) on.push(t.dataset.menuOn);
    if (on.length > MENU_MAX) { t.checked = false; toast(`Höchstens ${MENU_MAX} Einträge plus „Mehr“ passen in die Leiste`); return; }
    if (on.length < MENU_MIN) { t.checked = true; toast(`Mindestens ${MENU_MIN} Einträge sollen in der Leiste bleiben`); return; }
    const bar = menuBar().filter((id) => on.includes(id));
    if (t.checked) bar.push(t.dataset.menuOn);
    state.settings.menuOn = on; state.settings.menuOrder = [...bar, ...menuOrder().filter((id) => !bar.includes(id))];
    save(); refreshMenuUi();
  } else if (t.hasAttribute('data-menu-start')) {
    state.settings.start = t.value; save(); renderTabbar(location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]);
    toast(`Die App startet jetzt mit „${MENU_ITEMS[t.value].label}“`);
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-menu-edit')) { openMenuDialog(); return; }
  const up = b.dataset.menuUp, down = b.dataset.menuDown;
  if (up || down) {
    const bar = menuBar(), id = up || down, i = bar.indexOf(id), j = up ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= bar.length) return;
    [bar[i], bar[j]] = [bar[j], bar[i]];
    state.settings.menuOrder = [...bar, ...menuOrder().filter((x) => !bar.includes(x))]; save(); refreshMenuUi();
    const again = document.querySelector(`[data-menu-${up ? 'up' : 'down'}="${id}"]`);
    if (again && !again.disabled) again.focus();
  } else if (b.hasAttribute('data-menu-reset')) {
    delete state.settings.menuOrder; delete state.settings.menuOn; delete state.settings.start;
    save(); refreshMenuUi(); toast('Menü zurückgesetzt');
  }
});

/* Langes Drücken auf die Leiste öffnet den Editor */
(() => {
  const nav = document.querySelector('.tabbar');
  let timer = null, fired = false, sx = 0, sy = 0;
  nav.addEventListener('pointerdown', (e) => {
    fired = false; sx = e.clientX; sy = e.clientY;
    clearTimeout(timer);
    timer = setTimeout(() => { fired = true; if (navigator.vibrate) navigator.vibrate(30); openMenuDialog(); }, 550);
  });
  const cancel = () => clearTimeout(timer);
  nav.addEventListener('pointerup', cancel);
  nav.addEventListener('pointerleave', cancel);
  nav.addEventListener('pointercancel', cancel);
  nav.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
  nav.addEventListener('click', (e) => { if (fired) { e.preventDefault(); fired = false; } }, true);
  nav.addEventListener('contextmenu', (e) => e.preventDefault());
})();

/* Startseite: nur beim Öffnen ohne bestimmte Adresse */
(() => {
  if (location.hash && location.hash !== '#' && location.hash !== '#/') return;
  try {
    const st = JSON.parse(localStorage.getItem('studikal.v1') || '{}');
    const id = st.settings && st.settings.start;
    if (id && id !== 'heute' && MENU_ITEMS[id]) history.replaceState(null, '', MENU_ITEMS[id].href);
  } catch { /* egal */ }
})();
