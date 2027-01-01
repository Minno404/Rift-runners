// Sharing a run: the poster is drawn for every mode, the app gets the picture, the page saves or shares it. node test/poster.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), out = process.argv[2] || '/tmp/look';
(async () => {
  for (const [w, h] of [[874, 402], [667, 375]]) {
    const s = await serve(), b = await chromium.launch({ args: serve.args }), p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 500)));
    const get = (f, a) => p.evaluate(f, a); await p.goto(s.url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200); await get(() => { View3.locked = true; Meta.P.xp = 9000; Meta.P.runs = 5; });
    const base = { from: 12, to: 12, score: 32140, kills: 231, xp: 900, coins: 95, planet: 'Rustfall Kagar', by: 5 };
    const runs = [{ mode: 'endless', wave: 14, look: 'blade*:fire', petKind: 'dog' }, { mode: 'rush', beaten: 5, time: 312, won: true, by: undefined }, { mode: 'hunt', mid: '31', won: false, by: 31 }, { mode: 'heist', loot: 340, rooms: 6, won: true, by: undefined }, { mode: 'defence', wave: 9 }, { mode: 'mission', mid: await get(() => Meta.MISSIONS[0].id), wave: 4 }, { mode: 'weekly', wave: 21, by: 12, petKind: 'moth', look: 'swarm*:' }];
    for (let i = 0; i < (w === 874 ? runs.length : 1); i++) {
      await get(d => UI.show('end', d), { ...base, ...runs[i] }); await p.waitForTimeout(700); if (!i) await p.screenshot({ path: `${out}/poster-end-${w}.png` });
      await p.locator('[data-act=poster]').click(); await p.waitForSelector('.bill img'); await p.waitForTimeout(600); if (!i) await p.screenshot({ path: `${out}/poster-${w}.png` });
      const jpg = await get(() => document.querySelector('.bill img').src); fs.writeFileSync(`${out}/bill${i}.jpg`, Buffer.from(jpg.split(',')[1], 'base64')); assert(jpg.length > 1e5 && jpg.length < 3e6, 'size ' + jpg.length);
    }
    await p.locator('[data-act=billback]').click(); await p.waitForTimeout(300); assert.equal(await get(() => UI.cur), 'end');
    // a page that can save files, and one that can do nothing
    await p.locator('[data-act=poster]').click(); await p.waitForTimeout(500); await get(() => { navigator.canShare = () => false; window.claude = { use: async n => n === 'downloads' ? { save: async o => { window.SAVED = [o.filename, o.data.type, o.data.size]; } } : null }; });
    await p.locator('[data-act=send]').click(); await p.waitForFunction(() => window.SAVED); const q = await get(() => SAVED); assert(q[0] === 'wanted-poster.jpg' && q[1] === 'image/jpeg' && q[2] > 6e4);
    await get(() => { navigator.canShare = () => true; navigator.share = async o => { window.SHARED = [o.files.length, o.text]; }; }); await p.locator('[data-act=send]').click(); await p.waitForFunction(() => window.SHARED); const t = await get(() => SHARED); assert(t[0] === 1 && /is wanted/.test(t[1])); if (w === 874) console.log(t[1]);
    assert.deepEqual(errs, []); await b.close(); s.close(); console.log(w + 'x' + h + ' ok');
  }
})().catch(e => { console.log(e); process.exit(1); });
