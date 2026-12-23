// Bài học sân khấu (Level 2) — src/data/stage-lessons/<id>.json:
// {
//   id, level: 21 | 22 | 23, order, tags,
//   title / goal / intro: { vi, en }, hints: [{ vi, en } × 3],
//   blocks: ["@motion", "say_secs", "flag", ...] | "all",      // khối được phép ("@nhóm" = cả nhóm)
//   starter: { backdrop, variables, sprites: [{ name, lib, x, y, ..., scripts: [...] }] },   // dạng viết gọn (compact.js)
//   solution: { scripts: { "<tên nhân vật>": [kịch bản...] } }  // lời giải mẫu: thay kịch bản của các nhân vật
//   run: { time: 6, inputs: [{ t: 1, key: "right", dur: 1 }, { t: 2, click: "Rô-bô" }] },   // máy chấm chạy thử
//   pass / stars2 / stars3: [điều kiện...]                      // xem grader.js (STAGE_CHECKS)
// }
import { expandProject, SCRATCH_EQUIV } from './compact.js';
import { STAGE_CHECKS, blockTypeOf } from './grader.js';
import { typesOfCategory, CATEGORIES } from './spec.js';

const txt = (v) => (v && typeof v === 'object' ? { vi: String(v.vi || v.en || ''), en: String(v.en || v.vi || '') } : { vi: String(v || ''), en: String(v || '') });

export function expandStageAllowed(list) {
  if (!list || list === 'all') return null;
  const out = new Set(['math_number', 'text']);
  for (const item of list) {
    if (typeof item !== 'string') continue;
    if (item.startsWith('@')) {
      const cat = item.slice(1);
      if (CATEGORIES.includes(cat)) for (const t of typesOfCategory(cat)) out.add(t);
    } else out.add(blockTypeOf(item));
  }
  // bài soạn với khối cũ: cho thêm khối Scratch 3 tương đương
  for (const [st, old] of Object.entries(SCRATCH_EQUIV)) if (out.has(old)) out.add(st);
  return [...out];
}

function withSolution(starter, solution) {
  if (!solution) return null;
  if (solution.sprites) return solution;
  const copy = JSON.parse(JSON.stringify(starter));
  for (const sp of copy.sprites || []) if (solution.scripts && solution.scripts[sp.name]) sp.scripts = solution.scripts[sp.name];
  if (solution.variables) copy.variables = solution.variables;
  return copy;
}

export function normalizeStageLesson(def) {
  if (!def || !def.id) throw new Error('Bài học thiếu "id"');
  const checks = (l) => (Array.isArray(l) ? l.filter((c) => c && STAGE_CHECKS.includes(c.type)).map((c) => ({ ...c })) : []);
  const starter = def.starter || { sprites: [] };
  const starterProject = expandProject(starter);
  if (!starterProject) throw new Error('Bài sân khấu thiếu dự án khởi đầu');
  return {
    id: String(def.id),
    kind: 'stage',
    level: Math.max(1, Math.round(Number(def.level) || 21)),
    order: Number(def.order) || 0,
    tags: Array.isArray(def.tags) ? def.tags.slice() : [],
    title: txt(def.title),
    goal: txt(def.goal),
    intro: txt(def.intro),
    // gợi ý để trống (bài giáo viên đang soạn) thì bỏ qua
    hints: (Array.isArray(def.hints) ? def.hints : []).slice(0, 3).map(txt).filter((h) => h.vi || h.en),
    modes: ['stage'],
    defaultMode: 'stage',
    allowed: expandStageAllowed(def.blocks),
    starter: starterProject,
    // bài giáo viên đang soạn có thể chưa có lời giải: dùng tạm dự án khởi đầu
    solution: (def.solution && expandProject(withSolution(starter, def.solution))) || starterProject,
    run: {
      time: Math.max(1, Math.min(60, Number(def.run && def.run.time) || 6)),
      inputs: Array.isArray(def.run && def.run.inputs) ? def.run.inputs : [],
      seed: Number(def.run && def.run.seed) || 1,
    },
    pass: checks(def.pass),
    stars2: checks(def.stars2),
    stars3: checks(def.stars3),
    variants: [{}],
    custom: !!def.custom,
  };
}
