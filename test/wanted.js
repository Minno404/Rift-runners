// The outlaw of the day: the poster, wave 3, the pay, the switch for vibration, and a crew. node test/wanted.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/look'; require('fs').mkdirSync(out, { recursive: true });
const toWave3 = () => { const D = Core.debug, pk = UI.pick; UI.pick = (c, f) => { if (c.length) setTimeout(() => f(0), 50); }; D.R.s = 2; D.R.left = 0; D.R.foes = []; D.R.stageT = 5; D.me.hp = D.me.max = 1e6; };
(async () => {
  const s = await serve();
  for (const [w, h] of [[874, 402], [667, 375]]) {
    const b = await chromium.launch({ args: serve.args }), p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
    const get = (f, a) => p.evaluate(f, a), pic = n => p.screenshot({ path: `${out}/wanted-${w}-${n}.png` });
    await p.addInitScript(() => { window.felt = []; navigator.vibrate = v => { felt.push(v); return true; }; }); await p.goto(s.url); await get(() => { View3.locked = true; }); await p.waitForTimeout(800);
    await get(() => UI.show('menu')); assert.equal(await get(() => UI.cur), 'menu', 'a new player walks to the portal first');
    await get(() => { Meta.P.seenHelp = Meta.P.seenGate = true; Meta.P.runs = 4; const d = new Date(Date.now() - 864e5); Meta.P.wanted = { day: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), streak: 2, seen: '' }; UI.show('hunter'); UI.show('menu'); });
    assert.equal(await get(() => UI.cur), 'wanted'); await p.waitForTimeout(1500); await pic('poster');
    await p.locator('[data-act=show]').tap(); await p.waitForTimeout(300); assert.equal(await get(() => UI.cur), 'menu', 'only once a day');
    await get(() => UI.show('bounty')); await p.waitForTimeout(1200); await pic('bounties');
    await get(() => UI.show('settings')); await p.waitForTimeout(700); await pic('settings'); await get(() => { felt.length = 0; }); await p.locator('#sBuzz').tap(); await p.waitForTimeout(100); assert.deepEqual(await get(() => [Meta.P.buzz, felt.length]), [false, 0]); await p.waitForTimeout(600); await p.locator('#sBuzz').tap(); assert(await get(() => Meta.P.buzz && felt.length === 1));
    const had = await get(() => { Core.start({ mode: 'endless' }); return Meta.coins(); }); await p.waitForTimeout(500); await get(toWave3); await p.waitForFunction(() => Core.debug.R.foes.some(e => e.wanted), null, { timeout: 60000 });
    await get(() => { const { R, me } = Core.debug, e = R.foes.find(e => e.wanted); R.foes = [e]; R.left = 0; e.x = me.x + 210; e.y = me.y - 60; }); await p.waitForTimeout(900); await pic('fight');
    await get(() => { felt.length = 0; const e = Core.debug.R.foes.find(e => e.wanted); e.guard = 0; e.hp = .1; e.burn = 1; e.burnDps = 99; }); await p.waitForFunction(() => Core.debug.R.caught, null, { timeout: 30000 }); await p.waitForTimeout(400); await pic('caught');
    assert.equal(await get(() => Meta.coins()) - had, 200); assert.equal(await get(() => Meta.P.wanted.streak), 3); assert(await get(() => felt.length > 0));
    await get(() => { const { R, me } = Core.debug; R.revive = 0; me.hp = 0; Core.endRun?.(false); }); await get(() => Core.quit()); await p.waitForTimeout(300); await get(() => UI.show('bounty')); await p.waitForTimeout(900); await pic('paid');
    assert.deepEqual(errs, []); await b.close(); console.log(w + 'x' + h + ' ok');
  }
  // a crew: both get paid, also when the host already was today
  const b = await chromium.launch({ args: serve.args }), x = await b.newContext({ viewport: { width: 844, height: 390 } }), errs = []; await x.addInitScript({ path: __dirname + '/mockroom.js' }); await x.addInitScript(() => { window.NO3D = 1; });
  const [a, g] = [await x.newPage(), await x.newPage()]; for (const p of [a, g]) { p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); await p.goto(s.url); await p.waitForTimeout(400); }
  const code = await a.evaluate(() => Net.create()); await g.evaluate(c => Net.join(c), code); await a.evaluate(() => { Meta.catchWanted(); Core.start({ mode: 'endless', coop: true }); });
  await g.waitForFunction(() => Core.debug.R); await g.evaluate(() => { const pk = UI.pick; UI.pick = (c, f) => { if (c.length) setTimeout(() => f(0), 50); }; Meta.P.wanted = { day: '', streak: 0, seen: '' }; Core.debug.me.hp = Core.debug.me.max = 1e6; }); await a.evaluate(toWave3);
  await g.waitForFunction(() => Core.debug.R.foes.some(e => e.wanted && e.el > 0 && e.el < 5), null, { timeout: 60000 }); await a.evaluate(() => { const e = Core.debug.R.foes.find(e => e.wanted); e.guard = 0; e.hp = .1; e.burn = 1; e.burnDps = 99; });
  await g.waitForFunction(() => Core.debug.R.caught, null, { timeout: 30000 }); assert.equal(await g.evaluate(() => Meta.P.wanted.streak), 1); assert(!await a.evaluate(() => Core.debug.R.caught)); assert.deepEqual(errs, []); await b.close(); s.close(); console.log('crew ok');
})().catch(e => { console.log(e); process.exit(1); });
