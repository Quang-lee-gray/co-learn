// Kiểm thử xưởng lắp ráp robot ảo (bản 2.21.0-beta.15): lắp bằng linh kiện cơ khí kiểu VEX IQ theo hướng dẫn từng bước,
// kiểm tra lắp đúng / sai, chi tiết đã lắp / hình mờ để vẽ, lưu trong tiến độ (gộp hai máy), robot đã lắp ảnh hưởng tới
// mô phỏng (cỡ bánh xe) và cổng cho nút "VEX IQ". Chạy: node tests/build.test.mjs
import { test, eq, ok, run } from './lib/assert.mjs';
import {
  GUIDE, PARTS, DEVICES, emptyBuild, normalizeBuild, tryStep, wheelTravel, simEffects, iqPortsOf, placedItems, ghostItems, deviceItem, portPos, itemBox,
} from '../src/robot/build.js';
import { emptyProgress, normalizeProgress, mergeProgress } from '../src/lessons/progress.js';
import { normalizeField } from '../src/engine/field.js';
import { Runner } from '../src/runtime/runner.js';

function buildAll(wheel = 'wheelM') {
  let b = emptyBuild();
  for (const s of GUIDE) {
    const r = tryStep(b, s.kind === 'place' ? { kind: 'place', part: s.part === 'wheel' ? wheel : s.part } : { kind: 'wire', device: s.device, port: s.port }, 1000 + b.step);
    ok(r.ok, `bước ${b.step + 1}: ${r.reason}`);
    b = r.build;
  }
  return b;
}

test('mô hình lắp ráp: linh kiện có thật trong danh mục, thiết bị nào cũng được lắp trước khi nối dây, cổng 1–12 không trùng', () => {
  const placedIds = new Set();
  const ports = new Set();
  for (const s of GUIDE) {
    if (s.kind === 'place') {
      ok(s.part === 'wheel' || PARTS[s.part], s.part);
      ok(s.items.length >= 1);
      for (const it of s.items) if (it.id) placedIds.add(it.id);
    } else {
      ok(placedIds.has(s.device), 'nối dây trước khi lắp: ' + s.device);
      ok(s.port >= 1 && s.port <= 12 && !ports.has(s.port), 'cổng ' + s.port);
      ports.add(s.port);
    }
  }
  eq([...DEVICES].sort(), [...placedIds].filter((x) => x !== 'brain').sort());
  // chi tiết không xuyên xuống dưới mặt sàn
  for (const it of placedItems(buildAll())) ok(it.box.z - it.box.h / 2 >= -1e-9, `${it.part} chìm dưới sàn`);
});

test('lắp từng bước: hình mờ của bước hiện tại, chi tiết đã lắp, báo lỗi khi chọn sai linh kiện / làm sai kiểu bước / sai thiết bị / sai cổng', () => {
  let b = emptyBuild();
  eq(ghostItems(b).map((g) => g.part), ['beam15', 'beam15']);
  eq(placedItems(b), []);
  eq(tryStep(b, { kind: 'place', part: 'beam11' }).reason, 'wrongPart');
  eq(tryStep(b, { kind: 'wire', device: 'motorL', port: 1 }).reason, 'needPlace');
  b = tryStep(b, { kind: 'place', part: 'beam15' }).build;
  eq(placedItems(b).length, 2);
  eq(ghostItems(b).map((g) => [g.part, g.box.w, g.box.l]), [['beam11', 11, 1], ['beam11', 11, 1]], 'dầm ngang xoay 90°');
  // tới bước bánh xe: hình mờ đổi theo cỡ bánh đang chọn
  while (GUIDE[b.step].part !== 'wheel') b = tryStep(b, { kind: 'place', part: GUIDE[b.step].part }).build;
  eq(ghostItems(b, 'wheelL')[0].box.h, PARTS.wheelL.h);
  eq(ghostItems(b, 'wheelL')[0].box.z, PARTS.wheelL.h / 2, 'bánh chạm sàn');
  eq(tryStep(b, { kind: 'place', part: 'motor' }).reason, 'wrongPart');
  b = tryStep(b, { kind: 'place', part: 'wheelS' }).build;
  eq(wheelTravel(b), 160);
  while (GUIDE[b.step].kind === 'place') b = tryStep(b, { kind: 'place', part: GUIDE[b.step].part }).build;
  eq(tryStep(b, { kind: 'place', part: 'pin' }).reason, 'needWire');
  eq(tryStep(b, { kind: 'wire', device: 'motorR', port: 1 }).reason, 'wrongDevice');
  eq(tryStep(b, { kind: 'wire', device: 'motorL', port: 5 }).reason, 'wrongPort');
  b = tryStep(b, { kind: 'wire', device: 'motorL', port: 1 }).build;
  eq(tryStep(b, { kind: 'wire', device: 'motorR', port: 1 }).reason, 'portTaken');
  ok(!b.done && simEffects(b) === null, 'chưa lắp xong: không ảnh hưởng mô phỏng');
  eq(ghostItems(b), [], 'bước nối dây không có hình mờ');
});

test('robot lắp xong: vị trí cổng / thiết bị để vẽ dây, cổng cho nút VEX IQ, cỡ bánh đổi tốc độ robot mô phỏng (quãng đường vẫn đúng)', () => {
  const b = buildAll('wheelL');
  eq([b.done, b.step], [true, GUIDE.length]);
  eq(tryStep(b, { kind: 'place', part: 'pin' }).reason, 'finished');
  eq(iqPortsOf(b), { left: 1, right: 6, optical: 3, touchled: 2, bumper: 8, claw: 4 });
  eq(simEffects(b), { speedK: 1.25 });
  eq(simEffects(buildAll('wheelS')).speedK, 0.8);
  const br = deviceItem('brain').box;
  ok(portPos(1).x < br.x && portPos(7).x > br.x && portPos(1).y < portPos(6).y, 'cổng 1–6 bên trái, 7–12 bên phải');
  eq(deviceItem('motorL').part, 'motor');
  eq(itemBox('axle', { x: 0, y: 0, z: 1, rot: 90 }).w, 3);
  const field = normalizeField({ id: 't', width: 300, height: 300, start: { x: 150, y: 50, heading: 0 } });
  const runAt = (k) => { const r = new Runner(field, {}); r.world.speedK = k; r.runHeadless("robot.drive_for('forward', 100, 'cm')"); return r.world; };
  const n = runAt(1), fast = runAt(1.25), slow = runAt(0.8);
  eq([Math.round(fast.robot.y), Math.round(slow.robot.y)], [150, 150], 'quãng đường như nhau');
  ok(fast.tick < n.tick && slow.tick > n.tick, `nhanh ${fast.tick} < thường ${n.tick} < chậm ${slow.tick}`);
});

test('robot đã lắp trong tiến độ: dữ liệu lạ bị làm sạch, gộp hai máy lấy bản sửa sau cùng', () => {
  const b = buildAll();
  const p = normalizeProgress({ robot: { ...b, step: 999, wheel: 'xyz', wires: { motorL: 77 } } });
  eq([p.robot.v, p.robot.guide.step, p.robot.guide.wheel, p.robot.guide.wires.motorL], [2, GUIDE.length, 'wheelM', 1], 'kho v2; bước tối đa, cỡ bánh mặc định, dây theo hướng dẫn');
  eq(normalizeBuild(null), emptyBuild());
  eq(normalizeBuild({ step: 2, wheel: 'wheelL' }).wheel, null, 'chưa tới bước bánh xe');
  const older = emptyProgress(); older.robot = normalizeBuild({ ...b, updatedAt: 5 });
  const newer = emptyProgress(); newer.robot = normalizeBuild({ step: 1, updatedAt: 9 });
  eq(mergeProgress(older, newer).robot.guide.step, 1);
  eq(mergeProgress(older, emptyProgress()).robot.guide.done, true);
  eq(mergeProgress(emptyProgress(), emptyProgress()).robot, null);
});

await run('Xưởng lắp ráp robot');
