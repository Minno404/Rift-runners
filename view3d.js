'use strict';
// Draws the run in 3D from Core's plain state. One global: View3. When WebGL is missing, View3.ok stays false and Core draws with Art.
const View3 = (() => {
  const T = window.THREE, V = { ok: false }, PITCH = 52 * Math.PI / 180, FOV = 30, H = 22; // H = height that shots fly at
  if (!T) return V;
  let R, S, cam, sun, hemi, place = null, st = new Map(), W = 1, Hh = 1, flat, bubble, tick = 0, level = 0, base = 2, times = [], prev = 0, first = 0, steady = false;
  const v = new T.Vector3(), rgb = (h, a) => { const c = new T.Color(h); return [c.r, c.g, c.b, a]; };
  const ELC = Object.fromEntries(Object.entries(ELEMENTS).map(([k, e]) => [k, rgb(e.color, 1)])); ELC[''] = rgb('#ffe9a8', 1);
  const WHITE = [1, 1, 1, .8], COLD = rgb('#9fe6ff', .38), CHILL = rgb('#9fe6ff', .16), HOT = rgb('#ff8a2b', .3), bitCol = {}, tint = (c, a) => bitCol[c + a] ||= rgb(c, a);
  const FIRE = ['#fff6cf', '#ffd84a', '#ffa126', '#b8743c', '#7d5560', '#5f4a5a'], STEEL = ['#fffdf0', '#ffe27a']; // fire runs from white heat to plum smoke
  const KICK = { blaster: [.7, .7], shotgun: [1.35, 1.6], rail: [1.4, 1.5], rocket: [1.2, 1.4], flame: [.55, .35], blade: [.5, .8], cannon: [1.7, 2.1], swarm: [.9, .8] }; // [muzzle flash, recoil]
  const FX = ['puff', 'pow', 'chunk', 'blade', 'cannonball', 'hornet'], marks = []; // marks = scorched floor {x, y, r, t}

  // ---------- small shared models ----------
  function defs() {
    const K = Kit;
    K.def('bolt', () => ({ cap: 260, ink: .9, shadow: false, parts: { a: { geo: K.rock(1, '#ffffff', { detail: 0, glow: 1, scale: [13, 4, 4] }) } } }));
    K.def('missile', () => ({ cap: 60, parts: { a: { geo: K.join([K.cyl(4.5, 4.5, 16, '#f1e4c8', { rot: [0, 0, -Math.PI / 2] }), K.cone(4.6, 9, '#e8482f', { at: [12, 0, 0], rot: [0, 0, -Math.PI / 2] }), K.box(6, 13, 1.6, '#2b1621', { at: [-7, 0, 0] }), K.box(6, 1.6, 13, '#2b1621', { at: [-7, 0, 0] }), K.cone(3.6, 13, '#ffd23f', { at: [-15, 0, 0], rot: [0, 0, Math.PI / 2], glow: 1 })]) } } }));
    // enemy bullets: coral ball with a pale core that always faces the camera
    const orb = (r, c) => ({ cap: 260, ink: 1.8, parts: { a: { geo: K.join([K.ball(r, c, { glow: 1, seg: 10 }), K.ball(r * .62, '#fff4e2', { glow: 1, seg: 8, at: [0, Math.sin(PITCH) * r * .5, Math.cos(PITCH) * r * .5] })]) } } });
    K.def('gold', () => ({ cap: 14, parts: { a: { geo: K.join([K.cyl(15, 18, 7, '#c98a1c', { at: [0, 3.5, 0], seg: 10 }), K.cyl(9, 12, 6, '#ffcf3f', { at: [2, 10, 0], seg: 9 }), K.cyl(5.5, 5.5, 3, '#fff0a8', { at: [-5, 14, 3], rot: [.5, 0, .3], seg: 9, glow: 1 })]) } }, pose() {} }));
    K.def('orb', () => orb(8.5, '#f03a2a')); K.def('orb2', () => orb(11, '#d81f3c'));
    K.def('spike', () => ({ cap: 160, ink: 1.6, parts: { a: { geo: K.join([K.cone(5.5, 24, '#f03a2a', { rot: [0, 0, -Math.PI / 2], glow: 1, seg: 6 }), K.ball(3.2, '#fff4e2', { glow: 1, at: [-6, 3, 2.2], seg: 8 })]) } } }));
    K.def('bit', () => ({ cap: 420, ink: 0, shadow: false, parts: { a: { geo: K.box(1, 1, 1, '#ffffff', { bevel: 0, glow: 1 }) } } }));
    K.def('flash', () => ({ cap: 8, ink: 0, shadow: false, parts: { a: { geo: K.join([K.rock(9, '#fff6cf', { glow: 1, scale: [1.7, .7, .7] }), K.rock(9, '#ffd76a', { glow: 1, scale: [.6, 1.4, .5] }), K.rock(9, '#ffd76a', { glow: 1, scale: [.6, .5, 1.4] })]) } } }));
    const star = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 9 + (i * 7 % 5) : 26 + (i * 11 % 9); star.push([Math.cos(a) * r, Math.sin(a) * r]); }
    K.def('rift', () => ({ cap: 40, ink: 0, shadow: false, parts: { a: { geo: K.join([K.extrude(star, 1, '#2b1621', { rot: [Math.PI / 2, 0, 0], bevel: 0, scale: [1.25, 1.25, 1], at: [0, .6, 0], glow: 1 }), K.extrude(star, 1, '#ff6a4d', { rot: [Math.PI / 2, 0, 0], bevel: 0, at: [0, 1.4, 0], glow: 1 }), K.extrude(star, 1, '#fff1d6', { rot: [Math.PI / 2, 0, 0], bevel: 0, scale: [.5, .5, 1], at: [0, 2.2, 0], glow: 1 })]) } } }));
    K.def('stand', () => ({ cap: 1, parts: { a: { geo: K.join([K.cyl(58, 62, 8, '#8a5236', { seg: 28, at: [0, 4, 0], top: '#b0713f' }), K.cyl(52, 52, 5, '#f9b92f', { seg: 28, at: [0, 10.5, 0], top: '#ffdf86' })]) } } }));
    K.def('puff', () => ({ cap: 80, ink: 1.5, shadow: false, parts: { a: { geo: K.rock(10, '#8c6a72', { detail: 1, top: '#fff4e0' }) } } }));
    K.def('chunk', () => ({ cap: 80, ink: 1.3, shadow: false, parts: { a: { geo: K.rock(7, '#7a6478', { scale: [1.2, .85, 1], top: '#ffffff' }) } } }));
    const burst = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = i % 2 ? 9 : i % 4 ? 17 : 25; return [Math.cos(a) * r, Math.sin(a) * r]; });
    K.def('pow', () => ({ cap: 24, ink: 1.6, shadow: false, parts: { a: { geo: K.extrude(burst, 2, '#ffffff', { rot: [-PITCH, 0, 0], bevel: 0, glow: 1 }) } } })); // a flat star that faces the camera
    const saw = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU, r = i % 2 ? 12 : 18; return [Math.cos(a + (i % 2 ? 0 : .16)) * r, Math.sin(a + (i % 2 ? 0 : .16)) * r]; });
    K.def('blade', () => ({ cap: 30, ink: 1.6, shadow: false, parts: { a: { geo: K.join([K.extrude(saw, 4, '#e6eef0', { rot: [Math.PI / 2, 0, 0], bevel: 0, glow: .5 }), K.cyl(8.5, 8.5, 5.5, '#8a9aa6', { seg: 10 }), K.cyl(4, 4, 7.5, '#f9b92f', { seg: 8, glow: .5 }), K.box(5, 6.2, 2, '#2b1621', { at: [6, 0, 0], bevel: 0 })]) } } }));
    K.def('cannonball', () => ({ cap: 30, ink: 1.7, parts: { a: { geo: K.join([K.ball(11.5, '#4b4553', { seg: 12, top: '#8d8796' }), K.torus(11, 1.9, '#c98a1c', { seg: 14 }), ...[0, 1, 2, 3].map(i => K.ball(2.6, '#ffcf3f', { seg: 6, at: [Math.cos(i * TAU / 4 + .4) * 6, Math.sin(i * TAU / 4 + .4) * 6, i % 2 ? 9 : -9] }))]) } } }));
    K.def('hornet', () => ({ cap: 70, ink: 1.3, shadow: false, parts: { a: { geo: K.join([[-6, -2, 2].map((x, i) => K.cyl(3.6, 3.6, 4, i % 2 ? '#2b1621' : '#ffcf3f', { seg: 8, at: [x, 0, 0], rot: [0, 0, -Math.PI / 2], glow: .4 })), K.cone(3.8, 7, '#fff1d6', { seg: 8, at: [7.5, 0, 0], rot: [0, 0, -Math.PI / 2], glow: .4 }), K.box(4, 1, 12, '#fff1d6', { bevel: 0, at: [-5, 1, 0], glow: .4 })]) } } }));
    K.def('blob', () => ({ cap: 70, ink: 0, shadow: false, parts: { a: { geo: K.cyl(1, 1, .6, '#ffffff', { glow: 1, seg: 14 }) } } }));
  }

  V.init = cv => {
    if (window.NO3D) return;
    try {
      R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { return; }
    base = Math.min(window.devicePixelRatio || 1, 3);
    R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; // see shade() R.shadowMap.type = T.PCFShadowMap;
    S = new T.Scene(); Kit.reset(S); defs();
    cam = new T.PerspectiveCamera(FOV, 2, 60, 7000);
    hemi = new T.HemisphereLight('#fff4e0', '#8a6a78', 1.5); sun = new T.DirectionalLight('#fff0d0', 2.6);
    sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0012; sun.shadow.normalBias = 1.5;
    const c = sun.shadow.camera; c.left = -820; c.right = 820; c.top = 640; c.bottom = -640; c.near = 100; c.far = 2200;
    S.add(hemi, sun, sun.target);
    // every see-through floor shape in one draw call: a ring whose hole can close, so it also makes discs
    const N = 110, rg = new T.RingGeometry(.5, 1, 30).rotateX(-Math.PI / 2), fm = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const tintA = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), hole = new T.InstancedBufferAttribute(new Float32Array(N), 1); tintA.setUsage(T.DynamicDrawUsage); hole.setUsage(T.DynamicDrawUsage); rg.setAttribute('tint', tintA); rg.setAttribute('hole', hole);
    fm.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; attribute float hole; varying vec4 vTint;').replace('#include <begin_vertex>', 'vTint = tint; vec3 transformed = length(position) < .75 ? position * 2. * hole : position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;').replace('#include <color_fragment>', 'diffuseColor = vTint;');
    };
    flat = new T.InstancedMesh(rg, fm, N); flat.instanceMatrix.setUsage(T.DynamicDrawUsage); flat.frustumCulled = false; flat.renderOrder = 2; flat.count = 0; S.add(flat);
    bubble = new T.Mesh(new T.SphereGeometry(38, 20, 14), new T.MeshBasicMaterial({ color: '#d8f8ff', transparent: true, opacity: .28, depthWrite: false })); bubble.renderOrder = 3; bubble.visible = false; S.add(bubble);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); V.ok = false; }); cv.addEventListener('webglcontextrestored', () => { V.ok = true; });
    V.ok = true; try { level = clamp((+localStorage.getItem('riftrunners.q') || 0) - 1, 0, 2); sun.castShadow = level < 2; } catch (e) { level = 0; }
  };
  V.resize = (w, h) => {
    W = w; Hh = h; if (!R) return;
    R.setPixelRatio(Math.max(Math.min(base, 1.25), base * [1, .75, .75, .55][level])); R.setSize(w, h, false);
    cam.clearViewOffset(); shifted = 0; cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  let home = null;
  function light(o = {}) { sun.color.set(o.sun || '#fff0d0'); sun.intensity = o.power || 2.6; hemi.color.set(o.sky || '#fff4e0'); hemi.groundColor.set(o.ground || '#8a6a78'); hemi.intensity = o.fill || 1.5; }
  function swap(p) { if (place) S.remove(place.group); place = p; S.add(p.group); st.clear(); marks.length = 0; }
  let homeId = '';
  V.campScene = (id = 'camp') => {
    if (!V.ok || (place && place === home && homeId === id)) return;
    if (place && place !== home) place.dispose();
    if (home && homeId !== id) { if (place === home) { S.remove(home.group); place = null; } home.dispose(); home = null; }
    homeId = id; swap(home ||= Camp3.build(id)); light(home.light); S.background = new T.Color(home.sky); S.fog = new T.Fog(home.fog, 1500, 3600); V.dark = rgb(home.dark, 1);
  };
  // the home camp: hunter, placed decorations and the piece in hand
  V.camp = (me, items, hold, c, t, dt, stand) => {
    tick++; measure(); aim(c.x, c.y, c.zoom, c.pitch, c.shift, c.h); if (place) place.update(t, dt);
    Kit.begin(); flat.count = 0; bubble.visible = false;
    ringAt(me.x, me.y, 25, '#fff1d6', .55); hunter(me, 'me', dt, t); pet(me.pet, dt, t);
    items.forEach((o, i) => { Kit.put('deco:' + o.k, { x: o.x, z: o.y, yaw: -o.r * Math.PI / 4, t: t + i, e: { id: i } }); if (level >= 1 && !DECOS[o.k].flat) blob(o.x, o.y, DECOS[o.k].r); });
    if (stand) { const s = DECOS[stand.k].r, k = clamp(34 / s, .8, 1.5); Kit.put('stand', { x: stand.x, z: stand.y }); Kit.put('deco:' + stand.k, { x: stand.x, y: 13, z: stand.y, yaw: t * .7, s: k, t, e: { id: 98 } }); }
    if (hold) { Kit.put('deco:' + hold.k, { x: hold.x, y: 6 + Math.sin(t * 5) * 3, z: hold.y, yaw: -hold.r * Math.PI / 4, t, e: { id: 99 } }); ringAt(hold.x, hold.y, DECOS[hold.k].r + 14, hold.ok ? '#1c8c86' : '#e8282f', 1); }
    Kit.end(); shade(false); R.render(S, cam);
  };
  // Draws one model into a small picture for the menus: soft light, no lines on the parts, one even line round the whole shape. The next frame paints over the corner that it used.
  let eye, soft;
  V.shot = (key, o = {}) => {
    if (!V.ok || !S.fog) return null;
    const px = Math.min(o.px || 150, Hh, W), k = R.getPixelRatio(), Z = -30000, box = new T.Box3(), sh = sun.shadow, sc = sh.camera;
    if (!soft) { // 3 tones like the game, with soft steps between them
      const a = new Uint8Array(256), e = (x, y) => T.MathUtils.smoothstep(x, y - .07, y + .07); for (let i = 0; i < 64; i++) a.set([0, 1, 2].map(() => 104 + 76 * e(i / 63, .42) + 75 * e(i / 63, .72)).concat(255), i * 4);
      const g = new T.DataTexture(a, 64, 1); g.minFilter = g.magFilter = T.LinearFilter; g.needsUpdate = true; soft = Kit.toon({ gradientMap: g });
    }
    Kit.begin(); if (!Kit.put(key, { x: 0, z: Z, yaw: o.yaw ?? .35, t: 0, e: o.e || {} })) return null; Kit.end();
    const parts = Kit.models[key].list, was = [S.background, S.fog.near, S.fog.far, sun.intensity, hemi.intensity, R.shadowMap.enabled, sun.castShadow, sc.right, sc.top, sh.bias, sh.normalBias, sh.radius], tint = [sun.color, hemi.color, hemi.groundColor].map(c => [c, c.clone()]), own = parts.map(q => [q.a.material, q.a.receiveShadow, q.a.castShadow]), seen = place && place.group.visible;
    for (const q of parts) { q.a.computeBoundingBox(); box.union(q.a.boundingBox); q.a.material = soft; q.a.receiveShadow = q.a.castShadow = true; if (q.b) q.b.visible = false; }
    if (o.from) box.min.y = lerp(box.min.y, box.max.y, o.from); // cut the legs off for a bust
    const c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()), r = o.from ? s.y * .56 : Math.max(s.x, s.y * .91 + s.z * .42) * .53;
    eye ||= new T.OrthographicCamera(-1, 1, 1, -1, 1, 3000); eye.left = eye.bottom = -r; eye.right = eye.top = r; eye.updateProjectionMatrix();
    eye.position.set(c.x, c.y + 420, c.z + 900); eye.lookAt(c); eye.updateMatrixWorld();
    S.fog.near = 1e6; S.fog.far = 2e6; if (place) place.group.visible = false; flat.visible = false; bubble.visible = false;
    light({ sun: '#fff0d8', power: 2.7, sky: '#fff2dc', ground: '#a8887c', fill: 1.35 });
    const lens = (w, h) => { sc.left = -w; sc.right = w; sc.top = h; sc.bottom = -h; sc.updateProjectionMatrix(); }; lens(r * 1.7, r * 1.7); sh.bias = -.0004; sh.normalBias = .4; sh.radius = 5; R.shadowMap.enabled = sun.castShadow = R.shadowMap.needsUpdate = true; shaded = null;
    sun.target.position.copy(c); sun.position.set(c.x - 420, c.y + 900, c.z + 700); sun.target.updateMatrixWorld();
    // drawn large, then made small, so every edge is smooth
    const n = Math.floor(px * Math.min(k, 2)), m = Math.max(n, Math.min(n * 2, 640, R.domElement.width, R.domElement.height)), sheet = z => { const cv = document.createElement('canvas'); cv.width = cv.height = z; return [cv, cv.getContext('2d', { willReadFrequently: true })]; }, [pic, c2] = sheet(m);
    R.setViewport(0, 0, m / k, m / k); R.setScissor(0, 0, m / k, m / k); R.setScissorTest(true);
    // once on black and once on white: the difference is the see-through part
    const snap = col => { S.background = new T.Color(col); R.render(S, eye); c2.drawImage(R.domElement, 0, R.domElement.height - m, m, m, 0, 0, m, m); return c2.getImageData(0, 0, m, m); };
    const w = snap('#ffffff').data, d = snap('#000000'), b = d.data;
    for (let i = 0; i < b.length; i += 4) { // printed on paper: a little less colour, warmer whites
      const a = 255 - (w[i + 1] - b[i + 1]); b[i + 3] = a; if (!a) continue; const f = 255 / a, x = b[i] * f, y = b[i + 1] * f, z = b[i + 2] * f, l = (x * .3 + y * .59 + z * .11) * .13; b[i] = x * .87 + l; b[i + 1] = (y * .87 + l) * .97; b[i + 2] = (z * .87 + l) * .9;
    }
    c2.putImageData(d, 0, 0);
    // every picture fills its square the same way, whatever shape the model has
    let x0 = m, y0 = m, x1 = 0, y1 = 0; for (let y = 0, i = 3; y < m; y++) for (let x = 0; x < m; x++, i += 4) if (b[i] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const z = o.from || x1 < x0 ? m : Math.max(x1 - x0, y1 - y0) / .9, zx = z === m ? 0 : (x0 + x1 - z) / 2, zy = z === m ? 0 : (y0 + y1 - z) / 2;
    // the line: the shape in ink, spread evenly to all sides, behind the picture. Small gaps inside the shape get none
    const [ink, ci] = sheet(m), [cut, cc] = sheet(m), wide = Math.max(z * .016, 1.3 * z / n); cc.drawImage(pic, 0, 0); cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#33201f'; cc.fillRect(0, 0, m, m);
    for (let i = 0; i < 28; i++) ci.drawImage(cut, Math.cos(i / 28 * TAU) * wide, Math.sin(i / 28 * TAU) * wide);
    const di = ci.getImageData(0, 0, m, m), mark = new Uint8Array(m * m), todo = new Int32Array(m * m);
    for (let i = 0; i < m * m; i++) if (!mark[i] && b[i * 4 + 3] < 250) { let e = 1; todo[0] = i; mark[i] = 1; for (let q = 0; q < e; q++) { const p = todo[q], x = p % m; for (const u of [x ? p - 1 : -1, x < m - 1 ? p + 1 : -1, p - m, p + m]) if (u >= 0 && u < m * m && !mark[u] && b[u * 4 + 3] < 250) { mark[u] = 1; todo[e++] = u; } } if (e < m * m * .012) for (let q = 0; q < e; q++) di.data[todo[q] * 4 + 3] = 0; }
    ci.putImageData(di, 0, 0); ci.drawImage(pic, 0, 0);
    const [cv, out] = sheet(n); out.imageSmoothingQuality = 'high'; out.drawImage(ink, zx, zy, z, z, 0, 0, n, n);
    R.setScissorTest(false); R.setViewport(0, 0, W, Hh); [S.background, S.fog.near, S.fog.far, sun.intensity, hemi.intensity, R.shadowMap.enabled, sun.castShadow, , , sh.bias, sh.normalBias, sh.radius] = was; lens(was[7], was[8]); for (const [a, q] of tint) a.copy(q); parts.forEach((q, i) => { [q.a.material, q.a.receiveShadow, q.a.castShadow] = own[i]; }); flat.visible = true; if (place) place.group.visible = seen;
    Kit.begin(); Kit.end(); return cv;
  };
  let near2;
  // called when a run enters a new district
  V.district = (biome, seed, map) => {
    if (!V.ok) return;
    if (place && place !== home) place.dispose();
    swap(Scene3.build(biome, seed, map)); light();
    S.background = new T.Color(place.sky); S.fog = new T.Fog(place.fog, 1500, 3600);
    V.dark = rgb(BIOMES[biome].dark, 1);
    V.warm();
  };
  // builds every regular model now, so the first wave does not stutter
  V.warm = base => {
    if (!V.ok) return; if (base) V.campScene(Meta.P.base);
    Kit.begin(); for (const k of [...Object.keys(ENEMIES).map(t => 'foe:' + t), 'elite:1', 'elite:2', 'elite:3', 'elite:4', 'guard', 'shard', 'shardbig', 'bolt', 'missile', 'orb', 'orb2', 'spike', 'bit', 'flash', 'rift', 'gold', ...FX, ...Haz.KEYS]) Kit.put(k, { x: 0, y: -4000, z: 0 });
    // enemy bullets are drawn as if 80 units nearer to the camera, so fire and smoke cannot cover them
    near2 ||= [Kit.toon({ polygonOffset: true, polygonOffsetUnits: -38000 }), Object.assign(Kit.ink(1.8), { polygonOffset: true, polygonOffsetUnits: -38000 })];
    for (const k of ['orb', 'orb2', 'spike']) for (const q of Kit.models[k].list) { q.a.material = near2[0]; q.b.material = near2[1]; }
    Kit.end(); aim(WORLD.w / 2, WORLD.h / 2); R.render(S, cam);
  };
  // builds one model ahead of time and sends it to the graphics chip: a boss takes long enough to make an older phone skip
  V.ready = key => { if (!V.ok || Kit.models[key]) return; Kit.begin(); Kit.put(key, { x: 0, y: -4000, z: 0 }); Kit.end(); R.render(S, cam); };
  // shift moves the picture left by that part of the screen, so a panel can cover the right side
  let shifted = 0;
  function aim(x, z, zoom = 1, pitch = PITCH, shift = 0, h = 16) {
    const d = zoom * VIEW_H / 2 / Math.tan(FOV * Math.PI / 360);
    if (shift !== shifted) { shifted = shift; if (shift) cam.setViewOffset(W, Hh, shift * W, 0, W, Hh); else cam.clearViewOffset(); }
    cam.position.set(x, h + Math.sin(pitch) * d, z + Math.cos(pitch) * d); cam.lookAt(x, h, z); cam.updateMatrixWorld();
    // whole-step moves keep shadow edges still
    const sx = Math.round(x / 8) * 8, sz = Math.round(z / 8) * 8; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 420, 900, sz - 260); sun.target.updateMatrixWorld();
  }
  V.project = (x, y, h = 0) => { v.set(x, h, y).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * Hh }; };
  V.unproject = (sx, sy, h = H) => { v.set(sx / W * 2 - 1, 1 - sy / Hh * 2, .5).unproject(cam).sub(cam.position); const k = (h - cam.position.y) / v.y; return { x: cam.position.x + v.x * k, y: cam.position.z + v.z * k }; };

  const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
  // remembers per figure what the game state does not hold: walk phase, smoothed turn
  function mind(id, o, dt) {
    let q = st.get(id); if (!q) st.set(id, q = { x: o.x, y: o.y, walk: Math.random() * 9, yaw: null, sp: 0, v: 0, a: 0, leg: 0 });
    const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy); q.x = o.x; q.y = o.y; q.seen = tick;
    if (d < 90) { q.walk += d / 13; q.v = lerp(q.v, dt > 0 ? d / dt : 0, .25); if (d > .4) q.a = Math.atan2(dy, dx); }
    return q;
  }
  const turn = (q, to, k) => q.yaw = q.yaw === null ? to : q.yaw + wrap(to - q.yaw) * k;

  function pet(o, dt, t) { // o = { k, x, y, a }
    if (!o?.k) return; const q = mind('pet', o, dt), on = q.v > 25; turn(q, -o.a, .25);
    Kit.put('pet:' + o.k, { x: o.x, z: o.y, yaw: q.yaw, s: 1.12, t, e: { moving: on, walk: q.walk } }); if (level >= 1) blob(o.x, o.y, 13);
  }
  function hunter(o, id, dt, t, ghost) {
    const q = mind(id, o, dt), c = Meta.COATS[o.coat] || Meta.COATS.teal, moving = q.v > 40;
    turn(q, -o.aim, .5);
    const leg = moving ? wrap(o.aim - q.a) : 0; // the model itself handles stepping backward
    q.leg += wrap(leg - q.leg) * .3; q.w = (q.w || 0) + (moving ? dt * 11 : 0);
    const w = WEAPONS[o.weapon] ? o.weapon : 'blaster', kick = KICK[w] || KICK.blaster;
    if (o.shot) q.kick = 1; q.kick = Math.max(0, (q.kick || 0) - dt * 9);
    const back = o.down ? 0 : q.kick * q.kick * kick[1] * 2.5;
    if (!(ghost && Math.sin(t * 50) > .4)) Kit.put(`hunter:${o.hero}:${c.main.slice(1)}:${c.dark.slice(1)}:${w}${o.legend ? '*' : ''}:${o.el || ''}`, { x: o.x - Math.cos(o.aim) * back, z: o.y - Math.sin(o.aim) * back, yaw: q.yaw, t, e: { moving, walk: q.w, legYaw: q.leg, dash: o.dash, down: o.down, fire: q.kick * kick[1], flash: o.flash }, fx: o.flash ? WHITE : null });
    if (q.kick > .5 && !o.down) {
      const ca = Math.cos(o.aim), sa = Math.sin(o.aim);
      Kit.put('flash', { x: o.x + ca * 48, y: 24, z: o.y + sa * 48, yaw: -o.aim, rx: t * 40, s: kick[0] * (.5 + q.kick * .5), fx: o.el ? ELC[o.el] : null });
      if (w === 'cannon' && level < 2) for (const k of [-1, 1]) puff(o.x + ca * 50 - sa * k * 14, 24, o.y + sa * 50 + ca * k * 14, 7 * q.kick, '#cdbcae', t);
    }
    if (level >= 1) blob(o.x, o.y, 17);
  }
  const blob = (x, y, r) => Kit.put('blob', { x: x + 4, y: .5, z: y + 2, sx: r * 1.2, sz: r, fx: V.dark });
  // hole = inner radius as a part of the outer one, 0 = full disc
  const flatM = new T.Matrix4();
  function ringAt(x, y, r, c, a, hole = .86, h = 1.5, rz = r) {
    const i = flat.count; if (i >= 110) return; flat.count++;
    const q = tint(c, 1), g = flat.geometry.attributes; flatM.makeScale(r, 1, rz).setPosition(x, h, y); flat.setMatrixAt(i, flatM); g.tint.setXYZW(i, q[0], q[1], q[2], a); g.hole.setX(i, hole);
    flat.instanceMatrix.needsUpdate = g.tint.needsUpdate = g.hole.needsUpdate = true;
  }

  // a long flat shape from one place in one direction
  function laneAt(x, y, a, len, w, c, al, hole = 0) {
    const i = flat.count, n = len / 2; ringAt(x, y, 1, c, al, hole); if (flat.count === i) return;
    flatM.makeRotationY(-a).scale(size3.set(n, 1, w)).setPosition(x + Math.cos(a) * n, 1.6, y + Math.sin(a) * n); flat.setMatrixAt(i, flatM);
  }
  const size3 = new T.Vector3();
  // where a wound up attack will land: the whole place in pale red, filled from the enemy on as the time runs out
  function warning(e) {
    const q = 1 - e.tele / e.teleM, w = e.warn;
    if (w.r) { ringAt(e.x, e.y, w.r, '#ff3b28', .85, .93, 1.7); ringAt(e.x, e.y, w.r * q, '#ff3b28', .3, 0, 1.6); return; }
    laneAt(e.x, e.y, w.a, w.len, w.w * 1.25, '#ff3b28', .24); laneAt(e.x, e.y, w.a, w.len, w.w * 1.25, '#ff3b28', .8, .92); laneAt(e.x, e.y, w.a, w.len * q, w.w * 1.15, '#ff3b28', .4);
  }

  // ---------- effects ----------
  const { sin, cos, PI } = Math, rnd = (f, i) => { const k = sin(f.x * 12.99 + f.y * 78.23 + i * 37.7) * 43758.5; return k - Math.floor(k); }, out = q => 1 - (1 - q) ** 3; // rnd: same number each frame for one effect
  const puff = (x, y, z, r, c, turn) => r > .8 && Kit.put('puff', { x, y, z, s: r / 10, yaw: turn, fx: tint(c, .78) });
  // pulled toward the camera so that the lower points stay above the floor
  const pow = (x, y, z, s, c, turn) => Kit.put('pow', { x, y: y + s * 13, z: z + s * 10, s, sx: turn > .5 ? 1 : .86, sy: turn > .5 ? .86 : 1, fx: tint(c, 1) });
  const chunk = (x, y, z, s, c, turn, sy = 1, mix = .7) => Kit.put('chunk', { x, y, z, s, sy, yaw: turn, rx: turn * 1.3, fx: tint(c, mix) });
  const spark = (x, y, z, a, len, w, c, rz = 0) => Kit.put('bit', { x, y, z, yaw: -a, rz, s: w, sx: len / w, fx: tint(c, 1) });
  // f gives the place and the random seed, q runs 0 to 1
  function boom(f, r, q, fine, ox = 0, oz = 0) {
    const x = f.x + ox, z = f.y + oz, n = fine ? 6 : 4, s = r / 85, g = out(q);
    if (q < .22) pow(x, 26 * s + 10, z, s * (1.7 + q * 4), q < .1 ? '#ffffff' : '#ffe98a', rnd(f, 3));
    for (let i = 0; i < n; i++) {
      const a = (i + rnd(f, i)) / n * TAU, d = i ? r * (.2 + .42 * g) : 0, k = clamp(q * 1.12 + (i ? rnd(f, i + 9) * .24 : 0), 0, .999), size = r * (i ? .3 : .42) * Math.min(1, .45 + q * 5) * (1 - Math.max(0, k - .35) / .65);
      puff(x + cos(a) * d, (12 + (i ? rnd(f, i + 20) * 16 : 18) + q * 34) * s, z + sin(a) * d, size, FIRE[Math.floor(k * 6)], a + q * 3);
    }
    if (q < .6) for (let i = 0; i < n; i++) { const a = (i + .5 + rnd(f, i + 40) * .6) / n * TAU, d = r * (.4 + .75 * out(q / .6)); spark(x + cos(a) * d, 20 * s, z + sin(a) * d, a, (1 - q / .6) * 30 * s + 1, 4.5 * s, i % 2 ? '#fff6cf' : '#ffb13d'); }
    if (q < .75) { const k = q / .75; ringAt(x, z, r * (.35 + .8 * out(k)), '#fff1d6', .95 * (1 - k), .68 + .3 * k, 2); }
  }
  function shards(f, r, q, fine) {
    // the wave runs out in the first 45%, each shard stands up as it passes and then sinks
    const w = r * out(Math.min(1, q / .45)), rows = fine ? [[0, 1], [.34, 7], [.65, 11], [.96, 15]] : [[.45, 6], [.92, 9]];
    ringAt(f.x, f.y, w, '#a8ecff', .34 * (1 - q), 0, 1.2); if (q < .6) ringAt(f.x, f.y, w, '#ffffff', 1 - q / .6, .9, 2);
    for (const [k, n] of rows) for (let i = 0; i < n; i++) {
      const at = .45 * (1 - (1 - k) ** (1 / 3)), u = (q - at) / (.4 + rnd(f, i + n) * .15); if (u <= 0 || u >= 1) continue;
      const a = (i + rnd(f, i + n) * .5) / n * TAU, up = Math.min(1, u * 5) * (u > .6 ? (1 - u) / .4 : 1), h = 1.9 + rnd(f, i * 3 + n) * 1.3, d = r * k;
      Kit.put('chunk', { x: f.x + cos(a) * d, y: (up * 1.7 - 1) * h * 9, z: f.y + sin(a) * d, yaw: a * 3, rz: (rnd(f, i) - .5) * .4, s: 1.55, sy: h, fx: tint(i % 3 ? '#7fd4f2' : '#d8f6ff', .72) });
    }
  }
  function effect(f, q, fine) {
    if (f.k === 'hit') {
      const s = (f.big ? 1.6 : 1) * (f.s || 1), n = Math.round((fine ? 5 : 3) * (f.big ? 1.5 : 1)), g = out(q), ca = cos(f.a), sa = sin(f.a);
      if (q < .5) pow(f.x - ca * 6, 30, f.y - sa * 6 + 6, s * (q < .2 ? .85 : .85 - (q - .2) * 2.2), '#ffffff', rnd(f, 2));
      for (let i = 0; i < n; i++) { const o = (i / (n - 1) - .5) * 1.9 + (rnd(f, i) - .5) * .4, a = f.a + o, d = (18 + g * (60 - Math.abs(o) * 18)) * s; spark(f.x + cos(a) * d, 24 + (rnd(f, i + 7) - .2) * 22 * g, f.y + sin(a) * d, a, (1 - q) * 28 * s + 1, (6 - q * 4) * s, i % 2 ? '#fff6cf' : f.c || '#ffd84a'); }
    } else if (f.k === 'boom') { if (!f.burnt) { f.burnt = 1; scorch(f.x, f.y, f.r * .62); } boom(f, f.r, q, fine); }
    else if (f.k === 'snap') shards(f, f.r, q, fine);
    else if (f.k === 'die') {
      if (f.boss) return bossDie(f, q, fine);
      const n = fine ? 6 : 3, s = f.r / 17, g = out(q);
      if (q < .3) pow(f.x, f.r * 1.2, f.y, s * (1.15 + q * 2), q < .12 ? '#ffffff' : '#fff0b8', rnd(f, 1));
      for (let i = 0; i < n; i++) { const a = (i + rnd(f, i)) / n * TAU, d = f.r * (.4 + g * (1.6 + rnd(f, i + 5))); chunk(f.x + cos(a) * d + (f.a === undefined ? 0 : cos(f.a) * g * f.r * 2.4 * rnd(f, i + 12)), 5 + f.r * .7 * (1 - q) + sin(q * PI) * (30 + rnd(f, i + 8) * 26), f.y + sin(a) * d + (f.a === undefined ? 0 : sin(f.a) * g * f.r * 2.4 * rnd(f, i + 12)), s * (.6 + rnd(f, i + 3) * .5) * Math.min(1, (1 - q) * 2.4), f.c, a + q * 11); }
      if (fine) for (let i = 0; i < 4; i++) { const a = (i + rnd(f, i + 30)) / 4 * TAU, d = f.r * (.5 + g * 1.3); puff(f.x + cos(a) * d, 6 + q * 8, f.y + sin(a) * d, f.r * .42 * sin(PI * Math.min(1, .3 + q * .7)), '#e9d3b4', a + q); }
      ringAt(f.x, f.y, f.r * (.8 + 1.9 * g), '#fff1d6', .8 * (1 - q), .62 + .35 * q, 2);
    }
  }
  // small blasts over the body, then one large blast that throws the pieces, then smoke
  function bossDie(f, q, fine) {
    const R0 = f.r, n = fine ? 5 : 3;
    for (let i = 0; i < n; i++) { const u = (q - i * .4 / n) / .24; if (u > 0 && u < 1) { const a = i * 2.4 + rnd(f, i) * 2; boom(f, R0 * .75, u, false, cos(a) * R0 * .75, sin(a) * R0 * .6); } }
    if (q < .4) { const k = (q * 7) % 1; ringAt(f.x, f.y, R0 * (1 + k * .7), f.c, 1 - k, .8, 2); return; }
    const u = (q - .4) / .6, g = out(u), m = fine ? 18 : 9;
    if (!f.burnt) { f.burnt = 1; scorch(f.x, f.y, R0 * 1.7); }
    if (u < .16) pow(f.x, R0, f.y, R0 / 17 * (1.1 + u * 4), u < .08 ? '#ffffff' : '#ffe98a', 0);
    if (u < .8) boom(f, R0 * 2.1, u / .8, fine);
    for (let i = 0; i < m; i++) { const a = (i + rnd(f, i)) / m * TAU, d = R0 * (.4 + g * (1.5 + rnd(f, i + 5) * 1.9)), h = Math.abs(cos(Math.min(1, u * 1.15) * PI * 1.5)) * (u < .3 ? 1 : .45); chunk(f.x + cos(a) * d, 8 + (u < .3 ? sin(u / .3 * PI / 2) : h) * R0 * (1 + rnd(f, i + 8)), f.y + sin(a) * d, R0 / 26 * (.6 + rnd(f, i + 3) * .7) * Math.min(1, (1 - u) * 3), i % 4 ? f.c : '#f3dfb8', a + g * 9); }
    ringAt(f.x, f.y, R0 * (1 + 5 * g), '#ffe27a', 1 - u, .8 + .18 * u, 2.4);
  }
  function scorch(x, y, r) { if (marks.length >= 14) marks.shift(); marks.push({ x, y, r, t: 3 }); }
  function shot(s, t, fine) {
    const el = ELC[s.el], a = Math.atan2(s.vy, s.vx), ca = cos(a), sa = sin(a), o = { x: s.x, y: H, z: s.y, yaw: -a };
    if (s.w === 'flame') {
      const q = clamp(1 - s.life / WEAPONS.flame.life, 0, .999), id = s.seed ||= 1 + Math.random() * 99, c = s.el && q > .12 && q < .7 ? ELEMENTS[s.el].color : FIRE[Math.floor(q * 4.7)], size = (9 + 21 * q) * (q > .75 ? (1 - q) * 4 : 1);
      puff(s.x, H + q * 12, s.y, size, c, id + t * 9);
      if (fine && Kit.models.puff.n < 44) puff(s.x - ca * (12 + q * 8) - sa * sin(id) * 9, H + 4 + q * 20, s.y - sa * (12 + q * 8) + ca * sin(id) * 9, size * .62, q < .55 ? '#fff0a0' : FIRE[Math.min(5, Math.floor(q * 4.7) + 1)], id - t * 8);
    } else if (s.w === 'blade') {
      Kit.put('blade', { ...o, yaw: t * (s.ret ? 46 : 28), rx: .12, s: s.r / 13, fx: s.ret ? tint(s.el ? ELEMENTS[s.el].color : STEEL[1], .6) : s.el ? tint(ELEMENTS[s.el].color, .4) : null });
      ringAt(s.x, s.y, s.r * (s.ret ? 2.1 : 1.7), s.el ? ELEMENTS[s.el].color : STEEL[s.ret ? 1 : 0], s.ret ? .75 : .4, s.ret ? .7 : .82, H);
      for (let i = 1; i < (fine ? 4 : 2); i++) spark(s.x - ca * (12 + i * 11), H, s.y - sa * (12 + i * 11), a, 9, 5 - i, s.el ? ELEMENTS[s.el].color : STEEL[s.ret ? 1 : 0]);
    } else if (s.w === 'cannon') {
      Kit.put('cannonball', { ...o, y: 15, rz: -t * 26, s: s.r / 11, fx: s.el ? tint(ELEMENTS[s.el].color, .35) : null });
      for (let i = 1; i < (fine ? 5 : 3); i++) { const w = sin(t * 40 + i * 2.4) * (3 + i); spark(s.x - ca * (10 + i * 9) - sa * w, 12 + sin(t * 31 + i * 4) * 5, s.y - sa * (10 + i * 9) + ca * w, a, 11 - i * 1.5, 5.4 - i, s.el ? ELEMENTS[s.el].color : i % 2 ? '#ffd84a' : '#ffa126'); }
    } else if (s.w === 'swarm') {
      const w = sin(t * 22 + s.vx) * 3; Kit.put('hornet', { ...o, x: s.x - sa * w, z: s.y + ca * w, rx: t * 9, s: s.r / 5, fx: s.el ? tint(ELEMENTS[s.el].color, .3) : null });
      for (let i = 1; i < (fine ? 5 : 3); i++) spark(s.x - ca * (5 + i * 9) - sa * w * (1 - i * .3), H, s.y - sa * (5 + i * 9) + ca * w * (1 - i * .3), a, 8, 5.4 - i, i === 1 ? '#fff6cf' : s.el ? ELEMENTS[s.el].color : i === 2 ? '#ffa126' : '#ede0cf');
    } else if (s.w === 'rocket' && s.blast) Kit.put('missile', o);
    else { o.s = s.r / 5 * (s.w === 'rail' ? 1.2 : 1); o.sx = s.w === 'rail' ? 4.5 : 1; o.fx = el || ELC['']; Kit.put('bolt', o); }
  }

  // drawing every shadow costs as much as drawing every enemy, so with a crowd on screen they are redrawn every second frame. Nobody sees 1/60 s
  const shade = crowd => {
    if (!(R.shadowMap.needsUpdate = tick % (level ? 3 : crowd ? 2 : 1) === 0 || place !== shaded)) return; shaded = place;
    for (const k in Kit.models) for (const q of Kit.models[k]?.list || []) q.a.castShadow = (q.cast ??= q.a.castShadow) && !level; // one step down, moving things get a round shadow and only the scenery keeps its own
  }; let shaded = null;
  V.render = (run, me, camx, camy, sx, sy, t, dt, extra) => {
    tick++; measure();
    aim(camx, camy, extra.zoom); cam.position.x += sx; cam.position.y += sy;
    if (place) place === home ? place.update(t, dt) : place.update(t, camx, camy);
    const near = (o, m = 160) => Math.abs(o.x - camx) < 760 * (W / Hh) / 2.16 + m && o.y - camy < 420 + m && camy - o.y < 620 + m;
    Kit.begin(); flat.count = 0;
    const fine = level < 2;
    for (let i = marks.length; i--;) { const m = marks[i]; if ((m.t -= dt) <= 0) marks.splice(i, 1); else if (near(m, 100)) { const a = Math.min(1, m.t / 1.8); ringAt(m.x, m.y, m.r, '#2b1621', .2 * a, 0, .9, m.r * .9); ringAt(m.x + m.r * .06, m.y, m.r * .68, '#2b1621', .24 * a, 0, 1, m.r * .6); if (fine) for (let j = 0; j < 3; j++) { const b = j * 2.1 + rnd(m, j), d = m.r * (.95 + rnd(m, j + 9) * .3); ringAt(m.x + cos(b) * d, m.y + sin(b) * d, m.r * .16, '#2b1621', .2 * a, 0, .9); } } }
    if (!me.down) ringAt(me.x, me.y, 25, '#fff1d6', .55);
    hunter({ ...me, shot: me.shotNow, dash: me.dashT > 0 || me.ramT > 0, flash: me.flash > 0 }, 'me', dt, t, me.inv > 0 && me.lastHit === 0 && !me.down && !(me.dashT > 0)); me.shotNow = false;
    for (const [id, p] of Object.entries(run.crew)) { ringAt(p.x, p.y, 25, '#1c8c86', .8); hunter({ ...p, shot: p.shotNow }, 'c' + id, dt, t); p.shotNow = false; }
    for (const e of run.foes) {
      const q = mind(e.id, e, dt), to = Math.atan2(me.y - e.y, me.x - e.x), runs = ([0, 2, 8, 16, 18].includes(e.t) || e.dash) && q.v > 45;
      turn(q, -(runs ? q.a : to), isBoss(e.t) ? .08 : .16);
      let y = 0, tall = 1;
      if (e.sp > 0) { q.sp += dt; const g = clamp(q.sp / .6, 0, 1), b = g - 1; y = e.r * 2.6 * b * b * (2.7 * b + 1.7); q.sq = 1; tall = 1 + .22 * (1 - g); if (near(e)) Kit.put('rift', { x: e.x, z: e.y, s: e.r / 17 * Math.min(1, g * 2 + .3), yaw: e.id }); }
      else { q.sp = 0; if (e.flash > 0) q.sq = 1; q.sq = Math.max(0, (q.sq || 0) - dt * 8); tall = 1 - q.sq * (isBoss(e.t) ? .05 : .2); }
      if (e.tele > 0 && e.warn && !(e.sp > 0)) warning(e);
      if (e.kick) { q.kk = e.kick; e.kick = 0; } q.kk = Math.max(0, (q.kk || 0) - dt * 11); // thrown back for a moment
      if (!near(e, isBoss(e.t) ? 260 : 120)) continue;
      const boss = isBoss(e.t), d = boss ? BOSSES[e.t] : ENEMIES[e.t], fl = e.flash > 0, back = q.kk ? Math.min(1.4, q.kk) * (boss ? 4 : 9) : 0; e.ka ??= 0;
      Kit.put((boss ? 'boss:' : 'foe:') + e.t, { x: e.x + back * Math.cos(e.ka), y, z: e.y + back * Math.sin(e.ka), yaw: q.yaw, s: (e.r || d.r) / d.r, sy: tall, sx: 1.5 - tall * .5, sz: 1.5 - tall * .5, t: t + (e.id % 97), e: { moving: q.v > 20, dash: !!e.dash || q.v > 330, walk: q.walk, tele: e.tele, flash: fl, slow: e.slow, burn: e.burn, sp: e.sp, id: e.id, guard: e.guard > 0 }, fx: fl ? (boss ? [1, 1, 1, .24] : WHITE) : e.slow > 0 ? (boss ? CHILL : COLD) : e.burn > 0 ? HOT : null });
      if (e.el && !(e.sp > 0)) { Kit.put('elite:' + e.el, { x: e.x, z: e.y, s: e.r / 20, yaw: t * 1.4 }); if (e.guard > 0) Kit.put('guard', { x: e.x, y: e.r * 1.1, z: e.y, s: e.r / 20, yaw: t * 3 }); }
      if (level >= 1 && !(e.sp > 0)) blob(e.x, e.y, e.r);
      if (e.tele > 0) ringAt(e.x, e.y, e.r * (1.25 + e.tele), '#ff3b28', .75);
    }
    if (run.haz && run.haz.length) Haz.draw(run.haz, t, near);
    (run.decos || []).forEach((o, i) => { if (near(o, 60)) Kit.put('deco:' + o.k, { x: o.x, z: o.y, yaw: -o.r * Math.PI / 4, t: t + i, e: { id: i } }); });
    for (const p of run.props) if (near(p, 100)) { // things of the game modes. q = how far the hold has come
      Kit.put(p.m, { x: p.x, z: p.y, yaw: p.yaw, t, e: { q: p.q } });
      if (p.arrow) ringAt(p.x, p.y, (p.r || 40) + 12 + Math.sin(t * 4) * 3, p.arrow, .8);
      if (p.q > 0) ringAt(p.x, p.y, ((p.r || 40) + 12) * p.q, '#fff1d6', .6, 0, 1.8);
    }
    for (const b of run.builds) { Kit.put(b.id === 'gun' ? 'mode:gun' + b.lvl : 'mode:' + b.id, { x: b.x, z: b.y, yaw: b.yaw, t, s: b.id === 'spikes' ? 1 + .12 * (b.lvl - 1) : 1, e: { fire: b.cd > .1 ? 1 : 0 } }); if (b.id === 'frost') ringAt(b.x, b.y, BUILDS.frost.r, '#a8ecff', .45); }
    for (const m of run.mines) Kit.put('mode:bomb', { x: m.x, z: m.y, t, s: 1 + Math.sin(m.t * 30) * .08 });
    for (const p of extra.saws || []) Kit.put('blade', { x: p.x, y: 20, z: p.y, yaw: t * 30, s: 1.05 });
    for (const g of run.gold || []) if (near(g, 40)) Kit.put('gold', { x: g.x, z: g.y, yaw: g.x, t });
    for (const s of run.shards) if (near(s, 20)) Kit.put(s.big ? 'shardbig' : 'shard', { x: s.x, y: 3 + Math.sin(t * 5 + s.x) * 2, z: s.y, yaw: t * 3 + s.y, t });
    for (const s of run.cores) { Kit.put('core', { x: s.x, z: s.y, yaw: t, t }); ringAt(s.x, s.y, 34 + Math.sin(t * 4) * 4, '#f6b52e', .9); }
    for (const u of run.turrets) Kit.put('turret', { x: u.x, z: u.y, yaw: -u.aim, t, e: { fire: u.cd > .1 ? 1 : 0 } });
    pet(me.pet, dt, t); if (run.find) { Kit.put('beam', { x: run.find.x, z: run.find.y, t }); for (const k of [0, .5]) ringAt(run.find.x, run.find.y, 20 + ((t * 1.3 + k) % 1) * 90, '#ffd23f', 1 - (t * 1.3 + k) % 1); }
    for (const p of extra.drones) Kit.put('drone', { x: p.x, y: 46 + Math.sin(t * 4) * 4, z: p.y + 14, yaw: -me.aim, t });
    for (const s of run.shots) if (near(s, 20)) shot(s, t, fine);
    for (const b of run.ebul) if (near(b, 20)) Kit.put(b.k === 1 ? 'spike' : b.k === 2 ? 'orb2' : 'orb', { x: b.x, y: b.vx || b.vy ? H : 9, z: b.y, yaw: b.k === 1 ? -Math.atan2(b.vy, b.vx) : 0, s: b.k ? 1 : 1 + Math.sin(t * 14 + b.id) * .06 });
    for (const f of run.fx) {
      const q = 1 - f.t / f.m;
      if (f.k === 'p' && near(f, 0)) { const s = f.s * 1.25 * (1 - q); Kit.put('bit', { x: f.x, y: 8 + s * .5 + Math.sin(q * Math.PI) * (10 + f.s * 7), z: f.y, s, yaw: q * 7, rx: q * 9 + f.s, fx: bitCol[f.c] ||= rgb(f.c, 1) }); }
      else if (f.k === 'r') ringAt(f.x, f.y, f.r * (.3 + .7 * q), f.c, 1 - q);
      else if (f.k === 'ghost') { ringAt(f.x, f.y, 19 * (1 - q * .5), '#fff1d6', .5 * (1 - q), 0, 1.3); ringAt(f.x, f.y, 11 * (1 - q * .5), '#ffffff', .4 * (1 - q), 0, 16); }
      else if (f.k !== 'p' && f.k !== 'z' && near(f, f.r || 60)) effect(f, q, fine);
    }
    bubble.visible = me.shield > 0 && !me.down; if (bubble.visible) bubble.position.set(me.x, 30, me.y);
    Kit.end(); shade(run.foes.length > 10); R.render(S, cam);
    if (tick % 240 === 0) for (const [k, q] of st) if (q.seen < tick - 60) st.delete(k);
  };
  // Drops quality one step at a time while a second of frames runs under about 45 a second. If the lowest step is no faster,
  // the phone itself holds the rate down (Low Power Mode allows 30), so the best quality comes back for good.
  function measure() {
    const now = performance.now(), ms = now - prev; prev = now;
    if (steady || V.locked || ms > 100) return; // a pause or a loading hitch says nothing about drawing speed
    if (times.push(ms) < 40) return;
    const mid = times.sort((a, b) => a - b)[20]; times = []; if (!level || !first) first = mid;
    if (level === 3) { if (mid > first * .85) set(0); steady = true; keep(0); } else if (mid > 22.5) { set(level + 1); keep(level); }
  }
  const keep = l => { try { localStorage.setItem('riftrunners.q', l); } catch (e) { /* found out again next time */ } }; // an older phone starts one step above where it ended up, so it does not stutter its way down again
  function set(l) { level = l; sun.castShadow = l < 2; V.resize(W, Hh); times = []; }
  V.still = (x, z, zoom) => { S.fog.far = 9000; aim(x, z, zoom); R.render(S, cam); }; // for test/wide.js
  V.force = set;
  V.info = () => ({ level, calls: R.info.render.calls, tris: R.info.render.triangles });
  return V;
})();
