// Модель уровня: гвоздики, верёвки, пересечения, генератор. Без DOM и Canvas.
import { CFG } from './config.js';

// Детерминированный ГПСЧ (mulberry32)
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function orient(a, b, c) {
  return Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
}

function onSegment(a, b, c) {
  return (
    Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1])
  );
}

// Касаются ли отрезки p1p2 и p3p4 (включая касание концами и наложение)
export function segmentsTouch(p1, p2, p3, p4) {
  const d1 = orient(p3, p4, p1);
  const d2 = orient(p3, p4, p2);
  const d3 = orient(p1, p2, p3);
  const d4 = orient(p1, p2, p4);
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  if (d1 === 0 && onSegment(p3, p4, p1)) return true;
  if (d2 === 0 && onSegment(p3, p4, p2)) return true;
  if (d3 === 0 && onSegment(p1, p2, p3)) return true;
  if (d4 === 0 && onSegment(p1, p2, p4)) return true;
  return false;
}

export function ropesCross(a, b) {
  for (let i = 0; i < a.pts.length - 1; i++) {
    for (let j = 0; j < b.pts.length - 1; j++) {
      if (segmentsTouch(a.pts[i], a.pts[i + 1], b.pts[j], b.pts[j + 1])) return true;
    }
  }
  return false;
}

// Для каждой верёвки — список id верёвок, с которыми она пересекается
export function buildCrossings(ropes) {
  const map = new Map(ropes.map((r) => [r.id, []]));
  for (let i = 0; i < ropes.length; i++) {
    for (let j = i + 1; j < ropes.length; j++) {
      if (ropesCross(ropes[i], ropes[j])) {
        map.get(ropes[i].id).push(ropes[j].id);
        map.get(ropes[j].id).push(ropes[i].id);
      }
    }
  }
  return map;
}

export function countCrossings(ropes) {
  let n = 0;
  for (const list of buildCrossings(ropes).values()) n += list.length;
  return n / 2;
}

// Верёвки, которые лежат сверху на ropeId и ещё не сняты
export function blockersOf(level, crossings, removed, ropeId) {
  const rope = level.ropes.find((r) => r.id === ropeId);
  return crossings
    .get(ropeId)
    .filter((id) => !removed.has(id) && level.ropes.find((r) => r.id === id).z > rope.z);
}

export function canRemove(level, crossings, removed, ropeId) {
  return !removed.has(ropeId) && blockersOf(level, crossings, removed, ropeId).length === 0;
}

// Параметры сложности для уровня n (с 1)
export function levelParams(n) {
  const ropes = n === 1 ? 2 : n === 2 ? 3 : Math.min(3 + Math.floor((n - 1) * 0.5), 13);
  const cols = n <= 3 ? 4 : n <= 10 ? 5 : 6;
  const rows = cols + (n <= 3 ? 1 : 2);
  const colors = Math.min(2 + Math.floor((n + 1) / 3), CFG.wool.length);
  const maxPts = n <= 2 ? 2 : n <= 6 ? 3 : 4;
  const crossTarget = Math.max(1, Math.round(ropes * (0.7 + Math.min(n, 20) * 0.04)));
  return { ropes, cols, rows, colors, maxPts, crossTarget };
}

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

// Отрезок не проходит через другие гвоздики (кроме концов) и не слишком длинный
function goodStep(a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return false;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 3) return false;
  return gcd(dx, dy) === 1;
}

function buildRope(rng, p, used, id) {
  const free = [];
  for (let c = 0; c < p.cols; c++) {
    for (let r = 0; r < p.rows; r++) if (!used.has(c + ',' + r)) free.push([c, r]);
  }
  if (free.length < 2) return null;
  const len = 2 + Math.floor(rng() * (p.maxPts - 1));
  const pts = [free[Math.floor(rng() * free.length)]];
  const taken = new Set([pts[0].join(',')]);
  for (let k = 1; k < len; k++) {
    const last = pts[pts.length - 1];
    const options = free.filter((q) => {
      if (taken.has(q.join(','))) return false;
      if (!goodStep(last, q)) return false;
      // без самопересечений
      for (let i = 0; i < pts.length - 2; i++) {
        if (segmentsTouch(pts[i], pts[i + 1], last, q)) return false;
      }
      // без острого разворота назад (выглядит как наложение)
      if (pts.length >= 2) {
        const prev = pts[pts.length - 2];
        const v1 = [prev[0] - last[0], prev[1] - last[1]];
        const v2 = [q[0] - last[0], q[1] - last[1]];
        const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2));
        if (cos > 0.75) return false;
      }
      return true;
    });
    if (!options.length) break;
    const q = options[Math.floor(rng() * options.length)];
    pts.push(q);
    taken.add(q.join(','));
  }
  if (pts.length < 2) return null;
  return { id, pts, z: id, color: 0 };
}

// Уровень решаем по построению: верёвки кладутся снизу вверх, снимать можно сверху вниз.
export function generateLevel(n) {
  const p = levelParams(n);
  const rng = makeRng(n * 7919 + 13);
  let best = null;
  let bestScore = Infinity;
  for (let a = 0; a < CFG.gen.attempts; a++) {
    const used = new Set();
    const ropes = [];
    for (let i = 0; i < p.ropes; i++) {
      const rope = buildRope(rng, p, used, i);
      if (!rope) break;
      rope.pts.forEach((q) => used.add(q.join(',')));
      ropes.push(rope);
    }
    if (ropes.length !== p.ropes) continue;
    const cross = countCrossings(ropes);
    if (cross < 1) continue;
    const score = Math.abs(cross - p.crossTarget);
    if (score < bestScore) {
      bestScore = score;
      best = ropes;
      if (score === 0) break;
    }
  }
  // Цвета: перемешанные по кругу, чтобы все цвета уровня встречались
  const palette = [];
  for (let i = 0; i < p.colors; i++) palette.push(i);
  for (let i = palette.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [palette[i], palette[j]] = [palette[j], palette[i]];
  }
  best.forEach((r, i) => (r.color = palette[i % palette.length]));
  const colors = [...new Set(best.map((r) => r.color))].sort((x, y) => x - y);
  return { n, cols: p.cols, rows: p.rows, ropes: best, colors };
}

// Жадно снимает всё, что можно; true — если доска очищается
export function isSolvable(level) {
  const crossings = buildCrossings(level.ropes);
  const removed = new Set();
  let progress = true;
  while (progress) {
    progress = false;
    for (const r of level.ropes) {
      if (canRemove(level, crossings, removed, r.id)) {
        removed.add(r.id);
        progress = true;
      }
    }
  }
  return removed.size === level.ropes.length;
}
