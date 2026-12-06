'use strict';

/* =========================================================
   Beachplaner – anpassbare Menüleiste
   Bis zu 5 frei gewählte Einträge + „Mehr“ (immer rechts, enthält alles andere und die Einstellungen).
   Bearbeiten in den Einstellungen oder per langem Druck auf die Leiste; Startseite wählbar.
   Wird vor app.js geladen; nutzt dessen Zustand erst beim Aufruf.
   ========================================================= */
const MENU_ITEMS = {
  heute: { label: 'Heute', icon: '🏠', href: '#/heute', pages: ['heute'], desc: 'Nächstes Turnier, Training, Meldeschlüsse' },
  kalender: { label: 'Kalender', icon: '📅', href: '#/kalender', pages: ['kalender', 'plan', 'abos'], desc: 'Turniere und Training in Monat und Woche' },
  turniere: { label: 'Turniere', icon: '🏐', href: '#/turniere', pages: ['turniere', 't', 'neu'], desc: 'WVV, German Beach Tour und eigene' },
  saison: { label: 'Saison', icon: '📈', href: '#/saison', pages: ['saison'], desc: 'Ziele, Belastung, Kosten, Punkte' },
  ergebnisse: { label: 'Ergebnisse', icon: '🏆', href: '#/ergebnisse', pages: ['ergebnisse'], desc: 'Platzierungen und Statistik' },
  training: { label: 'Training', icon: '🏋️', href: '#/training', pages: ['training'], desc: 'Protokoll und Übungen' },
  winter: { label: 'Winter', icon: '❄️', href: '#/winter', pages: ['winter'], desc: 'WVV-Indoor-Turniere und Winterbilanz' },
  rangliste: { label: 'Rangliste', icon: '🏅', href: '#/rangliste', pages: ['rangliste'], desc: 'Dein Rang und die WVV-Top-20' },
  team: { label: 'Team', icon: '👥', href: '#/team', pages: ['team', 'join'], desc: 'Team oder Verein' },
  packliste: { label: 'Packliste', icon: '🎒', href: '#/packliste', pages: ['packliste'], desc: 'Was muss mit zum Turnier?' },
  regeln: { label: 'Regeln', icon: '📖', href: '#/regeln', pages: ['regeln'], desc: 'Beach-Regeln und Handzeichen' }
};
const MENU_DEFAULT = ['heute', 'kalender', 'turniere', 'saison'];
const MENU_MIN = 2, MENU_MAX = 5;
function menuOrder() {
  const saved = (state.settings.menuOrder || []).filter((id) => MENU_ITEMS[id]);
  const base = saved.length ? saved : [...MENU_DEFAULT, ...Object.keys(MENU_ITEMS).filter((id) => !MENU_DEFAULT.includes(id))];
  return [...base, ...Object.keys(MENU_ITEMS).filter((id) => !base.includes(id))];
}
function menuOn() { const on = (state.settings.menuOn || MENU_DEFAULT).filter((id) => MENU_ITEMS[id]); return on.length ? on : [...MENU_DEFAULT]; }
const menuBar = () => { const on = menuOn(); return menuOrder().filter((id) => on.includes(id)); };
const startId = () => (MENU_ITEMS[state.settings.start] ? state.settings.start : 'heute');
function renderTabbar(page) {
  const nav = document.querySelector('.tabbar');
  const bar = menuBar();
  const act = bar.find((id) => MENU_ITEMS[id].pages.includes(page)) || (page === 'einstellungen' || page === 'mehr' || Object.values(MENU_ITEMS).some((m) => m.pages.includes(page)) ? 'mehr' : '');
  const label = (id) => (id === 'team' && state.settings.mode === 'trainer' ? 'Verein' : MENU_ITEMS[id].label);
  nav.innerHTML = bar.map((id) => `<a href="${MENU_ITEMS[id].href}" class="${act === id ? 'on' : ''}"><span aria-hidden="true">${MENU_ITEMS[id].icon}</span>${label(id)}</a>`).join('')
    + `<a href="#/mehr" class="${act === 'mehr' ? 'on' : ''}"><span aria-hidden="true">☰</span>Mehr</a>`;
  nav.dataset.count = bar.length + 1;
  const brand = document.querySelector('.brand');
  if (brand) brand.setAttribute('href', MENU_ITEMS[startId()].href);
}
function menuEditor() {
  const order = menuOrder(), bar = menuBar();
  const row = (id, on, first, last) => { const m = MENU_ITEMS[id]; return `<li class="${on ? 'on' : ''}"><label><input type="checkbox" data-menu-on="${id}" ${on ? 'checked' : ''}><span class="mi">${m.icon}</span><span><b>${m.label}</b><small>${m.desc}</small></span></label>
    ${on ? `<span class="mmove"><button type="button" data-menu-up="${id}" ${first ? 'disabled' : ''} aria-label="${m.label} nach links">▲</button><button type="button" data-menu-down="${id}" ${last ? 'disabled' : ''} aria-label="${m.label} nach rechts">▼</button></span>` : ''}</li>`; };
  return `<div class="menu-edit">
    <div class="mprev" aria-label="Vorschau">${bar.map((id) => `<span><i>${MENU_ITEMS[id].icon}</i>${MENU_ITEMS[id].label}</span>`).join('')}<span class="fix"><i>☰</i>Mehr</span></div>
    <p class="small muted">${bar.length} von ${MENU_MAX} Plätzen belegt · „Mehr“ steht immer rechts und enthält alles andere und die Einstellungen.</p>
    <p class="mhead">In der Leiste</p><ul class="mlist">${bar.map((id, i) => row(id, true, i === 0, i === bar.length - 1)).join('')}</ul>
    <p class="mhead">Unter „Mehr“</p><ul class="mlist">${order.filter((id) => !bar.includes(id)).map((id) => row(id, false)).join('')}</ul>
    <label class="field">Startseite beim Öffnen<select data-menu-start>${Object.entries(MENU_ITEMS).map(([id, m]) => `<option value="${id}" ${startId() === id ? 'selected' : ''}>${m.icon} ${m.label}</option>`).join('')}</select></label>
    <button type="button" class="btn btn-sm" data-menu-reset>Auf Standard zurücksetzen</button></div>`;
}
function refreshMenuUi() {
  document.querySelectorAll('.menu-edit').forEach((el) => { el.outerHTML = menuEditor(); });
  const page = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  renderTabbar(page || startId());
  if (page === 'mehr') route(true);
}
function openMenuDialog() {
  const dlg = $('dlg');
  dlg.innerHTML = `<div class="d-head"><h2>☰ Menü anpassen</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>${menuEditor()}<form method="dialog"><button class="btn btn-primary btn-block" style="margin-top:12px">Fertig</button></form>`;
  if (!dlg.open) dlg.showModal();
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.menuOn) {
    const on = menuOn().filter((id) => id !== t.dataset.menuOn);
    if (t.checked) on.push(t.dataset.menuOn);
    if (on.length > MENU_MAX) { t.checked = false; toast(`Höchstens ${MENU_MAX} Einträge plus „Mehr“`); return; }
    if (on.length < MENU_MIN) { t.checked = true; toast(`Mindestens ${MENU_MIN} Einträge bleiben in der Leiste`); return; }
    const bar = menuBar().filter((id) => on.includes(id));
    if (t.checked) bar.push(t.dataset.menuOn);
    state.settings.menuOn = on; state.settings.menuOrder = [...bar, ...menuOrder().filter((id) => !bar.includes(id))];
    save(false); refreshMenuUi();
  } else if (t.hasAttribute('data-menu-start')) {
    state.settings.start = t.value; save(false); refreshMenuUi(); toast(`Die App startet mit „${MENU_ITEMS[t.value].label}“`);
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
    state.settings.menuOrder = [...bar, ...menuOrder().filter((x) => !bar.includes(x))]; save(false); refreshMenuUi();
  } else if (b.hasAttribute('data-menu-reset')) {
    delete state.settings.menuOrder; delete state.settings.menuOn; delete state.settings.start; save(false); refreshMenuUi(); toast('Menü zurückgesetzt');
  }
});
(() => {
  const nav = document.querySelector('.tabbar');
  let timer = null, fired = false, sx = 0, sy = 0;
  nav.addEventListener('pointerdown', (e) => { fired = false; sx = e.clientX; sy = e.clientY; clearTimeout(timer); timer = setTimeout(() => { fired = true; if (navigator.vibrate) navigator.vibrate(30); openMenuDialog(); }, 550); });
  const cancel = () => clearTimeout(timer);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => nav.addEventListener(ev, cancel));
  nav.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
  nav.addEventListener('click', (e) => { if (fired) { e.preventDefault(); fired = false; } }, true);
  nav.addEventListener('contextmenu', (e) => e.preventDefault());
})();
