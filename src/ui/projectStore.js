// "Dự án của em": nhiều dự án cho mỗi tài khoản (theo level) — lưu, đổi tên, nhân bản, xóa; mỗi lần ghi báo cho bộ đồng bộ.
// Mỗi dự án một bản ghi IndexedDB; danh sách (nhẹ) có bản dự phòng localStorage;
// dự án vừa lưu gần nhất cũng có bản dự phòng localStorage (để tải lại trang không mất bài).
import { idbGet, idbSet, idbDel, local } from './storage.js';
import { normalizeProject, newProject } from './project.js';
import { notify } from './syncHooks.js';

const idxKey = (pid) => `projects:${pid}`;
const idxLs = (pid) => `rn.projects.${pid}`;
const dataKey = (pid, id) => `project:${pid}:${id}`;
const curLs = (pid) => `rn.project.last.${pid}`;

const queues = new Map();
function serial(pid, fn) {
  const prev = queues.get(pid) || Promise.resolve();
  const next = prev.then(fn, fn);
  queues.set(pid, next.catch(() => {}));
  return next;
}

function meta(p) {
  return { id: p.id, name: p.name, fieldId: p.fieldId, mode: p.mode, createdAt: p.createdAt, updatedAt: p.updatedAt };
}

async function readIndex(pid) {
  let a = null;
  try { a = await idbGet(idxKey(pid)); } catch (_) { a = null; }
  const b = local.get(idxLs(pid), null);
  const cands = [a, b].filter((x) => x && Array.isArray(x.list));
  if (!cands.length) return { list: [], updatedAt: 0 };
  cands.sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0));
  return { list: cands[0].list.filter((m) => m && m.id), updatedAt: cands[0].updatedAt || 0 };
}

async function writeIndex(pid, idx) {
  idx.updatedAt = Math.max(Date.now(), (idx.updatedAt || 0) + 1);
  const ok1 = local.set(idxLs(pid), idx);
  let ok2 = false;
  try { await idbSet(idxKey(pid), idx); ok2 = true; } catch (_) { ok2 = false; }
  return ok1 || ok2;
}

export async function listProjects(pid) {
  const idx = await readIndex(pid);
  return idx.list.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function loadProject(pid, id) {
  let a = null;
  try { a = await idbGet(dataKey(pid, id)); } catch (_) { a = null; }
  const b = local.get(curLs(pid), null);
  const cands = [a, b && b.id === id ? b : null].filter(Boolean).map((p) => { try { return normalizeProject(p); } catch (_) { return null; } }).filter(Boolean);
  if (!cands.length) return null;
  cands.sort((x, y) => y.updatedAt - x.updatedAt);
  return cands[0];
}

// keepTime: giữ nguyên thời điểm sửa (khi ghi bản lấy từ máy chủ)
export function saveProject(pid, project, { keepTime = false } = {}) {
  if (!keepTime || !project.updatedAt) project.updatedAt = Date.now();
  local.set(curLs(pid), project);
  return serial(pid, async () => {
    let ok = false;
    try { await idbSet(dataKey(pid, project.id), project); ok = true; } catch (_) { ok = false; }
    const idx = await readIndex(pid);
    const i = idx.list.findIndex((m) => m.id === project.id);
    if (i >= 0) idx.list[i] = meta(project); else idx.list.push(meta(project));
    const okIdx = await writeIndex(pid, idx);
    notify('project', pid, project);
    return ok || okIdx;
  });
}

// Ghi đồng bộ khi trang sắp đóng (không chờ IndexedDB)
export function saveProjectSync(pid, project) {
  project.updatedAt = Date.now();
  local.set(curLs(pid), project);
  idbSet(dataKey(pid, project.id), project).catch(() => {});
  const idx = local.get(idxLs(pid), { list: [] });
  if (idx && Array.isArray(idx.list)) {
    const i = idx.list.findIndex((m) => m.id === project.id);
    if (i >= 0) idx.list[i] = meta(project); else idx.list.push(meta(project));
    idx.updatedAt = Date.now();
    local.set(idxLs(pid), idx);
  }
  notify('project', pid, project);
}

export function deleteProject(pid, id) {
  return serial(pid, async () => {
    try { await idbDel(dataKey(pid, id)); } catch (_) { /* bỏ qua */ }
    const last = local.get(curLs(pid), null);
    if (last && last.id === id) local.remove(curLs(pid));
    const idx = await readIndex(pid);
    idx.list = idx.list.filter((m) => m.id !== id);
    await writeIndex(pid, idx);
    notify('projectDelete', pid, id);
  });
}

export async function renameProject(pid, id, name) {
  const p = await loadProject(pid, id);
  if (!p) return null;
  p.name = name;
  await saveProject(pid, p);
  return p;
}

export async function duplicateProject(pid, id, name) {
  const p = await loadProject(pid, id);
  if (!p) return null;
  const copy = newProject(name, p.fieldId);
  Object.assign(copy, JSON.parse(JSON.stringify({ blocks: p.blocks, python: p.python, pythonGenerated: p.pythonGenerated, mode: p.mode, fieldSeeds: p.fieldSeeds })));
  await saveProject(pid, copy);
  return copy;
}

export async function deleteAllProjects(pid) {
  const list = await listProjects(pid);
  for (const m of list) await deleteProject(pid, m.id);
  local.remove(idxLs(pid));
  local.remove(curLs(pid));
  try { await idbDel(idxKey(pid)); } catch (_) { /* bỏ qua */ }
}
