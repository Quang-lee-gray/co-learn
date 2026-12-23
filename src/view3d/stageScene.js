// Mô tả sân khấu 3D của Level 2 (không phụ thuộc WebGL) — bản 2.16 "thế giới mặt đất", như đang xem phim hoạt hình:
// sân khấu 480 × 360 trải thành một khoảng sân trên mặt đất (y = 0 là mặt đất, trục Y hướng lên trời). Toạ độ sân khấu
// (x, y) -> điểm trên mặt đất (X = x, Z = -y · DEPTH_K): x là trái / phải, y là phía trước / phía sau (y tăng -> đi lùi ra
// xa người xem; nhìn từ góc phía trước vẫn thấy như đi lên trên màn hình). Mỗi nhân vật đứng trên mặt đất (chân chạm đất),
// luôn quay mặt về camera. Sân khấu 2D, máy chấm và mọi phép tính của chương trình vẫn dùng toạ độ sân khấu như cũ.
import { STAGE_W, STAGE_H } from '../studio/spec.js';

export { STAGE_W, STAGE_H };
export const DEPTH_K = 1.25;    // 1 đơn vị y của sân khấu = 1,25 đơn vị chiều sâu trên mặt đất (sân rộng ra cho dễ nhìn)
export const LAYER_DZ = 3;      // nhân vật lớp trên đứng nhích về phía người xem một chút (cùng chỗ thì lớp trên che lớp dưới)
export const PLAY_DEPTH = STAGE_H * DEPTH_K;
const DEG = Math.PI / 180;

// toạ độ sân khấu <-> điểm trên mặt đất
export const stageToGround = (x, y) => ({ x, z: -y * DEPTH_K });
export const groundToStage = (X, Z) => ({ x: X, y: -Z / DEPTH_K });

// costumeOf(sp) -> { w, h, cx, cy } (kích thước ảnh trang phục và tâm xoay, đơn vị điểm ảnh của sân khấu)
// depthOf(sp) -> nửa bề dày của nhân vật 3D (đơn vị trang phục, chưa nhân cỡ)
// Kết quả mỗi nhân vật: x (= X trên mặt đất), z (chiều sâu Z), up (độ cao của tâm xoay để chân chạm đất), w, h, ox, oy
// (tâm hình so với tâm xoay), rot (quay trong mặt phẳng của nhân vật), flip, depth (nửa bề dày, đã nhân cỡ).
export function spriteCards(sprites, costumeOf, depthOf = null) {
  const list = (sprites || []).filter((sp) => sp.visible).slice().sort((a, b) => (a.layer || 0) - (b.layer || 0));
  return list.map((sp, i) => {
    const cos = costumeOf(sp) || { w: 1, h: 1 };
    const k = (sp.size === undefined ? 100 : sp.size) / 100;
    const cx = cos.cx === undefined ? cos.w / 2 : cos.cx, cy = cos.cy === undefined ? cos.h / 2 : cos.cy;
    const w = cos.w * k, h = cos.h * k;
    const ox = (cos.w / 2 - cx) * k, oy = (cy - cos.h / 2) * k;
    const g = stageToGround(sp.x, sp.y);
    return {
      id: sp.id,
      sprite: sp,
      x: g.x, y: sp.y, z: g.z + i * LAYER_DZ, k,
      depth: depthOf ? Math.max(0, depthOf(sp) || 0) * k : 0,
      w, h, ox, oy,
      up: h / 2 - oy,   // mép dưới của hình (khi chưa xoay) chạm mặt đất
      // sân khấu 2D xoay theo chiều kim đồng hồ khi hướng tăng; trong 3D (y hướng lên) là quay âm quanh trục nhìn
      rot: sp.rotation === 'all' ? -((sp.dir === undefined ? 90 : sp.dir) - 90) * DEG : 0,
      flip: sp.rotation === 'left-right' && sp.dir < 0,
    };
  });
}

// góc quay ngang để nhân vật ở (x, z) quay mặt về camera ở (cx, cz)
export const faceYaw = (x, z, cx, cz) => Math.atan2(cx - x, cz - z);

// Ngắm nhân vật: camera chếch phía trước bên phải, hơi cao, đủ gần để nhân vật chiếm khoảng 60% khung hình.
// center: tâm khối nhân vật [x, y, z]; size: cạnh dài của nhân vật (đã nhân cỡ). Kéo chuột để xoay quanh nhân vật.
export function focusCamera(center, size, aspect = STAGE_W / STAGE_H, fov = 30) {
  const t = Math.tan((fov / 2) * DEG);
  const d = Math.max(110, (Math.max(30, size) / 2) / (t * Math.min(1, Math.max(0.3, aspect))) / 0.6);
  const az = 30 * DEG, el = 16 * DEG;
  return {
    pos: [center[0] + d * Math.sin(az) * Math.cos(el), center[1] + d * Math.sin(el), center[2] + d * Math.cos(az) * Math.cos(el)],
    target: [center[0], center[1], center[2]], fov,
  };
}

// Góc quay camera nhìn cả khoảng sân: phía trước (hơi cao, như ngồi xem phim — thấy hết sân, gần giống bố cục 2D),
// nghiêng (chếch sang phải), từ trên cao, ngắm nhân vật (focusCamera). Camera luôn nhìn vào giữa sân.
export const STAGE_CAMERAS = ['front', 'side', 'top', 'focus'];
export const STAGE_TARGET = [0, 45, 0];
// các điểm phải nằm trong khung: 4 góc sân trên mặt đất + đầu của nhân vật cao ~110 đứng ở 4 góc
const HX = STAGE_W / 2, HZ = PLAY_DEPTH / 2;
export const FRAME_POINTS = [];
for (const x of [-HX, HX]) for (const z of [-HZ, HZ]) FRAME_POINTS.push([x, 0, z], [x, 110, z]);
export const FRAME_FILL = 0.94;   // phần khung hình (tính từ tâm) mà cả khoảng sân chiếm
const ANGLES = { front: [0, 13], side: [38, 15], top: [0, 58] };   // [góc ngang, góc ngẩng] (độ): thấp như máy quay phim, thấy cả chân trời

export function stageCamera(mode, aspect = STAGE_W / STAGE_H, fov = 38) {
  const [azD, elD] = ANGLES[mode] || ANGLES.front;
  const az = azD * DEG, el = elD * DEG;
  const a = Math.max(0.2, aspect);
  const at = (d) => [
    STAGE_TARGET[0] + d * Math.sin(az) * Math.cos(el),
    STAGE_TARGET[1] + d * Math.sin(el),
    STAGE_TARGET[2] + d * Math.cos(az) * Math.cos(el),
  ];
  // khoảng cách nhỏ nhất để mọi điểm của khoảng sân nằm trong khung (tìm nhị phân — đúng với mọi tỉ lệ khung)
  const fits = (d) => FRAME_POINTS.every((p) => {
    const q = projectPoint({ pos: at(d), target: STAGE_TARGET, fov }, a, p);
    return q.depth > 1 && Math.abs(q.x) <= FRAME_FILL && Math.abs(q.y) <= FRAME_FILL;
  });
  let lo = 200, hi = 8000;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
  return { pos: at(hi), target: STAGE_TARGET.slice(), fov };
}

// chiếu một điểm 3D lên khung hình của camera view (toạ độ chuẩn -1..1) — để kiểm tra camera thấy hết sân
export function projectPoint(view, aspect, p) {
  const [px, py, pz] = view.pos, [tx, ty, tz] = view.target;
  let fx = tx - px, fy = ty - py, fz = tz - pz;
  const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  // phải = f × lên(0,1,0); lên thật = phải × f
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const dx = p[0] - px, dy = p[1] - py, dz = p[2] - pz;
  const depth = dx * fx + dy * fy + dz * fz;
  const t = Math.tan((view.fov / 2) * DEG);
  return { x: (dx * rx + dz * rz) / (depth * t * aspect), y: (dx * ux + dy * uy + dz * uz) / (depth * t), depth };
}
