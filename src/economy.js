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

// { day, inter, coinAds } — показы за сегодня (для дневных лимитов)
export function adStats(storage, day) {
  let s = readJSON(storage, E().adStatsKey, null);
  if (!s || typeof s !== 'object' || s.day !== day) s = { day, inter: 0, coinAds: 0 };
  s.inter = Number(s.inter) || 0;
  s.coinAds = Number(s.coinAds) || 0;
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

// Показывать ли рекламу между уровнями.
// level — пройденный уровень; since — уровней с прошлой; secs — секунд с прошлой рекламы;
// session — секунд с запуска; today — показов сегодня; noAds — куплено «Без рекламы»
export function shouldInterstitial({ level, since, secs = Infinity, session = Infinity, today = 0, noAds = false }) {
  const A = CFG.ads;
  if (noAds || level < A.interstitialFrom) return false;
  if (session < A.sessionGraceSec || today >= A.dailyCap) return false;
  return since >= A.interstitialEvery && secs >= A.interstitialMinSec;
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
