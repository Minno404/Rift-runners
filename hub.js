'use strict';
// The home camp: walking about, places to enter, and placing decorations. One global: Hub.
const Hub = (() => {
  const H = { on: false, near: '', edit: false, hold: null };
  const me = { x: 500, y: 340, vx: 0, vy: 0, aim: Math.PI / 2, r: 14 }, cam = { x: 500, y: 330, zoom: 1 };
  let stand = '', stick = null, drag = null, home = null, said = '';
  const items = () => Meta.P.camp;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------- what is unlocked ----------
  H.open = id => {
    const n = DECOS[id].need, P = Meta.P;
    if (P.bought.includes(id)) return true;
    return !n.shop && !(n.level && Meta.level().level < n.level) && !(n.boss && !Meta.powerLevel(n.boss)) && !(n.mission && !P.missions[n.mission]) && !(n.wave && P.best.wave < n.wave) && !(n.beast && !P.modes.hunt[n.beast]) && !(n.weekly && !P.coats.some(c => /^w\d/.test(c)));
  };
  H.how = id => {
    const n = DECOS[id].need;
    if (n.shop) return `${DECOS[id].price.toLocaleString('en-US')} coins`;
    if (n.level) return `Reach level ${n.level}`;
    if (n.boss) return `Beat ${BOSSES[POWERS[n.boss].boss].name}`;
    if (n.mission) return `Finish ${Meta.MISSIONS.find(m => m.id === n.mission).name}`;
    if (n.beast) return `Hunt ${BOSSES[n.beast].name}`;
    if (n.wave) return `Survive ${n.wave} waves`;
    return n.weekly ? 'Reach the first weekly reward' : '';
  };
  H.fresh = () => {
    const seen = Meta.P.campSeen, out = [];
    for (const id in DECOS) if (!seen.includes(id) && H.open(id)) { seen.push(id); if (Object.keys(DECOS[id].need).length) out.push(DECOS[id].name); }
    if (out.length) Meta.save();
    return out;
  };

  // ---------- coming and going ----------
  H.enter = () => {
    if (!View3.ok || typeof Camp3 === 'undefined') { H.on = false; return; }
    H.on = true; stick = drag = null; me.vx = me.vy = 0;
    View3.campScene(Meta.P.base);
  };
  // the shop shows a base before it is bought, and the piece that is picked on a stand
  H.show = (base, piece) => { stand = piece; View3.campScene(base || Meta.P.base); };
  H.leave = () => { if (H.hold) H.drop(); H.on = false; H.edit = false; stick = drag = null; };

  // ---------- decorating ----------
  H.max = () => BASES[Meta.P.base].hold;
  H.count = () => items().length;
  H.setEdit = on => { if (!on && H.hold) H.drop(); H.edit = !!on; stick = drag = null; tell(); };
  function check() {
    const h = H.hold; if (!h) return;
    const d = DECOS[h.k], p = CAMP.pad + d.r * .6;
    h.ok = h.x >= p && h.y >= p && h.x <= CAMP.w - p && h.y <= CAMP.h - p
      && Object.values(SPOTS).every(s => Math.hypot(s.x - h.x, s.y - h.y) >= s.r * (d.flat ? .8 : 1) + d.r)
      && (d.flat || items().every(o => DECOS[o.k].flat || Math.hypot(o.x - h.x, o.y - h.y) >= d.r + DECOS[o.k].r - 6))
      && (!h.isNew || items().length < H.max());
  }
  H.take = id => {
    if (!has(DECOS, id) || !H.open(id)) return false;
    if (items().length >= H.max()) { UI.toast(`This base holds ${H.max()} pieces`); return false; }
    H.hold = { k: id, x: snap(cam.x), y: snap(cam.y + 10), r: 0, isNew: true }; home = null;
    // start on the nearest free place
    const h = H.hold, x0 = h.x, y0 = h.y; check();
    for (let i = 1; i < 160 && !h.ok; i++) { h.x = snap(x0 + Math.cos(i * 2.4) * i * 3.2); h.y = snap(y0 + Math.sin(i * 2.4) * i * 2.2); check(); }
    if (!h.ok) { h.x = x0; h.y = y0; check(); }
    tell(); return true;
  };
  const snap = v => Math.round(v / 10) * 10;
  H.rotate = () => { if (H.hold) H.hold.r = (H.hold.r + 1) % 8; };
  H.put = () => {
    const h = H.hold; if (!h || !h.ok) return false;
    items().push({ k: h.k, x: h.x, y: h.y, r: h.r }); H.hold = home = null; keep(); Sfx.play('pick'); push(); tell(); return true;
  };
  H.drop = () => { if (home) items().push(home); H.hold = home = null; tell(); };
  H.remove = () => { H.hold = home = null; keep(); tell(); };
  const keep = () => { Meta.P.campT = Date.now(); Meta.save(); };
  // hands the overlay only what changed
  function tell() { const h = H.hold, s = { near: H.near, edit: H.edit, hold: h && { k: h.k, isNew: h.isNew, ok: h.ok }, count: H.count() }, j = JSON.stringify(s); if (j !== said) { said = j; UI.camp?.(s); } }
  H.tell = () => { said = ''; tell(); };

  // ---------- touch ----------
  H.down = (p, id, at) => {
    if (H.edit) {
      const g = View3.unproject(p.x, p.y, 0);
      if (!H.hold) {
        const best = items().map(o => [Math.hypot(o.x - g.x, o.y - 12 - g.y) - DECOS[o.k].r, o]).filter(q => q[0] < 16).sort((a, b) => a[0] - b[0])[0];
        if (best) { home = best[1]; items().splice(items().indexOf(home), 1); H.hold = { ...home, isNew: false }; check(); Sfx.play('ui'); tell(); }
      }
      drag = H.hold ? { id, dx: H.hold.x - g.x, dy: H.hold.y - g.y } : { id, pan: true, gx: g.x, gy: g.y };
      return;
    }
    if (!stick) stick = { id, ox: p.x, oy: p.y, sx: p.x, sy: p.y, x: 0, y: 0, t: at, far: 0, name: named(p.x, p.y) };
  };
  H.move = (p, id) => {
    if (drag && drag.id === id) {
      const g = View3.unproject(p.x, p.y, 0);
      if (drag.pan) { cam.x = clamp(cam.x + drag.gx - g.x, 250, CAMP.w - 250); cam.y = clamp(cam.y + drag.gy - g.y, 170, CAMP.h - 130); }
      else if (H.hold) { H.hold.x = clamp(snap(g.x + drag.dx), 0, CAMP.w); H.hold.y = clamp(snap(g.y + drag.dy), 0, CAMP.h); check(); tell(); }
    }
    if (stick && stick.id === id) {
      const R = 58; let dx = p.x - stick.ox, dy = p.y - stick.oy; const d = Math.hypot(dx, dy); stick.far = Math.max(stick.far, Math.hypot(p.x - stick.sx, p.y - stick.sy));
      if (d > R) { stick.ox += dx * (1 - R / d); stick.oy += dy * (1 - R / d); dx *= R / d; dy *= R / d; }
      stick.x = dx / R; stick.y = dy / R;
    }
  };
  H.up = (id, at) => {
    if (drag && drag.id === id) drag = null;
    if (stick && stick.id === id) {
      // a short tap on a place opens it, without walking there
      if (stick.far < 18 && (stick.name || at - stick.t < 600)) { const s = stick.name || spotAt(stick.sx, stick.sy); if (s) { Sfx.play('ui'); UI.go(SPOTS[s].screen); } }
      stick = null;
    }
  };
  H.release = () => { stick = drag = null; };
  // a name hangs at a fixed height over its place, so it moves and leaves the screen with it
  const label = k => View3.project(SPOTS[k].x, SPOTS[k].y, LABEL[k]);
  const named = (x, y) => Object.keys(SPOTS).find(k => { const a = label(k); return Math.abs(x - a.x) < 52 && Math.abs(y - a.y) < 24; }) || '';
  function spotAt(x, y) {
    let best = '', bd = 1e9;
    for (const k in SPOTS) { const s = SPOTS[k], a = View3.project(s.x, s.y, 90), b = View3.project(s.x, s.y, 20), d = Math.min(Math.hypot((x - a.x) * .6, y - a.y), Math.hypot(x - b.x, y - b.y)); if (d < 46 && d < bd) { bd = d; best = k; } }
    return best;
  }
  const LABEL = { gate: 30, board: 20, beacon: 20, fire: 74, tent: 128, shop: 88 };
  const STAND = { x: 730, y: 345 };

  // ---------- each frame ----------
  function push() {
    for (const o of [...Object.values(SPOTS).map(s => ({ x: s.x, y: s.y, r: s.r * .62 })), ...items().filter(o => !DECOS[o.k].flat).map(o => ({ x: o.x, y: o.y, r: DECOS[o.k].r }))]) {
      const dx = me.x - o.x, dy = me.y - o.y, d = Math.hypot(dx, dy) || 1, m = o.r + me.r; if (d < m) { me.x = o.x + dx / d * m; me.y = o.y + dy / d * m; }
    }
    me.x = clamp(me.x, CAMP.pad, CAMP.w - CAMP.pad); me.y = clamp(me.y, CAMP.pad, CAMP.h - CAMP.pad);
  }
  H.step = (dt, key) => {
    let mx = key.x, my = key.y; if (stick && Math.hypot(stick.x, stick.y) > .16) { mx = stick.x; my = stick.y; }
    if (H.edit) mx = my = 0;
    const m = Math.max(1, Math.hypot(mx, my)), k = Math.min(1, dt * 14);
    me.vx += (mx / m * 235 - me.vx) * k; me.vy += (my / m * 235 - me.vy) * k;
    me.x += me.vx * dt; me.y += me.vy * dt; push();
    if (Math.hypot(mx, my) > .1) me.aim = Math.atan2(my, mx);
    if (!H.edit) {
      let near = ''; for (const id in SPOTS) if (Math.hypot(SPOTS[id].x - me.x, SPOTS[id].y - me.y) < SPOTS[id].r + 46) near = id;
      if (near !== H.near) { H.near = near; tell(); }
      const q = Math.min(1, dt * 5); cam.x = lerp(cam.x, clamp(me.x, 300, CAMP.w - 300), q); cam.y = lerp(cam.y, clamp(me.y - 20, 210, CAMP.h - 190), q);
    }
    cam.zoom = lerp(cam.zoom, H.edit ? 1.12 : .98, Math.min(1, dt * 5));
  };
  // menu screens keep the camp in view: the camera moves in on the place that they belong to, left of the panel
  const FOCUS = {
    hunter:   { x: 770, y: 585, zoom: .4,  pitch: .2, shift: .31, h: 14 },
    missions: { x: 175, y: 165, zoom: .5,  pitch: .32, shift: .345, h: 52 },
    weekly:   { x: 825, y: 165, zoom: .74, pitch: .3, shift: .365, h: 84 },
    crew:     { x: 170, y: 480, zoom: .56, pitch: .5, shift: .345, h: 22 },
  };
  FOCUS.shop = { x: 730, y: 330, zoom: .52, pitch: .42, shift: .02, h: 2 };
  FOCUS.base = { x: 500, y: 390, zoom: 1.12, pitch: .74, shift: .06, h: 0 };
  FOCUS.brief = FOCUS.missions;
  let look = null, f = 0;
  function view(dt) {
    const to = FOCUS[UI.cur === 'shop' && !stand ? 'base' : UI.cur]; if (to) { if (to !== look) f = 0; look = to; }
    if (UI.cur === 'hunter') { me.x = 770; me.y = 585; me.vx = me.vy = 0; me.aim = Math.PI / 2 - .45; }
    f = clamp(f + (to ? dt : -dt) * 3.2, 0, 1); if (!f || !look) return cam;
    const k = calm ? +!!to : f * f * (3 - 2 * f), o = { ...cam, pitch: 52 * Math.PI / 180, shift: 0, h: 16 }, q = {}; for (const i in look) q[i] = lerp(o[i], look[i], k);
    return q;
  }
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  H.draw = (c, dt, t) => {
    const hero = HEROES[Meta.P.hero] || HEROES.vex, v = view(dt);
    const seen = UI.cur === 'hunter' ? items().filter(o => o.y < me.y || Math.abs(o.x - me.x) > 150) : UI.cur === 'shop' && stand ? items().filter(o => Math.hypot(o.x - STAND.x, o.y - STAND.y) > 110 + DECOS[o.k].r && (o.y < STAND.y || Math.abs(o.x - STAND.x) > 260)) : items(); // nothing stands in front of the portrait or the stand
    View3.camp({ ...me, hero: Meta.P.hero, coat: Meta.P.coat, weapon: hero.weapon, el: '' }, seen, H.hold, v, t, dt, UI.cur === 'shop' && stand ? { k: stand, ...STAND } : null);
    if (UI.cur !== 'menu') return;
    c.textAlign = 'center'; c.lineJoin = 'round'; c.font = '18px "Passion One", Impact, sans-serif';
    if (!H.edit) for (const k in SPOTS) {
      const p = label(k), w = c.measureText(SPOTS[k].text).width + 18, y = p.y;
      const on = H.near === k; c.fillStyle = '#2b1621'; c.beginPath(); c.roundRect(p.x - w / 2 - 2, y - 16, w + 4, 31, 10); c.moveTo(p.x - 9, y + 13); c.lineTo(p.x, y + 24); c.lineTo(p.x + 9, y + 13); c.fill();
      c.fillStyle = on ? '#f6b52e' : '#fff1d6'; c.beginPath(); c.roundRect(p.x - w / 2 + .5, y - 13.5, w - 1, 26, 8); c.fill();
      c.fillStyle = '#2b1621'; c.fillText(SPOTS[k].text, p.x, y + 5.5);
    }
    if (stick) Core.pad(c, stick, stick.ox, stick.oy);
  };
  H.label = k => label(k);
  return H;
})();
