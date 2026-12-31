// Đấu trường Code (bản 2.21.0-beta.22): ô câu hỏi nhanh trong trận — câu hiện tại, chuỗi đúng liên tiếp (+3 / +4 / +5 năng lượng),
// câu sai khoá 2 giây và hiện đáp án đúng + giải thích, hết giờ thì đổi câu (không thưởng), không lặp câu trong một trận.
// now: giây (đồng hồ trận). Hàm thuần — không đụng tới giao diện.
import { mulberry32 } from '../engine/generators.js';
import { makeQuestion } from './questions/index.js';

export const WRONG_LOCK = 2;

// ải 1–4 → độ khó 1, ải 5–8 → 2, ải 9–10 → 3 (bản 2.21.0-beta.28: câu dễ kéo dài hơn)
export function diffForStage(stage) {
  return stage <= 4 ? 1 : stage <= 8 ? 2 : 3;
}

const gainFor = (streak) => (streak >= 3 ? 5 : streak === 2 ? 4 : 3);

// chapter: chương đang chơi (Robotics 1–4, Scratch 21–23, Python 31–35); env: xem questions/index.js
export function createQuiz({ seed = 1, diff = 1, chapter = 31, env = {}, make = (rand, d) => makeQuestion(chapter, rand, d, env), now = 0 } = {}) {
  const rand = mulberry32((seed * 40503 + 17) >>> 0);
  const seen = new Set();
  const fresh = () => {
    let q = null;
    for (let i = 0; i < 20; i++) {
      q = make(rand, diff);
      if (!seen.has(q.id)) break;
    }
    seen.add(q.id);
    return q;
  };
  const quiz = {
    current: null, pending: null, startedAt: now, streak: 0, asked: 0, correct: 0, lockedUntil: -Infinity, reveal: null,
    // sinh sẵn câu tiếp theo lúc rảnh (giao diện gọi sau khi vẽ câu hiện tại) để lúc em bấm trả lời không bị khựng
    prefetch() { if (!this.pending) this.pending = fresh(); return this.pending; },
    next(t) { this.current = this.pending || fresh(); this.pending = null; this.startedAt = t; this.reveal = null; this.lockedUntil = -Infinity; },
    // i: lựa chọn em bấm. null = bỏ qua (đang khoá / đã hết giờ)
    answer(i, t) {
      if (t < this.lockedUntil || this.reveal) return null;
      if (t - this.startedAt > this.current.time) { this.tick(t); return null; }
      this.asked++;
      if (i === this.current.answer) {
        this.correct++;
        this.streak++;
        const gain = gainFor(this.streak);
        this.next(t);
        return { correct: true, gain, streak: this.streak };
      }
      this.streak = 0;
      this.lockedUntil = t + WRONG_LOCK;
      this.reveal = { answer: this.current.answer, explain: this.current.explain };
      return { correct: false, gain: 0, streak: 0 };
    },
    tick(t) {
      if (this.reveal) { if (t >= this.lockedUntil) this.next(t); return; }
      if (t - this.startedAt > this.current.time) {
        this.asked++;
        this.streak = 0;
        this.timedOut = (this.timedOut || 0) + 1;
        this.next(t);
      }
    },
    // thời gian còn lại của câu hiện tại (0..1) cho thanh đếm ngược
    left(t) { return Math.max(0, Math.min(1, 1 - (t - this.startedAt) / this.current.time)); },
  };
  quiz.next(now);
  return quiz;
}
