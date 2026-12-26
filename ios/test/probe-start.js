// Runs before the game loads, so probe.js can see the sound that the game starts by itself.
{ const A = window.AudioContext; window.AudioContext = class extends A {
  constructor(...a) { super(...a); this.made = []; window.probeAC = this; }
  createBufferSource() { const s = super.createBufferSource(); this.made.push(s); return s; }
}; }
