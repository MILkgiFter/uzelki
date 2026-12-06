// Звук (записи из public/sounds, запасной вариант — синтез через Web Audio) и вибрация.
import { CFG } from './config.js';

// ---------- Настройки ----------

export function loadSettings(storage) {
  const s = { sound: true, music: false, vibro: true }; // музыка по умолчанию выключена (решение пользователя 2026-12-02)
  try {
    const saved = JSON.parse(storage.getItem(CFG.settingsKey) || 'null');
    if (saved) {
      if (typeof saved.sound === 'boolean') s.sound = saved.sound;
      if (typeof saved.vibro === 'boolean') s.vibro = saved.vibro;
      if (typeof saved.music === 'boolean') s.music = saved.music;
    }
  } catch {
    // битое сохранение — настройки по умолчанию
  }
  return s;
}

export function saveSettings(storage, s) {
  storage.setItem(CFG.settingsKey, JSON.stringify(s));
}

// Глобальная тишина (запись ролика), не трогает настройки игрока
let silenced = false;
export function silence(v) {
  silenced = v;
  updateMusic();
}

// ---------- Вибрация ----------

export const VIBRO = {
  pop: 12,
  blocked: [25],
  denied: [40, 40, 40],
  spoolDone: [18, 40, 18],
  win: [40, 60, 40, 60, 90],
  lose: [160],
  click: 8,
  grab: 8,
};

export function vibrate(settings, name, nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (silenced || !settings.vibro || !nav || typeof nav.vibrate !== 'function') return false;
  // до первого касания браузер всё равно запретит вибрацию — не вызываем
  if (nav.userActivation && !nav.userActivation.hasBeenActive) return false;
  const p = VIBRO[name];
  if (p === undefined) return false;
  try {
    return nav.vibrate(p) !== false;
  } catch {
    return false;
  }
}

// ---------- Синтез ----------

let ac = null;
let master = null;
let noiseBuf = null;

function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master = ac.createGain();
  master.gain.value = CFG.sound.volume;
  master.connect(comp).connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}

// Браузеры разрешают звук только после жеста пользователя — вызывать из обработчика тапа
export function unlockAudio() {
  const a = ctx();
  if (a && a.state === 'suspended') a.resume();
  if (a) {
    loadSamples();
    loadMusic();
  }
}

// ---------- Записи ----------

const samples = new Map(); // имя → AudioBuffer
let raw = null; // имя → промис с байтами файла (качаем сразу при запуске)
let decoding = false;

function fetchSamples() {
  if (raw || typeof window === 'undefined' || typeof fetch !== 'function') return;
  const base = (import.meta.env && import.meta.env.BASE_URL) || './';
  raw = new Map();
  for (const name of CFG.sound.files || []) {
    raw.set(name, fetch(base + 'sounds/' + name + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  }
}
fetchSamples();

// Расшифровка требует AudioContext, а он появляется после первого касания
function loadSamples() {
  if (decoding || !raw) return;
  decoding = true;
  for (const [name, p] of raw) {
    p.then((data) => data && new Promise((ok, fail) => ac.decodeAudioData(data, ok, fail)))
      .then((buf) => buf && samples.set(name, buf))
      .catch(() => {}); // не расшифровалось — останется синтез
  }
}

// ---------- Музыка ----------
// Отдельно от звуков (мимо компрессора), по кругу без зазора, плавно входит и выходит.
// Молчит, когда выключена в настройках, во время рекламы/записи ролика и когда приложение свёрнуто.

const music = { buf: null, loading: false, src: null, gain: null, on: false, hidden: false, startedAt: 0, offset: 0, loopStart: 0, loopEnd: 0 };

function loadMusic() {
  const M = CFG.sound.music;
  if (!M || music.loading || typeof fetch !== 'function') return;
  music.loading = true;
  const base = (import.meta.env && import.meta.env.BASE_URL) || './';
  fetch(base + 'sounds/' + M.file)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((data) => data && new Promise((ok, fail) => ac.decodeAudioData(data, ok, fail)))
    .then((buf) => {
      if (!buf) return;
      // mp3 добавляет тишину в начале и в конце — петля только по звучащей части
      const [a, b] = audibleRange(buf.getChannelData(0));
      music.loopStart = a / buf.sampleRate;
      music.loopEnd = b / buf.sampleRate;
      music.offset = music.loopStart;
      music.buf = buf;
      updateMusic();
    })
    .catch(() => {});
}

// Границы звучащей части: первый и последний отсчёт громче порога
export function audibleRange(data, threshold = 1e-3) {
  let a = 0;
  let b = data.length;
  while (a < b && Math.abs(data[a]) < threshold) a++;
  while (b > a && Math.abs(data[b - 1]) < threshold) b--;
  return [a, b];
}

let musicSetting = true;
export function setMusic(on) {
  musicSetting = on;
  updateMusic();
}

function updateMusic() {
  if (!ac || !music.buf) return;
  const want = musicSetting && !silenced && !music.hidden;
  const M = CFG.sound.music;
  const t = ac.currentTime;
  const fade = M.fadeMs / 1000;
  if (want && !music.on) {
    music.on = true;
    const src = ac.createBufferSource();
    src.buffer = music.buf;
    src.loop = true;
    src.loopStart = music.loopStart;
    src.loopEnd = music.loopEnd;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(M.volume, t + fade);
    src.connect(g).connect(ac.destination);
    src.start(t, music.offset);
    music.src = src;
    music.gain = g;
    music.startedAt = t - (music.offset - music.loopStart);
  } else if (!want && music.on) {
    music.on = false;
    // запоминаем место, чтобы продолжить с него
    const len = music.loopEnd - music.loopStart;
    music.offset = music.loopStart + ((t - music.startedAt) % len);
    const { src, gain } = music;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + fade * 0.4);
    src.stop(t + fade * 0.4 + 0.05);
    music.src = null;
    music.gain = null;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    music.hidden = document.hidden;
    updateMusic();
  });
}

export const musicPlaying = () => music.on;

// сколько записей готово к игре (для проверки)
export const loadedSamples = () => samples.size;

function playSample(name) {
  const buf = samples.get(name);
  if (!buf) return false;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = jitter(CFG.sound.pitchJitter);
  const g = ac.createGain();
  g.gain.value = (CFG.sound.gain && CFG.sound.gain[name]) ?? 1;
  src.connect(g).connect(master);
  src.start();
  return true;
}

function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone({ type = 'sine', f0, f1 = f0, t = 0, dur = 0.1, peak = 0.2, attack = 0.005, filter = null }) {
  const a = ac;
  const st = a.currentTime + t;
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, st);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, st + dur);
  const g = a.createGain();
  env(g, st, peak, attack, dur);
  let node = o;
  if (filter) {
    const fl = a.createBiquadFilter();
    fl.type = filter.type;
    fl.frequency.value = filter.f;
    node = node.connect(fl);
  }
  node.connect(g).connect(master);
  o.start(st);
  o.stop(st + attack + dur + 0.05);
}

function noise({ t = 0, dur = 0.1, peak = 0.2, attack = 0.004, type = 'bandpass', f0 = 1000, f1 = f0, q = 1 }) {
  const a = ac;
  const st = a.currentTime + t;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const fl = a.createBiquadFilter();
  fl.type = type;
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, st);
  if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, st + dur);
  const g = a.createGain();
  env(g, st, peak, attack, dur);
  src.connect(fl).connect(g).connect(master);
  src.start(st, Math.random() * 0.5);
  src.stop(st + attack + dur + 0.05);
}

const jitter = (k = 0.06) => 1 + (Math.random() * 2 - 1) * k;

// Каждый звук — короткое описание словами, чтобы его было удобно обсуждать
export const SOUNDS = {
  pop: {
    title: 'Верёвка слетает',
    desc: 'вжух шумом сверху вниз + щипок струны',
    play() {
      const j = jitter();
      noise({ dur: 0.2, peak: 0.32, type: 'bandpass', f0: 2400 * j, f1: 450 * j, q: 1.3 });
      tone({ type: 'triangle', f0: 540 * j, f1: 270 * j, dur: 0.12, peak: 0.14 });
    },
  },
  wind: {
    title: 'Намотка на катушку',
    desc: 'короткий мягкий «дзынь» вверх',
    play() {
      const j = jitter(0.04);
      tone({ f0: 880 * j, f1: 1320 * j, dur: 0.09, peak: 0.09 });
      noise({ dur: 0.05, peak: 0.05, type: 'highpass', f0: 3500 });
    },
  },
  drop: {
    title: 'Клубок в буфер',
    desc: 'глухой «плюх»',
    play() {
      tone({ f0: 320 * jitter(), f1: 170, dur: 0.12, peak: 0.26 });
      noise({ dur: 0.06, peak: 0.12, type: 'lowpass', f0: 1200 });
    },
  },
  blocked: {
    title: 'Верёвка придавлена',
    desc: 'деревянный «тук»',
    play() {
      tone({ f0: 150, f1: 95, dur: 0.12, peak: 0.38 });
      noise({ dur: 0.03, peak: 0.18, type: 'lowpass', f0: 900 });
    },
  },
  denied: {
    title: 'Буфер полон',
    desc: 'два низких гудка',
    play() {
      for (const t of [0, 0.11]) tone({ type: 'square', f0: 110, dur: 0.07, peak: 0.1, t, filter: { type: 'lowpass', f: 600 } });
    },
  },
  spoolDone: {
    title: 'Катушка заполнена — А (было)',
    desc: 'два звонких тона (квинта)',
    play() {
      tone({ type: 'triangle', f0: 660, dur: 0.25, peak: 0.17 });
      tone({ type: 'triangle', f0: 990, dur: 0.3, peak: 0.17, t: 0.07 });
      tone({ f0: 1980, dur: 0.25, peak: 0.04, t: 0.07 });
    },
  },
  spoolDoneB: {
    title: 'Катушка заполнена — Б',
    desc: 'мягкий колокольчик, долго звенит',
    play() {
      // колокол: основной тон + негармонические обертоны, медленное затухание
      tone({ f0: 1046, dur: 0.7, peak: 0.13, attack: 0.003 });
      tone({ f0: 1046 * 2.76, dur: 0.35, peak: 0.035, attack: 0.003 });
      tone({ f0: 1046 * 5.4, dur: 0.18, peak: 0.015, attack: 0.003 });
      tone({ f0: 1568, dur: 0.6, peak: 0.07, t: 0.09, attack: 0.003 });
    },
  },
  spoolDoneC: {
    title: 'Катушка заполнена — В',
    desc: 'мягкий «пуф» + быстрый мажорный аккорд снизу вверх',
    play() {
      noise({ dur: 0.12, peak: 0.12, type: 'lowpass', f0: 1400, f1: 400 });
      [523, 659, 784].forEach((f, i) => tone({ f0: f, dur: 0.28 - i * 0.04, peak: 0.12, t: 0.04 + i * 0.05 }));
    },
  },
  spoolDoneD: {
    title: 'Катушка заполнена — Г',
    desc: 'короткий «монетка-собрал» (два ярких ноты)',
    play() {
      tone({ type: 'square', f0: 988, dur: 0.07, peak: 0.07, filter: { type: 'lowpass', f: 3000 } });
      tone({ type: 'square', f0: 1319, dur: 0.3, peak: 0.07, t: 0.07, filter: { type: 'lowpass', f: 3000 } });
    },
  },
  win: {
    title: 'Победа',
    desc: 'арпеджио до-ми-соль-до',
    play() {
      [523, 659, 784, 1047].forEach((f, i) => {
        tone({ type: 'triangle', f0: f, dur: i === 3 ? 0.6 : 0.22, peak: 0.18, t: i * 0.1 });
        tone({ f0: f * 2, dur: 0.2, peak: 0.03, t: i * 0.1 });
      });
    },
  },
  lose: {
    title: 'Проигрыш',
    desc: 'три тона вниз',
    play() {
      [392, 330, 262].forEach((f, i) => tone({ f0: f, dur: 0.32, peak: 0.15, t: i * 0.18 }));
    },
  },
  click: {
    title: 'Кнопка',
    desc: 'тихий щелчок',
    play() {
      tone({ f0: 1200, f1: 900, dur: 0.03, peak: 0.09 });
    },
  },
  undo: {
    title: 'Отмена хода',
    desc: 'свист вниз',
    play() {
      tone({ f0: 720, f1: 380, dur: 0.14, peak: 0.15 });
    },
  },
  slot: {
    title: '+1 место',
    desc: 'свист вверх с искоркой',
    play() {
      tone({ f0: 480, f1: 960, dur: 0.14, peak: 0.15 });
      tone({ type: 'triangle', f0: 1760, dur: 0.12, peak: 0.05, t: 0.1 });
    },
  },
  snip: {
    title: 'Ножницы режут',
    desc: '«чик-чик» высоким шумом',
    play() {
      for (const t of [0, 0.07]) noise({ dur: 0.035, peak: 0.28, type: 'highpass', f0: 4200, t });
    },
  },
};

// Запись ролика: сюда сообщается каждый звук (имя и громкость), даже когда игра молчит
let tap = null;
export function tapSounds(f) {
  tap = f;
}

// raw: true — играть ровно этот вариант (для пульта), без подмены из CFG.sound.use
export function playSound(settings, name, { raw = false } = {}) {
  if (tap) tap(name, (CFG.sound.gain && CFG.sound.gain[name]) ?? 1);
  if (silenced || !settings.sound) return;
  if (!ctx()) return;
  if (ac.state === 'suspended') ac.resume();
  if (!raw && playSample(name)) return;
  const s = SOUNDS[raw ? name : (CFG.sound.use && CFG.sound.use[name]) || name];
  if (s) s.play();
}

// Звук + вибрация одним вызовом
export function feedback(settings, name) {
  playSound(settings, name);
  vibrate(settings, name);
}
