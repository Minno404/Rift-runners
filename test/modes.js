// A bot plays the extra modes at high speed. node test/modes.js [mode,...] [level] [runs] [rooms the thief robs]
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert');
const [list = 'heist,rush,hunt,defence', lvl = 20, runs = 4, greed = 3] = process.argv.slice(2);
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }); let bad = 0;
  await Promise.all(list.split(',').map(async mode => {
    const p = await b.newPage({ viewport: { width: 844, height: 390 } }); p.on('pageerror', e => { bad++; console.log('ERR', mode, e.stack.slice(0, 500)); });
    await p.addInitScript(() => { window.NO3D = 1; }); await p.goto(s.url); await p.waitForTimeout(400);
    const out = await p.evaluate(([mode, lvl, runs, greed]) => {
      window.requestAnimationFrame = () => 0; let end = null; const show = UI.show; UI.show = (n, d) => { if (n === 'end') end = d; }; UI.find = (id, go) => { finds++; go(); }; let cb = null, finds = 0; UI.pick = (c, f) => { cb = c.length ? () => f(Math.floor(Math.random() * c.length)) : null; };
      let x = 0; for (let l = 1; l < lvl; l++) x += Meta.need(l); const D = Core.debug, res = [];
      for (let q = 0; q < runs; q++) {
        Meta.P.xp = x; Meta.P.stats = { dmg: 0, hp: 0, rate: 0, speed: 0, luck: 0 }; for (const k in STATS) Meta.spend(k, Math.floor((lvl - 1) / 5)); if (lvl < 6) { Meta.P.power = ''; Meta.P.powers = {}; } Meta.P.lastDay = 'x';
        end = null; Core.start({ mode, mid: mode === 'hunt' ? BEASTS[q % 5] : undefined }); let t = 0, stage = 0; const log = [];
        while (!end && t < 1500) {
          const R = D.R, me = D.me; if (!R) break; if (cb) { const f = cb; cb = null; f(); }
          if (R.s !== stage) { stage = R.s; log.push(`${stage}:${Math.round(t)}/${Math.round(me.hp)}`); }
          const e = R.foes.filter(e => !(e.sp > 0)).sort((a, b) => dist2(a, me) - dist2(b, me))[0]; let mx = 0, my = 0;
          const push = (o, r, k) => { const dx = me.x - o.x, dy = me.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < r) { mx += dx / d * k * (1 - d / r); my += dy / d * k * (1 - d / r); } };
          for (const f of R.foes) push(f, 200 + f.r, 2); for (const f of R.ebul) if (Math.random() < .7) push(f, 115, 3); for (const k of R.rocks) push(k, k.r + 45, 1.2);
          mx += (WORLD.w / 2 - me.x) / 900 + Math.cos(t * .7) * .3; my += (WORLD.h / 2 - me.y) / 500 + Math.sin(t * .7) * .3;
          let goal = null; const near = l => l.sort((a, b) => dist2(a, me) - dist2(b, me))[0];
          if (mode === 'heist') goal = near(R.props.filter(p => p.k === 'pile' || p.k === 'safe')) || R.props.find(p => p.k === (R.s >= greed ? 'exit' : 'door'));
          if (mode === 'heist' && me.hp < me.max * .3) goal = R.props.find(p => p.k === 'exit');
          if (mode === 'hunt' && !R.bossE) goal = R.trail?.[0];
          if (goal) { const d = Math.hypot(goal.x - me.x, goal.y - me.y) || 1; if (d < 60) { mx *= .15; my *= .15; } const w = me.lost > 0 ? 1.4 * (me.side || 1) : 0; mx += (goal.x - me.x) / d * 1.3 - (goal.y - me.y) / d * w; my += (goal.y - me.y) / d * 1.3 + (goal.x - me.x) / d * w; if (!(me.best <= d - 5)) { me.best = d; me.still = 0; } else if ((me.still += 1 / 60) > 3) { me.still = 0; me.best = 1e9; me.lost = 1.5; me.side = Math.random() < .5 ? 1 : -1; } me.lost -= 1 / 60; }
          if (R.wait > 0) { me.x = 380 + Math.random() * 240; me.y = 250 + Math.random() * 220; for (const k of ['gun', 'spikes', 'frost']) if (Math.random() < (k === 'gun' ? .5 : .05)) { const T = UI.toast; UI.toast = () => {}; Core.build2(k); UI.toast = T; } if (R.wait < 16) Core.nextWave(); }
          const m = Math.max(1, Math.hypot(mx, my)); D.sticks.l = { x: mx / m, y: my / m };
          if (e) { const a = Math.atan2(e.y - me.y, e.x - me.x) + (Math.random() - .5) * .3; D.sticks.r = { x: Math.cos(a), y: Math.sin(a) }; if (Math.hypot(e.x - me.x, e.y - me.y) < 80) D.dash(); D.usePower(); } else D.sticks.r = null;
          Core.step(1 / 60); t += 1 / 60; if (!isFinite(me.x + me.hp)) throw Error('NaN');
        }
        res.push({ won: end?.won, wave: end?.wave, coins: end?.coins, xp: end?.xp, secs: Math.round(t), ...(({ loot, lost, rooms, time, beaten, beast }) => ({ loot, lost, rooms, time, beaten, beast }))(end || {}), stuck: end ? undefined : JSON.stringify([D.R?.s, D.R?.st, D.R?.foes.length]), log: log.join(' ') });
      }
      if (WORLD.w !== 2400) throw Error('the field did not come back');
      return [...res.map(r => JSON.stringify(r)), 'finds ' + finds];
    }, [mode, +lvl, +runs, +greed]).catch(e => { bad++; return ['FAILED ' + e.stack.slice(0, 700)]; });
    console.log(mode + '\n  ' + out.join('\n  ')); if (out.some(r => r.includes('stuck'))) bad++;
  }));
  await b.close(); s.close(); assert.equal(bad, 0); console.log('modes ok');
})().catch(e => { console.error(e.message); process.exit(1); });
