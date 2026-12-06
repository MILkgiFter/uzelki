import { describe, it, expect } from 'vitest';
import { starsFor, saveStars, loadStars, totalStars, bumpMaxLevel, loadMaxLevel, dailyState, completeDaily, dailyReward, dailyLevel, chapterOf } from '../src/progress.js';
import { generateUntangle } from '../src/untangle.js';

const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('звёзды', () => {
  it('3 за решение, 2 чуть дольше, 1 иначе или с рекламой', () => {
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(7, 5)).toBe(2);
    expect(starsFor(9, 5)).toBe(1);
    expect(starsFor(5, 5, true)).toBe(1);
  });
  it('хранится лучший результат', () => {
    const st = mem();
    saveStars(st, 4, 2);
    saveStars(st, 4, 1);
    expect(loadStars(st)[4]).toBe(2);
    saveStars(st, 4, 3);
    saveStars(st, 5, 1);
    expect(totalStars(loadStars(st))).toBe(4);
  });
  it('дальний уровень не уменьшается при переигровке', () => {
    const st = mem();
    bumpMaxLevel(st, 12);
    bumpMaxLevel(st, 3);
    expect(loadMaxLevel(st)).toBe(12);
    expect(chapterOf(20)).toBe(0);
    expect(chapterOf(21)).toBe(1);
  });
});

describe('испытание дня', () => {
  it('серия растёт по дням подряд и сбрасывается после пропуска', () => {
    const st = mem();
    expect(completeDaily(st, 100)).toEqual({ streak: 1, reward: dailyReward(1) });
    expect(completeDaily(st, 100).reward).toBe(0); // второй раз за день — без награды
    expect(completeDaily(st, 101).streak).toBe(2);
    expect(dailyState(st, 101).done).toBe(true);
    expect(dailyState(st, 103).streak).toBe(0); // пропустил день
    expect(completeDaily(st, 103).streak).toBe(1);
    expect(dailyReward(3)).toBeGreaterThan(dailyReward(1));
  });
  it('каждый день своя раскладка, уровень проходим', () => {
    const a = dailyLevel(500, 7);
    const b = dailyLevel(501, 7);
    const la = generateUntangle(a.n, a.seed);
    const lb = generateUntangle(b.n, b.seed);
    expect(la.solution.length).toBeGreaterThan(0);
    expect(JSON.stringify(la.ropes.map((r) => r.pts))).not.toBe(JSON.stringify(lb.ropes.map((r) => r.pts)));
  });
});

describe('переводы', () => {
  it('у английского те же ключи, что у русского, и формы слов по числу', async () => {
    const { i18nKeys, setLang, t } = await import('../src/i18n.js');
    const { ru, en } = i18nKeys();
    expect(en.filter((k) => !ru.includes(k))).toEqual([]);
    expect(ru.filter((k) => !en.includes(k))).toEqual([]);
    setLang('ru');
    expect(t('toast.lock', { n: 1 })).toBe('Замок: распутай ещё 1 верёвку');
    expect(t('toast.lock', { n: 3 })).toBe('Замок: распутай ещё 3 верёвки');
    expect(t('map.streak', { n: 5 })).toBe('Серия: 5 дней подряд');
    setLang('en');
    expect(t('toast.lock', { n: 1 })).toBe('Lock: untangle 1 more rope');
    expect(t('map.streak', { n: 2 })).toBe('Streak: 2 days in a row');
    setLang('ru');
  });

  it('у остальных языков все ключи английского, кроме роликов, и те же подстановки', async () => {
    const { i18nKeys, setLang, t } = await import('../src/i18n.js');
    const keys = i18nKeys();
    const need = keys.en.filter((k) => !/^(reel|demo)\./.test(k) && k !== 'ad.dev');
    for (const l of ['es', 'pt', 'de', 'fr', 'tr', 'id']) {
      expect([l, need.filter((k) => !keys[l].includes(k))]).toEqual([l, []]);
      expect([l, keys[l].filter((k) => !keys.en.includes(k))]).toEqual([l, []]);
      setLang(l);
      // подстановки {n}/{t}/{p} не потерялись
      const marks = (k) => (t(k, { n: 77777, t: '§t', p: '§p' }).match(/77777|§t|§p/g) || []).sort().join();
      for (const k of need) {
        setLang('en');
        const en = marks(k);
        setLang(l);
        expect([l, k, marks(k)]).toEqual([l, k, en]);
      }
    }
    setLang('fr');
    expect(t('toast.lock', { n: 1 })).toBe('Cadenas : démêle encore 1 corde');
    setLang('ru');
  });
});

describe('выбор языка', () => {
  it('сохранённый выбор важнее языка системы, ?lang= важнее всего', async () => {
    const { detectLang } = await import('../src/i18n.js');
    const st = { m: { 'uzelki.lang': 'en' }, getItem(k) { return this.m[k] ?? null; } };
    expect(detectLang({ language: 'ru-RU' }, '', st)).toBe('en');
    expect(detectLang({ language: 'ru-RU' }, '?lang=ru', st)).toBe('ru');
    expect(detectLang({ language: 'de-DE' }, '', { getItem: () => null })).toBe('de');
    expect(detectLang({ language: 'pt-BR' }, '', { getItem: () => null })).toBe('pt');
    expect(detectLang({ language: 'in-ID' }, '', { getItem: () => null })).toBe('id');
    expect(detectLang({ language: 'ja-JP' }, '', { getItem: () => null })).toBe('en');
    expect(detectLang({ language: 'uk-UA' }, '', { getItem: () => null })).toBe('ru');
  });
});
