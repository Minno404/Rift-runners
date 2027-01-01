'use strict';
// Runs the built app pages with a stand-in for Game.swift. node ios/test/app.js [outdir]
// Three phones share one fake Game Center. Pieces get lost and arrive out of order, as they can over GKMatch.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const COOP = process.env.COOP !== '0'; // COOP=0 tests the launch version, which has no co-op
const root = path.join(__dirname, '..', 'Web'), out = process.argv[2];
require('child_process').execFileSync('node', [path.join(__dirname, '..', 'web.js')], { env: { ...process.env, COOP: COOP ? '1' : '0' } });
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const phones = [], outside = [];
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), me = phones.find(p => q.headers['user-agent'] === p.name);
    if (u.pathname === '/save.js') { r.setHeader('content-type', 'text/javascript'); return r.end((me?.file ? 'window.SAVE = ' + JSON.stringify(me.file) + ';' : '') + 'window.SAVES = ' + JSON.stringify(me?.cloud || []) + ';'); }
    fs.readFile(path.join(root, u.pathname), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(u.pathname)] || 'text/plain' }); r.end(d); });
  }).listen(0);
  const home = 'http://localhost:' + srv.address().port + '/index.html', b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  const tell = (p, name, ...a) => p.page.evaluate(([n, a]) => GC.got[n](...a), [name, a]).catch(() => {});
  const link = (a, c) => { a.with.add(c); c.with.add(a); tell(a, 'up', c.name, 'Player ' + c.name); tell(c, 'up', a.name, 'Player ' + a.name); };
  const part = p => { p.group = null; p.hosting = false; for (const q of p.with) { q.with.delete(p); tell(q, 'down', p.name); } p.with.clear(); };
  async function native(p, m) {
    p.log.push(m.op);
    if (m.op === 'hello') setTimeout(() => tell(p, 'auth', p.signed, true), 50);
    if (m.op === 'save') p.file = m.json;
    if (m.op === 'scores') { await sleep(200); if (p.fail-- > 0) return 1; p.scores = m.scores; await sleep(300); return 0; }
    if (m.op === 'share') p.shared = m.text;
    if (m.op === 'poster') p.poster = m;
    if (m.op === 'board') { p.asked = m; if (!p.scores) return { total: 0, mine: 0, rows: [] }; return { total: 7, mine: 2, rows: [{ id: 'a', name: '<b>Ana</b>', rank: 1, a: 20, b: 900, me: false }, { id: 'b', name: 'Halen', rank: 2, a: 14, b: 500, me: true }] }; }
    if (m.op === 'leave') part(p);
    if (m.op === 'host') p.hosting = true;
    if (m.op === 'match') { part(p); p.group = m.group; setTimeout(() => { for (const q of phones) if (q !== p && q.group === p.group && !p.with.has(q)) { link(p, q); for (const o of q.with) if (o !== p && !p.with.has(o)) link(p, o); } }, 1500); }
    if (m.op === 'send') for (const t of m.parts) { assert(Buffer.byteLength(t) <= 1000, 'a piece over 1000 bytes'); p.sent++; for (const q of p.with) if (Math.random() > .05) setTimeout(() => tell(q, 'msg', p.name, t), Math.random() * 25); }
    return true;
  }
  async function phone(name, signed = true, cloud = []) {
    const p = { name, signed, cloud, with: new Set(), log: [], sent: 0, group: null, errs: [] }; phones.push(p);
    const x = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, userAgent: name, deviceScaleFactor: 1 });
    p.page = await x.newPage(); p.page.on('pageerror', e => p.errs.push(e.message));
    p.page.on('request', q => { if (!q.url().startsWith('http://localhost') && !/^(data|blob):/.test(q.url())) outside.push(q.url()); });
    await p.page.exposeFunction('native', m => native(p, m));
    await p.page.addInitScript(() => { window.webkit = { messageHandlers: { game: { postMessage: m => window.native(m) } } }; });
    await p.page.goto(home); await p.page.waitForFunction(() => window.GC && UI.cur !== undefined); await sleep(400);
    return p;
  }
  const shot = (p, n) => out && p.page.screenshot({ path: path.join(out, n + '.png') });

  const h = await phone('host'), g = await phone('guest'), k = await phone('third'), off = await phone('off', false);
  // saves: the file wins when iOS has cleared localStorage
  await h.page.evaluate(() => { Meta.P.seenHelp = Meta.P.seenGate = true; Meta.addCoins(777); Meta.addXp(5000); Meta.save(); }); await sleep(100);
  const lv = await h.page.evaluate(() => { localStorage.clear(); return Meta.level().level; });
  await h.page.reload(); await sleep(1200);
  assert.deepStrictEqual(await h.page.evaluate(() => [Meta.level().level, Meta.coins() >= 777]), [lv, true]); assert(lv > 1);
  console.log('ok save comes back from the file, level', lv);
  // iCloud: a deleted and reinstalled app starts empty and gets everything back, at the start or a little later
  const best = h.file, level = p => p.page.evaluate(() => [Meta.level().level, Meta.coins()]), top = await level(h);
  for (const late of [false, true]) {
    const n = await phone('new' + late, true, late ? [] : [best]); if (late) { assert.strictEqual((await level(n))[0], 1); await tell(n, 'saves', [JSON.stringify({ xp: 3 }), 'broken', best]); await sleep(100); }
    assert.deepStrictEqual(await level(n), top); assert.strictEqual(JSON.parse(n.file).xp, JSON.parse(best).xp); assert.strictEqual(await n.page.evaluate(() => Meta.P.seenGate), true);
    // an empty or older save changes nothing, and nothing is written
    n.log.length = 0; await tell(n, 'saves', [JSON.stringify({ xp: 0 }), '{}', 'null', JSON.stringify({ xp: 10, earned: 1 }), best]); await sleep(100); assert.deepStrictEqual(await level(n), top); assert(!n.log.includes('save'));
    assert.deepStrictEqual(n.errs, []); await n.page.context().close(); phones.splice(phones.indexOf(n), 1);
  }
  console.log('ok a new install gets its progress back from iCloud');
  // leaving the app stops all sound, and iOS shows its player only for 'playback'. Coming back starts it again
  const audio = hidden => h.page.evaluate(async hidden => {
    Sfx.unlock(); if (hidden !== undefined) { Object.defineProperty(document, 'hidden', { value: hidden, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); } else Sfx.mute(false);
    await new Promise(f => setTimeout(f, 400)); return [window.testAC?.state, navigator.audioSession.type, navigator.mediaSession.metadata?.title];
  }, hidden);
  await h.page.addInitScript(() => { const A = window.AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.testAC = this; } }; Object.defineProperty(navigator, 'audioSession', { value: {}, configurable: true }); });
  await h.page.reload(); await sleep(1200); await h.page.locator('#stage').tap();
  const on = ['running', 'playback', 'Planet Poachers']; assert.deepStrictEqual(await audio(), on);
  assert.deepStrictEqual(await audio(true), ['suspended', 'ambient', undefined]); assert.deepStrictEqual(await audio(false), on);
  console.log('ok the sound and the lock screen player stop when the app is left');
  // scores: nothing leaves before the player says yes
  const tap = (p, q) => p.page.locator(q).first().tap();
  await h.page.evaluate(() => Meta.finishRun({ mode: 'endless', wave: 3, score: 50, kills: 1, xp: 1 })); await sleep(100); assert(!h.scores);
  await h.page.evaluate(() => UI.show('board')); await sleep(300); await shot(h, 'ask'); await tap(h, '[data-act=sharing][data-arg="1"]'); await sleep(900); assert(h.scores); assert(/<b>Ana/.test(await h.page.locator('#lRows').innerText()), 'the board did not wait for the first scores');
  await h.page.evaluate(() => Meta.finishRun({ mode: 'endless', wave: 14, score: 500, kills: 9, xp: 100 })); await sleep(700);
  assert.deepStrictEqual(h.scores.wave, [14, 500]); assert.strictEqual(h.scores.level[0], await h.page.evaluate(() => Meta.level().level)); assert.deepStrictEqual(h.scores.week, [0, 0]);
  await h.page.evaluate(() => UI.show('board')); await sleep(300); await shot(h, 'board');
  await tap(h, '[data-act=lwho][data-arg="1"]'); await sleep(200); assert.strictEqual(h.asked.friends, true);
  const text = await h.page.locator('#scr').innerText();
  assert(/<b>Ana<\/b>/.test(text) && /number 2/.test(text) && !/Claude/.test(text)); assert(await h.page.locator('#lRows [data-act=friend], .find form').count() === 0);
  console.log('ok scores sent, board drawn, names escaped');
  await tap(h, '[data-act=show][data-arg=privacy]'); await sleep(300); await shot(h, 'privacy'); await tap(h, 'header [data-act=show]'); await sleep(300); assert(await h.page.locator('#lRows').count());
  await h.page.evaluate(() => GC.poster('/9j/', 'Vex is wanted')); await sleep(100); assert.deepStrictEqual(h.poster, { op: 'poster', jpeg: '/9j/', text: 'Vex is wanted' });
  // signed out
  await off.page.evaluate(() => UI.show('board')); await sleep(300); assert(/Sign in to Game Center/.test(await off.page.locator('#lRows').innerText()));
  if (COOP) { await off.page.evaluate(() => UI.show('crew')); await sleep(900); assert(/Crews are off/.test(await off.page.locator('#crewBox').innerText())); await shot(off, 'crew-off'); }
  await tell(off, 'auth', true, true); if (!COOP) { off.fail = 1; await off.page.evaluate(() => { Meta.addXp(500); UI.show('board'); }); await sleep(300); await tap(off, '[data-act=sharing][data-arg="1"]'); await sleep(12500); assert(off.scores, 'failed scores were not sent again'); } else { await off.page.evaluate(() => UI.show('crew')); await sleep(900); assert(/Start a crew/.test(await off.page.locator('#crewBox').innerText())); }
  console.log('ok signed out, then signed in later');
  if (!COOP) { // a solo run, and no co-op message ever goes to the app
    await h.page.evaluate(() => Core.start({ mode: 'endless' })); await h.page.waitForFunction(() => Core.debug.R?.foes.length, null, { timeout: 20000 }); await shot(h, 'solo'); await h.page.evaluate(() => Core.quit());
    assert(!fs.existsSync(path.join(root, 'net.js')) && !fs.existsSync(path.join(root, 'coop.js'))); assert.strictEqual(await h.page.evaluate(() => typeof window.claude), 'undefined');
    for (const p of phones) assert(!p.log.some(o => ['match', 'host', 'send', 'leave'].includes(o)), 'a co-op message'); console.log('ok solo run, no co-op in the app');
  } else {
  // co-op, a third player joins later
  await h.page.evaluate(() => UI.show('crew')); const code = await h.page.evaluate(() => Net.create());
  assert.strictEqual(await g.page.evaluate(c => Net.join(c), code), true); assert.strictEqual(await k.page.evaluate(c => Net.join(c), code), true); await sleep(800);
  assert.strictEqual(await h.page.evaluate(() => Net.peers().length), 2); assert(/Player guest/.test(await h.page.locator('#crewBox').innerText())); await shot(h, 'crew');
  await tap(h, '[data-act=sharecode]'); await sleep(200); assert.strictEqual(h.shared, `Join my crew in Planet Poachers. The code is ${code}.`);
  console.log('ok 3 phones in one crew. Shared text:', h.shared);
  await h.page.evaluate(() => Core.start({ mode: 'endless', coop: true }));
  const st = p => p.page.evaluate(() => { const R = Core.debug.R; return R && { st: R.st, foes: R.foes.length, crew: Object.keys(R.crew).length }; });
  // waves have short gaps with no foes, so look until all three phones show some at once
  let A, B, C; for (let i = 0; i < 40; i++) { await sleep(500); [A, B, C] = [await st(h), await st(g), await st(k)]; if (A?.foes && B?.foes && C?.foes) break; }
  console.log('run', JSON.stringify([A, B, C])); assert(A.foes && B.foes && C.foes && B.crew === 2); await shot(g, 'coop-guest');
  await k.page.evaluate(() => Net.leave()); await sleep(1000); assert.strictEqual(await h.page.evaluate(() => Net.peers().length), 1);
  await h.page.evaluate(() => { Core.quit(); Net.leave(); }); await sleep(6000); assert.strictEqual(await g.page.evaluate(() => Net.on), false);
  console.log('ok leaving');
  // two guests meet before the host does: they look again until the host is there
  const early = [g, k].map(p => p.page.evaluate(() => Net.join('ABCD'))); await sleep(4000);
  await h.page.evaluate(async () => { const r = await (await claude.use('room')).join('crew-abcd'); r.presence({ host: 1, p: [1, 1, 0, 0, 100, 0], h: 'vex' }); window.beat = setInterval(() => r.presence({ host: 1 }), 66); });
  assert.deepStrictEqual(await Promise.all(early), [true, true]); console.log('ok guests who came first find the host');
  // leaving the screen stops a search
  const q = off.page.evaluate(() => Net.join('WXYZ')); await sleep(500); await off.page.evaluate(() => Net.leave()); assert.strictEqual(await q, 'Stopped looking'); console.log('ok search stops');
  }
  for (const p of phones) assert.deepStrictEqual(p.errs, []); assert.deepStrictEqual(outside, []);
  console.log('ok no page errors, nothing loaded from the web');
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
