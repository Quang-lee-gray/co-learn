// Sinh nội dung sân theo thuật toán: mê cung (có hạt giống -> tất định), đường cong mượt cho line.

// PRNG nhỏ, tất định
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(s) {
  const str = String(s);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Mê cung hoàn hảo (mọi ô đều đi tới được, chỉ có 1 đường giữa 2 ô) bằng thuật toán quay lui.
// Trả về { walls, start, goal, cells } — tọa độ cm, ô (0,0) ở góc dưới bên trái.
export function generateMaze({ cols, rows, cell, wall = 2.5, seed = 1 }) {
  const rand = mulberry32(hashSeed(seed));
  const east = [], north = [], visited = [];
  for (let c = 0; c < cols; c++) {
    east.push(new Array(rows).fill(true));
    north.push(new Array(rows).fill(true));
    visited.push(new Array(rows).fill(false));
  }
  const stack = [[0, 0]];
  visited[0][0] = true;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const nbrs = [];
    if (c + 1 < cols && !visited[c + 1][r]) nbrs.push([c + 1, r, 'E']);
    if (c - 1 >= 0 && !visited[c - 1][r]) nbrs.push([c - 1, r, 'W']);
    if (r + 1 < rows && !visited[c][r + 1]) nbrs.push([c, r + 1, 'N']);
    if (r - 1 >= 0 && !visited[c][r - 1]) nbrs.push([c, r - 1, 'S']);
    if (!nbrs.length) { stack.pop(); continue; }
    const [nc, nr, dir] = nbrs[Math.floor(rand() * nbrs.length)];
    if (dir === 'E') east[c][r] = false;
    else if (dir === 'W') east[nc][nr] = false;
    else if (dir === 'N') north[c][r] = false;
    else north[nc][nr] = false;
    visited[nc][nr] = true;
    stack.push([nc, nr]);
  }
  // các đoạn tường bên trong (viền ngoài do "border" của sân đảm nhận)
  const vertical = [], horizontal = [];
  for (let c = 0; c < cols - 1; c++) for (let r = 0; r < rows; r++) if (east[c][r]) vertical.push([(c + 1) * cell, r * cell, (r + 1) * cell]);
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) if (north[c][r]) horizontal.push([(r + 1) * cell, c * cell, (c + 1) * cell]);
  const merge = (segs) => {
    segs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = [];
    for (const s of segs) {
      const last = out[out.length - 1];
      if (last && last[0] === s[0] && Math.abs(last[2] - s[1]) < 1e-9) last[2] = s[2];
      else out.push(s.slice());
    }
    return out;
  };
  const walls = [
    ...merge(vertical).map(([x, y1, y2]) => ({ x1: x, y1, x2: x, y2, t: wall })),
    ...merge(horizontal).map(([y, x1, x2]) => ({ x1, y1: y, x2, y2: y, t: wall })),
  ];
  const heading = north[0][0] ? 90 : 0; // nhìn về hướng có lối đi
  const inset = cell * 0.18;
  return {
    walls,
    start: { x: cell / 2, y: cell / 2, heading },
    goal: { x: (cols - 1) * cell + inset, y: (rows - 1) * cell + inset, w: cell - 2 * inset, h: cell - 2 * inset },
    cells: { east, north },
  };
}

// Đường cong Catmull-Rom đi qua các điểm, lấy mẫu mỗi ~step cm.
export function catmullRom(points, closed, step = 2) {
  const n = points.length;
  if (n < 3) return points.map((p) => [p[0], p[1]]);
  const get = (i) => {
    if (closed) return points[((i % n) + n) % n];
    return points[Math.max(0, Math.min(n - 1, i))];
  };
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push([points[n - 1][0], points[n - 1][1]]);
  return out;
}
