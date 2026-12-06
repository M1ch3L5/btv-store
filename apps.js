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
    tagline: 'Mehrere Countdowns mit Feiertagen, Ferien und Zwischenstopps',
    category: 'Produktivität',
    icon: 'apps/countdown/icons/icon.svg',
    url: 'apps/countdown/',
    version: '2.0',
    size: '≈ 40 KB',
    offline: true,
    color: '#6d5dfc',
    description:
      'Gib ein Zieldatum ein, und der Countdown startet sofort. Er zeigt dir Tage, Stunden, Minuten und Sekunden an. ' +
      'Unterwegs kannst du Zwischenstopps setzen. Jeder wird auf dem Fortschrittsbalken markiert und mit Konfetti gefeiert, sobald du ihn erreichst.',
    features: [
      'Mehrere Countdowns als Kacheln, jeder mit eigenem Hintergrundbild',
      'Die nächsten Feiertage und Schulferien deines Bundeslands automatisch vorgeschlagen, weitere aus einer Liste',
      'Teilen als Bild oder als Link zum Übernehmen',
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
    version: '1.3',
    size: '≈ 1,5 MB',
    offline: true,
    color: '#4f7d6b',
    description:
      'Jeden Morgen wartet eine neue Yoga-Haltung des Tages auf dich, jeden Montag ein neues Workout der Woche. ' +
      'Fotos und Schritt-für-Schritt-Anleitungen zeigen dir, wie es geht. Der Player führt dich mit Timer, Signalton und auf Wunsch mit Sprachansage durch jede Übung.',
    features: [
      'Haltungen wahlweise als Foto oder als animierte Figur',
      'Atemübungen (z. B. Box-, 4-7-8-, Wechselatmung) und geführte Meditationen',
      'Abendroutine, Programme über 4 Wochen, Verlauf und Kalender-Erinnerung',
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
    version: '1.2',
    size: '≈ 90 KB',
    offline: true,
    color: '#a8505f',
    description:
      'Plant eure Hochzeit Schritt für Schritt. Ihr wählt aus, was zu euch passt: Polterabend, standesamtliche, kirchliche oder freie Trauung und Feier, jeweils mit eigenem Datum. ' +
      'Daraus entsteht eine Checkliste mit über 80 Aufgaben, deren Fälligkeiten sich automatisch an euren Terminen ausrichten. Dazu kommen Gästeliste, Budget und Tagesabläufe.',
    features: [
      'Sitzplan mit Tischen, automatischer Verteilung und Hinweisen',
      'Online-Zusagen: jeder Gast antwortet über seinen eigenen Link (optionaler Dienst)',
      'Dienstleister in der Nähe über OpenStreetMap finden und ins Budget übernehmen',
      'Druckansichten und CSV-Export, Abgleich der Planung zwischen beiden Partnern',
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
    version: '1.2',
    size: '≈ 60 KB',
    offline: true,
    color: '#5b6fd6',
    description:
      'Regen, Meeresrauschen, Lagerfeuer, Vogelgezwitscher, Klangschale und mehr: Mische Klänge nach deiner Stimmung und stelle einen Timer, der am Ende sanft ausblendet. ' +
      'Die Klänge entstehen live in der App und funktionieren auch ohne Internet. Mit Internetverbindung kommen echte Naturaufnahmen und freie Musik von Wikimedia Commons dazu. Eigene Musikdateien kannst du ebenfalls hinzufügen.',
    features: [
      'Internetradio mit ruhigen Sendern – unpassende Sender werden automatisch ausgefiltert',
      'Atem-Begleiter (4-6, 4-7-8, 5-5, Box-Atmung)',
      'Einschlaf-Modus mit Uhr und sanftem Naturklang-Wecker',
      'Eigene Mischungen speichern',
      '11 Natur- und Entspannungsklänge, beliebig mischbar',
      '7 Stimmungen wie Regennacht, Am Meer oder Meditation',
      'Timer von 5 Minuten bis 2 Stunden mit sanftem Ausblenden und Gong',
      'Eigene Lautstärke für jeden Klang',
      'Echte Naturaufnahmen und freie Musik von Wikimedia Commons (online)',
      'Eigene Musikdateien hinzufügen (bleiben auf dem Gerät)',
      'Funktioniert offline'
    ]
  },
  {
    id: 'baby',
    name: 'Babyphasen',
    tagline: 'Schwangerschaft & die ersten 2 Jahre',
    category: 'Familie',
    icon: 'apps/baby/icons/icon.svg',
    url: 'apps/baby/',
    version: '1.1',
    size: '≈ 120 KB',
    offline: true,
    color: '#3f8f8a',
    description:
      'Gib den errechneten Geburtstermin ein und erfahre jede Woche, wie groß dein Baby gerade ist, was sich entwickelt und was bei dir passiert. Dazu gibt es Hinweise zu Vorsorge und Organisatorischem und, mit Internet, Beispiel-Ultraschallbilder. ' +
      'Nach der Geburt begleitet dich die App durch die ersten zwei Lebensjahre: Monat für Monat mit Entwicklung, Wachstumsschüben, Phasen wie Fremdeln oder Autonomiephase sowie Vorsorge- und Impfterminen.',
    features: [
      'Schwangerschaftswoche (SSW) mit Größenvergleich, Länge und Gewicht',
      'Jede Woche neu: Entwicklung des Babys und Infos für dich',
      'Vorsorge-Hinweise und Checkliste (Ultraschall, Mutterschutz, Kliniktasche …)',
      'Beispiel-Ultraschallbilder von Wikimedia Commons (online)',
      '25 Monatsporträts von der Geburt bis zum 2. Geburtstag',
      'Wachstumsschübe, Phasen und U-Untersuchungen auf einer Zeitleiste',
      'Korrigiertes Alter für Frühgeborene',
      'Neu unter „Weiteres“: Tagebuch mit Fotos und Messwerten',
      'Wachstumskurven für Gewicht, Länge und Kopfumfang nach WHO-Perzentilen',
      'U1–U9 und STIKO-Impfungen mit Abhaken und als Kalenderdatei (.ics)',
      'Mutterschutz-Rechner, Fristen (Elterngeld, Kindergeld, Elternzeit …) und Elterngeld-Schätzung',
      'Sicherung inklusive Fotos zum Übertragen auf ein anderes Gerät',
      'Funktioniert offline, Daten bleiben auf dem Gerät'
    ]
  },
  {
    id: 'blitzer',
    name: 'Blitzer-Warner',
    tagline: 'Feste Blitzer auf Karte & als Warnung',
    category: 'Unterwegs',
    icon: 'apps/blitzer/icons/icon.svg',
    url: 'apps/blitzer/',
    version: '1.1',
    size: '≈ 200 KB + ca. 1 MB Daten',
    offline: true,
    color: '#e63946',
    description:
      'Zeigt alle fest installierten Blitzer aus OpenStreetMap auf einer Karte und warnt per GPS mit Ton, Sprachansage und Vibration, wenn ein Blitzer in Fahrtrichtung naht – inklusive Tempolimit und deiner aktuellen Geschwindigkeit. ' +
      'Die Daten werden automatisch aktualisiert und korrigiert: beim Öffnen, sobald das Handy wieder online geht oder ins WLAN wechselt und (Chrome/Android) gelegentlich im Hintergrund. ' +
      'Hinweis: In Deutschland dürfen Fahrerinnen und Fahrer Blitzer-Warner während der Fahrt nicht nutzen (§ 23 Abs. 1c StVO). Die Warnfunktion ist für Beifahrer gedacht, die Karte zur Planung vor der Fahrt.',
    features: [
      'Tempolimit der aktuellen Straße aus OpenStreetMap (online), auf Wunsch mit Hinweis bei Überschreitung',
      'Route vorab prüfen: alle festen Blitzer entlang der Strecke mit Kilometerangabe und Karte',
      'Warnung in Fahrtrichtung mit Entfernung, Tempolimit und Signalton',
      'Sprachansage und Vibration, Warnabstand automatisch nach Tempo',
      'Karte mit allen festen Blitzern in Deutschland',
      'Automatische Aktualisierung beim Online-Gehen und im WLAN, zeigt neue, entfernte und korrigierte Blitzer',
      'Testfahrt zum Ausprobieren zu Hause',
      'Funktioniert offline, Standort bleibt auf dem Gerät',
      'Daten: OpenStreetMap-Mitwirkende (ODbL), nur feste Anlagen, keine mobilen Blitzer'
    ]
  },
  {
    id: 'mutmacher',
    name: 'Mutmacher',
    tagline: 'Jeden Tag ein neuer Aufmunterungsspruch',
    category: 'Gesundheit',
    icon: 'apps/mutmacher/icons/icon.svg',
    url: 'apps/mutmacher/',
    version: '1.1',
    size: '≈ 60 KB',
    offline: true,
    color: '#e8743b',
    description:
      'Wähle eine Uhrzeit, und ab dann wartet jeden Tag ein neuer Aufmunterungsspruch auf dich. 373 Sprüche, keiner wiederholt sich innerhalb eines Jahres. ' +
      'Für eine pünktliche Erinnerung lädst du alle Sprüche als Kalenderdatei herunter: Jeder Tag bekommt einen Termin mit Erinnerung zu deiner Uhrzeit. Zusätzlich gibt es Benachrichtigungen, Favoriten und eine Sammlung aller bisherigen Sprüche.',
    features: [
      'Eigene Sprüche sammeln, dazu täglich ein Spruch aus Favoriten und eigenen',
      'Spruch als schönes Bild teilen oder speichern (6 Farbwelten)',
      'Zitat des Tages von Wikiquote, ein- und ausschaltbar (online)',
      '373 eigene Sprüche, ein ganzes Jahr ohne Wiederholung',
      'Neuer Spruch täglich zur selbst gewählten Uhrzeit',
      'Kalenderdatei mit Erinnerungen, zuverlässig auf iPhone und Android',
      'Benachrichtigungen (wenn der Browser es unterstützt)',
      'Favoriten, Sammlung und Teilen',
      'Funktioniert offline, Daten bleiben auf dem Gerät'
    ]
  },
  {
    id: 'stimmung',
    name: 'Stimmungstagebuch',
    tagline: 'Wie geht es dir heute?',
    category: 'Gesundheit',
    icon: 'apps/stimmung/icons/icon.svg',
    url: 'apps/stimmung/',
    version: '1.1',
    size: '≈ 50 KB',
    offline: true,
    color: '#2a78d6',
    description:
      'Halte einmal am Tag in Sekunden fest, wie es dir geht: von 😞 bis 😄, auf Wunsch mit Stichworten und Notiz. Im Verlauf siehst du deine Stimmung über 7 Tage, 30 Tage und 12 Monate, dazu einen Kalender und welche Dinge dir guttun. ' +
      'Hast du mehrere Tage in Folge gute Laune, bekommst du eine aufmunternde Nachricht. Wie viele Tage und ab welcher Stimmung, stellst du selbst ein.',
    features: [
      'Mehr Faktoren: Schlaf, Bewegung, Stress, Energie, Bildschirmzeit, Menschen und eigene Stichworte',
      'Zusammenhänge: Was hängt bei dir mit guter Stimmung zusammen?',
      'Jahr in Pixeln: das ganze Jahr Tag für Tag auf einen Blick',
      'Bericht als PDF (z. B. für Arzt oder Therapie) und erweiterter CSV-Export',
      'Ein Eintrag pro Tag mit 5 Stimmungsstufen, Stichworten und Notiz',
      'Verlauf als Diagramm für 7 Tage, 30 Tage und 12 Monate',
      'Kalenderansicht mit Farben für jeden Tag',
      '„Was dir guttut“: Stimmung je Stichwort',
      'Aufmunternde Nachricht bei einer Serie guter Tage (Grenzwert einstellbar)',
      'Tägliche Erinnerung über den Kalender, Export als JSON und CSV',
      'Funktioniert offline, alle Daten bleiben auf dem Gerät'
    ]
  },
  {
    id: 'serien',
    name: 'Serienmarathon',
    tagline: 'Binge-Watching richtig planen',
    category: 'Freizeit',
    icon: 'apps/serien/icons/icon.svg',
    url: 'apps/serien/',
    version: '1.1',
    size: '≈ 70 KB',
    offline: true,
    color: '#ff4d6d',
    description:
      'Plane deinen Serienmarathon von A bis Z: Serie suchen, Staffeln und Folgen auswählen, Streaming-Anbieter festhalten und einen Zeitplan mit Pausen berechnen lassen. ' +
      'Dazu gibt es eine Checkliste für Technik, Gemütlichkeit und Gesellschaft sowie eine Einkaufsliste, deren Mengen sich an Personenzahl und Dauer anpassen. Beim Schauen hakst du Folgen ab, und ein Pausen-Timer erinnert dich ans Aufstehen.',
    features: [
      'Serien-Infos von TVmaze: deutscher Titel, Sender, nächste neue Folge, neue Folgen automatisch',
      'Merkliste, Weiterschauen und Gesamtstatistik',
      'Marathon mit Freunden per Link oder Datei – wer ist wie weit?',
      'Serien-Bingo passend zum Genre und Snack-Rezepte für die Gruppengröße',
      'Seriensuche mit Staffeln, Folgen und Laufzeiten (TVmaze)',
      'Anbieter wählen, mit Vorschlag und Link zu JustWatch',
      'Zeitplan über mehrere Tage mit Pausen und Endzeit',
      'Checkliste (Technik, Gemütlichkeit, Gesellschaft, Gesundheit, Danach)',
      'Einkaufsliste mit Mengen für Personen und Dauer',
      'Schau-Modus mit Fortschritt und Pausen-Timer',
      'Funktioniert nach dem Anlegen offline'
    ]
  },
  {
    id: 'tape',
    name: 'Tape-Anleitung',
    tagline: 'Gelenke nach Sportverletzungen tapen',
    category: 'Gesundheit',
    icon: 'apps/tape/icons/icon.svg',
    url: 'apps/tape/',
    version: '1.2',
    size: '≈ 50 KB',
    offline: true,
    color: '#0f6f6a',
    description:
      'Wähle das Gelenk und folge der bebilderten Schritt-für-Schritt-Anleitung: Jeder Schritt zeigt, wo der nächste Streifen hinkommt. ' +
      '20 Techniken, auch nach Sportart auswählbar (u. a. Volleyball und Beachvolleyball): stabilisierende Tapes mit starrem Tape und Kinesio-Unterstützungstapes für Sprunggelenk, Achillessehne, Knie, Rücken, Nacken, Schulter, Wade, Oberschenkel, Fußsohle und mehr, darunter ein Lymph-Tape gegen Schwellungen. Zu jeder Technik gibt es Videos, dazu Grundlagen und Warnzeichen.',
    features: [
      '20 Techniken mit bebilderten Schritten (Wischen oder Tippen zum Weiterblättern)',
      'Auswahl nach Sportart mit Begründung, u. a. Volleyball, Beachvolleyball, Fußball, Klettern',
      'Neu: Springerknie, Fingergelenk (H-Tape), Hallux valgus, Iliosakralgelenk',
      '12 Kinesio-Unterstützungstapes, filterbar nach Tape-Art und Körperstelle',
      'Aktueller Streifen hervorgehoben, bereits geklebte Streifen blass',
      'Video-Link zu jeder Technik',
      'Material, Einsatzzweck und Warnhinweise je Technik',
      'Grundlagen: Tape-Arten, Regeln, Abnehmen, wann zum Arzt',
      'Komplett offline nutzbar'
    ]
  },
  {
    id: 'ruecken',
    name: 'Rückenschule',
    tagline: 'Täglich 15 Minuten für deinen Rücken',
    category: 'Gesundheit',
    icon: 'apps/ruecken/icons/icon.svg',
    url: 'apps/ruecken/',
    version: '1.1',
    size: '≈ 90 KB',
    offline: true,
    color: '#2f9e8f',
    description:
      '41 Übungen der Rückenschule aus Mobilisation, Kräftigung, Dehnung und Entspannung, jede mit animierter Figur, die die Bewegung vormacht. ' +
      'Jeden Tag gibt es eine Übung des Tages und ein neues 15-Minuten-Workout, jeden Montag ein 30-Minuten-Workout der Woche. Eigene Workouts stellst du dir mit wenigen Klicks zusammen. Der Player führt dich mit Timer, Signalton und Sprachansage durch alle Übungen.',
    features: [
      'Rücken-Check: Workout passt sich an Schmerz und Steifheit an, mit Warnzeichen',
      'Programme über 4 und 8 Wochen mit schrittweiser Steigerung',
      'Menü „Mehr“: 2-Minuten-Büropausen mit Kalender-Erinnerung und Ergonomie-Tipps',
      '41 Übungen mit animierter Figur und Schritt-für-Schritt-Anleitung',
      'Übung des Tages',
      'Workout des Tages: jeden Tag neu, genau 15 Minuten',
      'Workout der Woche: jeden Montag neu, genau 30 Minuten',
      'Eigene Workouts: Übungen auswählen, sortieren, Dauer festlegen',
      'Player mit Timer, Signalton, Sprachansage; Bildschirm bleibt an',
      'Trainingsserie und Statistik, funktioniert offline'
    ]
  },
  {
    id: 'koerper',
    name: 'Achte auf deinen Körper',
    tagline: 'Passt die Belastung zu dir?',
    category: 'Gesundheit',
    icon: 'apps/koerper/icons/icon.svg',
    url: 'apps/koerper/',
    version: '1.2',
    size: '≈ 60 KB',
    offline: true,
    color: '#d9632b',
    description:
      'Trag deine Aktivitäten des Tages ein, und die App sagt dir, ob die Intensität zu deinem Alter, deiner Fitness und deinem BMI passt, ob du noch mehr machen kannst oder dich ausruhen solltest. ' +
      'Regelmäßige Sporttermine hinterlegst du einmal im Wochenplan, sie erscheinen dann automatisch am richtigen Tag. Die Wochenziele orientieren sich an den Empfehlungen der WHO oder an deinen eigenen Vorgaben.',
    features: [
      'Profil mit Geburtsdatum, Fitness, Größe und Gewicht, BMI wird automatisch berechnet',
      'Wochenplan mit festen Sportterminen pro Wochentag',
      '50 Aktivitäten, u. a. Volleyball (Training/Spiel) und Beachvolleyball, Bewertung relativ zu deinem Profil',
      'Meine Sportarten als Vorauswahl und Schnellwahl auf der Startseite',
      'Schritte: Live-Zähler, Eingabe oder Import aus Apple Health und Google Fit',
      'Trinken und Schlaf erfassen – wenig Schlaf senkt die Tagesgrenze',
      'Wochenbericht mit Tipps, druckbar als PDF',
      'Tagesempfehlung: mehr bewegen, gut ausgelastet, Erholung oder Ruhe',
      'Wochenziele nach WHO oder eigene Ziele für Ausdauer, Kräftigung und Gleichgewicht',
      'Warnung bei zu schneller Steigerung, Belastungsverlauf über 14 Tage',
      'Funktioniert offline, Daten bleiben auf dem Gerät'
    ]
  },
  {
    id: 'rumpf',
    name: 'Rumpf & Beine',
    tagline: 'Täglich 5–15 Minuten mobilisieren und stabilisieren',
    category: 'Gesundheit',
    icon: 'apps/rumpf/icons/icon.svg',
    url: 'apps/rumpf/',
    version: '1.1',
    size: '≈ 100 KB',
    offline: true,
    color: '#5b5bd6',
    description:
      'Jeden Tag ein neues Workout von 5, 10 oder 15 Minuten: erst Rumpf und Beine mobilisieren, dann stabilisieren. Jede Übung zeigt eine animierte Figur, auch während des Trainings. ' +
      'Schwierigkeit und automatische Steigerung stellst du selbst ein, für Volleyball, Beachvolleyball und andere Sportarten gibt es passende Vorbereitungsprogramme.',
    features: [
      'Workout des Tages: jeden Tag neu, 5, 10 oder 15 Minuten',
      'Schwierigkeit leicht, mittel oder schwer, automatische Steigerung alle zwei Wochen',
      'Sportart-Vorbereitung u. a. für Volleyball und Beachvolleyball, Fußball, Handball, Laufen, Ski',
      '48 Übungen mit animierter Figur, darunter Sprunglandung, einbeinige Kniebeuge und Nordic Hamstring',
      'Eigene Workouts: Übungen auswählen, sortieren, Dauer festlegen',
      'Player mit Timer, Signalton und Sprachansage, Trainingsserie, offline'
    ]
  },
  {
    id: 'studikalender',
    name: 'Studi-Kalender',
    tagline: 'Vorlesungen, Training & Spiele in einem Kalender',
    category: 'Planung',
    icon: 'apps/studikalender/icons/icon.svg',
    url: 'apps/studikalender/',
    version: '1.2',
    size: '≈ 90 KB',
    offline: true,
    color: '#3b6fd8',
    description:
      'Der Kalender fürs Studium: Trag Vorlesungen, Training, Spiele, Prüfungen, Lerngruppen und Job ein oder abonniere vorhandene Kalender wie deinen Uni-Stundenplan oder den Spielplan deiner Liga. ' +
      'Dein Wochenende legst du selbst fest (Standard Donnerstag bis Sonntag). Vorlesungen laufen nur in der Vorlesungszeit, Überschneidungen werden angezeigt, und mit dem Export landen alle Termine samt Erinnerung im Handy-Kalender.',
    features: [
      'Menüleiste selbst zusammenstellen und sortieren, eigene Startseite',
      'Prüfungsphase & Lernplan: Lernblöcke automatisch in freie Zeiten vor der Prüfung',
      'Mensa-Speiseplan mit Preisen und Veggie-Filter (OpenMensa, online)',
      'Feiertage und Schulferien deines Bundeslands; Vorlesungen fallen an Feiertagen aus',
      '7 Termin-Arten mit passenden Feldern (Raum, Gegner, Treffzeit …)',
      'Wöchentliche oder 14-tägliche Termine, einzelne Termine ausfallen lassen',
      'Kalender-Abos (.ics/webcal) mit automatischer Aktualisierung, .ics-Import',
      'Wochenende frei wählbar, Standard Do–So, farbig hervorgehoben',
      'Ansichten: Heute & Demnächst, Woche (Stundenplan), Tag, Monat',
      'Semester mit vorlesungsfreier Zeit, Warnung bei Überschneidungen',
      'Export als .ics mit Erinnerung, bei Spielen zur Treffzeit',
      'Funktioniert offline, Daten bleiben auf dem Gerät'
    ]
  },
  {
    id: 'fussfit',
    name: 'Fußfit',
    tagline: 'Belastung der Füße im Blick',
    category: 'Gesundheit',
    icon: 'apps/fussfit/icons/icon.svg',
    url: 'apps/fussfit/',
    version: '1.2',
    size: '≈ 120 KB',
    offline: true,
    color: '#0f8a7e',
    description:
      'Fußfit zeigt dir die tägliche und wöchentliche Belastung deiner Füße – aus Stehen, Gehen, Sport und Schritten, angepasst an Gewicht, Sportlichkeit, Schuhe, Untergrund und Fußprobleme. ' +
      'Eine Ampel sagt dir, wann Pause angesagt ist, und die Vorausschau berücksichtigt geplantes Training und Spiele, auch aus dem Studi-Kalender. Dazu: Steh-Timer, Pausentimer, Fußübungen, Fuß-Check und Schuh-Kilometer.',
    features: [
      'Belastung aus Aktivitäten, Schritten, Live-Zähler und Wochenplan',
      'Faktoren: Körpergewicht, Sportlichkeit, Schuhe, Untergrund, Fußprobleme, Schmerzen',
      'Ampel mit Tipps, Warnung schon beim Eintragen',
      'Belastungsgrenze automatisch berechnet oder selbst festgelegt',
      'Viele Sportarten mit passendem Schuh und Untergrund, u. a. Volleyball (Halle) und Beachvolleyball (barfuß im Sand)',
      'Schuh-Empfehlung passend zu deinen Aktivitäten und Fußproblemen',
      'Vorausschau mit Studi-Kalender, eigenen Terminen, Kalender-Abos und .ics',
      'Steh-Timer mit automatischer Fußpause, Pausentimer und geführtem Fußprogramm',
      'Täglicher Fuß-Check, Verlauf mit Diagrammen, Schuh-Kilometer',
      'Pausen als Kalender-Erinnerungen, Export für die Physiotherapie'
    ]
  },
  {
    id: 'rollfit',
    name: 'Roll dich fit',
    tagline: 'Faszientraining mit Rolle und Ball',
    category: 'Gesundheit',
    icon: 'apps/rollfit/icons/icon.svg',
    url: 'apps/rollfit/',
    version: '1.1',
    size: '≈ 130 KB',
    offline: true,
    color: '#c2255c',
    description:
      'Roll dich fit begleitet dein Faszientraining mit großer Rolle, Mini-Rolle, Faszienball und Duoball. Jeden Tag gibt es eine Übung des Tages und ein Workout des Tages (5, 10 oder 15 Minuten), dazu ein längeres Workout der Woche. ' +
      'Du bestimmst den Schwerpunkt über ein Profil wie „Läufer“ oder „Büro & Sitzen“, über einzelne Körperteile oder beides. Die animierte Figur zeigt jede Übung, der Player sagt an, wann du die Seite wechselst.',
    features: [
      '44 Übungen für 15 Körperteile, nach Körperteil sortiert und durchsuchbar',
      'Übung des Tages, Workout des Tages (5/10/15 Min.) und Workout der Woche (ca. 30 Min.)',
      'Schwerpunkt: Profil, Körperteile oder beides – alles freiwillig',
      'Profile für 10 Sportarten, u. a. Volleyball und Beachvolleyball',
      'Kurze Programme vor dem Sport (zügig) und nach dem Sport (langsam)',
      'Nur Übungen mit deiner Ausstattung: Rolle, Mini-Rolle, Ball, Duoball',
      'Intensität sanft, normal oder intensiv mit passenden Varianten',
      'Eigene Workouts, Verlauf mit Serie und Körperteil-Übersicht',
      'Player mit animierter Figur, Signalton und Sprachansage',
      'Erinnerung als Kalendereintrag, Sicherheitshinweise'
    ]
  },
  {
    id: 'fernweh',
    name: 'Fernweh & Nähe',
    tagline: 'Euer Fernbeziehungstagebuch',
    category: 'Familie',
    icon: 'apps/fernweh/icons/icon.svg',
    url: 'apps/fernweh/',
    version: '1.1',
    size: '≈ 290 KB',
    offline: true,
    color: '#862e9c',
    description:
      'Fernweh & Nähe ist das gemeinsame Tagebuch für eure Fernbeziehung: Einträge mit Text und bis zu 10 Bildern, als Treffen, Alltag, Meilenstein oder Brief – auf Wunsch als Zeitkapsel. ' +
      'Datum und Ort übernimmt die App automatisch aus den Foto-Metadaten. Timeline, Karte, Galerie, Kalender und Statistik erzählen eure Geschichte, der Countdown zählt bis zum Wiedersehen. Geteilt wird per Datei, geschützt per PIN oder Verschlüsselung.',
    features: [
      'Aktuelles Wetter und Tagesvorhersage an beiden Wohnorten neben den Uhren (Open-Meteo, abschaltbar)',
      'Einträge mit Text und bis zu 10 Bildern: Treffen, Alltag, Meilenstein, Brief',
      'Datum und Ort automatisch aus den Foto-Metadaten (EXIF, GPS)',
      'Timeline, Karte, Galerie, Kalender und Statistik',
      'Countdown zum Wiedersehen, zwei Uhren mit Zeitzonen und Entfernung',
      'Jahrestage, „An diesem Tag“-Rückblick, Briefe als Zeitkapsel',
      'Fragen & Impulse erst nach einstellbar vielen Tagen ohne Eintrag',
      'Austausch mit dem Partner per Datei, optional verschlüsselt',
      'Schutz per PIN oder PIN mit verschlüsselter Speicherung'
    ]
  },
  {
    id: 'schmoeker',
    name: 'Schmöker',
    tagline: 'Deine Bücher: Regal, Lesestatus, Notizen und Leseziel',
    category: 'Freizeit',
    icon: 'apps/schmoeker/icons/icon.svg',
    url: 'apps/schmoeker/',
    version: '1.0',
    size: '≈ 480 KB',
    offline: true,
    color: '#8a4b2a',
    description:
      'Schmöker ist dein Bücherregal in der Hosentasche: Bücher per Barcode-Scan, Suche oder ISBN erfassen – Titel, Autor, Cover und Seitenzahl kommen automatisch. ' +
      'Halte fest, was du lesen willst, gerade liest oder gelesen hast, bewerte mit Sternen und notiere Gedanken, Lieblingszitate und Seitenfotos. Dazu Wunschliste, Verleihen, Leseziel und Jahresstatistik. Alles bleibt auf deinem Gerät.',
    features: [
      'ISBN-Barcode mit der Kamera scannen, auch im Stapel-Modus für ganze Regale',
      'Online-Suche nach Titel/Autor und ISBN-Eingabe (Google Books, Open Library) oder von Hand mit eigenem Cover-Foto',
      'Status: Will ich lesen, Lese ich (mit Seitenfortschritt), Gelesen, Abgebrochen – auch mehrfach gelesen',
      '1–5 Sterne mit halben Sternen, Notizen, Lieblingszitate mit Seitenzahl, Fotos von Buchseiten',
      'Regal als Cover- oder Listenansicht mit Suche, Filtern und Sortierung (Reihe & Band, Autor, Jahr …)',
      'Schlagwörter, Genre, Sprache, Format (Buch, E-Book, Hörbuch) und Standort',
      'Wunschliste, Verleihen mit Rückgabe-Erinnerung',
      'Jahresleseziel, Statistik und Jahresrückblick',
      'Sicherung inklusive Cover und Fotos, CSV-Export, Import aus Goodreads'
    ]
  },
  {
    id: 'beach',
    name: 'Beachplaner',
    tagline: 'Beachvolleyball: Turniere, Saison, Ergebnisse, Training',
    category: 'Freizeit',
    icon: 'apps/beach/icons/icon.svg',
    url: 'apps/beach/',
    version: '1.1',
    size: '≈ 150 KB',
    offline: true,
    color: '#1a7f99',
    description:
      'Der Beachplaner bündelt alle WVV-Beachturniere (Kategorie A–D aus dem WVV-Beachportal, Premium/A+/A aus dem DVV-Portal), die German Beach Tour und deine eigenen Turniere in einem Kalender – mit Meldeschluss, Startgeld, Teams und Wetter am Turnierort. ' +
      'Verwalte deine Anmeldungen mit Partner·in, plane die Saison mit Zielen, Belastung und Kosten, trag Ergebnisse ein, protokolliere dein Training und verfolge deinen Ranglistenplatz. Für Spieler·innen, Teams und Trainer·innen.',
    features: [
      'Neu: Startseite „Heute“ mit nächstem Turnier, Training, Meldeschlüssen und Überschneidungen',
      'Neu: Kalender (Monat/Woche) mit deinen Turnieren und Trainingsterminen (Ort, Gruppe, Trainer·in, Beach/Halle, wiederkehrend)',
      'Neu: Vereinskalender abonnieren, z. B. SpielerPlus (iCal-Link) oder .ics-Datei',
      'Neu: Kategoriefilter D · C · B · A · A+ · Premium · German Beach Tour · Eigene',
      'Neu: Push-Erinnerungen (Meldeschluss, Turniere, Training) und anpassbare Menüleiste',
      'Turnierkalender: WVV A–D, WVV Premium/A+/A, German Beach Tour und eigene Turniere',
      'Filter nach Kategorie, Damen/Herren/Mixed, Indoor, Entfernung; Favoriten',
      'Anmeldestatus mit Partner·in, Meldeschluss-Erinnerung und Kalender-Export (.ics)',
      'Saisonplanung mit Zielen, Wochenübersicht, Belastungswarnung, Pausen und Kosten',
      'Ergebnisse und Statistik, auch nach Partner·in; Ranglistenpunkte',
      'Rang und Punkte aus deinem WVV-Profil, WVV-Top-20 (über den Beach-Dienst)',
      'Winterbereich mit WVV-Indoor-Turnieren und Winterbilanz',
      'Training mit Übungsbibliothek für Sommer und Winter',
      'Wetter am Turnierort (Open-Meteo), Packliste, Regeln und Handzeichen',
      'Modi Spieler·in, Team und Trainer·in/Verein mit automatischem Teilen'
    ]
  }
  // Weitere Apps hier ergänzen …
];
