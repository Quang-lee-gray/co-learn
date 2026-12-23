// Góc sức khỏe (bản 2.8) — phần lõi không phụ thuộc giao diện, dùng chung cho trình duyệt, máy chủ và kiểm thử:
// cài đặt của trung tâm, lịch nhắc nghỉ (nghỉ mắt / nghỉ vận động / giới hạn thời gian học mỗi ngày),
// danh sách động tác vận động, và phép tính cỡ chữ E cho bài kiểm tra thị lực sơ bộ.
// Đây là phần nhắc nhở – rèn thói quen, KHÔNG phải công cụ chẩn đoán y khoa.

// ------------------------------------------------------------------ cài đặt (thầy cô / quản trị chỉnh trong tab Cài đặt)
export const EYE_EVERY = [15, 20, 30];          // phút học liên tục giữa hai lần nghỉ mắt
export const MOVE_EVERY = [45, 50, 60];         // phút học liên tục giữa hai lần nghỉ vận động
export const DAILY_LIMIT = [60, 90, 120, 180];  // phút học mỗi ngày (khuyến nghị)
export const DEFAULT_SETTINGS = Object.freeze({
  eyeOn: true, eyeEvery: 20,
  moveOn: true, moveEvery: 50,
  checkinOn: true,
  limitOn: false, dailyLimit: 90,
});
const pickIn = (v, list, def) => (list.includes(Number(v)) ? Number(v) : def);
const flag = (v, def) => (typeof v === 'boolean' ? v : def);
export function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    eyeOn: flag(s.eyeOn, d.eyeOn), eyeEvery: pickIn(s.eyeEvery, EYE_EVERY, d.eyeEvery),
    moveOn: flag(s.moveOn, d.moveOn), moveEvery: pickIn(s.moveEvery, MOVE_EVERY, d.moveEvery),
    checkinOn: flag(s.checkinOn, d.checkinOn),
    limitOn: flag(s.limitOn, d.limitOn), dailyLimit: pickIn(s.dailyLimit, DAILY_LIMIT, d.dailyLimit),
  };
}

// ------------------------------------------------------------------ thời lượng
export const EYE_BREAK_SEC = 20;      // nghỉ mắt 20 giây (quy tắc 20-20-20)
export const EXERCISE_SEC = 40;       // mỗi động tác 40 giây -> 3–4 động tác ≈ 2–3 phút
export const SNOOZE_SEC = 5 * 60;     // "Để sau 5 phút"
export const MAX_SNOOZE = 2;          // mỗi lần nhắc được hoãn tối đa 2 lần
export const TIRED_FACTOR = 0.75;     // em thấy mệt / mỏi mắt: nhắc sớm hơn 25% trong buổi đó
export const LIMIT_REPEAT_SEC = 10 * 60; // đã quá giới hạn mỗi ngày: nhắc lại sau mỗi 10 phút học thêm
export const IDLE_SEC = 120;          // không chạm / gõ quá 2 phút (và không có chương trình đang chạy): không tính là đang học

// ------------------------------------------------------------------ động tác vận động (nhân vật Qung làm mẫu)
export const EXERCISES = [
  { id: 'neck', icon: 'rotateCw' },
  { id: 'shoulders', icon: 'arrowUp' },
  { id: 'wrists', icon: 'loop' },
  { id: 'stretch', icon: 'arrowUp' },
  { id: 'breathe', icon: 'bubble' },
];
// chọn ngẫu nhiên 3–4 động tác khác nhau (rand: hàm trả số trong [0, 1), để kiểm thử cố định được)
export function pickExercises(rand = Math.random) {
  const pool = EXERCISES.map((e) => e.id);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const n = rand() < 0.5 ? 3 : 4;
  return pool.slice(0, n);
}

// ------------------------------------------------------------------ đồng hồ nhắc nghỉ
// Chỉ đếm thời gian ĐANG HỌC (cửa sổ đang mở, em có thao tác gần đây hoặc chương trình đang chạy).
// tick(dt, { active, busy }) trả về việc cần nhắc: 'move' | 'eye' | 'limit' | null.
// busy = robot / sân khấu / Python đang chạy: đã đến giờ thì chờ chạy xong mới nhắc (không chen ngang).
export class HealthClock {
  constructor(settings = DEFAULT_SETTINGS, { learnedToday = 0 } = {}) {
    this.settings = normalizeSettings(settings);
    this.sinceEye = 0;
    this.sinceMove = 0;
    this.today = learnedToday;     // giây đã học hôm nay (gồm cả trước khi mở lại ứng dụng)
    this.tired = false;
    this.snoozes = { eye: 0, move: 0 };
    this.limitNext = null;          // mốc (giây học hôm nay) nhắc giới hạn lần tới
    this.pending = null;            // lời nhắc đang hiện, chưa trả lời
  }

  setSettings(s) {
    const next = normalizeSettings(s);
    if (next.dailyLimit !== this.settings.dailyLimit || next.limitOn !== this.settings.limitOn) this.limitNext = null;
    this.settings = next;
  }
  setTired(on) { this.tired = !!on; }
  factor() { return this.tired ? TIRED_FACTOR : 1; }
  eyeDue() { return Math.round(this.settings.eyeEvery * 60 * this.factor()); }
  moveDue() { return Math.round(this.settings.moveEvery * 60 * this.factor()); }

  tick(dt, { active = true, busy = false } = {}) {
    if (!(dt > 0)) return null;
    dt = Math.min(dt, 5); // máy ngủ / tab ẩn lâu: không cộng dồn cả quãng
    if (active) { this.sinceEye += dt; this.sinceMove += dt; this.today += dt; }
    if (this.pending || busy || !active) return null;
    const s = this.settings;
    if (s.limitOn) {
      // lần đầu: nhắc khi đạt giới hạn; sau đó nhắc lại mỗi khi học thêm LIMIT_REPEAT_SEC
      if (this.limitNext === null) this.limitNext = s.dailyLimit * 60;
      if (this.today >= this.limitNext) { this.limitNext = this.today + LIMIT_REPEAT_SEC; return this.offer('limit'); }
    }
    if (s.moveOn && this.sinceMove >= this.moveDue()) return this.offer('move');
    if (s.eyeOn && this.sinceEye >= this.eyeDue()) return this.offer('eye');
    return null;
  }

  offer(kind) { this.pending = kind; return kind; }
  canSnooze(kind) { return kind !== 'limit' && this.snoozes[kind] < MAX_SNOOZE; }

  // "Để sau 5 phút": nhắc lại sau 5 phút học nữa
  snooze(kind) {
    if (!this.canSnooze(kind)) return false;
    this.snoozes[kind]++;
    if (kind === 'move') this.sinceMove = Math.max(0, this.moveDue() - SNOOZE_SEC);
    else this.sinceEye = Math.max(0, this.eyeDue() - SNOOZE_SEC);
    this.pending = null;
    return true;
  }

  // nghỉ xong: nghỉ vận động cũng là nghỉ mắt
  complete(kind) {
    if (kind === 'move') { this.sinceMove = 0; this.sinceEye = 0; this.snoozes.move = 0; this.snoozes.eye = 0; }
    if (kind === 'eye') { this.sinceEye = 0; this.snoozes.eye = 0; }
    this.pending = null;
  }

  // "Từ chối": bỏ qua lần nhắc này, đếm lại từ đầu
  decline(kind) {
    if (kind === 'move') { this.sinceMove = 0; this.snoozes.move = 0; }
    if (kind === 'eye') { this.sinceEye = 0; this.snoozes.eye = 0; }
    this.pending = null;
  }

  dismissLimit() { this.pending = null; }
}

// ------------------------------------------------------------------ thống kê trong ngày (lưu trên máy em)
export function emptyDay(day) {
  return { day, learnedSec: 0, eyeOffered: 0, eyeDone: 0, moveOffered: 0, moveDone: 0, manualDone: 0, exercisesDone: 0, declined: 0, snoozed: 0, checkin: null };
}
export const breaksTaken = (d) => (d ? d.eyeDone + d.moveDone + d.manualDone : 0);
// số liệu gửi lên máy chủ (cộng dồn trong ngày — gửi lại nhiều lần không bị cộng trùng)
export function dailyPayload(d) {
  return {
    day: d.day,
    learnedSec: Math.round(d.learnedSec),
    breaksOffered: d.eyeOffered + d.moveOffered,
    breaksDone: d.eyeDone + d.moveDone,
    exercisesDone: d.exercisesDone + d.manualDone,
  };
}
// ngày theo giờ của máy (YYYY-MM-DD)
export function localDay(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

// ------------------------------------------------------------------ kiểm tra thị lực sơ bộ (bảng thị lực chữ cái)
// Giống bảng thị lực treo ở phòng khám: 10 hàng chữ cái từ 1/10 (2 chữ to) đến 10/10 (10 chữ nhỏ). Chữ ở hàng thị lực V
// cao 5 phút cung / V khi nhìn từ khoảng cách d (bảng in sẵn dùng 5 m; ở đây vẽ theo 3 m hoặc 2 m và cỡ màn hình đã chỉnh).
// Em đọc to từng hàng từ trên xuống; người giúp bấm "Đọc được" (đọc đúng hơn một nửa số chữ) hoặc "Không đọc được".
export const ACUITY_ROWS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
export const ROW_LETTERS = [2, 3, 5, 6, 7, 8, 9, 10, 10, 10]; // số chữ mỗi hàng (như bảng in)
export const CHART_LETTERS = 'CDEFHKLNOPRSTUVZ';            // chữ in hoa rõ nét, không dấu
export const CARD_MM = 85.6;          // chiều rộng thẻ ngân hàng / thẻ học sinh chuẩn (ISO/IEC 7810 ID-1)
export const REFER_BELOW = 0.8;       // thấp hơn 8/10, hoặc hai mắt lệch nhau từ 2 hàng: nên đi khám mắt
const ARCMIN5 = Math.tan((5 / 60) * Math.PI / 180);
export const letterMm = (acuity, distanceM) => (distanceM * 1000 * ARCMIN5) / acuity;
export const acuityLabel = (a) => (a > 0 ? `${Math.round(a * 10)}/10` : '<1/10');

// chữ của cả bảng, xáo ngẫu nhiên mỗi lần (em không học thuộc được); hai chữ liền nhau không trùng
export function chartRows(rand = Math.random) {
  return ROW_LETTERS.map((n) => {
    let row = '';
    while (row.length < n) {
      const ch = CHART_LETTERS[Math.floor(rand() * CHART_LETTERS.length)];
      if (ch !== row[row.length - 1]) row += ch;
    }
    return row;
  });
}

// Một lượt kiểm tra một mắt: bắt đầu ở hàng to nhất, người giúp có thể bấm chọn hàng bất kỳ để kiểm tra (select).
// read(true) -> sang hàng nhỏ hơn; read(false) -> lùi lên hàng to hơn. Xong khi đã biết ranh giới: hàng nhỏ nhất đọc
// được ngay trên một hàng không đọc được (hoặc đọc được cả hàng 10/10; hoặc không đọc được hàng 1/10).
// Kết quả là hàng nhỏ nhất đọc được (không đọc được hàng nào -> dưới 1/10).
export class ChartTest {
  constructor() { this.row = 0; this.passed = new Set(); this.failed = new Set(); this.done = false; }
  get acuity() { return ACUITY_ROWS[this.row]; }
  get best() { return this.passed.size ? Math.max(...this.passed) : -1; }
  select(row) {
    if (!this.done && Number.isInteger(row) && row >= 0 && row < ACUITY_ROWS.length) this.row = row;
    return this;
  }
  read(ok) {
    if (this.done) return this;
    const r = this.row, last = ACUITY_ROWS.length - 1;
    if (ok) {
      this.passed.add(r); this.failed.delete(r);
      if (r >= last || this.failed.has(r + 1)) this.done = true; else this.row = r + 1;
    } else {
      this.failed.add(r); this.passed.delete(r);
      if (r === 0 || this.passed.has(r - 1)) this.done = true; else this.row = r - 1;
    }
    return this;
  }
  result() { return this.best >= 0 ? ACUITY_ROWS[this.best] : 0; }
}

// lời khuyên sau khi kiểm tra cả hai mắt
export function eyeAdvice(right, left) {
  const rowOf = (a) => ACUITY_ROWS.indexOf(a);
  const gap = right > 0 && left > 0 ? Math.abs(rowOf(right) - rowOf(left)) : (right > 0) !== (left > 0) ? 9 : 0;
  if (right < REFER_BELOW || left < REFER_BELOW || gap >= 2) return 'refer';
  return 'good';
}
