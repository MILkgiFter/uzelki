// Верлет-верёвка: слетает с гвоздиков и втягивается в катушку. Без DOM.
import { CFG } from './config.js';

function resample(points, seg) {
  const out = [{ x: points[0][0], y: points[0][1] }];
  let carry = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    let d = seg - carry;
    while (d <= len) {
      const t = d / len;
      out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
      d += seg;
    }
    carry = len - (d - seg);
  }
  const last = points[points.length - 1];
  out.push({ x: last[0], y: last[1] });
  return out;
}

// points — ломаная верёвки в пикселях, target — {x, y} катушки
export function makeFlyer(points, color, target) {
  const P = CFG.phys;
  let pts = points;
  // голова — конец, ближайший к катушке
  const a = points[0];
  const b = points[points.length - 1];
  if (Math.hypot(b[0] - target.x, b[1] - target.y) < Math.hypot(a[0] - target.x, a[1] - target.y)) {
    pts = [...points].reverse();
  }
  const ps = resample(pts, P.seg).map((p) => {
    // лёгкий подскок вверх с разбросом: верёвка «срывается» с гвоздиков
    const vy = -P.popImpulse * (0.7 + Math.random() * 0.6);
    const vx = (Math.random() - 0.5) * 120;
    const dt = 1 / 60;
    return { x: p.x, y: p.y, px: p.x - vx * dt, py: p.y - vy * dt };
  });
  return { color, ps, seg: P.seg, t: 0, speed: 0, target, wound: 0, done: false };
}

// Возвращает, сколько частиц намоталось за шаг
export function stepFlyer(f, dt) {
  const P = CFG.phys;
  f.t += dt * 1000;
  const pulling = f.t > P.popMs;

  // интегрирование
  for (let i = 0; i < f.ps.length; i++) {
    const p = f.ps[i];
    if (pulling && i === 0) continue;
    const vx = (p.x - p.px) * P.damping;
    const vy = (p.y - p.py) * P.damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + P.gravity * dt * dt;
  }

  // голову тянет к катушке с ускорением
  if (pulling && f.ps.length) {
    f.speed = Math.min(f.speed + P.pullAccel * dt, P.pullSpeed * 2);
    const h = f.ps[0];
    const dx = f.target.x - h.x;
    const dy = f.target.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    const step = Math.min(d, (P.pullSpeed * 0.4 + f.speed) * dt);
    h.px = h.x;
    h.py = h.y;
    h.x += (dx / d) * step;
    h.y += (dy / d) * step;
  }

  // ограничения длины
  for (let k = 0; k < P.iterations; k++) {
    for (let i = 0; i < f.ps.length - 1; i++) {
      const a = f.ps[i];
      const b = f.ps[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - f.seg) / d;
      if (pulling && i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }
  }

  // намотка
  let wound = 0;
  while (pulling && f.ps.length && Math.hypot(f.ps[0].x - f.target.x, f.ps[0].y - f.target.y) < P.windRadius) {
    f.ps.shift();
    wound++;
  }
  f.wound += wound;
  if (!f.ps.length) f.done = true;
  return wound;
}
