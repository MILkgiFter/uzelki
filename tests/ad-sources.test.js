import { describe, it, expect, vi } from 'vitest';
import { withBackup, adsConsentAllowed } from '../src/ad-sources.js';

const source = (name, result) => {
  const f = () => vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  return { name, rewarded: f(), interstitial: f() };
};
const noAd = new Error('No fill');

describe('запасной источник рекламы', () => {
  for (const kind of ['rewarded', 'interstitial']) {
    it(`${kind}: основной показал — запасной не трогаем`, async () => {
      const backup = source('b', true);
      expect(await withBackup(source('a', true), backup)[kind]()).toBe(true);
      expect(backup[kind]).not.toHaveBeenCalled();
    });
    it(`${kind}: у основного нет рекламы — пробуем запасной`, async () => {
      expect(await withBackup(source('a', noAd), source('b', true))[kind]()).toBe(true);
      expect(await withBackup(source('a', noAd), source('b', false))[kind]()).toBe(false);
    });
  }
  it('закрыл, не досмотрев — второй ролик не показываем', async () => {
    const backup = source('b', true);
    expect(await withBackup(source('a', false), backup).rewarded()).toBe(false);
    expect(backup.rewarded).not.toHaveBeenCalled();
  });
  it('источник только один или ни одного', () => {
    const a = source('a', true);
    expect(withBackup(a, null)).toBe(a);
    expect(withBackup(null, a)).toBe(a);
    expect(withBackup(null, null)).toBe(null);
  });
});

describe('согласие на персональную рекламу', () => {
  it('не требуется — можно', () => expect(adsConsentAllowed('NOT_REQUIRED')).toBe(true));
  it('нужны цели 1, 3 и 4', () => {
    expect(adsConsentAllowed('OBTAINED', '1011000000')).toBe(true);
    expect(adsConsentAllowed('OBTAINED', '1000000000')).toBe(false);
    expect(adsConsentAllowed('OBTAINED', '1010000000')).toBe(false);
    expect(adsConsentAllowed('OBTAINED', '')).toBe(false);
  });
  it('не выяснили — нельзя', () => {
    for (const s of ['REQUIRED', 'UNKNOWN', '']) expect(adsConsentAllowed(s, '1111')).toBe(false);
  });
});
