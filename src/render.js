// Рисование и геометрия экрана.
import { CFG } from './config.js';
import { makeRng, ropePath } from './level.js';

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
  const U = CFG.ui;
  const hudY = CFG.hudH / 2 + 4;
  // верх: настройки и рестарт слева, уровень по центру, монеты справа
  const gearBtn = { x: 14 + U.hudBtnR, y: hudY, r: U.hudBtnR };
  const restart = { x: gearBtn.x + U.hudBtnR * 2 + 8, y: hudY, r: U.hudBtnR };
  const coinsBtn = { x: W - 14 - U.coinsW, y: hudY - 17, w: U.coinsW, h: 34 };
  // выпадающее окно настроек под шестерёнкой
  const sp = { x: 14, y: hudY + U.hudBtnR + 12, w: U.settingsW, h: 112 };
  sp.rows = [
    { key: 'sound', x: sp.x + 10, y: sp.y + 10, w: sp.w - 20, h: 44 },
    { key: 'vibro', x: sp.x + 10, y: sp.y + 58, w: sp.w - 20, h: 44 },
  ];
  // полка с катушками: слева ходы, справа очередь
  const shelf = { x: 12, y: CFG.hudH + 4, w: W - 24, h: CFG.spoolAreaH - 8 };
  const movesCard = { x: shelf.x + 8, y: shelf.y + 10, w: U.sideCardW, h: shelf.h - 20 };
  const queueCard = { x: shelf.x + shelf.w - 8 - U.sideCardW, y: movesCard.y, w: U.sideCardW, h: movesCard.h };
  const trayW = level.bufferCap * CFG.bufferGap + 12;
  const tray = { x: W / 2 - trayW / 2, y: bufY - CFG.bufferSlotR - 7, w: trayW, h: CFG.bufferSlotR * 2 + 14 };
  const barY = Math.min(H - CFG.boosterBarH / 2 - 6, by + bh + frame + CFG.boosterBarH / 2 + 2);
  const boosters = ['undo', 'slot', 'scissors'].map((key, i) => ({
    key,
    x: W / 2 + (i - 1) * CFG.boosterGap,
    y: barY - 8,
    r: CFG.boosterR,
  }));
  const dockW = Math.min(W - 24, CFG.boosterGap * 3 + 12);
  const dock = { x: W / 2 - dockW / 2, y: barY - 8 - CFG.boosterR - 12, w: dockW, h: CFG.boosterR * 2 + 46 };
  return { W, H, cell, bx, by, bw, bh, ropeW, peg, slots, buffer, restart, gearBtn, settingsPanel: sp, coinsBtn, boosters, shelf, movesCard, queueCard, tray, dock };
}

// Кривая верёвки в пикселях (та же, по которой считаются пересечения)
export function ropePixels(rope, layout) {
  return ropePath(rope).map(([c, r]) => layout.peg(c, r));
}

// Гвоздики верёвки в пикселях
export function ropePegs(rope, layout) {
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

// Смешать два цвета #RRGGBB
function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return 'rgb(' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',') + ')';
}

// Полосы «трубки» от края к середине: тёмный край → основной → светлая середина
function tubeBands(wool) {
  return [
    [1.0, wool.dark],
    [0.82, wool.main],
    [0.56, mix(wool.main, wool.light, 0.45)],
    [0.3, wool.light],
  ];
}

// Объёмная верёвка-трубка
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
  // мягкая тень на то, что ниже
  ctx.save();
  ctx.strokeStyle = C.shadow;
  ctx.translate(w * 0.12, w * 0.42);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = w * 1.3;
  strokePath(ctx, pts);
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = w * 0.95;
  strokePath(ctx, pts);
  ctx.restore();
  ctx.globalAlpha = 1;
  // тело-трубка
  for (const [k, c] of tubeBands(wool)) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w * k;
    strokePath(ctx, pts);
  }
  // еле заметная скрутка нитей
  ctx.strokeStyle = wool.dark;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = Math.max(1, w * 0.1);
  ctx.beginPath();
  const step = w * 0.55;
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
      const h = w * 0.4;
      ctx.moveTo(cx + nx * h - tx * w * 0.2, cy + ny * h - ty * w * 0.2);
      ctx.lineTo(cx - nx * h + tx * w * 0.2, cy - ny * h + ty * w * 0.2);
    }
    carry = (carry - len) % step;
    if (carry < 0) carry += step;
  }
  ctx.stroke();
  // блик
  ctx.save();
  ctx.translate(-w * 0.07, -w * 0.15);
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = w * 0.12;
  strokePath(ctx, pts);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Фон и доска (кэшируются) ----------

let bgCache = null;
export function background(W, H) {
  if (bgCache && bgCache.W === W && bgCache.H === H) return bgCache.c;
  const { c, g } = offscreen(W, H);
  const lg = g.createLinearGradient(0, 0, W * 0.3, H);
  lg.addColorStop(0, C.bgTop);
  lg.addColorStop(1, C.bgBottom);
  g.fillStyle = lg;
  g.fillRect(0, 0, W, H);
  // мягкие «пузыри» света
  const rng = makeRng(42);
  for (let i = 0; i < 9; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 40 + rng() * 110;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, C.bubble);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // редкие диагональные полоски
  g.save();
  g.globalAlpha = 0.06;
  g.strokeStyle = '#FFFFFF';
  g.lineWidth = 14;
  for (let x = -H; x < W; x += 46) {
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + H, 0);
    g.stroke();
  }
  g.restore();
  bgCache = { W, H, c };
  return c;
}

// Пустая лунка на доске
export function drawHole(g, x, y, r) {
  g.fillStyle = C.socketRim;
  g.beginPath();
  g.arc(x, y + 1.5, r, 0, Math.PI * 2);
  g.fill();
  const hg = g.createLinearGradient(0, y - r, 0, y + r);
  hg.addColorStop(0, C.socketDeep);
  hg.addColorStop(1, C.socket);
  g.fillStyle = hg;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = C.hole;
  g.beginPath();
  g.arc(x, y, r * 0.22, 0, Math.PI * 2);
  g.fill();
}

// Конец верёвки: петля цвета верёвки вокруг тёмного гвоздика. w — толщина верёвки
export function drawCap(ctx, x, y, w, colorIdx) {
  const wool = CFG.wool[colorIdx];
  const ringW = w * 0.62;
  const rc = w * 0.6;
  ctx.fillStyle = C.pegShadow;
  ctx.beginPath();
  ctx.arc(x + w * 0.1, y + w * 0.32, rc + ringW / 2, 0, Math.PI * 2);
  ctx.fill();
  // гвоздик внутри петли
  const pr = rc - ringW * 0.32;
  const pg = ctx.createRadialGradient(x - pr * 0.3, y - pr * 0.35, pr * 0.1, x, y, pr);
  pg.addColorStop(0, C.nailLight);
  pg.addColorStop(1, C.nailDark);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(x, y, pr, 0, Math.PI * 2);
  ctx.fill();
  // петля-трубка
  for (const [k, c] of tubeBands(wool)) {
    ctx.strokeStyle = c;
    ctx.lineWidth = ringW * k;
    ctx.beginPath();
    ctx.arc(x, y, rc, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = ringW * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, rc - ringW * 0.08, Math.PI * 1.1, Math.PI * 1.55);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // блик на гвоздике
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(x - pr * 0.3, y - pr * 0.35, pr * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

let boardCache = null;
export function board(L, level) {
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
  // «толщина» доски снизу и тень
  g.save();
  g.shadowColor = C.boardShadow;
  g.shadowBlur = 26;
  g.shadowOffsetY = 12;
  g.fillStyle = C.boardSide;
  rrect(g, fx, fy + 6, fw, fh, 26);
  g.fill();
  g.restore();
  // лицевая сторона
  const fg = g.createLinearGradient(0, fy, 0, fy + fh);
  fg.addColorStop(0, C.boardTop);
  fg.addColorStop(1, C.board);
  g.fillStyle = fg;
  rrect(g, fx, fy, fw, fh, 26);
  g.fill();
  // светлая кромка
  g.strokeStyle = C.boardEdgeLight;
  g.lineWidth = 2;
  rrect(g, fx + 1.5, fy + 1.5, fw - 3, fh - 3, 25);
  g.stroke();
  // отверстия
  const r = Math.max(5, L.cell * CFG.socketK);
  for (let cc = 0; cc < level.cols; cc++) {
    for (let rr = 0; rr < level.rows; rr++) {
      const [x, y] = L.peg(cc, rr);
      drawHole(g, x, y, r);
    }
  }
  boardCache = { key, c, x: x0, y: y0, w, h };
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

function roundButton(ctx, x, y, r, pressed, col = null) {
  ctx.fillStyle = col ? col[2] : C.btnShadow;
  ctx.beginPath();
  ctx.arc(x, y + 4, r, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, col ? col[0] : C.btnTop);
  g.addColorStop(1, col ? col[1] : C.btnBottom);
  ctx.fillStyle = g;
  ctx.strokeStyle = col ? 'rgba(255,255,255,0.6)' : C.btnRim;
  ctx.lineWidth = col ? 2 : 1.5;
  ctx.beginPath();
  ctx.arc(x, y + (pressed ? 2 : 0), r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function icon(ctx, key, x, y, s = 1, color = C.icon) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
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
  } else if (key === 'sound' || key === 'mute') {
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(-5, -3);
    ctx.lineTo(0, -8);
    ctx.lineTo(0, 8);
    ctx.lineTo(-5, 3);
    ctx.lineTo(-9, 3);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    if (key === 'sound') {
      ctx.beginPath();
      ctx.arc(1, 0, 5, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1, 0, 9, -0.9, 0.9);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(4, -4);
      ctx.lineTo(11, 4);
      ctx.moveTo(11, -4);
      ctx.lineTo(4, 4);
      ctx.stroke();
    }
  } else if (key === 'vibro' || key === 'novibro') {
    ctx.lineWidth = 2;
    rrect(ctx, -4.5, -8, 9, 16, 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-8, 4);
    ctx.moveTo(8, -4);
    ctx.lineTo(8, 4);
    ctx.stroke();
    if (key === 'novibro') {
      ctx.strokeStyle = C.danger;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, 10);
      ctx.lineTo(10, -10);
      ctx.stroke();
    }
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
  if (!S.recording) panel(ctx, L.dock, C.dock, C.shelfRim, 26, false);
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
    roundButton(ctx, b.x, b.y, b.r, active, C.boosterColors[b.key]);
    icon(ctx, b.key, b.x, b.y + (active ? 2 : 0), 1.1, '#FFFFFF');
    ctx.globalAlpha = 1;
    // пусто — зелёный «+»: тап откроет магазин
    if (count > 0) badge(ctx, b.x + b.r * 0.78, b.y - b.r * 0.78, String(count), C.badge);
    else badge(ctx, b.x + b.r * 0.78, b.y - b.r * 0.78, '+', C.toggleOn);
    ctx.fillStyle = enabled || active ? C.text : C.textSoft;
    ctx.font = `800 12px ${FONT}`;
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
    if (p.kind === 'ring') {
      // след пальца (для ролика)
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(x, y, p.r + k * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(x, y, p.r * (1 - k * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'confetti') {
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

// Кнопки карточек победы/проигрыша — общая раскладка для рисования и попаданий
export function cardButtons(L, keys, top) {
  const w = Math.min(260, L.W - 70);
  return keys.map((key, i) => ({ key, x: L.W / 2 - w / 2, y: top + i * 58, w, h: 48 }));
}
export const winButtonsTop = (L) => L.H / 2 + 30;
export const loseButtonsTop = (L) => L.H / 2 - 50;

function drawCoin(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, C.coinLight);
  g.addColorStop(0.6, C.coin);
  g.addColorStop(1, C.coinDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.coinDark;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.38, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

// Обрезать текст многоточием по ширине
function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

function playIcon(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  rrect(ctx, x - s, y - s * 0.72, s * 2, s * 1.44, s * 0.35);
  ctx.fill();
  ctx.fillStyle = C.primaryBottom;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.42);
  ctx.lineTo(x + s * 0.48, y);
  ctx.lineTo(x - s * 0.3, y + s * 0.42);
  ctx.closePath();
  ctx.fill();
}

// Кнопка-плашка: primary — оранжевая; ad — с иконкой «смотреть»; coins — цена в монетах
function pillButton(ctx, b, label, { primary = false, ad = false, enabled = true, badgeText = null, coins = null } = {}) {
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * (enabled ? 1 : 0.45);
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
  ctx.font = `700 ${b.h < 40 ? 14 : 16}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cx = b.x + b.w / 2;
  if (ad) {
    const lw = ctx.measureText(label).width;
    const total = 22 + 8 + lw;
    const ix = b.x + (b.w - total) / 2 + 11;
    playIcon(ctx, ix, b.y + b.h / 2, 10, primary ? '#FFFFFF' : C.primaryTop);
    cx = ix + 11 + 8 + lw / 2;
    ctx.fillStyle = primary ? '#FFFFFF' : C.text;
  }
  if (coins !== null) {
    const tw = ctx.measureText(String(coins)).width;
    drawCoin(ctx, cx - tw / 2 - 6, b.y + b.h / 2, 8);
    ctx.fillStyle = primary ? '#FFFFFF' : C.text;
    ctx.fillText(String(coins), cx + 6, b.y + b.h / 2 + 1);
  } else {
    ctx.fillText(label, cx - (badgeText !== null ? 10 : 0), b.y + b.h / 2 + 1);
  }
  if (badgeText !== null) badge(ctx, b.x + b.w - 26, b.y + b.h / 2, badgeText, badgeText !== '0' ? C.badge : C.badgeEmpty);
  ctx.globalAlpha = a0;
}

function drawWin(ctx, S, L, now) {
  const a = Math.max(0, Math.min(1, (now - S.endAt) / 320));
  const btnTop = winButtonsTop(L);
  const top = btnTop - 196;
  const buttons = cardButtons(L, S.winKeys, btnTop);
  const dy = card(ctx, L, a, top, 196 + buttons.length * 58 + 8);
  ctx.save();
  ctx.translate(0, dy);
  CFG.wool.slice(0, 3).forEach((w, i) => drawCoil(ctx, L.W / 2 + (i - 1) * 34, top + 42 + (i === 1 ? -6 : 0), [0, 2, 1][i], 14));
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText('Распутано!', L.W / 2, top + 96);
  ctx.fillStyle = C.textSoft;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Уровень ' + S.level.n + ' пройден', L.W / 2, top + 126);
  // награда
  ctx.font = `800 24px ${FONT}`;
  const txt = '+' + S.winCoins;
  const tw = ctx.measureText(txt).width;
  drawCoin(ctx, L.W / 2 - tw / 2 - 10, top + 162, 13);
  ctx.fillStyle = C.coinDark;
  ctx.fillText(txt, L.W / 2 + 10, top + 163);
  for (const b of buttons) {
    if (b.key === 'x3') pillButton(ctx, b, 'Забрать ×' + CFG.economy.winAdMultiplier, { primary: true, ad: true });
    else pillButton(ctx, b, S.winKeys.length > 1 ? 'Забрать' : 'Дальше', { primary: S.winKeys.length === 1 });
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawLose(ctx, S, L, now) {
  const a = Math.max(0, Math.min(1, (now - S.endAt) / 320));
  const btnTop = loseButtonsTop(L);
  const top = btnTop - 112;
  const buttons = cardButtons(L, S.loseKeys, btnTop);
  const dy = card(ctx, L, a, top, 112 + buttons.length * 58 + 10);
  ctx.save();
  ctx.translate(0, dy);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText('Ходы закончились', L.W / 2, top + 44);
  ctx.fillStyle = C.textSoft;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Возьми ещё ходов или начни заново', L.W / 2, top + 76);
  for (const b of buttons) {
    if (b.key === 'adMoves') pillButton(ctx, b, '+' + CFG.untangle.adMoves + ' ходов бесплатно', { primary: true, ad: true });
    else if (b.key === 'restart') pillButton(ctx, b, 'Начать заново');
    else {
      const label = b.key === 'undo' ? 'Отменить ход' : '+1 место в буфере';
      pillButton(ctx, b, label, { primary: true, enabled: S.boosterEnabled(b.key), badgeText: String(S.inv[b.key]) });
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Монеты в шапке ----------

function drawCoinsPill(ctx, S, L) {
  const b = L.coinsBtn;
  ctx.fillStyle = C.btnShadow;
  rrect(ctx, b.x, b.y + 3, b.w, b.h, b.h / 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  rrect(ctx, b.x, b.y, b.w, b.h, b.h / 2);
  ctx.fill();
  drawCoin(ctx, b.x + 16, b.y + b.h / 2, 10);
  ctx.fillStyle = C.text;
  ctx.font = `800 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const t = S.coins > 99999 ? Math.floor(S.coins / 1000) + 'k' : String(S.coins);
  ctx.fillText(t, b.x + 31, b.y + b.h / 2 + 1);
  // «+» — открыть магазин
  ctx.fillStyle = C.accent;
  ctx.beginPath();
  ctx.arc(b.x + b.w - 14, b.y + b.h / 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w - 18.5, b.y + b.h / 2);
  ctx.lineTo(b.x + b.w - 9.5, b.y + b.h / 2);
  ctx.moveTo(b.x + b.w - 14, b.y + b.h / 2 - 4.5);
  ctx.lineTo(b.x + b.w - 14, b.y + b.h / 2 + 4.5);
  ctx.stroke();
}

// ---------- Магазин ----------

const SHOP_BOOSTER_TITLE = { undo: 'Отмена хода', slot: '+1 место в буфере', scissors: 'Ножницы' };

// Раскладка окна магазина (локальные координаты, масштаб k под высоту экрана)
export function shopLayout(L, shop) {
  const w = Math.min(380, L.W - 24);
  const rows = [];
  const heads = [];
  let y = 96;
  heads.push({ text: 'Бустеры', y });
  y += 26;
  for (const key of ['undo', 'slot', 'scissors']) {
    rows.push({ kind: 'booster', key, y, h: 52 });
    y += 58;
  }
  if (shop.freeAvailable) {
    heads.push({ text: 'Бесплатно', y });
    y += 26;
    rows.push({ kind: 'coinAd', y, h: 52 });
    y += 58;
  }
  if (shop.items.length) {
    heads.push({ text: 'Покупки', y });
    y += 26;
    for (const it of shop.items) {
      rows.push({ kind: 'product', id: it.id, y, h: 52 });
      y += 58;
    }
    rows.push({ kind: 'restore', y: y - 2, h: 30 });
    y += 32;
  }
  const h = y + 8;
  const k = Math.min(1, (L.H - 24) / h);
  for (const r of rows) Object.assign(r, { x: 12, w: w - 24 });
  return { ox: (L.W - w * k) / 2, oy: Math.max(12, (L.H - h * k) / 2), k, w, h, rows, heads, close: { x: w - 28, y: 30, r: 18 } };
}

function rowIconCircle(ctx, x, y, col) {
  ctx.fillStyle = col[2];
  ctx.beginPath();
  ctx.arc(x, y + 2, 19, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y - 19, 0, y + 19);
  g.addColorStop(0, col[0]);
  g.addColorStop(1, col[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.fill();
}

function drawShop(ctx, S, L, now) {
  const sh = shopLayout(L, S.shop);
  const a = Math.max(0, Math.min(1, (now - S.shop.openedAt) / 220));
  ctx.globalAlpha = a * 0.6;
  ctx.fillStyle = C.overlay;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.globalAlpha = a;
  ctx.save();
  ctx.translate(sh.ox, sh.oy + (1 - easeBack(a)) * 24);
  ctx.scale(sh.k, sh.k);
  ctx.save();
  ctx.shadowColor = C.boardShadow;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = C.card;
  rrect(ctx, 0, 0, sh.w, sh.h, 24);
  ctx.fill();
  ctx.restore();
  // заголовок и баланс
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('Магазин', sh.w / 2, 32);
  ctx.font = `800 22px ${FONT}`;
  const bal = String(S.coins);
  const bw = ctx.measureText(bal).width;
  drawCoin(ctx, sh.w / 2 - bw / 2 - 10, 66, 12);
  ctx.fillStyle = C.coinDark;
  ctx.fillText(bal, sh.w / 2 + 10, 67);
  roundButton(ctx, sh.close.x, sh.close.y, 16, false);
  ctx.strokeStyle = C.icon;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sh.close.x - 5, sh.close.y - 5);
  ctx.lineTo(sh.close.x + 5, sh.close.y + 5);
  ctx.moveTo(sh.close.x + 5, sh.close.y - 5);
  ctx.lineTo(sh.close.x - 5, sh.close.y + 5);
  ctx.stroke();
  for (const hd of sh.heads) {
    ctx.fillStyle = C.textSoft;
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(hd.text.toUpperCase(), 18, hd.y + 10);
  }
  for (const r of sh.rows) {
    if (r.kind === 'restore') {
      ctx.fillStyle = C.textSoft;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Восстановить покупки', sh.w / 2, r.y + r.h / 2);
      continue;
    }
    ctx.fillStyle = C.rowBg;
    rrect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    const cy = r.y + r.h / 2;
    const btn = { x: r.x + r.w - 116, y: r.y + 8, w: 108, h: 36 };
    let title = '';
    let sub = '';
    if (r.kind === 'booster') {
      rowIconCircle(ctx, r.x + 30, cy, C.boosterColors[r.key]);
      icon(ctx, r.key, r.x + 30, cy, 0.8, '#FFFFFF');
      title = SHOP_BOOSTER_TITLE[r.key];
      sub = 'У тебя: ' + S.inv[r.key];
      const price = CFG.economy.prices[r.key];
      pillButton(ctx, btn, '', { primary: true, coins: price, enabled: S.coins >= price });
    } else if (r.kind === 'coinAd') {
      drawCoin(ctx, r.x + 30, cy, 17);
      title = '+' + CFG.economy.coinAdReward + ' монет';
      sub = 'Осталось сегодня: ' + S.shop.coinAdsLeft;
      pillButton(ctx, btn, 'Смотреть', { primary: true, ad: true, enabled: S.shop.coinAdsLeft > 0 });
    } else {
      const it = S.shop.items.find((p) => p.id === r.id);
      if (it.id === 'no_ads') {
        rowIconCircle(ctx, r.x + 30, cy, C.boosterColors.undo);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 13px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('AD', r.x + 30, cy + 1);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(r.x + 18, cy + 12);
        ctx.lineTo(r.x + 42, cy - 12);
        ctx.stroke();
      } else if (it.id === 'starter_pack') {
        rowIconCircle(ctx, r.x + 30, cy, C.boosterColors.scissors);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 18px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('★', r.x + 30, cy + 1);
      } else {
        const n = it.id === 'coins_small' ? 1 : it.id === 'coins_big' ? 2 : 3;
        for (let i = 0; i < n; i++) drawCoin(ctx, r.x + 30 + (i - (n - 1) / 2) * 7, cy - i * 3 + (n - 1), 14);
      }
      title = it.title;
      sub = it.desc;
      if (it.owned) pillButton(ctx, btn, 'Куплено', { enabled: false });
      else pillButton(ctx, btn, it.price || '—', { primary: true, enabled: it.available });
    }
    const textW = btn.x - (r.x + 58) - 8;
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(fitText(ctx, title, textW), r.x + 58, cy - 9);
    ctx.fillStyle = C.textSoft;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(fitText(ctx, sub, textW), r.x + 58, cy + 10);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Подсказка и реклама ----------

function drawToast(ctx, S, L, now) {
  const t = (now - S.toast.at) / CFG.toastMs;
  if (t >= 1) return;
  const alpha = Math.min(1, t * 8, (1 - t) * 5);
  ctx.globalAlpha = alpha;
  ctx.font = `700 15px ${FONT}`;
  const w = ctx.measureText(S.toast.text).width + 32;
  const y = L.boosters[0].y - L.boosters[0].r - 34;
  ctx.fillStyle = C.toast;
  rrect(ctx, L.W / 2 - w / 2, y - 18, w, 36, 18);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(S.toast.text, L.W / 2, y + 1);
  ctx.globalAlpha = 1;
}

function drawAdOverlay(ctx, S, L) {
  ctx.fillStyle = 'rgba(20, 12, 10, 0.92)';
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText('Реклама', L.W / 2, L.H / 2 - 20);
  if (S.adShowing.dev) {
    const t = Math.min(1, (performance.now() - S.adShowing.at) / CFG.ads.devAdMs);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('тестовая — только в режиме разработки', L.W / 2, L.H / 2 + 10);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    rrect(ctx, L.W / 2 - 90, L.H / 2 + 34, 180, 8, 4);
    ctx.fill();
    ctx.fillStyle = C.primaryTop;
    rrect(ctx, L.W / 2 - 90, L.H / 2 + 34, 180 * t, 8, 4);
    ctx.fill();
  }
}

// Крупная надпись поверх шапки (для ролика)
function drawCaption(ctx, L, cap, now) {
  const t = Math.min(1, (now - cap.from) / 250, (cap.to - now) / 250);
  ctx.save();
  ctx.globalAlpha = Math.max(0, t);
  ctx.font = `900 ${cap.size || 30}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = cap.y ?? CFG.hudH / 2 + 6;
  const w = ctx.measureText(cap.text).width + 40;
  const sc = 0.85 + 0.15 * easeBack(Math.min(1, (now - cap.from) / 300));
  ctx.translate(L.W / 2, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = C.btnShadow;
  rrect(ctx, -w / 2, -26 + 4, w, 52, 26);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -26, 0, 26);
  g.addColorStop(0, C.pillTop);
  g.addColorStop(1, C.pillBottom);
  ctx.fillStyle = g;
  rrect(ctx, -w / 2, -26, w, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(cap.text, 0, 2);
  ctx.restore();
}

// ---------- Плоский стиль: как мультяшная векторная картинка ----------

const flatOutline = (w) => Math.max(2, w * 0.17);

function flatPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
}

// Верёвка: чёрный контур, цветное тело, светлые косые полоски скрутки
export function drawFlatRope(ctx, pts, colorIdx, w, glow = 0) {
  const wool = CFG.wool[colorIdx];
  const o = flatOutline(w);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glow > 0) {
    ctx.globalAlpha = glow;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = w + o * 2 + 10;
    flatPath(ctx, pts);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = w + o * 2;
  flatPath(ctx, pts);
  ctx.stroke();
  ctx.strokeStyle = wool.main;
  ctx.lineWidth = w;
  flatPath(ctx, pts);
  ctx.stroke();
  // косые полоски скрутки
  ctx.strokeStyle = wool.light;
  ctx.lineWidth = Math.max(2, w * 0.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const step = w * 0.62;
  let carry = step / 2;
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
      const h = w * 0.3;
      ctx.moveTo(cx + nx * h - tx * w * 0.16, cy + ny * h - ty * w * 0.16);
      ctx.lineTo(cx - nx * h + tx * w * 0.16, cy - ny * h + ty * w * 0.16);
    }
    carry = (carry - len) % step;
    if (carry < 0) carry += step;
  }
  ctx.stroke();
}

// Шайба-гвоздик: контур, цвет, блик, тёмное отверстие
export function drawFlatPeg(ctx, x, y, R, colorIdx, w, lifted = 0) {
  const wool = CFG.wool[colorIdx];
  const o = flatOutline(w);
  ctx.fillStyle = 'rgba(90, 60, 40, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + R * 0.18 + 3 + lifted, R + o, (R + o) * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  const yy = y - lifted;
  ctx.fillStyle = C.outline;
  ctx.beginPath();
  ctx.arc(x, yy, R + o, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = wool.dark;
  ctx.beginPath();
  ctx.arc(x, yy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = wool.main;
  ctx.beginPath();
  ctx.arc(x, yy - R * 0.12, R * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(x - R * 0.42, yy - R * 0.5, R * 0.26, R * 0.13, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.puckHole;
  ctx.beginPath();
  ctx.arc(x, yy - R * 0.08, R * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlatScene(ctx, S, L, now) {
  const { level } = S;
  const f = CFG.boardFrame;
  // доска и лунки
  ctx.fillStyle = 'rgba(120, 80, 50, 0.16)';
  rrect(ctx, L.bx - f + 3, L.by - f + 6, L.bw + 2 * f, L.bh + 2 * f, 22);
  ctx.fill();
  ctx.fillStyle = C.toonBoard;
  rrect(ctx, L.bx - f, L.by - f, L.bw + 2 * f, L.bh + 2 * f, 22);
  ctx.fill();
  const R = L.cell * CFG.three.puckR;
  ctx.fillStyle = C.toonHole;
  for (let c = 0; c < level.cols; c++) {
    for (let r = 0; r < level.rows; r++) {
      const [x, y] = L.peg(c, r);
      ctx.beginPath();
      ctx.arc(x, y, R * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const dragId = S.drag ? S.drag.id : -1;
  const ropes = [...level.ropes].filter((r) => !S.removed.has(r.id) && r.id !== dragId).sort((a, b) => a.z - b.z);
  const shakeOff = (rope) => {
    const sh = S.shakes.get(rope.id);
    if (sh === undefined) return 0;
    const t = (now - sh) / CFG.shakeMs;
    if (t >= 1) {
      S.shakes.delete(rope.id);
      return 0;
    }
    return Math.sin(t * Math.PI * 6) * CFG.shakeAmp * (1 - t);
  };
  // сначала все шайбы, потом верёвки поверх (верёвка уходит в отверстие)
  for (const rope of ropes) {
    const off = shakeOff(rope);
    for (const [x, y] of ropePegs(rope, L)) drawFlatPeg(ctx, x + off, y, R, rope.color, L.ropeW);
  }
  if (S.drag) {
    const rope = level.ropes.find((r) => r.id === dragId);
    const [x, y] = L.peg(...rope.pts[1 - S.drag.end]);
    drawFlatPeg(ctx, x, y, R, rope.color, L.ropeW);
  }
  for (const rope of ropes) {
    const off = shakeOff(rope);
    let glow = 0;
    const hl = S.highlights.get(rope.id);
    if (hl !== undefined) {
      const t = (now - hl) / CFG.highlightMs;
      if (t < 1) glow = 0.5 + 0.5 * Math.sin(t * Math.PI * 4);
      else S.highlights.delete(rope.id);
    }
    if (S.waiting && S.waiting.has(rope.id)) glow = Math.max(glow, 0.35 + 0.25 * Math.sin(now / 180));
    const pts = ropePixels(rope, L).map(([x, y]) => [x + off, y]);
    drawFlatRope(ctx, pts, rope.color, L.ropeW, glow);
  }
  // верёвка в руке: от закреплённого конца к пальцу, шайба приподнята
  if (S.drag) {
    const rope = level.ropes.find((r) => r.id === dragId);
    const fixed = L.peg(...rope.pts[1 - S.drag.end]);
    const hand = [S.drag.bx, S.drag.by - 10];
    const dx = hand[0] - fixed[0];
    const dy = hand[1] - fixed[1];
    const len = Math.hypot(dx, dy) || 1;
    const sag = (rope.sags?.[0] || 0) * len;
    const pts = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const bow = Math.sin(t * Math.PI) * sag;
      pts.push([fixed[0] + dx * t + (-dy / len) * bow, fixed[1] + dy * t + (dx / len) * bow]);
    }
    drawFlatRope(ctx, pts, rope.color, L.ropeW);
    drawFlatPeg(ctx, S.drag.bx, S.drag.by, R * 1.08, rope.color, L.ropeW, 10);
  }
  for (const f of S.flyers) {
    if (f.ps.length < 2) continue;
    drawFlatRope(ctx, f.ps.map((p) => [p.x, p.y]), f.color, L.ropeW);
  }
}

// ---------- Распутывание: узлы и подсказка ----------

// Тонкие мигающие красные колечки на пересечениях — видно, где узел, и сам узел не закрыт
function drawKnots(ctx, S, L, now) {
  const pulse = 0.5 + 0.5 * Math.sin(now / 240);
  // во время перетаскивания над подходящей лункой — узлы «как будет после хода»
  const list = S.drag && S.knotsPreview ? S.knotsPreview : S.knots;
  for (const k of list) {
    if (S.drag && !S.knotsPreview && (k.a === S.drag.id || k.b === S.drag.id)) continue;
    const [px, py] = L.peg(k.x, k.y);
    const [x, y] = S.toScreen(px, py);
    const r = L.ropeW * (1.05 + 0.18 * pulse);
    ctx.globalAlpha = 0.55 + 0.4 * pulse;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = C.knot;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// Лунка под пальцем: зелёная — можно поставить, красная — нельзя
function drawDropTarget(ctx, S, L, now) {
  const [px, py] = L.peg(...S.drag.q);
  const [x, y] = S.toScreen(px, py);
  const r = L.cell * 0.44;
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = S.drag.valid ? C.dropOk : C.danger;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Рука-подсказка: какой конец тянуть и куда (первый ход решения)
function drawTutorial(ctx, S, L, now) {
  const m = S.level.solution.find((x) => !S.removed.has(x.id));
  if (!m) return;
  const rope = S.level.ropes.find((r) => r.id === m.id);
  const [fx, fy] = S.toScreen(...L.peg(...rope.pts[m.end]));
  const [tx, ty] = S.toScreen(...L.peg(...m.to));
  const T = 1800;
  const t = (now % T) / T;
  const k = t < 0.15 ? 0 : t > 0.75 ? 1 : (t - 0.15) / 0.6;
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const hx = fx + (tx - fx) * e;
  const hy = fy + (ty - fy) * e;
  // путь пунктиром и цель
  ctx.save();
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = C.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(tx, ty, L.cell * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  // «палец»
  ctx.globalAlpha = t > 0.9 ? 1 - (t - 0.9) / 0.1 : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.strokeStyle = C.text;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hx + 10, hy + 14, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.text;
  ctx.beginPath();
  ctx.arc(hx + 10, hy + 14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // подпись над доской
  const text = 'Перетащи конец верёвки на свободную лунку';
  ctx.font = `800 14px ${FONT}`;
  const w = Math.min(L.W - 24, ctx.measureText(text).width + 28);
  const cy = L.by - CFG.boardFrame - 18;
  ctx.fillStyle = C.btnShadow;
  rrect(ctx, L.W / 2 - w / 2, cy - 14 + 3, w, 30, 15);
  ctx.fill();
  ctx.fillStyle = C.accent;
  rrect(ctx, L.W / 2 - w / 2, cy - 14, w, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, L.W / 2, cy + 1);
}

// ---------- Кадр ----------

// ---------- Интерфейс: верх, полка, ходы, очередь, буфер, настройки ----------

function panel(ctx, r, fill, rim, radius, shadow = true) {
  if (shadow) {
    ctx.fillStyle = C.btnShadow;
    ctx.globalAlpha = 0.35;
    rrect(ctx, r.x, r.y + 3, r.w, r.h, radius);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = fill;
  rrect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function gearIcon(ctx, x, y, color = C.icon) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    rrect(ctx, -2.6, -10.5, 5.2, 6, 1.5);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.btnTop;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShelf(ctx, L) {
  panel(ctx, L.shelf, C.shelf, C.shelfRim, 22, false);
}

function drawHud(ctx, S, L) {
  const { level } = S;
  const y = L.restart.y;
  // уровень по центру
  ctx.font = `900 19px ${FONT}`;
  const label = 'Уровень ' + level.n;
  const lw = ctx.measureText(label).width + 34;
  const ph = 36;
  // центр между левыми кнопками и монетами, чтобы не наезжать
  const leftEdge = L.restart.x + L.restart.r + 8;
  const rightEdge = S.recording ? L.W - 14 : L.coinsBtn.x - 8;
  const cx = Math.max(leftEdge + lw / 2, Math.min(rightEdge - lw / 2, L.W / 2));
  ctx.fillStyle = C.btnShadow;
  rrect(ctx, cx - lw / 2, y - ph / 2 + 3, lw, ph, ph / 2);
  ctx.fill();
  const pg = ctx.createLinearGradient(0, y - ph / 2, 0, y + ph / 2);
  pg.addColorStop(0, C.pillTop);
  pg.addColorStop(1, C.pillBottom);
  ctx.fillStyle = pg;
  rrect(ctx, cx - lw / 2, y - ph / 2, lw, ph, ph / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, y + 1);
  // при записи ролика настройки и монеты в кадр не попадают
  if (!S.recording) {
    roundButton(ctx, L.gearBtn.x, L.gearBtn.y, L.gearBtn.r, S.settingsOpen);
    gearIcon(ctx, L.gearBtn.x, L.gearBtn.y + (S.settingsOpen ? 2 : 0));
    drawCoinsPill(ctx, S, L);
  }
  roundButton(ctx, L.restart.x, L.restart.y, L.restart.r, false);
  icon(ctx, 'restart', L.restart.x, L.restart.y, 0.95);
}

function drawMovesCard(ctx, S, L, now) {
  const r = L.movesCard;
  const low = S.movesLeft <= CFG.ui.lowMoves;
  const pulse = low ? 1 + 0.06 * Math.sin(now / 140) : 1;
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.scale(pulse, pulse);
  ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  panel(ctx, r, low ? C.danger : '#FFFFFF', low ? 'rgba(255,255,255,0.7)' : C.btnRim, 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = low ? 'rgba(255,255,255,0.9)' : C.textSoft;
  ctx.font = `800 11px ${FONT}`;
  ctx.fillText('ХОДЫ', r.x + r.w / 2, r.y + 17);
  ctx.fillStyle = low ? '#FFFFFF' : C.text;
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(String(S.movesLeft), r.x + r.w / 2, r.y + r.h / 2 + 9);
  ctx.restore();
}

function miniSpool(ctx, x, y, colorIdx) {
  const wool = CFG.wool[colorIdx];
  ctx.fillStyle = cylinderGradient(ctx, x, 16, wool);
  rrect(ctx, x - 8, y - 9, 16, 18, 3);
  ctx.fill();
  ctx.fillStyle = C.spoolWood;
  ctx.strokeStyle = C.spoolWoodDark;
  ctx.lineWidth = 1;
  for (const fy of [y - 12, y + 8]) {
    rrect(ctx, x - 11, fy, 22, 4.5, 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawQueueCard(ctx, bank, L) {
  const r = L.queueCard;
  const left = bank.queue.length - bank.qi;
  panel(ctx, r, '#FFFFFF', C.btnRim, 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.textSoft;
  ctx.font = `800 11px ${FONT}`;
  ctx.fillText('ДАЛЬШЕ', r.x + r.w / 2, r.y + 17);
  if (left > 0) {
    // следующая катушка из очереди и сколько их всего
    miniSpool(ctx, r.x + r.w / 2 - 8, r.y + r.h / 2 + 10, bank.queue[bank.qi]);
    ctx.fillStyle = C.text;
    ctx.font = `900 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('×' + left, r.x + r.w / 2 + 5, r.y + r.h / 2 + 11);
  } else {
    ctx.fillStyle = C.dropOk;
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText('✓', r.x + r.w / 2, r.y + r.h / 2 + 10);
  }
}

function drawTray(ctx, L, danger) {
  panel(ctx, L.tray, C.tray, danger ? C.danger : C.trayRim, L.tray.h / 2, false);
}

function toggle(ctx, x, y, on) {
  const w = 44;
  const h = 26;
  ctx.fillStyle = on ? C.toggleOn : C.toggleOff;
  rrect(ctx, x - w, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(on ? x - h / 2 : x - w + h / 2, y, h / 2 - 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawSettings(ctx, S, L) {
  const p = L.settingsPanel;
  panel(ctx, p, C.card, C.btnRim, 18);
  const names = { sound: 'Звук', vibro: 'Вибрация' };
  for (const row of p.rows) {
    const on = S.settings[row.key];
    ctx.fillStyle = C.rowBg;
    rrect(ctx, row.x, row.y, row.w, row.h, 12);
    ctx.fill();
    const iconKey = row.key === 'sound' ? (on ? 'sound' : 'mute') : on ? 'vibro' : 'novibro';
    icon(ctx, iconKey, row.x + 22, row.y + row.h / 2, 0.85);
    ctx.fillStyle = C.text;
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(names[row.key], row.x + 42, row.y + row.h / 2 + 1);
    toggle(ctx, row.x + row.w - 10, row.y + row.h / 2, on);
  }
}

export function draw(ctx, S, L, now) {
  const { level, bank } = S;
  // при WebGL фон, доску и верёвки рисует glrender.js под этим канвасом
  if (S.gl) ctx.clearRect(0, 0, L.W, L.H);
  else if (S.flat) {
    ctx.fillStyle = C.toonBg;
    ctx.fillRect(0, 0, L.W, L.H);
  } else ctx.drawImage(background(L.W, L.H), 0, 0, L.W, L.H);

  drawShelf(ctx, L);
  drawHud(ctx, S, L);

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
    const cap = bank.cap || 3;
    drawSpool(ctx, { x: pos.x, y: pos.y, color: sp.color }, (sp.filled + partial) / cap, S.spin[i] || 0);
    ctx.restore();
    // точки заполнения 3 шт.
    ctx.globalAlpha = alpha;
    for (let k = 0; k < cap; k++) {
      ctx.fillStyle = k < sp.filled ? CFG.wool[sp.color].main : C.dotEmpty;
      ctx.beginPath();
      ctx.arc(pos.x + (k - (cap - 1) / 2) * 12, pos.y + dy + 42, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  if (S.movesLeft !== undefined && !S.recording) drawMovesCard(ctx, S, L, now);
  drawQueueCard(ctx, bank, L);

  // Буфер
  const flashing = S.bufferFlash !== undefined && now - S.bufferFlash < CFG.highlightMs;
  const flashOn = flashing && Math.sin(((now - S.bufferFlash) / CFG.highlightMs) * Math.PI * 4) > 0;
  drawTray(ctx, L, flashOn);
  L.buffer.forEach((pos, i) => {
    drawWell(ctx, pos.x, pos.y, CFG.bufferSlotR, flashOn);
    const it = bank.buffer[i];
    if (it && it.arrived) drawCoil(ctx, pos.x, pos.y, it.color, 13);
  });

  if (S.flat) drawFlatScene(ctx, S, L, now);
  else if (!S.gl) {
    // Доска из кэша
    const B = board(L, level);
    ctx.drawImage(B.c, B.x, B.y, B.w, B.h);

    // Верёвки снизу вверх
    const ropes = [...level.ropes].sort((a, b) => a.z - b.z);
    for (const rope of ropes) {
      if (S.removed.has(rope.id)) continue;
      let pts = ropePixels(rope, L);
      let pegs = ropePegs(rope, L);
      const sh = S.shakes.get(rope.id);
      if (sh !== undefined) {
        const t = (now - sh) / CFG.shakeMs;
        if (t < 1) {
          const off = Math.sin(t * Math.PI * 6) * CFG.shakeAmp * (1 - t);
          pts = pts.map(([x, y]) => [x + off, y]);
          pegs = pegs.map(([x, y]) => [x + off, y]);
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
      // шляпки гвоздиков цвета верёвки поверх неё
      for (const p of pegs) drawCap(ctx, p[0], p[1], L.ropeW, rope.color);
    }

    // Летящие верёвки и клубки
    for (const f of S.flyers) {
      if (f.ps.length < 2) continue;
      drawRope(ctx, f.ps.map((p) => [p.x, p.y]), f.color, L.ropeW);
    }
  }
  for (const c of S.coils) {
    const t = easeOut(Math.max(0, Math.min(1, (now - c.start) / CFG.coilFlyMs)));
    const x = c.from.x + (c.to.x - c.from.x) * t;
    const y = c.from.y + (c.to.y - c.from.y) * t - Math.sin(t * Math.PI) * 34;
    drawCoil(ctx, x, y, c.color, 13 * (1 - 0.25 * t));
  }
  drawParticles(ctx, S, now);
  if (S.drag && S.drag.q) drawDropTarget(ctx, S, L, now);
  if (S.knots && !S.won) drawKnots(ctx, S, L, now);
  if (S.tutorial && !S.drag) drawTutorial(ctx, S, L, now);

  drawBoosters(ctx, S, L, now);
  if (S.settingsOpen && !S.recording) drawSettings(ctx, S, L);
  if (S.cutMode) {
    ctx.font = `700 14px ${FONT}`;
    const t = 'Выбери верёвку, чтобы разрезать';
    const tw = ctx.measureText(t).width + 26;
    const cy = L.by - CFG.boardFrame;
    ctx.fillStyle = C.btnShadow;
    rrect(ctx, L.W / 2 - tw / 2, cy - 13 + 3, tw, 28, 14);
    ctx.fill();
    ctx.fillStyle = C.accent;
    rrect(ctx, L.W / 2 - tw / 2, cy - 13, tw, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, L.W / 2, cy + 1);
  }

  if (S.caption && now >= S.caption.from && now < S.caption.to) drawCaption(ctx, L, S.caption, now);

  if (S.won) drawWin(ctx, S, L, now);
  if (S.lost) drawLose(ctx, S, L, now);
  if (S.toast) drawToast(ctx, S, L, now);
  if (S.shop.open) drawShop(ctx, S, L, now);
  if (S.adShowing) drawAdOverlay(ctx, S, L);
}
