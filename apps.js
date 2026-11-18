/* =========================================================
   App-Katalog
   Neue App hinzufügen:
   1. Ordner unter /apps/<name>/ anlegen (mit index.html,
      manifest.webmanifest, sw.js und Icons).
   2. Hier einen Eintrag ergänzen – fertig.
   ========================================================= */
window.APPS = [
  {
    id: 'countdown',
    name: 'Countdown',
    tagline: 'Zähl die Tage bis zu deinem Ziel',
    category: 'Produktivität',
    icon: 'apps/countdown/icons/icon.svg',
    url: 'apps/countdown/',
    version: '1.0',
    size: '≈ 40 KB',
    offline: true,
    color: '#6d5dfc',
    description:
      'Gib ein Zieldatum ein, und der Countdown startet sofort. Er zeigt dir Tage, Stunden, Minuten und Sekunden an. ' +
      'Unterwegs kannst du Zwischenstopps setzen. Jeder wird auf dem Fortschrittsbalken markiert und mit Konfetti gefeiert, sobald du ihn erreichst.',
    features: [
      'Countdown startet automatisch beim Öffnen',
      'Zwischenstopps (Meilensteine) jederzeit hinzufügen',
      'Fortschrittsbalken mit Markierungen',
      'Feier-Animation bei jedem erreichten Zwischenstopp',
      'Funktioniert offline, Daten bleiben auf deinem Gerät',
      'Heller und dunkler Modus'
    ]
  }
  // Weitere Apps hier ergänzen …
];
