'use strict';
// Test stand-in for window.claude: 'room' over BroadcastChannel between pages of one context.
(() => {
  const STALE = 2000;
  function join(name) {
    if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) return Promise.reject({ code: 'not_permitted' });
    const ch = new BroadcastChannel('room:' + name);
    const id = 'p' + Math.random().toString(36).slice(2, 10);
    const others = new Map(), subs = new Set();
    let mine = {}, updatedAt = Date.now();
    const post = (t, extra) => ch.postMessage({ t, id, presence: mine, ...extra });
    const view = (peer, presence, at, isMe) => Object.freeze({ peer, by: 'u-' + peer, isMe, sameTab: isMe, kind: 'viewer', guest: false, presence: Object.freeze(presence), updatedAt: at });
    const peers = () => Object.freeze([view(id, mine, updatedAt, true), ...[...others].map(([k, o]) => view(k, o.presence, o.at, false))]);
    const fire = () => { for (const f of subs) f({ peers: peers(), joined: [], left: [], updated: [] }); };
    ch.onmessage = ({ data: m }) => {
      if (m.t === 'bye') others.delete(m.id);
      else {
        const fresh = !others.has(m.id);
        others.set(m.id, { presence: m.presence, at: Date.now() });
        if (fresh) post('p');
      }
      fire();
    };
    const beat = setInterval(() => {
      post('p');
      for (const [k, o] of others) if (Date.now() - o.at > STALE) { others.delete(k); fire(); }
    }, 300);
    const bye = () => { post('bye'); clearInterval(beat); ch.close(); };
    addEventListener('pagehide', bye, { once: true });
    post('p');
    return Promise.resolve({
      presence(patch) {
        const next = { ...mine };
        for (const [k, v] of Object.entries(patch)) if (v === null) delete next[k]; else next[k] = v;
        if (new TextEncoder().encode(JSON.stringify(next)).length >= 4096) return Promise.reject({ code: 'limit_reached' });
        mine = JSON.parse(JSON.stringify(next)); updatedAt = Date.now();
        post('p'); fire();
        return Promise.resolve();
      },
      peers,
      onPeers(fn) { subs.add(fn); return () => subs.delete(fn); },
      connected: () => true,
      onConnection: () => () => {},
      leave() { removeEventListener('pagehide', bye); bye(); return Promise.resolve(); },
    });
  }
  window.claude = { use: async n => n === 'room' ? { join } : null };
})();
