// Lỗi của chương trình Python (cú pháp + khi chạy).
// Mỗi lỗi có: kind (tên lỗi Python, vd 'SyntaxError'), code (mã nội bộ để dịch
// thông báo thân thiện), params, line, col. Thông báo thân thiện tiếng Việt /
// tiếng Anh được sinh ở src/lang/friendly.js, không nằm ở đây.

export class PySyntaxError {
  constructor(kind, code, params, line, col, endCol) {
    this.kind = kind;          // 'SyntaxError' | 'IndentationError'
    this.code = code;          // vd 'missing_colon'
    this.params = params || {};
    this.line = line || 0;
    this.col = col || 0;
    this.endCol = endCol || (this.col + 1);
    this.isPySyntaxError = true;
  }
}

export function syntaxError(code, params, tokOrLine, col) {
  if (tokOrLine && typeof tokOrLine === 'object') {
    return new PySyntaxError('SyntaxError', code, params, tokOrLine.line, tokOrLine.col, tokOrLine.endCol);
  }
  return new PySyntaxError('SyntaxError', code, params, tokOrLine, col);
}

export function indentError(code, params, line, col) {
  return new PySyntaxError('IndentationError', code, params, line, col);
}

// Khoảng cách Damerau-Levenshtein (có tính hoán vị 2 ký tự liền nhau: foward/froward).
export function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d = [];
  for (let i = 0; i <= m; i++) { d.push(new Array(n + 1).fill(0)); d[i][0] = i; }
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1);
      }
      d[i][j] = v;
    }
  }
  return d[m][n];
}

// Tìm từ gần giống nhất trong danh sách ứng viên (null nếu không có từ nào đủ gần).
export function suggest(word, candidates) {
  if (!word) return null;
  const w = String(word);
  const lower = w.toLowerCase();
  let best = null, bestScore = Infinity;
  for (const c of candidates) {
    if (!c || c === w) continue;
    const cl = c.toLowerCase();
    if (cl === lower) return c; // chỉ khác hoa/thường
    const dist = editDistance(lower, cl);
    const limit = w.length <= 2 ? 0 : w.length <= 4 ? 1 : w.length <= 7 ? 2 : 3;
    if (dist <= limit && dist < bestScore) { best = c; bestScore = dist; }
  }
  return best;
}
