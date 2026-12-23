// "Hộp đen" của mỗi lần chạy (Level 1, bản 2.21.0-beta.10): ghi lại đường đi của robot, biến nào đổi giá trị,
// số lệnh, quãng đường, góc quay, va chạm, mất vạch — và vì sao chương trình dừng. Dùng cho:
//   - nhật ký sau mỗi lần bấm Chạy (Bảng thông báo),
//   - vệt đường đi cũ / đường đúng trên sân, và "bóng ma" (đua với lần chạy trước, bạn cùng lớp).
// Không làm thay đổi mô phỏng (chỉ đọc), tất định như bộ chạy.
import { pyRepr, PyFunction, PyBuiltin, PyModule, PyType } from '../lang/objects.js';

const PATH_EVERY = 3;        // lấy mẫu đường đi mỗi 3 nhịp (20 lần / giây)
const VAR_EVERY = 3;         // so biến mỗi 3 nhịp
const MAX_CHANGES = 400;
const SKIP = new Set(['robot', '__name__', '__builtins__']);

const shown = (v) => {
  if (v instanceof PyFunction || v instanceof PyBuiltin || v instanceof PyModule || v instanceof PyType) return null;
  try { const s = pyRepr(v); return s.length > 40 ? s.slice(0, 37) + '…' : s; } catch (_) { return null; }
};

export class BlackBox {
  constructor() {
    this.path = [];          // [tick, x, y, heading]
    this.changes = [];       // { t (giây), name, from, to }
    this.vars = new Map();   // tên -> giá trị hiện (chuỗi)
    this.collisions = 0;
    this.lineLost = 0;
    this.dropped = 0;        // sân bẫy: số lần va chạm làm rơi vật
    this.distance = 0;
    this.turned = 0;
    this.ticks = 0;
    this.lastHeading = null;
    this.endReason = null;
  }

  // gắn vào bộ chạy: gọi mỗi nhịp sau khi thế giới bước
  attach(runner) {
    this.runner = runner;
    runner.observers = (runner.observers || []).filter((o) => !o.isBlackBox);
    const fn = (world) => this.onTick(world);
    fn.isBlackBox = true;
    runner.observers.push(fn);
    this.vm = runner.vm;      // finishEarly() xóa runner.vm: giữ lại để đọc biến lần cuối
    this.seen = new WeakSet();
    this.startCollisions = runner.world.collisions || 0;
    const r = runner.world.robot;
    this.path.push([runner.world.tick, r.x, r.y, r.heading]);
    this.lastHeading = r.heading;
    return this;
  }

  detach() { if (this.runner) this.runner.observers = (this.runner.observers || []).filter((o) => !o.isBlackBox); }

  onTick(world) {
    if (this.endReason) return;
    const r = world.robot;
    this.ticks++;
    const last = this.path[this.path.length - 1];
    if (world.tick % PATH_EVERY === 0 || r.lastBlocked) {
      if (!last || last[1] !== r.x || last[2] !== r.y || last[3] !== r.heading) {
        if (last) this.distance += Math.hypot(r.x - last[1], r.y - last[2]);
        this.path.push([world.tick, r.x, r.y, r.heading]);
      }
    }
    if (this.lastHeading !== null) {
      let d = Math.abs(r.heading - this.lastHeading) % 360;
      if (d > 180) d = 360 - d;
      this.turned += d;
    }
    this.lastHeading = r.heading;
    this.collisions = (world.collisions || 0) - this.startCollisions;
    for (const e of world.events) {
      if ((e.type !== 'line_lost' && e.type !== 'dropped') || this.seen.has(e)) continue;
      this.seen.add(e);
      if (e.type === 'line_lost') this.lineLost++; else this.dropped++;
    }
    if (world.tick % VAR_EVERY === 0) this.readVars(world);
  }

  readVars(world) {
    const vm = (this.runner && this.runner.vm) || this.vm;
    if (!vm || !vm.globals) return;
    for (const [name, v] of vm.globals) {
      if (SKIP.has(name) || name.startsWith('__')) continue;
      const s = shown(v);
      if (s === null) continue;
      const prev = this.vars.get(name);
      if (prev === s) continue;
      this.vars.set(name, s);
      if (this.changes.length < MAX_CHANGES) this.changes.push({ t: Math.round(world.time * 10) / 10, name, from: prev === undefined ? null : prev, to: s });
    }
  }

  // kết thúc: lý do dừng (do: 'finished' | 'error' | 'stopped' | 'goal' | 'timeout' | 'blocked')
  finish(reason, extra = {}) {
    const world = this.runner ? this.runner.world : null;
    if (world) {
      this.readVars(world);
      const r = world.robot;
      const last = this.path[this.path.length - 1];
      if (!last || last[1] !== r.x || last[2] !== r.y) this.path.push([world.tick, r.x, r.y, r.heading]);
    }
    this.endReason = { reason, ...extra };
    this.detach();
    return this.summary();
  }

  summary() {
    const world = this.runner ? this.runner.world : null;
    const byVar = new Map();
    for (const c of this.changes) {
      if (!byVar.has(c.name)) byVar.set(c.name, []);
      byVar.get(c.name).push(c);
    }
    return {
      seconds: world ? Math.round(world.time * 10) / 10 : 0,
      commands: world ? world.cmdSeq || 0 : 0,
      distance: Math.round(this.distance),
      turned: Math.round(this.turned),
      collisions: this.collisions,
      lineLost: this.lineLost,
      dropped: this.dropped,
      vars: [...byVar.entries()].map(([name, list]) => ({ name, values: [list[0].from, ...list.map((x) => x.to)].filter((x) => x !== null), times: list.length })),
      end: this.endReason,
      path: this.path,
    };
  }
}

// đường đi gọn để lưu / gửi lên máy chủ: lấy mẫu thưa (tối đa ~600 điểm), làm tròn 0,1 cm / 1°
export function compactPath(path, max = 600) {
  if (!path || !path.length) return [];
  const step = Math.max(1, Math.ceil(path.length / max));
  const out = [];
  for (let i = 0; i < path.length; i += step) out.push(path[i]);
  if (out[out.length - 1] !== path[path.length - 1]) out.push(path[path.length - 1]);
  return out.map(([t, x, y, h]) => [t, Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(h)]);
}

// vị trí của bóng ma tại nhịp t (nội suy giữa hai mẫu)
export function ghostAt(path, t) {
  if (!path || !path.length) return null;
  if (t <= path[0][0]) return { x: path[0][1], y: path[0][2], h: path[0][3], done: false };
  const last = path[path.length - 1];
  if (t >= last[0]) return { x: last[1], y: last[2], h: last[3], done: true };
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (path[mid][0] <= t) lo = mid; else hi = mid; }
  const a = path[lo], b = path[hi], k = (t - a[0]) / Math.max(1, b[0] - a[0]);
  let dh = b[3] - a[3];
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, h: a[3] + dh * k, done: false };
}
