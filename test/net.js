'use strict';
const assert = require('assert'), fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const page = '<!doctype html><script src="/data.js"></script><script src="/test/mockroom.js"></script><script src="/net.js"></script>';

(async () => {
  const srv = http.createServer((q, r) => {
    if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end(page); }
    r.setHeader('content-type', 'text/javascript');
    r.end(fs.readFileSync(path.join(root, q.url)));
  }).listen(0);
  const browser = await chromium.launch(), ctx = await browser.newContext();
  const open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => { throw e; }); await p.goto('http://localhost:' + srv.address().port); return p; };
  const [h, g, k] = [await open(), await open(), await open()];
  const wait = ms => h.waitForTimeout(ms);

  const code = await h.evaluate(() => Net.create());
  assert.match(code, /^[A-HJKMNP-Z]{4}$/);
  assert.strictEqual(await g.evaluate(c => Net.join(c), code), true);
  assert.strictEqual(await k.evaluate(() => Net.join('ZZZZ')), 'No crew with that code');
  console.log('ok create, join, wrong code');

  await g.evaluate(() => { window.lost = []; Net.onlost = r => lost.push(r); Net.me({ x: 100.4, y: 99999, aim: 1.23456, fire: true, hp: 80, hero: 'quill', coat: '<img>', level: 12, weapon: 'rail', el: 'fire', n: 2, ready: 3 }); });
  await wait(300);
  const [p] = await h.evaluate(() => Net.peers());
  assert.deepStrictEqual({ x: p.x, y: p.y, aim: p.aim, hero: p.hero, coat: p.coat, weapon: p.weapon, el: p.el, n: p.n, level: p.level, ready: p.ready, host: p.host },
    { x: 100, y: 1400, aim: 1.23, hero: 'quill', coat: 'teal', weapon: 'rail', el: 'fire', n: 2, level: 12, ready: 3, host: false });
  console.log('ok player state');

  await h.evaluate(() => {
    const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    Net.me({ x: 1, y: 2, aim: 0, hp: 100, hero: 'vex', coat: 'teal', level: 1000, weapon: 'blaster', n: 1 });
    Net.world({ r: 123456, s: 40, st: 'f', sd: 4000000000,
      e: many(45, i => [1000 + i, 4, 1800.5, 1000.5, 100, 3]),
      b: many(60, i => [5000 + i, 1800, 1000, -900, -900, 2, 20]),
      x: many(24, i => [900 + i, 3, 1800, 1000, 'abcd']) });
  });
  await wait(300);
  const w = await g.evaluate(() => Net.w());
  assert.strictEqual(w.e.length, 45);
  assert.strictEqual(w.sd, 4000000000);
  assert.ok(Buffer.byteLength(JSON.stringify(w)) < 4096);
  console.log('ok 45 foes under 4 KiB; bullets', w.b.length, 'deaths', w.x.length);

  const got = await h.evaluate(async () => { window.got = []; window.poll = setInterval(() => got.push(...Net.takeHits()), 20); });
  await g.evaluate(() => { Net.hit(1, 10, 0); Net.hit(1, 5, 0); Net.hit(2, 9999, 1); });
  await wait(300);
  await g.evaluate(() => Net.hit(1, 7, 0));
  await wait(1500);
  const hits = await h.evaluate(() => got);
  assert.deepStrictEqual(hits.map(a => [a.eid, a.dmg, a.flags]), [[1, 15, 0], [2, 5000, 1], [1, 7, 0]]);
  console.log('ok hits exactly once');

  await h.evaluate(() => Net.leave());
  await wait(5000);
  assert.deepStrictEqual(await g.evaluate(() => [lost, Net.on]), [['The host left'], false]);
  console.log('ok host leaving');

  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
