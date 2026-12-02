// Запись ролика: /?demo&level=7 — игра сама проходит уровень, каждый кадр уходит на dev-сервер
// (vite.config.js → video/frames/), потом ffmpeg собирает mp4 (npm run video).
import { CFG } from './config.js';
import { t as tr } from './i18n.js';
import { silence } from './sound.js';

export async function runDemo(api) {
  const params = new URLSearchParams(location.search);
  const level = Number(params.get('level')) || 9;
  const fps = 30;
  const savedLevel = localStorage.getItem(CFG.saveKey);
  silence(true);
  // в кадре — стартовый запас бустеров, а не текущий у игрока (вернётся в конце, в хранилище не пишется)
  const savedInv = { ...api.inv };
  Object.assign(api.inv, CFG.boosters.start);

  // 1080×1920: логический экран 405×720, плотность 2.667
  // 3D-модуль грузится асинхронно — дождаться его, чтобы ролик был в нужной графике
  for (let i = 0; i < 100 && api.is3DPending(); i++) await new Promise((r) => setTimeout(r, 100));
  api.setView({ W: 405, H: 720, dpr: 1080 / 405 });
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
  S.caption = { text: tr(hook ? 'demo.hook.' + hook : 'demo.hook'), from: api.now(), to: api.now() + 2200, size: 28 };
  await wait(1000);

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
  S.caption = { text: tr('demo.cta'), from: api.now(), to: api.now() + 2600, size: 28, y: api.layout.H * 0.2 };
  await wait(2300);

  await fetch('/__frames/done', { method: 'POST', body: JSON.stringify({ fps, frames: frame, level, won: S.won }) });
  // вернуть прогресс и настройки игрока
  if (savedLevel === null) localStorage.removeItem(CFG.saveKey);
  else localStorage.setItem(CFG.saveKey, savedLevel);
  silence(false);
  Object.assign(api.inv, savedInv);
  document.title = S.won ? 'DEMO: готово' : 'DEMO: не прошёл';
}
