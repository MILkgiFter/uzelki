import { describe, it, expect } from 'vitest';
import {
  loadCoins, saveCoins, winReward, buyBoosterWithCoins, noAdsBought, setNoAds,
  adStats, bumpAdStat, coinAdsLeft, shouldInterstitial, grantsFor, applyGrant,
  loadPlaySec, addPlaySec, offerShownAt, markOfferShown, shouldShowOffer, offerLeftSec, offerQuiet, formatLeft,
} from '../src/economy.js';
import { CFG } from '../src/config.js';

function memStorage(init = {}) {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => (m[k] = String(v)) };
}

describe('монеты', () => {
  it('стартовый баланс и сохранение', () => {
    const st = memStorage();
    expect(loadCoins(st)).toBe(CFG.economy.startCoins);
    saveCoins(st, 345);
    expect(loadCoins(st)).toBe(345);
  });
  it('битое значение — стартовый баланс', () => {
    expect(loadCoins(memStorage({ [CFG.economy.coinsKey]: '-5' }))).toBe(CFG.economy.startCoins);
  });
  it('награда растёт с уровнем', () => {
    expect(winReward(25)).toBeGreaterThan(winReward(5));
  });
  it('покупка бустера за монеты', () => {
    const inv = { undo: 0, slot: 0, scissors: 0 };
    expect(buyBoosterWithCoins(1000, inv, 'scissors')).toBe(1000 - CFG.economy.prices.scissors);
    expect(inv.scissors).toBe(1);
    expect(buyBoosterWithCoins(10, inv, 'scissors')).toBeNull();
    expect(inv.scissors).toBe(1);
  });
});

describe('реклама', () => {
  it('без рекламы сохраняется', () => {
    const st = memStorage();
    expect(noAdsBought(st)).toBe(false);
    setNoAds(st);
    expect(noAdsBought(st)).toBe(true);
  });
  it('дневные счётчики сбрасываются на новый день', () => {
    const st = memStorage();
    bumpAdStat(st, 100, 'coinAds');
    bumpAdStat(st, 100, 'coinAds');
    expect(adStats(st, 100).coinAds).toBe(2);
    expect(coinAdsLeft(st, 100)).toBe(CFG.economy.coinAdDailyCap - 2);
    expect(adStats(st, 101).coinAds).toBe(0);
  });
  const A = CFG.ads;
  const ok = { level: A.interstitialFrom + 5, since: A.interstitialEvery, secs: A.interstitialMinSec, session: 1e6, today: 0 };
  it('между уровнями — когда все условия выполнены', () => {
    expect(shouldInterstitial(ok)).toBe(true);
  });
  it('не на ранних уровнях, не часто, не в начале сессии, не после покупки', () => {
    expect(shouldInterstitial({ ...ok, level: A.interstitialFrom - 1 })).toBe(false);
    expect(shouldInterstitial({ ...ok, since: A.interstitialEvery - 1 })).toBe(false);
    expect(shouldInterstitial({ ...ok, secs: A.interstitialMinSec - 1 })).toBe(false);
    expect(shouldInterstitial({ ...ok, session: A.sessionGraceSec - 1 })).toBe(false);
    expect(shouldInterstitial({ ...ok, today: A.dailyCap })).toBe(false);
    expect(shouldInterstitial({ ...ok, noAds: true })).toBe(false);
  });
  it('мягкое начало: не пока наиграно мало и не сразу после акции', () => {
    expect(shouldInterstitial({ ...ok, played: A.minPlaySec - 1 })).toBe(false);
    expect(shouldInterstitial({ ...ok, played: A.minPlaySec })).toBe(true);
    expect(shouldInterstitial({ ...ok, quiet: true })).toBe(false);
  });
});

describe('спецпредложение', () => {
  const O = CFG.offer;
  const ready = { level: O.fromLevel, played: O.minPlaySec, shownAt: null, owned: false };
  it('показывается один раз, когда игрок втянулся', () => {
    expect(shouldShowOffer(ready)).toBe(true);
    expect(shouldShowOffer({ ...ready, level: O.fromLevel - 1 })).toBe(false);
    expect(shouldShowOffer({ ...ready, played: O.minPlaySec - 1 })).toBe(false);
    expect(shouldShowOffer({ ...ready, shownAt: 1 })).toBe(false);
    expect(shouldShowOffer({ ...ready, owned: true })).toBe(false);
  });
  it('таймер, пауза рекламы и хранение', () => {
    const st = memStorage();
    expect(offerShownAt(st)).toBe(null);
    markOfferShown(st, 1000);
    expect(offerShownAt(st)).toBe(1000);
    expect(offerLeftSec(1000, 1000)).toBe(O.durationSec);
    expect(offerLeftSec(1000, 1000 + O.durationSec * 1000)).toBe(0);
    expect(offerLeftSec(null, 5)).toBe(0);
    expect(offerQuiet(1000, 1000 + 1000)).toBe(true);
    expect(offerQuiet(1000, 1000 + CFG.ads.afterOfferQuietSec * 1000)).toBe(false);
    expect(formatLeft(86399)).toBe('23:59:59');
    expect(formatLeft(65)).toBe('0:01:05');
  });
  it('наигранное время копится', () => {
    const st = memStorage();
    expect(loadPlaySec(st)).toBe(0);
    addPlaySec(st, 5);
    expect(addPlaySec(st, 5)).toBe(10);
  });
  it('акционный набор даёт то же, что стартовый', () => {
    expect(grantsFor(O.product)).toEqual(grantsFor(O.instead));
  });
});

describe('товары', () => {
  it('стартовый набор даёт всё', () => {
    const g = grantsFor('starter_pack');
    expect(g.noAds).toBe(true);
    expect(g.coins).toBeGreaterThan(0);
    expect(Object.keys(g.boosters).sort()).toEqual(['scissors', 'slot', 'undo']);
  });
  it('выдача применяется к игроку', () => {
    const p = { coins: 10, inv: { undo: 1, slot: 0, scissors: 0 }, noAds: false };
    applyGrant(p, grantsFor('starter_pack'));
    expect(p.coins).toBe(10 + grantsFor('starter_pack').coins);
    expect(p.inv.undo).toBe(1 + grantsFor('starter_pack').boosters.undo);
    expect(p.noAds).toBe(true);
  });
  it('неизвестный товар ничего не даёт', () => {
    expect(grantsFor('nope')).toEqual({ coins: 0, boosters: {}, noAds: false });
  });
  it('пакеты монет: чем дороже, тем больше', () => {
    const c = ['coins_small', 'coins_big', 'coins_huge'].map((id) => grantsFor(id).coins);
    expect(c[0] < c[1] && c[1] < c[2]).toBe(true);
  });
});
