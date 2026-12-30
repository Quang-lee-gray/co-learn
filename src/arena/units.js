// Đấu trường Code (bản 2.21.0-beta.22): chỉ số quân, tháp và sân. Quân tự nghĩ theo chủ đề lập trình — không lấy tên / hình
// nhân vật của game nào. Bên em là đội Cố Learn, bên địch là lũ Bọ Lỗi (cùng kiểu đánh, khác hình và tên).
// Đơn vị: ô (tile). Thời gian: giây. rate = số giây giữa hai đòn. Chỉ số cân bằng bằng tests/arena.test.mjs ("cân bằng ải 1").

// sân 18 × 32 ô: x trái → phải, y từ sau lưng em (0) tới sau lưng địch (32); sông ở giữa, 2 cầu
export const FIELD = { W: 18, L: 32, riverY0: 15.5, riverY1: 16.5, bridges: [3.5, 14.5], bridgeHalf: 1 };

export const UNITS = {
  knight: {
    id: 'knight', cost: 3, count: 1, hp: 700, dmg: 75, rate: 1.1, range: 0.8, speed: 1.0, splash: 0, targets: 'any', radius: 0.45,
    name: { vi: 'Hiệp sĩ Code', en: 'Code Knight' }, bug: { vi: 'Bọ Cú pháp', en: 'Syntax Bug' },
  },
  archer: {
    id: 'archer', cost: 3, count: 2, hp: 250, dmg: 45, rate: 1.0, range: 5, speed: 1.1, splash: 0, targets: 'any', radius: 0.35, hitsAir: true,
    name: { vi: 'Cung thủ Bit', en: 'Bit Archer' }, bug: { vi: 'Bọ Chia cho 0', en: 'Divide-by-Zero Bug' },
  },
  shield: {
    id: 'shield', cost: 5, count: 1, hp: 2000, dmg: 120, rate: 1.5, range: 0.8, speed: 0.6, splash: 0, targets: 'towers', radius: 0.7,
    name: { vi: 'Robot Khiên', en: 'Shield Bot' }, bug: { vi: 'Bọ Tràn bộ nhớ', en: 'Memory Leak Bug' },
  },
  mage: {
    id: 'mage', cost: 4, count: 1, hp: 450, dmg: 110, rate: 1.4, range: 5, speed: 1.0, splash: 1.5, targets: 'any', radius: 0.4, hitsAir: true,
    name: { vi: 'Pháp sư Vòng lặp', en: 'Loop Wizard' }, bug: { vi: 'Bọ Lặp vô tận', en: 'Infinite Loop Bug' },
  },
  pixels: {
    id: 'pixels', cost: 2, count: 6, hp: 60, dmg: 35, rate: 0.8, range: 0.6, speed: 1.6, splash: 0, targets: 'any', radius: 0.25,
    name: { vi: 'Bầy Pixel', en: 'Pixel Swarm' }, bug: { vi: 'Bầy Lỗi chính tả', en: 'Typo Swarm' },
  },
  cart: {
    id: 'cart', cost: 4, count: 1, hp: 900, dmg: 200, rate: 1.2, range: 0.8, speed: 1.8, splash: 0, targets: 'towers', radius: 0.6,
    name: { vi: 'Xe Lệnh', en: 'Command Cart' }, bug: { vi: 'Bọ Treo máy', en: 'Freeze Bug' },
  },
  // thẻ mới (bản 2.21.0-beta.25). medic: không đánh, đi theo đồng đội và hồi máu quanh mình. dragon: bay — chỉ quân hitsAir và tháp
  // đánh được. zap / shieldspell: phép — thả được mọi nơi trên sân, không sinh quân (spell.towerPct: tháp chỉ nhận một phần sát thương;
  // spell.guard: đồng đội trong vùng giảm sát thương nhận vào trong spell.dur giây)
  medic: {
    id: 'medic', cost: 3, count: 1, hp: 560, dmg: 0, rate: 1, range: 1.5, speed: 1.0, splash: 0, targets: 'allies', radius: 0.4,
    heal: { amount: 55, rate: 1, radius: 2.5 },
    name: { vi: 'Thợ Sửa lỗi', en: 'Bug Fixer' }, bug: { vi: 'Bọ Vá víu', en: 'Patch Bug' },
  },
  dragon: {
    id: 'dragon', cost: 5, count: 1, hp: 800, dmg: 105, rate: 1.4, range: 3, speed: 1.0, splash: 1, targets: 'any', radius: 0.6, flying: true, hitsAir: true,
    name: { vi: 'Rồng Trình dịch', en: 'Compiler Dragon' }, bug: { vi: 'Bọ Bay', en: 'Flying Bug' },
  },
  zap: {
    id: 'zap', cost: 3, count: 0, hp: 0, dmg: 260, rate: 0, range: 0, speed: 0, splash: 0, targets: 'any', radius: 0,
    spell: { radius: 2.5, towerPct: 0.35 },
    name: { vi: 'Phép Sấm Debug', en: 'Debug Thunder' }, bug: { vi: 'Phép Sấm Debug', en: 'Debug Thunder' },
  },
  shieldspell: {
    id: 'shieldspell', cost: 2, count: 0, hp: 0, dmg: 0, rate: 0, range: 0, speed: 0, splash: 0, targets: 'any', radius: 0,
    spell: { radius: 3, guard: 0.5, dur: 4 },
    name: { vi: 'Phép Khiên Biên dịch', en: 'Compiler Shield' }, bug: { vi: 'Phép Khiên Biên dịch', en: 'Compiler Shield' },
  },
  // quân trùm (bản 2.21.0-beta.24) — chỉ địch có, ra theo "đợt trùm" của ải 5 / ải 10 (enemyPlan().bossWaves), không tốn năng lượng
  bigbug: {
    id: 'bigbug', cost: 0, count: 1, hp: 2600, dmg: 140, rate: 1.3, range: 0.9, speed: 0.65, splash: 0, targets: 'any', radius: 0.85, enemyOnly: true,
    name: { vi: 'Bọ Khổng lồ', en: 'Giant Bug' }, bug: { vi: 'Bọ Khổng lồ', en: 'Giant Bug' },
  },
  kingbug: {
    id: 'kingbug', cost: 0, count: 1, hp: 3200, dmg: 140, rate: 1.5, range: 1.0, speed: 0.55, splash: 1.4, targets: 'any', radius: 1.0, enemyOnly: true,
    name: { vi: 'Vua Bọ Lỗi', en: 'Bug King' }, bug: { vi: 'Vua Bọ Lỗi', en: 'Bug King' },
  },
};

// UNIT_IDS: quân có hình trên sân (không gồm phép). PLAYER_UNIT_IDS: 10 thẻ của em (quân + phép, trừ quân trùm)
export const UNIT_IDS = Object.keys(UNITS).filter((k) => !UNITS[k].spell);
export const PLAYER_UNIT_IDS = Object.keys(UNITS).filter((k) => !UNITS[k].enemyOnly);
// cấp thẻ (bản 2.21.0-beta.25): mỗi cấp trên 1 thêm 10% máu và sát thương
export const LEVEL_BONUS = 0.1;
export const levelMul = (level) => 1 + LEVEL_BONUS * (Math.max(1, Math.min(5, Math.floor(Number(level) || 1))) - 1);

export const TOWERS = {
  guard: { hp: 1400, dmg: 60, rate: 0.8, range: 7, radius: 1.2 },
  castle: { hp: 2400, dmg: 80, rate: 1.0, range: 7, radius: 1.6 },
};

// vị trí tháp bên em; bên địch là ảnh gương y' = 32 − y
export const TOWER_POS = [
  { key: 'left', x: 3.5, y: 6 },
  { key: 'right', x: 14.5, y: 6 },
  { key: 'castle', x: 9, y: 2.5 },
];

// bộ bài đợt 1: 6 thẻ (4 trên tay + thẻ tiếp + 1 chờ)
export const DECK1 = ['knight', 'archer', 'pixels', 'mage', 'cart', 'shield'];
