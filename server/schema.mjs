// Nâng cấp cấu trúc cơ sở dữ liệu (MySQL) bằng các file migration trong server/migrations (NNNN_ten.sql, chạy theo thứ tự).
// - MySQL tự kết thúc giao dịch khi gặp lệnh đổi cấu trúc (CREATE / ALTER TABLE), nên mỗi file phải CHẠY LẠI ĐƯỢC an toàn
//   (CREATE TABLE IF NOT EXISTS...): lỗi giữa chừng thì lần khởi động sau chạy lại cả file, phần đã tạo được bỏ qua.
//   Việc ghi nhận "đã chạy" vào bảng schema_migrations chỉ làm sau khi cả file chạy xong.
// - Khóa GET_LOCK: nhiều máy chủ cùng khởi động không chạy một migration cùng lúc.
// - Trước khi chạy migration mới trên dữ liệu đã có: gọi beforeMigrate (máy chủ dùng để sao lưu).
// Quy tắc viết migration an toàn: xem server/migrations/README.md.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');
const LOCK_NAME = 'robonhi_migrate';
const LOCK_WAIT_S = 120;

export function listMigrations(dir = DIR) {
  const files = readdirSync(dir).filter((f) => /^\d{4}_[\w-]+\.sql$/.test(f)).sort();
  const list = files.map((file) => {
    const sql = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
    return { version: Number(file.slice(0, 4)), name: file.replace(/\.sql$/, ''), file, sql, checksum: createHash('sha256').update(sql).digest('hex') };
  });
  list.forEach((m, i) => {
    if (m.version !== i + 1) throw new Error(`Migration phải đánh số liên tục từ 0001: thiếu hoặc trùng số ở ${m.file}`);
  });
  return list;
}

const MIGRATIONS = listMigrations();
export const SCHEMA_VERSION = MIGRATIONS.length;

export const BOOKKEEPING = `CREATE TABLE IF NOT EXISTS meta (
    \`key\` VARCHAR(64) NOT NULL PRIMARY KEY,
    value TEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INT NOT NULL PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    checksum CHAR(64) NOT NULL,
    applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;`;

// migrate(db) | migrate(db, target) | migrate(db, { target, log, beforeMigrate, migrations })
// Trả về phiên bản cấu trúc sau khi chạy.
export async function migrate(db, opts = {}) {
  if (typeof opts === 'number') opts = { target: opts };
  const { target = Infinity, log = console, beforeMigrate = null, migrations = MIGRATIONS } = opts;
  await db.exec(BOOKKEEPING);

  const appliedNow = async (q = db) => (await q.query('SELECT version, name, checksum FROM schema_migrations ORDER BY version')).rows;
  const applied = await appliedNow();
  const current = applied.length ? Math.max(...applied.map((a) => Number(a.version))) : 0;
  if (current > migrations.length) throw new Error(`Cơ sở dữ liệu thuộc phiên bản mới hơn (${current}) — hãy cập nhật ứng dụng.`);
  for (const a of applied) {
    const m = migrations[Number(a.version) - 1];
    if (m && m.checksum !== a.checksum) log.warn(`[CSDL] Migration ${m.file} đã chạy nhưng nội dung file đã bị sửa — không chạy lại. Hãy viết migration mới thay vì sửa file cũ.`);
  }

  const pending = migrations.filter((m) => m.version > current && m.version <= target);
  if (!pending.length) return current;
  if (beforeMigrate && current > 0) await beforeMigrate({ from: current, to: pending[pending.length - 1].version });

  // cùng một kết nối từ đầu tới cuối (khóa GET_LOCK gắn với kết nối)
  return db.tx(async (q) => {
    const got = (await q.query('SELECT GET_LOCK(?, ?) AS ok', [LOCK_NAME, LOCK_WAIT_S])).rows[0];
    if (!got || Number(got.ok) !== 1) throw new Error('Không lấy được khóa nâng cấp cơ sở dữ liệu (máy chủ khác đang nâng cấp?) — thử lại sau.');
    try {
      let version = current;
      for (const m of pending) {
        // máy chủ khác vừa chạy xong migration này trong lúc mình chờ khóa
        if ((await q.query('SELECT 1 FROM schema_migrations WHERE version = ?', [m.version])).rows.length) { version = m.version; continue; }
        await q.exec(m.sql);
        await q.query('INSERT INTO schema_migrations (version, name, checksum) VALUES (?, ?, ?)', [m.version, m.name, m.checksum]);
        // giữ số phiên bản ở meta cho các công cụ đọc
        await q.query("INSERT INTO meta (`key`, value) VALUES ('schema', ?) AS n ON DUPLICATE KEY UPDATE value = n.value", [String(m.version)]);
        if (log.info) log.info(`[CSDL] Đã chạy migration ${m.file}`);
        version = m.version;
      }
      return version;
    } finally {
      await q.query('SELECT RELEASE_LOCK(?)', [LOCK_NAME]);
    }
  });
}
