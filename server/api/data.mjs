// Dữ liệu học tập của tài khoản đang đăng nhập (tiến độ, bài làm từng bài, dự án) — mỗi level một không gian riêng,
// đổi level thì dữ liệu ở level cũ vẫn còn nguyên. Nội dung giáo viên soạn (bài học, sân) dùng chung cả trung tâm.
import { HttpError } from '../http.mjs';
import { requireUser, requireRole, audit, int, str } from '../core.mjs';
import { validLevel } from '../../src/accounts/rules.js';
import { mergeProgress, normalizeProgress, XP_PER_STAR, BADGE_XP } from '../../src/lessons/progress.js';
import { createCatalog, trackOfUserLevel } from '../catalog.mjs';

const MAX_OPS = 200;
const KEY_MAX = 100;
const DOC_MAX = 2 * 1024 * 1024;
const CONTENT_MAX = 6 * 1024 * 1024;

// Học sinh: không gian theo level của em; giáo viên / admin: không gian riêng số 0 (để chạy thử, làm mẫu)
function homeLevel(u) {
  if (u.role !== 'student') return 0;
  const lv = Number(u.level);
  if (!validLevel(lv)) throw new HttpError(400, 'noLevel');
  return lv;
}

async function opLevel(q, u, v, cache) {
  if (u.role !== 'student') return 0;
  const lv = int(v);
  if (!validLevel(lv)) throw new HttpError(400, 'badLevel');
  if (lv === Number(u.level)) return lv;
  // level khác: chỉ khi trước đây em đã học level đó (bài làm lúc mất mạng, ngay trước khi được đổi level)
  if (!cache.has(lv)) cache.set(lv, (await q.query('SELECT 1 FROM user_docs WHERE user_id = ? AND level = ? LIMIT 1', [u.id, lv])).rows.length > 0);
  if (!cache.get(lv)) throw new HttpError(403, 'otherLevel');
  return lv;
}

// Bài học lớp của em được làm: "mở hết bài", hoặc bài thầy cô đã mở (chưa vào lớp nào: chưa có bài nào)
async function classAccess(q, u) {
  const c = u.class_id ? (await q.query('SELECT unlock_all, unlocked_lessons FROM classes WHERE id = ?', [u.class_id])).rows[0] : null;
  return { all: !!(c && c.unlock_all), unlocked: new Set(c && Array.isArray(c.unlocked_lessons) ? c.unlocked_lessons : []) };
}

// Học sinh gửi tiến độ: bài chưa được mở (hoặc không có thật ở level này) thì không nhận thêm sao / hoàn thành —
// giữ nguyên như trên máy chủ (sao đã có từ trước vẫn còn); huy hiệu không có thật thì bỏ.
export function guardProgress(incoming, current, can) {
  const inc = normalizeProgress(incoming), cur = normalizeProgress(current);
  for (const id of Object.keys(inc.lessons)) {
    if (can.lesson(id)) continue;
    if (cur.lessons[id]) inc.lessons[id] = { ...cur.lessons[id] };
    else delete inc.lessons[id];
  }
  for (const id of Object.keys(inc.badges)) if (!can.badge(id) && !cur.badges[id]) delete inc.badges[id];
  return inc;
}

// Điểm thi đua của lần gửi này: mỗi sao mới 10 điểm, mỗi huy hiệu mới 20 điểm (sao / huy hiệu đã có thì không tính lại)
export function scoreEvents(before, after) {
  const b = normalizeProgress(before), out = [];
  for (const [id, e] of Object.entries(after.lessons || {})) {
    const d = (Number(e.stars) || 0) - (b.lessons[id] ? b.lessons[id].stars : 0);
    if (d > 0) out.push({ kind: 'lesson', key: id, stars: d, points: d * XP_PER_STAR });
  }
  for (const id of Object.keys(after.badges || {})) if (!b.badges[id]) out.push({ kind: 'badge', key: id, stars: 0, points: BADGE_XP });
  return out;
}

// Lượt làm bài mới của lần gửi này: số lần làm của từng bài tăng bao nhiêu (gộp tiến độ lấy số lớn nhất, nên gửi lại bản cũ
// không tính thêm). Mỗi bài tối đa 1000 lượt mỗi lần gửi (chặn số liệu vô lý).
export function attemptEvents(before, after) {
  const b = normalizeProgress(before), out = [];
  for (const [id, e] of Object.entries(after.lessons || {})) {
    const d = (Number(e.attempts) || 0) - (b.lessons[id] ? b.lessons[id].attempts : 0);
    if (d > 0) out.push({ lesson: id, attempts: Math.min(d, 1000), stars: Math.max(0, Math.min(3, Number(e.stars) || 0)), passed: !!e.done });
  }
  return out;
}

// ghi một tài liệu của học sinh (tham số: user_id, level, kind, key, dữ liệu JSON, giờ sửa trên máy học sinh)
const INSERT_DOC = 'INSERT INTO user_docs (user_id, level, kind, `key`, data, client_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NOW(3)) AS n';
// tiến độ (đã gộp): luôn ghi đè
const UPSERT = `${INSERT_DOC} ON DUPLICATE KEY UPDATE data = n.data, client_at = n.client_at, updated_at = NOW(3)`;
// bài làm / dự án: chỉ ghi khi bản gửi lên sửa sau (hoặc cùng lúc) bản đang có. client_at gán cuối cùng vì các phép gán
// phía trước còn phải so với giá trị cũ.
const UPSERT_NEWER = `${INSERT_DOC} ON DUPLICATE KEY UPDATE
  data = IF(user_docs.client_at <= n.client_at, n.data, user_docs.data),
  updated_at = IF(user_docs.client_at <= n.client_at, NOW(3), user_docs.updated_at),
  client_at = GREATEST(user_docs.client_at, n.client_at)`;

export function register(router, ctx) {
  const db = ctx.db;
  const catalog = ctx.catalog || (ctx.catalog = createCatalog(db));

  router.get('/data/state', async (r) => {
    const u = requireUser(r);
    const level = homeLevel(u);
    const rows = (await db.query('SELECT kind, `key`, data FROM user_docs WHERE user_id = ? AND level = ?', [u.id, level])).rows;
    const out = { level, progress: null, works: {}, projects: [], stages: [] };
    for (const d of rows) {
      if (d.kind === 'progress') out.progress = d.data;
      else if (d.kind === 'work') out.works[d.key] = d.data;
      else if (d.kind === 'project') out.projects.push(d.data);
      else if (d.kind === 'stage') out.stages.push(d.data);
    }
    return out;
  });

  router.post('/data/sync', async (r) => {
    const u = requireUser(r);
    const ops = Array.isArray(r.body.ops) ? r.body.ops : [];
    if (ops.length > MAX_OPS) throw new HttpError(400, 'tooManyOps');
    const merged = {};
    const levelCache = new Map();
    const student = u.role === 'student';
    let access = null;
    const rules = new Map();
    let userLocked = false;
    // quy tắc của một level: bài nào được ghi sao, huy hiệu nào có thật
    const rulesFor = async (q, level) => {
      if (!rules.has(level)) {
        if (!access) access = await classAccess(q, u);
        const track = trackOfUserLevel(level);
        const lessons = await catalog.lessons(track, q), badges = catalog.badges(track);
        rules.set(level, { lesson: (id) => lessons.has(id) && (access.all || access.unlocked.has(id)), badge: (id) => badges.has(id) });
      }
      return rules.get(level);
    };
    await db.tx(async (q) => {
      for (const op of ops) {
        if (!op || typeof op !== 'object') throw new HttpError(400, 'badOp');
        const level = await opLevel(q, u, op.level, levelCache);
        if (op.t === 'progress') {
          if (!op.data || typeof op.data !== 'object') throw new HttpError(400, 'badOp');
          if (JSON.stringify(op.data).length > DOC_MAX) throw new HttpError(413, 'tooLarge');
          // khóa dòng tài khoản tới hết giao dịch: hai máy của cùng một em gửi cùng lúc thì lần lượt gộp — không mất sao,
          // không cộng điểm thi đua hai lần (kể cả lần gửi đầu tiên, khi chưa có dòng tiến độ nào để khóa)
          if (!userLocked) { await q.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [u.id]); userLocked = true; }
          const cur = (await q.query("SELECT data FROM user_docs WHERE user_id = ? AND level = ? AND kind = 'progress' AND `key` = '' FOR UPDATE", [u.id, level])).rows[0];
          // gộp với bản trên máy chủ: không bao giờ mất sao / huy hiệu vì một máy gửi bản cũ
          const incoming = student ? guardProgress(op.data, cur ? cur.data : null, await rulesFor(q, level)) : op.data;
          const m = mergeProgress(cur ? cur.data : null, incoming);
          for (const e of Object.values(m.lessons)) e.code = null;
          await q.query(UPSERT, [u.id, level, 'progress', '', JSON.stringify(m), m.updatedAt || 0]);
          // điểm thi đua (chỉ học sinh): ghi giờ của máy chủ để xếp hạng theo tháng
          if (student) {
            for (const ev of scoreEvents(cur ? cur.data : null, m)) {
              await q.query('INSERT INTO score_events (user_id, level, kind, `key`, points, stars) VALUES (?, ?, ?, ?, ?, ?)',
                [u.id, level, ev.kind, ev.key, ev.points, ev.stars]);
            }
            // lượt làm bài (trang Tổng quan), cùng giao dịch với tiến độ
            for (const a of attemptEvents(cur ? cur.data : null, m)) {
              await q.query('INSERT INTO lesson_attempts (user_id, level, lesson, attempts, stars, passed) VALUES (?, ?, ?, ?, ?, ?)',
                [u.id, level, a.lesson, a.attempts, a.stars, a.passed]);
            }
          }
          merged[level] = m;
        } else if (op.t === 'work' || op.t === 'project' || op.t === 'stage') {
          const key = str(op.key, KEY_MAX + 1);
          if (!key || key.length > KEY_MAX) throw new HttpError(400, 'badOp');
          if (!op.data || typeof op.data !== 'object') throw new HttpError(400, 'badOp');
          const json = JSON.stringify(op.data);
          if (json.length > DOC_MAX) throw new HttpError(413, 'tooLarge');
          const at = Number(op.data.updatedAt) || 0;
          // bản nào sửa sau cùng (theo giờ ghi trên máy học sinh) thì giữ
          await q.query(UPSERT_NEWER, [u.id, level, op.t, key, json, at]);
        } else if (op.t === 'projectDelete' || op.t === 'stageDelete') {
          const key = str(op.key, KEY_MAX);
          await q.query('DELETE FROM user_docs WHERE user_id = ? AND level = ? AND kind = ? AND `key` = ?', [u.id, level, op.t === 'stageDelete' ? 'stage' : 'project', key]);
        } else {
          throw new HttpError(400, 'badOp');
        }
      }
    });
    return { ok: true, progress: merged };
  });

  router.get('/content', async (r) => {
    requireUser(r);
    const rows = (await db.query('SELECT kind, data, updated_at FROM content')).rows;
    const out = { lessons: [], fields: [], updatedAt: 0 };
    for (const c of rows) {
      if (c.kind === 'lessons' || c.kind === 'fields') out[c.kind] = Array.isArray(c.data) ? c.data : [];
      out.updatedAt = Math.max(out.updatedAt, new Date(c.updated_at).getTime());
    }
    return out;
  });

  router.put('/content', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const b = r.body || {};
    const kinds = ['lessons', 'fields'].filter((k) => Object.prototype.hasOwnProperty.call(b, k));
    if (!kinds.length) throw new HttpError(400, 'badContent');
    for (const k of kinds) {
      const list = b[k];
      if (!Array.isArray(list) || list.some((x) => !x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || x.id.length > 80)) throw new HttpError(400, 'badContent');
      if (JSON.stringify(list).length > CONTENT_MAX) throw new HttpError(413, 'tooLarge');
    }
    await db.tx(async (q) => {
      for (const k of kinds) {
        await q.query(`INSERT INTO content (kind, data, updated_at, updated_by) VALUES (?, ?, NOW(3), ?) AS n
          ON DUPLICATE KEY UPDATE data = n.data, updated_at = NOW(3), updated_by = n.updated_by`, [k, JSON.stringify(b[k]), actor.id]);
      }
      const details = {};
      for (const k of kinds) details[k] = b[k].length;
      await audit(q, actor, 'content.update', { type: 'content', name: kinds.join(', ') }, details);
    });
    catalog.invalidate();
    return { ok: true };
  });
}
