// Bảng xếp hạng thi đua theo tháng: điểm = 10 × mỗi sao mới + 20 × mỗi huy hiệu mới đạt được trong tháng (giờ Việt Nam).
// Mọi tài khoản đã đăng nhập đều xem được; chỉ tính học sinh (tài khoản bị khóa không hiện).
import { HttpError } from '../http.mjs';
import { requireUser, int } from '../core.mjs';
import { validLevel } from '../../src/accounts/rules.js';

export const TZ_HOURS = 7;           // Việt Nam (UTC+7, không đổi giờ theo mùa)
const MAX_ROWS = 100;
const MONTHS_BACK = 24;

// 'YYYY-MM' theo giờ Việt Nam của một thời điểm
export function monthOf(ms) {
  const d = new Date(ms + TZ_HOURS * 3600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// khoảng thời gian [from, to) của một tháng theo giờ Việt Nam
export function monthRange(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || ''));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]);
  if (y < 2020 || y > 2100 || mo < 1 || mo > 12) return null;
  return { from: new Date(Date.UTC(y, mo - 1, 1) - TZ_HOURS * 3600_000), to: new Date(Date.UTC(y, mo, 1) - TZ_HOURS * 3600_000) };
}

export function register(router, ctx) {
  const db = ctx.db;

  router.get('/leaderboard', async (r) => {
    const u = requireUser(r);
    const qs = r.query;
    const student = u.role === 'student';
    const now = monthOf(Date.now());
    const month = qs.get('month') || now;
    const range = monthRange(month);
    if (!range || month > now) throw new HttpError(400, 'badMonth');
    const scope = ['center', 'level', 'class'].includes(qs.get('scope')) ? qs.get('scope') : 'center';
    const limit = Math.max(1, Math.min(MAX_ROWS, int(qs.get('limit')) || MAX_ROWS));

    const where = ['e.at >= ?', 'e.at < ?'];
    const params = [range.from, range.to];
    let level = null, cls = null;
    if (scope === 'level') {
      level = student ? Number(u.level) : int(qs.get('level'));
      if (!validLevel(level)) throw new HttpError(400, 'badLevel');
      params.push(level);
      where.push('u.level = ?');
    } else if (scope === 'class') {
      const id = student ? u.class_id : int(qs.get('classId'));
      cls = id ? (await db.query('SELECT id, name, level FROM classes WHERE id = ?', [id])).rows[0] || null : null;
      if (!cls && !student) throw new HttpError(404, 'classNotFound');
      params.push(cls ? cls.id : 0);
      where.push('u.class_id = ?');
    }

    const rows = (await db.query(`
      SELECT u.id, u.display_name, u.avatar, u.level, c.name AS class_name,
        SUM(e.points) AS points, SUM(e.stars) AS stars,
        COUNT(DISTINCT CASE WHEN e.kind = 'lesson' THEN e.\`key\` END) AS lessons,
        SUM(e.kind = 'badge') AS badges,
        MAX(e.at) AS last_at
      FROM score_events e
      JOIN users u ON u.id = e.user_id AND u.role = 'student' AND NOT u.locked
      LEFT JOIN classes c ON c.id = u.class_id
      WHERE ${where.join(' AND ')}
      GROUP BY u.id, u.display_name, u.avatar, u.level, c.name
      HAVING SUM(e.points) > 0
      ORDER BY points DESC, last_at ASC, u.display_name ASC, u.id ASC`, params)).rows;

    // bằng điểm: em nào đạt số điểm đó trước thì xếp trên
    const list = rows.map((x, i) => ({
      rank: i + 1,
      name: x.display_name,
      avatar: Number(x.avatar) || 0,
      level: Number(x.level) || null,
      className: x.class_name || '',
      points: Number(x.points) || 0,
      stars: Number(x.stars) || 0,
      lessons: Number(x.lessons) || 0,
      badges: Number(x.badges) || 0,
      me: x.id === u.id,
    }));
    const mine = list.find((x) => x.me) || null;

    // các tháng có điểm (giờ lưu là UTC -> cộng 7 giờ ra giờ Việt Nam)
    const months = (await db.query(`SELECT DISTINCT DATE_FORMAT(DATE_ADD(at, INTERVAL ${TZ_HOURS} HOUR), '%Y-%m') AS m
      FROM score_events ORDER BY m DESC LIMIT ${MONTHS_BACK}`)).rows.map((x) => x.m);
    if (!months.includes(now)) months.unshift(now);
    if (!months.includes(month)) months.push(month);
    months.sort().reverse();

    return {
      month,
      current: now,
      months,
      scope,
      level,
      classId: cls ? cls.id : null,
      className: cls ? cls.name : '',
      noClass: scope === 'class' && !cls,
      total: list.length,
      rows: list.slice(0, limit),
      me: student ? (mine || { rank: null, points: 0, stars: 0, lessons: 0, badges: 0 }) : null,
    };
  });
}
