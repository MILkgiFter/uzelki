// Прогресс игрока: звёзды за уровни, самый дальний уровень, ежедневное испытание и серия дней.
// Чистая логика, хранилище передаётся снаружи (localStorage или заглушка в тестах).
import { CFG } from './config.js';
import { t as tr } from './i18n.js';

const P = () => CFG.progress;

function readJSON(storage, key, fallback) {
  try {
    const v = JSON.parse(storage.getItem(key) || 'null');
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}

// ---------- Звёзды ----------

// 3 — уложился в решение, 2 — чуть больше, 1 — прошёл (или брал ходы за рекламу)
export function starsFor(used, best, adUsed = false) {
  if (adUsed) return 1;
  if (used <= best) return 3;
  if (used <= best + P().twoStarExtra) return 2;
  return 1;
}

export function loadStars(storage) {
  const s = readJSON(storage, P().starsKey, {});
  return s && typeof s === 'object' ? s : {};
}

// Запоминаем лучший результат; возвращает новый словарь
export function saveStars(storage, n, stars) {
  const s = loadStars(storage);
  if (!(s[n] >= stars)) s[n] = stars;
  storage.setItem(P().starsKey, JSON.stringify(s));
  return s;
}

export function totalStars(stars) {
  return Object.values(stars).reduce((a, b) => a + (b || 0), 0);
}

// ---------- Самый дальний уровень ----------

export function loadMaxLevel(storage) {
  const v = parseInt(storage.getItem(P().maxKey) || '1', 10);
  return Number.isFinite(v) && v > 0 ? v : 1;
}

export function bumpMaxLevel(storage, n) {
  const m = Math.max(loadMaxLevel(storage), n);
  storage.setItem(P().maxKey, String(m));
  return m;
}

// ---------- Главы ----------

export function chapterOf(n) {
  return Math.floor((n - 1) / P().chapterSize);
}

export function chapterTitle(i) {
  const name = i < P().chapterCount ? tr('chapter.' + i) : '';
  return tr('chapter', { n: i + 1 }) + (name ? ' · ' + name : '');
}

// ---------- Ежедневное испытание ----------

// { last: день последнего прохождения, streak: серия дней подряд }
export function loadDaily(storage) {
  const d = readJSON(storage, P().dailyKey, null);
  return d && typeof d === 'object' ? { last: d.last ?? null, streak: d.streak || 0 } : { last: null, streak: 0 };
}

// Сегодня уже пройдено? Какая серия будет, если пройти сегодня?
export function dailyState(storage, day) {
  const d = loadDaily(storage);
  const done = d.last === day;
  const alive = d.last === day || d.last === day - 1; // вчера проходил — серия жива
  const streak = alive ? d.streak : 0;
  return { done, streak, nextStreak: done ? streak : streak + 1 };
}

export function dailyReward(streak) {
  return P().dailyBase + P().dailyPerDay * Math.min(Math.max(0, streak - 1), P().dailyMaxBonusDays);
}

// Пройти испытание сегодня: обновить серию, вернуть { streak, reward } (повторно — без награды)
export function completeDaily(storage, day) {
  const st = dailyState(storage, day);
  if (st.done) return { streak: st.streak, reward: 0 };
  storage.setItem(P().dailyKey, JSON.stringify({ last: day, streak: st.nextStreak }));
  return { streak: st.nextStreak, reward: dailyReward(st.nextStreak) };
}

// Уровень испытания: сложность по прогрессу игрока, своя раскладка на каждый день
export function dailyLevel(day, maxLevel) {
  const n = Math.min(P().dailyMaxN, Math.max(P().dailyMinN, maxLevel + 3));
  return { n, seed: day };
}
