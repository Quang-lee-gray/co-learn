// Kiểm thử máy chủ: đăng nhập, phân quyền (kiểm tra ở máy chủ), quản lý tài khoản / lớp, tạo hàng loạt,
// nhật ký, đồng bộ dữ liệu học sinh theo level, nội dung giáo viên soạn, báo cáo, file tĩnh, cơ sở dữ liệu MySQL
// (migration, sao lưu, chuyển dữ liệu từ bản PostgreSQL cũ). Cần MySQL — xem tests/lib/mysqlenv.mjs.
import { mkdtempSync, writeFileSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { test, eq, ok, run } from './lib/assert.mjs';
import { startTestServer, Client } from './lib/server.mjs';
import { suggestUsername, uniqueUsername, parseLevel, passwordProblem, usernameProblem, levelLabel } from '../src/accounts/rules.js';
import { mergeProgress, emptyProgress, xpOf } from '../src/lessons/progress.js';
import { attemptEvents } from '../server/api/data.mjs';
import { RateLimiter, generatePassword, hashPassword, verifyPassword, setHashCost } from '../server/security.mjs';
import { openDatabase } from '../server/db.mjs';
import { migrate, SCHEMA_VERSION, listMigrations } from '../server/schema.mjs';
import { loadConfig, ConfigError, storageLabel, DEFAULT_DATABASE_URL } from '../server/config.mjs';
import { backupDatabase } from '../server/backup.mjs';
import { splitDump } from '../server/sqldump.mjs';
import { isTransientDbError, isDuplicateError, withRetry, mysqlOptions, splitSql } from '../server/db.mjs';
import { monthOf, monthRange } from '../server/api/scores.mjs';
import { createApp } from '../server/app.mjs';
import { createServer } from 'node:http';
import { createServer as createHttpsServer, request as httpsRequest } from 'node:https';
import { X509Certificate } from 'node:crypto';
import { ensureTls, createServerCert } from '../server/tls.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// so sánh dữ liệu JSON không phụ thuộc thứ tự khóa (MySQL sắp xếp lại khóa của đối tượng JSON)
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' && !(v instanceof Date) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const ADMIN = { username: 'quantri', password: 'matkhau-quantri', displayName: 'Cô Quản Trị' };
// phiên không còn hiệu lực: /me trả về user = null
const anon = async (c) => { const r = await c.get('/me'); return r.status === 200 && r.data.user === null; };

// Máy chủ đã có admin + 2 lớp + 2 giáo viên + vài học sinh
async function world() {
  const s = await startTestServer();
  const admin = new Client(s.base);
  await admin.must('POST', '/setup', { code: '123456', ...ADMIN });
  const r1 = (await admin.must('POST', '/classes', { name: 'Robotics 1A', level: 1 })).class;
  const p1 = (await admin.must('POST', '/classes', { name: 'Python 3B', level: 3 })).class;
  const ta = await admin.must('POST', '/users', { role: 'teacher', displayName: 'Thầy An', username: 'thayan', password: 'thayan-123', classIds: [r1.id] });
  const tb = await admin.must('POST', '/users', { role: 'teacher', displayName: 'Cô Bình', username: 'cobinh', password: 'cobinh-123', classIds: [p1.id] });
  const s1 = await admin.must('POST', '/users', { role: 'student', displayName: 'Nguyễn Minh Anh', classId: r1.id });
  const s2 = await admin.must('POST', '/users', { role: 'student', displayName: 'Trần Bảo Châu', classId: p1.id, password: 'chau123' });
  return { s, admin, r1, p1, ta, tb, s1, s2, close: () => s.close() };
}

test('quy tắc tài khoản: gợi ý tên đăng nhập từ họ tên tiếng Việt, đọc level, độ dài mật khẩu', () => {
  eq(suggestUsername('Nguyễn Minh Anh'), 'anhnm');
  eq(suggestUsername('  Lê   Văn Đức '), 'duclv');
  eq(suggestUsername('Đỗ Thị Ánh Tuyết'), 'tuyetdta');
  eq(suggestUsername('An'), 'anx');
  eq(uniqueUsername('anhnm', new Set(['anhnm', 'anhnm2'])), 'anhnm3');
  eq([1, '2', 'Level 3', 'L2', 'Robotics', 'scratch', 'PYTHON', 'Level 2 – Scratch', 'x', '', 4].map(parseLevel), [1, 2, 3, 2, 1, 2, 3, 2, null, null, null]);
  eq(passwordProblem('12345', 'student'), 'passwordShort');
  eq(passwordProblem('123456', 'student'), null);
  eq(passwordProblem('1234567', 'teacher'), 'passwordShort');
  eq(usernameProblem('ab'), 'usernameShort');
  eq(usernameProblem('minh anh'), 'usernameChars');
  eq(usernameProblem('minh.anh_2'), null);
  eq(levelLabel(2), 'Level 2 – Scratch');
  ok(/^[bdghkmnprstvx][aeiou][bdghkmnprstvx][aeiou][2-9]{3}$/.test(generatePassword('student')), 'mật khẩu học sinh dễ đọc');
  ok(/^[A-Za-z2-9]{10}$/.test(generatePassword('teacher')), 'mật khẩu giáo viên 10 ký tự');
});

test('băm mật khẩu: có muối, kiểm tra đúng / sai; giới hạn số lần sai', async () => {
  setHashCost(1024);
  const a = await hashPassword('bina472'), b = await hashPassword('bina472');
  ok(a.startsWith('scrypt$1024$8$1$') && a !== b, 'mỗi lần băm khác nhau (muối)');
  ok(await verifyPassword('bina472', a) && !(await verifyPassword('bina473', a)) && !(await verifyPassword('x', null)));
  let t = 0;
  const lim = new RateLimiter({ max: 3, blockMs: 1000, now: () => t });
  lim.fail('k'); lim.fail('k');
  ok(!lim.status('k').blocked);
  lim.fail('k');
  eq(lim.status('k'), { blocked: true, retryAfter: 1 });
  t = 1001;
  ok(!lim.status('k').blocked, 'hết thời gian chặn');
  lim.fail('k'); lim.fail('k'); lim.fail('k');
  eq(lim.status('k').retryAfter, 2, 'lần chặn sau lâu gấp đôi');
});

test('gộp tiến độ hai máy: giữ sao cao nhất, đủ huy hiệu, XP tính lại, bài làm theo bản sửa sau', () => {
  const a = { ...emptyProgress(), updatedAt: 10, lessons: { x: { stars: 3, done: true, attempts: 4, passedAt: 2, bestTime: 9, hints: 0, code: { python: 'A' }, updatedAt: 5 } }, badges: { b1: 100 }, flags: { tour: true }, last: { view: 'lesson', id: 'x' } };
  const b = { ...emptyProgress(), updatedAt: 20, lessons: { x: { stars: 1, done: true, attempts: 6, passedAt: 3, bestTime: 7, hints: 2, code: { python: 'B' }, updatedAt: 8 }, y: { stars: 2, done: true, attempts: 1, passedAt: 1, bestTime: null, hints: 0, code: null, updatedAt: 3 } }, badges: { b1: 90, b2: 120 }, last: { view: 'home', id: null } };
  const m = mergeProgress(a, b);
  eq(m.lessons.x.stars, 3); eq(m.lessons.x.attempts, 6); eq(m.lessons.x.passedAt, 2); eq(m.lessons.x.bestTime, 7); eq(m.lessons.x.hints, 2);
  eq(m.lessons.x.code, { python: 'B' }, 'code của bản sửa sau');
  eq(m.lessons.y.stars, 2);
  eq(m.badges, { b1: 90, b2: 120 });
  eq(m.flags.tour, true);
  eq(m.last, { view: 'home', id: null });
  eq(m.xp, 5 * 10 + 2 * 20);
  eq(xpOf(m), m.xp);
  eq(mergeProgress(null, a).lessons.x.stars, 3, 'gộp với rỗng');
});

test('thiết lập lần đầu: cần mã thiết lập đúng, chỉ làm được một lần', async () => {
  const s = await startTestServer();
  try {
    const c = new Client(s.base);
    eq((await c.get('/status')).data.setupNeeded, true);
    eq((await c.req('POST', '/setup', { code: '123456', ...ADMIN }, { csrf: false })).status, 403, 'thiếu tiêu đề X-RN (chống giả mạo)');
    const wrong = await c.post('/setup', { code: '000000', ...ADMIN });
    eq([wrong.status, wrong.data.error], [403, 'badSetupCode']);
    eq((await c.post('/setup', { code: '123456', ...ADMIN, password: 'ngan' })).data.error, 'passwordShort');
    const me = (await c.must('POST', '/setup', { code: '123456', ...ADMIN })).user;
    eq([me.role, me.username, me.displayName], ['admin', 'quantri', 'Cô Quản Trị']);
    eq((await c.must('GET', '/me')).user.role, 'admin', 'đã đăng nhập luôn');
    eq((await c.get('/status')).data.setupNeeded, false);
    eq((await new Client(s.base).post('/setup', { code: '123456', username: 'khac', displayName: 'Khác', password: '12345678' })).status, 409);
  } finally { await s.close(); }
});

test('tạo sẵn admin từ biến môi trường (triển khai đám mây)', async () => {
  const s = await startTestServer({ admin: { username: 'Admin', password: 'mat-khau-dai' } });
  try {
    eq((await new Client(s.base).get('/status')).data.setupNeeded, false);
    const u = await new Client(s.base).login('admin', 'mat-khau-dai');
    eq([u.role, u.username, u.displayName], ['admin', 'admin', 'Quản trị viên']);
  } finally { await s.close(); }
});

test('đăng nhập / đăng xuất; mật khẩu chỉ lưu dạng băm; phiên "ghi nhớ" có hạn 30 ngày', async () => {
  const w = await world();
  try {
    const c = new Client(w.s.base);
    eq([(await c.get('/me')).status, (await c.get('/me')).data.user], [200, null], 'chưa đăng nhập: user = null');
    const bad = await c.post('/auth/login', { username: 'quantri', password: 'sai-roi' });
    const none = await c.post('/auth/login', { username: 'khongco', password: 'sai-roi' });
    eq([bad.status, bad.data.error, none.status, none.data.error], [401, 'badLogin', 401, 'badLogin'], 'không lộ tên đăng nhập nào có thật');
    eq((await c.post('/auth/login', { username: 'QuanTri ', password: ADMIN.password })).status, 200, 'không phân biệt hoa thường, bỏ khoảng trắng');
    const hashes = (await w.s.db.query('SELECT username, password_hash FROM users')).rows;
    ok(hashes.every((h) => h.password_hash.startsWith('scrypt$') && !h.password_hash.includes('chau123') && !h.password_hash.includes(ADMIN.password)), 'không lưu mật khẩu gốc');
    const copy = new Client(w.s.base);
    copy.cookie = c.cookie;
    await c.must('POST', '/auth/logout', {});
    eq([(await c.get('/me')).status, (await c.get('/me')).data.user], [200, null], 'chưa đăng nhập: user = null');
    ok(await anon(copy), 'cookie cũ hết hiệu lực sau khi đăng xuất');
    const r = await c.post('/auth/login', { username: 'quantri', password: ADMIN.password, remember: true });
    const set = r.headers.getSetCookie()[0];
    ok(/HttpOnly/.test(set) && /SameSite=Lax/.test(set) && /Max-Age=2592000/.test(set), 'cookie HttpOnly, ghi nhớ 30 ngày: ' + set);
    const r2 = await new Client(w.s.base).post('/auth/login', { username: 'quantri', password: ADMIN.password });
    ok(!/Max-Age/.test(r2.headers.getSetCookie()[0]), 'không ghi nhớ: cookie mất khi đóng trình duyệt');
  } finally { await w.close(); }
});

test('giáo viên chỉ thấy và quản lý học sinh lớp mình; kiểm tra quyền ở máy chủ', async () => {
  const w = await world();
  try {
    eq(w.ta.user.mustChangePassword, true, 'giáo viên mới phải đổi mật khẩu lần đầu');
    eq([w.s1.user.level, w.s1.user.className, w.s1.user.username], [1, 'Robotics 1A', 'anhnm'], 'level lấy theo lớp, tên đăng nhập tự đặt');
    ok(/^[a-z]{4}[2-9]{3}$/.test(w.s1.password), 'mật khẩu tự tạo');
    const ta = new Client(w.s.base);
    const me = await ta.login('thayan', 'thayan-123');
    eq([me.role, me.classes.map((c) => c.name)], ['teacher', ['Robotics 1A']]);
    eq((await ta.must('GET', '/users')).users.map((u) => u.username), ['anhnm']);
    eq((await ta.must('GET', '/users?role=teacher')).users.map((u) => u.username), ['anhnm'], 'không xem được danh sách giáo viên');
    eq((await ta.get(`/users/${w.s2.user.id}`)).status, 404, 'học sinh lớp khác: như không tồn tại');
    eq((await ta.patch(`/users/${w.s2.user.id}`, { displayName: 'X' })).status, 404);
    eq((await ta.post(`/users/${w.s2.user.id}/reset-password`, {})).status, 404);
    eq((await ta.post('/users', { displayName: 'HS lớp khác', classId: w.p1.id })).data.error, 'classNotFound');
    eq((await ta.post('/users', { displayName: 'HS không lớp', level: 1 })).data.error, 'classRequired');
    eq((await ta.post('/users', { role: 'teacher', displayName: 'GV mới', password: '12345678' })).status, 403);
    const mine = await ta.must('POST', '/users', { displayName: 'Phạm Gia Huy', classId: w.r1.id });
    eq([mine.user.level, mine.user.username], [1, 'huypg']);
    eq((await ta.del(`/users/${mine.user.id}`)).status, 403, 'giáo viên không xóa tài khoản');
    eq((await ta.patch(`/users/${mine.user.id}`, { username: 'doiten' })).status, 403, 'chỉ admin đổi tên đăng nhập');
    eq((await ta.patch(`/users/${mine.user.id}`, { classId: w.p1.id })).status, 400, 'không chuyển sang lớp người khác');
    eq((await ta.must('PATCH', `/users/${mine.user.id}`, { level: 3, displayName: 'Phạm Gia Huy (3)' })).user.level, 3, 'giáo viên đổi level được');
    eq((await ta.must('GET', '/classes')).classes.map((c) => c.name), ['Robotics 1A']);
    eq((await ta.patch(`/classes/${w.r1.id}`, { name: 'Đổi tên' })).status, 403);
    eq((await ta.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true })).class.unlockAll, true, 'giáo viên bật "mở hết bài" cho lớp mình');
    eq((await ta.patch(`/classes/${w.p1.id}`, { unlockAll: true })).status, 404);
    eq((await ta.get('/audit')).status, 403);
    eq((await ta.must('GET', '/reports/progress')).rows.map((r) => r.username).sort(), ['anhnm', 'huypg']);
    // học sinh: không gọi được API quản lý
    const st = new Client(w.s.base);
    const sm = await st.login('anhnm', w.s1.password);
    eq([sm.role, sm.level, sm.className, sm.unlockAll], ['student', 1, 'Robotics 1A', true]);
    for (const [m, p] of [['GET', '/users'], ['GET', '/classes'], ['GET', '/reports/progress'], ['GET', '/audit'], ['POST', '/users'], ['PUT', '/content']]) {
      eq((await st.req(m, p, m === 'GET' ? undefined : {})).status, 403, `học sinh ${m} ${p}`);
    }
    eq((await new Client(w.s.base).get('/users')).status, 401, 'chưa đăng nhập');
  } finally { await w.close(); }
});

test('Vượt ải: thầy cô bật / tắt game theo lớp; sao ải không bị bản cũ ghi đè', async () => {
  const w = await world();
  try {
    eq(w.r1.arenaOn, true, 'lớp mới: bật Vượt ải');
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    const st = new Client(w.s.base);
    eq((await st.login('anhnm', w.s1.password)).arenaOn, true, 'học sinh lớp mới: được chơi');
    eq((await ta.must('PATCH', `/classes/${w.r1.id}`, { arenaOn: false })).class.arenaOn, false, 'giáo viên tắt cho lớp mình');
    eq((await st.must('GET', '/me')).user.arenaOn, false, 'học sinh thấy đã tắt');
    eq((await ta.patch(`/classes/${w.p1.id}`, { arenaOn: false })).status, 404, 'lớp của giáo viên khác');
    eq((await st.patch(`/classes/${w.r1.id}`, { arenaOn: true })).status, 403, 'học sinh không đổi được');
    const log = (await w.admin.must('GET', '/audit?action=class.update')).entries;
    ok(log.some((x) => x.details && x.details.changes && x.details.changes.arenaOn), 'nhật ký ghi arenaOn');
    // học sinh chưa vào lớp: vẫn chơi được
    const lone = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Võ Chưa Có Lớp', level: 3 });
    const lc = new Client(w.s.base);
    eq((await lc.login(lone.user.username, lone.password)).arenaOn, true);
    // sao ải: gửi bản cũ hơn có ít sao hơn thì máy chủ vẫn giữ số sao cao nhất
    const send = (stars, at) => lc.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 3, data: { ...emptyProgress(), updatedAt: at, arena: { stages: { '31-1': stars } } } }] }).then((x) => x.progress[3]);
    eq((await send(3, 20)).arena.stages['31-1'], 3);
    eq((await send(1, 10)).arena.stages['31-1'], 3, 'không giảm sao');
  } finally { await w.close(); }
});

test('Vượt ải: thẻ, bộ bài, XP rương lưu qua máy chủ và gộp đúng', async () => {
  const w = await world();
  try {
    const lone = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Đỗ Mở Rương', level: 3 });
    const c = new Client(w.s.base);
    await c.login(lone.user.username, lone.password);
    const send = (arena, at) => c.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 3, data: { ...emptyProgress(), updatedAt: at, arena } }] }).then((x) => x.progress[3]);
    const deck = ['zap', 'knight', 'archer', 'pixels', 'mage', 'cart', 'shield', 'medic'];
    let p = await send({ stages: { '31-1': 2 }, cards: { knight: { level: 3, shards: 4 } }, deck, deckAt: 50, xp: 120 }, 20);
    eq(p.arena.cards.knight, { level: 3, shards: 4 });
    eq(p.arena.deck, deck); eq(p.arena.xp, 120);
    eq(p.xp, 120, 'XP tổng tính cả XP rương');
    // bản cũ hơn từ máy khác: không làm tụt cấp / XP, bộ bài vẫn theo deckAt mới hơn
    p = await send({ cards: { knight: { level: 1, shards: 9 }, dragon: { level: 1, shards: 0 } }, deck: ['knight'], deckAt: 10, xp: 40 }, 10);
    eq(p.arena.cards.knight, { level: 3, shards: 4 }); eq(p.arena.cards.dragon, { level: 1, shards: 0 });
    eq(p.arena.deck, deck); eq(p.arena.xp, 120); eq(p.arena.stages['31-1'], 2);
    eq((await c.must('GET', '/data/state')).progress.arena.xp, 120, 'tải lại vẫn còn');
  } finally { await w.close(); }
});

test('Xưởng VEX IQ: robot tự lắp lưu qua máy chủ và gộp theo từng robot', async () => {
  const w = await world();
  try {
    const kid = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Lý Lắp Ráp', level: 1 });
    const c = new Client(w.s.base);
    await c.login(kid.user.username, kid.password);
    const beam = (id) => ({ id, type: 'beam1x8', pos: [0, 0, 0.25], rot: 0, color: 'gray' });
    const send = (robot, at) => c.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: at, robot } }] }).then((x) => x.progress[1]);
    await send({ v: 2, robots: [{ id: 'r1', name: 'Máy A', parts: [beam('a')], updatedAt: 10 }], active: 'r1' }, 10);
    const p = await send({ v: 2, robots: [{ id: 'r2', name: 'Máy B', parts: [beam('a'), { ...beam('b'), pos: [2, 0, 0.25] }], updatedAt: 30 }], active: 'r2' }, 30);
    eq(p.robot.robots.map((r) => r.id).sort(), ['r1', 'r2'], 'máy B không xoá robot của máy A');
    const st = (await c.must('GET', '/data/state')).progress.robot;
    eq([st.v, st.robots.length, st.robots.find((r) => r.id === 'r2').parts.length], [2, 2, 2], 'tải lại vẫn còn');
  } finally { await w.close(); }
});

test('khóa tài khoản: không đăng nhập được, phiên đang mở bị đăng xuất; mở khóa thì dùng lại được', async () => {
  const w = await world();
  try {
    const st = new Client(w.s.base);
    await st.login('anhnm', w.s1.password);
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { locked: true });
    ok(await anon(st), 'phiên đang mở bị đăng xuất');
    const r = await new Client(w.s.base).post('/auth/login', { username: 'anhnm', password: w.s1.password });
    eq([r.status, r.data.error], [403, 'locked']);
    const wrongPw = await new Client(w.s.base).post('/auth/login', { username: 'anhnm', password: 'sai-sai' });
    eq(wrongPw.data.error, 'badLogin', 'sai mật khẩu thì không cho biết tài khoản bị khóa');
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { locked: false });
    await new Client(w.s.base).login('anhnm', w.s1.password);
  } finally { await w.close(); }
});

test('đặt lại mật khẩu (một hoặc nhiều tài khoản): mật khẩu cũ hết dùng được; đổi mật khẩu của mình', async () => {
  const w = await world();
  try {
    const old = new Client(w.s.base);
    await old.login('anhnm', w.s1.password);
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    const { password } = await ta.must('POST', `/users/${w.s1.user.id}/reset-password`, {});
    ok(password && password !== w.s1.password);
    ok(await anon(old), 'máy đang đăng nhập bị đăng xuất');
    eq((await new Client(w.s.base).post('/auth/login', { username: 'anhnm', password: w.s1.password })).status, 401);
    await new Client(w.s.base).login('anhnm', password);
    // đặt mật khẩu theo ý mình cho học sinh: quá ngắn thì báo lỗi (không đổi gì), đúng thì dùng được ngay, học sinh không bị bắt đổi
    const short = await ta.post(`/users/${w.s1.user.id}/reset-password`, { password: 'abc' });
    eq([short.status, short.data.error, short.data.field], [400, 'passwordShort', 'password']);
    await new Client(w.s.base).login('anhnm', password);
    const chosen = await ta.must('POST', `/users/${w.s1.user.id}/reset-password`, { password: '  meo con 1  ' });
    eq([chosen.password, chosen.generated], ['meo con 1', false], 'bỏ dấu cách ở hai đầu');
    eq((await new Client(w.s.base).login('anhnm', 'meo con 1')).mustChangePassword, false);
    eq((await new Client(w.s.base).post('/auth/login', { username: 'anhnm', password })).status, 401, 'mật khẩu trước đó hết tác dụng');
    const blankPw = await ta.must('POST', `/users/${w.s1.user.id}/reset-password`, { password: '   ' });
    ok(blankPw.generated && blankPw.password.length >= 6, 'chỉ có dấu cách = để trống -> máy tạo mật khẩu');
    const many = await w.admin.must('POST', '/users/reset-passwords', { ids: [w.s1.user.id, w.s2.user.id] });
    eq(many.users.length, 2);
    await new Client(w.s.base).login(many.users[1].user.username, many.users[1].password);
    // giáo viên đổi mật khẩu của mình (bắt buộc lần đầu)
    eq((await ta.post('/me/password', { current: 'sai', next: 'moi-12345' })).data.error, 'badCurrentPassword');
    eq((await ta.post('/me/password', { current: 'thayan-123', next: 'ngan' })).data.error, 'passwordShort');
    const me = (await ta.must('POST', '/me/password', { current: 'thayan-123', next: 'moi-12345' })).user;
    eq(me.mustChangePassword, false);
    eq((await ta.get('/me')).status, 200, 'máy đang dùng vẫn đăng nhập');
    await new Client(w.s.base).login('thayan', 'moi-12345');
    // admin đặt lại mật khẩu giáo viên -> giáo viên phải đổi lại khi đăng nhập
    const r = await w.admin.must('POST', `/users/${w.ta.user.id}/reset-password`, { password: 'tam-thoi-1' });
    eq(r.generated, false);
    eq((await new Client(w.s.base).login('thayan', 'tam-thoi-1')).mustChangePassword, true);
  } finally { await w.close(); }
});

test('đổi level học sinh: vào thẳng không gian level mới, tiến độ ở level cũ vẫn được giữ', async () => {
  const w = await world();
  try {
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true });
    const st = new Client(w.s.base);
    await st.login('anhnm', w.s1.password);
    const p = { ...emptyProgress(), updatedAt: 5, lessons: { '1-1-tien-len': { stars: 3, done: true, attempts: 1, passedAt: 1, bestTime: 3, hints: 0, code: { mode: 'blocks' }, updatedAt: 5 } }, xp: 30 };
    await st.must('POST', '/data/sync', { ops: [
      { t: 'progress', level: 1, data: p },
      { t: 'work', level: 1, key: '1-1-tien-len', data: { code: { mode: 'blocks', python: 'robot.forward(10)' }, updatedAt: 5 } },
      { t: 'project', level: 1, key: 'p1', data: { id: 'p1', name: 'Dự án 1', updatedAt: 7 } },
    ] });
    let state = await st.must('GET', '/data/state');
    eq([state.level, state.progress.lessons['1-1-tien-len'].stars, state.progress.lessons['1-1-tien-len'].code, state.works['1-1-tien-len'].code.python, state.projects.length], [1, 3, null, 'robot.forward(10)', 1], 'code không nằm trong tài liệu tiến độ');
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { level: 3 });
    state = await st.must('GET', '/data/state');
    eq([state.level, state.progress, state.projects.length], [3, null, 0], 'level mới: không gian trống');
    eq((await st.must('GET', '/me')).user.level, 3);
    const detail = await w.admin.must('GET', `/users/${w.s1.user.id}`);
    eq(detail.progress.map((x) => [x.level, x.stars, x.xp]), [[1, 3, 30]], 'quản trị xem được tiến độ level cũ');
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { level: 1 });
    state = await st.must('GET', '/data/state');
    eq([state.level, state.progress.xp, state.projects[0].name], [1, 30, 'Dự án 1'], 'quay lại level cũ: còn nguyên');
    eq((await st.post('/data/sync', { ops: [{ t: 'progress', level: 7, data: p }] })).data.error, 'badLevel');
  } finally { await w.close(); }
});

test('đồng bộ: hai máy gửi tiến độ khác nhau không mất sao; dự án giữ bản sửa sau cùng; xóa dự án', async () => {
  const w = await world();
  try {
    const st = new Client(w.s.base);
    await st.login('anhnm', w.s1.password);
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true });
    const e = (stars, at) => ({ stars, done: stars > 0, attempts: 1, passedAt: 1, bestTime: null, hints: 0, code: null, updatedAt: at });
    const [a, b, c] = ['1-1-tien-len', '1-2-re-goc', '1-3-zich-zac'];
    await st.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: 10, lessons: { [a]: e(3, 10), [b]: e(1, 10) } } }] });
    const r = await st.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: 20, lessons: { [a]: e(1, 20), [c]: e(2, 20) }, badges: { 'first-step': 1 } } }] });
    const m = r.progress[1];
    eq([m.lessons[a].stars, m.lessons[b].stars, m.lessons[c].stars, m.xp], [3, 1, 2, 60 + 20]);
    await st.must('POST', '/data/sync', { ops: [{ t: 'project', level: 1, key: 'p', data: { id: 'p', name: 'Mới', updatedAt: 200 } }] });
    await st.must('POST', '/data/sync', { ops: [{ t: 'project', level: 1, key: 'p', data: { id: 'p', name: 'Cũ', updatedAt: 100 } }] });
    eq((await st.must('GET', '/data/state')).projects.map((x) => x.name), ['Mới'], 'bản cũ gửi sau không ghi đè');
    await st.must('POST', '/data/sync', { ops: [{ t: 'projectDelete', level: 1, key: 'p' }] });
    eq((await st.must('GET', '/data/state')).projects, []);
    // giáo viên có không gian riêng (level 0)
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    await ta.must('POST', '/data/sync', { ops: [{ t: 'project', level: 2, key: 'gv', data: { id: 'gv', name: 'Bài mẫu', updatedAt: 1 } }] });
    const ts = await ta.must('GET', '/data/state');
    eq([ts.level, ts.projects.map((x) => x.name)], [0, ['Bài mẫu']]);
    eq((await st.must('GET', '/data/state')).projects, [], 'không lẫn dữ liệu giữa các tài khoản');
  } finally { await w.close(); }
});

test('Level 2 – sân khấu: đồng bộ dự án sân khấu, bài làm; học sinh không ghi được dữ liệu vào level khác (kiểm tra ở máy chủ)', async () => {
  const w = await world();
  try {
    const st = new Client(w.s.base);
    await st.login('anhnm', w.s1.password); // học sinh Level 1
    await st.must('POST', '/data/sync', { ops: [{ t: 'project', level: 1, key: 'p1', data: { id: 'p1', name: 'Robot', updatedAt: 3 } }] });
    // chưa từng học Level 2 / 3: máy chủ từ chối (dù giao diện có bị sửa)
    const deny = await st.post('/data/sync', { ops: [{ t: 'stage', level: 2, key: 'x', data: { id: 'x', kind: 'stage', updatedAt: 1 } }] });
    eq([deny.status, deny.data.error], [403, 'otherLevel']);
    eq((await st.post('/data/sync', { ops: [{ t: 'progress', level: 3, data: emptyProgress() }] })).data.error, 'otherLevel');
    eq((await st.must('GET', '/data/state')).stages, [], 'lô bị từ chối không ghi gì');
    // chuyển sang Level 2 – Scratch
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { level: 2 });
    await st.must('POST', '/data/sync', { ops: [
      { t: 'stage', level: 2, key: 'st1', data: { id: 'st1', kind: 'stage', name: 'Mới', updatedAt: 200 } },
      { t: 'stage', level: 2, key: 'st2', data: { id: 'st2', kind: 'stage', name: 'Thứ hai', updatedAt: 50 } },
      { t: 'work', level: 2, key: 'sc-1-1-xin-chao', data: { code: { stage: { kind: 'stage', sprites: [] } }, updatedAt: 5 } },
    ] });
    await st.must('POST', '/data/sync', { ops: [{ t: 'stage', level: 2, key: 'st1', data: { id: 'st1', kind: 'stage', name: 'Cũ', updatedAt: 100 } }] });
    let state = await st.must('GET', '/data/state');
    eq([state.level, state.stages.map((x) => x.name).sort(), state.projects.length, state.works['sc-1-1-xin-chao'].code.stage.kind], [2, ['Mới', 'Thứ hai'], 0, 'stage'], 'bản cũ gửi sau không ghi đè; dự án robot ở Level 1 không lẫn vào');
    await st.must('POST', '/data/sync', { ops: [{ t: 'stageDelete', level: 2, key: 'st2' }] });
    eq((await st.must('GET', '/data/state')).stages.map((x) => x.id), ['st1']);
    // vừa đổi level: bài làm lúc mất mạng ở level cũ (đã có dữ liệu) vẫn gửi lên được; level chưa từng học thì không
    await st.must('POST', '/data/sync', { ops: [{ t: 'project', level: 1, key: 'p2', data: { id: 'p2', name: 'Làm lúc mất mạng', updatedAt: 9 } }] });
    eq((await st.post('/data/sync', { ops: [{ t: 'stage', level: 3, key: 'y', data: { id: 'y', updatedAt: 1 } }] })).status, 403);
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { level: 1 });
    state = await st.must('GET', '/data/state');
    eq([state.level, state.projects.map((x) => x.name).sort(), state.stages], [1, ['Làm lúc mất mạng', 'Robot'], []]);
    // giáo viên: không gian riêng có cả dự án sân khấu
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    await ta.must('POST', '/data/sync', { ops: [{ t: 'stage', level: 0, key: 'mau', data: { id: 'mau', kind: 'stage', name: 'Mẫu', updatedAt: 1 } }] });
    eq((await ta.must('GET', '/data/state')).stages.map((x) => x.name), ['Mẫu']);
  } finally { await w.close(); }
});

test('tạo hàng loạt: tự đặt tên đăng nhập, có dòng lỗi thì không tạo dòng nào, giáo viên chỉ tạo vào lớp mình', async () => {
  const w = await world();
  try {
    const count = async () => (await w.s.db.query("SELECT count(*) AS n FROM users WHERE role = 'student'")).rows[0].n;
    const before = await count();
    const bad = await w.admin.post('/users/bulk', { rows: [
      { displayName: 'Hợp Lệ' },
      { displayName: '' },
      { displayName: 'Tên Sai', username: 'có dấu' },
      { displayName: 'Trùng 1', username: 'trung' },
      { displayName: 'Trùng 2', username: 'trung' },
      { displayName: 'Lớp Lạ', className: 'Không có' },
      { displayName: 'Đã có', username: 'anhnm' },
      { displayName: 'Mật khẩu ngắn', password: '123' },
    ], defaults: { classId: w.r1.id } });
    eq(bad.status, 422);
    eq(bad.data.rows.map((x) => `${x.index}:${x.field}:${x.code}`), ['1:displayName:nameEmpty', '2:username:usernameChars', '4:username:usernameTaken', '5:className:classNotFound', '6:username:usernameTaken', '7:password:passwordShort']);
    eq(await count(), before, 'không tạo dở dang');
    const good = await w.admin.must('POST', '/users/bulk', { rows: [
      { displayName: 'Nguyễn Minh Anh' },
      { displayName: 'Nguyễn  Minh Anh' },
      { displayName: 'Lê Văn Đức', className: 'python 3b' },
      { displayName: 'Hoàng Lan', username: 'lan.hoang', password: '654321', level: 'Scratch' },
    ], defaults: { classId: w.r1.id } });
    eq(good.created.map((c) => [c.user.username, c.user.className, c.user.level]), [['anhnm2', 'Robotics 1A', 1], ['anhnm3', 'Robotics 1A', 1], ['duclv', 'Python 3B', 3], ['lan.hoang', 'Robotics 1A', 2]]);
    eq(good.created[3].password, '654321');
    for (const c of good.created) await new Client(w.s.base).login(c.user.username, c.password);
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    eq((await ta.post('/users/bulk', { rows: [{ displayName: 'A', className: 'Python 3B' }] })).status, 422, 'giáo viên không thêm vào lớp người khác');
    eq((await ta.must('POST', '/users/bulk', { rows: [{ displayName: 'Võ Hà My' }], defaults: { classId: w.r1.id } })).created[0].user.username, 'myvh');
  } finally { await w.close(); }
});

test('lớp học: tên không trùng, đổi level của lớp (tùy chọn đổi cả học sinh), không xóa lớp còn học sinh', async () => {
  const w = await world();
  try {
    eq((await w.admin.post('/classes', { name: 'robotics 1a', level: 2 })).data.error, 'classNameTaken');
    eq((await w.admin.post('/classes', { name: 'Lớp X', level: 5 })).data.error, 'badLevel');
    const c = (await w.admin.must('GET', '/classes')).classes.find((x) => x.id === w.r1.id);
    eq([c.studentCount, c.teachers.map((t) => t.name)], [1, ['Thầy An']]);
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { level: 2 });
    eq((await w.admin.must('GET', `/users/${w.s1.user.id}`)).user.level, 1, 'mặc định không đổi level học sinh');
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { level: 3, applyLevelToStudents: true, teacherIds: [w.ta.user.id, w.tb.user.id] });
    eq((await w.admin.must('GET', `/users/${w.s1.user.id}`)).user.level, 3);
    const tb = new Client(w.s.base);
    await tb.login('cobinh', 'cobinh-123');
    eq((await tb.must('GET', '/users')).users.map((u) => u.username).sort(), ['anhnm', 'chautb'], 'gán thêm giáo viên phụ trách');
    const del = await w.admin.del(`/classes/${w.r1.id}`);
    eq([del.status, del.data.error, del.data.count], [409, 'classNotEmpty', 1]);
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { classId: null });
    await w.admin.must('DELETE', `/classes/${w.r1.id}`);
    eq((await w.admin.must('GET', `/users/${w.s1.user.id}`)).user.classId, null);
  } finally { await w.close(); }
});

test('admin: không xóa / khóa / hạ quyền admin cuối cùng, không tự xóa mình; xóa tài khoản xóa cả dữ liệu', async () => {
  const w = await world();
  try {
    const meId = (await w.admin.must('GET', '/me')).user.id;
    eq((await w.admin.del(`/users/${meId}`)).data.error, 'notSelf');
    eq((await w.admin.patch(`/users/${meId}`, { locked: true })).data.error, 'notSelf');
    const a2 = await w.admin.must('POST', '/users', { role: 'admin', displayName: 'Admin Hai', username: 'admin2', password: 'admin2-pass' });
    const c2 = new Client(w.s.base);
    await c2.login('admin2', 'admin2-pass');
    await c2.must('PATCH', `/users/${meId}`, { role: 'teacher' });
    eq((await c2.patch(`/users/${a2.user.id}`, { role: 'teacher' })).data.error, 'notSelf');
    eq((await w.admin.get('/audit')).status, 401, 'bị hạ quyền: phiên cũ bị đăng xuất');
    eq((await c2.del(`/users/${a2.user.id}`)).data.error, 'notSelf');
    const st = new Client(w.s.base);
    await st.login('anhnm', w.s1.password);
    await st.must('POST', '/data/sync', { ops: [{ t: 'project', level: 1, key: 'x', data: { id: 'x', updatedAt: 1 } }] });
    await c2.must('DELETE', `/users/${w.s1.user.id}`);
    eq((await w.s.db.query('SELECT count(*) AS n FROM user_docs WHERE user_id = ?', [w.s1.user.id])).rows[0].n, 0, 'dữ liệu của tài khoản cũng bị xóa');
    ok(await anon(st));
  } finally { await w.close(); }
});

test('nhật ký: ghi ai tạo / sửa / khóa / đặt lại mật khẩu / xóa tài khoản nào, không chứa mật khẩu', async () => {
  const w = await world();
  try {
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { level: 2, displayName: 'Nguyễn Minh Anh B' });
    await w.admin.must('PATCH', `/users/${w.s1.user.id}`, { locked: true });
    const { password } = await w.admin.must('POST', `/users/${w.s2.user.id}/reset-password`, {});
    await w.admin.must('DELETE', `/users/${w.s2.user.id}`);
    const { entries, more } = await w.admin.must('GET', '/audit?limit=50');
    ok(!more);
    const list = entries.map((e) => `${e.action}|${e.actorName}|${e.targetName}`);
    ok(list.includes('user.delete|Cô Quản Trị (quantri)|Trần Bảo Châu (chautb)'), list.join('\n'));
    ok(list.includes('user.resetPassword|Cô Quản Trị (quantri)|Trần Bảo Châu (chautb)'));
    ok(list.includes('user.lock|Cô Quản Trị (quantri)|Nguyễn Minh Anh B (anhnm)'));
    const upd = entries.find((e) => e.action === 'user.update');
    eq([upd.details.changes.displayName, upd.details.changes.level, Object.keys(upd.details.changes).length], [['Nguyễn Minh Anh', 'Nguyễn Minh Anh B'], [1, 2], 2]);
    ok(list.includes('user.create|Cô Quản Trị (quantri)|Thầy An (thayan)'));
    ok(list.includes('class.create|Cô Quản Trị (quantri)|Robotics 1A'));
    ok(list.some((x) => x.startsWith('auth.setup|')));
    const json = JSON.stringify(entries);
    ok(![password, w.s1.password, 'chau123', 'thayan-123', ADMIN.password].some((p) => json.includes(p)), 'không lộ mật khẩu');
    eq((await w.admin.must('GET', '/audit?action=user.lock')).entries.length, 1);
    eq((await w.admin.must('GET', '/audit?q=chautb')).entries.length, 3);
    const page = await w.admin.must('GET', '/audit?limit=2');
    eq([page.entries.length, page.more], [2, true]);
    eq((await w.admin.must('GET', `/audit?limit=2&before=${page.entries[1].id}`)).entries[0].id, page.entries[1].id - 1);
  } finally { await w.close(); }
});

test('giới hạn đăng nhập sai: 5 lần sai thì tạm chặn (kể cả mật khẩu đúng)', async () => {
  const w = await world();
  try {
    const c = new Client(w.s.base);
    for (let i = 0; i < 5; i++) eq((await c.post('/auth/login', { username: 'anhnm', password: 'sai' + i })).status, 401);
    const r = await c.post('/auth/login', { username: 'anhnm', password: w.s1.password });
    eq([r.status, r.data.error], [429, 'tooMany']);
    ok(r.data.retryAfter > 0 && r.headers.get('retry-after'));
    await new Client(w.s.base).login('chautb', 'chau123');
  } finally { await w.close(); }
});

test('bài học / sân giáo viên soạn lưu trên máy chủ: mọi tài khoản đọc, chỉ giáo viên / admin ghi', async () => {
  const w = await world();
  try {
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    eq((await ta.put('/content', { lessons: [{ title: 'không id' }] })).data.error, 'badContent');
    await ta.must('PUT', '/content', { lessons: [{ id: 'gv-1', level: 1, title: { vi: 'Bài của thầy' } }], fields: [{ id: 'gv-san-1' }] });
    const st = new Client(w.s.base);
    await st.login('chautb', 'chau123');
    const c = await st.must('GET', '/content');
    eq([c.lessons[0].id, c.fields[0].id], ['gv-1', 'gv-san-1']);
    eq((await st.put('/content', { lessons: [] })).status, 403);
    ok((await w.admin.must('GET', '/audit?action=content.update')).entries[0].actorName.includes('thayan'));
  } finally { await w.close(); }
});

test('báo cáo tiến độ toàn trung tâm: XP, sao, bài xong theo level hiện tại; lọc theo lớp / level / giáo viên', async () => {
  const w = await world();
  try {
    const st = new Client(w.s.base);
    await st.login('anhnm', w.s1.password);
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { unlocked: ['1-1-tien-len', '1-2-re-goc'] });
    await st.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: 1, lessons: { '1-1-tien-len': { stars: 2, done: true, attempts: 1, updatedAt: 1 }, '1-2-re-goc': { stars: 0, done: false, attempts: 3, updatedAt: 1 } }, badges: { 'first-step': 1 } } }] });
    const all = (await w.admin.must('GET', '/reports/progress')).rows;
    const a = all.find((r) => r.username === 'anhnm');
    eq([a.stars, a.done, a.badges, a.xp, a.lessons, a.className, a.teachers.map((t) => t.name)], [2, 1, 1, 40, { '1-1-tien-len': 2 }, 'Robotics 1A', ['Thầy An']]);
    ok(a.lastLoginAt > 0 && a.activeAt > 0);
    eq((await w.admin.must('GET', `/reports/progress?classId=${w.p1.id}`)).rows.map((r) => r.username), ['chautb']);
    eq((await w.admin.must('GET', '/reports/progress?level=1')).rows.map((r) => r.username), ['anhnm']);
    eq((await w.admin.must('GET', `/reports/progress?teacherId=${w.tb.user.id}`)).rows.map((r) => r.username), ['chautb']);
  } finally { await w.close(); }
});

test('khóa bài theo lớp: chỉ admin / giáo viên của lớp mở bài; máy chủ chỉ ghi sao cho bài đã mở (kể cả khi giao diện bị sửa)', async () => {
  const w = await world();
  try {
    const ta = new Client(w.s.base);
    await ta.login('thayan', 'thayan-123');
    const st = new Client(w.s.base);
    const me0 = await st.login('anhnm', w.s1.password);
    eq([me0.unlockAll, me0.unlocked], [false, []], 'lớp mới: chưa mở bài nào');
    // quyền: giáo viên lớp mình được, lớp khác không; học sinh không; dữ liệu sai bị từ chối
    const r = await ta.must('PATCH', `/classes/${w.r1.id}`, { unlocked: ['1-1-tien-len', '1-2-re-goc', '1-1-tien-len'] });
    eq(r.class.unlocked, ['1-1-tien-len', '1-2-re-goc'], 'bỏ mã trùng');
    eq((await ta.patch(`/classes/${w.p1.id}`, { unlocked: ['p1-1-xin-chao'] })).status, 404, 'lớp của giáo viên khác');
    eq((await ta.patch(`/classes/${w.r1.id}`, { unlocked: 'abc' })).data.error, 'badUnlocks');
    eq((await ta.patch(`/classes/${w.r1.id}`, { unlocked: [1, 2] })).data.error, 'badUnlocks');
    eq((await st.patch(`/classes/${w.r1.id}`, { unlocked: ['1-3-zich-zac'] })).status, 403, 'học sinh không tự mở bài');
    eq((await st.must('GET', '/me')).user.unlocked, ['1-1-tien-len', '1-2-re-goc']);
    // học sinh gửi tiến độ có cả bài chưa mở, bài không có thật, bài level khác, huy hiệu không có thật
    const e = (stars, at = 5) => ({ stars, done: stars > 0, attempts: 1, passedAt: 1, bestTime: null, hints: 0, code: null, updatedAt: at });
    const send = (lessons, badges = {}) => st.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: Date.now(), lessons, badges } }] }).then((x) => x.progress[1]);
    let m = await send({ '1-1-tien-len': e(3), '1-3-zich-zac': e(3), 'bai-gia': e(3), 'p1-1-xin-chao': e(3) }, { 'first-step': 1, 'huy-hieu-gia': 1, 'py-start': 1 });
    eq([Object.keys(m.lessons), Object.keys(m.badges), m.xp], [['1-1-tien-len'], ['first-step'], 50], 'chỉ bài đã mở; huy hiệu thật của Level 1');
    // khóa lại bài 1: sao đã có vẫn giữ; bài 3 mở rồi mới ghi được
    await ta.must('PATCH', `/classes/${w.r1.id}`, { unlocked: ['1-3-zich-zac'] });
    m = await send({ '1-1-tien-len': e(0, 6), '1-3-zich-zac': e(2, 6) });
    eq([m.lessons['1-1-tien-len'].stars, m.lessons['1-3-zich-zac'].stars], [3, 2]);
    // "mở hết bài": mọi bài của level được ghi (bài level khác / không có thật thì không)
    await ta.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true });
    m = await send({ '2-1-dung-truoc-tuong': e(1), 'bai-gia': e(3), 'sc-1-1-xin-chao': e(3) });
    eq(Object.keys(m.lessons).sort(), ['1-1-tien-len', '1-3-zich-zac', '2-1-dung-truoc-tuong']);
    // bài giáo viên vừa soạn được tính ngay (thuộc level theo chương của bài)
    await w.admin.must('PUT', '/content', { lessons: [{ id: 'gv-robot', level: 2, title: { vi: 'Bài GV' } }, { id: 'gv-python', kind: 'py', level: 31, title: { vi: 'Bài Python' }, examples: [{ input: '', output: 'a' }], solution: 'print("a")' }] });
    m = await send({ 'gv-robot': e(2), 'gv-python': e(3) });
    eq([m.lessons['gv-robot'].stars, m.lessons['gv-python']], [2, undefined]);
    // nhật ký: ai mở / khóa bài nào cho lớp nào
    const log = (await w.admin.must('GET', '/audit?action=class.unlocks')).entries;
    eq(log.map((x) => [x.actorName, x.targetName, x.details.opened, x.details.closed]).reverse(), [
      ['Thầy An (thayan)', 'Robotics 1A', ['1-1-tien-len', '1-2-re-goc'], []],
      ['Thầy An (thayan)', 'Robotics 1A', ['1-3-zich-zac'], ['1-1-tien-len', '1-2-re-goc']],
    ]);
    // học sinh chưa vào lớp nào: chưa có bài nào được mở
    const lone = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Võ Chưa Có Lớp', level: 1 });
    const lc = new Client(w.s.base);
    eq((await lc.login(lone.user.username, lone.password)).unlocked, []);
    const lm = (await lc.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: 1, lessons: { '1-1-tien-len': e(3) } } }] })).progress[1];
    eq(lm.lessons, {});
    // giáo viên chạy thử (không gian riêng): không bị chặn, không tính điểm
    await ta.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 0, data: { ...emptyProgress(), updatedAt: 1, lessons: { 'p1-1-xin-chao': e(3) } } }] });
    eq((await ta.must('GET', '/data/state')).progress.lessons['p1-1-xin-chao'].stars, 3);
    eq((await w.s.db.query('SELECT count(*) AS n FROM score_events WHERE user_id = ?', [w.ta.user.id])).rows[0].n, 0);
  } finally { await w.close(); }
});

test('điểm thi đua: 10 điểm mỗi sao mới, 20 điểm mỗi huy hiệu mới; xếp hạng theo tháng (giờ Việt Nam) toàn trung tâm / level / lớp', async () => {
  eq([monthOf(Date.UTC(2026, 9, 31, 16, 59)), monthOf(Date.UTC(2026, 9, 31, 17, 0))], ['2026-10', '2026-11'], 'tháng theo giờ Việt Nam');
  eq(monthRange('2026-11').from.toISOString(), '2026-10-31T17:00:00.000Z');
  eq([monthRange('2026-13'), monthRange('x')], [null, null]);
  const w = await world();
  try {
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true });
    await w.admin.must('PATCH', `/classes/${w.p1.id}`, { unlockAll: true });
    const s3 = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Lê Gia Bảo', classId: w.r1.id });
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    const b = new Client(w.s.base); await b.login('chautb', 'chau123');
    const c = new Client(w.s.base); await c.login(s3.user.username, s3.password);
    const e = (stars) => ({ stars, done: stars > 0, attempts: 1, updatedAt: Date.now() });
    const sync = (cl, level, lessons, badges = {}) => cl.must('POST', '/data/sync', { ops: [{ t: 'progress', level, data: { ...emptyProgress(), updatedAt: Date.now(), lessons, badges } }] });
    await sync(a, 1, { '1-1-tien-len': e(1) });
    await sync(a, 1, { '1-1-tien-len': e(3) }, { 'first-step': 1 });
    await sync(a, 1, { '1-1-tien-len': e(2) }, { 'first-step': 1 });
    await sync(b, 3, { 'p1-1-xin-chao': e(3), 'p1-2-chao-ten': e(2) });
    await sync(c, 1, { '1-2-re-goc': e(1) });
    const ev = (await w.s.db.query('SELECT kind, `key`, points, stars FROM score_events WHERE user_id = ? ORDER BY id', [w.s1.user.id])).rows;
    eq(ev.map((x) => [x.kind, x.key, x.points, x.stars]), [['lesson', '1-1-tien-len', 10, 1], ['lesson', '1-1-tien-len', 20, 2], ['badge', 'first-step', 20, 0]], 'chỉ tính phần sao tăng thêm; gửi lại không cộng');
    // toàn trung tâm: bằng điểm thì ai đạt trước xếp trên
    const lb = await a.must('GET', '/leaderboard');
    eq(lb.rows.map((x) => [x.rank, x.name, x.points, x.me]), [[1, 'Nguyễn Minh Anh', 50, true], [2, 'Trần Bảo Châu', 50, false], [3, 'Lê Gia Bảo', 10, false]]);
    eq([lb.rows[0].stars, lb.rows[0].lessons, lb.rows[0].badges, lb.rows[0].className, lb.rows[0].level, lb.rows[1].stars, lb.rows[1].lessons], [3, 1, 1, 'Robotics 1A', 1, 5, 2]);
    ok(!('id' in lb.rows[0]) && !('username' in lb.rows[0]), 'không lộ mã / tên đăng nhập');
    eq([lb.me.rank, lb.total, lb.scope, lb.month, lb.month === monthOf(Date.now())], [1, 3, 'center', lb.current, true]);
    eq((await a.must('GET', '/leaderboard?limit=1')).rows.length, 1);
    // theo level / lớp của em (học sinh không xem lớp khác bằng cách sửa địa chỉ)
    const lv = await b.must('GET', '/leaderboard?scope=level&level=1');
    eq([lv.level, lv.rows.map((x) => x.name)], [3, ['Trần Bảo Châu']]);
    const cl = await c.must('GET', `/leaderboard?scope=class&classId=${w.p1.id}`);
    eq([cl.className, cl.rows.map((x) => x.name), cl.me.rank], ['Robotics 1A', ['Nguyễn Minh Anh', 'Lê Gia Bảo'], 2]);
    // giáo viên / admin xem mọi lớp, không có tên trong bảng
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');
    const tl = await ta.must('GET', `/leaderboard?scope=class&classId=${w.p1.id}`);
    eq([tl.className, tl.rows.map((x) => x.name), tl.me], ['Python 3B', ['Trần Bảo Châu'], null]);
    eq((await ta.get('/leaderboard?scope=class')).status, 404);
    eq((await w.admin.must('GET', '/leaderboard?scope=level&level=1')).rows.length, 2);
    // tài khoản bị khóa không hiện
    await w.admin.must('PATCH', `/users/${w.s2.user.id}`, { locked: true });
    eq((await a.must('GET', '/leaderboard')).rows.map((x) => x.name), ['Nguyễn Minh Anh', 'Lê Gia Bảo']);
    // tháng trước: 00:30 ngày 1/3 giờ Việt Nam thuộc tháng 3, 23:30 ngày 28/2 thuộc tháng 2
    await w.s.db.query(`INSERT INTO score_events (user_id, level, kind, \`key\`, points, stars, at) VALUES
      (?, 1, 'lesson', '1-1-tien-len', 30, 3, ?), (?, 1, 'lesson', '1-1-tien-len', 10, 1, ?)`,
    [s3.user.id, new Date('2025-02-28T17:30:00Z'), w.s1.user.id, new Date('2025-02-28T16:30:00Z')]);
    const mar = await a.must('GET', '/leaderboard?month=2025-03');
    eq([mar.month, mar.rows.map((x) => [x.name, x.points]), mar.me.rank, mar.me.points], ['2025-03', [['Lê Gia Bảo', 30]], null, 0]);
    eq((await a.must('GET', '/leaderboard?month=2025-02')).rows.map((x) => x.name), ['Nguyễn Minh Anh']);
    ok(mar.months.includes('2025-03') && mar.months.includes('2025-02') && mar.months[0] === mar.current, 'danh sách tháng, mới nhất trước');
    eq((await a.get('/leaderboard?month=2099-01')).data.error, 'badMonth');
    eq((await a.get('/leaderboard?month=abc')).data.error, 'badMonth');
    // học sinh chưa vào lớp: bảng "lớp em" trống
    const lone = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Võ Chưa Có Lớp', level: 1 });
    const lc = new Client(w.s.base); await lc.login(lone.user.username, lone.password);
    const nc = await lc.must('GET', '/leaderboard?scope=class');
    eq([nc.noClass, nc.rows, nc.me.rank], [true, [], null]);
    eq((await new Client(w.s.base).get('/leaderboard')).status, 401, 'chưa đăng nhập');
  } finally { await w.close(); }
});

test('chuyển dữ liệu bản cũ (PostgreSQL) sang MySQL: tệp .sql đầy đủ, nạp vào cơ sở dữ liệu trống, máy chủ dùng tiếp được; không nạp đè dữ liệu đang có', async () => {
  setHashCost(1024);
  const dir = mkdtempSync(join(tmpdir(), 'rn-convert-'));
  const target = await openDatabase({ memory: true });
  try {
    // dữ liệu của bản cũ: PostgreSQL nhúng (PGlite) với cấu trúc bản 2.2
    const { PGlite } = await import('@electric-sql/pglite');
    const pg = await PGlite.create(join(dir, 'db'));
    await pg.exec(readFileSync(join(root, 'tests', 'fixtures', 'pg-schema-2.2.sql'), 'utf8'));
    const hash = await hashPassword('mat-khau-cu-1');
    const prog = { xp: 30, lessons: { '1-1-tien-len': { stars: 3, done: true, updatedAt: 1700000000000 } }, badges: { 'first-step': 1700000000000 }, note: 'dòng 1\ndòng 2 "trích" \\ 🤖' };
    await pg.query("INSERT INTO classes (name, level, unlock_all, unlocked_lessons, note) VALUES ('Lớp Bà Rịa', 1, false, '[\"1-1-tien-len\"]'::jsonb, 'ghi chú')");
    await pg.query("INSERT INTO users (username, display_name, role, password_hash, level, class_id, locked, must_change_password, created_at, last_login_at) VALUES ($1, 'Lê Việt Quang', 'admin', $2, null, null, false, false, '2026-11-01T01:02:03.456Z', null), ('hs', 'Nguyễn Thị Hồng', 'student', $2, 1, 1, true, true, '2026-11-02T00:00:00Z', '2026-11-03T04:05:06.789Z')", ['quang', hash]);
    await pg.query("INSERT INTO class_teachers (class_id, teacher_id) VALUES (1, 1)");
    await pg.query("INSERT INTO user_docs (user_id, level, kind, key, data, client_at) VALUES (2, 1, 'progress', '', $1::jsonb, 1700000000000.5), (2, 1, 'project', 'du-an-1', '{\"id\":\"du-an-1\",\"name\":\"Rô-bô đi vòng\"}'::jsonb, 2)", [JSON.stringify(prog)]);
    await pg.query("INSERT INTO score_events (user_id, level, kind, key, points, stars, at) VALUES (2, 1, 'lesson', '1-1-tien-len', 30, 3, '2026-10-31T17:30:00Z'), (2, 1, 'badge', 'first-step', 20, 0, '2026-11-01T00:00:00Z')");
    await pg.query("INSERT INTO audit_log (actor_id, actor_name, actor_role, action, target_type, target_id, target_name, details) VALUES (1, 'Lê Việt Quang (quang)', 'admin', 'user.create', 'user', 2, 'Nguyễn Thị Hồng (hs)', '{\"role\":\"student\",\"level\":1}'::jsonb)");
    await pg.query("INSERT INTO meta (key, value) VALUES ('schema', '2'), ('admin_reset', 'abc')");
    await pg.close();

    const u = new URL(process.env.TEST_DATABASE_URL);
    u.pathname = '/' + target.database;
    const run = () => spawnSync(process.execPath, ['server/convert-to-mysql.mjs', '--from', join(dir, 'db'), '--out', join(dir, 'ra.sql'), '--import'], {
      cwd: root, encoding: 'utf8', env: { ...process.env, DATABASE_URL: u.toString(), DATA_DIR: dir, ALLOW_EPHEMERAL_DATA: '1' },
    });
    const r = run();
    eq(r.status, 0, 'chuyển + nạp: ' + r.stdout + r.stderr);
    ok(/2 tài khoản, 2 tài liệu học tập, 2 lượt điểm thi đua/.test(r.stdout), r.stdout);
    const sql = readFileSync(join(dir, 'ra.sql'), 'utf8');
    ok(sql.includes('CREATE TABLE IF NOT EXISTS users') && sql.includes('INSERT INTO `user_docs`') && sql.includes('START TRANSACTION;'), 'tệp .sql có cấu trúc + dữ liệu');

    const users = (await target.query('SELECT * FROM users ORDER BY id')).rows;
    eq(users.map((x) => [x.id, x.username, x.display_name, x.role, x.locked, x.must_change_password, x.class_id]), [[1, 'quang', 'Lê Việt Quang', 'admin', false, false, null], [2, 'hs', 'Nguyễn Thị Hồng', 'student', true, true, 1]]);
    eq([users[0].created_at.toISOString(), users[1].last_login_at.toISOString(), users[0].last_login_at], ['2026-11-01T01:02:03.456Z', '2026-11-03T04:05:06.789Z', null], 'thời gian giữ nguyên (UTC, mili giây)');
    ok(await verifyPassword('mat-khau-cu-1', users[1].password_hash), 'mật khẩu cũ vẫn đăng nhập được');
    const docs = (await target.query('SELECT kind, `key`, data, client_at FROM user_docs ORDER BY kind')).rows;
    eq(docs.map((d) => [d.kind, d.key, d.client_at]), [['progress', '', 1700000000000.5], ['project', 'du-an-1', 2]]);
    eq(canon(docs[0].data), canon(prog), 'JSON giữ nguyên (xuống dòng, dấu nháy, emoji)');
    eq((await target.query('SELECT name, unlocked_lessons, note FROM classes')).rows, [{ name: 'Lớp Bà Rịa', unlocked_lessons: ['1-1-tien-len'], note: 'ghi chú' }]);
    eq((await target.query('SELECT kind, points, at FROM score_events ORDER BY id')).rows.map((x) => [x.kind, x.points, x.at.toISOString()]), [['lesson', 30, '2026-10-31T17:30:00.000Z'], ['badge', 20, '2026-11-01T00:00:00.000Z']]);
    eq((await target.query('SELECT details FROM audit_log')).rows[0].details, { role: 'student', level: 1 });
    eq((await target.query('SELECT `key`, value FROM meta ORDER BY `key`')).rows.map((x) => [x.key, x.value]), [['admin_reset', 'abc'], ['schema', String(SCHEMA_VERSION)]]);
    eq(await migrate(target, { log: { info() {}, warn() {} } }), SCHEMA_VERSION, 'cấu trúc đã đủ: máy chủ không cần chạy migration');
    // id mới tiếp nối sau id cũ
    const ins = await target.query("INSERT INTO users (username, display_name, role, password_hash) VALUES ('moi', 'Mới', 'student', 'x')");
    eq(ins.insertId, 3);
    // cơ sở dữ liệu đích đã có tài khoản: không nạp (không ghi đè / trộn)
    const again = run();
    ok(again.status === 1 && /đã có 3 tài khoản/.test(again.stderr), 'lần hai bị từ chối: ' + again.stderr);
    eq((await target.query('SELECT count(*) AS n FROM users')).rows[0].n, 3);
  } finally {
    await target.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cấu hình cơ sở dữ liệu MySQL: production / nền tảng đám mây bắt buộc có DATABASE_URL; máy ở trung tâm đọc data/mysql.env, không có thì dùng mặc định; không cho thư mục tạm', () => {
  const appRoot = join(tmpdir(), '..', 'robonhi-app');
  const throwsCfg = (opts, re) => { let e = null; try { loadConfig({ appRoot, ...opts }); } catch (x) { e = x; } ok(e instanceof ConfigError && re.test(e.message), `${JSON.stringify(opts.env)} -> ${e && e.message}`); };
  throwsCfg({ env: { NODE_ENV: 'production' } }, /DATABASE_URL/);
  throwsCfg({ env: { NODE_ENV: 'production', DATA_DIR: '/data' } }, /DATABASE_URL/);
  throwsCfg({ env: { RENDER: 'true' } }, /Render/);
  throwsCfg({ env: { DATABASE_URL: 'postgres://u:p@h/rn' } }, /MySQL/);
  throwsCfg({ env: { DATABASE_URL: 'mysql://u@h/rn', DATA_DIR: join(tmpdir(), 'rn-data') } }, /thư mục tạm/);
  throwsCfg({ env: { PORT: 'abc' } }, /PORT/);
  const cloud = loadConfig({ appRoot, env: { NODE_ENV: 'production', DATABASE_URL: 'mysql://u:p@db/rn', RENDER: '1' } });
  eq([cloud.storage, cloud.dataDir, cloud.httpsPort, cloud.trustProxy, cloud.databaseSource], ['mysql', null, 0, true, 'env'], 'đám mây: không cần thư mục; không mở https nội bộ');
  const vol = loadConfig({ appRoot, env: { NODE_ENV: 'production', DATABASE_URL: 'mysql://x@db/rn', DATA_DIR: '/data', HTTPS_PORT: '0' } });
  eq([vol.dataDir, vol.backupDir, vol.httpsPort], [resolve('/data'), join(resolve('/data'), 'backups'), 0]);
  // máy ở trung tâm: chuỗi kết nối trong <thư mục dữ liệu>/mysql.env
  const dir = mkdtempSync(join(tmpdir(), 'rn-cfg-'));
  try {
    writeFileSync(join(dir, 'mysql.env'), '# chú thích\nDATABASE_URL=mysql://robonhi:mk-bi-mat@127.0.0.1:3306/robonhi\n');
    const local = loadConfig({ appRoot, env: { ALLOW_EPHEMERAL_DATA: '1' }, argv: ['--data', dir] });
    eq([local.databaseUrl, local.databaseSource, local.httpsPort, local.warnings], ['mysql://robonhi:mk-bi-mat@127.0.0.1:3306/robonhi', 'file', 8443, []]);
    ok(storageLabel(local).includes('***') && !storageLabel(local).includes('mk-bi-mat'), 'không in mật khẩu: ' + storageLabel(local));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const def = loadConfig({ appRoot, env: {} });
  eq([def.databaseUrl, def.databaseSource, def.dataDir], [DEFAULT_DATABASE_URL, 'default', join(appRoot, 'data')], 'không có gì: MySQL mặc định');
  ok(def.warnings.length === 1 && /DATABASE_URL/.test(def.warnings[0]));
  eq(loadConfig({ appRoot, env: { DATABASE_URL: 'mysql://a@b/c' }, argv: ['--data', '/srv/rn', '--port', '9000', '--https-port', '0'] }).dataDir, resolve('/srv/rn'));
});

test('migration (MySQL): đánh số liên tục, chỉ thêm không xóa, chạy lại an toàn, file lỗi giữa chừng không bị ghi nhận và chạy lại được, chặn cơ sở dữ liệu mới hơn', async () => {
  const files = listMigrations();
  eq(files.map((m) => m.version), files.map((_, i) => i + 1));
  eq(SCHEMA_VERSION, files.length);
  for (const m of files) {
    const sql = m.sql.replace(/--.*$/gm, '');
    ok(!/\bDROP\s+(TABLE|COLUMN|SCHEMA|DATABASE|INDEX)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b|\b(MODIFY|CHANGE)\s+COLUMN\b|\bRENAME\b/i.test(sql), `${m.file}: không có lệnh xóa / đổi kiểu / đổi tên`);
    ok(!/\bCREATE\s+TABLE\s+(?!IF NOT EXISTS)/i.test(sql), `${m.file}: CREATE TABLE có IF NOT EXISTS (chạy lại được)`);
    // MySQL không có "ADD COLUMN IF NOT EXISTS": file thêm cột chỉ được có đúng một câu lệnh (lỗi thì không đổi gì)
    if (/\bADD\s+(COLUMN|INDEX|KEY|CONSTRAINT)\b/i.test(sql)) eq(splitSql(sql).length, 1, `${m.file}: ALTER TABLE thêm cột phải nằm riêng một file`);
  }
  const quiet = { info() {}, warn() {} };
  const db = await openDatabase({ memory: true });
  try {
    const calls = [];
    eq(await migrate(db, { log: quiet, beforeMigrate: async (x) => calls.push(x) }), SCHEMA_VERSION);
    eq(calls, [], 'cơ sở dữ liệu mới: không cần sao lưu');
    eq((await db.query('SELECT version, name FROM schema_migrations ORDER BY version')).rows.map((r) => [r.version, r.name]), files.map((m) => [m.version, m.name]));
    await db.query("INSERT INTO users (username, display_name, role, password_hash, level) VALUES ('hs', 'HS', 'student', 'x', 1)");
    eq(await migrate(db, { log: quiet, beforeMigrate: async (x) => calls.push(x) }), SCHEMA_VERSION, 'chạy lại không làm gì');
    eq(calls, []);
    // nội dung file đã chạy bị sửa: chỉ cảnh báo
    const warned = [];
    await migrate(db, { log: { info() {}, warn: (m) => warned.push(m) }, migrations: files.map((m, i) => (i === 0 ? { ...m, checksum: 'khac' } : m)) });
    ok(warned.length === 1 && /0001_initial/.test(warned[0]), 'cảnh báo file migration bị sửa');
    // một file lỗi giữa chừng: không ghi nhận "đã chạy"; sửa xong chạy lại được (phần đã tạo được bỏ qua nhờ IF NOT EXISTS)
    const extra = { version: files.length + 1, name: '9999_thu', file: 'thu.sql', checksum: 'a' };
    let err = null;
    try { await migrate(db, { log: quiet, beforeMigrate: async (x) => calls.push(x), migrations: [...files, { ...extra, sql: 'CREATE TABLE IF NOT EXISTS thu_a (id INT); INSERT INTO bang_khong_co VALUES (1);' }] }); } catch (e) { err = e; }
    ok(err, 'migration lỗi thì báo lỗi');
    eq(calls, [{ from: files.length, to: files.length + 1 }], 'sao lưu trước khi nâng cấp dữ liệu đã có');
    eq((await db.query('SELECT max(version) AS v FROM schema_migrations')).rows[0].v, files.length, 'file lỗi không được ghi nhận');
    eq(await migrate(db, { log: quiet, migrations: [...files, { ...extra, sql: 'CREATE TABLE IF NOT EXISTS thu_a (id INT); CREATE TABLE IF NOT EXISTS thu_b (id INT);' }] }), files.length + 1);
    eq((await db.query("SELECT value FROM meta WHERE `key` = 'schema'")).rows[0].value, String(files.length + 1));
    eq((await db.query('SELECT count(*) AS n FROM users')).rows[0].n, 1, 'dữ liệu còn nguyên');
    // cơ sở dữ liệu thuộc bản mới hơn
    err = null;
    try { await migrate(db, { log: quiet, migrations: files }); } catch (e) { err = e; }
    ok(err && /phiên bản mới hơn/.test(err.message), 'không chạy trên cơ sở dữ liệu mới hơn');
  } finally { await db.close(); }
});

test('sao lưu MySQL: tệp .sql.gz hoàn chỉnh, nạp lại vào cơ sở dữ liệu trống được, giữ số bản giới hạn; thử lại khi cơ sở dữ liệu lỗi tạm thời', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rn-backup-'));
  const db = await openDatabase({ memory: true });
  const db2 = await openDatabase({ memory: true });
  try {
    await migrate(db, { log: { info() {}, warn() {} } });
    await db.query("INSERT INTO users (username, display_name, role, password_hash, locked) VALUES ('ad', 'Đỗ Thị Ánh', 'admin', 'x', true)");
    const doc = { a: 'dòng 1\ndòng 2;\n"x" \\ 🤖', n: [1, 2.5, null, true] };
    await db.query("INSERT INTO user_docs (user_id, level, kind, `key`, data, client_at) VALUES (1, 0, 'progress', '', ?, 1.5)", [JSON.stringify(doc)]);
    const files = [];
    for (let i = 0; i < 3; i++) files.push(await backupDatabase(db, dir, 'thu', { keep: 2 }));
    const left = readdirSync(dir);
    ok(left.length === 2 && left.every((f) => f.startsWith('robonhi-') && f.endsWith('.sql.gz')), 'giữ 2 bản, không có tệp tạm: ' + left);
    // nạp lại vào một cơ sở dữ liệu trống
    const text = gunzipSync(readFileSync(join(dir, left[0]))).toString('utf8');
    await db2.tx(async (q) => { for (const s of splitDump(text)) await q.query(s); });
    eq((await db2.query('SELECT username, display_name, locked FROM users')).rows, [{ username: 'ad', display_name: 'Đỗ Thị Ánh', locked: true }], 'khôi phục được từ bản sao lưu');
    eq(canon((await db2.query('SELECT data, client_at FROM user_docs')).rows), canon([{ data: doc, client_at: 1.5 }]));
    eq(await migrate(db2, { log: { info() {}, warn() {} } }), SCHEMA_VERSION, 'bản khôi phục có đủ cấu trúc');
  } finally { await db.close(); await db2.close(); rmSync(dir, { recursive: true, force: true }); }
  // lỗi tạm thời: thử lại; lỗi khác: không
  ok(isTransientDbError({ code: 'ER_LOCK_DEADLOCK' }) && isTransientDbError({ code: 'ECONNRESET' }) && isTransientDbError({ code: 'PROTOCOL_CONNECTION_LOST' }) && isTransientDbError({ message: "Can't add new command when connection is in closed state" }));
  ok(!isTransientDbError({ code: 'ER_DUP_ENTRY' }) && !isTransientDbError({ code: 'ER_NO_SUCH_TABLE' }) && !isTransientDbError(null));
  ok(isDuplicateError({ code: 'ER_DUP_ENTRY' }) && !isDuplicateError({ code: 'ER_LOCK_DEADLOCK' }));
  let n = 0;
  eq(await withRetry(async () => { if (++n < 3) { const e = new Error('x'); e.code = 'ER_LOCK_DEADLOCK'; throw e; } return 'ok'; }, { base: 1 }), 'ok');
  eq(n, 3, 'thử lại tới khi được');
  n = 0;
  let err = null;
  try { await withRetry(async () => { n++; const e = new Error('dup'); e.code = 'ER_DUP_ENTRY'; throw e; }, { base: 1 }); } catch (e) { err = e; }
  eq([n, err && err.code], [1, 'ER_DUP_ENTRY'], 'lỗi dữ liệu thì không thử lại');
});

test('máy chủ: /api/health; cơ sở dữ liệu lỗi tạm thời trả 503 (máy học sinh gửi lại sau); hai máy gửi cùng lúc không cộng điểm hai lần', async () => {
  const w = await world();
  try {
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true });
    const h = await new Client(w.s.base).must('GET', '/health');
    eq([h.ok, h.db, h.version], [true, 'memory', 'test']);
    // hai máy của cùng một em gửi tiến độ đầu tiên cùng lúc (cùng sao mới)
    const a = new Client(w.s.base), b = new Client(w.s.base);
    await a.login('anhnm', w.s1.password);
    await b.login('anhnm', w.s1.password);
    const e = (stars) => ({ stars, done: true, attempts: 1, updatedAt: Date.now() });
    const body = (lessons) => ({ ops: [{ t: 'progress', level: 1, data: { ...emptyProgress(), updatedAt: Date.now(), lessons, badges: { 'first-step': Date.now() } } }] });
    await Promise.all([a.must('POST', '/data/sync', body({ '1-1-tien-len': e(3) })), b.must('POST', '/data/sync', body({ '1-1-tien-len': e(3), '1-2-re-goc': e(1) }))]);
    const st = await a.must('GET', '/data/state');
    eq([st.progress.lessons['1-1-tien-len'].stars, st.progress.lessons['1-2-re-goc'].stars], [3, 1], 'gộp đủ cả hai máy');
    const ev = (await w.s.db.query('SELECT kind, `key`, points FROM score_events WHERE user_id = ? ORDER BY kind, `key`', [w.s1.user.id])).rows;
    eq(ev.map((x) => [x.kind, x.key, x.points]), [['badge', 'first-step', 20], ['lesson', '1-1-tien-len', 30], ['lesson', '1-2-re-goc', 10]], 'mỗi sao / huy hiệu chỉ cộng một lần');
    // cơ sở dữ liệu tạm thời không trả lời
    const db = w.s.app.ctx.db;
    const real = db.query;
    db.query = async () => { const x = new Error('Connection lost: The server closed the connection.'); x.code = 'PROTOCOL_CONNECTION_LOST'; throw x; };
    try {
      const r = await a.get('/leaderboard');
      eq([r.status, r.data.error], [503, 'dbUnavailable']);
      eq((await a.get('/health')).status, 503);
    } finally { db.query = real; }
    eq((await a.get('/leaderboard')).status, 200, 'hết lỗi thì chạy bình thường');
  } finally { await w.close(); }
});

test('https trong mạng nội bộ (để ghi âm): chứng chỉ gốc chỉ cho mạng nội bộ, chứng chỉ máy chủ theo IP, cookie Secure, tải chứng chỉ gốc không lộ khóa', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rn-tls-'));
  const s = await startTestServer();
  let srv = null;
  try {
    const tls = ensureTls(dir, { ips: ['192.168.1.20', '8.8.8.8'] });
    eq(tls.ips, ['127.0.0.1', '192.168.1.20'], 'chỉ ghi địa chỉ mạng nội bộ');
    const ca = new X509Certificate(tls.caCert), leaf = new X509Certificate(tls.cert);
    ok(ca.ca && !leaf.ca && leaf.checkIssued(ca) && leaf.checkIP('192.168.1.20') && leaf.checkHost('localhost'), 'chuỗi chứng chỉ');
    // khởi động lại: dùng lại chứng chỉ; đổi IP: tạo chứng chỉ máy chủ mới, giữ chứng chỉ gốc (máy học sinh không phải cài lại)
    eq(ensureTls(dir, { ips: ['192.168.1.20'] }).cert, tls.cert);
    const moved = ensureTls(dir, { ips: ['192.168.1.77'] });
    ok(moved.cert !== tls.cert && moved.caCert === tls.caCert, 'đổi IP');
    srv = createHttpsServer({ key: moved.key, cert: moved.cert }, s.app.handler);
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const req = (path, opts = {}) => new Promise((res) => {
      const rq = httpsRequest({ host: '127.0.0.1', port, path, ...opts }, (r) => { let d = ''; r.on('data', (x) => { d += x; }); r.on('end', () => res({ status: r.statusCode, body: d, cookie: (r.headers['set-cookie'] || [''])[0] })); });
      rq.on('error', (e) => res({ error: e.code }));
      if (opts.body) rq.write(opts.body);
      rq.end();
    });
    eq((await req('/api/status', { ca: moved.caCert })).status, 200, 'máy đã cài chứng chỉ gốc: kết nối an toàn');
    ok((await req('/api/status')).error, 'chưa cài chứng chỉ gốc: trình duyệt cảnh báo');
    const setup = await req('/api/setup', { ca: moved.caCert, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-RN': '1' }, body: JSON.stringify({ code: '123456', ...ADMIN }) });
    eq(setup.status, 200);
    ok(/;\s*Secure/.test(setup.cookie) && /HttpOnly/.test(setup.cookie), 'cookie phiên có Secure qua https: ' + setup.cookie);
    // chứng chỉ gốc không dùng được cho tên ngoài mạng nội bộ (ràng buộc tên): dù lộ khóa cũng không giả mạo được trang web khác
    const bad = createServerCert({ key: readFileSync(join(dir, 'ca-key.pem'), 'utf8'), cert: moved.caCert }, ['8.8.8.8'], { names: ['example.com'], anyIp: true });
    const srv2 = createHttpsServer({ key: bad.key, cert: bad.cert }, (q, r) => r.end('x'));
    await new Promise((r) => srv2.listen(0, '127.0.0.1', r));
    const evil = await new Promise((res) => { const rq = httpsRequest({ host: '127.0.0.1', port: srv2.address().port, path: '/', ca: moved.caCert, servername: 'example.com' }, (r) => { r.resume(); res({ status: r.statusCode }); }); rq.on('error', (e) => res({ error: e.code })); rq.end(); });
    await new Promise((r) => srv2.close(r));
    ok(evil.error, 'chứng chỉ ghi tên ngoài mạng nội bộ bị từ chối');
    // tải chứng chỉ gốc để cài (chỉ phần công khai)
    const c = new Client(s.base);
    eq((await c.req('GET', '/chung-chi-robonhi.crt', undefined, { raw: true })).status, 404, 'máy chủ không bật https: không có chứng chỉ');
    s.app.ctx.config.caCert = moved.caCert;
    const dl = await c.req('GET', '/chung-chi-robonhi.crt', undefined, { raw: true });
    eq([dl.status, dl.headers.get('content-type')], [200, 'application/x-x509-ca-cert']);
    ok(String(dl.data).includes('BEGIN CERTIFICATE') && !String(dl.data).includes('PRIVATE'), 'không lộ khóa riêng');
  } finally {
    if (srv) { srv.closeAllConnections && srv.closeAllConnections(); await new Promise((r) => srv.close(r)); }
    await s.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('máy chủ phục vụ ứng dụng: nén gzip, ETag (304), chặn đường dẫn ra ngoài, tiêu đề bảo mật', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rn-dist-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>RoboNhí</title>');
  writeFileSync(join(dir, 'app.js'), 'console.log("x");\n'.repeat(400));
  const s = await startTestServer({ distDir: dir });
  try {
    const r = await fetch(s.base + '/app.js', { headers: { 'Accept-Encoding': 'gzip' } });
    eq([r.status, r.headers.get('content-encoding'), r.headers.get('x-content-type-options')], [200, 'gzip', 'nosniff']);
    eq((await r.text()).length, 'console.log("x");\n'.length * 400, 'giải nén đúng');
    const again = await fetch(s.base + '/app.js', { headers: { 'If-None-Match': r.headers.get('etag') } });
    eq(again.status, 304);
    eq((await fetch(s.base + '/quan-tri')).status, 200, 'đường dẫn không đuôi -> trang chính');
    eq((await fetch(s.base + '/..%2f..%2fpackage.json')).status, 403);
    eq((await fetch(s.base + '/khong-co.js')).status, 404);
    eq((await fetch(s.base + '/api/khong-co')).status, 404);
    eq((await fetch(s.base + '/api/users', { method: 'PUT', headers: { 'X-RN': '1' } })).status, 405);
    const big = await fetch(s.base + '/api/auth/login', { method: 'POST', headers: { 'X-RN': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ x: 'a'.repeat(9 * 1024 * 1024) }) }).catch(() => ({ status: 413 }));
    eq(big.status, 413);
  } finally { await s.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('chuỗi kết nối MySQL: tài khoản, mật khẩu có ký tự đặc biệt, cổng mặc định, SSL, số kết nối', () => {
  const o = mysqlOptions('mysql://robonhi:m%40t%3Akhau@db.example.com:3307/truong?ssl=true', {});
  eq([o.host, o.port, o.user, o.password, o.database, o.ssl, o.timezone, o.charset], ['db.example.com', 3307, 'robonhi', 'm@t:khau', 'truong', { rejectUnauthorized: false }, 'Z', 'utf8mb4']);
  const d = mysqlOptions('mysql://root@localhost/robonhi', {});
  eq([d.port, d.password, d.ssl, d.connectionLimit], [3306, '', undefined, 10]);
  eq(mysqlOptions('mysql://u@h/x?sslmode=verify-full', {}).ssl, {});
  eq(mysqlOptions('mysql://u@h/x', { DATABASE_SSL: '1' }).ssl, { rejectUnauthorized: false });
  eq(mysqlOptions('mysql://u@h/x', { DATABASE_POOL: '3' }).connectionLimit, 3);
  let err = null;
  try { mysqlOptions('postgres://u:p@h/x', {}); } catch (e) { err = e; }
  ok(err && /mysql:\/\//.test(err.message), 'chuỗi kết nối không phải MySQL thì báo rõ');
  eq(splitSql("CREATE TABLE a (x TEXT DEFAULT ('a;b')); -- chú thích; có dấu chấm phẩy\nINSERT INTO a VALUES ('c\\'d;'), (\"e;f\");"), ["CREATE TABLE a (x TEXT DEFAULT ('a;b'))", "INSERT INTO a VALUES ('c\\'d;'), (\"e;f\")"]);
});

test('MySQL: luồng đầy đủ với nhiều kết nối song song — lớp, giáo viên, tạo hàng loạt, khóa bài, đồng bộ, bảng xếp hạng, báo cáo, nhật ký', async () => {
  const s = await startTestServer();
  try {
    eq(s.db.kind, 'memory');
    const admin = new Client(s.base);
    await admin.must('POST', '/setup', { code: '123456', ...ADMIN });
    const cls = (await admin.must('POST', '/classes', { name: 'Lớp MySQL', level: 2, unlocked: ['sc-1-1-xin-chao'] })).class;
    eq(cls.unlocked, ['sc-1-1-xin-chao']);
    eq((await admin.post('/classes', { name: 'lớp mysql', level: 1 })).data.error, 'classNameTaken', 'tên lớp không phân biệt hoa / thường');
    eq((await admin.post('/classes', { name: 'Lop MySQL', level: 1 })).status, 200, 'nhưng có phân biệt dấu');
    const t = await admin.must('POST', '/users', { role: 'teacher', displayName: 'GV Bích', username: 'gvbich', password: 'gvbich-1234', classIds: [cls.id] });
    await admin.must('POST', '/users', { role: 'teacher', displayName: 'GV An', username: 'gvan', password: 'gvan-12345', classIds: [cls.id] });
    const bulk = await admin.must('POST', '/users/bulk', { rows: [{ displayName: 'Học Sinh Một' }, { displayName: 'Học Sinh Hai' }], defaults: { classId: cls.id } });
    eq(bulk.created.map((c) => [c.user.username, c.user.level, c.user.teachers.map((x) => x.name)]), [['moths', 2, ['GV An', 'GV Bích']], ['haihs', 2, ['GV An', 'GV Bích']]], 'giáo viên sắp xếp theo tên');
    eq((await admin.post('/users', { role: 'student', displayName: 'Trùng', username: 'MOTHS', classId: cls.id })).status, 409, 'tên đăng nhập không phân biệt hoa / thường');
    const tc = new Client(s.base);
    await tc.login('GVBICH', 'gvbich-1234');
    eq((await tc.must('GET', '/users')).users.length, 2);
    eq((await tc.must('GET', '/users?q=MỘT')).users.map((u) => u.username), ['moths'], 'tìm không phân biệt hoa / thường');
    const st = new Client(s.base);
    await st.login('moths', bulk.created[0].password);
    // 5 lần gửi song song từ nhiều máy: không lỗi khóa, không cộng điểm trùng
    const e = (stars) => ({ stars, done: true, updatedAt: 1 });
    await Promise.all([1, 2, 3, 4, 5].map((i) => st.must('POST', '/data/sync', { ops: [
      { t: 'progress', level: 2, data: { ...emptyProgress(), updatedAt: i, lessons: { 'sc-1-1-xin-chao': e(3), 'sc-1-2-di-dao': e(3) } } },
      { t: 'stage', level: 2, key: 'p1', data: { id: 'p1', updatedAt: i, name: 'bản ' + i } },
    ] })));
    const state = await st.must('GET', '/data/state');
    eq([state.progress.xp, state.stages.length, state.stages[0].name], [30, 1, 'bản 5'], 'bài chưa mở không được ghi sao; dự án giữ bản sửa sau cùng');
    await st.must('POST', '/data/sync', { ops: [{ t: 'stage', level: 2, key: 'p1', data: { id: 'p1', updatedAt: 3, name: 'bản cũ gửi muộn' } }] });
    eq((await st.must('GET', '/data/state')).stages[0].name, 'bản 5', 'bản cũ gửi muộn không ghi đè');
    const lb = await st.must('GET', '/leaderboard');
    eq([lb.rows.length, lb.rows[0].points, lb.rows[0].lessons, lb.rows[0].me, lb.me.rank], [1, 30, 1, true, 1]);
    eq((await admin.must('GET', '/reports/progress')).rows.find((r) => r.username === 'moths').stars, 3);
    ok((await admin.must('GET', '/audit')).entries.length >= 5);
    eq((await admin.must('GET', '/audit?q=GV BÍCH')).entries[0].targetName, `${t.user.displayName} (gvbich)`);
    const classes = (await admin.must('GET', '/classes')).classes;
    eq(classes.find((c) => c.id === cls.id).teachers.map((x) => x.name), ['GV An', 'GV Bích']);
    eq((await tc.must('GET', '/classes')).classes.map((c) => c.name), ['Lớp MySQL'], 'giáo viên chỉ thấy lớp mình');
    // đổi level cả lớp kèm học sinh
    const moved = await admin.must('PATCH', `/classes/${cls.id}`, { level: 3, applyLevelToStudents: true });
    eq(moved.class.level, 3);
    eq((await admin.must('GET', '/audit?action=class.update')).entries[0].details.studentsLevelChanged, 2);
  } finally {
    await s.close();
  }
});

test('quên mật khẩu admin (máy chủ đám mây): ADMIN_RESET_PASSWORD đặt lại một lần, bắt đổi mật khẩu; khởi động lại không đặt lại nữa', async () => {
  setHashCost(1024);
  const quiet = { log() {}, warn() {}, error() {} };
  const db = await openDatabase({ memory: true });
  const boot = async (config) => {
    const app = await createApp({ db, config: { version: 't', ...config }, log: quiet });
    const server = createServer(app.handler);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    return { app, base: 'http://127.0.0.1:' + server.address().port, stop: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
  };
  let x = await boot({ adminUsername: 'boss', adminPassword: 'mat-khau-cu-1' });
  await x.stop();
  x = await boot({ adminUsername: 'boss', adminResetPassword: 'mat-khau-moi-2' });
  eq(x.app.ctx.passwordReset, 'boss');
  const u = await new Client(x.base).login('boss', 'mat-khau-moi-2');
  eq(u.mustChangePassword, true, 'phải đặt mật khẩu mới');
  eq((await new Client(x.base).post('/auth/login', { username: 'boss', password: 'mat-khau-cu-1' })).status, 401);
  const c = new Client(x.base);
  await c.login('boss', 'mat-khau-moi-2');
  await c.must('POST', '/me/password', { current: 'mat-khau-moi-2', next: 'mat-khau-cua-toi' });
  await x.stop();
  x = await boot({ adminUsername: 'boss', adminResetPassword: 'mat-khau-moi-2' });
  eq(x.app.ctx.passwordReset, undefined, 'giá trị cũ không áp dụng lại');
  await new Client(x.base).login('boss', 'mat-khau-cua-toi');
  await x.stop();
  await db.close();
});

test('trang Tổng quan: ghi lượt làm bài khi đồng bộ (chỉ phần tăng thêm), 15 ngày theo giờ Việt Nam, lượt gần đây, bài làm nhiều; giáo viên chỉ thấy lớp mình', async () => {
  eq(attemptEvents({ lessons: { a: { attempts: 2, stars: 1 } } }, { lessons: { a: { attempts: 5, stars: 2, done: true }, b: { attempts: 0 }, c: { attempts: 1 } } }),
    [{ lesson: 'a', attempts: 3, stars: 2, passed: true }, { lesson: 'c', attempts: 1, stars: 0, passed: false }]);
  const w = await world();
  try {
    await w.admin.must('PATCH', `/classes/${w.r1.id}`, { unlockAll: true });
    await w.admin.must('PATCH', `/classes/${w.p1.id}`, { unlockAll: true });
    const s3 = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Lê Gia Bảo', classId: w.p1.id, level: 1 });
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    const c = new Client(w.s.base); await c.login(s3.user.username, s3.password);
    const e = (stars, attempts) => ({ stars, done: stars > 0, attempts, updatedAt: Date.now() });
    const sync = (cl, level, lessons) => cl.must('POST', '/data/sync', { ops: [{ t: 'progress', level, data: { ...emptyProgress(), updatedAt: Date.now(), lessons } }] });
    await sync(a, 1, { '1-1-tien-len': e(0, 2) });
    await sync(a, 1, { '1-1-tien-len': e(3, 4), '1-2-re-goc': e(1, 1) });
    await sync(a, 1, { '1-1-tien-len': e(3, 3) });                       // bản cũ gửi lại: không tính thêm
    await sync(c, 1, { '1-1-tien-len': e(2, 1) });
    await sync(c, 1, { 'khong-co-bai-nay': e(3, 9) });                   // bài không có thật: không ghi
    const rows = (await w.s.db.query('SELECT user_id, lesson, attempts, stars, passed FROM lesson_attempts ORDER BY id')).rows;
    eq(rows.map((x) => [x.user_id, x.lesson, x.attempts, x.stars, x.passed]), [
      [w.s1.user.id, '1-1-tien-len', 2, 0, false], [w.s1.user.id, '1-1-tien-len', 2, 3, true], [w.s1.user.id, '1-2-re-goc', 1, 1, true], [s3.user.id, '1-1-tien-len', 1, 2, true]]);
    // một lượt hôm qua (giờ Việt Nam) để kiểm tra biểu đồ theo ngày
    await w.s.db.query('UPDATE lesson_attempts SET at = ? WHERE id = (SELECT id FROM (SELECT MIN(id) AS id FROM lesson_attempts) x)', [new Date(Date.now() - 86400_000)]);

    const ov = await w.admin.must('GET', '/reports/overview');
    eq([ov.students.total, ov.students.activeWeek, ov.attempts.total, ov.attempts.today, ov.attempts.learners], [3, 2, 6, 4, 2]);
    eq(ov.daily.length, 15);
    const todayVN = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    eq([ov.daily[14].date, ov.daily[14].attempts, ov.daily[13].attempts], [todayVN, 4, 2], 'hôm nay / hôm qua theo giờ Việt Nam');
    eq(ov.daily.slice(0, 13).every((d) => d.attempts === 0), true);
    eq(ov.recent.map((x) => [x.user.displayName, x.lesson, x.stars]), [['Lê Gia Bảo', '1-1-tien-len', 2], ['Nguyễn Minh Anh', '1-2-re-goc', 1], ['Nguyễn Minh Anh', '1-1-tien-len', 3], ['Nguyễn Minh Anh', '1-1-tien-len', 0]]);
    ok(ov.recent[0].at > 0 && ov.recent[0].user.avatar >= 0, 'có giờ, hình đại diện');
    eq(ov.top.map((x) => [x.lesson, x.attempts, x.learners]), [['1-1-tien-len', 5, 2], ['1-2-re-goc', 1, 1]]);
    // giáo viên lớp Robotics 1A: chỉ học sinh lớp mình
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');
    const ot = await ta.must('GET', '/reports/overview');
    eq([ot.students.total, ot.attempts.total, ot.recent.map((x) => x.user.displayName)], [1, 5, ['Nguyễn Minh Anh', 'Nguyễn Minh Anh', 'Nguyễn Minh Anh']]);
    // học sinh không xem được; xóa học sinh thì lượt làm của em cũng không còn
    eq((await a.get('/reports/overview')).status, 403);
    await w.admin.must('DELETE', `/users/${s3.user.id}`);
    eq((await w.admin.must('GET', '/reports/overview')).attempts.total, 5);
  } finally { await w.close(); }
});

test('góc sức khỏe: cài đặt (thầy cô / quản trị sửa, học sinh chỉ đọc), số liệu theo ngày (giữ giá trị lớn nhất, chỉ ngày gần đây, chỉ học sinh), thống kê chung ở Tổng quan', async () => {
  const w = await world();
  try {
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    const d0 = await a.must('GET', '/health/settings');
    eq([d0.settings.eyeOn, d0.settings.eyeEvery, d0.settings.moveEvery, d0.settings.checkinOn, d0.settings.limitOn], [true, 20, 50, true, false], 'mặc định');
    eq((await a.put('/health/settings', { settings: { eyeEvery: 15 } })).status, 403, 'học sinh không sửa được');
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');
    const saved = await ta.must('PUT', '/health/settings', { settings: { eyeEvery: 15, moveEvery: 60, limitOn: true, dailyLimit: 120, eyeOn: true, moveOn: false, checkinOn: false, la: 'x' } });
    eq(saved.settings, { eyeOn: true, eyeEvery: 15, moveOn: false, moveEvery: 60, checkinOn: false, limitOn: true, dailyLimit: 120 }, 'giáo viên sửa được; giá trị lạ bị bỏ');
    eq((await a.must('GET', '/health/settings')).settings.eyeEvery, 15, 'học sinh đọc được cài đặt mới');
    eq((await ta.put('/health/settings', { settings: 'x' })).status, 400);
    eq((await w.admin.must('GET', '/audit?action=health.')).entries.length, 1, 'ghi nhật ký');

    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    const old = new Date(Date.now() + 7 * 3600_000 - 10 * 86400_000).toISOString().slice(0, 10);
    const send = (cl, body) => cl.post('/health/daily', { day: today, learnedSec: 0, breaksOffered: 0, breaksDone: 0, exercisesDone: 0, ...body });
    eq((await send(a, { learnedSec: 1800, breaksOffered: 2, breaksDone: 1, exercisesDone: 1 })).status, 200);
    eq((await send(a, { learnedSec: 1200, breaksOffered: 1, breaksDone: 1, exercisesDone: 0 })).status, 200, 'bản cũ gửi lại: không giảm');
    eq((await send(a, { learnedSec: 2400, breaksOffered: 3, breaksDone: 9, exercisesDone: 2 })).status, 200);
    const row = (await w.s.db.query('SELECT day, learned_sec, breaks_offered, breaks_done, exercises_done FROM health_daily WHERE user_id = ?', [w.s1.user.id])).rows;
    eq(row.map((x) => [x.day, x.learned_sec, x.breaks_offered, x.breaks_done, x.exercises_done]), [[today, 2400, 3, 3, 2]], 'giữ giá trị lớn nhất; số đã nghỉ không vượt số lần nhắc');
    eq((await a.post('/health/daily', { day: old, learnedSec: 60 })).status, 400, 'ngày quá cũ');
    eq((await a.post('/health/daily', { day: today, learnedSec: -5 })).status, 400, 'số âm');
    eq((await a.post('/health/daily', { day: 'hom-nay', learnedSec: 5 })).status, 400);
    const st = await ta.must('POST', '/health/daily', { day: today, learnedSec: 999 });
    eq(st.stored, false, 'thầy cô dùng thử: không ghi');
    eq((await new Client(w.s.base).post('/health/daily', { day: today, learnedSec: 5 })).status, 401);

    // học sinh thứ hai (lớp khác) để kiểm tra phạm vi của giáo viên
    const s3 = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Lê Gia Bảo', classId: w.p1.id, level: 1 });
    const c = new Client(w.s.base); await c.login(s3.user.username, s3.password);
    eq((await send(c, { learnedSec: 600, breaksOffered: 1, breaksDone: 0 })).status, 200);
    const ov = await w.admin.must('GET', '/reports/overview');
    eq([ov.health.learners, ov.health.sessions, ov.health.avgSessionSec, ov.health.breaksOffered, ov.health.breaksDone, ov.health.breakRate], [2, 2, 1500, 4, 3, 75]);
    const ot = await ta.must('GET', '/reports/overview');
    eq([ot.health.learners, ot.health.avgSessionSec, ot.health.breakRate], [1, 2400, 100], 'giáo viên chỉ thấy lớp mình');
    // xóa học sinh thì số liệu của em cũng không còn
    await w.admin.must('DELETE', `/users/${s3.user.id}`);
    eq((await w.admin.must('GET', '/reports/overview')).health.learners, 1);
    // chưa có số liệu: tỉ lệ để trống (không chia cho 0)
    await w.s.db.query('DELETE FROM health_daily');
    const empty = (await w.admin.must('GET', '/reports/overview')).health;
    eq([empty.sessions, empty.avgSessionSec, empty.breakRate], [0, 0, null]);
  } finally { await w.close(); }
});

test('lần chạy bài + bóng ma (2.21.0-beta.10): chỉ học sinh ghi, gửi lại không trùng, kiểm tra dữ liệu, bóng ma chỉ của bạn cùng lớp', async () => {
  const w = await world();
  try {
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    // bạn cùng lớp 1A và một bạn lớp khác (3B)
    const s3 = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Lê Gia Bảo', classId: w.r1.id });
    const b = new Client(w.s.base); await b.login(s3.user.username, s3.password);
    const c = new Client(w.s.base); await c.login(w.s2.user.username, 'chau123');
    const path = [[0, 100, 100, 0], [30, 100, 115, 0], [60, 100, 130, 0]];
    const run = (over) => ({ clientId: 'run-' + Math.random().toString(36).slice(2, 12), lesson: 'l1-01', level: 1, variant: 0, mode: 'blocks', passed: true, stars: 3, durationDs: 40, commands: 2, collisions: 0, code: 'robot.forward(30)', path, summary: { end: 'finished' }, ...over });
    const first = run({ durationDs: 52, stars: 2 });
    eq((await a.must('POST', '/runs', first)).stored, true);
    eq((await a.must('POST', '/runs', first)).stored, false, 'gửi lại cùng clientId: không ghi trùng');
    await a.must('POST', '/runs', run({ durationDs: 45, stars: 3 }));
    await a.must('POST', '/runs', run({ durationDs: 30, passed: false }));
    await b.must('POST', '/runs', run({ durationDs: 38 }));
    await c.must('POST', '/runs', run({ durationDs: 20 }));
    eq(Number((await w.s.db.query('SELECT COUNT(*) AS n FROM lesson_runs')).rows[0].n), 5);
    // dữ liệu xấu
    eq((await a.post('/runs', run({ lesson: '../x' }))).status, 400);
    eq((await a.post('/runs', run({ path: [[0, 'x', 1, 2]] }))).status, 400);
    eq((await a.post('/runs', run({ path: [[5, 1, 1, 0], [2, 1, 1, 0]] }))).status, 400, 'nhịp giảm');
    eq((await a.post('/runs', run({ durationDs: -1 }))).status, 400);
    eq((await a.post('/runs', run({ clientId: 'x' }))).status, 400);
    eq((await a.post('/runs', run({ code: 'x'.repeat(20001) }))).status, 400);
    eq((await new Client(w.s.base).post('/runs', run())).status, 401);
    // thầy cô dùng thử: không ghi
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');
    eq((await ta.must('POST', '/runs', run())).stored, false);

    const ga = await a.must('GET', '/ghosts?lesson=l1-01&variant=0');
    eq([ga.mine.durationDs, ga.mine.stars], [45, 3], 'lần tốt nhất của mình: nhiều sao trước, rồi nhanh nhất (lần sai không tính)');
    eq(ga.mine.path, path);
    eq(ga.classmates.map((x) => [x.name, x.durationDs]), [['Lê Gia Bảo', 38]], 'chỉ bạn cùng lớp, không có mình, không có lớp khác');
    const gt = await ta.must('GET', `/ghosts?lesson=l1-01&classId=${w.r1.id}`);
    eq(gt.classmates.map((x) => x.durationDs).sort(), [38, 45], 'giáo viên xem lớp mình');
    eq((await ta.get(`/ghosts?lesson=l1-01&classId=${w.p1.id}`)).status, 400, 'lớp không phụ trách: từ chối');
    eq((await a.get('/ghosts?lesson=')).status, 400);
    eq((await a.must('GET', '/ghosts?lesson=l1-01&variant=1')).mine, null, 'biến thể sân khác');
    // khóa tài khoản: không hiện làm bóng ma; xóa học sinh: lần chạy cũng bị xóa
    await w.admin.must('PATCH', `/users/${s3.user.id}`, { locked: true });
    eq((await a.must('GET', '/ghosts?lesson=l1-01')).classmates.length, 0);
    await w.admin.must('DELETE', `/users/${s3.user.id}`);
    eq(Number((await w.s.db.query('SELECT COUNT(*) AS n FROM lesson_runs WHERE user_id = ?', [s3.user.id])).rows[0].n), 0);
  } finally { await w.close(); }
});

test('bình luận trong bài tập (2.21.0-beta.16): đăng nhập mới bình luận được, kèm huy hiệu + danh hiệu của người viết, giới hạn độ dài / tốc độ, tác giả xoá được của mình, thầy cô ẩn được của mọi người', async () => {
  const w = await world();
  try {
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    const c = new Client(w.s.base); await c.login(w.s2.user.username, 'chau123');
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');
    // huy hiệu của em Anh (tiến độ level của em)
    await w.s.db.query("INSERT INTO user_docs (user_id, level, kind, `key`, data, client_at, updated_at) VALUES (?, ?, 'progress', '', ?, 1, NOW(3))",
      [w.s1.user.id, w.s1.user.level || 1, JSON.stringify({ badges: { 'first-step': 100, 'star-collector': 200 }, titles: { robotics: 'first-step' }, updatedAt: 1 })]);
    eq((await new Client(w.s.base).post('/comments', { lesson: '1-1-tien-len', body: 'xin chào' })).status, 401);
    eq((await a.post('/comments', { lesson: '../x', body: 'a' })).status, 400);
    eq((await a.post('/comments', { lesson: '1-1-tien-len', body: '   \n ' })).data.error, 'emptyComment');
    eq((await a.post('/comments', { lesson: '1-1-tien-len', body: 'x'.repeat(501) })).data.error, 'commentTooLong');
    const p1 = await a.must('POST', '/comments', { lesson: '1-1-tien-len', body: '  Bài này dễ quá!\n\n\n\nCó ai đi 130 cm không?\u0007 ' });
    ok(p1.id > 0);
    const fast = await a.post('/comments', { lesson: '1-1-tien-len', body: 'lần nữa' });
    eq([fast.status, fast.data.error], [429, 'commentTooFast'], 'gửi liên tiếp quá nhanh');
    await c.must('POST', '/comments', { lesson: '1-1-tien-len', body: 'Mình đi 130 cm là tới đích' });
    await c.must('POST', '/comments', { lesson: '2-1-dung-truoc-tuong', body: 'bài khác' }).catch(() => {});
    const list = await a.must('GET', '/comments?lesson=1-1-tien-len');
    eq(list.comments.map((x) => x.body), ['Bài này dễ quá!\n\nCó ai đi 130 cm không?', 'Mình đi 130 cm là tới đích'], 'đúng bài, cũ trước mới sau, nội dung được làm sạch');
    const mine = list.comments[0];
    eq([mine.mine, mine.author.name, mine.author.role], [true, 'Nguyễn Minh Anh', 'student']);
    eq(mine.author.badges, ['star-collector', 'first-step'], 'huy hiệu: mới đạt trước');
    eq(mine.author.titles, { robotics: 'first-step' });
    eq(list.comments[1].author.badges, [], 'chưa có huy hiệu');
    eq(list.canModerate, false);
    // luồng trực tiếp: phải đăng nhập; người đang xem bài nhận ngay sự kiện xoá
    eq((await fetch(w.s.base + '/api/comments/live?lesson=1-1-tien-len')).status, 401);
    const ac = new AbortController();
    const liveRes = await fetch(w.s.base + '/api/comments/live?lesson=1-1-tien-len', { headers: { Cookie: c.cookie }, signal: ac.signal });
    eq([liveRes.status, liveRes.headers.get('content-type').split(';')[0], /no-transform/.test(liveRes.headers.get('cache-control'))], [200, 'text/event-stream', true]);
    const reader = liveRes.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    const nextEvent = async () => {
      for (;;) {
        const m = buf.match(/event: comments\ndata: (.*)\n\n/);
        if (m) { buf = buf.slice(buf.indexOf(m[0]) + m[0].length); return JSON.parse(m[1]); }
        const { value, done } = await Promise.race([reader.read(), new Promise((_, rej) => setTimeout(() => rej(new Error('không nhận được sự kiện')), 5000))]);
        if (done) throw new Error('luồng đóng');
        buf += dec.decode(value, { stream: true });
      }
    };
    // xoá: người khác không được, tác giả được — xoá hẳn khỏi cơ sở dữ liệu
    eq((await c.del(`/comments/${p1.id}`)).status, 403);
    await a.must('DELETE', `/comments/${p1.id}`);
    eq(await nextEvent(), { type: 'del', id: p1.id }, 'người đang xem nhận ngay sự kiện xoá');
    eq(Number((await w.s.db.query('SELECT COUNT(*) AS n FROM lesson_comments WHERE id = ?', [p1.id])).rows[0].n), 0, 'xoá hẳn trong cơ sở dữ liệu');
    eq((await c.must('GET', '/comments?lesson=1-1-tien-len')).comments.length, 1);
    // thầy cô xoá được bình luận của học sinh (ghi nhật ký), mọi người thấy biến mất ngay
    const tl = await ta.must('GET', '/comments?lesson=1-1-tien-len');
    eq([tl.canModerate, tl.comments.length], [true, 1]);
    await ta.must('DELETE', `/comments/${tl.comments[0].id}`);
    eq(await nextEvent(), { type: 'del', id: tl.comments[0].id });
    eq((await a.must('GET', '/comments?lesson=1-1-tien-len')).comments.length, 0);
    eq(Number((await w.s.db.query("SELECT COUNT(*) AS n FROM lesson_comments WHERE lesson = '1-1-tien-len'")).rows[0].n), 0);
    eq((await w.admin.must('GET', '/audit?action=comment.')).entries.map((e) => e.action), ['comment.delete'], 'thầy cô xoá bình luận: ghi nhật ký');
    // bình luận mới cũng được đẩy ngay
    const p3 = await w.admin.must('POST', '/comments', { lesson: '1-1-tien-len', body: 'Bình luận mới' });
    eq(await nextEvent(), { type: 'add', id: p3.id });
    ac.abort();
    eq((await a.del('/comments/999999')).status, 404);
    // từ tục tĩu / khiếm nhã: che bằng dấu * khi trả về cho mọi người (không trả nguyên văn, kể cả thầy cô)
    const bad = await ta.must('POST', '/comments', { lesson: 'p1-1-xin-chao', body: 'Bài này khó vcl, đi ngủ thôi' });
    eq(bad.masked, true, 'báo cho người gửi là có từ bị che');
    const sl = await c.must('GET', '/comments?lesson=p1-1-xin-chao');
    eq([sl.comments[0].body, sl.comments[0].masked, sl.comments[0].raw], ['Bài này khó ***, đi ngủ thôi', true, undefined]);
    const tl2 = await ta.must('GET', '/comments?lesson=p1-1-xin-chao');
    eq([tl2.comments[0].body, tl2.comments[0].raw], ['Bài này khó ***, đi ngủ thôi', undefined]);
    // xoá tài khoản: bình luận cũng đi theo
    await w.admin.must('DELETE', `/users/${w.s1.user.id}`);
    eq(Number((await w.s.db.query('SELECT COUNT(*) AS n FROM lesson_comments WHERE user_id = ?', [w.s1.user.id])).rows[0].n), 0);
  } finally { await w.close(); }
});

test('thầy cô xem quá trình giải bài (2.21.0-beta.17): tổng quan theo lớp (đạt ở lần thứ mấy), gom các lần sai giống nhau, lịch sử từng lần chạy; chỉ lớp mình phụ trách', async () => {
  const w = await world();
  try {
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    const s3 = await w.admin.must('POST', '/users', { role: 'student', displayName: 'Lê Gia Bảo', classId: w.r1.id });
    const b = new Client(w.s.base); await b.login(s3.user.username, s3.password);
    const c = new Client(w.s.base); await c.login(w.s2.user.username, 'chau123');   // lớp khác (3B)
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');        // dạy lớp 1A
    let k = 0;
    const run = (over) => ({ clientId: 'rp-' + (++k) + '-' + Math.random().toString(36).slice(2, 8), lesson: '2-1-dung-truoc-tuong', level: 1, variant: 0, mode: 'blocks', passed: false, stars: 0, durationDs: 50, commands: 1, collisions: 0, code: 'robot.drive_for("forward", 95, "cm")', path: [[0, 100, 40, 0], [60, 100, 80, 0]], summary: { end: { reason: 'finished' } }, signature: 'stopNearWall', ...over });
    // Anh: sai 2 lần (cùng lỗi) rồi đạt; Bảo: sai 1 lần cùng lỗi + 1 lần đâm tường; Châu (lớp khác): sai
    await a.must('POST', '/runs', run({}));
    await a.must('POST', '/runs', run({ code: 'robot.drive_for("forward", 120, "cm")' }));
    await a.must('POST', '/runs', run({ passed: true, stars: 3, signature: '', code: 'robot.drive_until("forward", "object")' }));
    await b.must('POST', '/runs', run({}));
    await b.must('POST', '/runs', run({ collisions: 2 }));
    await c.must('POST', '/runs', run({}));
    eq((await a.get('/runs/overview?lesson=2-1-dung-truoc-tuong')).status, 403, 'học sinh không xem được');
    const ov = await ta.must('GET', '/runs/overview?lesson=2-1-dung-truoc-tuong');
    eq(ov.runs, 5, 'chỉ học sinh lớp mình (không có Châu)');
    eq(ov.students.map((x) => [x.name, x.runs, x.passed, x.firstPass, x.bestStars, x.failed]), [['Lê Gia Bảo', 2, false, null, 0, 2], ['Nguyễn Minh Anh', 3, true, 3, 3, 2]]);
    eq(ov.clusters.map((x) => [x.signature, x.crash, x.runs, x.students.map((y) => y.name).sort()]), [
      ['stopNearWall', false, 3, ['Lê Gia Bảo', 'Nguyễn Minh Anh']],
      ['stopNearWall', true, 1, ['Lê Gia Bảo']],
    ], 'gom lỗi giống nhau, nhóm đông nhất trước');
    ok(ov.clusters[0].exampleRunId > 0 && ov.clusters[0].exampleUserId);
    eq((await ta.get(`/runs/overview?lesson=2-1-dung-truoc-tuong&classId=${w.p1.id}`)).status, 400, 'lớp không phụ trách');
    eq((await w.admin.must('GET', '/runs/overview?lesson=2-1-dung-truoc-tuong')).runs, 6, 'quản trị: mọi học sinh');
    eq((await w.admin.must('GET', `/runs/overview?lesson=2-1-dung-truoc-tuong&classId=${w.p1.id}`)).runs, 1);
    // lịch sử của một em: đủ code + đường đi, cũ trước mới sau
    const h = await ta.must('GET', `/runs/history?lesson=2-1-dung-truoc-tuong&userId=${w.s1.user.id}`);
    eq(h.student.name, 'Nguyễn Minh Anh');
    eq(h.runs.map((x) => [x.passed, x.code.includes('until')]), [[false, false], [false, false], [true, true]]);
    eq(h.runs[0].path, [[0, 100, 40, 0], [60, 100, 80, 0]]);
    eq(h.runs[0].summary.end.reason, 'finished');
    eq((await ta.get(`/runs/history?lesson=2-1-dung-truoc-tuong&userId=${w.s2.user.id}`)).status, 404, 'học sinh lớp khác');
    eq((await a.get(`/runs/history?lesson=2-1-dung-truoc-tuong&userId=${w.s1.user.id}`)).status, 403);
  } finally { await w.close(); }
});

test('tạo thêm admin từ máy chủ (server/create-admin.mjs): mật khẩu băm, bắt đổi mật khẩu, ghi nhật ký; tên đã có / sai thì từ chối, không ghi đè', async () => {
  const db = await openDatabase({ memory: true });
  try {
    const u = new URL(process.env.TEST_DATABASE_URL);
    u.pathname = '/' + db.database;
    const tool = (...args) => spawnSync(process.execPath, ['server/create-admin.mjs', ...args], {
      cwd: root, encoding: 'utf8', env: { ...process.env, DATABASE_URL: u.toString(), DATA_DIR: mkdtempSync(join(tmpdir(), 'rn-ca-')), ALLOW_EPHEMERAL_DATA: '1' },
    });
    let r = tool('  CoHieuTruong ', 'Cô  Hiệu   Trưởng', 'mat-khau-moi-1');
    eq(r.status, 0, r.stdout + r.stderr);
    ok(/Tên đăng nhập: cohieutruong/.test(r.stdout) && /mat-khau-moi-1/.test(r.stdout), r.stdout);
    let rows = (await db.query('SELECT * FROM users')).rows;
    eq(rows.map((x) => [x.username, x.display_name, x.role, x.must_change_password, x.locked, x.level, x.class_id]), [['cohieutruong', 'Cô Hiệu Trưởng', 'admin', true, false, null, null]]);
    ok(rows[0].password_hash.startsWith('scrypt$') && await verifyPassword('mat-khau-moi-1', rows[0].password_hash), 'mật khẩu được băm');
    const log = (await db.query("SELECT action, target_name, details FROM audit_log WHERE action = 'user.create'")).rows;
    eq(log.map((x) => [x.action, x.target_name, x.details.role, x.details.tool]), [['user.create', 'Cô Hiệu Trưởng (cohieutruong)', 'admin', true]]);

    // tên đã có: từ chối, mật khẩu cũ giữ nguyên
    r = tool('cohieutruong', 'Ai Đó', 'khac-hoan-toan-2');
    ok(r.status === 1 && /đã có/.test(r.stdout), r.stdout + r.stderr);
    rows = (await db.query('SELECT * FROM users')).rows;
    ok(rows.length === 1 && await verifyPassword('mat-khau-moi-1', rows[0].password_hash), 'không ghi đè tài khoản đã có');
    // tên / mật khẩu không hợp lệ: không tạo gì
    for (const args of [['a'], ['ten co dau cach'], ['quantri2', 'Admin', 'ngan']]) {
      r = tool(...args);
      ok(r.status === 1 && /Không tạo được/.test(r.stdout), `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    }
    // không ghi mật khẩu: tạo ngẫu nhiên, in ra một lần
    r = tool('quantri2');
    eq(r.status, 0, r.stdout + r.stderr);
    const pw = (/Mật khẩu:\s+(\S+)/.exec(r.stdout) || [])[1];
    ok(pw && pw.length >= 10, r.stdout);
    const q2 = (await db.query("SELECT display_name, password_hash FROM users WHERE username = 'quantri2'")).rows[0];
    ok(q2.display_name === 'Quản trị viên' && await verifyPassword(pw, q2.password_hash), 'mật khẩu ngẫu nhiên đăng nhập được');
    eq((await db.query('SELECT count(*) AS n FROM users')).rows[0].n, 2);
  } finally {
    await db.close();
  }
});

test('thời tiết (2.21.0-beta.19): máy chủ hỏi hộ Open-Meteo bằng toạ độ làm tròn, có bộ nhớ đệm, máy không cho vị trí thì dùng thành phố mặc định, mất mạng vẫn trả lời', async () => {
  const calls = [];
  let fail = false;
  const weatherFetch = async (url) => {
    calls.push(url);
    if (fail) throw new Error('mất mạng');
    return { ok: true, json: async () => ({ current: { temperature_2m: 31.26, weather_code: 63, is_day: 1, wind_speed_10m: 12.4 } }) };
  };
  const s = await startTestServer({ weatherFetch });
  try {
    const admin = new Client(s.base);
    await admin.must('POST', '/setup', { code: '123456', ...ADMIN });
    eq((await new Client(s.base).get('/weather')).status, 401, 'chưa đăng nhập thì không hỏi được');
    const a = await admin.must('GET', '/weather?lat=10.7769&lon=106.7009');
    eq(a.place, { source: 'device', lat: 10.8, lon: 106.7 });
    eq(a.weather, { temp: 31.3, code: 63, isDay: true, wind: 12 });
    ok(calls[0].startsWith('https://api.open-meteo.com/v1/forecast?latitude=10.8&longitude=106.7&'), 'chỉ gửi toạ độ đã làm tròn: ' + calls[0]);
    await admin.must('GET', '/weather?lat=10.81&lon=106.68');
    eq(calls.length, 1, 'cùng ô ~11 km: dùng bộ nhớ đệm');
    const def = await admin.must('GET', '/weather?lat=abc&lon=1');
    eq([def.place.source, def.place.city], ['city', 'thanhhoa'], 'toạ độ sai -> thành phố mặc định');
    // thầy cô đổi thành phố mặc định
    eq((await admin.put('/weather/settings', { settings: 'x' })).status, 400);
    eq((await admin.must('PUT', '/weather/settings', { settings: { city: 'danang' } })).settings, { city: 'danang' });
    eq((await admin.must('GET', '/weather')).place.city, 'danang');
    eq((await admin.must('PUT', '/weather/settings', { settings: { city: 'khong-co' } })).settings, { city: 'thanhhoa' }, 'thành phố lạ -> mặc định');
    const cl = (await admin.must('POST', '/classes', { name: 'Robotics 1A', level: 1 })).class;
    const st = await admin.must('POST', '/users', { role: 'student', displayName: 'Lê Na', classId: cl.id });
    const na = new Client(s.base); await na.login(st.user.username, st.password);
    eq((await na.put('/weather/settings', { settings: { city: 'hcm' } })).status, 403, 'học sinh không đổi được');
    eq((await na.must('GET', '/weather/settings')).settings, { city: 'thanhhoa' });
    // mất mạng ra ngoài: ô mới trả weather null, không lỗi
    fail = true;
    const off = await na.must('GET', '/weather?lat=22.4&lon=103.8');
    eq([off.place.source, off.weather], ['device', null]);
    const aud = (await s.db.query("SELECT action FROM audit_log WHERE action = 'weather.settings'")).rows;
    eq(aud.length, 2, 'ghi nhật ký mỗi lần đổi');
  } finally { await s.close(); }
  // WEATHER=off: không gọi ra ngoài
  const s2 = await startTestServer({ weatherFetch: null });
  try {
    const admin = new Client(s2.base);
    await admin.must('POST', '/setup', { code: '123456', ...ADMIN });
    eq((await admin.must('GET', '/weather')).weather, null);
  } finally { await s2.close(); }
  eq(loadConfig({ env: { WEATHER: 'off' }, appRoot: process.cwd() }).weatherFetch, null);
});

test('sửa bình luận (2.21.0-beta.19): chỉ tác giả sửa được, cùng kiểm tra như khi gửi, ghi thời điểm sửa, nguyên văn chỉ gửi cho tác giả, người đang xem nhận sự kiện sửa', async () => {
  const w = await world();
  try {
    const a = new Client(w.s.base); await a.login('anhnm', w.s1.password);
    const c = new Client(w.s.base); await c.login(w.s2.user.username, 'chau123');
    const ta = new Client(w.s.base); await ta.login('thayan', 'thayan-123');
    const p = await a.must('POST', '/comments', { lesson: '1-2-re-goc', body: 'Bài này dễ' });
    // người đang xem bài nhận sự kiện "edit" qua luồng trực tiếp
    const ctl = new AbortController();
    const res = await fetch(w.s.base + '/api/comments/live?lesson=1-2-re-goc', { headers: { Cookie: c.cookie }, signal: ctl.signal }).catch(() => null);
    eq((await c.patch('/comments/' + p.id, { body: 'của bạn' })).status, 403, 'bạn khác không sửa được');
    eq((await ta.patch('/comments/' + p.id, { body: 'thầy sửa' })).status, 403, 'thầy cô không sửa thay lời của em (chỉ xoá được)');
    eq((await new Client(w.s.base).patch('/comments/' + p.id, { body: 'x' })).status, 401);
    eq((await a.patch('/comments/' + p.id, { body: '  ' })).data.error, 'emptyComment');
    eq((await a.patch('/comments/' + p.id, { body: 'x'.repeat(501) })).data.error, 'commentTooLong');
    eq((await a.patch('/comments/999999', { body: 'x' })).status, 404);
    eq((await a.patch('/comments/abc', { body: 'x' })).status, 400);
    let list = (await a.must('GET', '/comments?lesson=1-2-re-goc')).comments;
    eq(list[0].editedAt, undefined, 'chưa sửa thì không có nhãn');
    await a.must('PATCH', '/comments/' + p.id, { body: '  Bài này khó vcl  ' });
    eq((await a.patch('/comments/' + p.id, { body: 'sửa liền' })).status, 429, 'sửa liên tục quá nhanh bị chặn');
    list = (await a.must('GET', '/comments?lesson=1-2-re-goc')).comments;
    ok(list[0].editedAt > 0, 'có thời điểm sửa');
    eq([list[0].body, list[0].masked, list[0].mineBody], ['Bài này khó ***', true, 'Bài này khó vcl'], 'tác giả có nguyên văn để sửa');
    const other = (await c.must('GET', '/comments?lesson=1-2-re-goc')).comments[0];
    eq([other.body, other.mineBody, other.mine], ['Bài này khó ***', undefined, false], 'người khác không thấy nguyên văn');
    const tv = (await ta.must('GET', '/comments?lesson=1-2-re-goc')).comments[0];
    eq(tv.mineBody, undefined, 'thầy cô cũng không thấy nguyên văn');
    // cùng nội dung: không đổi gì
    const row0 = (await w.s.db.query('SELECT edited_at FROM lesson_comments WHERE id = ?', [p.id])).rows[0];
    ok(row0.edited_at, 'đã lưu thời điểm sửa');
    if (res && res.body) {
      const reader = res.body.getReader();
      let got = '';
      const until = Date.now() + 3000;
      while (Date.now() < until && !got.includes('"edit"')) {
        const r = await Promise.race([reader.read(), new Promise((ok2) => setTimeout(() => ok2({ value: null }), 500))]);
        if (r.value) got += new TextDecoder().decode(r.value);
      }
      ok(got.includes('"type":"edit"') && got.includes(`"id":${p.id}`), 'người đang xem nhận sự kiện sửa: ' + got.slice(0, 200));
    }
    ctl.abort();
  } finally { await w.close(); }
});

await run('Máy chủ: tài khoản, phân quyền, quản trị');
