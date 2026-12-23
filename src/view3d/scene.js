// Mô tả cảnh 3D của sân robot (không phụ thuộc WebGL): khối tường / chướng ngại / viền, vật thể, tư thế robot,
// các góc quay camera. Dùng chung cho trình vẽ 3D (src/ui/view3d) và kiểm thử.
// Quy ước: sân (x sang phải, y lên phía bắc, đơn vị cm) -> 3D (X = x, Y = độ cao, Z = -y).
// Hướng robot: 0° = bắc (+y), tăng theo chiều kim đồng hồ (giống la bàn và mô phỏng).

export const WALL_H = 9;        // chiều cao tường (cm)
export const BOX_H = 12;        // chiều cao khối chướng ngại
export const BORDER_H = 6;      // viền sân
export const BORDER_T = 3;
export const LIFT_H = 7;        // vật được tay gắp nhấc lên cao bao nhiêu
const DEG = Math.PI / 180;

export const toXZ = (x, y) => ({ x, z: -y });
// góc quay quanh trục đứng (radian) của robot / vật có hướng `deg`
export const headingToYaw = (deg) => -deg * DEG;
// vectơ hướng trước mặt robot trong không gian 3D (mặt phẳng XZ)
export function forwardXZ(deg) { return { x: Math.sin(deg * DEG), z: -Math.cos(deg * DEG) }; }

// Các khối đặc của sân. Mỗi khối: tâm (x, z), kích thước w (theo trục X cục bộ) × d (theo Z cục bộ) × h, góc yaw, màu.
export function fieldSolids(field, wallColor = '#4B5565') {
  const out = [];
  for (const b of field.boxes || []) {
    out.push({ kind: 'box', x: b.x + b.w / 2, z: -(b.y + b.h / 2), w: b.w, d: b.h, h: BOX_H, yaw: 0, color: b.color });
  }
  for (const w of field.walls || []) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
    const len = Math.hypot(dx, dy);
    // tường là nét bút đầu tròn: kéo dài thêm nửa bề dày mỗi đầu
    out.push({ kind: 'wall', x: (w.x1 + w.x2) / 2, z: -(w.y1 + w.y2) / 2, w: len + w.t, d: w.t, h: WALL_H, yaw: Math.atan2(dy, dx), color: w.color });
  }
  if (field.border) {
    const W = field.width, H = field.height, T = BORDER_T;
    out.push({ kind: 'border', x: W / 2, z: T / 2, w: W + 2 * T, d: T, h: BORDER_H, yaw: 0, color: wallColor });
    out.push({ kind: 'border', x: W / 2, z: -H - T / 2, w: W + 2 * T, d: T, h: BORDER_H, yaw: 0, color: wallColor });
    out.push({ kind: 'border', x: -T / 2, z: -H / 2, w: T, d: H, h: BORDER_H, yaw: 0, color: wallColor });
    out.push({ kind: 'border', x: W + T / 2, z: -H / 2, w: T, d: H, h: BORDER_H, yaw: 0, color: wallColor });
  }
  return out;
}

// Vật thể (khối vuông, bóng, lon, người): vị trí 3D; vật đang gắp được nâng lên theo tay gắp
export function objectPose(o, robot) {
  const lift = o.held ? (1 - (robot ? robot.armPos : 0)) * LIFT_H : 0;
  return { kind: o.kind, x: o.x, z: -o.y, y: lift, size: o.size, color: o.color, held: !!o.held };
}

// Tư thế robot: vị trí, góc quay, trạng thái các bộ phận
export function robotPose(r) {
  return {
    x: r.x, z: -r.y, yaw: headingToYaw(r.heading),
    penDown: !!r.penDown, penColor: r.penColor || '#1F2430',
    led: r.led || null, armPos: r.armPos || 0, clawPos: r.clawPos || 0,
    bumped: !!r.lastBlocked,
  };
}

export const CAMERA_MODES = ['orbit', 'top', 'chase', 'eye', 'close'];
export const fieldSpan = (field) => Math.max(field.width, field.height, 60);

// Góc nhìn nghiêng mặc định: nhìn từ phía nam hơi lệch đông, cao khoảng 50°
export function orbitView(field) {
  const span = fieldSpan(field);
  const cx = field.width / 2, cz = -field.height / 2;
  const dist = span * 1.2, el = 50 * DEG, az = 18 * DEG;
  const horiz = dist * Math.cos(el);
  return { pos: [cx + horiz * Math.sin(az), dist * Math.sin(el), cz + horiz * Math.cos(az)], target: [cx, 0, cz], fov: 45 };
}

// Từ trên xuống: đủ thấy cả sân (camera góc 45°)
export function topView(field, aspect = 1) {
  const cx = field.width / 2, cz = -field.height / 2;
  const half = Math.max(field.height / 2, field.width / 2 / Math.max(0.3, aspect)) * 1.08 + 10;
  const h = half / Math.tan(22.5 * DEG);
  // lệch rất nhỏ về phía nam để camera biết đâu là "phía trên" (bắc ở phía trên màn hình như sân 2D)
  return { pos: [cx, h, cz + 0.01], target: [cx, 0, cz], fov: 45 };
}

// Theo sau robot: đứng sau lưng và cao hơn robot
export function chaseView(r, dist = 48) {
  const f = forwardXZ(r.heading);
  const x = r.x, z = -r.y;
  return { pos: [x - f.x * dist, dist * 0.62, z - f.z * dist], target: [x + f.x * 18, 4, z + f.z * 18], fov: 50 };
}

// Mắt robot: đặt ở chỗ cảm biến khoảng cách, nhìn thẳng phía trước
export function eyeView(r) {
  const f = forwardXZ(r.heading);
  const x = r.x, z = -r.y;
  return { pos: [x + f.x * 10.5, 7.5, z + f.z * 10.5], target: [x + f.x * 120, 5, z + f.z * 120], fov: 72 };
}

// Ngắm robot: camera ở sát robot, chếch phía trước bên phải (thấy mặt robot), nhìn vào thân robot.
// Kéo chuột để xoay quanh robot; robot chạy thì camera đi theo (giữ nguyên góc nhìn).
export const CLOSE_TARGET_Y = 5;
export function closeView(r, dist = 46) {
  const f = forwardXZ(r.heading);
  const right = { x: -f.z, z: f.x };
  const a = 38 * DEG, horiz = dist * Math.cos(25 * DEG);
  const dx = f.x * Math.cos(a) + right.x * Math.sin(a), dz = f.z * Math.cos(a) + right.z * Math.sin(a);
  const x = r.x, z = -r.y;
  return { pos: [x + dx * horiz, CLOSE_TARGET_Y + dist * Math.sin(25 * DEG), z + dz * horiz], target: [x, CLOSE_TARGET_Y, z], fov: 42 };
}

export function cameraView(mode, field, robot, opts = {}) {
  if (mode === 'top') return topView(field, opts.aspect);
  if (mode === 'chase' && robot) return chaseView(robot, opts.chaseDist);
  if (mode === 'eye' && robot) return eyeView(robot);
  if (mode === 'close' && robot) return closeView(robot, opts.closeDist);
  return orbitView(field);
}
