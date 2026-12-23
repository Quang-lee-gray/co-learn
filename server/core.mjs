// Hàm dùng chung của các API: định dạng tài khoản trả về, nhật ký, kiểm tra quyền.
import { HttpError } from './http.mjs';

export const ms = (d) => (d ? new Date(d).getTime() : null);
export const isStaff = (u) => !!u && (u.role === 'admin' || u.role === 'teacher');
export const userLabel = (u) => (u ? `${u.display_name} (${u.username})` : '');

export function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    role: u.role,
    level: u.level === null || u.level === undefined ? null : Number(u.level),
    classId: u.class_id ?? null,
    avatar: Number(u.avatar) || 0,
    locked: !!u.locked,
    mustChangePassword: !!u.must_change_password,
    note: u.note || '',
    createdAt: ms(u.created_at),
    lastLoginAt: ms(u.last_login_at),
  };
}

export function requireUser(r) {
  if (!r.user) throw new HttpError(401, 'needLogin');
  return r.user;
}

export function requireRole(r, ...roles) {
  const u = requireUser(r);
  if (!roles.includes(u.role)) throw new HttpError(403, 'forbidden');
  return u;
}

export async function audit(q, actor, action, target = {}, details = {}) {
  await q.query(
    `INSERT INTO audit_log (actor_id, actor_name, actor_role, action, target_type, target_id, target_name, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [actor ? actor.id : null, userLabel(actor), actor ? actor.role : '', action, target.type || '', target.id ?? null, target.name || '', JSON.stringify(details || {})],
  );
}

export async function loadUser(q, id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return null;
  const r = await q.query('SELECT * FROM users WHERE id = ?', [n]);
  return r.rows[0] || null;
}

export async function teacherClassIds(q, teacherId) {
  const r = await q.query('SELECT class_id FROM class_teachers WHERE teacher_id = ?', [teacherId]);
  return r.rows.map((x) => x.class_id);
}

export async function loadClass(q, id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return null;
  const r = await q.query('SELECT * FROM classes WHERE id = ?', [n]);
  return r.rows[0] || null;
}

// Tài khoản mà người đang đăng nhập được quản lý. Không có quyền thì báo "không tìm thấy"
// (giáo viên không biết được tài khoản của lớp khác có tồn tại hay không).
export async function manageableUser(q, actor, id) {
  const u = await loadUser(q, id);
  if (!u) throw new HttpError(404, 'userNotFound');
  if (actor.role === 'admin') return u;
  if (actor.role === 'teacher' && u.role === 'student' && u.class_id) {
    const ids = await teacherClassIds(q, actor.id);
    if (ids.includes(u.class_id)) return u;
  }
  throw new HttpError(404, 'userNotFound');
}

// Lớp mà người đang đăng nhập được dùng (admin: mọi lớp; giáo viên: lớp mình phụ trách)
export async function usableClass(q, actor, id) {
  const c = await loadClass(q, id);
  if (!c) throw new HttpError(400, 'classNotFound');
  if (actor.role === 'admin') return c;
  const ids = await teacherClassIds(q, actor.id);
  if (!ids.includes(c.id)) throw new HttpError(400, 'classNotFound');
  return c;
}

export async function activeAdminsExcept(q, id) {
  const r = await q.query("SELECT count(*) AS n FROM users WHERE role = 'admin' AND NOT locked AND id <> ?", [id]);
  return r.rows[0].n;
}

export async function usernameTaken(q, username, exceptId = 0) {
  const r = await q.query('SELECT 1 FROM users WHERE username = ? AND id <> ?', [username, exceptId]);
  return r.rows.length > 0;
}

export function int(v) {
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

export function bool(v) { return v === true || v === 'true' || v === 1 || v === '1'; }

export function str(v, max) {
  if (v === null || v === undefined) return '';
  return String(v).slice(0, max);
}
