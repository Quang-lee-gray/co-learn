// Hàm hình học dùng cho mô phỏng. Hệ tọa độ: cm, gốc ở góc dưới bên trái,
// trục x sang phải, trục y lên trên. Hướng: 0° = lên trên (Bắc), tăng theo chiều kim đồng hồ.

const DEG = Math.PI / 180;

// sin/cos theo độ, trả về giá trị chính xác cho bội số của 90°.
export function sinDeg(a) {
  const n = ((a % 360) + 360) % 360;
  if (n === 0 || n === 180) return 0;
  if (n === 90) return 1;
  if (n === 270) return -1;
  return Math.sin(n * DEG);
}
export function cosDeg(a) {
  const n = ((a % 360) + 360) % 360;
  if (n === 90 || n === 270) return 0;
  if (n === 0) return 1;
  if (n === 180) return -1;
  return Math.cos(n * DEG);
}

// Chuẩn hóa góc về [0, 360)
export function normAngle(a) {
  let r = a % 360;
  if (r < 0) r += 360;
  if (r >= 360 - 1e-9) r = 0;
  return Math.abs(r) < 1e-9 ? 0 : r;
}

// Góc quay ngắn nhất từ a đến b, trong (-180, 180]
export function angleDiff(a, b) {
  let d = normAngle(b) - normAngle(a);
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

// Khoảng cách từ điểm (px,py) tới đoạn thẳng (ax,ay)-(bx,by)
export function distPointSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const cx = ax + t * dx - px, cy = ay + t * dy - py;
  return Math.sqrt(cx * cx + cy * cy);
}

// Khoảng cách từ điểm tới hình chữ nhật trục (0 nếu ở trong)
export function distPointBox(px, py, b) {
  const cx = Math.max(b.x, Math.min(px, b.x + b.w));
  const cy = Math.max(b.y, Math.min(py, b.y + b.h));
  const dx = px - cx, dy = py - cy;
  return Math.sqrt(dx * dx + dy * dy);
}

export function pointInBox(px, py, b) {
  return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
}

export function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Tia (ox,oy) theo hướng (dx,dy) cắt đoạn thẳng -> t (khoảng cách theo đơn vị của d) hoặc Infinity
export function raySegment(ox, oy, dx, dy, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-12) return Infinity;
  const t = ((ax - ox) * ey - (ay - oy) * ex) / den;
  const u = ((ax - ox) * dy - (ay - oy) * dx) / den;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return Infinity;
}

// Tia cắt hình tròn
export function rayCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx, fy = oy - cy;
  const b = fx * dx + fy * dy;
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const s = Math.sqrt(disc);
  const t1 = -b - s;
  if (t1 >= 0) return t1;
  const t2 = -b + s;
  return t2 >= 0 && c < 0 ? 0 : Infinity;
}

// Tia cắt hình chữ nhật trục (từ bên ngoài). Trả về khoảng cách tới mặt gần nhất.
export function rayBox(ox, oy, dx, dy, b) {
  let tmin = -Infinity, tmax = Infinity;
  if (Math.abs(dx) < 1e-12) { if (ox < b.x || ox > b.x + b.w) return Infinity; }
  else {
    let t1 = (b.x - ox) / dx, t2 = (b.x + b.w - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
  }
  if (Math.abs(dy) < 1e-12) { if (oy < b.y || oy > b.y + b.h) return Infinity; }
  else {
    let t1 = (b.y - oy) / dy, t2 = (b.y + b.h - oy) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
  }
  if (tmax < Math.max(0, tmin)) return Infinity;
  return tmin >= 0 ? tmin : 0;
}

// Tia đi từ bên trong hình chữ nhật [0,W]x[0,H] -> khoảng cách tới biên
export function rayInsideRect(ox, oy, dx, dy, W, H) {
  let t = Infinity;
  if (dx > 1e-12) t = Math.min(t, (W - ox) / dx);
  else if (dx < -1e-12) t = Math.min(t, -ox / dx);
  if (dy > 1e-12) t = Math.min(t, (H - oy) / dy);
  else if (dy < -1e-12) t = Math.min(t, -oy / dy);
  return Math.max(0, t);
}

export function round1(v) { return Math.round(v * 10) / 10; }
