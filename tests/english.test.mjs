// Kiểm thử mục "Học tiếng Anh" (bản 2.20): mỗi bài trong lộ trình (= một buổi) có đủ từ vựng hợp lệ; bài luyện tập
// sinh đúng (đáp án nằm trong các lựa chọn, đủ kiểu câu hỏi); chấm điểm, sao; tiến độ từ vựng lưu / gộp không mất.
// Chạy: node tests/english.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { test, eq, ok, run } from './lib/assert.mjs';
import { VOCAB } from '../src/data/vocab.js';
import {
  vocabFor, hasVocab, parseWord, buildQuiz, checkAnswer, starsFor, normalizeAnswer, spellHint, rng,
  recordVocab, mergeVocabEntry, QUIZ_TYPES,
} from '../src/english/vocabCore.js';
import { emptyProgress, normalizeProgress, mergeProgress, xpOf } from '../src/lessons/progress.js';

const readDir = (rel) => readdirSync(new URL(rel, import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(rel + f, import.meta.url), 'utf8')));
const lessonIds = [
  ...readDir('../src/data/lessons/').filter((d) => !d.from).map((d) => d.id),
  ...readDir('../src/data/stage-lessons/').map((d) => d.id),
];

test('mọi bài có sẵn trong lộ trình (Robotics, Scratch, Python) đều có từ vựng cho buổi đó; không có bộ từ "mồ côi"', () => {
  ok(lessonIds.length >= 60, 'số bài: ' + lessonIds.length);
  for (const id of lessonIds) ok(hasVocab(id), `${id}: chưa có từ vựng`);
  for (const id of Object.keys(VOCAB)) ok(lessonIds.includes(id), `từ vựng của bài không tồn tại: ${id}`);
});

test('mỗi buổi 6 từ, đủ 5 phần (từ, phiên âm, nghĩa, câu ví dụ Anh + Việt), không trùng từ trong một buổi', () => {
  for (const [id, list] of Object.entries(VOCAB)) {
    eq(list.length, 6, `${id}: số từ`);
    const words = vocabFor(id);
    for (const [k, w] of words.entries()) {
      ok(list[k].split('|').length === 5, `${id}: dòng ${k + 1} phải có 5 phần`);
      ok(w.en && w.ipa && w.vi && w.exEn && w.exVi, `${id}: thiếu nội dung ở "${w.en}"`);
      ok(!/[/\[\]]/.test(w.ipa), `${id}: phiên âm không kèm dấu / hoặc [ ] — "${w.ipa}"`);
      ok(/^[A-Za-z][A-Za-z' -]*$/.test(w.en), `${id}: từ tiếng Anh lạ "${w.en}"`);
    }
    eq(new Set(words.map((w) => normalizeAnswer(w.en))).size, words.length, `${id}: trùng từ`);
    eq(new Set(words.map((w) => w.vi)).size, words.length, `${id}: trùng nghĩa (câu hỏi chọn nghĩa sẽ mơ hồ)`);
  }
});

test('bài luyện tập: đáp án luôn nằm trong 4 lựa chọn khác nhau, đủ các kiểu câu hỏi, tối đa 10 câu; tắt "nghe" khi máy không đọc được', () => {
  for (const id of Object.keys(VOCAB)) {
    const words = vocabFor(id);
    for (let seed = 1; seed <= 5; seed++) {
      const qs = buildQuiz(words, { rand: rng(seed) });
      eq(qs.length, 10, `${id}: số câu`);
      for (const q of qs) {
        ok(QUIZ_TYPES.includes(q.type), q.type);
        if (q.type === 'spell') { ok(!q.choices && q.hint, `${id}: câu ghép chữ`); continue; }
        eq(q.choices.length, 4, `${id}: 4 lựa chọn`);
        eq(new Set(q.choices.map(normalizeAnswer)).size, 4, `${id}: lựa chọn trùng nhau ${q.choices}`);
        ok(q.choices.includes(q.answer), `${id}: đáp án không nằm trong lựa chọn`);
        ok(checkAnswer(q, q.answer), 'chấm đúng đáp án');
        ok(!checkAnswer(q, q.choices.find((c) => c !== q.answer)), 'chấm sai lựa chọn khác');
      }
    }
    const types = new Set();
    for (let seed = 1; seed <= 5; seed++) for (const q of buildQuiz(words, { rand: rng(seed) })) types.add(q.type);
    eq([...types].sort(), [...QUIZ_TYPES].sort(), `${id}: đủ kiểu câu hỏi`);
    ok(buildQuiz(words, { rand: rng(3), listen: false }).every((q) => q.type !== 'listen'), 'không có câu nghe khi máy không đọc được');
  }
  // cùng hạt giống -> cùng bài (kiểm thử lặp lại được)
  eq(JSON.stringify(buildQuiz(vocabFor('1-1-tien-len'), { rand: rng(7) })), JSON.stringify(buildQuiz(vocabFor('1-1-tien-len'), { rand: rng(7) })));
});

test('ghép chữ: không phân biệt hoa / thường, dấu cách thừa, dấu gạch nối; gợi ý giữ chữ cái đầu', () => {
  const q = { type: 'spell', answer: 'T-junction' };
  ok(checkAnswer(q, 'T-junction') && checkAnswer(q, '  t junction ') === false && checkAnswer(q, 'tjunction') && checkAnswer(q, 'TJUNCTION'));
  ok(checkAnswer({ type: 'spell', answer: 'dead end' }, ' Dead   End '));
  ok(!checkAnswer({ type: 'spell', answer: 'robot' }, 'robo'));
  eq(spellHint('robot'), 'r _ _ _ _');
  eq(spellHint('dead end'), 'd _ _ _   e _ _');
  eq(spellHint('T-junction'), 'T - _ _ _ _ _ _ _ _');
  eq(parseWord('robot|ˈroʊbɑːt|rô-bốt|Hi.|Chào.').vi, 'rô-bốt');
});

test('sao: ≥ 90% 3 sao, ≥ 70% 2 sao, ≥ 50% 1 sao; tiến độ từ vựng giữ sao cao nhất, gộp hai máy không mất, không cộng XP', () => {
  eq([starsFor(10, 10), starsFor(9, 10), starsFor(8, 10), starsFor(7, 10), starsFor(5, 10), starsFor(4, 10), starsFor(0, 0)], [3, 3, 2, 2, 1, 0, 0]);
  const p = emptyProgress();
  const r1 = recordVocab(p, '1-1-tien-len', { correct: 7, total: 10 });
  eq([r1.stars, r1.improved, p.vocab['1-1-tien-len'].best], [2, true, 70]);
  const r2 = recordVocab(p, '1-1-tien-len', { correct: 4, total: 10 });
  eq([r2.stars, r2.improved, p.vocab['1-1-tien-len'].stars, p.vocab['1-1-tien-len'].plays], [0, false, 2, 2], 'lần kém hơn không làm mất sao');
  recordVocab(p, '1-2-re-goc', { seen: true });
  eq(p.vocab['1-2-re-goc'].stars, 0);
  ok(p.vocab['1-2-re-goc'].seen);
  eq(xpOf(p), 0, 'từ vựng không cộng XP');
  const again = normalizeProgress(JSON.parse(JSON.stringify(p)));
  eq(again.vocab, p.vocab, 'lưu / đọc lại');
  const other = emptyProgress();
  recordVocab(other, '1-1-tien-len', { correct: 10, total: 10 });
  recordVocab(other, '2-1-dung-truoc-tuong', { correct: 9, total: 10 });
  const m = mergeProgress(p, other);
  eq([m.vocab['1-1-tien-len'].stars, m.vocab['1-1-tien-len'].best, m.vocab['1-1-tien-len'].plays, m.vocab['2-1-dung-truoc-tuong'].stars, m.vocab['1-2-re-goc'].seen], [3, 100, 2, 3, true]);
  eq(mergeVocabEntry(null, { stars: 9, best: 300 }).stars, 3, 'chặn giá trị lạ');
  eq(normalizeProgress({ vocab: { x: 'hỏng', y: { stars: 2 } } }).vocab, { y: { stars: 2, best: 0, seen: false, plays: 0, updatedAt: 0 } });
});

await run('Học tiếng Anh: từ vựng theo buổi');
