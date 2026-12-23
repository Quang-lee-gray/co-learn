// Nhân vật Qung dựng 3D thật (bản 2.16) — thay tấm ảnh "phồng" khi nhân vật đang mặc trang phục của Qung: đầu tròn, tóc
// đen mái lởm chởm, mắt to có đốm sáng, lông mày, má hồng, miệng cười, tai; áo thun tối màu có chấm xanh Cố Learn, tay,
// quần jean, giày trắng. Tô bóng kiểu hoạt hình (cel shading) + viền mực đen (vỏ ngược đẩy theo pháp tuyến) như phim hoạt hình.
// Toạ độ theo đơn vị trang phục 2D (84 × 96): tâm ở giữa hình, chân chạm y = -48 — đặt vào sân khấu y như tấm ảnh cũ.
// Trang phục 1: chân trái bước trước; trang phục 2: chân phải bước trước, vẫy tay, mắt cười (đổi qua lại là thành bước đi).
import {
  Group, Mesh, MeshToonMaterial, MeshBasicMaterial, SphereGeometry, CapsuleGeometry, CylinderGeometry, ConeGeometry,
  TorusGeometry, CircleGeometry, BoxGeometry, BackSide, DoubleSide, Box3,
} from 'three';

const INK = '#26324A';
const C = { skin: '#F6CFA8', hair: '#17181C', shirt: '#263244', jeans: '#3B4A63', shoe: '#F8FAFC', green: '#34D399', blush: '#FF8FAB', white: '#FFFFFF', collar: '#475569' };
export const MASCOT_LIB = 'quang';
export const MASCOT_HALF_DEPTH = 13;

const geo = {
  ball: new SphereGeometry(1, 24, 16),
  cap: new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
  limb: new CapsuleGeometry(1, 1, 6, 12),
  cyl: new CylinderGeometry(1, 1, 1, 14),
  cone: new ConeGeometry(1, 1, 8),
  smile: new TorusGeometry(1, 0.22, 6, 16, Math.PI),
  half: new CircleGeometry(1, 16, Math.PI, Math.PI),
  box: new BoxGeometry(1, 1, 1),
};

// viền mực: cùng hình, mặt trong, đẩy ra theo pháp tuyến (độ dày đều)
function inkMaterial(px) {
  const m = new MeshBasicMaterial({ color: INK, side: BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normal * ${px.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'ink' + px.toFixed(4);   // mỗi độ dày một chương trình đổ bóng riêng
  return m;
}

export function buildMascot(gradientMap) {
  const mats = {};
  const toon = (c) => (mats[c] || (mats[c] = new MeshToonMaterial({ color: c, gradientMap })));
  const flat = (c) => (mats['f' + c] || (mats['f' + c] = new MeshBasicMaterial({ color: c, side: DoubleSide })));
  // viền mực dày đều ~0,9 đơn vị: độ đẩy tính trước khi phóng to nên chia cho cỡ của từng bộ phận
  const inks = new Map();
  const inkFor = (scale) => {
    const t = +(0.9 / ((scale[0] + scale[1] + scale[2]) / 3)).toFixed(4);
    if (!inks.has(t)) inks.set(t, inkMaterial(t));
    return inks.get(t);
  };
  const root = new Group();
  const meshes = [];
  // mesh có màu (đổ bóng) + viền mực (nếu outline)
  const part = (parent, g, mat, pos, scale, { rot = [0, 0, 0], outline = true, shadow = true } = {}) => {
    const m = new Mesh(g, mat);
    m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot);
    m.castShadow = shadow;
    parent.add(m);
    meshes.push(m);
    if (outline) {
      const o = new Mesh(g, inkFor(scale));
      o.position.copy(m.position); o.scale.copy(m.scale); o.rotation.copy(m.rotation);
      parent.add(o);
      meshes.push(o);
    }
    return m;
  };
  // ---- chân (khớp ở hông) + giày
  const legs = [-1, 1].map((sx) => {
    const hip = new Group();
    hip.position.set(sx * 6.5, -29, 0);
    part(hip, geo.limb, toon(C.jeans), [0, -6.5, 0], [4.3, 5, 4.3]);
    part(hip, geo.ball, toon(C.shoe), [0, -15.2, 2.2], [6.6, 3.6, 8]);
    root.add(hip);
    return hip;
  });
  // ---- thân áo + cổ áo + chấm xanh
  part(root, geo.limb, toon(C.shirt), [0, -19, 0], [13.5, 6, 10.5]);
  part(root, geo.smile, toon(C.collar), [0, -7.6, 3.2], [5.2, 5.2, 5.2], { rot: [Math.PI / 2 + 0.25, Math.PI, 0], outline: false, shadow: false });
  part(root, geo.ball, toon(C.green), [7, -15, 10.2], [2.6, 2.6, 1.4], { outline: false, shadow: false });
  part(root, geo.cyl, toon(C.skin), [0, -4.5, 0], [4.2, 6, 4.2], { outline: false });
  // ---- tay (khớp ở vai) + bàn tay
  const arms = [-1, 1].map((sx) => {
    const sh = new Group();
    sh.position.set(sx * 12.5, -11, 0);
    part(sh, geo.limb, toon(C.shirt), [0, -6.5, 0], [3.8, 7, 3.8]);
    part(sh, geo.ball, toon(C.skin), [0, -15, 0], [4.3, 4.3, 4.3]);
    root.add(sh);
    return sh;
  });
  // ---- đầu
  const head = new Group();
  head.position.set(0, 13, 0);
  root.add(head);
  part(head, geo.ball, toon(C.skin), [0, 0, 0], [21, 20, 19]);
  for (const sx of [-1, 1]) part(head, geo.ball, toon(C.skin), [sx * 20.5, -1, -1], [4, 5.5, 3.2]);
  // tóc: chỏm tóc trùm đầu (hơi lùi ra sau cho lộ trán) + mái lởm chởm rủ trước trán + tóc mai
  part(head, geo.cap, toon(C.hair), [0, 2, -2.2], [22.2, 21.6, 20.4], { rot: [-0.62, 0, 0] });
  for (let i = 0; i < 7; i++) {
    const x = -13.5 + i * 4.5, len = 6.5 + (i % 2) * 2.5;
    part(head, geo.cone, toon(C.hair), [x, 15.5 - len * 0.4, 13.4 - Math.abs(x) * 0.22], [3.6, len, 3], { rot: [Math.PI + 0.55, 0, x * 0.025] });
  }
  for (const sx of [-1, 1]) part(head, geo.box, toon(C.hair), [sx * 19.4, 4, 3], [3.2, 9, 7], { rot: [0, sx * 0.3, sx * -0.12] });
  // lông mày
  for (const sx of [-1, 1]) part(head, geo.box, flat(C.hair), [sx * 8.2, 7.4, 18.2], [6, 1.4, 1.2], { rot: [-0.2, 0, sx * -0.12], outline: false, shadow: false });
  // mắt mở (trang phục 1) — mắt cười ^ ^ (trang phục 2)
  const open = new Group(), happy = new Group();
  head.add(open, happy);
  for (const sx of [-1, 1]) {
    part(open, geo.ball, flat(INK), [sx * 8, -1.5, 17.4], [4, 4.7, 2.2], { outline: false, shadow: false });
    part(open, geo.ball, flat(C.white), [sx * 8 + 1.5, 0.4, 19.3], [1.5, 1.5, 0.6], { outline: false, shadow: false });
    part(open, geo.ball, flat(C.white), [sx * 8 - 1.4, -3.2, 19.2], [0.7, 0.7, 0.4], { outline: false, shadow: false });
    part(happy, geo.smile, flat(INK), [sx * 8, -2.6, 18.6], [4, 4, 4], { rot: [0, 0, 0], outline: false, shadow: false });
  }
  // má hồng, mũi, miệng cười
  for (const sx of [-1, 1]) part(head, geo.ball, flat(C.blush), [sx * 14, -7, 15.2], [3.6, 2.2, 1], { rot: [0, sx * 0.55, 0], outline: false, shadow: false });
  part(head, geo.ball, toon('#EDB58C'), [0, -5.2, 19.2], [1.4, 1.1, 1], { outline: false, shadow: false });
  part(head, geo.half, flat(C.white), [0, -9.2, 18.6], [4.6, 3.6, 1], { outline: false, shadow: false });
  part(head, geo.smile, flat(INK), [0, -9.2, 18.7], [4.6, 3.8, 3], { rot: [0, 0, Math.PI], outline: false, shadow: false });

  for (const m of meshes) m.userData.mascot = true;
  // khung bao (toạ độ của mô hình, chưa phóng) — để ngắm nhân vật / vẽ khung chọn / bong bóng lời nói
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root);
  let triangles = 0;
  for (const m of meshes) triangles += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  root.userData = { legs, arms, head, open, happy, box, meshes, triangles: Math.round(triangles), pose: -1 };
  setMascotPose(root, 0);
  return root;
}

// trang phục 0: chân trái trước, tay buông; trang phục 1: chân phải trước, tay phải vẫy, mắt cười
export function setMascotPose(model, pose) {
  const u = model.userData;
  const p = pose % 2;
  if (u.pose === p) return;
  u.pose = p;
  const [legL, legR] = u.legs, [armL, armR] = u.arms;
  legL.rotation.x = p ? 0.3 : -0.38;
  legR.rotation.x = p ? -0.38 : 0.3;
  armL.rotation.set(p ? 0.25 : -0.3, 0, -0.18);
  armR.rotation.set(p ? 0 : 0.25, 0, p ? 2.5 : 0.18);
  u.open.visible = !p;
  u.happy.visible = !!p;
}

export function setMascotId(model, id) { for (const m of model.userData.meshes) m.userData.id = id; }

// góc khớp của tư thế đứng theo trang phục (như setMascotPose)
function poseAngles(p) {
  return {
    legL: p ? 0.3 : -0.38, legR: p ? -0.38 : 0.3,
    armLx: p ? 0.25 : -0.3, armRx: p ? 0 : 0.25, armRz: p ? 2.5 : 0.18,
  };
}

// Đang di chuyển: chu kỳ bước đi thật — hai chân bước luân phiên, tay vung ngược chiều chân, đầu lắc nhẹ theo bước.
// phase: pha bước (tăng theo quãng đường đi), amt: 0 (đứng yên, theo trang phục) .. 1 (đang đi hẳn) — trộn mượt giữa hai.
export function setMascotMotion(model, pose, phase, amt) {
  const u = model.userData;
  const p = pose % 2;
  const a = poseAngles(p), k = Math.max(0, Math.min(1, amt));
  const s = Math.sin(phase);
  const mixv = (rest, walk) => rest * (1 - k) + walk * k;
  const [legL, legR] = u.legs, [armL, armR] = u.arms;
  legL.rotation.x = mixv(a.legL, s * 0.75);
  legR.rotation.x = mixv(a.legR, -s * 0.75);
  armL.rotation.set(mixv(a.armLx, -s * 0.65), 0, -0.18 - 0.06 * k);
  armR.rotation.set(mixv(a.armRx, s * 0.65), 0, mixv(a.armRz, 0.18 + 0.06 * k));
  u.head.rotation.z = Math.sin(phase) * 0.06 * k;
  u.head.rotation.x = Math.abs(Math.cos(phase)) * 0.05 * k;
  // đang đi: mắt mở (mắt cười chỉ khi đứng yên ở trang phục 2)
  u.open.visible = !(p && k < 0.5);
  u.happy.visible = !!(p && k < 0.5);
  u.pose = -1;   // tư thế đã bị đổi: lần setMascotPose sau phải đặt lại
}
