// Every hand-made map: clear start, room to walk everywhere, hazards fit, same seed gives the same map. node test/maps.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert'), ctx = vm.createContext({});
for (const f of ['data.js', 'maps.js', 'hazards.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, f);
const { Maps, Haz, WORLD } = vm.runInContext('({Maps,Haz,WORLD})', ctx), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), mid = { x: WORLD.w / 2, y: WORLD.h / 2 };
const LEAST = { devil: 2, bog: 5, pod: 4, crystal: 7, lava: 4, vent: 4, ice: 5, sky: 1 }, KINDS = { rustfall: ['devil'], mosswreck: ['bog', 'pod'], glasshollow: ['crystal'], cinderyard: ['lava', 'vent'], palecap: ['ice', 'sky'], vault: [] };
let bad = 0; const no = m => { bad++; console.log(m); };
// The vault: walls that do not touch leave 110, also to the rim (a body of 16 at pad 70 reaches 54), no corner is a trap, loot spots are free
function indoors(m, name) {
  const { w, h, pad } = WORLD, rk = m.rocks, id = m.pieces.map((_, i) => i), top = i => id[i] === i ? i : top(id[i]), k = i => m.pieces[i].k;
  for (const a of rk) for (const b of rk) if (a.piece < b.piece && gap(a, b) - a.r - b.r <= 6) id[top(b.piece)] = top(a.piece);
  for (const a of rk) for (const b of rk) if (a.piece < b.piece && top(a.piece) !== top(b.piece)) { const g = gap(a, b) - a.r - b.r; if (g < 110) no(`${name}: ${k(a.piece)} and ${k(b.piece)} leave ${Math.round(g)}`); }
  const rim = q => [q.x, q.y, w - q.x, h - q.y].map(d => d - q.r), held = new Set(rk.flatMap(q => rim(q).flatMap((d, i) => d <= pad + 16 ? [top(q.piece) + ':' + i] : [])));
  for (const q of rk) { if (gap(q, mid) < 200 + q.r) no(`${name}: ${k(q.piece)} is in the open middle`); rim(q).forEach((d, i) => { if (d < 164 && !held.has(top(q.piece) + ':' + i)) no(`${name}: ${k(q.piece)} at ${q.x},${q.y} leaves ${Math.round(d)} to the rim`); }); }
  // where a body 110 wide fits must be one place, and every other spot must be close to it
  const S = 20, nx = w / S, ny = h / S, free = (i, r) => { const x = i % nx * S + 10, y = Math.floor(i / nx) * S + 10, e = Math.max(pad, r + 54); return x >= e && y >= e && x <= w - e && y <= h - e && rk.every(q => Math.hypot(q.x - x, q.y - y) > q.r + r); };
  const all = Array.from({ length: nx * ny }, (_, i) => i), wide = new Set(all.filter(i => free(i, 54))), todo = [Math.floor(ny / 2) * nx + nx / 2], hit = new Set(todo);
  while (todo.length) { const i = todo.pop(); for (const j of [i - 1, i + 1, i - nx, i + nx]) if (wide.has(j) && !hit.has(j)) { hit.add(j); todo.push(j); } }
  if (hit.size < wide.size) no(`${name}: ${wide.size - hit.size} wide spots are cut off`);
  const far = all.filter(i => free(i, 18) && ![...Array(81)].some((_, n) => { const a = n % 9 - 4, b = Math.floor(n / 9) - 4; return Math.hypot(a, b) <= 4 && hit.has(i + a + b * nx); })); if (far.length) no(`${name}: pocket at ${far[0] % nx * S + 10},${Math.floor(far[0] / nx) * S + 10} (${far.length})`);
  if (m.spots.length < 14 || m.spots.length > 18) no(`${name}: ${m.spots.length} loot spots`);
  for (const [n, q] of m.spots.entries()) { const e = Math.min(q.x, q.y, w - q.x, h - q.y), g = Math.min(...rk.map(a => gap(a, q) - a.r)), s = Math.min(...m.spots.filter(b => b !== q).map(b => gap(b, q))); if (e < 90 || g < 60 || s < 120) no(`${name}: loot spot ${n} at ${q.x},${q.y}: rim ${Math.round(e)}, rock ${Math.round(g)}, next ${Math.round(s)}`); }
}
for (const biome of Maps.KEYS) Maps.LAYOUT[biome].forEach((L, n) => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const m = Maps.build(biome, seed, n), name = `${L.name} seed ${seed}`; assert.deepStrictEqual(JSON.stringify(m), JSON.stringify(Maps.build(biome, seed, n)));
    for (const q of m.rocks) { if (gap(q, mid) < 165 + q.r) no(`${name}: ${m.pieces[q.piece].k} blocks the start (${Math.round(gap(q, mid) - q.r)})`); if (biome !== 'vault' && (q.x - q.r < 90 || q.y - q.r < 90 || q.x + q.r > WORLD.w - 90 || q.y + q.r > WORLD.h - 90)) no(`${name}: ${m.pieces[q.piece].k} too near the rim`); }
    // different pieces either leave 70 to walk through or touch
    if (biome === 'vault') { if (seed < 13) indoors(m, name); } else for (const a of m.rocks) for (const b of m.rocks) if (a.piece < b.piece) { const g = gap(a, b) - a.r - b.r; if (g < 62 && !/house|log|cart|pine|crates|column/.test(m.pieces[a.piece].k + m.pieces[b.piece].k)) no(`${name}: ${m.pieces[a.piece].k} and ${m.pieces[b.piece].k} leave ${Math.round(g)}`); }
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
