// Xưởng VEX IQ tự do: kho robot v2 (5 robot × 400 chi tiết), chuyển bản cũ, gộp hai máy, lịch sử hoàn tác. Chạy: node tests/garage.test.mjs
import { test, eq, ok, run } from './lib/assert.mjs';
import {
  emptyGarage, normalizeGarage, mergeGarage, MAX_ROBOTS, newRobot, deleteRobot, renameRobot, activeRobot, setParts, createHistory,
  setWires, setWire, setGuide2, robotFromTemplate, setChains,
} from '../src/robot/garage.js';
import { driveBot } from './lib/robotFixtures.mjs';
import { buildTemplate } from '../src/robot/templates.js';
import { GUIDE, emptyBuild, tryStep, normalizeBuild, simEffects, wheelTravel, iqPortsOf } from '../src/robot/build.js';
import { MAX_PARTS } from '../src/robot/parts.js';
import { emptyProgress, normalizeProgress, mergeProgress } from '../src/lessons/progress.js';

const beam = (id, x = 0) => ({ id, type: 'beam1x8', pos: [x, 0, 0.25], rot: 0, color: 'gray' });
const dev = (id, type, x) => ({ id, type, pos: [x, 10, 1], rot: 0, color: 'dark' });
const wiredBot = (wires, updatedAt = 10) => normalizeGarage({ v: 2, robots: [{ id: 'r1', name: 'R', parts: [beam('b'), dev('m1', 'motor', 0), dev('m2', 'motor', 4), dev('s1', 'optical', 8)], wires, updatedAt }], active: 'r1' });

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

test('dây: chỉ thiết bị có trong robot, mỗi cổng một thiết bị; cắm cổng đã dùng thì thiết bị cũ bị rút', () => {
  const g = wiredBot({ m1: 1, b: 2, ghost: 3, s1: 13 });
  eq(activeRobot(g).wires, { m1: 1 }, 'bỏ dây của dầm, chi tiết không có, cổng ngoài 1–12');
  let h = setWire(g, 'r1', 'm2', 1, 20);
  eq(activeRobot(h).wires, { m2: 1 }, 'cắm m2 vào cổng 1 thì m1 bị rút');
  eq(activeRobot(h).updatedAt, 20);
  h = setWire(h, 'r1', 's1', 5, 21);
  h = setWire(h, 'r1', 'm2', null, 22);
  eq(activeRobot(h).wires, { s1: 5 }, 'null = rút dây');
  h = setWire(h, 'r1', 'b', 4, 23);
  eq(activeRobot(h).wires, { s1: 5 }, 'dầm không cắm dây được');
  h = setWires(h, 'r1', { m1: 2, m2: 3, s1: 4 }, 24);
  eq(activeRobot(h).wires, { m1: 2, m2: 3, s1: 4 });
});

test('xoá động cơ thì dây của nó mất; gộp hai máy cắm trùng cổng còn một thiết bị', () => {
  let g = wiredBot({ m1: 1, m2: 2 });
  g = setParts(g, 'r1', activeRobot(g).parts.filter((p) => p.id !== 'm1'), 30);
  eq(activeRobot(g).wires, { m2: 2 });
  eq(activeRobot(wiredBot({ m2: 7, m1: 7 })).wires, { m1: 7 }, 'trùng cổng giữ thiết bị có id nhỏ hơn');
  const A = wiredBot({ m1: 1 }, 10), B = wiredBot({ m2: 1, s1: 2 }, 20);
  const m = mergeGarage(A, B);
  eq(activeRobot(m).wires, { m2: 1, s1: 2 });
  eq(mergeGarage(B, A), m);
  const ports = Object.values(activeRobot(m).wires);
  eq(new Set(ports).size, ports.length, 'mỗi cổng một thiết bị');
});

test('hướng dẫn mới (guide2): mặc định Robot chuẩn bước 0, kẹp bước, mẫu lạ về std; gộp hai máy cùng mẫu lấy bước lớn hơn', () => {
  eq(normalizeGarage(emptyGarage()).guide2, { template: 'std', step: 0, updatedAt: 0 });
  const n = buildTemplate('lift').steps.length;
  eq(setGuide2(emptyGarage(), 'lift', 999, 5).guide2, { template: 'lift', step: n, updatedAt: 5 });
  eq(setGuide2(emptyGarage(), 'xyz', 2, 5).guide2.template, 'std');
  eq(setGuide2(emptyGarage(), 'std', -3, 5).guide2.step, 0);
  const A = setGuide2(emptyGarage(), 'std', 4, 10), B = setGuide2(emptyGarage(), 'std', 2, 20);
  eq(mergeGarage(A, B).guide2.step, 4, 'cùng mẫu: bước lớn hơn');
  const C = setGuide2(emptyGarage(), 'drive', 1, 30);
  eq(mergeGarage(A, C).guide2.template, 'drive', 'khác mẫu: bản sửa sau');
  eq(mergeGarage(C, A), mergeGarage(A, C));
});

test('robot từ mẫu: robot mới mang tên mẫu, đủ chi tiết và dây; đủ 5 robot thì không tạo thêm', () => {
  const t = buildTemplate('std');
  let g = robotFromTemplate(emptyGarage(), 'std', 'Robot chuẩn', 7);
  const r = activeRobot(g);
  const sorted = (w) => Object.entries(w).sort((x, y) => (x[0] < y[0] ? -1 : 1));
  eq([r.name, r.parts.length, sorted(r.wires), r.updatedAt], ['Robot chuẩn', t.parts.length, sorted(t.wires), 7]);
  for (let i = 0; i < 6; i++) g = robotFromTemplate(g, 'drive', 'Khung xe', 8 + i);
  eq(g.robots.length, MAX_ROBOTS);
});

await test('xích: robot cũ không có xích → []; chỉ giữ cặp nhông có trong robot; xoá nhông thì xích mất; gộp theo bản sửa sau', () => {
  const { parts, ids, chains } = driveBot({ chain: true });
  let g = setParts(newRobot(emptyGarage(), 'A', 1), activeRobot(newRobot(emptyGarage(), 'A', 1)).id, parts, 2);
  const id = activeRobot(g).id;
  eq(activeRobot(g).chains, [], 'robot cũ / mới chưa có xích');
  const old = JSON.parse(JSON.stringify(g)); delete old.robots[0].chains;
  eq(activeRobot(normalizeGarage(old)).chains, []);
  g = setChains(g, id, [...chains, { a: ids.spr8, b: ids.spr8, kind: 'chain' }, { a: ids.spr8, b: 'zzz', kind: 'tread' }, { a: ids.spr24, b: ids.spr8, kind: 'chain' }, { a: ids.motorL, b: ids.spr8 }], 3);
  eq(activeRobot(g).chains, [{ a: [ids.spr8, ids.spr24].sort()[0], b: [ids.spr8, ids.spr24].sort()[1], kind: 'chain' }], 'bỏ cặp hỏng / trùng, sắp a < b');
  const g2 = setParts(g, id, parts.filter((p) => p.id !== ids.spr24), 4);
  eq(activeRobot(g2).chains, [], 'xoá nhông thì xích mất');
  const m = mergeGarage(g2, g);
  eq(activeRobot(m).chains, [], 'gộp: bản sửa sau thắng');
  const g3 = setChains(g, id, [{ ...chains[0], kind: 'tread' }], 5);
  eq(activeRobot(mergeGarage(g, g3)).chains[0].kind, 'tread');
});

run('Xưởng VEX IQ: kho robot');
