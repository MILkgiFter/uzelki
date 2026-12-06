// Тексты игры: русский и английский здесь, ещё 6 языков — src/locales/ (es, pt, de, fr, tr, id).
// Язык — из системы (ru/uk/be/kk → русский, es/pt/de/fr/tr/id → свой, иначе английский), в разработке ?lang=xx.
// Нет строки в языке — берётся английская (так у роликов reel.*/demo.*). t('ключ', { n }) подставляет {n}; tn('ключ', n) — с формой слова по числу.

import ES from './locales/es.js';
import PT from './locales/pt.js';
import DE from './locales/de.js';
import FR from './locales/fr.js';
import TR from './locales/tr.js';
import ID from './locales/id.js';

const RU = {
  'toast.3dFail': '3D пока недоступно — библиотека не загружена',
  'toast.lock': 'Замок: распутай ещё {n} {rope}',
  'toast.topFirst': 'Сначала сними верёвку, которая сверху',
  'toast.boostersOut': 'Бустеры закончились — купи за монеты',
  'toast.purchased': 'Покупка получена',
  'toast.adFail': 'Реклама не загрузилась, попробуй позже',
  'toast.noCoins': 'Не хватает монет',
  'toast.adsDone': 'На сегодня всё, приходи завтра',
  'toast.restored': 'Покупки проверены',
  'rope': ['верёвку', 'верёвки', 'верёвок'],
  'day': ['день', 'дня', 'дней'],
  'booster.undo': 'Отмена',
  'booster.slot': '+1 место',
  'booster.scissors': 'Ножницы',
  'win.title': 'Распутано!',
  'win.daily': 'Испытание дня пройдено',
  'win.level': 'Уровень {n} пройден',
  'win.claimX': 'Забрать ×{n}',
  'win.claim': 'Забрать',
  'win.next': 'Дальше',
  'lose.fuse': 'Бабах!',
  'lose.moves': 'Ходы закончились',
  'lose.fuseSub': 'Фитиль догорел — отмени ход',
  'lose.movesSub': 'Возьми ещё ходов или начни заново',
  'lose.adMoves': '+{n} ходов бесплатно',
  'lose.restart': 'Начать заново',
  'lose.undo': 'Отменить ход',
  'lose.slot': '+1 место в буфере',
  'shop.title': 'Магазин',
  'shop.boosters': 'Бустеры',
  'shop.free': 'Бесплатно',
  'shop.buy': 'Покупки',
  'shop.restore': 'Восстановить покупки',
  'shop.undo': 'Отмена хода',
  'shop.slot': '+1 место в буфере',
  'shop.scissors': 'Ножницы',
  'shop.have': 'У тебя: {n}',
  'shop.coinAd': '+{n} монет',
  'shop.boosterAd': 'Бесплатный бустер',
  'toast.boosterGot': 'Бустер получен: {b}',
  'product.piggy_bank.title': 'Копилка',
  'product.piggy_bank.desc': 'Внутри {n} монет',
  'toast.piggyFull': 'Копилка полная — разбей её в магазине!',
  'shop.left': 'Осталось сегодня: {n}',
  'shop.watch': 'Смотреть',
  'shop.owned': 'Куплено',
  'ad.title': 'Реклама',
  'ad.dev': 'тестовая — только в режиме разработки',
  'tutorial': 'Перетащи конец верёвки на свободную лунку',
  'hud.daily': 'Испытание дня',
  'hud.level': 'Уровень {n}',
  'hud.moves': 'ХОДЫ',
  'hud.next': 'ДАЛЬШЕ',
  'set.sound': 'Звуки',
  'set.music': 'Музыка',
  'set.vibro': 'Вибрация',
  'set.lang': 'Язык',
  'set.privacy': 'Приватность',
  'banner.hard': 'СЛОЖНЫЙ УРОВЕНЬ',
  'banner.hardSub': 'Ходов впритык · награда ×2',
  'banner.big': 'БОЛЬШОЙ УРОВЕНЬ',
  'banner.bigSub': 'Много верёвок · награда ×2',
  'intro.new': 'НОВОЕ!',
  'intro.ok': 'Понятно',
  'intro.stones.title': 'Камни',
  'intro.stones.text': 'На камень кольцо не поставить, и верёвку через камень не протянуть.',
  'intro.locks.title': 'Замок',
  'intro.locks.text': 'Кольцо с замком не сдвинуть, пока не распутаешь столько верёвок, сколько написано на замке.',
  'intro.colorHoles.title': 'Цветные лунки',
  'intro.colorHoles.text': 'В цветную лунку можно поставить только кольцо того же цвета.',
  'intro.fuses.title': 'Бомба',
  'intro.fuses.text': 'Верёвку с бомбой надо распутать, пока не догорел фитиль. Цифра — сколько ходов осталось.',
  'map.title': 'Уровни',
  'map.daily': 'Испытание дня',
  'map.streak': 'Серия: {n} {day} подряд',
  'map.streak0': 'Награда растёт с серией',
  'map.dailyNew': 'Новый узел каждый день',
  'map.done': 'Пройдено ✓',
  'map.play': 'Играть',
  'tasks.title': 'Задания дня',
  'tasks.bonus': 'За все три: +{n}',
  'tasks.bonusGot': 'Все задания выполнены ✓',
  'tasks.claim': 'Забрать',
  'tasks.done': 'Задание выполнено: {t}',
  'task.wins': 'Пройди уровней: {n}',
  'task.ropes': 'Распутай верёвок: {n}',
  'task.perfect': 'Пройди на 3 звезды: {n}',
  'task.stars': 'Собери звёзд: {n}',
  'task.noBoost': 'Пройди без бустеров: {n}',
  'task.daily': 'Пройди испытание дня',
  'chapter': 'Глава {n}',
  'chapter.0': 'Первые узлы',
  'chapter.1': 'Камни и замки',
  'chapter.2': 'Бомбы и фигуры',
  'chapter.3': 'Цветные лунки',
  'chapter.4': 'Большие узлы',
  'chapter.5': 'Мастер узлов',
  'cut': 'Выбери верёвку, чтобы разрезать',
  'splash.loading': 'Загрузка…',
  'notify.daily': 'Испытание дня ждёт 🧶',
  'notify.dailySub': 'Распутай узел и сохрани серию!',
  'notify.back': 'Верёвки скучают 🪢',
  'notify.backSub': 'Заходи распутать новый узел',
  'demo.hook': 'Сможешь распутать?',
  'demo.hook.hard': 'Ходов впритык. Справишься?',
  'demo.hook.big': '18 верёвок. Распутаешь?',
  'demo.hook.heart': 'Распутай сердце',
  'demo.hook.bomb': 'Успей до взрыва!',
  'demo.cta': 'Узелки · играй бесплатно',
  'reel.heart.hook': '99% НЕ РАСПУТАЮТ 😱|смотри до конца',
  'reel.climb.hook': 'УРОВЕНЬ 3 😌|легкотня…',
  'reel.climb.hook2': 'УРОВЕНЬ 45 🤯|а теперь попробуй',
  'reel.bomb.hook': 'СПОРИМ, НЕ УСПЕЕШЬ? 💣|бомба рванёт через пару ходов',
  'reel.genius.hook': 'ТОЛЬКО ГЕНИЙ ЗА 3 ХОДА 🧠|а ты сможешь?',
  'reel.hard.hook': 'ХОДОВ РОВНО ВПРИТЫК 😬|одна ошибка — и всё',
  'reel.err': 'НЕ ТУДА! ❌',
  'reel.end': 'А ТЫ СМОЖЕШЬ? 👇|пиши в комменты, за сколько ходов',
  'reel.card': 'Узелки|играй бесплатно · ссылка в профиле',
  'product.starter_pack.title': 'Стартовый набор',
  'product.starter_pack.desc': 'Без рекламы + 500 монет + бустеры',
  'product.no_ads.title': 'Без рекламы',
  'product.no_ads.desc': 'Навсегда, между уровнями',
  'product.coins_small.title': 'Горсть монет',
  'product.coins_small.desc': '600 монет',
  'product.coins_big.title': 'Мешок монет',
  'product.coins_big.desc': '3 500 монет',
  'product.coins_huge.title': 'Сундук монет',
  'product.coins_huge.desc': '9 000 монет',
  'product.starter_offer.title': 'Спецпредложение',
  'product.starter_offer.desc': 'Стартовый набор со скидкой',
  'offer.title': 'Спецпредложение!',
  'offer.noAds': 'Навсегда без рекламы',
  'offer.coins': '{n} монет',
  'offer.boosters': 'По {n} каждого бустера',
  'offer.left': 'Осталось {t}',
  'offer.buy': 'Забрать за {p}',
  'offer.later': 'Не сейчас',
};

const EN = {
  'toast.3dFail': '3D is unavailable — the library failed to load',
  'toast.lock': 'Lock: untangle {n} more {rope}',
  'toast.topFirst': 'Take the rope on top first',
  'toast.boostersOut': 'Out of boosters — buy more with coins',
  'toast.purchased': 'Purchase received',
  'toast.adFail': 'The ad failed to load, try again later',
  'toast.noCoins': 'Not enough coins',
  'toast.adsDone': "That's all for today, come back tomorrow",
  'toast.restored': 'Purchases restored',
  'rope': ['rope', 'ropes'],
  'day': ['day', 'days'],
  'booster.undo': 'Undo',
  'booster.slot': '+1 Slot',
  'booster.scissors': 'Scissors',
  'win.title': 'Untangled!',
  'win.daily': 'Daily challenge complete',
  'win.level': 'Level {n} complete',
  'win.claimX': 'Claim ×{n}',
  'win.claim': 'Claim',
  'win.next': 'Next',
  'lose.fuse': 'Boom!',
  'lose.moves': 'Out of moves',
  'lose.fuseSub': 'The fuse burned out — undo a move',
  'lose.movesSub': 'Get more moves or start over',
  'lose.adMoves': '+{n} free moves',
  'lose.restart': 'Start over',
  'lose.undo': 'Undo move',
  'lose.slot': '+1 buffer slot',
  'shop.title': 'Shop',
  'shop.boosters': 'Boosters',
  'shop.free': 'Free',
  'shop.buy': 'Purchases',
  'shop.restore': 'Restore purchases',
  'shop.undo': 'Undo move',
  'shop.slot': '+1 buffer slot',
  'shop.scissors': 'Scissors',
  'shop.have': 'You have: {n}',
  'shop.coinAd': '+{n} coins',
  'shop.boosterAd': 'Free booster',
  'toast.boosterGot': 'Booster received: {b}',
  'product.piggy_bank.title': 'Piggy Bank',
  'product.piggy_bank.desc': '{n} coins inside',
  'toast.piggyFull': 'Your piggy bank is full — crack it in the shop!',
  'shop.left': 'Left today: {n}',
  'shop.watch': 'Watch',
  'shop.owned': 'Owned',
  'ad.title': 'Ad',
  'ad.dev': 'test ad — dev mode only',
  'tutorial': 'Drag a rope end to a free hole',
  'hud.daily': 'Daily Challenge',
  'hud.level': 'Level {n}',
  'hud.moves': 'MOVES',
  'hud.next': 'NEXT',
  'set.sound': 'Sounds',
  'set.music': 'Music',
  'set.vibro': 'Vibration',
  'set.lang': 'Language',
  'set.privacy': 'Privacy',
  'banner.hard': 'HARD LEVEL',
  'banner.hardSub': 'Tight moves · reward ×2',
  'banner.big': 'BIG LEVEL',
  'banner.bigSub': 'Lots of ropes · reward ×2',
  'intro.new': 'NEW!',
  'intro.ok': 'Got it',
  'intro.stones.title': 'Stones',
  'intro.stones.text': "You can't put a ring on a stone, and a rope can't pass over it.",
  'intro.locks.title': 'Lock',
  'intro.locks.text': "A locked ring can't move until you untangle as many ropes as the lock shows.",
  'intro.colorHoles.title': 'Color holes',
  'intro.colorHoles.text': 'A colored hole only takes a ring of the same color.',
  'intro.fuses.title': 'Bomb',
  'intro.fuses.text': 'Untangle the rope with a bomb before the fuse burns out. The number shows the moves left.',
  'map.title': 'Levels',
  'map.daily': 'Daily Challenge',
  'map.streak': 'Streak: {n} {day} in a row',
  'map.streak0': 'Rewards grow with your streak',
  'map.dailyNew': 'A new knot every day',
  'map.done': 'Done ✓',
  'map.play': 'Play',
  'tasks.title': 'Daily Tasks',
  'tasks.bonus': 'All three: +{n}',
  'tasks.bonusGot': 'All tasks done ✓',
  'tasks.claim': 'Claim',
  'tasks.done': 'Task complete: {t}',
  'task.wins': 'Beat {n} levels',
  'task.ropes': 'Untangle {n} ropes',
  'task.perfect': 'Get 3 stars {n} times',
  'task.stars': 'Collect {n} stars',
  'task.noBoost': 'Win {n} without boosters',
  'task.daily': 'Beat the daily challenge',
  'chapter': 'Chapter {n}',
  'chapter.0': 'First Knots',
  'chapter.1': 'Stones & Locks',
  'chapter.2': 'Bombs & Shapes',
  'chapter.3': 'Color Holes',
  'chapter.4': 'Big Knots',
  'chapter.5': 'Knot Master',
  'cut': 'Pick a rope to cut',
  'splash.loading': 'Loading…',
  'notify.daily': 'Your daily knot is ready 🧶',
  'notify.dailySub': 'Untangle it and keep your streak!',
  'notify.back': 'The ropes miss you 🪢',
  'notify.backSub': 'A new knot is waiting for you',
  'demo.hook': 'Can you untangle it?',
  'demo.hook.hard': 'Exactly enough moves. Can you?',
  'demo.hook.big': '18 ropes. Can you untangle them?',
  'demo.hook.heart': 'Untangle the heart',
  'demo.hook.bomb': 'Beat the bomb!',
  'demo.cta': 'Knots · play free',
  'reel.heart.hook': '99% CAN’T UNTANGLE THIS 😱|watch till the end',
  'reel.climb.hook': 'LEVEL 3 😌|easy…',
  'reel.climb.hook2': 'LEVEL 45 🤯|now try this one',
  'reel.bomb.hook': 'BET YOU CAN’T BEAT IT 💣|the bomb blows in two moves',
  'reel.genius.hook': 'ONLY A GENIUS IN 3 MOVES 🧠|can you?',
  'reel.hard.hook': 'NOT A SINGLE SPARE MOVE 😬|one mistake and it’s over',
  'reel.err': 'NOPE! ❌',
  'reel.end': 'CAN YOU DO IT? 👇|comment your moves',
  'reel.card': 'Knots|play free · link in bio',
  'product.starter_pack.title': 'Starter Pack',
  'product.starter_pack.desc': 'No ads + 500 coins + boosters',
  'product.no_ads.title': 'No Ads',
  'product.no_ads.desc': 'Forever, between levels',
  'product.coins_small.title': 'Handful of Coins',
  'product.coins_small.desc': '600 coins',
  'product.coins_big.title': 'Bag of Coins',
  'product.coins_big.desc': '3,500 coins',
  'product.coins_huge.title': 'Chest of Coins',
  'product.coins_huge.desc': '9,000 coins',
  'product.starter_offer.title': 'Special Offer',
  'product.starter_offer.desc': 'Starter Pack at a discount',
  'offer.title': 'Special Offer!',
  'offer.noAds': 'No ads, forever',
  'offer.coins': '{n} coins',
  'offer.boosters': '{n} of each booster',
  'offer.left': 'Ends in {t}',
  'offer.buy': 'Get it for {p}',
  'offer.later': 'Not now',
};

const DICT = { ru: RU, en: EN, es: ES, pt: PT, de: DE, fr: FR, tr: TR, id: ID };

// код языка системы/площадки → наш язык
export function langFromCode(code) {
  const l = String(code || '').toLowerCase();
  if (/^(ru|uk|be|kk|uz)/.test(l)) return 'ru';
  const two = l.slice(0, 2);
  if (two === 'in') return 'id'; // старый код индонезийского
  return DICT[two] ? two : 'en';
}

const LANG_KEY = 'uzelki.lang';
const storage = () => (typeof localStorage !== 'undefined' ? localStorage : null);

// Порядок: ?lang= (разработка) → выбор игрока в настройках → язык системы
export function detectLang(nav = typeof navigator !== 'undefined' ? navigator : null, search = typeof location !== 'undefined' ? location.search : '', st = storage()) {
  const q = new URLSearchParams(search).get('lang');
  if (q && DICT[q]) return q;
  try {
    const saved = st && st.getItem(LANG_KEY);
    if (saved && DICT[saved]) return saved;
  } catch {
    // хранилище недоступно — берём язык системы
  }
  // CrazyGames: язык из настроек площадки (SDK уже загружен — src/boot.js), иначе английский
  if (typeof __PORTAL__ === 'string' && __PORTAL__ === 'crazy') {
    return langFromCode(globalThis.CrazyGames?.SDK?.user?.systemInfo?.locale || 'en');
  }
  return langFromCode((nav && (nav.language || (nav.languages && nav.languages[0]))) || 'ru');
}

let lang = detectLang();
export const getLang = () => lang;
export function setLang(l, remember = false) {
  if (!DICT[l]) return;
  lang = l;
  if (remember) {
    try {
      storage()?.setItem(LANG_KEY, l);
    } catch {
      // не сохранилось — до перезапуска язык всё равно сменён
    }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

export const LANGS = Object.keys(DICT);

// Язык площадки (Яндекс Игры) — если игрок сам не выбирал язык в настройках и нет ?lang=
export function applyPlatformLang(code, search = typeof location !== 'undefined' ? location.search : '') {
  if (!code || new URLSearchParams(search).get('lang')) return;
  try {
    if (storage()?.getItem(LANG_KEY)) return;
  } catch {
    // нет доступа к хранилищу — язык площадки всё равно применим
  }
  setLang(langFromCode(code));
}

// Форма слова по числу: ru — [1, 2–4, 5+], fr — [0–1, остальное], остальные — [1, остальное]
export function plural(forms, n, l = lang) {
  if (!Array.isArray(forms)) return forms;
  if (l === 'fr') return n <= 1 ? forms[0] : forms[1];
  if (l === 'ru') {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
    return forms[2];
  }
  return n === 1 ? forms[0] : forms[1];
}

export function t(key, vars = {}) {
  let s = DICT[lang][key] ?? EN[key] ?? RU[key] ?? key;
  if (Array.isArray(s)) s = plural(s, vars.n ?? 0);
  return s.replace(/\{(\w+)\}/g, (m, k) => {
    if (k in vars) return String(vars[k]);
    // {rope}, {day} — слово в нужной форме для числа n
    const forms = DICT[lang][k] ?? RU[k];
    return forms ? plural(forms, vars.n ?? 0) : m;
  });
}

// Все ключи обоих языков (для теста: ничего не забыли перевести)
export const i18nKeys = () => Object.fromEntries(Object.entries(DICT).map(([k, d]) => [k, Object.keys(d)]));
