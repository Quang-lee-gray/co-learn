// Hình học lắp ghép cho xưởng tự do (thuần, không DOM): 24 hướng xoay rời rạc, lỗ trong toạ độ thế giới,
// tính chỗ gắn khi bấm vào một lỗ, va chạm hộp bao, chốt / trục cố định các chi tiết.
import { CATALOG, MAX_PARTS } from './parts.js';

// 24 ma trận quay nguyên (hoán vị có dấu, định thức +1); chỉ số 0 = không xoay
function det(m) {
  return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
}
export const ROTS = (() => {
  const out = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) for (let s = 0; s < 8; s++) {
    const m = [0, 1, 2].map((r) => { const row = [0, 0, 0]; row[p[r]] = (s >> r) & 1 ? -1 : 1; return row; });
    if (det(m) === 1) out.push(m);
  }
  return out;
})();

const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const clean = (v) => v.map((x) => (Object.is(x, -0) ? 0 : x));

export const snap = (v) => Math.round(v * 8) / 8;
export function rotApply(rot, v) {
  const m = ROTS[rot] || ROTS[0];
  return clean([0, 1, 2].map((i) => m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2]));
}

export const isFastener = (part) => !!CATALOG[part.type]?.fastener;

export function partBox(part) {
  const c = CATALOG[part.type];
  const half = rotApply(part.rot, c.size.map((s) => s / 2)).map(Math.abs);
  return { min: sub(part.pos, half), max: add(part.pos, half) };
}

export function worldHoles(part) {
  const c = CATALOG[part.type];
  return c.holes.map((h, index) => ({
    index, p: add(part.pos, rotApply(part.rot, h.p)), axis: rotApply(part.rot, AX[h.axis]), out: h.out, shape: h.shape, d: h.d,
  }));
}

// Các hướng xoay đưa vector cục bộ v thành vector thế giới w (luôn 4 hướng, theo thứ tự cố định)
function rotsMapping(v, w) {
  const out = [];
  for (let i = 0; i < ROTS.length; i++) if (same(rotApply(i, v), w)) out.push(i);
  return out;
}

const overlap = (a, b, eps = 0.02) =>
  [0, 1, 2].every((i) => a.min[i] + eps < b.max[i] - eps && b.min[i] + eps < a.max[i] - eps);

export function collides(parts, part) {
  if (isFastener(part)) return null;
  const box = partBox(part);
  for (const q of parts) {
    if (q === part || (part.id && q.id === part.id) || isFastener(q)) continue;
    if (overlap(box, partBox(q))) return q.id ?? null;
  }
  return null;
}

const finish = (parts, part) => {
  part.pos = clean(part.pos.map(snap));
  if (parts.length >= MAX_PARTS) return { ok: false, reason: 'full', part };
  if (collides(parts, part) !== null) return { ok: false, reason: 'collide', part };
  return { ok: true, part };
};

// Chi tiết đầu tiên: đặt lên bàn (chỉ khi bàn trống), đáy chạm z = 0
export function planFloor(parts, type, x, y, { spin = 0 } = {}) {
  const c = CATALOG[type];
  if (!c) return { ok: false, reason: 'badType' };
  const rot = rotsMapping(AX.z, AX.z)[((spin % 4) + 4) % 4];
  const h = Math.abs(rotApply(rot, c.size)[2]);
  const part = { type, rot, pos: [Math.round(x * 2) / 2, Math.round(y * 2) / 2, h / 2] };
  if (parts.length) return { ok: false, reason: 'notEmpty', part };
  return finish(parts, part);
}

// Bấm vào lỗ `hole` của chi tiết `partId` (mặt `side` nếu lỗ xuyên) để gắn chi tiết loại `type`.
// Chi tiết thường: lỗ bám `anchor` úp vào mặt lỗ đích, `spin` = 1 trong 4 hướng quanh trục lỗ, `flip` = dùng mặt kia của lỗ bám.
// Chốt / trục: lỗ xuyên → đầu chốt bằng mặt được bấm, cắm vào trong; lỗ một mặt (ổ cắm) → chân chốt ở đáy ổ, chìa ra ngoài; `flip` đảo lại.
export function planAttach(parts, type, { partId, hole }, { anchor = 0, spin = 0, flip = false, side = 1 } = {}) {
  const c = CATALOG[type];
  const target = parts.find((p) => p.id === partId);
  const th = target && worldHoles(target)[hole];
  if (!c || !th) return { ok: false, reason: 'badHole' };
  const A = mul(th.axis, th.out || (side < 0 ? -1 : 1));
  const s = ((spin % 4) + 4) % 4;
  let part;
  if (c.fastener) {
    if (c.fastener.kind === 'pin' && th.shape === 'square') return { ok: false, reason: 'shape', part: { type, rot: 0, pos: th.p } };
    const L = c.fastener.len;
    const outward = !!th.out !== !!flip;
    const rot = rotsMapping(AX.z, A)[s];
    const center = outward ? add(sub(th.p, mul(A, th.d / 2)), mul(A, L / 2)) : sub(add(th.p, mul(A, th.d / 2)), mul(A, L / 2));
    part = { type, rot, pos: center };
  } else {
    if (!c.holes.length) return { ok: false, reason: 'badHole' };
    const k = ((anchor % c.holes.length) + c.holes.length) % c.holes.length;
    const nh = c.holes[k];
    const outN = mul(AX[nh.axis], (nh.out || 1) * (flip ? -1 : 1));
    const rot = rotsMapping(outN, mul(A, -1))[s];
    const Q = add(th.p, mul(A, th.d / 2 + nh.d / 2));
    part = { type, rot, pos: sub(Q, rotApply(rot, nh.p)) };
  }
  return finish(parts, part);
}

// Chốt / trục xuyên lỗ: song song, lệch tâm < 0,05, đoạn chồng ≥ nửa chiều sâu lỗ. Chốt không qua lỗ vuông.
// piercings(): các lỗ của `part` mà chốt / trục `fast` xuyên qua (holes = worldHoles(part) tính sẵn, nếu có).
export function piercings(fast, part, holes = worldHoles(part)) {
  const fc = CATALOG[fast.type].fastener;
  const f = rotApply(fast.rot, AX.z);
  const out = [];
  for (const h of holes) {
    if (fc.kind === 'pin' && h.shape === 'square') continue;
    if (Math.abs(Math.abs(dot(h.axis, f)) - 1) > 1e-9) continue;
    const v = sub(h.p, fast.pos);
    const t = dot(v, f);
    const off = sub(v, mul(f, t));
    if (Math.hypot(...off) >= 0.05) continue;
    const lo = Math.max(t - h.d / 2, -fc.len / 2), hi = Math.min(t + h.d / 2, fc.len / 2);
    if (hi - lo >= h.d / 2 - 1e-9) out.push(h);
  }
  return out;
}
const pierced = (fast, part) => piercings(fast, part).length > 0;

export function fixation(parts) {
  const solids = parts.filter((p) => !isFastener(p));
  const fasts = parts.filter(isFastener);
  const root = new Map(solids.map((p) => [p.id, p.id]));
  const find = (x) => { while (root.get(x) !== x) x = root.get(x); return x; };
  const links = [];
  const loose = [];
  for (const f of fasts) {
    const hit = solids.filter((p) => pierced(f, p));
    if (hit.length < 2) loose.push(f.id);
    for (let i = 1; i < hit.length; i++) {
      links.push([hit[i - 1].id, hit[i].id]);
      root.set(find(hit[i].id), find(hit[i - 1].id));
    }
  }
  if (solids.length >= 2) {
    const size = new Map();
    for (const p of solids) size.set(find(p.id), (size.get(find(p.id)) || 0) + 1);
    for (const p of solids) if (size.get(find(p.id)) < 2) loose.push(p.id);
  }
  return { loose, links };
}

// Xích / bánh xích (bản 2.21.0-beta.31): hai nhông nối được khi trục song song, cùng mặt phẳng (lệch dọc trục < 0,3)
// và tâm cách nhau ít nhất bằng tổng bán kính (không chồng lên nhau).
export function canChain(pa, pb) {
  if (!pa || !pb || pa.id === pb.id) return false;
  const ca = CATALOG[pa.type], cb = CATALOG[pb.type];
  if (!ca?.func?.sprocket || !cb?.func?.sprocket) return false;
  const ha = worldHoles(pa)[0], hb = worldHoles(pb)[0];
  const d = [pb.pos[0] - pa.pos[0], pb.pos[1] - pa.pos[1], pb.pos[2] - pa.pos[2]];
  const par = Math.abs(Math.abs(ha.axis[0] * hb.axis[0] + ha.axis[1] * hb.axis[1] + ha.axis[2] * hb.axis[2]) - 1) < 1e-9;
  if (!par) return false;
  const axial = d[0] * ha.axis[0] + d[1] * ha.axis[1] + d[2] * ha.axis[2];
  if (Math.abs(axial) >= 0.3) return false;
  const radial = Math.sqrt(Math.max(0, d[0] * d[0] + d[1] * d[1] + d[2] * d[2] - axial * axial));
  return radial >= (ca.size[0] + cb.size[0]) / 2 - 1e-6;
}
