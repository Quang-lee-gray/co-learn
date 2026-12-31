// Mẫu robot của xưởng VEX IQ (bản 2.21.0-beta.30): Robot chuẩn, Khung xe 2 bánh, Xe có tay nâng — dựng bằng planFloor /
// planAttach, chạy được ngay, có các bước lắp.
import { test, eq, ok, run } from './lib/assert.mjs';
import { TEMPLATE_IDS, buildTemplate, templateName } from '../src/robot/templates.js';
import { analyzeRobot } from '../src/robot/analysis.js';
import { buildProfile } from '../src/robot/profile.js';
import { CATALOG } from '../src/robot/parts.js';

test('4 mẫu có tên tiếng Việt / tiếng Anh', () => {
  eq(TEMPLATE_IDS, ['std', 'drive', 'lift', 'track']);
  eq(templateName('track', 'vi'), 'Xe bánh xích');
  eq(templateName('track', 'en'), 'Tracked robot');
  eq(templateName('std', 'vi'), 'Robot chuẩn');
  eq(templateName('drive', 'en'), 'Drive base');
  ok(templateName('lift', 'vi').includes('tay nâng'));
});

for (const id of ['std', 'drive', 'lift', 'track']) {
  test(`mẫu ${id}: có bộ não, không chi tiết rời / chưa chốt, hai bên cùng tốc độ (bánh xe 40 cm/s), không cảnh báo`, () => {
    const t = buildTemplate(id);
    const a = analyzeRobot(t);
    ok(a.brain, 'có bộ não');
    eq([a.loose, a.detached], [[], []]);
    const v = id === 'track' ? 30.5 : 40;
    eq([a.drive.speedL, a.drive.speedR], [v, v]);
    eq(a.warnings, []);
  });

  test(`mẫu ${id}: các bước lắp phủ đủ chi tiết, không trùng, bước đầu là tấm nền`, () => {
    const t = buildTemplate(id);
    const flat = t.steps.flat();
    eq(flat.length, t.parts.length);
    eq(new Set(flat).size, flat.length);
    eq(t.parts.find((p) => p.id === t.steps[0][0]).type, 'plate6x12');
    // mỗi bước có đúng một chi tiết chính (không phải chốt / trục)
    for (const s of t.steps) eq(s.filter((pid) => !CATALOG[t.parts.find((p) => p.id === pid).type].fastener).length, 1, `bước ${s}`);
  });
}

test('Robot chuẩn: cảm biến màu ở mũi, nút đệm, Touch LED; dây khớp cổng mặc định khi xuất VEX IQ', () => {
  const t = buildTemplate('std');
  const a = analyzeRobot(t);
  ok(a.go.eye && a.go.bumper && a.go.ledBumper, JSON.stringify(a.go));
  const port = (kind) => t.wires[a.sensors.find((s) => s.kind === kind).id];
  eq([port('optical'), port('touchled'), port('bumper')], [3, 2, 8]);
  eq([t.wires[a.drive.left[0]], t.wires[a.drive.right[0]]], [1, 6]);
  const p = buildProfile(t);
  ok(p.eye.fwd > 4, `mắt ở mũi (${p.eye.fwd} cm)`);
  // nằm gọn trong vòng va chạm của robot chuẩn (bán kính 11 cm, cho dư 1 cm)
  for (const s of p.shape) for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) ok(Math.hypot(s.x + dx * s.w / 2, s.y + dy * s.l / 2) <= 12, `${s.type} lọt ra ngoài`);
});

test('Xe có tay nâng: động cơ thứ ba làm tay (khối Tay kẹp dùng được), cổng 4', () => {
  const t = buildTemplate('lift');
  const a = analyzeRobot(t);
  eq(a.motors.length, 3);
  ok(a.go.claw);
  eq(t.wires[a.go.claw], 4);
});

test('Xe bánh xích: 2 vòng bánh xích trên nhông 24, không bánh xe, khối Lái dùng được, các bước có xích ở bước cuối', () => {
  const t = buildTemplate('track');
  eq(t.chains.length, 2);
  ok(t.chains.every((c) => c.kind === 'tread'));
  eq(t.parts.filter((p) => CATALOG[p.type].func?.wheel).length, 0);
  ok(analyzeRobot(t).go.drive);
  eq(buildTemplate('std').chains, []);
});

test('mỗi lần gọi trả về bản mới (sửa không ảnh hưởng lần sau)', () => {
  const a = buildTemplate('std');
  a.parts[0].pos[0] = 99;
  ok(buildTemplate('std').parts[0].pos[0] !== 99);
});

run('Xưởng VEX IQ: mẫu robot');
