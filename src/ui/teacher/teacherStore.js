// Bản sao trên máy của bài học + sân do giáo viên soạn (bản chính lưu trên máy chủ, dùng chung cả trung tâm).
// Giữ bản sao để mở được bài khi mất mạng. IndexedDB là chính, localStorage dự phòng (chọn bản mới hơn khi đọc).
import { idbGet, idbSet, local } from '../storage.js';

const KEYS = { lessons: 'teacher:lessons', fields: 'teacher:fields' };
const lsKey = (k) => 'rn.' + k.replace(':', '.');

async function readBoth(key) {
  let a = null;
  try { a = await idbGet(key); } catch (_) { a = null; }
  const b = local.get(lsKey(key), null);
  const cands = [a, b].filter((x) => x && Array.isArray(x.list));
  if (!cands.length) return { list: [], updatedAt: 0 };
  cands.sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0));
  return cands[0];
}

async function writeBoth(key, list) {
  const data = { list, updatedAt: Date.now() };
  const ok1 = local.set(lsKey(key), data);
  let ok2 = false;
  try { await idbSet(key, data); ok2 = true; } catch (_) { ok2 = false; }
  return ok1 || ok2;
}

export async function loadCustomLessons() { return (await readBoth(KEYS.lessons)).list; }
export async function loadCustomFields() { return (await readBoth(KEYS.fields)).list; }
export const cacheCustomLessons = (list) => writeBoth(KEYS.lessons, list);
export const cacheCustomFields = (list) => writeBoth(KEYS.fields, list);

export function newId(prefix) { return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; }
