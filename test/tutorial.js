// First visit: the way to the portal, walking in opens the modes, top labels stay clear, drawing quality. node test/tutorial.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/look';
(async () => {
  for (const [w, h] of [[874, 402], [667, 375]]) {
    const s = await serve(), b = await chromium.launch({ args: serve.args });
    const x = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }), p = await x.newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
    const cdp = await x.newCDPSession(p), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }), get = f => p.evaluate(f), pic = n => p.screenshot({ path: `${out}/${n}-${w}.png` });
    await p.goto(s.url, { waitUntil: 'domcontentloaded' }); await get(() => { View3.locked = true; }); await p.waitForTimeout(900); await get(() => UI.show('menu')); await p.waitForTimeout(700); await pic('tip1');
    assert(/left thumb/.test(await p.locator('#cTip').innerText())); assert.equal(await p.locator('.camp [data-act=start]').count(), 0, 'no Play button');
    const walk = async (y, f) => { await T('touchStart', 180, 280); await T('touchMove', 180, 280 + y); await p.waitForFunction(f, null, { timeout: 60000 }); };
    await walk(-60, () => /portal/.test(document.getElementById('cTip').innerText)); await pic('tip2'); await p.waitForFunction(() => UI.cur === 'modes', null, { timeout: 60000 }); await T('touchEnd'); await p.waitForTimeout(900);
    assert.equal(await get(() => UI.cur + Meta.P.seenGate), 'modestrue', 'lifting the thumb picks nothing'); await pic('modes');
    await get(() => UI.show('menu')); await p.waitForTimeout(1200); assert.equal(await get(() => UI.cur), 'menu', 'the portal waits until the hunter has left'); assert(await p.locator('#cTip').isHidden()); await pic('after');
    await walk(60, () => Hub.near !== 'gate' && Hub.near === ''); await p.waitForTimeout(6000); await T('touchEnd'); await pic('low');
    await walk(-60, () => UI.cur === 'modes'); await T('touchEnd');
    // quality: a phone held at 30 frames gets the best picture back, a slow one keeps the step that helps
    const run = ms => p.evaluate(f => { const ms = eval(f), now = performance.now; let t = 1e6; View3.locked = false; performance.now = () => t; const seen = []; for (let i = 0; i < 420; i++) { t += ms(View3.info().level); View3.camp({ x: 500, y: 340, vx: 0, vy: 0, aim: 0, r: 14, hero: 'vex', coat: 'teal', weapon: 'blaster', el: '' }, [], null, { x: 500, y: 330, zoom: 1, pitch: .9, shift: 0, h: 16 }, 0, .016, null); if (seen.at(-1) !== View3.info().level) seen.push(View3.info().level); } performance.now = now; return seen; }, ms);
    if (w === 874) assert.deepEqual(await run('() => 33.3'), [0, 1, 2, 3, 0]); else assert.deepEqual(await run('l => [40, 28, 20][l]'), [0, 1, 2]);
    assert.deepEqual(errs, []); await b.close(); s.close(); console.log(w + 'x' + h + ' ok');
  }
})().catch(e => { console.log(e); process.exit(1); });
