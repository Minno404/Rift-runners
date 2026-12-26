'use strict';
// The five extra game modes. Core calls the hooks of R.md, `a` is Core's side: a.R, a.me, a.S and its helpers. One global: Modes.
// Hooks, all optional: setup() before stage 1, biome(s), district(s) = which map, place(s) = its name, boss(s), bossType(s), diff(s),
// enter(s) after the map is up, spawn(dt) instead of the normal waves, step(dt) while fighting, idle(dt) between stages, done(), last(s) = the run is won, sub(), hud(h), end(won) -> result fields.
const Modes = a => {
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo), far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const prop = (k, at, o) => ({ m: 'mode:' + k, k, x: at.x, y: at.y, yaw: 0, q: 0, ...o });
  const pack = (n, lvl, el = true) => { const w = a.foeWorld(), at = a.spawnSpot(); for (let i = 0; i < n; i++) { const t = Foe.mix(w, lvl, Math.random); a.spawnFoe(w, t, clamp(at.x + rnd(-55, 55), 90, WORLD.w - 90), clamp(at.y + rnd(-55, 55), 90, WORLD.h - 90), !i && el ? Foe.elite(w, lvl, t) : 0); } };
  // standing on something for `need` seconds. Walking off loses the progress twice as fast
  const hold = (p, r, need, dt) => { const on = !a.me.down && far(p, a.me) < r; p.q = clamp(p.q + (on ? dt : -2 * dt) / need, 0, 1); if (on && p.q >= 1) { p.q = 0; return true; } return false; };
  const M = {};

  // ---------- Heist: rooms of loot, an alarm that never stops, and a way out in every room ----------
  M.heist = {
    KEEP: .2, music: 'vault', calm: 1, // KEEP = the part of the loot that is left after a fall
    setup() { const R = a.R; R.loot = 0; R.alarmT = 0; R.alarm = 1; R.picks = 1; },
    biome: () => 'vault', district: s => s - 1, place: s => 'Vault ' + s, diff: s => 1 + s,
    title: s => ['Vault ' + s, s === 1 ? 'Grab what you dare, then reach the exit' : 'More gold, more guards'],
    enter(s) {
      const R = a.R, spots = shuffled(R.spots?.length ? R.spots : Array.from({ length: 14 }, () => a.openSpot(220))).sort((p, q) => far(p, a.me) - far(q, a.me));
      const door = spots.pop(), out = spots.splice(spots.findIndex(p => far(p, a.me) > 260 && far(p, door) > 500), 1)[0] || spots.pop(), rest = shuffled(spots);
      R.left = Infinity; R.spawnT = 2.5;
      R.props = [prop('exit', out, { label: 'Exit', arrow: '#2fd0c4', r: 60 }), prop('door', door, { label: 'Next vault', arrow: '#f6b52e', r: 60 }),
        ...rest.splice(0, 2).map(p => prop('safe', p, { label: 'Safe', v: 4 + 2 * s, r: 26, solid: 1 })), ...rest.splice(0, 7).map(p => prop('pile', p, { v: 1 + s, yaw: rnd(0, 6), r: 20 }))];
      for (let i = 0; i < 1 + Math.ceil(s / 2); i++) pack(2, R.diff, false);
    },
    spawn(dt) {
      const R = a.R; R.alarmT += dt;
      if (R.alarmT > 17) { R.alarmT = 0; R.alarm++; UI.toast(R.alarm === 6 ? 'Alarm 6. Get out now' : 'Alarm ' + R.alarm); Sfx.play('wave'); Sfx.music(true, clamp(.2 + R.alarm * .12, 0, 1), 'vault'); }
      R.diff = 1 + R.s + R.alarm * 1.1;
      if ((R.spawnT -= dt) <= 0 && R.foes.length < Math.min(30, 5 + R.alarm * 3)) { pack(1 + Math.floor(Math.random() * Math.min(5, 1 + R.alarm * .5)), R.diff); R.spawnT = Math.max(.55, 3.4 - R.alarm * .34); }
    },
    step(dt) {
      const R = a.R, me = a.me; let go = '';
      R.props = R.props.filter(p => {
        if (p.k === 'pile' && far(p, me) < 48 && !me.down) { M.heist.take(p); return false; }
        if (p.k === 'safe' && hold(p, 78, 1.5, dt)) { p.k = 'open'; p.m = 'mode:safeopen'; p.label = ''; M.heist.take(p); a.shake(6); Sfx.play('chest'); }
        if (p.k === 'exit' && hold(p, 72, 1.6, dt)) go = 'exit';
        if (p.k === 'door' && hold(p, 72, 1.1, dt)) go = 'door';
        return true;
      });
      if (go === 'exit') { R.slowmo = .5; Sfx.play('power'); a.endRun(true); }
      if (go === 'door') { Sfx.play('chest'); for (const e of R.foes) a.burst(e.x, e.y, 5, 160, '#3a1f3d'); a.stageClear(); }
    },
    take(p) { a.R.loot += p.v; Sfx.play('gold'); a.burst(p.x, p.y, 10, 220, '#ffd23f'); a.num(p.x, p.y - 30, `+${p.v} coins`, true); },
    done: () => false,
    hud(h) { const R = a.R; h.label = 'Vault ' + R.s; h.sub = `${R.props.filter(p => p.k === 'pile' || p.k === 'safe').length} left to take`; h.loot = R.loot; h.meter = { frac: R.alarmT / 17, text: 'Alarm ' + R.alarm, hot: R.alarm >= 5 }; },
    end(won) { const R = a.R, loot = won ? R.loot : Math.round(R.loot * M.heist.KEEP); R.bounty += loot; return { loot, lost: R.loot - loot, rooms: R.s, title: won ? 'Clean getaway' : 'Caught in the vault' }; },
  };

  // ---------- Boss Rush: the five district bosses in a row, and a clock that runs only in the fights ----------
  M.rush = {
    setup() { const R = a.R; R.order = shuffled([10, 11, 12, 13, 14]); R.clock = 0; R.picks = 3; },
    biome: s => Object.keys(PLANETS).find(k => PLANETS[k].boss === a.R.order[Math.min(s, 5) - 1]), district: s => s - 1, diff: s => 2 + s * 2,
    boss: () => true, bossType: s => a.R.order[s - 1], last: s => s === 5, heal: .35, picks: 2,
    step(dt) { a.R.clock += dt; },
    hud(h) { const R = a.R, t = Math.floor(R.clock); h.label = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; h.sub = `Boss ${Math.min(5, R.s)} of 5`; },
    end(won) { const R = a.R; if (won) R.bounty += 60; return { time: won ? Math.max(1, Math.round(R.clock)) : 0, beaten: R.tally.boss, bestTime: Meta.P.modes.rush }; },
  };

  // ---------- Trophy Hunt: follow the trail, wound the beast, follow it again, bring it down ----------
  M.hunt = {
    music: 'hunt',
    setup() {
      const R = a.R; if (!BEASTS.includes(+R.mid)) R.mid = BEASTS.find(t => !Meta.P.modes.hunt[t]) || pickOf(BEASTS);
      R.mid = +R.mid; R.beastHp = 1; R.picks = 2;
    },
    biome: () => BOSSES[a.R.mid].biome, district: s => s - 1,
    diff: s => 2.5 + s + BEASTS.indexOf(a.R.mid) * 1.2 + Math.min(12, 2 * (Meta.P.modes.hunt[a.R.mid] || 0)), // each one that falls makes the next of its kind tougher
    title: s => [BOSSES[a.R.mid].name, s === 1 ? 'Follow the tracks' : s === 2 ? 'It is hurt. Follow the tracks' : 'Finish it'],
    enter() {
      const R = a.R; R.left = 6 + 2 * R.s; R.bossE = null; R.fled = false; R.trail = [];
      let from = a.me; for (let i = 0; i < 3; i++) { let best = null, d = 1e9; for (let j = 0; j < 12; j++) { const p = a.openSpot(i ? 300 : 420), q = Math.abs(far(p, from) - 620); if (q < d) { d = q; best = p; } } R.trail.push(best); from = best; }
      M.hunt.mark();
    },
    mark() { // paw prints from the hunter to the next find
      const R = a.R, to = R.trail[0], me = a.me; R.props = []; if (!to) return;
      const d = far(to, me), n = Math.floor(d / 85), yaw = Math.atan2(to.y - me.y, to.x - me.x);
      for (let i = 1; i < n; i++) { const s = i % 2 ? 24 : -24, x = lerp(me.x, to.x, i / n) - Math.sin(yaw) * s, y = lerp(me.y, to.y, i / n) + Math.cos(yaw) * s; if (!R.rocks.some(k => Math.hypot(k.x - x, k.y - y) < k.r + 20)) R.props.push(prop('track0', { x, y }, { yaw: -yaw })); }
      R.props.push(prop('track1', to, { yaw: -yaw, label: R.trail.length > 1 ? 'Fresh tracks' : 'It is close', arrow: '#f6b52e', r: 60, goal: 1 }));
    },
    spawn(dt) { const R = a.R; if (R.left > 0 && (R.spawnT -= dt) <= 0 && R.foes.length < 12) { const n = Math.min(R.left, 2 + Math.floor(Math.random() * 2)); pack(n, R.diff, false); R.left -= n; R.spawnT = 3.2; } },
    step() {
      const R = a.R, me = a.me, b = R.bossE;
      if (!b && R.trail.length && far(R.trail[0], me) < 95 && !me.down) {
        const at = R.trail.shift(); Sfx.play('path');
        if (R.trail.length) { a.ring(at.x, at.y, 120, '#f6b52e', .5); M.hunt.mark(); }
        else {
          R.props = []; const yaw = rnd(0, TAU), w = a.foeWorld(); let x = at.x, y = at.y; for (let i = 0; i < 12; i++) { x = clamp(at.x + Math.cos(yaw + i * .52) * 340, 160, WORLD.w - 160); y = clamp(at.y + Math.sin(yaw + i * .52) * 340, 160, WORLD.h - 160); if (Math.hypot(x - me.x, y - me.y) > 280) break; }
          R.bossE = a.spawnFoe(w, R.mid, x, y); R.bossE.hp = Math.max(1, Math.round(R.bossE.max * R.beastHp)); R.left = 0;
          UI.banner(BOSSES[R.mid].name, R.s < 3 ? 'Wound it' : 'Finish it'); Sfx.play('boss'); Sfx.music(true, 1, 'boss' + R.mid); a.shake(14);
        }
      }
      if (b && b.hp > 0 && R.s < 3 && b.hp <= b.max * (3 - R.s) / 3) { // it runs before it can fall
        R.beastHp = (3 - R.s) / 3; R.foes = R.foes.filter(e => e !== b); R.bossE = null; R.fled = true; R.ebul = []; R.slowmo = .5;
        a.ring(b.x, b.y, 260, '#f3dfb8', .6); a.burst(b.x, b.y, 40, 420, '#c79a78'); a.shake(16); Sfx.play('gust'); UI.toast('It got away hurt. Follow it'); a.stageClear();
      }
    },
    done: () => a.R.tally.beast, last: () => a.R.tally.beast, heal: .25,
    hud(h) { const R = a.R; h.label = BOSSES[R.mid].name; h.sub = R.bossE ? R.s < 3 ? 'Wound it' : 'Finish it' : `Follow the tracks, ${4 - (R.trail?.length || 3)} of 3`; },
    end(won) { if (won) a.R.bounty += 60; return { beast: a.R.mid }; },
  };

  // ---------- Base Defence: the real camp, a stash to guard, and things to build with scrap ----------
  const SHUT = .7; // the stash gets back this part of what it lost after each wave
  M.defence = {
    camp: 1, music: 'hunt', boss: s => s % (BOSS_EVERY + 1) === 0, diff: s => s, bossType: s => a.R.bossOrder[Math.floor(s / (BOSS_EVERY + 1) - 1) % 5],
    setup() { const R = a.R; R.picks = 1; R.scrap = 45; R.builds = []; R.stash = { x: 500, y: 335, r: 46, hp: 260, max: 260, flash: 0 }; R.wait = 0; },
    biome: () => 'rustfall', district: () => 0, place: () => 'Your base',
    title: s => ['Wave ' + (s - Math.floor(s / (BOSS_EVERY + 1))), s === 1 ? 'Guard your stash' : ''],
    enter() { const R = a.R; R.props = [prop('stash', R.stash, { r: 46 })]; R.left = M.defence.boss(R.s) ? 1 : Math.round(Foe.count(R.s) * .85); R.said = 0; },
    spot() { // enemies climb over the rim
      for (let i = 0; i < 20; i++) { const s = Math.floor(rnd(0, 4)), x = s < 2 ? rnd(80, WORLD.w - 80) : s === 2 ? 70 : WORLD.w - 70, y = s >= 2 ? rnd(80, WORLD.h - 80) : s ? 70 : WORLD.h - 70; if (Math.hypot(x - a.me.x, y - a.me.y) > 230 && !a.R.rocks.some(k => Math.hypot(k.x - x, k.y - y) < k.r + 30)) return { x, y }; }
      return { x: 70, y: WORLD.h - 70 };
    },
    step(dt) {
      const R = a.R, S = R.stash, pow = 1 + .14 * (R.s - 1), live = e => e.hp > 0 && !(e.sp > 0); S.flash -= dt;
      const hurt = d => { S.hp -= d; if (S.flash <= 0) { S.flash = .5; a.ring(S.x, S.y, 90, '#ff5a3c', .35); Sfx.play('hit'); } };
      for (const e of [...R.foes]) if (live(e) && far(e, S) < e.r + S.r + 8) hurt(e.dmg * .55 * dt * (isBoss(e.t) ? 2 : 1));
      R.ebul = R.ebul.filter(b => { if (far(b, S) > S.r + b.r) return true; hurt(b.dmg * .5); return false; });
      const f = S.hp / S.max; if (f < .5 && !R.said) { R.said = 1; UI.toast('Your stash is at half'); }
      if (S.hp <= 0) { S.hp = 0; a.shake(18); a.burst(S.x, S.y, 50, 420, '#ffd23f'); Sfx.play('bossdown'); R.slowmo = 1; UI.toast('They got the stash'); return a.endRun(false); }
      for (const b of R.builds) {
        b.cd -= dt;
        if (b.id === 'gun') { const e = a.nearest(b, 330 + 25 * b.lvl); if (e) { b.yaw = -Math.atan2(e.y - b.y, e.x - b.x); if (b.cd <= 0) { b.cd = [.34, .24, .16][b.lvl - 1]; a.shotAt(b.x, b.y, -b.yaw, { d: (5 + 1.5 * b.lvl) * pow * (1 + Meta.bonus('dmg')), speed: 820, life: .55, r: 4 }); if (Math.random() < .5) Sfx.play('shot_blaster'); } } }
        else if (b.cd <= 0) { b.cd = .5; for (const e of [...R.foes]) if (live(e) && far(e, b) < BUILDS[b.id].r + e.r * .6) { if (b.id === 'spikes') a.damage(e, 13 * b.lvl * pow, 0, 'me'); else e.slow = Math.max(e.slow, .7); } }
      }
    },
    scrap(e) { a.R.scrap += isBoss(e.t) ? 40 : e.el ? 8 : 1 + (e.r > 24); },
    cost(id) { const b = M.defence.under(id); return b ? BUILDS[id].cost * (b.lvl + 1) : BUILDS[id].cost; },
    under(id) { return a.R.builds.find(b => b.id === id && id !== 'frost' && b.lvl < (id === 'gun' ? 3 : 2) && far(b, a.me) < 58); },
    can(id) {
      const R = a.R, me = a.me; if (R.scrap < M.defence.cost(id)) return 'Not enough scrap'; if (M.defence.under(id)) return '';
      if (R.builds.length >= 16) return 'That is enough for one base';
      const r = id === 'spikes' ? 30 : 22; return R.builds.some(b => far(b, me) < 50) || R.rocks.some(k => far(k, me) < k.r + r - 6) || far(R.stash, me) < R.stash.r + r ? 'No room here. Step aside' : '';
    },
    build(id) {
      const R = a.R, me = a.me, no = M.defence.can(id); if (no) return UI.toast(no);
      const up = M.defence.under(id); R.scrap -= M.defence.cost(id);
      if (up) { up.lvl++; UI.toast(`${BUILDS[id].name} level ${up.lvl}`); } else R.builds.push({ id, x: Math.round(me.x), y: Math.round(me.y), yaw: 0, lvl: 1, cd: 0 });
      Sfx.play('fuse'); a.ring(me.x, me.y, 80, '#f6b52e', .35);
    },
    wave: 24, // seconds to build before the next wave starts by itself
    idle(dt) { const R = a.R, S = R.stash; if (R.wait <= 0) return; R.wait -= dt; if (R.wait <= 0) a.next(); else if (S.hp < S.max && R.mend > 0) { const n = Math.min(R.mend, dt * 40); R.mend -= n; S.hp = Math.min(S.max, S.hp + n); } },
    rest() { const R = a.R; R.wait = R.s ? M.defence.wave : 0; R.mend = (R.stash.max - R.stash.hp) * SHUT; if (R.s) UI.banner('Build', 'Walk to a spot and tap what to build'); return !!R.s; },
    hud(h) {
      const R = a.R, S = R.stash; h.scrap = R.scrap; h.meter = { frac: S.hp / S.max, text: 'Stash', hot: S.hp < S.max * .4 };
      if (R.wait > 0) { h.label = 'Build'; h.sub = `Next wave in ${Math.ceil(R.wait)}`; h.build = Object.keys(BUILDS).map(id => ({ id, name: M.defence.under(id) ? 'Upgrade' : BUILDS[id].name, cost: M.defence.cost(id), can: !M.defence.can(id) })); }
    },
  };

  // ---------- Versus: every phone plays its own run on the same maps. Kills are counted, and each rival adds the new ones to its own waves ----------
  M.versus = {
    setup() { const R = a.R; R.sent = 0; R.rivals = {}; R.owed = []; R.owedT = 0; },
    scored(e) { a.R.sent += isBoss(e.t) ? 6 : e.el ? 2 : .34; },
    always(dt) {
      const R = a.R; if (R.over) return;
      const seen = Net.peers().filter(p => p.v && p.v.r === R.id);
      for (const p of seen) {
        const q = R.rivals[p.id] ||= { sent: 0, out: false }; q.at = R.t; q.name = p.name; q.wave = p.v.wave; q.hp = p.hp / 100;
        if (p.v.out && !q.out) { q.out = true; UI.toast(`${p.name} is out`); Sfx.play('claim'); }
        const n = Math.min(12, p.v.sent - q.sent); if (n > 0) { q.sent = p.v.sent; for (let i = 0; i < n; i++) R.owed.push(p.name); }
      }
      const all = Object.values(R.rivals); for (const q of all) if (!q.out && R.t - q.at > 6) { q.out = true; UI.toast(`${q.name} left`); }
      if (all.length && all.every(q => q.out) && !a.me.down) { R.slowmo = .6; return a.endRun(true); }
      if (!all.length && R.t > 25) { UI.toast('No rival joined'); return a.endRun(false); }
      if (R.owed.length && R.st === 'f' && !isBoss(R.bossE?.hp > 0 ? R.bossE.t : 0) && R.stageT > 2 && (R.owedT -= dt) <= 0) { // sent enemies come in packs, never into a boss fight
        const got = R.owed.splice(0, 4), room = Math.max(0, 32 - R.foes.length); R.owedT = 3.5; if (room) { pack(Math.min(room, got.length), R.diff, false); UI.toast(`${got[0]} sent ${got.length === 1 ? 'an enemy' : got.length + ' enemies'}`); }
      }
    },
    net: () => { const R = a.R; return [R.id, waves(R.s), Math.floor(R.sent), R.over && !R.won || a.me.down ? 1 : 0]; },
    hud(h) { const R = a.R; h.rivals = Object.values(R.rivals).map(q => ({ name: q.name, wave: q.wave, hp: q.hp, out: q.out })); },
    end(won) { const all = Object.values(a.R.rivals); if (won) a.R.bounty += 40; return { rivals: all.map(q => q.name), place: 1 + all.filter(q => !q.out).length }; },
  };
  const waves = s => s - Math.floor(s / (BOSS_EVERY + 1));
  return M;
};
