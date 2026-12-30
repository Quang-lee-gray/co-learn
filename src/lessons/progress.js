// Tiến độ học sinh: sao, điểm kinh nghiệm (XP), cấp bậc, mở khóa bài, huy hiệu. Hàm thuần — dễ kiểm thử.
// vocab (bản 2.20): sao luyện từ vựng tiếng Anh theo buổi — không tính vào XP / điểm thi đua.
// rush (bản 2.21.0-beta.10): Debug Rush – sửa "code bị nguyền" của từng bài: { best: giây nhanh nhất, wins: số lần thắng }.
// cards (bản 2.21.0-beta.10): sổ tay khối lệnh – thẻ ghi nhớ của từng loại khối: { box: 0..5, due: lúc cần ôn lại, seen }.
// arena (bản 2.21.0-beta.24): Vượt ải – sao từng ải { stages: { "<chương>-<ải>": 1..3 } } (src/arena/map.js).
import { normalizeVocabEntry, mergeVocabEntry } from '../english/vocabCore.js';
import { normalizeBuild, mergeBuild } from '../robot/build.js';

export const XP_PER_STAR = 10;
export const BADGE_XP = 20;

export const RANKS = [
  { min: 0, name: { vi: 'Tập sự', en: 'Beginner' } },
  { min: 60, name: { vi: 'Thợ máy nhí', en: 'Junior mechanic' } },
  { min: 180, name: { vi: 'Lập trình viên nhí', en: 'Junior coder' } },
  { min: 360, name: { vi: 'Kỹ sư robot', en: 'Robot engineer' } },
  { min: 600, name: { vi: 'Nhà phát minh', en: 'Inventor' } },
  { min: 900, name: { vi: 'Bậc thầy robot', en: 'Robot master' } },
];

export function emptyProgress() {
  return { version: 1, xp: 0, lessons: {}, badges: {}, last: null, flags: {}, vocab: {}, rush: {}, cards: {}, robot: null, title: null, titles: {}, arena: { stages: {} }, updatedAt: 0 };
}

export function normalizeProgress(p) {
  const out = emptyProgress();
  if (!p || typeof p !== 'object') return out;
  out.xp = Math.max(0, Number(p.xp) || 0);
  out.updatedAt = Number(p.updatedAt) || 0;
  if (p.lessons && typeof p.lessons === 'object') {
    for (const [id, e] of Object.entries(p.lessons)) {
      if (!e || typeof e !== 'object') continue;
      out.lessons[id] = {
        stars: Math.max(0, Math.min(3, Number(e.stars) || 0)),
        done: !!e.done,
        attempts: Math.max(0, Number(e.attempts) || 0),
        passedAt: e.passedAt ? Number(e.passedAt) : null,
        bestTime: e.bestTime === null || e.bestTime === undefined ? null : Number(e.bestTime),
        hints: Math.max(0, Math.min(3, Number(e.hints) || 0)),
        code: e.code && typeof e.code === 'object' ? e.code : null,
        updatedAt: Number(e.updatedAt) || 0,
      };
    }
  }
  if (p.badges && typeof p.badges === 'object') {
    for (const [id, at] of Object.entries(p.badges)) out.badges[id] = Number(at) || Date.now();
  }
  if (p.last && typeof p.last === 'object' && ['home', 'project', 'lesson', 'stage'].includes(p.last.view)) out.last = { view: p.last.view, id: p.last.id || null };
  if (p.flags && typeof p.flags === 'object') for (const [k, v] of Object.entries(p.flags)) out.flags[k] = !!v;
  if (p.vocab && typeof p.vocab === 'object') {
    for (const [id, e] of Object.entries(p.vocab)) { const n = normalizeVocabEntry(e); if (n) out.vocab[id] = n; }
  }
  if (p.rush && typeof p.rush === 'object') {
    for (const [id, e] of Object.entries(p.rush)) { const n = normalizeRush(e); if (n && id.length <= 120) out.rush[id] = n; }
  }
  if (p.cards && typeof p.cards === 'object') {
    for (const [type, e] of Object.entries(p.cards)) { const n = normalizeCard(e); if (n && CARD_KEY.test(type)) out.cards[type] = n; }
  }
  // xưởng lắp ráp robot (bản 2.21.0-beta.15)
  if (p.robot && typeof p.robot === 'object') out.robot = normalizeBuild(p.robot);
  // danh hiệu đang đeo (bản 2.21.0-beta.16): id một huy hiệu em đã đạt
  if (typeof p.title === 'string' && /^[a-z0-9-]{1,60}$/.test(p.title) && out.badges[p.title]) out.title = p.title;
  // mỗi level (chương trình) nhớ danh hiệu riêng — tài khoản thầy cô xem được cả 3 level
  if (p.titles && typeof p.titles === 'object') {
    for (const [track, id] of Object.entries(p.titles)) {
      if (TITLE_TRACKS.includes(track) && typeof id === 'string' && out.badges[id]) out.titles[track] = id;
    }
  }
  if (p.arena && typeof p.arena === 'object' && p.arena.stages && typeof p.arena.stages === 'object' && !Array.isArray(p.arena.stages)) {
    for (const [k, v] of Object.entries(p.arena.stages)) {
      const n = Math.min(3, Math.floor(Number(v) || 0));
      if (STAGE_KEY.test(k) && n >= 1) out.arena.stages[k] = n;
    }
  }
  return out;
}

const STAGE_KEY = /^\d{1,2}-(10|[1-9])$/;
const CARD_KEY = /^[A-Za-z0-9_]{1,60}$/;
function normalizeRush(e) {
  if (!e || typeof e !== 'object') return null;
  const best = Number(e.best);
  return { best: Number.isFinite(best) && best > 0 ? Math.round(best * 10) / 10 : null, wins: Math.max(0, Math.min(100000, Math.floor(Number(e.wins) || 0))), updatedAt: Number(e.updatedAt) || 0 };
}
function normalizeCard(e) {
  if (!e || typeof e !== 'object') return null;
  return { box: Math.max(0, Math.min(5, Math.floor(Number(e.box) || 0))), due: Number(e.due) || 0, seen: Math.max(0, Math.floor(Number(e.seen) || 0)), updatedAt: Number(e.updatedAt) || 0 };
}

// Debug Rush thắng: ghi thời gian (giây) — giữ lần nhanh nhất, đếm số lần thắng
export function recordRush(progress, lessonId, seconds) {
  const cur = progress.rush[lessonId] || { best: null, wins: 0, updatedAt: 0 };
  const s = Math.round(Number(seconds) * 10) / 10;
  progress.rush[lessonId] = { best: cur.best === null ? s : Math.min(cur.best, s), wins: cur.wins + 1, updatedAt: Date.now() };
  progress.updatedAt = Date.now();
  return progress.rush[lessonId];
}

// XP luôn bằng 10 × tổng số sao + 20 × số huy hiệu
export function xpOf(progress) {
  let stars = 0;
  for (const e of Object.values(progress.lessons || {})) stars += Math.max(0, Math.min(3, Number(e && e.stars) || 0));
  return stars * XP_PER_STAR + Object.keys(progress.badges || {}).length * BADGE_XP;
}

// Gộp hai bản tiến độ của cùng một học sinh (vd hai máy, hoặc máy và máy chủ): giữ số sao cao nhất,
// đủ mọi huy hiệu; bài làm (code) và "đang học ở đâu" lấy theo bản sửa sau cùng. Không bao giờ làm mất thành tích.
export function mergeProgress(a, b) {
  const x = normalizeProgress(a), y = normalizeProgress(b);
  const out = emptyProgress();
  const ids = new Set([...Object.keys(x.lessons), ...Object.keys(y.lessons)]);
  for (const id of ids) {
    const p = x.lessons[id], q = y.lessons[id];
    if (!p || !q) { out.lessons[id] = { ...(p || q) }; continue; }
    const newer = q.updatedAt > p.updatedAt ? q : p;
    const older = newer === p ? q : p;
    out.lessons[id] = {
      stars: Math.max(p.stars, q.stars),
      done: p.done || q.done,
      attempts: Math.max(p.attempts, q.attempts),
      passedAt: p.passedAt && q.passedAt ? Math.min(p.passedAt, q.passedAt) : (p.passedAt || q.passedAt || null),
      bestTime: p.bestTime === null ? q.bestTime : (q.bestTime === null ? p.bestTime : Math.min(p.bestTime, q.bestTime)),
      hints: Math.max(p.hints, q.hints),
      code: newer.code || older.code || null,
      updatedAt: Math.max(p.updatedAt, q.updatedAt),
    };
  }
  for (const [id, at] of Object.entries(x.badges)) out.badges[id] = at;
  for (const [id, at] of Object.entries(y.badges)) out.badges[id] = out.badges[id] ? Math.min(out.badges[id], at) : at;
  out.flags = { ...x.flags };
  for (const [k, v] of Object.entries(y.flags)) out.flags[k] = !!(out.flags[k] || v);
  for (const id of new Set([...Object.keys(x.vocab), ...Object.keys(y.vocab)])) out.vocab[id] = mergeVocabEntry(x.vocab[id], y.vocab[id]);
  // Debug Rush: lần nhanh nhất, số lần thắng lớn nhất (không bao giờ làm mất thành tích)
  for (const id of new Set([...Object.keys(x.rush), ...Object.keys(y.rush)])) {
    const p = x.rush[id], q = y.rush[id];
    out.rush[id] = !p || !q ? { ...(p || q) } : {
      best: p.best === null ? q.best : (q.best === null ? p.best : Math.min(p.best, q.best)),
      wins: Math.max(p.wins, q.wins), updatedAt: Math.max(p.updatedAt, q.updatedAt),
    };
  }
  // robot lắp ráp: bản sửa sau cùng
  if (x.robot || y.robot) out.robot = !x.robot ? y.robot : !y.robot ? x.robot : mergeBuild(x.robot, y.robot);
  // thẻ sổ tay: bản ôn sau cùng
  for (const id of new Set([...Object.keys(x.cards), ...Object.keys(y.cards)])) {
    const p = x.cards[id], q = y.cards[id];
    out.cards[id] = { ...(!p ? q : !q ? p : (q.updatedAt > p.updatedAt ? q : p)) };
  }
  // Vượt ải: sao từng ải lấy số lớn hơn
  for (const [k, v] of [...Object.entries(x.arena.stages), ...Object.entries(y.arena.stages)]) out.arena.stages[k] = Math.max(out.arena.stages[k] || 0, v);
  const newerDoc = y.updatedAt > x.updatedAt ? y : x;
  out.last = newerDoc.last || (newerDoc === x ? y.last : x.last) || null;
  out.title = newerDoc.title || (newerDoc === x ? y.title : x.title) || null;
  if (out.title && !out.badges[out.title]) out.title = null;
  const olderDoc = newerDoc === x ? y : x;
  for (const track of TITLE_TRACKS) {
    const id = newerDoc.titles[track] || olderDoc.titles[track];
    if (id && out.badges[id]) out.titles[track] = id;
  }
  out.updatedAt = Math.max(x.updatedAt, y.updatedAt);
  out.xp = xpOf(out);
  return out;
}

const TITLE_TRACKS = ['robotics', 'scratch', 'python'];

// danh hiệu hiển thị cạnh tên ở một level: huy hiệu đang đeo ở level đó, chưa chọn thì huy hiệu mới đạt gần nhất
// (null nếu chưa có huy hiệu). progress.title: lựa chọn của bản cũ (một danh hiệu chung), dùng khi level chưa chọn.
export function wornTitle(progress, badges, track) {
  const have = (badges || []).filter((b) => progress.badges[b.id]);
  if (!have.length) return null;
  const pickId = (track && progress.titles && progress.titles[track]) || progress.title;
  const worn = pickId && have.find((b) => b.id === pickId);
  return worn || have.slice().sort((a, b) => progress.badges[b.id] - progress.badges[a.id])[0];
}

// đeo một huy hiệu đã đạt làm danh hiệu ở một level
export function wearTitle(progress, track, id) {
  if (!progress.badges[id] || !TITLE_TRACKS.includes(track)) return false;
  progress.titles = { ...(progress.titles || {}), [track]: id };
  progress.title = id;
  progress.updatedAt = Date.now();
  return true;
}

export function entryOf(progress, id) {
  if (!progress.lessons[id]) progress.lessons[id] = { stars: 0, done: false, attempts: 0, passedAt: null, bestTime: null, hints: 0, code: null, updatedAt: 0 };
  return progress.lessons[id];
}

// Ghi một lần nộp bài (một lần chạy được chấm). Trả về thông tin để hiện màn chúc mừng.
export function recordAttempt(progress, lesson, result) {
  const e = entryOf(progress, lesson.id);
  e.attempts++;
  e.updatedAt = Date.now();
  const before = e.stars;
  const firstDone = result.passed && !e.done;
  let xpGained = 0;
  if (result.passed) {
    if (!e.done) { e.done = true; e.passedAt = e.attempts; }
    if (result.stars > e.stars) {
      xpGained = (result.stars - e.stars) * XP_PER_STAR;
      e.stars = result.stars;
      progress.xp += xpGained;
    }
    if (Number.isFinite(result.time) && (e.bestTime === null || result.time < e.bestTime)) e.bestTime = Math.round(result.time * 10) / 10;
  }
  progress.updatedAt = Date.now();
  return { before, after: e.stars, stars: result.stars, firstDone, xpGained, improved: e.stars > before };
}

export function noteHint(progress, lessonId, level) {
  const e = entryOf(progress, lessonId);
  if (level > e.hints) { e.hints = level; progress.updatedAt = Date.now(); }
}

export function isDone(progress, id) { return !!(progress.lessons[id] && progress.lessons[id].done); }
export function starsOf(progress, id) { return progress.lessons[id] ? progress.lessons[id].stars : 0; }

// lessons: danh sách đã sắp xếp.
//   opts.unlockAll: mở hết bài;
//   opts.unlocked (Set mã bài): chỉ những bài thầy cô đã mở cho lớp (tài khoản học sinh);
//   không có hai thứ trên: bài đầu luôn mở, bài sau mở khi bài trước đã hoàn thành.
export function isUnlocked(progress, lessons, id, opts = {}) {
  if (opts.unlockAll) return true;
  if (opts.unlocked) return opts.unlocked.has(id) && lessons.some((l) => l.id === id);
  const i = lessons.findIndex((l) => l.id === id);
  if (i <= 0) return i === 0;
  return isDone(progress, id) || isDone(progress, lessons[i - 1].id);
}

// Bài nên học tiếp: bài đã mở mà chưa xong; nếu xong hết thì bài đã mở đầu tiên chưa đủ 3 sao.
// Chưa có bài nào được mở: null.
export function nextLessonId(progress, lessons, opts = {}) {
  const open = lessons.filter((l) => isUnlocked(progress, lessons, l.id, opts));
  const todo = open.find((l) => !isDone(progress, l.id));
  if (todo) return todo.id;
  const notPerfect = open.find((l) => starsOf(progress, l.id) < 3);
  return notPerfect ? notPerfect.id : (open[0] ? open[0].id : null);
}

export function nextAfter(lessons, id) {
  const i = lessons.findIndex((l) => l.id === id);
  return i >= 0 && i + 1 < lessons.length ? lessons[i + 1] : null;
}

export function summary(progress, lessons) {
  const perLevel = {};
  let stars = 0, done = 0, three = 0;
  for (const l of lessons) {
    const p = perLevel[l.level] || (perLevel[l.level] = { done: 0, total: 0, stars: 0, max: 0 });
    p.total++;
    p.max += 3;
    const s = starsOf(progress, l.id);
    p.stars += s;
    stars += s;
    if (s >= 3) three++;
    if (isDone(progress, l.id)) { p.done++; done++; }
  }
  return { stars, maxStars: lessons.length * 3, done, total: lessons.length, three, perLevel };
}

export function rankOf(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].min) i++;
  const cur = RANKS[i], next = RANKS[i + 1] || null;
  return {
    index: i,
    name: cur.name,
    min: cur.min,
    next: next ? next.min : null,
    nextName: next ? next.name : null,
    fraction: next ? Math.max(0, Math.min(1, (xp - cur.min) / (next.min - cur.min))) : 1,
  };
}

function ruleMet(rule, progress, lessons, extra) {
  const done = (l) => isDone(progress, l.id);
  switch (rule.type) {
    case 'lessonsDone': return lessons.filter(done).length >= (rule.count || 1);
    case 'levelDone': {
      const ls = lessons.filter((l) => l.level === rule.level);
      if (!ls.length) return false;
      return rule.count ? ls.filter(done).length >= rule.count : ls.every(done);
    }
    case 'levelStars': {
      const ls = lessons.filter((l) => l.level === rule.level);
      return ls.length > 0 && ls.every((l) => starsOf(progress, l.id) >= (rule.stars || 3));
    }
    case 'tagDone': {
      const ls = lessons.filter((l) => l.tags.includes(rule.tag));
      if (!ls.length) return false;
      return rule.all ? ls.every(done) : ls.filter(done).length >= (rule.count || 1);
    }
    case 'starsTotal': return lessons.reduce((s, l) => s + starsOf(progress, l.id), 0) >= (rule.count || 1);
    case 'threeStars': return lessons.filter((l) => starsOf(progress, l.id) >= 3).length >= (rule.count || 1);
    case 'persistence': return lessons.some((l) => { const e = progress.lessons[l.id]; return e && e.done && e.passedAt >= (rule.attempts || 5); });
    case 'noHints': return lessons.some((l) => { const e = progress.lessons[l.id]; return l.level >= (rule.minLevel || 1) && e && e.stars >= 3 && !e.hints; });
    case 'projects': return (extra.projects || 0) >= (rule.count || 1);
    case 'rushWins': return Object.values(progress.rush || {}).filter((r) => r.wins > 0).length >= (rule.count || 1);
    case 'rushFast': return Object.values(progress.rush || {}).some((r) => r.best !== null && r.best <= (rule.seconds || 60));
    default: return false;
  }
}

// Xét huy hiệu mới. Ghi vào progress và cộng XP; trả về danh sách huy hiệu vừa nhận.
export function awardBadges(progress, lessons, badges, extra = {}) {
  const earned = [];
  for (const b of badges) {
    if (progress.badges[b.id]) continue;
    if (ruleMet(b.rule || {}, progress, lessons, extra)) {
      progress.badges[b.id] = Date.now();
      progress.xp += BADGE_XP;
      earned.push(b);
    }
  }
  if (earned.length) progress.updatedAt = Date.now();
  return earned;
}
