'use strict';
// Recorded effects and music from audio/, see audio/CREDITS.md. No sound is made in code.
const Sfx = (() => {
  const OUT = .5, MUSIC = .52, CAP = 32, FADE = .8, PAD = .2; // PAD = seconds of the loop repeated before and after it, so mp3 padding never shows
  let ac = null, out = null, fxOut = null, musicOut = null, muted = false, live = [];
  let musicOn = false, heat = 0, want = 'camp', pick = 'planet', musicVol = .7, fxVol = .7, told, playing = null, loading = '', failed = '';
  const last = {}, bufs = {}, curve = v => (v / .7) ** 2; // slider to gain: .7 = 1, 1 = +6 dB

  // effects: [importance 1 to 4, random pitch, volume, recordings]. Files: audio/fx/<name>_<1 to n>.mp3
  const SOUNDS = {
    // shots: each gun is one recording session, and every clip is equally loud above 500 Hz, because a phone speaker plays little below that
    shot_blaster: [2, .06, .42, 7], shot_shotgun: [2, .06, .54, 3], shot_rail: [2, .05, .5, 2], shot_rocket: [2, .06, .5, 3], shot_flame: [2, 0, .3, 1],
    shot_blade: [2, .1, .4, 2], shot_cannon: [2, .07, .52, 3], shot_swarm: [2, .08, .44, 4], hit: [1, .2, .18, 4], crit: [2, .08, .28, 3],
    kill: [2, .14, .35, 4], elite: [3, .05, .56, 1], boom: [4, .12, 1, 3], bigboom: [4, .06, 1.4, 2], hurt: [4, .08, .7, 3], boss: [4, 0, 1, 1],
    bossdown: [4, .02, 1.2, 1], dash: [2, .1, .25, 2], power: [3, .04, .5, 1], pick: [2, .03, .4, 2], fuse: [3, 0, .5, 1], shard: [1, .12, .14, 4],
    wave: [3, 0, .45, 2], over: [4, 0, .63, 1], gunshot: [4, 0, 1, 1], ui: [2, .05, .25, 2], levelup: [3, 0, .56, 1], zap: [2, .15, .28, 3],
    gold: [2, .06, .28, 3], claim: [3, .03, .5, 2], chest: [3, 0, .5, 1], path: [2, .05, .4, 2], curse: [3, 0, .6, 1], revive: [3, 0, .56, 1],
    star: [3, 0, .4, 2], sizzle: [2, .12, .2, 2], ice: [2, .1, .22, 3], bounce: [1, .12, .2, 3], pod: [2, .12, .25, 3], crystal: [2, .1, .25, 3],
    gust: [2, .12, .22, 2], warn: [3, .04, .4, 1], freeze: [3, .04, .55, 1],
  };
  const GAP = { shard: .045, hit: .06, kill: .04, boom: .08, bigboom: .15, sizzle: .15, gust: .3, warn: .25 };

  // music: seconds of one loop of audio/music/<name>.mp3
  const LOOPS = { camp: 65.45458, rustfall: 68.57143, mosswreck: 66.6676, glasshollow: 77.23132, cinderyard: 62.12893, palecap: 61.99927, vault: 79.0585, hunt: 71.99998, boss1: 64.0, boss2: 77.41569, boss3: 73.65873, western: 63.98789, western_boss: 76.80002, metal: 71.98263, metal_boss: 70.4, funk: 66.78261, funk_boss: 75.0, surf: 62.95186, surf_boss: 79.05882, bluegrass: 74.40721, bluegrass_boss: 73.84637, pub: 69.81819, pub_boss: 66.20689, reggae: 66.20791 };
  const PLACES = { camp: 'camp', rustfall: 'rustfall', mosswreck: 'mosswreck', glasshollow: 'glasshollow', cinderyard: 'cinderyard', palecap: 'palecap', vault: 'vault', hunt: 'hunt',
    boss10: 'boss1', boss11: 'boss2', boss12: 'boss3', boss13: 'boss1', boss14: 'boss2', boss30: 'hunt', boss31: 'hunt', boss32: 'hunt', boss33: 'hunt', boss34: 'hunt' };
  // the styles a player can pick, in menu order. tracks: [normal, boss]
  const STYLES = {
    planet: { name: 'Match the place', text: 'Every place and boss has its own tune.' },
    western: { name: 'Western', text: 'Guitars and trouble at sunrise.', tracks: ['western', 'western_boss'] },
    bluegrass: { name: 'Bluegrass', text: 'Banjo, fiddle and harmonica.', tracks: ['bluegrass', 'bluegrass_boss'] },
    metal: { name: 'Metal', text: 'Loud guitars and fast drums.', tracks: ['metal', 'metal_boss'] },
    funk: { name: 'Funk', text: 'Deep bass, wah guitar and horns.', tracks: ['funk', 'funk_boss'] },
    surf: { name: 'Surf rock', text: 'Twangy guitar and organ.', tracks: ['surf', 'surf_boss'] },
    pub: { name: 'Tavern', text: 'Fiddles, flutes and pipes from an old pub.', tracks: ['pub', 'pub_boss'] },
    reggae: { name: 'Reggae', text: 'A slow, dark groove with organ.', tracks: ['reggae', 'reggae'] },
    battle: { name: 'Battle orchestra', text: 'Brass, strings and big drums.', tracks: ['boss3', 'boss1'] },
  };
  const CREDITS = [
    '"Smoking Gun" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Neo Western" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Southern Gothic" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Myst on the Moor" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Industrial Revolution" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Frost Waltz" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Patron Saint of Heists" by Bryan Teoh (freepd.com), public domain',
    '"Mountain Emperor" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Aggressor" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Exotic Battle" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Five Armies" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Del Rio Bravo" by Kevin MacLeod (freepd.com), public domain',
    '"Sun Up Gunned Down" by Bryan Teoh (freepd.com), public domain',
    '"Burn The World Waltz" by Kevin MacLeod and Alexander Nakarada (incompetech.com), CC BY 4.0',
    '"Metalmania" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Funky Chunk" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Hotrock" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Happy Bee - Surf" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Surf Shimmy" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Still Pickin" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"River Valley Breakdown" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Galway" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Fiddles McGinty" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Mandeville" by Kevin MacLeod (incompetech.com), CC BY 4.0',
    '"Bottle Cling" by Angel_Perez_Grandi (freesound.org), CC BY 4.0',
    '"Chipping Large Ice Block 2" by kev_durr (freesound.org), CC BY 4.0',
    '"Coins *Small* Sound" by BeezleFM (freesound.org), CC BY 4.0',
    '"Destruction, Wooden, A" by InspectorJ (freesound.org), CC BY 4.0',
    '"Hot Knife Quenched in Water" by Clearwavsound (freesound.org), CC BY 3.0',
    '"Ice Break_1" by CGEffex (freesound.org), CC BY 4.0',
    '"Ice Breaking" by Angel_Perez_Grandi (freesound.org), CC BY 4.0',
    '"JacobsLadderSingle2" by Halleck (freesound.org), CC BY 4.0',
    '"Longsword Swing 1 {Good edge alignment}" by Sophia_C (freesound.org), CC BY 4.0',
    '"Stick-Swoosh Whoosh" by Hitrison (freesound.org), CC BY 4.0',
    '"USAT BOMB" by sandyrb (freesound.org), CC BY 4.0',
    '"body-fall-5" by CosmicEmbers (freesound.org), CC BY 3.0',
    '"bottleRocket2" by nicStage (freesound.org), CC BY 4.0',
    '"canon" by man (freesound.org), CC BY 4.0',
    '"short wind noise" by michimuc2 (freesound.org), CC BY 4.0',
    '"sw_Fireworks_BottleRocket_01" by jppi_Stu (freesound.org), CC BY 4.0',
    '"uncompressed cannon" by baefild (freesound.org), CC BY 4.0',
    'Effects by Kenney, rubberduck and freesound.org recordists, public domain',
    'Music and effects were cut and levelled for the game. Licences: creativecommons.org/licenses/by/4.0 and by/3.0',
  ];

  const load = async f => { const d = await (await fetch('audio/' + f + '.mp3')).arrayBuffer(); return new Promise((ok, no) => ac.decodeAudioData(d, ok, no)?.catch(() => {})); };
  async function loadFx() {
    const files = Object.entries(SOUNDS).flatMap(([k, s]) => Array.from({ length: s[3] }, (_, i) => [k, i])).sort((a, b) => /^(ui|gunshot)$/.test(b[0]) - /^(ui|gunshot)$/.test(a[0]));
    const next = async () => { for (let f; (f = files.shift());) try { (bufs[f[0]] ||= [])[f[1]] = await load(`fx/${f[0]}_${f[1] + 1}`); } catch (e) { /* that one stays silent */ } };
    for (let i = 0; i < 6; i++) next(); // six at a time
  }
  function unlock() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        const comp = ac.createDynamicsCompressor(), post = ac.createGain(), top = ac.createWaveShaper();
        comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 10; comp.attack.value = .002; comp.release.value = .16;
        // straight up to .9, then bends to .99: both sliders at 1 still peak under 1
        post.gain.value = .25; top.curve = Float32Array.from({ length: 257 }, (_, i) => { const x = i / 32 - 4, a = Math.abs(x); return a < .9 ? x : Math.sign(x) * (.9 + .09 * Math.tanh((a - .9) / .09)); });
        comp.connect(post); post.connect(top); top.connect(ac.destination);
        out = ac.createGain(); out.gain.value = muted ? 0 : OUT; out.connect(comp);
        musicOut = ac.createGain(); musicOut.gain.value = MUSIC * curve(musicVol) * level(); musicOut.connect(out);
        fxOut = ac.createGain(); fxOut.gain.value = curve(fxVol); fxOut.connect(out);
        loadFx();
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume()?.catch(() => {});
      run();
    } catch (e) { ac = null; }
  }

  // the flamethrower is one long recording that burns as long as shots keep coming
  let fire = null;
  function burn() {
    if (fire) { clearTimeout(fire.t); } else {
      const src = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime; src.buffer = bufs.shot_flame[0]; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + 3;
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(SOUNDS.shot_flame[2], now + .05); src.connect(g); g.connect(fxOut); src.onended = () => { src.disconnect(); g.disconnect(); };
      src.start(now, PAD + Math.random() * 2.5); fire = { src, g };
    }
    fire.t = setTimeout(() => { const { src, g } = fire, now = ac.currentTime; fire = null; g.gain.setTargetAtTime(0, now, .05); src.stop(now + .35); }, 170);
  }
  // seconds of silence before the sound: some browsers keep the padding of an mp3, which made shots late
  const lead = b => { if (b.lead === undefined) { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .01) i++; b.lead = i < d.length ? Math.max(0, i / b.sampleRate - .002) : 0; } return b.lead; };

  function play(name) {
    if (!ac || muted || !fxVol || ac.state !== 'running' || !Object.hasOwn(SOUNDS, name)) return;
    const now = ac.currentTime, all = bufs[name]?.filter(Boolean);
    if (!all?.length || now - (last[name]?.at ?? -1) < (GAP[name] || (name.startsWith('shot') ? .045 : .025))) return;
    try {
      if (name === 'shot_flame') return burn();
      const [pri, wob, vol] = SOUNDS[name]; live = live.filter(v => v.end > now);
      if (live.length >= CAP) {
        let low = live[0];
        for (const v of live) if (v.pri < low.pri) low = v;
        if (low.pri > pri) return;
        live.splice(live.indexOf(low), 1); low.g.gain.setTargetAtTime(0, now, .008); low.src.stop(now + .04);
      }
      let i = Math.random() * all.length | 0; if (i === last[name]?.i) i = (i + 1) % all.length; // never the same recording twice in a row
      last[name] = { at: now, i };
      const src = ac.createBufferSource(), g = ac.createGain(), rate = 1 + (Math.random() - .5) * wob;
      src.buffer = all[i]; src.playbackRate.value = rate; g.gain.value = vol * (wob ? .9 + Math.random() * .2 : 1); src.connect(g); g.connect(fxOut);
      src.onended = () => { src.disconnect(); g.disconnect(); };
      src.start(now, lead(all[i])); live.push({ src, g, pri, end: now + all[i].duration / rate });
    } catch (e) { /* audio is never fatal */ }
  }

  // ---- music: one decoded track at a time, two only while they cross over
  const level = () => want === 'camp' && pick === 'planet' ? 1 : .75 + .25 * heat;
  const goal = () => !musicOn || muted || !musicVol ? '' : pick === 'planet' ? PLACES[want] : STYLES[pick].tracks[+want.startsWith('boss')];
  function stop() {
    if (!playing) return;
    const { src, g } = playing, now = ac.currentTime; playing = null;
    g.gain.setTargetAtTime(0, now, FADE / 4); src.onended = () => { src.disconnect(); g.disconnect(); src.buffer = null; }; src.stop(now + FADE * 1.5);
  }
  async function run() {
    if (!ac) return;
    const name = goal();
    if (!name) return stop();
    if (playing?.name === name || loading || failed === name) return; // a load under way looks again when it is done
    loading = name;
    try {
      const buffer = await load('music/' + name);
      if (goal() === name) {
        stop(); const src = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime;
        src.buffer = buffer; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + LOOPS[name]; src.connect(g); g.connect(musicOut);
        g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + FADE); src.start(now, PAD); playing = { src, g, name };
      }
    } catch (e) { failed = name; setTimeout(() => { failed = ''; run(); }, 5000); } // the old track plays on, one more try in 5 s
    loading = ''; if (goal() !== playing?.name) run();
  }
  const slide = () => { if (ac) for (const [g, x] of [[musicOut, MUSIC * curve(musicVol) * level()], [fxOut, curve(fxVol)]]) g.gain.setTargetAtTime(x, ac.currentTime, .02); };
  function music(on, intensity = 0, theme) {
    musicOn = !!on; heat = /^boss3[0-4]$/.test(theme) ? 1 : clamp(+intensity || 0, 0, 1);
    if (Object.hasOwn(PLACES, theme)) want = theme;
    slide(); run();
  }
  function style(id) { if (Object.hasOwn(STYLES, id)) { pick = id; slide(); run(); } }
  function mute(m) {
    muted = !!m;
    if (out) out.gain.value = muted ? 0 : OUT;
    told = null; tell(); run();
  }
  // the iPhone app: heard on silent, or not in the way of the player's own music
  function tell() { const on = !muted && !(typeof document !== 'undefined' && document.hidden) && (musicVol > 0 || fxVol > 0); if (on !== told) window.GC?.sound(told = on); }
  function volume(music, fx) {
    const v = (x, old) => Number.isFinite(+x) ? clamp(+x, 0, 1) : old;
    musicVol = v(music, musicVol); fxVol = v(fx, fxVol); slide(); tell(); run();
  }
  // Out of sight all sound stops and goes on from there on return. While the sound runs as 'playback', iOS shows a player on
  // the lock screen, so the pause has to come from here: an app that is only put to sleep keeps its player
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend()?.catch(() => {}); tell(); if (ac && !document.hidden) unlock(); });
  return { STYLES, CREDITS, unlock, play, music, mute, style, volume };
})();
