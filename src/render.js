// Рисование и геометрия экрана.
import { CFG } from './config.js';
import { makeRng } from './level.js';

const C = CFG.colors;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", sans-serif';

// ---------- Геометрия ----------

export function computeLayout(W, H, level) {
  const top = CFG.hudH + CFG.spoolAreaH + CFG.bufferAreaH;
  const pad = CFG.boardPad;
  const availW = W - pad * 2;
  const availH = H - top - pad - CFG.boosterBarH;
  const cell = Math.min(availW / level.cols, availH / level.rows, CFG.maxCell);
  const frame = CFG.boardFrame;
  const bw = cell * level.cols;
  const bh = cell * level.rows;
  const bx = (W - bw) / 2;
  const by = top + frame + Math.min(CFG.boardTopGap, Math.max(0, (availH - bh) / 2 - frame));
  const ropeW = Math.max(CFG.ropeWidthMin, Math.min(CFG.ropeWidthMax, cell * CFG.ropeWidthK));
  const peg = (c, r) => [bx + (c + 0.5) * cell, by + (r + 0.5) * cell];
  const spoolY = CFG.hudH + CFG.spoolAreaH / 2 - 6;
  const slots = [];
  for (let i = 0; i < level.slots; i++) {
    slots.push({ x: W / 2 + (i - (level.slots - 1) / 2) * CFG.spoolGap, y: spoolY });
  }
  const bufY = CFG.hudH + CFG.spoolAreaH + CFG.bufferAreaH / 2 - 4;
  const buffer = [];
  for (let i = 0; i < level.bufferCap; i++) {
    buffer.push({ x: W / 2 + (i - (level.bufferCap - 1) / 2) * CFG.bufferGap, y: bufY });
  }
  const queueLabel = { x: slots[slots.length - 1].x + CFG.spoolGap / 2 + 10, y: spoolY };
  const restart = { x: W - 34, y: CFG.hudH / 2 + 4, r: 19 };
  const barY = Math.min(H - CFG.boosterBarH / 2 - 6, by + bh + frame + CFG.boosterBarH / 2 + 2);
  const boosters = ['undo', 'slot', 'scissors'].map((key, i) => ({
    key,
    x: W / 2 + (i - 1) * CFG.boosterGap,
    y: barY - 8,
    r: CFG.boosterR,
  }));
  const bw2 = Math.min(260, W - 70);
  const loseButtons = ['undo', 'slot', 'restart'].map((key, i) => ({
    key,
    x: W / 2 - bw2 / 2,
    y: H / 2 - 4 + i * 58,
    w: bw2,
    h: 48,
  }));
  return { W, H, cell, bx, by, bw, bh, ropeW, peg, slots, buffer, queueLabel, restart, boosters, loseButtons };
}

export function ropePixels(rope, layout) {
  return rope.pts.map(([c, r]) => layout.peg(c, r));
}

function distToSeg(px, py, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2));
  return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
}

// Какая верёвка под пальцем: ближайшая, при равенстве — верхняя
export function hitRope(level, removed, layout, x, y) {
  const limit = layout.ropeW / 2 + CFG.hitExtra;
  const hits = [];
  for (const rope of level.ropes) {
    if (removed.has(rope.id)) continue;
    const px = ropePixels(rope, layout);
    let d = Infinity;
    for (let i = 0; i < px.length - 1; i++) d = Math.min(d, distToSeg(x, y, px[i], px[i + 1]));
    if (d <= limit) hits.push({ rope, d });
  }
  if (!hits.length) return null;
  const minD = Math.min(...hits.map((h) => h.d));
  const close = hits.filter((h) => h.d <= minD + layout.ropeW * 0.6);
  close.sort((a, b) => b.rope.z - a.rope.z);
  return close[0].rope.id;
}

// ---------- Мелкие помощники ----------

const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeBack = (t) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function strokePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function offscreen(w, h) {
  const dpr = window.devicePixelRatio || 1;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  return { c, g };
}

// ---------- Верёвка из шерсти ----------

export function drawRope(ctx, pts, colorIdx, w, opts = {}) {
  const wool = CFG.wool[colorIdx];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (opts.glow) {
    ctx.strokeStyle = C.highlight;
    ctx.globalAlpha = opts.glow;
    ctx.lineWidth = w * 2;
    strokePath(ctx, pts);
    ctx.globalAlpha = 1;
  }
  // мягкая тень в два слоя
  ctx.save();
  ctx.strokeStyle = C.shadow;
  ctx.translate(w * 0.18, w * 0.55);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = w * 1.5;
  strokePath(ctx, pts);
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = w * 1.05;
  strokePath(ctx, pts);
  ctx.restore();
  // тело
  ctx.strokeStyle = wool.dark;
  ctx.lineWidth = w;
  strokePath(ctx, pts);
  ctx.strokeStyle = wool.main;
  ctx.lineWidth = w * 0.8;
  strokePath(ctx, pts);
  // скрутка нитей: косые штрихи вдоль верёвки
  ctx.strokeStyle = wool.dark;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = Math.max(1.2, w * 0.13);
  ctx.beginPath();
  const step = w * 0.5;
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.01) continue;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    const nx = -ty;
    const ny = tx;
    for (let d = carry; d < len; d += step) {
      const cx = ax + tx * d;
      const cy = ay + ty * d;
      const h = w * 0.36;
      ctx.moveTo(cx + nx * h - tx * w * 0.22, cy + ny * h - ty * w * 0.22);
      ctx.lineTo(cx - nx * h + tx * w * 0.22, cy - ny * h + ty * w * 0.22);
    }
    carry = (carry - len) % step;
    if (carry < 0) carry += step;
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // блик сверху
  ctx.save();
  ctx.translate(-w * 0.1, -w * 0.17);
  ctx.strokeStyle = wool.light;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = w * 0.2;
  strokePath(ctx, pts);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Фон и доска (кэшируются) ----------

let bgCache = null;
function background(W, H) {
  if (bgCache && bgCache.W === W && bgCache.H === H) return bgCache.c;
  const { c, g } = offscreen(W, H);
  const lg = g.createLinearGradient(0, 0, 0, H);
  lg.addColorStop(0, C.bgTop);
  lg.addColorStop(1, C.bgBottom);
  g.fillStyle = lg;
  g.fillRect(0, 0, W, H);
  // вязаный узор «косичкой» еле заметно
  g.strokeStyle = C.knit;
  g.lineWidth = 1.4;
  g.lineCap = 'round';
  const sx = 18;
  const sy = 14;
  for (let y = 6; y < H; y += sy) {
    for (let x = (Math.floor(y / sy) % 2) * (sx / 2); x < W + sx; x += sx) {
      g.beginPath();
      g.moveTo(x - 4, y - 3);
      g.lineTo(x, y + 3);
      g.lineTo(x + 4, y - 3);
      g.stroke();
    }
  }
  const rg = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.8);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(1, C.vignette);
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
  bgCache = { W, H, c };
  return c;
}

function drawPeg(g, x, y, r) {
  g.fillStyle = C.pegShadow;
  g.beginPath();
  g.ellipse(x + r * 0.25, y + r * 0.45, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
  g.fill();
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, C.pegLight);
  grd.addColorStop(0.55, C.pegMid);
  grd.addColorStop(1, C.pegDark);
  g.fillStyle = grd;
  g.strokeStyle = C.pegRim;
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath();
  g.arc(x - r * 0.35, y - r * 0.38, r * 0.22, 0, Math.PI * 2);
  g.fill();
}

let boardCache = null;
function board(L, level) {
  const key = [L.W, L.H, level.n, level.cols, level.rows].join(':');
  if (boardCache && boardCache.key === key) return boardCache;
  const f = CFG.boardFrame;
  const pad = 30;
  const x0 = L.bx - f - pad;
  const y0 = L.by - f - pad;
  const w = L.bw + (f + pad) * 2;
  const h = L.bh + (f + pad) * 2;
  const { c, g } = offscreen(w, h);
  g.translate(-x0, -y0);
  const fx = L.bx - f;
  const fy = L.by - f;
  const fw = L.bw + f * 2;
  const fh = L.bh + f * 2;
  // тень доски
  g.save();
  g.shadowColor = C.boardShadow;
  g.shadowBlur = 22;
  g.shadowOffsetY = 10;
  g.fillStyle = C.frameDark;
  rrect(g, fx, fy, fw, fh, 20);
  g.fill();
  g.restore();
  // рамка
  const fg = g.createLinearGradient(0, fy, 0, fy + fh);
  fg.addColorStop(0, C.frameLight);
  fg.addColorStop(1, C.frameDark);
  g.fillStyle = fg;
  rrect(g, fx, fy, fw, fh, 20);
  g.fill();
  // панель
  const pg = g.createLinearGradient(L.bx, L.by, L.bx + L.bw, L.by + L.bh);
  pg.addColorStop(0, C.boardLight);
  pg.addColorStop(1, C.board);
  g.fillStyle = pg;
  rrect(g, L.bx, L.by, L.bw, L.bh, 13);
  g.fill();
  // волокна дерева
  g.save();
  rrect(g, L.bx, L.by, L.bw, L.bh, 13);
  g.clip();
  const rng = makeRng(level.n * 31 + 7);
  for (let i = 0; i < 26; i++) {
    const y = L.by + rng() * L.bh;
    const amp = 2 + rng() * 6;
    g.strokeStyle = rng() < 0.5 ? C.grain : C.grainLight;
    g.globalAlpha = 0.35 + rng() * 0.45;
    g.lineWidth = 0.8 + rng() * 1.6;
    g.beginPath();
    g.moveTo(L.bx - 5, y);
    g.bezierCurveTo(L.bx + L.bw * 0.3, y - amp, L.bx + L.bw * 0.65, y + amp, L.bx + L.bw + 5, y + (rng() - 0.5) * 6);
    g.stroke();
  }
  // пара сучков
  for (let i = 0; i < 2; i++) {
    const kx = L.bx + L.bw * (0.2 + rng() * 0.6);
    const ky = L.by + L.bh * (0.15 + rng() * 0.7);
    g.globalAlpha = 0.5;
    g.strokeStyle = C.grain;
    for (let k = 0; k < 3; k++) {
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(kx, ky, 9 + k * 5, 3.5 + k * 2.5, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  // внутренняя тень у верхнего края панели
  const ig = g.createLinearGradient(0, L.by, 0, L.by + 18);
  ig.addColorStop(0, C.innerShadow);
  ig.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ig;
  g.fillRect(L.bx, L.by, L.bw, 18);
  g.restore();
  // гвоздики
  const r = Math.max(4, L.ropeW * 0.4);
  for (let cc = 0; cc < level.cols; cc++) {
    for (let rr = 0; rr < level.rows; rr++) {
      const [x, y] = L.peg(cc, rr);
      drawPeg(g, x, y, r);
    }
  }
  boardCache = { key, c, x: x0, y: y0, w, h, pegR: r };
  return boardCache;
}

// ---------- Катушки, клубки, кнопки ----------

function cylinderGradient(ctx, x, w, wool) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, wool.dark);
  g.addColorStop(0.35, wool.main);
  g.addColorStop(0.55, wool.light);
  g.addColorStop(0.75, wool.main);
  g.addColorStop(1, wool.dark);
  return g;
}

function drawSpool(ctx, s, amount, spin) {
  const wool = CFG.wool[s.color];
  const fw = 54;
  const fh = 10;
  const coreH = 46;
  const top = s.y - coreH / 2;
  // тень
  ctx.fillStyle = C.spoolShadow;
  ctx.beginPath();
  ctx.ellipse(s.x + 2, top + coreH + fh + 1, fw * 0.46, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // сердечник
  const cg = ctx.createLinearGradient(s.x - 10, 0, s.x + 10, 0);
  cg.addColorStop(0, C.spoolWoodDark);
  cg.addColorStop(0.5, C.spoolCore);
  cg.addColorStop(1, C.spoolWoodDark);
  ctx.fillStyle = cg;
  ctx.fillRect(s.x - 10, top, 20, coreH);
  // нитка: даже пустая катушка обмотана тонким слоем, чтобы был виден цвет
  const tw = 24 + Math.min(1, amount) * 22;
  ctx.fillStyle = cylinderGradient(ctx, s.x, tw, wool);
  rrect(ctx, s.x - tw / 2, top + 2, tw, coreH - 4, 6);
  ctx.fill();
  ctx.save();
  rrect(ctx, s.x - tw / 2, top + 2, tw, coreH - 4, 6);
  ctx.clip();
  ctx.strokeStyle = wool.dark;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.3;
  const step = 4.5;
  const off = (spin * 3) % step;
  for (let y = top - 4 + off; y < top + coreH + 4; y += step) {
    ctx.beginPath();
    ctx.moveTo(s.x - tw / 2, y);
    ctx.lineTo(s.x + tw / 2, y + 3);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // щёчки
  for (const fy of [top - fh, top + coreH]) {
    const g = ctx.createLinearGradient(0, fy, 0, fy + fh);
    g.addColorStop(0, C.spoolWoodLight);
    g.addColorStop(1, C.spoolWood);
    ctx.fillStyle = g;
    ctx.strokeStyle = C.spoolWoodDark;
    ctx.lineWidth = 1;
    rrect(ctx, s.x - fw / 2, fy, fw, fh, 4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCoil(ctx, x, y, colorIdx, r = 12) {
  const wool = CFG.wool[colorIdx];
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, wool.light);
  g.addColorStop(0.5, wool.main);
  g.addColorStop(1, wool.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = wool.dark;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.3;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.ellipse(x + k * r * 0.18, y, r * 0.35, r * 1.1, 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = wool.light;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.0, r * 0.3, -0.4, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawWell(ctx, x, y, r, danger) {
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.2, x, y, r);
  g.addColorStop(0, C.wellDeep);
  g.addColorStop(1, C.well);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = danger ? C.danger : C.wellRim;
  ctx.lineWidth = danger ? 2.5 : 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

function roundButton(ctx, x, y, r, pressed) {
  ctx.fillStyle = C.btnShadow;
  ctx.beginPath();
  ctx.arc(x, y + 3, r, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, C.btnTop);
  g.addColorStop(1, C.btnBottom);
  ctx.fillStyle = g;
  ctx.strokeStyle = C.btnRim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y + (pressed ? 2 : 0), r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function icon(ctx, key, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = C.icon;
  ctx.fillStyle = C.icon;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (key === 'undo') {
    ctx.beginPath();
    ctx.arc(1, 2, 8, Math.PI * 1.05, Math.PI * 2.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-7, 3);
    ctx.lineTo(1, -1);
    ctx.stroke();
  } else if (key === 'slot') {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, 2, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(8, 0);
    ctx.moveTo(3, -5);
    ctx.lineTo(13, -5);
    ctx.stroke();
  } else if (key === 'scissors') {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-6, 7, 4.2, 0, Math.PI * 2);
    ctx.moveTo(10.2, 7);
    ctx.arc(6, 7, 4.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-3.5, 3.5);
    ctx.lineTo(7, -11);
    ctx.moveTo(3.5, 3.5);
    ctx.lineTo(-7, -11);
    ctx.stroke();
  } else if (key === 'restart') {
    ctx.beginPath();
    ctx.arc(0, 0, 8, -Math.PI * 0.35, Math.PI * 1.45);
    ctx.stroke();
    const ax = 8 * Math.cos(-Math.PI * 0.35);
    const ay = 8 * Math.sin(-Math.PI * 0.35);
    ctx.beginPath();
    ctx.moveTo(ax - 5.5, ay - 1.5);
    ctx.lineTo(ax, ay);
    ctx.lineTo(ax + 1, ay - 5.5);
    ctx.stroke();
  }
  ctx.restore();
}

function badge(ctx, x, y, text, color) {
  ctx.font = `700 12px ${FONT}`;
  const w = Math.max(20, ctx.measureText(text).width + 10);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#FFF7EA';
  ctx.lineWidth = 2;
  rrect(ctx, x - w / 2, y - 10, w, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}

const BOOSTER_LABEL = { undo: 'Отмена', slot: '+1 место', scissors: 'Ножницы' };

function drawBoosters(ctx, S, L, now) {
  for (const b of L.boosters) {
    const count = S.inv[b.key];
    const enabled = S.boosterEnabled(b.key);
    const active = b.key === 'scissors' && S.cutMode;
    ctx.globalAlpha = enabled || active ? 1 : 0.45;
    if (active) {
      const p = 0.5 + 0.5 * Math.sin(now / 160);
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 3 + p * 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 6 + p * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    roundButton(ctx, b.x, b.y, b.r, active);
    icon(ctx, b.key, b.x, b.y + (active ? 2 : 0), 1.05);
    badge(ctx, b.x + b.r * 0.78, b.y - b.r * 0.78, String(count), count > 0 ? C.badge : C.badgeEmpty);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.textSoft;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(BOOSTER_LABEL[b.key], b.x, b.y + b.r + 15);
  }
}

// ---------- Частицы (пух шерсти, конфетти) ----------

function drawParticles(ctx, S, now) {
  S.fx = S.fx.filter((p) => now - p.t0 < p.life);
  for (const p of S.fx) {
    const t = (now - p.t0) / 1000;
    const k = (now - p.t0) / p.life;
    const x = p.x + p.vx * t;
    const y = p.y + p.vy * t + 0.5 * p.g * t * t;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot + t * p.spin);
      ctx.fillRect(-p.r, -p.r * 0.35, p.r * 2, p.r * 0.7);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, p.r * (1 + k * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Оверлеи ----------

function card(ctx, L, alpha, top, h) {
  ctx.globalAlpha = alpha * 0.6;
  ctx.fillStyle = C.overlay;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.globalAlpha = alpha;
  const w = Math.min(320, L.W - 36);
  const x = (L.W - w) / 2;
  const dy = (1 - easeBack(alpha)) * 30;
  ctx.save();
  ctx.translate(0, dy);
  ctx.shadowColor = C.boardShadow;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = C.card;
  rrect(ctx, x, top, w, h, 22);
  ctx.fill();
  ctx.restore();
  return dy;
}

function drawWin(ctx, S, L, now) {
  const a = Math.max(0, Math.min(1, (now - S.endAt) / 320));
  const top = L.H / 2 - 110;
  const dy = card(ctx, L, a, top, 200);
  ctx.save();
  ctx.translate(0, dy);
  // три клубка
  CFG.wool.slice(0, 3).forEach((w, i) => drawCoil(ctx, L.W / 2 + (i - 1) * 34, top + 44 + (i === 1 ? -6 : 0), [0, 2, 1][i], 14));
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText('Распутано!', L.W / 2, top + 100);
  ctx.fillStyle = C.textSoft;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('Уровень ' + S.level.n + ' пройден', L.W / 2, top + 132);
  ctx.fillStyle = C.accent;
  ctx.font = `700 16px ${FONT}`;
  ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(now / 300));
  ctx.fillText('Тапни, чтобы продолжить', L.W / 2, top + 170);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawLose(ctx, S, L, now) {
  const a = Math.max(0, Math.min(1, (now - S.endAt) / 320));
  const top = L.loseButtons[0].y - 112;
  const dy = card(ctx, L, a, top, 112 + 3 * 58 + 10);
  ctx.save();
  ctx.translate(0, dy);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText('Узел затянулся', L.W / 2, top + 44);
  ctx.fillStyle = C.textSoft;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Свободные верёвки некуда положить', L.W / 2, top + 76);
  const labels = {
    undo: 'Отменить ход',
    slot: '+1 место в буфере',
    restart: 'Начать заново',
  };
  for (const b of L.loseButtons) {
    const enabled = b.key === 'restart' || S.boosterEnabled(b.key);
    ctx.globalAlpha = a * (enabled ? 1 : 0.45);
    const primary = b.key !== 'restart';
    ctx.fillStyle = C.btnShadow;
    rrect(ctx, b.x, b.y + 3, b.w, b.h, 14);
    ctx.fill();
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    g.addColorStop(0, primary ? C.primaryTop : C.btnTop);
    g.addColorStop(1, primary ? C.primaryBottom : C.btnBottom);
    ctx.fillStyle = g;
    rrect(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    ctx.fillStyle = primary ? '#FFFFFF' : C.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(labels[b.key], b.x + b.w / 2 - (primary ? 10 : 0), b.y + b.h / 2);
    if (primary) badge(ctx, b.x + b.w - 26, b.y + b.h / 2, String(S.inv[b.key]), S.inv[b.key] > 0 ? C.badge : C.badgeEmpty);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Кадр ----------

export function draw(ctx, S, L, now) {
  const { level, bank } = S;
  ctx.drawImage(background(L.W, L.H), 0, 0, L.W, L.H);

  // HUD: плашка уровня, подсказка ножниц, рестарт
  ctx.font = `800 17px ${FONT}`;
  const label = 'Уровень ' + level.n;
  const lw = ctx.measureText(label).width + 28;
  ctx.fillStyle = C.btnShadow;
  rrect(ctx, 14, CFG.hudH / 2 - 13, lw, 34, 17);
  ctx.fill();
  const pg = ctx.createLinearGradient(0, CFG.hudH / 2 - 16, 0, CFG.hudH / 2 + 18);
  pg.addColorStop(0, C.frameLight);
  pg.addColorStop(1, C.frameDark);
  ctx.fillStyle = pg;
  rrect(ctx, 14, CFG.hudH / 2 - 16, lw, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#FFF7EA';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 28, CFG.hudH / 2 + 1);
  roundButton(ctx, L.restart.x, L.restart.y, L.restart.r, false);
  icon(ctx, 'restart', L.restart.x, L.restart.y, 0.95);
  if (S.cutMode) {
    ctx.font = `700 14px ${FONT}`;
    const t = 'Выбери верёвку';
    const tw = ctx.measureText(t).width + 24;
    const cx = (14 + lw + L.restart.x - L.restart.r) / 2;
    ctx.fillStyle = C.accent;
    rrect(ctx, cx - tw / 2, CFG.hudH / 2 - 11, tw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(t, cx, CFG.hudH / 2 + 2);
  }

  // Катушки
  L.slots.forEach((pos, i) => {
    const sp = bank.slots[i];
    if (!sp) return;
    let dy = 0;
    let alpha = 1;
    let sc = 1;
    const anim = S.slotAnim[i];
    if (anim) {
      const t = Math.min(1, (now - anim.start) / (anim.kind === 'leave' ? CFG.spoolLeaveMs : CFG.spoolEnterMs));
      if (anim.kind === 'leave') {
        dy = -46 * easeOut(t);
        alpha = 1 - t;
        sc = 1 + 0.15 * Math.sin(t * Math.PI);
      } else {
        dy = -40 * (1 - easeBack(t));
        alpha = Math.min(1, t * 1.5);
      }
    }
    let partial = 0;
    for (const f of S.flyers) if (f.dest.spoolId === sp.id && f.total) partial += f.wound / f.total;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pos.x, pos.y + dy);
    ctx.scale(sc, sc);
    ctx.translate(-pos.x, -pos.y);
    drawSpool(ctx, { x: pos.x, y: pos.y, color: sp.color }, (sp.filled + partial) / 3, S.spin[i] || 0);
    ctx.restore();
    // точки заполнения 3 шт.
    ctx.globalAlpha = alpha;
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k < sp.filled ? CFG.wool[sp.color].main : C.dotEmpty;
      ctx.beginPath();
      ctx.arc(pos.x + (k - 1) * 12, pos.y + dy + 47, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  const left = bank.queue.length - bank.qi;
  if (left > 0) {
    ctx.fillStyle = C.textSoft;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ещё ' + left, L.queueLabel.x, L.queueLabel.y);
  }

  // Буфер
  const flashing = S.bufferFlash !== undefined && now - S.bufferFlash < CFG.highlightMs;
  const flashOn = flashing && Math.sin(((now - S.bufferFlash) / CFG.highlightMs) * Math.PI * 4) > 0;
  L.buffer.forEach((pos, i) => {
    drawWell(ctx, pos.x, pos.y, CFG.bufferSlotR, flashOn);
    const it = bank.buffer[i];
    if (it && it.arrived) drawCoil(ctx, pos.x, pos.y, it.color, 13);
  });

  // Доска из кэша
  const B = board(L, level);
  ctx.drawImage(B.c, B.x, B.y, B.w, B.h);

  // Верёвки снизу вверх
  const ropes = [...level.ropes].sort((a, b) => a.z - b.z);
  for (const rope of ropes) {
    if (S.removed.has(rope.id)) continue;
    let pts = ropePixels(rope, L);
    const sh = S.shakes.get(rope.id);
    if (sh !== undefined) {
      const t = (now - sh) / CFG.shakeMs;
      if (t < 1) {
        const off = Math.sin(t * Math.PI * 6) * CFG.shakeAmp * (1 - t);
        pts = pts.map(([x, y]) => [x + off, y]);
      } else S.shakes.delete(rope.id);
    }
    let glow = 0;
    const hl = S.highlights.get(rope.id);
    if (hl !== undefined) {
      const t = (now - hl) / CFG.highlightMs;
      if (t < 1) glow = 0.5 + 0.5 * Math.sin(t * Math.PI * 4);
      else S.highlights.delete(rope.id);
    }
    drawRope(ctx, pts, rope.color, L.ropeW, { glow });
    // шляпки гвоздиков поверх своей верёвки
    for (const p of pts) drawPeg(ctx, p[0], p[1], B.pegR);
  }

  // Летящие верёвки и клубки
  for (const f of S.flyers) {
    if (f.ps.length < 2) continue;
    drawRope(ctx, f.ps.map((p) => [p.x, p.y]), f.color, L.ropeW);
  }
  for (const c of S.coils) {
    const t = easeOut(Math.max(0, Math.min(1, (now - c.start) / CFG.coilFlyMs)));
    const x = c.from.x + (c.to.x - c.from.x) * t;
    const y = c.from.y + (c.to.y - c.from.y) * t - Math.sin(t * Math.PI) * 34;
    drawCoil(ctx, x, y, c.color, 13 * (1 - 0.25 * t));
  }
  drawParticles(ctx, S, now);

  drawBoosters(ctx, S, L, now);

  if (S.won) drawWin(ctx, S, L, now);
  if (S.lost) drawLose(ctx, S, L, now);
}
