'use strict';
// Co-op over the claude `room` capability. Everything read from other peers is untrusted.
var Net = (() => {
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const api = { on: false, host: false, code: '', id: '', onlost: null };
  let room = null, ready = null;           // room capability
  let nr = null, off = [];                 // joined NamedRoom and unsubscribers
  let me = null, world = null, hits = [], hitSeq = 0, seen = new Map();
  let timer = 0, lastSend = 0, hostGone = 0, linkGone = 0, hostLabel = '';
  const names = new Map();
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const getRoom = () => ready || (ready = Promise.resolve()
    .then(() => window.claude?.use?.('room'))
    .then(r => (room = r || null), () => null)
    .then(r => { if (!r) ready = null; return r; })); // signed in later: ask again

  api.available = async () => !!(await Promise.race([getRoom(), sleep(8000).then(() => room)]));

  // ---- validation ----
  const num = (v, a, b, d = 0) => Number.isFinite(v) ? clamp(v, a, b) : d;
  const int = (v, a, b, d = 0) => Math.round(num(v, a, b, d));
  const obj = v => v && typeof v === 'object';
  const arr = (v, n) => Array.isArray(v) ? v.slice(-n).filter(Array.isArray) : [];
  const key = (table, v, d) => typeof v === 'string' && Object.hasOwn(table, v) ? v : d;
  const X = v => int(v, 0, WORLD.w), Y = v => int(v, 0, WORLD.h);
  const BIG = 2 ** 31;
  const type = v => Object.hasOwn(ENEMIES, v) || Object.hasOwn(BOSSES, v);

  const others = () => nr ? nr.peers().filter(p => !p.sameTab && p.kind === 'viewer' && obj(p.presence)) : [];
  const theHost = () => others().filter(p => p.presence.host === 1).sort((a, b) => a.peer < b.peer ? -1 : 1)[0];
  const myLabel = () => nr?.peers().find(p => p.sameTab)?.peer || '';

  function nameOf(by, n) {
    const fallback = 'Hunter ' + n;
    if (typeof by !== 'string') return fallback;
    if (!names.has(by)) {
      names.set(by, null);
      Promise.resolve().then(() => window.claude?.use?.('user'))
        .then(u => u?.profiles([by]))
        .then(r => { const s = r?.[by]?.name; if (typeof s === 'string') names.set(by, s.slice(0, 24)); })
        .catch(() => {});
    }
    return names.get(by) || fallback;
  }

  api.peers = () => others().sort((a, b) => a.peer < b.peer ? -1 : 1).slice(0, MAX_CREW - 1).map((q, i) => {
    const s = q.presence, p = Array.isArray(s.p) ? s.p : [];
    const by = typeof q.by === 'string' ? q.by : null;
    const hero = key(HEROES, s.h, 'vex');
    return {
      id: String(q.peer).slice(-4), by, host: s.host === 1,
      x: X(p[0]), y: Y(p[1]), aim: num(p[2], -7, 7), fire: p[3] ? 1 : 0,
      hp: int(p[4], 0, 100000), down: p[5] ? 1 : 0,
      hero, coat: typeof s.c === 'string' && /^[a-z0-9-]{1,24}$/.test(s.c) ? s.c : 'teal',
      weapon: key(WEAPONS, s.w, HEROES[hero].weapon), el: key(ELEMENTS, s.e, ''),
      n: int(s.n, 1, 20, 1), level: int(s.l, 1, 1e6, 1), ready: int(s.rd, 0, 1e6), v: Array.isArray(s.v) ? { r: int(s.v[0], 0, BIG * 2), wave: int(s.v[1], 0, 1e6), sent: int(s.v[2], 0, 1e6), out: s.v[3] ? 1 : 0 } : null,
      name: nameOf(by, i + 2),
    };
  });

  // ---- send ----
  function send() {
    if (!nr) return;
    const now = Date.now();
    lastSend = now;
    hits = hits.filter(h => now - h.at < 1000).slice(-40);
    const patch = { d: hits.length ? hits.map(h => h.v) : null, host: api.host ? 1 : null };
    if (me) Object.assign(patch, me);
    if (api.host && world) patch.W = world;
    try { nr.presence(patch)?.catch?.(() => {}); } catch {}
    for (const h of hits) h.sent = true;
  }

  api.me = s => {
    if (!nr || !obj(s)) return;
    me = {
      p: [X(s.x), Y(s.y), Math.round(num(s.aim, -7, 7) * 100) / 100, s.fire ? 1 : 0, int(s.hp, 0, 100000), s.down ? 1 : 0],
      h: s.hero, c: s.coat, l: s.level, w: s.weapon, e: s.el || null, n: s.n, rd: +s.ready || 0, v: s.v || null, // v = a versus run: [run id, wave, enemies sent so far, out]
    };
  };

  // Drops oldest bullets, then deaths, then foes until the whole presence fits.
  api.world = w => {
    if (!nr || !api.host || !obj(w)) return;
    const c = { ...w, e: (w.e || []).slice(0, 45), b: (w.b || []).slice(-60), x: (w.x || []).slice(-24) };
    c.e = c.e.map(a => a.map(Math.round));
    c.b = c.b.map(a => a.map(Math.round));
    c.x = c.x.map(a => a.map(v => typeof v === 'number' ? Math.round(v) : v));
    // 3600 leaves room for my own player, hits and flags inside the 4096 limit
    const size = () => new TextEncoder().encode(JSON.stringify(c)).length;
    while (size() > 3600 && (c.b.length || c.x.length || c.e.length)) (c.b.length ? c.b : c.x.length ? c.x : c.e).shift();
    world = c;
  };

  api.w = () => {
    const q = nr && !api.host && theHost();
    const w = q && q.presence.W;
    if (!obj(w)) return null;
    return {
      r: typeof w.r === 'string' ? w.r.slice(0, 24) : int(w.r, 0, BIG * 2),
      s: int(w.s, 0, 1e6), st: ['f', 'p', 'o'].includes(w.st) ? w.st : 'f', sd: int(w.sd, 0, BIG * 2), m: w.m === 'versus' ? 'versus' : 'endless',
      e: arr(w.e, 45).filter(a => type(a[1])).map(a => [int(a[0], 0, BIG), a[1] | 0, X(a[2]), Y(a[3]), int(a[4], 0, 100), int(a[5], 0, 511)]),
      b: arr(w.b, 60).map(a => [int(a[0], 0, BIG), X(a[1]), Y(a[2]), int(a[3], -3000, 3000), int(a[4], -3000, 3000), int(a[5], 0, 2), int(a[6], 0, 5000)]),
      x: arr(w.x, 24).filter(a => type(a[1])).map(a => [int(a[0], 0, BIG), a[1] | 0, X(a[2]), Y(a[3]), typeof a[4] === 'string' ? a[4].slice(0, 4) : int(a[4], 0, BIG), int(a[5], 0, 15)]),
    };
  };

  // ---- hits ----
  api.hit = (eid, dmg, flags = 0) => {
    if (!nr || api.host || !Number.isFinite(eid) || !Number.isFinite(dmg)) return;
    const h = hits.find(h => !h.sent && h.v[1] === eid && h.v[3] === flags);
    if (h) h.v[2] = Math.min(5000, h.v[2] + Math.round(dmg));
    else hits.push({ at: Date.now(), sent: false, v: [++hitSeq, eid, int(dmg, 0, 5000), flags] });
  };

  // ponytail: reads the latest presence on each call; the 1 s ring covers skipped values
  api.takeHits = () => {
    const out = [];
    if (!nr || !api.host) return out;
    for (const q of others()) {
      let got = seen.get(q.peer);
      if (!got) seen.set(q.peer, got = new Set());
      for (const a of arr(q.presence.d, 40)) {
        const hid = a[0];
        if (!Number.isInteger(hid) || got.has(hid) || !Number.isFinite(a[1]) || !Number.isFinite(a[2])) continue;
        got.add(hid);
        if (got.size > 400) got.delete(got.values().next().value);
        out.push({ by: String(q.peer).slice(-4), eid: a[1], dmg: clamp(a[2], 0, 5000), flags: int(a[3], 0, 255) });
      }
    }
    return out;
  };

  // ---- join, leave, watch ----
  api.leave = () => {
    clearInterval(timer);
    for (const f of off) try { f(); } catch {}
    try { nr?.leave()?.catch?.(() => {}); } catch {}
    off = []; nr = null; me = world = null; hits = []; seen = new Map();
    api.on = api.host = false; api.code = api.id = ''; hostLabel = '';
  };

  function lost(reason) {
    if (!nr) return;
    api.leave();
    api.onlost?.(reason);
  }

  function tick() {
    const now = Date.now();
    api.id = myLabel().slice(-4) || api.id;
    if (!nr.connected()) { linkGone ||= now; if (now - linkGone > 6000) return lost('Connection lost'); }
    else linkGone = 0;
    const h = theHost();
    if (api.host) {
      // two hosts: the lowest peer label keeps the crew
      const mine = myLabel();
      if (h && mine && h.peer < mine) return lost('Another host took this crew');
    } else if (h) { hostGone = 0; hostLabel = h.peer; }
    else if (!linkGone) { hostGone ||= now; if (now - hostGone > 4000) return lost('The host left'); }
    if (now - lastSend >= 60) send();
  }

  async function enter(code) {
    if (!await api.available()) throw { code: 'unavailable' };
    api.leave();
    nr = await room.join('crew-' + code.toLowerCase());
    api.code = code;
  }

  function start(host) {
    api.on = true; api.host = host; api.id = myLabel().slice(-4);
    hostGone = linkGone = lastSend = 0;
    const fail = e => { if (e?.code !== 'upstream_error') lost('Connection lost'); };
    off = [nr.onPeers(() => {}, fail)];
    if (nr.onConnection) off.push(nr.onConnection(() => {}, fail));
    timer = setInterval(tick, 66);
    send();
  }

  const why = e => ({
    unavailable: 'Co-op is not available here', limit_reached: 'Too many crews open. Try again soon',
    not_permitted: 'Co-op is not allowed here', not_granted: 'Co-op was not allowed',
  })[e?.code] || 'Could not connect';

  // Returns the 4 letter code. Rejects with an Error carrying a readable message.
  api.create = async () => {
    try {
      for (let i = 0; i < 6; i++) {
        const code = Array.from({ length: 4 }, () => pickOf(LETTERS)).join('');
        await enter(code);
        await sleep(400);
        if (theHost()) continue;
        start(true);
        return code;
      }
      throw null;
    } catch (e) { api.leave(); throw new Error(why(e)); }
  };

  api.join = async code => {
    code = String(code).trim().toUpperCase();
    if (!/^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/.test(code)) return 'No crew with that code';
    try {
      await enter(code);
      const mine = nr, tries = room.wait || 40; // the iPhone app needs longer to find a phone
      for (let t = 0; t < tries && nr === mine && !theHost() && (!room.wait || nr.connected()); t++) await sleep(100);
      if (nr !== mine) return 'Stopped looking'; // left or started another crew meanwhile
      if (room.wait && !nr.connected()) throw null;
      if (!theHost()) { api.leave(); return 'No crew with that code'; }
      if (others().length >= MAX_CREW) { api.leave(); return 'Crew is full'; }
      start(false);
      return true;
    } catch (e) { api.leave(); return why(e); }
  };

  getRoom();
  return api;
})();

// All that the game shows of crews and Versus. data.js holds the stand-ins for when this file is left out.
MODES.versus = { name: 'Versus',       level: 3, text: 'Same map, 2 to 4 phones. Your kills send enemies to your rivals.', best: 'Wins', screen: 'crew', score: v => v ? `${v.toLocaleString('en-US')} ${v === 1 ? 'win' : 'wins'}` : 'No wins yet' };
Object.assign(SPOTS.fire, { name: 'Crew fire', screen: 'crew', text: 'Crew' });
var Crew = {
  say: { host: 'The host starts the run', after: 'Your crew is after this one', down: 'You are down. You return next wave if a crewmate survives.', wait: 'Waiting for your crew', ended: 'Your crew link ended' },
  left() {}, // a screen was closed
  modes(M, a, { pack, waves }) {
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
  },
  ui(u) {
    const { $, S, ACT, GLYPH, INKS, PRIVACY, APP, Y, btn, page, head, esc, num, safe, lvl, P, netOn, show, every } = u;
    let crew = {};
    GLYPH.versus = `<path d="M4 8h23V1l17 12-17 12v-7H4z"/><path ${Y} d="M44 30H21v-7L4 35l17 12v-7h23z"/>`;
    INKS.versus = '#8a5a48';
    PRIVACY.splice(2, 0, 'In co-op, your Game Center name, hunter and moves go to the other players in your crew through Game Center. The game keeps nothing about the match.');
    Crew.spot = () => netOn() ? 'Crew code ' + Net.code : 'Play with friends';
    Crew.button = () => btn('show', `Crew<small>${netOn() ? 'Code ' + esc(Net.code) : 'Play with friends'}</small>`, '', 'crew');
    Crew.back = () => btn('rejoin', 'Back to crew', 'main');
    Crew.left = name => { if (name === 'crew' && crew.busy) safe(() => Net.leave()); }; // stop looking for a crew
    Crew.end = (d, { won, cell, kills, xp, pay }) => d.mode === 'versus' && (() => [won ? 'Last hunter standing' : `Out in place ${num(d.place)}`, d.rivals?.length ? 'Against ' + d.rivals.join(', ').replace(/, ([^,]*)$/, ' and $1') : '', cell(d.wave, 'Wave') + kills + xp + pay, 'Versus']);
    S.crew = () => `<section ${page('crew')}>${head('Crew')}<main id="crewBox"></main></section>`;
    // Runs every 0.5 s and rebuilds only when something changed, so typing keeps focus.
    function crewDraw() {
      const box = $('crewBox'); if (!box) return;
      const on = netOn(), peers = on ? safe(() => Net.peers(), []) : [];
      const key = JSON.stringify([crew, on, on && Net.code, on && Net.host, peers.map(q => [q.name, q.level, q.hero, q.host])]);
      if (box.dataset.key === key) return;
      const focus = document.activeElement?.id === 'code', typed = $('code')?.value || '';
      box.dataset.key = key;
      const share = APP ? on ? `<div class="row share">${btn('sharecode', 'Send the code')}</div>` : '' : `<div class="row share"><span class="grow">Friends need this game's link. Share it with them first.</span><claude-share></claude-share></div>`;
      const err = `<p class="err" role="status">${esc(crew.err || '')}</p>`;
      if (on) {
        const L = lvl().level, row = (n, l, h, host) => `<li><span class="lvl big">${num(l)}</span><b class="grow cut">${esc(n)}</b><span>${esc(HEROES[h]?.name || '')}${host ? ', host' : ''}</span></li>`;
        box.innerHTML = `<div class="card"><h3>Crew code</h3><div class="big code" aria-label="${esc(Net.code)}">${[...String(Net.code)].map(c => `<i>${esc(c)}</i>`).join('')}</div>${share}${Net.host ? `<div class="row starts">${btn('start', 'Start endless', 'main grow', 'endless')}${peers.length ? btn('start', 'Start versus', 'hot grow', 'versus') : ''}</div>${peers.length ? '<p>Versus: your kills send enemies to your rivals. The last one standing wins.</p>' : ''}` : '<b style="margin-top:auto">Waiting for the host to start</b>'}</div>
          <div class="card"><div class="row"><h3 class="grow">${peers.length + 1} of ${MAX_CREW} hunters</h3>${btn('leave', 'Leave', '', '', 'aria-label="Leave crew"')}</div><ul>${row('You', L, P().hero, Net.host)}${peers.map(q => row(q.name, q.level, q.hero, q.host)).join('')}${'<li class="free">Open spot</li>'.repeat(Math.max(0, MAX_CREW - 1 - peers.length))}</ul>${err}</div>`;
      } else if (crew.ok === false) {
        box.innerHTML = `<div class="card"><h2>Crews are off here</h2><p>${APP ? 'Co-op needs Game Center. Sign in to it in the Settings app.' : 'Co-op needs the game open in Claude and signed in.'} Solo play, missions and the weekly event all work.</p>${btn('start', 'Play solo', 'main', 'endless')}${share}</div>`;
      } else {
        const wait = crew.busy || crew.ok == null;
        box.innerHTML = `<div class="card"><h2>Start a crew</h2><p>Get a 4 letter code. Up to ${MAX_CREW} hunters can join.</p>${btn('create', crew.busy === 'create' ? 'Creating' : crew.ok == null ? 'Checking connection' : 'Create crew', 'main', '', wait ? 'disabled' : '')}${share}</div>
          <div class="card"><h2>Join a crew</h2><p>Type the code from your friend.</p><form class="row"><input id="code" maxlength="4" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="Code" aria-label="Crew code, 4 letters">
          ${btn('join', crew.busy === 'join' ? 'Joining' : 'Join', 'cool', '', wait ? 'disabled' : '')}</form>${err}</div>`;
        $('code').value = typed; if (focus) $('code').focus();
      }
    }
    S.crew.after = async () => {
      crew = { ok: crew.ok };
      crewDraw(); every(crewDraw);
      let ok = false; try { ok = await Net.available(); } catch {}
      crew.ok = !!ok; crewDraw();
    };
    async function crewDo(kind, f) {
      if (crew.busy) return;
      crew.busy = kind; crew.err = ''; crewDraw();
      try { const r = await f(); if (kind === 'join' && r !== true) crew.err = r || 'Could not join'; }
      catch (e) { crew.err = e?.message || 'Could not connect. Try again.'; }
      crew.busy = ''; crewDraw();
    }
    Object.assign(ACT, {
      sharecode: () => APP.share(`Join my crew in ${document.title}. The code is ${Net.code}.`),
      create: () => crewDo('create', () => Net.create()),
      join: () => { const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { crew.err = 'A code has 4 letters'; return crewDraw(); } crewDo('join', () => Net.join(c)); },
      leave: () => { safe(() => Net.leave()); crew.err = ''; crewDraw(); },
      rejoin: () => { safe(() => Core.quit()); show('crew'); },
    });
  },
};
