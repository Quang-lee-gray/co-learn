// Chuyển dữ liệu của bản cũ (PostgreSQL) sang MySQL.
//   npm run convert                         đọc PostgreSQL nhúng ở data/db, ghi data/robonhi-mysql.sql
//   npm run convert -- --import             ... rồi nạp luôn vào MySQL của DATABASE_URL (hoặc data/mysql.env)
//   npm run convert -- --from <thư mục>     thư mục PostgreSQL nhúng khác (PGlite)
//   npm run convert -- --from-url postgres://user:pass@may:5432/robonhi   (PostgreSQL thật, ví dụ VPS cũ)
//   npm run convert -- --out <tệp.sql>      nơi ghi tệp .sql
// Tệp .sql gồm cấu trúc bảng MySQL (server/migrations) + toàn bộ dữ liệu: nạp được bằng "mysql -u USER -p TENCSDL < tep.sql"
// hoặc MySQL Workbench. --import chỉ nạp vào cơ sở dữ liệu CHƯA có tài khoản nào (không ghi đè dữ liệu đang có).
// Nguồn chỉ được đọc, không bị sửa.
import { existsSync, writeFileSync, renameSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, storageLabel, ConfigError } from './config.mjs';
import { openDatabase, splitSql } from './db.mjs';
import { listMigrations, BOOKKEEPING } from './schema.mjs';
import { insertStatements, DUMP_HEAD, DUMP_TAIL } from './sqldump.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };

// bảng nguồn theo thứ tự nạp, kèm cột sắp xếp (giữ đúng thứ tự id)
const SOURCE = [
  ['classes', 'id'], ['users', 'id'], ['class_teachers', 'class_id, teacher_id'], ['sessions', 'token_hash'],
  ['user_docs', 'user_id, level, kind, key'], ['content', 'kind'], ['audit_log', 'id'], ['score_events', 'id'], ['meta', 'key'],
];

async function openSource() {
  const url = arg('--from-url');
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 2 });
    return { label: url.replace(/:[^:@/]*@/, ':***@'), query: (s) => pool.query(s), close: () => pool.end() };
  }
  let cfgDir;
  try { cfgDir = loadConfig({ env: process.env, argv: [], appRoot: root }).dataDir; } catch (_) { cfgDir = join(root, 'data'); }
  const dir = resolve(arg('--from') || join(cfgDir || join(root, 'data'), 'db'));
  if (!existsSync(join(dir, 'PG_VERSION'))) throw new Error(`Không thấy dữ liệu PostgreSQL nhúng ở ${dir} (dùng --from <thư mục> hoặc --from-url).`);
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create(dir);
  return { label: dir, query: (s) => db.query(s), close: () => db.close() };
}

async function tableExists(src, t) {
  const r = await src.query(`SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = '${t}'`);
  return r.rows.length > 0;
}

async function main() {
  const src = await openSource();
  // MySQL tự kết thúc giao dịch khi gặp lệnh tạo bảng: tách phần cấu trúc (schema) và phần dữ liệu (data) để khi
  // nạp, toàn bộ dữ liệu nằm trong MỘT giao dịch (lỗi ở đâu cũng không để lại dữ liệu nạp dở)
  const schema = [];
  const data = [];
  const counts = {};
  try {
    console.log(`Đọc dữ liệu cũ: ${src.label}`);
    // cấu trúc MySQL: bảng ghi nhận + mọi migration, đánh dấu đã chạy
    for (const s of splitSql(BOOKKEEPING)) schema.push(s.replace(/\s+/g, ' ') + ';');
    const migrations = listMigrations();
    for (const m of migrations) for (const s of splitSql(m.sql)) schema.push(s.replace(/\s+/g, ' ') + ';');
    for (const st of insertStatements('schema_migrations', ['version', 'name', 'checksum'], migrations.map((m) => ({ version: m.version, name: m.name, checksum: m.checksum })))) data.push(st.replace('INSERT INTO', 'INSERT IGNORE INTO'));
    data.push(`INSERT INTO meta (\`key\`, value) VALUES ('schema', '${migrations.length}') AS n ON DUPLICATE KEY UPDATE value = n.value;`);
    for (const [t, order] of SOURCE) {
      if (!(await tableExists(src, t))) { counts[t] = 0; continue; }
      let rows = (await src.query(`SELECT * FROM ${t} ORDER BY ${order.split(', ').map((c) => `"${c}"`).join(', ')}`)).rows;
      if (t === 'meta') rows = rows.filter((r) => r.key !== 'schema');
      counts[t] = rows.length;
      if (!rows.length) continue;
      for (const st of insertStatements(t, Object.keys(rows[0]), rows)) data.push(st);
    }
  } finally {
    await src.close();
  }
  const statements = [...DUMP_HEAD, ...schema, 'START TRANSACTION;', ...data, 'COMMIT;', ...DUMP_TAIL];

  let dataDir = join(root, 'data');
  try { dataDir = loadConfig({ env: process.env, argv: [], appRoot: root }).dataDir || dataDir; } catch (_) { /* dùng data/ */ }
  const out = resolve(arg('--out') || join(dataDir, 'robonhi-mysql.sql'));
  const head = `-- Dữ liệu RoboNhí chuyển từ PostgreSQL sang MySQL — ${new Date().toISOString()}\n`
    + `-- Nguồn: ${src.label}\n-- Nạp vào cơ sở dữ liệu MySQL trống: mysql -u USER -p TENCSDL < ${out.split(/[\\/]/).pop()}\n`;
  writeFileSync(out + '.tmp', head + statements.join('\n') + '\n');
  renameSync(out + '.tmp', out);
  console.log(`Đã ghi ${out} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
  console.log('Số dòng mỗi bảng: ' + Object.entries(counts).map(([t, n]) => `${t} ${n}`).join(', '));

  if (argv.includes('--import')) {
    let cfg;
    try { cfg = loadConfig({ env: process.env, argv: [], appRoot: root }); } catch (e) {
      if (e instanceof ConfigError) throw new Error(e.message);
      throw e;
    }
    console.log(`Nạp vào: ${storageLabel(cfg)}`);
    const db = await openDatabase({ url: cfg.databaseUrl });
    try {
      let existing = 0;
      try { existing = (await db.query('SELECT count(*) AS n FROM users')).rows[0].n; } catch (_) { /* chưa có bảng */ }
      if (existing > 0 && !argv.includes('--force')) {
        throw new Error(`Cơ sở dữ liệu đích đã có ${existing} tài khoản — không nạp để tránh trộn / ghi đè dữ liệu. Hãy dùng một cơ sở dữ liệu trống.`);
      }
      // bước 1: tạo bảng (chạy lại được, IF NOT EXISTS); bước 2: toàn bộ dữ liệu trong một giao dịch
      await db.tx(async (q) => { for (const s of [...DUMP_HEAD, ...schema]) await q.query(s); });
      await db.tx(async (q) => { for (const s of [...DUMP_HEAD, ...data, ...DUMP_TAIL]) await q.query(s); });
      const n = (await db.query('SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM user_docs) AS docs, (SELECT count(*) FROM score_events) AS scores')).rows[0];
      console.log(`Đã nạp xong: ${n.users} tài khoản, ${n.docs} tài liệu học tập, ${n.scores} lượt điểm thi đua.`);
    } finally {
      await db.close();
    }
  }
}

main().catch((e) => { console.error('Không chuyển được dữ liệu:', e.message || e); process.exitCode = 1; });
