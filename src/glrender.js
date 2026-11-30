// WebGL-слой: фон, доска, верёвки-текстуры (как MeshRope в PixiJS), петли, летящие верёвки.
// Интерфейс и эффекты остаются на 2D-канвасе поверх. Нет WebGL — игра рисует всё по-старому.
import { CFG } from './config.js';
import { background, board, drawCap, ropePixels, ropePegs } from './render.js';

const VS = `
attribute vec2 a_pos;
attribute vec2 a_uv;
uniform vec2 u_res;
uniform vec2 u_off;
varying vec2 v_uv;
void main() {
  vec2 p = (a_pos + u_off) / u_res * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
  v_uv = a_uv;
}`;
const FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec4 u_tint;
void main() {
  gl_FragColor = texture2D(u_tex, v_uv) * u_tint;
}`;

let gl = null;
let prog = null;
let buf = null;
let loc = {};
let W = 0;
let H = 0;
const texCache = new Map(); // ключ → { tex, src }

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

export function initGL(canvas, { preserve = false } = {}) {
  try {
    gl = canvas.getContext('webgl', { alpha: false, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: preserve });
    if (!gl) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    loc = {
      pos: gl.getAttribLocation(prog, 'a_pos'),
      uv: gl.getAttribLocation(prog, 'a_uv'),
      res: gl.getUniformLocation(prog, 'u_res'),
      off: gl.getUniformLocation(prog, 'u_off'),
      tint: gl.getUniformLocation(prog, 'u_tint'),
    };
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc.pos);
    gl.enableVertexAttribArray(loc.uv);
    gl.vertexAttribPointer(loc.pos, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 16, 8);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      texCache.clear();
    });
    return true;
  } catch {
    gl = null;
    return false;
  }
}

export const glReady = () => !!gl && !gl.isContextLost();

export function resizeGL(canvas, w, h, dpr) {
  W = w;
  H = h;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
}

// ---------- Текстуры ----------

function upload(key, canvas, repeat) {
  const hit = texCache.get(key);
  if (hit && hit.src === canvas) return hit.tex;
  if (hit) gl.deleteTexture(hit.tex);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (repeat) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  texCache.set(key, { tex, src: canvas });
  return tex;
}

function hexRgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function rgb(c, k = 1) {
  return `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;
}
function mixRgb(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

// Текстура скрученной верёвки: 3 пряди на период, у каждой свой объём; поперёк — тень трубки.
// 256×128 (степени двойки — чтобы повторялась вдоль верёвки). Длина повтора = 2 толщины.
const ropeCanvases = new Map();
export function ropeTextureCanvas(colorIdx) {
  if (ropeCanvases.has(colorIdx)) return ropeCanvases.get(colorIdx);
  const R = CFG.ropeTex;
  const TW = 256;
  const TH = 128;
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const g = c.getContext('2d');
  const wool = CFG.wool[colorIdx];
  const main = hexRgb(wool.main);
  const dark = hexRgb(wool.dark);
  const light = hexRgb(wool.light);
  g.fillStyle = rgb(main);
  g.fillRect(0, 0, TW, TH);
  // пряди: наклонные полосы, период делит ширину нацело — бесшовный повтор
  const strands = R.strands * 2; // на 2 толщины
  const P = TW / strands;
  const slant = TH * R.slant;
  for (let k = -strands; k < strands * 2; k++) {
    const x0 = k * P;
    const gr = g.createLinearGradient(x0 + slant / 2, 0, x0 + P + slant / 2, 0);
    gr.addColorStop(0, rgb(mixRgb(dark, main, 0.3)));
    gr.addColorStop(0.2, rgb(main));
    gr.addColorStop(0.42, rgb(mixRgb(main, light, 0.6)));
    gr.addColorStop(0.6, rgb(main));
    gr.addColorStop(0.9, rgb(mixRgb(dark, main, 0.5)));
    gr.addColorStop(1, rgb(dark, 0.9));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x0, 0);
    g.lineTo(x0 + P, 0);
    g.lineTo(x0 + P + slant, TH);
    g.lineTo(x0 + slant, TH);
    g.closePath();
    g.fill();
    // тонкие волокна на пряди
    g.strokeStyle = rgb(mixRgb(main, light, 0.9));
    g.globalAlpha = 0.25;
    g.lineWidth = 1.5;
    for (let f = 0.3; f < 0.8; f += 0.22) {
      g.beginPath();
      g.moveTo(x0 + P * f, 0);
      g.lineTo(x0 + P * f + slant, TH);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // объём трубки поперёк: затемнение к краям
  g.globalCompositeOperation = 'multiply';
  const sh = g.createLinearGradient(0, 0, 0, TH);
  sh.addColorStop(0, 'rgb(150,150,160)');
  sh.addColorStop(0.2, 'rgb(240,240,244)');
  sh.addColorStop(0.42, 'rgb(255,255,255)');
  sh.addColorStop(0.75, 'rgb(232,232,238)');
  sh.addColorStop(1, 'rgb(120,120,135)');
  g.fillStyle = sh;
  g.fillRect(0, 0, TW, TH);
  // блик сверху
  g.globalCompositeOperation = 'screen';
  const hl = g.createLinearGradient(0, 0, 0, TH);
  hl.addColorStop(0.12, 'rgba(255,255,255,0)');
  hl.addColorStop(0.28, `rgba(255,255,255,${R.gloss})`);
  hl.addColorStop(0.42, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.fillRect(0, 0, TW, TH);
  // мягкие края полосы (сглаживание силуэта)
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createLinearGradient(0, 0, 0, TH);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(0.035, 'rgba(0,0,0,1)');
  edge.addColorStop(0.965, 'rgba(0,0,0,1)');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge;
  g.fillRect(0, 0, TW, TH);
  g.globalCompositeOperation = 'source-over';
  ropeCanvases.set(colorIdx, c);
  return c;
}

// Мягкая полоса (тень / подсветка): белая в центре, прозрачная к краям
let softCanvas = null;
function softTextureCanvas() {
  if (softCanvas) return softCanvas;
  softCanvas = document.createElement('canvas');
  softCanvas.width = 4;
  softCanvas.height = 64;
  const g = softCanvas.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.5, 'rgba(255,255,255,1)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.85)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  return softCanvas;
}

// Петля вокруг гвоздика — рисуется 2D-кодом в канвас и кэшируется
const capCanvases = new Map();
function capCanvas(colorIdx, w, dpr) {
  const key = colorIdx + ':' + w.toFixed(2) + ':' + dpr;
  if (capCanvases.has(key)) return capCanvases.get(key);
  const size = Math.ceil(w * 2.6);
  const c = document.createElement('canvas');
  c.width = Math.ceil(size * dpr);
  c.height = Math.ceil(size * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  drawCap(g, size / 2, size / 2 - w * 0.12, w, colorIdx);
  const entry = { c, size };
  capCanvases.set(key, entry);
  return entry;
}

// ---------- Рисование ----------

function draw(tex, verts, count, mode, tint, off = [0, 0]) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform4fv(loc.tint, tint);
  gl.uniform2f(loc.off, off[0], off[1]);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
  gl.drawArrays(mode, 0, count);
}

function quad(tex, x, y, w, h, alpha = 1) {
  const v = new Float32Array([x, y, 0, 0, x + w, y, 1, 0, x, y + h, 0, 1, x + w, y + h, 1, 1]);
  draw(tex, v, 4, gl.TRIANGLE_STRIP, [alpha, alpha, alpha, alpha]);
}

// Сгладить изломы ломаной дугами (верёвка огибает гвоздик, а не ломается)
function roundCorners(pts, r) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i + 1];
    const la = Math.hypot(ax - px, ay - py);
    const lb = Math.hypot(bx - px, by - py);
    const rr = Math.min(r, la / 2, lb / 2);
    const s = [px + ((ax - px) / la) * rr, py + ((ay - py) / la) * rr];
    const e = [px + ((bx - px) / lb) * rr, py + ((by - py) / lb) * rr];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * px + t * t * e[0], u * u * s[1] + 2 * u * t * py + t * t * e[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// Полоса вдоль точек: ширина w, текстура повторяется каждые tile пикселей
function strip(tex, pts, w, tile, tint, off, u0 = 0) {
  const p = [];
  for (const q of pts) {
    const last = p[p.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.01) p.push(q);
  }
  const n = p.length;
  if (n < 2) return;
  const v = new Float32Array(n * 8);
  let u = u0;
  for (let i = 0; i < n; i++) {
    const [x, y] = p[i];
    let t1x = 0;
    let t1y = 0;
    let t2x = 0;
    let t2y = 0;
    if (i > 0) {
      const l = Math.hypot(x - p[i - 1][0], y - p[i - 1][1]);
      t1x = (x - p[i - 1][0]) / l;
      t1y = (y - p[i - 1][1]) / l;
      u += l / tile;
    }
    if (i < n - 1) {
      const l = Math.hypot(p[i + 1][0] - x, p[i + 1][1] - y);
      t2x = (p[i + 1][0] - x) / l;
      t2y = (p[i + 1][1] - y) / l;
    }
    if (i === 0) {
      t1x = t2x;
      t1y = t2y;
    }
    if (i === n - 1) {
      t2x = t1x;
      t2y = t1y;
    }
    let tx = t1x + t2x;
    let ty = t1y + t2y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const nx = -ty;
    const ny = tx;
    const m = 1 / Math.max(0.55, nx * -t1y + ny * t1x); // удлинение на изгибе (митра)
    const hw = (w / 2) * m;
    v.set([x + nx * hw, y + ny * hw, u, 0, x - nx * hw, y - ny * hw, u, 1], i * 8);
  }
  draw(tex, v, n * 2, gl.TRIANGLE_STRIP, tint, off);
}

const SHADOW = (() => {
  const a = 0.32;
  return [0.27 * a, 0.16 * a, 0.08 * a, a];
})();

function drawRopeGL(pts, color, w, { glow = 0, smooth = true } = {}) {
  const path = smooth ? roundCorners(pts, w * CFG.ropeTex.bendR) : pts;
  const soft = upload('soft', softTextureCanvas(), false);
  // тень
  strip(soft, path, w * 1.55, 1e9, SHADOW, [w * 0.14, w * 0.45]);
  if (glow > 0) strip(soft, path, w * 2.3, 1e9, [glow, glow, glow, glow], [0, 0]);
  const tex = upload('rope' + color, ropeTextureCanvas(color), true);
  strip(tex, path, w, w * 2, [1, 1, 1, 1], [0, 0]);
}

// Кадр WebGL-слоя
export function renderGL(S, L, now) {
  if (!glReady()) return;
  const dpr = window.devicePixelRatio || 1;
  gl.uniform2f(loc.res, W, H);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  // фон и доска (готовые 2D-канвасы из render.js)
  quad(upload('bg', background(L.W, L.H), false), 0, 0, L.W, L.H);
  const B = board(L, S.level);
  quad(upload('board', B.c, false), B.x, B.y, B.w, B.h);
  // верёвки снизу вверх, петли — сразу поверх своей верёвки
  const ropes = [...S.level.ropes].sort((a, b) => a.z - b.z);
  for (const rope of ropes) {
    if (S.removed.has(rope.id)) continue;
    let pts = ropePixels(rope, L);
    let pegs = ropePegs(rope, L);
    const sh = S.shakes.get(rope.id);
    if (sh !== undefined) {
      const t = (now - sh) / CFG.shakeMs;
      if (t < 1) {
        const off = Math.sin(t * Math.PI * 6) * CFG.shakeAmp * (1 - t);
        pts = pts.map(([x, y]) => [x + off, y]);
        pegs = pegs.map(([x, y]) => [x + off, y]);
      } else S.shakes.delete(rope.id);
    }
    let glow = 0;
    const hl = S.highlights.get(rope.id);
    if (hl !== undefined) {
      const t = (now - hl) / CFG.highlightMs;
      if (t < 1) glow = 0.45 + 0.45 * Math.sin(t * Math.PI * 4);
      else S.highlights.delete(rope.id);
    }
    drawRopeGL(pts, rope.color, L.ropeW, { glow, smooth: false });
    const cap = capCanvas(rope.color, L.ropeW, dpr);
    const ct = upload('cap' + rope.color + ':' + L.ropeW.toFixed(2), cap.c, false);
    for (const [x, y] of pegs) quad(ct, x - cap.size / 2, y - cap.size / 2 + L.ropeW * 0.12, cap.size, cap.size);
  }
  // летящие верёвки
  for (const f of S.flyers) {
    if (f.ps.length < 2) continue;
    drawRopeGL(f.ps.map((p) => [p.x, p.y]), f.color, L.ropeW, { smooth: false });
  }
}
