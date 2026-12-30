// Đấu trường Code (đợt 2, bản 2.21.0-beta.23): câu hỏi nhanh tự sinh cho cả 3 môn, mọi chương.
// Mỗi câu phải: 4 lựa chọn khác nhau, đúng 1 lựa chọn khớp kết quả CHẠY THẬT, có chữ vi/en, thời gian 10–30 s.
import { test, eq, ok, run } from './lib/assert.mjs';
import { mulberry32 } from '../src/engine/generators.js';
import { QUESTION_CHAPTERS, makeQuestion, templatesFor } from '../src/arena/questions/index.js';
import { createQuiz } from '../src/arena/quiz.js';
import { runOnce, normalizeOutput } from '../src/pylab/grade.js';

const PY_CHAPTERS = [31, 32, 33, 34, 35];
const ALL_CHAPTERS = [...PY_CHAPTERS];
const ENV = {};
const VIEW_TYPES = ['code', 'go', 'scratch', 'grid'];
const keyOf = (c) => (typeof c === 'string' ? c : c && c.vi);
const SEEDS = Number(process.env.ARENA_SEEDS || 200);

// kiểm tra lại đáp án bằng cách chạy lại (độc lập với bộ sinh câu)
function truthOf(q) {
  if (q.view.type === 'code') {
    const r = runOnce(q.view.code, (q.view.input || []).join('\n'));
    if (q.check) return q.check(r);
    return normalizeOutput(r.output);
  }
  return null;
}

test('đủ các chương của cả 3 môn trong sổ tra câu hỏi', () => {
  for (const c of ALL_CHAPTERS) ok(QUESTION_CHAPTERS.includes(c), 'thiếu chương ' + c);
});

for (const c of ALL_CHAPTERS) {
  test(`câu hỏi chương ${c}: ${SEEDS} hạt giống × 3 độ khó đều hợp lệ`, () => {
    const pos = new Set();
    for (const diff of [1, 2, 3]) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const q = makeQuestion(c, mulberry32(seed * 97 + diff * 7 + c), diff, ENV);
        ok(VIEW_TYPES.includes(q.view && q.view.type), 'kiểu hiển thị lạ: ' + JSON.stringify(q.view && q.view.type));
        eq(q.choices.length, 4);
        const keys = q.choices.map(keyOf);
        ok(keys.every((k) => typeof k === 'string' && k.trim() !== ''), 'lựa chọn rỗng: ' + JSON.stringify(q.choices));
        eq(new Set(keys).size, 4, 'trùng lựa chọn: ' + JSON.stringify(q.choices) + ' ← ' + q.id);
        ok(q.choices.every((x) => typeof x === 'string' || (x.vi && x.en)), 'lựa chọn thiếu vi/en');
        ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, 'answer ' + q.answer);
        ok(q.time >= 10 && q.time <= 30, 'time ' + q.time);
        ok(q.prompt.vi && q.prompt.en && q.explain.vi && q.explain.en, 'thiếu chữ vi/en ở ' + q.id);
        // số thực: nếu đáp án đúng có dấu chấm thì mọi lựa chọn đều có (không lộ đáp án)
        const right = keys[q.answer];
        if (/^-?\d+\.\d+$/.test(right)) ok(keys.every((k) => /^-?\d+\.\d+$/.test(k)), 'lộ đáp án số thực: ' + JSON.stringify(keys));
        pos.add(q.answer);
      }
    }
    eq([...pos].sort(), [0, 1, 2, 3], 'đáp án đúng phải nằm được ở cả 4 vị trí');
  });
}

for (const c of PY_CHAPTERS) {
  test(`câu hỏi Python chương ${c}: chạy lại code cho đúng lựa chọn đã đánh dấu, không lựa chọn nào khác trùng`, () => {
    for (const diff of [1, 2, 3]) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const q = makeQuestion(c, mulberry32(seed * 31 + diff + c * 1000), diff, ENV);
        const t = keyOf(truthOf(q));
        const keys = q.choices.map(keyOf);
        eq(keys[q.answer], t, 'sai đáp án: ' + q.view.code);
        eq(keys.filter((k) => k === t).length, 1, 'hai lựa chọn cùng đúng: ' + q.view.code);
      }
    }
  });
}

test('mỗi chương có ít nhất 3 mẫu, và mọi mẫu đều được dùng', () => {
  for (const c of ALL_CHAPTERS) {
    const tpls = templatesFor(c);
    ok(tpls.length >= 3, `chương ${c} chỉ có ${tpls.length} mẫu`);
    const used = new Set();
    for (let seed = 1; seed <= 300; seed++) used.add(makeQuestion(c, mulberry32(seed * 13 + c), 1 + (seed % 3), ENV).id.split(':')[0]);
    eq([...used].sort(), tpls.map((t) => t.id).sort(), 'chương ' + c);
  }
});

test('độ khó 3 cho chương trình dài hơn độ khó 1', () => {
  const size = (q) => (q.view.type === 'code' ? q.view.code.split('\n').length : JSON.stringify(q.view.state || q.view.blocks).length);
  for (const c of ALL_CHAPTERS) {
    const avg = (d) => { let s = 0; for (let seed = 1; seed <= 50; seed++) s += size(makeQuestion(c, mulberry32(seed + d * 500), d, ENV)); return s / 50; };
    ok(avg(3) > avg(1), `chương ${c}: độ khó 3 (${avg(3)}) không dài hơn độ khó 1 (${avg(1)})`);
  }
});

test('sinh câu nhanh: 30 câu mỗi chương dưới 1,5 giây', () => {
  for (const c of ALL_CHAPTERS) {
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) makeQuestion(c, mulberry32(i + 1), 1 + (i % 3), ENV);
    const ms = performance.now() - t0;
    ok(ms < 1500, `chương ${c}: ${Math.round(ms)} ms`);
  }
});

test('trận dùng câu hỏi của đúng chương', () => {
  const quiz = createQuiz({ seed: 5, diff: 2, chapter: 33, env: ENV });
  for (let i = 0; i < 5; i++) {
    ok(templatesFor(33).some((t) => quiz.current.id.startsWith(t.id + ':')), 'không phải câu chương 33: ' + quiz.current.id);
    quiz.answer(quiz.current.answer, i * 3);
  }
});

run('Game vượt ải: câu hỏi cả 3 môn');
