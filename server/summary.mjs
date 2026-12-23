// Tóm tắt tiến độ (XP, sao, số bài xong, huy hiệu, sao từng bài) từ tài liệu tiến độ lưu trên máy chủ.
export function summarizeProgress(data) {
  const p = data && typeof data === 'object' ? data : {};
  const lessons = p.lessons && typeof p.lessons === 'object' ? p.lessons : {};
  let stars = 0, done = 0;
  const map = {};
  for (const [id, e] of Object.entries(lessons)) {
    if (!e || typeof e !== 'object') continue;
    const s = Math.max(0, Math.min(3, Number(e.stars) || 0));
    stars += s;
    if (e.done) done++;
    if (s || e.done) map[id] = s;
  }
  const badges = p.badges && typeof p.badges === 'object' ? Object.keys(p.badges).length : 0;
  return { xp: Math.max(0, Number(p.xp) || 0), stars, done, badges, lessons: map };
}
