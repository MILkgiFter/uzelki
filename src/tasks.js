// Ежедневные задания (по образцу «Стрелок»): 3 задания на день, прогресс по событиям игры, награды монетами.
// Без DOM: сохранение передаётся снаружи объектом, день — номер из economy.js dayIndex.
import { CFG } from './config.js';

const T = () => CFG.tasks;

// простой ГПСЧ по номеру дня — у всех игроков в этот день одинаковые задания
function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3 задания разных видов на день
export function tasksFor(day) {
  const r = rand(day * 7349 + 101);
  const pool = T().pool.slice();
  const out = [];
  while (out.length < T().perDay && pool.length) {
    const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
    if (!out.some((o) => o.kind === t.kind)) out.push(t);
  }
  return out;
}

// сохранение → состояние на сегодня (вчерашний прогресс сгорает)
export function normTasks(saved, day) {
  const ok = saved && typeof saved === 'object' && saved.day === day;
  return {
    day,
    prog: ok && saved.prog && typeof saved.prog === 'object' ? { ...saved.prog } : {},
    got: ok && saved.got && typeof saved.got === 'object' ? { ...saved.got } : {},
    bonus: ok && saved.bonus === true,
  };
}

// сколько прибавляет событие к заданию данного вида
// события: { type: 'rope', n } — распутано n верёвок (по пройденному уровню); { type: 'win', stars, daily, usedBoost } — уровень пройден
function gain(kind, ev) {
  if (ev.type === 'rope') return kind === 'ropes' ? ev.n || 1 : 0;
  if (ev.type !== 'win') return 0;
  if (kind === 'wins') return 1;
  if (kind === 'perfect') return ev.stars >= 3 ? 1 : 0;
  if (kind === 'noBoost') return ev.usedBoost ? 0 : 1;
  if (kind === 'daily') return ev.daily ? 1 : 0;
  if (kind === 'stars') return ev.stars || 0;
  return 0;
}

// → новое состояние и задания, выполненные именно этим событием
export function tasksEvent(saved, day, ev) {
  const state = normTasks(saved, day);
  const completed = [];
  for (const t of tasksFor(day)) {
    const was = state.prog[t.id] || 0;
    if (was >= t.goal) continue;
    const now = Math.min(t.goal, was + gain(t.kind, ev));
    state.prog[t.id] = now;
    if (now >= t.goal) completed.push(t);
  }
  return { state, completed };
}

// список на сегодня с прогрессом: { ...задание, n, done, got }
export function tasksStatus(saved, day) {
  const state = normTasks(saved, day);
  return tasksFor(day).map((t) => {
    const n = state.prog[t.id] || 0;
    return { ...t, n, done: n >= t.goal, got: !!state.got[t.id] };
  });
}

// есть выполненное, но не забранное задание
export function tasksReady(saved, day) {
  return tasksStatus(saved, day).some((x) => x.done && !x.got);
}

// забрать награду; за последнее из трёх — ещё и бонус дня. → { state, coins, bonus }
export function claimTask(saved, day, id) {
  const state = normTasks(saved, day);
  const list = tasksStatus(state, day);
  const t = list.find((x) => x.id === id);
  if (!t || !t.done || t.got) return { state, coins: 0, bonus: false };
  state.got[id] = true;
  let coins = t.coins;
  let bonus = false;
  if (!state.bonus && list.every((x) => x.id === id || x.got)) {
    state.bonus = true;
    bonus = true;
    coins += T().bonus;
  }
  return { state, coins, bonus };
}
