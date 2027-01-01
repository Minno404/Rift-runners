// A full screen of enemies: what one frame costs. node test/perf.js [look at it: outdir]
const serve = require('./serve.js'), { chromium } = require('playwright'), assert = require('assert');
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }), p = await (await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 1 })).newPage(); p.on('pageerror', e => console.log(e.stack.slice(0, 500)));
  await p.goto(s.url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(900);
  const r = await p.evaluate(async () => {
    window.requestAnimationFrame = () => 0; View3.locked = true; UI.pick = () => {}; Meta.P.runs = 3; Meta.P.seenHelp = true; Core.start({ mode: 'endless' }); const D = Core.debug, { R, me } = D; await new Promise(r => setTimeout(r, 300));
    R.diff = 24; R.s = 23; R.left = 0; R.perks = { multi: 3, rate: 4, pierce: 2, saw: 2, drone: 2, echo: 1 }; me.inv = 1e9; me.max = me.hp = 1e9; let n = 0;
    const fill = () => { while (R.foes.length < 34) { const a = n * 2.4, d = 190 + n % 7 * 52, kinds = Object.keys(ENEMIES); Foe.make({ stage: 24, foes: R.foes, mods: R.mods, crew: 1, rng: Math.random }, +kinds[n++ % kinds.length], me.x + Math.cos(a) * d, me.y + Math.sin(a) * d * .7, n % 9 === 0 ? 1 + n % 4 : 0); } };
    D.sticks.r = { x: 1, y: 0 }; const T = { step: [], calls: 0, tris: 0, shots: 0, ebul: 0 };
    for (let i = 0; i < 420; i++) { fill(); D.sticks.r = { x: Math.cos(i / 40), y: Math.sin(i / 40) }; me.hp = 1e9; const t = performance.now(); Core.step(1 / 60); T.step.push(performance.now() - t); }
    const med = a => a.sort((x, y) => x - y)[a.length >> 1], out = {};
    for (const l of [0, 1, 2, 3]) { View3.force?.(l); let calls = 0, tris = 0; const gl = document.getElementById('gl').getContext('webgl2'); for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const o = WebGL2RenderingContext.prototype[f]; gl[f] = (...q) => { calls++; tris += (f.startsWith('drawA') ? q[2] : q[1]) / 3 * (f === 'drawArraysInstanced' ? q[3] : f === 'drawElementsInstanced' ? q[4] : 1); o.apply(gl, q); }; }
      const a = []; for (let i = 0; i < 24; i++) { const t = performance.now(); Core.paint?.(1 / 60); { const c = document.getElementById('gl'), g = c.getContext('webgl2') || c.getContext('webgl'); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); } a.push(performance.now() - t); } out[l] = { ms: +(a.slice(4).reduce((x, y) => x + y) / 20).toFixed(1), calls: Math.round(calls / 24), tris: Math.round(tris / 24) }; }
    return { step: +med(T.step).toFixed(2), worst: +Math.max(...T.step).toFixed(1), foes: R.foes.length, shots: R.shots.length, ebul: R.ebul.length, fx: R.fx.length, nums: R.nums.length, out };
  });
  console.log(JSON.stringify(r, null, 1)); await b.close(); s.close();
})().catch(e => { console.log(e); process.exit(1); });
