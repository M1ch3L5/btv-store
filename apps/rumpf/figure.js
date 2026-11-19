/* =========================================================
   Figuren-Zeichner: Mensch in Seitenansicht als SVG.
   Eine Pose besteht aus Hüfte, Schulter (oder Rumpfwinkel) und
   Hand-/Fußpositionen; Knie und Ellenbogen werden berechnet (inverse Kinematik).
   Zwei Posen (A und B) werden weich ineinander überblendet.

   Pose-Felder:
     hip: [x,y]            Hüftgelenk
     sh:  [x,y]            Schulterpunkt (Rumpf hat immer gleiche Länge)
     c:   Zahl             Rundung des Rückens (+ = Katzenbuckel, − = Hohlkreuz)
     h:   Grad             Kopfneigung relativ zum Rumpf
     f:   1 | -1           Blickrichtung: Vorderseite des Körpers liegt bei Rumpfwinkel + 90°·f
     l1, l2: { p:[x,y], b:±1, fa }   Fuß (Knöchel) nah/fern, Kniebeugerichtung, Fußwinkel absolut
     a1, a2: { p:[x,y], b:±1 }       Hand nah/fern, Ellenbogenrichtung
     prop:  'chair' | 'wall' | 'box' | 'band' | 'ball'   Hilfsmittel
   Boden liegt bei y = 200 (viewBox 0 −16 300 228, damit erhobene Arme Platz haben).
   ========================================================= */
self.FIG = (() => {
  const L = { trunk: 56, neck: 9, head: 12, thigh: 45, shin: 43, foot: 13, upper: 29, fore: 28 };
  const FLOOR = 200;
  const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
  const pt = (p, a, l) => [p[0] + Math.cos(rad(a)) * l, p[1] + Math.sin(rad(a)) * l];
  const ang = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));

  /* Zwei-Glieder-IK: Wurzel r, Ziel p, Längen l1/l2, Beugerichtung b → Gelenkpunkt */
  function ik(r, p, l1, l2, b) {
    let dx = p[0] - r[0], dy = p[1] - r[1];
    let d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.01;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    const base = Math.atan2(dy, dx);
    const cos = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const a = base + b * Math.acos(cos);
    const j = [r[0] + Math.cos(a) * l1, r[1] + Math.sin(a) * l1];
    const end = [r[0] + dx, r[1] + dy];
    return [j, end];
  }

  function joints(P) {
    const hip = P.hip;
    const t = P.sh ? ang(hip, P.sh) : P.t;
    const sh = pt(hip, t, L.trunk);
    const f = P.f || 1;
    const front = t + 90 * f;
    const head = pt(sh, t + (P.h || 0), L.neck + L.head);
    const leg = (l) => {
      const [knee, ankle] = ik(hip, l.p, L.thigh, L.shin, l.b ?? -f);
      const fa = l.fa ?? (ang(knee, ankle) - 90 * f);
      return { knee, ankle, toe: pt(ankle, fa, L.foot) };
    };
    const arm = (a) => {
      const [elbow, hand] = ik(sh, a.p, L.upper, L.fore, a.b ?? f);
      return { elbow, hand };
    };
    return { hip, sh, t, c: P.c || 0, front, head, f, l1: leg(P.l1), l2: leg(P.l2), a1: arm(P.a1), a2: arm(P.a2) };
  }

  /* Zwei Posen mischen (k = 0..1) */
  function lerpPose(A, B, k) {
    const mix = (a, b) => (typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((v, i) => mix(v, b[i])) : a);
    const out = {};
    for (const key of Object.keys(A)) {
      const a = A[key], b = B[key] ?? a;
      if (a && typeof a === 'object' && !Array.isArray(a)) {
        out[key] = {};
        for (const kk of Object.keys(a)) out[key][kk] = (b[kk] === undefined ? a[kk] : mix(a[kk], b[kk]));
      } else out[key] = mix(a, b);
    }
    return out;
  }

  const n = (v) => v.toFixed(1);
  const line = (a, b, w, col, extra = '') => `<line x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;

  function props(name) {
    const F = FLOOR, st = 'fill="none" stroke="var(--prop)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
    switch (name) {
      case 'chair': return `<path ${st} d="M196,${F} L196,${F - 46} L244,${F - 46} L244,${F} M244,${F - 46} L244,${F - 100}"/>`;
      case 'chairL': return `<path ${st} d="M100,${F} L100,${F - 46} L152,${F - 46} L152,${F} M100,${F - 46} L100,${F - 100}"/>`;
      case 'legrest': return `<path ${st} d="M196,${F} L196,${F - 44} L262,${F - 44} L262,${F}"/>`;
      case 'wall': return `<rect x="88" y="6" width="10" height="${F - 6}" fill="var(--prop)" opacity=".55"/>`;
      case 'wallR': return `<rect x="214" y="6" width="10" height="${F - 6}" fill="var(--prop)" opacity=".55"/>`;
      case 'box': return `<rect x="186" y="${F - 30}" width="40" height="30" rx="4" fill="var(--prop)" opacity=".85"/>`;
      case 'band': return `<rect x="282" y="6" width="10" height="${F - 6}" fill="var(--prop)" opacity=".55"/>`;
      default: return '';
    }
  }

  function svg(P, { mat = true } = {}) {
    const J = joints(P);
    const far = 'var(--fig-far)', shirt = 'var(--fig-shirt)', pants = 'var(--fig-pants)', skin = 'var(--fig-skin)', shoe = 'var(--fig-shoe)';
    const legSvg = (l, shade) => line(J.hip, l.knee, 18, shade || pants) + line(l.knee, l.ankle, 14, shade || pants) + line(l.ankle, l.toe, 9, shade || shoe);
    const armSvg = (a, shade) => line(J.sh, a.elbow, 12, shade || shirt) + line(a.elbow, a.hand, 10, shade || skin) + `<circle cx="${n(a.hand[0])}" cy="${n(a.hand[1])}" r="5.5" fill="${shade || skin}"/>`;
    // Rumpf als gebogene Linie: Rundung zeigt zur Rückseite
    const mid = [(J.hip[0] + J.sh[0]) / 2, (J.hip[1] + J.sh[1]) / 2];
    const ctrl = pt(mid, J.front + 180, J.c * 2);
    const trunk = `<path d="M${n(J.hip[0])},${n(J.hip[1])} Q${n(ctrl[0])},${n(ctrl[1])} ${n(J.sh[0])},${n(J.sh[1])}" fill="none" stroke="${shirt}" stroke-width="25" stroke-linecap="round"/>`;
    const pelvis = `<circle cx="${n(J.hip[0])}" cy="${n(J.hip[1])}" r="11" fill="${pants}"/>`;
    const neck = line(J.sh, pt(J.sh, J.t + (P.h || 0), L.neck + 2), 9, skin);
    const nose = pt(J.head, J.front + (P.h || 0), L.head);
    const eye = pt(pt(J.head, J.front + (P.h || 0), 6), J.t + (P.h || 0), 3);
    const head = `<circle cx="${n(J.head[0])}" cy="${n(J.head[1])}" r="${L.head}" fill="${skin}"/>` +
      `<circle cx="${n(nose[0])}" cy="${n(nose[1])}" r="3" fill="${skin}"/>` +
      `<circle cx="${n(eye[0])}" cy="${n(eye[1])}" r="1.6" fill="var(--fig-eye)"/>` +
      `<path d="M${n(pt(J.head, J.front + 180 + (P.h || 0), L.head)[0])},${n(pt(J.head, J.front + 180 + (P.h || 0), L.head)[1])} A${L.head},${L.head} 0 0 ${J.f > 0 ? 1 : 0} ${n(pt(J.head, J.t + (P.h || 0), L.head)[0])},${n(pt(J.head, J.t + (P.h || 0), L.head)[1])}" fill="none" stroke="var(--fig-hair)" stroke-width="6" stroke-linecap="round"/>`;
    return `<svg viewBox="0 -16 300 228" class="fig" role="img">
      ${mat ? `<rect x="20" y="${FLOOR}" width="260" height="6" rx="3" fill="var(--mat)"/>` : `<line x1="10" x2="290" y1="${FLOOR}" y2="${FLOOR}" stroke="var(--mat)" stroke-width="3"/>`}
      ${props(P.prop)}${P.prop === 'band' ? `<path d="M282,${FLOOR - 104} L${n(J.a1.hand[0])},${n(J.a1.hand[1])}" stroke="var(--band)" stroke-width="3"/>` : ''}
      ${legSvg(J.l2, far)}${armSvg(J.a2, far)}
      ${trunk}${pelvis}${neck}${head}
      ${legSvg(J.l1)}${armSvg(J.a1)}
    </svg>`;
  }

  /* Animation A ⇄ B in einem Container. Rückgabe: Stopp-Funktion */
  function animate(el, A, B, { period = 3600 } = {}) {
    if (!B || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.innerHTML = svg(A); return () => {}; }
    let raf, start = performance.now();
    const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const frame = (now) => {
      const ph = ((now - start) % period) / period; // 0..1
      // 0–0.2 halten A, 0.2–0.5 zu B, 0.5–0.7 halten B, 0.7–1 zurück
      const k = ph < 0.2 ? 0 : ph < 0.5 ? ease((ph - 0.2) / 0.3) : ph < 0.7 ? 1 : 1 - ease((ph - 0.7) / 0.3);
      el.innerHTML = svg(lerpPose(A, B, k));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  return { svg, animate, lerpPose, FLOOR };
})();
