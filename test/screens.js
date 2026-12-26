// Every screen in the real game, plus an overflow and tap size check. node test/screens.js <outdir> [WxH,...] [names]
const serve = require('./serve.js'), { chromium } = require('playwright'), out = process.argv[2], sizes = (process.argv[3] || '844x390').split(',').map(s => s.split('x').map(Number)), only = process.argv[4]?.split(',');
require('fs').mkdirSync(out, { recursive: true });
const run = { mode: 'mission', mid: 'm3', won: true, wave: 14, score: 128450, kills: 512, xpTotal: 4210, coins: 283, from: 380, to: 386, stars: 1, bounties: ['Survive 8 waves in one run'], dailyBonus: 900, newBest: true, coat: 'rust', missionXp: 550, weeklyXp: 300 };
const shots = {
  title: () => UI.show('title'), camp: () => UI.show('menu'), drawer: () => { const l = Meta.daily(); Meta.P.daily.n = { [l[0].k]: 999 }; document.querySelector('#cMenu').click(); }, shut: () => UI.camp({ open: false }),
  near: () => { UI.camp({ near: 'tent' }); }, deco: () => { Meta.P.camp = Object.keys(DECOS).map((k, i) => ({ k, x: 170 + i % 7 * 110, y: 220 + (i / 7 | 0) * 80, r: 0 })); UI.camp({ near: '' }); Hub.setEdit(true); }, hold: () => Hub.take('lantern'),
  hunter: () => { Hub.drop(); Hub.setEdit(false); UI.show('hunter'); }, tree: () => UI.show('tree'), stars: () => UI.show('stars'), bounty: () => { const l = Meta.daily(); Meta.P.daily.n = { [l[0].k]: 999, [l[1].k]: 1 }; Meta.P.chest = { week: Meta.week().id, n: 10, won: 1, opened: 0 }; UI.show('bounty'); }, chest: () => document.querySelector('[data-act=chest]').click(),
  board: () => UI.show('board'), found: () => { Meta.findPeople = async () => [{ id: 'a', name: 'Sam Longname-Withmore', friend: true }, { id: 'b', name: 'Kit', friend: false }]; document.getElementById('who').value = 'sam'; document.querySelector('[data-act=find]').click(); },
  missions: () => UI.show('missions'), brief: () => UI.show('brief', { mid: 'm6' }), brief1: () => UI.show('brief', { mid: 'm1' }), weekly: () => UI.show('weekly'),
  crew: () => { Net.available = async () => true; UI.show('crew'); },
  crewin: () => { Net.on = Net.host = true; Net.code = 'KWMR'; Net.peers = () => [{ name: '<img src=x>Sam', level: 12, hero: 'vex' }, { name: 'Kit', level: 1200, hero: 'tock' }]; UI.show('crew'); },
  crewoff: () => { Net.on = Net.host = false; Net.available = async () => false; UI.show('crew'); },
  help: () => UI.show('help'),
  settings: () => { Meta.P.mute = false; UI.show('menu'); UI.show('settings'); }, setoff: () => document.querySelector('#sOn').click(), seton: () => document.querySelector('[data-act=music]').click(),
  modes: () => { Meta.P.modes = { heist: 1240, rush: 287, hunt: { 30: 2, 31: 1 }, defence: 17, versus: 4 }; Meta.modeOpen = () => true; UI.show('modes'); },
  modeslock: () => { Meta.P.modes = { heist: 0, rush: 0, hunt: {}, defence: 0, versus: 0 }; Meta.modeOpen = k => MODES[k].level < 3; UI.show('modes'); },
  credits: () => { UI.show('settings'); document.querySelector('[data-arg=credits]').click(); },
  hunt: () => { Meta.P.modes = { hunt: { 30: 2, 31: 1, 33: 12 } }; Meta.P.camp.push({ k: 'maw', x: 500, y: 400, r: 0 }); UI.show('hunt'); },
  boardrush: () => { UI.show('board'); document.querySelector('[data-arg=rush]').click(); },
  shop: () => { UI.show('shop'); }, shoprich: () => { Meta.addCoins(9500); UI.show('shop', { deco: 'bike' }); }, shoplv: () => UI.show('shop', { deco: 'statue' }),
  shopbase: () => document.querySelector('[data-act=tab][data-arg=base]').click(), shopneon: () => document.querySelector('[data-arg=market]').click(), shopkeep: () => document.querySelector('[data-arg=keep]').click(),
  hud: () => { UI.show('menu'); Core.start({ mode: 'endless', seed: 7 }); const R = Core.debug.R; R.s = 3; Core.debug.me.hp = Core.debug.me.max = 1e5; Object.assign(R.perks, { dmg: 2, leech: 1, drone: 1, speed: 3 }); Meta.P.power = 'ram'; },
  boss: () => { const h = UI.hud; window.__h = h; UI.pick([]); UI.show(''); UI.hud({ hp: 24, max: 130, shield: 1, level: 1234, frac: .4, wave: 14, label: 'Wave 14', sub: 'Rustfall, 12 enemies left', weapon: 'rocket', el: 'fire', score: 128450, boss: { name: 'The Tollkeeper', frac: .6 }, crew: [{ name: '<b>Averylongplayername', hp: .7 }, { name: 'Sam', hp: .2 }, { name: 'Kit', hp: 0, down: 1 }] }); UI.banner('The Tollkeeper', 'District boss'); UI.toast('Dash is ready'); Core.pause && (UI.hud = () => {}); },
  hudheist: () => play({ mode: 'heist', label: 'Room 3', sub: '4 left', meter: { frac: .7, text: 'Alarm 3', hot: true }, loot: 1240 }),
  hudbuild: () => play({ mode: 'defence', label: 'Wave 7', sub: 'Next wave in 12 s', scrap: 45, build: [{ id: 'gun', name: 'Turret', cost: 130, can: false }, { id: 'spikes', name: 'Spikes', cost: 15, can: true }, { id: 'frost', name: 'Frost', cost: 20, can: true }], meter: { frac: .8, text: 'Stash' } }),
  hudbuildboss: () => play({ mode: 'defence', scrap: 1245, boss: { name: 'The Tollkeeper', frac: .6 }, build: [{ id: 'gun', name: 'Turret', cost: 30, can: true }, { id: 'spikes', name: 'Spikes', cost: 15, can: true }, { id: 'frost', name: 'Frost', cost: 20, can: true }] }),
  hudversus: () => play({ mode: 'versus', rivals: [{ name: '<b>Averylongplayername', wave: 14, hp: .7 }, { name: 'Sam', wave: 9, hp: .2 }, { name: 'Kit', wave: 6, hp: 0, out: true }] }),
  pick2: () => { UI.pick([['fire', 'element', 'Ember core', 'Hits set enemies burning.'], ['shotgun', 'weapon', 'Shotgun', '6 pellets at close range.'], ['boom', 'perk', 'Dead or alive', 'Your kills explode']].map(([id, kind, title, text]) => ({ id, kind, title, text })), () => {}, { title: 'Choose 1', sub: 'Repeater' }); },
  pick: () => { UI.pick([{ kind: 'weapon', id: 'rocket', title: 'Rockets', text: 'Slow shots that explode.', tag: 'New weapon' }, { kind: 'element', id: 'void', title: 'Void core', text: 'Hits drag nearby enemies in.', tag: 'Makes Singularity Rockets' }, { kind: 'perk', id: 'multi', title: 'Split barrel', text: '+1 projectile, each hits 12% softer', rare: 1, tag: 'Rare' }], () => {}, { title: 'Pick an upgrade', sub: 'Wave 14 cleared' }); },
  pick4: () => { UI.pick([['blade', 'weapon', 'Throwing Blade', 'Flies out, comes back and cuts both ways.'], ['fire', 'element', 'Hailstone Cannon', 'Hits set enemies burning.'], ['boom', 'perk', 'Dead or alive', 'Your kills explode'], ['swarm', 'weapon', 'Hornets', '3 small rockets that chase enemies.']].map(([id, kind, title, text]) => ({ id, kind, title, text, tag: kind === 'weapon' ? 'Fuses with your ember core' : '' })), () => {}, { title: 'Choose 1', sub: 'Repeater', reroll: 2 }); },
  path: () => { UI.pick(['road', 'cursed', 'elite'].map(id => ({ kind: 'path', id, title: PATHS[id].name, text: PATHS[id].text, tag: id === 'cursed' ? CURSES.frail.text : PATHS[id].tag })), () => {}, { title: 'Choose your path', sub: 'Boss in 2 waves' }); },
  path2: () => { UI.pick(['treasure', 'stampede', 'rest'].map(id => ({ kind: 'path', id, title: PATHS[id].name, text: PATHS[id].text, tag: PATHS[id].tag })), () => {}, { title: 'Choose your path', sub: 'Boss in 2 waves' }); },
  path3: () => { UI.pick(['road', 'cursed', 'treasure'].map(id => ({ kind: 'path', id, title: PATHS[id].name, text: PATHS[id].text, tag: id === 'cursed' ? 'You do 12% less damage' : PATHS[id].tag })), () => {}, { title: 'Choose your path', sub: 'Boss in 4 waves' }); },
  wait: () => UI.waitCrew('Waiting for Sam'), pause: () => UI.show('pause'), pauseset: () => document.querySelector('[data-arg=settings]').click(), end: r => UI.show('end', r), lost: () => UI.show('end', { mode: 'endless', wave: 6, score: 1450, kills: 51, xpTotal: 210, coins: 36, from: 1, to: 2 }),
  // the whole way from a first trophy to the piece in hand, back in the camp
  endhunt: () => { Core.quit(); Core.quit(); Meta.P.modes.hunt = { 31: 1 }; Meta.P.camp = []; UI.show('end', { mode: 'hunt', mid: '31', beast: 31, won: true, firstTrophy: true, wave: 1, score: 28450, kills: 312, xpTotal: 1210, coins: 283, from: 262, to: 264 }); },
  placeit: () => { document.querySelector('[data-act=put]').click(); if (Hub.hold?.k !== 'moss') throw Error('trophy not in hand'); },
  ...Object.fromEntries(Object.entries({ endheist: { mode: 'heist', won: true, loot: 1240, lost: 0, rooms: 5, newBest: true }, endcaught: { mode: 'heist', loot: 310, lost: 930, rooms: 3 }, endrush: { mode: 'rush', won: true, time: 287, beaten: 5, bestTime: 251 }, endrushlost: { mode: 'rush', time: 0, beaten: 3, bestTime: 0 },
    endhuntlost: { mode: 'hunt', mid: '34', beast: 34 }, enddefence: { mode: 'defence', wave: 17, newBest: true }, endversus: { mode: 'versus', won: true, place: 1, rivals: ['Sam', 'Kit', '<i>Averylongplayername'] }, endversuslost: { mode: 'versus', place: 3, rivals: ['Sam', 'Kit'] } })
    .map(([n, d]) => [n, `UI.show('end', ${JSON.stringify({ wave: 14, score: 28450, kills: 312, xpTotal: 1210, coins: 283, from: 262, to: 264, ...d })})`])),
};
(async () => {
  const s = await serve(), b = await chromium.launch({ args: serve.args }); let bad = 0;
  await Promise.all(sizes.map(async ([w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
    p.on('pageerror', e => { bad++; console.log('ERR', e.stack.slice(0, 300)); }); p.on('console', m => m.type() === 'warning' && !/GL|THREE|gpu/i.test(m.text()) && console.log('warn', m.text().slice(0, 200)));
    await p.goto(s.url); await p.evaluate(() => { View3.locked = true; Sfx.CREDITS ||= Array.from({ length: 24 }, (_, i) => `Sound ${i + 1} by Somebody, CC0`); Sfx.STYLES ||= { planet: { name: 'Planet', text: 'Each planet has its own tune.' }, synth: { name: 'Synthwave', text: 'Neon bass and big drums.' }, western: { name: 'Western', text: 'Twang, whistles and a slow gallop.' }, chip: { name: 'Chiptune', text: 'Beeps from an old handheld.' }, rock: { name: 'Rock', text: 'Loud guitars.' }, calm: { name: 'Calm', text: 'Soft pads. No drums.' } };
      window.play = o => { UI.show(''); __h({ hp: 84, max: 130, level: 264, frac: .4, wave: 14, label: 'Wave 14', sub: 'Rustfall', weapon: 'rocket', el: 'fire', score: 28450, power: 'ram', ...o }); }; }); await p.waitForTimeout(900);
    await p.evaluate(() => { Meta.P.seenHelp = Meta.P.seenGate = true; Meta.addXp(9e5); Object.assign(Meta.P.powers, { ram: 3, toll: 1 }); Meta.P.power = 'ram'; Meta.P.missions = { m1: true, m2: true }; Meta.P.best.wave = 31; Meta.spend('dmg', 120); Hub.fresh(); Meta.cloudReady = async () => {}; Meta.board = async (k, fr, pg, per = 8) => { Meta.boardOn = true; return { pages: 3, page: 0, mine: 4, rows: Array.from({ length: per }, (_, i) => ({ id: 'u' + i, name: '<i>Player number ' + i, rank: i + 1, a: k === 'week' ? 90000 - i * 700 : 1200 - i, b: 128450, me: i === 3, friend: i === 1 })) }; }; for (const i of [0, 0, 0, 0, 1, 1, 1, 2, 3]) Meta.learn('vex', i); });
    for (const [n, f] of Object.entries(shots)) {
      await p.evaluate(f, run).catch(e => { bad++; console.log(n, 'FAIL', e.message.slice(0, 300)); }); await p.waitForTimeout(n === 'hud' ? 5000 : n.startsWith('end') ? 2200 : 900);
      if (only && !only.includes(n)) continue;
      await p.screenshot({ path: `${out}/${n}-${w}.png` });
      const issues = await p.evaluate(() => { const o = [], S = document.getElementById('stage').getBoundingClientRect();
        for (const e of document.querySelectorAll('#scr *, #hud *')) { if (e.closest('svg, .scroll *, .foot .build') || e.matches('.paper, .heard') || !e.offsetParent && e.tagName !== 'BUTTON' || e.tagName === 'H1') continue; const r = e.getBoundingClientRect(); if (!r.width) continue;
          const id = e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 24) + '"';
          if (r.left < -1 || r.top < -1 || r.right > S.right + 1 || r.bottom > S.bottom + 1) o.push('outside ' + id);
          if (!e.classList.contains('cut') && !e.querySelector(':scope > .badge, :scope > .paper') && !/bar|I/.test(e.className + e.tagName) && (e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 2) && e.clientHeight && getComputedStyle(e).display !== 'inline') o.push(`overflow ${id} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
          if (e.classList.contains('cut') && e.scrollWidth > e.clientWidth + 1) o.push('cut ' + id);
          if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) o.push(`small ${id} ${r.width | 0}x${r.height | 0}`);
          if (e.querySelector(':scope > .paper')) for (const q of e.children) if (!q.matches('.paper') && (q.offsetTop + q.offsetHeight > e.clientHeight - 9 || q.offsetLeft < 6 || q.offsetLeft + q.offsetWidth > e.clientWidth - 6)) o.push('over the torn edge ' + q.className + ' ' + q.textContent.slice(0, 30));
          if (parseFloat(getComputedStyle(e).fontSize) < 13) o.push('tiny ' + id); }
        return [...new Set(o)]; });
      if (issues.length) { bad++; console.log(n, w, issues.join('\n   ')); }
    }
  }));
  await b.close(); s.close(); console.log(bad ? 'problems: ' + bad : 'ok');
})();
