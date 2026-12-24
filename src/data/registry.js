// Danh sách sân: sân có sẵn (fields.generated.js do build.mjs tự sinh từ src/data/fields/*.json)
// + sân giáo viên tự vẽ trong trình chỉnh sân (lưu trên máy, nạp lúc khởi động).
import FIELDS from './fields.generated.js';
import { normalizeField } from '../engine/field.js';

let cache = null;
let custom = [];

export function setCustomFields(defs) {
  custom = (defs || []).filter((d) => d && d.id);
  cache = null;
}

export function customFieldDefs() { return custom; }
export function isCustomField(id) { return custom.some((d) => d.id === id); }

function entries() {
  if (!cache) {
    const all = [...FIELDS.map((def) => ({ def, custom: false })), ...custom.map((def) => ({ def, custom: true }))];
    cache = [];
    for (const { def, custom: c } of all) {
      try { cache.push({ def, field: normalizeField(def), order: c ? 100 + (def.order || 0) : (def.order || 99), custom: c }); } catch (_) { /* bỏ qua sân hỏng */ }
    }
    cache.sort((a, b) => a.order - b.order || a.field.id.localeCompare(b.field.id));
  }
  return cache;
}

export function listFields() { return entries().map((x) => x.field); }

export function fieldDefById(id) {
  const e = entries().find((x) => x.field.id === id);
  return e ? e.def : null;
}

// seed: hạt giống riêng cho sân sinh tự động (mê cung); bỏ trống = mặc định của sân
export function getField(id, seed) {
  const list = entries();
  const entry = list.find((x) => x.field.id === id) || list[0];
  if (seed === undefined || seed === null || !entry.def.generator) return entry.field;
  return normalizeField(entry.def, { seed });
}
