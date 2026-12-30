// Đăng nhập / đăng xuất, thiết lập lần đầu (tạo tài khoản quản trị), tài khoản của tôi.
import { HttpError, cookieHeader } from '../http.mjs';
import { hashPassword, verifyPassword, newToken, sha256 } from '../security.mjs';
import { publicUser, requireUser, audit, userLabel, int, bool } from '../core.mjs';
import { normalizeUsername, usernameProblem, cleanName, nameProblem, passwordProblem, AVATAR_COUNT } from '../../src/accounts/rules.js';

export const COOKIE = 'rn_sid';
export const SESSION_SHORT = 12 * 3600_000;      // không "ghi nhớ": 12 giờ kể từ lần dùng cuối, mất khi đóng trình duyệt
export const SESSION_LONG = 30 * 86400_000;      // "ghi nhớ trên máy này": 30 ngày

export async function createSession(ctx, r, user, remember) {
  const token = newToken();
  const life = remember ? SESSION_LONG : SESSION_SHORT;
  await ctx.db.query('INSERT INTO sessions (token_hash, user_id, expires_at, remember) VALUES (?, ?, ?, ?)',
    [sha256(token), user.id, new Date(Date.now() + life), !!remember]);
  r.setCookie(cookieHeader(COOKIE, token, { maxAge: remember ? life / 1000 : 0, secure: r.secure }));
}

// Thông tin tài khoản đang đăng nhập (kèm lớp của học sinh / các lớp giáo viên phụ trách)
export async function meInfo(q, u) {
  const out = publicUser(u);
  if (u.role === 'student') {
    // bài học lớp của em đã được thầy cô mở (chưa vào lớp nào: chưa có bài nào được mở)
    out.unlocked = [];
    out.arenaOn = true; // chưa vào lớp nào: được chơi Vượt ải
    const c = u.class_id ? (await q.query('SELECT id, name, level, unlock_all, unlocked_lessons, arena_on FROM classes WHERE id = ?', [u.class_id])).rows[0] : null;
    if (c) {
      out.className = c.name;
      out.unlockAll = !!c.unlock_all;
      out.arenaOn = !!c.arena_on;
      out.unlocked = Array.isArray(c.unlocked_lessons) ? c.unlocked_lessons.filter((x) => typeof x === 'string') : [];
    }
  } else {
    const cs = await q.query('SELECT c.id, c.name, c.level FROM class_teachers ct JOIN classes c ON c.id = ct.class_id WHERE ct.teacher_id = ? ORDER BY c.name', [u.id]);
    out.classes = cs.rows.map((c) => ({ id: c.id, name: c.name, level: Number(c.level) }));
  }
  return out;
}

function limited(limiter, key) {
  const st = limiter.status(key);
  if (st.blocked) throw new HttpError(429, 'tooMany', { retryAfter: st.retryAfter });
}

export function register(router, ctx) {
  // httpsPort: cổng https trong mạng nội bộ (nếu có) — để máy học sinh chuyển sang địa chỉ ghi âm được
  router.get('/status', async () => ({ setupNeeded: await ctx.setupNeeded(), version: ctx.config.version, db: ctx.db.kind, httpsPort: ctx.config.httpsPort || null }));

  // Kiểm tra sức khỏe (Docker / proxy / sau khi triển khai): 200 khi cơ sở dữ liệu trả lời được, 503 nếu không
  router.get('/health', async () => {
    try {
      await ctx.db.query('SELECT 1');
    } catch (e) {
      throw new HttpError(503, 'dbUnavailable');
    }
    return { ok: true, version: ctx.config.version, db: ctx.db.kind, uptime: Math.round(process.uptime()) };
  });

  // Lần đầu chạy: tạo tài khoản quản trị bằng mã thiết lập in ở cửa sổ máy chủ
  router.post('/setup', async (r) => {
    if (!(await ctx.setupNeeded())) throw new HttpError(409, 'alreadySetup');
    const key = 'setup|' + r.ip;
    limited(ctx.limiter, key);
    if (!ctx.setupCode || String(r.body.code || '').trim() !== ctx.setupCode) {
      ctx.limiter.fail(key);
      throw new HttpError(403, 'badSetupCode');
    }
    const displayName = cleanName(r.body.displayName);
    const username = normalizeUsername(r.body.username);
    const password = r.body.password == null ? '' : String(r.body.password);
    const problem = nameProblem(displayName) || usernameProblem(username) || passwordProblem(password, 'admin');
    if (problem) throw new HttpError(400, problem);
    const hash = await hashPassword(password);
    const user = await ctx.db.tx(async (q) => {
      // khóa bảng tài khoản tới hết giao dịch: hai người cùng bấm "thiết lập" thì chỉ một người tạo được admin
      const c = await q.query('SELECT count(*) AS n FROM users FOR UPDATE');
      if (c.rows[0].n > 0) throw new HttpError(409, 'alreadySetup');
      const { insertId } = await q.query("INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, 'admin', ?)",
        [username, displayName, hash]);
      const u = (await q.query('SELECT * FROM users WHERE id = ?', [insertId])).rows[0];
      await audit(q, u, 'auth.setup', { type: 'user', id: u.id, name: userLabel(u) });
      return u;
    });
    ctx.markSetupDone();
    ctx.limiter.reset(key);
    await createSession(ctx, r, user, false);
    return { user: await meInfo(ctx.db, user) };
  });

  router.post('/auth/login', async (r) => {
    const username = normalizeUsername(r.body.username);
    const password = r.body.password == null ? '' : String(r.body.password);
    if (!username || !password) throw new HttpError(400, 'missingFields');
    const kUser = `login|${username}|${r.ip}`;
    const kIp = `ip|${r.ip}`;
    limited(ctx.limiter, kUser);
    limited(ctx.ipLimiter, kIp);
    const row = (await ctx.db.query('SELECT * FROM users WHERE username = ?', [username])).rows[0];
    const ok = await verifyPassword(password, row ? row.password_hash : null);
    if (!ok) {
      ctx.limiter.fail(kUser);
      ctx.ipLimiter.fail(kIp);
      throw new HttpError(401, 'badLogin');
    }
    if (row.locked) throw new HttpError(403, 'locked');
    ctx.limiter.reset(kUser);
    await ctx.db.query('UPDATE users SET last_login_at = NOW(3) WHERE id = ?', [row.id]);
    await ctx.db.query('DELETE FROM sessions WHERE expires_at < NOW(3)');
    await createSession(ctx, r, row, bool(r.body.remember));
    return { user: await meInfo(ctx.db, row) };
  });

  router.post('/auth/logout', async (r) => {
    if (r.sessionHash) await ctx.db.query('DELETE FROM sessions WHERE token_hash = ?', [r.sessionHash]);
    r.setCookie(cookieHeader(COOKIE, '', { clear: true, secure: r.secure }));
    return { ok: true };
  });

  // chưa đăng nhập: trả về user = null (không phải lỗi — trang đăng nhập mở bình thường)
  router.get('/me', async (r) => ({ user: r.user ? await meInfo(ctx.db, r.user) : null }));

  router.post('/me/password', async (r) => {
    const u = requireUser(r);
    const current = r.body.current == null ? '' : String(r.body.current);
    const next = r.body.next == null ? '' : String(r.body.next);
    const key = `pw|${u.id}`;
    limited(ctx.limiter, key);
    if (!(await verifyPassword(current, u.password_hash))) {
      ctx.limiter.fail(key);
      throw new HttpError(400, 'badCurrentPassword');
    }
    const problem = passwordProblem(next, u.role);
    if (problem) throw new HttpError(400, problem);
    if (next === current) throw new HttpError(400, 'samePassword');
    const hash = await hashPassword(next);
    // đổi mật khẩu + đăng xuất mọi máy khác (giữ máy đang dùng) + nhật ký: cùng một giao dịch
    await ctx.db.tx(async (q) => {
      await q.query('UPDATE users SET password_hash = ?, must_change_password = false, updated_at = NOW(3) WHERE id = ?', [hash, u.id]);
      await q.query('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [u.id, r.sessionHash || '']);
      await audit(q, u, 'user.passwordChange', { type: 'user', id: u.id, name: userLabel(u) });
    });
    ctx.limiter.reset(key);
    u.must_change_password = false;
    return { user: await meInfo(ctx.db, u) };
  });

  // Học sinh tự chọn hình robot của mình
  router.patch('/me', async (r) => {
    const u = requireUser(r);
    const avatar = int(r.body.avatar);
    if (avatar === null || avatar < 0 || avatar >= AVATAR_COUNT) throw new HttpError(400, 'badAvatar');
    await ctx.db.query('UPDATE users SET avatar = ?, updated_at = NOW(3) WHERE id = ?', [avatar, u.id]);
    u.avatar = avatar;
    return { user: await meInfo(ctx.db, u) };
  });
}
