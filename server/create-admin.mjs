// Tạo thêm một tài khoản quản trị (dùng khi không còn đăng nhập được bằng admin nào, hoặc cần admin mới từ máy chủ).
// Dùng: node server/create-admin.mjs <tên đăng nhập> ["Tên hiển thị"] [mật khẩu]
//   Không ghi mật khẩu thì tạo ngẫu nhiên và in ra một lần. Lần đăng nhập đầu sẽ được yêu cầu đặt mật khẩu mới.
//   Tên đăng nhập đã có thì từ chối (không ghi đè tài khoản nào) — quên mật khẩu thì dùng server/reset-password.mjs.
// Đọc DATABASE_URL (MySQL) như khi chạy máy chủ (máy ở trung tâm: data/mysql.env). Chạy được cả khi máy chủ đang chạy.
//   VPS (Docker): cd /opt/robonhi && docker compose exec app node server/create-admin.mjs ten-dang-nhap "Tên hiển thị"
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, isDuplicateError } from './db.mjs';
import { loadConfig, ConfigError } from './config.mjs';
import { migrate } from './schema.mjs';
import { hashPassword, generatePassword } from './security.mjs';
import { audit, userLabel } from './core.mjs';
import { normalizeUsername, usernameProblem, cleanName, nameProblem, passwordProblem, AVATAR_COUNT } from '../src/accounts/rules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [rawUser, rawName, given] = process.argv.slice(2);
if (!rawUser) {
  console.log('Dùng: node server/create-admin.mjs <tên đăng nhập> ["Tên hiển thị"] [mật khẩu]');
  process.exit(1);
}
const username = normalizeUsername(rawUser);
const displayName = cleanName(rawName || 'Quản trị viên');
const problem = usernameProblem(username) || nameProblem(displayName) || (given ? passwordProblem(given, 'admin') : null);
if (problem) {
  console.log(`Không tạo được: ${problem}`);
  process.exit(1);
}

let cfg;
try { cfg = loadConfig({ env: process.env, argv: [], appRoot: root }); } catch (e) {
  if (e instanceof ConfigError) { console.log(e.message); process.exit(1); }
  throw e;
}
const db = await openDatabase({ url: cfg.databaseUrl });
try {
  await migrate(db);
  const password = given || generatePassword('admin');
  const hash = await hashPassword(password);
  const u = await db.tx(async (q) => {
    const { insertId } = await q.query(
      `INSERT INTO users (username, display_name, role, password_hash, level, class_id, avatar, note, must_change_password, created_by)
       VALUES (?, ?, 'admin', ?, NULL, NULL, ?, '', true, NULL)`,
      [username, displayName, hash, Math.floor(Math.random() * AVATAR_COUNT)],
    );
    const row = (await q.query('SELECT * FROM users WHERE id = ?', [insertId])).rows[0];
    await audit(q, null, 'user.create', { type: 'user', id: row.id, name: userLabel(row) }, { role: 'admin', tool: true });
    return row;
  });
  console.log(`Đã tạo tài khoản quản trị ${userLabel(u)}`);
  console.log(`  Tên đăng nhập: ${u.username}`);
  console.log(`  Mật khẩu:      ${password}`);
  console.log('Lần đăng nhập đầu sẽ được yêu cầu đặt mật khẩu mới.');
} catch (e) {
  if (isDuplicateError(e)) { console.log(`Tên đăng nhập "${username}" đã có — chọn tên khác (quên mật khẩu thì dùng server/reset-password.mjs).`); process.exitCode = 1; }
  else throw e;
} finally {
  await db.close();
}
