// Gọi API của máy chủ (đường dẫn tương đối "api/..." — chạy được cả khi ứng dụng đặt trong thư mục con).
// Mất mạng / máy chủ chưa sẵn sàng -> ApiError có code 'offline'; lỗi khác -> code do máy chủ trả về.
import { t } from './i18n.js';

export class ApiError extends Error {
  constructor(code, status = 0, data = null) {
    super(code);
    this.code = code;
    this.status = status;
    this.data = data || {};
  }
  get offline() { return this.code === 'offline'; }
}

export const serverReachable = () => location.protocol === 'http:' || location.protocol === 'https:';

export async function api(method, path, body, { timeout = 20000, keepalive = false } = {}) {
  if (!serverReachable()) throw new ApiError('offline');
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-RN'] = '1';
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeout) : 0;
  let res;
  try {
    res = await fetch('api/' + path.replace(/^\//, ''), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive,
      signal: ctl ? ctl.signal : undefined,
    });
  } catch (_) {
    throw new ApiError('offline');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 502 || res.status === 503 || res.status === 504) throw new ApiError('offline', res.status);
  let data = null;
  try { data = await res.json(); } catch (_) { data = null; }
  if (!res.ok) throw new ApiError((data && data.error) || `http${res.status}`, res.status, data);
  return data;
}

export const apiGet = (path, opts) => api('GET', path, undefined, opts);
export const apiPost = (path, body = {}, opts) => api('POST', path, body, opts);
export const apiPatch = (path, body = {}, opts) => api('PATCH', path, body, opts);
export const apiPut = (path, body = {}, opts) => api('PUT', path, body, opts);
export const apiDelete = (path, opts) => api('DELETE', path, {}, opts);

// Câu báo lỗi thân thiện cho học sinh / giáo viên
export function apiErrorText(e) {
  if (!e) return t('api.err.unknown');
  if (e.code === 'tooMany') return t('api.err.tooMany', { s: (e.data && e.data.retryAfter) || 60 });
  if (e.code === 'bulkTooMany') return t('api.err.bulkTooMany', { n: (e.data && e.data.max) || 500 });
  if (e.code === 'classNotEmpty') return t('api.err.classNotEmpty', { n: (e.data && e.data.count) || 0 });
  const key = 'api.err.' + e.code;
  const s = t(key);
  return s === key ? t('api.err.unknown') : s;
}
