// Do shots go where the thumb points, and do they hit what it points at? node test/aim.js  Prints numbers, fails when they are bad.
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path');
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), p = await b.newPage({ viewport: { width: 874, height: 402 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 300)));
  await p.route('**/view3d.js', r => r.fulfill({ contentType: 'text/javascript', body: '{ const W = THREE.WebGLRenderer; window.THREE = { ...THREE, WebGLRenderer: function (o) { const r = new W(o); r.render = () => {}; return r; } }; }\n' + fs.readFileSync(path.join(__dirname, '..', 'view3d.js'), 'utf8') })); // the camera without the drawing
  await p.addInitScript(() => { const q = []; window.requestAnimationFrame = f => q.push(f); let now = 1000; window.tick = (n = 1) => { while (n--) { now += 1000 / 60; for (const f of q.splice(0)) f(now); } }; });
  await p.goto(s.url); await p.waitForTimeout(800);
  const out = await p.evaluate(() => {
    const D = Core.debug, TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), deg = a => a * 180 / Math.PI;
    Meta.P.seenHelp = true; UI.pick = () => {}; Core.start({ mode: 'endless' }); tick(3);
    const clean = () => { const R = D.R; R.foes = []; R.shots = []; R.rocks = []; R.haz = []; R.ebul = []; R.gold = []; R.st = 'f'; R.left = 99; R.spawnT = 1e9; D.me.hp = D.me.max = 1e6; D.me.inv = 9; R.stageT = 5; };
    const foe = (x, y, r, t = 2) => ({ id: Math.random() * 1e9 | 0, t, x, y, vx: 0, vy: 0, r, hp: 1e9, max: 1e9, dmg: 0, xp: 1, slow: 0, burn: 0, sp: 0, guard: 0, tele: 0, flash: 0, face: 1, hold: 1 });
    // ---- direction: the thumb at an angle, the path of the shot on the screen, from the middle and from a corner of the map
    let worst = 0, sum = 0, n = 0; const walk = [];
    for (const [X, Y] of [[.5, .5], [.06, .08], [.94, .92]]) for (let k = 0; k < 24; k++) {
      const a = k * TAU / 24, me = D.me; clean(); me.x = WORLD.w * X; me.y = WORLD.h * Y; me.vx = me.vy = 0; me.weapon = 'rail'; D.sticks.r = null; for (let i = 0; i < 60; i++) { clean(); tick(); }
      clean(); D.sticks.r = { x: Math.cos(a), y: Math.sin(a) }; me.fireCd = 0; tick(); const q = D.R.shots[0]; D.sticks.r = null; if (!q) throw Error('no shot');
      const A = View3.project(q.x, q.y, 22), d = .15, B = View3.project(q.x + q.vx * d, q.y + q.vy * d, 22), e = Math.abs(deg(wrap(Math.atan2(B.y - A.y, B.x - A.x) - a))); worst = Math.max(worst, e); sum += e; n++;
      const u = { x: me.x, y: me.y }; D.sticks.l = { x: Math.cos(a), y: Math.sin(a) }; clean(); for (let i = 0; i < 12; i++) { Core.step(1 / 60); } D.sticks.l = null; const U = View3.project(u.x, u.y), Z = View3.project(me.x, me.y); if (X === .5) walk.push(Math.abs(deg(wrap(Math.atan2(Z.y - U.y, Z.x - U.x) - a))));
    }
    // ---- hits: the thumb follows the drawn enemy, 4 degrees unsteady and .1 s late, while it crosses or weaves
    const hits = {}; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const gun of ['blaster', 'rail', 'rocket', 'cannon']) for (const [name, v] of [['still', 0], ['walking', 110], ['fast', 190]]) {
      let shots = 0, hit = 0;
      for (let q = 0; q < 16; q++) {
        clean(); const me = D.me; me.x = WORLD.w / 2; me.y = WORLD.h / 2; me.weapon = gun; Object.assign(D.S, { n: 1 }); const dist = 160 + 22 * (q % 12), dir = q % 2 ? 1 : -1, a0 = q * 2.4, e = foe(me.x + Math.cos(a0) * dist, me.y + Math.sin(a0) * dist, 17, 0); const late = []; me.fireCd = 0; tick(2); clean(); D.R.foes = [e]; e.sp = 0;
        for (let i = 0; i < 90; i++) {
          const a = Math.atan2(e.y - me.y, e.x - me.x) + dir * Math.PI / 2; e.vx = Math.cos(a) * v; e.vy = Math.sin(a) * v; e.x += e.vx / 60; e.y += e.vy / 60; const d = Math.hypot(e.x - me.x, e.y - me.y); e.x = me.x + (e.x - me.x) / d * dist; e.y = me.y + (e.y - me.y) / d * dist;
          const P = View3.project(me.x, me.y, 22), Q = View3.project(e.x, e.y, 22); late.push(Math.atan2(Q.y - P.y, Q.x - P.x)); const t = late[Math.max(0, late.length - 7)] + (rnd() - .5) * 2 * 4 / 57.3; D.sticks.r = i < 80 ? { x: Math.cos(t), y: Math.sin(t) } : null;
          D.R.foes = [e]; e.hp = 1e9; const was = new Set(D.R.shots), x = e.x, y = e.y, vx = e.vx, vy = e.vy; me.hp = 1e6; me.x = WORLD.w / 2; me.y = WORLD.h / 2; D.R.left = 99; D.R.spawnT = 1e9; D.R.st = 'f'; tick(); e.x = x; e.y = y; e.vx = vx; e.vy = vy;
          for (const s of D.R.shots) if (!s.seen) { s.seen = 1; shots++; } if (e.hp < 1e9) hit++;
        }
        D.sticks.r = null;
      }
      (hits[gun] ||= {})[name] = Math.round(100 * hit / shots) + '%';
    }
    return { direction: { worst: +worst.toFixed(1), mean: +(sum / n).toFixed(1) }, walk: +Math.max(...walk).toFixed(1), hits };
  });
  console.log(JSON.stringify(out, null, 1)); if (errs.length) console.log(errs[0]); await b.close(); s.close();
  assert(out.direction.worst < 1.5, 'shots leave the line of the thumb');
  for (const g in out.hits) for (const k in out.hits[g]) assert(parseInt(out.hits[g][k]) >= 80, g + ' misses a ' + k + ' enemy');
  assert.deepEqual(errs, []); console.log('aim ok');
})().catch(e => { console.log(e.message.slice(0, 600)); process.exit(1); });
