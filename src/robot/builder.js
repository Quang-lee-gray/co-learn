// Dựng robot bằng code như em lắp trên bàn (planFloor / planAttach) — dùng cho mẫu sẵn của xưởng và robot kiểm thử
// (bản 2.21.0-beta.30). Thuần.
import { CATALOG } from './parts.js';
import { planFloor, planAttach, rotApply, worldHoles } from './assembly.js';

export function makeBuilder(prefix = 'f') {
  const parts = [];
  let n = 0;
  const put = (part) => { const p = { id: prefix + (++n), type: part.type, pos: part.pos, rot: part.rot, color: part.color || CATALOG[part.type].color }; parts.push(p); return p.id; };
  const attach = (type, partId, hole, opt = {}) => {
    const r = planAttach(parts, type, { partId, hole }, opt);
    if (!r.ok) throw new Error(`không gắn được ${type} vào ${partId}#${hole}: ${r.reason}`);
    return put(r.part);
  };
  return { parts, put, attach, floor: (type, x = 0, y = 0) => put(planFloor(parts, type, x, y).part) };
}

// gắn sao cho lỗ `anchor` của chi tiết mới bám vào một lỗ trên `base` và hướng cục bộ `localOut` (vd trục ra động cơ)
// quay thành `want`; thử lần lượt các lỗ `holes` và 4 góc xoay; `fits(parts, id)` kiểm tra thêm (còn chỗ gắn bánh…)
export function attachFacing(b, type, base, anchor, localOut, want, holes, fits = () => true, opt = {}) {
  for (const h of holes) for (let spin = 0; spin < 4; spin++) {
    const r = planAttach(b.parts, type, { partId: base, hole: h }, { anchor, spin, ...opt });
    if (!r.ok) continue;
    const d = rotApply(r.part.rot, localOut);
    if (!want.every((v, i) => v === d[i])) continue;
    if (!fits([...b.parts, { id: '_try', ...r.part }], '_try')) continue;
    return { id: b.put(r.part), hole: h };
  }
  throw new Error('không tìm được chỗ cho ' + type);
}

// Nhông dẫn hướng phía trước cho bánh xích (bản 2.21.0-beta.31): giá = dầm 1×2 nằm trên tấm + khối nối góc 1×1, chốt dài 2
// xuyên khối nối – dầm – tấm; lỗ ngang của khối nối ngang tầm trục nhông kéo. Nhông thứ hai (cùng loại) trên trục mới qua lỗ đó.
// plateHoles: các lỗ tấm (theo thứ tự ưu tiên) ở cùng phía; cần cách nhông kéo ít nhất một đường kính nhông dọc thân.
const AXLES = [2, 3, 4, 5, 6, 8, 10, 12];

export function addIdler(b, plate, sprId, axleId, plateHoles) {
  const spr = b.parts.find((q) => q.id === sprId), ax = b.parts.find((q) => q.id === axleId);
  const D = CATALOG[spr.type].size[0];
  const ph = worldHoles(b.parts.find((q) => q.id === plate));
  const up = (id, k) => (worldHoles(b.parts.find((q) => q.id === id))[k].axis[2] < 0 ? -1 : 1); // mặt trên của lỗ
  for (const h of plateHoles) {
    const hp = ph[h].p;
    if (Math.abs(spr.pos[1] - hp[1]) < D + 0.2) continue;
    const save = b.parts.length;
    try {
      const beam = b.attach('beam1x2', plate, h, { anchor: 0 });
      const corner = b.attach('corner', beam, 0, { anchor: 0, side: up(beam, 0) });
      const cp = b.parts.find((q) => q.id === corner).pos;
      if (Math.abs(cp[2] - spr.pos[2]) > 0.01) throw new Error('lệch độ cao');
      const pin = b.attach('pin2', corner, 0, { side: up(corner, 0) });
      const s2 = b.put({ type: spr.type, pos: [spr.pos[0], cp[1], spr.pos[2]], rot: spr.rot });
      const need = Math.abs(spr.pos[0] - cp[0]) + 1;
      const L = AXLES.find((l) => l >= need);
      if (!L) throw new Error('trục ngắn');
      const a2 = b.put({ type: 'axle' + L, pos: [(spr.pos[0] + cp[0]) / 2, cp[1], spr.pos[2]], rot: ax.rot });
      return { spr: s2, axle: a2, beam, corner, pin };
    } catch (e) {
      b.parts.length = save;
    }
  }
  throw new Error('không tìm được chỗ cho nhông dẫn hướng');
}
