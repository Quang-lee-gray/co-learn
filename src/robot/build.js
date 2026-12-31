// Xưởng lắp ráp robot ảo (bản 2.21.0-beta.15) — lắp bằng linh kiện cơ khí kiểu VEX IQ (thanh dầm, tấm, chốt nối,
// cột chống, trục, bánh xe, động cơ, bộ não, cảm biến) trên lưới lỗ bước 12,7 mm, theo hướng dẫn từng bước như sách lắp:
// mỗi bước hiện hình mờ đúng chỗ cần lắp; chọn đúng linh kiện rồi bấm vào hình mờ (ở góc nhìn 3D hoặc bản vẽ 2D).
// Sau phần cơ khí là nối dây thiết bị vào cổng 1–12 của bộ não. Robot lắp xong dùng cho sân tự do (cỡ bánh -> tốc độ)
// và cho nút "VEX IQ" (cổng, cỡ bánh). Thiết kế robot và hình vẽ linh kiện là của Cố Learn (không sao chép tài liệu hãng).
// Đơn vị: 1 = một bước lỗ (12,7 mm). Trục: x sang phải, y về phía sau (y âm = phía trước robot), z hướng lên.
// rot: 0 = chiều dài theo y, 90 = chiều dài theo x.

export const PITCH_MM = 12.7;

// linh kiện: kích thước khi rot = 0 (w theo x, l theo y, h theo z); wire: nối dây vào bộ não
export const PARTS = {
  beam15: { w: 1, l: 15, h: 0.5, color: '#ADB5BD' },
  beam11: { w: 1, l: 11, h: 0.5, color: '#ADB5BD' },
  pin: { w: 0.5, l: 0.5, h: 1, color: '#F2C94C' },
  plate11x15: { w: 11, l: 15, h: 0.25, color: '#CED4DA' },
  plate6x8: { w: 6, l: 8, h: 0.25, color: '#DEE2E6' },
  standoff: { w: 0.6, l: 0.6, h: 2, color: '#868E96' },
  motor: { w: 2, l: 2.5, h: 2, color: '#343A40', wire: true },
  axle: { w: 0.25, l: 3, h: 0.25, color: '#C9CED6' },
  wheelS: { w: 1, l: 4, h: 4, color: '#212529', travel: 160 },
  wheelM: { w: 1, l: 5, h: 5, color: '#212529', travel: 200 },
  wheelL: { w: 1, l: 6.3, h: 6.3, color: '#212529', travel: 250 },
  caster: { w: 1.2, l: 1.2, h: 1.2, color: '#868E96' },
  brain: { w: 4, l: 6, h: 1.5, color: '#F1F3F5', wire: false },
  optical: { w: 1.6, l: 1.2, h: 0.6, color: '#7048E8', wire: true },
  bumper: { w: 3, l: 1, h: 1.2, color: '#E03131', wire: true },
  touchled: { w: 2, l: 2, h: 1, color: '#F59F00', wire: true },
  claw: { w: 3, l: 3, h: 1.4, color: '#495057', wire: true },
};
export const PART_ORDER = ['beam15', 'beam11', 'pin', 'plate11x15', 'standoff', 'plate6x8', 'motor', 'axle', 'wheelS', 'wheelM', 'wheelL', 'caster', 'brain', 'optical', 'bumper', 'touchled', 'claw'];
export const isWheel = (p) => p === 'wheelS' || p === 'wheelM' || p === 'wheelL';
export const PORTS = 12;

// toạ độ = tâm của linh kiện
const Z_BEAM = 0.25, Z_CROSS = 0.75, Z_PLATE = 1.125, Z_MOTOR = 2.25, Z_STAND = 2.25, Z_TOP = 3.375, Z_BRAIN = 4.25;
// Các bước lắp "Robot Cố Learn IQ". place: { part, items: [{ id?, x, y, z, rot }] } — bước có nhiều chi tiết giống nhau
// lắp cùng lúc; part 'wheel' = em chọn cỡ bánh (nhỏ / vừa / lớn). wire: { device, port } — device là id của một chi tiết.
export const GUIDE = [
  { kind: 'place', part: 'beam15', items: [{ x: -5, y: 0, z: Z_BEAM, rot: 0 }, { x: 5, y: 0, z: Z_BEAM, rot: 0 }] },
  { kind: 'place', part: 'beam11', items: [{ x: 0, y: -7, z: Z_CROSS, rot: 90 }, { x: 0, y: 7, z: Z_CROSS, rot: 90 }] },
  { kind: 'place', part: 'pin', items: [{ x: -5, y: -7, z: 0.5 }, { x: 5, y: -7, z: 0.5 }, { x: -5, y: 7, z: 0.5 }, { x: 5, y: 7, z: 0.5 }] },
  { kind: 'place', part: 'plate11x15', items: [{ x: 0, y: 0, z: Z_PLATE, rot: 0 }] },
  { kind: 'place', part: 'motor', items: [{ id: 'motorL', x: -3.5, y: 1.5, z: Z_MOTOR, rot: 0 }, { id: 'motorR', x: 3.5, y: 1.5, z: Z_MOTOR, rot: 0 }] },
  { kind: 'place', part: 'axle', items: [{ x: -6, y: 1.5, z: Z_MOTOR, rot: 90 }, { x: 6, y: 1.5, z: Z_MOTOR, rot: 90 }] },
  { kind: 'place', part: 'wheel', items: [{ x: -7.2, y: 1.5, z: 0, rot: 0 }, { x: 7.2, y: 1.5, z: 0, rot: 0 }] },   // bánh đứng dọc: dày theo x (trục), đường kính theo y
  { kind: 'place', part: 'caster', items: [{ x: 0, y: 6.2, z: 0.6 }] },
  { kind: 'place', part: 'standoff', items: [{ x: -2.5, y: -3.5, z: Z_STAND }, { x: 2.5, y: -3.5, z: Z_STAND }, { x: -2.5, y: 3.5, z: Z_STAND }, { x: 2.5, y: 3.5, z: Z_STAND }] },
  { kind: 'place', part: 'plate6x8', items: [{ x: 0, y: 0, z: Z_TOP, rot: 0 }] },
  { kind: 'place', part: 'brain', items: [{ id: 'brain', x: 0, y: -0.5, z: Z_BRAIN, rot: 0 }] },
  { kind: 'place', part: 'optical', items: [{ id: 'optical', x: 0, y: -6, z: 0.55, rot: 0 }] },
  { kind: 'place', part: 'bumper', items: [{ id: 'bumper', x: -3, y: -8, z: 1.4, rot: 0 }] },
  { kind: 'place', part: 'touchled', items: [{ id: 'touchled', x: 0, y: 4.6, z: Z_TOP + 0.6, rot: 0 }] },
  { kind: 'place', part: 'claw', items: [{ id: 'claw', x: 3, y: -9, z: 1.6, rot: 0 }] },
  { kind: 'wire', device: 'motorL', port: 1 },
  { kind: 'wire', device: 'motorR', port: 6 },
  { kind: 'wire', device: 'optical', port: 3 },
  { kind: 'wire', device: 'touchled', port: 2 },
  { kind: 'wire', device: 'bumper', port: 8 },
  { kind: 'wire', device: 'claw', port: 4 },
];
export const DEVICES = ['motorL', 'motorR', 'optical', 'touchled', 'bumper', 'claw'];

export function emptyBuild() { return { step: 0, wheel: null, wires: {}, done: false, updatedAt: 0 }; }

export function normalizeBuild(b) {
  const out = emptyBuild();
  if (b && typeof b === 'object' && b.v === 2) b = b.guide; // kho robot v2 (xưởng tự do): phần lắp theo hướng dẫn
  if (!b || typeof b !== 'object') return out;
  out.step = Math.max(0, Math.min(GUIDE.length, Math.floor(Number(b.step) || 0)));
  const wheelStep = GUIDE.findIndex((s) => s.part === 'wheel');
  out.wheel = isWheel(b.wheel) && out.step > wheelStep ? b.wheel : null;
  if (out.step > wheelStep && !out.wheel) out.wheel = 'wheelM';
  // dây: chỉ những bước nối dây đã làm
  for (let i = 0; i < out.step; i++) {
    const s = GUIDE[i];
    if (s.kind === 'wire') out.wires[s.device] = s.port;
  }
  out.done = out.step >= GUIDE.length;
  out.updatedAt = Number(b.updatedAt) || 0;
  return out;
}

// bản sửa sau cùng thắng (lắp trên hai máy)
export function mergeBuild(a, b) {
  const x = normalizeBuild(a), y = normalizeBuild(b);
  return y.updatedAt > x.updatedAt ? y : x;
}

// Thử làm bước hiện tại. action: { kind: 'place', part } (bấm vào hình mờ khi đang chọn linh kiện part)
// hoặc { kind: 'wire', device, port }. -> { ok, reason, build }
export function tryStep(build, action, now = Date.now()) {
  const b = normalizeBuild(build);
  const step = GUIDE[b.step];
  if (!step) return { ok: false, reason: 'finished', build: b };
  if (action.kind !== step.kind) return { ok: false, reason: step.kind === 'wire' ? 'needWire' : 'needPlace', build: b };
  if (step.kind === 'place') {
    if (!PARTS[action.part]) return { ok: false, reason: 'badPart', build: b };
    const want = step.part === 'wheel' ? isWheel(action.part) : action.part === step.part;
    if (!want) return { ok: false, reason: 'wrongPart', build: b };
    if (step.part === 'wheel') b.wheel = action.part;
  } else {
    if (action.device !== step.device) return { ok: false, reason: 'wrongDevice', build: b };
    const port = Number(action.port);
    if (port !== step.port) {
      const taken = Object.values(b.wires).includes(port);
      return { ok: false, reason: taken ? 'portTaken' : 'wrongPort', build: b };
    }
    b.wires[step.device] = port;
  }
  b.step++;
  b.done = b.step >= GUIDE.length;
  b.updatedAt = now;
  return { ok: true, reason: b.done ? 'done' : 'next', build: b };
}

// kích thước thật của một chi tiết (đã xoay); bánh xe: tâm ở độ cao bằng bán kính
export function itemBox(part, it) {
  const p = PARTS[part];
  const w = it.rot === 90 ? p.l : p.w, l = it.rot === 90 ? p.w : p.l;
  const z = isWheel(part) ? p.h / 2 : it.z;
  return { x: it.x, y: it.y, z, w, l, h: p.h };
}

function itemsOf(stepIndex, wheel, kind) {
  const s = GUIDE[stepIndex];
  const part = s.part === 'wheel' ? (wheel || 'wheelM') : s.part;
  return s.items.map((it, i) => ({ ...it, part, step: stepIndex, index: i, kind, box: itemBox(part, it) }));
}

// các chi tiết đã lắp (để vẽ)
export function placedItems(build) {
  const b = normalizeBuild(build);
  const out = [];
  for (let i = 0; i < b.step; i++) if (GUIDE[i].kind === 'place') out.push(...itemsOf(i, b.wheel, 'placed'));
  return out;
}

// hình mờ của bước hiện tại (rỗng nếu bước nối dây / đã xong). wheel: cỡ bánh đang chọn để xem trước
export function ghostItems(build, previewPart) {
  const b = normalizeBuild(build);
  const s = GUIDE[b.step];
  if (!s || s.kind !== 'place') return [];
  return itemsOf(b.step, s.part === 'wheel' && isWheel(previewPart) ? previewPart : null, 'ghost');
}

// vị trí (tâm) của một thiết bị / của cổng trên bộ não — để vẽ dây
export function deviceItem(id) {
  for (let i = 0; i < GUIDE.length; i++) {
    const s = GUIDE[i];
    if (s.kind !== 'place') continue;
    const it = s.items.find((x) => x.id === id);
    if (it) return { ...it, part: s.part, box: itemBox(s.part, it) };
  }
  return null;
}
// cổng 1–6 cạnh trái bộ não (trước ra sau), 7–12 cạnh phải
export function portPos(n) {
  const br = deviceItem('brain');
  const left = n <= 6;
  const i = (left ? n : n - 6) - 1;
  const bx = br.box;
  return { x: bx.x + (left ? -bx.w / 2 : bx.w / 2), y: bx.y - bx.l / 2 + 0.7 + i * ((bx.l - 1.4) / 5), z: bx.z };
}

// cỡ bánh xe (chu vi lăn, mm) của robot đã lắp
export function wheelTravel(build) {
  const b = normalizeBuild(build);
  return b.wheel ? PARTS[b.wheel].travel : 200;
}

// Ảnh hưởng lên robot mô phỏng: bánh to đi nhanh hơn (động cơ quay cùng tốc độ)
export function simEffects(build) {
  const b = normalizeBuild(build);
  if (!b.done) return null;
  return { speedK: wheelTravel(b) / 200 };
}

// cổng cho nút "VEX IQ" (khoá theo IQ_PORT_KEYS) từ robot đã lắp
export function iqPortsOf(build) {
  const b = normalizeBuild(build);
  if (!b.done) return null;
  const w = b.wires;
  return { left: w.motorL, right: w.motorR, optical: w.optical, touchled: w.touchled, bumper: w.bumper, claw: w.claw };
}
