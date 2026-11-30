// 3D-сцена на Three.js: толстая доска, гвоздики-столбики, глянцевые верёвки, камера под углом.
// Мир: x = пиксель раскладки, y = −пиксель раскладки, z — высота над доской (верх доски z = 0).
// Камера перспективная с наклоном; тапы и полёты переводятся через луч из камеры
// (screenToBoard / boardToScreen), поэтому правила и раскладка интерфейса не меняются.
import * as THREE from 'three';
import { CFG } from './config.js';
import { background, ropePixels, ropePegs, drawHole } from './render.js';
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

export function init3D(canvas, { preserve = false } = {}) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: preserve });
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
  const tilt = (T().tilt * Math.PI) / 180;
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
export const tapHeight = (L) => L.ropeW * 0.5;

// ---------- Материалы ----------

// Еле заметная скрутка на гладкой верёвке
let twistNormal = null;
function twistNormalMap() {
  if (twistNormal) return twistNormal;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const ph = ((x / N) * 2 + (y / N) * 2) * Math.PI * 2;
      const k = Math.pow(Math.abs(Math.sin(ph / 2)), 6); // узкие канавки между прядями
      const nx = Math.cos(ph) * 0.5 * (1 - k);
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
      const i = (y * N + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = 128;
      img.data[i + 2] = nz * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  twistNormal = new THREE.CanvasTexture(c);
  twistNormal.wrapS = THREE.RepeatWrapping;
  twistNormal.wrapT = THREE.RepeatWrapping;
  return twistNormal;
}

function ropeMaterial(colorIdx, lengthPx, w) {
  const nm = twistNormalMap().clone();
  nm.needsUpdate = true;
  nm.repeat.set(Math.max(1, lengthPx / (w * 2.2)), 1);
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(CFG.wool[colorIdx].main),
    roughness: T().roughness,
    metalness: 0,
    clearcoat: T().clearcoat,
    clearcoatRoughness: 0.18,
    normalMap: nm,
    normalScale: new THREE.Vector2(T().twist, T().twist),
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
}

function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Верх доски: светлая панель с лунками
function boardTopCanvas(L, level, fx, fy, fw, fh) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = Math.ceil(fw * dpr);
  c.height = Math.ceil(fh * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const gr = g.createLinearGradient(0, 0, 0, fh);
  gr.addColorStop(0, CFG.colors.boardTop);
  gr.addColorStop(1, CFG.colors.board);
  g.fillStyle = gr;
  g.fillRect(0, 0, fw, fh);
  g.strokeStyle = CFG.colors.boardEdgeLight;
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, fw - 3, fh - 3);
  const r = Math.max(5, L.cell * CFG.socketK);
  for (let cc = 0; cc < level.cols; cc++) {
    for (let rr = 0; rr < level.rows; rr++) {
      const [x, y] = L.peg(cc, rr);
      drawHole(g, x - fx, y - fy, r);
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

function buildLevel(S, L) {
  clearScene();
  fitCamera(L);
  const w = L.ropeW;
  scene.background = canvasTexture(background(L.W, L.H));
  // толстая доска: верх с лунками, бока кремовые
  const f = CFG.boardFrame;
  const fx = L.bx - f;
  const fy = L.by - f;
  const fw = L.bw + 2 * f;
  const fh = L.bh + 2 * f;
  const thick = L.cell * T().boardThick;
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(CFG.colors.boardSide), roughness: 0.8 });
  const top = new THREE.MeshStandardMaterial({ map: canvasTexture(boardTopCanvas(L, S.level, fx, fy, fw, fh)), roughness: 0.85 });
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, thick), [side, side, side, side, top, side]);
  boardMesh.position.set(fx + fw / 2, -(fy + fh / 2), -thick / 2);
  boardMesh.receiveShadow = true;
  boardMesh.castShadow = true;
  scene.add(boardMesh);
  // земля под доской — ловит тень от доски
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(fw * 3, fh * 3), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.position.set(fx + fw / 2, -(fy + fh / 2), -thick);
  ground.receiveShadow = true;
  scene.add(ground);

  const ropes = new Map();
  const order = [...S.level.ropes].sort((a, b) => a.z - b.z);
  const paths = new Map(order.map((rope) => [rope.id, ropePixels(rope, L)]));
  const shapes = drape(paths, order.map((r) => r.id), S.crossings, w / 2);
  const postMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(CFG.colors.post), roughness: 0.35, metalness: 0.4 });
  const headMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(CFG.colors.postHead), roughness: 0.2, metalness: 0.5, clearcoat: 0.6 });
  for (const rope of order) {
    const nodes = shapes.get(rope.id);
    const curve = new THREE.CatmullRomCurve3(nodes.map(([x, y, z]) => new THREE.Vector3(x, -y, z)));
    const len = curve.getLength();
    const mat = ropeMaterial(rope.color, len, w);
    const group = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.round(len / 3)), w / 2, 18, false), mat);
    tube.castShadow = true;
    tube.receiveShadow = true;
    group.add(tube);
    const loopMat = ropeMaterial(rope.color, Math.PI * 2 * w * 0.62, w);
    for (const p of ropePegs(rope, L)) {
      let z = w / 2;
      let best = Infinity;
      for (const n of nodes) {
        const d = Math.hypot(n[0] - p[0], n[1] - p[1]);
        if (d < best) {
          best = d;
          z = n[2];
        }
      }
      // петля верёвки вокруг столбика
      const torus = new THREE.Mesh(new THREE.TorusGeometry(w * 0.62, w * 0.36, 18, 40), loopMat);
      torus.position.set(p[0], -p[1], z);
      torus.castShadow = true;
      torus.receiveShadow = true;
      group.add(torus);
      // столбик от доски и шляпка над петлёй
      const hgt = z + w * T().postAbove;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.24, w * 0.26, hgt, 18), postMat);
      post.rotation.x = Math.PI / 2;
      post.position.set(p[0], -p[1], hgt / 2);
      post.castShadow = true;
      group.add(post);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.4, w * 0.42, w * 0.22, 24), headMat);
      head.rotation.x = Math.PI / 2;
      head.position.set(p[0], -p[1], hgt);
      head.castShadow = true;
      group.add(head);
    }
    scene.add(group);
    ropes.set(rope.id, { group, mats: [mat, loopMat] });
  }
  built = { key: buildKey(S, L), ropes, flyers: [] };
}

const buildKey = (S, L) => [S.level.n, S.level.ropes.length, L.W, L.H, L.ropeW.toFixed(2), S.levelStamp || 0].join(':');

export function render3D(S, L, now) {
  if (!renderer) return;
  if (!built || built.key !== buildKey(S, L)) buildLevel(S, L);
  for (const rope of S.level.ropes) {
    const r = built.ropes.get(rope.id);
    if (!r) continue;
    r.group.visible = !S.removed.has(rope.id);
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
    const curve = new THREE.CatmullRomCurve3(f.ps.map((p) => new THREE.Vector3(p.x, -p.y, zf)));
    const len = curve.getLength();
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(12, Math.round(len / 5)), L.ropeW / 2, 12, false),
      ropeMaterial(f.color, len, L.ropeW),
    );
    mesh.castShadow = true;
    scene.add(mesh);
    built.flyers.push(mesh);
  }
  renderer.render(scene, camera);
}

export function rebuild3D() {
  built = null;
}
