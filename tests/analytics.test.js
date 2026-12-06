import { describe, it, expect } from 'vitest';
import { analyticsAllowed } from '../src/analytics.js';

describe('согласие на аналитику', () => {
  it('вне ЕС/UK можно', () => expect(analyticsAllowed('NOT_REQUIRED')).toBe(true));
  it('выбор сделан — смотрим цель 1', () => {
    expect(analyticsAllowed('OBTAINED', '1111')).toBe(true);
    expect(analyticsAllowed('OBTAINED', '0111')).toBe(false);
    expect(analyticsAllowed('OBTAINED', '')).toBe(false);
  });
  it('не выяснено — нельзя', () => {
    expect(analyticsAllowed('REQUIRED', '1')).toBe(false);
    expect(analyticsAllowed('UNKNOWN')).toBe(false);
    expect(analyticsAllowed('')).toBe(false);
  });
});
