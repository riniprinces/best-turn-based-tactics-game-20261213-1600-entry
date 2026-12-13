// Thornbanner — static game data: classes, abilities, terrain and campaign maps.
'use strict';

const TB = {
  W: 1280, H: 800, COLS: 12, ROWS: 9, TILE: 64,
  BOARD_X: 262, BOARD_Y: 66,
  screen: 'cover', mapIdx: 0, round: 1, units: [], queue: [], qIdx: 0,
  activeId: null, mode: 'idle', abilityId: null, hover: { x: -1, y: -1 },
  cursor: { x: 0, y: 0 }, mouse: { x: 0, y: 0 }, reachable: new Map(),
  forecast: null, log: [], particles: [], floaters: [], projectiles: [],
  tweens: [], buttons: [], busy: false, shake: 0, time: 0, muted: false,
  help: false, paused: false, carry: null, inspectId: null, hoverBtn: null,
  stats: null, result: null, campaignDone: false, rngState: 1, aiTimer: 0,
  pathPreview: [], message: '', messageT: 0, startedAt: 0,
};

function tbSeed(n) { TB.rngState = (n >>> 0) || 1; }
function tbRand() { // mulberry32 — deterministic for seeded screenshot states
  TB.rngState = (TB.rngState + 0x6D2B79F5) >>> 0;
  let t = TB.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function tbHash(x, y, s) { // stable per-tile decoration hash
  let h = (x * 374761393 + y * 668265263 + (s || 0) * 974634211) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => x + ',' + y;

const TERRAIN = {
  '.': { name: 'Vale Grass', cost: 1, def: 0, evade: 0, desc: 'Open ground. No bonus.' },
  'F': { name: 'Thornwood', cost: 2, def: 2, evade: 20, desc: '+2 DEF, +20 evade. Costs 2 to enter.' },
  'H': { name: 'High Hill', cost: 2, def: 1, evade: 10, desc: '+1 DEF, +10 evade, +1 range & +15 hit for ranged.' },
  '~': { name: 'Siltwater', cost: 99, def: 0, evade: 0, desc: 'Deep river. Impassable — use the bridge.' },
  '=': { name: 'Stone Bridge', cost: 1, def: 0, evade: 0, desc: 'The only dry crossing. A chokepoint.' },
  'R': { name: 'Old Ruins', cost: 2, def: 3, evade: 15, desc: '+3 DEF, +15 evade. Costs 2 to enter.' },
  'S': { name: 'Dawn Shrine', cost: 1, def: 1, evade: 10, desc: 'Heals 6 HP at the start of each round.' },
  'A': { name: 'Ashen Ground', cost: 1, def: 0, evade: 0, desc: 'Scorched earth. The ash-wraiths love it here.' },
};

const ABILITIES = {
  shieldwall: { name: 'Shield Wall', icon: '⛨', mp: 3, cd: 3, range: [0, 0], target: 'self',
    desc: 'Self and adjacent allies gain +4 DEF for 2 rounds.' },
  charge: { name: 'Banner Charge', icon: '⚑', mp: 4, cd: 3, range: [1, 1], target: 'enemy', power: 7,
    desc: 'A crashing melee blow: +7 power and the target is Stunned (loses its next activation).' },
  volley: { name: 'Thorn Volley', icon: '➶', mp: 4, cd: 3, range: [2, 3], target: 'tile', power: 5, aoe: 1,
    desc: 'Rain arrows on a tile: every enemy in the cross takes a shot at +5 power.' },
  pin: { name: 'Pinning Shot', icon: '◎', mp: 3, cd: 2, range: [2, 3], target: 'enemy', power: 3,
    desc: '+3 power and the target is Pinned: -2 MOV and -3 SPD for 2 rounds.' },
  nova: { name: 'Ember Nova', icon: '✸', mp: 6, cd: 3, range: [1, 3], target: 'tile', power: 8, aoe: 1,
    desc: 'Detonate a tile: enemies in the cross take +8 fire power and Burn for 2 rounds.' },
  lance: { name: 'Cinder Lance', icon: '♆', mp: 4, cd: 2, range: [2, 4], target: 'enemy', power: 9,
    desc: 'A piercing lance of cinder at long range: +9 power, ignores terrain DEF.' },
  mend: { name: 'Mend', icon: '✚', mp: 4, cd: 1, range: [0, 3], target: 'ally', heal: 16,
    desc: 'Restore 16 HP to an ally (or yourself) within 3 tiles.' },
  ward: { name: 'Dawn Ward', icon: '☀', mp: 4, cd: 3, range: [0, 3], target: 'ally', heal: 8,
    desc: 'Heal an ally 8 HP and grant +4 DEF for 2 rounds.' },
  backstab: { name: 'Backstab', icon: '🗡', mp: 3, cd: 2, range: [1, 1], target: 'enemy', power: 5,
    desc: '+5 power. If an ally also threatens the target, this always crits.' },
  smoke: { name: 'Smoke Veil', icon: '☁', mp: 3, cd: 3, range: [0, 0], target: 'self',
    desc: '+30 evade and +2 DEF for 2 rounds, and you may move again this activation.' },
  drain: { name: 'Ash Drain', icon: '☾', mp: 4, cd: 2, range: [1, 2], target: 'enemy', power: 5,
    desc: '+5 power; the wraith drinks the damage as healing.' },
  ashnova: { name: 'Ash Nova', icon: '✸', mp: 6, cd: 3, range: [1, 3], target: 'tile', power: 7, aoe: 1,
    desc: 'The Warlord bursts a tile in ash-fire: +7 power to heroes in the cross.' },
  summon: { name: 'Call the Ashen', icon: '♟', mp: 8, cd: 4, range: [0, 0], target: 'self',
    desc: 'Raise two Ash Thralls beside the Warlord.' },
};

const CLASSES = {
  knight: { name: 'Knight', weapon: 'sword', color: '#3f6fb5', dark: '#274a7d', trim: '#e8c574',
    hp: 38, mp: 10, atk: 11, def: 7, spd: 6, move: 4, range: [1, 1], abilities: ['shieldwall', 'charge'],
    desc: 'Anvil of the company. Holds bridges and shrine steps.' },
  archer: { name: 'Archer', weapon: 'bow', color: '#4d8a4f', dark: '#2f5c33', trim: '#d9e6a3',
    hp: 26, mp: 10, atk: 10, def: 4, spd: 9, move: 5, range: [2, 3], abilities: ['volley', 'pin'],
    desc: 'Thornwood markswoman. Deadly from a hill, fragile up close.' },
  pyromancer: { name: 'Pyromancer', weapon: 'staff', color: '#b5502e', dark: '#7c3319', trim: '#ffb35c',
    hp: 24, mp: 16, atk: 12, def: 3, spd: 7, move: 4, range: [1, 2], abilities: ['nova', 'lance'],
    desc: 'She answers ash with honest fire. Area damage, thin robes.' },
  cleric: { name: 'Cleric', weapon: 'mace', color: '#c9b458', dark: '#8a7a34', trim: '#fff3c4',
    hp: 28, mp: 16, atk: 8, def: 5, spd: 7, move: 4, range: [1, 1], abilities: ['mend', 'ward'],
    desc: 'Dawn-priest of the vale. Keeps the banner standing.' },
  rogue: { name: 'Rogue', weapon: 'dagger', color: '#6b4d8a', dark: '#46315e', trim: '#c9a7eb',
    hp: 27, mp: 10, atk: 11, def: 4, spd: 11, move: 6, range: [1, 1], abilities: ['backstab', 'smoke'],
    desc: 'Fastest blade in the vale. Strikes where allies threaten.' },
  thrall: { name: 'Ash Thrall', weapon: 'claw', color: '#5a5a66', dark: '#35353f', trim: '#ff7a4d',
    hp: 22, mp: 6, atk: 9, def: 3, spd: 5, move: 4, range: [1, 1], abilities: [],
    desc: 'A villager the ash hollowed out. Slow, relentless.' },
  cinder: { name: 'Cinder Archer', weapon: 'bow', color: '#7a4a3a', dark: '#4d2c20', trim: '#ff9a5c',
    hp: 20, mp: 8, atk: 9, def: 3, spd: 8, move: 4, range: [2, 3], abilities: ['pin'],
    desc: 'Its arrows smoulder. Keep out of its long sight.' },
  wraith: { name: 'Cinder Wraith', weapon: 'staff', color: '#4a4a72', dark: '#2c2c4a', trim: '#9ad1ff',
    hp: 20, mp: 12, atk: 10, def: 2, spd: 10, move: 5, range: [1, 2], abilities: ['drain'],
    desc: 'Fast and hungry. It heals by hurting you.' },
  hollow: { name: 'Hollow Knight', weapon: 'sword', color: '#3d4450', dark: '#232830', trim: '#b8c4d4',
    hp: 33, mp: 8, atk: 11, def: 7, spd: 5, move: 4, range: [1, 1], abilities: ['shieldwall'],
    desc: 'Empty armour that remembers its drills. Very hard to shift.' },
  warlord: { name: 'Ashen Warlord', weapon: 'greatsword', color: '#2e2a33', dark: '#17141c', trim: '#ff5c33',
    hp: 64, mp: 20, atk: 13, def: 7, spd: 8, move: 4, range: [1, 1], abilities: ['ashnova', 'summon'],
    desc: 'The thing that burned the vale. It calls the dead and bursts the ground.' },
};

const HEROES = [
  { name: 'Ser Aldric', cls: 'knight' },
  { name: 'Wren', cls: 'archer' },
  { name: 'Isolde', cls: 'pyromancer' },
  { name: 'Mira', cls: 'cleric' },
  { name: 'Fen', cls: 'rogue' },
];

const MAPS = [
  {
    name: 'I · Emberfall Hamlet', short: 'Emberfall Hamlet',
    objective: 'Defeat every ash-wraith in the hamlet',
    brief: 'Ash fell on Emberfall at dusk and the dead got up wearing it. ' +
      'The Thornbanner company of five holds the shrine green. ' +
      'Use the thornwood and the old ruins for cover — the thralls hit hard in the open.',
    grid: [
      '..F....F....',
      '.F..RR...F..',
      '....R...H...',
      '..F.....F.A.',
      '.S...FF...A.',
      '....H....AA.',
      '..F....R....',
      '.F...RR...F.',
      '....F....F..',
    ],
    heroes: [[1, 4], [1, 2], [0, 5], [0, 3], [2, 6]],
    enemies: [
      ['thrall', 8, 3], ['thrall', 9, 5], ['thrall', 7, 6],
      ['cinder', 10, 2], ['wraith', 9, 7], ['thrall', 10, 6],
    ],
  },
  {
    name: 'II · The Siltwater Crossing', short: 'Siltwater Crossing',
    objective: 'Cross the bridge and rout the ash host',
    brief: 'The Siltwater runs black with ash. One stone bridge crosses it, ' +
      'and a Hollow Knight is standing on the far end. Take the hills for your ' +
      'archer, hold the bridge mouth with Aldric, and do not bunch up — ' +
      'cinder arrows punish a crowd.',
    grid: [
      '..F..~..H.F.',
      '.H...~.F....',
      '....F~...R..',
      '..F..~..F...',
      '.S...====.A.',
      '....F~..H.A.',
      '..H..~.F....',
      '.F...~...R..',
      '...F.~..F...',
    ],
    heroes: [[2, 4], [1, 2], [0, 5], [1, 6], [2, 7]],
    enemies: [
      ['hollow', 8, 4], ['thrall', 9, 3], ['thrall', 9, 5],
      ['cinder', 10, 1], ['cinder', 10, 7], ['wraith', 8, 6], ['thrall', 10, 4],
    ],
  },
  {
    name: 'III · Keep of the Ashen Warlord', short: 'Ashen Keep',
    objective: 'Slay the Ashen Warlord and break the ash host',
    brief: 'The Warlord waits in the ruined keep where the vale-banner once flew. ' +
      'It bursts the ground with ash-fire and calls fresh thralls from the ' +
      'scorched earth. Spread out, burn its summons down, and when it rages ' +
      'below half health, finish it fast.',
    grid: [
      '.RR..AA..RR.',
      '.R...AA...R.',
      '..F..AA..F..',
      '...RR..RR...',
      '.S...AA...A.',
      '...RR..RR...',
      '..F......F..',
      '.H...FF...H.',
      '....F..F....',
    ],
    heroes: [[2, 6], [1, 7], [0, 5], [1, 4], [3, 7]],
    enemies: [
      ['warlord', 9, 4], ['hollow', 8, 3], ['hollow', 8, 5],
      ['cinder', 10, 1], ['cinder', 10, 7], ['wraith', 7, 2],
      ['thrall', 7, 6], ['thrall', 10, 4],
    ],
  },
];
