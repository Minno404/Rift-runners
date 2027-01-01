'use strict';
// Bounty hunters with their weapons, the drone and the turret. Everything hangs from `body`, whose pivot is the hip at y = 24.
if (window.THREE) (() => {
  const { box, cyl, cone, ball, torus, lathe, extrude, join, moved, mirror, paint, INK } = Kit, { sin, cos, abs, max, min, PI } = Math;
  const HIP = 24, GOLD = '#f0b73e', LEATHER = '#8a5233', DARKL = '#5a3527', STEEL = '#a39b93', METAL = '#7d7482', GUNDARK = '#4c4250', PANTS = '#5b4652', BOOT = '#74422c', GLOVE = '#b06c40', BONE = '#f1e2bd';
  const LOOK = {
    vex: { scarf: '#f0533a', scarfD: '#b03326', glow: '#ffd95a', wide: 1 },
    marrow: { scarf: '#e9b93c', scarfD: '#a97a1f', glow: '#ff6a35', wide: 1.2 },
    quill: { scarf: '#f1e2bd', scarfD: '#b9a57c', glow: '#8ff5cf', wide: .88 },
    tock: { scarf: '#e4693c', scarfD: '#a3421f', glow: '#8ff0e4', wide: 1.02 },
    cass: { scarf: '#54445e', scarfD: '#372c42', glow: '#ff9a2e', wide: 1.18 },
    wren: { scarf: '#e8506e', scarfD: '#a5304c', glow: '#ffd3ee', wide: .84 },
    dredge: { scarf: '#4a6fae', scarfD: '#2f4778', glow: '#7ff2e6', wide: 1.3, size: 1.13 }, // size = the whole body, the gun keeps its own
    halo: { scarf: '#ffbe2e', scarfD: '#b87a1c', glow: '#ffe45c', wide: .96 },
  };
  const hex = c => /^[0-9a-f]{3,6}$/i.test(c) ? '#' + c : c;

  // Cloth with thickness. f(u, v) -> [x, y, z], outer side faces du x dv. rows = one outer colour per row of v.
  function sheet(f, nu, rows, inner, th = 2) {
    const nv = rows.length, P = [], Q = [], V = THREE.Vector3, at = (u, v) => new V(...f(u, v));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, h = .02, n = at(u + h, v).sub(at(u - h, v)).cross(at(u, v + h).sub(at(u, v - h))).normalize().multiplyScalar(th / 2), p = at(u, v);
      P.push(p.clone().add(n)); Q.push(p.sub(n));
    }
    const by = {}, id = (i, j) => j * (nu + 1) + i, quad = (c, a, b, d, e) => (by[c] ||= []).push(a, b, d, a, d, e); // a b d e turn counter-clockwise seen from outside
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), d = id(i + 1, j + 1), e = id(i, j + 1); quad(rows[j], P[a], P[b], P[d], P[e]); quad(inner, Q[b], Q[a], Q[e], Q[d]); }
    for (let j = 0; j < nv; j++) { let a = id(0, j), b = id(0, j + 1); quad(rows[j], P[a], P[b], Q[b], Q[a]); a = id(nu, j); b = id(nu, j + 1); quad(rows[j], P[b], P[a], Q[a], Q[b]); }
    for (let i = 0; i < nu; i++) { let a = id(i, 0), b = id(i + 1, 0); quad(rows[0], P[b], P[a], Q[a], Q[b]); a = id(i, nv); b = id(i + 1, nv); quad(rows[nv - 1], P[a], P[b], Q[b], Q[a]); }
    return Object.entries(by).map(([c, l]) => { const g = new THREE.BufferGeometry().setFromPoints(l); g.computeVertexNormals(); return paint(g, c); });
  }
  // tapered limb from a to b
  function limb(a, b, ra, rb, c, seg = 7) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(rb, ra, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.addScaledVector(d, .5).toArray());
    return paint(g, c);
  }
  const Z = PI / 2, along = (r1, r2, h, c, x, y, o = {}) => cyl(r1, r2, h, c, { seg: 8, ...o, at: [x, y, o.z || 0], rot: [0, 0, -Z] }); // cylinder along +x, r1 = front radius

  // toothed blade lying flat, axis = y
  const disc = (r, teeth, c, G, o) => moved(join([
    extrude(Array.from({ length: teeth * 2 }, (_, i) => { const a = (i % 2 ? i - 1.5 : i) / teeth * PI, q = i % 2 ? r * .76 : r; return [q * cos(a), q * sin(a)]; }), 3.4, c, { rot: [Z, 0, 0], bevel: .8 }),
    [-1, 1].map(s => torus(r * .55, 1.7, G, { glow: 1, seg: 12, rot: [Z, 0, 0], at: [0, 1.7 * s, 0] })), cyl(r * .3, r * .3, 6.4, GOLD, { seg: 7 })]), o);

  // ---------- weapons: x = 40 is the muzzle, y = 0 is the barrel line ----------
  // the legends: a weapon key with * is the same gun repainted from dark to light in two colours, with something of its own on it
  const FINE = {
    blaster: ['#7a4a14', '#ffe08a', () => [extrude(Array.from({ length: 10 }, (_, i) => { const a = i * PI / 5 + PI / 2, r = i % 2 ? 2.6 : 6; return [r * cos(a), r * sin(a)]; }), 2, '#fff3cf', { at: [13, .5, 6.4], bevel: .5 }), along(5.8, 5.8, 2.2, '#fff3cf', 27, 0)]],
    shotgun: ['#5c1420', '#e0574a', () => [lathe([[3.4, 0], [3.6, 7], [1.4, 10], [1.4, 14]], '#4f9a6a', { seg: 9, at: [3, 4.6, 0], rot: [0, 0, .5] }), [20, 31].map(x => box(3, 4, 13, GOLD, { at: [x, 1, 0], bevel: .8 }))]],
    rail: ['#1f2f55', '#9fd0ea', () => [[0, 1, 2].map(i => extrude([[0, 0], [-3.4, -5], [-2.4, -15 + i * 2], [0, -19 + i * 3], [2.4, -14], [3, -5]], 1.4, ['#f6efe0', '#e8506e', '#f6efe0'][i], { bevel: .4, at: [31 - i * 3.4, -3, 3 - i * 2], rot: [0, 0, -.2 + i * .22] })), along(5.4, 5.4, 2.6, '#f6efe0', 32, 0)]],
    rocket: ['#8b8071', '#fffaf0', () => [lathe([[6.4, 0], [5, 3], [4, 8], [1.6, 10], [0, 10.4]], GOLD, { seg: 10, at: [26, 12, 0], top: '#ffe9a8' }), ball(1.8, '#8a5a20', { seg: 6, at: [26, 11.4, 0] }), box(3, 3, 3, GOLD, { at: [26, 11, 0] })]],
    flame: ['#1e1420', '#a02a2c', () => [-1, 1].map(s => [limb([30, 3, 6 * s], [33, 10, 11 * s], 3, 2.2, '#f3e3c0', 6), limb([33, 10, 11 * s], [40, 15, 10 * s], 2.2, .4, '#f3e3c0', 6), ball(1.7, '#ffd34d', { ...{ glow: 1 }, seg: 6, at: [38, 3, 5 * s] })])],
    blade: ['#3a2c66', '#e6dcff', () => [extrude([[0, 11], [-8, 8], [-11, 0], [-8, -8], [0, -11], [-4, -5], [-5, 0], [-4, 5]], 2.6, '#fff0b0', { glow: .6, bevel: .5, at: [14, 12, 0], rot: [0, PI, 0] })]],
    cannon: ['#17131c', '#5d5868', () => [ball(9, '#17131c', { seg: 12, at: [34.8, 1, 0], top: '#3b3546' }), cyl(8, 8, 1.6, '#fffaf0', { seg: 14, at: [20, 1, 12.2], rot: [PI / 2, 0, 0] }), [-2.6, 2.6].map(y => torus(2.1, .95, '#17131c', { seg: 9, at: [20, 1 + y, 13.2] }))]],
    swarm: ['#234a2c', '#b9e36a', () => [[0, 1, 2, 3, 4].map(i => { const a = -.9 + i * .45; return cone(2, 9, '#ffd34d', { seg: 5, at: [14, 18 + cos(a) * 3, sin(a) * 11], rot: [a, 0, 0] }); }), along(12.6, 12.6, 3, '#ffd34d', 14, 5, { seg: 11 })]],
  };
  function gun(w, el) {
    if (!w.endsWith('*')) return plainGun(w, el);
    const [d, l, more] = FINE[w = w.slice(0, -1)], g = join([plainGun(w, el)]), c = g.attributes.color, q = g.attributes.glow, a = new THREE.Color(d), b = new THREE.Color(l), m = new THREE.Color();
    for (let i = 0; i < c.count; i++) if (!q.getX(i)) { m.copy(a).lerp(b, min(1, (c.getX(i) * .35 + c.getY(i) * .5 + c.getZ(i) * .15) * 2.1)); c.setXYZ(i, m.r, m.g, m.b); }
    return [g, more()];
  }
  function plainGun(w, el) {
    const G = typeof ELEMENTS !== 'undefined' && ELEMENTS[el] ? ELEMENTS[el].color : '#ffcf6b', glow = { glow: 1 };
    if (w === 'shotgun') return [
      extrude([[-6, -7], [2, -4], [8, -4], [8, 4], [0, 3], [-7, -1]], 6, LEATHER), box(12, 11, 12, '#b98f42', { at: [11, 0, 0] }), box(8, 3.4, 5, G, { ...glow, at: [11, 6, 0] }),
      [-3.6, 3.6].map(z => [along(3.6, 3.6, 24, METAL, 27, 1, { z }), along(4.6, 4.6, 5, STEEL, 37.5, 1, { z }), along(2.6, 2.6, 1, INK, 40, 1, { z }), box(9, 2.6, 2.6, G, { ...glow, at: [22, 4.6, z] })]),
      box(12, 6, 12, LEATHER, { at: [24, -3.5, 0] })];
    if (w === 'rail') return [
      extrude([[-14, -8], [-8, -8], [0, -3], [6, -3], [6, 3], [-14, 2]], 5.5, LEATHER), box(16, 9, 8, GUNDARK, { at: [10, 0, 0] }), box(26, 4, 4.6, STEEL, { at: [27, -1.5, 0] }),
      [19, 25, 31].map(x => along(4.6, 4.6, 3, G, x, 0, glow)), box(5, 10, 9, METAL, { at: [37.5, 0, 0] }), box(1.4, 4, 4, G, { ...glow, at: [40, 0, 0] }),
      along(3.4, 2.8, 14, GUNDARK, 10, 8), along(2.6, 2.6, 1, G, 17.4, 8, glow), box(4, 4, 3, GOLD, { at: [10, 5, 0] })];
    if (w === 'rocket') return [
      along(8, 8, 32, '#7f9460', 15, 3, { seg: 9 }), along(10, 7, 9, METAL, 35.5, 3, { seg: 10 }), along(7, 7, 1, INK, 40, 3, { seg: 10 }), cone(5.2, 7, G, { ...glow, at: [38.5, 3, 0], rot: [0, 0, -Z], seg: 8 }),
      along(9, 9, 4, GOLD, 24, 3, { seg: 10 }), along(9, 9, 4, GOLD, 5, 3, { seg: 10 }), along(6, 9.5, 5, GUNDARK, -3, 3, { seg: 10 }), box(12, 3, 7, G, { ...glow, at: [14.5, 10.8, 0] }), box(5, 9, 5, LEATHER, { at: [11, -7, 0] })];
    if (w === 'flame') return [
      extrude([[-8, -8], [-2, -8], [3, -4], [8, -4], [8, 1], [-8, 1]], 6, LEATHER), [-5.4, 5.4].map(z => [along(5.2, 5.2, 19, '#d8432f', 5, 5, { z }), along(2.6, 5.2, 3.4, '#ff8468', 16, 5, { z }), along(5.8, 5.8, 3.4, GOLD, 3, 5, { z }), along(5.2, 3, 2.4, '#8f2a22', -5.4, 5, { z })]),
      along(3.6, 4.4, 18, METAL, 21, -2), along(8, 4.2, 9, GUNDARK, 33.5, -2, { seg: 10 }), along(8.8, 8.8, 2.6, STEEL, 38, -2, { seg: 10 }), along(6.6, 6.6, 1, INK, 39.3, -2, { seg: 10 }), along(5.4, 5.4, 2.6, G, 26.4, -2, glow),
      Kit.tube([[14, 9, 0], [22, 14, 0], [29, 10, 0], [31, 2, 0]], 1.9, GOLD, { steps: 7, seg: 5 }), limb([30, -8, 0], [39, -9, 0], 1.6, 1.3, STEEL, 5), cone(3.4, 9, G, { ...glow, seg: 6, at: [41, -5.4, 0], rot: [0, 0, -.35] }), cone(2.6, 5, G, { ...glow, seg: 6, at: [41, -2, 0], rot: [0, 0, -Z] })];
    if (w === 'blade') return [
      extrude([[-8, -8], [-2, -8], [4, -4], [10, -4], [10, 3], [-8, 2]], 6, LEATHER), box(14, 9, 10, GUNDARK, { at: [8, -2, 0] }), [-1, 1].map(s => box(27, 3.6, 4, METAL, { at: [23, -5, 6.6 * s], rot: [0, -.1 * s, 0] })), box(8, 3, 17, STEEL, { at: [14, -5, 0] }),
      cyl(3, 3.6, 7, METAL, { at: [25.5, -1, 0], seg: 7 }), box(8, 3, 5, G, { ...glow, at: [7, 3.4, 0] }), disc(16, 9, '#dcd5cf', G, { at: [25.5, 5, 0], rot: [.16, .2, 0] })];
    if (w === 'cannon') return [
      extrude([[-9, -8], [-3, -8], [2, -4], [6, -4], [6, 3], [-9, 2]], 7, LEATHER), ball(9.4, GUNDARK, { seg: 9, at: [6, 1, 0] }),
      lathe([[9, 0], [11, 3], [11, 12], [10, 24], [10, 26]], METAL, { seg: 11, at: [6, 1, 0], rot: [0, 0, -Z] }), [13, 24].map(x => along(12, 12, 3.4, GOLD, x, 1, { seg: 11 })), along(11.4, 11.4, 2.4, G, 18.5, 1, { ...glow, seg: 11 }),
      along(13.4, 12, 5.6, STEEL, 33, 1, { seg: 11 }), along(10.8, 10.8, 1, INK, 35.8, 1, { seg: 11 }), ball(8.4, '#5d5470', { seg: 9, at: [34.6, 1, 0], top: '#9b8fb0' }), torus(8.2, 1.3, G, { ...glow, seg: 11, at: [35.4, 1, 0], rot: [0, Z, 0] }),
      along(1.8, 1.8, 7, GUNDARK, 3, 1, { z: 0 }), limb([4, 1, -8], [4, 1, -14], 2, 2, STEEL, 6), limb([4, 1, -13.6], [4, 9, -13.6], 1.7, 1.7, STEEL, 5), ball(3, '#d8432f', { seg: 6, at: [4, 10, -13.6] })];
    if (w === 'swarm') return [
      extrude([[-9, -8], [-3, -8], [2, -4], [8, -4], [8, 3], [-9, 2]], 6, LEATHER), box(10, 13, 13, GUNDARK, { at: [9, 2, 0], bevel: 2 }),
      [[0, 0], ...[0, 1, 2, 3, 4, 5].map(i => [cos(i * PI / 3) * 9.4, sin(i * PI / 3) * 9.4])].map(([z, y], i) => { const o = { z, seg: 6 }, Y = y + 3; return [along(5.5, 5.5, 25, i % 2 ? '#f2b035' : '#ffc94f', 24, Y, o), along(4.3, 4.3, .8, INK, 36.7, Y, o), cone(3.1, 5.4, G, { ...glow, seg: 6, at: [38.4, Y, z], rot: [0, 0, -Z] })]; }),
      [16, 31].map(x => along(15.4, 15.4, 2.8, '#4a3340', x, 3, { seg: 6 })), box(8, 4, 5, G, { ...glow, at: [8, 9.4, 0] })];
    return [
      extrude([[-2, -8], [4, -8], [9, -3], [9, 3], [-3, 2]], 6, LEATHER), box(21, 11, 10, METAL, { at: [15, 0, 0] }), box(13, 2.6, 5, G, { ...glow, at: [15, 5.6, 0] }), [-1, 1].map(s => box(11, 3.6, 2, G, { ...glow, at: [16, 0, 4.8 * s] })),
      along(4.4, 5.2, 10, STEEL, 30, 0), along(5.4, 5.4, 5, GUNDARK, 37.5, 0), along(3, 3, 1, INK, 40, 0), box(6, 8, 6, GUNDARK, { at: [18, -8, 0] }), box(5, 4, 4, GOLD, { at: [6.5, 6.5, 0] })];
  }

  // ---------- heads: origin at the neck ----------
  function head(hero, main, dark) {
    const L = LOOK[hero], g = { glow: 1 };
    if (hero === 'marrow') return [
      lathe([[10.5, -1], [12.5, 4], [12.5, 11], [10, 16.5], [5.5, 19.5], [0, 20.5]], STEEL, { seg: 12, top: '#c9c0b4' }), box(6, 12, 15, INK, { at: [10.2, 5, 0] }), box(4, 13, 4.4, STEEL, { at: [12.6, 3.4, 0] }),
      [-4.6, 4.6].map(z => box(3, 4.4, 4.8, L.glow, { ...g, at: [13, 6.4, z] })), cyl(13.8, 13.8, 4.6, '#6c6466', { at: [0, 11.4, 0], seg: 12 }),
      [30, 90, 150, 210, 270, 330].map(a => box(3, 3, 3, '#f4e7cf', { bevel: 0, rot: [0, -a * PI / 180, 0], at: [14 * cos(a * PI / 180), 11.6, 14 * sin(a * PI / 180)] })),
      extrude([[13, 12], [13, 18], [7, 25], [-4, 27], [-15, 22], [-17, 12], [-11, 12], [-7, 18], [6, 18]], 6, '#d4582f')];
    if (hero === 'quill') {
      const hood = lathe([[10, -3], [12.5, 3], [13, 9], [11, 15], [7.5, 19.5], [3.8, 23], [.1, 26]], main, { seg: 12 }), p = hood.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = max(0, y - 9); p.setX(i, p.getX(i) - k * k * .062); p.setY(i, y - max(0, y - 18) * .15); } hood.computeVertexNormals();
      return [hood, sheet((u, v) => { const a = -PI * (u * 2 - 1), r = 9.6 + v * 1.4; return [8.2 + v * 3.6 - .22 * (r * cos(a)), 7 + r * cos(a) * 1.02, r * sin(a) * .92]; }, 12, [dark], dark, 2.4),
        ball(9.4, INK, { seg: 9, at: [4.6, 6.6, 0] }), extrude([[-6, 5], [0, 8], [6, 5], [5, -2], [0, -9], [-5, -2]], 4, BONE, { at: [12.6, 6, 0], rot: [0, Z, 0] }),
        [-1, 1].map(s => box(2, 3.4, 5, L.glow, { ...g, at: [14.8, 7.6, 2.9 * s], rot: [.35 * s, 0, 0] }))];
    }
    if (hero === 'tock') return [
      ball(12, '#cf8f42', { seg: 10, at: [0, 7.5, 0], scale: [1, .95, 1.04], top: '#eab364' }), cyl(12.7, 12.7, 4.4, '#5a3830', { at: [0, 8, 0], seg: 12 }), box(2, 2, 9, INK, { at: [11.2, 1, 0] }),
      [-1, 1].map(s => [cyl(6.8, 7.4, 6, BONE, { seg: 9, at: [11, 9, 6.4 * s], rot: [0, 0, -1.2] }), cyl(5.2, 5.2, 1.4, L.glow, { ...g, seg: 9, at: [14, 10.2, 6.4 * s], rot: [0, 0, -1.2] }), cyl(2.3, 2.3, 1.2, INK, { seg: 6, at: [15, 10.4, 5.8 * s], rot: [0, 0, -1.2] }), cyl(4.6, 5.6, 4, LEATHER, { seg: 7, at: [-1, 7, 13 * s], rot: [Z * s, 0, 0] })]),
      limb([-3, 17, 0], [-8, 28, 0], 1.7, 1.3, GUNDARK, 5), ball(4.2, L.glow, { ...g, seg: 6, at: [-8.6, 30, 0] })];
    if (hero === 'cass') { // welder: big dark face plate with one bright slit, orange hair behind it
      const M = '#40384c', ML = '#665a76';
      return [ball(11.4, '#a5583a', { seg: 10, at: [-1, 8, 0], top: '#c9764c' }), cyl(12.4, 12.4, 3.6, LEATHER, { seg: 11, at: [-.6, 13, 0], rot: [0, 0, .12] }),
        sheet((u, v) => { const a = (u - .5) * (2.9 - v * .7), r = 15 - v * v * 3; return [r * cos(a) + (v < .3 ? (v - .3) * 9 : 0), 20 - v * 27, r * sin(a) * (1.06 - v * .2)]; }, 6, [ML, ML, M, M, M], INK, 2.8),
        box(3, 10, 19, STEEL, { at: [15, 9.4, 0] }), box(3, 5.6, 15, L.glow, { ...g, at: [16, 9.4, 0] }), [-3.4, 0, 3.4].map(z => box(2, 5, 1.5, INK, { bevel: 0, at: [12.6, -2.4, z] })),
        [-1, 1].map(s => cyl(4, 4, 3.4, GOLD, { seg: 7, at: [1, 11, 13.6 * s], rot: [Z, 0, 0] })), ball(8, '#ff8a2b', { seg: 8, at: [-9, 18, 0], scale: [1, .9, 1.05], top: '#ffb84f' }), ball(5, '#ff8a2b', { seg: 7, at: [-16, 22, 0], top: '#ffb84f' }), cyl(4.4, 4.4, 3, '#40384c', { seg: 7, at: [-13.2, 20.4, 0], rot: [0, 0, .95] })];
    }
    if (hero === 'wren') { // wide flat hat, long feathers sweeping back
      const H = '#6d4aa0', plume = (len, z, up, c, tip) => sheet((u, v) => { const k = u * len, w = (v - .5) * 7.4 * sin(PI * min(1, .16 + u * .84)) ** .6; return [-k * .93 - abs(v - .5) * 5, up * sin(u * 2.3) - abs(v - .5) * 2, z * (1 + u * 2.6) + w]; }, 6, [c, tip], c, 1.8);
      return [cyl(8.4, 7.6, 14, '#4a3150', { seg: 9, at: [0, 5, 0] }), [-1, 1].map(s => box(2, 3, 4.6, L.glow, { ...g, at: [8.4, 7.4, 3.2 * s], rot: [-.3 * s, 0, 0] })),
        sheet((u, v) => { const a = (u - .5) * 2.6, r = 9.6 + v; return [r * cos(a), 5 - v * 7, r * sin(a)]; }, 5, [L.scarf], L.scarfD, 2),
        moved(join([
          sheet((u, v) => { const a = (u * 2 + 1) * PI, r = 6.5 + v * 14; return [r * cos(a) * 1.02, -v * v * 2.6 + v * sin(a * 2 + .6) * 1.2, r * sin(a)]; }, 14, [H, H], '#3c2860', 2.4), lathe([[8.8, 0], [8.8, 4]], GOLD, { seg: 11 }), lathe([[8.6, 3.4], [8, 8.4], [0, 9]], H, { seg: 11, top: '#9470c8' }),
          moved(join([plume(32, 1.2, 8, '#e8506e', '#ff8a9c'), plume(27, -2, 5, '#2fa7a0', '#6fe0cf'), plume(22, 3.4, 3, '#ffbe2e', '#ffe08a')]), { at: [-3, 5, -5], rot: [0, -.18, 0] }), ball(3, GOLD, { seg: 6, at: [-2, 5, -8.6] })]), { at: [-1, 11.6, 0], rot: [-.1, 0, .12] })];
    }
    if (hero === 'dredge') { // deep-sea diver: big copper globe with 3 windows
      const C = '#c9713c', CL = '#f0a566', port = (r, o) => moved(join([torus(r, 2.2, GOLD, { seg: 10, rot: [0, Z, 0] }), along(r, r, 2, L.glow, 0, 0, { ...g, seg: 10 }), box(2, 1.7, r * 2, '#8a4a2a', { bevel: 0, at: [1.6, 0, 0] }), box(2, r * 2, 1.7, '#8a4a2a', { bevel: 0, at: [1.6, 0, 0] })]), o);
      return [ball(15.6, C, { seg: 13, at: [0, 12, 0], top: CL }), lathe([[17, -5], [17, -1], [13, 1]], GOLD, { seg: 12 }), [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i + .5) * PI / 4; return box(3.4, 3.4, 3.4, '#8a4a2a', { bevel: 0, at: [16 * cos(a), -.4, 16 * sin(a)], rot: [0, -a, 0] }); }),
        port(8, { at: [14.8, 12, 0] }), [-1, 1].map(s => port(4.8, { at: [2, 14.4, 14.6 * s], rot: [-.15 * s, -Z * s, 0] })), torus(15.6, 1.5, '#8a4a2a', { seg: 14, at: [-1, 12, 0], rot: [0, Z, 0] }),
        cyl(4.6, 5.6, 5, GOLD, { seg: 8, at: [0, 28.6, 0] }), cyl(2, 2, 5, STEEL, { seg: 6, at: [0, 32, 0] }), box(4, 3, 14, '#d8432f', { at: [0, 35, 0] })];
    }
    if (hero === 'halo') { // beekeeper: straw dome, dark veil, bright ring over it
      const S = '#f5cf7c', V = '#54395c';
      return [lathe([[9, -3], [12, 2], [13, 12], [12, 14]], V, { seg: 11, top: '#76537c' }), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const a = (i + .5) * PI / 5; return limb([10.4 * cos(a), -2, 10.4 * sin(a)], [13.4 * cos(a), 12, 13.4 * sin(a)], .8, .8, '#8f6a94', 3); }),
        torus(12.3, 1.2, GOLD, { seg: 11, at: [0, 1.6, 0], rot: [Z, 0, 0] }), [-1, 1].map(s => ball(3, L.glow, { ...g, seg: 7, at: [12.4, 7.4, 4.4 * s], scale: [.7, 1.2, 1] })),
        lathe([[14, 11.6], [18.6, 11], [18.6, 13], [12.4, 15], [11.6, 20], [7.6, 24], [0, 25.4]], S, { seg: 13, top: '#fff0bd' }), cyl(12.8, 13, 3, '#4a3340', { seg: 12, at: [0, 16, 0] }),
        torus(13.4, 2.3, L.glow, { ...g, seg: 18, at: [-3, 34, 0], rot: [Z, .16, 0] }), limb([-13, 20, 0], [-16.4, 32.4, 0], 1.3, 1.1, GUNDARK, 5)];
    }
    const HAT = '#7d4629';
    return [
      cyl(9.6, 9, 13, '#5b3540', { at: [0, 5, 0], seg: 10 }),
      sheet((u, v) => { const a = (u - .5) * 2.1, r = 11.6; return [r * cos(a), 9 - v * 5, r * sin(a)]; }, 5, [L.glow], INK, 2).map((q, i) => { if (!i) q.attributes.glow.array.fill(1); return q; }),
      box(1.6, 1.8, 9, '#fffbe6', { ...g, at: [12.6, 6.6, 0] }),
      moved(join([
        sheet((u, v) => { const a = u * PI * 2, s = sin(a) ** 2, r = 7 + v * (cos(a) > 0 ? 6.5 + 4.5 * s : 9.5 + s * 1.5); return [r * cos(a), v * v * (s * 5.5 - (1 - s) * (cos(a) > 0 ? -1 : 2.5)), r * sin(a)]; }, 14, ['#8f5434', '#8f5434'], '#4f2b20', 2.4),
        lathe([[9.8, 0], [9.8, 4]], GOLD, { seg: 12 }), lathe([[9.6, 3.6], [9, 9], [7.6, 13.4]], HAT, { seg: 12, top: '#94583a' }),
        [-1, 1].map(s => ball(5, '#94583a', { seg: 7, at: [-.5, 12.6, 3.5 * s], scale: [1.55, .62, .82] })), box(12, 2, 2, '#4f2b20', { at: [0, 14, 0] }),
        cyl(3, 3, 1.6, '#fff0b0', { seg: 5, at: [10, 2.4, 0], rot: [0, 0, -Z] })]), { at: [-1.2, 11.6, 0], rot: [0, 0, .2] })];
  }

  Kit.def('hunter', (hero, main, dark, weapon, el) => {
    if (!LOOK[hero]) hero = 'vex'; main = hex(main || '2fa7a0'); dark = hex(dark || '1c6b6c');
    const L = LOOK[hero], W = L.wide, HEM = '#f0c263', wide = g => moved(g, { scale: [W > 1 ? 1.08 : 1, 1, W] });
    // skirt panel between two angles (degrees), r and hem height per panel
    const panel = (a0, a1, b0, b1, r1, back, y0, y1, dip) => sheet((u, q) => {
      const v = q < .667 ? q * 1.29 : .86 + (q - .667) * .42, a = (a0 + (a1 - a0) * u + ((b0 + (b1 - b0) * u) - (a0 + (a1 - a0) * u)) * v) * PI / 180, pl = 1 + .09 * v * cos(u * PI * 4), k = max(0, v) ** 1.25, r = 9.5 + (r1 - 9.5) * k;
      return [r * cos(a) * pl - back * k * abs(cos(a)), y0 + (y1 - y0) * v - dip(u) * v, r * sin(a) * pl];
    }, 4, [main, main, HEM], dark, 2.2);
    const tail = panel(88, 178, 84, 163, 17, 11, 2, -17, u => u * 3), front = panel(34, 86, 46, 80, 15.5, 0, 2, -10, u => (1 - u) * 1);
    const leg = join([cyl(5.2, 4.4, 15, PANTS, { at: [0, -6, 0], seg: 8 }), cyl(5.6, 5.2, 10, BOOT, { at: [0, -16, 0], seg: 8 }), cyl(6.3, 6.3, 2.6, GOLD, { at: [0, -12, 0], seg: 8 }), box(17, 7, 11, BOOT, { at: [4, -19.4, 0], bevel: 1.8 }), box(18, 2.6, 11.6, '#3f2630', { at: [4, -22.7, 0], bevel: .5 })]);
    const body = wide(join([
      lathe([[10, -1], [10, 4], [12, 14], [9, 19], [4, 21]], main, { seg: 10, scale: [.86, 1, 1] }), box(3, 16, 9, '#efd6a6', { at: [9, 9, 0], rot: [0, 0, .06] }), cyl(10.8, 10.8, 4.4, DARKL, { at: [0, 1.6, 0], scale: [.92, 1, 1], seg: 10 }), box(3.4, 7, 8, GOLD, { at: [10.6, 1.6, 0] }),
      cyl(12.6, 12.6, 4, LEATHER, { seg: 10, at: [0, 10, 0], rot: [-.75, 0, 0], scale: [.92, 1, 1] }), [-.6, 0, .6].map(a => box(3, 3.4, 3, '#ffd98a', { bevel: 0, at: [12 * cos(a), 10 - sin(a) * 8.6, sin(a) * 9.6] })),
      sheet((u, v) => { const a = -u * PI * 2, r = 6 + v * 8; return [r * cos(-a) * .86, 21 - v * v * 7 - (cos(-a) < 0 ? v * 2 : 0), r * sin(-a)]; }, 10, [main], dark, 2),
      torus(7.6, 4.2, L.scarf, { seg: 10, at: [.5, 20.4, 0], rot: [Z, 0, 0], scale: [1.1, 1.1, .85] }), front, mirror(join(front)),
      box(6, 7, 3, dark, { at: [1, -5, 14] }), box(7, 7, 4, LEATHER, { at: [-3, -2, -12.4] }),
      hero === 'marrow' && [-1, 1].map(s => [ball(8, STEEL, { seg: 7, at: [0, 16.5, 12.4 * s], scale: [1.15, .85, .95], top: '#cfc6ba' }), cyl(9.4, 9.8, 2.6, '#6c6466', { seg: 8, at: [0, 13.4, 13 * s] }), cone(2.6, 7, '#f4e7cf', { seg: 5, at: [0, 24, 13.5 * s], rot: [.3 * s, 0, 0] })]),
      hero === 'tock' && [along(2, 2, 8, GUNDARK, -13, 11, { seg: 6 }), extrude([[-9, -5], [0, -1.5], [9, -5], [9, 5], [0, 1.5], [-9, 5]], 3.4, GOLD, { at: [-18, 11, 0], rot: [0, Z, 0] })],
      hero === 'quill' && [limb([-10, 3, 5], [-13, 22, -8], 3.6, 4.6, LEATHER, 7), [[0, 0], [2, -4], [-2, -5]].map(([x, z]) => limb([-13 + x, 21, -8 + z], [-14.5 + x, 29, -11 + z], 1.6, 2.2, BONE, 4))],
      hero === 'cass' && [[-1, 1].map(s => [cyl(7, 7, 19, '#d8432f', { seg: 9, at: [-16, 10, 7.6 * s] }), ball(7, '#ff7a5c', { seg: 9, at: [-16, 19.5, 7.6 * s], scale: [1, .7, 1] }), cyl(7.7, 7.7, 3.4, GOLD, { seg: 9, at: [-16, 9, 7.6 * s] }), cyl(2, 2, 5, STEEL, { seg: 6, at: [-16, 26, 7.6 * s] }), ball(7.6, LEATHER, { seg: 7, at: [0, 16, 12 * s], scale: [1.15, .8, .9], top: '#b3764a' })]),
        Kit.tube([[-16, 28, 7], [-9, 31, 15], [3, 22, 20], [9, 8, 17]], 1.9, GOLD, { steps: 7, seg: 5 }), extrude([[-7.4, 11], [7.4, 11], [9.4, -12], [6, -17], [-6, -17], [-9.4, -12]], 3, '#b3764a', { at: [12.4, 3, 0], rot: [0, Z, .1] }), box(3.6, 3, 16, GOLD, { at: [12.8, 1.8, 0] })],
      hero === 'wren' && [disc(12, 8, '#dcd5cf', L.glow, { at: [-13, 11, 0], rot: [0, 0, Z + .1] }), disc(6.5, 6, '#dcd5cf', GOLD, { at: [2, -2, 14.6], rot: [Z, 0, 0] })],
      hero === 'dredge' && [[-1, 1].map(s => [ball(8.6, '#c9713c', { seg: 8, at: [0, 15.6, 12.6 * s], scale: [1.2, .9, .85], top: '#f0a566' }), cyl(9.6, 10, 2.8, GOLD, { seg: 8, at: [0, 12, 12.8 * s] })]),
        moved(join([limb([0, -13, 0], [0, 17, 0], 2.8, 2.4, STEEL, 6), limb([0, 10, -9], [0, 10, 9], 2.2, 2.2, LEATHER, 6), torus(4, 1.7, STEEL, { seg: 8, at: [0, 20, 0], rot: [0, Z, 0] }), torus(14, 2.9, STEEL, { seg: 9, arc: PI, at: [0, 0, 0], rot: [PI, Z, 0] }), [-1, 1].map(s => cone(5.4, 9, STEEL, { seg: 4, at: [0, 3, 13.6 * s], rot: [-.2 * s, 0, 0] }))]), { at: [-16, 8, 0], rot: [.35, 0, .08], scale: [1, 1.05, .85] })],
      hero === 'halo' && [lathe([[4, -9], [9, -8], [10.4, -5], [9.2, -3], [10.6, 0], [9, 2.6], [9.4, 5], [7.2, 7.6], [7, 9.6], [3.6, 12.6], [0, 13.6]], '#eaa62c', { seg: 10, top: '#ffe08a', at: [-16, 9, 0] }), cyl(3.4, 3.4, 2, INK, { seg: 8, at: [-25.8, 7, 0], rot: [0, 0, Z] }), [13.4, 6.4].map((y, i) => cyl(12.7 - i * 1.4, 12.4 - i * 1.4, 2.6, '#ffbe2e', { seg: 10, at: [0, y, 0], scale: [.9, 1, 1] }))],
    ]));
    const arm = (s, e, h) => [limb(s, e, 5.6, 5, main, 6), ball(5, main, { seg: 5, at: e }), limb(e, h, 5, 4.6, main, 6), limb(e.map((q, i) => q + (h[i] - q) * .62), e.map((q, i) => q + (h[i] - q) * .86), 5.7, 5.7, GOLD, 6), box(9, 9, 9, GLOVE, { bevel: 2.2, at: h })];
    const w = 11 * W, fore = ({ rail: 23, rocket: 13, flame: 21, blade: 15, cannon: 15, swarm: 14 })[weapon.replace('*', '')] || 22, low = { rocket: -8, cannon: -9, swarm: -9, blade: -7 }[weapon.replace('*', '')] || -4;
    const ribbon = (z, len, drop, ph) => sheet((u, v) => [-u * len, -drop * u * u + sin(u * 6.5 + ph) * 3.2 * u, z * (1 + u) + (v - .5) * (7 + u * 5) + sin(u * 5 + ph) * 2.5 * u], 6, [L.scarf], L.scarfD, 2.2);
    const pack = /cass|wren|dredge|halo/.test(hero); // something on the back: one scarf end, over the shoulder
    return {
      cap: 2, ink: 1.3, parts: {
        body: { geo: body, at: [0, HIP, 0] }, head: { geo: join(head(hero, main, dark)), at: [0, 21, 0], parent: 'body' },
        legL: { geo: leg, parent: 'body' }, legR: { geo: leg.clone(), parent: 'body' },
        tails: { geo: wide(join([tail, mirror(join(tail))])), parent: 'body' },
        scarf: { geo: join([ribbon(-3, 30, 3, 0), !pack && ribbon(3.5, 23, 7, 2)]), at: pack ? [-5, 20, -12.5 * W] : [-7, 20, 0], parent: 'body' },
        gun: { geo: join([gun(weapon, el), arm([0, 14, w], [0, 4, w + 7], [6, -4, 4]), arm([1, 14, -w], [8, 4, -w - 6], [fore, low, -4])]), parent: 'body' },
        ...hero === 'halo' && { bees: { geo: join([0, 1, 2].map(i => { const a = i * 2.1, q = 27 + i; return moved(join([ball(3.4, '#ffc93a', { seg: 7, scale: [1.35, 1, 1] }), cyl(3.5, 3.5, 1.8, INK, { seg: 7, rot: [0, 0, Z] }), [-1, 1].map(s => box(3.6, 1, 6, '#e9fbff', { bevel: 0, at: [-.6, 3.4, 3.4 * s], rot: [-.4 * s, 0, 0], glow: .5 }))]), { at: [q * cos(a), i * 5 - 4, q * sin(a)], rot: [0, -a - Z, 0] }); })), at: [0, 32, 0], parent: 'body' } },
      },
      pose(p, e, t) {
        const { body: b, head: h, legL, legR, tails, scarf, gun: g } = p, f = e.fire || 0, S = LOOK[hero].size || 1;
        b.s = S; g.s = 1 / S; if (p.bees) { p.bees.ry = -t * 1.7; p.bees.y = sin(t * 4) * 2; }
        if (e.down) {
          b.rz = PI / 2; b.y = -10 + (S - 1) * 10; h.ry = .4; h.rz = -.25; legL.rz = .45; legR.rz = .05; legL.rx = .35; legR.rx = -.4; legL.z = -7 * W; legR.z = 7 * W; tails.rz = .3; tails.y = 2; scarf.rz = PI / 2 - .3; scarf.ry = .5; scarf.x = 4; g.rz = -1.25; g.x = 5; g.y = 6; g.z = 3; g.ry = .3; return;
        }
        // legYaw is a yaw relative to the aim (positive = toward -z), as view3d.js sends it. Past a right angle the legs turn half round and step backward.
        const mv = e.moving || e.dash, L = mv ? -Math.atan2(sin(e.legYaw || 0), cos(e.legYaw || 0)) : 0, mx = cos(L), mz = sin(L), back = abs(L) > 1.75, H = back ? L - PI * Math.sign(L) : L, dir = back ? -1 : 1;
        const w = e.walk || 0, s = sin(w), c = cos(w), up = e.dash ? 2 : mv ? abs(c) * 5 : sin(t * 3) * .6, lean = e.dash ? .5 : mv ? .13 : 0;
        b.y = up; b.rz = -lean * mx; b.rx = lean * mz + (mv && !e.dash ? s * .07 : 0);
        for (const [q, k] of [[legL, -1], [legR, 1]]) {
          const a = e.dash ? k * .95 : mv ? s * k * 1.02 : 0, lift = mv && !e.dash ? max(0, c * k * dir) * 7 : 0;
          q.x = -sin(H) * k * 6.8 * W; q.z = cos(H) * k * 6.8 * W; q.y = lift - up; q.ry = -H + (mv ? 0 : -k * .25); q.rz = a - b.rz * .6; q.rx = -b.rx * .6;
        }
        const flap = mv ? sin(w * 2 - .8) : sin(t * 2.2) * .3;
        tails.rz = e.dash ? -.85 * max(-.1, mx) : mv ? -max(-.12, mx * .34) - .15 - flap * .15 : -.03 + flap * .08; tails.rx = mv ? mz * .32 + sin(w - .6) * .2 : sin(t * 1.4) * .05; tails.ry = mv ? sin(w - 1) * .13 : 0;
        scarf.ry = (mv ? max(-1.2, min(1.2, Math.atan2(-mz, mx))) : -.25) + sin(mv ? w * 1.1 : t * 1.9) * (mv ? .24 : .12); scarf.rz = e.dash ? -.25 : (mv ? -.02 : .42) + sin(mv ? w * 2 - 1.6 : t * 2.4) * (mv ? .17 : .07); scarf.rx = sin(mv ? w + 1 : t * 1.7) * .22;
        h.ry = mv ? max(-.5, min(.5, -H * .45)) : sin(t * .8) * .22 + sin(t * .31) * .16; h.rz = -b.rz * .7 + (mv ? -abs(s) * .05 : sin(t * 3 - .6) * .02); h.rx = -b.rx * .7; h.y = mv ? -abs(s) * 1 : 0;
        // the arms cancel the lean so the muzzle stays on the aim line
        g.rz = -b.rz + f * .16; g.rx = -b.rx; g.x = -5 * f; g.y = -up * .7; b.rz += f * .06;
        if (S !== 1) { b.y += (S - 1) * HIP; g.y -= (S - 1) * HIP / S; } // feet stay on the ground, the muzzle at its height
      },
    };
  });

  Kit.def('gunicon', (w, el) => ({ cap: 1, ink: 1.2, parts: { a: { geo: join([gun(w, el)]) } }, pose() {} })); // the gun alone, for tiles
  Kit.def('drone', () => ({
    cap: 8, ink: 1.2, parts: {
      body: { geo: join([ball(9.5, GOLD, { seg: 10, scale: [1.05, .9, 1], top: '#ffd676' }), cyl(10.2, 10.2, 3.4, DARKL, { seg: 10 }), along(5.4, 5.8, 3, GUNDARK, 9, 1.5), along(4, 4, 1.4, '#9ff5e2', 10.8, 1.5, { glow: 1 }), along(2.6, 2.6, 9, METAL, 11, -6), box(7, 3, 6, GUNDARK, { at: [4, -7, 0] }), cyl(1.8, 1.8, 5, GUNDARK, { at: [0, 10, 0], seg: 6 }), extrude([[0, 0], [-9, 6], [-9, -3]], 3, '#d4582f', { at: [-7, 0, 0] })]) },
      rotor: { geo: join([box(28, 2.2, 4.6, '#fff0d0', { bevel: .6 }), cyl(2.8, 2.8, 3.4, '#d4582f', { seg: 6 })]), at: [0, 13, 0], parent: 'body' },
    },
    pose(p, e, t) { const k = t + (e.id || 0) * 1.7; p.body.y = sin(k * 4) * 3; p.body.rz = -.08 + sin(k * 3) * .06; p.body.x = -3 * (e.fire || 0); p.rotor.ry = t * 26; },
  }));

  Kit.def('turret', () => ({
    cap: 8, ink: 1.3, parts: {
      base: { geo: join([[.6, 2.2, 3.7, 5.3].map(a => [limb([cos(a) * 6, 13, sin(a) * 6], [cos(a) * 16, 2, sin(a) * 16], 3.6, 2.8, LEATHER, 6), cyl(4, 4.6, 3, GUNDARK, { seg: 7, at: [cos(a) * 17, 1.5, sin(a) * 17] })]), cyl(9, 11, 8, '#d4482f', { seg: 10, at: [0, 14, 0] }), cyl(10.4, 10.4, 2.6, GOLD, { seg: 10, at: [0, 18.5, 0] })]) },
      gun: { geo: join([box(24, 16, 20, '#e2bf82', { bevel: 3 }), box(25, 4, 21, '#d4482f', { bevel: 1, at: [0, -3, 0] }), [-5, 5].map(z => [along(3.6, 3.8, 18, METAL, 19, 0, { z }), along(5, 5, 5, STEEL, 28, 0, { z }), along(3, 3, 1, '#ffd34d', 30.4, 0, { z, glow: 1 })]), cyl(5, 6, 4, GUNDARK, { seg: 9, at: [-2, 9, 0] }), ball(4.2, '#ffd34d', { seg: 8, glow: 1, at: [-2, 11.5, 0] }), box(6, 11, 14, DARKL, { at: [-13, 0, 0] })]), at: [0, 27, 0] },
    },
    pose(p, e, t) { p.gun.x = -4 * (e.fire || 0); p.gun.rz = sin(t * 20) * .02; },
  }));
})();
