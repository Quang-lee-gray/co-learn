// Công cụ HTTP tối giản: định tuyến, đọc JSON, cookie, lỗi có mã, phục vụ file tĩnh (nén gzip, ETag).
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';

const gzipAsync = promisify(gzip);

// handler trả về STREAMED: đã tự ghi câu trả lời (vd. luồng sự kiện), handleApi không gửi JSON nữa
export const STREAMED = Symbol('streamed');

export class HttpError extends Error {
  constructor(status, code, extra) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra || null;
  }
}

export function createRouter() {
  const routes = [];
  const add = (method) => (pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    routes.push({ method, re, keys, handler });
  };
  return {
    get: add('GET'), post: add('POST'), put: add('PUT'), patch: add('PATCH'), delete: add('DELETE'),
    match(method, path) {
      let pathMatched = false;
      for (const r of routes) {
        const m = r.re.exec(path);
        if (!m) continue;
        pathMatched = true;
        if (r.method !== method) continue;
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { handler: r.handler, params };
      }
      return pathMatched ? { notAllowed: true } : null;
    },
  };
}

export function readJson(req, limit) {
  return new Promise((resolve, reject) => {
    const type = String(req.headers['content-type'] || '');
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'tooLarge')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!size) { resolve({}); return; }
      if (!type.includes('application/json')) { reject(new HttpError(415, 'badType')); return; }
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(v && typeof v === 'object' ? v : {});
      } catch (_) { reject(new HttpError(400, 'badJson')); }
    });
    req.on('error', reject);
  });
}

export function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k) continue;
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch (_) { out[k] = part.slice(i + 1).trim(); }
  }
  return out;
}

export function cookieHeader(name, value, { maxAge, secure, clear } = {}) {
  const parts = [`${name}=${clear ? '' : encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (clear) parts.push('Max-Age=0');
  else if (maxAge) parts.push(`Max-Age=${Math.floor(maxAge)}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  // micro: chỉ trang của chính ứng dụng được dùng (ghi âm ở sân khấu Level 2)
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self)');
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.cur': 'image/x-icon', '.map': 'application/json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.map', '.txt']);

// Phục vụ thư mục dist/. File nén được nén gzip một lần rồi giữ trong bộ nhớ (tới khi file đổi).
export function createStatic(root) {
  const cache = new Map();
  const rootNorm = normalize(root + sep);
  return async function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
    let path;
    try { path = decodeURIComponent(pathname); } catch (_) { res.writeHead(400); res.end(); return; }
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(rootNorm)) { res.writeHead(403); res.end(); return; }
    let st = await stat(file).catch(() => null);
    let target = file;
    if (!st || !st.isFile()) {
      // đường dẫn không có đuôi (vd /quan-tri) -> trả về trang chính
      if (!extname(path)) { target = join(root, 'index.html'); st = await stat(target).catch(() => null); }
      if (!st || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Không tìm thấy'); return; }
    }
    const ext = extname(target).toLowerCase();
    const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    const headers = {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      ETag: etag,
    };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); res.end(); return; }
    let entry = cache.get(target);
    if (!entry || entry.etag !== etag) {
      const body = await readFile(target);
      entry = { etag, body, gz: null };
      if (COMPRESSIBLE.has(ext) && body.length > 1024) entry.gz = await gzipAsync(body, { level: 9 });
      cache.set(target, entry);
    }
    const acceptsGzip = /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
    let body = entry.body;
    if (entry.gz && acceptsGzip) { body = entry.gz; headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  };
}
