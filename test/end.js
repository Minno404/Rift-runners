// The end screen: who did it, how far to the next unlock, one tap to start again. node test/end.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/look';
(async () => {
  for (const [w, h] of [[874, 402], [667, 375]]) {
    const s = await serve(), b = await chromium.launch({ args: serve.args }), p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
    const get = (f, a) => p.evaluate(f, a); await p.goto(s.url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(900);
    const at = xp => get(xp => { Meta.P.xp = xp; const n = Meta.nextUp(), L = Meta.level().level; let q = xp; q += n.left; Meta.P.xp = q; const ok = Meta.level().level === n.level; Meta.P.xp = q - 1; return { L, ...n, ok: ok && Meta.level().level === n.level - 1 }; }, xp);
    for (const xp of [0, 61, 500, 2387, 50000, 9e5, 4e7]) { const n = await at(xp); assert(n.ok && n.frac >= 0 && n.frac < 1 && n.name, JSON.stringify(n)); if (w === 874) console.log(n.L, n.level, n.name, n.left, n.frac.toFixed(2)); }
    await get(() => { View3.locked = true; UI.pick = (c, cb) => c.length && setTimeout(() => cb(0)); Meta.P.xp = 900; Meta.P.seenHelp = Meta.P.seenGate = true; Meta.P.runs = 3; Meta.P.best = { wave: 14, score: 9e5 }; });
    for (const [n, by, mode] of [['end1', 2, 'endless'], ['end2', 13, 'endless'], ['end3', 5, 'rush'], ['end4', 31, 'hunt']]) {
      await get(mode => Core.start({ mode, mid: mode === 'hunt' ? 31 : '' }), mode); await p.waitForFunction(() => Core.state === 'play', null, { timeout: 60000 }); await get(([by, mode]) => { const D = Core.debug; D.me.inv = 0; D.me.by = by; D.me.down = true; D.R.kills = 31; D.R.xp = 300; if (mode === 'endless') D.R.s = 8; D.endRun(false); for (let i = 0; i < 400 && D.R; i++) Core.step(1 / 60); }, [by, mode]);
      await p.waitForTimeout(2400); await p.screenshot({ path: `${out}/${n}-${w}.png` }); const t = await get(() => document.querySelector('.end')?.innerText || UI.cur + Core.state + document.querySelector('#scr').innerText);
      assert(/Taken down by/.test(t) && /XP to go/.test(t), t); if (mode === 'endless') assert(/short of your best/.test(t), t);
      const box = await get(() => { const r = document.querySelector('.end .sum').getBoundingClientRect(), q = document.querySelector('[data-act=again]').getBoundingClientRect(), c = document.querySelector('.nx'); return { bottom: q.bottom, over: c.scrollWidth - c.clientWidth, top: r.top }; }); assert(box.bottom <= h && box.over <= 0, JSON.stringify(box));
      await p.locator('[data-act=again]').click(); await p.waitForFunction(() => Core.state === 'play'); assert.equal(await get(() => Core.state + Core.debug.R.mode), 'play' + mode, 'one tap starts again'); await get(() => { Core.quit(); UI.show('menu'); });
    }
    assert.deepEqual(errs, []); await b.close(); s.close(); console.log(w + 'x' + h + ' ok');
  }
})().catch(e => { console.log(e); process.exit(1); });
