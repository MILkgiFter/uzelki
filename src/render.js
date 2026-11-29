// Рисование и геометрия экрана.
import { CFG } from './config.js';

const C = CFG.colors;

export function computeLayout(W, H, level) {
  const top = CFG.hudH + CFG.spoolAreaH + CFG.bufferAreaH;
  const pad = CFG.boardPad;
  const availW = W - pad * 2;
  const availH = H - top - pad;
  const cell = Math.min(availW / level.cols, availH / level.rows, CFG.maxCell);
  const bw = cell * level.cols;
  const bh = cell * level.rows;
  const bx = (W - bw) / 2;
  const by = top + Math.min(CFG.boardTopGap, (availH - bh) / 2);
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
  const queueLabel = { x: slots[slots.length - 1].x + CFG.spoolGap / 2 + 14, y: spoolY };
  const restart = { x: W - 34, y: CFG.hudH / 2 + 4, r: 18 };
  return { W, H, cell, bx, by, bw, bh, ropeW, peg, slots, buffer, queueLabel, restart };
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

function strokePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

export function drawRope(ctx, pts, colorIdx, w, opts = {}) {
  const wool = CFG.wool[colorIdx];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (opts.glow) {
    ctx.strokeStyle = C.highlight;
    ctx.globalAlpha = opts.glow;
    ctx.lineWidth = w * 1.9;
    strokePath(ctx, pts);
    ctx.globalAlpha = 1;
  }
  if (opts.shadow !== false) {
    ctx.save();
    ctx.translate(w * 0.2, w * 0.5);
    ctx.strokeStyle = C.shadow;
    ctx.lineWidth = w * 1.25;
    strokePath(ctx, pts);
    ctx.restore();
  }
  ctx.strokeStyle = wool.dark;
  ctx.lineWidth = w;
  strokePath(ctx, pts);
  ctx.strokeStyle = wool.main;
  ctx.lineWidth = w * 0.72;
  strokePath(ctx, pts);
  // волокна шерсти
  ctx.strokeStyle = wool.light;
  ctx.lineWidth = Math.max(2, w * 0.22);
  ctx.setLineDash([w * 0.45, w * 0.55]);
  strokePath(ctx, pts);
  ctx.setLineDash([]);
}

function drawBoard(ctx, L, level) {
  ctx.fillStyle = C.board;
  ctx.strokeStyle = C.boardEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(L.bx, L.by, L.bw, L.bh, 16);
  ctx.fill();
  ctx.stroke();
  // волокна дерева
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(L.bx, L.by, L.bw, L.bh, 16);
  ctx.clip();
  ctx.strokeStyle = C.grain;
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 7; i++) {
    const y = L.by + (L.bh * i) / 7;
    ctx.beginPath();
    ctx.moveTo(L.bx, y);
    ctx.bezierCurveTo(L.bx + L.bw * 0.3, y - 8, L.bx + L.bw * 0.6, y + 8, L.bx + L.bw, y - 3);
    ctx.stroke();
  }
  ctx.restore();
  // гвоздики
  const r = Math.max(4, L.ropeW * 0.38);
  for (let c = 0; c < level.cols; c++) {
    for (let rr = 0; rr < level.rows; rr++) {
      const [x, y] = L.peg(c, rr);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, C.pegLight);
      g.addColorStop(1, C.pegDark);
      ctx.fillStyle = g;
      ctx.strokeStyle = C.pegRim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawPegsOnTop(ctx, L, level, removed) {
  // шляпки гвоздиков, на которых сидят верёвки, рисуем поверх верёвок
  const r = Math.max(4, L.ropeW * 0.38);
  for (const rope of level.ropes) {
    if (removed.has(rope.id)) continue;
    for (const [c, rr] of rope.pts) {
      const [x, y] = L.peg(c, rr);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, C.pegLight);
      g.addColorStop(1, C.pegDark);
      ctx.fillStyle = g;
      ctx.strokeStyle = C.pegRim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawSpool(ctx, s, amount, spin) {
  const wool = CFG.wool[s.color];
  const fw = 50;
  const fh = 9;
  const coreH = 46;
  const top = s.y - coreH / 2;
  // даже пустая катушка обмотана тонким слоем — чтобы был виден её цвет
  const threadW = 22 + Math.min(1, amount) * 22;
  ctx.fillStyle = C.spoolCore;
  ctx.fillRect(s.x - 9, top, 18, coreH);
  {
    ctx.fillStyle = wool.main;
    ctx.fillRect(s.x - threadW / 2, top + 3, threadW, coreH - 6);
    ctx.strokeStyle = wool.dark;
    ctx.lineWidth = 1.5;
    const step = 7;
    const off = (spin * 12) % step;
    for (let y = top + 3 + off; y < top + coreH - 3; y += step) {
      ctx.beginPath();
      ctx.moveTo(s.x - threadW / 2, y);
      ctx.lineTo(s.x + threadW / 2, y + 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = C.spoolWood;
  ctx.beginPath();
  ctx.roundRect(s.x - fw / 2, top - fh, fw, fh, 3);
  ctx.roundRect(s.x - fw / 2, top + coreH, fw, fh, 3);
  ctx.fill();
}

function drawRestart(ctx, b) {
  ctx.fillStyle = C.button;
  ctx.strokeStyle = C.boardEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = C.textSoft;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 7.5, -Math.PI * 0.35, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  const ax = b.x + 7.5 * Math.cos(-Math.PI * 0.35);
  const ay = b.y + 7.5 * Math.sin(-Math.PI * 0.35);
  ctx.moveTo(ax - 5, ay - 2);
  ctx.lineTo(ax, ay);
  ctx.lineTo(ax + 1, ay - 5);
  ctx.stroke();
}

function drawCoil(ctx, x, y, colorIdx, r = 12) {
  const wool = CFG.wool[colorIdx];
  ctx.fillStyle = wool.main;
  ctx.strokeStyle = wool.dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = wool.light;
  ctx.lineWidth = 1.6;
  for (const k of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.ellipse(x, y + k * r, r * 0.9, r * 0.28, 0, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
  }
}

function overlay(ctx, L, alpha, title, sub) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = C.overlay;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.fillStyle = '#FFF7EA';
  ctx.textAlign = 'center';
  ctx.font = '700 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, L.W / 2, L.H / 2 - 20);
  ctx.font = '500 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(sub, L.W / 2, L.H / 2 + 24);
  ctx.globalAlpha = 1;
}

const easeOut = (t) => 1 - (1 - t) * (1 - t);

export function draw(ctx, S, L, now) {
  const { level, bank } = S;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, L.W, L.H);

  // HUD
  ctx.fillStyle = C.text;
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('Уровень ' + level.n, 18, CFG.hudH / 2 + 4);
  drawRestart(ctx, L.restart);

  // Катушки
  L.slots.forEach((pos, i) => {
    const sp = bank.slots[i];
    if (!sp) return;
    let dy = 0;
    let alpha = 1;
    const anim = S.slotAnim[i];
    if (anim) {
      const t = Math.min(1, (now - anim.start) / (anim.kind === 'leave' ? CFG.spoolLeaveMs : CFG.spoolEnterMs));
      if (anim.kind === 'leave') {
        dy = -40 * easeOut(t);
        alpha = 1 - t;
      } else {
        dy = -40 * (1 - easeOut(t));
        alpha = t;
      }
    }
    let partial = 0;
    for (const f of S.flyers) if (f.dest.spoolId === sp.id && f.total) partial += f.wound / f.total;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, dy);
    drawSpool(ctx, { x: pos.x, y: pos.y, color: sp.color }, (sp.filled + partial) / 3, S.spin[i] || 0);
    ctx.fillStyle = C.textSoft;
    ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sp.filled + '/3', pos.x, pos.y + 44);
    ctx.restore();
  });
  const left = bank.queue.length - bank.qi;
  if (left > 0) {
    ctx.fillStyle = C.textSoft;
    ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ещё ' + left, L.queueLabel.x, L.queueLabel.y);
  }

  // Буфер
  const flash = S.bufferFlash !== undefined && now - S.bufferFlash < CFG.highlightMs;
  L.buffer.forEach((pos, i) => {
    ctx.fillStyle = C.bufferSlot;
    ctx.strokeStyle = flash && Math.sin(((now - S.bufferFlash) / CFG.highlightMs) * Math.PI * 4) > 0 ? C.danger : C.bufferEdge;
    ctx.lineWidth = flash ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, CFG.bufferSlotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const it = bank.buffer[i];
    if (it && it.arrived) drawCoil(ctx, pos.x, pos.y, it.color);
  });

  drawBoard(ctx, L, level);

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
  }
  drawPegsOnTop(ctx, L, level, S.removed);

  // Летящие верёвки и клубки поверх всего
  for (const f of S.flyers) {
    if (f.ps.length < 2) continue;
    drawRope(ctx, f.ps.map((p) => [p.x, p.y]), f.color, L.ropeW);
  }
  for (const c of S.coils) {
    const t = easeOut(Math.max(0, Math.min(1, (now - c.start) / CFG.coilFlyMs)));
    const x = c.from.x + (c.to.x - c.from.x) * t;
    const y = c.from.y + (c.to.y - c.from.y) * t - Math.sin(t * Math.PI) * 30;
    drawCoil(ctx, x, y, c.color, 12 * (1 - 0.3 * t));
  }

  if (S.won) overlay(ctx, L, Math.min(1, (now - S.endAt) / 300), 'Распутано!', 'Тапни, чтобы продолжить');
  if (S.lost) overlay(ctx, L, Math.min(1, (now - S.endAt) / 300), 'Узел затянулся', 'Буфер полон. Тапни, чтобы начать заново');
}
