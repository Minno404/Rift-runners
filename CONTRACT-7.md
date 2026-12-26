# Seven additions: who owns what
data.js, meta.js, core.js, ui.js, hub.js, net.js, style.css: main thread only. Read data.js first: WEAPONS, FUSIONS, HEROES, PLANETS, BOSSES 14, POWERS.snap, PATHS are final.
- A: hunters3d.js, icons3d.js, decos3d.js, art.js
- B: hazards.js, enemies.js, bosses3d.js, test/foes.js
- C: sfx.js
- D: view3d.js
Classic scripts share globals, no build step. No new files except test files. Never edit a file you do not own: report what you need instead.
Kit API: kit3d.js. Kit.def(key, (...args) => ({cap, ink, shadow, parts:{name:{geo, at, parent}}, pose(p,e,t)})), geo is ONE joined geometry (Kit.join), Kit.put('key:arg', {x,y,z,yaw,rx,s,sx,sz,t,e,fx}). Game x,y -> 3D x,z. +x is forward. fx = [r,g,b,mix].

## Haz (B)
Haz.KEYS: Kit keys to build ahead. build(biome, seed, rocks) -> plain array, same for the same seed (co-op). step(list, dt, a) every frame; sets a.me.grip (1 = normal, .12 = ice) and a.me.drag (speed factor), both already reset to 1. shotHit(list, s, a) -> true when it eats the shot s {x,y,vx,vy,d,r}. draw(list, t, near) calls Kit.put; near(o, margin) = on screen.
a = {me, foes, rocks, t, stage, fight, host, hurt(fraction of max health; has its own .55 s safe time), heal(fraction), hitFoe(e, dmg) (host only, inside), burst(x,y,n,speed,color), ring(x,y,r,color,seconds), fx(obj), shake(n), play(sound)}
me: x,y,vx,vy,r,dashT(>0 while dashing). Foes: x,y,vx,vy,r,t(>=10 boss),sp(>0 not there yet),hp,max.

## Sfx (C)
music(on, intensity 0..1, theme) theme = 'camp' | rustfall | mosswreck | glasshollow | cinderyard | palecap | boss10..boss14 | undefined (keep the last one). play(name) names: all old ones, shot_flame, shot_blade, shot_cannon, shot_swarm, crit, elite, bigboom, gold, claim, chest, path, curse, revive, star, sizzle, ice, bounce, pod, crystal, gust, freeze.

## Effects (D)
R.fx kinds: 'p' bit, 'r' ring {x,y,r,c,t,m}, 'ghost', 'z' (flat, drawn by core), and new: 'hit' {x,y,a,big,c,t,m} = shot lands on a foe going in direction a; 'boom' {x,y,r,c,t,m} = explosion; 'die' {x,y,r,c,boss,t,m} = foe dies; 'snap' {x,y,r,t,m} = freeze wave. t counts down from m seconds.
Shots: {x,y,vx,vy,r,w,el,blast,life,ret} w = weapon key, ret = 1 when a blade is coming back.
