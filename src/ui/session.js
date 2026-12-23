// Tài khoản đang đăng nhập. Thông tin tài khoản (không có mật khẩu) được nhớ trên máy để mở được ứng dụng khi mất mạng.
import { local } from './storage.js';
import { apiGet, apiPost, apiPatch, ApiError } from './api.js';

const KEY = 'rn.session';

export const isStaffUser = (u) => !!u && (u.role === 'admin' || u.role === 'teacher');
// Không gian lưu dữ liệu: học sinh theo level của em (đổi level vẫn giữ dữ liệu level cũ); giáo viên / admin: số 0
export const spaceLevel = (u) => (u && u.role === 'student' ? Number(u.level) || 1 : 0);
export const spaceId = (u) => `${u.id}.${spaceLevel(u)}`;

export function cachedUser() {
  const s = local.get(KEY, null);
  return s && s.user && s.user.id ? s.user : null;
}
export function cacheUser(user) { local.set(KEY, { user, at: Date.now() }); }
export function clearCachedUser() { local.remove(KEY); }

// Tài khoản đang đăng nhập; null nếu chưa đăng nhập. Mất mạng: ném ApiError('offline').
export async function fetchMe() {
  try {
    return (await apiGet('me', { timeout: 8000 })).user || null;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export async function fetchStatus() { return apiGet('status', { timeout: 8000 }); }
export async function login(username, password, remember) { return (await apiPost('auth/login', { username, password, remember: !!remember })).user; }
export async function setupAdmin(data) { return (await apiPost('setup', data)).user; }
export async function logout() { return apiPost('auth/logout', {}, { timeout: 6000 }); }
export async function changePassword(current, next) { return (await apiPost('me/password', { current, next })).user; }
export async function setAvatar(avatar) { return (await apiPatch('me', { avatar })).user; }
