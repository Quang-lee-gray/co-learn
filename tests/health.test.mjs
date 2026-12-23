// Góc sức khỏe (bản 2.8): cài đặt, lịch nhắc nghỉ (mắt / vận động / giới hạn mỗi ngày, hoãn, từ chối, không chen ngang
// khi chương trình đang chạy, em mệt thì nhắc sớm hơn), chọn động tác, bài kiểm tra thị lực sơ bộ.
import { test, eq, ok, near, run } from './lib/assert.mjs';
import {
  normalizeSettings, DEFAULT_SETTINGS, HealthClock, MAX_SNOOZE, SNOOZE_SEC, TIRED_FACTOR, LIMIT_REPEAT_SEC,
  pickExercises, EXERCISES, emptyDay, dailyPayload, breaksTaken,
  ChartTest, chartRows, ROW_LETTERS, CHART_LETTERS, ACUITY_ROWS, letterMm, acuityLabel, eyeAdvice,
} from '../src/health/healthCore.js';

// chạy đồng hồ n giây (mỗi bước 1 giây), trả về lời nhắc đầu tiên (và giây xảy ra)
const runFor = (c, n, opts = {}) => { for (let i = 1; i <= n; i++) { const k = c.tick(1, opts); if (k) return { k, at: i }; } return null; };

test('cài đặt: mặc định, giá trị lạ trở về mặc định', () => {
  eq(normalizeSettings(null), { ...DEFAULT_SETTINGS });
  const s = normalizeSettings({ eyeOn: false, eyeEvery: 30, moveEvery: 45, dailyLimit: 120, limitOn: true, checkinOn: 'có' });
  eq([s.eyeOn, s.eyeEvery, s.moveEvery, s.dailyLimit, s.limitOn, s.checkinOn], [false, 30, 45, 120, true, true]);
  const bad = normalizeSettings({ eyeEvery: 7, moveEvery: 1000, dailyLimit: -5 });
  eq([bad.eyeEvery, bad.moveEvery, bad.dailyLimit], [20, 50, 90]);
});

test('nghỉ mắt sau 20 phút học; chỉ đếm khi đang học', () => {
  const c = new HealthClock();
  eq(runFor(c, 20 * 60 - 1), null);
  eq(c.tick(1), 'eye');
  const c2 = new HealthClock();
  eq(runFor(c2, 30 * 60, { active: false }), null, 'không thao tác / tab ẩn: không đếm');
  eq(c2.sinceEye, 0);
});

test('đến giờ khi robot đang chạy: chờ chạy xong mới nhắc', () => {
  const c = new HealthClock();
  eq(runFor(c, 25 * 60, { busy: true }), null);
  eq(c.tick(1), 'eye');
});

test('đang hiện lời nhắc thì không nhắc chồng', () => {
  const c = new HealthClock();
  runFor(c, 20 * 60);
  eq(c.pending, 'eye');
  eq(runFor(c, 60 * 60), null);
});

test('"Để sau 5 phút": nhắc lại sau 5 phút, tối đa 2 lần; hoàn thành thì đếm lại', () => {
  const c = new HealthClock();
  runFor(c, 20 * 60);
  for (let i = 0; i < MAX_SNOOZE; i++) {
    ok(c.canSnooze('eye'));
    ok(c.snooze('eye'));
    const r = runFor(c, SNOOZE_SEC + 1);
    eq(r && r.k, 'eye'); eq(r.at, SNOOZE_SEC);
  }
  eq(c.canSnooze('eye'), false); eq(c.snooze('eye'), false);
  c.complete('eye');
  eq(c.snoozes.eye, 0);
  eq(runFor(c, 20 * 60 - 1), null);
});

test('"Từ chối": bỏ qua lần nhắc, đếm lại từ đầu', () => {
  const c = new HealthClock();
  runFor(c, 20 * 60);
  c.decline('eye');
  eq(c.pending, null);
  eq(runFor(c, 20 * 60 - 1), null);
  eq(c.tick(1), 'eye');
});

test('nghỉ vận động sau 50 phút; nghỉ vận động xong thì cũng tính là đã nghỉ mắt', () => {
  const c = new HealthClock({ eyeOn: false });
  const r = runFor(c, 60 * 60);
  eq(r && r.k, 'move'); eq(r.at, 50 * 60);
  const c2 = new HealthClock();
  // nghỉ mắt đúng giờ rồi đến 50 phút thì nghỉ vận động
  let r2 = runFor(c2, 30 * 60); eq(r2.k, 'eye'); c2.complete('eye');
  r2 = runFor(c2, 30 * 60); eq(r2.k, 'eye'); c2.complete('eye');
  r2 = runFor(c2, 30 * 60); eq(r2.k, 'move'); eq(c2.sinceMove >= 50 * 60, true);
  c2.complete('move');
  eq([c2.sinceMove, c2.sinceEye], [0, 0]);
});

test('em thấy mệt / mỏi mắt: nhắc sớm hơn 25%', () => {
  const c = new HealthClock();
  c.setTired(true);
  const r = runFor(c, 20 * 60);
  eq(r && r.k, 'eye'); eq(r.at, Math.round(20 * 60 * TIRED_FACTOR));
});

test('tắt từng loại nhắc', () => {
  const c = new HealthClock({ eyeOn: false, moveOn: false });
  eq(runFor(c, 3 * 3600), null);
});

test('giới hạn thời gian học mỗi ngày: nhắc khi đủ, nhắc lại sau mỗi 10 phút; tính cả thời gian đã học trước đó', () => {
  const c = new HealthClock({ eyeOn: false, moveOn: false, limitOn: true, dailyLimit: 60 }, { learnedToday: 50 * 60 });
  const r = runFor(c, 20 * 60);
  eq(r && r.k, 'limit'); eq(r.at, 10 * 60);
  eq(c.canSnooze('limit'), false);
  c.dismissLimit();
  const r2 = runFor(c, 20 * 60);
  eq(r2 && r2.k, 'limit'); eq(r2.at, LIMIT_REPEAT_SEC);
});

test('máy ngủ lâu rồi bật lại: không cộng dồn cả quãng', () => {
  const c = new HealthClock();
  eq(c.tick(3600), null);
  eq(c.sinceEye, 5);
});

test('chọn 3–4 động tác khác nhau, đổi theo từng lần', () => {
  const ids = new Set(EXERCISES.map((e) => e.id));
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const p = pickExercises();
    ok(p.length === 3 || p.length === 4, 'số động tác');
    eq(new Set(p).size, p.length, 'không trùng');
    ok(p.every((x) => ids.has(x)));
    seen.add(p.join());
  }
  ok(seen.size > 10, 'mỗi lần nghỉ một bộ khác');
  eq(pickExercises(() => 0.3).length, 3);
  eq(pickExercises(() => 0.7).length, 4);
});

test('thống kê ngày: số liệu gửi máy chủ, số lần nghỉ', () => {
  const d = { ...emptyDay('2026-11-22'), learnedSec: 1234.6, eyeOffered: 3, eyeDone: 2, moveOffered: 1, moveDone: 1, manualDone: 2, exercisesDone: 4 };
  eq(dailyPayload(d), { day: '2026-11-22', learnedSec: 1235, breaksOffered: 4, breaksDone: 3, exercisesDone: 6 });
  eq(breaksTaken(d), 5);
});

test('thị lực: cỡ chữ đúng công thức 5 phút cung', () => {
  near(letterMm(1.0, 3), 4.363, 0.01);
  near(letterMm(0.1, 3), 43.63, 0.1);
  near(letterMm(0.5, 2), 5.818, 0.01);
  near(letterMm(0.1, 5), 72.72, 0.1, 'như bảng in 5 m');
  eq([acuityLabel(1), acuityLabel(0.7), acuityLabel(0)], ['10/10', '7/10', '<1/10']);
});

test('thị lực: bảng chữ cái 10 hàng (2 → 10 chữ), chữ rõ nét, xáo mỗi lần, hai chữ liền nhau không trùng', () => {
  const rows = chartRows();
  eq(rows.map((r) => r.length), [2, 3, 5, 6, 7, 8, 9, 10, 10, 10]);
  eq(ROW_LETTERS.length, ACUITY_ROWS.length);
  ok(rows.join('').split('').every((ch) => CHART_LETTERS.includes(ch)), 'chỉ dùng chữ trong bộ chữ');
  ok(rows.every((r) => [...r].every((ch, i) => i === 0 || ch !== r[i - 1])), 'không trùng chữ liền nhau');
  const seen = new Set();
  for (let i = 0; i < 20; i++) seen.add(chartRows().join('|'));
  ok(seen.size > 15, 'mỗi lần một bảng khác');
});

test('thị lực: đọc từ hàng to nhất; đọc được hết -> 10/10; không đọc được hàng đầu -> dưới 1/10; dừng ở hàng cuối cùng đọc được', () => {
  const all = new ChartTest(); let n = 0;
  eq(all.row, 0, 'bắt đầu ở hàng 1/10');
  while (!all.done && n++ < 20) all.read(true);
  eq([all.result(), n], [1.0, 10]);
  const none = new ChartTest();
  none.read(false);
  eq([none.done, none.result()], [true, 0]);
  // đọc được tới hàng 6/10, hàng 7/10 không đọc được
  const mid = new ChartTest(); n = 0;
  while (!mid.done && n++ < 20) mid.read(mid.row <= 5);
  eq(mid.result(), ACUITY_ROWS[5]);
  mid.read(true);
  eq(mid.result(), ACUITY_ROWS[5], 'xong rồi thì không đổi');
});

test('thị lực: bấm chọn hàng bất kỳ; đọc được -> hàng nhỏ hơn, không đọc được -> lùi lên hàng to hơn; xong khi biết ranh giới', () => {
  // bắt đầu ở 6/10 (hàng 5): đọc được 6/10, 7/10, không đọc được 8/10 -> 7/10
  const a = new ChartTest().select(5);
  eq(a.row, 5);
  a.read(true); eq(a.row, 6); a.read(true); eq(a.row, 7); a.read(false);
  eq([a.done, a.result()], [true, 0.7]);
  // bắt đầu ở 8/10: không đọc được -> lùi 7/10 không được -> 6/10 được -> xong, 6/10
  const b = new ChartTest().select(7);
  b.read(false); eq(b.row, 6); b.read(false); eq(b.row, 5); b.read(true);
  eq([b.done, b.result(), [...b.failed].sort()], [true, 0.6, [6, 7]]);
  // chọn thẳng hàng 10/10 đọc được -> 10/10; chọn hàng 1/10 không đọc được -> dưới 1/10
  eq(new ChartTest().select(9).read(true).result(), 1.0);
  const z = new ChartTest().select(0).read(false);
  eq([z.done, z.result()], [true, 0]);
  // chọn hàng không hợp lệ: giữ nguyên; xong rồi thì không chọn được nữa
  const c = new ChartTest().select(3).select(42).select(-1).select(2.5);
  eq(c.row, 3);
  eq(z.select(4).row, 0);
});

test('thị lực: lời khuyên đi khám khi thấp hơn 8/10 hoặc hai mắt lệch từ 2 hàng', () => {
  eq(eyeAdvice(1, 1), 'good');
  eq(eyeAdvice(0.8, 0.9), 'good');
  eq(eyeAdvice(0.7, 1), 'refer');
  eq(eyeAdvice(1, 0.9), 'good');
  eq(eyeAdvice(1.0, 0.8), 'refer', 'hai mắt lệch 2 hàng');
  eq(eyeAdvice(0.9, 0.0), 'refer');
});

await run('Góc sức khỏe: nhắc nghỉ, động tác, kiểm tra mắt');
