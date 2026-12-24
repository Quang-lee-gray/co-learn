// Danh sách bài học, chương, huy hiệu — chia theo 3 level (chương trình học) của trung tâm:
//   Level 1 – Robotics (track "robotics"): robot + khối lệnh
//   Level 2 – Scratch  (track "scratch"):  sân khấu, nhân vật, hoạt hình, trò chơi
//   Level 3 – Python   (track "python"):   Python thuần — thuật toán + đồ họa rùa vẽ (không robot, từ bản 2.5)
// Bài robot + bài Python: src/data/lessons/*.json (bài Python có "kind": "py"; bài robot có "from" kế thừa bài khác);
// bài sân khấu: src/data/stage-lessons/*.json.
// Các file *.generated.js do build.mjs tự sinh. Giáo viên soạn thêm bài robot ngay trong ứng dụng (lưu trên máy chủ).
import LESSONS from './lessons.generated.js';
import STAGE_LESSONS from './stageLessons.generated.js';
import FIELDS from './fields.generated.js';
import LEVELS from './levels.json';
import BADGES from './badges.json';
import { normalizeLesson, sortLessons, resolveLessonDefs } from '../lessons/lessonModel.js';
import { normalizeStageLesson } from '../studio/lessonModel.js';
import { normalizePyLesson, isPyLessonDef } from '../pylab/lessonModel.js';
import { customFieldDefs } from './registry.js';

export const TRACKS = ['robotics', 'scratch', 'python'];
const TRACK_OF_LEVEL = { 1: 'robotics', 2: 'scratch', 3: 'python' };
export const trackOfUserLevel = (n) => TRACK_OF_LEVEL[n] || 'robotics';
export const levelOfTrack = (track) => Number(Object.keys(TRACK_OF_LEVEL).find((k) => TRACK_OF_LEVEL[k] === track)) || 1;
// chế độ lập trình của từng level: Robotics chỉ khối, Python chỉ Python
export const TRACK_MODES = { robotics: ['blocks'], python: ['python'], scratch: ['stage'] };

let lessons = null;
let customDefs = [];
let resolvedBuiltin = null;

export function fieldDefs() {
  const map = Object.fromEntries(FIELDS.map((d) => [d.id, d]));
  for (const d of customFieldDefs()) map[d.id] = d;
  return map;
}

export function chapterOf(level) { return LEVELS.find((c) => c.level === level) || null; }
export function trackOfChapter(level) { const c = chapterOf(level); return c ? c.track : 'robotics'; }
export function chapterRank(level) { const c = chapterOf(level); return c ? TRACKS.indexOf(c.track) * 100 + c.order : 999; }

export function setCustomLessons(defs) {
  customDefs = (defs || []).filter((d) => d && d.id);
  lessons = null;
}

export function customLessonDefs() { return customDefs; }

function builtinDefs() {
  if (!resolvedBuiltin) resolvedBuiltin = resolveLessonDefs(LESSONS.filter((d) => !isPyLessonDef(d)));
  return resolvedBuiltin;
}

export function getLessons() {
  if (!lessons) {
    const list = [];
    for (const def of builtinDefs()) {
      try { list.push(normalizeLesson(def)); } catch (_) { /* bỏ qua bài hỏng */ }
    }
    // bài Python thuần (Level 3): có sẵn + giáo viên soạn
    for (const def of [...LESSONS.filter(isPyLessonDef), ...customDefs.filter(isPyLessonDef).map((d) => ({ ...d, custom: true }))]) {
      try {
        const l = normalizePyLesson(def);
        if (trackOfChapter(l.level) !== 'python') l.level = 31;
        list.push(l);
      } catch (_) { /* bỏ qua bài hỏng */ }
    }
    for (const def of STAGE_LESSONS) {
      try { list.push(normalizeStageLesson(def)); } catch (_) { /* bỏ qua bài hỏng */ }
    }
    // bài giáo viên soạn: bài sân khấu (kind "stage", Level 2) hoặc bài robot
    for (const def of customDefs.filter((d) => d.kind === 'stage')) {
      try {
        const l = normalizeStageLesson(def);
        if (trackOfChapter(l.level) !== 'scratch') l.level = 21;
        l.custom = true;
        list.push(l);
      } catch (_) { /* bỏ qua bài hỏng */ }
    }
    const robotCustom = customDefs.filter((d) => d.kind !== 'stage' && !isPyLessonDef(d));
    for (const def of resolveLessonDefs([...builtinDefs(), ...robotCustom]).slice(builtinDefs().length)) {
      try {
        const l = normalizeLesson(def);
        if (!chapterOf(l.level) || trackOfChapter(l.level) === 'scratch') l.level = 1;
        l.custom = true;
        list.push(l);
      } catch (_) { /* bỏ qua bài hỏng */ }
    }
    lessons = sortLessons(list, chapterRank);
  }
  return lessons;
}

export function getTrackLessons(track) { return getLessons().filter((l) => trackOfChapter(l.level) === track); }
export function builtinLessonDef(id) { return builtinDefs().find((d) => d.id === id) || null; }
// bài Python có sẵn (dữ liệu gốc)
export function builtinPyDef(id) { return LESSONS.find((d) => isPyLessonDef(d) && d.id === id) || null; }
export function getLesson(id) { return getLessons().find((l) => l.id === id) || null; }
export function getLevels() { return LEVELS.slice().sort((a, b) => chapterRank(a.level) - chapterRank(b.level)); }
export function getChapters(track) { return getLevels().filter((c) => c.track === track); }
export function getLevel(n) { return chapterOf(n) || LEVELS[0]; }
// số thứ tự của chương trong level của nó (Python: chương 31 là "Chương 1", chương 35 là "Chương 5")
export function chapterNumber(level) {
  const c = chapterOf(level);
  if (!c) return level;
  return getChapters(c.track).findIndex((x) => x.level === level) + 1;
}
export function getBadges(track) { return track ? BADGES.filter((b) => !b.tracks || b.tracks.includes(track)) : BADGES; }
export function lessonNumber(lesson) {
  const same = getLessons().filter((l) => l.level === lesson.level);
  return same.findIndex((l) => l.id === lesson.id) + 1;
}
// bài sân khấu có sẵn (dữ liệu gốc trong file) — để giáo viên "Nhân bản để sửa"
export function builtinStageDef(id) { return STAGE_LESSONS.find((d) => d.id === id) || null; }
