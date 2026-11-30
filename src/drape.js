// Физика укладки: верёвки лежат на доске, верхние ложатся поверх нижних и плавно спускаются.
// Положение по доске (x, y) не меняется — правила и попадание пальцем совпадают с картинкой;
// считается только высота z каждой точки. Чистая логика, без DOM.
import { CFG } from './config.js';

// Перекладка ломаной на равные шаги
export function resample(path, step) {
  const out = [path[0].slice()];
  let carry = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i];
    const [bx, by] = path[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-9) continue;
    let d = step - carry;
    while (d <= len) {
      const t = d / len;
      out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
      d += step;
    }
    carry = len - (d - step);
  }
  const last = path[path.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > step * 0.3) out.push(last.slice());
  else out[out.length - 1] = last.slice();
  return out;
}

// paths: Map(id → ломаная [x, y] в пикселях), order: id снизу вверх, crossings: Map(id → [id]), r — радиус верёвки.
// Возвращает Map(id → [[x, y, z], …]); z — высота центра трубки над доской.
export function drape(paths, order, crossings, r) {
  const D = CFG.drape;
  const rank = new Map(order.map((id, i) => [id, i]));
  const nodes = new Map();
  for (const id of order) nodes.set(id, resample(paths.get(id), Math.max(1, r * D.step)).map(([x, y]) => [x, y, r]));
  // пары «верхняя — нижняя» среди пересекающихся: только они касаются друг друга
  const below = new Map(order.map((id) => [id, crossings.get(id).filter((o) => rank.get(o) < rank.get(id))]));
  const diam = 2 * r;
  for (let it = 0; it < D.iterations; it++) {
    for (const id of order) {
      const ns = nodes.get(id);
      // тяжесть: всё стремится лечь на доску
      for (const n of ns) n[2] = Math.max(r, n[2] - r * D.gravity);
      // опора на нижние верёвки: центр не ближе диаметра к их центру
      for (const oid of below.get(id)) {
        for (const n of ns) {
          for (const m of nodes.get(oid)) {
            const dxy = Math.hypot(n[0] - m[0], n[1] - m[1]);
            if (dxy >= diam) continue;
            const need = m[2] + Math.sqrt(diam * diam - dxy * dxy) * D.contact;
            if (n[2] < need) n[2] = need;
          }
        }
      }
      // жёсткость: плавный подъём и спуск вместо ступенек
      for (let k = 0; k < D.smooth; k++) {
        for (let i = 1; i < ns.length - 1; i++) {
          const avg = (ns[i - 1][2] + ns[i + 1][2]) / 2;
          if (avg > ns[i][2]) ns[i][2] += (avg - ns[i][2]) * D.stiffness;
        }
      }
    }
  }
  return nodes;
}
