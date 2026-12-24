// Bình luận trong bài tập (bản 2.21.0-beta.16): mỗi bạn bình luận bằng tài khoản của mình dưới mỗi bài (cả 3 level).
// Kèm theo mỗi bình luận: huy hiệu của người viết (đọc từ tiến độ của bạn đó) để hiện cạnh tên.
// Phân quyền ở máy chủ: phải đăng nhập; tác giả xoá bình luận của mình; thầy cô / quản trị xoá được mọi bình luận.
// Từ tục tĩu / khiếm nhã được che bằng dấu * khi trả về cho mọi người (kể cả thầy cô).
// Xoá là xoá hẳn khỏi cơ sở dữ liệu (2.21.0-beta.18) và biến mất ngay trên màn hình mọi người đang xem bài đó:
// GET /comments/live mở luồng sự kiện (text/event-stream), máy chủ đẩy {type:'add'|'del', id} khi có bình luận mới / bị xoá.
// Giới hạn: 500 ký tự, mỗi bạn 1 bình luận / 15 giây, tối đa 40 bình luận / ngày.
import { HttpError, STREAMED } from '../http.mjs';
import { requireUser, isStaff, audit, ms } from '../core.mjs';
import { maskProfanity } from '../../src/accounts/profanity.js';

export const COMMENT_LIMITS = { body: 500, gapSec: 15, perDay: 40, page: 100, liveTotal: 3000, livePerUser: 6, heartbeatMs: 25_000 };

// các luồng sự kiện đang mở, theo bài (mỗi máy chủ một bộ — kiểm thử chạy nhiều máy chủ trong một tiến trình)
function createHub() {
  const subs = new Map();          // lesson -> Set<{res, userId}>
  let total = 0;
  const perUser = new Map();
  const drop = (lesson, sub) => {
    const set = subs.get(lesson);
    if (!set || !set.delete(sub)) return;
    if (!set.size) subs.delete(lesson);
    total--;
    perUser.set(sub.userId, (perUser.get(sub.userId) || 1) - 1);
    clearInterval(sub.beat);
  };
  return {
    canJoin: (userId) => total < COMMENT_LIMITS.liveTotal && (perUser.get(userId) || 0) < COMMENT_LIMITS.livePerUser,
    join(lesson, userId, res) {
      const sub = { res, userId, beat: null };
      if (!subs.has(lesson)) subs.set(lesson, new Set());
      subs.get(lesson).add(sub);
      total++;
      perUser.set(userId, (perUser.get(userId) || 0) + 1);
      // nhịp giữ kết nối (proxy không cắt luồng đang im lặng)
      sub.beat = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) { drop(lesson, sub); } }, COMMENT_LIMITS.heartbeatMs);
      if (sub.beat.unref) sub.beat.unref();
      res.on('close', () => drop(lesson, sub));
      return sub;
    },
    send(lesson, msg) {
      const set = subs.get(lesson);
      if (!set) return;
      const line = `event: comments\ndata: ${JSON.stringify(msg)}\n\n`;
      for (const sub of [...set]) { try { sub.res.write(line); } catch (_) { drop(lesson, sub); } }
    },
    closeAll() { for (const [lesson, set] of [...subs]) for (const sub of [...set]) { drop(lesson, sub); try { sub.res.end(); } catch (_) { /* bỏ qua */ } } },
    count: () => total,
  };
}
const LESSON_RE = /^[\w.:-]{1,120}$/;

// làm sạch nội dung: bỏ ký tự điều khiển, gộp dòng trống, cắt khoảng trắng
export function cleanBody(v) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const parseJson = (v) => { if (!v) return null; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (_) { return null; } };

// huy hiệu + danh hiệu đang đeo của các tác giả (học sinh: tiến độ level của em; thầy cô: không gian số 0)
async function authorBadges(db, users) {
  const out = new Map();
  if (!users.length) return out;
  const rows = (await db.query(`SELECT user_id, level, data FROM user_docs WHERE kind = 'progress' AND \`key\` = '' AND user_id IN (${users.map(() => '?').join(',')})`, users.map((u) => u.id))).rows;
  for (const u of users) {
    const want = u.role === 'student' ? Number(u.level) : 0;
    const row = rows.find((r) => r.user_id === u.id && Number(r.level) === want);
    const p = parseJson(row && row.data) || {};
    const badges = p.badges && typeof p.badges === 'object' ? Object.entries(p.badges).sort((a, b) => Number(b[1]) - Number(a[1])).map(([id]) => id).slice(0, 60) : [];
    const titles = p.titles && typeof p.titles === 'object' ? Object.fromEntries(Object.entries(p.titles).filter(([, id]) => badges.includes(id))) : {};
    out.set(u.id, { badges, titles, title: typeof p.title === 'string' && badges.includes(p.title) ? p.title : null });
  }
  return out;
}

export function register(router, ctx) {
  const db = ctx.db;
  const hub = ctx.commentHub = createHub();

  // luồng sự kiện trực tiếp của một bài: bình luận mới / bị xoá hiện ngay, không cần tải lại trang
  router.get('/comments/live', async (r) => {
    const u = requireUser(r);
    const lesson = r.query.get('lesson');
    if (!lesson || !LESSON_RE.test(lesson)) throw new HttpError(400, 'badLesson');
    if (!hub.canJoin(u.id)) throw new HttpError(429, 'tooManyStreams', { retryAfter: 30 });
    const res = r.res;
    // no-transform: Caddy không nén (nén sẽ giữ dữ liệu lại); X-Accel-Buffering: proxy khác không gom
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
    res.write('retry: 3000\n: ok\n\n');
    if (r.req.socket && r.req.socket.setTimeout) r.req.socket.setTimeout(0);
    hub.join(lesson, u.id, res);
    return STREAMED;
  });

  router.get('/comments', async (r) => {
    const u = requireUser(r);
    const lesson = r.query.get('lesson');
    if (!lesson || !LESSON_RE.test(lesson)) throw new HttpError(400, 'badLesson');
    const staff = isStaff(u);
    const rows = (await db.query(`SELECT c.id, c.body, c.hidden, c.created_at, c.edited_at, u.id AS uid, u.display_name, u.avatar, u.role, u.level
        FROM lesson_comments c JOIN users u ON u.id = c.user_id
        WHERE c.lesson = ? AND NOT c.hidden ORDER BY c.created_at DESC, c.id DESC LIMIT ${COMMENT_LIMITS.page}`, [lesson])).rows;
    const users = [...new Map(rows.map((x) => [x.uid, { id: x.uid, role: x.role, level: x.level }])).values()];
    const badges = await authorBadges(db, users);
    return {
      comments: rows.reverse().map((x) => {
        const m = maskProfanity(x.body);
        return {
        id: Number(x.id), body: m.text, hidden: !!x.hidden, at: ms(x.created_at),
        ...(x.edited_at ? { editedAt: ms(x.edited_at) } : {}),
        ...(m.masked ? { masked: true } : {}),
        mine: x.uid === u.id,
        // lời của chính em: gửi kèm nguyên văn để sửa (người khác chỉ thấy bản đã che)
        ...(x.uid === u.id && m.masked ? { mineBody: x.body } : {}),
        author: { id: x.uid, name: x.display_name, avatar: Number(x.avatar) || 0, role: x.role, ...badges.get(x.uid) },
        };
      }),
      canModerate: staff,
    };
  });

  router.post('/comments', async (r) => {
    const u = requireUser(r);
    const b = r.body || {};
    const lesson = typeof b.lesson === 'string' && LESSON_RE.test(b.lesson) ? b.lesson : null;
    if (!lesson) throw new HttpError(400, 'badLesson');
    const body = cleanBody(b.body);
    if (!body) throw new HttpError(400, 'emptyComment');
    if ([...body].length > COMMENT_LIMITS.body) throw new HttpError(400, 'commentTooLong');
    return db.tx(async (q) => {
      // khoá dòng tài khoản: hai yêu cầu cùng lúc không vượt giới hạn
      await q.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [u.id]);
      const recent = (await q.query('SELECT COUNT(*) AS n FROM lesson_comments WHERE user_id = ? AND created_at > NOW(3) - INTERVAL ? SECOND', [u.id, COMMENT_LIMITS.gapSec])).rows[0];
      if (Number(recent.n) > 0) throw new HttpError(429, 'commentTooFast', { retryAfter: COMMENT_LIMITS.gapSec });
      const day = (await q.query('SELECT COUNT(*) AS n FROM lesson_comments WHERE user_id = ? AND created_at > NOW(3) - INTERVAL 1 DAY', [u.id])).rows[0];
      if (Number(day.n) >= COMMENT_LIMITS.perDay) throw new HttpError(429, 'commentDayLimit', { max: COMMENT_LIMITS.perDay });
      const res = await q.query('INSERT INTO lesson_comments (lesson, user_id, body) VALUES (?, ?, ?)', [lesson, u.id, body]);
      return { ok: true, id: Number(res.insertId), masked: maskProfanity(body).masked };
    }).then((out) => { hub.send(lesson, { type: 'add', id: out.id }); return out; });
  });

  // sửa bình luận: chỉ tác giả (thầy cô không sửa thay lời của em — chỉ xoá được); cùng kiểm tra như khi gửi;
  // mọi người đang xem bài thấy nội dung mới ngay. Sửa liên tục quá nhanh thì từ chối (chống spam).
  router.patch('/comments/:id', async (r) => {
    const u = requireUser(r);
    const id = Number(r.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'badComment');
    const body = cleanBody((r.body || {}).body);
    if (!body) throw new HttpError(400, 'emptyComment');
    if ([...body].length > COMMENT_LIMITS.body) throw new HttpError(400, 'commentTooLong');
    return db.tx(async (q) => {
      const c = (await q.query('SELECT id, user_id, lesson, body, edited_at FROM lesson_comments WHERE id = ? AND NOT hidden FOR UPDATE', [id])).rows[0];
      if (!c) throw new HttpError(404, 'commentNotFound');
      if (c.user_id !== u.id) throw new HttpError(403, 'forbidden');
      if (c.body === body) return { ok: true, lesson: c.lesson, same: true, masked: maskProfanity(body).masked };
      const fast = (await q.query('SELECT COUNT(*) AS n FROM lesson_comments WHERE id = ? AND edited_at > NOW(3) - INTERVAL 3 SECOND', [id])).rows[0];
      if (Number(fast.n) > 0) throw new HttpError(429, 'commentTooFast', { retryAfter: 3 });
      await q.query('UPDATE lesson_comments SET body = ?, edited_at = NOW(3) WHERE id = ?', [body, id]);
      return { ok: true, lesson: c.lesson, masked: maskProfanity(body).masked };
    }).then((out) => { if (!out.same) hub.send(out.lesson, { type: 'edit', id }); return { ok: true, masked: out.masked }; });
  });

  // xoá hẳn bình luận: tác giả hoặc thầy cô / quản trị; mọi người đang xem bài thấy nó biến mất ngay
  router.delete('/comments/:id', async (r) => {
    const u = requireUser(r);
    const id = Number(r.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'badComment');
    return db.tx(async (q) => {
      const c = (await q.query('SELECT c.id, c.user_id, c.lesson, c.hidden, u.display_name, u.username FROM lesson_comments c JOIN users u ON u.id = c.user_id WHERE c.id = ? FOR UPDATE', [id])).rows[0];
      if (!c) throw new HttpError(404, 'commentNotFound');
      const own = c.user_id === u.id;
      if (!own && !isStaff(u)) throw new HttpError(403, 'forbidden');
      await q.query('DELETE FROM lesson_comments WHERE id = ?', [id]);
      // thầy cô xoá bình luận của học sinh: ghi nhật ký (chỉ ai / bài nào, không lưu nội dung)
      if (!own) await audit(q, u, 'comment.delete', { type: 'comment', id, name: `${c.display_name} (${c.username})` }, { lesson: c.lesson });
      return { ok: true, lesson: c.lesson };
    }).then((out) => { hub.send(out.lesson, { type: 'del', id }); return { ok: true }; });
  });
}
