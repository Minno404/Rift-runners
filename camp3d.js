'use strict';
// The hunter's base: a small floating island with the SPOTS as landmarks, in one look per entry of BASES. One global: Camp3.
// Camp3.build(base) -> { group, sky, fog, update(t, dt), dispose() }
if (window.THREE) window.Camp3 = (() => {
  const T = THREE, K = Kit, { PI, sin, cos, min, max, abs, pow, sign, hypot } = Math, W = CAMP.w, H = CAMP.h, P = CAMP.pad;
  // ---------- one look per base. dust is the starting camp; the others change what they name ----------
  const LOOK = {
    camp: { B: { ground: '#dfa468', dark: '#b97646', light: '#f3c98e', edge: '#7a3a38', rock: '#96573f' }, SKY: '#f0a184', SKY2: '#c8687c', GOLD: '#ffcf8a', HAZE: '#f7bd98',
      WOOD: '#8a5236', WOOD2: '#b0713f', DARK: '#5a3030', CREAM: '#f7e6c4', TEAL: '#2f9c95', TEAL2: '#1f6f70', CORAL: '#f0674a', STONE: '#a9826e', STONE2: '#8a6258',
      SLABS: ['#cda184', '#d8b092', '#c39479'], RIM: '#f6d9b4', GRASS: ['#a88a45', '#d0a850'], LEAF: ['#d9694a', '#e88a4c', '#ffc873'], dark: '#a8703c', light: {} },
    grove: { B: { ground: '#86b765', dark: '#5c8f4c', light: '#b9d98a', edge: '#4b4a3c', rock: '#6f7a5a' }, SKY: '#a9dcc6', SKY2: '#5fae9f', GOLD: '#f4f0b4', HAZE: '#cdebc4', TEAL: '#d9694a', TEAL2: '#96402f', STONE: '#9aa58c', STONE2: '#74836e',
      SLABS: ['#c3cbb0', '#d3d9bd', '#b0bb9f'], RIM: '#eef3d6', GRASS: ['#4f8a45', '#77b352'], LEAF: ['#4a9a5c', '#66b35f', '#c7e07a'], dark: '#4f7d44', light: { sun: '#fff3c8', sky: '#eafff0', ground: '#5f8a70' } },
    lodge: { B: { ground: '#e6eff2', dark: '#b3cbd9', light: '#ffffff', edge: '#5b6f8c', rock: '#8296ab' }, SKY: '#a9c8e4', SKY2: '#7a92c4', GOLD: '#ffe3c4', HAZE: '#dbe8f4', TEAL: '#c8453a', TEAL2: '#8a2a2c', STONE: '#a5b3c2', STONE2: '#7f8fa4',
      SLABS: ['#a9b4c0', '#bcc6d0', '#98a4b4'], RIM: '#f4fafc', GRASS: ['#8fae9f', '#c3d6d2'], LEAF: ['#e4eef2', '#f6fbfc', '#ffffff'], dark: '#9db7c9', light: { sun: '#ffe9cf', sky: '#eaf4ff', ground: '#8296ba', power: 2.2 } },
    market: { B: { ground: '#6d5a92', dark: '#4b3c74', light: '#9079b4', edge: '#2a1f4c', rock: '#54457c' }, SKY: '#4a3575', SKY2: '#a83f86', GOLD: '#ff8fb8', HAZE: '#6a4a98', WOOD: '#5a4470', WOOD2: '#7d5f96', DARK: '#2e2148', TEAL: '#2fc4c9', TEAL2: '#1b7f96', CORAL: '#ff4f8b', STONE: '#7f74a6', STONE2: '#5f5488',
      SLABS: ['#8f86ba', '#a096c8', '#7d74a8'], RIM: '#7df0f0', GRASS: ['#4f8f9f', '#58c4b8'], LEAF: ['#e04f9a', '#ff78b4', '#ffc0e0'], dark: '#3c2f60', light: { sun: '#ffc9e4', sky: '#c4b8ff', ground: '#3f3070', power: 1.9, fill: 1.6 } },
    keep: { B: { ground: '#f0d9a6', dark: '#cfa568', light: '#fff0c9', edge: '#8a5a4a', rock: '#b98a62' }, SKY: '#f7c6a4', SKY2: '#e28a92', GOLD: '#fff0b8', HAZE: '#ffe0b4', TEAL: '#3a62b0', TEAL2: '#25407c', CORAL: '#c93a4c', STONE: '#e6d3b4', STONE2: '#c4a886',
      SLABS: ['#f6ead0', '#fff6e0', '#e8d4ae'], RIM: '#ffd34d', GRASS: ['#7fa552', '#a5c465'], LEAF: ['#6fa04c', '#8dbb56', '#d6e68a'], dark: '#b98f55', light: { sun: '#fff0c4', sky: '#fff6e6', ground: '#a07a70', power: 2.8 } },
  };
  let B, SKY, SKY2, GOLD, HAZE, WOOD, WOOD2, DARK, CREAM, TEAL, TEAL2, CORAL, STONE, STONE2, SLABS, RIM, GRASS, LEAF, look;
  const wear = id => { look = { ...LOOK.camp, ...LOOK[id] }; ({ B, SKY, SKY2, GOLD, HAZE, WOOD, WOOD2, DARK, CREAM, TEAL, TEAL2, CORAL, STONE, STONE2, SLABS, RIM, GRASS, LEAF } = look); };
  const PX = -110, PZ = -110, PW = W + 220, PH = H + 220; // area that the floor picture covers
  const hex = c => parseInt(c.slice(1), 16);
  const mix = (a, b, t) => { a = hex(a); b = hex(b); let o = 0; for (const s of [16, 8, 0]) o |= Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s; return '#' + o.toString(16).padStart(6, '0'); };
  const outside = (x, z, m = 0) => x < P - m || x > W - P + m || z < P - m || z > H - P + m;

  // ---------- faceted land (same method as scene3d.js) ----------
  function soup() {
    const A = [], N = [], C = [], G = [], memo = {};
    const tri = (a, b, c, color, glow = 0) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = hypot(x, y, z); if (l < 1e-6) return; x /= l; y /= l; z /= l;
      const q = memo[color] ||= new T.Color(color);
      for (const p of [a, b, c]) { A.push(p[0], p[1], p[2]); N.push(x, y, z); C.push(q.r, q.g, q.b); G.push(glow); }
    };
    return { tri, quad(a, b, c, d, color, glow) { tri(a, b, c, color, glow); tri(a, c, d, color, glow); },
      stack(rings, cols, cap) {
        rings.slice(1).forEach((R, k) => { const A = rings[k], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = [].concat(cols[k]), q = c[i % c.length]; tri(A[i], A[j], R[i], q); tri(A[j], R[j], R[i], q); } });
        if (cap) { const A = rings[0], n = A.length, m = A.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]); for (let i = 0; i < n; i++) tri(m, A[(i + 1) % n], A[i], cap); }
      },
      geo() { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', A, 3], ['normal', N, 3], ['color', C, 3], ['glow', G, 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); return g; } };
  }
  function land(s, ring, y0, d, r, o = {}) {
    const n = ring.length, k = o.k || 1, nor = ring.map((_, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], x = b[1] - a[1], z = a[0] - b[0], l = hypot(x, z) || 1; return [x / l, z / l]; });
    const wob = ring.map(() => (r() - .5) * 16 * k), end = ring.map(() => .75 + r() * .5);
    const soil = mix(B.dark, B.edge, .35), a = mix(B.edge, B.dark, .42), b = mix(B.edge, B.dark, .16), c = mix(B.edge, '#1c0b18', .22), light = mix(B.edge, B.light, .45);
    const L = [[0, 0, B.light], [.03, 6, B.dark], [.1, 7, soil], [.15, -5, a], [.33, 1, light], [.36, -9, b], [.58, -5, a], [.61, -17, c], [.82, -22, b], [1, -52, 0]].filter((_, j) => !o.lite || [0, 2, 4, 5, 9].includes(j));
    const rings = L.map(([f, p], j) => ring.map((q, i) => { const h = (p + (f > .1 ? wob[i] * (j % 2 ? 1 : .55) : 0)) * k - (o.taper || 0) * f; return [q[0] + nor[i][0] * h, y0 - d * f * (f === 1 ? end[i] : f > .1 ? 1 + wob[i] * .006 : 1), q[1] + nor[i][1] * h]; }));
    const hz = f => clamp((o.haze || 0) + f * f * (o.fade ?? .6), 0, .92);
    s.stack(rings, L.slice(0, -1).map((q, j) => { const m = mix(q[2], SKY, hz(L[j + 1][0])); return q[0] < .1 ? m : [m, mix(m, B.edge, .16), m, mix(m, B.light, .07)]; }), o.cap && mix(o.cap, SKY, o.haze || 0));
    return nor;
  }

  // ---------- pictures ----------
  const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')]; };
  const texture = cv => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  function paintFloor(r) {
    const [cv, c] = canvas(1708, 1232); c.scale(cv.width / PW, cv.height / PH); c.translate(-PX, -PZ); c.lineCap = c.lineJoin = 'round';
    c.fillStyle = B.ground; c.fillRect(PX, PZ, PW, PH);
    const blob = (x, y, R, k = .7) => { c.beginPath(); const o = r() * 6; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = R * (.75 + .25 * sin(i * 2.3 + o)); c.lineTo(x + cos(a) * q, y + sin(a) * q * k); } c.closePath(); c.fill(); };
    for (let i = 0; i < 22; i++) { c.globalAlpha = .16; c.fillStyle = i % 2 ? B.dark : B.light; blob(PX + r() * PW, PZ + r() * PH, 60 + r() * 120); }
    // wind ripples
    c.strokeStyle = B.dark; c.lineWidth = 2; for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, w = 22 + r() * 34; c.globalAlpha = .28; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(x + j * 9 - w, y + j * 8); c.quadraticCurveTo(x + j * 9 - w / 2, y + j * 8 - 6, x + j * 9, y + j * 8); c.quadraticCurveTo(x + j * 9 + w / 2, y + j * 8 + 6, x + j * 9 + w, y + j * 8); c.stroke(); } }
    // worn paths: every landmark to the middle, and around the outside from one to the next
    const S = SPOTS, mid = [500, 335], ways = [[[500, 130], [512, 240], mid], [[S.board.x + 6, S.board.y + 34], [300, 300], mid], [[S.beacon.x - 6, S.beacon.y + 34], [700, 300], mid], [[S.fire.x + 40, S.fire.y - 18], [340, 380], mid], [[S.tent.x - 58, S.tent.y + 12], [660, 420], mid], [[S.shop.x - 52, S.shop.y + 14], [690, 350], mid], [[S.board.x - 4, S.board.y + 40], [100, 320], [S.fire.x - 10, S.fire.y - 40]], [[S.beacon.x + 4, S.beacon.y + 40], [925, 330], [S.tent.x - 20, S.tent.y - 50]]];
    const at = ([a, b, d], u) => [0, 1].map(i => a[i] * (1 - u) ** 2 + 2 * b[i] * u * (1 - u) + d[i] * u * u);
    for (const [col, w, al] of [[B.dark, 27, .5], [mix(B.ground, B.light, .62), 23, 1], [mix(B.light, '#fff0d0', .3), 12, .5]]) {
      const pth = new Path2D(), add = (x, y, R) => { const o = r() * 6; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = R * (.84 + .16 * sin(i * 2.3 + o)); pth[i ? 'lineTo' : 'moveTo'](x + cos(a) * q, y + sin(a) * q * .8); } pth.closePath(); };
      ways.forEach((q, i) => { for (let u = 0; u <= 1; u += .035) { const [x, y] = at(q, u); add(x + (r() - .5) * 5, y + (r() - .5) * 5, w * (i > 4 ? .62 : 1)); } }); add(...mid, w + 42); for (const k in S) add(S[k].x, S[k].y + 6, w + S[k].r * .62);
      c.globalAlpha = al; c.fillStyle = col; c.fill(pth, 'nonzero');
    }
    // flat paving in the middle and up to the gate
    const slab = (x, y, R) => { const n = 6, o = r() * 6, p = new Path2D(); for (let i = 0; i < n; i++) { const a = o + i / n * TAU, q = R * (.85 + r() * .2); p.lineTo(x + cos(a) * q, y + sin(a) * q * .82); } p.closePath(); c.save(); c.translate(1, 3.4); c.globalAlpha = .85; c.fillStyle = mix(B.dark, B.edge, .35); c.fill(p); c.restore(); c.globalAlpha = 1; c.fillStyle = pickOf(SLABS, r); c.fill(p); c.globalAlpha = .55; c.strokeStyle = RIM; c.lineWidth = 2; c.stroke(p); };
    for (let i = 0; i < 7; i++) slab(mid[0] + cos(i / 7 * TAU) * 27, mid[1] + sin(i / 7 * TAU) * 23, 12); slab(...mid, 13);
    for (let i = 0; i < 15; i++) slab(mid[0] + cos(i / 15 * TAU) * 57, mid[1] + sin(i / 15 * TAU) * 49, 10);
    for (let i = 0; i < 6; i++) { const y = 262 - i * 21; slab(507 - 12 + (i % 2) * 3, y, 11); slab(507 + 13, y - 5 + (i % 2) * 6, 10); }
    // boot prints and pebbles, painted so the floor stays flat
    c.fillStyle = B.dark; for (const q of ways.slice(1)) for (let u = .14, k = 0; u < .8; u += .06, k++) { const [x, y] = at(q, u), [x2, y2] = at(q, u + .02), a = Math.atan2(y2 - y, x2 - x), s = k % 2 ? 6 : -6; c.globalAlpha = .42; c.beginPath(); c.ellipse(x - sin(a) * s, y + cos(a) * s, 6, 3, a, 0, TAU); c.fill(); }
    for (let i = 0; i < 150; i++) { const x = PX + r() * PW, y = PZ + r() * PH, s = 1.8 + r() * 3.6; c.globalAlpha = .6; c.fillStyle = mix(B.dark, B.edge, .3); c.beginPath(); c.ellipse(x + 1.4, y + 2, s, s * .7, 0, 0, TAU); c.fill(); c.globalAlpha = 1; c.fillStyle = r() < .5 ? mix(B.light, '#ffffff', .15) : mix(B.dark, B.light, .3); c.beginPath(); c.ellipse(x, y, s, s * .7, 0, 0, TAU); c.fill(); }
    // flat grass marks
    c.lineWidth = 3; for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H; if (hypot(x - 500, y - 335) < 130) continue; c.globalAlpha = .75; c.strokeStyle = GRASS[i % 2]; for (let j = -2; j < 3; j++) { c.beginPath(); c.moveTo(x + j * 2, y); c.lineTo(x + j * 5, y - 10 + abs(j) * 2.5); c.stroke(); } }
    // soot under the fire
    c.fillStyle = '#5c3434'; for (const [k, a] of [[36, .2], [27, .4]]) { c.globalAlpha = a; blob(S.fire.x, S.fire.y, k, .9); }
    return texture(cv);
  }
  function paintGlow() { const [cv, c] = canvas(64, 64), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return texture(cv); }
  function paintHaze(r) {
    const [cv, c] = canvas(512, 512); c.fillStyle = SKY; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) { const x = r() * 512, y = r() * 512, R = 40 + r() * 80, k = i % 3 === 0 ? GOLD : i % 3 === 1 ? SKY2 : HAZE; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (x + dx < -R * 2 || x + dx > 512 + R * 2 || y + dy < -R || y + dy > 512 + R) continue; c.save(); c.translate(x + dx, y + dy); c.scale(2, .7); const g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, k + '88'); g.addColorStop(1, k + '00'); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2); c.restore(); } }
    const t = texture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); return t;
  }

  // ---------- landmarks: each returns static geometry centred on its spot ----------
  const lamp = (x, y, z, s = 1) => [K.cyl(5 * s, 6 * s, 11 * s, '#ffd98a', { seg: 6, glow: 1, at: [x, y, z] }), K.cone(9 * s, 7 * s, DARK, { seg: 6, at: [x, y + 9 * s, z] }), K.cyl(6.5 * s, 6.5 * s, 3 * s, DARK, { seg: 6, at: [x, y - 6.5 * s, z] })];
  const GY = 74, LEAN = -.2;
  function gate(r) {
    const n = 14, g = [], blk = (a, R, w, h, d, i, o = {}) => K.box(w, h, d, i % 3 ? STONE : mix(STONE, CREAM, .25), { top: i % 2 ? '#d9b194' : '#c99a80', bevel: 3.5, glow: .25, at: [cos(a) * R, sin(a) * R, o.z || 0], rot: [0, 0, a - PI / 2 + (o.t || 0)] });
    for (let i = 0; i < n; i++) { const a = -PI / 2 + i / n * TAU; if (i === 9 || i === 10) continue; const w = 28 + (i * 5 % 3), h = 21 + (i * 7 % 4) * 1.6; g.push(blk(a, 62, w, h, 24 + (i % 2) * 4, i)); if (i % 2 === 0) g.push(K.box(5, 11, 3, '#ff8a66', { bevel: 0, glow: 1, at: [cos(a) * 62, sin(a) * 62, 14.5], rot: [0, 0, a - PI / 2] })); }
    g.push(blk(-PI / 2 + 9.05 / n * TAU, 80, 15, 12, 14, 1, { t: .5, z: 3 }), blk(-PI / 2 + 10.1 / n * TAU, 78, 11, 10, 11, 2, { t: -.6, z: -2 })); // the broken part floats
    const ring = K.moved(K.join(g), { at: [0, GY, -8], rot: [LEAN, 0, 0] }), base = [];
    for (const s of [-1, 1]) base.push(K.box(30, 30, 38, STONE2, { top: '#c1917a', bevel: 5, at: [s * 48, 13, -4], rot: [0, s * .15, s * -.12] }), K.box(21, 17, 26, STONE, { top: '#d9b194', bevel: 4, at: [s * 65, 8, 8], rot: [0, s * .5, 0] }), K.rock(9, STONE2, { top: '#c99a80', at: [s * 55, 4, 30] }));
    base.push(K.cyl(48, 52, 5, '#b98c74', { top: '#dcb596', seg: 12, flat: true, at: [0, 2.5, 10], scale: [1, 1, .62] }), K.box(26, 13, 17, STONE, { top: '#d9b194', bevel: 3, at: [-72, 6, -12], rot: [.2, .6, .1] }));
    return [ring, base];
  }
  function rift() { // spiral arms on a shallow funnel, open side toward +z
    const arm = (n, wide, turns, col, z, r0, r1) => { const s = soup(), N = 20; for (let k = 0; k < n; k++) for (let i = 0; i < N; i++) { const q = u => { const R = lerp(r0, r1, u), a = k / n * TAU + turns * TAU * pow(u, .75), w = wide * sin(PI * min(1, u * .93 + .07)) / n; return [[cos(a) * R, sin(a) * R, z - 14 * (1 - u) ** 2], [cos(a + w) * R, sin(a + w) * R, z - 14 * (1 - u) ** 2]]; }, A = q(i / N), C = q((i + 1) / N); s.quad(A[0], C[0], C[1], A[1], [].concat(col)[k % [].concat(col).length], 1); } return s.geo(); };
    const back = [K.cyl(51, 51, 1, '#7c2440', { seg: 24, glow: 1, rot: [PI / 2, 0, 0], at: [0, 0, -17] }), K.cyl(39, 39, 1, '#a5324a', { seg: 24, glow: 1, rot: [PI / 2, 0, 0], at: [0, 0, -16.5] })];
    return [K.join([back, arm(5, 4.2, .8, ['#f0593f', '#ff8a5e'], 0, 5, 51)]), K.join([arm(5, 1.7, .95, '#fff0d4', 1.6, 3, 47), arm(5, 1, .7, '#ffc48a', 2.4, 10, 50), K.ball(8, '#fff8e8', { glow: 1, seg: 10, at: [0, 0, -9], scale: [1, 1, .6] })])];
  }
  function board(r) {
    const g = [], w = 88, h = 58; for (let i = 0; i < 4; i++) g.push(K.box(w - (i % 2) * 5, h / 4 - .8, 6, i % 2 ? WOOD2 : mix(WOOD2, B.light, .25), { bevel: 1.4, at: [i % 2 ? 1 : -1, 25 + (i + .5) * h / 4, 0] }));
    const paper = (x, y, pw, ph, c, a, art) => { g.push(K.box(pw, ph, 1.6, c, { bevel: 0, glow: .6, at: [x, y, 4.4], rot: [0, 0, a] }), K.ball(2.6, CORAL, { seg: 6, at: [x, y + ph / 2 - 2.5, 6] })); if (art === 1) g.push(K.cyl(5, 5, 1.4, DARK, { seg: 8, rot: [PI / 2, 0, 0], at: [x, y, 5.4] }), K.box(14, 2.6, 1.4, DARK, { bevel: 0, at: [x, y + 4, 5.8] }), K.box(pw - 6, 2.4, 1.4, CORAL, { bevel: 0, at: [x, y - ph / 2 + 4, 5.4] })); if (art === 2) for (let i = 0; i < 3; i++) g.push(K.box(pw - 7 - i * 2, 2, 1.4, '#a5795a', { bevel: 0, at: [x - i, y + 3 - i * 4.4, 5.4], rot: [0, 0, a] })); };
    paper(-25, 56, 23, 29, CREAM, .07, 1); paper(3, 60, 20, 24, '#fff4dc', -.06, 1); paper(28, 55, 21, 27, '#ffd98a', .05, 1); paper(-27, 33, 17, 13, '#9ad3c4', -.09, 0); paper(-6, 38, 21, 17, CREAM, .06, 2); paper(18, 34, 17, 14, '#f7b79a', -.08, 2); paper(35, 33, 11, 11, CREAM, .1, 0);
    const lean = K.moved(K.join(g), { at: [0, 0, 2], rot: [-.26, 0, 0] }), e = [];
    for (const s of [-1, 1]) e.push(K.box(9, 98, 9, WOOD, { bevel: 1.6, at: [s * 42, 47, -16], rot: [-.07, 0, 0] }), K.box(7, 42, 7, WOOD, { at: [s * 42, 17, -2], rot: [-.55, 0, 0] }), K.rock(9, STONE2, { top: '#c99a80', at: [s * 44, 3, -8], scale: [1.2, .7, 1] }));
    for (const [y, z, a, c] of [[100, -13, .5, CORAL], [100, -29, -.55, '#c94b39']]) for (let i = 0; i < 5; i++) e.push(K.box(20.4, 4.5, 20, i % 2 ? c : CREAM, { bevel: 1, at: [i * 20.8 - 41.6, y, z], rot: [a, 0, 0] })); e.push(K.box(106, 6, 6, DARK, { bevel: 1, at: [0, 106, -21] }));
    e.push(K.box(20, 5, 5, WOOD, { at: [46, 82, -10], rot: [0, -.5, 0] }), lamp(51, 67, 0, 1.1));
    return [lean, e];
  }
  const MAST = 138;
  function beacon() {
    const g = [], n = 7; for (let i = 0; i < n; i++) { const R = y => lerp(11, 6, y / MAST), y = i * MAST / n; g.push(K.cyl(R(y + MAST / n), R(y), MAST / n, i % 2 ? CREAM : CORAL, { seg: 10, glow: .3, at: [0, y + MAST / n / 2, 0] })); }
    g.push(K.cyl(24, 29, 9, STONE2, { top: '#d9b194', seg: 8, flat: true, at: [0, 4.5, 0] }), K.torus(9.5, 2.6, DARK, { seg: 10, rot: [PI / 2, 0, 0], at: [0, 58, 0] }), K.cyl(8, 8, 7, DARK, { seg: 10, at: [0, MAST, 0] }));
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 6, x = cos(a), z = sin(a); g.push(K.tube([[x * 7, 62, z * 7], [x * 22, 32, z * 22], [x * 35, 0, z * 35]], 3, DARK, { steps: 2, seg: 5 }), K.box(10, 5, 10, DARK, { at: [x * 36, 2.5, z * 36] })); }
    // radio set in front, low
    const c = [K.box(34, 20, 20, TEAL, { top: '#55b8ab', bevel: 3, at: [0, 11, 0] }), K.box(28, 13, 3, '#24303a', { bevel: 0, rot: [-.35, 0, 0], at: [0, 15, 10] }), K.box(14, 7, 2, '#ffe08a', { bevel: 0, glow: 1, rot: [-.35, 0, 0], at: [-5, 15.6, 12] }), K.ball(2.8, CORAL, { glow: 1, seg: 7, at: [9, 15, 12] }), K.cyl(2, 2, 24, DARK, { seg: 5, at: [13, 30, -5] }), K.ball(3.6, CORAL, { glow: 1, seg: 7, at: [13, 43, -5] })];
    g.push(K.moved(K.join(c), { at: [-30, 0, 30], rot: [0, .35, 0] }), K.box(15, 14, 15, WOOD2, { bevel: 2, at: [33, 7, 28], rot: [0, .4, 0] }));
    return g;
  }
  const dish = () => K.join([K.moved(K.join([K.lathe([[4, -11], [18, -7], [29, 3], [33, 13], [30, 13], [26, 5], [16, -3], [0, -6]], CREAM, { seg: 16 }), K.lathe([[29.5, 13], [25.5, 5.6], [15.6, -2.4], [0, -5.2]].reverse(), '#ffc561', { seg: 16, glow: .9 }), K.torus(32, 2.6, CORAL, { seg: 16, rot: [PI / 2, 0, 0], at: [0, 13, 0] }), K.cyl(1.8, 2.4, 25, DARK, { seg: 5, at: [0, 8, 0] }), K.ball(6, '#fff6d8', { seg: 8, glow: 1, at: [0, 22, 0] })]), { at: [5, 12, 0], rot: [0, 0, -.48] }), K.box(14, 15, 12, TEAL, { bevel: 2, at: [-3, 5, 0] }), K.box(17, 9, 11, TEAL2, { bevel: 2, at: [-14, 8, 0] })]);
  function fire(r) {
    const g = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.push(K.rock(6.6 + (i % 3), i % 2 ? STONE : STONE2, { top: '#d9b194', at: [cos(a) * 21, 3, sin(a) * 21], rot: [i, i * 2, 0], scale: [1, .8, 1] })); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; g.push(K.cyl(2.6, 3.6, 27, i % 2 ? '#5c3028' : '#7a4430', { seg: 6, at: [cos(a) * 7.5, 9, sin(a) * 7.5], rot: [sin(a) * -.75, 0, cos(a) * .75] })); }
    g.push(K.cyl(15, 17, 3, '#ff7a30', { seg: 9, glow: 1, at: [0, 1.6, 0] }));
    for (const [d, i] of [[45, 0], [135, 1], [222, 2], [318, 3]]) { const a = d / 180 * PI, L = 36, c = i % 2 ? WOOD : '#9c603c'; g.push(K.moved(K.join([K.cyl(9, 9.5, L, c, { seg: 8, rot: [0, 0, PI / 2], at: [0, 8, 0] }), [-1, 1].map(s => [K.cyl(7.4, 7.4, 1.4, '#ecc08a', { seg: 8, rot: [0, 0, PI / 2], at: [s * (L / 2 + .3), 8, 0] }), K.cyl(3.4, 3.4, 1.6, '#c98f58', { seg: 7, rot: [0, 0, PI / 2], at: [s * (L / 2 + .8), 8, 0] })]), K.box(23, 3, 15, [TEAL, CORAL, '#f0b04a', '#8a5a8c'][i], { bevel: 1, at: [0, 17, 0] }), K.box(4, 3.4, 15.4, CREAM, { bevel: 0, at: [0, 17, 0] })]), { at: [cos(a) * 48, 0, sin(a) * 48], rot: [0, PI / 2 - a, 0] })); }
    // kettle on a hooked stake at the edge of the flames
    g.push(K.tube([[-40, 0, -8], [-40, 38, -8], [-34, 50, -7], [-24, 48, -6]], 2.4, DARK, { steps: 8, seg: 5 }), K.cyl(1.4, 1.4, 12, DARK, { seg: 4, at: [-24, 43, -6] }), K.lathe([[0, 0], [9, 1], [11.5, 7], [9, 13], [4, 15.5], [0, 16]], TEAL, { seg: 10, at: [-24, 22, -6] }), K.ball(2.6, CREAM, { seg: 6, at: [-24, 39, -6] }), K.tube([[-14, 28, -5], [-8, 32, -4], [-6, 37, -4]], 2.3, TEAL2, { steps: 3, seg: 5 }));
    return g;
  }
  const flames = (n, R, h, c, top, ph) => K.join([K.cone(R * .8, h, c, { top, seg: 7, glow: 1, at: [0, h / 2, 0] }), Array.from({ length: n }, (_, i) => { const a = i / n * TAU + ph, k = h * (.55 + (i % 3) * .13); return K.cone(R * .46, k, c, { top, seg: 5, glow: 1, at: [cos(a) * R * .62, k / 2, sin(a) * R * .62], rot: [sin(a) * -.12, 0, cos(a) * .12] }); })]);
  function tent() { // opening faces +x here, turned to the south west below
    const s = soup(), n = 6, x0 = -58, x1 = 24, prof = [[41, 0], [36, 17], [19, 47], [0, 69]], g = [];
    for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n), sag = u => -5 * sin(u * PI), c = i % 2 ? CREAM : TEAL; for (let j = 0; j < 3; j++) for (const m of [1, -1]) { const f = (x, u, q) => [x + (q === prof[3] && u === 1 ? 7 : 0), q[1] + (q[1] > 40 ? sag(u) : 0), q[0] * m], A = f(a, i / n, prof[j]), B2 = f(b, (i + 1) / n, prof[j]), C = f(b, (i + 1) / n, prof[j + 1]), D = f(a, i / n, prof[j + 1]), cc = mix(c, '#5a3050', m < 0 ? .06 : 0); m > 0 ? s.quad(A, B2, C, D, cc) : s.quad(B2, A, D, C, cc); const [E, F, G, I] = [A, B2, C, D].map(p => [p[0], p[1] - (p[1] > 5 ? 5 : 0), p[2] * .9]); m < 0 ? s.quad(E, F, G, I, '#5b2b45') : s.quad(F, E, I, G, '#5b2b45'); } }
    const back = x0 + 1; s.quad([back, 0, -41], [back, 17, -36], [back, 47, -19], [back, 69, 0], TEAL2); s.quad([back, 0, -41], [back, 69, 0], [back, 47, 19], [back, 0, 41], TEAL2); s.tri([back, 0, 41], [back, 47, 19], [back, 17, 36], TEAL2); g.push(s.geo());
    for (const m of [1, -1]) g.push(K.extrude([[0, 0], [15, 0], [11, 22], [3, 56], [-1, 60]], 3.5, CREAM, { at: [x1 + 3, 2, m * 39], rot: [0, m > 0 ? 1.05 : -1.05 , m * 0], scale: [1, .92, 1] }), K.tube([[x1 + 3, 0, m * 43], [x1 + 5, 38, m * 23], [x1 + 8, 82, m * -7]], 2.8, WOOD, { steps: 2, seg: 5 }), K.tube([[x1, 17, m * 37], [x1 + 1, 47, m * 20], [x1 + 7, 69, 0]], 2.6, CORAL, { steps: 6, seg: 5 }));
    g.push(K.box(62, 3, 34, '#8c3f4c', { bevel: 1, at: [-6, 1.6, 0] }), K.box(44, 9, 19, '#f0b04a', { bevel: 3, at: [-18, 7, -12] }), K.box(11, 8, 17, CREAM, { bevel: 3, at: [-34, 13, -12] }), lamp(-4, 40, 2, .95), K.box(26, 2.4, 40, CORAL, { bevel: 0, at: [36, 1.2, 0] }), [-1, 1].map(m => K.box(26, 2.8, 5, CREAM, { bevel: 0, at: [36, 1.4, m * 12] })));
    // coat stand: cream coat, teal scarf, hat on top
    g.push(K.moved(K.join([K.cyl(2.4, 2.8, 58, DARK, { seg: 6, at: [0, 29, 0] }), K.cyl(9, 11, 3.6, DARK, { seg: 7, at: [0, 2, 0] }), K.lathe([[14, 10], [11, 26], [11, 40], [4, 49]], TEAL, { seg: 8, flat: true, scale: [.75, 1, 1.1] }), K.box(9, 27, 7, TEAL2, { at: [0, 31, 14], rot: [-.13, 0, 0] }), K.box(9, 27, 7, TEAL2, { at: [0, 31, -14], rot: [.13, 0, 0] }), K.torus(6.5, 3.2, CORAL, { seg: 8, rot: [PI / 2, 0, 0], at: [0, 48, 0] }), K.cyl(16, 16, 2.6, WOOD, { seg: 10, at: [0, 59, 0], rot: [0, 0, .12] }), K.cyl(7, 9, 9, WOOD2, { seg: 8, at: [0, 64, 0], rot: [0, 0, .12] }), K.cyl(9.3, 9.6, 2.6, CORAL, { seg: 8, at: [0, 61.6, 0], rot: [0, 0, .12] })]), { at: [42, 0, 44], rot: [0, .2, 0] }));
    // weapon rack: a longrifle, a shotgun and a rocket tube
    const gun = (z, L, c, w) => K.moved(K.join([K.cyl(w * .55, w * .6, L, '#4a3a48', { seg: 6, at: [0, L * .5 + 6, 0] }), K.box(w * 1.7, L * .36, w * 1.2, c, { bevel: 1, at: [0, L * .26, 0] }), K.box(w * 1.9, 4, w * 1.4, '#ffcf6a', { bevel: 0, at: [0, L * .5, 0] })]), { at: [0, 3, z], rot: [0, 0, .2] });
    g.push(K.moved(K.join([[-1, 1].map(m => K.box(6, 38, 6, WOOD, { at: [-4, 19, m * 20], rot: [0, 0, .12] })), K.box(6, 6, 47, WOOD2, { at: [-5, 32, 0] }), K.box(13, 5, 45, WOOD2, { at: [0, 3, 0] }), gun(-12, 43, CORAL, 5), gun(0, 36, WOOD2, 7), gun(13, 32, TEAL, 9)]), { at: [27, 0, -51], rot: [0, .55, 0] }));
    return g;
  }

  // ---------- planet: split open, a glowing heart in the gap ----------
  function planet(r) {
    const s = soup(), R = 520, N = 40, M = 24, gap = .46, far = c => mix(c, SKY, .34), cut = v => .13 * (sin(v * 41) * .6 + sin(v * 17 + 1)) + .1 * sin(v * 6);
    const pt = (u, v, q) => { const e = cut(v) * (1 - v * .25), a = lerp(gap + e, TAU - gap + cut(v + 3), u), t = v * PI; return [sin(t) * sin(a) * q, cos(t) * q, sin(t) * cos(a) * q]; };
    const nse = (a, v) => sin(a * 3 + v * 5) + sin(a * 7 - v * 11) * .6 + sin(v * 23 + a * 2) * .45, col = ['#b0567a', '#c96a80', '#dd8a86', '#efb08f'].map(far);
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const u = i / N, v = j / M, U = (i + 1) / N, V = (j + 1) / M, h = nse(u * TAU, v), c = h > 1 ? col[3] : h > .2 ? col[2] : h > -.7 ? col[1] : col[0]; s.quad(pt(u, v, R), pt(u, V, R), pt(U, V, R), pt(U, v, R), c); }
    for (let j = 0; j < M; j++) { const v = j / M, V = (j + 1) / M; [[1, .93, '#e39a86'], [.93, .8, '#7a3352'], [.8, .72, '#a8475a'], [.72, .55, '#ff8a5a']].forEach(([a, b, c], k) => { const g = k === 3 ? .9 : k === 2 ? .3 : 0; c = far(c); s.quad(pt(0, v, R * a), pt(0, v, R * b), pt(0, V, R * b), pt(0, V, R * a), c, g); s.quad(pt(1, V, R * a), pt(1, V, R * b), pt(1, v, R * b), pt(1, v, R * a), c, g); }); }
    const g = [s.geo(), K.ball(R * .6, '#ff8f5c', { seg: 16, glow: 1 })];
    for (const [x, y, q] of [[-90, 300, 46], [30, 210, 30], [70, 390, 58], [-30, 60, 36], [60, -60, 26], [150, 520, 32], [-170, 470, 26]]) g.push(K.rock(q, far('#9a4a68'), { top: far('#efb08f'), at: [x, y, R + 40 + q], rot: [x, y, 0], scale: [1.2, .9, 1] }));
    g.push(K.torus(R * 1.5, 46, far('#f7c79a'), { seg: 44, scale: [1, 1, .08], rot: [PI / 2 + .32, .2, 0] }));
    return K.join(g);
  }

  // the trading post: a counter under a striped awning, goods on the shelf and a robot that sells them
  function shop() {
    const g = [K.box(96, 6, 62, WOOD, { at: [0, 3, 0], bevel: 1, top: WOOD2 }), K.box(92, 26, 18, WOOD2, { at: [0, 18, 24], bevel: 2 }), K.box(98, 5, 25, CREAM, { at: [0, 33, 24], bevel: 1.5 }), K.box(92, 64, 6, WOOD, { at: [0, 36, -26], bevel: 1 })];
    for (const x of [-45, 45]) g.push(K.box(6, 92, 6, WOOD, { at: [x, 46, 28], bevel: 1 }), K.box(6, 100, 6, WOOD, { at: [x, 50, -27], bevel: 1 }));
    for (let i = 0; i < 7; i++) g.push(K.box(15.4, 4, 74, i % 2 ? CREAM : '#f2a93b', { bevel: .8, at: [i * 15.4 - 46.2, 96, 4], rot: [.16, 0, 0] }), K.box(15.4, 10, 3, i % 2 ? CREAM : '#f2a93b', { bevel: .8, at: [i * 15.4 - 46.2, 86, 41] }));
    g.push(K.cyl(19, 19, 6, '#f9b92f', { seg: 20, rot: [PI / 2, 0, 0], at: [0, 116, 30], glow: .35 }), K.cyl(13.5, 13.5, 7, '#ffe08a', { seg: 20, rot: [PI / 2, 0, 0], at: [0, 116, 30.6], glow: .5 }), K.box(4, 15, 8, '#c9821a', { at: [0, 116, 31] }));
    g.push(K.box(84, 4, 12, WOOD2, { at: [0, 56, -19] })); [[-32, '#e8482f'], [-18, TEAL], [-5, '#ffe08a'], [20, '#9ad3c4'], [33, CORAL]].forEach(([x, c], i) => g.push(i % 2 ? K.box(10, 13, 9, c, { at: [x, 64.5, -19] }) : K.lathe([[0, 0], [5, 0], [6, 8], [2.5, 12], [2.5, 16]], c, { seg: 8, at: [x, 58, -19] })));
    g.push(K.box(20, 20, 20, WOOD2, { bevel: 2, at: [-62, 10, 22], rot: [0, .3, 0] }), K.box(21.5, 4, 21.5, DARK, { bevel: 0, at: [-62, 10, 22], rot: [0, .3, 0] }), K.cyl(11, 9, 20, TEAL, { seg: 10, at: [-34, 45, 26], scale: [.6, .6, .6] }), lamp(44, 72, 34, .9));
    g.push(K.box(24, 26, 16, '#c9d2d6', { bevel: 4, at: [6, 46, -2], top: '#f1f5f4' }), K.box(26, 19, 19, '#e6ecec', { bevel: 5, at: [6, 70, 0] }), K.box(20, 10, 2, '#24303a', { bevel: 0, at: [6, 70, 10] }), [-1, 1].map(m => [K.ball(2.5, '#7df0e0', { glow: 1, seg: 7, at: [6 + m * 5, 70.5, 11] }), K.tube([[6 + m * 13, 50, 0], [6 + m * 20, 40, 10], [6 + m * 13, 37, 22]], 3, '#8d9aa0', { steps: 5, seg: 6 })]), K.cyl(16, 16, 2.4, DARK, { seg: 12, at: [6, 80, 0] }), K.cyl(9, 10, 9, DARK, { seg: 12, at: [6, 85, 0] }), K.cyl(10.4, 10.4, 3, CORAL, { seg: 12, at: [6, 83, 0] }));
    return g;
  }

  // ---------- what only this base has, all outside the pad ----------
  const EXTRA = {
    camp: () => [],
    grove(add, r) {
      const shroom = (h, R, c, l) => [K.lathe([[R * .3, 0], [R * .2, h * .3], [R * .17, h * .8], [R * .24, h]], '#f3e8cc', { seg: 9, flat: true }), K.lathe([[R * .3, h - 4], [R, h - 6], [R * .95, h + R * .22], [R * .6, h + R * .55], [0, h + R * .72]], c, { seg: 12, flat: true, top: l }), K.cyl(R * .92, R * .4, 6, '#ffe9b8', { seg: 12, at: [0, h - 6, 0], glow: .5 }), Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, q = R * (.3 + (i % 3) * .2); return K.ball(R * .1, '#fff4d8', { seg: 7, at: [cos(a) * q, h + R * (.68 - (i % 3) * .13), sin(a) * q], scale: [1, .5, 1] }); })];
      add(shroom(120, 58, '#e0533c', '#ff9068'), 395, -34); add(shroom(74, 36, '#e88a3c', '#ffc46a'), 335, 6); add(shroom(150, 66, '#8a5bb8', '#c79ae6'), 640, -46); add(shroom(66, 30, '#e0533c', '#ff9068'), 690, 14); add(shroom(92, 42, '#3f9fae', '#8fe0dc'), 70, -4); add(shroom(110, 48, '#e88a3c', '#ffc46a'), 925, -10); add(shroom(40, 20, '#8a5bb8', '#c79ae6'), 965, 60);
      for (let i = 0; i < 9; i++) add([0, 1, 2, 3, 4].map(k => K.cone(4, 30, k % 2 ? '#4f9a4c' : '#7cc05c', { seg: 4, at: [cos(k * 1.26) * 8, 12, sin(k * 1.26) * 8], rot: [sin(k * 1.26) * .7, 0, -cos(k * 1.26) * .7] })), i % 2 ? 985 + r() * 20 : 8 + r() * 14, 130 + i * 52);
    },
    lodge(add, r) {
      const pine = (h, w) => [K.cyl(w * .16, w * .22, h * .3, '#6b4636', { seg: 6, at: [0, h * .12, 0] }), [0, 1, 2].map(i => [K.cone(w * (1 - i * .25), h * .42, '#3f7a6a', { seg: 8, at: [0, h * (.38 + i * .23), 0], flat: true }), K.cone(w * (.82 - i * .22), h * .27, '#f4fafc', { seg: 8, at: [0, h * (.47 + i * .23), 0], flat: true })])];
      add(pine(120, 40), 50, -6); add(pine(86, 30), 96, -22); add(pine(134, 44), 930, -14); add(pine(90, 32), 980, 30); add(pine(74, 27), 690, 8); add(pine(100, 34), 318, -20);
      const L = []; for (let i = 0; i < 7; i++) L.push(K.cyl(8, 8, 150, i % 2 ? '#8a5236' : '#a4653f', { seg: 8, rot: [0, 0, PI / 2], at: [0, 9 + i * 13, 0] }));
      for (const m of [-1, 1]) { L.push(K.moved(K.box(172, 9, 68, '#f7fbfd', { bevel: 3 }), { at: [0, 118, m * 26], rot: [m * .72, 0, 0] })); for (let i = 0; i < 6; i++) L.push(K.ball(5, '#ecc08a', { seg: 7, at: [m * 76, 9 + i * 14, 0] })); }
      L.push(K.box(26, 24, 5, '#ffd77a', { glow: 1, at: [-42, 52, 9] }), K.box(26, 24, 5, '#ffd77a', { glow: 1, at: [42, 52, 9] }), K.box(28, 58, 6, '#5a3030', { at: [0, 30, 9] }), K.box(22, 60, 22, '#8f9cab', { bevel: 2, at: [48, 140, -8] }), K.box(28, 8, 28, '#ffffff', { bevel: 2, at: [48, 172, -8] }), [-42, 42].map(x => [K.box(30, 4, 7, CREAM, { at: [x, 38, 10] }), K.box(4, 24, 7, CREAM, { at: [x, 52, 10] })]), [-1, 0, 1].map(k => K.ball(12, '#f7fbfd', { seg: 8, at: [k * 60, 6, 22], scale: [1.6, .7, 1] })));
      add(L, 690, -62, -.08);
      for (let i = 0; i < 12; i++) add(K.ball(16 + r() * 12, '#f7fbfd', { seg: 8, scale: [1.5, .5, 1] }), i % 2 ? 992 + r() * 16 : 2 + r() * 10, 90 + i * 42);
    },
    market(add) {
      const tower = (w, h, d, c, e, n) => [K.box(w, h, d, '#3a2d5e', { bevel: 3, at: [0, h / 2, 0], top: '#54437f' }), Array.from({ length: n }, (_, i) => [0, 1, 2].map(k => (i * 7 + k * 3) % 5 ? K.box(w * .2, 7, 2, (i + k) % 3 ? e : '#ffe08a', { bevel: 0, glow: 1, at: [(k - 1) * w * .28, 26 + i * 17, d / 2 + 1] }) : null)), K.box(w + 5, 4, d + 5, c, { bevel: 0, glow: 1, at: [0, h - 6, 0] }), K.cyl(1.6, 2.6, 34, '#8f86ba', { seg: 5, at: [w * .2, h + 16, 0] }), K.ball(3.6, c, { glow: 1, seg: 7, at: [w * .2, h + 34, 0] })];
      add(tower(64, 150, 44, '#ff4f8b', '#7df0f0', 6), 690, -52, -.1); add(tower(46, 196, 40, '#7df0f0', '#ff9ac4', 9), 628, -78, .1); add(tower(56, 118, 42, '#ffe14d', '#7df0f0', 4), 360, -44, .15); add(tower(44, 172, 38, '#ff4f8b', '#ffc48a', 8), 300, -76); add(tower(50, 130, 40, '#7df0f0', '#ff9ac4', 5), 936, -40, -.25); add(tower(46, 104, 38, '#c08cff', '#7df0f0', 3), 58, -34, .3);
      add([K.box(5, 74, 5, '#8f86ba', { at: [-30, 37, 0] }), K.box(5, 74, 5, '#8f86ba', { at: [30, 37, 0] }), K.box(84, 34, 6, '#2a1f4c', { bevel: 2, at: [0, 82, 0] }), K.torus(9, 2, '#ff4f8b', { glow: 1, at: [-24, 82, 5] }), K.box(3, 18, 3, '#7df0f0', { bevel: 0, glow: 1, at: [-6, 82, 5] }), K.box(3, 18, 3, '#ffe14d', { bevel: 0, glow: 1, at: [6, 82, 5], rot: [0, 0, .5] }), K.torus(8, 2, '#7df0f0', { glow: 1, at: [24, 82, 5] })], 780, 2, -.12);
      for (let i = 0; i < 8; i++) add([K.cyl(2.4, 3, 40, '#8f86ba', { seg: 6, at: [0, 20, 0] }), K.ball(7.5, i % 2 ? '#ff78b4' : '#7df0f0', { glow: 1, seg: 9, at: [0, 45, 0] })], i % 2 ? 1000 : 2, 120 + i * 62);
    },
    keep(add) {
      const S1 = '#f3e4c8', S2 = '#d9bf98', wall = (w, h) => [K.box(w, h, 26, S1, { bevel: 2, at: [0, h / 2, 0], top: '#fff6e0' }), Array.from({ length: Math.floor(w / 22) }, (_, i) => K.box(12, 13, 27, S1, { bevel: 2, at: [(i - (Math.floor(w / 22) - 1) / 2) * 22, h + 5, 0], top: '#fff6e0' })), K.box(w + 2, 5, 28, '#f0b13c', { bevel: 1, at: [0, h * .7, 0] })];
      const tower = (R, h, flag) => [K.cyl(R, R * 1.12, h, S1, { seg: 12, at: [0, h / 2, 0], top: '#fff6e0' }), K.cyl(R * 1.2, R * 1.05, 12, S2, { seg: 12, at: [0, h, 0] }), K.cone(R * 1.32, R * 2, TEAL, { seg: 12, at: [0, h + 6 + R, 0], top: '#7f9fe0' }), K.ball(4.5, '#ffd34d', { glow: .5, seg: 8, at: [0, h + 8 + R * 2, 0] }), flag && [K.cyl(1.4, 1.4, 34, DARK, { seg: 5, at: [0, h + 22 + R * 2, 0] }), K.extrude([[0, 0], [30, -7], [0, -16]], 2, CORAL, { bevel: 0, at: [1, h + 38 + R * 2, 0] })], [0, 1].map(i => K.box(8, 17, 5, '#5a3a4a', { at: [0, h * (.45 + i * .3), R + (i ? .4 : 1.6)] }))];
      add(wall(190, 66), 340, -44, .04); add(wall(190, 66), 660, -44, -.04); add(tower(30, 128, 1), 236, -30); add(tower(30, 128, 1), 764, -30); add(tower(24, 170, 0), 414, -76); add(tower(24, 170, 0), 586, -76); add(tower(25, 84, 0), 40, 6); add(tower(25, 84, 0), 962, 6);
      for (const [x, c] of [[300, CORAL], [365, TEAL], [635, TEAL], [700, CORAL]]) add([K.extrude([[-11, 0], [11, 0], [11, -34], [0, -42], [-11, -34]], 2, c, { bevel: 0, at: [0, 60, 15] }), K.ball(4.5, '#ffd34d', { glow: .4, seg: 7, at: [0, 42, 17] })], x, -44);
      for (let i = 0; i < 9; i++) add([K.cyl(11, 13, 14, S2, { seg: 8, at: [0, 7, 0] }), K.ball(15, '#6fa04c', { seg: 9, at: [0, 24, 0], top: '#b5d46a' }), K.ball(3, '#ff8fa0', { seg: 6, at: [6, 31, 11] }), K.ball(3, '#ffe08a', { seg: 6, at: [-7, 25, 13] })], i % 2 ? 1000 : 2, 116 + i * 54);
    },
  };
  // drifting specks: fireflies, snow, neon dust, gold leaf
  const AIR = { grove: ['#f6ff9a', 40, 1.7, 1], lodge: ['#ffffff', 130, 2.4, -1], market: ['#ff9ad0', 44, 1.6, 1], keep: ['#ffd95a', 46, 2, -1] };

  function build(id = 'camp') {
    wear(id); const r = rngOf(hash('camp', 4)), group = new T.Group(), own = [], keep = (...a) => (own.push(...a), a[0]);
    const put = (g, o, x = 0, z = 0) => { keep(g); const m = K.mesh(g, o); m.position.set(x, 0, z); group.add(m); return m; }, spot = (k, g, yaw = 0) => K.moved(K.join([g]), { at: [SPOTS[k].x, 0, SPOTS[k].y], rot: [0, yaw, 0] });
    // island: rounded slab, wide enough for the corners of the pad
    const n = 78, ring = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = cos(a), s = sin(a), q = .972 + r() * .06; return [W / 2 + sign(c) * pow(abs(c), 2 / 3) * 578 * q, H / 2 + sign(s) * pow(abs(s), 2 / 3) * 402 * q]; });
    const cliff = soup(), nor = land(cliff, ring, 0, 250, r, { taper: 90 });
    const fg = new T.BufferGeometry(), pos = [], uv = [], up = []; for (const [x, z] of ring) { pos.push(x, 0, z); up.push(0, 1, 0); uv.push((x - PX) / PW, 1 - (z - PZ) / PH); }
    fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.setIndex(T.ShapeUtils.triangulateShape(ring.map(p => new T.Vector2(p[0], p[1])), []).flatMap(t => [t[0], t[2], t[1]]));
    const tex = paintFloor(r), fm = new T.MeshLambertMaterial({ map: tex }), floor = new T.Mesh(fg, fm); floor.receiveShadow = true; group.add(floor); keep(tex, fm, fg);
    const blob = (x, z, R, k = .75) => { const n = 8 + (r() * 3 | 0), t = r() * 6; return Array.from({ length: n }, (_, i) => { const a = t + i / n * TAU, q = R * (.74 + r() * .3); return [x + cos(a) * q, z + sin(a) * q * k]; }); };
    for (let i = 3; i < n; i += 6 + (r() * 4 | 0)) { let k = 24, y = -28 - r() * 30; for (let j = 0; j < 2; j++) { const R = 38 - j * 11 + r() * 14; k += R * .75; land(cliff, blob(ring[i][0] + nor[i][0] * k, ring[i][1] + nor[i][1] * k, R, .85), y, 60 + r() * 50, r, { k: .4, lite: true, cap: mix(B.ground, B.dark, .25 + j * .2), taper: 14, haze: .06, fade: .5 }); k += R * .8; y -= 30 + r() * 30; } }
    put(cliff.geo(), { ink: 1.8, cast: false });

    // everything outside the pad: tufts, stones, a rope fence, roots, taller things only in the north
    const rim = [], add = (g, x, z, yaw = 0, s = 1) => rim.push(K.moved(K.join([g]), { at: [x, 0, z], rot: [0, yaw, 0], scale: [s, s, s] })), inset = (i, k) => [W / 2 + (ring[i][0] - W / 2) * k, H / 2 + (ring[i][1] - H / 2) * k];
    const tuft = () => Array.from({ length: 5 }, (_, i) => { const t = i / 5 * TAU + r(), e = i ? 5 : 0; return K.cone(2.8, 12 + r() * 6 - (i ? 3 : 0), GRASS[i % 2], { seg: 4, at: [cos(t) * e, 6, sin(t) * e], rot: [sin(t) * (i ? .42 : 0), 0, -cos(t) * (i ? .42 : 0)] }); });
    const stones = () => [0, 1, 2].map(i => K.rock(5 + r() * 6, i % 2 ? STONE2 : B.rock, { top: mix(B.rock, B.light, .6), at: [i * 11 - 11, 2, r() * 12 - 6], rot: [r() * 6, r() * 6, 0], scale: [1.2, .8, 1] }));
    for (let i = 0, c = 0; i < 100 && c < 46; i++) { const [x, z] = inset(r() * n | 0, .9 + r() * .075); if (!outside(x, z, -9)) continue; c++; add(c % 3 ? tuft() : stones(), x, z, r() * 6, .8 + r() * .5); }
    let last = null; for (let i = 0; i < n; i += 3) { const p = inset(i, .987), [x, z] = p; if (z < 90 || !outside(x, z, -6)) { last = null; continue; } add([K.cyl(3.2, 4, 21, i % 2 ? WOOD : WOOD2, { seg: 6, at: [0, 10, 0], rot: [(r() - .5) * .16, 0, (r() - .5) * .16] }), K.cyl(4.6, 4.6, 3, CREAM, { seg: 6, at: [0, 16, 0] })], x, z); if (last) rim.push(K.tube([[last[0], 16, last[1]], [(last[0] + x) / 2, 9, (last[1] + z) / 2], [x, 16, z]], 1.6, '#e8c48c', { steps: 3, seg: 3 })); last = p; }
    // north rim: old tree with lanterns, rock fins, crates, a cactus
    const fin = (h, w) => { const s = soup(), N = 6, g = (y, R, o) => Array.from({ length: N }, (_, i) => [cos(i / N * TAU) * R + o, y, sin(i / N * TAU) * R * .7]); s.stack([g(h, w * .4, h * .12), g(h * .86, w * .72, h * .1), g(h * .6, w * .8, h * .06), g(h * .54, w * .68, h * .05), g(h * .2, w * .92, 0), g(0, w * 1.05, 0)], ['#f3c08e', [B.rock, mix(B.rock, B.light, .2)], mix(B.rock, B.light, .5), [B.rock, mix(B.rock, B.edge, .3)], mix(B.rock, B.edge, .35)], '#f7cf9e'); return s.geo(); };
    const tip = (a, k, y) => [cos(a) * k, y, sin(a) * k], bark = '#7a4634', tree = [K.lathe([[16, 0], [9, 16], [7, 60], [4, 100]], bark, { seg: 7, flat: true, top: '#c98a5c' })]; [[.4, 62, 46], [2.7, 72, 50], [5.4, 84, 36], [3.9, 96, 26]].forEach(([a, y, k], i) => { tree.push(K.tube([[0, y - 12, 0], tip(a, k * .55, y), tip(a + .2, k, y + 20)], 3.6, bark, { steps: 4, seg: 5 }), K.rock(25 - i * 2, LEAF[i % 2], { top: LEAF[2], at: tip(a + .2, k * .9, y + 22), scale: [1.25, .7, 1] })); if (i < 2) tree.push(K.cyl(1.3, 1.3, 16, DARK, { seg: 4, at: tip(a, k * .75, y - 4) }), lamp(...tip(a, k * .75, y - 17), .8)); }); tree.push(K.rock(28, LEAF[1], { top: LEAF[2], at: [0, 122, 0], scale: [1.2, .7, 1] }));
    if (id === 'camp') { add(tree, 292, -8, .3); add([fin(74, 24), K.moved(fin(44, 17), { at: [-30, 0, 9] })], 700, -10, .2); add(fin(52, 20), 54, 12, 1); add([fin(62, 21), K.moved(fin(36, 15), { at: [25, 0, 8] })], 946, 8, -.4); }
    EXTRA[id](add, r);
    const crate = (x, y, z, s, c, a) => [K.box(s, s, s, c, { bevel: 2, at: [x, y + s / 2, z], rot: [0, a, 0] }), K.box(s + 1.6, 4, s + 1.6, DARK, { bevel: 0, at: [x, y + s / 2, z], rot: [0, a, 0] })]; add([crate(0, 0, 0, 25, WOOD2, .2), crate(29, 0, 4, 21, TEAL, -.2), crate(9, 25, 0, 18, '#e8b04c', .5)], 778, 6);
    add([K.cyl(9, 10, 46, '#5d9a6a', { seg: 8, top: '#8fc47a', at: [0, 23, 0] }), K.ball(9, '#8fc47a', { seg: 8, at: [0, 46, 0] }), K.tube([[0, 20, 0], [17, 22, 0], [18, 38, 0]], 5, '#6fae70', { steps: 6, seg: 6 }), K.rock(5, CORAL, { at: [2, 55, 0] })], 196, 8);
    // string lights: post, over both shoulders of the ring, post
    const wires = []; for (const s of [-1, 1]) {
      const X = 500 + s * 150, Z = 30; wires.push(K.cyl(4, 6, 122, WOOD, { seg: 7, at: [X, 61, Z] }), K.cyl(6.5, 6.5, 6, CORAL, { seg: 7, at: [X, 104, Z] }), K.cone(8, 11, CREAM, { seg: 7, at: [X, 127, Z] }), K.rock(12, STONE2, { top: '#d9b194', at: [X, 3, Z], scale: [1.2, .7, 1] }));
      for (const [a, b, sag] of [[[X, 116, Z], [500, 134, 40], 20], [[X, 116, Z], [500 + s * 262, 92, 12], 26]]) { const f = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)]; wires.push(K.tube([0, .25, .5, .75, 1].map(f), 1.2, DARK, { steps: 7, seg: 3 })); for (let i = 1; i < 6; i++) { const [x, y, z] = f(i / 6); wires.push(K.ball(5.4, ['#ffe08a', '#ff9a70', '#fff2cf'][i % 3], { seg: 6, glow: 1, at: [x, y - 6, z] })); } }
      wires.push(K.cyl(3.4, 5, 96, WOOD, { seg: 6, at: [500 + s * 262, 48, 12] }), lamp(500 + s * 262, 97, 12, .8));
    }
    // roots under the edge
    for (let i = 0; i < n; i += 5) { const [x, z] = ring[i], [nx, nz] = nor[i], L = 45 + r() * 60, w = () => (r() - .5) * 22; rim.push(K.tube([[x - nx * 8, -5, z - nz * 8], [x + nx * 9, -18, z + nz * 9], [x + w(), -L * .6, z + nz * 9], [x + w(), -L, z + nz * 4]], 3.4, '#6b3a2a', { steps: 4, seg: 4 })); }
    put(K.join([rim, wires]), { ink: 1.2 });
    put(K.join([spot('gate', gate(r)), spot('board', board(r), .22), spot('beacon', beacon()), spot('fire', fire(r)), spot('shop', shop(), -.5), spot('tent', tent(), -PI * .75)]), { ink: 1.5 });

    // moving parts
    const S = SPOTS, hub = new T.Group(); hub.position.set(S.gate.x, GY, S.gate.y - 8); hub.rotation.x = LEAN; group.add(hub);
    const arms = rift().map(g => { const m = K.mesh(keep(g), { ink: 0, cast: false }); hub.add(m); return m; });
    const dsh = put(dish(), { ink: 1.4 }, S.beacon.x, S.beacon.y); dsh.position.y = MAST + 3;
    const fl = [flames(6, 18, 54, '#ff5a2c', '#ff9a3a', 0), flames(5, 12, 36, '#ffb43a', '#fff0b0', .5)].map(g => put(g, { ink: 0, cast: false }, S.fire.x, S.fire.y)); fl[1].position.z += 5;
    // light on the ground around lamps, fire and rift
    const gt = keep(paintGlow()), pool = list => { const m = keep(new T.MeshBasicMaterial({ map: gt, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })), P2 = [], U = [], C = []; list.forEach(([x, z, R, c, k], i) => { const q = new T.Color(c).multiplyScalar(k); for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) { P2.push(x + a * R, .7 + i * .06, z + b * R); U.push(a / 2 + .5, b / 2 + .5); C.push(q.r, q.g, q.b); } }); const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(P2, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); const o = new T.Mesh(g, m); o.renderOrder = 1; group.add(o); return m; };
    pool([[S.board.x + 50, S.board.y + 24, 75, '#ff8a40', .4], [S.beacon.x - 25, S.beacon.y + 50, 60, '#ff8a40', .22], [S.tent.x - 30, S.tent.y + 30, 85, '#ff8a40', .38], [350, 50, 75, '#ff8a40', .25], [650, 50, 75, '#ff8a40', .25]]);
    const hot = pool([[S.fire.x, S.fire.y, 125, '#ff6a30', .6], [S.gate.x, S.gate.y + 45, 120, '#ff5a48', .6]]);
    // sparks from the fire and motes out of the rift
    const eg = keep(K.rock(1, '#ffffff', { glow: 1 })), em = keep(new T.MeshBasicMaterial({ vertexColors: false, color: '#ffd59a', fog: false })), sparks = new T.InstancedMesh(eg, em, 34); sparks.frustumCulled = false; group.add(sparks); own.push(sparks); const mt = new T.Matrix4();

    // far things: already faded, so view fog is off for them
    const im = keep(K.toon({ fog: false })), ik = keep(K.ink(2, mix(mix(K.INK, B.edge, .5), SKY, .5))), pk = keep(K.ink(4, mix('#7a3352', SKY, .35))); ik.fog = pk.fog = false; pk.customProgramCacheKey = () => 'ink4';
    const distant = (g, k) => { const q = new T.Group(); keep(K.smooth(g)); q.add(new T.Mesh(g, im), new T.Mesh(g, k)); group.add(q); return q; };
    const layers = [[[1290, -230, -190, 105], [-330, -210, 60, 95], [760, -330, -430, 70], [-260, -260, 760, 90]], [[-160, -420, -420, 130], [1500, -400, 420, 130], [480, -420, 1010, 120], [1180, -470, -640, 80]]].map((list, j) => { const s = soup(), ex = [], haze = .22 + j * .2; for (const [x, y, z, R] of list) { land(s, blob(x, z, R), y, R * 1.2, r, { lite: true, k: R / 110, cap: B.ground, taper: R * .55, haze, fade: .4 }); const f = fin(R * .7, R * .2), c = f.attributes.color, q = new T.Color(SKY); for (let v = 0; v < c.count; v++) c.setXYZ(v, lerp(c.getX(v), q.r, haze), lerp(c.getY(v), q.g, haze), lerp(c.getZ(v), q.b, haze)); ex.push(K.moved(f, { at: [x - R * .2, y, z - R * .2] })); } return distant(K.join([s.geo(), ex]), ik); });
    const world = distant(planet(r), pk); world.position.set(330, -1150, -900); world.rotation.set(-1.12, .1, .3, 'YXZ');
    const ht = keep(paintHaze(r)), hm = keep(new T.MeshBasicMaterial({ map: ht, fog: false })), hg = keep(new T.PlaneGeometry(9000, 9000).rotateX(-PI / 2)), haze = new T.Mesh(hg, hm); haze.position.set(W / 2, -1650, H / 2); group.add(haze);

    // specks in the air
    const air = AIR[id], am = air && new T.InstancedMesh(eg, keep(new T.MeshBasicMaterial({ color: air[0], fog: false })), air[1]); if (air) { am.frustumCulled = false; group.add(am); own.push(am); }
    const drift = t => { for (let i = 0; i < air[1]; i++) { const u = (i * .618 + t * (.03 + (i % 5) * .008)) % 1, y = air[3] > 0 ? 20 + u * 120 : 260 * (1 - u), s = air[2] * (air[3] > 0 ? .6 + .5 * sin(t * 3 + i * 1.7) : 1) * min(1, 8 * u, 8 * (1 - u)); mt.makeScale(s, s, s); mt.setPosition((i * 137.5) % 1160 - 80 + sin(t * .7 + i) * 26, y, (i * 89.3) % 800 - 80 + cos(t * .5 + i * 2) * 20); am.setMatrixAt(i, mt); } am.instanceMatrix.needsUpdate = true; };
    const update = t => {
      if (air) drift(t);
      arms[0].rotation.z = -t * .55; arms[1].rotation.z = -t * .95; arms[1].scale.setScalar(1 + sin(t * 2.1) * .035);
      dsh.rotation.y = t * .6;
      fl.forEach((m, i) => { const k = t * (9 + i * 4); m.scale.set(1 + sin(k * .7) * .07, 1 + sin(k) * .13 + sin(k * 1.73 + 1) * .09, 1 + cos(k * .8) * .07); m.rotation.y = sin(t * 2.3 + i * 2) * .5; m.rotation.z = sin(t * 5.1 + i) * .06; });
      hot.opacity = .86 + sin(t * 11) * .05 + sin(t * 17.3) * .05;
      for (let i = 0; i < 34; i++) { const f = i < 16, u = (t * (f ? .42 : .24) + i * .618) % 1, a = i * 2.4 + t * (f ? .6 : .9), s = (f ? 2.3 : 2.8) * sin(PI * u), R = f ? 4 + u * 15 : lerp(12, 74, u); mt.makeScale(s, s, s); f ? mt.setPosition(S.fire.x + cos(a) * R, 18 + u * 78, S.fire.y + sin(a) * R) : mt.setPosition(S.gate.x + cos(a) * R, GY + sin(a) * R * .85, S.gate.y + 6 + u * 34); sparks.setMatrixAt(i, mt); } sparks.instanceMatrix.needsUpdate = true;
      layers.forEach((q, i) => q.position.set(sin(t * .13 + i * 2) * 9, sin(t * .42 + i * 1.7) * 8, cos(t * .11 + i) * 6));
      world.position.y = -1150 + sin(t * .1) * 8; ht.offset.set(t * .0016 % 1, t * .0007 % 1);
    };
    update(0);
    return { group, sky: SKY, fog: SKY, dark: look.dark, light: look.light, update, dispose() { group.removeFromParent(); for (const q of own) q.dispose(); own.length = 0; } };
  }
  return { build };
})();
