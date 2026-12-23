// Báo cáo tiến độ (admin: toàn trung tâm; giáo viên: học sinh của mình) và nhật ký thay đổi tài khoản (admin).
import { HttpError } from '../http.mjs';
import { requireRole, teacherClassIds, int, ms } from '../core.mjs';
import { summarizeProgress } from '../summary.mjs';
import { byName, inList } from './users.mjs';
import { TZ_HOURS } from './scores.mjs';
import { healthOverview } from './health.mjs';

const DAY = 86400_000;
const OVERVIEW_DAYS = 15;
// nửa đêm (giờ Việt Nam) của ngày chứa thời điểm ms, tính bằng mili giây UTC
const vnMidnight = (ms) => Math.floor((ms + TZ_HOURS * 3600_000) / DAY) * DAY - TZ_HOURS * 3600_000;
const vnDate = (ms) => new Date(ms + TZ_HOURS * 3600_000).toISOString().slice(0, 10);

export function register(router, ctx) {
  const db = ctx.db;

  // Trang Tổng quan: học sinh, lượt làm bài (hôm nay, 15 ngày qua theo giờ Việt Nam), lượt làm gần đây, bài được làm nhiều nhất.
  // Giáo viên chỉ thấy học sinh các lớp mình dạy; tài khoản học sinh bị xóa thì lượt làm của em cũng không còn.
  router.get('/reports/overview', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const where = ["u.role = 'student'"];
    const params = [];
    const p = (v) => { params.push(v); return '?'; };
    if (actor.role === 'teacher') where.push(inList('u.class_id', await teacherClassIds(db, actor.id), p));
    const scope = where.join(' AND ');
    const now = Date.now();
    const today = vnMidnight(now);
    const from = today - (OVERVIEW_DAYS - 1) * DAY;
    // tham số: before = các giá trị đứng trước điều kiện phạm vi trong câu lệnh (trong SELECT), after = đứng sau
    const q = (sql, after = [], before = []) => db.query(sql, [...before, ...params, ...after]).then((x) => x.rows);

    const [students] = await q(`SELECT COUNT(*) AS n, COALESCE(SUM(u.last_login_at >= ?), 0) AS week FROM users u WHERE ${scope}`,
      [], [new Date(now - 7 * DAY)]);
    const [tot] = await q(`SELECT COALESCE(SUM(a.attempts), 0) AS n, COALESCE(SUM(CASE WHEN a.at >= ? THEN a.attempts ELSE 0 END), 0) AS today,
        COUNT(DISTINCT a.user_id) AS learners
      FROM lesson_attempts a JOIN users u ON u.id = a.user_id WHERE ${scope}`, [], [new Date(today)]);
    const daily = await q(`SELECT DATE_FORMAT(DATE_ADD(a.at, INTERVAL ${TZ_HOURS} HOUR), '%Y-%m-%d') AS d, SUM(a.attempts) AS n
      FROM lesson_attempts a JOIN users u ON u.id = a.user_id WHERE ${scope} AND a.at >= ? GROUP BY d`, [new Date(from)]);
    const recent = await q(`SELECT a.lesson, a.level, a.attempts, a.stars, a.passed, a.at, u.id AS user_id, u.display_name, u.username, u.avatar
      FROM lesson_attempts a JOIN users u ON u.id = a.user_id WHERE ${scope} ORDER BY a.at DESC, a.id DESC LIMIT 8`);
    const top = await q(`SELECT a.lesson, MAX(a.level) AS level, SUM(a.attempts) AS n, COUNT(DISTINCT a.user_id) AS learners
      FROM lesson_attempts a JOIN users u ON u.id = a.user_id WHERE ${scope} GROUP BY a.lesson ORDER BY n DESC, a.lesson LIMIT 5`);

    const health = await healthOverview(db, scope, params, now);
    const byDay = new Map(daily.map((x) => [x.d, Number(x.n) || 0]));
    return {
      students: { total: Number(students.n) || 0, activeWeek: Number(students.week) || 0 },
      attempts: { total: Number(tot.n) || 0, today: Number(tot.today) || 0, learners: Number(tot.learners) || 0 },
      daily: Array.from({ length: OVERVIEW_DAYS }, (_, i) => { const d = vnDate(from + i * DAY); return { date: d, attempts: byDay.get(d) || 0 }; }),
      recent: recent.map((x) => ({
        lesson: x.lesson, level: Number(x.level), attempts: Number(x.attempts), stars: Number(x.stars), passed: !!x.passed, at: ms(x.at),
        user: { id: x.user_id, displayName: x.display_name, username: x.username, avatar: Number(x.avatar) || 0 },
      })),
      top: top.map((x) => ({ lesson: x.lesson, level: Number(x.level), attempts: Number(x.n), learners: Number(x.learners) })),
      health,
      generatedAt: now,
    };
  });

  router.get('/reports/progress', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const where = ["u.role = 'student'"];
    const params = [];
    const p = (v) => { params.push(v); return '?'; };
    if (actor.role === 'teacher') where.push(inList('u.class_id', await teacherClassIds(db, actor.id), p));
    const level = int(r.query.get('level'));
    if (level) where.push(`u.level = ${p(level)}`);
    const classId = int(r.query.get('classId'));
    if (classId) where.push(`u.class_id = ${p(classId)}`);
    const teacherId = int(r.query.get('teacherId'));
    if (teacherId) where.push(`u.class_id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ${p(teacherId)})`);
    const sql = `SELECT u.id, u.username, u.display_name, u.level, u.class_id, u.locked, u.avatar, u.last_login_at,
        c.name AS class_name, d.data AS progress, d.updated_at AS progress_at,
        COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT('id', t.id, 'name', t.display_name))
                  FROM class_teachers ct JOIN users t ON t.id = ct.teacher_id WHERE ct.class_id = u.class_id), JSON_ARRAY()) AS teachers
      FROM users u
      LEFT JOIN classes c ON c.id = u.class_id
      LEFT JOIN user_docs d ON d.user_id = u.id AND d.level = u.level AND d.kind = 'progress' AND d.\`key\` = ''
      WHERE ${where.join(' AND ')}
      ORDER BY u.display_name, u.id`;
    const rows = (await db.query(sql, params)).rows;
    return {
      rows: rows.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.display_name,
        level: Number(u.level),
        classId: u.class_id,
        className: u.class_name || null,
        teachers: (Array.isArray(u.teachers) ? u.teachers : []).sort(byName),
        locked: !!u.locked,
        avatar: Number(u.avatar) || 0,
        lastLoginAt: ms(u.last_login_at),
        activeAt: ms(u.progress_at),
        ...summarizeProgress(u.progress),
      })),
      generatedAt: Date.now(),
    };
  });

  router.get('/audit', async (r) => {
    requireRole(r, 'admin');
    const limit = Math.max(1, Math.min(500, int(r.query.get('limit')) || 100));
    const where = [];
    const params = [];
    const p = (v) => { params.push(v); return '?'; };
    const before = int(r.query.get('before'));
    if (before) where.push(`id < ${p(before)}`);
    const action = (r.query.get('action') || '').trim();
    if (action) {
      if (!/^[a-zA-Z.]+$/.test(action)) throw new HttpError(400, 'badFilter');
      where.push(action.endsWith('.') ? `action LIKE ${p(action + '%')}` : `action = ${p(action)}`);
    }
    const q = (r.query.get('q') || '').trim();
    if (q) {
      const like = '%' + q.replace(/[%_\\]/g, '\\$&') + '%';
      where.push(`(target_name LIKE ${p(like)} OR actor_name LIKE ${p(like)})`);
    }
    const sql = `SELECT * FROM audit_log${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ${p(limit + 1)}`;
    const rows = (await db.query(sql, params)).rows;
    return {
      entries: rows.slice(0, limit).map((a) => ({
        id: a.id,
        at: ms(a.at),
        actorId: a.actor_id,
        actorName: a.actor_name,
        actorRole: a.actor_role,
        action: a.action,
        targetType: a.target_type,
        targetId: a.target_id,
        targetName: a.target_name,
        details: a.details || {},
      })),
      more: rows.length > limit,
    };
  });
}
