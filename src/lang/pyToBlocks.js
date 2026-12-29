// Python -> khối lệnh (bản 2.21.0-beta.12): chiều ngược của bộ sinh Python (src/ui/blocks/generators.js + goBlocks.js).
// Học sinh Level 1 sửa Python bên cạnh khu khối -> khối cập nhật theo. Chỉ nhận đúng phần Python mà khối VEXcode GO
// diễn tả được (lệnh robot.*, biến, vòng lặp, rẽ nhánh, khối của tôi, danh sách…); gặp chỗ không đổi được thì báo
// đúng dòng + lý do, không đoán bừa. Hàm thuần (không cần Blockly): trả về trạng thái khối dạng JSON của Blockly.
//   pyToBlocks(source, { defs, variables, procedures }) -> { ok, state, errors: [{ line, code, params }] }
//   defs: định nghĩa khối (kiểm tra lựa chọn ô thả xuống); variables / procedures: biến, khối của tôi đang có trên
//   khu soạn (giữ nguyên tên gốc có dấu cách, vd "số bước" <-> số_bước, và loại biến: Boolean / List / 2DList).
import { parse } from './parser.js';

// giống pythonSafeName của bộ sinh Python (kiểm thử đối chiếu hai hàm)
export function pythonSafeName(name) {
  if (!name) return 'chưa_đặt_tên';
  let s = String(name).normalize('NFC').trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '_');
  if (!s) s = '_';
  if (/^\p{N}/u.test(s)) s = '_' + s;
  return s;
}

class ConvertError extends Error {
  constructor(code, node, params = {}) {
    super(code);
    this.code = code;
    this.line = node && node.line ? node.line : 0;
    this.params = params;
  }
}

// lệnh robot.<tên>(...) -> khối. F: ô thả xuống / ô chữ (chuỗi), N: ô số, T: ô chữ, V: ô giá trị bất kỳ.
// kw: tham số tên -> mở rộng khối ("và không chờ", "rồi xuống dòng")
const STMT = {
  drive: ['go_drive', 'F:DIR'],
  drive_for: ['go_drive_for', 'F:DIR', 'N:DIST', 'F:UNIT', { kw: 'wait', expandIf: false }],
  drive_until: ['go_drive_until', 'F:DIR', 'F:UNTIL', { kw: 'wait', expandIf: false }],
  turn: ['go_turn', 'F:DIR'],
  turn_for: ['go_turn_for', 'F:DIR', 'N:DEG', { kw: 'wait', expandIf: false }],
  turn_to_heading: ['go_turn_to_heading', 'N:DEG', { kw: 'wait', expandIf: false }],
  turn_to_rotation: ['go_turn_to_rotation', 'N:DEG', { kw: 'wait', expandIf: false }],
  stop_driving: ['go_stop_driving'],
  set_drive_velocity: ['go_set_drive_velocity', 'N:PCT'],
  set_turn_velocity: ['go_set_turn_velocity', 'N:PCT'],
  set_drive_stopping: ['go_set_drive_stopping', 'F:MODE'],
  set_drive_timeout: ['go_set_drive_timeout', 'N:SECS'],
  set_drive_heading: ['go_set_drive_heading', 'N:DEG'],
  set_drive_rotation: ['go_set_drive_rotation', 'N:DEG'],
  energize: ['go_energize', 'F:MODE'],
  set_bumper_color: ['go_set_bumper_color', 'F:COLOR'],
  set_bumper_brightness: ['go_set_bumper_brightness', 'N:PCT'],
  set_eye_light: ['go_set_eye_light', 'F:STATE'],
  set_eye_range: ['go_set_eye_range', 'F:RANGE'],
  set_eye_light_power: ['go_set_eye_power', 'N:PCT'],
  calibrate_gyro: ['go_calibrate_gyro'],
  set_heading: ['go_set_heading', 'N:DEG'],
  set_rotation: ['go_set_rotation', 'N:DEG'],
  reset_timer: ['go_reset_timer'],
  print: ['go_print', 'V:VALUE', { kw: 'next_row', expandIf: true }],
  set_print_precision: ['go_set_print_precision', 'F:PREC'],
  clear_all_rows: ['go_clear_all_rows'],
  next_row: ['go_next_row'],
  set_font_color: ['go_set_font_color', 'F:COLOR'],
  show_image: ['go_show_image', 'F:IMAGE'],
  screen_set_cursor: ['go_screen_set_cursor', 'N:ROW', 'N:COL'],
  screen_clear_row: ['go_screen_clear_row', 'N:ROW'],
  screen_clear: ['go_screen_clear'],
  screen_set_font: ['go_screen_set_font', 'F:SIZE'],
  screen_set_pen_color: ['go_screen_pen_color', 'F:COLOR'],
  screen_set_fill_color: ['go_screen_fill_color', 'F:COLOR'],
  screen_set_pen_width: ['go_screen_pen_width', 'N:W'],
  screen_draw_pixel: ['go_screen_pixel', 'N:X', 'N:Y'],
  screen_draw_line: ['go_screen_line', 'N:X1', 'N:Y1', 'N:X2', 'N:Y2'],
  screen_draw_rectangle: ['go_screen_rect', 'N:X', 'N:Y', 'N:W', 'N:H'],
  screen_draw_circle: ['go_screen_circle', 'N:X', 'N:Y', 'N:R'],
  ask: ['go_ask', 'T:TEXT'],
  broadcast: ['go_broadcast', 'F:MSG'],
  broadcast_and_wait: ['go_broadcast_wait', 'F:MSG'],
  stop_project: ['go_stop_project'],
  wait: ['rb_wait', 'N:SECS'],
  // lệnh của bộ khối cũ (dự án cũ)
  forward: ['rb_forward', 'N:CM'], backward: ['rb_backward', 'N:CM'],
  turn_right: ['rb_turn_right', 'N:DEG'], turn_left: ['rb_turn_left', 'N:DEG'], turn_to: ['rb_turn_to', 'N:HEADING'],
  stop: ['rb_stop'], set_speed: ['rb_set_speed', 'N:SPEED'], drive_speed: ['rb_drive', 'N:SPEED'],
  pen_down: ['rb_pen_down'], pen_up: ['rb_pen_up'], pen_color: ['rb_pen_color', 'F:COLOR'], pen_width: ['rb_pen_width', 'N:WIDTH'],
  clear_drawing: ['rb_clear_drawing'], say: ['rb_say', 'T:TEXT'], beep: ['rb_beep'],
  arm_down: ['rb_arm_down'], arm_up: ['rb_arm_up'], grab: ['rb_grab'], release: ['rb_release'],
};
// cảm biến robot.<tên>(...) -> khối báo giá trị
const RPT = {
  drive_is_done: ['go_drive_is_done'], drive_heading: ['go_drive_heading'], drive_rotation: ['go_drive_rotation'], drive_velocity: ['go_drive_velocity'],
  eye_found_object: ['go_eye_found_object'], eye_brightness: ['go_eye_brightness'], eye_hue: ['go_eye_hue'], bumper_pressed: ['go_bumper_pressed'],
  heading: ['go_heading'], rotation: ['go_rotation'], detected_crash: ['go_detected_crash'], timer: ['go_timer'], answer: ['go_answer'],
  eye_detects: ['go_eye_detects', 'F:COLOR'], acceleration: ['go_acceleration', 'F:AXIS'],
  distance: ['rb_distance'], color: ['rb_floor_color'], brightness: ['rb_brightness'], is_bumped: ['rb_bumped'],
  x: ['rb_pos_x'], y: ['rb_pos_y'], object_color: ['rb_object_color'], is_holding: ['rb_holding'],
};
const CMP = { '==': 'EQ', '<': 'LT', '<=': 'LTE', '>': 'GT', '>=': 'GTE' };
const ARITH = { '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV' };
const MATH1 = { floor: 'floor', ceil: 'ceiling', sqrt: 'sqrt', log: 'ln', log10: 'log', exp: 'e^' };
const TRIG = { sin: 'sin', cos: 'cos', tan: 'tan' };
const ATRIG = { asin: 'asin', acos: 'acos', atan: 'atan' };

const num = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const txt = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });
const isConst = (n, kind) => n && n.type === 'Constant' && (!kind || n.kind === kind || (kind === 'num' && (n.kind === 'int' || n.kind === 'float')));
const isNameCall = (n, name, argc) => n && n.type === 'Call' && n.func.type === 'Name' && n.func.id === name && (argc === undefined || n.args.length === argc) && !n.keywords.length;
const isAttrCall = (n, obj, attr) => n && n.type === 'Call' && n.func.type === 'Attribute' && n.func.value.type === 'Name' && n.func.value.id === obj && (!attr || n.func.attr === attr);
// int(x) - 1  ->  x   (vị trí đếm từ 1 của khối VEXcode GO)
const unIndex = (n) => (n && n.type === 'BinOp' && n.op === '-' && isConst(n.right, 'num') && n.right.value === 1 && isNameCall(n.left, 'int', 1) ? n.left.args[0] : null);
const unInt = (n) => (isNameCall(n, 'int', 1) ? n.args[0] : n);

export function pyToBlocks(source, { defs = [], variables = [], procedures = [] } = {}) {
  const src = String(source || '').replace(/\r\n?/g, '\n');
  const lines = src.split('\n');
  let tree;
  try { tree = parse(src); } catch (e) {
    return { ok: false, state: null, errors: [{ line: e.line || e.lineno || (e.loc && e.loc.line) || 0, code: 'syntax', params: { msg: String(e.message || e) } }] };
  }
  // ô thả xuống của từng loại khối
  const dropdown = {};
  for (const d of defs) for (let i = 0; i < 4; i++) for (const a of d['args' + i] || []) if (a.type === 'field_dropdown' && Array.isArray(a.options)) (dropdown[d.type] ||= {})[a.name] = a.options.map((o) => o[1]);

  // ---- biến
  const vars = [];                 // { name, id, type }
  const bySafe = new Map();
  for (const v of variables || []) {
    const e = { name: v.name, id: v.id, type: v.type || '' };
    vars.push(e);
    bySafe.set(pythonSafeName(v.name), e);
  }
  let nid = 0;
  const varOf = (pyName, type = '') => {
    let e = bySafe.get(pyName);
    if (!e) {
      e = { name: pyName, id: `pyv${++nid}`, type };
      vars.push(e);
      bySafe.set(pyName, e);
    } else if (type && !e.type) e.type = type;
    return e;
  };
  const procName = new Map();      // tên Python -> tên khối của tôi
  for (const p of procedures || []) procName.set(pythonSafeName(p.name), p.name);
  const procs = new Map();         // tên Python -> { name, params: [tên], returns }

  // ---- giá trị (khối báo giá trị)
  const valueInput = (n, kind = 'V') => {
    if (kind === 'N' && isConst(n, 'num') && !negFn(n)) return num(n.value);
    if (kind === 'T' && isConst(n, 'str')) return txt(n.value);
    const b = expr(n);
    if (kind === 'N') return { shadow: { type: 'math_number', fields: { NUM: 0 } }, block: b };
    if (kind === 'T') return { shadow: { type: 'text', fields: { TEXT: '' } }, block: b };
    return { block: b };
  };
  // "-(3)" (khối "âm của") — bộ phân tích đã gộp thành hằng số -3: xem chữ trong mã nguồn
  const negFn = (n) => n.value < 0 && n.line && /^-\s*\(/.test((lines[n.line - 1] || '').slice(n.col || 0));
  const field = (type, name, n) => {
    if (!isConst(n, 'str') && !isConst(n, 'num')) throw new ConvertError('needText', n, { block: type });
    const v = String(n.value);
    const opts = dropdown[type] && dropdown[type][name];
    if (opts && !opts.includes(v)) throw new ConvertError('badOption', n, { value: v, options: opts.join(', ') });
    return v;
  };
  const applySpec = (spec, args, node, fnName) => {
    const [type, ...rest] = spec;
    const b = { type };
    const pos = rest.filter((x) => typeof x === 'string');
    const kwSpec = rest.find((x) => typeof x === 'object');
    if (args.length !== pos.length) throw new ConvertError('argCount', node, { name: fnName, n: pos.length });
    pos.forEach((p, i) => {
      const [k, name] = p.split(':');
      if (k === 'F') (b.fields ||= {})[name] = field(type, name, args[i]);
      else (b.inputs ||= {})[name] = valueInput(args[i], k);
    });
    for (const kw of node.keywords || []) {
      if (!kwSpec || kw.arg !== kwSpec.kw || !isConst(kw.value, 'bool')) throw new ConvertError('badKeyword', node, { name: kw.arg || '**' });
      if (kw.value.value === kwSpec.expandIf) b.extraState = { expanded: true };
    }
    return b;
  };

  function expr(n) {
    switch (n.type) {
      case 'Constant':
        if (n.kind === 'int' || n.kind === 'float') {
          if (negFn(n)) return { type: 'go_math_fn', fields: { FN: 'negative' }, inputs: { A: num(-n.value) } };
          return { type: 'math_number', fields: { NUM: n.value } };
        }
        if (n.kind === 'str') return { type: 'text', fields: { TEXT: n.value } };
        if (n.kind === 'bool') return { type: 'rb_bool', fields: { VALUE: n.value ? 'TRUE' : 'FALSE' } };
        throw new ConvertError('unsupportedExpr', n, { what: n.raw || String(n.value) });
      case 'Name': {
        const v = bySafe.get(n.id);
        if (v && v.type === 'Boolean') return { type: 'go_bool_get', fields: { VAR: { id: v.id } } };
        if (v && (v.type === 'List' || v.type === '2DList')) throw new ConvertError('listAsValue', n, { name: n.id });
        return { type: 'variables_get', fields: { VAR: { id: varOf(n.id).id } } };
      }
      case 'BoolOp': {
        let acc = expr(n.values[0]);
        for (let i = 1; i < n.values.length; i++) acc = { type: 'rb_logic', fields: { OP: n.op === 'and' ? 'AND' : 'OR' }, inputs: { A: { block: acc }, B: { block: expr(n.values[i]) } } };
        return acc;
      }
      case 'UnaryOp':
        if (n.op === 'not') return { type: 'rb_not', inputs: { A: { block: expr(n.operand) } } };
        if (n.op === '-') return { type: 'go_math_fn', fields: { FN: 'negative' }, inputs: { A: valueInput(n.operand, 'N') } };
        throw new ConvertError('unsupportedExpr', n, { what: n.op });
      case 'BinOp': return binop(n);
      case 'Compare': return compare(n);
      case 'Call': return callExpr(n);
      case 'Subscript': {
        const i1 = unIndex(n.slice);
        // str(t)[int(i) - 1] -> chữ thứ i của t
        if (i1 && isNameCall(n.value, 'str', 1)) return { type: 'go_letter', inputs: { INDEX: valueInput(i1, 'N'), TEXT: valueInput(n.value.args[0], 'T') } };
        // l[int(i) - 1] -> phần tử của danh sách; l[int(r) - 1][int(c) - 1] -> danh sách 2 chiều
        if (i1 && n.value.type === 'Name') return { type: 'go_list_item', fields: { LIST: { id: varOf(n.value.id, 'List').id } }, inputs: { INDEX: valueInput(i1, 'N') } };
        if (i1 && n.value.type === 'Subscript' && n.value.value.type === 'Name' && unIndex(n.value.slice)) {
          return { type: 'go_list2_item', fields: { LIST: { id: varOf(n.value.value.id, '2DList').id } }, inputs: { ROW: valueInput(unIndex(n.value.slice), 'N'), COL: valueInput(i1, 'N') } };
        }
        throw new ConvertError('unsupportedExpr', n, { what: '[ ]' });
      }
      default:
        throw new ConvertError('unsupportedExpr', n, { what: n.type });
    }
  }

  function binop(n) {
    if (n.op === '+' && (isConst(n.left, 'str') || isConst(n.right, 'str') || isNameCall(n.left, 'str', 1) || isNameCall(n.right, 'str', 1))) {
      // nối chữ: str(a) + 'b'
      const part = (x) => (isNameCall(x, 'str', 1) ? valueInput(x.args[0], 'T') : valueInput(x, 'T'));
      return { type: 'rb_join', inputs: { A: part(n.left), B: part(n.right) } };
    }
    if (ARITH[n.op]) return { type: 'rb_arith', fields: { OP: ARITH[n.op] }, inputs: { A: valueInput(n.left, 'N'), B: valueInput(n.right, 'N') } };
    if (n.op === '%') return { type: 'go_remainder', inputs: { A: valueInput(n.left, 'N'), B: valueInput(n.right, 'N') } };
    if (n.op === '**' && isConst(n.left, 'num') && n.left.value === 10) return { type: 'go_math_fn', fields: { FN: '10^' }, inputs: { A: valueInput(n.right, 'N') } };
    throw new ConvertError('unsupportedExpr', n, { what: n.op });
  }

  function compare(n) {
    const ops = n.ops, cs = n.comparators;
    if (ops.length === 1) {
      const op = ops[0], r = cs[0];
      if (CMP[op]) return { type: 'go_compare', fields: { OP: CMP[op] }, inputs: { A: valueInput(n.left, 'N'), B: valueInput(r, 'N') } };
      if (op === '!=') return { type: 'rb_compare', fields: { OP: 'NEQ' }, inputs: { A: valueInput(n.left, 'N'), B: valueInput(r, 'N') } };
      if (op === 'in' && isNameCall(r, 'str', 1)) return { type: 'go_contains', inputs: { TEXT: valueInput(r.args[0], 'T'), PART: valueInput(isNameCall(n.left, 'str', 1) ? n.left.args[0] : n.left, 'T') } };
    }
    if (ops.length === 2 && CMP[ops[0]] && CMP[ops[1]]) {
      return { type: 'go_range', fields: { OP1: CMP[ops[0]], OP2: CMP[ops[1]] }, inputs: { A: valueInput(n.left, 'N'), B: valueInput(cs[0], 'N'), C: valueInput(cs[1], 'N') } };
    }
    throw new ConvertError('unsupportedExpr', n, { what: ops.join(' ') });
  }

  function callExpr(n) {
    if (isAttrCall(n, 'robot')) {
      const spec = RPT[n.func.attr];
      if (!spec) throw new ConvertError(STMT[n.func.attr] ? 'stmtAsValue' : 'robotFn', n, { name: n.func.attr });
      return applySpec(spec, n.args, n, 'robot.' + n.func.attr);
    }
    if (n.keywords.length) throw new ConvertError('badKeyword', n, { name: n.keywords[0].arg || '**' });
    if (n.func.type === 'Name') {
      const f = n.func.id, a = n.args;
      if (f === 'abs' && a.length === 1) return { type: 'go_math_fn', fields: { FN: 'abs' }, inputs: { A: valueInput(a[0], 'N') } };
      if (f === 'round' && a.length === 2) return { type: 'go_round', inputs: { A: valueInput(a[0], 'N'), PLACES: valueInput(unInt(a[1]), 'N') } };
      if (f === 'round' && a.length === 1) return { type: 'rb_math_fn', fields: { FN: 'ROUND' }, inputs: { A: valueInput(a[0], 'N') } };
      if (f === 'len' && a.length === 1) {
        if (isNameCall(a[0], 'str', 1)) return { type: 'go_length', inputs: { TEXT: valueInput(a[0].args[0], 'T') } };
        if (a[0].type === 'Name') {
          const v = bySafe.get(a[0].id);
          if (v && v.type === '2DList') return { type: 'go_list2_length', fields: { WHAT: 'rows', LIST: { id: v.id } } };
          return { type: 'go_list_length', fields: { LIST: { id: varOf(a[0].id, 'List').id } } };
        }
        if (a[0].type === 'Subscript' && a[0].value.type === 'Name' && isConst(a[0].slice, 'int') && a[0].slice.value === 0) {
          return { type: 'go_list2_length', fields: { WHAT: 'columns', LIST: { id: varOf(a[0].value.id, '2DList').id } } };
        }
      }
      if (f === 'str' && a.length === 1) return { type: 'go_convert', fields: { TO: 'text' }, inputs: { VALUE: valueInput(a[0], 'N') } };
      if (f === 'float' && a.length === 1) return { type: 'go_convert', fields: { TO: 'number' }, inputs: { VALUE: valueInput(a[0], 'N') } };
      if (procs.has(f) || procName.has(f)) return procCall(n, 'procedures_callreturn');
      throw new ConvertError('unknownFn', n, { name: f });
    }
    if (isAttrCall(n, 'math')) {
      const m = n.func.attr, a = n.args;
      if (MATH1[m] && a.length === 1) return { type: 'go_math_fn', fields: { FN: MATH1[m] }, inputs: { A: valueInput(a[0], 'N') } };
      if (TRIG[m] && a.length === 1 && isAttrCall(a[0], 'math', 'radians') && a[0].args.length === 1) return { type: 'go_math_fn', fields: { FN: TRIG[m] }, inputs: { A: valueInput(a[0].args[0], 'N') } };
      if (m === 'degrees' && a.length === 1 && isAttrCall(a[0], 'math') && ATRIG[a[0].func.attr] && a[0].args.length === 1) return { type: 'go_math_fn', fields: { FN: ATRIG[a[0].func.attr] }, inputs: { A: valueInput(a[0].args[0], 'N') } };
    }
    if (isAttrCall(n, 'random', 'randint') && n.args.length === 2) return { type: 'rb_random', inputs: { FROM: valueInput(n.args[0], 'N'), TO: valueInput(n.args[1], 'N') } };
    throw new ConvertError('unknownFn', n, { name: n.func.type === 'Attribute' && n.func.value.type === 'Name' ? `${n.func.value.id}.${n.func.attr}` : '?' });
  }

  function procCall(n, type) {
    const f = n.func.id;
    const p = procs.get(f);
    const name = p ? p.name : procName.get(f);
    const params = p ? p.params : n.args.map((_, i) => `x${i + 1}`);
    if (p && n.args.length !== p.params.length) throw new ConvertError('argCount', n, { name: f, n: p.params.length });
    const b = { type, extraState: { name, params } };
    n.args.forEach((a, i) => { (b.inputs ||= {})['ARG' + i] = valueInput(a, 'V'); });
    return b;
  }

  // ---- câu lệnh
  const usesName = (node, name) => {
    if (!node || typeof node !== 'object') return false;
    if (Array.isArray(node)) return node.some((x) => usesName(x, name));
    if (node.type === 'Name' && node.id === name) return true;
    return Object.values(node).some((x) => x && typeof x === 'object' && usesName(x, name));
  };
  const commentAt = new Map();      // dòng chú thích riêng một dòng: số dòng -> { indent, text }
  lines.forEach((l, i) => { const m = /^(\s*)#(?!@b)\s?(.*)$/.exec(l); if (m) commentAt.set(i + 1, { indent: m[1].length, text: m[2] }); });
  const commentsBetween = (from, to, indent) => {
    const out = [];
    for (let ln = from + 1, end = Math.min(to, lines.length + 1); ln < end; ln++) { const c = commentAt.get(ln); if (c && c.indent === indent) { out.push({ type: 'go_comment', fields: { TEXT: c.text } }); commentAt.delete(ln); } }
    return out;
  };

  // endLine: dòng của câu lệnh kế tiếp ở ngoài (chú thích nằm cuối thân lệnh, trước dòng đó, vẫn thuộc thân lệnh)
  function body(stmts, prevLine, endLine = Infinity, indent = null) {
    const out = [];
    let last = prevLine || 0;
    stmts.forEach((s, i) => {
      out.push(...commentsBetween(last, s.line, s.col || 0));
      const next = i + 1 < stmts.length ? stmts[i + 1].line : endLine;
      out.push(...stmt(s, next));
      last = s.line;
    });
    const ind = stmts.length ? (stmts[0].col || 0) : indent;
    if (ind !== null) out.push(...commentsBetween(last, endLine, ind));
    return out;
  }

  function stmt(s, endLine = Infinity) {
    switch (s.type) {
      case 'Pass': case 'Global': case 'Import': case 'ImportFrom': return [];
      case 'Break': return [{ type: 'rb_break' }];
      case 'Expr': {
        const c = s.value;
        if (c.type !== 'Call') throw new ConvertError('exprStmt', s);
        if (isAttrCall(c, 'robot')) {
          const spec = STMT[c.func.attr];
          if (!spec) throw new ConvertError(RPT[c.func.attr] ? 'valueAsStmt' : 'robotFn', c, { name: c.func.attr });
          return [applySpec(spec, c.args, c, 'robot.' + c.func.attr)];
        }
        if (isNameCall(c, 'print')) {
          if (c.args.length > 1) throw new ConvertError('argCount', c, { name: 'print', n: 1 });
          return [{ type: 'rb_print', inputs: { VALUE: c.args.length ? valueInput(c.args[0], 'T') : txt('') } }];
        }
        if (c.func.type === 'Name' && (procs.has(c.func.id) || procName.has(c.func.id))) {
          if (c.keywords.length) throw new ConvertError('badKeyword', c, { name: c.keywords[0].arg || '**' });
          return [procCall(c, 'procedures_callnoreturn')];
        }
        throw new ConvertError('unknownFn', c, { name: c.func.type === 'Name' ? c.func.id : (c.func.attr || '?') });
      }
      case 'Assign': {
        if (s.targets.length !== 1) throw new ConvertError('multiAssign', s);
        const t = s.targets[0], v = s.value;
        if (t.type === 'Name') {
          if (v.type === 'List' && v.elts.length && v.elts.every((e) => e.type === 'List' && e.elts.length === v.elts[0].elts.length && e.elts.length)) {
            const b = { type: 'go_list2_set', fields: { LIST: { id: varOf(t.id, '2DList').id } }, extraState: { rows: v.elts.length, cols: v.elts[0].elts.length }, inputs: {} };
            v.elts.forEach((row, r) => row.elts.forEach((e, c) => { b.inputs[`R${r}C${c}`] = valueInput(e, 'N'); }));
            return [b];
          }
          if (v.type === 'List') {
            if (!v.elts.length) return [{ type: 'rb_list_new', fields: { LIST: { id: varOf(t.id, 'List').id } } }];
            const b = { type: 'go_list_set', fields: { LIST: { id: varOf(t.id, 'List').id } }, extraState: { items: v.elts.length }, inputs: {} };
            v.elts.forEach((e, i) => { b.inputs['ADD' + i] = valueInput(e, 'N'); });
            return [b];
          }
          const known = bySafe.get(t.id);
          if (known && known.type === 'Boolean' && isConst(v, 'bool')) return [{ type: 'go_bool_set', fields: { VAR: { id: known.id }, VALUE: v.value ? 'true' : 'false' } }];
          return [{ type: 'variables_set', fields: { VAR: { id: varOf(t.id).id } }, inputs: { VALUE: valueInput(v, 'V') } }];
        }
        if (t.type === 'Subscript') {
          const i1 = unIndex(t.slice);
          if (i1 && t.value.type === 'Name') return [{ type: 'go_list_replace', fields: { LIST: { id: varOf(t.value.id, 'List').id } }, inputs: { INDEX: valueInput(i1, 'N'), VALUE: valueInput(v, 'N') } }];
          if (i1 && t.value.type === 'Subscript' && t.value.value.type === 'Name' && unIndex(t.value.slice)) {
            return [{ type: 'go_list2_replace', fields: { LIST: { id: varOf(t.value.value.id, '2DList').id } }, inputs: { ROW: valueInput(unIndex(t.value.slice), 'N'), COL: valueInput(i1, 'N'), VALUE: valueInput(v, 'N') } }];
          }
        }
        throw new ConvertError('unsupportedStmt', s, { what: '=' });
      }
      case 'AugAssign': {
        if (s.target.type !== 'Name' || (s.op !== '+' && s.op !== '-')) throw new ConvertError('unsupportedStmt', s, { what: s.op + '=' });
        const id = varOf(s.target.id).id;
        let delta;
        if (s.op === '+') delta = valueInput(s.value, 'N');
        else if (isConst(s.value, 'num')) delta = num(-s.value.value);
        else delta = { block: { type: 'go_math_fn', fields: { FN: 'negative' }, inputs: { A: valueInput(s.value, 'N') } } };
        return [{ type: 'math_change', fields: { VAR: { id } }, inputs: { DELTA: delta } }];
      }
      case 'For': {
        if (s.orelse && s.orelse.length) throw new ConvertError('unsupportedStmt', s, { what: 'for … else' });
        const it = s.iter;
        if (s.target.type === 'Name' && isNameCall(it, 'range', 1)) {
          if (usesName(s.body, s.target.id)) throw new ConvertError('loopVar', s, { name: s.target.id });
          return [{ type: 'rb_repeat', inputs: { TIMES: valueInput(unInt(it.args[0]), 'N'), DO: stack(s.body, s.line, endLine) } }];
        }
        if (s.target.type === 'Name' && isNameCall(it, 'range', 2)) {
          const end = it.args[1];
          let to;
          if (isConst(end, 'int')) to = num(end.value - 1);
          else if (end.type === 'BinOp' && end.op === '+' && isConst(end.right, 'int') && end.right.value === 1) to = valueInput(unInt(end.left), 'N');
          else throw new ConvertError('unsupportedStmt', s, { what: 'range' });
          return [{ type: 'rb_for_range', fields: { VAR: { id: varOf(s.target.id).id } }, inputs: { FROM: valueInput(unInt(it.args[0]), 'N'), TO: to, DO: stack(s.body, s.line, endLine) } }];
        }
        throw new ConvertError('unsupportedStmt', s, { what: 'for' });
      }
      case 'While': {
        if (s.orelse && s.orelse.length) throw new ConvertError('unsupportedStmt', s, { what: 'while … else' });
        const tst = s.test;
        if (isConst(tst, 'bool') && tst.value === true) return [{ type: 'rb_forever', inputs: { DO: stack(s.body, s.line, endLine) } }];
        if (tst.type === 'UnaryOp' && tst.op === 'not') {
          if (s.body.length === 1 && s.body[0].type === 'Pass') return [{ type: 'rb_wait_until', inputs: { COND: { block: expr(tst.operand) } } }];
          return [{ type: 'rb_repeat_until', inputs: { COND: { block: expr(tst.operand) }, DO: stack(s.body, s.line, endLine) } }];
        }
        return [{ type: 'rb_while', inputs: { COND: { block: expr(tst) }, DO: stack(s.body, s.line, endLine) } }];
      }
      case 'If': {
        const branches = [[s.test, s.body, s.line]];
        const ends = [];
        let els = s.orelse, elsLine = 0;
        // "elif" (chữ trong mã nguồn) -> thêm nhánh; "else:" rồi "if" lồng bên trong -> khối "nếu / không thì" chứa khối "nếu"
        while (els.length === 1 && els[0].type === 'If' && /^\s*elif\b/.test(lines[els[0].line - 1] || '')) {
          branches.push([els[0].test, els[0].body, els[0].line]);
          els = els[0].orelse;
        }
        if (els.length) {
          // dòng "else:" nằm ngay trên câu lệnh đầu của nhánh else
          elsLine = (els[0].line || 1) - 1;
          while (elsLine > 0 && !/^\s*else\s*:/.test(lines[elsLine - 1] || '')) elsLine--;
        }
        for (let i = 0; i < branches.length; i++) ends.push(i + 1 < branches.length ? branches[i + 1][2] : (els.length ? elsLine : endLine));
        if (branches.length === 1 && !els.length) return [{ type: 'rb_if', inputs: { COND: { block: expr(s.test) }, DO: stack(s.body, s.line, endLine) } }];
        if (branches.length === 1) return [{ type: 'rb_if_else', inputs: { COND: { block: expr(s.test) }, DO: stack(s.body, s.line, ends[0]), ELSE: stack(els, elsLine, endLine) } }];
        const b = { type: 'go_if_elseif', extraState: { elseIf: branches.length - 1 }, inputs: {} };
        branches.forEach(([tst, bd, ln], i) => { b.inputs['IF' + i] = { block: expr(tst) }; const st = stack(bd, ln, ends[i]); if (st.block) b.inputs['DO' + i] = st; });
        if (els.length) { const st = stack(els, elsLine, endLine); if (st.block) b.inputs.ELSE = st; }
        for (const k of Object.keys(b.inputs)) if (!b.inputs[k].block) delete b.inputs[k];
        return [b];
      }
      case 'FunctionDef': throw new ConvertError('nestedDef', s, { name: s.name });
      case 'Return': throw new ConvertError('returnPlace', s);
      default: throw new ConvertError('unsupportedStmt', s, { what: s.type });
    }
  }

  // danh sách khối -> một chồng (khối sau nối vào "next" của khối trước)
  const chain = (blocks) => {
    for (let i = blocks.length - 2; i >= 0; i--) blocks[i].next = { block: blocks[i + 1] };
    return blocks[0] || null;
  };
  function stack(stmts, prevLine, endLine = Infinity) {
    const top = chain(body(stmts, prevLine, endLine));
    return top ? { block: top } : {};
  }
  // ô câu lệnh rỗng: bỏ khỏi khối (Blockly không nhận { })
  const clean = (b) => {
    if (!b || typeof b !== 'object') return b;
    for (const [k, v] of Object.entries(b.inputs || {})) {
      if (!v || (!v.block && !v.shadow)) { delete b.inputs[k]; continue; }
      clean(v.block); clean(v.shadow);
    }
    if (b.inputs && !Object.keys(b.inputs).length) delete b.inputs;
    if (b.next) clean(b.next.block);
    return b;
  };

  try {
    const top = tree.body;
    // 1. hàm được đăng ký làm kịch bản sự kiện: robot.on_start(f), robot.on_event('tin', f), robot.on_timer(giây, f)
    const hats = new Map();
    const regs = new Set();
    for (const s of top) {
      const c = s.type === 'Expr' ? s.value : null;
      if (!c || !isAttrCall(c, 'robot') || !['on_start', 'on_event', 'on_timer'].includes(c.func.attr)) continue;
      const fnArg = c.args[c.args.length - 1];
      if (!fnArg || fnArg.type !== 'Name') throw new ConvertError('badEvent', c);
      if (c.func.attr === 'on_start' && c.args.length === 1) hats.set(fnArg.id, { type: 'rb_start' });
      else if (c.func.attr === 'on_event' && c.args.length === 2 && isConst(c.args[0], 'str')) hats.set(fnArg.id, { type: 'go_when_receive', fields: { MSG: c.args[0].value } });
      else if (c.func.attr === 'on_timer' && c.args.length === 2) hats.set(fnArg.id, { type: 'go_when_timer', timer: c.args[0] });
      else throw new ConvertError('badEvent', c);
      regs.add(s);
    }
    // 2. khai báo trước các hàm (khối của tôi) để gọi được dù hàm viết sau
    for (const s of top) {
      if (s.type !== 'FunctionDef' || hats.has(s.name)) continue;
      const pr = s.params;
      if (pr.vararg || pr.kwarg || pr.kwonly.length || pr.args.some((a) => a.default)) throw new ConvertError('fnParams', s, { name: s.name });
      const last = s.body[s.body.length - 1];
      procs.set(s.name, { name: procName.get(s.name) || s.name, params: pr.args.map((a) => a.name), returns: !!(last && last.type === 'Return' && last.value) });
    }
    // 3. khai báo biến đúng / sai, danh sách ở đầu chương trình (bộ sinh Python tự thêm) -> bỏ qua
    const isDecl = (s) => {
      if (s.type !== 'Assign' || s.targets.length !== 1 || s.targets[0].type !== 'Name') return false;
      const v = bySafe.get(s.targets[0].id);
      if (!v) return false;
      const code = JSON.stringify(s.value, (k, x) => (['line', 'col', 'endLine', 'endCol', 'raw'].includes(k) ? undefined : x));
      if (v.type === 'Boolean') return isConst(s.value, 'bool') && s.value.value === false;
      if (v.type === 'List') return code === JSON.stringify({ type: 'List', elts: [0, 0, 0].map((x) => ({ type: 'Constant', value: x, kind: 'int' })) });
      if (v.type === '2DList') return s.value.type === 'List' && s.value.elts.length === 2 && s.value.elts.every((r) => r.type === 'List' && r.elts.length === 2 && r.elts.every((e) => isConst(e, 'int') && e.value === 0));
      return false;
    };
    let lead = 0;
    while (lead < top.length && (top[lead].type === 'Import' || isDecl(top[lead]))) lead++;

    const blocks = [];
    const nextTop = (s) => { const i = top.indexOf(s); return i + 1 < top.length ? top[i + 1].line : Infinity; };
    const mainStmts = top.slice(lead).filter((s) => s.type !== 'FunctionDef' && !regs.has(s));
    const startBlock = { type: 'rb_start' };
    blocks.push(startBlock);
    for (const s of top) {
      if (s.type !== 'FunctionDef') continue;
      const inner = s.body.filter((x) => x.type !== 'Global');
      if (hats.has(s.name)) {
        const h = hats.get(s.name);
        const hb = { type: h.type };
        if (h.fields) hb.fields = h.fields;
        if (h.timer) hb.inputs = { SECS: valueInput(h.timer, 'N') };
        const st = chain(body(inner, s.line, nextTop(s)));
        if (st) hb.next = { block: st };
        blocks.push(hb);
        continue;
      }
      const p = procs.get(s.name);
      const params = p.params.map((nm) => { const v = varOf(nm); return { name: v.name, id: v.id }; });
      let stmts = inner;
      const b = { type: p.returns ? 'procedures_defreturn' : 'procedures_defnoreturn', fields: { NAME: p.name }, extraState: { params } };
      if (p.returns) { b.inputs = { RETURN: { block: expr(stmts[stmts.length - 1].value) } }; stmts = stmts.slice(0, -1); }
      const st = chain(body(stmts, s.line, nextTop(s)));
      if (st) (b.inputs ||= {}).STACK = { block: st };
      blocks.push(b);
    }
    const main = chain(body(mainStmts, 0, Infinity, 0));
    if (main) startBlock.next = { block: main };
    // xếp các chồng khối từ trên xuống
    const size = (b) => { let n = 0; const v = (x) => { if (!x) return; n++; for (const i of Object.values(x.inputs || {})) { if (i.block && !i.block.output) v(i.block); } if (x.next) v(x.next.block); }; v(b); return n; };
    let y = 40;
    for (const b of blocks) { b.x = 40; b.y = y; y += 60 + size(b) * 46; clean(b); }
    const state = { blocks: { languageVersion: 0, blocks }, variables: vars.map((v) => (v.type ? { name: v.name, id: v.id, type: v.type } : { name: v.name, id: v.id })) };
    return { ok: true, state, errors: [] };
  } catch (e) {
    if (e instanceof ConvertError) return { ok: false, state: null, errors: [{ line: e.line, code: e.code, params: e.params }] };
    throw e;
  }
}

// các loại khối có trong một trạng thái (kiểm tra bài học chỉ cho dùng một số khối)
export function blockTypesOf(state) {
  const out = new Set();
  const v = (b) => { if (!b) return; out.add(b.type); for (const i of Object.values(b.inputs || {})) { v(i.block); } if (b.next) v(b.next.block); };
  for (const b of (state && state.blocks && state.blocks.blocks) || []) v(b);
  return out;
}
