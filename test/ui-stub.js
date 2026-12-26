// Test only: fills in modules that do not exist yet.
'use strict';
{ const g = (0, eval);
  if (g('typeof Core') === 'undefined') { const st = document.getElementById('stage');
    window.Core = { state: 'menu', init() { UI.init(); UI.show('menu'); }, start() { this.state = 'play'; }, pause() {}, quit() { this.state = 'menu'; } }; } }
if ((0, eval)('typeof Art') === 'undefined') {
  const box = (c, w, h) => { c.fillStyle = '#1c8c86'; c.fillRect(w * .3, h * .15, w * .4, h * .8); };
  const own = { menu: (c, W, H) => { c.fillStyle = '#ee9450'; c.fillRect(0, 0, W, H); c.fillStyle = '#6e3322'; c.fillRect(W * .12, H * .2, W * .28, H * .8); }, portrait: box, bossPortrait: box, planetIcon: box,
    drawSky: (c, W, H) => { c.fillStyle = '#d98a4e'; c.fillRect(0, 0, W, H); }, muzzle: (x, y) => ({ x, y }) };
  window.Art = new Proxy(own, { get: (o, k) => o[k] || (() => {}) });
}
