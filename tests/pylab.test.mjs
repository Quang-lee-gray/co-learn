// Level 3 — lập trình Python thuần (không robot): bộ chạy, thư viện rùa vẽ (turtle), chấm bài bằng bộ test / so hình,
// và mọi bài học Python: lời giải mẫu đạt 3 sao, code khởi đầu chưa đạt.
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { PyRunner } from '../src/pylab/pyRunner.js';
import { TurtleWorld, turtleColor } from '../src/pylab/turtle.js';
import { runOnce, compareDrawings, gradePy, normalizeOutput, lessonCases } from '../src/pylab/grade.js';
import { normalizePyLesson } from '../src/pylab/lessonModel.js';
import { readFileSync, readdirSync } from 'node:fs';
import { friendlyError } from '../src/lang/friendly.js';

const SQ = 'import turtle\nfor i in range(4):\n    turtle.forward(100)\n    turtle.left(90)';

test('bộ chạy: print / input từ bộ test (không in câu hỏi), EOFError khi thiếu dữ liệu, dừng vòng lặp vô hạn, giới hạn kết quả', () => {
  eq(runOnce('a = int(input())\nb = int(input())\nprint(a + b)', '3\n4').output, '7\n');
  eq(runOnce('a, b = map(int, input().split())\nprint(a * b)', '6 7').output, '42\n');
  eq(runOnce('n = input("Nhập tên: ")\nprint("Chào", n)', 'Lan').output, 'Chào Lan\n', 'câu hỏi của input() không in khi chấm');
  const eof = runOnce('a = input()\nb = input()', '1');
  eq([eof.state, eof.error.type.name, eof.error.code], ['error', 'EOFError', 'eof_input']);
  ok(/input\(\)/.test(friendlyError(eof.error, 'vi').message), 'lời báo thân thiện');
  const loop = runOnce('while True:\n    pass', '', { timeLimit: 0.3 });
  eq([loop.timedOut, loop.state], [true, 'stopped']);
  const big = runOnce('while True:\n    print("x" * 1000)', '', { timeLimit: 5 });
  ok(big.output.length <= 201000 && big.output.length >= 200000, 'in vô hạn: dừng ở 200 000 ký tự');
  // không có robot ở Level 3
  eq(runOnce('robot.forward(10)').error.type.name, 'NameError');
  eq(runOnce('import robot').error.type.name, 'ModuleNotFoundError');
});

test('bộ chạy (chạy thử): input() chờ học sinh gõ, rùa đi có hoạt hình, tạm dừng / dừng', () => {
  const out = [];
  let asked = null;
  const r = new PyRunner({ onOutput: (t) => out.push(t), onInput: (p) => { asked = p; } });
  r.start('x = input("Tên em? ")\nprint("Chào " + x)');
  r.tick();
  eq([asked, r.inputRequest !== null, r.advance(1000)], ['Tên em? ', true, 0], 'đứng chờ nhập');
  r.provideInput('Minh');
  for (let i = 0; i < 5 && r.state === 'running'; i++) r.tick();
  eq([r.state, out.join('')], ['done', 'Tên em? Minh\nChào Minh\n']);
  const a = new PyRunner({});
  a.start(SQ);
  let n = 0;
  while (a.state === 'running' && n < 5000) { a.tick(); n++; }
  ok(a.state === 'done' && n > 20 && n < 200, 'hoạt hình hình vuông: ' + n + ' nhịp');
  eq(a.world.items.length, 4);
  const b = new PyRunner({});
  b.start('import turtle\nturtle.speed(0)\nfor i in range(36):\n    turtle.forward(10)\n    turtle.left(10)');
  b.tick(); b.tick();
  eq(b.state, 'done', 'speed(0): vẽ ngay');
  const c = new PyRunner({});
  c.start(SQ); c.tick(); c.pause(); c.tick();
  eq(c.state, 'paused'); c.resume(); c.stop();
  eq(c.state, 'stopped');
});

test('rùa vẽ: tọa độ / hướng như Python, goto, setheading, circle, dot, tô màu, nhiều rùa, màu sai báo lỗi thân thiện', () => {
  const r = runOnce('import turtle\nturtle.forward(100)\nturtle.left(90)\nturtle.forward(50)\nprint(turtle.position(), turtle.heading())\nturtle.goto(-30, 20)\nturtle.setheading(180)\nprint(turtle.xcor(), turtle.ycor(), turtle.heading())');
  eq(r.output, '(100.0, 50.0) 90.0\n-30.0 20.0 180.0\n');
  eq(r.world.items.map((i) => [i.x1, i.y1, i.x2, i.y2]), [[0, 0, 100, 0], [100, 0, 100, 50], [100, 50, -30, 20]]);
  const pu = runOnce('from turtle import *\npenup()\nforward(50)\npendown()\nforward(50)\nhome()');
  eq(pu.world.items.map((i) => [i.x1, i.x2]), [[50, 100], [100, 0]], 'nhấc bút: không vẽ; home() về giữa');
  const c = runOnce('import turtle\nturtle.circle(50)\nprint(turtle.position())');
  eq(c.output, '(0.0, 0.0)\n', 'đi hết vòng tròn quay về chỗ cũ');
  const ys = c.world.items.flatMap((i) => [i.y1, i.y2]);
  near(Math.max(...ys), 100, 0.5, 'tâm ở bên trái rùa: đỉnh vòng tròn y = 100');
  const fill = runOnce('import turtle\nt = turtle.Turtle()\nt.color("red", "gold")\nt.begin_fill()\nfor i in range(3):\n    t.forward(60)\n    t.left(120)\nt.end_fill()\nt.dot(12, "blue")\nturtle.bgcolor("lightblue")');
  const kinds = fill.world.items.map((i) => i.t);
  eq([kinds[0], kinds.filter((k) => k === 'line').length, kinds[kinds.length - 1]], ['fill', 3, 'dot'], 'vùng tô nằm dưới nét vẽ');
  eq([fill.world.items[0].color, fill.world.items[1].color, fill.world.items[4].r, fill.world.bg], ['#F59F00', '#E03131', 6, '#A5D8FF']);
  const two = runOnce('import turtle\na = turtle.Turtle()\nb = turtle.Turtle()\nb.left(90)\na.forward(30)\nb.forward(30)\nprint(a.position(), b.position())');
  eq(two.output, '(30.0, 0.0) (0.0, 30.0)\n', 'mỗi rùa một bút riêng');
  eq([turtleColor('#f80'), turtleColor('Red'), turtleColor(' navy ')], ['#FF8800', '#E03131', '#1B2A78']);
  const bad = runOnce('import turtle\nturtle.color("bluee")');
  eq([bad.error.type.name, bad.error.code], ['ValueError', 'turtle_color']);
  ok(/bluee/.test(friendlyError(bad.error, 'vi').message), friendlyError(bad.error, 'vi').message);
  const w = new TurtleWorld({ animate: false });
  ok(!w.used, 'chưa dùng rùa: giao diện không cần hiện khung vẽ');
});

test('so hình vẽ: vẽ theo thứ tự / điểm bắt đầu khác vẫn đúng; thiếu nét, thừa nét, sai màu (khi bài yêu cầu) thì sai', () => {
  const ref = runOnce(SQ).world;
  // cùng hình vuông, đi từ góc khác và theo chiều ngược lại
  const other = runOnce('import turtle\nturtle.penup()\nturtle.goto(100, 0)\nturtle.setheading(90)\nturtle.pendown()\nfor i in range(4):\n    turtle.forward(100)\n    turtle.left(90)').world;
  ok(compareDrawings(other, ref).ok, 'cùng hình');
  // một cạnh vẽ thành hai nửa
  const split = runOnce('import turtle\nturtle.forward(50)\nturtle.forward(50)\nfor i in range(3):\n    turtle.left(90)\n    turtle.forward(100)').world;
  ok(compareDrawings(split, ref).ok, 'chia nét vẫn đúng');
  const half = runOnce('import turtle\nturtle.forward(100)').world;
  const r = compareDrawings(half, ref);
  ok(!r.ok && r.missing > 0.5 && r.extra === 0, 'thiếu nét');
  const more = runOnce(SQ + '\nturtle.right(45)\nturtle.forward(50)').world;
  ok(!compareDrawings(more, ref).ok, 'thừa nét');
  const red = runOnce('import turtle\nturtle.pencolor("red")\n' + SQ.split('\n').slice(1).join('\n')).world;
  ok(compareDrawings(red, ref).ok && !compareDrawings(red, ref, { colors: true }).ok, 'màu chỉ tính khi bài yêu cầu');
});

test('chấm bài: 1 sao = đúng mọi bộ test (kết quả lấy từ lời giải nếu không ghi sẵn); sao thêm theo điều kiện; khoảng trắng cuối dòng không tính', () => {
  eq(normalizeOutput('a  \nb\n\n'), 'a\nb');
  const L = normalizePyLesson({ id: 't-sum', kind: 'py', level: 31, examples: [{ input: '3\n4', output: '7' }], tests: [{ input: '10\n-2' }, { input: '0\n0' }],
    solution: 'a = int(input())\nb = int(input())\nprint(a + b)', stars2: [{ type: 'mustUse', features: ['variable'] }], stars3: [{ type: 'maxLines', count: 3 }] });
  eq(lessonCases(L).map((c) => [c.output.trim(), c.hidden]), [['7', false], ['8', true], ['0', true]]);
  const g = (src) => gradePy(L, src);
  eq(g('a = int(input())\nb = int(input())\nprint(a + b)').stars, 3);
  eq(g('print(int(input()) + int(input()))').stars, 1, 'đúng nhưng không dùng biến: 1 sao');
  const cheat = g('print(7)');
  eq([cheat.passed, cheat.cases.length, cheat.cases[1].ok, cheat.cases[1].hidden], [false, 2, false, true], 'in sẵn đáp án ví dụ: sai ở bộ test ẩn');
  const err = g('print(a + b)');
  eq([err.passed, err.cases[0].error.type.name], [false, 'NameError']);
  const G = normalizePyLesson({ id: 't-sq', kind: 'py', level: 35, graphics: true, solution: SQ, stars2: [{ type: 'mustUse', features: ['for'] }], stars3: [{ type: 'mustCall', name: 'left' }] });
  eq(gradePy(G, SQ).stars, 3);
  eq(gradePy(G, 'import turtle\nturtle.forward(100)\nturtle.left(90)\nturtle.forward(100)\nturtle.left(90)\nturtle.forward(100)\nturtle.left(90)\nturtle.forward(100)').stars, 1, 'đúng hình, không dùng for');
  eq(gradePy(G, 'import turtle\nturtle.forward(100)').stars, 0);
});

// ---------------------------------------------------------------- các bài học Level 3
// (kho bài lessonRegistry.js nhập JSON kiểu esbuild — ở đây đọc thẳng tệp như các kiểm thử khác)
const DATA = new URL('../src/data/', import.meta.url);
const CHAPTERS = JSON.parse(readFileSync(new URL('levels.json', DATA), 'utf8'));
const DEFS = readdirSync(new URL('lessons/', DATA)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL('lessons/' + f, DATA), 'utf8')));
const pyLessons = DEFS.filter((d) => d.kind === 'py').map(normalizePyLesson).sort((a, b) => a.level - b.level || a.order - b.order);
const getChapters = (track) => CHAPTERS.filter((c) => c.track === track);
const trackOf = (lv) => (CHAPTERS.find((c) => c.level === lv) || {}).track;

test('lộ trình Level 3: 5 chương Python thuần, mỗi chương ≥ 5 bài; chỉ có bài Python (không robot); đủ gợi ý, đề bài, ví dụ', () => {
  const chapters = getChapters('python');
  eq(chapters.map((c) => c.level), [31, 32, 33, 34, 35]);
  for (const c of chapters) ok(pyLessons.filter((l) => l.level === c.level).length >= 5, 'chương ' + c.level);
  ok(DEFS.filter((d) => trackOf(d.level) === 'python').every((d) => d.kind === 'py'), 'Level 3 chỉ có bài Python thuần');
  ok(pyLessons.every((l) => trackOf(l.level) === 'python'), 'bài Python nằm trong chương của Level 3');
  ok(pyLessons.length >= 28, 'đủ bài: ' + pyLessons.length);
  for (const l of pyLessons) {
    ok(l.title.vi && l.title.en && l.goal.vi && l.goal.en && l.intro.vi, l.id + ': tiêu đề / đề bài');
    eq(l.hints.length, 3, l.id + ': 3 gợi ý');
    ok(l.hints.every((h) => h.vi && h.en), l.id + ': gợi ý đủ 2 thứ tiếng');
    ok(l.graphics || l.examples.length >= 1, l.id + ': có ví dụ');
    // bài không có dữ liệu vào (vd in lời chào) chỉ cần một ca
    const noInput = [...l.examples, ...l.tests].every((c) => !c.input);
    ok(l.graphics || noInput || l.examples.length + l.tests.length >= 3, l.id + ': ít nhất 3 bộ test');
    ok(!/\brobot\b/.test(l.solution.python + l.starter.python), l.id + ': không dùng robot');
    ok(l.stars2.length >= 1 && l.stars3.length >= 1, l.id + ': điều kiện 2 và 3 sao');
  }
  ok(pyLessons.filter((l) => l.graphics).length >= 5, 'có chương đồ họa');
});

for (const l of pyLessons) {
  test(`bài ${l.id}: lời giải mẫu đạt 3 sao, chạy không lỗi; code khởi đầu chưa đạt`, () => {
    for (const c of lessonCases(l)) ok(!c.refError, `${l.id}: lời giải lỗi với dữ liệu ${JSON.stringify(c.input)}: ${c.refError && (c.refError.message || c.refError)}`);
    // ví dụ ghi sẵn kết quả phải khớp lời giải
    for (const e of l.examples) if (e.output !== null) eq(normalizeOutput(runOnce(l.solution.python, e.input).output), normalizeOutput(e.output), l.id + ': ví dụ khớp lời giải');
    const g = gradePy(l, l.solution.python);
    eq([g.passed, g.stars], [true, 3], l.id + ': lời giải ' + JSON.stringify([...g.items.stars2, ...g.items.stars3].filter((x) => !x.ok).map((x) => x.check)));
    eq(gradePy(l, l.starter.python).passed, false, l.id + ': code khởi đầu không được đạt sẵn');
  });
}

await run('Level 3: Python thuần, rùa vẽ, chấm bằng bộ test');
