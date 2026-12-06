import { describe, it, expect } from 'vitest';
import { CFG } from '../src/config.js';
import { loadPiggy, addToPiggy, breakPiggy, piggyReady } from '../src/piggy.js';

const store = () => {
  const m = {};
  return { getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = String(v)) };
};

describe('копилка', () => {
  it('копит долю награды и не переполняется', () => {
    const st = store();
    expect(loadPiggy(st)).toBe(0);
    const r = addToPiggy(st, 100);
    expect(r.coins).toBe(Math.floor(100 * CFG.piggy.share));
    let full = 0;
    for (let i = 0; i < 1000; i++) if (addToPiggy(st, 100).full) full++;
    expect(loadPiggy(st)).toBe(CFG.piggy.max);
    expect(full).toBe(1);
  });

  it('разбить можно только когда накопилось достаточно', () => {
    expect(piggyReady(CFG.piggy.min - 1)).toBe(false);
    expect(piggyReady(CFG.piggy.min)).toBe(true);
  });

  it('разбитая копилка пустая и выдаёт всё накопленное', () => {
    const st = store();
    addToPiggy(st, 400);
    const was = loadPiggy(st);
    expect(breakPiggy(st)).toBe(was);
    expect(loadPiggy(st)).toBe(0);
  });

  it('испорченное хранилище — пустая копилка', () => {
    const st = { getItem: () => '{"a":', setItem: () => {} };
    expect(loadPiggy(st)).toBe(0);
  });
});
