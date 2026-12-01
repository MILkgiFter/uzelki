// Механика «распутать»: концы верёвок переставляются на свободные лунки; распутанная верёвка улетает.
// Чистая логика, без DOM. Верёвка — { id, pts: [a, b], sags: [s], z, color }, как в level.js,
// поэтому рисование и физика укладки работают без изменений.
import { CFG } from './config.js';
import { makeRng, ropePath, polylinesCross, pointPathDist, levelParams } from './level.js';
import { SPOOL_CAP } from './spools.js';

const U = () => CFG.untangle;
const key = (q) => q[0] + ',' + q[1];

// Сбросить кэш формы после перестановки конца
export function touch(rope) {
  delete rope._path;
}

// Запутаны ли две верёвки: пути пересекаются или одна лежит на гвоздике другой
export function ropesTangled(a, b) {
  const pa = ropePath(a);
  const pb = ropePath(b);
  if (polylinesCross(pa, pb)) return true;
  for (const q of b.pts) if (pointPathDist(q, pa) < U().pegClear) return true;
  for (const q of a.pts) if (pointPathDist(q, pb) < U().pegClear) return true;
  return false;
}

// Для каждой верёвки на доске — с кем она запутана
export function tangleMap(ropes) {
  const m = new Map(ropes.map((r) => [r.id, new Set()]));
  for (let i = 0; i < ropes.length; i++) {
    for (let j = i + 1; j < ropes.length; j++) {
      if (ropesTangled(ropes[i], ropes[j])) {
        m.get(ropes[i].id).add(ropes[j].id);
        m.get(ropes[j].id).add(ropes[i].id);
      }
    }
  }
  return m;
}

export function freeRopes(ropes) {
  const m = tangleMap(ropes);
  return ropes.filter((r) => m.get(r.id).size === 0).map((r) => r.id);
}

// Занятые лунки (концами верёвок на доске)
export function occupied(ropes) {
  const s = new Set();
  for (const r of ropes) for (const q of r.pts) s.add(key(q));
  return s;
}

export function isEmptyHole(ropes, q, cols, rows) {
  if (q[0] < 0 || q[1] < 0 || q[0] >= cols || q[1] >= rows) return false;
  return !occupied(ropes).has(key(q));
}

// Можно ли поставить конец верёвки в лунку q (длина верёвки в пределах)
export function canMoveTo(ropes, rope, end, q, cols, rows) {
  if (!isEmptyHole(ropes, q, cols, rows)) return false;
  const other = rope.pts[1 - end];
  const d = Math.hypot(q[0] - other[0], q[1] - other[1]);
  return d >= U().minLen && d <= U().maxLen;
}

// Переставить конец: верёвка встаёт поверх остальных (её двигали последней)
export function applyMove(ropes, move, topZ) {
  const rope = ropes.find((r) => r.id === move.id);
  rope.pts[move.end] = move.to.slice();
  rope.z = topZ;
  touch(rope);
  return rope;
}

// ---------- Генератор ----------

export function untangleParams(n) {
  const base = levelParams(n);
  const ropes = base.ropes;
  const cols = ropes <= 3 ? 4 : ropes <= 6 ? 5 : 6;
  const rows = cols + 2;
  const scramble = Math.min(U().scrambleMax, Math.max(2, Math.round(ropes * (0.35 + Math.min(n, 30) * 0.015))));
  const slack = n <= 3 ? 4 : n <= 10 ? 3 : 2;
  return { ...base, cols, rows, scramble, slack };
}

function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function allHoles(p) {
  const h = [];
  for (let c = 0; c < p.cols; c++) for (let r = 0; r < p.rows; r++) h.push([c, r]);
  return h;
}

// Распутанная раскладка: верёвки по одной, ни одного пересечения
function untangledLayout(rng, p) {
  const holes = allHoles(p);
  for (let attempt = 0; attempt < 60; attempt++) {
    const ropes = [];
    let ok = true;
    for (let i = 0; i < p.ropes && ok; i++) {
      let placed = false;
      for (let t = 0; t < 80 && !placed; t++) {
        const occ = occupied(ropes);
        const free = holes.filter((q) => !occ.has(key(q)));
        const a = free[Math.floor(rng() * free.length)];
        const cand = free.filter((q) => {
          const d = Math.hypot(q[0] - a[0], q[1] - a[1]);
          return q !== a && d >= U().minLen && d <= U().startMaxLen;
        });
        if (!cand.length) continue;
        const b = cand[Math.floor(rng() * cand.length)];
        const sag = (rng() < 0.5 ? -1 : 1) * (U().sagMin + rng() * (U().sagMax - U().sagMin));
        const rope = { id: i, pts: [a.slice(), b.slice()], sags: [sag], z: i, color: 0 };
        if (ropes.every((o) => !ropesTangled(rope, o))) {
          ropes.push(rope);
          placed = true;
        }
      }
      if (!placed) ok = false;
    }
    if (ok) return ropes;
  }
  return null;
}

// Сколько верёвок запутано
function tangledCount(ropes) {
  let n = 0;
  for (const set of tangleMap(ropes).values()) if (set.size) n++;
  return n;
}

// Запутать перестановками: сначала двигаем ещё свободные верёвки, выбираем ход,
// который запутывает сильнее всего. Возвращает историю ходов.
function scramble(rng, ropes, p) {
  const holes = allHoles(p);
  const history = [];
  let z = ropes.length;
  for (let t = 0; t < p.scramble * 6; t++) {
    const free = freeRopes(ropes);
    if (history.length >= p.scramble && free.length === 0) break;
    const pool = free.length && rng() < 0.85 ? ropes.filter((r) => free.includes(r.id)) : ropes;
    const rope = pool[Math.floor(rng() * pool.length)];
    const end = rng() < 0.5 ? 0 : 1;
    const targets = shuffle(rng, holes.filter((q) => canMoveTo(ropes, rope, end, q, p.cols, p.rows))).slice(0, 10);
    if (!targets.length) continue;
    let pick = targets[0];
    let best = -1;
    const from = rope.pts[end];
    for (const q of targets) {
      rope.pts[end] = q;
      touch(rope);
      const score = tangledCount(ropes) + rng() * 0.5;
      if (score > best) {
        best = score;
        pick = q;
      }
    }
    rope.pts[end] = from;
    touch(rope);
    applyMove(ropes, { id: rope.id, end, to: pick }, z++);
    history.push({ id: rope.id, end, from: from.slice(), to: pick.slice() });
  }
  return history;
}

function paint(rng, ropes, p) {
  const palette = shuffle(rng, CFG.wool.map((_, i) => i)).slice(0, p.colors);
  const tasks = [];
  for (let i = 0; i < p.spools; i++) tasks.push(palette[i % palette.length]);
  const colors = shuffle(rng, tasks.flatMap((c) => Array(SPOOL_CAP).fill(c)));
  ropes.forEach((r, i) => (r.color = colors[i]));
  return shuffle(rng, [...tasks]);
}

export function generateUntangle(n) {
  const p = untangleParams(n);
  const rng = makeRng(n * 104729 + 7);
  for (let attempt = 0; attempt < 30; attempt++) {
    const ropes = untangledLayout(rng, p);
    if (!ropes) continue;
    const history = scramble(rng, ropes, p);
    if (freeRopes(ropes).length > 0 || history.length === 0) continue;
    const queue = paint(rng, ropes, p);
    // решение: те же ходы в обратном порядке
    const solution = history
      .slice()
      .reverse()
      .map((m) => ({ id: m.id, end: m.end, to: m.from }));
    for (const r of ropes) touch(r);
    return {
      n,
      mode: 'untangle',
      cols: p.cols,
      rows: p.rows,
      ropes,
      queue,
      slots: p.slots,
      bufferCap: p.bufferCap,
      moves: solution.length + p.slack,
      solution,
    };
  }
  throw new Error('Не удалось сгенерировать уровень ' + n);
}
