// Robot mẫu cho kiểm thử xưởng VEX IQ tự do — dựng bằng planFloor / planAttach như em lắp trên bàn.
// driveBot(): tấm 6×12 trên bàn; bộ não ở nửa trước; 2 động cơ nằm nghiêng ở nửa sau, trục ra hướng ra hai bên;
// mỗi động cơ / bộ não ghim vào tấm bằng chốt cắm từ mặt dưới tấm; trục 4 + bánh xe ở trục ra.
// gears: true — bên phải: trục ra → bánh răng 12 răng, ăn khớp bánh răng 36 răng trên trục thứ hai (lùi 2 lỗ về sau) → bánh xe.
import { CATALOG } from '../../src/robot/parts.js';
import { planAttach, worldHoles } from '../../src/robot/assembly.js';
import { makeBuilder, attachFacing } from '../../src/robot/builder.js';
export { makeBuilder };

const PW = 6; // tấm 6×12: lỗ (ix, iy) = iy * 6 + ix
const plateHole = (ix, iy) => iy * PW + ix;

export function driveBot({ wheel = 'wheelM', gears = false } = {}) {
  const b = makeBuilder();
  const plate = b.floor('plate6x12');
  const pinUnder = (hole) => b.attach('pin1', plate, hole, { side: -1 });
  // bộ não: lỗ đáy úp xuống tấm, nửa trước
  const brain = b.attach('brain', plate, plateHole(1, 1), { anchor: 0 });
  pinUnder(plateHole(1, 1));
  // động cơ nằm nghiêng (mặt -x úp xuống), trục ra (−y cục bộ) hướng ra trái / phải; nửa sau tấm
  const back = [];
  for (let iy = 7; iy < 12; iy++) for (let ix = 0; ix < PW; ix++) back.push(plateHole(ix, iy));
  const OUT = CATALOG.motor.holes.findIndex((h) => h.shape === 'square');
  // chỗ đặt động cơ phải còn chỗ cho thứ gắn ở trục ra (bánh xe hoặc bánh răng 12 + bánh răng 36 + bánh xe)
  const room = (type) => (parts, id) => planAttach(parts, type, { partId: id, hole: OUT }, {}).ok;
  const out = (worldOut, type) => attachFacing(b, 'motor', plate, 0, [0, -1, 0], worldOut, back, room(type));
  const mL = out([-1, 0, 0], wheel);
  pinUnder(mL.hole);
  const mR = out([1, 0, 0], gears ? 'gear12' : wheel);
  pinUnder(mR.hole);
  const wheelL = b.attach(wheel, mL.id, OUT);
  b.attach('axle4', mL.id, OUT);
  let wheelR, gear12, gear36;
  if (!gears) {
    wheelR = b.attach(wheel, mR.id, OUT);
    b.attach('axle4', mR.id, OUT);
  } else {
    gear12 = b.attach('gear12', mR.id, OUT);
    b.attach('axle4', mR.id, OUT);
    // bánh răng 36 trên trục thứ hai, lùi 2 lỗ về sau (khoảng cách tâm (12 + 36) / 24 = 2)
    const g = b.parts.find((p) => p.id === gear12);
    gear36 = b.put({ type: 'gear36', pos: [g.pos[0], g.pos[1] + 2, g.pos[2]], rot: g.rot });
    const ax = b.parts.find((p) => p.type === 'axle4' && p.id === b.parts[b.parts.length - 2].id);
    b.put({ type: 'axle4', pos: [ax.pos[0], ax.pos[1] + 2, ax.pos[2]], rot: ax.rot });
    wheelR = b.attach(wheel, gear36, 0, { side: worldHoles(b.parts.find((p) => p.id === gear36))[0].axis[0] > 0 ? 1 : -1 });
  }
  return { parts: b.parts, ids: { brain, plate, motorL: mL.id, motorR: mR.id, wheelL, wheelR, gear12, gear36 } };
}
