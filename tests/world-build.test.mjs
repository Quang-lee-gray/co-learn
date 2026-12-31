// Sân robot chạy theo cấu tạo robot em lắp (bản 2.21.0-beta.29): World.setBuild(hồ sơ) — tốc độ từng bên, đi cong,
// quay vòng, đứng yên khi không có động cơ kéo bánh, mắt ở chỗ gắn thật, báo lỗi khi thiếu thiết bị.
import { readFileSync } from 'node:fs';
import { test, eq, near, ok, run } from './lib/assert.mjs';
import { normalizeField } from '../src/engine/field.js';
import { Runner } from '../src/runtime/runner.js';

const grid = normalizeField(JSON.parse(readFileSync(new URL('../src/data/fields/grid.json', import.meta.url), 'utf8')));
const P = (o) => ({ kL: 1, kR: 1, drive: 'both', eye: null, bumper: false, ledBumper: false, claw: false, shape: [], ...o });

function runWith(src, profile, maxTicks = 60 * 60) {
  const r = new Runner(grid, {});
  r.world.setBuild(profile);
  const state = r.runHeadless(src, maxTicks);
  return { r, w: r.world, state };
}

test('không hồ sơ: đi 50 cm như cũ (robot chuẩn)', () => {
  const { w, state } = runWith('robot.forward(50)', null);
  eq(state, 'done');
  eq([w.robot.x, w.robot.y, w.robot.heading], [100, 150, 0]);
  eq(w.build, null);
});

test('hồ sơ kL = kR = 0,5: đi 50 cm vẫn tới nơi nhưng mất gấp đôi số nhịp', () => {
  const std = runWith('robot.forward(50)', null).w.tick;
  const { w, state } = runWith('robot.forward(50)', P({ kL: 0.5, kR: 0.5 }));
  eq(state, 'done');
  near(w.robot.y, 150, 1e-6);
  near(w.tick, (std - 1) * 2 + 1, 2);
});

test('kL = 1, kR = 0,5: đi 50 cm thì hướng lệch sang phải (bên chậm), lệnh vẫn kết thúc', () => {
  const { w, state } = runWith('robot.forward(50)', P({ kL: 1, kR: 0.5 }));
  eq(state, 'done');
  ok(w.robot.heading > 20 && w.robot.heading < 180, 'hướng ' + w.robot.heading);
  ok(w.robot.x > 100, 'lệch sang phải: x = ' + w.robot.x);
  near(w.robot.distanceTravelled, 50, 0.5);
});

test('chỉ bên trái (kR = 0): lái liên tục thì robot đi vòng tròn, quay 90° vẫn xong', () => {
  const r = new Runner(grid, {});
  r.world.setBuild(P({ kR: 0, drive: 'left' }));
  r.world.cmdDrive(100);
  const h = [];
  for (let i = 0; i < 240; i++) { r.world.step(); if (i % 60 === 59) h.push(Math.round(r.world.robot.heading)); }
  ok(new Set(h).size >= 3, 'hướng đổi liên tục: ' + h.join(','));
  ok(Math.hypot(r.world.robot.x - 100, r.world.robot.y - 100) < 40, 'đi quanh chỗ cũ');
  const t = runWith('robot.turn_right(90)', P({ kR: 0, drive: 'left' }));
  eq(t.state, 'done');
  near(t.w.robot.heading, 90, 1e-6);
});

test('drive none: lệnh đi kết thúc ngay, robot đứng yên, có sự kiện no_drive', () => {
  const { w, state } = runWith('robot.forward(50)\nrobot.turn_right(90)', P({ kL: 0, kR: 0, drive: 'none' }));
  eq(state, 'done');
  eq([w.robot.x, w.robot.y, w.robot.heading], [100, 100, 0]);
  ok(w.tick < 10, 'xong ngay: ' + w.tick);
  ok(w.events.some((e) => e.type === 'no_drive'));
});

test('cảm biến màu ở hông phải: sensorPoint lệch phải so với tâm', () => {
  const r = new Runner(grid, {});
  r.world.setBuild(P({ eye: { fwd: 2, side: 6 } }));
  const [x, y] = r.world.sensorPoint();
  near(x, r.world.robot.x + 6, 1e-9);
  near(y, r.world.robot.y + 2, 1e-9);
  r.world.setBuild(null);
  const [x2, y2] = r.world.sensorPoint();
  eq([x2, y2], [r.world.robot.x, r.world.robot.y + 8]);
});

test('robotApi: thiếu cảm biến màu / tay kẹp thì báo lỗi dễ hiểu', () => {
  const a = runWith('robot.eye_brightness()', P({}));
  eq(a.state, 'error');
  eq(a.r.error.code, 'robot_no_device');
  eq(a.r.error.params.device, 'eye');
  const b = runWith('robot.energize("boost")', P({}));
  eq([b.state, b.r.error.params.device], ['error', 'claw']);
  const c = runWith('robot.bumper_pressed()', P({ ledBumper: true }));
  eq(c.state, 'done', 'LED Bumper cũng là nút bấm');
  eq(runWith('robot.eye_brightness()', null).state, 'done', 'robot chuẩn có đủ thiết bị');
});

await run('Xưởng VEX IQ: sân chạy theo cấu tạo');
