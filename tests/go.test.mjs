// Kiểm thử bộ khối VEXcode GO của Level 1 (bản 2.21): bảng lệnh đúng các nhóm / khối của VEXcode GO, khối sinh Python
// chạy đúng trên mô phỏng (đi / rẽ / tốc độ / giới hạn thời gian, Eye Sensor, LED Bumper, nam châm, Inertial, đồng hồ,
// Bảng in), nhiều kịch bản song song (khi nhận tin, phát tin và chờ, khi đồng hồ >, dừng chương trình), danh sách 1–2 chiều.
// Chạy: node tests/go.test.mjs
import Blockly from 'blockly/core';
import 'blockly/blocks';
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { BLOCK_DEFS, TOOLBOX_CATEGORIES } from '../src/ui/blocks/definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from '../src/ui/blocks/messages.js';
import { setupGenerators, generatePython } from '../src/ui/blocks/generators.js';
import { expandBlocks } from '../src/lessons/compactBlocks.js';
import { Runner } from '../src/runtime/runner.js';
import { normalizeField } from '../src/engine/field.js';
import { normalizeSabotage } from '../src/engine/world.js';

Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES.en, BLOCK_MSGS.en);
Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
setupGenerators();
const py = (state) => { const ws = new Blockly.Workspace(); try { Blockly.serialization.workspaces.load(state, ws); return generatePython(ws).code; } finally { ws.dispose(); } };
const num = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const FIELD = { id: 't', width: 300, height: 300, background: '#FFFFFF', border: true, start: { x: 150, y: 50, heading: 0 } };
function runProgram(compact, extraTops = [], field = FIELD) {
  const state = expandBlocks(compact);
  for (const t of extraTops) state.blocks.blocks.push(t);
  const src = py(state);
  let out = '';
  const r = new Runner(normalizeField(field), { onOutput: (t) => { out += t; } });
  const st = r.runHeadless(src, 60 * 120);
  return { r, out, st, src, w: r.world };
}

test('bảng lệnh = đúng 11 nhóm của VEXcode GO (Super Code Base 2.0), không còn khối tự chế cũ', () => {
  eq(TOOLBOX_CATEGORIES.map((c) => c.id), ['drivetrain', 'magnet', 'looks', 'sensing', 'console', 'events', 'control', 'operators', 'variables', 'functions', 'comments']);
  const types = TOOLBOX_CATEGORIES.flatMap((c) => (c.blocks || []).map((b) => b.type));
  for (const old of ['rb_forward', 'rb_follow_line', 'rb_junction_is', 'rb_pen_down', 'rb_grab', 'rb_distance', 'rb_say', 'rb_beep', 'rb_for_range'])
    ok(!types.includes(old), 'còn khối cũ ' + old);
  eq(TOOLBOX_CATEGORIES.find((c) => c.id === 'drivetrain').blocks.length, 18, '18 khối Drivetrain');
  eq(TOOLBOX_CATEGORIES.find((c) => c.id === 'sensing').blocks.length, 17, 'Eye 7 + Bumper 1 + Inertial 7 + Timer 2');
  eq(TOOLBOX_CATEGORIES.find((c) => c.id === 'operators').blocks.length, 14, '14 khối Operators');
  eq(TOOLBOX_CATEGORIES.find((c) => c.id === 'control').blocks.length, 11, '11 khối Control');
  // khối cũ vẫn đăng ký (mở dự án cũ)
  ok(BLOCK_DEFS.some((d) => d.type === 'rb_forward'), 'khối cũ vẫn mở được');
});

test('đi / rẽ theo cm và độ, tốc độ đi / rẽ riêng, inch, rẽ tới hướng, góc quay cộng dồn', () => {
  const a = runProgram([['go_drive_for', 'forward', 50, 'cm'], ['go_turn_for', 'right', 90], ['go_drive_for', 'reverse', 10, 'inches']]);
  eq(a.st, 'done');
  near(a.w.robot.y, 100, 0.01);
  near(a.w.robot.x, 150 - 25.4, 0.01, '10 inch = 25,4 cm');
  eq(a.w.inertialHeading(), 90);
  const b = runProgram([['go_set_turn_velocity', 100], ['go_turn_for', 'left', 90], ['go_turn_to_heading', 180], ['go_print', ['go_rotation']]]);
  eq(b.w.inertialHeading(), 180);
  eq(b.out, '-180', 'góc quay cộng dồn: rẽ trái 90 (−90), rồi từ hướng 270° tới 180° theo đường ngắn nhất (−90)');
  ok(b.w.time < 2.2, 'rẽ nhanh với tốc độ rẽ 100%: ' + b.w.time);
  const c = runProgram([['go_set_drive_timeout', 0.5], ['go_drive_for', 'forward', 500, 'cm'], ['go_print', ['go_drive_is_done']]]);
  ok(c.w.time < 0.7 && c.w.robot.y < 70, 'giới hạn thời gian lệnh đi: ' + c.w.time);
  eq(c.out, 'True');
});

test('đi cho đến khi gặp vật / va chạm; nút đệm được bấm; phát hiện va chạm', () => {
  const a = runProgram([['go_drive_until', 'forward', 'object'], ['go_print', ['go_eye_found_object']]]);
  ok(a.w.distance() <= 15 && a.w.distance() >= 10 && a.w.collisions === 0, 'dừng trước tường: ' + a.w.distance());
  eq(a.out, 'True');
  const b = runProgram([['go_drive_until', 'forward', 'crash'], ['go_print', ['go_bumper_pressed', 'bumper']]]);
  ok(b.w.collisions === 1, 'chạm tường');
  eq(b.out, 'True');
});

test('Eye Sensor nhìn xuống: thấy màu đỏ / xanh lá / xanh dương / không màu, độ sáng, sắc màu; đèn mắt tắt thì tối hơn', () => {
  const field = { ...FIELD, zones: [{ id: 'r', shape: 'rect', x: 140, y: 70, w: 20, h: 20, color: '#E03131' }, { id: 'g', shape: 'rect', x: 140, y: 120, w: 20, h: 20, color: '#2DA44E' }, { id: 'b', shape: 'rect', x: 140, y: 170, w: 20, h: 20, color: '#1C7ED6' }] };
  const prog = [
    ['go_print', ['go_eye_detects', 'none']], ['go_next_row'],
    ['go_drive_for', 'forward', 22, 'cm'], ['go_print', ['go_eye_detects', 'red']], ['go_next_row'], ['go_print', ['go_eye_hue']], ['go_next_row'],
    ['go_drive_for', 'forward', 50, 'cm'], ['go_print', ['go_eye_detects', 'green']], ['go_next_row'],
    ['go_drive_for', 'forward', 50, 'cm'], ['go_print', ['go_eye_detects', 'blue']], ['go_next_row'],
    ['go_print', ['go_eye_brightness']], ['go_next_row'], ['go_set_eye_light', 'off'], ['go_print', ['go_eye_brightness']],
  ];
  const r = runProgram(prog, [], field);
  const lines = r.out.split('\n');
  eq(lines.slice(0, 2), ['True', 'True']);
  ok(Number(lines[2]) <= 10 || Number(lines[2]) >= 350, 'sắc màu đỏ: ' + lines[2]);
  eq(lines.slice(3, 5), ['True', 'True']);
  ok(Number(lines[6]) < Number(lines[5]), 'tắt đèn mắt thì đo tối hơn: ' + lines.slice(5));
});

test('nam châm hút / thả đĩa; LED Bumper đổi màu', () => {
  const field = { ...FIELD, objects: [{ id: 'd1', type: 'disc', x: 150, y: 120, color: 'blue' }] };
  const r = runProgram([['go_set_eye_range', 'near'], ['go_drive_until', 'forward', 'object'], ['go_energize', 'magnet', 'boost'], ['go_drive_for', 'reverse', 30, 'cm'], ['go_energize', 'magnet', 'drop'], ['go_set_bumper_color', 'bumper', 'green']], [], field);
  const d = r.w.objects[0];
  ok(d.y < 115 && !d.held, 'đĩa đã được hút về rồi thả: ' + d.y);
  eq(r.w.robot.led, '#2F9E44');
});

test('nhiều kịch bản: khi nhận tin, phát tin và chờ, khi đồng hồ > … giây, đặt lại đồng hồ, dừng chương trình', () => {
  const recv = { type: 'go_when_receive', x: 400, y: 40, fields: { MSG: 'quay' }, next: { block: { type: 'go_turn_for', fields: { DIR: 'right' }, inputs: { DEG: num(90) }, next: { block: { type: 'go_print', inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'R' } } } } } } } } };
  const timer = { type: 'go_when_timer', x: 400, y: 300, inputs: { SECS: num(0.5) }, next: { block: { type: 'go_print', inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'T' } } } } } } };
  const a = runProgram([['go_broadcast_wait', 'quay'], ['go_print', 'A'], ['rb_wait', 1], ['go_print', 'B']], [recv, timer]);
  eq(a.out, 'TRAB', 'đồng hồ > 0,5 s (T) chạy song song lúc robot đang rẽ; nhận tin chạy xong (R) mới tới A rồi B');
  eq(a.w.inertialHeading(), 90);
  const b = runProgram([['go_broadcast', 'quay'], ['go_print', 'A']], [recv]);
  eq(b.out, 'AR', 'phát tin không chờ');
  const c = runProgram([['go_print', 'X'], ['go_stop_project'], ['go_print', 'Y']], [timer]);
  eq(c.out, 'X', 'dừng chương trình: dừng mọi kịch bản');
  ok(/robot\.on_event\('quay', when_I_receive_quay\)/.test(a.src) && /robot\.on_timer\(0\.5, when_timer\)/.test(a.src), a.src);
});

test('Bảng in: độ chính xác khi in, xuống dòng, xóa mọi dòng; danh sách 1 và 2 chiều đánh số từ 1; biến đúng/sai', () => {
  const r = runProgram([['go_set_print_precision', '0.01'], ['go_print', ['rb_arith', 1, 'DIV', 3]], ['go_next_row'], ['go_set_print_precision', 'all'], ['go_print', 0.5],
    ['go_next_row'], ['go_list_set', 'L'], ['go_list_replace', 2, 'L', 7], ['go_print', ['go_list_item', 2, 'L']], ['go_print', ['go_list_length', 'L']]]);
  eq(r.out, '0.33\n0.5\n73');
  ok(/L = \[0, 0, 0\]/.test(r.src), 'danh sách mặc định 3 số 0 như VEXcode GO');
});

test('màn hình bộ não: lệnh in / xuống dòng / màu chữ hiện lên màn hình, hiện hình, xóa mọi dòng xóa cả hình; cuộn khi quá 5 dòng', async () => {
  const { RobotScreen, SCREEN_ROWS, SCREEN_COLS, ICON_NAMES, ICONS } = await import('../src/engine/robotScreen.js');
  const r = runProgram([['go_print', 'Xin chao'], ['go_next_row'], ['go_set_font_color', 'red'], ['go_print', 7], ['go_show_image', 'heart']]);
  eq(r.out, 'Xin chao\n7', 'Bảng in vẫn như cũ');
  const sc = r.w.screen;
  ok(sc.used, 'đã dùng màn hình');
  eq(sc.text(), 'Xin chao\n7');
  eq(sc.rows()[1][0].c, 'red', 'chữ sau "đặt màu chữ đỏ" có màu đỏ');
  eq(sc.image, 'heart');
  const c = runProgram([['go_show_image', 'smile'], ['go_print', 'A'], ['go_clear_all_rows']]);
  eq([c.w.screen.text(), c.w.screen.image], ['', null], 'xóa mọi dòng xóa cả chữ lẫn hình');
  const fresh = runProgram([['go_drive_for', 'forward', 10, 'cm']]);
  ok(!fresh.w.screen.used, 'chương trình không in gì: màn hình không tự mở');
  // mô hình thuần: cuộn và cắt dòng dài
  const m = new RobotScreen();
  for (let i = 1; i <= 7; i++) { m.print('dong ' + i); m.nextRow(); }
  ok(m.rows().length <= SCREEN_ROWS && m.rows().length >= SCREEN_ROWS - 1, 'tối đa 5 dòng: ' + m.rows().length);
  ok(!m.text().includes('dong 1') && m.text().includes('dong 7'), 'cuộn lên khi hết chỗ');
  const v = m.version; m.print('x'.repeat(40)); ok(m.version > v, 'đổi nội dung tăng phiên bản');
  eq([...m.rows().at(-1).map((g) => g.s).join('')].length, SCREEN_COLS, 'dòng dài bị cắt vừa màn hình');
  for (const n of ICON_NAMES) { eq(ICONS[n].length, 8, n + ': 8 hàng'); ok(ICONS[n].every((row) => row.length === 8), n + ': 8 cột'); }
  // Python: tên hình sai báo lỗi rõ ràng
  const bad = new Runner(normalizeField(FIELD), {});
  const st = bad.runHeadless('robot.show_image("dragon")\n', 600);
  eq(st, 'error', 'tên hình lạ là lỗi');
});

test('màn hình bộ não – vẽ như VEX IQ: con trỏ dòng / cột, xóa dòng, xóa màn hình, cỡ chữ, màu bút / tô, độ dày, điểm / đoạn thẳng / hình chữ nhật / hình tròn', () => {
  const r = runProgram([
    ['go_screen_set_cursor', 3, 5], ['go_print', 'ABC'],
    ['go_screen_set_font', 'large'], ['go_screen_set_cursor', 1, 1], ['go_print', 'To'],
    ['go_screen_pen_color', 'yellow'], ['go_screen_fill_color', 'blue'], ['go_screen_pen_width', 3],
    ['go_screen_pixel', 1, 2], ['go_screen_line', 0, 0, 159, 107], ['go_screen_rect', 20, 30, 60, 40], ['go_screen_circle', 80, 54, 30],
  ]);
  eq(r.st, 'done', r.src);
  const sc = r.w.screen;
  const texts = sc.ops.filter((o) => o.t === 'text');
  eq(texts.map((o) => [o.s, o.f]), [['ABC', 'medium'], ['To', 'large']]);
  ok(texts[0].x > 30 && texts[0].y > 40, 'dòng 3 cột 5: ' + JSON.stringify(texts[0]));
  const shapes = sc.ops.filter((o) => o.t !== 'text').map((o) => o.t);
  eq(shapes, ['pixel', 'line', 'rect', 'circle']);
  const rect = sc.ops.find((o) => o.t === 'rect');
  eq([rect.x, rect.y, rect.w, rect.h, rect.c, rect.fill, rect.pw], [20, 30, 60, 40, 'yellow', 'blue', 3]);
  ok(/robot\.screen_draw_circle\(80, 54, 30\)/.test(r.src), 'Python sinh ra đúng tên lệnh');
  // màu tô cũng là nền sau chữ in (như VEX IQ); "không tô" thì chữ không có nền
  const bgr = runProgram([['go_screen_fill_color', 'green'], ['go_print', 'Hi'], ['go_screen_fill_color', 'none'], ['go_print', 'Yo']]);
  eq(bgr.w.screen.ops.map((o) => o.bg), ['green', 'none']);
  // xóa một dòng: chữ ở dòng đó mất; xóa màn hình: sạch, con trỏ về 1, 1
  const c = runProgram([['go_print', 'Mot'], ['go_next_row'], ['go_print', 'Hai'], ['go_screen_clear_row', 1]]);
  eq(c.w.screen.text(), 'Hai');
  const d = runProgram([['go_screen_rect', 1, 1, 5, 5], ['go_print', 'x'], ['go_screen_clear'], ['go_print', 'y']]);
  eq([d.w.screen.ops.length, d.w.screen.text(), d.w.screen.ops[0].x], [1, 'y', 2]);
  // vẽ mãi trong vòng lặp không làm danh sách nét phình to
  const big = new Runner(normalizeField(FIELD), {});
  eq(big.runHeadless('for i in range(2000):\n    robot.screen_draw_pixel(i % 160, i % 108)\n', 60 * 600), 'done');
  ok(big.world.screen.ops.length <= 600, 'giữ tối đa 600 nét');
  // tham số sai: lỗi dễ hiểu
  const bad = new Runner(normalizeField(FIELD), {});
  eq(bad.runHeadless('robot.screen_set_font("huge")\n', 600), 'error');
});

// ---------------------------------------------------------------- Sân bẫy (2.21.0-beta.13)
function runSab(src, sabotage, field = FIELD) {
  let out = '';
  const r = new Runner(normalizeField(field), { sabotage, onOutput: (t) => { out += t; } });
  const st = r.runHeadless(src, 60 * 120);
  return { r, out, st, w: r.world };
}

test('sân bẫy: không bật bẫy thì giống hệt trước; cấu hình lạ bị bỏ', () => {
  const a = runSab("robot.drive_for('forward', 100, 'cm')\nrobot.turn_for('right', 90)", null);
  eq([a.w.robot.x, a.w.robot.y, a.w.robot.heading], [150, 150, 90]);
  eq(normalizeSabotage({ noise: 0, slip: false }), null);
  eq(normalizeSabotage({ slip: 3, drop: 1, seed: 7 }), { noise: 0, slip: 1, battery: 0, drop: true, seed: 7 });
});

test('sân bẫy – pin yếu: robot chậm hẳn (vẫn đi đủ quãng nhờ đếm vòng bánh), bảng Lái báo pin thấp', () => {
  const base = runSab("robot.drive_for('forward', 100, 'cm')", null);
  const low = runSab("robot.drive_for('forward', 100, 'cm')", { battery: 1, seed: 3 });
  eq(Math.round(low.w.robot.y), 150, 'vẫn đi đủ 100 cm');
  ok(low.w.tick > base.w.tick * 1.9, `chậm hơn: ${low.w.tick} nhịp so với ${base.w.tick}`);
  eq(low.w.batteryPct(), 15);
  eq(base.w.batteryPct(), 100);
});

test('sân bẫy – sàn trơn: đi ngắn hơn lệnh, rẽ lệch; con quay đo đúng hướng thật nên "rẽ tới hướng" sửa được', () => {
  const s = runSab("robot.drive_for('forward', 100, 'cm')\nrobot.turn_for('right', 90)", { slip: 1, seed: 5 });
  const went = s.w.robot.y - 50;
  ok(went > 55 && went < 95, 'đi được ' + went.toFixed(1) + ' cm (lệnh 100)');
  ok(Math.abs(s.w.robot.heading - 90) > 0.5 && Math.abs(s.w.robot.heading - 90) < 25, 'rẽ lệch: ' + s.w.robot.heading.toFixed(1));
  // dùng con quay để rẽ đúng hướng
  const g = runSab("robot.drive_for('forward', 30, 'cm')\nrobot.turn_to_heading(90)\nrobot.turn_to_heading(90)\nrobot.turn_to_heading(90)\nrobot.print(robot.heading())", { slip: 1, seed: 5 });
  ok(Math.abs(g.w.robot.heading - 90) < Math.abs(s.w.robot.heading - 90), 'rẽ nhiều lần theo con quay thì gần đúng hơn: ' + g.w.robot.heading.toFixed(1));
  eq(Number(g.out.trim()), Math.round(g.w.robot.heading) % 360, 'con quay đọc đúng hướng thật');
  // tất định theo seed
  const s2 = runSab("robot.drive_for('forward', 100, 'cm')\nrobot.turn_for('right', 90)", { slip: 1, seed: 5 });
  eq([s2.w.robot.x, s2.w.robot.y, s2.w.robot.heading], [s.w.robot.x, s.w.robot.y, s.w.robot.heading]);
  const s3 = runSab("robot.drive_for('forward', 100, 'cm')\nrobot.turn_for('right', 90)", { slip: 1, seed: 6 });
  ok(s3.w.robot.y !== s.w.robot.y, 'seed khác -> kết quả khác');
});

test('sân bẫy – cảm biến nhiễu: đọc nhiều lần ra giá trị khác nhau quanh giá trị thật; giá trị thật bên trong sân không đổi', () => {
  const src = "for i in range(40):\n    print(robot.eye_brightness())\n    print(robot.distance())\n";
  const field = FIELD;   // tường bao quanh sân
  const n = runSab(src.replace(/robot.print\(robot.distance\(\)\)/, "robot.print(robot.distance())"), { noise: 1, seed: 9 }, field);
  const vals = n.out.trim().split(/\s+/).map(Number);
  const bright = vals.filter((_, i) => i % 2 === 0), dist = vals.filter((_, i) => i % 2 === 1);
  ok(new Set(bright).size > 4, 'độ sáng dao động: ' + [...new Set(bright)].slice(0, 8));
  ok(bright.every((b) => b >= 0 && b <= 100));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const real = n.w.eyeBrightness();
  ok(Math.abs(mean(bright) - real) < 4, `trung bình ${mean(bright).toFixed(1)} gần giá trị thật ${real}`);
  ok(new Set(dist).size > 4 && Math.abs(mean(dist) - n.w.distance()) < 6, `khoảng cách dao động quanh ${n.w.distance()} (trung bình ${mean(dist).toFixed(1)})`);
});

test('sân bẫy – va chạm làm rơi vật đang hút', () => {
  const field = { ...FIELD, objects: [{ id: 'd1', type: 'disc', x: 150, y: 120, color: 'blue' }] };
  const src = "robot.set_eye_range('near')\nrobot.drive_until('forward', 'object')\nrobot.energize('boost')\nrobot.drive_until('forward', 'crash')\n";
  const safe = runSab(src, null, field);
  ok(safe.w.objects[0].held, 'không bẫy: vẫn giữ đĩa');
  const trap = runSab(src, { drop: true, seed: 1 }, field);
  ok(!trap.w.objects[0].held && trap.w.robot.holding === null, 'va chạm: đĩa rơi');
});

await run('VEXcode GO (Level 1)');
