// Đấu trường Code (bản 2.21.0-beta.23): câu hỏi nhanh Python chương 31–35.
// Mỗi mẫu: make(rand, diff) → { code, input?, wrong[], explain{vi,en}, prompt?, truth?(kết quả chạy) }.
// ĐÁP ÁN ĐÚNG luôn lấy từ chạy thật bằng runOnce (bộ chạy Level 3); truth() chỉ đọc kết quả chạy (dòng cuối, hình rùa vẽ…).
import { runOnce, normalizeOutput } from '../../pylab/grade.js';
import { makePy1Question, PY1_TEMPLATES } from './python1.js';
import { int, pick, buildChoices } from './common.js';

const PRINTS = { vi: 'Chương trình này in ra gì?', en: 'What does this program print?' };
const LAST = { vi: 'Dòng cuối cùng in ra là gì?', en: 'What is the last line printed?' };
const SHAPE = { vi: 'Rùa vẽ ra hình gì?', en: 'What shape does the turtle draw?' };
const DIST = { vi: 'Rùa đã vẽ tổng cộng bao nhiêu bước?', en: 'How many steps long is the whole drawing?' };
const lastLine = (r) => { const l = normalizeOutput(r.output).split('\n'); return l[l.length - 1]; };
const sum = (a) => a.reduce((s, x) => s + x, 0);
const list = (rand, n, lo, hi) => Array.from({ length: n }, () => int(rand, lo, hi));
const pyList = (a) => '[' + a.join(', ') + ']';
const WORDS = ['robot', 'python', 'banana', 'scratch', 'laptop', 'rocket', 'camera', 'tomato'];

const SHAPES = {
  3: { vi: 'tam giác', en: 'triangle' }, 4: { vi: 'hình vuông', en: 'square' }, 5: { vi: 'ngũ giác', en: 'pentagon' },
  6: { vi: 'lục giác', en: 'hexagon' }, 7: { vi: 'thất giác', en: 'heptagon' }, 8: { vi: 'bát giác', en: 'octagon' },
};
export const shapeName = (n) => SHAPES[n] || { vi: `hình ${n} cạnh`, en: `${n}-sided shape` };
// lựa chọn sai cho câu "vẽ ra hình gì": các hình gần số cạnh nhất trước (n±1, n±2…), luôn đủ 3 tên hình thật khác nhau
export const shapeWrongs = (n) => [1, -1, 2, -2, 3, -3, 4, -4, 5].map((d) => n + d).filter((k) => k >= 3 && k <= 8 && k !== n).map(shapeName);
const lines = (r) => (r.world ? r.world.items.filter((x) => x.t === 'line') : []);

const CH32 = [
  {
    id: 'branch', minDiff: 1,
    make(rand, diff) {
      const a = int(rand, 2, diff === 1 ? 15 : 40), b = int(rand, 2, diff === 1 ? 15 : 40), c = int(rand, 1, 9);
      if (diff === 3) {
        return {
          code: `x = ${a}\nif x > ${b} and x % 2 == 0:\n    x = x - ${c}\nelse:\n    x = x + ${c}\nprint(x)`,
          wrong: [a - c, a + c, a, a + c + 1],
          explain: { vi: `Cả hai điều kiện phải đúng (x > ${b} VÀ x chẵn) thì mới trừ ${c}, ngược lại cộng ${c}.`, en: `Both must be true (x > ${b} AND x is even) to subtract ${c}; otherwise add ${c}.` },
        };
      }
      return {
        code: `x = ${a}\nif x > ${b}:\n    x = x - ${c}\nelse:\n    x = x + ${c}\nprint(x)`,
        wrong: [a - c, a + c, a, a - c - 1],
        explain: { vi: `${a} ${a > b ? '>' : '≤'} ${b} nên chạy nhánh ${a > b ? 'if' : 'else'}.`, en: `${a} ${a > b ? '>' : '≤'} ${b}, so the ${a > b ? 'if' : 'else'} branch runs.` },
      };
    },
  },
  {
    id: 'grade', minDiff: 1,
    make(rand, diff) {
      const d = diff === 1 ? String(int(rand, 3, 10)) : (int(rand, 6, 20) / 2).toFixed(1);
      const body = 'if diem >= 8:\n    print("Gioi")\nelif diem >= 6.5:\n    print("Kha")\nelif diem >= 5:\n    print("Trung binh")\nelse:\n    print("Yeu")';
      const viaInput = diff === 3;
      return {
        code: (viaInput ? 'diem = float(input())\n' : `diem = ${d}\n`) + body,
        input: viaInput ? [d] : undefined,
        wrong: ['Gioi', 'Kha', 'Trung binh', 'Yeu'],
        explain: { vi: 'Python xét từ trên xuống, gặp điều kiện đúng đầu tiên thì in rồi bỏ qua các nhánh sau.', en: 'Python checks from the top and runs only the first branch that is true.' },
      };
    },
  },
  {
    id: 'andor', minDiff: 2,
    make(rand, diff) {
      const a = int(rand, 1, 12), b = int(rand, 1, 12);
      return {
        code: `a = ${a}\nb = ${b}\nif a > b and a % 2 == 0:\n    print(1)\nelif a > b or b % 2 == 0:\n    print(2)\nelif a == b:\n    print(3)\nelse:\n    print(4)`,
        wrong: ['1', '2', '3', '4'],
        explain: { vi: '"and" cần cả hai vế đúng, "or" chỉ cần một vế đúng.', en: '"and" needs both sides true, "or" needs just one.' },
      };
    },
  },
  {
    id: 'fizz', minDiff: 1,
    make(rand, diff) {
      const n = pick(rand, diff === 1 ? [3, 5, 6, 9, 10, 15, 7, 8] : [12, 15, 20, 21, 25, 30, 45, 14, 22]);
      return {
        code: `n = ${n}\nif n % 3 == 0 and n % 5 == 0:\n    print("FizzBuzz")\nelif n % 3 == 0:\n    print("Fizz")\nelif n % 5 == 0:\n    print("Buzz")\nelse:\n    print(n)`,
        wrong: ['FizzBuzz', 'Fizz', 'Buzz', String(n)],
        explain: { vi: `${n} % 3 = ${n % 3}, ${n} % 5 = ${n % 5} (số dư bằng 0 là chia hết).`, en: `${n} % 3 = ${n % 3}, ${n} % 5 = ${n % 5} (remainder 0 means divisible).` },
      };
    },
  },
];

const CH33 = [
  {
    id: 'rangesum', minDiff: 1,
    make(rand, diff) {
      if (diff === 1) {
        const n = int(rand, 3, 6);
        const v = Array.from({ length: n }, (_, i) => i + 1);
        return {
          code: `s = 0\nfor i in range(1, ${n + 1}):\n    s = s + i\nprint(s)`, wrong: [sum(v) - n, sum(v) + n + 1, n, sum(v) - 1],
          explain: { vi: `range(1, ${n + 1}) đi từ 1 tới ${n} (không lấy ${n + 1}).`, en: `range(1, ${n + 1}) goes from 1 to ${n} (${n + 1} is left out).` },
        };
      }
      const a = int(rand, 1, 6), st = diff === 3 ? int(rand, 2, 3) : 1, b = a + st * int(rand, 3, 6);
      const v = []; for (let i = a; i < b; i += st) v.push(i);
      return {
        code: `s = 0\nfor i in range(${a}, ${b}${st > 1 ? ', ' + st : ''}):\n    s = s + i\nprint(s)`,
        wrong: [sum(v) + b, sum(v) - v[0], sum(v) - v[v.length - 1], v.length],
        explain: { vi: `Các giá trị của i: ${v.join(', ')} — số ${b} không được lấy.`, en: `i takes ${v.join(', ')} — ${b} itself is left out.` },
      };
    },
  },
  {
    id: 'whilecount', minDiff: 1,
    make(rand, diff) {
      if (diff === 1) {
        const k = int(rand, 2, 4), n = k * int(rand, 2, 5) + int(rand, 0, k - 1);
        const c = Math.ceil(n / k);
        return {
          code: `n = ${n}\ndem = 0\nwhile n > 0:\n    n = n - ${k}\n    dem = dem + 1\nprint(dem)`, wrong: [c - 1, c + 1, Math.floor(n / k) === c ? c + 2 : Math.floor(n / k)],
          explain: { vi: `Mỗi vòng trừ ${k}, dừng khi n không còn lớn hơn 0.`, en: `Each loop takes away ${k}; it stops once n is no longer above 0.` },
        };
      }
      const n = int(rand, diff === 2 ? 8 : 40, diff === 2 ? 40 : 200);
      let c = 0; for (let m = n; m > 1; m = Math.floor(m / 2)) c++;
      return {
        code: `n = ${n}\ndem = 0\nwhile n > 1:\n    n = n // 2\n    dem = dem + 1\nprint(dem)`, wrong: [c + 1, c - 1, Math.floor(n / 2)],
        explain: { vi: 'Mỗi vòng chia đôi n (lấy phần nguyên) cho tới khi n còn 1.', en: 'Each loop halves n (whole number) until n is 1.' },
      };
    },
  },
  {
    id: 'lastline', minDiff: 1,
    make(rand, diff) {
      const a = int(rand, 0, 3), b = a + int(rand, 3, diff === 1 ? 5 : 8), k = int(rand, 2, diff === 3 ? 9 : 5);
      const expr = diff === 3 ? `i * ${k} + 1` : `i * ${k}`;
      const f = (i) => (diff === 3 ? i * k + 1 : i * k);
      return {
        prompt: LAST, code: `for i in range(${a}, ${b}):\n    print(${expr})`, truth: lastLine,
        wrong: [f(b), f(b - 2), f(a), f(b - 1) + 1],
        explain: { vi: `Lần cuối i = ${b - 1} (không phải ${b}).`, en: `The last value of i is ${b - 1} (not ${b}).` },
      };
    },
  },
  {
    id: 'stars', minDiff: 1,
    make(rand, diff) {
      if (diff === 3) {
        const n = int(rand, 3, 6), m = int(rand, 2, 5);
        return {
          code: `dem = 0\nfor i in range(${n}):\n    for j in range(${m}):\n        dem = dem + 1\nprint(dem)`, wrong: [n + m, n * m + m, n * (m + 1), (n - 1) * m],
          explain: { vi: `Vòng ngoài ${n} lần, mỗi lần vòng trong ${m} lần: ${n} × ${m}.`, en: `Outer loop ${n} times, inner ${m} times each: ${n} × ${m}.` },
        };
      }
      const n = int(rand, 3, diff === 1 ? 4 : 6);
      const t = (n * (n + 1)) / 2;
      return {
        prompt: { vi: 'Có tất cả bao nhiêu dấu * được in ra?', en: 'How many * are printed in total?' },
        code: `for i in range(1, ${n + 1}):\n    print("*" * i)`, truth: (r) => String((r.output.match(/\*/g) || []).length),
        wrong: [n * n, t - n, t + n + 1, n],
        explain: { vi: `Dòng 1 có 1 dấu, dòng 2 có 2 dấu… tới dòng ${n}: 1 + 2 + … + ${n}.`, en: `Line 1 has 1, line 2 has 2 … up to line ${n}: 1 + 2 + … + ${n}.` },
      };
    },
  },
];

const CH34 = [
  {
    id: 'index', minDiff: 1,
    make(rand, diff) {
      const a = list(rand, diff === 1 ? 4 : 6, 1, 50);
      const neg = diff >= 2 && rand() < 0.6;
      const k = neg ? -int(rand, 1, 3) : int(rand, 0, a.length - 1);
      const at = (i) => a[(i + a.length) % a.length];
      return {
        code: `a = ${pyList(a)}\nprint(a[${k}])`, wrong: [at(k + 1), at(k - 1), neg ? at(-k) : at(k + 2), a.length],
        explain: neg
          ? { vi: `Chỉ số âm đếm từ cuối: a[-1] là phần tử cuối cùng.`, en: `Negative indexes count from the end: a[-1] is the last item.` }
          : { vi: 'Chỉ số bắt đầu từ 0: a[0] là phần tử đầu tiên.', en: 'Indexes start at 0: a[0] is the first item.' },
      };
    },
  },
  {
    id: 'slice', minDiff: 1,
    make(rand, diff) {
      const s = pick(rand, WORDS);
      const i = int(rand, 1, 2), j = int(rand, i + 2, Math.min(s.length, i + (diff === 1 ? 3 : 4)));
      if (diff === 3) {
        return {
          code: `s = "${s}"\nprint(s[${i}:] + s[:${i}])`, wrong: [s.slice(i + 1) + s.slice(0, i + 1), s.slice(0, i) + s.slice(i), s.slice(i - 1) + s.slice(0, i - 1), s.slice(i)],
          explain: { vi: `s[${i}:] lấy từ vị trí ${i} tới hết, s[:${i}] lấy ${i} chữ đầu.`, en: `s[${i}:] is from position ${i} to the end, s[:${i}] is the first ${i} letters.` },
        };
      }
      return {
        code: `s = "${s}"\nprint(s[${i}:${j}])`, wrong: [s.slice(i, j + 1), s.slice(i + 1, j + 1), s.slice(i - 1, j), s.slice(i + 1, j)],
        explain: { vi: `s[${i}:${j}] lấy từ vị trí ${i} tới trước vị trí ${j} (đếm từ 0).`, en: `s[${i}:${j}] takes positions ${i} up to (not including) ${j}, counting from 0.` },
      };
    },
  },
  {
    id: 'maxmin', minDiff: 1,
    make(rand, diff) {
      const a = list(rand, diff === 1 ? 4 : 5, 1, diff === 1 ? 20 : 60);
      const mx = Math.max(...a), mn = Math.min(...a);
      if (diff === 1) return { code: `a = ${pyList(a)}\nprint(max(a))`, wrong: [mn, a[a.length - 1], a[0], a.length], explain: { vi: 'max(a) là số lớn nhất trong danh sách.', en: 'max(a) is the biggest number in the list.' } };
      if (diff === 2) return { code: `a = ${pyList(a)}\nprint(max(a) - min(a))`, wrong: [mx, mx + mn, mx - a[0], mn], explain: { vi: `Lớn nhất ${mx}, nhỏ nhất ${mn}.`, en: `Biggest ${mx}, smallest ${mn}.` } };
      const s = sum(a);
      return { code: `a = ${pyList(a)}\nprint(sum(a) // len(a))`, wrong: [s, Math.floor(s / a.length) + 1, s % a.length, a.length], explain: { vi: `Tổng ${s} chia nguyên cho ${a.length} phần tử.`, en: `The sum ${s}, whole-number divided by ${a.length} items.` } };
    },
  },
  {
    id: 'sorted', minDiff: 1,
    make(rand, diff) {
      const a = list(rand, 5, 1, 40);
      const rev = diff === 3;
      const s = a.slice().sort((x, y) => (rev ? y - x : x - y));
      const k = int(rand, 0, diff === 1 ? 1 : 3);
      return {
        code: `a = ${pyList(a)}\nb = sorted(a${rev ? ', reverse=True' : ''})\nprint(b[${k}])`, wrong: [a[k], s[k + 1], s[Math.max(0, k - 1)], s[s.length - 1 - k]],
        explain: { vi: `Sau khi xếp ${rev ? 'giảm' : 'tăng'} dần: ${s.join(', ')}.`, en: `Sorted ${rev ? 'high to low' : 'low to high'}: ${s.join(', ')}.` },
      };
    },
  },
  {
    id: 'strfn', minDiff: 1,
    make(rand, diff) {
      const s = pick(rand, WORDS);
      const op = diff === 1 ? pick(rand, ['len', 'upper']) : pick(rand, ['rev', 'count', 'upper']);
      if (op === 'len') return { code: `s = "${s}"\nprint(len(s))`, wrong: [s.length - 1, s.length + 1, s], explain: { vi: 'len đếm số chữ cái trong chuỗi.', en: 'len counts the letters in the string.' } };
      if (op === 'upper') return { code: `s = "${s}"\nprint(s.upper())`, wrong: [s, s[0].toUpperCase() + s.slice(1), s.toLowerCase().split('').reverse().join('').toUpperCase()], explain: { vi: 'upper() đổi mọi chữ thành chữ in hoa.', en: 'upper() makes every letter a capital.' } };
      if (op === 'rev') return { code: `s = "${s}"\nprint(s[::-1])`, wrong: [s, s.slice(1) + s[0], s.slice(0, -1).split('').reverse().join('')], explain: { vi: 's[::-1] đọc chuỗi từ cuối về đầu.', en: 's[::-1] reads the string backwards.' } };
      const ch = pick(rand, s.split(''));
      const c = s.split(ch).length - 1;
      return { code: `s = "${s}"\nprint(s.count("${ch}"))`, wrong: [c + 1, c - 1 > 0 ? c - 1 : c + 2, s.length], explain: { vi: `Đếm số lần chữ "${ch}" xuất hiện.`, en: `Counts how many times "${ch}" appears.` } };
    },
  },
];

const CH35 = [
  {
    id: 'heading', minDiff: 1,
    make(rand, diff) {
      const n = int(rand, 2, diff === 1 ? 3 : 5), d = pick(rand, diff === 1 ? [90, 45] : [30, 45, 60, 72, 90, 120]);
      if (diff >= 2 && rand() < 0.5) {
        const e = pick(rand, [30, 45, 90]);
        const h = (((n * d - e) % 360) + 360) % 360;
        return {
          code: `import turtle\nfor i in range(${n}):\n    turtle.forward(40)\n    turtle.left(${d})\nturtle.right(${e})\nprint(turtle.heading())`,
          wrong: [(h + e * 2) % 360, (n * d) % 360, ((n - 1) * d - e + 360) % 360, (h + 180) % 360],
          explain: { vi: `Rẽ trái ${n} × ${d}° rồi rẽ phải ${e}° (hướng tính trong 0–360°).`, en: `Turn left ${n} × ${d}° then right ${e}° (direction counted 0–360°).` },
        };
      }
      const h = (n * d) % 360;
      return {
        code: `import turtle\nfor i in range(${n}):\n    turtle.forward(40)\n    turtle.left(${d})\nprint(turtle.heading())`,
        wrong: [((n - 1) * d) % 360, ((n + 1) * d) % 360, (360 - h) % 360, d],
        explain: { vi: `Rùa bắt đầu ở hướng 0°, mỗi vòng rẽ trái ${d}°: ${n} × ${d}°.`, en: `The turtle starts at 0° and turns left ${d}° each loop: ${n} × ${d}°.` },
      };
    },
  },
  {
    id: 'shape', minDiff: 1,
    make(rand, diff) {
      const n = int(rand, 3, diff === 1 ? 6 : 8);
      const turn = diff === 1 ? `turtle.left(${360 / n})` : `turtle.right(360 / ${diff === 3 ? 'n' : n})`;
      const head = diff === 3 ? `n = ${n}\n` : '';
      return {
        prompt: SHAPE,
        code: `import turtle\n${head}for i in range(${diff === 3 ? 'n' : n}):\n    turtle.forward(60)\n    ${turn}`,
        truth: (r) => shapeName(lines(r).length),
        wrong: shapeWrongs(n),
        explain: { vi: `Lặp ${n} lần, mỗi lần vẽ một cạnh rồi quay 360 / ${n} độ: ${n} cạnh.`, en: `${n} loops, one side each and a 360 / ${n}° turn: ${n} sides.` },
      };
    },
  },
  {
    id: 'distance', minDiff: 1,
    make(rand, diff) {
      const n = int(rand, 2, 4), d = pick(rand, [20, 30, 40, 50]);
      if (diff === 3) {
        return {
          prompt: DIST,
          code: `import turtle\nfor i in range(${n}):\n    turtle.forward(${d})\n    turtle.penup()\n    turtle.forward(10)\n    turtle.pendown()`,
          truth: (r) => String(Math.round(sum(lines(r).filter((l) => l.width > 0).map((l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1))))),
          wrong: [n * (d + 10), n * d - d, n * d + 10, d],
          explain: { vi: 'Khi nhấc bút (penup) rùa vẫn đi nhưng không vẽ.', en: 'After penup the turtle still moves but draws nothing.' },
        };
      }
      const m = diff === 1 ? 1 : int(rand, 2, 3);
      return {
        prompt: DIST,
        code: `import turtle\nfor i in range(${n}):\n    turtle.forward(${d * m})\n    turtle.left(90)`,
        truth: (r) => String(Math.round(sum(lines(r).map((l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1))))),
        wrong: [(n - 1) * d * m, (n + 1) * d * m, d * m, n + d * m],
        explain: { vi: `${n} nét, mỗi nét ${d * m} bước.`, en: `${n} lines of ${d * m} steps each.` },
      };
    },
  },
];

export const PY_TEMPLATES = { 31: PY1_TEMPLATES, 32: CH32, 33: CH33, 34: CH34, 35: CH35 };

// một câu hỏi Python cho chương: { id, kind, prompt, view{type:'code', code, input?}, code, choices[4], answer, explain, time, check? }
export function makePyQuestion(chapter, rand, diff = 1) {
  const d = Math.max(1, Math.min(3, diff | 0));
  if (chapter === 31) {
    const q = makePy1Question(rand, d);
    return { ...q, view: { type: 'code', code: q.code } };
  }
  const pool = (PY_TEMPLATES[chapter] || []).filter((t) => t.minDiff <= d);
  if (!pool.length) throw new Error('không có mẫu câu hỏi Python cho chương ' + chapter);
  for (let attempt = 0; attempt < 10; attempt++) {
    const tpl = pool[Math.floor(rand() * pool.length)];
    const m = tpl.make(rand, d);
    const r = runOnce(m.code, (m.input || []).join('\n'));
    if (r.error || r.timedOut) continue;
    const truth = m.truth ? m.truth(r) : normalizeOutput(r.output);
    if (!truth || (typeof truth === 'string' && !truth.trim())) continue;
    const { choices, answer } = buildChoices(truth, m.wrong, rand);
    const view = { type: 'code', code: m.code };
    if (m.input) view.input = m.input;
    const q = { id: `${tpl.id}:${m.code}|${(m.input || []).join(',')}`, kind: 'py-output', prompt: m.prompt || PRINTS, view, code: m.code, choices, answer, explain: m.explain, time: 15 + 6 * (d - 1) };
    if (m.truth) q.check = m.truth;
    return q;
  }
  throw new Error('không sinh được câu hỏi Python chương ' + chapter);
}
