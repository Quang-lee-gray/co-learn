// Kiểm thử: khối lệnh sinh đúng Python, và cùng một chương trình viết bằng khối hay bằng Python
// cho kết quả mô phỏng GIỐNG HỆT nhau (vì dùng chung một bộ thực thi).
import { readFileSync, readdirSync } from 'node:fs';
import Blockly from 'blockly/core';
import 'blockly/blocks';
import { test, eq, ok, run } from './lib/assert.mjs';
import { BLOCK_DEFS } from '../src/ui/blocks/definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from '../src/ui/blocks/messages.js';
import { setupGenerators, generatePython } from '../src/ui/blocks/generators.js';
import { normalizeField } from '../src/engine/field.js';
import { Runner } from '../src/runtime/runner.js';
import { pyToBlocks, blockTypesOf, pythonSafeName as pyToBlocks_safe } from '../src/lang/pyToBlocks.js';
import { pythonSafeName } from '../src/ui/blocks/generators.js';
import { GO_CATEGORIES } from '../src/ui/blocks/goBlocks.js';
import { expandBlocks } from '../src/lessons/compactBlocks.js';
import { generateIQ } from '../src/ui/blocks/iqExport.js';
import { parse as parsePy } from '../src/lang/parser.js';

Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES.vi, BLOCK_MSGS.vi);
Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
setupGenerators();

const loadField = (id) => normalizeField(JSON.parse(readFileSync(new URL(`../src/data/fields/${id}.json`, import.meta.url), 'utf8')));
const grid = loadField('grid');
const canvas = loadField('canvas');

const num = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const txt = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });
const chain = (...blocks) => {
  for (let i = blocks.length - 2; i >= 0; i--) blocks[i].next = { block: blocks[i + 1] };
  return blocks[0];
};
const prog = (...body) => ({ blocks: { languageVersion: 0, blocks: [chain({ type: 'rb_start', x: 0, y: 0 }, ...body)] } });
const blk = (type, inputs, fields) => {
  const b = { type };
  if (inputs) b.inputs = inputs;
  if (fields) b.fields = fields;
  return b;
};
const repeat = (n, ...body) => blk('rb_repeat', { TIMES: typeof n === 'object' ? n : num(n), DO: { block: chain(...body) } });

function gen(state) {
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(state, ws);
  const r = generatePython(ws);
  ws.dispose();
  return r;
}

function simulate(src, field, maxTicks = 60 * 120) {
  let out = '';
  const r = new Runner(field, { onOutput: (t) => { out += t; } });
  const state = r.runHeadless(src, maxTicks);
  return { state, out, snap: r.world.snapshot(), err: r.error };
}

// [tên, khối, Python viết tay tương đương, sân]
const CASES = [
  ['hình vuông', prog(blk('rb_pen_down'), repeat(4, blk('rb_forward', { CM: num(50) }), blk('rb_turn_right', { DEG: num(90) }))),
    'robot.pen_down()\nfor i in range(4):\n    robot.forward(50)\n    robot.turn_right(90)\n', canvas],
  ['ngôi sao nhiều màu', prog(blk('rb_pen_width', { WIDTH: num(4) }), blk('rb_pen_down'),
    repeat(5, blk('rb_pen_color', null, { COLOR: 'orange' }), blk('rb_forward', { CM: num(70) }), blk('rb_pen_color', null, { COLOR: 'purple' }), blk('rb_turn_left', { DEG: num(144) }))),
    'robot.pen_width(4)\nrobot.pen_down()\nfor i in range(5):\n    robot.pen_color("orange")\n    robot.forward(70)\n    robot.pen_color("purple")\n    robot.turn_left(144)\n', canvas],
  ['đa giác với phép chia 360 / 6', prog(blk('rb_pen_down'), repeat(6, blk('rb_forward', { CM: num(40) }),
    blk('rb_turn_right', { DEG: { block: blk('rb_arith', { A: num(360), B: num(6) }, { OP: 'DIV' }) } }))),
    'robot.pen_down()\nfor i in range(6):\n    robot.forward(40)\n    robot.turn_right(360 / 6)\n', canvas],
  ['lặp lồng nhau', prog(blk('rb_pen_down'), repeat(3, repeat(4, blk('rb_forward', { CM: num(20) }), blk('rb_turn_right', { DEG: num(90) })), blk('rb_turn_right', { DEG: num(120) }))),
    'robot.pen_down()\nfor i in range(3):\n    for j in range(4):\n        robot.forward(20)\n        robot.turn_right(90)\n    robot.turn_right(120)\n', canvas],
  ['chạy liên tục, chờ, dừng, tốc độ, quay về hướng', prog(blk('rb_set_speed', { SPEED: num(80) }), blk('rb_turn_to', { HEADING: num(90) }),
    blk('rb_drive', { SPEED: num(40) }), blk('rb_wait', { SECS: num(1.5) }), blk('rb_stop'), blk('rb_backward', { CM: num(10) })),
    'robot.set_speed(80)\nrobot.turn_to(90)\nrobot.drive(40)\nrobot.wait(1.5)\nrobot.stop()\nrobot.backward(10)\n', grid],
  ['số ngẫu nhiên (có hạt giống)', prog(blk('rb_pen_down'), repeat(8,
    blk('rb_forward', { CM: { block: blk('rb_random', { FROM: num(10), TO: num(40) }) } }),
    blk('rb_turn_right', { DEG: { block: blk('rb_random', { FROM: num(60), TO: num(150) }) } }))),
    'import random\nrobot.pen_down()\nfor i in range(8):\n    robot.forward(random.randint(10, 40))\n    robot.turn_right(random.randint(60, 150))\n', canvas],
  ['nói, đèn LED, bíp', prog(blk('rb_say', { TEXT: txt('Xin chào!') }), blk('rb_led', null, { COLOR: 'red' }), blk('rb_beep'),
    blk('rb_forward', { CM: num(10) }), blk('rb_led', null, { COLOR: 'off' })),
    'robot.say("Xin chào!")\nrobot.led("red")\nrobot.beep()\nrobot.forward(10)\nrobot.led(None)\n', grid],
  ['va tường rồi lùi lại', prog(blk('rb_forward', { CM: num(300) }), blk('rb_backward', { CM: num(20) }), blk('rb_turn_left', { DEG: num(90) })),
    'robot.forward(300)\nrobot.backward(20)\nrobot.turn_left(90)\n', grid],
];

for (const [name, state, py, field] of CASES) {
  test(`khối = Python: ${name}`, () => {
    const { code } = gen(state);
    const a = simulate(code, field);
    const b = simulate(py, field);
    eq(a.state, 'done', 'chương trình khối phải chạy xong');
    eq(b.state, 'done', 'chương trình Python phải chạy xong');
    eq(JSON.stringify(a.snap), JSON.stringify(b.snap), 'trạng thái mô phỏng phải giống hệt');
  });
}

test('vòng lặp mãi mãi: khối và Python giống hệt sau cùng số nhịp', () => {
  const state = prog(blk('rb_pen_down'), blk('rb_forever', { DO: { block: chain(blk('rb_forward', { CM: num(30) }), blk('rb_turn_right', { DEG: num(75) })) } }));
  const { code } = gen(state);
  ok(code.includes('while True:'), code);
  const run = (src) => { const r = new Runner(canvas, {}); r.start(src); for (let i = 0; i < 1500; i++) r.tick(); return JSON.stringify(r.world.snapshot()); };
  eq(run(code), run('robot.pen_down()\nwhile True:\n    robot.forward(30)\n    robot.turn_right(75)\n'));
});

test('Python sinh ra: đúng định dạng, có bản đồ dòng -> khối', () => {
  const state = prog(blk('rb_pen_down'), repeat(4, blk('rb_forward', { CM: num(50) }), blk('rb_turn_right', { DEG: num(90) })));
  state.blocks.blocks[0].next.block.id = 'pd';
  const { code, lineMap } = gen(state);
  eq(code, 'robot.pen_down()\nfor i in range(4):\n    robot.forward(50)\n    robot.turn_right(90)\n');
  eq(lineMap[1], 'pd');
  ok(lineMap[2] && lineMap[3] && lineMap[2] !== lineMap[3], 'mỗi dòng gắn với khối riêng');
});

test('khối không gắn vào "khi bấm Chạy" thì không sinh code', () => {
  const state = { blocks: { languageVersion: 0, blocks: [
    { type: 'rb_start', x: 0, y: 0, next: { block: blk('rb_forward', { CM: num(10) }) } },
    { type: 'rb_forward', x: 300, y: 300, disabledReasons: ['ORPHANED_BLOCK'], inputs: { CM: num(99) } },
  ] } };
  const { code } = gen(state);
  eq(code, 'robot.forward(10)\n');
});

test('số lần lặp không nguyên được bọc int() để không lỗi', () => {
  const state = prog(repeat({ block: blk('rb_arith', { A: num(10), B: num(4) }, { OP: 'DIV' }) }, blk('rb_forward', { CM: num(1) })));
  const { code } = gen(state);
  ok(code.startsWith('for i in range(int(10 / 4)):'), code);
  eq(simulate(code, grid).state, 'done');
});

test('chữ tiếng Việt trong khối "nói" giữ nguyên dấu', () => {
  const { code } = gen(prog(blk('rb_say', { TEXT: txt('Chào các bạn, mình là Rô-bốt!') })));
  eq(code, "robot.say('Chào các bạn, mình là Rô-bốt!')\n");
});

// ------------------------------------------------------------------ GĐ2
const fieldOf = (id) => loadField(id);
const V = (id) => ({ VAR: { id } });
const getVar = (id) => ({ block: { type: 'variables_get', fields: V(id) } });
const withVars = (state, vars) => { state.blocks.blocks[0] && (state.variables = vars.map(([id, name]) => ({ id, name }))); return state; };
const cmp = (a, op, b) => ({ block: { type: 'rb_compare', fields: { OP: op }, inputs: { A: a, B: b } } });
const sens = (type, fields) => ({ block: fields ? { type, fields } : { type } });

const CASES2 = [
  ['lặp đến khi + nếu–thì–không thì + cảm biến', withVars(prog(
    blk('rb_drive', { SPEED: num(60) }),
    blk('rb_repeat_until', { COND: cmp(sens('rb_distance'), 'LT', num(25)), DO: { block: blk('rb_if_else', {
      COND: sens('rb_color_is', { COLOR: 'white' }),
      DO: { block: blk('rb_led', null, { COLOR: 'green' }) },
      ELSE: { block: blk('rb_led', null, { COLOR: 'red' }) },
    }) } }),
    blk('rb_stop'), blk('rb_print', { VALUE: sens('rb_distance') })), []),
  'robot.drive(60)\nwhile not robot.distance() < 25:\n    if robot.color() == "white":\n        robot.led("green")\n    else:\n        robot.led("red")\nrobot.stop()\nprint(robot.distance())\n', grid],
  ['chờ đến khi', prog(blk('rb_drive', { SPEED: num(40) }), blk('rb_wait_until', { COND: sens('rb_bumped') }), blk('rb_backward', { CM: num(20) })),
    'robot.drive(40)\nwhile not robot.is_bumped():\n    pass\nrobot.backward(20)\n', grid],
  ['biến tên tiếng Việt: đặt, tăng, nối chữ', withVars(prog(
    blk('variables_set', { VALUE: num(0) }, V('v1')),
    repeat(5, blk('math_change', { DELTA: num(2) }, V('v1')), blk('rb_forward', { CM: getVar('v1') })),
    blk('rb_say', { TEXT: { block: blk('rb_join', { A: txt('Số bước: '), B: getVar('v1') }) } }),
    blk('rb_print', { VALUE: getVar('v1') })), [['v1', 'số bước']]),
  'số_bước = 0\nfor i in range(5):\n    số_bước += 2\n    robot.forward(số_bước)\nrobot.say("Số bước: " + str(số_bước))\nprint(số_bước)\n', grid],
  ['danh sách và lặp qua từng phần tử', withVars(prog(
    blk('rb_pen_down'), blk('rb_list_new', null, { LIST: { id: 'L' } }),
    blk('rb_list_append', { ITEM: num(30) }, { LIST: { id: 'L' } }), blk('rb_list_append', { ITEM: num(50) }, { LIST: { id: 'L' } }),
    blk('rb_list_append', { ITEM: num(20) }, { LIST: { id: 'L' } }),
    blk('rb_list_set', { INDEX: num(2), ITEM: num(40) }, { LIST: { id: 'L' } }),
    blk('rb_for_each', { DO: { block: chain(blk('rb_forward', { CM: getVar('X') }), blk('rb_turn_right', { DEG: num(90) })) } }, { VAR: { id: 'X' }, LIST: { id: 'L' } }),
    blk('rb_print', { VALUE: { block: blk('rb_list_len', null, { LIST: { id: 'L' } }) } }),
    blk('rb_print', { VALUE: { block: blk('rb_list_get', { INDEX: num(1) }, { LIST: { id: 'L' } }) } }),
    blk('rb_list_remove', { INDEX: num(0) }, { LIST: { id: 'L' } }),
    blk('rb_print', { VALUE: { block: blk('rb_list_contains', { ITEM: num(30) }, { LIST: { id: 'L' } }) } })), [['L', 'danh_sách'], ['X', 'phần_tử']]),
  'robot.pen_down()\ndanh_sách = []\ndanh_sách.append(30)\ndanh_sách.append(50)\ndanh_sách.append(20)\ndanh_sách[2] = 40\nfor phần_tử in danh_sách:\n    robot.forward(phần_tử)\n    robot.turn_right(90)\nprint(len(danh_sách))\nprint(danh_sách[1])\ndanh_sách.pop(0)\nprint(30 in danh_sách)\n', canvas],
  ['đếm từ 1 đến 6 với phép toán', withVars(prog(blk('rb_pen_down'),
    blk('rb_for_range', { FROM: num(1), TO: num(6), DO: { block: chain(
      blk('rb_forward', { CM: { block: blk('rb_arith', { A: getVar('I'), B: num(8) }, { OP: 'MUL' }) } }),
      blk('rb_if', { COND: { block: blk('rb_compare', { A: { block: blk('rb_mod', { A: getVar('I'), B: num(2) }) }, B: num(0) }, { OP: 'EQ' }) },
        DO: { block: blk('rb_turn_left', { DEG: num(90) }) } }),
      blk('rb_turn_right', { DEG: num(45) })) } }, { VAR: { id: 'I' } })), [['I', 'i']]),
  'robot.pen_down()\nfor i in range(1, 7):\n    robot.forward(i * 8)\n    if i % 2 == 0:\n        robot.turn_left(90)\n    robot.turn_right(45)\n', canvas],
  ['và / hoặc / không / đúng-sai / hàm toán', prog(
    blk('rb_if', { COND: { block: blk('rb_logic', { A: { block: blk('rb_not', { A: sens('rb_bumped') }) }, B: { block: blk('rb_bool', null, { VALUE: 'TRUE' }) } }, { OP: 'AND' }) },
      DO: { block: blk('rb_forward', { CM: { block: blk('rb_math_fn', { A: num(16) }, { FN: 'SQRT' }) } }) } }),
    blk('rb_if', { COND: { block: blk('rb_logic', { A: { block: blk('rb_bool', null, { VALUE: 'FALSE' }) }, B: cmp(sens('rb_heading'), 'GTE', num(0)) }, { OP: 'OR' }) },
      DO: { block: blk('rb_turn_right', { DEG: { block: blk('rb_math_fn', { A: num(44.6) }, { FN: 'ROUND' }) } }) } })),
  'import math\n\nif not robot.is_bumped() and True:\n    robot.forward(math.sqrt(16))\nif False or robot.heading() >= 0:\n    robot.turn_right(round(44.6))\n', grid],
  ['tay gắp', prog(blk('rb_turn_left', { DEG: num(90) }), blk('rb_forward', { CM: num(15) }), blk('rb_turn_right', { DEG: num(90) }),
    blk('rb_forward', { CM: num(64.5) }), blk('rb_arm_down'), blk('rb_grab'), blk('rb_arm_up'),
    blk('rb_if', { COND: { block: blk('rb_logic', { A: sens('rb_holding'), B: sens('rb_object_color_is', { COLOR: 'green' }) }, { OP: 'AND' }) },
      DO: { block: blk('rb_say', { TEXT: txt('Gắp được khối xanh!') }) } }),
    blk('rb_backward', { CM: num(30) }), blk('rb_release')),
  'robot.turn_left(90)\nrobot.forward(15)\nrobot.turn_right(90)\nrobot.forward(64.5)\nrobot.arm_down()\nrobot.grab()\nrobot.arm_up()\nif robot.is_holding() and robot.object_color() == "green":\n    robot.say("Gắp được khối xanh!")\nrobot.backward(30)\nrobot.release()\n', fieldOf('sort')],
];

for (const [name, state, py, field] of CASES2) {
  test(`GĐ2 khối = Python: ${name}`, () => {
    const { code } = gen(state);
    // bộ sinh code thụt lề 4 dấu cách giống hệt code viết tay; chỉ khác kiểu dấu nháy
    const norm = (s) => s.replace(/"/g, "'");
    eq(norm(code), norm(py), 'Python sinh ra');
    const a = simulate(code, field);
    const b = simulate(py, field);
    eq(a.state, 'done', 'khối: ' + (a.err && a.err.code));
    eq(b.state, 'done', 'Python: ' + (b.err && b.err.code));
    eq(a.out, b.out, 'kết quả in ra');
    eq(JSON.stringify(a.snap), JSON.stringify(b.snap), 'trạng thái mô phỏng phải giống hệt');
  });
}

test('GĐ2: khối của em có tham số và khối trả về giá trị', () => {
  const state = {
    variables: [{ id: 'c', name: 'cạnh' }, { id: 'a', name: 'a' }, { id: 'b', name: 'b' }],
    blocks: { languageVersion: 0, blocks: [
      { type: 'procedures_defnoreturn', x: 0, y: 200, fields: { NAME: 'vẽ hình vuông' }, extraState: { params: [{ name: 'cạnh', id: 'c' }] },
        inputs: { STACK: { block: repeat(4, blk('rb_forward', { CM: getVar('c') }), blk('rb_turn_right', { DEG: num(90) })) } } },
      { type: 'procedures_defreturn', x: 0, y: 400, fields: { NAME: 'tổng' }, extraState: { params: [{ name: 'a', id: 'a' }, { name: 'b', id: 'b' }] },
        inputs: { RETURN: { block: blk('rb_arith', { A: getVar('a'), B: getVar('b') }, { OP: 'ADD' }) } } },
      chain({ type: 'rb_start', x: 0, y: 0 }, blk('rb_pen_down'),
        { type: 'procedures_callnoreturn', extraState: { name: 'vẽ hình vuông', params: ['cạnh'] }, inputs: { ARG0: { block: { type: 'math_number', fields: { NUM: 30 } } } } },
        { type: 'procedures_callnoreturn', extraState: { name: 'vẽ hình vuông', params: ['cạnh'] }, inputs: { ARG0: { block: { type: 'procedures_callreturn', extraState: { name: 'tổng', params: ['a', 'b'] }, inputs: { ARG0: { block: { type: 'math_number', fields: { NUM: 20 } } }, ARG1: { block: { type: 'math_number', fields: { NUM: 40 } } } } } } } },
        blk('rb_print', { VALUE: { block: { type: 'procedures_callreturn', extraState: { name: 'tổng', params: ['a', 'b'] }, inputs: { ARG0: { block: { type: 'math_number', fields: { NUM: 2 } } }, ARG1: { block: { type: 'math_number', fields: { NUM: 3 } } } } } } })),
    ] },
  };
  const { code } = gen(state);
  ok(code.includes('def vẽ_hình_vuông(cạnh):'), code);
  ok(code.includes('def tổng(a, b):') && code.includes('return a + b'), code);
  const py = 'def vẽ_hình_vuông(cạnh):\n    for i in range(4):\n        robot.forward(cạnh)\n        robot.turn_right(90)\n\ndef tổng(a, b):\n    return a + b\n\nrobot.pen_down()\nvẽ_hình_vuông(30)\nvẽ_hình_vuông(tổng(20, 40))\nprint(tổng(2, 3))\n';
  const a = simulate(code, canvas), b = simulate(py, canvas);
  eq(a.state, 'done', a.err && a.err.code);
  eq(a.out, '5\n');
  eq(JSON.stringify(a.snap), JSON.stringify(b.snap));
});

test('GĐ2: "thoát khỏi vòng lặp" và "lặp lại khi"', () => {
  const state = withVars(prog(
    blk('variables_set', { VALUE: num(0) }, V('n')),
    blk('rb_while', { COND: { block: blk('rb_bool', null, { VALUE: 'TRUE' }) }, DO: { block: chain(
      blk('math_change', { DELTA: num(1) }, V('n')),
      blk('rb_if', { COND: cmp(getVar('n'), 'GT', num(3)), DO: { block: blk('rb_break') } })) } }),
    blk('rb_print', { VALUE: getVar('n') })), [['n', 'n']]);
  const { code } = gen(state);
  ok(code.includes('break'), code);
  eq(simulate(code, grid).out, '4\n');
});

// ---------------------------------------------------------------- Python -> khối (2.21.0-beta.12)
// "khứ hồi": khối -> Python -> khối -> Python phải ra ĐÚNG đoạn Python ban đầu
const procNames = (state) => ((state.blocks && state.blocks.blocks) || []).filter((b) => /^procedures_def/.test(b.type)).map((b) => ({ name: b.fields.NAME }));
function roundTrip(state, label) {
  const py1 = gen(state).code;
  const r = pyToBlocks(py1, { defs: BLOCK_DEFS, variables: state.variables || [], procedures: procNames(state) });
  ok(r.ok, `${label}: không đổi được sang khối — ${JSON.stringify(r.errors)}\n${py1}`);
  const py2 = gen(r.state).code;
  eq(py2, py1, `${label}: Python sau khi đổi qua khối khác bản đầu`);
  return r;
}

test('Python -> khối: tên biến giống bộ sinh Python', () => {
  for (const n of ['số bước', 'a b  c', '9x', 'x-y', '', 'đếm']) eq(pyToBlocks_safe(n), pythonSafeName(n), n);
});

test('Python -> khối: mọi khối trong bảng lệnh Level 1 (giá trị mặc định) đổi qua lại không sai một ký tự', () => {
  let n = 0;
  for (const cat of GO_CATEGORIES) {
    if (cat.custom) continue;
    for (const item of cat.blocks) {
      const b = { type: item.type };
      if (item.fields) b.fields = JSON.parse(JSON.stringify(item.fields));
      if (item.inputs) b.inputs = JSON.parse(JSON.stringify(item.inputs));
      if (item.extraState) b.extraState = item.extraState;
      const def = BLOCK_DEFS.find((d) => d.type === item.type) || {};
      let state;
      if (item.type === 'rb_start') state = prog(blk('go_drive', null, { DIR: 'forward' }));
      else if (/^go_when_/.test(item.type)) state = { blocks: { languageVersion: 0, blocks: [prog().blocks.blocks[0], { ...b, x: 0, y: 200, next: { block: blk('go_stop_driving') } }] } };
      else if (def.output !== undefined) state = prog(blk('go_print', { VALUE: { block: b } }));
      else state = prog(b);
      roundTrip(state, item.type);
      n++;
    }
  }
  ok(n >= 70, 'số khối ' + n);
});

test('Python -> khối: biến, đúng/sai, danh sách 1 và 2 chiều, khối của tôi (có tham số, trả về), nếu / nếu không / elif, chú thích, "không chờ", "xuống dòng", số âm', () => {
  const V = (name, id, type) => (type ? { name, id, type } : { name, id });
  const vget = (id) => ({ block: { type: 'variables_get', fields: { VAR: { id } } } });
  const st = (blocks, variables) => ({ blocks: { languageVersion: 0, blocks }, variables });
  const start = (...body) => ({ ...chain({ type: 'rb_start' }, ...body), x: 0, y: 0 });
  // biến (tên có dấu cách), tăng / giảm
  roundTrip(st([start(
    blk('variables_set', { VALUE: num(0) }, { VAR: { id: 'v1' } }),
    blk('math_change', { DELTA: num(2) }, { VAR: { id: 'v1' } }),
    blk('math_change', { DELTA: num(-3) }, { VAR: { id: 'v1' } }),
    blk('go_print', { VALUE: { block: blk('rb_join', { A: txt('số bước: '), B: vget('v1') }) } }),
  )], [V('số bước', 'v1')]), 'biến');
  // đúng / sai + danh sách
  roundTrip(st([start(
    blk('go_bool_set', null, { VAR: { id: 'b1' }, VALUE: 'true' }),
    blk('rb_if', { COND: { block: blk('go_bool_get', null, { VAR: { id: 'b1' } }) }, DO: { block: blk('go_list_replace', { INDEX: num(2), VALUE: num(7) }, { LIST: { id: 'l1' } }) } }),
    { type: 'go_list_set', fields: { LIST: { id: 'l1' } }, extraState: { items: 2 }, inputs: { ADD0: num(4), ADD1: num(5) } },
    blk('go_print', { VALUE: { block: blk('go_list_item', { INDEX: num(1) }, { LIST: { id: 'l1' } }) } }),
    blk('go_print', { VALUE: { block: blk('go_list_length', null, { LIST: { id: 'l1' } }) } }),
    { type: 'go_list2_set', fields: { LIST: { id: 'm1' } }, extraState: { rows: 2, cols: 3 }, inputs: { R0C0: num(1), R0C1: num(2), R0C2: num(3), R1C0: num(4), R1C1: num(5), R1C2: num(6) } },
    blk('go_list2_replace', { ROW: num(1), COL: num(2), VALUE: num(9) }, { LIST: { id: 'm1' } }),
    blk('go_print', { VALUE: { block: blk('go_list2_item', { ROW: num(2), COL: num(1) }, { LIST: { id: 'm1' } }) } }),
    blk('go_print', { VALUE: { block: blk('go_list2_length', null, { LIST: { id: 'm1' }, WHAT: 'columns' }) } }),
  )], [V('cờ', 'b1', 'Boolean'), V('hộp', 'l1', 'List'), V('bảng', 'm1', '2DList')]), 'đúng/sai + danh sách');
  // khối của tôi có tham số + hàm trả về
  roundTrip(st([
    start({ type: 'procedures_callnoreturn', extraState: { name: 'đi vòng', params: ['cạnh'] }, inputs: { ARG0: { block: { type: 'procedures_callreturn', extraState: { name: 'số đẹp', params: [] } } } } }),
    { type: 'procedures_defnoreturn', x: 0, y: 300, fields: { NAME: 'đi vòng' }, extraState: { params: [{ name: 'cạnh', id: 'p1' }] }, inputs: { STACK: { block: blk('go_drive_for', { DIST: vget('p1') }, { DIR: 'forward', UNIT: 'cm' }) } } },
    { type: 'procedures_defreturn', x: 0, y: 500, fields: { NAME: 'số đẹp' }, extraState: { params: [] }, inputs: { RETURN: { block: blk('math_number', null, { NUM: 30 }) } } },
  ], [V('cạnh', 'p1')]), 'khối của tôi');
  // nếu / elif / không thì, nếu-không-thì lồng "nếu" (phải giữ đúng là else: if)
  const cmp = (op, n) => ({ block: blk('go_compare', { A: { block: blk('go_eye_brightness') }, B: num(n) }, { OP: op }) });
  roundTrip(st([start(
    { type: 'go_if_elseif', extraState: { elseIf: 2 }, inputs: { IF0: cmp('LT', 30), DO0: { block: blk('go_turn_for', { DEG: num(5) }, { DIR: 'left' }) }, IF1: cmp('GT', 70), DO1: { block: blk('go_turn_for', { DEG: num(5) }, { DIR: 'right' }) }, IF2: cmp('EQ', 50), ELSE: { block: blk('go_drive_for', { DIST: num(2) }, { DIR: 'forward', UNIT: 'cm' }) } } },
    blk('rb_if_else', { COND: cmp('LT', 10), DO: { block: blk('go_stop_driving') }, ELSE: { block: blk('rb_if', { COND: cmp('GTE', 90), DO: { block: blk('go_next_row') } }) } }),
    blk('rb_if_else', { COND: cmp('LTE', 1) }),
  )], []), 'nếu / elif / không thì');
  // chú thích, "và không chờ", "rồi xuống dòng", "âm của", 10^, chuỗi so sánh
  roundTrip(st([start(
    blk('go_comment', null, { TEXT: 'đi một đoạn rồi rẽ' }),
    { type: 'go_drive_for', fields: { DIR: 'reverse', UNIT: 'cm' }, inputs: { DIST: num(12.5) }, extraState: { expanded: true } },
    { type: 'go_print', inputs: { VALUE: { block: blk('go_math_fn', { A: num(3) }, { FN: 'negative' }) } }, extraState: { expanded: true } },
    blk('go_print', { VALUE: { block: blk('go_math_fn', { A: num(2) }, { FN: '10^' }) } }),
    blk('go_print', { VALUE: { block: blk('go_range', { A: num(1), B: { block: blk('go_timer') }, C: num(5) }, { OP1: 'LT', OP2: 'LTE' }) } }),
    blk('rb_wait_until', { COND: { block: blk('go_drive_is_done') } }),
    blk('go_print', { VALUE: { block: blk('rb_arith', { A: { block: blk('rb_arith', { A: num(1), B: num(2) }, { OP: 'ADD' }) }, B: num(3) }, { OP: 'MUL' }) } }),
  )], []), 'chú thích, không chờ, xuống dòng, âm');
  // sự kiện: khi nhận tin (có biến dùng chung -> global), khi đồng hồ >
  roundTrip(st([
    start(blk('variables_set', { VALUE: num(1) }, { VAR: { id: 'v1' } }), blk('go_broadcast', null, { MSG: 'chạy' })),
    { type: 'go_when_receive', x: 0, y: 200, fields: { MSG: 'chạy' }, next: { block: blk('math_change', { DELTA: num(1) }, { VAR: { id: 'v1' } }) } },
    { type: 'go_when_timer', x: 0, y: 400, inputs: { SECS: num(3) }, next: { block: blk('go_stop_project') } },
  ], [V('đếm', 'v1')]), 'sự kiện');
});

test('Python -> khối: mọi lời giải mẫu và code khởi đầu của bài Level 1 đổi qua lại không sai một ký tự', () => {
  let n = 0;
  for (const f of readdirSync(new URL('../src/data/lessons/', import.meta.url)).filter((x) => x.endsWith('.json'))) {
    const def = JSON.parse(readFileSync(new URL(`../src/data/lessons/${f}`, import.meta.url), 'utf8'));
    if (def.kind === 'py' || def.kind === 'stage') continue;
    for (const part of ['solution', 'starter']) {
      const spec = def[part] && def[part].blocks;
      if (!spec || (Array.isArray(spec) && !spec.length)) continue;
      roundTrip(expandBlocks(spec), `${def.id} (${part})`);
      n++;
    }
  }
  ok(n >= 26, 'số chương trình ' + n);
});

test('Python -> khối: Python học sinh tự viết (cách viết khác) vẫn ra đúng khối; chỗ không đổi được báo đúng dòng + lý do', () => {
  const conv = (py, opts = {}) => pyToBlocks(py, { defs: BLOCK_DEFS, ...opts });
  // cách viết khác của học sinh: vòng lặp tên biến khác, khoảng trắng tùy ý, int() quanh số lần lặp
  const a = conv('for k in range(3):\n  robot.drive_for("forward",20,"cm")\n  robot.turn_for("left" , 120)\n');
  ok(a.ok, JSON.stringify(a.errors));
  eq(gen(a.state).code, "for i in range(3):\n    robot.drive_for('forward', 20, 'cm')\n    robot.turn_for('left', 120)\n");
  const b = conv('n = 4\nfor i in range(int(n)):\n    robot.turn_for("right", 90)\n');
  ok(b.ok && gen(b.state).code.includes('for i in range(int(n)):'), gen(b.state).code);
  // biến mới tạo từ Python
  eq(b.state.variables.map((v) => v.name), ['n']);
  // lỗi: báo dòng + mã lỗi
  const err = (py) => { const r = conv(py); ok(!r.ok, py); return [r.errors[0].line, r.errors[0].code]; };
  eq(err('robot.drive_for("forward", 10, "cm")\nrobot.bay_len()\n'), [2, 'robotFn']);
  eq(err('robot.turn_for("up", 90)'), [1, 'badOption']);
  eq(err('for i in range(3):\n    robot.drive_for("forward", i, "cm")'), [1, 'loopVar']);
  eq(err('x = 1\nif x:\n    y = x ** 2'), [3, 'unsupportedExpr']);
  eq(err('robot.drive_for("forward", 10)'), [1, 'argCount']);
  eq(err('robot.eye_found_object()'), [1, 'valueAsStmt']);
  eq(err('foo(3)'), [1, 'unknownFn']);
  eq(err('def a():\n    def b():\n        pass\n'), [2, 'nestedDef']);
  eq(err('while True\n    pass')[1], 'syntax');
  eq(err('robot.turn_for("left", 90, wait=1)'), [1, 'badKeyword']);
  // khối được dùng (bài học giới hạn khối)
  eq([...blockTypesOf(a.state)].sort(), ['go_drive_for', 'go_turn_for', 'rb_repeat', 'rb_start'], 'ô số có sẵn không tính là khối');
});

// ---------------------------------------------------------------- xuất sang VEX IQ (2.21.0-beta.14)
function iq(state, ports) {
  const ws = new Blockly.Workspace();
  try { Blockly.serialization.workspaces.load(state, ws); return generateIQ(ws, ports); } finally { ws.dispose(); }
}

test('xuất sang VEX IQ: "hiện hình" vẽ hình 8×8 bằng ô vuông trên màn hình bộ não, thêm hàm draw_icon một lần', () => {
  const r = iq(prog(blk('go_show_image', null, { IMAGE: 'heart' }), blk('go_show_image', null, { IMAGE: 'smile' })));
  const c = r.code;
  eq((c.match(/def draw_icon\(rows\):/g) || []).length, 1, 'hàm phụ chỉ một lần');
  ok(c.includes('brain.screen.draw_rectangle(40 + c * 10, 14 + r * 10, 10, 10)') && c.includes('"R": Color.RED'), c);
  ok(c.includes('draw_icon([".RR..RR.", ') || c.includes('draw_icon(["........", ".RR..RR.",'), 'gọi vẽ trái tim');
  ok(!r.devices.includes('draw_icon'), 'không tính là thiết bị');
  const dr = iq(prog(blk('go_screen_set_cursor', { ROW: num(2), COL: num(3) }), blk('go_screen_set_font', null, { SIZE: 'large' }),
    blk('go_screen_pen_color', null, { COLOR: 'yellow' }), blk('go_screen_fill_color', null, { COLOR: 'none' }), blk('go_screen_pen_width', { W: num(3) }),
    blk('go_screen_pixel', { X: num(1), Y: num(2) }), blk('go_screen_line', { X1: num(0), Y1: num(0), X2: num(159), Y2: num(107) }),
    blk('go_screen_rect', { X: num(20), Y: num(30), W: num(60), H: num(40) }), blk('go_screen_circle', { X: num(80), Y: num(54), R: num(30) }),
    blk('go_screen_clear_row', { ROW: num(1) }), blk('go_screen_clear'))).code;
  for (const line of ['brain.screen.set_cursor(2, 3)', 'brain.screen.set_font(FontType.MONO30)', 'brain.screen.set_pen_color(Color.YELLOW)',
    'brain.screen.set_fill_color(Color.TRANSPARENT)', 'brain.screen.set_pen_width(3)', 'brain.screen.draw_pixel(1, 2)', 'brain.screen.draw_line(0, 0, 159, 107)',
    'brain.screen.draw_rectangle(20, 30, 60, 40)', 'brain.screen.draw_circle(80, 54, 30)', 'brain.screen.clear_row(1)', 'brain.screen.clear_screen()'])
    ok(dr.includes(line), 'thiếu ' + line + '\n' + dr);
  const plain = iq(prog(blk('go_print', { VALUE: { shadow: { type: 'text', fields: { TEXT: 'Hi' } } } })));
  ok(!plain.code.includes('draw_icon'), 'không dùng hình thì không thêm hàm');
});

test('xuất sang VEX IQ: lệnh đi / rẽ / cảm biến / Touch LED đúng API VEX IQ (cm -> mm), chỉ khai báo thiết bị được dùng, cổng chỉnh được', () => {
  const r = iq(prog(
    blk('go_drive_for', { DIST: num(130) }, { DIR: 'forward', UNIT: 'cm' }),
    blk('go_turn_for', { DEG: num(90) }, { DIR: 'right' }),
    { type: 'go_drive_for', fields: { DIR: 'reverse', UNIT: 'cm' }, inputs: { DIST: num(2.5) }, extraState: { expanded: true } },
    blk('go_set_drive_velocity', { PCT: num(70) }),
    blk('rb_if', { COND: { block: blk('go_eye_detects', null, { COLOR: 'red' }) }, DO: { block: blk('go_set_bumper_color', null, { COLOR: 'green' }) } }),
    blk('go_print', { VALUE: { block: blk('go_eye_brightness') } }),
    blk('rb_wait', { SECS: num(1) }),
  ), { left: 2, right: 5, optical: 9 });
  const c = r.code;
  ok(c.includes('drivetrain.drive_for(FORWARD, 1300, MM)'), c);
  ok(c.includes('drivetrain.turn_for(RIGHT, 90, DEGREES)'));
  ok(c.includes('drivetrain.drive_for(REVERSE, 25, MM, wait=False)'));
  ok(c.includes('drivetrain.set_drive_velocity(70, PERCENT)'));
  ok(c.includes('if optical_1.color() == Color.RED:') && c.includes('touchled_1.set_color(Color.GREEN)'));
  ok(c.includes('brain.screen.print(optical_1.brightness())') && c.includes('wait(1, SECONDS)'));
  ok(c.includes('left_motor = Motor(Ports.PORT2, 1.0, False)') && c.includes('right_motor = Motor(Ports.PORT5, 1.0, True)'), 'cổng do thầy cô chọn');
  ok(c.includes('drivetrain = SmartDrive(left_motor, right_motor, brain_inertial, 200)'));
  ok(c.includes('optical_1 = Optical(Ports.PORT9)') && c.includes('touchled_1 = Touchled(Ports.PORT2)'));
  ok(!c.includes('bumper_1 = ') && !c.includes('claw_motor'), 'không khai báo thiết bị không dùng');
  ok(!/\brobot\./.test(c), 'không còn lệnh của robot mô phỏng');
  eq(r.notes, []);
  // biểu thức: (x) * 10; lệnh không có trên IQ -> ghi chú
  const r2 = iq({ blocks: { languageVersion: 0, blocks: [prog(
    blk('variables_set', { VALUE: num(4) }, { VAR: { id: 'v' } }),
    blk('go_drive_for', { DIST: { block: blk('variables_get', null, { VAR: { id: 'v' } }) } }, { DIR: 'forward', UNIT: 'cm' }),
    blk('go_energize', null, { MODE: 'boost' }),
    blk('go_drive_until', null, { DIR: 'forward', UNTIL: 'object' }),
  ).blocks.blocks[0]] }, variables: [{ name: 'quãng', id: 'v' }] });
  ok(r2.code.includes('drivetrain.drive_for(FORWARD, (quãng) * 10, MM)'), r2.code);
  ok(r2.code.includes('claw_motor = Motor(Ports.PORT4, 1.0, False)') && r2.code.includes('# ⚠'), 'nam châm -> tay gắp + ghi chú');
  ok(r2.code.includes('while not optical_1.is_near_object():'));
  eq(r2.notes.length, 1);
});

test('xuất sang VEX IQ: mọi lời giải mẫu Level 1 ra Python hợp lệ, không còn lệnh của robot mô phỏng', () => {
  let n = 0;
  for (const f of readdirSync(new URL('../src/data/lessons/', import.meta.url)).filter((x) => x.endsWith('.json'))) {
    const def = JSON.parse(readFileSync(new URL(`../src/data/lessons/${f}`, import.meta.url), 'utf8'));
    if (def.kind === 'py' || def.kind === 'stage' || !def.solution || !def.solution.blocks) continue;
    const r = iq(expandBlocks(def.solution.blocks));
    const codeLines = r.code.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    ok(!/\brobot\./.test(codeLines), `${def.id}: còn lệnh robot.\n${r.code}`);
    try { parsePy(r.code); } catch (e) { ok(false, `${def.id}: Python sai cú pháp — ${e.message}\n${r.code}`); }
    ok(r.code.startsWith('# ') && r.code.includes('from vex import *'), def.id);
    n++;
  }
  ok(n >= 26, 'số bài ' + n);
  // bộ sinh Python thường không bị ảnh hưởng sau khi xuất
  eq(gen(prog(blk('go_drive_for', { DIST: num(10) }, { DIR: 'forward', UNIT: 'cm' }))).code, "robot.drive_for('forward', 10, 'cm')\n");
});

await run('Khối lệnh ↔ Python');
