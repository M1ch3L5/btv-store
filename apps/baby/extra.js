'use strict';

/* =========================================================
   Babyphasen – Bereich „Weiteres“
   – Tagebuch mit Fotos (Fotos in IndexedDB) und Messwerten
   – Wachstumskurven nach WHO-Perzentilen
   – U-Untersuchungen U1–U9 und Impfungen nach STIKO, als Kalender (.ics)
   – Mutterschutz, Fristen und eine Elterngeld-Schätzung
   Dieses Skript wird vor app.js geladen und nutzt dessen Hilfsfunktionen
   erst beim Aufruf.
   ========================================================= */

/* ---------------- Foto-Speicher (IndexedDB) ---------------- */
const PhotoDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('baby-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('fotos', mode); const q = fn(t.objectStore('fotos')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return {
    get: (id) => tx('readonly', (s) => s.get(id)),
    put: (id, blob) => tx('readwrite', (s) => { s.put(blob, id); }),
    del: (id) => tx('readwrite', (s) => { s.delete(id); })
  };
})();
const photoUrls = new Map();
async function fillPhotos(root = document) {
  for (const img of root.querySelectorAll('img[data-photo]')) {
    const id = img.dataset.photo;
    if (!photoUrls.has(id)) {
      try { const b = await PhotoDB.get(id); if (b) photoUrls.set(id, URL.createObjectURL(b)); } catch { /* egal */ }
    }
    if (photoUrls.has(id)) img.src = photoUrls.get(id); else img.closest('.d-photo')?.remove();
  }
}
/* Fotos verkleinern, damit der Speicher nicht volläuft (max. 1600 px, JPEG) */
async function shrinkPhoto(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.85));
}

/* ---------------- Gemeinsames ---------------- */
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
const fmtShort = (d) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
const euro = (n) => Math.round(n).toLocaleString('de-DE') + ' €';
const num = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function extraState() {
  state.diary = state.diary || [];
  state.checks = state.checks || {};
  state.eg = state.eg || {};
  state.ms = state.ms || {};
  return state;
}
/* Startpunkt für Alter (Geburt) bzw. voraussichtlich (Termin) */
function birthRef() {
  if (state.birth) return { d: parse(state.birth), real: true };
  if (state.due) return { d: parse(state.due), real: false };
  return null;
}

/* ---------------- Übersicht ---------------- */
function viewMore() {
  extraState();
  const next = nextCheckup();
  const tiles = [
    ['tagebuch', '📔', 'Tagebuch', `${plural(state.diary.length, 'Eintrag', 'Einträge')} mit Fotos und Messwerten`],
    ['wachstum', '📈', 'Wachstumskurven', 'Gewicht, Länge und Kopfumfang nach WHO-Perzentilen'],
    ['vorsorge', '🩺', 'U-Untersuchungen & Impfungen', next ? `Als Nächstes: ${next.title} ab ${fmtShort(next.from)}` : 'U1 bis U9 und STIKO-Impfungen als Kalender'],
    ['fristen', '📅', 'Mutterschutz & Fristen', 'Schutzfristen, Anträge und Anmeldungen'],
    ['elterngeld', '💶', 'Elterngeld-Schätzung', 'Basiselterngeld und ElterngeldPlus grob berechnen'],
    ['sichern', '💾', 'Sichern & Übertragen', 'Tagebuch inklusive Fotos als Datei speichern']
  ];
  return `<h1>Weiteres</h1>
    <div class="more-grid">${tiles.map(([r, ic, t, s]) => `<a class="card more-tile" href="#/${r}"><span class="mt-ic" aria-hidden="true">${ic}</span><span><b>${t}</b><small>${esc(s)}</small></span></a>`).join('')}</div>`;
}

/* ---------------- Tagebuch ---------------- */
function viewDiary() {
  extraState();
  const ref = birthRef();
  const list = state.diary.slice().sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
  const ageAt = (date) => {
    if (!ref || !ref.real) return '';
    const d = diffDays(parse(state.birth), parse(date));
    if (d < 0) return 'vor der Geburt';
    if (d === 0) return 'Tag der Geburt 🎉';
    if (d < 14) return plural(d, 'Tag', 'Tage') + ' alt';
    if (d < 92) return plural(Math.floor(d / 7), 'Woche', 'Wochen') + ' alt';
    const m = Math.floor(d / 30.4375);
    return m < 24 ? plural(m, 'Monat', 'Monate') + ' alt' : plural(Math.floor(m / 12), 'Jahr', 'Jahre') + (m % 12 ? ' ' + m % 12 + ' M.' : '') + ' alt';
  };
  const meas = (e) => [e.kg && `⚖️ ${fmtNum(e.kg)} kg`, e.cm && `📏 ${fmtNum(e.cm)} cm`, e.kopf && `⭕ ${fmtNum(e.kopf)} cm Kopf`].filter(Boolean).join(' · ');
  return `<a class="back" href="#/mehr">‹ Weiteres</a>
    <h1>📔 Tagebuch</h1>
    <button class="btn btn-primary btn-block" data-action="diary-new">＋ Neuer Eintrag</button>
    <p class="muted small" style="margin-top:8px">Erste Male, Fotos, Messwerte von der U-Untersuchung: Alles bleibt nur auf diesem Gerät. Messwerte erscheinen automatisch in den Wachstumskurven.</p>
    ${list.length ? list.map((e) => `<article class="card diary">
      ${e.photo ? `<div class="d-photo"><img data-photo="${esc(e.id)}" alt="Foto vom ${esc(fmtDate(parse(e.date)))}"></div>` : ''}
      <div class="d-head"><b>${esc(fmtDate(parse(e.date)))}</b><span class="muted small">${esc(ageAt(e.date))}</span></div>
      ${e.title ? `<h2>${esc(e.title)}</h2>` : ''}
      ${e.text ? `<p class="d-text">${esc(e.text)}</p>` : ''}
      ${meas(e) ? `<p class="d-meas">${meas(e)}</p>` : ''}
      <div class="d-actions"><button class="link" data-action="diary-edit" data-id="${esc(e.id)}">Bearbeiten</button><button class="link" data-action="diary-del" data-id="${esc(e.id)}">Löschen</button></div>
    </article>`).join('') : '<section class="card center muted"><div style="font-size:2.4rem">📷</div><p>Noch keine Einträge. Halte das erste Lächeln, den ersten Zahn oder einfach einen schönen Tag fest.</p></section>'}`;
}
const FIRSTS = ['Erstes Lächeln', 'Dreht sich zum ersten Mal', 'Erster Zahn', 'Sitzt allein', 'Krabbelt', 'Erster Brei', 'Erste Schritte', 'Erstes Wort', 'Schläft durch'];
function diaryDialog(id) {
  extraState();
  const e = state.diary.find((x) => x.id === id) || { date: iso(today()) };
  const dlg = $('dlg');
  dlg.innerHTML = `<form method="dialog" id="diaryForm">
      <h2>${id ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h2>
      <label class="field">Datum<input type="date" name="date" value="${esc(e.date)}" max="${iso(today())}" required></label>
      <label class="field">Überschrift<input name="title" value="${esc(e.title || '')}" maxlength="80" list="firsts" placeholder="z. B. Erstes Lächeln"></label>
      <datalist id="firsts">${FIRSTS.map((f) => `<option value="${esc(f)}">`).join('')}</datalist>
      <label class="field">Notiz<textarea name="text" rows="3" maxlength="2000">${esc(e.text || '')}</textarea></label>
      <label class="field">Foto ${e.photo ? '(vorhandenes Foto bleibt, wenn du kein neues wählst)' : ''}<input type="file" name="photo" accept="image/*"></label>
      ${e.photo ? '<label class="check"><input type="checkbox" name="nophoto"><span>Foto entfernen</span></label>' : ''}
      <fieldset class="meas"><legend>Messwerte (optional)</legend>
        <label>Gewicht (kg)<input name="kg" inputmode="decimal" value="${e.kg ? fmtNum(e.kg) : ''}" placeholder="z. B. 5,2"></label>
        <label>Länge (cm)<input name="cm" inputmode="decimal" value="${e.cm ? fmtNum(e.cm) : ''}" placeholder="z. B. 58"></label>
        <label>Kopf (cm)<input name="kopf" inputmode="decimal" value="${e.kopf ? fmtNum(e.kopf) : ''}" placeholder="z. B. 39"></label>
      </fieldset>
      <div class="dlg-actions"><button class="btn btn-soft" value="cancel" formnovalidate>Abbrechen</button><button class="btn btn-primary" value="ok">Speichern</button></div>
    </form>`;
  dlg.showModal();
  dlg.addEventListener('close', async function onClose() {
    dlg.removeEventListener('close', onClose);
    if (dlg.returnValue !== 'ok') return;
    const f = new FormData($('diaryForm'));
    const entry = { id: e.id || uid(), date: f.get('date') || iso(today()), title: (f.get('title') || '').trim(), text: (f.get('text') || '').trim(),
      kg: num(f.get('kg')), cm: num(f.get('cm')), kopf: num(f.get('kopf')), photo: !!e.photo };
    const file = f.get('photo');
    try {
      if (file && file.size) { await PhotoDB.put(entry.id, await shrinkPhoto(file)); entry.photo = true; photoUrls.delete(entry.id); }
      else if (f.get('nophoto') === 'on') { await PhotoDB.del(entry.id); entry.photo = false; photoUrls.delete(entry.id); }
    } catch { toast('Das Foto konnte nicht gespeichert werden (Speicher voll?).'); }
    if (entry.kg && entry.kg > 40) entry.kg = entry.kg / 1000; // in Gramm eingegeben
    const i = state.diary.findIndex((x) => x.id === entry.id);
    if (i >= 0) state.diary[i] = entry; else state.diary.push(entry);
    save();
    toast('Gespeichert');
    route();
  });
}
async function diaryDelete(id) {
  if (!confirm('Diesen Eintrag wirklich löschen?')) return;
  state.diary = state.diary.filter((x) => x.id !== id);
  try { await PhotoDB.del(id); } catch { /* egal */ }
  save();
  route();
}

/* ---------------- Wachstumskurven ---------------- */
const GROWTH = {
  kg: { label: 'Gewicht', unit: 'kg', min: 2, max: 16, step: 2 },
  cm: { label: 'Länge', unit: 'cm', min: 44, max: 96, step: 8 },
  kopf: { label: 'Kopfumfang', unit: 'cm', min: 30, max: 52, step: 4 }
};
const PCT = [[3, -1.881], [15, -1.036], [50, 0], [85, 1.036], [97, 1.881]];
function lms(kind, sex, m) {
  const t = self.WHO[kind][sex];
  const i = Math.max(0, Math.min(23, Math.floor(m)));
  const f = Math.max(0, Math.min(24, m)) - i;
  const at = (arr) => (typeof arr === 'number' ? arr : arr[i] + (arr[i + 1] - arr[i]) * f);
  return { L: at(t.L), M: at(t.M), S: at(t.S) };
}
const valueAtZ = ({ L, M, S }, z) => (Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L));
const zOf = ({ L, M, S }, x) => (Math.abs(L) < 1e-6 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S));
function normCdf(z) { // Abramowitz-Stegun
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function growthStart() {
  if (!state.birth) return null;
  return useCorrected() ? parse(state.due) : parse(state.birth);
}
function growthPoints(kind) {
  const start = growthStart();
  if (!start) return [];
  return (state.diary || []).filter((e) => e[kind]).map((e) => ({ m: diffDays(start, parse(e.date)) / 30.4375, v: e[kind], date: e.date }))
    .filter((p) => p.m >= 0 && p.m <= 24.5).sort((a, b) => a.m - b.m);
}
function growthChart(kind, sex) {
  const g = GROWTH[kind];
  const W = 340, H = 250, L = 34, R = 30, T = 10, B = 26;
  const x = (m) => L + (m / 24) * (W - L - R);
  const y = (v) => T + (1 - (v - g.min) / (g.max - g.min)) * (H - T - B);
  const curve = (z) => Array.from({ length: 49 }, (_, i) => { const m = i / 2; return [x(m), y(valueAtZ(lms(kind, sex, m), z))]; });
  const path = (pts) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${b.toFixed(1)}`).join('');
  const band = (z1, z2) => { const a = curve(z1), b = curve(z2).reverse(); return path(a) + path(b).replace(/^M/, 'L') + 'Z'; };
  const pts = growthPoints(kind);
  const grid = [];
  for (let v = g.min; v <= g.max; v += g.step) grid.push(`<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L - 5}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`);
  for (let m = 0; m <= 24; m += 3) grid.push(`<line y1="${T}" y2="${H - B}" x1="${x(m)}" x2="${x(m)}" class="gl"/><text x="${x(m)}" y="${H - B + 14}" text-anchor="middle">${m}</text>`);
  const labels = PCT.map(([p, z]) => { const v = valueAtZ(lms(kind, sex, 24), z); return `<text x="${W - R + 3}" y="${y(v) + 3.5}" class="pl">P${p}</text>`; }).join('');
  return `<svg class="growth" viewBox="0 0 ${W} ${H}" role="img" aria-label="${g.label} nach Alter mit WHO-Perzentilen">
    ${grid.join('')}
    <path d="${band(-1.881, 1.881)}" class="b1"/><path d="${band(-1.036, 1.036)}" class="b2"/>
    <path d="${path(curve(0))}" class="p50"/>
    ${labels}
    ${pts.length > 1 ? `<path d="${path(pts.map((p) => [x(p.m), y(p.v)]))}" class="pline"/>` : ''}
    ${pts.map((p) => `<circle cx="${x(p.m).toFixed(1)}" cy="${y(Math.max(g.min, Math.min(g.max, p.v))).toFixed(1)}" r="4.5" class="pt"/>`).join('')}
    <text x="${(L + W - R) / 2}" y="${H - 2}" text-anchor="middle" class="ax">Alter in Monaten</text>
  </svg>`;
}
function viewGrowth() {
  extraState();
  const sex = state.sex || '';
  const kind = viewGrowth.kind || 'kg';
  const head = `<a class="back" href="#/mehr">‹ Weiteres</a><h1>📈 Wachstumskurven</h1>`;
  if (!state.birth) return head + '<section class="card"><p>Sobald dein Baby da ist und du das Geburtsdatum eingetragen hast, kannst du hier Gewicht, Länge und Kopfumfang verfolgen.</p></section>';
  const sexSel = `<div class="seg" role="group" aria-label="Kurven für"><button type="button" data-sex="w" aria-pressed="${sex === 'w'}">Mädchen</button><button type="button" data-sex="m" aria-pressed="${sex === 'm'}">Junge</button></div>`;
  if (!sex) return head + `<section class="card"><p>Die WHO-Kurven unterscheiden sich für Mädchen und Jungen. Für welche sollen sie angezeigt werden?</p>${sexSel}</section>`;
  const pts = growthPoints(kind);
  const rows = pts.slice().reverse().map((p) => {
    const z = zOf(lms(kind, sex, p.m), p.v);
    const pc = Math.round(normCdf(z) * 100);
    const hint = pc < 3 ? 'unter P3' : pc > 97 ? 'über P97' : `≈ P${Math.max(1, Math.min(99, pc))}`;
    return `<tr><td>${esc(fmtShort(parse(p.date)))}</td><td>${fmtNum(p.m)} M.</td><td><b>${fmtNum(p.v)} ${GROWTH[kind].unit}</b></td><td class="${pc < 3 || pc > 97 ? 'warn' : ''}">${hint}</td></tr>`;
  }).join('');
  return head + sexSel + `
    <div class="seg" role="group" aria-label="Messwert">${Object.entries(GROWTH).map(([k, g]) => `<button type="button" data-gkind="${k}" aria-pressed="${k === kind}">${g.label}</button>`).join('')}</div>
    <section class="card">${growthChart(kind, sex)}
      <div class="legend"><span><i class="lg1"></i>P3–P97</span><span><i class="lg2"></i>P15–P85</span><span><i class="lg3"></i>Median (P50)</span><span><i class="lg4"></i>${esc(TheBaby())}</span></div>
      ${useCorrected() ? '<p class="muted small">Die Kurve nutzt das korrigierte Alter (ab errechnetem Termin).</p>' : ''}
    </section>
    <button class="btn btn-soft btn-block" data-action="diary-new">＋ Messwerte eintragen</button>
    ${rows ? `<section class="card" style="margin-top:14px"><h2>Messungen</h2><table class="mtab"><thead><tr><th>Datum</th><th>Alter</th><th>${GROWTH[kind].label}</th><th>Perzentile</th></tr></thead><tbody>${rows}</tbody></table></section>` : '<p class="muted small" style="margin-top:12px">Noch keine Messwerte für diese Kurve. Trag sie zum Beispiel nach jeder U-Untersuchung ein.</p>'}
    <section class="card tip"><p class="small"><b>So liest du die Kurve:</b> P50 heißt, die Hälfte der gleichaltrigen Kinder ist leichter bzw. kleiner. Wichtiger als die genaue Perzentile ist, dass ${esc(theBaby())} ungefähr in „seiner“ Kurve bleibt. Werte unter P3 oder über P97 und deutliche Sprünge über mehrere Linien besprich bitte mit der Kinderarztpraxis.</p>
    <p class="muted small">Grundlage: WHO-Wachstumsstandards 0–24 Monate. Die App rechnet mit gerundeten Werten und ersetzt keine ärztliche Beurteilung.</p></section>`;
}

/* ---------------- U-Untersuchungen & Impfungen ---------------- */
/* Zeitfenster nach Kinder-Richtlinie (G-BA) und STIKO-Impfkalender (Stand 2025).
   Angaben in Tagen (d) oder Monaten (m) ab Geburt. */
const CHECKUPS = [
  { id: 'U1', kind: 'u', title: 'U1', from: { d: 0 }, to: { d: 0 }, text: 'Direkt nach der Geburt: Atmung, Herzschlag, Hautfarbe, Reflexe (Apgar-Test), Gewicht, Länge, Kopfumfang. Vitamin-K-Gabe.' },
  { id: 'Screen', kind: 'u', title: 'Neugeborenen-Screenings', from: { d: 1 }, to: { d: 3 }, text: 'Fersenblut-Test auf angeborene Stoffwechselerkrankungen (36.–72. Lebensstunde), Hörtest und Pulsoxymetrie (Herzfehler). Wird meist in der Klinik oder von der Hebamme gemacht.' },
  { id: 'U2', kind: 'u', title: 'U2', from: { d: 3 }, to: { d: 10 }, text: 'Gründliche Untersuchung von Kopf bis Fuß, Vitamin K, Beratung zu Vitamin D und Fluorid, Ernährung und sicherem Schlaf.' },
  { id: 'U3', kind: 'u', title: 'U3', from: { d: 28 }, to: { d: 35 }, text: 'Entwicklung, Gewichtszunahme und Hüft-Ultraschall. Gute Gelegenheit für Fragen zu den Impfungen.' },
  { id: 'U4', kind: 'u', title: 'U4', from: { m: 2 }, to: { m: 4 }, text: 'Motorik, Seh- und Hörvermögen, Reaktion auf Ansprache. Oft gleich mit Impftermin.' },
  { id: 'U5', kind: 'u', title: 'U5', from: { m: 5 }, to: { m: 7 }, text: 'Drehen, Greifen, erstes Brabbeln. Beratung zu Beikost und Zahnpflege.' },
  { id: 'U6', kind: 'u', title: 'U6', from: { m: 9 }, to: { m: 12 }, text: 'Sitzen, Krabbeln, Hochziehen, erste Silben. Augen- und Zahnkontrolle, Unfallschutz.' },
  { id: 'U7', kind: 'u', title: 'U7', from: { m: 20 }, to: { m: 24 }, text: 'Laufen, Sprechen erster Wörter und Zwei-Wort-Sätze, Spielverhalten.' },
  { id: 'U7a', kind: 'u', title: 'U7a', from: { m: 33 }, to: { m: 36 }, text: 'Sehtest, Sprache, Verhalten und Zähne. Früherkennung von Sehschwächen.' },
  { id: 'U8', kind: 'u', title: 'U8', from: { m: 45 }, to: { m: 48 }, text: 'Koordination, Sprache, Hör- und Sehtest, Verhalten im Kontakt mit anderen.' },
  { id: 'U9', kind: 'u', title: 'U9', from: { m: 60 }, to: { m: 64 }, text: 'Vor der Einschulung: Motorik, Sprache, Konzentration, Seh- und Hörtest.' },
  { id: 'I6w', kind: 'i', title: 'Impfung mit 6 Wochen', from: { d: 42 }, to: { d: 56 }, text: 'Rotaviren, 1. Schluckimpfung (je nach Impfstoff 2 oder 3 Dosen, Abschluss bis zur 24. bzw. 32. Lebenswoche).' },
  { id: 'I2m', kind: 'i', title: 'Impfung mit 2 Monaten', from: { m: 2 }, to: { d: 75 }, text: '6-fach-Impfung (Tetanus, Diphtherie, Keuchhusten, Polio, Hib, Hepatitis B), Pneumokokken, Meningokokken B, Rotaviren (2. Dosis).' },
  { id: 'I3m', kind: 'i', title: 'Impfung mit 3 Monaten', from: { m: 3 }, to: { d: 105 }, text: 'Rotaviren, 3. Dosis – nur bei Impfstoffen mit drei Dosen.' },
  { id: 'I4m', kind: 'i', title: 'Impfung mit 4 Monaten', from: { m: 4 }, to: { d: 135 }, text: '6-fach-Impfung (2.), Pneumokokken (2.), Meningokokken B (2.).' },
  { id: 'I11m', kind: 'i', title: 'Impfung mit 11 Monaten', from: { m: 11 }, to: { m: 12 }, text: '6-fach-Impfung (3.), Pneumokokken (3.), Masern-Mumps-Röteln und Windpocken (1.).' },
  { id: 'I12m', kind: 'i', title: 'Impfung mit 12 Monaten', from: { m: 12 }, to: { m: 13 }, text: 'Meningokokken C, Meningokokken B (3.).' },
  { id: 'I15m', kind: 'i', title: 'Impfung mit 15 Monaten', from: { m: 15 }, to: { m: 16 }, text: 'Masern-Mumps-Röteln und Windpocken (2.). Spätestens jetzt die Grundimmunisierung vervollständigen.' }
];
const atAge = (b, a) => (a.m !== undefined ? addMonths(b, a.m) : addDays(b, a.d));
function rsvItem(b) {
  // RSV-Prophylaxe (Nirsevimab): Kinder, die zwischen April und September geboren sind, im Herbst vor der Saison;
  // Kinder, die in der Saison (Oktober bis März) geboren werden, möglichst direkt nach der Geburt.
  const mo = b.getMonth();
  const inSeason = mo >= 9 || mo <= 2;
  const from = inSeason ? b : new Date(b.getFullYear(), 8, 15);
  const to = inSeason ? addDays(b, 7) : new Date(b.getFullYear(), 9, 31);
  return { id: 'RSV', kind: 'i', title: 'RSV-Prophylaxe', from, to, text: 'Einmalige Antikörper-Gabe (Nirsevimab) zum Schutz vor RSV in der ersten Saison. ' + (inSeason ? 'Bei Geburt in der RSV-Saison möglichst direkt nach der Geburt, oft schon in der Klinik.' : 'Bei Geburt zwischen April und September im Herbst vor Beginn der RSV-Saison (in der Regel September bis November).') };
}
function checkupList() {
  const ref = birthRef();
  if (!ref) return [];
  const b = ref.d;
  const list = CHECKUPS.map((c) => ({ ...c, from: atAge(b, c.from), to: atAge(b, c.to) }));
  list.push(rsvItem(b));
  return list.sort((a, c) => a.from - c.from || a.kind.localeCompare(c.kind));
}
function nextCheckup() {
  extraState();
  const t = today();
  return checkupList().find((c) => !state.checks[c.id] && c.to >= t) || null;
}
function viewCheckups() {
  extraState();
  const ref = birthRef();
  const head = '<a class="back" href="#/mehr">‹ Weiteres</a><h1>🩺 U-Untersuchungen & Impfungen</h1>';
  if (!ref) return head + '<section class="card"><p>Trag in den Einstellungen den Termin oder das Geburtsdatum ein.</p></section>';
  const t = today();
  const items = checkupList();
  const filter = viewCheckups.filter || 'alle';
  const shown = items.filter((c) => filter === 'alle' || c.kind === filter);
  return head + `
    <p class="muted">${ref.real ? `Berechnet ab dem Geburtsdatum (${fmtDate(ref.d)}).` : `Voraussichtlich, berechnet ab dem errechneten Termin (${fmtDate(ref.d)}). Nach der Geburt passen sich die Daten an.`}</p>
    <div class="seg" role="group" aria-label="Anzeigen"><button type="button" data-cfilter="alle" aria-pressed="${filter === 'alle'}">Alle</button><button type="button" data-cfilter="u" aria-pressed="${filter === 'u'}">U-Untersuchungen</button><button type="button" data-cfilter="i" aria-pressed="${filter === 'i'}">Impfungen</button></div>
    <button class="btn btn-primary btn-block" data-action="ics-checkups">📅 Offene Termine in den Kalender</button>
    <p class="muted small" style="margin:6px 4px 12px">Die Datei enthält jedes Zeitfenster als ganztägigen Termin mit Erinnerung eine Woche vorher, damit du rechtzeitig in der Praxis anrufen kannst.</p>
    <ul class="checkups">${shown.map((c) => {
      const done = !!state.checks[c.id];
      const status = done ? 'done' : c.to < t ? 'late' : c.from <= t ? 'now' : '';
      const when = +c.from === +c.to ? fmtShort(c.from) : `${fmtShort(c.from)} – ${fmtShort(c.to)}`;
      return `<li class="card ck ${c.kind} ${status}">
        <label class="check"><input type="checkbox" data-check="${c.id}" ${done ? 'checked' : ''}><span><b>${c.kind === 'u' ? '🩺' : '💉'} ${esc(c.title)}</b>
          <small class="ck-when">${when}${status === 'now' ? ' · <em>jetzt</em>' : status === 'late' ? ' · <em>Zeitraum vorbei – erledigt? Dann abhaken</em>' : ''}</small></span></label>
        <p class="small">${esc(c.text)}</p></li>`;
    }).join('')}</ul>
    <section class="card tip"><p class="small">Impfempfehlungen nach dem Impfkalender der Ständigen Impfkommission (STIKO, Stand 2025); U-Untersuchungen nach der Kinder-Richtlinie. Den genauen Plan legt eure Kinderarztpraxis fest, bei Frühgeborenen gelten teils andere Abstände. Das gelbe Kinderuntersuchungsheft und den Impfpass zu jedem Termin mitnehmen.</p></section>`;
}

/* ---------------- Kalenderdatei ---------------- */
function icsDate(d) { return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; }
function icsText(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
function downloadIcs(name, events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BTV-App-Store//Babyphasen//DE', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@babyphasen`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(e.from)}`, `DTEND;VALUE=DATE:${icsDate(addDays(e.to || e.from, 1))}`,
      `SUMMARY:${icsText(e.title)}`, `DESCRIPTION:${icsText(e.text || '')}`);
    if (e.alarm !== false) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(e.title)}`, `TRIGGER:${e.alarm || '-P7D'}`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function exportCheckups() {
  const t = today();
  const name = babyName();
  const ev = checkupList().filter((c) => !state.checks[c.id] && c.to >= t && c.id !== 'U1').map((c) => ({
    uid: c.id + '-' + icsDate(c.from), from: c.from, to: c.to,
    title: `${c.title}${name ? ' – ' + name : ''}${c.kind === 'u' ? ' (Vorsorge)' : ''}`,
    text: c.text + (c.kind === 'u' ? ' Termin in der Kinderarztpraxis vereinbaren, Untersuchungsheft mitnehmen.' : ' Impfpass mitnehmen.'),
    alarm: c.from - t > 8 * DAY ? '-P7D' : 'PT9H'
  }));
  if (!ev.length) { toast('Keine offenen Termine mehr.'); return; }
  downloadIcs('baby-vorsorge.ics', ev);
  toast(`${plural(ev.length, 'Termin', 'Termine')} exportiert`);
}

/* ---------------- Mutterschutz & Fristen ---------------- */
function maternity() {
  extraState();
  if (!state.due) return null;
  const due = parse(state.due);
  const birth = state.birth ? parse(state.birth) : null;
  const long = !!state.ms.long;
  const start = addDays(due, -42);
  const ref = birth || due;
  const early = birth ? Math.max(0, diffDays(birth, due)) : 0; // vor der Geburt nicht genommene Tage
  const end = addDays(ref, (long ? 84 : 56) + early - 1);
  return { due, birth, start, end, early, long };
}
function deadlines() {
  const ms = maternity();
  const ref = birthRef();
  if (!ref) return [];
  const b = ref.d;
  const out = [];
  if (ms) {
    out.push({ id: 'msgeld', pre: 'ab', title: 'Mutterschaftsgeld beantragen', from: addDays(ms.due, -49), text: 'Gesetzlich Versicherte: bei der Krankenkasse mit der Bescheinigung über den voraussichtlichen Entbindungstag, die frühestens 7 Wochen vor dem Termin ausgestellt wird. Privat oder familienversichert: beim Bundesamt für Soziale Sicherung.' });
    out.push({ id: 'ezp', pre: 'spätestens', title: 'Elternzeit des Partners anmelden', from: addDays(ms.due, -49), text: 'Wer ab der Geburt Elternzeit nehmen möchte, muss sie spätestens 7 Wochen vorher schriftlich beim Arbeitgeber anmelden und dabei festlegen, für welche Zeiten innerhalb von zwei Jahren.' });
    out.push({ id: 'msbeginn', title: 'Beginn Mutterschutz', from: ms.start, text: '6 Wochen vor dem errechneten Termin beginnt die Schutzfrist. Arbeiten ist nur noch auf eigenen ausdrücklichen Wunsch erlaubt.', alarm: false });
    out.push({ id: 'ezm', pre: 'spätestens', title: 'Elternzeit der Mutter anmelden', from: addDays(addDays(ms.end, 1), -49), text: 'Soll die Elternzeit direkt an den Mutterschutz anschließen, spätestens 7 Wochen vor ihrem Beginn beim Arbeitgeber anmelden. Die Schutzfrist nach der Geburt wird auf die Elternzeit angerechnet.' });
    out.push({ id: 'msende', title: 'Ende Mutterschutz', from: ms.end, text: 'Ende der Schutzfrist nach der Geburt.', alarm: false });
  }
  out.push({ id: 'standesamt', title: 'Geburt beim Standesamt anzeigen', from: addDays(b, 7), text: 'Innerhalb einer Woche nach der Geburt. In vielen Kliniken übernimmt das die Klinik; ihr bekommt die Geburtsurkunden (auch für Elterngeld, Kindergeld und Krankenkasse).' });
  out.push({ id: 'kk', title: 'Kind bei der Krankenkasse anmelden', from: addDays(b, 14), text: 'Familienversicherung beantragen, damit die U-Untersuchungen abgerechnet werden können.' });
  out.push({ id: 'eg', title: 'Elterngeld beantragen', from: addMonths(b, 3), text: 'Elterngeld wird nur bis zu 3 Monate rückwirkend gezahlt. Den Antrag also möglichst in den ersten Lebenswochen stellen (ElterngeldDigital oder Elterngeldstelle).' });
  out.push({ id: 'kg', title: 'Kindergeld beantragen', from: addMonths(b, 6), text: 'Bei der Familienkasse; rückwirkend nur für 6 Monate. Die steuerliche Identifikationsnummer des Kindes kommt automatisch per Post.' });
  out.push({ id: 'kita', pre: 'ab etwa', title: 'Kita oder Tagespflege anmelden', from: addMonths(b, 3), text: 'In vielen Städten früh vormerken lassen, oft schon im ersten Lebensjahr. Rechtsanspruch auf einen Platz ab dem 1. Geburtstag.', alarm: false });
  return out.map((d) => ({ ...d, real: ref.real })).sort((a, c) => a.from - c.from);
}
function viewDeadlines() {
  extraState();
  const head = '<a class="back" href="#/mehr">‹ Weiteres</a><h1>📅 Mutterschutz & Fristen</h1>';
  const ms = maternity();
  if (!birthRef()) return head + '<section class="card"><p>Trag in den Einstellungen den Termin oder das Geburtsdatum ein.</p></section>';
  const t = today();
  const msCard = ms ? `<section class="card ms">
      <h2>🤰 Mutterschutz</h2>
      <div class="ms-bar"><span>${fmtShort(ms.start)}</span><b>${plural(diffDays(ms.start, ms.end) + 1, 'Tag', 'Tage')}</b><span>${fmtShort(ms.end)}</span></div>
      <p class="small">6 Wochen vor dem Termin bis ${ms.long ? '12' : '8'} Wochen nach der ${ms.birth ? 'Geburt' : 'voraussichtlichen Geburt'}${ms.early ? `, verlängert um ${plural(ms.early, 'Tag', 'Tage')}, die wegen der früheren Geburt vorher nicht genommen werden konnten` : ''}.
      ${ms.birth ? '' : 'Kommt das Baby später, verlängert sich die Zeit vor der Geburt; die 8 Wochen danach bleiben.'}</p>
      <label class="check"><input type="checkbox" data-ms="long" ${ms.long ? 'checked' : ''}><span>Frühgeburt, Mehrlinge oder ärztlich festgestellte Behinderung des Kindes (12 statt 8 Wochen nach der Geburt)</span></label>
      ${t >= ms.start && t <= ms.end ? `<p class="ms-now">Heute: Tag ${diffDays(ms.start, t) + 1} im Mutterschutz</p>` : ''}
    </section>` : '<section class="card"><p class="small">Für die Berechnung des Mutterschutzes trag in den Einstellungen auch den errechneten Termin ein.</p></section>';
  const list = deadlines().filter((d) => !['msbeginn', 'msende'].includes(d.id));
  return head + msCard + `
    <h2>Fristen & Anträge</h2>
    <ul class="checkups">${list.map((d) => {
      const done = !!state.checks['f-' + d.id];
      const late = !done && d.from < t;
      return `<li class="card ck f ${done ? 'done' : late ? 'late' : ''}"><label class="check"><input type="checkbox" data-check="f-${d.id}" ${done ? 'checked' : ''}><span><b>${esc(d.title)}</b>
        <small class="ck-when">${d.pre || 'bis'} ${fmtShort(d.from)}${d.real ? '' : ' (voraussichtlich)'}${late ? ' · <em>vorbei – erledigt?</em>' : ''}</small></span></label>
        <p class="small">${esc(d.text)}</p></li>`;
    }).join('')}</ul>
    <button class="btn btn-primary btn-block" data-action="ics-deadlines">📅 Fristen in den Kalender</button>
    <section class="card tip" style="margin-top:14px"><p class="small">Die Fristen entsprechen den gesetzlichen Regeln (Mutterschutzgesetz, BEEG, Kindergeld). Im Einzelfall können Arbeitgeber, Krankenkasse oder Elterngeldstelle abweichende Angaben machen. Diese App ist keine Rechtsberatung.</p></section>`;
}
function exportDeadlines() {
  const t = today();
  const ev = deadlines().filter((d) => !state.checks['f-' + d.id] && d.from >= t).map((d) => ({ uid: 'frist-' + d.id + '-' + icsDate(d.from), from: d.from, title: d.title, text: d.text, alarm: d.alarm === false ? false : (d.from - t > 8 * DAY ? '-P7D' : 'PT9H') }));
  if (!ev.length) { toast('Keine anstehenden Fristen.'); return; }
  downloadIcs('baby-fristen.ics', ev);
  toast(`${plural(ev.length, 'Frist', 'Fristen')} exportiert`);
}

/* ---------------- Elterngeld ---------------- */
/* Vereinfachte Berechnung nach BEEG: Ersatzrate abhängig vom Netto vor der Geburt,
   Basiselterngeld mindestens 300 €, höchstens 1.800 €; ElterngeldPlus die Hälfte. */
function egRate(net) {
  if (net < 1000) return Math.min(100, 67 + (1000 - net) / 2 * 0.1);
  if (net <= 1200) return 67;
  if (net < 1240) return 67 - (net - 1200) / 2 * 0.1;
  return 65;
}
function egBasis(net, opts = {}) {
  let v = net > 0 ? Math.min(net, 2770) * egRate(net) / 100 : 0;
  v = Math.max(300, Math.min(1800, v));
  if (opts.sibling) v += Math.max(75, v * 0.1);
  if (opts.multi > 1) v += 300 * (opts.multi - 1);
  return v;
}
function viewElterngeld() {
  extraState();
  const g = state.eg;
  const opts = { sibling: !!g.sibling, multi: +g.multi || 1 };
  const a = num(g.a), b = num(g.b);
  const row = (label, net) => {
    if (net === null) return '';
    const basis = egBasis(net, opts);
    return `<tr><td>${esc(label)}<small>${euro(net)} netto · ${fmtNum(egRate(net))} %</small></td><td><b>${euro(basis)}</b></td><td><b>${euro(basis / 2)}</b></td></tr>`;
  };
  const both = a !== null && b !== null;
  const ex = a !== null ? (() => {
    const ba = egBasis(a, opts), bb = b !== null ? egBasis(b, opts) : 0;
    const msMonths = 2; // Mutterschaftsleistungen werden in den ersten 8 Wochen angerechnet
    return `<section class="card"><h2>Beispiel</h2>
      <p class="small">${both ? `Elternteil 1 nimmt 12 Monate, Elternteil 2 die 2 Partnermonate Basiselterngeld:` : 'Ein Elternteil nimmt 12 Monate Basiselterngeld (bei Alleinerziehenden bis zu 14):'}</p>
      <p class="eg-total">≈ ${euro(ba * 12 + bb * (both ? 2 : 0))}</p>
      <p class="muted small">Davon gehen bei der Mutter in den ersten ${msMonths} Monaten (8 Wochen) Mutterschaftsgeld und Arbeitgeberzuschuss ab, weil sie angerechnet werden. Mit ElterngeldPlus verteilt sich ein Betrag in ähnlicher Höhe auf doppelt so viele Monate – und lässt sich mit Teilzeit kombinieren.</p></section>`;
  })() : '';
  return `<a class="back" href="#/mehr">‹ Weiteres</a><h1>💶 Elterngeld-Schätzung</h1>
    <form class="card" id="egForm">
      <p class="small muted">Durchschnittliches monatliches Netto-Einkommen in den 12 Monaten vor der Geburt (bei der Mutter vor dem Mutterschutz). Ohne Einkommen gibt es den Mindestbetrag.</p>
      <label class="field">Elternteil 1: Netto pro Monat (€)<input name="a" inputmode="decimal" value="${a !== null ? Math.round(a) : ''}" placeholder="z. B. 2100"></label>
      <label class="field">Elternteil 2: Netto pro Monat (€, optional)<input name="b" inputmode="decimal" value="${b !== null ? Math.round(b) : ''}" placeholder="z. B. 2600"></label>
      <label class="check"><input type="checkbox" name="sibling" ${g.sibling ? 'checked' : ''}><span>Geschwisterbonus (weiteres Kind unter 3 bzw. zwei unter 6 Jahren)</span></label>
      <label class="field">Kinder bei dieser Geburt<select name="multi">${[1, 2, 3].map((n) => `<option value="${n}" ${opts.multi === n ? 'selected' : ''}>${n === 1 ? 'ein Kind' : n === 2 ? 'Zwillinge' : 'Drillinge'}</option>`).join('')}</select></label>
      <button class="btn btn-primary btn-block">Berechnen</button>
    </form>
    ${a !== null ? `<section class="card"><h2>Ergebnis pro Monat</h2><table class="mtab eg"><thead><tr><th></th><th>Basis</th><th>Plus</th></tr></thead><tbody>${row('Elternteil 1', a)}${row('Elternteil 2', b)}</tbody></table>
      <p class="small" style="margin-top:10px"><b>Basiselterngeld:</b> zusammen bis zu 14 Monate, wenn beide mindestens 2 Monate nehmen (12 + 2 Partnermonate), gleichzeitig höchstens 1 Monat in den ersten 12 Lebensmonaten.<br><b>ElterngeldPlus:</b> halber Betrag, doppelt so lange. <b>Partnerschaftsbonus:</b> 2–4 Monate extra, wenn beide gleichzeitig 24–32 Stunden pro Woche arbeiten.</p></section>${ex}` : ''}
    <section class="card tip"><p class="small">Das ist eine grobe Schätzung nach den Regeln des Bundeselterngeld- und Elternzeitgesetzes (BEEG): 65–100 % des Nettos, mindestens 300 €, höchstens 1.800 € Basiselterngeld. Die Elterngeldstelle rechnet mit einem pauschalierten Netto aus dem Brutto, deshalb kann der echte Betrag abweichen. Kein Anspruch besteht bei einem zu versteuernden Einkommen über 175.000 € (Geburten ab April 2025).</p>
    <p class="small">Genau rechnen: <a href="https://familienportal.de/familienportal/rechner-antraege/elterngeldrechner" target="_blank" rel="noopener">Elterngeldrechner im Familienportal des Bundes</a></p></section>`;
}

/* ---------------- Sichern ---------------- */
const blobToData = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
async function exportBackup() {
  extraState();
  const photos = {};
  for (const e of state.diary.filter((x) => x.photo)) {
    try { const b = await PhotoDB.get(e.id); if (b) photos[e.id] = await blobToData(b); } catch { /* egal */ }
  }
  const data = JSON.stringify({ app: 'babyphasen', version: 2, saved: new Date().toISOString(), state, photos });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = `babyphasen-${iso(today())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Sicherung gespeichert');
}
async function importBackup(file) {
  try {
    const j = JSON.parse(await file.text());
    if (j.app !== 'babyphasen' || !j.state) throw new Error();
    if (!confirm('Sicherung laden? Gleiche Einträge werden überschrieben, alles andere bleibt erhalten.')) return;
    extraState();
    const st = j.state;
    for (const k of ['name', 'due', 'birth', 'corrected', 'sex']) if (st[k] !== undefined && !state[k]) state[k] = st[k];
    if (st.ms && !Object.keys(state.ms).length) state.ms = st.ms;
    state.done = [...new Set([...(state.done || []), ...(st.done || [])])];
    Object.assign(state.checks, st.checks || {});
    if (st.eg && !Object.keys(state.eg).length) state.eg = st.eg;
    for (const e of st.diary || []) {
      const i = state.diary.findIndex((x) => x.id === e.id);
      if (i >= 0) state.diary[i] = e; else state.diary.push(e);
    }
    for (const [id, data] of Object.entries(j.photos || {})) {
      const blob = await (await fetch(data)).blob();
      await PhotoDB.put(id, blob); photoUrls.delete(id);
    }
    save();
    toast(`${plural((st.diary || []).length, 'Eintrag', 'Einträge')} geladen`);
    route();
  } catch { toast('Diese Datei ist keine gültige Babyphasen-Sicherung.'); }
}
function viewBackup() {
  extraState();
  return `<a class="back" href="#/${state.due || state.birth ? 'mehr' : ''}">‹ ${state.due || state.birth ? 'Weiteres' : 'Zurück'}</a><h1>💾 Sichern & Übertragen</h1>
    <section class="card"><p>Alle Angaben, das Tagebuch und die Fotos liegen nur auf diesem Gerät. Speichere ab und zu eine Sicherung, zum Beispiel in deiner Cloud, oder übertrage sie so auf das Handy deines Partners.</p>
    <button class="btn btn-primary btn-block" data-action="backup">💾 Sicherung speichern</button>
    <label class="btn btn-soft btn-block" style="margin-top:10px">📂 Sicherung laden<input type="file" id="backupFile" accept="application/json,.json" hidden></label></section>
    <p class="muted small">${plural(state.diary.length, 'Tagebucheintrag', 'Tagebucheinträge')}, davon ${plural(state.diary.filter((x) => x.photo).length, 'mit Foto', 'mit Foto')}.</p>`;
}

/* ---------------- Ereignisse ---------------- */
function extraClick(t) {
  if (t.dataset.sex) { state.sex = t.dataset.sex; save(); route(); return true; }
  if (t.dataset.gkind) { viewGrowth.kind = t.dataset.gkind; route(); return true; }
  if (t.dataset.cfilter) { viewCheckups.filter = t.dataset.cfilter; route(); return true; }
  const act = t.closest('[data-action]');
  if (!act) return false;
  const a = act.dataset.action;
  if (a === 'diary-new') { diaryDialog(); return true; }
  if (a === 'diary-edit') { diaryDialog(act.dataset.id); return true; }
  if (a === 'diary-del') { diaryDelete(act.dataset.id); return true; }
  if (a === 'ics-checkups') { exportCheckups(); return true; }
  if (a === 'ics-deadlines') { exportDeadlines(); return true; }
  if (a === 'backup') { exportBackup(); return true; }
  return false;
}
function extraChange(t) {
  if (t.dataset.check) { extraState(); if (t.checked) state.checks[t.dataset.check] = iso(today()); else delete state.checks[t.dataset.check]; save(); t.closest('.ck')?.classList.toggle('done', t.checked); return true; }
  if (t.dataset.ms) { extraState(); state.ms[t.dataset.ms] = t.checked; save(); route(); return true; }
  if (t.id === 'backupFile' && t.files[0]) { importBackup(t.files[0]); return true; }
  return false;
}
function extraSubmit(form) {
  if (form.id !== 'egForm') return false;
  const f = new FormData(form);
  extraState();
  state.eg = { a: f.get('a'), b: f.get('b'), sibling: f.get('sibling') === 'on', multi: +f.get('multi') || 1 };
  save();
  route();
  return true;
}
/* Karte für die Startseite: nächster Vorsorge- oder Impftermin */
function homeNextCard() {
  if (!state.birth) return '';
  const n = nextCheckup();
  if (!n || n.from - today() > 30 * DAY) return '';
  return `<a class="card next-card" href="#/vorsorge"><span aria-hidden="true">${n.kind === 'u' ? '🩺' : '💉'}</span><span><b>${esc(n.title)}</b><small>${n.from <= today() ? 'jetzt fällig' : 'ab ' + fmtShort(n.from)} · bis ${fmtShort(n.to)}</small></span><span class="chev">›</span></a>`;
}
