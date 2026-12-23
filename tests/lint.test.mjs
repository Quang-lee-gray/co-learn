// Kiểm thử: kiểm tra code khi đang gõ (lint) + thông báo lỗi thân thiện cho mọi lỗi điển hình.
import { readdirSync, readFileSync } from 'node:fs';
import { test, eq, ok, run } from './lib/assert.mjs';
import { lintPython } from '../src/lang/lint.js';
import { friendlyError, friendlyDiagnostic, tracebackContext } from '../src/lang/friendly.js';
import { runPython } from './lib/runpy.mjs';
import { compile } from '../src/lang/index.js';

const lint = (src) => lintPython(src).map((d) => ({ line: d.line, col: d.col, sev: d.severity, code: d.err.code, p: d.err.params }));
const one = (src) => { const r = lint(src); eq(r.length, 1, 'số chẩn đoán cho: ' + src + ' => ' + JSON.stringify(r)); return r[0]; };

test('chương trình đúng: không có chẩn đoán nào', () => {
  const programs = [
    'robot.forward(50)\nrobot.turn_right(90)\n',
    'CELL = 50\nrobot.set_speed(100)\nwhile robot.color() != "green":\n    robot.turn_left(90)\n    while robot.distance() < CELL / 2:\n        robot.turn_right(90)\n    robot.forward(CELL)\n',
    'import math\ndef go_to(x, y, short=0):\n    dx = x - robot.x()\n    dy = y - robot.y()\n    robot.turn_to(math.degrees(math.atan2(dx, dy)) % 360)\n    robot.forward(math.hypot(dx, dy) - short)\nBINS = {"red": 50, "green": 130}\nfor cx in [55, 85]:\n    go_to(cx, 170)\n    color = robot.object_color()\n    if color == "none":\n        break\n    go_to(BINS[color], 170)\n',
    'count = 0\non_black = False\nrobot.drive(40)\nwhile robot.color() != "green":\n    if robot.brightness() < 50 and not on_black:\n        count += 1\n        on_black = True\n    elif robot.brightness() >= 50:\n        on_black = False\nrobot.stop()\nprint(f"Có {count} vạch")\n',
    'from robot import *\nforward(10)\nturn_left(90)\n',
    'import random\nnums = [random.randint(1, 6) for _ in range(5)]\nsquares = {n: n * n for n in nums}\nprint(sorted(nums, key=lambda v: -v), squares)\ntry:\n    x = int("a")\nexcept ValueError as err:\n    print(err)\n',
    'def tong(*so, **kw):\n    global dem\n    dem = len(so)\n    return sum(so)\nprint(tong(1, 2, 3))\n',
  ];
  for (const p of programs) eq(lint(p), [], p);
});

test('các file mẫu Python đúng không có lỗi (chỉ có thể có lưu ý)', () => {
  const dir = new URL('./py-cases/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.py'))) {
    const errs = lint(readFileSync(new URL(f, dir), 'utf8')).filter((d) => d.sev === 'error');
    eq(errs, [], f);
  }
});

test('lỗi cú pháp: đúng dòng, đúng mã', () => {
  const d = one('x = 1\nfor i in range(3)\n    robot.forward(10)\n');
  eq([d.line, d.sev, d.code], [2, 'error', 'missing_colon']);
  eq(one('if x = 5:\n    pass\n').code, 'assign_in_condition');
  eq(one('print("chào)\n').code, 'unterminated_string');
  eq(one('robot.forward(10\nrobot.stop()\n').code, 'unclosed_paren');
});

test('lệnh robot gõ sai: báo lỗi và gợi ý tên đúng', () => {
  const d = one('robot.forward(10)\nrobot.foward(20)\n');
  eq([d.line, d.col, d.sev, d.code, d.p.suggestion], [2, 6, 'error', 'module_no_attr', 'forward']);
  const fe = friendlyDiagnostic(lintPython('robot.turnright(90)')[0], 'vi');
  ok(fe.hint.includes('robot.turn_right'), fe.hint);
});

test('quên dấu ngoặc sau lệnh robot', () => {
  const d = one('robot.forward\n');
  eq([d.sev, d.code, d.p.inTest], ['warning', 'lint_not_called', false]);
  const d2 = one('if robot.is_bumped:\n    robot.stop()\n');
  eq([d2.code, d2.p.inTest], ['lint_not_called', true]);
  ok(friendlyDiagnostic(lintPython('while not robot.is_bumped:\n    pass\n')[0], 'vi').message.includes('luôn được coi là đúng'));
});

test('so sánh màu bằng tên tiếng Việt / viết hoa / màu không có', () => {
  eq(one('if robot.color() == "đỏ":\n    pass\n').p.suggestion, 'red');
  eq(one('if robot.color() == "Red":\n    pass\n').p.suggestion, 'red');
  eq(one('if "xanh lá" == robot.object_color():\n    pass\n').p.suggestion, 'green');
  eq(one('if robot.color() == "tím than":\n    pass\n').code, 'lint_color_unknown');
  eq(lint('if robot.object_color() == "none":\n    pass\n'), []);
});

test('tên chưa được gán giá trị (gõ sai tên biến), quên import', () => {
  const d = one('so_buoc = 5\nrobot.forward(so_buco)\n');
  eq([d.code, d.p.suggestion, d.sev], ['lint_undefined', 'so_buoc', 'warning']);
  const m = one('print(math.sqrt(4))\n');
  eq(m.code, 'lint_undefined');
  ok(friendlyDiagnostic(lintPython('print(math.sqrt(4))')[0], 'vi').hint.includes('import math'));
});

test('sai số giá trị của lệnh robot; thư viện không có; hàm không có trong thư viện', () => {
  eq(one('robot.forward()\n').code, 'robot_arg_count');
  eq(one('robot.turn_left(90, 2)\n').code, 'robot_arg_count');
  eq(lint('robot.forward(cm=5)\n'), []);
  eq(one('import numpy\n').code, 'no_module');
  const s = one('import math\nprint(math.sqr(4))\n');
  eq([s.code, s.p.suggestion], ['module_no_attr', 'sqrt']);
});

test('mọi lỗi điển hình (37 ca) đều có lời giải thích riêng bằng tiếng Việt và tiếng Anh', () => {
  const dir = new URL('./py-errors/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.py'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    let err = null;
    try { compile(src); } catch (e) { err = e; }
    if (!err) err = runPython(src).error;
    ok(err, f + ': phải có lỗi');
    const errObj = err.isPySyntaxError ? err : { type: { name: err.kind }, code: err.code, params: err.params, message: err.message || '', line: err.line };
    for (const lang of ['vi', 'en']) {
      const fe = friendlyError(errObj, lang);
      if (err.code) ok(!fe.message.startsWith(err.kind + ':'), `${f} (${lang}): thiếu lời giải thích riêng (code=${err.code})`);
      else ok(fe.hint.includes('raise'), `${f} (${lang}): lỗi do raise phải có gợi ý`);
      ok(fe.title && fe.message, `${f} (${lang}): thiếu tiêu đề/nội dung`);
      ok(!/undefined|\$\{|\[object/.test(fe.title + fe.message + fe.hint), `${f} (${lang}): thông báo hỏng: ${fe.message} | ${fe.hint}`);
      if (lang === 'vi') ok(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(fe.message + fe.hint), `${f}: phải là tiếng Việt có dấu`);
    }
  }
});

test('lỗi trong hàm: cho biết tên hàm và dòng gọi hàm', () => {
  const r = runPython('def ve(canh):\n    robot_x = 10 / canh\n\nve(5)\nve(0)\n');
  eq([r.error.kind, r.error.line], ['ZeroDivisionError', 2]);
  eq(tracebackContext(r.error, 'vi'), 'Lỗi xảy ra bên trong hàm `ve` (được gọi ở dòng 5).');
  eq(tracebackContext(runPython('x = 1 / 0\n').error, 'vi'), '');
});

await run('Kiểm tra khi gõ + lỗi thân thiện');
