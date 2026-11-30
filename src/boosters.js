// Бустеры: запас, история ходов, отмена. Чистая логика, без DOM.
import { CFG } from './config.js';
import { createBank, placeInstant } from './spools.js';

export const BOOSTERS = ['undo', 'slot', 'scissors'];

export function loadInventory(storage) {
  const inv = { ...CFG.boosters.start };
  try {
    const saved = JSON.parse(storage.getItem(CFG.boosters.saveKey) || 'null');
    if (saved) for (const k of BOOSTERS) if (Number.isInteger(saved[k]) && saved[k] >= 0) inv[k] = saved[k];
  } catch {
    // битое сохранение — остаётся стартовый запас
  }
  return inv;
}

export function saveInventory(storage, inv) {
  storage.setItem(CFG.boosters.saveKey, JSON.stringify(inv));
}

export function spend(inv, key) {
  if (!(inv[key] > 0)) return false;
  inv[key]--;
  return true;
}

// Последний ход, который можно отменить (снятие или разрез)
export function lastMoveIndex(history) {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].type === 'rope' || history[i].type === 'cut' || history[i].type === 'pair') return i;
  }
  return -1;
}

// Пересобрать состояние по истории: всё «долетает» мгновенно
export function rebuild(level, baseCap, history) {
  const bank = createBank(level.queue, level.slots, baseCap);
  const removed = new Set();
  for (const ev of history) {
    if (ev.type === 'slot') {
      bank.buffer.push(null);
    } else if (ev.type === 'pair') {
      for (const id of ev.ids) {
        placeInstant(bank, level.ropes.find((r) => r.id === id).color);
        removed.add(id);
      }
    } else {
      const rope = level.ropes.find((r) => r.id === ev.id);
      placeInstant(bank, rope.color);
      removed.add(ev.id);
    }
  }
  return { bank, removed };
}

// Отменить последний ход: убрать его из истории и пересобрать состояние
export function undo(level, baseCap, history) {
  const i = lastMoveIndex(history);
  if (i < 0) return null;
  const next = history.filter((_, k) => k !== i);
  return { history: next, ...rebuild(level, baseCap, next) };
}
