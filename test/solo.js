// The iPhone app at launch: the game without net.js, so no way into co-op or Versus and no word about them, while the web page keeps both. node test/solo.js <outdir>
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert'), out = process.argv[2] || '/tmp/look'; require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), WORD = /crew|co-?op\b|versus|multiplayer|play with friends|4 letter|coming soon/i;
  for (const [w, h, app] of [[874, 402, 1], [667, 375, 1], [874, 402, 0]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 2 }), errs = [], get = (f, a) => p.evaluate(f, a); p.on('pageerror', e => errs.push(e.stack.slice(0, 300)));
    if (app) await p.addInitScript(() => { window.webkit = { messageHandlers: { game: { postMessage: async () => ({}) } } }; const no = () => {}; window.GC = { on: false, sound: no, save: no, buzz: no, publish: no, setSharing: no, ready: async () => {}, asked: () => false, sharing: () => false, board: async () => ({ rows: [], pages: 0, page: 0 }) }; });
    if (app) await p.route('**/', async r => { const q = await r.fetch(), t = await q.text(), u = t.replace(/<script src="net\.js"><\/script>\n/, ''); assert.notEqual(t, u); r.fulfill({ response: q, body: u }); });
    await p.goto(s.url); assert.equal(await get(() => !Crew), !!app); await get(() => { View3.locked = true; Meta.P.seenHelp = Meta.P.seenGate = true; Meta.addXp(9e5); Meta.P.wanted.seen = 'x'; UI.show('menu'); }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/solo-${w}-${app}-camp.png` });
    assert.equal(await get(() => { const c = CanvasRenderingContext2D.prototype, f = c.fillText; let hit = 0; c.fillText = function (t, ...a) { if (/crew/i.test(t)) hit = 1; return f.call(this, t, ...a); }; return new Promise(r => setTimeout(() => { c.fillText = f; r(hit); }, 900)); }), app ? 0 : 1, 'the Crew label');
    await get(() => { UI.show('crew'); }); await p.waitForTimeout(300); assert.equal(await get(() => UI.cur), app ? '' : 'crew'); await get(() => { UI.show('modes'); }); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/solo-${w}-${app}-modes.png` });
    assert.equal(await p.locator('[data-act=mode]').count(), app ? 5 : 6);
    if (app) { // a tap on the fire, then the text of every screen
      await get(() => UI.show('menu')); await p.waitForTimeout(500); const at = await get(() => { const a = View3.project(SPOTS.fire.x, SPOTS.fire.y, 20), r = document.getElementById('cv')?.getBoundingClientRect() || { left: 0, top: 0 }; return [a.x + r.left, a.y + r.top]; });
      if (at[0] > 0 && at[0] < w && at[1] > 0 && at[1] < h) { await p.touchscreen.tap(...at); await p.waitForTimeout(400); assert.equal(await get(() => UI.cur), 'menu'); }
      for (const n of ['menu', 'modes', 'missions', 'weekly', 'hunt', 'hunter', 'bounty', 'wanted', 'board', 'privacy', 'settings', 'help', 'shop']) { await get(n => UI.show(n), n); await p.waitForTimeout(250); const t = await get(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map(e => e.ariaLabel).join(' ')); assert(!WORD.test(t), n + ': ' + (t.match(WORD) || [''])[0]); }
      await get(() => UI.show('settings')); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/solo-${w}-settings.png` }); await p.locator('[data-act=show][data-arg=privacy]').tap(); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/solo-${w}-privacy.png` });
      assert(/Planetpoachers@gmail.com/.test(await get(() => document.body.innerText))); await p.locator('header button').first().tap(); await p.waitForTimeout(300); assert.equal(await get(() => UI.cur), 'settings');
      await get(() => { Core.start({ mode: 'endless' }); }); await p.waitForTimeout(600); await get(() => Core.pause(true)); await p.waitForTimeout(200); assert(!WORD.test(await get(() => document.body.innerText)));
      for (const o of [{ mode: 'endless' }, { mode: 'weekly' }, { mode: 'mission', mid: await get(() => Meta.MISSIONS[0].id) }, { mode: 'heist' }, { mode: 'rush' }, { mode: 'hunt', mid: 30 }, { mode: 'defence' }]) { // each kind of run without net.js: start, fight, fall, end screen, play again
        await get(o => { if (Core.state !== 'menu') Core.quit(); Core.start(o); for (let i = 0; i < 400; i++) Core.step(1 / 60); }, o); await p.waitForTimeout(150); assert(await get(() => !!Core.debug.R), o.mode + ' did not start');
        await get(() => { Core.quit(); }); await p.waitForTimeout(400); const [c, t] = await get(() => [UI.cur, document.body.innerText]); assert.equal(c, 'end', o.mode); assert(!WORD.test(t), o.mode + ' end: ' + t.match(WORD)); await get(() => UI.show('menu'));
      }
    }
    assert.deepEqual(errs, []); await p.close(); console.log(w + 'x' + h, app ? 'app' : 'web', 'ok');
  }
  await b.close(); s.close();
})().catch(e => { console.log(e); process.exit(1); });
