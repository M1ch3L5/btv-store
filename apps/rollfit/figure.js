/* =========================================================
   Figuren-Zeichner: Mensch in Seitenansicht als SVG (mit Faszienrolle/-ball).
   Eine Pose besteht aus Hüfte, Schulter (oder Rumpfwinkel) und
   Hand-/Fußpositionen; Knie und Ellenbogen werden berechnet (inverse Kinematik).
   Zwei Posen (A und B) werden weich ineinander überblendet.
   Dargestellt wird eine Frau mit kurzer schwarzer Hose und schwarz-grünem T-Shirt.

   Pose-Felder:
     hip: [x,y]            Hüftgelenk
     sh:  [x,y]            Schulterpunkt (Rumpf hat immer gleiche Länge)
     c:   Zahl             Rundung des Rückens (+ = Katzenbuckel, − = Hohlkreuz)
     h:   Grad             Kopfneigung relativ zum Rumpf
     f:   1 | -1           Blickrichtung: Vorderseite des Körpers liegt bei Rumpfwinkel + 90°·f
     l1, l2: { p:[x,y], b:±1, fa }   Fuß (Knöchel) nah/fern, Kniebeugerichtung, Fußwinkel absolut
     a1, a2: { p:[x,y], b:±1 }       Hand nah/fern, Ellenbogenrichtung
     prop:  'chair' | 'wall' | 'wallR' | 'box' | 'band'   feste Hilfsmittel
     tool:  { k:'roll'|'mini'|'ball'|'duo', p:[x,y] }   Faszienrolle oder -ball (Mittelpunkt;
            ohne y liegt das Gerät auf dem Boden). Die Rolle dreht sich beim Bewegen mit.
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
  /* Faszien-Hilfsmittel: Radius je Art (Seitenansicht, Rolle quer zur Blickrichtung) */
  const TOOL_R = { roll: 9.5, mini: 5.5, ball: 7, duo: 7 };
  const toolPos = (T) => [T.p[0], T.p[1] ?? FLOOR - TOOL_R[T.k]];
  function toolSvg(T, J) {
    if (!T) return '';
    const r = TOOL_R[T.k] || 8, [x, y] = toolPos(T);
    // Drehung aus der Lage der Hüfte: rollt der Körper, dreht sich das Gerät sichtbar mit
    const rot = -((J.hip[0] - x) + (J.hip[1] - y) * 0.3) / r;
    const dots = [0, 1, 2].map((i) => { const a = rot + i * 2.094; return `<circle cx="${n(x + Math.cos(a) * r * 0.55)}" cy="${n(y + Math.sin(a) * r * 0.55)}" r="${n(r * 0.16)}" fill="var(--tool-dot)"/>`; }).join('');
    if (T.k === 'roll' || T.k === 'mini') {
      return `<g class="tool"><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="var(--tool-roll)" stroke="var(--tool-edge)" stroke-width="1.4"/>` +
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.78)}" fill="none" stroke="var(--tool-ring)" stroke-width="1"/>${dots}</g>`;
    }
    // Ball und Duoball (Duoball: zwei Kugeln nebeneinander, von der Seite als Kugel mit Naht)
    return `<g class="tool"><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="var(--tool-ball)" stroke="var(--tool-edge)" stroke-width="1.2"/>` +
      (T.k === 'duo' ? `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 0.35)}" ry="${r}" fill="none" stroke="var(--tool-ring)" stroke-width="1.2"/>` : '') +
      `<circle cx="${n(x - r * 0.35)}" cy="${n(y - r * 0.35)}" r="${n(r * 0.25)}" fill="#fff" opacity=".45"/>${dots}</g>`;
  }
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
    /* Farben: Frau mit kurzer schwarzer Hose und schwarz-grünem T-Shirt.
       Arm und Bein auf der abgewandten Seite etwas dunkler (…-far) für Tiefe. */
    const C = (far) => ({
      skin: far ? 'var(--fig-skin-far)' : 'var(--fig-skin)',
      shorts: far ? 'var(--fig-shorts-far)' : 'var(--fig-shorts)',
      green: far ? 'var(--fig-green-far)' : 'var(--fig-green)',
      shoe: far ? 'var(--fig-shoe-far)' : 'var(--fig-shoe)'
    });
    const along = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    const outline = (a, b, w) => line(a, b, w + 2.5, 'var(--fig-outline)');
    const legSvg = (l, far) => {
      const c = C(far);
      const hem = along(J.hip, l.knee, 0.42); // kurze Hose endet etwa auf halber Oberschenkelhöhe
      return line(J.hip, l.knee, 16, c.skin) + line(l.knee, l.ankle, 12.5, c.skin) +
        outline(J.hip, hem, 19) + line(J.hip, hem, 19, c.shorts) +
        line(l.ankle, l.toe, 10, 'var(--fig-shoe-line)') + line(l.ankle, l.toe, 8, c.shoe);
    };
    const armSvg = (a, far) => {
      const c = C(far);
      const sleeve = along(J.sh, a.elbow, 0.5); // kurzer Ärmel in Grün
      return line(J.sh, a.elbow, 10, c.skin) + line(J.sh, sleeve, 13, c.green) +
        line(a.elbow, a.hand, 8.5, c.skin) + `<circle cx="${n(a.hand[0])}" cy="${n(a.hand[1])}" r="5" fill="${c.skin}"/>`;
    };
    // Rumpf: schwarzes Shirt mit grüner Schulterpartie (gebogen: Rundung zeigt zur Rückseite)
    const mid = [(J.hip[0] + J.sh[0]) / 2, (J.hip[1] + J.sh[1]) / 2];
    const ctrl = pt(mid, J.front + 180, J.c * 2);
    const q = (k) => { const u = 1 - k; return [u * u * J.hip[0] + 2 * u * k * ctrl[0] + k * k * J.sh[0], u * u * J.hip[1] + 2 * u * k * ctrl[1] + k * k * J.sh[1]]; };
    const trunkPath = `M${n(J.hip[0])},${n(J.hip[1])} Q${n(ctrl[0])},${n(ctrl[1])} ${n(J.sh[0])},${n(J.sh[1])}`;
    const p62 = q(0.74), p81 = q(0.87);
    const yoke = `M${n(p62[0])},${n(p62[1])} Q${n(p81[0])},${n(p81[1])} ${n(J.sh[0])},${n(J.sh[1])}`;
    const trunk = `<path d="${trunkPath}" fill="none" stroke="var(--fig-outline)" stroke-width="25.5" stroke-linecap="round"/>` +
      `<path d="${trunkPath}" fill="none" stroke="var(--fig-shirt)" stroke-width="23" stroke-linecap="round"/>` +
      `<path d="${yoke}" fill="none" stroke="var(--fig-green)" stroke-width="23" stroke-linecap="round"/>`;
    const pelvis = `<circle cx="${n(J.hip[0])}" cy="${n(J.hip[1])}" r="11.5" fill="var(--fig-shorts)" stroke="var(--fig-outline)" stroke-width="1.2"/>`;
    const neck = line(J.sh, pt(J.sh, J.t + (P.h || 0), L.neck + 2), 8, 'var(--fig-skin)');
    // Kopf mit Haaren und Pferdeschwanz
    const ht = J.t + (P.h || 0), hf = J.front + (P.h || 0), back = hf + 180;
    const hairC = pt(pt(J.head, back, 2.2), ht, 1.6);
    const tieP = pt(pt(J.head, back, L.head * 0.85), ht, 3);
    const tail1 = pt(tieP, ht + 180 + 28 * J.f, 10);
    const tail2 = pt(tail1, ht + 180 + 8 * J.f, 10);
    const nose = pt(J.head, hf, L.head - 0.5);
    const eye = pt(pt(J.head, hf, 6), ht, 2.5);
    const lash = pt(eye, hf + 180 - 30 * J.f, 2.4);
    const head =
      `<path d="M${n(tieP[0])},${n(tieP[1])} Q${n(tail1[0])},${n(tail1[1])} ${n(tail2[0])},${n(tail2[1])}" fill="none" stroke="var(--fig-hair)" stroke-width="7.5" stroke-linecap="round"/>` +
      `<circle cx="${n(hairC[0])}" cy="${n(hairC[1])}" r="${L.head + 1.6}" fill="var(--fig-hair)"/>` +
      `<circle cx="${n(pt(J.head, hf, 1.4)[0])}" cy="${n(pt(J.head, hf, 1.4)[1])}" r="${L.head - 1}" fill="var(--fig-skin)"/>` +
      `<path d="M${n(pt(J.head, ht, L.head + 1)[0])},${n(pt(J.head, ht, L.head + 1)[1])} Q${n(pt(pt(J.head, ht, L.head), hf, 8)[0])},${n(pt(pt(J.head, ht, L.head), hf, 8)[1])} ${n(pt(pt(J.head, hf, L.head - 2), ht, 5)[0])},${n(pt(pt(J.head, hf, L.head - 2), ht, 5)[1])}" fill="none" stroke="var(--fig-hair)" stroke-width="4.5" stroke-linecap="round"/>` +
      `<circle cx="${n(tieP[0])}" cy="${n(tieP[1])}" r="2.6" fill="var(--fig-green)"/>` +
      `<circle cx="${n(nose[0])}" cy="${n(nose[1])}" r="2.6" fill="var(--fig-skin)"/>` +
      `<circle cx="${n(eye[0])}" cy="${n(eye[1])}" r="1.6" fill="var(--fig-eye)"/>` +
      line(eye, lash, 1.1, 'var(--fig-eye)');
    return `<svg viewBox="0 -16 300 228" class="fig" role="img">
      ${mat ? `<rect x="20" y="${FLOOR}" width="260" height="6" rx="3" fill="var(--mat)"/>` : `<line x1="10" x2="290" y1="${FLOOR}" y2="${FLOOR}" stroke="var(--mat)" stroke-width="3"/>`}
      ${props(P.prop)}${P.prop === 'band' ? `<path d="M282,${FLOOR - 104} L${n(J.a1.hand[0])},${n(J.a1.hand[1])}" stroke="var(--band)" stroke-width="3"/>` : ''}
      ${legSvg(J.l2, true)}${armSvg(J.a2, true)}
      ${P.tool && !P.tool.front ? toolSvg(P.tool, J) : ''}
      ${trunk}${pelvis}${neck}${head}
      ${legSvg(J.l1, false)}${armSvg(J.a1, false)}
      ${P.tool && P.tool.front ? toolSvg(P.tool, J) : ''}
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

  return { svg, animate, lerpPose, FLOOR, TOOL_R };
})();
