import { describe, it, expect } from 'vitest';
import { drape, resample } from '../src/drape.js';
import { generateLevel, buildCrossings, ropePath } from '../src/level.js';

const r = 10;

describe('укладка верёвок', () => {
  // крест: 0 снизу, 1 сверху
  const paths = new Map([
    [0, [[0, 100], [200, 100]]],
    [1, [[100, 0], [100, 200]]],
  ]);
  const crossings = new Map([[0, [1]], [1, [0]]]);
  const res = drape(paths, [0, 1], crossings, r);

  it('нижняя лежит на доске', () => {
    for (const n of res.get(0)) expect(n[2]).toBeCloseTo(r, 5);
  });
  it('верхняя поднимается над нижней на пересечении', () => {
    const top = res.get(1).reduce((a, n) => Math.max(a, n[2]), 0);
    expect(top).toBeGreaterThan(r + 2 * r * 0.9);
  });
  it('вдали от пересечения верхняя опускается на доску', () => {
    expect(res.get(1)[0][2]).toBeLessThan(r * 1.6);
  });
  it('положение по доске не меняется', () => {
    for (const n of res.get(1)) expect(n[0]).toBeCloseTo(100, 5);
  });
  it('перекладка на равные шаги сохраняет концы', () => {
    const p = resample([[0, 0], [10, 0], [10, 10]], 3);
    expect(p[0]).toEqual([0, 0]);
    expect(p[p.length - 1]).toEqual([10, 10]);
  });
});

describe('укладка настоящего уровня', () => {
  it('верёвки не проходят сквозь друг друга', () => {
    const level = generateLevel(14);
    const cross = buildCrossings(level.ropes);
    const order = [...level.ropes].sort((a, b) => a.z - b.z).map((x) => x.id);
    const scale = 60;
    const paths = new Map(level.ropes.map((x) => [x.id, ropePath(x).map(([c, rr]) => [c * scale, rr * scale])]));
    const w = 22;
    const res = drape(paths, order, cross, w / 2);
    let worst = Infinity;
    for (const id of order) {
      for (const oid of cross.get(id)) {
        for (const a of res.get(id)) {
          for (const b of res.get(oid)) {
            const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            worst = Math.min(worst, d);
          }
        }
      }
    }
    // допускается лёгкое вминание (contact < 1)
    expect(worst).toBeGreaterThan(w * 0.85);
  });
});
