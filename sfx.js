'use strict';
// WebAudio synth: layered effects and one composed loop per place and boss. No files.
const Sfx = (() => {
  const VOL = .5, MUSIC = .42, CAP = 40;
  let ac = null, out = null, noiseBuf = null, muted = false, live = [];
  let musicOn = false, heat = 0, timer = 0, step = 0, nextAt = 0, musicOut = null, bus = null, cur = '', want = 'camp';
  const last = {};

  function unlock() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        const comp = ac.createDynamicsCompressor(), post = ac.createGain();
        comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 10; comp.attack.value = .002; comp.release.value = .16;
        post.gain.value = 1; // test/sfx.js: the worst fight still peaks under 1
        comp.connect(post); post.connect(ac.destination);
        out = ac.createGain(); out.gain.value = muted ? 0 : VOL; out.connect(comp);
        musicOut = ac.createGain(); musicOut.gain.value = MUSIC; musicOut.connect(out);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running') ac.resume()?.catch(() => {});
      run();
    } catch (e) { ac = null; }
  }

  // ---- one voice. w: wave, or 'lowpass' | 'bandpass' | 'highpass' = noise through that filter.
  // o: a attack, s seconds the pitch slides, hold = keep level until the end, lp [from, to] low pass, q, vib
  function cut(v, now) {
    const p = v.g.gain;
    if (p.cancelAndHoldAtTime) { p.cancelAndHoldAtTime(now); p.setTargetAtTime(0, now, .008); }
    v.src.stop(now + .04);
  }
  function voice(w, f0, f1, d, vol, at, to, pri, o = {}) {
    const now = ac.currentTime;
    live = live.filter(v => v.end > now);
    if (live.length >= CAP) {
      let low = live[0];
      for (const v of live) if (v.pri < low.pri) low = v;
      if (low.pri > pri) return;
      live.splice(live.indexOf(low), 1); cut(low, now);
    }
    const isNoise = w.endsWith('pass'), g = ac.createGain(), end = at + d, a = Math.min(o.a || .003, d * .4);
    const src = isNoise ? ac.createBufferSource() : ac.createOscillator();
    let f = null, p = src.frequency;
    if (isNoise || o.lp) {
      f = ac.createBiquadFilter(); f.type = isNoise ? w : 'lowpass'; f.Q.value = o.q || 1; src.connect(f); f.connect(g);
      if (!isNoise) { f.frequency.setValueAtTime(o.lp[0], at); f.frequency.exponentialRampToValueAtTime(o.lp[1], end); }
    } else src.connect(g);
    if (isNoise) { src.buffer = noiseBuf; src.loop = true; p = f.frequency; } else src.type = w;
    p.setValueAtTime(f0, at);
    if (f1 !== f0) p.exponentialRampToValueAtTime(f1, at + Math.min(o.s || d, d));
    if (o.vib && d > .4) { src.detune.setValueAtTime(0, at); for (let t = .2, k = 1; t < d; t += .09, k = -k) src.detune.linearRampToValueAtTime(k * o.vib, at + t); }
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + a);
    if (o.hold) g.gain.setValueAtTime(vol, Math.max(at + a, end - Math.min(.25, d * .4)));
    g.gain.exponentialRampToValueAtTime(.0001, end);
    g.connect(to);
    src.onended = () => { src.disconnect(); f?.disconnect(); g.disconnect(); };
    if (isNoise) src.start(at, Math.random()); else src.start(at);
    src.stop(end + .02);
    live.push({ src, g, end, pri, to });
  }

  // ---- effects: [importance 1 to 4, random pitch, volume, ...layers [wave, from Hz, to Hz, seconds, volume, delay, options]]
  const arp = (w, notes, gap, d, v, o) => notes.map((f, i) => [w, f, f, d, v, i * gap, o]);
  const SOUNDS = {
    // snap, then body, then tail
    shot_blaster: [1, .12, 2.52, ['highpass', 5000, 2500, .025, .2], ['square', 760, 150, .08, .13, 0, { s: .05, lp: [4000, 700] }], ['triangle', 230, 80, .09, .24]],
    shot_shotgun: [1, .1, 1.56, ['highpass', 3500, 1500, .03, .24], ['lowpass', 2600, 260, .17, .36], ['triangle', 190, 48, .15, .34, 0, { s: .07 }]],
    shot_rail: [1, .07, 1.51, ['highpass', 6000, 2500, .04, .22], ['sawtooth', 1900, 110, .2, .16, 0, { s: .12, lp: [6000, 500] }], ['sine', 240, 60, .18, .28], ['bandpass', 3000, 900, .22, .07, .04]],
    shot_rocket: [1, .1, 1.61, ['bandpass', 900, 300, .06, .3], ['bandpass', 380, 1500, .28, .24, .02], ['triangle', 150, 55, .2, .32]],
    shot_flame: [1, .2, 2.53, ['bandpass', 500, 1100, .16, .24, 0, { a: .03 }], ['lowpass', 400, 160, .15, .26, 0, { a: .02 }]],
    shot_blade: [1, .12, 4.49, ['bandpass', 1600, 4200, .1, .2, 0, { q: 3, a: .02 }], ['triangle', 1500, 1900, .13, .06], ['triangle', 320, 180, .08, .16]],
    shot_cannon: [1, .08, 1.02, ['highpass', 2500, 900, .03, .24], ['sine', 170, 40, .24, .42, 0, { s: .1 }], ['lowpass', 1300, 140, .22, .32]],
    shot_swarm: [1, .25, 4.20, ['square', 520, 940, .06, .08, 0, { lp: [3000, 1500] }], ['bandpass', 1400, 2600, .08, .18], ['triangle', 260, 150, .06, .16]],
    hit: [1, .25, 4.98, ['highpass', 3800, 2000, .018, .14], ['bandpass', 1300, 480, .055, .24, 0, { q: 1.5 }], ['triangle', 260, 110, .05, .15]],
    crit: [2, .1, 3.41, ['highpass', 5000, 3000, .03, .24], ['triangle', 1500, 1480, .14, .14], ['square', 420, 130, .09, .16, 0, { lp: [3000, 500] }]],
    kill: [2, .18, 1.94, ['highpass', 3000, 1200, .03, .26], ['square', 340, 60, .13, .2, 0, { s: .08, lp: [2600, 300] }], ['lowpass', 1700, 200, .16, .34], ['triangle', 150, 50, .15, .34]],
    elite: [3, .04, 1.89, ['lowpass', 2200, 120, .35, .5], ['triangle', 170, 45, .3, .5, 0, { s: .12 }], ...arp('sawtooth', [294, 370, 440], .07, .26, .2, { lp: [3000, 500] })],
    boom: [4, .15, 1.15, ['highpass', 2600, 800, .04, .5], ['lowpass', 1500, 90, .5, 1.1], ['sine', 130, 34, .45, 1.05, 0, { s: .18 }], ['bandpass', 600, 180, .6, .3, .06]],
    bigboom: [4, .08, 1.13, ['highpass', 3000, 600, .06, .6], ['lowpass', 1800, 60, .95, 1.3], ['sine', 120, 28, .8, 1.2, 0, { s: .3 }], ['triangle', 75, 32, .7, .6, .05], ['bandpass', 500, 120, 1.1, .4, .12]],
    hurt: [4, .08, 1.62, ['highpass', 2500, 1200, .03, .5], ['sawtooth', 260, 70, .24, .55, 0, { s: .14, lp: [2400, 300] }], ['sine', 150, 50, .22, .9], ['bandpass', 900, 300, .16, .6]],
    dash: [2, .1, 1.89, ['bandpass', 500, 3400, .15, .34, 0, { a: .03 }], ['sine', 180, 420, .12, .2], ['highpass', 4000, 6500, .16, .07, .04]],
    power: [3, .03, 1.28, ['sine', 90, 45, .3, .5], ['sawtooth', 110, 660, .32, .26, 0, { lp: [600, 4500] }], ['sawtooth', 165, 990, .32, .13, .03, { lp: [600, 4500] }], ['bandpass', 300, 3200, .34, .25]],
    pick: [2, 0, .93, ...arp('triangle', [523, 784], .06, .16, .3), ['highpass', 5000, 4000, .02, .1]],
    fuse: [3, 0, 1.23, ...arp('square', [330, 440, 659, 880], .07, .24, .15, { lp: [5000, 900] }), ['highpass', 3000, 6500, .4, .13], ['triangle', 110, 220, .4, .4], ['sine', 1760, 1760, .5, .1, .28]],
    shard: [1, .08, 3.61, ['sine', 1250, 1750, .07, .13], ['triangle', 2600, 2600, .05, .04]],
    wave: [3, 0, .87, ...arp('triangle', [294, 440], .14, .32, .32), ...arp('sawtooth', [147, 220], .14, .28, .12, { lp: [1500, 400] })],
    boss: [4, .01, 1.05, ['lowpass', 700, 50, 1.2, .8], ...[0, .28, .56].flatMap((t, i) => { const f = [98, 92.5, 73.4][i], d = i < 2 ? .4 : .9; return [['sawtooth', f, f, d, .5, t, { lp: [2200, 250] }], ['sawtooth', f * 1.507, f * 1.5, d, .26, t, { lp: [1800, 250] }], ['sine', f * 1.6, f * .5, .3, .8, t]]; })],
    bossdown: [4, .01, 1.59, ['highpass', 3000, 600, .06, .5], ['lowpass', 2200, 50, 1.1, 1.1], ['sine', 140, 28, .9, 1, 0, { s: .35 }], ...arp('sawtooth', [392, 494, 587, 784], .12, .38, .24, { lp: [4500, 700] }), ['triangle', 196, 196, .9, .4, .36]],
    over: [4, 0, 1.01, ...arp('triangle', [392, 330, 262, 196], .2, .5, .34), ...arp('sawtooth', [196, 165, 131, 98], .2, .5, .14, { lp: [1200, 250] }), ['lowpass', 500, 60, 1, .4]],
    ui: [2, .02, 3.91, ['sine', 880, 660, .05, .2], ['highpass', 4000, 3000, .012, .07]],
    levelup: [3, 0, .88, ...arp('square', [523, 659, 784, 1047], .08, .24, .15, { lp: [5000, 1200] }), ...arp('triangle', [262, 330, 392, 523], .08, .3, .25), ['sine', 2093, 2093, .5, .08, .3]],
    zap: [2, .2, 1.79, ['highpass', 6000, 2500, .05, .24], ['sawtooth', 2400, 160, .13, .18, 0, { s: .07 }], ['square', 90, 60, .14, .15, .02, { lp: [2500, 600] }], ['highpass', 4500, 3000, .07, .13, .07]],
    gold: [2, .03, 1.10, ['triangle', 1319, 1319, .07, .17], ['triangle', 1760, 1760, .2, .19, .06], ['sine', 3520, 3520, .14, .05, .06]],
    claim: [3, 0, 1.02, ...arp('triangle', [392, 587, 784, 988], .07, .28, .26), ...arp('sine', [1568, 1976], .1, .3, .08, {})],
    chest: [3, .02, .61, ['bandpass', 320, 700, .22, .4, 0, { q: 5 }], ['sine', 120, 60, .16, .5, .2], ['lowpass', 1400, 300, .1, .4, .2], ...arp('triangle', [523, 659, 784, 1047, 1319], .06, .3, .2).map(l => (l[5] += .28, l))],
    path: [2, 0, .58, ['sine', 294, 294, .3, .26], ['sine', 440, 440, .4, .24, .1], ['bandpass', 600, 1800, .3, .1]],
    curse: [3, .02, .70, ['sawtooth', 156, 104, .8, .24, 0, { lp: [1500, 250], a: .05 }], ['sawtooth', 220, 147, .8, .2, .04, { lp: [1500, 250], a: .05 }], ['sine', 78, 52, .8, .5], ['bandpass', 1500, 300, .7, .16]],
    revive: [3, 0, .67, ['bandpass', 400, 4000, .5, .13, 0, { a: .3 }], ...arp('triangle', [262, 392, 523, 784], .11, .45, .28), ...arp('sine', [131, 196, 262], .11, .5, .24)],
    star: [3, 0, .95, ...arp('sine', [1047, 1319, 1568, 2093], .055, .34, .16), ['highpass', 6000, 8000, .4, .05], ['triangle', 523, 523, .4, .18]],
    sizzle: [2, .15, 1.32, ['highpass', 3200, 5500, .3, .13, 0, { a: .02 }], ['bandpass', 1800, 900, .2, .15], ['bandpass', 2600, 1500, .05, .2, .12]],
    ice: [2, .12, 2.74, ['highpass', 5000, 7000, .05, .2], ['triangle', 2300, 2250, .16, .12], ['triangle', 3170, 3100, .12, .08, .025], ['bandpass', 2000, 900, .1, .2]],
    bounce: [1, .15, 1.98, ['sine', 210, 520, .11, .26], ['triangle', 420, 900, .07, .08], ['highpass', 3000, 2000, .012, .08]],
    pod: [2, .12, 1.77, ['sine', 380, 110, .13, .4], ['lowpass', 1600, 300, .14, .3], ['bandpass', 800, 1900, .3, .13, .05]],
    crystal: [2, .1, 1.44, ['highpass', 4500, 6500, .06, .2], ...arp('triangle', [2637, 1976, 3136, 1568], .035, .22, .1), ['bandpass', 1500, 600, .08, .24]],
    gust: [2, .15, 1.81, ['bandpass', 350, 1100, .7, .34, 0, { a: .25, q: 2 }], ['bandpass', 900, 400, .8, .18, .15, { a: .2, q: 2 }]],
    freeze: [3, .04, 1.30, ['bandpass', 4000, 700, .4, .24], ['sine', 160, 50, .3, .55], ...arp('triangle', [2349, 1865, 1397, 1175], .045, .4, .13), ['highpass', 6500, 5000, .5, .07, .1]],
  };
  const GAP = { shard: .045, hit: .06, kill: .04, boom: .08, bigboom: .15, sizzle: .15, gust: .3 };
  function play(name) {
    if (!ac || muted || ac.state !== 'running' || !Object.hasOwn(SOUNDS, name)) return;
    const now = ac.currentTime;
    if (now - (last[name] ?? -1) < (GAP[name] || (name.startsWith('shot') ? .045 : .025))) return;
    last[name] = now;
    try {
      const [pri, wob, gain, ...layers] = SOUNDS[name], p = 1 + (Math.random() - .5) * wob, v = gain * (wob ? .9 + Math.random() * .2 : 1);
      for (const [w, f0, f1, d, vol, t = 0, o] of layers) voice(w, f0 * p, f1 * p, d, vol * v, now + t, out, pri, o);
    } catch (e) { /* audio is never fatal */ }
  }

  // ---- music
  // instrument layers: [wave, from, to, volume, seconds (0 = as long as the note), options]. from and to under 20 multiply the note, above are Hz
  const INST = {
    pluck: [['triangle', 1, 1, .5, .55], ['sawtooth', 1, 1, .12, .3, { lp: [3500, 500] }]],
    kalimba: [['sine', 1, 1, .5, .42], ['sine', 3.01, 3, .14, .09], ['bandpass', 900, 600, .12, .02]],
    twang: [['sawtooth', .965, 1, .36, .6, { s: .05, lp: [4200, 500], q: 3 }], ['square', 1.003, 1.003, .08, .35, { lp: [3500, 700] }]],
    chop: [['sawtooth', 1, 1, .13, .09, { lp: [3000, 900] }]],
    bell: [['sine', 1, 1, .34, 1.1], ['sine', 2.76, 2.76, .11, .45], ['sine', 5.4, 5.4, .04, .12]],
    toll: [['sine', 1, 1, .5, 1.8], ['triangle', 2.4, 2.39, .2, 1.1], ['sine', 5.95, 5.95, .08, .4]],
    reed: [['sawtooth', .985, 1, .17, 0, { s: .06, a: .05, hold: 1, vib: 9, lp: [1500, 1000] }], ['triangle', 1, 1, .15, 0, { a: .05, hold: 1, vib: 9 }]],
    whistle: [['sine', .96, 1, .3, 0, { s: .08, a: .07, hold: 1, vib: 16 }]],
    ice: [['sine', 1, 1, .3, 0, { a: .02, vib: 7 }], ['sine', 3, 3, .05, .3]],
    pad: [['triangle', 1, 1, .1, 0, { a: .35, hold: 1 }]],
    organ: [['sawtooth', 1, 1, .07, 0, { a: .03, hold: 1, lp: [1100, 700] }]],
    warm: [['triangle', 1, 1, .62, 0, { a: .01 }], ['sine', 2, 2, .16, .25]],
    grit: [['sawtooth', 1, 1, .34, .2, { lp: [1500, 220], q: 4 }], ['triangle', 1, 1, .42, .22]],
    growl: [['sawtooth', .97, 1, .24, 0, { s: .07, a: .02, hold: 1, lp: [1300, 500], q: 2 }], ['square', 1.006, 1.006, .11, 0, { a: .02, hold: 1, lp: [900, 500] }]],
    lead: [['square', .98, 1, .13, 0, { s: .04, a: .008, hold: 1, vib: 14, lp: [3800, 1500] }], ['sawtooth', 1.005, 1.005, .12, 0, { a: .008, hold: 1, lp: [3500, 1200] }]],
    blip: [['square', 1, 1, .13, .08, { lp: [4500, 1200] }]],
    kick: [['sine', 170, 45, .95, .2, { s: .07 }], ['highpass', 2500, 1500, .1, .012]],
    snare: [['bandpass', 2000, 1300, .5, .13], ['triangle', 230, 140, .35, .09]],
    hat: [['highpass', 7000, 6500, .16, .04]],
    shaker: [['bandpass', 5200, 4600, .13, .07, { a: .025 }]],
    wood: [['sine', 900, 820, .24, .05], ['bandpass', 1500, 1100, .16, .025]],
    clang: [['triangle', 523, 518, .2, .3], ['triangle', 1411, 1400, .13, .2], ['highpass', 3500, 2500, .14, .05]],
    tom: [['sine', 190, 75, .6, .24, { s: .15 }], ['lowpass', 900, 300, .16, .06]],
    drip: [['sine', 700, 1500, .16, .07]],
    wind: [['bandpass', 380, 900, .2, 0, { a: 1.2, hold: 1, q: 3 }]],
  };
  // One character = a sixteenth: 0-9 a-z step of the scale, - holds the note, . is silence, x is a drum. Short lines repeat.
  // track: [instrument, joins at this intensity, volume, octave, 'c' = steps count from the bar's chord, '3' = chord of three, notes]
  const MINOR = [0, 2, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11], PHRYG = [0, 1, 3, 5, 7, 8, 10];
  const THEMES = {
    camp: { bpm: 84, root: 43, scale: [0, 2, 4, 5, 7, 9, 11], chords: '05340234', gain: .72, echo: [3, .25, .2], swing: .12, tracks: [
      ['warm', 0, .7, 0, 'c', '0-----..4---..4.'], ['pluck', 0, .55, 1, 'c', '0.2.4.7.9.7.4.2.'], ['pad', 0, .8, 1, '3', '0---------------'],
      ['reed', .08, .6, 2, '', '4---2-4-7-----4- 5-----4-2------- 3---5-7-5---3--- 4---------...... 4---2-4-7---8-7- 6---4---2------- 3-5-7-5-3---1--- 1---2---1-......'],
      ['shaker', .22, .7, 0, '', '..x...x...x...xx'], ['wood', .4, .5, 0, '', '....x.......x...'], ['kick', .5, .45, 0, '', 'x.......x.......']] },
    rustfall: { bpm: 108, root: 45, scale: MINOR, chords: '00560260', gain: 1.08, echo: [3, .3, .22], tracks: [
      ['warm', 0, .75, 0, 'c', '0---..0-4---..4-'], ['twang', 0, .8, 1, '', '7---4-7-8-9-8-7- 4-------..2-3-4- 5---7-9-8---7--- 6-----8-6------- 7---4-7-9-b-9-8- 9-------..8-7-6- 8---6-4-6-4-3--- 0-------........'],
      ['chop', .2, .9, 1, '3', '....0.......0.0.'], ['shaker', .3, .9, 0, '', 'x.xxx.xxx.xxx.xx'], ['kick', .4, .6, 0, '', 'x.......x.x.....'], ['snare', .55, .45, 0, '', '....x.......x..x'],
      ['whistle', .65, .6, 2, '', '4--------------- 4-----2-4------- 5-------7------- 6-----------4--- 4---------7----- 9-------8---7--- 6-------8------- 7-----------....']] },
    mosswreck: { bpm: 80, root: 38, scale: [0, 2, 3, 5, 7, 9, 10], chords: '00360430', gain: .73, echo: [3, .42, .35], swing: .2, tracks: [
      ['warm', 0, .75, 0, 'c', '0-----....0-..2-'], ['kalimba', 0, .6, 2, 'c', '0..4..2..7..4.2.'], ['drip', 0, .5, 0, '', '...........x.... ......x.......x.'],
      ['pluck', 0, .7, 2, '', '4---5-4---2----- ........0-1-2--- 3---5---7------- 6---5-4-3------- 4---7---9---7--- 8---6---4------- 5-4-3---1------- 0-------........'],
      ['pad', .25, .9, 1, '3', '0---------------'], ['wood', .35, .7, 0, '', 'x..x..x...x.x...'], ['kick', .5, .55, 0, '', 'x.........x.....'], ['shaker', .6, .8, 0, '', '..x...x...x...x.'], ['tom', .7, .4, 0, '', '............x.xx ....x...........']] },
    glasshollow: { bpm: 94, root: 40, scale: [0, 2, 4, 6, 7, 9, 11], chords: '01015140', gain: .69, echo: [3, .4, .3], tracks: [
      ['bell', 0, .5, 2, 'c', '0.4.7.4.9.7.4.2.'], ['warm', 0, .6, 0, 'c', '0-------....4---'], ['pad', 0, .9, 1, '3', '0---------------'],
      ['bell', .2, .7, 3, '', '4-------6---4--- 5-----3-1------- 4-------7---6--- 8-------5------- 9---7---4------- 5---3---1------- 4---6---8---6--- 7-------........'],
      ['hat', .4, .6, 0, '', '..x...x...x..xx.'], ['kick', .5, .5, 0, '', 'x.....x...x.....'], ['wood', .6, .4, 0, '', '....x.......x...'], ['blip', .7, .5, 2, 'c', '7.b.9.7.b.9.7.4.']] },
    cinderyard: { bpm: 116, root: 28, scale: PHRYG, chords: '00100051', gain: .72, echo: [3, .2, .12], tracks: [
      ['grit', 0, .8, 1, 'c', '0.000.000.004.20'], ['growl', 0, .75, 2, '', '0-------1---0--- 0-----3-1------- 1-------3---4--- 0-------........ 4-------5---4--- 3---1---0------- 5-------4---3--- 1-------3-1-....'],
      ['kick', .15, .7, 0, '', 'x...x...x...x...'], ['clang', .35, .5, 0, '', '....x.......x... ....x.......x.x.'], ['snare', .55, .5, 0, '', '....x.......x...'], ['tom', .6, .45, 0, '', '..............xx ..........x.x.xx'], ['organ', .7, 1, 3, '3', '0-------0---0---']] },
    palecap: { bpm: 70, root: 47, scale: MINOR, chords: '05260354', gain: .79, echo: [4, .5, .4], tracks: [
      ['wind', 0, .5, 0, '', 'x--------------- ................'], ['warm', 0, .55, 0, 'c', '0-----------....'], ['pad', 0, .8, 1, '3', '0---------------'],
      ['ice', 0, .8, 2, '', '4-------......7- 5-----------.... 6-------4---2--- 6-----------.... 7-------9---8--- 7-------5------- 5---4---2------- 4-----------....'],
      ['kick', .35, .5, 0, '', 'x..x............'], ['bell', .45, .3, 3, 'c', '..0...4...7...4.'], ['shaker', .55, .7, 0, '', 'x...x...x...x.x.'], ['tom', .7, .4, 0, '', '........x.....x.']] },
    // Warden Brask: a cavalry charge
    boss10: { bpm: 152, root: 40, scale: MINOR, chords: '00560045', gain: .64, echo: [3, .2, .12], tracks: [
      ['grit', 0, .8, 0, 'c', '0.000.000.000.00'], ['lead', 0, .8, 1, '', '7---7-7-9---7--- 4---7---b------- 9---9-9-b---9--- 8---6---8------- 7---7-7-9---b--- e---b---9---7--- 8---8-8-7---6--- 8---9---b-------'],
      ['kick', 0, .7, 0, '', 'x...x.x.x...x.x.'], ['snare', .3, .6, 0, '', '....x.......x.xx'], ['hat', .4, .7, 0, '', 'x.xxx.xxx.xxx.xx'], ['organ', .6, 1, 2, '3', '0-------0-----0-']] },
    // Mother Static: broken, buzzing runs
    boss11: { bpm: 164, root: 42, scale: [0, 1, 4, 5, 7, 8, 10], chords: '00100310', gain: .87, echo: [3, .35, .22], tracks: [
      ['blip', 0, .9, 2, 'c', '0240742047024a74'], ['grit', 0, .8, 0, 'c', '0..0..0.0..0.0..'], ['lead', .2, .7, 1, '', '7.7.8---7.7.4--- 7.7.9---8------- 8.8.a---8.8.5--- 7-------4-5-7-8- b.b.a---9.9.8--- a---9---8---7--- 8.8.9.8.7.5.4.1. 7-------........'],
      ['kick', 0, .7, 0, '', 'x..x..x...x.x...'], ['snare', .3, .6, 0, '', '....x.......x..x'], ['hat', .4, .7, 0, '', 'xxx.xxx.xxx.xxxx']] },
    // The Tollkeeper: a bell every bar over a march
    boss12: { bpm: 144, root: 38, scale: HARM, chords: '00340054', gain: .58, echo: [4, .3, .2], tracks: [
      ['toll', 0, .8, 1, 'c', '0-------........'], ['grit', 0, .8, 0, 'c', '0.0.0.040.0.7.4.'], ['reed', .2, 1.1, 2, '', '0---2---4-----3- 2---0---6------- 3---5---7-----5- 4---6---8------- 9---8---7-----6- 7---4---2------- 5---4-3-2---3--- 4-------6-------'],
      ['kick', 0, .7, 0, '', 'x...x...x...x...'], ['snare', .3, .55, 0, '', '..x.x.xx..x.x.x.'], ['hat', .4, .6, 0, '', '..x...x...x...x.'], ['organ', .6, 1, 2, '3', '0---0---0---0---']] },
    // Old Cinder: slowest and heaviest, half-time drums
    boss13: { bpm: 134, root: 36, scale: PHRYG, chords: '00100061', gain: .64, echo: [3, .2, .1], tracks: [
      ['grit', 0, 1, 0, 'c', '0.00..0.1.00..30'], ['growl', 0, .95, 1, '', '0---0-1-0------- 0---3---1------- 1---1-3-4------- 5---4---3---1--- 7---7-8-7------- 7---5---4------- 6---5---4---3--- 1-------3---1---'],
      ['kick', 0, .8, 0, '', 'x.x...x...xx....'], ['clang', .2, .7, 0, '', '........x....... ........x.....x.'], ['snare', .3, .65, 0, '', '........x.......'], ['tom', .4, .6, 0, '', '............x.xx'], ['lead', .6, .55, 2, 'c', '7---------------']] },
    // Father Frost: racing icicles over a pounding bass
    boss14: { bpm: 156, root: 45, scale: HARM, chords: '05360534', gain: .63, echo: [3, .35, .2], tracks: [
      ['bell', 0, .4, 2, 'c', '0.4.7.4.2.4.7.9.'], ['grit', 0, .85, 0, 'c', '0.0.0.000.0.0.00'], ['lead', .2, .75, 1, '', '7-----8-9-----b- 9---7---5------- a---9-8-7---5--- 6---8---a---8--- b-----a-9-----8- 9---c---b------- a---a-b-c---a--- b-------6-------'],
      ['kick', 0, .75, 0, '', 'x...x...x...x.x.'], ['snare', .3, .6, 0, '', '....x..x.x..x...'], ['hat', .4, .7, 0, '', '..x...x...x...x.'], ['blip', .5, .6, 3, 'c', '....4.2.....7.4.']] },
  };
  for (const T of Object.values(THEMES)) for (const t of T.tracks) t[5] = t[5].replace(/ /g, '');

  function note(T, [inst, min, vol, oct, mode, line], i, at) {
    const k = i % line.length, ch = line[k];
    if (ch === '.' || ch === '-' || heat < min) return;
    let n = 1; while (line[k + n] === '-') n++;
    const six = 15 / T.bpm, len = n * six, bar = i >> 4, v = vol * T.gain * Math.min(1, .6 + (heat - min) * 2) * (i % 4 ? .8 : 1) * (.94 + Math.random() * .12);
    const base = ch === 'x' ? 0 : parseInt(ch, 36) + (mode ? +T.chords[bar % T.chords.length] : 0), L = T.scale.length;
    for (const third of mode === '3' ? [0, 2, 4] : [0]) {
      const deg = base + third, f = 440 * 2 ** ((T.root + 12 * (oct + Math.floor(deg / L)) + T.scale[deg % L] - 69) / 12);
      for (const [w, a, b, lv, d, o] of INST[inst]) voice(w, a < 20 ? f * a : a, b < 20 ? f * b : b, d || len + .06, lv * v, at, bus.in, 2, o);
    }
  }
  // each theme plays into its own bus with its own echo, so the old one can be cut whole
  function swap(at) {
    const now = ac.currentTime;
    if (bus) {
      const old = bus, g = old.end.gain;
      g.setValueAtTime(1, Math.max(now, at - .15)); g.linearRampToValueAtTime(0, at);
      for (const v of live) if (v.to === old.in) { v.src.stop(at); v.end = Math.min(v.end, at); }
      setTimeout(() => old.all.forEach(n => n.disconnect()), (at - now) * 1000 + 100);
    }
    const T = THEMES[cur = want], [t, fb, wet] = T.echo, [i, end, d, f, w] = [ac.createGain(), ac.createGain(), ac.createDelay(1.5), ac.createGain(), ac.createGain()];
    d.delayTime.value = t * 15 / T.bpm; f.gain.value = fb; w.gain.value = wet;
    i.connect(end); i.connect(d); d.connect(f); f.connect(d); d.connect(w); w.connect(end); end.connect(musicOut);
    bus = { in: i, end, all: [i, end, d, f, w] }; step = 0;
  }
  function tick() {
    if (!ac || ac.state !== 'running') return;
    try {
      if (nextAt < ac.currentTime) nextAt = ac.currentTime + .05;
      while (nextAt < ac.currentTime + .3) {
        if (want !== cur && (!bus || step % 4 === 0)) swap(nextAt);
        const T = THEMES[cur], six = 15 / T.bpm;
        if (!muted) for (const t of T.tracks) note(T, t, step, nextAt + (step % 2 ? six * (T.swing || 0) : 0));
        step = (step + 1) % (16 * T.chords.length); nextAt += six;
      }
    } catch (e) { /* audio is never fatal */ }
  }
  function run() {
    const go = musicOn && ac && !(typeof document !== 'undefined' && document.hidden);
    if (go && !timer) timer = setInterval(tick, 100);
    if (!go && timer) { clearInterval(timer); timer = 0; }
  }
  function music(on, intensity = 0, theme) {
    musicOn = !!on; heat = clamp(+intensity || 0, 0, 1);
    if (Object.hasOwn(THEMES, theme)) want = theme;
    run();
  }
  function mute(m) {
    muted = !!m;
    if (out) out.gain.value = muted ? 0 : VOL;
    window.GC?.sound(!muted); // the iPhone app: heard on silent, or not in the way of the player's own music
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ac && !document.hidden) unlock(); else run(); }); // iOS stops the sound when the app is left
  return { unlock, play, music, mute };
})();
