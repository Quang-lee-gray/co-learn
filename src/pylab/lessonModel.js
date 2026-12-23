// Bài học Level 3 (Python thuần, không robot) — file src/data/lessons/*.json có "kind": "py".
// {
//   "id", "kind": "py", "level": <chương 31..35>, "order", "tags": [...],
//   "title" / "goal" / "intro": { vi, en },   goal = đề bài ngắn, intro = phần giảng giải (markdown đơn giản)
//   "hints": [3 gợi ý { vi, en }],
//   "starter": "code khởi đầu", "solution": "lời giải mẫu",
//   "examples": [{ "input": "3\n4", "output": "7" }],  ví dụ hiện cho học sinh (output bỏ trống: lấy từ lời giải)
//   "tests": [{ "input": "..." }],                       bộ test ẩn (output bỏ trống: lấy từ lời giải)
//   "graphics": true,                                    bài vẽ bằng rùa: chấm bằng cách so hình với lời giải
//   "colors": true,                                      (bài vẽ) màu nét / màu tô cũng phải giống
//   "stars2": [ { "type": "mustUse", "features": ["for"] } ], "stars3": [ { "type": "maxLines", "count": 6 } ],
//   "timeLimit": 2                                       giây cho mỗi bộ test
// }
// Điều kiện 1 sao luôn là: đúng mọi bộ test (bài thuật toán) / vẽ đúng hình (bài vẽ).
// Kiểu điều kiện thêm: mustUse (for, while, loop, if, function, list, variable), maxLines (count), mustCall (name — vd "circle").
export const PY_CHECKS = ['mustUse', 'maxLines', 'mustCall'];
export const PY_FEATURES = ['loop', 'for', 'while', 'if', 'function', 'list', 'variable', 'nested_loop'];

const tx = (o) => ({ vi: String((o && o.vi) || ''), en: String((o && (o.en || o.vi)) || '') });
const lines = (s) => String(s == null ? '' : s).replace(/\r\n?/g, '\n');

function normCheck(c) {
  if (!c || !PY_CHECKS.includes(c.type)) throw new Error('Điều kiện không hợp lệ: ' + JSON.stringify(c));
  if (c.type === 'mustUse') {
    const features = (Array.isArray(c.features) ? c.features : [c.feature]).filter((f) => PY_FEATURES.includes(f));
    if (!features.length) throw new Error('mustUse cần "features"');
    return { type: 'mustUse', features };
  }
  if (c.type === 'maxLines') return { type: 'maxLines', count: Math.max(1, Math.round(Number(c.count) || 1)) };
  return { type: 'mustCall', name: String(c.name || '').trim() };
}

export function isPyLessonDef(def) { return !!def && def.kind === 'py'; }

export function normalizePyLesson(def) {
  if (!isPyLessonDef(def)) throw new Error('Không phải bài Python');
  if (!def.id) throw new Error('Bài Python thiếu id');
  const graphics = !!def.graphics;
  const examples = (Array.isArray(def.examples) ? def.examples : []).map((e) => ({ input: lines(e.input), output: e.output == null ? null : lines(e.output) }));
  const tests = (Array.isArray(def.tests) ? def.tests : []).map((e) => ({ input: lines(e.input), output: e.output == null ? null : lines(e.output) }));
  if (!graphics && !examples.length && !tests.length) throw new Error(`Bài ${def.id}: cần ít nhất một ví dụ / bộ test`);
  const hints = (Array.isArray(def.hints) ? def.hints : []).map(tx);
  return {
    kind: 'py',
    id: String(def.id),
    level: Math.round(Number(def.level)) || 31,
    order: Number(def.order) || 0,
    tags: Array.isArray(def.tags) ? def.tags.map(String) : [],
    title: tx(def.title),
    goal: tx(def.goal),
    intro: tx(def.intro),
    hints,
    starter: { python: lines(def.starter) },
    solution: { python: lines(def.solution) },
    examples,
    tests,
    graphics,
    colors: !!def.colors,
    timeLimit: Math.max(0.5, Math.min(10, Number(def.timeLimit) || 2)),
    pass: [{ type: graphics ? 'drawing' : 'tests' }],
    stars2: (Array.isArray(def.stars2) ? def.stars2 : []).map(normCheck),
    stars3: (Array.isArray(def.stars3) ? def.stars3 : []).map(normCheck),
    // trường dùng chung với bài robot (danh sách bài, bảng quản lý)
    modes: ['python'],
    defaultMode: 'python',
    variants: [{}],
    allowed: null,
    illustration: {},
    custom: !!def.custom,
  };
}
