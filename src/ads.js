// Реклама. Источник выбирается сам:
//  • Android-приложение: AdMob (плагин @capacitor-community/admob, грузится только там), а если он ролик
//    не дал (например, в России) — реклама Яндекса (свой плагин YandexAdsPlugin.java).
//    В сборке для RuStore (PORTAL 'rustore') — только Яндекс, от AdMob остаётся лишь форма согласия;
//  • Яндекс Игры — их SDK (/sdk.js доступен только на их хостинге);
//  • режим разработки — тестовая «реклама» на 1.5 с, чтобы проверять сценарии в браузере;
//  • иначе (обычный сайт) рекламы нет: кнопки «за рекламу» не показываются.
// Ошибки рекламы никогда не ломают игру: не загрузилась — просто нет награды.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { analyticsAllowed, setAnalyticsConsent, track } from './analytics.js';
import { withBackup, adsConsentAllowed } from './ad-sources.js';
import { CFG } from './config.js';
import { PORTAL, initPortal, portalAd, portalReady } from './portal.js';
import {
  shouldInterstitial, adStats, bumpAdStat, dayIndex, noAdsBought, loadPlaySec, offerShownAt, offerQuiet,
} from './economy.js';

let provider = null;
let onState = () => {};
let sinceInter = 0;
let lastAdAt = 0;
const startedAt = performance.now();

export const adsAvailable = () => !!provider;
export const adProvider = () => (provider ? provider.name : 'none');

// ---------- AdMob (Android) ----------

// игрокам из ЕС/UK Google требует дать возможность поменять выбор — пункт «Конфиденциальность» в настройках
let admob = null;
let privacyRequired = false;
export const privacyNeeded = () => privacyRequired;
export async function showPrivacyOptions() {
  if (!admob) return;
  try {
    await admob.showPrivacyOptionsForm();
    applyAnalyticsConsent((await admob.requestConsentInfo())?.status || '');
  } catch {
    // форма недоступна — ничего страшного
  }
}

// согласие на аналитику и персональную рекламу — по выбору в форме UMP (TcfPlugin.java читает цели IAB TCF)
const Tcf = registerPlugin('Tcf');
let adsConsent = false;
async function applyAnalyticsConsent(status) {
  let purposes = '';
  if (status === 'OBTAINED') {
    try {
      purposes = (await Tcf.getPurposeConsents())?.value || '';
    } catch {
      // нет плагина — считаем, что согласия нет
    }
  }
  setAnalyticsConsent(analyticsAllowed(status, purposes));
  adsConsent = adsConsentAllowed(status, purposes);
  if (yandexMobileOn) YandexAds.setConsent({ value: adsConsent }).catch(() => {}); // игрок поменял выбор
}

// согласие (GDPR/UMP): форма только там, где обязательна
async function askConsent(AdMob) {
  admob = AdMob;
  let status = '';
  try {
    const info = await AdMob.requestConsentInfo();
    status = info?.status || '';
    privacyRequired = info?.privacyOptionsRequirementStatus === 'REQUIRED';
    if (info?.isConsentFormAvailable && status === 'REQUIRED') status = (await AdMob.showConsentForm())?.status || status;
  } catch {
    // без формы реклама показывается неперсонализированной
  }
  await applyAnalyticsConsent(status);
}

async function admobProvider(AdMob) {
  const A = CFG.ads.admob;
  try {
    await AdMob.initialize({ initializeForTesting: A.testing });
  } catch {
    return null;
  }
  return {
    name: 'admob',
    async rewarded() {
      let earned = false;
      const sub = await AdMob.addListener('onRewardedVideoAdReward', () => (earned = true));
      try {
        await AdMob.prepareRewardVideoAd({ adId: A.rewardedId, isTesting: A.testing });
        const r = await AdMob.showRewardVideoAd();
        if (r && (r.amount > 0 || r.type)) earned = true;
      } catch (e) {
        // закрыл, не досмотрев, — это ответ; остальное — «рекламы нет», пусть пробует запасной источник
        if (!earned && e?.code !== 'REWARDED_AD_CANCELLED') throw e;
      } finally {
        sub?.remove?.();
      }
      return earned;
    },
    async interstitial() {
      await AdMob.prepareInterstitial({ adId: A.interstitialId, isTesting: A.testing });
      await AdMob.showInterstitial();
      return true;
    },
  };
}

// ---------- Реклама Яндекса (Android) ----------

const YandexAds = registerPlugin('YandexAds');
let yandexMobileOn = false;

async function yandexMobileProvider() {
  const Y = CFG.ads.yandexMobile;
  if (!Y.enabled || !Capacitor.isPluginAvailable('YandexAds')) return null;
  try {
    await YandexAds.setConsent({ value: adsConsent }); // обязательно до запуска SDK
  } catch {
    return null;
  }
  yandexMobileOn = true;
  YandexAds.init().catch(() => {}); // не ждём: без сети запуск может тянуться, а SDK сам дождётся его перед показом
  return {
    name: 'yandex-mobile',
    rewarded: async () => !!(await YandexAds.showRewarded({ unitId: Y.rewardedId })).earned,
    interstitial: async () => !!(await YandexAds.showInterstitial({ unitId: Y.interstitialId })).shown,
  };
}

// ---------- Яндекс Игры ----------

function onYandexHost() {
  const h = location.hostname;
  return /(^|\.)yandex\.(ru|net|com|by|kz|uz)$/.test(h) || /(^|\.)playhop\.com$/.test(h) || new URLSearchParams(location.search).has('yandex');
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

// Яндекс Игры требуют сообщить «игра готова», когда игрок уже может играть (после заставки)
let gameIsReady = false;
export function markGameReady() {
  gameIsReady = true;
  portalReady();
  window.__ysdk?.features?.LoadingAPI?.ready?.();
}

// SDK Яндекса (или null вне Яндекса) — когда initAds разобрался с площадкой; нужен магазину для платежей
let ysdkResolve;
export const ysdkReady = new Promise((r) => (ysdkResolve = r));

// Язык из настроек Яндекса (ru/en…), если площадка Яндекс
export function platformLang() {
  return window.__ysdk?.environment?.i18n?.lang || null;
}

async function yandexProvider() {
  if (!onYandexHost()) return null;
  try {
    if (!window.YaGames) await loadScript('/sdk.js');
    const ysdk = await window.YaGames.init();
    window.__ysdk = ysdk;
    if (gameIsReady) ysdk.features?.LoadingAPI?.ready?.();
    return {
      name: 'yandex',
      rewarded: () =>
        new Promise((resolve) => {
          let earned = false;
          ysdk.adv.showRewardedVideo({
            callbacks: {
              onRewarded: () => (earned = true),
              onClose: () => resolve(earned),
              onError: () => resolve(false),
            },
          });
        }),
      interstitial: () =>
        new Promise((resolve) => {
          ysdk.adv.showFullscreenAdv({
            callbacks: { onClose: (shown) => resolve(!!shown), onError: () => resolve(false) },
          });
        }),
    };
  } catch {
    return null;
  }
}

// ---------- CrazyGames ----------

async function crazyProvider() {
  if (PORTAL !== 'crazy' || !(await initPortal()) || !CFG.portal.crazyAds) return null; // без рекламы кнопки «×3» и т. п. скрыты
  return { name: 'crazy', rewarded: () => portalAd('rewarded'), interstitial: () => portalAd('midgame') };
}

// ---------- Тестовая реклама (только разработка) ----------

function devProvider() {
  const wait = () => new Promise((r) => setTimeout(r, CFG.ads.devAdMs));
  return {
    name: 'dev',
    async rewarded() {
      await wait();
      return true;
    },
    async interstitial() {
      await wait();
      return true;
    },
  };
}

// ---------- Общий интерфейс ----------

// onAdState(showing, kind) — игра глушит звук и блокирует ввод, пока идёт реклама
export async function initAds({ onAdState, dev = false } = {}) {
  if (onAdState) onState = onAdState;
  if (Capacitor.isNativePlatform()) {
    const rustore = PORTAL === 'rustore';
    let asked = false;
    try {
      const m = await import('@capacitor-community/admob');
      await askConsent(m.AdMob);
      asked = true;
      if (!rustore) provider = await admobProvider(m.AdMob);
    } catch {
      provider = null; // плагин не загрузился — останется реклама Яндекса
    }
    if (!asked || (!provider && !rustore)) setAnalyticsConsent(false); // согласие не выяснили — не собираем
    provider = withBackup(provider, await yandexMobileProvider());
  }
  try {
    if (!provider) provider = await crazyProvider();
    if (!provider) provider = await yandexProvider();
  } catch {
    provider = null;
  } finally {
    ysdkResolve(window.__ysdk || null); // магазин ждёт этого в любом случае
  }
  if (!provider && dev) provider = devProvider();
  return adProvider();
}

async function run(kind) {
  onState(true, kind);
  try {
    // сеть могла зависнуть и не ответить никогда — тогда игра осталась бы без звука и ввода
    const timeout = new Promise((r) => setTimeout(() => r(false), CFG.ads.timeoutMs));
    return await Promise.race([provider[kind](), timeout]);
  } catch {
    return false;
  } finally {
    onState(false, kind);
  }
}

// Реклама за награду; true — досмотрена
export async function showRewarded() {
  if (!provider) return false;
  const earned = await run('rewarded');
  track('ad_rewarded', { earned: earned ? 1 : 0 });
  // игрок сам посмотрел рекламу — межуровневая сдвигается, как будто только что была
  if (earned) lastAdAt = performance.now();
  return earned;
}

// После пройденного уровня: иногда полноэкранная реклама. true — была показана
export async function betweenLevels(level, storage = localStorage) {
  sinceInter++;
  if (!provider) return false;
  const now = performance.now();
  const day = dayIndex(new Date());
  const ok = shouldInterstitial({
    level,
    since: sinceInter,
    secs: lastAdAt ? (now - lastAdAt) / 1000 : Infinity,
    session: (now - startedAt) / 1000,
    today: adStats(storage, day).inter,
    noAds: noAdsBought(storage),
    played: loadPlaySec(storage),
    quiet: offerQuiet(offerShownAt(storage), Date.now()),
  });
  if (!ok) return false;
  sinceInter = 0;
  lastAdAt = now;
  const shown = await run('interstitial');
  if (shown) bumpAdStat(storage, day, 'inter');
  track('ad_interstitial', { level, shown: shown ? 1 : 0 });
  return shown;
}
