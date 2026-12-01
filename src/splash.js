// Заставка при запуске: логотип студии → «Узелки» с полосой загрузки → игра.
// Разметка и стили — в index.html (видны сразу, ещё до загрузки скриптов).
import { CFG } from './config.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Плавная доля загрузки: тянется к 90%, пока не придёт «готово»
export function fakeProgress(t, tau = CFG.splash.progressTau) {
  return 0.9 * (1 - Math.exp(-t / tau));
}

// ready — промис «игра готова»; skip — сразу убрать (демо, ?nosplash)
export async function runSplash({ ready, skip = false }) {
  const root = document.getElementById('splash');
  if (!root) return;
  if (skip) {
    root.hidden = true;
    return;
  }
  const S = CFG.splash;
  const studio = document.getElementById('scene-studio');
  const game = document.getElementById('scene-game');
  const fill = document.getElementById('splash-fill');
  let done = false;
  ready.then(() => (done = true), () => (done = true));

  await wait(S.studioMs);
  studio.classList.add('off');
  game.classList.remove('off');

  // полоса: ползёт сама, после «готово» добегает до конца
  const t0 = performance.now();
  let p = 0;
  await new Promise((resolve) => {
    let finishAt = null;
    function tick(now) {
      const t = now - t0;
      if (done && t >= S.minTitleMs && finishAt === null) finishAt = now;
      if (finishAt !== null) {
        const k = Math.min(1, (now - finishAt) / S.finishMs);
        p = p + (1 - p) * k;
        if (k >= 1) {
          fill.style.width = '100%';
          return resolve();
        }
      } else p = Math.max(p, fakeProgress(t));
      fill.style.width = (p * 100).toFixed(1) + '%';
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });

  root.classList.add('hide');
  await wait(S.fadeMs);
  root.hidden = true;
}
