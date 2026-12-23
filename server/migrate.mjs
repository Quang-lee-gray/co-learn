// Chạy migration cơ sở dữ liệu MySQL rồi thoát (máy chủ cũng tự chạy khi khởi động — lệnh này để chạy riêng khi triển khai).
// Dùng: npm run migrate            (đọc DATABASE_URL — hoặc data/mysql.env — như máy chủ)
//       npm run migrate -- --status (chỉ xem trạng thái, không chạy)
// Có thư mục phụ (DATA_DIR): tự sao lưu (.sql.gz) vào DATA_DIR/backups trước khi nâng cấp.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.mjs';
import { migrate, listMigrations } from './schema.mjs';
import { loadConfig, storageLabel, ConfigError } from './config.mjs';
import { backupDatabase } from './backup.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
let cfg;
try { cfg = loadConfig({ env: process.env, argv, appRoot: root }); } catch (e) {
  if (e instanceof ConfigError) { console.error(`[CẤU HÌNH] ${e.message}`); process.exit(1); }
  throw e;
}

console.log(`Dữ liệu: ${storageLabel(cfg)}`);
let db;
try {
  db = await openDatabase({ url: cfg.databaseUrl });
  const all = listMigrations();
  if (argv.includes('--status')) {
    let applied = [];
    try { applied = (await db.query('SELECT version, name, applied_at FROM schema_migrations ORDER BY version')).rows; } catch (_) { /* chưa có bảng */ }
    for (const m of all) {
      const a = applied.find((x) => Number(x.version) === m.version);
      console.log(`${a ? '✓' : '·'} ${m.file}${a ? `  (${new Date(a.applied_at).toISOString()})` : '  — chưa chạy'}`);
    }
  } else {
    const v = await migrate(db, {
      beforeMigrate: cfg.backupDir ? async ({ from, to }) => {
        console.log(`Sao lưu trước khi nâng cấp: ${await backupDatabase(db, cfg.backupDir, `truoc-migration-${from}-${to}`)}`);
      } : null,
    });
    console.log(`Cấu trúc cơ sở dữ liệu: phiên bản ${v}/${all.length}.`);
  }
} catch (e) {
  console.error('Không chạy được migration:', e.message || e);
  process.exitCode = 1;
} finally {
  if (db) await db.close();
}
