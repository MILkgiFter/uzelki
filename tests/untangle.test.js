import { describe, it, expect } from 'vitest';
import { generateUntangle, tangleMap, freeRopes, applyMove, canMoveTo, ropesTangled, ropesFoul, occupied, crossingPoints, isGrabbable, overStone, lockLeft, removalSteps, boardOf } from '../src/untangle.js';

const clone = (level) => level.ropes.map((r) => ({ ...r, pts: r.pts.map((q) => q.slice()), sags: r.sags.slice() }));

describe('запутанность', () => {
  it('крест запутан, параллельные — нет', () => {
    const a = { id: 0, pts: [[0, 0], [3, 3]], sags: [0] };
    const b = { id: 1, pts: [[0, 3], [3, 0]], sags: [0] };
    const c = { id: 2, pts: [[0, 5], [3, 5]], sags: [0] };
    expect(ropesTangled(a, b)).toBe(true);
    expect(ropesTangled(a, c)).toBe(false);
  });
  it('положить верёвку на чужой гвоздик нельзя', () => {
    const a = { id: 0, pts: [[0, 0], [4, 1]], sags: [0] };
    const b = { id: 1, pts: [[2, 3], [2, 5]], sags: [0] };
    // верёвку a ведём через гвоздик верёвки b — такой ход запрещён
    expect(canMoveTo([a, b], a, 1, [4, 6], 6, 8)).toBe(false);
  });
});

describe('генератор распутывания', () => {
  const levels = Array.from({ length: 25 }, (_, i) => generateUntangle(i + 1));

  it('в начале все верёвки запутаны', () => {
    for (const l of levels) expect(freeRopes(l.ropes), 'уровень ' + l.n).toEqual([]);
  });

  it('гвоздик занят одной верёвкой', () => {
    for (const l of levels) {
      const all = l.ropes.flatMap((r) => r.pts.map((q) => q.join(',')));
      expect(new Set(all).size, 'уровень ' + l.n).toBe(all.length);
    }
  });

  it('решение распутывает всё и укладывается в лимит ходов', () => {
    for (const l of levels) {
      const ropes = clone(l);
      let z = 100;
      let left = ropes.slice();
      for (const m of l.solution) {
        const r = left.find((x) => x.id === m.id);
        if (!r) continue; // уже улетела раньше
        expect(isGrabbable(left, r), 'верёвку можно взять, уровень ' + l.n).toBe(true);
        expect(canMoveTo(left, r, m.end, m.to, l.cols, l.rows), 'ход допустим, уровень ' + l.n).toBe(true);
        applyMove(left, m, z++);
        const free = new Set(freeRopes(left));
        left = left.filter((x) => !free.has(x.id));
      }
      expect(left, 'уровень ' + l.n).toEqual([]);
      expect(l.solution.length).toBeLessThanOrEqual(l.moves);
    }
  });

  it('цвета тройками по катушкам', () => {
    for (const l of levels) {
      const byColor = {};
      for (const r of l.ropes) byColor[r.color] = (byColor[r.color] || 0) + 1;
      const bySpool = {};
      for (const c of l.queue) bySpool[c] = (bySpool[c] || 0) + l.spoolCap;
      expect(byColor).toEqual(bySpool);
    }
  });

  it('детерминирован', () => {
    const a = generateUntangle(9);
    const b = generateUntangle(9);
    expect(JSON.stringify(a.ropes.map((r) => r.pts))).toBe(JSON.stringify(b.ropes.map((r) => r.pts)));
  });

  it('в раскладке никто не лежит на чужом гвоздике', () => {
    for (const l of levels) {
      for (let i = 0; i < l.ropes.length; i++) for (let j = i + 1; j < l.ropes.length; j++) expect(ropesFoul(l.ropes[i], l.ropes[j]), 'уровень ' + l.n).toBe(false);
    }
  });

  it('у каждой запутанной верёвки есть видимая точка пересечения', () => {
    for (const l of levels) {
      const pts = crossingPoints(l.ropes);
      for (const r of l.ropes) expect(pts.some((p) => p.a === r.id || p.b === r.id), 'уровень ' + l.n).toBe(true);
    }
  });

  it('на первых уровнях мало верёвок, и все разного цвета', () => {
    expect(levels[0].ropes.length).toBe(3);
    expect(new Set(levels[0].ropes.map((r) => r.color)).size).toBe(3);
    expect(levels[0].cols * levels[0].rows).toBeLessThanOrEqual(20);
  });

  it('карта запутанности симметрична', () => {
    const m = tangleMap(levels[10].ropes);
    for (const [id, s] of m) for (const o of s) expect(m.get(o).has(id)).toBe(true);
  });
});

describe('камни', () => {
  it('появляются с нужного уровня и не стоят под верёвками', () => {
    expect(generateUntangle(5).stones.length).toBe(0);
    expect(generateUntangle(12).stones.length, 'первый уровень с камнями').toBeGreaterThanOrEqual(2);
    const withStones = [];
    for (let n = 12; n <= 60 && withStones.length < 5; n++) if (generateUntangle(n).stones.length) withStones.push(n);
    expect(withStones.length).toBe(5);
    for (const n of withStones) {
      const l = generateUntangle(n);
      const occ = occupied(l.ropes);
      for (const q of l.stones) expect(occ.has(q[0] + ',' + q[1])).toBe(false);
      const st = new Set(l.stones.map((q) => q[0] + ',' + q[1]));
      for (const r of l.ropes) expect(overStone(r, st), 'верёвка через камень, уровень ' + n).toBe(false);
    }
  });
  it('на камень ставить нельзя, а решение уровня камни обходит', () => {
    const l = generateUntangle(12);
    const st = new Set(l.stones.map((q) => q[0] + ',' + q[1]));
    for (const m of l.solution) expect(st.has(m.to[0] + ',' + m.to[1]), 'ход на камень').toBe(false);
    const r = l.ropes[0];
    expect(canMoveTo(l.ropes, r, 0, l.stones[0], l.cols, l.rows, st)).toBe(false);
  });
});

describe('замки', () => {
  it('есть с 12-го уровня, и решение не трогает закрытый замок', () => {
    expect(generateUntangle(11).locks.length).toBe(0);
    expect(generateUntangle(12).locks.length, 'первый уровень с замком').toBeGreaterThanOrEqual(1);
    const withLocks = [];
    for (let n = 12; n <= 80 && withLocks.length < 5; n++) if (generateUntangle(n).locks.length) withLocks.push(n);
    expect(withLocks.length).toBe(5);
    for (const n of withLocks) {
      const l = generateUntangle(n);
      let ropes = l.ropes.map((r) => ({ ...r, pts: r.pts.map((q) => q.slice()) }));
      const total = ropes.length;
      let z = 100;
      for (const m of l.solution) {
        expect(lockLeft(l.locks, m.id, m.end, total - ropes.length), 'замок закрыт, уровень ' + n).toBe(0);
        applyMove(ropes, m, z++);
        for (;;) {
          const free = new Set(freeRopes(ropes));
          if (!free.size) break;
          ropes = ropes.filter((r) => !free.has(r.id));
        }
      }
      expect(ropes.length, 'доска пустая, уровень ' + n).toBe(0);
    }
  });
});

describe('бомбы', () => {
  it('срок бомбы не меньше хода, на котором решение её снимает', () => {
    let seen = 0;
    for (let n = 23; n <= 60; n++) {
      const l = generateUntangle(n);
      if (!l.fuses.length) continue;
      seen++;
      const steps = removalSteps(l.ropes, l.solution);
      for (const f of l.fuses) expect(steps.get(f.id), 'уровень ' + n).toBeLessThanOrEqual(f.n);
    }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('цветные лунки', () => {
  it('решение проходит по правилам цветных лунок и не ставит чужой цвет', () => {
    const found = [];
    for (let n = 30; n <= 90 && found.length < 4; n++) {
      const l = generateUntangle(n);
      if (l.colorHoles.length) found.push(l);
    }
    expect(found.length).toBe(4);
    for (const l of found) {
      const board = boardOf(l);
      let ropes = l.ropes.map((r) => ({ ...r, pts: r.pts.map((q) => q.slice()) }));
      let z = 100;
      for (const m of l.solution) {
        const rope = ropes.find((r) => r.id === m.id);
        expect(canMoveTo(ropes, rope, m.end, m.to, l.cols, l.rows, board), 'ход по правилам, уровень ' + l.n).toBe(true);
        applyMove(ropes, m, z++);
        for (;;) {
          const free = new Set(freeRopes(ropes));
          if (!free.size) break;
          ropes = ropes.filter((r) => !free.has(r.id));
        }
      }
      const other = l.ropes.find((r) => r.color !== l.colorHoles[0][2]);
      if (other) {
        const q = [l.colorHoles[0][0], l.colorHoles[0][1]];
        expect(canMoveTo(l.ropes, other, 0, q, l.cols, l.rows, board)).toBe(false);
      }
    }
  });
});
