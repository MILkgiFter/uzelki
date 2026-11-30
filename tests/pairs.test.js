import { describe, it, expect } from 'vitest';
import { generateLevel, buildCrossings, blockersOf, unitOf, units, solve, levelParams } from '../src/level.js';
import { CFG } from '../src/config.js';

describe('перекрученные пары', () => {
  const levels = Array.from({ length: 30 }, (_, i) => generateLevel(i + 1));

  it('пары появляются с нужного уровня', () => {
    for (const l of levels) {
      const pairs = l.ropes.filter((r) => r.twin !== undefined).length / 2;
      if (l.n < CFG.levels.pairsFrom) expect(pairs, 'уровень ' + l.n).toBe(0);
    }
    const withPairs = levels.filter((l) => l.n >= CFG.levels.pairsFrom && l.ropes.some((r) => r.twin !== undefined));
    expect(withPairs.length).toBeGreaterThan(20);
  });

  it('пара связана в обе стороны и снимается целиком', () => {
    for (const l of levels) {
      for (const r of l.ropes) {
        if (r.twin === undefined) continue;
        const t = l.ropes.find((x) => x.id === r.twin);
        expect(t.twin).toBe(r.id);
        expect(unitOf(l, r.id).map((x) => x.id).sort()).toEqual([r.id, t.id].sort());
      }
      const ids = units(l).flat().map((r) => r.id).sort((a, b) => a - b);
      expect(ids).toEqual(l.ropes.map((r) => r.id).sort((a, b) => a - b));
    }
  });

  it('верёвки пары не блокируют друг друга', () => {
    for (const l of levels) {
      const cr = buildCrossings(l.ropes);
      for (const r of l.ropes) {
        if (r.twin === undefined) continue;
        expect(cr.get(r.id)).not.toContain(r.twin);
        expect(blockersOf(l, cr, new Set(), r.id)).not.toContain(r.twin);
      }
    }
  });

  it('уровни с парами решаемы', () => {
    for (const l of levels) expect(solve(l), 'уровень ' + l.n).not.toBeNull();
  });

  it('параметры: число пар', () => {
    expect(levelParams(CFG.levels.pairsFrom - 1).pairs).toBe(0);
    expect(levelParams(CFG.levels.pairs2From).pairs).toBe(2);
  });
});
