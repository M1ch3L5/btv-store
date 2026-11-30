'use strict';

/* =========================================================
   Fernweh & Nähe – Wetter an beiden Wohnorten (Open-Meteo, ohne Schlüssel)
   Es werden nur die auf etwa 1 km gerundeten Koordinaten der Wohnorte übertragen.
   Ergebnisse bleiben 30 Minuten im Speicher. Abschaltbar in den Einstellungen.
   Wird vor app.js geladen und nutzt dessen Variablen erst beim Aufruf.
   ========================================================= */
const WX_API = 'https://api.open-meteo.com/v1/forecast';
const WX = new Map(); // "lat,lon" → { t, data }
const WMO = [
  [[0], '☀️', '🌙', 'klar'], [[1], '🌤️', '🌙', 'überwiegend klar'], [[2], '⛅', '☁️', 'teils bewölkt'], [[3], '☁️', '☁️', 'bedeckt'],
  [[45, 48], '🌫️', '🌫️', 'Nebel'], [[51, 53, 55, 56, 57], '🌦️', '🌧️', 'Nieselregen'], [[61, 63, 80, 81], '🌧️', '🌧️', 'Regen'],
  [[65, 82], '🌧️', '🌧️', 'starker Regen'], [[66, 67], '🌧️', '🌧️', 'gefrierender Regen'], [[71, 73, 77, 85], '🌨️', '🌨️', 'Schnee'],
  [[75, 86], '❄️', '❄️', 'starker Schnee'], [[95], '⛈️', '⛈️', 'Gewitter'], [[96, 99], '⛈️', '⛈️', 'Gewitter mit Hagel']
];
function wmo(code, day = true) {
  const w = WMO.find(([codes]) => codes.includes(code)) || [[], '🌡️', '🌡️', ''];
  return { icon: day ? w[1] : w[2], text: w[3] };
}
const wxKey = (h) => `${h.lat.toFixed(2)},${h.lon.toFixed(2)}`;
const wxPending = new Map();
function loadWeather(h) {
  const k = wxKey(h);
  if (!wxPending.has(k)) wxPending.set(k, fetchWeather(h).finally(() => wxPending.delete(k)));
  return wxPending.get(k);
}
async function fetchWeather(h) {
  const k = wxKey(h);
  const c = WX.get(k);
  if (c && Date.now() - c.t < 30 * 60e3) return c.data;
  if (navigator.onLine === false) return c ? c.data : null;
  try {
    const [lat, lon] = k.split(',');
    const q = new URLSearchParams({ latitude: lat, longitude: lon, current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max', timezone: 'auto', forecast_days: '2' });
    const res = await fetch(`${WX_API}?${q}`);
    if (!res.ok) throw new Error();
    const j = await res.json();
    const data = {
      temp: j.current.temperature_2m, feels: j.current.apparent_temperature, code: j.current.weather_code, day: !!j.current.is_day, wind: j.current.wind_speed_10m,
      max: j.daily.temperature_2m_max[0], min: j.daily.temperature_2m_min[0], rain: (j.daily.precipitation_probability_max || [])[0],
      sunrise: (j.daily.sunrise[0] || '').slice(11, 16), sunset: (j.daily.sunset[0] || '').slice(11, 16),
      tomorrow: { code: j.daily.weather_code[1], max: j.daily.temperature_2m_max[1], min: j.daily.temperature_2m_min[1] }
    };
    WX.set(k, { t: Date.now(), data });
    return data;
  } catch { return c ? c.data : null; }
}
const deg = (v) => (v == null ? '–' : `${Math.round(v)}°`);
function wxHtml(d, who) {
  if (!d) return '';
  const w = wmo(d.code, d.day);
  return `<span class="wx-now" title="${esc(w.text)}">${w.icon} <b>${deg(d.temp)}</b></span>
    <span class="wx-day">${deg(d.min)} / ${deg(d.max)}${d.rain != null && d.rain >= 30 ? ` · 💧${d.rain} %` : ''}</span>
    <button class="wx-more" data-wxmore="${who}" aria-label="Wetter-Details">mehr</button>`;
}
function wxSlot(who) {
  if (S.weather === false || !S.homes[who] || S.homes[who].lat == null) return '';
  const c = WX.get(wxKey(S.homes[who]));
  return `<div class="wx" data-wx="${who}">${c ? wxHtml(c.data, who) : '<span class="wx-load">Wetter …</span>'}</div>`;
}
async function fillWeather() {
  if (S.weather === false) return;
  for (const who of ['me', 'partner']) {
    const h = S.homes[who];
    if (!h || h.lat == null) continue;
    const d = await loadWeather(h);
    const el = document.querySelector(`[data-wx="${who}"]`);
    if (el) el.innerHTML = d ? wxHtml(d, who) : '<span class="wx-load">kein Wetter</span>';
  }
  wxHint();
}
/* Kleiner Satz, wenn das Wetter sehr verschieden ist */
function wxHint() {
  const el = $('wxHint');
  if (!el) return;
  const a = S.homes.me && WX.get(wxKey(S.homes.me)), b = S.homes.partner && WX.get(wxKey(S.homes.partner));
  if (!a || !b) { el.textContent = ''; return; }
  const da = a.data, db = b.data;
  const diff = Math.round(db.temp - da.temp);
  const rainy = (d) => d.code >= 51 && d.code <= 82, sunny = (d) => d.code <= 1 && d.day;
  let txt = '';
  if (sunny(db) && rainy(da)) txt = `Bei ${partnerName()} scheint die Sonne, bei dir regnet es. Zeit für ein Regenfoto? 🌧️`;
  else if (sunny(da) && rainy(db)) txt = `Bei ${partnerName()} regnet es gerade. Vielleicht ein bisschen Sonne per Nachricht? ☀️`;
  else if (Math.abs(diff) >= 8) txt = `Bei ${partnerName()} ist es ${Math.abs(diff)} Grad ${diff > 0 ? 'wärmer' : 'kälter'} als bei dir.`;
  else if (db.code >= 71 && db.code <= 86) txt = `Bei ${partnerName()} schneit es! ❄️`;
  el.textContent = txt;
}
function wxDetail(who) {
  const h = S.homes[who];
  const c = h && WX.get(wxKey(h));
  if (!c) return;
  const d = c.data, w = wmo(d.code, d.day), tm = wmo(d.tomorrow.code, true);
  const dlg = $('wxDlg') || Object.assign(document.body.appendChild(document.createElement('dialog')), { id: 'wxDlg' });
  dlg.className = 'wx-dlg';
  dlg.innerHTML = `<h2>${w.icon} ${esc(h.name.split(',')[0])}</h2>
    <p class="wx-big"><b>${deg(d.temp)}</b> ${esc(w.text)}</p>
    <ul class="small"><li>gefühlt ${deg(d.feels)} · Wind ${Math.round(d.wind)} km/h</li><li>heute ${deg(d.min)} bis ${deg(d.max)}${d.rain != null ? ` · Regenrisiko ${d.rain} %` : ''}</li>
      <li>🌅 ${esc(d.sunrise)} · 🌇 ${esc(d.sunset)} (Ortszeit)</li><li>morgen ${tm.icon} ${deg(d.tomorrow.min)} bis ${deg(d.tomorrow.max)}, ${esc(tm.text)}</li></ul>
    <p class="muted small">Wetterdaten: Open-Meteo.com (CC BY 4.0)</p>
    <form method="dialog"><button class="btn btn-soft btn-block">Schließen</button></form>`;
  dlg.showModal();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-wxmore]'); if (b) wxDetail(b.dataset.wxmore); });
