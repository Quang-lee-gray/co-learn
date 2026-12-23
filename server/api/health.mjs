// Góc sức khỏe (bản 2.8): cài đặt nhắc nghỉ của trung tâm (thầy cô / quản trị chỉnh) và số liệu học – nghỉ theo ngày
// của học sinh (để làm thống kê chung ở trang Tổng quan). Không nhận câu trả lời "em thấy thế nào" hay kết quả kiểm tra mắt —
// những thứ đó chỉ ở trên máy của em.
import { HttpError } from '../http.mjs';
import { requireUser, requireRole, audit, int } from '../core.mjs';
import { normalizeSettings } from '../../src/health/healthCore.js';
import { TZ_HOURS } from './scores.mjs';

const DAY = 86400_000;
export const HEALTH_DAYS = 15;
const vnDate = (ms) => new Date(ms + TZ_HOURS * 3600_000).toISOString().slice(0, 10);
// số nguyên trong [0, max]; không phải số -> lỗi
function count(v, max) {
  const n = int(v);
  if (n === null || n < 0) throw new HttpError(400, 'badHealth');
  return Math.min(n, max);
}

export async function healthSettings(q) {
  const row = (await q.query("SELECT data FROM content WHERE kind = 'health'")).rows[0];
  return normalizeSettings(row ? row.data : null);
}

export function register(router, ctx) {
  const db = ctx.db;

  router.get('/health/settings', async (r) => {
    requireUser(r);
    return { settings: await healthSettings(db) };
  });

  router.put('/health/settings', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const raw = r.body && r.body.settings;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'badHealth');
    const settings = normalizeSettings(raw);
    await db.tx(async (q) => {
      await q.query(`INSERT INTO content (kind, data, updated_at, updated_by) VALUES ('health', ?, NOW(3), ?) AS n
        ON DUPLICATE KEY UPDATE data = n.data, updated_at = NOW(3), updated_by = n.updated_by`, [JSON.stringify(settings), actor.id]);
      await audit(q, actor, 'health.settings', { type: 'content', name: 'health' }, settings);
    });
    return { ok: true, settings };
  });

  // Máy em gửi số cộng dồn của một ngày; máy chủ giữ giá trị lớn nhất của từng cột (gửi lại không bị cộng trùng,
  // mất mạng gửi sau vẫn đúng). Chỉ nhận ngày gần đây (hôm qua – hôm nay theo giờ Việt Nam, cho phép lệch giờ máy).
  router.post('/health/daily', async (r) => {
    const u = requireUser(r);
    if (u.role !== 'student') return { ok: true, stored: false }; // thầy cô dùng thử: không ghi số liệu
    const b = r.body || {};
    const day = typeof b.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : null;
    const now = Date.now();
    const allowed = new Set([-3, -2, -1, 0, 1].map((k) => vnDate(now + k * DAY)));
    if (!day || !allowed.has(day)) throw new HttpError(400, 'badHealthDay');
    const learned = count(b.learnedSec, 86400);
    const offered = count(b.breaksOffered, 500);
    const done = Math.min(count(b.breaksDone, 500), offered);
    const exercises = count(b.exercisesDone, 500);
    await db.tx(async (q) => {
      await q.query(`INSERT INTO health_daily (user_id, day, learned_sec, breaks_offered, breaks_done, exercises_done, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, NOW(3)) AS n
        ON DUPLICATE KEY UPDATE learned_sec = GREATEST(health_daily.learned_sec, n.learned_sec),
          breaks_offered = GREATEST(health_daily.breaks_offered, n.breaks_offered),
          breaks_done = GREATEST(health_daily.breaks_done, n.breaks_done),
          exercises_done = GREATEST(health_daily.exercises_done, n.exercises_done),
          updated_at = NOW(3)`, [u.id, day, learned, offered, done, exercises]);
    });
    return { ok: true, stored: true };
  });
}

// Thống kê chung cho trang Tổng quan (15 ngày gần nhất theo giờ Việt Nam, như biểu đồ lượt làm bài), trong phạm vi học sinh scope (câu điều kiện + tham số).
export async function healthOverview(db, scope, params, now = Date.now()) {
  const from = vnDate(now - (HEALTH_DAYS - 1) * DAY);
  const rows = (await db.query(`SELECT COUNT(*) AS sessions, COUNT(DISTINCT h.user_id) AS learners,
      COALESCE(SUM(h.learned_sec), 0) AS learned, COALESCE(SUM(h.breaks_offered), 0) AS offered,
      COALESCE(SUM(h.breaks_done), 0) AS done, COALESCE(SUM(h.exercises_done), 0) AS exercises
    FROM health_daily h JOIN users u ON u.id = h.user_id WHERE ${scope} AND h.day >= ? AND h.learned_sec > 0`, [...params, from])).rows[0];
  const sessions = Number(rows.sessions) || 0;
  const offered = Number(rows.offered) || 0;
  const done = Number(rows.done) || 0;
  return {
    days: HEALTH_DAYS,
    learners: Number(rows.learners) || 0,
    sessions,
    avgSessionSec: sessions ? Math.round((Number(rows.learned) || 0) / sessions) : 0,
    breaksOffered: offered,
    breaksDone: done,
    breakRate: offered ? Math.round((done / offered) * 100) : null,
    exercises: Number(rows.exercises) || 0,
  };
}
