import { describe, it, expect } from 'vitest';
import { fakeProgress } from '../src/splash.js';

describe('заставка: полоса загрузки', () => {
  it('начинается с нуля, растёт и не доходит до конца сама', () => {
    expect(fakeProgress(0)).toBe(0);
    expect(fakeProgress(500)).toBeLessThan(fakeProgress(1500));
    expect(fakeProgress(60000)).toBeLessThanOrEqual(0.9);
  });
});
