// Запись ролика: /?demo&level=7 — игра сама проходит уровень, каждый кадр уходит на dev-сервер
// (vite.config.js → video/frames/), потом ffmpeg собирает mp4 (npm run video).
import { CFG } from './config.js';
import { t as tr } from './i18n.js';
import { silence, tapSounds } from './sound.js';

export async function runDemo(api) {
  const params = new URLSearchParams(location.search);
  if (params.has('reel')) return runReel(api, params.get('reel'));
  const level = Number(params.get('level')) || 9;
  const fps = 30;
  const savedLevel = localStorage.getItem(CFG.saveKey);
  silence(true);
  // в кадре — стартовый запас бустеров, а не текущий у игрока (вернётся в конце, в хранилище не пишется)
  const savedInv = { ...api.inv };
  Object.assign(api.inv, CFG.boosters.start);

  // 1080×1920: логический экран 405×720, плотность 2.667; ?wide — 1920×1080 (экран 1280×720, широкая раскладка)
  // ?clean — без надписей (видео для площадок: только геймплей)
  const wide = params.has('wide');
  const clean = params.has('clean');
  // 3D-модуль грузится асинхронно — дождаться его, чтобы ролик был в нужной графике
  for (let i = 0; i < 100 && api.is3DPending(); i++) await new Promise((r) => setTimeout(r, 100));
  // ?size=1080x1620 — любой кадр (логическая высота 720, ширина по пропорции); например 2:3 для видео CrazyGames
  const size = /^(\d+)x(\d+)$/.exec(params.get('size') || '');
  api.setView(
    size
      ? { W: (720 * size[1]) / size[2], H: 720, dpr: size[2] / 720 }
      : wide
        ? { W: 1280, H: 720, dpr: 1920 / 1280 }
        : { W: 405, H: 720, dpr: 1080 / 405 },
  );
  api.loadLevel(level);
  const S = api.state;
  S.showTaps = true;
  S.recording = true;

  let frame = 0;
  // кадр = WebGL-слой + интерфейс поверх
  const comp = document.createElement('canvas');
  const snap = async () => {
    api.render();
    comp.width = api.canvas.width;
    comp.height = api.canvas.height;
    const cg = comp.getContext('2d');
    const layer = api.layer();
    if (layer) cg.drawImage(layer, 0, 0);
    cg.drawImage(api.canvas, 0, 0);
    const blob = await new Promise((r) => comp.toBlob(r, 'image/jpeg', 0.92));
    await fetch('/__frames/' + frame++, { method: 'POST', body: blob });
  };
  const wait = async (ms) => {
    const n = Math.max(1, Math.round((ms * fps) / 1000));
    for (let i = 0; i < n; i++) {
      api.advance(1000 / fps, fps);
      await snap();
    }
  };
  const busy = () => S.flyers.length || S.coils.length || S.slotAnim.some(Boolean);
  const L = () => api.layout;
  // плавно перенести конец верёвки «пальцем» и отпустить над лункой
  const dragMove = async (m) => {
    const rope = S.level.ropes.find((r) => r.id === m.id);
    const from = L().peg(...rope.pts[m.end]);
    const to = L().peg(...m.to);
    S.drag = { id: m.id, end: m.end, bx: from[0], by: from[1] };
    const [sx, sy] = api.toScreen(from[0], from[1]);
    S.fx.push({ kind: 'ring', x: sx, y: sy, vx: 0, vy: 0, g: 0, r: 12, color: '#FFFFFF', t0: api.now(), life: 480 });
    const steps = Math.round(((Number(params.get('dragMs')) || 420) * fps) / 1000);
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      S.drag.bx = from[0] + (to[0] - from[0]) * e;
      S.drag.by = from[1] + (to[1] - from[1]) * e;
      await wait(1000 / fps);
    }
    api.drop();
  };

  await fetch('/__frames/start', { method: 'POST' });
  document.title = 'DEMO: запись…';

  api.advance(1000 / fps, fps);
  // зацепка в первые секунды: ?hook=hard|big|heart|bomb (по умолчанию — «Сможешь распутать?»)
  const hook = params.get('hook');
  if (!clean) S.caption = { text: tr(hook ? 'demo.hook.' + hook : 'demo.hook'), from: api.now(), to: api.now() + 2200, size: 28 };
  await wait(clean ? 400 : 1000);

  for (const m of S.level.solution) {
    let guard = 0;
    while (busy() && guard++ < 60) await wait(1000 / fps);
    if (S.removed.has(m.id)) continue;
    await dragMove(m);
    await wait(Number(params.get('gap')) || 300);
  }
  let guard = 0;
  while (!S.won && guard++ < 200) await wait(1000 / fps);
  await wait(1300);
  // в конце — название и призыв
  if (!clean) {
    S.caption = { text: tr('demo.cta'), from: api.now(), to: api.now() + 2600, size: 28, y: api.layout.H * 0.2 };
    await wait(2300);
  }

  await fetch('/__frames/done', { method: 'POST', body: JSON.stringify({ fps, frames: frame, level, won: S.won }) });
  // вернуть прогресс и настройки игрока
  if (savedLevel === null) localStorage.removeItem(CFG.saveKey);
  else localStorage.setItem(CFG.saveKey, savedLevel);
  silence(false);
  Object.assign(api.inv, savedInv);
  document.title = S.won ? 'DEMO: готово' : 'DEMO: не прошёл';
}

// ---------- Ролик 4K: /?demo&reel=<имя>&lang=ru|en ----------
// Кадры 2160×3840 без надписей + журнал звуков + моменты (ошибка, смена уровня, победа) в done.json
// + прозрачные PNG надписей (cap-*). Собирает tools/make-reel.py.

const ICON_URL = (import.meta.env.BASE_URL || '/') + 'icons/icon-512.png';
const CAP_FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, sans-serif';

// надпись: строки «крупно|мелко» на тёмной скруглённой плашке (y — доля высоты); card — карточка игры с иконкой
async function drawCaption(W, H, text, { y = 0.115, card = false } = {}) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const k = W / 405;
  const [big, small] = text.split('|');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fit = (str, size, weight, maxW) => {
    let s = size;
    g.font = `${weight} ${s * k}px ${CAP_FONT}`;
    while (g.measureText(str).width > maxW && s > 10) g.font = `${weight} ${--s * k}px ${CAP_FONT}`;
    return s;
  };
  const rr = (x, yy, w, h, r) => {
    g.beginPath();
    g.roundRect(x, yy, w, h, r);
  };
  if (card) {
    const icon = await new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = ICON_URL;
    });
    const w = 300 * k;
    const h = 210 * k;
    const x = (W - w) / 2;
    const top = H * y;
    g.shadowColor = 'rgba(0,0,0,.35)';
    g.shadowBlur = 24 * k;
    g.shadowOffsetY = 8 * k;
    g.fillStyle = '#FFFFFF';
    rr(x, top, w, h, 26 * k);
    g.fill();
    g.shadowColor = 'transparent';
    if (icon) {
      g.save();
      rr(W / 2 - 46 * k, top + 18 * k, 92 * k, 92 * k, 22 * k);
      g.clip();
      g.drawImage(icon, W / 2 - 46 * k, top + 18 * k, 92 * k, 92 * k);
      g.restore();
    }
    g.fillStyle = '#1B1B24';
    fit(big, 30, 900, w - 30 * k);
    g.fillText(big, W / 2, top + 136 * k);
    g.globalAlpha = 0.7;
    fit(small, 15, 700, w - 30 * k);
    g.fillText(small, W / 2, top + 176 * k);
    g.globalAlpha = 1;
  } else {
    const maxW = W * 0.9;
    const s1 = fit(big, 30, 900, maxW - 36 * k);
    const w1 = g.measureText(big).width;
    let w2 = 0;
    let s2 = 0;
    if (small) {
      s2 = fit(small, 18, 800, maxW - 36 * k);
      w2 = g.measureText(small).width;
    }
    const pw = Math.max(w1, w2) + 40 * k;
    const ph = (s1 + (small ? s2 + 8 : 0) + 22) * k;
    const top = H * y;
    g.fillStyle = 'rgba(14,14,22,0.84)';
    g.shadowColor = 'rgba(0,0,0,.3)';
    g.shadowBlur = 16 * k;
    rr((W - pw) / 2, top, pw, ph, 18 * k);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#FFFFFF';
    g.font = `900 ${s1 * k}px ${CAP_FONT}`;
    g.fillText(big, W / 2, top + (11 + s1 / 2) * k);
    if (small) {
      g.globalAlpha = 0.9;
      g.font = `800 ${s2 * k}px ${CAP_FONT}`;
      g.fillText(small, W / 2, top + (11 + s1 + 8 + s2 / 2) * k);
      g.globalAlpha = 1;
    }
  }
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

async function runReel(api, name) {
  const R = CFG.reels;
  const reel = R.list[name];
  if (!reel) {
    document.title = 'DEMO: нет ролика ' + name;
    return;
  }
  const fps = R.fps;
  const savedLevel = localStorage.getItem(CFG.saveKey);
  silence(true);
  const savedInv = { ...api.inv };
  Object.assign(api.inv, CFG.boosters.start);
  for (let i = 0; i < 100 && api.is3DPending(); i++) await new Promise((r) => setTimeout(r, 100));
  api.setView({ W: 405, H: 720, dpr: R.width / 405 });

  let frame = 0;
  const sounds = [];
  const marks = { levels: [] };
  const tSec = () => frame / fps;
  tapSounds((n, gain) => sounds.push({ name: n, t: +tSec().toFixed(3), gain }));

  const comp = document.createElement('canvas');
  const snap = async () => {
    api.render();
    comp.width = api.canvas.width;
    comp.height = api.canvas.height;
    const cg = comp.getContext('2d');
    const layer = api.layer();
    if (layer) cg.drawImage(layer, 0, 0);
    cg.drawImage(api.canvas, 0, 0);
    const blob = await new Promise((r) => comp.toBlob(r, 'image/jpeg', 0.93));
    await fetch('/__frames/' + frame++, { method: 'POST', body: blob });
  };
  const wait = async (ms) => {
    const n = Math.max(1, Math.round((ms * fps) / 1000));
    for (let i = 0; i < n; i++) {
      api.advance(1000 / fps, fps);
      await snap();
    }
  };
  let S = api.state;
  const L = () => api.layout;
  const busy = () => S.flyers.length || S.coils.length || S.slotAnim.some(Boolean);
  const tapAt = (bx, by) => {
    const [sx, sy] = api.toScreen(bx, by);
    S.fx.push({ kind: 'ring', x: sx, y: sy, vx: 0, vy: 0, g: 0, r: 12, color: '#FFFFFF', t0: api.now(), life: 480 });
    return [sx, sy];
  };
  const dragMove = async (m) => {
    const rope = S.level.ropes.find((r) => r.id === m.id);
    const from = L().peg(...rope.pts[m.end]);
    const to = L().peg(...m.to);
    S.drag = { id: m.id, end: m.end, bx: from[0], by: from[1] };
    tapAt(from[0], from[1]);
    const steps = Math.round(((reel.dragMs ?? R.dragMs) * fps) / 1000);
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      S.drag.bx = from[0] + (to[0] - from[0]) * e;
      S.drag.by = from[1] + (to[1] - from[1]) * e;
      await wait(1000 / fps);
    }
    api.drop();
  };
  // ошибка: тап по концу верёвки, которую придавила другая (тряска, подсветка, «сначала верхнюю»)
  const wrongTap = async () => {
    const rope = S.level.ropes.find((r) => !api.grabbable(r.id));
    if (!rope) return false;
    const p = L().peg(...rope.pts[0]);
    const [sx, sy] = tapAt(p[0], p[1]);
    marks.err = +tSec().toFixed(3);
    api.tryGrab(sx, sy);
    S.drag = null;
    return true;
  };

  await fetch('/__frames/start', { method: 'POST' });
  document.title = 'DEMO: запись…';
  for (let li = 0; li < reel.levels.length; li++) {
    api.loadLevel(reel.levels[li]);
    S = api.state;
    S.showTaps = true;
    S.recording = true;
    S.banner = null;
    S.intro = null;
    marks.levels.push(+tSec().toFixed(3));
    if (li === 0 && reel.early) {
      await wait(R.errAtMs);
      if (await wrongTap()) await wait(650);
    } else {
      await wait(li === 0 ? 350 : 500);
    }
    for (const m of S.level.solution) {
      let guard = 0;
      while (busy() && guard++ < 60) await wait(1000 / fps);
      if (S.removed.has(m.id)) continue;
      await dragMove(m);
      await wait(reel.gapMs ?? R.gapMs);
    }
    let guard = 0;
    while (!S.won && guard++ < 200) await wait(1000 / fps);
    if (li < reel.levels.length - 1) await wait(reel.betweenMs ?? 700);
  }
  marks.win = +tSec().toFixed(3);
  await wait(900);
  marks.end = +tSec().toFixed(3);
  await wait(R.endHoldMs);

  // надписи текущего языка
  const W = R.width;
  const H = Math.round((W * 16) / 9);
  const caps = { hook: tr('reel.' + name + '.hook'), err: tr('reel.err'), end: tr('reel.end') };
  if (reel.levels.length > 1) caps.hook2 = tr('reel.' + name + '.hook2');
  for (const [k, text] of Object.entries(caps)) {
    const y = k === 'err' ? 0.3 : 0.115;
    await fetch('/__frames/cap-' + k, { method: 'POST', body: await drawCaption(W, H, text, { y }) });
  }
  await fetch('/__frames/cap-card', { method: 'POST', body: await drawCaption(W, H, tr('reel.card'), { y: 0.33, card: true }) });

  tapSounds(null);
  await fetch('/__frames/done', {
    method: 'POST',
    body: JSON.stringify({ fps, frames: frame, reel: name, lang: document.documentElement.lang || '', won: S.won, sounds, marks, caps: Object.keys(caps).concat('card') }),
  });
  if (savedLevel === null) localStorage.removeItem(CFG.saveKey);
  else localStorage.setItem(CFG.saveKey, savedLevel);
  silence(false);
  Object.assign(api.inv, savedInv);
  document.title = S.won ? 'DEMO: готово' : 'DEMO: не прошёл';
}
