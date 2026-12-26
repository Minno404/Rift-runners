// node test/meta.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
const code = src('data.js') + src('meta.js') + ';this.Meta = Meta;';
const plain = o => JSON.parse(JSON.stringify(o));
function boot({ store = {}, docs = null, broken = false, GC = null } = {}) {
  const localStorage = broken
    ? { getItem() { throw Error('no'); }, setItem() { throw Error('no'); } }
    : { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const window = GC ? { GC } : {};
  if (docs) {
    const db = {
      doc: p => ({ get: async () => ({ exists: p in docs, data: () => docs[p], metadata: { fromCache: false } }), set: async v => { docs[p] = v; } }),
      collection: c => ({ get: async () => ({ docs: Object.keys(docs).filter(k => k.startsWith(c + '/')).map(k => ({ id: k.split('/')[1], data: () => docs[k] })) }) }),
    };
    const user = { id: async () => 'me', profiles: async () => ({ me: { name: 'Ada' } }) };
    window.claude = { use: async n => n === 'db' ? db : user };
  }
  const ctx = vm.createContext({ window, localStorage, setTimeout: (f, ms) => setTimeout(f, ms).unref(), clearTimeout });
  vm.runInContext(code, ctx);
  return ctx.Meta;
}
(async () => {
  let M = boot();
  assert.equal(M.level(0).level, 1);
  assert.equal(M.level(M.need(1)).level, 2);
  assert.equal(M.level(M.need(1) - 1).level, 1);
  M.addXp(M.need(1) + M.need(2) + M.need(3));
  assert.equal(M.points(), 3);
  assert(M.spend('dmg', 99)); assert.equal(M.P.stats.dmg, 3); assert(!M.spend('hp')); assert(!M.spend('constructor'));
  M.refund(); assert.equal(M.points(), 3);

  // once per day
  M = boot();
  M.addXp(100);
  let r = M.finishRun({ mode: 'endless', wave: 3, score: 500, kills: 9, xp: 100 });
  assert.equal(r.dailyBonus, 100); assert(r.newBest); assert.equal(M.P.xp, 240);
  r = M.finishRun({ mode: 'endless', wave: 1, score: 5, kills: 1, xp: 0 });
  assert.equal(r.dailyBonus, 0); assert(!r.newBest);

  // missions open in order and pay once
  assert(M.missionOpen('m1') && !M.missionOpen('m2'));
  assert.equal(M.finishRun({ mode: 'mission', mid: 'm1', won: true }).missionXp, 250);
  assert.equal(M.finishRun({ mode: 'mission', mid: 'm1', won: true }).missionXp, 0);
  assert(M.missionOpen('m2'));

  // weekly tiers
  r = M.finishRun({ mode: 'weekly', wave: 7, score: 50000 });
  assert.equal(r.weeklyXp, 2500); assert.equal(r.coat, M.week().coat);
  assert.equal(M.finishRun({ mode: 'weekly', wave: 9, score: 60000 }).weeklyXp, 0);

  // week ids at year ends
  const id = s => M.week(Date.parse(s)).id;
  assert.equal(id('2026-12-27T23:59:59Z'), '2026-W52');
  assert.equal(id('2026-12-28T00:00:00Z'), '2026-W53');
  assert.equal(id('2027-01-03T12:00:00Z'), '2026-W53');
  assert.equal(id('2027-01-04T00:00:00Z'), '2027-W01');
  assert.equal(id('2024-12-30T00:00:00Z'), '2025-W01');
  for (let i = 0; i < 2000; i++) {
    const w = M.week(i * 7 * 864e5);
    assert(w.mods[0] !== w.mods[1] && !(w.mods.includes('glass') && w.mods.includes('blackout')));
    assert(w.boss >= 10 && w.boss <= 14 && /^#[0-9a-f]{6}$/.test(M.COATS[w.coat].main));
  }

  // merge: more xp wins, unions and maxima, overspent stats reset
  const store = { 'riftrunners.v1': JSON.stringify({ xp: 50, missions: { m1: true }, runs: 9, coats: ['w2025-01'], powers: { ram: 3 } }) };
  const docs = { 'data/users/me/save': Object.freeze({ xp: 5000, stats: { dmg: 999 }, runs: 2, powers: { ram: 1, toll: 2 }, best: { wave: 8, score: 900 } }) };
  M = boot({ store, docs });
  await M.init(); await M.cloud;
  assert.equal(M.P.xp, 5000); assert.equal(M.P.runs, 9); assert(M.P.missions.m1);
  assert(M.P.coats.includes('w2025-01')); assert.deepEqual(plain(M.P.powers), { ram: 3, toll: 2 });
  assert.equal(M.P.stats.dmg, 0); assert.equal(M.P.best.wave, 8);
  await new Promise(res => setImmediate(res));
  assert.equal(docs['scores/me'].bw, 8);
  const row = plain(await M.board('wave')).rows; assert.equal(row.length, 1); assert.deepEqual([row[0].name, row[0].a, row[0].b, row[0].me, row[0].rank], ['Ada', 8, 900, true, 1]);
  M.finishRun({ mode: 'weekly', wave: 4, score: 700 });
  await new Promise(res => setImmediate(res));
  assert.equal(docs['scores/me'].s, 700); assert.equal(docs['scores/me'].bw, 8);
  assert.equal((await M.board('week')).rows[0].a, 700);

  // the shop: coins are what was earned minus what is owned
  M = boot(); const c0 = M.coins(); assert(c0 > 0);
  assert(!M.buy('deco', 'globe') && !M.buy('deco', 'constructor') && !M.buy('base', 'camp') && !M.buy('deco', 'crate') && !M.setBase('keep'));
  assert(M.buy('deco', 'grill')); assert.equal(M.coins(), c0 - 80); assert(!M.buy('deco', 'grill'));
  M.P.camp = [];
  assert.equal(M.finishRun({ mode: 'endless', wave: 10, kills: 80, xp: 1 }).coins, 120); // first run of the day pays double
  assert.equal(M.finishRun({ mode: 'endless', wave: 10, kills: 80, xp: 1 }).coins, 60);
  assert.equal(M.finishRun({ mode: 'mission', mid: 'm1', won: true, wave: 0, kills: 0 }).coins, 150);
  M.addCoins(1200); M.P.camp = [{ k: 'grill', x: 500, y: 400, r: 0 }];
  assert(M.buy('base', 'grove') && M.setBase('grove')); assert.equal(M.P.camp.length, 1);
  assert.equal(M.finishRun({ mode: 'endless', wave: 10, kills: 80, xp: 1 }).coins, 63);
  // camp bonuses: one of each counts, and coins use them
  M.P.camp = Array.from({ length: 9 }, () => ({ k: 'crate', x: 500, y: 400, r: 0 })); assert.equal(M.gifts().coins, .02); M.P.camp.push({ k: 'neon', x: 1, y: 1, r: 0 }); assert.equal(M.gifts().coins.toFixed(2), '0.07');
  assert.equal(M.finishRun({ mode: 'endless', wave: 100, kills: 0, xp: 1 }).coins, 560); // 5% base + 7% camp
  M.P.camp = [{ k: 'grill', x: 500, y: 400, r: 0 }];
  // the same save on a second phone: nothing is lost and no coins appear
  const mine = plain(M.P), left = M.coins(); M = boot({ store: { 'riftrunners.v1': JSON.stringify(mine) }, docs: { 'data/users/me/save': Object.freeze({ ...mine, bought: ['boombox'], bases: ['camp'], base: 'camp', campT: 1 }) } });
  await M.init(); await M.cloud; assert.equal(M.coins(), left - 120); assert.equal(M.P.base, 'grove'); assert.deepEqual(plain(M.P.bought).sort(), ['boombox', 'grill']);
  // a save from before the shop keeps its layout and gets coins for its best wave
  M = boot({ store: { 'riftrunners.v1': JSON.stringify({ xp: 900, best: { wave: 12, score: 5 }, camp: [{ k: 'crate', x: 300, y: 300, r: 0 }] }) } }); await M.init();
  assert.equal(M.coins(), c0 + 120); assert.equal(M.P.camp.length, 1); assert.equal(M.P.base, 'camp');

  // skill trees: shared points, steps open in order, step 3 costs 3
  const xpFor = L => { let x = 0; for (let i = 1; i < L; i++) x += M.need(i); return x; };
  M = boot(); M.P.xp = xpFor(100); await M.init(); assert.equal(M.level().level, 100); assert.equal(M.skillPoints(), 20);
  assert(!M.learn('vex', 1) && !M.learn('vex', 2) && !M.learn('nobody', 0)); for (let i = 0; i < 3; i++) assert(M.learn('vex', 0)); assert(M.learn('vex', 1) && !M.learn('vex', 2)); M.learn('vex', 1); M.learn('vex', 1);
  assert(M.learn('vex', 2) && !M.learn('vex', 2)); assert.equal(M.skillPoints(), 11); assert.equal(M.skill('rate').toFixed(2), '0.09'); assert.equal(M.skill('rate', 'tock'), 0); assert.equal(M.caps('vex')[0][2], 'sixth');
  // stars: paid once, kept over a reload
  assert.equal(M.star('reroll'), 1); assert.equal(M.P.stars, 1); const save1 = plain(M.P), c1 = M.coins(); M = boot({ store: { 'riftrunners.v1': JSON.stringify(save1) } }); await M.init();
  assert.equal(M.coins(), c1); assert.deepEqual(plain(M.P.skills), { vex: [3, 3, 3, 0, 0, 0] }); M.unlearn('vex'); assert.equal(M.skillPoints(), 20);
  M.P.xp = xpFor(1200); assert.equal(M.star('coins').toFixed(2), '0.50'); assert.equal(M.star('card'), 1);
  // broken trees are dropped or cut
  M = boot({ store: { 'riftrunners.v1': JSON.stringify({ xp: xpFor(100), skills: { vex: [0, 5, 3, 0, 0, 0], tock: [9, 9, 1, 0, 0, 0], evil: [1] } }) } }); await M.init(); assert.deepEqual(plain(M.P.skills), { tock: [5, 5, 0, 0, 0, 0] });
  // bounties and the chest
  M = boot(); await M.init(); let list = plain(M.daily()); assert.equal(list.length, 3); assert.equal(new Set(list.map(b => b.k)).size, 3); assert(!M.collect(0));
  const all = { boss: 99, elite: 99, fuse: 99, paths: 99, gold: 99 }; let done = 0; for (let i = 0; i < 4; i++) done += M.finishRun({ mode: 'endless', wave: 20, kills: 500, xp: 1, tally: all }).bounties.length;
  assert.equal(done, 3); const c2 = M.coins(); assert(M.collect(0) && !M.collect(0) && M.collect(1) && M.collect(2)); assert.equal(M.coins(), c2 + 180); assert.deepEqual(plain(M.chest()), { n: 3, ready: 0 }); assert.equal(M.openChest(), null);
  M.P.chest.n = 9; M.P.daily.got = [1, 2]; M.collect(0); assert.equal(M.chest().ready, 1); const c3 = M.coins(), gift = M.openChest(); assert.equal(M.coins(), c3 + 600); assert(M.P.bought.includes(gift.deco)); assert.equal(M.openChest(), null);
  M.P.daily = { day: '2020-01-01', n: { ...all, kills: 999, wave: 99, runs: 9 }, got: [0] }; M.daily(); assert.equal(M.chest().n, 10); assert.deepEqual(plain(M.P.daily.got), []); // yesterday's were paid
  // the board: pages, order, friends
  const many = {}; for (let i = 0; i < 20; i++) many['scores/p' + i] = Object.freeze({ bw: i, bs: 1, lv: 100 - i }); M = boot({ docs: many }); await M.init(); await M.cloud;
  let bd = plain(await M.board('wave', false, 0, 8)); assert.equal(bd.pages, 3); assert.equal(bd.rows[0].id, 'p19'); assert.equal((await M.board('level')).rows[0].id, 'p0');
  assert.equal(M.friend('p4'), true); bd = plain(await M.board('wave', true)); assert.deepEqual(bd.rows.map(q => q.id).filter(q => q !== 'me'), ['p4']); assert.equal(M.friend('p4'), false);

  // storage that throws
  M = boot({ broken: true });
  await M.init(); await M.cloud;
  M.addXp(10); M.finishRun({ mode: 'endless', xp: 10 });
  assert.equal(M.boardOn, false); assert.deepEqual(plain(await M.board()).rows, []);

  vm.runInContext(src('data.js') + src('sfx.js') + ';Sfx.unlock();Sfx.play("kill");Sfx.music(true,1);Sfx.mute(true)', vm.createContext({ window: {} }));

  // the outlaw of the day: pays once a day, more each day in a row, and two phones agree on the row
  const D0 = Date, day = n => { const d = new D0(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  M = boot(); await M.init(); let w = plain(M.wanted()), k0 = M.coins(); assert.deepEqual([w.got, w.streak, w.coins], [false, 1, 100]); assert.equal(M.catchWanted().coins, 100); assert.equal(M.catchWanted(), null); assert.equal(M.coins(), k0 + 100); assert.equal(plain(M.wanted()).name, w.name); assert(M.wanted().got);
  for (const [last, row, coins, streak] of [[-1, 1, 150, 2], [-1, 6, 400, 7], [-1, 40, 400, 41], [-2, 6, 100, 1]]) { M.P.wanted = { day: day(last), streak: row, seen: '' }; w = M.catchWanted(); assert.deepEqual([w.coins, w.streak], [coins, streak]); }
  M.P.wanted = { day: day(1), streak: 3, seen: '' }; assert(M.wanted().got, 'caught, then flown west');
  // iCloud: a list of saves, stored only after a change. Sound and vibration stay this phone's own
  const phone = (mine, list) => { const store = { 'riftrunners.v1': JSON.stringify(mine) }, G = { n: 0, save() { G.n++; }, saves: list.map(s => JSON.stringify(s)), sound() {}, ready: async () => {} }; return [boot({ store, GC: G }), G]; };
  const rows2 = (a, b) => { const [m] = phone({ runs: 1, wanted: a }, [{ runs: 1, wanted: b }]); m.init(); return plain(m.P.wanted); };
  assert.deepEqual(rows2({ day: '2026-03-05', streak: 5 }, { day: '2026-03-06', streak: 1 }), { day: '2026-03-06', streak: 6, seen: '' });
  assert.deepEqual(rows2({ day: '2026-03-08', streak: 2 }, { day: '2026-03-05', streak: 5 }), { day: '2026-03-08', streak: 2, seen: '' });
  assert.deepEqual(rows2({ day: '2026-03-08', streak: 2 }, { day: '2026-03-08', streak: 9 }), { day: '2026-03-08', streak: 9, seen: '' }); assert.equal(rows2({ day: '2026-03-08', streak: 2 }, {}).streak, 2);
  let [m, G] = phone({ runs: 3, xp: 10, buzz: false, vol: { music: 5, fx: 6 } }, [{ xp: 9000, runs: 1, bought: ['grill'] }, 7]); G.saves.push('{broken'); m.init();
  assert.deepEqual([m.P.xp, m.P.buzz, m.P.vol.music, m.P.bought[0]], [9000, false, 5, 'grill']); const n0 = G.n; G.onsaves([JSON.stringify(m.P)]); assert.equal(G.n, n0); G.onsaves([JSON.stringify({ kills: 5 })]); assert.equal(G.n, n0 + 1);
  // vibration: off means off, shots are limited, a hit always gets through
  const felt = []; G.buzz = k => felt.push(k); m.buzz('hit'); assert.deepEqual(felt, []); m.P.buzz = true; m.buzz('shot'); m.buzz('shot'); m.buzz('hit'); m.buzz('shot'); assert.deepEqual(felt, ['shot', 'hit']);

  console.log('meta ok');
})().catch(e => { console.error(e); process.exit(1); });
