// Mật khẩu (băm scrypt có muối), mã phiên, mật khẩu tạo sẵn, giới hạn số lần đăng nhập sai.
import { scrypt, randomBytes, randomInt, timingSafeEqual, createHash } from 'node:crypto';

let COST = 16384; // N của scrypt (mặc định khuyến nghị); bài kiểm thử hạ xuống cho nhanh
const R = 8, P = 1, KEYLEN = 32, MAXMEM = 128 * 1024 * 1024;

export function setHashCost(n) { COST = n; }

function scryptAsync(pw, salt, keylen, opts) {
  return new Promise((resolve, reject) => scrypt(pw, salt, keylen, opts, (e, key) => (e ? reject(e) : resolve(key))));
}

const norm = (pw) => String(pw == null ? '' : pw).normalize('NFC');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(norm(password), salt, KEYLEN, { N: COST, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${COST}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

let dummy = null;
export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    // không có tài khoản: vẫn tính một lần băm để thời gian trả lời như nhau (không lộ tên đăng nhập nào tồn tại)
    if (!dummy) dummy = await hashPassword('robonhi-dummy');
    await verifyPassword(password, dummy);
    return false;
  }
  const [, n, r, p, saltB64, keyB64] = parts;
  const expected = Buffer.from(keyB64, 'base64');
  let key;
  try {
    key = await scryptAsync(norm(password), Buffer.from(saltB64, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: MAXMEM });
  } catch (_) { return false; }
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');

// Mật khẩu tạo sẵn. Học sinh: dễ đọc, dễ gõ (vd "bina472") — không có chữ dễ nhầm (l, 0, 1).
const CONS = 'bdghkmnprstvx', VOWS = 'aeiou', DIGITS = '23456789';
const STAFF_CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const pickChar = (s) => s[randomInt(s.length)];
export function generatePassword(role = 'student') {
  if (role === 'student') return pickChar(CONS) + pickChar(VOWS) + pickChar(CONS) + pickChar(VOWS) + pickChar(DIGITS) + pickChar(DIGITS) + pickChar(DIGITS);
  let s = '';
  while (s.length < 10) s += pickChar(STAFF_CHARS);
  return s;
}

export function setupCode() { return String(randomInt(100000, 1000000)); }

// Đếm lần sai theo khóa (tên đăng nhập + IP, hoặc IP). Sai quá số lần: chặn tạm, mỗi lần chặn sau lâu gấp đôi.
export class RateLimiter {
  constructor({ max = 5, windowMs = 10 * 60_000, blockMs = 60_000, maxBlockMs = 15 * 60_000, now = () => Date.now() } = {}) {
    Object.assign(this, { max, windowMs, blockMs, maxBlockMs, now });
    this.map = new Map();
  }

  status(key) {
    const e = this.map.get(key);
    const t = this.now();
    if (e && e.until > t) return { blocked: true, retryAfter: Math.ceil((e.until - t) / 1000) };
    return { blocked: false };
  }

  fail(key) {
    const t = this.now();
    let e = this.map.get(key);
    if (!e) e = { first: t, count: 0, blocks: 0, until: 0 };
    if (t - e.first > this.windowMs && e.until <= t) { e.first = t; e.count = 0; }
    e.count++;
    if (e.count >= this.max) {
      e.until = t + Math.min(this.maxBlockMs, this.blockMs * 2 ** e.blocks);
      e.blocks++;
      e.count = 0;
      e.first = t;
    }
    this.map.set(key, e);
    if (this.map.size > 5000) this.prune(t);
    return this.status(key);
  }

  reset(key) { this.map.delete(key); }

  prune(t) {
    for (const [k, e] of this.map) if (e.until <= t && t - e.first > this.windowMs) this.map.delete(k);
  }
}
