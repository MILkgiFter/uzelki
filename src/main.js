// Ввод, состояние, игровой цикл.
import { CFG } from './config.js';
import { generateLevel, buildCrossings, blockersOf, canRemove } from './level.js';
import { createBank, reserve, arriveSpool, arriveBuffer, advance, canPlace, bankDone } from './spools.js';
import { makeFlyer, stepFlyer } from './physics.js';
import { computeLayout, draw, hitRope, ropePixels } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let S;
let L;

function loadLevel(n) {
  const level = generateLevel(n);
  S = {
    level,
    crossings: buildCrossings(level.ropes),
    bank: createBank(level.queue, level.slots, level.bufferCap),
    removed: new Set(),
    flyers: [],
    coils: [],
    shakes: new Map(),
    highlights: new Map(),
    slotAnim: [],
    spin: [],
    bufferFlash: undefined,
    won: false,
    lost: false,
    endAt: 0,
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
  if (S.won || S.lost) {
    if (now - S.endAt > CFG.winDelayMs) loadLevel(S.won ? S.level.n + 1 : S.level.n);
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
  const dest = reserve(S.bank, rope.color);
  if (!dest) {
    // некуда класть: буфер полон
    S.shakes.set(id, now);
    S.bufferFlash = now;
    return;
  }
  S.removed.add(id);
  const target = dest.to === 'spool' ? L.slots[dest.slot] : L.buffer[dest.index];
  const f = makeFlyer(ropePixels(rope, L), rope.color, { x: target.x, y: target.y });
  f.dest = dest;
  f.total = f.ps.length;
  S.flyers.push(f);
}

function launchCoils(moves, now, delay = 0) {
  for (const m of moves) {
    S.coils.push({ color: m.color, slot: m.slot, from: L.buffer[m.from], to: L.slots[m.slot], start: now + delay });
  }
}

function onSpoolArrive(slot, now) {
  if (arriveSpool(S.bank, slot)) S.slotAnim[slot] = { kind: 'leave', start: now };
}

function update(dt, now) {
  for (const f of S.flyers) {
    const w = stepFlyer(f, dt);
    if (f.dest.to === 'spool') S.spin[f.dest.slot] = (S.spin[f.dest.slot] || 0) + w;
    if (!f.done) continue;
    if (f.dest.to === 'spool') onSpoolArrive(f.dest.slot, now);
    else launchCoils(arriveBuffer(S.bank, f.dest.index), now);
  }
  S.flyers = S.flyers.filter((f) => !f.done);

  S.coils = S.coils.filter((c) => {
    if (now - c.start < CFG.coilFlyMs) return true;
    S.spin[c.slot] = (S.spin[c.slot] || 0) + 6;
    onSpoolArrive(c.slot, now);
    return false;
  });

  S.slotAnim.forEach((a, slot) => {
    if (!a) return;
    if (a.kind === 'leave' && now - a.start >= CFG.spoolLeaveMs) {
      const moves = advance(S.bank, slot);
      S.spin[slot] = 0;
      S.slotAnim[slot] = S.bank.slots[slot] ? { kind: 'enter', start: now } : null;
      launchCoils(moves, now, CFG.spoolEnterMs);
    } else if (a.kind === 'enter' && now - a.start >= CFG.spoolEnterMs) {
      S.slotAnim[slot] = null;
    }
  });

  const busy = S.flyers.length || S.coils.length || S.slotAnim.some(Boolean);
  if (busy || S.won || S.lost) return;
  const N = S.level.ropes.length;
  if (S.removed.size === N && bankDone(S.bank)) {
    S.won = true;
    S.endAt = now;
    return;
  }
  const hasMove = S.level.ropes.some(
    (r) => canRemove(S.level, S.crossings, S.removed, r.id) && canPlace(S.bank, r.color),
  );
  if (!hasMove) {
    S.lost = true;
    S.endAt = now;
  }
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
  update(dt, now);
  draw(ctx, S, L, now);
  requestAnimationFrame(frame);
}

const saved = parseInt(localStorage.getItem(CFG.saveKey) || '1', 10);
loadLevel(Number.isFinite(saved) && saved > 0 ? saved : 1);
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  // advance(ms) — прокрутить симуляцию вручную (для тестов, когда вкладка скрыта и rAF стоит)
  let vt = 0;
  const advanceTime = (ms) => {
    vt = Math.max(vt, performance.now());
    for (let i = 0; i < Math.ceil(ms / (1000 / 60)); i++) {
      vt += 1000 / 60;
      update(1 / 60, vt);
    }
  };
  window.__game = { get state() { return S; }, get layout() { return L; }, loadLevel, onTap, advance: advanceTime };
}
