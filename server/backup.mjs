// Sao lưu cơ sở dữ liệu MySQL thành tệp .sql.gz trong DATA_DIR/backups (máy chủ tự làm trước khi nâng cấp cấu trúc;
// chạy tay: npm run backup). Nạp lại: giải nén rồi "mysql -u USER -p TENCSDL < tep.sql" (vào cơ sở dữ liệu trống).
// - Ghi vào tệp tạm rồi đổi tên: không bao giờ để lại bản sao lưu dở dang mang tên hợp lệ.
// - Giữ KEEP bản mới nhất, xóa bản cũ hơn (chỉ xóa tệp sao lưu do chính máy chủ tạo).
// VPS chạy Docker: dịch vụ "backup" trong docker-compose.yml sao lưu hằng ngày bằng mysqldump.
import { mkdirSync, createWriteStream, renameSync, readdirSync, unlinkSync, statSync } from 'node:fs';
import { createGzip } from 'node:zlib';
import { once } from 'node:events';
import { join } from 'node:path';
import { dumpMysql } from './sqldump.mjs';

export const BACKUP_PREFIX = 'robonhi-';
const KEEP = 10;
const isBackup = (f) => f.startsWith(BACKUP_PREFIX) && /\.(sql\.gz|tar\.gz)$/.test(f);

// 20261120-123459-123 (giờ UTC, đến mili giây: nhiều bản trong cùng một giây không trùng tên)
const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace('T', '-').replace('.', '-').slice(0, 19);

// Trả về đường dẫn tệp sao lưu.
export async function backupDatabase(db, dir, label = 'manual', { keep = KEEP } = {}) {
  mkdirSync(dir, { recursive: true });
  const name = `${BACKUP_PREFIX}${stamp()}-${String(label).replace(/[^\w.-]+/g, '_')}.sql.gz`;
  const tmp = join(dir, name + '.tmp');
  const gz = createGzip();
  const out = createWriteStream(tmp);
  gz.pipe(out);
  try {
    await dumpMysql(db, (text) => gz.write(text), { title: `Sao lưu RoboNhí (${label})` });
    gz.end();
    await once(out, 'close');
  } catch (e) {
    gz.destroy();
    out.destroy();
    try { unlinkSync(tmp); } catch (_) { /* bỏ qua */ }
    throw e;
  }
  if (!statSync(tmp).size) throw new Error('Bản sao lưu rỗng.');
  renameSync(tmp, join(dir, name));
  pruneBackups(dir, keep);
  return join(dir, name);
}

export function pruneBackups(dir, keep = KEEP) {
  let files;
  try { files = readdirSync(dir).filter(isBackup); } catch (_) { return []; }
  const sorted = files.map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t || (a.f < b.f ? 1 : -1));
  const removed = [];
  for (const { f } of sorted.slice(keep)) {
    try { unlinkSync(join(dir, f)); removed.push(f); } catch (_) { /* bỏ qua */ }
  }
  return removed;
}
