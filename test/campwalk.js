// Real touches in portrait: Start, walk to the tent, place a piece by dragging, Play, quit back to camp. node test/campwalk.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/s3';
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), x = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), p = await x.newPage(), cdp = await x.newCDPSession(p);
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
  await p.goto(s.url); await p.evaluate(() => { View3.locked = true; Meta.P.seenGate = true; }); await p.waitForTimeout(1200);
  const tap = async sel => { const r = await p.locator(sel).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700); };
  // stage (sx, sy) in landscape is (390 - sy, sx) on the portrait screen
  const T = (type, sx, sy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 390 - sy, y: sx, id: 1 }] });
  await tap('.title button'); assert.equal(await p.evaluate(() => UI.cur + Hub.on), 'menutrue');
  const at = () => p.evaluate(() => View3.project(0, 0, 0)); const a = await at();
  await T('touchStart', 300, 250); await T('touchMove', 365, 275);
  await p.waitForFunction(() => Hub.near === 'tent', null, { timeout: 40000 }); await p.waitForTimeout(500); await p.screenshot({ path: out + '/walk.png' }); await T('touchEnd');
  assert.notDeepEqual(a, await at()); console.log('walked to the tent');
  await tap('#cNear'); assert.equal(await p.evaluate(() => UI.cur), 'hunter'); await p.evaluate(() => UI.show('menu')); await p.waitForTimeout(400);
  await tap('[data-act="edit"]').catch(async () => { await p.evaluate(() => Hub.setEdit(true)); console.log('edit by code'); });
  const n = await p.evaluate(() => { Hub.take('barrel'); return Hub.count(); }), h = await p.evaluate(() => ({ ...Hub.hold })); await p.waitForTimeout(300);
  await T('touchStart', 420, 200); await T('touchMove', 380, 170); await T('touchMove', 340, 150); await T('touchEnd'); await p.waitForTimeout(300);
  const g = await p.evaluate(() => ({ ...Hub.hold })); console.log('dragged', h.x, h.y, 'to', g.x, g.y); assert(g.x < h.x && g.y < h.y);
  await p.evaluate(() => { if (!Hub.put()) throw Error('blocked'); Hub.setEdit(false); }); assert.equal(await p.evaluate(() => Hub.count()), n + 1); await p.waitForTimeout(400);
  await p.evaluate(() => { Meta.P.seenHelp = Meta.P.seenGate = true; Meta.P.runs = 1; });
  await p.evaluate(() => UI.show('modes')); await p.waitForTimeout(700); await tap('[data-act=mode][data-arg=endless]'); await p.waitForTimeout(1500); assert(await p.evaluate(() => !!Core.debug.R && !Hub.on)); console.log('Play starts a run');
  await p.evaluate(() => { const D = Core.debug; D.me.hp = 0; D.R.revives = 0; }); await p.waitForTimeout(500);
  await p.waitForFunction(() => UI.cur === 'end', null, { timeout: 20000 }); await p.evaluate(() => UI.show('menu')); await p.waitForTimeout(600);
  assert(await p.evaluate(() => Hub.on && !Core.debug.R)); await p.screenshot({ path: out + '/back.png' }); console.log('back in camp after the run'); await b.close(); s.close();
})().catch(e => { console.log(e); process.exit(1); });
