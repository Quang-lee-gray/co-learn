// Dịp lễ, ngày trọng đại và mùa trong năm (bản 2.21.0-beta.19) — để giao diện đổi hiệu ứng + logo theo ngày, tự về như cũ khi hết dịp.
// Ngày dương lịch và âm lịch Việt Nam (src/fx/lunar.js). Hàm thuần: nhận một Date (giờ trên máy), trả về dịp đang diễn ra.
// fx: kiểu hạt bay trên trang (một kiểu hoặc mảng nhiều kiểu cùng lúc) (src/ui/fx/ambient.js); deco: phụ kiện gắn lên logo (src/ui/fx/logoDeco.js); hue: màu chủ đạo.
import { lunarOf } from './lunar.js';

const solar = (m, d1, d2 = d1) => (_d, s) => s.m === m && s.d >= d1 && s.d <= d2;
const lunar = (m, d1, d2 = d1) => (l) => !l.leap && l.month === m && l.day >= d1 && l.day <= d2;

// thứ tự = ưu tiên (trùng ngày thì lấy dịp đứng trước)
export const OCCASIONS = [
  { id: 'tet', when: (l) => !l.leap && ((l.month === 12 && l.day >= 23) || (l.month === 1 && l.day <= 7)),
    name: { vi: 'Tết Nguyên Đán', en: 'Lunar New Year' }, greet: { vi: 'Chúc mừng năm mới!', en: 'Happy Lunar New Year!' },
    fx: ['blossom', 'lixi'], deco: 'blossom', hue: '#DC2626' },
  { id: 'newyear', when: (_l, s) => (s.m === 12 && s.d === 31) || (s.m === 1 && s.d === 1),
    name: { vi: 'Tết Dương lịch', en: "New Year's Day" }, greet: { vi: 'Chúc mừng năm mới!', en: 'Happy New Year!' },
    fx: 'fireworks', deco: 'firework', hue: '#7C3AED' },
  { id: 'hungkings', when: (l) => lunar(3, 10)(l),
    name: { vi: 'Giỗ Tổ Hùng Vương', en: 'Hung Kings Festival' }, greet: { vi: 'Nhớ ơn các Vua Hùng', en: 'Honouring the Hung Kings' },
    fx: 'flags', deco: 'drum', hue: '#B45309' },
  { id: 'womensday', when: (_l, s) => solar(3, 8)(_l, s),
    name: { vi: 'Quốc tế Phụ nữ 8/3', en: "International Women's Day" }, greet: { vi: 'Tặng hoa cho mẹ, cô và bạn gái nhé!', en: 'Flowers for mums, teachers and girls!' },
    fx: 'flowers', deco: 'flowers', hue: '#DB2777' },
  { id: 'reunification', when: (_l, s) => (s.m === 4 && s.d === 30) || (s.m === 5 && s.d === 1),
    name: { vi: 'Ngày Thống nhất 30/4 – Quốc tế Lao động 1/5', en: 'Reunification Day & Labour Day' }, greet: { vi: 'Mừng ngày Thống nhất đất nước!', en: 'Happy Reunification Day!' },
    fx: 'vnflag', deco: 'flag', hue: '#DC2626' },
  { id: 'children', when: (_l, s) => (s.m === 5 && s.d === 31) || (s.m === 6 && s.d === 1),
    name: { vi: 'Quốc tế Thiếu nhi 1/6', en: "International Children's Day" }, greet: { vi: 'Chúc các bạn nhỏ ngày 1/6 thật vui!', en: "Happy Children's Day!" },
    fx: 'balloons', deco: 'balloons', hue: '#0EA5E9' },
  { id: 'doanngo', when: (l) => lunar(5, 5)(l),
    name: { vi: 'Tết Đoan Ngọ', en: 'Doan Ngo Festival' }, greet: { vi: 'Tết Đoan Ngọ – ăn hoa quả diệt sâu bọ!', en: 'Happy Doan Ngo!' },
    fx: 'fruit', deco: 'fruit', hue: '#16A34A' },
  { id: 'midautumn', when: (l) => lunar(8, 10, 15)(l),
    name: { vi: 'Tết Trung Thu', en: 'Mid-Autumn Festival' }, greet: { vi: 'Trung Thu vui vẻ – rước đèn phá cỗ!', en: 'Happy Mid-Autumn Festival!' },
    fx: 'lanterns', deco: 'lantern', hue: '#F59E0B' },
  { id: 'national', when: (_l, s) => solar(9, 1, 2)(_l, s),
    name: { vi: 'Quốc khánh 2/9', en: 'National Day' }, greet: { vi: 'Mừng Quốc khánh 2/9!', en: 'Happy National Day!' },
    fx: ['vnflag', 'fireworks'], deco: 'flag', hue: '#DC2626' },
  { id: 'school', when: (_l, s) => solar(9, 5)(_l, s),
    name: { vi: 'Ngày khai giảng', en: 'First day of school' }, greet: { vi: 'Chào năm học mới!', en: 'Welcome to the new school year!' },
    fx: 'confetti', deco: 'book', hue: '#2563EB' },
  { id: 'vnwomen', when: (_l, s) => solar(10, 20)(_l, s),
    name: { vi: 'Ngày Phụ nữ Việt Nam 20/10', en: "Vietnamese Women's Day" }, greet: { vi: 'Chúc mẹ, cô và các bạn gái luôn xinh tươi!', en: "Happy Vietnamese Women's Day!" },
    fx: 'flowers', deco: 'flowers', hue: '#DB2777' },
  { id: 'halloween', when: (_l, s) => solar(10, 31)(_l, s),
    name: { vi: 'Halloween', en: 'Halloween' }, greet: { vi: 'Halloween vui nhộn!', en: 'Happy Halloween!' },
    fx: ['bats', 'spooky'], deco: 'pumpkin', hue: '#EA580C' },
  { id: 'teachers', when: (_l, s) => solar(11, 19, 20)(_l, s),
    name: { vi: 'Ngày Nhà giáo Việt Nam 20/11', en: "Vietnamese Teachers' Day" }, greet: { vi: 'Tri ân thầy cô!', en: 'Thank you, teachers!' },
    fx: 'stationery', deco: 'book', hue: '#2563EB' },
  { id: 'christmas', when: (_l, s) => solar(12, 24, 25)(_l, s),
    name: { vi: 'Giáng sinh', en: 'Christmas' }, greet: { vi: 'Giáng sinh an lành!', en: 'Merry Christmas!' },
    fx: 'snow', deco: 'santa', hue: '#DC2626' },
];

export const OCCASION_IDS = OCCASIONS.map((o) => o.id);

export function occasionOn(date = new Date()) {
  const s = { d: date.getDate(), m: date.getMonth() + 1, y: date.getFullYear() };
  const l = lunarOf(date);
  return OCCASIONS.find((o) => o.when(l, s)) || null;
}

export const occasionById = (id) => OCCASIONS.find((o) => o.id === id) || null;

// Mùa: miền Bắc (vĩ độ ≥ 16°) đủ 4 mùa; miền Trung – Nam: mùa khô / mùa mưa
export function seasonOf(date = new Date(), lat = 21) {
  const m = date.getMonth() + 1;
  if (lat >= 16) return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
  return m >= 5 && m <= 11 ? 'rainy' : 'dry';
}
export const SEASON_NAME = {
  spring: { vi: 'Mùa xuân', en: 'Spring' }, summer: { vi: 'Mùa hè', en: 'Summer' }, autumn: { vi: 'Mùa thu', en: 'Autumn' },
  winter: { vi: 'Mùa đông', en: 'Winter' }, rainy: { vi: 'Mùa mưa', en: 'Rainy season' }, dry: { vi: 'Mùa khô', en: 'Dry season' },
};
