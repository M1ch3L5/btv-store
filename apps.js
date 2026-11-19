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
    version: '1.1',
    size: '≈ 1,5 MB',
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
  },
  {
    id: 'hochzeit',
    name: 'Hochzeitsplaner',
    tagline: 'Von der Verlobung bis zum Ja-Wort',
    category: 'Planung',
    icon: 'apps/hochzeit/icons/icon.svg',
    url: 'apps/hochzeit/',
    version: '1.0',
    size: '≈ 90 KB',
    offline: true,
    color: '#a8505f',
    description:
      'Plant eure Hochzeit Schritt für Schritt. Ihr wählt aus, was zu euch passt: Polterabend, standesamtliche, kirchliche oder freie Trauung und Feier, jeweils mit eigenem Datum. ' +
      'Daraus entsteht eine Checkliste mit über 80 Aufgaben, deren Fälligkeiten sich automatisch an euren Terminen ausrichten. Dazu kommen Gästeliste, Budget und Tagesabläufe.',
    features: [
      'Polterabend, Standesamt, Kirche, freie Trauung und Feier frei kombinierbar',
      'Checkliste mit automatischen Fälligkeiten, je nach Konfession angepasst',
      'Gästeliste mit Einladungen pro Termin, Zu- und Absagen und Essenswünschen',
      'Budget mit Dienstleistern, geplanten und tatsächlichen Kosten',
      'Tagesablauf für jeden Termin',
      'Export und Import zum Abgleichen zwischen beiden Partnern',
      'Funktioniert offline, alle Daten bleiben auf dem Gerät'
    ]
  },
  {
    id: 'relax',
    name: 'Relax',
    tagline: 'Naturklänge & Musik mit Timer',
    category: 'Gesundheit',
    icon: 'apps/relax/icons/icon.svg',
    url: 'apps/relax/',
    version: '1.1',
    size: '≈ 60 KB',
    offline: true,
    color: '#5b6fd6',
    description:
      'Regen, Meeresrauschen, Lagerfeuer, Vogelgezwitscher, Klangschale und mehr: Mische Klänge nach deiner Stimmung und stelle einen Timer, der am Ende sanft ausblendet. ' +
      'Die Klänge entstehen live in der App und funktionieren auch ohne Internet. Mit Internetverbindung kommen echte Naturaufnahmen und freie Musik von Wikimedia Commons dazu. Eigene Musikdateien kannst du ebenfalls hinzufügen.',
    features: [
      '11 Natur- und Entspannungsklänge, beliebig mischbar',
      '7 Stimmungen wie Regennacht, Am Meer oder Meditation',
      'Timer von 5 Minuten bis 2 Stunden mit sanftem Ausblenden und Gong',
      'Eigene Lautstärke für jeden Klang',
      'Echte Naturaufnahmen und freie Musik von Wikimedia Commons (online)',
      'Eigene Musikdateien hinzufügen (bleiben auf dem Gerät)',
      'Funktioniert offline'
    ]
  }
  // Weitere Apps hier ergänzen …
];
