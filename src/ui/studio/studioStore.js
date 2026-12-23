// Dự án sân khấu (Level 2) của tài khoản: lưu trên máy (IndexedDB + bản dự phòng localStorage) theo không gian pid,
// mỗi lần ghi báo cho bộ đồng bộ (loại "stage") để gửi lên máy chủ.
import { idbGet, idbSet, idbDel, local } from '../storage.js';
import { normalizeStageProject, newStageProject } from '../../studio/model.js';
import { costumeRefs } from '../../studio/assets.js';
import { notify } from '../syncHooks.js';
import { escapeHtml } from '../dialogs.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { stageProjectThumb } from './stageCanvas.js';

const idxKey = (pid) => `stages:${pid}`;
const idxLs = (pid) => `rn.stages.${pid}`;
const dataKey = (pid, id) => `stage:${pid}:${id}`;
const curLs = (pid) => `rn.stage.last.${pid}`;

const queues = new Map();
function serial(pid, fn) {
  const prev = queues.get(pid) || Promise.resolve();
  const next = prev.then(fn, fn);
  queues.set(pid, next.catch(() => {}));
  return next;
}

// thông tin nhẹ cho danh sách dự án (không kèm ảnh tự tạo)
function metaSprite(s) {
  const refs = costumeRefs(s);
  const r = refs[((s.costume % refs.length) + refs.length) % refs.length] || {};
  const pos = { x: s.x, y: s.y, size: s.size, visible: s.visible };
  return r.img ? { custom: true, ...pos } : { lib: r.lib || s.lib, costume: r.i || 0, ...pos };
}
export const stageMeta = (p) => ({ id: p.id, name: p.name, backdrop: p.backdrop, sprites: p.sprites.map(metaSprite), thumb: p.thumb || null, createdAt: p.createdAt, updatedAt: p.updatedAt });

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

export async function listStages(pid) {
  const idx = await readIndex(pid);
  return idx.list.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function loadStage(pid, id) {
  let a = null;
  try { a = await idbGet(dataKey(pid, id)); } catch (_) { a = null; }
  const b = local.get(curLs(pid), null);
  const cands = [a, b && b.id === id ? b : null].filter(Boolean).map((p) => { try { return normalizeStageProject(p); } catch (_) { return null; } }).filter(Boolean);
  if (!cands.length) return null;
  cands.sort((x, y) => y.updatedAt - x.updatedAt);
  return cands[0];
}

export function saveStage(pid, project, { keepTime = false } = {}) {
  if (!keepTime || !project.updatedAt) project.updatedAt = Date.now();
  local.set(curLs(pid), project);
  return serial(pid, async () => {
    let ok = false;
    try { await idbSet(dataKey(pid, project.id), project); ok = true; } catch (_) { ok = false; }
    const idx = await readIndex(pid);
    const i = idx.list.findIndex((m) => m.id === project.id);
    if (i >= 0) idx.list[i] = stageMeta(project); else idx.list.push(stageMeta(project));
    const okIdx = await writeIndex(pid, idx);
    notify('stage', pid, project);
    return ok || okIdx;
  });
}

// ghi đồng bộ khi trang sắp đóng
export function saveStageSync(pid, project) {
  project.updatedAt = Date.now();
  local.set(curLs(pid), project);
  idbSet(dataKey(pid, project.id), project).catch(() => {});
  const idx = local.get(idxLs(pid), { list: [] });
  if (idx && Array.isArray(idx.list)) {
    const i = idx.list.findIndex((m) => m.id === project.id);
    if (i >= 0) idx.list[i] = stageMeta(project); else idx.list.push(stageMeta(project));
    idx.updatedAt = Date.now();
    local.set(idxLs(pid), idx);
  }
  notify('stage', pid, project);
}

export function deleteStage(pid, id) {
  return serial(pid, async () => {
    try { await idbDel(dataKey(pid, id)); } catch (_) { /* bỏ qua */ }
    const last = local.get(curLs(pid), null);
    if (last && last.id === id) local.remove(curLs(pid));
    const idx = await readIndex(pid);
    idx.list = idx.list.filter((m) => m.id !== id);
    await writeIndex(pid, idx);
    notify('stageDelete', pid, id);
  });
}

export async function renameStage(pid, id, name) {
  const p = await loadStage(pid, id);
  if (!p) return null;
  p.name = name;
  await saveStage(pid, p);
  return p;
}

export async function duplicateStage(pid, id, name) {
  const p = await loadStage(pid, id);
  if (!p) return null;
  const copy = normalizeStageProject({ ...JSON.parse(JSON.stringify(p)), id: newStageProject().id, name, createdAt: Date.now() });
  await saveStage(pid, copy);
  return copy;
}

export async function deleteAllStages(pid) {
  for (const m of await listStages(pid)) await deleteStage(pid, m.id);
  local.remove(idxLs(pid));
  local.remove(curLs(pid));
  try { await idbDel(idxKey(pid)); } catch (_) { /* bỏ qua */ }
}

// kho cho hộp thoại "Dự án của em"
export const STAGE_STORE = {
  list: listStages, load: loadStage, rename: renameStage, duplicate: duplicateStage, remove: deleteStage,
  card(m) {
    return { thumb: m.thumb ? `<img class="st-proj-thumb" src="${m.thumb}" alt="">` : stageProjectThumb(m, 120), info: `${icon('sparkle', 14)}${escapeHtml(t('st.nSprites', { n: (m.sprites || []).length }))}` };
  },
};
