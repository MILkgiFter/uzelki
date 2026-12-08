import { describe, it, expect } from 'vitest';
import { CFG } from '../src/config.js';
import { uiScale } from '../src/render.js';

describe('крупный интерфейс на широком экране', () => {
  it('телефон не меняется: вертикально и горизонтально', () => {
    expect(uiScale(390, 844)).toBe(1);
    expect(uiScale(844, 390)).toBe(1);
  });
  it('компьютер — как окно из CFG.wide', () => {
    const { baseW, baseH } = CFG.wide;
    expect(uiScale(baseW, baseH)).toBe(1);
    expect(uiScale(baseW * 2, baseH * 2)).toBe(2);
    expect(uiScale(baseW * 1.5, baseH * 2)).toBeCloseTo(1.5);
  });
  it('маленькое окно не сжимается', () => {
    expect(uiScale(800, 450)).toBe(1);
  });
});
