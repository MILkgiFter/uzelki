import { describe, it, expect } from 'vitest';
import { createBank, reserve, arriveSpool, advance, arriveBuffer, bankDone, canPlace, placeInstant } from '../src/spools.js';

describe('катушки и буфер', () => {
  it('верёвка своего цвета летит на активную катушку', () => {
    const b = createBank([0, 1], 2, 5);
    expect(reserve(b, 1)).toMatchObject({ to: 'spool', slot: 1 });
  });
  it('без подходящей катушки — в буфер', () => {
    const b = createBank([0, 1, 2], 2, 5);
    expect(reserve(b, 2)).toMatchObject({ to: 'buffer', index: 0 });
  });
  it('катушка вмещает 3, четвёртая идёт в буфер', () => {
    const b = createBank([0, 0], 1, 5);
    for (let i = 0; i < 3; i++) expect(reserve(b, 0).to).toBe('spool');
    expect(reserve(b, 0).to).toBe('buffer');
  });
  it('полная катушка уезжает, следующая забирает своё из буфера', () => {
    const b = createBank([0, 1], 1, 5);
    const r = reserve(b, 1);
    expect(r.to).toBe('buffer');
    expect(arriveBuffer(b, r.index)).toEqual([]);
    for (let i = 0; i < 3; i++) reserve(b, 0);
    arriveSpool(b, 0);
    arriveSpool(b, 0);
    expect(arriveSpool(b, 0)).toBe(true);
    const moves = advance(b, 0);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ from: r.index, slot: 0, color: 1 });
    expect(b.buffer.every((x) => x === null)).toBe(true);
  });
  it('буфер полон и катушки нет — места нет', () => {
    const b = createBank([0, 1], 1, 2);
    reserve(b, 1);
    reserve(b, 1);
    expect(canPlace(b, 1)).toBe(false);
    expect(reserve(b, 1)).toBeNull();
    expect(canPlace(b, 0)).toBe(true);
  });
  it('мгновенная симуляция доходит до конца', () => {
    const b = createBank([1, 0], 1, 5);
    for (const c of [0, 0, 0, 1, 1, 1]) expect(placeInstant(b, c)).toBe(true);
    expect(bankDone(b)).toBe(true);
  });
});
