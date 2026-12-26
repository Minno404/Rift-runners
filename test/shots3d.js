// Screenshots of the 3D run. node test/shots3d.js <outdir> [names]
const serve = require('./serve.js'), { chromium } = require('playwright'), out = process.argv[2] || '/tmp/s3', only = process.argv[3];
require('fs').mkdirSync(out, { recursive: true });
const cases = { w1: [1, 10], w4: [4, 10, 'mosswreck'], w9: [9, 10, 'glasshollow'], w16: [16, 10, 'palecap'], b10: [6, 10, 'rustfall'], b11: [12, 11, 'palecap'], b12: [18, 12, 'glasshollow'], b13: [24, 13, 'cinderyard'], b14: [12, 14, 'palecap'],
  flame: [8, 10, 'cinderyard', 'flame'], blade: [10, 10, 'mosswreck', 'blade'], cannon: [11, 10, 'glasshollow', 'cannon'], swarm: [13, 10, 'rustfall', 'swarm'] }; // the last 4: new weapons, one on each planet
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args });
  await Promise.all(Object.entries(cases).filter(([k]) => !only || only.split(',').includes(k)).map(async ([name, [stage, boss, biome, gun]]) => {
    const x = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await x.newPage();
    p.on('pageerror', e => console.log(name, 'ERR', e.stack.slice(0, 500))); p.on('console', m => /no model|THREE|rror/.test(m.text()) && !/deprecated/.test(m.text()) && console.log(name, m.text().slice(0, 400)));
    await p.goto(s.url);
    await p.evaluate(([stage, boss, biome, gun]) => {
      View3.locked = true; const D = Core.debug; UI.pick = (c, cb) => c.length && setTimeout(() => cb(0), 20);
      if (!window.Scene3) window.Scene3 = { build: () => ({ group: new THREE.Group(), sky: '#f6cf9a', fog: '#e79a5f', update() {}, dispose() {} }) };
      Meta.P.power = 'nova'; Core.start({ mode: 'endless', seed: 7 }); const R = D.R; R.bossOrder = [boss, boss, boss, boss]; if (biome) R.biomes = [biome, biome, biome, biome, biome];
      D.me.el = ['storm', 'fire', 'frost', 'void'][stage % 4]; D.me.weapon = ['blaster', 'shotgun', 'rail', 'rocket'][stage % 4]; if (gun) { D.me.weapon = gun; D.me.hero = Object.keys(HEROES).find(h => HEROES[h].weapon === gun); } R.perks.drone = 1; R.district = -1; R.s = stage - 1; R.st = 'p'; R.picks = 1; R.after = 'pick'; R.clearT = .01; R.foes = [];
      setInterval(() => { const R = D.R, me = D.me; if (!R) return; me.hp = me.max; const e = R.foes.filter(e => !(e.sp > 0)).sort((a, b) => dist2(a, me) - dist2(b, me))[0], t = R.t; D.sticks.l = { ox: 104, oy: 300, x: Math.cos(t), y: Math.sin(t) }; if (e) { const a = Math.atan2(e.y - me.y, e.x - me.x); D.sticks.r = { ox: 730, oy: 300, x: Math.cos(a), y: Math.sin(a) }; } }, 30);
    }, [stage, boss, biome, gun]);
    await p.waitForFunction(([s, T]) => Core.debug.R && Core.debug.R.s >= s && Core.debug.R.stageT > T, [stage, +(process.env.SECS || 3.2)], { timeout: 80000 }).catch(() => console.log(name, 'timeout'));
    await p.screenshot({ path: `${out}/${name}.png` }); console.log(name, JSON.stringify(await p.evaluate(() => View3.info())));
  }));
  await b.close(); s.close();
})();
