// Dạng viết gọn của dự án sân khấu (dùng trong file bài học) -> dự án đầy đủ (trạng thái khối Blockly).
//   sprite: { name, lib, x, y, dir, size, costume (từ 1), visible, rotation, scripts: [kịch bản] }
//   kịch bản: { hat: "flag" | "key" | "click" | "receive" | "clone", key, msg, do: [lệnh...] }
//   lệnh: ["move", 10], ["repeat", 4, [lệnh...]], ["if", ["touching", "_edge_"], [...]], ["set_var", "điểm", 0] ...
//   giá trị: số / chữ, hoặc ["x"], ["var", "điểm"], ["random", 1, 10], ["+", a, b], ["<", a, b], ["and", a, b] ...
import { HATS, STMTS, EXPRS, typeOfStmt, typeOfExpr, BY_TYPE } from './spec.js';
import { normalizeStageProject } from './model.js';

const ARITH = { '+': 'ADD', '-': 'MINUS', '*': 'MULTIPLY', '/': 'DIVIDE' };
const CMP = { '=': 'EQ', '!=': 'NEQ', '<': 'LT', '<=': 'LTE', '>': 'GT', '>=': 'GTE' };

export function expandProject(compact) {
  if (!compact || typeof compact !== 'object') return null;
  if (compact.sprites && compact.sprites.every((s) => s && s.blocks)) return normalizeStageProject(compact); // đã đầy đủ
  const vars = new Map();
  for (const name of compact.variables || []) if (typeof name === 'string') vars.set(name, 'v_' + name);
  const varRef = (name) => {
    if (!vars.has(name)) vars.set(name, 'v_' + name);
    return { id: vars.get(name) };
  };
  // danh sách (Scratch 3): biến loại 'list'
  const lists = new Map();
  const listRef = (name) => {
    if (!lists.has(name)) lists.set(name, 'l_' + name);
    return { id: lists.get(name) };
  };
  let n = 0;
  let prefix = 'b';
  const id = () => `${prefix}${++n}`;

  const shadowFor = (kind, v) => (kind === 'num'
    ? { type: 'math_number', id: id(), fields: { NUM: Number(v) || 0 } }
    : { type: 'text', id: id(), fields: { TEXT: v === undefined || v === null ? '' : String(v) } });

  function valueInput(kind, v, def) {
    if (Array.isArray(v)) {
      const block = expr(v);
      return kind === 'bool' ? { block } : { block, shadow: shadowFor(kind, def) };
    }
    if (kind === 'bool') return undefined;
    if (kind === 'num' && typeof v === 'string' && v.trim() !== '' && Number.isNaN(Number(v))) return { shadow: shadowFor('text', v) };
    return { shadow: shadowFor(kind === 'num' && typeof v === 'string' && Number.isNaN(Number(v)) ? 'text' : kind, v === undefined ? def : v) };
  }

  // literal trong ô "bất kỳ" (so sánh, biến): số -> ô số, chữ -> ô chữ
  const anyInput = (v) => valueInput(typeof v === 'number' ? 'num' : (Array.isArray(v) ? 'num' : 'text'), v, 0);
  // ô so sánh của Scratch là ô chữ (nhận cả số)
  const anyText = (v) => (Array.isArray(v) ? { block: expr(v), shadow: shadowFor('text', '') } : { shadow: shadowFor('text', v === undefined ? '' : v) });

  function fill(block, args, values) {
    args.forEach(([name, kind, def], i) => {
      const v = values[i] === undefined ? def : values[i];
      if (kind === 'stmt') {
        const first = chain(Array.isArray(v) ? v : []);
        if (first) (block.inputs || (block.inputs = {}))[name] = { block: first };
      } else if (kind === 'var') {
        (block.fields || (block.fields = {}))[name] = varRef(String(v));
      } else if (kind === 'list') {
        (block.fields || (block.fields = {}))[name] = listRef(String(v));
      } else if (kind.startsWith('field:') || kind.startsWith('target:')) {
        (block.fields || (block.fields = {}))[name] = v;
      } else {
        const inp = valueInput(kind, v, def);
        if (inp) (block.inputs || (block.inputs = {}))[name] = inp;
      }
    });
    return block;
  }

  function expr(e) {
    const [op, ...a] = e;
    if (op === 'var') return { type: 'variables_get', id: id(), fields: { VAR: varRef(String(a[0])) } };
    // bản 2.21: khối đúng như Scratch (không dùng khối tính toán chung của Blockly)
    if (op === 'random') return { type: 'st_random', id: id(), inputs: { FROM: valueInput('num', a[0], 1), TO: valueInput('num', a[1], 10) } };
    if (ARITH[op]) return { type: { '+': 'st_add', '-': 'st_sub', '*': 'st_mul', '/': 'st_div' }[op], id: id(), inputs: { A: valueInput('num', a[0], 0), B: valueInput('num', a[1], 0) } };
    if (op === 'mod') return { type: 'st_mod', id: id(), inputs: { A: valueInput('num', a[0], 0), B: valueInput('num', a[1], 1) } };
    if (op === 'round') return { type: 'st_round', id: id(), inputs: { A: valueInput('num', a[0], 0) } };
    if (op === '=' || op === '<' || op === '>') return { type: { '=': 'st_eq', '<': 'st_lt', '>': 'st_gt' }[op], id: id(), inputs: { A: anyText(a[0]), B: anyText(a[1]) } };
    if (CMP[op]) return { type: 'logic_compare', id: id(), fields: { OP: CMP[op] }, inputs: { A: anyInput(a[0]), B: anyInput(a[1]) } };
    if (op === 'and' || op === 'or') return { type: op === 'and' ? 'st_and' : 'st_or', id: id(), inputs: { A: { block: expr(a[0]) }, B: { block: expr(a[1]) } } };
    if (op === 'not') return { type: 'st_not', id: id(), inputs: { A: { block: expr(a[0]) } } };
    if (op === 'true' || op === 'false') return { type: 'logic_boolean', id: id(), fields: { BOOL: op.toUpperCase() } };
    const s = EXPRS[op];
    if (!s) throw new Error(`Không biết khối giá trị "${op}"`);
    return fill({ type: typeOfExpr(op), id: id() }, s.args, a);
  }

  function stmt(st) {
    const [op, ...a] = st;
    if (op === 'set_var') return { type: 'variables_set', id: id(), fields: { VAR: varRef(String(a[0])) }, inputs: { VALUE: anyInput(a[1]) } };
    if (op === 'change_var') return { type: 'math_change', id: id(), fields: { VAR: varRef(String(a[0])) }, inputs: { DELTA: valueInput('num', a[1], 1) } };
    const s = STMTS[op];
    if (!s) throw new Error(`Không biết khối lệnh "${op}"`);
    return fill({ type: typeOfStmt(op), id: id() }, s.args, a);
  }

  function chain(list) {
    let first = null, prev = null;
    for (const st of list) {
      const b = stmt(st);
      if (prev) prev.next = { block: b }; else first = b;
      prev = b;
    }
    return first;
  }

  function script(sc, i) {
    const h = HATS[sc.hat];
    if (!h) throw new Error(`Không biết khối mũ "${sc.hat}"`);
    const hat = fill({ type: h.type, id: id(), x: 30, y: 30 + i * 160 }, h.args, [sc.key || sc.msg]);
    const first = chain(sc.do || []);
    if (first) hat.next = { block: first };
    return hat;
  }

  const sprites = (compact.sprites || []).map((s, i) => {
    prefix = `s${i + 1}b`;
    n = 0;
    return {
      id: s.id || `s${i + 1}`,
      name: s.name,
      lib: s.lib,
      costume: Math.max(0, (Number(s.costume) || 1) - 1),
      x: s.x || 0,
      y: s.y || 0,
      dir: s.dir === undefined ? 90 : s.dir,
      size: s.size || 100,
      visible: s.visible !== false,
      rotation: s.rotation || 'all',
      blocks: { languageVersion: 0, blocks: (s.scripts || []).map(script) },
    };
  });
  return normalizeStageProject({
    kind: 'stage',
    name: compact.name || '',
    backdrop: compact.backdrop || 'blank',
    sprites,
    variables: [...[...vars].map(([name, vid]) => ({ name, id: vid })), ...[...lists].map(([name, lid]) => ({ name, id: lid, type: 'list' }))],
    selected: sprites[0] ? sprites[0].id : null,
  });
}

// Duyệt mọi khối (không tính khối bóng) của các kịch bản bắt đầu bằng khối mũ
export function walkScripts(project, fn) {
  for (const sp of project.sprites || []) {
    for (const top of (sp.blocks && sp.blocks.blocks) || []) {
      if (!BY_TYPE[top.type] || BY_TYPE[top.type].kind !== 'hat') continue;
      const visit = (b) => {
        if (!b) return;
        fn(b, sp);
        for (const inp of Object.values(b.inputs || {})) if (inp && inp.block) visit(inp.block);
        if (b.next && b.next.block) visit(b.next.block);
      };
      visit(top);
    }
  }
}

export function countBlocks(project) {
  let n = 0;
  walkScripts(project, () => { n++; });
  return n;
}

// khối Scratch 3 (bản 2.21) tương đương khối tính toán chung của Blockly trong bài cũ ("compare", "random"…)
export const SCRATCH_EQUIV = {
  st_add: 'math_arithmetic', st_sub: 'math_arithmetic', st_mul: 'math_arithmetic', st_div: 'math_arithmetic', st_random: 'math_random_int',
  st_gt: 'logic_compare', st_lt: 'logic_compare', st_eq: 'logic_compare', st_and: 'logic_operation', st_or: 'logic_operation', st_not: 'logic_negate',
  st_mod: 'math_modulo', st_round: 'math_round', st_switch_costume: 'st_costume', st_layer_go: 'st_front', st_costume_of: 'st_costume_number',
};

export function blockTypes(project) {
  const out = new Set();
  walkScripts(project, (b) => { out.add(b.type); if (SCRATCH_EQUIV[b.type]) out.add(SCRATCH_EQUIV[b.type]); });
  return out;
}
