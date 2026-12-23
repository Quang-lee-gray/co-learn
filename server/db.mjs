// Kết nối cơ sở dữ liệu MySQL 8 (thư viện mysql2). Chuỗi kết nối: DATABASE_URL = mysql://user:matkhau@may:3306/tencsdl
// Giao diện dùng chung cho toàn bộ máy chủ: query(sql, params) -> { rows, insertId, affectedRows }, exec(sql), tx(fn), close().
// Câu lệnh viết bằng cú pháp MySQL, tham số là dấu ? (mảng trong tham số được mở thành danh sách: "id IN (?)").
//
// Quy ước dữ liệu:
// - Thời gian: cột DATETIME(3) theo giờ UTC — mỗi kết nối đặt time_zone = '+00:00', thư viện đọc / ghi Date theo UTC.
// - Cột BOOLEAN (TINYINT(1)) đọc ra true / false; cột JSON đọc ra đối tượng; tổng / trung bình đọc ra số.
//
// Toàn vẹn dữ liệu:
// - tx(fn): mọi thao tác ghi nhiều bước chạy trong một giao dịch (lỗi ở bước nào cũng hủy toàn bộ).
//   Lỗi tạm thời (mất kết nối, máy chủ MySQL khởi động lại, khóa chết, chờ khóa quá lâu) thì chạy lại cả giao dịch vài lần
//   — an toàn vì giao dịch lỗi đã bị hủy hết; hàm fn chỉ được đọc / ghi CSDL, không làm việc gì bên ngoài.
// - query(): câu lệnh chỉ đọc cũng được thử lại khi lỗi kết nối; câu lệnh ghi lẻ thì không (không biết đã ghi hay chưa).
// - Lưu ý MySQL: lệnh đổi cấu trúc (CREATE / ALTER TABLE) tự kết thúc giao dịch — migration phải chạy lại được (IF NOT EXISTS).
import mysql from 'mysql2/promise';

const TRANSIENT_CODES = new Set([
  'ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT', 'ER_CON_COUNT_ERROR', 'ER_SERVER_SHUTDOWN', 'ER_SERVER_OFFLINE_MODE',
  'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_SEQUENCE_TIMEOUT', 'ER_CLIENT_INTERACTION_TIMEOUT',
  'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'EAI_AGAIN',
]);

export function isTransientDbError(e) {
  if (!e) return false;
  if (TRANSIENT_CODES.has(e.code)) return true;
  return /connection (is )?(lost|closed)|closed state|Connection terminated|connect ETIMEDOUT|Pool is closed/i.test(String(e.message || ''));
}

// trùng khóa duy nhất (tên đăng nhập, tên lớp...) — máy chủ trả 409
export const isDuplicateError = (e) => !!e && (e.code === 'ER_DUP_ENTRY' || e.errno === 1062);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// chạy fn, thử lại khi gặp lỗi tạm thời (chờ tăng dần: ~0,15 s, 0,3 s, 0,6 s...)
export async function withRetry(fn, { retries = 3, base = 150, onRetry } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt >= retries || !isTransientDbError(e)) throw e;
      if (onRetry) onRetry(e, attempt + 1);
      await wait(base * 2 ** attempt + Math.random() * base);
    }
  }
}

const isReadOnly = (sql) => /^\s*(SELECT|WITH|SHOW)\b/i.test(sql) && !/\b(INSERT|UPDATE|DELETE|FOR\s+UPDATE|FOR\s+SHARE|GET_LOCK)\b/i.test(sql);

// cột TINYINT(1) (BOOLEAN) -> true / false (giữ null); cột DATE (ngày, không có giờ) -> chuỗi 'YYYY-MM-DD' (không lệch múi giờ)
function typeCast(field, next) {
  if (field.type === 'TINY' && field.length === 1) {
    const v = field.string();
    return v === null ? null : v === '1';
  }
  if (field.type === 'DATE') return field.string();
  return next();
}

// Đọc chuỗi kết nối mysql://user:matkhau@may:cong/tencsdl[?ssl=true | ?sslmode=require | verify-full]
export function mysqlOptions(url, env = process.env) {
  let u;
  try { u = new URL(url); } catch (_) { throw new Error('DATABASE_URL không hợp lệ (cần dạng mysql://user:matkhau@may:3306/tencsdl)'); }
  if (u.protocol !== 'mysql:' && u.protocol !== 'mysqlx:') throw new Error(`DATABASE_URL phải bắt đầu bằng mysql:// (đang là ${u.protocol}//)`);
  const mode = u.searchParams.get('sslmode') || (u.searchParams.get('ssl') === 'true' || env.DATABASE_SSL === '1' ? 'require' : null);
  let ssl;
  if (mode === 'verify-full' || mode === 'verify-ca') ssl = {};
  else if (mode && mode !== 'disable') ssl = { rejectUnauthorized: false };
  return {
    host: decodeURIComponent(u.hostname || '127.0.0.1'),
    port: Number(u.port) || 3306,
    user: decodeURIComponent(u.username || 'root'),
    password: decodeURIComponent(u.password || ''),
    database: decodeURIComponent(u.pathname.replace(/^\//, '')) || 'robonhi',
    ssl,
    charset: 'utf8mb4',
    timezone: 'Z',
    decimalNumbers: true,
    supportBigNumbers: true,
    typeCast,
    connectTimeout: 10_000,
    waitForConnections: true,
    connectionLimit: Math.max(1, Number(env.DATABASE_POOL) || 10),
    maxIdle: 4,
    idleTimeout: 60_000,
    enableKeepAlive: true,
  };
}

// tách nội dung một file .sql thành từng câu lệnh (bỏ chú thích "-- ...", giữ dấu ; nằm trong chuỗi)
export function splitSql(text) {
  const out = [];
  let cur = '', quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && quote !== '`') { cur += text[++i] || ''; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '-' && text[i + 1] === '-' && (i === 0 || /\s/.test(text[i - 1]))) {
      while (i < text.length && text[i] !== '\n') i++;
      cur += '\n';
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; cur += ch; continue; }
    if (ch === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const result = ([res]) => (Array.isArray(res)
  ? { rows: res, insertId: 0, affectedRows: 0 }
  : { rows: [], insertId: Number(res.insertId) || 0, affectedRows: Number(res.affectedRows) || 0 });

// openDatabase({ url }) — kết nối tới cơ sở dữ liệu có sẵn.
// openDatabase({ memory: true }) — cơ sở dữ liệu tạm cho kiểm thử: tạo mới (robonhi_t_...) trên máy MySQL của
// TEST_DATABASE_URL, xóa khi close(); các CSDL tạm bị bỏ quên quá 2 giờ được dọn lần sau.
export async function openDatabase({ url, memory, log = console } = {}) {
  if (memory) return openTemporary(log);
  if (!url) throw new Error('Chưa có DATABASE_URL (mysql://user:matkhau@may:3306/tencsdl)');
  return openMysql(mysqlOptions(url), log);
}

async function openTemporary(log) {
  const base = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!base) throw new Error('Kiểm thử cần TEST_DATABASE_URL (MySQL) — xem tests/lib/mysqlenv.mjs');
  const opts = mysqlOptions(base);
  const admin = await mysql.createConnection({ ...opts, database: undefined });
  try {
    const now = Date.now();
    for (const r of (await admin.query("SHOW DATABASES LIKE 'robonhi\\_t\\_%'"))[0]) {
      const name = Object.values(r)[0];
      const born = parseInt(String(name).split('_')[2], 36);
      if (born && now - born > 2 * 3600_000) await admin.query(`DROP DATABASE IF EXISTS \`${name}\``).catch(() => {});
    }
    const name = `robonhi_t_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci`);
    const db = await openMysql({ ...opts, database: name, connectionLimit: Math.max(2, opts.connectionLimit) }, log);
    const close = db.close;
    db.kind = 'memory';
    db.database = name;
    db.close = async () => {
      await close();
      const c = await mysql.createConnection({ ...opts, database: undefined });
      try { await c.query(`DROP DATABASE IF EXISTS \`${name}\``); } finally { await c.end(); }
    };
    return db;
  } finally {
    await admin.end();
  }
}

async function openMysql(opts, log) {
  const pool = mysql.createPool(opts);
  const statementMs = Math.max(1000, Number(process.env.DATABASE_STATEMENT_TIMEOUT) || 30_000);
  // mỗi kết nối mới: giờ UTC, giới hạn thời gian câu SELECT (chế độ chặt STRICT_TRANS_TABLES là mặc định của MySQL 8)
  pool.pool.on('connection', (conn) => {
    conn.query(`SET time_zone = '+00:00', SESSION max_execution_time = ${statementMs}`);
  });
  pool.on('error', (e) => log.error('[CSDL] kết nối lỗi:', e.message));
  // MySQL có thể chưa sẵn sàng ngay (vừa khởi động cùng ứng dụng): chờ tối đa ~40 giây
  await withRetry(() => pool.query('SELECT 1'), {
    retries: 8, base: 300,
    onRetry: (e, n) => log.warn(`[CSDL] chưa kết nối được MySQL (${e.code || e.message}) — thử lại lần ${n}...`),
  });
  const onRetry = (e, n) => log.warn(`[CSDL] lỗi tạm thời (${e.code || e.message}) — chạy lại lần ${n}`);
  const runAll = async (conn, text) => { for (const s of splitSql(text)) await conn.query(s); };
  return {
    kind: 'mysql',
    database: opts.database,
    query: async (sql, params) => result(isReadOnly(sql) ? await withRetry(() => pool.query(sql, params), { onRetry }) : await pool.query(sql, params)),
    exec: async (text) => {
      const conn = await pool.getConnection();
      try { await runAll(conn, text); } finally { conn.release(); }
    },
    tx: (fn) => withRetry(async () => {
      const conn = await pool.getConnection();
      let broken = false;
      try {
        await conn.beginTransaction();
        const out = await fn({
          query: async (s, p) => result(await conn.query(s, p)),
          exec: (text) => runAll(conn, text),
        });
        await conn.commit();
        return out;
      } catch (e) {
        try { await conn.rollback(); } catch (_) { broken = true; }
        throw e;
      } finally {
        // kết nối hỏng thì bỏ hẳn, không trả lại cho pool
        if (broken) conn.destroy(); else conn.release();
      }
    }, { onRetry }),
    close: () => pool.end(),
  };
}
