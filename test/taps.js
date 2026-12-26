// A real thumb slides a little and rests a while. Every camp and shop button must still work. node test/taps.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/s3';
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }); let bad = 0;
  await Promise.all([[390, 844], [844, 390]].map(async ([w, h]) => {
    const x = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await x.newPage(), cdp = await x.newCDPSession(p), rot = h > w;
    p.on('pageerror', e => { bad++; console.log('ERR', e.stack.slice(0, 400)); });
    const thumb = async (X, Y, slide = 17) => { const t = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X + d, y: Y, id: 1 }] }); await t('touchStart', 0); await t('touchMove', slide / 2); await t('touchMove', slide); await t('touchEnd'); await p.waitForTimeout(650); };
    const on = async (q, d) => { const r = await p.locator(q).first().boundingBox(); await thumb(r.x + r.width / 2 - 8, r.y + r.height / 2, d); };
    const is = async (name, f) => { const ok = await p.evaluate(f); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', w + 'x' + h, name); };
    const menu = () => p.evaluate(() => { UI.show('menu'); });
    await p.goto(s.url); await p.evaluate(() => { View3.locked = true; Meta.P.seenHelp = Meta.P.seenGate = true; Meta.addCoins(1500); }); await p.waitForTimeout(800);
    await on('.title button'); await is('Start', () => UI.cur === 'menu');
    await p.waitForTimeout(900); await on('#cCoin'); await is('coin button', () => UI.cur === 'shop');
    await on('[data-act=tab][data-arg=base]'); await is('Bases', () => /mushrooms/.test(document.querySelector('#sInfo').textContent));
    await on('[data-arg=lodge]'); await is('pick a base', () => /cabin/.test(document.querySelector('#sInfo').textContent)); await on('[data-arg=grove]');
    await on('[data-act=buy]'); await is('Buy once', () => Meta.P.bases.includes('grove') && Meta.coins() === 450);
    await on('[data-act=home]'); await is('Move in', () => Meta.P.base === 'grove');
    await on('[data-act=tab][data-arg=deco]'); await on('#sNext'); await is('next page once', () => document.querySelector('#cList button').dataset.arg !== 'grill' && !document.querySelector('#sPrev').disabled);
    await on('header [data-act=show]'); await is('back', () => UI.cur === 'menu');
    const open = () => on('#cMenu'); await open(); await is('menu opens', () => !document.querySelector('#cDrop').hidden); await (rot ? thumb(w * .3, h * .38, 4) : thumb(w * .38, h * .7, 4)); await is('touch beside it closes', () => document.querySelector('#cDrop').hidden); await open(); await on('#cDrop [data-act=edit]'); await is('Decorate', () => Hub.edit); await on('[data-act=done]'); await is('Done', () => !Hub.edit); await menu();
    await open(); await on('[data-arg=bounty]'); await is('Bounties', () => UI.cur === 'bounty'); await menu(); await p.waitForTimeout(600); await open(); await on('#cDrop [data-arg=board]'); await is('Leaderboard', () => UI.cur === 'board'); await on('[data-act=lwho][data-arg="1"]'); await is('Friends filter', () => document.querySelector('[data-act=lwho].main').dataset.arg === '1'); await menu();
    await p.evaluate(() => UI.show('modes')); await p.waitForTimeout(700); await is('Modes', () => UI.cur === 'modes'); await on('main [data-arg=versus]'); await is('a locked mode stays shut', () => UI.cur === 'modes' && /Opens at level 3/.test(document.querySelector('.toast').textContent)); await menu(); await p.waitForTimeout(500);
    // settings: a thumb drags along the visible track, which stands upright on the screen when the stage is turned
    const settings = async from => {
      const drag = async (k, a, b, off = 14) => { const r = await p.locator('#v-' + k).boundingBox(), q = f => rot ? [r.x + r.width / 2, r.y + 16 + f * (r.height - 32)] : [r.x + 16 + f * (r.width - 32), r.y + r.height / 2], t = (type, o) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: o ? [{ x: o[0], y: o[1], id: 1 }] : [] });
        await t('touchStart', q(a)); const jump = await p.evaluate(k => Meta.P.vol[k], k); for (let i = 1; i <= 6; i++) { const [x, y] = q(a + (b - a) * i / 6); await t('touchMove', rot ? [x + off * i / 2, y] : [x, y + off * i / 2]); } await t('touchEnd'); await p.waitForTimeout(250); return [jump, await p.evaluate(k => [Meta.P.vol[k], +document.getElementById('v-' + k).ariaValueNow, +document.getElementById('n-' + k).textContent], k)].flat(); };
      const near = async (name, got, want) => { const ok = want.every((w, i) => Math.abs(got[i] - w) <= 2); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, from, name, got.join()); };
      await on('#sOn'); await is(from + ' sound off', () => Meta.P.mute);
      await near('music slider', await drag('music', .8, .25), [80, 25, 25, 25]); await is(from + ' sliding turns the sound on', () => !Meta.P.mute);
      await near('effects slider', await drag('fx', .1, .9), [10, 90, 90, 90]); await near('past the end', await drag('fx', .5, 1.3), [50, 100, 100, 100]);
      await is(from + ' saved', () => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /"vol"/.test(localStorage.getItem(k))))).vol.fx === 100);
      await on('#mList button:nth-child(2)'); await is(from + ' music style', () => Meta.P.music === Object.keys(Sfx.STYLES)[1] && document.querySelectorAll('#mList .on').length === 1); await p.screenshot({ path: `${out}/settings-${from}-${w}.png` });
      await on('header [data-act=show]'); };
    await open(); await on('#cDrop [data-arg=settings]'); await is('Settings', () => UI.cur === 'settings'); await settings('camp'); await is('back in the camp', () => UI.cur === 'menu');
    await p.evaluate(() => { Sfx.CREDITS = Array.from({ length: 40 }, (_, i) => 'Sound ' + i); UI.show('settings'); }); await on('[data-arg=credits]'); await is('credits', () => UI.cur === 'credits');
    { const r = await p.locator('.scroll').boundingBox(), x0 = r.x + r.width / 2, y0 = r.y + r.height / 2, t = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x0 + (rot ? d : 0), y: y0 - (rot ? 0 : d), id: 1 }] }); await t('touchStart', 0); for (const d of [30, 60, 90]) await t('touchMove', d); await t('touchEnd'); await is('credits scroll with a thumb', () => Math.abs(document.querySelector('.scroll').scrollTop - 90) < 3); }
    await on('header [data-act=show]'); await is('back to settings', () => UI.cur === 'settings'); await menu();
    // every name in the camp opens its place, also after walking down
    for (const down of [0, 1]) {
      if (down) { await p.keyboard.down('KeyS'); await p.waitForTimeout(3500); await p.keyboard.up('KeyS'); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/down-${w}.png` }); }
      for (const k of ['board', 'beacon', 'fire', 'tent', 'shop']) {
        await p.waitForFunction(k => { const a = Hub.label(k), o = window.was; window.was = a; return o && Math.hypot(a.x - o.x, a.y - o.y) < .2; }, k, { polling: 300 }); // the camera has settled
        const q = await p.evaluate(k => { const a = Hub.label(k), S = document.getElementById('stage'); return { ...a, seen: a.y > 12 && a.y < S.offsetHeight - 10 && a.x > 10 && a.x < S.offsetWidth - 10, screen: SPOTS[k].screen }; }, k); if (!q.seen) { console.log('off ', k); continue; }
        const X = rot ? w - q.y : q.x, Y = rot ? q.x : q.y; if (await p.evaluate(([X, Y]) => document.elementFromPoint(X, Y).id !== 'cv', [X, Y])) { console.log('under a button', k); continue; }
        await thumb(X - 6, Y, 13); const cur = await p.evaluate(() => UI.cur); if (cur !== q.screen) bad++; console.log(cur === q.screen ? 'ok  ' : 'FAIL', w + 'x' + h, 'name', k, down ? 'after walking down' : ''); await menu(); await p.waitForTimeout(500);
      }
    }
    // in a run: build buttons work while a thumb holds the left stick (each message names only the finger that changed), also when the prices change during the press
    await p.evaluate(() => { window.heard = []; const f = Sfx.play; Sfx.play = n => { heard.push(n); f(n); }; }); await p.evaluate(() => UI.show('modes')); await p.waitForTimeout(700); await on('[data-act=mode][data-arg=endless]'); await is('one gunshot, no click', () => heard.filter(n => n === 'gunshot').length === 1 && !heard.includes('ui')); await p.waitForTimeout(700);
    await p.evaluate(() => { window.calls = []; Core.build2 = id => calls.push(id); Core.nextWave = () => calls.push('next'); const hud = UI.hud; let n = 0; UI.hud = h => hud({ ...h, build: [['gun', 'Turret', 30], ['spikes', 'Spikes', 15], ['frost', 'Frost', 20]].map(([id, name, cost]) => ({ id, name, cost: cost + n++ % 5, can: n % 2 > 0 })) }); });
    await p.waitForSelector('.works button'); const at = (x, y) => rot ? { x: w - y, y: x } : { x, y }, W = Math.max(w, h), H = Math.min(w, h), hold = { ...at(110, H - 95), id: 1 }, t = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await t('touchStart', [hold]); const push = { ...at(150, H - 95), id: 1 }; await t('touchMove', [push]);
    for (let i = 0; i < 4; i++) { const r = await p.locator('.works button').nth(i).boundingBox(), f = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 2 }; await t('touchStart', [f]); const g = { ...f, x: f.x + 7 }; await t('touchMove', [g]); await p.waitForTimeout(260); await t('touchEnd', [g]); await p.waitForTimeout(80); }
    await is('build buttons with a thumb on the stick', () => calls.join() === 'gun,spikes,frost,next' && Core.debug.sticks.l?.x > .5 && !Core.debug.sticks.r); await p.screenshot({ path: `${out}/build-${w}.png` }); await t('touchEnd', []);
    if (await p.evaluate(() => Core.state === 'play')) await on('[data-act=pause]'); await is('paused', () => Core.state === 'paused'); await on('.pause [data-arg=settings]'); await settings('pause'); await is('back to the paused run', () => UI.cur === 'pause' && Core.state === 'paused');
    await p.waitForTimeout(500); await x.close();
  }));
  await b.close(); s.close(); console.log(bad ? 'problems: ' + bad : 'taps ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
