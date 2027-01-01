// Plays runs at high speed with a simple bot. Usage: node test/bot.js [level] [runs] [skill 0..1] [mode] [mission] [deco: any text places every decoration]
// HERO=wren picks the hunter, TREE=1 spends the skill points on that hunter, GUN=flame keeps that weapon, EL=void keeps that element, FIRST=1 plays every run as the very first one
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), [lvl = 1, runs = 4, skill = .7, mode = 'endless', mid = '', deco = ''] = process.argv.slice(2);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 844, height: 390 } });
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
  if (fs.existsSync(root + '/index.html')) await p.goto('http://localhost:' + srv.address().port); else {
    await p.goto('http://localhost:' + srv.address().port + '/data.js');
    await p.setContent('<div id=stage><canvas id=cv></canvas></div>');
  }
  const out = await p.evaluate(async ([lvl, runs, skill, mode, mid, deco, hero, tree, gun, el, first]) => {
    if (hero) Meta.P.hero = hero;
    if (deco) Meta.P.camp = Object.keys(DECOS).map((k, i) => ({ k, x: 200 + i * 9, y: 300, r: 0 }));
    window.requestAnimationFrame = () => 0; if (typeof Art === 'undefined') window.Art = new Proxy({}, { get: (_, k) => (x, y) => ({ x, y }) });
    let ends = [], picks = 0, finds = []; const show = UI.show; UI.show = (n, d) => { if (n === 'end') ends.push(d); }; UI.find = (id, cb) => { finds.push(id); cb(); }; UI.pick = (c, cb) => { if (c.length) { picks++; c = c.map((q, i) => ({ q, i })).filter(o => (!gun || o.q.kind !== 'weapon' || o.q.id === gun) && (!el || o.q.kind !== 'element' || o.q.id === el)); if (!c.length) c = [{ i: 0 }]; Core._cb = () => cb(c[Math.floor(Math.random() * c.length)].i); } };
    let x = 0; for (let l = 1; l < lvl; l++) x += Meta.need(l);
    const res = [], D = Core.debug;
    for (let q = 0; q < runs; q++) {
      Meta.P.xp = x; Meta.P.stats = { dmg: 0, hp: 0, rate: 0, speed: 0, luck: 0 }; Meta.P.lastDay = 'x'; if (first) { Meta.P.runs = 0; Meta.P.lastDay = ''; } if (lvl <= 1) { Meta.P.power = ''; Meta.P.powers = {}; }
      const pts = Math.floor((lvl - 1) / 5); if (pts) for (const s in STATS) Meta.spend(s, pts);
      Meta.P.skills = {}; if (tree) for (let n = 0; n < 9; n++) for (const i of [2, 5, 1, 4, 0, 3]) Meta.learn(Meta.P.hero, i);
      Core.start({ mode, mid }); if (gun) { D.me.weapon = gun; Core.start({ mode, mid }); D.me.weapon = gun; } if (el) { D.me.el = el; D.me.tier = 1; } let t = 0, st = 0; const log = [], bt = []; const n0 = ends.length;
      while (ends.length === n0 && t < 1500) {
        const R = D.R, me = D.me; if (!R) break;
        if (R.s !== st) { if (R.bossE === null) log.push(R.s + ':' + t.toFixed(0) + '/' + Math.round(me.hp)); st = R.s; }
        if (Core.state === 'pick' && Core._cb) { const f = Core._cb; Core._cb = null; f(); }
        // aim at nearest, run from near things and bullets
        const e = R.foes.filter(e => !(e.sp > 0)).sort((a, b) => dist2(a, me) - dist2(b, me))[0];
        let mx = 0, my = 0; const push = (o, r, k) => { const dx = me.x - o.x, dy = me.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < r) { mx += dx / d * k * (1 - d / r); my += dy / d * k * (1 - d / r); } };
        for (const f of R.foes) push(f, 210 + f.r, 2); for (const f of R.ebul) if (Math.random() < skill) push(f, 120, 3); for (const k of R.rocks) push(k, k.r + 50, 1);
        mx += (WORLD.w / 2 - me.x) / 900; my += (WORLD.h / 2 - me.y) / 500; mx += Math.cos(t * .7) * .3; my += Math.sin(t * .7) * .3;
        if (R.cores[0] && R.foes.length < 14) { const c = R.cores[0], d = Math.hypot(c.x - me.x, c.y - me.y); mx += (c.x - me.x) / d; my += (c.y - me.y) / d; }
        const m = Math.hypot(mx, my) || 1; D.sticks.l = { x: mx / m, y: my / m };
        if (e) { const a = Math.atan2(e.y - me.y, e.x - me.x) + (Math.random() - .5) * .3; D.sticks.r = { x: Math.cos(a), y: Math.sin(a) }; if (Math.hypot(e.x - me.x, e.y - me.y) < 80) { D.dash(); } D.usePower(); } else D.sticks.r = null;
        Core.step(1 / 60); t += 1 / 60;
        if (!isFinite(me.x + me.hp)) throw Error('NaN');
      }
      const r = ends[ends.length - 1]; res.push({ wave: r?.wave, xp: r?.xp, score: r?.score, kills: r?.kills, won: r?.won, secs: Math.round(t), lv: Meta.level().level, w: r?.weapon, found: finds.splice(0).join(), end: Math.round(t) >= 1500 ? JSON.stringify({ s: D.R?.s, foes: D.R?.foes.length, hp: D.me.hp, st: Core.state }) : log.slice(-3).join(' ') });
    }
    return res;
  }, [+lvl, +runs, +skill, mode, mid, deco, process.env.HERO, process.env.TREE, process.env.GUN, process.env.EL, process.env.FIRST]).catch(e => e.stack.slice(0, 900));
  console.log(out); await b.close(); srv.close();
})();
