'use strict';
// Co-op over Game Center: the same shape as the web game's room, sent straight between phones.
// web.js leaves this file out of the app unless project.yml turns co-op on.
{
  const quiet = (op, m = {}) => { window.webkit.messageHandlers.game.postMessage({ op, ...m }).catch(() => {}); };
  const PIECE = 850;             // Game Center allows 1000 bytes in one quick message
  const VERSION = 3;             // raise when co-op messages change, so old and new apps never meet
  const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
  const names = new Map();
  let nr = null;                 // the open room

  function join(name) {
    const code = name.slice(5), id = Math.random().toString(36).slice(2, 10);
    const group = [...code].reduce((n, c) => n * 26 + ALPHABET.indexOf(c), VERSION);
    const players = new Map();   // Game Center player id: { peer, presence, seq, parts }
    let mine = {}, seq = 0, up = true, timer = 0, sawHost = false;
    const view = (peer, by, presence, me) => ({ peer, by, isMe: me, sameTab: me, kind: 'viewer', presence });
    const seen = () => [...players].filter(([, p]) => p.presence);
    const search = () => quiet('match', { group });

    const r = {
      peers: () => [view(id, 'me', mine, true), ...seen().map(([by, p]) => view(p.peer, by, p.presence, false))],
      onPeers: () => () => {}, onConnection: () => () => {},
      connected: () => up,
      presence(patch) {
        for (const [k, v] of Object.entries(patch)) if (v === null) delete mine[k]; else mine[k] = v;
        if (mine.host === 1 && !r.host) { r.host = true; clearTimeout(timer); quiet('host'); }
        if (!players.size) return Promise.resolve();
        const text = JSON.stringify(mine).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
        const n = Math.ceil(text.length / PIECE); seq++;
        quiet('send', { parts: Array.from({ length: n }, (_, i) => [seq, i, n, id, text.slice(i * PIECE, (i + 1) * PIECE)].join('|')) });
        return Promise.resolve();
      },
      leave() { if (nr === r) nr = null; clearTimeout(timer); quiet('leave'); return Promise.resolve(); },

      up(by, who) {
        names.set(by, who); if (!players.has(by)) players.set(by, { peer: '', presence: null, seq: 0, got: 0, parts: [] });
        // two guests can meet before the host finds them. Without a host in 8 s, look again
        if (!r.host && !sawHost) { clearTimeout(timer); timer = setTimeout(() => { if (!sawHost && nr === r) { players.clear(); search(); } }, 8000); }
      },
      down(by) { players.delete(by); },
      fail() { up = false; },
      msg(by, text) {
        const p = players.get(by), m = /^(\d{1,9})\|(\d)\|(\d)\|([a-z0-9]{4,12})\|/.exec(text);
        if (!p || !m) return;
        const [s, i, n] = [+m[1], +m[2], +m[3]];
        if (s < p.seq || i >= n) return;            // older than what is already here
        if (s > p.seq) { p.seq = s; p.got = 0; p.parts = Array(n).fill(null); }
        if (p.parts.length !== n || p.parts[i] !== null) return;
        p.parts[i] = text.slice(m[0].length);
        if (++p.got < n) return;
        try { const v = JSON.parse(p.parts.join('')); if (v && typeof v === 'object') { p.peer = m[4]; p.presence = v; if (v.host === 1) { sawHost = true; clearTimeout(timer); } } } catch (e) { /* the next one comes in 66 ms */ }
      },
    };
    nr?.leave(); nr = r; search();
    return Promise.resolve(r);
  }

  // Game.swift calls these
  Object.assign(GC.got, {
    up: (by, name) => nr?.up(by, name), down: by => nr?.down(by),
    msg: (by, text) => nr?.msg(by, text), fail: () => nr?.fail(),
  });
  // Game Center can need 30 s to bring two phones together
  const room = { join, wait: 450 };
  const user = { profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: names.get(i) || '' }])) };
  window.claude = { use: async what => { if (what === 'user') return user; if (what !== 'room') return null; await GC.ready(); return GC.coop ? room : null; } };
}
