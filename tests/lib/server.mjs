// Khởi động máy chủ thật (cơ sở dữ liệu MySQL tạm, xóa khi đóng) cho kiểm thử, và một "trình duyệt" HTTP giữ cookie.
import { createServer } from 'node:http';
import './mysqlenv.mjs';
import { openDatabase } from '../../server/db.mjs';
import { createApp } from '../../server/app.mjs';
import { setHashCost } from '../../server/security.mjs';

const quiet = { log() {}, warn() {}, error: (...a) => console.error(...a) };

// thời tiết giả cho kiểm thử: không gọi ra Internet
export const FAKE_WEATHER = { current: { temperature_2m: 24.4, weather_code: 2, is_day: 1, wind_speed_10m: 7 } };
export const fakeWeatherFetch = async () => ({ ok: true, json: async () => FAKE_WEATHER });

export async function startTestServer({ distDir = null, setupCode = '123456', admin = null, dbUrl = null, log = quiet, weatherFetch = fakeWeatherFetch } = {}) {
  setHashCost(1024); // băm nhanh cho kiểm thử (máy chủ thật dùng 16384)
  const db = await openDatabase(dbUrl ? { url: dbUrl } : { memory: true });
  const app = await createApp({
    db,
    distDir,
    log,
    config: { version: 'test', weatherFetch, setupCode, adminUsername: admin && admin.username, adminPassword: admin && admin.password, adminName: admin && admin.name },
  });
  const server = createServer(app.handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    url: base + '/',
    app,
    db,
    server,
    close: async () => { server.closeAllConnections && server.closeAllConnections(); await new Promise((r) => server.close(r)); await app.close(); },
  };
}

export class Client {
  constructor(base) { this.base = base; this.cookie = ''; }

  async req(method, path, body, { csrf = true, raw = false } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf && method !== 'GET') headers['X-RN'] = '1';
    if (this.cookie) headers.Cookie = this.cookie;
    const res = await fetch(this.base + (raw ? '' : '/api') + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const kv = c.split(';')[0];
      const i = kv.indexOf('=');
      if (kv.slice(0, i) === 'rn_sid') this.cookie = kv.slice(i + 1) ? `rn_sid=${kv.slice(i + 1)}` : '';
    }
    let data = null;
    const text = await res.text();
    try { data = JSON.parse(text); } catch (_) { data = text; }
    return { status: res.status, data, headers: res.headers };
  }

  get(p) { return this.req('GET', p); }
  post(p, b = {}) { return this.req('POST', p, b); }
  patch(p, b = {}) { return this.req('PATCH', p, b); }
  put(p, b = {}) { return this.req('PUT', p, b); }
  del(p) { return this.req('DELETE', p); }

  async login(username, password, remember = false) {
    const r = await this.post('/auth/login', { username, password, remember });
    if (r.status !== 200) throw new Error(`đăng nhập ${username}: ${r.status} ${JSON.stringify(r.data)}`);
    return r.data.user;
  }

  // gọi API và đòi mã trạng thái mong đợi (mặc định 200)
  async must(method, path, body, status = 200) {
    const r = await this.req(method, path, body);
    if (r.status !== status) throw new Error(`${method} ${path}: mong đợi ${status}, nhận ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }
}
