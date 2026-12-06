import { describe, it, expect } from 'vitest';
import { CFG } from '../src/config.js';
import { reminderPlan } from '../src/notify.js';

const day = (h, m = 0) => new Date(2026, 11, 10, h, m);

describe('напоминания', () => {
  it('испытание не пройдено и до вечера далеко — сегодня в 19:00', () => {
    const [d] = reminderPlan(day(10), false);
    expect(d.at).toEqual(new Date(2026, 11, 10, CFG.notify.hour));
  });

  it('испытание пройдено или уже вечер — завтра', () => {
    expect(reminderPlan(day(10), true)[0].at).toEqual(new Date(2026, 11, 11, CFG.notify.hour));
    expect(reminderPlan(day(18, 30), false)[0].at).toEqual(new Date(2026, 11, 11, CFG.notify.hour));
  });

  it('«скучаем» — через несколько дней, id разные, все в будущем', () => {
    const list = reminderPlan(day(23), false);
    expect(list.length).toBe(1 + CFG.notify.backDays.length);
    expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    for (const x of list) expect(x.at > day(23)).toBe(true);
  });

  it('переход через месяц не ломает дату', () => {
    const list = reminderPlan(new Date(2026, 11, 31, 20), true);
    expect(list[0].at).toEqual(new Date(2027, 0, 1, CFG.notify.hour));
  });
});
