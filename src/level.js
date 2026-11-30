// Модель уровня: гвоздики, верёвки, пересечения, генератор. Без DOM и Canvas.
import { CFG } from './config.js';
import { SPOOL_CAP, createBank, cloneBank, placeInstant, bankDone, canPlace } from './spools.js';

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

// ---------- Форма верёвки ----------
// Отрезок между гвоздиками — дуга (квадратичная кривая) с прогибом sag: доля длины, знак — в какую сторону.
// Пересечения, попадание пальцем и рисование считаются по одной и той же кривой — картинка не врёт.
export function segmentCurve(a, b, sag = 0, n = CFG.shape.samples) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  // контрольная точка на удвоенном прогибе: вершина дуги отстоит от хорды на sag·len
  const cx = (a[0] + b[0]) / 2 + (-dy / len) * sag * len * 2;
  const cy = (a[1] + b[1]) / 2 + (dx / len) * sag * len * 2;
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]]);
  }
  return out;
}

// Ломаная по всей верёвке (в клетках доски), кэшируется на объекте
export function ropePath(rope) {
  if (rope._path) return rope._path;
  // верёвка перекрученной пары: подход от гвоздика к общей оси, общая ось-дуга, отход к гвоздику
  if (rope.via) {
    const { c0, c1, sag } = rope.via;
    const [a, b] = rope.pts;
    const lead = segmentCurve(a, c0, 0, 4);
    const mid = segmentCurve(c0, c1, sag);
    const tail = segmentCurve(c1, b, 0, 4);
    rope._path = [...lead, ...mid.slice(1), ...tail.slice(1)];
    return rope._path;
  }
  const sags = rope.sags || [];
  const out = [];
  for (let i = 0; i < rope.pts.length - 1; i++) {
    const seg = segmentCurve(rope.pts[i], rope.pts[i + 1], sags[i] || 0);
    if (i > 0) seg.shift();
    out.push(...seg);
  }
  rope._path = out;
  return out;
}

function bbox(path) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of path) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

export function polylinesCross(pa, pb) {
  const A = bbox(pa);
  const B = bbox(pb);
  if (A[2] < B[0] || B[2] < A[0] || A[3] < B[1] || B[3] < A[1]) return false;
  for (let i = 0; i < pa.length - 1; i++) {
    for (let j = 0; j < pb.length - 1; j++) {
      if (segmentsTouch(pa[i], pa[i + 1], pb[j], pb[j + 1])) return true;
    }
  }
  return false;
}

function pointSegDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

export function pointPathDist(p, path) {
  let d = Infinity;
  for (let i = 0; i < path.length - 1; i++) d = Math.min(d, pointSegDist(p, path[i], path[i + 1]));
  return d;
}

// Минимальное расстояние между двумя ломаными (0 — если пересекаются)
export function pathsDist(pa, pb) {
  if (polylinesCross(pa, pb)) return 0;
  let d = Infinity;
  for (const p of pa) d = Math.min(d, pointPathDist(p, pb));
  for (const p of pb) d = Math.min(d, pointPathDist(p, pa));
  return d;
}

function selfCross(path) {
  for (let i = 0; i < path.length - 1; i++) {
    for (let j = i + 2; j < path.length - 1; j++) {
      if (segmentsTouch(path[i], path[i + 1], path[j], path[j + 1])) return true;
    }
  }
  return false;
}

export function ropesCross(a, b) {
  return polylinesCross(ropePath(a), ropePath(b));
}

// Для каждой верёвки — список id верёвок, с которыми она пересекается
export function buildCrossings(ropes) {
  const map = new Map(ropes.map((r) => [r.id, []]));
  for (let i = 0; i < ropes.length; i++) {
    for (let j = i + 1; j < ropes.length; j++) {
      if (ropes[i].twin === ropes[j].id) continue; // пара обвита сама с собой — это не «сверху»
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
function blockersOne(level, crossings, removed, rope) {
  return crossings
    .get(rope.id)
    .filter((id) => !removed.has(id) && level.ropes.find((r) => r.id === id).z > rope.z);
}

// Что снимается вместе с верёвкой: она сама или вся перекрученная пара
export function unitOf(level, ropeId) {
  const rope = level.ropes.find((r) => r.id === ropeId);
  if (rope.twin === undefined) return [rope];
  const twin = level.ropes.find((r) => r.id === rope.twin);
  return rope.id < twin.id ? [rope, twin] : [twin, rope];
}

// Верёвки, которые лежат сверху на верёвке (для пары — на любой из двух) и ещё не сняты
export function blockersOf(level, crossings, removed, ropeId) {
  const unit = unitOf(level, ropeId);
  const ids = new Set(unit.map((r) => r.id));
  const out = new Set();
  for (const r of unit) for (const b of blockersOne(level, crossings, removed, r)) if (!ids.has(b)) out.add(b);
  return [...out];
}

// Единицы снятия: одиночные верёвки и пары (по одному разу)
export function units(level) {
  return level.ropes.filter((r) => r.twin === undefined || r.id < r.twin).map((r) => unitOf(level, r.id));
}

export function canRemove(level, crossings, removed, ropeId) {
  return !removed.has(ropeId) && blockersOf(level, crossings, removed, ropeId).length === 0;
}

// Параметры сложности для уровня n (с 1)
export function levelParams(n) {
  const L = CFG.levels;
  const spools = n === 1 ? 1 : n <= 3 ? 2 : Math.min(2 + Math.floor((n - 2) / L.spoolEvery), L.maxSpools);
  const ropes = spools * SPOOL_CAP;
  const colors = Math.min(spools, n <= 3 ? spools : 2 + Math.floor(n / L.colorEvery), L.maxColors);
  const slots = Math.min(spools, L.slots);
  const cols = ropes <= 3 ? 4 : ropes <= 9 ? 5 : 6;
  const rows = cols + (ropes <= 3 ? 1 : 2);
  const maxPts = n <= 2 ? 2 : 3;
  const bufferCap = n < L.smallBufferFrom ? L.bufferCap : L.bufferCapLate;
  const crossTarget = Math.max(1, Math.round(ropes * (0.8 + Math.min(n, 20) * 0.05)));
  const pairs = n >= L.pairs2From ? 2 : n >= L.pairsFrom ? 1 : 0;
  return { ropes, spools, colors, slots, bufferCap, cols, rows, maxPts, crossTarget, pairs };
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

// Подходит ли верёвка к уже уложенным: картинка должна однозначно читаться
function fits(rope, placed, p) {
  const Sh = CFG.shape;
  const path = ropePath(rope);
  if (selfCross(path)) return false;
  for (const [x, y] of path) {
    if (x < -Sh.edge || y < -Sh.edge || x > p.cols - 1 + Sh.edge || y > p.rows - 1 + Sh.edge) return false;
  }
  for (const o of placed) {
    if (o.id === rope.twin) continue;
    const op = ropePath(o);
    // ни одна верёвка не проходит по чужому гвоздику
    for (const q of o.pts) if (pointPathDist(q, path) < Sh.pegClear) return false;
    for (const q of rope.pts) if (pointPathDist(q, op) < Sh.pegClear) return false;
    // не пересекаются — значит, видно зазор
    const d = pathsDist(path, op);
    if (d > 0 && d < Sh.ropeClear) return false;
  }
  return true;
}

function buildRope(rng, p, used, placed, id) {
  const free = [];
  for (let c = 0; c < p.cols; c++) {
    for (let r = 0; r < p.rows; r++) if (!used.has(c + ',' + r)) free.push([c, r]);
  }
  if (free.length < 2) return null;
  const Sh = CFG.shape;
  for (let attempt = 0; attempt < Sh.tries; attempt++) {
    const len = 2 + Math.floor(rng() * (p.maxPts - 1));
    const pts = [free[Math.floor(rng() * free.length)]];
    const taken = new Set([pts[0].join(',')]);
    for (let k = 1; k < len; k++) {
      const last = pts[pts.length - 1];
      const options = free.filter((q) => {
        if (taken.has(q.join(','))) return false;
        if (!goodStep(last, q)) return false;
        const dist = Math.hypot(q[0] - last[0], q[1] - last[1]);
        if (dist < Sh.minSpan) return false;
        // без острого разворота назад
        if (pts.length >= 2) {
          const prev = pts[pts.length - 2];
          const v1 = [prev[0] - last[0], prev[1] - last[1]];
          const v2 = [q[0] - last[0], q[1] - last[1]];
          const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2));
          if (cos > 0.5) return false;
        }
        return true;
      });
      if (!options.length) break;
      const q = options[Math.floor(rng() * options.length)];
      pts.push(q);
      taken.add(q.join(','));
    }
    if (pts.length < 2) continue;
    // прогиб каждого отрезка: случайная сторона и сила — верёвка мягкая, а не палка
    const sags = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const m = Sh.sagMin + rng() * (Sh.sagMax - Sh.sagMin);
      sags.push(rng() < 0.5 ? -m : m);
    }
    const rope = { id, pts, sags, z: id, color: 0 };
    if (fits(rope, placed, p)) return rope;
  }
  return null;
}

// Перекрученная пара: две верёвки от соседних гвоздиков к соседним гвоздикам, посередине — общая ось
function buildPair(rng, p, used, placed, id) {
  const Sh = CFG.shape;
  const free = [];
  for (let c = 0; c < p.cols; c++) {
    for (let r = 0; r < p.rows; r++) if (!used.has(c + ',' + r)) free.push([c, r]);
  }
  const isFree = (q) => q[0] >= 0 && q[1] >= 0 && q[0] < p.cols && q[1] < p.rows && !used.has(q.join(','));
  const dirs = [[1, 0], [0, 1]];
  for (let attempt = 0; attempt < Sh.tries; attempt++) {
    const p1 = free[Math.floor(rng() * free.length)];
    const d = dirs[Math.floor(rng() * 2)];
    const p2 = [p1[0] + d[0], p1[1] + d[1]];
    if (!isFree(p2)) continue;
    const q1 = free[Math.floor(rng() * free.length)];
    const q2 = [q1[0] + d[0], q1[1] + d[1]];
    if (!isFree(q2) || [p1, p2].some((a) => [q1, q2].some((b) => a[0] === b[0] && a[1] === b[1]))) continue;
    const vx = q1[0] - p1[0];
    const vy = q1[1] - p1[1];
    const len = Math.hypot(vx, vy);
    if (len < Sh.pairMinSpan || Math.abs((vx * d[0] + vy * d[1]) / len) > 0.5) continue;
    const mp = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    const mq = [(q1[0] + q2[0]) / 2, (q1[1] + q2[1]) / 2];
    const ux = (mq[0] - mp[0]) / len;
    const uy = (mq[1] - mp[1]) / len;
    const via = {
      c0: [mp[0] + ux * Sh.pairLead, mp[1] + uy * Sh.pairLead],
      c1: [mq[0] - ux * Sh.pairLead, mq[1] - uy * Sh.pairLead],
      sag: (rng() < 0.5 ? -1 : 1) * (Sh.sagMin * 0.5 + rng() * Sh.sagMin),
    };
    const a = { id, pts: [p1, q1], via, twin: id + 1, z: id, color: 0 };
    const b = { id: id + 1, pts: [p2, q2], via, twin: id, z: id + 1, color: 0 };
    if (fits(a, placed, p) && fits(b, placed, p)) return [a, b];
  }
  return null;
}

function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Раскрасить верёвки тройками и собрать очередь катушек
function paint(rng, ropes, p) {
  const palette = shuffle(rng, CFG.wool.map((_, i) => i)).slice(0, p.colors);
  const tasks = [];
  for (let i = 0; i < p.spools; i++) tasks.push(palette[i % palette.length]);
  const ropeColors = shuffle(rng, tasks.flatMap((c) => Array(SPOOL_CAP).fill(c)));
  ropes.forEach((r, i) => (r.color = ropeColors[i]));
  return shuffle(rng, [...tasks]);
}

// Укладка: верёвки кладутся снизу вверх. Потом подбираются цвета и очередь катушек,
// при которых уровень проходим с буфером (проверяет солвер).
export function generateLevel(n) {
  const p = levelParams(n);
  const rng = makeRng(n * 7919 + 13);
  const target = lossTarget(n);
  let best = null;
  let bestDiff = Infinity;
  let found = 0;
  for (let a = 0; a < CFG.gen.attempts && found < CFG.gen.candidates; a++) {
    const ropes = layRopes(rng, p);
    for (let k = 0; k < CFG.gen.paintAttempts && found < CFG.gen.candidates; k++) {
      const queue = paint(rng, ropes, p);
      const level = finish(n, p, ropes, queue);
      if (!solve(level)) continue;
      found++;
      const diff = Math.abs(randomLossRate(level, rng, CFG.gen.simTrials) - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = level;
      }
      if (diff <= CFG.gen.lossTolerance) return best;
    }
  }
  if (best) return best;
  throw new Error('Не удалось сгенерировать уровень ' + n);
}

// Желаемая доля проигрышей при случайных тапах (мера сложности)
export function lossTarget(n) {
  const d = CFG.difficulty;
  if (n <= d.easyUntil) return 0;
  if (n % 10 === 0) return d.hard;
  return Math.min(d.max, d.base + (n - d.easyUntil - 1) * d.step);
}

// Сколько раз из trials случайные тапы заводят в тупик
export function randomLossRate(level, rng, trials) {
  const crossings = buildCrossings(level.ropes);
  let lose = 0;
  for (let t = 0; t < trials; t++) {
    const b = createBank(level.queue, level.slots, level.bufferCap);
    const removed = new Set();
    const all = units(level);
    while (removed.size < level.ropes.length) {
      const free = all.filter((u) => canRemove(level, crossings, removed, u[0].id) && canPlaceUnit(b, u));
      if (!free.length) {
        lose++;
        break;
      }
      const u = free[Math.floor(rng() * free.length)];
      for (const r of u) {
        placeInstant(b, r.color);
        removed.add(r.id);
      }
    }
  }
  return lose / trials;
}

function finish(n, p, ropes, queue) {
  return {
    n,
    cols: p.cols,
    rows: p.rows,
    ropes: ropes.map((r) => ({ ...r })),
    queue,
    slots: p.slots,
    bufferCap: p.bufferCap,
  };
}

function layRopes(rng, p) {
  let best = null;
  let bestScore = Infinity;
  for (let a = 0; a < CFG.gen.attempts; a++) {
    const used = new Set();
    const ropes = [];
    // где в стопке будут пары (снизу вверх): случайные места, не последние
    const pairAt = new Set();
    while (pairAt.size < p.pairs && p.ropes >= 4) pairAt.add(Math.floor(rng() * (p.ropes - 1)));
    let fail = false;
    for (let i = 0; i < p.ropes && !fail; i++) {
      let made = null;
      if (pairAt.has(i) && i + 1 < p.ropes) made = buildPair(rng, p, used, ropes, i);
      if (!made) {
        const rope = buildRope(rng, p, used, ropes, i);
        made = rope ? [rope] : null;
      }
      if (!made) {
        fail = true;
        break;
      }
      for (const r of made) {
        r.pts.forEach((q) => used.add(q.join(',')));
        ropes.push(r);
      }
      i += made.length - 1;
    }
    if (fail || ropes.length !== p.ropes) continue;
    if (ropes.filter((r) => r.twin !== undefined).length < p.pairs * 2 && a < CFG.gen.attempts - 1) continue;
    const cross = countCrossings(ropes);
    if (cross < 1) continue;
    const score = Math.abs(cross - p.crossTarget);
    if (score < bestScore) {
      bestScore = score;
      best = ropes;
      if (score === 0) break;
    }
  }
  if (!best) throw new Error('Не удалось уложить верёвки');
  return best;
}

// Поиск в глубину по порядку снятия с учётом катушек и буфера.
// Возвращает порядок id верёвок (решение) или null.
export function solve(level) {
  const crossings = buildCrossings(level.ropes);
  const N = level.ropes.length;
  const full = (1 << N) - 1;
  const seen = new Set();
  const key = (mask, b) =>
    mask + '|' + b.qi + '|' +
    b.slots.map((s) => (s ? s.color + ':' + s.filled : '-')).join(',') + '|' +
    b.buffer.map((x) => (x ? x.color : '-')).sort().join('');

  function dfs(mask, b, path) {
    if (mask === full) return bankDone(b) ? path : null;
    const k = key(mask, b);
    if (seen.has(k) || seen.size > CFG.levels.solverBudget) return null;
    seen.add(k);
    const removed = new Set();
    for (let i = 0; i < N; i++) if (mask & (1 << i)) removed.add(i);
    const free = units(level).filter((u) => canRemove(level, crossings, removed, u[0].id));
    // сначала пробуем то, что сразу ложится на катушку
    free.sort((x, y) => Number(spoolOpen(b, y[0].color)) - Number(spoolOpen(b, x[0].color)));
    for (const u of free) {
      const nb = cloneBank(b);
      if (!u.every((r) => placeInstant(nb, r.color))) continue;
      let m = mask;
      for (const r of u) m |= 1 << r.id;
      const res = dfs(m, nb, [...path, u[0].id]);
      if (res) return res;
    }
    return null;
  }
  return dfs(0, createBank(level.queue, level.slots, level.bufferCap), []);
}

// Поместятся ли все верёвки единицы (пара — обе) на катушки/в буфер
export function canPlaceUnit(b, unit) {
  if (unit.length === 1) return canPlace(b, unit[0].color);
  const t = cloneBank(b);
  return unit.every((r) => placeInstant(t, r.color));
}

function spoolOpen(b, color) {
  return b.slots.some((s) => s && !s.full && s.color === color && s.reserved < SPOOL_CAP);
}
