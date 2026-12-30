// Tiện ích chạy ứng dụng trong trình duyệt thật (Edge/Chrome cài sẵn) để kiểm thử đầu-cuối,
// với máy chủ thật (cơ sở dữ liệu MySQL tạm, xóa sau khi chạy xong). Mỗi bài kiểm thử dùng tài khoản riêng.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { startTestServer, Client } from './server.mjs';

export const distDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist');
export const ADMIN = { username: 'quantri', password: 'matkhau-quantri', name: 'Cô Quản Trị' };
export const PASSWORD = 'matkhau1';

// Môi trường dùng chung của một lần chạy: máy chủ, phiên admin, lớp thử
export const ENV = { base: '', url: '', admin: null, classId: null, s: null };

export async function startServer() {
  const s = await startTestServer({ distDir, admin: { username: ADMIN.username, password: ADMIN.password, name: ADMIN.name } });
  const admin = new Client(s.base);
  await admin.login(ADMIN.username, ADMIN.password);
  // lớp thử được bật "mở hết bài" (bài khóa theo lớp có kiểm thử riêng)
  const cls = (await admin.must('POST', '/classes', { name: 'Lớp thử', level: 1, unlockAll: true })).class;
  Object.assign(ENV, { base: s.base, url: s.url, admin, classId: cls.id, s });
  return { server: { close: () => s.close() }, url: s.url, env: ENV };
}

let seq = 0;
const uname = (p) => `${p}${Date.now().toString(36)}${(++seq).toString(36)}`;

// Gửi tiến độ ban đầu (đã xem hướng dẫn 5 bước, lần trước đang ở đâu) cho một tài khoản
async function seedProgress(client, level, seed, tour) {
  if (!seed && !tour) return;
  await client.must('POST', '/data/sync', { ops: [{ t: 'progress', level, data: { version: 1, xp: 0, lessons: {}, badges: {}, last: seed || null, flags: tour ? { tour: true } : {}, updatedAt: 1 } }] });
}

// Học sinh mới (mặc định: lớp thử, Level 1, đã xem hướng dẫn, lần trước ở "Sân tự do")
export async function newStudent({ name = 'Bạn Test', level = 1, classId = ENV.classId, seed = { view: 'project', id: null }, tour = true, username } = {}) {
  const r = await ENV.admin.must('POST', '/users', { role: 'student', displayName: name, username: username || uname('hs'), password: PASSWORD, classId, level });
  const c = new Client(ENV.base);
  await c.login(r.user.username, PASSWORD);
  await seedProgress(c, level, seed, tour);
  return { user: r.user, password: PASSWORD, cookie: c.cookie, client: c };
}

// Giáo viên / admin mới (đã đổi mật khẩu lần đầu)
export async function newStaff({ role = 'teacher', name = role === 'admin' ? 'Admin Thử' : 'Cô Giáo Thử', classIds = [ENV.classId], seed = { view: 'home', id: null }, tour = true } = {}) {
  const r = await ENV.admin.must('POST', '/users', { role, displayName: name, username: uname(role === 'admin' ? 'ad' : 'gv'), password: 'tam-thoi-123', classIds });
  const c = new Client(ENV.base);
  await c.login(r.user.username, 'tam-thoi-123');
  await c.must('POST', '/me/password', { current: 'tam-thoi-123', next: PASSWORD + '-gv' });
  await seedProgress(c, 0, seed, tour);
  return { user: r.user, password: PASSWORD + '-gv', cookie: c.cookie, client: c };
}

// Đăng nhập lại tài khoản đã có (phiên mới — như mở trên một máy khác)
export async function relogin(acc) {
  const c = new Client(ENV.base);
  await c.login(acc.user.username, acc.password);
  return { ...acc, cookie: c.cookie, client: c };
}

export async function launch() {
  const candidates = [
    { channel: 'msedge' },
    { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' },
    { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
  ];
  let lastErr;
  for (const c of candidates) {
    if (c.executablePath && !existsSync(c.executablePath)) continue;
    // micro giả lập (kiểm thử ghi âm ở sân khấu Level 2)
    try { return await chromium.launch({ headless: true, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], ...c }); } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

// Ghi lại mọi lỗi console / lỗi trang (bỏ qua mã 4xx của API — vd cố ý nhập sai mật khẩu)
export function watchProblems(page, problems = []) {
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    // cảnh báo này sinh ra do chính bài test đọc điểm ảnh bằng getImageData, không phải do ứng dụng
    if (/willReadFrequently/.test(m.text())) return;
    const loc = m.location && m.location();
    if (/status of 4\d\d/.test(m.text()) && loc && /\/api\//.test(loc.url || '')) return;
    problems.push(`[console.${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => {
    // trang đóng / tải lại khi còn yêu cầu gửi dở (đồng bộ nền) không phải lỗi
    if (/\/api\//.test(r.url()) && /ERR_ABORTED/.test((r.failure() && r.failure().errorText) || '')) return;
    problems.push(`[requestfailed] ${r.url()} ${r.failure() && r.failure().errorText}`);
  });
  return problems;
}

// Đăng nhập sẵn bằng cookie của tài khoản (như đã đăng nhập trên máy này)
export async function signIn(context, url, account) {
  const token = account.cookie.slice(account.cookie.indexOf('=') + 1);
  await context.addCookies([{ name: 'rn_sid', value: token, url }]);
}

// Mở trang. Mặc định: một học sinh mới đã đăng nhập, lần trước đang ở "Sân tự do" (mở thẳng khu lập trình).
// opts.fresh: chưa đăng nhập (màn đăng nhập). opts.account: dùng tài khoản có sẵn. opts.seed / level / name: học sinh mới.
export async function openApp(browser, url, viewport = { width: 1366, height: 768 }, opts = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: opts.dpr || 1, colorScheme: opts.colorScheme || 'light', hasTouch: !!opts.touch, ...(opts.ua ? { userAgent: opts.ua, isMobile: true } : {}) });
  if (opts.mic && /^https?:/.test(url)) await context.grantPermissions(['microphone'], { origin: new URL(url).origin });
  // Góc sức khỏe: các bài kiểm thử khác không muốn lời nhắc / câu hỏi đầu buổi tự bật lên (opts.health: giữ nguyên như thật)
  if (!opts.health) await context.addInitScript(() => { try { localStorage.setItem('rn.e2e.quietHealth', '1'); } catch (_) { /* trang trống */ } });
  // Hiệu ứng thời tiết / dịp lễ (2.21.0-beta.19): các bài khác tắt cho ổn định (opts.fx: bật như thật, máy ở Hà Nội)
  if (!opts.fx) await context.addInitScript(() => { try { localStorage.setItem('rn.fxOn', '0'); } catch (_) { /* trang trống */ } });
  else if (/^https?:/.test(url)) { await context.grantPermissions(['geolocation'], { origin: new URL(url).origin }); await context.setGeolocation({ latitude: 21.0368, longitude: 105.8342 }); }
  // mức đồ hoạ: trình duyệt chạy test vẽ bằng phần mềm nên "Tự động" sẽ chọn Thấp -> các bài khác đặt cố định mức Cao (như máy thật);
  // bài test riêng (opts.lite) để Tự động
  if (!opts.lite) await context.addInitScript(() => { try { localStorage.setItem('rn.gfx', 'high'); } catch (_) { /* trang trống */ } });
  // opts.init: đoạn chạy trước mọi script của trang (ví dụ giả máy không có WebGL)
  if (opts.init) await context.addInitScript(opts.init);
  const page = await context.newPage();
  const problems = watchProblems(page);
  let account = null;
  if (!opts.fresh && /^https?:/.test(url)) {
    account = opts.account || await newStudent({ seed: opts.seed === undefined ? { view: 'project', id: null } : opts.seed, level: opts.level, name: opts.name });
    await signIn(context, url, account);
  }
  await page.goto(url);
  await page.waitForSelector('body.ready', { timeout: 20000 });
  return { context, page, problems, account };
}
