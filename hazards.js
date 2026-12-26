// What each planet does to a fight: lava, ice, bog, dust devils, crystals. One global: Haz.
'use strict';
const Haz = (() => {
  const H = { KEYS: ['devil', 'pod', 'crystal', 'stub', 'vent', 'mark', 'icicle', ...['bog', 'lava', 'icesheet'].flatMap(k => [0, 1, 2, 3, 4, 5, 6, 7].map(v => k + ':' + v))].map(k => 'haz:' + k) };
  const DEVIL = 56, POD_BACK = 25, CRYSTAL_BACK = 20, BURST = 130, VENT_R = 80, VENT_WARN = 1.2, VENT_UP = .4, ICE_WARN = 1.1, ICE_R = 65;
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), power = a => 1 + .15 * a.stage;
  const live = e => e.hp > 0 && !(e.sp > 0), dashing = me => me.dashT > 0 || me.ramT > 0;
  const hitFoes = (a, o, r, dmg) => { if (a.host) for (const e of [...a.foes]) if (live(e) && gap(e, o) < r + e.r * .5) a.hitFoe(e, dmg * power(a) * (isBoss(e.t) ? .25 : 1)); };
  // ---------- shapes of lava, bog and ice ----------
  // Drawn by hand as circles [x, y, radius] inside 100, melted into one body with a rough edge. The picture and the harm use the same edge.
  const SHAPE = {
    lava: [[[-80, -34, 14], [-54, -42, 20], [-24, -26, 24], [0, 4, 27], [28, 28, 21], [56, 26, 19], [82, 6, 12]], [[0, 0, 29], [-30, -22, 19], [-58, -42, 16], [-80, -52, 11], [34, -26, 19], [64, -46, 15], [6, 34, 20], [14, 64, 16], [6, 86, 10]], [[-74, 24, 15], [-56, 52, 18], [-20, 64, 22], [18, 54, 25], [48, 26, 26], [56, -10, 21], [40, -42, 17], [14, -64, 13]], [[-46, -12, 40], [-6, 12, 14], [22, 24, 13], [56, 14, 32], [70, -20, 17], [-58, 38, 15]]],
    bog: [[[-46, 14, 38], [-6, 30, 32], [36, 18, 36], [64, -20, 25], [-68, -28, 20], [6, -34, 13]], [[4, -46, 38], [-26, 4, 30], [-58, 42, 28], [30, 36, 24], [66, 52, 20], [48, -60, 16]], [[-62, -4, 32], [-22, -20, 26], [16, 4, 22], [56, 20, 36], [48, -34, 17], [-34, 42, 20], [-14, 62, 13]], [[-46, -58, 24], [-66, -14, 29], [-42, 34, 34], [6, 56, 31], [48, 42, 25], [76, 10, 15]]],
    ice: [[[-50, -16, 36], [0, 0, 42], [48, 18, 36], [24, -50, 19], [-28, 48, 18], [82, 34, 13], [-82, -36, 12]], [[-34, -44, 38], [6, 0, 34], [36, 46, 38], [-52, 14, 17], [64, 4, 17], [2, -76, 15]], [[-80, 14, 17], [-46, -2, 30], [-6, -18, 26], [32, -4, 30], [66, 22, 26], [2, 32, 17], [52, -46, 13]], [[-58, 34, 32], [-18, 14, 32], [18, -20, 36], [52, -52, 26], [48, 24, 20], [76, 40, 12], [-66, -18, 14]]],
  };
  const JAG = { lava: 5, bog: 4, ice: 4 };
  // below 0 inside; about the distance to the edge, in units of the shape. v 4 to 7 are the mirrors of 0 to 3
  function depth(k, v, x, y) {
    if (v > 3) x = -x; let s = 0; for (const c of SHAPE[k][v % 4]) s += Math.exp((c[2] - Math.hypot(x - c[0], y - c[1])) / 7);
    return -7 * Math.log(s + 1e-30) + JAG[k] * (Math.sin(x * .21 + v) * Math.sin(y * .19 + 2) + .6 * Math.sin(x * .43 - y * .37 + v));
  }
  // distance from a point to the edge of a hazard, below 0 inside
  const edge = (o, x, y) => { if (o.v === undefined) return Math.hypot(x - o.x, y - o.y) - o.r; const q = o.r / 100, a = (x - o.x) / q, b = (y - o.y) / q, c = Math.cos(o.yaw), s = Math.sin(o.yaw); return depth(o.k, o.v, a * c - b * s, a * s + b * c) * q; };
  const inside = (o, x, y, pad = 0) => gap(o, { x, y }) < o.r * 1.1 + pad && edge(o, x, y) < pad - 4;
  const blobs = o => o.v === undefined ? [{ x: o.x, y: o.y, r: o.r }] : SHAPE[o.k][o.v % 4].map(([a, b, r]) => { const q = o.r / 100, c = Math.cos(o.yaw), s = Math.sin(o.yaw); if (o.v > 3) a = -a; return { x: o.x + (a * c + b * s) * q, y: o.y + (b * c - a * s) * q, r: r * q + 5 }; });
  H.edge = edge; H.blobs = blobs;
  const heard = (a, o, n) => { if (gap(a.me, o) < 620) a.play(n); };

  // ---------- layout ----------
  // n patches with a radius of hi, shrinking toward lo when there is no room
  function spots(list, rocks, r, n, lo, hi, make, room = 45) {
    for (let i = 0; i < n; i++) for (let t = 0; t < 500; t++) {
      const q = Math.round(hi - (hi - lo) * Math.min(1, t / 350)), m = WORLD.pad + q, o = Object.assign({ x: Math.round(m + r() * (WORLD.w - 2 * m)), y: Math.round(m + r() * (WORLD.h - 2 * m)), r: q }, make(i)), own = blobs(o);
      if (rocks.some(k => edge(o, k.x, k.y) < k.r + 8 * q / 100 + 4) || own.some(c => Math.hypot(c.x - WORLD.w / 2, c.y - WORLD.h / 2) < 262 + c.r || rocks.some(k => gap(k, c) < k.r + c.r + 14) || list.some(k => blobs(k).some(b => gap(b, c) < b.r + c.r + room)))) continue;
      list.push(o); break;
    }
  }
  H.build = (biome, seed, rocks = []) => {
    const r = rngOf(seed), list = [], first = Math.floor(r() * 8), body = (k, i) => ({ k, v: (first + i * 3) % 8, yaw: (r() - .5) * .9 }), many = (a, b) => a + Math.floor(r() * (b - a + 1)), put = (...a) => spots(list, rocks, r, ...a);
    if (biome === 'rustfall') { // each one circles the arena on its own oval
      const n = many(2, 3), a = r() * TAU;
      for (let i = 0; i < n; i++) list.push(devil({ k: 'devil', a: a + i / n * TAU + r() * .5, w: (.13 + r() * .05) * (r() < .5 ? -1 : 1), rx: 560 + r() * 320, ry: 370 + r() * 70, j: r() * TAU, r: DEVIL, hold: 0, fly: 0, safe: 0 }, 0));
    }
    if (biome === 'mosswreck') { put(many(5, 7), 95, 175, i => body('bog', i)); put(4, 24, 24, () => ({ k: 'pod', off: 0, j: r() * 9 })); }
    if (biome === 'glasshollow') put(many(7, 9), 26, 26, () => ({ k: 'crystal', off: 0, yaw: r() * TAU }), 90);
    if (biome === 'cinderyard') { put(many(4, 6), 90, 170, i => body('lava', i)); put(4, VENT_R, VENT_R, i => ({ k: 'vent', every: 5.5 + r() * 2, j: i * 1.7 + r(), was: -1 }), 20); }
    if (biome === 'palecap') { put(many(5, 7), 115, 215, i => body('ice', i)); list.push({ k: 'sky', x: 0, y: 0, r: 0, wait: 3, drops: [], rng: rngOf(seed + 1) }); }
    return list;
  };
  function devil(o, t) { const a = o.a + o.w * t; o.x = WORLD.w / 2 + Math.cos(a) * (o.rx + 70 * Math.sin(t * .5 + o.j)); o.y = WORLD.h / 2 + Math.sin(a) * (o.ry + 40 * Math.sin(t * .8 + o.j)); return o; }
  const ventAt = (o, t) => (t + o.j) % o.every; // seconds since it began to glow

  // ---------- rules ----------
  const STEP = {
    devil(o, dt, a) {
      const me = a.me, was = o.hold; devil(o, a.t); o.safe -= dt;
      if (me.down || dashing(me)) { if (o.hold > 0 || o.fly > 0) o.safe = 1; o.hold = o.fly = 0; }
      else if (o.hold <= 0 && o.safe <= 0 && gap(me, o) < DEVIL) { o.hold = .4; o.safe = 2; a.play('gust'); a.shake(4); a.burst(o.x, o.y, 8, 260, '#ffe6b8'); }
      if (o.hold > 0) { // round the middle, then out along the way it was going
        o.hold -= dt; const u = Math.atan2(me.y - o.y, me.x - o.x), d = gap(me, o), v = o.hold > 0 ? 430 : 720, out = o.hold > 0 ? (34 - d) * 6 : 200;
        me.vx = -Math.sin(u) * v + Math.cos(u) * out; me.vy = Math.cos(u) * v + Math.sin(u) * out; me.grip = 0; if (o.hold <= 0) o.fly = .38;
      } else if (o.fly > 0) { o.fly -= dt; me.grip = Math.min(me.grip, .1); }
      if (a.host) for (const e of a.foes) if (!isBoss(e.t) && live(e) && gap(e, o) < DEVIL + 6) { const u = Math.atan2(e.y - o.y, e.x - o.x); e.vx = -Math.sin(u) * 520 + Math.cos(u) * 330; e.vy = Math.cos(u) * 520 + Math.sin(u) * 330; }
    },
    bog(o, dt, a) {
      if (inside(o, a.me.x, a.me.y)) a.me.drag = .6;
      if (a.host) for (const e of a.foes) if (live(e) && inside(o, e.x, e.y)) e.mire = isBoss(e.t) ? .85 : .55; // read by Foe.update
    },
    pod(o, dt, a) {
      const me = a.me; if (o.off > 0) { o.off -= dt; return; }
      if (me.down || me.hp >= me.max || gap(me, o) > o.r + me.r) return;
      o.off = POD_BACK; a.heal(.12); a.play('pod'); a.burst(o.x, o.y, 12, 200, '#b8ff7a'); a.ring(o.x, o.y, 70, '#d9ff9a', .4);
    },
    crystal(o, dt, a) {
      if (o.off > 0) { o.off -= dt; return; }
      const push = e => { const d = gap(e, o), m = 20 + e.r; if (d < m && d > 0) { e.x = o.x + (e.x - o.x) / d * m; e.y = o.y + (e.y - o.y) / d * m; } }; // solid while it stands
      push(a.me); if (a.host) for (const e of a.foes) if (!isBoss(e.t) && live(e)) push(e);
    },
    lava(o, dt, a) {
      if (!dashing(a.me) && inside(o, a.me.x, a.me.y)) { if (a.hurt(.09)) { a.play('sizzle'); a.burst(a.me.x, a.me.y, 8, 170, '#ffb52e'); } }
      const n = Math.floor(a.t * 2); if (n !== o.n) { o.n = n; if (a.host) for (const e of [...a.foes]) if (live(e) && inside(o, e.x, e.y, e.r * .5)) a.hitFoe(e, 6 * power(a) * (isBoss(e.t) ? .25 : 1)); }
    },
    vent(o, dt, a) {
      const u = ventAt(o, a.t), n = Math.floor((a.t + o.j) / o.every);
      if (u < VENT_WARN || u > VENT_WARN + VENT_UP) return;
      if (n !== o.was) { o.was = n; hitFoes(a, o, VENT_R, 34); a.burst(o.x, o.y, 14, 320, '#ffb52e'); a.ring(o.x, o.y, VENT_R, '#ffd84a', .35); heard(a, o, 'boom'); if (gap(a.me, o) < 400) a.shake(5); }
      if (gap(a.me, o) < VENT_R) a.hurt(.14);
    },
    ice(o, dt, a) { if (inside(o, a.me.x, a.me.y)) a.me.grip = Math.min(a.me.grip, .12); },
    sky(o, dt, a) {
      const me = a.me, drop = (x, y) => o.drops.push({ x: clamp(x, WORLD.pad, WORLD.w - WORLD.pad), y: clamp(y, WORLD.pad, WORLD.h - WORLD.pad), t0: a.t });
      if (a.fight && (o.wait -= dt) <= 0) { // one where you are heading, one off to the side
        o.wait = 5 + o.rng() * 2; const u = o.rng() * TAU, v = u + 2 + o.rng() * 2;
        drop(me.x + me.vx * .5 + Math.cos(u) * 45, me.y + me.vy * .5 + Math.sin(u) * 45); drop(me.x + Math.cos(v) * 230, me.y + Math.sin(v) * 190);
      }
      o.drops = o.drops.filter(d => {
        if (a.t - d.t0 < ICE_WARN) return true;
        if (gap(me, d) < ICE_R) a.hurt(.12);
        hitFoes(a, d, ICE_R, 34); a.burst(d.x, d.y, 16, 300, '#8fdcf5'); a.ring(d.x, d.y, ICE_R * 1.3, '#ffffff', .3); heard(a, d, 'ice'); a.shake(4); return false;
      });
    },
  };
  H.step = (list, dt, a) => { for (const o of list) STEP[o.k](o, dt, a); };
  H.shotHit = (list, s, a) => {
    for (const o of list) {
      if (o.k !== 'crystal' || o.off > 0) continue;
      const vx = s.vx / 60, vy = s.vy / 60, u = clamp(((o.x - s.x) * vx + (o.y - s.y) * vy) / (vx * vx + vy * vy || 1), 0, 1); // the whole way to the next frame, for fast shots
      if (Math.hypot(s.x + vx * u - o.x, s.y + vy * u - o.y) > o.r + s.r) continue;
      o.off = CRYSTAL_BACK; hitFoes(a, o, BURST, 60); if (gap(a.me, o) < 90) a.hurt(.08);
      a.burst(o.x, o.y, 20, 380, '#ff7ac8'); a.ring(o.x, o.y, BURST, '#ff4fb0', .35); a.shake(5); a.play('crystal'); return true;
    }
    return false;
  };

  // ---------- pictures ----------
  H.draw = (list, t, near) => {
    for (const o of list) {
      if (o.k === 'sky') { for (const d of o.drops) if (near(d, 80)) { const u = clamp((t - d.t0) / ICE_WARN, 0, 1); Kit.put('haz:mark', { x: d.x, z: d.y, t, e: { u } }); if (u > .6) Kit.put('haz:icicle', { x: d.x, y: (1 - u) / .4 * 620, z: d.y, yaw: d.t0 }); } continue; }
      if (!near(o, o.r)) continue;
      const q = o.r / 100, at = { x: o.x, z: o.y, yaw: o.yaw || 0, t: t + (o.j || o.yaw || 0), e: o };
      if (o.k === 'devil') Kit.put('haz:devil', at);
      else if (o.k === 'pod') Kit.put('haz:pod', { ...at, e: { grow: 1 - clamp(o.off / POD_BACK, 0, 1), ripe: !(o.off > 0) } });
      else if (o.k === 'crystal') { Kit.put('haz:stub', at); if (!(o.off > 0)) Kit.put('haz:crystal', { ...at, s: 1 }); }
      else if (o.k === 'vent') { const u = ventAt(o, t); Kit.put('haz:vent', { ...at, yaw: o.j, e: { warn: clamp(u / VENT_WARN, 0, 1) * (u < VENT_WARN + VENT_UP ? 1 : 0), up: u > VENT_WARN && u < VENT_WARN + VENT_UP ? Math.sin((u - VENT_WARN) / VENT_UP * Math.PI) : 0 } }); }
      else Kit.put((o.k === 'ice' ? 'haz:icesheet:' : 'haz:' + o.k + ':') + o.v, { ...at, sx: q, sz: q });
    }
  };
  if (typeof Kit === 'undefined' || !window.THREE) return H;
  const K = Kit, PI = Math.PI, { sin, cos } = Math, range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // the edge of a shape at a level: loops of [x, y], found on a grid. Above 0 lies outside the harm, below 0 inside
  function loops(k, v, level) {
    const S = 7, N = 38, at = i => (i - N / 2) * S, f = range(N + 1, j => range(N + 1, i => depth(k, v, at(i), at(j)) - level)), next = new Map(), pos = new Map();
    const cross = (i, j, a, b) => { const p = f[j][i], q = f[b][a], u = p / (p - q), key = i < a || j < b ? `${i},${j},${a},${b}` : `${a},${b},${i},${j}`; pos.set(key, [at(i) + (at(a) - at(i)) * u, at(j) + (at(b) - at(j)) * u]); return key; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const t of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) { let into, out; for (let n = 0; n < 3; n++) { const [a, b] = t[n], [c, d] = t[(n + 1) % 3], p = f[b][a] < 0, q = f[d][c] < 0; if (p && !q) out = cross(a, b, c, d); if (!p && q) into = cross(a, b, c, d); } if (out) next.set(out, into); }
    const all = []; while (next.size) { let key = next.keys().next().value; const l = []; while (next.has(key)) { l.push(pos.get(key)); const n = next.get(key); next.delete(key); key = n; } let area = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (Math.abs(area) > 160) all.push(l.filter((p, i) => i % 3 === 0)); }
    return all;
  }
  const flat = (pts, y, h, c, o = {}) => K.extrude(pts, h, c, { bevel: 0, ...o, rot: [PI / 2, 0, 0], at: [o.x || 0, y - h / 2, o.z || 0] }); // y = its top
  const pool = (k, v, level, y, c, o = {}) => loops(k, v, level).map(l => flat(l, y, 1.2, c, o)), rim = (k, v, level, gapN, f) => loops(k, v, level).flatMap(l => l.filter((p, i) => i % gapN === 0).map((p, i) => f(p[0], p[1], i))), hearts = (k, v) => SHAPE[k][v % 4].map(([x, y, r]) => [v > 3 ? -x : x, y, r]);
  const plate = { cap: 12, ink: 2, shadow: false, receive: true };
  K.def('haz:devil', () => {
    // sloped ribbons, wider toward the top, so it reads as one funnel
    const C = ['#9c5530', '#fff0d2', '#f0b978'], band = (y, i) => { const r = 9 + y * .4, pts = [[r, -8], [r + 4, -8], [r + 10, 8], [r + 6, 8], [r, -8]]; return K.paint(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 13, i * 2.1, 4.6), C[i % 3], { at: [0, y, 0], rot: [.13, 0, .1], flat: true, glow: .25 }); }, wall = l => l.map(q => band(...q));
    const bits = (r, y, n) => range(n, i => K.rock(5, i % 2 ? '#7a3d28' : '#c98f45', { at: [cos(i * 2.4) * r, y + i * 7, sin(i * 2.4) * r] })), dust = range(6, i => K.ball(13 - i % 2 * 4, '#ffedcc', { seg: 7, at: [cos(i * 1.047) * 38, 5, sin(i * 1.047) * 38], scale: [1.3, .6, 1] }));
    return { cap: 4, ink: 1.5, parts: { low: { geo: K.join([wall([[8, 0], [19, 1], [30, 2]]), dust]) }, mid: { geo: K.join([wall([[42, 3], [54, 4], [66, 5]]), bits(48, 40, 4)]) }, top: { geo: K.join([wall([[79, 6], [92, 7], [106, 8]]), bits(64, 84, 3)]) } },
      pose(p, e, t) { for (const [n, v, k] of [['low', 11, 3], ['mid', 9, 7], ['top', 7, 12]]) { p[n].ry = -t * v; p[n].x = sin(t * 2.3 - k * .2) * k; p[n].z = cos(t * 1.9 - k * .2) * k; } } };
  });
  K.def('haz:bog', v => {
    v = +v; const q = rngOf(5 + v), hs = hearts('bog', v), bub = o => K.join(hs.map(([x, z, r]) => K.ball(4.5 + q() * 4, '#9c7fc0', { top: '#dcc6f2', seg: 5, at: [x + cos(o + x) * r * .45, 0, z + sin(o + x) * r * .45] })));
    return { ...plate, parts: { a: { geo: K.join([pool('bog', v, 8, 1.2, '#4b3b2c'), pool('bog', v, 1, 1.9, '#33264a', { z: 3 }), pool('bog', v, -6, 2.5, '#5a4579', { z: 3 }), pool('bog', v, -19, 3.1, '#74599a', { z: 2 }),
      rim('bog', v, 9, 6, (x, z, i) => i % 3 === 0 ? range(4, n => K.cone(2.4, 20 + q() * 12, n % 2 ? '#5d8a3a' : '#86ad48', { seg: 4, at: [x + n * 4 - 6, 10, z + q() * 6], rot: [0, 0, (n - 1.5) * -.16] })) : i % 3 === 1 ? K.rock(5 + q() * 5, '#6a6f5c', { top: '#9aa17f', at: [x, 1.5, z], scale: [1.3, .7, 1], rot: [0, i, 0] }) : null),
      hs.filter((h, i) => i % 2 === 0).map(([x, z, r]) => [K.cyl(10, 10, 1.4, '#8fc250', { seg: 8, at: [x + r * .3, 3.5, z - r * .2] }), K.cyl(6, 6, 1.4, '#a9d565', { seg: 7, at: [x + r * .3 + 13, 3.5, z - r * .2 + 7] })])]) }, b: { geo: bub(0) }, c: { geo: bub(2.4) } },
      pose(p, e, t) { for (const [n, o] of [['b', 0], ['c', .5]]) { const u = (t * .45 + o) % 1; p[n].y = -8 + u * 13; if (u > .93) p[n].s = 0; } } };
  });
  K.def('haz:pod', () => ({ cap: 6, ink: 1.6, parts: {
    base: { geo: K.join([range(7, i => { const a = i / 7 * TAU; return K.cone(8, 30, i % 2 ? '#2f7d46' : '#3f9a55', { seg: 4, at: [cos(a) * 15, 6, sin(a) * 15], rot: [sin(a) * 1.15, 0, -cos(a) * 1.15] }); }), K.cyl(5, 9, 16, '#2f7d46', { at: [0, 8, 0], seg: 7 })]) },
    bulb: { geo: K.join([K.ball(17, '#7be04a', { top: '#c4ff5e', glow: .8, seg: 10, at: [0, 15, 0], scale: [1, 1.15, 1] }), range(4, i => K.ball(3.6, '#ffffff', { glow: 1, seg: 6, at: [cos(i * PI / 2 + .6) * 14, 21, sin(i * PI / 2 + .6) * 14] })), K.cone(6, 12, '#3f9a55', { at: [0, 38, 0], seg: 6 })]), at: [0, 12, 0], parent: 'base' } },
    pose(p, e, t) { p.bulb.s = e.ripe ? 1 + sin(t * 4) * .09 : .15 + e.grow * .4; p.bulb.y = e.ripe ? sin(t * 2) * 2 : -3; } }));
  const shard = (h, w, c, top, x, z, a, b) => [K.cyl(w * .72, w, h * .72, c, { seg: 6, flat: true, top, at: [x, h * .36, z], rot: [b, 0, a], glow: .6 }), K.cone(w * .72, h * .3, top, { seg: 6, flat: true, at: [x - sin(a) * h * .51, h * .36 + cos(a) * cos(b) * h * .51, z + sin(b) * h * .51], rot: [b, 0, a], glow: .5 })];
  K.def('haz:crystal', () => ({ cap: 10, ink: 2, parts: { a: { geo: K.join([shard(74, 13, '#e8189a', '#ffa8e0', 0, 0, 0, 0), shard(48, 10, '#b8107a', '#ff8ad2', 13, 5, -.42, .1), shard(44, 9, '#f03aa8', '#ffc4ea', -12, 6, .45, .2), shard(36, 8, '#b8107a', '#ff8ad2', 2, -13, 0, -.5), shard(30, 8, '#f03aa8', '#ffc4ea', 3, 14, -.1, .55)]) } }, pose(p, e, t) { p.a.s = 1 + sin(t * 3) * .035; } }));
  K.def('haz:stub', () => ({ ...plate, ink: 1.4, parts: { a: { geo: K.join([flat(range(14, i => { const r = i % 2 ? 22 : 38; return [cos(i / 14 * TAU) * r, sin(i / 14 * TAU) * r]; }), 1.8, 1.5, '#8f2f68'), range(5, i => K.cone(6, 9, '#e58abf', { seg: 5, flat: true, at: [cos(i * 1.26) * 13, 5, sin(i * 1.26) * 13] }))]) } } }));
  K.def('haz:lava', v => {
    v = +v; const q = rngOf(9 + v), hs = hearts('lava', v), pops = o => K.join(hs.map(([x, z, r]) => K.ball(4 + q() * 4, '#ffd84a', { top: '#fffbe0', glow: 1, seg: 5, at: [x + cos(o + z) * r * .4, 0, z + sin(o + z) * r * .4] })));
    return { ...plate, parts: { a: { geo: K.join([pool('lava', v, 9, 1.4, '#24101a'), pool('lava', v, 1, 2.2, '#e8541c', { glow: 1, z: 2 }), pool('lava', v, -5, 2.9, '#ff8a14', { glow: 1, z: 2 }), pool('lava', v, -12, 3.6, '#ffb52e', { glow: 1, z: 1 }), pool('lava', v, -19, 4.2, '#ffe36a', { glow: 1 }),
      rim('lava', v, 9, 3, (x, z, i) => q() < .5 ? K.rock(5 + q() * 8, i % 3 ? '#3d2329' : '#56343a', { flat: true, top: '#6e4a4c', at: [x, 2, z], scale: [1.35, .75, 1], rot: [q(), i * 1.3, 0] }) : null),
      hs.map(([x, z, r], i) => i % 2 ? flat(range(6, n => { const a = n / 6 * TAU + i, w = r * (.24 + q() * .2); return [x + r * .35 + cos(a) * w * 1.4, z - r * .1 + sin(a) * w]; }), 5.2, 1.6, '#3d2329') : null)]) }, b: { geo: pops(0) }, c: { geo: pops(2.6) } },
      pose(p, e, t) { for (const [n, o] of [['b', 0], ['c', .5]]) { const u = (t * .7 + o) % 1; p[n].y = -7 + u * 14; if (u > .92) p[n].s = 0; } } };
  });
  K.def('haz:vent', () => {
    const rim = (r, w, y, c, n = 22) => K.lathe([[r - w, y - .8], [r, y - .8], [r, y], [r - w, y]], c, { seg: n, glow: 1 });
    return { cap: 5, ink: 1.6, shadow: false, parts: {
      base: { geo: K.join([K.lathe([[34, 0], [27, 8], [17, 14], [13, 13], [12, 4], [0, 4]], '#4a2c33', { seg: 9, flat: true, top: '#8a5a55' }), K.cyl(12, 12, 1, '#ff8a14', { at: [0, 5, 0], glow: 1, seg: 9 }), range(6, i => { const a = i * 1.05 + (i % 2) * .3, L = 58 - i % 3 * 14, w = 7 - i % 2 * 2, n = (d, b) => [cos(a + b) * d, sin(a + b) * d], line = (k, c, y) => flat([n(22, -.2 * k), n(L * .62, .16 - .11 * k), n(L, -.03), n(L * .62, .16 + .11 * k), n(22, .2 * k)], y, 1, c, { glow: c === '#2a1218' ? 0 : 1 }); return [line(1.5, '#2a1218', 1.2), line(.6, '#e8541c', 1.9)]; })]) },
      ring: { geo: K.join([rim(VENT_R, 7, 2.4, '#ffd84a'), rim(40, 5, 2.4, '#ff8a14', 16), K.cyl(17, 13, 5, '#ffe36a', { glow: 1, seg: 9, at: [0, 14, 0] }), range(6, i => K.box(34, 2, 6, '#ffb52e', { bevel: 0, glow: 1, at: [cos(i * PI / 3) * 48, 1.8, sin(i * PI / 3) * 48], rot: [0, -i * PI / 3, 0] }))]) },
      jet: { geo: K.join([K.cone(30, 60, '#ff8a14', { at: [0, 42, 0], rot: [PI, 0, 0], seg: 8, glow: 1 }), K.cone(17, 80, '#ffe36a', { at: [0, 54, 0], rot: [PI, 0, 0], seg: 7, glow: 1 }), range(8, i => K.rock(i % 2 ? 10 : 14, i % 2 ? '#ffe36a' : '#ff8a14', { glow: 1, at: [cos(i * PI / 4) * (i % 2 ? 58 : 36), i % 2 ? 24 : 66, sin(i * PI / 4) * (i % 2 ? 58 : 36)] })), K.rock(20, '#fff6c0', { glow: 1, at: [0, 92, 0] })]) } },
      pose(p, e, t) { p.ring.s = e.warn ? .3 + .7 * e.warn : 0; p.jet.s = e.up || 0; p.jet.ry = t * 9; } };
  });
  K.def('haz:icesheet', v => {
    v = +v; const q = rngOf(31 + v), hs = hearts('ice', v);
    return { ...plate, parts: { a: { geo: K.join([pool('ice', v, 8, 1.2, '#f4faff'), pool('ice', v, 0, 1.9, '#3f8fbd', { z: 3 }), pool('ice', v, -5, 2.5, '#86d0ef', { z: 4, glow: .5 }), pool('ice', v, -17, 3.1, '#aee4f8', { z: 3, glow: .5 }),
      hs.slice(0, 4).map(([x, z, r], i) => { const L = (a, d, w, c, y = 3.8) => K.box(d, .8, w, c, { bevel: 0, glow: 1, at: [x + cos(a) * d * .5, y, z - sin(a) * d * .5], rot: [0, a, 0] }); return i % 2 ? [L(.7, r * .9, 5, '#ffffff'), K.moved(L(.7, r * .5, 3, '#ffffff'), { at: [9, 0, 9] })] : [L(.3 + i, r * .95, 2.4, '#3d86b0'), L(2.2 + i, r * .75, 2.4, '#3d86b0'), L(4.1 + i, r * .85, 2.4, '#3d86b0')]; }),
rim('ice', v, 11, 12, (x, z, i) => K.rock(8 + q() * 9, '#ffffff', { flat: true, at: [x, 0, z], scale: [1.7, .5, 1], rot: [0, i * 1.9, 0] }))]) } } };
  });
  K.def('haz:mark', () => ({ cap: 10, ink: 0, shadow: false, parts: { ring: { geo: K.lathe([[ICE_R - 7, 3.6], [ICE_R, 3.6], [ICE_R, 4.4], [ICE_R - 7, 4.4]], '#173a78', { seg: 30, glow: 1 }) }, fill: { geo: K.cyl(ICE_R - 8, ICE_R - 8, .8, '#3a6cb8', { at: [0, 4, 0], seg: 26, glow: 1 }) } }, pose(p, e, t) { p.fill.s = .1 + .9 * e.u; p.ring.s = 1; } }));
  K.def('haz:icicle', () => ({ cap: 10, ink: 2.2, parts: { a: { geo: K.join([K.cone(24, 104, '#5cc3ee', { top: '#1f7fc0', at: [0, 52, 0], rot: [PI, 0, 0], seg: 7, flat: true, glow: .2 }), range(4, i => K.cone(10, 46, '#c8f3ff', { at: [cos(i * PI / 2) * 17, 86, sin(i * PI / 2) * 17], rot: [PI, 0, 0], seg: 5, flat: true })), K.rock(26, '#ffffff', { at: [0, 108, 0], scale: [1.2, .55, 1.2], detail: 1 })]) } } }));
  return H;
})();
