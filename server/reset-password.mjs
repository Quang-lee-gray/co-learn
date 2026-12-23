// Đặt lại mật khẩu một tài khoản (dùng khi quản trị viên duy nhất quên mật khẩu).
// Dùng: node server/reset-password.mjs <tên đăng nhập> [mật khẩu mới]
// Đọc DATABASE_URL (MySQL) như khi chạy máy chủ (máy ở trung tâm: data/mysql.env). Chạy được cả khi máy chủ đang chạy.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.mjs';
import { loadConfig, ConfigError } from './config.mjs';
import { migrate } from './schema.mjs';
import { hashPassword, generatePassword } from './security.mjs';
import { audit, userLabel } from './core.mjs';
import { normalizeUsername, passwordProblem } from '../src/accounts/rules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [username, given] = process.argv.slice(2);
if (!username) {
  console.log('Dùng: node server/reset-password.mjs <tên đăng nhập> [mật khẩu mới]');
  process.exit(1);
}
let cfg;
try { cfg = loadConfig({ env: process.env, argv: process.argv.slice(2), appRoot: root }); } catch (e) {
  if (e instanceof ConfigError) { console.log(e.message); process.exit(1); }
  throw e;
}
const db = await openDatabase({ url: cfg.databaseUrl });
try {
  await migrate(db);
  const u = (await db.query('SELECT * FROM users WHERE username = ?', [normalizeUsername(username)])).rows[0];
  if (!u) { console.log(`Không có tài khoản "${username}".`); process.exitCode = 1; }
  else {
    const password = given || generatePassword(u.role);
    const problem = passwordProblem(password, u.role);
    if (problem) { console.log('Mật khẩu quá ngắn.'); process.exitCode = 1; }
    else {
      const hash = await hashPassword(password);
      await db.tx(async (q) => {
        await q.query('UPDATE users SET password_hash = ?, locked = false, must_change_password = ?, updated_at = NOW(3) WHERE id = ?', [hash, u.role !== 'student', u.id]);
        await q.query('DELETE FROM sessions WHERE user_id = ?', [u.id]);
        await audit(q, null, 'user.resetPassword', { type: 'user', id: u.id, name: userLabel(u) }, { tool: true });
      });
      console.log(`Đã đặt lại mật khẩu cho ${userLabel(u)}: ${password}`);
      if (u.role !== 'student') console.log('Lần đăng nhập tới sẽ được yêu cầu đặt mật khẩu mới.');
    }
  }
} finally {
  await db.close();
}
