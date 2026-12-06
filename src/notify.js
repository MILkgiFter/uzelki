// Напоминания на телефоне (Android, @capacitor/local-notifications): «испытание дня ждёт», «верёвки скучают».
// При каждом запуске старые отменяются и ставятся заново — приходят, только если игрок не заходит.
// Разрешение спрашиваем не при старте, а после первого пройденного испытания дня. Отказал — больше не просим.
// В браузере и на порталах ничего не делает. Любая ошибка плагина не ломает игру.
import { Capacitor } from '@capacitor/core';
import { CFG } from './config.js';

const N = () => CFG.notify;
const native = Capacitor.isNativePlatform();
let LN = null;

// Когда напоминать (без DOM и плагина — проверяется тестами).
// now — Date; dailyDone — испытание дня сегодня уже пройдено. → [{ id, key, at: Date }]
export function reminderPlan(now, dailyDone) {
  const at = (days) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(N().hour, 0, 0, 0);
    return d;
  };
  // сегодня — только если испытание ещё не пройдено и до часа напоминания есть запас
  const today = at(0);
  const first = !dailyDone && today - now >= N().minAheadMs ? today : at(1);
  return [
    { id: N().ids.daily, key: 'daily', at: first },
    ...N().backDays.map((d, i) => ({ id: N().ids.back + i, key: 'back', at: at(d) })),
  ];
}

// Загрузить плагин. Сам плагин из async возвращать нельзя: Capacitor-прокси отвечает на любое свойство,
// и await принял бы его за промис (вызвал бы несуществующий .then). Поэтому — true/false, а плагин в LN.
async function ready() {
  if (!native) return false;
  if (LN) return true;
  try {
    LN = (await import('@capacitor/local-notifications')).LocalNotifications;
    await LN.createChannel({ id: N().channel, name: 'Knots', importance: 3 }).catch(() => {});
  } catch {
    LN = null;
  }
  return !!LN;
}

// Переставить напоминания (если разрешено). texts(key) → { title, body } на текущем языке
export async function scheduleReminders(texts, dailyDone, now = new Date()) {
  if (!(await ready())) return false;
  const P = LN;
  try {
    const perm = await P.checkPermissions();
    if (perm.display !== 'granted') return false;
    const list = reminderPlan(now, dailyDone);
    await P.cancel({ notifications: list.map(({ id }) => ({ id })) }).catch(() => {});
    await P.schedule({
      notifications: list.map(({ id, key, at }) => ({
        id,
        ...texts(key),
        channelId: N().channel,
        smallIcon: N().icon,
        schedule: { at, allowWhileIdle: true },
      })),
    });
    return true;
  } catch {
    return false;
  }
}

// Спросить разрешение один раз (после испытания дня) и сразу поставить напоминания
export async function askReminders(storage, texts, dailyDone) {
  if (!(await ready())) return false;
  const P = LN;
  try {
    const perm = await P.checkPermissions();
    if (perm.display === 'granted') return scheduleReminders(texts, dailyDone);
    if (perm.display === 'denied' || storage.getItem(N().askedKey)) return false;
    storage.setItem(N().askedKey, '1');
    const got = await P.requestPermissions();
    return got.display === 'granted' ? scheduleReminders(texts, dailyDone) : false;
  } catch {
    return false;
  }
}
