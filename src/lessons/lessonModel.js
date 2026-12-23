// Đọc và chuẩn hóa bài học (JSON). Không phụ thuộc giao diện -> dùng chung cho trình duyệt và kiểm thử.
//
// Định dạng một bài (src/data/lessons/<id>.json):
// {
//   id, level: <mã chương trong levels.json>, order, tags: ["draw"],
//   from: "<mã bài khác>",                     // (tùy chọn) kế thừa bài đó, chỉ ghi các phần khác (vd bản Python của bài khối)
//   title / goal / intro: { vi, en },          // tên bài, mục tiêu (1 câu), hướng dẫn ngắn
//   hints: [{ vi, en } × 3],                    // gợi ý mở dần 3 mức
//   modes: ["blocks"] | ["python"] | ["blocks", "python"], defaultMode,
//   blocks: ["forward", "turn_right", "@pen", "variables"] | "all",   // khối được phép ("@nhóm" = cả nhóm)
//   starter:  { blocks: <khối gọn | trạng thái Blockly>, python: "..." },
//   solution: { blocks: ..., python: "..." },   // lời giải mẫu (chỉ giáo viên xem)
//   field: "grid" | { base: "grid", start: {...}, zones: [...], ... },   // sân của bài
//   variants: [{ ...thay đổi sân... }],         // các sân thử thêm (chương trình phải đúng trên mọi sân)
//   end: "program" | "goal",                    // "goal": dừng ngay khi đạt mọi điều kiện bắt buộc
//   timeLimit: 90,                              // giây (đồng hồ mô phỏng)
//   pass: [điều kiện...], stars2: [...], stars3: [...],   // 1 sao / thêm cho 2 sao / thêm cho 3 sao
//   illustration: { path: true }                // hình minh họa có vẽ đường đi của lời giải
// }
import { normalizeField } from '../engine/field.js';
import { expandBlocks, resolveBlockType } from './compactBlocks.js';
import { BLOCK_TYPES_BY_CATEGORY } from '../ui/blocks/definitions.js';

export const CHECK_TYPES = [
  'reachZone', 'visitZones', 'stayInZone', 'drawShape', 'objectsInZone', 'objectsOutOfZone', 'noCollision', 'touch',
  'maxTime', 'maxBlocks', 'maxLines', 'mustUse', 'requireMode', 'output', 'sensorRange', 'floorColor', 'beep', 'pose', 'say', 'led',
];
export const FEATURES = ['loop', 'nested_loop', 'for', 'while', 'if', 'function', 'variable', 'list', 'sensor'];

const txt = (v) => (v && typeof v === 'object' ? { vi: String(v.vi || v.en || ''), en: String(v.en || v.vi || '') } : { vi: String(v || ''), en: String(v || '') });

// Bài giáo viên soạn trước bản 2.21 ghi khối cũ: thêm khối VEXcode GO tương ứng để bảng lệnh vẫn có khối dùng được
const LEGACY_TO_GO = {
  rb_forward: ['go_drive_for'], rb_backward: ['go_drive_for'], rb_turn_right: ['go_turn_for'], rb_turn_left: ['go_turn_for'],
  rb_turn_to: ['go_turn_to_heading'], rb_drive: ['go_drive'], rb_stop: ['go_stop_driving'], rb_set_speed: ['go_set_drive_velocity', 'go_set_turn_velocity'],
  rb_follow_line: ['go_eye_brightness'], rb_distance: ['go_eye_found_object', 'go_drive_until'], rb_bumped: ['go_bumper_pressed', 'go_drive_until'],
  rb_floor_color: ['go_eye_detects'], rb_color_is: ['go_eye_detects'], rb_junction_is: ['go_eye_detects'], rb_brightness: ['go_eye_brightness'],
  rb_heading: ['go_heading'], rb_object_color: ['go_eye_detects'], rb_object_color_is: ['go_eye_detects'],
  rb_arm_down: ['go_energize'], rb_arm_up: ['go_energize'], rb_grab: ['go_energize'], rb_release: ['go_energize'], rb_holding: ['go_energize'],
  rb_led: ['go_set_bumper_color'], rb_print: ['go_print', 'go_next_row'], rb_compare: ['go_compare'], rb_mod: ['go_remainder'], rb_math_fn: ['go_math_fn', 'go_round'],
  rb_list_new: ['variables'], rb_list_append: ['variables'], rb_list_get: ['variables'], rb_list_set: ['variables'],
};

export function expandAllowed(list) {
  if (!list || list === 'all') return null;
  const out = new Set(['rb_start']);
  for (const item of list) {
    if (typeof item !== 'string') continue;
    if (item.startsWith('@')) {
      const cat = item.slice(1);
      if (cat === 'variables' || cat === 'functions') out.add(cat);
      for (const t of BLOCK_TYPES_BY_CATEGORY[cat] || []) out.add(t);
    } else if (item === 'variables' || item === 'functions') out.add(item);
    else out.add(resolveBlockType(item));
  }
  for (const t of [...out]) for (const g of LEGACY_TO_GO[t] || []) out.add(g);
  return [...out];
}

export function normalizeLesson(def) {
  if (!def || typeof def !== 'object' || !def.id) throw new Error('Bài học thiếu "id"');
  const modes = (Array.isArray(def.modes) ? def.modes : ['blocks']).filter((m) => m === 'blocks' || m === 'python');
  if (!modes.length) modes.push('blocks');
  const checks = (list) => (Array.isArray(list) ? list.filter((c) => c && CHECK_TYPES.includes(c.type)).map((c) => ({ ...c })) : []);
  return {
    id: String(def.id),
    level: Math.max(1, Math.round(Number(def.level) || 1)),
    order: Number(def.order) || 0,
    tags: Array.isArray(def.tags) ? def.tags.slice() : [],
    title: txt(def.title),
    goal: txt(def.goal),
    intro: txt(def.intro),
    hints: (Array.isArray(def.hints) ? def.hints : []).slice(0, 3).map(txt),
    modes,
    defaultMode: modes.includes(def.defaultMode) ? def.defaultMode : modes[0],
    allowed: expandAllowed(def.blocks),
    starter: {
      blocks: expandBlocks(def.starter && def.starter.blocks) || null,
      python: (def.starter && typeof def.starter.python === 'string') ? def.starter.python : '',
    },
    solution: {
      blocks: expandBlocks(def.solution && def.solution.blocks) || null,
      python: (def.solution && typeof def.solution.python === 'string') ? def.solution.python : '',
    },
    field: def.field || 'grid',
    variants: [{}].concat(Array.isArray(def.variants) ? def.variants : []),
    end: def.end === 'goal' ? 'goal' : 'program',
    timeLimit: Math.max(5, Number(def.timeLimit) || 90),
    pass: checks(def.pass),
    stars2: checks(def.stars2),
    stars3: checks(def.stars3),
    illustration: def.illustration && typeof def.illustration === 'object' ? { ...def.illustration } : {},
  };
}

const clone = (o) => JSON.parse(JSON.stringify(o));

// Định nghĩa sân (JSON) của một sân thử: sân gốc + phần thay đổi của bài + phần thay đổi của sân thử
export function lessonFieldDef(lesson, variant, fieldDefs) {
  const spec = lesson.field;
  let def;
  if (typeof spec === 'string') {
    if (!fieldDefs[spec]) throw new Error(`Bài ${lesson.id}: không có sân "${spec}"`);
    def = clone(fieldDefs[spec]);
  } else {
    const base = spec.base ? fieldDefs[spec.base] : null;
    if (spec.base && !base) throw new Error(`Bài ${lesson.id}: không có sân "${spec.base}"`);
    def = Object.assign(base ? clone(base) : {}, clone(spec));
    delete def.base;
    if (base && base.generator && spec.generator) def.generator = { ...base.generator, ...spec.generator };
  }
  const patch = lesson.variants[variant] || {};
  const gen = def.generator;
  Object.assign(def, clone(patch));
  if (gen && patch.generator) def.generator = { ...gen, ...patch.generator };
  def.id = `lesson:${lesson.id}:${variant}`;
  return def;
}

export function lessonField(lesson, variant, fieldDefs, extra) {
  const def = lessonFieldDef(lesson, variant, fieldDefs);
  if (extra && extra.guides) def.guides = extra.guides;
  return normalizeField(def);
}

// Nét bút -> các đường gấp khúc liền mạch (để vẽ nét mẫu)
export function trailToPolylines(trail) {
  const out = [];
  let cur = null;
  for (const s of trail) {
    if (cur) {
      const last = cur[cur.length - 1];
      if (Math.abs(last[0] - s.x1) < 1e-6 && Math.abs(last[1] - s.y1) < 1e-6) { cur.push([s.x2, s.y2]); continue; }
    }
    cur = [[s.x1, s.y1], [s.x2, s.y2]];
    out.push(cur);
  }
  return out.map((points) => ({ points: points.map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]) }));
}

// Mọi điều kiện của bài (cho bảng tiêu chí)
export function allChecks(lesson) {
  return [
    ...lesson.pass.map((c) => ({ check: c, stars: 1 })),
    ...lesson.stars2.map((c) => ({ check: c, stars: 2 })),
    ...lesson.stars3.map((c) => ({ check: c, stars: 3 })),
  ];
}

// Sắp xếp bài theo chương rồi thứ tự. rank(level): vị trí của chương (mặc định: chính mã chương)
export function sortLessons(list, rank = (lv) => lv) {
  return list.slice().sort((a, b) => rank(a.level) - rank(b.level) || a.order - b.order || a.id.localeCompare(b.id));
}

// Bài kế thừa ("from"): lấy bài gốc rồi ghi đè các phần khác. defs: mọi bài (để tìm bài gốc)
export function resolveLessonDefs(defs) {
  const byId = new Map(defs.filter((d) => d && d.id).map((d) => [d.id, d]));
  const resolve = (d, depth = 0) => {
    if (!d || !d.from || depth > 3) return d;
    const base = resolve(byId.get(d.from), depth + 1);
    if (!base) return d;
    const out = { ...JSON.parse(JSON.stringify(base)), ...JSON.parse(JSON.stringify(d)) };
    delete out.from;
    out.derivedFrom = d.from;
    return out;
  };
  return defs.map((d) => resolve(d));
}
