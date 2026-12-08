// Все числа баланса и визуала живут здесь.
export const CFG = {
  saveKey: 'uzelki.level',
  settingsKey: 'uzelki.settings',
  sound: {
    volume: 0.8,
    // какой вариант звука играет в игре (варианты лежат в SOUNDS, сравниваются в /soundboard.html)
    use: { spoolDone: 'spoolDoneC', coin: 'spoolDoneD' },
    // Записи (Kenney, CC0; источники в assets/CREDITS.md) — public/sounds/<имя>.mp3.
    // Пока файл не загрузился или его нет — играет синтез из SOUNDS.
    files: ['grab', 'drop', 'pop', 'wind', 'blocked', 'denied', 'spoolDone', 'coin', 'win', 'lose', 'click', 'undo', 'slot', 'snip'],
    gain: {}, // подстройка громкости отдельных записей, например { win: 0.8 }
    pitchJitter: 0.04,
    // Фоновая музыка: MintoDog «Cozy Puzzle In-Game 2» (OpenGameArt, CC0), зациклена
    music: { file: 'music.mp3', volume: 0.22, fadeMs: 900 }, // лёгкий разброс высоты, чтобы частые звуки не звучали «одинаково»
  },

  // Заставка: логотип студии, потом «Узелки» с полосой загрузки
  splash: {
    studioMs: 1700, // сколько виден логотип MILkgiFter Games
    minTitleMs: 900, // заставка игры видна не меньше
    finishMs: 250, // полоса добегает до конца после загрузки
    progressTau: 1200, // скорость «ползущей» полосы, мс
    fadeMs: 350, // исчезновение (совпадает с transition в index.html)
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
  // Широкий экран (компьютер, CrazyGames): катушки и буфер — левая колонка, бустеры — правая, доска крупно по центру
  wide: {
    minW: 700, aspect: 1.15, sideMin: 276, sideMax: 380, sideK: 0.26, gap: 18, topGap: 30, maxCell: 120,
    // весь интерфейс увеличивается так, будто окно baseW×baseH (на 1920×1080 — почти вдвое)
    baseW: 1000,
    baseH: 560,
    // фон: тёплый свет от доски к краям и лучи
    bg: ['#FFF4D6', '#FFE3A6', '#F8BE6E'],
    rays: 22,
    rayAlpha: 0.2,
    // доска в деревянной рамке: цвет верха, рамка, её ширина, скругление, толщина (px) и контур
    board: { top: '#FFF6E2', frame: '#E59A55', border: 7, radius: 16, thick: 12, ink: 2.5 },
    // клубки по краям: x, y — доли экрана, r — доля высоты, c — цвет шерсти
    balls: [
      { x: 0.05, y: 0.9, r: 0.15, c: 0 },
      { x: 0.165, y: 0.97, r: 0.09, c: 2 },
      { x: 0.97, y: 0.96, r: 0.15, c: 1 },
      { x: 0.865, y: 1.0, r: 0.08, c: 4 },
      { x: 0.03, y: 0.24, r: 0.06, c: 3 },
      { x: 0.965, y: 0.27, r: 0.065, c: 0 },
    ],
    ballBob: 5, // на сколько качается, px
    ballTurn: 0.16, // на сколько поворачивается, рад
    ballMs: 4200, // период качания
  },
  // Победа: лучи за карточкой и конфетти (из центра и из двух хлопушек по краям)
  winFx: { rays: 14, rayAlpha: 0.5, turnMs: 14000, confetti: 70, cannon: 45 },
  boardTopGap: 10, // доска прижата к буферу, снизу место под бустеры
  boosterBarH: 92,
  boosterGap: 96,
  boosterR: 27,
  maxCell: 92,
  // Интерфейс: верхняя панель, полка катушек, буфер, бустеры
  ui: {
    hudBtnR: 19,
    coinsW: 92,
    settingsW: 210,
    sideCardW: 62,
    lowMoves: 2, // ходов осталось столько или меньше — счётчик краснеет и пульсирует
    // Мультяшный стиль как у верёвок: тёмный контур, тень одной ступенькой, блик-штрих
    ink: 2.5, // толщина контура, px
    depth: 4, // «толщина» кнопки (нижний край), px
    shadeK: 0.2, // на сколько поднята граница тени (доля высоты)
    shadeMax: 7, // но не больше, px — у больших окон тень лишь полоской снизу
  },

  // Верёвки
  ropeWidthK: 0.28, // доля от размера клетки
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
    playKey: 'uzelki.playSec', // сколько секунд всего наиграно (для акции и мягкого начала рекламы)
    playTickSec: 5,
    startCoins: 100,
    winBase: 10, // монет за уровень
    winPer10: 2, // +2 за каждые 10 уровней
    winAdMultiplier: 3, // «забрать ×3» за рекламу
    coinAdReward: 40, // монет за рекламу в магазине
    coinAdDailyCap: 6, // столько раз в день
    boosterAdDailyCap: 1, // бесплатный бустер за рекламу — раз в день
    taskAdMultiplier: 2, // «забрать ×2» за рекламу в заданиях
    prices: { undo: 60, slot: 90, scissors: 120 },
  },

  // Реклама: за награду — всегда по желанию; между уровнями — редко (правила из «Стрелок»)
  ads: {
    devAdMs: 1500, // длительность тестовой рекламы в режиме разработки
    timeoutMs: 120000, // реклама не ответила за это время (зависла сеть) — вернуть звук и ввод
    interstitialFrom: 15, // не раньше этого уровня
    interstitialEvery: 4, // не чаще раза в столько уровней
    interstitialMinSec: 180, // и не чаще раза в столько секунд
    minPlaySec: 600, // и не раньше, чем наиграно 10 минут всего
    afterOfferQuietSec: 3600, // после окна спецпредложения час без рекламы между уровнями
    sessionGraceSec: 90, // первые полторы минуты — без рекламы между уровнями
    dailyCap: 15,
    // AdMob (Android), приложение «Knots». testing: true — тестовая реклама Google
    admob: {
      testing: false,
      rewardedId: 'ca-app-pub-7222055770291725/6682088601',
      interstitialId: 'ca-app-pub-7222055770291725/7874529584',
    },
    // Реклама Яндекса в Android: запасная, когда AdMob не дал ролик. Блоки РСЯ; для проверки — demo-rewarded-yandex, demo-interstitial-yandex
    yandexMobile: {
      enabled: true,
      rewardedId: 'R-M-20601368-1',
      interstitialId: 'R-M-20601368-2',
    },
  },

  // Покупки за реальные деньги (Google Play). Цены задаются в консоли стора.
  products: [
    { id: 'starter_pack', type: 'non', grant: { noAds: true, coins: 500, undo: 5, slot: 5, scissors: 5 } },
    { id: 'no_ads', type: 'non', grant: { noAds: true } },
    { id: 'coins_small', type: 'cons', grant: { coins: 600 } },
    { id: 'coins_big', type: 'cons', grant: { coins: 3500 } },
    { id: 'coins_huge', type: 'cons', grant: { coins: 9000 } },
    // спецпредложение: то же, что стартовый набор, дешевле; продаётся только пока идёт таймер
    { id: 'starter_offer', type: 'non', offer: true, grant: { noAds: true, coins: 500, undo: 5, slot: 5, scissors: 5 } },
    // копилка: выдаёт столько монет, сколько накопилось (src/piggy.js)
    { id: 'piggy_bank', type: 'cons', piggy: true, grant: {} },
  ],

  // Копилка (src/piggy.js): доля монет с победы сверх награды, разбить — покупкой piggy_bank
  piggy: {
    key: 'uzelki.piggy',
    product: 'piggy_bank',
    share: 0.5, // какая часть награды за уровень падает в копилку
    max: 2000, // больше не копится — пора разбивать
    min: 300, // раньше продавать нечего
  },

  // Окно спецпредложения: один раз, когда игрок втянулся
  offer: {
    key: 'uzelki.offer',
    product: 'starter_offer',
    instead: 'starter_pack', // обычный товар, который оно заменяет в магазине
    fromLevel: 10, // показать после этого уровня
    minPlaySec: 900, // и не раньше 15 минут игры
    durationSec: 86400, // таймер — сутки
    discount: 50, // для надписи «−50%»
  },

  // Сложность = доля проигрышей при случайных тапах. Человек играет лучше случайного.
  difficulty: {
    easyUntil: 3, // первые уровни без шанса проиграть
    base: 0.1,
    step: 0.02,
    max: 0.45,
    hard: 0.65, // каждый 10-й уровень
  },

  // 3D-сцена
  three: {
    fov: 30, // угол обзора камеры
    tilt: 18, // наклон камеры от вертикали, градусы (почти сверху, как на образцах)
    heightFill: 1.0, // какую долю высоты прямоугольника доски занимает её проекция
    boardThick: 0.02, // толщина доски, доли клетки (почти нет — лунки прямо на фоне)
    toonSteps: [110, 190, 255], // ступени мультяшного света
    outline: 0.34, // толщина контура (доли радиуса верёвки)
    puckR: 0.4, // радиус кольца-гвоздика (доли клетки)
    holeK: 0.42, // отверстие — доля радиуса кольца
    ringFlat: 0.62, // сплющенность кольца по высоте
    strandRough: 0.3, // глянец прядей (меньше — глянцевее)
    puckH: 1.45, // высота шайбы (доли толщины верёвки)
    roughness: 0.62, // матовость прядей (ткань, не пластик)
    sheen: 0.9, // бархатный отлив ткани
    fiber: 0.55, // заметность волокон на пряди
    strandOffset: 0.42, // насколько пряди отстоят от оси (доли радиуса)
    strandRadius: 0.6, // толщина пряди (доли радиуса верёвки)
    strandPitch: 1.6, // длина оборота пряди (диаметры)
    strandStep: 0.35, // шаг точек вдоль оси (доли радиуса)
    postAbove: 0.55, // насколько шляпка гвоздика выше петли (доли толщины)
    flyLift: 4, // высота полёта снятой верёвки (толщины)
    twistPitch: 3.2, // шаг спирали перекрученной пары (толщины на оборот)
    dragLift: 0.9, // насколько поднято кольцо в руке (толщины) — невысоко, чтобы было под пальцем
    dragOver: 2.4, // высота верёвки в руке над кольцами (толщины) — поверх всех
    braidLen: 1.2, // длина повтора рисунка скрутки (диаметры верёвки; два шва на повтор)
    twistSpan: 3, // на сколько повторов сдвигается шов за обхват (больше — пологая спираль)
  },

  // Механика «распутать» (в клетках доски)
  untangle: {
    pegClear: 0.5, // верёвка ближе этого к чужому гвоздику — запутана
    minLen: 1, // длина верёвки после хода
    maxLen: 4.3,
    startMaxLen: 3.2, // длина в распутанной раскладке
    sagMin: 0.02, // верёвки почти натянуты
    sagMax: 0.06,
    scrambleMax: 14, // больше ходов-запутываний не делаем
    dropRadius: 0.55, // насколько близко к лунке надо отпустить конец
    grabRadius: 0.55, // насколько близко к шайбе надо нажать
    adMoves: 5, // ходов за рекламу после проигрыша
    threeUntil: 2, // уровни с 3 верёвками
    sixUntil: 6, // с 6
    nineUntil: 16, // с 9, дальше 12
    tutorialUntil: 2, // на этих уровнях показываем руку-подсказку
  },

  // Напоминания на Android (src/notify.js)
  notify: {
    askedKey: 'uzelki.notifyAsked', // разрешение уже спрашивали
    channel: 'reminders',
    icon: 'ic_stat_knots', // android/app/src/main/res/drawable
    hour: 19, // во сколько напоминать (местное время)
    minAheadMs: 2 * 3600 * 1000, // сегодня — если до напоминания хотя бы столько
    backDays: [3, 7], // «верёвки скучают» — через столько дней без игры
    ids: { daily: 1, back: 10 },
  },

  // Аналитика (src/analytics.js): Firebase, только в приложении и только с согласия
  analytics: { queue: 60 }, // столько событий копим до решения о согласии

  // Веб-портал CrazyGames (src/portal.js)
  // crazyAds: false — Basic Launch: реклама у CrazyGames отключена, кнопок «за рекламу» быть не должно (правило площадки);
  // включить после перевода игры на Full Launch
  portal: { crazySdk: 'https://sdk.crazygames.com/crazygames-sdk-v3.js', crazyAds: false },

  // Ежедневные задания (на карте под испытанием дня): 3 разных вида в день, награда монетами
  tasks: {
    key: 'uzelki.tasks',
    perDay: 3,
    bonus: 100, // за все три задания дня
    pool: [
      { id: 'w3', kind: 'wins', goal: 3, coins: 30 },
      { id: 'w6', kind: 'wins', goal: 6, coins: 60 },
      { id: 'r30', kind: 'ropes', goal: 30, coins: 30 },
      { id: 'r60', kind: 'ropes', goal: 60, coins: 60 },
      { id: 'p2', kind: 'perfect', goal: 2, coins: 40 },
      { id: 'p4', kind: 'perfect', goal: 4, coins: 70 },
      { id: 's8', kind: 'stars', goal: 8, coins: 40 },
      { id: 'n3', kind: 'noBoost', goal: 3, coins: 40 },
      { id: 'd1', kind: 'daily', goal: 1, coins: 50 },
    ],
  },

  // Прогресс: звёзды, главы, ежедневное испытание
  progress: {
    starsKey: 'uzelki.stars',
    maxKey: 'uzelki.maxLevel',
    dailyKey: 'uzelki.daily',
    twoStarExtra: 2, // 2 звезды — если ходов ушло не больше, чем в решении + столько
    chapterSize: 20,
    chapterCount: 6, // у первых глав есть названия (i18n: chapter.0…5)
    dailyBase: 100, // награда за испытание дня
    dailyPerDay: 20, // + за каждый день серии
    dailyMaxBonusDays: 6,
    dailyMinN: 20, // сложность испытания: уровень игрока + 3, но в этих пределах
    dailyMaxN: 60,
  },

  // Особые уровни
  // Ролики (?demo&reel=<имя>&lang=ru|en): уровни подряд, ошибка в первую секунду (early), тексты — reel.<имя>.* в i18n
  reels: {
    width: 2160, // кадр 2160×3840 (4K по вертикали)
    fps: 30,
    dragMs: 380, // перенос кольца «пальцем»
    gapMs: 200, // пауза между ходами
    errAtMs: 250, // когда «игрок» ошибается (early)
    endHoldMs: 2600, // финальная карточка после победы
    list: {
      heart: { levels: [17], early: true },
      climb: { levels: [3, 45], early: false, dragMs: 250, gapMs: 90, betweenMs: 250 }, // длинный — быстрее
      bomb: { levels: [23], early: true },
      genius: { levels: [5], early: true },
      hard: { levels: [20], early: true },
    },
  },

  special: {
    hardFrom: 10, // каждый 10-й — «Сложный»: ходов ровно сколько в решении, награда ×hardReward
    hardSlack: 0,
    hardReward: 2,
    bigFrom: 15, // 15, 25, 35… — «Большой»: 15 верёвок (с big6From — 18) на доске 7×9
    big6From: 35,
    bigScrambleMax: 20,
    bigReward: 2,
    bannerMs: 1700, // надпись «Сложный уровень» в начале
  },
  // Фигурные доски: уровни 17, 27, 37… (n % 10 === mod)
  shapes: { from: 17, mod: 7, list: ['heart', 'diamond', 'cross', 'ring'] },
  introLockMs: 600, // карточку «Новое!» нельзя закрыть случайным тапом сразу
  // Новые механики: с какого уровня появляются (этап «Масштаб»)
  mechanics: {
    stones: {
      from: 7, share: 0.6, min: 2, max: 4, growEvery: 12, // камни в лунках — туда ставить нельзя
    },
    locks: {
      from: 12, share: 0.5, max: 3, growEvery: 14, maxN: 3, // замок на кольце: откроется, когда распутаешь N верёвок
    },
    colorHoles: {
      from: 30, share: 0.5, min: 3, max: 5, growEvery: 20, // цветная лунка: только кольцо своего цвета
    },
    fuses: {
      from: 19, every: 2, max: 2, growEvery: 20, slack: 1, // бомба: распутать верёвку за N ходов (каждый второй уровень)
    },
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
    pairMinSpan: 2.2, // длина перекрученной пары
    pairLead: 0.55, // где верёвки пары сходятся в общую ось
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
    pairsFrom: 6, // с этого уровня — одна перекрученная пара
    pairs2From: 14, // с этого — две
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
    post: '#9A93A3',
    outline: '#2B1E1A',
    knot: '#FF2E4D',
    dropOk: '#22C98A',
    toonBg: '#F6EAD6',
    toonBoard: '#F6EAD6',
    toonBoardSide: '#E6D2B5',
    toonHole: '#DDD0C0',
    puckHole: '#3A2A24',
    stone: '#A39C93', // камень в лунке
    woodLight: '#F0CF9F',
    wood: '#D9A86C',
    woodGrain: '#A8743F',
    woodEdge: '#B98352',
    woodSide: '#B07A45',
    holeWood: '#8E5E33',
    holeDeepWood: '#4A2E16',
    postHead: '#6E6878',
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
    shelf: 'rgba(255, 255, 255, 0.5)',
    shelfRim: 'rgba(255, 255, 255, 0.85)',
    tray: 'rgba(160, 90, 60, 0.12)',
    trayRim: 'rgba(160, 90, 60, 0.18)',
    dock: 'rgba(255, 255, 255, 0.62)',
    toggleOn: '#22C36A',
    toggleOff: '#D9C4B8',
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
    // Мультяшные заливки интерфейса: main — свет, shade — тень, dark — нижний край
    toon: {
      cream: { main: '#FFF8EC', shade: '#F2E3C9', dark: '#D9BF98' },
      orange: { main: '#FF8A2F', shade: '#EE7020', dark: '#B9500C' },
      red: { main: '#FF4F6D', shade: '#EC3555', dark: '#A81D3A' },
      green: { main: '#2BCB8A', shade: '#1BB074', dark: '#0E7A4F' },
      coin: { main: '#FFCB3C', shade: '#F4AE1E', dark: '#C0820A' },
      wood: { main: '#EDBB7E', shade: '#D9A060', dark: '#A86B37' },
      purple: { main: '#9D5CFF', shade: '#8446E8', dark: '#5A27B0' },
    },
    recess: '#EBDDC6', // утопленные места: полка, лоток буфера (как лунки доски)
    recessEdge: '#DCCAAE',
    inkText: '#3A2A24',
  },

  // Цвета шерсти: основной, тёмный (контур), светлый (волокна)
  wool: [
    { main: '#FF4F6D', dark: '#C9264A', light: '#FF9DB0' },
    { main: '#3D8BFF', dark: '#1D5FD0', light: '#9EC5FF' },
    { main: '#FFC738', dark: '#D99A0B', light: '#FFE39A' },
    { main: '#22C98A', dark: '#118F5F', light: '#8EEBC6' },
    { main: '#9D5CFF', dark: '#6A2FD6', light: '#D0B2FF' },
    { main: '#FF8A2F', dark: '#D05F0E', light: '#FFC491' },
    { main: '#FF6BC8', dark: '#D13A98', light: '#FFB8E6' },
  ],
};
