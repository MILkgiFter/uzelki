// Аналитика: Firebase Analytics, только в Android-приложении (на сайте и порталах — молча ничего).
// Персональных данных не шлём: только события игры (названия — по рекомендациям GA4: level_start, level_end…).
// Сбор выключен в манифесте и включается только после согласия (форма UMP в ads.js) — setAnalyticsConsent.
// Любая ошибка плагина не ломает игру.
import { Capacitor } from '@capacitor/core';
import { CFG } from './config.js';

const native = Capacitor.isNativePlatform();
let fa = null; // FirebaseAnalytics
let queue = []; // события до загрузки плагина и до решения о согласии
let consent = null; // null — ещё неизвестно, true/false — решение после формы согласия
let userLang = ''; // свойство «язык» — ставим после включения сбора (до него Firebase его выбрасывает)

// можно ли собирать аналитику. status — статус UMP; purposes — строка IABTCF_PurposeConsents
// («1» на i-м месте — согласие на цель i+1). OBTAINED значит лишь «игрок сделал выбор» (в т. ч. отказался),
// поэтому смотрим цель 1 «хранение на устройстве».
export function analyticsAllowed(status, purposes = '') {
  if (status === 'NOT_REQUIRED') return true; // вне ЕС/UK согласие не требуется
  if (status === 'OBTAINED') return String(purposes).charAt(0) === '1';
  return false; // REQUIRED / UNKNOWN / ошибка — не собираем
}

function flush() {
  const q = queue;
  queue = [];
  if (consent && fa && userLang) fa.setUserProperty({ key: 'lang', value: userLang }).catch(() => {});
  if (consent && fa) for (const [name, params] of q) fa.logEvent({ name, params }).catch(() => {});
}

// согласие выяснено: включить или оставить выключенным сбор; накопленные события — отправить или выбросить
export function setAnalyticsConsent(ok) {
  consent = !!ok;
  if (!fa) return; // плагин ещё грузится — initAnalytics применит решение
  fa.setEnabled({ enabled: consent }).then(flush, () => {});
}

export async function initAnalytics(lang) {
  if (!native) return;
  try {
    fa = (await import('@capacitor-firebase/analytics')).FirebaseAnalytics;
    userLang = lang ? String(lang) : '';
    if (consent !== null) {
      await fa.setEnabled({ enabled: consent });
      flush();
    }
  } catch {
    fa = null;
    queue = [];
  }
}

// событие игры; params — числа и короткие строки
export function track(name, params = {}) {
  if (!native) return;
  if (!fa || consent === null) {
    if (queue.length < CFG.analytics.queue) queue.push([name, params]);
    return;
  }
  if (consent) fa.logEvent({ name, params }).catch(() => {});
}
