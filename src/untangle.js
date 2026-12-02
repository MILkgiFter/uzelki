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

// Запутаны ли две верёвки: только если их пути видимо пересекаются
export function ropesTangled(a, b) {
  return polylinesCross(ropePath(a), ropePath(b));
}

// Верёвка лежит на чужом гвоздике (или чужая — на её) — такую раскладку не допускаем вовсе
export function ropesFoul(a, b) {
  const pa = ropePath(a);
  const pb = ropePath(b);
  for (const q of b.pts) if (pointPathDist(q, pa) < U().pegClear) return true;
  for (const q of a.pts) if (pointPathDist(q, pb) < U().pegClear) return true;
  return false;
}

// Верёвка проходит через камень (stones — Set ключей «c,r») — так нельзя, как и через чужой гвоздик
export function overStone(rope, stones) {
  if (!stones || !stones.size) return false;
  const pa = ropePath(rope);
  for (const k of stones) {
    const q = k.split(',').map(Number);
    if (pointPathDist(q, pa) < U().pegClear) return true;
  }
  return false;
}

// Замок на конце верёвки (механика «Замок»): сколько ещё верёвок надо распутать, чтобы он открылся.
// locks — [{ id, end, n }], removed — сколько верёвок уже снято с доски
export function lockLeft(locks, id, end, removed) {
  const l = (locks || []).find((k) => k.id === id && k.end === end);
  return l ? Math.max(0, l.n - removed) : 0;
}

// На каком ходу решения снимается каждая верёвка (1 — после первого хода). Для бомб-фитилей.
export function removalSteps(ropes0, solution) {
  let ropes = ropes0.map((r) => ({ ...r, pts: r.pts.map((q) => q.slice()), sags: (r.sags || []).slice() }));
  const out = new Map();
  let z = 1000;
  solution.forEach((m, i) => {
    applyMove(ropes, m, z++);
    for (;;) {
      const free = new Set(freeRopes(ropes));
      if (!free.size) break;
      for (const id of free) out.set(id, i + 1);
      ropes = ropes.filter((r) => !free.has(r.id));
    }
  });
  return out;
}

// Точки пересечений между верёвками на доске (в клетках) — чтобы показать игроку узлы
export function crossingPoints(ropes) {
  const out = [];
  for (let i = 0; i < ropes.length; i++) {
    const pa = ropePath(ropes[i]);
    for (let j = i + 1; j < ropes.length; j++) {
      const pb = ropePath(ropes[j]);
      for (let a = 0; a < pa.length - 1; a++) {
        for (let b = 0; b < pb.length - 1; b++) {
          const p = segIntersection(pa[a], pa[a + 1], pb[b], pb[b + 1]);
          if (p) out.push({ x: p[0], y: p[1], a: ropes[i].id, b: ropes[j].id });
        }
      }
    }
  }
  return out;
}

function segIntersection(p1, p2, p3, p4) {
  const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
  if (Math.abs(d) < 1e-12) return null;
  const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
  const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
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

// Можно ли взять верёвку: сверху на ней не лежит ни одна другая (выше по z и пересекается)
export function isGrabbable(ropes, rope) {
  return blockersAbove(ropes, rope).length === 0;
}

export function blockersAbove(ropes, rope) {
  return ropes.filter((o) => o.id !== rope.id && o.z > rope.z && ropesTangled(rope, o)).map((o) => o.id);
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

// stones — Set ключей «c,r» лунок с камнем (механика «Камни»): туда ставить нельзя
// board — { blocked, stones }: blocked — лунки, куда ставить нельзя (камни и вырезы фигурной доски),
// stones — камни (через них ещё и верёвку не протянуть). Можно передать просто Set — тогда это камни.
// colors — Map «c,r» → цвет: цветная лунка принимает только кольцо своего цвета
const bd = (b) => (b instanceof Set ? { blocked: b, stones: b, colors: null } : b || { blocked: null, stones: null, colors: null });

export function isEmptyHole(ropes, q, cols, rows, board = null) {
  if (q[0] < 0 || q[1] < 0 || q[0] >= cols || q[1] >= rows) return false;
  const B = bd(board);
  if (B.blocked && B.blocked.has(key(q))) return false;
  return !occupied(ropes).has(key(q));
}

// Доска уровня для правил: камни + вырезы
export function boardOf(level) {
  const stones = new Set((level.stones || []).map(key));
  const blocked = new Set([...stones, ...(level.voids || []).map(key)]);
  const colors = new Map((level.colorHoles || []).map(([c, r, col]) => [key([c, r]), col]));
  return { blocked, stones, colors };
}

// Можно ли поставить конец верёвки в лунку q: длина в пределах и никто не ляжет на чужой гвоздик
export function canMoveTo(ropes, rope, end, q, cols, rows, board = null) {
  if (!isEmptyHole(ropes, q, cols, rows, board)) return false;
  const B = bd(board);
  if (B.colors && B.colors.has(key(q)) && B.colors.get(key(q)) !== rope.color) return false;
  const stones = B.stones;
  const other = rope.pts[1 - end];
  const d = Math.hypot(q[0] - other[0], q[1] - other[1]);
  if (d < U().minLen || d > U().maxLen) return false;
  const from = rope.pts[end];
  rope.pts[end] = q;
  touch(rope);
  const foul = overStone(rope, stones) || ropes.some((o) => o.id !== rope.id && ropesFoul(rope, o));
  rope.pts[end] = from;
  touch(rope);
  return !foul;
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

// Вырезы фигурной доски: клетки вне фигуры. Координаты фигуры — от -1 до 1 по каждой оси.
export function shapeVoids(shape, cols, rows) {
  const out = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0;
      const y = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0;
      let inside = true;
      if (shape === 'diamond') inside = Math.abs(x) + Math.abs(y) <= 1.3;
      else if (shape === 'cross') inside = Math.abs(x) <= 0.45 || Math.abs(y) <= 0.45;
      else if (shape === 'ring') inside = !(Math.abs(x) < 0.3 && Math.abs(y) < 0.25);
      else if (shape === 'heart') {
        // сердце: две «шишечки» сверху и треугольник вниз
        const hx = x * 1.1;
        const hy = -y * 1.15 + 0.12;
        inside = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * hy * hy * hy <= 0.05;
      }
      if (!inside) out.push([c, r]);
    }
  }
  return out;
}

// Особые уровни: каждый 10-й — сложный (без запаса ходов), 15, 25, 35… — большие (15–18 верёвок)
export function specialOf(n) {
  const X = CFG.special;
  if (n >= X.hardFrom && n % 10 === 0) return 'hard';
  if (n >= X.bigFrom && n % 10 === 5) return 'big';
  return null;
}

export function untangleParams(n) {
  const base = levelParams(n);
  const special = specialOf(n);
  // мало крупных верёвок: 3 → 6 → 9 → 12 (как в жанре — читаемо даже на маленьком экране)
  // на первых уровнях катушка на 1 верёвку — три верёвки трёх разных цветов
  const early = n <= U().threeUntil;
  const cap = early ? 1 : SPOOL_CAP;
  const spools = early ? 3 : special === 'big' ? (n >= CFG.special.big6From ? 6 : 5) : n <= U().sixUntil ? 2 : n <= U().nineUntil ? 3 : 4;
  const ropes = spools * cap;
  const colors = early ? 3 : Math.min(spools, Math.max(2, base.colors));
  const slots = Math.min(spools, 2);
  const cols = ropes <= 3 ? 4 : ropes <= 6 ? 5 : ropes <= 9 ? 5 : ropes <= 12 ? 6 : ropes <= 15 ? 7 : 8;
  const rows = ropes <= 3 ? 5 : ropes <= 6 ? 6 : ropes <= 9 ? 7 : ropes <= 12 ? 8 : ropes <= 15 ? 9 : 10;
  Object.assign(base, { spools, ropes, colors, slots, cap });
  const scrambleMax = special === 'big' ? CFG.special.bigScrambleMax : U().scrambleMax;
  const scramble = Math.min(scrambleMax, Math.max(2, Math.round(ropes * (0.35 + Math.min(n, 30) * 0.015))));
  // сложный — ходов ровно сколько в решении; большой — запас побольше
  const slack = special === 'hard' ? CFG.special.hardSlack : special === 'big' ? 3 : n <= 3 ? 4 : n <= 10 ? 3 : 2;
  // камни: с уровня M.from, больше на больших досках
  const M = CFG.mechanics.stones;
  // механика есть не на каждом уровне (на первом — обязательно), чтобы уровни отличались друг от друга
  const has = (m, salt) => n === m.from || (n > m.from && ((n * salt) % 100) / 100 < m.share);
  const stones = has(M, 37) ? Math.min(M.max, M.min + Math.floor((n - M.from) / M.growEvery), Math.floor((cols * rows - ropes * 2) / 4)) : 0;
  // замки: с уровня K.from, по одному-три
  const K = CFG.mechanics.locks;
  const CH = CFG.mechanics.colorHoles;
  const colorHoles = has(CH, 43) ? Math.min(CH.max, CH.min + Math.floor((n - CH.from) / CH.growEvery)) : 0;
  const locks = has(K, 61) ? Math.min(K.max, 1 + Math.floor((n - K.from) / K.growEvery)) : 0;
  // бомбы-фитили: верёвку надо распутать за N ходов
  const F = CFG.mechanics.fuses;
  let fuses = n >= F.from && (n - F.from) % F.every === 0 ? Math.min(F.max, 1 + Math.floor((n - F.from) / F.growEvery)) : 0;
  // большой уровень и так тяжёлый (и для игрока, и для генератора): без бомб, не больше одного замка
  let locksN = locks;
  if (special === 'big') {
    fuses = 0;
    locksN = Math.min(1, locks);
  }
  // фигурная доска: сетка на клетку больше, лишние лунки вырезаны (сердце, ромб, крест, кольцо)
  const S = CFG.shapes;
  let shape = null;
  let c2 = cols;
  let r2 = rows;
  if (!special && n >= S.from && n % 10 === S.mod) {
    shape = S.list[Math.floor((n - S.from) / 10) % S.list.length];
    c2 = cols + 2;
    r2 = rows + 2;
  }
  let voids = shape ? shapeVoids(shape, c2, r2) : [];
  if (shape) {
    // пустые по краям ряды и столбцы (целиком вне фигуры) отрезаем
    const vk = new Set(voids.map(key));
    const used = (c, r) => !vk.has(key([c, r]));
    const rowsUsed = [...Array(r2).keys()].filter((r) => [...Array(c2).keys()].some((c) => used(c, r)));
    const colsUsed = [...Array(c2).keys()].filter((c) => [...Array(r2).keys()].some((r) => used(c, r)));
    const r0 = Math.min(...rowsUsed);
    const c0 = Math.min(...colsUsed);
    const nr = Math.max(...rowsUsed) - r0 + 1;
    const nc = Math.max(...colsUsed) - c0 + 1;
    voids = voids.map(([c, r]) => [c - c0, r - r0]).filter(([c, r]) => c >= 0 && r >= 0 && c < nc && r < nr);
    c2 = nc;
    r2 = nr;
  }
  return { ...base, cols: c2, rows: r2, scramble, slack, stones, locks: locksN, fuses, colorHoles, special, shape, voids };
}

function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// все лунки доски, кроме камней
function allHoles(p) {
  const h = [];
  const bl = p.board && p.board.blocked;
  for (let c = 0; c < p.cols; c++) for (let r = 0; r < p.rows; r++) if (!bl || !bl.has(key([c, r]))) h.push([c, r]);
  return h;
}

// Замки вешаем на концы разных верёвок; число на замке — сколько верёвок распутать до него
function pickLocks(rng, ropes, p) {
  const K = CFG.mechanics.locks;
  const pool = shuffle(rng, ropes.slice()).slice(0, p.locks);
  return pool.map((r) => ({ id: r.id, end: rng() < 0.5 ? 0 : 1, n: 1 + Math.floor(rng() * Math.min(K.maxN, Math.max(1, ropes.length - 2))) }));
}

// Цветные лунки: часть — там, куда по решению встаёт кольцо одного цвета (решение остаётся верным),
// остальные — «ловушки» в лунках, которые решение не трогает. [[c, r, цвет]]
function pickColorHoles(rng, ropes, solution, p) {
  const occ = occupied(ropes);
  const colorOf = new Map(ropes.map((r) => [r.id, r.color]));
  const used = new Map();
  for (const m of solution) {
    const k = key(m.to);
    if (!used.has(k)) used.set(k, new Set());
    used.get(k).add(colorOf.get(m.id));
  }
  const out = [];
  const good = shuffle(rng, [...used.entries()].filter(([k, set]) => set.size === 1 && !occ.has(k)));
  for (const [k, set] of good.slice(0, Math.max(1, p.colorHoles - 2))) out.push([...k.split(',').map(Number), [...set][0]]);
  const palette = [...new Set(ropes.map((r) => r.color))];
  const spare = shuffle(rng, allHoles(p).filter((q) => !occ.has(key(q)) && !used.has(key(q))));
  for (const q of spare) {
    if (out.length >= p.colorHoles) break;
    out.push([q[0], q[1], palette[Math.floor(rng() * palette.length)]]);
  }
  return out;
}

// Камни ставим в случайные лунки, не два рядом (иначе кусок доски «мёртвый»)
function pickStones(rng, p) {
  const out = [];
  const cells = shuffle(rng, allHoles({ cols: p.cols, rows: p.rows, board: { blocked: p.voidKeys } }));
  for (const q of cells) {
    if (out.length >= p.stones) break;
    if (out.some((o) => Math.abs(o[0] - q[0]) <= 1 && Math.abs(o[1] - q[1]) <= 1)) continue;
    out.push(q);
  }
  return out;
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
        if (!overStone(rope, p.board.stones) && ropes.every((o) => !ropesTangled(rope, o) && !ropesFoul(rope, o))) {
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
    const targets = shuffle(rng, holes.filter((q) => canMoveTo(ropes, rope, end, q, p.cols, p.rows, p.board))).slice(0, 10);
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

// Решатель по настоящим правилам: берём только верхние верёвки, ставим так, чтобы
// запутанных стало как можно меньше; распутанные снимаются. Возвращает ходы или null.
export function greedySolve(ropes0, cols, rows, maxSteps = 40, board = null, locks = null) {
  const bl = bd(board).blocked;
  let ropes = ropes0.map((r) => ({ ...r, pts: r.pts.map((q) => q.slice()), sags: (r.sags || []).slice() }));
  const total = ropes.length;
  let z = Math.max(0, ...ropes.map((r) => r.z)) + 1;
  const moves = [];
  const holes = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (!bl || !bl.has(key([c, r]))) holes.push([c, r]);
  const tangledCount = (rs) => {
    let n = 0;
    for (const set of tangleMap(rs).values()) if (set.size) n++;
    return n;
  };
  const dropFree = () => {
    let changed = true;
    while (changed) {
      changed = false;
      const free = new Set(freeRopes(ropes));
      if (free.size) {
        ropes = ropes.filter((r) => !free.has(r.id));
        changed = true;
      }
    }
  };
  dropFree();
  for (let step = 0; step < maxSteps && ropes.length; step++) {
    let best = null;
    for (const rope of ropes) {
      if (!isGrabbable(ropes, rope)) continue;
      for (const end of [0, 1]) {
        if (lockLeft(locks, rope.id, end, total - ropes.length) > 0) continue;
        const from = rope.pts[end];
        const oldZ = rope.z;
        for (const q of holes) {
          if (!canMoveTo(ropes, rope, end, q, cols, rows, board)) continue;
          rope.pts[end] = q;
          rope.z = z;
          touch(rope);
          const score = tangledCount(ropes) * 100 + (tangleMap(ropes).get(rope.id).size === 0 ? -50 : 0);
          rope.pts[end] = from;
          rope.z = oldZ;
          touch(rope);
          if (!best || score < best.score) best = { score, id: rope.id, end, to: q.slice() };
        }
      }
    }
    if (!best) return null;
    applyMove(ropes, best, z++);
    moves.push({ id: best.id, end: best.end, to: best.to });
    dropFree();
  }
  return ropes.length ? null : moves;
}

function paint(rng, ropes, p) {
  const palette = shuffle(rng, CFG.wool.map((_, i) => i)).slice(0, p.colors);
  const tasks = [];
  for (let i = 0; i < p.spools; i++) tasks.push(palette[i % palette.length]);
  const colors = shuffle(rng, tasks.flatMap((c) => Array(p.cap).fill(c)));
  ropes.forEach((r, i) => (r.color = colors[i]));
  return shuffle(rng, [...tasks]);
}

// seed — своя раскладка для того же номера (ежедневное испытание); без него уровень n всегда одинаковый
export function generateUntangle(n, seed = 0) {
  // слишком много ограничений сразу — по очереди убираем бомбы, замки, камни
  const p = untangleParams(n);
  for (const relax of [null, 'fuses', 'locks', 'stones', 'board']) {
    if (relax === 'board') {
      // последний шанс: доска на клетку шире и выше (вырезы фигуры остаются на месте)
      p.cols++;
      p.rows++;
    } else if (relax) p[relax] = 0;
    const l = tryGenerate(n, p, relax ? 12 : 30, seed);
    if (l) return l;
  }
  throw new Error('Не удалось сгенерировать уровень ' + n);
}

function tryGenerate(n, p, attempts = 30, seed = 0) {
  const rng = makeRng(n * 104729 + 7 + seed * 7919);
  for (let attempt = 0; attempt < attempts; attempt++) {
    p.voidKeys = new Set(p.voids.map(key));
    const stones = p.stones ? pickStones(rng, p) : [];
    const stoneKeys = new Set(stones.map(key));
    p.board = { blocked: new Set([...stoneKeys, ...p.voidKeys]), stones: stoneKeys };
    const ropes = untangledLayout(rng, p);
    if (!ropes) continue;
    const history = scramble(rng, ropes, p);
    if (freeRopes(ropes).length > 0 || history.length === 0) continue;
    // решение по настоящим правилам (брать можно только верхние верёвки)
    for (const r of ropes) touch(r);
    const locks = p.locks ? pickLocks(rng, ropes, p) : [];
    const solution = greedySolve(ropes, p.cols, p.rows, 60, p.board, locks);
    if (!solution || solution.length === 0) continue;
    // бомба вешается на верёвку, которая по решению снимается не первой; срок = её ход + небольшой запас
    let fuses = [];
    if (p.fuses) {
      const steps = removalSteps(ropes, solution);
      const cand = shuffle(rng, [...steps.entries()].filter(([, k]) => k >= 2));
      fuses = cand.slice(0, p.fuses).map(([id, k]) => ({ id, n: k + CFG.mechanics.fuses.slack }));
      if (fuses.length < p.fuses) continue;
    }
    const queue = paint(rng, ropes, p);
    const colorHoles = p.colorHoles ? pickColorHoles(rng, ropes, solution, p) : [];
    return {
      n,
      mode: 'untangle',
      cols: p.cols,
      rows: p.rows,
      ropes,
      stones,
      voids: p.voids,
      shape: p.shape,
      locks,
      fuses,
      colorHoles,
      special: p.special,
      queue,
      slots: p.slots,
      bufferCap: p.bufferCap,
      spoolCap: p.cap,
      moves: solution.length + p.slack,
      solution,
    };
  }
  return null;
}
