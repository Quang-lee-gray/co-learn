// Đấu trường Code (đợt 5): chọn tiếng từ sự kiện trận — hàm thuần, không cần trình duyệt.
import { test, eq, ok, run } from './lib/assert.mjs';
import { planSfx, SFX_GAP } from '../src/ui/arena/arenaSfx.js';

const ids = (events, now = 1000, last = {}) => planSfx(events, { now, last }).ids;

test('mỗi loại sự kiện ra đúng mã tiếng; quân địch thả là enemySpawn', () => {
  eq(ids([{ t: 'spawn', side: 0, kind: 'knight' }]), ['deploy']);
  eq(ids([{ t: 'spawn', side: 1, kind: 'knight' }]), ['enemySpawn']);
  eq(ids([{ t: 'towerDown', side: 1, key: 'L' }]), ['towerDown']);
  eq(ids([{ t: 'boss', side: 1, unit: 'giantbug' }]), ['boss']);
  eq(ids([{ t: 'lastMinute' }]), ['lastMinute']);
  eq(ids([{ t: 'death', side: 1 }, { t: 'shot', side: 1 }]), []);
});

test('trúng quân không có tiếng, trúng tháp có towerHit', () => {
  eq(ids([{ t: 'hit', target: 'unit', side: 1, dmg: 80 }]), []);
  eq(ids([{ t: 'hit', target: 'tower', side: 1, key: 'L', dmg: 80 }]), ['towerHit']);
});

test('6 cú đánh tháp trong cùng một khung chỉ ra 1 tiếng; sau 120 ms lại kêu', () => {
  eq(SFX_GAP, 120);
  const six = Array.from({ length: 6 }, () => ({ t: 'hit', target: 'tower', side: 1, key: 'K', dmg: 40 }));
  const a = planSfx(six, { now: 1000, last: {} });
  eq(a.ids, ['towerHit']);
  eq(planSfx(six, { now: 1100, last: a.last }).ids, []);
  eq(planSfx(six, { now: 1120, last: a.last }).ids, ['towerHit']);
});

test('phép sấm ra zap, phép khiên ra shield; hồi máu ra heal tối đa 1 lần / 120 ms', () => {
  eq(ids([{ t: 'spell', side: 0, kind: 'zap' }]), ['zap']);
  eq(ids([{ t: 'spell', side: 0, kind: 'shieldspell' }]), ['shield']);
  const h = planSfx([{ t: 'heal', side: 0, n: 20 }, { t: 'heal', side: 0, n: 20 }], { now: 500, last: {} });
  eq(h.ids, ['heal']);
  eq(planSfx([{ t: 'heal', side: 0, n: 20 }], { now: 560, last: h.last }).ids, []);
  // trận mới không mang theo "last" của trận cũ: không đổi đối tượng truyền vào
  const last = {};
  planSfx([{ t: 'spawn', side: 0 }], { now: 1, last });
  ok(Object.keys(last).length === 0, 'không sửa last đầu vào');
});

run('Game vượt ải: âm thanh');
