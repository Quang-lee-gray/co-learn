// Xưởng VEX IQ tự do – hồ sơ chạy thử: đổi cấu tạo robot em lắp thành con số cho sân mô phỏng.
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { driveBot } from './lib/robotFixtures.mjs';
import { buildProfile, profileOf, STD_SPEED, UNIT_CM } from '../src/robot/profile.js';
import { CATALOG } from '../src/robot/parts.js';
import { isFastener, planAttach } from '../src/robot/assembly.js';

function attachAny(parts, type, partId) {
  const n = CATALOG[parts.find((p) => p.id === partId).type].holes.length;
  for (let h = 0; h < n; h++) {
    const r = planAttach(parts, type, { partId, hole: h }, {});
    if (r.ok) { const id = type + h; parts.push({ id, ...r.part, color: CATALOG[type].color }); return id; }
  }
  throw new Error('không gắn được ' + type);
}

test('robot mẫu cắm dây đủ: kL = kR = 1, drive both, chưa có cảm biến màu', () => {
  eq([STD_SPEED, UNIT_CM], [40, 1.27]);
  const { parts, ids } = driveBot();
  const p = buildProfile({ parts, wires: { [ids.motorL]: 1, [ids.motorR]: 6 } });
  eq([p.kL, p.kR, p.drive], [1, 1, 'both']);
  eq([p.eye, p.bumper, p.ledBumper, p.claw], [null, false, false, false]);
});

test('bánh răng 12 → 36 bên phải: kR ≈ 0,33, kL = 1', () => {
  const { parts, ids } = driveBot({ gears: true });
  const p = buildProfile({ parts, wires: { [ids.motorL]: 1, [ids.motorR]: 6 } });
  eq(p.kL, 1);
  near(p.kR, 13.3 / 40, 0.01);
  eq(p.drive, 'both');
});

test('chưa cắm dây động cơ phải → drive left, kR = 0; không cắm gì → none', () => {
  const { parts, ids } = driveBot();
  const p = buildProfile({ parts, wires: { [ids.motorL]: 1 } });
  eq([p.drive, p.kL, p.kR], ['left', 1, 0]);
  const q = buildProfile({ parts, wires: {} });
  eq([q.drive, q.kL, q.kR], ['none', 0, 0]);
});

test('cảm biến màu gắn ở mũi tấm: eye.fwd > 0 và gần giữa; Touch LED cắm dây → ledBumper', () => {
  const { parts, ids } = driveBot();
  const ps = parts.map((x) => ({ ...x }));
  const eye = attachAny(ps, 'optical', ids.plate);
  const led = attachAny(ps, 'touchled', ids.plate);
  const p = buildProfile({ parts: ps, wires: { [ids.motorL]: 1, [ids.motorR]: 2, [eye]: 3, [led]: 4 } });
  ok(p.eye && p.eye.fwd > 3, JSON.stringify(p.eye));
  ok(Math.abs(p.eye.side) < 5, JSON.stringify(p.eye));
  eq([p.ledBumper, p.bumper], [true, false]);
  eq(buildProfile({ parts: ps, wires: { [ids.motorL]: 1, [ids.motorR]: 2 } }).eye, null, 'chưa cắm dây thì không có mắt');
});

test('shape: mỗi chi tiết thân một hộp, toạ độ quanh 0, bánh xe round', () => {
  const { parts, ids } = driveBot();
  const p = buildProfile({ parts, wires: {} });
  eq(p.shape.length, parts.filter((x) => !isFastener(x)).length);
  const xs = p.shape.map((s) => s.x), ys = p.shape.map((s) => s.y);
  near((Math.min(...xs) + Math.max(...xs)) / 2, 0, 1);
  near((Math.min(...ys) + Math.max(...ys)) / 2, 0, 3);
  const wheel = p.shape.find((s) => s.id === ids.wheelL);
  ok(wheel.round && wheel.x < 0, JSON.stringify(wheel));
  ok(p.shape.every((s) => /^#[0-9A-F]{6}$/i.test(s.color) && s.w > 0 && s.l > 0 && s.h > 0));
  const brain = p.shape.find((s) => s.id === ids.brain);
  ok(brain.y > 0, 'bộ não ở nửa trước (y trước là dương): ' + brain.y);
});

test('profileOf: robot trong kho → hồ sơ; không có / trống → null', () => {
  const { parts, ids } = driveBot();
  const g = { v: 2, robots: [{ id: 'r1', name: 'A', parts, wires: { [ids.motorL]: 1, [ids.motorR]: 2 }, updatedAt: 1 }, { id: 'r2', name: 'B', parts: [], wires: {}, updatedAt: 1 }], active: 'r1' };
  eq(profileOf(g, 'r1').drive, 'both');
  eq(profileOf(g, 'r2'), null);
  eq(profileOf(g, 'zz'), null);
  eq(profileOf(null, 'r1'), null);
});

await run('Xưởng VEX IQ: hồ sơ chạy thử');
