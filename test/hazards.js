// node test/hazards.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = vm.createContext({});
for (const f of ['data.js', 'hazards.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, f);
const { Haz, WORLD, PLANETS, rngOf } = vm.runInContext('({Haz,WORLD,PLANETS,rngOf})', ctx);
const DT = 1 / 60, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), start = { x: WORLD.w / 2, y: WORLD.h / 2 };
const COUNT = { rustfall: { devil: [2, 3] }, mosswreck: { bog: [5, 7], pod: [4, 4] }, glasshollow: { crystal: [7, 9] }, cinderyard: { lava: [4, 6], vent: [4, 4] }, palecap: { ice: [5, 7], sky: [1, 1] } };
const rocksFor = seed => { const r = rngOf(seed), out = []; for (let t = 0; out.length < 18 && t < 400; t++) { const o = { x: 200 + r() * 2000, y: 190 + r() * 1020, r: 28 + r() * 34 }; if (gap(o, start) > 170 + o.r && out.every(k => gap(k, o) > k.r + o.r + 70)) out.push(o); } return out; };
const world = rocks => { const n = {}, tick = k => { n[k] = (n[k] || 0) + 1; }; return { n, me: { x: start.x, y: start.y + 40, vx: 0, vy: 0, r: 16, dashT: 0, hp: 50, max: 100, grip: 1, drag: 1 }, foes: [], rocks, t: 0, stage: 4, fight: true, host: true, dealt: [],
  hurt(f) { assert(f > 0 && f < .2); tick('hurt'); return true; }, heal(f) { assert.strictEqual(f, .12); tick('heal'); }, hitFoe(e, d) { assert(Number.isFinite(d) && d > 0); this.dealt.push([e.t, d]); }, burst() {}, ring() {}, fx() {}, shake() {}, play: k => tick(k) }; };
const step = (list, a) => { a.t += DT; a.me.grip = a.me.drag = 1; Haz.step(list, DT, a); for (const o of [a.me, ...a.foes]) for (const k of ['x', 'y', 'vx', 'vy']) assert(Number.isFinite(o[k]), k); };
const run = (list, a, secs, each) => { for (let i = 0; i < secs / DT; i++) { if (each) each(a); step(list, a); } return a; };
const foe = (t, o) => ({ t, x: o.x + 5, y: o.y, vx: 0, vy: 0, r: 20, hp: 99, max: 99, sp: 0 });

for (const biome in PLANETS) {
  // layouts
  for (let seed = 1; seed <= 200; seed++) {
    const rocks = rocksFor(seed), list = Haz.build(biome, seed, rocks), n = {};
    assert.strictEqual(JSON.stringify(list), JSON.stringify(Haz.build(biome, seed, rocks)));
    for (const o of list) {
      n[o.k] = (n[o.k] || 0) + 1; if (o.k === 'sky') continue;
      if (o.k === 'devil') { for (let t = 0; t < 60; t += .5) { Haz.step([o], 0, { ...world(rocks), t }); assert(gap(o, start) > 260 && o.x > 70 && o.x < WORLD.w - 70 && o.y > 70 && o.y < WORLD.h - 70, 'path of a devil'); } continue; }
      for (const c of Haz.blobs(o)) assert(gap(c, start) - c.r >= 260, o.k + ' near the start'); assert(o.x - o.r >= WORLD.pad - 1 && o.x + o.r <= WORLD.w - WORLD.pad + 1 && o.y - o.r >= WORLD.pad - 1 && o.y + o.r <= WORLD.h - WORLD.pad + 1, o.k);
      for (const k of rocks) assert(Haz.edge(o, k.x, k.y) >= k.r, o.k + ' under a rock'); for (const k of list) if (k !== o && k.k !== 'sky') for (const c of Haz.blobs(k)) assert(Haz.edge(o, c.x, c.y) >= c.r - 6, 'two hazards touch');
    }
    for (const [k, [lo, hi]] of Object.entries(COUNT[biome])) assert(n[k] >= lo && n[k] <= hi, `${biome} seed ${seed}: ${n[k]} ${k}`);
  }
  assert.notStrictEqual(JSON.stringify(Haz.build(biome, 1, [])), JSON.stringify(Haz.build(biome, 2, [])));

  // 60 s standing clear of everything that is drawn: no damage, no push
  const rocks = rocksFor(7), list = Haz.build(biome, 7, rocks), calm = run(list, world(rocks), 60, a => {
    const drops = list.flatMap(o => o.drops || []); for (const d of drops) assert(a.t - d.t0 < 1.2);
    const near = drops.find(d => gap(d, a.me) < 66); if (near) a.me.x = near.x + 70; if (Math.abs(a.me.x - start.x) > 200) a.me.x = start.x;
  });
  assert(!calm.n.hurt && !calm.n.gust && calm.me.drag === 1 && calm.me.grip === 1, biome + ' hurt someone who stood clear');
  const first = k => { const o = list.find(o => o.k === k); return o.v === undefined ? o : Object.assign(Object.create(o), Haz.blobs(o)[0]); }, on = (k, secs, more) => { const o = first(k), a = world(rocks); Object.assign(a.me, more); a.foes = [foe(0, o), foe(10, o)]; run(list, a, secs, a => { if (k !== 'devil' || a.t < DT) { a.me.x = o.x + 3; a.me.y = o.y; } }); return a; };
  const quarter = a => { const [s, b] = [0, 10].map(t => a.dealt.find(d => d[0] === t)[1]); assert(Math.abs(b * 4 - s) < 1e-9); };

  if (biome === 'rustfall') {
    const o = first('devil'), a = world(rocks); Haz.step([o], 0, { ...world(rocks), t: DT }); a.foes = [foe(0, o), foe(10, o)]; a.me.x = o.x + 3; a.me.y = o.y; step(list, a);
    assert(a.n.gust && Math.hypot(a.me.vx, a.me.vy) > 300 && Math.hypot(a.foes[0].vx, a.foes[0].vy) > 300 && a.foes[1].vx === 0, 'throw');
    const from = { ...a.me }; run(list, a, .8, a => { const k = Math.min(1, DT * 14 * a.me.grip); a.me.vx -= a.me.vx * k; a.me.vy -= a.me.vy * k; a.me.x += a.me.vx * DT; a.me.y += a.me.vy * DT; }); assert(gap(from, a.me) > 100, 'thrown ' + gap(from, a.me)); assert(!a.n.hurt);
    const l2 = Haz.build(biome, 7, rocks), b = world(rocks); b.me.x = l2[0].x; b.me.y = l2[0].y; b.me.dashT = 1; run(l2, b, .1); assert(!b.n.gust && b.me.vx === 0, 'dash passes');
  }
  if (biome === 'mosswreck') {
    const a = on('bog', .1); assert.strictEqual(a.me.drag, .6); assert(a.foes[0].mire < a.foes[1].mire && a.foes[1].mire < 1);
    assert.strictEqual(on('pod', 1, { hp: 100 }).n.heal, undefined); assert.strictEqual(on('pod', 60).n.heal, 3);
  }
  if (biome === 'glasshollow') {
    const o = first('crystal'), a = world(rocks), s = { x: o.x - 40, y: o.y, vx: 1700, vy: 0, d: 5, r: 5 }; a.foes = [foe(0, o), foe(10, o), foe(1, { x: o.x + 300, y: o.y })];
    assert(!Haz.shotHit(list, { ...s, y: o.y + 60 }, a)); assert(Haz.shotHit(list, s, a)); assert.strictEqual(a.dealt.length, 2); assert.strictEqual(a.dealt[0][1], 96); quarter(a); assert(!a.n.hurt);
    assert(!Haz.shotHit(list, s, a)); run(list, a, 20.1); a.me.x = o.x + 50; a.me.y = o.y; assert(Haz.shotHit(list, s, a) && a.n.hurt === 1);
  }
  if (biome === 'cinderyard') {
    const a = on('lava', 2); assert(a.n.hurt > 9); quarter(a); assert(!on('lava', 2, { dashT: 1 }).n.hurt);
    const o = first('vent'), b = world(rocks); let calls = 0; b.foes = [foe(0, o), foe(10, o)]; b.hurt = () => { calls++; const u = (b.t + o.j) % o.every; assert(u >= 1.2 && u <= 1.61, 'vent without warning ' + u); };
    b.t = o.every - o.j % o.every; b.me.x = o.x; b.me.y = o.y; run(list, b, 1.1); assert.strictEqual(calls, 0); run(list, b, 1); assert(calls > 5); quarter(b); assert.strictEqual(b.dealt.length, 2);
  }
  if (biome === 'palecap') {
    assert.strictEqual(on('ice', .1).me.grip, .12);
    const a = world(rocks), l = Haz.build(biome, 7, []), sky = l.find(o => o.k === 'sky'), seen = []; a.hurt = () => { seen.push(a.t); return true; }; a.foes = [foe(0, a.me), foe(10, a.me)];
    run(l, a, 60, a => { a.warn = sky.drops.length ? a.warn || a.t : 0; if (sky.drops[0]) assert(gap(sky.drops[0], a.me) < 66); }); assert(seen.length >= 8 && seen.length <= 12, 'icicles ' + seen.length); quarter(a);
    a.fight = false; sky.drops = []; run(l, a, 20); assert.strictEqual(sky.drops.length, 0);
  }
  console.log(biome.padEnd(12), JSON.stringify(Object.fromEntries(list.map(o => [o.k, list.filter(q => q.k === o.k).length]))));
}
// harm stops at the drawn edge, for all 8 shapes of each kind (edge matches)
for (const [k, prop] of [['bog', 'drag'], ['ice', 'grip'], ['lava', 'hurt']]) for (let v = 0; v < 8; v++) for (const yaw of [-.4, .3]) for (let i = 0; i < 400; i++) {
  const o = { k, v, yaw, x: 600, y: 600, r: 150 }, a = world([]); a.me.x = 430 + i % 20 * 17; a.me.y = 430 + Math.floor(i / 20) * 17; step([o], a); const e = Haz.edge(o, a.me.x, a.me.y), hit = prop === 'hurt' ? !!a.n.hurt : a.me[prop] < 1;
  assert.strictEqual(hit, e < -4, k + v); const near = Haz.blobs(o).some(c => gap(c, a.me) < c.r + 14); if (hit) assert(near, 'harm far from the shape');
}
console.log('hazards ok');
