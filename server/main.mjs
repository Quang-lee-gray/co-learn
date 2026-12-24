// Máy chủ Cố Learn (trước đây RoboNhí) — phục vụ ứng dụng và lưu tài khoản, tiến độ học sinh.
// Dùng: node server/main.mjs [--port 8080] [--https-port 8443] [--open] [--data <thư mục dữ liệu>]
// Biến môi trường: xem .env.example và DEPLOY.md. Quan trọng nhất là CƠ SỞ DỮ LIỆU MySQL:
//   DATABASE_URL = mysql://user:matkhau@may:3306/tencsdl (máy ở trung tâm: không đặt thì đọc data/mysql.env, rồi tới
//   mặc định mysql://root@127.0.0.1:3306/robonhi). Khi NODE_ENV=production mà thiếu, máy chủ từ chối chạy (server/config.mjs).
import { createServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { exec } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';
import { ensureTls } from './tls.mjs';
import { loadConfig, storageLabel, ConfigError } from './config.mjs';
import { backupDatabase } from './backup.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const argv = process.argv.slice(2);
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const distDir = join(root, 'dist');

let cfg;
try {
  cfg = loadConfig({ env, argv, appRoot: root });
} catch (e) {
  if (e instanceof ConfigError) { console.error(`\n[CẤU HÌNH] ${e.message}\n`); process.exit(1); }
  throw e;
}
for (const w of cfg.warnings) console.warn(`[!] ${w}`);

let httpsServer = null;

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd);
}

function lanAddresses() {
  const out = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

let app = null;
let closing = false;
const server = createServer((req, res) => {
  if (app && !closing) { app.handler(req, res); return; }
  res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '2' });
  res.end(closing ? 'Máy chủ đang tắt, hãy thử lại sau ít giây.' : 'Máy chủ đang khởi động, hãy tải lại trang sau vài giây.');
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\nCổng ${cfg.port} đang bận — có thể ứng dụng đã chạy ở một cửa sổ khác.`);
    if (argv.includes('--open')) openBrowser(`http://localhost:${cfg.port}/`);
  } else {
    console.error('Không mở được máy chủ:', e.message);
  }
  process.exit(1);
});

server.listen(cfg.port, cfg.host, async () => {
  try {
    if (!existsSync(join(distDir, 'index.html'))) console.warn('[!] Chưa có bản đóng gói trong dist/ — hãy chạy: npm run build');
    const db = await openDatabase({ url: cfg.databaseUrl });
    app = await createApp({
      db,
      distDir,
      config: {
        version: pkg.version,
        trustProxy: cfg.trustProxy,
        secureCookies: cfg.secureCookies,
        ...(cfg.weatherFetch === null ? { weatherFetch: null } : {}),
        setupCode: env.SETUP_CODE,
        adminUsername: env.ADMIN_USERNAME,
        adminPassword: env.ADMIN_PASSWORD,
        adminName: env.ADMIN_NAME,
        adminResetPassword: env.ADMIN_RESET_PASSWORD,
      },
      // có thư mục phụ: sao lưu toàn bộ (.sql.gz) trước khi nâng cấp cấu trúc; sao lưu lỗi thì KHÔNG nâng cấp
      beforeMigrate: cfg.backupDir ? async ({ from, to }) => {
        const file = await backupDatabase(db, cfg.backupDir, `truoc-migration-${from}-${to}`);
        console.log(`[CSDL] Đã sao lưu dữ liệu trước khi nâng cấp: ${file}`);
      } : null,
    });
    const local = `http://localhost:${cfg.port}/`;
    const ips = lanAddresses();
    let tls = null;
    if (cfg.httpsPort) {
      try {
        tls = ensureTls(cfg.tlsDir, { ips });
        httpsServer = createHttpsServer({ key: tls.key, cert: tls.cert }, (req, res) => {
          if (closing) { res.writeHead(503, { 'Retry-After': '2' }); res.end(); return; }
          app.handler(req, res);
        });
        await new Promise((res, rej) => { httpsServer.once('error', rej); httpsServer.listen(cfg.httpsPort, cfg.host, res); });
        app.ctx.config.caCert = tls.caCert;
        app.ctx.config.httpsPort = cfg.httpsPort;
      } catch (e) {
        console.warn(`[!] Không mở được cổng https ${cfg.httpsPort}: ${e.message || e} — ghi âm ở máy học sinh sẽ không dùng được.`);
        httpsServer = null;
        tls = null;
      }
    }
    const lines = [
      '',
      '============================================================',
      ` Cố Learn ${pkg.version} — máy chủ đã chạy${cfg.production ? ' (production)' : ''}`,
      `   Trên máy này:        ${local}`,
      ...ips.map((ip) => `   Máy khác cùng mạng:  http://${ip}:${cfg.port}/`),
      ...(tls ? [
        ...ips.filter((ip) => tls.ips.includes(ip)).map((ip) => `   Có ghi âm (https):   https://${ip}:${cfg.httpsPort}/`),
        `   Chứng chỉ để cài:    http://${ips[0] || 'localhost'}:${cfg.port}/chung-chi-robonhi.crt  (xem HUONG-DAN-TRIEN-KHAI.md)`,
      ] : []),
      `   Dữ liệu:             ${storageLabel(cfg)}`,
    ];
    if (app.ctx.passwordReset) lines.push(`   Đã đặt lại mật khẩu cho "${app.ctx.passwordReset}" (ADMIN_RESET_PASSWORD). Hãy xóa biến này sau khi đăng nhập.`);
    if (app.ctx.bootstrapped) lines.push(`   Đã tạo tài khoản quản trị "${app.ctx.bootstrapped}" từ biến môi trường.`);
    if (app.ctx.setupCode) {
      lines.push('', `   LẦN ĐẦU SỬ DỤNG — MÃ THIẾT LẬP:  ${app.ctx.setupCode}`,
        '   Mở trang trên, nhập mã này để tạo tài khoản quản trị (admin).');
    }
    lines.push('', '   Đóng cửa sổ này (hoặc bấm Ctrl+C) để tắt máy chủ.', '============================================================', '');
    console.log(lines.join('\n'));
    if (argv.includes('--open')) openBrowser(local);
  } catch (e) {
    console.error('\nKhông khởi động được máy chủ:', e && e.message ? e.message : e);
    if (e && ['ER_ACCESS_DENIED_ERROR', 'ECONNREFUSED', 'ER_BAD_DB_ERROR', 'ER_DBACCESS_DENIED_ERROR'].includes(e.code)) {
      console.error('Kiểm tra MySQL đã chạy và DATABASE_URL đúng tài khoản / mật khẩu / tên cơ sở dữ liệu (xem DEPLOY.md).');
    }
    process.exit(1);
  }
});

// Tắt êm: ngừng nhận yêu cầu mới, chờ các yêu cầu đang xử lý (tối đa 10 giây) rồi mới đóng cơ sở dữ liệu,
// để không cắt ngang một giao dịch đang ghi.
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  try { if (app && app.closeStreams) app.closeStreams(); } catch (_) { /* bỏ qua */ }
  const done = (srv) => new Promise((r) => { if (!srv || !srv.listening) { r(); return; } srv.close(() => r()); if (srv.closeIdleConnections) srv.closeIdleConnections(); });
  await Promise.race([Promise.all([done(server), done(httpsServer)]), new Promise((r) => setTimeout(r, 10_000))]);
  try { if (app) await app.close(); } catch (e) { console.error('[!] Lỗi khi đóng cơ sở dữ liệu:', e.message); }
  process.exit(code);
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(sig, () => shutdown(0));
process.on('unhandledRejection', (e) => console.error('[!] Lỗi chưa được xử lý:', e));
process.on('uncaughtException', (e) => {
  // trạng thái không còn tin được: ghi lỗi, tắt êm; Docker / dịch vụ sẽ tự chạy lại máy chủ
  console.error('[!] Lỗi nghiêm trọng, máy chủ sẽ khởi động lại:', e);
  shutdown(1);
});
