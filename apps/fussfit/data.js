/* =========================================================
   Inhalte von Fußfit
   – activities: Belastung der Füße in Punkten pro Minute (FP/min)
       Stehen = 1,0 (statische Dauerlast), Gehen 1,2–1,5, Laufen/Springen 3–4,5,
       Radfahren/Schwimmen fast keine Fußlast. impact = Stoßbelastung
   – shoes / surfaces: Faktoren für Schuhwerk und Untergrund
   – problems: Fußprobleme im Profil (senken die persönliche Grenze)
   – exercises: Fußübungen mit Posen für die animierte Figur (figure.js)
   ========================================================= */
self.FUSS = {};
self.FUSS.activities = [
  { id: 'stehen', name: 'Stehen', icon: '🧍', rate: 1.0, group: 'Alltag & Arbeit', kmh: 0 },
  { id: 'stehen-gehen', name: 'Stehen & Gehen im Wechsel', icon: '🛒', rate: 1.15, group: 'Alltag & Arbeit', kmh: 1.5 },
  { id: 'gehen', name: 'Gehen (gemütlich)', icon: '🚶', rate: 1.2, group: 'Alltag & Arbeit', kmh: 4.5, km: true },
  { id: 'gehen-zuegig', name: 'Gehen (zügig)', icon: '🚶‍♀️', rate: 1.5, group: 'Alltag & Arbeit', kmh: 6, km: true },
  { id: 'treppen', name: 'Treppensteigen', icon: '🪜', rate: 2.2, group: 'Alltag & Arbeit', kmh: 0 },
  { id: 'tragen', name: 'Gehen mit schwerer Last', icon: '📦', rate: 2.0, group: 'Alltag & Arbeit', kmh: 4 },
  { id: 'wandern', name: 'Wandern', icon: '🥾', rate: 2.0, group: 'Sport', kmh: 4.5, km: true },
  { id: 'nordic', name: 'Nordic Walking', icon: '🥢', rate: 1.6, group: 'Sport', kmh: 6, km: true },
  { id: 'joggen', name: 'Joggen (locker)', icon: '🏃', rate: 3.0, group: 'Sport', impact: true, kmh: 9, km: true },
  { id: 'laufen', name: 'Laufen (zügig)', icon: '🏃‍♂️', rate: 4.0, group: 'Sport', impact: true, kmh: 12, km: true },
  { id: 'ballsport', name: 'Ballsport (Fußball, Handball …)', icon: '⚽', rate: 3.5, group: 'Sport', impact: true, kmh: 0 },
  { id: 'rueckschlag', name: 'Tennis, Badminton, Squash', icon: '🎾', rate: 3.2, group: 'Sport', impact: true, kmh: 0 },
  { id: 'springen', name: 'Springen / Seilspringen', icon: '🤸', rate: 4.5, group: 'Sport', impact: true, kmh: 0 },
  { id: 'tanzen', name: 'Tanzen', icon: '💃', rate: 2.4, group: 'Sport', impact: true, kmh: 0 },
  { id: 'training', name: 'Training (allgemein)', icon: '🏅', rate: 2.5, group: 'Sport', impact: true, kmh: 0 },
  { id: 'kraft-beine', name: 'Krafttraining Beine', icon: '🏋️', rate: 1.2, group: 'Sport', kmh: 0 },
  { id: 'yoga', name: 'Yoga / Gymnastik', icon: '🧘', rate: 0.5, group: 'Fußschonend', kmh: 0 },
  { id: 'rad', name: 'Radfahren', icon: '🚲', rate: 0.4, group: 'Fußschonend', kmh: 0 },
  { id: 'schwimmen', name: 'Schwimmen', icon: '🏊', rate: 0.2, group: 'Fußschonend', kmh: 0 }
];
self.FUSS.shoes = [
  { id: 'sport', name: 'Lauf-/Sportschuh', f: 0.9 },
  { id: 'alltag', name: 'Bequemer Alltagsschuh', f: 1.0 },
  { id: 'arbeit', name: 'Arbeits-/Sicherheitsschuh', f: 1.15 },
  { id: 'flach', name: 'Ballerina / Flip-Flops', f: 1.2 },
  { id: 'absatz', name: 'Absatzschuh', f: 1.35 },
  { id: 'barfuss', name: 'Barfuß', f: 1.1 }
];
self.FUSS.surfaces = [
  { id: 'weich', name: 'Waldboden / Rasen', f: 0.85 },
  { id: 'halle', name: 'Hallenboden / Tartan', f: 0.95 },
  { id: 'gemischt', name: 'Gemischt / normal', f: 1.0 },
  { id: 'asphalt', name: 'Asphalt', f: 1.05 },
  { id: 'hart', name: 'Beton / Fliesen', f: 1.15 },
  { id: 'sand', name: 'Sand', f: 1.1 }
];
self.FUSS.problems = [
  { id: 'fersensporn', name: 'Fersensporn / Plantarfasziitis', f: 0.85, tip: 'Morgens vor dem Aufstehen Fußsohle und Wade dehnen, nicht barfuß auf hartem Boden laufen.' },
  { id: 'achilles', name: 'Achillessehnen-Beschwerden', f: 0.85, tip: 'Sprünge und Bergaufläufe reduzieren, Wade regelmäßig dehnen.' },
  { id: 'plattfuss', name: 'Senk-/Plattfuß', f: 0.9, tip: 'Fußmuskulatur mit Zehenkrallen und Zehenstand kräftigen; gut stützende Schuhe tragen.' },
  { id: 'hallux', name: 'Hallux valgus', f: 0.9, tip: 'Weite Schuhe mit genug Platz im Vorfuß, Absätze meiden.' },
  { id: 'arthrose', name: 'Arthrose (Sprunggelenk/Fuß)', f: 0.85, tip: 'Gelenkschonend bewegen (Rad, Schwimmen), lange Stehphasen unterbrechen.' },
  { id: 'diabetes', name: 'Diabetes', f: 0.85, tip: 'Füße täglich auf Druckstellen, Blasen und Wunden kontrollieren. Bei Wunden zeitnah ärztlich abklären lassen.' },
  { id: 'venen', name: 'Venenschwäche / geschwollene Füße', f: 0.9, tip: 'Füße oft hochlegen, Waden bewegen, ggf. Kompressionsstrümpfe nach ärztlicher Empfehlung.' }
];
self.FUSS.tips = {
  hochlegen: 'Leg die Füße 15–20 Minuten hoch, höher als die Hüfte.',
  sitzen: 'Setz dich für 5–10 Minuten hin und lass die Füße kreisen.',
  wechseln: 'Wechsle die Schuhe oder zieh sie für ein paar Minuten aus.',
  kuehlen: 'Bei Schwellung: Füße 10–15 Minuten kühlen (nicht direkt mit Eis).',
  uebungen: 'Mach das 4-Minuten-Fußprogramm unter „Pause“.',
  schonend: 'Für Bewegung lieber fußschonend: Radfahren, Schwimmen, Yoga.',
  ruhetag: 'Plane einen Ruhetag ein – Füße und Sehnen erholen sich langsamer als Muskeln.'
};

/* ---------------- Fußübungen (Posen für figure.js, Boden bei y = 200) ---------------- */
(() => {
  const P = (base, o = {}) => {
    const r = JSON.parse(JSON.stringify(base));
    for (const k of Object.keys(o)) r[k] = (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && r[k]) ? { ...r[k], ...o[k] } : o[k];
    return r;
  };
  const STAND = { hip: [150, 106], sh: [150, 50], f: 1, l1: { p: [156, 194], fa: 0 }, l2: { p: [146, 194], fa: 0 }, a1: { p: [156, 110] }, a2: { p: [146, 110] } };
  const SIT = { hip: [214, 146], sh: [214, 90], f: -1, prop: 'chair', l1: { p: [172, 194], fa: 180 }, l2: { p: [178, 194], fa: 180 }, a1: { p: [180, 140] }, a2: { p: [186, 142] } };
  const SUP = { hip: [160, 187], sh: [104, 187], f: 1, l1: { p: [214, 193], fa: 0 }, l2: { p: [208, 193], fa: 0 }, a1: { p: [161, 192], b: -1 }, a2: { p: [158, 192], b: -1 } };
  self.FUSS.exercises = [
    { id: 'fusskreisen', name: 'Füße kreisen', secs: 30, sides: true, pos: 'Sitz',
      steps: ['Setz dich aufrecht hin und heb ein Bein leicht an.', 'Kreise den Fuß langsam und groß, erst in die eine, dann in die andere Richtung.', 'Die Bewegung kommt nur aus dem Sprunggelenk.'],
      focus: 'Lockert das Sprunggelenk und regt die Durchblutung an.',
      A: P(SIT, { l1: { p: [148, 168], fa: 212 } }), B: P(SIT, { l1: { p: [148, 168], fa: 150 } }) },
    { id: 'wippen', name: 'Fersen und Zehen wippen', secs: 30, pos: 'Sitz',
      steps: ['Beide Füße stehen flach am Boden.', 'Heb abwechselnd die Zehen (Fersen bleiben unten) und die Fersen (Zehen bleiben unten).', 'Ruhig und gleichmäßig, wie eine Pumpe.'],
      focus: 'Aktiviert die Wadenmuskelpumpe, gut gegen müde und geschwollene Füße.',
      A: P(SIT, { l1: { p: [172, 194], fa: 208 }, l2: { p: [178, 194], fa: 208 } }), B: P(SIT, { l1: { p: [172, 186], fa: 148 }, l2: { p: [178, 186], fa: 148 } }) },
    { id: 'zehenkrallen', name: 'Zehen krallen und spreizen', secs: 30, pos: 'Sitz',
      steps: ['Füße flach auf den Boden stellen, am besten barfuß.', 'Kralle die Zehen kräftig ein, als wolltest du ein Tuch greifen.', 'Dann die Zehen so weit wie möglich auseinanderspreizen.', 'Profi-Variante: ein Handtuch mit den Zehen zu dir heranziehen.'],
      focus: 'Kräftigt die kleinen Fußmuskeln und stützt das Fußgewölbe.',
      A: P(SIT, { l1: { p: [172, 194], fa: 180 } }), B: P(SIT, { l1: { p: [172, 192], fa: 168 } }) },
    { id: 'igelball', name: 'Fußsohle massieren (Igelball)', secs: 40, sides: true, pos: 'Sitz',
      steps: ['Leg einen Igelball, Tennisball oder eine Flasche unter die Fußsohle.', 'Roll mit leichtem Druck von der Ferse bis zu den Zehen und zurück.', 'Bei empfindlichen Stellen etwas weniger Druck.'],
      focus: 'Lockert die Fußsohle, wohltuend bei Fersenschmerz.',
      A: P(SIT, { tool: { k: 'igel', p: [166] }, l1: { p: [178, 183], fa: 180 } }), B: P(SIT, { tool: { k: 'igel', p: [166] }, l1: { p: [163, 183], fa: 180 } }) },
    { id: 'zehenstand', name: 'Zehenstand', secs: 30, pos: 'Stand',
      steps: ['Hüftbreit stehen, eine Hand an Wand oder Stuhllehne.', 'Langsam auf die Zehenspitzen drücken, kurz halten.', 'Kontrolliert absenken, etwa 15-mal.'],
      focus: 'Kräftigt Waden und Fußmuskulatur, stabilisiert das Sprunggelenk.',
      A: STAND, B: P(STAND, { hip: [150, 96], sh: [150, 40], l1: { p: [154, 186], fa: 62 }, l2: { p: [146, 186], fa: 62 }, a1: { p: [156, 100] }, a2: { p: [146, 100] } }) },
    { id: 'fersenstand', name: 'Auf den Fersen stehen', secs: 25, pos: 'Stand',
      steps: ['Aufrecht stehen, eventuell mit einer Hand an der Wand.', 'Zieh die Zehen und Vorfüße hoch, sodass du nur auf den Fersen stehst.', 'Kurz halten und wieder absenken.'],
      focus: 'Kräftigt die Schienbeinmuskulatur, gleicht viel Stehen aus.',
      A: STAND, B: P(STAND, { l1: { p: [156, 194], fa: -32 }, l2: { p: [146, 194], fa: -32 }, a1: { p: [168, 106], b: 1 }, a2: { p: [162, 108], b: 1 } }) },
    { id: 'wade', name: 'Wade dehnen an der Wand', secs: 30, sides: true, pos: 'Stand',
      steps: ['Stell dich vor eine Wand und stütz dich mit den Händen ab.', 'Ein Bein nach hinten, die Ferse bleibt am Boden.', 'Vorderes Knie beugen, bis die hintere Wade dehnt.'],
      focus: 'Entlastet Ferse und Achillessehne, hilft bei Fersenschmerz.',
      A: { hip: [140, 108], sh: [176, 64], f: 1, prop: 'wallR', l1: { p: [178, 194], fa: 0 }, l2: { p: [92, 194], fa: 0 }, a1: { p: [212, 62] }, a2: { p: [212, 68] } },
      B: { hip: [150, 112], sh: [186, 68], f: 1, prop: 'wallR', l1: { p: [178, 194], fa: 0 }, l2: { p: [92, 194], fa: 0 }, a1: { p: [212, 62] }, a2: { p: [212, 68] } } },
    { id: 'hochlegen', name: 'Füße hochlegen', secs: 60, pos: 'Rückenlage',
      steps: ['Leg dich hin und die Unterschenkel auf einen Stuhl oder ein Kissen.', 'Die Füße liegen höher als die Hüfte.', 'Atme ruhig und bewege zwischendurch die Zehen.'],
      focus: 'Lässt Schwellungen abklingen und entlastet die Füße vollständig.',
      A: P(SUP, { prop: 'legrest', l1: { p: [232, 150], fa: -90, b: -1 }, l2: { p: [228, 151], fa: -90, b: -1 } }),
      B: P(SUP, { prop: 'legrest', l1: { p: [232, 150], fa: -60, b: -1 }, l2: { p: [228, 151], fa: -60, b: -1 } }) }
  ];
})();
