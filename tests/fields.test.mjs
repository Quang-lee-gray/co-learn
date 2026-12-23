// Kiểm thử các sân của GĐ2 + lời giải mẫu bằng Python cho từng sân (chạy trên bộ thực thi thật).
import { readFileSync, readdirSync } from 'node:fs';
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { normalizeField } from '../src/engine/field.js';
import { World, ROBOT } from '../src/engine/world.js';
import { Runner } from '../src/runtime/runner.js';
import { distPointSegment } from '../src/engine/geometry.js';

const dir = new URL('../src/data/fields/', import.meta.url);
const defs = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
  const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  return [d.id, d];
}));
const field = (id, seed) => normalizeField(defs[id], { seed });

function runProg(src, f, maxTicks = 60 * 600) {
  let out = '';
  const r = new Runner(f, { onOutput: (t) => { out += t; } });
  const state = r.runHeadless(src, maxTicks);
  return { r, w: r.world, state, out, err: r.error };
}

const GO_TO = `import math
def go_to(x, y, short=0):
    dx = x - robot.x()
    dy = y - robot.y()
    robot.turn_to(math.degrees(math.atan2(dx, dy)) % 360)
    robot.forward(math.hypot(dx, dy) - short)
`;

test('mọi sân đều hợp lệ: robot không kẹt tường lúc xuất phát, vật không lún vào tường/vật khác', () => {
  ok(Object.keys(defs).length >= 12, 'có ít nhất 12 sân');
  for (const id of Object.keys(defs)) {
    const f = field(id);
    const w = new World(f);
    ok(w.penetration(w.robot.x, w.robot.y) <= 0, `${id}: robot lún vào vật cản lúc xuất phát`);
    for (const o of w.objects) {
      ok(w.objPenetration(o, o.x, o.y) <= 0, `${id}: vật ${o.id} lún vào vật cản`);
      ok(Math.hypot(o.x - w.robot.x, o.y - w.robot.y) >= ROBOT.radius + o.r, `${id}: vật ${o.id} chồng lên robot`);
    }
    ok(f.name.vi && f.name.en && f.description.vi && f.description.en, `${id}: thiếu tên/mô tả song ngữ`);
  }
});

// khoảng cách từ (x, y) tới vạch gần nhất của sân
const lineDist = (f, x, y) => {
  let best = Infinity;
  for (const ln of f.lines) {
    const n = ln.closed ? ln.points.length : ln.points.length - 1;
    for (let i = 0; i < n; i++) {
      const a = ln.points[i], b = ln.points[(i + 1) % ln.points.length];
      best = Math.min(best, distPointSegment(x, y, a[0], a[1], b[0], b[1]));
    }
  }
  return best;
};

test('dò line: robot bám theo vạch đen của sân "Đường dò line" (cả khúc cua), đi đủ quãng; Python robot.follow_line chạy được', () => {
  const f = field('line');
  const w = new World(f);
  const ln = f.lines[0], [a, b] = [ln.points[0], ln.points[1]];
  // đặt mắt robot (cảm biến ở trước tâm) ngay trên vạch, hướng dọc theo đoạn vạch đầu tiên
  const hd = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360;
  w.robot.heading = hd;
  w.robot.x = a[0] - Math.sin(hd * Math.PI / 180) * ROBOT.sensorOffset + (b[0] - a[0]) * 0.1;
  w.robot.y = a[1] - Math.cos(hd * Math.PI / 180) * ROBOT.sensorOffset + (b[1] - a[1]) * 0.1;
  const d0 = w.robot.distanceTravelled;
  const id = w.cmdFollowLine('black', 400);
  let worst = 0, ticks = 0;
  while (!w.isDone(id) && ticks++ < 60 * 120) {
    w.step();
    const [sx, sy] = w.sensorPoint();
    worst = Math.max(worst, lineDist(f, sx, sy));
  }
  ok(w.isDone(id), 'lệnh dò line kết thúc');
  near(w.robot.distanceTravelled - d0, 400, 1, 'đi đủ 400 cm dọc vạch');
  ok(worst < 4, `mắt robot luôn sát vạch (lệch xa nhất ${worst.toFixed(2)} cm)`);
  // đứng xa vạch (chỗ không có vạch đen nào dưới mắt robot): quay tìm một vòng rồi báo mất vạch
  const w2 = new World(f);
  w2.robot.x = 150; w2.robot.y = 110; w2.robot.heading = 0;
  ok(lineDist(f, ...w2.sensorPoint()) > 10, 'chỗ thử không có vạch');
  const id2 = w2.cmdFollowLine('black', 50);
  for (let i = 0; i < 60 * 30 && !w2.isDone(id2); i++) w2.step();
  ok(w2.isDone(id2) && w2.events.some((e) => e.type === 'line_lost'), 'không có vạch: báo mất vạch');
  // Python
  const r = runProg('robot.follow_line("đen", 0)\nprint(robot.junction("black"))\n', f);
  eq([r.state, r.err], ['done', null]);
});

test('mắt robot phát hiện ngã rẽ trái / ngã rẽ phải / ngã ba trên vạch', () => {
  const f = normalizeField({ ...defs.line, lines: [
    { points: [[100, 20], [100, 200]], width: 3, color: '#000000' },   // đường chính đi lên (hướng Bắc)
    { points: [[100, 100], [40, 100]], width: 3, color: '#000000' },   // nhánh trái ở y = 100
    { points: [[100, 150], [160, 150]], width: 3, color: '#000000' },  // nhánh phải ở y = 150
    { points: [[40, 200], [160, 200]], width: 3, color: '#000000' },   // ngã ba chữ T ở y = 200
  ] });
  const w = new World(f);
  const at = (sy) => { w.robot.x = 100; w.robot.heading = 0; w.robot.y = sy - ROBOT.sensorOffset; return w.junction(false); };
  eq([at(60), at(100), at(150), at(200)], ['none', 'left', 'right', 't']);
  // quay ngược lại (hướng Nam): nhánh trái thành rẽ phải
  w.robot.x = 100; w.robot.heading = 180; w.robot.y = 100 + ROBOT.sensorOffset;
  eq(w.junction(false), 'right');
  // dò line tới khi gặp ngã rẽ (Python), rồi rẽ theo nhánh
  const r = runProg('while robot.junction("black") == "none":\n    robot.follow_line("black", 1)\nprint(robot.junction("black"))\n', f);
  eq([r.state, r.err], ['done', null]);
});

test('mê cung: cùng hạt giống -> giống hệt; khác hạt giống -> khác; mọi ô đều đi tới được', () => {
  for (const id of ['maze-easy', 'maze-medium', 'maze-hard']) {
    const a = field(id, 5), b = field(id, 5), c = field(id, 6);
    eq(JSON.stringify(a.walls), JSON.stringify(b.walls));
    ok(JSON.stringify(a.walls) !== JSON.stringify(c.walls), `${id}: hạt giống khác phải cho mê cung khác`);
    // tìm đường bằng BFS trên lưới ô: dùng hàm va chạm của robot giữa 2 tâm ô
    const g = a.generator;
    const w = new World(a);
    const seen = new Set(['0,0']);
    const queue = [[0, 0]];
    while (queue.length) {
      const [cx, cy] = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows || seen.has(nx + ',' + ny)) continue;
        // điểm giữa cạnh chung không có tường?
        const mx = (cx + 0.5 + dx / 2) * g.cell, my = (cy + 0.5 + dy / 2) * g.cell;
        const blocked = a.walls.some((wl) => Math.hypot(...[0]) >= 0 && Math.abs((wl.x1 === wl.x2 ? mx - wl.x1 : my - wl.y1)) < 0.01 &&
          (wl.x1 === wl.x2 ? (my >= Math.min(wl.y1, wl.y2) && my <= Math.max(wl.y1, wl.y2)) : (mx >= Math.min(wl.x1, wl.x2) && mx <= Math.max(wl.x1, wl.x2))));
        if (blocked) continue;
        seen.add(nx + ',' + ny);
        queue.push([nx, ny]);
      }
    }
    eq(seen.size, g.cols * g.rows, `${id}: số ô đi tới được`);
    ok(w.penetration(w.robot.x, w.robot.y) <= 0);
  }
});

test('lời giải mẫu: mê cung (bám tường trái) giải được cả 3 mức với nhiều hạt giống', () => {
  for (const id of ['maze-easy', 'maze-medium', 'maze-hard']) {
    for (const seed of [1, 2, 3, 42]) {
      const f = field(id, seed);
      const src = `CELL = ${f.generator.cell}
robot.set_speed(100)
while robot.color() != "green":
    robot.turn_left(90)
    while robot.distance() < CELL / 2:
        robot.turn_right(90)
    robot.forward(CELL)
robot.say("Tới đích!")
`;
      const { w, state, err } = runProg(src, f, 60 * 900);
      eq(state, 'done', `${id} seed ${seed}: ${err && err.code}`);
      ok(w.zoneContains('goal', w.robot.x, w.robot.y), `${id} seed ${seed}: robot phải ở trong ô Đích`);
      eq(w.collisions, 0, `${id} seed ${seed}: không được va tường`);
    }
  }
});

test('lời giải mẫu: dò line (bám mép trái) đi hết một vòng mà không rời đường', () => {
  const f = field('line');
  const src = `robot.set_speed(70)
while True:
    if robot.brightness() < 50:
        robot.turn_left(5)
    else:
        robot.turn_right(5)
    robot.forward(1.5)
`;
  const r = new Runner(f, {});
  r.start(src);
  const w = r.world;
  const pts = f.lines[0].points;
  const distToLine = (x, y) => Math.min(...pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] + t * dx - x, p[1] + t * dy - y);
  }));
  let maxDist = 0, visitedTop = false, visitedRight = false, backHome = false;
  for (let i = 0; i < 60 * 240 && r.state === 'running'; i++) {
    r.tick();
    if (i % 30 === 0) {
      const [sx, sy] = w.sensorPoint();
      maxDist = Math.max(maxDist, distToLine(sx, sy));
      if (sy > 170) visitedTop = true;
      if (sx > 262) visitedRight = true;
      if (visitedTop && visitedRight && sx < 110 && sy < 50) backHome = true;
    }
  }
  ok(maxDist < 6, 'cảm biến luôn ở gần đường, xa nhất ' + maxDist.toFixed(1) + ' cm');
  ok(visitedRight && visitedTop && backHome, 'đi hết một vòng');
});

test('lời giải mẫu: đếm vạch bằng cảm biến độ sáng', () => {
  const src = `count = 0
on_black = False
robot.drive(40)
while robot.color() != "green":
    if robot.brightness() < 50 and not on_black:
        count += 1
        on_black = True
    elif robot.brightness() >= 50:
        on_black = False
robot.stop()
robot.say("Có " + str(count) + " vạch")
print(count)
`;
  const { w, out, state } = runProg(src, field('line-count'));
  eq(state, 'done');
  eq(out.trim(), '5');
  ok(w.zoneContains('goal', ...w.sensorPoint()));
});

test('tay gắp: hạ, gắp, nâng, mang đi, nhả; báo khi gắp hụt', () => {
  const f = field('sort');
  // khối thứ 3 (xanh lá) ở (115, 110): đi tới ngay dưới nó
  const src = `${GO_TO}
go_to(115, 60)
robot.turn_to(0)
robot.forward(robot.distance())
print(robot.object_color(), robot.is_holding())
robot.grab()
print("hụt", robot.is_holding())
robot.release()
robot.arm_down()
robot.grab()
robot.arm_up()
print(robot.is_holding(), robot.object_color())
robot.backward(30)
robot.turn_right(90)
robot.forward(20)
robot.arm_down()
robot.release()
robot.arm_up()
print(robot.is_holding())
`;
  const { w, out, state, err } = runProg(src, f);
  eq(state, 'done', err && err.code);
  eq(out, 'green False\nhụt False\nTrue green\nFalse\n');
  // robot chạm khối ở y = 110 - 4,48 - 11; lùi 30; quay phải; tiến 20 -> điểm kẹp ở (115 + 20 + 15,5; 64,52)
  const cube = w.objects.find((o) => o.id === 'cube3');
  ok(!cube.held, 'đã nhả khối');
  near(cube.x, 150.5, 0.05);
  near(cube.y, 110 - cube.r - ROBOT.radius - 30, 0.05);
});

test('đẩy vật: robot đẩy lon; vật kẹt vào tường thì robot cũng dừng', () => {
  const f = field('sumo');
  const { w } = runProg('robot.forward(60)', f);
  // robot chạm lon sau 190 - 4,5 - 11 - 130 = 44,5 cm, rồi đẩy lon thêm 60 - 44,5 = 15,5 cm
  const can = w.objects.find((o) => o.id === 'can1');
  near(can.y, 205.5, 0.05, 'lon bị đẩy lên 15,5 cm');
  eq(can.x, 130);
  const { w: w2 } = runProg('robot.forward(200)', f);
  const can2 = w2.objects.find((o) => o.id === 'can1');
  near(can2.y, 260 - can2.r, 0.05, 'lon áp sát tường');
  near(w2.robot.y, 260 - 2 * can2.r - ROBOT.radius, 0.05, 'robot dừng ngay sau lon');
  eq(w2.robot.motion, null);
});

test('cảm biến khoảng cách nhìn thấy vật; công tắc va chạm khi chạm vật', () => {
  const f = field('sumo');
  const { out } = runProg('print(robot.distance())\nrobot.forward(robot.distance())\nprint(robot.is_bumped(), robot.object_color())', f);
  eq(out, '44.5\nTrue red\n');
});

test('lời giải mẫu: phân loại màu — mọi khối vào đúng ô cùng màu', () => {
  const src = `${GO_TO}
BINS = {"red": 50, "green": 130, "blue": 210}
CUBES = [55, 85, 115, 145, 175, 205]
robot.set_speed(100)
go_to(240, 30)
go_to(240, 170)
for cx in CUBES:
    go_to(cx, 170)
    robot.turn_to(180)
    robot.forward(robot.distance())
    robot.arm_down()
    robot.grab()
    robot.arm_up()
    color = robot.object_color()
    go_to(cx, 170)
    go_to(BINS[color], 170)
    robot.turn_to(0)
    robot.forward(35)
    robot.arm_down()
    robot.release()
    robot.arm_up()
    robot.backward(35)
`;
  const { w, state, err } = runProg(src, field('sort'), 60 * 900);
  eq(state, 'done', err && (err.code + ' ' + err.line));
  for (const o of w.objects) {
    ok(w.zoneContains(o.colorName + '_bin', o.x, o.y), `${o.id} (${o.colorName}) phải ở ô cùng màu, đang ở ${o.x.toFixed(1)}, ${o.y.toFixed(1)}`);
  }
});

test('lời giải mẫu: sumo — đẩy hết lon ra khỏi vòng', () => {
  const src = `for h in [0, 90, 180, 270, 225]:
    robot.turn_to(h)
    robot.forward(105)
    robot.backward(105)
`;
  const { w, state } = runProg(src, field('sumo'));
  eq(state, 'done');
  for (const o of w.objects) ok(Math.hypot(o.x - 130, o.y - 130) > 100, `${o.id} vẫn còn trong vòng`);
  ok(Math.hypot(w.robot.x - 130, w.robot.y - 130) < 5, 'robot quay về giữa vòng');
});

test('lời giải mẫu: vượt chướng ngại — tới đích, không va chạm', () => {
  const src = `${GO_TO}
robot.set_speed(80)
for x, y in [(60, 40), (110, 40), (130, 160), (200, 140), (200, 40), (260, 55), (298, 100)]:
    go_to(x, y)
`;
  const { w, state } = runProg(src, field('obstacles'));
  eq(state, 'done');
  ok(w.zoneContains('goal', w.robot.x, w.robot.y), 'robot ở trong vùng Đích');
  eq(w.collisions, 0);
});

test('lời giải mẫu: giải cứu — đưa cả 4 người về căn cứ', () => {
  const src = `${GO_TO}
def fetch(route, px, py, drop):
    for x, y in route:
        go_to(x, y)
    go_to(px, py, 15.5)
    robot.arm_down()
    robot.grab()
    robot.arm_up()
    for x, y in reversed(route):
        go_to(x, y)
    go_to(drop[0] + 11, drop[1] + 11)
    robot.turn_to(225)
    robot.arm_down()
    robot.release()
    robot.arm_up()
    robot.backward(25)

robot.set_speed(100)
fetch([], 230, 90, (30, 30))
fetch([(80, 60), (150, 60)], 165, 150, (50, 30))
fetch([(70, 70)], 90, 220, (30, 50))
fetch([(70, 70), (55, 160), (150, 245)], 220, 235, (52, 52))
`;
  const { w, state, err } = runProg(src, field('rescue'), 60 * 900);
  eq(state, 'done', err && (err.code + ' line ' + err.line));
  for (const o of w.objects) ok(w.zoneContains('base', o.x, o.y), `${o.id} chưa về căn cứ: ${o.x.toFixed(1)}, ${o.y.toFixed(1)}`);
});

test('tất định: sân có vật và tay gắp chạy 2 lần giống hệt', () => {
  const src = `import random
robot.set_speed(100)
for i in range(30):
    robot.turn_right(random.randint(0, 359))
    robot.forward(random.randint(10, 80))
    if robot.object_color() != "none":
        robot.arm_down()
        robot.grab()
        robot.arm_up()
`;
  const a = runProg(src, field('free')).w.snapshot();
  const b = runProg(src, field('free')).w.snapshot();
  eq(JSON.stringify(a), JSON.stringify(b));
});

await run('Sân GĐ2 + lời giải mẫu');
