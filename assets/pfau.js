/* =========================================================
   Pfau im Hintergrund – gemeinsam für den BTV-App-Store und alle Apps
   – zeichnet den Pfau (pfau.svg / pfau-dunkel.svg) fest am rechten Rand
     hinter den Inhalt; er bleibt beim Scrollen stehen
   – auf dem Handy kleiner und etwas blasser, eigene Fassung im dunklen Modus
   – abschaltbar: localStorage „btv.pfau“ = "aus" (gilt für Store und alle Apps)
   ========================================================= */
(function () {
  var KEY = 'btv.pfau';
  var src = (document.currentScript && document.currentScript.src) || '';
  var base = src.replace(/pfau\.js(\?.*)?$/, '');

  function an() {
    try { return localStorage.getItem(KEY) !== 'aus'; } catch (e) { return true; }
  }

  var style = document.createElement('style');
  style.textContent =
    '.btv-pfau{position:fixed;right:0;bottom:0;height:min(94vh,860px);aspect-ratio:600/750;max-width:100vw;' +
    'z-index:-1;pointer-events:none;background:url("' + base + 'pfau.svg") right bottom/contain no-repeat;opacity:.6}' +
    '@media (prefers-color-scheme:dark){.btv-pfau{background-image:url("' + base + 'pfau-dunkel.svg");opacity:.55}}' +
    '@media (max-width:600px){.btv-pfau{height:52vh;opacity:.5}}' +
    '@media print{.btv-pfau{display:none}}';
  document.head.appendChild(style);

  var el = document.createElement('div');
  el.className = 'btv-pfau';
  el.setAttribute('aria-hidden', 'true');

  function zeigen() {
    var soll = an();
    if (soll && !el.isConnected) document.body.insertBefore(el, document.body.firstChild);
    if (!soll && el.isConnected) el.remove();
    document.dispatchEvent(new CustomEvent('btv-pfau', { detail: soll }));
  }

  window.BTVPfau = {
    an: an,
    setzen: function (wert) {
      try { if (wert) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'aus'); } catch (e) {}
      zeigen();
    }
  };
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) zeigen(); });

  if (document.body) zeigen();
  else document.addEventListener('DOMContentLoaded', zeigen);
})();
