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
    await p.goto(s.url); await p.evaluate(() => { View3.locked = true; Meta.P.seenHelp = true; Meta.addCoins(1500); }); await p.waitForTimeout(800);
    await on('.title button'); await is('Start', () => UI.cur === 'menu');
    await p.waitForTimeout(900); await on('#cCoin'); await is('coin button', () => UI.cur === 'shop');
    await on('[data-act=tab][data-arg=base]'); await is('Bases', () => /mushrooms/.test(document.querySelector('#sInfo').textContent));
    await on('[data-arg=lodge]'); await is('pick a base', () => /cabin/.test(document.querySelector('#sInfo').textContent)); await on('[data-arg=grove]');
    await on('[data-act=buy]'); await is('Buy once', () => Meta.P.bases.includes('grove') && Meta.coins() === 450);
    await on('[data-act=home]'); await is('Move in', () => Meta.P.base === 'grove');
    await on('[data-act=tab][data-arg=deco]'); await on('#sNext'); await is('next page once', () => document.querySelector('#cList button').dataset.arg !== 'grill' && !document.querySelector('#sPrev').disabled);
    await on('header [data-act=show]'); await is('back', () => UI.cur === 'menu');
    const open = () => on('#cMenu'); await open(); await is('menu opens', () => !document.querySelector('#cDrop').hidden); await on('[data-act=sound]'); await is('sound once', () => Meta.P.mute); await (rot ? thumb(w * .3, h * .38, 4) : thumb(w * .38, h * .7, 4)); await is('touch beside it closes', () => document.querySelector('#cDrop').hidden); await open(); await on('#cDrop [data-act=edit]'); await is('Decorate', () => Hub.edit); await on('[data-act=done]'); await is('Done', () => !Hub.edit); await menu();
    await open(); await on('[data-arg=bounty]'); await is('Bounties', () => UI.cur === 'bounty'); await menu(); await p.waitForTimeout(600); await open(); await on('#cDrop [data-arg=board]'); await is('Leaderboard', () => UI.cur === 'board'); await on('[data-act=lwho][data-arg="1"]'); await is('Friends filter', () => document.querySelector('[data-act=lwho].main').dataset.arg === '1'); await menu();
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
    await p.waitForTimeout(500); await x.close();
  }));
  await b.close(); s.close(); console.log(bad ? 'problems: ' + bad : 'taps ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
