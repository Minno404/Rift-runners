// Two pages play one co-op run over the mock room.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), x = await b.newContext({ viewport: { width: 844, height: 390 } });
  await x.addInitScript({ path: __dirname + '/mockroom.js' });
  const ps = []; for (let i = 0; i < 2; i++) { const p = await x.newPage(); p.on('pageerror', e => console.log('ERR' + i, e.stack.slice(0, 400))); await p.goto('http://localhost:' + srv.address().port); ps.push(p); }
  const [a, g] = ps;
  const code = await a.evaluate(() => Net.create()); console.log('code', code, 'join', await g.evaluate(c => Net.join(c), code));
  // both bots: aim at nearest, wander, always pick the first card
  for (const p of ps) await p.evaluate(() => { const pk = UI.pick; UI.pick = (c, cb, o) => { pk(c, cb, o); if (c.length) setTimeout(() => { pk([], () => {}); cb(0); }, 400); };
    setInterval(() => { const D = Core.debug, R = D.R, me = D.me; if (!R) return; const e = R.foes.filter(e => !(e.sp > 0)).sort((a, b) => dist2(a, me) - dist2(b, me))[0]; const t = Date.now() / 900; D.sticks.l = { x: Math.cos(t), y: Math.sin(t) }; if (e) { const a = Math.atan2(e.y - me.y, e.x - me.x); D.sticks.r = { x: Math.cos(a), y: Math.sin(a) }; } else D.sticks.r = null; me.hp = Math.max(me.hp, 40); }, 30); });
  await a.evaluate(() => Core.start({ mode: 'endless', coop: true }));
  const st = p => p.evaluate(() => { const R = Core.debug.R; return R && { s: R.s, st: R.st, foes: R.foes.length, crew: Object.keys(R.crew).length, kills: R.kills, xp: Math.round(R.xp), w: Core.debug.me.weapon + '+' + Core.debug.me.el, planet: R.planetName }; });
  for (let i = 0; i < 9; i++) { await a.waitForTimeout(5000); console.log(JSON.stringify(await st(a)), JSON.stringify(await st(g))); }
  await a.screenshot({ path: '/tmp/coopA.png' }); await g.screenshot({ path: '/tmp/coopB.png' });
  await a.evaluate(() => Core.quit()); await g.waitForTimeout(7000); console.log('guest after host quit', await g.evaluate(() => Core.state));
  await b.close(); srv.close();
})();
