// Mẫu robot sẵn của xưởng VEX IQ (bản 2.21.0-beta.30): dựng bằng planFloor / planAttach như em lắp trên bàn, có các
// bước lắp (mỗi bước = 1 chi tiết chính + chốt / trục của nó). "Robot chuẩn" cũng là hình robot trong bài tập.
// Tấm 6×12: lỗ (ix, iy) = iy * 6 + ix, iy = 0 là mũi robot (phía −y). Thuần.
import { CATALOG } from './parts.js';
import { planAttach } from './assembly.js';
import { makeBuilder, attachFacing, addIdler } from './builder.js';

export const TEMPLATE_IDS = ['std', 'drive', 'lift', 'track'];
const NAMES = {
  std: { vi: 'Robot chuẩn', en: 'Standard robot' },
  drive: { vi: 'Khung xe 2 bánh', en: 'Drive base' },
  lift: { vi: 'Xe có tay nâng', en: 'Lift robot' },
  track: { vi: 'Xe bánh xích', en: 'Tracked robot' },
};
export const templateName = (id, lang = 'vi') => (NAMES[id] ? NAMES[id][lang === 'en' ? 'en' : 'vi'] : id);

const PW = 6;
const ph = (ix, iy) => iy * PW + ix;
const OUT = CATALOG.motor.holes.findIndex((h) => h.shape === 'square');

// khung xe: tấm, bộ não (lỗ đáy đầu tiên ở lỗ brainAt), 2 động cơ nằm nghiêng ở nửa sau, trục ra hướng ra hai bên, bánh vừa
function driveBase(b, step, brainAt, roller = 'wheelM') {
  const plate = b.floor('plate6x12');
  step(plate);
  const pinUnder = (hole) => b.attach('pin1', plate, hole, { side: -1 });
  const brain = b.attach('brain', plate, brainAt, { anchor: 0 });
  step(brain, pinUnder(brainAt));
  const back = [];
  for (let iy = 8; iy < 12; iy++) for (let ix = 0; ix < PW; ix++) back.push(ph(ix, iy));
  const room = (parts, id) => planAttach(parts, roller, { partId: id, hole: OUT }, {}).ok;
  const motors = {}, wheels = {};
  for (const [side, dir] of [['L', -1], ['R', 1]]) {
    const m = attachFacing(b, 'motor', plate, 0, [0, -1, 0], [dir, 0, 0], back, room);
    step(m.id, pinUnder(m.hole));
    motors[side] = m.id;
  }
  const axles = {};
  for (const side of ['L', 'R']) {
    wheels[side] = b.attach(roller, motors[side], OUT);
    axles[side] = b.attach('axle4', motors[side], OUT);
    step(wheels[side], axles[side]);
  }
  return { plate, brain, motors, wheels, axles, pinUnder };
}

function build(id) {
  const b = makeBuilder('p');
  const steps = [];
  const step = (...ids) => steps.push(ids);
  const wires = {};
  const chains = [];
  if (id === 'track') {
    // xe bánh xích: trục ra động cơ mang nhông 24; nhông 24 dẫn hướng phía trước trên giá (dầm 1×2 + khối nối góc); bánh xích nối hai nhông
    const d = driveBase(b, step, ph(1, 1), 'sprocket24');
    wires[d.motors.L] = 1; wires[d.motors.R] = 6;
    for (const [side, ix] of [['L', 0], ['R', PW - 1]]) {
      const idl = addIdler(b, d.plate, d.wheels[side], d.axles[side], Array.from({ length: 12 }, (_, i) => ph(ix, 11 - i)));
      step(idl.beam);
      step(idl.corner, idl.pin);
      step(idl.spr, idl.axle);
      chains.push({ a: d.wheels[side], b: idl.spr, kind: 'tread' });
    }
  } else if (id === 'drive') {
    const d = driveBase(b, step, ph(1, 1));
    wires[d.motors.L] = 1; wires[d.motors.R] = 6;
  } else if (id === 'lift') {
    // bộ não lùi 1 hàng; động cơ tay nâng nằm ở góc trước bên trái, trục ra hướng sang trái, dầm 1×8 dựng đứng làm cánh tay
    const d = driveBase(b, step, ph(1, 2));
    wires[d.motors.L] = 1; wires[d.motors.R] = 6;
    const arm = b.attach('motor', d.plate, ph(0, 0), { anchor: 0, spin: 0, side: 1 });
    step(arm, d.pinUnder(ph(0, 0)));
    wires[arm] = 4;
    const beam = b.attach('beam1x8', arm, OUT, { anchor: 0, spin: 0 });
    step(beam, b.attach('axle2', arm, OUT));
  } else {
    // Robot chuẩn: bộ não lùi 1 hàng để mũi có Touch LED, nút đệm, cảm biến màu (mặt dưới)
    const d = driveBase(b, step, ph(1, 2));
    wires[d.motors.L] = 1; wires[d.motors.R] = 6;
    const led = b.attach('touchled', d.plate, ph(0, 0), { anchor: 0 });
    step(led, d.pinUnder(ph(0, 0)));
    wires[led] = 2;
    const bump = b.attach('bumper', d.plate, ph(2, 0), { anchor: 0 });
    step(bump, d.pinUnder(ph(2, 0)));
    wires[bump] = 8;
    const eye = b.attach('optical', d.plate, ph(5, 0), { anchor: 0, side: -1 });
    step(eye, b.attach('pin1', d.plate, ph(5, 0), { side: 1 }));
    wires[eye] = 3;
  }
  return { parts: b.parts, wires, chains, steps };
}

const cache = new Map();
export function buildTemplate(id) {
  if (!NAMES[id]) throw new Error('không có mẫu ' + id);
  if (!cache.has(id)) cache.set(id, JSON.stringify(build(id)));
  return JSON.parse(cache.get(id));
}
