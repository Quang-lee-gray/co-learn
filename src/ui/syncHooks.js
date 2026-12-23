// Điểm nối giữa kho lưu trên máy (tiến độ, dự án) và bộ đồng bộ với máy chủ.
// Kho gọi các hàm này sau mỗi lần ghi; bộ đồng bộ đăng ký hàm của nó. muted > 0: đang ghi bản lấy từ máy chủ, không gửi ngược lại.
export const syncHooks = {
  muted: 0,
  progress: null,       // (pid, progress)
  project: null,        // (pid, project)
  projectDelete: null,  // (pid, id)
  stage: null,          // (pid, dự án sân khấu)
  stageDelete: null,    // (pid, id)
};

export function notify(kind, ...args) {
  if (syncHooks.muted > 0) return;
  const fn = syncHooks[kind];
  if (fn) { try { fn(...args); } catch (_) { /* bỏ qua */ } }
}

export async function muted(fn) {
  syncHooks.muted++;
  try { return await fn(); } finally { syncHooks.muted--; }
}
