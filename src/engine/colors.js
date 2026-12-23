// Bảng màu dùng chung: bút vẽ, đèn LED, mặt sân, cảm biến màu.
// Tên chuẩn (dùng trong Python) là tiếng Anh; chấp nhận cả tên tiếng Việt.

export const COLORS = {
  black: { hex: '#1F2430', vi: 'đen' },
  white: { hex: '#FFFFFF', vi: 'trắng' },
  gray: { hex: '#8A94A6', vi: 'xám' },
  red: { hex: '#E5383B', vi: 'đỏ' },
  orange: { hex: '#F77F00', vi: 'cam' },
  yellow: { hex: '#FFC300', vi: 'vàng' },
  green: { hex: '#2DA44E', vi: 'xanh lá' },
  cyan: { hex: '#1FB5D6', vi: 'xanh ngọc' },
  blue: { hex: '#2F6FEB', vi: 'xanh dương' },
  purple: { hex: '#8B5CF6', vi: 'tím' },
  pink: { hex: '#F472B6', vi: 'hồng' },
  brown: { hex: '#9C6644', vi: 'nâu' },
};

export const COLOR_NAMES = Object.keys(COLORS);

const ALIASES = {
  grey: 'gray', violet: 'purple', magenta: 'pink',
  'den': 'black', 'trang': 'white', 'xam': 'gray', 'do': 'red', 'cam': 'orange', 'vang': 'yellow',
  'xanh la': 'green', 'xanh lá cây': 'green', 'xanh la cay': 'green', 'xanh ngoc': 'cyan', 'xanh dương': 'blue',
  'xanh duong': 'blue', 'xanh': 'blue', 'xanh lam': 'blue', 'tim': 'purple', 'hong': 'pink', 'nau': 'brown',
};

function stripAccents(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

// Trả về { name, hex } hoặc null. Nhận tên tiếng Anh, tiếng Việt (có/không dấu) hoặc mã #RRGGBB.
export function resolveColor(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return { name: s, hex: s.toUpperCase() };
  if (/^#[0-9a-f]{3}$/.test(s)) {
    const hex = '#' + s.slice(1).split('').map((c) => c + c).join('');
    return { name: hex, hex: hex.toUpperCase() };
  }
  if (COLORS[s]) return { name: s, hex: COLORS[s].hex };
  for (const [name, c] of Object.entries(COLORS)) if (c.vi === s) return { name, hex: c.hex };
  const plain = stripAccents(s);
  if (ALIASES[s]) return { name: ALIASES[s], hex: COLORS[ALIASES[s]].hex };
  if (ALIASES[plain]) return { name: ALIASES[plain], hex: COLORS[ALIASES[plain]].hex };
  for (const [name, c] of Object.entries(COLORS)) if (stripAccents(c.vi) === plain) return { name, hex: c.hex };
  return null;
}

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// Độ sáng 0–100 (theo cảm nhận của mắt)
export function brightnessOf(hex) {
  const [r, g, b] = hexToRgb(hex);
  return Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 * 100);
}

// Phân loại một màu bất kỳ về tên màu gần nhất trong bảng (cho cảm biến màu).
export function classifyColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2 / 255;
  const chroma = (max - min) / 255; // độ "sắc" thật, không bị khuếch đại ở màu rất sáng/tối như HSL
  if (chroma < 0.16) {
    if (l > 0.8) return 'white';
    if (l < 0.25) return 'black';
    return 'gray';
  }
  let best = 'gray', bestD = Infinity;
  for (const name of ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'brown']) {
    const [cr, cg, cb] = hexToRgb(COLORS[name].hex);
    const d = (r - cr) ** 2 * 0.3 + (g - cg) ** 2 * 0.59 + (b - cb) ** 2 * 0.11;
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}
