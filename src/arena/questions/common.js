// Đấu trường Code (bản 2.21.0-beta.23): phần dùng chung của các mẫu câu hỏi nhanh.
// Lựa chọn là chuỗi, hoặc { vi, en } khi đáp án là chữ cần dịch (tên hình, "ô A"…).

export const int = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));
export const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];
export const shuffle = (rand, arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const keyOf = (c) => (typeof c === 'string' ? c : c && c.vi);

// số thực kiểu Python: 90 → "90.0"
export const pyFloat = (x) => (Number.isInteger(x) ? x + '.0' : String(x));
const isFloatText = (s) => /^-?\d+\.\d+$/.test(s);

// Gộp đáp án đúng + các đáp án sai "hợp lý" thành 4 lựa chọn (không trùng, không rỗng).
// Số trong danh sách sai được viết cùng kiểu với đáp án đúng (số thực có ".0") để không lộ đáp án.
export function buildChoices(truth, wrong, rand) {
  const tk = keyOf(truth);
  const asFloat = isFloatText(tk);
  const fmt = (w) => {
    if (typeof w === 'number') return asFloat ? pyFloat(w) : String(w);
    if (typeof w === 'string' && asFloat && /^-?\d+$/.test(w)) return w + '.0';
    return w;
  };
  const out = [];
  for (const w0 of wrong) {
    const w = fmt(w0);
    const k = keyOf(w);
    if (typeof k !== 'string' || !k.trim() || k === tk || out.some((o) => keyOf(o) === k)) continue;
    if (asFloat && !isFloatText(k)) continue;
    out.push(w);
    if (out.length === 3) break;
  }
  // bù cho đủ: số lệch dần, hoặc thêm dấu "!"
  const n = Number(tk);
  for (let k = 1; out.length < 3 && k < 40; k++) {
    let s;
    if (/^-?\d+(\.\d+)?$/.test(tk) && Number.isFinite(n)) s = fmt(n + (k % 2 ? Math.ceil(k / 2) : -Math.ceil(k / 2)));
    else if (typeof truth === 'string') s = truth + '!'.repeat(k);
    else s = { vi: truth.vi + ' ' + '?'.repeat(k), en: truth.en + ' ' + '?'.repeat(k) };
    const sk = keyOf(s);
    if (sk !== tk && !out.some((o) => keyOf(o) === sk)) out.push(s);
  }
  const answer = Math.floor(rand() * 4);
  const choices = out.slice(0, 3);
  choices.splice(answer, 0, truth);
  return { choices, answer };
}
