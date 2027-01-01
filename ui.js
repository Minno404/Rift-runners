'use strict';
// All DOM screens. Text from data goes through esc() or textContent.
const UI = (() => {
  const $ = id => document.getElementById(id);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const safe = (f, d) => { try { const v = f(); return v ?? d; } catch (e) { console.warn(e); return d; } };
  const mss = s => Math.floor((+s || 0) / 60) + ':' + String(Math.floor(+s || 0) % 60).padStart(2, '0');
  const num = n => Math.round(+n || 0).toLocaleString('en-US');
  const HERO0 = { hero: 'vex', coat: 'teal', coats: ['teal'], powers: {}, power: '', stats: {}, best: { wave: 0, score: 0 }, missions: {}, weekly: {}, mute: false, buzz: true, seenHelp: true };
  const P = () => safe(() => Meta.P) || HERO0;
  const lvl = xp => safe(() => Meta.level(xp)) || { level: 1, into: 0, need: 100 };
  const save = () => safe(() => Meta.save());
  const week = () => safe(() => Meta.week()) || { id: '', name: 'Weekly event', mods: [], boss: 0, endsAt: 0, tiers: [] };
  const missions = () => safe(() => Meta.MISSIONS) || [];
  const netOn = () => safe(() => Net.on, false);
  const guest = () => netOn() && !safe(() => Net.host, false);

  let scr, hud, cur = '', data = null, seq = 0, timer = 0, coatPage = 0, pickCb = null, pickArmed = 0, pickNew = null, last = null, was = '';

  // ---- icons: flat shapes on a 48 grid ----
  const I = (inner, a = '') => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="#fff1d6" ${a}>${inner}</svg>`;
  const Y = 'fill="#f6b52e"', K = 'fill="#2b1621"';
  const GLYPH = {
    flame: `<path d="M2 18h22l6 4h6v6h-6l-6 4H14l-3 10H4l2-12H2z"/><path ${Y} d="M37 16c6 3 9 6 9 9s-4 7-9 9c2-6 2-12 0-18z"/>`,
    blade: `<path d="m24 2 5 8 9-3-1 10 9 4-7 7 4 9-10 1-2 9-8-5-8 5-2-9-10-1 4-9-6-7 9-4-1-10 9 3z"/><circle ${Y} cx="24" cy="24" r="8"/><circle ${K} cx="24" cy="24" r="3"/>`,
    cannon: `<path d="M4 16h30v18H14L10 44H3l3-12H4z"/><circle ${Y} cx="38" cy="25" r="9"/><circle ${K} cx="36" cy="22" r="2.5"/>`,
    swarm: `<path d="M3 12h34v22H3z"/><g ${K}><circle cx="11" cy="18" r="3"/><circle cx="20" cy="18" r="3"/><circle cx="29" cy="18" r="3"/><circle cx="11" cy="28" r="3"/><circle cx="20" cy="28" r="3"/><circle cx="29" cy="28" r="3"/></g><path ${Y} d="M39 16h8l-3 3 3 3h-8zM39 25h8l-3 3 3 3h-8z"/>`,
    snap: `<path fill="none" stroke="#fff1d6" stroke-width="5" stroke-linecap="round" d="M24 4v40M7 14l34 20M41 14 7 34"/><circle ${Y} cx="24" cy="24" r="6"/>`,
    star: `<path ${Y} d="m24 3 6 14 15 1-11 10 3 15-13-8-13 8 3-15L3 18l15-1z"/>`,
    chest: `<path d="M5 20C5 10 10 7 16 7h16c6 0 11 3 11 13z"/><path d="M4 23h40v18H4z"/><path ${Y} d="M20 19h8v11h-8z"/>`,
    blaster: `<path d="M4 16h32v4h8v6H22l-3 5h-4l-3 11H4l4-14H4z"/><path ${Y} d="M12 19h16v4H12z"/>`,
    shotgun: `<path d="M2 19h44v4H20l-4 6H9L3 34z"/><path d="M20 25h26v4H20z"/><path ${Y} d="M26 24h9v6h-9z"/>`,
    rail: `<path d="M2 23h44v4H22l-3 4h-6l-8 5H2z"/><path ${Y} d="M14 14h16v5H14z"/><path d="M18 19h3v4h-3zM35 27h2l4 10h-3zM35 27h2l-4 10h-3z"/>`,
    rocket: `<path d="M12 18h20c7 0 12 6 12 6s-5 6-12 6H12z"/><path ${Y} d="M4 12h8l6 6h-8zM4 36h8l6-6h-8zM2 21h8v6H2z"/><circle ${K} cx="31" cy="24" r="3"/>`,
    storm: `<path fill="#ffe14d" d="M28 3 9 27h12l-4 18 21-26H25z"/>`,
    fire: `<path fill="#ff8a2b" d="M25 2c2 10 14 14 14 27a15 15 0 0 1-30 0c0-7 5-10 6-17 4 2 5 5 5 8 4-4 6-10 5-18z"/><path fill="#fff1d6" d="M24 26c5 5 7 7 7 11a7 7 0 0 1-14 0c0-4 4-6 7-11z"/>`,
    frost: `<g stroke="#a8ecff" stroke-width="4" stroke-linecap="round" fill="none"><path d="M24 4v40M7 14l34 20M41 14 7 34M18 7l6 6 6-6M18 41l6-6 6 6"/></g>`,
    void: `<circle fill="#d9b3ff" cx="24" cy="24" r="20"/><circle ${K} cx="26" cy="25" r="13"/><circle fill="#d9b3ff" cx="28" cy="26" r="5"/>`,
    shot: `<path d="M4 9h18c6 0 9 4 9 4s-3 4-9 4H4zM16 31h18c6 0 9 4 9 4s-3 4-9 4H16z"/><path ${Y} d="M4 9h7v8H4zM16 31h7v8h-7z"/>`,
    suit: `<path d="M24 3 42 9v13c0 11-7 19-18 23C13 41 6 33 6 22V9z"/><path ${Y} d="M24 11l3.5 7.5 8 1-6 5.5 1.6 8L24 29l-7.1 4 1.6-8-6-5.5 8-1z"/>`,
    boot: `<path d="M15 4h15v22l13 7v8H11z"/><path ${Y} d="M13 11h17v5H13zM11 41h32v4H11z"/>`,
    core: `<path d="M24 2 42 13v22L24 46 6 35V13z"/><path ${Y} d="M24 12l9 6v12l-9 6-9-6V18z"/>`,
    ram: `<path d="M24 14c6 0 10 4 10 10 0 8-5 18-10 18s-10-10-10-18c0-6 4-10 10-10z"/><path ${Y} d="M15 18C6 20 3 13 7 5c-8 4-8 24 7 23zM33 18c9 2 12-5 8-13 8 4 8 24-7 23z"/><path ${K} d="M17 23l6 3-5 3zM31 23l-6 3 5 3z"/>`,
    static: `<path fill="#ffe14d" d="M28 3 9 27h12l-4 18 21-26H25z"/>`,
    toll: `<path d="M10 30h28l5 13H5z"/><path ${Y} d="M14 16h15v14H14z"/><path d="M27 18h18v4H27zM27 24h18v4H27z"/>`,
    nova: `<path fill="#ff8a2b" d="m24 1 6 13 13-7-6 14 10 5-11 4 5 13-12-6-7 10-4-11-14 4 7-12L1 20l12-3L10 4l11 8z"/><circle fill="#fff1d6" cx="23" cy="25" r="8"/>`,
    pet: `<path d="M9 18h30v14l-7 7H16l-7-7z"/><path ${Y} d="M1 10h20v4H1zM27 10h20v4H27z"/><path d="M9 14h4v6H9zM35 14h4v6h-4z"/><circle ${K} cx="24" cy="27" r="5"/>`,
    // game modes and what you build in Base Defence
    endless: `<path fill="none" stroke="#2b1621" stroke-width="14" d="M24 24c-6-9-17-9-17 0s11 9 17 0 17-9 17 0-11 9-17 0z"/><path fill="none" stroke="#fff1d6" stroke-width="7" d="M24 24c-6-9-17-9-17 0s11 9 17 0 17-9 17 0-11 9-17 0z"/>`,
    heist: `<path d="M16 3h16l-5 9c10 4 15 13 15 22 0 7-5 10-18 10S6 41 6 34c0-9 5-18 15-22z"/><path ${Y} d="M21 18h6v20h-6z"/>`,
    rush: `<path d="M19 1h10v8H19z"/><circle cx="24" cy="27" r="18"/><path ${Y} d="M24 27V14a13 13 0 0 1 11 20z"/>`,
    hunt: `<path d="M13 18h22l-3 16-8 11-8-11z"/><path ${Y} d="M15 20C3 19 2 10 5 2c3 5 6 7 11 8zM33 20c12-1 13-10 10-18-3 5-6 7-11 8z"/><path ${K} d="M16 24l6 3-5 2zM32 24l-6 3 5 2z"/>`,
    defence: `<path d="M8 5h8v6h4V5h8v6h4V5h8v15l-4 4v20H12V24l-4-4z"/><path ${Y} d="M20 30h8v14h-8z"/>`,
    gun: `<path d="M12 18h20v18H12z"/><path d="M5 35h34v9H5z"/><path ${Y} d="M27 21h19v8H27z"/>`,
    spikes: `<path d="M3 38 10 14l7 24zM17 38l7-32 7 32zM31 38l7-24 7 24z"/><path ${Y} d="M2 37h44v7H2z"/>`,
  };
  const ICON = {
    share: `<path fill="none" stroke="#2b1621" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M15 19H9v22h30V19h-6M24 30V7M15 15l9-9 9 9"/>`,
    menu: `<path d="M6 9h36v7H6zM6 21h36v7H6zM6 33h36v7H6z"/>`,
    sound: `<path d="M6 18h8l11-9v30l-11-9H6z"/><path fill="none" stroke="#2b1621" stroke-width="4" stroke-linecap="round" d="M32 17c4 4 4 10 0 14M38 11c7 7 7 19 0 26"/>`,
    mute: `<path d="M6 18h8l11-9v30l-11-9H6z"/><path fill="none" stroke="#e8482f" stroke-width="5" stroke-linecap="round" d="m32 18 11 12M43 18 32 30"/>`,
    pause: `<path d="M12 8h9v32h-9zM27 8h9v32h-9z"/>`,
    rotate: `<path fill="none" stroke="#2b1621" stroke-width="6" stroke-linecap="round" d="M38 26a14 14 0 1 1-5-13"/><path d="M27 15h15V1z"/>`,
    check: `<path fill="none" stroke="#2b1621" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" d="m8 25 11 11L40 12"/>`,
    x: `<path fill="none" stroke="#2b1621" stroke-width="8" stroke-linecap="round" d="m11 11 26 26M37 11 11 37"/>`,
    bin: `<path d="M9 16h30l-3 28H12zM6 8h12l2-5h8l2 5h12v5H6z"/>`,
    lock: `<path d="M8 21h32v23H8z"/><path fill="none" stroke="#2b1621" stroke-width="6" d="M15 22v-7a9 9 0 0 1 18 0v7"/>`,
    build: `<path d="M24 4 44 21h-6v22H28V30h-8v13H10V21H4z"/>`,
    help: `<path fill="none" stroke="#2b1621" stroke-width="7" stroke-linecap="round" d="M15 16c0-14 20-12 18 0-1 6-9 6-9 14"/><circle cx="24" cy="41" r="4.5"/>`,
    refund: `<path fill="none" stroke="#2b1621" stroke-width="6" stroke-linecap="round" d="M10 26a14 14 0 1 0 5-13"/><path d="M21 15H6V1z"/>`,
    gear: `<path d="M20 2h8v44h-8zM2 20h44v8H2zM5.6 11.300l5.7-5.7 31.1 31.1-5.7 5.700zM36.7 5.600l5.7 5.7-31.1 31.1-5.7-5.700z"/><circle cx="24" cy="24" r="16"/><circle fill="#fff1d6" cx="24" cy="24" r="7"/>`,
    back: `<path d="M22 6 4 24l18 18v-11h22V17H22z"/>`,
  };
  const icon = n => I(ICON[n], '').replace('fill="#fff1d6"', K);
  const glyph = c => I(GLYPH[c.kind === 'perk' ? PERKS[c.id]?.glyph : c.id] || GLYPH.core);

  // camp decorations, same 48 grid, drawn on a sand tile
  const T = 'fill="#1c8c86"', R = 'fill="#e8482f"', B = 'fill="#8a4a34"', C = 'fill="#fff1d6"', G = 'fill="#7f9ea6"';
  const DECO = {
    lantern: `<path ${K} d="M12 6h16v4H16v34h-4z"/><path ${C} d="M22 13h12v14H22z"/><path ${K} d="M20 11h16v4H20zM20 26h16v3H20z"/>`,
    crate: `<path ${B} d="M4 24h20v20H4zM26 24h18v20H26zM14 4h20v18H14z"/><path ${Y} d="M4 32h20v4H4zM26 32h18v4H26zM14 11h20v4H14z"/>`,
    barrel: `<path ${T} d="M12 5h24c4 12 4 26 0 38H12C8 31 8 17 12 5z"/><path ${K} d="M10 13h28v4H10zM10 31h28v4H10z"/>`,
    cactus: `<path ${T} d="M19 8a5 5 0 0 1 10 0v36H19zM5 17a4 4 0 0 1 8 0v8h8v7H9c-3 0-4-2-4-4zM43 12a4 4 0 0 0-8 0v8h-8v7h12c3 0 4-2 4-4z"/><circle ${R} cx="24" cy="5" r="4"/>`,
    rug: `<path ${R} d="M10 12h28l6 24H4z"/><path ${Y} d="M9 17h30l1 4H8zM7 27h34l1 4H6z"/>`,
    bench: `<path ${B} d="M3 20h42v9H3z"/><circle ${Y} cx="7" cy="24.5" r="4.5"/><path ${K} d="M9 29h7v11H9zM32 29h7v11h-7z"/>`,
    chair: `<path ${T} d="M10 5h8l4 21h16v7H16z"/><path fill="none" stroke="#2b1621" stroke-width="4" d="m16 32 20 12M36 32 16 44"/>`,
    sign: `<path ${K} d="M22 4h5v40h-5z"/><path ${Y} d="M10 6h24l8 6-8 6H10z"/><path ${C} d="M38 21H16l-8 5 8 6h22z"/>`,
    bones: `<path fill="none" stroke="#fff1d6" stroke-width="5" stroke-linecap="round" d="M4 40h40M12 38C8 26 10 16 18 12M23 38c-4-12-2-22 6-26M34 38c-4-10-2-18 5-22"/>`,
    hammock: `<path ${B} d="M4 6h5v38H4zM39 6h5v38h-5z"/><path ${R} d="M8 14c5 8 27 8 32 0 0 24-32 24-32 0z"/>`,
    flowers: `<path ${T} d="M4 30h40l-4 12H8z"/><circle ${R} cx="12" cy="22" r="7"/><circle ${C} cx="25" cy="16" r="8"/><circle ${R} cx="37" cy="23" r="7"/><circle ${Y} cx="12" cy="22" r="3"/><circle ${Y} cx="25" cy="16" r="3"/><circle ${Y} cx="37" cy="23" r="3"/>`,
    scope: `<path ${T} d="m6 22 28-16 6 10-28 16z"/><path ${Y} d="m33 4 4-2 8 14-4 2z"/><path ${K} d="M22 24h5l10 20h-5l-8-14-7 14h-5z"/>`,
    tank: `<path ${B} d="M10 12h28v18H10z"/><path ${R} d="M24 2 41 12H7z"/><path ${K} d="M10 19h28v3H10zM11 30h4v14h-4zM33 30h4v14h-4zM22 30h4v14h-4z"/>`,
    jukebox: `<path ${R} d="M9 44V18a15 15 0 0 1 30 0v26z"/><path ${Y} d="M14 20a10 10 0 0 1 20 0v4H14z"/><path ${K} d="M14 29h20v3H14zM14 35h20v3H14z"/>`,
    windmill: `<path ${B} d="M21 20h6l5 24H16z"/><path ${C} d="M21 1h6v18h-6zM21 21h6v17h-6zM5 17h18v6H5zM25 17h18v6H25z"/><circle ${R} cx="24" cy="20" r="5"/>`,
    statue: `<path ${K} d="M10 37h28v8H10z"/><circle ${Y} cx="24" cy="12" r="6"/><path ${Y} d="M12 6h24v4H12zM17 1h14v7H17zM15 19h18l3 18H12z"/>`,
    ramskull: `<path ${C} d="M15 14h18l-4 28H19z"/><path fill="none" stroke="#8a4a34" stroke-width="6" d="M15 15C2 8 2 28 11 28M33 15c13-7 13 13 4 13"/><circle ${K} cx="20" cy="23" r="3"/><circle ${K} cx="28" cy="23" r="3"/>`,
    coil: `<path ${K} d="M10 36h28v8H10z"/><path ${G} d="M14 28h20v6H14zM17 20h14v6H17z"/><circle ${T} cx="24" cy="12" r="8"/><path ${Y} d="m36 2-6 11h5l-3 9 10-13h-6zM12 2l6 11h-5l3 9L6 9h6z"/>`,
    toll: `<path ${K} d="M21 26h6v18h-6z"/><path ${R} d="M15 3h18l10 10v8L33 31H15L5 21v-8z"/><path ${C} d="M11 14h26v6H11z"/>`,
    horn: `<path ${G} d="M10 38h28v7H10z"/><path fill="none" stroke="#a8ecff" stroke-width="5" stroke-linecap="round" d="M24 38V24M24 26C12 26 8 18 8 6M24 26c12 0 16-8 16-20M10 16 3 12M38 16l7-4"/>`,
    furnace: `<path ${K} d="M8 14h32v30H8zM28 2h8v12h-8z"/><path ${R} d="M14 22h20v16H14z"/><path ${Y} d="M24 24c5 5 6 8 5 14H19c-1-6 2-8 5-14z"/>`,
    crystal: `<path fill="#d9b3ff" d="m24 2 9 12v30H15V14z"/><path ${C} d="m24 2 3 13v29h-6V15z"/><path fill="#b05f7c" d="m8 22 6 7v15H3V29zM40 22l5 7v15H34V29z"/>`,
    safe: `<path ${G} d="M5 6h38v34H5z"/><path ${K} d="M9 40h7v5H9zM32 40h7v5h-7z"/><circle ${Y} cx="24" cy="23" r="10"/><path ${K} d="M22 15h4v16h-4zM16 21h16v4H16z"/>`,
    flag: `<path ${K} d="M9 3h5v42H9z"/><path ${T} d="M14 6h29l-8 10 8 10H14z"/><circle ${C} cx="23" cy="16" r="5"/>`,
    shard: `<path ${R} d="M26 1 38 20 26 40 12 24z"/><path ${Y} d="m26 1 2 20-2 19-6-17z"/><path ${K} d="M6 40h36v5H6z"/>`,
    grill: `<path ${R} d="M6 14h36c0 14-8 18-18 18S6 28 6 14z"/><path ${K} d="M4 11h40v5H4zM14 30h4l-4 15h-4zM30 30h4l4 15h-4z"/>`,
    boombox: `<path ${T} d="M3 14h42v28H3z"/><path fill="none" stroke="#2b1621" stroke-width="4" d="M12 14V6h24v8"/><circle ${Y} cx="14" cy="28" r="8"/><circle ${Y} cx="34" cy="28" r="8"/>`,
    palm: `<path ${B} d="M22 18h6l3 27h-9z"/><path ${T} d="M25 18C20 6 8 6 3 16c8-3 14-2 22 2zM25 18c5-12 17-12 20-2-8-3-12-2-20 2zM25 18c-9 0-14 6-14 13 5-7 9-9 14-13zM25 18c9 0 14 6 14 13-5-7-9-9-14-13z"/>`,
    sofa: `<path ${R} d="M8 10h32v16H8z"/><path fill="#a33443" d="M2 20h9v18H2zM37 20h9v18h-9zM11 26h26v12H11z"/><path ${Y} d="M13 17h10v10H13z"/>`,
    neon: `<path fill="none" stroke="#5dff9a" stroke-width="5" stroke-linecap="round" d="M24 42V8M24 30H11V18M24 26h13V14"/><path ${K} d="M12 41h24v5H12z"/>`,
    fountain: `<path ${G} d="M4 32h40l-5 12H9zM21 14h6v18h-6z"/><path fill="none" stroke="#58cfe0" stroke-width="4" d="M24 10C14 8 10 18 10 31M24 10c10-2 14 8 14 21"/>`,
    arcade: `<path fill="#7a4fb8" d="M10 3h26v18l5 7v17H10z"/><path ${K} d="M15 11h17v12H15z"/><path ${Y} d="M15 5h17v4H15z"/><circle ${R} cx="20" cy="29" r="3"/>`,
    dog: `<path ${G} d="M6 20h28v14H6zM8 34h6v10H8zM26 34h6v10h-6zM28 8h14v14H28z"/><path ${T} d="M29 2h5v8h-5zM14 20h8v14h-8z"/><circle ${K} cx="37" cy="14" r="2.5"/>`,
    bike: `<path ${R} d="M2 22 14 16h18l14 8-8 6H10z"/><path ${K} d="M12 13h14v5H12z"/><ellipse fill="#58cfe0" cx="12" cy="36" rx="8" ry="3"/><ellipse fill="#58cfe0" cx="36" cy="36" rx="8" ry="3"/>`,
    globe: `<circle fill="#4f74d8" cx="24" cy="20" r="14"/><path ${T} d="M16 12h10l2 7-8 6-6-5zM28 24h7l-4 7z"/><path ${Y} d="M12 38h24v6H12z"/>`,
    banner: `<path ${K} d="M5 4h38v5H5z"/><path ${R} d="M10 9h28v34l-14-9-14 9z"/><path ${Y} d="m24 13 3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z"/>`,
  };

  // ---- small builders ----
  const pic = n => icon(n).replace('<svg', '<svg class="ic"');
  const COIN = I(`<circle ${K} cx="24" cy="24" r="22"/><circle fill="#ffd058" cx="24" cy="24" r="18"/><path fill="#a86a10" d="M20 13h8v22h-8z"/>`, 'class="ic coin"');
  const coins = () => safe(() => Meta.coins(), 0), price = n => COIN + num(n);
  const btn = (act, label, cls = '', arg = '', more = '') => `<button type="button" class="${cls}" data-act="${act}" data-arg="${esc(arg)}" ${more}>${label}</button>`;
  const head = (title, extra = '', to = 'menu') => `<header>${btn('show', icon('back'), '', to, `aria-label="Back to ${to === 'menu' ? 'camp' : esc(to)}"`)}<h2 class="cut">${title}</h2>${extra}</header>`;
  const bar = f => `<div class="bar"><i style="transform:scaleX(${clamp(+f || 0, 0, 1)})"></i></div>`;
  const left = ms => { const h = Math.max(0, Math.floor(ms / 36e5)); return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h left` : h ? `${h} h left` : 'Under 1 h left'; };

  // Sizes a canvas to its box and lets Art draw in CSS px.
  function paint(id, draw) {
    const cv = $(id); if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(3, devicePixelRatio || 1);
    cv.width = w * k; cv.height = h * k;
    const c = cv.getContext('2d'); c.scale(k, k);
    safe(() => draw(c, w, h));
  }

  // Pictures of 3D models, made once each. Without 3D the flat icon stays.
  const shots = {}, shoot = (key, o) => shots[key + o] ||= safe(() => View3.shot(key, JSON.parse(o)), null);
  const thumb = (key, o, flat = '') => `<i class="thumb" data-key="${esc(key)}" data-o='${JSON.stringify(o || {})}'>${flat}</i>`;
  function thumbs() {
    for (const e of $('stage').querySelectorAll('.thumb[data-key]:not([data-ok])')) {
      const cv = shoot(e.dataset.key, e.dataset.o);
      if (!cv) continue;
      e.dataset.ok = 1; e.replaceChildren(cv.isConnected ? copy(cv) : cv);
    }
  }
  const copy = a => { const b = document.createElement('canvas'); b.width = a.width; b.height = a.height; b.getContext('2d').drawImage(a, 0, 0); return b; };

  // ---- old bounty paper: each sheet is painted once into one canvas, with its picture printed in, so moving it costs nothing ----
  const sheet = (kind, seed, more = '') => `<canvas class="paper" data-kind="${kind}" data-seed="${esc(seed)}" ${more}></canvas>`;
  const PAPER = { // base, bleached middle, stain, burnt edge
    tan: ['#dfbd84', '#f6e3b8', '#9a6228', '#5a2d12'], burnt: ['#b98d58', '#dcb987', '#5d3213', '#1d0c08'], old: ['#a98a6a', '#bba080', '#6b4a34', '#33201a'] };
  const pots = (g, n, f) => { for (let i = 0; i < n; i++) f(g, i); };
  function tornPath(r, w, h, u, cuts, cutBy) {
    const v = [], corner = [[0, 0], [w, 0], [w, h], [0, h]], dir = [[1, 0], [0, 1], [-1, 0], [0, -1]], len = [w, h, w, h];
    for (let i = 0; i < 4; i++) { // clockwise from the top left. A cut corner is torn off, a rip is a narrow notch
      const [x, y] = corner[i], d = dir[i], b = dir[(i + 3) % 4], big = i === cuts, s = u * (big ? cutBy * (.85 + r() * .3) : 2 + r() * 9), q = s * (.65 + r() * .7);
      v.push([x - b[0] * q, y - b[1] * q]); if (big) v.push([x + (d[0] - b[0]) * s * .3, y + (d[1] - b[1]) * s * .3]); v.push([x + d[0] * s, y + d[1] * s]);
      const side = i % 2, at = len[i] * (.2 + r() * .6), deep = u * (side ? 5 + r() * 4 : 9 + r() * 7), wide = u * (2 + r() * 3), n = dir[(i + 1) % 4], p = (a, c) => v.push([x + d[0] * a + n[0] * c, y + d[1] * a + n[1] * c]);
      if (r() < .8) { p(at - wide, 1); p(at + (r() - .5) * 9 * u, deep); p(at + wide * .8, 1); }
    }
    const out = []; let a1 = r() * 9, t = 0;
    v.forEach((a, i) => { const b = v[(i + 1) % v.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, n = Math.max(1, Math.round(L / (3.5 + r() * 2)));
      for (let j = 0; j < n; j++) { const f = j / n, o = j ? 1.5 + Math.sin(a1 + t * .31) * 1.3 + Math.sin(a1 * 2 + t * .083) * 1.5 + r() * 1.8 : 0; t++; out.push([a[0] + (b[0] - a[0]) * f + nx * o, a[1] + (b[1] - a[1]) * f + ny * o]); } });
    const P = new Path2D(); out.forEach(([x, y], i) => i ? P.lineTo(x, y) : P.moveTo(x, y)); P.closePath(); return { P, out };
  }
  const blob = (r, x, y, R, n = 11) => { const P = new Path2D(); for (let i = 0; i < n; i++) { const a = i / n * TAU, q = R * (.68 + r() * .55); P.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .9); } P.closePath(); return P; };
  // soft uneven patches: a few random cells blown up
  function patches(r, g, w, h, cells, col, strong) { const m = document.createElement('canvas'), n = m.width = cells, q = m.height = Math.max(3, Math.round(cells * h / w)), c = m.getContext('2d'); for (let i = 0; i < n * q; i++) { c.globalAlpha = r() ** 2 * strong; c.fillStyle = col; c.fillRect(i % n, i / n | 0, 1, 1); } g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m, .5, .5, n - 1, q - 1, 0, 0, w, h); }
  function stamp(r, g, x, y, text, size, tilt) { // rubber stamp: worn ink, so the paper shows through
    const m = document.createElement('canvas'), c = m.getContext('2d'); m.width = 420; m.height = 180; c.translate(210, 90); c.font = '84px ' + getComputedStyle(document.documentElement).getPropertyValue('--face'); c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = Math.min(360, c.measureText(text).width);
    c.fillStyle = c.strokeStyle = '#a3160f'; c.fillText(text, 0, 7, 360); c.lineWidth = 9; c.strokeRect(-tw / 2 - 20, -58, tw + 40, 116); c.lineWidth = 3; c.strokeRect(-tw / 2 - 11, -49, tw + 22, 98);
    c.globalCompositeOperation = 'destination-out'; pots(c, 260, () => { c.globalAlpha = r(); c.beginPath(); c.arc((r() - .5) * 420, (r() - .5) * 180, r() * 4.5, 0, TAU); c.fill(); });
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(size / 84, size / 84); g.globalAlpha = .88; g.drawImage(m, -210, -90); g.restore();
  }
  function paper(cv) {
    const { kind, seed, ink, mark, right } = cv.dataset, host = cv.parentElement, w = host.offsetWidth, h = host.offsetHeight, k = Math.min(2, +cv.dataset.k || devicePixelRatio || 1), M = 12, g = document.createElement('canvas'), c = g.getContext('2d'), o = cv.getContext('2d');
    if (!w || !h) return;
    const r = rngOf(hash('paper', seed)), slot = +cv.dataset.slot || 0, u = clamp(Math.min(w, h) / 250, .55, 1.1), [base, light, stain, burn] = PAPER[kind], cut = right ? 1 + slot % 2 : [1, 3, 2, 0][slot % 4];
    cv.width = g.width = (w + 2 * M) * k; cv.height = g.height = (h + 2 * M) * k; for (const q of [c, o]) { q.scale(k, k); q.translate(M, M); }
    const { P, out } = tornPath(r, w, h, u, cut, right ? 30 : 40);
    c.fillStyle = base; c.fill(P); c.globalCompositeOperation = 'source-atop';
    const glow = c.createRadialGradient(w * (.35 + r() * .3), h * (.3 + r() * .3), 10, w / 2, h / 2, Math.max(w, h) * .62); glow.addColorStop(0, light); glow.addColorStop(1, light + '00'); c.fillStyle = glow; c.fillRect(-M, -M, w + 2 * M, h + 2 * M);
    patches(r, c, w, h, 6, stain, .42); patches(r, c, w, h, 17, stain, .3); patches(r, c, w, h, 13, light, .4);
    pots(c, 2, () => { const R = u * (20 + r() * 24), q = blob(r, r() * w, r() * h, R, 22); c.lineJoin = 'round'; c.fillStyle = stain + '1c'; c.fill(q); c.strokeStyle = stain + '40'; c.lineWidth = 1.6; c.stroke(q); }); // dried drops
    // the picture: a tinted plate with engraved lines, then the model printed on it
    const top = host.querySelector('.top'); let pic3 = top?.querySelector('canvas');
    if (top) { let x = top.offsetLeft, y = top.offsetTop, W = top.offsetWidth, H = top.offsetHeight, e = top.offsetParent; while (e && e !== host) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
      c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.fillStyle = ink || '#b98a4a'; c.globalAlpha = kind === 'old' ? .35 : .62; c.fillRect(x, y, W, H);
      c.globalAlpha = .3; c.strokeStyle = '#2b1621'; for (let i = 0; i < H; i += 3) { c.lineWidth = .4 + Math.abs(i / H - .45) * 1.7; c.beginPath(); c.moveTo(x, y + i + r()); c.lineTo(x + W, y + i + r()); c.stroke(); }
      const s = Math.min(W, H) * 1.080; c.globalAlpha = .5; c.fillStyle = light; c.beginPath(); c.ellipse(x + W / 2, y + H / 2, s * .5, s * .46, 0, 0, TAU); c.fill();
      if (pic3) { if (cv.dataset.dark) { const q = copy(pic3), z = q.getContext('2d'); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#2b1621'; z.fillRect(0, 0, q.width, q.height); pic3 = q; } c.globalAlpha = kind === 'old' && !cv.dataset.dark ? .45 : 1; c.drawImage(pic3, x + (W - s) / 2, y + (H - s) / 2, s, s); top.classList.add('printed'); }
      c.restore(); c.strokeStyle = '#33180f'; c.lineWidth = 2.2; c.strokeRect(x, y, W, H); c.lineWidth = .8; c.strokeRect(x - 3.5, y - 3.5, W + 7, H + 7);
      if (mark === 'Rare') stamp(r, c, x + W * .8, y + H * .82, mark, 25 * u, -.24); }
    // where it was folded: no two neighbours alike, faint where it crosses the text. A shaded side, a dark line and a worn light one
    const fold = (vertical, at, a = 1) => { c.globalAlpha = a; const L = vertical ? h : w, sh = vertical ? c.createLinearGradient(at, 0, at + 26, 0) : c.createLinearGradient(0, at, 0, at + 26); sh.addColorStop(0, '#4a240f3d'); sh.addColorStop(1, '#4a240f00'); c.fillStyle = sh; vertical ? c.fillRect(at, 0, 26, h) : c.fillRect(0, at, w, 26);
      for (const [d, col, lw] of [[0, '#4a240f66', 1], [-1.3, '#fff3d080', 1.2]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= L; i += 7) { const j = at + d + (r() - .5) * 1.1; vertical ? c.lineTo(j, i) : c.lineTo(i, j); } c.stroke(); } c.globalAlpha = 1; };
    const mid = top ? top.offsetTop + top.offsetHeight * (.35 + r() * .4) : h / 2; right ? [() => fold(0, h * .5, .3), () => fold(1, w * .4, .4), () => {}][slot % 3]() : [() => fold(1, w * .27, .45), () => fold(0, mid, .9), () => {}, () => { fold(1, w * .74, .45); fold(0, mid, .8); }, () => fold(0, h * .8, .3)][slot % 5]();
    // grain and paper fibres over the ink as well
    pots(c, w * h / 9 | 0, () => { c.fillStyle = r() < .5 ? '#5a30121f' : '#fff6da16'; c.fillRect(r() * w, r() * h, 1 + r(), 1 + r() * .6); });
    pots(c, 70, () => { const x = r() * w, y = r() * h, a = r() * TAU, l = 3 + r() * 8; c.strokeStyle = r() < .5 ? '#5a301233' : '#fff6da2a'; c.lineWidth = .7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * r(), y + l * r(), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); });
    // burnt and dirty toward the edge, darker in places
    c.lineJoin = 'round'; for (const [lw, a] of kind === 'burnt' ? [[46, '2b'], [30, '3d'], [18, '59'], [9, '8c'], [4, 'cc']] : [[34, '1a'], [21, '22'], [12, '33'], [6, '55']]) { c.strokeStyle = burn + a; c.lineWidth = lw * u; c.stroke(P); }
    pots(c, kind === 'burnt' ? 13 : 7, () => { const [x, y] = pickOf(out, r), R = u * (7 + r() * 15), q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, burn + (kind === 'burnt' ? 'd0' : '80')); q.addColorStop(1, burn + '00'); c.fillStyle = q; c.fillRect(x - R, y - R, 2 * R, 2 * R); });
    if (kind !== 'burnt') { c.strokeStyle = '#fff1cda0'; c.lineWidth = 2.6; c.setLineDash([17, 9, 5, 14, 31, 21]); c.stroke(P); c.setLineDash([]); } // pale fibre where it tore
    pots(c, 1, () => { const x = w * (r() < .5 ? .08 : .92), y = u * (13 + r() * 6); c.fillStyle = '#1d0c08'; c.beginPath(); c.arc(x, y, 1.9, 0, TAU); c.fill(); c.strokeStyle = '#7a4a2688'; c.lineWidth = 1.6; c.stroke(); }); // an old nail hole
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#2b1621'; c.lineWidth = 1.3; c.stroke(P);
    if (kind === 'burnt') for (const [x, y, R] of [[w * .995, h * .57, 15], [w * .045, h * .24, 6], [w * .09, h * .9, 10], [w * .15, h * .955, 3.5], [w * .9, h * .045, 4.5], [w * .02, h * .7, 8]]) { // burnt through: brown, black, then the dark behind it
      const q = new Path2D(), n = 30, a1 = r() * 9, a2 = r() * 9; for (let i = 0; i < n; i++) { const a = i / n * TAU, s = R * u * (1 + .3 * Math.sin(a * 2 + a1) + .17 * Math.sin(a * 5 + a2) + (r() - .5) * .2); q.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * .85); } q.closePath();
      c.globalCompositeOperation = 'source-atop'; for (const [lw, a] of [[1.7, '26'], [1.150, '40'], [.7, '73'], [.32, 'cc']]) { c.strokeStyle = (lw > 1 ? '#5a2d12' : '#1d0c08') + a; c.lineWidth = lw * R * u; c.stroke(q); } c.globalCompositeOperation = 'destination-out'; c.fill(q); c.globalCompositeOperation = 'source-over'; }
    if (mark === 'seal' && top) { const x = w - 30 * u, y = top.offsetTop + top.offsetHeight - 2, R = 17 * u, q = blob(r, x, y, R, 14), lit = c.createRadialGradient(x - R * .4, y - R * .5, 1, x, y, R * 1.1); lit.addColorStop(0, '#e0503c'); lit.addColorStop(.5, '#a81c14'); lit.addColorStop(1, '#6b0d0b');
      c.fillStyle = '#1d0c0866'; c.save(); c.translate(1.5, 3); c.fill(q); c.restore(); c.fillStyle = lit; c.fill(q); c.strokeStyle = '#3d0707'; c.lineWidth = 1.6; c.stroke(q); c.strokeStyle = '#5e0b0a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, R * .6, 0, TAU); c.stroke();
      c.fillStyle = '#4c0808'; c.beginPath(); c.arc(x, y - R * .1, R * .32, 0, TAU); c.rect(x - R * .18, y + R * .1, R * .36, R * .28); c.fill(); c.fillStyle = '#d8402f'; for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * R * .13, y - R * .08, R * .09, 0, TAU); c.fill(); } }
    // the nail: a small iron head, bent a little, with its shadow
    const nx = w * (right ? .97 : .5) + (right ? -9 : (r() - .5) * 14), ny = 8.5 * u + 1, nr = right ? 3 : 4.2; c.fillStyle = '#1d0c0870'; c.beginPath(); c.ellipse(nx + 2, ny + 4, nr * 1.1, nr * 1.5, -.5, 0, TAU); c.fill(); c.fillStyle = '#4b4650'; c.strokeStyle = '#1d1016'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(nx, ny, nr, nr * .88, .3, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#a9a4ab'; c.beginPath(); c.ellipse(nx - nr * .3, ny - nr * .35, nr * .38, nr * .22, -.5, 0, TAU); c.fill();
    o.shadowColor = '#12060899'; o.shadowBlur = 5 * k; o.shadowOffsetY = 4 * k; o.shadowOffsetX = 1.5 * k; o.drawImage(g, -M, -M, w + 2 * M, h + 2 * M);
  }
  const papers = () => { for (const e of scr.querySelectorAll('.paper')) safe(() => paper(e)); };

  // ---- screens ----
  const S = {};
  const page = name => `class="page ${name} ${hubOn() ? 'live' : ''}"`; // live: the 3D camp shows behind it

  const NAME = esc(document.title).replace(' ', '<br>'); // the <title> in index.html is the only place the game's name is set
  S.title = () => `<div class="title"><h1>${NAME}</h1>${btn('show', '<span class="big">Start</span>', 'main', 'menu')}<b>Turn your phone sideways</b></div>`;

  // ---- camp overlay: built once, then changed in place so a button never moves away from a finger ----
  const hubOn = () => typeof Hub !== 'undefined' && !!safe(() => Hub.on, false);
  const PER = 5; let tray = 0, camp = {}, ghost = -1e9;
  const html = (id, h) => { const e = $(id); if (e && e.shown !== h) { e.shown = h; e.innerHTML = h; } };
  const spotLine = id => {
    const p = P(), M = missions(), W = week(), pts = safe(() => Meta.points(), 0);
    return { gate: guest() ? Crew.say.host : 'Pick what to play', board: `Missions, ${M.filter(m => p.missions[m.id]).length} of ${M.length} done`, beacon: `${W.name}, ${left(W.endsAt - Date.now())}`,
      shop: `${num(coins())} coins to spend`,
      fire: Crew?.spot(), tent: safe(() => Meta.skillPoints(), 0) ? `${num(Meta.skillPoints())} skill ${Meta.skillPoints() === 1 ? 'point' : 'points'} to spend` : pts > 0 ? `${num(pts)} ${pts === 1 ? 'point' : 'points'} to spend` : `Hunter, ${HEROES[p.hero]?.name || ''}` }[id] || SPOTS[id].text;
  };
  const gives = k => `+${DECOS[k].give[1]}% ${GIVES[DECOS[k].give[0]]}`, placed = k => P().camp?.filter(o => o.k === k).length || 0;
  const decoCard = ([id, d]) => { const open = safe(() => Hub.open(id), false);
    return btn('deco', `${thumb('deco:' + id, { yaw: .35 }, I(DECO[id] || GLYPH.core))}<span>${open ? esc(d.name) : d.need.shop ? price(d.price) : pic('lock') + esc(safe(() => Hub.how(id), 'Locked'))}<small class="${placed(id) ? 'has' : ''}">${placed(id) ? pic('check') : ''}${gives(id)}</small></span>`, open ? '' : 'lock', id, `aria-label="${esc(d.name)}${open ? '' : ', locked'}"`); };
  const campMenu = () => `<div class="camp" id="camp">
    <div class="calm">${btn('show', '', 'chip', 'hunter', 'id="cLvl"')}<div class="tools">${btn('show', '', '', 'shop', 'id="cCoin"')}${btn('drawer', '', 'sq', '', 'id="cMenu"')}</div>
      <div class="drawer" id="cDrop" hidden></div>
      ${btn('spot', '', 'near', '', 'id="cNear"')}<p class="tip" id="cTip" role="status" hidden></p>${btn('show', 'Game modes', 'heard', 'modes')}</div>
    <div class="deco"><div class="line"><h2>Decorate</h2><b class="pill" id="cNum"></b><i class="grow"></i>${btn('done', pic('check') + 'Done', 'main')}</div>
      <div class="gifts" id="cSum"></div>
      <div class="tray">${btn('tray', icon('back'), '', -1, 'id="cPrev" aria-label="Previous page"')}<div id="cList"></div>${btn('tray', icon('back'), 'next', 1, 'id="cNext" aria-label="Next page"')}</div>
      <div class="hand"><b class="pill" id="cHint" role="status"></b><div class="row">${btn('drop', pic('x') + 'Cancel')}${btn('remove', pic('bin') + 'Remove', 'hot', '', 'id="cDel"')}${btn('rotate', pic('rotate') + 'Rotate')}${btn('place', pic('check') + 'Place', 'main', '', 'id="cPut"')}</div></div></div></div>`;
  const levelChip = (L, pts) => `<span class="lvl big ${L.level > 999 ? 'long' : ''}">${num(L.level)}</span><span class="grow"><span class="big cut">${L.level > 99 ? I(GLYPH.star, 'class="ic"') + Math.floor(L.level / 100) + ' ' : ''}${esc(safe(() => Meta.rank(L.level), '') || 'Hunter')}</span>${bar(L.into / L.need)}${pts > 0 ? `<small class="cut">${num(pts)} ${pts === 1 ? 'point' : 'points'} to spend</small>` : `<small class="cut">${num(L.need - L.into)} XP to go</small>`}</span>`;
  const due = () => safe(() => Meta.daily().filter(b => b.done && !b.got).length + Meta.chest().ready, 0);
  function campDraw() {
    const p = P(), L = lvl(), pts = safe(() => Meta.points(), 0), { near, edit, hold } = camp, all = Object.entries(DECOS), pages = Math.ceil(all.length / PER);
    $('camp').className = 'camp' + (edit ? ' edit' : '') + (edit && hold ? ' hold' : '');
    html('cLvl', levelChip(L, pts));
    html('cCoin', price(coins())); $('cCoin').ariaLabel = `Shop, ${num(coins())} coins`;
    const n = due(), line = (ic, t, note = '') => `${ic}<span class="grow">${t}</span>${note}`;
    html('cMenu', icon(camp.open ? 'x' : 'menu') + (n && !camp.open ? `<span class="badge">${n}</span>` : '')); $('cMenu').ariaLabel = `Menu${n ? `, ${n} to collect` : ''}`; $('cMenu').ariaExpanded = !!camp.open; $('cDrop').hidden = !camp.open;
    html('cDrop', btn('show', line(I(GLYPH.chest), 'Bounties', n ? `<span class="badge">${n}</span>` : ''), '', 'bounty') + btn('show', line(I(GLYPH.star), 'Leaderboard'), '', 'board') + btn('show', '', '', 'book', 'id="cBook"') + btn('edit', line(icon('build'), 'Decorate')) + btn('show', line(icon('gear'), 'Settings'), '', 'settings') + btn('show', line(icon('help'), 'How to play'), '', 'help'));
    html('cBook', line(I(GLYPH.hunt), 'Collection', `<small>${p.finds.length} of ${Object.keys(FINDS).length}</small>`));
    $('cTip').hidden = !camp.tip; if (camp.tip) html('cTip', camp.tip === 1 ? '<b class="big">Welcome to your camp</b><span>Drag your left thumb to walk.</span>' : '<b class="big">Follow the arrows</b><span>Walk into the portal to pick a game mode.</span>');
    $('cNear').hidden = !SPOTS[near] || !!camp.tip;
    if (!camp.tip && p.runs === 1 && !p.bought.length && !shopSeen && !SPOTS[near] && !edit) { $('cTip').hidden = false; html('cTip', `<b class="big">You have ${num(coins())} coins</b><span>Walk to the shop and buy something for your camp.</span>`); }
    if (SPOTS[near]) html('cNear', `<span class="big">${esc(SPOTS[near].name)}</span><span class="cut">${esc(spotLine(near))}</span>`);
    if (!edit) return;
    html('cNum', `${num(camp.count)} of ${safe(() => Hub.max(), CAMP.max)} placed`);
    tray = clamp(tray, 0, pages - 1); $('cPrev').disabled = !tray; $('cNext').disabled = tray === pages - 1;
    html('cList', all.slice(tray * PER, tray * PER + PER).map(decoCard).join('')); thumbs();
    const g = safe(() => Meta.gifts(), {}); html('cSum', Object.keys(GIVES).filter(k => g[k]).map(k => `<b class="pill">+${Math.round(g[k] * 100)}% ${GIVES[k]}</b>`).join('') || '<b class="pill">Placed pieces give bonuses</b>');
    if (!hold) return;
    html('cHint', `${esc(DECOS[hold.k]?.name || '')}. ${placed(hold.k) ? 'Bonus already counted' : gives(hold.k)}. ${hold.ok ? 'Drag to move' : 'Move it to a free spot'}`);
    $('cPut').disabled = !hold.ok; $('cDel').hidden = !!hold.isNew;
  }
  function campSet(state) {
    if (!scr || cur !== 'menu') return;
    if (!$('camp') !== !hubOn()) return show('menu'); // the camp started or stopped while the menu was open
    if ($('camp')) { Object.assign(camp, state); campDraw(); }
  }
  const open = a => a === 'endless' ? start(a) : show(a);
  // Hub opens a place on pointerup. The click that follows would land on the new screen, so it is dropped.
  function go(a) { ghost = performance.now(); open(a); ghost = performance.now(); } // again after a slow first drawing, or the same tap also buys what appears under it

  S.menu = () => {
    if (hubOn()) return campMenu();
    const p = P(), L = lvl(), W = week(), M = missions(), pts = safe(() => Meta.points(), 0);
    const done = M.filter(m => p.missions[m.id]).length;
    return `<div class="menu">
      <div class="card chip">${levelChip(L, pts)}</div>
      <nav class="side"><div class="name"><h1>${NAME}</h1>${btn('show', icon('gear'), '', 'settings', 'aria-label="Settings"')}${btn('show', icon('help'), '', 'help', 'aria-label="How to play"')}</div>
      <div class="row">${btn('start', `<span class="big">Endless</span><span>${p.best.wave ? 'Best wave ' + num(p.best.wave) : 'No best yet'}</span>`, 'main endless grow', 'endless')}${btn('show', 'Modes', 'endless', 'modes')}</div>
      <div class="two">
      ${btn('show', `Missions<small>${done} of ${M.length} done</small>`, '', 'missions')}
      ${btn('show', `<span class="cut" style="display:block">${esc(W.name)}</span><small>${left(W.endsAt - Date.now())}</small>`, 'hot', 'weekly', 'aria-label="Weekly event"')}
      ${Crew ? Crew.button() : ''}
      ${btn('show', `Hunter ${pts > 0 ? `<span class="badge">${num(pts)}</span>` : ''}<small>${esc(HEROES[p.hero]?.name || '')}</small>`, '', 'hunter', pts > 0 ? `aria-label="Hunter, ${num(pts)} points to spend"` : '')}
      ${btn('show', `Bounties ${due() ? `<span class="badge">${due()}</span>` : ''}<small>3 every day</small>`, '', 'bounty')}${btn('show', 'Leaderboard<small>Everyone and friends</small>', '', 'board')}
      </div></nav></div>`;
  };

  S.menu.after = () => {
    if (!$('camp')) return;
    camp = {}; campDraw(); safe(() => Hub.tell());
    const f = safe(() => Hub.fresh(), []);
    const w = safe(() => Meta.wanted(), null);
    if (w && !w.got && !w.seen && P().runs) { Meta.seeWanted(); return show('wanted'); } // once a day, after the first run ever
    if (f.length) toast('New for your camp: ' + f.slice(0, 3).join(', ') + (f.length > 3 ? ` and ${f.length - 3} more` : ''));
  };

  // ---- the trading post. The camera shows what is picked: a decoration on the stand, or a whole base ----
  const GOODS = Object.keys(DECOS).filter(k => DECOS[k].price).sort((a, b) => DECOS[a].price - DECOS[b].price);
  const shop = { tab: 'deco', deco: GOODS.find(k => DECOS[k].need.shop), base: 'grove', page: 0 };
  S.shop = d => {
    if (d.deco) { shop.tab = 'deco'; shop.deco = d.deco; }
    shop.page = shop.tab === 'deco' ? Math.floor(GOODS.indexOf(shop.deco) / PER) : 0;
    return `<section ${page('shop')}><header>${btn('show', icon('back'), '', 'menu', 'aria-label="Back to camp"')}<h2>Shop</h2><div class="tabs" id="sTabs"></div><i class="grow"></i><b class="pill gold" id="sCoins"></b></header>
      <div class="card info" id="sInfo" role="status"></div>
      <div class="tray">${btn('shelf', icon('back'), '', -1, 'id="sPrev" aria-label="Previous page"')}<div id="cList"></div>${btn('shelf', icon('back'), 'next', 1, 'id="sNext" aria-label="Next page"')}</div></section>`;
  };
  function shopDraw() {
    if (cur !== 'shop') return;
    const deco = shop.tab === 'deco', id = shop[shop.tab], all = deco ? GOODS : Object.keys(BASES), it = (deco ? DECOS : BASES)[id], p = P(), have = coins();
    const has = k => deco ? safe(() => Hub.open(k), false) : p.bases.includes(k), pages = Math.ceil(all.length / PER);
    html('sTabs', [['deco', 'Decorations'], ['base', 'Bases']].map(([k, t]) => btn('tab', t, k === shop.tab ? 'main' : '', k, `aria-pressed="${k === shop.tab}"`)).join(''));
    html('sCoins', price(have));
    shop.page = clamp(shop.page, 0, pages - 1); $('sPrev').hidden = $('sNext').hidden = pages < 2; $('sPrev').disabled = !shop.page; $('sNext').disabled = shop.page === pages - 1;
    html('cList', all.slice(shop.page * PER, shop.page * PER + PER).map(k => { const o = (deco ? DECOS : BASES)[k];
      return btn('look', `${deco ? thumb('deco:' + k, { yaw: .35 }, I(DECO[k] || GLYPH.core)) : `<i class="thumb"><img src="img/${k}.jpg" alt="" draggable="false"></i>`}<span>${has(k) ? pic('check') + (deco ? 'Owned' : p.base === k ? 'Home' : 'Owned') : price(o.price)}</span>`, k === id ? 'on' : '', k, `aria-label="${esc(o.name)}, ${has(k) ? 'owned' : num(o.price) + ' coins'}" aria-pressed="${k === id}"`); }).join(''));
    const short = it.price - have, note = deco ? (has(id) ? `${num(placed(id))} placed. ` : it.need.shop ? '' : 'Or free: ' + safe(() => Hub.how(id), '') + '. ') + 'Only the first one counts.'
      : `Holds ${it.hold} decorations.${it.bonus ? ` Runs pay ${Math.round(it.bonus * 100)}% more coins.` : ''}`;
    const main = has(id) ? (deco ? btn('put', pic('build') + 'Place it', 'main') : p.base === id ? btn('home', 'You live here', '', '', 'disabled') : btn('home', 'Move in', 'main')) : short > 0 ? btn('buy', `${num(short)} coins short`, 'lock') : btn('buy', 'Buy for ' + price(it.price), 'main');
    html('sInfo', `<h3>${esc(it.name)}</h3>${deco ? `<p><b class="pill gold">${gives(id)}</b> while placed</p>` : `<p>${esc(it.text)}</p>`}<p>${esc(note)}</p>${main}`);
    safe(() => Hub.show(deco ? '' : id, deco ? id : '')); thumbs();
  }
  S.shop.after = shopDraw;

  // ---- hunter: 3 pages with the same header ----
  const hunterHead = (on, extra) => { const sp = safe(() => Meta.skillPoints(), 0), pts = safe(() => Meta.points(), 0);
    return `<header>${btn('show', icon('back'), '', 'menu', 'aria-label="Back to menu"')}<div class="tabs">${[['hunter', 'Hunter', pts], ['tree', 'Skills', sp], ['stars', 'Rank', 0]].map(([k, t, n]) => btn('show', t + (n && k !== on ? `<span class="badge">${num(n)}</span>` : ''), k === on ? 'main' : '', k, `aria-pressed="${k === on}"`)).join('')}</div><i class="grow"></i>${extra}</header>`; };
  const heroPic = (k, o) => { const p = P(), c = safe(() => Meta.COATS[p.coat]) || { main: '#1c8c86', dark: '#0f5d5c' }; return thumb(`hunter:${k}:${c.main.slice(1)}:${c.dark.slice(1)}:${HEROES[k].weapon}:`, o); };
  const ptsPill = n => `<b class="pill ${n ? 'gold' : ''}">${num(n)} ${n === 1 ? 'point' : 'points'}</b>`;
  S.hunter = () => {
    const p = P(), L = lvl().level, pts = safe(() => Meta.points(), 0), coats = safe(() => Meta.COATS, {}), spent = Object.values(p.stats).some(v => v > 0);
    const heroes = Object.entries(HEROES).map(([k, h]) => btn('hero', `${heroPic(k, { yaw: -1.05, from: .42 })}<span>${L >= h.level ? esc(h.name) : pic('lock') + num(h.level)}</span>`,
      k === p.hero ? 'on' : L >= h.level ? '' : 'lock', k, `aria-label="${esc(h.name)}${L >= h.level ? '' : ', joins at level ' + h.level}" aria-pressed="${k === p.hero}"`)).join('');
    const stats = Object.entries(STATS).map(([k, s]) => `<div class="card stat"><div><b>${s.name} <em>${num(p.stats[k])}</em></b><small class="cut">${s.text} +${Math.round(safe(() => Meta.bonus(k), 0) * 100)}%</small></div>
      ${btn('stat', '+', '', k + ':1', `aria-label="Add 1 to ${s.name}" ${pts < 1 ? 'disabled' : ''}`)}${btn('stat', '+10', '', k + ':10', `aria-label="Add 10 to ${s.name}" ${pts < 1 ? 'disabled' : ''}`)}</div>`).join('');
    const powers = Object.entries(POWERS).map(([k, w]) => { const n = safe(() => Meta.powerLevel(k), 0) || 0;
      return btn('power', `${I(GLYPH[k])}<span><b>${esc(w.name)}</b><small class="cut">${n ? 'Level ' + n : 'Beat ' + esc(BOSSES[w.boss].name)}</small></span>`, n ? (p.power === k ? 'on' : '') : 'lock', k, `aria-pressed="${p.power === k}"`); }).join('');
    const all = Object.entries(coats), per = 3; if (coatPage * per >= all.length) coatPage = 0;
    const sw = all.slice(coatPage * per, coatPage * per + per).map(([k, c]) => btn('coat', '', (p.coats.includes(k) ? '' : 'off') + (p.coat === k ? ' worn' : ''), k,
      `style="background-color:${esc(c.main)};border-color:${esc(c.dark)}" aria-label="${esc(c.name)} coat${p.coats.includes(k) ? '' : ', locked'}" aria-pressed="${p.coat === k}"`)).join('') + btn('coats', 'More', '', '', 'aria-label="More coats"');
    const h = HEROES[p.hero] || HEROES.vex;
    return `<section ${page('hunter')}>${hunterHead('hunter', ptsPill(pts) + btn('refund', pic('refund') + 'Reset', '', '', spent ? '' : 'disabled'))}
      <main><div class="col"><div class="stand">${hubOn() ? '' : '<canvas id="port"></canvas>'}<p><b>${esc(h.name)}, ${esc(WEAPONS[h.weapon].name)}.</b> ${esc(h.text)}</p></div><div class="heroes">${heroes}</div></div>
      <div class="col">${stats}</div><div class="col"><div class="powers">${powers}</div><div class="coats">${sw}</div></div></main></section>`;
  };
  S.hunter.after = () => { const p = P(); paint('port', (c, w, h) => Art.portrait(c, w, h - 22, { hero: p.hero, coat: p.coat })); };

  S.tree = () => {
    const h = P().hero, T = safe(() => Meta.tree(h), [0, 0, 0, 0, 0, 0]), pts = safe(() => Meta.skillPoints(), 0), next = SKILL_EVERY - lvl().level % SKILL_EVERY;
    const node = (n, i) => { const cap = i % 3 === 2, max = cap ? SKILL_CAP : SKILL_MAX, have = T[i], full = have >= max, open = safe(() => Meta.skillOpen(h, i), false);
      const what = cap ? n[1] : `+${n[2]}% ${GAINS[n[1]]} a point${have ? `<b> Now +${have * n[2]}%</b>` : ''}`;
      const foot = full ? pic('check') + (cap ? 'Learned' : 'Full') : !open ? `Needs ${SKILL_NEED} points before it` : cap ? `Costs ${SKILL_CAP} points` : `<i class="pips">${Array.from({ length: max }, (_, q) => `<u class="${q < have ? 'on' : ''}"></u>`).join('')}</i>`;
      return btn('learn', `<b class="big">${esc(n[0])}</b><span>${what}</span><small>${foot}</small>`, `node ${cap ? 'cap' : ''} ${full ? 'full' : !open ? 'lock' : pts >= (cap ? SKILL_CAP : 1) ? 'can' : ''}`, i); };
    return `<section ${page('tree')}>${hunterHead('tree', ptsPill(pts) + btn('unlearn', pic('refund') + 'Reset', '', '', T.some(Boolean) ? '' : 'disabled'))}
      <main><div class="card who">${heroPic(h, { yaw: -1.05, px: 260 })}<h3>${esc(HEROES[h].name)}</h3><p>Every hunter has a tree. Points are shared, and Reset is free.</p><b class="pill">Next point in ${next} ${next === 1 ? 'level' : 'levels'}</b></div>
      <div class="paths">${SKILLS[h].map((path, q) => `<div class="path">${path.map((n, i) => node(n, q * 3 + i)).join('')}</div>`).join('')}</div></main></section>`;
  };

  S.stars = () => {
    const L = lvl(), n = safe(() => Meta.starCount(L.level), 0), to = (n + 1) * 100;
    const cell = (q, i) => `<div class="card ${i < n ? 'got' : i === n ? 'next' : ''}"><i>${i < n ? I(GLYPH.star) : pic('lock')}</i><div><b>${esc(q.name)}</b><small>${esc(q.text)}</small></div><span class="pill">${num((i + 1) * 100)}</span></div>`;
    return `<section ${page('stars')}>${hunterHead('stars', `<b class="pill gold">${price(STAR_COINS * Math.min(10, n + 1))} at level ${num(to)}</b>`)}
      <main><div class="rankline"><span class="big">${esc(safe(() => Meta.rank(L.level), 'Hunter'))}</span>${bar((L.level - n * 100 + L.into / L.need) / 100)}<b>${n >= STARS.length ? `Star ${num(n + 1)} adds 5% XP and coins` : `Level ${num(L.level)} of ${num(to)}`}</b></div>
      <div class="stars">${STARS.map(cell).join('')}</div></main></section>`;
  };

  // ---- game modes ----
  const MD = k => P().modes?.[k], beaten = t => +MD('hunt')?.[t] || 0;
  const modeOpen = k => safe(() => Meta.modeOpen?.(k)) ?? (lvl().level >= MODES[k].level);
  const modeBest = k => { const v = k === 'endless' ? P().best.wave : k === 'hunt' ? Object.keys(MD(k) || {}).length : MD(k);
    return k === 'hunt' ? `${num(v)} of ${BEASTS.length} trophies` : MODES[k].score ? MODES[k].score(v) : !v ? 'No best yet' : `${MODES[k].best} ${k === 'heist' ? COIN : ''}${k === 'rush' ? mss(v) : num(v)}`; };
  const INKS = { endless: '#4f9088', heist: '#7d6a94', rush: '#b5533c', hunt: '#83975a', defence: '#cf9a3c' };
  S.modes = () => `<section ${page('modes')}>${head('Game modes')}<main>${Object.entries(MODES).map(([k, m], i) => { const open = modeOpen(k);
    return btn('mode', `${sheet(open ? 'tan' : 'old', k, `data-right="1" data-slot="${i}" data-ink="${INKS[k]}"`)}<span class="top">${thumb('icon:' + k, { yaw: -.25, px: 190 }, I(GLYPH[k]))}</span><span class="txt"><b class="big">${esc(m.name)}</b><span>${esc(m.text)}</span><small>${open ? modeBest(k) : pic('lock') + 'Level ' + m.level}</small></span>`, open ? '' : 'lock', k); }).join('')}</main></section>`;
  S.hunt = () => `<section ${page('hunt')}>${head('Trophy Hunt', '', 'modes')}<main>${BEASTS.map((t, i) => { const b = BOSSES[t], n = beaten(t), up = placed(b.trophy);
    return btn('start', `${sheet('tan', 'beast' + t, `data-slot="${i}" data-ink="${BIOMES[b.biome].dark}"`)}<span class="kind">Wanted</span><span class="top">${thumb('boss:' + t, { yaw: -1.2, px: 220 }, I(GLYPH.hunt))}</span><b class="big">${esc(b.name)}</b><small>${esc(BIOMES[b.biome].name)}</small><span class="grow">${esc(b.text)}</span><small class="${n || up ? 'has' : ''}">${up ? 'Trophy mounted' : n ? `Beaten ${n === 1 ? 'once' : num(n) + ' times'}` : 'Not beaten yet'}</small><b class="tag"><i>Reward </i>${gives(b.trophy)}</b>`, '', 'hunt:' + t); }).join('')}</main></section>`;

  // ---- settings: opens from the camp and from a paused run ----
  const STYLE = () => safe(() => Sfx.STYLES, {}), vol = () => P().vol ||= { music: 70, fx: 70 };
  const slider = (k, t) => `<div class="vol"><div class="row"><b class="big grow">${t}</b><b class="big" id="n-${k}"></b></div><div class="slide" id="v-${k}" role="slider" tabindex="0" aria-label="${t}" aria-valuemin="0" aria-valuemax="100"><div class="bar"><i></i></div><u></u></div></div>`;
  S.settings = d => `<section class="page settings ${hubOn() || d.from === 'pause' ? 'live' : ''}">${head('Settings', btn('show', 'Controls', 'cool', 'controls'), d.from)}<main><div class="card"><h3>Music style</h3><p id="mText" role="status"></p><div id="mList"></div></div>
    <div class="card" id="sSound">${slider('music', 'Music')}${slider('fx', 'Sound effects')}${btn('sound', '', '', '', 'id="sOn"')}${safe(() => Meta.canBuzz(), false) ? btn('buzz', '', '', '', 'id="sBuzz"') : ''}${safe(() => Sfx.CREDITS?.length, 0) ? `<div class="row links">${btn('show', 'Sound credits', 'quiet', 'credits')}${APP ? btn('show', 'Privacy', 'quiet', 'privacy') : ''}</div>` : ''}</div></main></section>`;
  S.credits = () => `<section class="page settings ${hubOn() || was === 'pause' ? 'live' : ''}">${head('Sound credits', '', 'settings')}<main style="display:block"><div class="card scroll">${safe(() => Sfx.CREDITS, []).map(t => `<p>${esc(t)}</p>`).join('')}</div></main></section>`;
  // aim assist and thumb sticks. P.ctl holds the choices, core.js reads them
  const CTL = { aid: ['Aim assist', 'Bends your shots toward the enemy you point at.', ['Off', 'Low', 'Normal', 'High']], size: ['Stick size', 'How far your thumb has to move.', ['Small', 'Normal', 'Large']], fix: ['Stick position', 'Starts under your thumb, or stays in one place.', ['Under thumb', 'Fixed']] };
  S.controls = () => `<section class="page settings controls ${hubOn() || was === 'pause' ? 'live' : ''}">${head('Controls', '', 'settings')}<main><div class="card" id="ctlList"></div></main></section>`;
  const ctlDraw = () => html('ctlList', Object.entries(CTL).map(([k, [t, text, opts]]) => `<div class="row"><div class="grow"><b class="big">${t}</b><p>${text}</p></div><div class="opts" role="group" aria-label="${t}">${opts.map((o, i) => btn('ctl', o, i === +P().ctl[k] ? 'on' : '', k + ':' + i, `aria-pressed="${i === +P().ctl[k]}"`)).join('')}</div></div>`).join(''));
  S.controls.after = ctlDraw;
  // Core blocks touchmove, so a sheet scrolls by hand. A turned stage: down is to the left of the screen. No swing after the finger lifts
  function scroller() { const e = scr.querySelector('.scroll'); let at = null; const y = ev => $('stage').classList.contains('rot') ? -ev.clientX : ev.clientY;
    e.addEventListener('pointerdown', ev => { if (ev.pointerType !== 'mouse') { at = y(ev); try { e.setPointerCapture(ev.pointerId); } catch {} } }); e.addEventListener('pointermove', ev => { if (at !== null) { e.scrollTop += at - y(ev); at = y(ev); } }); for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, () => { at = null; }); }
  S.credits.after = scroller;
  function setDraw() {
    if (cur !== 'settings') return;
    const p = P(), on = p.music || 'planet';
    html('mList', Object.entries(STYLE()).map(([k, m]) => btn('music', esc(m.name), k === on ? 'on' : '', k, `aria-pressed="${k === on}"`)).join('')); html('mText', esc(STYLE()[on]?.text || ''));
    for (const k of ['music', 'fx']) { const n = vol()[k], e = $('v-' + k); $('n-' + k).textContent = n; e.ariaValueNow = n; e.style.setProperty('--v', n / 100); }
    $('sSound').classList.toggle('off', !!p.mute); $('sOn').className = p.mute ? '' : 'cool'; html('sOn', pic(p.mute ? 'mute' : 'sound') + (p.mute ? 'Sound is off' : 'Sound is on'));
    if ($('sBuzz')) { $('sBuzz').className = p.buzz ? 'cool' : ''; html('sBuzz', p.buzz ? 'Vibration is on' : 'Vibration is off'); }
  }
  const setMute = on => { P().mute = on; safe(() => Sfx.mute(on)); };
  const hear = () => { if (data.from !== 'pause') safe(() => Sfx.music(true, .1, 'camp')); }; // a run always has its music on
  S.settings.after = () => {
    setDraw();
    for (const k of ['music', 'fx']) { const e = $('v-' + k); let finger = null;
      const set = n => { n = clamp(Math.round(n), 0, 100); vol()[k] = n; if (n && P().mute) setMute(false); safe(() => Sfx.volume?.(vol().music / 100, vol().fx / 100)); hear(); setDraw(); };
      const done = () => { save(); if (k === 'fx') { safe(() => Sfx.play('shot_blaster')); setTimeout(() => safe(() => Sfx.play('gold')), 160); } };
      // a turned stage puts the track upright on the screen: left is up. 16 = half the knob
      const to = ev => { const r = e.getBoundingClientRect(), up = $('stage').classList.contains('rot'); set(100 * (up ? ev.clientY - r.top - 16 : ev.clientX - r.left - 16) / ((up ? r.height : r.width) - 32)); };
      e.addEventListener('pointerdown', ev => { if (finger !== null || ev.button) return; finger = ev.pointerId; try { e.setPointerCapture(finger); } catch {} to(ev); });
      e.addEventListener('pointermove', ev => { if (ev.pointerId === finger) to(ev); });
      for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, ev => { if (ev.pointerId === finger) { finger = null; done(); } });
      e.addEventListener('keydown', ev => { const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, Home: -100, End: 100 }[ev.key]; if (by) { ev.preventDefault(); ev.stopPropagation(); set(vol()[k] + by); done(); } });
    }
  };

  // ---- daily bounties and the weekly chest ----
  const midnight = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; };
  let prize = null;
  const lawPic = w => `<i class="top">${thumb('foe:' + w.t, { yaw: -.5, px: 300 }, I(GLYPH.hunt))}</i>`, law = () => safe(() => Meta.wanted(), null);
  const lawPaper = w => `<div class="poster law">${sheet('tan', w.name, 'data-slot="1" data-ink="#b5533c"')}<b class="big">${w.got ? 'Caught' : 'Wanted'}</b>${lawPic(w)}<span class="big">${esc(w.name)}</span><small>${w.got ? 'A new one rides in tomorrow' : num(w.coins) + ' coins'}</small></div>`;
  const days = w => { const n = Math.min(w.streak, WANTED.days), done = w.got ? n : n - 1; return `<div class="days">${Array.from({ length: WANTED.days }, (_, i) => `<span class="${i < done ? 'got' : i === done && !w.got ? 'on' : ''}"><small>Day ${i + 1}</small><b>${i < done ? pic('check') : num(WANTED.coins + WANTED.step * i)}</b></span>`).join('')}</div>`; };
  S.wanted = () => { const w = law(); return `<section class="scrim end wanted">${lawPaper(w)}<div class="sum"><h2>Today's bounty</h2>
      <p>${esc(w.name)} shows up in wave ${WANTED.stage} of Endless and the weekly event. Bring them down for ${price(w.coins)} and ${num(w.xp)} XP.</p>
      <div class="card sheet"><b class="big">${w.streak > 1 ? `Day ${num(w.streak)} in a row` : 'Come back every day for more'}</b>${days(w)}</div>
      <div class="row">${btn('start', 'Go hunting', 'main', 'endless')}${btn('show', 'Later', '', 'menu')}</div></div></section>`; };
  S.bounty = () => {
    const list = safe(() => Meta.daily(), []), c = safe(() => Meta.chest(), { n: 0, ready: 0 }), xp = safe(() => Meta.bountyXp(), 0), W = week();
    const row = (b, i) => `<div class="card job ${b.got ? 'got' : ''}"><div class="grow"><b class="big">${esc(b.text)}</b>${bar(b.have / b.n)}<small>${num(b.have)} of ${num(b.n)}</small></div>${b.got ? `<b class="pill">${pic('check')}Paid</b>` : btn('collect', b.done ? 'Collect' : `${price(BOUNTY_COINS)}<small>+${num(xp)} XP</small>`, b.done ? 'main' : '', i, b.done ? '' : 'disabled')}</div>`;
    return `<section ${page('bounty')}>${head('Bounties', `<b class="pill">New ones in ${left(midnight()).replace(' left', '')}</b>`)}
      <main>${law() ? `<button type="button" class="lawbtn" data-act="show" data-arg="wanted" aria-label="Today's bounty: ${esc(law().name)}">${lawPaper(law())}</button>` : ''}<div class="col">${list.map(row).join('')}</div>
      <div class="card vault">${thumb(prize ? 'icon:chestopen' : 'icon:chest', { yaw: -.35, px: 260 }, I(GLYPH.chest))}<div><h3>${prize ? 'Your chest' : 'Weekly chest'}</h3>
      ${prize ? `<p>${price(prize.coins)} coins</p><p>${num(prize.xp)} XP</p>${prize.deco ? `<p>${esc(DECOS[prize.deco].name)} for your camp</p>` : ''}` : `<p>Finish ${CHEST_NEED} bounties in a week for ${num(CHEST_COINS)} coins, ${num(safe(() => Meta.chestXp(), 0))} XP and a decoration.</p>`}
      ${bar(c.n / CHEST_NEED)}<b>${num(c.n)} of ${CHEST_NEED}, ${left(W.endsAt - Date.now())}</b>${c.ready ? btn('chest', 'Open', 'main') : ''}</div></div></main></section>`;
  };
  S.bounty.after = () => { prize = null; };

  // ---- leaderboard with a friends filter ----
  const lb = { kind: 'wave', friends: false, page: 0, pages: 1, find: null };
  const LB = { wave: ['Best wave', r => `<b>Wave ${num(r.a)}</b><small>${num(r.b)}</small>`], week: ['This week', r => `<b>${num(r.a)}</b><small>Wave ${num(r.b)}</small>`], level: ['Level', r => `<b>Level ${num(r.a)}</b><small>Wave ${num(r.b)}</small>`],
    rush: ['Boss Rush', r => `<b>${mss(r.a)}</b><small>Level ${num(r.b)}</small>`] };
  const PAGE = 5;
  const starBtn = (id, on, name) => btn('friend', I(GLYPH.star), 'sq ' + (on ? 'on' : 'offstar'), id, `aria-label="${on ? 'Remove' : 'Add'} ${esc(name)} ${on ? 'from' : 'to'} friends" aria-pressed="${on}"`);
  const PRIVACY = ['Your saved game stays on this iPhone, in your own iPhone backups and in your own iCloud, so your other iPhones can use it. The game has no accounts, ads or tracking, and no server of its own.',
    'If you say yes, your best wave, weekly score, level and Boss Rush time go to Apple Game Center, where other players can see them with your Game Center name. Stop sharing on the leaderboard screen at any time.',
    'Apple handles Game Center data under its own privacy policy. Remove scores or your profile in the Game Center settings on your iPhone.',
    'Questions: Planetpoachers@gmail.com'];
  const APP = window.GC; // set in the iPhone app only
  S.board = () => `<section ${page('lead')}><header>${btn('show', icon('back'), '', 'menu', 'aria-label="Back to menu"')}<div class="tabs" id="lTabs"></div><i class="grow"></i><div class="tabs" id="lWho"></div></header>
      <main><div class="card"><ol id="lRows"><li>Loading scores</li></ol><div class="row">${btn('lpage', icon('back'), 'sq', -1, 'id="lPrev" aria-label="Previous page"')}<b class="grow" id="lNote"></b>${btn('lpage', icon('back'), 'sq next', 1, 'id="lNext" aria-label="Next page"')}</div></div>
      <div class="card find"><h3>Friends</h3>${APP ? `<p>Friends come from Game Center.</p>${btn('gcfriend', 'Add a friend', 'cool')}<div id="lShare"></div>${btn('show', 'Privacy', '', 'privacy')}` : `<p>Tap a star to add a friend, or search by name.</p><form class="row"><input id="who" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="Name" aria-label="Friend's name">${btn('find', 'Find', 'cool')}</form><div id="lFound" role="status"></div>`}</div></main></section>`;
  async function boardDraw() {
    if (cur !== 'board') return;
    html('lTabs', Object.entries(LB).map(([k, v]) => btn('lkind', v[0], k === lb.kind ? 'main' : '', k, `aria-pressed="${k === lb.kind}"`)).join(''));
    html('lWho', [['', 'Everyone'], ['1', 'Friends']].map(([k, t]) => btn('lwho', t, !!k === lb.friends ? 'main' : '', k, `aria-pressed="${!!k === lb.friends}"`)).join(''));
    html('lFound', lb.find === null ? '' : lb.find.length ? lb.find.map(f => `<div class="row"><b class="grow cut">${esc(f.name)}</b>${starBtn(f.id, f.friend, f.name)}</div>`).join('') : 'Nobody found. People show up here once the game is shared with them.');
    if (APP) {
      html('lShare', APP.asked() ? btn('sharing', APP.sharing() ? 'Stop sharing my scores' : 'Share my scores', '', APP.sharing() ? '' : 1) : '');
      if (APP.on && !APP.asked()) {
        html('lRows', `<li class="ask"><div><p>Put your scores on the leaderboard? Everyone who plays can see your Game Center name, best wave, weekly score, level and Boss Rush time.</p><div class="row">${btn('sharing', 'Yes, share them', 'main', 1)}${btn('sharing', 'No thanks')}</div></div></li>`);
        $('lPrev').disabled = $('lNext').disabled = true; return;
      }
    }
    const s = seq, want = JSON.stringify([lb.kind, lb.friends, lb.page]); let d = null, on = true;
    try { await Meta.cloudReady(); d = await Meta.board(lb.kind, lb.friends, lb.page, PAGE); on = Meta.boardOn; } catch { d = { rows: [], pages: 0, page: 0 }; on = Meta.boardOn; }
    if (s !== seq || want !== JSON.stringify([lb.kind, lb.friends, lb.page])) return;
    lb.page = d.page; lb.pages = d.pages;
    html('lRows', d.rows.map(r => `<li class="${r.me ? 'me' : ''}"><span class="rank">${r.rank}</span><span class="grow cut">${esc(r.name)}${r.me ? ' (you)' : ''}</span><span class="val">${LB[lb.kind][1](r)}</span>${r.me || APP ? '' : starBtn(r.id, r.friend, r.name)}</li>`).join('')
      || `<li>${!on ? APP ? 'Sign in to Game Center in the Settings app to see scores.' : 'The leaderboard needs the game open in Claude and signed in.' : lb.friends ? 'No friends on this board yet.' : 'No scores yet. Set the first one.'}</li>`);
    html('lNote', d.mine ? `You are number ${num(d.mine)}` : ''); $('lPrev').disabled = !d.page; $('lNext').disabled = d.page >= d.pages - 1;
  }
  S.privacy = d => `<section ${page('lead')}>${head('Privacy', '', d.back)}<main style="display:block"><div class="card scroll">${PRIVACY.map(t => `<p>${esc(t)}</p>`).join('')}</div></main></section>`;
  S.privacy.after = () => scroller();
  S.board.after = () => { lb.find = null; boardDraw(); };

  S.missions = () => {
    const M = missions(), p = P(), done = M.filter(m => p.missions[m.id]).length;
    const cards = M.map((m, i) => { const open = safe(() => Meta.missionOpen(m.id), false), fin = p.missions[m.id];
      return btn('mission', `<canvas id="mp${i}"></canvas><span class="no big">${fin ? icon('check') : open ? i + 1 : icon('lock')}</span><span class="txt"><b>${esc(m.name)}</b><small class="cut">${fin ? 'Done' : open ? esc(goalText(m)) : 'Finish mission ' + i}</small></span>`, fin ? 'fin' : open ? 'next' : 'lock', m.id, open ? '' : 'disabled'); }).join('');
    return `<section ${page('missions')}>${head('Missions', `<b class="pill">${done} of ${M.length} done</b>`)}<main>${cards}</main></section>`;
  };
  S.missions.after = () => missions().forEach((m, i) => paint('mp' + i, (c, w, h) => missionArt(c, w, h, m)));
  function missionArt(c, w, h, m) {
    if (m.type === 'boss') return Art.bossPortrait(c, w, h, m.boss);
    const s = Math.min(w, h); c.translate((w - s) / 2, (h - s) / 2); Art.planetIcon(c, s, s, m.biome, hash(m.id));
  }

  const missionOf = d => { const id = d?.id ?? d?.mid ?? d; return missions().find(m => m.id === id); };
  const goalText = m => ({ waves: `Survive ${m.goal} waves`, survive: `Survive ${m.goal} seconds`, cores: `Collect ${m.goal} cores`, boss: `Beat ${BOSSES[m.boss]?.name || 'the boss'}` })[m.type] || '';
  S.brief = d => {
    const m = missionOf(d); if (!m) return S.missions();
    return `<section ${page('brief')}><header>${btn('show', icon('back'), '', 'missions', 'aria-label="Back to missions"')}<h2 class="cut">${esc(m.name)}</h2></header>
      <main><div class="art"><canvas id="bart"></canvas></div><div class="card"><p>${esc(m.before)}</p><div class="goal"><b class="big">${esc(goalText(m))}</b><span class="pill">${esc(BIOMES[m.biome]?.name || '')}</span>${m.dark ? '<span class="pill">In the dark</span>' : ''}<span class="pill gold">${num(m.xp)} XP</span>${P().missions[m.id] ? '' : `<span class="pill gold">${price(MISSION_COINS)}</span>`}</div>${btn('start', 'Start', 'main', 'mission:' + m.id)}</div></main></section>`;
  };
  S.brief.after = d => { const m = missionOf(d); if (m) paint('bart', (c, w, h) => missionArt(c, w, h, m)); };

  S.weekly = () => {
    const W = week(), p = P(), mine = p.weekly.id === W.id ? p.weekly : { best: 0, claimed: 0 };
    const XP = safe(() => Meta.WEEK_XP) || [300, 700, 1500]; // same as WEEK_XP in meta.js
    const prize = i => `${num(XP[i])} XP${i ? '' : ', coat'}`;
    return `<section ${page('weekly')}>${head(esc(W.name), `<b class="pill">${left(W.endsAt - Date.now())}</b>${btn('start', 'Start', 'main', 'weekly', 'style="min-width:20%"')}`)}
      <main><div class="col">${W.mods.map(k => `<div class="card rule"><b class="big">${esc(EVENT_MODS[k]?.name || '')}</b><p>${esc(EVENT_MODS[k]?.text || '')}</p></div>`).join('')}<div class="card rule boss">${thumb('boss:' + W.boss, { yaw: -1.2 })}<span><small>Boss</small><b class="big">${esc(BOSSES[W.boss]?.name || '')}</b></span></div>
      <div class="tiers">${W.tiers.map((s, i) => `<div class="card ${mine.best >= s ? 'got' : ''}"><b class="big">${num(s)}</b><small>${esc(prize(i))}</small></div>`).join('')}</div></div>
      <div class="card board"><div class="row"><b class="big grow">Top hunters</b><span>Your best ${num(mine.best)}</span></div><ol id="board"><li>Loading scores</li></ol></div></main></section>`;
  };
  S.weekly.after = async () => {
    const s = seq; let rows = [], on = true;
    try { rows = (await Meta.board('week')).rows; on = Meta.boardOn; } catch { on = false; }
    if (s !== seq) return;
    $('board').innerHTML = rows.slice(0, 8).map((r, i) => `<li class="${r.me ? 'me' : ''}"><span class="rank">${i + 1}</span><span class="grow cut">${esc(r.name)}</span><span>${num(r.a)}</span></li>`).join('')
      || `<li>${on ? 'No scores yet. Set the first one.' : 'Scores are saved on this phone only.'}</li>`;
  };

  // what the run has so far
  const buildRow = gun => { const b = safe(() => Core.build(), []); return `<div class="build" aria-label="This run so far">${gun ? `<span class="pill gold">${esc(gun)}</span>` : ''}${b.map(([k, n]) => `<span class="pill">${I(GLYPH[PERKS[k].glyph])}${esc(PERKS[k].name)}${n > 1 ? ' x' + num(n) : ''}</span>`).join('')}${safe(() => Core.curses(), []).map(t => `<span class="pill bad">${esc(t)}</span>`).join('')}</div>`; };
  S.pause = () => `<section class="scrim pause"><h2>Paused</h2><div class="card">${buildRow()}<div class="row">${btn('resume', 'Resume', 'main')}${btn('quit', 'Quit run')}${btn('show', 'Settings', '', 'settings')}</div></div>${netOn() ? '<p>Your crew keeps playing.</p>' : ''}</section>`;

  const STICKS = `<rect x="3" y="11" width="42" height="26" rx="4"/><circle cx="14" cy="24" r="7" ${K}/><circle cx="12" cy="22" r="4" ${Y}/><circle cx="34" cy="24" r="7" ${K}/><circle cx="37" cy="23" r="4" fill="#e8482f"/>`;
  S.help = d => `<section ${page('help')}><header>${d?.next ? '' : btn('show', icon('back'), '', 'menu', 'aria-label="Back to menu"')}<h2 class="grow">How to play</h2>${d?.next ? btn('start', 'Got it, start', 'main', d.next) : ''}</header><main class="facts">
    <div class="card"><i class="top">${I(STICKS)}</i><h3>Move and shoot</h3><p>Left thumb moves. Right thumb aims and fires.</p></div>
    <div class="card"><i class="top gold">${I(GLYPH.boot)}${I(GLYPH.ram)}</i><h3>Dash and power</h3><p>Dash away from danger. Beat a boss to take its power.</p></div>
    <div class="card"><i class="top red">${I(GLYPH.core)}</i><h3>Survive waves</h3><p>Pick 1 of 3 upgrades after a wave. A boss comes every ${BOSS_EVERY} waves.</p></div></main></section>`;

  // a small picture of what the next level brings
  const upPic = key => { const [k, id] = key.split(':'), h = id && HEROES[id], c = k === 'coat' && Meta.COATS[id]; return k === 'hero' ? thumb(`hunter:${id}:1c8c86:0f5d5c:${h.weapon}:`, { yaw: -1.05, px: 120 }) : c ? thumb(`hunter:${P().hero}:${c.main.slice(1)}:${c.dark.slice(1)}:${HEROES[P().hero].weapon}:`, { yaw: -1.05, px: 120 }) : k === 'deco' ? thumb('deco:' + id, { yaw: .35, px: 120 }) : `<i class="thumb">${I(GLYPH[id] || GLYPH.star)}</i>`; };
  const FORM = { t: mss }; // how a number on the end screen reads while it counts up
  S.end = d => {
    const m = d.mode === 'mission' && missionOf(d.mid), extra = [];
    if (d.caught) extra.push(`${d.caught.name} caught +${num(d.caught.coins)} coins`);
    if (d.find) extra.push('Rare find: ' + FINDS[d.find].name);
    if (d.firstPay) extra.push(`First bounty +${num(FIRST.coins)} coins`);
    if (d.newBest && P().runs > 1) extra.push('New best');
    if (d.mode === 'endless' && !d.won && !d.newBest && P().best.wave > d.wave) extra.push(`${num(P().best.wave - d.wave)} ${P().best.wave - d.wave === 1 ? 'wave' : 'waves'} short of your best`);
    if (d.dailyBonus) extra.push('First run today +' + num(d.dailyBonus) + ' XP');
    if (d.missionXp) extra.push('Mission +' + num(d.missionXp) + ' XP');
    if (d.weeklyXp) extra.push('Weekly +' + num(d.weeklyXp) + ' XP');
    if (d.coat) extra.push((safe(() => Meta.COATS[d.coat].name, '') || 'New') + ' coat unlocked');
    if (d.stars > 0) extra.unshift('New star. ' + (STARS[safe(() => Meta.starCount(lvl().level), 1) - 1]?.name || 'More XP and coins'));
    for (const b of d.bounties || []) extra.push('Bounty done: ' + b);
    const p = P(), c = safe(() => Meta.COATS[p.coat]) || { main: '#1c8c86', dark: '#0f5d5c' }, h = HEROES[p.hero] || HEROES.vex;
    const cell = (v, t, f) => `<div><span class="big" data-n="${Math.round(+v || 0)}" data-f="${f || ''}">${(FORM[f] || num)(v)}</span>${t}</div>`;
    const kills = cell(d.kills, 'Kills'), xp = cell(d.xpTotal ?? d.xp, 'XP earned'), pay = cell(d.coins, COIN + 'Coins'), beast = BOSSES[d.beast ?? d.mid], all = BEASTS.length, won = d.won;
    // each mode: title, a line under it, 3 or 4 numbers, the line on the poster
    const E = { heist: () => [won ? 'Clean getaway' : 'Caught in the vault', '', cell(d.loot, COIN + 'Coins kept') + (won && !d.lost ? '' : cell(d.lost, COIN + 'Coins lost')) + cell(d.rooms, 'Rooms') + xp, `${num(d.rooms)} ${d.rooms === 1 ? 'room' : 'rooms'} robbed`],
      rush: () => [won ? 'All five down' : `${num(d.beaten)} of 5 down`, d.bestTime && !d.newBest ? 'Your best time is ' + mss(d.bestTime) : '', (won ? cell(d.time, 'Time', 't') : cell(d.beaten, 'Bosses beaten')) + kills + xp + pay, 'Boss Rush'],
      hunt: () => [won ? 'Trophy taken' : `${beast.name} got away`, won && d.firstTrophy ? `${DECOS[beast.trophy].name} gives ${gives(beast.trophy)} in your camp.` : '', cell(d.score, 'Score') + kills + xp + pay, BIOMES[beast.biome].name],
      defence: () => ['The base fell', '', cell(d.wave, 'Last wave') + kills + xp + pay, 'Base Defence'] }[d.mode] || Crew?.end(d, { won, cell, kills, xp, pay });
    const [title, line, sums, tag] = E ? E() : [won ? 'Rift closed' : 'Your run is over', won && m ? m.after : '', cell(d.score, 'Score') + kills + xp + pay, 'Wave ' + num(d.wave)];
    const foe = ENEMIES[d.by] || BOSSES[d.by], lesson = foe && !won ? `Taken down by ${ENEMIES[d.by] ? /^[AEIOU]/.test(foe.name) ? 'an ' : 'a ' : ''}${foe.name}.${foe.tip ? ' ' + foe.tip : ''}` : '';
    const nx = safe(() => Meta.nextUp(), null), prey = d.mode === 'hunt' && won, mount = prey && d.firstTrophy && hubOn();
    return `<section class="scrim end ${d.won ? 'won' : ''}">
      <div class="poster">${sheet('tan', d.mode + d.score, `data-slot="${d.won ? 1 : 0}" data-ink="${won ? '#4f9088' : '#c08a4a'}"`)}<b class="big">${d.won ? 'Paid in full' : 'Still wanted'}</b><i class="top">${prey ? thumb('deco:' + beast.trophy, { yaw: .35, px: 300 }, I(GLYPH.hunt)) : thumb(`hunter:${p.hero}:${c.main.slice(1)}:${c.dark.slice(1)}:${d.look || h.weapon + ':'}`, { yaw: -1.05, px: 300 })}</i><span class="big">${esc(prey ? beast.name : h.name)}</span><small>${esc(tag)}</small></div>
      <div class="sum">${foe && !won ? `<div class="by">${thumb((ENEMIES[d.by] ? 'foe:' : 'boss:') + d.by, { yaw: -.5, px: 200 })}<div>` : ''}<h2>${esc(d.title || title)}</h2>${line || lesson ? `<p>${esc(line || lesson)}</p>` : ''}${foe && !won ? '</div></div>' : ''}
      <div class="card sheet"><div class="sums">${sums}</div>
      <div class="lv"><span class="big" id="lvn">Level ${num(d.from ?? lvl().level)}</span><div class="bar"><i id="lvb"></i></div><b id="lvup"></b></div>${nx ? `<div class="nx">${upPic(nx.pic)}<span>Next: <b>${esc(nx.name)}</b></span>${bar(nx.frac)}<small>${num(nx.left)} XP to go</small></div>` : ''}</div>
      ${extra.length ? `<div class="extra">${extra.map(t => `<span class="pill gold">${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="row">${mount ? btn('put', 'Place it', 'main', beast.trophy) : ''}${guest() ? Crew.back() : btn('again', d.won && m ? 'Missions' : 'Play again', mount ? '' : 'main')}${btn('quit', 'Camp')}${!APP || APP.poster ? btn('poster', icon('share'), 'sq', '', 'aria-label="Share a wanted poster"') : ''}</div></div></section>`;
  };
  S.end.after = d => {
    const L = lvl(), to = d.to ?? L.level, from = Math.min(d.from ?? to, to), end = L.level === to ? L.into / L.need : 1;
    const goal = to + end, begin = from === to ? to : from, s = seq, t0 = performance.now(), ms = calm() || d.still ? 0 : 1500, nums = scr.querySelectorAll('[data-n]');
    const step = now => {
      if (s !== seq) return;
      const k = ms ? clamp((now - t0) / ms, 0, 1) : 1, v = k === 1 ? goal : begin + (goal - begin) * (1 - (1 - k) ** 3), n = Math.min(to, Math.floor(v));
      for (const e of nums) e.textContent = (FORM[e.dataset.f] || num)(e.dataset.n * Math.min(1, k * 1.8));
      $('lvn').textContent = 'Level ' + num(n);
      $('lvb').style.transform = `scaleX(${clamp(v - n, 0, 1)})`;
      if (k < 1) return requestAnimationFrame(step);
      if (to > from) { $('lvup').textContent = `+${num(to - from)} ${to - from === 1 ? 'level' : 'levels'}`; if (!d.still) safe(() => Sfx.play('levelup')); }
    };
    requestAnimationFrame(step);
  };

  // ---- rare finds: the reveal, and the collection book ----
  const findPic = (id, px) => thumb(FINDS[id].gun ? `gunicon:${FINDS[id].gun}*:` : 'pet:' + FINDS[id].pet, { yaw: FINDS[id].gun ? .45 : -.6, px });
  const findKind = id => FINDS[id].kind || 'Legendary ' + WEAPONS[FINDS[id].gun].name.toLowerCase();
  function find(id, cb) {
    cur = 'find'; hud.hidden = true; const f = FINDS[id], n = P().finds.length;
    set(`<section class="scrim find"><i class="rays"></i><div class="prize">${findPic(id, 420)}</div><div class="told"><small>${esc(findKind(id))}</small><h2>${esc(f.name)}</h2><p>${esc(f.text)}</p><b class="pill gold">${n} of ${Object.keys(FINDS).length} found</b>${btn('takefind', f.gun ? 'Take it' : 'Come along', 'main')}</div></section>`);
    thumbs(); const s = seq; safe(() => Sfx.play('chest')); onFind = cb;
    setTimeout(() => { if (s === seq) { scr.querySelector('.find').classList.add('out'); safe(() => Sfx.play('levelup')); safe(() => Meta.buzz('boss')); } }, calm() ? 0 : 1150);
  }
  let onFind = null; const book = { tab: 'gun', page: 0, gun: 'old', pet: 'dog', foe: '0' }, BOOK = { gun: 'Legendary guns', pet: 'Pets', foe: 'Enemies' }, SHEETS = 8;
  const bookIds = t => t === 'foe' ? Meta.KINDS : Object.keys(FINDS).filter(k => FINDS[k][t]), foeOf = k => ENEMIES[k] || BOSSES[k], foePic = (k, px) => thumb((ENEMIES[k] ? 'foe:' : 'boss:') + k, { yaw: -.6, px });
  const had = (t, k) => t === 'foe' ? P().met[k] > 0 : P().finds.includes(k);
  S.book = d => { if (d.id) { book.tab = FINDS[d.id].gun ? 'gun' : 'pet'; book[book.tab] = d.id; } return `<section ${page('book')}><header>${btn('show', icon('back'), '', 'menu', 'aria-label="Back to camp"')}<h2 class="cut">Collection</h2><div class="tabs" id="bTabs"></div></header><main><div id="bList"></div><div class="card info" id="bInfo" role="status"></div></main></section>`; };
  function bookDraw() {
    if (cur !== 'book') return;
    const t = book.tab, all = bookIds(t), id = book[t], pages = Math.ceil(all.length / SHEETS), ok = had(t, id), f = t === 'foe' ? foeOf(id) : FINDS[id]; book.page = clamp(book.page, 0, pages - 1);
    html('bTabs', Object.entries(BOOK).map(([k, v]) => btn('bktab', `${v} <small>${bookIds(k).filter(i => had(k, i)).length}/${bookIds(k).length}</small>`, k === t ? 'main' : '', k, `aria-pressed="${k === t}"`)).join(''));
    html('bList', all.slice(book.page * SHEETS, book.page * SHEETS + SHEETS).map((k, i) => { const h = had(t, k), o = t === 'foe' ? foeOf(k) : FINDS[k], on = P()[t] === k;
      return btn('bklook', `${sheet(h ? 'tan' : 'old', 'book' + k, `data-slot="${i}" data-ink="${h ? { gun: '#c08a4a', pet: '#5f948a', foe: '#8a6f9a' }[t] : ''}" ${h ? '' : 'data-dark="1"'}`)}<span class="top">${t === 'foe' ? foePic(k, 190) : findPic(k, 190)}</span><span class="nm cut">${h ? esc(o.name) : 'Not found'}</span>${on ? `<i class="worn">${icon('check')}</i>` : ''}`, (k === id ? 'on' : '') + (h ? '' : ' no'), k, `aria-label="${h ? esc(o.name) : 'Not found yet'}" aria-pressed="${k === id}"`); }).join(''));
    const text = t === 'foe' ? (ok ? `${f.tip || f.text || (ENEMIES[id] ? 'Runs straight at you, and never alone.' : 'A district boss. Beat it to take its power.')}` : 'You have not beaten one of these yet.') : ok ? f.text : 'Bosses, elites and the outlaw of the day carry rare things. Most carry nothing.';
    html('bInfo', `<div class="pic ${ok ? '' : 'dark'}">${t === 'foe' ? foePic(id, 300) : findPic(id, 300)}</div><div><small>${esc(t === 'foe' ? (ENEMIES[id] ? 'Enemy' : 'Boss') : ok ? findKind(id) : t === 'gun' ? 'Legendary gun' : 'Pet')}</small><h3>${ok ? esc(f.name) : '???'}</h3><p>${esc(text)}</p>${t === 'foe' ? (ok ? `<p><b>${num(P().met[id])} beaten</b></p>` : '') : ok ? btn('carry', P()[t] === id ? pic('check') + (t === 'gun' ? 'You start with it' : 'At your side') : t === 'gun' ? 'Start runs with it' : 'Take it along', P()[t] === id ? '' : 'main', id) : ''}</div>
      ${pages > 1 ? `<div class="row flip">${btn('bkflip', icon('back'), 'sq', -1, `aria-label="Previous page" ${book.page ? '' : 'disabled'}`)}<b>${book.page + 1} of ${pages}</b>${btn('bkflip', icon('back'), 'sq next', 1, `aria-label="Next page" ${book.page < pages - 1 ? '' : 'disabled'}`)}</div>` : ''}`);
    thumbs(); papers();
  }
  S.book.after = bookDraw;

  // ---- share a run: the wanted poster as a picture ----
  let bill = null; // { d: the run, data: 'data:image/jpeg...' }
  const KILLER = d => { const f = ENEMIES[d.by] || BOSSES[d.by]; return f ? (ENEMIES[d.by] ? (/^[AEIOU]/.test(f.name) ? 'an ' : 'a ') : '') + f.name : ''; };
  const RESULT = d => ({ rush: () => d.won ? 'Boss Rush in ' + mss(d.time) : `${num(d.beaten)} of 5 bosses beaten`, heist: () => `${num(d.loot)} coins stolen`, hunt: () => d.won ? BOSSES[d.beast ?? d.mid].name + ' taken' : 'Big game hunter', mission: () => missionOf(d.mid)?.name || 'Mission', defence: () => `Held the base to wave ${num(d.wave)}` }[d.mode] || (() => 'Wave ' + num(d.wave)))();
  function drawBill(d) {
    const W = 1080, H = 1440, pw = 430, ph = 590, k = 2, cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H;
    const p = P(), coat = Meta.COATS[p.coat], h = HEROES[p.hero], face = getComputedStyle(document.documentElement).getPropertyValue('--face'), font = (s, f = face) => { const w = /^\d00 /.exec(f)?.[0] || ''; c.font = `${w}${s}px ${f.slice(w.length)}`; }; // f can start with a weight: '700 Barlow'
    c.fillStyle = '#3b2230'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff1d60f'; for (let i = 0; i < 20; i++) { c.beginPath(); c.moveTo(W / 2, H * .45); c.arc(W / 2, H * .45, 1400, i / 20 * TAU, (i + .5) / 20 * TAU); c.fill(); }
    // the paper is painted by the same brush as every bounty in the game. It needs a box on the page to measure
    const box = document.createElement('div'); box.style.cssText = `position:absolute;left:-3000px;top:0;width:${pw}px;height:${ph}px`; box.innerHTML = `<canvas data-kind="tan" data-seed="${esc(d.mode + d.score + d.kills)}" data-slot="1" data-k="2" data-ink="${d.won ? '#4f9088' : '#c08a4a'}"></canvas><i class="top" style="position:absolute;display:block;box-sizing:border-box;left:48px;top:126px;width:${pw - 96}px;height:268px;border:0"></i>`; scr.append(box);
    const art = shoot(`hunter:${p.hero}:${coat.main.slice(1)}:${coat.dark.slice(1)}:${d.look || h.weapon + ':'}`, JSON.stringify({ yaw: -1.05, px: 600 })), friend = d.petKind && shoot('pet:' + d.petKind, JSON.stringify({ yaw: -.6, px: 300 })); if (art) box.lastChild.append(copy(art));
    const sh = box.firstChild; try { paper(sh); } finally { box.remove(); }
    const s = 2.28, ox = (W - pw * s) / 2, oy = 26; c.save(); c.translate(W / 2, H / 2); c.rotate(-.012); c.translate(-W / 2, -H / 2); c.drawImage(sh, ox - 12 * s, oy - 12 * s, (pw + 24) * s, (ph + 24) * s);
    c.translate(ox, oy); c.scale(s, s); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#2b1510'; const mid = pw / 2, line = (t, y, size, max = pw - 84, f) => { font(size, f); c.globalAlpha = .9; c.fillText(t, mid, y, max); };
    const plain = '"Barlow", system-ui, sans-serif'; c.letterSpacing = '5px'; line('WANTED', 92, 88, pw - 70); c.letterSpacing = '0px'; line(d.won ? 'Paid in full, and still hunting' : 'Dead, alive or reloading', 114, 17, pw - 100, '700 ' + plain);
    if (friend) c.drawImage(friend, pw - 168, 282, 116, 116);
    line(h.name.toUpperCase(), 446, 52); line(RESULT(d), 480, 31); c.globalAlpha = .55; c.fillRect(62, 491, pw - 124, 2);
    line(`${num(d.score)} points, ${num(d.kills)} kills`, 513, 19, pw - 96, '700 ' + plain); const by = !d.won && KILLER(d); line(by ? `Last seen losing to ${by}` : d.planet ? 'Last seen on ' + d.planet : '', 535, 16, pw - 96, '600 ' + plain); c.restore();
    c.fillStyle = '#fff1d6'; c.strokeStyle = '#2b1621'; c.lineJoin = 'round'; c.textAlign = 'center'; font(60); c.lineWidth = 12; c.strokeText(document.title, W / 2, H - 28); c.fillText(document.title, W / 2, H - 28);
    return cv.toDataURL('image/jpeg', .9);
  }
  const billText = d => `${HEROES[P().hero].name} is wanted. ${RESULT(d)}, ${num(d.score)} points in ${document.title}. Can you beat it?`;
  S.poster = () => `<section class="scrim end share"><div class="bill"><img src="${bill.data}" alt="${esc(billText(bill.d))}" draggable="false"></div><div class="sum"><h2>Your wanted poster</h2><p>Send it to a friend and see who lasts longer.</p><div class="row">${btn('send', pic('share') + 'Share it', 'main')}${btn('billback', 'Back')}</div></div></section>`;
  async function sendBill() {
    const text = billText(bill.d), b64 = bill.data.split(',')[1], name = 'wanted-poster.jpg'; if (APP) return APP.poster(b64, text);
    const blob = new Blob([Uint8Array.from(atob(b64), q => q.charCodeAt(0))], { type: 'image/jpeg' }), file = new File([blob], name, { type: 'image/jpeg' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text }); } catch (e) { if (e.name === 'AbortError') return; }
    try { const q = await Promise.race([window.claude?.use?.('downloads'), new Promise(r => setTimeout(r, 4000, null))]); if (q) { await q.save({ filename: name, data: blob }); return toast('Poster saved'); } } catch (e) { return toast('The poster was not saved'); }
    toast('Press and hold the poster to save it');
  }

  // ---- show, pick ----
  function set(html) { seq++; clearInterval(timer); pickCb = null; const keep = scr.querySelectorAll(html ? '.toast' : '.banner,.toast'); scr.innerHTML = html; scr.append(...keep); }
  let shopSeen = false;
  function show(name = '', d = null) {
    if (!scr) init();
    if (!S[name]) name = ''; if (name === 'shop') shopSeen = true;
    if (name === 'menu' && cur === 'menu' && $('camp') && hubOn()) return campDraw();
    if (cur !== name) Crew?.left(cur);
    if (cur === 'shop' && name !== 'shop') safe(() => Hub.show()); // back to the player's own base
    data = { ...d }; if (name === 'privacy') data.back = cur === 'settings' ? 'settings' : 'board'; if (name === 'settings') was = data.from = cur === 'pause' || ['settings', 'credits', 'privacy', 'controls'].includes(cur) && was === 'pause' ? 'pause' : 'menu'; cur = name;
    if (name === 'end') { data = { ...data, ...(data.result || {}) }; last = { mode: data.mode, mid: data.mid ?? data.beast }; }
    if (name === 'modes' && !P().seenGate) { P().seenGate = true; save(); } // the way to the portal is known now
    set(name ? S[name](data) : '');
    if (name) { hud.hidden = true; thumbs(); papers(); if (S[name].after) Promise.resolve(safe(() => S[name].after(data))).catch(console.warn); }
  }
  const tileArt = c => thumb(c.kind === 'weapon' ? `gunicon:${c.id}:` : c.id === 'drone' ? 'drone' : 'icon:' + c.id, { yaw: c.kind === 'weapon' ? .45 : -.25, px: 190 }, glyph(c));
  const PRINT = { element: '#7d6a94', perk: '#5f948a', weapon: '#c08a4a', road: '#c59a5a', treasure: '#a8693c', elite: '#b5533c', stampede: '#b5533c', cursed: '#5b3f63', rest: '#5f948a' };
  function pick(cards, cb, opts = {}) {
    if (!cards?.length) { if (cur === 'pick') show(''); return; } // Core clears an open pick this way
    cur = 'pick'; hud.hidden = true;
    set(`<section class="scrim pick ${opts.reroll > 0 ? "re" : ""}"><h2>${esc(opts.title || 'Pick an upgrade')}</h2><div class="cards n${cards.length}">${cards.map((c, i) =>
      btn('pick', `${sheet(c.id === 'cursed' ? 'burnt' : 'tan', c.id + i, `data-slot="${i}" data-ink="${PRINT[c.id] || PRINT[c.kind] || ''}" data-mark="${c.rare ? 'Rare' : c.id === 'cursed' ? 'seal' : ''}"`)}<span class="kind">${c.rare ? 'Rare find' : { weapon: 'Weapon', element: 'Element', path: PATHS[c.id]?.tag === 'Cursed' ? 'Cursed' : 'Path' }[c.kind] || 'Upgrade'}</span><span class="top">${tileArt(c)}</span><span class="txt"><span class="big">${esc(c.title)}</span><span>${esc(c.text)}</span>${c.tag && c.tag !== 'Rare' ? `<span class="tag">${esc(c.tag)}</span>` : ''}</span>`,
        `${c.kind === 'path' ? '' : esc(c.kind)} ${c.kind === 'path' ? 'way p-' + esc(c.id) : ''} ${c.rare ? 'rare' : ''}`, i, `style="animation-delay:${i * 60}ms"`)).join('')}</div><div class="row foot">${opts.reroll > 0 ? btn('reroll', pic('refund') + `New cards<span class="badge">${num(opts.reroll)}</span>`) : ''}${buildRow(opts.sub)}</div></section>`);
    thumbs(); papers();
    pickCb = cb; pickArmed = cards.length; pickNew = opts.onreroll;
    // a short lock stops a thumb that was mashing dash from choosing a card
    const s = seq; setTimeout(() => { if (s === seq) scr.querySelector('.pick')?.classList.add('armed'); }, 280);
  }
  function choose(i) {
    if (!pickCb || !(i >= 0 && i < pickArmed) || !scr.querySelector('.armed')) return;
    const cb = pickCb; safe(() => Sfx.play('pick')); show(''); cb(i);
  }
  function waitCrew(text) {
    if (!text) { if (cur === 'wait') show(''); return; }
    cur = 'wait'; hud.hidden = true; set(`<section class="scrim"><h2>${esc(text)}</h2></section>`);
  }

  // Runs a Core call, then falls back to a screen when Core did not show one itself.
  function core(f, next) { const s = seq; safe(f); if (s === seq) show(next); }
  function start(arg) {
    const [mode, mid] = arg.split(':'), p = P();
    if (guest()) return click(), toast(Crew.say.host);
    if (!p.seenHelp && !(mode === 'endless' && !p.runs && !netOn())) {p.seenHelp = true; save(); click(); return show('help', { next: arg }); } // the first endless run teaches as it goes
    bang(); if (mode === 'defence') for (const k in BUILDS) shoot(BPIC(k), JSON.stringify(BPX)); // now: a picture taken during the fight flashes in the corner
    core(() => { hud.hidden = false; Core.start({ mode, mid, coop: netOn() }); }, '');
  }

  const bang = () => safe(() => Sfx.play('gunshot')), click = () => safe(() => Sfx.play('ui'));
  const again = () => { const n = cur; show(n, data); };
  const ACT = {
    show: a => show(a), start,
    mission: a => show('brief', { mid: a }),
    mode: a => { if (!modeOpen(a)) return click(), toast(`Opens at level ${MODES[a].level}`); const to = a === 'hunt' ? a : MODES[a].screen; if (!to) return start(a); bang(); show(to); },
    music: a => { P().music = a; if (P().mute) setMute(false); safe(() => Sfx.style?.(a)); hear(); save(); setDraw(); if (!vol().music) toast('The music slider is at 0'); },
    sound: () => { setMute(!P().mute); save(); setDraw(); },
    ctl: a => { const [k, i] = a.split(':'); P().ctl[k] = k === 'fix' ? i === '1' : +i; save(); ctlDraw(); },
    buzz: () => { P().buzz = !P().buzz; save(); safe(() => Meta.buzz('win')); setDraw(); },
    build2: a => safe(() => Core.build2(a)), nextwave: () => safe(() => Core.nextWave()),
    hero: a => { if (lvl().level < HEROES[a].level) return toast(`${HEROES[a].name} joins at level ${HEROES[a].level}`); P().hero = a; save(); again(); },
    stat: a => { const [k, n] = a.split(':'); safe(() => Meta.spend(k, Math.min(+n, Meta.points()))); again(); },
    learn: a => { const h = P().hero, i = +a; if (safe(() => Meta.learn(h, i), false)) { safe(() => Sfx.play(i % 3 === 2 ? 'fuse' : 'claim')); again(); } else if (!Meta.skillOpen(h, i)) toast(`Put ${SKILL_NEED} points in the step before it first`); else if (Meta.tree(h)[i] < Meta.nodeMax(i)) toast(i % 3 === 2 ? `This step costs ${SKILL_CAP} points` : `You get 1 skill point every ${SKILL_EVERY} levels`); },
    unlearn: () => { safe(() => Meta.unlearn(P().hero)); again(); },
    collect: a => { if (safe(() => Meta.collect(+a), false)) { safe(() => Sfx.play('claim')); again(); } },
    chest: () => { prize = safe(() => Meta.openChest(), null); if (prize) { safe(() => Sfx.play('chest')); again(); } },
    lkind: a => { lb.kind = a; lb.page = 0; boardDraw(); }, lwho: a => { lb.friends = !!a; lb.page = 0; boardDraw(); }, lpage: a => { lb.page += +a; boardDraw(); },
    friend: a => { const on = safe(() => Meta.friend(a), false); for (const f of lb.find || []) if (f.id === a) f.friend = on; toast(on ? 'Added to friends' : 'Removed from friends'); boardDraw(); },
    find: async () => { const q = $('who').value.trim(); $('who').blur(); if (!q) return; const s = seq; lb.find = await safe(() => Meta.findPeople(q), []); if (s === seq) boardDraw(); },
    reroll: () => { if (scr.querySelector('.armed')) safe(pickNew); },
    refund: () => { safe(() => Meta.refund()); again(); },
    power: a => { const w = POWERS[a]; if (safe(() => Meta.powerLevel(a), 0)) { P().power = a; save(); again(); toast(w.text); } else toast(`Beat ${BOSSES[w.boss].name} to take this power`); },
    coat: a => { const c = Meta.COATS[a]; if (P().coats.includes(a)) { P().coat = a; save(); again(); } else toast(`${c.name}: ${c.how || 'locked'}`); },
    coats: () => { coatPage++; again(); },
    gcfriend: () => APP.friend().catch(() => toast('Sign in to Game Center first')),
    sharing: on => { APP.setSharing(!!on); boardDraw(); },
    spot: () => { if (SPOTS[camp.near]) open(SPOTS[camp.near].screen); },
    drawer: () => { camp.open = !camp.open; campDraw(); },
    edit: () => { camp.open = false; safe(() => Hub.setEdit(true)); }, done: () => safe(() => Hub.setEdit(false)),
    tray: a => { tray += +a; campDraw(); },
    tab: a => { shop.tab = a; if (a === 'base') shop.page = 0; else shop.page = Math.floor(GOODS.indexOf(shop.deco) / PER); shopDraw(); },
    shelf: a => { shop.page += +a; shopDraw(); }, look: a => { shop[shop.tab] = a; shopDraw(); },
    buy: () => { const id = shop[shop.tab]; if (safe(() => Meta.buy(shop.tab, id), false)) { safe(() => Sfx.play('levelup')); shopDraw(); } else toast('Every run pays coins, and your first run each day pays double'); },
    put: a => { const id = a || shop.deco; if (cur === 'end') safe(() => Core.quit()); show('menu'); safe(() => { Hub.setEdit(true); Hub.take(id); }); },
    home: () => { if (safe(() => Meta.setBase(shop.base), false)) { safe(() => Sfx.play('pick')); shopDraw(); toast('Welcome home. Your decorations came with you'); } },
    deco: a => { if (safe(() => Hub.open(a), false)) safe(() => Hub.take(a)); else if (DECOS[a].price) { safe(() => Hub.setEdit(false)); show('shop', { deco: a }); } else toast(`${DECOS[a].name}: ${safe(() => Hub.how(a), 'locked')}`); },
    rotate: () => safe(() => Hub.rotate()), place: () => { const k = camp.hold?.k, first = camp.hold?.isNew && !placed(k); if (safe(() => Hub.put(), false) && first) toast(`${DECOS[k].name}: ${gives(k)}`); }, remove: () => safe(() => Hub.remove()), drop: () => safe(() => Hub.drop()),
    pause: () => safe(() => Core.pause(true)),
    resume: () => core(() => Core.pause(false), ''),
    quit: () => core(() => Core.quit(), 'menu'),
    again: () => { if (last?.mode === 'mission' && data.won) return core(() => Core.quit(), 'menu'), show('missions'); const to = MODES[last?.mode]?.screen; if (to && !netOn()) return core(() => Core.quit(), 'menu'), show(to); start(last?.mid ? last.mode + ':' + last.mid : last?.mode || 'endless'); },
    pick: a => choose(+a),
    billback: () => show('end', { ...bill.d, still: true }), poster: () => { const d = data, img = safe(() => drawBill(d), ''); if (!img) return toast('The poster could not be drawn'); bill = { d, data: img }; show('poster'); }, send: () => { safe(() => sendBill()); },
    takefind: () => { if (!scr.querySelector('.find.out') || !onFind) return; const f = onFind; onFind = null; show(''); f(); },
    bktab: a => { book.tab = a; book.page = 0; bookDraw(); }, bklook: a => { book[book.tab] = a; bookDraw(); }, bkflip: a => { book.page += +a; book[book.tab] = bookIds(book.tab)[clamp(book.page, 0, 99) * SHEETS] || book[book.tab]; bookDraw(); },
    carry: a => { if (safe(() => Meta.carry(a), false)) { safe(() => Sfx.play('pick')); bookDraw(); } },
  };
  Crew?.ui({ $, S, ACT, GLYPH, INKS, PRIVACY, APP, Y, btn, page, head, esc, num, safe, lvl, P, netOn, show, every: f => { timer = setInterval(f, 500); } }); // its screen, buttons and texts

  // ---- HUD ----
  const H = {}, old = {};
  function hudInit() {
    hud.innerHTML = `<div class="tl"><div class="hp"><div class="lvl big" data-h="level"></div><div class="hpb" data-h="hpb"><div class="bar"><i data-h="hp"></i></div><span data-h="hpt"></span><div class="bar xpb"><i data-h="xp"></i></div></div></div><div class="mates" data-h="mates"></div></div>
      <div class="tc"><div class="big" data-h="label"></div><div class="meter" data-h="meter" hidden><b data-h="mtext"></b><div class="bar"><i data-h="mfrac"></i></div></div><small class="pill cut" data-h="sub"></small></div><div class="boss" data-h="boss"><span data-h="bname"></span><div class="bar"><i data-h="bfrac"></i></div></div>
      <div class="tr"><div class="score big" data-h="score"></div>${btn('pause', icon('pause'), '', '', 'aria-label="Pause"')}</div><div class="bag" data-h="bag"></div><div class="gun"><span class="pill"><i data-h="gico"></i><b data-h="gun"></b></span></div>
      <div class="act dash" data-h="dash">${I(GLYPH.boot)}<b>Dash</b></div><div class="act pow" data-h="pow"><i data-h="pico"></i><b data-h="pname"></b></div><div class="works" data-h="works" hidden></div><p class="tip" data-h="tip" role="status" hidden></p>`;
    for (const e of hud.querySelectorAll('[data-h]')) H[e.dataset.h] = e;
    hud.hidden = true;
  }
  const BPX = { yaw: .35, px: 110 }, BPIC = k => 'mode:' + (k === 'gun' ? 'gun1' : k);
  const put = (k, v, f) => { if (old[k] !== v) { old[k] = v; f(v); } };
  const txt = (k, v) => put(k, String(v ?? ''), s => { H[k].textContent = s; });
  const fill = (k, v) => put(k, Math.round(clamp(+v || 0, 0, 1) * 200) / 200, s => { H[k].style.transform = `scaleX(${s})`; });
  function hudSet(h) {
    if (!hud) init();
    if (!h) { hud.hidden = true; return; }
    if (cur === '') hud.hidden = false;
    const hp = Math.max(0, Math.ceil(h.hp)), f = h.hp / (h.max || 1);
    txt('level', num(h.level)); fill('xp', h.frac); fill('hp', f); txt('hpt', hp + ' / ' + Math.round(h.max));
    put('hpb', 'hpb' + (f < .3 ? ' low' : '') + (h.shield ? ' shield' : ''), s => { H.hpb.className = s; });
    txt('label', h.label || 'Wave ' + num(h.wave)); txt('sub', h.sub); txt('score', num(h.score));
    put('boss', !!h.boss, s => { H.boss.hidden = !s; });
    if (h.boss) { txt('bname', h.boss.name); fill('bfrac', h.boss.frac); }
    txt('gun', FUSIONS[h.weapon]?.[h.el] || WEAPONS[h.weapon]?.name || h.weapon);
    put('gico', (h.gun || h.weapon) + ',' + (h.el || ''), () => { H.gico.innerHTML = I(GLYPH[h.gun || h.weapon] || '') + (h.el ? I(GLYPH[h.el]) : ''); });
    const cool = (k, v) => put(k, Math.round(clamp(+v || 0, 0, 1) * 50) / 50, s => { H[k].style.setProperty('--p', s); H[k].classList.toggle('ready', !s); });
    cool('dash', h.dashCd); cool('pow', h.powerCd);
    put('power', h.power || '', s => { H.pow.hidden = !s; if (s) { H.pico.innerHTML = I(GLYPH[s]); H.pname.textContent = { ram: 'Ram', static: 'Static', toll: 'Guns', nova: 'Nova', snap: 'Snap' }[s]; } });
    put('tip', h.tip || '', s => { H.tip.hidden = !s; if (s) H.tip.innerHTML = `<b class="big">${esc(s)}</b>`; H.dash.classList.toggle('try', /Dash/.test(s)); H.pow.classList.toggle('try', /power/.test(s)); });
    put('meter', !!h.meter, s => { H.meter.hidden = !s; });
    if (h.meter) { txt('mtext', h.meter.text); fill('mfrac', h.meter.frac); put('mhot', !!h.meter.hot, s => H.meter.classList.toggle('hot', s)); }
    put('bag', (h.loot ?? '') + '|' + (h.scrap ?? ''), () => { H.bag.innerHTML = (h.loot == null ? '' : `<span class="pill">${price(h.loot)} carried</span>`) + (h.scrap == null ? '' : `<span class="pill">${num(h.scrap)} scrap</span>`); });
    // the build buttons stay the same elements while prices change, so a press is never lost
    const w = h.build || [];
    put('works', w.map(q => q.id).join(), s => { H.works.hidden = !s; hud.classList.toggle('building', !!s);
      H.works.innerHTML = w.map(q => btn('build2', `${thumb(BPIC(q.id), BPX, I(GLYPH[q.id] || GLYPH.core))}<b></b><span>${esc(q.name)}</span>`, '', q.id)).join('') + btn('nextwave', 'Next wave', 'main'); thumbs(); });
    w.forEach((q, i) => put('w' + i, q.id + q.cost + !!q.can, () => { const e = H.works.children[i]; e.classList.toggle('lock', !q.can); e.children[1].textContent = num(q.cost); e.ariaLabel = `${q.name}, ${num(q.cost)} scrap`; }));
    const c = h.rivals ? h.rivals.slice(0, MAX_CREW - 1).map(q => [q.name, Math.round(clamp(+q.hp || 0, 0, 1) * 50) / 50, !!q.out, q.out ? 'Out' : 'Wave ' + num(q.wave)]) : (h.crew || []).slice(0, MAX_CREW - 1).map(q => [q.name, Math.round(clamp(q.max ? q.hp / q.max : q.hp > 1 ? q.hp / 100 : q.hp || 0, 0, 1) * 50) / 50, !!q.down]);
    put('mates', JSON.stringify(c), () => { H.mates.innerHTML = c.map(([n, v, d, t]) => `<div class="mate ${d ? 'down' : ''}"><span class="cut">${esc(n)}${d && !t ? ' is down' : ''}</span>${t ? `<b>${t}</b>` : ''}${t && d ? '' : bar(d ? 0 : v)}</div>`).join(''); });
  }

  // ---- short messages ----
  function flash(cls, html, ms) {
    if (!scr) init();
    scr.querySelector('.' + cls)?.remove();
    const e = document.createElement('div'); e.className = cls; e.setAttribute('role', 'status'); e.innerHTML = html; scr.append(e);
    setTimeout(() => e.remove(), ms);
  }
  const banner = (t, sub = '') => flash('banner', `<div class="big">${esc(t)}</div><p>${esc(sub || '')}</p>`, 1800);
  const toast = t => flash('toast', `<span>${esc(t)}</span>`, 2400);

  function init() {
    if (scr) return;
    scr = $('scr'); hud = $('hud'); hudInit();
    $('cv').addEventListener('pointerdown', () => { if (cur === 'menu' && camp.open) { camp.open = false; campDraw(); } }); // a touch on the camp closes the menu
    // A button acts when the finger lifts. iOS drops the click when a thumb slides a little, because Core blocks touchmove.
    const press = b => {
      if (!b || b.disabled) return;
      if (!['pick', 'reroll', 'start', 'mode'].includes(b.dataset.act) && !(b.dataset.act === 'again' && b.textContent === 'Play again')) click(); // these have their own sound
      b.blur(); ACT[b.dataset.act]?.(b.dataset.arg);
    };
    const at = e => e.target.closest?.('[data-act]'); const held = new Map(); // by finger, so Pause works while a thumb is on a stick
    $('stage').addEventListener('pointerdown', e => { if (!e.button) held.set(e.pointerId, { b: at(e), x: e.clientX, y: e.clientY }); }, true);
    addEventListener('pointercancel', e => { held.delete(e.pointerId); });
    addEventListener('pointerup', e => {
      const h = held.get(e.pointerId); if (!h) return;
      const { b, x, y } = h; held.delete(e.pointerId); safe(() => Sfx.unlock());
      if (!b?.isConnected || Math.hypot(e.clientX - x, e.clientY - y) > 30) return;
      ghost = performance.now(); press(b); ghost = performance.now();
    });
    // keyboard and VoiceOver send only a click. The click after a touch would press the button again, so it is dropped
    $('stage').addEventListener('click', e => { safe(() => Sfx.unlock()); if (performance.now() - ghost > 500) press(at(e)); });
    addEventListener('pointerdown', () => safe(() => Sfx.unlock()), { once: true, capture: true });
    // taps on screens and the pause button never reach the thumb sticks
    for (const el of [scr, hud]) for (const t of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(t, e => e.stopPropagation(), { passive: true });
    scr.addEventListener('submit', e => { e.preventDefault(); ACT[cur === 'board' ? 'find' : 'join'](); });
    scr.addEventListener('focusout', () => scrollTo(0, 0)); // iOS leaves the page shifted after the keyboard
    addEventListener('keydown', e => { if (cur === 'pick' && '1234'.includes(e.key)) choose(+e.key - 1); });
  }

  return { init, show, camp: campSet, go, pick, find, waitCrew, hud: hudSet, banner, toast, get cur() { return cur; } };
})();
