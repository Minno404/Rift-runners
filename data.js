// Shared constants. Every tunable number for the game lives here.
'use strict';
const BOSS_EVERY = 5;          // waves survived before a district boss arrives
const DISTRICTS_PER_PLANET = 2; // bosses beaten before the rift to the next planet
const WORLD = { w: 2400, h: 1400, pad: 70 }; // players and enemies stay inside pad
const VIEW_H = 540;            // world units visible vertically
const MAX_CREW = 4;
var Net = { on: false, host: false, code: '', id: '' }, Crew = null; // solo. net.js replaces both and brings all play with others: leave out that one file and its script tag, and the game is solo

const WEAPONS = {
  blaster: { name: 'Repeater', dmg: 10, rate: 6,   n: 1, spread: .05, speed: 900,  life: .8,  pierce: 0, blast: 0,  r: 5 },
  shotgun: { name: 'Shotgun',  dmg: 8,  rate: 1.9, n: 6, spread: .5,  speed: 820,  life: .42, pierce: 0, blast: 0,  r: 5 },
  rail:    { name: 'Longrifle',dmg: 34, rate: 1.7, n: 1, spread: .01, speed: 1700, life: .7,  pierce: 4, blast: 0,  r: 5 },
  rocket:  { name: 'Rockets',  dmg: 26, rate: 1.5, n: 1, spread: .04, speed: 620,  life: 1.2, pierce: 0, blast: 85, r: 8 },
  // home = turns toward enemies, bounce = off walls, back = flies out and returns, push = shoves enemies
  flame:   { name: 'Flamethrower',  dmg: 3.6, rate: 17, n: 1, spread: .34, speed: 440,  life: .52, pierce: 2, blast: 0, r: 13 },
  blade:   { name: 'Throwing Blade',dmg: 19, rate: 1.7, n: 1, spread: .02, speed: 760,  life: 1.1, pierce: 99, blast: 0, r: 13, back: 1 },
  cannon:  { name: 'Pinball Cannon',dmg: 21, rate: 1.45,n: 1, spread: .03, speed: 640,  life: 1.5, pierce: 0, blast: 0, r: 12, bounce: 4, push: 1 },
  swarm:   { name: 'Hornets',       dmg: 9,  rate: 1.9, n: 3, spread: .9,  speed: 520,  life: 1.3, pierce: 0, blast: 0, r: 6, home: 1.4 },
};
const WEAPON_TEXT = { blaster: 'Fast, steady fire.', shotgun: '6 pellets at close range.', rail: 'Slow shots that pierce 4 enemies.', rocket: 'Shots that explode.',
  flame: 'A short cone of fire that passes through enemies.', blade: 'Flies out, comes back and cuts both ways.', cannon: 'A heavy ball that bounces off walls 4 times.', swarm: '3 small rockets that chase enemies.' };
const ELEMENTS = {
  storm: { name: 'Storm core', color: '#ffe14d', text: 'Hits jump to 2 nearby enemies.' },
  fire:  { name: 'Ember core', color: '#ff8a2b', text: 'Hits set enemies burning.' },
  frost: { name: 'Frost core', color: '#a8ecff', text: 'Hits slow enemies.' },
  void:  { name: 'Void core',  color: '#d9b3ff', text: 'Hits drag nearby enemies together and hurt them.' },
};
const VOID = { r: 170, pull: 16, crush: .15 }; // reach, pixels a hit, part of the hit that the others take
const FUSIONS = { // weapon -> element -> fused name
  blaster: { storm: 'Arc Repeater', fire: 'Ember Repeater', frost: 'Sleet Repeater', void: 'Null Repeater' },
  shotgun: { storm: 'Storm Cannon', fire: 'Dragon Breath', frost: 'Blizzard Fan', void: 'Black Hole Scatter' },
  rail:    { storm: 'Thunder Lance', fire: 'Solar Lance', frost: 'Glacier Lance', void: 'Void Lance' },
  rocket:  { storm: 'Tempest Rockets', fire: 'Inferno Rockets', frost: 'Avalanche Rockets', void: 'Singularity Rockets' },
  flame:   { storm: 'Plasma Thrower', fire: 'Hellmouth', frost: 'Frostbreath', void: 'Shadowflame' },
  blade:   { storm: 'Thunder Disc', fire: 'Sunwheel', frost: 'Glacier Disc', void: 'Eclipse Disc' },
  cannon:  { storm: 'Ball Lightning', fire: 'Meteor Cannon', frost: 'Hailstone Cannon', void: 'Black Marble' },
  swarm:   { storm: 'Spark Hornets', fire: 'Fire Hornets', frost: 'Ice Hornets', void: 'Phantom Hornets' },
};
const PERKS = { // glyph: shot | suit | boot | core | pet
  dmg:    { name: 'Heavy rounds',   text: '+20% damage',                         glyph: 'shot' },
  rate:   { name: 'Hair trigger',   text: '+16% fire rate',                      glyph: 'shot' },
  multi:  { name: 'Split barrel',   text: '+1 projectile, each hits 12% softer', glyph: 'shot', rare: 1 },
  pierce: { name: 'Long needles',   text: 'Shots pass through 1 more enemy',     glyph: 'shot' },
  bounce: { name: 'Ricochet',       text: 'Shots bounce 1 more time',            glyph: 'shot' },
  homing: { name: 'Bounty scent',   text: 'Shots curve toward enemies',          glyph: 'shot', rare: 1 },
  crit:   { name: 'Marked target',  text: '+10% chance to hit for double',       glyph: 'shot' },
  boom:   { name: 'Dead or alive',  text: 'Your kills explode',                  glyph: 'core', rare: 1 },
  elem:   { name: 'Core overload',  text: '+35% element strength',               glyph: 'core' },
  leech:  { name: 'Blood money',    text: 'Heal 3 every 6 kills',                glyph: 'suit' },
  hp:     { name: 'Plated coat',    text: '+25 max health and heal 25',          glyph: 'suit' },
  shield: { name: 'Rift shell',     text: 'Blocks 1 hit, recharges in 10 s',     glyph: 'suit', rare: 1 },
  speed:  { name: 'Light boots',    text: '+9% move speed',                      glyph: 'boot' },
  dash:   { name: 'Quick step',     text: 'Dash recharges 22% faster',           glyph: 'boot' },
  dashdmg:{ name: 'Shoulder check', text: 'Dashing through enemies hurts them',  glyph: 'boot' },
  drone:  { name: 'Hired gun',      text: 'A drone circles you and shoots',      glyph: 'pet', rare: 1 },
  big:    { name: 'Fat slugs',      text: '+30% shot size and +14% damage',       glyph: 'shot' },
  far:    { name: 'Rifled barrel',  text: 'Shots fly 25% faster and further, +8% damage',    glyph: 'shot' },
  finish: { name: 'Last word',      text: '+60% damage to enemies below half health', glyph: 'shot' },
  hunter: { name: 'Big game',       text: '+40% damage to bosses and elites',    glyph: 'shot' },
  still:  { name: 'Steady stance',  text: '+35% damage while you stand still',   glyph: 'boot' },
  echo:   { name: 'Echo chamber',   text: '20% chance to fire twice',            glyph: 'shot', rare: 1 },
  frenzy: { name: 'Blood rush',     text: 'Each kill: +5% fire rate for 3 s, up to 8 times', glyph: 'core', rare: 1 },
  regen:  { name: 'Field kit',      text: 'Heal 1 every second',              glyph: 'suit' },
  armor:  { name: 'Duster lining',  text: 'Take 10% less damage',                 glyph: 'suit' },
  thorns: { name: 'Spiked coat',    text: 'Enemies that touch you get hurt',     glyph: 'suit' },
  shock:  { name: 'Bad temper',     text: 'A blast around you when you are hit', glyph: 'suit' },
  magnet: { name: 'Lodestone',      text: 'Pull in XP from twice as far, +12% XP', glyph: 'pet' },
  charge: { name: 'Spare cells',    text: 'Your power recharges 18% faster',     glyph: 'core' },
  mine:   { name: 'Parting gift',   text: 'Each dash leaves a bomb behind',      glyph: 'boot', rare: 1 },
  saw:    { name: 'Saw ring',       text: 'A saw circles you and cuts',          glyph: 'pet', rare: 1 },
  chill:  { name: 'Cold shoulder',  text: 'Enemies close to you are slowed',     glyph: 'core', rare: 1 },
  greed:  { name: "Finder's fee",   text: '+1 coin every 5 kills',              glyph: 'pet' },
  charm:  { name: 'Lucky charm',    text: 'Rare cards turn up 30% more often',   glyph: 'pet' },
};
const PERK_MAX = { boom: 3, homing: 3, drone: 3, shield: 3, dash: 4, armor: 5, echo: 4, frenzy: 2, mine: 3, saw: 4, chill: 2, magnet: 3, charm: 3, charge: 4, greed: 5, shock: 3 }; // copies one run can hold, the others have no limit
const HEROES = {
  vex:    { name: 'Vex',    level: 1,   weapon: 'blaster', hp: 100, speed: 250, text: 'Steady aim, no weak spot.' },
  marrow: { name: 'Marrow', level: 10,  weapon: 'shotgun', hp: 130, speed: 232, text: 'Tough. Fights up close.' },
  quill:  { name: 'Quill',  level: 50,  weapon: 'rail',    hp: 85,  speed: 262, text: 'Long shots through a whole line.' },
  tock:   { name: 'Tock',   level: 150, weapon: 'rocket',  hp: 105, speed: 240, text: 'Rockets. Mind the walls.' },
  cass:   { name: 'Cass',   level: 250, weapon: 'flame',   hp: 120, speed: 250, text: 'Walks in close and burns the lot.' },
  wren:   { name: 'Wren',   level: 400, weapon: 'blade',   hp: 90,  speed: 275, text: 'The fastest hunter. Never loses a blade.' },
  dredge: { name: 'Dredge', level: 600, weapon: 'cannon',  hp: 150, speed: 225, text: 'Slow, huge and hard to kill.' },
  halo:   { name: 'Halo',   level: 850, weapon: 'swarm',   hp: 100, speed: 255, text: 'Lets the hornets do the aiming.' },
};
// Skill trees: 2 paths for each hunter. Steps 1 and 2 take 5 points each, step 3 costs 3 and is the big one. 1 point every 5 levels, shared by all hunters.
// [name, what one point raises, percent for each point] and [name, text, cap id, perks the run starts with]
const SKILL_EVERY = 5, SKILL_MAX = 5, SKILL_CAP = 3, SKILL_NEED = 3; // points needed in a step before the next one opens
const GAINS = { dmg: 'damage', rate: 'fire rate', hp: 'max health', speed: 'move speed', crit: 'chance to hit for double', dash: 'faster dash recharge', power: 'faster power recharge', elem: 'element strength', armor: 'less damage taken' };
const SKILLS = {
  vex:    [[['Steady hands', 'rate', 3], ['Sharp eye', 'crit', 2], ['Sixth bullet', 'Every 6th volley hits for triple damage.', 'sixth']],
           [['Tough hide', 'hp', 5], ['Long stride', 'speed', 2], ['Old friend', 'Start every run with a Hired gun drone.', '', { drone: 1 }]]],
  marrow: [[['Heavy shells', 'dmg', 4], ['Fast hands', 'rate', 3], ['Point blank', '+45% damage to enemies close to you.', 'close']],
           [['Thick bones', 'hp', 6], ['Scar tissue', 'armor', 2], ['Second skin', 'Start every run with a Rift shell.', '', { shield: 1 }]]],
  quill:  [[['Long barrel', 'dmg', 4], ['Cold blood', 'crit', 3], ['First strike', '+60% damage to enemies with most of their health.', 'first']],
           [['Light feet', 'speed', 3], ['Quick roll', 'dash', 5], ['Slipstream', 'For 2 seconds after a dash you fire 45% faster.', 'slip']]],
  tock:   [[['Bigger charge', 'dmg', 4], ['Core tuning', 'elem', 6], ['Wide load', 'Explosions reach 40% further.', 'wide']],
           [['Blast plate', 'hp', 5], ['Spare battery', 'power', 4], ['Fireworks', 'Start every run with Dead or alive.', '', { boom: 1 }]]],
  cass:   [[['Hot mix', 'dmg', 4], ['Core burner', 'elem', 6], ['Wildfire', 'Your shots set enemies burning, whatever your core.', 'burn']],
           [['Fire coat', 'armor', 3], ['Big lungs', 'hp', 5], ['Feed the flames', 'Start every run with 2 Blood money.', '', { leech: 2 }]]],
  wren:   [[['Keen edge', 'crit', 3], ['Quick wrist', 'rate', 3], ['Twin blades', 'Fire 1 more projectile.', 'twin']],
           [['Feather step', 'speed', 3], ['Tumble', 'dash', 5], ['Shoulder blades', 'Start every run with 2 Shoulder check.', '', { dashdmg: 2 }]]],
  dredge: [[['Dense shot', 'dmg', 5], ['Oiled crank', 'rate', 3], ['Trick shot', 'Shots bounce 3 more times.', '', { bounce: 3 }]],
           [['Iron gut', 'hp', 7], ['Hull plates', 'armor', 3], ['Last stand', 'Below 40% health you do 60% more damage.', 'last']]],
  halo:   [[['Sharp stings', 'dmg', 4], ['Core honey', 'elem', 6], ['Full hive', 'Start every run with 2 Split barrel.', '', { multi: 2 }]],
           [['Hum', 'power', 5], ['Wax coat', 'hp', 5], ['Bounty scent', 'Start every run with 2 Bounty scent.', '', { homing: 2 }]]],
};
// Prestige ranks: 1 star every 100 levels. Each star keeps its reward for good.
const STARS = [
  { name: 'Second look', text: 'Swap the cards 1 time each run', reroll: 1 },
  { name: 'Head start', text: 'Start each run with 1 more upgrade', pick: 1 },
  { name: 'Deep pockets', text: '+15% coins from runs', coins: .15 },
  { name: 'Card sharp', text: 'Swap the cards 1 more time', reroll: 1 },
  { name: 'Second wind', text: 'Once a run, get up again at half health', revive: 1 },
  { name: 'Old hand', text: '+15% XP', xp: .15 },
  { name: 'Wide net', text: 'Choose from 4 cards', card: 1 },
  { name: 'Full saddlebag', text: 'Start each run with 1 more upgrade', pick: 1 },
  { name: 'Fortune', text: '+25% coins from runs', coins: .25 },
  { name: 'Myth', text: 'The upgrade after every boss is rare', rare: 1 },
];
const STAR_COINS = 300; // times the number of the star, paid when it is reached. After star 10 each one adds 5% XP and coins
// Paths: after waves 2 and 4 of a district the hunter picks the way on
const PATHS = {
  road:     { name: 'Straight on',   text: 'A normal wave.', tag: 'Safe' },
  treasure: { name: 'Treasure room', text: 'Half the enemies and 10 gold piles to grab.', tag: 'Coins' },
  elite:    { name: 'Wanted gang',   text: '3 elites at once. Win a rare upgrade.', tag: 'Dangerous' },
  cursed:   { name: 'Cursed shrine', text: 'Take a rare upgrade now, with a curse.', tag: 'Cursed' },
  rest:     { name: 'Quiet camp',    text: 'Heal 60% now. No upgrade after the next wave.', tag: 'Healing' },
  stampede: { name: 'Stampede',      text: '80% more enemies. 1 more upgrade after.', tag: 'Dangerous' },
};
const CURSES = {
  fast:  { name: 'Haste curse',  text: 'Enemies move 15% faster' },
  tough: { name: 'Stone curse',  text: 'Enemies have 20% more health' },
  frail: { name: 'Glass curse',  text: 'You lose 20% of your max health' },
  heavy: { name: 'Lead curse',   text: 'Your dash recharges 40% slower' },
  blunt: { name: 'Rust curse',   text: 'You do 12% less damage' },
};
const GOLD_COINS = 3; // coins in each gold pile
// Daily bounties: 3 a day from this list, picked by the date. one = counted in a single run
const BOUNTIES = {
  kills:  { text: 'Beat {n} enemies', n: [150, 250, 400] },
  wave:   { text: 'Survive {n} waves in one run', n: [8, 11, 14], one: 1 },
  boss:   { text: 'Beat {n} bosses', n: [1, 2, 3] },
  elite:  { text: 'Beat {n} elites', n: [3, 5, 8] },
  fuse:   { text: 'Take {n} cores or core upgrades', n: [2, 4, 6] },
  paths:  { text: 'Take {n} dangerous or cursed paths', n: [1, 2, 3] },
  gold:   { text: 'Grab {n} gold piles', n: [6, 10, 16] },
  runs:   { text: 'Finish {n} runs', n: [2, 3, 4] },
};
// the outlaw of the day: one named elite in wave 3 of a run. Each day in a row pays more, up to day 7
const WANTED = { stage: 3, coins: 100, step: 50, days: 7, xp: .25, hp: 1.7, size: 1.2, types: [1, 2, 3, 4, 8, 9, 18],
  first: ['Dusty', 'Mean', 'Lucky', 'Rusty', 'Two-Tone', 'Crooked', 'Sleepy', 'Gutshot', 'Whiskey', 'Snake-Eye', 'Tin Cup', 'Bad Penny', 'Slow Hand'],
  last: ['Mabel', 'Pete', 'Hank', 'Lottie', 'Cobb', 'Rosa', 'Virgil', 'Dell', 'Otis', 'Belle', 'Jeb'] };
const BOUNTY_COINS = 60, CHEST_NEED = 10, CHEST_COINS = 600; // the weekly chest opens after 10 bounties in a week
const BIOMES = {
  rustfall:  { name: 'Rustfall',   ground: '#d98a4e', dark: '#b4622f', light: '#eda868', edge: '#6e3322', sky: '#f6cf9a', sky2: '#e79a5f', rock: '#8a4a34' },
  mosswreck: { name: 'Mosswreck',  ground: '#7fa650', dark: '#5d8440', light: '#a3c26a', edge: '#3f4a2a', sky: '#d6e6a8', sky2: '#8fbf8a', rock: '#6a6f5c' },
  glasshollow:{name: 'Glasshollow',ground: '#e8a9ae', dark: '#cb7f8d', light: '#f7ccca', edge: '#7a3f56', sky: '#fbe3d6', sky2: '#eeb0ac', rock: '#b05f7c' },
  cinderyard:{ name: 'Cinderyard', ground: '#7c4a45', dark: '#5a3034', light: '#98605a', edge: '#2e161c', sky: '#f0713c', sky2: '#a62f2c', rock: '#3d2329' },
  vault:     { name: 'The Vault',  ground: '#6d6478', dark: '#4d4560', light: '#8f879a', edge: '#2c2438', sky: '#4a3a5e', sky2: '#2e2440', rock: '#5a5068' }, // Heist only, not in PLANETS
  palecap:   { name: 'Palecap',    ground: '#dfe9e6', dark: '#b9cfd0', light: '#f8fbf7', edge: '#5b7d86', sky: '#a5d3d3', sky2: '#5fa3ab', rock: '#7f9ea6' },
};
// what each planet does to a fight (hazards.js) and the boss at the end of its second district
const PLANETS = {
  rustfall:    { boss: 10, tip: 'Dust devils wander here. They throw you and your enemies.' },
  mosswreck:   { boss: 12, tip: 'Bog slows everyone. Glowing pods heal you.' },
  glasshollow: { boss: 11, tip: 'Shots bounce off rocks. Pink crystals burst when they are hit.' },
  cinderyard:  { boss: 13, tip: 'Lava burns you and your enemies. Watch for vents.' },
  palecap:     { boss: 14, tip: 'Ice is slippery. Falling icicles mark the ground first.' },
};
// Regular enemies are types 0..9 and 15..29, district bosses 10..14, trophy beasts 30..34. isBoss(t) is true for the last two groups.
const isBoss = t => t >= 10 && t < 15 || t >= 30;
const ENEMIES = {
  0: { name: 'Skitter', hp: 16, speed: 165, r: 17, dmg: 8,  xp: 3 },  // rushes you
  1: { name: 'Spitter', hp: 24, speed: 105, r: 20, dmg: 9,  xp: 5 },  // keeps distance, aimed shots
  2: { name: 'Bulk',    hp: 70, speed: 75,  r: 30, dmg: 16, xp: 9 },  // telegraphs, then charges
  3: { name: 'Popper',  hp: 28, speed: 115, r: 22, dmg: 12, xp: 5 },  // bursts into 8 spikes on death
  4: { name: 'Drifter', hp: 36, speed: 60,  r: 24, dmg: 9,  xp: 7 },  // slow, fires rings
  // these 4 join in later waves, see MIX in enemies.js. tip is shown the first time one turns up in a run
  5: { name: 'Longeye', hp: 34, speed: 80,  r: 21, dmg: 11, xp: 9,  tip: 'It aims, then fires a long line of shots. Step aside.' },
  6: { name: 'Mender',  hp: 44, speed: 95,  r: 21, dmg: 8,  xp: 12, tip: 'It heals everything around it. Shoot it first.' },
  7: { name: 'Burrower',hp: 52, speed: 70,  r: 23, dmg: 13, xp: 11, tip: 'It digs under you and bursts out shooting. Keep moving.' },
  8: { name: 'Brood',   hp: 110,speed: 62,  r: 31, dmg: 16, xp: 13, tip: 'It splits into 3 Skitters when it dies.' },
  9: { name: 'Pouncer', hp: 30, speed: 125, r: 20, dmg: 12, xp: 7,  tip: 'It crouches, then leaps at you. Step aside.' },
  15:{ name: 'Bastion', hp: 80, speed: 62,  r: 29, dmg: 14, xp: 13, tip: 'Its shell stops your shots. Hit it when it opens to fire.' },
  16:{ name: 'Fusebug', hp: 26, speed: 150, r: 18, dmg: 14, xp: 6,  tip: 'It runs at you and blows up. Shoot it early.' },
  17:{ name: 'Trapper', hp: 42, speed: 110, r: 21, dmg: 10, xp: 9,  tip: 'It leaves burning traps on the ground. Watch your step.' },
  18:{ name: 'Whirler', hp: 40, speed: 190, r: 20, dmg: 9,  xp: 10, tip: 'It races around you and fires in. Lead your shots.' },
  19:{ name: 'Drummer', hp: 58, speed: 80,  r: 23, dmg: 9,  xp: 14, tip: 'Its drum speeds up every enemy near it. Shoot it first.' },
};
const ELITES = { // a stronger version of any regular enemy with one more ability
  1: { name: 'Swift',    color: '#5fd8ff', text: 'Faster, and it lunges at you.' },
  2: { name: 'Guarded',  color: '#ffd34d', text: 'It raises a shield. Wait for the shield to drop.' },
  3: { name: 'Volatile', color: '#ff5a3c', text: 'It fires rings and bursts when it dies.' },
  4: { name: 'Caller',   color: '#c98cff', text: 'It calls in more Skitters.' },
};
const ELITE_COINS = 3, ELITE_FROM = 7; // coins for each elite beaten, and the first stage they show up in (wave 6)
const BOSSES = {
  10: { name: 'Warden Brask',   hp: 1150,  speed: 95, r: 62, dmg: 20, xp: 90, power: 'ram' },
  11: { name: 'Mother Static',  hp: 1050,  speed: 70, r: 58, dmg: 16, xp: 90, power: 'static' },
  12: { name: 'The Tollkeeper', hp: 1100,  speed: 65, r: 60, dmg: 16, xp: 90, power: 'toll' },
  13: { name: 'Old Cinder',     hp: 1120,  speed: 60, r: 64, dmg: 18, xp: 90, power: 'nova' },
  14: { name: 'Father Frost', hp: 1180, speed: 72, r: 63, dmg: 18, xp: 90, power: 'snap' },
  // trophy beasts: only in Trophy Hunt, one for each planet. trophy = the decoration that it leaves
  30: { name: 'Dune Maw',      hp: 1300, speed: 90, r: 66, dmg: 18, xp: 110, trophy: 'maw',   biome: 'rustfall',    text: 'A sand worm as long as a train.' },
  31: { name: 'Old Mossback',  hp: 1600, speed: 55, r: 72, dmg: 20, xp: 110, trophy: 'moss',  biome: 'mosswreck',   text: 'A walking hill with a shell of stone.' },
  32: { name: 'Glass Stag',    hp: 1150, speed: 120,r: 58, dmg: 16, xp: 110, trophy: 'stag',  biome: 'glasshollow', text: 'Antlers of living crystal. Very fast.' },
  33: { name: 'Ember Boar',    hp: 1400, speed: 100,r: 64, dmg: 22, xp: 110, trophy: 'boar',  biome: 'cinderyard',  text: 'Tusks like ploughs and a furnace inside.' },
  34: { name: 'White Mammoth', hp: 1700, speed: 65, r: 74, dmg: 20, xp: 110, trophy: 'tusks', biome: 'palecap',     text: 'The last of its herd, and in a bad mood.' },
};
const BEASTS = [30, 31, 32, 33, 34];
// ---- game modes. level = when it opens for new hunters, unit = how the best result reads ----
const MODES = {
  endless: { name: 'Endless',      level: 1, text: 'Survive wave after wave. A boss comes every 5 waves.', best: 'Best wave' },
  heist:   { name: 'Heist',        level: 2, text: 'Rob a vault and get out before the alarm brings everyone. Fall and you lose most of it.', best: 'Best haul' },
  rush:    { name: 'Boss Rush',    level: 4, text: 'All 5 bosses, one after the other, against the clock.', best: 'Best time' },
  hunt:    { name: 'Trophy Hunt',  level: 6, text: 'Track a giant beast and mount its trophy in your base.', best: 'Trophies' },
  defence: { name: 'Base Defence', level: 8, text: 'Waves attack your own base. Build turrets and traps to guard your stash.', best: 'Best wave' },
};
// the very first run: two gentle waves, then a small boss that pays at once. hp and hurt are factors until it falls
const FIRST = { boss: 3, type: 10, left: [6, 9], hp: .7, bossHp: .32, hurt: .55, coins: 150 };
// Rare finds, kept for good once found. gun = the weapon that it is, pet = its model. perks count on top of the run's own (see PERKS) while it is carried
const FINDS = {
  old:   { name: 'Old Faithful',   gun: 'blaster', perks: { echo: 2, crit: 1 },   text: '40% chance to fire twice. +10% chance to hit for double.' },
  last:  { name: 'Last Call',      gun: 'shotgun', perks: { multi: 1, pierce: 1 },text: '2 more pellets, and each one passes through an enemy.' },
  long:  { name: 'Long Goodbye',   gun: 'rail',    perks: { bounce: 2, crit: 1 }, text: 'Shots bounce twice. +10% chance to hit for double.' },
  sunday:{ name: 'Sunday Sermon',  gun: 'rocket',  perks: { boom: 2 },            text: 'Everything it kills explodes as well.' },
  devil: { name: "Devil's Breath", gun: 'flame',   perks: { big: 2 },             text: 'A flame 60% wider that burns 28% hotter.' },
  moon:  { name: 'Half Moon',      gun: 'blade',   perks: { multi: 1, big: 1 },   text: 'Throws 2 blades at once, both larger.' },
  eight: { name: 'Eight Ball',     gun: 'cannon',  perks: { homing: 2, pierce: 1 }, text: 'The ball steers toward enemies and rolls through one.' },
  mob:   { name: 'Angry Mob',      gun: 'swarm',   perks: { multi: 2 },           text: '2 more hornets in every swarm.' },
  dog:   { name: 'Biscuit',        pet: 'dog',     perks: { magnet: 2 }, kind: 'Sand hound',      text: 'Fetches XP from 3 times as far. +24% XP.' },
  crow:  { name: 'Sticky',         pet: 'crow',    perks: { greed: 3 },  kind: 'Thieving crow',   text: 'Steals 3 coins for every 5 kills.' },
  tort:  { name: 'Kettle',         pet: 'tort',    perks: { shield: 1 }, kind: 'Tin tortoise',    text: 'Blocks 1 hit, then needs 10 seconds.' },
  hog:   { name: 'Nettle',         pet: 'hog',     perks: { thorns: 2 }, kind: 'Cactus hedgehog', text: 'Enemies that touch you get hurt badly.' },
  fox:   { name: 'Flurry',         pet: 'fox',     perks: { chill: 1 },  kind: 'Snow fox',        text: 'Enemies close to you are slowed.' },
  moth:  { name: 'Wick',           pet: 'moth',    perks: { regen: 1, charm: 1 }, kind: 'Lantern moth', text: 'Heals 1 every second. Rare cards turn up more often.' },
};
const FIND_ODDS = { wanted: .07, boss: .05, elite: .015, dry: .08, dryMax: 25, had: .05 }; // dry = added for each run since the last find, had = taken off for each one owned
const BUILDS = { // Base Defence. cost in scrap, one scrap for each kill and more for tough ones
  gun:    { name: 'Turret', cost: 30, r: 22, text: 'Shoots by itself. Build again on it to upgrade.' },
  spikes: { name: 'Spikes', cost: 15, r: 40, text: 'Hurts what walks over it.' },
  frost:  { name: 'Frost',  cost: 20, r: 95, text: 'Slows everything around it.' },
};
const POWERS = {
  ram:    { name: "Brask's Ram",     boss: 10, cd: 9,  text: 'Charge forward, unhurt, and smash what you hit.' },
  static: { name: 'Static Field',    boss: 11, cd: 10, text: 'Lightning strikes the 8 nearest enemies.' },
  toll:   { name: 'Toll Guns',       boss: 12, cd: 14, text: 'Drop 2 turrets that fire for 8 seconds.' },
  nova:   { name: 'Cinder Nova',     boss: 13, cd: 10, text: 'Throw a ring of 24 burning shots.' },
  snap:   { name: 'Cold Snap',       boss: 14, cd: 11, text: 'Chill and hurt every enemy near you, and clear their shots.' },
};
const EVENT_MODS = {
  blackout: { name: 'Blackout',     text: 'You only see what is near you.' },
  redtide:  { name: 'Red rift',     text: 'Enemies move 30% faster and give double XP.' },
  glass:    { name: 'Glass coat',   text: 'Half your health, double your damage.' },
  swarm:    { name: 'Swarm',        text: '60% more enemies, each with 40% less health.' },
  boomers:  { name: 'Short fuse',   text: 'Every enemy bursts into spikes.' },
  giants:   { name: 'Giants',       text: 'Enemies are bigger, tougher and worth 60% more XP.' },
  ricochet: { name: 'Ricochet week',text: 'Your shots start with 3 bounces.' },
  adrift:   { name: 'Loose gravity',text: 'You move faster and slide.' },
};
const STATS = { // permanent, 1 point per level. bonus = max * p / (p + 80), so level 1000 stays balanced
  dmg:  { name: 'Aim',    text: 'Damage',               max: 1.5 },
  hp:   { name: 'Grit',   text: 'Health', max: 2.0 },
  rate: { name: 'Hands',  text: 'Fire rate',            max: .6 },
  speed:{ name: 'Legs',   text: 'Speed', max: .3 },
  luck: { name: 'Nose',   text: 'Luck, XP', max: .8 },
};
// ---- helpers used everywhere ----
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const hash = (...a) => { let h = 2166136261; for (const c of a.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rngOf = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pickOf = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const shuffled = (arr, r = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Endless always ends: after wave 12 enemies outgrow any set of upgrades.
const steep = n => Math.pow(1.055, Math.max(0, n - 12));
const dmgAt = s => (1 + .04 * (s - 1)) * Math.pow(1.025, Math.max(0, s - 15));
// ---- home camp ----
const CAMP = { w: 1000, h: 660, pad: 46, max: 120 };
const spotOpen = k => !!SPOTS[k].screen; // without net.js the fire is only a fire
const SPOTS = { // places in the camp; r keeps decorations away, screen is what it opens
  gate:   { name: 'Portal',         x: 500, y: 96,  r: 86, screen: 'modes', text: 'Game modes' },
  board:  { name: 'Contract board', x: 175, y: 165, r: 62, screen: 'missions', text: 'Missions' },
  beacon: { name: 'Event beacon',   x: 825, y: 165, r: 62, screen: 'weekly', text: 'Weekly event' },
  fire:   { name: 'Camp fire',      x: 170, y: 480, r: 66 },
  shop:   { name: 'Trading post',   x: 884, y: 318, r: 56, screen: 'shop', text: 'Shop' },
  tent:   { name: 'Your tent',      x: 832, y: 470, r: 80, screen: 'hunter', text: 'Hunter' },
};
// what a placed decoration can raise, in percent
const GIVES = { coins: 'coins', xp: 'XP', luck: 'luck', hp: 'health', dmg: 'damage', rate: 'fire rate', speed: 'speed' };
const DECOS = { // r = size on the floor, flat = walk over it, need = what unlocks it, give = bonus in percent while it is placed
  lantern:  { name: 'Lantern post',   r: 14, give: ['xp', 2], need: {} },
  crate:    { name: 'Supply crates',  r: 26, give: ['coins', 2], need: {} },
  barrel:   { name: 'Barrel',         r: 17, give: ['hp', 1], need: {} },
  cactus:   { name: 'Cactus',         r: 18, give: ['dmg', 1], need: {} },
  rug:      { name: 'Woven rug',      r: 44, flat: 1, give: ['speed', 1], need: {} },
  bench:    { name: 'Log bench',      r: 28, give: ['hp', 1], need: {} },
  chair:    { name: 'Camp chair',     r: 18, price: 90, give: ['rate', 1], need: { level: 3 } },
  sign:     { name: 'Signpost',       r: 14, price: 110, give: ['xp', 3], need: { level: 5 } },
  bones:    { name: 'Old bones',      r: 30, price: 140, give: ['dmg', 2], need: { level: 8 } },
  hammock:  { name: 'Hammock',        r: 42, price: 180, give: ['hp', 3], need: { level: 12 } },
  flowers:  { name: 'Flower bed',     r: 32, flat: 1, price: 200, give: ['luck', 3], need: { level: 16 } },
  scope:    { name: 'Telescope',      r: 22, price: 260, give: ['luck', 4], need: { level: 20 } },
  tank:     { name: 'Water tower',    r: 36, price: 340, give: ['hp', 4], need: { level: 30 } },
  jukebox:  { name: 'Jukebox',        r: 22, price: 450, give: ['rate', 3], need: { level: 45 } },
  windmill: { name: 'Windmill',       r: 34, price: 600, give: ['speed', 2], need: { level: 70 } },
  statue:   { name: 'Golden hunter',  r: 32, price: 900, give: ['coins', 8], need: { level: 100 } },
  ramskull: { name: "Brask's skull",  r: 30, give: ['dmg', 3], need: { boss: 'ram' } },
  coil:     { name: "Static's crown", r: 24, give: ['rate', 3], need: { boss: 'static' } },
  toll:     { name: 'Stolen toll sign', r: 26, give: ['coins', 6], need: { boss: 'toll' } },
  furnace:  { name: "Cinder's belly", r: 30, give: ['dmg', 3], need: { boss: 'nova' } },
  horn:     { name: 'Frozen antler',  r: 28, give: ['hp', 4], need: { boss: 'snap' } },
  crystal:  { name: 'Hollow crystal', r: 26, give: ['luck', 5], need: { mission: 'm3' } },
  safe:     { name: 'The strongbox',  r: 24, give: ['coins', 6], need: { mission: 'm6' } },
  flag:     { name: 'Hunter flag',    r: 16, give: ['xp', 4], need: { wave: 10 } },
  shard:    { name: 'Rift shard',     r: 34, give: ['xp', 6], need: { wave: 20 } },
  banner:   { name: 'Event banner',   r: 26, give: ['coins', 5], need: { weekly: 1 } },
  // trophies from Trophy Hunt
  maw:      { name: 'Maw of the dunes', r: 34, give: ['dmg', 4], need: { beast: 30 } },
  moss:     { name: 'Mossback shell',   r: 34, give: ['hp', 6], need: { beast: 31 } },
  stag:     { name: 'Glass antlers',    r: 28, give: ['speed', 3], need: { beast: 32 } },
  boar:     { name: 'Ember tusks',      r: 30, give: ['rate', 4], need: { beast: 33 } },
  tusks:    { name: 'Mammoth tusks',    r: 34, give: ['luck', 8], need: { beast: 34 } },
  // sold at the trading post only
  grill:    { name: 'Barrel grill',   r: 24, price: 80, give: ['hp', 2],   need: { shop: 1 } },
  boombox:  { name: 'Boombox',        r: 18, price: 120, give: ['rate', 2],  need: { shop: 1 } },
  palm:     { name: 'Rift palm',      r: 20, price: 160, give: ['luck', 3],  need: { shop: 1 } },
  sofa:     { name: 'Old sofa',       r: 36, price: 220, give: ['xp', 4],  need: { shop: 1 } },
  neon:     { name: 'Neon cactus',    r: 20, price: 300, give: ['coins', 5],  need: { shop: 1 } },
  fountain: { name: 'Stone fountain', r: 40, price: 420, give: ['hp', 4],  need: { shop: 1 } },
  arcade:   { name: 'Arcade machine', r: 22, price: 520, give: ['xp', 5],  need: { shop: 1 } },
  dog:      { name: 'Robot dog',      r: 22, price: 700, give: ['dmg', 4],  need: { shop: 1 } },
  bike:     { name: 'Hover bike',     r: 38, price: 950, give: ['speed', 4],  need: { shop: 1 } },
  globe:    { name: 'Star globe',     r: 28, price: 1300, give: ['luck', 8], need: { shop: 1 } },
};
// ---- coins and bases. Coins come from runs only ----
const RUN_COINS = (wave, kills) => Math.round(wave * 5 + kills / 8);
const MISSION_COINS = 150, WEEK_COINS = 200, START_COINS = 150;
const BASES = { // hold = how many decorations fit, bonus = extra coins from every run
  camp:   { name: 'Dust camp',     price: 0,     hold: 60,  bonus: 0,   text: 'Where every hunter starts.' },
  grove:  { name: 'Moss grove',    price: 1200,  hold: 75,  bonus: .05, text: 'Giant mushrooms and fireflies.' },
  lodge:  { name: 'Snow lodge',    price: 3000,  hold: 90,  bonus: .1,  text: 'A log cabin above the clouds.' },
  market: { name: 'Night market',  price: 6000,  hold: 105, bonus: .15, text: 'Neon towers that never close.' },
  keep:   { name: 'Golden keep',   price: 12000, hold: 120, bonus: .25, text: 'A castle for a living legend.' },
};
