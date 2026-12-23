// Chấm bài Level 3: chạy chương trình (không cần thời gian thực) với từng bộ test, hoặc so hình rùa vẽ với lời giải.
import { PyRunner } from './pyRunner.js';
import { TURTLE_HZ } from './turtle.js';
import { codeInfo } from '../lessons/metrics.js';
import { parse } from '../lang/parser.js';

// so kết quả: bỏ khoảng trắng cuối mỗi dòng và các dòng trống ở cuối
export function normalizeOutput(s) {
  return String(s == null ? '' : s).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');
}

const splitInput = (s) => (s === '' ? [] : String(s).replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n'));

// chạy một lần (không hoạt hình). Trả về { output, error, timedOut, world }
export function runOnce(source, input = '', { timeLimit = 2, seed = 1 } = {}) {
  const r = new PyRunner({ stdin: splitInput(input), seed });
  const state = r.runHeadless(source, Math.round(timeLimit * TURTLE_HZ));
  return { state, output: r.output, error: r.error, timedOut: !!r.timedOut, world: r.world };
}

// các bộ test của bài (ví dụ + test ẩn), kết quả mong đợi lấy từ lời giải nếu bài không ghi sẵn
const expectCache = new Map();
export function lessonCases(lesson) {
  const key = lesson.id + '\u0000' + lesson.solution.python;
  if (expectCache.has(key)) return expectCache.get(key);
  const all = [...lesson.examples.map((c) => ({ ...c, hidden: false })), ...lesson.tests.map((c) => ({ ...c, hidden: true }))];
  if (lesson.graphics && !all.length) all.push({ input: '', output: null, hidden: false });
  const cases = all.map((c) => {
    if (c.output !== null && !lesson.graphics) return c;
    const ref = runOnce(lesson.solution.python, c.input, { timeLimit: lesson.timeLimit * 3 });
    return { ...c, output: c.output !== null ? c.output : ref.output, refWorld: lesson.graphics ? ref.world : null, refError: ref.error || (ref.timedOut ? 'timeout' : null) };
  });
  expectCache.set(key, cases);
  return cases;
}

// ---------------------------------------------------------------- so hình vẽ
const lineItems = (w) => w.items.filter((i) => i.t === 'line' && (i.x1 !== i.x2 || i.y1 !== i.y2));
function distToSeg(px, py, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / L)) : 0;
  return Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy));
}
// tỉ lệ điểm mẫu trên các nét của a nằm sát một nét của b (cùng màu nếu cần)
function coverage(a, b, colors) {
  let total = 0, hit = 0;
  for (const s of a) {
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
    const n = Math.max(2, Math.ceil(len / 4));
    for (let i = 0; i <= n; i++) {
      const px = s.x1 + ((s.x2 - s.x1) * i) / n, py = s.y1 + ((s.y2 - s.y1) * i) / n;
      total++;
      if (b.some((t) => (!colors || t.color === s.color) && distToSeg(px, py, t) <= 1.6)) hit++;
    }
  }
  return total ? hit / total : 1;
}
const polyArea = (pts) => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

export function compareDrawings(student, ref, { colors = false } = {}) {
  const a = lineItems(student), b = lineItems(ref);
  const missing = 1 - coverage(b, a, colors);  // phần hình mẫu chưa vẽ
  const extra = 1 - coverage(a, b, colors);    // phần vẽ thừa
  const dots = (w) => w.items.filter((i) => i.t === 'dot');
  const da = dots(student), db = dots(ref);
  const dotsOk = da.length === db.length && db.every((d) => da.some((e) => Math.hypot(e.x - d.x, e.y - d.y) <= 2 && Math.abs(e.r - d.r) <= 1.5 && (!colors || e.color === d.color)));
  const fills = (w) => w.items.filter((i) => i.t === 'fill');
  const fa = fills(student), fb = fills(ref);
  const fillsOk = fa.length === fb.length && fb.every((f) => fa.some((g) => Math.abs(polyArea(g.pts) - polyArea(f.pts)) <= Math.max(20, polyArea(f.pts) * 0.03) && (!colors || g.color === f.color)));
  const bgOk = !colors || student.bg === ref.bg;
  const ok = (b.length === 0 ? a.length === 0 : missing <= 0.02 && extra <= 0.02) && dotsOk && fillsOk && bgOk;
  return { ok, missing, extra, dotsOk, fillsOk, bgOk, drawn: a.length, expected: b.length };
}

// ---------------------------------------------------------------- điều kiện sao
function callsName(source, name) {
  let ast;
  try { ast = parse(String(source || '')); } catch (_) { return false; }
  let found = false;
  const visit = (node) => {
    if (found || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (node.type === 'Call') {
      const fn = node.func;
      if ((fn && fn.type === 'Name' && fn.id === name) || (fn && fn.type === 'Attribute' && fn.attr === name)) { found = true; return; }
    }
    for (const k of Object.keys(node)) if (k !== 'type' && node[k] && typeof node[k] === 'object') visit(node[k]);
  };
  visit(ast);
  return found;
}

export function evalPyCheck(c, source, info) {
  if (c.type === 'mustUse') return { check: c, ok: c.features.every((f) => info.features[f]) };
  if (c.type === 'maxLines') return { check: c, ok: info.lines <= c.count, actual: info.lines };
  if (c.type === 'mustCall') return { check: c, ok: callsName(source, c.name) };
  return { check: c, ok: false };
}

// Chấm cả bài. Kết quả:
// { passed, stars, cases: [{ input, expected, got, ok, error, timedOut, hidden }], drawing, items: { pass, stars2, stars3 } }
export function gradePy(lesson, source) {
  const info = codeInfo(source, 'python');
  const cases = lessonCases(lesson);
  const results = [];
  let drawing = null;
  for (const c of cases) {
    const r = runOnce(source, c.input, { timeLimit: lesson.timeLimit });
    let ok;
    if (lesson.graphics) {
      drawing = c.refWorld ? compareDrawings(r.world, c.refWorld, { colors: lesson.colors }) : { ok: false };
      ok = !r.error && !r.timedOut && drawing.ok;
    } else {
      ok = !r.error && !r.timedOut && normalizeOutput(r.output) === normalizeOutput(c.output);
    }
    results.push({ input: c.input, expected: c.output, got: r.output, ok, error: r.error || null, timedOut: r.timedOut, hidden: c.hidden, world: lesson.graphics ? r.world : null });
    // bài thuật toán: dừng sớm ở bộ test sai đầu tiên (đủ để học sinh sửa), trừ ví dụ hiện sẵn
    if (!ok && (c.hidden || lesson.graphics)) break;
  }
  const passOk = results.length > 0 && results.every((r) => r.ok) && results.length === cases.length;
  const pass = [{ check: lesson.pass[0], ok: passOk }];
  const stars2 = lesson.stars2.map((c) => evalPyCheck(c, source, info));
  const stars3 = lesson.stars3.map((c) => evalPyCheck(c, source, info));
  let stars = 0;
  if (passOk) {
    stars = 1;
    if (stars2.every((x) => x.ok)) {
      stars = 2;
      if (stars3.every((x) => x.ok)) stars = 3;
    }
  }
  return { passed: passOk, stars, cases: results, total: cases.length, drawing, items: { pass, stars2, stars3 }, info };
}
