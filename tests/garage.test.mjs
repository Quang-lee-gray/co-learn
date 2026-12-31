// Xưởng VEX IQ tự do: kho robot v2 (5 robot × 400 chi tiết), chuyển bản cũ, gộp hai máy, lịch sử hoàn tác. Chạy: node tests/garage.test.mjs
import { test, eq, ok, run } from './lib/assert.mjs';
import {
  emptyGarage, normalizeGarage, mergeGarage, MAX_ROBOTS, newRobot, deleteRobot, renameRobot, activeRobot, setParts, createHistory,
} from '../src/robot/garage.js';
import { GUIDE, emptyBuild, tryStep, normalizeBuild, simEffects, wheelTravel, iqPortsOf } from '../src/robot/build.js';
import { MAX_PARTS } from '../src/robot/parts.js';
import { emptyProgress, normalizeProgress, mergeProgress } from '../src/lessons/progress.js';

const beam = (id, x = 0) => ({ id, type: 'beam1x8', pos: [x, 0, 0.25], rot: 0, color: 'gray' });

function guidedDone(wheel = 'wheelL') {
  let b = emptyBuild();
  for (const s of GUIDE) b = tryStep(b, s.kind === 'place' ? { kind: 'place', part: s.part === 'wheel' ? wheel : s.part } : { kind: 'wire', device: s.device, port: s.port }, 100 + b.step).build;
  return b;
}

test('bản cũ (lắp theo hướng dẫn) chuyển sang v2: giữ nguyên bước, cỡ bánh, dây; chưa có robot tự lắp', () => {
  const g = normalizeGarage({ step: 9, wheel: 'wheelL', updatedAt: 5 });
  eq([g.v, g.robots, g.active], [2, [], null]);
  eq(g.guide.step, 9);
  eq(g.guide.wheel, 'wheelL');
  eq(normalizeBuild(g), g.guide, 'normalizeBuild đọc phần hướng dẫn trong kho v2');
  const old = guidedDone();
  const gd = normalizeGarage(old);
  eq(simEffects(gd), simEffects(old));
  eq(wheelTravel(gd), 250);
  eq(iqPortsOf(gd), iqPortsOf(old));
  eq(normalizeGarage(null), emptyGarage());
  const p = normalizeProgress({ ...emptyProgress(), robot: old });
  eq([p.robot.v, p.robot.guide.done], [2, true], 'tiến độ chuyển robot cũ sang kho v2');
});

test('chuẩn hoá: bỏ chi tiết lạ / toạ độ hỏng, cắt 400 chi tiết, 5 robot, toạ độ làm tròn 1/8', () => {
  const parts = [
    beam('a'), { id: 'b', type: 'laser', pos: [0, 0, 0], rot: 0 }, { id: 'c', type: 'pin1', pos: [0, 'x', 0], rot: 0 },
    { id: 'd', type: 'pin1', pos: [0, 0, 99], rot: 0 }, { id: 'e', type: 'pin1', pos: [0, 0, 0], rot: 30 }, { id: 'a', type: 'pin1', pos: [0, 0, 0], rot: 0 },
    { id: 'f', type: 'pin1', pos: [0.33, 0, 0], rot: 3, color: 'pink' },
  ];
  const g = normalizeGarage({ v: 2, robots: [{ id: 'r1', name: 'Xe', parts, updatedAt: 3 }], active: 'r1' });
  eq(g.robots[0].parts.map((p) => p.id), ['a', 'f']);
  eq(g.robots[0].parts[1].pos, [0.375, 0, 0]);
  eq(g.robots[0].parts[1].color, 'dark', 'màu lạ → màu mặc định của loại');
  const many = Array.from({ length: 450 }, (_, i) => ({ ...beam('p' + i, i % 40), pos: [i % 40, Math.floor(i / 40), 0.25] }));
  eq(normalizeGarage({ v: 2, robots: [{ id: 'r', parts: many }] }).robots[0].parts.length, MAX_PARTS);
  const robots = Array.from({ length: 7 }, (_, i) => ({ id: 'r' + i, name: 'R' + i, parts: [] }));
  const g7 = normalizeGarage({ v: 2, robots, active: 'zz' });
  eq(g7.robots.length, MAX_ROBOTS);
  eq(g7.active, 'r0', 'robot đang chọn không có thì chọn robot đầu');
});

test('gộp hai máy: mỗi robot theo bản sửa sau; robot chỉ có ở một máy vẫn giữ; hướng dẫn theo mergeBuild', () => {
  const A = normalizeGarage({ v: 2, robots: [{ id: 'r1', name: 'A', parts: [beam('a')], updatedAt: 10 }, { id: 'r2', name: 'Chỉ A', parts: [], updatedAt: 4 }], active: 'r1', guide: { step: 3, updatedAt: 9 } });
  const B = normalizeGarage({ v: 2, robots: [{ id: 'r1', name: 'B', parts: [beam('a'), beam('b', 2)], updatedAt: 20 }, { id: 'r3', name: 'Chỉ B', parts: [], updatedAt: 1 }], active: 'r3', guide: { step: 1, updatedAt: 2 } });
  const m = mergeGarage(A, B);
  eq(m.robots.map((r) => r.id).sort(), ['r1', 'r2', 'r3']);
  eq(m.robots.find((r) => r.id === 'r1').name, 'B');
  eq(m.robots.find((r) => r.id === 'r1').parts.length, 2);
  eq(m.guide.step, 3);
  eq(mergeGarage(B, A), m, 'gộp theo thứ tự nào cũng như nhau');
  const gone = deleteRobot(A, 'r2', 50);
  eq(mergeGarage(gone, A).robots.map((r) => r.id), ['r1'], 'robot đã xoá không sống lại khi máy khác gửi bản cũ');
  const pm = mergeProgress({ ...emptyProgress(), robot: A }, { ...emptyProgress(), robot: B });
  eq(pm.robot.robots.length, 3, 'mergeProgress dùng mergeGarage');
});

test('thêm / xoá / đổi tên robot; robot thứ 6 không thêm được', () => {
  let g = emptyGarage();
  for (let i = 0; i < 6; i++) g = newRobot(g, '', 100 + i);
  eq(g.robots.length, 5);
  eq(g.robots.map((r) => r.name), ['Robot 1', 'Robot 2', 'Robot 3', 'Robot 4', 'Robot 5']);
  eq(new Set(g.robots.map((r) => r.id)).size, 5, 'mã robot không trùng');
  eq(g.active, g.robots[4].id, 'robot mới được chọn');
  g = renameRobot(g, g.robots[0].id, 'Xe tăng siêu tốc của em hôm nay rất nhanh', 200);
  eq(g.robots[0].name.length, 30);
  g = setParts(g, g.robots[0].id, [beam('a')], 300);
  eq([g.robots[0].parts.length, g.robots[0].updatedAt], [1, 300]);
  const id = g.active;
  g = deleteRobot(g, id, 400);
  eq(g.robots.length, 4);
  ok(g.active !== id && g.robots.some((r) => r.id === g.active), 'xoá robot đang chọn thì chọn robot khác');
  eq(activeRobot(g).id, g.active);
  eq(activeRobot(emptyGarage()), null);
  eq(normalizeGarage(g), g, 'kết quả đã chuẩn');
});

test('lịch sử: hoàn tác / làm lại; thao tác mới xoá nhánh làm lại; giữ tối đa 60 bước', () => {
  const h = createHistory();
  eq([h.canUndo, h.canRedo], [false, false]);
  h.push([]); h.push([beam('a')]); h.push([beam('a'), beam('b', 2)]);
  eq(h.undo().length, 1);
  eq(h.undo().length, 0);
  eq(h.undo(), null, 'hết bước hoàn tác');
  eq(h.redo().length, 1);
  h.push([beam('c')]);
  eq(h.canRedo, false, 'thao tác mới xoá nhánh làm lại');
  eq(h.redo(), null);
  const big = createHistory();
  for (let i = 0; i <= 70; i++) big.push([beam('x' + i)]);
  let n = 0;
  while (big.undo()) n++;
  eq(n, 59, 'giữ 60 trạng thái');
});

await run('Xưởng VEX IQ: kho robot');
