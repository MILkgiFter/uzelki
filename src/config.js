// Все числа баланса и визуала живут здесь.
export const CFG = {
  saveKey: 'uzelki.level',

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
  boardPad: 18,
  boardTopGap: 10, // доска прижата к буферу, снизу место под бустеры
  boosterBarH: 92,
  boosterGap: 96,
  boosterR: 27,
  maxCell: 92,

  // Верёвки
  ropeWidthK: 0.27, // доля от размера клетки
  ropeWidthMin: 8,
  ropeWidthMax: 22,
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
  },

  // Сложность = доля проигрышей при случайных тапах. Человек играет лучше случайного.
  difficulty: {
    easyUntil: 3, // первые уровни без шанса проиграть
    base: 0.12,
    step: 0.03,
    max: 0.6,
    hard: 0.8, // каждый 10-й уровень
  },

  levels: {
    maxSpools: 7, // максимум катушек на уровень (по 3 верёвки)
    spoolEvery: 2, // +1 катушка каждые N уровней
    maxColors: 6,
    colorEvery: 4, // +1 цвет каждые N уровней
    slots: 2, // сколько катушек активно одновременно
    bufferCap: 5,
    solverBudget: 40000, // предел состояний солвера на одну попытку
  },

  boardFrame: 12,

  colors: {
    bgTop: '#F8EFE2',
    bgBottom: '#EBD9BE',
    knit: 'rgba(170, 125, 80, 0.07)',
    vignette: 'rgba(120, 80, 40, 0.16)',
    board: '#DDB47C',
    boardLight: '#EFD2A2',
    frameLight: '#B9824B',
    frameDark: '#8E5C2E',
    boardShadow: 'rgba(80, 45, 15, 0.45)',
    innerShadow: 'rgba(90, 50, 15, 0.22)',
    grain: '#C99C63',
    grainLight: '#F3DCB4',
    pegLight: '#FFF0B8',
    pegMid: '#E2B04A',
    pegDark: '#A9741F',
    pegRim: '#7E561A',
    pegShadow: 'rgba(70, 40, 10, 0.3)',
    spoolShadow: 'rgba(70, 40, 10, 0.16)',
    text: '#5A3E28',
    textSoft: '#8A6845',
    icon: '#6B4A2C',
    btnTop: '#FFFaF0',
    btnBottom: '#F1E1C6',
    btnRim: '#C9A577',
    btnShadow: 'rgba(110, 70, 30, 0.28)',
    primaryTop: '#F08A4B',
    primaryBottom: '#D9622A',
    accent: '#E0703A',
    badge: '#D9443F',
    badgeEmpty: '#B5A08A',
    spoolWood: '#B07E47',
    spoolWoodLight: '#D9A86B',
    spoolWoodDark: '#7E5528',
    spoolCore: '#D7B585',
    well: '#E8D5B5',
    wellDeep: '#D2B88F',
    wellRim: '#C4A77E',
    dotEmpty: 'rgba(138, 104, 69, 0.25)',
    card: '#FFF8EC',
    danger: '#D9443F',
    shadow: 'rgba(70, 40, 15, 0.32)',
    highlight: 'rgba(255, 255, 255, 0.9)',
    overlay: 'rgba(60, 40, 25, 0.75)',
  },

  // Цвета шерсти: основной, тёмный (контур), светлый (волокна)
  wool: [
    { main: '#E2504C', dark: '#B83A37', light: '#F59A97' },
    { main: '#4A8FE0', dark: '#3570B8', light: '#9CC3F2' },
    { main: '#F2CC4B', dark: '#C9A12E', light: '#FBE8A6' },
    { main: '#6DBE6A', dark: '#4E9A4C', light: '#A6DDA2' },
    { main: '#9B6BD3', dark: '#7A4FB0', light: '#CDB0EE' },
    { main: '#F39A3B', dark: '#C97825', light: '#F9C98F' },
    { main: '#EE7DB0', dark: '#C65A8C', light: '#F7B9D6' },
  ],
};
