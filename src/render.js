// Рисование и геометрия экрана.
import { CFG } from './config.js';
import { t as tr, getLang } from './i18n.js';
import { makeRng, ropePath } from './level.js';
import { chapterOf, chapterTitle, totalStars } from './progress.js';
import { specialOf } from './untangle.js';
import { formatLeft } from './economy.js';

const C = CFG.colors;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", sans-serif';

// ---------- Геометрия ----------

// Во сколько раз увеличить весь интерфейс (только широкий экран; телефон — всегда 1)
export function uiScale(W, H) {
  const w = CFG.wide;
  if (W < w.minW || W <= H * w.aspect) return 1;
  return Math.max(1, Math.min(W / w.baseW, H / w.baseH));
}

// extra.privacy — показать в настройках «Конфиденциальность» (игрокам из ЕС/UK, где Google этого требует)
export function computeLayout(W, H, level, extra = {}) {
  const Wd = CFG.wide;
  const wide = W >= Wd.minW && W > H * Wd.aspect;
  const U = CFG.ui;
  const frame = CFG.boardFrame;
  const pad = CFG.boardPad;
  const hudY = CFG.hudH / 2 + 4;
  // колонки по бокам доски (только на широком экране); одинаковой ширины — доска остаётся по центру
  const side = wide ? Math.round(Math.max(Wd.sideMin, Math.min(Wd.sideMax, W * Wd.sideK))) : 0;
  const lcx = wide ? 12 + side / 2 : W / 2; // центр левой колонки (катушки, буфер)
  const rcx = wide ? W - 12 - side / 2 : W / 2; // центр правой колонки (бустеры)

  // доска
  let cell, bx, by, bw, bh;
  if (wide) {
    const x0 = 12 + side + Wd.gap;
    const top = CFG.hudH + Wd.topGap + frame;
    const availW = W - x0 * 2;
    const availH = H - top - pad - frame;
    cell = Math.min(availW / level.cols, availH / level.rows, Wd.maxCell);
    bw = cell * level.cols;
    bh = cell * level.rows;
    bx = (W - bw) / 2;
    by = top + Math.max(0, (availH - bh) / 2);
  } else {
    const top = CFG.hudH + CFG.spoolAreaH + CFG.bufferAreaH;
    const availW = W - pad * 2;
    const availH = H - top - pad - CFG.boosterBarH;
    cell = Math.min(availW / level.cols, availH / level.rows, CFG.maxCell);
    bw = cell * level.cols;
    bh = cell * level.rows;
    bx = (W - bw) / 2;
    by = top + frame + Math.min(CFG.boardTopGap, Math.max(0, (availH - bh) / 2 - frame));
  }
  const ropeW = Math.max(CFG.ropeWidthMin, Math.min(CFG.ropeWidthMax, cell * CFG.ropeWidthK));
  const peg = (c, r) => [bx + (c + 0.5) * cell, by + (r + 0.5) * cell];

  // полка с катушками: слева ходы, справа очередь (на широком — в левой колонке, по центру высоты доски)
  const shelf = wide
    ? { x: 12, y: Math.max(CFG.hudH + 12, Math.round(by + bh / 2 - (CFG.spoolAreaH + CFG.bufferAreaH) / 2)), w: side, h: CFG.spoolAreaH - 8 }
    : { x: 12, y: CFG.hudH + 4, w: W - 24, h: CFG.spoolAreaH - 8 };
  const spoolY = wide ? shelf.y + shelf.h / 2 - 2 : CFG.hudH + CFG.spoolAreaH / 2 - 6;
  // на широком катушки сжимаются, чтобы не налезать на карточки ходов и очереди
  const spoolGap = wide ? Math.min(CFG.spoolGap, (shelf.w - 2 * (U.sideCardW + 16)) / Math.max(1, level.slots - 1 + 0.9)) : CFG.spoolGap;
  const slots = [];
  for (let i = 0; i < level.slots; i++) slots.push({ x: lcx + (i - (level.slots - 1) / 2) * spoolGap, y: spoolY });
  const movesCard = { x: shelf.x + 8, y: shelf.y + 10, w: U.sideCardW, h: shelf.h - 20 };
  const queueCard = { x: shelf.x + shelf.w - 8 - U.sideCardW, y: movesCard.y, w: U.sideCardW, h: movesCard.h };

  // буфер под полкой
  const bufY = wide ? shelf.y + shelf.h + 4 + CFG.bufferAreaH / 2 : CFG.hudH + CFG.spoolAreaH + CFG.bufferAreaH / 2 - 4;
  const bufGap = wide ? Math.min(CFG.bufferGap, (side - 24) / level.bufferCap) : CFG.bufferGap;
  const buffer = [];
  for (let i = 0; i < level.bufferCap; i++) buffer.push({ x: lcx + (i - (level.bufferCap - 1) / 2) * bufGap, y: bufY });
  const trayW = level.bufferCap * bufGap + 12;
  const tray = { x: lcx - trayW / 2, y: bufY - CFG.bufferSlotR - 7, w: trayW, h: CFG.bufferSlotR * 2 + 14 };

  // бустеры: под доской в ряд; на широком — столбиком в правой колонке
  let boosters;
  if (wide) {
    const step = CFG.boosterBarH + 4;
    const y0 = Math.max(CFG.hudH + 12 + CFG.boosterR + 6, by + bh / 2 - step);
    boosters = ['undo', 'slot', 'scissors'].map((key, i) => ({ key, x: rcx, y: y0 + i * step, r: CFG.boosterR }));
  } else {
    const barY = Math.min(H - CFG.boosterBarH / 2 - 6, by + bh + frame + CFG.boosterBarH / 2 + 2);
    boosters = ['undo', 'slot', 'scissors'].map((key, i) => ({ key, x: W / 2 + (i - 1) * CFG.boosterGap, y: barY - 8, r: CFG.boosterR }));
  }
  const toastY = wide ? H - 40 : boosters[0].y - boosters[0].r - 34;

  // верх: настройки и рестарт слева, уровень по центру, монеты справа
  const gearBtn = { x: 14 + U.hudBtnR, y: hudY, r: U.hudBtnR };
  const restart = { x: gearBtn.x + U.hudBtnR * 2 + 8, y: hudY, r: U.hudBtnR };
  const coinsBtn = { x: W - 14 - U.coinsW, y: hudY - 17, w: U.coinsW, h: 34 };
  // выпадающее окно настроек под шестерёнкой
  const keys = ['sound', 'music', 'vibro', 'lang', ...(extra.privacy ? ['privacy'] : [])];
  const sp = { x: 14, y: hudY + U.hudBtnR + 12, w: U.settingsW, h: 16 + keys.length * 48 };
  sp.rows = keys.map((key, i) => ({ key, x: sp.x + 10, y: sp.y + 10 + i * 48, w: sp.w - 20, h: 44 }));
  // вся середина шапки (плашка уровня) — открывает карту уровней
  const levelPill = { x: restart.x + restart.r + 6, y: hudY - 22, w: coinsBtn.x - 6 - (restart.x + restart.r + 6), h: 44 };
  return { W, H, wide, cell, bx, by, bw, bh, ropeW, peg, slots, buffer, restart, gearBtn, settingsPanel: sp, coinsBtn, boosters, shelf, movesCard, queueCard, tray, toastY, levelPill };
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
  const dpr = Math.max(2, window.devicePixelRatio || 1); // на широком экране интерфейс увеличен — с запасом чёткости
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

// ---------- Мультяшный набор интерфейса (тот же язык, что у верёвок и колец) ----------
// Тёмный контур, тень одной ступенькой снизу, белый блик-штрих, у кнопок — нижний край.

const UI = CFG.ui;
const TOON = C.toon;

function woolToon(i) {
  const w = CFG.wool[i];
  return { main: w.main, shade: mix(w.main, w.dark, 0.55), dark: w.dark };
}

// shape(dx, dy) строит путь формы со сдвигом; h — высота формы (для ступеньки тени)
function toon(ctx, shape, h, col, { depth = UI.depth, pressed = false, gloss = null, ink = UI.ink } = {}) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = ink;
  if (depth > 0) {
    shape(0, depth);
    ctx.fillStyle = col.dark;
    ctx.fill();
    ctx.stroke();
  }
  ctx.translate(0, pressed ? depth * 0.6 : 0);
  shape(0, 0);
  ctx.fillStyle = col.shade;
  ctx.fill();
  ctx.save();
  shape(0, 0);
  ctx.clip();
  shape(0, -Math.min(h * UI.shadeK, UI.shadeMax));
  ctx.fillStyle = col.main;
  ctx.fill();
  ctx.restore();
  if (gloss) gloss(ctx);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = ink;
  shape(0, 0);
  ctx.stroke();
  ctx.restore();
}

// Блик: короткий штрих и точка — как на кольцах
function glossArc(x, y, r) {
  return (g) => {
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = Math.max(1.6, r * 0.15);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(x, y, r * 0.64, Math.PI * 1.08, Math.PI * 1.32);
    g.stroke();
    const a = Math.PI * 1.45;
    g.beginPath();
    g.arc(x, y, r * 0.64, a, a + 0.02);
    g.stroke();
  };
}

function glossLine(x, y, w) {
  return (g) => {
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y);
    g.moveTo(x + w + 6, y);
    g.lineTo(x + w + 6.5, y);
    g.stroke();
  };
}

function toonCircle(ctx, x, y, r, col, opts = {}) {
  const shape = (dx, dy) => {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
  };
  toon(ctx, shape, r * 2, col, { gloss: glossArc(x, y, r), ...opts });
}

function toonRect(ctx, x, y, w, h, rad, col, opts = {}) {
  const shape = (dx, dy) => rrect(ctx, x + dx, y + dy, w, h, rad);
  const gx = x + Math.max(rad * 0.75, 9);
  toon(ctx, shape, h, col, { gloss: glossLine(gx, y + Math.max(5, Math.min(8, h * 0.22)), Math.min(w * 0.2, 24)), ...opts });
}

// Текст с тёмной обводкой (заголовки, надписи на цветных кнопках)
function inkText(ctx, text, x, y, fill = '#FFFFFF', w = 4) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = w;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Утопленное место (полка, лоток) — как лунки на доске: плоско, с тенью сверху
function recess(ctx, r, radius, danger = false) {
  ctx.save();
  rrect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fillStyle = C.recessEdge;
  ctx.fill();
  ctx.clip();
  rrect(ctx, r.x, r.y + 4, r.w, r.h, radius);
  ctx.fillStyle = C.recess;
  ctx.fill();
  ctx.restore();
  if (danger) {
    ctx.strokeStyle = C.danger;
    ctx.lineWidth = 2.5;
    rrect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.stroke();
  }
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
  const col = woolToon(s.color);
  const fw = 54;
  const fh = 10;
  const coreH = 46;
  const top = s.y - coreH / 2;
  // тень
  ctx.fillStyle = C.spoolShadow;
  ctx.beginPath();
  ctx.ellipse(s.x + 2, top + coreH + fh + 2, fw * 0.46, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.outline;
  // сердечник
  ctx.lineWidth = 2;
  rrect(ctx, s.x - 10, top, 20, coreH, 3);
  ctx.fillStyle = TOON.wood.shade;
  ctx.fill();
  ctx.stroke();
  // нитка: даже пустая катушка обмотана тонким слоем, чтобы был виден цвет
  const tw = 24 + Math.min(1, amount) * 22;
  const th = coreH - 4;
  const tx = s.x - tw / 2;
  const ty = top + 2;
  rrect(ctx, tx, ty, tw, th, 6);
  ctx.fillStyle = col.main;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // тень ступенькой справа
  ctx.fillStyle = col.shade;
  ctx.fillRect(s.x + tw * 0.2, ty, tw, th);
  // витки
  ctx.strokeStyle = wool.dark;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.4;
  const step = 4.5;
  const off = (spin * 3) % step;
  for (let y = top - 4 + off; y < top + coreH + 4; y += step) {
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx + tw, y + 3);
    ctx.stroke();
  }
  // блик-штрих
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const gx = tx + Math.max(6, tw * 0.22);
  ctx.beginPath();
  ctx.moveTo(gx, ty + 7);
  ctx.lineTo(gx, ty + th * 0.48);
  ctx.moveTo(gx, ty + th * 0.48 + 6);
  ctx.lineTo(gx, ty + th * 0.48 + 6.5);
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = UI.ink;
  rrect(ctx, tx, ty, tw, th, 6);
  ctx.stroke();
  ctx.restore();
  // щёчки
  for (const fy of [top - fh, top + coreH]) toonRect(ctx, s.x - fw / 2, fy, fw, fh, 4, TOON.wood, { depth: 0, gloss: false, ink: 2 });
}

function drawCoil(ctx, x, y, colorIdx, r = 12) {
  const wool = CFG.wool[colorIdx];
  const shape = (dx, dy) => {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
  };
  const gloss = glossArc(x, y, r);
  toon(ctx, shape, r * 2, woolToon(colorIdx), {
    depth: 0,
    ink: Math.min(UI.ink, r * 0.2),
    gloss: (g) => {
      // витки клубка
      g.save();
      shape(0, 0);
      g.clip();
      g.strokeStyle = wool.dark;
      g.globalAlpha = 0.55;
      g.lineWidth = 1.3;
      for (let k = -2; k <= 2; k++) {
        g.beginPath();
        g.ellipse(x + k * r * 0.2, y, r * 0.35, r * 1.1, 0.6, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
      gloss(g);
    },
  });
}

function drawWell(ctx, x, y, r, danger) {
  // как лунка на доске: плоская, с тенью сверху
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = C.recessEdge;
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  ctx.arc(x, y + r * 0.2, r, 0, Math.PI * 2);
  ctx.fillStyle = C.toonHole;
  ctx.fill();
  ctx.restore();
  if (danger) {
    ctx.strokeStyle = C.danger;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function roundButton(ctx, x, y, r, pressed, col = TOON.cream) {
  toonCircle(ctx, x, y, r, col, { pressed });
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
  if (key === 'shield') {
    // щит — конфиденциальность
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(8, -6);
    ctx.quadraticCurveTo(8, 6, 0, 11);
    ctx.quadraticCurveTo(-8, 6, -8, -6);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(-0.5, 3);
    ctx.lineTo(4, -3);
    ctx.stroke();
  } else if (key === 'undo') {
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
  } else if (key === 'music' || key === 'nomusic') {
    // нота
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-1, 6);
    ctx.lineTo(-1, -9);
    ctx.lineTo(8, -11);
    ctx.lineTo(8, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-4.5, 6.5, 4, 3.2, -0.4, 0, Math.PI * 2);
    ctx.ellipse(4.5, 4.5, 4, 3.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    if (key === 'nomusic') {
      ctx.strokeStyle = C.danger;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, 10);
      ctx.lineTo(10, -10);
      ctx.stroke();
    }
  } else if (key === 'globe') {
    // глобус: круг, экватор, меридиан
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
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

function badge(ctx, x, y, text, col) {
  ctx.font = `900 12px ${FONT}`;
  const w = Math.max(20, ctx.measureText(text).width + 10);
  toonRect(ctx, x - w / 2, y - 10, w, 20, 10, col, { depth: 0, gloss: false, ink: 2 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  inkText(ctx, text, x, y + 0.5, '#FFFFFF', 3);
}

const BOOSTER_LABEL = { undo: 'booster.undo', slot: 'booster.slot', scissors: 'booster.scissors' };

function drawBoosters(ctx, S, L, now) {
  for (const b of L.boosters) {
    const count = S.inv[b.key];
    const enabled = S.boosterEnabled(b.key);
    const active = b.key === 'scissors' && S.cutMode;
    ctx.globalAlpha = enabled || active ? 1 : 0.55;
    if (active) {
      // пунктирное кольцо вокруг — «режим ножниц»
      ctx.save();
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -now / 40;
      ctx.beginPath();
      ctx.arc(b.x, b.y + 2, b.r + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    roundButton(ctx, b.x, b.y, b.r, active, active ? TOON.orange : TOON.cream);
    icon(ctx, b.key, b.x, b.y + (active ? UI.depth * 0.6 : 0), 1.1, active ? '#FFFFFF' : C.outline);
    ctx.globalAlpha = 1;
    // пусто — зелёный «+»: тап откроет магазин
    if (count > 0) badge(ctx, b.x + b.r * 0.8, b.y - b.r * 0.75, String(count), TOON.orange);
    else badge(ctx, b.x + b.r * 0.8, b.y - b.r * 0.75, '+', TOON.green);
    ctx.fillStyle = enabled || active ? C.inkText : C.textSoft;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tr(BOOSTER_LABEL[b.key]), b.x, b.y + b.r + 17);
  }
}

// ---------- Частицы (пух шерсти, конфетти) ----------

function drawParticles(ctx, S, now) {
  S.fx = S.fx.filter((p) => now - p.t0 < p.life);
  for (const p of S.fx) {
    if (now < p.t0) continue; // ещё не вылетела (хлопушки — с задержкой)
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

function card(ctx, L, alpha, top, h, behind = null) {
  ctx.globalAlpha = alpha * 0.6;
  ctx.fillStyle = C.overlay;
  ctx.fillRect(0, 0, L.W, L.H);
  if (behind) behind(L.W / 2, top + h / 2);
  ctx.globalAlpha = alpha;
  const w = Math.min(320, L.W - 36);
  const x = (L.W - w) / 2;
  const dy = (1 - easeBack(alpha)) * 30;
  ctx.save();
  ctx.translate(0, dy);
  toonRect(ctx, x, top, w, h, 22, TOON.cream, { depth: 6, ink: 3 });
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
  const ink = Math.min(2.2, r * 0.2);
  toon(ctx, (dx, dy) => {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
  }, r * 2, TOON.coin, {
    depth: 0,
    ink,
    gloss: (g) => {
      g.strokeStyle = TOON.coin.dark;
      g.lineWidth = Math.max(1, r * 0.12);
      g.beginPath();
      g.arc(x, y, r * 0.6, 0, Math.PI * 2);
      g.stroke();
      glossArc(x, y, r * 1.25)(g);
    },
  });
}

// Обрезать текст многоточием по ширине
function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

function playIcon(ctx, x, y, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  rrect(ctx, x - s, y - s * 0.72, s * 2, s * 1.44, s * 0.35);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.outline;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.42);
  ctx.lineTo(x + s * 0.48, y);
  ctx.lineTo(x - s * 0.3, y + s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Кнопка-плашка: primary — оранжевая; ad — с иконкой «смотреть»; coins — цена в монетах
function pillButton(ctx, b, label, { primary = false, ad = false, enabled = true, badgeText = null, coins = null } = {}) {
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * (enabled ? 1 : 0.5);
  toonRect(ctx, b.x, b.y, b.w, b.h, 14, primary ? TOON.orange : TOON.cream);
  const txt = (t, x, y) => (primary ? inkText(ctx, t, x, y, '#FFFFFF', 4) : ((ctx.fillStyle = C.inkText), ctx.fillText(t, x, y)));
  ctx.font = `900 ${b.h < 40 ? 14 : 16}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2 - 1;
  if (ad) {
    const lw = ctx.measureText(label).width;
    const total = 22 + 8 + lw;
    const ix = b.x + (b.w - total) / 2 + 11;
    playIcon(ctx, ix, cy, 10, '#FFFFFF');
    cx = ix + 11 + 8 + lw / 2;
  }
  if (coins !== null) {
    const tw = ctx.measureText(String(coins)).width;
    drawCoin(ctx, cx - tw / 2 - 6, cy, 8);
    txt(String(coins), cx + 6, cy + 1);
  } else {
    txt(label, cx - (badgeText !== null ? 10 : 0), cy + 1);
  }
  if (badgeText !== null) badge(ctx, b.x + b.w - 26, cy, badgeText, badgeText !== '0' ? TOON.red : TOON.cream);
  ctx.globalAlpha = a0;
}

// Солнечные лучи за карточкой победы: медленно вращаются и гаснут к краям
function winRays(ctx, L, x, y, alpha, now) {
  const F = CFG.winFx;
  const R = Math.hypot(L.W, L.H) * 0.5;
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, 'rgba(255, 224, 130, 1)');
  g.addColorStop(1, 'rgba(255, 224, 130, 0)');
  ctx.save();
  ctx.globalAlpha = alpha * F.rayAlpha;
  ctx.fillStyle = g;
  ctx.translate(x, y);
  ctx.rotate((now / F.turnMs) * Math.PI * 2);
  ctx.translate(-x, -y);
  ctx.beginPath();
  for (let i = 0; i < F.rays; i++) {
    const a0 = (i / F.rays) * Math.PI * 2;
    ctx.moveTo(x, y);
    ctx.arc(x, y, R, a0, a0 + Math.PI / F.rays);
  }
  ctx.fill();
  ctx.restore();
}

function drawWin(ctx, S, L, now) {
  const a = Math.max(0, Math.min(1, (now - S.endAt) / 320));
  const btnTop = winButtonsTop(L);
  const top = btnTop - 196;
  const buttons = cardButtons(L, S.winKeys, btnTop);
  const dy = card(ctx, L, a, top, 196 + buttons.length * 58 + 8, (x, y) => winRays(ctx, L, x, y, a, now));
  ctx.save();
  ctx.translate(0, dy);
  // звёзды выскакивают по очереди
  for (let i = 0; i < 3; i++) {
    const t = Math.max(0, Math.min(1, (now - S.endAt - 250 - i * 220) / 300));
    const sc = t ? 0.4 + 0.6 * easeBack(t) : 0;
    if (sc > 0) star(ctx, L.W / 2 + (i - 1) * 46, top + 44 + (i === 1 ? -10 : 0), (i === 1 ? 24 : 20) * sc, i < (S.winStars || 0));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 34px ${FONT}`;
  inkText(ctx, tr('win.title'), L.W / 2, top + 96, TOON.orange.main, 6);
  ctx.fillStyle = C.textSoft;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(S.mode === 'daily' ? tr('win.daily') : tr('win.level', { n: S.level.n }), L.W / 2, top + 128);
  // награда
  ctx.font = `900 24px ${FONT}`;
  const txt = '+' + S.winCoins;
  const tw = ctx.measureText(txt).width;
  drawCoin(ctx, L.W / 2 - tw / 2 - 10, top + 162, 13);
  ctx.fillStyle = C.inkText;
  ctx.fillText(txt, L.W / 2 + 10, top + 163);
  for (const b of buttons) {
    if (b.key === 'x3') pillButton(ctx, b, tr('win.claimX', { n: CFG.economy.winAdMultiplier }), { primary: true, ad: true });
    else pillButton(ctx, b, S.winKeys.length > 1 ? tr('win.claim') : tr('win.next'), { primary: S.winKeys.length === 1 });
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
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 28px ${FONT}`;
  const fuse = S.loseReason === 'fuse';
  inkText(ctx, fuse ? tr('lose.fuse') : tr('lose.moves'), L.W / 2, top + 44, TOON.red.main, 5);
  ctx.fillStyle = C.textSoft;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(fuse ? tr('lose.fuseSub') : tr('lose.movesSub'), L.W / 2, top + 78);
  for (const b of buttons) {
    if (b.key === 'adMoves') pillButton(ctx, b, tr('lose.adMoves', { n: CFG.untangle.adMoves }), { primary: true, ad: true });
    else if (b.key === 'restart') pillButton(ctx, b, tr('lose.restart'));
    else {
      const label = b.key === 'undo' ? tr('lose.undo') : tr('lose.slot');
      pillButton(ctx, b, label, { primary: true, enabled: S.boosterEnabled(b.key), badgeText: String(S.inv[b.key]) });
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Монеты в шапке ----------

function drawCoinsPill(ctx, S, L) {
  const b = L.coinsBtn;
  toonRect(ctx, b.x, b.y, b.w, b.h, b.h / 2, TOON.cream, { depth: 3, gloss: false });
  drawCoin(ctx, b.x + 17, b.y + b.h / 2, 10);
  ctx.fillStyle = C.inkText;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // место между монеткой и «+»; большие суммы — 12.5k, 3.4M, шрифт мельче, если не влезает
  const room = b.w - 32 - 28;
  const c = S.coins;
  const t = c < 10000 ? String(c) : c < 1e6 ? (c < 1e5 ? (c / 1000).toFixed(1).replace(/\.0$/, '') : Math.floor(c / 1000)) + 'k' : (c / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  let fs = 15;
  ctx.font = `900 ${fs}px ${FONT}`;
  while (fs > 10 && ctx.measureText(t).width > room) ctx.font = `900 ${--fs}px ${FONT}`;
  ctx.fillText(t, b.x + 32, b.y + b.h / 2 + 1);
  // «+» — открыть магазин
  const px = b.x + b.w - 15;
  const py = b.y + b.h / 2;
  toonCircle(ctx, px, py, 9, TOON.green, { depth: 0, ink: 2, gloss: false });
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 4, py);
  ctx.lineTo(px + 4, py);
  ctx.moveTo(px, py - 4);
  ctx.lineTo(px, py + 4);
  ctx.stroke();
}

// ---------- Магазин ----------

const SHOP_BOOSTER_TITLE = { undo: 'shop.undo', slot: 'shop.slot', scissors: 'shop.scissors' };

// Раскладка окна магазина (локальные координаты, масштаб k под высоту экрана)
export function shopLayout(L, shop) {
  const w = Math.min(380, L.W - 24);
  const rows = [];
  const heads = [];
  let y = 96;
  heads.push({ text: tr('shop.boosters'), y });
  y += 26;
  for (const key of ['undo', 'slot', 'scissors']) {
    rows.push({ kind: 'booster', key, y, h: 52 });
    y += 58;
  }
  if (shop.freeAvailable) {
    heads.push({ text: tr('shop.free'), y });
    y += 26;
    rows.push({ kind: 'coinAd', y, h: 52 });
    y += 58;
    rows.push({ kind: 'boosterAd', y, h: 52 });
    y += 58;
  }
  if (shop.items.length) {
    heads.push({ text: tr('shop.buy'), y });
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

// Окно спецпредложения (локальные координаты, масштаб k под экран)
export function offerLayout(L) {
  const w = Math.min(360, L.W - 32);
  const h = 452;
  const k = Math.min(1, (L.H - 24) / h);
  return {
    w, h, k,
    ox: (L.W - w * k) / 2,
    oy: Math.max(12, (L.H - h * k) / 2),
    close: { x: w - 28, y: 30, r: 18 },
    lines: [158, 200, 242].map((y) => ({ x: 24, y, w: w - 48, h: 36 })),
    buy: { x: 28, y: 342, w: w - 56, h: 52 },
    later: { x: w / 2 - 80, y: 404, w: 160, h: 36 },
  };
}

function drawOffer(ctx, S, L, now) {
  const o = offerLayout(L);
  const W = S.offerWin;
  const a = Math.max(0, Math.min(1, (now - W.openedAt) / 260));
  ctx.globalAlpha = a * 0.65;
  ctx.fillStyle = C.overlay;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.globalAlpha = a;
  ctx.save();
  ctx.translate(o.ox, o.oy + (1 - easeBack(a)) * 30);
  ctx.scale(o.k, o.k);
  toonRect(ctx, 0, 0, o.w, o.h, 26, TOON.cream, { depth: 6, ink: 3, gloss: false });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // заголовок ужимается, чтобы не налезать на крестик
  let fs = 26;
  ctx.font = `900 ${fs}px ${FONT}`;
  while (fs > 16 && ctx.measureText(tr('offer.title')).width > o.w - 112) ctx.font = `900 ${--fs}px ${FONT}`;
  inkText(ctx, tr('offer.title'), o.w / 2, 36, TOON.red.main, 5);
  roundButton(ctx, o.close.x, o.close.y, 16, false);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(o.close.x - 5, o.close.y - 5);
  ctx.lineTo(o.close.x + 5, o.close.y + 5);
  ctx.moveTo(o.close.x + 5, o.close.y - 5);
  ctx.lineTo(o.close.x - 5, o.close.y + 5);
  ctx.stroke();
  // звезда с бейджем скидки, слегка «дышит»
  const pulse = 1 + 0.04 * Math.sin(now / 260);
  toonCircle(ctx, o.w / 2, 98, 34 * pulse, TOON.orange, { depth: 4 });
  ctx.font = `900 34px ${FONT}`;
  inkText(ctx, '★', o.w / 2, 100, '#FFFFFF', 4);
  badge(ctx, o.w / 2 + 34, 76, '−' + CFG.offer.discount + '%', TOON.red);
  // что внутри
  const g = CFG.products.find((p) => p.id === CFG.offer.product).grant;
  const rows = [
    { draw: (x, y) => { toonCircle(ctx, x, y, 14, TOON.red, { depth: 2 }); ctx.font = `900 10px ${FONT}`; inkText(ctx, 'AD', x, y + 1, '#FFFFFF', 2); }, text: tr('offer.noAds') },
    { draw: (x, y) => drawCoin(ctx, x, y, 13), text: tr('offer.coins', { n: g.coins }) },
    { draw: (x, y) => icon(ctx, 'undo', x, y, 0.7, C.outline), text: tr('offer.boosters', { n: g.undo }) },
  ];
  rows.forEach((r, i) => {
    const b = o.lines[i];
    ctx.fillStyle = C.recess;
    rrect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    r.draw(b.x + 24, b.y + b.h / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(fitText(ctx, r.text, b.w - 56), b.x + 48, b.y + b.h / 2 + 1);
  });
  // цены: старая зачёркнута, таймер
  ctx.textAlign = 'center';
  if (W.old.price) {
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = C.textSoft;
    const tw = ctx.measureText(W.old.price).width;
    ctx.fillText(W.old.price, o.w / 2, 296);
    ctx.strokeStyle = TOON.red.main;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(o.w / 2 - tw / 2 - 4, 297);
    ctx.lineTo(o.w / 2 + tw / 2 + 4, 295);
    ctx.stroke();
  }
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = C.inkText;
  ctx.fillText(tr('offer.left', { t: formatLeft(S.offerLeft) }), o.w / 2, 322);
  pillButton(ctx, o.buy, W.item.owned ? tr('shop.owned') : tr('offer.buy', { p: W.item.price || '—' }), {
    primary: true,
    enabled: W.item.available && !W.item.owned,
  });
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = C.textSoft;
  ctx.textAlign = 'center';
  ctx.fillText(tr('offer.later'), o.w / 2, o.later.y + o.later.h / 2);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function rowIconCircle(ctx, x, y, col) {
  toonCircle(ctx, x, y, 19, col, { depth: 3 });
}

// Копилка-свинка: розовый кружок, пятачок, ухо, щель для монет
function drawPiggy(ctx, x, y, r) {
  ctx.save();
  toonCircle(ctx, x, y, r, { main: '#FF9DB5', shade: '#F07F9C', dark: '#C85573' }, { depth: 2 });
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.35, y - r * 0.78);
  ctx.lineTo(x + r * 0.35, y - r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#F07F9C';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.2, r * 0.42, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.outline;
  for (const dx of [-0.16, 0.16]) {
    ctx.beginPath();
    ctx.arc(x + r * dx, y + r * 0.2, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const dx of [-0.42, 0.42]) {
    ctx.beginPath();
    ctx.arc(x + r * dx, y - r * 0.22, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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
  toonRect(ctx, 0, 0, sh.w, sh.h, 24, TOON.cream, { depth: 6, ink: 3, gloss: false });
  // заголовок и баланс
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 26px ${FONT}`;
  inkText(ctx, tr('shop.title'), sh.w / 2, 32, TOON.orange.main, 5);
  ctx.font = `800 22px ${FONT}`;
  const bal = String(S.coins);
  const bw = ctx.measureText(bal).width;
  drawCoin(ctx, sh.w / 2 - bw / 2 - 10, 66, 12);
  ctx.fillStyle = C.inkText;
  ctx.fillText(bal, sh.w / 2 + 10, 67);
  roundButton(ctx, sh.close.x, sh.close.y, 16, false);
  ctx.strokeStyle = C.outline;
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
      ctx.fillText(tr('shop.restore'), sh.w / 2, r.y + r.h / 2);
      continue;
    }
    ctx.fillStyle = C.recess;
    rrect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    const cy = r.y + r.h / 2;
    const btn = { x: r.x + r.w - 116, y: r.y + 8, w: 108, h: 36 };
    let title = '';
    let sub = '';
    if (r.kind === 'booster') {
      rowIconCircle(ctx, r.x + 30, cy, TOON.cream);
      icon(ctx, r.key, r.x + 30, cy, 0.8, C.outline);
      title = tr(SHOP_BOOSTER_TITLE[r.key]);
      sub = tr('shop.have', { n: S.inv[r.key] });
      const price = CFG.economy.prices[r.key];
      pillButton(ctx, btn, '', { primary: true, coins: price, enabled: S.coins >= price });
    } else if (r.kind === 'coinAd') {
      drawCoin(ctx, r.x + 30, cy, 17);
      title = tr('shop.coinAd', { n: CFG.economy.coinAdReward });
      sub = tr('shop.left', { n: S.shop.coinAdsLeft });
      pillButton(ctx, btn, tr('shop.watch'), { primary: true, ad: true, enabled: S.shop.coinAdsLeft > 0 });
    } else if (r.kind === 'boosterAd') {
      rowIconCircle(ctx, r.x + 30, cy, TOON.green);
      ctx.font = `900 18px ${FONT}`;
      ctx.textAlign = 'center';
      inkText(ctx, '?', r.x + 30, cy + 1, '#FFFFFF', 3);
      title = tr('shop.boosterAd');
      sub = tr('shop.left', { n: S.shop.boosterAdsLeft });
      pillButton(ctx, btn, tr('shop.watch'), { primary: true, ad: true, enabled: S.shop.boosterAdsLeft > 0 });
    } else {
      const it = S.shop.items.find((p) => p.id === r.id);
      if (it.piggy !== undefined) {
        drawPiggy(ctx, r.x + 30, cy, 18);
      } else if (it.id === 'no_ads') {
        rowIconCircle(ctx, r.x + 30, cy, TOON.red);
        ctx.font = `900 13px ${FONT}`;
        ctx.textAlign = 'center';
        inkText(ctx, 'AD', r.x + 30, cy + 1, '#FFFFFF', 3);
        ctx.strokeStyle = C.outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(r.x + 18, cy + 12);
        ctx.lineTo(r.x + 42, cy - 12);
        ctx.stroke();
      } else if (it.id === 'starter_pack' || it.id === CFG.offer.product) {
        rowIconCircle(ctx, r.x + 30, cy, it.offer ? TOON.red : TOON.orange);
        ctx.font = `900 18px ${FONT}`;
        ctx.textAlign = 'center';
        inkText(ctx, '★', r.x + 30, cy + 1, '#FFFFFF', 3);
        if (it.offer && !it.owned) badge(ctx, r.x + 46, r.y + 10, '−' + CFG.offer.discount + '%', TOON.red);
      } else {
        const n = it.id === 'coins_small' ? 1 : it.id === 'coins_big' ? 2 : 3;
        for (let i = 0; i < n; i++) drawCoin(ctx, r.x + 30 + (i - (n - 1) / 2) * 7, cy - i * 3 + (n - 1), 14);
      }
      title = tr('product.' + it.id + '.title');
      sub = it.offer && !it.owned ? tr('offer.left', { t: formatLeft(S.offerLeft) }) : tr('product.' + it.id + '.desc', { n: it.piggy ?? 0 });
      if (it.owned) pillButton(ctx, btn, tr('shop.owned'), { enabled: false });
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
  ctx.font = `800 15px ${FONT}`;
  const w = ctx.measureText(S.toast.text).width + 32;
  const y = L.toastY;
  ctx.fillStyle = C.outline;
  rrect(ctx, L.W / 2 - w / 2, y - 18, w, 36, 18);
  ctx.fill();
  ctx.fillStyle = TOON.cream.main;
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
  ctx.fillText(tr('ad.title'), L.W / 2, L.H / 2 - 20);
  if (S.adShowing.dev) {
    const t = Math.min(1, (performance.now() - S.adShowing.at) / CFG.ads.devAdMs);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(tr('ad.dev'), L.W / 2, L.H / 2 + 10);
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
  // длинная надпись — шрифт мельче, чтобы плашка влезла в экран
  let fs = cap.size || 30;
  ctx.font = `900 ${fs}px ${FONT}`;
  while (fs > 16 && ctx.measureText(cap.text).width + 40 > L.W - 16) ctx.font = `900 ${--fs}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = cap.y ?? CFG.hudH / 2 + 6;
  const w = ctx.measureText(cap.text).width + 40;
  const sc = 0.85 + 0.15 * easeBack(Math.min(1, (now - cap.from) / 300));
  ctx.translate(L.W / 2, y);
  ctx.scale(sc, sc);
  toonRect(ctx, -w / 2, -28, w, 52, 26, TOON.orange, { depth: 5, ink: 3 });
  inkText(ctx, cap.text, 0, 0, '#FFFFFF', 6);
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
  hintPill(ctx, L, tr('tutorial'), L.by - CFG.boardFrame - 18);
}

// Плашка-подпись над доской (обучение, режим ножниц)
function hintPill(ctx, L, text, cy) {
  ctx.font = `800 14px ${FONT}`;
  const w = Math.min(L.W - 24, ctx.measureText(text).width + 28);
  toonRect(ctx, L.W / 2 - w / 2, cy - 15, w, 30, 15, TOON.orange, { depth: 3, gloss: false });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  inkText(ctx, text, L.W / 2, cy, '#FFFFFF', 3.5);
}

// ---------- Кадр ----------

// ---------- Интерфейс: верх, полка, ходы, очередь, буфер, настройки ----------

function gearIcon(ctx, x, y, color = C.outline) {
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
  ctx.fillStyle = TOON.cream.main;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Клубок шерсти для фона — один раз в картинку, дальше только сдвиг и поворот
const ballCache = new Map();
function ballSprite(r, c) {
  const key = Math.round(r) + ':' + c;
  if (ballCache.has(key)) return ballCache.get(key);
  if (ballCache.size > 40) ballCache.clear(); // окно тянули мышкой — не копить старые размеры
  const wool = CFG.wool[c % CFG.wool.length];
  const size = r * 2.4;
  const { c: cv, g } = offscreen(size, size);
  g.translate(size / 2, size / 2);
  const disc = () => {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
  };
  disc();
  g.fillStyle = wool.main;
  g.fill();
  g.save();
  disc();
  g.clip();
  // тень снизу справа
  g.fillStyle = wool.dark;
  g.globalAlpha = 0.35;
  g.beginPath();
  g.rect(-r * 2, -r * 2, r * 4, r * 4);
  g.arc(-r * 0.22, -r * 0.24, r * 1.02, 0, Math.PI * 2, true);
  g.fill('evenodd');
  // витки: три пучка нитей под разными углами
  g.lineCap = 'round';
  for (const [ang, n, off] of [[0.5, 6, -0.1], [-0.75, 5, 0.15], [1.65, 4, 0.3]]) {
    g.save();
    g.rotate(ang);
    for (let i = 0; i < n; i++) {
      const y = (off + (i - n / 2) * 0.15) * r;
      for (const [col, a, w, dy] of [[wool.dark, 0.6, 0.085, 0.025], [wool.light || '#FFFFFF', 0.45, 0.03, -0.03]]) {
        g.strokeStyle = col;
        g.globalAlpha = a;
        g.lineWidth = r * w;
        g.beginPath();
        g.moveTo(-r * 1.1, y + dy * r);
        g.quadraticCurveTo(0, y + dy * r + r * 0.34, r * 1.1, y + dy * r);
        g.stroke();
      }
    }
    g.restore();
  }
  // блик
  g.globalAlpha = 0.35;
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.ellipse(-r * 0.42, -r * 0.5, r * 0.24, r * 0.13, -0.7, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.globalAlpha = 1;
  disc();
  g.strokeStyle = C.outline;
  g.lineWidth = Math.max(2.5, r * 0.06);
  g.stroke();
  const out = { cv, size };
  ballCache.set(key, out);
  return out;
}

// Клубки по краям широкого экрана: тихо качаются, поле не закрывают
function drawBalls(ctx, L, now) {
  const w = CFG.wide;
  w.balls.forEach((b, i) => {
    const t = (now / w.ballMs) * Math.PI * 2 + i * 1.7;
    const { cv, size } = ballSprite(b.r * L.H, b.c);
    ctx.save();
    ctx.translate(b.x * L.W, b.y * L.H + Math.sin(t) * w.ballBob);
    ctx.rotate(Math.sin(t * 0.5) * w.ballTurn);
    ctx.drawImage(cv, -size / 2, -size / 2, size, size);
    ctx.restore();
  });
}

function drawShelf(ctx, L) {
  recess(ctx, L.shelf, 22);
}

function drawHud(ctx, S, L) {
  const { level } = S;
  const y = L.restart.y;
  // уровень по центру
  const label = S.mode === 'daily' ? tr('hud.daily') : tr('hud.level', { n: level.n });
  const ph = 36;
  // центр между левыми кнопками и монетами, чтобы не наезжать; длинная надпись — шрифт мельче
  const leftEdge = L.restart.x + L.restart.r + 8;
  const rightEdge = S.recording ? L.W - 14 : L.coinsBtn.x - 8;
  let fs = 19;
  ctx.font = `900 ${fs}px ${FONT}`;
  while (fs > 12 && ctx.measureText(label).width + 34 > rightEdge - leftEdge) ctx.font = `900 ${--fs}px ${FONT}`;
  const lw = ctx.measureText(label).width + 34;
  const cx = Math.max(leftEdge + lw / 2, Math.min(rightEdge - lw / 2, L.W / 2));
  const sp = S.level.special;
  toonRect(ctx, cx - lw / 2, y - ph / 2 - 2, lw, ph, ph / 2, S.mode === 'daily' ? TOON.green : sp === 'hard' ? TOON.red : sp === 'big' ? TOON.purple : TOON.orange);
  ctx.font = `900 ${fs}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  inkText(ctx, label, cx, y - 1, '#FFFFFF', 4.5);
  // при записи ролика настройки и монеты в кадр не попадают
  if (!S.recording) {
    roundButton(ctx, L.gearBtn.x, L.gearBtn.y, L.gearBtn.r, S.settingsOpen);
    gearIcon(ctx, L.gearBtn.x, L.gearBtn.y + (S.settingsOpen ? UI.depth * 0.6 : 0));
    drawCoinsPill(ctx, S, L);
  }
  roundButton(ctx, L.restart.x, L.restart.y, L.restart.r, false);
  icon(ctx, 'restart', L.restart.x, L.restart.y, 0.95, C.outline);
}

function drawMovesCard(ctx, S, L, now) {
  const r = L.movesCard;
  const low = S.movesLeft <= CFG.ui.lowMoves;
  const pulse = low ? 1 + 0.06 * Math.sin(now / 140) : 1;
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.scale(pulse, pulse);
  ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  toonRect(ctx, r.x, r.y, r.w, r.h - UI.depth, 16, low ? TOON.red : TOON.cream);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 11px ${FONT}`;
  ctx.fillStyle = low ? '#FFFFFF' : C.textSoft;
  ctx.fillText(tr('hud.moves'), r.x + r.w / 2, r.y + 17);
  ctx.font = `900 30px ${FONT}`;
  if (low) inkText(ctx, String(S.movesLeft), r.x + r.w / 2, r.y + r.h / 2 + 7, '#FFFFFF', 5);
  else {
    ctx.fillStyle = C.inkText;
    ctx.fillText(String(S.movesLeft), r.x + r.w / 2, r.y + r.h / 2 + 7);
  }
  ctx.restore();
}

function miniSpool(ctx, x, y, colorIdx) {
  ctx.save();
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  rrect(ctx, x - 8, y - 9, 16, 18, 3);
  ctx.fillStyle = CFG.wool[colorIdx].main;
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 5);
  ctx.lineTo(x - 4, y + 2);
  ctx.stroke();
  ctx.restore();
  for (const fy of [y - 12, y + 8]) toonRect(ctx, x - 11, fy, 22, 4.5, 2, TOON.wood, { depth: 0, gloss: false, ink: 1.8 });
}

function drawQueueCard(ctx, bank, L) {
  const r = L.queueCard;
  const left = bank.queue.length - bank.qi;
  toonRect(ctx, r.x, r.y, r.w, r.h - UI.depth, 16, TOON.cream);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.textSoft;
  ctx.font = `900 11px ${FONT}`;
  ctx.fillText(tr('hud.next'), r.x + r.w / 2, r.y + 17);
  if (left > 0) {
    // следующая катушка из очереди и сколько их всего
    miniSpool(ctx, r.x + r.w / 2 - 8, r.y + r.h / 2 + 7, bank.queue[bank.qi]);
    ctx.fillStyle = C.inkText;
    ctx.font = `900 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('×' + left, r.x + r.w / 2 + 5, r.y + r.h / 2 + 8);
  } else {
    ctx.font = `900 22px ${FONT}`;
    inkText(ctx, '✓', r.x + r.w / 2, r.y + r.h / 2 + 7, TOON.green.main, 4);
  }
}

function drawTray(ctx, L, danger) {
  recess(ctx, L.tray, L.tray.h / 2, danger);
}

function toggle(ctx, x, y, on) {
  const w = 44;
  const h = 26;
  toonRect(ctx, x - w, y - h / 2, w, h, h / 2, on ? TOON.green : TOON.cream, { depth: 0, gloss: false, ink: 2 });
  toonCircle(ctx, on ? x - h / 2 : x - w + h / 2, y, h / 2 - 4, TOON.cream, { depth: 0, ink: 2, gloss: false });
}

function drawSettings(ctx, S, L) {
  const p = L.settingsPanel;
  toonRect(ctx, p.x, p.y, p.w, p.h, 18, TOON.cream, { depth: 5, gloss: false });
  const names = { sound: tr('set.sound'), music: tr('set.music'), vibro: tr('set.vibro'), lang: tr('set.lang'), privacy: tr('set.privacy') };
  for (const row of p.rows) {
    const on = S.settings[row.key];
    ctx.fillStyle = C.recess;
    rrect(ctx, row.x, row.y, row.w, row.h, 12);
    ctx.fill();
    const iconKey = { sound: on ? 'sound' : 'mute', music: on ? 'music' : 'nomusic', vibro: on ? 'vibro' : 'novibro', lang: 'globe', privacy: 'shield' }[row.key];
    icon(ctx, iconKey, row.x + 22, row.y + row.h / 2, 0.85, C.outline);
    ctx.fillStyle = C.inkText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // длинная подпись («Конфиденциальность») уменьшает шрифт, чтобы не наехать на переключатель
    const maxW = row.w - 42 - (row.key === 'lang' ? 70 : 34);
    let fs = 15;
    do ctx.font = `800 ${fs}px ${FONT}`;
    while (ctx.measureText(names[row.key]).width > maxW && --fs > 11);
    ctx.fillText(fitText(ctx, names[row.key], maxW), row.x + 42, row.y + row.h / 2 + 1);
    if (row.key === 'lang') {
      // кнопка с текущим языком: тап переключает
      const b = { x: row.x + row.w - 62, y: row.y + row.h / 2 - 14, w: 52, h: 28 };
      toonRect(ctx, b.x, b.y, b.w, b.h, 14, TOON.orange, { depth: 0, gloss: false, ink: 2 });
      ctx.font = `900 14px ${FONT}`;
      ctx.textAlign = 'center';
      inkText(ctx, getLang().toUpperCase(), b.x + b.w / 2, b.y + b.h / 2 + 1, '#FFFFFF', 3);
    } else if (row.key === 'privacy') {
      // открывает форму согласия Google — стрелка «перейти»
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(row.x + row.w - 24, row.y + row.h / 2 - 6);
      ctx.lineTo(row.x + row.w - 18, row.y + row.h / 2);
      ctx.lineTo(row.x + row.w - 24, row.y + row.h / 2 + 6);
      ctx.stroke();
    } else toggle(ctx, row.x + row.w - 10, row.y + row.h / 2, on);
  }
}

// ---------- Замки на кольцах ----------

// Навесной замок: золотой корпус с контуром, дужка, число внутри
function padlock(ctx, x, y, s, n) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // дужка
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = s * 0.42;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.35, s * 0.42, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#C9CCD6';
  ctx.lineWidth = s * 0.2;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.35, s * 0.42, Math.PI, 0);
  ctx.stroke();
  // корпус
  toonRect(ctx, x - s * 0.72, y - s * 0.4, s * 1.44, s * 1.1, s * 0.28, TOON.coin, { depth: 0, ink: Math.max(2, s * 0.14), gloss: false });
  if (n !== undefined) {
    ctx.font = `900 ${Math.round(s * 0.82)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    inkText(ctx, String(n), x, y + s * 0.16, '#FFFFFF', Math.max(2.5, s * 0.22));
  }
  ctx.restore();
}

function drawLocks(ctx, S, L, now) {
  if (!S.level.locks || !S.level.locks.length) return;
  const s = Math.max(14, L.cell * 0.3);
  for (const k of S.level.locks) {
    if (S.removed.has(k.id)) continue;
    const left = Math.max(0, k.n - S.removed.size);
    if (left === 0) continue;
    const rope = S.level.ropes.find((r) => r.id === k.id);
    if (S.drag && S.drag.id === k.id) continue;
    const [px, py] = L.peg(rope.pts[k.end][0], rope.pts[k.end][1]);
    let [x, y] = S.toScreen(px, py);
    const sh = S.lockShake && S.lockShake.id === k.id && S.lockShake.end === k.end ? (now - S.lockShake.at) / CFG.shakeMs : 1;
    if (sh < 1) x += Math.sin(sh * Math.PI * 6) * 4 * (1 - sh);
    padlock(ctx, x, y - s * 0.1, s, left);
  }
}

// ---------- Бомбы-фитили ----------

// Мультяшная бомба: тёмный шар с бликом, фитиль с искрой, число ходов
function bomb(ctx, x, y, s, n, now, hot) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // фитиль
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = s * 0.22;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.45, y - s * 0.62);
  ctx.quadraticCurveTo(x + s * 0.75, y - s * 1.0, x + s * 0.95, y - s * 0.95);
  ctx.stroke();
  ctx.strokeStyle = '#C8A577';
  ctx.lineWidth = s * 0.1;
  ctx.stroke();
  // искра
  const fl = 0.75 + 0.25 * Math.sin(now / 60);
  ctx.fillStyle = '#FFC738';
  ctx.beginPath();
  ctx.arc(x + s * 0.98, y - s * 0.98, s * 0.22 * fl, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FF6A2F';
  ctx.beginPath();
  ctx.arc(x + s * 0.98, y - s * 0.98, s * 0.11 * fl, 0, Math.PI * 2);
  ctx.fill();
  // шар
  const col = hot ? { main: '#E8455E', shade: '#C42D46', dark: '#7A1526' } : { main: '#4A3C52', shade: '#382C40', dark: '#1E1622' };
  toonCircle(ctx, x, y, s * 0.82, col, { depth: 0, ink: Math.max(2.2, s * 0.13) });
  ctx.font = `900 ${Math.round(s * 0.95)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  inkText(ctx, String(n), x, y + s * 0.06, '#FFFFFF', Math.max(2.5, s * 0.2));
  ctx.restore();
}

function drawFuses(ctx, S, L, now) {
  if (!S.level.fuses || !S.level.fuses.length || S.won) return;
  const s = Math.max(16, L.cell * 0.38);
  for (const f of S.level.fuses) {
    if (S.removed.has(f.id) || S.waiting.has(f.id)) continue;
    if (S.drag && S.drag.id === f.id) continue;
    const rope = S.level.ropes.find((r) => r.id === f.id);
    const pts = ropePixels(rope, L);
    const [mx, my] = pts[Math.floor(pts.length / 2)];
    const [x, y] = S.toScreen(mx, my);
    const left = Math.max(0, f.n - (S.movesUsed || 0));
    const hot = left <= 2;
    const k = hot ? 1 + 0.12 * Math.max(0, Math.sin(now / 110)) : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    bomb(ctx, 0, 0, s, left, now, hot);
    ctx.restore();
  }
}

// ---------- Надпись «Сложный уровень» / «Большой уровень» ----------

const BANNER = {
  hard: { title: 'banner.hard', sub: 'banner.hardSub', col: () => TOON.red },
  big: { title: 'banner.big', sub: 'banner.bigSub', col: () => TOON.purple },
};

function drawBanner(ctx, S, L, now) {
  const t = (now - S.banner.at) / CFG.special.bannerMs;
  if (t >= 1) {
    S.banner = null;
    return;
  }
  const B = BANNER[S.banner.kind];
  const a = Math.min(1, t * 6, (1 - t) * 5);
  const sc = 0.7 + 0.3 * easeBack(Math.min(1, t * 4));
  const y = L.by + L.bh * 0.42;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(L.W / 2, y);
  ctx.scale(sc, sc);
  ctx.font = `900 30px ${FONT}`;
  const w = Math.min(L.W - 24, ctx.measureText(tr(B.title)).width + 48);
  toonRect(ctx, -w / 2, -40, w, 80, 22, B.col(), { depth: 6, ink: 3 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  inkText(ctx, tr(B.title), 0, -10, '#FFFFFF', 6);
  ctx.font = `800 14px ${FONT}`;
  inkText(ctx, tr(B.sub), 0, 20, '#FFFFFF', 3.5);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Карточка «Новое!» (первая встреча с механикой) ----------

// Перенос текста по словам в пределах ширины
function wrapLines(ctx, text, maxW) {
  const out = [];
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

// Значок механики для карточки
function mechIcon(ctx, key, x, y, s) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.outline;
  if (key === 'locks') padlock(ctx, x, y + s * 0.1, s * 0.9, 2);
  if (key === 'colorHoles') {
    // три лунки разных цветов
    [-1, 0, 1].forEach((i) => {
      const w = CFG.wool[[0, 1, 2][i + 1]];
      const cx = x + i * s * 0.95;
      ctx.fillStyle = w.light;
      ctx.beginPath();
      ctx.arc(cx, y, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = s * 0.16;
      ctx.strokeStyle = C.outline;
      ctx.stroke();
      ctx.lineWidth = s * 0.09;
      ctx.strokeStyle = w.main;
      ctx.stroke();
    });
  }
  if (key === 'fuses') bomb(ctx, x - s * 0.15, y + s * 0.1, s * 0.85, 3, performance.now(), false);
  if (key === 'stones') {
    // булыжник и перечёркнутое кольцо рядом
    ctx.lineWidth = 3;
    ctx.fillStyle = C.stone;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.9, y + s * 0.2);
    ctx.quadraticCurveTo(x - s * 0.95, y - s * 0.6, x - s * 0.2, y - s * 0.75);
    ctx.quadraticCurveTo(x + s * 0.7, y - s * 0.85, x + s * 0.85, y - s * 0.05);
    ctx.quadraticCurveTo(x + s * 0.95, y + s * 0.7, x, y + s * 0.72);
    ctx.quadraticCurveTo(x - s * 0.8, y + s * 0.75, x - s * 0.9, y + s * 0.2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x - s * 0.1, y - s * 0.05, s * 0.5, Math.PI * 1.1, Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawIntro(ctx, S, L, now) {
  const M = CFG.mechanics[S.intro.key];
  const a = Math.max(0, Math.min(1, (now - S.intro.at) / 260));
  const top = L.H / 2 - 165;
  const dy = card(ctx, L, a, top, 330);
  ctx.save();
  ctx.translate(0, dy);
  const w = Math.min(320, L.W - 36);
  // плашка «НОВОЕ!»
  ctx.font = `900 14px ${FONT}`;
  const bw = ctx.measureText(tr('intro.new')).width + 28;
  toonRect(ctx, L.W / 2 - bw / 2, top - 14, bw, 28, 14, TOON.orange, { depth: 3, gloss: false });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  inkText(ctx, tr('intro.new'), L.W / 2, top - 1, '#FFFFFF', 3.5);
  mechIcon(ctx, S.intro.key, L.W / 2, top + 72, 34);
  ctx.font = `900 28px ${FONT}`;
  inkText(ctx, tr('intro.' + S.intro.key + '.title'), L.W / 2, top + 140, TOON.orange.main, 5);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = C.inkText;
  const lines = wrapLines(ctx, tr('intro.' + S.intro.key + '.text'), w - 48);
  lines.forEach((ln, i) => ctx.fillText(ln, L.W / 2, top + 180 + i * 21));
  const b = { x: L.W / 2 - 100, y: top + 330 - 66, w: 200, h: 46 };
  pillButton(ctx, b, tr('intro.ok'), { primary: true, enabled: now - S.intro.at > CFG.introLockMs });
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Звезда ----------

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function star(ctx, x, y, r, on) {
  const col = on ? TOON.coin : { main: '#E6D8C2', shade: '#D9C8AE', dark: '#BFAA8C' };
  toon(ctx, (dx, dy) => starPath(ctx, x + dx, y + dy, r), r * 2, col, { depth: 0, ink: Math.max(1.8, r * 0.14), gloss: null });
}

// ---------- Карта уровней ----------

// Раскладка карты (общая для рисования и нажатий). info = { max, stars, daily, current }
export function mapLayout(L, info, scroll) {
  const P = CFG.progress;
  const headH = 64;
  const pad = 16;
  const cols = 5;
  const cell = Math.min(76, (L.W - pad * 2) / cols);
  const r = Math.min(26, cell * 0.36);
  const gridW = cell * cols;
  const gx = (L.W - gridW) / 2;
  let y = headH + 12 - scroll;
  const daily = { x: pad, y, w: L.W - pad * 2, h: 96 };
  const dailyBtn = { x: daily.x + daily.w - 128, y: daily.y + 26, w: 114, h: 44 };
  y += daily.h + 14;
  // задания дня
  const list = info.tasks || [];
  const rowH = 52;
  const tasks = { x: pad, y, w: L.W - pad * 2, h: 44 + list.length * rowH + 30 };
  const taskRows = list.map((item, i) => {
    const ry = tasks.y + 44 + i * rowH;
    const btn = { x: tasks.x + tasks.w - 104, y: ry + 6, w: 92, h: 36 };
    // выполнено и есть реклама — рядом «×2 за рекламу»
    const btnAd = info.ads && item.done && !item.got ? { x: btn.x - 68, y: btn.y, w: 60, h: 36 } : null;
    return { item, y: ry, btn, btnAd };
  });
  if (list.length) y += tasks.h + 22;
  else y += 8;
  const chapters = [];
  const nodes = [];
  const lastCh = chapterOf(info.max) + 1;
  for (let c = 0; c <= lastCh; c++) {
    chapters.push({ i: c, y: y + 14 });
    y += 40;
    for (let k = 0; k < P.chapterSize; k++) {
      const n = c * P.chapterSize + k + 1;
      const row = Math.floor(k / cols);
      const col = k % cols;
      nodes.push({ n, x: gx + cell * (col + 0.5), y: y + row * (cell + 14) + cell / 2, r, special: specialOf(n) });
    }
    y += Math.ceil(P.chapterSize / cols) * (cell + 14) + 10;
  }
  const contentH = y + scroll;
  return { headH, daily, dailyBtn, tasks, taskRows, chapters, nodes, close: { x: L.W - 34, y: headH / 2 + 2, r: 18 }, maxScroll: Math.max(0, contentH - L.H + 30) };
}

// карточка «Задания дня» на карте: текст, полоска прогресса, награда, «Забрать» или ✓
function drawTasks(ctx, ml) {
  const b = ml.tasks;
  toonRect(ctx, b.x, b.y, b.w, b.h, 20, TOON.cream, { depth: 5, gloss: false });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 20px ${FONT}`;
  inkText(ctx, tr('tasks.title'), b.x + 18, b.y + 26, TOON.orange.main, 4.5);
  for (const r of ml.taskRows) {
    const it = r.item;
    const tx = b.x + 18;
    const tw = (r.btnAd || r.btn).x - tx - 12;
    ctx.textAlign = 'left';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillStyle = it.got ? C.textSoft : C.inkText;
    ctx.fillText(fitText(ctx, tr('task.' + it.kind, { n: it.goal }), tw), tx, r.y + 14);
    // полоска прогресса
    const bw = tw - 56;
    const by = r.y + 32;
    rrect(ctx, tx, by - 5, bw, 10, 5);
    ctx.fillStyle = C.recessEdge;
    ctx.fill();
    const k = Math.min(1, it.n / it.goal);
    if (k > 0) {
      rrect(ctx, tx, by - 5, Math.max(10, bw * k), 10, 5);
      ctx.fillStyle = it.done ? TOON.green.main : TOON.orange.main;
      ctx.fill();
    }
    ctx.font = `800 12px ${FONT}`;
    ctx.fillStyle = C.textSoft;
    ctx.fillText(`${it.n}/${it.goal}`, tx + bw + 8, by + 1);
    // награда или кнопка
    const cx = r.btn.x + r.btn.w / 2;
    const cy = r.btn.y + r.btn.h / 2;
    if (it.got) {
      ctx.textAlign = 'center';
      ctx.font = `900 18px ${FONT}`;
      inkText(ctx, '✓', cx, cy, TOON.green.main, 4);
    } else if (it.done) {
      pillButton(ctx, r.btn, tr('tasks.claim'), { primary: true });
      if (r.btnAd) pillButton(ctx, r.btnAd, '×' + CFG.economy.taskAdMultiplier, { ad: true });
    }
    else {
      drawCoin(ctx, cx - 18, cy, 10);
      ctx.textAlign = 'left';
      ctx.font = `900 16px ${FONT}`;
      inkText(ctx, '+' + it.coins, cx - 4, cy + 1, '#FFFFFF', 4);
    }
  }
  ctx.textAlign = 'center';
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = C.textSoft;
  const all = ml.taskRows.every((r) => r.item.got);
  ctx.fillText(all ? tr('tasks.bonusGot') : tr('tasks.bonus', { n: CFG.tasks.bonus }), b.x + b.w / 2, b.y + b.h - 18);
}

function drawMap(ctx, S, L, now) {
  const info = S.mapView;
  const ml = mapLayout(L, info, info.scroll);
  ctx.fillStyle = C.toonBg;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ml.headH, L.W, L.H - ml.headH);
  ctx.clip();
  // испытание дня
  const d = ml.daily;
  toonRect(ctx, d.x, d.y, d.w, d.h, 20, TOON.cream, { depth: 5, gloss: false });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 20px ${FONT}`;
  inkText(ctx, tr('map.daily'), d.x + 18, d.y + 30, TOON.green.main, 4.5);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = C.textSoft;
  const st = info.daily;
  const tw = ml.dailyBtn.x - d.x - 26;
  ctx.fillText(fitText(ctx, st.streak > 0 ? tr('map.streak', { n: st.streak }) : tr('map.streak0'), tw), d.x + 18, d.y + 58);
  ctx.fillText(fitText(ctx, tr('map.dailyNew'), tw), d.x + 18, d.y + 78);
  if (st.done) {
    ctx.font = `900 16px ${FONT}`;
    ctx.textAlign = 'center';
    inkText(ctx, tr('map.done'), ml.dailyBtn.x + ml.dailyBtn.w / 2, ml.dailyBtn.y + ml.dailyBtn.h / 2, TOON.green.main, 4);
  } else pillButton(ctx, ml.dailyBtn, tr('map.play'), { primary: true });
  if (ml.taskRows.length) drawTasks(ctx, ml);
  // главы и уровни
  for (const ch of ml.chapters) {
    ctx.textAlign = 'left';
    ctx.font = `900 17px ${FONT}`;
    inkText(ctx, chapterTitle(ch.i), 18, ch.y, TOON.orange.main, 4);
  }
  for (const nd of ml.nodes) {
    if (nd.y < ml.headH - 40 || nd.y > L.H + 40) continue;
    const open = nd.n <= info.max;
    const cur = nd.n === info.max;
    const col = !open ? { main: '#E3D6C2', shade: '#D6C6AE', dark: '#BBA88C' } : cur ? TOON.orange : nd.special === 'hard' ? TOON.red : nd.special === 'big' ? TOON.purple : TOON.cream;
    toonCircle(ctx, nd.x, nd.y, nd.r, col, open ? { depth: 4 } : { depth: 0, gloss: false });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${nd.n >= 100 ? 15 : 18}px ${FONT}`;
    if (!open) {
      ctx.fillStyle = '#B5A388';
      ctx.fillText(String(nd.n), nd.x, nd.y + 1);
    } else if (cur || nd.special) inkText(ctx, String(nd.n), nd.x, nd.y, '#FFFFFF', 4);
    else {
      ctx.fillStyle = C.inkText;
      ctx.fillText(String(nd.n), nd.x, nd.y + 1);
    }
    const got = info.stars[nd.n] || 0;
    if (open && !cur) for (let i = 0; i < 3; i++) star(ctx, nd.x + (i - 1) * 13, nd.y + nd.r + 10, 6, i < got);
  }
  ctx.restore();
  // шапка
  ctx.fillStyle = C.toonBg;
  ctx.fillRect(0, 0, L.W, ml.headH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 26px ${FONT}`;
  inkText(ctx, tr('map.title'), L.W / 2, ml.headH / 2 + 2, TOON.orange.main, 5);
  star(ctx, 30, ml.headH / 2 + 2, 13, true);
  ctx.textAlign = 'left';
  ctx.font = `900 16px ${FONT}`;
  ctx.fillStyle = C.inkText;
  ctx.fillText(String(totalStars(info.stars)), 48, ml.headH / 2 + 3);
  roundButton(ctx, ml.close.x, ml.close.y, ml.close.r, false);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ml.close.x - 5, ml.close.y - 5);
  ctx.lineTo(ml.close.x + 5, ml.close.y + 5);
  ctx.moveTo(ml.close.x + 5, ml.close.y - 5);
  ctx.lineTo(ml.close.x - 5, ml.close.y + 5);
  ctx.stroke();
}

export function draw(ctx, S, L, now) {
  const { level, bank } = S;
  // при WebGL фон, доску и верёвки рисует glrender.js под этим канвасом
  if (S.gl) ctx.clearRect(0, 0, L.W, L.H);
  else if (S.flat) {
    ctx.fillStyle = C.toonBg;
    ctx.fillRect(0, 0, L.W, L.H);
  } else ctx.drawImage(background(L.W, L.H), 0, 0, L.W, L.H);

  if (L.wide) drawBalls(ctx, L, now);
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
      ctx.beginPath();
      ctx.arc(pos.x + (k - (cap - 1) / 2) * 12, pos.y + dy + 42, 3.5, 0, Math.PI * 2);
      if (k < sp.filled) {
        ctx.fillStyle = CFG.wool[sp.color].main;
        ctx.fill();
        ctx.strokeStyle = C.outline;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = C.recessEdge;
        ctx.fill();
      }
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

  drawLocks(ctx, S, L, now);
  drawFuses(ctx, S, L, now);
  drawBoosters(ctx, S, L, now);
  if (S.settingsOpen && !S.recording) drawSettings(ctx, S, L);
  if (S.cutMode) hintPill(ctx, L, tr('cut'), L.by - CFG.boardFrame);

  if (S.caption && now >= S.caption.from && now < S.caption.to) drawCaption(ctx, L, S.caption, now);

  if (S.banner && !S.intro) drawBanner(ctx, S, L, now);
  if (S.intro) drawIntro(ctx, S, L, now);
  if (S.won) drawWin(ctx, S, L, now);
  if (S.lost) drawLose(ctx, S, L, now);
  if (S.toast) drawToast(ctx, S, L, now);
  if (S.mapView) drawMap(ctx, S, L, now);
  if (S.shop.open) drawShop(ctx, S, L, now);
  if (S.offerWin) drawOffer(ctx, S, L, now);
  if (S.adShowing) drawAdOverlay(ctx, S, L);
}
