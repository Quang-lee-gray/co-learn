// Ứng dụng máy chủ: phục vụ giao diện (dist/) + API /api/... Mọi quyền truy cập được kiểm tra tại đây.
import { createRouter, createStatic, readJson, sendJson, parseCookies, cookieHeader, securityHeaders, HttpError, STREAMED } from './http.mjs';
import { migrate } from './schema.mjs';
import { isTransientDbError, isDuplicateError } from './db.mjs';
import { hashPassword, sha256, RateLimiter, setupCode as makeSetupCode } from './security.mjs';
import { audit, userLabel } from './core.mjs';
import { normalizeUsername, usernameProblem, cleanName, nameProblem, passwordProblem } from '../src/accounts/rules.js';
import * as authApi from './api/auth.mjs';
import * as usersApi from './api/users.mjs';
import * as classesApi from './api/classes.mjs';
import * as dataApi from './api/data.mjs';
import * as reportsApi from './api/reports.mjs';
import * as scoresApi from './api/scores.mjs';
import * as healthApi from './api/health.mjs';
import * as runsApi from './api/runs.mjs';
import * as commentsApi from './api/comments.mjs';
import * as weatherApi from './api/weather.mjs';

const { COOKIE, SESSION_SHORT, SESSION_LONG } = authApi;

// beforeMigrate({ from, to }): gọi trước khi chạy migration mới trên dữ liệu đã có (máy chủ dùng để sao lưu)
export async function createApp({ db, distDir, config = {}, log = console, beforeMigrate = null }) {
  const cfg = {
    version: '0',
    trustProxy: false,
    secureCookies: 'auto',   // 'auto' | 'always' | 'never'
    bodyLimit: 8 * 1024 * 1024,
    ...config,
  };
  await migrate(db, { log, beforeMigrate });

  let setupDone = false;
  const ctx = {
    db,
    config: cfg,
    log,
    setupCode: null,
    limiter: new RateLimiter({ max: 5, windowMs: 10 * 60_000, blockMs: 60_000 }),
    // cả lớp có thể dùng chung một địa chỉ IP (mạng của trung tâm) nên giới hạn theo IP rộng tay
    ipLimiter: new RateLimiter({ max: 100, windowMs: 10 * 60_000, blockMs: 2 * 60_000 }),
    async setupNeeded() {
      if (setupDone) return false;
      const n = (await db.query('SELECT count(*) AS n FROM users')).rows[0].n;
      if (n > 0) { setupDone = true; ctx.setupCode = null; return false; }
      return true;
    },
    markSetupDone() { setupDone = true; ctx.setupCode = null; },
  };

  // Tạo sẵn tài khoản quản trị từ biến môi trường (tiện khi triển khai lên máy chủ đám mây)
  if (await ctx.setupNeeded() && cfg.adminPassword) {
    const username = normalizeUsername(cfg.adminUsername || 'admin');
    const name = cleanName(cfg.adminName || 'Quản trị viên');
    const problem = usernameProblem(username) || nameProblem(name) || passwordProblem(cfg.adminPassword, 'admin');
    if (problem) {
      log.warn(`[!] Không tạo được tài khoản quản trị từ biến môi trường (${problem}) — dùng mã thiết lập bên dưới.`);
    } else {
      const hash = await hashPassword(cfg.adminPassword);
      // một giao dịch; nhiều máy chủ cùng khởi động cũng chỉ tạo một tài khoản (tên đăng nhập là khóa duy nhất:
      // máy chủ đến sau gặp lỗi trùng thì bỏ qua)
      const created = await db.tx(async (q) => {
        if ((await q.query('SELECT count(*) AS n FROM users')).rows[0].n > 0) return null;
        let insertId;
        try {
          ({ insertId } = await q.query("INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, 'admin', ?)", [username, name, hash]));
        } catch (e) {
          if (isDuplicateError(e)) return null;
          throw e;
        }
        const u = (await q.query('SELECT * FROM users WHERE id = ?', [insertId])).rows[0];
        await audit(q, u, 'auth.setup', { type: 'user', id: u.id, name: userLabel(u) }, { fromEnv: true });
        return u;
      });
      ctx.markSetupDone();
      if (created) ctx.bootstrapped = username;
    }
  }
  // Quản trị viên quên mật khẩu (máy chủ đám mây): đặt ADMIN_USERNAME + ADMIN_RESET_PASSWORD — mỗi giá trị chỉ áp dụng một lần
  if (cfg.adminResetPassword && !(await ctx.setupNeeded())) {
    const username = normalizeUsername(cfg.adminUsername || 'admin');
    const mark = sha256('reset|' + username + '|' + cfg.adminResetPassword);
    const done = (await db.query("SELECT value FROM meta WHERE `key` = 'admin_reset'")).rows[0];
    const u = (await db.query('SELECT * FROM users WHERE username = ?', [username])).rows[0];
    if (done && done.value === mark) { /* đã áp dụng giá trị này rồi */ }
    else if (!u) log.warn(`[!] ADMIN_RESET_PASSWORD: không có tài khoản "${username}".`);
    else if (passwordProblem(cfg.adminResetPassword, u.role)) log.warn('[!] ADMIN_RESET_PASSWORD quá ngắn.');
    else {
      const hash = await hashPassword(cfg.adminResetPassword);
      // đổi mật khẩu, đăng xuất mọi máy, ghi dấu "đã áp dụng" và nhật ký: cùng thành công hoặc cùng không
      await db.tx(async (q) => {
        await q.query('UPDATE users SET password_hash = ?, locked = false, must_change_password = true, updated_at = NOW(3) WHERE id = ?', [hash, u.id]);
        await q.query('DELETE FROM sessions WHERE user_id = ?', [u.id]);
        await q.query("INSERT INTO meta (`key`, value) VALUES ('admin_reset', ?) AS n ON DUPLICATE KEY UPDATE value = n.value", [mark]);
        await audit(q, null, 'user.resetPassword', { type: 'user', id: u.id, name: userLabel(u) }, { fromEnv: true });
      });
      ctx.passwordReset = u.username;
    }
  }
  if (await ctx.setupNeeded()) ctx.setupCode = cfg.setupCode ? String(cfg.setupCode).trim() : makeSetupCode();

  const router = createRouter();
  for (const mod of [authApi, usersApi, classesApi, dataApi, reportsApi, scoresApi, healthApi, runsApi, commentsApi, weatherApi]) mod.register(router, ctx);
  const serveStatic = distDir ? createStatic(distDir) : null;

  const clientIp = (req) => {
    if (cfg.trustProxy) {
      const f = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (f) return f;
    }
    return req.socket.remoteAddress || '?';
  };
  const isSecure = (req) => {
    if (cfg.secureCookies === 'always') return true;
    if (cfg.secureCookies === 'never') return false;
    return !!req.socket.encrypted || (cfg.trustProxy && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');
  };

  async function attachSession(r) {
    const token = parseCookies(r.req.headers.cookie)[COOKIE];
    if (!token) return;
    const h = sha256(token);
    const row = (await db.query(
      `SELECT u.*, s.expires_at AS s_expires, s.last_seen_at AS s_seen, s.remember AS s_remember
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, [h])).rows[0];
    if (!row || new Date(row.s_expires).getTime() < Date.now() || row.locked) {
      if (row) await db.query('DELETE FROM sessions WHERE token_hash = ?', [h]);
      r.setCookie(cookieHeader(COOKIE, '', { clear: true, secure: r.secure }));
      return;
    }
    r.user = row;
    r.sessionHash = h;
    // gia hạn phiên khi đang dùng (ghi tối đa 5 phút một lần)
    if (Date.now() - new Date(row.s_seen).getTime() > 5 * 60_000) {
      const life = row.s_remember ? SESSION_LONG : SESSION_SHORT;
      await db.query('UPDATE sessions SET last_seen_at = NOW(3), expires_at = ? WHERE token_hash = ?', [new Date(Date.now() + life), h]);
    }
  }

  async function handleApi(req, res, url) {
    const cookies = [];
    const r = {
      req, res, url,
      query: url.searchParams,
      params: {},
      body: {},
      user: null,
      sessionHash: null,
      ip: clientIp(req),
      secure: isSecure(req),
      setCookie: (h) => cookies.push(h),
    };
    const extraHeaders = () => (cookies.length ? { 'Set-Cookie': cookies } : {});
    try {
      const m = router.match(req.method, url.pathname.slice(4) || '/');
      if (!m) throw new HttpError(404, 'notFound');
      if (m.notAllowed) throw new HttpError(405, 'methodNotAllowed');
      // chống gửi yêu cầu giả từ trang web khác: yêu cầu ghi phải có tiêu đề riêng của ứng dụng
      if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers['x-rn'] !== '1') throw new HttpError(403, 'badOrigin');
      r.params = m.params;
      if (req.method !== 'GET' && req.method !== 'HEAD') r.body = await readJson(req, cfg.bodyLimit);
      await attachSession(r);
      const out = await m.handler(r);
      if (out === STREAMED) return;
      sendJson(res, 200, out === undefined ? { ok: true } : out, extraHeaders());
    } catch (e) {
      if (e instanceof HttpError) {
        const headers = extraHeaders();
        if (e.status === 429 && e.extra && e.extra.retryAfter) headers['Retry-After'] = String(e.extra.retryAfter);
        sendJson(res, e.status, { error: e.code, ...(e.extra || {}) }, headers);
      } else if (isDuplicateError(e)) {
        sendJson(res, 409, { error: 'duplicate' }, extraHeaders());
      } else if (isTransientDbError(e)) {
        // cơ sở dữ liệu tạm thời không trả lời (đang khởi động lại...): máy học sinh giữ dữ liệu và gửi lại sau
        log.warn('[API] CSDL tạm thời lỗi:', req.method, url.pathname, e.code || e.message);
        sendJson(res, 503, { error: 'dbUnavailable' }, { ...extraHeaders(), 'Retry-After': '5' });
      } else {
        log.error('[API]', req.method, url.pathname, e);
        sendJson(res, 500, { error: 'server' }, extraHeaders());
      }
    }
  }

  async function handler(req, res) {
    securityHeaders(res);
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch (_) { res.writeHead(400); res.end(); return; }
    try {
      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) { await handleApi(req, res, url); return; }
      // chứng chỉ gốc của trung tâm (chỉ phần công khai) để cài lên máy học sinh — dùng https trong mạng nội bộ
      if (url.pathname === '/chung-chi-robonhi.crt') {
        if (!cfg.caCert) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Máy chủ này không dùng https nội bộ.'); return; }
        res.writeHead(200, { 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="chung-chi-robonhi.crt"', 'Cache-Control': 'no-cache' });
        res.end(cfg.caCert);
        return;
      }
      if (!serveStatic) { res.writeHead(404); res.end(); return; }
      await serveStatic(req, res, url.pathname);
    } catch (e) {
      log.error('[HTTP]', e);
      if (!res.headersSent) { res.writeHead(500); res.end(); }
    }
  }

  // đóng các luồng sự kiện đang mở (bình luận trực tiếp) trước khi tắt máy chủ
  const closeStreams = () => { if (ctx.commentHub) ctx.commentHub.closeAll(); };
  return { handler, ctx, closeStreams, close: () => { closeStreams(); return db.close(); } };
}
