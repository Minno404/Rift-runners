'use strict';
// Profile, levels, missions, weekly event, cloud save and leaderboard.
const Meta = (() => {
  // Tuning: xp from level L to L+1. Goal is level 1000 after about a year of 3 runs a day.
  const NEED_BASE = 120;
  const NEED_PER_LEVEL = 25;
  const WEEK_TIERS = [4000, 15000, 40000];
  const WEEK_XP = [300, 700, 1500];
  const NEW_BEST_XP = 40;
  const KEY = 'riftrunners.v1';

  const need = L => Math.round(NEED_BASE + NEED_PER_LEVEL * L);
  function level(xp = M.P.xp) {
    let L = 1, rest = Math.max(0, Math.floor(xp) || 0);
    while (rest >= need(L)) rest -= need(L++);
    return { level: L, into: rest, need: need(L) };
  }
  const RANKS = ['Drifter', 'Gun Hand', 'Tracker', 'Bounty Hunter', 'Marshal', 'Rift Rider', 'Planet Breaker', 'Outlaw King',
    'Long Shadow', 'Living Legend', 'Myth of the Rift'];
  const rank = L => RANKS[clamp(Math.floor(L / 100), 0, RANKS.length - 1)];

  const COATS = {
    teal:  { name: 'Teal',  main: '#2fa7a0', dark: '#1c6b6c', how: 'Yours from the start.' },
    rust:  { name: 'Rust',  main: '#c65a32', dark: '#83361f', how: 'Reach level 5.', level: 5 },
    moss:  { name: 'Moss',  main: '#6f9440', dark: '#445e27', how: 'Reach level 25.', level: 25 },
    rose:  { name: 'Rose',  main: '#d06a86', dark: '#8c3b57', how: 'Reach level 100.', level: 100 },
    slate: { name: 'Slate', main: '#5c6f8c', dark: '#36435a', how: 'Finish The Broken Contract.' },
    gold:  { name: 'Gold',  main: '#e0ab33', dark: '#99701a', how: 'Reach level 500.', level: 500 },
    bone:  { name: 'Bone',  main: '#e9e0cc', dark: '#a89c82', how: 'Reach level 1000.', level: 1000 },
  };
  const WEEK_COAT = /^w\d{4}-\d{2}$/;
  function hsl(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  }
  function weekCoat(id) {
    if (!COATS[id]) {
      const hue = hash(id, 'coat') % 360;
      COATS[id] = { name: 'Week ' + id.slice(6) + ', ' + id.slice(1, 5), main: hsl(hue, .6, .5), dark: hsl(hue, .6, .32), how: 'Weekly event reward.' };
    }
    return COATS[id];
  }

  const MISSIONS = [
    { id: 'm1', name: 'The Job', biome: 'rustfall', type: 'waves', goal: 4, base: 0, xp: 250,
      before: 'Somebody is cracking planets. The client wants a name and pays half up front.',
      after: 'The charges were new. Somebody bought them on credit.' },
    { id: 'm2', name: 'Paper Trail', biome: 'mosswreck', type: 'cores', goal: 12, base: 1, xp: 400,
      before: 'Each charge leaves a core behind. Cores carry serial numbers.',
      after: 'All twelve came from one batch. The batch was paid for in clean coin.' },
    { id: 'm3', name: 'Hold the Hollow', biome: 'glasshollow', type: 'survive', goal: 75, base: 2, xp: 550,
      before: 'A clerk will read the serials for a price. Keep breathing while he works.',
      after: 'The clerk found the account. He would not say the name out loud.' },
    { id: 'm4', name: 'Ash Ledger', biome: 'cinderyard', type: 'waves', goal: 6, base: 3, xp: 700,
      before: 'The books are kept in Cinderyard. So are the people who guard them.',
      after: 'The ledger shows two payments from one hand. One was yours.' },
    { id: 'm5', name: 'Lights Out', biome: 'palecap', type: 'cores', goal: 8, base: 5, dark: true, xp: 900,
      before: 'The last shipment is out in the dark on Palecap. Bring back proof.',
      after: 'Every crate wears the client\'s seal. You have been working for the cracker.' },
    { id: 'm6', name: 'The Broken Contract', biome: 'cinderyard', type: 'boss', goal: 4, base: 6, boss: 13, xp: 1200,
      before: 'Old Cinder holds the client\'s strongbox. The contract is void and you intend to say so.',
      after: 'The strongbox held your second half. You took it and kept the gun loaded.' },
  ];
  const missionOpen = id => {
    const i = MISSIONS.findIndex(m => m.id === id);
    return i === 0 || (i > 0 && !!M.P.missions[MISSIONS[i - 1].id]);
  };

  const WORDS_A = ['Dry', 'Red', 'Long', 'Broken', 'Silent', 'Crooked', 'Last', 'Hollow', 'Iron', 'Pale'];
  const WORDS_B = ['Gulch', 'Reckoning', 'Bounty', 'Stampede', 'Noon', 'Showdown', 'Rift', 'Harvest', 'Toll', 'Wake'];
  function week(now = Date.now()) {
    const d = new Date(now);
    const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    const year = new Date(monday + 3 * 864e5).getUTCFullYear(); // ISO year is the Thursday's year
    const num = 1 + Math.floor((monday + 3 * 864e5 - Date.UTC(year, 0, 1)) / (7 * 864e5));
    const id = year + '-W' + String(num).padStart(2, '0');
    const r = rngOf(hash(id, 'week'));
    const keys = shuffled(Object.keys(EVENT_MODS), r);
    const first = keys[0];
    const second = keys.slice(1).find(k => !(first + k === 'blackoutglass' || first + k === 'glassblackout'));
    const coat = 'w' + year + '-' + id.slice(6);
    weekCoat(coat);
    return { id, name: pickOf(WORDS_A, r) + ' ' + pickOf(WORDS_B, r), seed: hash(id), mods: [first, second],
      boss: 10 + hash(id, 'boss') % 5, endsAt: monday + 7 * 864e5, coat, tiers: WEEK_TIERS.slice() };
  }

  // ---- profile ----
  const fresh = () => ({ v: 1, xp: 0, stats: { dmg: 0, hp: 0, rate: 0, speed: 0, luck: 0 }, hero: 'vex', coat: 'teal', coats: ['teal'],
    powers: {}, power: '', best: { wave: 0, score: 0 }, missions: {}, weekly: { id: '', best: 0, claimed: 0, wave: 0 },
    lastDay: '', runs: 0, kills: 0, mute: false, buzz: true, ctl: { aid: 2, size: 1, fix: false }, wanted: { day: '', streak: 0, seen: '' }, seenHelp: false, seenGate: false,
    camp: [{ k: 'lantern', x: 400, y: 250, r: 0 }, { k: 'crate', x: 660, y: 520, r: 1 }, { k: 'cactus', x: 330, y: 560, r: 0 }], campT: 0, campSeen: [],
    earned: START_COINS, bought: [], bases: ['camp'], base: 'camp',
    skills: {}, stars: 0, daily: { day: '', n: {}, got: [] }, chest: { week: '', n: 0, won: 0, opened: 0 }, friends: [],
    music: 'planet', vol: { music: 70, fx: 70 }, modes: { heist: 0, rush: 0, hunt: {}, defence: 0, versus: 0 }, allModes: false, finds: [], gun: '', pet: '', dry: 0, met: {} }); // rush = seconds, 0 = never won
  const KINDS = [...Object.keys(ENEMIES), ...Object.keys(BOSSES)]; // every enemy that the collection has a page for
  const int = (v, max = 1e9) => Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const spent = p => Object.keys(STATS).reduce((s, k) => s + p.stats[k], 0);
  function checkSpent(p) {
    if (spent(p) > level(p.xp).level - 1) for (const k in STATS) p.stats[k] = 0;
  }
  // points in one hunter's tree: [path 1 step 1, 2, 3, path 2 step 1, 2, 3]
  const nodeMax = i => i % 3 === 2 ? SKILL_CAP : SKILL_MAX;
  const treeOk = a => [0, 3].every(b => (a[b] >= SKILL_NEED || !a[b + 1]) && (a[b + 1] >= SKILL_NEED || !a[b + 2]));
  const skillSpent = p => Object.values(p.skills).reduce((s, a) => s + a.reduce((x, y) => x + y, 0), 0);
  function clean(o) {
    const p = fresh();
    if (!o || typeof o !== 'object') return p;
    p.xp = int(o.xp); p.runs = int(o.runs); p.kills = int(o.kills);
    for (const k in STATS) p.stats[k] = int(o.stats?.[k], 1e6);
    for (const c of Array.isArray(o.coats) ? o.coats.slice(0, 2000) : []) {
      if (typeof c !== 'string' || p.coats.includes(c)) continue;
      if (WEEK_COAT.test(c)) weekCoat(c);
      if (own(COATS, c)) p.coats.push(c);
    }
    if (p.coats.includes(o.coat)) p.coat = o.coat;
    if (typeof o.hero === 'string' && own(HEROES, o.hero)) p.hero = o.hero;
    for (const k in POWERS) { const n = int(o.powers?.[k]); if (n) p.powers[k] = n; }
    if (typeof o.power === 'string' && own(p.powers, o.power)) p.power = o.power;
    p.best = { wave: int(o.best?.wave, 1e6), score: int(o.best?.score) };
    for (const m of MISSIONS) if (o.missions?.[m.id] === true) p.missions[m.id] = true;
    const w = o.weekly;
    if (w && /^\d{4}-W\d{2}$/.test(w.id)) p.weekly = { id: w.id, best: int(w.best), claimed: int(w.claimed, WEEK_TIERS.length), wave: int(w.wave, 1e6) };
    if (/^\d{4}-\d{2}-\d{2}$/.test(o.lastDay)) p.lastDay = o.lastDay;
    if (typeof o.music === 'string' && /^\w{1,20}$/.test(o.music)) p.music = o.music;
    for (const k in p.vol) if (Number.isFinite(o.vol?.[k])) p.vol[k] = int(o.vol[k], 100);
    for (const k of ['heist', 'rush', 'defence', 'versus']) p.modes[k] = int(o.modes?.[k], 1e6);
    for (const t of BEASTS) { const n = int(o.modes?.hunt?.[t], 1e5); if (n) p.modes.hunt[t] = n; }
    if (Array.isArray(o.finds)) p.finds = Object.keys(FINDS).filter(k => o.finds.includes(k));
    for (const k of ['gun', 'pet']) if (p.finds.includes(o[k]) && FINDS[o[k]][k]) p[k] = o[k];
    p.dry = int(o.dry, 999); for (const t of KINDS) { const n = int(o.met?.[t]); if (n) p.met[t] = n; }
    p.allModes = o.allModes === true || (!o.modes && p.runs > 0); // hunters from before the modes existed have them all
    p.mute = o.mute === true; p.buzz = o.buzz !== false; { const c = o.ctl || {}, n = (v, max, d) => Number.isInteger(v) && v >= 0 && v <= max ? v : d; p.ctl = { aid: n(c.aid, 3, 2), size: n(c.size, 2, 1), fix: c.fix === true }; } p.seenHelp = o.seenHelp === true; p.seenGate = o.seenGate === true;
    if (Array.isArray(o.camp)) p.camp = o.camp.slice(0, CAMP.max).filter(d => d && own(DECOS, d.k)).map(d => ({ k: d.k, x: int(d.x, CAMP.w), y: int(d.y, CAMP.h), r: int(d.r, 7) }));
    p.campT = int(o.campT, 1e14);
    p.campSeen = Array.isArray(o.campSeen) ? Object.keys(DECOS).filter(k => o.campSeen.includes(k)) : [];
    // a save from before the shop starts with coins for the waves already survived
    p.earned = own(o, 'earned') ? int(o.earned) : START_COINS + p.best.wave * 10;
    if (Array.isArray(o.bought)) p.bought = Object.keys(DECOS).filter(k => DECOS[k].price && o.bought.includes(k));
    if (Array.isArray(o.bases)) p.bases = Object.keys(BASES).filter(k => k === 'camp' || o.bases.includes(k));
    if (typeof o.base === 'string' && p.bases.includes(o.base)) p.base = o.base;
    for (const h in HEROES) { // a step 3 is either empty or paid in full
      const a = o.skills?.[h]; if (!Array.isArray(a)) continue;
      const t = [0, 1, 2, 3, 4, 5].map(i => { const n = int(a[i], nodeMax(i)); return i % 3 === 2 && n < SKILL_CAP ? 0 : n; });
      if (t.some(Boolean) && treeOk(t)) p.skills[h] = t;
    }
    if (skillSpent(p) > Math.floor(level(p.xp).level / SKILL_EVERY)) p.skills = {};
    p.stars = int(o.stars, 1e4);
    const D = o.daily, C = o.chest;
    if (D && /^\d{4}-\d{2}-\d{2}$/.test(D.day)) { p.daily.day = D.day; for (const k in BOUNTIES) { const n = int(D.n?.[k], 1e6); if (n) p.daily.n[k] = n; } p.daily.got = Array.isArray(D.got) ? [0, 1, 2].filter(i => D.got.includes(i)) : []; }
    if (C) { p.chest = { week: /^\d{4}-W\d{2}$/.test(C.week) ? C.week : '', n: int(C.n, 99), won: int(C.won, 1e5), opened: int(C.opened, 1e5) }; }
    const O = o.wanted, isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
    if (O) p.wanted = { day: isDay(O.day) ? O.day : '', streak: isDay(O.day) ? int(O.streak, 1e5) : 0, seen: isDay(O.seen) ? O.seen : '' };
    if (Array.isArray(o.friends)) p.friends = [...new Set(o.friends.filter(f => typeof f === 'string' && f.length > 0 && f.length < 200))].slice(0, 100);
    for (const d of p.camp) { // the trading post came later: move pieces off its spot
      const s = SPOTS.shop, r = s.r * (DECOS[d.k].flat ? .8 : 1) + DECOS[d.k].r, a = Math.hypot(d.x - s.x, d.y - s.y); if (a < r) d.x = clamp(Math.floor(s.x - Math.sqrt(Math.max(0, r * r - (d.y - s.y) ** 2)) - 2), 0, CAMP.w);
    }
    checkSpent(p);
    return p;
  }
  function merge(a, b) {
    const [base, other] = b.xp > a.xp ? [b, a] : [a, b];
    const p = clean(base);
    if (a.runs) { p.mute = a.mute; p.buzz = a.buzz; p.ctl = { ...a.ctl }; p.music = a.music; p.vol = { ...a.vol }; } // sound, vibration and controls belong to the phone, so the first save's stay
    for (const c of other.coats) if (!p.coats.includes(c)) p.coats.push(c);
    Object.assign(p.missions, other.missions);
    for (const k in other.powers) p.powers[k] = Math.max(p.powers[k] || 0, other.powers[k]);
    for (const k of ['wave', 'score']) p.best[k] = Math.max(p.best[k], other.best[k]);
    const x = p.weekly, y = other.weekly;
    if (x.id === y.id) for (const k of ['best', 'claimed', 'wave']) x[k] = Math.max(x[k], y[k]);
    else if (y.id > x.id) p.weekly = { ...y };
    p.runs = Math.max(p.runs, other.runs); p.kills = Math.max(p.kills, other.kills);
    p.stars = Math.max(p.stars, other.stars);
    if (other.daily.day > p.daily.day) p.daily = JSON.parse(JSON.stringify(other.daily));
    else if (other.daily.day === p.daily.day) { for (const k in other.daily.n) p.daily.n[k] = Math.max(p.daily.n[k] || 0, other.daily.n[k]); p.daily.got = [0, 1, 2].filter(i => p.daily.got.includes(i) || other.daily.got.includes(i)); }
    p.wanted = joinWanted(p.wanted, other.wanted);
    const c = p.chest, e = other.chest;
    if (c.week === e.week) c.n = Math.max(c.n, e.n); else if (e.week > c.week) { c.week = e.week; c.n = e.n; }
    c.won = Math.max(c.won, e.won); c.opened = Math.max(c.opened, e.opened);
    const m = p.modes, q = other.modes; for (const k of ['heist', 'defence', 'versus']) m[k] = Math.max(m[k], q[k]);
    m.rush = m.rush && q.rush ? Math.min(m.rush, q.rush) : m.rush || q.rush; for (const t in q.hunt) m.hunt[t] = Math.max(m.hunt[t] || 0, q.hunt[t]);
    p.allModes = p.allModes || other.allModes;
    p.finds = Object.keys(FINDS).filter(k => p.finds.includes(k) || other.finds.includes(k)); p.gun ||= other.gun; p.pet ||= other.pet; for (const t in other.met) p.met[t] = Math.max(p.met[t] || 0, other.met[t]);
    if (other.lastDay > p.lastDay) p.lastDay = other.lastDay;
    p.seenHelp = p.seenHelp || other.seenHelp; p.seenGate = p.seenGate || other.seenGate;
    p.earned = Math.max(p.earned, other.earned);
    for (const k of ['bought', 'bases']) for (const v of other[k]) if (!p[k].includes(v)) p[k].push(v);
    if (other.campT > p.campT) { p.camp = other.camp.map(d => ({ ...d })); p.campT = other.campT; p.base = other.base; } // the latest layout wins
    for (const k of other.campSeen) if (!p.campSeen.includes(k)) p.campSeen.push(k);
    checkSpent(p);
    return p;
  }

  // ---- storage ----
  const app = typeof window !== 'undefined' ? window.GC : null; // the iPhone app: ios/web-src/ios.js
  let readyNow, db = null, user = null, uid = null, synced = false, sent = '', timer = 0, writing = false;
  const ready = new Promise(done => { readyNow = done; });
  const saveDoc = () => db.doc('data/users/' + uid + '/save');
  function loadLocal() {
    try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return fresh(); }
  }
  async function flush() {
    clearTimeout(timer); timer = 0;
    if (!synced || writing) return;
    const json = JSON.stringify(M.P);
    if (json === sent) return;
    writing = true;
    let ok = false;
    try { await saveDoc().set(JSON.parse(json)); sent = json; ok = true; } catch (e) { /* next save retries */ }
    writing = false;
    if (ok && JSON.stringify(M.P) !== sent) queue();
  }
  function queue() {
    if (synced && !timer) timer = setTimeout(flush, 2000);
  }
  function save() {
    const json = JSON.stringify(M.P);
    try { localStorage.setItem(KEY, json); } catch (e) { /* private mode */ }
    app?.save(json);
    queue();
  }
  async function connect() {
    if (app) {
      app.onsaves = list => { // iCloud keeps one save per phone. Stored only after a change, or two phones would wake each other forever
        const before = JSON.stringify(M.P);
        for (const s of list) try { M.P = merge(M.P, clean(JSON.parse(s))); } catch (e) { /* a broken save adds nothing */ }
        if (JSON.stringify(M.P) === before) return;
        unlockEarned(); save(); M.onchange?.();
      };
      app.onsaves(app.saves || []);
      app.onauth = on => { M.boardOn = on; publish(); }; if (app.on) app.onauth(true); return;
    }
    try {
      const [d, u] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
      if (!d || !u) return;
      const id = await u.id();
      if (!id) return;
      db = d; user = u; uid = id; M.boardOn = true; readyNow();
    } catch (e) { return; } finally { readyNow(); }
    // Writing waits for one server read, so a stale cache can never overwrite the cloud save.
    for (let i = 0; i < 6 && !synced; i++) {
      try {
        const snap = await saveDoc().get();
        if (snap.metadata?.fromCache === false) {
          const before = JSON.stringify(M.P);
          if (snap.exists) {
            const remote = clean(JSON.parse(JSON.stringify(snap.data())));
            sent = JSON.stringify(remote);
            M.P = merge(M.P, remote);
          }
          synced = true;
          unlockEarned();
          save();
          if (JSON.stringify(M.P) !== before) M.onchange?.();
          break;
        }
      } catch (e) { /* retry */ }
      await new Promise(r => setTimeout(r, 10000));
    }
    if (synced) publish();
  }
  function init() {
    M.P = merge(M.P, loadLocal());
    unlockEarned();
    M.cloud = connect(); // not awaited: the game never waits for the network
    return Promise.resolve();
  }

  // ---- progress ----
  function unlockCoat(id) {
    if (WEEK_COAT.test(id)) weekCoat(id);
    if (!own(COATS, id) || M.P.coats.includes(id)) return false;
    M.P.coats.push(id); save();
    return true;
  }
  function unlockEarned() {
    const L = level().level, got = [];
    for (const id in COATS) if (COATS[id].level <= L && unlockCoat(id)) got.push(id);
    for (const n = starCount(L); M.P.stars < n;) { M.P.stars++; addCoins(STAR_COINS * Math.min(10, M.P.stars)); got.push('star'); }
    if (MISSIONS.every(m => M.P.missions[m.id]) && unlockCoat('slate')) got.push('slate');
    return got;
  }
  function addXp(n) {
    const from = level().level;
    M.P.xp = int(M.P.xp + (Number.isFinite(n) ? Math.max(0, n) : 0));
    unlockEarned(); save();
    return { from, to: level().level };
  }
  const points = () => Math.max(0, level().level - 1 - spent(M.P));
  function spend(stat, n = 1) {
    n = Math.min(int(n), points());
    if (!own(STATS, stat) || !n) return false;
    M.P.stats[stat] += n; save();
    return true;
  }
  const bonus = stat => { const p = M.P.stats[stat] || 0; return STATS[stat].max * p / (p + 80); };
  // ---- prestige stars, 1 every 100 levels ----
  const starCount = L => Math.floor(L / 100);
  function star(key) { // what all stars together give of one kind
    const n = starCount(level().level); let v = STARS.slice(0, n).reduce((s, q) => s + (q[key] || 0), 0);
    if (key === 'xp' || key === 'coins') v += .05 * Math.max(0, n - STARS.length);
    return v;
  }
  // ---- skill trees ----
  const tree = h => M.P.skills[h] || [0, 0, 0, 0, 0, 0];
  const skillPoints = () => Math.max(0, Math.floor(level().level / SKILL_EVERY) - skillSpent(M.P));
  const skillCost = i => i % 3 === 2 ? SKILL_CAP : 1;
  const skillOpen = (h, i) => i % 3 === 0 || tree(h)[i - 1] >= SKILL_NEED;
  function learn(h, i) {
    if (!own(SKILLS, h) || !(i >= 0 && i < 6) || !skillOpen(h, i) || tree(h)[i] >= nodeMax(i) || skillPoints() < skillCost(i)) return false;
    const a = [...tree(h)]; a[i] += skillCost(i); M.P.skills[h] = a; save(); return true;
  }
  function unlearn(h) { delete M.P.skills[h]; save(); }
  function skill(gain, h = M.P.hero) { return SKILLS[h].flat().reduce((s, n, i) => s + (n[1] === gain ? tree(h)[i] * n[2] / 100 : 0), 0); }
  const caps = (h = M.P.hero) => SKILLS[h].flat().filter((n, i) => i % 3 === 2 && tree(h)[i] >= SKILL_CAP);
  // ---- daily bounties and the weekly chest ----
  const dailyList = (day = today()) => shuffled(Object.keys(BOUNTIES), rngOf(hash(day, 'bounty'))).slice(0, 3).map((k, i) => ({ k, n: BOUNTIES[k].n[i], text: BOUNTIES[k].text.replace('{n}', BOUNTIES[k].n[i]).replace('1 bosses', '1 boss').replace('1 dangerous or cursed paths', '1 dangerous or cursed path') }));
  function pay(i) { // one finished bounty
    const D = M.P.daily, c = M.P.chest, w = week().id; D.got.push(i);
    if (c.week !== w) { c.week = w; c.n = 0; }
    if (++c.n === CHEST_NEED) c.won++;
    addCoins(BOUNTY_COINS); addXp(bountyXp());
  }
  const bountyXp = () => Math.round(level().need * .15), chestXp = () => Math.round(level().need * .6);
  function daily() { // today's list with progress. A bounty finished yesterday but not collected is paid now
    const D = M.P.daily, day = today();
    if (D.day !== day) {
      if (D.day && D.day < day) dailyList(D.day).forEach((b, i) => { if ((D.n[b.k] || 0) >= b.n && !D.got.includes(i)) pay(i); });
      M.P.daily = { day, n: {}, got: [] }; save();
    }
    return dailyList().map((b, i) => { const have = Math.min(b.n, M.P.daily.n[b.k] || 0); return { ...b, have, done: have >= b.n, got: M.P.daily.got.includes(i) }; });
  }
  function collect(i) { const b = daily()[i]; if (!b || !b.done || b.got) return false; pay(i); save(); return { coins: BOUNTY_COINS }; }
  const chest = () => { const c = M.P.chest, same = c.week === week().id; return { n: same ? Math.min(c.n, CHEST_NEED) : 0, ready: Math.max(0, c.won - c.opened) }; };
  function openChest() {
    if (!chest().ready) return null;
    const xp = chestXp(), left = Object.keys(DECOS).filter(k => DECOS[k].price && !M.P.bought.includes(k)).sort((a, b) => DECOS[a].price - DECOS[b].price), k = left[0] || '';
    M.P.chest.opened++; addCoins(CHEST_COINS + (k ? DECOS[k].price : 0)); // the piece is a gift: its price is paid back
    if (k) { M.P.bought.push(k); if (!M.P.campSeen.includes(k)) M.P.campSeen.push(k); }
    addXp(xp); return { coins: CHEST_COINS, xp, deco: k };
  }
  function tally(t) { // counts one run, returns the bounties it finished
    const before = daily(), n = M.P.daily.n;
    for (const k in BOUNTIES) { const v = int(t[k], 1e6); if (v) n[k] = BOUNTIES[k].one ? Math.max(n[k] || 0, v) : (n[k] || 0) + v; }
    return daily().filter((b, i) => b.done && !before[i].done).map(b => b.text);
  }
  // ---- the outlaw of the day ----
  const dayNo = s => s ? Date.parse(s) / 864e5 : -1e6;
  function joinWanted(a, b) { // two phones: days in a row add up when one run of days continues the other
    const [x, y] = dayNo(b.day) > dayNo(a.day) ? [b, a] : [a, b], start = w => dayNo(w.day) - w.streak + 1;
    const on = y.streak && dayNo(y.day) >= start(x) - 1;
    return { day: x.day, streak: on ? dayNo(x.day) - Math.min(start(x), start(y)) + 1 : x.streak, seen: a.seen > b.seen ? a.seen : b.seen };
  }
  function wanted() { // today's outlaw. streak = days in a row, today included once caught
    const day = today(), r = rngOf(hash(day, 'wanted')), w = M.P.wanted, ago = dayNo(day) - dayNo(w.day), W = WANTED;
    const got = ago <= 0 && ago >= -1; // -1: caught, then flown west over the date line
    const streak = got ? w.streak : ago === 1 ? w.streak + 1 : 1;
    return { name: pickOf(W.first, r) + ' ' + pickOf(W.last, r), t: pickOf(W.types, r), el: 1 + Math.floor(r() * 4), got, streak, seen: w.seen === day,
      coins: W.coins + W.step * (Math.min(streak, W.days) - 1), xp: Math.round(level().need * W.xp) };
  }
  function seeWanted() { M.P.wanted.seen = today(); save(); }
  function catchWanted() { // pays once a day
    const w = wanted(); if (w.got) return null;
    M.P.wanted.day = today(); M.P.wanted.streak = w.streak; addCoins(w.coins); save();
    return w;
  }
  // ---- vibration: the iPhone app has its own, an Android browser gets a pattern in ms ----
  const BUZZ = { shot: 9, hit: 55, boss: [90, 50, 90, 50, 200], win: [30, 60, 70] };
  const canBuzz = () => !!(app?.buzz || (!app && typeof navigator !== 'undefined' && navigator.vibrate));
  let buzzAt = 0;
  function buzz(kind) {
    const now = Date.now();
    if (!M.P.buzz || !canBuzz() || (kind === 'shot' && now < buzzAt)) return;
    buzzAt = now + (kind === 'shot' ? 140 : 450); // about 7 shots a second, and none on top of a stronger one
    if (app) app.buzz(kind); else navigator.vibrate(BUZZ[kind]);
  }
  // Bonuses from the camp. Only one of each decoration counts, so filling the base with one piece gains nothing.
  function gifts() {
    const out = {}; for (const k in GIVES) out[k] = 0;
    for (const k of new Set(M.P.camp.map(o => o.k))) { const [g, n] = DECOS[k].give; out[g] += n / 100; }
    return out;
  }
  function refund() { for (const k in STATS) M.P.stats[k] = 0; save(); }
  // coins are never stored: what was earned minus the price of everything owned, so two phones cannot copy them
  const coins = () => Math.max(0, M.P.earned - M.P.bought.reduce((s, k) => s + DECOS[k].price, 0) - M.P.bases.reduce((s, k) => s + BASES[k].price, 0));
  const addCoins = n => { M.P.earned = int(M.P.earned + Math.max(0, n)); };
  function buy(kind, id) {
    const all = kind === 'base' ? BASES : DECOS, list = kind === 'base' ? M.P.bases : M.P.bought;
    if (!own(all, id) || !all[id].price || list.includes(id) || coins() < all[id].price) return false;
    list.push(id); if (kind !== 'base' && !M.P.campSeen.includes(id)) M.P.campSeen.push(id); save();
    return true;
  }
  function setBase(id) { if (!M.P.bases.includes(id)) return false; M.P.base = id; M.P.campT = Date.now(); save(); return true; }
  const powerLevel = id => M.P.powers[id] || 0;
  function beatBoss(type) {
    const id = BOSSES[type]?.power;
    if (!id) return null;
    const first = !M.P.powers[id];
    M.P.powers[id] = powerLevel(id) + 1;
    if (!M.P.power) M.P.power = id;
    save();
    return { id, first };
  }
  // ---- rare finds ----
  // one roll for a fallen elite, boss or outlaw. Returns the id of a new find, or ''
  function find(from, rng = Math.random) {
    const P = M.P, left = Object.keys(FINDS).filter(k => !P.finds.includes(k)), F = FIND_ODDS;
    if (!left.length || rng() >= F[from] * (1 + F.dry * Math.min(F.dryMax, P.dry)) * (1 - F.had * P.finds.length)) return '';
    const id = pickOf(left, rng), slot = FINDS[id].gun ? 'gun' : 'pet'; P.finds.push(id); P.dry = 0; P[slot] ||= id; save();
    return id;
  }
  function carry(id) { // takes it along on every run, or puts it back
    if (!M.P.finds.includes(id)) return false; const slot = FINDS[id].gun ? 'gun' : 'pet'; M.P[slot] = M.P[slot] === id ? '' : id; save(); return true;
  }
  // the next thing that a higher level brings, and how far the hunter is between the last one and it
  function nextUp() {
    const P = M.P, L = level(), all = [[1, '', '']]; // [level, what, picture]
    for (const k in HEROES) all.push([HEROES[k].level, HEROES[k].name + ' joins you', 'hero:' + k]);
    if (!P.allModes) for (const k in MODES) if (k !== 'versus' || Net.on) all.push([MODES[k].level, MODES[k].name + ' opens', 'mode:' + k]);
    for (const k in COATS) if (COATS[k].level) all.push([COATS[k].level, COATS[k].name + ' coat', 'coat:' + k]);
    for (const k in DECOS) if (DECOS[k].need?.level) all.push([DECOS[k].need.level, DECOS[k].name + ' in the shop', 'deco:' + k]);
    const s = Math.floor(L.level / 100) + 1; all.push([(s - 1) * 100, '', ''], [s * 100, 'Star: ' + (STARS[s - 1]?.name || 'more XP and coins'), 'star']);
    const to = all.filter(a => a[0] > L.level).sort((a, b) => a[0] - b[0])[0], from = Math.max(...all.map(a => a[0]).filter(l => l <= L.level)); // equal levels keep the order above
    let done = L.into, left = -L.into; for (let l = from; l < L.level; l++) done += need(l); for (let l = L.level; l < to[0]; l++) left += need(l);
    return { level: to[0], name: to[1], pic: to[2], left: Math.ceil(left), frac: done / (done + left) };
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const modeOpen = id => M.P.allModes || level().level >= MODES[id].level;
  function finishRun({ mode, mid, wave, score, kills, xp, won, bounty, time = 0, loot = 0, tally: seen = {}, met = {} } = {}) {
    const P = M.P, run = int(xp);
    wave = int(wave, 1e6); score = int(score);
    const from = level(Math.max(0, P.xp - run)).level;
    const had = P.coats.length;
    let dailyBonus = 0, newBest = false, missionXp = 0, weeklyXp = 0, coat = null, extraCoins = 0;
    P.dry++; for (const t of KINDS) if (met[t]) P.met[t] = int((P.met[t] || 0) + met[t]);
    P.runs++; P.kills = int(P.kills + int(kills));
    const wage = Math.round((RUN_COINS(wave, int(kills)) + int(bounty, 3000)) * (1 + BASES[P.base].bonus + gifts().coins + star('coins')));
    if (P.lastDay !== today()) { P.lastDay = today(); dailyBonus = run; extraCoins += wage; }
    if (mode === 'endless') {
      newBest = score > P.best.score || wave > P.best.wave;
      P.best = { wave: Math.max(wave, P.best.wave), score: Math.max(score, P.best.score) };
    }
    const Q = P.modes, up = (k, v) => { if (v > Q[k]) { Q[k] = v; newBest = true; } }; let firstTrophy = false;
    if (mode === 'heist' && won) up('heist', int(loot));
    if (mode === 'defence') up('defence', wave);
    if (mode === 'versus' && won) Q.versus++;
    if (mode === 'rush' && won && (!Q.rush || time < Q.rush)) { Q.rush = Math.max(1, int(time)); newBest = true; }
    if (mode === 'hunt' && won) { firstTrophy = !Q.hunt[mid]; Q.hunt[mid] = (Q.hunt[mid] || 0) + 1; }
    if (mode === 'mission' && won) {
      const m = MISSIONS.find(q => q.id === mid);
      if (m && !P.missions[m.id]) { P.missions[m.id] = true; missionXp = m.xp; extraCoins += MISSION_COINS; }
    }
    if (mode === 'weekly') {
      const w = week();
      if (P.weekly.id !== w.id) P.weekly = { id: w.id, best: 0, claimed: 0, wave: 0 };
      if (score > P.weekly.best) { newBest = true; P.weekly.best = score; P.weekly.wave = wave; }
      while (P.weekly.claimed < WEEK_TIERS.length && P.weekly.best >= WEEK_TIERS[P.weekly.claimed]) {
        if (P.weekly.claimed === 0 && unlockCoat(w.coat)) coat = w.coat;
        extraCoins += WEEK_COINS;
        weeklyXp += WEEK_XP[P.weekly.claimed++];
      }
    }
    const extra = dailyBonus + missionXp + weeklyXp + (newBest ? NEW_BEST_XP : 0);
    addCoins(wage + extraCoins); addXp(extra);
    const bounties = tally({ ...seen, kills, wave: ['heist', 'rush', 'hunt'].includes(mode) ? 0 : wave, runs: 1 }); save();
    coat = coat || P.coats[had] || null;
    if (newBest || level().level > from) publish();
    return { xpTotal: run + extra, from, to: level().level, dailyBonus, newBest, coat, missionXp, weeklyXp, firstTrophy, coins: wage + extraCoins, bounties, stars: starCount(level().level) - starCount(from) };
  }

  // ---- leaderboard ----
  async function publish() {
    if (app) {
      const P = M.P, mine = P.weekly.id === week().id ? P.weekly : { best: 0, wave: 0 };
      return app.publish({ week: [mine.best, mine.wave], wave: [P.best.wave, P.best.score], level: [level().level, P.best.wave], ...(P.modes.rush ? { rush: [P.modes.rush, level().level] } : {}) });
    }
    if (!db) return;
    try {
      const ref = db.doc('scores/' + uid);
      const snap = await ref.get();
      const old = snap.exists ? JSON.parse(JSON.stringify(snap.data())) : {};
      const w = week().id, P = M.P, same = old.w === w;
      const mine = P.weekly.id === w ? P.weekly.best : 0;
      const better = mine > (same ? int(old.s) : 0);
      const lv = level().level;
      if (!better && !(P.best.wave > int(old.bw)) && !(P.best.score > int(old.bs)) && !(lv > int(old.lv)) && !(P.modes.rush && !(int(old.rt) && int(old.rt) <= P.modes.rush))) return;
      await ref.set({ w, s: better ? mine : same ? int(old.s) : 0, sw: better ? P.weekly.wave : same ? int(old.sw) : 0,
        bw: Math.max(P.best.wave, int(old.bw, 1e6)), bs: Math.max(P.best.score, int(old.bs)), lv: Math.max(lv, int(old.lv, 1e6)), rt: Math.min(P.modes.rush || 1e9, int(old.rt) || 1e9) % 1e9, t: Date.now() });
      rowsAt = 0;
    } catch (e) { /* leaderboard is optional */ }
  }
  let rows = [], rowsAt = 0;
  const BOARDS = {
    week: { pick: v => v.w === week().id && int(v.s) > 0 && [int(v.s), int(v.sw, 1e6)] },
    wave: { pick: v => int(v.bw, 1e6) > 0 && [int(v.bw, 1e6), int(v.bs)] },
    level: { pick: v => int(v.lv, 1e6) > 0 && [int(v.lv, 1e6), int(v.bw, 1e6)] },
    rush: { pick: v => int(v.rt) > 0 && [int(v.rt), int(v.lv, 1e6)], up: 1 }, // the shortest time is first
  };
  // One page of a board: { rows: [{ id, name, rank, a, b, me, friend }], pages, mine }. Friends = me and everyone with a star.
  async function board(kind = 'week', friends = false, page = 0, per = 8) {
    if (app) return app.board(kind, friends, page, per);
    if (!db) return { rows: [], pages: 0, page: 0 };
    if (Date.now() - rowsAt > 30000) { const res = await db.collection('scores').get(); rows = res.docs.map(d => ({ id: d.id, v: d.data() || {} })); rowsAt = Date.now(); }
    const all = rows.map(r => ({ id: r.id, k: BOARDS[kind].pick(r.v) })).filter(r => r.k && (!friends || r.id === uid || M.P.friends.includes(r.id)))
      .sort((x, y) => (y.k[0] - x.k[0]) * (BOARDS[kind].up ? -1 : 1) || y.k[1] - x.k[1] || (x.id < y.id ? -1 : 1));
    const pages = Math.ceil(all.length / per), at = clamp(page, 0, Math.max(0, pages - 1)), part = all.slice(at * per, at * per + per), names = await namesOf(part.map(r => r.id));
    return { pages, page: at, mine: all.findIndex(r => r.id === uid) + 1, rows: part.map((r, i) => ({ id: r.id, name: names[r.id] || 'Hunter', rank: at * per + i + 1, a: r.k[0], b: r.k[1], me: r.id === uid, friend: M.P.friends.includes(r.id) })) };
  }
  async function namesOf(ids) {
    const out = {}; if (!ids.length) return out;
    try { const got = await user.profiles(ids); for (const id of ids) out[id] = String(got?.[id]?.name || ''); } catch (e) { /* names are optional */ }
    return out;
  }
  function friend(id) { // adds or removes, returns the new state
    if (typeof id !== 'string' || !id || id === uid) return false;
    const F = M.P.friends, i = F.indexOf(id); if (i < 0) { if (F.length >= 100) return false; F.push(id); } else F.splice(i, 1);
    save(); return i < 0;
  }
  async function findPeople(q) { // people this game is shared with
    if (!user) return [];
    try { return (await user.search(q) || []).filter(h => h.id && h.id !== uid).slice(0, 6).map(h => ({ id: h.id, name: String(h.name || 'Hunter'), friend: M.P.friends.includes(h.id) })); } catch (e) { return []; }
  }

  // the board can be opened before the sign-in check has an answer. 10 s is the longest wait
  const cloudReady = () => app ? app.ready() : db ? Promise.resolve() : Promise.race([ready, new Promise(done => setTimeout(done, 10000))]);
  const M = { P: fresh(), cloudReady, need, level, rank, points, spend, bonus, refund, addXp, powerLevel, beatBoss, COATS, unlockCoat,
    save, init, onchange: null, cloud: null, MISSIONS, WEEK_XP, coins, gifts, addCoins, buy, setBase, nextUp, find, carry, KINDS, missionOpen, modeOpen, week, finishRun, board, namesOf, friend, findPeople, boardOn: false,
    star, starCount, tree, skill, skillPoints, skillOpen, skillCost, nodeMax, learn, unlearn, caps, daily, collect, chest, openChest, bountyXp, chestXp, wanted, seeWanted, catchWanted, buzz, canBuzz };
  M.P = loadLocal();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  return M;
})();
