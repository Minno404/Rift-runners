// Movement, dash, warnings, guns and the Controls screen. node test/feel.js
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert');
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), x = await b.newContext({ viewport: { width: 874, height: 402 }, hasTouch: true, isMobile: true }), p = await x.newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 300)));
  await p.addInitScript(() => { window.NO3D = 1; }); await p.goto(s.url); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; UI.pick = () => {}; Meta.P.seenHelp = true; Core.start({ mode: 'endless' }); const D = Core.debug, { R, me } = D, o = {}; let ends = null; const show = UI.show; UI.show = (n, d) => { if (n === 'end') ends = d; show(n, d); };
    const quiet = () => { R.foes = []; R.ebul = []; R.rocks = []; R.haz = []; R.spawnT = 1e9; R.left = 99; }, step = n => { while (n--) { quiet(); Core.step(1 / 60); } }, v = () => Math.hypot(me.vx, me.vy);
    step(30); D.sticks.l = { x: .7, y: 0 }; let n = 0; while (v() < D.S.speed * .9 && n < 99) { step(1); n++; } o.start = n; step(20); o.full = v() / D.S.speed; D.sticks.l = null; n = 0; while (v() > D.S.speed * .1 && n < 99) { step(1); n++; } o.stop = n;
    me.dashCd = .2; D.dash(); o.early = me.dashT > 0; step(14); o.later = me.dashT > 0; step(20); me.dashCd = 1; D.dash(); step(70); o.old = me.dashCd < .05 && !(me.dashT > 0); // a press a second too early is forgotten
    me.weapon = 'swarm'; D.S.n = 3; me.fireCd = 0; R.shots = []; D.sticks.r = { x: 1, y: 0 }; step(1); const a = R.shots.length; D.sticks.r = null; step(9); o.hornets = [a, R.shots.length];
    // every charge shows its lane, and runs inside it
    const world = { t: 0, stage: 9, foes: [], rocks: [], mods: new Set(), crew: 1, rng: Math.random, targets: [{ x: 900, y: 700, r: 16, alive: true }] }; o.lanes = {};
    for (const t of [2, 9]) { const e = Foe.make(world, t, 700, 560); e.sp = 0; let w = null, from, off = 0, far = 0; for (let i = 0; i < 1500 && !(w && !e.dash && far); i++) { world.t += 1 / 60; Foe.update(world, 1 / 60, () => {}, () => {}); if (e.warn) { w = e.warn; from = [e.x, e.y]; } else if (w && e.dash) { const dx = e.x - from[0], dy = e.y - from[1]; far = Math.max(far, dx * Math.cos(w.a) + dy * Math.sin(w.a)); off = Math.max(off, Math.abs(dy * Math.cos(w.a) - dx * Math.sin(w.a))); } } o.lanes[t] = { far: Math.round(far), len: Math.round(w.len), off: Math.round(off), w: w.w }; world.foes = []; }
    // the end screen names the killer
    me.inv = 0; me.hp = 1; me.shield = 0; R.revive = 0; R.stageT = 9; R.ebul = [{ id: 1, x: me.x, y: me.y, vx: 0, vy: 0, r: 8, dmg: 50, life: 3, by: 5, k: 0 }]; for (let i = 0; i < 400 && !ends; i++) Core.step(1 / 60); o.by = ends?.by; o.text = document.querySelector('.sum p')?.innerText; return o;
  });
  console.log(r); assert(r.start <= 7 && r.stop <= 7 && r.full > .97); assert(!r.early && r.later && r.old); assert.deepEqual(r.hornets, [1, 3]); for (const l of Object.values(r.lanes)) assert(l.far <= l.len + 20 && l.off <= l.w, 'a charge leaves its lane'); assert(r.by === 5 && /Longeye/.test(r.text));
  // ---- the Controls screen, kept after a restart, and a fixed stick
  await p.reload(); await p.waitForTimeout(700); await p.evaluate(() => { Meta.P.seenHelp = true; UI.show('settings'); }); await p.waitForTimeout(700); await p.locator('[data-arg=controls]').tap(); await p.waitForTimeout(700);
  for (const k of ['aid:0', 'size:2', 'fix:1']) { await p.locator(`[data-arg="${k}"]`).tap(); await p.waitForTimeout(600); } await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(700); assert.deepEqual(await p.evaluate(() => Meta.P.ctl), { aid: 0, size: 2, fix: true });
  await p.evaluate(() => { UI.pick = () => {}; Meta.P.seenHelp = true; Core.start({ mode: 'endless' }); }); await p.waitForTimeout(400);
  const c = await x.newCDPSession(p), t = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), st = () => p.evaluate(() => { const s = Core.debug.sticks.r; return s && [s.ox, s.oy, s.x, s.y]; });
  await t('touchStart', [{ x: 762, y: 250 }]); const A = await st(); await t('touchMove', [{ x: 600, y: 314 }]); const B = await st(); await t('touchEnd', []); assert.deepEqual([A[0], A[1], B[0], B[1]], [762, 314, 762, 314]); assert(A[3] < -.8 && B[2] === -1); assert.equal(await st(), null);
  assert.deepEqual(errs, []); await b.close(); s.close(); console.log('feel ok');
})().catch(e => { console.log(e); process.exit(1); });
