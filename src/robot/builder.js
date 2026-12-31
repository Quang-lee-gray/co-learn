// Dựng robot bằng code như em lắp trên bàn (planFloor / planAttach) — dùng cho mẫu sẵn của xưởng và robot kiểm thử
// (bản 2.21.0-beta.30). Thuần.
import { CATALOG } from './parts.js';
import { planFloor, planAttach, rotApply } from './assembly.js';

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
