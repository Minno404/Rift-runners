'use strict';
// Draws the app icon: flat shapes, one outline around the hunter and one around the rift. node ios/icon.js [out.png]
const { chromium } = require('playwright'), path = require('path');
const out = process.argv[2] || path.join(__dirname, 'App/Assets.xcassets/AppIcon.appiconset/icon.png');
const INK = '#2b1621', X = 512, Y = 512, R = 550;
// one arm of the swirl, from the middle to past the rim
const arm = a => { const side = (o, k) => { const r = k / 40 * (R + 30), t = a + o + r / R * 1.9; return `${(X + Math.cos(t) * r).toFixed(1)},${(Y + Math.sin(t) * r).toFixed(1)}`; };
  const up = [], down = []; for (let k = 0; k <= 40; k++) { up.push(side(0, k)); down.unshift(side(.62, k)); } return `<polygon points="${up.concat(down).join(' ')}"/>`; };
const tail = 'M350 700 C250 690 170 640 60 672 C98 712 98 742 66 792 C176 822 280 812 370 772 Z';
const coat = 'M70 1060 C90 900 220 830 400 780 L630 780 C808 830 938 900 958 1060 Z';
const scarf = 'M322 640 C400 700 630 700 706 640 C742 680 752 730 736 768 C640 852 392 852 292 768 C276 730 286 680 322 640 Z';
const head = 'M338 440 L692 440 L692 640 C692 720 600 736 515 736 C430 736 338 720 338 640 Z';
const brim = 'M78 372 C190 448 340 420 514 420 C690 420 840 448 950 372 C948 500 760 566 514 566 C268 566 80 500 78 372 Z';
const crown = 'M296 474 C292 330 316 170 404 138 C456 120 482 160 514 160 C546 160 572 120 624 138 C712 170 736 330 732 474 C660 502 368 502 296 474 Z';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><clipPath id="r"><circle cx="${X}" cy="${Y}" r="${R}"/></clipPath><clipPath id="k"><path d="${crown}"/></clipPath><clipPath id="b"><path d="${brim}"/></clipPath><clipPath id="c"><path d="${coat}"/></clipPath><clipPath id="s"><path d="${scarf}"/></clipPath></defs>
<rect width="1024" height="1024" fill="#f9b92f"/>
<circle cx="${X}" cy="${Y}" r="${R + 26}" fill="${INK}"/>
<g clip-path="url(#r)"><circle cx="${X}" cy="${Y}" r="${R}" fill="#e8482f"/><g fill="#fff1d6">${[0, 1, 2, 3, 4].map(i => arm(i / 5 * Math.PI * 2 + .3)).join('')}</g></g>
<g fill="${INK}" stroke="${INK}" stroke-width="52" stroke-linejoin="round">${[coat, head, brim, crown].map(d => `<path d="${d}"/>`).join('')}<g transform="translate(0 34)"><path d="${tail}"/><path d="${scarf}"/></g></g>
<g transform="translate(0 34)"><path d="${tail}" fill="#b93322"/></g>
<path d="${coat}" fill="#1f9a92"/><g clip-path="url(#c)"><path d="M690 740 C800 830 850 930 860 1060 L980 1060 L980 740 Z" fill="#16787a"/><path d="M596 760 L720 760 L440 1060 L312 1060 Z" fill="#f3b06a"/></g>
<path d="${head}" fill="#4a2430"/>
<rect x="372" y="572" width="286" height="118" rx="40" fill="#f9b92f"/><path transform="translate(0 18)" d="M546 578 H612 C626 578 634 588 630 600 L616 634 C612 644 604 648 594 648 H524 Z" fill="#fff1d6"/>
<g transform="translate(0 34)"><path d="${scarf}" fill="#e8482f"/><path clip-path="url(#s)" d="M270 740 C400 832 630 832 760 740 L760 880 L270 880 Z" fill="#b93322"/></g>
<path d="${brim}" fill="#9a552b"/><path clip-path="url(#b)" d="M60 430 C240 540 790 540 970 430 L970 600 L60 600 Z" fill="#6b3622"/>
<path d="${crown}" fill="#b86a35"/><g clip-path="url(#k)"><path d="M600 100 C660 200 660 380 640 520 L760 520 L760 100 Z" fill="#9a552b"/><path d="M280 384 C380 414 650 414 750 384 L750 520 L280 520 Z" fill="#f9b92f"/></g>
</svg>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.setContent(`<style>*{margin:0}svg{display:block}</style>${svg}`);
  await p.screenshot({ path: out }); // a screenshot has no transparency, which Apple refuses
  await b.close();
})();
