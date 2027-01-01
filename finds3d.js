'use strict';
// The six pets from the collection (keys pet:dog, pet:crow, pet:tort, pet:hog, pet:fox, pet:moth) and the light that marks a find.
if (window.THREE) (() => {
  const K = Kit, T = THREE, { box, cyl, cone, ball, torus, lathe, extrude, moved, mirror, tube } = K, join = (...l) => K.join(l), { sin, cos, abs, max, PI } = Math, INK = K.INK, GOLD = '#f0b73e';
  const both = (...l) => { const g = join(l); return [g, mirror(g)]; };
  const limb = (a, b, r0, r1, c, seg = 6) => { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return cyl(r1, r0, d.length(), c, { seg, at: A.addScaledVector(d, .5).toArray(), rot: [e.x, e.y, e.z] }); };
  const eyes = (x, y, z, r, c = INK) => both(ball(r, c, { seg: 7, at: [x, y, z] }), ball(r * .36, '#fff6e0', { seg: 5, glow: 1, at: [x + r * .72, y + r * .5, z + r * .1] }));
  const LEGS = [['legFR', 1, 0], ['legFL', 1, PI], ['legBR', 0, PI], ['legBL', 0, 0]];
  const four = (front, back, F, B) => ({ legFR: { geo: front, at: F }, legFL: { geo: mirror(front), at: [F[0], F[1], -F[2]] }, legBR: { geo: back, at: B }, legBL: { geo: mirror(back), at: [B[0], B[1], -B[2]] } });
  const trot = (p, e, swing) => { for (const [n, , ph] of LEGS) { const a = (e.walk || 0) * 1.6 + ph; p[n].rz = e.moving ? sin(a) * swing : 0; p[n].y = e.moving ? max(0, cos(a)) * 2.4 : 0; } };
  const bob = (e, t) => e.moving ? abs(sin((e.walk || 0) * 1.6)) * 2.2 : sin(t * 3) * .5;

  const make = {
    dog() { // a sand hound with one dark ear and a red neckerchief
      const C = '#d89a55', D = '#9a5f34', P = '#f6dcae', leg = join(limb([0, 1, 0], [0, -9, 0], 3, 2.1, C), box(6, 3, 4.6, P, { at: [1, -9.6, 0], bevel: 1 }));
      return { ink: 1.1, parts: {
        body: { geo: join(ball(8.6, C, { seg: 10, scale: [1.5, .95, .92], top: '#ecb877' }), ball(7.4, P, { seg: 9, at: [5, -2, 0], scale: [.95, .9, .8] }), ball(5, D, { seg: 8, at: [-5, 4.4, 2.5], scale: [1.3, .7, .9] })), at: [0, 15, 0] },
        head: { geo: join(ball(8, C, { seg: 10, at: [2, 3, 0], top: '#ecb877' }), ball(5, P, { seg: 8, at: [9, .4, 0], scale: [1.2, .78, .86] }), ball(2.3, INK, { seg: 7, at: [14.4, 2, 0] }), eyes(8.4, 5.6, 3.9, 1.7),
          extrude([[-3, 0], [3, 0], [4, -9], [0, -13], [-4, -8]], 2.6, D, { at: [-.6, 8.6, 7.2], rot: [.5, 0, .2] }), extrude([[-3, 0], [3, 0], [4, -8], [0, -11], [-4, -7]], 2.6, P, { at: [-.6, 8.6, -7.2], rot: [-.5, 0, .2] }),
          torus(6.6, 2, '#d8432f', { seg: 10, at: [-4, -3, 0], rot: [0, PI / 2 - .5, 0] }), extrude([[0, 5], [0, -5], [8, 0]], 2, '#d8432f', { at: [1, -6.4, 0], rot: [0, 0, -1.2] })), at: [11, 21, 0], parent: undefined },
        tail: { geo: join(tube([[0, 0, 0], [-6, 5, 0], [-8, 13, 0], [-5, 18, 0]], 2.3, C, { steps: 7, seg: 6 }), ball(3, P, { seg: 7, at: [-4.6, 18.6, 0] })), at: [-11, 17, 0] },
        ...four(leg, leg.clone(), [7, 11, 4.4], [-8, 11, 4.4]) },
      pose(p, e, t) { trot(p, e, .8); const y = bob(e, t); p.body.y = p.head.y = p.tail.y = y; p.head.rz = sin(t * 2.1) * .06; p.head.ry = sin(t * .9) * .25; p.tail.rx = sin(t * 13) * .5; } };
    },
    crow() { // flies at shoulder height with a coin in its beak
      const C = '#4b3b58', L = '#7a6690', wing = s => join(extrude([[5, 0], [-3, 0], [-12, 8], [-13, 20], [-7, 17], [-5, 25], [0, 19], [3, 23], [6, 12]], 1.6, C, { bevel: .5, rot: [PI / 2 * s, 0, 0] }), extrude([[4, 0], [-3, 0], [-7, 8], [-2, 15], [5, 9]], 2.2, L, { bevel: .5, rot: [PI / 2 * s, 0, 0] }));
      return { ink: 1.1, parts: {
        body: { geo: join(ball(7.6, C, { seg: 10, scale: [1.5, .9, .95], top: L }), ball(6.6, C, { seg: 10, at: [10, 5.4, 0], top: L }), cone(3, 11, GOLD, { seg: 6, at: [19, 4.6, 0], rot: [0, 0, -PI / 2], scale: [1, 1, .8] }), eyes(13.6, 7.6, 3.6, 1.8, '#ffe28a'),
          cyl(4.2, 4.2, 1.4, '#ffcf4a', { seg: 10, glow: .5, at: [23, 1, 0], rot: [PI / 2, 0, 0] }), [-1, 0, 1].map(i => box(14, 1.8, 4, i ? C : L, { at: [-15, 1, i * 4], rot: [0, i * .24, .1], bevel: .5 })), [10, 12.6, 8].map((x, i) => cone(1.4, 6, L, { seg: 4, at: [x - 2, 12 + (i === 0 ? 1.4 : 0), 0], rot: [0, 0, .6] }))), at: [0, 44, 0] },
        wL: { geo: wing(1), at: [1, 2, 4], parent: 'body' }, wR: { geo: wing(-1), at: [1, 2, -4], parent: 'body' } },
      pose(p, e, t) { const f = sin(t * (e.moving ? 15 : 9)); p.wL.rx = -f * .75 - .1; p.wR.rx = f * .75 + .1; p.body.y = sin(t * 3) * 3 - f * 1.4; p.body.rz = e.moving ? -.14 : .05; } };
    },
    tort() { // a tin tortoise: a kettle for a shell
      const M = '#8fa3a8', L = '#cfdcd8', D = '#566870', S = '#a8b56a', leg = join(cyl(3.6, 4.4, 8, S, { seg: 8, at: [0, -3, 0] }), cyl(4.8, 5, 2.2, D, { seg: 8, at: [0, -7, 0] }));
      return { ink: 1.1, parts: {
        body: { geo: join(lathe([[14.5, 0], [16, 3], [14.5, 9], [9.5, 14.5], [3, 16.5], [0, 16.6]], M, { seg: 14, top: L }), torus(15.2, 1.7, GOLD, { seg: 16, at: [0, 2, 0], rot: [PI / 2, 0, 0] }), ball(3, '#d8432f', { seg: 8, at: [0, 19, 0] }), cyl(1.4, 1.4, 3, D, { seg: 6, at: [0, 16.6, 0] }),
          [0, 1, 2, 3, 4, 5].map(i => ball(1.5, D, { seg: 6, at: [cos(i * PI / 3 + .5) * 12, 10.4, sin(i * PI / 3 + .5) * 12] })), tube([[-13, 6, 0], [-20, 10, 0], [-22, 16, 0]], 2.4, M, { steps: 5, seg: 7 }), cyl(3.2, 2.4, 2, GOLD, { seg: 8, at: [-22.4, 17, 0] })), at: [0, 7.4, 0] },
        head: { geo: join(ball(6.2, S, { seg: 10, at: [4, 2, 0], scale: [1.12, .95, .95], top: '#c9d48c' }), eyes(8, 4.4, 3.4, 1.6), box(1, 1, 5, '#6d7a40', { bevel: 0, at: [10.6, .4, 0] }), limb([-4, -2, 0], [3, 1, 0], 3.4, 3.4, S)), at: [15, 13, 0] },
        ...four(leg, leg.clone(), [9, 8, 9], [-9, 8, 9]) },
      pose(p, e, t) { trot(p, e, .55); p.body.y = p.head.y = bob(e, t) * .5; p.body.rx = e.moving ? sin((e.walk || 0) * 1.6) * .06 : 0; p.head.x = sin(t * 1.3) * 1.5; p.head.rz = sin(t * 1.7) * .1; } };
    },
    hog() { // a cactus hedgehog with a flower
      const C = '#5f9a55', L = '#93c86a', F = '#efcf9d', leg = join(limb([0, 1, 0], [0, -5, 0], 2.4, 2, F), box(5, 2.4, 4, '#b98a5a', { at: [1, -5.6, 0], bevel: .8 })), pin = [];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9 - j * 2; i++) { const n = 9 - j * 2, a = i / n * PI * 2 + j * .4, u = .1 + j * .42, d = [cos(u) * cos(a), sin(u), cos(u) * sin(a)]; if (d[0] > .62) continue; const at = [d[0] * 13 - 2, d[1] * 10.4, d[2] * 10.6]; pin.push(limb(at, at.map((v, q) => v + d[q] * 6.5), 1.5, .2, '#fff0c4', 4)); }
      return { ink: 1.1, parts: {
        body: { geo: join(ball(10.5, C, { seg: 12, at: [-2, 0, 0], scale: [1.24, 1, 1], top: L }), pin, ball(8, F, { seg: 10, at: [7.4, -2, 0], scale: [1, .84, .9] }), cone(3.6, 8, F, { seg: 7, at: [15.6, -2, 0], rot: [0, 0, -PI / 2] }), ball(2, INK, { seg: 7, at: [19.4, -1.8, 0] }), eyes(12.4, 1.6, 3.7, 1.7), both(ball(2.4, '#d9a86e', { seg: 7, at: [7, 5, 6], scale: [.6, 1, 1] })),
          [0, 1, 2, 3, 4].map(i => ball(2.6, '#ff6f91', { seg: 7, at: [-1 + cos(i * 1.257) * 3, 12.4, sin(i * 1.257) * 3], scale: [1, .5, 1] })), ball(1.8, '#ffd34d', { seg: 6, at: [-1, 13.2, 0] })), at: [0, 13, 0] },
        ...four(leg, leg.clone(), [7, 6.6, 4.6], [-7, 6.6, 4.6]) },
      pose(p, e, t) { trot(p, e, .8); p.body.y = bob(e, t) * .7; p.body.rx = e.moving ? sin((e.walk || 0) * 1.6) * .09 : 0; p.body.s = 1 + sin(t * 3) * .012; } };
    },
    fox() { // a snow fox with a big tail
      const C = '#e9f3f4', D = '#9cc4d2', leg = join(limb([0, 1, 0], [0, -10, 0], 2.6, 1.8, C), box(5, 3, 3.8, '#5d8aa0', { at: [.8, -10.4, 0], bevel: 1 }));
      return { ink: 1.1, parts: {
        body: { geo: join(ball(7.4, C, { seg: 10, scale: [1.65, .92, .86] }), ball(6.6, '#ffffff', { seg: 9, at: [8, 1.4, 0], scale: [.9, 1.1, .9] })), at: [0, 16, 0] },
        head: { geo: join(ball(7, C, { seg: 10, at: [1, 2, 0], scale: [1, .92, 1.08] }), cone(4.2, 10, '#ffffff', { seg: 7, at: [9, 0, 0], rot: [0, 0, -PI / 2] }), ball(1.7, INK, { seg: 6, at: [14, .4, 0] }), eyes(6, 3.6, 3.8, 1.6, '#3f8fb0'), both(extrude([[-3.4, 0], [3.4, 0], [.6, 11]], 2.4, C, { at: [-1, 6.4, 4.6], rot: [.25, .5, 0] }), extrude([[-1.8, .6], [1.8, .6], [.4, 7]], 1, D, { at: [.2, 7, 5.2], rot: [.25, .5, 0] }))), at: [13, 24, 0] },
        tail: { geo: join(tube([[2, 0, 0], [-6, 2, 0], [-13, 8, 0], [-16, 16, 0]], 4.6, C, { steps: 8, seg: 8 }), ball(5.6, C, { seg: 9, at: [-14, 12, 0], scale: [.95, 1.3, .95] }), ball(4.6, D, { seg: 8, at: [-16.4, 19, 0], scale: [.9, 1.25, .9] })), at: [-10, 17, 0] },
        ...four(leg, leg.clone(), [8, 12, 3.8], [-8, 12, 3.8]) },
      pose(p, e, t) { trot(p, e, .85); const y = bob(e, t); p.body.y = p.head.y = p.tail.y = y; p.tail.ry = sin(t * 2.4) * .35; p.tail.rz = sin(t * 1.7) * .08; p.head.ry = sin(t * .7) * .3; } };
    },
    moth() { // a lantern moth: a warm lamp with wings
      const wing = s => join(extrude([[6, 1], [-4, 1], [-11, 9], [-9, 19], [1, 22], [9, 14]], 1.5, '#e8c98d', { bevel: .5, rot: [PI / 2 * s, 0, 0] }), cyl(3, 3, 2.4, '#d8683f', { seg: 9, at: [-1, 0, 13 * s] }), cyl(1.5, 1.5, 3, INK, { seg: 8, at: [-1, 0, 13 * s] }));
      return { ink: 1.1, parts: {
        body: { geo: join(cyl(6.4, 6.4, 11, '#ffdf7a', { seg: 9, glow: 1, top: '#fff6c9' }), [0, 1, 2, 3].map(i => box(1.5, 12.4, 1.5, '#6b4a34', { bevel: 0, at: [cos(i * PI / 2 + .78) * 6.6, 0, sin(i * PI / 2 + .78) * 6.6] })), cyl(5, 8, 3.6, '#8a5a3a', { seg: 9, at: [0, 7.4, 0] }), cyl(7.6, 5.6, 3, '#8a5a3a', { seg: 9, at: [0, -6.8, 0] }), torus(3, 1, GOLD, { seg: 9, at: [0, 11, 0] }),
          ball(4.6, '#f5e2b8', { seg: 9, at: [7.6, 6.6, 0] }), eyes(10.6, 7.6, 2.5, 1.5), both(tube([[9, 10, 1.6], [11, 15, 3], [15, 17, 4]], .7, '#6b4a34', { steps: 5, seg: 4 }), ball(1.4, '#d8683f', { seg: 6, at: [15, 17, 4] }))), at: [0, 42, 0] },
        wL: { geo: wing(1), at: [0, 4, 6], parent: 'body' }, wR: { geo: wing(-1), at: [0, 4, -6], parent: 'body' } },
      pose(p, e, t) { const f = sin(t * 12); p.wL.rx = -f * .6 - .2; p.wR.rx = f * .6 + .2; p.body.y = sin(t * 2.6) * 4; p.body.rz = e.moving ? -.2 : 0; } };
    },
  };
  for (const k in make) K.def('pet:' + k, () => ({ cap: 2, ...make[k]() }));
  K.def('beam', () => ({ cap: 2, ink: 0, shadow: false, parts: { a: { geo: join(cyl(5, 9, 700, '#fff3c0', { seg: 10, open: true, glow: 1, at: [0, 350, 0] })) }, b: { geo: join([0, 1, 2, 3, 4, 5].map(i => box(2.4, 60 + i % 3 * 50, 2.4, '#ffcf4a', { glow: 1, bevel: 0, at: [cos(i * 1.05) * 19, 50 + i % 3 * 30, sin(i * 1.05) * 19] }))) } }, pose(p, e, t) { p.b.ry = t * 3; p.b.y = (t * 90) % 60; p.a.s = 1; } }));
})();
