// Đấu trường Code (bản 2.21.0-beta.24): bản đồ ải — mỗi chương là một đấu trường 10 ải (ải 5 trùm nhỏ, ải 10 trùm lớn).
// Mở khoá: ải mở lần lượt; đấu trường của một chương mở khi đã qua ải 10 của đấu trường trước VÀ đã học xong ít nhất
// 1 bài của chương đó (đấu trường đầu tiên chỉ cần điều kiện bài học). Sao lưu ở progress.arena.stages["<chương>-<ải>"].
// Hàm thuần — không đụng giao diện.

export const STAGES = 10;

export const stageKind = (stage) => (stage === 10 ? 'boss' : stage === 5 ? 'mini' : 'normal');
export const stageKey = (chapter, stage) => `${chapter}-${stage}`;

// chapters: các chương của môn theo thứ tự; stars: progress.arena.stages; lessonsDone: { chương: số bài đã xong };
// staff: tài khoản thầy cô — mở hết để xem thử
export function mapState({ chapters, stars = {}, lessonsDone = {}, staff = false }) {
  let prevCleared = true;
  let nextGiven = false;
  return chapters.map((chapter) => {
    const hasLesson = (lessonsDone[chapter] || 0) > 0;
    const lock = staff ? null : !prevCleared ? 'prev' : !hasLesson ? 'lesson' : null;
    const open = lock === null;
    let total = 0;
    let prevStageCleared = true;
    const stages = [];
    for (let stage = 1; stage <= STAGES; stage++) {
      const s = Math.max(0, Math.min(3, Number(stars[stageKey(chapter, stage)]) || 0));
      total += s;
      const stOpen = open && (staff || prevStageCleared);
      const next = !nextGiven && stOpen && s === 0;
      if (next) nextGiven = true;
      stages.push({ stage, kind: stageKind(stage), stars: s, open: stOpen, next });
      prevStageCleared = s > 0;
    }
    prevCleared = (Number(stars[stageKey(chapter, STAGES)]) || 0) > 0;
    return { chapter, open, lock, stars: total, stages };
  });
}

// ghi sao của một trận thắng: giữ số lớn hơn; thua (0 sao) không ghi gì
export function recordStage(progress, chapter, stage, stars) {
  const n = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));
  if (!progress.arena || typeof progress.arena !== 'object') progress.arena = { stages: {} };
  if (!progress.arena.stages) progress.arena.stages = {};
  const key = stageKey(chapter, stage);
  const before = progress.arena.stages[key] || 0;
  if (n <= 0) return { stars: before, improved: false, firstClear: false };
  const after = Math.max(before, n);
  progress.arena.stages[key] = after;
  progress.updatedAt = Date.now();
  return { stars: after, improved: after > before, firstClear: before === 0 };
}

// ải ngay sau (cùng đấu trường, hoặc ải 1 của đấu trường sau) nếu đã mở; không có thì null
export function nextStage(arenas, chapter, stage) {
  const i = arenas.findIndex((a) => a.chapter === chapter);
  if (i < 0) return null;
  const cand = stage < STAGES ? { a: arenas[i], stage: stage + 1 } : arenas[i + 1] ? { a: arenas[i + 1], stage: 1 } : null;
  if (!cand) return null;
  const st = cand.a.stages[cand.stage - 1];
  return st && st.open ? { chapter: cand.a.chapter, stage: cand.stage } : null;
}
