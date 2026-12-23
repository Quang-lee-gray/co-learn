// Dự án của học sinh: tạo mới, kiểm tra file, tự động lưu, xuất/nhập file .json.
import { idbGet, idbSet, local } from './storage.js';
import { DEFAULT_WORKSPACE } from './blocks/definitions.js';

export const PROJECT_FORMAT = 'robonhi-project';
const KEY_CURRENT = 'project:current';
const LS_BACKUP = 'rn.project.backup';

function uid() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function newProject(name, fieldId = 'grid') {
  const now = Date.now();
  return {
    format: PROJECT_FORMAT,
    version: 1,
    id: uid(),
    name,
    mode: 'blocks',
    blocks: JSON.parse(JSON.stringify(DEFAULT_WORKSPACE)),
    python: '',
    pythonGenerated: '',
    fieldId,
    fieldSeeds: {},
    createdAt: now,
    updatedAt: now,
  };
}

// Kiểm tra và chuẩn hóa dự án đọc từ file. Ném lỗi nếu không hợp lệ.
export function normalizeProject(obj) {
  if (!obj || typeof obj !== 'object' || obj.format !== PROJECT_FORMAT) throw new Error('bad format');
  const p = {
    format: PROJECT_FORMAT,
    version: Number(obj.version) || 1,
    id: typeof obj.id === 'string' ? obj.id : uid(),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.slice(0, 80) : 'Dự án',
    mode: obj.mode === 'python' ? 'python' : 'blocks',
    blocks: obj.blocks && typeof obj.blocks === 'object' ? obj.blocks : JSON.parse(JSON.stringify(DEFAULT_WORKSPACE)),
    python: typeof obj.python === 'string' ? obj.python.slice(0, 200000) : '',
    // code Python sinh từ khối lần gần nhất (để biết học sinh đã tự sửa code hay chưa)
    pythonGenerated: typeof obj.pythonGenerated === 'string' ? obj.pythonGenerated.slice(0, 200000) : '',
    fieldId: typeof obj.fieldId === 'string' ? obj.fieldId : 'grid',
    fieldSeeds: obj.fieldSeeds && typeof obj.fieldSeeds === 'object' ? obj.fieldSeeds : {},
    createdAt: Number(obj.createdAt) || Date.now(),
    updatedAt: Number(obj.updatedAt) || Date.now(),
  };
  return p;
}

export async function loadCurrentProject() {
  let fromIdb = null;
  try { fromIdb = await idbGet(KEY_CURRENT); } catch (_) { fromIdb = null; }
  const fromLs = local.get(LS_BACKUP, null);
  const candidates = [fromIdb, fromLs].filter(Boolean).map((p) => { try { return normalizeProject(p); } catch (_) { return null; } }).filter(Boolean);
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.updatedAt - a.updatedAt);
  return candidates[0];
}

// Lưu dự án hiện tại. Trả về true nếu ít nhất một nơi lưu thành công.
export async function saveCurrentProject(p) {
  p.updatedAt = Date.now();
  const lsOk = local.set(LS_BACKUP, p);
  let idbOk = false;
  try { await idbSet(KEY_CURRENT, p); idbOk = true; } catch (_) { idbOk = false; }
  return lsOk || idbOk;
}

export function safeFileName(name) {
  const base = (name || 'du-an').normalize('NFC').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return (base || 'du-an') + '.json';
}

export function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try { resolve(JSON.parse(String(reader.result))); } catch (e) { reject(e); }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file, 'utf-8');
  });
}
