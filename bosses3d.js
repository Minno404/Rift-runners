'use strict';
// The 5 district bosses as jointed models: keys boss:10 Warden Brask, boss:11 Mother Static, boss:12 The Tollkeeper, boss:13 Old Cinder, boss:14 Father Frost.
if (window.THREE) (() => {
  const K = Kit, T = THREE, { box, cyl, cone, ball, rock, torus, lathe, extrude, moved, mirror } = K, join = (...l) => K.join(l), PI = Math.PI, { sin, cos, abs, max } = Math;
  const INK = K.INK, CORAL = '#ff5a48', BONE = '#ead6ae', CREAM = '#fff0c4', GOLD = '#e8b84a';
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const both = g => { g = join([g]); return [g, mirror(g)]; };
  // tapered tube through pts, radius(0..1) gives the thickness, capped by shrinking to a point
  const horn = (pts, radius, c, o = {}) => {
    const n = o.steps || 14, m = o.seg || 7, curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(curve, n, 1, m), a = g.attributes.position, q = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, q); const r = radius(i / n, i); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(a, k).sub(q).multiplyScalar(r).add(q); a.setXYZ(k, v.x, v.y, v.z); } }
    const out = K.paint(g, c, { flat: true, ...o });
    if (o.band) { const h = new T.Color(o.band), q = out.attributes.color; for (let v = 0; v < q.count; v++) if (Math.floor(v / 6 / m) % 2) q.setXYZ(v, h.r, h.g, h.b); } // every second ring in another colour
    return out;
  };
  const limb = (pts, r0, r1, c, o) => horn(pts, u => r0 + (r1 - r0) * u, c, { steps: 6, ...o });
  // round plate whose face looks along +x
  const disc = (r, h, c, o = {}) => cyl(r, r, h, c, { seg: 16, ...o, rot: [0, 0, -PI / 2] });
  const ringX = (r, tube, c, o = {}) => torus(r, tube, c, { ...o, rot: [0, PI / 2, 0] });
  // flat outline in the z,y plane, thickness along x
  const sheet = (pts, d, c, o = {}) => moved(extrude(pts, d, c, { bevel: 0, ...o }), { rot: [0, PI / 2, 0] });
  // 0..1 wind-up amount, eased per boss so the pose does not pop
  const seen = {};
  const wind = (e, t) => {
    const goal = e.tele > 0 ? 1 : 0; if (e.id == null) return goal;
    const q = seen[e.id]; if (!q || t < q.t || t - q.t > .5) { seen[e.id] = { t, k: goal }; return goal; }
    q.k += (goal - q.k) * (1 - Math.exp((q.t - t) * (goal ? 13 : 20))); q.t = t; return q.k;
  };
  const stride = (p, e, k, lift, step) => { // planted feet, one lifts while the other carries
    const w = e.walk || 0, on = e.moving ? 1 : 0;
    for (const [n, s] of [['legL', 1], ['legR', -1]]) { p[n].y = max(0, sin(w) * s) * lift * on; p[n].x = -cos(w) * s * step * on + k * s * -9; p[n].rz = max(0, sin(w) * s) * .25 * on; }
  };

  const make = {
    // ---------- Warden Brask ----------
    10() {
      const I = '#7e4530', IL = '#a8623f', ID = '#5a2e26', F = '#5d4044', FD = '#432a30', RED = '#9c2b30';
      const rivet = (x, y, z) => rock(3.4, '#ffd9a0', { at: [x, y, z] });
      const leg = join([
        limb([[0, 48, 0], [4, 30, 1], [0, 10, 0]], 19, 17, F, { steps: 4, seg: 8 }), box(48, 17, 36, I, { at: [7, 8.5, 0], bevel: 4 }), box(14, 10, 38, IL, { at: [25, 6, 0], bevel: 3 }),
        box(16, 20, 28, IL, { at: [15, 33, 0], rot: [0, 0, -.15], bevel: 4 }), cone(6, 13, BONE, { at: [26, 35, 0], rot: [0, 0, -1.5], seg: 6 }),
      ]);
      const links = range(10, i => { const a = i / 10 * PI * 2; return torus(8.6, 2.6, i % 2 ? '#d9c49c' : '#a8906c', { at: [cos(a) * 40, 53, sin(a) * 50], rot: [i % 2 ? PI / 2.4 : 0, PI / 2 - a, 0], scale: [1.25, .9, 1], seg: 6 }); });
      const body = join([
        lathe([[0, 40], [33, 42], [37, 56], [36, 68], [44, 92], [46, 108], [36, 122], [18, 128], [0, 129]], I, { seg: 12, flat: true, scale: [.94, 1, 1.2], top: IL }),
        lathe([[38, 48], [40, 50], [40, 60], [38, 62]], '#4a2b2a', { seg: 14, scale: [.96, 1, 1.22] }), links,
        disc(15, 7, GOLD, { at: [40, 55, 0], seg: 10 }), disc(5, 9, INK, { at: [40.5, 58, 0], seg: 8 }), box(9, 13, 5, INK, { at: [40.5, 51, 0], bevel: 0 }),
        // chest plate ridges, belly skirt plates
        box(12, 40, 9, IL, { at: [38, 88, 0], rot: [0, 0, -.12], bevel: 3 }), both(box(10, 9, 46, ID, { at: [36, 76, 22], rot: [0, -.45, 0], bevel: 2.5 })),
        both(join([[37, 100, 20], [37, 86, 25], [30, 100, 38], [30, 86, 42]].map(a => rivet(...a)))),
        range(5, i => box(6, 22, 17, i % 2 ? ID : I, { at: [34 - abs(i - 2) * 6, 38, (i - 2) * 17], rot: [0, (i - 2) * -.3, .12], bevel: 2 })),
        // fur collar
        range(12, i => { const a = i / 12 * PI * 2; return cone(12, 26, i % 2 ? FD : F, { at: [cos(a) * 30, 122, sin(a) * 38], rot: [sin(a) * 1.9, 0, -cos(a) * 1.9], seg: 5, flat: true }); }),
        // back spikes run down the spine
        range(3, i => cone(8, 22, BONE, { at: [-36 - (i === 1 ? 5 : 0), 116 - i * 17, 0], rot: [0, 0, 1.2 + i * .2], seg: 6 })),
      ]);
      // arm: pivot at the shoulder, +z side
      const arm = join([
        ball(27, I, { at: [0, 5, 7], scale: [1.08, .82, 1.05], seg: 12, top: IL }), torus(25, 4, ID, { at: [0, -5, 9], rot: [PI / 2 + .25, 0, 0], seg: 14 }),
        [[-13, 26, 5, .5, .1], [12, 27, 10, -.5, .15], [0, 22, 26, 0, .9]].map(([x, y, z, r, q]) => cone(7.5, 27, BONE, { at: [x, y, z], rot: [q, 0, r], seg: 6 })),
        limb([[0, 0, 8], [-2, -24, 20], [10, -48, 24]], 16, 15, F, { steps: 5, seg: 8 }),
        cyl(20, 17, 24, I, { at: [8, -46, 24], rot: [0, 0, .25], seg: 9, flat: true }), torus(19, 3.4, GOLD, { at: [6, -36, 24], rot: [PI / 2, .25, 0], seg: 12 }),
        box(42, 34, 42, I, { at: [16, -72, 24], bevel: 8, top: IL }), range(4, i => box(15, 15, 9.4, IL, { at: [35, -78, 9 + i * 10], bevel: 3 })), box(16, 13, 12, IL, { at: [22, -66, 1], rot: [0, .3, .2], bevel: 3 }),
        range(4, i => cone(4.4, 10, BONE, { at: [38, -66, 9 + i * 10], rot: [0, 0, -1], seg: 5 })),
      ]);
      const curl = horn([[0, 20, 9], [-6, 38, 24], [-22, 46, 42], [-40, 38, 58], [-42, 18, 72], [-22, 4, 80], [4, 6, 84], [16, 22, 84], [4, 32, 86], [-8, 26, 88]], (u, i) => (u > .97 ? 1.5 : (17 - 10.5 * u) * (i % 2 ? 1.1 : .88)), '#f3e2bd', { steps: 25, seg: 7, band: '#b08f6c' });
      const head = join([
        box(38, 34, 36, '#c9ac86', { at: [12, 2, 0], rot: [0, 0, -.35], bevel: 7 }), box(36, 24, 25, '#c9ac86', { at: [33, -11, 0], rot: [0, 0, -.55], bevel: 6 }), box(12, 14, 21, '#8a6a58', { at: [48, -21, 0], rot: [0, 0, -.55], bevel: 4 }),
        box(42, 12, 40, I, { at: [9, 20, 0], rot: [0, 0, -.35], bevel: 4, top: IL }), box(42, 8, 12, IL, { at: [36, 5, 0], rot: [0, 0, -.62], bevel: 3 }), box(9, 14, 41, ID, { at: [27, 10, 0], rot: [0, 0, -.5], bevel: 3 }), cone(6, 20, IL, { at: [14, 32, 0], rot: [0, 0, -.5], seg: 6 }),
        both(join([box(10, 8, 9, INK, { at: [30, 1, 16], rot: [0, 0, -.4], bevel: 0 }), ball(5.2, CORAL, { at: [34, 2, 16], glow: 1, seg: 8 }), ball(2.2, INK, { at: [53, -18, 6], seg: 6 }), cone(8, 20, FD, { at: [2, 4, 25], rot: [1.9, 0, .4], seg: 5 })])),
        torus(8, 2.6, GOLD, { at: [52, -29, 0], rot: [0, PI / 2 - .2, 0], seg: 12 }), limb([[34, -22, 0], [34, -36, 0], [28, -46, 0]], 9, 1, FD, { steps: 4, seg: 6 }), both(curl),
      ]);
      const cape = join(range(7, i => { const u = i - 3, z = u * 13.5, len = 80 - abs(u) * 5 + (i % 2) * 14; return moved(extrude([[-8, 0], [8, 0], [11, -len * .6], [9, -len], [0, -len - 11], [-9, -len]], 5, i % 2 ? '#7f2430' : RED, { bevel: 0, top: i % 2 ? '#93303a' : '#c04038' }), { rot: [0, PI / 2, 0], at: [-(i % 2) * 3 + abs(u) * 3.5, 0, z] }); }), range(7, i => rock(13, i % 2 ? F : FD, { at: [abs(i - 3) * 4, 2, (i - 3) * 13] })));
      const chain = join(range(3, i => torus(7, 2.5, i % 2 ? '#d9c49c' : '#a8906c', { at: [0, -6 - i * 11, 0], rot: [0, i % 2 * PI / 2, 0], scale: [.8, 1.15, .8], seg: 6 })), rock(10, '#6d6470', { at: [0, -36, 0] }), range(4, i => cone(4, 9, BONE, { at: [cos(i * PI / 2) * 11, -36, sin(i * PI / 2) * 11], rot: [sin(i * PI / 2) * PI / 2, 0, -cos(i * PI / 2) * PI / 2], seg: 5 })));
      return {
        parts: { legL: { geo: leg, at: [0, 0, -26] }, legR: { geo: leg, at: [0, 0, 26] }, body: { geo: body }, head: { geo: head, at: [30, 122, 0], parent: 'body' }, armL: { geo: mirror(arm), at: [0, 110, -52], parent: 'body' }, armR: { geo: arm, at: [0, 110, 52], parent: 'body' }, cape: { geo: cape, at: [-42, 116, 0], parent: 'body' }, chain: { geo: chain, at: [30, 50, 38], parent: 'body' } },
        pose(p, e, t) {
          const k = wind(e, t), on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 2.2), j = sin(t * 48) * k, d = e.dash ? 1 - k : 0;
          stride(p, e, k, 13, 15);
          p.body.y = b * 1.6 + abs(w) * 5 - k * 6 + d * 14; p.body.rx = w * .07; p.body.ry = -w * .08; p.body.rz = -.05 * on + k * .2 - d * .4; p.body.z = j * 1.2;
          p.head.rz = .18 + b * .035 - k * .4 - d * .4; p.head.ry = w * .08 + j * .03; p.head.x = k * 8; p.head.y = k * 6;
          for (const [n, s] of [['armL', -1], ['armR', 1]]) { p[n].rz = w * s * -.4 + b * .04 + k * 2.55 - d * 1.2; p[n].rx = k * s * .62 - (1 - k) * s * .06 * (1 + b); }
          p.cape.rz = -.2 - .16 * on + b * .03 + sin(t * 7) * .05 * on - k * .25 - d * .8; p.chain.rz = sin(t * 2.6) * .12 + w * .3; p.chain.rx = b * .1 + j * .1;
        },
      };
    },

    // ---------- Mother Static ----------
    11() {
      const Q = '#c98546', QL = '#ffd58c', QD = '#8f5533', Y = '#ffe14d', V = '#74375a', VD = '#4f2547', VL = '#a55a7c', PLUM = '#55304f', GREY = '#77656c';
      const robe = [[0, 24], [44, 16], [57, 20], [50, 32], [35, 50], [22, 74], [17, 92], [22, 108], [18, 118], [0, 120]];
      const body = join([
        lathe(robe, VD, { seg: 14, flat: true, top: VL }),
        range(7, i => { const a = (i + .5) / 7 * PI * 2; return moved(extrude([[-14, -8], [0, -20], [14, -8], [10, 26], [0, 52], [-10, 26]], 6, i % 2 ? '#8d4468' : '#3f1f3c', { bevel: 0, rot: [-.62, 0, 0] }), { rot: [0, PI / 2 - a, 0], at: [cos(a) * 53, 22, sin(a) * 53] }); }),
        // glowing copper rungs down the front, coil belt, shoulder mantle
        range(5, i => box(8, 5.5, 20 + i * 4, i % 2 ? Q : QL, { at: [21 + i * i * 1.9, 91 - i * 11.5, 0], rot: [0, 0, .3 + i * .1], bevel: 1.5 })),
        range(2, i => torus(19 + i * 2.2, 3.4, i === 1 ? QL : Q, { at: [0, 88 - i * 6.5, 0], rot: [PI / 2, 0, 0], seg: 11 })),
        lathe([[18, 102], [40, 105], [37, 112], [20, 123], [12, 126]], Q, { seg: 10, flat: true, top: QL, scale: [.8, 1, 1.1] }), range(8, i => { const a = (i + .5) / 8 * PI * 2; return rock(5, Y, { at: [cos(a) * 32, 105, sin(a) * 44], glow: .9 }); }),
        cyl(10, 13, 14, PLUM, { at: [0, 128, 0], seg: 8 }),
      ]);
      const head = join([
        ball(21, PLUM, { at: [-6, 14, 0], scale: [1, 1.1, 1], seg: 12 }), limb([[-14, 18, 0], [-32, 2, 0], [-36, -26, 0]], 19, 3, PLUM, { steps: 5, seg: 8 }), both(limb([[-2, 22, 17], [-4, 2, 25], [6, -20, 22]], 9, 2, PLUM, { steps: 5, seg: 6 })),
        // pale mask
        moved(extrude([[-17, 18], [0, 24], [17, 18], [19, 2], [10, -15], [0, -25], [-10, -15], [-19, 2]], 11, '#f8e8cf', { bevel: 3 }), { rot: [0, PI / 2, 0], at: [15, 11, 0] }), cone(3.6, 13, '#e0c5a4', { at: [24, 9, 0], rot: [0, 0, -.35], seg: 4 }),
        both(join([box(5, 8, 12, INK, { at: [22, 14, 8.5], rot: [-.3, 0, 0], bevel: 0 }), ball(3.7, CORAL, { at: [24.5, 14, 8.5], glow: 1, seg: 7 }), box(3, 11, 2.6, CORAL, { at: [23, 3, 8.5], bevel: 0 })])), box(3, 2.6, 9, INK, { at: [22.6, -5, 0], bevel: 0 }),
        // coil crown: stacked rings, two horns with bulbs, tall centre bulb
        range(4, i => torus(20 - i * 3.6, 5.6, i % 2 ? QL : Q, { at: [-8, 31 + i * 8.5, 0], rot: [PI / 2, 0, 0], seg: 9 })), cyl(5, 15, 34, QD, { at: [-4, 44, 0], seg: 8 }), cyl(3, 4, 12, GREY, { at: [-4, 64, 0], seg: 6 }), ball(11, Y, { at: [-4, 74, 0], glow: 1, seg: 9 }),
        both(join([limb([[-4, 28, 18], [-6, 30, 40], [-6, 52, 46]], 6, 4.5, Q, { steps: 7, seg: 7 }), ball(8.5, Y, { at: [-6, 58, 46], glow: 1, seg: 8 }), torus(7, 2.6, QL, { at: [-6, 45, 45], rot: [PI / 2, 0, 0], seg: 6 })])),
      ]);
      const arm = join([
        limb([[0, 0, 0], [4, -10, 26], [18, -24, 38]], 11, 13, V, { steps: 6, seg: 8, top: VL }), limb([[12, -20, 33], [17, -36, 38], [14, -52, 38]], 14, 2, VD, { steps: 4, seg: 6 }), torus(12, 3.6, Q, { at: [18, -24, 38], rot: [.4, 1, 0], seg: 8 }), rock(9.5, '#f3dfc2', { at: [25, -28, 41] }),
        range(4, i => limb([[27, -28, 36 + i * 4], [38, -28, 32 + i * 7], [46, -35, 30 + i * 8]], 3.6, 1.2, '#f3dfc2', { steps: 3, seg: 5 })),
      ]);
      const rods = join(range(6, i => { const a = i / 6 * PI * 2, r = 76; return moved(join([cyl(6, 6, 48, GREY, { seg: 6 }), cyl(8.6, 8.6, 8, Q, { at: [0, 15, 0], seg: 7 }), cyl(8.6, 8.6, 8, Q, { at: [0, -13, 0], seg: 7 }), cyl(7.2, 7.2, 5, Y, { at: [0, 1, 0], seg: 6, glow: 1 }), ball(10, Y, { at: [0, 30, 0], glow: 1, seg: 7 }), cone(6, 11, QL, { at: [0, -29, 0], rot: [PI, 0, 0], seg: 6 })]), { at: [cos(a) * r, 0, sin(a) * r], rot: [sin(a) * .22, 0, -cos(a) * .22] }); }));
      const tent = o => join(range(5, i => { const a = (i + o) / 5 * PI * 2, x = cos(a), z = sin(a); return [limb([[x * 22, 0, z * 22], [x * 34, -14, z * 34], [x * 40, -24, z * 40], [x * 56, -25, z * 56]], 9, 4, o ? V : PLUM, { steps: 4, seg: 5 }), rock(6, Y, { at: [x * 57, -24, z * 57], glow: 1 })]; }));
      // lightning between the three crown bulbs, and arcs from the crown to three rods that only show in the wind-up
      const zig = (a, b, n, r, c) => { const q = range(n + 1, i => { const u = i / n, o = i && i < n ? (i % 2 ? 6 : -6) : 0; return [a[0] + (b[0] - a[0]) * u + o * .5, a[1] + (b[1] - a[1]) * u + o, a[2] + (b[2] - a[2]) * u]; }); return range(n, i => { const A = new T.Vector3(...q[i]), B = new T.Vector3(...q[i + 1]), d = B.clone().sub(A), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return cyl(r, r, d.length() + r, c, { seg: 4, glow: 1, at: A.add(B).multiplyScalar(.5).toArray(), rot: [e.x, e.y, e.z] }); }); };
      const spark = join([both(join(zig([-6, 0, 0], [-6, -16, 46], 5, 1.8, '#fff8c9')))]);
      const storm = join(range(3, i => { const a = i / 3 * PI * 2; return zig([0, 68, 0], [cos(a) * 81, 32, sin(a) * 81], 5, 1.7, '#fff8c9'); }));
      return {
        parts: { body: { geo: body }, tentA: { geo: tent(0), at: [0, 28, 0], parent: 'body' }, tentB: { geo: tent(.5), at: [0, 28, 0], parent: 'body' }, head: { geo: head, at: [2, 126, 0], parent: 'body' }, spark: { geo: spark, at: [2, 74, 0], parent: 'head' }, armL: { geo: mirror(arm), at: [2, 112, -30], parent: 'body' }, armR: { geo: arm, at: [2, 112, 30], parent: 'body' }, rods: { geo: rods, at: [0, 78, 0], parent: 'body' }, storm: { geo: storm, parent: 'rods' } },
        pose(p, e, t) {
          const k = wind(e, t), on = e.moving ? 1 : 0, b = sin(t * 1.8), w = sin((e.walk || 0) * .7), f = Math.floor(t * 16);
          p.body.y = 14 + b * 4 + k * 12; p.body.rz = -.13 * on + k * .16; p.body.rx = w * .05 * on;
          p.head.rz = .3 + b * .04 + k * .12 + .06 * on; p.head.ry = sin(t * .9) * .1 * (1 - k); p.head.rx = sin(t * 40) * .025 * k;
          for (const [n, s] of [['armL', -1], ['armR', 1]]) { p[n].rx = s * (sin(t * 1.8 + s) * .1 - k * 1.25); p[n].rz = b * .08 + k * .55; }
          p.rods.ry = -t * .9 - k * 2.4; p.rods.y = sin(t * 2.4) * 3 + k * 34; p.rods.s = 1 + k * .22;
          p.tentA.ry = sin(t * 1.6) * .16; p.tentB.ry = -sin(t * 1.9) * .16; p.tentA.y = sin(t * 3.1) * 3; p.tentB.y = -sin(t * 3.1) * 3; p.tentA.s = 1 + sin(t * 2.2) * .05; p.tentB.s = 1 - sin(t * 2.2) * .05;
          p.spark.ry = f % 2 * PI; p.spark.s = f % 5 === 3 && !k ? 0 : 1 + k * .15; p.storm.s = k > .3 ? 1 : 0; p.storm.ry = f * PI / 3; p.body.s = .93;
        },
      };
    },

    // ---------- The Tollkeeper ----------
    12() {
      const W = '#d8b57a', WL = '#f0d79c', WD = '#8f5f49', C = '#96382c', CL = '#bf553a', CD = '#64252a', G = '#6d6470', GL = '#93858e', R = '#c9432f', TIM = '#5a3527';
      const shell = join([
        lathe([[0, 22], [34, 24], [52, 34], [56, 44], [48, 56], [30, 62], [0, 63]], C, { seg: 12, flat: true, scale: [1.02, 1, 1.12], top: CL }), lathe([[54, 38], [60, 41], [60, 45], [54, 48]], CL, { seg: 12, flat: true, scale: [1.02, 1, 1.12] }),
        range(10, i => { const a = (i - 4.5) * .34; return cone(6, 16, BONE, { at: [cos(a) * 59, 43, sin(a) * 65], rot: [sin(a) * PI / 2, 0, -cos(a) * PI / 2], seg: 5 }); }),
        // mouth plates and whiskers under the counter
        both(join([box(14, 20, 11, CD, { at: [55, 32, 9], rot: [0, -.25, .2], bevel: 3 }), limb([[56, 40, 22], [80, 52, 30], [92, 40, 38]], 3, 1.2, CD, { steps: 6, seg: 5 })])),
      ]);
      const leg = (i, s) => { const a = [.75, 1.45, 2.2][i], x = cos(a), z = sin(a), q = r => [x * r, z * r]; const P = (r, y) => [q(r)[0], y, q(r)[1]]; const g = join([limb([P(44, 36), P(66, 50), P(82, 46)], 10, 10, C, { steps: 4, seg: 7, top: CL }), rock(11, CL, { at: P(82, 46) }), limb([P(82, 47), P(92, 26), P(95, 0)], 9, 1.5, CD, { steps: 4, seg: 6 })]); return s > 0 ? g : mirror(g); };
      const planks = (n, f) => range(n, f);
      // letters on the sign, strokes as [z, y, width, height, turn] seen from the front
      const L = { P: [[-4, 0, 4, 18], [1, 7, 9, 4], [1, -.5, 9, 4], [5, 3, 4, 11]], A: [[-4.5, -1, 4, 16], [4.5, -1, 4, 16], [0, 7, 9, 4], [0, -1, 7, 4]], Y: [[0, -4, 4, 11], [-3.6, 5, 4, 10, .45], [3.6, 5, 4, 10, -.45]] };
      const text = join(['P', 'A', 'Y'].map((c, i) => L[c].map(([z, y, w, h, r]) => box(4, h, w, INK, { bevel: 0, at: [4, y, -(z + (i - 1) * 17)], rot: [r || 0, 0, 0] })))), sign = join([box(9, 34, 66, GOLD, { bevel: 3 }), text, moved(text, { rot: [0, PI, 0] }), both(ball(5, '#fff0a0', { at: [0, 19, 31], glow: 1, seg: 7 }))]);
      const prof = [[-46, 0], [40, 0], [39, 7], [18, 26], [-20, 26], [-44, 7]];
      const booth = join([
        box(66, 66, 74, W, { at: [0, 33, 0], bevel: 3, top: WL }), both(box(9, 70, 9, WD, { at: [32, 34, 36], bevel: 2 })), both(box(9, 70, 9, WD, { at: [-32, 34, 36], bevel: 2 })),
        // window with a warm light and the counter
        box(5, 44, 58, TIM, { at: [32.5, 41, 0], bevel: 1.5 }), box(4, 35, 48, '#ffc457', { at: [34, 41, 0], bevel: 0, glow: 1 }), box(22, 7, 66, '#8a4f33', { at: [42, 20, 0], bevel: 2, top: '#b87345' }), both(box(6, 12, 5, TIM, { at: [40, 11, 24], bevel: 1 })),
        range(3, i => cyl(5, 5, 3, GOLD, { at: [46, 25 + i * 3, 22], seg: 8 })), cyl(7, 8, 4, GL, { at: [45, 25, -20], seg: 9 }), ball(5.5, GOLD, { at: [45, 28, -20], seg: 7 }),
        // side planks, back door
        both(join([planks(3, i => box(52, 4, 3, WD, { at: [0, 14 + i * 18, 37], bevel: 0 })), box(26, 22, 4, TIM, { at: [0, 40, 37.5], bevel: 1 }), box(19, 15, 4, '#ffc457', { at: [0, 40, 38.6], bevel: 0, glow: 1 })])),
        box(4, 50, 34, TIM, { at: [-33, 27, 0], bevel: 1.5 }), box(4, 42, 26, '#8a4f33', { at: [-35, 26, 0], bevel: 1 }), ball(3.4, GOLD, { at: [-38, 27, 8], seg: 6 }),
        // striped awning
        range(7, i => { const z = (i - 3) * 14, c = i % 2 ? '#f6e3bb' : R; return [moved(extrude(prof, 14.1, c, { bevel: 0 }), { at: [0, 62, z] }), [-45, 39].map(x => disc(7, 5, c, { at: [x, 62, z], seg: 10 }))]; }),
        both([0, 1, 2, 3, 4].map(i => cyl(7, 7, 4, i % 2 ? '#f6e3bb' : R, { at: [(i - 2) * 16, 63, 48.5], rot: [PI / 2, 0, 0], seg: 10 }))), box(34, 5, 94, TIM, { at: [0, 89, 0], bevel: 1.5 }),
        moved(sign, { at: [-6, 110, 0], rot: [0, 0, .42], scale: [1, 1.2, 1] }),
      ]);
      const gun = join([cyl(9, 14, 10, TIM, { at: [0, 5, 0], seg: 8 }), box(34, 24, 24, G, { at: [-4, 17, 0], bevel: 5, top: GL }), cyl(10, 11, 40, G, { at: [28, 18, 0], rot: [0, 0, -PI / 2], seg: 10 }), cyl(13, 13, 7, GOLD, { at: [18, 18, 0], rot: [0, 0, -PI / 2], seg: 10 }), cyl(15, 12, 12, GL, { at: [48, 18, 0], rot: [0, 0, -PI / 2], seg: 10 }), disc(10.5, 3, CORAL, { at: [53.6, 18, 0], seg: 10, glow: 1 }), ball(7, GOLD, { at: [-22, 18, 0], seg: 7 })]);
      const guns = join([moved(gun, { at: [0, 0, 32], rot: [0, -.16, 0] }), moved(gun, { at: [0, 0, -32], rot: [0, .16, 0] })]);
      const claw = k => { const g = join([
        limb([[0, 0, 0], [16, 8, 18], [30, 6, 16]], 10, 12, C, { steps: 5, seg: 7 }), rock(13, CL, { at: [16, 9, 17] }), ball(23, C, { at: [44, 8, 12], scale: [1.15, .75, 1], seg: 10, top: CL }),
        horn([[52, 8, 22], [74, 9, 34], [96, 9, 26], [106, 9, 8]], u => 15 * (1 - u) + 1.5, C, { steps: 8, seg: 7, top: CL }), horn([[52, 8, 2], [72, 8, -10], [90, 8, -8], [100, 8, 0]], u => 12 * (1 - u) + 1.5, CL, { steps: 7, seg: 7 }),
        range(3, i => cone(4, 9, CREAM, { at: [68 + i * 11, 9, 19 - i * 1.5], rot: [-PI / 2, 0, 0], seg: 5 })), range(3, i => cone(5, 11, BONE, { at: [34 + i * 11, 24, 14], seg: 5 })),
      ]); return moved(g, { scale: [k, k, k] }); };
      const barrier = join([range(6, i => box(8.5, 9, 15.2, i % 2 ? '#f6e3bb' : R, { at: [0, 0, 8 + i * 15], bevel: 0 })), cyl(10, 10, 14, G, { rot: [0, 0, PI / 2], seg: 10 }), ball(6.5, '#ffd04f', { at: [0, 0, 98], glow: 1, seg: 8 })]);
      const keeper = join([ball(18, '#5a3050', { scale: [.75, 1, 1], seg: 12 }), both(join([ball(6.8, CORAL, { at: [11, 3, 7.4], glow: 1, seg: 9 }), ball(2.9, INK, { at: [16.5, 3, 7.4], seg: 6 }), box(4, 3, 11, INK, { at: [13, 10.5, 8], rot: [-.35, 0, 0], bevel: 0 })])), cyl(10, 12, 7, '#3f6f6a', { at: [-3, 17, 0], seg: 10 }), box(9, 3.4, 20, '#2f5552', { at: [6, 15.5, 0], bevel: 1 })]);
      return {
        parts: { shell: { geo: shell }, legsA: { geo: join(leg(0, 1), leg(1, -1), leg(2, 1)) }, legsB: { geo: join(leg(0, -1), leg(1, 1), leg(2, -1)) }, booth: { geo: booth, at: [-6, 58, 0], parent: 'shell' }, guns: { geo: guns, at: [-4, 90, 0], parent: 'booth' }, keeper: { geo: keeper, at: [43, 37, 0], parent: 'booth' }, clawL: { geo: mirror(claw(.8)), at: [30, 38, -46], parent: 'shell' }, clawR: { geo: claw(1), at: [30, 38, 46], parent: 'shell' }, bar: { geo: barrier, at: [54, 13, -44], parent: 'booth' } },
        pose(p, e, t) {
          const k = wind(e, t), on = e.moving ? 1 : 0, w = sin((e.walk || 0) * 1.6), c = cos((e.walk || 0) * 1.6), b = sin(t * 2), j = sin(t * 46) * k;
          p.legsA.y = max(0, w) * 10 * on; p.legsB.y = max(0, -w) * 10 * on; p.legsA.ry = c * .15 * on; p.legsB.ry = -c * .15 * on; p.legsA.x = -c * 5 * on; p.legsB.x = c * 5 * on;
          p.shell.y = b * 1.5 + abs(w) * 3 * on + k * 12; p.shell.rx = w * .05 * on; p.shell.rz = k * .17; p.shell.z = j;
          p.booth.rx = -w * .06 * on + b * .012; p.booth.rz = -.03 * b;
          p.guns.x = -k * 13 + j; p.guns.y = k * 9; p.guns.rz = -.1 + sin(t * 1.4) * .04 + k * .12; p.guns.s = 1 + k * .16;
          p.keeper.z = sin(t * 1.1) * 7 * (1 - k); p.keeper.y = b * 1.5 + k * 3; p.keeper.x = k * 9; p.keeper.rz = .4;
          for (const [n, s] of [['clawL', -1], ['clawR', 1]]) { p[n].rz = sin(t * 2 + s) * .08 + k * 1.0; p[n].ry = s * (.1 * w * on - .3 - k * .45 + .06 * b); p[n].y = k * 14; }
          p.bar.rx = .04 * b - k * 1.25;
        },
      };
    },

    // ---------- Old Cinder ----------
    13() {
      const I = '#6b4b4e', IL = '#94706a', ID = '#46303a', B = '#7d4030', BL = '#ad6242', FIRE = '#ff7a2e', HOT = '#ffc94f', WHITE = '#fff0b0';
      const crack = (pts, r = 2.6) => limb(pts, r, r, CORAL, { steps: pts.length - 1, seg: 4, glow: 1 });
      const leg = join([cyl(18, 21, 34, I, { at: [0, 30, 0], seg: 9, flat: true, top: IL }), box(50, 19, 42, B, { at: [8, 9.5, 0], bevel: 5 }), box(16, 12, 44, BL, { at: [26, 7, 0], bevel: 3 }), torus(20, 4, BL, { at: [0, 24, 0], rot: [PI / 2, 0, 0], seg: 8 }), range(3, i => ball(3, '#e9b98d', { at: [36, 9, (i - 1) * 13], seg: 5 }))]);
      const face = join([disc(37, 10, B, { at: [-3, 0, 0], seg: 14 }), ringX(34, 6, BL, { at: [2, 0, 0], seg: 14 }), disc(31, 5, '#c93c24', { at: [1.5, 0, 0], seg: 16, glow: 1 }), disc(23, 5, FIRE, { at: [2.2, -6, 0], seg: 14, glow: 1 }), disc(15, 5, HOT, { at: [2.9, -12, 0], seg: 12, glow: 1 }), range(8, i => { const a = i / 8 * PI * 2; return rock(4, '#e9b98d', { at: [8, sin(a) * 34, cos(a) * 34] }); }), range(3, i => box(4, i === 1 ? 62 : 54, 3.4, INK, { at: [10, 0, (i - 1) * 16], bevel: 0 })), box(4, 3.4, 62, INK, { at: [10, 3, 0], bevel: 0 })]);
      const chim = join([limb([[-14, 96, 28], [-24, 124, 38], [-26, 158, 42]], 18, 13, I, { steps: 4, seg: 9, top: IL }), cyl(18, 16, 14, B, { at: [-26, 160, 42], seg: 10, flat: true, top: BL }), cyl(13, 13, 3, FIRE, { at: [-26, 167, 42], seg: 10, glow: 1 }), cyl(8, 8, 3, HOT, { at: [-26, 168.5, 42], seg: 8, glow: 1 }), torus(17, 3.4, BL, { at: [-24, 132, 40], rot: [PI / 2 - .12, 0, 0], seg: 10 })]);
      const body = join([
        lathe([[0, 34], [34, 36], [50, 48], [57, 68], [54, 90], [42, 108], [24, 120], [0, 124]], ID, { seg: 14, flat: true, top: IL, scale: [.95, 1, 1.05] }),
        torus(48, 4.6, B, { at: [0, 101, 0], rot: [PI / 2, 0, 0], scale: [.95, 1.05, 1], seg: 13 }), range(12, i => { const a = (i + .5) / 12 * PI * 2; return rock(4, '#e9b98d', { at: [cos(a) * 50, 101, sin(a) * 55] }); }), torus(47, 4.6, B, { at: [0, 45, 0], rot: [PI / 2, 0, 0], scale: [.95, 1.05, 1], seg: 13 }),
        moved(face, { at: [44, 73, 0], rot: [0, 0, .5] }), both(chim), both(crack([[38, 54, 42], [30, 66, 49], [36, 76, 45], [26, 90, 45]])),
        crack([[-52, 60, -10], [-57, 72, 4], [-53, 82, -6], [-50, 92, 8]], 3), crack([[-40, 60, 38], [-44, 70, 34], [-36, 84, 38]]),
        // coal hopper on the back
        box(26, 30, 48, B, { at: [-50, 104, 0], rot: [0, 0, .25], bevel: 4, top: BL }), range(6, i => rock(9, i % 3 ? '#33222b' : FIRE, { at: [-55 + i % 2 * 11, 121 + i % 3 * 2, -17 + i * 7], rot: [i, i, 0], glow: i % 3 ? 0 : 1 })),
      ]);
      const head = join([
        ball(25, B, { at: [2, 14, 0], scale: [1, 1.02, 1], seg: 12, top: BL }), lathe([[31, 14], [31, 19], [24, 23]], I, { at: [-3, 0, 0], seg: 12, flat: true, top: IL }), torus(29.5, 3.2, ID, { at: [-3, 15, 0], rot: [PI / 2, 0, 0], seg: 14 }), box(48, 7, 9, I, { at: [2, 37, 0], bevel: 2, top: IL }), box(12, 14, 9, BL, { at: [27, 25, 0], bevel: 2 }),
        both(join([box(6, 12, 14, INK, { at: [23, 5, 10], bevel: 0 }), ball(5.4, '#ffd04f', { at: [26, 5, 10], glow: 1, seg: 8 }), disc(8, 6, BL, { at: [0, 10, 25], seg: 8 })])), rock(7, BL, { at: [31, 0, 0] }),
        // iron-grey beard
        [[0, 40, 37], [13, 33, 32], [-13, 33, 32], [23, 24, 21], [-23, 24, 21]].map(([z, len, x]) => cone(11, len, abs(z) === 13 ? '#c2ae9b' : '#e4d5bf', { at: [x - 2, -2 - len / 2 + 4, z * .9], rot: [PI, 0, .15], seg: 6, flat: true })), both(limb([[31, -4, 2], [35, -7, 12], [28, -3, 23]], 6, 2, '#f3e8d2', { steps: 4, seg: 6 })),
      ]);
      const arm = join([
        ball(25, B, { at: [0, 4, 6], scale: [1.05, .9, 1], seg: 12, top: BL }), range(3, i => rock(4, '#e9b98d', { at: [(i - 1) * 13, 24 - abs(i - 1) * 4, 10] })),
        limb([[0, -4, 10], [-2, -26, 22], [10, -48, 25]], 16, 16, I, { steps: 5, seg: 8, top: IL }), cyl(21, 18, 18, B, { at: [9, -46, 25], rot: [0, 0, .2], seg: 9, flat: true }), torus(20, 3, HOT, { at: [10, -55, 25], rot: [PI / 2, 0, 0], seg: 9, glow: 1 }),
        // ember fist: dark crust, molten seams and knuckles
        box(46, 38, 46, '#6a3230', { at: [17, -77, 25], bevel: 9, top: BL }), box(28, 5, 28, FIRE, { at: [17, -95.5, 25], glow: 1, bevel: 2 }), box(16, 5, 16, HOT, { at: [17, -97, 25], glow: 1, bevel: 2 }), range(4, i => box(14, 17, 9.4, '#a3503a', { at: [38, -84, 9 + i * 10.6], bevel: 3 })), range(4, i => ball(5.4, FIRE, { at: [41, -70, 9 + i * 10.6], glow: 1, seg: 6 })), box(16, 15, 12, '#a3503a', { at: [24, -70, 0], bevel: 3 }),
        crack([[-7, -84, 32], [-7, -72, 26], [-7, -80, 14]], 3), crack([[4, -90, 48.5], [14, -76, 49], [24, -86, 48.5], [32, -72, 48]], 3), crack([[2, -57.5, 16], [16, -57, 30], [30, -57.5, 22]], 3), crack([[8, -22, 37], [-2, -30, 39], [6, -38, 41]]),
      ]);
      const fire = join(sheet([[-21, -8], [-13, -20], [0, -25], [13, -20], [21, -8], [17, 8], [10, -2], [1, 20], [-8, 0], [-16, 10]], 3, FIRE, { glow: 1 }), moved(sheet([[-12, -9], [0, -14], [12, -9], [9, 2], [4, -4], [-1, 9], [-6, -3], [-10, 3]], 3, HOT, { glow: 1 }), { at: [1.4, -8, 0] }));
      const puff = s => join([ball(12, '#6d5058', { at: [0, 0, 42 * s], seg: 7, flat: true }), rock(9, '#866770', { at: [-9, 7, 42 * s + 5] }), rock(5, FIRE, { at: [7, -6, 42 * s - 6], glow: 1 }), rock(3.6, HOT, { at: [-6, -10, 42 * s + 8], glow: 1 })]);
      return {
        parts: { legL: { geo: leg, at: [0, 0, -28] }, legR: { geo: leg, at: [0, 0, 28] }, body: { geo: body }, head: { geo: head, at: [19, 128, 0], parent: 'body' }, armL: { geo: mirror(arm), at: [4, 104, -55], parent: 'body' }, armR: { geo: arm, at: [4, 104, 55], parent: 'body' }, fire: { geo: fire, at: [49, 75.6, 0], parent: 'body' }, puffL: { geo: puff(-1), at: [-26, 172, 0], parent: 'body' }, puffR: { geo: puff(1), at: [-26, 172, 0], parent: 'body' } },
        pose(p, e, t) {
          const k = wind(e, t), on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 1.9), j = sin(t * 44) * k, d = e.dash ? 1 - k : 0;
          stride(p, e, k, 11, 12);
          p.body.y = b * 2 + abs(w) * 4 - k * 6 + d * 10; p.body.rx = w * .08; p.body.ry = -w * .07; p.body.rz = -.04 * on + k * .26 - d * .25; p.body.z = j * 1.4;
          p.head.rz = .3 + b * .04 + k * .05; p.head.y = b * 1.2; p.head.ry = sin(t * .8) * .1 * (1 - k);
          for (const [n, s] of [['armL', -1], ['armR', 1]]) { p[n].rz = -w * s * .35 + b * .05 + k * 2.75; p[n].rx = k * s * .34 - (1 - k) * s * .05 * (1 + b); p[n].s = 1 + k * .1; }
          p.fire.rz = .5; p.fire.s = 1 + sin(t * 9) * .05 + sin(t * 23) * .04 + k * .5; p.fire.x = k * 9; p.fire.y = k * 6; p.fire.z = sin(t * 13) * 1.5;
          for (const [n, o] of [['puffL', 0], ['puffR', .5]]) { const u = (t * (k ? 1.6 : .55) + o) % 1; p[n].y = u * 34; p[n].x = -u * 14; p[n].s = 1; p[n].s = (u < .2 ? u * 5 : 1 - (u - .2) * 1.1) || .001; }
        },
      };
    },

    // ---------- Father Frost ----------
    14() {
      const F = '#54749c', FL = '#8fb2d0', FD = '#38506f', SNOW = '#f3fbff', ICE = '#a9ecff', ICE2 = '#58b8e0', HIDE = '#7d5a4a', HIDEL = '#a8795c', HORN = '#e9cf9c', HORND = '#a87f5c', COAT = '#7c2f3c';
      const icicle = (r, len, at, rot = [PI, 0, 0]) => cone(r, len, ICE2, { top: '#ffffff', at, rot, seg: 5, flat: true, glow: .25 });
      const leg = join([
        limb([[0, 52, 0], [5, 32, 2], [-2, 14, 0]], 21, 15, F, { steps: 4, seg: 8, top: FL }), range(6, i => { const a = i / 6 * PI * 2; return cone(9, 20, i % 2 ? SNOW : FL, { at: [cos(a) * 14, 18, sin(a) * 14], rot: [PI + sin(a) * .3, 0, cos(a) * .3], seg: 5, flat: true }); }),
        both(box(34, 15, 15, '#3b2b3a', { at: [10, 7.5, 9.5], rot: [0, -.12, 0], bevel: 4 })), box(20, 14, 26, '#523c4c', { at: [-4, 8, 0], bevel: 4 }),
      ]);
      const star = r => range(10, i => { const a = i / 10 * PI * 2 + PI / 2, q = i % 2 ? r * .48 : r; return [cos(a) * q, sin(a) * q]; });
      const body = join([
        lathe([[0, 38], [38, 41], [48, 56], [49, 76], [54, 98], [49, 118], [30, 130], [0, 133]], F, { seg: 11, flat: true, scale: [.92, 1, 1.12], top: FL }),
        // pale belly fur, open coat, belt
        ball(36, SNOW, { at: [24, 78, 0], scale: [.72, 1.1, .85], seg: 10 }), range(5, i => cone(8, 24, i % 2 ? '#d5e8f4' : SNOW, { at: [45 - abs(i - 2) * 3, 58 - (i % 2) * 5, (i - 2) * 12], rot: [PI, 0, .15], seg: 5, flat: true })),
        both(join([box(15, 58, 25, COAT, { at: [36, 84, 37], rot: [0, -.62, -.04], bevel: 4, top: '#a84a50' }), box(6, 60, 6, GOLD, { at: [46.5, 84, 26], rot: [0, -.62, -.04], bevel: 1.5 })])),
        lathe([[45, 50], [51, 52], [51, 63], [46, 65]], '#3b2b3a', { seg: 13, flat: true, scale: [.96, 1, 1.12] }), box(9, 22, 26, GOLD, { at: [49, 57, 0], bevel: 3 }), box(6, 11, 14, ICE, { at: [52.5, 57, 0], bevel: 2, glow: .7 }),
        // old sheriff star, tipped up so it reads from above
        moved(join([moved(extrude(star(23), 7, '#8a5a24', { bevel: 2 }), { at: [0, 0, -2] }), moved(extrude(star(18), 8, '#ffd04f', { bevel: 1.5 }), { at: [0, 0, 1] }), ball(5, '#fff3c0', { at: [0, 0, 5], seg: 7 })]), { rot: [0, PI / 2, .5], at: [49, 98, 30] }),
        // skirt of fur
        range(13, i => { const a = (i + .5) / 13 * PI * 2; return cone(12, 30, i % 2 ? F : FD, { at: [cos(a) * 43, 42, sin(a) * 50], rot: [PI + sin(a) * .25, 0, cos(a) * .25], seg: 5, flat: true }); }),
        // snow mantle with icicles, ice ridge on the back
        lathe([[52, 108], [57, 114], [47, 128], [26, 136], [0, 138]], SNOW, { seg: 11, flat: true, scale: [.9, 1, 1.18] }), range(12, i => { const a = (i + .5) / 12 * PI * 2, q = abs(sin(a / 2)); return q < .3 ? null : icicle(5.5, 18 + i % 3 * 7, [cos(a) * 49, 101 - i % 3 * 3, sin(a) * 63]); }),
        range(4, i => cone(11 - i, 44 - i * 7, ICE2, { top: '#ffffff', at: [-46 + (i === 0 ? 14 : i === 3 ? 4 : 0), 142 - i * 24, 0], rot: [0, 0, .75 + i * .22], seg: 5, flat: true, glow: .2 })), both(range(2, i => cone(8, 30 - i * 5, ICE2, { top: '#ffffff', at: [-40, 130 - i * 26, 25], rot: [.45, 0, .85 + i * .2], seg: 5, flat: true, glow: .2 }))),
      ]);
      const arm = join([
        ball(28, F, { at: [0, 3, 8], scale: [1, .92, 1], seg: 9, top: FL }), rock(25, SNOW, { at: [-1, 15, 9], scale: [1.1, .55, 1.1], detail: 1 }), range(3, i => icicle(5, 22 - i * 3, [16 - i * 15, 0, 32])),
        limb([[0, -4, 12], [-2, -28, 24], [11, -52, 27]], 20, 17, F, { steps: 5, seg: 8 }), range(7, i => { const a = i / 7 * PI * 2; return cone(9, 24, i % 2 ? SNOW : FL, { at: [10 + cos(a) * 15, -54, 27 + sin(a) * 15], rot: [PI + sin(a) * .35, 0, cos(a) * .35], seg: 5, flat: true }); }),
        box(38, 30, 38, FD, { at: [17, -76, 27], bevel: 9, top: F }), range(4, i => cone(6, 25, ICE2, { top: ICE, at: [38, -87, 13 + i * 9.5], rot: [0, 0, -2.2], seg: 5, flat: true, glow: .3 })), cone(6, 20, ICE2, { at: [27, -84, 4], rot: [-.5, 0, -2.2], seg: 5, flat: true, glow: .3 }),
      ]);
      // antler: one long beam out and up, tines point up and forward, ice on the tips
      const tine = (a, b, r = 5) => { const m = a.map((v, i) => (v + b[i]) / 2 + (i === 1 ? -4 : 0)); return [limb([a, m, b], r, 1.4, HORN, { steps: 4, seg: 5 }), ball(4.6, ICE, { at: b, glow: .8, seg: 6 })]; };
      const antler = join([
        horn([[-4, 28, 12], [-14, 42, 32], [-16, 54, 58], [-4, 76, 80], [10, 104, 86]], u => 9.5 - 7.5 * u, HORN, { steps: 14, seg: 6, band: '#d6b585' }), torus(9, 4, HORND, { at: [-5, 30, 14], rot: [.9, 0, 0], seg: 8 }), ball(5, ICE, { at: [10, 104, 86], glow: .8, seg: 6 }),
        tine([-10, 38, 25], [28, 58, 34], 6), tine([-15, 50, 48], [-20, 94, 46], 6), tine([-15, 54, 58], [22, 78, 68], 6), tine([-8, 70, 75], [-30, 106, 82], 5), tine([-10, 66, 72], [-6, 72, 108], 5),
      ]);
      const head = join([
        box(40, 38, 38, HIDE, { at: [10, 8, 0], rot: [0, 0, -.25], bevel: 9, top: HIDEL }), box(40, 24, 25, HIDEL, { at: [36, -5, 0], rot: [0, 0, -.45], bevel: 7 }), box(13, 17, 27, '#3b2430', { at: [54, -12, 0], rot: [0, 0, -.45], bevel: 5 }), box(20, 5, 9, SNOW, { at: [42, 9, 0], rot: [0, 0, -.45], bevel: 2 }),
        both(join([box(11, 9, 11, INK, { at: [27, 9, 16], rot: [0, 0, -.3], bevel: 0 }), ball(5.6, CORAL, { at: [31, 9.5, 16.5], glow: 1, seg: 8 }), moved(box(24, 11, 17, SNOW, { bevel: 4 }), { at: [27, 19, 14], rot: [.32, 0, -.35] }), ball(2.6, '#0f0a12', { at: [61, -11, 7], seg: 6 }), cone(9, 30, HIDE, { at: [-6, 14, 30], rot: [1.75, 0, .25], seg: 5, top: HIDEL }) ])),
        rock(20, SNOW, { at: [0, 26, 0], scale: [1.1, .6, 1], detail: 1 }), both(antler),
      ]);
      // icicle beard, hangs from the jaw
      const beard = join([[0, 58, 10, 6], [11, 48, 9, 3], [-11, 48, 9, 3], [21, 36, 8, -3], [-21, 36, 8, -3], [6, 34, 7, 16], [-6, 34, 7, 16]].map(([z, len, r, x], i) => cone(r, len, i > 4 ? '#ffffff' : ICE2, { top: '#ffffff', at: [x, 4 - len / 2, z], rot: [PI, 0, .12], seg: 5, flat: true, glow: .25 })), box(26, 13, 44, SNOW, { at: [2, 2, 0], bevel: 5 }), both(limb([[20, 4, 4], [25, 1, 18], [16, -4, 31]], 6, 1.5, SNOW, { steps: 4, seg: 6 })));
      const puff = join([rock(12, '#ffffff', { glow: .6, detail: 1 }), rock(8, '#d8f4ff', { at: [12, 5, 8], glow: .6 }), rock(7, '#d8f4ff', { at: [10, -5, -8], glow: .6 })]);
      const cape = join(range(7, i => { const u = i - 3, len = 74 - abs(u) * 5 + (i % 2) * 13; return moved(extrude([[-9, 0], [9, 0], [11, -len * .6], [9, -len], [0, -len - 12], [-9, -len]], 5, i % 2 ? COAT : '#642634', { bevel: 0, top: '#a84a50' }), { rot: [0, PI / 2, 0], at: [abs(u) * 3.5 - (i % 2) * 3, 0, u * 14] }); }));
      return {
        parts: { legL: { geo: leg, at: [0, 0, -27] }, legR: { geo: leg, at: [0, 0, 27] }, body: { geo: body }, head: { geo: head, at: [32, 128, 0], parent: 'body' }, beard: { geo: beard, at: [33, -16, 0], parent: 'head' }, puff: { geo: puff, at: [64, -16, 0], parent: 'head' }, armL: { geo: mirror(arm), at: [0, 108, -55], parent: 'body' }, armR: { geo: arm, at: [0, 108, 55], parent: 'body' }, cape: { geo: cape, at: [-44, 108, 0], parent: 'body' } },
        pose(p, e, t) {
          const k = wind(e, t), on = e.moving ? 1 : 0, w = sin(e.walk || 0) * on, b = sin(t * 1.7), j = sin(t * 42) * k, d = e.dash ? 1 - k : 0;
          stride(p, e, k, 14, 13);
          p.body.y = b * 1.8 + abs(w) * 5 - k * 5 + d * 34; p.body.rx = w * .08; p.body.ry = -w * .07; p.body.rz = -.05 * on + k * .2 - d * .3; p.body.z = j * 1.2;
          if (d) p.legL.y = p.legR.y = d * 26; // the hop
          p.head.rz = .1 + b * .03 + k * .3 - d * .25; p.head.ry = sin(t * .7) * .09 * (1 - k) + w * .05; p.head.rx = j * .02; p.beard.rz = -p.head.rz * .8 + sin(t * 2.3) * .05 + w * .08; p.beard.s = 1 + k * .14;
          for (const [n, s] of [['armL', -1], ['armR', 1]]) { p[n].rz = w * s * -.36 + b * .04 + k * 1.9 - d * .9; p[n].rx = -k * s * .55 - (1 - k) * s * .05 * (1 + b) - d * s * .7; }
          p.cape.rz = -.18 - .16 * on + b * .03 - k * .22 - d * .7;
          const u = (t * (k ? 2.4 : .5)) % 1; p.puff.x = u * 46; p.puff.y = u * 8; p.puff.s = u < .25 ? u * (k ? 5 : 3) : max(0, (1 - u) * (k ? 1.6 : 1)); p.puff.rx = t;
        },
      };
    },
  };
  K.def('boss', type => ({ cap: 2, ink: 2, ...make[type]() }));
})();
