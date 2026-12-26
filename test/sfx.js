// Renders every theme (8 s) and every sound through the real sfx.js in an OfflineAudioContext. node test/sfx.js [wav dir]
// Fails on errors, silence, NaN, peaks over 1, themes more than 4 dB apart, shots too close to booms, leaks, too many voices.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), dir = process.argv[2];
const THEMES = { camp: .3, rustfall: .6, mosswreck: .6, glasshollow: .6, cinderyard: .6, palecap: .6, boss10: 1, boss11: 1, boss12: 1, boss13: 1, boss14: 1 };
const SOUNDS = 'shot_blaster shot_shotgun shot_rail shot_rocket shot_flame shot_blade shot_cannon shot_swarm hit crit kill elite boom bigboom hurt boss bossdown dash power pick fuse shard wave over ui levelup zap gold claim chest path curse revive star sizzle ice bounce pod crystal gust freeze'.split(' ');
const bad = [], fail = m => bad.push(m), f1 = x => x.toFixed(1).padStart(6);
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', e => fail('page error ' + e.message));
  await p.evaluate(src => {
    // one render: a fresh copy of sfx.js on a fake live context. at = [[second, code to run with Sfx], ...]
    window.render = async (secs, at) => {
      const log = { src: [], made: 0, gone: 0, delays: [] }, rate = 32000, ac = new OfflineAudioContext(1, secs * rate, rate); let tick = null;
      Object.defineProperty(ac, 'state', { get: () => 'running' });
      for (const k of ['createGain', 'createBiquadFilter', 'createOscillator', 'createBufferSource', 'createDelay']) {
        const make = ac[k].bind(ac);
        ac[k] = (...a) => {
          const n = make(...a), off = n.disconnect.bind(n); let on = true; log.made++; n.disconnect = () => { off(); if (on) { on = false; log.gone++; } };
          if (k === 'createDelay') log.delays.push(log.src.length);
          if (n.start) { const r = [0, 0], start = n.start.bind(n), stop = n.stop.bind(n); log.src.push(r); n.start = (t, ...o) => { r[0] = t; start(t, ...o); }; n.stop = t => { r[1] = t; stop(t); }; }
          return n;
        };
      }
      // audio errors are swallowed in the game, so the copy under test rethrows them
      const code = src.replace(/catch \(e\) \{ (ac = null;|\/\* audio is never fatal \*\/) \}/g, 'catch (e) { window.errs.push(e.message); }');
      window.errs = [];
      const Sfx = new Function('window', 'setInterval', 'clearInterval', 'clamp', code + ';return Sfx')({ AudioContext: function () { return ac; } , errs: window.errs }, fn => (tick = fn, 1), () => { tick = null; }, (v, a, b) => Math.min(b, Math.max(a, v)));
      Sfx.unlock(); const todo = [...at];
      const go = t => { while (todo.length && todo[0][0] <= t + 1e-6) new Function('Sfx', todo.shift()[1])(Sfx); tick?.(); };
      go(0);
      for (let t = .05; t < secs - .01; t += .05) ac.suspend(t).then(() => { try { go(t); } catch (e) { errs.push(e.message); } OfflineAudioContext.prototype.resume.call(ac); });
      const d = (await ac.startRendering()).getChannelData(0); await new Promise(r => setTimeout(r, 60));
      let peak = 0, sum = 0, ph = 0, nan = false, lp = 0, win = 0, best = 0; const W = rate * .05 | 0, k = 1 - Math.exp(-2 * Math.PI * 250 / rate);
      for (let i = 0; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) { nan = true; break; } peak = Math.max(peak, Math.abs(v)); sum += v * v; lp += (v - lp) * k; ph += (v - lp) ** 2; win += v * v; if (i >= W) win -= d[i - W] ** 2; best = Math.max(best, win); }
      const db = x => 10 * Math.log10(x + 1e-12), ev = log.src.flatMap(([a, z]) => z > a ? [[a, 1], [z, -1]] : []).sort((x, y) => x[0] - y[0] || x[1] - y[1]); let n = 0, most = 0; for (const e of ev) most = Math.max(most, n += e[1]);
      let wav = ''; if (window.keep) { const q = new Uint8Array(Int16Array.from(d, v => v * 32000).buffer); for (let i = 0; i < q.length; i += 8192) wav += String.fromCharCode(...q.subarray(i, i + 8192)); wav = btoa(wav); }
      return { peak, nan, rms: db(sum / d.length), phone: db(ph / d.length), loud: db(best / W), voices: most, made: log.made, left: log.made - log.gone, src: log.src, delays: log.delays, errs: window.errs, wav };
    };
  }, fs.readFileSync(path.join(root, 'sfx.js'), 'utf8'));
  await p.evaluate(k => { window.keep = k; }, !!dir); if (dir) fs.mkdirSync(dir, { recursive: true });
  const run = async (name, secs, at, floor = -60) => {
    const r = await p.evaluate(([s, a]) => render(s, a), [secs, at]);
    if (r.errs.length) fail(`${name}: ${r.errs[0]}`); if (r.nan) fail(name + ': NaN'); if (r.peak > 1) fail(`${name}: peak ${r.peak.toFixed(2)}`); if (r.loud < floor) fail(name + ': silent');
    if (r.voices > 46) fail(`${name}: ${r.voices} voices`);
    if (dir) { const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(32000, 24); h.writeUInt32LE(64000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(`${dir}/${name}.wav`, Buffer.concat([h, d])); }
    return r;
  };
  console.log('theme          rms   phone  quiet(.35)  peak voices');
  const all = {};
  for (const [t, heat] of Object.entries(THEMES)) {
    const r = all[t] = await run(t, 8, [[0, `Sfx.music(true,${heat},'${t}')`]]), q = await run(t + '-low', 8, [[0, `Sfx.music(true,${t === 'camp' ? .1 : .35},'${t}')`]]);
    console.log(t.padEnd(12), f1(r.rms), f1(r.phone), f1(q.rms), '     ', r.peak.toFixed(2), r.voices);
  }
  for (const k of ['rms', 'phone']) { const v = Object.values(all).map(r => r[k]), d = Math.max(...v) - Math.min(...v); console.log(k, 'spread', d.toFixed(1), 'dB'); if (d > 4) fail(`themes ${d.toFixed(1)} dB apart (${k})`); }
  console.log('sound          loudest 50 ms, peak'); const S = {};
  for (const s of SOUNDS) { const r = S[s] = await run(s, 2, [[0, `Sfx.play('${s}')`]], -45); console.log(s.padEnd(12), f1(r.loud), r.peak.toFixed(2)); if (r.left > 4) fail(`${s}: ${r.left} nodes still connected`); }
  const loud = Math.min(...['boom', 'hurt', 'boss'].map(s => S[s].loud));
  for (const s of SOUNDS) if (/^shot|^hit$/.test(s) && S[s].loud > loud - 5) fail(`${s} only ${(loud - S[s].loud).toFixed(1)} dB under boom, hurt and boss`);
  // the worst fight, then music off: voices stay capped, peaks under 1, every node is let go
  const mess = [[0, "Sfx.music(true,1,'boss11')"]];
  for (let i = 1; i < 110; i++) mess.push([i * .05, `Sfx.play('shot_${['blaster', 'shotgun', 'swarm'][i % 3]}');Sfx.play('hit');${i % 2 ? '' : "Sfx.play('kill');"}${i % 6 ? '' : "Sfx.play('boom');Sfx.play('zap');"}${i % 25 ? '' : "Sfx.play('hurt');Sfx.play('bigboom');Sfx.play('bossdown');"}`]);
  const m = await run('mess', 9, [...mess, [5.6, 'Sfx.music(false)']]);
  console.log('mess: peak', m.peak.toFixed(2), 'voices', m.voices, 'nodes', m.made, 'left', m.left); if (m.left > 9) fail(`mess leaves ${m.left} nodes connected`);
  // theme change: one swap, the old notes stop at it, undefined keeps the theme
  const c = await run('change', 6, [[0, "Sfx.music(true,1,'boss10')"], [2, "Sfx.music(true,.6,'palecap')"], [3.5, 'Sfx.music(true,.8)'], [4, "Sfx.music(true,.8,'nowhere')"]]);
  if (c.delays.length !== 2) fail(`change: ${c.delays.length} players, want 2`); const end = Math.max(...c.src.slice(0, c.delays[1]).map(s => s[1])); console.log('old theme ends', (end - 2).toFixed(2), 's after the change'); if (end > 2.75) fail('old theme rings on');
  const q = await run('mute', 1, [[0, "Sfx.mute(true);Sfx.music(true,1,'camp');Sfx.play('boom')"]], -200); if (q.src.length) fail('mute still makes voices');
  await b.close(); console.log(bad.length ? 'FAIL\n' + bad.join('\n') : 'ok'); process.exit(bad.length ? 1 : 0);
})();
