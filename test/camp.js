// The home camp: walking, opening places, decorating, saving. node test/camp.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/s3';
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), x = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await x.newPage();
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500))); p.on('console', m => /no model/.test(m.text()) && console.log(m.text()));
  await p.goto(s.url); await p.evaluate(() => { View3.locked = true; }); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/title.png' });
  await p.evaluate(() => { Meta.addXp(6e5); Meta.beatBoss(12); Meta.P.powers.ram = Meta.P.powers.static = Meta.P.powers.nova = 1; Meta.P.best.wave = 22; Meta.P.missions = { m1: true, m3: true, m6: true }; UI.show('menu'); });
  await p.waitForTimeout(3000); await p.screenshot({ path: out + '/camp1.png' }); console.log(await p.evaluate(() => JSON.stringify([View3.info(), Hub.on, Hub.count()])));
  const r = await p.evaluate(() => {
    const o = {}; Hub.setEdit(true); o.take = Hub.take('statue'); o.ok = Hub.hold.ok;
    Hub.hold.x = SPOTS.fire.x; Hub.hold.y = SPOTS.fire.y; const q = View3.project(SPOTS.fire.x, SPOTS.fire.y, 0); Hub.down(q, 5); Hub.move(q, 5); Hub.up(5); o.onSpot = Hub.hold.ok; o.putOnSpot = Hub.put(); Hub.drop();
    let n = 0; for (const [k, X, Y] of [['tank', 330, 90], ['windmill', 665, 95], ['ramskull', 330, 200], ['coil', 690, 215], ['toll', 560, 230], ['furnace', 700, 380], ['jukebox', 640, 300], ['rug', 480, 400], ['statue', 420, 330], ['hammock', 330, 440], ['scope', 560, 560], ['safe', 740, 560], ['shard', 90, 320], ['flag', 270, 330], ['bench', 480, 480], ['flowers', 600, 440], ['bones', 440, 590], ['sign', 270, 250], ['chair', 400, 430], ['barrel', 610, 520], ['crystal', 920, 330]]) { Hub.take(k); Hub.hold.x = X; Hub.hold.y = Y; const g = View3.project(X, Y, 0); Hub.down(g, 5); Hub.move({ x: g.x + .01, y: g.y }, 5); Hub.up(5); if (Hub.put()) n++; else { console.log('no model? blocked', k); Hub.drop(); } }
    o.placed = n; return o; });
  console.log(r); assert(r.take && r.ok && !r.onSpot && !r.putOnSpot && r.placed > 14);
  await p.waitForTimeout(1500); await p.screenshot({ path: out + '/camp2.png' });
  await p.evaluate(() => Hub.take('lantern')); await p.waitForTimeout(1200); await p.screenshot({ path: out + '/camp3.png' });
  const n = await p.evaluate(() => { Hub.drop(); Hub.setEdit(false); return Hub.count(); });
  await p.waitForTimeout(1500); await p.screenshot({ path: out + '/camp4.png' });
  // a tap on the board opens missions; everything is still there after a reload
  const t = await p.evaluate(() => { const a = View3.project(SPOTS.board.x, SPOTS.board.y, 20); return a; }); await p.touchscreen.tap(t.x, t.y); await p.waitForTimeout(500); console.log('tap on board opens', await p.evaluate(() => UI.cur));
  await p.reload(); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => Meta.P.camp.length), n); console.log('kept after reload', n);
  await b.close(); s.close();
})();
