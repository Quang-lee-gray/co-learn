// Dàn 12 nhân vật hình đại diện của RoboNhí (tự thiết kế). HEROES: mã + tên + màu năng lượng (giữ đúng số thứ tự 0..11 đã lưu ở users.avatar); DARK: tham số vẽ chân dung mặt nạ (src/art/dark.js).
export const HEROES = [
  { key: 'phong', name: { vi: 'Phong', en: 'Phong' }, style: 'spiky', hair: '#E8EEF8', eye: '#3BA7FF', skin: 'light', cloth: '#F1F5FB', trim: '#2F6FEB', aura: '#38BDF8', eyes: 'sharp', glow: true, sword: true },
  { key: 'hoa', name: { vi: 'Hỏa', en: 'Hoa' }, style: 'spiky', hair: '#E5383B', eye: '#F7B731', skin: 'warm', cloth: '#2B1D2E', trim: '#E5383B', aura: '#FF7A1A', eyes: 'sharp', acc: ['headband'], mouth: 'smile' },
  { key: 'bang', name: { vi: 'Băng', en: 'Bang' }, style: 'long', hair: '#BFD8F6', eye: '#4FC3F7', skin: 'light', cloth: '#E8F2FF', trim: '#5B8DEF', aura: '#7DD3FC', eyes: 'round', lashes: true, acc: ['pin'], blush: true },
  { key: 'loi', name: { vi: 'Lôi', en: 'Loi' }, style: 'messy', hair: '#2A2438', eye: '#B57BFF', skin: 'light', cloth: '#241B3A', trim: '#8B5CF6', aura: '#A855F7', eyes: 'sharp', glow: true, acc: ['scar'] },
  { key: 'ho', name: { vi: 'Hồ Ly', en: 'Fox' }, style: 'messy', hair: '#F2802E', eye: '#F7C548', skin: 'light', cloth: '#FFF4E6', trim: '#E5383B', aura: '#FBBF24', eyes: 'round', acc: ['foxEars'], mouth: 'smile' },
  { key: 'mieu', name: { vi: 'Miêu', en: 'Mieu' }, style: 'long', hair: '#F48FB1', eye: '#34D399', skin: 'light', cloth: '#FDE7F3', trim: '#DB2777', aura: '#F472B6', eyes: 'round', lashes: true, acc: ['catEars'], blush: true, mouth: 'smile' },
  { key: 'long', name: { vi: 'Long', en: 'Long' }, style: 'spiky', hair: '#1F5F5B', eye: '#FF4D4D', skin: 'warm', cloth: '#16302E', trim: '#14B8A6', aura: '#2DD4BF', eyes: 'sharp', glow: true, acc: ['horns'], armor: true },
  { key: 'anh', name: { vi: 'Ảnh', en: 'Anh' }, style: 'messy', hair: '#1E2340', eye: '#FF3B5C', skin: 'light', cloth: '#151A30', trim: '#2B3254', aura: '#E11D48', eyes: 'sharp', glow: true, mask: true },
  { key: 'nguyet', name: { vi: 'Nguyệt', en: 'Nguyet' }, style: 'long', hair: '#7C5CD6', eye: '#C4B5FD', skin: 'light', cloth: '#2E2552', trim: '#C4B5FD', aura: '#818CF8', eyes: 'round', lashes: true, acc: ['moon'] },
  { key: 'kim', name: { vi: 'Kim', en: 'Kim' }, style: 'swept', hair: '#F6C453', eye: '#2F80ED', skin: 'light', cloth: '#FFF8E1', trim: '#D4A017', aura: '#FACC15', eyes: 'sharp', acc: ['crown'], armor: true, mouth: 'smile' },
  { key: 'moc', name: { vi: 'Mộc', en: 'Moc' }, style: 'pony', hair: '#3E9B5F', eye: '#22C55E', skin: 'warm', cloth: '#ECFDF3', trim: '#15803D', aura: '#4ADE80', eyes: 'round', lashes: true, acc: ['leaf'], mouth: 'smile' },
  { key: 'co', name: { vi: 'Cơ Giáp', en: 'Mecha' }, style: 'swept', hair: '#DDE7EE', eye: '#22D3EE', skin: 'light', cloth: '#1F2937', trim: '#22D3EE', aura: '#06B6D4', eyes: 'sharp', glow: true, acc: ['visor'], armor: true },
];

// Phong cách "huyền ảo – tối" (bản 2.6): mỗi nhân vật một mặt nạ kim loại riêng, một mắt rực lửa năng lượng.
// Cùng thứ tự với HEROES (số hình đại diện 0..11 giữ nguyên).
export const DARK = {
  phong: { mask: 'wing', metal: 'silver', aura: '#38BDF8', hair: '#C9D3E6', skin: '#E8D2C6', flame: 'L' },
  hoa: { mask: 'demon', metal: 'iron', aura: '#FF5A1F', hair: '#3A1414', skin: '#E2BFA8', flame: 'R', horns: true },
  bang: { mask: 'crown', metal: 'silver', aura: '#7DD3FC', hair: '#AFC4E2', skin: '#EED9D0', flame: 'L', female: true },
  loi: { mask: 'bolt', metal: 'iron', aura: '#A855F7', hair: '#1A1626', skin: '#E3C8BC', flame: 'R' },
  ho: { mask: 'fox', metal: 'silver', aura: '#FB923C', hair: '#5A2A12', skin: '#E9CDBA', flame: 'L' },
  mieu: { mask: 'cat', metal: 'rose', aura: '#F472B6', hair: '#3B1C2E', skin: '#EED6CC', flame: 'R', female: true },
  long: { mask: 'dragon', metal: 'jade', aura: '#2DD4BF', hair: '#0E2422', skin: '#DDBFA8', flame: 'L', horns: true },
  anh: { mask: 'band', metal: 'iron', aura: '#F43F5E', hair: '#0D0F1A', skin: '#DCC0B0', flame: 'R', mouthCover: true },
  nguyet: { mask: 'moon', metal: 'silver', aura: '#818CF8', hair: '#2A2150', skin: '#EBD5CC', flame: 'L', female: true },
  kim: { mask: 'crown', metal: 'gold', aura: '#FACC15', hair: '#4A3610', skin: '#E6C7AE', flame: 'R' },
  moc: { mask: 'leaf', metal: 'jade', aura: '#4ADE80', hair: '#13301E', skin: '#E6CDB8', flame: 'L', female: true },
  co: { mask: 'visor', metal: 'iron', aura: '#22D3EE', hair: '#C2CCD6', skin: '#E0C9BC', flame: 'R' },
};

// Bản 2.21.0-beta.9: thêm 8 nhân vật mới (số 12..19) — giữ nguyên số 0..11 đã lưu ở users.avatar
HEROES.push(
  { key: 'thep', name: { vi: 'Thép', en: 'Steel' }, aura: '#E2E8F0' },
  { key: 'doc', name: { vi: 'Độc Dược', en: 'Toxin' }, aura: '#A3E635' },
  { key: 'samset', name: { vi: 'Sấm Sét', en: 'Storm' }, aura: '#FDE047' },
  { key: 'hai', name: { vi: 'Hải Vệ', en: 'Tide' }, aura: '#0EA5E9' },
  { key: 'cot', name: { vi: 'Cốt Ảnh', en: 'Bone' }, aura: '#67E8F9' },
  { key: 'phuong', name: { vi: 'Phượng', en: 'Phoenix' }, aura: '#FB7185' },
  { key: 'sao', name: { vi: 'Sao Băng', en: 'Comet' }, aura: '#C084FC' },
  { key: 'thach', name: { vi: 'Thạch Nhân', en: 'Golem' }, aura: '#F97316' },
);
