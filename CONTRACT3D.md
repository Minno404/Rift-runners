# Planet Poachers in 3D: contract for models

The game was 2D canvas art (art.js). The run is now drawn with three.js r160 (vendor/three.min.js, global THREE). Read kit3d.js fully: it is the whole API.
Look at the 2D art first (run test/art-shot.js <outdir> and look at the images): characters, colours and silhouettes must stay recognisably the same, but as solid 3D models.
Style: chunky low-poly toon like Death's Door or Hades statues. Ink outline and 3-step light come from Kit. Flat confident colours, colour blocks from the 2D art, `glow` for eyes, lava, visors, coils.
Bevelled boxes, tapered cylinders, lathes, extruded silhouettes, cones for horns. No plain grey primitives, no thin parts under 2 units (they vanish on a phone), exaggerate heads, hats, hands, weapons by about 25%.
The camera looks down at 52 degrees from the south (+z side), 1 unit is about 0.72 CSS px on a phone, so tops of heads, hats, shoulders and backs matter most. Models turn freely (yaw), so all sides need care.
Axes: x right, z toward the viewer, y up, models face +x and stand on y=0. Units are game units.
Budget: at most 7 parts (each part is 2 draw calls) and 2,500 triangles per regular model, 9 parts and 6,000 triangles per boss. Everything else static inside a part is merged with Kit.join.
Every file is one classic script in an IIFE, 'use strict', starting with `if (window.THREE)`. It only calls Kit.def. No top-level globals except those named below. No fetch, no textures except canvas ones, no emoji.
Pose receives e with: moving (bool), walk (radians, grows with distance walked, use sin(e.walk)), t seconds as third argument, tele (seconds left in a wind-up, >0 means about to attack: make a big readable wind-up), flash, slow, burn, down, sp, id.
Test page: test/view3d.html, `view.show([...])`. Serve /home/user/rift with a small http server, use Playwright (require('playwright') works; launch chromium with args ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']). Look at your screenshots at zoom 1 and zoom 4, from 4 yaws, and improve until it looks like a shipped game. At most 4 rounds.

## hunters3d.js
Kit.def('hunter', (hero, main, dark, weapon, el) => model), key e.g. 'hunter:vex:2f9c95:1d6d69:shotgun:storm' (colours are hex without #, el may be ''). cap 2. Total height about 66, body radius about 16.
Pose extra fields: e.legYaw (radians, direction of walking relative to the aim, turn the legs and hips to it), e.dash, e.down (lying on the back), e.fire (0..1 recoil just after a shot). Coat tails and scarf swing with movement. Both hands hold the gun, muzzle at x=40, y=24, z=0.
Also Kit.def('drone', ...) (cap 8, hovering helper, about 22 wide, origin at its centre) and Kit.def('turret', ...) (cap 8, about 40 tall, faces +x).
## foes3d.js
Kit.def('foe', type => model) for keys 'foe:0' to 'foe:4', cap 48. Radii and names in data.js ENEMIES: the body should fill about 1.15 x radius. Drifter hovers about 18 up.
Also Kit.def('shard') (cap 170, XP pickup, about 12 tall, glowing gold crystal, few triangles), Kit.def('shardbig'), Kit.def('core') (cap 4, mission pickup about 40 tall, teal and gold, hovering).
## bosses3d.js
Kit.def('boss', type => model) for keys 'boss:10' to 'boss:13', cap 2, ink 2. Radii in data.js BOSSES (58 to 64), height 150 to 190. Wind-ups must be unmistakable.
## scene3d.js
Global Scene3 = { build(biome, seed, rocks) -> {group: THREE.Group, sky: '#hex', fog: '#hex', update(t, camX, camZ), dispose()} }. See its brief.
