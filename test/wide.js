// The look of the maps, without a fight. node test/wide.js <outdir> [biome,...]   whole.png: one layout from above, 0..2.png: near view of each layout's biggest landmark
const serve = require('./serve.js'), { chromium } = require('playwright'), out = process.argv[2]; require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), names = process.argv[3] ? process.argv[3].split(',') : ['rustfall', 'mosswreck', 'glasshollow', 'cinderyard', 'palecap'];
  await Promise.all(names.map(async n => {
    const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5 })).newPage(); p.on('pageerror', e => console.log(n, e.stack.slice(0, 500))); p.on('console', m => /rror|THREE/.test(m.text()) && !/deprec/.test(m.text()) && console.log(n, m.text().slice(0, 300)));
    await p.goto(s.url); await p.waitForTimeout(500); await p.evaluate(() => { View3.locked = true; View3.camp = () => {}; document.querySelectorAll('#hud,#scr,#cv').forEach(e => { e.style.visibility = 'hidden'; }); });
    for (let i = 0; i < 3; i++) {
      const info = await p.evaluate(([n, i]) => { const m = Maps.build(n, i + 4, i), t = performance.now(); C0 = m; View3.district(n, 9 + i, m); return Math.round(performance.now() - t); }, [n, i]);
      for (const [k, q] of (await p.evaluate(() => [['a', C0.pieces[0]], ['b', C0.pieces[3]], ...(C0.pieces.length ? [['whole', null]] : [])].map(([k, q]) => [k, q && { x: q.x, y: q.y }])))) { if (k === 'whole' && i) continue; const u = await p.evaluate(q => { View3.still(q ? Math.max(585, Math.min(WORLD.w - 585, q.x)) : WORLD.w / 2, q ? Math.max(200, Math.min(WORLD.h - 200, q.y + 30)) : WORLD.h / 2, q ? 1 : 2.9); return document.getElementById('gl').toDataURL('image/jpeg', .92); }, q); require('fs').writeFileSync(`${out}/${n}-${i}${k}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }
      console.log(n, i, info + ' ms', JSON.stringify(await p.evaluate(() => View3.info())));
    }
  }));
  await b.close(); s.close();
})();
