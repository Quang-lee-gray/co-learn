// Biến hình trang phục 2D thành nhân vật 3D "phồng" (như con thú bông dẹt): mặt trước là ảnh trang phục, mặt sau là
// ảnh soi gương, mép bo tròn. Dùng cho mọi nhân vật — có sẵn, tự vẽ, ảnh tải lên — vì chỉ cần độ trong suốt của ảnh.
// Không phụ thuộc WebGL: đầu vào là lưới độ trong suốt (alpha 0..1) lấy mẫu từ ảnh, đầu ra là mảng đỉnh / tam giác
// (trình vẽ 3D dựng BufferGeometry từ đó; kiểm thử chạy thẳng trên Node).
//
// Cách làm: tính khoảng cách từ mỗi điểm bên trong hình tới mép (biến đổi khoảng cách Euclid), rồi nâng mặt trước lên
// theo khoảng cách đó (mép thấp, giữa cao — cung hình sin), mặt sau hạ xuống đối xứng. Hai mặt gặp nhau đúng ở mép
// hình: ra ngoài mép, độ cao được kéo dài tuyến tính sang số âm nên mặt trước và mặt sau cắt nhau tại mép (không hở),
// phần thừa ngoài mép là vùng trong suốt của ảnh và bị bỏ khi vẽ (alphaTest).

const INF = 1e20;

// biến đổi khoảng cách bình phương 1 chiều (Felzenszwalb & Huttenlocher)
function dt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

// khoảng cách bình phương (đơn vị ô lưới) từ mỗi ô tới ô "đích" gần nhất (target[i] = true)
export function squaredDistance(target, w, h) {
  const out = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = target[i] ? 0 : INF;
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = out[y * w + x];
    dt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = out[row + x];
    dt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) out[row + x] = d[x];
  }
  return out;
}

export const DEPTH_RATIO = 0.6;   // độ phồng: chiều dày mỗi mặt / bán kính vùng bo mép
export const CAP_RATIO = 0.35;    // bán kính bo mép tối đa / cạnh ngắn của hình (hình to không phồng như quả bóng)

// làm mịn lưới giá trị bằng bộ lọc 3 × 3 (1-2-1), giữ nguyên kích thước (mép lưới lấy lại giá trị ở mép)
function smooth3(src, W, H) {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    const row = j * W;
    for (let i = 0; i < W; i++) {
      const l = i > 0 ? i - 1 : i, r = i < W - 1 ? i + 1 : i;
      tmp[row + i] = (src[row + l] + 2 * src[row + i] + src[row + r]) / 4;
    }
  }
  for (let j = 0; j < H; j++) {
    const u = (j > 0 ? j - 1 : j) * W, d = (j < H - 1 ? j + 1 : j) * W, row = j * W;
    for (let i = 0; i < W; i++) out[row + i] = (tmp[u + i] + 2 * tmp[row + i] + tmp[d + i]) / 4;
  }
  return out;
}

// Dựng khối 3D từ lưới alpha.
//   alpha: Float32Array (nx + 1) * (ny + 1) — độ trong suốt tại các đỉnh lưới, hàng trên cùng trước (y ảnh hướng xuống)
//   grid:  { nx, ny, x0, y0, step } — đỉnh (i, j) nằm ở điểm (x0 + i * step, y0 + j * step) của ảnh (đơn vị trang phục)
//   cos:   { w, h, cx, cy } — kích thước ảnh trang phục và tâm xoay (đơn vị điểm ảnh sân khấu)
// Trả về null nếu ảnh trong suốt hoàn toàn; ngược lại:
//   { positions, normals, uvs, indices, halfDepth, triangles, bounds } — toạ độ so với tâm xoay (x sang phải, y hướng lên,
//   z về phía người xem), mặt trước và mặt sau dùng chung toạ độ ảnh (mặt sau là ảnh soi gương, như hình in hai mặt).
export function inflateMask(alpha, grid, cos, opts = {}) {
  const { nx, ny, x0, y0, step } = grid;
  const W = nx + 1, H = ny + 1, N = W * H;
  const inside = new Uint8Array(N), outside = new Uint8Array(N);
  let count = 0, minI = W, maxI = -1, minJ = H, maxJ = -1;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const v = j * W + i;
      if (alpha[v] >= 0.5) {
        inside[v] = 1;
        count++;
        if (i < minI) minI = i;
        if (i > maxI) maxI = i;
        if (j < minJ) minJ = j;
        if (j > maxJ) maxJ = j;
      } else outside[v] = 1;
    }
  }
  if (!count) return null;
  // khoảng cách có dấu tới mép (ô lưới): dương bên trong, âm bên ngoài; mép nằm giữa hai đỉnh khác phía
  const dIn = squaredDistance(outside, W, H);
  const dOut = squaredDistance(inside, W, H);
  const s = new Float32Array(N);
  for (let v = 0; v < N; v++) s[v] = inside[v] ? Math.sqrt(dIn[v]) - 0.5 : -(Math.sqrt(dOut[v]) - 0.5);
  // chỉnh mịn ở sát mép theo độ trong suốt (mép nằm ở chỗ alpha = 0,5) — mép tròn trơn thay vì răng cưa theo lưới
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const v = j * W + i;
      const av = alpha[v];
      const nb = [i > 0 ? v - 1 : -1, i < W - 1 ? v + 1 : -1, j > 0 ? v - W : -1, j < H - 1 ? v + W : -1];
      for (const u of nb) {
        if (u < 0 || inside[u] === inside[v]) continue;
        const au = alpha[u];
        const den = Math.abs(av - au) || 1;
        if (inside[v]) s[v] = Math.min(s[v], Math.max(0.02, (av - 0.5) / den));
        else s[v] = Math.max(s[v], -Math.max(0.02, (0.5 - av) / den));
      }
    }
  }
  let maxS = 0;
  for (let v = 0; v < N; v++) if (inside[v] && s[v] > maxS) maxS = s[v];
  // bán kính vùng bo mép (ô): bằng độ dày phần to nhất của hình, nhưng không quá CAP_RATIO cạnh ngắn của hình
  const shortSide = Math.max(1, Math.min(maxI - minI, maxJ - minJ));
  const depthRatio = opts.depthRatio === undefined ? DEPTH_RATIO : opts.depthRatio;
  const dc = Math.max(1.5, Math.min(maxS, (opts.capRatio === undefined ? CAP_RATIO : opts.capRatio) * shortSide));
  const peak = depthRatio * dc * step;
  const kk = Math.PI / 2 / dc;
  const height = (d) => (d >= dc ? peak : d >= 0 ? peak * Math.sin(d * kk) : peak * kk * Math.max(d, -4));
  // độ cao: làm mịn 2 lượt (mép và ánh sáng trơn, không lộ ô lưới); hai mặt vẫn gặp nhau ở mép vì gần mép độ cao
  // gần như tuyến tính (làm mịn hàm tuyến tính không đổi chỗ nó cắt 0)
  const raw = new Float32Array(N);
  for (let v = 0; v < N; v++) raw[v] = height(s[v]);
  const hgt = smooth3(smooth3(raw, W, H), W, H);
  let halfDepth = 0;
  for (let v = 0; v < N; v++) if (inside[v] && hgt[v] > halfDepth) halfDepth = hgt[v];
  // ô nào có đỉnh bên trong hình hoặc sát mép (thêm một vòng ô) thì dựng (mặt trước + mặt sau): khối luôn phủ kín phần
  // không trong suốt của ảnh, nên đường viền nhân vật lấy đúng theo ảnh gốc (mịn như ảnh), không theo ô lưới
  const near = new Uint8Array(N);
  for (let v = 0; v < N; v++) near[v] = s[v] > -1.25 ? 1 : 0;
  const remap = new Int32Array(N).fill(-1);
  const used = [];
  const tri = [];
  const vid = (v) => {
    if (remap[v] < 0) { remap[v] = used.length; used.push(v); }
    return remap[v];
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      if (!(near[a] || near[b] || near[c] || near[d])) continue;
      const A = vid(a), B = vid(b), C = vid(c), D = vid(d);
      // a trên trái, b trên phải, c dưới trái, d dưới phải; chia theo đường chéo ít chênh lệch hơn
      if (Math.abs(s[a] - s[d]) <= Math.abs(s[b] - s[c])) tri.push(A, C, D, A, D, B);
      else tri.push(A, C, B, B, C, D);
    }
  }
  const nv = used.length;
  const positions = new Float32Array(nv * 2 * 3);
  const normals = new Float32Array(nv * 2 * 3);
  const uvs = new Float32Array(nv * 2 * 2);
  for (let k = 0; k < nv; k++) {
    const v = used[k];
    const i = v % W, j = (v - i) / W;
    const px = x0 + i * step, py = y0 + j * step;
    const X = px - cos.cx, Y = cos.cy - py, Z = hgt[v];
    positions.set([X, Y, Z], k * 3);
    positions.set([X, Y, -Z], (nv + k) * 3);
    // pháp tuyến theo độ dốc của mặt (sai phân trung tâm; trục y của khối hướng lên = ngược chiều hàng của lưới)
    const hx = (hgt[i < W - 1 ? v + 1 : v] - hgt[i > 0 ? v - 1 : v]) / (2 * step);
    const hy = -(hgt[j < H - 1 ? v + W : v] - hgt[j > 0 ? v - W : v]) / (2 * step);
    const len = Math.hypot(hx, hy, 1);
    normals.set([-hx / len, -hy / len, 1 / len], k * 3);
    normals.set([-hx / len, -hy / len, -1 / len], (nv + k) * 3);
    const u = px / cos.w, t = 1 - py / cos.h;
    uvs.set([u, t], k * 2);
    uvs.set([u, t], (nv + k) * 2);
  }
  // mặt trước: tam giác ngược chiều kim đồng hồ khi nhìn từ phía +z; mặt sau: đảo chiều, dùng đỉnh của mặt sau
  const nt = tri.length / 3;
  const indices = new Uint32Array(tri.length * 2);
  indices.set(tri, 0);
  for (let t = 0; t < nt; t++) {
    indices[tri.length + t * 3] = tri[t * 3] + nv;
    indices[tri.length + t * 3 + 1] = tri[t * 3 + 2] + nv;
    indices[tri.length + t * 3 + 2] = tri[t * 3 + 1] + nv;
  }
  return {
    positions, normals, uvs, indices, halfDepth, triangles: nt * 2,
    bounds: { minX: x0 + minI * step - cos.cx, maxX: x0 + maxI * step - cos.cx, minY: cos.cy - (y0 + maxJ * step), maxY: cos.cy - (y0 + minJ * step) },
  };
}

// Lưới lấy mẫu cho một trang phục: ô vuông, cạnh dài của ảnh chia thành `cells` ô (24..96 ô tuỳ cỡ ảnh), thêm 2 ô
// trống quanh ảnh để mép hình luôn khép kín.
export function inflateGrid(cos, cells) {
  const n = cells || Math.max(24, Math.min(96, Math.round(Math.max(cos.w, cos.h) / 1.5)));
  const step = Math.max(cos.w, cos.h, 1) / n;
  const pad = 2;
  return { nx: Math.ceil(cos.w / step) + 2 * pad, ny: Math.ceil(cos.h / step) + 2 * pad, x0: -pad * step, y0: -pad * step, step, pad };
}
