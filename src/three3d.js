// 3D-сцена на Three.js: толстая доска, гвоздики-столбики, глянцевые верёвки, камера под углом.
// Мир: x = пиксель раскладки, y = −пиксель раскладки, z — высота над доской (верх доски z = 0).
// Камера перспективная с наклоном; тапы и полёты переводятся через луч из камеры
// (screenToBoard / boardToScreen), поэтому правила и раскладка интерфейса не меняются.
import * as THREE from 'three';
import { CFG } from './config.js';
import { background, ropePixels, ropePegs } from './render.js';
import { drape } from './drape.js';

const T = () => CFG.three;

let renderer = null;
let scene = null;
let camera = null;
let sun = null;
let built = null;
let W = 0;
let H = 0;
let fitKey = '';
const raycaster = new THREE.Raycaster();

// iconMode (только для icon.html): без доски и фона — верёвки и кольца на прозрачном, тень мягкая
let iconMode = false;

export function init3D(canvas, { preserve = false, icon = false } = {}) {
  iconMode = icon;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: preserve, alpha: icon });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(T().fov, 1, 1, 20000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xf2d9c7, 1.1));
  sun = new THREE.DirectionalLight(0xffffff, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(sun.target);
  return true;
}

export function resize3D(canvas, w, h, dpr) {
  W = w;
  H = h;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, true);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  built = null;
  fitKey = '';
}

// ---------- Камера: доска под углом точно в прямоугольнике раскладки ----------

function toScreen(v) {
  const p = v.clone().project(camera);
  return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
}

function fitCamera(L) {
  const key = [W, H, L.bx, L.by, L.bw, L.bh].join(':');
  if (key === fitKey) return;
  fitKey = key;
  const f = CFG.boardFrame;
  const fx = L.bx - f;
  const fy = L.by - f;
  const fw = L.bw + 2 * f;
  const fh = L.bh + 2 * f;
  const C = new THREE.Vector3(fx + fw / 2, -(fy + fh / 2), 0);
  const tilt = iconMode ? 0 : (T().tilt * Math.PI) / 180; // иконка — строго сверху, ровно
  const corners = [
    [fx, fy],
    [fx + fw, fy],
    [fx, fy + fh],
    [fx + fw, fy + fh],
  ].map(([x, y]) => new THREE.Vector3(x, -y, 0));
  camera.clearViewOffset();
  let d = fh / 2 / Math.tan((T().fov * Math.PI) / 360);
  // подбираем расстояние, чтобы доска заняла свой прямоугольник
  for (let it = 0; it < 6; it++) {
    camera.position.set(C.x, C.y - Math.sin(tilt) * d, Math.cos(tilt) * d);
    camera.up.set(0, 1, 0);
    camera.lookAt(C);
    camera.updateMatrixWorld();
    const s = corners.map(toScreen);
    const pw = Math.max(...s.map((p) => p[0])) - Math.min(...s.map((p) => p[0]));
    const ph = Math.max(...s.map((p) => p[1])) - Math.min(...s.map((p) => p[1]));
    d *= Math.max(pw / fw, ph / (fh * T().heightFill));
  }
  // и сдвигаем вид, чтобы центры совпали
  const s = corners.map(toScreen);
  const cx = (Math.max(...s.map((p) => p[0])) + Math.min(...s.map((p) => p[0]))) / 2;
  const cy = (Math.max(...s.map((p) => p[1])) + Math.min(...s.map((p) => p[1]))) / 2;
  camera.setViewOffset(W, H, cx - (fx + fw / 2), cy - (fy + fh / 2), W, H);
  camera.updateProjectionMatrix();
  // свет слева-сверху, тень на всю доску
  sun.position.set(C.x - fw * 0.35, C.y + fh * 0.45, Math.max(fw, fh) * 1.4);
  sun.target.position.copy(C);
  const sc = sun.shadow.camera;
  const R = Math.max(fw, fh) * 0.75;
  sc.left = -R;
  sc.right = R;
  sc.top = R;
  sc.bottom = -R;
  sc.near = 1;
  sc.far = Math.max(fw, fh) * 4;
  sc.updateProjectionMatrix();
}

// Точка экрана → точка раскладки на высоте z (луч из камеры)
export function screenToBoard(x, y, z = 0) {
  if (!camera) return [x, y];
  raycaster.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, -(y / H) * 2 + 1), camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(plane, hit)) return [x, y];
  return [hit.x, -hit.y];
}

export function boardToScreen(x, y, z = 0) {
  if (!camera) return [x, y];
  return toScreen(new THREE.Vector3(x, -y, z));
}

export const flyHeight = (L) => L.ropeW * T().flyLift;
export const tapHeight = (L) => ringTop(L) + L.ropeW * 0.5;
// Плоскость, на которой рисуется кольцо в руке — палец указывает точно на неё
export const dragHeight = (L) => ringTop(L) / 2 + L.ropeW * T().dragLift;

// ---------- Материалы ----------

// Фактура волокон на пряди (карта нормалей): мелкие косые волокна с шумом — ткань, а не резина
let fiberNormal = null;
function fiberNormalMap() {
  if (fiberNormal) return fiberNormal;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const noise = new Float32Array(N);
  for (let i = 0; i < N; i++) noise[i] = rnd();
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = (x + y * 2) % N; // косые волокна
      const ph = ((x * 6 + y * 3) / N) * Math.PI * 2 + noise[k] * 2.5;
      const nx = Math.sin(ph) * 0.45;
      const ny = Math.cos(ph * 0.7) * 0.25;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const i = (y * N + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = nz * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  fiberNormal = new THREE.CanvasTexture(c);
  fiberNormal.wrapS = THREE.RepeatWrapping;
  fiberNormal.wrapT = THREE.RepeatWrapping;
  return fiberNormal;
}

// Мультяшный свет ступеньками (3 тона) вместо плавного градиента
let toonRamp = null;
function toonGradient() {
  if (toonRamp) return toonRamp;
  const data = new Uint8Array(T().toonSteps.map((v) => [v, v, v, 255]).flat());
  toonRamp = new THREE.DataTexture(data, T().toonSteps.length, 1, THREE.RGBAFormat);
  toonRamp.minFilter = THREE.NearestFilter;
  toonRamp.magFilter = THREE.NearestFilter;
  toonRamp.needsUpdate = true;
  return toonRamp;
}

function toonMaterial(color) {
  return new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: toonGradient(),
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
}

// Тёмный контур: «вывернутая» копия чуть больше, видна только по краям
const outlineMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(CFG.colors.outline), side: THREE.BackSide });

// Материал пряди: глянцевый, с плавным светом — блики на каждой пряди, как на образцах
function strandMaterial(colorIdx, lengthPx, w, shade = 1) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(CFG.wool[colorIdx].main).multiplyScalar(shade),
    roughness: T().strandRough,
    metalness: 0,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
}

// Три пряди, свитые спиралью вокруг оси верёвки (как настоящий шнур).
// pts — точки оси (Vector3), r — радиус верёвки. Возвращает 3 массива точек.
function strandPaths(pts, r, closed = false) {
  // равный шаг вдоль оси
  const curve = new THREE.CatmullRomCurve3(pts, closed);
  const len = curve.getLength();
  const n = Math.max(8, Math.round(len / (r * T().strandStep)));
  const P = curve.getSpacedPoints(n);
  const pitch = r * 2 * T().strandPitch; // длина одного оборота пряди
  const out = [[], [], []];
  const Z = new THREE.Vector3(0, 0, 1);
  // «нормаль без перекрутов»: переносим предыдущую вдоль верёвки (и на вертикальных участках
  // пряди не срываются и не проходят сквозь друг друга)
  let nrm = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(b, a).normalize();
    if (!nrm) {
      nrm = new THREE.Vector3().crossVectors(t, Z);
      if (nrm.lengthSq() < 1e-6) nrm = new THREE.Vector3(1, 0, 0);
    } else {
      nrm = nrm.clone().sub(t.clone().multiplyScalar(nrm.dot(t)));
      if (nrm.lengthSq() < 1e-8) nrm = new THREE.Vector3().crossVectors(t, Z);
    }
    nrm.normalize();
    const bin = new THREE.Vector3().crossVectors(nrm, t).normalize();
    const sArc = (i / (P.length - 1)) * len;
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + (sArc / pitch) * Math.PI * 2;
      const o = nrm.clone().multiplyScalar(Math.cos(ang) * r * T().strandOffset).add(bin.clone().multiplyScalar(Math.sin(ang) * r * T().strandOffset));
      out[k].push(P[i].clone().add(o));
    }
  }
  return { paths: out, len };
}

const SHADES = [1, 0.9, 1.08];

// Рисунок скрутки: тонкие спиральные швы (тёмная линия + светлая грань) — как у витого шнура
let braidTex = null;
function braidTexture() {
  if (braidTex) return braidTex;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, N, N);
  // u (x) — вдоль верёвки, v (y) — вокруг; линия проходит весь обхват со сдвигом — спираль
  // за один обхват шов сдвигается на T().twistSpan повторов — спираль идёт вдоль верёвки, а не кольцом
  const lines = 2;
  const span = T().twistSpan;
  for (let k = -lines * (span + 1); k < lines * 2; k++) {
    const x0 = (k * N) / lines;
    for (const [dx, col, wdt] of [
      [0, 'rgba(0,0,0,0.4)', 5],
      [7, 'rgba(255,255,255,0.6)', 4],
    ]) {
      g.strokeStyle = col;
      g.lineWidth = wdt;
      g.beginPath();
      g.moveTo(x0 + dx, 0);
      g.lineTo(x0 + dx + N * span, N);
      g.stroke();
    }
  }
  braidTex = new THREE.CanvasTexture(c);
  braidTex.wrapS = THREE.RepeatWrapping;
  braidTex.wrapT = THREE.RepeatWrapping;
  braidTex.colorSpace = THREE.SRGBColorSpace;
  braidTex.anisotropy = 4;
  return braidTex;
}

// Плетёная верёвка: одна гладкая трубка с рисунком плетения и тёмным контуром
function braidRope(pts, r, colorIdx) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const len = curve.getLength();
  const tex = braidTexture().clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, len / (r * 2 * T().braidLen)), 1);
  // плавный свет на верёвке (не ступеньки) — объём шнура читается лучше
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CFG.wool[colorIdx].main),
    map: tex,
    roughness: 0.55,
    metalness: 0,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  const seg = Math.max(24, Math.round(len / 2.5));
  const group = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 16, false), mat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  group.add(tube);
  const outline = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r * (1 + T().outline * 0.6), 16, false), outlineMat());
  group.add(outline);
  return { group, mats: [mat] };
}

// Свитая верёвка: группа из трёх прядей
function twistedRope(pts, r, colorIdx, closed = false) {
  const { paths, len } = strandPaths(pts, r, closed);
  const group = new THREE.Group();
  const mats = [];
  paths.forEach((sp, k) => {
    const mat = strandMaterial(colorIdx, len, r * 2, SHADES[k]);
    mats.push(mat);
    const c = new THREE.CatmullRomCurve3(sp, closed);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(c, sp.length * 2, r * T().strandRadius, 10, closed), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  // сердцевина: щели между прядями показывают тёмный тон верёвки, а не изнанку контура
  const axis = new THREE.CatmullRomCurve3(pts, closed);
  const coreMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(CFG.wool[colorIdx].dark), roughness: 0.6, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
  mats.push(coreMat);
  const core = new THREE.Mesh(new THREE.TubeGeometry(axis, Math.max(16, pts.length * 2), r * 0.93, 12, closed), coreMat);
  core.receiveShadow = true;
  group.add(core);
  // контур вокруг всей верёвки
  const ow = r * (T().strandOffset + T().strandRadius) + r * T().outline;
  const outline = new THREE.Mesh(new THREE.TubeGeometry(axis, Math.max(16, pts.length * 2), ow, 12, closed), outlineMat());
  group.add(outline);
  return { group, mats };
}

function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Верх доски: светлая панель с лунками
function boardTopCanvas(L, level, fx, fy, fw, fh) {
  const dpr = Math.min(2, renderer.getPixelRatio()); // с учётом увеличенного интерфейса на широком экране
  const c = document.createElement('canvas');
  c.width = Math.ceil(fw * dpr);
  c.height = Math.ceil(fh * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  // светлая панель и мягкие лунки
  g.fillStyle = L.wide ? CFG.wide.board.top : CFG.colors.toonBoard;
  g.fillRect(0, 0, fw, fh);
  const hr = L.cell * T().puckR;
  // фигурная доска: клетки вне фигуры закрашены фоном — доска видна сердцем/ромбом/крестом
  const voids = new Set((level.voids || []).map((q) => q[0] + ',' + q[1]));
  const colorHoles = new Map((level.colorHoles || []).map(([c, r, col]) => [c + ',' + r, col]));
  // вырезы — прозрачные (материал с alphaTest), рамка у края выреза тоже
  for (const k of voids) {
    const [cc, rr] = k.split(',').map(Number);
    const [px, py] = L.peg(cc, rr);
    const x0 = px - fx - L.cell / 2;
    const y0 = py - fy - L.cell / 2;
    g.clearRect(x0, y0, L.cell, L.cell);
    if (cc === 0) g.clearRect(0, y0, x0, L.cell);
    if (cc === level.cols - 1) g.clearRect(x0 + L.cell, y0, fw, L.cell);
    if (rr === 0) g.clearRect(x0, 0, L.cell, y0);
    if (rr === level.rows - 1) g.clearRect(x0, y0 + L.cell, L.cell, fh);
    // угол рамки у угловой вырезанной клетки
    if (cc === 0 && rr === 0) g.clearRect(0, 0, x0, y0);
    if (cc === level.cols - 1 && rr === 0) g.clearRect(x0 + L.cell, 0, fw, y0);
    if (cc === 0 && rr === level.rows - 1) g.clearRect(0, y0 + L.cell, x0, fh);
    if (cc === level.cols - 1 && rr === level.rows - 1) g.clearRect(x0 + L.cell, y0 + L.cell, fw, fh);
  }
  for (let cc = 0; cc < level.cols; cc++) {
    for (let rr = 0; rr < level.rows; rr++) {
      if (voids.has(cc + ',' + rr)) continue;
      const [px, py] = L.peg(cc, rr);
      const ch = colorHoles.get(cc + ',' + rr);
      if (ch !== undefined) {
        // цветная лунка: светлая заливка цвета верёвки и толстый ободок с контуром
        const w = CFG.wool[ch];
        g.fillStyle = w.light;
        g.beginPath();
        g.arc(px - fx, py - fy, hr, 0, Math.PI * 2);
        g.fill();
        g.lineWidth = hr * 0.42;
        g.strokeStyle = CFG.colors.outline;
        g.beginPath();
        g.arc(px - fx, py - fy, hr * 0.84, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = hr * 0.28;
        g.strokeStyle = w.main;
        g.stroke();
        // точка в центре — «сюда только этот цвет»
        g.fillStyle = w.dark;
        g.beginPath();
        g.arc(px - fx, py - fy, hr * 0.22, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      g.fillStyle = CFG.colors.toonHole;
      g.beginPath();
      g.arc(px - fx, py - fy, hr, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

// ---------- Сцена уровня ----------

function disposeObj(o) {
  o.traverse?.((n) => {
    n.geometry?.dispose();
    const mats = Array.isArray(n.material) ? n.material : n.material ? [n.material] : [];
    for (const m of mats) {
      m.normalMap?.dispose();
      m.map?.dispose();
      m.dispose();
    }
  });
}

function clearScene() {
  for (const obj of [...scene.children]) {
    if (obj.isLight || obj === sun.target) continue;
    scene.remove(obj);
    disposeObj(obj);
  }
}

// Фон широкого экрана: тёплый свет от центра и лучи (на телефоне фон ровный)
let bgTex = null;
let bgKey = '';
function wideBackground() {
  const key = Math.round(W) + ':' + Math.round(H);
  if (bgTex && bgKey === key) return bgTex;
  if (bgTex) bgTex.dispose();
  const D = CFG.wide;
  const c = document.createElement('canvas');
  c.width = Math.round(W);
  c.height = Math.round(H);
  const g = c.getContext('2d');
  const R = Math.hypot(W, H) / 2;
  const grad = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R);
  D.bg.forEach((col, i) => grad.addColorStop(i / (D.bg.length - 1), col));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.fillStyle = `rgba(255, 255, 255, ${D.rayAlpha})`;
  for (let i = 0; i < D.rays; i++) {
    const a = (i / D.rays) * Math.PI * 2;
    g.beginPath();
    g.moveTo(W / 2, H / 2);
    g.arc(W / 2, H / 2, R, a, a + Math.PI / D.rays);
    g.fill();
  }
  bgTex = canvasTexture(c);
  bgKey = key;
  return bgTex;
}

// Широкий экран: деревянная рамка вокруг доски (на ярком фоне доска без неё теряется)
function addBoardFrame(fx, fy, fw, fh, thick, side) {
  const B = CFG.wide.board;
  const slab = (grow, depth) => {
    const x = -fw / 2 - grow;
    const y = -fh / 2 - grow;
    const X = -x;
    const Y = -y;
    const r = B.radius + grow - B.border;
    const s = new THREE.Shape();
    s.moveTo(x + r, y);
    s.lineTo(X - r, y);
    s.absarc(X - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(X, Y - r);
    s.absarc(X - r, Y - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, Y);
    s.absarc(x + r, Y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  };
  const body = new THREE.Mesh(slab(B.border, thick), side);
  body.position.set(fx + fw / 2, -(fy + fh / 2), -thick - 1); // чуть ниже верха доски с лунками
  body.castShadow = true;
  body.receiveShadow = true;
  scene.add(body);
  const out = new THREE.Mesh(slab(B.border + B.ink, thick + B.ink), outlineMat());
  out.position.set(fx + fw / 2, -(fy + fh / 2), -thick - 1 - B.ink);
  scene.add(out);
}

function buildLevel(S, L) {
  clearScene();
  fitCamera(L);
  const w = L.ropeW;
  scene.background = iconMode ? null : L.wide ? wideBackground() : new THREE.Color(CFG.colors.toonBg);
  // толстая доска: верх с лунками, бока кремовые
  const f = CFG.boardFrame;
  const fx = L.bx - f;
  const fy = L.by - f;
  const fw = L.bw + 2 * f;
  const fh = L.bh + 2 * f;
  const thick = L.wide ? CFG.wide.board.thick : L.cell * T().boardThick;
  const side = toonMaterial(L.wide ? CFG.wide.board.frame : CFG.colors.toonBoardSide);
  const top = new THREE.MeshToonMaterial({ map: canvasTexture(boardTopCanvas(L, S.level, fx, fy, fw, fh)), gradientMap: toonGradient() });
  const shadowOnly = iconMode ? new THREE.ShadowMaterial({ opacity: 0.28 }) : null;
  if (S.level.voids && S.level.voids.length && !iconMode) {
    // фигурная доска: верх — прозрачная в вырезах картинка, толщина — бруски под каждой клеткой фигуры
    top.transparent = true;
    top.alphaTest = 0.5;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), top);
    plane.position.set(fx + fw / 2, -(fy + fh / 2), 0.5);
    plane.receiveShadow = true;
    scene.add(plane);
    const vk = new Set(S.level.voids.map((q) => q[0] + ',' + q[1]));
    for (let cc = 0; cc < S.level.cols; cc++) {
      for (let rr = 0; rr < S.level.rows; rr++) {
        if (vk.has(cc + ',' + rr)) continue;
        const [px, py] = L.peg(cc, rr);
        // у края доски брусок захватывает рамку
        const x0 = cc === 0 ? fx : px - L.cell / 2;
        const x1 = cc === S.level.cols - 1 ? fx + fw : px + L.cell / 2;
        const y0 = rr === 0 ? fy : py - L.cell / 2;
        const y1 = rr === S.level.rows - 1 ? fy + fh : py + L.cell / 2;
        const box = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.5, y1 - y0 + 0.5, thick), side);
        box.position.set((x0 + x1) / 2, -(y0 + y1) / 2, -thick / 2);
        box.castShadow = true; // тень фигуры на землю
        box.receiveShadow = false; // соседние бруски не затеняют друг друга полосками
        scene.add(box);
      }
    }
  } else {
    const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, thick), shadowOnly || [side, side, side, side, top, side]);
    boardMesh.position.set(fx + fw / 2, -(fy + fh / 2), -thick / 2);
    boardMesh.receiveShadow = true;
    boardMesh.castShadow = !iconMode;
    scene.add(boardMesh);
    if (L.wide && !iconMode) addBoardFrame(fx, fy, fw, fh, thick, side);
  }
  // земля под доской — ловит тень от доски
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(fw * 3, fh * 3), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.position.set(fx + fw / 2, -(fy + fh / 2), -thick);
  ground.receiveShadow = true;
  scene.add(ground);

  // камни в лунках (механика «Камни»): серые булыжники с контуром
  for (const q of S.level.stones || []) addStone(L.peg(q[0], q[1]), L);

  const ropes = new Map();
  const order = [...S.level.ropes].filter((r) => !S.removed.has(r.id)).sort((a, b) => a.z - b.z);
  const paths = new Map(order.map((rope) => [rope.id, ropePixels(rope, L)]));
  // пара — жгут из двух верёвок: для укладки у неё двойной радиус
  const radii = new Map(order.filter((r) => r.twin !== undefined).map((r) => [r.id, w]));
  const ids = new Set(order.map((r) => r.id));
  const cross = new Map(order.map((r) => [r.id, (S.crossings.get(r.id) || []).filter((o) => ids.has(o))]));
  const Rp = L.cell * T().puckR;
  const hP = ringTop(L);
  // верёвки натянуты на уровне верха колец — «ложатся» туда, а не на доску
  const shapes = drape(paths, order.map((r) => r.id), cross, w / 2, radii, hP);
  for (const rope of order) if (rope.twin !== undefined && rope.id < rope.twin) twistPair(rope, order.find((x) => x.id === rope.twin), shapes, L, w);
  for (const rope of order) {
    const nodes = shapes.get(rope.id);
    const pegs = ropePegs(rope, L);
    // у самого гвоздика верёвка уходит вниз, в отверстие шайбы
    const holeR = L.cell * T().puckR * T().holeK * 1.4;
    // в иконке не ныряем: крутой спуск даёт «шипы» контура у колец, крупным планом они заметны
    for (const n of iconMode ? [] : nodes) {
      for (const p of pegs) {
        const d = Math.hypot(n[0] - p[0], n[1] - p[1]);
        if (d < holeR) n[2] = Math.min(n[2], hP + w / 2 - (hP + w * 0.6) * (1 - d / holeR));
      }
    }
    const group = new THREE.Group();
    const mats = [];
    const body = twistedRope(nodes.map(([x, y, z]) => new THREE.Vector3(x, -y, z)), w / 2, rope.color);
    group.add(body.group);
    mats.push(...body.mats);
    for (const p of pegs) mats.push(addPuck(group, p, rope.color, L, 0));
    scene.add(group);
    ropes.set(rope.id, { group, mats });
  }
  built = { key: buildKey(S, L), ropes, flyers: [] };
}

// Гвоздик-«бублик»: глянцевое цветное кольцо с отверстием посередине и тёмным контуром
// (lift — поднять над доской, когда в руке)
function addStone(p, L) {
  const R = L.cell * T().puckR * 1.05;
  const geo = new THREE.DodecahedronGeometry(R, 1);
  // чуть неровный: сплющен по высоте и вытянут вбок
  const body = new THREE.Mesh(geo, toonMaterial(CFG.colors.stone));
  body.scale.set(1.08, 0.95, 0.8);
  body.rotation.z = (p[0] * 7.3 + p[1] * 3.1) % Math.PI;
  body.position.set(p[0], -p[1], R * 0.5);
  body.castShadow = true;
  const out = new THREE.Mesh(geo, outlineMat());
  out.scale.setScalar(1 + T().outline * 0.18);
  body.add(out);
  scene.add(body);
}

function addPuck(group, p, colorIdx, L, lift) {
  const w = L.ropeW;
  const Rp = L.cell * T().puckR;
  const hole = Rp * T().holeK;
  const ringR = (Rp + hole) / 2; // радиус оси кольца
  const tube = (Rp - hole) / 2; // толщина кольца
  const flat = T().ringFlat; // сплющенность по высоте
  const hP = tube * 2 * flat; // высота кольца
  const pm = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CFG.wool[colorIdx].main),
    roughness: 0.28,
    metalness: 0,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, tube, 20, 48), pm);
  ring.scale.set(1, 1, flat);
  ring.position.set(p[0], -p[1], hP / 2 + lift);
  ring.castShadow = true;
  ring.receiveShadow = true;
  group.add(ring);
  const out = new THREE.Mesh(new THREE.TorusGeometry(ringR, tube + w * T().outline * 0.45, 20, 48), outlineMat());
  out.scale.set(1, 1, flat);
  out.position.copy(ring.position);
  group.add(out);
  // тёмное отверстие внутри кольца
  const holeDisc = new THREE.Mesh(new THREE.CircleGeometry(hole * 1.02, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(CFG.colors.puckHole) }));
  holeDisc.position.set(p[0], -p[1], 0.2 + lift);
  group.add(holeDisc);
  return pm;
}

// Высота верха кольца-гвоздика (на ней лежат натянутые верёвки)
export function ringTop(L) {
  const Rp = L.cell * T().puckR;
  const tube = (Rp - Rp * T().holeK) / 2;
  return tube * 2 * T().ringFlat;
}

// Верёвка в руке: от закреплённого конца к пальцу, конец поднят над доской
function dragRope(S, L) {
  const d = S.drag;
  const rope = S.level.ropes.find((r) => r.id === d.id);
  const w = L.ropeW;
  const fixed = L.peg(...rope.pts[1 - d.end]);
  const hand = [d.bx, d.by];
  const lift = w * T().dragLift;
  const hP = ringTop(L);
  // верёвка в руке идёт поверх всех: выше самой высокой лежащей верёвки
  const over = hP + w * T().dragOver;
  const g = new THREE.Group();
  // одна гладкая дуга (кубическая кривая): из отверстия вверх → над всеми → вниз в кольцо в руке
  const dx = hand[0] - fixed[0];
  const dy = hand[1] - fixed[1];
  const len = Math.hypot(dx, dy) || 1;
  const handZ = hP / 2 + lift;
  const k = Math.min(len * 0.35, w * 3);
  const P0 = new THREE.Vector3(fixed[0], -fixed[1], hP * 0.6);
  const P1 = new THREE.Vector3(fixed[0] + (dx / len) * k * 0.3, -(fixed[1] + (dy / len) * k * 0.3), over);
  const P2 = new THREE.Vector3(hand[0] - (dx / len) * k * 0.3, -(hand[1] - (dy / len) * k * 0.3), over);
  const P3 = new THREE.Vector3(hand[0], -hand[1], handZ);
  const curve = new THREE.CubicBezierCurve3(P0, P1, P2, P3);
  const pts = curve.getPoints(40);
  g.add(twistedRope(pts, w / 2, rope.color).group);
  addPuck(g, fixed, rope.color, L, 0);
  addPuck(g, hand, rope.color, L, lift);
  // куда упадёт: подсветка ближайшей лунки
  return g;
}

// Перекрученная пара: на общей оси две верёвки идут по спирали друг вокруг друга (вокруг оси жгута),
// на подходах к гвоздикам плавно расходятся. Каждая верёвка смещается на радиус от оси.
function twistPair(a, b, shapes, L, w) {
  const r = w / 2;
  const toPx = ([c, rr]) => L.peg(c, rr);
  const c0 = toPx(a.via.c0);
  const c1 = toPx(a.via.c1);
  for (const [rope, phase] of [[a, 0], [b, Math.PI]]) {
    const ns = shapes.get(rope.id);
    // длина по верёвке и границы общей оси (ближайшие узлы к c0 и c1)
    const s = [0];
    for (let i = 1; i < ns.length; i++) s.push(s[i - 1] + Math.hypot(ns[i][0] - ns[i - 1][0], ns[i][1] - ns[i - 1][1]));
    const near = (p) => ns.reduce((best, n, i) => (Math.hypot(n[0] - p[0], n[1] - p[1]) < Math.hypot(ns[best][0] - p[0], ns[best][1] - p[1]) ? i : best), 0);
    const i0 = near(c0);
    const i1 = near(c1);
    const s0 = s[i0];
    const s1 = s[i1];
    const turns = Math.max(1, Math.round((s1 - s0) / (w * T().twistPitch)));
    // сторона, с которой верёвка подходит к оси: со стороны своего гвоздика
    const peg = toPx(rope.pts[0]);
    const base = ns.map((n) => n.slice());
    for (let i = 0; i < ns.length; i++) {
      const prev = base[Math.max(0, i - 1)];
      const next = base[Math.min(ns.length - 1, i + 1)];
      let tx = next[0] - prev[0];
      let ty = next[1] - prev[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      let nx = -ty;
      let ny = tx;
      // нормаль на оси смотрит в сторону своего гвоздика (у первой верёвки) — подход без рывка
      const ax = base[i0][0];
      const ay = base[i0][1];
      if ((peg[0] - ax) * nx + (peg[1] - ay) * ny < 0 === (phase === 0)) {
        nx = -nx;
        ny = -ny;
      }
      let theta;
      let k;
      if (i < i0) {
        theta = 0;
        k = s0 > 0 ? s[i] / s0 : 1;
      } else if (i > i1) {
        theta = turns * Math.PI * 2;
        k = s[ns.length - 1] > s1 ? 1 - (s[i] - s1) / (s[ns.length - 1] - s1) : 1;
      } else {
        theta = ((s[i] - s0) / Math.max(1, s1 - s0)) * turns * Math.PI * 2;
        k = 1;
      }
      const ang = theta + phase;
      const off = r * k;
      ns[i][0] = base[i][0] + nx * Math.cos(ang) * off;
      ns[i][1] = base[i][1] + ny * Math.cos(ang) * off;
      ns[i][2] = base[i][2] + Math.sin(ang) * off;
    }
  }
}

const buildKey = (S, L) => [S.level.n, S.level.ropes.length, L.W, L.H, L.ropeW.toFixed(2), S.boardStamp || 0].join(':');

let dragGroup = null;

export function render3D(S, L, now) {
  if (!renderer) return;
  if (!built || built.key !== buildKey(S, L)) buildLevel(S, L);
  if (dragGroup) {
    scene.remove(dragGroup);
    disposeObj(dragGroup);
    dragGroup = null;
  }
  if (S.drag) {
    dragGroup = dragRope(S, L);
    scene.add(dragGroup);
  }
  for (const rope of S.level.ropes) {
    const r = built.ropes.get(rope.id);
    if (!r) continue;
    // взятую верёвку прячем — вместо неё рисуется та, что в руке (без пересборки сцены)
    r.group.visible = !S.removed.has(rope.id) && !(S.drag && S.drag.id === rope.id);
    let off = 0;
    const sh = S.shakes.get(rope.id);
    if (sh !== undefined) {
      const t = (now - sh) / CFG.shakeMs;
      if (t < 1) off = Math.sin(t * Math.PI * 6) * CFG.shakeAmp * (1 - t);
      else S.shakes.delete(rope.id);
    }
    r.group.position.x = off;
    let glow = 0;
    const hl = S.highlights.get(rope.id);
    if (hl !== undefined) {
      const t = (now - hl) / CFG.highlightMs;
      if (t < 1) glow = 0.22 + 0.22 * Math.sin(t * Math.PI * 4);
      else S.highlights.delete(rope.id);
    }
    // распутана, но ждёт места — мягко мигает
    if (S.waiting && S.waiting.has(rope.id)) glow = Math.max(glow, 0.12 + 0.12 * Math.sin(now / 180));
    for (const m of r.mats) m.emissiveIntensity = glow;
  }
  // летящие верёвки: трубка пересобирается каждый кадр, летят на высоте flyHeight
  for (const m of built.flyers) {
    scene.remove(m);
    disposeObj(m);
  }
  built.flyers = [];
  const zf = flyHeight(L);
  for (const f of S.flyers) {
    if (f.ps.length < 3) continue;
    const fr = twistedRope(f.ps.map((p) => new THREE.Vector3(p.x, -p.y, zf)), L.ropeW / 2, f.color);
    scene.add(fr.group);
    built.flyers.push(fr.group);
  }
  renderer.render(scene, camera);
}

export function rebuild3D() {
  built = null;
}
