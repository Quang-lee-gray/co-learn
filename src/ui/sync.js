// Đồng bộ dữ liệu học tập với máy chủ.
// - Ghi: mọi thay đổi vẫn lưu ngay trên máy; bộ đồng bộ xếp vào hàng đợi (localStorage) rồi gửi lên máy chủ.
//   Mất mạng thì giữ hàng đợi, có mạng lại thì tự gửi (thử lại giãn dần).
// - Đọc: khi đăng nhập / mở ứng dụng, kéo dữ liệu từ máy chủ về và gộp với bản trên máy
//   (tiến độ: giữ thành tích cao nhất; bài làm, dự án: bản sửa sau cùng).
import { api } from './api.js';
import { local } from './storage.js';
import { syncHooks, muted } from './syncHooks.js';
import { loadProgress, saveProgress, deleteProgress } from './progressStore.js';
import { listProjects, loadProject, saveProject, deleteProject, deleteAllProjects } from './projectStore.js';
import { listStages, loadStage, saveStage, deleteStage, deleteAllStages } from './studio/studioStore.js';
import { normalizeProgress, mergeProgress } from '../lessons/progress.js';
import { spaceId, spaceLevel } from './session.js';

const outKey = (uid) => `rn.outbox.${uid}`;
const BATCH = 40;

// so sánh tiến độ (bỏ qua code và thời điểm ghi) để biết có cần gửi lên không
function sameProgress(a, b) {
  const strip = (p) => {
    const x = JSON.parse(JSON.stringify(p));
    x.updatedAt = 0;
    for (const e of Object.values(x.lessons)) { e.code = null; }
    return JSON.stringify(x);
  };
  return strip(a) === strip(b);
}

export class SyncEngine {
  // onSent(batch): vừa gửi xong một lô (vd có tiến độ mới: cập nhật điểm thi đua ở trang chủ)
  constructor(user, { onStatus, onAuthLost, onSent } = {}) {
    this.user = user;
    this.uid = user.id;
    this.level = spaceLevel(user);
    this.pid = spaceId(user);
    this.onStatus = onStatus || (() => {});
    this.onAuthLost = onAuthLost || (() => {});
    this.onSent = onSent || (() => {});
    this.ops = (local.get(outKey(this.uid), []) || []).filter((o) => o && o.t);
    this.sentWork = {};
    this.timer = 0;
    this.flushing = null;
    this.backoff = 2000;
    this.status = 'ok';
    this.onOnline = () => this.schedule(300);
  }

  install() {
    this.hooks = {
      progress: (pid, p) => { if (pid === this.pid) this.queueProgress(p); },
      project: (pid, p) => { if (pid === this.pid) this.put({ t: 'project', level: this.level, key: p.id, data: JSON.parse(JSON.stringify(p)) }); },
      projectDelete: (pid, id) => { if (pid === this.pid) this.put({ t: 'projectDelete', level: this.level, key: id }); },
      stage: (pid, p) => { if (pid === this.pid) this.put({ t: 'stage', level: this.level, key: p.id, data: JSON.parse(JSON.stringify(p)) }); },
      stageDelete: (pid, id) => { if (pid === this.pid) this.put({ t: 'stageDelete', level: this.level, key: id }); },
    };
    Object.assign(syncHooks, this.hooks);
    window.addEventListener('online', this.onOnline);
    if (this.ops.length) this.schedule(500);
  }

  uninstall() {
    for (const [k, fn] of Object.entries(this.hooks || {})) if (syncHooks[k] === fn) syncHooks[k] = null;
    window.removeEventListener('online', this.onOnline);
    clearTimeout(this.timer);
  }

  setStatus(s) {
    if (s === this.status) return;
    this.status = s;
    this.onStatus(s);
  }

  // tiến độ gửi lên không kèm code; code từng bài gửi riêng (chỉ bài vừa sửa)
  queueProgress(p) {
    const light = JSON.parse(JSON.stringify(p));
    for (const [id, e] of Object.entries(light.lessons || {})) {
      const code = p.lessons[id] && p.lessons[id].code;
      const at = e.updatedAt || 0;
      if (code && at > (this.sentWork[id] || 0)) {
        this.put({ t: 'work', level: this.level, key: id, data: { code: JSON.parse(JSON.stringify(code)), updatedAt: at } }, false);
        this.sentWork[id] = at;
      }
      e.code = null;
    }
    this.put({ t: 'progress', level: this.level, key: '', data: light });
  }

  put(op, schedule = true) {
    const group = (o) => `${o.t.replace(/Delete$/, '')}|${o.level}|${o.key}`;
    const g = group(op);
    this.ops = this.ops.filter((o) => group(o) !== g);
    this.ops.push(op);
    this.persist();
    if (schedule) this.schedule(1500);
  }

  persist() {
    if (!local.set(outKey(this.uid), this.ops)) {
      // localStorage đầy: vẫn giữ trong bộ nhớ, gửi sớm
      this.schedule(200);
    }
  }

  pending() { return this.ops.length; }

  // lô bị máy chủ từ chối: giữ 20 lô gần nhất trên máy (rn.rejected.<id>) kèm lý do
  keepRejected(batch, e) {
    const key = `rn.rejected.${this.uid}`;
    const list = (local.get(key, []) || []).concat([{ at: Date.now(), error: e.code || String(e.status || ''), ops: batch }]).slice(-20);
    if (!local.set(key, list)) local.set(key, list.slice(-3));
    if (window.console) console.warn('[đồng bộ] máy chủ từ chối dữ liệu:', e.code || e.status, batch.map((o) => o.t + ':' + (o.key || '')));
  }

  schedule(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.flush().catch(() => {}); }, ms);
  }

  // Gửi hàng đợi lên máy chủ. Trả về true nếu đã gửi hết.
  async flush({ keepalive = false } = {}) {
    if (this.flushing) { await this.flushing; if (!this.ops.length) return true; }
    if (!this.ops.length) { this.setStatus('ok'); return true; }
    const run = async () => {
      while (this.ops.length) {
        const batch = this.ops.slice(0, BATCH);
        try {
          await api('POST', 'data/sync', { ops: batch }, { keepalive: keepalive && JSON.stringify(batch).length < 60000, timeout: 30000 });
        } catch (e) {
          if (e.status === 401) { this.setStatus('auth'); this.onAuthLost(); return false; }
          // mất mạng, máy chủ / cơ sở dữ liệu tạm thời lỗi (5xx), bị giới hạn (429): GIỮ hàng đợi, gửi lại sau (chờ tăng dần)
          if (e.code === 'offline' || e.status >= 500 || e.status === 429) {
            this.setStatus(e.code === 'offline' ? 'offline' : 'error');
            this.schedule(this.backoff);
            this.backoff = Math.min(60000, this.backoff * 2);
            return false;
          }
          // dữ liệu bị máy chủ từ chối hẳn (hỏng / quá lớn / sai level): cất riêng một bản trên máy để còn khôi phục,
          // rồi bỏ khỏi hàng đợi để những thay đổi khác vẫn gửi được
          this.keepRejected(batch, e);
          this.ops = this.ops.filter((o) => !batch.includes(o));
          this.persist();
          this.setStatus('error');
          continue;
        }
        this.ops = this.ops.filter((o) => !batch.includes(o));
        this.persist();
        this.backoff = 2000;
        try { this.onSent(batch); } catch (_) { /* bỏ qua */ }
      }
      this.setStatus('ok');
      return true;
    };
    this.flushing = run();
    try { return await this.flushing; } finally { this.flushing = null; }
  }

  // Kéo dữ liệu của không gian hiện tại từ máy chủ về máy và gộp. Ném lỗi nếu mất mạng.
  async pull() {
    const state = await api('GET', 'data/state', undefined, { timeout: 30000 });
    if (Number(state.level) !== this.level) return false;
    await muted(async () => {
      const pid = this.pid;
      // tiến độ + bài làm từng bài
      const server = normalizeProgress(state.progress);
      this.sentWork = {};
      for (const [id, w] of Object.entries(state.works || {})) {
        if (!w || typeof w !== 'object') continue;
        const e = server.lessons[id] || (server.lessons[id] = { stars: 0, done: false, attempts: 0, passedAt: null, bestTime: null, hints: 0, code: null, updatedAt: 0 });
        e.code = w.code || null;
        e.updatedAt = Math.max(e.updatedAt || 0, Number(w.updatedAt) || 0);
        this.sentWork[id] = Number(w.updatedAt) || 0;
      }
      const mine = await loadProgress(pid);
      const merged = mergeProgress(mine, server);
      await saveProgress(pid, merged);
      if (!sameProgress(merged, server)) this.needsProgressPush = merged;
      // dự án
      const pendingDelete = new Set(this.ops.filter((o) => o.t === 'projectDelete').map((o) => o.key));
      const pendingSave = new Set(this.ops.filter((o) => o.t === 'project').map((o) => o.key));
      const localList = await listProjects(pid);
      const serverIds = new Set();
      for (const sp of state.projects || []) {
        if (!sp || !sp.id) continue;
        serverIds.add(sp.id);
        if (pendingDelete.has(sp.id)) continue;
        const lm = localList.find((m) => m.id === sp.id);
        if (lm && (lm.updatedAt || 0) > (sp.updatedAt || 0)) {
          if (!pendingSave.has(sp.id)) { const full = await loadProject(pid, sp.id); if (full) this.put({ t: 'project', level: this.level, key: full.id, data: full }, false); }
          continue;
        }
        if (!lm || (lm.updatedAt || 0) < (sp.updatedAt || 0)) await saveProject(pid, sp, { keepTime: true });
      }
      // dự án trên máy mà máy chủ không có và không chờ gửi: đã bị xóa ở máy khác
      for (const lm of localList) if (!serverIds.has(lm.id) && !pendingSave.has(lm.id)) await deleteProject(pid, lm.id);
      await this.pullKind(state.stages || [], 'stage', { list: listStages, load: loadStage, save: saveStage, remove: deleteStage });
    });
    if (this.needsProgressPush) { this.queueProgress(this.needsProgressPush); this.needsProgressPush = null; }
    if (this.ops.length) this.schedule(300);
    return true;
  }

  // gộp một loại dự án (sân khấu) giống cách gộp dự án robot ở trên
  async pullKind(items, kind, store) {
    const pid = this.pid;
    const pendingDelete = new Set(this.ops.filter((o) => o.t === kind + 'Delete').map((o) => o.key));
    const pendingSave = new Set(this.ops.filter((o) => o.t === kind).map((o) => o.key));
    const localList = await store.list(pid);
    const serverIds = new Set();
    for (const sp of items) {
      if (!sp || !sp.id) continue;
      serverIds.add(sp.id);
      if (pendingDelete.has(sp.id)) continue;
      const lm = localList.find((m) => m.id === sp.id);
      if (lm && (lm.updatedAt || 0) > (sp.updatedAt || 0)) {
        if (!pendingSave.has(sp.id)) { const full = await store.load(pid, sp.id); if (full) this.put({ t: kind, level: this.level, key: full.id, data: full }, false); }
        continue;
      }
      if (!lm || (lm.updatedAt || 0) < (sp.updatedAt || 0)) { try { await store.save(pid, sp, { keepTime: true }); } catch (_) { /* dự án hỏng: bỏ qua */ } }
    }
    for (const lm of localList) if (!serverIds.has(lm.id) && !pendingSave.has(lm.id)) await store.remove(pid, lm.id);
  }

  // Xóa dữ liệu của tài khoản này trên máy (khi đăng xuất) — hàng đợi chưa gửi được thì giữ lại
  async clearLocal() {
    await muted(async () => {
      await deleteProgress(this.pid);
      await deleteAllProjects(this.pid);
      await deleteAllStages(this.pid);
    });
    if (!this.ops.length) local.remove(outKey(this.uid));
  }
}

// Bài học / sân do giáo viên soạn (dùng chung cả trung tâm)
export async function pullContent() {
  const c = await api('GET', 'content', undefined, { timeout: 20000 });
  return { lessons: Array.isArray(c.lessons) ? c.lessons : [], fields: Array.isArray(c.fields) ? c.fields : [] };
}

export async function pushContent(part) {
  await api('PUT', 'content', part, { timeout: 30000 });
}
