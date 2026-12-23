// Lần chạy bài học (bản 2.21.0-beta.10): máy em gửi "hộp đen" của mỗi lần chạy bài Level 1 đã được chấm
// (đường đi thu gọn, thời gian, kết quả, code). Dùng cho "bóng ma": đua với lần tốt nhất của mình và của các bạn cùng lớp.
// Phân quyền ở máy chủ: học sinh chỉ ghi lần chạy của chính mình, chỉ xem bóng ma của bạn CÙNG LỚP;
// thầy cô xem bóng ma của lớp mình phụ trách (quản trị: mọi lớp). Thầy cô dùng thử bài: không ghi.
import { HttpError } from '../http.mjs';
import { requireUser, requireRole, isStaff, usableClass, manageableUser, teacherClassIds, int, bool, ms } from '../core.mjs';
import { validLevel } from '../../src/accounts/rules.js';

export const RUN_LIMITS = {
  pathPoints: 400,        // số điểm tối đa của đường đi (máy em đã thu gọn còn ~300)
  code: 20000,            // ký tự code
  summary: 6000,          // ký tự JSON nhật ký hộp đen
  perLesson: 150,         // số lần chạy tối đa được lưu cho mỗi em / mỗi bài (sau đó vẫn nhận nhưng không ghi)
  ghosts: 6,              // số bóng ma bạn cùng lớp trả về
};
const LESSON_RE = /^[\w.:-]{1,120}$/;
const CLIENT_RE = /^[A-Za-z0-9_-]{8,40}$/;

const bad = () => new HttpError(400, 'badRun');
function num(v, min, max) {
  const n = int(v);
  if (n === null || n < min) throw bad();
  return Math.min(n, max);
}

// đường đi [[nhịp, x, y, hướng], ...]: số hữu hạn, nhịp không giảm
export function cleanPath(p) {
  if (!Array.isArray(p) || p.length > RUN_LIMITS.pathPoints) throw bad();
  let lastT = -1;
  return p.map((pt) => {
    if (!Array.isArray(pt) || pt.length !== 4 || !pt.every((x) => typeof x === 'number' && Number.isFinite(x))) throw bad();
    const t = Math.round(pt[0]);
    if (t < lastT || t > 10_000_000) throw bad();
    lastT = t;
    return [t, Math.round(pt[1] * 10) / 10, Math.round(pt[2] * 10) / 10, Math.round(pt[3])];
  });
}

const parseJson = (v, dflt) => {
  if (v === null || v === undefined) return dflt;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch (_) { return dflt; }
};

export function register(router, ctx) {
  const db = ctx.db;

  router.post('/runs', async (r) => {
    const u = requireUser(r);
    const b = r.body || {};
    const clientId = typeof b.clientId === 'string' && CLIENT_RE.test(b.clientId) ? b.clientId : null;
    const lesson = typeof b.lesson === 'string' && LESSON_RE.test(b.lesson) ? b.lesson : null;
    const level = int(b.level);
    if (!clientId || !lesson || !validLevel(level)) throw bad();
    const variant = num(b.variant ?? 0, 0, 50);
    const mode = b.mode === 'python' ? 'python' : 'blocks';
    const passed = bool(b.passed);
    const stars = passed ? num(b.stars ?? 0, 0, 3) : 0;
    const durationDs = num(b.durationDs, 0, 360000);
    const commands = num(b.commands ?? 0, 0, 10_000_000);
    const collisions = num(b.collisions ?? 0, 0, 30000);
    const signature = typeof b.signature === 'string' ? b.signature.slice(0, 120) : '';
    if (typeof b.code !== 'string' || b.code.length > RUN_LIMITS.code) throw bad();
    const path = cleanPath(b.path);
    const summary = b.summary && typeof b.summary === 'object' && !Array.isArray(b.summary) ? b.summary : {};
    const summaryJson = JSON.stringify(summary);
    if (summaryJson.length > RUN_LIMITS.summary) throw new HttpError(413, 'tooLarge');
    if (u.role !== 'student') return { ok: true, stored: false };   // thầy cô dùng thử: không ghi

    return db.tx(async (q) => {
      const n = (await q.query('SELECT COUNT(*) AS n FROM lesson_runs WHERE user_id = ? AND lesson = ?', [u.id, lesson])).rows[0];
      // client_id trùng (gửi lại sau khi mất mạng): giữ dòng đã có, không ghi trùng
      const dup = (await q.query('SELECT id FROM lesson_runs WHERE user_id = ? AND client_id = ?', [u.id, clientId])).rows[0];
      if (dup) return { ok: true, stored: false, duplicate: true };
      if (Number(n.n) >= RUN_LIMITS.perLesson) return { ok: true, stored: false, full: true };
      // hai yêu cầu trùng cùng lúc: khóa duy nhất (user_id, client_id) giữ lại một dòng
      await q.query(`INSERT INTO lesson_runs (user_id, client_id, level, lesson, variant, mode, passed, stars, duration_ds, commands, collisions, signature, code, path, summary)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) AS n ON DUPLICATE KEY UPDATE id = lesson_runs.id`,
      [u.id, clientId, level, lesson, variant, mode, passed, stars, durationDs, commands, collisions, signature, b.code, JSON.stringify(path), summaryJson]);
      return { ok: true, stored: true };
    });
  });

  // Bóng ma của một bài (một biến thể sân): lần tốt nhất của mình + lần tốt nhất của mỗi bạn cùng lớp (đạt bài,
  // nhiều sao trước, rồi nhanh nhất). Học sinh: lớp của mình; thầy cô: ?classId= (lớp mình phụ trách).
  router.get('/ghosts', async (r) => {
    const u = requireUser(r);
    const lesson = r.query.get('lesson');
    if (!lesson || !LESSON_RE.test(lesson)) throw bad();
    const variant = num(r.query.get('variant') ?? 0, 0, 50);
    let classId = null;
    if (u.role === 'student') classId = u.class_id || null;
    else if (isStaff(u) && r.query.get('classId')) classId = (await usableClass(db, u, r.query.get('classId'))).id;

    const best = `SELECT * FROM (
        SELECT lr.user_id, lr.duration_ds, lr.stars, lr.path, lr.at,
          ROW_NUMBER() OVER (PARTITION BY lr.user_id ORDER BY lr.stars DESC, lr.duration_ds ASC, lr.id ASC) AS rk
        FROM lesson_runs lr JOIN users u ON u.id = lr.user_id
        WHERE lr.lesson = ? AND lr.variant = ? AND lr.passed AND NOT u.locked AND %WHERE%
      ) b WHERE b.rk = 1`;
    const shape = (x) => ({ durationDs: Number(x.duration_ds), stars: Number(x.stars), path: parseJson(x.path, []) });

    const mineRow = (await db.query(best.replace('%WHERE%', 'lr.user_id = ?'), [lesson, variant, u.id])).rows[0];
    let classmates = [];
    if (classId) {
      const rows = (await db.query(`SELECT b.*, u.display_name, u.avatar FROM (${best.replace('%WHERE%', "u.class_id = ? AND u.role = 'student' AND lr.user_id <> ?")}) b
          JOIN users u ON u.id = b.user_id ORDER BY b.stars DESC, b.duration_ds ASC, b.user_id ASC LIMIT ${RUN_LIMITS.ghosts}`,
      [lesson, variant, classId, u.id])).rows;
      classmates = rows.map((x) => ({ userId: x.user_id, name: x.display_name, avatar: Number(x.avatar) || 0, ...shape(x) }));
    }
    return { mine: mineRow ? shape(mineRow) : null, classmates };
  });

  // ---------------------------------------------------------------- thầy cô xem quá trình giải bài (bản 2.21.0-beta.17)
  // Tổng quan một bài: từng em (chạy bao nhiêu lần, đạt chưa, đạt ở lần thứ mấy, sao tốt nhất) + các nhóm lỗi giống nhau
  // (gom các lần chạy chưa đạt theo "dấu hiệu lỗi" = các yêu cầu chưa đạt, có / không va chạm).
  // Giáo viên: chỉ học sinh các lớp mình phụ trách (?classId= một lớp của mình); quản trị: mọi học sinh hoặc một lớp.
  router.get('/runs/overview', async (r) => {
    const u = requireRole(r, 'admin', 'teacher');
    const lesson = r.query.get('lesson');
    if (!lesson || !LESSON_RE.test(lesson)) throw bad();
    let where = "u.role = 'student'", params = [lesson];
    if (r.query.get('classId')) {
      const c = await usableClass(db, u, r.query.get('classId'));
      where += ' AND u.class_id = ?'; params.push(c.id);
    } else if (u.role !== 'admin') {
      const ids = await teacherClassIds(db, u.id);
      if (!ids.length) return { students: [], clusters: [], runs: 0 };
      where += ` AND u.class_id IN (${ids.map(() => '?').join(',')})`; params.push(...ids);
    }
    const rows = (await db.query(`SELECT lr.id, lr.user_id, lr.passed, lr.stars, lr.duration_ds, lr.collisions, lr.signature, lr.at, u.display_name, u.avatar
        FROM lesson_runs lr JOIN users u ON u.id = lr.user_id WHERE lr.lesson = ? AND ${where} ORDER BY lr.at, lr.id LIMIT 20000`, params)).rows;
    const byUser = new Map();
    const clusters = new Map();
    for (const x of rows) {
      let st = byUser.get(x.user_id);
      if (!st) { st = { userId: x.user_id, name: x.display_name, avatar: Number(x.avatar) || 0, runs: 0, passed: false, bestStars: 0, firstPass: null, failed: 0, lastAt: 0, totalDs: 0 }; byUser.set(x.user_id, st); }
      st.runs++;
      st.totalDs += Number(x.duration_ds) || 0;
      st.lastAt = ms(x.at);
      if (x.passed) { st.bestStars = Math.max(st.bestStars, Number(x.stars) || 0); if (!st.passed) st.firstPass = st.runs; st.passed = true; }
      else {
        st.failed++;
        const key = `${x.signature || '?'}|${Number(x.collisions) > 0 ? 'c' : ''}`;
        let cl = clusters.get(key);
        if (!cl) { cl = { key, signature: x.signature || '', crash: Number(x.collisions) > 0, runs: 0, students: new Map(), exampleRunId: x.id, exampleUserId: x.user_id }; clusters.set(key, cl); }
        cl.runs++;
        cl.students.set(x.user_id, x.display_name);
      }
    }
    const list = [...clusters.values()].map((c) => ({ ...c, students: [...c.students].map(([id, name]) => ({ userId: id, name })) }))
      .sort((a, b) => b.students.length - a.students.length || b.runs - a.runs);
    return { students: [...byUser.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi')), clusters: list, runs: rows.length };
  });

  // Mọi lần chạy của một em ở một bài (cũ trước mới sau): code, đường đi, kết quả, nhật ký hộp đen — để xem lại từng bước.
  router.get('/runs/history', async (r) => {
    const u = requireRole(r, 'admin', 'teacher');
    const lesson = r.query.get('lesson');
    if (!lesson || !LESSON_RE.test(lesson)) throw bad();
    const target = await manageableUser(db, u, r.query.get('userId'));
    const rows = (await db.query(`SELECT id, variant, mode, passed, stars, duration_ds, commands, collisions, signature, code, path, summary, at
        FROM lesson_runs WHERE user_id = ? AND lesson = ? ORDER BY at, id LIMIT ${RUN_LIMITS.perLesson}`, [target.id, lesson])).rows;
    return {
      student: { id: target.id, name: target.display_name, avatar: Number(target.avatar) || 0 },
      runs: rows.map((x) => ({
        id: Number(x.id), variant: Number(x.variant), mode: x.mode, passed: !!x.passed, stars: Number(x.stars), durationDs: Number(x.duration_ds),
        commands: Number(x.commands), collisions: Number(x.collisions), signature: x.signature, code: x.code,
        path: parseJson(x.path, []), summary: parseJson(x.summary, {}), at: ms(x.at),
      })),
    };
  });
}
