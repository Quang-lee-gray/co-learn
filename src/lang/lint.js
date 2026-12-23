// Kiểm tra code Python khi đang gõ (chưa cần chạy):
//  - lỗi cú pháp (dùng đúng parser/compiler của bộ thực thi)
//  - lỗi chắc chắn xảy ra khi chạy: lệnh robot không tồn tại, sai số giá trị, thư viện không có
//  - cảnh báo lỗi hay gặp mà Python không báo: quên () sau lệnh robot, so sánh màu bằng tên tiếng Việt,
//    dùng tên chưa từng được gán giá trị
// Kết quả: [{ line, col, endLine, endCol, severity: 'error'|'warning', err: { kind, code, params, isPySyntaxError } }]
import { parse } from './parser.js';
import { Compiler } from './compiler.js';
import { PyFloat } from './objects.js';
import { makeBuiltins } from './builtins.js';
import { suggest } from './errors.js';
import { ROBOT_API } from '../runtime/robotApi.js';
import { TurtleWorld, makeTurtleModule } from '../pylab/turtle.js';
import { COLOR_NAMES, resolveColor } from '../engine/colors.js';

const ROBOT_NAMES = new Set(ROBOT_API.map((a) => a.name));
const ROBOT_PARAMS = Object.fromEntries(ROBOT_API.map((a) => [a.name, a.params.length]));
const MODULES = {
  math: ['pi', 'e', 'tau', 'inf', 'nan', 'sqrt', 'exp', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh',
    'degrees', 'radians', 'fabs', 'log', 'log2', 'log10', 'pow', 'hypot', 'copysign', 'fmod', 'floor', 'ceil', 'trunc', 'factorial',
    'gcd', 'lcm', 'comb', 'perm', 'isclose', 'isfinite', 'isinf', 'isnan', 'fsum', 'prod', 'dist'],
  random: ['seed', 'random', 'uniform', 'randint', 'randrange', 'choice', 'shuffle', 'sample', 'choices'],
  time: ['time', 'monotonic', 'perf_counter', 'sleep'],
  robot: [...ROBOT_NAMES],
};
// Level 3 (Python thuần, opts.pylab): không có robot, có thư viện turtle
const PYLAB_MODULES = { math: MODULES.math, random: MODULES.random, time: MODULES.time, turtle: [...makeTurtleModule(new TurtleWorld()).dict.keys()] };
let ACTIVE = { modules: MODULES, pylab: false };
const COLOR_FUNCS = new Set(['color', 'object_color']);

let builtinNames = null;
let pylabBuiltins = null;
function builtins() {
  if (!builtinNames) builtinNames = new Set([...makeBuiltins().keys(), 'robot', '__name__']);
  if (!ACTIVE.pylab) return builtinNames;
  if (!pylabBuiltins) { pylabBuiltins = new Set(builtinNames); pylabBuiltins.delete('robot'); }
  return pylabBuiltins;
}

// opts.pylab: kiểm tra theo Level 3 (Python thuần — không robot, có turtle)
export function lintPython(source, opts = {}) {
  ACTIVE = opts.pylab ? { modules: PYLAB_MODULES, pylab: true } : { modules: MODULES, pylab: false };
  const out = [];
  let ast;
  try {
    ast = parse(source);
    new Compiler({ makeFloat: (v) => new PyFloat(v) }).compileModule(ast);
  } catch (e) {
    if (e && e.isPySyntaxError) {
      out.push({ line: e.line || 1, col: e.col || 0, endLine: e.line || 1, endCol: Math.max((e.endCol || 0), (e.col || 0) + 1), severity: 'error', err: e });
      return out;
    }
    throw e;
  }
  const defined = collectDefined(ast);
  const isRobotAttr = (n) => !ACTIVE.pylab && n && n.type === 'Attribute' && n.value.type === 'Name' && n.value.id === 'robot' && !defined.userRobot;

  const add = (node, severity, kind, code, params, endCol) => {
    const line = node.attrLine || node.line;
    const col = node.attrCol !== undefined ? node.attrCol : node.col;
    out.push({ line, col, endLine: line, endCol: endCol !== undefined ? endCol : col + 1, severity, err: { kind, code, params } });
  };

  // duyệt cây, biết nút cha để nhận ra lệnh robot "không được gọi"
  const visit = (node, parent, inTest) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const n of node) visit(n, parent, inTest); return; }
    switch (node.type) {
      case 'Attribute':
        if (isRobotAttr(node)) {
          const name = node.attr;
          if (!ROBOT_NAMES.has(name)) {
            add(node, 'error', 'AttributeError', 'module_no_attr', { module: 'robot', name, suggestion: suggest(name, [...ROBOT_NAMES]) }, node.attrCol + name.length);
          } else if (!(parent && parent.type === 'Call' && parent.func === node)) {
            add(node, 'warning', 'Warning', 'lint_not_called', { name: 'robot.' + name, inTest: !!inTest, hasParams: ROBOT_PARAMS[name] > 0 }, node.attrCol + name.length);
          }
        } else if (node.value.type === 'Name' && ACTIVE.modules[node.value.id] && node.value.id !== 'robot' && defined.imports.has(node.value.id)) {
          const mod = node.value.id;
          if (!ACTIVE.modules[mod].includes(node.attr)) {
            add(node, 'error', 'AttributeError', 'module_no_attr', { module: mod, name: node.attr, suggestion: suggest(node.attr, ACTIVE.modules[mod]) }, node.attrCol + node.attr.length);
          }
        }
        break;
      case 'Call':
        if (isRobotAttr(node.func) && ROBOT_NAMES.has(node.func.attr)) {
          const hasStar = node.args.some((a) => a.type === 'Starred') || node.keywords.some((k) => k.arg === null);
          const given = node.args.length + node.keywords.length;
          const need = ROBOT_PARAMS[node.func.attr];
          if (!hasStar && given !== need) {
            const spec = ROBOT_API.find((a) => a.name === node.func.attr);
            add(node.func, 'error', 'TypeError', 'robot_arg_count', { func: node.func.attr, min: need, max: need, given, example: spec.example }, node.func.attrCol + node.func.attr.length);
          }
        }
        break;
      case 'Compare': {
        const parts = [node.left, ...node.comparators];
        for (let i = 0; i < node.ops.length; i++) {
          if (node.ops[i] !== '==' && node.ops[i] !== '!=') continue;
          const [a, b] = [parts[i], parts[i + 1]];
          for (const [call, lit] of [[a, b], [b, a]]) {
            if (call && call.type === 'Call' && isRobotAttr(call.func) && COLOR_FUNCS.has(call.func.attr) &&
                lit && lit.type === 'Constant' && lit.kind === 'str') {
              const v = lit.value;
              const valid = COLOR_NAMES.includes(v) || (call.func.attr === 'object_color' && v === 'none');
              if (!valid) {
                const r = resolveColor(v);
                const len = JSON.stringify(v).length;
                if (r && COLOR_NAMES.includes(r.name)) add(lit, 'warning', 'Warning', 'lint_color_name', { value: v, suggestion: r.name, func: call.func.attr }, lit.col + len);
                else add(lit, 'warning', 'Warning', 'lint_color_unknown', { value: v, colors: COLOR_NAMES.map((c) => `"${c}"`).join(', ') }, lit.col + len);
              }
            }
          }
        }
        break;
      }
      case 'Name':
        if (node.ctx !== 'store' && !defined.names.has(node.id) && !builtins().has(node.id)) {
          // Level 3: học sinh quen Level 1 gõ robot.… — nhắc rằng ở đây không có robot
          if (ACTIVE.pylab && node.id === 'robot') add(node, 'warning', 'NameError', 'lint_no_robot', { name: 'robot' }, node.col + 5);
          else add(node, 'warning', 'NameError', 'lint_undefined', { name: node.id, suggestion: suggest(node.id, [...defined.names, ...builtins()]) }, node.col + node.id.length);
        }
        break;
      case 'Import':
        for (const a of node.names) {
          if (!ACTIVE.modules[a.name]) add(node, 'error', 'ModuleNotFoundError', 'no_module', { name: a.name, available: Object.keys(ACTIVE.modules) }, node.col + 6);
        }
        break;
      case 'ImportFrom':
        if (!ACTIVE.modules[node.module]) add(node, 'error', 'ModuleNotFoundError', 'no_module', { name: node.module, available: Object.keys(ACTIVE.modules) }, node.col + 4);
        break;
    }
    // điều kiện của if / while / phép logic: dùng để báo "luôn đúng" khi quên ()
    const testKeys = node.type === 'If' || node.type === 'While' || node.type === 'IfExp' ? ['test'] : [];
    for (const key of Object.keys(node)) {
      if (key === 'line' || key === 'col' || key === 'type') continue;
      const child = node[key];
      if (child && typeof child === 'object') {
        const childInTest = testKeys.includes(key) || ((node.type === 'BoolOp' || (node.type === 'UnaryOp' && node.op === 'not')) && inTest);
        if (node.type === 'Assign' && key === 'targets') { markStore(child); }
        visit(child, Array.isArray(child) ? node : node, childInTest);
      }
    }
  };
  visit(ast.body, ast, false);
  out.sort((x, y) => x.line - y.line || x.col - y.col);
  return dedupe(out);
}

function dedupe(list) {
  const seen = new Set();
  return list.filter((d) => {
    const k = `${d.line}:${d.col}:${d.err.code}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Đánh dấu tên ở vế trái phép gán (không phải "dùng" tên)
function markStore(targets) {
  const mark = (t) => {
    if (!t) return;
    if (t.type === 'Name') t.ctx = 'store';
    else if (t.type === 'Tuple' || t.type === 'List') t.elts.forEach(mark);
    else if (t.type === 'Starred') mark(t.value);
  };
  (Array.isArray(targets) ? targets : [targets]).forEach(mark);
}

// Thu thập mọi tên được gán ở bất kỳ đâu (đơn giản hóa phạm vi: đủ để bắt lỗi gõ sai tên)
function collectDefined(ast) {
  const names = new Set();
  const imports = new Set();
  let userRobot = false;
  const addTarget = (t) => {
    if (!t) return;
    if (t.type === 'Name') { names.add(t.id); t.ctx = 'store'; if (t.id === 'robot') userRobot = true; }
    else if (t.type === 'Tuple' || t.type === 'List') t.elts.forEach(addTarget);
    else if (t.type === 'Starred') addTarget(t.value);
  };
  const addParams = (p) => {
    if (!p) return;
    for (const a of p.args) names.add(a.name);
    for (const a of p.kwonly) names.add(a.name);
    if (p.vararg) names.add(p.vararg);
    if (p.kwarg) names.add(p.kwarg);
  };
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    switch (node.type) {
      case 'Assign': node.targets.forEach(addTarget); break;
      case 'AugAssign': if (node.target.type === 'Name') names.add(node.target.id); break;
      case 'For': addTarget(node.target); break;
      case 'FunctionDef': names.add(node.name); addParams(node.params); break;
      case 'Lambda': addParams(node.params); break;
      case 'Import':
        for (const a of node.names) { const n = a.asname || a.name.split('.')[0]; names.add(n); imports.add(n); }
        break;
      case 'ImportFrom':
        if (node.names === '*') { for (const n of ACTIVE.modules[node.module] || []) names.add(n); }
        else for (const a of node.names) names.add(a.asname || a.name);
        break;
      case 'Global': case 'Nonlocal': node.names.forEach((n) => names.add(n)); break;
      case 'Try': for (const h of node.handlers) if (h.name) names.add(h.name); break;
      case 'ListComp': case 'SetComp': case 'DictComp': case 'GeneratorExp':
        for (const g of node.generators) addTarget(g.target);
        break;
      case 'Delete': break;
    }
    for (const key of Object.keys(node)) {
      if (key === 'line' || key === 'col' || key === 'type') continue;
      const child = node[key];
      if (child && typeof child === 'object') walk(child);
    }
  };
  walk(ast.body);
  return { names, imports, userRobot };
}
