'use strict';
// The 5 trophy beasts of Trophy Hunt as jointed models: keys boss:30 Dune Maw, boss:31 Old Mossback, boss:32 Glass Stag, boss:33 Ember Boar, boss:34 White Mammoth.
if (window.THREE) (() => {
  const K = Kit, T = THREE, { box, cyl, cone, ball, rock, torus, lathe, extrude, moved, mirror } = K, join = (...l) => K.join(l), PI = Math.PI, { sin, cos, abs, max, min } = Math;
  const INK = K.INK, CORAL = '#ff5a48', BONE = '#ead6ae', CREAM = '#fff0c4', GOLD = '#e8b84a', RED = '#c23b36', WOOD = '#9c5b37', WOODL = '#cb8750', WOODD = '#5f3828', IRON = '#6f6272', IRONL = '#b3a3ac';
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const both = g => { g = join(g); return [g, mirror(g)]; };
  // tapered tube through pts, radius(0..1, ring) gives the thickness, band = colour of every second ring
  const horn = (pts, radius, c, o = {}) => {
    const n = o.steps || 12, m = o.seg || 7, curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(curve, n, 1, m), a = g.attributes.position, q = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, q); const r = radius(i / n, i); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(a, k).sub(q).multiplyScalar(r).add(q); a.setXYZ(k, v.x, v.y, v.z); } }
    const out = K.paint(g, c, { flat: true, ...o });
    if (o.band) { const h = new T.Color(o.band), w = out.attributes.color; for (let i = 0; i < w.count; i++) if (Math.floor(i / 6 / m) % 2) w.setXYZ(i, h.r, h.g, h.b); }
    return out;
  };
  const limb = (pts, r0, r1, c, o) => horn(pts, u => r0 + (r1 - r0) * u, c, { steps: 5, ...o });
  const tusk = (pts, r, c, o) => horn(pts, u => r * (1 - u ** 1.6 * .88), c, { steps: 12, seg: 7, ...o });
  const upTo = n => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...n).normalize())); return [e.x, e.y, e.z]; };
  const bar = (a, b, r, c, o = {}) => { const d = b.map((v, i) => v - a[i]); return cyl(o.r2 ?? r, r, Math.hypot(...d), c, { seg: 6, ...o, at: a.map((v, i) => v + d[i] / 2), rot: upTo(d) }); };
  const spike = (at, dir, r, len, c, o = {}) => { const l = Math.hypot(...dir); return cone(r, len, c, { seg: 5, flat: true, ...o, at: at.map((v, i) => v + dir[i] / l * len * .4), rot: upTo(dir) }); };
  // rotation that sends y to `up` and turns the flat face (z) toward `face`
  const aim = (up, face) => { const y = new T.Vector3(...up).normalize(), x = y.clone().cross(new T.Vector3(...face)).normalize(), e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); return [e.x, e.y, e.z]; };
  // zigzag seam between points
  const crack = (pts, r, c) => range(pts.length - 1, i => bar(pts[i], pts[i + 1], r, c, { seg: 4, glow: 1 }));
  // lathe whose lowest ring is cut into n points that hang `drop` lower: a layer of fur or a worn plate. pts [radius, y] from bottom to top
  const coat = (pts, n, drop, c, o = {}) => {
    const g = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n * 2), a = g.attributes.position, m = pts.length;
    for (let i = 0; i <= n * 2; i++) if (i % 2) { const j = i * m; a.setY(j, a.getY(j) - drop * (1 + (i % 3 - 1) * .25)); }
    return K.paint(g, c, { flat: true, ...o });
  };
  // point and outward direction on an ellipsoid: th round the y axis, el up from its rim
  const dome = (c, r, th, el, lift = 0) => { const d = [cos(el) * cos(th), sin(el), cos(el) * sin(th)], n = d.map((v, i) => v / r[i]), l = Math.hypot(...n); return { at: d.map((v, i) => c[i] + v * r[i] + n[i] / l * lift), n: n.map(v => v / l), rot: upTo(n) }; };
  // 0..1 wind-up amount, eased per beast so the pose does not pop
  const seen = {};
  const wind = (e, t) => {
    const goal = e.tele > 0 ? 1 : 0; if (e.id == null) return goal;
    const q = seen[e.id]; if (!q || t < q.t || t - q.t > .5) { seen[e.id] = { t, k: goal }; return goal; }
    q.k += (goal - q.k) * (1 - Math.exp((q.t - t) * (goal ? 13 : 20))); q.t = t; return q.k;
  };
  // four legs that swing from the hip: a trot while walking, a gallop in a dash
  const LEGS = [['legFR', 1, 0], ['legFL', 1, PI], ['legBR', 0, PI], ['legBL', 0, 0]];
  const gait = (p, e, t, d, swing, lift, foot = 0) => { // foot keeps the edge of a wide foot out of the ground
    const on = e.moving && !d ? 1 : 0, w = e.walk || 0, g = t * 17;
    for (const [n, front, ph] of LEGS) { const a = w + ph, b = g + (front ? 0 : 2.4) + (ph ? .35 : 0); p[n].rz = sin(a) * swing * on + sin(b) * .75 * d; p[n].y = max(0, cos(a)) * lift * on + (max(0, cos(b)) * 10 + 3) * d + abs(sin(p[n].rz)) * foot; }
  };
  // turns a part that stands at `at` by a about the point piv in the x,y plane, so body and front legs rear up together
  const hinge = (q, at, piv, a) => { const x = at[0] - piv[0], y = at[1] - piv[1]; q.x += x * cos(a) - y * sin(a) - x; q.y += x * sin(a) + y * cos(a) - y; q.rz += a; };
  const legs = (front, back, F, B) => ({ legFR: { geo: front, at: F }, legFL: { geo: mirror(front), at: [F[0], F[1], -F[2]] }, legBR: { geo: back, at: B }, legBL: { geo: mirror(back), at: [B[0], B[1], -B[2]] } });

  const make = {
    // ---------- Dune Maw ----------
    30() {
      const P = '#6b2f4c', PL = '#b4566a', PD = '#4a2140', FIN = '#f0b45a', BELLY = '#f2cf97', BELLYD = '#cf9a68', SAND = '#c9783e', SANDL = '#f2b878', MAW = '#a5203a', HOT = '#ff7a3c';
      // one stretch of the body along +y: plates that overlap downward, pale belly on the +x side, a fin on the back
      const seg = (r0, r1, len, n) => join(cyl(r1 * .86, r0 * .88, len + 8, PD, { at: [0, len / 2, 0], seg: 10 }), range(n, i => { const u = i / n, r = r0 + (r1 - r0) * u, y = len * u, h = len / n; return [
        coat([[r * 1.08, y - 3], [r * 1.04, y + h * .5], [r * .84, y + h + 5]], 7, 6, P, { top: PL }), box(12, h * .72, r * 1.05, i % 2 ? BELLYD : BELLY, { at: [r * .98, y + h * .42, 0], rot: [0, 0, .1], bevel: 4 }),
        both(box(9, h * .62, r * .5, i % 2 ? BELLYD : BELLY, { at: [r * .8, y + h * .42, r * .66], rot: [0, -.75, .06], bevel: 3 })), spike([-r * .95, y + h * .3, 0], [-1, .75, 0], 9, 30, FIN, { top: CREAM, seg: 4 }), both(spike([-r * .72, y + h * .4, r * .62], [-1, .6, .8], 6.5, 19, FIN, { top: CREAM, seg: 4 }))]; }));
      const mound = join(coat([[88, 0], [70, 9], [56, 18], [44, 15]], 8, 0, SAND, { top: SANDL, scale: [1.08, 1, 1] }), range(11, i => { const a = i / 11 * PI * 2 + .2; return rock(9 + i % 3 * 5, i % 2 ? SANDL : SAND, { at: [cos(a) * (72 + i % 2 * 12), 3, sin(a) * (68 + i % 2 * 10)], rot: [i, i * 2, 0], scale: [1.1, .7, 1] }); }),
        range(7, i => { const a = i / 7 * PI * 2; return spike([cos(a) * 52, 10, sin(a) * 52], [cos(a) * .8, 1, sin(a) * .8], 11, 27, SANDL, { seg: 4, top: '#ffe0ae' }); }));
      // a stretch of railway hangs over the back
      const track = moved(join([-9, 9].map(z => K.tube([[-34, -40, z], [-6, -8, z], [0, 24, z], [-10, 52, z]], 2.7, IRONL, { steps: 7, seg: 5 })), [[-26, -30, .8], [-9, -12, .55], [-1, 8, .15], [-1, 28, -.15], [-8, 47, -.35]].map(([x, y, r], i) => box(5, 7, i === 1 ? 24 : 36, i % 2 ? WOOD : WOODL, { at: [x - 1, y, i === 1 ? 5 : 0], rot: [i * .06, 0, -r], bevel: 0 }))), { at: [-42, 30, 24], rot: [0, -.65, .1] });
      const s1 = join(seg(48, 45, 46, 2), track);
      const wheel = moved(join(torus(17, 3.4, IRON, { seg: 14 }), range(3, i => box(33, 3.4, 3, WOODL, { rot: [0, 0, i * PI / 3], bevel: 0 })), cyl(5, 5, 8, GOLD, { rot: [PI / 2, 0, 0], seg: 8 })), { at: [-22, 24, 46], rot: [.15, -.45, 0] });
      const s2 = join(seg(45, 40, 42, 2), wheel);
      const harpoon = join(bar([-28, 16, -22], [-86, 66, -52], 3, WOODL), torus(5, 2.4, CREAM, { at: [-44, 30, -30], rot: upTo([-58, 50, -30]), seg: 6 }), extrude([[0, 0], [-30, 5], [-24, -7], [-34, -17], [0, -20]], 3, RED, { at: [-82, 66, -50], rot: [0, .3, .2], bevel: 0, top: CORAL }));
      const s3 = join(seg(40, 40, 36, 2), harpoon);
      const ringOf = (n, r, y, tr, len, inn, c, off = 0) => range(n, i => { const a = (i + off) / n * PI * 2; return spike([cos(a) * r, y, sin(a) * r], [-cos(a) * inn, 1, -sin(a) * inn], tr, len, c, { top: '#fffdf0' }); });
      // the head: +y is the way it bites
      const head = join(coat([[44, -6], [52, 12], [54, 26], [50, 36]], 9, 7, P, { top: PL }), coat([[55, 20], [57, 34], [52, 48], [45, 52]], 9, 8, PD, { top: '#d8707a' }), lathe([[46, 52], [36, 40], [27, 26], [14, 16], [0, 14]], MAW, { seg: 14, flat: true, top: '#e8505a' }), lathe([[15, 17], [0, 15.5]], HOT, { seg: 10, glow: 1 }), torus(46, 5.5, '#f08a86', { at: [0, 51, 0], rot: [PI / 2, 0, 0], seg: 18 }),
        range(3, i => spike([-52, 6 + i * 15, 0], [-1, .1 + i * .12, 0], 10 - i, 32 - i * 5, FIN, { top: CREAM, seg: 4 })), both([spike([-40, 14, 34], [-1, .1, 1], 7, 22, FIN, { top: CREAM, seg: 4 }), [[-34, 40, 6.5], [-12, 53, 5.5], [10, 55, 4.5]].map(([x, z, r]) => [ball(r + 2.6, INK, { at: [x, 34, z], seg: 7 }), ball(r, '#ffd23c', { at: [x * 1.06, 35, z * 1.06], seg: 7, glow: 1 })])]), box(14, 26, 34, BELLY, { at: [51, 14, 0], rot: [0, 0, -.12], bevel: 4 }));
      const jaw = join(range(10, i => { const a = i / 10 * PI * 2 + .3, x = cos(a), z = sin(a), g = i === 3; return i === 6 ? cone(8, 9, BONE, { at: [x * 45, 55, z * 45], seg: 5, flat: true }) : horn([[x * 45, 50, z * 45], [x * 50, 66, z * 50], [x * 38, 84, z * 38]], u => 8.6 * (1 - u) + .4, g ? GOLD : BONE, { steps: 4, seg: 5, top: g ? '#ffe27a' : '#fffdf0' }); }));
      const ring = join(ringOf(10, 35, 40, 5.6, 21, 1.5, BONE), ringOf(8, 24, 27, 4.8, 17, 1.5, BONE, .5));
      const R = i => i % 2 ? 1.1 : .9;
      const hump = join(horn([[-50, -20, 0], [-36, 22, 0], [0, 42, 0], [36, 22, 0], [50, -20, 0]], (u, i) => 26 * R(i), P, { steps: 14, seg: 9, band: PL }), range(5, i => { const a = .55 + i * .5; return spike([-cos(a) * 58, sin(a) * 56 - 4, 0], [-cos(a) - .6, sin(a), 0], 9, 24, FIN, { top: CREAM, seg: 4 }); }), both(range(6, i => { const a = i / 5 * PI; return rock(12, i % 2 ? SAND : SANDL, { at: [cos(a) * 62, 1, 26 + sin(i) * 3], scale: [1.2, .6, 1] }); })));
      const tail = join(horn([[10, -16, 0], [4, 22, 0], [-12, 46, 0], [-36, 56, 0]], (u, i) => (22 - 16 * u) * R(i), P, { steps: 9, seg: 8, band: PL }), spike([-34, 56, 0], [-1, .1, 0], 9, 34, FIN, { top: CREAM }), both(spike([-26, 53, 6], [-.6, .3, 1], 6, 24, FIN, { top: CREAM })), range(6, i => { const a = i / 6 * PI * 2; return rock(10, i % 2 ? SAND : SANDL, { at: [8 + cos(a) * 24, 1, sin(a) * 24], scale: [1.2, .6, 1] }); }));
      return {
        parts: { mound: { geo: mound, at: [-10, 0, 0] }, s1: { geo: s1, at: [-14, -4, 0] }, s2: { geo: s2, at: [0, 46, 0], parent: 's1' }, s3: { geo: s3, at: [0, 42, 0], parent: 's2' }, head: { geo: head, at: [0, 38, 0], parent: 's3' }, jaw: { geo: jaw, parent: 'head' }, ring: { geo: ring, parent: 'head' }, back: { geo: join(moved(hump, { at: [-98, 0, 12] }), moved(tail, { at: [-168, 0, -10], scale: [.9, .9, .9] })) } },
        pose(p, e, t) {
          const k = wind(e, t), d = e.dash ? 1 - k : 0, on = e.moving ? 1 : 0, w = e.walk || 0, q = on ? w * .7 : t * 1.5, a = on ? .13 : .05, j = sin(t * 46) * k;
          // idle: an S that looks forward. Wind-up: stands tall and leans back with the mouth wide open. Dash: the whole neck drops forward
          p.s1.rz = .2 + sin(q) * a * .5 + k * .22 - d * .52; p.s2.rz = -.3 + sin(q - .9) * a + k * .28 - d * .18; p.s3.rz = -.5 + sin(q - 1.8) * a + k * .18 + d * .1; p.head.rz = -.52 + sin(q - 2.6) * a - k * .3 + d * .2;
          p.s1.rx = sin(q * .5) * a * .6; p.s2.rx = sin(q * .5 - .8) * a; p.s3.rx = sin(q * .5 - 1.6) * a + j * .03; p.head.ry = j * .05; p.s1.y = sin(q) * 2.5 * on - d * 6;
          p.jaw.s = 1 + sin(t * 2.4) * .03 + k * .22 + d * .14; p.jaw.y = -k * 11 - d * 7; p.jaw.ry = sin(t * .9) * .1; p.ring.ry = t * (.5 + k * 9 + d * 9); p.ring.y = sin(t * 2.4) * 1.5 + k * 9;
          p.mound.s = 1 + sin(t * 2.1) * .015 + on * abs(sin(w)) * .05 + k * .08; p.mound.ry = sin(w * .5) * .12 * on; p.back.y = sin(q - 3.4) * (on ? 9 : 3) - 2 - k * 9; p.back.rz = sin(q - 4) * a * .35; p.back.rx = 0;
        },
      };
    },

    // ---------- Old Mossback ----------
    31() {
      const S = '#8b7c7c', SL = '#d6c5ae', SD = '#5a4a56', MOSS = '#3f7a34', MOSSL = '#9cc44a', SKIN = '#4f6a5c', SKINL = '#93a97b', NAIL = '#e6d3ae', CAP = '#e0483c', C = [-6, 44, 0], RR = [80, 70, 70], deg = PI / 180;
      const put = (th, el, lift, g, spin = 0) => { const q = dome(C, RR, th, el, lift); return moved(spin ? moved(g, { rot: [0, spin, 0] }) : g, { at: q.at, rot: q.rot }); };
      const scute = (r, i) => join(cyl(r * .93, r, 8, SD, { seg: 6, flat: true }), cyl(r * .6, r * .92, 8, S, { at: [0, 7, 0], seg: 6, flat: true, top: SL }), cyl(r * .52, r * .6, 2.6, i % 2 ? SL : '#c3b09c', { at: [0, 12, 0], seg: 6, flat: true }));
      const moss = (r, h = .42) => coat([[r, 0], [r * .86, r * h * .62], [r * .45, r * h], [0, r * h * 1.05]], 6, r * .3, MOSS, { top: MOSSL });
      const shroom = (s, c = CAP) => moved(join(cyl(3.6, 5.4, 18, CREAM, { at: [0, 8, 0], seg: 7 }), lathe([[7, 14], [15, 15], [13, 22], [6, 27], [0, 28]], c, { seg: 9, flat: true, top: '#ff8a6a' }), [[0, 27, 0], [9, 23, 4], [-7, 23, 7], [-3, 23, -9], [7, 23, -7]].map(q => ball(2.9, CREAM, { at: q, seg: 5 }))), { scale: [s, s, s] });
      const pine = s => moved(join(cyl(3, 4, 14, WOODD, { at: [0, 5, 0], seg: 6 }), range(3, i => cone(16 - i * 4, 20, '#2f6b4a', { at: [0, 18 + i * 12, 0], seg: 7, flat: true, top: '#7dbb62' }))), { scale: [s, s, s] });
      // an old hunters' camp that nobody came back to: a torn tent and its ladder
      const tent = join(extrude([[-17, 0], [17, 0], [1.6, 24], [-1.6, 24]], 28, CREAM, { bevel: 0 }), [-9.4, 0, 9.4].map(z => extrude([[-18, 0], [18, 0], [2, 25.4], [-2, 25.4]], 4.6, RED, { at: [0, 0, z], bevel: 0 })), extrude([[-7, 0], [7, 0], [0, 17]], 2, INK, { at: [0, 0, 14.4], bevel: 0 }), bar([0, 20, -18], [0, 34, -18], 1.8, WOODD), extrude([[0, 0], [15, -4], [0, -9]], 2, GOLD, { at: [0, 34, -18], bevel: 0 }));
      const ladder = join([-6, 6].map(x => bar([x, 0, 0], [x, -58, 6], 1.9, WOODL)), range(6, i => i === 3 ? null : bar([-8, -5 - i * 9.6, .6 + i], [8, -5 - i * 9.6, .6 + i], 1.7, WOOD)));
      const half = (c, o) => lathe(range(7, i => { const a = (i - 1) * PI / 12; return i === 6 ? [0, 1] : [cos(a * 1.2), sin(a * 1.2)]; }), c, { scale: RR, seg: 16, ...o }), shell = half(SD, { at: C });
      const body = join(shell, lathe([[0, 24], [50, 26], [68, 36], [82, 45], [80, 53], [70, 58]], SKIN, { seg: 14, flat: true, scale: [1.08, 1, .96], at: [-6, 0, 0], top: SKINL }),
        put(0, 90 * deg, -3, scute(25, 0)), range(6, i => put((i + .5) / 6 * PI * 2, 52 * deg, -3, scute(26, i + 1), .3)), range(10, i => put(i / 10 * PI * 2, 20 * deg, -3, scute(23, i))),
        range(15, i => { const q = (i + .5) / 15 * PI * 2; return box(17, 15, 27, i % 3 ? S : '#a08f88', { at: [-6 + cos(q) * 85, 45, sin(q) * 75], rot: [0, -q, -.3], bevel: 4, top: SL }); }),
        // moss: big cushions on the crown, tongues that run over the rim
        [[200, 74, 25], [250, 62, 20], [100, 66, 22], [320, 40, 17], [150, 34, 19]].map(([a, b, r]) => put(a * deg, b * deg, 9, moss(r))), [[66, 8, 17], [118, 6, 14], [196, 8, 18], [262, 7, 16], [312, 4, 14]].map(([a, b, r]) => [put(a * deg, b * deg, 8, moss(r, .5)), ...range(3, i => { const q = dome([-6, 44, 0], [88, 10, 78], (a + (i - 1) * 8) * deg, 0); return cone(5, 24 - (i % 2) * -8, MOSS, { at: [q.at[0], 34, q.at[2]], rot: [PI, 0, 0], seg: 5, flat: true, top: MOSSL }); })]),
        put(75 * deg, 40 * deg, 8, shroom(1.15), .4), put(52 * deg, 34 * deg, 8, shroom(.75, '#f08a3c')), put(88 * deg, 20 * deg, 9, shroom(.62)), put(290 * deg, 30 * deg, 8, shroom(.95)), put(268 * deg, 36 * deg, 8, shroom(.6, '#f08a3c')),
        moved(pine(1.05), { at: [-52, 98, -34], rot: [-.15, 0, .2] }), moved(pine(.72), { at: [-72, 80, -14], rot: [-.1, 0, .32] }), moved(tent, { at: [32, 105, 10], rot: [.1, .5, -.3], scale: [1.1, 1.1, 1.1] }), moved(ladder, { at: [16, 92, 58], rot: [-.5, .12, 0] }),
        // harpoon with a rope that drags behind
        bar([-46, 62, 50], [-84, 122, 92], 3.2, WOODL), torus(5, 2.6, CREAM, { at: [-56, 78, 61], rot: upTo([-38, 60, 42]), seg: 7 }), torus(6, 2.2, IRONL, { at: [-85, 124, 93], rot: [0, .8, 0], seg: 8 }), K.tube([[-84, 122, 92], [-100, 80, 88], [-104, 40, 78], [-126, 4, 74]], 1.9, CREAM, { steps: 8, seg: 5 }),
        horn([[-78, 36, 0], [-98, 26, 0], [-114, 14, 0]], u => 17 - 15 * u, SKIN, { steps: 4, seg: 7, top: SKINL }), range(3, i => spike([-84 - i * 11, 46 - i * 9, 0], [-.4, 1, 0], 6, 15, S, { top: SL })));
      const glow = half('#ffc63a', { glow: 1 });
      const head = join(limb([[-34, -8, 0], [-10, 0, 0], [14, 8, 0]], 25, 20, SKIN, { steps: 4, seg: 9, top: SKINL }), range(3, i => torus(24 - i * 1.6, 3.4, i % 2 ? SKINL : SKIN, { at: [-18 + i * 9, -3 + i * 4, 0], rot: [0, PI / 2, 0], seg: 10 })),
        box(48, 36, 48, SKIN, { at: [30, 14, 0], rot: [0, 0, -.08], bevel: 11, top: SKINL }), extrude([[-16, 11], [8, 12], [22, 3], [25, -17], [15, -10], [-16, -8]], 34, '#a8824e', { at: [56, 13, 0], bevel: 6, top: '#dcb673', scale: [.9, .95, .9] }), extrude([[-22, 3], [14, 1], [10, -8], [-20, -9]], 27, '#7d5d42', { at: [52, -8, 0], bevel: 3 }), range(2, i => bar([62 + i * 5, 25 - i * 10, 8 + i * 3], [67 + i * 6, 15 - i * 10, 11 - i * 4], 1.5, INK, { seg: 4 })),
        both([ball(9.5, INK, { at: [40, 22, 22], seg: 8 }), ball(7, '#ffc63a', { at: [42.5, 23.5, 25], seg: 8, glow: 1 }), ball(2.6, INK, { at: [46, 26, 30], seg: 5 }), box(27, 8, 13, S, { at: [33, 33, 18], rot: [.3, 0, -.18], bevel: 3, top: SL }), ball(2.4, INK, { at: [74, 23, 7], seg: 5 }), horn([[14, 28, 18], [2, 38, 27], [-14, 42, 32]], u => 8 * (1 - u) + 1, S, { steps: 4, seg: 6, top: SL })]),
        moved(moss(19, .45), { at: [16, 32, 0] }), moved(shroom(.52), { at: [18, 41, -4], rot: [0, 0, .2] }),
        // moss beard
        [[0, 30, 40], [10, 23, 34], [-10, 23, 34], [17, 17, 24], [-17, 17, 24]].map(([z, l, x], i) => cone(7.5, l, MOSS, { at: [x, -12 - l / 2, z], rot: [PI, 0, .12], seg: 5, flat: true, top: MOSSL })));
      const leg = join(limb([[0, 4, 0], [3, -20, 3], [0, -44, 4]], 23, 19, SKIN, { steps: 4, seg: 9, top: SKINL }), cyl(20, 24, 13, SKIN, { at: [3, -45.5, 4], seg: 9, flat: true }), [-.75, 0, .75].map(a => box(13, 12, 12, NAIL, { at: [3 + cos(a) * 22, -46, 4 + sin(a) * 22], rot: [0, -a, -.12], bevel: 3 })), [[10, -12, 20], [18, -24, 10], [4, -30, 22]].map(q => rock(6.5, S, { at: q, top: SL })), moved(moss(15, .5), { at: [4, 0, 14], rot: [1, 0, 0] }));
      // wind-bent tree on the crown
      const leafs = (x, y, z, r) => [coat([[r, -r * .3], [r * .95, r * .12], [r * .5, r * .42], [0, r * .46]], 6, r * .42, '#b8432a', { at: [x, y, z], top: '#ffb84a' }), cyl(r * .5, r * .92, r * .3, '#8f3426', { at: [x, y - r * .25, z], seg: 8, flat: true })];
      const tree = join(horn([[0, -8, 0], [-3, 14, 0], [6, 30, 2], [-2, 48, 0]], u => 7.5 - 3.6 * u, WOODD, { steps: 6, seg: 7, top: WOOD }), limb([[3, 26, 1], [16, 34, 6], [24, 42, 8]], 4, 2.4, WOOD, { steps: 3, seg: 5 }), leafs(-8, 52, -4, 25), leafs(8, 63, 4, 17), leafs(25, 45, 11, 17), leafs(-26, 43, 10, 14));
      const F = [48, 50, 47], B = [-56, 50, 45], P = [-52, 30];
      return {
        parts: { body: { geo: body }, glow: { geo: glow, at: C, parent: 'body' }, head: { geo: head, at: [82, 50, 0], parent: 'body' }, tree: { geo: tree, at: [-20, 116, -2], parent: 'body' }, ...legs(leg, leg, F, B) },
        pose(p, e, t) {
          const k = wind(e, t), d = e.dash ? 1 - k : 0, on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 1.5), j = sin(t * 40) * k;
          gait(p, e, t, d * .6, .38, 9, 20);
          const a = k * .37 + b * .006; hinge(p.body, [0, 0], P, a); for (const n of ['legFR', 'legFL']) { hinge(p[n], F, P, a); p[n].rz += k * .35; } // rears up for the stomp
          p.body.y += b * 1.4 + abs(w) * 3 + d * 4; p.body.rx = w * .045; p.body.z = j * 1.3; p.body.rz -= d * .06;
          p.head.rz = b * .04 + sin(t * .6) * .04 - k * .02 + d * .1; p.head.ry = sin(t * .5) * .16 * (1 - k) + w * .05; p.head.x = b * 2 + k * 6 + d * 8; p.head.y = b * 1.2 + k * 5;
          p.glow.s = .9 + k * (.128 + .006 * sin(t * 18)); // comes up between the plates
          p.tree.rz = sin(t * 1.3) * .035 + w * .04 + k * .14; p.tree.rx = sin(t * .9) * .03 + j * .02;
        },
      };
    },

    // ---------- Glass Stag ----------
    32() {
      const F = '#4b3580', FL = '#9a78d0', FD = '#33245c', PALE = '#efdcff', PINK = '#ff74c0', PINKL = '#ff9ed6', CY = '#45dcf0', CYL = '#8cf0fb', HOOF = '#8ff2ff';
      const gem = (at, dir, r, len, c = CY, l = CYL, g = .5) => { const n = dir.map(v => v / Math.hypot(...dir)), o = { rot: upTo(dir), seg: 5, flat: true, glow: g, top: l }; return [cyl(r, r * .55, len * .62, c, { ...o, at: at.map((v, i) => v + n[i] * len * .31) }), cone(r, len * .38, l, { ...o, at: at.map((v, i) => v + n[i] * len * .81), top: c === CY ? '#a8f6ff' : '#ffb0dc' })]; };
      const body = join(horn([[-58, 100, 0], [-44, 104, 0], [-14, 98, 0], [18, 102, 0], [42, 112, 0]], u => [9, 24, 20, 18, 21, 27, 27, 21, 8][Math.round(u * 8)], F, { steps: 8, seg: 10, top: FL }), both([ball(20, F, { at: [-40, 98, 11], scale: [1.05, 1.2, .75], seg: 9, top: FL }), ball(19, F, { at: [30, 102, 12], scale: [.95, 1.25, .75], seg: 9, top: FL })]),
        // pale chest ruff, tail, belly
        range(9, i => { const a = (i - 4) * .36; return cone(8.5, 27 - abs(i - 4) * 2, i % 2 ? '#c9b0ee' : PALE, { at: [36 + cos(a) * 16, 100, sin(a) * 22], rot: [PI + sin(a) * .35, 0, .3 * cos(a)], seg: 5, flat: true }); }), box(48, 8, 18, '#c9b0ee', { at: [-10, 82, 0], bevel: 3 }), limb([[-58, 104, 0], [-72, 108, 0], [-80, 96, 0]], 8, 3, PALE, { steps: 3, seg: 6 }), gem([-76, 100, 0], [-.6, -1, 0], 5, 22, PINK, PINKL),
        // crystals along the spine, a cluster in the shoulder, glass scars
        [[34, 134, 24, 0], [18, 126, 21, 1], [1, 120, 19, 0], [-16, 119, 17, 1], [-33, 124, 20, 0], [-48, 120, 16, 1]].map(([x, y, l, c]) => gem([x, y - 8, 0], [-.55, 1, 0], 6.4, l + 9, c ? PINK : CY, c ? PINKL : CYL)), gem([24, 114, 22], [-.2, .9, 1], 7, 34, PINK, PINKL), gem([15, 108, 25], [-.7, .35, 1], 5, 23), gem([34, 110, 24], [.5, .4, 1], 5, 21), gem([20, 114, -22], [-.4, 1, -1], 7, 28), gem([30, 108, -25], [.3, .3, -1], 5, 22, PINK, PINKL),
        both([crack([[-54, 108, 23], [-44, 98, 27], [-46, 88, 25], [-36, 80, 22]], 1.7, CY), crack([[-44, 98, 27], [-32, 102, 26]], 1.5, CY)]));
      const neck = join(horn([[-8, -14, 0], [0, 10, 0], [10, 32, 0], [20, 54, 0]], u => 22 - 11 * u, F, { steps: 6, seg: 9, top: FL }), range(5, i => cone(8 - i * .7, 22 - i * 2, i % 2 ? '#c9b0ee' : PALE, { at: [17 + i * 2.6, -2 + i * 10, 0], rot: [PI, 0, .45], seg: 5, flat: true })), range(4, i => gem([-10 + i * 7, 8 + i * 13, 0], [-1, .7, 0], 5, 19, i % 2 ? CY : PINK, i % 2 ? CYL : PINKL)),
        // a torn lasso and a bell
        torus(17, 3.2, GOLD, { at: [7, 24, 0], rot: [PI / 2, .38, 0], seg: 12 }), torus(17.5, 2.6, CREAM, { at: [5, 18, 0], rot: [PI / 2, .38, 0], seg: 12 }), cyl(3, 8, 11, GOLD, { at: [25, 9, 0], seg: 8, top: '#ffe58a' }), ball(3, INK, { at: [25, 3, 0], seg: 6 }), K.tube([[-6, 24, 14], [-16, 8, 26], [-15, -16, 32], [-22, -32, 34]], 2, CREAM, { steps: 7, seg: 5 }));
      const tine = (a, d, r, l, c) => gem(a, d, r, l, c ? PINK : CY, c ? PINKL : CYL, .55);
      // antler of the +z side: a crystal beam that opens like a lyre, tines up and forward
      const beam = horn([[-4, 14, 8], [-18, 32, 26], [-30, 56, 52], [-24, 86, 72], [-4, 112, 76]], u => 8.4 - 5 * u, CY, { steps: 9, seg: 5, glow: .45, band: '#8af0fa', top: CYL });
      const antler = join(beam, torus(9, 4, FD, { at: [-6, 16, 10], rot: [1, 0, .4], seg: 7 }), gem([-6, 108, 76], [.6, 1, 0], 5.4, 30, PINK, PINKL, .6), tine([-14, 26, 20], [1, .75, .35], 6, 38, 1), tine([-24, 42, 38], [.45, 1.1, -.5], 6.6, 50, 0), tine([-30, 58, 54], [.2, .55, 1.1], 6.4, 44, 1), tine([-27, 74, 65], [-1, .7, .3], 6, 38, 0));
      const full = join(tine([-26, 80, 68], [.95, .85, .5], 6, 42, 1), tine([-16, 98, 75], [-.8, .9, .7], 5.4, 32, 0));
      const broken = join(cone(6.5, 9, CYL, { at: [-23, 86, -70], rot: [-.6, 0, -.5], seg: 5, flat: true, glow: .7 }));
      const head = join(box(30, 25, 25, F, { at: [6, 6, 0], rot: [0, 0, -.2], bevel: 7, top: FL }), box(34, 15, 15, F, { at: [28, -3, 0], rot: [0, 0, -.42], bevel: 4.5, top: FL }), box(9, 12, 16, PALE, { at: [42, -10, 0], rot: [0, 0, -.42], bevel: 3.5 }), box(5, 6, 9, INK, { at: [46.5, -9, 0], rot: [0, 0, -.42], bevel: 1.5 }), box(26, 4.5, 6, CYL, { at: [24, 6, 0], rot: [0, 0, -.42], bevel: 1, glow: .35 }),
        both([box(12, 8.5, 6, INK, { at: [15, 8, 11], rot: [-.35, 0, -.45], bevel: 2 }), box(8.5, 5.5, 5, CYL, { at: [15.5, 9, 12.6], rot: [-.35, 0, -.5], bevel: 1.6, glow: 1 }), ball(1.8, INK, { at: [18, 9.6, 15.4], seg: 5 }), extrude([[0, -5], [14, -4], [26, 2], [14, 7], [0, 5]], 5, F, { at: [-4, 11, 13], rot: [0, -1.9, .2], bevel: 1, top: FL }), antler]), full, broken, gem([14, 17, 0], [.2, 1, 0], 5.5, 20, PINK, PINKL, .6),
        // the hat of the last hunter who tried, on a tine
        moved(join(cyl(15, 16, 3, WOOD, { seg: 11, top: WOODL }), cyl(7, 9, 11, WOOD, { at: [0, 6, 0], seg: 9, top: WOODL }), cyl(9, 9.4, 3.4, CORAL, { at: [0, 3, 0], seg: 9 })), { at: [-25, 82, 93], rot: [.5, 0, .25], scale: [1.15, 1.15, 1.15] }));
      const hoof = [cyl(6, 10, 14, CY, { at: [1, -77, 0], seg: 5, flat: true, glow: .45, top: HOOF }), range(3, i => { const a = i * 2.1 + .5; return gem([cos(a) * 5, -68, sin(a) * 5], [cos(a), .9, sin(a)], 3, 13, CY, CYL); })];
      const front = join(limb([[0, 6, 0], [3, -18, 0], [4, -36, 0]], 13, 7, F, { steps: 4, seg: 7, top: FL }), ball(8, FL, { at: [4, -36, 0], seg: 7 }), limb([[4, -36, 0], [2, -54, 0], [0, -72, 0]], 6.4, 6, PALE, { steps: 3, seg: 6 }), hoof);
      const back = join(limb([[2, 8, 0], [6, -14, 0], [-6, -34, 0]], 16, 7.5, F, { steps: 4, seg: 7, top: FL }), ball(8, FL, { at: [-7, -35, 0], seg: 7 }), limb([[-7, -35, 0], [-4, -54, 0], [0, -72, 0]], 6.4, 6, PALE, { steps: 3, seg: 6 }), hoof);
      const bits = join(range(9, i => { const a = i / 9 * PI * 2, r = 64 + i % 3 * 15; return K.paint(new T.OctahedronGeometry(6 + i % 3 * 1.6), i % 2 ? '#ffa4da' : '#8af4ff', { flat: true, glow: .75, scale: [.75, 1.7, .75], at: [cos(a) * r, i % 3 * 17 - 14, sin(a) * r], rot: [i, 0, .3] }); }));
      const A = [32, 84, 17], B = [-42, 84, 18], P = [-40, 60];
      return {
        parts: { body: { geo: body }, neck: { geo: neck, at: [38, 116, 0], parent: 'body' }, head: { geo: head, at: [20, 58, 0], parent: 'neck' }, bits: { geo: bits, at: [0, 196, 0] }, ...legs(front, back, A, B) },
        pose(p, e, t) {
          const k = wind(e, t), d = e.dash ? 1 - k : 0, on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 2), j = sin(t * 44) * k, g = sin(t * 17) * d;
          gait(p, e, t, d, .46, 12);
          const a = -k * .1 + g * .1; hinge(p.body, [0, 0], P, a); for (const n of ['legFR', 'legFL']) { hinge(p[n], A, P, a); p[n].rz -= a; } p.legFR.rz += k * (.75 + sin(t * 15) * .45); p.legFR.y += k * 10; p.legFL.rz -= k * .22; p.legFL.y += k * 7; // paws the ground
          p.body.y += b * 1.3 + abs(w) * 4 + d * 7; p.body.rx = w * .03; p.body.z = j * .8;
          p.neck.rz = b * .025 - .1 * (1 - k) - .03 * on + w * .02 - k * 1.02 - d * .75; p.neck.ry = sin(t * .7) * .13 * (1 - k) * (1 - d); p.head.rz = -b * .02 - k * .34 - d * .3; p.head.rx = j * .02; p.head.ry = sin(t * .7 - .5) * .1 * (1 - k); // antlers come down
          p.bits.ry = t * (.5 + k * 5); p.bits.y = 14 + sin(t * 1.5) * 5 - k * 72 - d * 50; p.bits.x = 34 + k * 40 + d * 40; p.bits.s = 1 + sin(t * 3) * .05 + k * .22; p.bits.rz = k * .12;
        },
      };
    },

    // ---------- Ember Boar ----------
    33() {
      const F = '#43303c', FL = '#75575e', FD = '#2c1e2a', SK = '#c98270', SKD = '#8d5148', HOT = '#ff8a2a', FIRE = '#ffcf4a', LEA = '#7a4028';
      const seam = (pts, r = 2.6) => crack(pts, r, HOT);
      const skin = ([x, a]) => { const u = (x + 54) / 72, R = 41.5 + u * 16; return [x, 66 + u * 12 + R * cos(a), R * sin(a)]; }; // a point on the back, a = angle from the top
      const body = join(horn([[-74, 62, 0], [-54, 66, 0], [-20, 68, 0], [18, 78, 0], [48, 76, 0], [62, 70, 0]], u => [16, 36, 40, 42, 45, 52, 57, 56, 47, 28][Math.round(u * 9)], F, { steps: 9, seg: 11, top: FL }),
        both([ball(33, F, { at: [32, 72, 32], scale: [1, 1.2, .72], seg: 10, top: FL }), ball(29, F, { at: [-46, 62, 23], scale: [1.05, 1.15, .72], seg: 10, top: FL }),
          seam([[48, 100, 47], [36, 86, 58], [42, 72, 58], [28, 56, 56], [32, 44, 47]], 3), seam([[36, 86, 58], [22, 92, 53], [12, 84, 51]]), seam([[28, 56, 56], [14, 60, 52]]), seam([[-60, 86, 34], [-48, 74, 45], [-54, 62, 45], [-40, 50, 41]], 3), seam([[-48, 74, 45], [-34, 78, 42]])]),
        seam([[-6, 107, 16], [-16, 104, 30], [-8, 92, 42], [-18, 80, 44]], 3), seam([[-10, 107, -14], [-20, 100, -32], [-10, 88, -43]], 3),
        [[[-52, .9], [-42, .6], [-50, .3], [-40, 0], [-50, -.35], [-42, -.7]], [[-42, .6], [-34, .75]], [[2, .75], [-6, 1], [4, 1.25], [-4, 1.5]], [[2, -.75], [-6, -1], [4, -1.25], [-4, -1.5]], [[4, 1.25], [14, 1.3]]].map(q => seam(q.map(skin), 3)),
        // burnt hide plates and rough fur down the sides
        range(6, i => cone(9, 24, i % 2 ? FD : F, { at: [-46 + i * 16, 34 - (i % 2) * 2, 26], rot: [PI - .3, 0, .2], seg: 5, flat: true })), range(6, i => cone(9, 24, i % 2 ? FD : F, { at: [-46 + i * 16, 34 - (i % 2) * 2, -26], rot: [PI + .3, 0, .2], seg: 5, flat: true })),
        // what is left of a saddle: girth, torn seat, one stirrup
        torus(43, 4.5, LEA, { at: [-20, 69, 0], rot: [0, PI / 2, 0], seg: 16, scale: [1, 1, 1] }), box(30, 8, 38, LEA, { at: [-22, 110, 0], rot: [0, 0, .06], bevel: 3, top: '#b86a3c' }), box(9, 17, 30, LEA, { at: [-37, 117, 0], rot: [0, 0, .3], bevel: 3, top: '#c97a48' }), box(16, 28, 5, LEA, { at: [-20, 90, 42], rot: [-.4, 0, .1], bevel: 1 }), torus(7, 2.2, GOLD, { at: [-20, 68, 50], seg: 8 }), box(11, 11, 5, GOLD, { at: [-20, 84, -45], rot: [.3, 0, 0], bevel: 1.5 }),
        // spear stuck in the rump
        bar([-52, 90, -16], [-82, 142, -42], 3.2, WOODL), rock(6, CORAL, { at: [-70, 121, -31], rot: [1, 0, 0] }), box(4, 15, 12, CORAL, { at: [-70, 111, -34], bevel: 0 }),
        K.tube([[-72, 70, 0], [-90, 78, 5], [-94, 92, 0], [-84, 94, -6], [-86, 82, -4]], 3.6, SKD, { steps: 9, seg: 6 }), cone(7, 19, FD, { at: [-88, 72, -4], rot: [PI, 0, -.4], seg: 5, flat: true, top: HOT }));
      const T1 = [[16, -16, 20], [32, -18, 40], [52, 0, 52], [58, 30, 50], [48, 54, 40]], T2 = [[22, -10, -20], [38, -14, -40], [57, 4, -50], [61, 22, -49]];
      const head = join(ball(38, F, { at: [2, 4, 0], scale: [1, 1.02, .95], seg: 11, top: FL }), box(50, 36, 38, F, { at: [36, -8, 0], rot: [0, 0, -.32], bevel: 9, top: FL }), range(3, i => box(6, 6, 24 - i * 3, FD, { at: [36 + i * 9, 13 - i * 3, 0], rot: [0, 0, -.32], bevel: 2 })), cyl(20, 21, 13, SK, { at: [63, -17, 0], rot: [0, 0, -PI / 2 + .1], seg: 11, flat: true, scale: [1, 1, 1.08] }), torus(17, 3.4, SKD, { at: [69, -16.5, 0], rot: [0, PI / 2, 0], seg: 11 }), both([ball(5, HOT, { at: [69, -14, 8], scale: [.6, 1.3, 1], seg: 7, glow: 1 }), ball(3, FIRE, { at: [71, -14, 8], scale: [.6, 1.3, 1], seg: 6, glow: 1 })]), torus(8, 2.6, IRONL, { at: [73, -29, 0], rot: [0, PI / 2 - .5, 0], seg: 9 }),
        box(40, 12, 28, SKD, { at: [36, -30, 0], rot: [0, 0, -.16], bevel: 4 }), box(22, 4, 22, HOT, { at: [47, -25, 0], rot: [0, 0, -.2], bevel: 1, glow: 1 }),
        both([ball(10.5, INK, { at: [27, 13, 22], seg: 7 }), ball(7.2, FIRE, { at: [30, 15, 24.5], seg: 7, glow: 1 }), ball(2.8, INK, { at: [34, 17.5, 28], seg: 5 }), box(26, 8, 12, FD, { at: [18, 25, 18], rot: [.3, 0, -.5], bevel: 3 }), seam([[8, 28, 27], [2, 16, 35], [8, 4, 37], [0, -8, 35]]), range(3, i => cone(8, 23, i % 2 ? FD : F, { at: [12 + i * 9, -28, 19 - i * 2], rot: [PI - .3, 0, .3], seg: 5, flat: true }))]),
        // ears: one whole, one torn with a tag
        extrude([[-12, 0], [12, 0], [9, 20], [-2, 38]], 7, F, { at: [-2, 27, 20], rot: aim([-.35, .55, 1], [.8, .7, -.1]), bevel: 2, top: SK }), extrude([[-12, 0], [12, 0], [11, 16], [3, 11], [-1, 29], [-8, 24]], 7, F, { at: [-2, 27, -20], rot: aim([-.35, .55, -1], [.8, .7, .1]), bevel: 2, top: SK }), torus(6, 2.2, GOLD, { at: [-8, 40, -43], seg: 8 }),
        // tusks: the left one whole and huge, the right one broken and bound with iron
        tusk(T1, 11, CREAM, { seg: 8, band: '#e3c48f' }), horn(T2, u => 11 - 3.5 * u, CREAM, { steps: 8, seg: 8, band: '#e3c48f' }), cone(7.6, 8, '#c49a68', { at: [61, 25, -49], rot: [.3, 0, .5], seg: 6, flat: true }), torus(9.4, 3.6, IRON, { at: [50, -5, -47], rot: upTo([19, 18, -10]).map((v, i) => i ? v : v + PI / 2), seg: 8 }), both(tusk([[40, -26, 17], [52, -26, 27], [58, -10, 31]], 6, CREAM, { steps: 5, seg: 6 })));
      const hoof = [both(box(17, 12, 11, FD, { at: [6, -40, 6.5], rot: [0, -.1, 0], bevel: 3, top: '#6a525c' })), torus(12, 2.5, HOT, { at: [0, -31, 0], rot: [PI / 2, 0, 0], seg: 8, glow: 1 })];
      const front = join(limb([[0, 10, 0], [2, -12, 0], [0, -34, 0]], 22, 11, F, { steps: 4, seg: 8, top: FL }), hoof, range(4, i => { const a = i / 4 * PI * 2 + .7; return cone(7, 17, FD, { at: [cos(a) * 13, -18, sin(a) * 13], rot: [PI + sin(a) * .3, 0, cos(a) * .3], seg: 5, flat: true }); }));
      const back = join(limb([[2, 10, 0], [7, -8, 0], [-5, -20, 0], [0, -34, 0]], 21, 10.5, F, { steps: 5, seg: 8, top: FL }), hoof);
      // bristles: dark roots, burning tips
      const mane = join(range(8, i => { const x = 44 - i * 14, h = 52 - abs(i - 2.2) * 5; return range(i > 5 ? 1 : 3, q => { const z = i > 5 ? 0 : (q - 1) * (15 - i), l = h - abs(q - 1) * 10, a = [x - 26, i > 4 ? -6 - (i - 4) * 4 : 0, z], v = [-.75, 1, (q - 1) * .4].map(s => s / 1.28); return [spike(a, v, 10, l, FD, { top: '#ff6a2a', seg: 5 }), spike(a.map((s, n) => s + v[n] * l * .52), v, 4.6, l * .44, '#ff7a2a', { top: FIRE, seg: 5, glow: 1 })]; }); }));
      const puff = join(rock(13, '#5d4a56', { detail: 1 }), rock(11, '#8b7480', { at: [-13, 9, 8], detail: 1 }), rock(8, '#8b7480', { at: [-10, 7, -13] }), rock(5, HOT, { at: [9, -9, 9], glow: 1 }), rock(4, FIRE, { at: [5, -10, -9], glow: 1 }));
      const A = [34, 45, 30], B = [-46, 45, 25], P = [40, 30];
      return {
        parts: { body: { geo: body }, mane: { geo: mane, at: [30, 126, 0], parent: 'body' }, head: { geo: head, at: [68, 70, 0], parent: 'body' }, puff: { geo: puff, at: [-46, 150, 0], parent: 'body' }, ...legs(front, back, A, B) },
        pose(p, e, t) {
          const k = wind(e, t), d = e.dash ? 1 - k : 0, on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 2.4), j = sin(t * 46) * k, g = sin(t * 17) * d;
          gait(p, e, t, d, .42, 9, 6);
          const a = -k * .13 + g * .09; hinge(p.body, [0, 0], P, a); for (const n of ['legBR', 'legBL']) { hinge(p[n], B, P, a); p[n].rz -= a + k * .3; p[n].y -= k * 6; } p.legFR.rz += k * (.3 + sin(t * 16) * .65); p.legFR.y += k * (5 + cos(t * 16) * 5); // digs with one hoof
          p.body.y += b * 1.2 + abs(w) * 3.5 + d * 5; p.body.rx = w * .04; p.body.z = j * 1.2; p.body.x -= k * 8;
          p.head.rz = b * .03 - k * .3 - d * .2 + w * .03; p.head.y = k * 5 + b; p.head.ry = sin(t * .8) * .12 * (1 - k) * (1 - d) + j * .03;
          p.mane.s = 1 + b * .02 + sin(t * 11) * .015 + k * (.42 + sin(t * 20) * .05) + d * .15; p.mane.rz = b * .02 + k * -.1 + d * .16;
          const u = (t * (k ? 1.9 : on ? .9 : .5)) % 1; p.puff.x = -u * (30 + d * 50); p.puff.y = u * 34 - 14; p.puff.z = sin(u * 5) * 5; p.puff.ry = t * .6; p.puff.s = (u < .25 ? u * 4 : (1 - u) * 1.33) * (1 + k * .5) + .001;
        },
      };
    },

    // ---------- White Mammoth ----------
    34() {
      const W = '#ffffff', W2 = '#9db8d6', M = '#a9bfd8', ML = '#d3e1ef', L = '#6f8cb2', LL = '#a6bcd6', SK = '#6d5566', SKL = '#a5808a', ICE = '#4fbbe6', ICEL = '#e4fbff', IV = '#f6e3b4', IVD = '#d8b77e', RUG = '#b8323c';
      const ice = (at, dir, r, len) => spike(at, dir, r, len, ICE, { top: ICEL, glow: .3 });
      const hair = (rx, rz, x, y, h, r2, n, drop, c, top) => coat([[1, y], [r2, y + h * .62], [r2 * .55, y + h]], n, drop, c, { top, scale: [rx, 1, rz], at: [x, 0, 0] });
      const body = join(ball(1, L, { at: [-8, 82, 0], scale: [74, 46, 50], seg: 12 }),
        // three layers of fur, dark below and white on top, the shoulders higher than the hips
        hair(78, 58, -10, 48, 40, .9, 11, 17, L, LL), hair(75, 57, -10, 74, 38, .88, 11, 17, M, ML), hair(62, 53, -22, 101, 36, .84, 10, 16, W2, W), lathe([[33, 0], [20, 10], [0, 13]], W, { seg: 10, flat: true, scale: [1, 1, .86], at: [-22, 136, 0] }),
        hair(47, 55, 24, 112, 42, .86, 10, 18, W2, W), lathe([[26, 0], [16, 9], [0, 12]], W, { seg: 10, flat: true, scale: [1, 1, 1.1], at: [24, 153, 0] }),
        horn([[-80, 98, 0], [-94, 84, 0], [-96, 60, 0]], u => 7 - 3 * u, M, { steps: 4, seg: 6 }), cone(9, 24, L, { at: [-96, 50, 0], rot: [PI, 0, 0], seg: 5, flat: true, top: LL }),
        // ice grown over the hips
        ice([-38, 142, 4], [-.5, 1, .05], 13, 50), ice([-54, 134, -12], [-1, .9, -.35], 11, 40), ice([-56, 130, 15], [-1, .7, .6], 10, 34), ice([-24, 146, -13], [-.2, 1, -.55], 9, 32), ice([-68, 114, 2], [-1, .45, 0], 10, 32), ice([-20, 143, 21], [0, .8, .75], 7.5, 25), [[-36, 141, 0, 24], [-58, 125, -4, 20]].map(([x, y, z, r]) => rock(r, ICEL, { at: [x, y, z], scale: [1.1, .4, 1], glow: .2 })),
        // blanket and broken seat of an old war saddle
        moved(join(both([box(38, 36, 5, RUG, { at: [0, -17, 55], rot: [-.32, 0, 0], bevel: 1, top: '#e0584c' }), box(39, 5, 6, GOLD, { at: [0, -30, 60], rot: [-.32, 0, 0], bevel: 1 }), range(4, i => cone(4, 12, GOLD, { at: [-14 + i * 9.3, -40, 63], rot: [PI, 0, 0], seg: 4 })), extrude([[-8, 0], [0, 9], [8, 0], [0, -9]], 3, CREAM, { at: [0, -16, 58.5], rot: [-.32, 0, 0], bevel: 0 })]), box(38, 7, 92, RUG, { at: [0, 6, 0], bevel: 2, top: '#e0584c' }), box(30, 7, 40, WOOD, { at: [0, 13, 0], bevel: 1.5, top: WOODL }), [[-12, -17, 30, .1], [12, -17, 13, .2], [-12, 17, 22, -.15], [12, 17, 36, .12]].map(([x, z, h, r]) => bar([x, 14, z], [x + r * 20, 14 + h, z * 1.050], 3, WOODD, { top: WOOD })), bar([-10, 42, -18], [-13, 33, 18], 2.6, WOODL), extrude([[0, 0], [24, -3], [18, -10], [26, -18], [0, -17]], 2.6, GOLD, { at: [14, 49, 18], rot: [0, .5, .1], bevel: 0 })), { at: [16, 153, 0], rot: [0, 0, .06] }));
      const head = join(ball(1, SK, { at: [8, -8, 0], scale: [34, 38, 32], seg: 11, top: SKL }), box(28, 30, 32, SK, { at: [32, -20, 0], rot: [0, 0, -.25], bevel: 8, top: SKL }),
        // high crown of hair, fringe over the eyes
        coat([[40, 6], [39, 24], [28, 44], [12, 57], [0, 60]], 9, 16, W2, { top: W, scale: [.95, 1, 1], at: [-1, 0, 0] }), coat([[31, 38], [21, 58], [0, 74]], 7, 13, W2, { top: W, at: [2, 0, 0] }), [[0, 1], [-13, .8], [13, .8]].map(([z, q]) => horn([[24, 30, z * .7], [40, 19, z], [48, 0, z * 1.2], [47, -14 * q, z * 1.15]], u => 9.5 * (1 - u) + .6, W2, { steps: 5, seg: 5, top: W })),
        both([ball(7, INK, { at: [32, -7, 22], seg: 7 }), ball(4.6, '#ffcf4a', { at: [34.5, -6.5, 24.5], seg: 7, glow: 1 }), box(20, 7, 11, SK, { at: [32, 2.5, 23], rot: [.25, 0, -.35], bevel: 2 }),
          // ear flap under its own tuft
          extrude([[-14, 12], [6, 14], [13, -2], [7, -25], [-6, -34], [-16, -14]], 8, M, { at: [-10, 6, 43], rot: [-.2, -.45, 0], bevel: 2, top: W }), extrude([[-7, 6], [3, 7], [7, -4], [2, -19], [-8, -10]], 3, SKL, { at: [-7, 4, 48.5], rot: [-.2, -.45, 0], bevel: 0 }),
          // cheek and beard hair
          range(4, i => cone(9.5, 32 - i * 3, i % 2 ? M : W2, { at: [-8 + i * 11, -44, 27 - i * 4], rot: [PI - .15, 0, .1], seg: 5, flat: true, top: W })), torus(13, 4, SKL, { at: [32, -34, 18], rot: [1.2, .5, 0], seg: 9 })]),
        // tusks sweep out, down, and cross high in front. One is snapped and capped with gold
        tusk([[26, -30, 17], [48, -62, 36], [84, -70, 50], [116, -46, 44], [124, -12, 20], [112, 10, 0]], 12.5, IV, { steps: 17, seg: 8, band: IVD, top: '#fffbe8' }), horn([[26, -30, -17], [48, -62, -36], [82, -69, -50], [106, -52, -47]], u => 12.5 - 4 * u, IV, { steps: 11, seg: 8, band: IVD, top: '#fffbe8' }), cyl(10, 10.5, 13, GOLD, { at: [105, -53, -47], rot: upTo([26, 19, 3]), seg: 8 }), cone(9, 10, IVD, { at: [113, -47, -46], rot: upTo([26, 19, 3]), seg: 6, flat: true }), torus(12, 3, GOLD, { at: [54, -65, 40], rot: [0, PI / 2 - .4, .3], seg: 9 }), range(3, i => cone(4, 15 + i % 2 * 7, ICE, { at: [66 + i * 11, -86 + i, 46 + i], rot: [PI, 0, 0], seg: 5, flat: true, glow: .3, top: ICEL })));
      const ribs = (pts, r0, r1, n) => horn(pts, (u, i) => (r0 + (r1 - r0) * u) * (i % 2 ? 1.08 : .92), SK, { steps: n, seg: 8, band: SKL });
      const trunk = join(ribs([[-6, 6, 0], [6, -16, 0], [8, -40, 0], [4, -52, 0]], 17, 12.5, 8));
      const tip = join(ribs([[0, 4, 0], [2, -16, 0], [12, -32, 0], [26, -36, 0]], 12.5, 9, 7), torus(8.5, 3.2, SKL, { at: [28, -36, 0], rot: [0, PI / 2, 0], seg: 8 }), ball(5.6, INK, { at: [29, -36, 0], scale: [.4, 1, 1], seg: 7 }));
      const leg = join(limb([[0, 6, 0], [2, -24, 0], [0, -56, 0]], 25, 19, L, { steps: 4, seg: 9 }), coat([[25, -30], [26, -12], [18, 8]], 6, 14, M, { top: ML }), coat([[25, -50], [22, -36], [19, -26]], 6, 9, L, { top: LL }), cyl(19, 23, 12, SK, { at: [1, -57, 0], seg: 9, flat: true }), [-.8, 0, .8].map(a => ball(6.5, '#e6cfc0', { at: [1 + cos(a) * 21, -59, sin(a) * 21], scale: [.8, .8, 1], seg: 6 })), [-1.3, .4].map(a => ice([cos(a) * 20, -44, sin(a) * 20], [cos(a) * .3, -1, sin(a) * .3], 4.5, 17)));
      const A = [36, 63, 36], B = [-52, 63, 34], P = [-48, 34];
      return {
        parts: { body: { geo: body }, head: { geo: head, at: [68, 122, 0], parent: 'body' }, trunk: { geo: trunk, at: [44, -24, 0], parent: 'head' }, tip: { geo: tip, at: [4, -50, 0], parent: 'trunk' }, ...legs(leg, leg, A, B) },
        pose(p, e, t) {
          const k = wind(e, t), d = e.dash ? 1 - k : 0, on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 1.6), j = sin(t * 38) * k;
          gait(p, e, t, d * .75, .36, 10, 9);
          const a = k * .3; hinge(p.body, [0, 0], P, a); for (const [n, s] of [['legFR', 1], ['legFL', -1]]) { hinge(p[n], A, P, a); p[n].rz += k * (.45 + sin(t * 9) * s * .22); } // up on the hind legs
          p.body.y += b * 1.5 + abs(w) * 4 + d * 5; p.body.rx = w * .05; p.body.z = j * 1.2; p.body.rz -= d * .06;
          p.head.rz = b * .03 + w * .03 + k * .12 - d * .22; p.head.ry = sin(t * .6) * .1 * (1 - k) + w * .05; p.head.rx = -w * .04 + j * .02;
          // the trunk feels around, and goes straight up to trumpet
          p.trunk.rz = .1 + sin(t * 1.4) * .12 + w * .12 + k * 1.75 + d * .5; p.trunk.rx = sin(t * .9) * .2 * (1 - k) + w * .1; p.tip.rz = sin(t * 1.4 - .9) * .25 + k * .75 + d * .4; p.tip.rx = sin(t * .9 - .8) * .25 * (1 - k); p.tip.s = 1 + k * (.12 + sin(t * 22) * .04);
        },
      };
    },
  };
  for (const n in make) K.def('boss:' + n, () => ({ cap: 2, ink: 2, ...make[n]() }));
})();
