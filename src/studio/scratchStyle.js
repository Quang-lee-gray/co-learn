// Phong cách vẽ nhân vật sân khấu (bản 2.19) — theo lối vẽ vector phẳng quen thuộc của Scratch (tự vẽ, không sao chép
// hình của Scratch): mỗi mảng màu có viền là chính màu đó đậm hơn (không dùng chung một viền xanh đen dày), nét mảnh
// ~2 px, màu phẳng không đổ bóng / chuyển màu, không má hồng và hạt lấp lánh trang trí. Áp dụng cho mọi trang phục của
// thư viện qua costume() (src/studio/library.js) — một chỗ duy nhất, nhân vật mới tự theo phong cách này.
const NAVY = '#26324A';
const LINE = '#4A5160';   // nét đường (miệng, râu, chân tay vẽ bằng nét) — xám than, mảnh

function rgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const luminance = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

// viền cho một mảng màu: cùng sắc, đậm hơn ~40% (màu rất sáng / trắng: viền xám nhạt; màu rất tối: viền gần trùng màu)
export function strokeFor(fill) {
  const c = rgb(fill);
  const l = luminance(c);
  if (l > 0.93) return '#B5BCC8';
  const k = l < 0.18 ? 0.82 : l > 0.75 ? 0.66 : 0.6;
  return toHex(c.map((v) => v * k));
}

// đổi một ảnh SVG (chuỗi) sang phong cách Scratch
export function restyle(svg) {
  let s = svg;
  // nét mặc định của cả hình: mảnh, xám than (thay viền xanh đen dày 3 px)
  s = s.replace(`stroke="${NAVY}" stroke-width="3"`, `stroke="${LINE}" stroke-width="2"`);
  // bỏ trang trí: má hồng, hạt lấp lánh
  s = s.replace(/<[^<>]*data-fx="(?:blush|sparkle)"[^<>]*\/>/g, '');
  // mỗi mảng màu: viền cùng màu, đậm hơn
  s = s.replace(/<(path|ellipse|circle|rect|polygon)\b([^<>]*?)(\/?)>/g, (m, tag, attrs, close) => {
    const fm = attrs.match(/\bfill="(#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)"/);
    if (!fm || /\bstroke="none"/.test(attrs)) return m;
    const fill = fm[1].toUpperCase();
    if (fill === NAVY) return m;   // chi tiết tối (con ngươi, mũi…): giữ nguyên
    const st = strokeFor(fill);
    let a = attrs;
    if (new RegExp(`\\bstroke="${NAVY}"`, 'i').test(a)) a = a.replace(new RegExp(`\\bstroke="${NAVY}"`, 'i'), `stroke="${st}"`);
    else if (!/\bstroke="/.test(a)) a += ` stroke="${st}"`;
    return `<${tag}${a}${close}>`;
  });
  return s;
}
