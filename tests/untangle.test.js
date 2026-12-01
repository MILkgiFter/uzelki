import { describe, it, expect } from 'vitest';
import { generateUntangle, tangleMap, freeRopes, applyMove, canMoveTo, ropesTangled, occupied } from '../src/untangle.js';

const clone = (level) => level.ropes.map((r) => ({ ...r, pts: r.pts.map((q) => q.slice()), sags: r.sags.slice() }));

describe('запутанность', () => {
  it('крест запутан, параллельные — нет', () => {
    const a = { id: 0, pts: [[0, 0], [3, 3]], sags: [0] };
    const b = { id: 1, pts: [[0, 3], [3, 0]], sags: [0] };
    const c = { id: 2, pts: [[0, 5], [3, 5]], sags: [0] };
    expect(ropesTangled(a, b)).toBe(true);
    expect(ropesTangled(a, c)).toBe(false);
  });
  it('верёвка на чужом гвоздике — запутана', () => {
    const a = { id: 0, pts: [[0, 0], [4, 0]], sags: [0] };
    const b = { id: 1, pts: [[2, 0], [2, 3]], sags: [0] };
    expect(ropesTangled(a, b)).toBe(true);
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
        expect(canMoveTo(left, r, m.end, m.to, l.cols, l.rows) || occupied(left).has(m.to.join(','))).toBe(true);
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
      for (const c of l.queue) bySpool[c] = (bySpool[c] || 0) + 3;
      expect(byColor).toEqual(bySpool);
    }
  });

  it('детерминирован', () => {
    const a = generateUntangle(9);
    const b = generateUntangle(9);
    expect(JSON.stringify(a.ropes.map((r) => r.pts))).toBe(JSON.stringify(b.ropes.map((r) => r.pts)));
  });

  it('карта запутанности симметрична', () => {
    const m = tangleMap(levels[10].ropes);
    for (const [id, s] of m) for (const o of s) expect(m.get(o).has(id)).toBe(true);
  });
});
