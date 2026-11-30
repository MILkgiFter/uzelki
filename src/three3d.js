// Вариант «3D»: настоящие трубки-верёвки на Three.js — свет, тени, петли-торы.
// Камера ортографическая сверху: мировые координаты = пиксели экрана (y вниз → -y), поэтому
// попадание пальцем и вся логика остаются прежними. Верхние верёвки физически лежат выше.
import * as THREE from 'three';
import { CFG } from './config.js';
import { background, board, ropePixels, ropePegs } from './render.js';
import { drape } from './drape.js';

let renderer = null;
let scene = null;
let camera = null;
let sun = null;
let built = null; // { key, ropes: Map(id → { group, mats }), flyerMeshes }
let bgTex = null;
let boardTex = null;
let bgMesh = null;
let boardMesh = null;
let W = 0;
let H = 0;

export function init3D(canvas, { preserve = false } = {}) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: preserve });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  camera.position.set(0, 0, 1000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe8d6c4, 1.9));
  sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);
  return true;
}

export function resize3D(canvas, w, h, dpr) {
  W = w;
  H = h;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, true);
  camera.left = 0;
  camera.right = w;
  camera.top = 0;
  camera.bottom = -h;
  camera.updateProjectionMatrix();
  // свет слева-сверху-спереди, тень на всю доску
  // свет почти сверху, чуть слева-сверху: короткие мягкие тени
  sun.position.set(w * 0.42, -h * 0.4, 900);
  sun.target.position.set(w * 0.5, -h * 0.5, 0);
  const sc = sun.shadow.camera;
  sc.left = -w;
  sc.right = w;
  sc.top = h;
  sc.bottom = -h;
  sc.near = 1;
  sc.far = 2000;
  sc.updateProjectionMatrix();
  built = null;
}

// Карта нормалей скрученных прядей (повторяется вдоль трубки)
let strandNormal = null;
function strandNormalMap() {
  if (strandNormal) return strandNormal;
  const TW = 128;
  const TH = 128;
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const g = c.getContext('2d');
  const img = g.createImageData(TW, TH);
  const strands = 3;
  for (let y = 0; y < TH; y++) {
    for (let x = 0; x < TW; x++) {
      // спираль: фаза по длине (x) и по окружности (y)
      const ph = ((x / TW) * strands + (y / TH) * strands) * Math.PI * 2;
      const nx = Math.cos(ph) * 0.55;
      const ny = Math.cos(ph) * 0.35;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const i = (y * TW + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = nz * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  strandNormal = new THREE.CanvasTexture(c);
  strandNormal.wrapS = THREE.RepeatWrapping;
  strandNormal.wrapT = THREE.RepeatWrapping;
  return strandNormal;
}

function ropeMaterial(colorIdx, lengthPx, w) {
  const wool = CFG.wool[colorIdx];
  const nm = strandNormalMap().clone();
  nm.needsUpdate = true;
  nm.repeat.set(Math.max(1, lengthPx / (w * 1.6)), 1);
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(wool.main),
    roughness: 0.42,
    metalness: 0.0,
    normalMap: nm,
    normalScale: new THREE.Vector2(1.1, 1.1),
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
}

const toV3 = (p, z) => new THREE.Vector3(p[0], -p[1], z);

function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function plane(tex, x, y, w, h, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.position.set(x + w / 2, -(y + h / 2), z);
  return m;
}

function clearScene() {
  for (const obj of [...scene.children]) {
    if (obj.isLight) continue;
    scene.remove(obj);
    obj.traverse?.((o) => {
      o.geometry?.dispose();
      if (o.material) {
        o.material.normalMap?.dispose();
        o.material.map?.dispose?.();
        o.material.dispose();
      }
    });
  }
  scene.add(sun.target);
}

function buildLevel(S, L) {
  clearScene();
  const w = L.ropeW;
  // фон и доска — как текстуры из 2D-кэша; доска принимает тени
  bgTex = canvasTexture(background(L.W, L.H));
  bgMesh = plane(bgTex, 0, 0, L.W, L.H, -6);
  scene.add(bgMesh);
  const B = board(L, S.level);
  boardTex = canvasTexture(B.c);
  boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(B.w, B.h),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.9, transparent: true }),
  );
  // доска — плоскость z = 0, верёвки лежат прямо на ней
  boardMesh.position.set(B.x + B.w / 2, -(B.y + B.h / 2), 0);
  boardMesh.receiveShadow = true;
  scene.add(boardMesh);

  const ropes = new Map();
  const order = [...S.level.ropes].sort((a, b) => a.z - b.z);
  // физика укладки: верёвки ложатся на доску и друг на друга
  const paths = new Map(order.map((rope) => [rope.id, ropePixels(rope, L)]));
  const shapes = drape(paths, order.map((r) => r.id), S.crossings, w / 2);
  const nailMat = new THREE.MeshStandardMaterial({ color: 0x3a3642, roughness: 0.45, metalness: 0.15 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x4a4554, roughness: 0.25, metalness: 0.35 });
  for (const rope of order) {
    const nodes = shapes.get(rope.id);
    const curve = new THREE.CatmullRomCurve3(nodes.map(([x, y, z]) => new THREE.Vector3(x, -y, z)));
    const len = curve.getLength();
    const mat = ropeMaterial(rope.color, len, w);
    const group = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.round(len / 3)), w / 2, 16, false), mat);
    tube.castShadow = true;
    tube.receiveShadow = true;
    group.add(tube);
    // петли-торы на высоте верёвки у гвоздика, гвоздик — от доски до петли
    const loopMat = ropeMaterial(rope.color, Math.PI * 2 * w * 0.6, w);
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
      const torus = new THREE.Mesh(new THREE.TorusGeometry(w * 0.6, w * 0.32, 16, 36), loopMat);
      torus.position.copy(toV3(p, z));
      torus.castShadow = true;
      torus.receiveShadow = true;
      group.add(torus);
      // гвоздик: стержень от доски и круглая глянцевая шляпка над петлёй
      const h = z + w * 0.55;
      const nail = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.22, h, 16), nailMat);
      nail.rotation.x = Math.PI / 2;
      nail.position.copy(toV3(p, h / 2));
      group.add(nail);
      const head = new THREE.Mesh(new THREE.SphereGeometry(w * 0.36, 24, 16), headMat);
      head.scale.set(1, 1, 0.6);
      head.position.copy(toV3(p, h));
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
      if (t < 1) glow = 0.25 + 0.25 * Math.sin(t * Math.PI * 4);
      else S.highlights.delete(rope.id);
    }
    for (const m of r.mats) m.emissiveIntensity = glow;
  }
  // летящие верёвки: трубка пересобирается каждый кадр
  for (const m of built.flyers) {
    scene.remove(m);
    m.geometry.dispose();
    m.material.normalMap?.dispose();
    m.material.dispose();
  }
  built.flyers = [];
  const top = 6 * L.ropeW;
  for (const f of S.flyers) {
    if (f.ps.length < 3) continue;
    const curve = new THREE.CatmullRomCurve3(f.ps.map((p) => new THREE.Vector3(p.x, -p.y, top)));
    const len = curve.getLength();
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(12, Math.round(len / 5)), L.ropeW / 2, 10, false),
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
