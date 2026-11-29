// Ввод, состояние, игровой цикл.
import { CFG } from './config.js';
import { generateLevel, buildCrossings, blockersOf, canRemove } from './level.js';
import { createBank, reserve, arriveSpool, arriveBuffer, advance, canPlace, bankDone } from './spools.js';
import { loadInventory, saveInventory, spend, lastMoveIndex, undo as undoHistory } from './boosters.js';
import { makeFlyer, stepFlyer } from './physics.js';
import { loadSettings, saveSettings, feedback, unlockAudio } from './sound.js';
import { computeLayout, draw, hitRope, ropePixels } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const inv = loadInventory(localStorage);
const settings = loadSettings(localStorage);
let S;
let L;
// Часы и размер экрана можно подменить (тесты, запись ролика)
let manualClock = null;
let view = null;
const clock = () => (manualClock ?? performance.now());

function loadLevel(n) {
  const level = generateLevel(n);
  S = {
    level,
    crossings: buildCrossings(level.ropes),
    bank: createBank(level.queue, level.slots, level.bufferCap),
    baseCap: level.bufferCap,
    extraSlots: 0,
    history: [],
    cutMode: false,
    removed: new Set(),
    flyers: [],
    coils: [],
    fx: [],
    shakes: new Map(),
    highlights: new Map(),
    slotAnim: [],
    spin: [],
    bufferFlash: undefined,
    won: false,
    lost: false,
    endAt: 0,
    inv,
    settings,
    boosterEnabled,
  };
  localStorage.setItem(CFG.saveKey, String(n));
  resize();
}

function resize() {
  const dpr = view ? view.dpr : window.devicePixelRatio || 1;
  const W = view ? view.W : window.innerWidth;
  const H = view ? view.H : window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (S) L = computeLayout(W, H, S.level);
}

// ---------- Бустеры ----------

function boosterEnabled(key) {
  if (!S || S.won || !(inv[key] > 0)) return false;
  if (key === 'undo') return lastMoveIndex(S.history) >= 0;
  if (key === 'slot') return S.extraSlots < CFG.boosters.maxExtraSlots;
  if (key === 'scissors') return !S.lost;
  return false;
}

function useBooster(key) {
  const now = clock();
  if (key === 'scissors' && S.cutMode) {
    S.cutMode = false; // повторный тап — отмена режима
    feedback(settings, 'click');
    return true;
  }
  if (!boosterEnabled(key)) {
    feedback(settings, 'blocked');
    return false;
  }
  if (key === 'undo') {
    const res = undoHistory(S.level, S.baseCap, S.history);
    if (!res) return false;
    spend(inv, 'undo');
    feedback(settings, 'undo');
    Object.assign(S, res, { flyers: [], coils: [], slotAnim: [], spin: [], lost: false, cutMode: false });
  } else if (key === 'slot') {
    spend(inv, 'slot');
    feedback(settings, 'slot');
    S.bank.buffer.push(null);
    S.level.bufferCap++;
    S.extraSlots++;
    S.history.push({ type: 'slot' });
    S.lost = false;
    resize();
    S.bufferFlash = undefined;
    S.slotPop = now;
  } else if (key === 'scissors') {
    S.cutMode = true; // запас тратится, когда верёвка реально срезана
    feedback(settings, 'click');
    return true;
  }
  saveInventory(localStorage, inv);
  return true;
}

// ---------- Эффекты ----------

function puff(pts, color) {
  const now = clock();
  const wool = CFG.wool[color];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 22));
    for (let k = 0; k < n; k++) {
      const t = Math.random();
      S.fx.push({
        x: ax + (bx - ax) * t,
        y: ay + (by - ay) * t,
        vx: (Math.random() - 0.5) * 90,
        vy: -30 - Math.random() * 70,
        g: 120,
        r: 2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? wool.light : '#FFFFFF',
        t0: now,
        life: 450 + Math.random() * 300,
      });
    }
  }
}

function confetti() {
  const now = clock();
  for (let i = 0; i < 70; i++) {
    const w = CFG.wool[i % CFG.wool.length];
    S.fx.push({
      kind: 'confetti',
      x: L.W / 2 + (Math.random() - 0.5) * 60,
      y: L.H * 0.42,
      vx: (Math.random() - 0.5) * 520,
      vy: -250 - Math.random() * 380,
      g: 700,
      r: 4 + Math.random() * 4,
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 12,
      color: w.main,
      t0: now + Math.random() * 120,
      life: 1400 + Math.random() * 600,
    });
  }
}

// ---------- Ввод ----------

const inRect = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const inCircle = (x, y, b, extra = 6) => Math.hypot(x - b.x, y - b.y) <= b.r + extra;

function onTap(x, y) {
  const now = clock();
  if (S.showTaps) S.fx.push({ kind: 'ring', x, y, vx: 0, vy: 0, g: 0, r: 12, color: '#FFFFFF', t0: now, life: 480 });
  if (S.won) {
    if (now - S.endAt > CFG.winDelayMs) {
      feedback(settings, 'click');
      loadLevel(S.level.n + 1);
    }
    return;
  }
  if (S.lost) {
    if (now - S.endAt < CFG.winDelayMs) return;
    const b = L.loseButtons.find((r) => inRect(x, y, r));
    if (!b) return;
    if (b.key === 'restart') {
      feedback(settings, 'click');
      loadLevel(S.level.n);
    } else useBooster(b.key);
    return;
  }
  if (inCircle(x, y, L.restart, 8)) {
    feedback(settings, 'click');
    loadLevel(S.level.n);
    return;
  }
  if (inCircle(x, y, L.soundBtn, 6)) {
    settings.sound = !settings.sound;
    saveSettings(localStorage, settings);
    feedback(settings, 'click');
    return;
  }
  if (inCircle(x, y, L.vibroBtn, 6)) {
    settings.vibro = !settings.vibro;
    saveSettings(localStorage, settings);
    feedback(settings, 'click');
    return;
  }
  const bb = L.boosters.find((b) => inCircle(x, y, b));
  if (bb) {
    useBooster(bb.key);
    return;
  }
  const id = hitRope(S.level, S.removed, L, x, y);
  if (id === null) return;
  const cutting = S.cutMode;
  if (!cutting) {
    const blockers = blockersOf(S.level, S.crossings, S.removed, id);
    if (blockers.length) {
      S.shakes.set(id, now);
      for (const bid of blockers) S.highlights.set(bid, now);
      feedback(settings, 'blocked');
      return;
    }
  }
  const rope = S.level.ropes.find((r) => r.id === id);
  const dest = reserve(S.bank, rope.color);
  if (!dest) {
    // некуда класть: буфер полон
    S.shakes.set(id, now);
    S.bufferFlash = now;
    feedback(settings, 'denied');
    return;
  }
  if (cutting) {
    feedback(settings, 'snip');
    spend(inv, 'scissors');
    saveInventory(localStorage, inv);
    S.cutMode = false;
  }
  S.history.push({ type: cutting ? 'cut' : 'rope', id });
  S.removed.add(id);
  const pts = ropePixels(rope, L);
  puff(pts, rope.color);
  feedback(settings, 'pop');
  const target = dest.to === 'spool' ? L.slots[dest.slot] : L.buffer[dest.index];
  const f = makeFlyer(pts, rope.color, { x: target.x, y: target.y });
  f.dest = dest;
  f.total = f.ps.length;
  S.flyers.push(f);
}

// ---------- Цикл ----------

function launchCoils(moves, now, delay = 0) {
  for (const m of moves) {
    S.coils.push({ color: m.color, slot: m.slot, from: L.buffer[m.from], to: L.slots[m.slot], start: now + delay });
  }
}

function onSpoolArrive(slot, now) {
  if (arriveSpool(S.bank, slot)) {
    S.slotAnim[slot] = { kind: 'leave', start: now };
    feedback(settings, 'spoolDone');
  } else feedback(settings, 'wind');
}

function update(dt, now) {
  for (const f of S.flyers) {
    const w = stepFlyer(f, dt);
    if (f.dest.to === 'spool') S.spin[f.dest.slot] = (S.spin[f.dest.slot] || 0) + w;
    if (!f.done) continue;
    if (f.dest.to === 'spool') onSpoolArrive(f.dest.slot, now);
    else {
      feedback(settings, 'drop');
      launchCoils(arriveBuffer(S.bank, f.dest.index), now);
    }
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
    S.cutMode = false;
    confetti();
    feedback(settings, 'win');
    return;
  }
  const hasMove = S.level.ropes.some(
    (r) => canRemove(S.level, S.crossings, S.removed, r.id) && canPlace(S.bank, r.color),
  );
  // с ножницами ход есть, если хоть что-то можно положить
  const cutMove = S.cutMode && S.level.ropes.some((r) => !S.removed.has(r.id) && canPlace(S.bank, r.color));
  if (!hasMove && !cutMove) {
    S.lost = true;
    S.endAt = now;
    S.cutMode = false;
    feedback(settings, 'lose');
  }
}

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  onTap(e.clientX - rect.left, e.clientY - rect.top);
});
window.addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (manualClock !== null) return; // время ведёт внешний код
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  update(dt, now);
  draw(ctx, S, L, now);
}

const saved = parseInt(localStorage.getItem(CFG.saveKey) || '1', 10);
loadLevel(Number.isFinite(saved) && saved > 0 ? saved : 1);
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  // Ручное время: advance(ms) крутит симуляцию шагами по 1/fps (тесты, запись ролика)
  const api = {
    get state() { return S; },
    get layout() { return L; },
    canvas,
    inv,
    settings,
    now: clock,
    loadLevel,
    onTap,
    useBooster,
    advance(ms, fps = 60) {
      if (manualClock === null) manualClock = performance.now();
      const n = Math.max(1, Math.round((ms * fps) / 1000));
      for (let i = 0; i < n; i++) {
        manualClock += 1000 / fps;
        update(1 / fps, manualClock);
      }
    },
    render: () => draw(ctx, S, L, clock()),
    setView(v) {
      view = v;
      resize();
    },
  };
  window.__game = api;
  if (new URLSearchParams(location.search).has('demo')) import('./demo.js').then((m) => m.runDemo(api));
}
