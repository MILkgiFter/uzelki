import { describe, it, expect } from 'vitest';
import { loadInventory, saveInventory, spend, rebuild, undo, lastMoveIndex } from '../src/boosters.js';
import { CFG } from '../src/config.js';
import { generateLevel, solve } from '../src/level.js';
import { createBank, placeInstant } from '../src/spools.js';

function memStorage(init = {}) {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => (m[k] = String(v)) };
}

describe('запас бустеров', () => {
  it('стартовый запас', () => {
    expect(loadInventory(memStorage())).toEqual(CFG.boosters.start);
  });
  it('сохраняется и читается', () => {
    const st = memStorage();
    const inv = loadInventory(st);
    spend(inv, 'undo');
    saveInventory(st, inv);
    expect(loadInventory(st).undo).toBe(CFG.boosters.start.undo - 1);
  });
  it('битое сохранение не ломает игру', () => {
    expect(loadInventory(memStorage({ [CFG.boosters.saveKey]: '{oops' }))).toEqual(CFG.boosters.start);
  });
  it('нельзя потратить, если 0', () => {
    const inv = { undo: 0, slot: 1, scissors: 1 };
    expect(spend(inv, 'undo')).toBe(false);
    expect(inv.undo).toBe(0);
  });
});

describe('история и отмена', () => {
  const level = generateLevel(12);
  const sol = solve(level);

  it('пересборка по истории = мгновенная игра', () => {
    const hist = sol.slice(0, 8).map((id) => ({ type: 'rope', id }));
    const { bank, removed } = rebuild(level, level.bufferCap, hist);
    const ref = createBank(level.queue, level.slots, level.bufferCap);
    for (const id of sol.slice(0, 8)) placeInstant(ref, level.ropes.find((r) => r.id === id).color);
    expect(removed.size).toBe(8);
    expect(JSON.stringify(bank)).toBe(JSON.stringify(ref));
  });

  it('отмена убирает последний ход, но не добавленное место', () => {
    const hist = [{ type: 'rope', id: sol[0] }, { type: 'rope', id: sol[1] }, { type: 'slot' }];
    const res = undo(level, level.bufferCap, hist);
    expect(res.history).toEqual([{ type: 'rope', id: sol[0] }, { type: 'slot' }]);
    expect(res.removed.has(sol[1])).toBe(false);
    expect(res.bank.buffer.length).toBe(level.bufferCap + 1);
  });

  it('нечего отменять', () => {
    expect(lastMoveIndex([{ type: 'slot' }])).toBe(-1);
    expect(undo(level, level.bufferCap, [])).toBeNull();
  });

  it('разрез тоже отменяется', () => {
    const hist = [{ type: 'cut', id: level.ropes[0].id }];
    const res = undo(level, level.bufferCap, hist);
    expect(res.removed.size).toBe(0);
  });
});
