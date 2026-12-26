'use strict';
// The regular rift creatures, XP shards and the mission core. Keys: foe:0 to foe:9, foe:15 to foe:19, shard, shardbig, core.
if (window.THREE) (() => {
  const { sin, cos, max, PI } = Math, TAU = PI * 2;
  const LO = '#3a1f3d', MID = '#5a3160', HI = '#9a5f9c', EDGE = '#74437a', BONE = '#f3dfb8', BONE2 = '#c79a78', CORAL = '#ff6a4d', CREAM = '#fff0cc', INK = '#2b1621';
  const skin = { top: HI };
  // cone from point a toward point b
  const spike = (r, a, b, c = BONE2, seg = 5) => {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), h = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q);
    return Kit.cone(r, h, c, { seg, top: BONE, at: A.addScaledVector(d, h / 2).toArray(), rot: [e.x, e.y, e.z] });
  };
  // round tapering limb through points, radius falls from r0 to r1
  const limb = (pts, r0, r1, c, o = {}) => pts.slice(1).map((b, i) => {
    const n = pts.length - 1, A = new THREE.Vector3(...pts[i]), d = new THREE.Vector3(...b).sub(A), h = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), r = k => r0 + (r1 - r0) * k / n;
    return Kit.cyl(r(i + 1), r(i), h + r(i + 1) * .7, c, { seg: 6, ...o, at: A.addScaledVector(d, h / 2).toArray(), rot: [e.x, e.y, e.z] });
  });
  // eyeball looking along `dir` [yaw, pitch up]: rim, glowing ball, pupil
  const eye = (r, at, yaw, up, c = CREAM, pupil = INK) => {
    const f = [cos(up) * cos(yaw), sin(up), -cos(up) * sin(yaw)], on = k => at.map((v, i) => v + f[i] * r * k);
    return [Kit.ball(r, c, { seg: 9, glow: .9, at }), Kit.ball(r * .5, pupil, { seg: 7, glow: 1, at: on(.68) }), pupil === INK && Kit.ball(r * .2, '#ffffff', { seg: 5, glow: 1, at: on(1.12).map((v, i) => v + (i === 1 ? r * .22 : 0)) })];
  };
  const off = e => (e.id || 0) * 1.7, calm = e => e.slow > 0 ? .5 : 1;
  const step = e => e.moving ? 1 : 0, shake = t => sin(t * 60);

  const MODEL = {
    // Skitter: 8 legs in 4 pairs, one huge coral eye pair, bone spines down the back
    0() {
      const legs = f => {
        const out = [];
        for (const a of f ? [.95, .3] : [-.25, -.9]) { const x = sin(a), z = cos(a), k = (r, y) => [x * r, y, z * r]; out.push(limb([k(0, 0), k(12, 8), k(23, -7.6)], 3.4, 1.2, MID, { seg: 5, top: EDGE }), Kit.rock(3.4, HI, { at: k(12, 8) })); }
        return Kit.join(out);
      };
      const F = legs(1), B = legs(0), L = g => Kit.mirror(g);
      return { cap: 48, ink: 1.2, parts: {
        body: { at: [-2, 11, 0], geo: Kit.join([
          Kit.ball(10.5, LO, { ...skin, seg: 10, at: [-8, 3, 0], scale: [1.15, .9, 1] }), Kit.ball(6.5, LO, { ...skin, seg: 8, at: [4, 1, 0] }),
          spike(3, [-1, 9, 0], [-3, 17, 0]), spike(3.6, [-7, 10, 0], [-11, 20, 0]), spike(3, [-14, 9, 0], [-20, 16, 0]),
          Kit.rock(2.4, CORAL, { glow: .8, at: [-9, 8, 7], scale: [1.3, 1, 1] }), Kit.rock(2.4, CORAL, { glow: .8, at: [-9, 8, -7], scale: [1.3, 1, 1] })]) },
        head: { parent: 'body', at: [9, 1, 0], geo: Kit.join([
          Kit.ball(7.4, LO, { ...skin, seg: 9, at: [1, 0, 0], scale: [1, .85, 1.1] }),
          eye(5, [4.4, 3.8, 4.7], -.45, .65, CORAL), eye(5, [4.4, 3.8, -4.7], .45, .65, CORAL),
          spike(2.3, [6, -3, 3.4], [13, -7, 1.6]), spike(2.3, [6, -3, -3.4], [13, -7, -1.6])]) },
        rf: { at: [2, 10, 4], geo: F }, rb: { at: [-3, 10, 4], geo: B }, lf: { at: [2, 10, -4], geo: L(F) }, lb: { at: [-3, 10, -4], geo: L(B) } },
      pose(p, e, t) {
        const w = e.walk * 1.6 || 0, k = step(e), T = e.tele > 0, i = sin(t * 5 * calm(e) + off(e));
        [['rf', 0, 1], ['lb', 0, -1], ['lf', PI, -1], ['rb', PI, 1]].forEach(([n, h, s]) => { p[n].ry = s * sin(w + h) * .5 * k; p[n].rx = -s * max(0, cos(w + h)) * .4 * k; });
        p.body.y = i * .7 + Math.abs(sin(w)) * 2 * k; p.body.rz = -.06 * k; p.body.x = max(0, sin(w)) * 3 * k; p.body.rx = sin(w) * .1 * k; p.head.ry = sin(t * 2.3 + off(e)) * .15;
        if (T) { p.body.rz = .55; p.body.x = -5; p.body.y = 5 + shake(t) * .7; p.head.rz = -.2; p.rf.rx = -.8; p.lf.rx = .8; p.rf.ry = .4; p.lf.ry = -.4; }
      } };
    },
    // Spitter: squat toad, one high eye, long ringed snout, pink throat that fills before a shot
    1() {
      const foot = (x, z) => [Kit.ball(5, LO, { top: MID, seg: 7, at: [x, 5, z], scale: [1.2, 1, 1] }), Kit.box(11, 4, 9, MID, { top: EDGE, bevel: 1.2, at: [x + 2.5, 2, z] })];
      return { cap: 48, ink: 1.3, parts: {
        body: { at: [-3, 14, 0], geo: Kit.join([
          Kit.ball(16, LO, { ...skin, seg: 12, scale: [1.08, .85, 1.12] }),
          [[-9, 10, 6], [-13, 7, -5], [-3, 12, -8], [-4, 11, 9], [-15, 3, 5]].map((a, i) => Kit.rock(2.8 + i % 2, '#d98a86', { at: a }))]) },
        head: { parent: 'body', at: [7, 5, 0], geo: Kit.join([
          Kit.ball(9.5, LO, { ...skin, seg: 9, at: [0, 0, 0], scale: [1, .95, 1.1] }),
          Kit.cyl(4.2, 7, 18, MID, { seg: 9, top: EDGE, at: [13, -1, 0], rot: [0, 0, -PI / 2] }), Kit.cyl(5.4, 5.4, 3, HI, { seg: 9, at: [12, -1, 0], rot: [0, 0, -PI / 2] }),
          Kit.cyl(7, 5, 5, HI, { seg: 9, at: [23, -1, 0], rot: [0, 0, -PI / 2] }), Kit.cyl(4.7, 4.7, 1, CORAL, { seg: 9, glow: 1, at: [25.6, -1, 0], rot: [0, 0, -PI / 2] }),
          Kit.cyl(5, 6.5, 6, LO, { seg: 8, top: HI, at: [-2, 9, 0] }), eye(7.4, [0, 14, 0], 0, .55), Kit.ball(7.6, MID, { top: HI, seg: 9, at: [-2.6, 14.8, 0] })]) },
        sac: { parent: 'body', at: [10, -5, 0], geo: Kit.join([Kit.ball(8, '#c9707a', { top: '#f0a39a', seg: 9, scale: [1, .85, 1.25] })]) },
        a: { at: [0, 0, 0], geo: Kit.join([foot(8, 13), foot(-13, -13)]) }, b: { at: [0, 0, 0], geo: Kit.join([foot(8, -13), foot(-13, 13)]) } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), i = sin(t * 3 * calm(e) + off(e));
        p.a.y = max(0, sin(w)) * 5 * k; p.a.x = cos(w) * -4 * k; p.b.y = max(0, -sin(w)) * 5 * k; p.b.x = cos(w) * 4 * k;
        p.body.y = i * .8 + Math.abs(sin(w)) * 2.5 * k; p.body.rx = sin(w) * .09 * k; p.head.rz = -.05 + i * .05; p.sac.s = 1 + i * .06;
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 26); p.sac.s = 1.5 + z * .15; p.body.y = -2; p.body.x = -4; p.body.rz = .16; p.head.rz = .3; p.head.x = -3 + shake(t) * .6; p.head.s = 1.1; }
      } };
    },
    // Bulk: rhino-ape with slab armour, 2 forward horns, back spikes, underbite
    2() {
      const PL = '#64505f', PH = '#a98a9c';
      const leg = big => Kit.join([Kit.cyl(big ? 8 : 7.5, big ? 8.5 : 8, 17, LO, { seg: 8, top: MID, at: [0, -7, 0] }), Kit.box(big ? 20 : 17, 8, big ? 17 : 15, MID, { top: EDGE, bevel: 2, at: [2.5, -14, 0] }), [-5, 0, 5].map(z => Kit.box(4, 4, 3.6, BONE, { bevel: 0, at: [big ? 12.5 : 11, -15.5, z] }))]);
      const f = leg(1), b = leg(0);
      return { cap: 48, ink: 1.5, parts: {
        body: { at: [-4, 27, 0], geo: Kit.join([
          Kit.ball(22, LO, { ...skin, seg: 11, scale: [1.2, .85, 1.05] }),
          Kit.lathe([[25, -2], [23.5, 7], [16, 15], [6, 19], [0, 19.5]], PL, { top: PH, flat: true, seg: 8, at: [3, 1, 0], scale: [.72, 1.08, 1.06], rot: [0, 0, -.1] }),
          Kit.lathe([[22, -2], [19, 8], [10, 14], [0, 15]], PL, { top: PH, flat: true, seg: 8, at: [-13, 0, 0], scale: [.7, 1, 1], rot: [0, 0, .35] }),
          spike(5, [4, 16, 12], [0, 33, 19]), spike(5, [4, 16, -12], [0, 33, -19]), spike(5, [-15, 11, 9], [-25, 25, 14]), spike(5, [-15, 11, -9], [-25, 25, -14]), spike(4.5, [-22, 7, 0], [-36, 15, 0])]) },
        head: { parent: 'body', at: [20, 2, 0], geo: Kit.join([
          Kit.box(22, 19, 23, LO, { top: MID, bevel: 4, at: [5, -2, 0] }), Kit.box(15, 8, 24, PL, { top: PH, bevel: 2.5, at: [1, 9, 0], rot: [0, 0, -.15] }), Kit.box(9, 5, 5, PL, { top: PH, bevel: 1.2, at: [13, 7.5, 0], rot: [0, 0, -.6] }),
          Kit.box(18, 9, 21, PL, { top: PH, bevel: 2.5, at: [10, -11, 0] }), [-6.5, 6.5].map(z => spike(2.6, [17, -8, z], [19.5, 1, z])),
          Kit.box(4, 10, 22, INK, { bevel: 0, at: [13, 4.5, 0], rot: [0, 0, .7] }), [-5.5, 5.5].map(z => Kit.box(4, 6.4, 7, CORAL, { glow: 1, bevel: 0, at: [14.2, 5.4, z * 1.15], rot: [0, 0, .7] })),
          [-1, 1].map(s => [limb([[2, 8, s * 9], [6, 13, s * 19], [17, 21, s * 22]], 5.6, 3.6, BONE2, { top: BONE }), spike(3.9, [16, 20, s * 22], [30, 28, s * 17], BONE, 6)])]) },
        fr: { at: [11, 18, 15], geo: f }, fl: { at: [11, 18, -15], geo: f }, br: { at: [-18, 18, 13], geo: b }, bl: { at: [-18, 18, -13], geo: b } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), i = sin(t * 2.4 * calm(e) + off(e));
        [['fr', 0], ['bl', .5], ['fl', PI], ['br', PI + .5]].forEach(([n, h]) => { p[n].rz = sin(w + h) * .5 * k; p[n].y = max(0, cos(w + h)) * 5 * k; });
        p.body.y = i * .9 + Math.abs(sin(w)) * 2.5 * k; p.body.rx = sin(w) * .07 * k; p.head.rz = i * .04 - .04; p.head.ry = -sin(w) * .06 * k;
        if (e.dash) { p.body.x = 6; p.body.rz = -.12; p.head.rz = -.35; p.head.x = 3; }
        if (e.tele > 0) { p.body.x = -8; p.body.y = 3 + shake(t) * .6; p.body.rz = -.2; p.head.rz = -.4; p.head.y = -2; p.fr.rz = -.4 + sin(t * 16) * .7; p.fr.y = 3; p.fl.rz = .25; }
      } };
    },
    // Popper: spiked ball on 2 stub legs. The glowing cracks are their own part and grow before it bursts.
    3() {
      const R = 17, dir = (yaw, up, r) => [cos(up) * cos(yaw) * r, sin(up) * r, -cos(up) * sin(yaw) * r], sp = [];
      for (const [n, up, o] of [[6, .12, PI / 6], [5, .78, 0], [4, -.6, PI / 4]]) for (let i = 0; i < n; i++) { const y = o + i * TAU / n; if (up > .7 && !i) continue; sp.push(spike(4.2, dir(y, up, R - 2), dir(y, up, R + 11), i % 2 ? '#e0764f' : BONE2)); }
      sp.push(spike(4.4, [-1, R - 2, 0], [-3, R + 12, 0]));
      const crack = pts => Kit.tube(pts.map(([y, u]) => dir(y, u, R + .1)), 1.5, CORAL, { glow: 1, steps: 5, seg: 4 }), cr = [];
      for (let i = 0; i < 5; i++) { const y = .62 + i * TAU / 5; cr.push(crack([[y, 1.2], [y + .28, .75], [y - .12, .4], [y + .2, -.2]]), crack([[y - .12, .42], [y - .5, .3], [y - .62, .02]])); }
      for (const g of cr) for (let i = 0, c = new THREE.Color('#ffc070'); i < g.attributes.color.count; i++) if (g.attributes.position.getY(i) > 8) g.attributes.color.setXYZ(i, c.r, c.g, c.b);
      const leg = Kit.join([Kit.cyl(3.4, 3.4, 10, LO, { seg: 7, top: MID, at: [0, -3, 0] }), Kit.box(13, 5, 9, MID, { top: EDGE, bevel: 1.5, at: [2, -7.5, 0] })]);
      return { cap: 48, ink: 1.2, parts: {
        ball: { at: [0, 24, 0], geo: Kit.join([Kit.ball(R, '#4a2142', { top: '#a5587f', seg: 13 }), sp, eye(6.8, dir(0, .42, R - 1.6), 0, .5)]) },
        cracks: { parent: 'ball', geo: Kit.join(cr) },
        r: { at: [0, 10, 7.5], geo: leg }, l: { at: [0, 10, -7.5], geo: leg } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), i = sin(t * 4 * calm(e) + off(e));
        p.r.rz = sin(w) * .8 * k; p.l.rz = -sin(w) * .8 * k; p.r.y = max(0, cos(w)) * 4 * k; p.l.y = max(0, -cos(w)) * 4 * k;
        p.ball.s = 1 + i * .035; p.ball.y = i * .7 + Math.abs(cos(w)) * 3 * k; p.ball.rx = sin(w) * .16 * k; p.cracks.s = 1.005 + i * .01;
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 26); p.ball.s = 1.24 + z * .12; p.ball.y = 6; p.ball.rx = shake(t) * .06; p.cracks.s = 1.05 + z * .03; }
      } };
    },
    // Drifter: bell with a lit amber lantern under it, one eye, tentacles in 3 groups that sway apart
    4() {
      const tent = (yaws, long) => Kit.join(yaws.map((a, i) => { const x = cos(a), z = sin(a), l = long - i * 4; return [limb([[x * 9, 0, z * 9], [x * 19, -l * .4, z * 19], [x * 17, -l * .75, z * 17], [x * 26, -l, z * 26]], 3.8, 2, i % 2 ? '#a5587f' : MID, { seg: 5 }), Kit.rock(3.2, '#ffb45e', { glow: .9, at: [x * 26, -l, z * 26] })]; }));
      return { cap: 48, ink: 1.3, parts: {
        bell: { at: [0, 40, 0], geo: Kit.join([
          Kit.lathe([[13, -1], [22.5, -5], [23, -1], [18.5, 6], [17, 15], [12, 23], [5, 27], [0, 27.5]], '#4c2650', { top: '#a5649f', seg: 12 }),
          [0, 1, 2, 3, 4, 5].map(i => Kit.ball(4.2, HI, { seg: 6, at: [cos(i * PI / 3 + .52) * 21.5, -3, sin(i * PI / 3 + .52) * 21.5] })),
          Kit.lathe([[0, -11], [9, -10], [15, -4], [15, 0]], '#ff8f45', { top: '#ffc46a', glow: .95, seg: 10 }),
          [1.5, 2.6, 3.68, 4.78].map(a => Kit.ball(5.4, '#ffb45e', { glow: .95, seg: 6, at: [cos(a) * 13.6, 13, sin(a) * 13.6], scale: [1, 1.5, 1] })),
          Kit.ball(10.5, '#ffa347', { glow: .95, seg: 9, at: [10, 13, 0], scale: [1, 1.1, 1.15] }), Kit.ball(7, CREAM, { glow: 1, seg: 8, at: [15, 16, 0] }), Kit.ball(3.6, INK, { glow: 1, seg: 6, at: [19.4, 19, 0] }),
          Kit.cyl(3.2, 6, 8, BONE2, { top: BONE, seg: 7, at: [-1, 29, 0] })]) },
        a: { parent: 'bell', at: [0, -5, 0], geo: tent([.4, 2.5], 25) }, b: { parent: 'bell', at: [0, -5, 0], geo: tent([1.45, 4.6], 23) }, c: { parent: 'bell', at: [0, -5, 0], geo: tent([5.7, 3.6], 26) } },
      pose(p, e, t) {
        const q = t * 2.6 * calm(e) + off(e), k = step(e);
        p.bell.y = 7 + sin(q) * 4; p.bell.rx = sin(q * .7) * .07; p.bell.rz = -.1 * k; p.bell.s = 1 + sin(q * 1.5) * .025;
        ['a', 'b', 'c'].forEach((n, i) => { p[n].rz = sin(q * 1.3 + i * 2) * .2 - .22 * k; p[n].rx = cos(q * 1.1 + i * 2) * .16; p[n].ry = sin(q * .8 + i) * .2; });
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 26); p.bell.y = 16 + shake(t) * .6; p.bell.s = 1.14 + z * .06; p.bell.rz = .14; ['a', 'b', 'c'].forEach((n, i) => { p[n].rx = p[n].rz = 0; p[n].ry = t * 7; p[n].s = 1.15; }); }
      } };
    },
    // Longeye: 3 thin legs, a neck like a stalk and one long bone barrel with a red lens
    5() {
      const leg = a => Kit.join(limb([[0, 0, 0], [cos(a) * 11, 5, sin(a) * 11], [cos(a) * 18, -21, sin(a) * 18]], 3, 1.3, MID, { seg: 5, top: EDGE }));
      return { cap: 48, ink: 1.2, parts: {
        body: { at: [0, 22, 0], geo: Kit.join([Kit.ball(10, LO, { ...skin, seg: 9, scale: [1.1, 1, 1] }), limb([[0, 6, 0], [-5, 16, 0], [-1, 26, 0]], 5, 3.6, MID, { top: HI }), [0, 1, 2].map(i => Kit.rock(2.6, CORAL, { glow: .8, at: [-7, 1 + i * 3, i * 5 - 5] }))]) },
        head: { parent: 'body', at: [0, 29, 0], geo: Kit.join([Kit.ball(8.5, LO, { ...skin, seg: 9, scale: [1.2, 1, 1] }), Kit.cyl(3.6, 6, 26, BONE2, { top: BONE, seg: 8, at: [18, 0, 0], rot: [0, 0, -PI / 2] }), Kit.cyl(5.4, 5.4, 4, BONE, { seg: 8, at: [30, 0, 0], rot: [0, 0, -PI / 2] }), Kit.ball(4, CORAL, { glow: 1, seg: 8, at: [32, 0, 0] }), eye(5.2, [3, 7, 0], 0, .7), spike(2.6, [-6, 4, 5], [-17, 13, 9]), spike(2.6, [-6, 4, -5], [-17, 13, -9])]) },
        a: { at: [0, 21, 0], geo: leg(.5) }, b: { at: [0, 21, 0], geo: leg(2.6) }, c: { at: [0, 21, 0], geo: leg(4.7) } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), i = sin(t * 2.2 * calm(e) + off(e));
        ['a', 'b', 'c'].forEach((n, j) => { p[n].y = max(0, sin(w + j * 2.1)) * 6 * k; p[n].ry = cos(w + j * 2.1) * .2 * k; });
        p.body.y = i + Math.abs(sin(w)) * 2 * k; p.head.rz = i * .05; p.head.ry = sin(t * 1.1 + off(e)) * .1;
        if (e.tele > 0) { p.body.y = -5; p.body.rz = -.1; p.head.x = -5 + shake(t) * .5; p.head.ry = 0; p.head.s = 1.18; }
      } };
    },
    // Mender: a floating seed with 4 leaf arms and a green heart
    6() {
      const G = '#6fdc8c', arm = a => Kit.join([limb([[0, 0, 0], [cos(a) * 14, 6, sin(a) * 14], [cos(a) * 25, 0, sin(a) * 25]], 3.2, 2, MID, { seg: 5, top: EDGE }), Kit.ball(6, '#3f9f6c', { top: '#a8f0a8', seg: 7, at: [cos(a) * 27, 0, sin(a) * 27], scale: [1.2, .55, 1.2] })]);
      return { cap: 48, ink: 1.2, parts: {
        body: { at: [0, 34, 0], geo: Kit.join([Kit.lathe([[0, -20], [9, -12], [13, -2], [11, 7], [6, 11]], LO, { top: HI, seg: 9 }), Kit.lathe([[14, 7], [15, 10], [9, 20], [0, 24]], '#3f9f6c', { top: '#a8f0a8', seg: 9, flat: true }), eye(6, [9, 4, 0], 0, .4, '#d9ffd0'), Kit.box(10, 3, 1.5, '#d9ffd0', { glow: 1, bevel: 0, at: [0, 22, 7], rot: [-.8, 0, 0] })]) },
        heart: { parent: 'body', at: [0, -24, 0], geo: Kit.join([Kit.ball(7, G, { glow: 1, seg: 9, top: '#e4ffd9' })]) },
        a: { parent: 'body', geo: Kit.join([arm(.7), arm(3.84)]) }, b: { parent: 'body', geo: Kit.join([arm(2.4), arm(5.5)]) } },
      pose(p, e, t) {
        const q = t * 2.4 * calm(e) + off(e); p.body.y = 4 + sin(q) * 4; p.body.rz = -.08 * step(e); p.heart.s = 1 + sin(q * 2) * .1; p.a.rx = sin(q) * .14; p.b.rx = -sin(q) * .14; p.a.ry = p.b.ry = t * .5;
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 26); p.heart.s = 1.6 + z * .4; p.body.y = 14; p.a.ry = p.b.ry = t * 6; }
      } };
    },
    // Burrower: a fat worm that stands up out of the floor, with a ring of drill teeth and 2 digging claws
    7() {
      const seg = (r, h, c) => Kit.cyl(r * .92, r, h, c, { seg: 10, top: HI, flat: true });
      return { cap: 48, ink: 1.4, parts: {
        dirt: { at: [0, 0, 0], geo: Kit.join([0, 1, 2, 3, 4, 5, 6].map(i => Kit.rock(5 + i % 3, '#7a4a3a', { top: '#b97a56', at: [cos(i * .9) * 20, 2, sin(i * .9) * 20] }))) },
        low: { at: [0, 8, 0], geo: Kit.join([seg(16, 16, LO), Kit.torus(16, 2.4, MID, { rot: [PI / 2, 0, 0], at: [0, 5, 0], seg: 12 })]) },
        mid: { parent: 'low', at: [0, 13, 0], geo: Kit.join([seg(14, 14, MID), [-1, 1].map(s => [limb([[4, 2, s * 12], [14, 8, s * 20], [24, 2, s * 16]], 4.4, 3, LO, { top: HI }), spike(4, [23, 3, s * 16], [36, -5, s * 11], BONE), spike(3, [22, 5, s * 18], [33, 5, s * 19], BONE)])]) },
        head: { parent: 'mid', at: [2, 11, 0], geo: Kit.join([Kit.ball(13.5, LO, { ...skin, seg: 10, at: [0, 2, 0] }), Kit.cyl(9, 11, 6, '#c9707a', { seg: 10, at: [9, 5, 0], rot: [0, 0, -1.1] }), Kit.ball(6.5, INK, { seg: 8, at: [12, 7, 0] }), Array.from({ length: 7 }, (_, i) => { const a = i * TAU / 7, y = cos(a) * 9, z = sin(a) * 9; return spike(2.6, [10 - y * .45, 6 + y * .85, z], [20 - y * .2, 11 + y * .4, z * .4], BONE); }), eye(3.6, [3, 12, 8], -.5, .7, CORAL), eye(3.6, [3, 12, -8], .5, .7, CORAL)]) } },
      pose(p, e, t) {
        const q = t * 3 * calm(e) + off(e); p.low.rz = sin(q) * .05; p.mid.rz = sin(q - .6) * .09; p.head.rz = sin(q - 1.2) * .12; p.mid.rx = cos(q) * .06;
        if (e.sp > 0) p.dirt.s = 1.35;
        if (e.tele > 0) { p.low.s = 1.1; p.mid.rz = .25; p.head.rz = .3; p.head.s = 1.15 + shake(t) * .03; }
      } };
    },
    // Brood: a slow beetle carrying 3 glowing eggs that hatch when it dies
    8() {
      const leg = s => Kit.join([14, 0, -14].map((x, i) => limb([[x, 0, s * 14], [x * 1.3, 4, s * 27], [x * 1.5, -17, s * 33]], 4.4, 2.2, MID, { seg: 5, top: EDGE })));
      return { cap: 48, ink: 1.4, parts: {
        body: { at: [-2, 19, 0], geo: Kit.join([Kit.ball(22, LO, { ...skin, seg: 11, scale: [1.15, .62, 1] }), Kit.lathe([[25, -2], [24, 4], [17, 9], [0, 10]], '#64505f', { top: '#a98a9c', seg: 9, flat: true, at: [-2, 2, 0] })]) },
        eggs: { parent: 'body', at: [-4, 13, 0], geo: Kit.join([[9, -1, 0], [-7, 0, 10], [-7, 0, -10]].map(a => [Kit.ball(11, '#ff8f45', { top: '#ffd98a', glow: .8, seg: 9, at: a, scale: [1, 1.15, 1] }), Kit.ball(3.4, INK, { glow: 1, seg: 6, at: [a[0] + 8.6, a[1] + 5, a[2]] })])) },
        head: { parent: 'body', at: [22, -1, 0], geo: Kit.join([Kit.ball(11, LO, { ...skin, seg: 9 }), eye(4, [7, 6, 5], -.35, .6, CORAL), eye(4, [7, 6, -5], .35, .6, CORAL), spike(4, [6, -4, 7], [21, -6, 3], BONE), spike(4, [6, -4, -7], [21, -6, -3], BONE)]) },
        l: { at: [-2, 17, 0], geo: leg(-1) }, r: { at: [-2, 17, 0], geo: leg(1) } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), i = sin(t * 2.6 * calm(e) + off(e)); p.body.y = i + Math.abs(sin(w)) * 2 * k; p.body.rx = sin(w) * .06 * k; p.eggs.s = 1 + i * .06; p.l.ry = sin(w) * .16 * k; p.r.ry = sin(w) * .16 * k; p.l.y = max(0, cos(w)) * 3 * k; p.r.y = max(0, -cos(w)) * 3 * k; p.head.ry = -sin(w) * .1 * k;
      } };
    },
    // Pouncer: a low cat with huge haunches, tall bone-tipped ears and a whip tail
    9() {
      const paw = (x, z) => Kit.box(9, 4.5, 7.5, BONE2, { top: BONE, bevel: 1.2, at: [x, 0, z] });
      const hind = s => Kit.join([Kit.ball(9.5, LO, { ...skin, seg: 8, at: [-1, 0, s * 2], scale: [1.25, 1.1, .8] }), limb([[-5, -4, s * 3], [-9, -9, s * 4], [0, -13, s * 4]], 4, 2.6, MID, { top: EDGE }), Kit.box(12, 4.5, 8, BONE2, { top: BONE, bevel: 1.2, at: [3, -13.5, s * 4] })]);
      return { cap: 48, ink: 1.3, parts: {
        body: { at: [-2, 17, 0], geo: Kit.join([Kit.ball(11, LO, { ...skin, seg: 10, at: [-6, 1, 0], scale: [1.35, .85, 1] }), Kit.ball(10, LO, { ...skin, seg: 9, at: [9, 0, 0], scale: [1, .95, 1.1] }),
          [[10, 9], [2, 10], [-6, 11], [-14, 9]].map(([x, y]) => spike(3.4, [x, y - 2, 0], [x - 6, y + 8, 0], CORAL, 4))]) },
        head: { parent: 'body', at: [18, 6, 0], geo: Kit.join([Kit.ball(9.5, LO, { ...skin, seg: 9, scale: [1, .9, 1.15] }), Kit.box(9, 6, 10, MID, { top: HI, bevel: 2, at: [8, -3, 0] }),
          eye(4.4, [5.5, 4, 5.2], -.4, .6), eye(4.4, [5.5, 4, -5.2], .4, .6), [-1, 1].map(s => [spike(7, [-1, 5, s * 7], [-7, 23, s * 17], CORAL, 4), spike(4, [-4.4, 15, s * 12.4], [-9, 29, s * 20], BONE, 4), spike(1.9, [10.5, -4, s * 3.4], [12.5, -11, s * 3.4], BONE)])]) },
        tail: { parent: 'body', at: [-19, 3, 0], geo: Kit.join([limb([[0, 0, 0], [-9, 1, 0], [-16, 8, 0], [-17, 18, 0]], 4, 2.4, MID, { top: EDGE }), Kit.ball(6, CORAL, { glow: .8, seg: 7, at: [-16, 22, 0], scale: [.9, 1.4, .9] })]) },
        fr: { at: [10, 14, 7], geo: Kit.join([limb([[0, 0, 0], [2, -12, 1]], 4.2, 3, MID, { top: EDGE }), Kit.moved(paw(5, 1), { at: [0, -11.5, 0] })]) }, fl: { at: [10, 14, -7], geo: Kit.join([limb([[0, 0, 0], [2, -12, -1]], 4.2, 3, MID, { top: EDGE }), Kit.moved(paw(5, -1), { at: [0, -11.5, 0] })]) },
        br: { at: [-12, 16, 7], geo: hind(1) }, bl: { at: [-12, 16, -7], geo: hind(-1) } },
      pose(p, e, t) {
        const w = e.walk * 1.2 || 0, k = step(e), i = sin(t * 3 * calm(e) + off(e));
        [['fr', 0], ['bl', .4], ['fl', PI], ['br', PI + .4]].forEach(([n, h]) => { p[n].rz = sin(w + h) * .6 * k; p[n].y = max(0, cos(w + h)) * 4 * k; });
        p.body.y = i * .6 + Math.abs(sin(w)) * 2.4 * k; p.body.rz = sin(w * 2) * .05 * k; p.head.ry = -sin(w) * .08 * k; p.tail.ry = sin(t * 3 + off(e)) * .45; p.tail.rz = i * .1;
        if (e.dash) { p.body.y = 15; p.body.x = 4; p.body.rz = .06; p.fr.y = p.fl.y = 15; p.fr.x = p.fl.x = 8; p.fr.rz = p.fl.rz = 1.35; p.br.y = p.bl.y = 13; p.br.x = p.bl.x = -6; p.br.rz = p.bl.rz = -1.1; p.tail.rz = 1.1; p.tail.ry = 0; }
        else if (e.tele > 0) { p.body.y = -5; p.body.x = -5; p.body.rz = -.3; p.head.y = -1; p.head.rz = .3; p.head.s = 1.12; p.tail.rz = -.5; p.tail.ry = sin(t * 22) * .5; p.fr.x = p.fl.x = 6; p.fr.y = p.fl.y = -4; p.fr.rz = p.fl.rz = .55; p.br.z = 3; p.bl.z = -3; p.br.y = p.bl.y = shake(t) * .8; }
      } };
    },
    // Bastion: two halves of a stone shell, shut like a helmet, split open round a bright core when it fires
    15() {
      const PL = '#64505f', PH = '#b795a4';
      const half = () => { // the whole dome with its spikes
        const g = Kit.lathe([[31, 0], [31, 8], [27, 19], [18, 28], [0, 32]], PL, { top: PH, flat: true, seg: 6 }), out = [g];
        for (const a of [.55, 1.57, 2.6]) { const x = cos(a), z = sin(a); out.push(spike(5.5, [x * 26, 15, z * 26], [x * 39, 25, z * 39], BONE2, 5)); }
        return out;
      };
      // cut the dome in two: every triangle point beyond the seam is pressed onto it, which also gives the flat inner wall
      const cut = s => { const g = Kit.join(half()), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, max(.6, p.getZ(i))); g.computeVertexNormals(); const h = Kit.join([Kit.moved(g, { at: [0, 0, -21] }), Kit.box(50, 5, 4, BONE2, { top: BONE, bevel: 1.2, at: [0, 4, -19] }), [-14, 0, 14].map(x => Kit.box(6, 9, 4, BONE, { bevel: 1, at: [x, Math.abs(x) > 1 ? 24 : 30, -18.6], rot: [0, 0, -x * .035] }))]); return s > 0 ? h : Kit.mirror(h); };
      const foot = s => Kit.join([15, -13].map(x => [Kit.cyl(6.5, 7, 9, LO, { seg: 7, top: MID, at: [x, 5, s * 17] }), Kit.box(14, 6, 12, MID, { top: EDGE, bevel: 1.6, at: [x + 2, 3, s * 19] }), [-3, 3].map(z => Kit.box(4, 4, 4, BONE, { bevel: 0, at: [x + 9, 2.4, s * 19 + z] }))]));
      return { cap: 48, ink: 1.5, parts: {
        core: { at: [0, 9, 0], geo: Kit.join([Kit.cyl(21, 24, 9, LO, { seg: 9, top: MID }), Kit.ball(15, CORAL, { top: '#ffc46a', glow: .9, seg: 11, at: [-2, 13, 0], scale: [1, 1.05, 1] }), eye(9, [6, 19, 0], 0, .6), [1.9, 2.9, 3.4, 4.4].map(a => spike(3.4, [cos(a) * 17, 4, sin(a) * 17], [cos(a) * 20, 17, sin(a) * 20], BONE))]) },
        head: { at: [28, 11, 0], geo: Kit.join([Kit.box(15, 12, 17, LO, { top: MID, bevel: 3, at: [2, 0, 0] }), Kit.box(9, 5, 19, PL, { top: PH, bevel: 1.6, at: [1, 7, 0] }), [-4.6, 4.6].map(z => Kit.box(3, 5, 5.5, CREAM, { glow: 1, bevel: 0, at: [9.5, 2, z] })), spike(3.4, [8, -4, 7], [18, 2, 6], BONE), spike(3.4, [8, -4, -7], [18, 2, -6], BONE)]) },
        r: { at: [0, 8, 21], geo: cut(1) }, l: { at: [0, 8, -21], geo: cut(-1) }, fr: { at: [0, 0, 0], geo: foot(1) }, fl: { at: [0, 0, 0], geo: foot(-1) } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), i = sin(t * 2.4 * calm(e) + off(e)), T = e.tele > 0, bob = Math.abs(sin(w)) * 2 * k;
        p.fr.x = sin(w) * 5 * k; p.fl.x = -sin(w) * 5 * k; p.fr.y = max(0, cos(w)) * 4 * k; p.fl.y = max(0, -cos(w)) * 4 * k;
        p.r.y = p.l.y = p.core.y = p.head.y = bob; p.head.rz = i * .06;
        if (e.guard > 0) { p.core.s = .7; p.head.x = -5; return; }
        const o = T ? Math.min(1, max(0, .7 - e.tele) * 7) : 1; // flips open at the start of the wind-up
        p.r.rx = o * 1.05 + i * .04; p.l.rx = -p.r.rx; p.r.z = o * 4; p.l.z = -o * 4; p.core.s = 1.05 + i * .04; p.core.y = 3 + bob;
        if (T) { const z = .5 + .5 * sin(t * 26); p.core.s = 1.16 + z * .14; p.core.y = 6; p.core.rz = .12; p.r.rx += shake(t) * .03; p.head.y = -3; p.head.rz = -.25; }
      } };
    },
    // Fusebug: a powder keg on 6 legs with a burning fuse
    16() {
      const legs = s => Kit.join([[8, 13], [-1, 15], [-10, 13]].map(([x, z]) => limb([[x, 0, s * 8], [x * 1.35, 3, s * z], [x * 1.6, -9, s * (z + 5)]], 3, 1.8, MID, { seg: 5, top: EDGE }))), X = [0, 0, -PI / 2];
      return { cap: 48, ink: 1.3, parts: {
        keg: { at: [-3, 19, 0], geo: Kit.join([Kit.lathe([[0, -16], [9, -16], [13, -8], [14.5, 0], [13, 8], [9, 16], [0, 16]], '#a8402f', { seg: 10, flat: true, rot: X }), Kit.ball(6, '#d0563c', { seg: 7, at: [-1, 11, 0], scale: [2, .55, 1.1] }),
          [-9, 9].map(x => Kit.cyl(13.9, 13.9, 3.6, BONE2, { seg: 10, at: [x, 0, 0], rot: X })), Kit.cyl(14.9, 14.9, 3, LO, { seg: 10, at: [0, 0, 0], rot: X })]) },
        fuse: { parent: 'keg', at: [-13, 5, 0], geo: Kit.join([Kit.cyl(4, 5, 5, LO, { seg: 7, top: HI, rot: [0, 0, .7] }), limb([[0, 0, 0], [-8, 7, 0], [-9, 16, 0], [-3, 22, 0]], 2.4, 2, BONE2, { seg: 5, top: BONE })]) },
        spark: { parent: 'fuse', at: [-1, 25, 0], geo: Kit.join([Kit.rock(5, '#ffd34d', { glow: 1 }), [0, 1, 2, 3, 4].map(i => { const a = i * TAU / 5; return Kit.cone(2.4, 8, '#ff8f45', { seg: 4, glow: 1, at: [cos(a) * 6.5, sin(a) * 6.5, 0], rot: [0, 0, a - PI / 2] }); })]) },
        head: { at: [15, 17, 0], geo: Kit.join([Kit.ball(9, LO, { ...skin, seg: 9, scale: [.9, .95, 1.15] }), eye(5, [4, 4.5, 5.2], -.45, .6), eye(5, [4, 4.5, -5.2], .45, .6), spike(2.6, [6, -4, 4], [15, -5, 1.5], BONE), spike(2.6, [6, -4, -4], [15, -5, -1.5], BONE)]) },
        r: { at: [-1, 11, 0], geo: legs(1) }, l: { at: [-1, 11, 0], geo: legs(-1) } },
      pose(p, e, t) {
        const w = e.walk * 1.7 || 0, k = step(e), i = sin(t * 5 * calm(e) + off(e));
        p.r.ry = sin(w) * .35 * k; p.l.ry = sin(w) * .35 * k; p.r.rx = -max(0, cos(w)) * .3 * k; p.l.rx = max(0, -cos(w)) * .3 * k;
        p.keg.y = p.head.y = Math.abs(sin(w)) * 2 * k + i * .4; p.keg.rx = sin(w) * .12 * k; p.fuse.rz = sin(t * 4 + off(e)) * .12 + .25 * k; p.spark.rz = t * 9; p.spark.s = 1 + sin(t * 23) * .2; p.head.ry = -sin(w) * .1 * k;
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 34), g = 1 - Math.min(1, e.tele / .8); p.keg.s = 1.12 + g * .28 + z * .08; p.keg.y = 4 + g * 4; p.keg.rx = shake(t) * .08; p.fuse.y = -g * 4; p.spark.s = 1.3 + z * .4; p.head.x = 2 + g * 4; p.head.y = 2; p.head.rz = .35; p.r.rx = -.15; p.l.rx = .15; }
      } };
    },
    // Trapper: a scorpion with wide flat pincers and a spiked trap at the end of its tail
    17() {
      const legs = s => Kit.join([9, 0, -9].map((x, i) => limb([[x, 0, s * 9], [x * 1.6, 5, s * 19], [x * 2, -11, s * 25]], 3, 1.7, MID, { seg: 5, top: EDGE })));
      const claw = s => Kit.join([limb([[0, 0, 0], [8, 2, s * 8], [16, 0, s * 7]], 4, 3.4, MID, { top: HI }), Kit.ball(7.5, LO, { ...skin, seg: 8, at: [20, 1, s * 7], scale: [1.2, .7, 1] }), spike(4.6, [23, 1, s * 11], [38, 1, s * 7], BONE2), spike(3.6, [23, 1, s * 3], [35, 1, s * 1.5], BONE2)]);
      return { cap: 48, ink: 1.3, parts: {
        body: { at: [-2, 13, 0], geo: Kit.join([Kit.ball(13, LO, { ...skin, seg: 10, scale: [1.35, .62, 1.05] }), [[8, 0], [-1, 1], [-10, 0]].map(([x, u]) => Kit.box(6, 5, 21 + u * 2, '#64505f', { top: '#b795a4', bevel: 1.6, at: [x - 1, 6 + u, 0], rot: [0, 0, -x * .02] })), eye(4.6, [14, 5, 5], -.35, .7), eye(4.6, [14, 5, -5], .35, .7)]) },
        tail: { parent: 'body', at: [-15, 3, 0], geo: Kit.join([[[0, 0], 6], [[-9, 6], 5.6], [[-13, 16], 5.2], [[-10, 26], 4.8]].map(([[x, y], r], i) => Kit.ball(r, i % 2 ? MID : LO, { top: HI, seg: 7, at: [x, y, 0] }))) },
        trap: { parent: 'tail', at: [0, 34, 0], geo: Kit.join([Kit.ball(8, CORAL, { glow: .85, top: '#ffb45e', seg: 9 }), Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8, u = i % 2 ? .5 : -.2, d = r => [cos(a) * cos(u) * r, sin(u) * r, sin(a) * cos(u) * r]; return spike(3.4, d(6), d(16), BONE, 4); }), spike(3.4, [0, 6, 0], [0, 17, 0], BONE, 4)]) },
        cr: { parent: 'body', at: [9, 0, 8], geo: claw(1) }, cl: { parent: 'body', at: [9, 0, -8], geo: claw(-1) }, r: { at: [-3, 12, 0], geo: legs(1) }, l: { at: [-3, 12, 0], geo: legs(-1) } },
      pose(p, e, t) {
        const w = e.walk * 1.3 || 0, k = step(e), i = sin(t * 2.6 * calm(e) + off(e));
        p.r.ry = sin(w) * .25 * k; p.l.ry = sin(w) * .25 * k; p.r.y = max(0, cos(w)) * 3 * k; p.l.y = max(0, -cos(w)) * 3 * k; p.body.y = i * .7 + Math.abs(sin(w)) * 1.5 * k;
        p.cr.ry = i * .14; p.cl.ry = -i * .14; p.tail.rz = i * .08; p.tail.rx = sin(w) * .12 * k; p.trap.s = 1 + i * .05; p.trap.ry = t * .8;
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 26); p.tail.rz = .5; p.tail.y = 3; p.trap.s = 1.35 + z * .2; p.trap.ry = t * 9; p.body.y = -2; p.body.rz = -.12; p.cr.ry = .7; p.cl.ry = -.7; p.cr.rz = p.cl.rz = .4 + shake(t) * .05; }
      } };
    },
    // Whirler: a flying top, 4 hooked bone blades turn round one staring eye
    18() {
      const blade = [[6, -6], [20, -9], [31, -2], [35, 12], [27, 5], [17, 4], [6, 6]];
      return { cap: 48, ink: 1.4, parts: {
        body: { at: [0, 30, 0], geo: Kit.join([Kit.lathe([[0, -23], [4, -18], [6, -9], [12, -3], [13, 2]], LO, { top: MID, seg: 9, flat: true }), Kit.ball(4.4, CORAL, { glow: .9, seg: 7, at: [0, -22, 0] }), Kit.ball(12.5, LO, { ...skin, seg: 11, at: [0, 5, 0], scale: [1, .85, 1] }), eye(8.4, [4.5, 10, 0], 0, .75), spike(3.6, [-6, 11, 0], [-17, 19, 0], CORAL)]) },
        rotor: { parent: 'body', at: [0, 1, 0], geo: Kit.join([Kit.torus(14, 3, MID, { seg: 14, rot: [PI / 2, 0, 0] }), [0, 1, 2, 3].map(i => [Kit.moved(Kit.extrude(blade, 5, BONE2, { top: BONE, bevel: 1 }), { rot: [PI / 2, 0, i * PI / 2] }), Kit.rock(3.4, CORAL, { glow: .9, at: [cos(i * PI / 2) * 19, 3, sin(i * PI / 2) * 19] })])]) } },
      pose(p, e, t) {
        const q = t * 3 * calm(e) + off(e), k = step(e);
        p.body.y = 4 + sin(q) * 3; p.body.rz = -.2 * k; p.body.rx = sin(q * .8) * .12; p.rotor.ry = -t * 9 * calm(e);
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 30); p.body.y = 11 + shake(t) * .6; p.body.rz = -.42; p.body.s = 1.12 + z * .06; p.rotor.ry = -t * 24; p.rotor.s = 1.12; }
      } };
    },
    // Drummer: a stout ape behind a big drum, two bone mallets overhead
    19() {
      const arm = s => Kit.join([limb([[0, 0, 0], [3, 7, s * 8], [13, 10, s * 6]], 5.4, 4.2, MID, { top: HI }), Kit.ball(5, LO, { ...skin, seg: 7, at: [14, 10, s * 6] }), limb([[8, 10, s * 8], [27, 12, s * 1]], 2.3, 2.1, BONE2, { top: BONE }), Kit.ball(6.4, BONE, { seg: 8, at: [28, 12, s * .5], scale: [1, 1.05, 1.15] })]);
      const leg = Kit.join([Kit.cyl(5.5, 6, 8, LO, { seg: 7, top: MID, at: [0, -2, 0] }), Kit.box(14, 5.5, 10, MID, { top: EDGE, bevel: 1.6, at: [2.5, -7, 0] })]);
      return { cap: 48, ink: 1.4, parts: {
        body: { at: [-10, 22, 0], geo: Kit.join([Kit.ball(16, LO, { ...skin, seg: 11, scale: [.9, 1, 1.15] }), [-1, 1].map(s => Kit.ball(7, MID, { top: HI, seg: 8, at: [1, 9, s * 15] })), Kit.box(4, 6, 34, CORAL, { bevel: 1, at: [6, 2, 0], rot: [0, 0, .3] })]) },
        head: { parent: 'body', at: [2, 17, 0], geo: Kit.join([Kit.ball(9.5, LO, { ...skin, seg: 9, scale: [1, .9, 1.1] }), Kit.box(7, 6, 12, MID, { top: HI, bevel: 2, at: [7, -4, 0] }), eye(4.2, [6, 3.5, 4.6], -.35, .55), eye(4.2, [6, 3.5, -4.6], .35, .55), [-1, 1].map(s => [limb([[-2, 4, s * 7], [-4, 8, s * 14]], 4, 3.4, BONE2, { top: BONE }), spike(3.6, [-4, 7, s * 14], [-1, 20, s * 17], BONE)]), spike(3.6, [-3, 7, 0], [-9, 17, 0], CORAL, 4)]) },
        drum: { at: [15, 17, 0], geo: Kit.join([Kit.cyl(17, 13.5, 19, '#a8402f', { seg: 12, top: '#d0563c' }), Kit.torus(16.8, 2.4, BONE2, { seg: 14, rot: [PI / 2, 0, 0], at: [0, 9, 0] }), Kit.torus(13.8, 2, BONE2, { seg: 14, rot: [PI / 2, 0, 0], at: [0, -8, 0] }), Kit.cyl(15.5, 15.5, 2, CREAM, { seg: 14, glow: .35, at: [0, 10, 0] }), Kit.cyl(6, 6, 1, CORAL, { seg: 10, glow: .7, at: [0, 11.4, 0] }), Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8; return Kit.box(2.4, 17, 2.4, BONE, { bevel: 0, at: [cos(a) * 16, 0, sin(a) * 16], rot: [i % 2 ? .3 : -.3, -a, 0] }); })]) },
        ar: { parent: 'body', at: [2, 9, 16], geo: arm(-.4) }, al: { parent: 'body', at: [2, 9, -16], geo: arm(.4) }, r: { at: [-10, 10, 9], geo: leg }, l: { at: [-10, 10, -9], geo: leg } },
      pose(p, e, t) {
        const w = e.walk || 0, k = step(e), b = t * 6 * calm(e) + off(e), hit = max(0, sin(b)), hit2 = max(0, -sin(b));
        p.r.rz = sin(w) * .5 * k; p.l.rz = -sin(w) * .5 * k; p.r.y = max(0, cos(w)) * 4 * k; p.l.y = max(0, -cos(w)) * 4 * k; p.body.y = Math.abs(sin(b)) * 1.5; p.drum.y = Math.abs(sin(w)) * 1.6 * k; p.head.rz = -.05 - sin(b * 2) * .06;
        p.ar.rz = -.12 + hit * .7; p.al.rz = -.12 + hit2 * .7; p.ar.ry = .2; p.al.ry = -.2;
        if (e.tele > 0) { const z = .5 + .5 * sin(t * 26); p.ar.rz = p.al.rz = 1.5 + shake(t) * .05; p.ar.ry = -.3; p.al.ry = .3; p.body.y = 5; p.body.rz = .15; p.head.rz = .3; p.drum.s = 1.08 + z * .1; }
      } };
    },
  };
  // elite marks: a crown of spikes on the floor in the colour of the ability, and the plates of a raised shield
  Kit.def('elite', k => { const c = ELITES[k].color; return { cap: 8, ink: .9, shadow: false, parts: { a: { geo: Kit.join([Kit.torus(27, 1.9, c, { seg: 26, rot: [PI / 2, 0, 0], at: [0, 2, 0], glow: 1 }), Array.from({ length: 6 }, (_, i) => { const a = i * TAU / 6; return Kit.cone(4, 13, c, { seg: 4, glow: .9, at: [cos(a) * 29, 6, sin(a) * 29], rot: [sin(a) * .5, 0, -cos(a) * .5] }); })]) } } }; });
  Kit.def('guard', () => ({ cap: 8, ink: 1.1, shadow: false, parts: { a: { geo: Kit.join(Array.from({ length: 6 }, (_, i) => { const a = i * TAU / 6; return Kit.moved(Kit.box(19, 26, 3, '#ffd34d', { bevel: 1.2, top: '#fff6c0', glow: .6 }), { at: [cos(a) * 29, 0, sin(a) * 29], rot: [0, PI / 2 - a, 0] }); })) } } }));
  Kit.def('foe', type => MODEL[type]());

  const gem = k => Kit.moved(Kit.join([Kit.cone(4.4 * k, 8 * k, '#ffc53a', { seg: 4, flat: true, top: '#fff6c0', glow: .5, at: [0, 4 * k, 0] }), Kit.cone(4.4 * k, 6 * k, '#ffb02e', { seg: 4, flat: true, top: '#ee8426', glow: .5, at: [0, -3 * k, 0], rot: [PI, 0, 0] })]), { rot: [0, .4, -.55], at: [0, 7 * k, 0] });
  const shard = (k, cap) => () => ({ cap, ink: 1.1, shadow: false, parts: { gem: { geo: gem(k) } }, pose(p, e, t) { const q = t + off(e); p.gem.ry = q * 2.4; p.gem.y = 2 + sin(q * 5) * 1.6; } });
  Kit.def('shard', shard(1, 170)); Kit.def('shardbig', shard(1.7, 170));

  Kit.def('core', () => ({ cap: 4, ink: 1.5, parts: {
    gem: { at: [0, 26, 0], geo: Kit.join([Kit.cyl(5, 14, 16, '#3fb9a8', { seg: 6, flat: true, top: '#c9fff0', glow: .3, at: [0, 13.5, 0] }), Kit.cyl(15, 12, 11, '#1f8a86', { seg: 6, flat: true, top: '#3fb9a8', glow: .35 }), Kit.cone(12, 13, '#4fc7b4', { seg: 6, flat: true, top: '#1f7a7c', glow: .35, at: [0, -12, 0], rot: [PI, 0, 0] })]) },
    ring: { at: [0, 26, 0], geo: Kit.join([Kit.torus(19.5, 2.8, '#e8ae3e', { seg: 16, rot: [PI / 2, 0, 0] }), [0, 1, 2, 3].map(i => Kit.rock(4.6, '#fff0a8', { glow: .9, at: [cos(i * PI / 2) * 19.5, 0, sin(i * PI / 2) * 19.5] }))]) } },
  pose(p, e, t) { const y = 4 + sin(t * 3) * 3; p.gem.y = p.ring.y = y; p.gem.ry = t * 1.2; p.gem.rz = -.42; p.ring.ry = -t * .9; p.ring.rx = sin(t * 1.7) * .22; } }));
})();
