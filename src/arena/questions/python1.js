// Đấu trường Code (bản 2.21.0-beta.22): câu hỏi nhanh Python chương 1 (print, biến, phép tính, chuỗi).
// Mỗi mẫu sinh một đoạn code ngắn + các đáp án sai "hợp lý"; ĐÁP ÁN ĐÚNG luôn lấy từ chạy thật bằng runOnce (bộ chạy Level 3),
// nên không bao giờ sai. rand: hàm số ngẫu nhiên 0..1; diff: độ khó 1–3.
import { runOnce, normalizeOutput } from '../../pylab/grade.js';

const PROMPT = { vi: 'Chương trình này in ra gì?', en: 'What does this program print?' };
const int = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];
const range = (diff) => (diff === 1 ? [1, 9] : diff === 2 ? [2, 20] : [3, 30]);
const pyFloat = (x) => (Number.isInteger(x) ? x + '.0' : String(x));

export const PY1_TEMPLATES = [
  {
    id: 'prec', minDiff: 1,
    make(rand, diff) {
      const [lo, hi] = range(diff);
      const a = int(rand, lo, hi), b = int(rand, lo, hi), c = int(rand, 2, diff === 1 ? 5 : 9);
      if (diff === 3 && rand() < 0.5) {
        return { code: `print((${a} + ${b}) * ${c})`, wrong: [a + b * c, a + b + c, (a + b) * c + 1, a * c + b], explain: { vi: 'Trong ngoặc tính trước, rồi mới nhân.', en: 'Brackets first, then multiply.' } };
      }
      return { code: `print(${a} + ${b} * ${c})`, wrong: [(a + b) * c, a + b + c, a + b * c + 1, a * b + c], explain: { vi: 'Nhân trước, cộng sau (như toán).', en: 'Multiply before adding, like in maths.' } };
    },
  },
  {
    id: 'reassign', minDiff: 1,
    make(rand, diff) {
      const [lo, hi] = range(diff);
      const a = int(rand, lo, hi), b = int(rand, lo, hi);
      if (diff === 3) {
        return {
          code: `x = ${a}\ny = x * 2\nx = y - ${b}\nprint(x)`, wrong: [a, a * 2, a - b, a * 2 + b],
          explain: { vi: 'Đọc từng dòng: y gấp đôi x, rồi x nhận giá trị mới y − ' + b + '.', en: 'Line by line: y is double x, then x becomes y − ' + b + '.' },
        };
      }
      return {
        code: `x = ${a}\nx = x + ${b}\nprint(x)`, wrong: [a, b, a + b + b, `x + ${b}`],
        explain: { vi: 'Dòng 2 lấy giá trị cũ của x cộng thêm ' + b + ' rồi cất lại vào x.', en: 'Line 2 adds ' + b + ' to the old x and stores it back in x.' },
      };
    },
  },
  {
    id: 'strmul', minDiff: 1,
    make(rand, diff) {
      if (diff === 1 && rand() < 0.5) {
        const ten = pick(rand, ['An', 'Binh', 'Lan', 'Minh', 'Mai']);
        return {
          code: `ten = "${ten}"\nprint("Xin chao " + ten)`, wrong: ['Xin chao ten', `Xin chao${ten}`, `Xin chao + ${ten}`, `"Xin chao ${ten}"`],
          explain: { vi: 'Dấu + nối hai chuỗi; ten là biến nên in ra giá trị của nó.', en: '+ joins two strings; ten is a variable, so its value is printed.' },
        };
      }
      const s = pick(rand, ['ab', 'ha', 'xo', 'hi']);
      const n = int(rand, 2, diff === 1 ? 3 : 4);
      if (diff >= 2) {
        return {
          code: `s = "${s}"\nprint(s * ${n} + "!")`, wrong: [s.repeat(n - 1) + '!', s.repeat(n + 1) + '!', s.repeat(n), `${s}${n}!`],
          explain: { vi: 'Chuỗi × số = lặp lại chuỗi đó, rồi nối thêm "!".', en: 'string × number repeats the string, then "!" is added.' },
        };
      }
      return {
        code: `print("${s}" * ${n})`, wrong: [s.repeat(n - 1) || s + s + s, s.repeat(n + 1), `${s}${n}`, `${s} `.repeat(n).trim()],
        explain: { vi: 'Chuỗi nhân với số thì lặp lại chuỗi đó ' + n + ' lần.', en: 'A string times a number repeats it ' + n + ' times.' },
      };
    },
  },
  {
    id: 'strnum', minDiff: 1,
    make(rand, diff) {
      const a = int(rand, 1, 9), b = int(rand, 1, 9);
      if (diff >= 2 && rand() < 0.5) {
        return {
          code: `x = "${a}"\nprint(x * ${b === 1 ? 2 : Math.min(b, 3)})`, wrong: [a * (b === 1 ? 2 : Math.min(b, 3)), `${a} * ${b === 1 ? 2 : Math.min(b, 3)}`, `${a}${a}${a}${a}`, `x${a}`],
          explain: { vi: 'x là chuỗi "' + a + '" (có ngoặc kép), nên nhân là lặp chữ, không phải nhân số.', en: 'x is the string "' + a + '" (quoted), so * repeats it instead of multiplying.' },
        };
      }
      if (rand() < 0.5) {
        return {
          code: `print("${a}" + "${b}")`, wrong: [a + b, `${a} ${b}`, `${a}+${b}`, `${b}${a}`],
          explain: { vi: 'Có ngoặc kép là chuỗi: + nối chữ, không cộng số.', en: 'Quotes make text: + joins the characters instead of adding.' },
        };
      }
      return {
        code: `print(${a} + ${b})`, wrong: [`${a}${b}`, `${a} + ${b}`, a + b + 1, `${a} ${b}`],
        explain: { vi: 'Không có ngoặc kép là số, nên + là phép cộng.', en: 'No quotes means numbers, so + adds them.' },
      };
    },
  },
  {
    id: 'sep', minDiff: 1,
    make(rand, diff) {
      const a = int(rand, 1, 9), b = int(rand, 1, 9), c = int(rand, 1, 9);
      if (diff === 1) {
        return {
          code: `print(${a}, ${b})`, wrong: [`${a}${b}`, `${a},${b}`, `${a}, ${b}`, `${a}\\n${b}`],
          explain: { vi: 'Dấu phẩy trong print cách các giá trị bằng một dấu cách.', en: 'Commas in print separate the values with one space.' },
        };
      }
      const sep = pick(rand, ['-', ':', '/']);
      return {
        code: `print(${a}, ${b}, ${c}, sep="${sep}")`, wrong: [`${a} ${b} ${c}`, `${a}${b}${c}`, `${a}${sep} ${b}${sep} ${c}`, `${a}, ${b}, ${c}`],
        explain: { vi: 'sep="' + sep + '" thay dấu cách giữa các giá trị bằng ' + sep + '.', en: 'sep="' + sep + '" puts ' + sep + ' between the values instead of a space.' },
      };
    },
  },
  {
    id: 'divmod', minDiff: 2,
    make(rand, diff) {
      const b = int(rand, 2, diff === 2 ? 5 : 9);
      const a = int(rand, b + 1, diff === 2 ? 30 : 60);
      const q = Math.floor(a / b), r = a % b;
      return {
        code: `print(${a} // ${b}, ${a} % ${b})`, wrong: [`${r} ${q}`, `${pyFloat(a / b)} ${r}`, `${q}`, `${q} ${r + 1}`, `${q + 1} ${r}`],
        explain: { vi: '// là chia lấy phần nguyên, % là lấy phần dư: ' + a + ' = ' + b + ' × ' + q + ' + ' + r + '.', en: '// is whole-number division, % is the remainder: ' + a + ' = ' + b + ' × ' + q + ' + ' + r + '.' },
      };
    },
  },
];

// một câu hỏi: { id, kind, prompt, code, choices[4], answer, explain, time }
export function makePy1Question(rand, diff = 1) {
  const d = Math.max(1, Math.min(3, diff | 0));
  const pool = PY1_TEMPLATES.filter((t) => t.minDiff <= d);
  for (let attempt = 0; attempt < 10; attempt++) {
    const tpl = pool[Math.floor(rand() * pool.length)];
    const m = tpl.make(rand, d);
    const r = runOnce(m.code);
    if (r.error || r.timedOut) continue;
    const right = normalizeOutput(r.output);
    if (!right) continue;
    const wrong = [];
    for (const w of m.wrong) {
      const s = String(w);
      if (s.trim() && s !== right && !wrong.includes(s)) wrong.push(s);
    }
    // thiếu đáp án sai (trùng nhau): bù bằng số lệch, hoặc thêm dấu chấm than
    for (let k = 1; wrong.length < 3 && k < 20; k++) {
      const n = Number(right);
      const s = Number.isFinite(n) && /^-?\d+$/.test(right) ? String(n + (k % 2 ? k : -k)) : right + '!'.repeat(k);
      if (s !== right && !wrong.includes(s)) wrong.push(s);
    }
    const choices = wrong.slice(0, 3);
    const answer = Math.floor(rand() * 4);
    choices.splice(answer, 0, right);
    return { id: `${tpl.id}:${m.code}`, kind: 'py-output', prompt: PROMPT, code: m.code, choices, answer, explain: m.explain, time: 12 + 6 * (d - 1) };
  }
  throw new Error('không sinh được câu hỏi Python');
}
