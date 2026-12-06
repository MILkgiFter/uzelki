// Копилка: с каждой победы часть монет падает в неё сверх обычной награды. Разбить можно покупкой
// (товар CFG.piggy.product). Чистая логика, без DOM; хранилище передаётся снаружи.
// Копится только там, где есть покупки (Google Play, Яндекс), — иначе её нечем разбить.
import { CFG } from './config.js';

const P = () => CFG.piggy;

export function loadPiggy(storage) {
  try {
    const v = JSON.parse(storage.getItem(P().key) || '0');
    return Number.isInteger(v) && v > 0 ? Math.min(v, P().max) : 0;
  } catch {
    return 0;
  }
}

function savePiggy(storage, v) {
  try {
    storage.setItem(P().key, JSON.stringify(v));
  } catch {
    // хранилище недоступно — копилка живёт до перезапуска
  }
}

// Победа: в копилку падает доля награды. → { coins, added, full } — full, если копилка только что заполнилась
export function addToPiggy(storage, winCoins) {
  const was = loadPiggy(storage);
  const added = Math.min(P().max - was, Math.max(0, Math.floor(winCoins * P().share)));
  const coins = was + added;
  if (added > 0) savePiggy(storage, coins);
  return { coins, added, full: added > 0 && coins >= P().max };
}

// Можно ли уже разбивать (пустую продавать нечестно)
export const piggyReady = (coins) => coins >= P().min;

// Разбили (покупка доставлена): сколько монет выдать; копилка пустая
export function breakPiggy(storage) {
  const coins = loadPiggy(storage);
  savePiggy(storage, 0);
  return coins;
}
