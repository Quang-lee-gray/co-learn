// Kiểm thử động cơ mô phỏng + bộ thực thi (không cần trình duyệt).
import { readFileSync } from 'node:fs';
import { test, eq, near, ok, run } from './lib/assert.mjs';
import { normalizeField } from '../src/engine/field.js';
import { Runner } from '../src/runtime/runner.js';
import { BlackBox, compactPath, ghostAt } from '../src/runtime/blackbox.js';

const grid = normalizeField(JSON.parse(readFileSync(new URL('../src/data/fields/grid.json', import.meta.url), 'utf8')));
const canvas = normalizeField(JSON.parse(readFileSync(new URL('../src/data/fields/canvas.json', import.meta.url), 'utf8')));

function runProg(src, field = grid, maxTicks = 60 * 120) {
  let out = '';
  const r = new Runner(field, { onOutput: (t) => { out += t; } });
  const state = r.runHeadless(src, maxTicks);
  return { r, w: r.world, state, out };
}

test('đi thẳng 50 cm đúng vị trí và đúng thời gian', () => {
  const { w, state } = runProg('robot.forward(50)');
  eq(state, 'done');
  eq([w.robot.x, w.robot.y, w.robot.heading], [100, 150, 0]);
  eq(w.tick, 101); // 100 nhịp di chuyển (30 cm/s) + 1 nhịp kết thúc
});

test('lùi, rẽ phải/trái, quay về hướng', () => {
  const { w } = runProg('robot.backward(20)\nrobot.turn_right(90)\nrobot.forward(30)\nrobot.turn_left(45)\nrobot.turn_to(270)');
  eq([w.robot.x, w.robot.y, w.robot.heading], [130, 80, 270]);
});

test('turn_to quay theo đường ngắn nhất', () => {
  const { w } = runProg('robot.turn_to(270)');
  eq(w.robot.heading, 270);
  ok(w.tick <= 62, 'quay 90° sang trái (≈60 nhịp), nhận ' + w.tick);
});

test('vẽ hình vuông: khép kín, 4 nét, về đúng chỗ cũ', () => {
  const { w } = runProg('robot.pen_down()\nfor i in range(4):\n    robot.forward(60)\n    robot.turn_right(90)', canvas);
  eq([w.robot.x, w.robot.y, w.robot.heading], [120, 120, 0]);
  eq(w.trail.length, 4);
  eq(w.trail.map((s) => [s.x1, s.y1, s.x2, s.y2]), [[120, 120, 120, 180], [120, 180, 180, 180], [180, 180, 180, 120], [180, 120, 120, 120]]);
});

test('ngôi sao 5 cánh khép kín (sai số < 1e-9)', () => {
  const { w } = runProg('robot.pen_down()\nfor i in range(5):\n    robot.forward(80)\n    robot.turn_right(144)', canvas);
  near(w.robot.x, 120, 1e-9); near(w.robot.y, 120, 1e-9);
  eq(w.trail.length, 5);
});

test('màu và độ dày bút', () => {
  const { w } = runProg('robot.pen_color("đỏ")\nrobot.pen_width(5)\nrobot.pen_down()\nrobot.forward(10)\nrobot.pen_color("blue")\nrobot.forward(10)', canvas);
  eq(w.trail.map((s) => [s.color, s.width]), [['#E5383B', 5], ['#2F6FEB', 5]]);
});

test('nhấc bút thì không vẽ; xóa hình vẽ', () => {
  const { w } = runProg('robot.pen_down()\nrobot.forward(10)\nrobot.pen_up()\nrobot.forward(10)\nrobot.pen_down()\nrobot.turn_right(90)\nrobot.forward(5)', canvas);
  eq(w.trail.length, 2);
  const r2 = runProg('robot.pen_down()\nrobot.forward(10)\nrobot.clear_drawing()', canvas);
  eq(r2.w.trail.length, 0);
});

test('va tường: dừng sát tường, đếm 1 va chạm, chương trình vẫn chạy tiếp', () => {
  const { w, state, out } = runProg('robot.forward(500)\nprint("tiếp", robot.y(), robot.is_bumped())');
  eq(state, 'done');
  near(w.robot.y, 189, 1e-6);
  eq(w.collisions, 1);
  eq(out, 'tiếp 189.0 True\n');
});

test('cảm biến vị trí, hướng, khoảng cách', () => {
  const { out } = runProg('print(robot.x(), robot.y(), robot.heading(), robot.distance())\nrobot.turn_right(90)\nrobot.forward(39)\nprint(robot.x(), robot.heading(), robot.distance(), robot.is_bumped())');
  eq(out, '100.0 100.0 0 89.0\n139.0 90 50.0 False\n');
});

test('cảm biến màu đọc điểm mốc A', () => {
  // cảm biến nằm trước tâm robot 8 cm -> tâm ở (50, 142) thì cảm biến ở đúng tâm điểm A (50, 150)
  const src = 'print(robot.color())\nrobot.turn_to(270)\nrobot.forward(50)\nrobot.turn_to(0)\nrobot.forward(42)\nprint(robot.color(), robot.brightness())';
  const { out } = runProg(src);
  const lines = out.trim().split('\n');
  eq(lines[0], 'white');
  eq(lines[1].split(' ')[0], 'orange');
});

test('wait(1) kéo dài đúng 60 nhịp', () => {
  const { w } = runProg('robot.wait(1)');
  eq(w.tick, 61);
  const r2 = runProg('import time\ntime.sleep(0.5)\nprint(round(time.time(), 2))');
  eq(r2.out, '0.5\n');
});

test('set_speed(100): đi 60 cm mất 60 nhịp', () => {
  const { w } = runProg('robot.set_speed(100)\nrobot.forward(60)');
  eq(w.tick, 61);
});

test('drive() chạy tiếp sau khi chương trình kết thúc, dừng khi bị tường chặn', () => {
  const { w, state } = runProg('robot.drive(100)');
  eq(state, 'done');
  near(w.robot.y, 189, 1e-6);
  eq(w.robot.motion, null);
});

test('drive + stop theo cảm biến khoảng cách', () => {
  const { w, out } = runProg('robot.drive(50)\nwhile robot.distance() > 20:\n    pass\nrobot.stop()\nprint(robot.distance())');
  ok(w.robot.y > 168 && w.robot.y < 170, 'dừng trước tường ~20cm, y=' + w.robot.y);
  ok(out.startsWith('19.') || out.startsWith('20.'), out);
});

test('while True không treo: mỗi nhịp chạy giới hạn lệnh, Dừng ngay được', () => {
  const r = new Runner(grid, {});
  r.start('x = 0\nwhile True:\n    x += 1');
  const t0 = Date.now();
  for (let i = 0; i < 300; i++) r.tick();
  const ms = Date.now() - t0;
  eq(r.state, 'running');
  ok(ms < 3000, `300 nhịp mất ${ms} ms`);
  r.stop();
  eq(r.state, 'stopped');
  r.tick();
  eq(r.state, 'stopped');
});

test('vòng lặp vô hạn có print: số dòng mỗi nhịp có giới hạn', () => {
  let lines = 0;
  const r = new Runner(grid, { onOutput: () => { lines++; } });
  r.start('while True:\n    print("hi")');
  r.tick();
  ok(lines > 10 && lines < 1000, 'số dòng in trong 1 nhịp: ' + lines);
  r.stop();
});

test('tất định: chạy 2 lần cho kết quả giống hệt (kể cả random có seed)', () => {
  const src = 'import random\nrobot.pen_down()\nfor i in range(20):\n    robot.forward(random.randint(5, 40))\n    robot.turn_right(random.randint(30, 170))\n    if robot.is_bumped():\n        robot.backward(10)';
  const a = runProg(src, canvas).w.snapshot();
  const b = runProg(src, canvas).w.snapshot();
  eq(a, b);
  ok(a.trail.length > 5);
});

test('tốc độ phát 0.5×/1×/4× không làm đổi kết quả', () => {
  const src = 'robot.pen_down()\nfor i in range(6):\n    robot.forward(40)\n    robot.turn_left(60)\nrobot.drive(30)\nrobot.wait(0.7)\nrobot.stop()';
  const snaps = [0.5, 1, 4].map((speed) => {
    const r = new Runner(canvas, {});
    r.start(src);
    let guard = 0;
    while (r.state === 'running' && guard++ < 100000) r.advance(16.7, speed);
    return r.world.snapshot();
  });
  eq(snaps[0], snaps[1]);
  eq(snaps[1], snaps[2]);
});

test('lỗi khi chạy: dừng lại, báo đúng dòng, robot đứng yên', () => {
  const { r, state } = runProg('robot.forward(10)\nrobot.foward(10)');
  eq(state, 'error');
  eq(r.error.line, 2);
  eq(r.error.code, 'module_no_attr');
  eq(r.error.params.suggestion, 'forward');
});

test('lỗi cú pháp: không chạy, báo dòng', () => {
  const r = new Runner(grid, {});
  const okStart = r.start('for i in range(3)\n    robot.forward(10)');
  eq(okStart, false);
  eq(r.state, 'error');
  eq([r.error.code, r.error.line], ['missing_colon', 1]);
});

test('kiểm tra đối số lệnh robot', () => {
  let res = runProg('robot.forward("50")');
  eq([res.state, res.r.error.code], ['error', 'robot_need_number']);
  res = runProg('robot.forward()');
  eq(res.r.error.code, 'robot_arg_count');
  res = runProg('robot.pen_color("tím than")');
  eq(res.r.error.code, 'robot_bad_color');
  res = runProg('robot.forward(cm=20)');
  eq([res.state, res.w.robot.y], ['done', 120]);
});

test('Tạm dừng / tiếp tục giữ nguyên trạng thái', () => {
  const r = new Runner(grid, {});
  r.start('robot.forward(50)');
  for (let i = 0; i < 30; i++) r.tick();
  r.pause();
  const y = r.world.robot.y;
  for (let i = 0; i < 30; i++) r.tick();
  eq(r.world.robot.y, y);
  r.resume();
  while (r.state === 'running') r.tick();
  eq(r.world.robot.y, 150);
});

test('Đặt lại đưa robot về vị trí xuất phát, xóa nét vẽ', () => {
  const r = new Runner(canvas, {});
  r.runHeadless('robot.pen_down()\nrobot.forward(30)');
  ok(r.world.trail.length === 1);
  r.reset();
  eq([r.world.robot.x, r.world.robot.y, r.world.trail.length, r.state], [120, 120, 0, 'idle']);
});

test('dòng đang chạy được báo đúng (để tô sáng khối/dòng)', () => {
  const r = new Runner(grid, {});
  r.start('robot.forward(20)\nrobot.turn_right(90)\nrobot.forward(20)');
  r.tick();
  eq(r.currentLine(), 1);
  for (let i = 0; i < 45; i++) r.tick();
  eq(r.currentLine(), 2);
});

// ---------------------------------------------------------------- hộp đen (2.21.0-beta.10)
function runBox(src, field = grid, maxTicks = 60 * 120) {
  const r = new Runner(field, {});
  r.start(src);
  const box = new BlackBox().attach(r);
  let t = 0;
  while (r.state === 'running' && t < maxTicks) { r.tick(); t++; }
  return { r, sum: box.finish(r.state === 'done' ? 'finished' : r.state) };
}
const L = (...lines) => lines.join('\n');

test('hộp đen: quãng đường, góc quay, số lệnh, lý do dừng', () => {
  const { sum } = runBox(L('robot.forward(50)', 'robot.turn_right(90)', 'robot.forward(20)'));
  near(sum.distance, 70, 1);
  near(sum.turned, 90, 1);
  eq(sum.commands, 3);
  eq(sum.end.reason, 'finished');
  eq(sum.collisions, 0);
  ok(sum.seconds > 3, 'thời gian ' + sum.seconds);
  const last = sum.path[sum.path.length - 1];
  eq([Math.round(last[1]), Math.round(last[2])], [120, 150]);
});

test('hộp đen: chuỗi giá trị của biến (bỏ qua hàm, module robot)', () => {
  const { sum } = runBox(L('def f():', '    pass', 'dem = 0', 'for i in range(3):', '    dem = dem + 1', '    robot.forward(5)', 'ten = "xong"'));
  const dem = sum.vars.find((v) => v.name === 'dem');
  ok(dem, 'có biến dem');
  eq(dem.values, ['1', '2', '3']);   // dem = 0 rồi dem = 1 trong cùng một nhịp: chỉ thấy giá trị sau
  ok(sum.vars.find((v) => v.name === 'ten').values.includes("'xong'"));
  ok(!sum.vars.find((v) => v.name === 'f' || v.name === 'robot'), 'không ghi hàm / robot');
});

test('hộp đen: đếm va chạm khi đâm vào tường', () => {
  const { sum } = runBox('robot.forward(400)');
  ok(sum.collisions >= 1, 'va chạm ' + sum.collisions);
});

test('hộp đen: không làm thay đổi kết quả mô phỏng (tất định)', () => {
  const src = L('for i in range(4):', '    robot.forward(30)', '    robot.turn_left(90)');
  const a = runProg(src);
  const { r } = runBox(src);
  eq([r.world.robot.x, r.world.robot.y, r.world.robot.heading, r.world.tick], [a.w.robot.x, a.w.robot.y, a.w.robot.heading, a.w.tick]);
});

test('bóng ma: đường đi gọn + nội suy vị trí theo nhịp', () => {
  const { sum } = runBox('robot.forward(60)');
  const p = compactPath(sum.path, 10);
  ok(p.length <= 12, 'số điểm ' + p.length);
  eq(p[0].slice(1, 3), [100, 100]);
  const mid = ghostAt(p, 60);
  near(mid.y, 130, 3);
  eq(mid.done, false);
  eq(ghostAt(p, 99999).done, true);
  eq(ghostAt([], 5), null);
});

await run('Mô phỏng + bộ thực thi');
