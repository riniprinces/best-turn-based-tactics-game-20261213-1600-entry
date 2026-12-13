// Thornbanner — battle engine: initiative turns, pathfinding, combat maths,
// abilities, enemy AI, campaign progression and win/lose checks.
'use strict';

let nextUnitId = 1;
const tilePx = (x, y) => ({ x: TB.BOARD_X + x * TB.TILE + TB.TILE / 2, y: TB.BOARD_Y + y * TB.TILE + TB.TILE / 2 });
const inBoard = (x, y) => x >= 0 && y >= 0 && x < TB.COLS && y < TB.ROWS;
const terrainAt = (x, y) => TERRAIN[MAPS[TB.mapIdx].grid[y][x]];
const terrainChar = (x, y) => MAPS[TB.mapIdx].grid[y][x];
const unitAt = (x, y) => TB.units.find(u => u.alive && u.x === x && u.y === y) || null;
const byId = id => TB.units.find(u => u.id === id) || null;
const activeUnit = () => byId(TB.activeId);
const heroesAlive = () => TB.units.filter(u => u.alive && u.side === 'hero');
const enemiesAlive = () => TB.units.filter(u => u.alive && u.side === 'enemy');

function makeUnit(name, cls, side, x, y) {
  const c = CLASSES[cls], p = tilePx(x, y);
  return {
    id: nextUnitId++, name, cls, side, x, y, px: p.x, py: p.y,
    hp: c.hp, maxHp: c.hp, mp: c.mp, maxMp: c.mp, level: 1, xp: 0,
    atk: c.atk, def: c.def, spd: c.spd, move: c.move, alive: true,
    moved: false, acted: false, cd: {}, buffs: {}, flash: 0, lunge: 0,
    lungeDx: 0, lungeDy: 0, deadT: 0, phase: 1, summonUsed: 0, bobSeed: tbRand() * 9,
  };
}
function log(msg, kind) {
  TB.log.push({ msg, kind: kind || 'info' });
  if (TB.log.length > 40) TB.log.shift();
}
function banner(msg) { TB.message = msg; TB.messageT = 2.2; }

function startCampaign() {
  TB.carry = null; TB.campaignDone = false;
  TB.stats = freshStats();
  showIntro(0);
}
function freshStats() {
  return { turns: 0, dealt: 0, taken: 0, kills: 0, heals: 0, crits: 0, mapsWon: 0, perHero: {} };
}
function showIntro(idx) {
  TB.mapIdx = idx; TB.screen = 'intro'; TB.help = false; TB.paused = false;
  buildMap(idx); // board renders behind the briefing panel
}
function buildMap(idx) {
  TB.mapIdx = idx;
  const m = MAPS[idx];
  TB.units = []; TB.log = []; TB.round = 1; TB.qIdx = 0; TB.forecast = null;
  TB.mode = 'idle'; TB.abilityId = null; TB.busy = false; TB.result = null;
  TB.particles = []; TB.floaters = []; TB.projectiles = []; TB.tweens = [];
  m.heroes.forEach((pos, i) => {
    const u = makeUnit(HEROES[i].name, HEROES[i].cls, 'hero', pos[0], pos[1]);
    const carry = TB.carry && TB.carry[u.name];
    if (carry) { // party carries levels and wounds between maps, mended halfway
      u.level = carry.level; u.xp = carry.xp;
      u.maxHp += (u.level - 1) * 4; u.atk += u.level - 1; u.def += Math.floor((u.level - 1) / 2);
      u.hp = clamp(Math.round(carry.hp + (u.maxHp - carry.hp) * 0.5), 1, u.maxHp);
      u.mp = u.maxMp;
    }
    TB.units.push(u);
  });
  m.enemies.forEach(e => {
    const u = makeUnit(CLASSES[e[0]].name, e[0], 'enemy', e[1], e[2]);
    if (e[0] === 'warlord') u.level = 5;
    TB.units.push(u);
  });
  rebuildQueue();
  TB.activeId = TB.queue[0];
  log(m.short + ' — ' + m.objective + '.', 'sys');
}
function deploy() {
  TB.screen = 'battle'; TB.startedAt = TB.time;
  if (!TB.stats) TB.stats = freshStats();
  log('Round 1 — initiative decides the order. Fastest first.', 'sys');
  beginActivation();
}
function rebuildQueue() {
  TB.queue = TB.units.filter(u => u.alive)
    .sort((a, b) => (effSpd(b) - effSpd(a)) || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1))
    .map(u => u.id);
  TB.qIdx = 0;
}
function effSpd(u) { return u.spd + (u.buffs.pin ? -3 : 0) + (u.cls === 'warlord' && u.phase === 2 ? 2 : 0); }
function effMove(u) { return Math.max(1, u.move + (u.buffs.pin ? -2 : 0)); }
function effDef(u) { return u.def + (u.buffs.def || 0); }
function effEvade(u) { return terrainAt(u.x, u.y).evade + (u.buffs.smoke ? 30 : 0); }
function rangeOf(u) {
  const r = CLASSES[u.cls].range.slice();
  if (r[1] >= 2 && terrainChar(u.x, u.y) === 'H') r[1] += 1; // hill extends ranged reach
  return r;
}
function isRanged(u) { return CLASSES[u.cls].range[1] >= 2; }

// ---------- pathfinding (Dijkstra over terrain costs) ----------
function computeReachable(u) {
  const dist = new Map(), prev = new Map();
  const start = key(u.x, u.y);
  dist.set(start, 0);
  const frontier = [{ x: u.x, y: u.y, d: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.d - b.d);
    const cur = frontier.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = terrainAt(nx, ny);
      if (t.cost >= 99) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== u.side) continue; // enemies block; allies can be passed
      const nd = cur.d + t.cost;
      if (nd > effMove(u)) continue;
      if (nd < (dist.get(key(nx, ny)) ?? 1e9)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        frontier.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  const out = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(x, y);
    if (occ && occ.id !== u.id) continue; // cannot stop on another unit
    const path = [];
    let ck = k;
    while (ck) { const [px, py] = ck.split(',').map(Number); path.unshift({ x: px, y: py }); ck = prev.get(ck); }
    out.set(k, { x, y, cost: d, path });
  }
  return out;
}
function pathTo(u, x, y) {
  const reach = computeReachable(u);
  const cell = reach.get(key(x, y));
  return cell ? cell.path : null;
}

// ---------- combat maths ----------
function flanked(attacker, defender) {
  return TB.units.some(u => u.alive && u.side === attacker.side && u.id !== attacker.id &&
    manhattan(u, defender) === 1);
}
function forecast(attacker, defender, abilityId) {
  const ab = abilityId ? ABILITIES[abilityId] : null;
  const power = ab ? (ab.power || 0) : 0;
  const ignoreTerrain = abilityId === 'lance';
  const terrDef = ignoreTerrain ? 0 : terrainAt(defender.x, defender.y).def;
  const flank = flanked(attacker, defender);
  const height = isRanged(attacker) && terrainChar(attacker.x, attacker.y) === 'H';
  const dmg = Math.max(1, attacker.atk + power - effDef(defender) - terrDef + (flank ? 2 : 0));
  let hit = 88 + (attacker.spd - defender.spd) * 2 - effEvade(defender) + (flank ? 10 : 0) + (height ? 15 : 0);
  hit = clamp(hit, 30, 98);
  let crit = 6 + Math.max(0, attacker.spd - defender.spd) + (attacker.cls === 'rogue' ? 8 : 0);
  if (abilityId === 'backstab' && flank) crit = 100;
  crit = clamp(crit, 0, 100);
  const dRange = rangeOf(defender);
  const dist = manhattan(attacker, defender);
  const canCounter = defender.alive && dist >= dRange[0] && dist <= dRange[1] && !ab;
  let counter = null;
  if (canCounter) {
    const cd = Math.max(1, Math.round((defender.atk - effDef(attacker) - terrainAt(attacker.x, attacker.y).def) * 0.7));
    counter = { dmg: cd, hit: clamp(82 + (defender.spd - attacker.spd) * 2 - effEvade(attacker), 25, 95) };
  }
  return { attackerId: attacker.id, defenderId: defender.id, abilityId: abilityId || null,
    dmg, hit, crit, flank, height, terrDef, counter, kill: dmg >= defender.hp };
}
function rollHit(f) { return tbRand() * 100 < f.hit; }
function rollCrit(f) { return tbRand() * 100 < f.crit; }

// ---------- animation helpers ----------
function tween(dur, fn) {
  return new Promise(res => TB.tweens.push({ t0: TB.time, dur, fn, res }));
}
const sleep = s => tween(s, () => {});
async function animateMove(u, path) {
  if (!path || path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = { x: u.px, y: u.py }, to = tilePx(path[i].x, path[i].y);
    u.x = path[i].x; u.y = path[i].y;
    await tween(0.16, t => { u.px = from.x + (to.x - from.x) * t; u.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 5; });
  }
  const p = tilePx(u.x, u.y); u.px = p.x; u.py = p.y;
  spawnDust(u.px, u.py + 22, 6, '#cbb98a');
}
async function animateAttack(u, target, kind) {
  const dx = Math.sign(target.px - u.px), dy = Math.sign(target.py - u.py);
  if (kind === 'melee') {
    sfx.swing();
    await tween(0.14, t => { u.lunge = Math.sin(t * Math.PI); u.lungeDx = dx * 16; u.lungeDy = dy * 10; });
    u.lunge = 0;
  } else if (kind === 'bow') {
    sfx.bow();
    await fireProjectile(u, target, '#ffe9a8', 0.3, true);
  } else {
    sfx.fire();
    await fireProjectile(u, target, '#ff9a3c', 0.36, false);
  }
}
function fireProjectile(u, target, color, dur, arc) {
  return new Promise(res => {
    TB.projectiles.push({ x0: u.px, y0: u.py - 26, x1: target.px, y1: target.py - 20,
      t0: TB.time, dur, color, arc, res });
  });
}
function floater(x, y, text, color, big) {
  TB.floaters.push({ x, y, text, color, big: !!big, t0: TB.time, dur: 1.25 });
}
function spawnDust(x, y, n, color) {
  for (let i = 0; i < n; i++) TB.particles.push({
    x, y, vx: (tbRand() - 0.5) * 60, vy: -tbRand() * 40 - 8,
    life: 0.5 + tbRand() * 0.5, t0: TB.time, color, size: 2 + tbRand() * 3, grav: 30 });
}
function spawnBurst(x, y, n, colors, speed) {
  for (let i = 0; i < n; i++) {
    const a = tbRand() * Math.PI * 2, v = (speed || 130) * (0.3 + tbRand() * 0.9);
    TB.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.45 + tbRand() * 0.6, t0: TB.time,
      color: colors[Math.floor(tbRand() * colors.length)], size: 2 + tbRand() * 4, grav: 190 });
  }
}
function spawnHeal(x, y) {
  for (let i = 0; i < 16; i++) TB.particles.push({
    x: x + (tbRand() - 0.5) * 44, y: y + 14, vx: (tbRand() - 0.5) * 16, vy: -46 - tbRand() * 40,
    life: 0.9, t0: TB.time, color: i % 3 ? '#a8f0b0' : '#fff3c4', size: 2.5 + tbRand() * 2.5, grav: -30 });
}

// ---------- dealing damage / healing / death ----------
function dealDamage(source, target, amount, opts) {
  opts = opts || {};
  target.hp -= amount; target.flash = 1;
  if (source && source.side === 'hero') {
    TB.stats.dealt += amount;
    const rec = TB.stats.perHero[source.name] || (TB.stats.perHero[source.name] = { dealt: 0, kills: 0, heals: 0 });
    rec.dealt += amount;
  }
  if (target.side === 'hero') TB.stats.taken += amount;
  floater(target.px, target.py - 52, String(amount), opts.crit ? '#ffd23c' : target.side === 'hero' ? '#ff8a7a' : '#ffffff', opts.crit);
  spawnBurst(target.px, target.py - 22, opts.crit ? 22 : 12,
    target.side === 'hero' ? ['#ff8a7a', '#e8c574'] : ['#ffb35c', '#8a8a96', '#ff5c33'], opts.crit ? 190 : 130);
  if (target.hp <= 0 && target.alive) killUnit(source, target);
  checkBossPhase(target);
}
function healUnit(source, target, amount) {
  const real = Math.min(amount, target.maxHp - target.hp);
  target.hp += real;
  floater(target.px, target.py - 52, '+' + real, '#a8f0b0');
  spawnHeal(target.px, target.py);
  if (source && source.side === 'hero') {
    TB.stats.heals += real;
    const rec = TB.stats.perHero[source.name] || (TB.stats.perHero[source.name] = { dealt: 0, kills: 0, heals: 0 });
    rec.heals += real;
  }
  return real;
}
function killUnit(source, target) {
  target.alive = false; target.hp = 0; target.deadT = TB.time;
  sfx.death();
  spawnBurst(target.px, target.py - 20, 30, ['#5a5a66', '#ff7a4d', '#e8c574'], 170);
  log(target.name + ' falls' + (source ? ' to ' + source.name : '') + '.', target.side === 'hero' ? 'bad' : 'good');
  if (source && source.side === 'hero' && target.side === 'enemy') {
    TB.stats.kills++;
    const rec = TB.stats.perHero[source.name] || (TB.stats.perHero[source.name] = { dealt: 0, kills: 0, heals: 0 });
    rec.kills++;
    gainXp(source, target.cls === 'warlord' ? 90 : 34);
  }
}
function gainXp(u, xp) {
  u.xp += xp;
  while (u.xp >= 100) {
    u.xp -= 100; u.level++;
    u.maxHp += 4; u.atk += 1; if (u.level % 2 === 0) u.def += 1;
    u.hp = Math.min(u.maxHp, u.hp + 10); u.mp = u.maxMp;
    floater(u.px, u.py - 74, 'LEVEL ' + u.level + '!', '#ffd23c', true);
    spawnHeal(u.px, u.py); sfx.level();
    log(u.name + ' reaches level ' + u.level + '!', 'good');
  }
}
function checkBossPhase(u) {
  if (u.cls === 'warlord' && u.alive && u.phase === 1 && u.hp <= u.maxHp / 2) {
    u.phase = 2; u.atk += 3;
    banner('THE WARLORD RAGES — +3 ATK, +2 SPD');
    log('The Ashen Warlord cracks open with fire: +3 ATK, +2 SPD!', 'bad');
    TB.shake = 9; sfx.fire();
    spawnBurst(u.px, u.py - 24, 42, ['#ff5c33', '#ffb35c', '#2e2a33'], 220);
  }
}

// ---------- resolving attacks and abilities ----------
async function resolveAttack(attacker, defender, abilityId) {
  const ab = abilityId ? ABILITIES[abilityId] : null;
  const f = forecast(attacker, defender, abilityId);
  const kind = manhattan(attacker, defender) <= 1 ? 'melee'
    : CLASSES[attacker.cls].weapon === 'bow' ? 'bow' : 'magic';
  await animateAttack(attacker, defender, kind);
  if (!rollHit(f)) {
    floater(defender.px, defender.py - 56, 'MISS', '#b8c4d4', true);
    log(attacker.name + ' misses ' + defender.name + ' (' + f.hit + '% to hit' +
      (terrainAt(defender.x, defender.y).evade ? ', ' + terrainAt(defender.x, defender.y).name + ' cover' : '') + ').', 'info');
    sfx.miss();
  } else {
    const crit = rollCrit(f);
    const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
    if (crit) { TB.shake = Math.max(TB.shake, 6); sfx.crit(); if (attacker.side === 'hero') TB.stats.crits++; }
    else sfx.hit();
    dealDamage(attacker, defender, dmg, { crit });
    log(attacker.name + (ab ? ' — ' + ab.name + ' — ' : ' hits ') + defender.name + ' for ' + dmg +
      (crit ? ' CRITICAL' : '') + (f.flank ? ' (flanked +2)' : '') + '.', attacker.side === 'hero' ? 'good' : 'bad');
    applyAbilityHitEffects(attacker, defender, abilityId, dmg);
  }
  // counterattack only against plain attacks, if defender survives and can reach
  if (!abilityId && defender.alive && f.counter) {
    await sleep(0.28);
    await animateAttack(defender, attacker, manhattan(attacker, defender) <= 1 ? 'melee' : 'bow');
    if (tbRand() * 100 < f.counter.hit) {
      sfx.hit();
      dealDamage(defender, attacker, f.counter.dmg, {});
      log(defender.name + ' counters ' + attacker.name + ' for ' + f.counter.dmg + '.', 'info');
    } else {
      floater(attacker.px, attacker.py - 56, 'MISS', '#b8c4d4');
      log(defender.name + "'s counter misses.", 'info'); sfx.miss();
    }
  }
  await sleep(0.22);
}
function applyAbilityHitEffects(attacker, defender, abilityId, dmg) {
  if (!defender.alive) return;
  if (abilityId === 'charge') { defender.buffs.stun = 1; floater(defender.px, defender.py - 74, 'STUNNED', '#ffd23c', true); }
  if (abilityId === 'pin') { defender.buffs.pin = 2; floater(defender.px, defender.py - 74, 'PINNED', '#ffd23c'); }
  if (abilityId === 'nova' || abilityId === 'ashnova') { defender.buffs.burn = 2; floater(defender.px, defender.py - 74, 'BURNING', '#ff9a3c'); }
  if (abilityId === 'drain' && attacker.alive) healUnit(null, attacker, Math.ceil(dmg / 2));
}
async function resolveAbility(u, abilityId, tx, ty) {
  const ab = ABILITIES[abilityId];
  u.mp -= ab.mp; u.cd[abilityId] = ab.cd; u.acted = true;
  log(u.name + ' uses ' + ab.name + '.', u.side === 'hero' ? 'good' : 'bad');
  const target = unitAt(tx, ty);
  if (abilityId === 'shieldwall') {
    sfx.buff();
    TB.units.filter(a => a.alive && a.side === u.side && manhattan(a, u) <= 1).forEach(a => {
      a.buffs.def = 4; a.buffs.defT = 2;
      floater(a.px, a.py - 70, '+4 DEF', '#9ad1ff'); spawnHeal(a.px, a.py);
    });
    await sleep(0.45);
  } else if (abilityId === 'smoke') {
    sfx.buff(); u.buffs.smoke = 2; u.buffs.def = 2; u.buffs.defT = 2; u.moved = false;
    spawnBurst(u.px, u.py - 16, 26, ['#8a8a96', '#c9a7eb', '#46315e'], 90);
    floater(u.px, u.py - 70, 'VEILED — move again', '#c9a7eb');
    await sleep(0.45);
  } else if (abilityId === 'mend' || abilityId === 'ward') {
    sfx.heal();
    if (target) {
      healUnit(u, target, ab.heal);
      if (abilityId === 'ward') { target.buffs.def = 4; target.buffs.defT = 2; floater(target.px, target.py - 74, '+4 DEF', '#9ad1ff'); }
    }
    await sleep(0.5);
  } else if (abilityId === 'summon') {
    sfx.fire(); TB.shake = Math.max(TB.shake, 5);
    let raised = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      if (raised >= 2) break;
      const nx = u.x + dx, ny = u.y + dy;
      if (!inBoard(nx, ny) || unitAt(nx, ny) || terrainAt(nx, ny).cost >= 99) continue;
      const t = makeUnit('Ash Thrall', 'thrall', 'enemy', nx, ny);
      TB.units.push(t); TB.queue.push(t.id); raised++;
      spawnBurst(t.px, t.py - 18, 24, ['#ff5c33', '#5a5a66', '#ffb35c'], 150);
      floater(t.px, t.py - 64, 'RISES', '#ff7a4d', true);
    }
    banner('THE WARLORD CALLS THE ASHEN');
    await sleep(0.6);
  } else if (ab.target === 'tile') { // area blast on a cross
    sfx.fire(); TB.shake = Math.max(TB.shake, 6);
    const c = tilePx(tx, ty);
    await fireProjectile(u, { px: c.x, py: c.y }, '#ff9a3c', 0.34, true);
    spawnBurst(c.x, c.y - 14, 44, ['#ff5c33', '#ffb35c', '#ffd23c'], 240);
    const victims = TB.units.filter(v => v.alive && v.side !== u.side && manhattan(v, { x: tx, y: ty }) <= (ab.aoe || 0));
    for (const v of victims) {
      const f = forecast(u, v, abilityId);
      if (rollHit(f)) {
        const crit = rollCrit(f);
        dealDamage(u, v, crit ? Math.round(f.dmg * 1.6) : f.dmg, { crit });
        applyAbilityHitEffects(u, v, abilityId, f.dmg);
      } else floater(v.px, v.py - 56, 'MISS', '#b8c4d4');
    }
    if (!victims.length) log(ab.name + ' scorches empty ground.', 'info');
    await sleep(0.4);
  } else if (target) {
    await resolveAttack(u, target, abilityId);
  }
}

// ---------- turn flow ----------
function beginActivation() {
  if (checkEnd()) return;
  while (TB.qIdx < TB.queue.length) {
    const u = byId(TB.queue[TB.qIdx]);
    if (u && u.alive) break;
    TB.qIdx++;
  }
  if (TB.qIdx >= TB.queue.length) { newRound(); return; }
  const u = byId(TB.queue[TB.qIdx]);
  TB.activeId = u.id; TB.inspectId = u.id;
  u.moved = false; u.acted = false;
  TB.mode = 'idle'; TB.abilityId = null; TB.forecast = null;
  TB.cursor = { x: u.x, y: u.y };
  TB.reachable = computeReachable(u);
  if (u.buffs.stun) {
    u.buffs.stun = 0;
    log(u.name + ' is stunned and loses the activation.', 'info');
    floater(u.px, u.py - 70, 'STUNNED', '#ffd23c', true);
    TB.busy = true;
    sleep(0.7).then(() => { TB.busy = false; endActivation(); });
    return;
  }
  if (u.side === 'hero') {
    sfx.turn();
    log(u.name + "'s activation — move " + effMove(u) + ', then strike, or strike then move.', 'sys');
  } else {
    TB.busy = true;
    sleep(0.55).then(() => aiActivate(u));
  }
}
function newRound() {
  TB.round++; TB.stats.turns = Math.max(TB.stats.turns, TB.round);
  for (const u of TB.units) {
    if (!u.alive) continue;
    u.mp = Math.min(u.maxMp, u.mp + 2);
    for (const k in u.cd) if (u.cd[k] > 0) u.cd[k]--;
    if (u.buffs.defT) { u.buffs.defT--; if (!u.buffs.defT) u.buffs.def = 0; }
    if (u.buffs.pin) u.buffs.pin--;
    if (u.buffs.smoke) u.buffs.smoke--;
    if (terrainChar(u.x, u.y) === 'S' && u.hp < u.maxHp) {
      healUnit(null, u, 6);
      log(u.name + ' rests at the Dawn Shrine (+6 HP).', 'info');
    }
    if (u.buffs.burn) {
      u.buffs.burn--;
      log(u.name + ' burns for 4.', 'info');
      dealDamage(null, u, 4, {});
    }
  }
  banner('ROUND ' + TB.round);
  log('— Round ' + TB.round + ' — MP restored, cooldowns tick down.', 'sys');
  if (checkEnd()) return;
  rebuildQueue();
  beginActivation();
}
function endActivation() {
  TB.forecast = null; TB.mode = 'idle'; TB.abilityId = null;
  if (checkEnd()) return;
  TB.qIdx++;
  beginActivation();
}
function afterHeroAction(u) {
  TB.reachable = u.moved ? new Map() : computeReachable(u);
  if (checkEnd()) return;
  if (u.moved && u.acted) {
    TB.busy = true;
    sleep(0.35).then(() => { TB.busy = false; endActivation(); });
  }
}
function checkEnd() {
  if (TB.screen !== 'battle') return false;
  if (!enemiesAlive().length) { winMap(); return true; }
  if (!heroesAlive().length) { loseMap(); return true; }
  return false;
}
function mapGrade() {
  const alive = heroesAlive().length, rounds = TB.round;
  let score = alive * 22 - rounds * 3 + Math.min(20, TB.stats.crits * 4);
  if (score >= 95) return 'S';
  if (score >= 75) return 'A';
  if (score >= 55) return 'B';
  return 'C';
}
function winMap() {
  TB.stats.mapsWon++;
  TB.stats.turns = Math.max(TB.stats.turns, TB.round);
  const mvp = Object.entries(TB.stats.perHero)
    .sort((a, b) => (b[1].dealt + b[1].heals) - (a[1].dealt + a[1].heals))[0];
  TB.result = { win: true, grade: mapGrade(), mvp: mvp ? mvp[0] : '—',
    rounds: TB.round, heroesUp: heroesAlive().length };
  TB.carry = {};
  TB.units.filter(u => u.side === 'hero').forEach(u => {
    TB.carry[u.name] = { hp: Math.max(1, u.hp), level: u.level, xp: u.xp };
  });
  if (TB.mapIdx === MAPS.length - 1) TB.campaignDone = true;
  TB.screen = 'victory'; TB.busy = false;
  sfx.victory();
  log('Victory on ' + MAPS[TB.mapIdx].short + '!', 'good');
}
function loseMap() {
  TB.result = { win: false, grade: '—', rounds: TB.round, heroesUp: 0, mvp: '—' };
  TB.screen = 'defeat'; TB.busy = false;
  sfx.defeat();
}

// ---------- hero orders (called from input) ----------
async function heroMove(u, x, y) {
  const cell = TB.reachable.get(key(x, y));
  if (!cell || u.moved || TB.busy) return;
  TB.busy = true; TB.forecast = null; TB.mode = 'idle';
  await animateMove(u, cell.path);
  u.moved = true; TB.busy = false;
  log(u.name + ' moves to ' + terrainAt(x, y).name + '.', 'info');
  afterHeroAction(u);
}
async function heroAttack(u, target) {
  if (u.acted || TB.busy) return;
  TB.busy = true; TB.forecast = null; TB.mode = 'idle';
  u.acted = true;
  await resolveAttack(u, target, null);
  TB.busy = false;
  afterHeroAction(u);
}
async function heroAbility(u, abilityId, tx, ty) {
  if (u.acted || TB.busy) return;
  TB.busy = true; TB.forecast = null; TB.mode = 'idle'; TB.abilityId = null;
  await resolveAbility(u, abilityId, tx, ty);
  TB.busy = false;
  afterHeroAction(u);
}
function abilityReady(u, abilityId) {
  const ab = ABILITIES[abilityId];
  if (u.acted) return 'already acted';
  if ((u.cd[abilityId] || 0) > 0) return 'cooldown ' + u.cd[abilityId];
  if (u.mp < ab.mp) return 'needs ' + ab.mp + ' MP';
  return null;
}
function abilityTargets(u, abilityId) {
  const ab = ABILITIES[abilityId], out = [];
  for (let y = 0; y < TB.ROWS; y++) for (let x = 0; x < TB.COLS; x++) {
    const d = manhattan(u, { x, y });
    if (d < ab.range[0] || d > ab.range[1]) continue;
    const t = unitAt(x, y);
    if (ab.target === 'enemy' && !(t && t.side !== u.side)) continue;
    if (ab.target === 'ally' && !(t && t.side === u.side)) continue;
    if (ab.target === 'tile' && terrainAt(x, y).cost >= 99) continue;
    out.push({ x, y });
  }
  return out;
}
function attackTargets(u) {
  const r = rangeOf(u);
  return enemiesAlive().filter(e => u.side === 'hero' || true)
    .filter(e => e.side !== u.side && manhattan(u, e) >= r[0] && manhattan(u, e) <= r[1]);
}

// ---------- enemy AI: score every reachable firing position ----------
function aiPlan(u) {
  const foes = TB.units.filter(v => v.alive && v.side !== u.side);
  const reach = computeReachable(u);
  let best = null;
  const consider = (score, plan) => { if (!best || score > best.score) best = { score, plan }; };
  for (const cell of reach.values()) {
    const ghost = Object.assign({}, u, { x: cell.x, y: cell.y });
    const terrBonus = terrainAt(cell.x, cell.y).def * 3 + terrainAt(cell.x, cell.y).evade * 0.12;
    // healing: mend/ward the most wounded ally in reach
    for (const abId of CLASSES[u.cls].abilities) {
      const ab = ABILITIES[abId];
      if (ab.target !== 'ally' || u.mp < ab.mp || (u.cd[abId] || 0) > 0) continue;
      for (const ally of TB.units) {
        if (!ally.alive || ally.side !== u.side) continue;
        const missing = ally.maxHp - ally.hp;
        if (missing < 6) continue;
        const d = manhattan(ghost, ally);
        if (d >= ab.range[0] && d <= ab.range[1])
          consider(18 + Math.min(missing, ab.heal) * 2.4 + terrBonus,
            { moveTo: cell, target: ally, abilityId: abId });
      }
    }
    for (const foe of foes) {
      const d = manhattan(ghost, foe), r = rangeOf(ghost);
      if (d >= r[0] && d <= r[1]) {
        const f = forecast(ghost, foe, null);
        let s = f.dmg * f.hit / 100 * 2 + terrBonus - cell.cost * 0.4;
        if (f.dmg >= foe.hp) s += 60;                    // secure the kill
        s += (1 - foe.hp / foe.maxHp) * 14;               // focus the wounded
        if (foe.cls === 'cleric' || foe.cls === 'pyromancer') s += 7; // hunt the fragile
        if (f.counter) s -= f.counter.dmg * 0.8;
        consider(s, { moveTo: cell, target: foe, abilityId: null });
      }
      for (const abId of CLASSES[u.cls].abilities) {
        const ab = ABILITIES[abId];
        if (u.mp < ab.mp || (u.cd[abId] || 0) > 0) continue;
        if (ab.target === 'enemy' && d >= ab.range[0] && d <= ab.range[1]) {
          const f = forecast(ghost, foe, abId);
          consider(f.dmg * f.hit / 100 * 2.2 + (f.dmg >= foe.hp ? 60 : 0) + terrBonus,
            { moveTo: cell, target: foe, abilityId: abId });
        }
        if (ab.target === 'tile' && d >= ab.range[0] && d <= ab.range[1]) {
          const victims = foes.filter(v => manhattan(v, foe) <= (ab.aoe || 0)).length;
          if (victims >= 2 || u.cls === 'warlord')
            consider(26 + victims * 16 + terrBonus, { moveTo: cell, tx: foe.x, ty: foe.y, abilityId: abId });
        }
      }
    }
    // advance toward the nearest foe when nothing is in reach
    const nearest = Math.min(...foes.map(f => manhattan(ghost, f)));
    consider(-nearest * 2.2 + terrBonus - cell.cost * 0.3, { moveTo: cell, target: null, abilityId: null });
  }
  // boss / support specials
  if (u.cls === 'warlord' && u.mp >= 8 && !(u.cd.summon > 0) && enemiesAlive().length <= 4 && u.summonUsed < 2) {
    consider(70, { moveTo: null, tx: u.x, ty: u.y, abilityId: 'summon' });
  }
  if (CLASSES[u.cls].abilities.includes('shieldwall') && u.mp >= 3 && !(u.cd.shieldwall > 0)) {
    const nearAllies = TB.units.filter(a => a.alive && a.side === u.side && manhattan(a, u) <= 1).length;
    const threatened = foes.some(f => manhattan(f, u) <= 3);
    if (threatened && nearAllies >= 2 && tbRand() < 0.6)
      consider(34, { moveTo: null, tx: u.x, ty: u.y, abilityId: 'shieldwall' });
  }
  return best ? best.plan : { moveTo: null, target: null, abilityId: null };
}
async function aiActivate(u) {
  if (TB.screen !== 'battle' || !u.alive) { TB.busy = false; return; }
  const plan = aiPlan(u);
  if (plan.moveTo && (plan.moveTo.x !== u.x || plan.moveTo.y !== u.y)) {
    await animateMove(u, plan.moveTo.path);
    u.moved = true;
    TB.reachable = new Map();
  }
  if (checkEnd()) { TB.busy = false; return; }
  if (plan.abilityId) {
    const tx = plan.target ? plan.target.x : plan.tx, ty = plan.target ? plan.target.y : plan.ty;
    if (plan.abilityId === 'summon') u.summonUsed++;
    await resolveAbility(u, plan.abilityId, tx, ty);
  } else if (plan.target && plan.target.alive) {
    u.acted = true;
    await resolveAttack(u, plan.target, null);
  } else {
    log(u.name + ' advances through the ash.', 'info');
    await sleep(0.25);
  }
  TB.busy = false;
  if (!checkEnd()) endActivation();
}
