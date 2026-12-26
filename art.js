'use strict';
const Art = (() => {
  const INK = '#24121d', CORAL = '#ff6746', CREAM = '#ffedc8', BONE = '#ecd9b4';
  const PLUM = { b: '#4d294b', d: '#2f1630', l: '#8c5179' };
  let LW = 2.5;               // ink width, thinner for the large poster figures
  let biome = 'rustfall', floor = null;
  const cache = new Map(), bossCache = new Map();
  const { sin, cos, abs, PI, min, max, floor: fl } = Math;

  // ---------- helpers ----------
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = max(1, Math.ceil(w)); cv.height = max(1, Math.ceil(h)); return cv; };
  const S = d => new Path2D(d);
  const E = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
  const R = (x, y, w, h, r = 2) => { const p = new Path2D(); p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); return p; };
  const poly = pts => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p; };
  const shade = b => ({ b, d: mix(b, '#3a1530', .42), l: mix(b, '#fff0cc', .45) });
  // One solid form lit from the upper left: base, shadow plane lower right, light edge upper left, ink line.
  function form(c, p, col, k = 5, j = 1.8, w = LW) {
    if (typeof col === 'string') col = shade(col);
    const inv = new Path2D(p); inv.rect(-3000, -3000, 6000, 6000);
    c.fillStyle = col.b; c.fill(p);
    c.save(); c.clip(p);
    if (k) { c.save(); c.translate(-k, -k * .8); c.fillStyle = col.d; c.fill(inv, 'evenodd'); c.restore(); }
    if (j) { c.save(); c.translate(j, j); c.fillStyle = col.l; c.fill(inv, 'evenodd'); c.restore(); }
    c.restore();
    if (w) { c.lineWidth = w; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(p); }
  }
  const dot = (c, x, y, r, f, ry = r) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
  const line = (c, d, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(typeof d === 'string' ? S(d) : d); };
  const limb = (c, d, col, w) => { const p = S(d); line(c, p, INK, w + LW * 2); line(c, p, col.b, w); c.save(); c.translate(-w * .22, -w * .22); line(c, p, col.l, w * .25); c.restore(); };

  function sprite(key, s, x, y, w, h, fn, store = cache) {
    let q = store.get(key);
    if (!q) {
      const cv = canvas(w * s, h * s), g = cv.getContext('2d');
      g.scale(s, s); g.translate(-x, -y); fn(g);
      q = { cv, x, y, w, h }; store.set(key, q);
    }
    return q;
  }
  function tint(q, col, a) {
    const k = 'tint' + col;
    if (!q[k]) {
      const cv = canvas(q.cv.width, q.cv.height), g = cv.getContext('2d');
      g.drawImage(q.cv, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height);
      q[k] = { cv, x: q.x, y: q.y, w: q.w, h: q.h };
    }
    return q[k];
  }
  const put = (c, q) => c.drawImage(q.cv, q.x, q.y, q.w, q.h);
  const shadow = (c, x, y, rx, ry) => { const q = sprite('shadow', 2, -20, -8, 40, 16, g => dot(g, 0, 0, 20, 'rgba(45,16,30,.36)', 8)); c.drawImage(q.cv, x - rx, y - ry, rx * 2, ry * 2); };
  const coatOf = id => {
    const own = { teal: ['#2f8f86', '#1d5f60'], rust: ['#c4552f', '#83301f'] };
    const m = typeof Meta !== 'undefined' && Meta.COATS && (Meta.COATS[id] || Meta.COATS.teal);
    const [b, d] = m ? [m.main, m.dark] : own[id] || own.teal;
    return { b, d, l: mix(b, '#fff0cc', .42) };
  };

  // ---------- heroes ----------
  const LOOK = {
    vex: { scarf: '#e4502f', glow: '#ffd95a', trim: '#6b3d2a', wide: 1 },
    marrow: { scarf: '#e2b33c', glow: '#ff7a45', trim: '#8f8a86', wide: 1.17 },
    quill: { scarf: '#f1e2bd', glow: '#a9f0d2', trim: '#4d4a35', wide: .93 },
    tock: { scarf: '#d9663a', glow: '#8ff0e4', trim: '#c98a42', wide: 1.05 },
    cass: { scarf: '#54445e', glow: '#ff9a2e', trim: '#40384c', wide: 1.15 },
    wren: { scarf: '#e8506e', glow: '#ffd3ee', trim: '#6d4aa0', wide: .9 },
    dredge: { scarf: '#4a6fae', glow: '#7ff2e6', trim: '#c9713c', wide: 1.25 },
    halo: { scarf: '#ffbe2e', glow: '#ffe45c', trim: '#f5cf7c', wide: .97 },
  };
  function head(c, hero, coat) {
    const L = LOOK[hero] || LOOK.vex;
    const glow = p => { c.fillStyle = L.glow; c.fill(p); line(c, p, INK, LW * .7); };
    if (hero === 'marrow') {
      form(c, S('M-14,-9 Q-13,-19 0,-20 Q13,-19 14,-9 L14.5,7 Q8,14 1,14 Q-10,14 -14,8Z'), '#a39b93', 6);
      form(c, S('M-3,-23 Q5,-24 7,-19 L6,-8 L0,-8Z'), '#c25a34', 3, 1);
      form(c, S('M-15,-8 L15.5,-8 L15.5,-3 L-15,-3Z'), '#77706d', 2, 1, LW * .8);
      const v = S('M0,-1 L14,-1 L13.5,4 L8,4 L7,9 L4,9 L3.5,4 L0,4Z'); c.fillStyle = INK; c.fill(v); line(c, v, INK, LW * .8);
      dot(c, 4, 1.5, 1.9, L.glow); dot(c, 10.5, 1.5, 1.9, L.glow); dot(c, 3.6, 1, .8, '#fff6dc'); dot(c, 10, 1, .8, '#fff6dc');
      for (const [x, y] of [[-11, -5.5], [-4, -5.5], [3, -5.5], [10, -5.5], [-10, 7], [-5, 10]]) dot(c, x, y, 1.1, '#e4dcd0');
    } else if (hero === 'quill') {
      form(c, S('M-14,13 Q-20,0 -14,-10 Q-14,-20 -20,-27 Q-6,-26 3,-19 Q14,-12 14,2 Q14,10 9,14 Q-4,17 -14,13Z'), coat, 5);
      c.fillStyle = INK; c.fill(E(4.5, 1.5, 9, 11));
      form(c, S('M-1,-5 Q5,-10 12,-5 Q13,3 9,11 L6,13 L3,10 Q-1,4 -1,-5Z'), BONE, 3, 1, LW * .7);
      glow(S('M1,-2.5 L6,0 L12,-2.5 L11.4,1.5 L6,3.4 L2,2Z'));
      line(c, 'M6,5 L6,9 M-15,-9 Q-9,-13 -3,-12', INK, LW * .4);
      line(c, 'M-10,10 Q-14,1 -9,-8', coat.l, 1);
    } else if (hero === 'tock') {
      line(c, 'M-6,-12 Q-9,-20 -12,-26', INK, LW * 1.5); form(c, E(-12, -27, 3.2), L.glow, 1, .7, LW * .8);
      form(c, S('M-13,0 Q-14,-15 1,-15 Q14,-15 14,1 Q14,12 2,13 Q-12,13 -13,0Z'), '#c98a42', 6);
      form(c, R(-14, -3, 26, 5, 2), '#5a3830', 2, 0, LW * .7);
      form(c, E(-10, 1, 4.5, 5.5), '#8f5a35', 2, 1, LW * .8);
      for (const x of [2, 11.5]) { form(c, E(x, 0, 6 - (x > 5 ? 1 : 0), 6.4), '#f0dcae', 0, 0, LW * .8); dot(c, x + .4, 0, x > 5 ? 3.2 : 4, L.glow, 4.4); dot(c, x + 1.2, .6, 1.6, INK, 2); dot(c, x - 1.2, -2, 1.1, '#fff'); }
      line(c, 'M1,9.5 L9,9.5 M3,8.4 L3,10.8 M6,8.4 L6,10.8', INK, LW * .4);
    } else if (hero === 'cass') {
      form(c, E(-15, -16, 5), '#ff8a2b', 2, 1); form(c, E(-3, -6, 13), '#a5583a', 5);
      form(c, S('M-4,-17 Q8,-20 16,-14 L16,4 Q13,14 5,15 Q-4,10 -6,-2Z'), L.trim, 5); glow(R(3, -7, 14, 7, 1.5));
    } else if (hero === 'wren') {
      for (const [x, y, col] of [[-27, -26, '#ffbe2e'], [-24, -31, '#2fa7a0'], [-17, -34, '#e8506e']]) form(c, S(`M-4,-15 Q${x * .4},${y} ${x},${y} Q${x * .8},${y * .5} -7,-11Z`), col, 2, 1, LW * .7);
      form(c, S('M-10,-8 L11,-8 Q12,6 6,12 Q-4,14 -9,8Z'), '#4a3150', 4); glow(S('M1,-4 L11,-4 L10,0 L2,0Z')); form(c, S('M-10,1 Q2,4 12,1 Q11,11 4,14 Q-6,14 -10,8Z'), L.scarf, 3, 1, LW * .8);
      form(c, S('M-10,-9 L-8,-19 Q0,-22 8,-19 L10,-9Z'), L.trim, 4); form(c, E(0, -9, 26, 4.6, -.05), L.trim, 3, 1.4);
    } else if (hero === 'dredge') {
      form(c, R(-4, -27, 8, 8, 2), '#f0b73e', 2, 1); form(c, E(0, -5, 17, 17), L.trim, 6); form(c, R(-15, 7, 30, 6, 2), '#f0b73e', 2, 1);
      form(c, E(6, -5, 9.5), '#f0b73e', 2, 1, LW * .8); glow(E(6, -5, 6.4)); line(c, 'M0,-5 L12,-5 M6,-11 L6,1', '#8a4a2a', 1.8);
    } else if (hero === 'halo') {
      line(c, E(-2, -30, 13, 4), INK, 6.5); line(c, E(-2, -30, 13, 4), L.glow, 3.4);
      form(c, S('M-13,-8 L13,-8 L11,12 Q0,15 -11,12Z'), '#54395c', 4); dot(c, 3, 0, 2.2, L.glow, 3); dot(c, 9, 0, 2, L.glow, 3);
      form(c, S('M-11,-9 Q-11,-23 0,-23 Q11,-23 11,-9Z'), L.trim, 4); form(c, E(0, -9, 21, 4.4), L.trim, 3, 1.4);
    } else {
      form(c, S('M-11,-6 L12,-6 Q13,6 7,12 Q-4,15 -10,9Z'), '#5b3540', 4);
      form(c, S('M-11,5 Q2,8 12,5 Q11,12 5,14 Q-6,15 -11,9Z'), L.scarf, 3, 1, LW * .8);
      glow(S('M-1,-3 L13,-3 L12.6,3.8 L1,3.8Z')); line(c, 'M3,.2 L9,.2', '#fffbe6', 1.3);
      form(c, S('M-12,-10 Q-13,-23 -6,-26 Q0,-23 5,-26.5 Q13,-24 13,-11 Q0,-6 -12,-10Z'), L.trim, 5);
      form(c, S('M-12.6,-14 Q0,-10 13.4,-14.5 L13.6,-10 Q0,-5 -12.8,-9.5Z'), '#e0a63e', 2, 0, LW * .6);
      form(c, S('M-26,-10 Q-17,-11 -10,-10 Q2,-7 13,-11 Q22,-14 27,-11 Q25,-4 13,-3.6 Q0,-1.6 -12,-2.4 Q-23,-3 -26,-10Z'), L.trim, 3, 1.4);
    }
  }
  // Tip is always 38 units from the pivot so Art.muzzle holds for all weapons.
  function gun(c, w, el) {
    const G = ELEMENTS[el] ? ELEMENTS[el].color : '#ffcf6b', M = '#6d6470', D = '#8a4f33';
    if (w === 'shotgun') {
      form(c, S('M-7,-1 L4,-4 L6,3 L-5,8 Q-9,5 -7,-1Z'), D, 3, 1); form(c, R(5, -7, 33, 6, 2), M, 2, 1); form(c, R(5, -1.5, 33, 6, 2), M, 3, 1);
      form(c, R(16, -.5, 11, 7, 2), D, 2, 1); form(c, R(4, -7, 9, 11, 2), '#a0803f', 3, 1); dot(c, 8.5, -2, 2.4, G);
    } else if (w === 'rail') {
      form(c, S('M-14,-2 L3,-4 L4,3 L-6,4 L-13,9Z'), D, 3, 1); form(c, R(2, -4, 36, 5, 1.5), '#847a80', 2, 1);
      form(c, R(1, -5, 14, 9, 2), M, 3, 1); form(c, R(4, -11, 13, 5, 2), '#4c4250', 2, 1); dot(c, 16, -8.5, 1.6, G);
      for (const x of [20, 25, 30]) { c.fillStyle = G; c.fillRect(x, -3, 2.4, 3); } form(c, R(33, -5.5, 5, 8, 1), M, 2, 1);
    } else if (w === 'rocket') {
      form(c, R(-14, -9, 46, 13, 4), '#7b8a5c', 5, 1.5); form(c, R(28, -11, 10, 17, 3), M, 4, 1.5); dot(c, 37, -2.5, 2, INK, 6);
      form(c, R(-1, -10, 5, 15, 1), '#e0a63e', 2, 1); form(c, R(8, 2, 5, 9, 2), D, 2, 1); c.fillStyle = G; c.fillRect(10, -5, 12, 3);
    } else if (w === 'flame') {
      form(c, S('M-9,0 L4,-3 L5,4 L-8,8Z'), D, 3, 1); form(c, R(4, -2, 24, 6, 2), M, 2, 1); form(c, R(-5, -11, 22, 9, 4), '#d8432f', 3, 1.4); form(c, R(0, -11, 4, 9, 1), '#f0b73e', 1, 0);
      form(c, S('M25,-1 L36,-7 L36,8 L25,4Z'), '#4c4250', 3, 1); c.fillStyle = G; c.fill(S('M34,-3 L42,.5 L34,4Z'));
    } else if (w === 'blade') {
      form(c, S('M-9,0 L6,-4 L7,4 L-8,8Z'), D, 3, 1); form(c, R(4, -3, 30, 6, 2), M, 2, 1);
      form(c, poly(Array.from({ length: 18 }, (_, i) => { const a = (i % 2 ? i - 1.5 : i) / 18 * TAU, q = i % 2 ? 10 : 13.5; return [25 + cos(a) * q, -3 + sin(a) * q]; })), '#dcd5cf', 3, 1); line(c, E(25, -3, 6.4), G, 2.6); dot(c, 25, -3, 2.6, '#f0b73e');
    } else if (w === 'cannon') {
      form(c, S('M-10,0 L3,-5 L4,5 L-9,8Z'), D, 3, 1); form(c, R(1, -10, 30, 19, 7), M, 5, 1.6); for (const x of [10, 22]) form(c, R(x, -11, 4, 21, 1), '#f0b73e', 1, 0); c.fillStyle = G; c.fillRect(16, -8.6, 3.6, 16);
      form(c, E(35, -.5, 6), '#5d5470', 3, 1); form(c, R(28, -12, 6, 23, 2), '#9a8f94', 3, 1);
    } else if (w === 'swarm') {
      form(c, S('M-10,0 L6,-4 L7,4 L-9,8Z'), D, 3, 1); for (const y of [-12, -4.5, 3]) { c.fillStyle = G; c.fill(S(`M34,${y} L41,${y + 3.6} L34,${y + 7.2}Z`)); form(c, R(8, y, 28, 7.6, 2), '#f2b035', 2, 1, 1.8); }
      for (const x of [13, 27]) { c.fillStyle = INK; c.fillRect(x, -13, 3, 24.6); }
    } else {
      form(c, S('M-4,-2 L6,-3 L7,4 L2,9 L-3,8Z'), D, 3, 1); form(c, R(3, -6, 25, 10, 2.5), M, 4, 1.5); form(c, R(26, -4.5, 12, 6, 2), '#9a8f94', 2, 1);
      form(c, R(12, 2, 6, 9, 1.5), '#4c4250', 2, 1); c.fillStyle = G; c.fillRect(7, -3, 14, 2.6); form(c, R(8, -9, 8, 3, 1), '#e0a63e', 1, .5, LW * .7);
    }
  }
  const boot = () => sprite('boot', 3, -9, -14, 20, 22, g => { form(g, R(-4, -12, 8, 12, 2), '#54404a', 3, 1); form(g, S('M-5,-3 L4,-3 Q10,-1 9.5,4 L-5,4Z'), '#6b3d2a', 2, 1); });
  const skirt = (hero, coat) => sprite('skirt' + coat.b + hero, 3, -28, -4, 56, 34, g => {
    form(g, S('M-11,-1 L11,-1 Q16,8 20,15 Q14,19 7,16 L4,6 L1,17 Q-9,22 -24,17 Q-16,9 -11,-1Z'), coat, 5);
    line(g, 'M-7,3 Q-9,11 -13,16', coat.d, 1.8); line(g, 'M4,6 L4,1', INK, 1.6); line(g, 'M-20,15.5 Q-9,19 0,15 M8,14 Q13,16.5 17,14', '#e6bf68', 1.4);
  });
  const torso = (hero, coat) => sprite('torso' + coat.b + hero, 3, -26, -22, 52, 36, g => {
    form(g, S('M-12,-10 Q0,-14 12,-10 L13,7 Q0,11 -13,7Z'), coat, 5);
    form(g, S('M2,-11 L9,-10 L8,8 L3,8Z'), '#e8cfa0', 2, 0, 1.6);
    line(g, 'M-10,-7 L9,5', INK, 6); line(g, 'M-10,-7 L9,5', '#8a5233', 3.4); for (let i = 0; i < 4; i++) dot(g, -7 + i * 4.4, -5 + i * 2.8, 1.2, '#ffd98a');
    form(g, R(-13, 3.5, 26, 5, 1.5), '#5a3527', 2, .8, 1.8); form(g, R(2, 3, 6, 6, 1), '#f0c357', 2, 1, 1.5);
    if (hero === 'marrow') { form(g, E(-12, -7, 9, 7.5), '#a39b93', 4, 1.5); dot(g, -14, -8, 1.2, '#5e5655'); dot(g, -9, -6, 1.2, '#5e5655'); }
    else form(g, S('M-14,-11 Q-7,-15 0,-10 Q-5,-2 -15,-2Z'), coat, 3, 1.4, 2);
  });
  const headSpr = (hero, coat) => sprite('head' + hero + coat.b, 3, -32, -36, 64, 56, g => head(g, hero, coat));
  const gunSpr = (w, el) => sprite('gun' + w + el, 3, -20, -16, 62, 32, g => gun(g, w, el));

  function ribbon(c, x, y, len, drop, t, w, col, lw = 2.2) {
    const a = [], b = [];
    for (let i = 0; i <= 6; i++) { // the tail is notched
      const f = i / 6, wv = sin(t * 9 - f * 5) * f * w * .8;
      const px = x - len * f, py = y + drop * f * f + wv, h = w * (.42 + f * .3);
      a.push([px, py - h]); b.push([px + (i === 6 ? 3 : 0), py + h]);
    }
    const p = poly([...a, [a[6][0] + w * .75, (a[6][1] + b[6][1]) / 2], ...b.reverse()]);
    c.fillStyle = col.b; c.fill(p);
    c.beginPath(); b.reverse().forEach((q, i) => c.lineTo(q[0], q[1] - w * .2)); c.strokeStyle = col.d; c.lineWidth = w * .4; c.lineCap = 'butt'; c.stroke();
    c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(p);
  }
  const PIVOT = -1;
  const muzzle = (x, y, aim) => ({ x: x + cos(aim) * 38, y: y + PIVOT + sin(aim) * 38 });

  function hunter(c, h) {
    const hero = LOOK[h.hero] ? h.hero : 'vex', L = LOOK[hero], coat = coatOf(h.coat), t = h.t || 0, aim = h.aim || 0;
    const face = h.face || (cos(aim) < 0 ? -1 : 1), mv = !!h.moving, ph = t * 13;
    const q = s => h.flash > 0 ? tint(s, '#ffffff', .8) : s;
    c.save(); c.translate(h.x, h.y);
    shadow(c, 5, 23, 23, 8);
    if (h.me) { c.strokeStyle = 'rgba(255,246,214,.75)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 22, 22, 9, 0, 0, TAU); c.stroke(); }
    if (h.down) {
      c.translate(0, 10); c.scale(face, 1); c.rotate(-1.35); c.translate(0, -4);
      put(c, q(skirt(hero, coat))); put(c, q(torso(hero, coat))); c.translate(1, -19); put(c, q(headSpr(hero, coat)));
      c.restore(); return;
    }
    const lift = mv ? abs(sin(ph)) * 2.6 : sin(t * 3) * .7;
    const aimGun = () => {
      c.save(); c.translate(0, PIVOT - lift * .5); c.rotate(aim); if (cos(aim) < 0) c.scale(1, -1);
      put(c, q(gunSpr(h.weapon || 'blaster', h.el || '')));
      c.beginPath(); c.moveTo(-6, 3); c.lineTo(3, 4); c.strokeStyle = INK; c.lineWidth = 9.5; c.lineCap = 'round'; c.stroke(); c.strokeStyle = coat.b; c.lineWidth = 5.6; c.stroke();
      dot(c, 5, 3.5, 4.4, INK); dot(c, 5, 3.5, 2.9, '#a5663f'); dot(c, 18, 4, 4.2, INK); dot(c, 18, 4, 2.7, '#a5663f');
      c.restore();
    };
    const up = sin(aim) < -.35;
    if (h.dash) { c.transform(1.12, 0, -.28 * face, .92, 0, 0); }
    if (up) aimGun();
    c.save(); c.scale(face * L.wide, 1);
    for (const s of [1, -1]) { const a = sin(ph + (s > 0 ? 0 : PI)); c.save(); c.translate(s * 5.5 + (mv ? a * 5 : 0), 18 - (mv ? max(0, cos(ph + (s > 0 ? 0 : PI))) * 5 : 0)); if (mv) c.rotate(-a * .25); put(c, q(boot())); c.restore(); }
    c.translate(0, -lift);
    c.save(); c.translate(0, 4); c.transform(1 + sin(t * 4) * .015, 0, (mv ? -.28 : -.05) + sin(mv ? ph : t * 2.4) * .07, 1, 0, 0); put(c, q(skirt(hero, coat))); c.restore();
    ribbon(c, -5, -9, mv || h.dash ? 32 : 17, mv ? 3 : 17, mv ? t * 1.6 : t * .5, 7.5, shade(L.scarf));
    put(c, q(torso(hero, coat)));
    form(c, E(1, -9, 11, 4.4), L.scarf, 0, 0, 2.2);
    c.translate(1, -19 + sin(ph * .5) * (mv ? .8 : 0)); c.rotate(clamp(sin(aim), -1, 1) * .13);
    put(c, q(headSpr(hero, coat)));
    c.restore();
    if (!up) aimGun();
    c.restore();
  }

  // ---------- enemies, drawn facing right at phase ph (0..TAU) ----------
  const eye = (c, x, y, r, col = CORAL) => { dot(c, x, y, r + 1.6, INK); dot(c, x, y, r, col); dot(c, x + r * .25, y + r * .1, r * .42, INK, r * .62); dot(c, x - r * .35, y - r * .4, r * .3, '#fffbe8'); };
  const DRAW = {
    0(c, p) {
      const leg = (i, s) => { const a = sin(p + i * 2.1 + (s > 0 ? PI : 0)), x = -13 + i * 9, o = (i - 1) * 13 - 3, k = s > 0 ? -1 : -17; limb(c, `M${x},${2 + s * 3} L${x + o * .75 + a * 2},${k - max(0, a) * 3} L${x + o * 1.25 + a * 5},${12 + s * 3 - max(0, a) * 6}`, PLUM, 3.4); };
      for (let i = 0; i < 3; i++) leg(i, -1);
      form(c, S('M-24,-1 Q-25,-14 -12,-15 Q0,-14 1,-2 Q-2,9 -13,8 Q-23,8 -24,-1Z'), PLUM, 5);
      for (const x of [-19, -12, -5]) form(c, S(`M${x - 3},-12 L${x - 2},-21 L${x + 4},-13Z`), BONE, 2, .8, 1.8);
      line(c, 'M-20,0 Q-12,5 -4,1', CORAL, 2);
      form(c, S('M-5,-1 Q-3,-12 9,-11 Q21,-9 20,1 Q18,9 7,9 Q-4,8 -5,-1Z'), PLUM, 4);
      form(c, S('M13,6 Q20,8 19,15 Q12,14 9,8Z'), BONE, 2, .7, 1.8); form(c, S('M18,3 Q26,5 24,12 Q18,10 15,6Z'), BONE, 2, .7, 1.8);
      for (let i = 0; i < 3; i++) leg(i, 1);
      eye(c, 9.5, -4, 6.4);
    },
    1(c, p) {
      const b = sin(p) * 1.2, a = sin(p) * 3;
      form(c, S(`M-20,${8 - max(0, a)} Q-26,18 -15,19 L-4,19 L-6,8Z`), PLUM, 3); form(c, S(`M4,9 L6,${19 - max(0, -a)} L18,${19 - max(0, -a)} Q18,12 11,8Z`), PLUM, 3);
      form(c, S(`M-23,${6 + b} Q-26,${-13 + b} -8,${-17 + b} Q8,${-18 + b} 14,-7 Q20,6 10,14 Q-6,19 -18,14 Q-22,12 -23,6Z`), PLUM, 7);
      form(c, S('M-6,8 Q4,3 15,5 Q15,14 4,15 Q-4,15 -6,8Z'), '#c58a87', 3, 1, 1.8);
      form(c, S(`M5,-9 Q17,-12 30,-8 L34,-10 L36,3 L31,2 Q19,5 7,4 Q2,-3 5,-9Z`), PLUM, 4);
      line(c, 'M14,-9 L14,3 M21,-9 L21,2.6', PLUM.d, 2); dot(c, 35, -3.5, 2.8, INK, 6); dot(c, 35.2, -3.5, 1.7, CORAL, 4);
      form(c, E(-1, -17 + b, 8.5, 8), PLUM, 3); eye(c, 1, -18 + b, 5.4, CREAM);
      for (const [x, y, r] of [[-16, -7, 2.6], [-11, -1, 2], [-18, 2, 1.8]]) dot(c, x, y + b, r, '#c86a5a');
    },
    2(c, p) {
      const a = sin(p) * 3, A = { b: '#8b6a72', d: '#57394c', l: '#d3b1a2' };
      for (const s of [-1, 1]) form(c, R(s * 11 - 7, 12 - max(0, a * s), 15, 17, 4), PLUM, 5);
      form(c, S('M-34,2 Q-42,14 -36,23 Q-28,28 -22,20 L-20,2Z'), PLUM, 5);
      form(c, S('M-30,2 Q-32,-24 -8,-30 Q18,-33 27,-14 Q32,6 20,18 Q0,25 -20,18 Q-29,14 -30,2Z'), PLUM, 9);
      form(c, S('M-34,1 Q-37,-24 -15,-32 Q-2,-32 0,-21 Q-8,-4 -20,6Z'), A, 7, 2.4); line(c, 'M-29,-9 Q-20,-14 -8,-13 M-25,-20 Q-16,-24 -5,-23', INK, 2);
      for (const [x, y] of [[-22, -29], [-32, -18]]) form(c, S(`M${x - 5},${y + 6} L${x - 5},${y - 9} L${x + 6},${y + 3}Z`), BONE, 2, 1, 2);
      form(c, S('M1,-20 Q13,-28 25,-19 Q33,-7 28,5 Q16,13 5,5 Q-3,-8 1,-20Z'), A, 6, 2);
      form(c, S('M2,-17 Q-4,-34 12,-41 Q8,-30 14,-22Z'), BONE, 4, 1.4); form(c, S('M20,-20 Q26,-36 43,-34 Q34,-27 31,-13Z'), BONE, 4, 1.4);
      form(c, S('M5,-9 L30,-9 L28,-1 L7,-1Z'), INK, 0, 0, 1); dot(c, 13, -5, 3.4, CORAL, 2.6); dot(c, 24, -5, 3.2, CORAL, 2.6); dot(c, 12, -6, 1.1, CREAM); dot(c, 23, -6, 1.1, CREAM);
      for (const x of [11, 17, 23]) form(c, S(`M${x - 3},4 L${x},11 L${x + 3},4Z`), BONE, 0, 0, 1.5);
      form(c, S(`M10,10 Q26,2 33,13 Q36,${25 + a * .5} 25,28 Q12,27 10,10Z`), A, 6, 2); line(c, 'M19,21 L19,27 M25,21 L25,27', INK, 2);
    },
    3(c, p) {
      const a = sin(p), sw = 1 + a * .035;
      for (const s of [-1, 1]) { const k = max(0, sin(p + (s > 0 ? 0 : PI))) * 4; limb(c, `M${s * 7},12 L${s * 9},${20 - k}`, PLUM, 3.6); form(c, E(s * 9 + 2, 22 - k, 6, 3.4), PLUM, 2, .8, 2); }
      c.save(); c.translate(0, -3); c.scale(sw, sw);
      for (let i = 0; i < 9; i++) { const g = -PI / 2 + (i - 4) * .62 + .1; c.save(); c.rotate(g); form(c, S('M15,-5.5 L31,0 L15,5.5Z'), i % 2 ? '#e88a5c' : BONE, 3, 1, 2.2); c.restore(); }
      form(c, E(0, 0, 21, 20), { b: '#6b2f4c', d: '#3b1734', l: '#b5637a' }, 9);
      line(c, 'M-16,-5 L-9,-9 L-7,-16 M-9,-9 L-4,-3 M-15,8 L-8,7 L-4,14 M12,-15 L10,-9 L16,-6 M10,14 L14,8', CORAL, 3); line(c, 'M-16,-5 L-9,-9 L-7,-16 M-15,8 L-8,7 L-4,14 M12,-15 L10,-9 L16,-6', '#ffd08a', 1.1);
      eye(c, 6, 0, 7.5, CREAM); line(c, 'M-2,-10 L8,-8 M0,13 Q6,9 12,12', INK, 2.6);
      c.restore();
    },
    4(c, p) {
      const T = { b: '#7a3f62', d: '#46203f', l: '#c97f8e' };
      for (let i = 0; i < 5; i++) { const x = -14 + i * 7, w = sin(p + i * 1.3) * 5; limb(c, `M${x},2 Q${x + w},10 ${x - w * .6},${17 + (i % 2) * 5} T${x + w * .5},${27 + (i % 2) * 4}`, i % 2 ? T : PLUM, 2.8); }
      const s = sin(p) * 1.5;
      form(c, S(`M${-23 - s},4 Q-27,-25 0,${-31 + s} Q27,-25 ${23 + s},4 Q17,10 12,4 Q6,11 0,5 Q-6,11 -12,4 Q-17,10 ${-23 - s},4Z`), T, 8, 2.4);
      form(c, S('M-14,-2 Q-15,-20 1,-21 Q17,-20 16,-2 Q1,4 -14,-2Z'), { b: '#ffb45e', d: '#f07b45', l: '#ffe9ad' }, 5, 3, 2.2);
      dot(c, 3, -9, 6, INK, 7.4); dot(c, 3, -9, 4.2, '#fff3cf', 5.6); dot(c, 4.4, -8.4, 1.8, INK, 3); line(c, 'M-15,-3 L-13,-19 M17,-3 L15,-19', INK, 2);
      form(c, S('M-7,-28 L-4,-36 Q0,-39 4,-36 L7,-28Z'), BONE, 3, 1);
    },
    // Warden Brask
    10(c, p) {
      const a = sin(p), I = { b: '#a8603c', d: '#64301f', l: '#f0a768' }, F = { b: '#6a4a43', d: '#3d2529', l: '#a57f6c' }, br = a * 1.6;
      form(c, S(`M-46,-34 Q-78,10 ${-70 - a * 4},58 L-52,50 L-44,62 L-30,50 L-10,60 L20,48 L34,-30Z`), '#8c2f2f', 10, 3);
      for (const s of [-1, 1]) { const y = max(0, a * s) * 5; form(c, R(s * 21 - 15, 26 - y, 30, 34, 6), F, 9); form(c, R(s * 21 - 17, 48 - y, 38, 14, 5), I, 5); form(c, E(s * 21 + 1, 34 - y, 9, 8), I, 4); }
      form(c, S('M-60,-14 Q-82,6 -76,32 L-54,34 Q-48,10 -42,-4Z'), F, 8); form(c, R(-86, 22, 36, 28, 9), I, 9, 3); line(c, 'M-78,42 L-78,49 M-69,42 L-69,49 M-60,42 L-60,49', INK, 3);
      form(c, S(`M-46,${-34 + br} Q0,-54 46,${-34 + br} L42,14 Q34,34 0,36 Q-34,34 -42,14Z`), I, 14, 3);
      line(c, 'M0,-34 L0,8 M-38,-4 Q0,8 40,-4', INK, 2.5); for (const [x, y] of [[-30, -20], [-30, 4], [30, 4], [14, -22], [-14, 2], [14, 2]]) { dot(c, x, y, 3.4, INK); dot(c, x - .6, y - .6, 2, '#ffd9a0'); }
      form(c, R(-43, 12, 86, 12, 3), '#4a2b2a', 5, 1.5); form(c, E(0, 18, 11, 11), '#e8b84a', 5, 2); form(c, S('M-3,14 A4,4 0 1 1 3,14 L5,25 L-5,25Z'), INK, 0, 0, 0);
      line(c, 'M24,24 Q34,46 48,34', INK, 6); line(c, 'M24,24 Q34,46 48,34', '#c9b48f', 2.6);
      for (const s of [-1, 1]) { const y = br; form(c, S(`M${s * 28},${-46 + y} Q${s * 62},${-58 + y} ${s * 74},${-22 + y} Q${s * 66},${-4 + y} ${s * 44},${-10 + y} Q${s * 30},${-22 + y} ${s * 28},${-46 + y}Z`), I, 10, 3); for (const k of [0, 1, 2]) form(c, S(`M${s * (44 + k * 10) - 5},${-46 + k * 8 + y} l${s * 6 + 3},-16 l7,16Z`), BONE, 3, 1, 2); }
      form(c, S('M56,-14 Q80,-2 82,20 L62,30 Q54,12 42,-2Z'), F, 8); form(c, R(56, 18, 36, 28, 9), I, 9, 3); line(c, 'M66,38 L66,45 M75,38 L75,45 M84,38 L84,45', INK, 3);
      c.save(); c.translate(6, -44 + br * 1.4);
      for (const s of [-1, 1]) { c.save(); c.scale(s, 1); const H = S('M8,-22 Q32,-44 50,-22 Q60,4 40,16 Q24,20 22,6 Q24,-2 33,1 Q40,0 37,-10 Q28,-20 13,-4Z'); form(c, H, BONE, s > 0 ? 8 : 3, 2.6); line(c, 'M20,-30 L23,-13 M32,-33 L32,-15 M44,-27 L37,-12 M52,-14 L39,-5 M53,2 L40,2 M45,14 L36,4 M31,17 L31,4', '#8f6f55', 2.2); c.restore(); }
      form(c, S('M-19,-22 Q0,-34 19,-22 L18,4 Q14,28 8,34 L-8,34 Q-14,28 -18,4Z'), '#c9ac86', 8, 2.6);
      form(c, S('M-20,-23 Q0,-37 20,-23 L18,-8 L6,-4 L4,14 L-4,14 L-6,-4 L-18,-8Z'), I, 6, 2.4);
      for (const s of [-1, 1]) { form(c, S(`M${s * 5},-1 L${s * 18},-6 L${s * 15},5 L${s * 6},6Z`), INK, 0, 0, 1); dot(c, s * 11, 1, 4, CORAL, 3); dot(c, s * 11 - 1, 0, 1.4, CREAM); dot(c, s * 4, 27, 2.2, INK, 3); }
      form(c, E(0, 34, 7, 6), '#e8b84a', 3, 1); dot(c, 0, 35, 3, INK); c.restore();
    },
    // Mother Static
    11(c, p) {
      const a = sin(p), Q = { b: '#c98546', d: '#7c4130', l: '#ffd58c' }, Y = '#ffe14d', V = { b: '#74375a', d: '#421c3c', l: '#bd6f86' };
      const rods = front => { for (let i = 0; i < 6; i++) { const g = p / 6 + i * TAU / 6; /* one sixth of a turn per loop, so the loop is seamless */ if ((sin(g) > 0) !== front) continue; const x = cos(g) * 84, y = sin(g) * 24 - 6; c.save(); c.translate(x, y); c.rotate(cos(g) * .22); form(c, R(-5, -26, 10, 50, 3), '#77656c', 4, 1.5); form(c, R(-7, -18, 14, 7, 2), Q, 2, 1); form(c, R(-7, 8, 14, 7, 2), Q, 2, 1); form(c, E(0, -29, 7), Y, 3, 1.5); c.restore(); } };
      rods(false);
      for (let i = 0; i < 6; i++) { const x = -34 + i * 14, w = sin(p + i) * 6; limb(c, `M${x * .8},28 Q${x + w},44 ${x - w},${58 + (i % 2) * 8}`, i % 2 ? V : PLUM, 7); dot(c, x - w, 60 + (i % 2) * 8, 3, Y); }
      form(c, S(`M-20,-34 Q0,-42 20,-34 Q26,-6 46,28 Q50,${44 + a * 3} 36,42 Q26,34 18,46 Q8,36 0,48 Q-9,36 -18,46 Q-26,34 -36,42 Q-50,${44 - a * 3} -46,28 Q-26,-6 -20,-34Z`), V, 13, 3);
      form(c, S('M-9,-28 L9,-28 L16,30 Q0,38 -16,30Z'), PLUM, 5, 2); for (let i = 0; i < 4; i++) { form(c, R(-11 - i * 1.5, -8 + i * 10, 22 + i * 3, 5, 2), Q, 2, 1, 2); }
      for (const s of [-1, 1]) { const y = a * 4 * s; limb(c, `M${s * 20},-26 Q${s * 46},${-20 + y} ${s * 54},${-2 + y}`, V, 10); form(c, E(s * 55, y, 9), Q, 4, 2); for (const k of [-1, 0, 1]) limb(c, `M${s * 57},${4 + y} l${s * (5 + k * 5)},${13 - abs(k) * 3}`, PLUM, 3); }
      form(c, S('M-32,-32 Q-18,-54 0,-46 Q18,-54 32,-32 Q16,-22 0,-22 Q-16,-22 -32,-32Z'), Q, 7, 2.4);
      c.save(); c.translate(2, -58 + a * 1.5);
      form(c, S('M-20,-10 Q-30,14 -22,26 L-10,16 L12,16 L22,26 Q30,10 20,-12Z'), PLUM, 5);
      for (let i = 0; i < 4; i++) { form(c, R(-23 + i * 3.6, -24 - i * 9, 46 - i * 7.2, 9.5, 4.5), Q, 4, 2); }
      line(c, 'M0,-52 L0,-62', INK, 6); form(c, E(0, -66, 9), Y, 4, 3);
      for (const s of [-1, 1]) { limb(c, `M${s * 18},-20 Q${s * 38},-26 ${s * 38},-46`, Q, 5); form(c, E(s * 38, -50, 6.5), Y, 3, 2); }
      const z = fl(p * 2) % 2 ? 4 : -4; line(c, `M-36,-54 L-24,${-60 + z} L-18,${-54 - z} L-6,-66 M8,-68 L18,${-58 + z} L26,${-64 - z} L36,-54`, '#fff8c9', 2.4);
      form(c, S('M-16,-15 Q0,-22 16,-15 Q19,4 8,16 L0,20 L-8,16 Q-19,4 -16,-15Z'), '#f3dfc2', 5, 2);
      for (const s of [-1, 1]) { form(c, S(`M${s * 3},-1 Q${s * 8},-8 ${s * 14},-5 Q${s * 11},3 ${s * 4},3Z`), INK, 0, 0, 1); dot(c, s * 8.5, -1.6, 3, CORAL, 2.4); line(c, `M${s * 8},5 L${s * 7},11`, CORAL, 1.8); }
      line(c, 'M-4,12 Q0,9.5 4,12', INK, 2); c.restore();
      rods(true);
    },
    // The Tollkeeper
    12(c, p) {
      const a = sin(p), W = { b: '#d8b57a', d: '#8f5f49', l: '#fff0c4' }, K = { b: '#b1523c', d: '#6b2630', l: '#f29a6b' }, G = '#6d6470';
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = sin(p + i * 2 + s), x = s * (30 + i * 9); limb(c, `M${x},22 L${x + s * (17 + i * 3)},${4 + i * 9 - max(0, l) * 5} L${x + s * (22 + i * 3) + l * 3},${42 + i * 7 - max(0, l) * 6}`, K, 8); }
      form(c, S('M-54,28 Q-56,-4 0,-6 Q56,-4 54,28 Q40,50 0,50 Q-40,50 -54,28Z'), K, 12, 3);
      const b = a * 1.4; c.save(); c.translate(0, b);
      form(c, S('M-46,18 L-42,-56 L42,-56 L46,18 Q0,30 -46,18Z'), W, 12, 3); line(c, 'M-45,2 L-26,4 M-43,-22 L-28,-21 M30,3 L45,1 M31,-26 L43,-27 M-44,-40 L-30,-39', '#8f5f49', 2.2);
      form(c, R(-28, -46, 52, 38, 3), '#5a3527', 0, 0); c.fillStyle = '#ffc457'; c.fillRect(-24, -42, 44, 30); c.fillStyle = '#ffe49a'; c.fillRect(-24, -42, 20, 30);
      form(c, S('M-18,-12 Q-20,-34 -2,-35 Q16,-34 15,-12Z'), PLUM, 5); eye(c, -6, -23, 5.4); eye(c, 7, -23, 4.6); line(c, 'M-2,-42 L-2,-35', INK, 2);
      form(c, R(-33, -12, 62, 8, 2), '#8a4f33', 3, 1.5);
      const roof = S('M-56,-52 L-46,-72 L46,-72 L56,-52 Q48,-42 40,-52 Q32,-42 24,-52 Q16,-42 8,-52 Q0,-42 -8,-52 Q-16,-42 -24,-52 Q-32,-42 -40,-52 Q-48,-42 -56,-52Z'); form(c, roof, '#c9432f', 5, 2.4);
      c.save(); c.clip(roof); c.fillStyle = '#f6e3bb'; for (const x of [-40, -8, 24]) { c.beginPath(); c.moveTo(x, -42); c.lineTo(x * .84, -74); c.lineTo((x + 16) * .84, -74); c.lineTo(x + 16, -42); c.fill(); } c.restore(); line(c, roof, INK, LW);
      for (const s of [-1, 1]) { c.save(); c.translate(s * 30, -80); c.rotate(s > 0 ? -.14 : -.3); if (s < 0) c.scale(-1, 1); form(c, R(-16, -10, 24, 20, 6), G, 6, 2); form(c, R(4, -8, 30, 15, 3), G, 6, 2); form(c, R(29, -11, 9, 21, 3), '#8f8088', 5, 2); dot(c, 38, -.5, 2.6, CORAL, 7); c.restore(); form(c, R(s * 30 - 12, -76, 24, 8, 2), '#5a3527', 3, 1); }
      form(c, R(-13, -92, 26, 18, 3), '#e8b84a', 5, 2); c.fillStyle = INK; c.font = '900 13px sans-serif'; c.textAlign = 'center'; c.fillText('PAY', 0, -78); c.restore();
      c.save(); c.translate(-40, 16); c.rotate(-.12 + a * .05); form(c, R(0, -4, 84, 9, 3), '#f6e3bb', 3, 0); c.fillStyle = '#c9432f'; for (let i = 0; i < 4; i++) c.fillRect(8 + i * 20, -2.5, 10, 6); line(c, R(0, -4, 84, 9, 3), INK, 2.5); form(c, E(2, 0, 8), G, 3, 2); c.restore();
      for (const s of [-1, 1]) { const o = (a * s + 1) * 4, big = s > 0 ? 1.25 : 1; c.save(); c.translate(s * 60, 26); c.scale(s * big, big); form(c, S('M-14,4 Q-6,-10 6,-6 L6,10 Q-6,16 -14,4Z'), K, 5, 2); form(c, S(`M2,4 Q4,-26 28,${-27 - o} Q24,-14 30,${-9 - o * .4} Q20,-2 18,6Z`), K, 7, 2.6); form(c, S(`M2,0 Q22,-6 36,${-13 + o} Q38,8 20,15 Q6,17 2,8Z`), K, 7, 2.6); line(c, `M22,${-14 - o} l3,4 M20,-3 l5,-2`, CREAM, 2.4); c.restore(); }
    },
    // Father Frost, kept simple
    14(c, p) {
      const br = sin(p) * 2, F = { b: '#9fc4d0', d: '#5b7d95', l: '#f2fcff' }, W = { b: '#eef6f4', d: '#a9c4cc', l: '#ffffff' }, H = '#a8ecff';
      for (const s of [-1, 1]) { limb(c, `M${s * 16},-74 Q${s * 44},-82 ${s * 48},${-112 + br} M${s * 34},-82 L${s * 62},-94 M${s * 42},-90 L${s * 28},-108`, shade(H), 7); form(c, R(s * 24 - 16, 34, 32, 24, 7), F, 6, 2.4); }
      for (const s of [-1, 1]) { form(c, S(`M${s * 38},-44 Q${s * 78},-36 ${s * 74},${14 + br * 2} L${s * 48},${16 + br * 2} Q${s * 50},-8 ${s * 36},-16Z`), F, 8, 2.6); form(c, E(s * 62, 20 + br * 2, 16, 14), W, 5, 2); }
      form(c, S(`M-46,-34 Q-34,-60 0,${-62 + br} Q34,-60 46,-34 Q58,20 42,46 Q0,58 -42,46 Q-58,20 -46,-34Z`), F, 14, 3.2);
      form(c, S(`M-26,${-58 + br} Q-26,-88 0,-88 Q26,-88 26,${-58 + br} Q20,-46 0,-46 Q-20,-46 -26,${-58 + br}Z`), F, 7, 2.6);
      form(c, S('M-28,-56 Q0,-44 28,-56 Q34,-22 18,-4 L12,-12 L4,18 L-4,-8 L-14,8 L-16,-10 Q-34,-24 -28,-56Z'), W, 9, 2.6);
      for (const s of [-1, 1]) { dot(c, s * 10, -66, 5.4, INK); dot(c, s * 10, -66, 3.4, H); } line(c, 'M-18,-76 L-4,-71 M18,-76 L4,-71', '#ffffff', 5); line(c, 'M-30,30 L-24,40 M20,26 L28,38', H, 3.4);
    },
    // Old Cinder
    13(c, p) {
      const a = sin(p), I = { b: '#6b4b4e', d: '#38222c', l: '#b58a78' }, B = { b: '#93503a', d: '#542729', l: '#dc9160' }, br = a * 2;
      for (const s of [-1, 1]) { form(c, S(`M${s * 24 - 8},-58 L${s * 42 - 8},${-98 + br} L${s * 42 + 10},${-98 + br} L${s * 38 + 10},-48Z`), I, 7, 2); form(c, R(s * 42 - 13, -106 + br, 28, 12, 3), B, 4, 2); dot(c, s * 42 + 1, -105 + br, 10, '#ff8a3c', 3); const f = (p / TAU + (s > 0 ? .5 : 0)) % 1; c.globalAlpha = (1 - f) * .7; dot(c, s * 42 - f * 12, -114 - f * 16, 6 + f * 8, '#5b4048'); c.globalAlpha = 1; }
      for (const s of [-1, 1]) { const y = max(0, a * s) * 4; form(c, R(s * 26 - 15, 32 - y, 32, 26, 6), I, 8, 2.4); form(c, R(s * 26 - 19, 50 - y, 40, 13, 5), B, 5, 2); }
      const arm = s => { const y = a * 4 * s; form(c, S(`M${s * 44},-44 Q${s * 82},-46 ${s * 84},${-4 + y} L${s * 88},${20 + y} L${s * 62},${22 + y} Q${s * 58},-8 ${s * 42},-14Z`), I, 9, 2.6); form(c, E(s * 58, -38, 21, 18), B, 9, 3); form(c, R(s * 76 - 21, 14 + y, 42, 34, 10), B, 10, 3); line(c, `M${s * 76 - 10},${36 + y} l0,10 M${s * 76 + 1},${36 + y} l0,10 M${s * 76 + 12},${36 + y} l0,9`, INK, 3); line(c, `M${s * 66},${4 + y} L${s * 82},${2 + y}`, CORAL, 3); };
      arm(-1);
      form(c, S(`M-50,-30 Q-40,-62 0,${-64 + br} Q40,-62 50,-30 Q62,14 40,42 Q0,56 -40,42 Q-62,14 -50,-30Z`), I, 15, 3.4);
      line(c, 'M-50,-24 Q0,-36 50,-24', INK, 6); line(c, 'M-50,-24 Q0,-36 50,-24', B.b, 3); for (let i = -2; i <= 2; i++) dot(c, i * 19, -31 + abs(i) * 2, 2.6, '#e9b98d');
      form(c, E(0, 10, 36, 32), B, 6, 3); const m = E(0, 10, 28, 25); c.fillStyle = '#c93c24'; c.fill(m); c.save(); c.clip(m); dot(c, 0, 20, 26 + br, '#ff7a2e', 20 + br); dot(c, 0, 26, 19 + br, '#ffb83f', 14 + br);
      c.fillStyle = '#fff0b0'; c.beginPath(); c.moveTo(-15, 36); c.quadraticCurveTo(-14, 18 - br * 2, -8, 14 + br); c.quadraticCurveTo(-5, 22, -1, 8 - br * 2); c.quadraticCurveTo(5, 22, 9, 15 - br); c.quadraticCurveTo(15, 24, 14, 36); c.fill(); c.restore(); line(c, m, INK, 3);
      line(c, 'M-15,-12 L-15,32 M0,-15 L0,35 M15,-12 L15,32', INK, 5.5); line(c, 'M-28,10 L28,10', INK, 4.5);
      line(c, 'M-46,2 L-41,14 L-46,24 M43,-10 L47,4 L42,16', CORAL, 3.4);
      c.save(); c.translate(5, -58 + br); form(c, S('M-21,6 Q-24,-21 0,-23 Q24,-21 21,6 L15,18 L-15,18Z'), B, 7, 2.6); form(c, S('M-24,-7 L24,-7 L22,-1 L-22,-1Z'), I, 2, 1.4, 2); for (const s of [-1, 1]) { dot(c, s * 9, 3.4, 6, INK, 4.6); dot(c, s * 9, 3.4, 4.4, '#ffd04f', 3); } form(c, S('M-15,10 L15,10 L22,30 L12,25 L6,35 L0,26 L-7,35 L-12,25 L-22,29Z'), '#d9c9b4', 5, 2); line(c, 'M-7,13 L7,13', '#ff7a2e', 2.6); c.restore();
      arm(1);
    },
  };
  const BASE = { 0: 17, 1: 20, 2: 30, 3: 22, 4: 24, 10: 62, 11: 58, 12: 60, 13: 64, 14: 63 };
  const NF = 8;
  function frame(type, i) {
    const boss = type >= 10, s = boss ? 2 : 3, H = boss ? 135 : type === 2 ? 50 : 42;
    return sprite(type + '|' + i, s, -H, -H, H * 2, H * 2 - (boss ? 50 : 0), g => {
      const o = canvas(H * 2 * s, (H * 2 - (boss ? 50 : 0)) * s), h = o.getContext('2d'); h.scale(s, s); h.translate(H, H); DRAW[type](h, i / NF * TAU);
      const halo = tint({ cv: o, x: -H, y: -H, w: H * 2, h: H * 2 - (boss ? 50 : 0) }, '#ffdcae', 1), k = boss ? 2 : 1.5;
      g.globalAlpha = .13; for (let n = 0; n < 8; n++) { g.save(); g.translate(cos(n * PI / 4) * k, sin(n * PI / 4) * k); put(g, halo); g.restore(); }
      g.globalAlpha = 1; g.drawImage(o, -H, -H, H * 2, H * 2 - (boss ? 50 : 0));
    }, boss ? bossCache : cache);
  }
  function rift(c, r, f) { // f 0..1 open
    const w = r * 1.5 * f, h = r * (.25 + .45 * f), p = [];
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, k = i % 2 ? .62 : .95 + .3 * sin(i * 2.7); p.push([cos(a) * w * k, sin(a) * h * k]); }
    const q = poly(p); c.lineJoin = 'round'; c.strokeStyle = CORAL; c.lineWidth = 7; c.stroke(q); c.strokeStyle = CREAM; c.lineWidth = 2.5; c.stroke(q); c.fillStyle = '#2f1230'; c.fill(q);
  }
  function enemy(c, e, t) {
    const type = DRAW[e.t] ? e.t : { 5: 1, 6: 4, 7: 3, 8: 2 }[e.t] || 0, boss = type >= 10, k = e.r / BASE[type], r = e.r;
    c.save(); c.translate(e.x, e.y);
    if (e.sp > 0) { c.translate(0, r * .6); rift(c, r, clamp(1.15 - e.sp / .7, .12, 1)); c.restore(); return; }
    const slow = e.slow > 0, tele = e.tele > 0, off = (e.id || 0) * 1.7, fly = type === 4 || type === 11;
    const hz = boss ? 1 : type === 0 ? 2.4 : type === 4 ? .7 : 1.5;
    const i = fl(((t * hz * (slow ? .5 : 1) + off) % 1) * NF) % NF;
    const foot = boss ? 58 : { 0: 13, 1: 19, 2: 28, 3: 23, 4: 32 }[type];
    c.scale(k, k);
    const sw = BASE[type] * (fly ? .85 : 1.12);
    shadow(c, boss ? 8 : 4, foot, sw, sw * .36);
    if (tele) { const z = .5 + .5 * sin(t * 26); c.strokeStyle = CORAL; c.globalAlpha = .55 + .45 * z; c.lineWidth = boss ? 6 : 3.5; c.beginPath(); c.ellipse(0, foot, sw * (1.2 + z * .15), sw * (.46 + z * .05), 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    c.save(); c.translate(0, foot + (fly ? -7 + sin(t * 2.6 + off) * 4 : 0));
    let sx = 1, sy = 1;
    if (tele) { c.translate(sin(t * 70) * 1.6, 0); sx = 1.13; sy = .87; } else if (!boss) { const b = sin(t * hz * TAU + off); sx = 1 - b * .025; sy = 1 + b * .035; }
    c.scale((e.face || 1) * sx, sy); c.translate(0, -foot);
    let q = frame(type, i);
    if (e.flash > 0) q = tint(q, '#fff4e0', .78); else if (tele && sin(t * 26) > 0) q = tint(q, CORAL, .42); else if (slow) q = tint(q, '#a8ecff', .38);
    put(c, q); c.restore();
    if (slow) for (const x of [-.7, .1, .75]) { c.fillStyle = '#e4fbff'; c.strokeStyle = '#3f7c8c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x * sw - 5, foot + 4); c.lineTo(x * sw, foot - 10); c.lineTo(x * sw + 5, foot + 4); c.closePath(); c.fill(); c.stroke(); }
    if (e.burn > 0) for (let n = 0; n < 3; n++) { const f = (t * 1.7 + n / 3) % 1, x = (n - 1) * sw * .6 + sin(t * 9 + n) * 2, y = foot - 8 - f * sw * 1.1, z = (1 - f) * (boss ? 13 : 7); dot(c, x, y, z, '#ff6a2a', z * 1.4); dot(c, x, y + z * .4, z * .5, '#ffe08a', z * .8); }
    if (!boss && e.hp < e.max && e.max) { const w = sw * 1.5, y = -(type === 2 ? 50 : type === 3 ? 42 : 40); c.fillStyle = INK; c.fillRect(-w / 2 - 1.5, y - 1.5, w + 3, 6.5); c.fillStyle = CORAL; c.fillRect(-w / 2, y, w * clamp(e.hp / e.max, 0, 1), 3.5); }
    c.restore();
  }

  // ---------- shots and pickups ----------
  function shot(c, s) {
    const G = ELEMENTS[s.el] ? ELEMENTS[s.el].color : '#ffc94f', w = s.w;
    const q = sprite('shot' + w + s.el, 3, -44, -12, 62, 24, g => {
      const L = w === 'rail' ? 40 : w === 'rocket' ? 26 : w === 'shotgun' ? 13 : 20;
      if (w === 'flame') { g.globalAlpha = .4; dot(g, -4, 0, 9, G); g.globalAlpha = .85; dot(g, 0, 0, 6.5, G); dot(g, 1.5, 0, 3.4, '#fff3c0'); return; }
      if (w === 'blade') { form(g, poly(Array.from({ length: 12 }, (_, i) => { const a = (i % 2 ? i - 1.5 : i) / 12 * TAU, q = i % 2 ? 5 : 7.6; return [cos(a) * q, sin(a) * q]; })), '#dcd5cf', 1.5, .6, .7); line(g, E(0, 0, 3), G, 1.4); return; }
      if (w === 'cannon') { g.globalAlpha = .35; dot(g, -3, 0, 7.4, G); g.globalAlpha = 1; form(g, E(0, 0, 5), '#5d5470', 2, .8, .8); line(g, E(0, 0, 3.4), G, 1); return; }
      g.globalAlpha = .28; g.fillStyle = G; g.fill(S(`M10,0 Q6,-10 -4,-8 L${-L},0 L-4,8 Q6,10 10,0Z`)); g.globalAlpha = 1;
      if (w === 'rocket') { g.fillStyle = G; g.fill(S('M-6,-4 L-24,0 L-6,4Z')); form(g, S('M-9,-5 L5,-5 Q12,-3 13,0 Q12,3 5,5 L-9,5 L-13,8 L-12,-8Z'), '#c9d0a0', 3, 1, 2); dot(g, 5, 0, 2.6, G); return; }
      g.fillStyle = INK; g.fill(S(`M9,0 Q8,-6 0,-5.5 L${-L * .8},0 L0,5.5 Q8,6 9,0Z`)); g.fillStyle = G; g.fill(S(`M7.5,0 Q7,-4.4 0,-4 L${-L * .7},0 L0,4 Q7,4.4 7.5,0Z`)); dot(g, 1.5, 0, 4.4, '#fffbe2', 2.2);
    });
    const k = (s.r || 5) / (w === 'rocket' ? 8 : 5);
    c.save(); c.translate(s.x, s.y); c.rotate(Math.atan2(s.vy, s.vx)); c.scale(k, k); put(c, q); c.restore();
  }
  function eshot(c, b) {
    const k = b.k || 0;
    const q = sprite('eshot' + k, 3, -20, -20, 40, 40, g => {
      if (k === 1) { form(g, S('M17,0 L-3,-8 L-13,-3 L-13,3 L-3,8Z'), CORAL, 0, 0, 3); g.fillStyle = CREAM; g.fill(S('M12,0 L-3,-4 L-9,0 L-3,4Z')); return; }
      dot(g, 0, 0, 16, 'rgba(255,103,70,.3)'); dot(g, 0, 0, 12.6, '#4a1226'); dot(g, 0, 0, 10.4, k === 2 ? '#ff4a35' : CORAL); dot(g, -.8, -.8, 6, CREAM); if (k === 2) line(g, E(0, 0, 8.4), '#ffc07a', 1.4);
    });
    const s = (b.r || 7) / 10;
    c.save(); c.translate(b.x, b.y); if (k === 1) c.rotate(Math.atan2(b.vy, b.vx)); c.scale(s, s); put(c, q); c.restore();
  }
  function shard(c, x, y, t, big) {
    const s = big ? 1.7 : 1, b = sin(t * 5 + x) * 2;
    shadow(c, x + 1, y + 7 * s, 6 * s, 2.4 * s);
    const q = sprite('shard', 4, -9, -11, 18, 22, g => { form(g, S('M0,-9 L6,-1 L1,9 L-6,1Z'), { b: '#ffd34d', d: '#ee8f2f', l: '#fffbd8' }, 3, 2, 2); });
    c.save(); c.translate(x, y - 2 + b); c.rotate(sin(t * 3 + y) * .25); c.scale(s, s); put(c, q); c.restore();
  }
  function core(c, x, y, t) {
    shadow(c, x + 3, y + 18, 20, 7);
    c.strokeStyle = '#fff0b8'; c.lineWidth = 2.5; const f = t * .8 % 1; c.globalAlpha = 1 - f; c.beginPath(); c.ellipse(x, y + 18, 18 + f * 26, 7 + f * 10, 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
    const q = sprite('core', 3, -24, -28, 48, 56, g => { form(g, S('M0,-22 L15,-8 L12,12 L0,20 L-12,12 L-15,-8Z'), { b: '#4fc7b4', d: '#1f7a7c', l: '#d8fff0' }, 8, 3); line(g, 'M0,-22 L-3,-4 L-15,-8 M-3,-4 L0,20 M-3,-4 L15,-8', INK, 1.4); form(g, R(-17, -4, 34, 7, 2), '#e0a63e', 3, 1.5); dot(g, 0, -.5, 3.6, '#fffbe2'); });
    c.save(); c.translate(x, y - 6 + sin(t * 3) * 4); put(c, q); c.restore();
  }
  function drone(c, x, y, aim, t) {
    shadow(c, x + 3, y + 26, 10, 4);
    const q = sprite('drone', 3, -18, -16, 40, 32, g => { form(g, R(6, -2, 14, 6, 2), '#6d6470', 2, 1); form(g, E(0, 0, 11, 10), '#e0a63e', 5, 2); form(g, R(-11, -3, 14, 5, 2), '#6b3d2a', 2, 1, 1.6); dot(g, 5, -1, 4.6, INK); dot(g, 5, -1, 3, '#9ff5e2'); });
    c.save(); c.translate(x, y + sin(t * 4) * 3); line(c, `M${-13 * abs(cos(t * 30)) - 3},-14 L${13 * abs(cos(t * 30)) + 3},-14`, INK, 3); c.rotate(aim); if (cos(aim) < 0) c.scale(1, -1); put(c, q); c.restore();
  }
  function turret(c, x, y, aim, t) {
    shadow(c, x + 4, y + 16, 22, 8);
    const b = sprite('turB', 3, -26, -10, 52, 34, g => { for (const s of [-1, 0, 1]) limb(g, `M0,2 L${s * 17},${s ? 14 : 18}`, shade('#8a4f33'), 5); form(g, R(-11, -5, 22, 11, 3), '#c9432f', 4, 2); });
    const q = sprite('turG', 3, -22, -16, 60, 32, g => { form(g, R(4, -7, 26, 13, 3), '#6d6470', 5, 2); form(g, R(25, -9, 8, 17, 2), '#8f8088', 4, 1.5); form(g, R(-14, -10, 22, 20, 6), '#d8b57a', 6, 2); dot(g, -3, -2, 3, '#ffd34d'); });
    c.save(); c.translate(x, y); put(c, b); c.translate(0, -10 + sin(t * 20) * .4); c.rotate(aim); if (cos(aim) < 0) c.scale(1, -1); put(c, q); c.restore();
  }

  // ---------- ground ----------
  const FS = 1.5, MX = 150, MT = 110, MB = 260;
  function ground(b, seed, rocks = []) {
    biome = BIOMES[b] ? b : 'rustfall'; bossCache.clear();
    for (const k of [...cache.keys()]) if (k.startsWith('rock')) cache.delete(k);
    const B = BIOMES[biome], r = rngOf(hash(biome, seed)), W = WORLD.w, H = WORLD.h;
    if (!floor) floor = canvas((W + MX * 2) * FS, (H + MT + MB) * FS);
    const c = floor.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, floor.width, floor.height); c.scale(FS, FS); c.translate(MX, MT);
    const pts = [], jag = () => r() * 46 - 12, step = 95;
    for (let x = 0; x < W; x += step * (.6 + r() * .8)) pts.push([x, 14 - jag()]);
    for (let y = 0; y < H; y += step * (.6 + r() * .8)) pts.push([W - 10 + jag(), y]);
    const south = pts.length;
    for (let x = W; x > 0; x -= step * (.6 + r() * .8)) pts.push([x, H - 14 + jag()]);
    const west = pts.length;
    for (let y = H; y > 0; y -= step * (.6 + r() * .8)) pts.push([10 - jag(), y]);
    // cliff: facets hang from the south edge
    const edge = pts.slice(south - 1, west + 1), deep = edge.map(([x, y]) => [clamp(x + (W / 2 - x) * .05, 0, W), y + 95 + r() * 80]), cut = deep.map(() => 28 + r() * 34);
    const cl = poly([...edge, ...[...deep].reverse()]); c.fillStyle = B.edge; c.fill(cl);
    const el = mix(B.edge, B.dark, .5), ed = mix(B.edge, '#1c0b18', .45);
    for (let i = 0; i + 1 < edge.length; i++) { const lit = edge[i][1] > edge[i + 1][1] - 3; c.fillStyle = lit ? el : B.edge; c.fill(poly([edge[i], edge[i + 1], deep[i + 1], deep[i]])); c.fillStyle = ed; const q = deep[i], z = deep[i + 1]; c.globalAlpha = .7; c.fill(poly([[q[0], q[1] - cut[i]], [z[0], z[1] - cut[i + 1]], z, q])); c.globalAlpha = 1; line(c, `M${edge[i]} L${deep[i]}`, INK, 2); }
    c.save(); c.clip(cl); for (const o of [34, 58]) { const p = new Path2D(); edge.forEach(([x, y], i) => i ? p.lineTo(x, y + o + (i % 2) * 6) : p.moveTo(x, y + o)); line(c, p, mix(B.edge, B.light, .28), 4); } c.restore(); line(c, poly([...edge, ...[...deep].reverse()]), INK, 3.5);
    const top = poly(pts); form(c, top, { b: B.ground, d: B.dark, l: B.light }, 13, 9, 4);
    c.save(); c.clip(top);
    // broad tonal patches
    const blob = (x, y, R0, k = .45) => { const p = new Path2D(), n = 11, o = r() * 6; for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = R0 * (.75 + .25 * sin(i % n * 2.3 + o)); i ? p.lineTo(x + cos(a) * q, y + sin(a) * q * k) : p.moveTo(x + cos(a) * q, y + sin(a) * q * k); } return p; };
    for (let i = 0; i < 24; i++) { c.globalAlpha = .2; c.fillStyle = i % 2 ? B.dark : B.light; c.fill(blob(r() * W, r() * H, 90 + r() * 170)); }
    // slab seams: lit lower lip under a dark line
    const seam = (x, y, a, len, w, col) => { const p = new Path2D(); p.moveTo(x, y); for (let d = 0; d < len; d += 34) { a += (r() - .5) * .75; x += cos(a) * 34; y += sin(a) * 26; p.lineTo(x, y); } c.globalAlpha = .55; c.save(); c.translate(1.5, w * .8); line(c, p, B.light, w * .8); c.restore(); c.globalAlpha = .8; line(c, p, col, w); return p; };
    const crackCol = mix(B.dark, B.edge, .4);
    for (let i = 0; i < 9; i++) seam(r() * W, i % 2 ? 0 : H, i % 2 ? 1.2 + r() * .8 : -1.2 - r() * .8, 380 + r() * 600, 3.4, crackCol);
    for (let i = 0; i < 34; i++) seam(r() * W, r() * H, r() * TAU, 50 + r() * 100, 2.2, crackCol);
    c.globalAlpha = 1;
    for (let i = 0; i < 150; i++) { const x = r() * W, y = r() * H, s = 2 + r() * 5; dot(c, x + 1.5, y + 1.5, s, crackCol, s * .55); dot(c, x, y, s, r() < .5 ? B.light : B.ground, s * .55); }
    // biome decals, 2 of 3 near the rim so the middle stays calm
    const lw = LW; LW = 1.6; const soft = mix(B.edge, B.dark, .35);
    for (let i = 0; i < 95; i++) {
      let x = r() * W, y = r() * H; if (i % 3) { if (r() < .5) x = r() < .5 ? r() * 260 : W - r() * 260; else y = r() < .5 ? r() * 170 : H - r() * 170; }
      const s = .8 + r() * .7; if (rocks.some(q => (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + 26) ** 2)) continue;
      c.save(); c.translate(x, y); c.scale(r() < .5 ? s : -s, s); const kind = r();
      if (biome === 'rustfall') {
        if (kind < .28) { const bn = mix(BONE, B.light, .3); for (let n = 0; n < 4; n++) { line(c, `M${n * 9 - 14},7 Q${n * 9 - 21},-9 ${n * 9 - 9},-${15 - n * 2}`, soft, 5); line(c, `M${n * 9 - 14},7 Q${n * 9 - 21},-9 ${n * 9 - 9},-${15 - n * 2}`, bn, 2.8); } line(c, 'M-18,7 L20,8', soft, 5); line(c, 'M-18,7 L20,8', bn, 2.8); }
        else if (kind < .5) { form(c, S('M-14,2 L-6,-8 L9,-6 L15,3 L4,8Z'), mix(B.rock, B.dark, .5), 4, 1.4); dot(c, -2, -2, 1.4, B.light); dot(c, 6, -1, 1.4, B.light); }
        else if (kind < .6) { form(c, E(0, 0, 13, 7), mix(B.rock, B.dark, .4), 3, 1.4); dot(c, 0, 0, 6, B.dark, 3); }
        else for (let n = 0; n < 3; n++) line(c, `M${n * 5 - 5},4 L${n * 8 - 9},-7`, n === 1 ? '#a87437' : '#8f5a2f', 2);
      } else if (biome === 'mosswreck') {
        if (kind < .62) { for (let n = -2; n <= 2; n++) { c.fillStyle = n % 2 ? B.dark : mix(B.dark, B.light, .55); c.fill(S(`M${n * 4 - 3},4 Q${n * 5},-4 ${n * 7},${-13 + abs(n) * 2} Q${n * 5 + 4},-3 ${n * 4 + 3},4Z`)); } }
        else if (kind < .85) for (const [a, b2] of [[0, 0], [10, 5], [-9, 6]]) { const f = ['#fff3cf', '#f5b84c', '#ee8a6a'][fl(r() * 3)]; for (let n = 0; n < 5; n++) dot(c, a + cos(n * 1.257) * 3, b2 + sin(n * 1.257) * 2.4, 2.1, f); dot(c, a, b2, 1.6, '#c4662f'); }
        else { form(c, S('M-16,4 L-9,-7 L12,-9 L18,2 L6,8Z'), '#8b907c', 4, 1.4); line(c, 'M-6,-6 L-2,5', soft, 1.6); }
      } else if (biome === 'glasshollow') {
        if (kind < .6) for (const [a, h, g] of [[-8, 13, -.35], [7, 15, .3], [0, 23, 0]]) { c.save(); c.translate(a, 4); c.rotate(g); form(c, S(`M-4,0 L-5,${-h * .7} L0,${-h} L5,${-h * .7} L4,0Z`), { b: '#f3b6b4', d: '#b86b83', l: '#fff3e6' }, 4, 1.4, 1.4); c.restore(); }
        else { c.fillStyle = mix(B.light, '#ffffff', .4); c.fill(S('M-8,2 L-2,-3 L3,3Z M5,4 L10,-1 L13,5Z')); c.fillStyle = B.dark; c.fill(S('M-14,7 L-9,4 L-8,9Z')); }
      } else if (biome === 'cinderyard') {
        if (kind < .5) { const p = S('M-24,3 L-13,-3 L-5,4 L6,-4 L14,2 L25,-5 M-5,4 L-1,13 M6,-4 L3,-12'); line(c, p, B.edge, 7.5); line(c, p, '#d9502b', 3.6); line(c, p, '#ffb054', 1.3); }
        else { form(c, S('M-11,4 L-6,-6 L5,-7 L12,1 L4,6Z'), '#4a2c30', 4, 1.4); }
      } else if (kind < .5) { form(c, S('M-24,2 L-13,-8 L10,-9 L24,-1 L12,8 L-10,9Z'), { b: '#c3e0e2', d: '#9cc3c9', l: '#ffffff' }, 4, 2, 1.2); line(c, 'M-9,-8 L-3,0 L-8,8 M-3,0 L16,2', '#8fb7bf', 1.5); }
      else { c.fillStyle = '#ffffff'; c.fill(S('M-18,4 Q-10,-6 0,-5 Q12,-6 18,4Z')); c.fillStyle = B.dark; c.fill(S('M-18,4 Q0,9 18,4 Q0,6 -18,4Z')); }
      c.restore();
    }
    LW = lw;
    for (const q of rocks) { c.fillStyle = mix(B.dark, B.edge, .55); c.globalAlpha = .5; c.fill(E(q.x + q.r * .6, q.y + q.r * .32, q.r * 1.5, q.r * .62, .22)); c.globalAlpha = 1; for (let n = 0; n < 7; n++) { const a = r() * TAU, s = 3 + r() * 5; form(c, E(q.x + cos(a) * q.r * 1.25, q.y + sin(a) * q.r * .7, s, s * .7), mix(B.rock, B.ground, .35), 2, 1, 1.4); } }
    c.restore();
  }
  const drawGround = c => { if (floor) c.drawImage(floor, -MX, -MT, WORLD.w + MX * 2, WORLD.h + MT + MB); };

  function rock(c, q) {
    const B = BIOMES[biome], r0 = q.r, H = r0 * (biome === 'glasshollow' ? 2.2 : 1.55);
    const s = sprite('rock' + [fl(q.x), fl(q.y), r0], 2.5, -r0 * 1.5, -H - r0, r0 * 3, H + r0 * 2, g => {
      const r = rngOf(hash(fl(q.x), fl(q.y))), col = shade(B.rock); col.d = mix(B.rock, B.edge, .75); col.l = mix(B.rock, B.light, .6);
      if (biome === 'glasshollow') { for (const [x, h, w, a] of [[-.55, .6, .36, -.24], [.6, .7, .36, .26], [.05, 1, .5, .03], [-.2, .42, .34, -.1], [.35, .36, .3, .14]]) { g.save(); g.translate(x * r0, r0 * .42); g.rotate(a); const X = w * r0, Y = -h * (H + r0 * .35); form(g, poly([[-X, 0], [-X, Y * .78], [-X * .1, Y], [X, Y * .72], [X, 0], [0, r0 * .14]]), { b: '#d98a9c', d: '#a4557a', l: '#ffe0d6' }, 0, 2.5); g.fillStyle = '#a4557a'; g.fill(poly([[X * .25, Y * .8], [X * .93, Y * .7], [X * .93, -1], [X * .25, r0 * .08]])); line(g, poly([[-X * .5, Y * .7], [-X * .5, Y * .3]]), '#ffeade', 2.4); g.restore(); } return; }
      const n = 9, top = [], bot = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, k = .86 + r() * .2; top.push([cos(a) * r0 * k * .88, -H + sin(a) * r0 * .5 * k]); bot.push([cos(a) * r0 * 1.06, sin(a) * r0 * .55]); }
      const lx = -r0 * 1.06, rx = r0 * 1.06, side = S(`M${-r0 * .9},${-H} L${-r0 * .8},${-H * .55} L${lx},0 Q${-r0 * .6},${r0 * .55} 0,${r0 * .56} Q${r0 * .7},${r0 * .55} ${rx},0 L${r0 * .82},${-H * .5} L${r0 * .92},${-H}Z`);
      form(g, side, col, 0, 3); g.save(); g.clip(side); g.fillStyle = col.d; g.fill(S(`M${r0 * .15},${-H} L${r0 * .3},${-H * .5} L${r0 * .1},${r0} L${r0 * 2},${r0} L${r0 * 2},${-H}Z`)); g.fillStyle = mix(col.b, col.d, .5); g.fill(S(`M${-r0 * .35},${-H} L${-r0 * .2},${-H * .4} L${-r0 * .45},${r0} L${r0 * .12},${r0} L${r0 * .3},${-H * .5} L${r0 * .15},${-H}Z`));
      line(g, `M${-r0},${-H * .3} L${-r0 * .3},${-H * .22} L${r0},${-H * .3} M${-r0},${-H * .68} L${-r0 * .2},${-H * .6} L${r0},${-H * .68}`, col.d, 2.5);
      if (biome === 'cinderyard') { const p = `M${-r0 * .5},${-H * .9} L${-r0 * .25},${-H * .55} L${-r0 * .5},${-H * .25} L${-r0 * .1},${r0 * .5} M${-r0 * .25},${-H * .55} L${r0 * .4},${-H * .3} L${r0 * .5},${r0 * .3}`; line(g, p, INK, 8); line(g, p, '#e0532c', 4.5); line(g, p, '#ffc062', 1.6); }
      g.restore(); line(g, side, INK, LW);
      const cap = biome === 'mosswreck' ? { b: '#86ab4c', d: '#567a3a', l: '#c3d97c' } : biome === 'palecap' ? { b: '#eef6f2', d: '#b5d2d6', l: '#ffffff' } : { b: mix(B.rock, B.light, .42), d: mix(B.rock, B.ground, .3), l: mix(B.light, '#fff4d8', .4) };
      if (biome === 'mosswreck' || biome === 'palecap') { let d = `M${-r0 * .98},${-H}`; for (let i = 0; i < 5; i++) d += ` q${r0 * .2},${r0 * (.45 + r() * .5)} ${r0 * .392},0`; form(g, S(d + ` Q0,${-H - r0 * .3} ${-r0 * .98},${-H}Z`), cap, 4, 0); }
      form(g, poly(top), cap, 5, 3); line(g, `M${-r0 * .3},${-H - r0 * .1} L0,${-H + r0 * .08} L${r0 * .4},${-H - r0 * .05}`, cap.d, 2);
    });
    c.save(); c.translate(q.x, q.y); put(c, s); c.restore();
  }

  // ---------- sky, planet, menu ----------
  function chunk(c, B, seed) { // floating land piece about 120 wide, origin centre of its top
    const r = rngOf(seed), t = [], b = [];
    for (let i = 0; i <= 7; i++) { const x = -60 + i * 120 / 7; t.push([x, -sin(i / 7 * PI) * 13 + r() * 5]); b.push([x * .92, 9 + sin(i / 7 * PI) * (30 + r() * 38)]); }
    form(c, poly([...t, ...b.reverse()]), { b: mix(B.edge, B.dark, .35), d: B.edge, l: B.dark }, 14, 0, 0);
    const p = poly([...t, [48, 12], [20, 16], [-8, 11], [-34, 17], [-52, 9]]); form(c, p, { b: B.ground, d: B.dark, l: B.light }, 5, 3, 0);
  }
  const chunkSpr = (B, key, i) => sprite('chunk' + key + i, 2, -66, -24, 132, 110, g => chunk(g, B, i * 77 + 5));
  function drawSky(c, W, H, b, cx = 0, cy = 0, t = 0) {
    const B = BIOMES[b] || BIOMES.rustfall, key = 'sky' + b + fl(W) + 'x' + fl(H);
    if (!cache.has(key)) for (const k of [...cache.keys()]) if (k.startsWith('sky')) cache.delete(k);
    const q = sprite(key, 1, 0, 0, W, H, g => {
      const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, B.sky2); l.addColorStop(1, B.sky); g.fillStyle = l; g.fillRect(0, 0, W, H);
      g.globalAlpha = .4; dot(g, W * .78, H * .3, H * .3, mix(B.sky, '#ffffff', .45)); g.globalAlpha = .3; for (let i = 0; i < 7; i++) dot(g, W * ((i * .37) % 1), H * (.55 + i * .07), W * .2, mix(B.sky, '#ffffff', .4), H * .025);
    });
    c.drawImage(q.cv, 0, 0, W, H);
    for (let i = 0; i < 11; i++) {
      const d = .12 + (i % 4) * .09, sw = W + 300, sh = H + 260, s = .45 + d * 1.6;
      const x = (((i * 211.7 - cx * d + t * (2 + i % 3)) % sw) + sw) % sw - 150, y = (((i * 137.3 - cy * d) % sh) + sh) % sh - 90 + sin(t * .6 + i) * 5;
      c.save(); c.globalAlpha = .45 + d; c.translate(x, y); c.scale(s, s); put(c, chunkSpr(B, b, i % 4)); c.restore();
    }
  }
  function planet(c, R0, B, seed, gapCol, ink = 0) {
    const r = rngOf(seed), disc = E(0, 0, R0);
    c.fillStyle = B.ground; c.fill(disc); c.save(); c.clip(disc);
    for (let i = 0; i < 7; i++) { const y = -R0 + (i + .5) * R0 * .3, h = R0 * (.05 + r() * .05), o = r() * 9, p = new Path2D(); for (let n = 0; n <= 40; n++) p.lineTo(-R0 + n * R0 / 20, y + sin(n * .3 + o) * h * .5 + sin(n * .11 + o) * h); for (let n = 40; n >= 0; n--) p.lineTo(-R0 + n * R0 / 20, y + h * 1.7 + sin(n * .37 + o * 2) * h * .6); c.globalAlpha = .5; c.fillStyle = i % 2 ? B.dark : B.light; c.fill(p); }
    c.globalAlpha = .6; for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * R0 * .85, s = R0 * (.03 + r() * .07); dot(c, cos(a) * d, sin(a) * d, s, B.dark, s * .8); dot(c, cos(a) * d + s * .2, sin(a) * d + s * .2, s * .75, B.ground, s * .6); }
    c.globalAlpha = 1; const inv = new Path2D(disc); inv.rect(-9e3, -9e3, 18e3, 18e3);
    c.save(); c.translate(-R0 * .24, -R0 * .2); c.globalAlpha = .5; c.fillStyle = B.edge; c.fill(inv, 'evenodd'); c.translate(-R0 * .2, -R0 * .16); c.globalAlpha = .22; c.fill(inv, 'evenodd'); c.restore();
    c.save(); c.translate(R0 * .035, R0 * .035); c.globalAlpha = .9; c.fillStyle = B.light; c.fill(inv, 'evenodd'); c.restore(); c.globalAlpha = 1;
    // the rift: a wedge broken out of the upper left, with side cracks
    const w = S('M-1.1,-.95 L-.5,-1.1 L-.42,-.8 L-.3,-.62 L-.34,-.42 L-.12,-.26 L-.16,-.06 L.06,.12 L.03,.3 L.2,.5 L-.02,.32 L-.02,.16 L-.26,-.02 L-.24,-.2 L-.5,-.32 L-.52,-.5 L-.78,-.58Z');
    c.scale(R0, R0); c.lineJoin = 'round'; c.strokeStyle = B.edge; c.lineWidth = .06; c.stroke(w); c.fillStyle = gapCol; c.fill(w); line(c, 'M-.12,-.26 L.14,-.36 L.24,-.3 L.46,-.44 M-.26,-.02 L-.5,.12 L-.56,.32 L-.74,.4 M.06,.12 L.32,.14 L.42,.28 M.2,.5 L.2,.7 L.3,.86', B.edge, .022); c.restore();
    if (ink) { c.lineWidth = ink; c.strokeStyle = INK; c.stroke(disc); }
  }
  // Poster figure, 100 units tall, feet at 0,0, facing right.
  function poster(c, hero, coatId, t, wind = 1) {
    hero = LOOK[hero] ? hero : 'vex'; const L = LOOK[hero], coat = coatOf(coatId), w = L.wide, lw = LW; LW = 1.35;
    const s1 = sin(t * 2.1) * 2.4 * wind, s2 = sin(t * 2.1 - 1) * 3.4 * wind, k = wind * 14;
    c.save(); c.scale(w, 1);
    form(c, S(`M-11,-78 Q-20,-52 ${-26 - k + s1},${-26 - k * .2} Q${-34 - k + s2},${-15 - k * .3} ${-38 - k * 1.3 + s2},${-10 - k * .5} Q${-27 - k + s2},${-6 + s1 * .4} ${-20 - k * .6 + s1},-8 Q${-12 - k * .3},-4 -4,-9 L6,-40 L8,-76Z`), { b: coat.d, d: mix(coat.d, INK, .45), l: coat.b }, 6, 1.5);
    for (const [x, q] of [[-14, -20], [-6, -14]]) line(c, `M${x + 5},-52 Q${x - 4},-34 ${x + q * wind + s1},-14`, mix(coat.d, INK, .45), 1.3);
    const stat = sprite('post' + hero + coat.b, 9, -40, -90, 96, 96, g => {
      const J = '#5a454d';
      form(g, S('M-11,-46 L-1,-46 L-2,-24 L-4,-8 L-13,-8 L-13,-26Z'), J, 4, 1); form(g, S('M-14,-17 L-3,-17 L-3,-5 Q4,-4 4,0 L-14,0Z'), '#6b3d2a', 4, 1.2); line(g, 'M-14,-12 L-3,-12', '#e0a63e', 1.8); 
      form(g, S('M-2,-47 L9,-47 L18,-32 L17,-17 L8,-17 L8,-29 L-1,-37Z'), J, 4, 1); form(g, S('M7,-25 L18,-25 L18,-14 Q26,-13 26,-8 L7,-8Z'), '#6b3d2a', 4, 1.2); line(g, 'M7,-20.5 L18,-20.5', '#e0a63e', 1.8); form(g, S('M9,-36 Q18,-38 20,-31 Q17,-26 11,-28Z'), '#a39b93', 3, 1);
      form(g, S('M-13,-78 Q0,-84 13,-78 L12,-45 Q0,-41 -12,-45Z'), '#ead0a2', 6, 1.3); line(g, 'M2,-72 L2,-48', '#8f5f49', 1.1); for (const y of [-68, -61, -54]) dot(g, 5, y, 1.1, '#8a4f33');
      form(g, S('M-14,-79 Q-7,-83 -1,-79 L-3,-62 L-5,-44 L-9,-16 L-20,-13 Q-17,-46 -14,-79Z'), coat, 5, 1.4); line(g, 'M-4.6,-46 L-10.6,-17.4 L-19,-15', '#e6bf68', 1.2); form(g, R(-15, -39, 7, 8, 1), coat, 2, .8, 1);
      form(g, S('M5,-80 Q12,-82 15,-77 L14,-58 L17,-40 L24,-27 Q18,-24 13,-27 L8,-44 L8,-62Z'), coat, 4, 1.4); line(g, 'M8.6,-45 L13.6,-28.6 L22,-28', '#e6bf68', 1.2);
      form(g, S('M-14,-50 L13,-52 L14,-45 L-14,-43Z'), '#6b3d2a', 2, .8); form(g, R(-2, -52, 8, 8, 1.2), '#f0c357', 3, 1); for (const x of [-11, -7.5, -4.2]) form(g, R(x - 1, -48.6, 2, 4, .6), '#ffd98a', .8, .4, .6);
      const st = S('M-12,-76 L-7,-79 L13,-55 L11,-49Z'); form(g, st, '#8a5233', 2, 1); for (let i = 0; i < 5; i++) form(g, E(-6.5 + i * 3.8, -72 + i * 4.6, 1.5, 2.2, -.7), '#ffd98a', .8, .5, .7);
      g.save(); g.translate(14, -44); g.rotate(.62); g.scale(.82, .82); g.translate(-4, -4); gun(g, HEROES[hero].weapon, ''); g.restore();
      form(g, S('M9,-79 Q18,-80 20,-71 L23,-58 L19,-44 L12,-46 L14,-58 L9,-68Z'), coat, 5, 1.4); form(g, S('M11.6,-50 L20.6,-48 L19.6,-43 L11,-45Z'), '#e6bf68', 2, .8); form(g, S('M11.5,-45 L19,-43.4 Q21,-38 16,-36 Q10,-37 11.5,-45Z'), '#8a4f33', 3, 1);
      if (hero === 'marrow') { form(g, S('M8,-83 Q22,-85 24,-70 L11,-68Z'), '#a39b93', 5, 1.4); dot(g, 13, -78, 1.1, '#5e5655'); dot(g, 19, -74, 1.1, '#5e5655'); } else form(g, S('M7,-82 Q18,-85 23,-73 Q16,-68 8,-71Z'), coat, 4, 1.4);
    });
    put(c, stat);
    ribbon(c, -4, -80, 26 + 26 * wind, 14 - 20 * wind, t * .55, 8, shade(L.scarf), 1.35); ribbon(c, -4, -77, 18 + 18 * wind, 20 - 16 * wind, t * .55 + .3, 6.5, shade(mix(L.scarf, INK, .12)), 1.35);
    form(c, S('M-13,-82 Q0,-89 14,-82 Q16,-75 8,-73 Q-4,-71 -12,-75Z'), L.scarf, 4, 1.3); c.restore();
    c.save(); c.translate(2, -93 + sin(t * 1.6) * .35); put(c, sprite('phead' + hero + coat.b, 9, -32, -36, 64, 56, g => { const o = LW; LW = 1.35; head(g, hero, coat); LW = o; })); c.restore();
    LW = lw;
  }
  const DUSK = { ground: '#e9925c', dark: '#c96a49', light: '#ffd69a', edge: '#8a3a40' };
  function menu(c, W, H, t, o = {}) {
    const dpr = clamp(c.getTransform().a || 1, 1, 3), key = 'menu' + [fl(W), fl(H), dpr], cx = W * .53, cy = H * .47, R0 = H * .4;
    if (!cache.has(key)) for (const k of [...cache.keys()]) if (k.startsWith('menu')) cache.delete(k);
    const bg = sprite(key, dpr, 0, 0, W, H, g => {
      const l = g.createLinearGradient(0, 0, 0, H); for (const [p, q] of [[0, '#a8433f'], [.3, '#dc6d47'], [.62, '#f7a95e'], [.86, '#ffdc94'], [1, '#ffe9b5']]) l.addColorStop(p, q); g.fillStyle = l; g.fillRect(0, 0, W, H);
      const r = rngOf(9); for (let i = 0; i < 46; i++) dot(g, r() * W, r() * H * .42, .5 + r() * 1.1, `rgba(255,236,196,${.3 + r() * .5})`);
      g.globalAlpha = .16; for (const k of [1.5, 1.28, 1.12]) dot(g, cx, cy, R0 * k, '#ffe2a0'); g.globalAlpha = 1;
      g.save(); g.translate(cx, cy); planet(g, R0, DUSK, 4, '#ffe9ae'); g.restore();
      // cloud banks and far mesas
      for (const [y, col, a, n] of [[.72, '#fbc27a', .75, 3], [.79, '#ffdf9f', .8, 7]]) { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * y); const m = 9; for (let i = 0; i < m; i++) g.quadraticCurveTo(W * (i + .5) / m, H * (y - .035 - .05 * ((i * n) % 4) / 4), W * (i + 1) / m, H * (y + ((i * n) % 3) * .008)); g.lineTo(W, H); g.fill(); } g.globalAlpha = 1;
      const mesa = (y, col, lt, seed, hh) => { const q = rngOf(seed), p = [[0, H]]; let x = -20; const tops = []; while (x < W) { const w = W * (.05 + q() * .1), h = H * hh * (.3 + q() * .7); p.push([x, H * y], [x + w * .12, H * y - h], [x + w * .8, H * y - h], [x + w, H * y]); tops.push([x + w * .12, H * y - h, w * .26, h]); x += w + W * q() * .09; } p.push([W, H]); g.fillStyle = col; g.fill(poly(p)); g.fillStyle = lt; for (const [a, b, w, h] of tops) g.fill(poly([[a, b], [a + w, b], [a + w * .7, b + h * .95], [a - w * .3, b + h]])); };
      mesa(.9, '#dd8053', '#f0a164', 12, .13); mesa(1, '#b1523f', '#cc6a48', 31, .12);
    });
    c.drawImage(bg.cv, 0, 0, W, H);
    // shards broken from the planet, drifting up and left
    const SH = [[-.8, -.84, .42, 0], [-.52, -1.1, .22, 1], [-1.02, -.5, .2, 2], [-1.22, -1.06, .2, 3], [-1.5, -.2, .15, 1], [1.75, -.78, .2, 2], [2.15, -.4, .13, 3], [-2.55, -.55, .24, 0]];
    SH.forEach(([x, y, s, i], n) => { c.save(); c.translate(cx + x * R0 + sin(t * .3 + n) * 3, cy + y * R0 + sin(t * .7 + n * 2) * H * .012); c.rotate(sin(t * .25 + n) * .08 + (n % 2 ? .22 : -.16)); const z = s * H / 200; c.scale(z, z); put(c, sprite('mshard' + i, 3, -66, -24, 132, 110, g => chunk(g, DUSK, i * 77 + 5))); c.restore(); });
    // ledge
    const u = H / 390, lx = W * .24, ly = H * .845;
    c.save(); c.translate(lx, ly); c.scale(u, u);
    put(c, sprite('ledge', 3, -340, -60, 580, 150, g => {
      const K = { b: '#7a3a35', d: '#4a1f2a', l: '#c96a49' }, T = { b: '#c4653f', d: '#96453a', l: '#ffc27e' };
      form(g, S('M-340,-2 L110,-4 L150,10 L128,30 L140,52 L96,62 L84,110 L-340,120Z'), K, 16, 0, 3);
      for (const d of ['M60,8 L48,40 L70,100 L96,62 L104,20Z', 'M-60,10 L-90,50 L-60,110 L-10,110 L-24,44Z', 'M-230,10 L-250,60 L-210,110 L-170,110 L-190,40Z']) { g.fillStyle = K.d; g.fill(S(d)); }
      line(g, 'M-340,40 L-200,46 L-60,38 L60,48 L128,38', '#5d2a2e', 3);
      form(g, S('M-340,-30 L-250,-26 L-190,-14 L-70,-16 L20,-12 L92,-14 L152,2 L138,15 L84,12 L40,20 L-30,13 L-100,21 L-190,14 L-340,22Z'), T, 7, 4, 3);
      line(g, 'M-20,-12 L-6,2 L-22,16 M96,-12 L86,0 L98,12 M-150,-14 L-140,4', '#6b2c30', 2.4);
      form(g, S('M30,-14 L36,-34 L58,-42 L88,-38 L98,-14 Q66,-4 30,-14Z'), T, 12, 3, 3); line(g, 'M58,-41 L64,-26 L56,-11', '#6b2c30', 2);
      form(g, S('M176,16 L206,8 L226,20 L212,44 L190,50Z'), K, 8, 3, 2.6);
      for (const [x, y, s] of [[-250, -28, 1.3], [-120, -14, 1], [122, -4, .7]]) for (const a of [-1, 0, 1, 2]) line(g, `M${x + a * 5 * s},${y + 3} Q${x + a * 6 * s},${y - 10 * s} ${x + a * 11 * s - 8},${y - 20 * s}`, '#5d2a2e', 2.4);
    }));
    shadow(c, 34, 1, 78, 11);
    const fs = 2.62; c.translate(17, 3); c.scale(fs, fs); poster(c, o.hero || 'vex', o.coat || 'teal', t, 1); c.restore();
    for (let i = 0; i < 18; i++) { const x = W - ((t * (14 + i % 5 * 9) + i * 97) % (W + 40)), y = H * (.35 + (i * .173) % .6) + sin(t + i) * 8; dot(c, x, y, 1 + i % 3 * .5, 'rgba(255,240,200,.7)'); }
  }
  function portrait(c, w, h, o = {}) { // caller clears; o.t animates the coat
    const s = h / 142; c.save(); c.translate(w * .52, h * .94); c.scale(s, s); shadow(c, 4, 1, 34, 7); form(c, S('M7,-1 L9,-9 L27,-9 L31,0Z'), '#9c6146', 4, 1.4, 1.4); poster(c, o.hero, o.coat, o.t || 0, .35); c.restore();
  }
  function bossPortrait(c, w, h, type) {
    if (!BOSSES[type]) return; const q = sprite('bp' + type, 3, -135, -130, 270, 215, g => DRAW[type](g, .6)), s = min(w / 215, h / 225);
    c.save(); c.translate(w / 2, h * .66); c.scale(s, s); shadow(c, 8, 60, 70, 18); put(c, q); c.restore();
  }
  function planetIcon(c, w, h, b, seed = 1) {
    const B = BIOMES[b] || BIOMES.rustfall, R0 = min(w, h) * .4; c.save(); c.translate(w / 2, h / 2); planet(c, R0, B, hash(b, seed), mix(B.edge, INK, .5), max(1.5, R0 * .045));
    for (const [x, y, s] of [[-.8, -.86, .15], [-1.04, -.6, .1], [-.5, -1.08, .09]]) { c.save(); c.translate(x * R0, y * R0); c.scale(s * R0, s * R0); form(c, S('M-1,-.3 L.1,-.9 L1,-.2 L.5,.8 L-.6,.7Z'), { b: B.ground, d: B.dark, l: B.light }, .5, .2, .28); c.restore(); } c.restore();
  }

  return { ground, drawSky, drawGround, rock, hunter, muzzle, enemy, shot, eshot, shard, core, drone, turret, menu, portrait, bossPortrait, planetIcon };
})();
