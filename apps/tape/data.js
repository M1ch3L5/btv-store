/* =========================================================
   Inhalte der Tape-Anleitung
   – bodies: Umriss-Zeichnungen (SVG, viewBox 0 0 300 300)
   – techniques: Tape-Techniken mit Schritten. Jeder Schritt kann Streifen
     (tape) hinzufügen; frühere Streifen werden blass mitgezeichnet.
   Streifen: { d: SVG-Pfad, w: Breite, k: 'rigid' | 'kinesio' }
   ========================================================= */
self.TAPE = {};

const SKIN = 'fill="var(--skin)" stroke="var(--skin-line)" stroke-width="2.5" stroke-linejoin="round"';
self.TAPE.bodies = {
  /* Rechter Fuß mit Unterschenkel von außen (Zehen zeigen nach rechts) */
  foot: `<path ${SKIN} d="M110,0 L170,0 C168,80 162,150 164,190 C180,205 230,222 272,238 C285,243 288,258 276,262 L120,262 C100,262 92,245 96,228 C100,210 112,195 116,180 C114,130 112,70 110,0 Z"/>
    <circle cx="140" cy="190" r="9" fill="none" stroke="var(--skin-line)" stroke-width="2" opacity=".7"/>
    <text x="140" y="294" text-anchor="middle" class="lbl">Außenknöchel</text><path d="M140,282 L140,202" class="lbl-line"/>`,
  /* Rechtes Knie von vorn */
  knee: `<path ${SKIN} d="M92,0 L208,0 C206,60 204,110 202,140 C201,165 194,185 190,205 C188,240 188,270 190,300 L110,300 C112,270 112,240 110,205 C106,185 99,165 98,140 C96,110 94,60 92,0 Z"/>
    <ellipse cx="150" cy="150" rx="26" ry="32" fill="none" stroke="var(--skin-line)" stroke-width="2" opacity=".8"/>
    <text x="250" y="154" text-anchor="middle" class="lbl">Kniescheibe</text><path d="M226,150 L178,150" class="lbl-line"/>`,
  /* Rechte Hand von oben (Handrücken), Finger nach oben */
  hand: `<g ${SKIN}>
      <rect x="102" y="40" width="23" height="110" rx="11"/>
      <rect x="128" y="24" width="23" height="126" rx="11"/>
      <rect x="154" y="34" width="23" height="116" rx="11"/>
      <rect x="180" y="64" width="20" height="90" rx="10"/>
      <rect x="62" y="122" width="26" height="92" rx="13" transform="rotate(-38 75 168)"/>
      <path d="M112,300 L114,232 C104,215 98,190 100,160 C100,140 104,130 112,126 L192,126 C200,132 202,145 201,165 C200,195 196,215 186,232 L188,300 Z"/>
    </g>
    <g stroke="var(--skin-line)" stroke-width="1.5" opacity=".45" fill="none">
      <path d="M106,92 h15 M132,90 h15 M158,95 h15 M184,104 h12 M106,62 h15 M132,55 h15 M158,62 h15"/>
      <path d="M113,232 C135,238 165,238 187,232"/>
    </g>`,
  /* Rechte Schulter und Oberarm von außen */
  shoulder: `<path ${SKIN} d="M0,74 C40,52 90,44 132,50 L132,300 L0,300 Z"/>
    <path d="M60,60 C70,90 72,120 66,150" fill="none" stroke="var(--skin-line)" stroke-width="1.5" opacity=".4"/>
    <path ${SKIN} d="M116,62 C150,36 202,50 207,92 C211,122 204,150 196,176 C192,216 190,256 188,300 L118,300 C116,256 112,212 108,176 C100,140 100,96 116,62 Z"/>
    <path d="M108,92 C118,70 182,66 198,98 C190,130 170,170 152,198 C134,170 114,130 108,92 Z" fill="none" stroke="var(--skin-line)" stroke-width="1.8" stroke-dasharray="5 4" opacity=".7"/>
    <text x="250" y="130" text-anchor="middle" class="lbl">Deltamuskel</text><path d="M228,128 L190,128" class="lbl-line"/>`,
  /* Rechter Unterarm von oben (Ellenbogen links, Hand rechts) */
  forearm: `<path ${SKIN} d="M10,108 C30,100 50,104 62,110 C110,112 170,122 230,132 C250,128 275,126 292,132 L292,172 C275,178 250,176 230,172 C170,180 110,190 62,192 C45,198 25,196 10,190 Z"/>
    <circle cx="56" cy="118" r="8" fill="none" stroke="var(--skin-line)" stroke-width="2" opacity=".8"/>
    <text x="14" y="76" class="lbl">äußerer Ellenbogenknochen</text><path d="M56,82 L56,108" class="lbl-line"/>
    <text x="262" y="214" text-anchor="middle" class="lbl">Handgelenk</text>`
};

self.TAPE.techniques = [
  {
    id: 'sprunggelenk', joint: 'Sprunggelenk', title: 'Sprunggelenk stabilisieren', sub: 'nach Umknicken (Außenband)', body: 'foot', emoji: '🦶',
    kind: 'rigid', level: 'Mittel', time: '10 Min.',
    material: ['Unterzug-Schaumband (optional)', 'Starres Tape 3,8 cm', 'Tape-Schere', 'Haftspray (optional)'],
    when: 'Zur Stabilisierung beim Wiedereinstieg in den Sport nach einer Außenbandverletzung, wenn eine Ärztin oder ein Arzt grünes Licht gegeben hat. Nicht in der akuten Phase mit starker Schwellung.',
    video: 'Sprunggelenk tapen Außenband Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Haut reinigen, trocknen und bei Bedarf rasieren. Setz dich so, dass der Fuß frei ist, und halte ihn im rechten Winkel (90°) zum Unterschenkel. Diese Stellung behältst du bis zum Schluss bei.', tape: [] },
      { t: 'Anker setzen', d: 'Ein Streifen rund um den Unterschenkel, etwa eine Handbreit über dem Knöchel, und ein zweiter locker um den Mittelfuß. Ohne Zug kleben, der Mittelfuß-Anker darf nicht einschnüren.',
        tape: [{ d: 'M106,92 L174,92', w: 16, k: 'rigid' }, { d: 'M206,206 L206,262', w: 16, k: 'rigid' }] },
      { t: 'Steigbügel (2–3 Streifen)', d: 'Vom oberen Anker an der Innenseite des Beins starten, unter der Ferse durchführen und an der Außenseite über den Außenknöchel zurück zum Anker ziehen. Dabei den Fuß leicht nach außen kippen. Jeder Streifen überlappt den vorigen um etwa die Hälfte.',
        tape: [{ d: 'M128,92 C130,160 136,205 132,262', w: 15, k: 'rigid' }, { d: 'M144,92 C146,160 150,205 146,262', w: 15, k: 'rigid' }] },
      { t: 'Querstreifen', d: 'Hufeisenförmig von der Fußinnenseite um die Ferse herum zur Außenseite kleben, auf Höhe der Knöchel beginnen und nach unten versetzt wiederholen. Querstreifen und Steigbügel bilden zusammen ein Korb-Geflecht.',
        tape: [{ d: 'M100,206 L184,206', w: 14, k: 'rigid' }, { d: 'M98,222 L198,222', w: 14, k: 'rigid' }] },
      { t: 'Achtertour', d: 'Am Fußrücken innen beginnen, unter der Fußsohle hindurch, außen schräg über den Fußrücken nach oben und hinten um die Achillessehne herum. So entsteht eine Acht über dem Sprunggelenk.',
        tape: [{ d: 'M194,262 C186,236 176,208 160,192 L114,176', w: 14, k: 'rigid' }] },
      { t: 'Fersenschloss', d: 'Vom Fußrücken schräg nach hinten unten um die Ferse führen (je einmal innen und außen). Das sichert das Fersenbein zusätzlich.',
        tape: [{ d: 'M164,188 C142,208 120,232 104,252', w: 14, k: 'rigid' }] },
      { t: 'Abschluss und Kontrolle', d: 'Offene Enden mit je einem Streifen über den Ankern abdecken. Dann prüfen: Zehen warm und rosig? Kein Kribbeln oder Taubheitsgefühl? Drück auf einen Zehennagel, er sollte innerhalb von zwei Sekunden wieder rosa werden. Sonst sofort lockern.',
        tape: [{ d: 'M106,104 L174,104', w: 14, k: 'rigid' }] }
    ]
  },
  {
    id: 'achilles', joint: 'Sprunggelenk', title: 'Achillessehne entlasten', sub: 'Reizung der Achillessehne', body: 'foot', emoji: '🦵',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere (Ecken abrunden)'],
    when: 'Zur Unterstützung bei gereizter Achillessehne. Bei plötzlichem, peitschenartigem Schmerz in der Sehne sofort ärztlich abklären lassen (Verdacht auf Riss).',
    video: 'Achillessehne Kinesio tapen Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Haut sauber, trocken und fettfrei. Streifen von der Fußsohle bis zur Wadenmitte abmessen, Ecken rund schneiden. Bauchlage, Fuß über die Liegenkante, Fußspitze zum Schienbein ziehen.', tape: [] },
      { t: 'Basis unter der Ferse', d: 'Die ersten 5 cm ohne Zug unter die Ferse an der Fußsohle kleben.',
        tape: [{ d: 'M170,253 C144,255 120,254 110,240', w: 18, k: 'kinesio' }] },
      { t: 'Entlang der Sehne', d: 'Mit leichtem Zug (etwa 25 %) über die Ferse und entlang der Achillessehne nach oben kleben. Die letzten 5 cm in der Wade ohne Zug auflegen und anreiben.',
        tape: [{ d: 'M110,240 C106,224 110,204 121,182 C123,150 122,100 120,40', w: 18, k: 'kinesio' }] },
      { t: 'Querstreifen (optional)', d: 'Ein kurzer Streifen mit mittlerem Zug in der Mitte quer über die schmerzhafteste Stelle der Sehne, die Enden ohne Zug.',
        tape: [{ d: 'M112,184 L160,184', w: 16, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Das Tape mit der Hand kräftig anreiben, die Wärme aktiviert den Kleber. Etwa 30 Minuten vor dem Sport oder Duschen kleben.', tape: [] }
    ]
  },
  {
    id: 'knie', joint: 'Knie', title: 'Kniescheibe führen', sub: 'Schmerzen vorne am Knie', body: 'knee', emoji: '🦵',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere'],
    when: 'Zur Unterstützung bei Schmerzen rund um die Kniescheibe oder an der Patellasehne. Nach einer Verdrehung mit starker Schwellung oder Instabilität zuerst ärztlich abklären.',
    video: 'Knie Kinesio tapen Kniescheibe Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Y-Streifen zuschneiden: etwa 25 cm lang, ab der Mitte längs einschneiden. Setz dich hin und beuge das Knie so weit es geht (etwa 90°).', tape: [] },
      { t: 'Basis am Oberschenkel', d: 'Die Basis ohne Zug mittig auf den Oberschenkel kleben, etwa eine Handbreit über der Kniescheibe.',
        tape: [{ d: 'M150,40 L150,105', w: 22, k: 'kinesio' }] },
      { t: 'Kniescheibe umrahmen', d: 'Die beiden Arme mit leichtem Zug links und rechts um die Kniescheibe führen, sodass sie sich unterhalb wieder treffen. Die Enden ohne Zug.',
        tape: [{ d: 'M150,105 C118,118 112,176 146,206', w: 16, k: 'kinesio' }, { d: 'M150,105 C182,118 188,176 154,206', w: 16, k: 'kinesio' }] },
      { t: 'Streifen unter der Kniescheibe', d: 'Einen kurzen Streifen in der Mitte einreißen, Papier abziehen und mit etwa 50 % Zug quer unter der Kniescheibe über die Patellasehne kleben. Die Enden ohne Zug.',
        tape: [{ d: 'M108,192 L192,192', w: 18, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Alles gut anreiben. Das Knie sollte sich frei bewegen lassen. Wenn die Haut juckt oder brennt, das Tape entfernen.', tape: [] }
    ]
  },
  {
    id: 'handgelenk', joint: 'Handgelenk', title: 'Handgelenk stabilisieren', sub: 'nach Verstauchung oder Überstreckung', body: 'hand', emoji: '✋',
    kind: 'rigid', level: 'Einfach', time: '5 Min.',
    material: ['Starres Tape 2,5 oder 3,8 cm', 'Schere'],
    when: 'Zur Stabilisierung beim Sport nach einer abgeklungenen Verstauchung. Bei Sturz auf die ausgestreckte Hand mit Schmerz an der Daumenseite immer röntgen lassen (Kahnbein).',
    video: 'Handgelenk tapen Anleitung Sport',
    steps: [
      { t: 'Vorbereitung', d: 'Hand leicht nach oben gebeugt halten, Finger gespreizt. Das verhindert, dass das Tape zu eng wird, wenn du eine Faust machst.', tape: [] },
      { t: 'Zirkuläre Streifen', d: 'Zwei bis drei Streifen ohne Zug rund um das Handgelenk kleben, jeweils halb überlappend. Nie stramm ziehen.',
        tape: [{ d: 'M110,246 L190,246', w: 13, k: 'rigid' }, { d: 'M110,260 L190,260', w: 13, k: 'rigid' }] },
      { t: 'Kreuz gegen Überstrecken (optional)', d: 'Bei Überstreckungs-Verletzungen: Zwei Streifen über Kreuz von der Handfläche über das Handgelenk zum Unterarm kleben (auf der Seite, auf der die Bewegung gebremst werden soll).',
        tape: [{ d: 'M124,172 L178,290', w: 12, k: 'rigid' }, { d: 'M176,172 L122,290', w: 12, k: 'rigid' }] },
      { t: 'Abschluss und Kontrolle', d: 'Die Enden mit je einem zirkulären Streifen sichern. Faust machen und öffnen: Es darf nicht drücken, Finger bleiben warm und gut durchblutet.',
        tape: [{ d: 'M112,282 L188,282', w: 13, k: 'rigid' }] }
    ]
  },
  {
    id: 'daumen', joint: 'Daumen', title: 'Daumen stabilisieren', sub: '„Skidaumen“ (Seitenband)', body: 'hand', emoji: '👍',
    kind: 'rigid', level: 'Mittel', time: '7 Min.',
    material: ['Starres Tape 2,5 cm', 'Schere'],
    when: 'Zur Stabilisierung des Daumengrundgelenks nach einer Bandverletzung, sobald ärztlich abgeklärt. Ein instabiler Daumen nach einem Sturz muss untersucht werden, da ein Bandriss operiert werden kann.',
    video: 'Daumen tapen Skidaumen Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Daumen leicht abgespreizt halten, als würdest du eine Dose umfassen.', tape: [] },
      { t: 'Anker ums Handgelenk', d: 'Ein Streifen locker rund um das Handgelenk.',
        tape: [{ d: 'M110,250 L190,250', w: 13, k: 'rigid' }] },
      { t: 'Achtertour um den Daumen', d: 'Vom Anker auf der Kleinfingerseite über den Handrücken zur Daumenbasis, einmal um das Daumengrundgelenk herum und zurück zum Anker. Zwei- bis dreimal wiederholen, jeweils leicht versetzt.',
        tape: [{ d: 'M186,252 C160,232 120,208 94,182 C80,168 70,184 86,198 C98,212 108,232 116,252', w: 11, k: 'rigid' },
               { d: 'M184,242 C158,222 118,198 98,172 C84,156 66,170 80,190 C92,206 104,226 112,244', w: 11, k: 'rigid' }] },
      { t: 'Abschluss und Kontrolle', d: 'Mit einem zweiten Streifen um das Handgelenk die Enden sichern. Der Daumen soll sich beugen lassen, aber nicht zur Seite wegkippen. Daumenkuppe muss warm bleiben.',
        tape: [{ d: 'M112,264 L188,264', w: 13, k: 'rigid' }] }
    ]
  },
  {
    id: 'finger', joint: 'Finger', title: 'Finger schienen', sub: 'Buddy-Taping (Nachbarfinger)', body: 'hand', emoji: '🤞',
    kind: 'rigid', level: 'Einfach', time: '3 Min.',
    material: ['Starres Tape 1,25 cm (oder schmal geschnitten)', 'Etwas Polster oder Mullbinde'],
    when: 'Bei verstauchten oder geprellten Fingern, um sie am Nachbarfinger zu schienen. Bei Fehlstellung, starker Schwellung oder wenn sich der Finger nicht strecken lässt: ärztlich abklären.',
    video: 'Buddy Taping Finger Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Den verletzten Finger mit einem gesunden Nachbarfinger zusammen tapen (zum Beispiel Mittel- und Ringfinger). Ein kleines Polster zwischen die Finger legen, damit die Haut nicht aufscheuert.', tape: [] },
      { t: 'Unterer Streifen', d: 'Einen schmalen Streifen um beide Finger am Grundglied kleben, zwischen Fingergrundgelenk und Mittelgelenk.',
        tape: [{ d: 'M126,112 L179,112', w: 11, k: 'rigid' }] },
      { t: 'Oberer Streifen', d: 'Einen zweiten Streifen am Mittelglied, zwischen Mittel- und Endgelenk. Die Gelenke selbst bleiben frei, damit die Finger sich beugen lassen.',
        tape: [{ d: 'M126,74 L179,74', w: 11, k: 'rigid' }] },
      { t: 'Kontrolle', d: 'Finger beugen und strecken: Beide Finger bewegen sich gemeinsam. Fingerkuppen bleiben rosig. Das Tape täglich erneuern.', tape: [] }
    ]
  },
  {
    id: 'schulter', joint: 'Schulter', title: 'Schulter unterstützen', sub: 'Deltamuskel (Kinesio)', body: 'shoulder', emoji: '💪',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere'],
    when: 'Zur Unterstützung bei muskulären Beschwerden der Schulter. Nach einem Sturz mit Fehlstellung, starken Schmerzen oder wenn du den Arm nicht heben kannst: sofort ärztlich abklären (Verdacht auf Auskugeln oder Bruch).',
    video: 'Schulter Kinesio tapen Deltamuskel Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Y-Streifen zuschneiden (etwa 25 cm, ab einem Drittel längs einschneiden). Die Basis klebt am Oberarm, etwa in der Mitte der Außenseite.', tape: [] },
      { t: 'Basis kleben', d: 'Die Basis ohne Zug außen am Oberarm aufkleben, unterhalb des Deltamuskels.',
        tape: [{ d: 'M152,232 L152,200', w: 22, k: 'kinesio' }] },
      { t: 'Vorderer Arm', d: 'Arm nach hinten strecken, so dehnt sich der vordere Teil des Muskels. Den vorderen Tape-Arm mit leichtem Zug entlang des vorderen Muskelrands bis zur Schulterhöhe kleben.',
        tape: [{ d: 'M152,200 C134,170 118,130 116,84', w: 16, k: 'kinesio' }] },
      { t: 'Hinterer Arm', d: 'Arm vor der Brust zur anderen Schulter führen. Den hinteren Tape-Arm mit leichtem Zug entlang des hinteren Muskelrands nach oben kleben.',
        tape: [{ d: 'M152,200 C170,170 190,130 194,92', w: 16, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Alles gut anreiben. Die Schulter sollte sich frei bewegen lassen.', tape: [] }
    ]
  },
  {
    id: 'ellenbogen', joint: 'Ellenbogen', title: 'Tennisarm entlasten', sub: 'Schmerz außen am Ellenbogen', body: 'forearm', emoji: '🎾',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere'],
    when: 'Zur Entlastung der Unterarmmuskeln bei „Tennisarm“ (Reizung am äußeren Ellenbogen). Nach einem Sturz auf den Ellenbogen mit Schwellung erst röntgen lassen.',
    video: 'Tennisarm Kinesio tapen Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Y-Streifen vom Handrücken bis über den Ellenbogen abmessen. Arm gestreckt, Handgelenk nach unten beugen, so werden die Muskeln gedehnt.', tape: [] },
      { t: 'Basis am Handrücken', d: 'Die Basis ohne Zug kurz vor dem Handgelenk auf den Handrücken-Unterarm kleben.',
        tape: [{ d: 'M262,152 L200,152', w: 22, k: 'kinesio' }] },
      { t: 'Muskeln umrahmen', d: 'Die beiden Arme mit leichtem Zug links und rechts entlang der Streckmuskeln bis zum äußeren Ellenbogenknochen führen. Enden ohne Zug.',
        tape: [{ d: 'M200,152 C160,134 110,122 60,120', w: 15, k: 'kinesio' }, { d: 'M200,152 C160,170 110,170 62,132', w: 15, k: 'kinesio' }] },
      { t: 'Entlastungs-Streifen', d: 'Einen kurzen Streifen in der Mitte einreißen und mit etwa 50 % Zug quer über die Muskeln kleben, etwa zwei Finger breit unterhalb des Ellenbogenknochens.',
        tape: [{ d: 'M98,108 L98,192', w: 18, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Gut anreiben. Das Tape hält mehrere Tage, auch beim Duschen. Danach trocken tupfen, nicht föhnen.', tape: [] }
    ]
  }
];

/* Allgemeine Regeln */
self.TAPE.basics = {
  types: [
    { t: 'Starres Tape (z. B. Leukotape)', d: 'Unelastisch und reißfest. Es begrenzt Bewegungen und stabilisiert Gelenke, zum Beispiel beim Wiedereinstieg in den Sport nach einer Bandverletzung. Nur für die Dauer der Belastung tragen.' },
    { t: 'Kinesio-Tape', d: 'Elastisch und dünn, lässt die Bewegung zu. Es soll Muskeln und Sehnen unterstützen und wird oft mehrere Tage getragen. Die wissenschaftliche Wirkung ist umstritten, viele empfinden es aber als angenehm.' }
  ],
  rules: [
    'Akute Verletzung? Zuerst die PECH-Regel: Pause, Eis (mit Tuch, nicht direkt), Compression, Hochlagern.',
    'Tape ersetzt keine Untersuchung. Lass Verletzungen ärztlich oder physiotherapeutisch abklären, bevor du wieder Sport machst.',
    'Haut sauber, trocken und fettfrei. Bei starrem Tape auf Wunsch rasieren oder Unterzug-Schaumband verwenden.',
    'Starres Tape nie ganz rund und stramm kleben: Es darf nicht einschnüren.',
    'Durchblutung prüfen: Kribbeln, Taubheit, Blässe, Kälte oder pochender Schmerz → Tape sofort entfernen.',
    'Nicht auf offene Wunden, Ausschlag, Sonnenbrand oder bei bekannter Pflasterallergie kleben.',
    'Starres Tape nach dem Sport abnehmen, nicht über Nacht tragen.'
  ],
  doctor: [
    'Du kannst direkt nach der Verletzung und auch später nicht vier Schritte gehen.',
    'Ein Knochen ist auf Druck stark schmerzhaft.',
    'Das Gelenk steht schief oder wirkt instabil.',
    'Taubheit, Kribbeln oder kalte, blasse Haut unterhalb der Verletzung.',
    'Die Schwellung nimmt nach 2–3 Tagen nicht ab oder die Schmerzen werden stärker.'
  ],
  remove: [
    'Starres Tape mit einer Tape-Schere mit abgerundeter Spitze aufschneiden, nicht über Knochen.',
    'Langsam abziehen und dabei die Haut mit der anderen Hand festhalten, in Wuchsrichtung der Haare.',
    'Kinesio-Tape vorher mit Öl oder unter der Dusche anfeuchten, dann geht es sanfter.'
  ]
};
