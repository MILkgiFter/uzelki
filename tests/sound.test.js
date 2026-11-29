import { describe, it, expect } from 'vitest';
import { loadSettings, saveSettings, vibrate, VIBRO, SOUNDS } from '../src/sound.js';
import { CFG } from '../src/config.js';

function memStorage(init = {}) {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => (m[k] = String(v)) };
}

describe('настройки звука', () => {
  it('по умолчанию всё включено', () => {
    expect(loadSettings(memStorage())).toEqual({ sound: true, vibro: true });
  });
  it('сохраняются', () => {
    const st = memStorage();
    saveSettings(st, { sound: false, vibro: true });
    expect(loadSettings(st)).toEqual({ sound: false, vibro: true });
  });
  it('битое сохранение не ломает', () => {
    expect(loadSettings(memStorage({ [CFG.settingsKey]: 'xx' }))).toEqual({ sound: true, vibro: true });
  });
});

describe('вибрация', () => {
  const nav = () => {
    const calls = [];
    return { calls, vibrate: (p) => (calls.push(p), true) };
  };
  it('вызывает нужный паттерн', () => {
    const n = nav();
    expect(vibrate({ vibro: true }, 'win', n)).toBe(true);
    expect(n.calls).toEqual([VIBRO.win]);
  });
  it('выключенная вибрация молчит', () => {
    const n = nav();
    expect(vibrate({ vibro: false }, 'win', n)).toBe(false);
    expect(n.calls).toEqual([]);
  });
  it('без поддержки (iOS Safari) не падает', () => {
    expect(vibrate({ vibro: true }, 'pop', {})).toBe(false);
  });
  it('у звуков есть название и описание', () => {
    for (const s of Object.values(SOUNDS)) {
      expect(s.title).toBeTruthy();
      expect(s.desc).toBeTruthy();
    }
  });
});
