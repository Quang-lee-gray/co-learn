// Danh mục bài học và huy hiệu của từng level (Robotics / Scratch / Python), đọc từ src/data/ và nội dung giáo viên soạn.
// Máy chủ dùng để chỉ ghi sao / tính điểm cho bài có thật thuộc level của em, và huy hiệu có thật của level đó.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const readFolder = (name) => {
  const dir = join(DATA, name);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(join(dir, f)));
};

const CHAPTERS = readJson(join(DATA, 'levels.json'));
const BADGES = readJson(join(DATA, 'badges.json'));
const BUILTIN_ROBOT = readFolder('lessons');
const BUILTIN_STAGE = readFolder('stage-lessons');

const TRACK_OF_LEVEL = { 1: 'robotics', 2: 'scratch', 3: 'python' };
export const trackOfUserLevel = (n) => TRACK_OF_LEVEL[n] || 'robotics';
const chapterOf = (lv) => CHAPTERS.find((c) => c.level === lv) || null;
const trackOfChapter = (lv) => { const c = chapterOf(lv); return c ? c.track : 'robotics'; };

// chương của một bài robot; bài "from" (kế thừa) không ghi chương thì lấy chương của bài gốc
function chapterOfDef(def, byId, depth = 0) {
  const lv = Math.round(Number(def.level));
  if (lv >= 1) return lv;
  const base = def.from && depth < 4 ? byId.get(def.from) : null;
  return base ? chapterOfDef(base, byId, depth + 1) : 1;
}

// Mã bài của từng level: { robotics: Set, scratch: Set, python: Set } — cùng quy tắc với giao diện (lessonRegistry.js)
export function lessonIdsByTrack(customDefs = []) {
  const out = { robotics: new Set(), scratch: new Set(), python: new Set() };
  const add = (track, id) => { if (out[track] && typeof id === 'string' && id) out[track].add(id); };
  const custom = (Array.isArray(customDefs) ? customDefs : []).filter((d) => d && typeof d.id === 'string' && d.id);
  const robot = [...BUILTIN_ROBOT, ...custom.filter((d) => d.kind !== 'stage')];
  const byId = new Map(robot.map((d) => [d.id, d]));
  for (const d of BUILTIN_ROBOT) add(trackOfChapter(chapterOfDef(d, byId)), d.id);
  for (const d of BUILTIN_STAGE) add('scratch', d.id);
  for (const d of custom) {
    if (d.kind === 'stage') { add('scratch', d.id); continue; }
    const lv = chapterOfDef(d, byId);
    const track = chapterOf(lv) && trackOfChapter(lv) !== 'scratch' ? trackOfChapter(lv) : 'robotics';
    add(track, d.id);
  }
  return out;
}

export function badgeIds(track) {
  return new Set(BADGES.filter((b) => !b.tracks || b.tracks.includes(track)).map((b) => b.id));
}

// Bộ nhớ đệm danh mục (nội dung giáo viên soạn đổi thì gọi invalidate).
// q: kết nối đang dùng — trong giao dịch phải truyền q của giao dịch (cùng một kết nối, thấy được dữ liệu chưa chốt).
export function createCatalog(db, { ttlMs = 60_000 } = {}) {
  let cached = null, at = 0;
  return {
    async lessons(track, q = db) {
      if (!cached || Date.now() - at > ttlMs) {
        const row = (await q.query("SELECT data FROM content WHERE kind = 'lessons'")).rows[0];
        cached = lessonIdsByTrack(row && Array.isArray(row.data) ? row.data : []);
        at = Date.now();
      }
      return cached[track] || new Set();
    },
    badges: badgeIds,
    invalidate() { cached = null; },
  };
}
