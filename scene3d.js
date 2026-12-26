'use strict';
// The place a run happens in: one broken slab of land, rock pillars, props, drifting islands. One global: Scene3.
// Scene3.build(biome, seed, map from Maps.build) -> { group, sky, fog, update(t, camX, camZ), dispose() }
if (window.THREE) window.Scene3 = (() => {
  const T = THREE, K = Kit, { PI, sin, cos, min, max, abs, floor: fl } = Math, W = WORLD.w, H = WORLD.h, OUT = 70;
  const hex = c => parseInt(c.slice(1), 16);
  const mix = (a, b, t) => { a = hex(a); b = hex(b); let o = 0; for (const s of [16, 8, 0]) o |= Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s; return '#' + o.toString(16).padStart(6, '0'); };

  // ---------- faceted land and rock ----------
  // collects flat-shaded triangles: tri(a, b, c, colour, glow)
  function soup() {
    const P = [], N = [], C = [], G = [], memo = {};
    const tri = (a, b, c, color, glow = 0) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-6) return; x /= l; y /= l; z /= l;
      const q = memo[color] ||= new T.Color(color);
      for (const p of [a, b, c]) { P.push(p[0], p[1], p[2]); N.push(x, y, z); C.push(q.r, q.g, q.b); G.push(glow); }
    };
    return { tri,
      // rings of [x,y,z], top ring first, points ordered from +x toward +z. cols[i] fills between ring i and i+1
      stack(rings, cols, cap, glows = []) {
        rings.slice(1).forEach((B, k) => { const A = rings[k], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = [].concat(cols[k]), q = c[i % c.length]; tri(A[i], A[j], B[i], q, glows[k]); tri(A[j], B[j], B[i], q, glows[k]); } });
        if (cap) { const A = rings[0], n = A.length, m = A.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]); for (let i = 0; i < n; i++) tri(m, A[(i + 1) % n], A[i], cap); }
      },
      geo() { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['glow', G, 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); return g; } };
  }
  const ngon = (n, x, y, z, R, o = {}) => Array.from({ length: n }, (_, i) => { const a = (o.turn || 0) + i / n * TAU, k = R * (o.j ? 1 - o.j * o.r() : 1); return [x + cos(a) * k + (o.dx || 0), y + (o.jy ? (o.r() - .5) * o.jy : 0), z + sin(a) * k + (o.dz || 0)]; });

  // land with strata: ring is [x,z] points, d the depth, haze(y) how far a colour fades into the sky
  function land(s, ring, y0, d, r, B, sky, o = {}) {
    const n = ring.length, k = o.k || 1, nor = ring.map((_, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    const wob = ring.map(() => (r() - .5) * 16 * k), end = ring.map(() => .8 + r() * .42);
    // [share of depth, push outward, colour of the band below]
    const soil = mix(B.dark, B.edge, .35), a = mix(B.edge, B.dark, .42), b = mix(B.edge, B.dark, .16), c = mix(B.edge, '#1c0b18', .22), light = mix(B.edge, B.light, .4);
    const L = [[0, 0, B.light], [.03, 6, B.dark], [.1, 7, soil], [.15, -5, a], [.33, 1, light], [.36, -9, b], [.58, -5, a], [.61, -17, c], [.82, -22, b], [1, -52, 0]].filter((_, j) => !o.lite || [0, 2, 4, 5, 9].includes(j));
    const rings = L.map(([f, p], j) => ring.map((q, i) => { const h = (p + (f > .1 ? wob[i] * (j % 2 ? 1 : .55) : 0)) * k - (o.taper || 0) * f; return [q[0] + nor[i][0] * h, y0 - d * f * (f === 1 ? end[i] : f > .1 ? 1 + wob[i] * .006 : 1), q[1] + nor[i][1] * h]; }));
    const hz = f => clamp((o.haze || 0) + f * f * (o.fade ?? .6), 0, .92);
    s.stack(rings, L.slice(0, -1).map((q, j) => { const m = mix(q[2], sky, hz(L[j + 1][0])); return q[0] < .1 ? m : [m, mix(m, B.edge, .16), m, mix(m, B.light, .07)]; }), o.cap && mix(o.cap, sky, o.haze || 0));
    return nor;
  }
  function edgeRing(r) {
    const p = [], step = () => 34 + r() * 62; let lv = 20; const out = () => { if (r() < .55) lv = 5 + r() * 44; return clamp(lv + (r() - .5) * 9, 3, 52); };
    for (let z = -4; z < H; z += step()) p.push([W + out(), z]);
    for (let x = W + 6; x > 0; x -= step()) p.push([x, H + out()]);
    for (let z = H + 4; z > 0; z -= step()) p.push([-out(), z]);
    for (let x = -6; x < W; x += step()) p.push([x, -out()]);
    return p;
  }

  function paintHaze(a, b, r) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = a; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 34; i++) { const x = r() * 512, y = r() * 512, R = 50 + r() * 90; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (x + dx < -R || x + dx > 512 + R || y + dy < -R || y + dy > 512 + R) continue; const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R), k = i % 2 ? b : mix(a, '#ffffff', .4); g.addColorStop(0, k + '66'); g.addColorStop(1, k + '00'); c.fillStyle = g; c.fillRect(x + dx - R, y + dy - R, R * 2, R * 2); } }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); return t;
  }

  // ---------- pillars: footprint radius r, at most 108 tall ----------
  function pillar(s, biome, B, q, r, dip) {
    const { x, y: z, r: R } = q, tall = k => min(104, max(20, R * k * q.h)), base = mix(B.rock, B.dark, .12), d = mix(B.rock, B.edge, .55), l = mix(B.rock, B.light, .42);
    const rings = (n, list, j) => { const t = r() * 6, w = Array.from({ length: n }, () => 1 - r() * j); const f = Array.from({ length: n }, () => (r() - .5) * .5); return list.map(([k, y], m) => Array.from({ length: n }, (_, i) => { const a = t + (i + f[i]) / n * TAU, e = m === list.length - 1 ? R : R * k * w[i]; return [x + cos(a) * e, y * (1 + cos(a - dip) * k * .2), z + sin(a) * e]; })); };
    const prism = (px, pz, w, h, col, top, tip, lean = [0, 0], glow = 0) => { const t = r() * 2, a = ngon(6, x + px + lean[0], h, z + pz + lean[1], w * (tip ? .98 : .92), { turn: t }), b = ngon(6, x + px, 0, z + pz, w, { turn: t }), hi = [col, mix(col, d, .3), mix(col, l, .4)];
      if (tip) s.stack([ngon(6, x + px + lean[0] * 1.25, h + tip, z + pz + lean[1] * 1.25, w * .16, { turn: t }), a, b], [[top, mix(top, col, .45)], hi], top, [glow + .12, glow]); else s.stack([ngon(6, x + px, h, z + pz, w * .8, { turn: t }), a.map(p => [p[0], p[1] - 5, p[2]]), b], [l, hi], top); };
    if (biome === 'glasshollow') {
      s.stack(rings(10, [[.72, 13], [.9, 9], [1, 0]], .1), [mix(B.rock, B.light, .3), B.rock], mix(B.dark, B.light, .3));
      const h = tall(1.9), t = r() * 6; prism(0, 0, R * .43, h * .76, '#d98a9c', '#ffe9df', h * .24, [R * .06, 0], .1);
      for (let i = 0; i < 6; i++) { const a = t + i / 6 * TAU, f = i % 2 ? .62 : .36, w = R * (i % 2 ? .26 : .22); prism(cos(a) * R * .56, sin(a) * R * .56, w, h * f * (.85 + r() * .3), i % 3 ? '#c9708c' : '#e8a0a8', '#ffdcd4', h * .15, [cos(a) * R * .16, sin(a) * R * .16], .06); }
    } else if (biome === 'cinderyard') {
      const h = tall(1.75), t = r() * 6; s.stack([ngon(12, x, h * .56, z, R * .7), ngon(12, x, 0, z, R * .78)], ['#ff7a30'], '#ffb054', [.95]); s.stack([ngon(12, x, 3, z, R * .97), ngon(12, x, 0, z, R)], ['#d9502b'], '#d9502b', [.8]);
      prism(0, 0, R * .42, h, base, mix(B.rock, B.light, .5)); for (let i = 0; i < 6; i++) { const a = t + i / 6 * TAU; prism(cos(a) * R * .635, sin(a) * R * .635, R * .355, h * (.45 + (i * 5 % 6) * .075 + r() * .08), i % 2 ? mix(base, B.light, .1) : base, mix(B.rock, B.light, .5)); }
    } else {
      const h = tall(biome === 'rustfall' ? 1.6 : biome === 'palecap' ? 1.75 : 1.6), b = [base, mix(base, l, .25), mix(base, d, .35)];
      if (biome === 'rustfall') s.stack(rings(8, [[.62, h], [.76, h - 7], [.88, h * .74], [.74, h * .7], [.9, h * .44], [.8, h * .4], [.92, h * .14], [1, 0]], .16), [mix(B.light, '#fff4d8', .35), b, d, b.map(c => mix(c, B.ground, .28)), d, b, mix(base, d, .3)], mix(B.light, B.rock, .18));
      else {
        const ice = biome === 'palecap', cap = ice ? '#eef6f2' : '#86ab4c', c2 = ice ? '#c3dde0' : '#567a3a', c1 = ice ? '#ffffff' : '#b4cc6c', bb = ice ? ['#8fbcc6', '#b4d9dd', '#6f9fae', '#a3ccd3'] : b;
        const m = rings(8, [[.44, h + 3], [.68, h], [.8, h - 8], [.85, h * .76], [.76, h * .72], [.92, h * .4], [.84, h * .35], [1, 0]], .16); m[3].forEach((p, i) => { p[1] += (i % 3 - 1.4) * h * .09; p[1] = max(p[1], h * .56); });
        s.stack(m, [c1, cap, [cap, c2, cap], ice ? '#5f8f9f' : d, bb, ice ? '#5f8f9f' : d, bb], c1);
        if (!ice && r() < .4) for (let i = 0; i < 2; i++) { const a = r() * 6, k = R * .84, w = 5 + r() * 4; s.stack([ngon(5, x + cos(a) * k * .5, h + 11 + i * 2, z + sin(a) * k * .5, w * .4), ngon(5, x + cos(a) * k * .5, h + 7 + i * 2, z + sin(a) * k * .5, w), ngon(5, x + cos(a) * k * .5, h, z + sin(a) * k * .5, w * .3)], ['#e0654a', '#f3e2c0'], '#f08a68'); }
      }
    }
  }

  // ---------- props ----------
  const BONE = '#f3e2c0';
  // low props, under 14 tall. Each returns geometries centred on 0
  function low(biome, B, k, r) {
    const box = (w, h, d, c, o) => K.box(w, h, d, c, { bevel: 0, ...o }), tuft = (a, b, n = 5) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU + r(), e = i ? 5 : 0; return K.cone(2.6, 9 + r() * 4 - (i ? 2 : 0), i % 2 ? a : b, { seg: 4, at: [cos(t) * e, 4.5, sin(t) * e], rot: [sin(t) * (i ? .42 : 0), 0, -cos(t) * (i ? .42 : 0)] }); });
    const stones = (c, n = 3) => Array.from({ length: n }, (_, i) => K.rock(4 + r() * 5, c, { top: mix(c, B.light, .55), at: [(i - 1) * 11 + r() * 4, 2, r() * 14 - 7], rot: [r() * 6, r() * 6, 0], scale: [1.2, .8, 1] }));
    const seam = (c1, c2) => { const out = []; let x = -26, z = 0, a = r() - .5; for (let i = 0; i < 4; i++) { const L = 13 + r() * 8; a += (r() - .5) * 1.5; const at = y => [x + cos(a) * L / 2, y, z + sin(a) * L / 2]; out.push(box(L + 4, 1.4, 9 - i, '#2e161c', { bevel: 0, at: at(.7), rot: [0, -a, 0] }), box(L + 2, 2, 4.6 - i * .6, c1, { bevel: 0, at: at(1.2), rot: [0, -a, 0], glow: 1 }), box(L * .6, 2.4, 1.8, c2, { bevel: 0, at: at(1.4), rot: [0, -a, 0], glow: 1 })); x += cos(a) * L; z += sin(a) * L; } return out; };
    if (biome === 'rustfall') return k < .42 ? tuft('#a87437', '#c98f45') : k < .62 ? [K.tube([[-20, 2.6, 0], [0, 3.6, 2], [20, 2.4, 0]], 2.2, BONE, { steps: 4, seg: 5 }), [-12, -2, 8].map((x, i) => K.torus(9 - i, 1.7, BONE, { seg: 4, arc: PI, at: [x, 1, 1], rot: [0, PI / 2, 0] }))] : k < .8 ? [box(26, 3, 17, mix(B.rock, B.dark, .5), { at: [0, 3, 0], rot: [.12, 0, .14] }), K.cyl(5, 5, 4, '#c9a05a', { seg: 7, at: [2, 6, 1], rot: [.12, 0, .14] }), box(14, 3, 6, '#6b7f7a', { at: [15, 2, 10], rot: [0, .7, 0] })] : stones(B.rock);
    if (biome === 'mosswreck') return k < .5 ? tuft('#5d8440', '#a8c768') : k < .72 ? [[0, 0, 5], [10, 6, 4], [-8, 7, 3.6]].map(([x, z, w], i) => [K.cyl(1.6, 2, w * 1.4, '#f5e8cc', { seg: 5, at: [x, w * .7, z] }), K.cone(w * 1.3, w * 1.1, ['#ee8a6a', '#f5b84c', '#e0654a'][i], { seg: 7, at: [x, w * 1.8, z] })]) : k < .86 ? [box(30, 4, 20, '#8b907c', { top: '#a9b094', at: [0, 2, 0], rot: [0, .2, .05] }), box(13, 5, 12, '#7b806d', { top: '#86ab4c', at: [18, 2, 11], rot: [0, .8, .1] })] : stones(B.rock);
    if (biome === 'glasshollow') return k < .66 ? [[0, 0, 12, 0], [-7, 3, 9, .4], [7, 2, 10, -.4], [2, 8, 7, -.1]].map(([x, z, h, a], i) => K.cone(3.6, h, i % 2 ? '#c9708c' : '#f3a6ac', { top: '#fff0e6', seg: 5, flat: true, glow: .15, at: [x, h * .46, z], rot: [i === 3 ? .4 : 0, 0, a] })) : k < .84 ? [K.cyl(14, 16, 2, '#fbe0dc', { seg: 6, at: [0, 1, 0] }), K.cyl(7, 9, 3, '#ffffff', { seg: 5, at: [14, 1, 10] })] : stones(B.rock);
    if (biome === 'cinderyard') return k < .5 ? seam('#f0592b', '#ffc062') : k < .66 ? [K.cyl(7, 11, 7, B.rock, { seg: 7, flat: true, at: [0, 3.5, 0] }), K.cyl(4.6, 4.6, 1, '#ffb054', { seg: 7, glow: 1, at: [0, 7.4, 0] })] : k < .82 ? [6, 9, 5].map((h, i) => K.cyl(6, 6.4, h, B.rock, { top: mix(B.rock, B.light, .6), seg: 6, flat: true, at: [i * 10 - 10, h / 2, (i % 2) * 7] })) : stones(B.rock);
    return k < .4 ? [K.cyl(17, 19, 3, '#b8dde2', { top: '#ffffff', seg: 7, flat: true, at: [0, 1.5, 0], scale: [1.2, 1, .8] }), K.cyl(8, 9, 4, '#a3cfd7', { seg: 5, flat: true, at: [20, 2, 11] })] : k < .74 ? [K.ball(15, '#ffffff', { seg: 8, at: [0, -1, 0], scale: [1.25, .55, .8] }), K.ball(9, '#e8f3f1', { seg: 7, at: [15, -1, 6], scale: [1.2, .6, 1] })] : k < .88 ? [[0, 0, 12], [8, 4, 9], [-7, 4, 8]].map(([x, z, h]) => K.cone(3.8, h, '#8fc4cf', { top: '#f4ffff', seg: 5, flat: true, at: [x, h * .46, z], rot: [0, 0, -x * .04] })) : stones(B.rock);
  }
  // tall set pieces for the north, east and west rims, up to 150
  function tall(biome, B, kind, r, h = 115 + r() * 30) {
    const snow = biome === 'palecap', moss = biome === 'mosswreck', bark = { rustfall: '#7a4530', mosswreck: '#6b5138', glasshollow: '#9a5470', cinderyard: '#33201f', palecap: '#5f6e78' }[biome], rock = mix(B.rock, B.light, .12), top = snow ? '#ffffff' : moss ? '#86ab4c' : mix(B.rock, B.light, .6);
    if (kind === 'tree') { // dead tree, moss gives it leaves
      const e = r() * 6, tip = (a, k, y) => [cos(a) * k, y, sin(a) * k], g = [K.lathe([[13, 0], [8, h * .12], [6.5, h * .5], [3, h * .86]], bark, { seg: 7, flat: true, top: mix(bark, B.light, .3) })];
      for (let i = 0; i < 4; i++) { const a = e + i * 1.75, y = h * (.42 + i * .12), k = 40 - i * 5; g.push(K.tube([[0, y, 0], tip(a, k * .55, y + 8), tip(a + .2, k, y + 26)], 3.2, bark, { steps: 3, seg: 4 })); if (moss) g.push(K.rock(24 - i * 2, i % 2 ? '#6f9a45' : '#8db352', { top: '#b9d270', at: tip(a + .2, k * .8, y + 24), scale: [1.15, .7, 1] })); if (snow) g.push(K.rock(8, '#ffffff', { at: tip(a + .2, k * .8, y + 24), scale: [1.3, .5, 1] })); }
      if (moss) g.push(K.rock(30, '#8db352', { top: '#c3d97c', at: [0, h * .95, 0], scale: [1, .7, 1] })); return g;
    }
    if (kind === 'pine') return [K.cyl(5, 7, 26, bark, { seg: 6, at: [0, 13, 0] }), [0, 1, 2].map(i => [K.cone(36 - i * 9, h * .4, '#3f7377', { seg: 8, flat: true, at: [0, 34 + i * h * .23, 0] }), K.cone(27 - i * 7, h * .28, '#ffffff', { seg: 8, flat: true, at: [0, 34 + i * h * .23 + h * .075, 0], rot: [0, .2, 0] })])];
    if (kind === 'arch') { // broken arch, spans about 130 along x
      const c = biome === 'glasshollow' ? '#d98a9c' : rock, g = []; for (let i = 0; i < 9; i++) { if (i === 5) continue; const a = PI * (1 - i / 8), up = sin(a); g.push(K.box(i === 0 || i === 8 ? 28 : 24, 32, 26 + r() * 5, i % 2 ? c : mix(c, B.edge, .2), { top: i > 1 && i < 7 ? top : undefined, at: [cos(a) * 58, 14 + up * 92, r() * 5], rot: [r() * .1, r() * .2, a - PI / 2 * 0 + (i % 2 ? .08 : -.06)] })); } return g;
    }
    if (kind === 'post') return [K.box(12, h * .8, 12, bark, { at: [0, h * .4, 0], rot: [0, 0, .07] }), K.box(46, 9, 9, mix(bark, B.light, .18), { at: [9, h * .68, 0], rot: [0, 0, .07] }), K.box(9, 14, 9, '#ffd27a', { glow: .9, at: [27, h * .54, 0] }), K.cone(9, 7, '#4a3034', { seg: 4, at: [27, h * .54 + 11, 0], rot: [0, PI / 4, 0] }), K.rock(13, rock, { top, at: [0, 4, 0], scale: [1.4, .8, 1.1] }), snow && K.box(48, 5, 11, '#ffffff', { at: [9, h * .68 + 7, 0], rot: [0, 0, .07] })];
    if (kind === 'wreck') { // half-buried hull with bare ribs
      const p = snow ? '#7d6a62' : moss ? '#6f7f78' : biome === 'cinderyard' ? '#4b3a3e' : '#b3563a', g = [K.cyl(27, 21, 62, p, { seg: 9, flat: true, at: [-18, 26, 0], rot: [0, 0, 1.25], top: mix(p, B.light, .3) }), K.torus(27, 4.5, mix(p, '#1c0b18', .4), { seg: 9, at: [12, 34, 0], rot: [0, PI / 2 - .1, .3] }), K.cyl(18, 18, 3, '#2b1621', { seg: 9, at: [11, 34, 0], rot: [0, 0, 1.25] }), K.box(7, 58, 30, '#e8b04c', { at: [-42, 46, 0], rot: [0, 0, .5] })];
      for (let i = 0; i < 3; i++) g.push(K.torus(25 - i * 3, 3, mix(p, '#1c0b18', .25), { seg: 5, arc: PI * 1.05, at: [26 + i * 15, 10, 0], rot: [0, PI / 2, 0] })); if (snow || moss) g.push(K.rock(20, top, { detail: 1, at: [-20, 49, 0], scale: [1.4, .35, .9] })); return g;
    }
    // spires: rock needles, ice or glass
    const s = soup(), c = { glasshollow: '#d98a9c', palecap: '#9fcdd6' }[biome] || rock, t = { glasshollow: '#fff0e6', palecap: '#ffffff' }[biome] || mix(rock, B.light, .5);
    for (const [x, z, w, k, a] of [[0, 0, 19, 1, .05], [-24, 7, 13, .62, -.22], [23, 6, 14, .74, .2], [6, 17, 11, .4, .06]]) { const y = h * k, e = a * y, u = r() * 2; s.stack([ngon(6, x + e, y, z, 2, { turn: u }), ngon(6, x + e * .75, y * .74, z, w * .85, { turn: u }), ngon(6, x, 0, z, w, { turn: u })], [[t, mix(t, c, .4)], [c, mix(c, B.edge, .22), mix(c, t, .25)]], t, [.1, .04]); if (biome === 'cinderyard') s.stack([ngon(6, x + e * .42, y * .44, z, w * .97, { turn: u }), ngon(6, x + e * .36, y * .38, z, w, { turn: u })], ['#ff7a30'], 0, [1]); }
    return [s.geo()];
  }
  const TALL = { rustfall: ['tree', 'arch', 'post', 'wreck', 'tree'], mosswreck: ['tree', 'arch', 'wreck', 'tree', 'post'], glasshollow: ['spire', 'arch', 'spire', 'tree', 'spire'], cinderyard: ['spire', 'tree', 'arch', 'spire', 'wreck'], palecap: ['pine', 'spire', 'pine', 'wreck', 'post'] };

  // what hangs from the rim: roots, glass, lava or ice
  function hang(biome, B, x, z, nx, nz, r) {
    const L = 45 + r() * 95, y = -16 - r() * 12, o = 5; x += nx * o; z += nz * o;
    if (biome === 'palecap' || biome === 'glasshollow') return [0, 1, 2].map(i => { const h = L * [1, .6, .45][i] * .8, s = (i - (i > 1 ? 3 : 0)) * 13; return K.cone(6.5 - i, h, biome === 'palecap' ? '#e9fbfb' : '#ffd9d2', { top: biome === 'palecap' ? '#8fc4cf' : '#c9708c', seg: 5, flat: true, at: [x - nz * s, y - h / 2, z + nx * s], rot: [PI, 0, 0] }); });
    if (biome === 'cinderyard') return [K.tube([[x + nx * 3, -13, z + nz * 3], [x + nx * 6, -22, z + nz * 6], [x + nx * 6, -L * .6, z + nz * 6], [x + nx * 3, -L * 1.6, z + nz * 3]], 5 + r() * 3, '#ff7a30', { steps: 4, seg: 5, glow: 1, top: '#ffa040' })];
    const c = biome === 'mosswreck' ? '#4f7038' : '#6b3a2a', w = () => (r() - .5) * 22, g = [K.tube([[x - nx * 12, -6, z - nz * 12], [x + nx * 7, y, z + nz * 7], [x + w(), y - L * .55, z + nz * 9], [x + w(), y - L, z + nz * 5]], 3.4, c, { steps: 3, seg: 4 })];
    if (biome === 'mosswreck') g.push(K.rock(12, '#86ab4c', { top: '#b4cc6c', at: [x, -7, z], scale: [1.5, .8, 1.1] })); return g;
  }

  function build(biome, seed, map = Maps.build(biome, seed)) {
    const { rocks, pieces } = map;
    if (!BIOMES[biome]) biome = 'rustfall';
    if (biome === 'vault') return vault(seed, map);
    const B = BIOMES[biome], r = rngOf(hash('scene', biome, seed)), sky = mix(B.sky, B.sky2, biome === 'cinderyard' ? .62 : .35), group = new T.Group(), own = [], put = (g, o) => { own.push(g); const m = K.mesh(g, o); group.add(m); return m; };
    // slab: floor and cliffs
    const ring = edgeRing(r), cliff = soup(), nor = land(cliff, ring, 0, 260, r, B, sky);
    const fg = new T.BufferGeometry(), pos = [], uv = [], up = []; for (const [x, z] of ring) { pos.push(x, 0, z); up.push(0, 1, 0); uv.push((x + OUT) / (W + OUT * 2), 1 - (z + OUT) / (H + OUT * 2)); }
    fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.setIndex(T.ShapeUtils.triangulateShape(ring.map(p => new T.Vector2(p[0], p[1])), []).flatMap(t => [t[0], t[2], t[1]]));
    const ground = Floor.paint(biome, map, r, OUT), tex = new T.CanvasTexture(ground.canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; const fm = new T.MeshLambertMaterial({ map: tex }), fmesh = new T.Mesh(fg, fm); fmesh.receiveShadow = true; group.add(fmesh); own.push(tex, fm, fg);
    // pieces that broke off: steps down from the rim
    const blob = (x, z, R, k = .75) => { const n = 8 + fl(r() * 3), t = r() * 6; return Array.from({ length: n }, (_, i) => { const a = t + i / n * TAU, q = R * (.74 + r() * .3); return [x + cos(a) * q, z + sin(a) * q * k]; }); };
    for (let i = 2; i < ring.length; i += 4 + fl(r() * 5)) { const n = 1 + fl(r() * 3); let k = 26, y = -26 - r() * 30; for (let j = 0; j < n; j++) { const R = 46 - j * 9 + r() * 16; k += R * .75; land(cliff, blob(ring[i][0] + nor[i][0] * k, ring[i][1] + nor[i][1] * k, R, .85), y, 70 + r() * 70, r, B, sky, { k: .4, lite: true, cap: mix(B.ground, B.dark, .3 + j * .18), taper: 14, haze: clamp(-y / 420, 0, .5), fade: .5 }); k += R * .8; y -= 34 + r() * 34; } }
    put(cliff.geo(), { ink: 1.8, cast: false });
    const hung = []; for (let i = 0; i < ring.length; i += 3 + fl(r() * 3)) hung.push(hang(biome, B, ...ring[i], ...nor[i], r)); put(K.join(hung), { ink: 1.3, cast: false });
    // rock groups: the biggest stone leads, the rest lean on it. All layers of a map tilt the same way
    const dip = r() * TAU, TOP = { lone: [.85], pair: [1.05, .6], crag: [1.2, .72, .5], ridge: [.7, 1.15, .95, .55] }, stone = soup(), built = [];
    for (const p of pieces) { const q = rngOf(hash(fl(p.x), fl(p.y), seed)); if (TOP[p.k]) for (const o of p.solid) pillar(stone, biome, B, { ...o, h: TOP[p.k][o.part] }, q, dip); else built.push(K.moved(K.join(Pieces.make(p.k, B, q)), { at: [p.x, 0, p.y], rot: [0, p.yaw, 0], scale: [p.s, p.s, p.s * p.mz] })); }
    // the wall of rock behind the north rim, in 4 groups with gaps to see through
    const tl = TALL[biome], stand = (x, z, yaw, kind, s = 1) => built.push(K.moved(K.join(tall(biome, B, kind, r)), { at: [x, 0, z], rot: [0, yaw, 0], scale: [s, s, s] })), shift = r() * 90 - 45, first = fl(r() * 5);
    [300, 930, 1500, 2110].forEach((x0, i) => { x0 += shift + r() * 60 - 30; [[-96, 44, .8], [-18, 62, 1.5], [70, 50, 1.1], [132, 32, .6]].forEach(([dx, R, h]) => pillar(stone, biome, B, { x: x0 + (i % 2 ? -dx : dx), y: 4 + r() * 12, r: R, h }, r, dip)); stand(x0 + (i % 2 ? 190 : -190), 8 + r() * 10, (r() - .5) * .5, tl[(first + i) % 5]); });
    for (const [x, a] of [[4, 1], [W - 4, -1]]) for (const z of [330, 1020]) { const at = z + r() * 120 - 60, kind = tl[(first + (z > 500 ? 2 : 0) + (a > 0 ? 1 : 0)) % 5]; stand(x, at, a * PI / 2 + (r() - .5) * .3, kind, .75); for (const [d, R, h] of [[78, 36, 1], [118, 24, .7]]) pillar(stone, biome, B, { x: x - a * 14, y: at + d, r: R, h }, r, dip); }
    put(stone.geo(), { ink: 2 }); put(K.join(built), { ink: 1.7 });
    // low props gather at the foot of stones and where the map says something broke. Ways and the open middle stay bare
    const lows = [], drop = (x, z, k) => { if (x < 16 || z < 16 || x > W - 16 || z > H - 16 || ground.way(x, z) > .35 || rocks.some(q => Math.hypot(q.x - x, q.y - z) < q.r + 13)) return; const sz = .8 + r() * .45; lows.push(K.moved(K.join(low(biome, B, k, r)), { at: [x, 0, z], rot: [0, r() * TAU, 0], scale: [sz, min(sz, 1), sz] })); };
    for (const p of pieces) { const n = p.k === 'pine' || p.k === 'column' ? 1 : 3, a = r() * TAU, k = r(); for (let i = 0; i < n; i++) { const q = p.solid[fl(r() * p.solid.length)], u = a + (r() - .5) * 1.8, d = q.r + 18 + r() * 34; drop(q.x + cos(u) * d, q.y + sin(u) * d, i ? r() * .4 : k); } }
    for (const l of map.litter) for (let i = 0; i < l.n; i++) { const u = r() * TAU, d = l.s * Math.sqrt(r()); drop(l.x + cos(u) * d, l.y + sin(u) * d * .8, map.bits[i % map.bits.length]); }
    for (let i = 0; i < 9; i++) { const u = r(), e = i % 4, x = e < 2 ? 90 + u * (W - 180) : e === 2 ? 34 : W - 34, z = e < 2 ? (e ? 34 : H - 34) : 90 + u * (H - 180); for (let j = 0; j < 4; j++) drop(x + (r() - .5) * 110, z + (r() - .5) * 70, j ? r() * .4 : .95); }
    put(K.join(lows), { ink: 1.1 });
    // far islands in 4 depth layers, colours already faded so view fog is off for them
    const im = K.toon({ fog: false }), ik = K.ink(2, mix(mix(K.INK, B.edge, .5), sky, .5)); ik.fog = false; own.push(im, ik);
    const layers = [0, 1, 2, 3].map(j => {
      const s = soup(), extra = [], y0 = -150 - j * 165, haze = .2 + j * .15;
      for (let i = 0; i < 5; i++) {
        const side = (i + j) % 4, R = 70 + r() * 85, far = 190 + j * 80 + R * .6 + r() * 420, y = y0 - r() * 90, u = r();
        const x = side === 0 ? W + far : side === 1 ? -far : u * (W + 800) - 400, z = side === 2 ? -far * 1.1 : side === 3 ? H + 60 + far * .7 : u * (H + 500) - 350;
        land(s, blob(x, z, R), y, R * 1.25, r, B, sky, { lite: true, k: R / 110, cap: B.ground, taper: R * .55, haze, fade: .45 });
        if (R > 105) for (const g of [K.join(tall(biome, B, tl[(i + j) % 5], r, 100))]) { const c = g.attributes.color, q = new T.Color(sky); for (let v = 0; v < c.count; v++) c.setXYZ(v, lerp(c.getX(v), q.r, haze), lerp(c.getY(v), q.g, haze), lerp(c.getZ(v), q.b, haze)); extra.push(K.moved(g, { at: [x, y, z - R * .15], rot: [0, r() * 6, 0], scale: [.7, .7, .7] })); }
      }
      const g = K.smooth(K.join([s.geo(), ...extra])), q = new T.Group(); q.add(new T.Mesh(g, im), new T.Mesh(g, ik)); group.add(q); own.push(g); return q;
    });
    const ht = paintHaze(sky, B.sky2, r), hm = new T.MeshBasicMaterial({ map: ht, fog: false }), hg = new T.PlaneGeometry(9000, 9000).rotateX(-PI / 2), haze = new T.Mesh(hg, hm); haze.position.set(W / 2, -1050, H / 2); group.add(haze); own.push(ht, hm, hg);
    return { group, sky, fog: sky,
      update(t) { layers.forEach((q, i) => q.position.set(sin(t * .13 + i * 2) * 9, sin(t * .42 + i * 1.7) * 7, cos(t * .11 + i) * 6)); ht.offset.set(t * .0016 % 1, t * .0007 % 1); },
      dispose() { group.removeFromParent(); for (const q of own) q.dispose(); own.length = 0; } };
  }
  // ---------- the inside of a bank vault: a thick wall with lamps instead of a cliff, dark clockwork below instead of sky ----------
  function vault(seed, map) {
    const B = BIOMES.vault, r = rngOf(hash('scene', 'vault', seed)), sky = '#1d1430', group = new T.Group(), own = [], g = [], put = (q, o) => { own.push(q); group.add(K.mesh(q, o)); }, box = (w, h, d, c, x, y, z, o = {}) => K.box(w, h, d, c, { bevel: 0, at: [x, y, z], ...o });
    const S = '#6f647e', L = '#a497ad', D = '#3a2f49', BR = '#dba03a', BRL = '#ffdc84', CR = '#f3e3c3', TEAL = '#2f7f7e', IN = 24, { door, hole } = map;
    const ground = Floor.paint('vault', map, r, OUT), tex = new T.CanvasTexture(ground.canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const fm = new T.MeshLambertMaterial({ map: tex }), fg = new T.PlaneGeometry(W + OUT * 2, H + OUT * 2).rotateX(-PI / 2), floor = new T.Mesh(fg, fm); floor.position.set(W / 2, 0, H / 2); floor.receiveShadow = true; group.add(floor); own.push(tex, fm, fg);
    // north: a tall wall in bays of 300. A lamp between two pilasters, then something on the wall
    const HN = 122, HE = 62, HS = 24, bay = (x0, x1) => { const w = x1 - x0, x = (x0 + x1) / 2; g.push(box(w, HN, 90, S, x, HN / 2, IN - 45, { top: '#85799a' }), box(w, 16, 98, D, x, 8, IN - 45), box(w, 5, 97, BR, x, 20, IN - 45), box(w, 11, 104, L, x, HN + 3, IN - 45), box(w, 4, 14, BR, x, HN + 9, IN - 20), box(w, 6, 94, D, x, HN - 16, IN - 45)); };
    bay(-70, door.x - 116); bay(door.x + 116, W + 70);
    const post = (x, z, h, w = 34, d = 20) => g.push(box(w, h, d, L, x, h / 2, z, { top: '#c8bccb' }), box(w + 8, 18, d + 8, D, x, 9, z), box(w + 8, 9, d + 8, CR, x, h, z));
    const lamp = (x, y, z, s = 1) => g.push(K.cyl(5 * s, 9 * s, 9 * s, BR, { seg: 8, at: [x, y - 13 * s, z] }), K.ball(12 * s, '#ffdf94', { seg: 10, glow: 1, top: '#fff6d6', at: [x, y, z] }), K.cone(14 * s, 8 * s, BR, { seg: 8, top: BRL, at: [x, y + 13 * s, z] }));
    const WALL = [
      (x, z) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const q = (i * 7 + j * 5) % 11 === 3; g.push(box(27, 22, 5, q ? '#241a30' : (i + j) % 2 ? '#3c8b88' : TEAL, x + (i - 2.5) * 30, 38 + j * 25, z + 2, { top: q ? '#241a30' : '#55aaa1' }), box(q ? 20 : 8, q ? 8 : 5, 5, q ? '#ffcf4a' : BRL, x + (i - 2.5) * 30, 36 + j * 25 - (q ? 3 : 0), z + 5, q ? { glow: .4 } : {})); } }, // deposit boxes, 3 already emptied
      (x, z) => { for (const [d, w, h, c, a] of [[-58, 46, 58, CR, .05], [2, 54, 66, '#e8c98a', -.03], [62, 44, 56, CR, .07]]) g.push(box(w, h, 3, c, x + d, 66, z + 3, { rot: [0, 0, a] }), box(w * .76, 7, 3, '#cc5440', x + d, 66 + h * .34, z + 5, { rot: [0, 0, a] }), K.ball(w * .2, '#5a3a44', { seg: 8, at: [x + d, 64, z + 5], scale: [1, 1.1, .3] }), box(w * .62, 4, 3, '#5a3a44', x + d, 72, z + 6, { rot: [0, 0, a] }), box(w * .6, 4, 3, '#5a3a44', x + d, 66 - h * .34, z + 5, { rot: [0, 0, a] })); }, // wanted posters
      (x, z) => { for (const y of [44, 78]) g.push(K.cyl(9, 9, 236, y > 50 ? '#cc5440' : '#8b9aa6', { seg: 8, at: [x, y, z + 9], rot: [0, 0, PI / 2] }), [-76, 0, 76].map(d => K.cyl(13, 13, 9, D, { seg: 8, at: [x + d, y, z + 9], rot: [0, 0, PI / 2] }))); g.push(K.cyl(9, 9, 36, '#cc5440', { seg: 8, at: [x + 38, 61, z + 9] }), K.torus(17, 4, BR, { seg: 12, at: [x - 38, 78, z + 22] }), box(30, 4, 4, BRL, x - 38, 78, z + 22), box(4, 30, 4, BRL, x - 38, 78, z + 22), K.cyl(16, 16, 6, CR, { seg: 14, at: [x + 84, 62, z + 20], rot: [PI / 2, 0, 0] }), box(3, 13, 3, '#cc5440', x + 87, 65, z + 24, { rot: [0, 0, -.6] })); }, // pipes, a valve and a gauge
      (x, z) => { g.push(K.cyl(43, 43, 9, BR, { seg: 20, at: [x, 66, z + 4], rot: [PI / 2, 0, 0] }), K.cyl(36, 36, 11, CR, { seg: 20, at: [x, 66, z + 4], rot: [PI / 2, 0, 0] }), Array.from({ length: 12 }, (_, i) => box(3.4, i % 3 ? 6 : 11, 3, D, x + sin(i * PI / 6) * 28, 66 + cos(i * PI / 6) * 28, z + 10, { rot: [0, 0, -i * PI / 6] })), box(5, 25, 3, D, x + 7, 75, z + 12, { rot: [0, 0, -.7] }), box(4, 30, 3, '#cc5440', x - 11, 72, z + 13, { rot: [0, 0, 1] }), [-88, 88].map(d => [box(44, 62, 4, '#cc5440', x + d, 66, z + 2, { top: '#e0745a' }), box(44, 7, 5, BR, x + d, 98, z + 3), K.extrude([[0, 14], [12, 0], [0, -14], [-12, 0]], 4, BRL, { bevel: 0, at: [x + d, 66, z + 5] }), K.cone(20, 14, '#cc5440', { seg: 4, at: [x + d, 30, z + 2], rot: [PI, PI / 4, 0], scale: [1.5, 1, .2] })])); }, // the bank's clock and its banners
    ], first = fl(r() * 4);
    for (const l of map.lamps) if (!l.on && l.y === 0) { post(l.x - 34, IN + 4, HN - 8, 16, 14); post(l.x + 34, IN + 4, HN - 8, 16, 14); g.push(box(10, 8, 24, BR, l.x, 66, IN + 8)); lamp(l.x, 82, IN + 20, 1.15); }
    for (let i = 1; i < 8; i++) if (abs(i * 300 - door.x) > 190) WALL[(first + i) % 4](i * 300, IN);
    // the round door in its frame
    const dz = IN + 8, disc = (q, w, c, z, o = {}) => K.cyl(q, q, w, c, { seg: 28, rot: [PI / 2, 0, 0], at: [door.x, 86, z], ...o });
    g.push(box(240, 178, 100, S, door.x, 89, IN - 42, { top: '#85799a' }), box(256, 12, 112, L, door.x, 182, IN - 42), box(236, 5, 20, BR, door.x, 190, IN), box(250, 16, 108, D, door.x, 8, IN - 42), disc(93, 14, BR, dz, { top: BRL }), disc(84, 17, '#241a30', dz), disc(77, 30, TEAL, dz, { top: '#58b3a8' }), disc(60, 34, '#8b9aa6', dz, { top: '#c3d0d4' }), disc(53, 36, '#246463', dz, { top: TEAL }), disc(24, 44, '#8b9aa6', dz, { top: '#c3d0d4' }), K.torus(35, 5.5, BR, { seg: 20, at: [door.x, 86, dz + 28] }), disc(11, 60, CR, dz));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = door.x + cos(a) * 68, y = 86 + sin(a) * 68; g.push(K.cyl(5.5, 5.5, 8, BRL, { seg: 7, rot: [PI / 2, 0, 0], at: [x, y, dz + 16] })); if (i % 2) continue; g.push(K.cyl(4, 4, 34, BR, { seg: 6, at: [door.x + cos(a) * 24, 86 + sin(a) * 24, dz + 28], rot: [0, 0, a - PI / 2], top: BRL }), K.ball(7, '#cc5440', { seg: 8, at: [door.x + cos(a) * 44, 86 + sin(a) * 44, dz + 28] })); }
    for (const y of [54, 118]) g.push(box(40, 20, 22, D, door.x + 92, y, dz + 8), K.cyl(8, 8, 30, BR, { seg: 8, at: [door.x + 106, y, dz + 12] })); for (const s of [-1, 1]) lamp(door.x + s * 104, 150, IN + 20, 1.1);
    // sides and the low south wall. The camera looks over them
    const wall = (x0, x1, z0, z1, h) => g.push(box(x1 - x0, h, z1 - z0, S, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, { top: '#85799a' }), box(x1 - x0 + 8, 12, z1 - z0 + 8, D, (x0 + x1) / 2, 6, (z0 + z1) / 2), box(x1 - x0 + 10, 9, z1 - z0 + 10, L, (x0 + x1) / 2, h, (z0 + z1) / 2), box(max(6, x1 - x0 - 50), 3, max(6, z1 - z0 - 50), D, (x0 + x1) / 2, h + 5, (z0 + z1) / 2));
    for (const [x, s] of [[0, 1], [W, -1]]) {
      const a = min(x + s * IN, x - s * 70), b = max(x + s * IN, x - s * 70), cut = hole && hole.x === x ? [[-20, hole.y - 92], [hole.y + 92, H]] : [[-20, H]]; for (const [z0, z1] of cut) wall(a, b, z0, z1, HE);
      for (const l of map.lamps) if (!l.on && l.x === x) { g.push(box(26, HE + 14, 44, L, x + s * (IN - 6), HE / 2 + 7, l.y, { top: '#c8bccb' }), box(34, 7, 52, CR, x + s * (IN - 6), HE + 16, l.y)); lamp(x + s * (IN - 6), HE + 40, l.y, 1.1); }
      for (let z = 100; z < H; z += 300) if (!hole || hole.x !== x || abs(z - hole.y) > 130) g.push(box(5, 34, 96, TEAL, x + s * (IN + 1), 32, z, { top: '#55aaa1' }), [-34, 0, 34].map(d => box(5, 12, 12, BRL, x + s * (IN + 4), 32, z + d)));
    }
    wall(-70, door.x - 90, H - IN, H + 64, HS); wall(door.x + 90, W + 70, H - IN, H + 64, HS); g.push(box(180, 16, 60, '#8b9aa6', door.x, 8, H + 20, { top: '#a9b6bf' }), [-60, -20, 20, 60].map(d => box(20, 3, 62, '#d9a441', door.x + d, 17, H + 20, { rot: [0, .5, 0] })));
    for (const l of map.lamps) if (!l.on && l.y === H) { g.push(box(48, HS + 12, 40, L, l.x, HS / 2 + 6, H - IN + 12, { top: '#c8bccb' })); lamp(l.x, HS + 36, H - IN + 12); } for (const s of [-1, 1]) { g.push(K.box(44, 60, 96, D, { bevel: 4, top: '#6c6079', at: [door.x + s * 104, 30, H + 18] }), box(50, 7, 102, BR, door.x + s * 104, 56, H + 18), box(40, 7, 90, L, door.x + s * 104, 63, H + 18)); lamp(door.x + s * 104, 88, H - 6, 1.1); }
    for (const x of [-26, W + 26]) for (const z of [-6, H + 22]) g.push(K.box(104, z < 0 ? 150 : 70, 104, D, { bevel: 6, top: '#6c6079', at: [x, z < 0 ? 75 : 35, z] }), box(112, 8, 112, BR, x, z < 0 ? 140 : 60, z), box(92, 8, 92, L, x, z < 0 ? 153 : 73, z), K.cone(34, 20, TEAL, { seg: 4, top: '#58b3a8', rot: [0, PI / 4, 0], at: [x, z < 0 ? 166 : 86, z] }));
    if (hole) { const s = hole.x ? 1 : -1, x = hole.x; // dug from outside: broken blocks, props and earth
      g.push(box(240, 10, 200, '#4a2f2c', x + s * 60, -4, hole.y)); for (const d of [-1, 1]) { for (let i = 0; i < 5; i++) g.push(box(30 + r() * 18, 26 + r() * 16, 28 + r() * 14, i % 2 ? S : L, x + s * (i * 24 - 26), 14 + (i % 2) * 18, hole.y + d * (84 + r() * 12), { rot: [r() - .5, r() * 3, r() - .5] })); g.push(box(13, 96, 13, '#8a4a34', x + s * 6, 48, hole.y + d * 70, { top: '#bd7448', rot: [d * .05, 0, 0] })); } g.push(box(17, 13, 176, '#bd7448', x + s * 6, 98, hole.y)); lamp(x - s * 6, 72, hole.y + 40, .8);
      for (let i = 0; i < 9; i++) g.push(K.rock(16 + r() * 16, i % 3 ? '#7a4f3c' : S, { top: '#a8744f', at: [x + s * (r() * 130 - 30), 0, hole.y + (r() - .5) * 190], scale: [1.3, .5, 1], rot: [0, r() * 6, 0] })); }
    for (const p of map.pieces) { const q = rngOf(hash(fl(p.x), fl(p.y), seed)); g.push(K.moved(K.join(Pieces.make(p.k, B, q)), { at: [p.x, 0, p.y], rot: [0, p.yaw, 0], scale: [p.s, p.s, p.s * p.mz] })); }
    put(K.join(g), { ink: 1.7 });
    // loose gold beside the big heaps
    const low = []; for (const l of map.litter) for (let i = 0; i < l.n; i++) { const a = i * 2.4 + r(), d = l.s * (.35 + .65 * Math.sqrt((i + 1) / l.n)), x = l.x + cos(a) * d, z = l.y + sin(a) * d * .8, k = r(); if (x < 60 || z < 60 || x > W - 60 || z > H - 60 || map.rocks.some(q => Math.hypot(q.x - x, q.y - z) < q.r + 12)) continue; low.push(k < .5 ? Array.from({ length: 2 + fl(r() * 4) }, (_, j) => K.cyl(7, 7, 3.4, j % 2 ? '#f0b13c' : '#ffd45c', { seg: 9, at: [x + r() * 2, 2 + j * 3.4, z + r() * 2] })) : k < .85 ? [Pieces.bar(x, 0, z, r() * 3), k > .7 ? Pieces.bar(x + 4, 7.4, z, r() * 3) : 0] : K.rock(6, k > .92 ? '#e8573f' : '#43cfc0', { glow: .3, at: [x, 4, z] })); } if (low.length) put(K.join(low), { ink: 1.1 });
    // the lock's clockwork, far down in the dark round the vault
    const gm = K.toon({ fog: false }), dim = c => mix(c, sky, .62), gear = (R, n, c) => { const p = Array.from({ length: n * 4 }, (_, i) => { const a = i / n / 4 * TAU, q = i % 4 < 2 ? R : R * .86; return [cos(a) * q, sin(a) * q]; }); return K.join([K.extrude(p, 26, dim(c), { bevel: 0, rot: [PI / 2, 0, 0] }), K.cyl(R * .66, R * .66, 34, dim('#4b4059'), { seg: 24 }), [0, 1, 2].map(i => box(R * 1.3, 40, R * .13, dim(c), 0, 0, 0, { rot: [0, i * PI / 3, 0] })), K.cyl(R * .17, R * .17, 60, dim(BR), { seg: 12 })]); };
    own.push(gm); const gears = [[-230, 260, 260, 18, BR], [-330, 900, 330, 24, '#8b9aa6'], [W + 250, 420, 300, 20, '#8b9aa6'], [W + 290, 1080, 270, 18, BR], [330, H + 330, 290, 20, '#8b9aa6'], [860, H + 380, 260, 18, BR], [1560, H + 350, 300, 22, '#8b9aa6'], [2120, H + 330, 250, 18, BR], [500, -330, 280, 20, '#8b9aa6'], [1720, -340, 300, 20, BR]].map(([x, z, R, n, c], i) => { const q = gear(R, n, c), m = new T.Mesh(q, gm); own.push(q); m.position.set(x, -230 - i % 3 * 60, z); m.w = (i % 2 ? -1 : 1) * 26 / R; group.add(m); return m; });
    return { group, sky, fog: sky, update(t) { for (const m of gears) m.rotation.y = t * m.w; }, dispose() { group.removeFromParent(); for (const q of own) q.dispose(); own.length = 0; } };
  }
  return { build, soup };
})();
