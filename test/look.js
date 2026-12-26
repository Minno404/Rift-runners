// Pictures of every mode while a simple bot plays it in 3D. node test/look.js outdir [mode,...] [width x height]
const serve = require('./serve.js'), { chromium } = require('playwright');
const [out, list = 'heist,rush,hunt,defence,endless', size = '844x390'] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }); let bad = 0;
  for (const mode of list.split(',')) {
    const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', e => { bad++; console.log('ERR', mode, e.stack.slice(0, 500)); });
    await p.goto(s.url); await p.waitForTimeout(800);
    await p.evaluate(mode => {
      let x = 0; for (let l = 1; l < 20; l++) x += Meta.need(l); Meta.P.xp = x; Meta.P.lastDay = 'x'; Meta.P.lessons = Meta.P.lessons || {};
      const pk = UI.pick; UI.pick = (c, cb, o) => { pk(c, cb, o); if (c.length) setTimeout(() => { pk([], () => {}); cb(0); }, 2500); };
      Core.start({ mode, mid: mode === 'hunt' ? BEASTS[0] : undefined }); const D = Core.debug;
      setInterval(() => {
        const R = D.R, me = D.me; if (!R || R.over) return; if (me.hp < me.max * .3) me.hp = me.max;
        const near = l => l.sort((a, b) => dist2(a, me) - dist2(b, me))[0], e = near(R.foes.filter(e => !(e.sp > 0)));
        let g = mode === 'heist' ? near(R.props.filter(p => p.k === 'pile' || p.k === 'safe')) || R.props.find(p => p.k === 'door') : mode === 'hunt' && !R.bossE ? R.trail?.[0] : { x: WORLD.w / 2 + Math.cos(R.t || 0) * 90, y: WORLD.h / 2 + 90 };
        if (g) { const d = Math.hypot(g.x - me.x, g.y - me.y) || 1, k = Math.min(1, d / 40); D.sticks.l = { x: (g.x - me.x) / d * k, y: (g.y - me.y) / d * k }; }
        if (e) { const a = Math.atan2(e.y - me.y, e.x - me.x); D.sticks.r = { x: Math.cos(a), y: Math.sin(a) }; } else D.sticks.r = null;
        if (mode === 'defence' && R.wait > 0 && !window.BUILT) { window.BUILT = 1; [['gun', 380, 250], ['spikes', 620, 260], ['frost', 620, 420], ['gun', 400, 440]].forEach(([k, x, y], i) => setTimeout(() => { R.scrap = 999; me.x = x; me.y = y; Core.build2(k); }, 400 * i)); setTimeout(() => { window.GO = 1; }, 9000); }
        if (mode === 'defence' && window.GO && R.wait > 0) Core.nextWave();
      }, 50);
    }, mode);
    for (let i = 1; i <= 5; i++) { await p.waitForTimeout(6000); await p.screenshot({ path: `${out}/${mode}${i}.png` }); }
    console.log(mode, await p.evaluate(() => JSON.stringify({ s: Core.debug.R?.s, foes: Core.debug.R?.foes.length, state: Core.state }))); await p.close();
  }
  await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
