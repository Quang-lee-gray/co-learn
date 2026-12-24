// Cấu hình máy chủ đọc từ biến môi trường / tham số dòng lệnh — đặc biệt là NƠI LƯU DỮ LIỆU BỀN VỮNG.
//
// Dữ liệu quan trọng (tài khoản, tiến độ, dự án, ảnh / âm thanh học sinh tải lên, bài giáo viên soạn) đều nằm trong
// cơ sở dữ liệu MySQL — không có file tải lên nào ghi riêng ra ổ đĩa.
//   DATABASE_URL — chuỗi kết nối MySQL: mysql://user:matkhau@may:3306/tencsdl
//     Máy ở trung tâm: không đặt thì đọc DATA_DIR/mysql.env (dòng DATABASE_URL=...), không có tệp đó thì dùng mặc định
//     mysql://root@127.0.0.1:3306/robonhi. Khi chạy production (NODE_ENV=production) hoặc trên nền tảng có ổ đĩa tạm
//     (Render, Heroku, Cloud Run, Railway, Fly...) thì BẮT BUỘC đặt DATABASE_URL — máy chủ từ chối khởi động nếu thiếu.
//   DATA_DIR — thư mục phụ: chứng chỉ https trong mạng nội bộ, bản sao lưu trước khi nâng cấp cấu trúc, mysql.env.
//     Phải nằm trên ổ lưu trữ bền vững (không phải thư mục tạm).
import { tmpdir } from 'node:os';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, relative, isAbsolute } from 'node:path';

export const DEFAULT_DATABASE_URL = 'mysql://root@127.0.0.1:3306/robonhi';

// biến môi trường cho biết đang chạy trên nền tảng có ổ đĩa tạm (mất khi triển khai lại)
const EPHEMERAL_PLATFORMS = [
  ['RENDER', 'Render'], ['DYNO', 'Heroku'], ['K_SERVICE', 'Google Cloud Run'], ['RAILWAY_ENVIRONMENT', 'Railway'],
  ['FLY_APP_NAME', 'Fly.io'], ['VERCEL', 'Vercel'], ['KOYEB_SERVICE_NAME', 'Koyeb'],
];

export class ConfigError extends Error {}

const inside = (dir, parent) => {
  const rel = relative(resolve(parent), resolve(dir));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

function argOf(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

// DATABASE_URL trong tệp DATA_DIR/mysql.env (nếu có)
export function readMysqlEnv(dataDir) {
  const file = dataDir && join(dataDir, 'mysql.env');
  if (!file || !existsSync(file)) return null;
  const m = /^\s*DATABASE_URL\s*=\s*(\S+)\s*$/m.exec(readFileSync(file, 'utf8'));
  return m ? m[1] : null;
}

// appRoot: thư mục ứng dụng (thư mục cha của server/). Trả về cấu hình đã kiểm tra; lỗi cấu hình -> ConfigError.
export function loadConfig({ env = process.env, argv = [], appRoot, tempDir = tmpdir() } = {}) {
  const production = env.NODE_ENV === 'production';
  const platform = (EPHEMERAL_PLATFORMS.find(([k]) => env[k]) || [])[1] || null;
  const dataArg = argOf(argv, '--data') || (env.DATA_DIR || '').trim() || null;
  const warnings = [];
  const cfg = {
    production,
    platform,
    port: Number(argOf(argv, '--port') || env.PORT || 8080),
    host: argOf(argv, '--host') || env.HOST || '0.0.0.0',
    databaseUrl: (env.DATABASE_URL || '').trim() || null,
    databaseSource: 'env',
    dataDir: null,          // thư mục phụ (null: không có)
    dataDirExplicit: !!dataArg,
    storage: 'mysql',
    warnings,
  };
  if (!Number.isInteger(cfg.port) || cfg.port < 1 || cfg.port > 65535) throw new ConfigError(`PORT không hợp lệ: ${env.PORT}`);

  if (dataArg) cfg.dataDir = resolve(dataArg);
  else if (!production && !platform && appRoot) cfg.dataDir = join(appRoot, 'data');   // máy ở trung tâm: data/ cạnh ứng dụng

  if (!cfg.databaseUrl) {
    if (production || platform) {
      throw new ConfigError(
        'Chưa cấu hình cơ sở dữ liệu. Khi chạy production'
        + (platform ? ` (đang chạy trên ${platform})` : '')
        + ' hãy đặt DATABASE_URL = mysql://user:matkhau@may:3306/tencsdl (MySQL có dữ liệu lưu trên ổ bền vững).',
      );
    }
    const fromFile = readMysqlEnv(cfg.dataDir);
    cfg.databaseUrl = fromFile || DEFAULT_DATABASE_URL;
    cfg.databaseSource = fromFile ? 'file' : 'default';
    if (!fromFile) warnings.push(`Chưa đặt DATABASE_URL: dùng MySQL mặc định ${DEFAULT_DATABASE_URL} (đặt DATABASE_URL hoặc tạo ${join(cfg.dataDir || 'data', 'mysql.env')}).`);
  }
  if (!/^mysqlx?:\/\//i.test(cfg.databaseUrl)) throw new ConfigError('DATABASE_URL phải là chuỗi kết nối MySQL: mysql://user:matkhau@may:3306/tencsdl');

  if (cfg.dataDir && inside(cfg.dataDir, tempDir) && env.ALLOW_EPHEMERAL_DATA !== '1') {
    throw new ConfigError(`DATA_DIR (${cfg.dataDir}) nằm trong thư mục tạm của hệ thống — chứng chỉ, bản sao lưu sẽ mất khi khởi động lại. Hãy chọn thư mục khác.`);
  }

  // https trong mạng nội bộ (để ghi âm ở máy học sinh): cần thư mục bền vững cho chứng chỉ; trên đám mây / sau proxy thì tắt
  const httpsPort = Number(argOf(argv, '--https-port') ?? env.HTTPS_PORT ?? 8443);
  cfg.httpsPort = httpsPort > 0 && httpsPort !== cfg.port && !platform && cfg.dataDir ? httpsPort : 0;
  cfg.tlsDir = cfg.httpsPort && cfg.dataDir ? join(cfg.dataDir, 'tls') : null;
  cfg.backupDir = cfg.dataDir ? join(cfg.dataDir, 'backups') : null;
  cfg.trustProxy = env.TRUST_PROXY === '1' || !!platform;
  cfg.secureCookies = ['auto', 'always', 'never'].includes(env.COOKIE_SECURE) ? env.COOKIE_SECURE : 'auto';
  // WEATHER=off: máy chủ không gọi ra Open-Meteo (trung tâm không có Internet) — giao diện vẫn có hiệu ứng mùa / lễ
  if (env.WEATHER === 'off') cfg.weatherFetch = null;
  return cfg;
}

// chuỗi kết nối đã che mật khẩu (để in ra màn hình / nhật ký)
export function maskUrl(url) {
  try {
    const u = new URL(url);
    if (u.password) u.password = '***';
    return u.toString();
  } catch (_) { return 'mysql://…'; }
}

// mô tả ngắn nơi lưu dữ liệu (in khi khởi động)
export function storageLabel(cfg) {
  const from = cfg.databaseSource === 'file' ? ` (từ ${join(cfg.dataDir, 'mysql.env')})` : cfg.databaseSource === 'default' ? ' (mặc định)' : '';
  return `MySQL ${maskUrl(cfg.databaseUrl)}${from}`;
}
