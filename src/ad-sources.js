// Логика источников рекламы без SDK (чтобы её можно было тестировать).

// Основной источник и запасной. Источник бросает ошибку, если показать было нечего — тогда тот же вызов
// пробует запасной. Обычный ответ (в т. ч. «закрыл, не досмотрев») — окончательный: второй ролик подряд не показываем.
export function withBackup(main, backup) {
  if (!main || !backup) return main || backup || null;
  const both = (kind) => async () => {
    try {
      return await main[kind]();
    } catch {
      return backup[kind]();
    }
  };
  return { name: main.name, rewarded: both('rewarded'), interstitial: both('interstitial') };
}

// Согласие на персональную рекламу. status — статус UMP, purposes — строка IABTCF_PurposeConsents.
// Нужны цели TCF: 1 (хранение на устройстве), 3 (профиль для рекламы), 4 (персональная реклама).
export function adsConsentAllowed(status, purposes = '') {
  if (status === 'NOT_REQUIRED') return true; // вне ЕС/UK согласие не требуется
  if (status !== 'OBTAINED') return false;
  const p = String(purposes);
  return [1, 3, 4].every((n) => p.charAt(n - 1) === '1');
}
