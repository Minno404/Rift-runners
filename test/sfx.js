// Checks the recorded sounds: files, credits, loudness (ffmpeg), then the real sfx.js in a browser with a level meter on its output. node test/sfx.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), { spawnSync } = require('child_process'), root = path.join(__dirname, '..');
const bad = [], fail = m => bad.push(m), src = fs.readFileSync(path.join(root, 'sfx.js'), 'utf8'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const T = new Function('window', 'clamp', src.replace('return { STYLES,', 'return { SOUNDS, LOOPS, PLACES, STYLES,') + ';return Sfx')({}, (v, a, b) => Math.min(b, Math.max(a, v)));

// ---- files
if (/createOscillator|createBuffer\(|createMediaElement|new Audio\(/.test(src)) fail('sfx.js makes sound in code or uses an audio element');
const fx = Object.entries(T.SOUNDS).flatMap(([k, s]) => Array.from({ length: s[3] }, (_, i) => `fx/${k}_${i + 1}.mp3`)), songs = Object.keys(T.LOOPS).map(k => `music/${k}.mp3`), want = [...fx, ...songs].sort();
const have = ['fx', 'music'].flatMap(d => fs.readdirSync(path.join(root, 'audio', d)).map(f => d + '/' + f)).sort(), credits = read('audio/CREDITS.md');
if (want.join() !== have.join()) fail('files and tables differ: ' + [...want.filter(f => !have.includes(f)), ...have.filter(f => !want.includes(f))].join(' '));
for (const f of have) { const line = credits.split('\n').find(l => l.startsWith(`| ${f} |`)); if (!line) fail(f + ' is not in CREDITS.md'); else if (!/https:\/\/.*(CC0 1\.0|CC BY [34]\.0)/.test(line) || /by ,|-NC|-SA|-ND|undefined/.test(line)) fail(f + ': credit line is not complete'); }
const by = credits.split('\n').filter(l => l.startsWith('| ') && l.includes('CC BY') && l.startsWith('| music')).map(l => l.split(' | ')[1]); for (const t of by) if (!T.CREDITS.some(c => c.includes(`"${t}"`) && c.includes('CC BY'))) fail(t + ' is not in Sfx.CREDITS');
const mb = have.reduce((s, f) => s + fs.statSync(path.join(root, 'audio', f)).size, 0) / 1e6; if (mb > 25) fail(`audio is ${mb.toFixed(1)} MB`);
// every name the game plays
const game = ['core', 'ui', 'hub', 'modes', 'hazards', 'enemies', 'camp3d'].map(f => read(f + '.js')).join('\n'), names = new Set([...game.matchAll(/(?:Sfx|a|api)\.play\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].flatMap(m => [...m[1].matchAll(/'([a-z_]+)'/g)].map(x => x[1])).filter(n => !['element', 'weapon', 'cannon', 'shot_'].includes(n)));
for (const w of 'blaster shotgun rail rocket flame blade cannon swarm'.split(' ')) names.add('shot_' + w); names.add('gunshot');
for (const n of names) if (!T.SOUNDS[n]) fail('no sound for ' + n);
// every theme and style has a track
for (const [k, f] of Object.entries(T.PLACES)) if (!T.LOOPS[f]) fail(`${k}: no track ${f}`);
for (const [k, s] of Object.entries(T.STYLES)) if (!s.name || !s.text || (k !== 'planet' && (s.tracks.length !== 2 || s.tracks.some(f => !T.LOOPS[f])))) fail(k + ': style is not complete');
if (Object.keys(T.STYLES)[0] !== 'planet' || Object.keys(T.STYLES).length < 7) fail('styles: planet first, then 6 or more');

// ---- loudness
const ff = a => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...a], { maxBuffer: 1 << 28 }), lufs = {};
for (const f of songs) {
  const e = ff(['-i', path.join(root, 'audio', f), '-af', 'ebur128', '-f', 'null', '-']).stderr.toString(), k = path.basename(f, '.mp3'); lufs[k] = +e.match(/I:\s+(-?[\d.]+) LUFS/g).at(-1).match(/-?[\d.]+/)[0];
  const [, m, s] = e.match(/Duration: 00:(\d\d):([\d.]+)/), d = m * 60 + +s; if (d < T.LOOPS[k] + .35 || T.LOOPS[k] < 60) fail(`${k}: ${d} s of file for a loop of ${T.LOOPS[k]} s`);
  // the loop: the sound right after its end is the sound at its start
  const pcm = ff(['-v', 'error', '-i', path.join(root, 'audio', f), '-ac', '1', '-ar', '44100', '-f', 's16le', '-']).stdout, x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1), a = Math.round(.15 * 44100), n = Math.round(T.LOOPS[k] * 44100); let ab = 0, aa = 0, bb = 0;
  for (let i = a; i < a + 6000; i++) { ab += x[i] * x[i + n]; aa += x[i] ** 2; bb += x[i + n] ** 2; } if (ab / Math.sqrt(aa * bb) < .95) fail(`${k}: loop does not close (${(ab / Math.sqrt(aa * bb)).toFixed(2)})`);
}
const lv = Object.values(lufs), spread = Math.max(...lv) - Math.min(...lv); console.log(`${songs.length} tracks, ${fx.length} effects, ${mb.toFixed(1)} MB. Music ${Math.min(...lv)} to ${Math.max(...lv)} LUFS`); if (spread > 2) fail(`music is ${spread.toFixed(1)} dB apart`);

// ---- shots on a phone speaker: all clips of a gun are equally loud above 500 Hz, and start at once
for (const k of Object.keys(T.SOUNDS).filter(k => k.startsWith('shot_'))) {
  const v = Array.from({ length: T.SOUNDS[k][3] }, (_, i) => { const o = ff(['-v', 'error', '-i', path.join(root, 'audio/fx', `${k}_${i + 1}.mp3`), '-af', 'highpass=f=500,highpass=f=500', '-ac', '1', '-ar', '44100', '-f', 's16le', '-']).stdout, x = new Int16Array(o.buffer, o.byteOffset, o.length >> 1); let top = 0; for (let a = 0; a + 2205 <= x.length; a += 220) { let s = 0; for (let j = a; j < a + 2205; j++) s += (x[j] / 32768) ** 2; top = Math.max(top, s / 2205); } return 10 * Math.log10(top) + 20 * Math.log10(T.SOUNDS[k][2]); });
  if (Math.max(...v) - Math.min(...v) > 1.5) fail(`${k}: clips differ by ${(Math.max(...v) - Math.min(...v)).toFixed(1)} dB on a phone`); if (Math.min(...v) < -28) fail(`${k}: ${Math.min(...v).toFixed(1)} dB is lost under the music on a phone`);
}

// ---- live
(async () => {
  const late = new Set(), srv = http.createServer((q, r) => { const f = q.url.slice(1); if (!f) return r.end('<script>window.clamp=(v,a,b)=>Math.min(b,Math.max(a,v))</script>'); if (late.has(f)) return r.writeHead(404).end(); fs.readFile(path.join(root, f), (e, d) => e ? r.writeHead(404).end() : r.end(d)); }).listen(0);
  await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async before => {
    const p = await b.newPage(); p.on('pageerror', e => fail('page error ' + e.message)); await p.goto('http://localhost:' + srv.address().port);
    await p.evaluate(() => {
      window.gc = []; window.GC = { sound: x => gc.push(x) }; window.started = []; const connect = AudioNode.prototype.connect, start = AudioBufferSourceNode.prototype.start;
      AudioNode.prototype.connect = function (n, ...a) { if (n instanceof AudioDestinationNode) { window.meter = this.context.createAnalyser(); meter.fftSize = 32768; connect.call(this, meter); } return connect.call(this, n, ...a); };
      AudioBufferSourceNode.prototype.start = function (...a) { started.push({ len: this.buffer.duration, loop: this.loop, src: this }); this.addEventListener('ended', () => { this.over = true; }); return start.apply(this, a); };
      window.wait = ms => new Promise(r => setTimeout(r, ms)); window.level = () => { const d = new Float32Array(32768); meter.getFloatTimeDomainData(d); let s = 0, k = 0; for (const v of d) { s += v * v; k = Math.max(k, Math.abs(v)); } return { rms: 10 * Math.log10(s / d.length + 1e-12), peak: k }; };
      window.songs = () => started.filter(s => s.loop && !s.src.over).length; window.track = async n => { for (let i = 0; i < 100; i++) { if (started.filter(s => s.loop).length >= n) return wait(1800); await wait(50); } throw Error('track ' + n + ' never started'); };
    });
    if (before) await p.evaluate(before); await p.addScriptTag({ content: src + ';window.Sfx = Sfx' }); return p;
  };
  // the title: everything set before unlock, as in Core.init
  let p = await open(); const r = await p.evaluate(async () => {
    const o = {}; Sfx.mute(false); Sfx.volume(.7, .7); Sfx.style('nope'); Sfx.style('toString'); Sfx.music(true, .1, 'camp'); Sfx.play('boom'); Sfx.unlock(); Sfx.unlock();
    await track(1); o.title = level().rms; o.len = started[0].len; Sfx.music(true, .1, 'nowhere'); Sfx.music(true, .2); await wait(300); o.same = started.length;
    Sfx.music(true, .1, 'camp'); const at = async (m, f) => { Sfx.volume(m, f); await wait(900); let s = 0; for (let i = 0; i < 5; i++) { await wait(700); s += 10 ** (level().rms / 10); } return 10 * Math.log10(s / 5); };
    o.curve = []; for (const m of [.2, .4, .7, 1]) o.curve.push(await at(m, .7)); Sfx.volume(0, .7); await wait(2000); o.zero = level().rms; o.off = songs(); Sfx.volume(.7, .7); await track(2);
    Sfx.style('western'); await track(3); o.west = level().rms; o.one = songs(); Sfx.music(true, .6, 'boss10'); await track(4); o.boss = started.at(-1).len; Sfx.style('planet'); await track(5); Sfx.music(true, .1, 'boss33'); await track(6); o.hunt = started.at(-1).len;
    Sfx.music(true, .5, 'rustfall'); Sfx.music(true, .5, 'vault'); Sfx.music(true, .5, 'palecap'); await wait(3500); o.fast = started.at(-1).len; o.last = songs();
    Sfx.mute(true); await wait(1800); o.mute = level().rms; const n = started.length; Sfx.play('boom'); o.muted = started.length - n; Sfx.mute(false); Sfx.volume(0, 0); Sfx.play('boom'); o.none = started.length - n; Sfx.volume(0, .7); Sfx.volume(0, .6); o.gc = gc.join(); return o;
  });
  console.log('title', r.title.toFixed(1), 'dB, western', r.west.toFixed(1), 'dB, slider .2 .4 .7 1:', r.curve.map(x => x.toFixed(1)).join(' '), 'dB');
  const L = T.LOOPS, near = (a, k) => Math.abs(a - L[k] - .45) < .2;
  if (r.title < -30) fail('the title music is too quiet'); if (!near(r.len, 'camp')) fail('the title is not the camp track'); if (r.same !== 1) fail('an unknown theme or style starts a track'); if (r.off || r.zero > -90) fail('music slider at 0 still plays');
  r.curve.forEach((v, i) => { if (i && v < r.curve[i - 1] + 2) fail('music slider step ' + i + ' is not louder'); }); if (r.one !== 1 || r.last !== 1) fail('more than one track is left playing'); if (!near(r.boss, 'western_boss')) fail('no boss track in a style'); if (!near(r.hunt, 'hunt')) fail('boss33 is not hunt'); if (!near(r.fast, 'palecap')) fail('fast theme changes end on the wrong track');
  if (r.mute > -90 || r.muted || r.none) fail('mute or volume 0 still plays'); if (r.gc !== 'true,false,true,false,true') fail('GC.sound got ' + r.gc); await p.close();
  // effects: every one is heard, and the worst fight peaks under 1 with both sliders at 1
  p = await open(); const loud = await p.evaluate(async names => {
    Sfx.volume(0, .7); Sfx.unlock(); await wait(4000); const o = {}; for (const n of names) { await wait(Math.max(900, (o.end || 0) - performance.now())); const c = started.length; Sfx.play(n); await wait(350); o[n] = [started.length - c, level().peak]; o.end = performance.now() + started.at(-1).len * 1000; } delete o.end; return o;
  }, Object.keys(T.SOUNDS));
  console.log('peaks:', Object.entries(loud).map(([k, v]) => `${k} ${v[1].toFixed(2)}`).join(', ')); for (const [k, [n, v]] of Object.entries(loud)) if (n !== 1 || v < .008) fail(`${k}: ${n} played, peak ${v.toFixed(3)}`);
  for (const k in loud) if (/^shot|^hit$/.test(k) && loud[k][1] > .45) fail(k + ' is as loud as a big explosion');
  // rapid fire in a crowd: every shot is played and none is cut off. The flamethrower is one sound that ends with the trigger
  const burst = await p.evaluate(async () => { const o = {}; let c = started.length, n = 0; for (let i = 0; i < 40; i++) { for (let j = 0; j < 4; j++) Sfx.play(['hit', 'kill', 'shard', 'crit'][j]); const b = started.length; Sfx.play('shot_blaster'); n += started.length - b; await wait(80); } o.shots = n; await wait(900); c = started.length; for (let i = 0; i < 20; i++) { Sfx.play('shot_flame'); await wait(58); } o.flames = started.length - c; o.on = !started.at(-1).src.over; await wait(900); o.off = started.at(-1).src.over; return o; });
  if (burst.shots !== 40 || burst.flames !== 1 || !burst.on || !burst.off) fail('rapid fire: ' + JSON.stringify(burst));
  const mess = await p.evaluate(async () => { Sfx.volume(1, 1); Sfx.music(true, 1, 'boss10'); await track(1); let top = 0, most = 0; for (let i = 1; i < 90; i++) { for (const n of ['shot_shotgun', 'shot_blaster', 'hit', 'kill', ...(i % 5 ? [] : ['boom', 'zap']), ...(i % 20 ? [] : ['hurt', 'bigboom', 'bossdown', 'boss'])]) Sfx.play(n); await wait(50); top = Math.max(top, level().peak); most = Math.max(most, started.filter(s => !s.src.over).length); } return [top, most]; });
  console.log('worst fight, sliders at 1: peak', mess[0].toFixed(2), 'voices', mess[1]); if (mess[0] >= 1) fail('peak ' + mess[0]); if (mess[1] > 42) fail(mess[1] + ' voices'); await p.close();
  // missing files: no error, the rest goes on
  late.add('audio/fx/boom_1.mp3').add('audio/fx/gunshot_1.mp3').add('audio/music/metal.mp3'); p = await open(); const m = await p.evaluate(async () => { Sfx.unlock(); Sfx.music(true, .5, 'camp'); await track(1); Sfx.style('metal'); await wait(1200); const a = songs(); Sfx.style('funk'); await track(2); await wait(1500); const c = started.length; Sfx.play('gunshot'); Sfx.play('boom'); return [a, songs(), started.length - c]; });
  if (m.join() !== '1,1,1') fail('missing files: ' + m); await b.close(); srv.close(); console.log(bad.length ? 'FAIL\n' + bad.join('\n') : 'ok'); process.exit(bad.length ? 1 : 0);
})();
