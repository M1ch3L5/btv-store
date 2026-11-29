/* =========================================================
   Figuren-Zeichner 2.0: Frau in Seitenansicht als SVG – realistisch gezeichnet
   Gleiche Pose-Schnittstelle wie bisher (hip, sh, c, h, f, l1/l2, a1/a2, prop, tool),
   Knie und Ellenbogen per inverser Kinematik, Animation A ⇄ B.
   Echte Körperformen mit Licht- und Schattenverläufen, Gesicht im Profil, Haare mit
   Pferdeschwanz (fällt mit der Schwerkraft), Hände, Turnschuhe, schwarz-grünes Shirt
   mit angedeutetem Pfauenfedermuster, Bodenschatten, gestaltete Matte und Hilfsmittel.
   Gemeinsame Datei für Rückenschule, Rumpf & Beine, Fußfit und Roll dich fit.
   Boden bei y = 200 (viewBox 0 −16 300 228).
   ========================================================= */
self.FIG = (() => {
  const L = { trunk: 56, neck: 9, head: 12, thigh: 45, shin: 43, foot: 13, upper: 29, fore: 28 };
  const FLOOR = 200;
  const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
  const pt = (p, a, l) => [p[0] + Math.cos(rad(a)) * l, p[1] + Math.sin(rad(a)) * l];
  const ang = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
  const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const len = (v) => Math.hypot(v[0], v[1]) || 1;
  const unit = (v) => { const l = len(v); return [v[0] / l, v[1] / l]; };
  const perp = (v) => [-v[1], v[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const n = (v) => (Math.round(v * 10) / 10).toString();
  const P = (p) => `${n(p[0])},${n(p[1])}`;
  let uid = 0;

  /* ---------- Gelenke ---------- */
  function ik(r, p, l1, l2, b) {
    let dx = p[0] - r[0], dy = p[1] - r[1];
    let d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.01;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    const base = Math.atan2(dy, dx);
    const cos = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const a = base + b * Math.acos(cos);
    return [[r[0] + Math.cos(a) * l1, r[1] + Math.sin(a) * l1], [r[0] + dx, r[1] + dy]];
  }
  function joints(Q) {
    const hip = Q.hip;
    const t = Q.sh ? ang(hip, Q.sh) : Q.t;
    const sh = pt(hip, t, L.trunk);
    const f = Q.f || 1;
    const front = t + 90 * f;
    const head = pt(sh, t + (Q.h || 0), L.neck + L.head);
    const leg = (l) => {
      const [knee, ankle] = ik(hip, l.p, L.thigh, L.shin, l.b ?? -f);
      const fa = l.fa ?? (ang(knee, ankle) - 90 * f);
      return { knee, ankle, toe: pt(ankle, fa, L.foot) };
    };
    const arm = (a) => { const [elbow, hand] = ik(sh, a.p, L.upper, L.fore, a.b ?? f); return { elbow, hand }; };
    return { hip, sh, t, c: Q.c || 0, front, head, f, h: Q.h || 0, l1: leg(Q.l1), l2: leg(Q.l2), a1: arm(Q.a1), a2: arm(Q.a2) };
  }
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

  /* ---------- Formen ---------- */
  const LIGHT = unit([-0.35, -1]);           // Licht von oben (leicht links)
  /* Gliedmaße a→b mit Breiten wa/wb, Wölbung je Seite (+: Seite der Normalen n) */
  function limb(a, b, wa, wb, { bp = 0, bm = 0, at = 0.4 } = {}) {
    const d = unit(sub(b, a)), nn = perp(d);
    const m = lerp(a, b, at), wm = (wa + wb) / 2;
    const aP = add(a, nn, wa / 2), bP = add(b, nn, wb / 2), cP = add(m, nn, wm / 2 + bp * 2);
    const aM = add(a, nn, -wa / 2), bM = add(b, nn, -wb / 2), cM = add(m, nn, -wm / 2 - bm * 2);
    // Schattenseite: die Seite, deren Normale vom Licht weg zeigt
    const shadePlus = dot(nn, LIGHT) < 0;
    const body = `M${P(aP)} Q${P(cP)} ${P(bP)} L${P(bM)} Q${P(cM)} ${P(aM)}Z`;
    const mid = add(m, nn, shadePlus ? (bp - bm) : (bp - bm));
    const shade = shadePlus
      ? `M${P(add(a, nn, wa * 0.08))} Q${P(add(mid, nn, wm * 0.12))} ${P(add(b, nn, wb * 0.08))} L${P(bP)} Q${P(cP)} ${P(aP)}Z`
      : `M${P(add(a, nn, -wa * 0.08))} Q${P(add(mid, nn, -wm * 0.12))} ${P(add(b, nn, -wb * 0.08))} L${P(bM)} Q${P(cM)} ${P(aM)}Z`;
    return { body, shade, d, nn };
  }
  const fill = (d, c, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
  const SHADE = 'var(--fig-shade, rgba(20,10,30,.22))';
  const OUT = 'var(--fig-outline, transparent)';
  let SIL = [];   // Umriss-Ebene (nur im dunklen Modus sichtbar)
  let GR = [], GID = '', gN = 0;   // Verläufe dieser Zeichnung
  /* Zylinder-Verlauf quer zur Achse: Lichtseite heller, Gegenseite dunkler */
  function cylGrad(mid, nn, w, k = 1) {
    const lit = dot(nn, LIGHT) > 0 ? 1 : -1;
    const p1 = add(mid, nn, lit * w / 2), p2 = add(mid, nn, -lit * w / 2);
    const gid = `${GID}g${++gN}`;
    GR.push(`<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${n(p1[0])}" y1="${n(p1[1])}" x2="${n(p2[0])}" y2="${n(p2[1])}">` +
      `<stop offset="0" stop-color="#fff" stop-opacity="${n(0.34 * k)}"/><stop offset=".28" stop-color="#fff" stop-opacity="0"/>` +
      `<stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity="${n(0.3 * k)}"/><stop offset="1" stop-color="#000" stop-opacity="${n(0.38 * k)}"/></linearGradient>`);
    return `url(#${gid})`;
  }
  /* glatte Kurve durch Punkte (Catmull-Rom) */
  function smoothPath(pts, closed = false) {
    const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
    let d = `M${P(p[1])}`;
    for (let i = 1; i < p.length - 2; i++) {
      const c1 = add(p[i], sub(p[i + 1], p[i - 1]), 1 / 6), c2 = add(p[i + 1], sub(p[i], p[i + 2]), 1 / 6);
      d += ` C${P(c1)} ${P(c2)} ${P(p[i + 1])}`;
    }
    return d + (closed ? 'Z' : '');
  }
  function limbSvg(a, b, wa, wb, col, opt = {}) {
    const s = limb(a, b, wa, wb, opt);
    const cap = (p, w) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${n(w / 2)}"/>`;
    SIL.push(cap(a, wa) + cap(b, wb) + `<path d="${s.body}"/>`);
    const base = cap(a, wa).replace('/>', ` fill="${col}"/>`) + cap(b, wb).replace('/>', ` fill="${col}"/>`) + fill(s.body, col);
    const g = cylGrad(lerp(a, b, 0.5), s.nn, Math.max(wa, wb) + 1, opt.flat ? 0.6 : 1);
    return base + (opt.flat ? '' : `<g fill="url(#sph${GID})">${cap(a, wa)}${cap(b, wb)}</g>`) + `<path d="${s.body}" fill="${g}"/>`;
  }

  /* ---------- Requisiten ---------- */
  function defs(id) {
    return `<defs>
      <linearGradient id="mat${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--mat-top, var(--mat))"/><stop offset="1" stop-color="var(--mat)"/></linearGradient>
      <linearGradient id="wood${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wood-1, #d9b58d)"/><stop offset="1" stop-color="var(--wood-2, #b48a5f)"/></linearGradient>
      <linearGradient id="wall${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--wall-1, #e4ded3)"/><stop offset="1" stop-color="var(--wall-2, #cfc6b8)"/></linearGradient>
      <radialGradient id="sph${id}" cx=".4" cy=".35" r=".65"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>
      <radialGradient id="igel${id}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="var(--igel-1, #8ccfff)"/><stop offset=".6" stop-color="var(--igel, #339af0)"/><stop offset="1" stop-color="var(--igel-2, #1c7ed6)"/></radialGradient>
      <radialGradient id="ball${id}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="var(--ball-1, #ffb066)"/><stop offset=".6" stop-color="var(--tool-ball, #e8590c)"/><stop offset="1" stop-color="var(--ball-3, #b8420a)"/></radialGradient>
      <radialGradient id="roll${id}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="var(--roll-1, #5b6370)"/><stop offset=".7" stop-color="var(--tool-roll, #2b2f36)"/><stop offset="1" stop-color="var(--roll-3, #15171b)"/></radialGradient>
    </defs>`;
  }
  function props(name, id) {
    const F = FLOOR;
    const wood = `url(#wood${id})`, dark = 'var(--wood-3, #8f6a44)';
    const chair = (x1, x2, backX) => `<g>
      <rect x="${Math.min(x1, x2) + 3}" y="${F - 44}" width="4" height="44" fill="${dark}"/><rect x="${Math.max(x1, x2) - 7}" y="${F - 44}" width="4" height="44" fill="${dark}"/>
      <rect x="${backX - 2.5}" y="${F - 102}" width="5" height="58" rx="2" fill="${dark}"/>
      <rect x="${backX - (backX > x1 ? 7 : 2)}" y="${F - 100}" width="9" height="26" rx="3" fill="${wood}"/>
      <rect x="${Math.min(x1, x2)}" y="${F - 49}" width="${Math.abs(x2 - x1)}" height="7" rx="3" fill="${wood}"/>
      <rect x="${Math.min(x1, x2) + 2}" y="${F - 49}" width="${Math.abs(x2 - x1) - 4}" height="2" rx="1" fill="#fff" opacity=".35"/></g>`;
    switch (name) {
      case 'chair': return chair(194, 246, 243);
      case 'chairL': return chair(98, 154, 101);
      case 'legrest': return `<g><rect x="200" y="${F - 44}" width="4" height="44" fill="${dark}"/><rect x="254" y="${F - 44}" width="4" height="44" fill="${dark}"/>
        <rect x="194" y="${F - 48}" width="70" height="8" rx="3" fill="${wood}"/><rect x="196" y="${F - 48}" width="66" height="2" rx="1" fill="#fff" opacity=".35"/></g>`;
      case 'wall': return `<g><rect x="78" y="0" width="20" height="${F}" fill="url(#wall${id})"/><rect x="96" y="0" width="2" height="${F}" fill="#000" opacity=".08"/><rect x="78" y="${F - 10}" width="22" height="10" fill="var(--wall-3, #b9ae9d)"/></g>`;
      case 'wallR': return `<g><rect x="214" y="0" width="20" height="${F}" fill="url(#wall${id})"/><rect x="214" y="0" width="2" height="${F}" fill="#fff" opacity=".35"/><rect x="212" y="${F - 10}" width="22" height="10" fill="var(--wall-3, #b9ae9d)"/></g>`;
      case 'box': return `<g><rect x="184" y="${F - 31}" width="44" height="31" rx="5" fill="var(--prop, #bca98c)"/><rect x="184" y="${F - 31}" width="44" height="7" rx="4" fill="#fff" opacity=".35"/><rect x="184" y="${F - 6}" width="44" height="6" rx="2" fill="#000" opacity=".12"/></g>`;
      case 'band': return `<g><rect x="280" y="0" width="14" height="${F}" fill="url(#wall${id})"/><circle cx="284" cy="${F - 104}" r="3.5" fill="var(--wall-3, #9c917f)"/></g>`;
      default: return '';
    }
  }
  const TOOL_R = { roll: 9.5, mini: 5.5, ball: 7, duo: 7, igel: 7.5 };
  function toolSvg(T, J, id) {
    if (!T) return '';
    const r = TOOL_R[T.k] || 8, x = T.p[0], y = T.p[1] ?? FLOOR - r;
    const rot = -((J.hip[0] - x) + (J.hip[1] - y) * 0.3) / r;
    const shadow = y > FLOOR - r - 2 ? `<ellipse cx="${n(x)}" cy="${FLOOR + 0.5}" rx="${n(r * 1.1)}" ry="1.8" fill="#000" opacity=".18"/>` : '';
    if (T.k === 'roll' || T.k === 'mini') {
      const ridges = [0, 1, 2, 3, 4, 5].map((i) => { const a = rot + i * Math.PI / 3; return `<circle cx="${n(x + Math.cos(a) * r * 0.62)}" cy="${n(y + Math.sin(a) * r * 0.62)}" r="${n(r * 0.13)}" fill="var(--tool-dot, #8d95a1)"/>`; }).join('');
      return `${shadow}<g><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="url(#roll${id})"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.86)}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>${ridges}
        <path d="M${P(pt([x, y], 200, r * 0.8))} A${n(r * 0.8)},${n(r * 0.8)} 0 0 1 ${P(pt([x, y], 290, r * 0.8))}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" stroke-linecap="round"/></g>`;
    }
    if (T.k === 'igel') {
      // Igelball: Kugel mit Noppen rundherum, dreht sich beim Rollen mit
      const spikes = [];
      for (let i = 0; i < 18; i++) {
        const a = rot + i * Math.PI / 9, b1 = a - 0.12, b2 = a + 0.12;
        spikes.push(`M${P([x + Math.cos(b1) * r * 0.92, y + Math.sin(b1) * r * 0.92])} L${P([x + Math.cos(a) * (r + 1.8), y + Math.sin(a) * (r + 1.8)])} L${P([x + Math.cos(b2) * r * 0.92, y + Math.sin(b2) * r * 0.92])}Z`);
      }
      const dots = [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = rot * 1.0 + i * 0.9, rr = r * (i % 2 ? 0.35 : 0.65); return `<circle cx="${n(x + Math.cos(a) * rr)}" cy="${n(y + Math.sin(a) * rr)}" r=".9" fill="#fff" opacity=".55"/>`; }).join('');
      return `${shadow}<g><path d="${spikes.join(' ')}" fill="var(--igel-2, #1c7ed6)"/><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="url(#igel${id})"/>${dots}` +
        `<ellipse cx="${n(x - r * 0.35)}" cy="${n(y - r * 0.4)}" rx="${n(r * 0.28)}" ry="${n(r * 0.18)}" fill="#fff" opacity=".55"/></g>`;
    }
    return `${shadow}<g><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="url(#ball${id})"/>` +
      (T.k === 'duo' ? `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 0.32)}" ry="${n(r * 0.98)}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1.2"/>` : '') +
      `<ellipse cx="${n(x - r * 0.35)}" cy="${n(y - r * 0.4)}" rx="${n(r * 0.28)}" ry="${n(r * 0.18)}" fill="#fff" opacity=".6"/></g>`;
  }

  /* ---------- Figur ---------- */
  function svg(Q, { mat = true } = {}) {
    const id = 'f' + (++uid);
    SIL = []; GR = []; GID = id; gN = 0;
    const J = joints(Q);
    const C = (far) => ({
      skin: far ? 'var(--fig-skin-far)' : 'var(--fig-skin)',
      shorts: far ? 'var(--fig-shorts-far)' : 'var(--fig-shorts)',
      green: far ? 'var(--fig-green-far)' : 'var(--fig-green)',
      shoe: far ? 'var(--fig-shoe-far)' : 'var(--fig-shoe)'
    });
    const backV = [Math.cos(rad(J.front + 180)), Math.sin(rad(J.front + 180))];
    const frontV = [-backV[0], -backV[1]];

    /* Bein: Oberschenkel, Wade (Muskel hinten), Shorts, Turnschuh */
    const legSvg = (l, far) => {
      const c = C(far);
      const shinD = unit(sub(l.ankle, l.knee));
      const calfSide = dot(perp(shinD), sub(l.knee, J.hip)) > 0.5 ? -1 : dot(perp(shinD), backV) >= 0 ? 1 : -1;
      const thighD = unit(sub(l.knee, J.hip));
      const quadSide = dot(perp(thighD), frontV) >= 0 ? 1 : -1;
      const thigh = limbSvg(J.hip, l.knee, 19, 13, c.skin, quadSide > 0 ? { bp: 1.2, bm: 0.4 } : { bm: 1.2, bp: 0.4 });
      const shin = limbSvg(l.knee, l.ankle, 12.5, 7.4, c.skin, calfSide > 0 ? { bp: 2.2, at: 0.3 } : { bm: 2.2, at: 0.3 });
      const hem = lerp(J.hip, l.knee, 0.44);
      const shorts = limbSvg(J.hip, hem, 22.5, 20.5, c.shorts, { flat: true });
      const seam = `<path d="${'M' + P(add(lerp(J.hip, hem, 0.15), perp(thighD), quadSide * -5)) + ' L' + P(add(hem, perp(thighD), quadSide * -6))}" stroke="${c.green}" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>`;
      const kc = add(l.knee, frontV, 0);
      const kneeV = dot(perp(thighD), frontV) >= 0 ? perp(thighD) : [-perp(thighD)[0], -perp(thighD)[1]];
      const kp = add(kc, kneeV, 3.4);
      const kneecap = `<ellipse cx="${n(kp[0])}" cy="${n(kp[1])}" rx="3" ry="2.2" transform="rotate(${n(ang(J.hip, l.knee))} ${n(kp[0])} ${n(kp[1])})" fill="#fff" opacity=".16"/>`;
      return thigh + shin + kneecap + shorts + seam + shoe(l, c, far);
    };
    const shoe = (l, c, far) => {
      const d = unit(sub(l.toe, l.ankle));
      let s = perp(d);
      if (dot(s, sub(l.ankle, l.knee)) < 0) s = [-s[0], -s[1]];   // Sohle zeigt vom Knie weg
      const heel = add(add(l.ankle, d, -3.5), s, 2.5), toe = add(add(l.ankle, d, 15), s, 2.2);
      const top1 = add(add(l.ankle, d, -3), s, -4.2), top2 = add(add(l.ankle, d, 8), s, -2.6);
      const body = `M${P(heel)} L${P(toe)} Q${P(add(toe, s, -4.5))} ${P(top2)} L${P(top1)} Q${P(add(heel, s, -3))} ${P(heel)}Z`;
      const sole = `M${P(add(heel, s, 0.5))} L${P(add(toe, s, 0.3))}`;
      return fill(body, c.shoe, `stroke="var(--fig-shoe-line)" stroke-width="1"`) +
        `<path d="${sole}" stroke="var(--fig-sole, #9aa1ab)" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M${P(add(add(l.ankle, d, 1), s, -1))} Q${P(add(add(l.ankle, d, 5), s, -2.5))} ${P(add(add(l.ankle, d, 9), s, 0.2))}" fill="none" stroke="${c.green}" stroke-width="1.5" stroke-linecap="round"/>` +
        [2, 4, 6].map((k) => `<path d="M${P(add(add(l.ankle, d, k), s, -3.4 + k * 0.12))} l${n(d[0] * 1.6 + s[0] * 0.6)},${n(d[1] * 1.6 + s[1] * 0.6)}" stroke="var(--fig-shoe-line)" stroke-width=".7"/>`).join('') +
        `<path d="${body}" fill="${cylGrad(lerp(heel, top2, 0.5), s, 7, 0.7)}"/>`;
    };
    /* Arm: Oberarm mit Ärmel, Unterarm, Hand */
    const armSvg = (a, far) => {
      const c = C(far);
      const upper = limbSvg(J.sh, a.elbow, 10.5, 8.4, c.skin, { bp: 0.4, bm: 0.4 });
      const fore = limbSvg(a.elbow, a.hand, 8.2, 6, c.skin, { bp: 0.6, at: 0.3 });
      const sleeve = limbSvg(J.sh, lerp(J.sh, a.elbow, 0.5), 14, 12.2, c.green, { flat: true });
      const hd = unit(sub(a.hand, a.elbow));
      const hc = add(a.hand, hd, 2.6);
      const handA = deg(Math.atan2(hd[1], hd[0]));
      const tv = dot(perp(hd), frontV) >= 0 ? perp(hd) : [-perp(hd)[0], -perp(hd)[1]];
      const th = add(add(a.hand, hd, 1), tv, 2.6);
      const hand = `<ellipse cx="${n(hc[0])}" cy="${n(hc[1])}" rx="5.2" ry="3.4" transform="rotate(${n(handA)} ${n(hc[0])} ${n(hc[1])})" fill="${c.skin}"/>` +
        `<ellipse cx="${n(th[0])}" cy="${n(th[1])}" rx="2.6" ry="1.4" transform="rotate(${n(handA + 35 * (dot(tv, perp(hd)) > 0 ? 1 : -1))} ${n(th[0])} ${n(th[1])})" fill="${c.skin}"/>` +
        `<path d="M${P(add(add(a.hand, hd, 4.2), tv, -1.6))} L${P(add(add(a.hand, hd, 6.6), tv, -1.2))}" stroke="#000" stroke-opacity=".18" stroke-width=".6"/>`;
      return upper + fore + hand + sleeve;
    };

    /* Rumpf: Hüfte–Taille–Brust–Schulter, Rückenrundung c */
    const mid = lerp(J.hip, J.sh, 0.5);
    const ctrl = pt(mid, J.front + 180, J.c * 2);
    const q = (k) => { const u = 1 - k; return [u * u * J.hip[0] + 2 * u * k * ctrl[0] + k * k * J.sh[0], u * u * J.hip[1] + 2 * u * k * ctrl[1] + k * k * J.sh[1]]; };
    const qd = (k) => unit([2 * (1 - k) * (ctrl[0] - J.hip[0]) + 2 * k * (J.sh[0] - ctrl[0]), 2 * (1 - k) * (ctrl[1] - J.hip[1]) + 2 * k * (J.sh[1] - ctrl[1])]);
    const widthAt = (k, side) => {
      // side +1 = Vorderseite, −1 = Rücken
      const base = k < 0.35 ? 12.8 - (k / 0.35) * 2.4 : k < 0.72 ? 10.4 + ((k - 0.35) / 0.37) * 2.2 : 12.6 - ((k - 0.72) / 0.28) * 1.4;
      const bust = side > 0 ? Math.max(0, 1 - Math.abs(k - 0.7) / 0.13) * 3.2 : 0;
      const glute = side < 0 ? Math.max(0, 1 - Math.abs(k - 0.06) / 0.16) * 2.2 : 0;
      return base + bust + glute;
    };
    const STEPS = 18, fr = [], bk = [];
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS, p = q(k), d = qd(k);
      let nn = perp(d);
      if (dot(nn, frontV) < 0) nn = [-nn[0], -nn[1]];
      fr.push(add(p, nn, widthAt(k, 1)));
      bk.push(add(p, nn, -widthAt(k, -1)));
    }
    const smooth = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + P(p)).join(' ');
    const torsoD = smoothPath(fr) + ' L' + smoothPath(bk.slice().reverse()).slice(1) + 'Z';
    // Schatten auf der lichtabgewandten Rumpfseite
    const shadeSide = dot(perp(qd(0.5)), LIGHT) < 0 ? 1 : -1;
    let shadePts = [];
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS, p = q(k), d = qd(k);
      let nn = perp(d); if (dot(nn, frontV) < 0) nn = [-nn[0], -nn[1]];
      const sideIsFront = dot(nn, perp(qd(0.5))) * shadeSide > 0;
      shadePts.push(add(p, nn, (sideIsFront ? 1 : -1) * 2));
    }
    const edge = dot(perp(qd(0.5)), frontV) * shadeSide > 0 ? fr : bk;
    const torsoShade = `${smooth(shadePts)} ${smooth(edge.slice().reverse()).replace(/^M/, 'L')} Z`;
    // Schulterpasse in Grün (oberes Viertel) – als Teilfläche des Rumpfs
    const yokeIdx = Math.round(STEPS * 0.74);
    const yokeD = `${smooth(fr.slice(yokeIdx))} ${smooth(bk.slice(yokeIdx).reverse()).replace(/^M/, 'L')} Z`;
    // Pfauenfedern auf dem Shirt (angedeutet)
    const feather = (k, off, s) => {
      const p = q(k), d = qd(k);
      let nn = perp(d); if (dot(nn, frontV) < 0) nn = [-nn[0], -nn[1]];
      const c = add(p, nn, off);
      const a = deg(Math.atan2(d[1], d[0]));
      return `<g transform="translate(${n(c[0])} ${n(c[1])}) rotate(${n(a)})" opacity=".55">
        <path d="M${-s * 2.2},0 Q0,${-s * 0.5} ${s * 1.7},0" stroke="var(--fig-feather-1, #2f9e6e)" stroke-width=".7" fill="none"/>
        <ellipse rx="${n(s * 1.15)}" ry="${n(s * 0.85)}" fill="var(--fig-feather-gold, #b08a2e)"/>
        <ellipse rx="${n(s * 0.85)}" ry="${n(s * 0.62)}" fill="var(--fig-feather-1, #1f8f5f)"/>
        <ellipse cx="${n(s * 0.1)}" rx="${n(s * 0.5)}" ry="${n(s * 0.38)}" fill="var(--fig-feather-2, #1aa3a3)"/>
        <ellipse cx="${n(s * 0.18)}" rx="${n(s * 0.28)}" ry="${n(s * 0.22)}" fill="var(--fig-feather-3, #1e4fb4)"/></g>`;
    };
    const feathers = feather(0.22, 3.5, 3.4) + feather(0.42, -4.5, 3) + feather(0.55, 4.5, 2.6) + feather(0.3, -1, 2.2);
    const fold = (k, side, l) => { const p = q(k), d = qd(k); let nn = perp(d); if (dot(nn, frontV) < 0) nn = [-nn[0], -nn[1]];
      const a1 = add(p, nn, side * widthAt(k, side) * 0.95), a2 = add(add(p, nn, side * widthAt(k, side) * 0.25), d, l);
      return `<path d="M${P(a1)} Q${P(add(lerp(a1, a2, 0.5), d, -1.5))} ${P(a2)}" stroke="#000" stroke-opacity=".35" stroke-width=".9" fill="none" stroke-linecap="round"/>`; };
    const folds = fold(0.3, 1, 3) + fold(0.36, 1, 2.5) + fold(0.28, -1, 3) + fold(0.62, -1, -2.5);
    const torso = `<clipPath id="tc${id}"><path d="${torsoD}"/></clipPath>
      <circle cx="${n(J.sh[0])}" cy="${n(J.sh[1])}" r="10.6" fill="var(--fig-green)"/>
      ${fill(torsoD, 'var(--fig-shirt)')}
      <g clip-path="url(#tc${id})">${feathers}${fill(yokeD, 'var(--fig-green)')}
        <path d="${smooth(fr.slice(yokeIdx - 1, yokeIdx + 2))}" stroke="#fff" stroke-opacity=".25" stroke-width="1" fill="none"/>
        ${folds}<path d="${torsoD}" fill="${cylGrad(q(0.5), (() => { let v = perp(qd(0.5)); return v; })(), 26, 1.1)}"/>
        </g>`;
    // Becken / Shorts-Bund
    const pelvis = `<ellipse cx="${n(J.hip[0])}" cy="${n(J.hip[1])}" rx="12.5" ry="11" transform="rotate(${n(J.t)} ${n(J.hip[0])} ${n(J.hip[1])})" fill="var(--fig-shorts)"/>`;
    const band = (() => {
      const p = q(0.16), d = qd(0.16); let nn = perp(d); if (dot(nn, frontV) < 0) nn = [-nn[0], -nn[1]];
      return `<path d="M${P(add(p, nn, widthAt(0.16, 1)))} L${P(add(p, nn, -widthAt(0.16, -1)))}" stroke="var(--fig-shorts)" stroke-width="5"/>`;
    })();

    /* Hals und Kopf */
    const ht = J.t + J.h, hf = J.front + J.h, back = hf + 180;
    const neckTop = pt(J.sh, ht, L.neck + 2);
    const neck = limbSvg(lerp(J.sh, neckTop, -0.1), neckTop, 7.5, 6.5, 'var(--fig-skin)');
    const HC = J.head, R = L.head;
    const hfV = [Math.cos(rad(hf)), Math.sin(rad(hf))], upV = [Math.cos(rad(ht)), Math.sin(rad(ht))];
    const W = (x, y) => add(add(HC, hfV, x * R), upV, y * R);      // Kopf-Koordinaten: x nach vorn, y nach oben
    const hairBack = W(-0.2, 0.1);
    const face = [W(-0.92, 0.1), W(-0.8, 0.62), W(-0.25, 0.98), W(0.42, 0.95), W(0.84, 0.6), W(0.97, 0.22), W(0.93, 0.06), W(1.17, -0.14), W(1.0, -0.27),
      W(1.04, -0.37), W(0.97, -0.45), W(1.02, -0.53), W(0.9, -0.66), W(0.85, -0.8), W(0.55, -0.9), W(0.12, -0.82), W(-0.15, -0.55), W(-0.62, -0.45), W(-0.92, -0.18)];
    const hair = [W(-1.1, 0.12), W(-0.98, 0.8), W(-0.35, 1.18), W(0.45, 1.1), W(0.95, 0.74), W(0.86, 0.5), W(0.55, 0.66), W(0.18, 0.52),
      W(-0.12, 0.34), W(-0.3, 0.02), W(-0.42, -0.3), W(-0.78, -0.42), W(-1.05, -0.18)];
    const tie = W(-0.96, 0.42);
    const t1 = W(-1.55, 0.2), t2 = W(-1.95, -0.45), t3 = W(-1.85, -1.15);
    // Pferdeschwanz fällt mit der Schwerkraft: erst nach hinten, dann nach unten
    const backD = [-hfV[0], -hfV[1]], grav = [0, 1];
    const tb = W(-0.95, 0.42);
    const tm = add(tb, unit(add([backD[0] * 0.7, backD[1] * 0.7], grav, 1.05)), 8.5);
    const te = add(tm, unit(add([backD[0] * 0.5, backD[1] * 0.5], grav, 3)), 10.5);
    const tailD = limb(tb, tm, 8, 6.4, { bp: 0.6, bm: 0.6 }).body + limb(tm, te, 6.4, 1.8, { bp: 0.4, bm: 0.4 }).body;
    const eyeC = W(0.68, 0.1), ear = W(-0.1, 0.0);
    const eyeD = `M${P(W(0.56, 0.12))} Q${P(W(0.68, 0.22))} ${P(W(0.8, 0.12))} Q${P(W(0.68, 0.04))} ${P(W(0.56, 0.12))}Z`;
    const head =
      `<path d="${tailD}" fill="var(--fig-hair)"/><path d="${tailD}" fill="${cylGrad(tm, perp(unit(sub(te, tb))), 8, 0.9)}"/>` +
      `<circle cx="${n(tm[0])}" cy="${n(tm[1])}" r="3.2" fill="var(--fig-hair)"/><path d="M${P(tb)} Q${P(tm)} ${P(lerp(tm, te, 0.8))}" stroke="#fff" stroke-opacity=".2" stroke-width=".8" fill="none"/>` +
      `<path d="${smoothPath(face, true)}" fill="var(--fig-skin)"/>` +
      `<path d="${smoothPath(face, true)}" fill="${cylGrad(W(0, 0), hfV, R * 2.2, 0.55)}"/>` +
      `<ellipse cx="${n(ear[0])}" cy="${n(ear[1])}" rx="1.9" ry="2.9" transform="rotate(${n(ht - 90)} ${n(ear[0])} ${n(ear[1])})" fill="var(--fig-skin-far)"/>` +
      `<path d="${smoothPath(hair, true)}" fill="var(--fig-hair)"/>` +
      `<path d="${smoothPath(hair, true)}" fill="${cylGrad(W(0, 0.6), upV, R * 1.4, 0.9)}"/>` +
      `<path d="M${P(W(0.75, 0.62))} Q${P(W(0.2, 0.95))} ${P(W(-0.7, 0.62))}" stroke="#fff" stroke-opacity=".22" stroke-width=".8" fill="none"/>` +
      `<path d="M${P(W(0.6, 0.72))} Q${P(W(0, 1.02))} ${P(W(-0.85, 0.3))}" stroke="#000" stroke-opacity=".18" stroke-width=".7" fill="none"/>` +
      `<circle cx="${n(tie[0])}" cy="${n(tie[1])}" r="2.4" fill="var(--fig-green)"/>` +
      `<path d="${eyeD}" fill="#fff" opacity=".85"/><circle cx="${n(W(0.7, 0.12)[0])}" cy="${n(W(0.7, 0.12)[1])}" r="1.15" fill="var(--fig-eye)"/>` +
      `<path d="M${P(W(0.55, 0.13))} Q${P(W(0.68, 0.24))} ${P(W(0.83, 0.13))}" stroke="var(--fig-eye)" stroke-width=".9" fill="none" stroke-linecap="round"/>` +
      `<path d="M${P(W(0.5, 0.36))} Q${P(W(0.68, 0.44))} ${P(W(0.88, 0.34))}" stroke="var(--fig-hair)" stroke-width="1.1" fill="none" stroke-linecap="round"/>` +
      `<path d="M${P(W(0.98, -0.22))} Q${P(W(0.9, -0.24))} ${P(W(0.88, -0.16))}" stroke="#000" stroke-opacity=".3" stroke-width=".7" fill="none"/>` +
      `<path d="M${P(W(1.0, -0.37))} Q${P(W(0.94, -0.45))} ${P(W(0.99, -0.52))}" stroke="var(--fig-mouth, #c26a6a)" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/>` +
      `<circle cx="${n(W(0.62, -0.25)[0])}" cy="${n(W(0.62, -0.25)[1])}" r="2.3" fill="var(--fig-blush, #f08c8c)" opacity=".3"/>`;
    void eyeC; void t1; void t2;

    /* Bodenschatten unter allem, was nah am Boden ist */
    const low = [J.l1.ankle, J.l1.toe, J.l2.ankle, J.l2.toe, J.a1.hand, J.a2.hand, J.hip, J.sh, J.l1.knee, J.l2.knee, J.head].filter((p) => p[1] > FLOOR - 40);
    let gs = '';
    if (low.length) {
      const xs = low.map((p) => p[0]);
      const x1 = Math.min(...xs) - 6, x2 = Math.max(...xs) + 6;
      gs = `<ellipse cx="${n((x1 + x2) / 2)}" cy="${FLOOR + 0.5}" rx="${n((x2 - x1) / 2)}" ry="2.6" fill="#000" opacity=".13"/>`;
    }
    const matSvg = mat
      ? `<rect x="18" y="${FLOOR - 1}" width="264" height="8" rx="4" fill="url(#mat${id})"/><rect x="22" y="${FLOOR - 1}" width="256" height="1.6" rx=".8" fill="#fff" opacity=".45"/>`
      : `<line x1="10" x2="290" y1="${FLOOR}" y2="${FLOOR}" stroke="var(--mat)" stroke-width="3"/>`;
    const bandLine = Q.prop === 'band' ? `<path d="M284,${FLOOR - 104} L${n(J.a1.hand[0])},${n(J.a1.hand[1])}" stroke="var(--band)" stroke-width="3" stroke-linecap="round"/>` : '';
    const tool = (front) => (Q.tool && !!Q.tool.front === front ? toolSvg(Q.tool, J, id) : '');

    const out = `<svg viewBox="0 -16 300 228" class="fig" role="img">${defs(id)}
      ${props(Q.prop, id)}${matSvg}${gs}${bandLine}
      ${'${SILHOUETTE}'}${legSvg(J.l2, true)}${armSvg(J.a2, true)}
      ${tool(false)}
      ${neck}${torso}${pelvis}${head}
      ${legSvg(J.l1, false)}${armSvg(J.a1, false)}
      ${tool(true)}
    </svg>`.replace('${SILHOUETTE}', `<g fill="${OUT}" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round">${SIL.join('')}<path d="${torsoD}"/><circle cx="${n(J.sh[0])}" cy="${n(J.sh[1])}" r="10.6"/><path d="${smoothPath(face, true)}"/><path d="${smoothPath(hair, true)}"/><path d="${tailD}"/></g>`);
    return out.replace('</defs>', GR.join('') + '</defs>');
  }

  function animate(el, A, B, { period = 3600 } = {}) {
    if (!B || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.innerHTML = svg(A); return () => {}; }
    let raf, start = performance.now();
    const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const frame = (now) => {
      const ph = ((now - start) % period) / period;
      const k = ph < 0.2 ? 0 : ph < 0.5 ? ease((ph - 0.2) / 0.3) : ph < 0.7 ? 1 : 1 - ease((ph - 0.7) / 0.3);
      el.innerHTML = svg(lerpPose(A, B, k));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  return { svg, animate, lerpPose, FLOOR, TOOL_R };
})();
