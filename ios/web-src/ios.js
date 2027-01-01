'use strict';
// The iPhone app's side of the game: saves in a file, and Game Center scores. Co-op is in coop.js.
// Loaded before meta.js, in the app only. App/Game.swift answers every message sent here.
window.GC = (() => {
  const call = (op, m = {}) => window.webkit.messageHandlers.game.postMessage({ op, ...m });
  const quiet = (op, m) => { call(op, m).catch(() => {}); };
  const G = { on: false, onauth: null };

  // ---- sign in ----
  let signed; const ready = new Promise(done => { signed = done; });
  G.ready = () => ready;
  G.friend = () => call('friend');
  G.share = text => quiet('share', { text });
  G.poster = (jpeg, text) => quiet('poster', { jpeg, text }); // base64 without the "data:" part

  // ---- saves: the file wins over localStorage, which iOS may clear ----
  try { if (window.SAVE) localStorage.setItem('riftrunners.v1', window.SAVE); } catch (e) { /* the file is still written */ }
  G.save = json => quiet('save', { json });
  G.saves = window.SAVES || []; // from iCloud. meta.js sets onsaves and merges them

  // ---- vibration: shot, hit, boss or win ----
  G.buzz = kind => quiet('buzz', { kind });

  // ---- sound: 'playback' is heard when the phone is on silent, but it stops music from other apps. So the game stays
  // 'ambient' (mixes, quiet on silent) while its own sound is off, or if other music was playing when the app opened ----
  // ponytail: music is looked for only at the start. Ask again on every return if players miss it
  G.sound = on => {
    try { navigator.audioSession.type = on && !window.MUSIC ? 'playback' : 'ambient'; } catch (e) { /* before iOS 16.4 */ }
    // Control Center lists the game while it plays, and would call it "app" after its address
    try { navigator.mediaSession.metadata = on ? new MediaMetadata({ title: document.title }) : null; } catch (e) { /* no name */ }
  };

  // ---- scores: { week, wave, level, rush } each [score, extra] ----
  // Apple has turned down games that put scores on a public board without asking, so the player says yes first
  let yes = null; try { yes = localStorage.getItem('sharescores'); } catch (e) { /* asks again */ }
  G.asked = () => yes !== null;
  G.sharing = () => yes === '1';
  G.setSharing = on => { yes = on ? '1' : '0'; try { localStorage.setItem('sharescores', yes); } catch (e) { /* asks again */ } if (on) G.onauth?.(G.on); };
  // The board waits for scores on their way, or it would say "No scores yet" right after the player agrees to share
  const sleep = ms => new Promise(done => setTimeout(done, ms));
  let sent = {}, sending = null;
  G.publish = (scores, again = true) => {
    if (!G.on || !G.sharing()) return;
    sent = scores;
    sending = Promise.race([call('scores', { scores }).catch(() => 1), sleep(5000)]).then(failed => { if (failed && again) sleep(10000).then(() => { if (sent === scores) G.publish(scores, false); }); });
  };
  G.board = async (kind, friends, page, per) => {
    if (!G.on) return { rows: [], pages: 0, page: 0 };
    const ask = () => call('board', { kind, friends: !!friends, from: page * per + 1, count: per });
    await sending;
    let d = await ask();
    if (!d.rows.length && !page && G.sharing() && sent[kind]?.[0] > 0) { await sleep(2000); d = await ask(); } // Apple can need a moment to show a new score
    return { page, pages: Math.ceil(d.total / per), mine: d.mine,
      rows: d.rows.map((r, i) => ({ ...r, name: r.name || 'Hunter', rank: friends ? page * per + i + 1 : r.rank, friend: false })) };
  };

  // Game.swift calls these
  G.got = {
    saves(list) { G.saves = list; G.onsaves?.(list); },
    auth(on, coop) { G.on = on; G.coop = on && coop; signed(); G.onauth?.(on); },
  };
  quiet('hello');
  return G;
})();
