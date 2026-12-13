// Thornbanner — HUD and screens: top banner, unit card with ability buttons,
// initiative rail, battle log, damage forecast, cover / briefing / end screens.
'use strict';

function drawTopBar() {
  panel(12, 10, TB.W - 24, 46);
  txt('⚑ THORNBANNER', 28, 34, 19, GOLD, 'left', 800, 'Georgia, serif');
  txt(MAPS[TB.mapIdx].name, 252, 34, 16.5, PARCH, 'left', 700);
  // round pill
  rr(560, 19, 104, 28, 14); ctx.fillStyle = '#2c3658'; ctx.fill();
  ctx.strokeStyle = PANEL_EDGE; ctx.stroke();
  txt('ROUND ' + TB.round, 612, 34, 14.5, '#ffd23c', 'center', 800);
  txt('Objective: ' + MAPS[TB.mapIdx].objective, 682, 34, 13.5, '#b9c4de', 'left', 600);
  btn(1108, 17, 44, 32, TB.muted ? '🔇' : '🔊', () => { sndInit(); sndToggleMute(); }, { size: 15 });
  btn(1158, 17, 44, 32, '?', () => { TB.help = !TB.help; sfx.select(); }, { size: 17 });
  btn(1208, 17, 44, 32, '❚❚', () => { if (TB.screen === 'battle') TB.paused = !TB.paused; }, { size: 13 });
}
function statChip(x, y, label, value, col) {
  rr(x, y, 66, 34, 8); ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.stroke();
  txt(label, x + 33, y + 10, 9.5, '#8d99b8', 'center', 700);
  txt(String(value), x + 33, y + 24, 15.5, col || PARCH, 'center', 800);
}
function drawLeftPanel() {
  const x = 12, y = 66, w = 238, h = 576;
  panel(x, y, w, h);
  const u = byId(TB.inspectId) || activeUnit();
  const act = activeUnit();
  if (!u) return;
  txt(act && act.side === 'hero' && TB.screen === 'battle' ? 'YOUR ACTIVATION' : 'UNIT', x + 16, y + 22, 11.5, '#8d99b8', 'left', 800);
  drawPortrait(x + 16, y + 36, 78, u);
  txt(u.name, x + 106, y + 52, 19, PARCH, 'left', 800);
  txt(CLASSES[u.cls].name + ' · Lv ' + u.level, x + 106, y + 74, 13, u.side === 'hero' ? '#9ad1ff' : '#ff9a7a', 'left', 700);
  txt(u.side === 'hero' ? 'Thornbanner company' : 'Ash host', x + 106, y + 94, 11.5, '#8d99b8', 'left', 600);
  // HP / MP
  txt('HP', x + 16, y + 132, 12, '#a8f0b0', 'left', 800);
  bar(x + 44, y + 125, 140, 14, u.hp / u.maxHp, u.hp / u.maxHp > 0.3 ? '#6fce62' : '#e85c4a');
  txt(u.hp + '/' + u.maxHp, x + 222, y + 132, 13, PARCH, 'right', 800);
  txt('MP', x + 16, y + 156, 12, '#9ad1ff', 'left', 800);
  bar(x + 44, y + 149, 140, 14, u.mp / u.maxMp, '#5c9ae8');
  txt(u.mp + '/' + u.maxMp, x + 222, y + 156, 13, PARCH, 'right', 800);
  if (u.side === 'hero') {
    txt('XP', x + 16, y + 178, 11, '#ffd23c', 'left', 800);
    bar(x + 44, y + 172, 140, 9, u.xp / 100, '#e8c574');
    txt(u.xp + '/100', x + 222, y + 178, 11.5, '#b9c4de', 'right', 700);
  }
  const r = rangeOf(u);
  statChip(x + 16, y + 192, 'ATK', u.atk, '#ffb35c');
  statChip(x + 88, y + 192, 'DEF', effDef(u) + (terrainAt(u.x, u.y).def ? '+' + terrainAt(u.x, u.y).def : ''), '#9ad1ff');
  statChip(x + 160, y + 192, 'SPD', effSpd(u), '#c9a7eb');
  statChip(x + 16, y + 232, 'MOVE', effMove(u), '#a8f0b0');
  statChip(x + 88, y + 232, 'RANGE', r[0] === r[1] ? r[0] : r[0] + '–' + r[1], '#ffd23c');
  statChip(x + 160, y + 232, 'EVADE', effEvade(u) + '%', '#f2a7c3');
  // terrain under unit / cursor
  const tx = inBoard(TB.hover.x, TB.hover.y) ? TB.hover.x : u.x;
  const ty = inBoard(TB.hover.x, TB.hover.y) ? TB.hover.y : u.y;
  const terr = terrainAt(tx, ty);
  rr(x + 16, y + 274, w - 32, 52, 9); ctx.fillStyle = 'rgba(232,197,116,0.09)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,116,0.3)'; ctx.stroke();
  txt('⌖ ' + terr.name, x + 26, y + 288, 13.5, GOLD, 'left', 800);
  wrapText(terr.desc, x + 26, y + 306, w - 52, 15, 11.5, '#c8d2e8');
  // actions
  const ay = y + 338;
  if (TB.screen === 'battle' && act && act.side === 'hero') {
    const a = act;
    txt(a.name + ' — ' + (a.moved ? 'moved ✓' : 'can move ' + effMove(a)) + ' · ' +
      (a.acted ? 'acted ✓' : 'can act'), x + 16, ay, 12.5, '#ffd23c', 'left', 700);
    const targets = attackTargets(a);
    btn(x + 16, ay + 14, w - 32, 42, '⚔  Attack', () => setMode('attack'),
      { align: 'left', size: 15.5, selected: TB.mode === 'attack',
        disabled: a.acted || TB.busy || !targets.length,
        sub: a.acted ? 'acted' : targets.length ? targets.length + ' in range  [1]' : 'no target  [1]' });
    CLASSES[a.cls].abilities.forEach((abId, i) => {
      const ab = ABILITIES[abId], why = abilityReady(a, abId);
      const byy = ay + 64 + i * 50;
      const hover = btn(x + 16, byy, w - 32, 42, ab.icon + '  ' + ab.name,
        () => useAbilityButton(abId),
        { align: 'left', size: 15.5, selected: TB.mode === 'ability' && TB.abilityId === abId,
          disabled: !!why || TB.busy,
          sub: why || ab.mp + ' MP  [' + (i + 2) + ']' });
      if (hover && !why) TB.hoverAbility = abId;
    });
    btn(x + 16, ay + 164, w - 32, 40, '⚑  Wait / End turn  [Space]', () => {
      if (!TB.busy) { log(a.name + ' waits, banner held high.', 'info'); endActivation(); }
    }, { primary: true, size: 14.5, disabled: TB.busy });
    const hint = TB.mode === 'attack' ? 'Click a red-ringed enemy to preview, click again to strike. Esc cancels.'
      : TB.mode === 'ability' ? 'Choose a highlighted target for ' + ABILITIES[TB.abilityId].name + '. Esc cancels.'
      : a.moved && !a.acted ? 'Now strike: Attack [1] or an ability [2/3].'
      : !a.moved && a.acted ? 'You may still move — blue tiles are in reach.'
      : 'Blue tiles: move range. Click one, or strike first, then move.';
    wrapText(TB.hoverAbility ? ABILITIES[TB.hoverAbility].desc : hint,
      x + 16, ay + 216, w - 32, 15, 11.5, TB.hoverAbility ? '#ffe9a8' : '#93a2c2');
    TB.hoverAbility = null;
  } else if (TB.screen === 'battle' && act) {
    txt('ENEMY ACTIVATION', x + 16, ay, 12.5, '#ff9a7a', 'left', 800);
    wrapText(act.name + ' is moving… Watch its range: ' + CLASSES[act.cls].desc,
      x + 16, ay + 24, w - 32, 17, 12.5, '#c8d2e8');
    const abNames = CLASSES[act.cls].abilities.map(id => ABILITIES[id].icon + ' ' + ABILITIES[id].name).join('   ');
    if (abNames) txt(abNames, x + 16, ay + 86, 12.5, '#ffb35c', 'left', 700);
  } else {
    wrapText(CLASSES[u.cls].desc, x + 16, ay + 6, w - 32, 17, 12.5, '#c8d2e8');
  }
}
function drawRightRail() {
  const x = 1042, y = 66, w = 226, h = 576;
  panel(x, y, w, h);
  txt('⏳ TURN ORDER', x + 16, y + 24, 13.5, GOLD, 'left', 800);
  txt('by speed', x + w - 16, y + 24, 11, '#8d99b8', 'right', 600);
  const order = [];
  for (let i = 0; i < TB.queue.length && order.length < 11; i++) {
    const u = byId(TB.queue[(TB.qIdx + i) % TB.queue.length]);
    if (u && u.alive && !order.includes(u)) order.push(u);
  }
  order.forEach((u, i) => {
    const ry = y + 42 + i * 40;
    const isActive = i === 0 && TB.screen === 'battle';
    rr(x + 10, ry, w - 20, 35, 8);
    ctx.fillStyle = isActive ? 'rgba(232,197,116,0.22)' : 'rgba(255,255,255,0.045)'; ctx.fill();
    if (isActive) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 1.8; ctx.stroke(); }
    ctx.fillStyle = u.side === 'hero' ? '#5c9ae8' : '#e85c4a';
    ctx.fillRect(x + 10, ry + 5, 4, 25);
    drawPortrait(x + 19, ry + 3, 29, u);
    txt(u.name, x + 56, ry + 12, 13, isActive ? '#ffe9a8' : PARCH, 'left', 700);
    txt(CLASSES[u.cls].name + ' · SPD ' + effSpd(u), x + 56, ry + 26, 10.5, '#8d99b8', 'left', 600);
    bar(x + w - 62, ry + 9, 44, 7, u.hp / u.maxHp, u.hp / u.maxHp > 0.3 ? '#6fce62' : '#e85c4a');
    txt(u.hp + '', x + w - 40, ry + 26, 10.5, '#c8d2e8', 'center', 700);
    if (isActive) txt('▶', x + w - 24, ry + 12, 12, '#ffd23c', 'center', 800);
  });
  const oy = y + 42 + 11 * 40 + 8;
  rr(x + 12, oy, w - 24, 76, 9); ctx.fillStyle = 'rgba(232,197,116,0.09)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,116,0.3)'; ctx.stroke();
  txt('⚑ OBJECTIVE', x + 22, oy + 16, 11.5, GOLD, 'left', 800);
  wrapText(MAPS[TB.mapIdx].objective, x + 22, oy + 33, w - 44, 14, 11.5, PARCH);
  txt('Heroes ' + heroesAlive().length + '/5    Ash host ' + enemiesAlive().length + ' left',
    x + 22, oy + 66, 12, '#b9c4de', 'left', 700);
}
function drawLog() {
  const x = 12, y = 654, w = TB.W - 24, h = 134;
  panel(x, y, w, h);
  txt('📜 BATTLE LOG', x + 18, y + 20, 12.5, GOLD, 'left', 800);
  const lines = TB.log.slice(-5);
  lines.forEach((l, i) => {
    const col = l.kind === 'good' ? '#a8f0b0' : l.kind === 'bad' ? '#ff9a7a'
      : l.kind === 'sys' ? '#ffe9a8' : '#c8d2e8';
    txt('› ' + l.msg, x + 18, y + 44 + i * 18.5, 13, col, 'left', l.kind === 'sys' ? 700 : 500);
  });
  txt('Mouse: move / target / confirm · Arrows or WASD: cursor · Enter: confirm · Esc: cancel · 1–3: actions · Space: wait · H: help · M: mute',
    x + w - 18, y + h - 15, 11.5, '#7d86a3', 'right', 600);
}
function drawForecast() {
  const f = TB.forecast;
  if (!f) return;
  const a = byId(f.attackerId), d = byId(f.defenderId);
  if (!a || !d) return;
  const w = 396, h = 248, x = TB.BOARD_X + TB.COLS * TB.TILE - w - 12, y = TB.BOARD_Y + 318;
  panel(x, y, w, h, 'rgba(20,16,34,0.96)');
  const title = f.ability ? ABILITIES[f.abilityId].icon + ' ' + ABILITIES[f.abilityId].name.toUpperCase() : '⚔ DAMAGE FORECAST';
  txt(title, x + 18, y + 24, 14.5, GOLD, 'left', 800);
  txt('preview — nothing is spent yet', x + w - 18, y + 24, 11, '#8d99b8', 'right', 600);
  drawPortrait(x + 18, y + 40, 54, a);
  txt(a.name, x + 84, y + 56, 15.5, PARCH, 'left', 800);
  txt(CLASSES[a.cls].name + ' · ATK ' + a.atk, x + 84, y + 76, 12, '#9ad1ff', 'left', 600);
  txt('➜', x + w / 2, y + 66, 24, '#ffd23c', 'center', 800);
  drawPortrait(x + w - 72, y + 40, 54, d);
  txt(d.name, x + w - 84, y + 56, 15.5, PARCH, 'right', 800);
  txt('HP ' + d.hp + '/' + d.maxHp + ' · DEF ' + effDef(d), x + w - 84, y + 76, 12, '#ff9a7a', 'right', 600);
  const notes = [];
  if (f.flank) notes.push('flanked +2 dmg, +10 hit');
  if (f.height) notes.push('high ground +15 hit');
  if (f.terrDef) notes.push(terrainAt(d.x, d.y).name + ' −' + f.terrDef + ' dmg');
  const stats = [
    ['DAMAGE', f.dmg + (f.kill ? '  ☠ LETHAL' : ''), f.kill ? '#ff8a7a' : '#ffffff'],
    ['HIT', f.hit + '%', f.hit >= 80 ? '#a8f0b0' : f.hit >= 55 ? '#ffe9a8' : '#ff9a7a'],
    ['CRIT', f.crit + '%  (×1.6)', '#ffd23c'],
  ];
  stats.forEach(([label, value, col], i) => {
    const sx = x + 18 + i * 122;
    rr(sx, y + 106, 112, 46, 9); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
    txt(label, sx + 56, y + 119, 10, '#8d99b8', 'center', 800);
    txt(value, sx + 56, y + 139, 16.5, col, 'center', 800);
  });
  let yy = y + 166;
  if (notes.length) { txt('✦ ' + notes.join(' · '), x + 18, yy, 12, '#ffe9a8', 'left', 600); yy += 20; }
  if (!f.ability) {
    txt(f.counter ? '↩ Counter: ' + d.name + ' strikes back for ' + f.counter.dmg + ' at ' + f.counter.hit + '%'
      : '↩ No counter — out of ' + d.name + "'s reach", x + 18, yy, 12.5,
      f.counter ? '#ff9a7a' : '#a8f0b0', 'left', 600);
    yy += 22;
  } else if (f.abilityDesc) {
    yy = wrapText(f.abilityDesc, x + 18, yy, w - 36, 16, 12, '#c8d2e8') + 2;
  }
  btn(x + 18, y + h - 52, 168, 38, f.ability ? '✦ Cast it' : '⚔ Strike!', () => confirmForecast(), { primary: true, size: 15 });
  btn(x + w - 186, y + h - 52, 168, 38, 'Cancel  [Esc]', () => { TB.forecast = null; sfx.select(); }, { size: 14 });
}
function drawBannerMsg() {
  if (TB.messageT <= 0) return;
  const a = clamp(TB.messageT / 0.5, 0, 1) * clamp((2.2 - TB.messageT) / 0.25, 0, 1);
  ctx.save(); ctx.globalAlpha = a;
  const w = Math.max(360, TB.message.length * 13.4);
  rr(TB.W / 2 - w / 2, 96, w, 52, 12);
  ctx.fillStyle = 'rgba(24,16,28,0.92)'; ctx.fill();
  ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 1.8; ctx.stroke();
  txt(TB.message, TB.W / 2, 123, 21, '#ffd9a8', 'center', 800, 'Georgia, serif');
  ctx.restore();
}

// ---------- screens ----------
function drawCover() {
  drawBackdrop();
  // foreground vale hill
  ctx.fillStyle = '#1d2b26';
  ctx.beginPath(); ctx.moveTo(0, TB.H);
  ctx.quadraticCurveTo(340, 560, 760, 640);
  ctx.quadraticCurveTo(1050, 690, TB.W, 640);
  ctx.lineTo(TB.W, TB.H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#24382e';
  ctx.beginPath(); ctx.moveTo(0, TB.H);
  ctx.quadraticCurveTo(300, 620, 700, 682);
  ctx.quadraticCurveTo(1020, 724, TB.W, 692);
  ctx.lineTo(TB.W, TB.H); ctx.closePath(); ctx.fill();
  // thorn banner on a pole
  const bx = 196, by = 646;
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 330); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(bx, by - 338, 8, 0, Math.PI * 2); ctx.fill();
  const wave = Math.sin(TB.time * 2.2) * 7;
  const bg = ctx.createLinearGradient(bx, by - 330, bx + 150, by - 210);
  bg.addColorStop(0, '#7c2d2d'); bg.addColorStop(1, '#5e1f24');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(bx, by - 330);
  ctx.quadraticCurveTo(bx + 78, by - 338 + wave, bx + 152, by - 316 + wave);
  ctx.quadraticCurveTo(bx + 96, by - 282 + wave * 0.6, bx + 138, by - 238 + wave);
  ctx.quadraticCurveTo(bx + 70, by - 252, bx, by - 238);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
  // thorn emblem on banner
  ctx.strokeStyle = '#f2e4c4'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx + 62, by - 238); ctx.quadraticCurveTo(bx + 52, by - 282, bx + 66, by - 318);
  ctx.stroke();
  ctx.fillStyle = '#f2e4c4';
  [[58, -300], [70, -282], [56, -262]].forEach(([ox, oy], i) => {
    ctx.beginPath();
    ctx.moveTo(bx + ox, by + oy);
    ctx.lineTo(bx + ox + (i % 2 ? 18 : -18), by + oy - 8);
    ctx.lineTo(bx + ox + (i % 2 ? 3 : -3), by + oy + 7);
    ctx.closePath(); ctx.fill();
  });
  // the company, silhouetted on the hill
  const party = [['knight', 430, 668, 1.9], ['archer', 540, 656, 1.75], ['pyromancer', 640, 664, 1.8],
    ['cleric', 742, 652, 1.7], ['rogue', 838, 666, 1.72]];
  party.forEach(([cls, px, py, s], i) =>
    drawFigure(px, py, s, cls, 'hero', { bobSeed: i * 1.7 }));
  // warlord looming right
  drawFigure(1096, 660, 2.5, 'warlord', 'enemy', { bobSeed: 3 });
  drawFigure(992, 676, 1.6, 'hollow', 'enemy', { bobSeed: 5 });
  drawFigure(1196, 682, 1.5, 'thrall', 'enemy', { bobSeed: 7 });
  // title
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  txt('THORNBANNER', TB.W / 2, 128, 84, '#f6ead0', 'center', 800, 'Georgia, serif');
  ctx.restore();
  txt('—  A S H E S   O F   T H E   V A L E  —', TB.W / 2, 182, 21, GOLD, 'center', 700, 'Georgia, serif');
  wrapText('Five heroes. Three battlefields. One ash-born warlord. A complete turn-based tactics campaign of bridges, thornwoods and burning shrines.',
    TB.W / 2, 222, 720, 24, 16.5, '#d6deee', 'center');
  // menu
  const mx = TB.W / 2 - 170;
  btn(mx, 268, 340, 56, '⚑  Begin the Campaign', () => { sndInit(); sfx.select(); startCampaign(); },
    { primary: true, size: 19 });
  btn(mx, 336, 164, 46, '📖 How to Play', () => { sndInit(); TB.help = true; }, { size: 15 });
  btn(mx + 176, 336, 164, 46, TB.muted ? '🔇 Sound Off' : '🔊 Sound On',
    () => { sndInit(); sndToggleMute(); }, { size: 15 });
  txt('Or jump straight to a battlefield:', TB.W / 2, 410, 13, '#93a2c2', 'center', 600);
  MAPS.forEach((m, i) => {
    btn(TB.W / 2 - 330 + i * 226, 428, 214, 44, m.name, () => {
      sndInit(); TB.carry = null; TB.stats = freshStats(); showIntro(i);
    }, { size: 13.5 });
  });
  // feature strip
  const feats = ['♟ Initiative turns', '⛨ Terrain & flanking', '⚔ Damage forecast', '✸ 10 abilities', '♛ Boss with phases', '🎵 Synthesised score'];
  feats.forEach((f, i) => {
    const fx = 92 + i * 188;
    rr(fx, 716, 176, 34, 17); ctx.fillStyle = 'rgba(16,22,40,0.82)'; ctx.fill();
    ctx.strokeStyle = PANEL_EDGE; ctx.stroke();
    txt(f, fx + 88, 734, 12.5, PARCH, 'center', 700);
  });
  txt('Keyboard + mouse · No downloads, no network — the whole vale is in this page',
    TB.W / 2, 776, 12.5, '#8d99b8', 'center', 600);
}
function drawIntro() {
  drawBattleScene();
  ctx.fillStyle = 'rgba(8,10,20,0.62)'; ctx.fillRect(0, 0, TB.W, TB.H);
  const w = 820, h = 520, x = TB.W / 2 - w / 2, y = 128;
  panel(x, y, w, h, 'rgba(24,26,46,0.97)');
  txt('⚑ ' + MAPS[TB.mapIdx].name.toUpperCase(), TB.W / 2, y + 48, 34, '#f6ead0', 'center', 800, 'Georgia, serif');
  txt('Objective — ' + MAPS[TB.mapIdx].objective, TB.W / 2, y + 88, 16.5, '#ffd23c', 'center', 700);
  wrapText(MAPS[TB.mapIdx].brief, TB.W / 2, y + 128, w - 130, 25, 16, '#d6deee', 'center');
  txt('THE COMPANY', x + 70, y + 252, 12.5, '#9ad1ff', 'left', 800);
  heroesAlive().concat(TB.units.filter(u => u.side === 'hero' && !u.alive)).slice(0, 5).forEach((u, i) => {
    const px = x + 70 + i * 138;
    drawPortrait(px, y + 268, 62, u);
    txt(u.name, px + 31, y + 346, 12.5, PARCH, 'center', 700);
    txt(CLASSES[u.cls].name + ' Lv' + u.level, px + 31, y + 363, 11, '#8d99b8', 'center', 600);
  });
  txt('THE ASH HOST', x + 70, y + 396, 12.5, '#ff9a7a', 'left', 800);
  const foes = {};
  enemiesAlive().forEach(u => { foes[u.cls] = (foes[u.cls] || 0) + 1; });
  txt(Object.entries(foes).map(([c, n]) => CLASSES[c].name + ' ×' + n).join('    ·    '),
    x + 70, y + 420, 15, PARCH, 'left', 700);
  btn(TB.W / 2 - 250, y + h - 72, 240, 50, '⚔  Deploy the Company', () => { sndInit(); sfx.turn(); deploy(); },
    { primary: true, size: 17 });
  btn(TB.W / 2 + 10, y + h - 72, 240, 50, '←  Back to Title', () => { TB.screen = 'cover'; }, { size: 15.5 });
}
function drawEndScreen() {
  drawBattleScene();
  ctx.fillStyle = 'rgba(8,10,20,0.58)'; ctx.fillRect(0, 0, TB.W, TB.H);
  const win = TB.screen === 'victory', r = TB.result || {};
  const w = 760, h = 540, x = TB.W / 2 - w / 2, y = 118;
  panel(x, y, w, h, 'rgba(24,26,46,0.97)');
  const title = !win ? 'THE BANNER FALLS'
    : TB.campaignDone ? 'THE VALE IS FREE' : 'VICTORY';
  txt(win ? '⚑' : '☠', TB.W / 2, y + 52, 40, win ? GOLD : '#ff8a7a', 'center', 800);
  txt(title, TB.W / 2, y + 104, 46, win ? '#f6ead0' : '#ffc4b0', 'center', 800, 'Georgia, serif');
  txt(win ? (TB.campaignDone
      ? 'The Warlord is ash on the wind. Thornbanner flies over the vale again.'
      : MAPS[TB.mapIdx].short + ' is safe — for tonight. The company mends its wounds and marches on.')
    : 'Ash covers the vale… but banners can be raised again. Reposition, use cover, focus fire.',
    TB.W / 2, y + 142, 15, '#c8d2e8', 'center', 600);
  if (win) {
    // grade medallion
    const gx = x + 128, gy = y + 252;
    const gg = ctx.createRadialGradient(gx, gy, 6, gx, gy, 62);
    gg.addColorStop(0, '#ffe9a8'); gg.addColorStop(1, '#c1913c');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.stroke();
    txt(r.grade, gx, gy + 3, 64, '#2a1e08', 'center', 800, 'Georgia, serif');
    txt('BATTLE GRADE', gx, gy + 82, 11.5, '#8d99b8', 'center', 800);
  }
  const s = TB.stats || freshStats();
  const rows = [
    ['Rounds fought', r.rounds || TB.round], ['Damage dealt', s.dealt],
    ['Damage taken', s.taken], ['Ash-wraiths felled', s.kills],
    ['Critical hits', s.crits], ['Healing done', s.heals],
    ['Heroes standing', (r.heroesUp ?? heroesAlive().length) + ' / 5'],
    ['Most valuable', r.mvp || '—'],
  ];
  rows.forEach(([label, value], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const rx = x + (win ? 240 : 90) + col * 262, ry = y + 196 + row * 58;
    rr(rx, ry, 244, 48, 10); ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.stroke();
    txt(label.toUpperCase(), rx + 16, ry + 15, 10, '#8d99b8', 'left', 800);
    txt(String(value), rx + 16, ry + 34, 19, PARCH, 'left', 800);
  });
  const byy = y + h - 74;
  if (win && !TB.campaignDone) {
    btn(TB.W / 2 - 390, byy, 250, 52, '⚑  Next Battlefield', () => showIntro(TB.mapIdx + 1), { primary: true, size: 16.5 });
    btn(TB.W / 2 - 124, byy, 248, 52, '↻  Replay Map', () => showIntro(TB.mapIdx), { size: 15.5 });
    btn(TB.W / 2 + 140, byy, 250, 52, 'Title Screen', () => { TB.screen = 'cover'; }, { size: 15.5 });
  } else if (win) {
    btn(TB.W / 2 - 260, byy, 250, 52, '⚑  New Campaign', () => startCampaign(), { primary: true, size: 16.5 });
    btn(TB.W / 2 + 10, byy, 250, 52, 'Title Screen', () => { TB.screen = 'cover'; }, { size: 15.5 });
  } else {
    btn(TB.W / 2 - 260, byy, 250, 52, '↻  Raise the Banner Again', () => showIntro(TB.mapIdx), { primary: true, size: 15.5 });
    btn(TB.W / 2 + 10, byy, 250, 52, 'Title Screen', () => { TB.screen = 'cover'; }, { size: 15.5 });
  }
}
function drawHelp() {
  ctx.fillStyle = 'rgba(8,10,20,0.72)'; ctx.fillRect(0, 0, TB.W, TB.H);
  const w = 1020, h = 620, x = TB.W / 2 - w / 2, y = 86;
  panel(x, y, w, h, 'rgba(22,26,46,0.98)');
  txt('📖 HOW TO PLAY THORNBANNER', TB.W / 2, y + 42, 27, '#f6ead0', 'center', 800, 'Georgia, serif');
  const col = (cx, title, lines) => {
    txt(title, cx, y + 92, 14.5, GOLD, 'left', 800);
    lines.forEach((l, i) => wrapText(l, cx, y + 118 + i * 47, 292, 18, 13, '#d6deee'));
  };
  col(x + 44, '♟ THE TURN', [
    'Units act in initiative order (right rail), fastest first. Each activation: move once and act once, in either order.',
    'Blue tiles are your move range (terrain costs apply). Red tiles are attack range. Click an enemy to see the damage forecast, click again to strike.',
    'Defenders counterattack plain attacks if you stand in their range. Abilities never draw a counter.',
    'Win by felling the whole ash host. Lose if the company falls. Levels and wounds carry between maps.',
  ]);
  col(x + 368, '⛨ POSITIONING', [
    'Thornwood +2 DEF/+20 evade · Ruins +3 DEF/+15 · Hill +1 DEF, ranged +1 range & +15 hit · Shrine heals 6/round.',
    'Flanking: strike a foe another hero also threatens for +2 damage and +10 hit. Rogues crit automatically on a flanked Backstab.',
    'Rivers are impassable — bridges are chokepoints. Aldric holds them; Wren shoots over them from a hill.',
    'Area abilities (Volley, Ember Nova, Ash Nova) hit a cross. Do not bunch up against the Warlord.',
  ]);
  col(x + 692, '⌨ CONTROLS', [
    'Mouse: hover to inspect, click to move / target / confirm. Buttons everywhere.',
    'Arrows or WASD move the gold cursor · Enter confirms · Esc cancels a target or forecast.',
    '1 Attack · 2 / 3 abilities · 4 or Space Wait · Tab cycles inspectable units.',
    'H help · P pause · M mute. MP returns +2 each round; abilities have cooldowns shown on their buttons.',
  ]);
  btn(TB.W / 2 - 120, y + h - 66, 240, 46, 'Back to Battle', () => { TB.help = false; }, { primary: true, size: 16 });
}
function drawPause() {
  ctx.fillStyle = 'rgba(8,10,20,0.66)'; ctx.fillRect(0, 0, TB.W, TB.H);
  const w = 440, h = 340, x = TB.W / 2 - w / 2, y = 220;
  panel(x, y, w, h, 'rgba(22,26,46,0.98)');
  txt('❚❚ PAUSED', TB.W / 2, y + 56, 32, '#f6ead0', 'center', 800, 'Georgia, serif');
  txt('The vale holds its breath.', TB.W / 2, y + 94, 14.5, '#93a2c2', 'center', 600);
  btn(x + 70, y + 126, w - 140, 50, '▶  Resume', () => { TB.paused = false; }, { primary: true, size: 17 });
  btn(x + 70, y + 188, w - 140, 50, '↻  Restart Map', () => { TB.paused = false; showIntro(TB.mapIdx); }, { size: 15.5 });
  btn(x + 70, y + 250, w - 140, 50, 'Title Screen', () => { TB.paused = false; TB.screen = 'cover'; }, { size: 15.5 });
}
function drawBattleScene() {
  drawBackdrop();
  drawBoard();
  drawTopBar();
  drawLeftPanel();
  drawRightRail();
  drawLog();
  drawForecast();
  drawBannerMsg();
}
function render() {
  TB.buttons = [];
  if (TB.screen === 'cover') drawCover();
  else if (TB.screen === 'intro') drawIntro();
  else if (TB.screen === 'victory' || TB.screen === 'defeat') drawEndScreen();
  else drawBattleScene();
  drawParticlesAndFloaters();
  if (TB.help) drawHelp();
  if (TB.paused && TB.screen === 'battle') drawPause();
}
