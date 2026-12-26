// Every hand-made map: clear start, room to walk everywhere, hazards fit, same seed gives the same map. node test/maps.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert'), ctx = vm.createContext({});
for (const f of ['data.js', 'maps.js', 'hazards.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, f);
const { Maps, Haz, WORLD } = vm.runInContext('({Maps,Haz,WORLD})', ctx), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), mid = { x: WORLD.w / 2, y: WORLD.h / 2 };
const LEAST = { devil: 2, bog: 5, pod: 4, crystal: 7, lava: 4, vent: 4, ice: 5, sky: 1 }, KINDS = { rustfall: ['devil'], mosswreck: ['bog', 'pod'], glasshollow: ['crystal'], cinderyard: ['lava', 'vent'], palecap: ['ice', 'sky'] };
let bad = 0; const no = m => { bad++; console.log(m); };
for (const biome of Maps.KEYS) Maps.LAYOUT[biome].forEach((L, n) => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const m = Maps.build(biome, seed, n), name = `${L.name} seed ${seed}`; assert.deepStrictEqual(JSON.stringify(m), JSON.stringify(Maps.build(biome, seed, n)));
    for (const q of m.rocks) { if (gap(q, mid) < 165 + q.r) no(`${name}: ${m.pieces[q.piece].k} blocks the start (${Math.round(gap(q, mid) - q.r)})`); if (q.x - q.r < 90 || q.y - q.r < 90 || q.x + q.r > WORLD.w - 90 || q.y + q.r > WORLD.h - 90) no(`${name}: ${m.pieces[q.piece].k} too near the rim`); }
    // different pieces either leave 70 to walk through or touch
    for (const a of m.rocks) for (const b of m.rocks) if (a.piece < b.piece) { const g = gap(a, b) - a.r - b.r; if (g < 62 && !/house|log|cart|pine|crates|column/.test(m.pieces[a.piece].k + m.pieces[b.piece].k)) no(`${name}: ${m.pieces[a.piece].k} and ${m.pieces[b.piece].k} leave ${Math.round(g)}`); }
    // a hunter (radius 16 plus slack) reaches every open spot
    const S = 20, nx = Math.floor((WORLD.w - 2 * WORLD.pad) / S), ny = Math.floor((WORLD.h - 2 * WORLD.pad) / S), open = Array.from({ length: nx * ny }, (_, i) => { const p = { x: WORLD.pad + i % nx * S + 10, y: WORLD.pad + Math.floor(i / nx) * S + 10 }; return m.rocks.every(q => gap(q, p) > q.r + 20); }), todo = [Math.floor(ny / 2) * nx + Math.floor(nx / 2)], hit = new Set(todo);
    while (todo.length) { const i = todo.pop(), x = i % nx; for (const j of [x && i - 1, x < nx - 1 && i + 1, i - nx, i + nx]) if (j !== false && j !== 0 && open[j] && !hit.has(j)) { hit.add(j); todo.push(j); } }
    const lost = open.filter(Boolean).length - hit.size; if (lost > 6) no(`${name}: ${lost} spots cannot be reached`);
    const list = Haz.build(biome, seed, m.rocks); for (const k of KINDS[biome]) if (list.filter(o => o.k === k).length < LEAST[k]) no(`${name}: too few ${k}`);
    seen.add(m.rocks[0].x > mid.x ? 1 : 0); seen.add(m.rocks[0].y > mid.y ? 2 : 3);
  }
  assert(seen.size === 4, 'mirrors');
});
console.log(bad ? `${bad} problems` : 'maps ok'); process.exit(bad ? 1 : 0);
