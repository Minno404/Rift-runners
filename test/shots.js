// Screenshots of the real page on an emulated iPhone, portrait (rotated) and landscape.
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), x = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), p = await x.newPage();
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
  await p.goto('http://localhost:' + srv.address().port); await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/s_menu.png' });
  await p.evaluate(() => { Meta.P.power = 'nova'; Meta.P.powers = { nova: 2 }; Core.start({ mode: 'endless' }); });
  await p.evaluate(() => { const D = Core.debug; D.R.perks.drone = 1; D.me.el = 'storm'; D.me.weapon = 'shotgun'; setInterval(() => { const R = D.R, me = D.me; if (!R) return; const e = R.foes.filter(e => !(e.sp > 0)).sort((a, b) => dist2(a, me) - dist2(b, me))[0]; me.hp = me.max; const t = performance.now() / 900; if (window.auto) { D.sticks.l = { ox: 104, oy: 300, x: Math.cos(t), y: Math.sin(t) }; if (e) { const a = Math.atan2(e.y - me.y, e.x - me.x); D.sticks.r = { ox: 730, oy: 300, x: Math.cos(a), y: Math.sin(a) }; } } }, 30); window.auto = 1; });
  const go = async (name, stage, biome, type, mode, mid) => {
    await p.evaluate(([stage, type, mode, mid]) => { if (Core.debug.R) Core.quit(); Core.start({ mode: mode || 'endless', mid, seed: stage * 7 + 1 }); if (mode === 'mission') return; const R = Core.debug.R; R.bossOrder = [type, type, type, type]; R.s = stage - 1; R.st = 'p'; R.clearT = 0; R.picks = 1; UI.pick = (c, cb) => c.length && setTimeout(() => cb(0), 50); R.readyS = 0; R.foes = []; R.after = 'pick'; R.clearT = .05; }, [stage, type, mode, mid]);
    await p.waitForTimeout(6500); await p.screenshot({ path: '/tmp/s_' + name + '.png' }); };
  await go('b10', 6, '', 10); await go('b11', 12, '', 11); await go('b12', 18, '', 12); await go('b13', 24, '', 13); await go('w20', 20, '', 13);
  await p.evaluate(() => { for (const m of Meta.MISSIONS) Meta.P.missions[m.id] = true; });
  const dark = await p.evaluate(() => Meta.MISSIONS.find(m => m.dark).id); await p.evaluate(() => Core.quit());
  for (const n of ['hunter', 'missions', 'weekly', 'crew']) { await p.evaluate(n => UI.show(n), n); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/u_' + n + '.png' }); }
  await go('dark', 1, '', 0, 'mission', dark);
  await p.evaluate(() => { Core.quit(); window.auto = 0; });
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => UI.show('menu')); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/s_portrait.png' });
  const ctx = await x.newCDPSession(p);
  const tap = async (x, y) => { await p.touchscreen.tap(x, y); await p.waitForTimeout(400); };
  await p.reload(); await p.waitForTimeout(1200); await tap(205, 690); console.log('after tapping Endless in portrait:', await p.evaluate(() => [Core.state, UI.cur])); await p.screenshot({ path: '/tmp/s_ptap.png' });
  if (await p.evaluate(() => !Core.debug.R)) await p.evaluate(() => Core.start({ mode: 'endless' }));
  await p.waitForTimeout(500);
  if (await p.evaluate(() => Core.state === 'pick')) await p.evaluate(() => 0);
  const T = (type, pts) => ctx.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // phone held in portrait: stage right is screen down, so drag both thumbs toward the bottom of the screen
  const x0 = await p.evaluate(() => Core.debug.me.x);
  await T('touchStart', [{ x: 90, y: 110, id: 1 }]); await T('touchStart', [{ x: 90, y: 110, id: 1 }, { x: 90, y: 730, id: 2 }]);
  await T('touchMove', [{ x: 90, y: 160, id: 1 }, { x: 90, y: 780, id: 2 }]); await p.waitForTimeout(700);
  console.log('two thumbs, rotated:', await p.evaluate(x0 => ({ moved: Math.round(Core.debug.me.x - x0), aim: Core.debug.me.aim.toFixed(2), shots: Core.debug.R.shots.length }), x0)); await p.screenshot({ path: '/tmp/s_pplay.png' });
  await b.close(); srv.close();
})();
