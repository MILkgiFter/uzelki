// Катушки и буфер. Чистая логика, без DOM.
// Катушка вмещает SPOOL_CAP верёвок одного цвета. Активных катушек — slots штук,
// остальные ждут в очереди. Верёвка без подходящей катушки ложится в буфер.
export const SPOOL_CAP = 3;

function nextSpool(b) {
  if (b.qi >= b.queue.length) return null;
  return { id: b.nextId++, color: b.queue[b.qi++], reserved: 0, filled: 0, full: false };
}

// cap — сколько верёвок на катушку (на первых уровнях 1, чтобы верёвки были разных цветов)
export function createBank(queue, slots, bufferCap, cap = SPOOL_CAP) {
  const b = { queue: [...queue], qi: 0, slots: [], buffer: Array(bufferCap).fill(null), nextId: 0, cap };
  for (let i = 0; i < slots; i++) b.slots.push(nextSpool(b));
  return b;
}

export function cloneBank(b) {
  return {
    queue: b.queue,
    qi: b.qi,
    cap: b.cap,
    nextId: b.nextId,
    slots: b.slots.map((s) => (s ? { ...s } : null)),
    buffer: b.buffer.map((x) => (x ? { ...x } : null)),
  };
}

function openSlot(b, color) {
  return b.slots.findIndex((s) => s && !s.full && s.color === color && s.reserved < (b.cap ?? SPOOL_CAP));
}

export function canPlace(b, color) {
  return openSlot(b, color) >= 0 || b.buffer.some((x) => x === null);
}

// Решает, куда полетит снятая верёвка, и бронирует место. null — места нет.
export function reserve(b, color) {
  const si = openSlot(b, color);
  if (si >= 0) {
    b.slots[si].reserved++;
    return { to: 'spool', slot: si, spoolId: b.slots[si].id };
  }
  const bi = b.buffer.findIndex((x) => x === null);
  if (bi >= 0) {
    b.buffer[bi] = { color, arrived: false };
    return { to: 'buffer', index: bi };
  }
  return null;
}

// Верёвка долетела до катушки. true — катушка заполнилась.
export function arriveSpool(b, slot) {
  const s = b.slots[slot];
  s.filled++;
  if (s.filled >= (b.cap ?? SPOOL_CAP)) s.full = true;
  return s.full;
}

// Забрать из буфера всё, что подходит к активным катушкам
function pullFromBuffer(b) {
  const moves = [];
  for (let i = 0; i < b.buffer.length; i++) {
    const it = b.buffer[i];
    if (!it || !it.arrived) continue;
    const si = openSlot(b, it.color);
    if (si >= 0) {
      b.slots[si].reserved++;
      b.buffer[i] = null;
      moves.push({ from: i, slot: si, spoolId: b.slots[si].id, color: it.color });
    }
  }
  return moves;
}

// Полная катушка уехала, на её место встаёт следующая из очереди
export function advance(b, slot) {
  b.slots[slot] = nextSpool(b);
  return pullFromBuffer(b);
}

export function arriveBuffer(b, index) {
  b.buffer[index].arrived = true;
  return pullFromBuffer(b);
}

export function bankDone(b) {
  return b.qi >= b.queue.length && b.slots.every((s) => s === null) && b.buffer.every((x) => x === null);
}

// Мгновенная версия для солвера: всё долетает сразу
function settleSpool(b, slot) {
  if (arriveSpool(b, slot)) {
    for (const m of advance(b, slot)) settleSpool(b, m.slot);
  }
}

export function placeInstant(b, color) {
  const r = reserve(b, color);
  if (!r) return false;
  if (r.to === 'spool') settleSpool(b, r.slot);
  else for (const m of arriveBuffer(b, r.index)) settleSpool(b, m.slot);
  return true;
}
