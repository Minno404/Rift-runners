// The void upgrade gathers enemies without bringing any of them closer to the hunter. node test/void.js [outdir]
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2];
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), p = await b.newPage({ viewport: { width: 667, height: 375 }, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', e => errs.push(e.stack));
  await p.goto(s.url); await p.evaluate(() => { Meta.P.seenHelp = true; Core.start({ mode: 'endless' }); });
  const r = await p.evaluate(() => {
    const D = Core.debug, { R, me } = D, foe = (id, x, y) => ({ id, t: 2, x: me.x + x, y: me.y + y, vx: 0, vy: 0, r: 30, hp: 1e6, max: 1e6, dmg: 1, xp: 1, slow: 0, burn: 0, sp: 0, guard: 0 }), far = e => Math.hypot(e.x - me.x, e.y - me.y);
    let worst = 0; const dist = () => R.foes.slice(1).map(far);
    for (let q = 0; q < 300; q++) { // one is shot close by, six others stand around it
      const a = Math.random() * 7, d = 60 + Math.random() * 200; R.foes = [foe(900, Math.cos(a) * d, Math.sin(a) * d)];
      for (let i = 1; i < 7; i++) R.foes.push(foe(900 + i, Math.cos(a) * d + Math.random() * 300 - 150, Math.sin(a) * d + Math.random() * 300 - 150));
      const was = dist(); for (let i = 0; i < 20; i++) D.hit(R.foes[0], 10, 4); dist().forEach((v, i) => worst = Math.max(worst, was[i] - v));
    }
    // two side by side come together and both are hurt
    R.foes = [foe(1, 200, -60), foe(2, 200, 60)]; const [e, o] = R.foes; for (let i = 0; i < 8; i++) D.hit(e, 10, 4); const gap = Math.hypot(e.x - o.x, e.y - o.y), hurt = 1e6 - o.hp; R.foes = [];
    return { worst, gap, hurt };
  });
  console.log(r); assert(r.worst < .01, 'an enemy was pulled closer'); assert(r.gap < 80); assert(r.hurt > 0);
  if (out) { await p.evaluate(() => UI.pick(['void', 'frost', 'storm'].map(id => ({ kind: 'element', id, title: ELEMENTS[id].name, text: ELEMENTS[id].text })), () => {})); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/void.png' }); }
  assert.deepEqual(errs, []); await b.close(); s.close(); console.log('void ok');
})().catch(e => { console.log(e); process.exit(1); });
