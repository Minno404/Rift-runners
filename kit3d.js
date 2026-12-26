'use strict';
// 3D building kit: coloured primitives, toon shading with ink outlines, and instanced jointed models. One global: Kit.
// Axes: x = game x, z = game y, y = up. Units are game units. Models face +x and stand on y = 0.
const Kit = (() => {
  const T = window.THREE, K = { INK: '#2b1621', defs: {}, models: {}, scene: null };
  if (!T) return K;
  const col = new T.Color(), v3 = new T.Vector3();

  // ---------- coloured geometry ----------
  // o: {at:[x,y,z], rot:[rx,ry,rz], scale:[sx,sy,sz], glow:0..1, top:'#hex'} (top = second colour blended in toward the top)
  function paint(g, color, o = {}) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    if (o.flat) g.computeVertexNormals();
    const n = g.attributes.position.count, c = new Float32Array(n * 3), gl = new Float32Array(n).fill(o.glow || 0);
    g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y, a = new T.Color(color), b = o.top ? new T.Color(o.top) : a;
    for (let i = 0; i < n; i++) { col.copy(a); if (o.top) col.lerp(b, (g.attributes.position.getY(i) - lo) / (hi - lo || 1)); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('glow', new T.BufferAttribute(gl, 1));
    const m = new T.Matrix4().compose(new T.Vector3(...(o.at || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.rot || [0, 0, 0]))), new T.Vector3(...(o.scale || [1, 1, 1])));
    g.applyMatrix4(m); if (m.determinant() < 0) flip(g);
    return g;
  }
  function flip(g) { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], s = a.itemSize, r = a.array; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < s; j++) { const p = (i + 1) * s + j, q = (i + 2) * s + j, t = r[p]; r[p] = r[q]; r[q] = t; } } }
  K.paint = paint;
  // box with its edges cut off by `bevel` (default 12% of the shortest side) so light catches them
  K.box = (w, h, d, c, o = {}) => {
    const b = o.bevel ?? Math.min(w, h, d) * .12; if (!b) return paint(new T.BoxGeometry(w, h, d), c, o);
    const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.01, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * b) / 2);
    return paint(g, c, { flat: true, ...o });
  };
  K.cyl = (rTop, rBottom, h, c, o = {}) => paint(new T.CylinderGeometry(rTop, rBottom, h, o.seg || 12, 1, !!o.open), c, o);
  K.cone = (r, h, c, o = {}) => paint(new T.ConeGeometry(r, h, o.seg || 10), c, o);
  K.ball = (r, c, o = {}) => paint(new T.SphereGeometry(r, o.seg || 14, Math.ceil((o.seg || 14) * .7)), c, o);
  K.rock = (r, c, o = {}) => paint(new T.IcosahedronGeometry(r, o.detail || 0), c, { flat: true, ...o });
  K.torus = (r, tube, c, o = {}) => paint(new T.TorusGeometry(r, tube, 6, o.seg || 16, o.arc || Math.PI * 2), c, o);
  K.lathe = (pts, c, o = {}) => paint(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.seg || 14), c, o); // pts [radius, y] from bottom to top
  K.tube = (pts, r, c, o = {}) => paint(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), o.steps || 12, r, o.seg || 7), c, o);
  // outline [x,y] pushed out by depth along z, centred on z = 0
  K.extrude = (pts, depth, c, o = {}) => { const b = o.bevel ?? depth * .15, g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), { depth: Math.max(.01, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1 }); g.translate(0, 0, -(depth - 2 * b) / 2); return paint(g, c, { flat: true, ...o }); };
  K.join = list => {
    list = list.flat(9).filter(Boolean); let n = 0; for (const g of list) n += g.attributes.position.count;
    const out = new T.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]]) { const a = new Float32Array(n * s); let i = 0; for (const g of list) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, s)); }
    return out;
  };
  K.moved = (g, o) => { g = g.clone(); const m = new T.Matrix4().compose(new T.Vector3(...(o.at || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.rot || [0, 0, 0]))), new T.Vector3(...(o.scale || [1, 1, 1]))); g.applyMatrix4(m); if (m.determinant() < 0) flip(g); return g; };
  K.mirror = g => K.moved(g, { scale: [1, 1, -1] }); // left arm -> right arm

  // ---------- materials ----------
  const grad = new T.DataTexture(new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1); grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
  K.toon = (o = {}) => {
    const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: grad, ...o });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec4 vFx;\n#ifdef USE_INSTANCING\nattribute vec4 fx;\n#endif')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;\n#ifdef USE_INSTANCING\nvFx = fx;\n#else\nvFx = vec4(0.);\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec4 vFx;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, vGlow);\noutgoingLight = mix(outgoingLight, vFx.rgb, vFx.a);\n#include <opaque_fragment>');
    };
    return m;
  };
  K.ink = (width = 1.3, color = K.INK) => {
    const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 onorm;').replace('#include <begin_vertex>', `vec3 transformed = position + onorm * ${width.toFixed(2)};`); };
    m.customProgramCacheKey = () => 'ink' + width;
    return m;
  };
  // outlines need one normal per place, not per face
  K.smooth = g => {
    const p = g.attributes.position, n = g.attributes.normal, map = new Map(), key = i => Math.round(p.getX(i) * 20) + ',' + Math.round(p.getY(i) * 20) + ',' + Math.round(p.getZ(i) * 20);
    for (let i = 0; i < p.count; i++) { const k = key(i); let s = map.get(k); if (!s) map.set(k, s = new T.Vector3()); s.add(v3.fromBufferAttribute(n, i)); }
    for (const s of map.values()) s.normalize();
    const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) map.get(key(i)).toArray(a, i * 3);
    g.setAttribute('onorm', new T.BufferAttribute(a, 3)); return g;
  };
  const toon = K.toon(), inks = {};
  const ink = w => inks[w] ||= K.ink(w);
  // a plain mesh for scenery: toon plus optional outline, both in one group
  K.mesh = (g, o = {}) => { const r = new T.Group(), m = new T.Mesh(g, toon); m.castShadow = o.cast !== false; m.receiveShadow = true; r.add(m); if (o.ink !== 0) { K.smooth(g); r.add(new T.Mesh(g, ink(o.ink || 1.6))); } return r; };

  // ---------- jointed models ----------
  // Kit.def(key, (...args) => ({ cap, ink, parts: { name: { geo, at:[x,y,z], parent } }, pose(p, e, t) }))
  // Kit.put('key:arg1:arg2', ...) builds on first use with the args after the key. In pose, p[name] has x,y,z,rx,ry,rz,s reset to 0 and 1 each time.
  K.def = (key, fn) => { K.defs[key] = fn; };
  function build(key) {
    const bits = key.split(':'); let n = bits.length, fn; while (n && !(fn = K.defs[bits.slice(0, n).join(':')])) n--;
    if (!fn) { console.warn('no model', key); return K.models[key] = null; }
    const m = fn(...bits.slice(n)), cap = m.cap || 48; m.n = 0; m.list = []; m.p = {};
    for (const [name, q] of Object.entries(m.parts)) {
      K.smooth(q.geo); const g = q.geo.clone(), f = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); f.setUsage(T.DynamicDrawUsage); g.setAttribute('fx', f);
      const a = new T.InstancedMesh(g, toon, cap); a.instanceMatrix.setUsage(T.DynamicDrawUsage); a.castShadow = m.shadow !== false; a.receiveShadow = !!m.receive; a.frustumCulled = false; a.count = 0; K.scene.add(a);
      let b = null; if (m.ink !== 0) { b = new T.InstancedMesh(q.geo, ink(m.ink || 1.3), cap); b.instanceMatrix = a.instanceMatrix; b.frustumCulled = false; b.count = 0; K.scene.add(b); }
      m.p[name] = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 };
      m.list.push({ name, a, b, f, at: q.at || [0, 0, 0], parent: q.parent, w: new T.Matrix4() });
    }
    m.list.sort((x, y) => depth(m, x.name) - depth(m, y.name)); m.cap = cap;
    m.byName = Object.fromEntries(m.list.map(q => [q.name, q]));
    return K.models[key] = m;
  }
  const depth = (m, n) => m.parts[n].parent ? 1 + depth(m, m.parts[n].parent) : 0;
  const root = new T.Matrix4(), eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
  // o: {x, y (height), z, yaw, s, sx, sy, sz, e (state passed to pose), t, fx:[r,g,b,a]}
  K.put = (key, o) => {
    const m = K.models[key] === undefined ? build(key) : K.models[key]; if (!m || m.n >= m.cap) return null;
    const i = m.n++, s = o.s || 1;
    root.compose(ps.set(o.x, o.y || 0, o.z), qu.setFromEuler(eu.set(o.rx || 0, o.yaw || 0, o.rz || 0, 'YXZ')), sc.set(s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1)));
    eu.order = 'XYZ';
    for (const k in m.p) { const q = m.p[k]; q.x = q.y = q.z = q.rx = q.ry = q.rz = 0; q.s = 1; }
    if (m.pose) m.pose(m.p, o.e || {}, o.t || 0);
    for (const q of m.list) {
      const p = m.p[q.name];
      q.w.compose(ps.set(q.at[0] + p.x, q.at[1] + p.y, q.at[2] + p.z), qu.setFromEuler(eu.set(p.rx, p.ry, p.rz)), sc.setScalar(p.s || .0001));
      q.w.premultiply(q.parent ? m.byName[q.parent].w : root); q.a.setMatrixAt(i, q.w);
      const f = o.fx; q.f.setXYZW(i, f ? f[0] : 0, f ? f[1] : 0, f ? f[2] : 0, f ? f[3] : 0);
    }
    return m;
  };
  K.begin = () => { for (const k in K.models) if (K.models[k]) K.models[k].n = 0; };
  K.end = () => { for (const k in K.models) { const m = K.models[k]; if (m) for (const q of m.list) { q.a.count = m.n; q.a.visible = m.n > 0; if (q.b) { q.b.count = m.n; q.b.visible = m.n > 0; } if (m.n) { q.a.instanceMatrix.needsUpdate = true; q.f.needsUpdate = true; } } } };
  // removes every built model, for example when the graphics context is rebuilt
  K.reset = scene => { K.models = {}; K.scene = scene; };
  return K;
})();
