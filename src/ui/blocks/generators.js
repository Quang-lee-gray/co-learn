// Sinh code Python từ khối. Mỗi câu lệnh được đánh dấu id khối để biết dòng nào thuộc khối nào
// (dùng tô sáng khối đang chạy và chỉ ra khối bị lỗi).
import * as BlocklyNS from 'blockly/core';
import { pythonGenerator, Order } from 'blockly/python';
import { setupGoGenerators, GO_HAT_TYPES } from './goBlocks.js';

// Trình duyệt (ESM) có export tên; Node (CommonJS) chỉ có "default"
const Blockly = BlocklyNS.Names ? BlocklyNS : Reflect.get(BlocklyNS, 'default');
const MARK = '#@b ';
const MARK_RE = /^\s*#@b '([^']*)'\s*$/;

// Tên biến / tên khối của em -> tên Python hợp lệ, GIỮ chữ tiếng Việt có dấu (Python 3 cho phép):
// "số bước" -> số_bước. Mặc định Blockly biến chữ có dấu thành dạng _C3_B4 rất khó đọc.
export function pythonSafeName(name) {
  if (!name) return 'chưa_đặt_tên';
  let s = String(name).normalize('NFC').trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '_');
  if (!s) s = '_';
  if (/^\p{N}/u.test(s)) s = '_' + s;
  return s;
}

let ready = false;
export function setupGenerators() {
  if (ready) return;
  ready = true;
  Blockly.Names.prototype.safeName = pythonSafeName;
  const g = pythonGenerator;
  g.addReservedWords('robot,math,random,time,print,input,len,range,str,int,float,list,dict,abs,round,min,max,sum');
  g.STATEMENT_PREFIX = MARK + '%1\n';
  // thụt lề 4 dấu cách (chuẩn Python, giống trình soạn Python) để học sinh "Viết tiếp bằng Python" không bị lỗi thụt lề
  g.INDENT = '    ';

  // Không sinh các dòng "x = None" ở đầu chương trình (thừa với học sinh)
  const origInit = g.init.bind(g);
  g.init = function (workspace) {
    origInit(workspace);
    delete this.definitions_['variables'];
  };

  const val = (b, name, fallback = '0', order = Order.NONE) => g.valueToCode(b, name, order) || fallback;
  const call = (fn, ...args) => `robot.${fn}(${args.join(', ')})\n`;
  const sensor = (fn) => [`robot.${fn}()`, Order.FUNCTION_CALL];
  const body = (b, name = 'DO') => g.statementToCode(b, name) || g.PASS;
  const varName = (b, field) => g.getVariableName(b.getFieldValue(field));

  g.forBlock['rb_forward'] = (b) => call('forward', val(b, 'CM'));
  g.forBlock['rb_backward'] = (b) => call('backward', val(b, 'CM'));
  g.forBlock['rb_turn_right'] = (b) => call('turn_right', val(b, 'DEG'));
  g.forBlock['rb_turn_left'] = (b) => call('turn_left', val(b, 'DEG'));
  g.forBlock['rb_turn_to'] = (b) => call('turn_to', val(b, 'HEADING'));
  g.forBlock['rb_follow_line'] = (b) => call('follow_line', g.quote_(b.getFieldValue('COLOR')), val(b, 'CM'));
  g.forBlock['rb_drive'] = (b) => call('drive', val(b, 'SPEED'));
  g.forBlock['rb_stop'] = () => call('stop');
  g.forBlock['rb_set_speed'] = (b) => call('set_speed', val(b, 'SPEED'));
  g.forBlock['rb_wait'] = (b) => call('wait', val(b, 'SECS'));
  g.forBlock['rb_pen_down'] = () => call('pen_down');
  g.forBlock['rb_pen_up'] = () => call('pen_up');
  g.forBlock['rb_pen_color'] = (b) => call('pen_color', g.quote_(b.getFieldValue('COLOR')));
  g.forBlock['rb_pen_width'] = (b) => call('pen_width', val(b, 'WIDTH', '2'));
  g.forBlock['rb_clear_drawing'] = () => call('clear_drawing');
  g.forBlock['rb_say'] = (b) => call('say', val(b, 'TEXT', "''"));
  g.forBlock['rb_led'] = (b) => {
    const c = b.getFieldValue('COLOR');
    return call('led', c === 'off' ? 'None' : g.quote_(c));
  };
  g.forBlock['rb_beep'] = () => call('beep');
  g.forBlock['rb_print'] = (b) => `print(${val(b, 'VALUE', "''")})\n`;

  // khối VEXcode GO (bản 2.21) + kịch bản sự kiện (khi nhận tin, khi đồng hồ >, thêm "khi bắt đầu")
  setupGoGenerators({ g, Order, val, call, sensor, body, quote: (s) => g.quote_(String(s)) });
  // khối mũ không phải "khi bắt đầu" đầu tiên đã tự sinh thân hàm: không nối các khối bên dưới vào chương trình chính
  const origScrub = g.scrub_.bind(g);
  g.scrub_ = function (block, code, thisOnly) {
    if (GO_HAT_TYPES.has(block.type) && !(block.type === 'rb_start' && isFirstStart(block))) return '';
    return origScrub(block, code, thisOnly);
  };
  const isFirstStart = (b) => {
    const starts = b.workspace.getTopBlocks(true).filter((x) => x.type === 'rb_start' && x.isEnabled());
    return starts[0] && starts[0].id === b.id;
  };
  // biến đúng/sai, danh sách, danh sách 2 chiều (VEXcode GO) có giá trị ban đầu như trên VEXcode
  const origInit2 = g.init.bind(g);
  g.init = function (workspace) {
    origInit2(workspace);
    const lines = [];
    const map = workspace.getVariableMap();
    for (const v of map.getVariablesOfType('Boolean')) lines.push(`${g.getVariableName(v.getId())} = False`);
    for (const v of map.getVariablesOfType('List')) lines.push(`${g.getVariableName(v.getId())} = [0, 0, 0]`);
    for (const v of map.getVariablesOfType('2DList')) lines.push(`${g.getVariableName(v.getId())} = [[0, 0], [0, 0]]`);
    if (lines.length) this.definitions_['go_variables'] = lines.join('\n');
  };

  // cảm biến
  g.forBlock['rb_distance'] = () => sensor('distance');
  g.forBlock['rb_floor_color'] = () => sensor('color');
  g.forBlock['rb_brightness'] = () => sensor('brightness');
  g.forBlock['rb_bumped'] = () => sensor('is_bumped');
  g.forBlock['rb_heading'] = () => sensor('heading');
  g.forBlock['rb_pos_x'] = () => sensor('x');
  g.forBlock['rb_pos_y'] = () => sensor('y');
  g.forBlock['rb_object_color'] = () => sensor('object_color');
  g.forBlock['rb_junction_is'] = (b) => [`robot.junction(${g.quote_(b.getFieldValue('COLOR'))}) == ${g.quote_(b.getFieldValue('KIND'))}`, Order.RELATIONAL];
  g.forBlock['rb_color_is'] = (b) => [`robot.color() == ${g.quote_(b.getFieldValue('COLOR'))}`, Order.RELATIONAL];
  g.forBlock['rb_object_color_is'] = (b) => [`robot.object_color() == ${g.quote_(b.getFieldValue('COLOR'))}`, Order.RELATIONAL];

  // tay gắp
  g.forBlock['rb_arm_down'] = () => call('arm_down');
  g.forBlock['rb_arm_up'] = () => call('arm_up');
  g.forBlock['rb_grab'] = () => call('grab');
  g.forBlock['rb_release'] = () => call('release');
  g.forBlock['rb_holding'] = () => sensor('is_holding');

  // điều khiển
  g.forBlock['rb_repeat'] = (b) => {
    let times = val(b, 'TIMES');
    if (!/^-?\d+$/.test(times)) times = `int(${times})`;
    return `for ${loopVar(b)} in range(${times}):\n${body(b)}`;
  };
  g.forBlock['rb_forever'] = (b) => `while True:\n${body(b)}`;
  g.forBlock['rb_if'] = (b) => `if ${val(b, 'COND', 'False')}:\n${body(b)}`;
  g.forBlock['rb_if_else'] = (b) => `if ${val(b, 'COND', 'False')}:\n${body(b)}else:\n${body(b, 'ELSE')}`;
  g.forBlock['rb_repeat_until'] = (b) => `while not ${val(b, 'COND', 'False', Order.LOGICAL_NOT)}:\n${body(b)}`;
  g.forBlock['rb_while'] = (b) => `while ${val(b, 'COND', 'False')}:\n${body(b)}`;
  g.forBlock['rb_wait_until'] = (b) => `while not ${val(b, 'COND', 'False', Order.LOGICAL_NOT)}:\n${g.PASS}`;
  g.forBlock['rb_break'] = () => 'break\n';
  g.forBlock['rb_for_range'] = (b) => {
    const v = varName(b, 'VAR');
    const from = val(b, 'FROM');
    const to = val(b, 'TO');
    const isInt = (s) => /^-?\d+$/.test(s);
    const a = isInt(from) ? from : `int(${from})`;
    const end = isInt(to) ? String(parseInt(to, 10) + 1) : `int(${to}) + 1`;
    return `for ${v} in range(${a}, ${end}):\n${body(b)}`;
  };

  // toán tử
  g.forBlock['rb_arith'] = (b) => {
    const ops = {
      ADD: [' + ', Order.ADDITIVE], SUB: [' - ', Order.ADDITIVE],
      MUL: [' * ', Order.MULTIPLICATIVE], DIV: [' / ', Order.MULTIPLICATIVE],
    };
    const [op, order] = ops[b.getFieldValue('OP')];
    return [val(b, 'A', '0', order) + op + val(b, 'B', '0', order), order];
  };
  g.forBlock['rb_random'] = (b) => {
    g.definitions_['import_random'] = 'import random';
    return [`random.randint(${val(b, 'FROM')}, ${val(b, 'TO')})`, Order.FUNCTION_CALL];
  };
  g.forBlock['rb_compare'] = (b) => {
    const op = { EQ: '==', NEQ: '!=', LT: '<', LTE: '<=', GT: '>', GTE: '>=' }[b.getFieldValue('OP')];
    return [`${val(b, 'A', '0', Order.RELATIONAL)} ${op} ${val(b, 'B', '0', Order.RELATIONAL)}`, Order.RELATIONAL];
  };
  g.forBlock['rb_logic'] = (b) => {
    const and = b.getFieldValue('OP') === 'AND';
    const order = and ? Order.LOGICAL_AND : Order.LOGICAL_OR;
    return [`${val(b, 'A', 'False', order)} ${and ? 'and' : 'or'} ${val(b, 'B', 'False', order)}`, order];
  };
  g.forBlock['rb_not'] = (b) => [`not ${val(b, 'A', 'True', Order.LOGICAL_NOT)}`, Order.LOGICAL_NOT];
  g.forBlock['rb_bool'] = (b) => [b.getFieldValue('VALUE') === 'TRUE' ? 'True' : 'False', Order.ATOMIC];
  g.forBlock['rb_mod'] = (b) => [`${val(b, 'A', '0', Order.MULTIPLICATIVE)} % ${val(b, 'B', '1', Order.MULTIPLICATIVE)}`, Order.MULTIPLICATIVE];
  g.forBlock['rb_math_fn'] = (b) => {
    const fn = b.getFieldValue('FN');
    const a = val(b, 'A');
    if (fn === 'ROUND') return [`round(${a})`, Order.FUNCTION_CALL];
    if (fn === 'ABS') return [`abs(${a})`, Order.FUNCTION_CALL];
    g.definitions_['import_math'] = 'import math';
    const name = { SQRT: 'sqrt', FLOOR: 'floor', CEIL: 'ceil' }[fn];
    return [`math.${name}(${a})`, Order.FUNCTION_CALL];
  };
  g.forBlock['rb_join'] = (b) => {
    const part = (name) => {
      const code = val(b, name, "''", Order.NONE);
      return /^(['"]).*\1$/.test(code) ? code : `str(${code})`;
    };
    return [`${part('A')} + ${part('B')}`, Order.ADDITIVE];
  };

  // biến: "tăng x thêm 1" -> x += 1 (thay cho code dài dòng mặc định của Blockly)
  g.forBlock['math_change'] = (b) => {
    const v = varName(b, 'VAR');
    const d = val(b, 'DELTA', '0', Order.ADDITIVE);
    return /^-\d/.test(d) ? `${v} -= ${d.slice(1)}\n` : `${v} += ${d}\n`;
  };

  // danh sách (vị trí đếm từ 0 như Python)
  g.forBlock['rb_list_new'] = (b) => `${varName(b, 'LIST')} = []\n`;
  g.forBlock['rb_list_append'] = (b) => `${varName(b, 'LIST')}.append(${val(b, 'ITEM', 'None')})\n`;
  g.forBlock['rb_list_get'] = (b) => [`${varName(b, 'LIST')}[${val(b, 'INDEX')}]`, Order.MEMBER];
  g.forBlock['rb_list_set'] = (b) => `${varName(b, 'LIST')}[${val(b, 'INDEX')}] = ${val(b, 'ITEM', 'None')}\n`;
  g.forBlock['rb_list_remove'] = (b) => `${varName(b, 'LIST')}.pop(${val(b, 'INDEX')})\n`;
  g.forBlock['rb_list_len'] = (b) => [`len(${varName(b, 'LIST')})`, Order.FUNCTION_CALL];
  g.forBlock['rb_list_contains'] = (b) => [`${val(b, 'ITEM', 'None', Order.RELATIONAL)} in ${varName(b, 'LIST')}`, Order.RELATIONAL];
  g.forBlock['rb_for_each'] = (b) => `for ${varName(b, 'VAR')} in ${varName(b, 'LIST')}:\n${body(b)}`;

  // Biến đếm của vòng lặp "lặp lại N lần": i, j, k... theo độ sâu lồng nhau
  const LETTERS = ['i', 'j', 'k', 'm', 'n', 'p', 'q'];
  function loopVar(block) {
    let depth = 0;
    for (let p = block.getSurroundParent(); p; p = p.getSurroundParent()) if (p.type === 'rb_repeat') depth++;
    const used = new Set(block.workspace.getVariableMap().getAllVariables().map((v) => pythonSafeName(v.getName())));
    let name = LETTERS[depth % LETTERS.length] + (depth >= LETTERS.length ? Math.floor(depth / LETTERS.length) : '');
    while (used.has(name)) name += '_';
    return name;
  }
}

// Số khối của chương trình (chấm "dùng không quá N khối"): không tính khối "khi bấm Chạy",
// các ô số / ô chữ có sẵn và khối bị tắt (khối rời không gắn vào chương trình).
export function programBlockCount(workspace) {
  return workspace.getAllBlocks(false).filter((b) => !b.isShadow() && b.type !== 'rb_start' &&
    (typeof b.isEnabled !== 'function' || b.isEnabled())).length;
}

// Sinh code + bản đồ dòng -> id khối. Bỏ qua các khối bị vô hiệu (không nằm dưới "khi bấm Chạy").
export function generatePython(workspace) {
  const raw = pythonGenerator.workspaceToCode(workspace);
  const out = [];
  const lineMap = [null];
  let pending = null, current = null;
  for (const line of raw.split('\n')) {
    const m = MARK_RE.exec(line);
    if (m) { pending = m[1]; continue; }
    // gộp các dòng trống liên tiếp thành một (code gọn hơn cho học sinh)
    if (line.trim() === '' && (!out.length || out[out.length - 1].trim() === '')) continue;
    out.push(line);
    if (pending) { current = pending; pending = null; }
    lineMap.push(current);
  }
  while (out.length && out[out.length - 1].trim() === '') { out.pop(); lineMap.pop(); }
  return { code: out.join('\n') + (out.length ? '\n' : ''), lineMap };
}
