const { chromium } = require('playwright'); const out = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log(m.text()));
  await p.goto('file:///home/user/rift/test/art.html');
  const S = [['menu', { hero: 'vex', coat: 'teal' }, 'menu'], ['cards', 0, 'cards'], ['rustfall', 1, 'boss']];
  for (const x of ['rustfall', 'mosswreck', 'glasshollow', 'cinderyard', 'palecap']) S.push([x, 0, x]);
  for (const [n, a, f] of S) { await p.evaluate(([n, a]) => show(n, a), [n, a]); await p.screenshot({ path: `${out}/${f}.png` }); }
  console.log(JSON.stringify(await p.evaluate(() => bench()))); await b.close();
})();
