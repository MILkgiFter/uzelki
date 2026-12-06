// Покупки за реальные деньги. Источник:
//  • Android-приложение — Google Play Billing (cordova-plugin-purchase, глобальный window.CdvPurchase);
//  • режим разработки — тестовые покупки (выдаются сразу), чтобы проверять магазин в браузере;
//  • Яндекс Игры — ysdk.getPayments (товары с теми же id заводятся в консоли Яндекса, цены — из их каталога);
//  • RuStore и остальные места — платного раздела нет.
// Своего сервера нет: покупку подтверждает стор, выдача — на устройстве, повторная выдача защищена.
import { Capacitor } from '@capacitor/core';
import { CFG } from './config.js';
import { ysdkReady } from './ads.js';
import { loadPiggy, piggyReady } from './piggy.js';

let store = null;
let api = null; // { deliver(productId), onChange() }
let mode = 'none';
let ypay = null; // платежи Яндекса
const ycat = new Map(); // каталог Яндекса: id → { price, … }

const DEV_PRICES = {
  starter_pack: '199 ₽', no_ads: '149 ₽', coins_small: '79 ₽', coins_big: '299 ₽', coins_huge: '599 ₽', starter_offer: '99 ₽', piggy_bank: '149 ₽',
};

// id выданных транзакций — чтобы одна покупка не выдалась дважды (переживают перезапуск)
function loadDone() {
  try {
    const a = JSON.parse(localStorage.getItem(CFG.economy.txKey));
    return new Set(Array.isArray(a) ? a : []);
  } catch {
    return new Set();
  }
}
const delivered = loadDone();
function markDone(key) {
  delivered.add(key);
  try {
    localStorage.setItem(CFG.economy.txKey, JSON.stringify([...delivered].slice(-50)));
  } catch {
    // защита только на этот запуск
  }
}

// Разовые покупки, которые уже есть у игрока (чтобы показать «Куплено» и не продать дважды)
function loadOwned() {
  try {
    const a = JSON.parse(localStorage.getItem(CFG.economy.ownedKey));
    return new Set(Array.isArray(a) ? a : []);
  } catch {
    return new Set();
  }
}
const owned = loadOwned();
function markOwned(id) {
  owned.add(id);
  try {
    localStorage.setItem(CFG.economy.ownedKey, JSON.stringify([...owned]));
  } catch {
    // запомнится до перезапуска; «Восстановить покупки» вернёт
  }
}

function deliver(productId, txId) {
  const p = CFG.products.find((x) => x.id === productId);
  // разовую покупку выдаём только один раз, даже при восстановлении
  if (p && p.type === 'non' && owned.has(productId)) return;
  const key = productId + ':' + (txId || '');
  if (delivered.has(key)) return;
  markDone(key);
  if (p && p.type === 'non') markOwned(productId);
  api.deliver(productId);
}

export const shopAvailable = () => mode !== 'none';
export const shopMode = () => mode;

export async function initShop(a, { dev = false } = {}) {
  api = a;
  const C = window.CdvPurchase;
  // RuStore: покупок нет (монетизация там только для ИП и юрлиц) — магазин продаёт только за монеты
  const rustore = typeof __PORTAL__ === 'string' && __PORTAL__ === 'rustore';
  if (Capacitor.isNativePlatform() && C && !rustore) {
    try {
      store = C.store;
      store.register(
        CFG.products.map((p) => ({
          id: p.id,
          type: p.type === 'cons' ? C.ProductType.CONSUMABLE : C.ProductType.NON_CONSUMABLE,
          platform: C.Platform.GOOGLE_PLAY,
        })),
      );
      store
        .when()
        .approved((tx) => {
          for (const item of tx.products) deliver(item.id, tx.transactionId);
          tx.finish();
        })
        .productUpdated(() => api.onChange());
      await store.initialize([C.Platform.GOOGLE_PLAY]);
      mode = 'play';
      api.onChange();
      return mode;
    } catch {
      store = null;
    }
  }
  if (!Capacitor.isNativePlatform() && (await initYandex())) {
    mode = 'yandex';
    api.onChange();
    return mode;
  }
  if (dev) mode = 'dev';
  return mode;
}

const isCons = (id) => CFG.products.find((x) => x.id === id)?.type === 'cons';

// Платежи Яндекса: каталог и невыданные покупки (вылет посреди оплаты, разовые после переустановки)
async function initYandex() {
  const ysdk = await ysdkReady;
  if (!ysdk?.getPayments) return false;
  try {
    ypay = await ysdk.getPayments({ signed: false });
    for (const p of await ypay.getCatalog()) ycat.set(p.id, p);
  } catch {
    ypay = null;
    return false;
  }
  try {
    await yandexPending();
  } catch {
    // нет сети — выдадим при следующем запуске или по «Восстановить покупки»
  }
  return true;
}

async function yandexPending() {
  for (const pu of await ypay.getPurchases()) {
    deliver(pu.productID, pu.purchaseToken);
    // расходуемое — «погасить», разовое остаётся в списке покупок навсегда
    if (isCons(pu.productID)) ypay.consumePurchase(pu.purchaseToken).catch(() => {});
  }
}

const isOwnedId = (id) => owned.has(id) || !!store?.get(id)?.owned;

// Стартовый набор и спецпредложение — одно и то же: купил одно — второе не нужно
const twins = () => [CFG.offer.product, CFG.offer.instead];
export const starterOwned = () => twins().some(isOwnedId);

// Товар для окна: цена из стора, куплен ли, можно ли купить
export function productItem(id, noAds = false) {
  const p = CFG.products.find((x) => x.id === id);
  const sp = store?.get(id);
  const isOwned =
    p.type === 'non' && (isOwnedId(id) || (twins().includes(id) && starterOwned()) || (id === 'no_ads' && noAds));
  const yp = ycat.get(id);
  const price = mode === 'dev' ? DEV_PRICES[id] : mode === 'yandex' ? yp?.price || '' : sp?.pricing?.price || '';
  const available = mode === 'dev' || (mode === 'yandex' ? !!yp : !!sp?.canPurchase || !!sp?.getOffer?.());
  // копилка: пока в ней мало, купить нельзя (показываем, сколько накопилось)
  const piggy = p.piggy ? loadPiggy(localStorage) : undefined;
  return { ...p, price, owned: isOwned, available: available && (!p.piggy || piggyReady(piggy)), piggy };
}

// Для окна магазина. offerOn — идёт акция: вместо стартового набора показываем акционный
export function shopItems(noAds, offerOn = false) {
  return CFG.products
    .filter((p) => !p.offer)
    .map((p) => productItem(offerOn && p.id === CFG.offer.instead ? CFG.offer.product : p.id, noAds));
}

export async function buy(id) {
  if (mode === 'dev') {
    deliver(id, 'dev-' + Date.now());
    return true;
  }
  if (mode === 'yandex') {
    try {
      const pu = await ypay.purchase({ id });
      deliver(pu.productID, pu.purchaseToken);
      if (isCons(pu.productID)) ypay.consumePurchase(pu.purchaseToken).catch(() => {});
      return true;
    } catch {
      return false; // игрок закрыл окно оплаты или нет сети
    }
  }
  const offer = store?.get(id)?.getOffer?.();
  if (!offer) return false;
  const err = await store.order(offer);
  return !err;
}

// Вернуть разовые покупки после переустановки
export async function restore() {
  if (mode === 'yandex' && ypay) {
    try {
      await yandexPending();
    } catch {
      // нет сети — попробовать позже
    }
  }
  if (mode === 'play' && store) {
    try {
      await store.restorePurchases();
      for (const p of CFG.products) if (p.type === 'non' && store.get(p.id)?.owned) deliver(p.id, 'restore');
    } catch {
      // нет сети — попробовать позже
    }
  }
  api?.onChange();
}
