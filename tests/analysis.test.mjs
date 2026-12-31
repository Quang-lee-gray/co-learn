// Xưởng VEX IQ tự do – phân tích cấu tạo robot em lắp: thân, truyền động, bên trái / phải, tốc độ, cảnh báo.
import { test, eq, ok, run } from './lib/assert.mjs';
import { driveBot, trackBot, makeBuilder } from './lib/robotFixtures.mjs';
import { analyzeRobot, MOTOR_RPM } from '../src/robot/analysis.js';
import { CATALOG } from '../src/robot/parts.js';
import { isFastener, planAttach, worldHoles, canChain } from '../src/robot/assembly.js';

const codes = (a) => a.warnings.map((w) => w.code).sort();
const warn = (a, code) => a.warnings.find((w) => w.code === code);
const motor = (a, id) => a.motors.find((m) => m.id === id);
const without = (parts, ...ids) => parts.filter((p) => !ids.includes(p.id));
const wired = (ids, list) => Object.fromEntries(list.map((k, i) => [ids[k] || k, i + 1]));

// gắn thử vào lần lượt các lỗ của một chi tiết cho tới khi được
function attachAny(parts, type, partId, opt = {}) {
  const n = CATALOG[parts.find((p) => p.id === partId).type].holes.length;
  for (let h = 0; h < n; h++) {
    const r = planAttach(parts, type, { partId, hole: h }, opt);
    if (r.ok) { const id = type + h; parts.push({ id, ...r.part, color: CATALOG[type].color }); return id; }
  }
  throw new Error('không gắn được ' + type);
}

test('robot 2 động cơ: thân đủ, mỗi bên một động cơ kéo bánh 200 mm, tỉ số 1 : 1, 40 cm/s', () => {
  eq(MOTOR_RPM, 120);
  const { parts, ids } = driveBot();
  const a = analyzeRobot({ parts, wires: {} });
  eq(a.brain, ids.brain);
  eq(a.body.length, parts.filter((p) => !isFastener(p)).length, 'thân gồm mọi chi tiết thường');
  eq(a.detached, []);
  eq(a.loose, []);
  const L = motor(a, ids.motorL), R = motor(a, ids.motorR);
  eq([L.side, R.side], ['left', 'right']);
  eq([L.role, R.role], ['drive', 'drive']);
  eq([L.n, R.n], [1, 2]);
  eq(L.wheels, [ids.wheelL]);
  eq(L.ratio, { num: 1, den: 1 });
  eq([L.travel, L.diameter], [200, 5]);
  eq([L.speed, R.speed], [40, 40]);
  eq(a.drive.left, [ids.motorL]);
  eq(a.drive.right, [ids.motorR]);
  eq(codes(a), ['motorNoWire']);
  eq(warn(a, 'motorNoWire').ids.sort(), [ids.motorL, ids.motorR].sort());
  eq(a.go.drive, false, 'chưa cắm dây thì khối GO chưa có hệ truyền động');
});

test('cắm dây: hết cảnh báo, khối GO có hệ truyền động; chưa có cảm biến màu thì eye = null', () => {
  const { parts, ids } = driveBot();
  const a = analyzeRobot({ parts, wires: wired(ids, ['motorL', 'motorR']) });
  eq(a.warnings, []);
  eq([motor(a, ids.motorL).port, motor(a, ids.motorR).port], [1, 2]);
  eq(a.go, { drive: true, eye: null, bumper: null, ledBumper: null, distance: null, claw: null });
  eq([a.drive.speedL, a.drive.speedR], [40, 40]);
});

test('bánh răng 12 → 36: tỉ số 1 : 3, tốc độ 13,3 cm/s, hai bên lệch tốc độ', () => {
  const { parts, ids } = driveBot({ gears: true });
  const a = analyzeRobot({ parts, wires: wired(ids, ['motorL', 'motorR']) });
  const R = motor(a, ids.motorR);
  eq(R.ratio, { num: 1, den: 3 });
  eq(R.wheels, [ids.wheelR]);
  eq(R.speed, 13.3);
  eq(R.side, 'right');
  ok(codes(a).includes('speedMismatch'), codes(a).join());
});

test('chỉ một bên có động cơ kéo bánh → oneSide; động cơ không nối bánh là tay kẹp', () => {
  const { parts, ids } = driveBot();
  const axR = parts.find((p) => p.type === 'axle4' && p.pos[0] > 0).id;
  const ps = without(parts, ids.wheelR, axR);
  const a = analyzeRobot({ parts: ps, wires: wired(ids, ['motorL', 'motorR']) });
  eq(motor(a, ids.motorR).role, 'aux');
  eq(motor(a, ids.motorR).side, null);
  ok(codes(a).includes('oneSide'), codes(a).join());
  eq(a.go.drive, false);
  eq(a.go.claw, ids.motorR);
});

test('bánh xe không chạm đất → noGround; bánh đặt sát trục ra mà không có trục → wheelNoShaft', () => {
  const { parts, ids } = driveBot();
  const small = parts.map((p) => (p.id === ids.wheelL ? { ...p, type: 'wheelS' } : p));
  const a = analyzeRobot({ parts: small, wires: wired(ids, ['motorL', 'motorR']) });
  eq(warn(a, 'noGround')?.ids, [ids.motorL]);
  eq(motor(a, ids.motorL).role, 'aux', 'bánh không chạm đất thì không kéo robot');

  const axL = parts.find((p) => p.type === 'axle4' && p.pos[0] < 0).id;
  const b = analyzeRobot({ parts: without(parts, axL), wires: wired(ids, ['motorL', 'motorR']) });
  eq(warn(b, 'wheelNoShaft')?.ids, [ids.wheelL]);
  eq(motor(b, ids.motorL).wheels, []);
});

test('cụm chi tiết ghim với nhau nhưng không nối vào thân → detached; không có bộ não → noBrain', () => {
  const { parts, ids } = driveBot();
  const c = makeBuilder();
  const b1 = c.floor('beam1x4');
  const b2 = c.attach('beam1x4', b1, 0);
  const top = worldHoles(c.parts.find((p) => p.id === b2))[0].axis[2] > 0 ? 1 : -1;
  c.attach('pin2', b2, 0, { side: top });
  const far = c.parts.map((p) => ({ ...p, id: 'x' + p.id, pos: [p.pos[0] + 30, p.pos[1], p.pos[2]] }));
  const a = analyzeRobot({ parts: [...parts, ...far], wires: wired(ids, ['motorL', 'motorR']) });
  eq(a.detached.sort(), ['x' + b1, 'x' + b2].sort());
  eq(warn(a, 'detached')?.n, 2);
  eq(a.loose, []);

  const brainPin = parts.find((p) => p.type === 'pin1' && Math.abs(p.pos[1] - -4.5) < 0.01).id;
  const nb = analyzeRobot({ parts: without(parts, ids.brain, brainPin), wires: {} });
  eq(nb.brain, null);
  ok(codes(nb).includes('noBrain'), codes(nb).join());
  ok(!codes(nb).includes('motorNoWire'), 'không có bộ não thì chưa nhắc cắm dây');
});

test('cảm biến màu + Touch LED cắm dây → eye / ledBumper; chưa cắm → sensorNoWire', () => {
  const { parts, ids } = driveBot();
  const ps = parts.map((p) => ({ ...p }));
  const eye = attachAny(ps, 'optical', ids.plate);
  const led = attachAny(ps, 'touchled', ids.plate);
  const a = analyzeRobot({ parts: ps, wires: { [ids.motorL]: 1, [ids.motorR]: 2, [eye]: 3, [led]: 4 } });
  eq(a.go.eye, eye);
  eq(a.go.ledBumper, led);
  eq(a.sensors.map((s) => [s.kind, s.port]), [['optical', 3], ['touchled', 4]]);
  ok(!codes(a).includes('sensorNoWire'));
  const b = analyzeRobot({ parts: ps, wires: { [ids.motorL]: 1, [ids.motorR]: 2, [eye]: 3 } });
  eq(warn(b, 'sensorNoWire')?.ids, [led]);
  eq(b.go.ledBumper, null);
});

test('xích: nhông 8 → nhông 24 (cùng mặt phẳng): tỉ số 1 : 3, cùng chiều, 13,3 cm/s; nhông lệch mặt phẳng → chainGap', () => {
  const { parts, ids, chains } = driveBot({ chain: true });
  const pa = parts.find((p) => p.id === ids.spr8), pb = parts.find((p) => p.id === ids.spr24);
  ok(canChain(pa, pb), 'hai nhông nối xích được');
  const a = analyzeRobot({ parts, wires: wired(ids, ['motorL', 'motorR']), chains });
  const R = motor(a, ids.motorR);
  eq(R.ratio, { num: 1, den: 3 });
  eq(R.wheels, [ids.wheelR]);
  eq(R.speed, 13.3);
  ok(!codes(a).includes('chainGap'), codes(a).join());
  const noChain = analyzeRobot({ parts, wires: wired(ids, ['motorL', 'motorR']), chains: [] });
  eq(motor(noChain, ids.motorR).role, 'aux', 'không có xích thì động cơ không kéo bánh');
  const moved = parts.map((p) => (p.id === ids.spr24 ? { ...p, pos: [p.pos[0] + 1, p.pos[1], p.pos[2]] } : p));
  ok(!canChain(pa, moved.find((p) => p.id === ids.spr24)), 'lệch mặt phẳng thì không nối được');
  const g = analyzeRobot({ parts: moved, wires: wired(ids, ['motorL', 'motorR']), chains });
  eq(warn(g, 'chainGap').ids.sort(), [ids.spr8, ids.spr24].sort());
});

test('bánh xích: hai bên mỗi bên một vòng bánh xích trên nhông 24, không bánh xe → chạy được, hai bên cùng tốc độ', () => {
  const { parts, ids, chains } = trackBot();
  const a = analyzeRobot({ parts, wires: wired(ids, ['motorL', 'motorR']), chains });
  const L = motor(a, ids.motorL), R = motor(a, ids.motorR);
  eq([L.role, R.role], ['drive', 'drive']);
  eq([L.side, R.side], ['left', 'right']);
  eq(L.travel, 152.4, 'mỗi vòng nhông 24 răng × 6,35 mm');
  eq(L.speed, 30.5);
  eq(a.drive.speedL, a.drive.speedR);
  eq(a.warnings, []);
  eq(a.go.drive, true);
});

test('robot 400 chi tiết phân tích dưới 200 ms', () => {
  const { parts } = driveBot();
  const ps = parts.map((p) => ({ ...p }));
  // thêm các cặp dầm ghim chốt rải trên bàn cho đủ 400 chi tiết
  let i = 0;
  while (ps.length + 3 <= 400) {
    const x = 10 + (i % 12) * 3, y = -30 + Math.floor(i / 12) * 6;
    ps.push({ id: 'a' + i, type: 'beam1x4', pos: [x, y, 0.25], rot: 0, color: 'gray' });
    ps.push({ id: 'b' + i, type: 'beam1x4', pos: [x, y, 0.75], rot: 0, color: 'gray' });
    ps.push({ id: 'c' + i, type: 'pin2', pos: [x, y - 1.5, 0.5], rot: 0, color: 'gray' });
    i++;
  }
  while (ps.length < 400) ps.push({ id: 'z' + ps.length, type: 'beam1x2', pos: [-40, ps.length - 380, 0.25], rot: 0, color: 'gray' });
  eq(ps.length, 400);
  analyzeRobot({ parts: ps, wires: {} });
  const t0 = performance.now();
  const a = analyzeRobot({ parts: ps, wires: {} });
  const ms = performance.now() - t0;
  ok(ms < 200, ms.toFixed(1) + ' ms');
  ok(a.detached.length >= 2, 'các cặp dầm ghim là cụm rời');
});

await run('Xưởng VEX IQ: phân tích cấu tạo');
