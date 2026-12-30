// Đấu trường Code (bản 2.21.0-beta.22): toán thuần cho cảnh 3D — đổi toạ độ sân (ô) sang 3D và chọn khung camera.
// Sân 18 × 32 ô; 1 ô = 1 đơn vị 3D. Giữa sân (9, 16) là gốc; phía em (y nhỏ) là +Z, phía địch là −Z.
import { projectPoint } from './stageScene.js';

export const TOWER_TOP = { guard: 3.4, castle: 4.6 };

export function fieldToWorld(x, y) {
  return { x: x - 9, z: -(y - 16) };
}
export function worldToField(X, Z) {
  return { x: X + 9, y: 16 - Z };
}

const KEY_POINTS = (() => {
  const pts = [[-9, 0, -16], [9, 0, -16], [-9, 0, 16], [9, 0, 16]];
  for (const z of [10, -10]) for (const x of [-5.5, 5.5]) pts.push([x, TOWER_TOP.guard, z]);
  pts.push([0, TOWER_TOP.castle, 13.5], [0, TOWER_TOP.castle, -13.5]);
  return pts;
})();

// camera chéo từ sau lưng em: lùi xa dần tới khi cả sân + 6 tháp nằm gọn trong khung (chừa 6% mép)
export function arenaCamera(aspect = 16 / 9) {
  const fov = aspect < 0.8 ? 50 : 42;
  const elev = (58 * Math.PI) / 180; // góc ngẩng nhìn xuống
  const target = [0, 0, 1.2];
  const fits = (v) => KEY_POINTS.every((p) => {
    const q = projectPoint(v, aspect, p);
    return q.depth > 0 && Math.abs(q.x) <= 0.94 && Math.abs(q.y) <= 0.94;
  });
  let d = 18;
  let view = null;
  for (let i = 0; i < 200; i++, d += 0.5) {
    view = { pos: [0, target[1] + d * Math.sin(elev), target[2] + d * Math.cos(elev)], target, fov };
    if (fits(view)) break;
  }
  return view;
}
