// node test/foes.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = vm.createContext({});
for (const f of ['data.js', 'enemies.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, f);
const { Foe, WORLD, rngOf, ENEMIES, BOSSES, isBoss } = vm.runInContext('({Foe,WORLD,rngOf,ENEMIES,BOSSES,isBoss})', ctx);
const world = (stage, mods = [], crew = 1) => ({ t: 0, stage, foes: [], targets: [{ x: 950, y: 550, r: 16, alive: true }],
  rocks: [{ x: 600, y: 400, r: 50 }, { x: 1300, y: 700, r: 60 }, { x: 950, y: 250, r: 40 }], mods: new Set(mods), crew, rng: rngOf(7) });

function run(types, stage, dt, secs = 60, mods = [], dead = false) {
  const w = world(stage, mods), shots = [], attacks = new Set();
  types.forEach((t, i) => Foe.make(w, t, 300 + i * 137 % 1300, 200 + i * 71 % 700));
  const lead = isBoss(types[0]) ? w.foes[0] : null;
  let teleRun = 0, lastShot = -9, travelled = 0, windup = 0, wasDash = 0;
  for (let f = 0; f < secs / dt; f++) {
    w.t += dt;
    const p = w.targets[0], one = w.foes[0], ox = one.x, oy = one.y;
    p.alive = !dead;
    p.x = 950 + Math.cos(w.t * .6) * 380; p.y = 550 + Math.sin(w.t * .6) * 380;
    if (lead && w.t > secs / 2) lead.hp = lead.max * .4;
    if (lead) w.foes = w.foes.filter(e => e === lead || w.t - e.born < 6); // summons get killed off
    const frame = [];
    Foe.update(w, dt, (x, y, a, v, k, dmg) => {
      [x, y, a, v, k, dmg].forEach(n => assert(Number.isFinite(n), 'bad bullet'));
      frame.push({ x, y, a, v, k, dmg, t: w.t });
    }, (t, x, y) => { Foe.make(w, t, x, y).born = w.t; });
    for (const e of w.foes) {
      for (const k of ['x', 'y', 'vx', 'vy', 'tele', 'hp', 'wait']) assert(Number.isFinite(e[k]), `${k} of type ${e.t}`);
      assert(e.x >= WORLD.pad && e.x <= WORLD.w - WORLD.pad && e.y >= WORLD.pad && e.y <= WORLD.h - WORLD.pad, 'out of bounds ' + JSON.stringify({ t: e.t, x: e.x, y: e.y, sp: e.sp, dash: e.dash, el: e.el }));
      assert(e.face === 1 || e.face === -1);
    }
    travelled += Math.hypot(one.x - ox, one.y - oy);
    if (types.length === 1) {
      if (one.dash && !wasDash) assert(windup >= .5 - dt * 1.01, `dash of ${one.t} without wind-up`);
      const own = lead ? frame.filter(b => b.k === 2) : frame;
      if (own.length) {
        if (w.t - lastShot > .6 && !one.dash) assert(windup >= .5 - dt * 1.01, `burst of ${one.t} ${one.atk} without wind-up, ${(w.t - lastShot).toFixed(2)} s after the last`);
        lastShot = w.t;
      }
      wasDash = one.dash;
      teleRun = one.tele > 0 ? teleRun + dt : 0;
      windup = teleRun; // wind-up that ended on the frame before the next update
      for (const b of own) if (b.v === 0) { // traps and fire lie still, never on top of a player
        assert(one.t === 17 && b.k === 1 || one.t === 33 && b.k === 2, 'still shot of ' + one.t); assert(dead || Math.hypot(b.x - p.x, b.y - p.y) >= 90, 'trap on a player');
      } else assert(lead ? b.v >= 200 && b.v <= 330 : b.v >= 210 && b.v <= 280, 'bullet speed ' + b.v);
      for (const b of own) for (const c of own) if (b !== c && b.x === c.x && b.y === c.y) {
        const clear = 2 * 300 * Math.abs(Math.sin((b.a - c.a) / 2)) - 18;
        assert(clear >= 90, `gap ${clear} type ${one.t} ${one.atk}`);
      }
      shots.push(...own);
      if (one.t === 17) assert(shots.filter(b => w.t - b.t < 6).length <= 5, 'too many traps');
      if (one.boom) { assert.strictEqual(own.length, 10); w.foes = []; Foe.make(w, one.t, 400, 300); }
    }
    if (lead && lead.atk) attacks.add(lead.atk);
  }
  let peak = 0;
  for (let i = 0, j = 0; i < shots.length; i++) { while (shots[i].t - shots[j].t >= 1) j++; peak = Math.max(peak, i - j + 1); }
  assert(peak < 40, `peak ${peak}/s type ${types}`);
  if (lead && !dead) assert.strictEqual(attacks.size, 3, `attacks ${[...attacks]}`);
  if (!dead && ([1, 4, 5, 7, 15, 16, 17, 18].includes(types[0]) || lead)) assert(shots.length, 'never fired');
  assert(travelled > 100, 'stuck');
  return `peak ${peak}/s, ${shots.length} shots, moved ${Math.round(travelled)}${lead ? ', ' + [...attacks].join(' ') : ''}`;
}

for (const t of [...Object.keys(ENEMIES), ...Object.keys(BOSSES)].map(Number)) {
  for (const [stage, dt] of [[1, 1 / 60], [12, 1 / 30], [60, 1 / 120]]) {
    const line = run([t], stage, dt);
    if (stage === 1) console.log((ENEMIES[t] || BOSSES[t]).name.padEnd(15), line);
  }
  run([t], 5, 1 / 60, 20, [], true); // everyone down: wander
}
const KINDS = Object.keys(ENEMIES).map(Number);
run(Array.from({ length: 30 }, (_, i) => KINDS[i % KINDS.length]), 20, 1 / 60, 60, ['redtide', 'giants', 'boomers']);

// scaling, mix, deaths
const make = (stage, type, mods, crew) => Foe.make(world(stage, mods, crew), type, 500, 500);
assert.strictEqual(make(1, 0).hp, 16);
assert.strictEqual(make(11, 2).hp, Math.round(70 * 3.5));
assert.strictEqual(make(11, 10).hp, Math.round(1150 * 2));
assert.strictEqual(make(1, 14).hp, 1180);
{ const w = world(1), a = Foe.make(w, 3, 300, 550), b = Foe.make(w, 3, 300, 250); for (let i = 0; i < 60; i++) { a.mire = .55; Foe.update(w, 1 / 60, () => {}, () => {}); } assert(a.x - 300 < (b.x - 300) * .8, 'a bog slows'); }
assert.strictEqual(make(1, 2, [], 3).hp, 154);
assert(make(1, 0, ['giants']).big);
assert.deepStrictEqual([Foe.count(1), Foe.count(99)], [10, 50]);
for (let s = 1; s <= 6; s++) {
  const w = world(s), n = Array(20).fill(0);
  for (let i = 0; i < 5000; i++) n[Foe.mix(w, s, w.rng)]++;
  [1, 2, 4, 3, 5].forEach((from, t) => assert.strictEqual(n[t] > 0, s >= from, `type ${t} at stage ${s}`));
  if (s >= 5) assert(Math.abs(n[0] / 5000 - (.44 - .02 * s)) < .03);
}
for (const [type, mods, want] of [[3, [], 8], [0, [], 0], [0, ['boomers'], 8]]) {
  let n = 0; const w = world(1, mods); Foe.onDeath(w, Foe.make(w, type, 500, 500), () => n++); assert.strictEqual(n, want);
}
// later kinds and elites
for (const [t, from] of [[5, 8], [6, 11], [7, 15], [8, 19], [9, 4], [16, 6], [17, 9], [18, 10], [15, 13], [19, 17]]) for (const s of [from - 1, from, 60]) { const w = world(s); let n = 0; for (let i = 0; i < 4000; i++) n += Foe.mix(w, s, w.rng) === t; assert.strictEqual(n > 0, s >= from, `type ${t} at ${s}`); }
{ const w = world(20); let n = 0; for (let i = 0; i < 4000; i++) n += Foe.elite(w, 20, 0) > 0; assert(n > 900 && n < 1150, 'elites ' + n); assert.strictEqual(Foe.elite(w, 6, 0), 0); }
{ const w = world(20), kids = []; Foe.onDeath(w, Foe.make(w, 8, 500, 500), () => {}, t => kids.push(t)); assert.strictEqual(kids.join(), '0,0,0'); }
{ const w = world(20), a = Foe.make(w, 2, 950, 700), m = Foe.make(w, 6, 950, 720); a.hp = 10; for (let i = 0; i < 400; i++) { w.t += .02; Foe.update(w, .02, () => {}, () => {}); } assert(a.hp > 10, 'mender heals'); }
for (const el of [1, 2, 3, 4]) { const w = world(20); let shots = 0, born = 0, guard = 0, dash = 0; const e = Foe.make(w, 0, 700, 600, el); assert(e.hp > 2.5 * Foe.make(world(20), 0, 1, 1).hp);
  for (let i = 0; i < 900; i++) { w.t += .02; Foe.update(w, .02, () => shots++, () => born++); guard += e.guard > 0; dash += !!e.dash; } assert([0, dash, guard, shots, born][el] > 0, 'elite ' + el); }
{ const w = world(60), n = Array(20).fill(0); for (let i = 0; i < 20000; i++) n[Foe.mix(w, 60, w.rng)]++; assert(n[0] >= 2800, 'skitters ' + n[0]); assert(Math.max(...n.slice(1)) <= 2800, 'one kind too common'); }
for (const t of [6, 7, 16, 19]) for (let i = 0, w = world(40); i < 300; i++) assert.strictEqual(Foe.elite(w, 40, t), 0);
// a Fusebug shot at any moment before the end of its wind-up leaves nothing behind
for (const at of [0, .3, .78, 2]) { const w = world(20), e = Foe.make(w, 16, 950, 640); let shots = 0, lit = 0; e.sp = 0;
  for (let i = 0; i < 200; i++) { w.t += .02; if (e.tele > 0) lit += .02; if (lit >= at && at < 1) e.hp = 0; Foe.update(w, .02, () => shots++, () => {}); }
  Foe.onDeath(w, e, () => shots++); assert.strictEqual(shots, at < 1 ? 0 : 10, `fusebug shot at ${at}`); assert.strictEqual(!!e.boom, at > 1); }
{ const w = world(20), e = Foe.make(w, 15, 950, 760); let shut = 0, open = 0; for (let i = 0; i < 3000; i++) { w.t += .02; Foe.update(w, .02, () => assert.strictEqual(e.guard, 0, 'fires while shut'), () => {}); if (e.sp <= 0) e.guard > 0 ? shut++ : open++; } assert(shut > open && open > 900, `bastion ${shut} ${open}`); }
{ const w = world(20), a = Foe.make(w, 0, 950, 1000), b = Foe.make(w, 10, 1100, 900), d = Foe.make(w, 19, 950, 900); let top = 0, drum = 0; for (let i = 0; i < 400; i++) { w.t += .02; w.targets[0].x = 950 + i % 2; Foe.update(w, .02, () => {}, () => {}); top = Math.max(top, a.hype); drum += !!d.drum; assert.strictEqual(b.hype, 0); } assert(top > 2.9 && drum, 'drummer'); }
console.log('foes ok');
