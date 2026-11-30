/* =========================================================
   Roll dich fit – Übungen mit Faszienrolle, Mini-Rolle, Faszienball und Duoball
   Jede Übung: Körperteil (part), Hilfsmittel (tool), Ausgangslage (pos),
   Start- und Endpose A/B für die animierte Figur (figure.js).
   level: 1 = sanft, 2 = normal, 3 = intensiv
   mode:  'rollen' (langsam rollen), 'punkt' (Druckpunkt halten), 'bewegen' (Gelenk über dem Gerät bewegen)
   ========================================================= */
(() => {
  const F = 200;                                   // Boden
  const R = { roll: 9.5, mini: 5.5, ball: 7, duo: 7 };
  const TOP = (k) => F - 2 * R[k];                 // Oberkante eines Geräts, das auf dem Boden liegt
  const H = { thigh: 8, shin: 6.25, trunk: 11.5, pelvis: 11.5, fore: 4.25, foot: 4 };
  const rad = (d) => d * Math.PI / 180;
  const pol = (p, a, l) => [p[0] + Math.cos(rad(a)) * l, p[1] + Math.sin(rad(a)) * l];
  const add = (p, dx, dy) => [p[0] + dx, p[1] + dy];
  /* Hüfte so legen, dass der Punkt im Abstand d (Winkel a) auf dem Gerät bei x aufliegt */
  const onTool = (k, half, d, a, x) => { const y = TOP(k) - half; return [x - Math.cos(rad(a)) * d, y - Math.sin(rad(a)) * d]; };
  const T = (k, x, y, front) => ({ k, p: y === undefined ? [x] : [x, y], ...(front ? { front: true } : {}) });
  /* Pose verschieben; Hände/Füße in keep bleiben liegen */
  const mv = (P, dx, dy, keep = []) => {
    const r = JSON.parse(JSON.stringify(P));
    r.hip = add(r.hip, dx, dy); r.sh = add(r.sh, dx, dy);
    for (const k of ['l1', 'l2', 'a1', 'a2']) if (!keep.includes(k)) r[k].p = add(r[k].p, dx, dy);
    return r;
  };

  /* ---------- Posen-Bausteine ---------- */
  // Langsitz, Unterschenkel auf dem Gerät, Hände hinter dem Körper
  function calf(k, dA, dB, { cross = false, x = 190 } = {}) {
    const a = -8;
    const make = (d, hands) => {
      const hip = onTool(k, H.shin, d, a, x);
      const foot = pol(hip, a, 88);
      return { hip, sh: pol(hip, -140, 56), f: 1, h: -12, tool: T(k, x),
        l1: { p: foot, fa: -80 }, l2: { p: cross ? add(foot, -2, -13) : add(pol(hip, a + 2, 87), 0, 0), fa: -80 },
        a1: { p: hands[0] }, a2: { p: hands[1] } };
    };
    const hipA = onTool(k, H.shin, (dA + dB) / 2, a, x);
    const hands = [[hipA[0] - 46, 196], [hipA[0] - 42, 196]];
    return { A: make(dA, hands), B: make(dB, hands) };
  }
  // Langsitz, Oberschenkel-Rückseite auf dem Gerät, weit zurückgelehnt
  function hams(k, dA, dB, { cross = false, x = 176 } = {}) {
    const a = 10;
    const mid = onTool(k, H.thigh, (dA + dB) / 2, a, x);
    const hands = [[mid[0] - 50, 196], [mid[0] - 46, 196]];
    const make = (d) => {
      const hip = onTool(k, H.thigh, d, a, x);
      const foot = pol(hip, a, 88);
      return { hip, sh: pol(hip, -152, 56), f: 1, h: -14, tool: T(k, x),
        l1: { p: foot, fa: -80 }, l2: { p: cross ? add(foot, -2, -14) : pol(hip, a + 3, 87), fa: -80 },
        a1: { p: hands[0] }, a2: { p: hands[1] } };
    };
    return { A: make(dA), B: make(dB) };
  }
  // Stand, ein Fuß auf dem Gerät
  function footStand(k, press = false) {
    const x = 174, y = TOP(k) - 2.2;   // Sohle liegt auf dem Gerät
    const make = (ax, dy) => {
      const hip = [146 + (ax - 160) * 0.35, 110 + dy];
      return { hip, sh: add(hip, 3, -56), f: 1, h: 6, tool: T(k, x),
        l1: { p: [ax, y], fa: 0 }, l2: { p: [140, 194], fa: 0 },
        a1: { p: add(hip, 10, -2) }, a2: { p: add(hip, 6, -4) } };
    };
    return press ? { A: make(x - 8, 0), B: make(x - 8, 5) } : { A: make(x - 11, 0), B: make(x - 1, 1) };
  }
  // Vierfüßler, Schienbein auf dem Gerät
  function shin(k) {
    const y = TOP(k) - H.shin;
    const hip = [124, y - 43];
    const base = { hip, sh: [hip[0] + 55, 146], f: 1, h: 8, tool: T(k, hip[0] - 22),
      l1: { p: [hip[0] - 43, y], fa: 175 }, l2: { p: [hip[0] - 40, y + 2], fa: 175 },
      a1: { p: [hip[0] + 60, 196] }, a2: { p: [hip[0] + 56, 196] } };
    return { A: mv(base, 12, 0, ['a1', 'a2']), B: mv(base, -12, 0, ['a1', 'a2']) };
  }
  // Unterarmstütz in Bauchlage, Oberschenkel vorn auf dem Gerät
  function quad(k, dA, dB, { bent = false, x = 182 } = {}) {
    const a = 12;
    const make = (d) => {
      const hip = onTool(k, H.thigh, d, a, x);
      const sh = [hip[0] - 55.5, 167];
      return { hip, sh, f: -1, h: -8, tool: T(k, x),
        l1: { p: pol(hip, a, 88) }, l2: { p: bent ? [hip[0] + 66, 194] : pol(hip, a - 2, 87), ...(bent ? { b: -1 } : {}) },
        a1: { p: [sh[0] - 27, 196], b: 1 }, a2: { p: [sh[0] - 24, 196], b: 1 } };
    };
    return { A: make(dA), B: make(dB) };
  }
  // Unterarmstütz in Seitlage, Oberschenkel außen auf dem Gerät, oberes Bein vorn aufgestellt
  function side(k, dA, dB, { x = 184, gentle = false } = {}) {
    const a = 12;
    const make = (d) => {
      const hip = onTool(k, H.thigh, d, a, x);
      const sh = [hip[0] - 55.5, 167];
      return { hip, sh, f: -1, h: -4, tool: T(k, x),
        l1: { p: pol(hip, a, 88) }, l2: { p: [hip[0] + (gentle ? 30 : 40), 194], b: -1 },
        a1: { p: [sh[0] - 27, 196], b: 1 }, a2: { p: [sh[0] + 18, 196], b: -1 } };
    };
    return { A: make(dA), B: make(dB) };
  }
  // Unterarmstütz, Bein seitlich angewinkelt, Innenseite des Oberschenkels auf dem Gerät
  function inner(k) {
    const base = { hip: [164, 176], sh: [108.5, 167], f: -1, h: -8, tool: T(k, 140),
      l1: { p: [158, 190], b: -1, fa: 10 }, l2: { p: [250, 192] },
      a1: { p: [81, 196], b: 1 }, a2: { p: [84, 196], b: 1 } };
    return { A: mv(base, 8, 0), B: mv(base, -8, 0) };
  }
  // Sitz auf dem Gerät, ein Bein überschlagen
  function glute(k) {
    const x = 150, hip = [x + 4, TOP(k) - H.pelvis];
    const base = { hip, sh: pol(hip, -150, 56), f: 1, h: -10, tool: T(k, x),
      l1: { p: [hip[0] + 64, 194], fa: 0 }, l2: { p: [hip[0] + 44, 150], b: -1 },
      a1: { p: [hip[0] - 46, 196] }, a2: { p: [hip[0] - 42, 196] } };
    return { A: base, B: mv(base, -9, 0, ['a1', 'a2']) };
  }
  // Rücken an der Wand, Gerät zwischen Körper und Wand (Wand links)
  function wallBack(k, ballY, { arm = 'down', duoLow = false } = {}) {
    const make = (dy) => {
      const hip = [127, 110 + dy], sh = [123, 54 + dy];
      const a1 = arm === 'cross' ? { p: add(sh, 14, 18), b: 1 } : arm === 'neck' ? { p: add(sh, 8, 30) } : { p: add(hip, 22, 14) };
      return { hip, sh, f: 1, h: 4, prop: 'wall', tool: T(k, 105, ballY + dy * 0.5),
        l1: { p: [156, 194], fa: 0 }, l2: { p: [150, 194], fa: 0 }, a1, a2: { p: add(hip, 18, 12) } };
    };
    return { A: make(0), B: make(12) };
  }
  // Gesicht zur Wand, Ball zwischen Brust/Schulter und Wand (Wand rechts)
  function wallFront(k, ballY) {
    const make = (dy) => {
      const hip = [170, 110 + dy], sh = [186, 56 + dy];
      return { hip, sh, f: 1, h: -4, prop: 'wallR', tool: T(k, 207, ballY + dy * 0.5),
        l1: { p: [156, 194], fa: 0 }, l2: { p: [150, 194], fa: 0 },
        a1: { p: [208, 22 + dy] }, a2: { p: add(hip, 14, 10) } };
    };
    return { A: make(0), B: make(10) };
  }
  // Bauchlage im Unterarmstütz, Gerät unter der vorderen Hüfte
  function hipFlex(k) {
    const hip = [158, TOP(k) - H.pelvis];
    const base = { hip, sh: [hip[0] - 55.5, 167], f: -1, h: -8, tool: T(k, hip[0] + 3),
      l1: { p: [hip[0] + 86, 193] }, l2: { p: [hip[0] + 84, 194] },
      a1: { p: [hip[0] - 83, 196], b: 1 }, a2: { p: [hip[0] - 80, 196], b: 1 } };
    return { A: base, B: mv(base, -7, 0) };
  }
  // Rückenlage, Becken auf der Rolle, Knie zur Brust
  function pelvisRoll() {
    const hip = [150, TOP('roll') - H.pelvis];
    const sh = pol(hip, 198, 56);
    const A = { hip, sh, f: 1, h: 6, tool: T('roll', 150),
      l1: { p: [hip[0] + 52, 194], fa: 0 }, l2: { p: [hip[0] + 48, 194], fa: 0 },
      a1: { p: [hip[0] - 14, 196] }, a2: { p: [hip[0] - 18, 196] } };
    const B = { ...A, l1: { p: [hip[0] + 30, 128], fa: -20 }, l2: { p: [hip[0] + 26, 130], fa: -20 },
      a1: { p: [hip[0] + 4, 124] }, a2: { p: [hip[0], 126] } };
    return { A, B };
  }
  // Rückenlage, Füße aufgestellt, Gerät unter dem Rücken (d = Abstand von der Hüfte)
  function backOn(k, dA, dB, { hands = 'head', lifted = true, x = 128, feetX = 224 } = {}) {
    const make = (d) => {
      const yTrunk = TOP(k) - H.trunk;
      let hip, sh;
      if (lifted) { hip = [x + d, yTrunk]; sh = [hip[0] - 56, yTrunk]; }
      else { hip = [x + d, 188]; const s = Math.asin((yTrunk - 188) / d); sh = pol(hip, 180 - s * 180 / Math.PI, 56); }
      const head = hands === 'head';
      return { hip, sh, f: 1, h: head ? 16 : 6, tool: T(k, x),
        l1: { p: [feetX, 194], fa: 0 }, l2: { p: [feetX - 4, 194], fa: 0 },
        a1: head ? { p: add(sh, -18, -12), b: 1 } : { p: [hip[0] - 8, 196] },
        a2: head ? { p: add(sh, -16, -14), b: 1 } : { p: [hip[0] - 12, 196] } };
    };
    return { A: make(dA), B: make(dB) };
  }
  // Rückenlage, Füße aufgestellt, Becken leicht angehoben, Duoball unter dem unteren Rücken
  function lumbar() {
    const make = (dx) => {
      const hip = [158 + dx, 176], sh = [hip[0] - 55, 188];
      return { hip, sh, f: 1, h: 6, tool: T('duo', 142),
        l1: { p: [214, 194], fa: 0 }, l2: { p: [210, 194], fa: 0 },
        a1: { p: [hip[0] - 14, 196] }, a2: { p: [hip[0] - 18, 196] } };
    };
    return { A: make(0), B: make(10) };
  }
  // Rückenlage, Rolle unter der Brustwirbelsäule, über die Rolle strecken
  function extension() {
    const hip = [154, 188], x = 104;
    const yT = TOP('roll') - H.trunk;
    const s = Math.asin((yT - 188) / (hip[0] - x)) * 180 / Math.PI;
    const shA = pol(hip, 180 - s, 56), shB = pol(hip, 180 - s * 0.45, 56);
    const base = (sh, h, c) => ({ hip, sh, f: 1, h, c, tool: T('roll', x),
      l1: { p: [210, 194], fa: 0 }, l2: { p: [206, 194], fa: 0 },
      a1: { p: add(sh, -18, -12), b: 1 }, a2: { p: add(sh, -16, -14), b: 1 } });
    return { A: base(shA, 18, 0), B: base(shB, -4, -6) };
  }
  // Rückenlage, Ball unter dem Schulterblatt, Arm bewegt sich
  function scapula() {
    const hip = [158, 188], d = 44, x = hip[0] - d;
    const s = Math.asin((TOP('ball') - H.trunk - 188) / d) * 180 / Math.PI;
    const sh = pol(hip, 180 - s, 56);
    const base = { hip, sh, f: 1, h: 4, tool: T('ball', x),
      l1: { p: [212, 194], fa: 0 }, l2: { p: [208, 194], fa: 0 },
      a1: { p: add(sh, 4, -54) }, a2: { p: [hip[0] - 10, 196] } };
    return { A: base, B: { ...base, a1: { p: add(sh, -48, -26) } } };
  }
  // Bauchlage, Ball unter dem Brustmuskel, Arm gleitet zur Seite
  function chestFloor() {
    const hip = [162, 188], d = 46;
    const s = Math.asin((TOP('ball') - H.trunk - 188) / d) * 180 / Math.PI;
    const sh = pol(hip, 180 - s, 56);
    const base = { hip, sh, f: -1, h: -6, tool: T('ball', hip[0] - d),
      l1: { p: [250, 194] }, l2: { p: [248, 195] },
      a1: { p: add(sh, -30, 26), b: 1 }, a2: { p: [sh[0] - 26, 196], b: 1 } };
    return { A: base, B: { ...base, a1: { p: add(sh, -54, 22), b: 1 } } };
  }
  // Seitlage, Rolle unter der Achsel, unterer Arm über Kopf
  function lat() {
    const make = (dx) => {
      const hip = [170 + dx, 186];
      const sh = pol(hip, 201, 56);
      return { hip, sh, f: -1, h: 6, tool: T('roll', 124),
        l1: { p: [hip[0] + 86, 194] }, l2: { p: [hip[0] + 44, 194], b: -1 },
        a1: { p: [sh[0] - 54, 190] }, a2: { p: [sh[0] + 14, 196], b: -1 } };
    };
    return { A: make(6), B: make(-8) };
  }
  // Rückenlage, Gerät unter dem Hinterkopf / Nacken, Kopf nickt
  function neck(k) {
    const sh = [108, 188], hip = [164, 188];
    const base = (h) => ({ hip, sh, f: 1, h, tool: T(k, 96, undefined, true),
      l1: { p: [214, 194], fa: 0 }, l2: { p: [210, 194], fa: 0 },
      a1: { p: [150, 196] }, a2: { p: [146, 196] } });
    return { A: base(k === 'mini' ? 12 : 18), B: base(k === 'mini' ? 24 : 32) };
  }
  // Vierfüßler/Kniestand, Unterarm auf dem Gerät
  function forearm(k, { ball = false } = {}) {
    const y = TOP(k) - H.fore;
    const hip = [116, 148], sh = [168, 146];
    if (ball) {
      const make = (dx) => ({ hip, sh, f: 1, h: 10, tool: T('ball', sh[0] + 22 + dx * 0.5),
        l1: { p: [70, 194], fa: 180 }, l2: { p: [74, 194], fa: 180 },
        a1: { p: [sh[0] + 22 + dx, TOP('ball') - 5] }, a2: { p: [sh[0] + 14, 196] } });
      return { A: make(-5), B: make(5) };
    }
    const base = { hip, sh, f: 1, h: 10, tool: T(k, sh[0] + 22),
      l1: { p: [70, 194], fa: 180 }, l2: { p: [74, 194], fa: 180 },
      a1: { p: [sh[0] + 34, y], b: 1 }, a2: { p: [sh[0] + 26, y - 9], b: 1 } };
    return { A: mv(base, -6, 0, ['l1', 'l2']), B: mv(base, 10, 0, ['l1', 'l2']) };
  }

  /* ---------- Körperteile, Bereiche, Profile, Hilfsmittel ---------- */
  const parts = [
    { id: 'fuss', name: 'Fußsohle', region: 'Füße & Unterschenkel', icon: '🦶' },
    { id: 'wade', name: 'Waden & Achillessehne', region: 'Füße & Unterschenkel', icon: '🦵' },
    { id: 'schienbein', name: 'Schienbein', region: 'Füße & Unterschenkel', icon: '🦵' },
    { id: 'ovorn', name: 'Oberschenkel vorn', region: 'Oberschenkel & Hüfte', icon: '🦵' },
    { id: 'ohinten', name: 'Oberschenkel hinten', region: 'Oberschenkel & Hüfte', icon: '🦵' },
    { id: 'aussen', name: 'Oberschenkel außen', region: 'Oberschenkel & Hüfte', icon: '🦵' },
    { id: 'innen', name: 'Oberschenkel innen', region: 'Oberschenkel & Hüfte', icon: '🦵' },
    { id: 'gesaess', name: 'Gesäß', region: 'Oberschenkel & Hüfte', icon: '🍑' },
    { id: 'huefte', name: 'Hüftbeuger', region: 'Oberschenkel & Hüfte', icon: '🦴' },
    { id: 'ruecken-u', name: 'Unterer Rücken', region: 'Rumpf', icon: '🧍' },
    { id: 'ruecken-o', name: 'Oberer Rücken & BWS', region: 'Rumpf', icon: '🧍' },
    { id: 'brust', name: 'Brust', region: 'Rumpf', icon: '🫁' },
    { id: 'schulter', name: 'Schultern & Lat', region: 'Schultern, Nacken & Arme', icon: '💪' },
    { id: 'nacken', name: 'Nacken', region: 'Schultern, Nacken & Arme', icon: '🙆' },
    { id: 'unterarm', name: 'Unterarme & Hände', region: 'Schultern, Nacken & Arme', icon: '✋' }
  ];
  const regions = ['Füße & Unterschenkel', 'Oberschenkel & Hüfte', 'Rumpf', 'Schultern, Nacken & Arme'];
  const profiles = [
    { id: 'laeufer', name: 'Läufer', icon: '🏃', parts: ['fuss', 'wade', 'schienbein', 'ovorn', 'aussen', 'gesaess', 'huefte'] },
    { id: 'rad', name: 'Radfahrer', icon: '🚴', parts: ['ovorn', 'aussen', 'huefte', 'gesaess', 'ruecken-u', 'nacken'] },
    { id: 'buero', name: 'Büro & Sitzen', icon: '💻', parts: ['ruecken-o', 'nacken', 'brust', 'huefte', 'gesaess', 'unterarm'] },
    { id: 'kraft', name: 'Nach dem Krafttraining', icon: '🏋️', parts: ['ovorn', 'ohinten', 'gesaess', 'ruecken-o', 'brust', 'schulter'] },
    { id: 'ruecken', name: 'Rücken & Nacken', icon: '🧘', parts: ['ruecken-u', 'ruecken-o', 'nacken', 'gesaess', 'schulter'] },
    { id: 'beine', name: 'Schwere Beine', icon: '🪶', parts: ['fuss', 'wade', 'ohinten', 'ovorn', 'innen'] },
    { id: 'ballsport', name: 'Ball- & Hallensport', icon: '⚽', parts: ['fuss', 'wade', 'ovorn', 'ohinten', 'innen', 'gesaess'] },
    { id: 'ganz', name: 'Ganzkörper', icon: '✨', parts: parts.map((p) => p.id) },
    /* Sportarten */
    { id: 'volleyball', sport: true, name: 'Volleyball', icon: '🏐', parts: ['wade', 'ovorn', 'gesaess', 'ruecken-o', 'schulter', 'unterarm', 'fuss'] },
    { id: 'beachvolleyball', sport: true, name: 'Beachvolleyball', icon: '🏖️', parts: ['fuss', 'wade', 'ovorn', 'gesaess', 'huefte', 'schulter', 'ruecken-o'] },
    { id: 'fussball', sport: true, name: 'Fußball', icon: '⚽', parts: ['wade', 'ovorn', 'ohinten', 'innen', 'huefte', 'gesaess'] },
    { id: 'handball', sport: true, name: 'Handball', icon: '🤾', parts: ['wade', 'ovorn', 'gesaess', 'schulter', 'brust', 'ruecken-o'] },
    { id: 'basketball', sport: true, name: 'Basketball', icon: '🏀', parts: ['fuss', 'wade', 'ovorn', 'aussen', 'gesaess', 'ruecken-u'] },
    { id: 'tennis', sport: true, name: 'Tennis & Badminton', icon: '🎾', parts: ['wade', 'ovorn', 'schulter', 'unterarm', 'ruecken-o', 'brust'] },
    { id: 'schwimmen', sport: true, name: 'Schwimmen', icon: '🏊', parts: ['schulter', 'brust', 'ruecken-o', 'nacken', 'ruecken-u'] },
    { id: 'klettern', sport: true, name: 'Klettern & Bouldern', icon: '🧗', parts: ['unterarm', 'schulter', 'brust', 'ruecken-o', 'nacken', 'wade'] },
    { id: 'ski', sport: true, name: 'Ski & Snowboard', icon: '🎿', parts: ['ovorn', 'aussen', 'wade', 'gesaess', 'ruecken-u'] },
    { id: 'tanz', sport: true, name: 'Tanzen & Turnen', icon: '💃', parts: ['fuss', 'wade', 'ohinten', 'huefte', 'ruecken-o'] }
  ];
  const tools = [
    { id: 'roll', name: 'Große Rolle', short: 'Rolle' },
    { id: 'mini', name: 'Mini-Rolle', short: 'Mini' },
    { id: 'ball', name: 'Faszienball', short: 'Ball' },
    { id: 'duo', name: 'Duoball', short: 'Duoball' }
  ];

  /* ---------- Übungen ---------- */
  const X = [];
  const ex = (o, pose) => X.push({ sides: true, mode: 'rollen', level: 2, ...o, ...pose });

  /* Fußsohle */
  ex({ id: 'fuss-ball', name: 'Fußsohle mit dem Ball', part: 'fuss', tool: 'ball', pos: 'Stand', level: 1,
    steps: ['Stell dich aufrecht hin, halte dich bei Bedarf an einer Wand oder Stuhllehne fest.', 'Leg den Ball unter die Fußsohle eines Fußes.', 'Roll langsam von der Ferse bis zu den Zehenballen und zurück, auch in kleinen Kreisen.', 'Verlagere so viel Gewicht auf den Fuß, wie es sich gut anfühlt.'],
    tempo: 'Langsam, etwa 3 Sekunden pro Richtung', druck: 'Mittel, über das Standbein steuern',
    fehler: ['Zu schnell rollen', 'Mit vollem Gewicht auf empfindliche Stellen drücken'],
    leichter: 'Im Sitzen auf einem Stuhl rollen.', schwerer: 'Mehr Gewicht auf den Fuß bringen und an festen Stellen kurz verweilen.',
    focus: 'Lockert die Fußsohlenfaszie (Plantarfaszie) und weckt die Füße. Gut nach langem Stehen oder Laufen.' }, footStand('ball'));
  ex({ id: 'fuss-mini', name: 'Fußsohle mit der Mini-Rolle', part: 'fuss', tool: 'mini', pos: 'Stand', level: 1,
    steps: ['Stell dich aufrecht hin und leg die Mini-Rolle quer unter einen Fuß.', 'Roll mit gleichmäßigem Druck von der Ferse bis zu den Zehen.', 'Dreh den Fuß leicht nach innen und außen, um auch die Ränder zu erreichen.'],
    tempo: 'Langsam und gleichmäßig', druck: 'Leicht bis mittel',
    fehler: ['Fuß verkrampft, Zehen gekrallt', 'Nur die Fußmitte rollen'],
    leichter: 'Im Sitzen rollen.', schwerer: 'Im Stand mit mehr Gewicht, Ferse und Ballen etwas länger.',
    focus: 'Flächige Massage der ganzen Fußsohle, macht den Fuß beweglich.' }, footStand('mini'));
  ex({ id: 'fuss-punkt', name: 'Druckpunkte unter dem Fuß', part: 'fuss', tool: 'ball', pos: 'Stand', mode: 'punkt', level: 2,
    steps: ['Leg den Ball unter eine feste oder empfindliche Stelle der Fußsohle.', 'Gib langsam Gewicht darauf und halte den Druck.', 'Atme ruhig, nach 20–30 Sekunden zur nächsten Stelle wandern.'],
    tempo: 'Halten, je Stelle 20–30 Sekunden', druck: 'Deutlich, aber nie stechend',
    fehler: ['Luft anhalten', 'Auf Schmerz „durchbeißen“'],
    leichter: 'Im Sitzen, weniger Gewicht.', schwerer: 'Mit Fußkreisen über dem Punkt.',
    focus: 'Löst punktuelle Verspannungen in der Fußsohle.' }, footStand('ball', true));

  /* Waden */
  ex({ id: 'wade-rolle', name: 'Waden rollen', part: 'wade', tool: 'roll', pos: 'Sitz', level: 1,
    steps: ['Setz dich auf den Boden, die Rolle liegt quer unter beiden Waden.', 'Stütz dich mit den Händen hinter dem Körper ab und heb das Gesäß an.', 'Roll langsam vom Knöchel bis kurz unter die Kniekehle und zurück.', 'Dreh die Beine leicht nach innen und außen, um die Wadenseiten zu erreichen.'],
    tempo: 'Etwa 5 Sekunden pro Richtung', druck: 'Mit dem Gesäß steuern: höher = mehr Druck',
    fehler: ['Über die Kniekehle rollen', 'Schultern hochziehen'],
    leichter: 'Gesäß auf dem Boden lassen.', schwerer: 'Einbeinig rollen, das andere Bein darüberlegen.',
    focus: 'Entspannt die Wadenmuskulatur, gut nach Laufen, Springen und langem Stehen.', sides: false }, calf('roll', 56, 82));
  ex({ id: 'wade-einbein', name: 'Wade einbeinig', part: 'wade', tool: 'roll', pos: 'Sitz', level: 3,
    steps: ['Wie beim Wadenrollen, aber nur ein Bein liegt auf der Rolle.', 'Leg das andere Bein über das untere, das erhöht den Druck.', 'Roll langsam auf und ab, an festen Stellen kurz verweilen.'],
    tempo: 'Langsam, an festen Stellen 3 Atemzüge bleiben', druck: 'Hoch durch das zweite Bein',
    fehler: ['Becken kippt zur Seite', 'Zu schnelles Rollen'],
    leichter: 'Oberes Bein neben das untere stellen.', schwerer: 'Fuß des unteren Beins dabei langsam kreisen lassen.',
    focus: 'Gezielter, kräftiger Druck für eine Wade.' }, calf('roll', 56, 82, { cross: true }));
  ex({ id: 'wade-ball', name: 'Wade mit dem Ball', part: 'wade', tool: 'ball', pos: 'Sitz', level: 2,
    steps: ['Setz dich auf den Boden, der Ball liegt unter einer Wade.', 'Heb das Gesäß an, die Hände stützen hinten.', 'Roll in kurzen Bahnen und arbeite dich Stück für Stück vom Knöchel zur Kniekehle.'],
    tempo: 'Kurze, langsame Bahnen', druck: 'Mittel bis hoch, punktuell',
    fehler: ['In die Kniekehle rollen', 'Bein ganz locker lassen und wegkippen'],
    leichter: 'Gesäß bleibt am Boden.', schwerer: 'Anderes Bein darüberlegen.',
    focus: 'Erreicht einzelne verhärtete Stellen in der Wade.' }, calf('ball', 54, 80));
  ex({ id: 'achilles-mini', name: 'Achillessehne mit der Mini-Rolle', part: 'wade', tool: 'mini', pos: 'Sitz', level: 1,
    steps: ['Setz dich auf den Boden, die Mini-Rolle liegt knapp über der Ferse.', 'Roll sanft im unteren Wadenbereich auf und ab.', 'Zieh dabei die Fußspitze abwechselnd zu dir und streck sie wieder.'],
    tempo: 'Sehr langsam, kleine Bahnen', druck: 'Leicht, die Sehne ist empfindlich',
    fehler: ['Direkt auf die Ferse drücken', 'Zu viel Druck auf die Sehne'],
    leichter: 'Nur Fuß bewegen, nicht rollen.', schwerer: 'Gesäß leicht anheben.',
    focus: 'Lockert den Übergang von Wade zur Achillessehne.',
    caution: 'Bei gereizter oder schmerzender Achillessehne nicht direkt auf der Sehne rollen.' }, calf('mini', 76, 86));

  /* Schienbein */
  ex({ id: 'schienbein-rolle', name: 'Schienbeinmuskel rollen', part: 'schienbein', tool: 'roll', pos: 'Vierfüßler', level: 2,
    steps: ['Geh in den Vierfüßlerstand, die Rolle liegt unter einem Schienbein.', 'Dreh das Bein leicht nach innen, so liegt der Muskel neben dem Schienbeinknochen auf.', 'Roll mit den Armen langsam vom Knie bis zum Knöchel.'],
    tempo: 'Langsam, etwa 4 Sekunden pro Richtung', druck: 'Mit den Händen steuern',
    fehler: ['Direkt auf der Schienbeinkante rollen', 'Hohlkreuz'],
    leichter: 'Mehr Gewicht auf die Hände.', schwerer: 'Hände näher an die Knie setzen.',
    focus: 'Entspannt den vorderen Schienbeinmuskel, gut bei viel Laufen und Treppensteigen.' }, shin('roll'));
  ex({ id: 'schienbein-ball', name: 'Schienbein außen mit dem Ball', part: 'schienbein', tool: 'ball', pos: 'Vierfüßler', level: 3,
    steps: ['Vierfüßlerstand, der Ball liegt unter dem Muskel seitlich neben dem Schienbein.', 'Roll in kurzen Bahnen vom Knie zum Knöchel.', 'An festen Stellen kurz verweilen und den Fuß strecken und beugen.'],
    tempo: 'Kurz und langsam', druck: 'Punktuell',
    fehler: ['Auf den Knochen rollen'], leichter: 'Mit der großen Rolle beginnen.', schwerer: 'Fußbewegung über dem Druckpunkt.',
    focus: 'Erreicht feste Punkte im Schienbeinmuskel.' }, shin('ball'));

  /* Oberschenkel vorn */
  ex({ id: 'quad-rolle', name: 'Oberschenkel vorn rollen', part: 'ovorn', tool: 'roll', pos: 'Bauchlage', level: 2,
    steps: ['Geh in den Unterarmstütz, die Rolle liegt unter beiden Oberschenkeln.', 'Spann den Bauch an, der Körper bildet eine Linie.', 'Schieb dich mit den Unterarmen vor und zurück, von der Hüfte bis kurz über das Knie.'],
    tempo: 'Etwa 5 Sekunden pro Richtung', druck: 'Körpergewicht, mit den Unterarmen dosieren',
    fehler: ['Hohlkreuz', 'Über die Kniescheibe rollen'],
    leichter: 'Knie leicht beugen, mehr Gewicht auf die Arme.', schwerer: 'Einbeinig rollen.',
    focus: 'Lockert die vordere Oberschenkelmuskulatur, wichtig für Läufer, Radfahrer und nach Kniebeugen.', sides: false }, quad('roll', 10, 38));
  ex({ id: 'quad-einbein', name: 'Oberschenkel vorn einbeinig', part: 'ovorn', tool: 'roll', pos: 'Bauchlage', level: 3,
    steps: ['Unterarmstütz, nur ein Oberschenkel liegt auf der Rolle.', 'Das andere Bein seitlich anwinkeln.', 'Langsam rollen, an festen Stellen das Knie ein paarmal beugen und strecken.'],
    tempo: 'Langsam, mit Pausen an festen Stellen', druck: 'Hoch',
    fehler: ['Becken kippt ab', 'Schultern sinken ein'],
    leichter: 'Beidbeinig rollen.', schwerer: 'Unterschenkel über der Rolle anbeugen.',
    focus: 'Mehr Druck auf einen Oberschenkel.' }, quad('roll', 12, 38, { bent: true }));
  ex({ id: 'quad-ball', name: 'Oberschenkel vorn mit dem Ball', part: 'ovorn', tool: 'ball', pos: 'Bauchlage', level: 3,
    steps: ['Unterarmstütz, der Ball liegt unter einem Oberschenkel.', 'In kurzen Bahnen rollen, auch leicht seitlich.', 'Feste Punkte 20 Sekunden halten.'],
    tempo: 'Kurz und langsam', druck: 'Punktuell und kräftig',
    fehler: ['Zu nah ans Knie'], leichter: 'Mit der Rolle arbeiten.', schwerer: 'Knie über dem Punkt beugen.',
    focus: 'Punktuelle Arbeit an festen Stellen im Oberschenkel.' }, quad('ball', 12, 34, { bent: true }));

  /* Oberschenkel hinten */
  ex({ id: 'hams-rolle', name: 'Oberschenkel hinten rollen', part: 'ohinten', tool: 'roll', pos: 'Sitz', level: 1,
    steps: ['Setz dich auf den Boden, die Rolle liegt unter beiden Oberschenkeln.', 'Hände hinter dem Körper aufsetzen, Gesäß anheben.', 'Roll vom Gesäß bis kurz über die Kniekehle und zurück.'],
    tempo: 'Etwa 5 Sekunden pro Richtung', druck: 'Mittel',
    fehler: ['Schultern hochziehen', 'In die Kniekehle rollen'],
    leichter: 'Mit kleineren Bahnen beginnen.', schwerer: 'Einbeinig, das andere Bein darüber.',
    focus: 'Entspannt die Oberschenkelrückseite, gut nach Sprints und viel Sitzen.', sides: false }, hams('roll', 12, 40));
  ex({ id: 'hams-einbein', name: 'Oberschenkel hinten einbeinig', part: 'ohinten', tool: 'roll', pos: 'Sitz', level: 3,
    steps: ['Ein Oberschenkel liegt auf der Rolle, das andere Bein liegt darüber.', 'Gesäß anheben und langsam rollen.', 'Das Bein leicht nach innen und außen drehen.'],
    tempo: 'Langsam', druck: 'Hoch',
    fehler: ['Becken kippt'], leichter: 'Zweites Bein abstellen.', schwerer: 'An festen Stellen Knie beugen und strecken.',
    focus: 'Intensive Arbeit an einer Oberschenkelrückseite.' }, hams('roll', 14, 40, { cross: true }));
  ex({ id: 'hams-ball', name: 'Oberschenkel hinten mit dem Ball', part: 'ohinten', tool: 'ball', pos: 'Sitz', level: 2,
    steps: ['Setz dich auf den Boden, der Ball liegt unter einem Oberschenkel.', 'Arbeite dich in kurzen Bahnen vom Gesäß zum Knie.', 'Feste Punkte halten und dabei den Unterschenkel pendeln lassen.'],
    tempo: 'Kurze, ruhige Bahnen', druck: 'Mittel bis hoch',
    fehler: ['In die Kniekehle drücken'], leichter: 'Auf einem Stuhl sitzend.', schwerer: 'Gesäß anheben.',
    focus: 'Punktuelle Lockerung der Oberschenkelrückseite.' }, hams('ball', 12, 38));

  /* Oberschenkel außen */
  ex({ id: 'tractus-rolle', name: 'Oberschenkel außen rollen', part: 'aussen', tool: 'roll', pos: 'Seitlage', level: 2,
    steps: ['Seitlage im Unterarmstütz, die Rolle liegt unter dem äußeren Oberschenkel.', 'Stell das obere Bein vor dem unteren auf, es nimmt Gewicht ab.', 'Roll langsam von der Hüfte bis kurz über das Knie.'],
    tempo: 'Langsam, etwa 5 Sekunden pro Richtung', druck: 'Über das obere Bein dosieren',
    fehler: ['Schulter sinkt ein', 'Über den Hüftknochen rollen'],
    leichter: 'Mehr Gewicht auf das obere Bein.', schwerer: 'Beine übereinanderlegen.',
    focus: 'Lockert die Außenseite des Oberschenkels (Tractus iliotibialis), wichtig für Läufer und Radfahrer.' }, side('roll', 12, 40));
  ex({ id: 'tractus-sanft', name: 'Oberschenkel außen sanft', part: 'aussen', tool: 'roll', pos: 'Seitlage', level: 1,
    steps: ['Seitlage, die Rolle unter dem äußeren Oberschenkel.', 'Oberes Bein weit vorn aufstellen und viel Gewicht darauf nehmen.', 'Nur kurze Strecken rollen, ruhig atmen.'],
    tempo: 'Sehr langsam, kurze Bahnen', druck: 'Leicht',
    fehler: ['Zu viel Gewicht am Anfang'], leichter: 'Nur halten statt rollen.', schwerer: 'Mit „Oberschenkel außen rollen“ weitermachen.',
    focus: 'Sanfter Einstieg für die oft empfindliche Oberschenkelaußenseite.' }, side('roll', 16, 32, { gentle: true }));
  ex({ id: 'tractus-ball', name: 'Oberschenkel außen mit dem Ball', part: 'aussen', tool: 'ball', pos: 'Seitlage', level: 3,
    steps: ['Seitlage, der Ball liegt unter der Außenseite des Oberschenkels.', 'Oberes Bein vorn aufstellen.', 'Kleine Bahnen und Kreise, feste Punkte halten.'],
    tempo: 'Kurz und langsam', druck: 'Punktuell, kräftig',
    fehler: ['Auf den Hüftknochen drücken'], leichter: 'Mit der Rolle beginnen.', schwerer: 'Knie über dem Punkt beugen.',
    focus: 'Punktuelle Arbeit an der Außenseite und am seitlichen Hüftmuskel.' }, side('ball', 14, 36));

  /* Oberschenkel innen */
  ex({ id: 'adduktoren-rolle', name: 'Oberschenkel innen rollen', part: 'innen', tool: 'roll', pos: 'Bauchlage', level: 2,
    steps: ['Unterarmstütz in Bauchlage, ein Bein seitlich angewinkelt.', 'Die Rolle liegt längs zum Körper unter der Innenseite des Oberschenkels.', 'Roll seitlich vom Knie in Richtung Leiste und zurück.'],
    tempo: 'Langsam', druck: 'Mittel, über das Becken steuern',
    fehler: ['Bis in die Leiste rollen', 'Hohlkreuz'],
    leichter: 'Nur das untere Drittel nahe dem Knie.', schwerer: 'Länger an festen Stellen bleiben.',
    focus: 'Lockert die Adduktoren, gut für Ball- und Hallensport.' }, inner('roll'));
  ex({ id: 'adduktoren-ball', name: 'Oberschenkel innen mit dem Ball', part: 'innen', tool: 'ball', pos: 'Bauchlage', level: 3,
    steps: ['Wie beim Rollen der Innenseite, aber mit dem Ball.', 'Kurze Bahnen, an festen Stellen das Knie beugen und strecken.'],
    tempo: 'Kurz und langsam', druck: 'Punktuell',
    fehler: ['In die Leiste drücken'], leichter: 'Mit der Rolle.', schwerer: 'Länger halten.',
    focus: 'Punktuelle Arbeit an den inneren Oberschenkelmuskeln.' }, inner('ball'));

  /* Gesäß */
  ex({ id: 'gesaess-rolle', name: 'Gesäß rollen', part: 'gesaess', tool: 'roll', pos: 'Sitz', level: 1,
    steps: ['Setz dich auf die Rolle, die Hände stützen hinter dir.', 'Leg einen Knöchel auf das andere Knie und neige dich leicht zur Seite des überschlagenen Beins.', 'Roll in kleinen Bahnen über die Gesäßmuskulatur.'],
    tempo: 'Ruhig, kleine Bahnen', druck: 'Mittel, über die Neigung steuern',
    fehler: ['Auf dem Steißbein rollen'],
    leichter: 'Beide Füße bleiben am Boden.', schwerer: 'Mit dem Ball arbeiten.',
    focus: 'Lockert die Gesäßmuskulatur und den Piriformis, gut nach langem Sitzen.' }, glute('roll'));
  ex({ id: 'gesaess-ball', name: 'Gesäß mit dem Ball', part: 'gesaess', tool: 'ball', pos: 'Sitz', level: 3,
    steps: ['Setz dich auf den Ball, so dass er unter einer Gesäßhälfte liegt.', 'Überschlage das Bein dieser Seite.', 'Kleine Kreise, an festen Punkten 20–30 Sekunden halten.'],
    tempo: 'Langsam, Punkte halten', druck: 'Kräftig, punktuell',
    fehler: ['Auf Nervenschmerz weiterdrücken (Ausstrahlen ins Bein)'],
    leichter: 'Fuß bleibt am Boden.', schwerer: 'Knie des überschlagenen Beins sanft nach unten drücken.',
    focus: 'Erreicht tiefe Punkte in der Gesäßmuskulatur.',
    caution: 'Strahlt es ins Bein aus oder kribbelt es, den Ball verschieben oder aufhören.' }, glute('ball'));
  ex({ id: 'gesaess-wand', name: 'Gesäß an der Wand', part: 'gesaess', tool: 'ball', pos: 'Wand', level: 1,
    steps: ['Stell dich mit dem Rücken zur Wand, der Ball liegt zwischen Gesäß und Wand.', 'Füße etwas vor die Wand stellen.', 'Beug und streck die Knie langsam, so rollt der Ball über die Gesäßmuskeln.'],
    tempo: 'Langsam', druck: 'Über den Abstand zur Wand dosieren',
    fehler: ['Hohlkreuz'], leichter: 'Weniger gegen die Wand lehnen.', schwerer: 'Gewicht mehr auf das Bein der Ballseite.',
    focus: 'Gesäßmassage ohne auf den Boden zu müssen, auch im Büro möglich.' }, wallBack('ball', 118));

  /* Hüftbeuger */
  ex({ id: 'huefte-ball', name: 'Hüftbeuger mit dem Ball', part: 'huefte', tool: 'ball', pos: 'Bauchlage', mode: 'punkt', level: 3,
    steps: ['Bauchlage im Unterarmstütz, der Ball liegt knapp innen neben dem vorderen Hüftknochen.', 'Lass dich langsam auf den Ball sinken und atme ruhig.', 'Beug das Knie dieser Seite ein paarmal langsam.'],
    tempo: 'Halten, 20–30 Sekunden', druck: 'Vorsichtig steigern',
    fehler: ['Zu weit in den Bauch drücken', 'Luft anhalten'],
    leichter: 'Mit der großen Rolle.', schwerer: 'Unterschenkel dabei pendeln.',
    focus: 'Löst Spannung im Hüftbeuger, gut bei viel Sitzen und Radfahren.',
    caution: 'Nicht auf den Bauch oder in die Leiste drücken. In der Schwangerschaft auslassen.' }, hipFlex('ball'));
  ex({ id: 'huefte-rolle', name: 'Hüftbeuger rollen', part: 'huefte', tool: 'roll', pos: 'Bauchlage', level: 2,
    steps: ['Unterarmstütz, die Rolle liegt unter der vorderen Hüfte einer Seite.', 'Das andere Bein seitlich anwinkeln.', 'Kleine Bahnen zwischen Hüftknochen und oberem Oberschenkel.'],
    tempo: 'Langsam, kleine Bahnen', druck: 'Mittel',
    fehler: ['Bis auf den Bauch rollen'], leichter: 'Beide Beine auf der Rolle.', schwerer: 'Mit dem Ball.',
    focus: 'Flächige Lockerung der vorderen Hüfte.' }, hipFlex('roll'));

  /* Unterer Rücken */
  ex({ id: 'becken-rolle', name: 'Becken auf der Rolle', part: 'ruecken-u', tool: 'roll', pos: 'Rückenlage', mode: 'bewegen', level: 1, sides: false,
    steps: ['Leg dich auf den Rücken, die Rolle liegt quer unter dem Kreuzbein (Becken), nicht unter der Lendenwirbelsäule.', 'Zieh langsam beide Knie zur Brust und halte sie mit den Händen.', 'Stell die Füße wieder ab und wiederhole ruhig.'],
    tempo: 'Ruhig im Atemrhythmus', druck: 'Leicht',
    fehler: ['Rolle unter der Lendenwirbelsäule', 'Ruckartig ziehen'],
    leichter: 'Nur ein Knie zur Brust.', schwerer: 'Knie sanft von Seite zu Seite pendeln.',
    focus: 'Entlastet und entspannt den unteren Rücken.' }, pelvisRoll());
  ex({ id: 'lws-duo', name: 'Unterer Rücken mit dem Duoball', part: 'ruecken-u', tool: 'duo', pos: 'Rückenlage', level: 2, sides: false,
    steps: ['Rückenlage, Füße aufgestellt, der Duoball liegt quer unter dem unteren Rücken – die Wirbelsäule liegt in der Mulde zwischen den Kugeln.', 'Heb das Becken leicht an.', 'Schieb dich mit den Füßen in kleinen Bahnen auf und ab.'],
    tempo: 'Langsam, kleine Bahnen', druck: 'Leicht bis mittel',
    fehler: ['Wirbelsäule liegt auf einer Kugel', 'Hohlkreuz'],
    leichter: 'Becken bleibt am Boden, nur halten.', schwerer: 'Becken höher anheben.',
    focus: 'Lockert die Rückenstrecker neben der Lendenwirbelsäule.' }, lumbar());
  ex({ id: 'lws-wand', name: 'Unterer Rücken an der Wand', part: 'ruecken-u', tool: 'duo', pos: 'Wand', level: 1, sides: false,
    steps: ['Rücken zur Wand, der Duoball liegt auf Höhe des unteren Rückens, die Wirbelsäule in der Mulde.', 'Füße etwas vor die Wand stellen.', 'Knie leicht beugen und strecken, so wandert der Ball auf und ab.'],
    tempo: 'Langsam', druck: 'Über den Abstand zur Wand',
    fehler: ['Ball direkt auf der Wirbelsäule'], leichter: 'Weniger anlehnen.', schwerer: 'Tiefer in die Knie gehen.',
    focus: 'Sanfte Rückenmassage im Stehen.' }, wallBack('duo', 100));

  /* Oberer Rücken & BWS */
  ex({ id: 'bws-rolle', name: 'Oberen Rücken rollen', part: 'ruecken-o', tool: 'roll', pos: 'Rückenlage', level: 2, sides: false,
    steps: ['Leg dich mit dem oberen Rücken quer auf die Rolle, Füße aufgestellt, Hände stützen den Kopf.', 'Heb das Becken an.', 'Schieb dich mit den Beinen von der Mitte des Rückens bis zu den Schultern und zurück.'],
    tempo: 'Etwa 5 Sekunden pro Richtung', druck: 'Mittel',
    fehler: ['In den unteren Rücken rollen', 'Kopf nach hinten fallen lassen'],
    leichter: 'Becken tiefer.', schwerer: 'Arme vor der Brust kreuzen.',
    focus: 'Lockert den oberen Rücken und die Muskeln zwischen den Schulterblättern.' }, backOn('roll', 30, 46));
  ex({ id: 'bws-streck', name: 'Über die Rolle strecken', part: 'ruecken-o', tool: 'roll', pos: 'Rückenlage', mode: 'bewegen', level: 1, sides: false,
    steps: ['Die Rolle liegt quer unter der Brustwirbelsäule, das Becken bleibt am Boden.', 'Hände stützen den Kopf, Ellenbogen zeigen nach vorn.', 'Lass dich mit dem Ausatmen langsam über die Rolle nach hinten sinken und komm wieder hoch.', 'Nach ein paar Wiederholungen die Rolle eine Handbreit verschieben.'],
    tempo: 'Ruhig im Atemrhythmus', druck: 'Leicht',
    fehler: ['Kopf hängen lassen', 'Rolle unter der Lendenwirbelsäule'],
    leichter: 'Kleinere Bewegung.', schwerer: 'Arme über den Kopf strecken.',
    focus: 'Macht die Brustwirbelsäule beweglich, gut gegen Rundrücken am Schreibtisch.' }, extension());
  ex({ id: 'bws-duo', name: 'Brustwirbelsäule mit dem Duoball', part: 'ruecken-o', tool: 'duo', pos: 'Rückenlage', level: 2, sides: false,
    steps: ['Rückenlage, Füße aufgestellt, der Duoball liegt unter dem oberen Rücken, die Wirbelsäule in der Mulde.', 'Becken anheben, Hände am Kopf.', 'Kleine Bahnen zwischen den Schulterblättern.'],
    tempo: 'Langsam', druck: 'Mittel',
    fehler: ['Zu schnell'], leichter: 'Becken am Boden.', schwerer: 'Arme vor der Brust kreuzen.',
    focus: 'Lockert die Muskeln entlang der Brustwirbelsäule.' }, backOn('duo', 32, 46));
  ex({ id: 'schulterblatt-ball', name: 'Schulterblatt mit dem Ball', part: 'ruecken-o', tool: 'ball', pos: 'Rückenlage', mode: 'bewegen', level: 2,
    steps: ['Rückenlage, der Ball liegt zwischen Schulterblatt und Wirbelsäule.', 'Streck den Arm dieser Seite zur Decke.', 'Führ den Arm langsam über den Kopf nach hinten und wieder zurück.'],
    tempo: 'Langsam, 6–8 Wiederholungen', druck: 'Mittel bis hoch',
    fehler: ['Ball auf der Wirbelsäule'], leichter: 'Arm bleibt neben dem Körper.', schwerer: 'Becken anheben.',
    focus: 'Löst Verspannungen am Schulterblatt, typisch bei Büroarbeit.' }, scapula());
  ex({ id: 'schulterblatt-wand', name: 'Schulterblatt an der Wand', part: 'ruecken-o', tool: 'ball', pos: 'Wand', level: 1,
    steps: ['Rücken zur Wand, der Ball liegt zwischen Schulterblatt und Wirbelsäule.', 'Arm dieser Seite vor der Brust kreuzen.', 'Knie leicht beugen und strecken.'],
    tempo: 'Langsam', druck: 'Über das Anlehnen dosieren',
    fehler: ['Schultern hochziehen'], leichter: 'Weniger anlehnen.', schwerer: 'Kleine Kreise mit dem Oberkörper.',
    focus: 'Schulterblattmassage im Stehen, auch zwischendurch im Büro.' }, wallBack('ball', 72, { arm: 'cross' }));

  /* Brust */
  ex({ id: 'brust-wand', name: 'Brustmuskel an der Wand', part: 'brust', tool: 'ball', pos: 'Wand', level: 1,
    steps: ['Stell dich seitlich schräg vor eine Wand, der Ball liegt zwischen Brustmuskel (unter dem Schlüsselbein) und Wand.', 'Lehn dich in den Ball, der Arm liegt an der Wand.', 'Beweg den Oberkörper in kleinen Kreisen.'],
    tempo: 'Langsam, kleine Kreise', druck: 'Über das Anlehnen',
    fehler: ['Auf das Schlüsselbein drücken'], leichter: 'Weniger anlehnen.', schwerer: 'Arm dabei langsam an der Wand hochschieben.',
    focus: 'Öffnet die Brust und wirkt gegen eingesunkene Schultern.' }, wallFront('ball', 70));
  ex({ id: 'brust-boden', name: 'Brustmuskel am Boden', part: 'brust', tool: 'ball', pos: 'Bauchlage', mode: 'bewegen', level: 3,
    steps: ['Bauchlage, der Ball liegt unter dem Brustmuskel nahe der Schulter.', 'Der Arm dieser Seite liegt seitlich ausgestreckt.', 'Schieb den Arm langsam nach oben und unten, der Ball bleibt liegen.'],
    tempo: 'Langsam', druck: 'Hoch',
    fehler: ['Auf das Schlüsselbein oder die Achsel drücken'], leichter: 'An der Wand arbeiten.', schwerer: 'Länger an festen Punkten verweilen.',
    focus: 'Intensive Lockerung des Brustmuskels.' }, chestFloor());

  /* Schultern & Lat */
  ex({ id: 'lat-rolle', name: 'Seitlicher Rücken (Lat) rollen', part: 'schulter', tool: 'roll', pos: 'Seitlage', level: 2,
    steps: ['Seitlage, die Rolle liegt unter der Achsel, der untere Arm ist über den Kopf gestreckt.', 'Das obere Bein vorn aufstellen.', 'Roll von der Achsel bis zur Mitte des Brustkorbs und zurück.'],
    tempo: 'Langsam', druck: 'Mittel',
    fehler: ['Bis an die Hüfte rollen', 'Schulter verkrampfen'],
    leichter: 'Arm angewinkelt lassen.', schwerer: 'Körper etwas Richtung Rücken drehen.',
    focus: 'Lockert den großen Rückenmuskel, gut für Schwimmen, Klettern und Ballsport.' }, lat());
  ex({ id: 'schulter-wand', name: 'Schulter hinten an der Wand', part: 'schulter', tool: 'ball', pos: 'Wand', level: 1,
    steps: ['Rücken zur Wand, der Ball liegt hinter der Schulter.', 'Arm dieser Seite vor der Brust kreuzen.', 'Kleine Bewegungen auf und ab und zur Seite.'],
    tempo: 'Langsam', druck: 'Über das Anlehnen',
    fehler: ['Schulter hochziehen'], leichter: 'Weniger anlehnen.', schwerer: 'Arm kreisen lassen.',
    focus: 'Lockert die hintere Schulter und die Rotatorenmanschette.' }, wallBack('ball', 58, { arm: 'cross' }));
  ex({ id: 'schulter-vorn', name: 'Schulter vorn an der Wand', part: 'schulter', tool: 'ball', pos: 'Wand', level: 2,
    steps: ['Stell dich vor eine Wand, der Ball liegt vorn an der Schulter.', 'Lehn dich hinein und mach kleine Kreise.', 'Arm dabei locker hängen lassen.'],
    tempo: 'Langsam', druck: 'Mittel',
    fehler: ['Auf das Schlüsselbein drücken'], leichter: 'Weniger anlehnen.', schwerer: 'Arm langsam vor- und zurückschwingen.',
    focus: 'Lockert die vordere Schulter.' }, wallFront('ball', 60));

  /* Nacken */
  ex({ id: 'nacken-duo', name: 'Nacken mit dem Duoball', part: 'nacken', tool: 'duo', pos: 'Rückenlage', mode: 'bewegen', level: 1, sides: false,
    steps: ['Rückenlage, Füße aufgestellt, der Duoball liegt unter dem Übergang vom Hinterkopf zum Nacken.', 'Lass den Kopf schwer werden.', 'Nicke ganz langsam „Ja“, danach „Nein“ mit kleinen Bewegungen.'],
    tempo: 'Sehr langsam', druck: 'Nur das Kopfgewicht',
    fehler: ['Kopf aktiv in den Ball drücken'], leichter: 'Ball unter ein Handtuch legen.', schwerer: 'Länger halten.',
    focus: 'Entspannt die kurzen Nackenmuskeln, gut bei Spannungskopfschmerz durch Schreibtischarbeit.' }, neck('duo'));
  ex({ id: 'nacken-mini', name: 'Nacken mit der Mini-Rolle', part: 'nacken', tool: 'mini', pos: 'Rückenlage', mode: 'bewegen', level: 1, sides: false,
    steps: ['Rückenlage, die Mini-Rolle liegt quer unter dem Nacken.', 'Dreh den Kopf langsam nach rechts und links.', 'Dann die Rolle etwas verschieben und wiederholen.'],
    tempo: 'Sehr langsam', druck: 'Leicht',
    fehler: ['Schnelle Kopfbewegungen'], leichter: 'Kleinere Bewegungen.', schwerer: 'Kinn dabei leicht zur Brust ziehen.',
    focus: 'Sanfte Lockerung der Nackenmuskulatur.' }, neck('mini'));
  ex({ id: 'nacken-wand', name: 'Nacken und Schulter an der Wand', part: 'nacken', tool: 'ball', pos: 'Wand', level: 1,
    steps: ['Rücken zur Wand, der Ball liegt am oberen Schulterrand neben dem Nacken.', 'Leg die Hand der Gegenseite auf den Bauch.', 'Beug die Knie leicht und roll den Ball über den Schultermuskel.'],
    tempo: 'Langsam', druck: 'Über das Anlehnen',
    fehler: ['Auf die Halswirbelsäule drücken'], leichter: 'Weniger anlehnen.', schwerer: 'Kopf leicht zur Gegenseite neigen.',
    focus: 'Lockert den oberen Trapezmuskel, wo sich Stress gern festsetzt.' }, wallBack('ball', 48, { arm: 'neck' }));

  /* Unterarme & Hände */
  ex({ id: 'unterarm-innen', name: 'Unterarm-Innenseite mit der Mini-Rolle', part: 'unterarm', tool: 'mini', pos: 'Kniestand', level: 1,
    steps: ['Knie dich vor die Mini-Rolle, leg den Unterarm mit der Handfläche nach oben darauf.', 'Die andere Hand drückt sanft auf den Unterarm.', 'Roll vom Handgelenk bis kurz vor den Ellenbogen.'],
    tempo: 'Langsam', druck: 'Über die zweite Hand',
    fehler: ['Über das Handgelenk drücken'], leichter: 'Ohne zweite Hand.', schwerer: 'Finger beim Rollen öffnen und schließen.',
    focus: 'Lockert die Unterarmbeuger, gut bei viel Maus- und Handyarbeit oder Klettern.' }, forearm('mini'));
  ex({ id: 'unterarm-aussen', name: 'Unterarm-Außenseite mit der Mini-Rolle', part: 'unterarm', tool: 'mini', pos: 'Kniestand', level: 1,
    steps: ['Leg den Unterarm mit der Handfläche nach unten auf die Mini-Rolle.', 'Mit der anderen Hand leicht nachdrücken.', 'Langsam vom Handgelenk zum Ellenbogen rollen.'],
    tempo: 'Langsam', druck: 'Leicht bis mittel',
    fehler: ['Direkt auf den Ellenbogen drücken'], leichter: 'Ohne zweite Hand.', schwerer: 'Handgelenk dabei beugen und strecken.',
    focus: 'Lockert die Unterarmstrecker, hilfreich bei Tippen und Tennis.' }, forearm('mini'));
  ex({ id: 'hand-ball', name: 'Handfläche mit dem Ball', part: 'unterarm', tool: 'ball', pos: 'Kniestand', level: 1,
    steps: ['Leg den Ball auf den Boden oder Tisch und die Handfläche darauf.', 'Roll mit leichtem Druck in Kreisen über Handballen und Finger.', 'Zum Schluss jeden Finger einzeln über den Ball rollen.'],
    tempo: 'Ruhig, kreisend', druck: 'Leicht',
    fehler: ['Zu viel Druck auf das Handgelenk'], leichter: 'Im Sitzen am Tisch.', schwerer: 'Mehr Gewicht über den Arm.',
    focus: 'Lockert Hände und Finger, angenehm nach Schreiben, Tippen oder Werkzeugarbeit.' }, forearm('ball', { ball: true }));

  const contra = [
    'Akute Verletzungen, Prellungen, Zerrungen oder Muskelfaserrisse',
    'Entzündungen, Fieber, offene Wunden, Hautausschlag',
    'Thrombose oder Verdacht darauf, Krampfadern (dort nicht rollen)',
    'Blutverdünnende Medikamente oder Neigung zu blauen Flecken (nur nach ärztlicher Rücksprache)',
    'Osteoporose, frische Brüche, kürzliche Operationen',
    'Schwangerschaft: Bauch, Hüftbeuger und Rückenlage nur nach Rücksprache',
    'Nicht auf Knochen, Gelenke, Kniekehle, Leiste, Hals vorn oder direkt auf der Wirbelsäule rollen'
  ];

  self.ROLL = { exercises: X, parts, regions, profiles, tools, contra };
})();
