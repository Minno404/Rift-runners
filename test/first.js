// The very first run: taught by doing, two gentle waves, a small boss that pays at once, then the way to the shop. node test/first.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/look';
(async () => {
  for (const [w, h] of [[874, 402], [667, 375]]) {
    const s = await serve(), b = await chromium.launch({ args: serve.args }), p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
    const get = (f, a) => p.evaluate(f, a), pic = n => p.screenshot({ path: `${out}/${n}-${w}.png` }), tip = () => get(() => { const e = document.querySelector('[data-h=tip]'); return e.hidden ? '' : e.innerText; });
    await p.goto(s.url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(900); await get(() => { View3.locked = true; UI.show('menu'); UI.show('modes'); }); await p.waitForTimeout(700);
    await p.locator('[data-act=mode]').first().click(); await p.waitForTimeout(700);
    assert.equal(await get(() => Core.state + UI.cur), 'play', 'no help page before the first run'); assert(/left thumb/.test(await tip())); await pic('first1');
    const run = (n, f) => get(([n, f]) => { const D = Core.debug, g = eval(f); for (let i = 0; i < n && D.R && Core.state === 'play'; i++) { g(D); Core.step(1 / 60); } return D.R && { s: D.R.s, foes: D.R.foes.length, left: D.R.left, k: D.R.kills }; }, [n, f]);
    assert.equal((await run(300, '() => {}')).foes, 0, 'enemies wait for the first steps');
    await run(60, 'D => { D.sticks.l = { x: 1, y: 0 }; }'); await p.waitForTimeout(250); assert(/Right thumb/.test(await tip())); await pic('first2');
    await run(60, 'D => { D.sticks.l = null; D.sticks.r = { x: 1, y: 0 }; }'); await p.waitForTimeout(250); assert.equal(await tip(), '');
    const clear = 'D => { D.me.hp = D.me.max; D.sticks.r = null; for (const e of [...D.R.foes]) if (!(e.sp > 0)) D.hit(e, 1e5, 0); }';
    await run(200, 'D => { const e = D.R.foes[0]; D.me.hp = D.me.max; if (e && !(e.sp > 0) && D.R.kills < 3) D.hit(e, 1e5, 0); }'); await p.waitForTimeout(250); assert(/Dash/.test(await tip())); await pic('first3');
    await get(() => Core.debug.dash()); await run(3, '() => {}');
    await run(3000, clear); assert.equal(await get(() => Core.state), 'pick'); const cards = () => get(() => [...document.querySelectorAll('.cards .rare')].length), take = async () => { await p.waitForTimeout(500); await p.locator('.cards button').first().click(); await p.waitForTimeout(200); };
    assert.equal(await get(() => document.querySelector('.foot').innerText.includes('Boss')), false); await take(); await run(3000, clear); await take();
    assert.equal(await get(() => Core.debug.R.s + Core.state), '3play', 'no fork before the first boss'); await run(150, 'D => { D.me.hp = D.me.max; }'); await p.waitForTimeout(300); await pic('first4');
    const boss = await get(() => { const e = Core.debug.R.bossE; return [e.t, e.max]; }); assert.equal(boss[0], 10); assert(boss[1] < 600, 'small boss ' + boss[1]);
    await run(40, clear); await p.waitForTimeout(250); await pic('first5'); await run(600, '() => {}'); await p.waitForTimeout(600); assert.equal(await cards(), 3, 'rare cards after the first boss'); await pic('first6'); await take();
    assert.equal(await get(() => Meta.P.power), 'ram'); await p.waitForTimeout(300); assert(/new power/.test(await tip())); await pic('first7'); assert.equal(await get(() => document.querySelector('[data-h=label]').innerText), 'Wave 3');
    await get(() => Core.debug.usePower()); await run(3, '() => {}'); await p.waitForTimeout(200); assert.equal(await tip(), '');
    await get(() => { Core.debug.endRun(false); Core.debug.me.down = true; }); await run(200, '() => {}'); await p.waitForTimeout(2200); await pic('first8');
    assert(/First bounty/.test(await get(() => document.querySelector('.extra').innerText))); const coins = await get(() => Meta.coins()); assert(coins >= 300, 'coins ' + coins);
    await get(() => { Core.quit(); UI.show('menu'); }); await p.waitForTimeout(900);
    await get(() => { Meta.P.seenGate = true; Core.start({ mode: 'endless' }); }); assert.equal(await get(() => Core.debug.R.first), false, 'only once'); await get(() => Core.quit()); await p.waitForTimeout(300);
    await get(() => { Meta.P.runs = 1; UI.show('menu'); }); await p.waitForTimeout(900); await pic('first9'); assert(/shop/.test(await p.locator('#cTip').innerText()));
    assert.deepEqual(errs, []); await b.close(); s.close(); console.log(w + 'x' + h + ' ok');
  }
})().catch(e => { console.log(e); process.exit(1); });
