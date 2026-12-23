// Học từ vựng tiếng Anh theo buổi (bản 2.20) — phần lõi, không phụ thuộc giao diện (dùng chung trình duyệt + kiểm thử):
// đọc bộ từ của một buổi, tạo bài luyện tập (chọn nghĩa, chọn từ, nghe chọn từ, ghép chữ), chấm điểm, tính sao.
import { VOCAB } from '../data/vocab.js';

export const QUIZ_TYPES = ['meaning', 'word', 'listen', 'spell'];

export function parseWord(line) {
  const [en, ipa, vi, exEn, exVi] = String(line).split('|').map((s) => (s || '').trim());
  return { en, ipa, vi, exEn: exEn || '', exVi: exVi || '' };
}

const cache = new Map();
// bộ từ của một buổi (mã bài); bài chưa có từ vựng -> []
export function vocabFor(lessonId) {
  if (!cache.has(lessonId)) cache.set(lessonId, (VOCAB[lessonId] || []).map(parseWord));
  return cache.get(lessonId);
}
export const hasVocab = (lessonId) => Array.isArray(VOCAB[lessonId]) && VOCAB[lessonId].length > 0;
export const vocabLessonIds = () => Object.keys(VOCAB);

// so khớp câu trả lời gõ tay: không phân biệt hoa / thường, bỏ khoảng trắng thừa, dấu gạch nối, nháy
export function normalizeAnswer(s) {
  return String(s || '').toLowerCase().replace(/[’'`\-]/g, '').replace(/\s+/g, ' ').trim();
}
export const sameWord = (a, b) => normalizeAnswer(a) === normalizeAnswer(b);

// bộ sinh số ngẫu nhiên có hạt giống (kiểm thử lặp lại được)
export function rng(seed = Date.now()) {
  let s = (Number(seed) >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function shuffle(list, rand = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 4 lựa chọn: đáp án + 3 từ khác của buổi (thiếu thì lấy thêm từ buổi khác trong `pool`)
function choicesFor(word, words, pool, key, rand) {
  const seen = new Set([normalizeAnswer(word[key])]);
  const others = [];
  for (const w of shuffle(words, rand).concat(shuffle(pool, rand))) {
    const k = normalizeAnswer(w[key]);
    if (seen.has(k)) continue;
    seen.add(k);
    others.push(w[key]);
    if (others.length === 3) break;
  }
  return shuffle([word[key], ...others], rand);
}

// Bài luyện tập: mỗi từ 2 câu hỏi khác kiểu (tối đa `max` câu), xen kẽ các kiểu.
// opts.listen = false: máy không đọc được tiếng Anh -> bỏ kiểu "nghe chọn từ".
export function buildQuiz(words, opts = {}) {
  const rand = opts.rand || Math.random;
  const max = opts.max || 10;
  const types = QUIZ_TYPES.filter((t) => t !== 'listen' || opts.listen !== false);
  const pool = opts.pool || [];
  const qs = [];
  shuffle(words, rand).forEach((w, i) => {
    const t1 = types[i % types.length];
    const t2 = types[(i + 2) % types.length];
    for (const type of t1 === t2 ? [t1] : [t1, t2]) qs.push({ type, word: w });
  });
  return shuffle(qs, rand).slice(0, Math.min(max, qs.length)).map((q) => {
    if (q.type === 'meaning') return { ...q, prompt: q.word.en, answer: q.word.vi, choices: choicesFor(q.word, words, pool, 'vi', rand) };
    if (q.type === 'spell') return { ...q, prompt: q.word.vi, answer: q.word.en, hint: spellHint(q.word.en) };
    return { ...q, prompt: q.type === 'listen' ? q.word.en : q.word.vi, answer: q.word.en, choices: choicesFor(q.word, words, pool, 'en', rand) };
  });
}

// gợi ý ghép chữ: chữ cái đầu mỗi từ, còn lại là ô trống (giữ khoảng trắng / dấu gạch)
export function spellHint(word) {
  return String(word).split(' ').map((part) => part.split('').map((c, i) => (i === 0 || /[^A-Za-z]/.test(c) ? c : '_')).join(' ')).join('   ');
}

export function checkAnswer(q, given) {
  return q.type === 'meaning' ? given === q.answer : sameWord(given, q.answer);
}

// điểm (0..1) -> sao: ≥ 90% 3 sao, ≥ 70% 2 sao, ≥ 50% 1 sao
export function starsFor(correct, total) {
  if (!total) return 0;
  const k = correct / total;
  return k >= 0.9 ? 3 : k >= 0.7 ? 2 : k >= 0.5 ? 1 : 0;
}

// ---------------------------------------------------------------- tiến độ (lưu trong progress.vocab, đồng bộ lên máy chủ)
// progress.vocab[mã bài] = { stars, best (%), seen (đã xem hết thẻ), plays, updatedAt }
export function normalizeVocabEntry(e) {
  if (!e || typeof e !== 'object') return null;
  return {
    stars: Math.max(0, Math.min(3, Math.round(Number(e.stars) || 0))),
    best: Math.max(0, Math.min(100, Math.round(Number(e.best) || 0))),
    seen: !!e.seen,
    plays: Math.max(0, Math.round(Number(e.plays) || 0)),
    updatedAt: Number(e.updatedAt) || 0,
  };
}
export function mergeVocabEntry(a, b) {
  const x = normalizeVocabEntry(a), y = normalizeVocabEntry(b);
  if (!x || !y) return x || y;
  return { stars: Math.max(x.stars, y.stars), best: Math.max(x.best, y.best), seen: x.seen || y.seen, plays: Math.max(x.plays, y.plays), updatedAt: Math.max(x.updatedAt, y.updatedAt) };
}
export function recordVocab(progress, lessonId, { correct, total, seen } = {}) {
  if (!progress.vocab) progress.vocab = {};
  const old = normalizeVocabEntry(progress.vocab[lessonId]) || { stars: 0, best: 0, seen: false, plays: 0, updatedAt: 0 };
  const e = { ...old, updatedAt: Date.now() };
  if (seen) e.seen = true;
  let stars = null;
  if (Number.isFinite(total) && total > 0) {
    stars = starsFor(correct, total);
    e.plays += 1;
    e.stars = Math.max(e.stars, stars);
    e.best = Math.max(e.best, Math.round(correct / total * 100));
  }
  progress.vocab[lessonId] = e;
  progress.updatedAt = Date.now();
  return { entry: e, stars, improved: stars !== null && stars > old.stars };
}
export const vocabStars = (progress, lessonId) => ((progress && progress.vocab && progress.vocab[lessonId]) || {}).stars || 0;
