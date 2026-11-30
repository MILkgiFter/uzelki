// Все числа баланса и визуала живут здесь.
export const CFG = {
  saveKey: 'uzelki.level',
  settingsKey: 'uzelki.settings',
  sound: {
    volume: 0.8,
    // какой вариант звука играет в игре (варианты лежат в SOUNDS, сравниваются в /soundboard.html)
    use: { spoolDone: 'spoolDoneC', coin: 'spoolDoneD' },
  },

  // Раскладка экрана (в CSS-пикселях)
  hudH: 56,
  spoolAreaH: 96,
  bufferAreaH: 50,
  spoolGap: 92,
  bufferGap: 46,
  bufferSlotR: 17,
  spoolLeaveMs: 320,
  spoolEnterMs: 280,
  coilFlyMs: 300,
  toastMs: 1800,
  boardPad: 18,
  boardTopGap: 10, // доска прижата к буферу, снизу место под бустеры
  boosterBarH: 92,
  boosterGap: 96,
  boosterR: 27,
  maxCell: 92,

  // Верёвки
  ropeWidthK: 0.4, // доля от размера клетки
  socketK: 0.3, // радиус лунки — доля клетки
  // Текстура скрученной верёвки (WebGL-слой)
  ropeTex: {
    strands: 1.5, // прядей на одну толщину верёвки (×2 должно быть целым)
    slant: 0.8, // наклон прядей (доля высоты)
    gloss: 0.7, // сила блика
    bendR: 0.9, // радиус скругления изгиба у гвоздика (доли толщины)
    bump: 0.45, // рельеф прядей в варианте «шейдер»
  },
  ropeWidthMin: 8,
  ropeWidthMax: 30,
  hitExtra: 14, // запас по попаданию пальцем, px

  // Анимации (мс)
  shakeMs: 320,
  shakeAmp: 5,
  highlightMs: 700,
  winDelayMs: 450,

  // Физика слёта верёвки
  phys: {
    seg: 9, // расстояние между частицами, px
    gravity: 1400, // px/с²
    damping: 0.985,
    popMs: 140, // сколько верёвка «подпрыгивает», прежде чем её потянет к катушке
    popImpulse: 520, // px/с вверх
    pullSpeed: 1500, // скорость втягивания головы, px/с
    pullAccel: 3200, // ускорение втягивания, px/с²
    windRadius: 16, // частица ближе этого к катушке считается намотанной
    iterations: 10,
  },

  // Генерация уровней
  gen: {
    attempts: 40,
    paintAttempts: 12,
    candidates: 12, // сколько решаемых вариантов сравнить по сложности
    simTrials: 60, // случайных прогонов на оценку сложности
    lossTolerance: 0.07,
  },

  boosters: {
    saveKey: 'uzelki.boosters',
    start: { undo: 3, slot: 2, scissors: 2 }, // стартовый запас (пополнение — на этапе 3: реклама/магазин)
    maxExtraSlots: 2, // сколько раз за уровень можно добавить место в буфер
    max: 999,
  },

  // Монеты и цены
  economy: {
    coinsKey: 'uzelki.coins',
    noAdsKey: 'uzelki.noads',
    adStatsKey: 'uzelki.adstats',
    txKey: 'uzelki.txDone',
    ownedKey: 'uzelki.owned',
    startCoins: 100,
    winBase: 10, // монет за уровень
    winPer10: 2, // +2 за каждые 10 уровней
    winAdMultiplier: 3, // «забрать ×3» за рекламу
    coinAdReward: 40, // монет за рекламу в магазине
    coinAdDailyCap: 6, // столько раз в день
    prices: { undo: 60, slot: 90, scissors: 120 },
  },

  // Реклама: за награду — всегда по желанию; между уровнями — редко (правила из «Стрелок»)
  ads: {
    devAdMs: 1500, // длительность тестовой рекламы в режиме разработки
    interstitialFrom: 8, // не раньше этого уровня
    interstitialEvery: 3, // не чаще раза в столько уровней
    interstitialMinSec: 120, // и не чаще раза в столько секунд
    sessionGraceSec: 90, // первые полторы минуты — без рекламы между уровнями
    dailyCap: 15,
    // AdMob (Android). Тестовые id Google; настоящие подставить перед выпуском
    admob: {
      testing: true,
      rewardedId: 'ca-app-pub-3940256099942544/5224354917',
      interstitialId: 'ca-app-pub-3940256099942544/1033173712',
    },
  },

  // Покупки за реальные деньги (Google Play). Цены задаются в консоли стора.
  products: [
    { id: 'starter_pack', type: 'non', title: 'Стартовый набор', desc: 'Без рекламы + 500 монет + бустеры', grant: { noAds: true, coins: 500, undo: 5, slot: 5, scissors: 5 } },
    { id: 'no_ads', type: 'non', title: 'Без рекламы', desc: 'Навсегда, между уровнями', grant: { noAds: true } },
    { id: 'coins_small', type: 'cons', title: 'Горсть монет', desc: '600 монет', grant: { coins: 600 } },
    { id: 'coins_big', type: 'cons', title: 'Мешок монет', desc: '3 500 монет', grant: { coins: 3500 } },
    { id: 'coins_huge', type: 'cons', title: 'Сундук монет', desc: '9 000 монет', grant: { coins: 9000 } },
  ],

  // Сложность = доля проигрышей при случайных тапах. Человек играет лучше случайного.
  difficulty: {
    easyUntil: 3, // первые уровни без шанса проиграть
    base: 0.1,
    step: 0.02,
    max: 0.45,
    hard: 0.65, // каждый 10-й уровень
  },

  // Физика укладки для 3D (доли радиуса верёвки)
  drape: {
    step: 0.7, // шаг узлов вдоль верёвки
    iterations: 70,
    gravity: 0.25, // насколько за шаг опускается к доске
    contact: 0.96, // 1 — касание точно по диаметру, меньше — чуть вминается
    smooth: 3, // проходов сглаживания за итерацию
    stiffness: 0.5, // жёсткость: чем больше, тем длиннее плавный подъём над верёвкой
  },

  // Форма верёвок (в клетках доски)
  shape: {
    samples: 10, // точек на дугу между гвоздиками
    sagMin: 0.08, // прогиб дуги — доля её длины
    sagMax: 0.2,
    minSpan: 1.4, // верёвка не короче этого
    pegClear: 0.5, // чужая верёвка не ближе к гвоздику
    ropeClear: 0.55, // непересекающиеся верёвки не ближе друг к другу
    edge: 0.3, // насколько дуга может выйти за крайние гвоздики
    tries: 40, // попыток уложить одну верёвку
  },

  levels: {
    maxSpools: 4, // максимум катушек на уровень (по 3 верёвки) — верёвок не больше 12
    spoolEvery: 2, // +1 катушка каждые N уровней
    maxColors: 6,
    colorEvery: 4, // +1 цвет каждые N уровней
    slots: 2, // сколько катушек активно одновременно
    bufferCap: 5,
    bufferCapLate: 4, // с этого уровня буфер меньше — сложность без лишних верёвок
    smallBufferFrom: 12,
    solverBudget: 40000, // предел состояний солвера на одну попытку
  },

  boardFrame: 14,

  colors: {
    bgTop: '#FFE6D2',
    bgBottom: '#FFC7B8',
    bubble: 'rgba(255, 255, 255, 0.35)',
    board: '#FFF1E0',
    boardTop: '#FFFBF4',
    boardSide: '#F0C9A6',
    boardEdgeLight: 'rgba(255, 255, 255, 0.9)',
    boardShadow: 'rgba(170, 80, 50, 0.35)',
    hole: '#CDB49A',
    socket: '#F6E8D8',
    socketDeep: '#E6CFB6',
    socketRim: 'rgba(255, 255, 255, 0.95)',
    nailLight: '#9C97A6',
    nailDark: '#4E4A57',
    capTop: '#FFFFFF',
    capBottom: '#E7DCD2',
    pegLight: '#FFF0B8',
    pegMid: '#E2B04A',
    pegDark: '#A9741F',
    pegShadow: 'rgba(120, 60, 30, 0.28)',
    spoolShadow: 'rgba(120, 60, 30, 0.16)',
    text: '#5B3A2E',
    textSoft: '#94645A',
    icon: '#7A4B3A',
    btnTop: '#FFFFFF',
    btnBottom: '#FFEADF',
    btnRim: '#F2C4AE',
    btnShadow: 'rgba(170, 80, 50, 0.3)',
    pillTop: '#FF9A5C',
    pillBottom: '#F26B3A',
    primaryTop: '#FF9A5C',
    primaryBottom: '#F26B3A',
    accent: '#F26B3A',
    badge: '#FF3D5A',
    badgeEmpty: '#C7A99C',
    boosterColors: {
      undo: ['#6FB8FF', '#3A86FF', '#1F5FC2'],
      slot: ['#6EE7A0', '#22C36A', '#168A4A'],
      scissors: ['#C39BFF', '#8E5CF7', '#6338C2'],
    },
    spoolWood: '#E2A66A',
    spoolWoodLight: '#FFD3A0',
    spoolWoodDark: '#A86B37',
    spoolCore: '#F4D2A8',
    well: '#FFF4EA',
    wellDeep: '#F2D6C2',
    wellRim: '#EDB9A0',
    dotEmpty: 'rgba(148, 100, 90, 0.25)',
    card: '#FFFAF4',
    danger: '#FF3D5A',
    coin: '#FFC93C',
    coinDark: '#D69A12',
    coinLight: '#FFF0B0',
    toast: 'rgba(60, 30, 20, 0.88)',
    rowBg: '#FFF1E6',
    shadow: 'rgba(120, 60, 30, 0.3)',
    highlight: 'rgba(255, 255, 255, 0.95)',
    overlay: 'rgba(90, 40, 30, 0.7)',
  },

  // Цвета шерсти: основной, тёмный (контур), светлый (волокна)
  wool: [
    { main: '#FF4D5E', dark: '#C92A3B', light: '#FF9AA4' },
    { main: '#3A86FF', dark: '#1F5FC2', light: '#9CC3FF' },
    { main: '#FFC93C', dark: '#D69A12', light: '#FFE59A' },
    { main: '#2EC27E', dark: '#178A55', light: '#8EE8BD' },
    { main: '#9B5CF7', dark: '#6A35C2', light: '#CDAEFF' },
    { main: '#FF8A2B', dark: '#D0610F', light: '#FFC28F' },
    { main: '#FF6FB5', dark: '#D23F86', light: '#FFB5D9' },
  ],
};
