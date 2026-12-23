// Quản lý tài khoản. Admin: mọi tài khoản. Giáo viên: chỉ học sinh thuộc các lớp mình phụ trách
// (tạo, sửa, đổi level, chuyển giữa các lớp của mình, khóa, đặt lại mật khẩu). Xóa tài khoản: chỉ admin.
import { HttpError } from '../http.mjs';
import { hashPassword, generatePassword } from '../security.mjs';
import {
  publicUser, requireRole, audit, userLabel, loadUser, loadClass, manageableUser, usableClass, teacherClassIds,
  activeAdminsExcept, usernameTaken, int, bool, str,
} from '../core.mjs';
import {
  normalizeUsername, usernameProblem, cleanName, nameProblem, passwordProblem, suggestUsername, uniqueUsername,
  parseLevel, validLevel, NOTE_MAX, AVATAR_COUNT, BULK_MAX, ROLES,
} from '../../src/accounts/rules.js';
import { summarizeProgress } from '../summary.mjs';

// giáo viên phụ trách lớp của học sinh / các lớp giáo viên phụ trách: gom thành mảng JSON (sắp xếp theo tên ở listRow)
const LIST_SQL = `
SELECT u.*, c.name AS class_name,
  COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT('id', t.id, 'name', t.display_name))
            FROM class_teachers ct JOIN users t ON t.id = ct.teacher_id WHERE ct.class_id = u.class_id), JSON_ARRAY()) AS teachers,
  COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT('id', c2.id, 'name', c2.name, 'level', c2.level))
            FROM class_teachers ct2 JOIN classes c2 ON c2.id = ct2.class_id WHERE ct2.teacher_id = u.id), JSON_ARRAY()) AS classes
FROM users u LEFT JOIN classes c ON c.id = u.class_id`;

export const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'vi') || a.id - b.id;

export function listRow(u) {
  return {
    ...publicUser(u),
    className: u.class_name || null,
    teachers: (Array.isArray(u.teachers) ? u.teachers : []).sort(byName),
    classes: (Array.isArray(u.classes) ? u.classes : []).map((c) => ({ id: c.id, name: c.name, level: Number(c.level) })).sort(byName),
  };
}

// "cột nằm trong danh sách": danh sách rỗng thì không khớp dòng nào (MySQL không nhận "IN ()")
export function inList(col, ids, push) {
  return ids.length ? `${col} IN (${push(ids)})` : 'FALSE';
}

async function userView(q, id) {
  const r = await q.query(`${LIST_SQL} WHERE u.id = ?`, [id]);
  return r.rows[0] ? listRow(r.rows[0]) : null;
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const blank = (v) => v === undefined || v === null || String(v).trim() === '';

// Kiểm tra dữ liệu một tài khoản mới. Trả về danh sách lỗi (field + mã) và giá trị đã chuẩn hóa.
async function validateNew(q, actor, b, batch) {
  const errors = [];
  const err = (field, code) => errors.push({ field, code });
  const role = b.role || 'student';
  if (!ROLES.includes(role)) throw new HttpError(400, 'badRole');
  if (actor.role !== 'admin' && role !== 'student') throw new HttpError(403, 'forbidden');

  const displayName = cleanName(b.displayName);
  const pn = nameProblem(displayName);
  if (pn) err('displayName', pn);

  const username = normalizeUsername(b.username);
  if (username) {
    const pu = usernameProblem(username);
    if (pu) err('username', pu);
    else if ((batch && batch.has(username)) || await usernameTaken(q, username)) err('username', 'usernameTaken');
  }

  const password = blank(b.password) ? '' : String(b.password).trim();
  if (password) { const pp = passwordProblem(password, role); if (pp) err('password', pp); }

  let classId = null, level = null;
  const classIds = [];
  if (role === 'student') {
    const cid = int(b.classId);
    if (cid) {
      try { const c = await usableClass(q, actor, cid); classId = c.id; level = Number(c.level); } catch (_) { err('classId', 'classNotFound'); }
    } else if (actor.role !== 'admin') err('classId', 'classRequired');
    if (!blank(b.level)) {
      const lv = parseLevel(b.level);
      if (lv) level = lv; else err('level', 'badLevel');
    }
    if (!level && !errors.some((e) => e.field === 'level')) err('level', 'levelRequired');
  } else if (Array.isArray(b.classIds)) {
    for (const id of b.classIds) {
      const c = await loadClass(q, id);
      if (!c) err('classIds', 'classNotFound'); else if (!classIds.includes(c.id)) classIds.push(c.id);
    }
  }
  return { errors, value: { role, displayName, username, password, classId, level, classIds, note: str(b.note, NOTE_MAX).trim() } };
}

// Tên đăng nhập tự đặt từ họ tên, không trùng với máy chủ lẫn các dòng khác trong cùng lần tạo
async function autoUsername(q, displayName, batch) {
  const base = suggestUsername(displayName);
  const r = await q.query('SELECT lower(username) AS u FROM users WHERE username LIKE ?', [base.replace(/[%_\\]/g, '\\$&') + '%']);
  const taken = new Set(r.rows.map((x) => x.u));
  return uniqueUsername(base, (u) => taken.has(u) || batch.has(u));
}

async function insertUser(q, actor, v, hash, extra = {}) {
  const avatar = Math.floor(Math.random() * AVATAR_COUNT);
  const staff = v.role !== 'student';
  const { insertId } = await q.query(
    `INSERT INTO users (username, display_name, role, password_hash, level, class_id, avatar, note, must_change_password, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [v.username, v.displayName, v.role, hash, v.role === 'student' ? v.level : null, v.role === 'student' ? v.classId : null, avatar, v.note, staff, actor.id],
  );
  const u = await loadUser(q, insertId);
  for (const cid of v.classIds) await q.query('INSERT IGNORE INTO class_teachers (class_id, teacher_id) VALUES (?, ?)', [cid, u.id]);
  let className = null;
  if (u.class_id) className = (await loadClass(q, u.class_id)).name;
  await audit(q, actor, 'user.create', { type: 'user', id: u.id, name: userLabel(u) },
    { role: u.role, level: u.level === null ? undefined : Number(u.level), className: className || undefined, classIds: v.classIds.length ? v.classIds : undefined, ...extra });
  return u;
}

// Băm nhiều mật khẩu song song (mỗi lần băm mất vài chục mili giây)
async function hashAll(passwords, concurrency = 4) {
  const out = new Array(passwords.length);
  let next = 0;
  const worker = async () => { while (next < passwords.length) { const i = next++; out[i] = await hashPassword(passwords[i]); } };
  await Promise.all(Array.from({ length: Math.min(concurrency, passwords.length) }, worker));
  return out;
}

function firstError(errors) {
  const e = errors[0];
  return new HttpError(e.code === 'usernameTaken' ? 409 : 400, e.code, { field: e.field });
}

export function register(router, ctx) {
  const db = ctx.db;

  router.get('/users', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const where = [];
    const params = [];
    const p = (v) => { params.push(v); return '?'; };
    let role = r.query.get('role') || '';
    if (actor.role === 'teacher') {
      role = 'student';
      where.push(inList('u.class_id', await teacherClassIds(db, actor.id), p));
    }
    if (role) {
      if (!ROLES.includes(role)) throw new HttpError(400, 'badRole');
      where.push(`u.role = ${p(role)}`);
    }
    const level = int(r.query.get('level'));
    if (level) where.push(`u.level = ${p(level)}`);
    const classId = int(r.query.get('classId'));
    if (classId) where.push(`u.class_id = ${p(classId)}`);
    const teacherId = int(r.query.get('teacherId'));
    if (teacherId) where.push(`u.class_id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ${p(teacherId)})`);
    const q = (r.query.get('q') || '').trim();
    if (q) {
      // so sánh không phân biệt hoa / thường (bảng dùng utf8mb4_0900_as_ci)
      const like = '%' + q.replace(/[%_\\]/g, '\\$&') + '%';
      where.push(`(u.display_name LIKE ${p(like)} OR u.username LIKE ${p(like)})`);
    }
    const sql = `${LIST_SQL}${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY u.display_name, u.id`;
    const rows = (await db.query(sql, params)).rows;
    return { users: rows.map(listRow) };
  });

  router.get('/users/:id', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const u = await manageableUser(db, actor, r.params.id);
    const docs = await db.query("SELECT level, data, updated_at FROM user_docs WHERE user_id = ? AND kind = 'progress' ORDER BY level", [u.id]);
    return {
      user: await userView(db, u.id),
      progress: docs.rows.map((d) => ({ level: Number(d.level), updatedAt: new Date(d.updated_at).getTime(), ...summarizeProgress(d.data) })),
    };
  });

  router.post('/users', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const { errors, value } = await validateNew(db, actor, r.body || {}, null);
    if (errors.length) throw firstError(errors);
    const generated = !value.password;
    const password = value.password || generatePassword(value.role);
    const hash = await hashPassword(password);
    const row = await db.tx(async (q) => {
      if (!value.username) value.username = await autoUsername(q, value.displayName, new Set());
      else if (await usernameTaken(q, value.username)) throw new HttpError(409, 'usernameTaken', { field: 'username' });
      return insertUser(q, actor, value, hash);
    });
    return { user: await userView(db, row.id), password, generated };
  });

  // Tạo nhiều học sinh một lần (từ file Excel/CSV). Có dòng lỗi thì không tạo dòng nào và báo lỗi từng dòng.
  router.post('/users/bulk', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const rows = Array.isArray(r.body.rows) ? r.body.rows : [];
    if (!rows.length) throw new HttpError(400, 'bulkEmpty');
    if (rows.length > BULK_MAX) throw new HttpError(400, 'bulkTooMany', { max: BULK_MAX });
    const defaults = r.body.defaults && typeof r.body.defaults === 'object' ? r.body.defaults : {};
    const classes = actor.role === 'admin'
      ? (await db.query('SELECT * FROM classes')).rows
      : (await db.query('SELECT c.* FROM classes c JOIN class_teachers ct ON ct.class_id = c.id WHERE ct.teacher_id = ?', [actor.id])).rows;
    const byName = new Map(classes.map((c) => [c.name.trim().toLowerCase(), c]));
    const batch = new Set();
    const values = [];
    const problems = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] && typeof rows[i] === 'object' ? rows[i] : {};
      let classId = int(row.classId);
      if (!classId && !blank(row.className)) {
        const c = byName.get(String(row.className).trim().toLowerCase());
        if (c) classId = c.id; else problems.push({ index: i, field: 'className', code: 'classNotFound' });
      }
      if (!classId && blank(row.className)) classId = int(defaults.classId);
      const level = !blank(row.level) ? row.level : (!blank(defaults.level) ? defaults.level : null);
      const { errors, value } = await validateNew(db, actor, { role: 'student', displayName: row.displayName, username: row.username, password: row.password, classId, level, note: row.note }, batch);
      // lớp ghi trong file không có: không báo thêm lỗi "thiếu lớp / thiếu level" (level lấy theo lớp)
      const classMissing = problems.some((p) => p.index === i && p.field === 'className');
      for (const e of errors) if (!(classMissing && (e.field === 'classId' || e.code === 'levelRequired'))) problems.push({ index: i, ...e });
      if (value.username) batch.add(value.username);
      values.push(value);
    }
    if (problems.length) throw new HttpError(422, 'bulkInvalid', { rows: problems });
    const passwords = values.map((v) => v.password || generatePassword('student'));
    const hashes = await hashAll(passwords);
    const created = await db.tx(async (q) => {
      const out = [];
      for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (!v.username) { v.username = await autoUsername(q, v.displayName, batch); batch.add(v.username); }
        const u = await insertUser(q, actor, v, hashes[i], { bulk: true });
        out.push({ index: i, id: u.id });
      }
      return out;
    });
    const result = [];
    for (const c of created) result.push({ index: c.index, user: await userView(db, c.id), password: passwords[c.index] });
    return { created: result };
  });

  router.patch('/users/:id', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const target = await manageableUser(db, actor, r.params.id);
    const b = r.body || {};
    const isAdmin = actor.role === 'admin';
    const self = target.id === actor.id;
    const changes = {};
    const sets = [];
    const params = [];
    const set = (col, v, field, oldV) => { params.push(v); sets.push(`${col} = ?`); changes[field] = [oldV, v]; };

    if (has(b, 'displayName')) {
      const n = cleanName(b.displayName);
      const pn = nameProblem(n);
      if (pn) throw new HttpError(400, pn, { field: 'displayName' });
      if (n !== target.display_name) set('display_name', n, 'displayName', target.display_name);
    }
    if (has(b, 'username') && normalizeUsername(b.username) !== target.username) {
      if (!isAdmin) throw new HttpError(403, 'forbidden');
      const u = normalizeUsername(b.username);
      const pu = usernameProblem(u);
      if (pu) throw new HttpError(400, pu, { field: 'username' });
      if (await usernameTaken(db, u, target.id)) throw new HttpError(409, 'usernameTaken', { field: 'username' });
      set('username', u, 'username', target.username);
    }
    if (has(b, 'note')) {
      const n = str(b.note, NOTE_MAX).trim();
      if (n !== (target.note || '')) set('note', n, 'note', target.note || '');
    }
    if (has(b, 'avatar') && isAdmin) {
      const a = int(b.avatar);
      if (a === null || a < 0 || a >= AVATAR_COUNT) throw new HttpError(400, 'badAvatar');
      if (a !== target.avatar) set('avatar', a, 'avatar', target.avatar);
    }
    if (target.role === 'student') {
      if (has(b, 'classId')) {
        let cid = int(b.classId);
        if (b.classId === null || b.classId === '' || b.classId === 0) cid = null;
        if (cid === null && !isAdmin) throw new HttpError(400, 'classRequired', { field: 'classId' });
        if (cid !== null) await usableClass(db, actor, cid);
        if (cid !== target.class_id) set('class_id', cid, 'classId', target.class_id);
      }
      if (has(b, 'level')) {
        const lv = int(b.level);
        if (!validLevel(lv)) throw new HttpError(400, 'badLevel', { field: 'level' });
        if (lv !== Number(target.level)) set('level', lv, 'level', Number(target.level));
      }
    }
    if (has(b, 'role') && b.role !== target.role) {
      if (!isAdmin) throw new HttpError(403, 'forbidden');
      if (target.role === 'student' || !['admin', 'teacher'].includes(b.role)) throw new HttpError(400, 'badRole');
      if (self) throw new HttpError(400, 'notSelf');
      if (target.role === 'admin' && !(await activeAdminsExcept(db, target.id))) throw new HttpError(400, 'lastAdmin');
      set('role', b.role, 'role', target.role);
    }
    if (has(b, 'locked')) {
      const lk = bool(b.locked);
      if (lk !== !!target.locked) {
        if (lk && self) throw new HttpError(400, 'notSelf');
        if (lk && target.role === 'admin' && !(await activeAdminsExcept(db, target.id))) throw new HttpError(400, 'lastAdmin');
        set('locked', lk, 'locked', !!target.locked);
      }
    }
    let classIdsChange = null;
    if (has(b, 'classIds') && target.role !== 'student') {
      if (!isAdmin) throw new HttpError(403, 'forbidden');
      const ids = [];
      for (const id of Array.isArray(b.classIds) ? b.classIds : []) {
        const c = await loadClass(db, id);
        if (!c) throw new HttpError(400, 'classNotFound', { field: 'classIds' });
        if (!ids.includes(c.id)) ids.push(c.id);
      }
      const before = (await teacherClassIds(db, target.id)).sort((x, y) => x - y);
      ids.sort((x, y) => x - y);
      if (before.join(',') !== ids.join(',')) { classIdsChange = ids; changes.classIds = [before, ids]; }
    }
    if (!sets.length && !classIdsChange) return { user: await userView(db, target.id) };

    await db.tx(async (q) => {
      if (sets.length) {
        params.push(target.id);
        await q.query(`UPDATE users SET ${sets.join(', ')}, updated_at = NOW(3) WHERE id = ?`, params);
      }
      if (classIdsChange) {
        await q.query('DELETE FROM class_teachers WHERE teacher_id = ?', [target.id]);
        for (const cid of classIdsChange) await q.query('INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)', [cid, target.id]);
      }
      // khóa tài khoản / đổi quyền: đăng xuất tài khoản đó trên mọi máy
      if ((changes.locked && changes.locked[1]) || changes.role) await q.query('DELETE FROM sessions WHERE user_id = ?', [target.id]);
      const keys = Object.keys(changes);
      const action = keys.length === 1 && keys[0] === 'locked' ? (changes.locked[1] ? 'user.lock' : 'user.unlock') : 'user.update';
      const label = userLabel({ display_name: changes.displayName ? changes.displayName[1] : target.display_name, username: changes.username ? changes.username[1] : target.username });
      await audit(q, actor, action, { type: 'user', id: target.id, name: label }, action === 'user.update' ? { changes } : {});
    });
    return { user: await userView(db, target.id) };
  });

  router.post('/users/:id/reset-password', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const target = await manageableUser(db, actor, r.params.id);
    if (target.id === actor.id) throw new HttpError(400, 'notSelf');
    let password = blank(r.body.password) ? '' : String(r.body.password).trim();
    if (password) { const pp = passwordProblem(password, target.role); if (pp) throw new HttpError(400, pp, { field: 'password' }); }
    const generated = !password;
    if (!password) password = generatePassword(target.role);
    const hash = await hashPassword(password);
    await db.tx(async (q) => {
      await q.query('UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = NOW(3) WHERE id = ?', [hash, target.role !== 'student', target.id]);
      await q.query('DELETE FROM sessions WHERE user_id = ?', [target.id]);
      await audit(q, actor, 'user.resetPassword', { type: 'user', id: target.id, name: userLabel(target) });
    });
    return { password, generated };
  });

  // Đặt lại mật khẩu cho nhiều học sinh (để in thẻ đăng nhập mới)
  router.post('/users/reset-passwords', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const ids = (Array.isArray(r.body.ids) ? r.body.ids : []).map(int).filter((x) => x && x !== actor.id);
    if (!ids.length) throw new HttpError(400, 'bulkEmpty');
    if (ids.length > BULK_MAX) throw new HttpError(400, 'bulkTooMany', { max: BULK_MAX });
    const targets = [];
    for (const id of ids) targets.push(await manageableUser(db, actor, id));
    const passwords = targets.map((t) => generatePassword(t.role));
    const hashes = await hashAll(passwords);
    await db.tx(async (q) => {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        await q.query('UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = NOW(3) WHERE id = ?', [hashes[i], t.role !== 'student', t.id]);
        await q.query('DELETE FROM sessions WHERE user_id = ?', [t.id]);
        await audit(q, actor, 'user.resetPassword', { type: 'user', id: t.id, name: userLabel(t) }, { bulk: true });
      }
    });
    const out = [];
    for (let i = 0; i < targets.length; i++) out.push({ user: await userView(db, targets[i].id), password: passwords[i] });
    return { users: out };
  });

  router.delete('/users/:id', async (r) => {
    const actor = requireRole(r, 'admin');
    const target = await loadUser(db, r.params.id);
    if (!target) throw new HttpError(404, 'userNotFound');
    if (target.id === actor.id) throw new HttpError(400, 'notSelf');
    if (target.role === 'admin' && !(await activeAdminsExcept(db, target.id))) throw new HttpError(400, 'lastAdmin');
    let className;
    if (target.class_id) { const c = await loadClass(db, target.class_id); className = c ? c.name : undefined; }
    await db.tx(async (q) => {
      await q.query('DELETE FROM users WHERE id = ?', [target.id]);
      await audit(q, actor, 'user.delete', { type: 'user', id: target.id, name: userLabel(target) },
        { role: target.role, level: target.level === null ? undefined : Number(target.level), className });
    });
    return { ok: true };
  });
}
