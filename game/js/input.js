// Thornbanner — input (mouse + keyboard), the frame loop, and deterministic
// screenshot states (?shot=cover|battle|ability|victory&seed=1).
'use strict';

function fitCanvas() {
  const scale = Math.min(window.innerWidth / TB.W, window.innerHeight / TB.H) * 0.995;
  cv.style.width = Math.floor(TB.W * scale) + 'px';
  cv.style.height = Math.floor(TB.H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
function mousePos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * TB.W / r.width, y: (e.clientY - r.top) * TB.H / r.height };
}
function boardTileAt(mx, my) {
  const x = Math.floor((mx - TB.BOARD_X) / TB.TILE);
  const y = Math.floor((my - TB.BOARD_Y) / TB.TILE);
  return inBoard(x, y) ? { x, y } : null;
}
cv.addEventListener('mousemove', e => {
  TB.mouse = mousePos(e);
  const t = boardTileAt(TB.mouse.x, TB.mouse.y);
  TB.hover = t || { x: -1, y: -1 };
  if (t) {
    TB.cursor = { x: t.x, y: t.y };
    const u = unitAt(t.x, t.y);
    if (u && TB.screen === 'battle') TB.inspectId = u.id;
    const act = activeUnit();
    if (act && act.side === 'hero' && !act.moved && TB.reachable.has(key(t.x, t.y))) {
      TB.pathPreview = TB.reachable.get(key(t.x, t.y)).path;
    } else TB.pathPreview = [];
  } else TB.pathPreview = [];
});
cv.addEventListener('click', e => {
  sndInit();
  TB.mouse = mousePos(e);
  for (let i = TB.buttons.length - 1; i >= 0; i--) {
    const b = TB.buttons[i];
    if (TB.mouse.x >= b.x && TB.mouse.x <= b.x + b.w && TB.mouse.y >= b.y && TB.mouse.y <= b.y + b.h) {
      if (!b.disabled) { b.action(); }
      else sfx.error();
      return;
    }
  }
  const t = boardTileAt(TB.mouse.x, TB.mouse.y);
  if (t) boardClick(t.x, t.y);
});

function setMode(mode) {
  const u = activeUnit();
  if (!u || u.side !== 'hero' || u.acted || TB.busy) return;
  TB.mode = mode; TB.abilityId = null; TB.forecast = null;
  sfx.select();
}
function useAbilityButton(abilityId) {
  const u = activeUnit();
  if (!u || u.side !== 'hero' || TB.busy || abilityReady(u, abilityId)) return;
  const ab = ABILITIES[abilityId];
  sndInit(); sfx.select();
  if (ab.target === 'self') { heroAbility(u, abilityId, u.x, u.y); return; }
  TB.mode = 'ability'; TB.abilityId = abilityId; TB.forecast = null;
  const targets = abilityTargets(u, abilityId);
  if (targets.length) TB.hover = { x: targets[0].x, y: targets[0].y };
}
function openForecast(attacker, defender, abilityId) {
  const f = forecast(attacker, defender, abilityId);
  f.ability = !!abilityId;
  if (abilityId) {
    f.abilityDesc = ABILITIES[abilityId].aoe
      ? '✦ Every enemy in the orange cross takes this hit and burns.'
      : '✦ ' + ABILITIES[abilityId].desc;
  }
  TB.forecast = f;
  sfx.select();
}
function confirmForecast() {
  const f = TB.forecast;
  if (!f) return;
  const a = byId(f.attackerId), d = byId(f.defenderId);
  TB.forecast = null;
  if (!a || !d || TB.busy) return;
  if (f.abilityId) heroAbility(a, f.abilityId, d.x, d.y);
  else heroAttack(a, d);
}
function boardClick(x, y) {
  if (TB.screen !== 'battle' || TB.busy || TB.paused || TB.help) return;
  const u = activeUnit();
  if (!u || u.side !== 'hero') {
    const t = unitAt(x, y);
    if (t) TB.inspectId = t.id;
    return;
  }
  TB.cursor = { x, y };
  const target = unitAt(x, y);
  if (TB.forecast) {
    const d = byId(TB.forecast.defenderId);
    if (d && d.x === x && d.y === y) confirmForecast();
    else { TB.forecast = null; sfx.select(); }
    return;
  }
  if (TB.mode === 'attack') {
    if (target && attackTargets(u).includes(target)) openForecast(u, target, null);
    else { TB.mode = 'idle'; sfx.select(); }
    return;
  }
  if (TB.mode === 'ability') {
    const ab = ABILITIES[TB.abilityId];
    const valid = abilityTargets(u, TB.abilityId).some(t => t.x === x && t.y === y);
    if (!valid) { TB.mode = 'idle'; TB.abilityId = null; sfx.error(); return; }
    if (ab.target === 'enemy' && target) openForecast(u, target, TB.abilityId);
    else heroAbility(u, TB.abilityId, x, y);
    return;
  }
  // idle: strike an enemy in reach, move onto a blue tile, or inspect
  if (target && target.side === 'enemy' && !u.acted && attackTargets(u).includes(target)) {
    TB.mode = 'attack';
    openForecast(u, target, null);
    return;
  }
  if (!u.moved && TB.reachable.has(key(x, y)) && !(x === u.x && y === u.y)) {
    heroMove(u, x, y);
    return;
  }
  if (target) { TB.inspectId = target.id; sfx.select(); }
}
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  sndInit();
  if (k === 'h' || k === '?') { TB.help = !TB.help; return; }
  if (k === 'm') { sndToggleMute(); return; }
  if (TB.help) { if (k === 'escape') TB.help = false; return; }
  if (k === 'p') { if (TB.screen === 'battle') TB.paused = !TB.paused; return; }
  if (TB.screen === 'cover' && (k === 'enter' || k === ' ')) { startCampaign(); return; }
  if (TB.screen === 'intro' && k === 'enter') { deploy(); return; }
  if (TB.screen !== 'battle' || TB.paused) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    TB.cursor.x = clamp(TB.cursor.x + moves[k][0], 0, TB.COLS - 1);
    TB.cursor.y = clamp(TB.cursor.y + moves[k][1], 0, TB.ROWS - 1);
    TB.hover = { x: TB.cursor.x, y: TB.cursor.y };
    const u = unitAt(TB.cursor.x, TB.cursor.y);
    if (u) TB.inspectId = u.id;
    const act = activeUnit();
    TB.pathPreview = act && TB.reachable.has(key(TB.cursor.x, TB.cursor.y))
      ? TB.reachable.get(key(TB.cursor.x, TB.cursor.y)).path : [];
    sfx.select();
    return;
  }
  const u = activeUnit();
  if (k === 'escape') {
    if (TB.forecast) TB.forecast = null;
    else { TB.mode = 'idle'; TB.abilityId = null; }
    return;
  }
  if (k === 'enter') {
    if (TB.forecast) confirmForecast();
    else boardClick(TB.cursor.x, TB.cursor.y);
    return;
  }
  if (!u || u.side !== 'hero' || TB.busy) return;
  if (k === '1') setMode('attack');
  else if (k === '2') useAbilityButton(CLASSES[u.cls].abilities[0]);
  else if (k === '3') useAbilityButton(CLASSES[u.cls].abilities[1]);
  else if (k === '4' || k === ' ') { log(u.name + ' waits, banner held high.', 'info'); endActivation(); }
  else if (k === 'tab') {
    const alive = TB.units.filter(v => v.alive);
    const idx = alive.findIndex(v => v.id === TB.inspectId);
    const next = alive[(idx + 1) % alive.length];
    TB.inspectId = next.id; TB.cursor = { x: next.x, y: next.y };
  }
});

// ---------- frame loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (!TB.paused) {
    TB.time += dt;
    if (TB.messageT > 0) TB.messageT -= dt;
    TB.shake *= Math.pow(0.0018, dt);
    if (TB.shake < 0.05) TB.shake = 0;
    for (const u of TB.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3.2);
    // tweens
    for (let i = TB.tweens.length - 1; i >= 0; i--) {
      const tw = TB.tweens[i];
      const t = clamp((TB.time - tw.t0) / tw.dur, 0, 1);
      tw.fn(t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      if (t >= 1) { TB.tweens.splice(i, 1); tw.res(); }
    }
    for (let i = TB.projectiles.length - 1; i >= 0; i--) {
      const p = TB.projectiles[i];
      if (TB.time - p.t0 >= p.dur) { TB.projectiles.splice(i, 1); p.res(); }
    }
    for (const p of TB.particles) {
      const age = TB.time - p.t0;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav || 0) * dt;
      p.vx *= Math.pow(0.4, dt);
      if (age > p.life) p.dead = true;
    }
    TB.particles = TB.particles.filter(p => !p.dead);
    TB.floaters = TB.floaters.filter(f => TB.time - f.t0 < f.dur);
    // ambient ash embers drifting over the vale
    if (tbRand() < 0.35) TB.particles.push({
      x: tbRand() * TB.W, y: TB.H + 6, vx: -14 - tbRand() * 22, vy: -22 - tbRand() * 34,
      life: 5 + tbRand() * 4, t0: TB.time,
      color: tbRand() < 0.6 ? 'rgba(255,150,80,0.8)' : 'rgba(200,200,215,0.55)',
      size: 1.4 + tbRand() * 2.2, grav: -4 });
    if (TB.particles.length > 420) TB.particles.splice(0, TB.particles.length - 420);
  }
  render();
  requestAnimationFrame(frame);
}

// ---------- deterministic screenshot states ----------
function place(u, x, y, hp) {
  u.x = x; u.y = y;
  const p = tilePx(x, y); u.px = p.x; u.py = p.y;
  if (hp !== undefined) u.hp = hp;
}
function shotSetup(kind) {
  TB.shotMode = true;
  TB.stats = freshStats();
  if (kind === 'cover') { TB.screen = 'cover'; return; }
  if (kind === 'battle') {
    buildMap(1); TB.screen = 'battle'; TB.round = 3;
    const [aldric, wren, isolde, mira, fen] = TB.units.filter(u => u.side === 'hero');
    const foes = TB.units.filter(u => u.side === 'enemy');
    place(aldric, 8, 5, 29); place(wren, 2, 6, 26); place(isolde, 4, 5, 19);
    place(mira, 4, 3, 24); place(fen, 7, 4, 21);
    place(foes[0], 8, 4, 27); place(foes[1], 9, 3, 15); place(foes[2], 9, 5, 22);
    place(foes[3], 10, 1, 20); place(foes[4], 10, 7, 14); place(foes[5], 8, 6, 20);
    place(foes[6], 10, 4, 18);
    fen.level = 3; aldric.level = 3; wren.level = 2;
    TB.queue = [fen, foes[0], wren, foes[5], aldric, foes[3], isolde, mira, foes[1], foes[2], foes[4], foes[6]]
      .map(u => u.id);
    TB.qIdx = 0; TB.activeId = fen.id; TB.inspectId = fen.id;
    fen.moved = false; fen.acted = false; fen.mp = 8;
    TB.reachable = computeReachable(fen);
    TB.mode = 'attack'; TB.hover = { x: 8, y: 4 }; TB.cursor = { x: 8, y: 4 };
    openForecast(fen, foes[0], null);
    TB.log = [
      { msg: 'Round 3 — Aldric crossed the bridge and holds the far-bank hill.', kind: 'sys' },
      { msg: 'Wren — Thorn Volley scorches the far bank: two thralls hit for 9 and 7.', kind: 'good' },
      { msg: 'Cinder Archer misses Isolde (41% to hit, thornwood cover).', kind: 'info' },
      { msg: "Fen's activation — flank the Hollow Knight with Aldric for +2 damage.", kind: 'sys' },
    ];
    return;
  }
  if (kind === 'ability') {
    buildMap(2); TB.screen = 'battle'; TB.round = 5;
    const [aldric, wren, isolde, mira, fen] = TB.units.filter(u => u.side === 'hero');
    const foes = TB.units.filter(u => u.side === 'enemy');
    place(aldric, 6, 5, 24); place(wren, 3, 7, 18); place(isolde, 6, 4, 20);
    place(mira, 4, 4, 22); place(fen, 7, 6, 16);
    place(foes[0], 9, 4, 41); foes[0].phase = 2; foes[0].atk += 3;
    place(foes[1], 8, 3, 30); place(foes[2], 8, 5, 26);
    place(foes[3], 10, 1, 12); place(foes[4], 10, 7, 20);
    place(foes[5], 7, 2, 14); place(foes[6], 9, 6, 22); place(foes[7], 10, 4, 18);
    isolde.level = 4; aldric.level = 4; fen.level = 3;
    TB.queue = [isolde, foes[5], fen, foes[0], wren, aldric, foes[1], mira, foes[2], foes[3]]
      .map(u => u.id);
    TB.qIdx = 0; TB.activeId = isolde.id; TB.inspectId = isolde.id;
    isolde.moved = false; isolde.acted = false; isolde.mp = 13;
    TB.reachable = computeReachable(isolde);
    TB.mode = 'ability'; TB.abilityId = 'nova';
    TB.hover = { x: 9, y: 4 }; TB.cursor = { x: 9, y: 4 };
    openForecast(isolde, foes[0], 'nova');
    TB.log = [
      { msg: 'THE WARLORD RAGES — +3 ATK, +2 SPD. It called two thralls from the ash.', kind: 'bad' },
      { msg: 'Mira — Dawn Ward on Aldric: healed 8, +4 DEF.', kind: 'good' },
      { msg: "Isolde's activation — Ember Nova will catch the Warlord and both Hollow Knights.", kind: 'sys' },
    ];
    return;
  }
  if (kind === 'victory') {
    buildMap(0); TB.screen = 'battle'; TB.round = 6;
    const heroes = TB.units.filter(u => u.side === 'hero');
    place(heroes[0], 7, 4, 31); place(heroes[1], 5, 2, 22); place(heroes[2], 6, 6, 17);
    place(heroes[3], 5, 5, 25); place(heroes[4], 8, 5, 20);
    heroes.forEach((u, i) => { u.level = 2 + (i % 2); });
    TB.units.filter(u => u.side === 'enemy').forEach(u => {
      u.alive = false; u.hp = 0; u.deadT = TB.time - 5;
    });
    Object.assign(TB.stats, { dealt: 148, taken: 57, kills: 6, crits: 4, heals: 31, mapsWon: 1,
      perHero: { Isolde: { dealt: 52, kills: 3, heals: 0 }, 'Ser Aldric': { dealt: 38, kills: 1, heals: 0 } } });
    TB.result = { win: true, grade: 'S', mvp: 'Isolde', rounds: 6, heroesUp: 5 };
    TB.campaignDone = false;
    TB.screen = 'victory';
    TB.log = [{ msg: 'Victory on Emberfall Hamlet! The shrine bell rings again.', kind: 'good' }];
  }
}

// ---------- boot ----------
const params = new URLSearchParams(location.search);
tbSeed(parseInt(params.get('seed') || '7', 10));
TB.stats = freshStats();
buildMap(0);
TB.screen = 'cover';
if (params.get('shot')) shotSetup(params.get('shot'));
fitCanvas();
requestAnimationFrame(frame);
