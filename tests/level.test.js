import { describe, it, expect } from 'vitest';
import {
  segmentsTouch, ropesCross, buildCrossings, blockersOf, canRemove,
  generateLevel, isSolvable, countCrossings,
} from '../src/level.js';

describe('пересечения', () => {
  it('крест пересекается', () => {
    expect(segmentsTouch([0, 0], [2, 2], [0, 2], [2, 0])).toBe(true);
  });
  it('параллельные не пересекаются', () => {
    expect(segmentsTouch([0, 0], [2, 0], [0, 1], [2, 1])).toBe(false);
  });
  it('касание концом считается', () => {
    expect(segmentsTouch([0, 0], [2, 0], [1, 0], [1, 3])).toBe(true);
  });
  it('ломаные верёвки', () => {
    const a = { id: 0, pts: [[0, 0], [2, 0], [2, 2]] };
    const b = { id: 1, pts: [[1, -1], [1, 1]] };
    const c = { id: 2, pts: [[3, 0], [3, 2]] };
    expect(ropesCross(a, b)).toBe(true);
    expect(ropesCross(a, c)).toBe(false);
  });
});

describe('блокировка', () => {
  const level = {
    ropes: [
      { id: 0, z: 0, pts: [[0, 0], [2, 2]] },
      { id: 1, z: 1, pts: [[0, 2], [2, 0]] },
      { id: 2, z: 2, pts: [[3, 0], [3, 2]] },
    ],
  };
  const crossings = buildCrossings(level.ropes);
  it('нижняя придавлена верхней', () => {
    expect(blockersOf(level, crossings, new Set(), 0)).toEqual([1]);
    expect(canRemove(level, crossings, new Set(), 0)).toBe(false);
  });
  it('верхняя свободна', () => {
    expect(canRemove(level, crossings, new Set(), 1)).toBe(true);
    expect(canRemove(level, crossings, new Set(), 2)).toBe(true);
  });
  it('после снятия верхней нижняя свободна', () => {
    expect(canRemove(level, crossings, new Set([1]), 0)).toBe(true);
  });
  it('снятую нельзя снять повторно', () => {
    expect(canRemove(level, crossings, new Set([2]), 2)).toBe(false);
  });
});

describe('генератор', () => {
  const levels = Array.from({ length: 40 }, (_, i) => generateLevel(i + 1));

  it('каждый из 40 уровней решаем', () => {
    for (const l of levels) expect(isSolvable(l), 'уровень ' + l.n).toBe(true);
  });
  it('в каждом уровне есть хотя бы одно пересечение', () => {
    for (const l of levels) expect(countCrossings(l.ropes), 'уровень ' + l.n).toBeGreaterThan(0);
  });
  it('гвоздик занят не больше чем одной верёвкой', () => {
    for (const l of levels) {
      const seen = new Set();
      for (const r of l.ropes) for (const p of r.pts) {
        const k = p.join(',');
        expect(seen.has(k), 'уровень ' + l.n).toBe(false);
        seen.add(k);
      }
    }
  });
  it('гвоздики внутри доски', () => {
    for (const l of levels) for (const r of l.ropes) for (const [c, rr] of r.pts) {
      expect(c >= 0 && c < l.cols && rr >= 0 && rr < l.rows).toBe(true);
    }
  });
  it('детерминирован', () => {
    expect(JSON.stringify(generateLevel(7))).toBe(JSON.stringify(generateLevel(7)));
  });
  it('сложность растёт', () => {
    expect(levels[19].ropes.length).toBeGreaterThan(levels[0].ropes.length);
    expect(countCrossings(levels[19].ropes)).toBeGreaterThan(countCrossings(levels[0].ropes));
  });
});
