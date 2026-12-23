// Gói bài học (.json) để chép bài và sân giáo viên tự soạn sang máy khác.
import { normalizeLesson } from './lessonModel.js';
import { normalizeStageLesson } from '../studio/lessonModel.js';
import { normalizeField } from '../engine/field.js';

export const PACK_FORMAT = 'robonhi-lesson-pack';

// Sân tự soạn mà các bài dùng tới (sân ghi bằng id hoặc { base: id })
export function fieldsUsedBy(lessonDefs, customFields) {
  const ids = new Set();
  for (const d of lessonDefs) {
    if (typeof d.field === 'string') ids.add(d.field);
    else if (d.field && d.field.base) ids.add(d.field.base);
  }
  return customFields.filter((f) => ids.has(f.id));
}

export function buildPack({ name, lessons, fields }) {
  return {
    format: PACK_FORMAT,
    version: 1,
    name: String(name || ''),
    exportedAt: new Date().toISOString(),
    lessons: JSON.parse(JSON.stringify(lessons || [])),
    fields: JSON.parse(JSON.stringify(fields || [])),
  };
}

// Kiểm tra gói. Ném Error có .code: 'format' | 'empty' | 'lesson' | 'field'
export function parsePack(obj) {
  const fail = (code, detail) => { const e = new Error(code); e.code = code; e.detail = detail; throw e; };
  if (!obj || typeof obj !== 'object' || obj.format !== PACK_FORMAT) fail('format');
  const lessons = Array.isArray(obj.lessons) ? obj.lessons : [];
  const fields = Array.isArray(obj.fields) ? obj.fields : [];
  if (!lessons.length && !fields.length) fail('empty');
  for (const f of fields) {
    if (!f || !f.id) fail('field');
    try { normalizeField(f); } catch (_) { fail('field', f.id); }
  }
  for (const l of lessons) {
    if (!l || !l.id) fail('lesson');
    // bài sân khấu (Level 2) hoặc bài robot (Level 1 / Level 3)
    try { if (l.kind === 'stage') normalizeStageLesson(l); else normalizeLesson(l); } catch (_) { fail('lesson', l.id); }
  }
  return { name: String(obj.name || ''), lessons, fields };
}

// Gộp theo id: phần tử mới thay phần tử cũ cùng id
export function mergeById(existing, incoming) {
  const list = existing.slice();
  let added = 0, replaced = 0;
  for (const item of incoming) {
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) { list[i] = item; replaced++; } else { list.push(item); added++; }
  }
  return { list, added, replaced };
}
