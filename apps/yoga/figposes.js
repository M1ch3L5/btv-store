/* =========================================================
   Yoga-Haltungen für die animierte Figur (figure.js)
   Je Haltung Ausgangsstellung A und Endstellung B; die Figur bewegt sich
   weich zwischen beiden. Seitenansicht, Boden bei y = 200.
   Haltungen, die eigentlich zur Seite geöffnet sind (z. B. Krieger II,
   Dreieck, Baum), sind vereinfacht in der Seitenansicht dargestellt.
   ========================================================= */
(() => {
  const P = (base, o = {}) => {
    const r = JSON.parse(JSON.stringify(base));
    for (const k of Object.keys(o)) r[k] = (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && r[k]) ? { ...r[k], ...o[k] } : o[k];
    return r;
  };
  const STAND = { hip: [150, 106], sh: [150, 50], f: 1, l1: { p: [156, 194], fa: 0 }, l2: { p: [146, 194], fa: 0 }, a1: { p: [156, 110] }, a2: { p: [146, 110] } };
  const PRAY = { a1: { p: [172, 84] }, a2: { p: [168, 86] } };
  const SUP = { hip: [160, 187], sh: [104, 187], f: 1, l1: { p: [214, 193], fa: 0 }, l2: { p: [208, 193], fa: 0 }, a1: { p: [161, 192], b: -1 }, a2: { p: [158, 192], b: -1 } };
  const SUPS = P(SUP, { l1: { p: [246, 191], fa: -90 }, l2: { p: [244, 192], fa: -90 } });
  const PRONE = { hip: [160, 188], sh: [104, 188], f: -1, l1: { p: [246, 192] }, l2: { p: [244, 193] }, a1: { p: [150, 194] }, a2: { p: [146, 194] } };
  const QUAD = { hip: [118, 148], sh: [174, 140], f: 1, l1: { p: [72, 194], fa: 180 }, l2: { p: [76, 194], fa: 180 }, a1: { p: [178, 196] }, a2: { p: [172, 196] } };
  const QUAD2 = { hip: [150, 148], sh: [206, 141], f: 1, l1: { p: [106, 194], fa: 180 }, l2: { p: [110, 194], fa: 180 }, a1: { p: [230, 196] }, a2: { p: [226, 196] } };
  const CHILD = { hip: [108, 174], sh: [162, 187], f: 1, h: 14, c: 5, l1: { p: [106, 194], fa: 180, b: -1 }, l2: { p: [110, 194], fa: 180, b: -1 }, a1: { p: [230, 196] }, a2: { p: [226, 196] } };
  const WIDE = { hip: [144, 108], sh: [144, 52], f: 1, l1: { p: [196, 194], fa: 0 }, l2: { p: [90, 194], fa: 0 }, a1: { p: [150, 112] }, a2: { p: [140, 112] } };
  const W2 = { hip: [140, 130], sh: [140, 74], f: 1, l1: { p: [196, 194], fa: 0 }, l2: { p: [84, 194], fa: 0 }, a1: { p: [198, 74] }, a2: { p: [82, 74] } };
  const KNEEL = { hip: [150, 148], sh: [152, 92], f: 1, l1: { p: [104, 194], fa: 180 }, l2: { p: [108, 194], fa: 180 }, a1: { p: [158, 140] }, a2: { p: [154, 142] } };
  const SIT = { hip: [140, 186], sh: [142, 130], f: 1, l1: { p: [228, 192], fa: -90 }, l2: { p: [226, 193], fa: -90 }, a1: { p: [150, 190], b: 1 }, a2: { p: [146, 190], b: 1 } };
  const TABLE_L = { hip: [166, 150], sh: [112, 146], f: -1, h: -6, l1: { p: [212, 194], fa: 0 }, l2: { p: [208, 194], fa: 0 }, a1: { p: [108, 196] }, a2: { p: [112, 196] } };

  self.YOGA_FIG = {
    'tadasana': { A: STAND, B: P(STAND, { a1: { p: [154, -8] }, a2: { p: [150, -6] } }) },
    'adho-mukha-svanasana': { A: TABLE_L, B: { hip: [160, 110], sh: [130, 158], f: -1, h: -20, l1: { p: [210, 194], fa: 180 }, l2: { p: [206, 194], fa: 180 }, a1: { p: [106, 196] }, a2: { p: [110, 196] } } },
    'vrksasana': { A: P(STAND, PRAY), B: P(STAND, { l1: { p: [150, 142], fa: -70 }, a1: { p: [154, -8] }, a2: { p: [150, -6] } }) },
    'balasana': { A: QUAD2, B: CHILD },
    'virabhadrasana-ii': { A: WIDE, B: W2 },
    'marjaryasana-bitilasana': { A: P(QUAD, { c: -6, h: -18 }), B: P(QUAD, { c: 10, h: 28 }) },
    'utkatasana': { A: STAND, B: P(STAND, { hip: [124, 140], sh: [150, 90], a1: { p: [178, 30] }, a2: { p: [174, 32] } }) },
    'bhujangasana': { A: P(PRONE, { a1: { p: [106, 196] }, a2: { p: [110, 196] } }), B: P(PRONE, { sh: [112, 158], h: 22, a1: { p: [106, 196] }, a2: { p: [110, 196] } }) },
    'trikonasana': { A: WIDE, B: { hip: [138, 108], sh: [190, 128], f: 1, h: -30, l1: { p: [200, 194], fa: 0 }, l2: { p: [84, 194], fa: 0 }, a1: { p: [196, 172] }, a2: { p: [190, 62] } } },
    'setu-bandha-sarvangasana': { A: SUP, B: P(SUP, { hip: [160, 160], sh: [104, 186] }) },
    'virabhadrasana-i': { A: STAND, B: { hip: [148, 132], sh: [150, 76], f: 1, l1: { p: [206, 194], fa: 0 }, l2: { p: [92, 192], fa: 30 }, a1: { p: [156, 6] }, a2: { p: [152, 8] } } },
    'phalakasana': { A: QUAD, B: { hip: [120, 150], sh: [176, 140], f: 1, l1: { p: [34, 186], fa: 80 }, l2: { p: [38, 187], fa: 80 }, a1: { p: [178, 196] }, a2: { p: [174, 196] } } },
    'uttanasana': { A: STAND, B: P(STAND, { hip: [146, 104], sh: [168, 150], c: 10, h: 30, a1: { p: [172, 192] }, a2: { p: [168, 194] } }) },
    'baddha-konasana': { A: { hip: [140, 186], sh: [142, 130], f: 1, l1: { p: [174, 194], fa: 10, b: -1 }, l2: { p: [172, 192], fa: 10, b: -1 }, a1: { p: [172, 190] }, a2: { p: [168, 190] } },
      B: { hip: [140, 186], sh: [170, 146], f: 1, c: 6, h: 10, l1: { p: [174, 194], fa: 10, b: -1 }, l2: { p: [172, 192], fa: 10, b: -1 }, a1: { p: [176, 192] }, a2: { p: [172, 192] } } },
    'utthita-parsvakonasana': { A: W2, B: { hip: [140, 130], sh: [192, 110], f: 1, h: -10, l1: { p: [196, 194], fa: 0 }, l2: { p: [84, 194], fa: 0 }, a1: { p: [200, 192] }, a2: { p: [242, 72] } } },
    'paschimottanasana': { A: { hip: [100, 186], sh: [104, 130], f: 1, l1: { p: [188, 192], fa: -90 }, l2: { p: [186, 193], fa: -90 }, a1: { p: [104, 76] }, a2: { p: [100, 78] } },
      B: { hip: [100, 186], sh: [148, 158], f: 1, c: 6, h: 10, l1: { p: [188, 192], fa: -90 }, l2: { p: [186, 193], fa: -90 }, a1: { p: [192, 182] }, a2: { p: [188, 184] } } },
    'navasana': { A: { hip: [140, 184], sh: [126, 130], f: 1, l1: { p: [196, 194], fa: 0 }, l2: { p: [192, 194], fa: 0 }, a1: { p: [180, 168] }, a2: { p: [176, 170] } },
      B: { hip: [140, 186], sh: [112, 136], f: 1, h: -6, l1: { p: [206, 128], fa: -50 }, l2: { p: [202, 130], fa: -50 }, a1: { p: [172, 142] }, a2: { p: [168, 144] } } },
    'malasana': { A: STAND, B: P(STAND, { hip: [136, 170], sh: [158, 118], c: 3, a1: { p: [176, 124], b: 1 }, a2: { p: [172, 126], b: 1 } }) },
    'ustrasana': { A: KNEEL, B: { hip: [160, 146], sh: [112, 118], f: 1, c: -12, h: 50, l1: { p: [104, 194], fa: 180 }, l2: { p: [108, 194], fa: 180 }, a1: { p: [106, 178] }, a2: { p: [110, 180] } } },
    'dhanurasana': { A: PRONE, B: { hip: [160, 186], sh: [110, 168], f: -1, h: 22, l1: { p: [150, 128] }, l2: { p: [154, 130] }, a1: { p: [150, 130] }, a2: { p: [154, 132] } } },
    'eka-pada-rajakapotasana': { A: QUAD, B: { hip: [140, 176], sh: [150, 120], f: 1, h: 4, l1: { p: [116, 192], fa: 200 }, l2: { p: [52, 194], fa: 180 }, a1: { p: [176, 196] }, a2: { p: [172, 196] } } },
    'virabhadrasana-iii': { A: STAND, B: { hip: [146, 108], sh: [200, 94], f: 1, l1: { p: [150, 194], fa: 0 }, l2: { p: [62, 96], fa: 90 }, a1: { p: [252, 90] }, a2: { p: [248, 92] } } },
    'ardha-chandrasana': { A: STAND, B: { hip: [146, 108], sh: [200, 100], f: 1, h: -20, l1: { p: [150, 194], fa: 0 }, l2: { p: [62, 100], fa: 90 }, a1: { p: [204, 194] }, a2: { p: [200, 42] } } },
    'bakasana': { A: P(STAND, { hip: [136, 170], sh: [162, 120], c: 3, a1: { p: [180, 196] }, a2: { p: [176, 196] } }),
      B: { hip: [140, 122], sh: [176, 146], f: 1, h: -14, c: 8, l1: { p: [132, 152], fa: 160 }, l2: { p: [136, 154], fa: 160 }, a1: { p: [184, 196] }, a2: { p: [180, 196] } } },
    'natarajasana': { A: STAND, B: { hip: [146, 108], sh: [176, 72], f: 1, h: -6, l1: { p: [118, 66], fa: 120 }, l2: { p: [146, 194], fa: 0 }, a1: { p: [228, 26] }, a2: { p: [120, 66] } } },
    'supta-matsyendrasana': { A: SUPS, B: P(SUPS, { l1: { p: [200, 176], fa: 10, b: -1 }, a1: { p: [180, 170], b: -1 }, h: -10 }) },
    'urdhva-mukha-svanasana': { A: P(PRONE, { a1: { p: [114, 196] }, a2: { p: [118, 196] } }), B: { hip: [168, 176], sh: [118, 140], f: -1, h: 30, c: -4, l1: { p: [250, 192] }, l2: { p: [248, 193] }, a1: { p: [114, 196] }, a2: { p: [118, 196] } } },
    'savasana': { A: SUPS, B: P(SUPS, { a1: { p: [168, 194], b: -1 }, a2: { p: [164, 194], b: -1 } }) }
  };
  void SIT;
})();
