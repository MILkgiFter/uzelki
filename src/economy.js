// Экономика: монеты, цены, награды, правила рекламы, товары. Чистая логика, без DOM.
import { CFG } from './config.js';

const E = () => CFG.economy;

function readJSON(storage, key, fallback) {
  try {
    const v = JSON.parse(storage.getItem(key));
    return v === null || v === undefined ? fallback : v;
  } catch {
    return fallback;
  }
}

function writeJSON(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // хранилище недоступно — значение живёт до перезапуска
  }
}

// ---------- Монеты ----------

export function loadCoins(storage) {
  const v = readJSON(storage, E().coinsKey, E().startCoins);
  return Number.isInteger(v) && v >= 0 ? v : E().startCoins;
}

export function saveCoins(storage, coins) {
  writeJSON(storage, E().coinsKey, coins);
}

// Награда за уровень растёт медленно, чтобы поздние уровни были ценнее
export function winReward(level) {
  return E().winBase + Math.floor(level / 10) * E().winPer10;
}

export function boosterPrice(key) {
  return E().prices[key];
}

// Покупка бустера за монеты: возвращает новый баланс или null, если не хватает
export function buyBoosterWithCoins(coins, inv, key) {
  const price = boosterPrice(key);
  if (!price || coins < price) return null;
  inv[key] = Math.min(CFG.boosters.max, inv[key] + 1);
  return coins - price;
}

// ---------- «Без рекламы» ----------

export function noAdsBought(storage) {
  return readJSON(storage, E().noAdsKey, false) === true;
}

export function setNoAds(storage) {
  writeJSON(storage, E().noAdsKey, true);
}

// ---------- Счётчики рекламы ----------

export function dayIndex(date) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

// { day, inter, coinAds, boosterAds } — показы за сегодня (для дневных лимитов)
export function adStats(storage, day) {
  let s = readJSON(storage, E().adStatsKey, null);
  if (!s || typeof s !== 'object' || s.day !== day) s = { day, inter: 0, coinAds: 0, boosterAds: 0 };
  s.inter = Number(s.inter) || 0;
  s.coinAds = Number(s.coinAds) || 0;
  s.boosterAds = Number(s.boosterAds) || 0;
  return s;
}

export function bumpAdStat(storage, day, field) {
  const s = adStats(storage, day);
  s[field]++;
  writeJSON(storage, E().adStatsKey, s);
  return s;
}

export function coinAdsLeft(storage, day) {
  return Math.max(0, E().coinAdDailyCap - adStats(storage, day).coinAds);
}

// Бесплатный бустер за рекламу: сколько раз ещё сегодня
export function boosterAdsLeft(storage, day) {
  return Math.max(0, E().boosterAdDailyCap - adStats(storage, day).boosterAds);
}

// Какой бустер подарить: случайный, но тех, которых у игрока меньше, чаще
export function freeBooster(inv, rand = Math.random) {
  const keys = ['undo', 'slot', 'scissors'];
  const w = keys.map((k) => 1 / (1 + (inv[k] || 0)));
  let x = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < keys.length; i++) {
    x -= w[i];
    if (x <= 0) return keys[i];
  }
  return keys[keys.length - 1];
}

// Показывать ли рекламу между уровнями.
// level — пройденный уровень; since — уровней с прошлой; secs — секунд с прошлой рекламы;
// session — секунд с запуска; today — показов сегодня; noAds — куплено «Без рекламы»;
// played — секунд наиграно всего; quiet — сейчас пауза после окна спецпредложения
export function shouldInterstitial({
  level, since, secs = Infinity, session = Infinity, today = 0, noAds = false, played = Infinity, quiet = false,
}) {
  const A = CFG.ads;
  if (noAds || quiet || level < A.interstitialFrom || played < A.minPlaySec) return false;
  if (session < A.sessionGraceSec || today >= A.dailyCap) return false;
  return since >= A.interstitialEvery && secs >= A.interstitialMinSec;
}

// ---------- Наигранное время ----------

export function loadPlaySec(storage) {
  const v = readJSON(storage, E().playKey, 0);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function addPlaySec(storage, sec) {
  const v = loadPlaySec(storage) + sec;
  writeJSON(storage, E().playKey, v);
  return v;
}

// ---------- Спецпредложение ----------
// Хранится только время показа окна (мс). Таймер считается от него.

export function offerShownAt(storage) {
  const v = readJSON(storage, CFG.offer.key, null);
  return v && Number.isFinite(v.shownAt) ? v.shownAt : null;
}

export function markOfferShown(storage, now) {
  writeJSON(storage, CFG.offer.key, { shownAt: now });
}

// Показать окно сейчас? Один раз, после fromLevel и minPlaySec, если набор ещё не куплен
export function shouldShowOffer({ level, played, shownAt, owned = false }) {
  const O = CFG.offer;
  return shownAt === null && !owned && level >= O.fromLevel && played >= O.minPlaySec;
}

// Сколько секунд осталось у акции (0 — не идёт или закончилась)
export function offerLeftSec(shownAt, now) {
  if (shownAt === null) return 0;
  return Math.max(0, Math.ceil((shownAt + CFG.offer.durationSec * 1000 - now) / 1000));
}

// Пауза в рекламе после окна акции
export function offerQuiet(shownAt, now) {
  return shownAt !== null && now - shownAt < CFG.ads.afterOfferQuietSec * 1000;
}

// 86399 → «23:59:59»
export function formatLeft(sec) {
  const s = Math.max(0, Math.floor(sec));
  const p = (n) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

// ---------- Товары за реальные деньги ----------

export const productOf = (id) => CFG.products.find((p) => p.id === id) || null;

// Что даёт товар: { coins, boosters: {undo, slot, scissors}, noAds }
export function grantsFor(id) {
  const p = productOf(id);
  const out = { coins: 0, boosters: {}, noAds: false };
  if (!p) return out;
  for (const [k, v] of Object.entries(p.grant)) {
    if (k === 'coins') out.coins = v;
    else if (k === 'noAds') out.noAds = v === true;
    else out.boosters[k] = v;
  }
  return out;
}

// Применить выдачу к состоянию игрока (без хранилища — вызывающий сохраняет сам)
export function applyGrant(player, grant) {
  player.coins += grant.coins;
  for (const [k, v] of Object.entries(grant.boosters)) {
    player.inv[k] = Math.min(CFG.boosters.max, (player.inv[k] || 0) + v);
  }
  if (grant.noAds) player.noAds = true;
  return player;
}
