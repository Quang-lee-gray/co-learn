// 20 hình đại diện huy hiệu tròn nguyên bản (bản 2.21.0-beta.9 — dàn nhân vật trong src/art/heroes.js, bộ vẽ src/art/badges.js).
// Học sinh chọn một hình — không cần ảnh thật. Số thứ tự 0..11 giữ nguyên ý nghĩa qua các phiên bản (lưu ở cột users.avatar).
import { HEROES } from '../art/heroes.js';
import { badgePortrait, badgeSymbol } from '../art/badges.js';

// Bản 2.21.0-beta.9: hình đại diện là 20 huy hiệu tròn (mỗi nhân vật một huy hiệu). Số đã lưu (users.avatar) giữ nguyên
// nhân vật: hình cũ số i -> huy hiệu của nhân vật i (số 20..39 của bản thử trước cũng về đúng nhân vật).
export const HERO_COUNT = HEROES.length;
export const AVATAR_COUNT = HERO_COUNT;
const heroOf = (i) => HEROES[i % HERO_COUNT];

export function avatarColor(i) { return heroOf(((Number(i) || 0) % AVATAR_COUNT + AVATAR_COUNT) % AVATAR_COUNT).aura; }

const cache = new Map();
export function avatarSvg(index, size = 48) {
  const i = Math.abs(Math.floor(Number(index) || 0)) % AVATAR_COUNT;
  // phần thân giống nhau cho mọi cỡ: tính một lần; id gradient riêng theo hình (av<i>…) — trùng id chỉ khi cùng hình, cùng nội dung
  const h = heroOf(i);
  if (!cache.has(i)) cache.set(i, badgePortrait('av' + i, h.key, h.aura));
  return `<svg class="avatar-svg" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-hero="${h.key}">${cache.get(i)}</svg>`;
}

// Biểu tượng đính kèm ở góc hình đại diện: chỉ biểu tượng của huy hiệu đang chọn (vd ngọn lửa), cắt viền như nhãn dán
const symCache = new Map();
export function avatarWithSymbol(index, size = 48, symSize = Math.round(size * 0.56)) {
  const i = Math.abs(Math.floor(Number(index) || 0)) % AVATAR_COUNT;
  const h = heroOf(i);
  if (!symCache.has(i)) symCache.set(i, badgeSymbol('as' + i, h.key, h.aura));
  return `<span class="av-wrap" style="--av:${size}px;--avs:${symSize}px;--glow:${h.aura}">${avatarSvg(i, size)}<svg class="av-sym" width="${symSize}" height="${symSize}" viewBox="0 0 100 100" overflow="visible" aria-hidden="true" focusable="false">${symCache.get(i)}</svg></span>`;
}
