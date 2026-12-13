// Thornbanner — canvas rendering: painterly board, code-drawn unit figures,
// HUD panels, forecast card and every screen (cover, briefing, victory…).
'use strict';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const GOLD = '#e8c574', PARCH = '#f2e4c4', INK = '#141a2a';
const PANEL = 'rgba(16,22,40,0.92)', PANEL_EDGE = 'rgba(232,197,116,0.45)';

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  rr(x, y, w, h, 12); ctx.fillStyle = fill || PANEL; ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
}
function txt(s, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color || PARCH;
  ctx.font = (weight || 600) + ' ' + size + 'px ' + (font || '"Segoe UI", Arial, sans-serif');
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrapText(s, x, y, maxW, lh, size, color, align) {
  ctx.font = '500 ' + size + 'px "Segoe UI", Arial, sans-serif';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      txt(line, x, yy, size, color, align, 500); line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) txt(line, x, yy, size, color, align, 500);
  return yy + lh;
}
function bar(x, y, w, h, frac, color, bg) {
  rr(x, y, w, h, h / 2); ctx.fillStyle = bg || 'rgba(0,0,0,0.55)'; ctx.fill();
  if (frac > 0) { rr(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1; rr(x, y, w, h, h / 2); ctx.stroke();
}
function btn(x, y, w, h, label, action, opts) {
  opts = opts || {};
  const hover = !opts.disabled && TB.mouse.x >= x && TB.mouse.x <= x + w && TB.mouse.y >= y && TB.mouse.y <= y + h;
  ctx.save();
  rr(x, y, w, h, 9);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.disabled) { grad.addColorStop(0, '#2a3049'); grad.addColorStop(1, '#1d2338'); }
  else if (opts.primary) { grad.addColorStop(0, hover ? '#f4d488' : '#e8c574'); grad.addColorStop(1, hover ? '#d9a94e' : '#c1913c'); }
  else if (opts.danger) { grad.addColorStop(0, hover ? '#a8433a' : '#8a352e'); grad.addColorStop(1, '#64261f'); }
  else { grad.addColorStop(0, hover ? '#3a4670' : '#2c3658'); grad.addColorStop(1, hover ? '#2a3357' : '#202945'); }
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffd23c' : opts.disabled ? 'rgba(255,255,255,0.12)' : PANEL_EDGE;
  ctx.lineWidth = opts.selected ? 2.4 : 1.2; ctx.stroke();
  ctx.restore();
  txt(label, opts.align === 'left' ? x + 12 : x + w / 2, y + h / 2 + 1, opts.size || 15,
    opts.disabled ? '#7d86a3' : opts.primary ? '#2a1e08' : PARCH,
    opts.align === 'left' ? 'left' : 'center', 700);
  if (opts.sub) txt(opts.sub, x + w - 10, y + h / 2 + 1, 11.5, opts.disabled ? '#7d86a3' : '#b9c4de', 'right', 600);
  TB.buttons.push({ x, y, w, h, action, disabled: !!opts.disabled });
  return hover;
}

// ---------- unit figures, drawn in code per class ----------
function drawFigure(cx, baseY, s, cls, side, opts) {
  opts = opts || {};
  const c = CLASSES[cls], dir = side === 'hero' ? 1 : -1;
  const bob = opts.still ? 0 : Math.sin(TB.time * 2.4 + (opts.bobSeed || 0)) * 1.6 * s;
  const y = baseY + bob;
  ctx.save();
  ctx.translate(cx + (opts.lunge ? opts.lunge * (opts.lungeDx || 0) : 0),
    y + (opts.lunge ? opts.lunge * (opts.lungeDy || 0) : 0));
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  // soft shadow
  ctx.fillStyle = 'rgba(10,14,24,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2, 19 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  const sway = Math.sin(TB.time * 1.8 + (opts.bobSeed || 0)) * 2.4 * s;
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.moveTo(-6 * s, -40 * s);
  ctx.quadraticCurveTo(-20 * s - dir * 4 * s + sway, -22 * s, -15 * s + sway, -1 * s);
  ctx.lineTo(9 * s, -1 * s);
  ctx.quadraticCurveTo(13 * s, -24 * s, 7 * s, -40 * s);
  ctx.closePath(); ctx.fill();
  if (cls === 'warlord') { // tattered ember cape
    ctx.fillStyle = '#5e1f14';
    ctx.beginPath();
    ctx.moveTo(-8 * s, -46 * s); ctx.lineTo(-30 * s + sway, -4 * s);
    ctx.lineTo(-18 * s, -10 * s); ctx.lineTo(-12 * s, 0); ctx.lineTo(4 * s, -6 * s);
    ctx.lineTo(6 * s, -44 * s); ctx.closePath(); ctx.fill();
  }
  // legs & boots
  ctx.fillStyle = '#23202c';
  ctx.fillRect(-8 * s, -16 * s, 6 * s, 14 * s); ctx.fillRect(3 * s, -16 * s, 6 * s, 14 * s);
  ctx.fillStyle = '#17141f';
  ctx.fillRect(-9 * s, -3.4 * s, 8 * s, 3.4 * s); ctx.fillRect(2 * s, -3.4 * s, 8 * s, 3.4 * s);
  // torso armour / robe
  const robe = cls === 'pyromancer' || cls === 'cleric' || cls === 'wraith';
  const tg = ctx.createLinearGradient(0, -44 * s, 0, -12 * s);
  tg.addColorStop(0, c.color); tg.addColorStop(1, c.dark);
  ctx.fillStyle = tg;
  ctx.beginPath();
  if (robe) {
    ctx.moveTo(-8 * s, -42 * s); ctx.lineTo(8 * s, -42 * s);
    ctx.lineTo(13 * s, -2 * s); ctx.lineTo(-13 * s, -2 * s);
  } else {
    ctx.moveTo(-10 * s, -42 * s); ctx.lineTo(10 * s, -42 * s);
    ctx.lineTo(8 * s, -14 * s); ctx.lineTo(-8 * s, -14 * s);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1 * s; ctx.stroke();
  // chest trim & belt
  ctx.fillStyle = c.trim;
  ctx.fillRect(-8 * s, -20 * s, 16 * s, 3 * s);
  ctx.beginPath(); ctx.arc(0, -34 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = c.trim; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.moveTo(-9 * s, -41 * s); ctx.lineTo(0, -30 * s); ctx.lineTo(9 * s, -41 * s); ctx.stroke();
  // pauldrons
  ctx.fillStyle = side === 'hero' ? '#aeb9cc' : '#4a4a55';
  ctx.beginPath(); ctx.arc(-10 * s, -40 * s, 5.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10 * s, -40 * s, 5.4 * s, 0, Math.PI * 2); ctx.fill();
  // arms
  ctx.strokeStyle = c.dark; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10 * s, -38 * s); ctx.lineTo(-14 * s, -24 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10 * s, -38 * s); ctx.lineTo(dir * 15 * s, -27 * s); ctx.stroke();
  // head
  const skin = side === 'hero' ? '#eec39a' : '#9a958c';
  if (cls === 'knight' || cls === 'hollow' || cls === 'warlord') {
    ctx.fillStyle = side === 'hero' ? '#c3cede' : '#3d4450';
    ctx.beginPath(); ctx.arc(0, -50 * s, 8.4 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(-8.4 * s, -50 * s, 16.8 * s, 7 * s);
    ctx.fillStyle = '#141a2a'; ctx.fillRect(-5.5 * s, -47.5 * s, 11 * s, 2.4 * s); // visor slit
    if (side === 'enemy') { ctx.fillStyle = '#ff5c33'; ctx.fillRect(-4 * s, -47.2 * s, 2.6 * s, 1.8 * s); ctx.fillRect(1.6 * s, -47.2 * s, 2.6 * s, 1.8 * s); }
    // plume / horns
    if (cls === 'warlord') {
      ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 3.4 * s;
      ctx.beginPath(); ctx.moveTo(-7 * s, -56 * s); ctx.quadraticCurveTo(-17 * s, -64 * s, -15 * s, -52 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7 * s, -56 * s); ctx.quadraticCurveTo(17 * s, -64 * s, 15 * s, -52 * s); ctx.stroke();
      ctx.fillStyle = '#ff5c33'; ctx.beginPath(); ctx.arc(0, -60 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = cls === 'knight' ? '#b5502e' : '#5a5a66';
      ctx.beginPath();
      ctx.moveTo(0, -59 * s); ctx.quadraticCurveTo(-13 * s, -57 * s, -14 * s, -46 * s);
      ctx.quadraticCurveTo(-6 * s, -52 * s, 0, -52 * s); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, -49 * s, 7.6 * s, 0, Math.PI * 2); ctx.fill();
    // hood / hair
    ctx.fillStyle = cls === 'rogue' || cls === 'wraith' ? c.dark
      : cls === 'archer' ? '#5c3a22' : cls === 'pyromancer' ? '#8a2f1c' : '#d9c98a';
    ctx.beginPath(); ctx.arc(0, -51.5 * s, 8 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    if (cls === 'rogue' || cls === 'wraith') {
      ctx.fillRect(-8 * s, -52 * s, 3.4 * s, 12 * s); ctx.fillRect(4.6 * s, -52 * s, 3.4 * s, 12 * s);
    }
    if (side === 'enemy') {
      ctx.fillStyle = '#ff5c33';
      ctx.beginPath(); ctx.arc(-2.8 * s, -48.6 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2.8 * s, -48.6 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#2a2018';
      ctx.beginPath(); ctx.arc(dir * 2.6 * s, -48.6 * s, 1.2 * s, 0, Math.PI * 2); ctx.fill();
    }
    if (cls === 'cleric') { // dawn circlet
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.arc(0, -52 * s, 7.8 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(0, -59 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // weapons
  const hx = dir * 15 * s, hy = -27 * s;
  ctx.lineCap = 'round';
  if (c.weapon === 'sword' || c.weapon === 'greatsword') {
    const L = c.weapon === 'greatsword' ? 34 : 25;
    ctx.strokeStyle = '#d7dee9'; ctx.lineWidth = (c.weapon === 'greatsword' ? 4.4 : 3.2) * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * L * 0.62 * s, hy - L * 0.82 * s); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.moveTo(hx - dir * 4 * s, hy + 4 * s); ctx.lineTo(hx + dir * 5 * s, hy - 5 * s); ctx.stroke();
    if (c.weapon === 'greatsword') {
      ctx.fillStyle = 'rgba(255,92,51,0.75)';
      ctx.beginPath(); ctx.arc(hx + dir * 19 * s, hy - 25 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (c.weapon === 'bow') {
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(hx + dir * 3 * s, hy - 8 * s, 17 * s, -Math.PI * 0.42, Math.PI * 0.42, dir < 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.8)'; ctx.lineWidth = 1 * s;
    const a1 = -Math.PI * 0.42, a2 = Math.PI * 0.42;
    ctx.beginPath();
    ctx.moveTo(hx + dir * 3 * s + Math.cos(dir < 0 ? Math.PI - a1 : a1) * 17 * s, hy - 8 * s + Math.sin(a1) * 17 * s);
    ctx.lineTo(hx + dir * 3 * s + Math.cos(dir < 0 ? Math.PI - a2 : a2) * 17 * s, hy - 8 * s + Math.sin(a2) * 17 * s);
    ctx.stroke();
    ctx.strokeStyle = '#d7dee9'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.moveTo(hx - dir * 6 * s, hy - 8 * s); ctx.lineTo(hx + dir * 16 * s, hy - 8 * s); ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.moveTo(hx + dir * 20 * s, hy - 8 * s); ctx.lineTo(hx + dir * 14 * s, hy - 11 * s); ctx.lineTo(hx + dir * 14 * s, hy - 5 * s); ctx.closePath(); ctx.fill();
  } else if (c.weapon === 'staff') {
    ctx.strokeStyle = '#5c3a22'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy + 16 * s); ctx.lineTo(hx + dir * 4 * s, hy - 30 * s); ctx.stroke();
    const glow = ctx.createRadialGradient(hx + dir * 5 * s, hy - 34 * s, 1, hx + dir * 5 * s, hy - 34 * s, 13 * s);
    const col = cls === 'pyromancer' ? '255,140,50' : '140,200,255';
    glow.addColorStop(0, 'rgba(' + col + ',0.95)'); glow.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hx + dir * 5 * s, hy - 34 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cls === 'pyromancer' ? '#ffb35c' : '#cfe8ff';
    ctx.beginPath(); ctx.arc(hx + dir * 5 * s, hy - 34 * s, 4.2 * s, 0, Math.PI * 2); ctx.fill();
  } else if (c.weapon === 'mace') {
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * 9 * s, hy - 16 * s); ctx.stroke();
    ctx.fillStyle = '#e8c574';
    ctx.beginPath(); ctx.arc(hx + dir * 11 * s, hy - 19 * s, 5.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(hx + dir * 11 * s, hy - 19 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  } else if (c.weapon === 'dagger') {
    ctx.strokeStyle = '#d7dee9'; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * 13 * s, hy - 7 * s); ctx.stroke();
    ctx.strokeStyle = '#d7dee9';
    ctx.beginPath(); ctx.moveTo(-14 * s, -24 * s); ctx.lineTo(-22 * s, -18 * s); ctx.stroke();
  } else if (c.weapon === 'claw') {
    ctx.strokeStyle = '#c9c2b4'; ctx.lineWidth = 2 * s;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(hx, hy + i * 3 * s);
      ctx.lineTo(hx + dir * 11 * s, hy + i * 5.4 * s); ctx.stroke();
    }
  }
  // shield for knights
  if (cls === 'knight' || cls === 'hollow') {
    const sx = -dir * 15 * s;
    ctx.fillStyle = side === 'hero' ? '#31517f' : '#2c313a';
    ctx.beginPath();
    ctx.moveTo(sx - 8 * s, -40 * s); ctx.lineTo(sx + 8 * s, -40 * s);
    ctx.lineTo(sx + 8 * s, -24 * s); ctx.quadraticCurveTo(sx, -13 * s, sx - 8 * s, -24 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 1.8 * s; ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); // thorn emblem
    ctx.moveTo(sx, -37 * s); ctx.lineTo(sx + 3.4 * s, -28 * s); ctx.lineTo(sx, -31 * s);
    ctx.lineTo(sx - 3.4 * s, -28 * s); ctx.closePath(); ctx.fill();
  }
  if (opts.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, opts.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -30 * s, 17 * s, 31 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawPortrait(x, y, size, u) {
  ctx.save();
  rr(x, y, size, size, 10);
  const g = ctx.createLinearGradient(x, y, x, y + size);
  g.addColorStop(0, u.side === 'hero' ? '#33477a' : '#4a2c33');
  g.addColorStop(1, '#141a2a');
  ctx.fillStyle = g; ctx.fill(); ctx.clip();
  drawFigure(x + size / 2, y + size - 4, size / 62, u.cls, u.side, { still: true, bobSeed: u.bobSeed });
  ctx.restore();
  rr(x, y, size, size, 10);
  ctx.strokeStyle = u.side === 'hero' ? 'rgba(120,180,255,0.6)' : 'rgba(255,110,80,0.6)';
  ctx.lineWidth = 1.6; ctx.stroke();
}

// ---------- backdrop & board ----------
function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, TB.H);
  g.addColorStop(0, '#1a2342'); g.addColorStop(0.45, '#2c3358');
  g.addColorStop(0.75, '#57455c'); g.addColorStop(1, '#2a2438');
  ctx.fillStyle = g; ctx.fillRect(0, 0, TB.W, TB.H);
  for (let i = 0; i < 70; i++) {
    const sx = tbHash(i, 3) * TB.W, sy = tbHash(i, 7) * 240;
    ctx.fillStyle = 'rgba(255,244,214,' + (0.25 + tbHash(i, 9) * 0.6) + ')';
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }
  // moon
  const mg = ctx.createRadialGradient(1150, 86, 8, 1150, 86, 90);
  mg.addColorStop(0, 'rgba(255,240,200,0.9)'); mg.addColorStop(0.25, 'rgba(255,240,200,0.28)');
  mg.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(1150, 86, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6ead0'; ctx.beginPath(); ctx.arc(1150, 86, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,170,140,0.5)';
  ctx.beginPath(); ctx.arc(1140, 78, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1160, 96, 4.4, 0, Math.PI * 2); ctx.fill();
  // layered hills & ruined keep silhouette
  const hills = [['#232c4e', 470, 60], ['#1b2340', 560, 44], ['#141b32', 660, 30]];
  hills.forEach(([col, base, amp], li) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, TB.H);
    for (let x = 0; x <= TB.W; x += 40) {
      ctx.lineTo(x, base - Math.abs(Math.sin(x * 0.004 + li * 2.1)) * amp - tbHash(x, li) * 16);
    }
    ctx.lineTo(TB.W, TB.H); ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = '#10162a';
  ctx.fillRect(1052, 300, 54, 190); ctx.fillRect(1118, 348, 40, 142);
  ctx.beginPath(); ctx.moveTo(1044, 300); ctx.lineTo(1079, 252); ctx.lineTo(1114, 300); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1112, 348); ctx.lineTo(1138, 312); ctx.lineTo(1164, 348); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,170,80,0.9)';
  ctx.fillRect(1072, 336, 7, 11); ctx.fillRect(1088, 392, 6, 9); ctx.fillRect(1132, 386, 6, 9);
}
function drawTile(x, y) {
  const px = TB.BOARD_X + x * TB.TILE, py = TB.BOARD_Y + y * TB.TILE, T = TB.TILE;
  const ch = terrainChar(x, y), h = tbHash(x, y, TB.mapIdx);
  let base;
  if (ch === '~') base = ['#2e5f86', '#356b94', '#2a567c'][Math.floor(h * 3)];
  else if (ch === '=') base = '#8a7a5e';
  else if (ch === 'A') base = ['#4d443e', '#554a42', '#463d38'][Math.floor(h * 3)];
  else if (ch === 'R') base = ['#6f7a6a', '#77836f', '#67735f'][Math.floor(h * 3)];
  else if (ch === 'S') base = '#7d8a5e';
  else if (ch === 'H') base = ['#7a9455', '#829c5c', '#728c4f'][Math.floor(h * 3)];
  else if (ch === 'F') base = ['#4d7345', '#527a49', '#486c40'][Math.floor(h * 3)];
  else base = ['#5f8a4e', '#659252', '#59824a', '#6b9857'][Math.floor(h * 4)];
  ctx.fillStyle = base; ctx.fillRect(px, py, T, T);
  // soft top light + vignette per tile
  const g = ctx.createLinearGradient(px, py, px, py + T);
  g.addColorStop(0, 'rgba(255,240,200,0.10)'); g.addColorStop(1, 'rgba(10,20,10,0.16)');
  ctx.fillStyle = g; ctx.fillRect(px, py, T, T);
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(200,230,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18, off = Math.sin(TB.time * 1.6 + x + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 40 + off, wy);
      ctx.quadraticCurveTo(px + 50 + off, wy + 4, px + 57 + off, wy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(px + 6 + h * 40, py + 8 + h * 44, 12, 2.4);
  } else if (ch === '=') {
    ctx.fillStyle = '#7c6a4e'; ctx.fillRect(px, py + 6, T, T - 12);
    ctx.strokeStyle = 'rgba(60,44,26,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(px + i * 13, py + 7); ctx.lineTo(px + i * 13, py + T - 7); ctx.stroke(); }
    ctx.fillStyle = '#5e4e36'; ctx.fillRect(px, py + 2, T, 6); ctx.fillRect(px, py + T - 8, T, 6);
    ctx.fillStyle = '#8a7a5e';
    for (let i = 0; i < 4; i++) { ctx.fillRect(px + 6 + i * 17, py, 5, 10); ctx.fillRect(px + 6 + i * 17, py + T - 10, 5, 10); }
  } else if (ch === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + tbHash(x, y, i + 11) * 36, ty = py + 30 + tbHash(x, y, i + 21) * 26;
      const ts = 0.75 + tbHash(x, y, i + 31) * 0.55;
      ctx.fillStyle = 'rgba(10,20,10,0.3)';
      ctx.beginPath(); ctx.ellipse(tx, ty + 2, 13 * ts, 4.4 * ts, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a3421'; ctx.fillRect(tx - 2.4 * ts, ty - 12 * ts, 4.8 * ts, 13 * ts);
      const greens = ['#2f5c33', '#3a6e3e', '#46804a'];
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = greens[j];
        ctx.beginPath(); ctx.arc(tx + (j - 1) * 7 * ts, ty - (18 + (j === 1 ? 7 : 0)) * ts, (12 - j * 1.4) * ts, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(220,240,170,0.5)';
      ctx.beginPath(); ctx.arc(tx - 4 * ts, ty - 27 * ts, 3.4 * ts, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(70,90,44,0.65)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + T / 2, py + T + 8, 18 + i * 13, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,246,200,0.20)';
    ctx.beginPath(); ctx.ellipse(px + T / 2, py + 18, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    drawRocks(px, py, x, y, 2);
  } else if (ch === 'R') {
    ctx.fillStyle = '#8d9484';
    const pillars = [[12, 34, 30], [30, 44, 18], [46, 30, 38]];
    pillars.forEach(([ox, hh, ww], i) => {
      const top = py + T - 8 - hh * (0.7 + tbHash(x, y, i + 41) * 0.5);
      ctx.fillRect(px + ox, top, 9, py + T - 8 - top);
      ctx.fillStyle = '#a8b09c'; ctx.fillRect(px + ox - 2, top - 4, 13, 5); ctx.fillStyle = '#8d9484';
    });
    ctx.fillStyle = '#7c8474';
    ctx.fillRect(px + 8, py + T - 14, 18, 7); ctx.fillRect(px + 38, py + T - 11, 15, 6);
    ctx.strokeStyle = 'rgba(50,60,44,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(px + 16, py + 18); ctx.lineTo(px + 20, py + 34); ctx.stroke();
  } else if (ch === 'S') {
    const cx = px + T / 2;
    ctx.strokeStyle = '#d9cfa8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 16, py + T - 8); ctx.lineTo(cx - 16, py + 26);
    ctx.quadraticCurveTo(cx, py + 8, cx + 16, py + 26); ctx.lineTo(cx + 16, py + T - 8); ctx.stroke();
    const pulse = 0.55 + Math.sin(TB.time * 2.6 + x) * 0.25;
    const gg = ctx.createRadialGradient(cx, py + 30, 2, cx, py + 30, 24);
    gg.addColorStop(0, 'rgba(255,240,180,' + pulse + ')'); gg.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(cx, py + 30, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx, py + 30, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a89a72'; ctx.fillRect(cx - 20, py + T - 10, 40, 5);
  } else if (ch === 'A') {
    ctx.strokeStyle = 'rgba(20,14,10,0.7)'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px + 8 + h * 14, py + 12); ctx.lineTo(px + 26 + h * 10, py + 30);
    ctx.lineTo(px + 18 + h * 16, py + 48); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const ex = px + 10 + tbHash(x, y, i + 51) * 44, ey = py + 10 + tbHash(x, y, i + 61) * 44;
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(TB.time * 2 + i * 1.7 + x));
      ctx.fillStyle = 'rgba(255,' + Math.floor(90 + glow * 70) + ',40,' + (0.35 + glow * 0.55) + ')';
      ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    drawRocks(px, py, x, y, 2, '#3a332e');
  } else {
    // grass tufts & wildflowers
    ctx.strokeStyle = 'rgba(46,84,38,0.75)'; ctx.lineWidth = 1.7;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + tbHash(x, y, i + 71) * 48, gy = py + 12 + tbHash(x, y, i + 81) * 44;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.6, gy - 6);
      ctx.moveTo(gx, gy); ctx.lineTo(gx + 0.6, gy - 7.4);
      ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 5.6); ctx.stroke();
    }
    if (h > 0.62) {
      ctx.fillStyle = h > 0.85 ? '#f2d06b' : '#e8a7c3';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(px + 12 + tbHash(x, y, i + 91) * 40, py + 14 + tbHash(x, y, i + 101) * 36, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = 'rgba(16,26,18,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
}
function drawRocks(px, py, x, y, n, col) {
  ctx.fillStyle = col || '#7d8478';
  for (let i = 0; i < n; i++) {
    const rx = px + 12 + tbHash(x, y, i + 111) * 40, ry = py + 40 + tbHash(x, y, i + 121) * 16;
    ctx.beginPath();
    ctx.moveTo(rx - 7, ry); ctx.lineTo(rx - 3, ry - 7); ctx.lineTo(rx + 4, ry - 8);
    ctx.lineTo(rx + 8, ry); ctx.closePath(); ctx.fill();
  }
}
function tileOverlay(x, y, fill, stroke) {
  const px = TB.BOARD_X + x * TB.TILE, py = TB.BOARD_Y + y * TB.TILE;
  ctx.fillStyle = fill; ctx.fillRect(px + 1, py + 1, TB.TILE - 2, TB.TILE - 2);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(px + 2, py + 2, TB.TILE - 4, TB.TILE - 4); }
}
function drawBoard() {
  const bx = TB.BOARD_X, by = TB.BOARD_Y, bw = TB.COLS * TB.TILE, bh = TB.ROWS * TB.TILE;
  ctx.save();
  if (TB.shake > 0.2) ctx.translate((Math.random() - 0.5) * TB.shake, (Math.random() - 0.5) * TB.shake);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
  rr(bx - 7, by - 7, bw + 14, bh + 14, 14); ctx.fillStyle = '#1d2745'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  rr(bx, by, bw, bh, 8); ctx.clip();
  for (let y = 0; y < TB.ROWS; y++) for (let x = 0; x < TB.COLS; x++) drawTile(x, y);
  const u = activeUnit();
  const heroTurn = TB.screen === 'battle' && u && u.side === 'hero' && !TB.busy;
  // move range
  if (TB.screen === 'battle' && u && !u.moved && (heroTurn || TB.shotMode)) {
    for (const cell of TB.reachable.values()) {
      if (cell.x === u.x && cell.y === u.y) continue;
      tileOverlay(cell.x, cell.y, 'rgba(74,156,255,0.21)');
    }
    for (const cell of TB.reachable.values()) {
      if (cell.x === u.x && cell.y === u.y) continue;
      const px = bx + cell.x * TB.TILE, py = by + cell.y * TB.TILE;
      ctx.strokeStyle = 'rgba(160,205,255,0.55)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(px + 2, py + 2, TB.TILE - 4, TB.TILE - 4);
    }
  }
  // attack / ability range
  if (TB.screen === 'battle' && u && (TB.mode === 'attack' || TB.mode === 'ability')) {
    const tiles = TB.mode === 'attack'
      ? rangeTiles(u, rangeOf(u))
      : abilityTargets(u, TB.abilityId);
    const col = TB.mode === 'attack' ? 'rgba(255,80,60,0.30)' : 'rgba(255,150,50,0.32)';
    const edge = TB.mode === 'attack' ? 'rgba(255,130,105,0.75)' : 'rgba(255,190,110,0.8)';
    for (const t of tiles) tileOverlay(t.x, t.y, col, edge);
    if (TB.mode === 'ability' && ABILITIES[TB.abilityId].aoe && inBoard(TB.hover.x, TB.hover.y)) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
        const ax = TB.hover.x + dx, ay = TB.hover.y + dy;
        if (inBoard(ax, ay)) tileOverlay(ax, ay, 'rgba(255,90,40,0.5)', '#ffd23c');
      }
    }
  }
  // path preview
  if (TB.pathPreview.length > 1 && heroTurn) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round'; ctx.beginPath();
    TB.pathPreview.forEach((p, i) => {
      const c = tilePx(p.x, p.y);
      if (i === 0) ctx.moveTo(c.x, c.y + 14); else ctx.lineTo(c.x, c.y + 14);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // units, painter-sorted by row
  const sorted = TB.units.slice().sort((a, b) => a.py - b.py);
  for (const un of sorted) drawUnitOnBoard(un);
  // hover & cursor brackets
  if (TB.screen === 'battle' && inBoard(TB.hover.x, TB.hover.y)) {
    const px = bx + TB.hover.x * TB.TILE, py = by + TB.hover.y * TB.TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    cornerBrackets(px + 3, py + 3, TB.TILE - 6, 11);
  }
  if (TB.screen === 'battle' && inBoard(TB.cursor.x, TB.cursor.y)) {
    const px = bx + TB.cursor.x * TB.TILE, py = by + TB.cursor.y * TB.TILE;
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.6;
    cornerBrackets(px + 1, py + 1, TB.TILE - 2, 14);
  }
  drawProjectiles();
  ctx.restore();
  ctx.restore();
}
function cornerBrackets(x, y, size, len) {
  ctx.beginPath();
  ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
  ctx.moveTo(x + size - len, y); ctx.lineTo(x + size, y); ctx.lineTo(x + size, y + len);
  ctx.moveTo(x + size, y + size - len); ctx.lineTo(x + size, y + size); ctx.lineTo(x + size - len, y + size);
  ctx.moveTo(x + len, y + size); ctx.lineTo(x, y + size); ctx.lineTo(x, y + size - len);
  ctx.stroke();
}
function rangeTiles(u, r) {
  const out = [];
  for (let y = 0; y < TB.ROWS; y++) for (let x = 0; x < TB.COLS; x++) {
    const d = manhattan(u, { x, y });
    if (d >= r[0] && d <= r[1]) out.push({ x, y });
  }
  return out;
}
function drawUnitOnBoard(u) {
  const deadAge = u.alive ? 0 : TB.time - u.deadT;
  if (!u.alive && deadAge > 1.1) return;
  const alpha = u.alive ? 1 : Math.max(0, 1 - deadAge / 1.1);
  const isActive = TB.screen === 'battle' && u.id === TB.activeId && u.alive;
  const scale = u.cls === 'warlord' ? 1.22 : 1.0;
  if (isActive) {
    const pulse = 1 + Math.sin(TB.time * 4.4) * 0.07;
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(u.px, u.py + 24, 27 * pulse, 10 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    const bobY = u.py - 82 + Math.sin(TB.time * 4.4) * 3;
    ctx.beginPath(); ctx.moveTo(u.px - 8, bobY); ctx.lineTo(u.px + 8, bobY); ctx.lineTo(u.px, bobY + 11);
    ctx.closePath(); ctx.fill();
  }
  // target rings
  const act = activeUnit();
  if (TB.screen === 'battle' && act && act.side === 'hero' && u.alive && u.side === 'enemy' &&
      (TB.mode === 'attack' || (TB.mode === 'ability' && ABILITIES[TB.abilityId].target === 'enemy'))) {
    const targets = TB.mode === 'attack' ? attackTargets(act) : abilityTargets(act, TB.abilityId).map(t => unitAt(t.x, t.y)).filter(Boolean);
    if (targets.includes(u)) {
      ctx.strokeStyle = 'rgba(255,90,70,0.95)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(u.px, u.py + 24, 25, 9.4, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  drawFigure(u.px, u.py + 26, scale, u.cls, u.side,
    { bobSeed: u.bobSeed, flash: u.flash, lunge: u.lunge, lungeDx: u.lungeDx, lungeDy: u.lungeDy, alpha });
  if (!u.alive) return;
  // HP bar + MP pips
  const bw = 46, bx = u.px - bw / 2, by = u.py - 44 * scale - 6;
  const frac = u.hp / u.maxHp;
  bar(bx, by, bw, 7, frac, frac > 0.5 ? '#6fce62' : frac > 0.28 ? '#e8c574' : '#e85c4a');
  ctx.fillStyle = 'rgba(120,180,255,0.9)';
  const pips = Math.round(u.mp / u.maxMp * 5);
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = i < pips ? 1 : 0.22;
    ctx.beginPath(); ctx.arc(bx + 5 + i * 9.4, by + 13, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // status icons
  const icons = [];
  if (u.buffs.def) icons.push(['⛨', '#9ad1ff']);
  if (u.buffs.burn) icons.push(['♨', '#ff9a3c']);
  if (u.buffs.pin) icons.push(['◎', '#ffd23c']);
  if (u.buffs.smoke) icons.push(['☁', '#c9a7eb']);
  if (u.buffs.stun) icons.push(['✦', '#ffd23c']);
  icons.forEach(([g, col], i) => txt(g, bx + bw + 9, by + 4 + i * 14, 13, col, 'center', 700));
  if (u.cls === 'warlord') {
    rr(u.px - 62, by - 24, 124, 19, 9);
    ctx.fillStyle = 'rgba(24,12,16,0.85)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,80,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
    txt('♛ ASHEN WARLORD', u.px, by - 14, 12, '#ffb35c', 'center', 800);
  } else if (isActive || u.id === TB.inspectId) {
    rr(u.px - 34, by - 23, 68, 18, 9);
    ctx.fillStyle = 'rgba(14,18,34,0.8)'; ctx.fill();
    txt(u.name, u.px, by - 13.5, 12, u.side === 'hero' ? '#d6e6ff' : '#ffc4b0', 'center', 700);
  }
  // acted/moved ticks for heroes
  if (u.side === 'hero' && TB.screen === 'battle') {
    txt((u.moved ? '●' : '○') + (u.acted ? '●' : '○'), u.px + 30, u.py + 22, 10, '#b9c4de', 'center', 700);
  }
}
function drawProjectiles() {
  for (const p of TB.projectiles) {
    const t = clamp((TB.time - p.t0) / p.dur, 0, 1);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - (p.arc ? Math.sin(t * Math.PI) * 56 : Math.sin(t * Math.PI) * 12);
    ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const ang = Math.atan2(p.y1 - p.y0 - (p.arc ? Math.cos(t * Math.PI) * 56 : 0), p.x1 - p.x0);
    ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 15, y - Math.sin(ang) * 15); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    if (tbRand() < 0.7) TB.particles.push({ x, y, vx: (tbRand() - 0.5) * 22, vy: 12,
      life: 0.32, t0: TB.time, color: p.color, size: 2, grav: 0 });
  }
}
function drawParticlesAndFloaters() {
  for (const p of TB.particles) {
    const age = TB.time - p.t0, t = age / p.life;
    if (t > 1) continue;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of TB.floaters) {
    const age = TB.time - f.t0, t = age / f.dur;
    if (t > 1) continue;
    const y = f.y - age * 44;
    ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    ctx.font = '800 ' + (f.big ? 27 : 20) + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.4; ctx.strokeStyle = 'rgba(10,12,22,0.85)';
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
}
