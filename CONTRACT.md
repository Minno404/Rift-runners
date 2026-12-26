# Planet Poachers: file contract

Landscape twin-stick roguelike for iPhone Safari and the Claude app, canvas 2D, no libraries, no build step.
Classic scripts sharing globals, loaded in this order:
data.js, meta.js, sfx.js, art.js, net.js, enemies.js, core.js, ui.js. Each file: 'use strict', plain readable code, few comments.
Read data.js first. Do not edit a file you do not own. No fetch, no remote images, no alert/confirm, no emoji.
Your file must load with no error when window.claude is missing and when localStorage throws.
Never use names starting with these prefixes for new top-level globals unless you own them:
Meta, Sfx, Art, Net, Foe, Core, UI. Put everything you own inside that ONE global object (private helpers inside an IIFE).

## Stage
index.html has <div id="stage"><canvas id="cv"></canvas><div id="hud"></div><div id="scr"></div></div>.
Core owns stage size: Core.W, Core.H are the landscape stage size in CSS px (iPhone about 844x390, smallest 640x330).
On a touch device held in portrait, Core rotates #stage by 90 degrees with CSS, so NEVER use vw, vh, position:fixed,
window.innerWidth or media queries on width. Use % of #stage and container units (cqw, cqh: #stage is a size container).

## Meta (meta.js): profile, levels, missions, weekly, leaderboard
Meta.P  profile, plain JSON: {v:1, xp:0, stats:{dmg,hp,rate,speed,luck}, hero:'vex', coat:'teal', coats:['teal'],
  powers:{ram:n,...} times each boss was beaten, power:'' equipped, best:{wave:0,score:0}, missions:{id:true},
  weekly:{id:'', best:0, claimed:0}, lastDay:'', runs:0, kills:0, mute:false, seenHelp:false}
Meta.need(level) XP from level to level+1. Meta.level(xp=P.xp) -> {level, into, need}. Meta.rank(level) -> title string (a new one every 100 levels).
Meta.points() unspent stat points (level-1 minus spent). Meta.spend(stat, n=1). Meta.bonus(stat) current fraction. Meta.refund() resets all points.
Meta.addXp(n) -> {from, to} levels, and saves. Meta.powerLevel(id). Meta.beatBoss(type) adds 1 to that power, equips it if none equipped, returns {id, first:boolean}, saves.
Meta.COATS {id:{name, main, dark, how}} colours; Meta.unlockCoat(id).
Meta.save() local at once, db debounced. Meta.init() async: loads local, then db; calls Meta.onchange() when the profile changed from the db.
Meta.MISSIONS array of {id,name,biome,type:'waves'|'survive'|'cores'|'boss',goal,base(difficulty offset),boss?,dark?,xp,before,after}. Meta.missionOpen(id).
Meta.week(now=Date.now()) -> {id, name, seed, mods:[2 keys of EVENT_MODS], boss, endsAt, coat, tiers:[3 scores]}. Same for everyone, Monday 00:00 UTC.
Meta.finishRun({mode:'endless'|'mission'|'weekly', mid, wave, score, kills, xp, won}) -> {xpTotal, from, to, dailyBonus, newBest, coat|null, missionXp, weeklyXp}. The run's own xp is ALREADY banked by addXp during the run; finishRun adds only the bonuses.
Meta.board() async -> [{name, score, wave, me}] this week's top 8, [] when unavailable. Meta.boardOn boolean.
Meta.endlessBoard() same, sorted by wave.

## Sfx (sfx.js): WebAudio synth, no files
Sfx.unlock() from a user gesture. Sfx.play(name): shot_blaster shot_shotgun shot_rail shot_rocket hit kill boom hurt dash power pick fuse shard wave boss bossdown over ui levelup zap.
Rate limited per name (shot/hit/shard about 45 ms). Sfx.music(on, intensity 0..1): a light generative loop. Sfx.mute(bool). Silent and harmless without AudioContext.

## Art (art.js): all drawing primitives, context already in world units
Art.ground(biome, seed, rocks) -> prepares and caches the offscreen floor of a district (WORLD size plus margin). rocks: [{x,y,r}].
Art.drawSky(c, W, H, biome, camx, camy, t) screen space, behind everything, parallax drifting land chunks. Art.drawGround(c) world space.
Art.rock(c, rock) one pillar with height, drawn in the y-sort (base at rock.x,rock.y, radius rock.r).
Art.hunter(c, {x,y,aim,face:1|-1,hero,coat,weapon,el,moving,t,down,flash,dash,me}) body plus separate gun rotated to aim, shadow, scarf.
  Total height about 62 units, collision radius 16, x,y is the centre of the body. Art.muzzle(x,y,aim) -> {x,y} gun tip.
Art.enemy(c, e, t): e={t:type 0..4|10..13, x,y,r,hp,max,face,tele,slow,burn,sp,flash,big}. sp>0 = still arriving: draw only an opening rift crack. tele = about to attack: obvious wind-up.
Art.shot(c, s): own shot {x,y,vx,vy,r,el,w:weapon}. Art.eshot(c, b) enemy bullet {x,y,vx,vy,r,k:0 orb,1 spike,2 boss}: hot coral with a pale core, readable on every biome.
Art.shard(c, x,y,t,big) XP pickup. Art.core(c,x,y,t) mission pickup. Art.drone(c,x,y,aim,t) Art.turret(c,x,y,aim,t).
Art.menu(c, W, H, t, {hero, coat}) full menu background in screen px: hunter LARGE on a broken ledge at left (about x 8..45% of width), cracked planet, sunset sky. Right 50% stays calm for buttons.
Art.portrait(c, w, h, {hero, coat}) bust or full figure for the hunter screen. Art.bossPortrait(c,w,h,type).
Art.planetIcon(c,w,h,biome,seed). Cache sprites in offscreen canvases at 3x scale; no filter, no shadowBlur, no per-frame gradients on sprites. 40 enemies must draw in under 4 ms on a phone.

## Foe (enemies.js): runs only on the host or in solo
world object w passed in by Core: {t, stage(difficulty number), foes:[], rocks, targets:[{x,y,r,alive}], mods:Set of EVENT_MODS keys, crew:n players, rng}
Foe.make(w, type, x, y) -> enemy {id(int, increasing), t, x,y,r,hp,max,dmg,speed,xp,face,vx,vy,tele:0,slow:0,burn:0,burnDps:0,sp:.7,flash:0,...own ai fields}, pushed to w.foes. Scales with w.stage, crew and mods.
Foe.mix(w, stage, rng) -> type for the next spawn (new types appear at stage 1,2,3,4,5). Foe.count(stage) enemies in a wave.
Foe.update(w, dt, shoot, spawn): moves all foes. shoot(x, y, angle, speed, kind, dmg) makes one enemy bullet. Steers round rocks, keeps foes apart, inside WORLD.pad. Handles sp, tele, slow (45% slower), burn is applied by Core.
Foe.onDeath(w, e, shoot): popper spikes, and spikes for all with the boomers mod.
Bosses: Brask charges and fans. Static rings and orbits. Tollkeeper fans, walls with a gap, summons. Cinder spirals and slams. Three clear attacks each, every one telegraphed 0.5 s or more, faster under 50% health.

## Net (net.js): co-op over the claude `room` capability
See the Net brief. API: Net.on (in a crew), Net.host (I am host), Net.code, Net.id (4 chars of my peer label), Net.peers() -> other players' cleaned state objects [{id, by, host, x,y,aim,fire,hp,down,hero,coat,weapon,el,n,level,ready,name}] (raw targets, Core interpolates).
Net.available() async boolean. Net.create() async -> code (4 letters). Net.join(code) async -> true | error string ("No crew with that code", "Crew is full"...). Net.leave().
Net.me(state) publish my player (called every frame, throttle to 15/s). Host only: Net.world(obj) (throttle 15/s) with
 {r:runId, s:stage, st:'f'|'p'|'o' (fight, pick, over), sd:seed, e:[[id,type,x,y,hp 0..100,flags]], b:[[id,x,y,vx,vy,kind,dmg]] recent bullets, x:[[id,type,x,y,byId]] recent deaths}; keep it under 4 KiB of JSON: drop oldest bullets first, then deaths.
Guests: Net.w() latest validated world or null. Net.hit(eid, dmg, flags) queue damage, travels in my presence as a ring of the last ~1 s [[hid,eid,dmg,flags]].
Host: Net.takeHits() -> [{by, eid, dmg, flags}] each exactly once. Net.onlost(reason) is called when the host leaves or the link ends.

## UI (ui.js, style.css, index.html): all DOM screens. Core never writes HTML
UI.init(). UI.show(name, data): 'menu','hunter','missions','weekly','crew','pause','help','end','brief', or '' to hide.
UI.pick(cards, cb, opts): cards [{kind:'weapon'|'element'|'perk', id, title, text, tag, rare}], cb(index) once. opts {title, sub}. UI.waitCrew(text).
UI.hud(h) called about 10/s: {hp,max,shield,level,frac,wave,label,sub,weapon,el,power,powerCd 0..1,score,boss:{name,frac}|null,crew:[{name,hp,down}]}. Only touch the DOM on change.
UI.banner(title, sub) big centred text about 1.8 s, does not block touches. UI.toast(text).
UI calls Core: Core.start({mode:'endless'|'mission'|'weekly', mid, coop:boolean}), Core.pause(bool), Core.quit(), Core.state 'menu'|'play'|'paused'|'pick'|'end'.

## Maps

`maps.js` holds 3 hand-drawn layouts per planet and the solid circles of every piece. `floor3d.js` paints the ground, `pieces3d.js` builds the landmarks, `scene3d.js` puts them together. Check a changed layout with `node test/maps.js` (paths, start, hazards) and look at it with `node test/wide.js <outdir> <planet>`.
