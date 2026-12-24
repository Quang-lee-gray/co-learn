// Bộ triển khai VPS (Docker): kiểm tra các tệp cấu hình, và chạy thật các hàm bash của deploy/vps/lib.sh
// (mật khẩu ngẫu nhiên, sửa .env, chuẩn hóa tên miền) + các chốt an toàn của setup.sh — dùng bash nếu máy có (Git Bash trên Windows).
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { test, eq, ok, run } from './lib/assert.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const compose = read('docker-compose.yml');
const shFiles = [...readdirSync(join(root, 'deploy')).filter((f) => f.endsWith('.sh')).map((f) => `deploy/${f}`),
  ...readdirSync(join(root, 'deploy/vps')).filter((f) => f.endsWith('.sh')).map((f) => `deploy/vps/${f}`), 'deploy/vps/mysql/entrypoint.sh'];

// khối của một dịch vụ trong docker-compose.yml (các dòng thụt sâu hơn "  ten:")
function service(name) {
  const lines = compose.split('\n');
  const i = lines.indexOf(`  ${name}:`);
  ok(i >= 0, `docker-compose.yml: thiếu dịch vụ ${name}`);
  const out = [];
  for (let j = i + 1; j < lines.length && !/^ {0,2}\S/.test(lines[j]); j++) out.push(lines[j]);
  return out.join('\n');
}
const imageOf = (block) => (block.match(/^\s+image:\s*(\S+)/m) || [])[1];

// bash thật: Git Bash trên Windows (bash.exe trong System32 là WSL — không dùng), bash của hệ thống trên Linux / macOS
function findBash() {
  if (process.platform === 'win32') {
    const dirs = [process.env.ProgramFiles, process.env.ProgramW6432, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')];
    return dirs.filter(Boolean).map((d) => join(d, 'Git', 'bin', 'bash.exe')).find((p) => existsSync(p)) || null;
  }
  return ['/bin/bash', '/usr/bin/bash', '/usr/local/bin/bash'].find((p) => existsSync(p)) || null;
}
const bash = findBash();
const sh = (script, opts = {}) => spawnSync(bash, ['-c', script], { encoding: 'utf8', ...opts, env: { ...process.env, MSYS_NO_PATHCONV: '1', ...(opts.env || {}) } });

test('MySQL trên VPS: ảnh tự dựng chạy được trên CPU x86-64 đời cũ, sao lưu cùng bản, dữ liệu trên volume riêng (không dùng lại volume PostgreSQL cũ), không mở cổng ra ngoài, root mật khẩu ngẫu nhiên', () => {
  const db = service('db');
  // ảnh mysql:8.x chính thức (Oracle Linux 9) cần x86-64-v2 — VPS "Common KVM processor" không chạy được
  ok(!/^\s+image:\s*mysql:/m.test(compose), 'không dùng ảnh mysql:* chính thức (cần CPU x86-64-v2)');
  eq(imageOf(db), 'robonhi-mysql:8.0', 'ảnh MySQL của dịch vụ db');
  ok(/^\s+build: \.\/deploy\/vps\/mysql$/m.test(db), 'db dựng từ deploy/vps/mysql');
  const backup = service('backup');
  eq(imageOf(backup), imageOf(db), 'mysqldump (dịch vụ backup) phải cùng bản với máy chủ');
  ok(/^\s+build: \.\/deploy\/vps\/mysql$/m.test(backup), 'backup dựng từ cùng thư mục (không phải tải ảnh không có)');
  const mdf = read('deploy/vps/mysql/Dockerfile');
  const base = (/^FROM ubuntu:(\d+)\.04$/m.exec(mdf) || [])[1];
  ok(base && Number(base) >= 24 && Number(base) % 2 === 0, 'nền Ubuntu LTS (xx.04, năm chẵn) >= 24.04: ' + base);
  ok(/mysql-server-core-8\.0/.test(mdf) && /mysql-client-8\.0/.test(mdf), 'gói MySQL 8.0 của Ubuntu (máy chủ + mysqldump / mysqladmin)');
  const ep = read('deploy/vps/mysql/entrypoint.sh');
  ok(/--initialize-insecure/.test(ep) && /ALTER USER 'root'@'localhost' IDENTIFIED BY '\$root_pw'/.test(ep) && /\/dev\/urandom/.test(ep), 'root đặt mật khẩu ngẫu nhiên khi khởi tạo');
  ok(/GRANT ALL PRIVILEGES ON \\`\$MYSQL_DATABASE\\`\.\*/.test(ep), 'tài khoản ứng dụng chỉ có quyền trên cơ sở dữ liệu của nó');
  ok(/--skip-networking/.test(ep), 'khi khởi tạo không nhận kết nối mạng (kiểm tra sức khỏe chưa đạt)');
  ok(/ls -A "\$DATADIR"/.test(ep) && !/\brm\s+-/.test(ep), 'thư mục dữ liệu đã có tệp thì không khởi tạo lại, không bao giờ xóa');
  ok(/\^\[A-Za-z0-9_\]/.test(ep) && /s\/'\/''\/g/.test(ep), 'tên được kiểm tra, mật khẩu được thoát ký tự trước khi đưa vào SQL');
  eq((db.match(/-\s*mysqldata:(\S+)/) || [])[1], '/var/lib/mysql', 'chỗ gắn volume mysqldata');
  ok(!/^\s+-\s*dbdata:/m.test(compose), 'không gắn volume "dbdata" của bản PostgreSQL cũ (MySQL sẽ không đọc được và dữ liệu cũ phải được giữ nguyên)');
  ok(!/^\s+ports:/m.test(db), 'cơ sở dữ liệu không được mở cổng ra ngoài');
  ok(/^\s+test:.*mysqladmin ping/m.test(db) && /\$\$MYSQL_PASSWORD/.test(db), 'db có kiểm tra sức khỏe (biến của container viết $$)');
  ok(/MYSQL_USER: robonhi/.test(db) && /MYSQL_PASSWORD: \$\{DB_PASSWORD:\?/.test(db), 'ứng dụng dùng tài khoản robonhi');
  ok(/utf8mb4_0900_as_ci/.test(db), 'bảng mã utf8mb4, so sánh có phân biệt dấu');
  const bk = read('deploy/vps/backup.sh');
  ok(/mysqldump/.test(bk) && /--single-transaction/.test(bk) && /\.sql\.gz/.test(bk), 'sao lưu bằng mysqldump nhất quán, nén gzip');
  const dep = read('deploy/vps/deploy.sh');
  ok(/postgres\*\) bash deploy\/vps\/pg-to-mysql\.sh/.test(dep), 'deploy.sh chuyển dữ liệu sang MySQL khi VPS còn chạy PostgreSQL của bản cũ');
  ok(/docker compose build --pull app db/.test(dep), 'deploy.sh build cả ảnh MySQL');
});

test('pg-to-mysql.sh: kiểm tra trước khi đổi, sao lưu trước khi chuyển, đối chiếu số dòng, lỗi thì quay về bản cũ, không xóa dữ liệu PostgreSQL', () => {
  const s = read('deploy/vps/pg-to-mysql.sh');
  const at = (re) => { const m = re.exec(s); ok(m, 'thiếu: ' + re); return m.index; };
  const trap = at(/^trap rollback ERR INT TERM$/m);
  ok(at(/\$PREV\/docker-compose\.yml/) < trap && at(/die "Ổ đĩa còn/) < trap, 'kiểm tra mã cũ (.prev) và chỗ trống trước khi đổi bất cứ gì');
  ok(at(/docker compose build --pull app db/) < at(/docker compose stop app$/m), 'build xong (bản cũ vẫn chạy) rồi mới dừng ứng dụng');
  ok(trap < at(/docker compose stop app$/m), 'từ lúc dừng ứng dụng, mọi lỗi đều quay về bản cũ');
  ok(at(/pg_dump -U robonhi -Fc/) < at(/node server\/convert-to-mysql\.mjs/) && at(/node server\/convert-to-mysql\.mjs/) < at(/docker compose stop backup db/), 'sao lưu -> xuất tệp -> rồi mới dừng PostgreSQL');
  ok(at(/MySQL mới không trống/) < at(/my < "\$sql"/), 'chỉ nạp vào MySQL còn trống');
  ok(/"\$pg_counts" != "\$my_counts"/.test(s), 'đối chiếu số dòng từng bảng');
  ok(/docker tag robonhi:truoc-mysql robonhi:latest/.test(s) && /mv "\$PREV" "\$DEST"/.test(s), 'quay lại: ảnh cũ + mã cũ');
  ok(/cd "\$PREV"; else cd "\$DEST"/.test(s) && /image:\\s\*postgres' docker-compose\.yml && docker compose up -d/.test(s), 'quay lại chỉ khởi động từ mã của bản PostgreSQL');
  ok(!/volume rm|down -v|\brm -rf?\b|DROP |TRUNCATE /.test(s), 'không xóa volume / dữ liệu');
  ok(/^set -Eeuo pipefail$/m.test(s), 'lỗi trong hàm cũng kích hoạt quay lại (set -E)');
});

test('ứng dụng: Node LTS còn được hỗ trợ, production + DATABASE_URL MySQL, cổng chỉ mở cho chính VPS, tự khởi động lại, nhật ký có giới hạn', () => {
  const df = read('Dockerfile');
  const froms = [...df.matchAll(/^FROM node:(\d+)-alpine/gm)].map((m) => Number(m[1]));
  eq(froms.length, 2, 'Dockerfile có 2 giai đoạn node:NN-alpine');
  ok(froms[0] === froms[1] && froms[0] >= 24 && froms[0] % 2 === 0, `Node ${froms.join(', ')}: phải là bản LTS (số chẵn) >= 24 — Node 20 hết hỗ trợ từ 04/2026`);
  ok(/^USER node$/m.test(df), 'chạy bằng tài khoản thường');
  ok(/^HEALTHCHECK .*\n.*\/api\/health/m.test(df), 'có HEALTHCHECK /api/health');
  ok(/npm ci --omit=dev/.test(df), 'ảnh chạy chỉ cài thư viện cần khi chạy');
  const app = service('app');
  ok(/NODE_ENV: production/.test(app), 'NODE_ENV=production');
  ok(/DATABASE_URL: mysql:\/\/robonhi:\$\{DB_PASSWORD\}@db:3306\/robonhi/.test(app), 'DATABASE_URL trỏ vào dịch vụ db (MySQL)');
  ok(/-\s*"127\.0\.0\.1:\$\{APP_PORT:-8080\}:8080"/.test(app), 'cổng ứng dụng chỉ mở cho 127.0.0.1');
  ok(/condition: service_healthy/.test(app), 'ứng dụng chờ db sẵn sàng');
  for (const s of ['db', 'app', 'caddy', 'backup']) {
    const b = service(s);
    ok(/restart: unless-stopped/.test(b), `${s}: restart: unless-stopped`);
    ok(/logging: \*logging/.test(b), `${s}: nhật ký có giới hạn`);
  }
  ok(/max-size: "10m"/.test(compose), 'giới hạn nhật ký');
  ok(/^name: laptrinhvui$/m.test(compose), 'tên dự án cố định: laptrinhvui (volume laptrinhvui_mysqldata…)');
  const dep2 = read('deploy/vps/deploy.sh');
  ok(dep2.includes('${PROJECT}_mysqldata') && dep2.includes('compose_project'), 'deploy.sh kiểm tra dữ liệu nằm trên volume <tên dự án>_mysqldata');
  ok(dep2.includes('bash deploy/vps/migrate-project.sh robonhi'), 'deploy.sh chuyển dữ liệu từ tên dự án cũ robonhi trước khi build');
  // chuyển dữ liệu khi đổi tên dự án: sao lưu trước, down KHÔNG kèm -v, chép (cp -a) + đối chiếu, không bao giờ xóa volume cũ
  const mig = read('deploy/vps/migrate-project.sh');
  ok(mig.includes('mysqldump') && mig.includes('gzip -t'), 'migrate-project.sh sao lưu CSDL trước khi chuyển');
  ok(mig.includes('compose -p "$OLD" down --remove-orphans\n') && !/down[^\n]*\s-v\b/.test(mig) && !mig.includes('--volumes'), 'dừng dự án cũ mà không xóa volume');
  ok(mig.includes('cp -a /from/. /to/') && mig.includes('find . | wc -l') && mig.includes('du -s'), 'chép volume và đối chiếu số tệp + dung lượng');
  ok(!mig.includes('volume rm "${OLD}') && !mig.includes('volume rm "$OLD'), 'không bao giờ tự xóa volume cũ');
  ok(mig.includes('vol_exists "${NEW}_mysqldata"'), 'đã có volume mới thì không chép lại (chạy lại an toàn)');
});

test('Caddy: tên miền (https) + dự phòng http://IP dùng chung cấu hình; cấu hình được kiểm tra trước khi khởi động lại', () => {
  const cf = read('deploy/vps/Caddyfile');
  ok(/^\(robonhi\) \{/m.test(cf), 'có phần cấu hình chung (robonhi)');
  eq((cf.match(/^\timport robonhi$/gm) || []).length, 2, 'địa chỉ chính và dự phòng cùng dùng phần chung');
  ok(/^\{\$SITE_ADDRESS\} \{/m.test(cf) && /^http:\/\/\{\$PUBLIC_IP\} \{/m.test(cf), 'địa chỉ chính (tên miền / :80) và dự phòng http://IP');
  ok(/reverse_proxy app:8080/.test(cf) && /max_size 10MB/.test(cf), 'chuyển vào ứng dụng, giới hạn cỡ yêu cầu (lớn hơn giới hạn 8 MB của ứng dụng)');
  const caddy = service('caddy');
  ok(/SITE_ADDRESS: \$\{DOMAIN:-:80\}/.test(caddy) && /PUBLIC_IP: \$\{PUBLIC_IP:-noip\.invalid\}/.test(caddy), 'biến môi trường của Caddy');
  const dep = read('deploy/vps/deploy.sh');
  ok(dep.indexOf('caddy validate') > 0 && dep.indexOf('caddy validate') < dep.indexOf('docker compose up -d --remove-orphans'), 'kiểm tra cấu hình Caddy trước khi khởi động lại');
  ok(/PUBLIC_IP='\$PUBLIC_IP'/.test(read('deploy/upload-to-vps.sh')), 'upload-to-vps.sh truyền địa chỉ IP của VPS cho setup.sh');
});

test('không đưa dữ liệu riêng lên VPS / vào ảnh Docker (data/, .env, khóa chứng chỉ)', () => {
  const di = read('.dockerignore').split(/\r?\n/).map((s) => s.trim());
  for (const x of ['data', '.env', 'node_modules', 'dist', '.git', '.claude']) ok(di.includes(x), `.dockerignore thiếu ${x}`);
  const gi = read('.gitignore').split(/\r?\n/).map((s) => s.trim());
  ok((gi.includes('/data/') || gi.includes('data/')) && gi.includes('.env'), '.gitignore: /data/, .env');
  const up = read('deploy/upload-to-vps.sh');
  for (const x of ['./data', './.env', './node_modules', './.git', './.claude', './dist']) {
    ok(new RegExp(`--exclude=${x.replace(/\./g, '\\.')}(\\s|$)`).test(up), `upload-to-vps.sh phải loại ${x}`);
  }
});

test('kịch bản chạy trên Linux: xuống dòng LF, có shebang; tệp .cmd của Windows: CRLF', () => {
  const sql = readdirSync(join(root, 'server/migrations')).filter((f) => f.endsWith('.sql')).map((f) => `server/migrations/${f}`);
  for (const f of ['Dockerfile', 'docker-compose.yml', 'deploy/vps/Caddyfile', 'deploy/vps/mysql/Dockerfile', ...shFiles, ...sql]) ok(!read(f).includes('\r'), `${f}: có ký tự CR (phải xuống dòng kiểu LF)`);
  for (const f of shFiles.filter((x) => !x.endsWith('/lib.sh'))) ok(read(f).startsWith('#!/'), `${f}: thiếu dòng #!`);
  for (const f of ['chay-thu.cmd', 'trien-khai-vps.cmd']) ok(!/(^|[^\r])\n/.test(read(f)), `${f}: phải xuống dòng kiểu CRLF`);
});

test('bash: cú pháp các kịch bản; lib.sh tạo mật khẩu, sửa .env, chuẩn hóa tên miền', () => {
  if (!bash) { console.log('  (không có bash trên máy này — bỏ qua phần chạy kịch bản)'); return; }
  for (const f of shFiles) {
    const r = spawnSync(bash, ['-n', f], { cwd: root, encoding: 'utf8' });
    eq([f, r.status, r.stderr.trim()], [f, 0, '']);
  }
  const dir = mkdtempSync(join(tmpdir(), 'rn-deploy-'));
  try {
    writeFileSync(join(dir, '.env'), 'DOMAIN=:80\nDB_PASSWORD=\nADMIN_NAME=Quản trị viên\nX=a=b\nDB_PASSWORD=cu\n');
    const r = sh(`set -euo pipefail
. "$LIB"
set_env DB_PASSWORD "$(rand_hex 24)"
set_env ADMIN_PASSWORD "$(rand_word)"
set_env DOMAIN "$(clean_domain 'HTTPS://Hoc.Example.VN/duong-dan')"
echo "W1=$(rand_word)"; echo "W2=$(rand_word)"; echo "H=$(rand_hex 24)"
echo "D80=$(clean_domain ':80')"
for d in 203.0.113.10 'a b.vn' 'x.vn;reboot' 'x.vn$(id)' '-x.vn' 'vn' 'x..vn'; do clean_domain "$d" >/dev/null && echo "NHAN=$d" || true; done
echo "SSLIP=$(clean_domain '160-22-160-187.sslip.io')"
for ip in 160.22.160.187 0.0.0.0 255.255.255.255; do is_ipv4 "$ip" || echo "IPSAI=$ip"; done
for ip in 256.1.1.1 1.2.3 a.b.c.d '1.2.3.4;reboot' ''; do is_ipv4 "$ip" && echo "IPNHAN=$ip" || true; done
echo "NAME=$(envget ADMIN_NAME)"; echo "X=$(envget X)"; echo "NONE=$(envget KHONG_CO)"`, { cwd: dir, env: { LIB: join(root, 'deploy/vps/lib.sh') } });
    eq([r.status, r.stderr], [0, ''], 'chạy lib.sh');
    const out = Object.fromEntries(r.stdout.trim().split(/\r?\n/).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    const word = /^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/;
    ok(word.test(out.W1) && word.test(out.W2) && out.W1 !== out.W2, `mật khẩu dễ gõ, ngẫu nhiên: ${out.W1} ${out.W2}`);
    ok(/^[0-9a-f]{48}$/.test(out.H), `rand_hex 24 -> 48 ký tự hex: ${out.H}`);
    eq(out.D80, ':80');
    eq(out.NHAN, undefined, 'tên miền sai / địa chỉ IP / chuỗi chèn lệnh phải bị từ chối');
    eq(out.SSLIP, '160-22-160-187.sslip.io', 'tên miền miễn phí kiểu sslip.io hợp lệ');
    eq([out.IPSAI, out.IPNHAN], [undefined, undefined], 'nhận đúng địa chỉ IPv4');
    eq([out.NAME, out.X, out.NONE], ['Quản trị viên', 'a=b', '']);
    const env = readFileSync(join(dir, '.env'), 'utf8').split('\n');
    eq(env[0], 'DOMAIN=hoc.example.vn', 'thay đúng dòng DOMAIN');
    eq(env.filter((l) => l.startsWith('DB_PASSWORD=')).length, 1, 'dòng trùng bị bỏ');
    ok(/^DB_PASSWORD=[0-9a-f]{48}$/.test(env[1]), 'DB_PASSWORD mới, giữ vị trí cũ');
    eq(env.slice(2, 4), ['ADMIN_NAME=Quản trị viên', 'X=a=b'], 'giữ nguyên các dòng khác');
    ok(word.test(env[4].replace('ADMIN_PASSWORD=', '')), 'ADMIN_PASSWORD thêm vào cuối');
    eq(readdirSync(dir).sort(), ['.env'], 'không để lại tệp tạm');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('upload-to-vps.sh: chỉ gửi mã nguồn (--list), kiểm tra địa chỉ, VPS chưa nhận khóa thì in khóa công khai để thêm', () => {
  if (!bash) return;
  const r = sh('bash deploy/upload-to-vps.sh --list', { cwd: root, maxBuffer: 64 * 1024 * 1024 });
  eq([r.status, r.stderr.trim()], [0, ''], 'liệt kê tệp sẽ gửi');
  const files = r.stdout.split(/\r?\n/).filter(Boolean);
  for (const f of ['./docker-compose.yml', './Dockerfile', './.env.example', './package-lock.json', './deploy/vps/setup.sh', './deploy/vps/lib.sh', './deploy/vps/pg-to-mysql.sh', './deploy/vps/mysql/Dockerfile', './deploy/vps/mysql/entrypoint.sh',
    './server/migrations/0001_initial.sql', './src/data/levels.json', './public/index.html']) ok(files.includes(f), `phải gửi ${f}`);
  const leaked = files.filter((f) => /^\.\/(data|node_modules|dist|\.git|\.claude|backups)(\/|$)/.test(f) || f === './.env' || /\.log$|\.pem$|\.key$|\/tls\//.test(f));
  eq(leaked, [], 'không được gửi dữ liệu riêng / tệp sinh ra');
  let x = sh("bash deploy/upload-to-vps.sh 'root@x;reboot'", { cwd: root });
  ok(x.status === 1 && /Địa chỉ VPS không hợp lệ/.test(x.stderr), x.stderr);
  x = sh('bash deploy/upload-to-vps.sh root@127.0.0.1 opt', { cwd: root });
  ok(x.status === 1 && /đường dẫn tuyệt đối/.test(x.stderr), x.stderr);
  // VPS không vào được bằng khóa (ở đây: cổng 1 đóng) -> tạo khóa riêng (thư mục tạm), in khóa công khai, dừng
  const dir = mkdtempSync(join(tmpdir(), 'rn-key-'));
  try {
    // chỉ nhập IP (không có "user@") -> đăng nhập bằng root
    x = sh('bash deploy/upload-to-vps.sh 127.0.0.1', { cwd: root, env: { SSH_KEY: join(dir, 'k').replace(/\\/g, '/'), SSH_PORT: '1', DOMAIN: 'Hoc.Example.VN' } });
    const pub = readFileSync(join(dir, 'k.pub'), 'utf8').trim();
    ok(/^ssh-ed25519 \S+ robonhi-deploy$/.test(pub), pub);
    ok(x.status === 1 && x.stderr.includes(pub) && /authorized_keys/.test(x.stderr), `phải in khóa công khai: ${x.status} ${x.stderr}`);
    ok(/root@127\.0\.0\.1/.test(x.stdout + x.stderr), 'chỉ nhập IP thì dùng root@');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('setup.sh: từ chối thư mục cài đặt nguy hiểm / tên miền sai trước khi làm bất cứ việc gì', () => {
  if (!bash) return;
  if (sh('id -u').stdout.trim() === '0') { console.log('  (đang chạy bằng root — bỏ qua để không cài đặt thật)'); return; }
  const setup = (args, env = {}) => sh(`bash deploy/vps/setup.sh ${args}`, { cwd: root, env });
  for (const bad of ['/', '/opt', 'robonhi', '/usr/local/robonhi', '/etc/robonhi', '/tmp/robonhi']) {
    const r = setup(`--install-to '${bad}'`);
    ok(r.status === 1 && /Thư mục cài đặt không hợp lệ|Không cài vào/.test(r.stderr), `--install-to ${bad}: ${r.status} ${r.stderr}`);
  }
  let r = setup("--install-to /opt/robonhi", { DOMAIN: 'x.vn;reboot' });
  ok(r.status === 1 && /Tên miền không hợp lệ/.test(r.stderr), `tên miền sai: ${r.stderr}`);
  r = setup('--install-to /opt/robonhi', { DOMAIN: 'hoc.example.vn' });
  ok(r.status === 1 && /Cần chạy bằng root/.test(r.stderr), `không phải root: ${r.stderr}`);
  r = setup('--khong-co');
  ok(r.status === 1 && /Tham số không hiểu/.test(r.stderr), r.stderr);
});

await run('Bộ triển khai VPS');
