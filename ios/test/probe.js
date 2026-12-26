// Runs inside the real app on a simulated iPhone (see iphone.yml), and in a browser from test/buttons.js. Returns a report that ends in ALL OK.
const sleep = ms => new Promise(f => setTimeout(f, ms)), out = [], bad = [];
const is = (name, ok, more = '') => { out.push(name + ' ' + more + (ok ? ' ok' : ' FAIL')); if (!ok) bad.push(name); };
if (!window.GC) Sfx.unlock(); // the app starts its sound without a touch, a browser can't
let ac, tune; for (let i = 0; i < 100 && !tune; i++) { await sleep(100); ac = window.probeAC; tune = ac?.made.find(s => s.loop && s.buffer); }
const t0 = ac?.currentTime; let loud = 0;
if (tune) { const an = ac.createAnalyser(), d = new Float32Array(an.fftSize); tune.connect(an); for (let i = 0; i < 20; i++) { await sleep(50); an.getFloatTimeDomainData(d); loud = Math.max(loud, ...d.map(Math.abs)); } }
is('music on the ' + UI.cur + ' screen before a touch', UI.cur === 'title' && ac?.state === 'running' && ac.currentTime > t0 && loud > .01, ac?.state + ' level ' + loud.toFixed(2));
if (window.GC) { const type = () => navigator.audioSession?.type; Sfx.mute(false); is('heard on silent', type() === 'playback', type() + ' music ' + window.MUSIC); Sfx.mute(true); is('sound off lets music play', type() === 'ambient', type()); Sfx.mute(false); }
Meta.P.seenHelp = true; Meta.P.power = 'ram'; Core.start({ mode: 'endless' }); for (let i = 0; i < 80 && !(Core.state === 'play' && document.querySelector('.act.pow').offsetWidth); i++) await sleep(100);
await sleep(300);
const cv = document.getElementById('cv'), D = Core.debug;
const touch = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: id === 11, pointerId: id, clientX: x, clientY: y }));
const at = (x, y) => document.getElementById('stage').classList.contains('rot') ? [innerWidth * (1 - y), innerHeight * x] : [innerWidth * x, innerHeight * y]; // a share of the stage
const mid = q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; };
const s = getComputedStyle(document.getElementById('scr')); out.push('edges ' + s.paddingLeft + ' ' + s.paddingRight);
touch('pointerdown', 11, ...at(.2, .7)); is('move stick', D.sticks.l && !D.sticks.r);
for (const [q, cd] of [['dash', 'dashCd'], ['pow', 'powCd']]) for (const edge of [0, 1]) {
  const [x, y, r] = mid('.act.' + q); D.me[cd] = 0; touch('pointerdown', 12, x + (q === 'dash' ? 1 : -1) * edge * (r + 8), y);
  is(q + (edge ? ' at its edge' : ''), D.me[cd] > 0 && !D.sticks.r); touch('pointerup', 12, x, y); await sleep(400);
}
touch('pointerdown', 13, ...at(.75, .8)); is('aim stick', !!D.sticks.r); touch('pointerup', 13, 0, 0);
const p = mid('#hud button'), b = document.querySelector('#hud button');
for (const t of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', isPrimary: false, pointerId: 14, clientX: p[0], clientY: p[1] }));
is('pause with a thumb on the stick', Core.state === 'paused', Core.state); touch('pointerup', 11, 0, 0);
// leaving the app must stop the sound and give up 'playback', or iOS keeps a player on the lock screen. Return starts it without a touch
const away = async h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await sleep(600); return ac?.state + ' ' + (window.GC ? navigator.audioSession?.type : ''); };
const gone = await away(true), back = await away(false); is('silent when left', /^suspended (ambient)?$/.test(gone), gone); is('sound on return', /^running (playback)?$/.test(back), back);
return out.join(', ') + (bad.length ? ', NOT OK' : ', ALL OK');
