// Quy tắc tài khoản dùng chung cho máy chủ và giao diện (hàm thuần, không phụ thuộc trình duyệt hay Node).

export const ROLES = ['admin', 'teacher', 'student'];
export const LEVELS = [1, 2, 3];
// Chương trình học của trung tâm — tên riêng, giữ nguyên ở cả hai ngôn ngữ
export const LEVEL_INFO = {
  1: { key: 'robotics', name: 'Robotics', color: '#C2410C', icon: 'robot' },
  2: { key: 'scratch', name: 'Scratch', color: '#7C3AED', icon: 'puzzle' },
  3: { key: 'python', name: 'Python', color: '#0F766E', icon: 'python' },
};
export const levelLabel = (n) => (LEVEL_INFO[n] ? `Level ${n} – ${LEVEL_INFO[n].name}` : '');

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const NAME_MAX = 60;
export const CLASS_NAME_MAX = 40;
export const NOTE_MAX = 200;
export const PASSWORD_MAX = 128;
export const PASSWORD_MIN = { student: 6, teacher: 8, admin: 8 };
export const AVATAR_COUNT = 20;   // bản 2.21.0-beta.9: 20 huy hiệu (số cũ 0..11 giữ nguyên nhân vật)
export const BULK_MAX = 500;

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]*$/;

export function normalizeUsername(s) { return String(s == null ? '' : s).trim().toLowerCase(); }

// null nếu hợp lệ, ngược lại là mã lỗi
export function usernameProblem(u) {
  if (u.length < USERNAME_MIN) return 'usernameShort';
  if (u.length > USERNAME_MAX) return 'usernameLong';
  if (!USERNAME_RE.test(u)) return 'usernameChars';
  return null;
}

export function cleanName(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

export function nameProblem(n, max = NAME_MAX) {
  if (!n) return 'nameEmpty';
  if (n.length > max) return 'nameLong';
  return null;
}

export function passwordProblem(pw, role = 'student') {
  const s = pw == null ? '' : String(pw);
  if (s.length < (PASSWORD_MIN[role] || 8)) return 'passwordShort';
  if (s.length > PASSWORD_MAX) return 'passwordLong';
  return null;
}

export function stripDiacritics(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

// "Nguyễn Minh Anh" -> "anhnm" (tên + chữ cái đầu của họ và tên đệm — cách đặt quen thuộc ở Việt Nam)
export function suggestUsername(fullName) {
  const words = stripDiacritics(fullName).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return 'hocsinh';
  const given = words[words.length - 1];
  const initials = words.slice(0, -1).map((w) => w[0]).join('');
  let u = (given + initials).slice(0, USERNAME_MAX - 3);
  if (!/^[a-z0-9]/.test(u)) u = 'hs' + u;
  while (u.length < USERNAME_MIN) u += 'x';
  return u;
}

// Thêm số vào cuối cho tới khi không trùng (taken: hàm hoặc Set chứa tên đã dùng, chữ thường)
export function uniqueUsername(base, taken) {
  const has = typeof taken === 'function' ? taken : (u) => taken.has(u);
  if (!has(base)) return base;
  for (let i = 2; i < 100000; i++) {
    const u = `${base.slice(0, USERNAME_MAX - String(i).length)}${i}`;
    if (!has(u)) return u;
  }
  return base + Date.now().toString(36);
}

// Đọc level từ ô bảng tính: 1 / "Level 1" / "L2" / "Robotics" / "scratch" / "Python"... -> 1|2|3, không rõ -> null
export function parseLevel(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return LEVELS.includes(v) ? v : null;
  const s = stripDiacritics(String(v)).toLowerCase().trim();
  if (!s) return null;
  for (const n of LEVELS) if (s.includes(LEVEL_INFO[n].key)) return n;
  const m = s.match(/(?:^|[^0-9])([1-3])(?:[^0-9]|$)/) || s.match(/^([1-3])$/);
  return m ? Number(m[1]) : null;
}

export function validLevel(n) { return LEVELS.includes(Number(n)); }
