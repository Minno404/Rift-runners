// Enemies and district bosses. Each attacker runs a small generator script that yields seconds to wait.
'use strict';
const Foe = (() => {
  let nextId = 1;
  let W, shoot, spawn; // set at the start of every update
  const MAX_SUMMON = 8;

  // ---- scaling ----
  function make(w, type, x, y, el = 0) { // el = key of ELITES
    const boss = isBoss(type), d = boss ? BOSSES[type] : ENEMIES[type];
    const n = Math.max(0, (w.stage || 1) - 1), k = boss ? n * .5 : n;
    const giant = !boss && w.mods.has('giants'), swarm = !boss && w.mods.has('swarm');
    const quick = (1 + Math.min(.35, .02 * n)) * (w.mods.has('redtide') ? 1.3 : 1);
    const hp = Math.round(d.hp * (1 + .15 * k + .010 * k * k) * steep(n) * (1 + .6 * ((w.crew || 1) - 1))
      * (swarm ? .6 : 1) * (giant ? 1.7 : 1) * (el ? 2.6 : 1));
    const e = {
      id: nextId++, t: type, x: clamp(x, WORLD.pad, WORLD.w - WORLD.pad), y: clamp(y, WORLD.pad, WORLD.h - WORLD.pad),
      r: d.r * (giant ? 1.35 : 1) * (el ? 1.28 : 1), hp, max: hp, dmg: Math.round(d.dmg * dmgAt(n + 1) * (el ? 1.15 : 1)),
      speed: d.speed * quick * (el === 1 ? 1.35 : 1), xp: Math.round(d.xp * (1 + .05 * n) * (el ? 4 : 1)), el, guard: 0, wait2: 1.5, face: 1, vx: 0, vy: 0,
      tele: 0, slow: 0, burn: 0, burnDps: 0, sp: .7, flash: 0, big: giant,
      quick, stage: n + 1, aim: 0, dir: w.rng() < .5 ? 1 : -1, wait: 0, atk: '',
      hold: false, dash: 0, orbit: false, hype: 0, tg: null,
    };
    e.brain = BRAINS[type] ? BRAINS[type](e) : null;
    e.extra = el ? ABILITY[el](e) : null;
    w.foes.push(e);
    return e;
  }
  const count = stage => Math.min(50, Math.round(8 + 2 * stage));
  // type, first stage, share. The rest are skitters
  const MIX = [[8, 19, .07], [19, 17, .05], [7, 15, .08], [15, 13, .07], [6, 11, .05], [18, 10, .08], [17, 9, .07], [5, 8, .08], [16, 6, .08], [4, 5, .10], [9, 4, .10], [2, 4, .13], [3, 3, .17], [1, 2, .20]];
  function mix(w, stage, rng) {
    const open = MIX.filter(m => stage >= m[1]), sum = open.reduce((n, m) => n + m[2], 0);
    // the open kinds shrink together, so skitters fall slowly from 34% at stage 5 to 16% from stage 14 on
    const k = Math.min(1, (1 - Math.max(.16, .44 - .02 * stage)) / (sum || 1));
    let roll = (rng || w.rng)();
    for (const [type, , share] of open) if ((roll -= share * k) < 0) return type;
    return 0;
  }

  // the leader of a pack can be an elite: 1 in 10 packs at first, up to 1 in 3
  function elite(w, stage, type) {
    if (stage < ELITE_FROM || [6, 7, 16, 19].includes(type) || w.foes.filter(e => e.el).length >= 3) return 0;
    const el = w.rng() < Math.min(.34, .1 + .012 * (stage - ELITE_FROM)) ? 1 + Math.floor(w.rng() * 4) : 0;
    return type === 15 && el === 2 ? 3 : el; // a second shield would close a Bastion's shell while it is open
  }

  // ---- script helpers ----
  const enraged = e => e.hp < e.max * .5;
  const near = (e, d) => e.tg && dist2(e, e.tg) < d * d;
  const lookAt = e => { if (e.tg) e.aim = Math.atan2(e.tg.y - e.y, e.tg.x - e.x); return e.aim; };
  const pace = e => Math.min(70, 3 * (e.stage - 1)); // bullets gain up to 70 units/s
  // wind up, standing still unless `move`, never under half a second. warn = what is drawn on the floor: { a, len, w } a lane in a locked direction, { r } a circle
  function* tele(e, s, move, warn) {
    s = Math.max(.5, s * (isBoss(e.t) && enraged(e) ? .8 : 1));
    e.hold = !move; e.tele = e.teleM = s; e.warn = warn || null;
    yield s;
    e.hold = false; e.warn = null;
  }
  const lane = (e, len, w = e.r) => ({ a: e.aim, len: len + e.r, w });
  function* ready(e, rest, range) { // rest, then wait for a target close enough to see the wind-up
    yield rest;
    while (!near(e, range)) yield .2;
  }
  function* dash(e, speed, s) { e.dash = speed; yield s; e.dash = 0; }
  const shot = (e, a, v) => isBoss(e.t)
    ? shoot(e.x, e.y, a, clamp(v + pace(e) * .5, 200, 330), 2, Math.round(e.dmg * .7), e.t)
    : shoot(e.x, e.y, a, clamp(v + pace(e), 210, 280), 0, e.dmg, e.t);
  // .38 rad between shots leaves about 95 clear units at 300 units distance
  const fan = (e, a, n, v) => { for (let i = 0; i < n; i++) shot(e, a + (i - (n - 1) / 2) * .38, v); };
  const ring = (e, a, n, v) => { for (let i = 0; i < n; i++) shot(e, a + i / n * TAU, v); };

  const clear = (x, y) => !W.targets.some(t => t.alive && dist2({ x, y }, t) < 90 * 90); // nothing appears on top of a player
  const from = (e, x, y, a, v) => { if (clear(x, y)) shoot(x, y, a, clamp(v + pace(e) * .5, 200, 330), 2, Math.round(e.dmg * .7), e.t); }; // boss shot that starts away from its body
  const fire = (e, x, y) => { if (clear(x, y)) shoot(x, y, 0, 0, 2, Math.round(e.dmg * .7), e.t); };
  function burrow(e, far, s) { // under the floor for s seconds, then up again `far` from the target
    for (let i = 0; i < 9 && e.tg; i++) {
      const a = W.rng() * TAU, x = clamp(e.tg.x + Math.cos(a) * far, WORLD.pad, WORLD.w - WORLD.pad), y = clamp(e.tg.y + Math.sin(a) * far, WORLD.pad, WORLD.h - WORLD.pad);
      if (dist2({ x, y }, e.tg) < far * far * .5 || W.rocks.some(k => Math.hypot(k.x - x, k.y - y) < k.r + e.r + 8)) continue;
      e.x = x; e.y = y; e.vx = e.vy = 0; e.sp = s; e.dug = true;
      return true;
    }
    return false;
  }

  // ---- regular attackers ----
  function* spitter(e) {
    yield W.rng() * 1.5;
    for (;;) {
      yield* ready(e, 1.7 + W.rng(), 560);
      yield* tele(e, .5);
      fan(e, lookAt(e), e.stage >= 8 ? 3 : 1, 220);
    }
  }
  function* bulk(e) {
    for (;;) {
      yield* ready(e, 1.4 + W.rng(), 360);
      lookAt(e);
      const v = Math.min(560, 420 * e.quick);
      yield* tele(e, .65, false, lane(e, v * .7));
      yield* dash(e, v, .7);
    }
  }
  function* drifter(e) {
    yield W.rng() * 1.5;
    for (;;) {
      yield* ready(e, 2.6 + W.rng(), 560);
      yield* tele(e, .6);
      ring(e, lookAt(e) + TAU / 20, 10, 210);
    }
  }

  function* longeye(e) { // locks its aim during the wind-up, so a step aside is enough
    yield W.rng();
    for (;;) {
      yield* ready(e, 2 + W.rng(), 700);
      const a = lookAt(e);
      yield* tele(e, .9, false, lane(e, 620, 11));
      e.hold = true;
      for (let i = 0; i < 6; i++) { shot(e, a, 280); yield .1; }
      e.hold = false;
    }
  }
  function* mender(e) {
    for (;;) {
      yield 2.4 + W.rng();
      const hurt = W.foes.filter(f => f !== e && !isBoss(f.t) && f.hp > 0 && f.hp < f.max && dist2(f, e) < 370 * 370);
      if (!hurt.length) continue;
      yield* tele(e, .7);
      for (const f of hurt) if (f.hp > 0) f.hp = Math.min(f.max, f.hp + f.max * .25);
      e.mend = true; // the game draws the pulse
    }
  }
  function* burrower(e) { // sp counts down under the floor: it cannot be hit, and a rift shows where it comes up
    for (;;) {
      yield* ready(e, 2.2 + W.rng() * 1.2, 900);
      if (!burrow(e, 150, 1)) continue;
      yield .01;
      yield* tele(e, .6);
      ring(e, lookAt(e) + TAU / 16, 8, 220);
    }
  }

  function* pouncer(e) {
    for (;;) {
      yield* ready(e, .9 + W.rng() * .8, 340);
      const a = lookAt(e), v = Math.min(700, 560 * e.quick), s = Math.min(.8, (Math.sqrt(dist2(e, e.tg)) + 140) / v);
      yield* tele(e, .55, false, lane(e, v * s));
      e.aim = a;
      yield* dash(e, v, s);
      e.hold = true; yield .6; e.hold = false;
    }
  }
  function* bastion(e) {
    for (;;) {
      for (let s = 2.8 + W.rng(); s > 0 || !near(e, 600); s -= .2) { e.guard = .4; yield .2; }
      e.guard = 0;
      yield* tele(e, .7);
      fan(e, lookAt(e), e.stage >= 24 ? 5 : e.stage >= 18 ? 4 : 3, 225);
      yield 1.6;
    }
  }
  function* fusebug(e) {
    while (!near(e, 115)) yield .1;
    yield* tele(e, .8, false, { r: 95 });
    e.boom = e.hold = true; // the game takes it off the floor
    for (let i = 0, a = lookAt(e) + TAU / 20; i < 10; i++) shoot(e.x, e.y, a + i / 10 * TAU, 230, 1, e.dmg, e.t);
    for (;;) yield 9;
  }
  function* trapper(e) {
    let live = []; // when each trap goes out
    for (;;) {
      yield* ready(e, 2.2 + W.rng(), 520);
      live = live.filter(t => t > W.t);
      if (live.length > 3) continue;
      yield* tele(e, .5);
      const a = lookAt(e);
      for (const s of live.length > 2 ? [-1, 1] : [0, -1, 1]) { // a row between it and the target
        const f = s ? 90 : 135, x = e.x + Math.cos(a) * f - Math.sin(a) * s * 85, y = e.y + Math.sin(a) * f + Math.cos(a) * s * 85;
        if (!clear(x, y) || W.rocks.some(k => Math.hypot(k.x - x, k.y - y) < k.r + 10)) continue;
        shoot(x, y, a, 0, 1, e.dmg, e.t); live.push(W.t + 6);
      }
    }
  }
  function* whirler(e) { // never stops, not even to aim
    yield W.rng();
    for (;;) { yield* ready(e, .9 + W.rng() * .6, 480); yield* tele(e, .5, true); shot(e, lookAt(e), 235); }
  }
  function* drummer(e) {
    for (;;) {
      yield 2.2 + W.rng() * .4;
      const band = () => W.foes.filter(f => f !== e && !isBoss(f.t) && f.hp > 0 && dist2(f, e) < 370 * 370);
      if (!band().length) continue;
      yield* tele(e, .7);
      for (const f of band()) f.hype = 3;
      e.drum = true; // the game draws the pulse
    }
  }

  // ---- elite abilities, run next to the normal script ----
  const ABILITY = {
    *1(e) { for (;;) { yield* ready(e, 2.4 + W.rng(), 380); const a = lookAt(e); yield* tele(e, .55, false, lane(e, 188)); if (!e.dash) { e.aim = a; yield* dash(e, 470, .4); } } },
    *2(e) { for (;;) { yield 3 + W.rng(); e.guard = 2.2; yield 2.2; } },
    *3(e) { for (;;) { yield* ready(e, 3 + W.rng(), 520); yield* tele(e, .65); ring(e, lookAt(e) + TAU / 24, 12, 215); } },
    *4(e) { for (;;) { yield 4.5 + W.rng(); if (W.foes.filter(f => f.hp > 0).length > 22) continue; yield* tele(e, .8); for (const s of [-1, 1]) spawn(0, e.x + s * 60, e.y + 30); } },
  };

  // ---- bosses: three attacks each, in turn ----
  const boss = attacks => function* (e) {
    yield .6;
    for (let i = 0; ; i++) {
      yield* ready(e, enraged(e) ? .8 : 1.3, 620);
      const attack = attacks[i % attacks.length];
      e.atk = attack.name;
      yield* attack(e);
    }
  };
  function* charge(e) {
    for (let n = enraged(e) ? 3 : 2; n > 0; n--) {
      lookAt(e); // direction is locked here, so sidestepping works
      yield* tele(e, .6, false, lane(e, 420));
      yield* dash(e, 560, .75);
      e.hold = true; yield .25; e.hold = false;
    }
  }
  function* fans(e) {
    yield* tele(e, .7);
    const n = e.t === 12 ? 7 : 5, times = enraged(e) ? 3 : 2;
    e.hold = true;
    for (let i = 0; i < times; i++) { fan(e, lookAt(e), n - i % 2, 240); yield .5; }
    e.hold = false;
  }
  function* stomp(e) {
    yield* tele(e, .8);
    ring(e, lookAt(e) + TAU / 28, 14, 220);
  }
  function* rings(e) {
    yield* tele(e, .8);
    const a = lookAt(e), times = enraged(e) ? 3 : 2;
    e.hold = true;
    for (let i = 0; i < times; i++) { ring(e, a + i * TAU / 28, 14, 215); yield .55; }
    e.hold = false;
  }
  function* orbits(e) { // circles the target and fires inward
    yield* tele(e, .6);
    e.orbit = true;
    for (let i = enraged(e) ? 8 : 6; i > 0; i--) { fan(e, lookAt(e), 2, 225); yield .4; }
    e.orbit = false;
    e.dir = -e.dir;
  }
  function* bolts(e) { // three volleys of quick shots, each volley down one line
    for (let n = enraged(e) ? 4 : 3; n > 0; n--) {
      yield* tele(e, .6);
      const a = lookAt(e);
      e.hold = true;
      for (let i = 0; i < 4; i++) { shot(e, a, 310); yield .12; }
      e.hold = false;
    }
  }
  function* walls(e) {
    for (let n = enraged(e) ? 2 : 1; n > 0; n--) {
      yield* tele(e, .9);
      const a = lookAt(e), gap = Math.floor(W.rng() * 7) - 3;
      for (let i = -8; i <= 8; i++) {
        if (Math.abs(i - gap) <= 1) continue; // opening of 184 units
        const x = e.x - Math.sin(a) * i * 46, y = e.y + Math.cos(a) * i * 46;
        if (x >= 0 && y >= 0 && x <= WORLD.w && y <= WORLD.h) from(e, x, y, a, 210);
      }
    }
  }
  function* summon(e) {
    yield* tele(e, .8);
    const n = enraged(e) ? 4 : 3, a = W.rng() * TAU;
    for (let i = 0; i < n; i++) {
      if (W.foes.filter(f => f.hp > 0).length > MAX_SUMMON) break;
      spawn(i === 0 ? 1 : 0, e.x + Math.cos(a + i / n * TAU) * 130, e.y + Math.sin(a + i / n * TAU) * 130);
    }
  }
  function* spiral(e) {
    yield* tele(e, .8);
    const a = lookAt(e) + .5, dir = e.dir;
    e.hold = true;
    for (let i = 0, n = enraged(e) ? 18 : 13; i < n; i++) {
      for (let arm = 0; arm < 3; arm++) shot(e, a + arm * TAU / 3 + dir * i * .4, 215);
      yield .2;
    }
    e.hold = false;
    e.dir = -dir;
  }
  function* slam(e) { // leaps at the target, then a second wind-up before the ring
    lookAt(e);
    yield* tele(e, .7, false, lane(e, 279));
    yield* dash(e, 620, .45);
    yield* tele(e, .65);
    ring(e, lookAt(e) + TAU / 28, 14, 230);
  }
  function* breath(e) { // one slow turn of a narrow fan, from one side of the target to the other
    const a = lookAt(e), dir = e.dir, n = enraged(e) ? 15 : 11;
    yield* tele(e, .8);
    e.hold = true;
    for (let i = 0; i < n; i++) { fan(e, a + dir * (i / (n - 1) - .5) * 2.4, 3, i % 2 ? 235 : 205); yield .19; }
    e.hold = false;
    e.dir = -dir;
  }
  function* hop(e) { // lands, winds up again, then a slow ring with one opening near the target
    for (let n = enraged(e) ? 2 : 1; n > 0; n--) {
      lookAt(e);
      yield* tele(e, .65, false, lane(e, 270));
      yield* dash(e, 540, .5);
      yield* tele(e, .65);
      const a = lookAt(e) + (W.rng() - .5) * 1.8; // middle of the opening
      for (let i = 2; i <= 15; i++) shot(e, a + i / 17 * TAU, 200);
    }
  }
  function* march(e) { // icicles burst up one after the other along a locked line, each throws a shot to both sides
    for (let n = enraged(e) ? 3 : 2; n > 0; n--) {
      const a = lookAt(e);
      yield* tele(e, .75, false, lane(e, 700, 26));
      e.hold = true;
      for (let i = 0; i < 7; i++) {
        const x = e.x + Math.cos(a) * (e.r + 40 + i * 105), y = e.y + Math.sin(a) * (e.r + 40 + i * 105);
        if (x < 0 || y < 0 || x > WORLD.w || y > WORLD.h) break;
        for (const s of [-1, 1]) from(e, x, y, a + s * Math.PI / 2, 200);
        yield .17;
      }
      e.hold = false;
    }
  }

  // ---- trophy beasts ----
  function* dive(e) { // Dune Maw: gone under the sand, up next to the target, then a ring
    for (let n = enraged(e) ? 2 : 1; n > 0; n--) {
      yield* tele(e, .6);
      burrow(e, 230, 1.1);
      yield .01;
      yield* tele(e, .7);
      ring(e, lookAt(e) + TAU / 28, 14, 220);
    }
  }
  function* gulp(e) { // sucks sand in from a wide circle. The shots start 188 units apart and only meet at the mouth
    for (let n = enraged(e) ? 2 : 1; n > 0; n--) {
      yield* tele(e, .9);
      const a = lookAt(e) + TAU / 28;
      for (let i = 0; i < 14; i++) { const b = a + i / 14 * TAU; from(e, e.x + Math.cos(b) * 420, e.y + Math.sin(b) * 420, b + Math.PI, 200); }
      e.hold = true; yield .5; e.hold = false;
    }
  }
  function* trample(e) { // Old Mossback: 3 heavy steps, each throws a half circle forward. Its back is safe
    for (let n = enraged(e) ? 4 : 3; n > 0; n--) {
      const a = lookAt(e);
      yield* tele(e, .65);
      fan(e, a, 8 - n % 2, 215);
      yield* dash(e, 260, .3);
    }
  }
  function* boulders(e) { // slow rows, the opening of 3 steps moves one step each time
    yield* tele(e, .9);
    const a = lookAt(e), dir = e.dir;
    e.hold = true;
    for (let row = 0, gap = -dir, n = enraged(e) ? 4 : 3; row < n; row++, gap = gap === dir ? 0 : gap + dir) {
      for (let i = -4; i <= 4; i++) if (i !== gap && i !== gap + dir) from(e, e.x + Math.cos(a) * e.r - Math.sin(a) * i * 72, e.y + Math.sin(a) * e.r + Math.cos(a) * i * 72, a, 200);
      yield .55;
    }
    e.hold = false; e.dir = -dir;
  }
  function* prance(e) { // Glass Stag: 3 dashes, shots fly off to both sides of its path
    for (let n = enraged(e) ? 4 : 3; n > 0; n--) {
      lookAt(e);
      yield* tele(e, .6, false, lane(e, 397));
      e.dash = 620;
      for (let i = 0; i < 4; i++) { for (const s of [-1, 1]) shot(e, e.aim + s * Math.PI / 2, 200); yield .16; }
      e.dash = 0;
    }
  }
  function* antlers(e) { // two arms of shots close in on a lane that stays open: stand still or step in
    yield* tele(e, .8);
    const a = lookAt(e), n = enraged(e) ? 12 : 9;
    e.hold = true;
    for (let i = 0; i < n; i++) { for (const s of [-1, 1]) shot(e, a + s * (.24 + 1.1 * (1 - i / (n - 1))), 240); yield .13; }
    e.hold = false;
  }
  function* rampage(e) { // Ember Boar: charges that leave a line of fire, 106 units between the flames
    for (let n = enraged(e) ? 3 : 2; n > 0; n--) {
      lookAt(e);
      yield* tele(e, .65, false, lane(e, 425));
      e.dash = 560;
      for (let i = 0; i < 4; i++) { fire(e, e.x, e.y); yield .19; }
      e.dash = 0; e.hold = true; yield .3; e.hold = false;
    }
  }
  function* pits(e) { // flames mark the places first, then each one throws a cross that misses whoever stands still
    yield* tele(e, .6);
    const at = e.tg || e, n = enraged(e) ? 4 : 3, a = W.rng() * TAU, spots = [];
    for (let i = 0; i < n; i++) {
      const x = at.x + Math.cos(a + i / n * TAU) * 190, y = at.y + Math.sin(a + i / n * TAU) * 190;
      if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 40) continue;
      spots.push([x, y, a + i / n * TAU + TAU / 8]); fire(e, x, y);
    }
    yield* tele(e, .9);
    for (const [x, y, b] of spots) for (let i = 0; i < 4; i++) from(e, x, y, b + i * TAU / 4, 210);
  }
  function* quakes(e) { // White Mammoth: stomps, each ring has an opening on the other side of the target
    let side = e.dir;
    for (let n = enraged(e) ? 4 : 3; n > 0; n--, side = -side) {
      yield* tele(e, .7);
      const a = lookAt(e) + side * .5; // middle of the opening
      for (let i = 2; i <= 14; i++) shot(e, a + i / 16 * TAU, 210);
    }
  }
  function* trunk(e) { // the trunk swings round and flings snow sideways. Stay out of reach or run against the swing
    const a = lookAt(e), dir = e.dir, n = enraged(e) ? 8 : 6;
    yield* tele(e, .8);
    e.hold = true;
    for (let i = 0; i < n; i++) {
      const b = a + dir * (i / (n - 1) - .6) * 2.6;
      for (const far of [100, 205, 310]) from(e, e.x + Math.cos(b) * far, e.y + Math.sin(b) * far, b + dir * Math.PI / 2, 215);
      yield .18;
    }
    e.hold = false; e.dir = -dir;
  }
  const BRAINS = {
    1: spitter, 2: bulk, 4: drifter, 5: longeye, 6: mender, 7: burrower, 9: pouncer, 15: bastion, 16: fusebug, 17: trapper, 18: whirler, 19: drummer,
    10: boss([charge, fans, stomp]),
    11: boss([rings, orbits, bolts]),
    12: boss([fans, walls, summon]),
    13: boss([spiral, slam, fans]),
    14: boss([breath, march, hop]),
    30: boss([dive, gulp, orbits]),
    31: boss([trample, boulders, march]),
    32: boss([prance, antlers, bolts]),
    33: boss([rampage, pits, breath]),
    34: boss([quakes, trunk, charge]),
  };

  // ---- movement ----
  const KEEP = { 1: 320, 4: 260, 5: 430, 6: 290, 10: 110, 11: 290, 12: 300, 13: 200, 14: 230, 15: 170, 17: 300, 18: 300, 19: 340, 30: 210, 31: 150, 32: 320, 33: 190, 34: 160 }; // preferred distance, others close in
  const keeps = e => e.orbit || KEEP[e.t] || isBoss(e.t);
  function steer(e) { // returns the wanted velocity
    if (e.dash) return [Math.cos(e.aim) * e.dash, Math.sin(e.aim) * e.dash];
    if (e.hold) return [0, 0];
    let a, speed = e.speed * (e.hype > 0 ? 1.4 : 1); // hype = near a Drummer
    if (!e.tg) { a = e.id + Math.sin(W.t * .5 + e.id) * 2.5; speed *= .5; }
    else {
      a = Math.atan2(e.tg.y - e.y, e.tg.x - e.x);
      const d = Math.sqrt(dist2(e, e.tg)), keep = e.orbit ? 300 : KEEP[e.t];
      if (keep) {
        // turn from straight in (far) to sideways (at the wanted distance) to backing off (close)
        a += e.dir * (Math.PI / 2 - clamp((d - keep) / 80, -1, 1) * Math.PI / 2);
        if (e.orbit) speed = 210;
        else if (isBoss(e.t) && d > 620) speed *= 1.8;
      } else if (d > 90) a += Math.sin(W.t * 2.2 + e.id * 1.7) * .4; // weave, so packs do not stack
    }
    let x = Math.cos(a), y = Math.sin(a);
    if (!isBoss(e.t)) for (const k of W.rocks) { // slide round rocks that are ahead
      const dx = k.x - e.x, dy = k.y - e.y, d = Math.hypot(dx, dy) || 1, room = d - k.r - e.r;
      if (room > 50 || x * dx + y * dy <= 0) continue;
      const side = x * -dy + y * dx >= 0 ? 1 : -1, f = 1.6 * (1 - Math.max(0, room) / 50);
      x += -dy / d * side * f; y += dx / d * side * f;
    }
    const l = Math.hypot(x, y) || 1;
    // caught behind rocks: no closer after 2 s means back off to one side, longer each time
    if (e.tg && !keeps(e) && W.t > (e.lookT || 0)) { const d = Math.sqrt(dist2(e, e.tg)); if (d > 150 && d > (e.was ?? 1e9) - 25) { e.lost = Math.min(4, (e.lost || 0) + 1); e.lostT = W.t + .7 * e.lost; e.dir = -e.dir; } else e.lost = 0; e.was = d; e.lookT = W.t + 2; }
    if (W.t < (e.lostT || 0)) { a = Math.atan2(e.y - e.tg?.y || 0, e.x - e.tg?.x || 0) + e.dir * .9; return [Math.cos(a) * speed, Math.sin(a) * speed]; }
    return [x / l * speed, y / l * speed];
  }

  function settle(e) { // out of rocks, inside the arena
    for (const k of W.rocks) {
      const dx = e.x - k.x, dy = e.y - k.y, d = Math.hypot(dx, dy), min = k.r + e.r * (isBoss(e.t) ? .4 : 1);
      if (d >= min) continue;
      e.x = k.x + (d ? dx / d : 1) * min; e.y = k.y + (d ? dy / d : 0) * min;
    }
    const x = clamp(e.x, WORLD.pad, WORLD.w - WORLD.pad), y = clamp(e.y, WORLD.pad, WORLD.h - WORLD.pad);
    if ((x !== e.x || y !== e.y) && !e.dash && W.t > (e.turnAt || 0)) { e.dir = -e.dir; e.turnAt = W.t + 1.5; }
    e.x = x; e.y = y;
  }

  function update(w, dt, shootFn, spawnFn) {
    W = w; shoot = shootFn; spawn = spawnFn;
    dt = Math.min(dt, .05);
    const foes = w.foes.filter(e => e.hp > 0); // a copy: summons join on the next frame
    for (const e of foes) {
      e.flash = Math.max(0, e.flash - dt);
      if (e.sp > 0) { e.sp = Math.max(0, e.sp - dt); continue; }
      e.tg = null;
      for (const t of w.targets) if (t.alive && (!e.tg || dist2(e, t) < dist2(e, e.tg))) e.tg = t;
      const dx = e.tg ? e.tg.x - e.x : e.vx;
      if (Math.abs(dx) > 6) e.face = dx > 0 ? 1 : -1;
      e.tele = Math.max(0, e.tele - dt);
      if (e.brain) for (e.wait -= dt; e.wait <= 0;) e.wait += e.brain.next().value;
      if (e.extra) for (e.wait2 -= dt; e.wait2 <= 0;) e.wait2 += e.extra.next().value;
      e.guard = Math.max(0, e.guard - dt); e.hype = Math.max(0, e.hype - dt);
      const [vx, vy] = steer(e), k = 1 - Math.exp(-dt * (e.dash ? 25 : 8)), pull = (e.slow > 0 ? .55 : 1) * (e.mire || 1); // mire = standing in a bog, set by Haz
      e.mire = 1;
      e.slow = Math.max(0, e.slow - dt);
      e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k;
      e.x += e.vx * pull * dt; e.y += e.vy * pull * dt;
    }
    const soft = 1 - Math.exp(-12 * dt);
    for (let i = 0; i < foes.length; i++) for (let j = i + 1; j < foes.length; j++) {
      const a = foes[i], b = foes[j], min = (a.r + b.r) * .95;
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) >= min || Math.abs(dy) >= min || a.sp > 0 || b.sp > 0) continue;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const ux = d ? dx / d : 1, uy = d ? dy / d : 0, push = (min - d) * soft;
      const share = isBoss(a.t) ? 0 : isBoss(b.t) ? 1 : .5; // bosses are not shoved
      a.x -= ux * push * share; a.y -= uy * push * share;
      b.x += ux * push * (1 - share); b.y += uy * push * (1 - share);
    }
    for (const e of foes) settle(e);
  }

  function onDeath(w, e, shootFn, spawnFn) {
    if (e.boom) return; // a Fusebug that went off has already burst
    if (e.t === 8 && spawnFn) for (let i = 0; i < 3; i++) spawnFn(0, e.x + Math.cos(i * 2.1) * 40, e.y + Math.sin(i * 2.1) * 40);
    if (e.t !== 3 && e.el !== 3 && !w.mods.has('boomers')) return;
    const n = isBoss(e.t) ? 14 : e.el === 3 ? 12 : 8, a = w.rng() * TAU, dmg = isBoss(e.t) ? Math.round(e.dmg * .7) : e.dmg;
    for (let i = 0; i < n; i++) shootFn(e.x, e.y, a + i / n * TAU, 230, 1, dmg);
  }

  return { make, mix, elite, count, update, onDeath };
})();
