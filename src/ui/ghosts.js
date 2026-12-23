// Bóng ma + vệt đường đi (bản 2.21.0-beta.10).
//  - Trên máy em: mỗi bài (mỗi biến thể sân) nhớ đường đi của LẦN TRƯỚC và LẦN TỐT NHẤT (đạt bài, nhiều sao, nhanh nhất).
//  - Gửi lên máy chủ: mỗi lần chạy bài được chấm (hộp đen + code) — hàng đợi lưu trên máy, mất mạng thì gửi lại sau,
//    client_id chống ghi trùng. Máy chủ dùng để hiện bóng ma của bạn cùng lớp và cho thầy cô xem lại quá trình giải bài.
//  - Lấy bóng ma của các bạn cùng lớp (máy chủ chỉ trả về bạn CÙNG LỚP).
import { local } from './storage.js';
import { apiGet, apiPost, serverReachable } from './api.js';
import { compactPath } from '../runtime/blackbox.js';

const KEY = (pid) => `robonhi.ghosts.${pid}`;
const QUEUE_KEY = 'robonhi.runQueue';
const MAX_LESSONS = 60;      // nhớ bóng ma của 60 bài gần nhất
const MAX_QUEUE = 40;        // tối đa 40 lần chạy chờ gửi
const CLASS_TTL = 60_000;    // bóng ma bạn cùng lớp: hỏi lại máy chủ sau 1 phút
export const GHOST_POINTS = 300;

// màu bóng ma (dễ phân biệt trên sân sáng, không trùng màu robot)
export const GHOST_COLORS = { last: '#64748B', best: '#7C3AED', class: ['#0EA5E9', '#F97316', '#DB2777', '#16A34A', '#CA8A04', '#4F46E5'] };

const newId = () => {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, ''); } catch (_) { /* bỏ qua */ }
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
};

// lần chạy A tốt hơn B: đạt bài > nhiều sao hơn > nhanh hơn
export function betterRun(a, b) {
  if (!b) return true;
  if (!!a.passed !== !!b.passed) return !!a.passed;
  if ((a.stars || 0) !== (b.stars || 0)) return (a.stars || 0) > (b.stars || 0);
  return a.seconds < b.seconds;
}

export class GhostStore {
  constructor() {
    this.classCache = new Map();
    this.flushing = false;
  }

  all(pid) { return (pid && local.get(KEY(pid), null)) || {}; }

  get(pid, key) { return this.all(pid)[key] || {}; }

  // ghi lần chạy trên máy: luôn là "lần trước"; tốt hơn thì thành "lần tốt nhất" (chỉ tính lần đạt bài)
  record(pid, key, run) {
    if (!pid || !key || !run || !run.path || run.path.length < 2) return;
    const all = this.all(pid);
    const cur = all[key] || {};
    const entry = { path: compactPath(run.path, GHOST_POINTS), seconds: run.seconds, stars: run.stars || 0, passed: !!run.passed, at: Date.now() };
    cur.last = entry;
    if (entry.passed && betterRun(entry, cur.best)) cur.best = entry;
    cur.at = entry.at;
    all[key] = cur;
    const keys = Object.keys(all);
    if (keys.length > MAX_LESSONS) {
      keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0));
      for (const k of keys.slice(0, keys.length - MAX_LESSONS)) delete all[k];
    }
    local.set(KEY(pid), all);
  }

  // ---------------------------------------------------------------- gửi lên máy chủ
  queue() { const q = local.get(QUEUE_KEY, []); return Array.isArray(q) ? q : []; }

  upload(body) {
    const q = this.queue();
    q.push({ ...body, clientId: body.clientId || newId() });
    while (q.length > MAX_QUEUE) q.shift();
    local.set(QUEUE_KEY, q);
    return this.flush();
  }

  // gửi lần lượt; mất mạng thì dừng, để lần sau; dữ liệu bị máy chủ từ chối (400/413) thì bỏ (gửi lại cũng vô ích)
  async flush() {
    if (this.flushing || !serverReachable()) return;
    this.flushing = true;
    try {
      for (;;) {
        const q = this.queue();
        if (!q.length) break;
        const item = q[0];
        try {
          await apiPost('runs', item, { timeout: 15000 });
        } catch (e) {
          if (e && (e.offline || e.status === 401 || e.status === 429 || e.status >= 500)) break;
        }
        const after = this.queue();
        if (after.length && after[0].clientId === item.clientId) after.shift();
        local.set(QUEUE_KEY, after);
      }
    } finally { this.flushing = false; }
  }

  // ---------------------------------------------------------------- bạn cùng lớp
  async classmates(lessonId, variant, { force = false } = {}) {
    const k = `${lessonId}:${variant}`;
    const c = this.classCache.get(k);
    if (!force && c && Date.now() - c.at < CLASS_TTL) return c.data;
    try {
      const data = await apiGet(`ghosts?lesson=${encodeURIComponent(lessonId)}&variant=${variant}`, { timeout: 10000 });
      this.classCache.set(k, { at: Date.now(), data });
      return data;
    } catch (_) {
      return c ? c.data : null;
    }
  }
}
