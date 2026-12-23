// Xuất dữ liệu thành tệp .sql chuẩn MySQL (nạp lại được bằng "mysql < tep.sql", MySQL Workbench, hay
// "npm run convert -- --import"). Dùng chung cho: chuyển dữ liệu cũ (PostgreSQL) sang MySQL, và sao lưu.
// Quy ước: thời gian ghi theo UTC ('YYYY-MM-DD HH:MM:SS.mmm'), JSON ghi dạng chuỗi, đúng / sai ghi 1 / 0.
// Mỗi câu lệnh kết thúc bằng ";" ở cuối dòng và không có xuống dòng thật bên trong giá trị (đã thoát thành \n),
// nên có thể tách lại từng câu an toàn (splitDump).
import mysql from 'mysql2';

const SqlString = { escape: (v) => mysql.escape(v) };

// bảng của ứng dụng theo thứ tự nạp (bảng được tham chiếu đứng trước)
export const TABLES = ['classes', 'users', 'class_teachers', 'sessions', 'user_docs', 'content', 'audit_log', 'score_events', 'lesson_attempts', 'health_daily', 'lesson_runs', 'lesson_comments', 'meta', 'schema_migrations'];

const pad = (n, w = 2) => String(n).padStart(w, '0');
export function utcText(d) {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}`;
}

// một giá trị -> chữ SQL
export function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (v instanceof Date) return SqlString.escape(utcText(v));
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'bigint') return v.toString();
  if (Buffer.isBuffer(v)) return SqlString.escape(v);
  if (typeof v === 'object') return SqlString.escape(JSON.stringify(v));
  return SqlString.escape(String(v));
}

const ident = (s) => '`' + String(s).replace(/`/g, '``') + '`';

// các câu INSERT cho một bảng (gộp tối đa `batch` dòng / tối đa ~1 MB mỗi câu)
export function* insertStatements(table, columns, rows, { batch = 200, maxBytes = 1 << 20 } = {}) {
  const head = `INSERT INTO ${ident(table)} (${columns.map(ident).join(', ')}) VALUES `;
  let parts = [], size = 0;
  for (const r of rows) {
    const t = '(' + columns.map((c) => sqlValue(r[c])).join(', ') + ')';
    if (parts.length && (parts.length >= batch || size + t.length > maxBytes)) {
      yield head + parts.join(', ') + ';';
      parts = [];
      size = 0;
    }
    parts.push(t);
    size += t.length;
  }
  if (parts.length) yield head + parts.join(', ') + ';';
}

export const DUMP_HEAD = [
  'SET NAMES utf8mb4;',
  "SET time_zone = '+00:00';",
  'SET FOREIGN_KEY_CHECKS = 0;',
  "SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION';",
];
export const DUMP_TAIL = ['SET FOREIGN_KEY_CHECKS = 1;'];

// tách tệp do module này tạo thành từng câu lệnh
export function splitDump(text) {
  const out = [];
  let cur = [];
  for (const line of text.split('\n')) {
    if (!cur.length && (line.startsWith('--') || !line.trim())) continue;
    cur.push(line);
    if (line.trimEnd().endsWith(';')) { out.push(cur.join('\n')); cur = []; }
  }
  if (cur.length && cur.join('').trim()) out.push(cur.join('\n'));
  return out;
}

// Sao lưu toàn bộ một cơ sở dữ liệu MySQL của ứng dụng (cấu trúc + dữ liệu). write(text) nhận từng đoạn.
export async function dumpMysql(db, write, { title = 'Sao lưu RoboNhí' } = {}) {
  write(`-- ${title} — ${new Date().toISOString()}\n-- Nạp lại vào cơ sở dữ liệu trống: mysql -u USER -p TENCSDL < tep.sql\n`);
  for (const s of DUMP_HEAD) write(s + '\n');
  const existing = new Set((await db.query('SHOW TABLES')).rows.map((r) => Object.values(r)[0]));
  for (const t of TABLES.filter((x) => existing.has(x))) {
    const create = Object.values((await db.query(`SHOW CREATE TABLE ${ident(t)}`)).rows[0])[1];
    write(`\n-- ${t}\nDROP TABLE IF EXISTS ${ident(t)};\n${create.replace(/\n/g, ' ')};\n`);
    const cols = (await db.query(`SHOW COLUMNS FROM ${ident(t)}`)).rows.map((c) => c.Field);
    const step = 500;
    for (let off = 0; ; off += step) {
      const rows = (await db.query(`SELECT * FROM ${ident(t)} LIMIT ? OFFSET ?`, [step, off])).rows;
      for (const s of insertStatements(t, cols, rows)) write(s + '\n');
      if (rows.length < step) break;
    }
  }
  for (const s of DUMP_TAIL) write(s + '\n');
}
