// Tiến độ học của tài khoản đang đăng nhập, lưu trên máy (IndexedDB + bản dự phòng localStorage) theo từng
// "không gian" pid = "<mã tài khoản>.<level>"; mỗi lần ghi đều báo cho bộ đồng bộ gửi lên máy chủ.
import { idbGet, idbSet, idbDel, local } from './storage.js';
import { normalizeProgress, emptyProgress } from '../lessons/progress.js';
import { notify } from './syncHooks.js';

const progKey = (pid) => `progress:${pid}`;
const progLs = (pid) => `rn.progress.${pid}`;

export async function loadProgress(pid) {
  let a = null;
  try { a = await idbGet(progKey(pid)); } catch (_) { a = null; }
  const b = local.get(progLs(pid), null);
  const cands = [a, b].filter(Boolean).map(normalizeProgress);
  if (!cands.length) return emptyProgress();
  cands.sort((x, y) => y.updatedAt - x.updatedAt);
  return cands[0];
}

export async function saveProgress(pid, progress) {
  progress.updatedAt = Math.max(Date.now(), (progress.updatedAt || 0) + 1);
  const ok1 = local.set(progLs(pid), progress);
  let ok2 = false;
  try { await idbSet(progKey(pid), progress); ok2 = true; } catch (_) { ok2 = false; }
  notify('progress', pid, progress);
  return ok1 || ok2;
}

// Ghi đồng bộ khi trang sắp đóng (không chờ IndexedDB)
export function saveProgressSync(pid, progress) {
  progress.updatedAt = Math.max(Date.now(), (progress.updatedAt || 0) + 1);
  local.set(progLs(pid), progress);
  idbSet(progKey(pid), progress).catch(() => {});
  notify('progress', pid, progress);
}

export async function deleteProgress(pid) {
  local.remove(progLs(pid));
  try { await idbDel(progKey(pid)); } catch (_) { /* bỏ qua */ }
}
