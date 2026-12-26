// The shops with real touches: buy, place, preview, move in, reload. node test/shop.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/s3';
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), x = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await x.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); p.on('console', m => /no model|SyntaxError|TypeError/.test(m.text()) && errs.push(m.text()));
  const tap = async q => { await p.locator(q).first().tap(); await p.waitForTimeout(500); }, get = f => p.evaluate(f);
  await p.goto(s.url); await get(() => { View3.locked = true; Meta.P.seenHelp = Meta.P.seenGate = true; Meta.P.camp = [{ k: 'lantern', x: 350, y: 380, r: 0 }, { k: 'crate', x: 600, y: 480, r: 1 }]; Meta.addCoins(1500); UI.show('menu'); }); await p.waitForTimeout(1200);
  const c0 = await get(() => Meta.coins());
  // the stall itself opens the shop
  const t = await get(() => View3.project(SPOTS.shop.x, SPOTS.shop.y, 20)); await p.touchscreen.tap(t.x, t.y); await p.waitForTimeout(600); assert.equal(await get(() => UI.cur), 'shop');
  await tap('[data-act=buy]'); assert.equal(await get(() => Meta.coins()), c0 - 80);
  await tap('[data-act=put]'); assert(await get(() => UI.cur === 'menu' && Hub.edit && Hub.hold.k === 'grill')); await tap('[data-act=place]'); await tap('[data-act=done]'); assert.equal(await get(() => Hub.count()), 3);
  // a base: looking is free and leaving puts the camp back
  await tap('#cCoin'); await tap('[data-act=tab][data-arg=base]'); await tap('[data-arg=keep]'); assert(await get(() => document.querySelector('#sInfo .lock').textContent.includes('short')));
  await tap('[data-act=buy]'); assert(await get(() => !Meta.P.bases.includes('keep')));
  await tap('header [data-act=show]'); assert.equal(await get(() => Meta.P.base), 'camp');
  await tap('#cCoin'); await tap('[data-act=tab][data-arg=base]').catch(() => {}); await tap('[data-arg=grove]'); await tap('[data-act=buy]'); assert.equal(await get(() => Meta.coins()), c0 - 1280); await tap('[data-act=home]');
  await tap('header [data-act=show]'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/grove.png' });
  // a locked shop piece in the decorate tray leads to the shop
  await tap('#cMenu'); await tap('[data-act=edit]'); for (let i = 0; i < 9 && !await p.locator('[data-act=deco][data-arg=sofa]').count(); i++) await tap('#cNext'); await tap('[data-act=deco][data-arg=sofa]'); assert(await get(() => UI.cur === 'shop' && !Hub.edit && document.querySelector('#sInfo h3').textContent === DECOS.sofa.name));
  await p.reload(); await p.waitForTimeout(1500); const r = await get(() => ({ base: Meta.P.base, n: Meta.P.camp.length, c: Meta.coins(), own: Meta.P.bought })); console.log(r);
  assert(r.base === 'grove' && r.n === 3 && r.c === c0 - 1280 && r.own.includes('grill'));
  // a run from a bought base, then back
  await get(() => { UI.show('menu'); }); await p.waitForTimeout(500); await get(() => UI.show('modes')); await p.waitForTimeout(700); await tap('[data-act=mode][data-arg=endless]'); await p.waitForTimeout(2500); await p.screenshot({ path: out + '/run.png' });
  await get(() => { Core.debug.me.hp = -1; Core.debug.me.max = 1; Core.quit(); UI.show('menu'); }); await p.waitForTimeout(1200); await p.screenshot({ path: out + '/back.png' });
  assert.deepEqual(errs, []); await b.close(); s.close(); console.log('shop ok');
})().catch(e => { console.error(e); process.exit(1); });
