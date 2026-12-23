// Đọc danh sách học sinh từ bảng tính (đã chuyển thành mảng dòng): tìm dòng tiêu đề, ghép cột, kiểm tra từng dòng.
// Máy chủ kiểm tra lại toàn bộ (kể cả tên đăng nhập trùng với tài khoản đã có).
import { stripDiacritics, cleanName, normalizeUsername, usernameProblem, nameProblem, passwordProblem, parseLevel } from './rules.js';

const HEADERS = {
  displayName: ['ho va ten', 'ho ten', 'hoten', 'ten hoc sinh', 'hoc sinh', 'ho va ten hoc sinh', 'ten', 'name', 'full name', 'fullname', 'student', 'student name'],
  username: ['ten dang nhap', 'username', 'user name', 'user', 'tai khoan', 'ten tai khoan', 'login'],
  password: ['mat khau', 'password', 'pass', 'mk'],
  className: ['lop', 'ten lop', 'lop hoc', 'class', 'class name'],
  level: ['level', 'cap do', 'trinh do', 'chuong trinh', 'chuong trinh hoc', 'khoa hoc', 'course'],
  note: ['ghi chu', 'note', 'notes'],
};

export const TEMPLATE_HEADER = ['Họ và tên', 'Tên đăng nhập', 'Mật khẩu', 'Lớp', 'Level', 'Ghi chú'];

const norm = (s) => stripDiacritics(String(s == null ? '' : s)).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Dòng tiêu đề: dòng đầu tiên (trong 10 dòng đầu) có cột "Họ và tên". Không có: cột đầu tiên là họ tên.
export function detectColumns(rows) {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const cols = {};
    (rows[i] || []).forEach((cell, ci) => {
      const h = norm(cell);
      for (const [key, names] of Object.entries(HEADERS)) if (cols[key] === undefined && names.includes(h)) cols[key] = ci;
    });
    if (cols.displayName !== undefined) return { headerRow: i, cols };
  }
  return { headerRow: -1, cols: { displayName: 0 } };
}

export function rowsToAccounts(rows) {
  const { headerRow, cols } = detectColumns(rows);
  const items = [];
  for (let i = headerRow + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const get = (k) => (cols[k] === undefined ? '' : String(r[cols[k]] == null ? '' : r[cols[k]]).trim());
    const item = {
      line: i + 1,
      displayName: cleanName(get('displayName')),
      username: normalizeUsername(get('username')),
      password: get('password'),
      className: cleanName(get('className')),
      level: get('level'),
      note: get('note'),
    };
    if (!item.displayName && !item.username && !item.password && !item.className && !item.level) continue;
    items.push(item);
  }
  return { headerRow, cols, items };
}

// classes: các lớp người dùng được thêm học sinh vào. Level: ghi trong dòng > level chọn trong hộp thoại (cho lớp chọn sẵn) > level của lớp.
export function checkAccounts(items, { classes = [], defaultClassId = null, defaultLevel = null, requireClass = false } = {}) {
  const byName = new Map(classes.map((c) => [c.name.trim().toLowerCase(), c]));
  const defaultClass = classes.find((c) => c.id === defaultClassId) || null;
  const seen = new Set();
  return items.map((it) => {
    const errors = [];
    const pn = nameProblem(it.displayName);
    if (pn) errors.push({ field: 'displayName', code: pn });
    if (it.username) {
      const pu = usernameProblem(it.username);
      if (pu) errors.push({ field: 'username', code: pu });
      else if (seen.has(it.username)) errors.push({ field: 'username', code: 'dupInFile' });
      seen.add(it.username);
    }
    if (it.password) { const pp = passwordProblem(it.password, 'student'); if (pp) errors.push({ field: 'password', code: pp }); }
    let cls = null;
    let ownClass = false;
    if (it.className) {
      cls = byName.get(it.className.toLowerCase()) || null;
      ownClass = true;
      if (!cls) errors.push({ field: 'className', code: 'classNotFound' });
    } else cls = defaultClass;
    if (!cls && requireClass && !it.className) errors.push({ field: 'className', code: 'classRequired' });
    let level = null;
    if (it.level) {
      level = parseLevel(it.level);
      if (!level) errors.push({ field: 'level', code: 'badLevel' });
    }
    if (!level && !it.level) level = ownClass ? (cls ? cls.level : null) : (defaultLevel || (cls ? cls.level : null));
    if (!level && !errors.some((e) => e.field === 'level' || e.field === 'className')) {
      errors.push(cls ? { field: 'level', code: 'levelRequired' } : { field: 'className', code: 'needClassOrLevel' });
    }
    return { ...it, classId: cls ? cls.id : null, resolvedClass: cls ? cls.name : '', resolvedLevel: level, errors };
  });
}
