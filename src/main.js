// Ввод, состояние, игровой цикл.
import { CFG } from './config.js';
import { t as tr, getLang, setLang, LANGS, applyPlatformLang } from './i18n.js';
import { buildCrossings } from './level.js';
import { generateUntangle, tangleMap, applyMove, canMoveTo, crossingPoints, isGrabbable, blockersAbove, boardOf, lockLeft } from './untangle.js';
import { createBank, cloneBank, reserve, arriveSpool, arriveBuffer, advance, canPlace, bankDone } from './spools.js';
import { loadInventory, saveInventory, spend } from './boosters.js';
import { makeFlyer, stepFlyer } from './physics.js';
import { loadSettings, saveSettings, feedback, unlockAudio, silence, setMusic } from './sound.js';
import { initGL, resizeGL, renderGL, glReady, setGLStyle } from './glrender.js';
import { computeLayout, uiScale, draw, hitRope, ropePixels, cardButtons, winButtonsTop, loseButtonsTop, shopLayout, offerLayout } from './render.js';
import {
  loadCoins, saveCoins, winReward, buyBoosterWithCoins, noAdsBought, setNoAds,
  coinAdsLeft, boosterAdsLeft, freeBooster, bumpAdStat, dayIndex, grantsFor, applyGrant,
  addPlaySec, loadPlaySec, offerShownAt, markOfferShown, shouldShowOffer, offerLeftSec,
} from './economy.js';
import { initAds, adsAvailable, adProvider, showRewarded, betweenLevels, markGameReady, platformLang, privacyNeeded, showPrivacyOptions } from './ads.js';
import { initShop, shopAvailable, shopItems, productItem, starterOwned, buy, restore } from './shop.js';
import { runSplash } from './splash.js';
import { tasksEvent, tasksStatus, claimTask } from './tasks.js';
import { addToPiggy, breakPiggy } from './piggy.js';
import { portalGameplay, portalHappy } from './portal.js';
import { initAnalytics, track } from './analytics.js';
import { scheduleReminders, askReminders } from './notify.js';
import { starsFor, saveStars, loadStars, bumpMaxLevel, loadMaxLevel, dailyState, completeDaily, dailyReward, dailyLevel } from './progress.js';
import { mapLayout } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// WebGL-слой под интерфейсом (?nogl — старая отрисовка, для сравнения)
const glCanvas = document.getElementById('gl');
const query = new URLSearchParams(location.search);
const useGL = !query.has('nogl') && initGL(glCanvas, { preserve: query.has('demo') });
// Стиль графики для сравнения: tex — текстура, lit — шейдер со светом, 3d — Three.js
const STYLE_KEY = 'uzelki.style';
let gfxStyle = query.get('style') || localStorage.getItem(STYLE_KEY) || '3d';
setGLStyle(gfxStyle);
function setStyle(st) {
  gfxStyle = st;
  localStorage.setItem(STYLE_KEY, st);
  setGLStyle(st);
  if (onStyleChange) onStyleChange(st);
}
// 3D-вариант грузится только по требованию (библиотека тяжёлая)
const threeCanvas = document.getElementById('three');
let three = null; // модуль three3d.js, когда загружен
let threeLoading = false;
let threeReady = null; // промис загрузки 3D (для заставки)
function ensure3D() {
  if (three || threeLoading) return;
  threeLoading = true;
  threeReady = import('./three3d.js')
    .then((m) => {
      m.init3D(threeCanvas, { preserve: query.has('demo') });
      three = m;
      resize();
    })
    .catch(() => {
      if (S) toast(tr('toast.3dFail'));
      setStyle('lit');
    })
    .finally(() => (threeLoading = false));
}
let onStyleChange = (st) => {
  if (st === '3d') ensure3D();
};
if (gfxStyle === '3d') ensure3D();
const inv = loadInventory(localStorage);
const settings = loadSettings(localStorage);
setMusic(settings.music);
// Кошелёк игрока: монеты, бустеры, «без рекламы»
const player = { coins: loadCoins(localStorage), inv, noAds: noAdsBought(localStorage) };
const today = () => dayIndex(new Date());
let S;
let L;
// Часы и размер экрана можно подменить (тесты, запись ролика)
let manualClock = null;
let view = null;
const clock = () => (manualClock ?? performance.now());

// ---------- Ежедневные задания ----------
function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem(CFG.tasks.key) || 'null');
  } catch {
    return null;
  }
}
// событие игры → прогресс заданий; тост, если задание выполнено (в роликах заданий нет)
function taskEvent(ev) {
  if (query.has('demo')) return;
  const { state, completed } = tasksEvent(loadTasks(), todayIndex(), ev);
  localStorage.setItem(CFG.tasks.key, JSON.stringify(state));
  if (completed.length) toast(tr('tasks.done', { t: tr('task.' + completed[0].kind, { n: completed[0].goal }) }));
}

// ---------- Карта уровней ----------
// map = { scroll, down: { y, scroll, moved } } — открыта поверх игры
let map = null;
const todayIndex = () => dayIndex(new Date());
function mapInfo() {
  return { max: loadMaxLevel(localStorage), stars: loadStars(localStorage), daily: dailyState(localStorage, todayIndex()), tasks: tasksStatus(loadTasks(), todayIndex()), ads: adsAvailable(), current: S.mode === 'level' ? S.level.n : null };
}
function openMap() {
  const info = mapInfo();
  map = { scroll: 0, down: null };
  portalGameplay(false);
  // сразу прокрутить к текущей главе
  const ml = mapLayout(L, info, 0);
  const node = ml.nodes.find((q) => q.n === info.max);
  if (node) map.scroll = Math.max(0, Math.min(ml.maxScroll, node.y - L.H * 0.5));
  feedback(settings, 'click');
}
// Забрать награду за задание; withAd — ×2 за рекламу
async function claimTaskReward(id, kind, withAd) {
  // сначала убедиться, что есть что забирать, — чтобы реклама не пропала зря
  const item = tasksStatus(loadTasks(), todayIndex()).find((x) => x.id === id);
  if (!item || !item.done || item.got) return;
  if (withAd && !(await rewarded())) return;
  const { state, coins } = claimTask(loadTasks(), todayIndex(), id);
  if (!coins) return;
  localStorage.setItem(CFG.tasks.key, JSON.stringify(state));
  addCoins(coins * (withAd ? CFG.economy.taskAdMultiplier : 1));
  track('task_claim', { task: kind, ad: withAd ? 1 : 0 });
  feedback(settings, 'coin');
}

function mapTap(x, y) {
  const info = mapInfo();
  const ml = mapLayout(L, info, map.scroll);
  if (Math.hypot(x - ml.close.x, y - ml.close.y) <= ml.close.r + 8) {
    map = null;
    portalGameplay(!S.won && !S.lost);
    feedback(settings, 'click');
    return;
  }
  if (y < ml.headH) return; // под шапкой — прокрученные невидимые кнопки
  for (const r of ml.taskRows) {
    if (!r.item.done || r.item.got) continue;
    if (r.btnAd && inRect(x, y, r.btnAd)) {
      claimTaskReward(r.item.id, r.item.kind, true);
      return;
    }
    if (!inRect(x, y, r.btn)) continue;
    claimTaskReward(r.item.id, r.item.kind, false);
    return;
  }
  if (inRect(x, y, ml.dailyBtn) && !info.daily.done) {
    const d = dailyLevel(todayIndex(), info.max);
    map = null;
    feedback(settings, 'click');
    loadLevel(d.n, { daily: { day: todayIndex(), seed: d.seed } });
    return;
  }
  for (const nd of ml.nodes) {
    if (nd.n > info.max) continue;
    if (Math.hypot(x - nd.x, y - nd.y) <= nd.r + 6) {
      map = null;
      feedback(settings, 'click');
      loadLevel(nd.n, { replay: nd.n < info.max });
      return;
    }
  }
}

// Карточка «Новое!»: первая встреча с механикой — один раз, потом запоминаем
const SEEN_KEY = 'uzelki.seen';
function seenIntros() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
}
const levelHas = (level, key) => (level[key] || []).length > 0;
function pickIntro(level) {
  if (query.has('demo')) return null;
  const seen = seenIntros();
  for (const key of Object.keys(CFG.mechanics)) if (levelHas(level, key) && !seen.has(key)) return { key, at: clock() };
  return null;
}
function closeIntro() {
  const seen = seenIntros();
  seen.add(S.intro.key);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // приватный режим/нет места — просто покажем карточку снова в другой раз
  }
  S.intro = null;
  feedback(settings, 'click');
}

// opts.daily = { day, seed } — испытание дня (своя раскладка, своя награда, после — карта)
let pendingToast = null; // подсказка, которую надо показать уже на следующем уровне
function loadLevel(n, opts = {}) {
  portalGameplay(true);
  track('level_start', { level_name: opts.daily ? 'daily' : String(n), level: opts.daily ? 0 : n });
  const level = generateUntangle(n, opts.daily ? opts.daily.seed : 0);
  S = {
    level,
    crossings: null,
    tangle: null,
    movesLeft: level.moves,
    waiting: new Set(), // распутаны, но некуда лететь — ждут места
    snapshots: [], // состояния до каждого хода — для отмены
    drag: null, // { id, end, bx, by } — конец верёвки в руке
    topZ: level.ropes.length,
    boardStamp: 0,
    bank: createBank(level.queue, level.slots, level.bufferCap, level.spoolCap),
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
    get coins() {
      return player.coins;
    },
    winCoins: winReward(n) * (level.special === 'hard' ? CFG.special.hardReward : level.special === 'big' ? CFG.special.bigReward : 1),
    winKeys: [],
    loseKeys: [],
    adContinueUsed: false,
    shop: { open: false, items: [] },
    toast: null,
    adShowing: null,
    busy: false, // ждём рекламу/переход — ввод игнорируется
    gl: useGL,
  };
  S.intro = pickIntro(level);
  S.mode = opts.daily ? 'daily' : 'level';
  S.replay = !!opts.replay;
  S.daily = opts.daily || null;
  if (opts.daily) S.winCoins = dailyReward(dailyState(localStorage, opts.daily.day).nextStreak);
  if (level.special && !query.has('demo')) S.banner = { kind: level.special, at: clock() };
  if (!opts.daily && !opts.replay) {
    localStorage.setItem(CFG.saveKey, String(n));
    bumpMaxLevel(localStorage, n);
  }
  resize();
  recompute();
  if (pendingToast) {
    toast(pendingToast);
    pendingToast = null;
  }
}

// ---------- Распутывание ----------

const boardRopes = () => S.level.ropes.filter((r) => !S.removed.has(r.id));

// Пересчитать пересечения (для «кто сверху» в 3D) и запутанность после изменений на доске
function recompute() {
  S.crossings = buildCrossings(S.level.ropes);
  S.stones = boardOf(S.level);
  S.tangle = tangleMap(boardRopes());
  S.knots = crossingPoints(boardRopes()); // где узлы — показываем игроку
  S.boardStamp++;
}

// Снять верёвку с доски и отправить на катушку/в буфер. false — места нет
function depart(rope, now) {
  if (!canPlace(S.bank, rope.color)) return false;
  const dest = reserve(S.bank, rope.color);
  S.removed.add(rope.id);
  S.waiting.delete(rope.id);
  const pts = ropePixels(rope, L);
  puff(pts, rope.color);
  feedback(settings, 'pop');
  const target = dest.to === 'spool' ? L.slots[dest.slot] : L.buffer[dest.index];
  let tx = target.x;
  let ty = target.y;
  if (gfxStyle === '3d' && three) [tx, ty] = three.screenToBoard(target.x, target.y, three.flyHeight(L));
  const f = makeFlyer(pts, rope.color, { x: tx, y: ty });
  f.dest = dest;
  f.total = f.ps.length;
  S.flyers.push(f);
  return true;
}

// Все распутанные верёвки улетают (или ждут места); улетевшая может освободить другие
function settle(now) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const rope of boardRopes().sort((a, b) => b.z - a.z)) {
      if (S.tangle.get(rope.id)?.size) continue;
      if (depart(rope, now)) {
        recompute();
        changed = true;
        break;
      }
      S.waiting.add(rope.id);
    }
  }
}

function snapshot() {
  S.snapshots.push({
    ropes: S.level.ropes.map((r) => ({ id: r.id, pts: r.pts.map((q) => q.slice()), z: r.z })),
    removed: new Set(S.removed),
    bank: cloneBank(S.bank),
    waiting: new Set(S.waiting),
    movesLeft: S.movesLeft,
    movesUsed: S.movesUsed || 0,
    topZ: S.topZ,
  });
  if (S.snapshots.length > 30) S.snapshots.shift();
}

function restoreSnapshot(sn) {
  portalGameplay(true); // отмена после проигрыша — игра продолжается
  for (const saved of sn.ropes) {
    const r = S.level.ropes.find((x) => x.id === saved.id);
    r.pts = saved.pts;
    r.z = saved.z;
    delete r._path;
  }
  Object.assign(S, {
    removed: sn.removed,
    bank: sn.bank,
    waiting: sn.waiting,
    movesLeft: sn.movesLeft,
    movesUsed: sn.movesUsed,
    topZ: sn.topZ,
    flyers: [],
    coils: [],
    slotAnim: [],
    spin: [],
    lost: false,
    cutMode: false,
    drag: null,
  });
  recompute();
}

// Клетка доски под точкой раскладки (или null, если далеко от лунки)
function holeAt(bx, by) {
  const c = Math.round((bx - L.bx) / L.cell - 0.5);
  const r = Math.round((by - L.by) / L.cell - 0.5);
  if (c < 0 || r < 0 || c >= S.level.cols || r >= S.level.rows) return null;
  const [px, py] = L.peg(c, r);
  return Math.hypot(bx - px, by - py) <= L.cell * CFG.untangle.dropRadius ? [c, r] : null;
}

// Точка экрана → раскладка на высоте шайб
function boardPoint(x, y) {
  if (gfxStyle === '3d' && three) return three.screenToBoard(x, y, three.ringTop(L));
  return [x, y];
}

function tryGrab(x, y) {
  const [bx, by] = boardPoint(x, y);
  let best = null;
  for (const rope of boardRopes()) {
    rope.pts.forEach((q, end) => {
      const [px, py] = L.peg(q[0], q[1]);
      const d = Math.hypot(bx - px, by - py);
      if (d <= L.cell * CFG.untangle.grabRadius && (!best || d < best.d || (d === best.d && rope.z > best.z))) best = { id: rope.id, end, d, z: rope.z };
    });
  }
  if (!best) return false;
  const rope = S.level.ropes.find((r) => r.id === best.id);
  // замок: кольцо не сдвинуть, пока не распутано нужное число верёвок
  const left = lockLeft(S.level.locks, best.id, best.end, S.removed.size);
  if (left > 0) {
    const now = clock();
    S.shakes.set(rope.id, now);
    S.lockShake = { id: best.id, end: best.end, at: now };
    feedback(settings, 'blocked');
    toast(tr('toast.lock', { n: left }));
    return true;
  }
  // под другой верёвкой — не взять: сначала ту, что сверху
  if (!isGrabbable(boardRopes(), rope)) {
    const now = clock();
    S.shakes.set(rope.id, now);
    for (const b of blockersAbove(boardRopes(), rope)) S.highlights.set(b, now);
    feedback(settings, 'blocked');
    if (!S.toldBlocked) {
      S.toldBlocked = true;
      toast(tr('toast.topFirst'));
    }
    return true;
  }
  S.drag = { id: best.id, end: best.end, bx, by, hx: bx, hy: by };
  S.knotsPreview = null;
  dragTo(x, y);
  feedback(settings, 'grab');
  return true;
}

function dragTo(x, y) {
  const d = S.drag;
  if (!d) return;
  const in3D = gfxStyle === '3d' && three;
  // кольцо в руке рисуется на своей высоте — берём точку на ней, чтобы оно было ровно под пальцем
  [d.bx, d.by] = in3D ? three.screenToBoard(x, y, three.dragHeight(L)) : [x, y];
  // лунку под пальцем ищем на уровне доски
  [d.hx, d.hy] = in3D ? three.screenToBoard(x, y, 0) : [x, y];
  updatePreview();
}

// Куда упадёт конец и какие узлы останутся, если отпустить здесь
function updatePreview() {
  const d = S.drag;
  const rope = S.level.ropes.find((r) => r.id === d.id);
  const q = holeAt(d.hx ?? d.bx, d.hy ?? d.by);
  const same = q && q[0] === rope.pts[d.end][0] && q[1] === rope.pts[d.end][1];
  d.q = same ? null : q;
  d.valid = !!(d.q && canMoveTo(boardRopes(), rope, d.end, d.q, S.level.cols, S.level.rows, S.stones));
  if (d.valid) {
    const from = rope.pts[d.end];
    rope.pts[d.end] = d.q;
    delete rope._path;
    S.knotsPreview = crossingPoints(boardRopes());
    rope.pts[d.end] = from;
    delete rope._path;
  } else S.knotsPreview = null;
}

// Отпустить конец: ход, если над подходящей свободной лункой
function drop(now = clock()) {
  const d = S.drag;
  if (!d) return false;
  S.drag = null;
  const rope = S.level.ropes.find((r) => r.id === d.id);
  const q = holeAt(d.hx ?? d.bx, d.hy ?? d.by);
  if (!q || (q[0] === rope.pts[d.end][0] && q[1] === rope.pts[d.end][1])) {
    S.boardStamp++;
    return false;
  }
  if (!canMoveTo(boardRopes(), rope, d.end, q, S.level.cols, S.level.rows, S.stones)) {
    S.shakes.set(rope.id, now);
    feedback(settings, 'denied');
    S.boardStamp++;
    return false;
  }
  return doMove({ id: d.id, end: d.end, to: q }, now);
}

function doMove(m, now = clock()) {
  if (S.removed.has(m.id) || S.movesLeft <= 0) return false;
  snapshot();
  applyMove(S.level.ropes, m, ++S.topZ);
  S.movesLeft--;
  S.movesUsed = (S.movesUsed || 0) + 1;
  feedback(settings, 'drop');
  recompute();
  settle(now);
  return true;
}

let uiK = 1; // во сколько раз интерфейс крупнее обычного (render.js uiScale)
function resize() {
  // на широком экране весь интерфейс крупнее: логический экран меньше, а точек на него больше
  uiK = view ? 1 : uiScale(window.innerWidth, window.innerHeight);
  const dpr = view ? view.dpr : (window.devicePixelRatio || 1) * uiK;
  const W = view ? view.W : window.innerWidth / uiK;
  const H = view ? view.H : window.innerHeight / uiK;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (useGL) resizeGL(glCanvas, W, H, dpr);
  if (three) three.resize3D(threeCanvas, W, H, dpr);
  for (const c of [canvas, glCanvas, threeCanvas]) {
    c.style.width = W * uiK + 'px';
    c.style.height = H * uiK + 'px';
  }
  if (S) L = computeLayout(W, H, S.level, { privacy: privacyNeeded() });
}

// ---------- Бустеры ----------

function boosterEnabled(key) {
  if (!S || S.won || !(inv[key] > 0)) return false;
  if (key === 'undo') return S.snapshots.length > 0;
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
  if (!(inv[key] > 0) && !S.lost) {
    openShop();
    toast(tr('toast.boostersOut'));
    return false;
  }
  if (!boosterEnabled(key)) {
    feedback(settings, 'blocked');
    return false;
  }
  if (key === 'undo') {
    const sn = S.snapshots.pop();
    if (!sn) return false;
    spend(inv, 'undo');
    S.boostUsed = true;
    feedback(settings, 'undo');
    restoreSnapshot(sn);
  } else if (key === 'slot') {
    spend(inv, 'slot');
    S.boostUsed = true;
    feedback(settings, 'slot');
    S.bank.buffer.push(null);
    for (const sn of S.snapshots) sn.bank.buffer.push(null);
    S.level.bufferCap++;
    S.extraSlots++;
    S.lost = false;
    portalGameplay(true);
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
  const F = CFG.winFx;
  const piece = (i, x, y, vx, vy, delay) =>
    S.fx.push({
      kind: 'confetti',
      x,
      y,
      vx,
      vy,
      g: 700,
      r: 4 + Math.random() * 4,
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 12,
      color: CFG.wool[i % CFG.wool.length].main,
      t0: now + delay + Math.random() * 120,
      life: 1400 + Math.random() * 600,
    });
  for (let i = 0; i < F.confetti; i++) {
    piece(i, L.W / 2 + (Math.random() - 0.5) * 60, L.H * 0.42, (Math.random() - 0.5) * 520, -250 - Math.random() * 380, 0);
  }
  // хлопушки по нижним углам
  for (let i = 0; i < F.cannon * 2; i++) {
    const left = i % 2 === 0;
    piece(i, left ? 0 : L.W, L.H * 0.85, (left ? 1 : -1) * (120 + Math.random() * 420), -420 - Math.random() * 420, 300);
  }
}

// ---------- Монеты, реклама, магазин ----------

function toast(text) {
  S.toast = { text, at: clock() };
}

function addCoins(n) {
  player.coins += n;
  saveCoins(localStorage, player.coins);
}

// Копилка: доля награды за победу (только где есть покупки); один раз подскажем, когда полная
function fillPiggy(coins) {
  if (!shopAvailable() || query.has('demo')) return;
  if (addToPiggy(localStorage, coins).full) pendingToast = tr('toast.piggyFull');
}

// ---------- Спецпредложение ----------
// offerAt — когда показали окно (мс, хранится); offerWin — открытое окно (живёт поверх смены уровня)
let offerAt = offerShownAt(localStorage);
let offerWin = null;
const offerLeft = () => (starterOwned() ? 0 : offerLeftSec(offerAt, Date.now()));

function offerItems() {
  return { item: productItem(CFG.offer.product, player.noAds), old: productItem(CFG.offer.instead, player.noAds) };
}

function openOffer() {
  offerWin = { openedAt: clock(), ...offerItems() };
  track('offer_show', { level: S.level.n });
  feedback(settings, 'coin');
}

// После пройденного уровня: пора ли показать акцию (тогда без рекламы между уровнями)
function maybeOffer(n) {
  if (!shopAvailable() || query.has('demo')) return false;
  if (!shouldShowOffer({ level: n, played: loadPlaySec(localStorage), shownAt: offerAt, owned: starterOwned() })) return false;
  offerAt = Date.now();
  markOfferShown(localStorage, offerAt);
  return true;
}

async function onOfferTap(x, y) {
  const o = offerLayout(L);
  const lx = (x - o.ox) / o.k;
  const ly = (y - o.oy) / o.k;
  if (inRect(lx, ly, o.buy)) {
    if (!offerWin.item.available) return;
    feedback(settings, 'click');
    await buy(CFG.offer.product);
    return;
  }
  if (inRect(lx, ly, o.later) || Math.hypot(lx - o.close.x, ly - o.close.y) < 24 || lx < 0 || ly < 0 || lx > o.w || ly > o.h) {
    offerWin = null;
    feedback(settings, 'click');
  }
}

function shopState() {
  return {
    items: shopAvailable() ? shopItems(player.noAds, offerLeft() > 0) : [],
    freeAvailable: adsAvailable(),
    coinAdsLeft: coinAdsLeft(localStorage, today()),
    boosterAdsLeft: boosterAdsLeft(localStorage, today()),
  };
}

function openShop() {
  S.shop = { open: true, openedAt: clock(), ...shopState() };
  S.cutMode = false;
  feedback(settings, 'click');
}

function refreshShop() {
  if (S && S.shop.open) Object.assign(S.shop, shopState());
  if (offerWin) Object.assign(offerWin, offerItems());
}

// Выдача покупки (магазин вызывает один раз на транзакцию)
function deliver(productId) {
  track('iap_delivered', { item_id: productId });
  const g = grantsFor(productId);
  if (productId === CFG.piggy.product) g.coins = (g.coins || 0) + breakPiggy(localStorage); // разбили копилку
  applyGrant(player, g);
  saveCoins(localStorage, player.coins);
  saveInventory(localStorage, inv);
  if (g.noAds) setNoAds(localStorage);
  if (productId === CFG.offer.product || productId === CFG.offer.instead) offerWin = null;
  if (S) {
    toast(tr('toast.purchased'));
    feedback(settings, 'coin');
    refreshShop();
  }
}

// Реклама за награду; на время показа игра молчит и не принимает тапы
async function rewarded() {
  if (S.busy) return false;
  S.busy = true;
  const ok = await showRewarded();
  S.busy = false;
  if (!ok) toast(tr('toast.adFail'));
  return ok;
}

function onAdState(showing) {
  silence(showing);
  if (S) S.adShowing = showing ? { at: performance.now(), dev: adProvider() === 'dev' } : null;
}

async function claimWin(withAd) {
  if (S.busy) return;
  let mult = 1;
  if (withAd) {
    if (!(await rewarded())) return;
    mult = CFG.economy.winAdMultiplier;
  }
  S.busy = true;
  if (S.mode === 'daily') {
    // испытание дня: серия и награда, потом — обратно на свой уровень и карта
    const day = S.daily.day;
    completeDaily(localStorage, day);
    askReminders(localStorage, reminderText, true); // первое испытание дня — лучший момент спросить разрешение
    addCoins(S.winCoins * mult);
    fillPiggy(S.winCoins);
    feedback(settings, 'coin');
    loadLevel(parseInt(localStorage.getItem(CFG.saveKey) || '1', 10) || 1);
    openMap();
    return;
  }
  addCoins(S.winCoins * mult);
  fillPiggy(S.winCoins);
  feedback(settings, 'coin');
  if (S.replay) {
    // переигранный старый уровень — обратно к своему и на карту (звёзды уже записаны)
    loadLevel(parseInt(localStorage.getItem(CFG.saveKey) || '1', 10) || 1);
    openMap();
    return;
  }
  const n = S.level.n;
  if (maybeOffer(n)) {
    loadLevel(n + 1);
    openOffer();
    return;
  }
  await betweenLevels(n);
  loadLevel(n + 1);
}

async function adContinue() {
  if (!(await rewarded())) return;
  S.adContinueUsed = true;
  S.movesLeft += CFG.untangle.adMoves;
  S.lost = false;
  portalGameplay(true);
  feedback(settings, 'slot');
}

async function onShopTap(x, y) {
  const sh = shopLayout(L, S.shop);
  const lx = (x - sh.ox) / sh.k;
  const ly = (y - sh.oy) / sh.k;
  if (lx < 0 || ly < 0 || lx > sh.w || ly > sh.h || Math.hypot(lx - sh.close.x, ly - sh.close.y) < 24) {
    S.shop.open = false;
    feedback(settings, 'click');
    return;
  }
  const row = sh.rows.find((r) => lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h);
  if (!row) return;
  if (row.kind === 'booster') {
    const left = buyBoosterWithCoins(player.coins, inv, row.key);
    if (left === null) {
      toast(tr('toast.noCoins'));
      feedback(settings, 'denied');
      return;
    }
    player.coins = left;
    saveCoins(localStorage, player.coins);
    saveInventory(localStorage, inv);
    feedback(settings, 'coin');
  } else if (row.kind === 'coinAd') {
    if (S.shop.coinAdsLeft <= 0) {
      toast(tr('toast.adsDone'));
      return;
    }
    if (!(await rewarded())) return;
    bumpAdStat(localStorage, today(), 'coinAds');
    addCoins(CFG.economy.coinAdReward);
    feedback(settings, 'coin');
  } else if (row.kind === 'boosterAd') {
    if (S.shop.boosterAdsLeft <= 0) {
      toast(tr('toast.adsDone'));
      return;
    }
    if (!(await rewarded())) return;
    bumpAdStat(localStorage, today(), 'boosterAds');
    const key = freeBooster(inv);
    inv[key] = Math.min(CFG.boosters.max, inv[key] + 1);
    saveInventory(localStorage, inv);
    toast(tr('toast.boosterGot', { b: tr('booster.' + key) }));
    feedback(settings, 'coin');
  } else if (row.kind === 'product') {
    const it = S.shop.items.find((p) => p.id === row.id);
    if (!it || it.owned || !it.available) return;
    feedback(settings, 'click');
    await buy(row.id);
  } else if (row.kind === 'restore') {
    await restore();
    toast(tr('toast.restored'));
  }
  refreshShop();
}

// ---------- Ввод ----------

const inRect = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const inCircle = (x, y, b, extra = 6) => Math.hypot(x - b.x, y - b.y) <= b.r + extra;

function onTap(x, y) {
  const now = clock();
  if (S.showTaps) S.fx.push({ kind: 'ring', x, y, vx: 0, vy: 0, g: 0, r: 12, color: '#FFFFFF', t0: now, life: 480 });
  if (S.adShowing || S.busy) return;
  if (offerWin) {
    onOfferTap(x, y);
    return;
  }
  if (S.intro) {
    if (now - S.intro.at > CFG.introLockMs) closeIntro(); // случайный тап сразу не закрывает
    return;
  }
  if (S.shop.open) {
    onShopTap(x, y);
    return;
  }
  if (S.settingsOpen) {
    const row = L.settingsPanel.rows.find((r) => inRect(x, y, r));
    if (row && row.key === 'privacy') {
      feedback(settings, 'click');
      showPrivacyOptions();
      return;
    }
    if (row && row.key === 'lang') {
      // следующий язык по кругу; выбор запоминается
      setLang(LANGS[(LANGS.indexOf(getLang()) + 1) % LANGS.length], true);
      scheduleReminders(reminderText, dailyDoneToday()); // тексты напоминаний на новом языке
      feedback(settings, 'click');
      return;
    }
    if (row) {
      settings[row.key] = !settings[row.key];
      saveSettings(localStorage, settings);
      if (row.key === 'music') setMusic(settings.music);
      feedback(settings, 'click');
    } else S.settingsOpen = false; // тап мимо окна закрывает его
    return;
  }
  if (S.won) {
    if (now - S.endAt < CFG.winDelayMs) return;
    const b = cardButtons(L, S.winKeys, winButtonsTop(L)).find((r) => inRect(x, y, r));
    if (b) claimWin(b.key === 'x3');
    return;
  }
  if (S.lost) {
    if (now - S.endAt < CFG.winDelayMs) return;
    const b = cardButtons(L, S.loseKeys, loseButtonsTop(L)).find((r) => inRect(x, y, r));
    if (!b) return;
    if (b.key === 'restart') {
      feedback(settings, 'click');
      loadLevel(S.level.n, S.daily ? { daily: S.daily } : { replay: S.replay });
    } else if (b.key === 'adMoves') adContinue();
    else if (!(inv[b.key] > 0)) {
      openShop();
      toast(tr('toast.boostersOut'));
    } else useBooster(b.key);
    return;
  }
  if (inRect(x, y, { x: L.coinsBtn.x - 4, y: L.coinsBtn.y - 6, w: L.coinsBtn.w + 8, h: L.coinsBtn.h + 12 })) {
    openShop();
    return;
  }
  if (inCircle(x, y, L.restart, 8)) {
    feedback(settings, 'click');
    loadLevel(S.level.n, S.daily ? { daily: S.daily } : { replay: S.replay });
    return;
  }
  if (inCircle(x, y, L.gearBtn, 8)) {
    S.settingsOpen = !S.settingsOpen;
    feedback(settings, 'click');
    return;
  }
  if (inRect(x, y, L.levelPill) && !S.recording) {
    openMap();
    return;
  }
  const bb = L.boosters.find((b) => inCircle(x, y, b));
  if (bb) {
    useBooster(bb.key);
    return;
  }
  // ножницы: срезать любую верёвку — она улетает сразу
  if (S.cutMode) {
    const in3D = gfxStyle === '3d' && three;
    const [hx, hy] = in3D ? three.screenToBoard(x, y, three.tapHeight(L)) : [x, y];
    const id = hitRope(S.level, S.removed, L, hx, hy);
    if (id === null) return;
    const rope = S.level.ropes.find((r) => r.id === id);
    if (!canPlace(S.bank, rope.color)) {
      S.shakes.set(id, now);
      S.bufferFlash = now;
      feedback(settings, 'denied');
      return;
    }
    snapshot();
    feedback(settings, 'snip');
    spend(inv, 'scissors');
    S.boostUsed = true;
    saveInventory(localStorage, inv);
    S.cutMode = false;
    depart(rope, now);
    recompute();
    settle(now);
    return;
  }
  // иначе — взять конец верёвки
  tryGrab(x, y);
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

  // ждущие распутанные верёвки улетают, как только появилось место
  if (S.waiting.size && !S.won) settle(now);
  const busy = S.flyers.length || S.coils.length || S.slotAnim.some(Boolean);
  if (busy || S.won || S.lost || S.drag) return;
  const N = S.level.ropes.length;
  if (S.removed.size === N && bankDone(S.bank)) {
    S.won = true;
    S.endAt = now;
    S.cutMode = false;
    S.winStars = starsFor(S.movesUsed || 0, S.level.solution.length, S.adContinueUsed);
    if (S.mode === 'level') saveStars(localStorage, S.level.n, S.winStars);
    taskEvent({ type: 'rope', n: N }); // верёвки считаем по пройденному уровню — отмена хода не накручивает
    taskEvent({ type: 'win', stars: S.winStars, daily: S.mode === 'daily', usedBoost: !!S.boostUsed });
    portalGameplay(false);
    portalHappy();
    track('level_end', { level_name: S.mode === 'daily' ? 'daily' : String(S.level.n), level: S.mode === 'daily' ? 0 : S.level.n, success: 1, stars: S.winStars, moves: S.movesUsed || 0, used_boost: S.boostUsed ? 1 : 0 });
    S.winKeys = adsAvailable() ? ['x3', 'claim'] : ['claim'];
    confetti();
    feedback(settings, 'win');
    return;
  }
  // проигрыш: бомба — фитиль догорел, а верёвка с бомбой ещё запутана
  const boom = (S.level.fuses || []).find((f) => !S.removed.has(f.id) && !S.waiting.has(f.id) && (S.movesUsed || 0) >= f.n);
  if (boom && !S.cutMode) {
    S.lost = true;
    S.loseReason = 'fuse';
    S.endAt = now;
    S.loseKeys = ['undo', 'restart'];
    S.shakes.set(boom.id, now);
    feedback(settings, 'lose');
    portalGameplay(false);
    track('level_end', { level_name: S.mode === 'daily' ? 'daily' : String(S.level.n), level: S.mode === 'daily' ? 0 : S.level.n, success: 0, reason: S.loseReason, moves: S.movesUsed || 0 });
    return;
  }
  // проигрыш: ходы кончились, а запутанные верёвки остались
  const tangled = boardRopes().some((r) => S.tangle.get(r.id)?.size);
  if (S.movesLeft <= 0 && tangled && !S.cutMode) {
    S.lost = true;
    S.loseReason = 'moves';
    S.endAt = now;
    S.loseKeys = [...(adsAvailable() && !S.adContinueUsed ? ['adMoves'] : []), 'undo', 'restart'];
    feedback(settings, 'lose');
    portalGameplay(false);
    track('level_end', { level_name: S.mode === 'daily' ? 'daily' : String(S.level.n), level: S.mode === 'daily' ? 0 : S.level.n, success: 0, reason: S.loseReason, moves: S.movesUsed || 0 });
  }
}

const local = (e) => {
  const rect = canvas.getBoundingClientRect();
  return [(e.clientX - rect.left) / uiK, (e.clientY - rect.top) / uiK];
};
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  canvas.setPointerCapture?.(e.pointerId);
  if (map) {
    // на карте: протяжка — прокрутка, короткое касание — нажатие
    map.down = { y: e.clientY, scroll: map.scroll, moved: false };
    return;
  }
  onTap(...local(e));
});
canvas.addEventListener('pointermove', (e) => {
  if (map) {
    if (map.down) {
      const dy = (e.clientY - map.down.y) / uiK;
      if (Math.abs(dy) > 8) map.down.moved = true;
      if (map.down.moved) {
        const ml = mapLayout(L, mapInfo(), 0);
        map.scroll = Math.max(0, Math.min(ml.maxScroll, map.down.scroll - dy));
      }
    }
    return;
  }
  dragTo(...local(e));
});
canvas.addEventListener('pointerup', (e) => {
  if (map) {
    const d = map.down;
    map.down = null;
    if (d && !d.moved) mapTap(...local(e));
    return;
  }
  dragTo(...local(e));
  drop();
});
canvas.addEventListener('wheel', (e) => {
  if (!map) return;
  const ml = mapLayout(L, mapInfo(), 0);
  map.scroll = Math.max(0, Math.min(ml.maxScroll, map.scroll + e.deltaY));
});
canvas.addEventListener('pointercancel', () => {
  if (map) map.down = null;
  if (S.drag) {
    S.drag = null;
    S.boardStamp++;
  }
});
window.addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (manualClock !== null) return; // время ведёт внешний код
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  update(dt, now);
  render(now);
}

function render(now) {
  const in3D = gfxStyle === '3d' && !!three;
  // для 2D-слоя: точка раскладки → экран (в 3D — через камеру, на высоте верёвок)
  S.toScreen = in3D ? (x, y) => three.boardToScreen(x, y, three.tapHeight(L)) : (x, y) => [x, y];
  S.tutorial = S.level.n <= CFG.untangle.tutorialUntil && S.movesLeft === S.level.moves && !S.won && !S.lost;
  const flat = gfxStyle === 'flat';
  S.flat = flat;
  threeCanvas.style.display = in3D ? 'block' : 'none';
  glCanvas.style.display = in3D || flat ? 'none' : 'block';
  if (in3D) {
    S.gl = true;
    three.render3D(S, L, now);
  } else if (flat) {
    S.gl = false;
  } else {
    S.gl = useGL && glReady();
    if (S.gl) renderGL(S, L, now);
  }
  S.mapView = map ? { ...mapInfo(), scroll: map.scroll } : null;
  S.offerWin = offerWin;
  S.offerLeft = offerWin || S.shop.open ? offerLeft() : 0;
  // страховка: если прошлый кадр упал посреди рисования, сдвиг и прозрачность не «прилипают»
  ctx.setTransform(canvas.width / L.W, 0, 0, canvas.height / L.H, 0, 0);
  ctx.globalAlpha = 1;
  draw(ctx, S, L, now);
}

const saved = parseInt(localStorage.getItem(CFG.saveKey) || '1', 10);
// в режиме разработки ?level=N открывает нужный уровень (проверка механик)
const devLevel = import.meta.env.DEV ? parseInt(query.get('level') || '', 10) : NaN;
loadLevel(devLevel > 0 && !query.has('demo') ? devLevel : Number.isFinite(saved) && saved > 0 ? saved : 1);
requestAnimationFrame(frame);
// заставка уходит, когда 3D загружен и нарисован первый кадр; в демо и с ?nosplash её нет
const nextFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
runSplash({ ready: (threeReady || Promise.resolve()).then(nextFrames), skip: query.has('demo') || query.has('nosplash') }).then(markGameReady);
initAnalytics(getLang());
// напоминания на телефоне: тексты на текущем языке; переставляем при каждом запуске
const reminderText = (key) => ({ title: tr('notify.' + key), body: tr('notify.' + key + 'Sub') });
const dailyDoneToday = () => dailyState(localStorage, todayIndex()).done;
scheduleReminders(reminderText, dailyDoneToday());
initAds({ onAdState, dev: import.meta.env.DEV }).then(() => {
  applyPlatformLang(platformLang());
  if (privacyNeeded()) resize(); // появился пункт «Конфиденциальность»
});
initShop({ deliver, onChange: refreshShop }, { dev: import.meta.env.DEV });
// наигранное время: копится, пока игра на экране (для акции и мягкого начала рекламы)
setInterval(() => {
  if (!document.hidden && !query.has('demo')) addPlaySec(localStorage, CFG.economy.playTickSec);
}, CFG.economy.playTickSec * 1000);

// Переключатель стилей (только разработка, ?styles) — сравнить варианты графики
if (import.meta.env.DEV && query.has('styles')) {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:10;display:flex;gap:4px;font:600 12px system-ui;';
  const names = { tex: '1 Текстура', lit: '2 Шейдер', '3d': '3 3D', flat: '4 Плоский' };
  const btns = {};
  const paint = () => {
    for (const [k, b] of Object.entries(btns)) {
      b.style.background = k === gfxStyle ? '#F26B3A' : 'rgba(255,255,255,0.85)';
      b.style.color = k === gfxStyle ? '#fff' : '#5B3A2E';
    }
  };
  for (const k of Object.keys(names)) {
    const b = document.createElement('button');
    b.textContent = names[k];
    b.style.cssText = 'border:0;border-radius:10px;padding:6px 9px;box-shadow:0 2px 4px rgba(0,0,0,.2);cursor:pointer;';
    b.onclick = () => {
      setStyle(k);
      paint();
    };
    btns[k] = b;
    bar.appendChild(b);
  }
  paint();
  document.body.appendChild(bar);
}

if (import.meta.env.DEV) {
  // Ручное время: advance(ms) крутит симуляцию шагами по 1/fps (тесты, запись ролика)
  const api = {
    get state() { return S; },
    get layout() { return L; },
    canvas,
    inv,
    player,
    settings,
    openShop,
    onShopTap,
    openOffer,
    onOfferTap,
    doMove,
    tryGrab,
    grabbable: (id) => isGrabbable(boardRopes(), S.level.ropes.find((r) => r.id === id)),
    dragTo,
    drop,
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
    render: () => render(clock()),
    glCanvas,
    threeCanvas,
    setStyle,
    // какой слой сейчас рисует доску (для записи ролика)
    layer: () => (gfxStyle === '3d' && three ? threeCanvas : S.gl ? glCanvas : null),
    is3DPending: () => gfxStyle === '3d' && !three,
    // точка раскладки → экран (для демо-тапов в 3D)
    toScreen: (x, y) => (gfxStyle === '3d' && three ? three.boardToScreen(x, y, three.tapHeight(L)) : [x, y]),
    setView(v) {
      view = v;
      resize();
    },
  };
  window.__game = api;
  if (new URLSearchParams(location.search).has('demo')) import('./demo.js').then((m) => m.runDemo(api));
}
