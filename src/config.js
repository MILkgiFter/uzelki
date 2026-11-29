// Все числа баланса и визуала живут здесь.
export const CFG = {
  saveKey: 'uzelki.level',

  // Раскладка экрана (в CSS-пикселях)
  hudH: 56,
  spoolAreaH: 100,
  boardPad: 18,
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
  },

  colors: {
    bg: '#F4EBDD',
    board: '#E3C08D',
    boardEdge: '#B9894F',
    grain: '#D4AC74',
    pegLight: '#F5D27A',
    pegDark: '#B8862B',
    pegRim: '#8C6420',
    text: '#5A3E28',
    textSoft: '#7A5A3A',
    button: '#FFF7EA',
    spoolWood: '#A87A45',
    spoolCore: '#C9A574',
    shadow: 'rgba(70, 40, 15, 0.38)',
    highlight: 'rgba(255, 255, 255, 0.9)',
    overlay: 'rgba(60, 40, 25, 0.55)',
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
