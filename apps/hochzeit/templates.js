/* =========================================================
   Vorlagen für den Hochzeitsplaner
   offset = Tage VOR dem Termin des jeweiligen Ereignisses
            (negativ = danach)
   event  = main (Hochzeitstag allgemein), verlobung, polterabend,
            standesamt, kirche, frei, feier
   konf   = nur für diese Konfession (kirchliche Trauung)
   needs  = nur, wenn dieses Ereignis zusätzlich geplant ist
   ========================================================= */
self.WEDDING = {
  events: {
    verlobung:   { name: 'Verlobung',          icon: '💍', optional: false },
    polterabend: { name: 'Polterabend',        icon: '🍽️', optional: true, hint: 'Feier vor der Hochzeit, bei der Porzellan zerschlagen wird. Scherben bringen Glück!' },
    standesamt:  { name: 'Standesamt',         icon: '🏛️', optional: true, hint: 'Nur die standesamtliche Trauung ist in Deutschland rechtlich gültig.' },
    kirche:      { name: 'Kirchliche Trauung', icon: '⛪', optional: true, hint: 'Evangelisch, katholisch oder ökumenisch.' },
    frei:        { name: 'Freie Trauung',      icon: '🌿', optional: true, hint: 'Persönliche Zeremonie mit freier Rednerin oder freiem Redner, an einem Ort eurer Wahl.' },
    feier:       { name: 'Hochzeitsfeier',     icon: '🥂', optional: true, hint: 'Empfang, Essen und Party mit euren Gästen.' }
  },

  tasks: [
    /* ---------- Verlobung ---------- */
    { id: 'v1', event: 'verlobung', offset: -3, title: 'Familie und engste Freunde von der Verlobung erzählen' },
    { id: 'v2', event: 'verlobung', offset: -30, title: 'Gemeinsam überlegen: Wie groß, wann, welcher Stil?', note: 'Klein oder groß, Sommer oder Winter, festlich oder locker. Das erleichtert alle weiteren Entscheidungen.' },

    /* ---------- Allgemein (Hochzeitstag) ---------- */
    { id: 'm1', event: 'main', offset: 365, title: 'Budget festlegen', note: 'Wer beteiligt sich? Wie viel wollt ihr insgesamt ausgeben?' },
    { id: 'm2', event: 'main', offset: 360, title: 'Erste Gästeliste erstellen', note: 'Die Gästezahl bestimmt Location, Catering und Budget.' },
    { id: 'm3', event: 'main', offset: 330, title: 'Trauzeugen fragen' },
    { id: 'm4', event: 'main', offset: 300, title: 'Fotograf/in buchen', note: 'Gute Fotografen sind oft ein Jahr im Voraus ausgebucht.' },
    { id: 'm5', event: 'main', offset: 240, title: 'Save-the-Date-Karten verschicken' },
    { id: 'm6', event: 'main', offset: 210, title: 'Brautkleid aussuchen und bestellen', note: 'Die Lieferzeit beträgt oft 4–6 Monate, dazu kommen Änderungen.' },
    { id: 'm7', event: 'main', offset: 180, title: 'Hotelzimmer für auswärtige Gäste reservieren' },
    { id: 'm8', event: 'main', offset: 180, title: 'Flitterwochen planen und buchen', note: 'Reisepässe prüfen: Sind sie lange genug gültig?' },
    { id: 'm9', event: 'main', offset: 150, title: 'Floristik und Blumenschmuck festlegen' },
    { id: 'm10', event: 'main', offset: 130, title: 'Einladungskarten gestalten und bestellen' },
    { id: 'm11', event: 'main', offset: 120, title: 'Eheringe aussuchen', note: 'Für Anfertigung und Gravur mehrere Wochen einplanen.' },
    { id: 'm12', event: 'main', offset: 120, title: 'Anzug aussuchen' },
    { id: 'm13', event: 'main', offset: 100, title: 'Einladungen verschicken (mit Antwortfrist)' },
    { id: 'm14', event: 'main', offset: 90, title: 'Hochzeitsauto bzw. Transport organisieren' },
    { id: 'm15', event: 'main', offset: 60, title: 'Probetermin für Frisur und Make-up' },
    { id: 'm16', event: 'main', offset: 50, title: 'Tagesablauf mit Trauzeugen besprechen' },
    { id: 'm17', event: 'main', offset: 40, title: 'Hochzeitsschuhe einlaufen' },
    { id: 'm18', event: 'main', offset: 30, title: 'Bei fehlenden Antworten nachfragen, finale Gästezahl festlegen' },
    { id: 'm19', event: 'main', offset: 21, title: 'Eheringe abholen und Gravur prüfen' },
    { id: 'm20', event: 'main', offset: 14, title: 'Letzte Anprobe von Kleid und Anzug' },
    { id: 'm21', event: 'main', offset: 14, title: 'Ablaufplan an alle Dienstleister schicken' },
    { id: 'm22', event: 'main', offset: 7, title: 'Notfallkoffer packen', note: 'Pflaster, Nähset, Taschentücher, Kopfschmerztabletten, Ersatzstrumpfhose, Deo, Snacks.' },
    { id: 'm23', event: 'main', offset: 7, title: 'Bargeld bzw. Umschläge für Dienstleister vorbereiten' },
    { id: 'm24', event: 'main', offset: 1, title: 'Alles bereitlegen und früh schlafen gehen' },
    { id: 'm25', event: 'main', offset: -21, title: 'Dankeskarten verschicken' },
    { id: 'm26', event: 'main', offset: -30, title: 'Bei Namensänderung: Ausweis, Bank, Versicherungen und Arbeitgeber informieren' },
    { id: 'm27', event: 'main', offset: -30, title: 'Steuerklassen prüfen und bei Bedarf wechseln', needs: 'standesamt' },

    /* ---------- Polterabend ---------- */
    { id: 'p1', event: 'polterabend', offset: 90, title: 'Ort für den Polterabend festlegen', note: 'Zu Hause, im Garten, im Vereinsheim oder in einem Saal? Bei Bedarf reservieren.' },
    { id: 'p2', event: 'polterabend', offset: 60, title: 'Gäste zum Polterabend einladen', note: 'Traditionell ist die Einladung oft offen: Nachbarn, Kollegen und Bekannte dürfen mitkommen.' },
    { id: 'p3', event: 'polterabend', offset: 45, title: 'Essen und Getränke planen', note: 'Grill, Buffet oder Fingerfood? Mengen nach der erwarteten Gästezahl kalkulieren.' },
    { id: 'p4', event: 'polterabend', offset: 30, title: 'Nachbarn informieren', note: 'Es wird laut! Ein kurzer Hinweis oder eine Einladung sorgt für gute Stimmung.' },
    { id: 'p5', event: 'polterabend', offset: 21, title: 'Musik organisieren' },
    { id: 'p6', event: 'polterabend', offset: 14, title: 'Gäste informieren: Porzellan und Keramik mitbringen, aber kein Glas', note: 'Glas und Spiegel bringen nach altem Brauch Unglück, und die Splitter sind gefährlich.' },
    { id: 'p7', event: 'polterabend', offset: 7, title: 'Besen, Schaufeln und Container für die Scherben besorgen' },
    { id: 'p8', event: 'polterabend', offset: 5, title: 'Bierbänke, Pavillon und Beleuchtung leihen' },
    { id: 'p9', event: 'polterabend', offset: -1, title: 'Scherben gemeinsam als Paar aufkehren', note: 'Der Brauch sagt: Wer gemeinsam aufräumt, meistert auch künftig alles gemeinsam.' },
    { id: 'p10', event: 'polterabend', offset: -2, title: 'Leihmaterial zurückgeben' },

    /* ---------- Standesamt ---------- */
    { id: 's1', event: 'standesamt', offset: 270, title: 'Standesamt kontaktieren und Wunschtermin reservieren', note: 'Beliebte Termine sind schnell weg. Viele Standesämter reservieren schon vor der offiziellen Anmeldung.' },
    { id: 's2', event: 'standesamt', offset: 210, title: 'Benötigte Unterlagen beim Standesamt erfragen', note: 'Meist Personalausweis oder Reisepass und eine beglaubigte Abschrift aus dem Geburtenregister. Bei früheren Ehen, Kindern oder ausländischer Staatsangehörigkeit braucht ihr weitere Dokumente.' },
    { id: 's3', event: 'standesamt', offset: 195, title: 'Beglaubigte Abschrift aus dem Geburtenregister beantragen', note: 'Beim Standesamt des Geburtsorts. Die Urkunde sollte nicht zu alt sein, bitte beim eigenen Standesamt nachfragen.' },
    { id: 's4', event: 'standesamt', offset: 170, title: 'Eheschließung beim Standesamt anmelden', note: 'Frühestens 6 Monate vor dem Termin möglich, denn die Anmeldung ist 6 Monate gültig. In der Regel kommt ihr beide persönlich.' },
    { id: 's5', event: 'standesamt', offset: 150, title: 'Ehenamen festlegen', note: 'Gemeinsamer Name, Begleitname (Doppelname) oder jeder behält seinen Namen.' },
    { id: 's6', event: 'standesamt', offset: 60, title: 'Trauzeugen fürs Standesamt festlegen (optional)', note: 'Beim Standesamt sind Trauzeugen freiwillig.' },
    { id: 's7', event: 'standesamt', offset: 45, title: 'Ablauf und Musik mit dem Standesamt abstimmen' },
    { id: 's8', event: 'standesamt', offset: 30, title: 'Sektempfang nach der Trauung organisieren' },
    { id: 's9', event: 'standesamt', offset: 3, title: 'Ausweise, Unterlagen und Ringe bereitlegen' },
    { id: 's10', event: 'standesamt', offset: -7, title: 'Heiratsurkunden abholen bzw. Kopien bestellen' },

    /* ---------- Kirchliche Trauung ---------- */
    { id: 'k1', event: 'kirche', offset: 330, title: 'Pfarramt kontaktieren und Termin reservieren', note: 'Heiratet ihr nicht in eurer Heimatgemeinde, braucht ihr die Zustimmung des eigenen Pfarramts.' },
    { id: 'k2', event: 'kirche', offset: 300, title: 'Kirche und Pfarrer/in festlegen' },
    { id: 'k3', event: 'kirche', notKonf: 'katholisch', offset: 150, title: 'Taufbescheinigung beim Taufpfarramt anfordern', note: 'Fragt nach, wie aktuell die Bescheinigung sein muss.' },
    { id: 'k3k', event: 'kirche', konf: 'katholisch', offset: 160, title: 'Aktuellen Taufschein besorgen (katholisch)', note: 'Für die katholische Trauung darf er meist nicht älter als 6 Monate sein.' },
    { id: 'k4', event: 'kirche', offset: 120, title: 'Traugespräch mit Pfarrer/in führen' },
    { id: 'k4k', event: 'kirche', konf: 'katholisch', offset: 110, title: 'Ehevorbereitungsprotokoll im Pfarramt ausfüllen' },
    { id: 'k5', event: 'kirche', offset: 100, title: 'Ehevorbereitungskurs besuchen (optional)' },
    { id: 'k5o', event: 'kirche', konf: 'ökumenisch', offset: 140, title: 'Beide Pfarrämter für die ökumenische Trauung abstimmen' },
    { id: 'k6', event: 'kirche', offset: 75, title: 'Trauspruch, Lieder, Lesungen und Fürbitten aussuchen' },
    { id: 'k7', event: 'kirche', offset: 60, title: 'Musik in der Kirche organisieren (Organist/in, Chor, Sänger/in)' },
    { id: 'k8', event: 'kirche', offset: 45, title: 'Blumenschmuck für die Kirche absprechen' },
    { id: 'k9', event: 'kirche', offset: 30, title: 'Traukerze besorgen' },
    { id: 'k10', event: 'kirche', offset: 30, title: 'Kirchenheft gestalten und drucken' },
    { id: 'k11', event: 'kirche', offset: 14, title: 'Zweck der Kollekte festlegen' },
    { id: 'k12', event: 'kirche', offset: 14, title: 'Heiratsurkunde vom Standesamt dem Pfarramt vorlegen', needs: 'standesamt', note: 'Die meisten Gemeinden möchten die standesamtliche Trauung nachgewiesen haben.' },
    { id: 'k13', event: 'kirche', offset: 7, title: 'Blumenkinder und Ringkissen organisieren' },

    /* ---------- Freie Trauung ---------- */
    { id: 'f1', event: 'frei', offset: 300, title: 'Freie Rednerin oder freien Redner suchen und buchen' },
    { id: 'f2', event: 'frei', offset: 240, title: 'Ort für die Zeremonie festlegen, mit Schlechtwetter-Plan' },
    { id: 'f3', event: 'frei', offset: 120, title: 'Kennenlerngespräch mit der Rednerin oder dem Redner führen' },
    { id: 'f4', event: 'frei', offset: 90, title: 'Aufbau planen: Stühle, Traubogen, Technik' },
    { id: 'f5', event: 'frei', offset: 60, title: 'Eheversprechen schreiben' },
    { id: 'f6', event: 'frei', offset: 30, title: 'Ablauf, Musik und Rituale festlegen' },
    { id: 'f7', event: 'frei', offset: 7, title: 'Wer bringt die Ringe? Ringübergabe klären' },

    /* ---------- Hochzeitsfeier ---------- */
    { id: 'h1', event: 'feier', offset: 330, title: 'Location für die Feier besichtigen und buchen' },
    { id: 'h2', event: 'feier', offset: 280, title: 'Band oder DJ buchen' },
    { id: 'h3', event: 'feier', offset: 270, title: 'Catering festlegen, falls nicht über die Location' },
    { id: 'h4', event: 'feier', offset: 150, title: 'Hochzeitstorte bestellen' },
    { id: 'h5', event: 'feier', offset: 90, title: 'Dekoration planen und besorgen' },
    { id: 'h6', event: 'feier', offset: 60, title: 'Menü und Getränke festlegen (Probeessen)' },
    { id: 'h7', event: 'feier', offset: 45, title: 'Programm mit Trauzeugen abstimmen (Reden, Spiele, Eröffnungstanz)' },
    { id: 'h8', event: 'feier', offset: 30, title: 'Sitzordnung erstellen' },
    { id: 'h9', event: 'feier', offset: 21, title: 'Tisch- und Menükarten drucken' },
    { id: 'h10', event: 'feier', offset: 14, title: 'Finale Gästezahl an Location und Catering melden' },
    { id: 'h11', event: 'feier', offset: 2, title: 'Deko, Gastgeschenke und Gästebuch zur Location bringen' }
  ],

  /* Budgetposten, die bei der Einrichtung angelegt werden */
  budget: [
    { cat: 'Location & Catering', name: 'Location', event: 'feier' },
    { cat: 'Location & Catering', name: 'Essen & Getränke', event: 'feier' },
    { cat: 'Location & Catering', name: 'Hochzeitstorte', event: 'feier' },
    { cat: 'Kleidung & Styling', name: 'Brautkleid' },
    { cat: 'Kleidung & Styling', name: 'Anzug' },
    { cat: 'Kleidung & Styling', name: 'Frisur & Make-up' },
    { cat: 'Ringe', name: 'Eheringe' },
    { cat: 'Fotografie & Video', name: 'Fotograf/in' },
    { cat: 'Musik', name: 'Band / DJ', event: 'feier' },
    { cat: 'Blumen & Deko', name: 'Brautstrauß & Blumenschmuck' },
    { cat: 'Papeterie', name: 'Einladungen & Karten' },
    { cat: 'Trauung', name: 'Gebühren Standesamt', event: 'standesamt' },
    { cat: 'Trauung', name: 'Musik in der Kirche', event: 'kirche' },
    { cat: 'Trauung', name: 'Freie Rednerin / freier Redner', event: 'frei' },
    { cat: 'Polterabend', name: 'Getränke & Essen', event: 'polterabend' },
    { cat: 'Transport', name: 'Hochzeitsauto' },
    { cat: 'Flitterwochen', name: 'Reise' }
  ],

  categories: ['Location & Catering', 'Kleidung & Styling', 'Ringe', 'Fotografie & Video', 'Musik', 'Blumen & Deko',
    'Papeterie', 'Trauung', 'Polterabend', 'Transport', 'Unterkunft', 'Flitterwochen', 'Sonstiges'],

  guestGroups: ['Familie', 'Freunde', 'Kollegen', 'Nachbarn', 'Verein', 'Sonstige']
};
