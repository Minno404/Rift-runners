'use strict';
// Puts the game into ios/Web for the app. node ios/web.js  Prints the app's name, which is the <title> in index.html.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(__dirname, 'web-src'), out = path.join(__dirname, 'Web');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
const swap = (s, from, to) => { const t = s.replace(from, to); if (t === s) throw new Error('index.html changed, not found: ' + from); return t; };
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = swap(html, /<meta name="claude:search"[^>]*>\n/, '');
html = swap(html, /<link rel="preconnect"[^>]*>\n/, '');
html = swap(html, /<link rel="stylesheet" href="https:[^>]*>/, '<link rel="stylesheet" href="fonts.css">');
// co-op is in the app only when project.yml turns it on. COOP=1 or 0 picks for a test
const coop = process.env.COOP ? process.env.COOP === '1' : /^\s*SWIFT_ACTIVE_COMPILATION_CONDITIONS:.*\bCOOP\b/m.test(fs.readFileSync(path.join(__dirname, 'project.yml'), 'utf8'));
html = swap(html, '<script src="meta.js">', `<script src="save.js"></script>\n<script src="ios.js"></script>\n${coop ? '<script src="coop.js"></script>\n' : ''}<script src="meta.js">`);
const COOP_FILES = []; // of the game itself. net.js goes here once the game runs without it
if (!coop) for (const f of COOP_FILES) html = swap(html, `<script src="${f}"></script>\n`, '');
if (/https?:/.test(html)) throw new Error('index.html still loads something from the web');
fs.writeFileSync(path.join(out, 'index.html'), html);
const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(f => !['save.js', 'ios.js', 'coop.js', 'fonts.css'].includes(f));
for (const f of [...files, 'vendor/three-LICENSE.txt']) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(out, f)); }
for (const d of ['img', 'audio']) if (fs.existsSync(path.join(root, d))) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
fs.cpSync(src, out, { recursive: true });
if (!coop) fs.rmSync(path.join(out, 'coop.js'));
console.log(/<title>([^<]+)</.exec(html)[1]);
