// Two pages play versus over the mock room: same map, kills reach the rival, one wins. node test/versus.js [outdir]
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2];
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), x = await b.newContext({ viewport: { width: 844, height: 390 } }), errs = [];
  await x.addInitScript({ path: __dirname + '/mockroom.js' }); if (!out) await x.addInitScript(() => { window.NO3D = 1; });
  const ps = []; for (let i = 0; i < 2; i++) { const p = await x.newPage(); p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); await p.goto(s.url); await p.waitForTimeout(500); ps.push(p); }
  const [a, g] = ps, code = await a.evaluate(() => Net.create()); assert.equal(await g.evaluate(c => Net.join(c), code), true);
  await a.evaluate(() => { const show = UI.show; UI.show = (n, d) => { if (n === 'end') window.END = d; show(n, d); }; }); await g.evaluate(() => { const show = UI.show; UI.show = (n, d) => { if (n === 'end') window.END = d; show(n, d); }; });
  const god = () => { const pk = UI.pick; UI.pick = (c, cb, o) => { pk(c, cb, o); if (c.length) setTimeout(() => { pk([], () => {}); cb(0); }, 100); }; setInterval(() => { const D = Core.debug, R = D.R; if (!R || R.over) return; if (!window.MORTAL) D.me.hp = D.me.max = 1e4; if (window.KILL) for (const e of [...R.foes]) D.hit(e, 1e5, 0); }, 60); };
  for (const p of ps) await p.evaluate(god);
  await a.evaluate(() => { window.KILL = 1; Core.start({ mode: 'versus' }); });
  const st = p => p.evaluate(() => { const R = Core.debug.R; return R && { m: R.mode, s: R.s, sd: R.seed, foes: R.foes.length, sent: R.sent, riv: Object.values(R.rivals).map(q => [q.wave, q.sent, q.out]) }; });
  await a.waitForTimeout(12000); const [A, G] = [await st(a), await st(g)]; console.log(JSON.stringify(A), JSON.stringify(G));
  assert(A.m === 'versus' && G.m === 'versus' && A.sd === G.sd && A.s >= 2 && G.riv[0][1] >= 3, 'kills reach the rival');
  if (out) { await a.screenshot({ path: out + '/versusA.png' }); await g.screenshot({ path: out + '/versusB.png' }); }
  await g.evaluate(() => { window.MORTAL = 1; const m = Core.debug.me; m.hp = m.max = 1; });
  await a.waitForFunction(() => window.END, null, { timeout: 60000 }); await g.waitForFunction(() => window.END, null, { timeout: 5000 });
  const E = await a.evaluate(() => [END.won, END.place, Meta.P.modes.versus]), F = await g.evaluate(() => [END.won, END.place]); console.log('winner', E, 'loser', F);
  assert.deepEqual([E, F], [[true, 1, 1], [false, 2]]); await a.waitForTimeout(1500); assert.equal(await g.evaluate(() => Core.state), 'end', 'the guest is not pulled into the old run again');
  if (out) { await a.screenshot({ path: out + '/versusWin.png' }); await g.screenshot({ path: out + '/versusLost.png' }); }
  assert.deepEqual(errs, []); await b.close(); s.close(); console.log('versus ok');
})().catch(e => { console.error(e); process.exit(1); });
