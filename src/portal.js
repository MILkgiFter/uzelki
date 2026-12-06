// Веб-портал CrazyGames: их SDK, хранилище прогресса и обязательные вызовы (загрузка, игровой процесс, радость).
// Портал выбирает сборка (__PORTAL__ из vite.config.js, `npm run build:crazy`); в разработке — `?crazy`.
// Ошибки SDK никогда не ломают игру: SDK не загрузился — просто нет рекламы.
import { CFG } from './config.js';

export const PORTAL =
  (typeof __PORTAL__ === 'string' && __PORTAL__) || (new URLSearchParams(location.search).has('crazy') ? 'crazy' : '');
let sdk = null; // window.CrazyGames.SDK
let playing = false; // что сообщили порталу
let wantPlay = false; // что сейчас в игре (сообщим, как только SDK загрузится)
let wantReady = false;

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = ok;
    s.onerror = fail;
    document.head.appendChild(s);
  });
}

// SDK готов → объект SDK, иначе null. Один раз: повторный вызов возвращает тот же результат
let started = null;
export function initPortal() {
  if (!started) started = start();
  return started;
}
async function start() {
  if (PORTAL !== 'crazy') return null;
  // порталы требуют: никакого меню браузера по правой кнопке поверх игры
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  try {
    await loadScript(CFG.portal.crazySdk);
    sdk = window.CrazyGames.SDK;
    await sdk.init();
    if (wantReady) sdk.game?.loadingStop?.();
    else sdk.game?.loadingStart?.();
    if (wantPlay && wantReady) portalGameplay(true);
    return sdk;
  } catch {
    sdk = null;
    return null;
  }
}

// Прогресс — через их модуль Data (тот же интерфейс, что у localStorage), иначе он не переносится между
// устройствами. Модули игры пишут в localStorage напрямую, поэтому перенаправляем только ключи игры (uzelki.*)
// — до загрузки игры (src/boot.js). Ключи самого SDK не трогаем, иначе его запись уходила бы сама в себя.
const OURS = (k) => typeof k === 'string' && k.startsWith('uzelki.');
export function useCrazyData() {
  const data = sdk?.data;
  if (!data || typeof localStorage === 'undefined') return false;
  const P = Storage.prototype;
  const orig = { get: P.getItem, set: P.setItem, del: P.removeItem };
  const ours = (s, k) => s === localStorage && OURS(k);
  P.getItem = function (k) {
    return ours(this, k) ? data.getItem(k) : orig.get.call(this, k);
  };
  P.setItem = function (k, v) {
    return ours(this, k) ? data.setItem(k, String(v)) : orig.set.call(this, k, v);
  };
  P.removeItem = function (k) {
    return ours(this, k) ? data.removeItem(k) : orig.del.call(this, k);
  };
  return true;
}

// игра загрузилась, можно играть
export function portalReady() {
  wantReady = true;
  try {
    sdk?.game?.loadingStop?.();
    // уровень уже загружен под заставкой — игра начинается только сейчас, после загрузки
    if (wantPlay) portalGameplay(true);
  } catch {
    /* не страшно */
  }
}

// идёт уровень (true) / меню, окно победы или проигрыша, реклама (false)
export function portalGameplay(on) {
  wantPlay = on;
  if (!sdk || !wantReady || on === playing) return; // до конца загрузки (заставка) игры ещё нет
  playing = on;
  try {
    on ? sdk.game.gameplayStart() : sdk.game.gameplayStop();
  } catch {
    /* не страшно */
  }
}

// уровень пройден — «момент радости»
export function portalHappy() {
  try {
    sdk?.game?.happytime?.();
  } catch {
    /* не страшно */
  }
}

// реклама: kind = 'rewarded' | 'midgame'; true — досмотрена (за награду) или показана (между уровнями)
export function portalAd(kind) {
  if (!sdk) return Promise.resolve(false);
  const was = playing;
  portalGameplay(false);
  return new Promise((done) => {
    let ok = false;
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      if (was) portalGameplay(true);
      done(ok);
    };
    try {
      sdk.ad.requestAd(kind, {
        adStarted: () => {
          if (kind === 'midgame') ok = true;
        },
        adFinished: () => {
          ok = true;
          finish();
        },
        adError: finish,
      });
    } catch {
      finish();
    }
  });
}
