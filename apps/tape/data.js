/* =========================================================
   Inhalte der Tape-Anleitung
   – bodies: Umriss-Zeichnungen (SVG, viewBox 0 0 300 300)
   – techniques: Tape-Techniken mit Schritten. Jeder Schritt kann Streifen
     (tape) hinzufügen; frühere Streifen werden blass mitgezeichnet.
   Streifen: { d: SVG-Pfad, w: Breite, k: 'rigid' | 'kinesio' }
   ========================================================= */
self.TAPE = {};

/* Bausteine für realistischere Zeichnungen:
   shape(): Hautfläche mit weicher Schattierung am Rand (wirkt rund) und Kontur
   fine():  feine Linie für Sehnen, Falten, Muskelkonturen
   glow():  weicher heller Fleck für Knochenvorsprünge und Muskelbäuche
   finger(): Finger mit Nagel und Gelenkfalten */
const shape = (id, d) => `<clipPath id="c-${id}"><path d="${d}"/></clipPath>
  <path d="${d}" fill="var(--skin)"/>
  <g clip-path="url(#c-${id})"><rect width="300" height="300" fill="url(#skinlight)"/><path d="${d}" fill="none" stroke="var(--skin-shade)" stroke-width="30" opacity=".7" filter="url(#soft)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="10" opacity=".25" filter="url(#soft)" transform="translate(-4 -4)"/></g>
  <path d="${d}" fill="none" stroke="var(--skin-line)" stroke-width="2" stroke-linejoin="round"/>`;
const fine = (d, o = 0.35, w = 1.6) => `<path d="${d}" fill="none" stroke="var(--skin-line)" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`;
const glow = (cx, cy, rx, ry, o = 0.7) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--skin-light)" opacity="${o}" filter="url(#soft)"/>`;
const finger = (id, cx, w, top, bottom) => {
  const l = cx - w / 2, r = cx + w / 2, tl = cx - w * 0.43, tr = cx + w * 0.43;
  const d = `M${l},${bottom} L${tl},${top + w * 0.55} C${tl},${top + w * 0.1} ${cx - w * 0.22},${top} ${cx},${top} C${cx + w * 0.22},${top} ${tr},${top + w * 0.1} ${tr},${top + w * 0.55} L${r},${bottom} Z`;
  const len = bottom - top, dip = top + len * 0.28, pip = top + len * 0.55;
  const crease = (y, o) => fine(`M${cx - w * 0.3},${y} C${cx - w * 0.1},${y + 3} ${cx + w * 0.1},${y + 3} ${cx + w * 0.3},${y}`, o, 1.3);
  return shape(id, d) + glow(cx, pip, w * 0.32, 6, 0.6) +
    `<rect x="${cx - w * 0.3}" y="${top + 4}" width="${w * 0.6}" height="${w * 0.72}" rx="${w * 0.24}" fill="var(--nail)" stroke="var(--skin-line)" stroke-width="1" opacity=".9"/>` +
    crease(dip, 0.35) + crease(pip - 2, 0.4) + crease(pip + 2, 0.28);
};

self.TAPE.bodies = {
  /* Rechter Fuß mit Unterschenkel von außen (Zehen zeigen nach rechts) */
  foot: shape('foot', 'M100,0 L172,0 C171,45 168,100 166,145 C165,168 166,184 170,196 C188,206 214,216 238,225 C254,231 266,235 276,239 C286,243 291,249 288,256 C285,262 274,264 262,263 C230,263 170,264 124,264 C106,264 95,256 93,242 C91,226 97,212 106,200 C110,192 111,182 110,168 C109,140 106,110 103,80 C101,50 100,25 100,0 Z') +
    glow(140, 188, 12, 13, 0.85) + fine('M128,201 C136,207 147,207 154,199', 0.35) + fine('M130,180 C136,174 146,174 151,182', 0.25) +
    glow(122, 160, 5, 30, 0.6) + fine('M114,118 C117,150 118,176 112,198', 0.3) +
    glow(110, 238, 13, 14, 0.6) + glow(198, 252, 12, 6, 0.6) + fine('M182,262 C190,256 206,256 214,262', 0.25) +
    fine('M176,204 C200,214 230,226 262,238', 0.18) + fine('M178,213 C205,223 232,233 258,245', 0.14) +
    fine('M106,40 C118,70 122,95 118,120', 0.18) + fine('M160,12 C158,70 158,120 160,160', 0.14) +
    fine('M262,241 C266,248 266,256 262,262', 0.35) + fine('M272,243 C276,250 276,257 273,262', 0.3) +
    `<path d="M278,244 C284,243 288,248 285,252 C281,253 278,250 278,244 Z" fill="var(--nail)" stroke="var(--skin-line)" stroke-width="1"/>` +
    `<text x="140" y="294" text-anchor="middle" class="lbl">Außenknöchel</text><path d="M140,282 L140,202" class="lbl-line"/>`,

  /* Rechtes Knie von vorn */
  knee: shape('knee', 'M90,0 L210,0 C209,45 207,90 204,122 C202,146 200,164 196,178 C194,190 197,206 196,226 C195,252 192,278 190,300 L112,300 C110,278 106,252 104,226 C103,206 104,192 100,180 C92,166 88,148 89,126 C90,92 90,45 90,0 Z') +
    glow(108, 120, 13, 20, 0.6) + fine('M96,94 C104,118 118,128 130,124', 0.35) + fine('M204,60 C196,96 186,116 174,124', 0.25) +
    glow(150, 104, 11, 16, 0.5) + glow(150, 148, 22, 26, 0.85) +
    fine('M150,118 C168,118 178,134 176,152 C174,168 162,182 150,184 C138,182 126,168 124,152 C122,134 132,118 150,118 Z', 0.45, 1.8) +
    fine('M143,185 C144,193 145,200 146,206', 0.3) + fine('M157,185 C156,193 155,200 154,206', 0.3) +
    glow(150, 210, 9, 7, 0.7) + fine('M142,214 C146,218 154,218 158,214', 0.3) +
    fine('M101,180 C108,186 116,188 122,186', 0.3) + fine('M196,180 C190,186 182,188 176,186', 0.3) + glow(192, 200, 6, 8, 0.55) +
    fine('M152,224 C151,250 150,275 150,300', 0.2) + fine('M106,216 C110,240 112,262 114,290', 0.14) +
    `<text x="250" y="154" text-anchor="middle" class="lbl">Kniescheibe</text><path d="M226,150 L178,150" class="lbl-line"/>`,

  /* Rechte Hand von oben (Handrücken), Finger nach oben */
  hand: finger('f1', 113.5, 23, 40, 150) + finger('f2', 139.5, 23, 24, 150) + finger('f3', 165.5, 23, 34, 150) + finger('f4', 190, 20, 64, 154) +
    `<g transform="rotate(-38 75 168)">${finger('f0', 75, 26, 122, 214)}</g>` +
    shape('palm', 'M112,300 L114,232 C104,214 98,190 99,162 C100,146 103,134 110,128 C122,124 182,124 192,128 C200,134 203,148 202,166 C201,196 196,216 186,232 L188,300 Z') +
    glow(113, 134, 8, 6, 0.8) + glow(139, 132, 8, 6, 0.8) + glow(165, 133, 8, 6, 0.8) + glow(190, 138, 7, 6, 0.8) +
    fine('M113,140 C120,180 134,210 142,232', 0.18) + fine('M139,138 C141,180 145,210 148,232', 0.18) +
    fine('M165,139 C162,180 157,210 155,232', 0.18) + fine('M190,143 C182,180 168,210 160,232', 0.18) +
    fine('M113,232 C135,238 165,238 187,232', 0.4) + glow(186, 250, 7, 8, 0.7) + fine('M112,262 C116,280 116,292 114,300', 0.12),

  /* Rechte Schulter und Oberarm von außen */
  shoulder: shape('torso', 'M0,22 C22,24 44,32 64,42 C86,52 108,54 128,54 L136,300 L0,300 Z') +
    fine('M60,62 C70,92 72,122 66,152', 0.2) + fine('M104,176 C80,186 50,192 20,190', 0.2) +
    shape('arm', 'M114,64 C140,36 196,40 208,86 C214,112 208,140 200,166 C196,188 196,214 194,240 C192,262 190,282 190,300 L118,300 C116,280 114,258 112,236 C108,210 104,184 104,160 C102,130 100,96 114,64 Z') +
    glow(154, 112, 34, 42, 0.7) + glow(150, 54, 15, 6, 0.8) +
    fine('M108,98 C118,132 136,172 152,200 C168,174 188,138 202,106', 0.38, 1.8) +
    fine('M154,62 C152,100 152,150 152,196', 0.16) +
    fine('M192,206 C188,236 188,262 190,292', 0.2) + fine('M118,212 C118,240 120,262 122,292', 0.2) +
    `<text x="250" y="130" text-anchor="middle" class="lbl">Deltamuskel</text><path d="M228,128 L190,128" class="lbl-line"/>`,

  /* Rücken von hinten mit Nacken */
  back: shape('back', 'M128,0 L172,0 C172,18 175,32 182,42 C200,52 236,56 256,70 C270,82 274,104 268,128 C264,146 256,160 250,172 C242,190 228,204 224,222 C224,246 232,272 238,300 L62,300 C68,272 76,246 76,222 C72,204 58,190 50,172 C44,160 36,146 32,128 C26,104 30,82 44,70 C64,56 100,52 118,42 C125,32 128,18 128,0 Z') +
    glow(134, 236, 11, 56, 0.6) + glow(166, 236, 11, 56, 0.6) + fine('M150,36 L150,296', 0.38, 2) +
    fine('M128,40 C126,70 136,100 150,140 C164,100 174,70 172,40', 0.2) +
    fine('M96,88 C112,84 126,94 126,118 C124,142 112,158 98,160 C92,140 90,110 96,88 Z', 0.32) + glow(108, 120, 12, 24, 0.55) +
    fine('M204,88 C188,84 174,94 174,118 C176,142 188,158 202,160 C208,140 210,110 204,88 Z', 0.32) + glow(192, 120, 12, 24, 0.55) +
    glow(58, 96, 16, 22, 0.55) + glow(242, 96, 16, 22, 0.55) +
    fine('M60,176 C72,200 80,214 82,226', 0.2) + fine('M240,176 C228,200 220,214 218,226', 0.2) +
    fine('M127,276 C130,280 134,280 137,276', 0.35) + fine('M163,276 C166,280 170,280 173,276', 0.35) +
    `<text x="252" y="252" text-anchor="middle" class="lbl">Wirbelsäule</text><path d="M232,248 L156,248" class="lbl-line"/>`,

  /* Rechtes Bein von hinten (Oberschenkel, Kniekehle, Wade) */
  legback: shape('legback', 'M92,0 L208,0 C208,48 206,100 200,146 C206,170 206,204 196,236 C188,258 178,276 174,300 L126,300 C122,276 112,258 104,236 C94,204 94,170 100,146 C94,100 92,48 92,0 Z') +
    glow(124, 60, 18, 50, 0.5) + glow(176, 60, 18, 50, 0.5) + fine('M150,8 C148,60 148,110 150,140', 0.2) +
    fine('M112,120 C114,134 116,142 118,150', 0.3) + fine('M188,120 C186,134 184,142 182,150', 0.3) +
    fine('M108,150 C130,158 170,158 192,150', 0.45, 1.8) +
    glow(126, 198, 15, 30, 0.75) + glow(175, 192, 13, 26, 0.75) +
    fine('M108,172 C112,206 124,232 146,248', 0.3) + fine('M192,168 C190,200 178,224 156,240', 0.3) +
    fine('M150,170 C148,200 148,225 150,246', 0.2) +
    fine('M145,252 C146,270 147,286 147,300', 0.25) + fine('M155,252 C154,270 153,286 153,300', 0.25) +
    `<text x="250" y="154" text-anchor="middle" class="lbl">Kniekehle</text><path d="M228,151 L196,151" class="lbl-line"/>` +
    `<text x="250" y="210" text-anchor="middle" class="lbl">Wade</text><path d="M234,207 L200,207" class="lbl-line"/>`,

  /* Rechter Unterarm von oben (Ellenbogen links, Hand rechts) */
  forearm: shape('forearm', 'M8,104 C24,94 46,98 60,108 C104,108 156,116 222,126 C236,124 252,122 266,124 C278,122 290,124 296,128 L296,176 C288,180 278,180 266,178 C252,182 236,180 222,176 C160,182 106,192 60,194 C42,200 22,198 8,190 Z') +
    glow(56, 118, 9, 8, 0.85) + fine('M48,116 C52,110 60,110 64,116', 0.3) + glow(24, 150, 10, 16, 0.6) +
    glow(104, 132, 42, 12, 0.6) + fine('M70,128 C110,128 160,134 210,140', 0.18) + fine('M70,172 C110,172 160,166 210,162', 0.16) +
    glow(224, 170, 6, 6, 0.75) + fine('M226,130 C223,148 223,160 226,176', 0.32) +
    fine('M236,140 L294,136', 0.15) + fine('M236,152 L294,150', 0.15) + fine('M236,164 L294,164', 0.15) +
    `<text x="14" y="76" class="lbl">äußerer Ellenbogenknochen</text><path d="M56,82 L56,108" class="lbl-line"/>` +
    `<text x="262" y="214" text-anchor="middle" class="lbl">Handgelenk</text>`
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
  },
  /* ---------- Kinesio-Unterstützungstapes ---------- */
  {
    id: 'ruecken', joint: 'Rücken', title: 'Unteren Rücken entlasten', sub: 'Verspannung im Lendenbereich', body: 'back', emoji: '🧍',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm (2 Streifen à ca. 25 cm)', 'Schere', 'Eine zweite Person zum Kleben'],
    when: 'Zur Unterstützung bei muskulären Verspannungen im unteren Rücken, etwa nach Überlastung beim Sport. Bei ausstrahlenden Schmerzen ins Bein, Taubheit oder Lähmungsgefühl sofort ärztlich abklären.',
    video: 'Kinesio Tape unterer Rücken Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Zwei Streifen abmessen: vom Kreuzbein bis etwa zur Mitte des Rückens, Ecken rund schneiden. Die zu tapende Person beugt sich im Stehen weit nach vorn, so ist die Muskulatur gedehnt.', tape: [] },
      { t: 'Erster Streifen', d: 'Die Basis ohne Zug links neben der Wirbelsäule auf Höhe des Kreuzbeins kleben. Den Streifen mit leichtem Zug (etwa 25 %) parallel zur Wirbelsäule nach oben führen, das Ende ohne Zug.',
        tape: [{ d: 'M130,290 L130,170', w: 18, k: 'kinesio' }] },
      { t: 'Zweiter Streifen', d: 'Genauso rechts neben der Wirbelsäule kleben. Die Wirbelsäule selbst bleibt frei.',
        tape: [{ d: 'M170,290 L170,170', w: 18, k: 'kinesio' }] },
      { t: 'Querstreifen (optional)', d: 'Über der schmerzhaftesten Stelle einen kurzen Streifen in der Mitte einreißen und mit etwa 50 % Zug quer kleben, die Enden ohne Zug.',
        tape: [{ d: 'M100,246 L200,246', w: 16, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Aufrichten und das Tape gut anreiben. Im Stehen wirft es leichte Wellen, das ist richtig so.', tape: [] }
    ]
  },
  {
    id: 'nacken', joint: 'Rücken', title: 'Nacken entspannen', sub: 'Verspannung in Nacken und Schultern', body: 'back', emoji: '🙆',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm (ca. 25 cm, für Schultern 2 weitere Streifen)', 'Schere', 'Eine zweite Person zum Kleben'],
    when: 'Bei verspanntem Nacken, zum Beispiel nach einseitiger Belastung. Nach einem Sturz oder Schlag auf den Kopf, bei Schwindel oder Kribbeln in den Armen nicht tapen, sondern ärztlich abklären.',
    video: 'Kinesio Tape Nacken Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Einen Y-Streifen zuschneiden (etwa 25 cm, ab einem Drittel längs einschneiden). Nackenhaare kurz halten oder zur Seite klemmen. Die Person setzt sich hin.', tape: [] },
      { t: 'Basis zwischen den Schulterblättern', d: 'Die Basis ohne Zug mittig auf die obere Brustwirbelsäule kleben, etwa auf Höhe der Schulterblatt-Oberkante.',
        tape: [{ d: 'M150,132 L150,98', w: 22, k: 'kinesio' }] },
      { t: 'Arme am Nacken', d: 'Kinn zur Brust neigen. Beide Arme mit leichtem Zug (etwa 15–25 %) links und rechts neben der Halswirbelsäule bis zum Haaransatz kleben. Enden ohne Zug.',
        tape: [{ d: 'M150,98 C140,76 138,44 140,8', w: 15, k: 'kinesio' }, { d: 'M150,98 C160,76 162,44 160,8', w: 15, k: 'kinesio' }] },
      { t: 'Schulterstreifen (optional)', d: 'Bei verspannten Schultern zusätzlich je einen Streifen vom Nacken über den oberen Schulterrand nach außen kleben, mit leichtem Zug.',
        tape: [{ d: 'M142,60 C110,64 80,68 52,78', w: 15, k: 'kinesio' }, { d: 'M158,60 C190,64 220,68 248,78', w: 15, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Kopf wieder aufrichten und gut anreiben.', tape: [] }
    ]
  },
  {
    id: 'sprung-kinesio', joint: 'Sprunggelenk', title: 'Sprunggelenk unterstützen', sub: 'Kinesio nach Umknicken', body: 'foot', emoji: '🦶',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere'],
    when: 'Als leichtere, bewegliche Alternative zum starren Tape: zur Unterstützung im Alltag oder beim lockeren Training nach einer abgeklungenen Verstauchung. Für Sportarten mit Sprüngen und Richtungswechseln stabilisiert starres Tape besser.',
    video: 'Sprunggelenk Kinesio tapen Außenband',
    steps: [
      { t: 'Vorbereitung', d: 'Fuß im rechten Winkel halten. Einen langen Streifen von der Innenseite des Unterschenkels unter der Ferse bis zur Außenseite abmessen.', tape: [] },
      { t: 'Steigbügel', d: 'Die Basis ohne Zug innen etwa eine Handbreit über dem Knöchel kleben, unter der Ferse durchführen und an der Außenseite mit mittlerem Zug (etwa 50 %) über den Außenknöchel nach oben ziehen. Dabei den Fuß leicht nach außen kippen. Ende ohne Zug.',
        tape: [{ d: 'M142,256 C142,222 140,180 138,96', w: 18, k: 'kinesio' }] },
      { t: 'Bandstreifen', d: 'Einen kurzen Streifen in der Mitte einreißen und mit starkem Zug (etwa 75 %) direkt über die Außenbänder unterhalb und vor dem Außenknöchel kleben. Die Enden ohne Zug.',
        tape: [{ d: 'M118,214 L190,200', w: 16, k: 'kinesio' }] },
      { t: 'Achter (optional)', d: 'Für mehr Halt: Vom Fußrücken unter der Sohle hindurch und außen schräg nach oben um die Ferse herum kleben, mit leichtem Zug.',
        tape: [{ d: 'M196,256 C186,234 176,208 162,194 L116,178', w: 15, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Gut anreiben. Zehen und Fuß müssen sich frei bewegen lassen.', tape: [] }
    ]
  },
  {
    id: 'lymph', joint: 'Sprunggelenk', title: 'Schwellung abbauen', sub: 'Lymph-Tape (Fächer)', body: 'foot', emoji: '💧',
    kind: 'kinesio', level: 'Mittel', time: '7 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere'],
    when: 'Zur Unterstützung beim Abschwellen einige Tage nach einer Verstauchung oder Prellung. Nicht in den ersten Stunden (dann PECH-Regel), nicht bei Verdacht auf Thrombose, bei Entzündung, Fieber oder Herzschwäche.',
    video: 'Lymphtape Sprunggelenk Kinesio Anleitung',
    steps: [
      { t: 'Fächer zuschneiden', d: 'Einen Streifen von der Schienbein-Vorderseite bis über die Schwellung abmessen. Vom einen Ende her dreimal längs einschneiden, sodass vier schmale Streifen entstehen. Die ungeschnittene Basis bleibt etwa 5 cm lang.', tape: [] },
      { t: 'Basis kleben', d: 'Die Basis ohne Zug vorne am Unterschenkel oberhalb der Schwellung kleben, also in Richtung der Lymphknoten.',
        tape: [{ d: 'M156,96 L154,132', w: 22, k: 'kinesio' }] },
      { t: 'Fächer über die Schwellung', d: 'Die schmalen Streifen fast ohne Zug (höchstens 10–15 %) leicht auseinanderlaufend über die Schwellung um den Knöchel legen. Sie dürfen sich nicht überkreuzen.',
        tape: [{ d: 'M148,132 C136,160 120,186 108,212', w: 7, k: 'kinesio' }, { d: 'M152,132 C146,168 136,200 128,232', w: 7, k: 'kinesio' },
               { d: 'M156,132 C158,170 156,206 152,240', w: 7, k: 'kinesio' }, { d: 'M160,132 C170,166 176,196 178,224', w: 7, k: 'kinesio' }] },
      { t: 'Zweiter Fächer (optional)', d: 'Bei großer Schwellung einen zweiten Fächer von der anderen Seite kleben, sodass ein Gitter entsteht.', tape: [] },
      { t: 'Anreiben und Pause', d: 'Vorsichtig anreiben. Das Tape kann drei bis fünf Tage bleiben. Zwischen zwei Lymph-Tapes einen Tag Pause für die Haut einlegen.', tape: [] }
    ]
  },
  {
    id: 'knie-seiten', joint: 'Knie', title: 'Knie seitlich stabilisieren', sub: 'Innen- und Außenband (Kinesio)', body: 'knee', emoji: '🦵',
    kind: 'kinesio', level: 'Mittel', time: '7 Min.',
    material: ['Kinesio-Tape 5 cm (2 Streifen à ca. 20 cm)', 'Schere'],
    when: 'Zur Unterstützung nach einer leichten, ärztlich abgeklärten Seitenbandzerrung, zum Beispiel beim Wiedereinstieg ins Training. Bei Instabilität („das Knie knickt weg“), Blockaden oder starker Schwellung: ärztlich abklären.',
    video: 'Knie Innenband Kinesio tapen Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Knie leicht gebeugt (etwa 30°) halten, zum Beispiel auf der Bettkante sitzend mit dem Fuß auf einer Kiste.', tape: [] },
      { t: 'Innenband', d: 'Einen Streifen in der Mitte einreißen. Die Mitte mit starkem Zug (etwa 75 %) senkrecht über den Gelenkspalt an der Knie-Innenseite kleben, dann die Enden nach oben und unten ohne Zug anlegen.',
        tape: [{ d: 'M112,92 C108,140 110,180 116,222', w: 18, k: 'kinesio' }] },
      { t: 'Außenband', d: 'Genauso auf der Außenseite des Knies.',
        tape: [{ d: 'M188,92 C192,140 190,180 184,222', w: 18, k: 'kinesio' }] },
      { t: 'Kniescheibe (optional)', d: 'Zusätzlich kann der Y-Streifen um die Kniescheibe geklebt werden (siehe „Kniescheibe führen“).',
        tape: [{ d: 'M150,100 C126,112 122,178 146,202', w: 12, k: 'kinesio' }, { d: 'M150,100 C174,112 178,178 154,202', w: 12, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Gut anreiben und das Knie einige Male beugen und strecken.', tape: [] }
    ]
  },
  {
    id: 'wade', joint: 'Bein', title: 'Wade unterstützen', sub: 'nach Zerrung oder bei Krämpfen', body: 'legback', emoji: '🏃',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm (ca. 30 cm)', 'Schere'],
    when: 'Zur Unterstützung der Wadenmuskulatur nach einer leichten Zerrung oder bei Neigung zu Krämpfen. Bei plötzlichem, stechendem Schmerz mit Delle im Muskel (Faserriss), starker Schwellung oder Rötung der Wade ärztlich abklären.',
    video: 'Wade Kinesio tapen Zerrung Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Y-Streifen von der Ferse bis unter die Kniekehle abmessen, ab einem Drittel längs einschneiden. Bauchlage, Fuß über die Liegenkante, Fußspitze zum Schienbein ziehen.', tape: [] },
      { t: 'Basis an der Ferse', d: 'Die Basis ohne Zug über der Ferse auf die Achillessehne kleben.',
        tape: [{ d: 'M150,292 L150,250', w: 22, k: 'kinesio' }] },
      { t: 'Arme um die Wade', d: 'Die Arme mit leichtem Zug (etwa 15–25 %) links und rechts entlang der beiden Wadenmuskelbäuche nach oben führen. Die Enden ohne Zug unterhalb der Kniekehle, die Kniekehle selbst bleibt frei.',
        tape: [{ d: 'M150,250 C128,232 112,200 118,166', w: 15, k: 'kinesio' }, { d: 'M150,250 C172,232 188,200 182,166', w: 15, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Gut anreiben. Beim Aufstehen und Gehen sollte nichts ziehen.', tape: [] }
    ]
  },
  {
    id: 'oberschenkel', joint: 'Bein', title: 'Oberschenkel hinten unterstützen', sub: 'nach Zerrung der Beuger', body: 'legback', emoji: '🦿',
    kind: 'kinesio', level: 'Mittel', time: '7 Min.',
    material: ['Kinesio-Tape 5 cm (ca. 40 cm)', 'Schere', 'Eine zweite Person zum Kleben'],
    when: 'Zur Unterstützung der hinteren Oberschenkelmuskulatur nach einer leichten Zerrung. Bei plötzlichem Schmerz beim Sprint mit Bluterguss oder Delle (Faserriss) erst ärztlich abklären.',
    video: 'Oberschenkel hinten Kinesio tapen Zerrung',
    steps: [
      { t: 'Vorbereitung', d: 'Y-Streifen von oberhalb der Kniekehle bis unter die Gesäßfalte abmessen. Stehend mit gestrecktem Knie weit nach vorn beugen, so ist die Muskulatur gedehnt.', tape: [] },
      { t: 'Basis über der Kniekehle', d: 'Die Basis ohne Zug mittig etwa eine Handbreit über der Kniekehle kleben.',
        tape: [{ d: 'M150,132 L150,104', w: 22, k: 'kinesio' }] },
      { t: 'Arme nach oben', d: 'Die beiden Arme mit leichtem Zug entlang der inneren und äußeren Beugemuskeln nach oben bis kurz unter die Gesäßfalte kleben. Enden ohne Zug.',
        tape: [{ d: 'M150,104 C128,84 118,50 120,10', w: 15, k: 'kinesio' }, { d: 'M150,104 C172,84 182,50 180,10', w: 15, k: 'kinesio' }] },
      { t: 'Querstreifen (optional)', d: 'Über der schmerzhaften Stelle einen Streifen mit etwa 50 % Zug quer kleben, Enden ohne Zug.',
        tape: [{ d: 'M104,62 L196,62', w: 16, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Aufrichten und gut anreiben.', tape: [] }
    ]
  },
  {
    id: 'fusssohle', joint: 'Fuß', title: 'Fußsohle entlasten', sub: 'Fersensporn / Plantarfaszie', body: 'foot', emoji: '👣',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere'],
    when: 'Zur Unterstützung bei Schmerzen unter der Ferse und im Fußgewölbe, zum Beispiel bei gereizter Sehnenplatte (Plantarfaszie). Das Tape hält an der Sohle weniger lange und muss öfter erneuert werden.',
    video: 'Plantarfasziitis Kinesio tapen Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Einen Streifen von der Ferse bis zu den Zehengrundgelenken abmessen, vom vorderen Ende her vier- bis fünfmal einschneiden (Fächer für die Zehen). Zehen nach oben ziehen, so spannt sich die Fußsohle.', tape: [] },
      { t: 'Basis an der Ferse', d: 'Die Basis ohne Zug an der Rückseite der Ferse kleben und unter die Ferse führen.',
        tape: [{ d: 'M104,226 C98,246 108,254 132,254', w: 18, k: 'kinesio' }] },
      { t: 'Entlang der Fußsohle', d: 'Mit leichtem Zug (etwa 25 %) die Fußsohle entlang bis zum Ballen kleben. Die Fächerstreifen ohne Zug zu den Zehengrundgelenken führen.',
        tape: [{ d: 'M132,254 L244,254', w: 18, k: 'kinesio' }] },
      { t: 'Querstreifen am Gewölbe', d: 'Einen kurzen Streifen mit mittlerem Zug quer unter das Fußgewölbe kleben, Enden ohne Zug an den Fußseiten.',
        tape: [{ d: 'M182,212 L182,256', w: 16, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Gut anreiben und eine Weile warten, bevor du Socken anziehst.', tape: [] }
    ]
  },
  {
    id: 'springerknie', joint: 'Knie', title: 'Patellasehne entlasten', sub: '„Springerknie“ unterhalb der Kniescheibe', body: 'knee', emoji: '🏐',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm', 'Schere (Ecken abrunden)'],
    when: 'Bei Schmerzen an der Sehne unterhalb der Kniescheibe durch viele Sprünge, typisch im Volleyball und Basketball. Belastung trotzdem reduzieren und gezielt kräftigen; bei anhaltenden Beschwerden ärztlich oder physiotherapeutisch abklären.',
    video: 'Patellasehne Springerknie Kinesio Tape Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Haut reinigen und trocknen. Einen Y-Streifen von etwa 25 cm schneiden (Basis 5 cm, zwei Zügel). Im Sitzen das Knie etwa 90° beugen.', tape: [] },
      { t: 'Y-Streifen um die Kniescheibe', d: 'Die Basis ohne Zug unterhalb der Kniescheibe auf das Schienbein kleben. Die beiden Zügel ohne Zug links und rechts um die Kniescheibe herum nach oben führen.',
        tape: [{ d: 'M150,246 C150,220 124,196 121,152 C120,132 127,116 137,108', w: 16, k: 'kinesio' }, { d: 'M150,246 C150,220 176,196 179,152 C180,132 173,116 163,108', w: 16, k: 'kinesio' }] },
      { t: 'Querstreifen über die Sehne', d: 'Einen kurzen Streifen in der Mitte mit etwa 50 % Zug quer über die Patellasehne kleben, direkt unter der Kniescheibe. Die Enden ohne Zug auflegen. Das entlastet die Sehne wie eine Bandage.',
        tape: [{ d: 'M116,198 L184,198', w: 15, k: 'kinesio' }] },
      { t: 'Anreiben und Kontrolle', d: 'Kräftig anreiben. Das Knie muss sich frei beugen und strecken lassen, nichts darf einschnüren.', tape: [] }
    ]
  },
  {
    id: 'fingergelenk', joint: 'Finger', title: 'Fingergelenk stabilisieren', sub: 'H-Tape für Block, Pritschen und Klettern', body: 'hand', emoji: '☝️',
    kind: 'rigid', level: 'Mittel', time: '3 Min.',
    material: ['Starres Tape 1,25–2 cm (oder 3,8 cm längs geteilt)', 'Schere'],
    when: 'Zum Schutz eines überdehnten oder verstauchten Fingermittelgelenks, z. B. beim Blocken im Volleyball, im Handball oder beim Klettern. Bei Fehlstellung, starker Schwellung oder wenn sich der Finger nicht strecken lässt: ärztlich abklären.',
    video: 'Finger H-Tape Mittelgelenk tapen Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Finger leicht gebeugt halten (etwa 20–30°). Zwei kurze Ringstreifen und zwei längere Streifen für das X zurechtschneiden.', tape: [] },
      { t: 'Ring am Grundglied', d: 'Einen schmalen Streifen ohne Zug einmal um das Grundglied kleben, unterhalb des Mittelgelenks. Er darf nicht einschnüren.',
        tape: [{ d: 'M153,120 L178,120', w: 9, k: 'rigid' }] },
      { t: 'Ring am Mittelglied', d: 'Einen zweiten Ring oberhalb des Mittelgelenks am Mittelglied.',
        tape: [{ d: 'M154,80 L177,80', w: 9, k: 'rigid' }] },
      { t: 'X über dem Gelenk', d: 'Zwei Streifen kreuzweise an der Beugeseite von Ring zu Ring kleben. Das X verhindert, dass das Gelenk überstreckt wird, Beugen bleibt möglich.',
        tape: [{ d: 'M156,84 L175,116', w: 7, k: 'rigid' }, { d: 'M175,84 L156,116', w: 7, k: 'rigid' }] },
      { t: 'Kontrolle', d: 'Finger beugen: Das geht leicht, Strecken bis ganz gerade ist gebremst. Die Fingerkuppe bleibt rosig. Nach dem Training abnehmen.', tape: [] }
    ]
  },
  {
    id: 'hallux', joint: 'Fuß', title: 'Großzehe ausrichten', sub: 'Hallux valgus (Kinesio)', body: 'footin', emoji: '🦶',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 2,5 cm (oder 5 cm längs geteilt)', 'Schere'],
    when: 'Zur Entlastung bei Schmerzen am Großzehengrundgelenk durch Hallux valgus. Das Tape richtet die Fehlstellung nicht dauerhaft; dazu passende, weite Schuhe und Fußgymnastik. Bei Rötung, Schwellung oder starken Schmerzen ärztlich abklären.',
    video: 'Hallux valgus Kinesio Tape Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Haut reinigen und trocknen. Einen Streifen von der Großzehe bis zur Fußmitte abmessen, Ecken rund schneiden.', tape: [] },
      { t: 'Anker an der Großzehe', d: 'Das Ende ohne Zug an der Innenseite der Großzehe kleben, kurz vor dem Nagel.',
        tape: [{ d: 'M24,248 L52,248', w: 13, k: 'kinesio' }] },
      { t: 'Zehe sanft ausrichten', d: 'Die Großzehe mit der Hand leicht nach innen (weg von den anderen Zehen) ziehen und den Streifen mit leichtem Zug (etwa 25 %) entlang der Fußinnenseite Richtung Ferse kleben. Das letzte Stück ohne Zug.',
        tape: [{ d: 'M52,248 C90,247 130,246 172,244', w: 13, k: 'kinesio' }] },
      { t: 'Hufeisen ums Gelenk', d: 'Ein kurzer Streifen mit leichtem Zug quer über das Großzehengrundgelenk, die Enden ohne Zug auf Fußrücken und Fußsohle.',
        tape: [{ d: 'M76,224 C72,238 72,252 76,264', w: 13, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Kräftig anreiben, danach ist der Schuh nicht zu eng? Das Tape hält meist 3–5 Tage.', tape: [] }
    ]
  },
  {
    id: 'isg', joint: 'Rücken', title: 'Iliosakralgelenk entlasten', sub: 'ISG-Schmerz im unteren Rücken (Kinesio)', body: 'back', emoji: '🧍',
    kind: 'kinesio', level: 'Einfach', time: '5 Min.',
    material: ['Kinesio-Tape 5 cm (3 Streifen à 15–20 cm)', 'Schere', 'Hilfe einer zweiten Person'],
    when: 'Bei Schmerzen tief im unteren Rücken seitlich über dem Gesäß, z. B. nach Sprüngen oder Krafttraining. Bei Ausstrahlung ins Bein mit Taubheit oder Lähmung, Blasen- oder Darmstörungen sofort ärztlich abklären.',
    video: 'ISG Kinesio Tape Stern Anleitung',
    steps: [
      { t: 'Vorbereitung', d: 'Die schmerzhafte Stelle ertasten. Der Oberkörper ist leicht nach vorn gebeugt, damit die Haut gedehnt ist. Drei Streifen zuschneiden.', tape: [] },
      { t: 'Waagerechter Streifen', d: 'Den ersten Streifen in der Mitte einreißen, mit etwa 50 % Zug quer über die Schmerzstelle kleben, die Enden ohne Zug.',
        tape: [{ d: 'M148,262 L210,262', w: 16, k: 'kinesio' }] },
      { t: 'Zwei schräge Streifen', d: 'Die anderen beiden Streifen genauso schräg darüber kleben, sodass ein Stern entsteht. Die Mitte liegt immer auf dem Schmerzpunkt.',
        tape: [{ d: 'M158,238 L200,286', w: 16, k: 'kinesio' }, { d: 'M200,238 L158,286', w: 16, k: 'kinesio' }] },
      { t: 'Anreiben', d: 'Aufrichten und das Tape kräftig anreiben.', tape: [] }
    ]
  }
];

/* Allgemeine Regeln */
/* Fuß von innen: gespiegelter Außenansicht-Fuß mit eigener Beschriftung */
self.TAPE.bodies.footin = `<g transform="translate(300 0) scale(-1 1)">${self.TAPE.bodies.foot.replace(/<text[\s\S]*?<\/text><path[^>]*class="lbl-line"\/>/, '')}</g>` +
  `<text x="92" y="294" text-anchor="middle" class="lbl">Großzehengrundgelenk</text><path d="M80,282 L76,262" class="lbl-line"/>`;

/* Sportarten: häufig getapte Stellen mit Begründung */
self.TAPE.sports = [
  { id: 'volleyball', name: 'Volleyball', icon: '🏐', list: [['finger', 'Verstauchte Finger beim Blocken und Pritschen'], ['fingergelenk', 'Fingermittelgelenk beim Block schützen'], ['daumen', 'Daumen bei Block und Pritsche'], ['sprunggelenk', 'Umknicken bei der Landung auf dem Fuß anderer'], ['springerknie', 'Springerknie durch viele Sprünge'], ['schulter', 'Angriffs- und Aufschlagschulter'], ['knie', 'Schmerzen vorn am Knie']] },
  { id: 'beachvolleyball', name: 'Beachvolleyball', icon: '🏖️', list: [['sprung-kinesio', 'Sprunggelenk im weichen Sand unterstützen'], ['achilles', 'Achillessehne arbeitet im Sand stärker'], ['fusssohle', 'Fußsohle barfuß im Sand'], ['finger', 'Finger beim Blocken'], ['springerknie', 'Viele Sprünge aus dem Sand'], ['schulter', 'Aufschlag und Angriff'], ['lymph', 'Schwellung nach Umknicken']] },
  { id: 'fussball', name: 'Fußball', icon: '⚽', list: [['sprunggelenk', 'Häufigste Verletzung: Umknicken'], ['sprung-kinesio', 'Unterstützung nach Bänderverletzung'], ['knie-seiten', 'Seitenbänder bei Zweikämpfen'], ['oberschenkel', 'Zerrung der Oberschenkelrückseite'], ['wade', 'Wadenzerrung und Krämpfe'], ['achilles', 'Achillessehne']] },
  { id: 'handball', name: 'Handball', icon: '🤾', list: [['finger', 'Fangen und Abwehr'], ['fingergelenk', 'Fingergelenke'], ['daumen', 'Daumen beim Fangen'], ['schulter', 'Wurfschulter'], ['sprunggelenk', 'Landung nach dem Sprungwurf'], ['knie', 'Schmerzen vorn am Knie']] },
  { id: 'basketball', name: 'Basketball', icon: '🏀', list: [['finger', 'Ball auf die Fingerspitzen'], ['fingergelenk', 'Fingergelenke'], ['sprunggelenk', 'Umknicken bei Landungen'], ['springerknie', 'Springerknie'], ['knie', 'Kniescheibe']] },
  { id: 'tennis', name: 'Tennis & Badminton', icon: '🎾', list: [['ellenbogen', 'Tennisarm'], ['handgelenk', 'Handgelenk'], ['schulter', 'Aufschlag und Schmetterball'], ['wade', 'Wade bei schnellen Antritten']] },
  { id: 'laufen', name: 'Laufen', icon: '🏃', list: [['achilles', 'Achillessehnenreizung'], ['knie', 'Läuferknie vorn'], ['fusssohle', 'Fersensporn / Plantarfaszie'], ['wade', 'Wade'], ['oberschenkel', 'Oberschenkelrückseite'], ['hallux', 'Großzehengrundgelenk']] },
  { id: 'klettern', name: 'Klettern & Bouldern', icon: '🧗', list: [['fingergelenk', 'Fingergelenke und Ringbänder'], ['finger', 'Verstauchte Finger'], ['handgelenk', 'Handgelenk'], ['ellenbogen', 'Kletterellenbogen'], ['schulter', 'Schulter']] },
  { id: 'ski', name: 'Ski & Snowboard', icon: '🎿', list: [['daumen', 'Skidaumen beim Sturz mit Stock'], ['knie-seiten', 'Seitenbänder am Knie'], ['knie', 'Kniescheibe'], ['handgelenk', 'Handgelenk beim Snowboarden']] },
  { id: 'kraft', name: 'Krafttraining & Fitness', icon: '🏋️', list: [['handgelenk', 'Handgelenk bei Stütz und Hanteln'], ['schulter', 'Schulter'], ['ruecken', 'Unterer Rücken'], ['isg', 'Iliosakralgelenk']] },
  { id: 'rad', name: 'Radfahren', icon: '🚴', list: [['knie', 'Schmerzen vorn am Knie'], ['nacken', 'Nackenverspannung'], ['ruecken', 'Unterer Rücken']] }
];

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
