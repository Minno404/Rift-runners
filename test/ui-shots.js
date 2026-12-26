// node test/ui-shots.js <outdir>: screenshots of every screen plus an overflow and tap size check
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const out = process.argv[2], root = path.join(__dirname, '..');
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f); if (f.endsWith('index.html')) b = String(b).replace('<script src="ui.js">', '<script src="test/ui-stub.js"></script><script src="ui.js">');
  r.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(b); }).listen(0);
const cards = [{ kind: 'weapon', id: 'rocket', title: 'Rockets', text: 'Slow shots that explode.', tag: 'New weapon' }, { kind: 'element', id: 'void', title: 'Void core', text: 'Hits drag nearby enemies in.', tag: 'Makes Singularity Rockets' }, { kind: 'perk', id: 'multi', title: 'Split barrel', text: '+1 projectile, each hits 12% softer', rare: 1, tag: 'Rare' }];
const hud = { hp: 24, max: 130, shield: 1, level: 1234, frac: .4, wave: 14, label: 'Wave 14', sub: 'Rustfall, 12 enemies left', weapon: 'rocket', el: 'fire', score: 128450, boss: { name: 'The Tollkeeper', frac: .6 }, crew: [{ name: '<b>Averylongplayername', hp: .7 }, { name: 'Sam', hp: .2 }, { name: 'Kit', hp: 0, down: 1 }] };
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [w, h] of [[640, 330], [844, 390], [1280, 640]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => { bad++; console.log('ERR', e.message); }); p.on('console', m => m.type() === 'warning' && console.log('warn', m.text()));
    await p.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500);
    await p.evaluate(() => { try { Meta.P.xp = 900000; Meta.P.powers = { ram: 3, toll: 1 }; Meta.P.power = 'ram'; Meta.P.missions = { m1: true }; Meta.P.best.wave = 31; Meta.spend('dmg', 120); Meta.board = async () => Array.from({ length: 8 }, (_, i) => ({ name: '<i>Player number ' + i, score: 9000 - i * 700, wave: 9, me: i === 3 })); } catch (e) { console.warn(e.message); } });
    const run = { mode: 'mission', mid: 'm3', won: true, wave: 14, score: 128450, kills: 512, xpTotal: 4210, from: 380, to: 386, dailyBonus: 900, newBest: true, coat: 'rust', missionXp: 550, weeklyXp: 300 };
    const shots = { menu: () => UI.show('menu'), hunter: () => UI.show('hunter'), missions: () => UI.show('missions'), brief: () => UI.show('brief', { mid: 'm6' }), weekly: () => UI.show('weekly'),
      crew: () => { Net.available = async () => true; UI.show('crew'); }, crewoff: () => { Net.available = async () => false; UI.show('crew'); },
      crewin: () => { Net.available = async () => true; Net.on = Net.host = true; Net.code = 'KWMR'; Net.peers = () => [{ name: '<img src=x>Sam', level: 12, hero: 'vex' }, { name: 'Kit', level: 1200, hero: 'tock' }, { name: 'Jo', level: 2, hero: 'vex' }]; UI.show('crew'); },
      help: () => { Net.on = false; UI.show('help'); }, helpfirst: () => UI.show('help', { next: 'endless' }), end: r => UI.show('end', r), hud: () => { UI.show(''); UI.hud(window.HUD); UI.banner('The Tollkeeper', 'District boss'); UI.toast('Dash is ready'); },
      pause: () => UI.show('pause'), pick: () => { UI.pick(window.CARDS, () => {}, { title: 'Pick an upgrade', sub: 'Wave 14 cleared' }); }, wait: () => UI.waitCrew('Waiting for Sam') };
    await p.evaluate(([H, C]) => { window.HUD = H; window.CARDS = C; }, [hud, cards]);
    for (const [n, f] of Object.entries(shots)) {
      await p.evaluate(f, run); await p.waitForTimeout(n === 'end' ? 1800 : 400);
      await p.screenshot({ path: `${out}/${n}-${w}.png` });
      const issues = await p.evaluate(() => { const o = [], S = document.getElementById('stage').getBoundingClientRect();
        for (const e of document.querySelectorAll('#scr *, #hud *')) { if (e.closest('svg') || !e.offsetParent && e.tagName !== 'BUTTON' || e.tagName === 'H1') continue; const r = e.getBoundingClientRect(); if (!r.width) continue;
          const id = e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 24) + '"';
          if (r.left < -1 || r.top < -1 || r.right > S.right + 1 || r.bottom > S.bottom + 1) o.push('outside ' + id);
          if (!e.classList.contains('cut') && !/bar|I/.test(e.className + e.tagName) && (e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 2) && e.clientHeight && getComputedStyle(e).display !== 'inline') o.push(`overflow ${id} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
          if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) o.push(`small ${id} ${r.width | 0}x${r.height | 0}`);
          if (parseFloat(getComputedStyle(e).fontSize) < 13) o.push('tiny ' + id); }
        return [...new Set(o)]; });
      if (issues.length) { bad++; console.log(n, w, issues.join('\n   ')); }
    }
    // behaviour: keys pick once, menu buttons reach Core
    const got = await p.evaluate(async () => { const g = []; UI.pick(window.CARDS, i => g.push(i)); await new Promise(r => setTimeout(r, 350)); for (const k of ['2', '1']) dispatchEvent(new KeyboardEvent('keydown', { key: k })); return g.join(); });
    if (got !== '1') { bad++; console.log('pick keys', got); }
    await p.evaluate(() => { window.CALLS = []; Core.start = o => CALLS.push(o); Meta.P.seenHelp = true; UI.show('menu'); });
    await p.click('.endless'); const c = await p.evaluate(() => JSON.stringify(CALLS)); if (c !== '[{"mode":"endless","coop":false}]') { bad++; console.log('start', c); }
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? 'problems: ' + bad : 'ok');
})();
