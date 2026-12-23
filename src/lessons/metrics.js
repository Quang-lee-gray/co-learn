// Phân tích chương trình Python (code gõ tay hoặc sinh từ khối) để chấm các điều kiện
// "có dùng vòng lặp / nếu / hàm / biến / danh sách / cảm biến", "không quá N dòng".
import { parse } from '../lang/parser.js';

const SENSORS = new Set(['distance', 'color', 'brightness', 'is_bumped', 'heading', 'x', 'y', 'object_color', 'is_holding', 'junction',
  // VEXcode GO (bản 2.21)
  'eye_found_object', 'eye_detects', 'eye_brightness', 'eye_hue', 'bumper_pressed', 'detected_crash', 'drive_heading', 'drive_rotation',
  'drive_velocity', 'drive_is_done', 'rotation', 'timer', 'acceleration']);

// Số dòng code thật (bỏ dòng trống và dòng chú thích)
export function countLines(source) {
  return String(source || '').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).length;
}

export function codeInfo(source, mode, blockCount) {
  const info = {
    mode: mode || 'python',
    blockCount: Number.isFinite(blockCount) ? blockCount : null,
    lines: countLines(source),
    parsed: false,
    features: { loop: false, nested_loop: false, for: false, while: false, if: false, function: false, variable: false, list: false, sensor: false },
  };
  let ast;
  try { ast = parse(String(source || '')); } catch (_) { return info; }
  info.parsed = true;
  const f = info.features;
  const defs = new Set();
  const calls = new Set();
  const visit = (node, loopDepth) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const n of node) visit(n, loopDepth); return; }
    let depth = loopDepth;
    switch (node.type) {
      case 'For': f.for = true; f.loop = true; depth++; break;
      case 'While': f.while = true; f.loop = true; depth++; break;
      case 'If': case 'IfExp': f.if = true; break;
      case 'FunctionDef': defs.add(node.name); break;
      case 'Assign':
        if ((node.targets || []).some((t) => t && (t.type === 'Name' || t.type === 'Tuple'))) f.variable = true;
        break;
      case 'AugAssign': if (node.target && node.target.type === 'Name') f.variable = true; break;
      case 'List': if (node.elts && node.elts.length) f.list = true; break;
      case 'ListComp': f.list = true; break;
      case 'Call': {
        const fn = node.func;
        if (fn && fn.type === 'Name') calls.add(fn.id);
        if (fn && fn.type === 'Attribute') {
          if (fn.value && fn.value.type === 'Name' && fn.value.id === 'robot' && SENSORS.has(fn.attr)) f.sensor = true;
          if (['append', 'pop', 'insert', 'remove'].includes(fn.attr)) f.list = true;
        }
        break;
      }
      default: break;
    }
    if (depth >= 2) f.nested_loop = true;
    for (const key of Object.keys(node)) {
      if (key === 'type' || key === 'line' || key === 'col') continue;
      const v = node[key];
      if (v && typeof v === 'object') visit(v, depth);
    }
  };
  visit(ast, 0);
  f.function = [...defs].some((d) => calls.has(d));
  return info;
}
