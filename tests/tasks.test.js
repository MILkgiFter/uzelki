import { describe, it, expect } from 'vitest';
import { CFG } from '../src/config.js';
import { tasksFor, tasksEvent, tasksStatus, claimTask, tasksReady } from '../src/tasks.js';

const win = (o = {}) => ({ type: 'win', stars: 3, daily: false, usedBoost: false, ...o });

describe('ежедневные задания', () => {
  it('3 задания разных видов, одинаковые в один день', () => {
    for (let d = 20000; d < 20030; d++) {
      const a = tasksFor(d);
      expect(a.length).toBe(CFG.tasks.perDay);
      expect(new Set(a.map((t) => t.kind)).size).toBe(a.length);
      expect(tasksFor(d).map((t) => t.id)).toEqual(a.map((t) => t.id));
    }
  });

  it('прогресс копится и не превышает цель', () => {
    const day = 20001;
    let saved = null;
    for (let i = 0; i < 100; i++) saved = tasksEvent(saved, day, { type: 'rope' }).state;
    for (let i = 0; i < 10; i++) saved = tasksEvent(saved, day, win({ daily: true })).state;
    for (const t of tasksStatus(saved, day)) {
      expect(t.n).toBeLessThanOrEqual(t.goal);
      expect(t.done).toBe(true);
    }
  });

  it('вчерашний прогресс сгорает', () => {
    const s = tasksEvent(null, 1, win()).state;
    expect(tasksStatus(s, 2).every((t) => t.n === 0)).toBe(true);
  });

  it('событие сообщает о выполненном задании один раз', () => {
    const day = 20002;
    let saved = null;
    let count = 0;
    for (let i = 0; i < 20; i++) {
      const r = tasksEvent(saved, day, win());
      saved = r.state;
      count += r.completed.length;
    }
    for (let i = 0; i < 100; i++) {
      const r = tasksEvent(saved, day, { type: 'rope' });
      saved = r.state;
      count += r.completed.length;
    }
    expect(count).toBe(tasksStatus(saved, day).filter((t) => t.done).length);
  });

  it('бустер портит «без бустеров», а 1 звезда — «на 3 звезды»', () => {
    const day = 20003;
    const s = tasksEvent(null, day, win({ usedBoost: true, stars: 1 })).state;
    for (const t of tasksStatus(s, day)) {
      if (t.kind === 'noBoost' || t.kind === 'perfect') expect(t.n).toBe(0);
    }
  });

  it('награда выдаётся один раз, за все три — бонус', () => {
    const day = 20004;
    let saved = null;
    for (let i = 0; i < 100; i++) saved = tasksEvent(saved, day, { type: 'rope' }).state;
    for (let i = 0; i < 10; i++) saved = tasksEvent(saved, day, win({ daily: true })).state;
    expect(tasksReady(saved, day)).toBe(true);
    const list = tasksStatus(saved, day);
    let total = 0;
    let bonuses = 0;
    for (const t of list) {
      const r = claimTask(saved, day, t.id);
      saved = r.state;
      total += r.coins;
      if (r.bonus) bonuses++;
      expect(claimTask(saved, day, t.id).coins).toBe(0);
    }
    expect(bonuses).toBe(1);
    expect(total).toBe(list.reduce((a, t) => a + t.coins, 0) + CFG.tasks.bonus);
    expect(tasksReady(saved, day)).toBe(false);
  });

  it('невыполненное задание забрать нельзя', () => {
    const t = tasksFor(5)[0];
    expect(claimTask(null, 5, t.id).coins).toBe(0);
  });
});
