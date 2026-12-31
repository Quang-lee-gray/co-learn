// Hình 3D của từng linh kiện xưởng VEX IQ (bản 2.21.0-beta.30: tách từ freeBuild3d.js để robot trên sân dùng chung).
// Toạ độ xưởng (x phải, y sau, z lên; đơn vị = bước lỗ) → Three.js (x, z, y).
import { Matrix4, Vector3, BoxGeometry, CylinderGeometry, SphereGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CATALOG } from '../../robot/parts.js';
import { ROTS } from '../../robot/assembly.js';

export const HOLE_DARK = '#262B31';
const PALETTE_HUB = '#C3C9D0';
export const toThree = (v) => new Vector3(v[0], v[2], v[1]);

// ma trận Three.js cho một chi tiết: P·R·P (P đổi chỗ y ↔ z) + dịch chuyển
export function partMatrix(part, lift) {
  const R = ROTS[part.rot] || ROTS[0];
  const P = [0, 2, 1];
  const m = new Matrix4();
  const e = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) e[i * 3 + j] = R[P[i]][P[j]];
  m.set(e[0], e[1], e[2], part.pos[0], e[3], e[4], e[5], part.pos[2] + lift, e[6], e[7], e[8], part.pos[1], 0, 0, 0, 1);
  return m;
}

// ---------- hình cho từng loại (toạ độ Three.js cục bộ). Mỗi lớp: { geo, kind, color? (màu cố định) } ----------
export function makeGeos(low) {
  const cache = new Map();
  const rbox = (w, h, d, r = 0.1) => (low ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)));
  const seg = (n) => (low ? Math.max(8, Math.round(n / 2)) : n);
  const along = (geo, axis) => { // hình trụ mặc định dọc trục y của Three = trục z của xưởng
    if (axis === 'x') geo.rotateZ(Math.PI / 2);
    else if (axis === 'y') geo.rotateX(Math.PI / 2);
    return geo;
  };
  function gearGeo(r, h, teeth) {
    const g = new CylinderGeometry(r, r, h, teeth * 2, 1);
    const pos = g.attributes.position, step = Math.PI / teeth;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), rr = Math.hypot(x, z);
      if (rr < 1e-6) continue;
      if (Math.round(Math.atan2(z, x) / step) % 2) { pos.setX(i, x * 0.86); pos.setZ(i, z * 0.86); }
    }
    g.computeVertexNormals();
    return g;
  }
  function holeLayer(c) {
    const out = [];
    for (const h of c.holes) {
      const g = h.shape === 'square' ? new BoxGeometry(0.3, h.d + 0.03, 0.3) : new CylinderGeometry(0.21, 0.21, h.d + 0.03, seg(14));
      along(g, h.axis);
      g.translate(h.p[0], h.p[2], h.p[1]);
      out.push(g);
    }
    return out;
  }
  function build(type) {
    const c = CATALOG[type], [w, l, h] = c.size, layers = [];
    const body = (geo, kind = 'plastic') => layers.push({ geo, kind });
    const fixed = (geo, color, kind = 'plastic') => layers.push({ geo, kind, color });
    if (c.group === 'beam' || c.group === 'plate') body(rbox(w, h, l, c.group === 'plate' ? 0.06 : 0.12));
    else if (c.group === 'angle') {
      const flat = rbox(w, 0.5, l, 0.1); flat.translate(0, -h / 2 + 0.25, 0); body(flat);
      const up = rbox(w, h, 0.5, 0.1); up.translate(0, 0, l / 2 - 0.25); body(up);
    } else if (c.fastener && c.fastener.kind === 'pin') {
      body(new CylinderGeometry(0.17, 0.17, h, seg(12)));
      const head = new CylinderGeometry(0.26, 0.26, 0.08, seg(14)); head.translate(0, h / 2 + 0.03, 0); // đầu chốt nổi trên mặt được bấm
      fixed(head, '#F5F5F4');
    } else if (c.fastener) body(new BoxGeometry(0.24, h, 0.24), 'metal');
    else if (type.startsWith('standoff')) body(new CylinderGeometry(0.3, 0.3, h, 6));
    else if (type === 'collar' || type === 'washer' || type === 'rubberCollar') body(new CylinderGeometry(0.5, 0.5, h, seg(20)), type === 'rubberCollar' ? 'rubber' : 'plastic');
    else if (type === 'coupler') body(new CylinderGeometry(0.3, 0.3, h, seg(14)));
    else if (type === 'turntable') {
      const a = new CylinderGeometry(w / 2, w / 2, h * 0.5, seg(40)); a.translate(0, -h / 4, 0); body(a);
      const b = new CylinderGeometry(w / 2 * 0.86, w / 2 * 0.86, h * 0.5, seg(40)); b.translate(0, h / 4, 0); fixed(b, '#64748B');
    } else if (type === 'caster') {
      const top = rbox(w, h * 0.5, l, 0.1); top.translate(0, h / 4, 0); body(top);
      const ball = new SphereGeometry(w * 0.42, seg(18), seg(12)); ball.translate(0, -h / 4, 0); fixed(ball, '#AEB6C0', 'metal');
    } else if (c.group === 'sprocket') {
      body(gearGeo(w / 2 + 0.06, h, c.func.sprocket.teeth));
      fixed(new CylinderGeometry(Math.min(0.5, w / 2 * 0.5), Math.min(0.5, w / 2 * 0.5), h + 0.02, seg(18)), '#94A3B8');
    }
    else if (c.group === 'gear') { body(gearGeo(w / 2 + 0.08, h, c.func.gear.teeth)); fixed(new CylinderGeometry(w / 2 * 0.55, w / 2 * 0.55, h + 0.02, seg(24)), '#E2E8F0'); }
    else if (c.group === 'wheel' && c.func.wheel.omni) {
      // bánh đa hướng: vành xám + con lăn đen quanh vành (mức nhẹ: vòng cao su liền)
      fixed(new CylinderGeometry(w / 2 * 0.82, w / 2 * 0.82, h * 0.8, seg(32)), PALETTE_HUB);
      fixed(new CylinderGeometry(w / 2 * 0.25, w / 2 * 0.25, h + 0.08, seg(16)), '#16A34A');
      if (low) fixed(new CylinderGeometry(w / 2, w / 2, h * 0.6, seg(32)), '#22262C', 'rubber');
      else {
        const n = Math.round(w * 3), rolls = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, r = w / 2 - 0.22;
          const roll = new CylinderGeometry(0.22, 0.22, 0.6, 10);
          roll.rotateX(Math.PI / 2); roll.rotateY(-a);
          roll.translate(r * Math.cos(a), (i % 2 ? 0.2 : -0.2) * h, r * Math.sin(a));
          rolls.push(roll);
        }
        fixed(mergeGeometries(rolls), '#22262C', 'rubber'); // một lớp = một lệnh vẽ
      }
    } else if (c.group === 'wheel') {
      body(new CylinderGeometry(w / 2, w / 2, h, seg(36)), 'rubber');
      fixed(new CylinderGeometry(w / 2 * 0.62, w / 2 * 0.62, h + 0.04, seg(28)), '#E5E7EB');
      fixed(new CylinderGeometry(w / 2 * 0.25, w / 2 * 0.25, h + 0.08, seg(16)), '#16A34A');
    } else {
      body(rbox(w, h, l, 0.16));
      if (type === 'motor') { const ring = along(new CylinderGeometry(0.55, 0.55, 0.06, seg(20)), 'y'); ring.translate(0, 0, -l / 2 - 0.02); fixed(ring, '#16A34A'); }
      if (type === 'brain') { const s = new BoxGeometry(w * 0.7, 0.04, l * 0.38); s.translate(0, h / 2 + 0.01, -l * 0.15); fixed(s, '#111827', 'glass'); }
      if (c.func && c.func.sensor === 'optical') { const lens = new CylinderGeometry(0.25, 0.25, 0.05, seg(16)); lens.translate(0, -h / 2 - 0.02, 0); fixed(lens, '#0F172A', 'glass'); }
      if (c.func && c.func.sensor === 'distance') { const e = along(new CylinderGeometry(0.28, 0.28, 0.05, seg(16)), 'y'); e.translate(0, 0, -l / 2 - 0.02); fixed(e, '#0F172A', 'glass'); }
      if (c.func && c.func.sensor === 'touchled') { const top = new CylinderGeometry(0.75, 0.75, 0.06, seg(24)); top.translate(0, h / 2 + 0.02, 0); fixed(top, '#FDE68A'); }
    }
    if (!low) for (const g of holeLayer(c)) layers.push({ geo: g, kind: 'hole', color: HOLE_DARK, hole: true });
    return layers;
  }
  return (type) => { if (!cache.has(type)) cache.set(type, build(type)); return cache.get(type); };
}

