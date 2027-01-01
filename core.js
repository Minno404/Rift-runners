'use strict';
// The run itself: input, player, weapons, waves, co-op glue, rendering. One global: Core.
const Core = (() => {
  const C = { W: 844, H: 390, state: 'menu' };
  const $ = id => document.getElementById(id);
  let cv, ctx, stage, flat = '', dpr = 1, rotated = false, touch = false, last = 0, time = 0, hudT = 0;
  let R = null;   // the run
  let me = null;  // my hunter
  const cam = { x: WORLD.w / 2, y: WORLD.h / 2, k: 1, shake: 0 };
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;

  // ---------- stage and input ----------
  const safe = { l: 0, r: 0 }; // width of the notch and the rounded edge, read from CSS
  function edges() { const pad = getComputedStyle($('scr')); safe.l = parseFloat(pad.paddingLeft) || 0; safe.r = parseFloat(pad.paddingRight) || 0; }
  function resize() {
    const iw = innerWidth, ih = innerHeight;
    touch = matchMedia('(pointer: coarse)').matches;
    rotated = touch && ih > iw;
    if (rotated) { C.W = ih; C.H = iw; } else { C.W = iw; C.H = Math.min(ih, Math.round(iw * .62)); }
    const s = stage.style;
    s.position = 'absolute'; s.transformOrigin = '0 0';
    s.width = C.W + 'px'; s.height = C.H + 'px'; s.left = '0';
    s.top = rotated ? '0' : Math.round((ih - C.H) / 2) + 'px';
    s.transform = rotated ? `translate(${iw}px,0) rotate(90deg)` : 'none';
    stage.classList.toggle('rot', rotated); edges();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(C.W * dpr); cv.height = Math.round(C.H * dpr);
    cv.style.width = '100%'; cv.style.height = '100%';
    cam.k = C.H / VIEW_H; View3.resize(C.W, C.H);
  }
  // screen point -> stage point, also when the stage is rotated
  function toStage(e) {
    if (rotated) return { x: e.clientY, y: innerWidth - e.clientX };
    return { x: e.clientX, y: e.clientY - parseFloat(stage.style.top) };
  }
  // the player's choices under Settings, Controls: reach of the thumb stick in px, how far the aim assist bends (radians)
  const reach = () => [46, 58, 72][Meta.P.ctl.size], pull = () => [0, .1, .19, .3][Meta.P.ctl.aid], rest = k => k === 'l' ? { x: 104 + safe.l, y: C.H - 92 } : { x: C.W - 112 - safe.r, y: C.H - 88 };
  function tilt(s, p) { // the stick follows a thumb that goes too far, unless it is fixed
    let dx = p.x - s.ox, dy = p.y - s.oy; const d = Math.hypot(dx, dy), m = reach();
    if (d > m) { if (!Meta.P.ctl.fix) { s.ox += dx * (1 - m / d); s.oy += dy * (1 - m / d); } dx *= m / d; dy *= m / d; }
    s.x = dx / m; s.y = dy / m;
  }
  const sticks = { l: null, r: null };
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, used: false };
  // The ability button under a touch, or the nearest within 14 px. It asks the page where the buttons are: a copy of
  // their places here went stale in the iPhone app, which learns the width of the notch only after the page has loaded.
  function button(e) {
    let hit = '', near = 14;
    for (const k of ['dash', 'pow']) {
      if (k === 'pow' && !Meta.P.power) continue;
      const b = stage.querySelector('.act.' + k).getBoundingClientRect(), d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) - b.width / 2;
      if (b.width && d < near) { near = d; hit = k; }
    }
    return hit;
  }

  function bindInput() {
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); Sfx.unlock();
      const p = toStage(e);
      if (!R) { if (Hub.on && UI.cur === 'menu') Hub.down(p, e.pointerId, e.timeStamp); return; }
      if (e.pointerType === 'mouse') { mouse.used = true; mouse.x = p.x; mouse.y = p.y; if (e.button === 2) dash(); else mouse.down = true; return; }
      mouse.used = false;
      const b = button(e); if (b) return b === 'dash' ? dash() : usePower();
      const side = p.x < C.W * .5 ? 'l' : 'r';
      if (!sticks[side]) { const at = Meta.P.ctl.fix ? rest(side) : p; tilt(sticks[side] = { id: e.pointerId, ox: at.x, oy: at.y, x: 0, y: 0 }, p); }
    });
    addEventListener('pointermove', e => {
      const p = toStage(e);
      if (!R) { if (Hub.on) Hub.move(p, e.pointerId); return; }
      if (e.pointerType === 'mouse') { mouse.x = p.x; mouse.y = p.y; return; }
      for (const k of ['l', 'r']) {
        const s = sticks[k];
        if (!s || s.id !== e.pointerId) continue;
        tilt(s, p);
      }
    });
    const up = e => {
      if (!R && Hub.on) { if (e.type === 'pointercancel') Hub.release(); else Hub.up(e.pointerId, e.timeStamp); }
      if (e.pointerType === 'mouse') mouse.down = false;
      for (const k of ['l', 'r']) if (sticks[k] && sticks[k].id === e.pointerId) sticks[k] = null;
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('touchmove', e => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }, { passive: false });
    addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement) return;
      keys.add(e.code);
      if (!R || e.repeat) return;
      if (e.code === 'Space') { e.preventDefault(); dash(); }
      if (e.code === 'KeyE' || e.code === 'KeyQ') usePower();
      if (e.code === 'Escape' || e.code === 'KeyP') C.pause(C.state === 'play');
    });
    addEventListener('keyup', e => keys.delete(e.code));
    const drop = () => { Hub.release(); sticks.l = sticks.r = null; keys.clear(); mouse.down = false; };
    addEventListener('blur', drop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); if (C.state === 'play' && !live()) C.pause(true); } });
  }
  function readInput() {
    let mx = 0, my = 0, ax = 0, ay = 0, fire = false;
    if (sticks.l) { mx = sticks.l.x; my = sticks.l.y; const m = Math.hypot(mx, my); if (m < .14) mx = my = 0; else { const a = onGround(Math.atan2(my, mx)), v = Math.min(1, (m - .05) / .6); mx = Math.cos(a) * v; my = Math.sin(a) * v; } } // full speed from two thirds of the way
    mx += (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    my += (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    if (sticks.r) { const m = Math.hypot(sticks.r.x, sticks.r.y), a = onGround(Math.atan2(sticks.r.y, sticks.r.x)); ax = Math.cos(a) * m; ay = Math.sin(a) * m; fire = m > .28; }
    else if (mouse.used) { const p = toWorld(mouse.x, mouse.y); ax = p.x - me.x; ay = p.y - me.y; fire = mouse.down; }
    return { mx, my, ax, ay, fire, stick: !!sticks.r };
  }
  const keyMove = () => ({ x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), y: (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) });
  const toWorld = (x, y) => View3.ok ? View3.unproject(x, y) : ({ x: (x - C.W / 2) / cam.k + cam.x, y: (y - C.H / 2) / cam.k + cam.y });

  // world point -> stage point; h is the height above the ground
  const toScreen = (x, y, h = 0) => View3.ok ? View3.project(x, y, h) : { x: (x - cam.x) * cam.k + C.W / 2, y: (y - h - cam.y) * cam.k + C.H / 2 };

  // A direction on the screen -> the direction on the ground that looks the same. The camera is tilted, so the same
  // angle on the ground is drawn up to 19 degrees off: shots and steps left the line of the thumb
  function onGround(a) {
    if (!View3.ok) return a;
    const p = View3.project(me.x, me.y, 22), q = View3.unproject(p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40), g = Math.atan2(q.y - me.y, q.x - me.x);
    return isFinite(g) ? g : a;
  }

  // ---------- run setup ----------
  const isHost = () => !R.coop || Net.host, live = () => R.coop || R.vs; // live = other phones are playing, so nothing stops the clock
  const mod = k => R.mods.has(k);
  const cycle = BOSS_EVERY + 1;
  const isBossStage = s => R.md && R.mode !== 'versus' ? !!R.md.boss?.(s) : R.ms ? R.ms.type === 'boss' && s > R.ms.goal : s % cycle === 0 || (R.first && s === FIRST.boss);
  const waveNo = s => s - Math.floor(s / cycle) - (R?.first && s >= FIRST.boss ? 1 : 0);        // boss fights are not counted as waves
  const districtOf = s => R.ms ? 0 : R.md?.district ? R.md.district(Math.max(1, s)) : Math.floor(Math.max(0, s - 1) / cycle);
  const timed = () => R.ms && (R.ms.type === 'survive' || R.ms.type === 'cores');

  const FIELD = { ...WORLD }, MD = Modes({ get R() { return R; }, get me() { return me; }, get S() { return S; }, foeWorld: () => foeWorld(), spawnFoe: (...q) => spawnFoe(...q), spawnSpot: () => spawnSpot(), openSpot: d => openSpot(d), stageClear: () => stageClear(), endRun: w => endRun(w), next: () => enterStage(R.s + 1),
    ring: (...q) => ring(...q), burst: (...q) => burst(...q), num: (...q) => num(...q), shake: n => shake(n), shotAt: (...q) => shotAt(...q), nearest: (...q) => nearest(...q), damage: (...q) => damage(...q) });
  C.start = function (o) {
    const wk = Meta.week();
    o.coop = !!o.coop && o.mode === 'endless'; // crews play endless together, or versus against each other
    if (!Object.hasOwn(MODES, o.mode) && !['mission', 'weekly'].includes(o.mode) || (o.mode === 'versus' && !Net.on)) return;
    if (o.coop && !Net.host && !Net.w()) return;
    const ms = o.mode === 'mission' ? Meta.MISSIONS.find(m => m.id === o.mid) : null;
    if (o.mode === 'mission' && !ms) return;
    const seed = o.seed ?? (o.mode === 'weekly' ? wk.seed : ms ? hash(ms.id, 'map') : (Math.random() * 2 ** 32) >>> 0);
    R = {
      mode: o.mode, mid: o.mid, ms, md: null, vs: o.mode === 'versus', coop: !!o.coop, props: [], pops: [], mines: [], builds: [], echoed: 0, seed, id: o.runId ?? ((Math.random() * 1e9) | 0), wk: o.mode === 'weekly' ? wk : null,
      mods: new Set(o.mode === 'weekly' ? wk.mods : []), s: 0, st: 'f', foes: [], shots: [], ebul: [], shards: [], cores: [], turrets: [], fx: [], nums: [],
      rocks: [], perks: {}, xp: 0, bank: 0, score: 0, kills: 0, t: 0, stageT: 0, left: 0, spawnT: 0, bulletId: 1, ring: [], deaths: [], seen: new Set(), seenOrder: [],
      picks: 0, district: -1, bounty: 0, eliteD: -1, eliteCard: 0, met: new Set(), meetT: 2, crew: {}, rng: Math.random, killTick: 0, slowmo: 0, got: 0, over: false, runFrom: Meta.level().level,
      gift: { ...Meta.gifts(), ...(o.mode === 'weekly' ? { luck: 0, hp: 0, dmg: 0, rate: 0, speed: 0 } : {}) }, // the weekly board stays fair: only coins and XP count there
      biomes: shuffled(Object.keys(PLANETS), rngOf(hash(seed, 'planets'))), bossOrder: shuffled([10, 11, 12, 13, 14], rngOf(hash(seed, 'bosses'))),
      gold: [], haz: [], path: 'road', nextPath: '', curses: [], stop: 0, vol: 0, tally: { boss: 0, elite: 0, fuse: 0, paths: 0, gold: 0 }, reroll: Meta.star('reroll'), revive: Meta.star('revive'),
      first: o.mode === 'endless' && !o.coop && !Meta.P.runs, coach: 0, walked: 0, aimed: 0, plain: o.mode === 'weekly' || o.mode === 'versus', pet: '', find: null, met2: {}, // plain = everyone plays with the same gear
    };
    if (R.first) R.bossOrder.sort((a, b) => (a === FIRST.type) - (b === FIRST.type)); // the small boss does not come straight back
    const caps = Meta.caps(); R.caps = new Set(caps.map(c => c[2])); for (const c of caps) for (const k in c[3] || {}) R.perks[k] = own(k) + c[3][k];
    SK = {}; for (const k in GAINS) SK[k] = Meta.skill(k);
    const h = HEROES[Meta.P.hero] || HEROES.vex;
    const mine = R.plain ? '' : Meta.P.gun; if (!R.plain) R.pet = Meta.P.pet;
    me = { hero: Meta.P.hero, coat: Meta.P.coat, legend: mine, weapon: mine ? FINDS[mine].gun : h.weapon, mk: 1, el: '', tier: 0, x: WORLD.w / 2, y: WORLD.h / 2, r: 16, vx: 0, vy: 0, aim: 0, face: 1,
      hp: 1, max: 1, inv: 0, dashT: 0, dashCd: 0, powCd: 0, fireCd: 0, moving: false, fire: false, down: false, flash: 0, shield: 0, shieldT: 0, slipT: 0, burst: 0, ramT: 0, dnT: 0, lastHit: 9 };
    me.shield = pk('shield') ? 1 : 0; if (R.pet) me.pet = { k: FINDS[R.pet].pet, x: me.x - 40, y: me.y + 20, a: 0 };
    stats(); me.hp = me.max;
    if (mod('ricochet')) R.perks.bounce = own('bounce') + 3;
    Hub.leave(); C.state = 'play'; UI.show('');
    cam.x = me.x; cam.y = me.y;
    Sfx.music(true, .3);
    R.md = MD[o.mode] || null; R.md?.setup?.(); if (R.md?.camp) Object.assign(WORLD, { w: CAMP.w, h: CAMP.h, pad: CAMP.pad });
    if (ms) { R.picks = ms.type === 'waves' ? 1 : 2; }
    const early = Meta.star('pick'); if (!R.coop) R.picks += early; else for (let i = 0; i < early; i++) { const k = pickOf(['dmg', 'rate', 'hp', 'speed', 'crit']); R.perks[k] = own(k) + 1; stats(); me.hp = me.max; } // a crew does not wait for one hunter's head start
    if (R.vs && Net.host) Net.world({ r: R.id, s: 1, st: 'f', sd: seed, m: 'versus' });
    if (R.coop && !Net.host) { const w = Net.w(); enterStage(w ? w.s : 1); }
    else if (R.picks) { ground(1); offer(); }
    else enterStage(1);
  };

  // derived numbers from hero, permanent stats and this run's perks
  let S = {}, SK = {}; // SK = the hero's skill tree, fixed for the run
  const own = k => R.perks[k] || 0, pk = k => own(k) + (me?.legend && FINDS[me.legend].perks[k] || 0) + (R.pet && FINDS[R.pet].perks[k] || 0), cap = k => R.caps.has(k), cursed = k => R.curses.includes(k);
  function stats() {
    const h = HEROES[me.hero] || HEROES.vex, w = WEAPONS[me.weapon], b = Meta.bonus;
    const n = w.n + pk('multi') * (me.weapon === 'shotgun' ? 2 : 1) + (cap('twin') ? 1 : 0);
    S = {
      n, dmg: w.dmg * (1 + b('dmg')) * (1 + R.gift.dmg) * (1 + SK.dmg) * (1 + .2 * pk('dmg')) * (1 + .35 * (me.mk - 1)) * Math.pow(.88, pk('multi')) * (1 + .14 * pk('big')) * (1 + .08 * pk('far')) * (mod('glass') ? 2 : 1) * (cursed('blunt') ? .88 : 1),
      rate: w.rate * (1 + b('rate')) * (1 + R.gift.rate) * (1 + SK.rate) * (1 + .16 * pk('rate')),
      speed: h.speed * (1 + b('speed')) * (1 + R.gift.speed) * (1 + SK.speed) * (1 + .09 * pk('speed')) * (mod('adrift') ? 1.2 : 1),
      max: Math.round((h.hp * (1 + b('hp')) * (1 + R.gift.hp) * (1 + SK.hp) + 25 * pk('hp')) * (mod('glass') ? .5 : 1) * (cursed('frail') ? .8 : 1)),
      el: (1 + .35 * pk('elem')) * (1 + SK.elem) * (1 + .45 * Math.max(0, me.tier - 1)),
      dashCd: 2.2 * Math.pow(.78, pk('dash')) / (1 + SK.dash) * (cursed('heavy') ? 1.4 : 1), crit: .05 + .1 * pk('crit') + SK.crit, armor: (1 - SK.armor) * Math.pow(.9, pk('armor')), powCd: 1 / (1 + SK.power + .18 * pk('charge')), size: 1 + .3 * pk('big'), far: 1 + .25 * pk('far'),
      pierce: w.pierce + pk('pierce'), bounce: pk('bounce') + (w.bounce || 0) + (R.biome === 'glasshollow' ? 1 : 0), home: pk('homing') + (w.home || 0), wide: cap('wide') ? 1.4 : 1,
      power: Meta.P.power ? 1 + .08 * Math.min(25, Meta.powerLevel(Meta.P.power) - 1) : 1,
    };
    if (me.max !== S.max) { me.hp = Math.min(S.max, me.hp); me.max = S.max; }
  }
  const gunName = (w = me.weapon, el = me.el) => me.legend && w === me.weapon ? FINDS[me.legend].name : el ? FUSIONS[w][el] : WEAPONS[w].name;

  function ground(s) {
    const d = districtOf(s);
    if (d === R.district) return false;
    R.district = d;
    R.planet = Math.floor(d / DISTRICTS_PER_PLANET);
    R.biome = R.md?.biome ? R.md.biome(Math.max(1, s)) : R.ms ? R.ms.biome : R.biomes[R.planet % R.biomes.length];
    const syl = ['Ka', 'Ve', 'Tor', 'Mi', 'Ash', 'Dre', 'Un', 'Sol', 'Bri', 'Quo'], end = ['ra', 'dun', 'th', 'lo', 'nix', 'gar', 'vane', 'mere'];
    const pr = rngOf(hash(R.seed, 'name', R.planet));
    R.planetName = BIOMES[R.biome].name + ' ' + pickOf(syl, pr) + pickOf(end, pr);
    if (R.md?.place) R.planetName = R.md.place(Math.max(1, s));
    if (R.md?.camp) return camp();
    const map = Maps.build(R.biome, hash(R.seed, 'map', d)); R.rocks = map.rocks; R.spots = map.spots;
    R.haz = Haz.build(R.biome, hash(R.seed, 'haz', d), R.rocks); me.grip = me.drag = 1;
    flat = ''; View3.district(R.biome, hash(R.seed, 'floor', d), map);
    me.x = WORLD.w / 2 + (R.coop ? (Math.random() - .5) * 120 : 0); me.y = WORLD.h / 2 + 40;
    cam.x = me.x; cam.y = me.y;
    R.shards = []; R.turrets = []; if (!(d % DISTRICTS_PER_PLANET)) { R.tip = PLANETS[R.biome]?.tip; R.tipT = R.t + 3; }
    stats(); return true;
  }

  // Base Defence is fought in the player's own base. Its landmarks are solid, decorations are not
  function camp() {
    R.rocks = Object.values(SPOTS).map(s => ({ x: s.x, y: s.y, r: Math.round(s.r * .62) })); R.haz = []; R.spots = []; me.grip = me.drag = 1; R.shards = [];
    R.decos = Meta.P.camp.filter(d => Math.hypot(d.x - R.stash.x, d.y - R.stash.y) > 60 + DECOS[d.k].r); flat = ''; View3.warm(true);
    me.x = cam.x = 500; me.y = cam.y = 440; stats(); return true;
  }

  function enterStage(s) {
    R.s = s; R.st = 'f'; R.stageT = 0; R.foes = []; R.ebul = []; R.ring = []; R.shots = []; R.bossE = null; R.gold = []; R.path = R.nextPath || 'road'; R.gang = false; R.nextPath = ''; R.mines = [];
    const fresh = ground(s), boss = isBossStage(s);
    if (me.down) { me.down = false; me.hp = Math.round(me.max * .5); me.inv = 2; UI.toast('Back on your feet'); }
    R.diff = R.md?.diff ? R.md.diff(s) : s + (R.ms ? R.ms.base : 0) - (R.first && s > FIRST.boss ? 1 : 0);
    R.left = boss ? 1 : timed() ? Infinity : Math.round(Foe.count(R.diff) * (mod('swarm') ? 1.6 : 1) * (R.ms ? .85 : 1));
    if (R.first && !boss && s < FIRST.boss) R.left = FIRST.left[s - 1];
    if (R.path === 'treasure') { R.left = Math.ceil(R.left * .5); for (let i = 0; i < 10; i++) R.gold.push(openSpot(200)); }
    if (R.path === 'elite') R.left = Math.ceil(R.left * .6);
    if (R.path === 'stampede') R.left = Math.round(R.left * 1.8);
    R.spawnT = fresh ? 1.4 : .7;
    if (R.ms && R.ms.type === 'cores' && !R.cores.length) for (let i = 0; i < 3; i++) dropCore();
    if (R.md) { R.props = []; R.md.enter?.(s); }
    const w = waveNo(s), law = !boss && !R.first && !R.md && !timed() && w === WANTED.stage && Meta.wanted(), out = law && (R.coop || !law.got), say = out ? ['Wanted: ' + law.name, law.got ? Crew.say.after : `Bring them down for ${law.coins} coins`] : !boss && R.md?.title?.(s);
    R.outlaw = out && isHost() ? law : null;
    if (say) { UI.banner(...say); Sfx.play(out ? 'gunshot' : 'wave'); }
    else if (boss) { const b = BOSSES[bossType(s)]; UI.banner(b.name, R.mode === 'rush' ? `Boss ${s} of 5` : R.first && s === FIRST.boss ? 'Your first bounty' : 'District boss'); Sfx.play('boss'); }
    else if (timed()) UI.banner(R.ms.name, R.ms.type === 'survive' ? `Stay alive for ${R.ms.goal} seconds` : `Collect ${R.ms.goal} rift cores`);
    else { UI.banner(fresh ? R.planetName : 'Wave ' + w, fresh ? (R.ms ? R.ms.name : `District ${R.district % DISTRICTS_PER_PLANET + 1}, wave ${w}`) : R.ms ? '' : R.path !== 'road' ? PATHS[R.path].name : bossIn(s)); Sfx.play('wave'); }
    Sfx.music(true, boss ? 1 : clamp(.35 + s * .03, 0, .8), boss ? 'boss' + bossType(s) : R.md?.music || R.biome);
    C.state = C.state === 'paused' ? 'paused' : 'play';
  }
  const bossIn = s => { const k = R.first && s < FIRST.boss ? FIRST.boss - s : cycle - s % cycle; return k === 1 ? 'Boss next' : `Boss in ${k} waves`; };
  // the last district of a planet ends with that planet's own boss, the first one with any other
  function bossType(s) {
    if (R.md?.bossType) return R.md.bossType(s); if (R.ms) return R.ms.boss; if (R.wk) return R.wk.boss;
    if (R.first && s === FIRST.boss) return FIRST.type;
    const own = PLANETS[R.biome].boss, others = R.bossOrder.filter(b => b !== own);
    return (districtOf(s) + 1) % DISTRICTS_PER_PLANET === 0 || !others.length ? own : others[R.planet % others.length];
  }
  function openSpot(away) {
    for (let i = 0; i < 40; i++) {
      const x = 160 + Math.random() * (WORLD.w - 320), y = 160 + Math.random() * (WORLD.h - 320);
      if (Math.hypot(x - me.x, y - me.y) > away && !R.rocks.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 40)) return { x, y };
    }
    return { x: WORLD.w / 2, y: 180 };
  }
  const dropCore = () => { R.cores.push(openSpot(330)); };

  // ---------- host simulation ----------
  const foeWorld = () => ({ t: R.t, stage: R.diff, foes: R.foes, rocks: R.rocks, mods: R.mods, crew: 1 + Object.keys(R.crew).length, rng: Math.random,
    targets: [{ x: me.x, y: me.y, r: me.r, alive: !me.down }, ...Object.values(R.crew).map(p => ({ x: p.x, y: p.y, r: 16, alive: !p.down })), ...(R.stash ? [{ x: R.stash.x, y: R.stash.y, r: R.stash.r, alive: true }] : [])] });
  function shootE(x, y, a, sp, kind, dmg, by) {
    const b = { id: R.bulletId++, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, k: kind | 0, dmg, by, r: kind === 2 ? 10 : kind === 1 ? 7 : 8, life: 6 };
    R.ebul.push(b);
    if (R.coop) R.ring.push([b.id, Math.round(x), Math.round(y), Math.round(b.vx), Math.round(b.vy), b.k, Math.round(dmg), R.t]);
  }
  function spawnSpot() {
    if (R.md?.spot) return R.md.spot();
    const t = pickOf(foeWorld().targets.filter(q => q.alive)) || me;
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU, d = 300 + Math.random() * 260, x = t.x + Math.cos(a) * d * 1.25, y = t.y + Math.sin(a) * d;
      if (x > 110 && y > 110 && x < WORLD.w - 110 && y < WORLD.h - 110 && !R.rocks.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 34)) return { x, y };
    }
    return { x: me.x < WORLD.w / 2 ? WORLD.w - 160 : 160, y: WORLD.h / 2 };
  }
  function spawnFoe(w, t, x, y, el) {
    const e = Foe.make(w, t, x, y, el);
    if (R.first && R.s <= FIRST.boss) e.hp = e.max = Math.round(e.max * (isBoss(t) ? FIRST.bossHp : FIRST.hp));
    if (cursed('fast')) e.speed *= 1.15; if (cursed('tough')) e.hp = e.max = Math.round(e.max * 1.2);
    return e;
  }
  const summon = (t, x, y) => { if (R.foes.length < 34) spawnFoe(foeWorld(), t, x, y); };
  const mendRing = e => ring(e.x, e.y, 370, e.t === 19 ? '#ffa126' : '#6fdc8c', .5);
  // says what a new kind does the first time it turns up in a run
  function meet() {
    if (R.first && (R.coach < 2 || lesson())) return; // one message at a time
    if (R.tip && R.t > R.tipT) { UI.toast(R.tip); R.tip = ''; R.meetT = R.t + 3; return; }
    for (const e of R.foes) {
      const k = e.el ? 'el' + e.el : e.t; if (e.sp > 0 || R.met.has(k) || R.t < R.meetT || !(e.el || ENEMIES[e.t]?.tip)) continue;
      R.met.add(k); R.meetT = R.t + 3; const q = e.el ? ELITES[e.el] : ENEMIES[e.t]; UI.toast(`${e.el ? 'Elite: ' : 'New enemy: '}${q.name}. ${q.text || q.tip}`); return;
    }
  }
  // the first run teaches by doing: each line stays until the player has done it once
  const COACH = ['Drag your left thumb to move', 'Right thumb aims and shoots', 'Tap Dash to slip past danger', 'Tap your new power'];
  const coaching = () => R.coach < 2 && R.t < 14;
  function coach(dt) {
    R.walked += Math.hypot(me.vx, me.vy) * dt; if (me.fire) R.aimed += dt;
    if (R.coach === 0 && R.walked > 150 || R.coach === 1 && R.aimed > .6 || R.coach === 2 && me.dashT > 0 || R.coach === 3 && me.powCd > 0) { R.coach++; Sfx.play('pick'); }
  }
  const lesson = () => !R.first || R.st !== 'f' || R.over || R.coach > 3 || (R.coach === 2 && R.kills < 3) || (R.coach === 3 && !R.firstPay) ? '' : COACH[R.coach];
  function host(dt) {
    const w = foeWorld();
    if (R.st === 'f') {
      if (!(R.first && R.s === 1 && coaching())) R.spawnT -= dt; // the first enemies wait until both thumbs have been tried
      if (R.outlaw && R.stageT > 2) { const o = R.outlaw, at = spawnSpot(), e = spawnFoe(w, o.t, at.x, at.y, o.el); R.outlaw = null; e.wanted = true; e.r *= WANTED.size; e.hp = e.max = Math.round(e.max * WANTED.hp); }
      const cap = 28 + 6 * (w.crew - 1);
      if (R.md?.spawn) R.md.spawn(dt);
      else if (R.left > 0 && R.spawnT <= 0 && R.foes.length < cap) {
        if (isBossStage(R.s)) { R.bossE = spawnFoe(w, bossType(R.s), WORLD.w / 2, me.y > WORLD.h / 2 ? 240 : WORLD.h - 240); R.left = 0; }
        else {
          const lvl = R.diff + (timed() ? R.stageT / 22 : 0), pack = Math.min(R.left, 2 + Math.floor(Math.random() * (2 + Math.min(4, lvl / 4)))), at = spawnSpot(), type = Foe.mix(w, lvl, Math.random);
          for (let i = 0; i < pack; i++) spawnFoe(w, i ? Foe.mix(w, lvl, Math.random) : type, clamp(at.x + (Math.random() - .5) * 110, 90, WORLD.w - 90), clamp(at.y + (Math.random() - .5) * 110, 90, WORLD.h - 90), i ? 0 : Foe.elite(w, lvl, type));
          if (R.path === 'elite' && !R.gang) { R.gang = true; shuffled([1, 2, 3, 4]).slice(0, 3).forEach((el, i) => { const at = spawnSpot(); spawnFoe(w, [2, 1, 0][i], at.x, at.y, el); }); }
          R.left -= pack; R.spawnT = timed() ? Math.max(1.1, 2.6 - R.stageT / 60) : Math.max(.4, 1.5 - R.diff * .045);
          if (R.foes.length < 4) R.spawnT *= .4;
        }
      }
    }
    Foe.update(w, dt, shootE, summon);
    for (const e of R.foes) if (e.warn && e.tele === e.teleM && Math.hypot(e.x - me.x, e.y - me.y) < 650) Sfx.play('warn'); // a hammer is cocked: something is about to charge
    for (const e of [...R.foes]) { if (e.mend || e.drum) { e.mend = e.drum = false; mendRing(e); } if (e.boom) { R.foes.splice(R.foes.indexOf(e), 1); boom(e.x, e.y, 90); shake(5); Sfx.play('boom'); if (R.coop) R.deaths.push([e.id, e.t, Math.round(e.x), Math.round(e.y), '', 0, R.t]); } } // a Fusebug that went off
    if (R.coop) for (const h of Net.takeHits()) { const e = R.foes.find(q => q.id === h.eid); if (e) damage(e, h.dmg, h.flags, h.by); }
    for (const e of [...R.foes]) {
      if (e.burn > 0) { e.burn -= dt; if (!(e.guard > 0)) e.hp -= e.burnDps * dt; if (e.hp <= 0) kill(e, e.burnBy || Net.id || 'me'); }
    }
    if (R.st === 'f') {
      R.md?.step?.(dt); if (R.over || R.st !== 'f') return;
      const done = R.md?.done ? R.md.done() : timed() ? (R.ms.type === 'survive' ? R.stageT >= R.ms.goal : R.got >= R.ms.goal) : R.left <= 0 && !R.foes.length && !R.outlaw && R.stageT > 1;
      if (done) stageClear();
      if (me.down && Object.values(R.crew).every(p => p.down)) endRun(false);
    } else if (R.st === 'p' && R.coop && R.ready) {
      R.waitT += dt;
      if (Object.values(R.crew).every(p => p.ready >= R.s) || R.waitT > 20) { UI.waitCrew(''); enterStage(R.s + 1); }
    }
  }
  function publish() {
    if (!live()) return;
    Net.me({ v: R.vs ? R.md.net() : null, x: me.x, y: me.y, aim: me.aim, fire: me.fire, hp: Math.ceil(100 * me.hp / me.max), down: me.down, hero: me.hero, coat: me.coat, weapon: me.weapon, el: me.el, n: S.n, level: Meta.level().level, ready: R.readyS || 0 });
    if (!Net.host || R.vs) return;
    R.ring = R.ring.filter(b => R.t - b[7] < .9); R.deaths = R.deaths.filter(d => R.t - d[6] < 1.2);
    Net.world({ r: R.id, s: R.s, st: R.over ? 'o' : R.st, sd: R.seed,
      e: R.foes.map(e => [e.id, e.t, Math.round(e.x), Math.round(e.y), Math.max(1, Math.ceil(100 * e.hp / e.max)), (e.tele > 0 ? 1 : 0) | (e.slow > 0 ? 2 : 0) | (e.burn > 0 ? 4 : 0) | (e.sp > 0 ? 8 : 0) | (e.guard > 0 ? 16 : 0) | (e.el || 0) << 5 | (e.wanted ? 256 : 0)]),
      b: R.ring.map(b => b.slice(0, 7)), x: R.deaths.map(d => d.slice(0, 6)) });
  }

  // ---------- guest: follow the host ----------
  function guest(dt) {
    const w = Net.w();
    if (!w || w.r !== R.id) return;
    if (w.st === 'o') return endRun(false);
    if (w.s > R.s) { UI.pick([], () => {}); UI.waitCrew(''); R.picks = 0; enterStage(w.s); }
    const list = new Map(R.foes.map(e => [e.id, e]));
    R.foes = w.e.map(([id, t, x, y, hp, fl]) => {
      const d = ENEMIES[t] || BOSSES[t]; let e = list.get(id);
      if (!e) e = { id, t, x, y, r: d.r, max: 100, dmg: d.dmg * dmgAt(R.s), xp: d.xp * (1 + .05 * (R.s - 1)), face: 1, flash: 0 };
      if (!e.el && fl >> 5) { e.el = fl >> 5 & 7; e.r *= 1.28; e.dmg *= 1.15; e.xp *= 4; if (fl & 256) { e.wanted = true; e.r *= WANTED.size; } }
      if ((t === 6 || t === 19) && e.tele && !(fl & 1)) mendRing(e);
      if (t === 7 && fl & 8 && !e.sp) { e.x = x; e.y = y; } // it dug to a new place
      e.guard = fl & 16 ? 1 : 0; e.tx = x; e.ty = y; e.hp = hp; e.tele = fl & 1 ? .4 : 0; e.slow = fl & 2 ? 1 : 0; e.burn = fl & 4 ? 1 : 0; e.sp = fl & 8 ? .4 : 0;
      const k = Math.min(1, dt * 14); e.x += (x - e.x) * k; e.y += (y - e.y) * k; e.face = me.x < e.x ? -1 : 1;
      if (isBoss(t)) R.bossE = e;
      return e;
    });
    for (const b of w.b) if (once('b' + b[0])) R.ebul.push({ id: b[0], x: b[1], y: b[2], vx: b[3], vy: b[4], k: b[5], dmg: b[6], r: b[5] === 2 ? 10 : 8, life: 6 });
    for (const x of w.x) if (once('x' + x[0])) { const el = x[5] & 7, d = ENEMIES[x[1]] || BOSSES[x[1]]; died({ id: x[0], t: x[1], x: x[2], y: x[3], r: d.r, el, wanted: x[5] > 7, xp: d.xp * (1 + .05 * (R.s - 1)) * (el ? 4 : 1) }, x[4] === Net.id); }
    if (w.st === 'p' && R.st === 'f' && w.s === R.s) stageClear();
  }
  function once(k) { if (R.seen.has(k)) return false; R.seen.add(k); R.seenOrder.push(k); if (R.seenOrder.length > 600) R.seen.delete(R.seenOrder.shift()); return true; }

  // ---------- damage and death ----------
  // flags: 1 frost, 2 fire, 4 void
  function hit(e, dmg, flags, x, y, a) { // a = direction of the shot
    if (e.sp > 0 || e.hp <= 0) return;
    if (cap('close') && Math.hypot(e.x - me.x, e.y - me.y) < 210 + e.r) dmg *= 1.45;
    if (cap('first') && e.hp > e.max * .75) dmg *= 1.6;
    if (pk('finish') && e.hp < e.max * .5) dmg *= 1 + .6 * pk('finish');
    if (pk('hunter') && (e.el || isBoss(e.t))) dmg *= 1 + .4 * pk('hunter');
    if (pk('still') && !me.moving) dmg *= 1 + .35 * pk('still');
    if (cap('last') && me.hp < me.max * .4) dmg *= 1.6;
    const crit = Math.random() < S.crit; if (crit) dmg *= 2;
    const feel = a === undefined ? 0 : FEEL[me.weapon][3]; e.flash = isBoss(e.t) ? .04 : .08; if (feel) { e.ka = a; e.kick = Math.min(2, feel * (crit ? 1.5 : 1)); if (feel > 1.5) R.stop = Math.max(R.stop, .028); } Sfx.play(crit ? 'crit' : 'hit');
    if (a !== undefined) { const m = crit ? .24 : .16; if (R.fx.length < 200) R.fx.push({ k: 'hit', x: x ?? e.x, y: y ?? e.y, a, big: crit, s: .7 + feel * .3, c: me.el ? ELEMENTS[me.el].color : '#ffe9b0', t: m, m }); if (isHost() && !isBoss(e.t)) { const v = Math.min(WEAPONS[me.weapon].push ? 260 : 80, dmg * 3); e.vx += Math.cos(a) * v; e.vy += Math.sin(a) * v; } }
    num(x ?? e.x, (y ?? e.y) - 12, Math.round(e.guard > 0 ? dmg * .1 : dmg), crit && !(e.guard > 0));
    if (isHost()) damage(e, dmg, flags, R.coop ? Net.id : 'me', S.el); else Net.hit(e.id, dmg, flags);
  }
  function damage(e, dmg, flags, by, pow = 1) {
    if (e.hp <= 0) return;
    if (e.guard > 0) dmg *= .1;
    e.hp -= dmg;
    if (flags & 1) e.slow = Math.max(e.slow, 1.5 * pow);
    if (flags & 2) { e.burn = 2.5; e.burnDps = Math.max(e.burnDps || 0, dmg * .32 * pow); e.burnBy = by; }
    if (flags & 4) gather(e, dmg * VOID.crush * pow, VOID.pull * pow, by);
    if (e.hp <= 0) kill(e, by);
  }
  // void: enemies near the one that was hit are dragged to it and hurt. Never toward a hunter: a pull that would do that only goes sideways
  function gather(e, dmg, pull, by) {
    const all = [me, ...Object.values(R.crew)].filter(p => !p.down);
    for (const o of [...R.foes]) {
      if (o === e || o.sp > 0) continue;
      let x = e.x - o.x, y = e.y - o.y; const d = Math.hypot(x, y); if (d >= VOID.r) continue;
      if (d > 30 && !isBoss(o.t)) {
        x /= d; y /= d;
        for (const p of all) { const px = p.x - o.x, py = p.y - o.y, q = Math.hypot(px, py) || 1, to = (x * px + y * py) / q; if (to > 0) { x -= to * px / q; y -= to * py / q; } }
        o.x += x * Math.min(pull, d - 30); o.y += y * Math.min(pull, d - 30);
      }
      damage(o, dmg, 0, by);
    }
  }
  function kill(e, by) {
    const i = R.foes.indexOf(e); if (i < 0) return;
    R.foes.splice(i, 1); e.hp = 0;
    Foe.onDeath(foeWorld(), e, shootE, summon);
    if (R.coop) R.deaths.push([e.id, e.t, Math.round(e.x), Math.round(e.y), by, (e.el || 0) | (e.wanted ? 8 : 0), R.t]);
    died(e, by === 'me' || by === Net.id);
  }
  // a rare find: a pillar of light where it fell, then the big reveal. It is saved already, so nothing can lose it
  function found(id, e) {
    if (!id) return; R.got2 = id; if (live()) return UI.toast(`Rare find: ${FINDS[id].name}`);
    R.find = { id, x: e.x, y: e.y, t: 1.3 }; R.slowmo = Math.max(R.slowmo, .8); ring(e.x, e.y, 240, '#ffd23f', .7); burst(e.x, e.y, 30, 380, '#ffd23f'); Sfx.play('elite'); Meta.buzz('win');
  }
  function reveal() {
    const { id, x, y } = R.find, f = FINDS[id]; R.find = null; C.state = 'pick';
    UI.find(id, () => { if (!R) return; C.state = 'play'; if (R.plain) return; if (f.gun) { me.weapon = f.gun; me.legend = id; } else { R.pet = id; me.pet = { k: f.pet, x, y, a: 0 }; if (pk('shield')) me.shield = 1; } me.inv = Math.max(me.inv, 1.2); stats(); });
  }
  // a pet trots after its hunter and waits when it is close
  C.heel = (p, m, dt) => { if (!p) return; const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy); if (d > 600) { p.x = m.x - 40; p.y = m.y; } if (d > 52) { const v = Math.min(d * 4.2 - 160, 620) * dt; p.x += dx / d * Math.max(0, v); p.y += dy / d * Math.max(0, v); } if (d > 60) p.a = Math.atan2(dy, dx); };
  function died(e, mine) {
    const boss = isBoss(e.t);
    const xp = e.xp * (mod('redtide') ? 2 : 1) * (mod('giants') ? 1.6 : 1) * (1 + Meta.bonus('luck') * .5) * (1 + R.gift.xp) * (1 + Meta.star('xp')) * (1 + .12 * pk('magnet'));
    R.met2[e.t] = (R.met2[e.t] || 0) + 1; if ((boss || e.el) && !R.vs && !R.first) found(Meta.find(e.wanted ? 'wanted' : boss ? 'boss' : 'elite'), e);
    R.md?.scrap?.(e); R.kills++; R.score += Math.round(e.xp * 10);
    const n = boss ? 16 : clamp(Math.round(e.xp / 4), 1, 4);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * (boss ? 260 : 110); R.shards.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: xp / n, t: 0, big: xp / n > 6 }); }
    burst(e.x, e.y, boss ? 40 : 6, boss ? 420 : 210, '#3a1f3d'); burst(e.x, e.y, boss ? 26 : 4, 260, '#ff6a4d');
    { const m = boss ? 1.6 : .4; R.fx.push({ k: 'die', x: e.x, y: e.y, r: e.r, c: e.el ? ELITES[e.el].color : '#ff6a4d', boss, a: e.ka, t: m, m }); } if (!View3.ok) ring(e.x, e.y, boss ? 260 : e.r * 2.2, '#fff1d6', .3);
    if (e.t >= 30) R.tally.beast = 1; if (boss) { R.tally.boss++; R.stop = .22; } else if (e.el) { R.tally.elite++; R.stop = .1; } else if (e.r > 27) R.stop = Math.max(R.stop, .05);
    shake(boss ? 18 : e.r > 26 ? 5 : 3); Sfx.play(boss ? 'bossdown' : 'kill'); if (boss) Meta.buzz('boss');
    if (e.el) { // the first elite of each district also earns one more upgrade when the wave ends
      R.bounty += ELITE_COINS; heal(me.max * .08); ring(e.x, e.y, 150, ELITES[e.el].color, .45); shake(9); Sfx.play('elite');
      const card = R.eliteD !== R.district; if (card) { R.eliteD = R.district; R.eliteCard++; if (!e.wanted) UI.toast('Elite down. You get one more upgrade after this wave'); }
      if (e.wanted) { // everyone in the crew gets paid, once a day each
        const w = Meta.catchWanted(); burst(e.x, e.y, 30, 380, '#ffd23f'); Sfx.play('gunshot'); Meta.buzz('win'); if (w) { R.caught = w; gain(w.xp); }
        UI.toast(w ? `${w.name} caught. ${w.coins} coins${card ? ' and one more upgrade' : ''}` : 'Outlaw down');
      }
    }
    if (mine) {
      R.killTick++; R.md?.scored?.(e); if (pk('frenzy')) { me.fz = Math.min(8, (me.fz || 0) + 1); me.fzT = 3; }
      if (pk('greed') && R.killTick % 5 === 0) R.bounty += pk('greed');
      if (pk('leech') && R.killTick % 6 === 0) heal(3 * pk('leech'));
      if (pk('boom') && !e.chained) blast(e.x, e.y, (80 + 12 * pk('boom')) * S.wide, S.dmg * .9 * pk('boom'), 0, true);
    }
    if (boss) {
      R.slowmo = .7; R.ebul = [];
      const p = Meta.beatBoss(e.t); R.cards = null; stats();
      if (R.first && R.s === FIRST.boss) { R.bounty += FIRST.coins; R.firstPay = true; R.coach = 3; Sfx.play('claim'); UI.toast(`First bounty paid: ${FIRST.coins} coins and a new power`); }
      else if (p) UI.toast(p.first ? `${POWERS[p.id].name} is yours` : `${POWERS[p.id].name} is now level ${Meta.powerLevel(p.id)}`);
      Sfx.play('power');
    }
  }
  const boom = (x, y, r) => { if (View3.ok) R.fx.push({ k: 'boom', x, y, r, c: '#ffb13d', t: .5, m: .5 }); else ring(x, y, r, '#ffb13d', .28); };
  function blast(x, y, r, dmg, flags, chain) {
    boom(x, y, r); burst(x, y, 6, 240, '#ffb13d'); shake(5); Sfx.play(r > 110 ? 'bigboom' : 'boom');
    for (const e of [...R.foes]) if (Math.hypot(e.x - x, e.y - y) < r + e.r) { if (chain) e.chained = true; hit(e, dmg, flags); if (e.hp > 0) e.chained = false; }
  }
  function heal(n) { if (!me.down && me.hp < me.max) { me.hp = Math.min(me.max, me.hp + n); num(me.x, me.y - 40, '+' + Math.round(n), false, '#2f9e62'); } }
  function hurtMe(d, by, at) { // by = kind of enemy, at = where it came from
    if (me.inv > 0 || me.down || R.st !== 'f' || R.over) return false;
    Meta.buzz('hit'); me.by = by; me.hitA = at ? Math.atan2(at.y - at.vy * .1 - me.y || 0, at.x - at.vx * .1 - me.x || 0) : null; me.hitT = .7;
    if (me.shield > 0) { me.shield = 0; me.shieldT = 10 / pk('shield'); me.inv = .5; ring(me.x, me.y, 60, '#a8ecff', .3); Sfx.play('zap'); return true; }
    if (R.first && R.s <= FIRST.boss) d *= FIRST.hurt;
    d *= S.armor * (1 - .017 * Math.max(0, 10 - Meta.level().level)); /* new players take up to 15% less */ me.hp -= d; me.inv = .55; me.flash = .12; shake(11); R.stop = Math.max(R.stop, .05); Sfx.play('hurt'); num(me.x, me.y - 40, Math.round(d), false, '#d02f22'); me.lastHit = 0;
    if (pk('shock')) blast(me.x, me.y, 150, (S.dmg * 2 + 20) * pk('shock'), 0);
    if (me.hp <= 0 && R.revive > 0) {
      R.revive--; me.hp = Math.round(me.max * .5); me.inv = 2.5; R.ebul = R.ebul.filter(b => Math.hypot(b.x - me.x, b.y - me.y) > 420); R.stop = .25;
      ring(me.x, me.y, 420, '#ffd23f', .6); for (const e of [...R.foes]) if (!isBoss(e.t) && Math.hypot(e.x - me.x, e.y - me.y) < 420) hit(e, 60 * (1 + R.s * .12), 0); UI.toast('Second wind'); Sfx.play('revive');
    } else if (me.hp <= 0) {
      me.hp = 0; me.down = true; burst(me.x, me.y, 30, 300, '#e8482f'); Sfx.play('over');
      if (R.coop) UI.toast(Crew.say.down);
      else { R.slowmo = 1; endRun(false); }
    }
    return true;
  }

  // ---------- my hunter ----------
  function dash() {
    if (C.state !== 'play' || me.down || R.over) return;
    if (me.dashCd > 0 || me.ramT > 0) { me.dashQ = .35; return; } // pressed a little early: it goes off as soon as it can
    me.dashQ = 0; const i = readInput(); let a = Math.hypot(i.mx, i.my) > .1 ? Math.atan2(i.my, i.mx) : me.aim;
    me.dashA = a; me.dashT = .17; me.dashCd = S.dashCd; if (cap('slip')) me.slipT = 2.2; me.inv = Math.max(me.inv, .3); me.dashHit = new Set(); Sfx.play('dash'); if (pk('mine')) R.mines.push({ x: me.x, y: me.y, t: .8 });
    burst(me.x, me.y + 20, 8, 120, '#fff1d6');
  }
  function usePower() {
    const id = Meta.P.power; if (!id || C.state !== 'play' || me.down || R.over) return;
    if (me.powCd > 0) { me.powQ = .35; return; } me.powQ = 0;
    me.powCd = POWERS[id].cd * S.powCd; Sfx.play('power'); const d = 55 * (1 + Meta.bonus('dmg')) * (1 + R.gift.dmg) * (1 + R.s * .09) * S.power;
    if (id === 'ram') { me.dashA = me.aim; me.ramT = .5; me.inv = Math.max(me.inv, .75); me.ramD = d * 1.6; me.dashHit = new Set(); }
    if (id === 'static') for (const e of [...R.foes].filter(e => !(e.sp > 0)).sort((a, b) => dist2(a, me) - dist2(b, me)).slice(0, 8)) { zap(me, e); hit(e, d * 1.3, 0); }
    if (id === 'toll') for (const k of [-1, 1]) R.turrets.push({ x: me.x + k * 55, y: me.y, t: 8, cd: 0, aim: me.aim, d: d * .24 });
    if (id === 'nova') for (let i = 0; i < 24; i++) shotAt(me.x, me.y, i / 24 * TAU, { d: d * .7, speed: 520, life: .9, pierce: 2, el: 'fire', r: 7 });
    if (id === 'snap') { R.fx.push({ k: 'snap', x: me.x, y: me.y, r: 430, t: .7, m: .7 }); ring(me.x, me.y, 430, '#a8ecff', .5); Sfx.play('freeze'); for (const e of [...R.foes]) if (Math.hypot(e.x - me.x, e.y - me.y) < 430 + e.r) { hit(e, d * 1.4, 1); if (isHost()) e.slow = Math.max(e.slow, 5); } R.ebul = R.ebul.filter(b => Math.hypot(b.x - me.x, b.y - me.y) > 430); }
    shake(8);
  }
  // how each gun feels: camera kick in px, shake, push on the hunter, weight of a hit (flinch and impact; over 1.5 also stops time for a moment)
  const FEEL = { blaster: [2, 0, 0, .9], shotgun: [10, 4, 130, 1.1], rail: [13, 3, 80, 2], rocket: [7, 3, 60, 1.4], flame: [0, .7, 0, .35], blade: [4, 0, -40, 1.3], cannon: [12, 5, 150, 1.8], swarm: [3, 1, 0, .7] };
  function recoil() {
    const [kick, jolt, push] = FEEL[me.weapon], x = Math.cos(me.aim), y = Math.sin(me.aim);
    if (!calm) { cam.x -= x * kick; cam.y -= y * kick; } if (jolt) shake(jolt); if (!(me.dashT > 0 || me.ramT > 0)) { me.vx -= x * push; me.vy -= y * push; }
  }
  function shotAt(x, y, a, o) {
    R.shots.push({ x, y, vx: Math.cos(a) * o.speed, vy: Math.sin(a) * o.speed, d: o.d || 0, r: o.r || 5, life: o.life, pierce: o.pierce || 0, bounce: o.bounce || 0, blast: o.blast || 0, home: o.home || 0, el: o.el || '', w: o.w || 'blaster', back: o.back || 0, ret: 0, m: o.life, own: o.own !== false, hit: new Set() });
  }
  function volley(p, n, own) {
    p.shotNow = true;
    const w = WEAPONS[p.weapon], m = View3.ok ? { x: p.x + Math.cos(p.aim) * 34, y: p.y + Math.sin(p.aim) * 34 } : Art.muzzle(p.x, p.y, p.aim), fan = w.n > 1 ? w.spread : n > 1 ? .09 * (n - 1) : 0, triple = own && cap('sixth') && ++R.vol % 6 === 0;
    for (let i = 0; i < n; i++) {
      const a = p.aim + (n > 1 ? (i / (n - 1) - .5) * fan : 0) + (Math.random() - .5) * w.spread * (n > 1 ? .3 : 1);
      const o = { d: own ? S.dmg * (triple ? 3 : 1) : 0, speed: w.speed * (own ? S.far : 1) * (p.weapon === 'shotgun' ? .85 + Math.random() * .3 : 1), life: w.life * (p.weapon === 'flame' ? .8 + Math.random() * .4 : 1), r: w.r * (triple ? 1.5 : 1) * (own ? S.size : 1), w: p.weapon, back: w.back, el: p.el, own,
        pierce: own ? S.pierce : w.pierce, bounce: own ? S.bounce : w.bounce || 0, blast: w.blast, home: own ? S.home : w.home || 0 };
      if (own && i && p.weapon === 'swarm') R.pops.push({ t: .055 * i, a: a - p.aim, o }); else shotAt(m.x, m.y, a, o); // hornets leave one after the other
    }
    burst(m.x, m.y, 2, 130, p.el ? ELEMENTS[p.el].color : '#ffe9b0');
  }
  // For thumbs only: bends the aim onto the enemy that the thumb points at, and ahead of it when it moves, so the shot and the
  // enemy meet. The bend is whole up to 60% of the reach of pull() and fades out after it, so the aim never jumps
  function assist(a) {
    const w = WEAPONS[me.weapon], v = w.speed * S.far, far = Math.min(680, v * w.life + 30), wide = pull(); if (!wide) return a; let best = null, bq = wide;
    for (const e of R.foes) {
      const d = Math.hypot(e.x - me.x, e.y - me.y); if (e.sp > 0 || d > far + e.r || d < 1) continue;
      const k = e.slow > 0 ? .55 : 1; let x = e.x, y = e.y; for (let i = 0; i < 3; i++) { const t = Math.min(.7, Math.max(0, Math.hypot(x - me.x, y - me.y) - 34) / v); x = e.x + (e.vx || 0) * k * t; y = e.y + (e.vy || 0) * k * t; }
      const to = Math.atan2(y - me.y, x - me.x), now = wrap(Math.atan2(e.y - me.y, e.x - me.x) - a), lead = wrap(to - a);
      const q = now * lead < 0 ? 0 : Math.max(0, Math.min(Math.abs(now), Math.abs(lead)) - Math.asin(Math.min(1, e.r / d)) * .5), score = q + d * .00008 - (e.id === me.lock ? .03 : 0); // the last target keeps a small lead, so two close enemies do not swap
      if (q < wide && score < bq && !walled(x, y)) { bq = score; best = { id: e.id, turn: lead, q }; }
    }
    me.lock = best?.id; return best ? a + best.turn * clamp((1 - best.q / wide) / .4, 0, 1) : a;
  }
  // a rock between the hunter and a place
  const walled = (x, y) => R.rocks.some(k => { const dx = x - me.x, dy = y - me.y, l = dx * dx + dy * dy || 1, t = clamp(((k.x - me.x) * dx + (k.y - me.y) * dy) / l, 0, 1); return Math.hypot(me.x + dx * t - k.x, me.y + dy * t - k.y) < k.r - 4; });
  const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const nearest = (p, max, skip) => { let b = null, d = max * max; for (const e of R.foes) { if (e.sp > 0 || (skip && skip.has(e.id))) continue; const q = dist2(e, p); if (q < d) { d = q; b = e; } } return b; };

  function player(dt) {
    const i = readInput();
    for (const k of ['inv', 'dashCd', 'powCd', 'flash', 'hitT', 'slipT', 'fzT']) if (me[k] > 0) me[k] -= dt;
    if (pk('shield') && me.shield <= 0) { me.shieldT -= dt; if (me.shieldT <= 0) me.shield = 1; }
    me.fire = false; me.moving = false; if (!(me.fzT > 0)) me.fz = 0;
    if (me.down) return;
    if (me.dashQ > 0) { me.dashQ -= dt; if (!(me.dashCd > 0) && !(me.ramT > 0)) dash(); } if (me.powQ > 0) { me.powQ -= dt; if (!(me.powCd > 0)) usePower(); }
    if (pk('regen')) me.hp = Math.min(me.max, me.hp + pk('regen') * dt);
    if (Math.hypot(i.ax, i.ay) > .2) { me.aim = Math.atan2(i.ay, i.ax); if (i.stick) me.aim = assist(me.aim); }
    else if (Math.hypot(i.mx, i.my) > .2 && !mouse.used) me.aim = Math.atan2(i.my, i.mx);
    me.face = Math.cos(me.aim) < 0 ? -1 : 1;
    if (me.dashT > 0 || me.ramT > 0) {
      const ram = me.ramT > 0, v = ram ? 820 : 900; me.dashT -= dt; me.ramT -= dt;
      me.vx = Math.cos(me.dashA) * v; me.vy = Math.sin(me.dashA) * v;
      if (ram || pk('dashdmg')) for (const e of [...R.foes]) if (!me.dashHit.has(e.id) && Math.hypot(e.x - me.x, e.y - me.y) < e.r + (ram ? 48 : 34)) { me.dashHit.add(e.id); hit(e, ram ? me.ramD : S.dmg * 2.5 * pk('dashdmg') + 14, 0); shake(5); }
      if (Math.random() < .7) R.fx.push({ k: 'ghost', x: me.x, y: me.y, t: .22, m: .22 });
    } else {
      if (me.shoveT > 0) me.shoveT -= dt; const k = Math.min(1, dt * (mod('adrift') ? 2.6 : me.shoveT > 0 ? 12 : 26) * (me.grip ?? 1)), v = S.speed * (me.drag ?? 1);
      me.vx += (i.mx * v - me.vx) * k; me.vy += (i.my * v - me.vy) * k;
    }
    me.moving = Math.hypot(me.vx, me.vy) > 30;
    me.x += me.vx * dt; me.y += me.vy * dt; collide(me);
    me.fireCd -= dt;
    if (i.fire && R.st === 'f') { me.fire = true; if (me.fireCd <= 0) { me.fireCd = Math.max(0, me.fireCd) + 1 / (S.rate * (me.slipT > 0 ? 1.45 : 1) * (1 + .05 * pk('frenzy') * (me.fz || 0))); volley(me, S.n, true); Meta.buzz('shot'); if (Math.random() < .2 * pk('echo')) R.echoed = .07; Sfx.play('shot_' + me.weapon); recoil(); } }
    R.pops = R.pops.filter(q => (q.t -= dt) > 0 || (shotAt(me.x + Math.cos(me.aim) * 34, me.y + Math.sin(me.aim) * 34, me.aim + q.a, q.o), me.shotNow = true, false));
    if (R.echoed > 0 && (R.echoed -= dt) <= 0) { volley(me, S.n, true); Sfx.play('shot_' + me.weapon); }
    R.mines = R.mines.filter(m => (m.t -= dt) > 0 || (blast(m.x, m.y, 115, (S.dmg * 2.5 + 18) * pk('mine'), 0), false));
    if (pk('saw') && R.st === 'f') { me.sawA = (me.sawA || 0) + dt * 3.4; me.sawT = (me.sawT || 0) - dt; const at = sawPos(); if (me.sawT <= 0) { me.sawT = .22; for (const e of [...R.foes]) if (!(e.sp > 0) && at.some(p => Math.hypot(p.x - e.x, p.y - e.y) < e.r + 18)) hit(e, 7 + S.dmg * .45 * WEAPONS[me.weapon].n ** .5, 0); } }
    if (pk('chill') && (me.coldT = (me.coldT || 0) - dt) <= 0) { me.coldT = .5; for (const e of R.foes) if (!(e.sp > 0) && Math.hypot(e.x - me.x, e.y - me.y) < 170 + 40 * pk('chill')) { if (isHost()) e.slow = Math.max(e.slow, .7); else Net.hit(e.id, 0, 1); } }
    if (pk('drone')) {
      me.droneA = (me.droneA || 0) + dt * 1.6; me.droneCd = (me.droneCd || 0) - dt;
      if (me.droneCd <= 0) for (let q = 0; q < pk('drone'); q++) { const p = dronePos(q), e = nearest(p, 420); if (e) { shotAt(p.x, p.y, Math.atan2(e.y - p.y, e.x - p.x), { d: 7 + S.dmg * .35 * WEAPONS[me.weapon].n ** .5, speed: 760, life: .7, r: 4, el: me.el }); me.droneCd = .55; } }
    }
    for (const e of R.foes) if (!(e.sp > 0) && Math.hypot(e.x - me.x, e.y - me.y) < e.r * .85 + me.r * .85) { if (hurtMe(e.dmg, e.t, e)) { if (pk('thorns')) hit(e, (22 + S.dmg * 2) * pk('thorns'), 0); const a = Math.atan2(me.y - e.y, me.x - e.x); me.vx = Math.cos(a) * 420; me.vy = Math.sin(a) * 420; me.shoveT = .2; } }
    if (R.cores.length && R.st === 'f') for (const c of [...R.cores]) if (Math.hypot(c.x - me.x, c.y - me.y) < 44) { R.cores.splice(R.cores.indexOf(c), 1); R.got++; Sfx.play('fuse'); ring(c.x, c.y, 90, '#f6b52e', .35); if (R.got + R.cores.length < R.ms.goal) dropCore(); }
  }
  function grabGold() {
    R.gold = R.gold.filter(g => { if (Math.hypot(g.x - me.x, g.y - me.y) > 46 || me.down) return true; R.bounty += GOLD_COINS; R.tally.gold++; Sfx.play('gold'); burst(g.x, g.y, 8, 200, '#ffd23f'); num(g.x, g.y - 30, `+${GOLD_COINS} coins`, true); return false; });
  }
  const dronePos = q => { const a = me.droneA + q * TAU / pk('drone'); return { x: me.x + Math.cos(a) * 58, y: me.y - 14 + Math.sin(a) * 38 }; };
  const sawPos = () => Array.from({ length: pk('saw') }, (_, q) => { const a = me.sawA + q * TAU / pk('saw'); return { x: me.x + Math.cos(a) * 82, y: me.y + Math.sin(a) * 82 }; });
  function collide(o) {
    for (const k of R.rocks) { const dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy) || 1, m = k.r + o.r; if (d < m) { o.x = k.x + dx / d * m; o.y = k.y + dy / d * m; } }
    o.x = clamp(o.x, WORLD.pad, WORLD.w - WORLD.pad); o.y = clamp(o.y, WORLD.pad, WORLD.h - WORLD.pad);
  }

  function shots(dt) {
    const out = [];
    for (const s of R.shots) {
      s.life -= dt; if (R.haz.length && Haz.shotHit(R.haz, s, hazApi)) continue;
      if (s.back && !s.ret && s.life < s.m * .5) turnBack(s);
      if (s.ret && s.own) { const v = Math.hypot(s.vx, s.vy), d = Math.hypot(me.x - s.x, me.y - s.y) || 1; if (d < 34) continue; s.vx = (me.x - s.x) / d * v; s.vy = (me.y - s.y) / d * v; }
      else if (s.home) { const e = nearest(s, 300, s.hit); if (e) { const v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), d = wrap(Math.atan2(e.y - s.y, e.x - s.x) - a), n = a + clamp(d, -1, 1) * dt * 5 * s.home; s.vx = Math.cos(n) * v; s.vy = Math.sin(n) * v; } }
      const steps = Math.ceil(Math.hypot(s.vx, s.vy) * dt / 14); let dead = s.life <= 0;
      for (let i = 0; i < steps && !dead; i++) {
        s.x += s.vx * dt / steps; s.y += s.vy * dt / steps;
        let nx = 0, ny = 0;
        if (s.x < 30) nx = 1; else if (s.x > WORLD.w - 30) nx = -1; else if (s.y < 30) ny = 1; else if (s.y > WORLD.h - 30) ny = -1;
        else if (!s.ret) for (const k of R.rocks) { const dx = s.x - k.x, dy = s.y - k.y, d = Math.hypot(dx, dy); if (d < k.r) { nx = dx / (d || 1); ny = dy / (d || 1); break; } }
        if (nx || ny) {
          const dot = s.vx * nx + s.vy * ny;
          if (s.bounce > 0) { s.bounce--; s.vx -= 2 * dot * nx; s.vy -= 2 * dot * ny; s.x += nx * 8; s.y += ny * 8; s.life = Math.max(s.life, .35); s.hit.clear(); if (s.own && s.w === 'cannon') Sfx.play('bounce'); }
          else if (s.back && !s.ret) turnBack(s);
          else { dead = true; burst(s.x, s.y, 2, 90, '#fff1d6'); }
          continue;
        }
        for (const e of R.foes) {
          if (e.sp > 0 || s.hit.has(e.id) || Math.hypot(e.x - s.x, e.y - s.y) > e.r * 1.15 + s.r + 2) continue; // bodies are drawn 1.15 times as wide as e.r
          s.hit.add(e.id);
          if (s.own) strike(s, e);
          if (s.pierce-- <= 0) { dead = true; break; }
        }
      }
      if (dead && s.blast && s.own) blast(s.x, s.y, s.blast * S.wide, s.d * .7, elFlag(s.el));
      else if (dead && s.blast) boom(s.x, s.y, s.blast);
      if (!dead) out.push(s);
    }
    R.shots = out.length > 260 ? out.slice(-260) : out;
    for (const t of R.turrets) { t.t -= dt; t.cd -= dt; const e = nearest(t, 520); if (e) { t.aim = Math.atan2(e.y - t.y, e.x - t.x); if (t.cd <= 0) { t.cd = .16; shotAt(t.x, t.y - 12, t.aim, { d: t.d, speed: 820, life: .8, r: 4 }); Sfx.play('shot_blaster'); } } }
    R.turrets = R.turrets.filter(t => t.t > 0);
  }
  function turnBack(s) { s.ret = 1; s.life = s.own ? 1.6 : s.m * .5; s.vx *= -1; s.vy *= -1; s.hit.clear(); }
  const elFlag = el => el === 'frost' ? 1 : el === 'fire' ? 2 : el === 'void' ? 4 : 0;
  function strike(s, e) {
    hit(e, s.d, elFlag(s.el) | (cap('burn') ? 2 : 0), s.x, s.y, Math.atan2(s.vy, s.vx));
    if (s.el === 'storm') {
      const near = R.foes.filter(o => o !== e && !(o.sp > 0) && dist2(o, e) < 190 * 190).sort((a, b) => dist2(a, e) - dist2(b, e)).slice(0, 2);
      for (const o of near) { zap(e, o); hit(o, s.d * .4 * S.el, 0); }
      if (near.length) Sfx.play('zap');
    }
  }
  function enemyBullets(dt) {
    const out = [];
    for (const b of R.ebul) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < 20 || b.y < 20 || b.x > WORLD.w - 20 || b.y > WORLD.h - 20 || R.rocks.some(k => (k.x - b.x) ** 2 + (k.y - b.y) ** 2 < k.r * k.r)) continue;
      if (Math.hypot(b.x - me.x, b.y - me.y) < b.r + me.r * .8 && !me.down && hurtMe(b.dmg, b.by, b)) continue;
      out.push(b);
    }
    R.ebul = out;
  }
  function pickups(dt) {
    const out = [];
    for (const s of R.shards) {
      s.t += dt; const dx = me.x - s.x, dy = me.y - s.y, d = Math.hypot(dx, dy) || 1, pull = R.st !== 'f' || d < 130 * (1 + pk('magnet'));
      if (pull && s.t > .25 && !me.down) { const v = 260 + s.t * 420; s.x += dx / d * v * dt; s.y += dy / d * v * dt; }
      else { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - 4 * dt; s.vy *= 1 - 4 * dt; }
      if (d < 26 && s.t > .2) { gain(s.v); Sfx.play('shard'); } else out.push(s);
    }
    R.shards = out;
    if (out.length > 160) gain(out.shift().v);
  }
  function gain(v) { R.xp += v; R.bank += v; if (R.bank >= 40) bank(); }
  // XP is saved as it is earned, so closing the app never loses a run's progress
  function bank() {
    const n = Math.floor(R.bank); if (!n) return; R.bank -= n;
    const r = Meta.addXp(n);
    if (r.to > r.from) { UI.toast('Level ' + r.to); Sfx.play('levelup'); ring(me.x, me.y, 130, '#f6b52e', .5); stats(); }
  }

  // ---------- between waves ----------
  function stageClear() {
    R.st = 'p'; R.ebul = []; R.ready = false; R.waitT = 0; R.readyS = R.readyS || 0;
    for (const e of [...R.foes]) if (timed()) { burst(e.x, e.y, 8, 200, '#3a1f3d'); }
    if (isHost()) R.foes = [];
    if (!me.down) heal(me.max * (R.md?.heal || .06));
    const last = R.md?.last ? R.md.last(R.s) : R.ms && (timed() || (R.ms.type === 'waves' ? R.s >= R.ms.goal : isBossStage(R.s)));
    R.clearT = isBossStage(R.s) ? 2.2 : 1.1; R.after = last ? 'win' : 'pick'; if (R.path === 'elite') R.eliteCard++; R.picks = 1 + R.eliteCard + (R.path === 'stampede' ? 1 : 0) - (R.path === 'rest' ? 1 : 0); if (R.md?.picks) R.picks = R.md.picks;
    if (!last && !isBossStage(R.s) && !R.md?.music) UI.banner('Wave survived', '');
    if (!R.md?.calm) Sfx.music(true, .25);
    if (!last && isBossStage(R.s + 1)) View3.ready('boss:' + bossType(R.s + 1));
  }
  function between(dt) {
    if (R.clearT > 0) {
      R.clearT -= dt;
      if (R.clearT <= 0) { for (const s of R.shards) gain(s.v); R.shards = []; bank(); if (R.after === 'win') endRun(true); else if (R.picks > 0) offer(); else onward(); }
    }
  }
  function cards() {
    const luck = Meta.bonus('luck'), out = [], used = new Set();
    const weapon = () => { const id = pickOf(Object.keys(WEAPONS)), same = id === me.weapon, w = WEAPONS[id];
      return { kind: 'weapon', id, title: me.el ? FUSIONS[id][me.el] : w.name, text: same ? `Mark ${me.mk + 1}: +35% damage` : WEAPON_TEXT[id], tag: same ? 'Upgrade' : me.el ? 'Fuses with your ' + ELEMENTS[me.el].name.toLowerCase() : 'Swap weapon' }; };
    const element = () => { const id = pickOf(Object.keys(ELEMENTS)), same = id === me.el;
      return { kind: 'element', id, title: FUSIONS[me.weapon][id], text: same ? `Tier ${me.tier + 1}: +45% element strength` : ELEMENTS[id].text, tag: same ? 'Upgrade' : `${WEAPONS[me.weapon].name} + ${ELEMENTS[id].name}`, rare: !same }; };
    const perk = () => { const all = Object.keys(PERKS).filter(k => pk(k) < (PERK_MAX[k] || 99) && !(k === 'charge' && !Meta.P.power));
      const rare = R.eliteNow || Math.random() < (.22 + .3 * luck) * (1 + R.gift.luck) * (1 + .3 * pk('charm')), pool = all.filter(k => !!PERKS[k].rare === rare), id = pickOf((pool.length ? pool : all).flatMap(k => ['greed', 'charm', 'magnet'].includes(k) ? [k] : pk(k) || ['dmg', 'rate', 'hp'].includes(k) ? [k, k, k, k] : [k, k])) /* what a build already has turns up more often, so runs still come together */, p = PERKS[id];
      return { kind: 'perk', id, title: p.name, text: p.text, tag: pk(id) ? `Owned x${pk(id)}` : '', rare: !!p.rare, glyph: p.glyph }; };
    const order = R.eliteNow ? [perk, perk, perk] : !me.el && R.s <= 1 ? [element, element, weapon] : [0, 1, 2].map(() => { const q = Math.random(); return q < .14 ? weapon : q < (me.el ? .26 : .5) ? element : perk; });
    for (let i = Meta.star('card'); i > 0; i--) order.push(perk);
    if (!order.includes(perk) && me.el) order[0] = perk;
    for (const f of order) { let c, n = 0; do c = (n > 12 ? perk : f)(); while (used.has(c.kind + c.id) && n++ < 40); used.add(c.kind + c.id); out.push(c); }
    return out;
  }
  function offer() {
    if (R.over) return;
    C.state = 'pick'; R.st = 'p';
    const gang = R.eliteCard > 0 && R.picks <= R.eliteCard, rare = gang || R.shrine || (R.first && R.s === FIRST.boss) || (R.s && isBossStage(R.s) && Meta.star('rare') > 0); if (gang) R.eliteCard--;
    deal(rare, gang ? 'Elite bounty. Choose a rare' : R.shrine ? 'The shrine offers a rare' : isBossStage(R.s) && R.s ? 'Boss down. Choose a reward' : R.s ? 'Choose 1' : 'Gear up');
  }
  function deal(rare, title) {
    R.eliteNow = rare; const list = cards(); R.eliteNow = 0;
    UI.pick(list, i => take(list[i]), { title, sub: gunName(), reroll: R.reroll, onreroll: () => { if (R && R.reroll > 0) { R.reroll--; Sfx.play('path'); deal(rare, title); } } });
  }
  // ---------- the way on: a normal wave, or something with a risk or a price ----------
  function onward() {
    R.shrine = false;
    if (!R.coop && !R.ms && !R.md && R.s > 0 && [2, 4].includes(R.s % cycle) && !(R.first && R.s < FIRST.boss) && R.forkAt !== R.s) { R.forkAt = R.s; return fork(); } // ponytail: solo only, a crew needs the host's choice in Net.world
    C.state = 'play'; if (R.md?.rest?.()) return;
    R.readyS = R.s; R.ready = true;
    if (!R.coop) enterStage(R.s + 1); else UI.waitCrew(Crew.say.wait);
  }
  function fork() {
    const free = Object.keys(CURSES).filter(k => !cursed(k)), curse = pickOf(free);
    const pool = shuffled(['treasure', 'stampede', ...(R.s >= 4 ? ['elite'] : []), ...(free.length > 1 ? ['cursed'] : []), ...(me.hp < me.max * .75 ? ['rest'] : [])]).slice(0, 2);
    const list = ['road', ...pool].map(id => ({ kind: 'path', id, title: PATHS[id].name, text: PATHS[id].text, tag: id === 'cursed' ? CURSES[curse].text : PATHS[id].tag }));
    C.state = 'pick'; UI.pick(list, i => follow(list[i].id, curse), { title: 'Choose your path', sub: bossIn(R.s) });
  }
  function follow(id, curse) {
    if (!R || R.over) return;
    if (id !== 'road' && id !== 'rest' && id !== 'treasure') R.tally.paths++;
    if (id === 'rest') heal(me.max * .6);
    if (id === 'cursed') { R.curses.push(curse); stats(); Sfx.play('curse'); UI.toast(`${CURSES[curse].name}: ${CURSES[curse].text}`); R.shrine = true; R.picks = 1; return offer(); }
    Sfx.play('path'); R.nextPath = id; onward();
  }
  function take(c) {
    if (!R || R.over || !c) return;
    const plain = !me.el;
    if (c.kind === 'weapon') { if (c.id === me.weapon) me.mk++; else { me.weapon = c.id; me.legend = ''; } }
    else if (c.kind === 'element') { if (c.id === me.el) me.tier++; else { me.el = c.id; me.tier = Math.max(1, me.tier); } }
    else { R.perks[c.id] = own(c.id) + 1; }
    const before = me.max; stats(); if (c.id === 'hp') me.hp = Math.min(me.max, me.hp + 25 + Math.max(0, me.max - before - 25)); if (c.id === 'shield') me.shield = 1;
    Sfx.play(c.kind === 'element' || (c.kind === 'weapon' && !plain) ? 'fuse' : 'pick');
    if (c.kind !== 'perk' && me.el) UI.toast(gunName());
    if (c.kind === 'element') R.tally.fuse++;
    C.state = 'play';
    if (--R.picks > 0) return offer();
    onward();
  }
  function endRun(won) {
    if (R.over) return;
    R.over = true; R.won = won; R.endT = won ? .6 : 1.5;
    UI.pick([], () => {}); UI.waitCrew('');
  }
  function finish() {
    for (const s of R.shards) gain(s.v); R.shards = []; bank(); publish();
    const r = R;
    const more = r.md?.end?.(!!r.won) || {}, wave = ['heist', 'rush', 'hunt'].includes(r.mode) ? (r.mode === 'rush' ? r.tally.boss : r.s - 1) : r.ms ? r.s : Math.max(0, waveNo(r.s) - (isBossStage(r.s) ? 0 : 1)); // waves survived
    const out = Meta.finishRun({ mode: r.mode, mid: r.mid, wave, score: r.score, kills: r.kills, xp: Math.round(r.xp), won: r.won, bounty: r.bounty, tally: r.tally, met: r.met2, time: more.time, loot: more.loot });
    Sfx.music(true, .1, 'camp'); if (r.won) Sfx.play('levelup');
    C.state = 'end'; C.lastRun = { mode: r.mode, mid: r.mid, coop: r.coop }; R = null; Object.assign(WORLD, FIELD); Hub.enter();
    UI.show('end', { firstPay: r.firstPay, find: r.got2, ...out, ...more, caught: r.caught, from: r.runFrom, won: r.won, mode: r.mode, mid: r.mid, coop: r.coop, wave, score: r.score, kills: r.kills, xp: Math.round(r.xp), planet: r.planetName, by: !r.won && me.down ? me.by : undefined, weapon: gunName(), look: `${me.weapon}${me.legend ? '*' : ''}:${me.el}`, petKind: me.pet?.k, mission: r.ms });
  }
  // the build row of Base Defence
  C.build2 = id => { if (R?.md?.build && R.wait > 0 && !R.over && Object.hasOwn(BUILDS, id)) R.md.build(id); };
  C.nextWave = () => { if (R?.wait > 0 && !R.over) { R.wait = 0; enterStage(R.s + 1); } };
  // what this run has picked up so far, for the pause screen
  C.build = () => R ? Object.keys(PERKS).filter(k => pk(k) > 0).map(k => [k, pk(k)]) : [];
  C.curses = () => R ? R.curses.map(k => CURSES[k].text) : [];
  C.pause = on => {
    if (!R || R.over) return;
    if (on && C.state === 'play') { C.state = 'paused'; UI.show('pause', { coop: live() }); }
    else if (!on && C.state === 'paused') { C.state = 'play'; UI.show(''); }
  };
  C.quit = () => { if (!R) { C.state = 'menu'; UI.show('menu'); return; } C.state = 'play'; const coop = R.coop; if (R.vs) me.down = true; endRun(false); finish(); if (coop) Net.leave(); };

  // ---------- effects ----------
  function burst(x, y, n, v, col) { if (R.fx.length > 220) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (.3 + Math.random() * .7), m = .25 + Math.random() * .3; R.fx.push({ k: 'p', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: m, m, c: col, s: 3 + Math.random() * 5 }); } }
  const ring = (x, y, r, c, m) => R.fx.push({ k: 'r', x, y, r, c, t: m, m });
  const zap = (a, b) => R.fx.push({ k: 'z', x: a.x, y: a.y, x2: b.x, y2: b.y, t: .14, m: .14, j: Math.random() });
  function num(x, y, v, big, col) { if (R.nums.length > 40) R.nums.shift(); R.nums.push({ x: x + (Math.random() - .5) * 18, y, v, big, col, t: .6 }); }
  function shake(n) { if (!calm) cam.shake = Math.min(18, Math.max(cam.shake, n)); }

  // ---------- planet hazards (hazards.js) ----------
  const hazApi = { hurt: f => hurtMe(me.max * f), heal: f => heal(me.max * f), hitFoe: (e, dmg) => { if (isHost()) damage(e, dmg, 0, ''); }, burst: (...a) => burst(...a), ring: (...a) => ring(...a), fx: f => R.fx.push(f), shake: n => shake(n), play: n => Sfx.play(n), get me() { return me; }, get foes() { return R.foes; }, get rocks() { return R.rocks; }, get t() { return R.t; }, get stage() { return R.diff; }, get fight() { return R.st === 'f'; }, get host() { return isHost(); } };
  function hazards(dt) { if (R.gold.length) grabGold(); me.grip = me.drag = 1; if (R.haz.length) Haz.step(R.haz, dt, hazApi); }

  // ---------- step ----------
  C.step = function (dt) {
    if (!R) return;
    if (R.coop) syncCrew(dt);
    const frozen = (C.state === 'pick' || C.state === 'paused') && !live();
    if (frozen) return;
    R.t += dt; if (R.st === 'f') R.stageT += dt;
    if (R.stop > 0) { R.stop -= dt; dt *= live() ? 1 : .06; } // a short freeze on heavy hits
    if (R.slowmo > 0) { R.slowmo -= dt; dt *= .3; }
    if (C.state === 'play' || live()) {
      if (R.first) coach(dt);
      if (C.state === 'play') player(dt); else { me.fire = false; me.moving = false; }
      if (isHost()) host(dt); else guest(dt);
      if (!R) return;
      shots(dt); enemyBullets(dt); pickups(dt); hazards(dt);
      if (R.st === 'p') between(dt);
      if (R.st === 'p') R.md?.idle?.(dt);
      R.md?.always?.(dt);
    }
    C.heel(me.pet, me, dt); if (R.find && (R.find.t -= dt) <= 0 && C.state === 'play' && !R.over) { reveal(); return; }
    for (const f of R.fx) { f.t -= dt; if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - 3 * dt; f.vy *= 1 - 3 * dt; } }
    R.fx = R.fx.filter(f => f.t > 0);
    for (const n of R.nums) { n.t -= dt; n.y -= 46 * dt; } R.nums = R.nums.filter(n => n.t > 0);
    meet();
    if (!isHost()) for (const e of R.foes) if (e.flash > 0) e.flash -= dt; // the host's Foe.update does this
    publish();
    if (R.over && (R.endT -= dt) <= 0) finish();
  };
  function syncCrew(dt) {
    const now = {};
    for (const p of Net.peers()) {
      if (p.x == null) continue;
      const o = R.crew[p.id] || { x: p.x, y: p.y, cd: 0, r: 16 }, k = Math.min(1, dt * 14);
      const ox = o.x, x = o.x + (p.x - o.x) * k, y = o.y + (p.y - o.y) * k;
      Object.assign(o, p, { x, y, r: 16, face: Math.cos(p.aim) < 0 ? -1 : 1, moving: Math.hypot(p.x - x, p.y - y) > 3 });
      if (o.fire && !o.down && WEAPONS[o.weapon]) { o.cd -= dt; if (o.cd <= 0) { o.cd = 1 / WEAPONS[o.weapon].rate; volley(o, clamp(o.n || 1, 1, 10), false); } }
      now[p.id] = o;
    }
    R.crew = now;
  }

  // ---------- drawing ----------
  function draw(dt) {
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    $('gl').style.visibility = View3.ok && (R || (Hub.on && UI.cur !== 'title')) ? 'visible' : 'hidden';
    if (!R && Hub.on && View3.ok && UI.cur !== 'title') {
      if (UI.cur === 'menu') Hub.step(dt, keyMove());
      c.clearRect(0, 0, C.W, C.H); Hub.draw(c, dt, time); return;
    }
    if (!R) { Art.menu(c, C.W, C.H, time, { hero: Meta.P.hero, coat: Meta.P.coat }); return; }
    const hw = C.W / 2 / cam.k, hh = C.H / 2 / cam.k * (View3.ok ? 1.2 : 1), look = me.fire ? 70 : 30;
    const boss = View3.ok && R.bossE && R.foes.includes(R.bossE) ? R.bossE : null; // lean toward a boss and step back, so both fit
    cam.zoom = lerp(cam.zoom || 1, boss ? 1.18 : 1, .04);
    const bx = boss ? clamp((boss.x - me.x) * .4, -230, 230) : 0, by = boss ? clamp((boss.y - me.y) * .5 - 30, -165, 110) : View3.ok ? -24 : 0;
    const tx = clamp(me.x + bx + Math.cos(me.aim) * look, hw - 60, Math.max(hw - 60, WORLD.w - hw + 60)), ty = clamp(me.y + by + Math.sin(me.aim) * look * .6, hh - 70, Math.max(hh - 70, WORLD.h - hh + 70));
    cam.x = lerp(cam.x, tx, .09); cam.y = lerp(cam.y, ty, .09); cam.shake *= .86;
    const sx = (Math.random() - .5) * cam.shake, sy = (Math.random() - .5) * cam.shake;
    if (View3.ok) { draw3(c, dt, sx, sy); overlay(c); return; }
    const floor = R.id + ':' + R.district; if (flat !== floor) { flat = floor; Art.ground(R.biome, hash(R.seed, 'floor', R.district), R.rocks); }
    Art.drawSky(c, C.W, C.H, R.biome, cam.x, cam.y, time);
    c.save(); c.translate(C.W / 2, C.H / 2); c.scale(cam.k, cam.k); c.translate(-cam.x + sx, -cam.y + sy);
    Art.drawGround(c);
    const seen = o => Math.abs(o.x - cam.x) < hw + 130 && Math.abs(o.y - cam.y) < hh + 150;
    for (const s of R.shards) if (seen(s)) Art.shard(c, s.x, s.y, time + s.x, s.big);
    for (const s of R.cores) Art.core(c, s.x, s.y, time);
    for (const f of R.fx) if (f.k === 'r') { const q = 1 - f.t / f.m; c.globalAlpha = 1 - q; c.strokeStyle = f.c; c.lineWidth = 8 * (1 - q) + 1; c.beginPath(); c.ellipse(f.x, f.y, f.r * (.3 + .7 * q), f.r * (.3 + .7 * q), 0, 0, TAU); c.stroke(); } else if (f.k === 'ghost') { c.globalAlpha = .3 * f.t / f.m; c.fillStyle = '#fff1d6'; c.beginPath(); c.ellipse(f.x, f.y, 16, 27, 0, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    const ys = [...R.rocks.map(o => [o.y, 0, o]), ...R.foes.map(o => [o.y + o.r * .6, 1, o]), ...R.turrets.map(o => [o.y + 14, 2, o]), ...Object.values(R.crew).map(o => [o.y + 26, 3, o]), [me.y + 26, 4, me]].filter(q => seen(q[2])).sort((a, b) => a[0] - b[0]);
    for (const [, k, o] of ys) {
      if (k === 0) Art.rock(c, o); else if (k === 1) Art.enemy(c, o, time); else if (k === 2) Art.turret(c, o.x, o.y, o.aim, time);
      else if (k === 3) { Art.hunter(c, { ...o, t: time, flash: 0, dash: false, me: false }); tag(c, o); }
      else if (!(me.inv > 0 && me.lastHit === 0 && Math.sin(time * 50) > .4 && !me.down) || me.dashT > 0) Art.hunter(c, { ...me, t: time, flash: me.flash > 0, dash: me.dashT > 0 || me.ramT > 0, me: true });
    }
    if (me.inv <= 0) me.lastHit = 9;
    if (me.shield > 0 && !me.down) { c.strokeStyle = '#eafcff'; c.lineWidth = 3; c.globalAlpha = .75; c.beginPath(); c.ellipse(me.x, me.y - 4, 31, 38, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    if (pk('drone')) for (let q = 0; q < pk('drone'); q++) { const p = dronePos(q); Art.drone(c, p.x, p.y, me.aim, time); }
    for (const s of R.shots) if (seen(s)) Art.shot(c, s);
    for (const b of R.ebul) if (seen(b)) Art.eshot(c, b);
    for (const f of R.fx) {
      if (f.k === 'p') { c.globalAlpha = Math.min(1, f.t / f.m * 1.6); c.fillStyle = f.c; const s = f.s * (f.t / f.m); c.fillRect(f.x - s / 2, f.y - s / 2, s, s); }
      if (f.k === 'z') { c.globalAlpha = f.t / f.m; c.strokeStyle = '#fff3a8'; c.lineWidth = 4; c.beginPath(); c.moveTo(f.x, f.y); for (let i = 1; i < 5; i++) { const q = i / 5, o = Math.sin(i * 9 + f.j * 40) * 16; c.lineTo(lerp(f.x, f.x2, q) + o, lerp(f.y, f.y2, q) - o); } c.lineTo(f.x2, f.y2); c.stroke(); }
    }
    c.restore(); overlay(c);
  }
  // the run in 3D, then the few things that stay flat on top of it
  function draw3(c, dt, sx, sy) {
    View3.render(R, me, cam.x, cam.y, sx, sy, time, dt, { zoom: cam.zoom, drones: pk('drone') ? Array.from({ length: pk('drone') }, (_, q) => dronePos(q)) : [], saws: pk('saw') ? sawPos() : [] });
    if (me.inv <= 0) me.lastHit = 9;
    c.clearRect(0, 0, C.W, C.H);
    c.lineJoin = 'round';
    for (const f of R.fx) if (f.k === 'z') { const a = toScreen(f.x, f.y, 26), b = toScreen(f.x2, f.y2, 26); for (const [w, col] of [[7, '#2b1621'], [3.5, '#fff3a8']]) { c.globalAlpha = f.t / f.m; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 1; i < 5; i++) { const q = i / 5, o = Math.sin(i * 9 + f.j * 40) * 11; c.lineTo(lerp(a.x, b.x, q) + o, lerp(a.y, b.y, q) - o); } c.lineTo(b.x, b.y); c.stroke(); } }
    c.globalAlpha = 1;
    for (const e of R.foes) if (e.el && !(e.sp > 0)) eliteTag(c, e); else if (!isBoss(e.t) && e.hp < e.max && !(e.sp > 0)) { const p = toScreen(e.x, e.y, e.r * 2.5), w = 22; c.fillStyle = '#2b1621'; c.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 5); c.fillStyle = '#e8482f'; c.fillRect(p.x - w / 2, p.y, w * clamp(e.hp / e.max, 0, 1), 3); }
    for (const o of R.props) if (o.label) { const p = toScreen(o.x, o.y, 70); if (Math.hypot(o.x - me.x, o.y - me.y) < 420) tag(c, { name: o.label, x: p.x, y: p.y + 44 }); }
    for (const o of Object.values(R.crew)) { const p = toScreen(o.x, o.y, 84); tag(c, { ...o, x: p.x, y: p.y + 44 }); }
  }
  function overlay(c) {
    c.globalAlpha = 1; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const n of R.nums) { c.globalAlpha = Math.min(1, n.t * 3); c.font = `700 ${n.big ? 23 : 15}px "Passion One", Impact, sans-serif`; c.lineWidth = 4; c.strokeStyle = '#2b1621'; const p = toScreen(n.x, n.y, View3.ok ? 34 : 0); c.strokeText(n.v, p.x, p.y); c.fillStyle = n.col ? '#fff' : n.big ? '#ffd23f' : '#fff1d6'; if (n.col) c.fillStyle = n.col === '#d02f22' ? '#ff8d78' : '#a5efb8'; c.fillText(n.v, p.x, p.y); }
    c.globalAlpha = 1;
    if (mod('blackout') || (R.ms && R.ms.dark)) dark(c);
    if (me.flash > 0 || (me.hp / me.max < .28 && !me.down)) { c.globalAlpha = me.flash > 0 ? .75 : .4 + .2 * Math.sin(time * 6); c.drawImage(redEdge(), 0, 0, C.W, C.H); c.globalAlpha = 1; }
    if (C.state === 'play' || (live() && C.state !== 'pick')) { arrows(c); if (touch || sticks.l || sticks.r) controls(c); }
  }
  function eliteTag(c, e) {
    const q = ELITES[e.el], p = toScreen(e.x, e.y, e.r * 2.7), w = 46; c.globalAlpha = 1; c.fillStyle = '#2b1621'; c.fillRect(p.x - w / 2 - 2, p.y - 2, w + 4, 9); c.fillStyle = e.guard > 0 ? '#fff1d6' : q.color; c.fillRect(p.x - w / 2, p.y, w * clamp(e.hp / e.max, 0, 1), 5);
    c.font = '700 13px Barlow, sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = '#2b1621'; c.fillStyle = q.color; if (e.wanted) { c.font = '700 17px Barlow, sans-serif'; c.fillStyle = '#ffd23f'; } const s = e.wanted ? 'Wanted: ' + Meta.wanted().name : q.name; c.strokeText(s, p.x, p.y - 6); c.fillText(s, p.x, p.y - 6);
  }
  function tag(c, o) { c.font = '700 14px Barlow, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#2b1621'; c.fillStyle = '#fff1d6'; const s = o.down ? 'Down' : String(o.name || 'Hunter').slice(0, 14); c.strokeText(s, o.x, o.y - 44); c.fillText(s, o.x, o.y - 44); }
  let redCv = null;
  function redEdge() {
    if (!redCv) { redCv = document.createElement('canvas'); redCv.width = redCv.height = 256; const d = redCv.getContext('2d'), g = d.createRadialGradient(128, 128, 88, 128, 128, 178); g.addColorStop(0, 'rgba(213,40,26,0)'); g.addColorStop(1, 'rgba(213,40,26,1)'); d.fillStyle = g; d.fillRect(0, 0, 256, 256); }
    return redCv;
  }
  let darkCv = null;
  function dark(c) {
    if (!darkCv) { darkCv = document.createElement('canvas'); darkCv.width = darkCv.height = 512; const d = darkCv.getContext('2d'), g = d.createRadialGradient(256, 256, 60, 256, 256, 256); g.addColorStop(0, 'rgba(28,12,24,0)'); g.addColorStop(.6, 'rgba(28,12,24,.55)'); g.addColorStop(1, 'rgba(28,12,24,.96)'); d.fillStyle = g; d.fillRect(0, 0, 512, 512); }
    const at = toScreen(me.x, me.y, 20), x = Math.round(at.x), y = Math.round(at.y), r = Math.round(330 * cam.k);
    c.fillStyle = 'rgba(28,12,24,.96)';
    c.fillRect(0, 0, C.W, Math.max(0, y - r)); c.fillRect(0, y + r, C.W, C.H); c.fillRect(0, y - r, Math.max(0, x - r), r * 2); c.fillRect(x + r, y - r, C.W, r * 2);
    c.drawImage(darkCv, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
  }
  // edge arrows to the last few enemies, the boss, cores and crew
  function arrows(c) {
    if (me.hitT > 0 && me.hitA != null) { // where the last hit came from
      const p = toScreen(me.x, me.y, 20), q = toScreen(me.x + Math.cos(me.hitA) * 60, me.y + Math.sin(me.hitA) * 60, 20), a = Math.atan2(q.y - p.y, q.x - p.x);
      c.save(); c.globalAlpha = Math.min(1, me.hitT * 2.5); c.lineCap = 'round'; for (const [w, col] of [[10, '#2b1621'], [6, '#ff3b28']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(p.x, p.y, 62, a - .38, a + .38); c.stroke(); } c.restore();
    }
    const list = [...R.foes.filter(e => e.tele > 0 && Math.hypot(e.x - me.x, e.y - me.y) < 760).map(o => [o, '#ff3b28', 1.5 + .25 * Math.sin(time * 22)]), ...(R.foes.length <= 5 || R.bossE ? R.foes.filter(e => R.foes.length <= 5 || isBoss(e.t)).map(o => [o, '#e8482f']) : []), ...R.foes.filter(e => e.wanted).map(o => [o, '#ffd23f']), ...R.cores.map(o => [o, '#f6b52e']), ...R.props.filter(o => o.arrow).map(o => [o, o.arrow]), ...[...R.gold].sort((a, b) => dist2(a, me) - dist2(b, me)).slice(0, 2).map(o => [o, '#ffd23f']), ...Object.values(R.crew).map(o => [o, '#1c8c86'])];
    for (const [o, col, size = 1] of list) {
      const { x, y } = toScreen(o.x, o.y, 20);
      if (x > 0 && y > 0 && x < C.W && y < C.H) continue;
      const a = Math.atan2(y - C.H / 2, x - C.W / 2), px = clamp(x, 24, C.W - 24), py = clamp(y, 24, C.H - 24);
      c.save(); c.translate(px, py); c.rotate(a); c.scale(size, size); c.fillStyle = col; c.strokeStyle = '#2b1621'; c.lineWidth = 2; c.beginPath(); c.moveTo(13, 0); c.lineTo(-7, -9); c.lineTo(-3, 0); c.lineTo(-7, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
  }
  // one thumb stick: a dark well with a pale rim and a knob
  C.pad = (c, s, x, y) => {
    const size = reach(), ox = s ? s.ox : x, oy = s ? s.oy : y, kx = ox + (s ? s.x * size : 0), ky = oy + (s ? s.y * size : 0), disc = (x, y, r, col, a) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    disc(ox, oy, size, '#2b1621', s ? .46 : .24); c.globalAlpha = s ? .8 : .4; c.strokeStyle = '#fff1d6'; c.lineWidth = 2.5; c.beginPath(); c.arc(ox, oy, size - 4, 0, TAU); c.stroke();
    disc(kx, ky + 3, 27, '#2b1621', s ? .95 : .5); disc(kx, ky, 24.5, '#fff1d6', s ? 1 : .62); disc(kx, ky - 1.5, 17, '#ffffff', s ? .5 : .25); c.globalAlpha = 1;
  };
  function controls(c) {
    if (UI.cur) return; // a menu or upgrade screen is open
    const pad = (s, x, y) => C.pad(c, s, x, y);
    for (const k of ['l', 'r']) { const at = rest(k); pad(sticks[k], at.x, at.y); }
    c.globalAlpha = 1;
  }
  function hud() {
    if (!R) return;
    const lv = Meta.level(), b = R.bossE && R.foes.includes(R.bossE) ? R.bossE : null, ms = R.ms;
    let label, sub;
    if (ms && ms.type === 'survive') { label = Math.max(0, Math.ceil(ms.goal - R.stageT)) + ' s'; sub = 'Stay alive'; }
    else if (ms && ms.type === 'cores') { label = `${R.got} of ${ms.goal}`; sub = 'Rift cores'; }
    else if (isBossStage(R.s)) { label = 'Boss'; sub = R.planetName; }
    else { label = 'Wave ' + Math.max(1, ms ? R.s : waveNo(R.s)); sub = ms ? ms.name : R.st === 'f' && isFinite(R.left) ? (R.left + R.foes.length) + ' left' : R.planetName; if (R.coop && !Net.host) sub = R.planetName; }
    const h = { mode: R.mode, tip: lesson(), hp: Math.ceil(me.hp), max: me.max, shield: me.shield > 0, level: lv.level, frac: lv.into / lv.need, wave: waveNo(R.s), label, sub, weapon: gunName() + (me.mk > 1 ? ' mark ' + me.mk : ''), gun: me.weapon, el: me.el, dashCd: clamp(me.dashCd / S.dashCd, 0, 1), power: Meta.P.power, powerCd: Meta.P.power ? clamp(me.powCd / (POWERS[Meta.P.power].cd * S.powCd), 0, 1) : 0, score: R.score,
      boss: b ? { name: BOSSES[b.t].name, frac: clamp(b.hp / b.max, 0, 1) } : null, crew: Object.values(R.crew).map(p => ({ name: p.name, hp: p.hp, down: p.down })) };
    R.md?.hud?.(h); UI.hud(h);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.034, (now - last) / 1000 || 0); last = now; time += dt;
    if (!R && Net.on && !Net.host && C.state !== 'end') { const w = Net.w(); if (w && w.st !== 'o' && w.r !== C.lastRunId) { C.lastRunId = w.r; C.start({ mode: w.m, coop: w.m === 'endless', seed: w.sd, runId: w.r }); } }
    C.step(dt); draw(dt);
    if ((hudT -= dt) <= 0) { hudT = .1; hud(); }
  }
  C.init = function () {
    stage = $('stage'); cv = $('cv'); ctx = cv.getContext('2d'); View3.init($('gl'));
    resize(); new ResizeObserver(edges).observe($('scr')); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
    bindInput(); UI.init(); Meta.onchange = () => { if (!R && UI.cur === 'menu') UI.show('menu'); };
    Meta.init(); Sfx.mute(!!Meta.P.mute); Sfx.volume(Meta.P.vol.music / 100, Meta.P.vol.fx / 100); Sfx.style(Meta.P.music);
    Net.onlost = why => { UI.toast(why || Crew.say.ended); if (R && live()) endRun(R.vs && !me.down); };
    UI.show(View3.ok ? 'title' : 'menu'); requestAnimationFrame(frame);
    Sfx.music(true, .1, 'camp'); if (window.GC) Sfx.unlock(); // the iPhone app may play before the first touch
    setTimeout(() => { if (!R) Hub.enter(); if (UI.cur === 'menu') UI.show('menu'); }, 120); // after the title is on screen
  };
  C.paint = draw; C.debug = { get R() { return R; }, get me() { return me; }, get S() { return S; }, sticks, hit, dash, usePower, endRun };
  return C;
})();
