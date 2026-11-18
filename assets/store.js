'use strict';

(function () {
  const apps = window.APPS || [];
  const grid = document.getElementById('grid');
  const chips = document.getElementById('chips');
  const search = document.getElementById('search');
  const dlg = document.getElementById('detail');
  let category = 'Alle';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  document.getElementById('year').textContent = new Date().getFullYear();

  /* Kategorien */
  const cats = ['Alle', ...new Set(apps.map((a) => a.category))];
  cats.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = c;
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => { category = c; render(); });
    chips.appendChild(b);
  });

  function render() {
    const q = search.value.trim().toLowerCase();
    chips.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-selected', String(b.textContent === category)));

    const list = apps.filter((a) =>
      (category === 'Alle' || a.category === category) &&
      (!q || [a.name, a.tagline, a.description, a.category].join(' ').toLowerCase().includes(q))
    );

    grid.innerHTML = list.map((a) => `
      <article class="app-card" style="--app-color:${esc(a.color || '#3b6cf6')}">
        <button class="app-hit" data-id="${esc(a.id)}" aria-label="Details zu ${esc(a.name)}"></button>
        <img class="app-icon" src="${esc(a.icon)}" alt="" width="72" height="72">
        <div class="app-info">
          <h3>${esc(a.name)}</h3>
          <p class="muted">${esc(a.tagline)}</p>
          <span class="tag">${esc(a.category)}${a.offline ? ' · offline' : ''}</span>
        </div>
        <a class="btn btn-get" href="${esc(a.url)}">Öffnen</a>
      </article>`).join('') + (category === 'Alle' && !q ? `
      <article class="app-card soon" aria-label="Weitere Apps folgen">
        <div class="app-icon soon-icon">＋</div>
        <div class="app-info">
          <h3>Bald mehr</h3>
          <p class="muted">Weitere Apps sind in Arbeit.</p>
        </div>
      </article>` : '');

    document.getElementById('noResults').hidden = list.length > 0;
    grid.querySelectorAll('.app-hit').forEach((b) => b.addEventListener('click', () => openDetail(b.dataset.id)));
  }

  function openDetail(id) {
    const a = apps.find((x) => x.id === id);
    if (!a) return;
    document.getElementById('dIcon').src = a.icon;
    document.getElementById('dTitle').textContent = a.name;
    document.getElementById('dTagline').textContent = a.tagline;
    document.getElementById('dOpen').href = a.url;
    document.getElementById('dInstall').href = a.url + '?install';
    document.getElementById('dDesc').textContent = a.description;
    document.getElementById('dFeatures').innerHTML = a.features.map((f) => `<li>${esc(f)}</li>`).join('');
    document.getElementById('dFacts').innerHTML = [
      ['Kategorie', a.category], ['Version', a.version], ['Größe', a.size], ['Offline', a.offline ? 'Ja' : 'Nein']
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    document.getElementById('dHint').textContent = isIOS
      ? 'Tipp: Öffne die App in Safari und wähle Teilen → „Zum Home-Bildschirm“.'
      : 'Tipp: In der App erscheint oben der Knopf „Installieren“, alternativ das Symbol in der Adressleiste.';
    dlg.showModal();
  }

  document.getElementById('dClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  search.addEventListener('input', render);
  render();
})();
