// Запись ролика: /?demo&level=7 — игра сама проходит уровень, каждый кадр уходит на dev-сервер
// (vite.config.js → video/frames/), потом ffmpeg собирает mp4 (npm run video).
import { solve } from './level.js';
import { hitRope, ropePixels } from './render.js';
import { CFG } from './config.js';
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
  const sol = solve(S.level);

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
  // точка на верёвке, по которой попадание точно определится как эта верёвка
  const tapPoint = (id) => {
    const rope = S.level.ropes.find((r) => r.id === id);
    const px = ropePixels(rope, api.layout);
    for (const t of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      for (let i = 0; i < px.length - 1; i++) {
        const x = px[i][0] + (px[i + 1][0] - px[i][0]) * t;
        const y = px[i][1] + (px[i + 1][1] - px[i][1]) * t;
        if (hitRope(S.level, S.removed, api.layout, x, y) === id) return api.toScreen(x, y);
      }
    }
    return null;
  };

  await fetch('/__frames/start', { method: 'POST' });
  document.title = 'DEMO: запись…';

  api.advance(1000 / fps, fps);
  S.caption = { text: 'Сможешь распутать?', from: api.now(), to: api.now() + 2200, size: 28 };
  await wait(900);

  // показать, что придавленную верёвку снять нельзя
  const blocked = S.level.ropes.find((r) => S.crossings.get(r.id).some((o) => S.level.ropes.find((x) => x.id === o).z > r.z));
  const bp = blocked && tapPoint(blocked.id);
  if (bp) {
    api.onTap(...bp);
    await wait(800);
  }

  for (const id of sol) {
    let guard = 0;
    while (busy() && guard++ < 120) await wait(1000 / fps);
    const p = tapPoint(id);
    if (!p) throw new Error('не попасть в верёвку ' + id);
    api.onTap(...p);
    await wait(Number(params.get('gap')) || 260);
  }
  let guard = 0;
  while (!S.won && guard++ < 200) await wait(1000 / fps);
  await wait(2300);

  await fetch('/__frames/done', { method: 'POST', body: JSON.stringify({ fps, frames: frame, level, won: S.won }) });
  // вернуть прогресс и настройки игрока
  if (savedLevel === null) localStorage.removeItem(CFG.saveKey);
  else localStorage.setItem(CFG.saveKey, savedLevel);
  silence(false);
  Object.assign(api.inv, savedInv);
  document.title = S.won ? 'DEMO: готово' : 'DEMO: не прошёл';
}
