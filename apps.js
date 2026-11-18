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
  },
  {
    id: 'yoga',
    name: 'Yoga am Morgen',
    tagline: 'Jeden Tag eine neue Haltung',
    category: 'Gesundheit',
    icon: 'apps/yoga/icons/icon.svg',
    url: 'apps/yoga/',
    version: '1.0',
    size: '≈ 3 MB',
    offline: true,
    color: '#4f7d6b',
    description:
      'Jeden Morgen wartet eine neue Yoga-Haltung des Tages auf dich, jeden Montag ein neues Workout der Woche. ' +
      'Fotos und Schritt-für-Schritt-Anleitungen zeigen dir, wie es geht. Der Player führt dich mit Timer, Signalton und auf Wunsch mit Sprachansage durch jede Übung.',
    features: [
      'Haltung des Tages mit Foto und Anleitung',
      'Workout der Woche, geführt mit Timer',
      '28 Haltungen und 8 Workouts für alle Level',
      'Signalton und Sprachansage, der Bildschirm bleibt an',
      'Übungsserie: Wie viele Tage in Folge hast du geübt?',
      'Funktioniert offline, Fotos von Wikimedia Commons mit Bildnachweis'
    ]
  }
  // Weitere Apps hier ergänzen …
];
