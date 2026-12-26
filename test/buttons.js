// Ability buttons, pause and sound, with the notch width arriving after the page has loaded as in the iPhone app. node test/buttons.js
const serve = require('./serve.js'), { chromium } = require('playwright'), fs = require('fs'), probe = fs.readFileSync(__dirname + '/../ios/test/probe.js', 'utf8');
(async () => {
  const s = await serve(), b = await chromium.launch({ args: [...serve.args, '--autoplay-policy=no-user-gesture-required'] }); let bad = 0;
  await Promise.all([[852, 393, 59], [667, 375, 0], [393, 852, 59]].map(async ([w, h, notch]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); await p.addInitScript({ path: __dirname + '/../ios/test/probe-start.js' }); p.on('pageerror', e => { bad++; console.log(e.message); });
    await p.goto(s.url); await p.waitForTimeout(800); await p.evaluate(n => { const c = document.getElementById('stage').style; c.setProperty('--sl', n + 'px'); c.setProperty('--sr', n + 'px'); }, notch); await p.waitForTimeout(300);
    const r = await p.evaluate(`(async () => {${probe}})()`); if (!r.endsWith('ALL OK')) bad++; console.log(w + 'x' + h, r);
  }));
  await b.close(); s.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
