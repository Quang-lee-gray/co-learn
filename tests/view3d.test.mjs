// Góc nhìn 3D: dựng cảnh từ sân robot / sân khấu (không cần WebGL) — toạ độ, hướng, tường, vật thể, các góc quay,
// thứ tự lớp của nhân vật trên sân khấu 3D.
import { test, eq, ok, near, run } from './lib/assert.mjs';
import {
  toXZ, headingToYaw, forwardXZ, fieldSolids, objectPose, robotPose, cameraView, orbitView, topView, chaseView, eyeView,
  WALL_H, BOX_H, BORDER_T, LIFT_H,
} from '../src/view3d/scene.js';
import {
  spriteCards, stageCamera, focusCamera, faceYaw, stageToGround, groundToStage, projectPoint, FRAME_POINTS, FRAME_FILL,
  LAYER_DZ, DEPTH_K, PLAY_DEPTH, STAGE_W, STAGE_H,
} from '../src/view3d/stageScene.js';
import { inflateMask, inflateGrid, squaredDistance } from '../src/view3d/inflate.js';
import { closeView, CLOSE_TARGET_Y } from '../src/view3d/scene.js';
import { fieldToWorld, worldToField, arenaCamera, TOWER_TOP } from '../src/view3d/arenaScene.js';
import { TOWER_POS } from '../src/arena/units.js';

// lưới alpha của một hình cho bởi hàm inside(x, y) (toạ độ ảnh), lấy mẫu 4 × 4 điểm mỗi đỉnh như ảnh có khử răng cưa
function maskOf(cos, inside, cells = 48) {
  const g = inflateGrid(cos, cells);
  const a = new Float32Array((g.nx + 1) * (g.ny + 1));
  for (let j = 0; j <= g.ny; j++) {
    for (let i = 0; i <= g.nx; i++) {
      let n = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          if (inside(g.x0 + (i + (sx + 0.5) / 4 - 0.5) * g.step, g.y0 + (j + (sy + 0.5) / 4 - 0.5) * g.step)) n++;
        }
      }
      a[j * (g.nx + 1) + i] = n / 16;
    }
  }
  return { a, g };
}
const disc = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

const rot = (v, yaw) => ({ x: v.x * Math.cos(yaw) + v.z * Math.sin(yaw), z: -v.x * Math.sin(yaw) + v.z * Math.cos(yaw) });

test('toạ độ: sân (x phải, y bắc) -> 3D (X, Z = -y); hướng robot 0° = bắc, theo chiều kim đồng hồ', () => {
  eq(toXZ(30, 40), { x: 30, z: -40 });
  const f0 = forwardXZ(0), f90 = forwardXZ(90), f180 = forwardXZ(180);
  near(f0.x, 0); near(f0.z, -1);
  near(f90.x, 1); near(f90.z, 0);
  near(f180.x, 0); near(f180.z, 1);
  // mô hình robot dựng mặt trước về -Z: quay theo headingToYaw phải trùng hướng đi của mô phỏng (x += sin, y += cos)
  for (const h of [0, 37, 90, 135, 222, 300]) {
    const v = rot({ x: 0, z: -1 }, headingToYaw(h));
    const f = forwardXZ(h);
    near(v.x, f.x, 1e-9, `hướng ${h}° (x)`);
    near(v.z, f.z, 1e-9, `hướng ${h}° (z)`);
    near(f.x, Math.sin(h * Math.PI / 180), 1e-9);
    near(-f.z, Math.cos(h * Math.PI / 180), 1e-9);
  }
});

test('khối của sân: chướng ngại, tường (kể cả xiên), viền sân', () => {
  const field = {
    width: 200, height: 150, border: true,
    boxes: [{ x: 20, y: 30, w: 40, h: 10, color: '#888888' }],
    walls: [{ x1: 100, y1: 0, x2: 100, y2: 80, t: 4, color: '#4B5565' }, { x1: 0, y1: 0, x2: 30, y2: 40, t: 2, color: '#222222' }],
  };
  const s = fieldSolids(field, '#123456');
  eq(s.map((x) => x.kind), ['box', 'wall', 'wall', 'border', 'border', 'border', 'border']);
  const [box, wall, slant] = s;
  eq([box.x, box.z, box.w, box.d, box.h, box.yaw], [40, -35, 40, 10, BOX_H, 0]);
  eq([wall.x, wall.z, wall.w, wall.d, wall.h], [100, -40, 84, 4, WALL_H], 'tường dài thêm nửa bề dày mỗi đầu');
  // trục dài của khối (X cục bộ) sau khi quay phải chạy dọc theo tường (hướng bắc = -Z)
  const along = rot({ x: 1, z: 0 }, wall.yaw);
  near(along.x, 0, 1e-9); near(along.z, -1, 1e-9);
  const a2 = rot({ x: 1, z: 0 }, slant.yaw);
  near(a2.x, 0.6, 1e-9); near(a2.z, -0.8, 1e-9);
  near(slant.w, 52);
  const border = s.filter((x) => x.kind === 'border');
  ok(border.every((b) => b.color === '#123456'), 'viền màu tường');
  eq(border.map((b) => [b.x, b.z, b.w, b.d]), [[100, BORDER_T / 2, 200 + 2 * BORDER_T, BORDER_T], [100, -150 - BORDER_T / 2, 200 + 2 * BORDER_T, BORDER_T], [-BORDER_T / 2, -75, BORDER_T, 150], [200 + BORDER_T / 2, -75, BORDER_T, 150]]);
  eq(fieldSolids({ width: 100, height: 100 }).length, 0, 'sân trống');
});

test('robot và vật thể: vị trí, góc quay, bút, LED, tay gắp nhấc vật lên', () => {
  const r = { x: 50, y: 60, heading: 90, penDown: true, penColor: '#E03131', led: '#12A150', armPos: 0.25, clawPos: 1, lastBlocked: true };
  const p = robotPose(r);
  eq([p.x, p.z, p.penDown, p.penColor, p.led, p.armPos, p.clawPos, p.bumped], [50, -60, true, '#E03131', '#12A150', 0.25, 1, true]);
  near(p.yaw, -Math.PI / 2);
  eq(robotPose({ x: 0, y: 0, heading: 0 }).penColor, '#1F2430');
  const held = objectPose({ kind: 'cube', x: 10, y: 20, size: 8, color: '#f00', held: true }, r);
  eq([held.x, held.z, held.held], [10, -20, true]);
  near(held.y, 0.75 * LIFT_H, 1e-9, 'tay gắp nâng lên 3/4');
  eq(objectPose({ kind: 'ball', x: 1, y: 2, size: 6, color: '#00f' }, r).y, 0, 'vật nằm trên sân');
});

test('góc quay camera: nghiêng nhìn vào giữa sân, từ trên thấy cả sân, theo sau robot, mắt robot', () => {
  const field = { width: 200, height: 160 };
  const o = orbitView(field);
  eq(o.target, [100, 0, -80]);
  ok(o.pos[1] > 100 && o.pos[2] > -80, 'nhìn từ phía nam, trên cao');
  const t = topView(field, 16 / 9);
  eq([t.pos[0], t.target], [100, [100, 0, -80]]);
  // góc nhìn 45°: nửa chiều cao khung thấy được ở mặt sân >= nửa chiều cao sân
  ok(t.pos[1] * Math.tan(22.5 * Math.PI / 180) >= 80, 'thấy hết chiều dọc');
  const narrow = topView(field, 0.6);
  ok(narrow.pos[1] * Math.tan(22.5 * Math.PI / 180) * 0.6 >= 100, 'khung hẹp: vẫn thấy hết chiều ngang');
  const r = { x: 50, y: 50, heading: 0 };
  const c = chaseView(r, 40);
  ok(c.pos[2] > -50 && c.pos[1] > 10, 'theo sau: đứng phía nam (sau lưng) robot đang nhìn về bắc, cao hơn robot');
  ok(c.target[2] < -50, 'nhìn về phía trước robot');
  const e = eyeView({ x: 50, y: 50, heading: 90 });
  ok(e.pos[0] > 50 && e.target[0] > e.pos[0] && Math.abs(e.pos[2] + 50) < 1e-9, 'mắt robot nhìn về phía đông');
  eq(cameraView('top', field, r, { aspect: 1 }).target, [100, 0, -80]);
  eq(cameraView('lạ', field, r), orbitView(field), 'góc lạ: về góc nghiêng');
  eq(cameraView('chase', field, null), orbitView(field), 'chưa có robot');
});

test('sân khấu 3D (thế giới mặt đất): x trái / phải, y trước / sau; nhân vật đứng trên mặt đất; lớp trên nhích về phía người xem; xoay / lật, tâm xoay', () => {
  // toạ độ sân khấu <-> mặt đất: y tăng -> lùi ra xa (Z âm), đổi qua lại không sai lệch
  eq(stageToGround(100, 80), { x: 100, z: -80 * DEPTH_K });
  const back = groundToStage(-30, 50);
  near(back.x, -30); near(back.y, -50 / DEPTH_K);
  eq(PLAY_DEPTH, STAGE_H * DEPTH_K);
  const cos = { a: { w: 100, h: 80 }, b: { w: 60, h: 60, cx: 10, cy: 50 } };
  const sprites = [
    { id: 'top', visible: true, layer: 3, x: 10, y: 20, size: 50, dir: 180, rotation: 'all', c: 'a' },
    { id: 'hidden', visible: false, layer: 1, x: 0, y: 0, size: 100, dir: 90, rotation: 'all', c: 'a' },
    { id: 'low', visible: true, layer: 0, x: -50, y: 0, size: 200, dir: -90, rotation: 'left-right', c: 'b' },
    { id: 'mid', visible: true, layer: 2, x: 0, y: 0, size: 100, dir: 45, rotation: 'none', c: 'a' },
  ];
  const cards = spriteCards(sprites, (sp) => cos[sp.c]);
  eq(cards.map((c) => c.id), ['low', 'mid', 'top'], 'theo lớp, bỏ nhân vật ẩn');
  const [low, mid, top] = cards;
  eq([mid.x, mid.z], [0, LAYER_DZ], 'cùng chỗ: lớp trên đứng nhích về phía người xem');
  ok(mid.z > low.z, 'lớp trên gần người xem hơn');
  near(top.z, -20 * DEPTH_K + 2 * LAYER_DZ, 1e-9, 'y = 20: lùi ra xa');
  // chân chạm đất: mép dưới của hình (khi chưa xoay) ở độ cao 0
  near(mid.up + mid.oy - mid.h / 2, 0, 1e-9, 'mép dưới chạm đất');
  near(low.up + low.oy - low.h / 2, 0, 1e-9, 'tâm xoay lệch: mép dưới vẫn chạm đất');
  eq([top.w, top.h, top.ox, top.oy, top.flip], [50, 40, 0, 0, false], 'cỡ 50%: tấm bìa nhỏ một nửa');
  near(top.rot, -Math.PI / 2, 1e-9, 'hướng 180 (xuống dưới): quay -90° quanh trục z');
  eq([mid.rot, mid.flip], [0, false], 'không xoay');
  eq([low.w, low.h, low.flip, low.rot], [120, 120, true, 0], 'trái-phải: lật ngang khi quay sang trái');
  // tâm xoay (10, 50) trên ảnh 60 × 60, phóng 200%: tâm tấm bìa lệch (20 × 2, (50 - 30) × 2) so với tâm xoay
  eq([low.ox, low.oy], [40, 40]);
  // quay mặt về camera: camera ở phía trước (Z dương) -> không quay; ở bên phải -> quay 90°
  near(faceYaw(0, 0, 0, 500), 0, 1e-9);
  near(faceYaw(0, 0, 500, 0), Math.PI / 2, 1e-9);
});

test('sân khấu 3D: mọi góc quay thấy hết khoảng sân (cả nhân vật đứng ở 4 góc), vừa khít, với mọi tỉ lệ khung', () => {
  for (const aspect of [4 / 3, 16 / 9, 1, 0.75]) {
    for (const mode of ['front', 'side', 'top']) {
      const v = stageCamera(mode, aspect);
      const pr = FRAME_POINTS.map((p) => projectPoint(v, aspect, p));
      ok(pr.every((q) => q.depth > 0 && Math.abs(q.x) <= FRAME_FILL + 1e-6 && Math.abs(q.y) <= FRAME_FILL + 1e-6), `thấy hết sân: ${mode} ${aspect.toFixed(2)}`);
      const most = Math.max(...pr.map((q) => Math.max(Math.abs(q.x), Math.abs(q.y))));
      ok(most > FRAME_FILL - 0.02, `không quá xa: ${mode} ${aspect.toFixed(2)} ${most.toFixed(3)}`);
    }
  }
  const front = stageCamera('front');
  ok(front.pos[0] === 0 && front.pos[2] > 0 && front.pos[1] > 0, 'phía trước: chính giữa, trước mặt, cao hơn mặt đất');
  const side = stageCamera('side');
  ok(side.pos[0] > 100 && side.pos[2] > 0, 'nghiêng: lệch sang phải');
  const top = stageCamera('top');
  ok(top.pos[1] > 300 && top.pos[1] > front.pos[1], 'từ trên: cao hơn');
});

test('nhân vật 3D: biến đổi khoảng cách đúng', () => {
  // lưới 7 × 5, ô đích ở giữa: khoảng cách bình phương tới ô giữa
  const w = 7, h = 5, t = new Uint8Array(w * h);
  t[2 * w + 3] = 1;
  const d = squaredDistance(t, w, h);
  eq([d[2 * w + 3], d[2 * w + 4], d[0], d[4 * w + 6]], [0, 1, 13, 13]);
});

test('nhân vật 3D: hình tròn phồng thành khối — giữa dày nhất, mép mỏng, hai mặt khép kín ở mép, đối xứng trước / sau', () => {
  const cos = { w: 100, h: 100, cx: 50, cy: 50 };
  const { a, g } = maskOf(cos, disc(50, 50, 40));
  const m = inflateMask(a, g, cos);
  ok(m && m.triangles > 1000, 'có tam giác: ' + (m && m.triangles));
  const nv = m.positions.length / 6;
  let maxZ = 0, centerZ = 0, rimMax = 0, sym = true, bad = 0;
  for (let k = 0; k < nv; k++) {
    const x = m.positions[k * 3], y = m.positions[k * 3 + 1], z = m.positions[k * 3 + 2];
    const zb = m.positions[(nv + k) * 3 + 2];
    if (Math.abs(z + zb) > 1e-5 || m.positions[(nv + k) * 3] !== x) sym = false;
    if (![x, y, z].every(Number.isFinite)) bad++;
    maxZ = Math.max(maxZ, z);
    const r = Math.hypot(x, y);
    if (r < 3) centerZ = Math.max(centerZ, z);
    // ngoài mép hình (bán kính 40): mặt trước không nhô lên (hai mặt gặp nhau ở mép, không hở)
    if (r > 41.5) rimMax = Math.max(rimMax, z);
  }
  ok(sym && bad === 0, 'mặt sau đối xứng mặt trước, không có số lỗi');
  near(maxZ, m.halfDepth, 1e-4, 'độ dày lớn nhất');
  ok(centerZ > 0.9 * m.halfDepth, 'giữa hình dày nhất: ' + centerZ);
  ok(m.halfDepth > 10 && m.halfDepth < 20, 'độ phồng vừa phải so với bán kính 40: ' + m.halfDepth);
  ok(rimMax <= 0.6, 'ngoài mép không nhô lên: ' + rimMax);
  // pháp tuyến: mặt trước hướng về người xem, mặt sau hướng ra sau; giữa hình nhìn thẳng ra trước; độ dài 1
  let nBad = 0, nCenter = 0;
  for (let k = 0; k < nv; k++) {
    const f = [m.normals[k * 3], m.normals[k * 3 + 1], m.normals[k * 3 + 2]];
    const b = [m.normals[(nv + k) * 3], m.normals[(nv + k) * 3 + 1], m.normals[(nv + k) * 3 + 2]];
    if (!(f[2] > 0 && b[2] < 0) || Math.abs(Math.hypot(...f) - 1) > 1e-4) nBad++;
    if (Math.hypot(m.positions[k * 3], m.positions[k * 3 + 1]) < 3) nCenter = Math.max(nCenter, 1 - f[2]);
  }
  eq(nBad, 0, 'hướng pháp tuyến');
  ok(nCenter < 0.02, 'giữa hình: pháp tuyến nhìn thẳng ra trước');
  // mặt trước: mọi tam giác ngược chiều kim đồng hồ khi nhìn từ phía người xem (+z); mặt sau thì ngược lại
  const nt = m.indices.length / 3;
  let wrong = 0;
  for (let t = 0; t < nt; t++) {
    const P = (i) => [m.positions[i * 3], m.positions[i * 3 + 1]];
    const p0 = P(m.indices[t * 3]), p1 = P(m.indices[t * 3 + 1]), p2 = P(m.indices[t * 3 + 2]);
    const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
    if ((t < nt / 2) !== (cross > 0)) wrong++;
  }
  eq(wrong, 0, 'chiều các tam giác');
  // toạ độ ảnh: chỗ dày nhất ứng với giữa ảnh
  let best = 0, bu = 0, bv = 0;
  for (let k = 0; k < nv; k++) if (m.positions[k * 3 + 2] > best) { best = m.positions[k * 3 + 2]; bu = m.uvs[k * 2]; bv = m.uvs[k * 2 + 1]; }
  ok(Math.abs(bu - 0.5) < 0.15 && Math.abs(bv - 0.5) < 0.15, 'giữa khối ứng với giữa ảnh: ' + [bu, bv]);
  const b = m.bounds;
  ok([-b.minX, b.maxX, -b.minY, b.maxY].every((v) => v >= 36 && v <= 42), 'khung bao quanh hình tròn: ' + JSON.stringify(b));
});

test('nhân vật 3D: phần mảnh (thanh dài) mỏng hơn phần to; tâm xoay lệch; ảnh trong suốt hoàn toàn thì không dựng', () => {
  const cos = { w: 120, h: 40, cx: 0, cy: 40 };
  const bar = maskOf(cos, (x, y) => y > 16 && y < 24 && x > 5 && x < 115);
  const thick = maskOf(cos, (x, y) => y > 2 && y < 38 && x > 5 && x < 115);
  const mb = inflateMask(bar.a, bar.g, cos), mt = inflateMask(thick.a, thick.g, cos);
  ok(mb.halfDepth < mt.halfDepth * 0.5, `thanh mảnh mỏng hơn: ${mb.halfDepth} < ${mt.halfDepth}`);
  // tâm xoay ở góc dưới trái: mọi đỉnh của hình nằm bên phải và phía trên tâm
  ok(mt.bounds.minX > 0 && mt.bounds.minY > 0, 'toạ độ tính từ tâm xoay: ' + JSON.stringify(mt.bounds));
  const empty = maskOf(cos, () => false);
  eq(inflateMask(empty.a, empty.g, cos), null);
  const g = inflateGrid({ w: 480, h: 360 });
  ok(g.nx <= 100 && g.ny <= 80 && g.step === 5, 'ảnh lớn: lưới tối đa 96 ô: ' + JSON.stringify(g));
});

test('sân khấu 3D: bề dày nhân vật nhân theo cỡ; cỡ to thì đứng cao hơn (chân vẫn chạm đất)', () => {
  const cos = { w: 100, h: 100, cx: 50, cy: 50 };
  const sprites = [
    { id: 'a', visible: true, x: 0, y: 0, layer: 1, size: 100 },
    { id: 'b', visible: true, x: 0, y: 0, layer: 2, size: 300 },
    { id: 'c', visible: true, x: 0, y: 0, layer: 3, size: 100 },
  ];
  const cards = spriteCards(sprites, () => cos, () => 12);
  eq(cards.map((c) => c.depth), [12, 36, 12], 'nửa bề dày nhân theo cỡ');
  eq(cards.map((c) => c.k), [1, 3, 1]);
  eq(cards.map((c) => c.up), [50, 150, 50], 'tâm ở giữa hình: cao bằng nửa chiều cao');
  eq(spriteCards(sprites, () => cos).map((c) => c.depth), [0, 0, 0], 'không có bề dày (tấm bìa)');
});

test('góc ngắm: ngắm robot ở sát robot, thấy mặt robot; ngắm nhân vật vừa khung, phía trước nhân vật', () => {
  for (const h of [0, 90, 200]) {
    const r = { x: 50, y: 80, heading: h };
    const v = closeView(r);
    eq(v.target, [50, CLOSE_TARGET_Y, -80]);
    const dx = v.pos[0] - 50, dz = v.pos[2] + 80;
    const dist = Math.hypot(dx, v.pos[1] - CLOSE_TARGET_Y, dz);
    ok(dist > 30 && dist < 70, 'gần robot: ' + dist);
    const f = forwardXZ(h);
    ok(dx * f.x + dz * f.z > 0, 'camera ở phía trước robot (thấy mặt) — hướng ' + h);
  }
  const fv = focusCamera([100, 20, 40], 80);
  eq(fv.target, [100, 20, 40]);
  const d = Math.hypot(fv.pos[0] - 100, fv.pos[1] - 20, fv.pos[2] - 40);
  ok(fv.pos[2] > 40 + 100 && d > 150 && d < 600, 'phía trước nhân vật, đủ gần: ' + d);
  ok(Math.hypot(...focusCamera([0, 0, 0], 300).pos) > d, 'nhân vật to thì camera lùi xa hơn');
});

test('đấu trường 3D: (9,16) là gốc, đi xa khỏi em là −Z, đổi qua lại không lệch', () => {
  eq(fieldToWorld(9, 16), { x: 0, z: 0 });
  const a = fieldToWorld(9, 30), b = fieldToWorld(9, 2);
  ok(a.z < 0 && b.z > 0);
  for (const [x, y] of [[0, 0], [18, 32], [3.5, 6], [14.2, 21.7]]) {
    const w = fieldToWorld(x, y), f = worldToField(w.x, w.z);
    near(f.x, x); near(f.y, y);
  }
});

test('đấu trường 3D: camera nhìn thấy cả 4 góc sân và 6 tháp với aspect 0,45 / 1 / 1,78 / 2,2', () => {
  for (const aspect of [0.45, 1, 1.78, 2.2]) {
    const v = arenaCamera(aspect);
    const pts = [[0, 0], [18, 0], [0, 32], [18, 32]].map(([x, y]) => { const w = fieldToWorld(x, y); return [w.x, 0, w.z]; });
    for (const side of [0, 1]) {
      for (const t of TOWER_POS) {
        const w = fieldToWorld(t.x, side ? 32 - t.y : t.y);
        pts.push([w.x, TOWER_TOP[t.key === 'castle' ? 'castle' : 'guard'], w.z]);
      }
    }
    for (const p of pts) {
      const q = projectPoint(v, aspect, p);
      ok(q.depth > 0 && Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1, `aspect ${aspect}: điểm ${p} ra ngoài khung (${q.x.toFixed(2)}, ${q.y.toFixed(2)})`);
    }
  }
});

run('Góc nhìn 3D: dựng cảnh');
