// Lớp học: admin tạo / sửa / xóa lớp, gắn level, gán giáo viên phụ trách.
// Giáo viên xem các lớp mình phụ trách và chỉ được mở / khóa bài học cho lớp đó (từng bài, hoặc "mở hết bài").
import { HttpError } from '../http.mjs';
import { requireRole, audit, loadClass, teacherClassIds, int, bool, str, ms } from '../core.mjs';
import { cleanName, nameProblem, validLevel, CLASS_NAME_MAX, NOTE_MAX } from '../../src/accounts/rules.js';
import { byName, inList } from './users.mjs';

const CLASS_SQL = `SELECT c.*,
  (SELECT count(*) FROM users u WHERE u.class_id = c.id AND u.role = 'student') AS student_count,
  COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT('id', t.id, 'name', t.display_name, 'username', t.username))
            FROM class_teachers ct JOIN users t ON t.id = ct.teacher_id WHERE ct.class_id = c.id), JSON_ARRAY()) AS teachers
FROM classes c`;

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const UNLOCK_MAX = 1000;

// danh sách mã bài được mở (chuỗi, không trùng); ném lỗi nếu dữ liệu sai
export function cleanUnlocked(list) {
  if (!Array.isArray(list) || list.length > UNLOCK_MAX) throw new HttpError(400, 'badUnlocks');
  const out = [];
  for (const id of list) {
    if (typeof id !== 'string' || !id || id.length > 80) throw new HttpError(400, 'badUnlocks');
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
const asList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

export function classRow(c) {
  return {
    id: c.id,
    name: c.name,
    level: Number(c.level),
    note: c.note || '',
    unlockAll: !!c.unlock_all,
    // Vượt ải: cột chưa có (trước migration 0007) coi như bật
    arenaOn: c.arena_on === undefined || c.arena_on === null ? true : !!c.arena_on,
    unlocked: asList(c.unlocked_lessons),
    studentCount: Number(c.student_count) || 0,
    teachers: (Array.isArray(c.teachers) ? c.teachers : []).sort(byName),
    createdAt: ms(c.created_at),
  };
}

async function classView(q, id) {
  const r = await q.query(`${CLASS_SQL} WHERE c.id = ?`, [id]);
  return r.rows[0] ? classRow(r.rows[0]) : null;
}

async function nameTaken(q, name, exceptId = 0) {
  // không phân biệt hoa / thường (cột dùng utf8mb4_0900_as_ci)
  const r = await q.query('SELECT 1 FROM classes WHERE name = ? AND id <> ?', [name, exceptId]);
  return r.rows.length > 0;
}

async function checkTeachers(q, ids) {
  const out = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    const n = int(id);
    const r = n ? await q.query("SELECT id FROM users WHERE id = ? AND role IN ('teacher', 'admin')", [n]) : { rows: [] };
    if (!r.rows.length) throw new HttpError(400, 'teacherNotFound', { field: 'teacherIds' });
    if (!out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

export function register(router, ctx) {
  const db = ctx.db;

  router.get('/classes', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const params = [];
    const where = actor.role === 'admin' ? '' : ` WHERE ${inList('c.id', await teacherClassIds(db, actor.id), (v) => { params.push(v); return '?'; })}`;
    const rows = (await db.query(`${CLASS_SQL}${where} ORDER BY c.name`, params)).rows;
    return { classes: rows.map(classRow) };
  });

  router.post('/classes', async (r) => {
    const actor = requireRole(r, 'admin');
    const b = r.body || {};
    const name = cleanName(b.name);
    const pn = nameProblem(name, CLASS_NAME_MAX);
    if (pn) throw new HttpError(400, pn, { field: 'name' });
    const level = int(b.level);
    if (!validLevel(level)) throw new HttpError(400, 'badLevel', { field: 'level' });
    if (await nameTaken(db, name)) throw new HttpError(409, 'classNameTaken', { field: 'name' });
    const teacherIds = await checkTeachers(db, b.teacherIds);
    const id = await db.tx(async (q) => {
      const { insertId } = await q.query('INSERT INTO classes (name, level, note, unlock_all, unlocked_lessons, arena_on) VALUES (?, ?, ?, ?, ?, ?)',
        [name, level, str(b.note, NOTE_MAX).trim(), bool(b.unlockAll), JSON.stringify(has(b, 'unlocked') ? cleanUnlocked(b.unlocked) : []), has(b, 'arenaOn') ? bool(b.arenaOn) : true]);
      const c = await loadClass(q, insertId);
      for (const t of teacherIds) await q.query('INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)', [c.id, t]);
      await audit(q, actor, 'class.create', { type: 'class', id: c.id, name: c.name }, { level, teacherIds });
      return c.id;
    });
    return { class: await classView(db, id) };
  });

  router.patch('/classes/:id', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const c = await loadClass(db, r.params.id);
    if (!c) throw new HttpError(404, 'classNotFound');
    const b = r.body || {};
    if (actor.role === 'teacher') {
      const mine = await teacherClassIds(db, actor.id);
      if (!mine.includes(c.id)) throw new HttpError(404, 'classNotFound');
      if (Object.keys(b).some((k) => !['unlockAll', 'unlocked', 'arenaOn'].includes(k))) throw new HttpError(403, 'forbidden');
    }
    const changes = {};
    const sets = [];
    const params = [];
    const set = (col, v, field, oldV) => { params.push(v); sets.push(`${col} = ?`); changes[field] = [oldV, v]; };
    if (has(b, 'name')) {
      const name = cleanName(b.name);
      const pn = nameProblem(name, CLASS_NAME_MAX);
      if (pn) throw new HttpError(400, pn, { field: 'name' });
      if (name !== c.name) {
        if (await nameTaken(db, name, c.id)) throw new HttpError(409, 'classNameTaken', { field: 'name' });
        set('name', name, 'name', c.name);
      }
    }
    if (has(b, 'level')) {
      const level = int(b.level);
      if (!validLevel(level)) throw new HttpError(400, 'badLevel', { field: 'level' });
      if (level !== Number(c.level)) set('level', level, 'level', Number(c.level));
    }
    if (has(b, 'note')) {
      const note = str(b.note, NOTE_MAX).trim();
      if (note !== (c.note || '')) set('note', note, 'note', c.note || '');
    }
    if (has(b, 'unlockAll')) {
      const u = bool(b.unlockAll);
      if (u !== !!c.unlock_all) set('unlock_all', u, 'unlockAll', !!c.unlock_all);
    }
    if (has(b, 'arenaOn')) {
      const v = bool(b.arenaOn);
      if (v !== !!c.arena_on) set('arena_on', v, 'arenaOn', !!c.arena_on);
    }
    let unlockDiff = null;
    if (has(b, 'unlocked')) {
      const next = cleanUnlocked(b.unlocked);
      const before = asList(c.unlocked_lessons);
      const opened = next.filter((id) => !before.includes(id)), closed = before.filter((id) => !next.includes(id));
      if (opened.length || closed.length) {
        params.push(JSON.stringify(next));
        sets.push('unlocked_lessons = ?');
        unlockDiff = { opened, closed, total: next.length };
      }
    }
    let teacherIds = null;
    if (has(b, 'teacherIds')) {
      const ids = await checkTeachers(db, b.teacherIds);
      const before = (await db.query('SELECT teacher_id FROM class_teachers WHERE class_id = ? ORDER BY teacher_id', [c.id])).rows.map((x) => x.teacher_id);
      if (before.join(',') !== ids.join(',')) { teacherIds = ids; changes.teacherIds = [before, ids]; }
    }
    // đổi level của lớp: có thể đổi luôn level của học sinh trong lớp (tiến độ ở level cũ vẫn giữ)
    const applyLevel = changes.level && bool(b.applyLevelToStudents);
    if (!sets.length && !teacherIds) return { class: await classView(db, c.id) };
    await db.tx(async (q) => {
      if (sets.length) {
        params.push(c.id);
        await q.query(`UPDATE classes SET ${sets.join(', ')}, updated_at = NOW(3) WHERE id = ?`, params);
      }
      if (teacherIds) {
        await q.query('DELETE FROM class_teachers WHERE class_id = ?', [c.id]);
        for (const t of teacherIds) await q.query('INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)', [c.id, t]);
      }
      let moved = 0;
      if (applyLevel) {
        const res = await q.query("UPDATE users SET level = ?, updated_at = NOW(3) WHERE class_id = ? AND role = 'student' AND level <> ?", [changes.level[1], c.id, changes.level[1]]);
        moved = res.affectedRows;
      }
      if (Object.keys(changes).length || teacherIds || applyLevel) await audit(q, actor, 'class.update', { type: 'class', id: c.id, name: changes.name ? changes.name[1] : c.name }, { changes, studentsLevelChanged: applyLevel ? moved : undefined });
      if (unlockDiff) await audit(q, actor, 'class.unlocks', { type: 'class', id: c.id, name: c.name }, unlockDiff);
    });
    return { class: await classView(db, c.id) };
  });

  router.delete('/classes/:id', async (r) => {
    const actor = requireRole(r, 'admin');
    const c = await loadClass(db, r.params.id);
    if (!c) throw new HttpError(404, 'classNotFound');
    const n = (await db.query("SELECT count(*) AS n FROM users WHERE class_id = ? AND role = 'student'", [c.id])).rows[0].n;
    if (n > 0) throw new HttpError(409, 'classNotEmpty', { count: n });
    await db.tx(async (q) => {
      await q.query('DELETE FROM classes WHERE id = ?', [c.id]);
      await audit(q, actor, 'class.delete', { type: 'class', id: c.id, name: c.name }, { level: Number(c.level) });
    });
    return { ok: true };
  });
}
