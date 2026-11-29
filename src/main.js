// Ввод, состояние, игровой цикл.
import { CFG } from './config.js';
import { generateLevel, buildCrossings, blockersOf } from './level.js';
import { makeFlyer, stepFlyer } from './physics.js';
import { computeLayout, draw, hitRope, ropePixels } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let S;
let L;

function loadLevel(n) {
  const level = generateLevel(n);
  const spools = new Map();
  for (const c of level.colors) {
    spools.set(c, { count: 0, done: 0, wound: 0, total: 0, spin: 0 });
  }
  for (const r of level.ropes) spools.get(r.color).count++;
  S = {
    level,
    crossings: buildCrossings(level.ropes),
    removed: new Set(),
    flyers: [],
    shakes: new Map(),
    highlights: new Map(),
    spools,
    won: false,
    wonAt: 0,
  };
  localStorage.setItem(CFG.saveKey, String(n));
  resize();
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (S) L = computeLayout(W, H, S.level);
}

function onTap(x, y) {
  const now = performance.now();
  if (S.won) {
    if (now - S.wonAt > CFG.winDelayMs) loadLevel(S.level.n + 1);
    return;
  }
  const b = L.restart;
  if (Math.hypot(x - b.x, y - b.y) <= b.r + 8) {
    loadLevel(S.level.n);
    return;
  }
  const id = hitRope(S.level, S.removed, L, x, y);
  if (id === null) return;
  const blockers = blockersOf(S.level, S.crossings, S.removed, id);
  if (blockers.length) {
    S.shakes.set(id, now);
    for (const bid of blockers) S.highlights.set(bid, now);
    return;
  }
  const rope = S.level.ropes.find((r) => r.id === id);
  S.removed.add(id);
  const spool = L.spools.find((s) => s.color === rope.color);
  const f = makeFlyer(ropePixels(rope, L), rope.color, { x: spool.x, y: spool.y });
  S.spools.get(rope.color).total += f.ps.length;
  S.flyers.push(f);
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  onTap(e.clientX - rect.left, e.clientY - rect.top);
});
window.addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  for (const f of S.flyers) {
    const w = stepFlyer(f, dt);
    const st = S.spools.get(f.color);
    st.wound += w;
    st.spin += w;
    if (f.done && !f.counted) {
      f.counted = true;
      st.done++;
    }
  }
  S.flyers = S.flyers.filter((f) => !f.done);
  if (!S.won && S.removed.size === S.level.ropes.length && S.flyers.length === 0) {
    S.won = true;
    S.wonAt = now;
  }
  draw(ctx, S, L, now);
  requestAnimationFrame(frame);
}

const saved = parseInt(localStorage.getItem(CFG.saveKey) || '1', 10);
loadLevel(Number.isFinite(saved) && saved > 0 ? saved : 1);
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__game = { get state() { return S; }, get layout() { return L; }, loadLevel, onTap };
}
