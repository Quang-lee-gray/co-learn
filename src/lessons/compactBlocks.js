// Cách viết khối lệnh gọn trong file bài học (JSON) -> trạng thái Blockly đầy đủ.
//
// Chương trình là một mảng câu lệnh; mỗi câu lệnh là [tên, ...tham số] theo đúng thứ tự ô trên khối:
//   ["pen_down"], ["repeat", 4, [["forward", 60], ["turn_right", 90]]]
//   ["if_else", ["color_is", "green"], [...nhánh đúng], [...nhánh sai]]
//   ["set", "đếm", 0], ["change", "đếm", 1], ["print", ["get", "đếm"]]
//   ["def", "hình vuông", ["cạnh"], [...thân]], ["call", "hình vuông", 50]
//   ["defr", "tổng", ["a", "b"], [...thân], ["arith", ["get", "a"], "ADD", ["get", "b"]]]
// Tên khối viết tắt bỏ "rb_" (forward = rb_forward). Số -> ô số, chuỗi -> ô chữ (hoặc giá trị ô chọn),
// true/false -> khối đúng/sai. File bài học cũng có thể ghi thẳng trạng thái Blockly (đối tượng có "blocks").
import { BLOCK_DEFS } from '../ui/blocks/definitions.js';

const DEFS = new Map(BLOCK_DEFS.map((d) => [d.type, d]));

function argList(def) {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const args = def['args' + i];
    if (!args) continue;
    for (const a of args) if (a.type !== 'field_image' && a.type !== 'input_dummy') out.push(a);
  }
  return out;
}

export function resolveBlockType(name) {
  if (DEFS.has('rb_' + name)) return 'rb_' + name;
  if (DEFS.has('go_' + name)) return 'go_' + name;
  return name;
}

export function isCompact(spec) { return Array.isArray(spec); }

export function expandBlocks(spec) {
  if (!spec) return null;
  if (!Array.isArray(spec)) return spec; // đã là trạng thái Blockly
  const vars = new Map();
  const varTypes = new Map();   // loại biến VEXcode GO: '' số, 'Boolean', 'List', '2DList'
  const procs = new Map();
  const varId = (name) => {
    const key = String(name);
    if (!vars.has(key)) vars.set(key, `v${vars.size + 1}`);
    return vars.get(key);
  };
  for (const st of spec) {
    if (Array.isArray(st) && (st[0] === 'def' || st[0] === 'defr')) procs.set(st[1], { params: st[2] || [], returns: st[0] === 'defr' });
  }

  const valueInput = (v, plain) => {
    if (typeof v === 'number') {
      const b = { type: 'math_number', fields: { NUM: v } };
      return plain ? { block: b } : { shadow: b };
    }
    if (typeof v === 'string') {
      const b = { type: 'text', fields: { TEXT: v } };
      return plain ? { block: b } : { shadow: b };
    }
    if (typeof v === 'boolean') return { block: { type: 'rb_bool', fields: { VALUE: v ? 'TRUE' : 'FALSE' } } };
    return { block: expr(v) };
  };

  const call = (args, asValue) => {
    const [name, ...cargs] = args;
    const p = procs.get(name);
    if (!p) throw new Error(`Khối của em "${name}" chưa được định nghĩa`);
    const b = { type: asValue ? 'procedures_callreturn' : 'procedures_callnoreturn', extraState: { name, params: p.params.slice() } };
    cargs.forEach((a, i) => { (b.inputs || (b.inputs = {}))['ARG' + i] = valueInput(a, true); });
    return b;
  };

  const generic = (name, args) => {
    const type = resolveBlockType(name);
    const def = DEFS.get(type);
    if (!def) throw new Error(`Không có khối "${name}"`);
    const params = argList(def);
    if (args.length > params.length) throw new Error(`Khối "${name}" nhận tối đa ${params.length} giá trị`);
    const b = { type };
    params.forEach((p, i) => {
      const v = args[i];
      if (v === undefined || v === null) return;
      if (p.type === 'input_value') (b.inputs || (b.inputs = {}))[p.name] = valueInput(v);
      else if (p.type === 'input_statement') {
        const first = chain(v);
        if (first) (b.inputs || (b.inputs = {}))[p.name] = { block: first };
      } else if (p.type === 'field_variable') {
        const id = varId(v);
        if (p.variableTypes && p.variableTypes[0]) varTypes.set(id, p.variableTypes[0]);
        (b.fields || (b.fields = {}))[p.name] = { id };
      }
      else (b.fields || (b.fields = {}))[p.name] = v;
    });
    return b;
  };

  function expr(e) {
    if (!Array.isArray(e)) throw new Error('Biểu thức không hợp lệ: ' + JSON.stringify(e));
    const [name, ...args] = e;
    if (name === 'get') return { type: 'variables_get', fields: { VAR: { id: varId(args[0]) } } };
    if (name === 'call') return call(args, true);
    if (name === 'list') {
      const b = { type: 'lists_create_with', extraState: { itemCount: args.length } };
      args.forEach((a, i) => { (b.inputs || (b.inputs = {}))['ADD' + i] = valueInput(a, true); });
      return b;
    }
    return generic(name, args);
  }

  function stmt(s) {
    if (!Array.isArray(s)) throw new Error('Câu lệnh không hợp lệ: ' + JSON.stringify(s));
    const [name, ...args] = s;
    if (name === 'set') return { type: 'variables_set', fields: { VAR: { id: varId(args[0]) } }, inputs: { VALUE: valueInput(args[1]) } };
    if (name === 'change') return { type: 'math_change', fields: { VAR: { id: varId(args[0]) } }, inputs: { DELTA: valueInput(args[1]) } };
    if (name === 'call') return call(args, false);
    return generic(name, args);
  }

  function chain(list) {
    if (!list || !list.length) return null;
    const blocks = list.map(stmt);
    for (let i = blocks.length - 2; i >= 0; i--) blocks[i].next = { block: blocks[i + 1] };
    return blocks[0];
  }

  // ước lượng chiều cao (px) để xếp các khối "định nghĩa" bên dưới chương trình chính
  const height = (list) => (list || []).reduce((h, s) => {
    if (!Array.isArray(s)) return h;
    let k = 48;
    for (const a of s) if (Array.isArray(a) && a.length && a.every((x) => Array.isArray(x))) k += 24 + height(a);
    return h + k;
  }, 0);

  const main = spec.filter((s) => !(Array.isArray(s) && (s[0] === 'def' || s[0] === 'defr')));
  const defs = spec.filter((s) => Array.isArray(s) && (s[0] === 'def' || s[0] === 'defr'));
  const start = { type: 'rb_start', x: 40, y: 40 };
  const first = chain(main);
  if (first) start.next = { block: first };
  const top = [start];
  let y = 40 + 56 + height(main) + 56;
  for (const d of defs) {
    const [kind, name, params, body, ret] = d;
    const b = {
      type: kind === 'defr' ? 'procedures_defreturn' : 'procedures_defnoreturn',
      x: 40, y,
      fields: { NAME: name },
      extraState: { params: (params || []).map((p) => ({ name: p, id: varId(p) })) },
    };
    const stack = chain(body);
    if (stack) b.inputs = { STACK: { block: stack } };
    if (kind === 'defr' && ret !== undefined) (b.inputs || (b.inputs = {})).RETURN = valueInput(ret, true);
    top.push(b);
    y += 80 + height(body) + 40;
  }
  const state = { blocks: { languageVersion: 0, blocks: top } };
  if (vars.size) state.variables = [...vars].map(([name, id]) => (varTypes.has(id) ? { name, id, type: varTypes.get(id) } : { name, id }));
  return state;
}
