// Góc nhìn 3D của sân robot (Level 1 / Level 3). Mặt sân được vẽ lại bằng chính trình vẽ 2D (vùng màu, đường line,
// lưới, nét mẫu, nét bút) rồi dán lên mặt phẳng; tường, chướng ngại, vật thể và robot là khối 3D.
// Năm góc quay: xoay tự do (kéo chuột), từ trên xuống, theo sau robot, mắt robot, ngắm robot (camera sát robot, xoay
// trọn vòng quanh robot, robot chạy thì đi theo). Xoay tự do (bản 2.19): robot chạy thì camera trượt theo, giữ robot ở
// giữa màn hình mà vẫn giữ góc xoay / độ gần người dùng đã chọn. Chỉ vẽ lại khi có thay đổi.
import { drawRobotScreen } from '../../engine/robotScreen.js';
import {
  Scene, PerspectiveCamera, Color, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, BoxGeometry, CylinderGeometry,
  SphereGeometry, PlaneGeometry, CircleGeometry, RingGeometry, AmbientLight, DirectionalLight, Vector3, Vector2,
  Raycaster, Plane, EdgesGeometry, LineSegments, LineBasicMaterial, MOUSE, TOUCH, ConeGeometry, TorusGeometry, DoubleSide, Shape, ShapeGeometry, TubeGeometry, CapsuleGeometry, CatmullRomCurve3,
  MeshStandardMaterial, Sprite, SpriteMaterial, PMREMGenerator, RepeatWrapping, FrontSide, ExtrudeGeometry,
  MeshPhysicalMaterial, InstancedMesh, Object3D, HemisphereLight, ShadowMaterial, ACESFilmicToneMapping, PCFSoftShadowMap,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { fieldSolids, objectPose, robotPose, cameraView, fieldSpan, CAMERA_MODES, CLOSE_TARGET_Y } from '../../view3d/scene.js';
import { makeRenderer, canvasTexture, CameraRig, drawBubble, prepareOverlay, measureCanvas, gfx3d } from './common.js';

const MARGIN = 16;              // mặt bàn quanh sân (cm) — chỗ ghi số trên trục
const MAX_TEX = 2048;

function shade(hex, amt) {
  const h = (hex || '#059669').replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const out = c.map((v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const lambert = (color) => new MeshLambertMaterial({ color });

// bóng mờ dưới chân robot / vật thể (rẻ hơn bóng đổ thật, chạy được trên máy yếu)
function blobShadow(r, opacity = 0.2) {
  const m = new Mesh(new CircleGeometry(r, 28), new MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.08;
  m.renderOrder = 1;
  return m;
}

const BUMPER = '#E2E8F0', BRUSH = '#F1F5F9', PEARL = '#F3F6FB'; // tấm cản (va chạm thì đỏ), thân bút dạ, đèn LED khi tắt
// môi trường phản chiếu (phòng sáng, tạo một lần bằng PMREM — rẻ, máy yếu vẫn chạy) cho chất liệu kim loại / nhựa bóng
let ENV = null;
function envFor(renderer) {
  if (!ENV) {
    const pm = new PMREMGenerator(renderer);
    ENV = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  return ENV;
}
// ---------------------------------------------------------------- robot giáo dục (bản 2.13)
// Robot lắp ráp như bộ kit thật: khung kim loại xám than có lỗ bắt vít, 4 động cơ (màu chủ đạo), bộ não trắng có màn hình
// (đôi mắt), pin vàng nắng, 4 bánh cao su có gai + mâm vàng (quay khi xe chạy), cảm biến khoảng cách "đôi mắt" phía trước,
// 2 cảm biến màu dưới gầm, tấm cản (va chạm thì đỏ), dây cáp nối não với động cơ, bút dạ ở tâm. Mặt trước hướng về -Z.
const WHEEL_R = 3.6, HALF_TRACK = 9.2, WHEEL_Z = 5.4, WHEEL_W = 2.4;
const KIT = { frame: '#5B6573', hole: '#1A1F27', dark: '#1F2937', white: '#F8FAFC', yellow: '#FACC15', rubber: '#20262F', metal: '#CBD5E1' };

// tấm kim loại có một lỗ tròn ở giữa (lặp lại theo kích thước tấm: mỗi lỗ cách nhau 1,6 cm)
// Robot 3D kiểu VEX GO Code Base (bản 2.21): tấm nền nhựa xám có lỗ, thanh dầm hai bên, chốt màu, 2 bánh lớn + 2 động cơ,
// bi lăn phía trước, bộ não màu than (4 cổng, nút tròn có vòng đèn), LED Bumper ở mũi (phát màu theo lệnh), Eye Sensor,
// nam châm điện đỏ (khi sân có đĩa / khối). Mũi robot hướng -z.
function drawGoPlate(ctx, w) {
  ctx.fillStyle = '#C5CBD3';
  ctx.fillRect(0, 0, w, w);
  ctx.fillStyle = '#8E97A3';
  ctx.beginPath(); ctx.arc(w / 2, w / 2, w * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 0, w, 1);
}
function drawBrainTop(ctx, w, h) {
  ctx.fillStyle = '#2A2E35';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#4A505A';
  const pw = w * 0.14, ph = h * 0.1;
  for (const [px, py] of [[0.13, 0.13], [0.87, 0.13], [0.13, 0.87], [0.87, 0.87]]) ctx.fillRect(px * w - pw / 2, py * h - ph / 2, pw, ph);
  ctx.fillStyle = '#9AA2AD';
  ctx.font = `bold ${Math.round(h * 0.07)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [[0.13, 0.25, '1'], [0.87, 0.25, '2'], [0.13, 0.75, '3'], [0.87, 0.75, '4']].forEach(([x, y, t]) => ctx.fillText(t, x * w, y * h));
}

// Bản 2.21.0-beta.21: vẽ kiểu bản vẽ CAD như Xưởng lắp ráp — nhựa có lớp phủ bóng (clearcoat), lỗ xuyên thật trên tấm nền và
// thanh dầm, chốt có mũ, bóng đổ thật (mức đồ hoạ Cao / Vừa). Mức Thấp: vật liệu thường, bóng mờ dưới gầm như cũ.
function buildRobot(brand, renderer, cad = true) {
  const g = new Group();
  const parts = { wheels: [] };
  const env = envFor(renderer);
  const std = (o) => (cad && (o.metalness || 0) < 0.5 && !o.emissive && !o.map && !o.transparent
    ? new MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1.0, clearcoat: 0.5, clearcoatRoughness: 0.3, ...o })
    : new MeshStandardMaterial({ envMap: env, envMapIntensity: cad ? 1.0 : 0.55, ...o }));
  const HOLE = new MeshStandardMaterial({ color: '#23272E', roughness: 0.85, envMap: env, envMapIntensity: 0.2 });
  // hàng lỗ xuyên: ống tối hơi nhô khỏi mặt chi tiết (vẽ hàng loạt). axis 'y' = lỗ dọc, 'x' = lỗ ngang qua thành bên
  const holeRow = (pts, r, len, axis) => {
    const geo = new CylinderGeometry(r, r, len, cad ? 14 : 8);
    if (axis === 'x') geo.rotateZ(Math.PI / 2);
    const im = new InstancedMesh(geo, HOLE, pts.length);
    const o = new Object3D();
    pts.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    g.add(im);
    return im;
  };
  const tex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); return canvasTexture(cv, renderer); };
  const plateTex = tex(64, 64, drawGoPlate);
  const plate = (sx, sy) => { const t = plateTex.clone(); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(Math.max(1, Math.round(sx / 1.8)), Math.max(1, Math.round(sy / 1.8))); t.needsUpdate = true; return std({ map: t, roughness: 0.55, metalness: 0 }); };
  const M = {
    plastic: std({ color: '#C5CBD3', roughness: 0.55 }),
    beam: std({ color: '#5A626D', roughness: 0.5 }),
    dark: std({ color: '#2A2E35', roughness: 0.45 }),
    motor: std({ color: '#3B4048', roughness: 0.5 }),
    tire: std({ color: '#22262C', roughness: 0.9, envMapIntensity: 0.2 }),
    hub: std({ color: '#D9DEE4', roughness: 0.45 }),
    red: std({ color: '#E03131', roughness: 0.45 }),
    green: std({ color: '#2F9E44', roughness: 0.45 }),
    lens: std({ color: '#3B6E9C', roughness: 0.1, metalness: 0.2, envMapIntensity: 1.2 }),
    magnet: std({ color: '#C92A2A', roughness: 0.4, metalness: 0.2 }),
    steel: std({ color: '#ADB5BD', roughness: 0.3, metalness: 0.8 }),
  };
  const box = (w, h, d, mat, x, y, z, r = 0.25) => { const m = new Mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, seg = 18) => { const m = new Mesh(new CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); g.add(m); return m; };

  // ---- tấm nền có lỗ, 2 thanh dầm hai bên, chốt màu
  if (cad) {
    box(13.2, 0.8, 16.8, M.plastic, 0, 2.4, 0, 0.18);
    const pts = [];
    for (let i = -3; i <= 3; i++) for (let j = -4; j <= 4; j++) if (Math.abs(i) < 3 || Math.abs(j) < 4) pts.push([i * 1.75, 2.4, j * 1.75]);
    holeRow(pts, 0.42, 0.84, 'y');
  } else box(13.2, 0.8, 16.8, plate(13.2, 16.8), 0, 2.4, 0, 0.15);
  for (const sx of [-1, 1]) {
    box(1.5, 1.8, 16.0, M.beam, sx * 5.6, 3.6, 0, 0.3);
    if (cad) { const bp = []; for (let j = -4; j <= 4; j++) bp.push([sx * 5.6, 3.6, j * 1.75]); holeRow(bp, 0.38, 1.56, 'x'); }
    for (const [pz, mat] of [[-7.0, M.red], [7.0, M.green]]) {
      cyl(0.55, 0.55, 0.5, mat, sx * 5.6, 4.7, pz, 12);
      if (cad) cyl(0.72, 0.72, 0.16, mat, sx * 5.6, 4.98, pz, 16);
    }
  }
  // ---- 2 động cơ + 2 bánh lớn
  const WZ = 1.6;
  for (const sx of [-1, 1]) {
    box(2.6, 3.0, 4.4, M.motor, sx * 6.9, WHEEL_R, WZ, 0.4);
    const axle = new Mesh(new CylinderGeometry(0.35, 0.35, 1.4, 10), M.steel);
    axle.rotation.z = Math.PI / 2; axle.position.set(sx * 8.3, WHEEL_R, WZ); g.add(axle);
  }
  const tireGeo = new CylinderGeometry(WHEEL_R, WHEEL_R, WHEEL_W, 32); tireGeo.rotateZ(Math.PI / 2);
  const lugGeo = new BoxGeometry(WHEEL_W, 0.45, 0.7);
  const hubGeo = new CylinderGeometry(2.2, 2.2, WHEEL_W + 0.1, 24); hubGeo.rotateZ(Math.PI / 2);
  const holeGeo = new CylinderGeometry(0.38, 0.38, WHEEL_W + 0.16, 10); holeGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const pivot = new Group();
    pivot.position.set(sx * HALF_TRACK, WHEEL_R, WZ);
    const wheel = new Group();
    pivot.add(wheel);
    wheel.add(new Mesh(tireGeo, M.tire), new Mesh(hubGeo, M.hub));
    if (cad) { const rim = new Mesh(new TorusGeometry(2.25, 0.18, 8, 32), M.hub); rim.rotation.y = Math.PI / 2; for (const dx of [-1, 1]) { const r2 = rim.clone(); r2.position.x = dx * (WHEEL_W / 2 + 0.02); wheel.add(r2); } }
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const lug = new Mesh(lugGeo, M.tire);
      lug.position.set(0, Math.cos(a) * (WHEEL_R - 0.05), Math.sin(a) * (WHEEL_R - 0.05)); lug.rotation.x = -a;
      wheel.add(lug);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const h = new Mesh(holeGeo, M.motor);
      h.position.set(0, Math.cos(a) * 1.3, Math.sin(a) * 1.3);
      wheel.add(h);
    }
    g.add(pivot);
    parts.wheels.push({ wheel, side: sx, angle: 0 });
  }
  // ---- bi lăn phía trước
  box(2.4, 1.2, 2.4, M.beam, 0, 1.6, -6.6, 0.3);
  const ball = new Mesh(new SphereGeometry(0.9, 14, 10), M.steel); ball.position.set(0, 0.9, -6.6); g.add(ball);
  // ---- bộ não: hộp màu than, mặt trên có 4 cổng; nút tròn giữa với vòng đèn xanh
  box(8.4, 2.6, 8.4, M.dark, 0, 4.1, -0.8, 0.6);
  const top = new Mesh(new PlaneGeometry(8.0, 8.0), new MeshBasicMaterial({ map: tex(256, 256, drawBrainTop) }));
  top.rotation.x = -Math.PI / 2; top.position.set(0, 5.42, -0.8); g.add(top);
  // màn hình ở nửa trước mặt bộ não (chữ của lệnh in + hình), nút tròn có vòng đèn xanh lùi về sau
  box(7.0, 0.16, 4.9, std({ color: '#15181D', roughness: 0.3 }), 0, 5.5, -2.1, 0.06);
  parts.screenCv = document.createElement('canvas'); parts.screenCv.width = 320; parts.screenCv.height = 216; parts.screenVer = -1;
  parts.screenTex = canvasTexture(parts.screenCv, renderer);
  const scr = new Mesh(new PlaneGeometry(6.5, 4.4), new MeshBasicMaterial({ map: parts.screenTex, toneMapped: false }));
  scr.rotation.x = -Math.PI / 2; scr.position.set(0, 5.6, -2.1); g.add(scr);
  cyl(1.1, 1.1, 0.3, std({ color: '#3A3F47', roughness: 0.4 }), 0, 5.55, 1.75, 24);
  const ring = new Mesh(new TorusGeometry(1.1, 0.16, 10, 28), std({ color: '#40C057', emissive: '#40C057', emissiveIntensity: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(0, 5.72, 1.75); g.add(ring);
  cyl(0.65, 0.65, 0.42, std({ color: '#5C636E', roughness: 0.35 }), 0, 5.76, 1.75, 20);
  // ---- Eye Sensor phía trước (mắt kính nhìn xuống / về trước)
  box(3.2, 1.6, 1.8, std({ color: '#1D2026', roughness: 0.4 }), 0, 2.6, -8.6, 0.3);
  const lens = new Mesh(new CylinderGeometry(0.55, 0.55, 0.2, 16), M.lens);
  lens.rotation.x = Math.PI / 2; lens.position.set(0, 2.6, -9.55); g.add(lens);
  // ---- LED Bumper ở mũi: tắt thì trắng sữa; bật thì phát màu đỏ / xanh lá
  parts.ledMat = std({ color: '#EEF1F4', roughness: 0.25, transparent: true, opacity: 0.95 });
  parts.bumperMat = parts.ledMat;
  box(10.0, 1.8, 1.4, parts.ledMat, 0, 3.6, -10.1, 0.6);
  // ---- nam châm điện (chỉ hiện khi sân có đĩa / khối để hút)
  parts.gripper = new Group();
  const mag = new Mesh(new CylinderGeometry(1.6, 1.6, 1.2, 22), M.magnet);
  mag.position.set(0, 2.0, -12.4);
  const arm = new Mesh(new BoxGeometry(1.0, 0.8, 2.0), M.steel);
  arm.position.set(0, 2.2, -11.3);
  parts.gripper.add(mag, arm);
  parts.prongs = [];
  g.add(parts.gripper);
  // (tương thích: bút không còn hiển thị trên robot VEX GO — vệt đường đi vẽ từ tâm robot)
  parts.pen = new Group(); parts.pen.visible = false;
  parts.penTipMat = lambert('#1F2430'); parts.penBodyMat = lambert('#F1F5F9');
  parts.blob = blobShadow(12.5, 0.22);
  g.add(parts.blob);
  if (cad) g.traverse((o) => { if (o.isMesh && o !== parts.blob) o.castShadow = true; });
  return { group: g, parts };
}

// bánh xe quay theo quãng đường xe đi; rẽ thì bánh ngoài quay nhiều hơn bánh trong (xoay tại chỗ: 2 bánh quay ngược nhau)
function spinWheels(model, pose) {
  const { parts } = model;
  if (!parts.wheels || !parts.wheels.length) return;
  const prev = model.prevPose;
  model.prevPose = { x: pose.x, z: pose.z, yaw: pose.yaw };
  if (!prev) return;
  const dx = pose.x - prev.x, dz = pose.z - prev.z;
  if (Math.hypot(dx, dz) > 60) return; // đặt lại vị trí / chuyển sân: không quay
  const d = dx * -Math.sin(prev.yaw) + dz * -Math.cos(prev.yaw);
  let dyaw = pose.yaw - prev.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  for (const w of parts.wheels) {
    w.angle -= (d + w.side * dyaw * HALF_TRACK) / WHEEL_R;
    w.wheel.rotation.x = w.angle;
  }
}

function updateRobot(model, pose, showGripper, screen) {
  const { group, parts } = model;
  const sv = screen ? screen.version : 0;
  if (parts.screenCv && sv !== parts.screenVer) { parts.screenVer = sv; drawRobotScreen(parts.screenCv.getContext('2d'), screen, 320, 216); parts.screenTex.needsUpdate = true; }
  spinWheels(model, pose);
  group.position.set(pose.x, 0, pose.z);
  group.rotation.y = pose.yaw;
  // LED Bumper: phát màu theo lệnh, tắt thì trắng sữa
  if (pose.led) { parts.ledMat.color.set(pose.led); parts.ledMat.emissive.set(pose.led); parts.ledMat.emissiveIntensity = 0.9; } else { parts.ledMat.color.set('#EEF1F4'); parts.ledMat.emissive.set('#000000'); }
  parts.gripper.visible = showGripper;
}

function buildObject(o) {
  const g = new Group();
  const s = o.size;
  if (o.kind === 'cube') {
    const m = new Mesh(new RoundedBoxGeometry(s, s, s, 2, Math.min(1.4, s * 0.12)), lambert(o.color));
    m.position.y = s / 2;
    g.add(m);
  } else if (o.kind === 'ball') {
    const m = new Mesh(new SphereGeometry(s / 2, 24, 16), lambert(o.color));
    m.position.y = s / 2;
    g.add(m);
  } else if (o.kind === 'can') {
    const h = s * 1.25;
    const m = new Mesh(new CylinderGeometry(s / 2, s / 2, h, 24), lambert(o.color));
    m.position.y = h / 2;
    const top = new Mesh(new CylinderGeometry(s * 0.38, s * 0.38, 0.4, 20), lambert(shade(o.color, 0.5)));
    top.position.y = h + 0.1;
    g.add(m, top);
  } else {
    // người cần giải cứu: thân + đầu
    const bodyH = s * 0.95;
    const m = new Mesh(new CylinderGeometry(s * 0.3, s * 0.42, bodyH, 18), lambert(o.color));
    m.position.y = bodyH / 2;
    const head = new Mesh(new SphereGeometry(s * 0.3, 18, 12), lambert('#FFE1C2'));
    head.position.y = bodyH + s * 0.26;
    g.add(m, head);
    for (const ex of [-0.11, 0.11]) {
      const eye = new Mesh(new SphereGeometry(s * 0.05, 8, 6), new MeshBasicMaterial({ color: '#1F2430' }));
      eye.position.set(ex * s, bodyH + s * 0.3, s * 0.27);
      g.add(eye);
    }
  }
  g.add(blobShadow(s * 0.62, 0.2));
  return g;
}

export class RobotView3D {
  // opts: painter (trình vẽ 2D — mượn hàm vẽ mặt sân), brandColor, getLang, onHover([x, y] | null), onModeChange(mode)
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = opts;
    this.painter = opts.painter;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'view3d-canvas';
    this.canvas.tabIndex = 0;
    this.overlay = document.createElement('canvas');
    this.overlay.className = 'view3d-overlay';
    container.prepend(this.canvas, this.overlay);   // nằm dưới các nút nổi trên sân
    this.renderer = makeRenderer(this.canvas);
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(45, 1, 1, 8000);
    // mức đồ hoạ (src/ui/perf.js): Cao / Vừa -> ánh sáng studio + bóng đổ thật đi theo robot; Thấp -> như cũ
    const g3 = gfx3d();
    this.cad = g3.tier !== 'low';
    const sun = new DirectionalLight(0xffffff, this.cad ? 2.3 : 2.1);
    sun.position.set(-60, 160, 90);
    this.sun = sun;
    if (this.cad) {
      this.renderer.toneMapping = ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
      this.scene.environment = envFor(this.renderer);
      this.scene.add(new AmbientLight(0xffffff, 0.75), new HemisphereLight(0xffffff, 0xD5DCE3, 0.6));
      if (g3.shadows) {
        this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = PCFSoftShadowMap;
        sun.castShadow = true;
        const n = g3.tier === 'high' ? 2048 : 1024;
        sun.shadow.mapSize.set(n, n);
        const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 20; sc.far = 400;
        sun.shadow.radius = 4; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
        // tấm hứng bóng trong suốt nằm sát mặt sân (mặt sân là ảnh vẽ 2D, không nhận ánh sáng)
        this.shadowCatcher = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.26 }));
        this.shadowCatcher.rotation.x = -Math.PI / 2; this.shadowCatcher.position.y = 0.06; this.shadowCatcher.receiveShadow = true;
        this.scene.add(this.shadowCatcher);
      }
    } else this.scene.add(new AmbientLight(0xffffff, 1.55));
    this.scene.add(sun, sun.target);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.47;   // không chui xuống dưới mặt sân
    this.controls.minDistance = 25;
    this.controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
    this.controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('end', () => { this.dragging = false; });
    this.controls.addEventListener('start', () => {
      this.dragging = true;
      // đang nhìn từ trên mà kéo xoay: chuyển sang xoay tự do
      if (this.mode === 'top' && !this.rig.anim) { this.mode = 'orbit'; if (this.opts.onModeChange) this.opts.onModeChange('orbit'); }
    });
    this.rig = new CameraRig(this.camera, this.controls);
    this.mode = 'orbit';
    this.chaseDist = 48;
    this.floor = null;
    this.solids = new Group();
    this.objects = new Group();
    this.effects = [];
    this.scene.add(this.solids, this.objects);
    this.robot = buildRobot(opts.brandColor || '#059669', this.renderer, this.cad);
    if (this.shadowCatcher) this.robot.parts.blob.visible = false;
    this.scene.add(this.robot.group);
    this.world = null;
    this.active = false;
    this.dirty = true;
    this.renders = 0;
    this.raycaster = new Raycaster();
    this.ground = new Plane(new Vector3(0, 1, 0), 0);
    this.bindEvents();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.readTheme();
    this.resize();
  }

  bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      if (!this.opts.onHover || !this.world) return;
      const p = this.groundPoint(e.clientX, e.clientY);
      const f = this.world.field;
      this.opts.onHover(p && p.x >= 0 && p.y >= 0 && p.x <= f.width && p.y <= f.height ? [p.x, p.y] : null);
    });
    c.addEventListener('pointerleave', () => { if (this.opts.onHover) this.opts.onHover(null); });
    // theo sau robot / mắt robot: lăn chuột để lùi gần / xa, đổi góc rộng
    c.addEventListener('wheel', (e) => {
      if (this.mode !== 'chase' && this.mode !== 'eye') return;
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    c.addEventListener('dblclick', () => this.resetCamera());
  }

  groundPoint(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, hit)) return null;
    return { x: hit.x, y: -hit.z };
  }

  readTheme() {
    const p = this.painter;
    this.bg = (p && p.colors && p.colors.stageBg) || '#E6EBF3';
    this.scene.background = new Color(this.bg);
    this.floorKey = null;
    this.dirty = true;
  }

  setActive(on) {
    this.active = on;
    this.canvas.hidden = !on;
    this.overlay.hidden = !on;
    if (on) { this.resize(); this.dirty = true; }
  }

  setWorld(world) {
    const same = this.world && world && this.world.field && world.field && this.world.field.id === world.field.id;
    this.world = world;
    this.floorKey = null;
    this.solidsKey = null;
    this.objRef = null;
    this.effects = [];
    this.orbitRobot = null;
    if (!same) this.resetCamera(true);
    this.dirty = true;
  }

  invalidateFloor() { this.floorKey = null; this.dirty = true; }

  resize() {
    const r = this.container.getBoundingClientRect();
    this.W = Math.max(50, r.width);
    this.H = Math.max(50, r.height);
    this.renderer.setSize(this.W, this.H, false);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.overlay.style.width = this.W + 'px';
    this.overlay.style.height = this.H + 'px';
    this.camera.aspect = this.W / this.H;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  // ------------------------------------------------------------ góc quay
  // kéo chuột để xoay được ở: xoay tự do, từ trên, ngắm robot (ngắm robot: lại gần robot hơn)
  applyControls() {
    this.controls.enabled = this.mode === 'orbit' || this.mode === 'top' || this.mode === 'close';
    this.controls.minDistance = this.mode === 'close' ? 14 : 25;
    this.closePos = null;
  }

  setMode(mode, instant = false) {
    this.mode = CAMERA_MODES.includes(mode) ? mode : 'orbit';
    this.applyControls();
    if (this.world) { if (instant) this.rig.jump(this.viewFor(this.mode)); else this.rig.glide(this.viewFor(this.mode)); }
    this.dirty = true;
  }

  viewFor(mode) {
    return cameraView(mode, this.world.field, this.world.robot, { aspect: this.W / this.H, chaseDist: this.chaseDist });
  }

  resetCamera(instant = false) {
    if (!this.world) return;
    if (this.mode === 'chase') this.chaseDist = 48;
    const v = this.viewFor(this.mode);
    if (instant) this.rig.jump(v); else this.rig.glide(v, 420);
    this.applyControls();
    this.dirty = true;
  }

  // xoay tự do: robot di chuyển thì camera trượt theo (êm, giữ góc xoay và độ gần); robot dừng thêm ~1 giây thì thôi
  // để người dùng kéo / dời camera tự do. Đang kéo chuột thì không giành camera.
  followOrbit(now, dt) {
    const r = this.world.robot;
    const last = this.orbitRobot;
    this.orbitRobot = [r.x, r.y];
    if (last && Math.hypot(r.x - last[0], r.y - last[1]) > 1e-4) this.orbitUntil = now + 1000;
    if (this.rig.anim || this.dragging || !(now < this.orbitUntil)) return false;
    const t = this.controls.target;
    const k = 1 - Math.exp(-(dt || 16) / 1000 * 4);
    const dx = (r.x - t.x) * k, dz = (-r.y - t.z) * k;
    if (dx * dx + dz * dz < 1e-6) return false;
    t.x += dx; t.z += dz;
    this.camera.position.x += dx; this.camera.position.z += dz;
    this.camera.lookAt(t);
    return true;
  }

  // ngắm robot: robot di chuyển thì dời camera cùng một đoạn (giữ góc nhìn người dùng đã xoay)
  followClose() {
    const r = this.world.robot;
    const p = [r.x, CLOSE_TARGET_Y, -r.y];
    if (this.rig.anim || !this.closePos) { this.closePos = p; return false; }
    const d = new Vector3(p[0] - this.closePos[0], 0, p[2] - this.closePos[2]);
    this.closePos = p;
    if (d.lengthSq() < 1e-8) return false;
    this.camera.position.add(d);
    this.controls.target.add(d);
    this.camera.lookAt(this.controls.target);
    return true;
  }

  zoomBy(f) {
    if (this.mode === 'chase') { this.chaseDist = Math.max(18, Math.min(220, this.chaseDist / f)); }
    else if (this.mode === 'eye') { this.camera.fov = Math.max(30, Math.min(100, this.camera.fov / f)); this.camera.updateProjectionMatrix(); }
    else {
      const t = this.controls.target, p = this.camera.position;
      const off = p.clone().sub(t).multiplyScalar(1 / f);
      const span = this.world ? fieldSpan(this.world.field) : 200;
      const len = Math.max(this.controls.minDistance, Math.min(span * 6, off.length()));
      off.setLength(len);
      p.copy(t).add(off);
      this.camera.lookAt(t);
    }
    this.dirty = true;
  }

  addEffect(ev, now) {
    const ring = new Mesh(new RingGeometry(5, 7, 32), new MeshBasicMaterial({ color: '#F59F00', transparent: true, opacity: 1, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ev.x, 0.4, -ev.y);
    this.scene.add(ring);
    this.effects.push({ mesh: ring, t: now });
    this.dirty = true;
  }

  // ------------------------------------------------------------ mặt sân (vẽ lại từ trình vẽ 2D)
  ensureFloor() {
    const w = this.world, f = w.field, p = this.painter;
    const key = [f.id, f.version, f.seed, (f.guides || []).length, f.width, f.height, p.showGrid, p.colors.wall, p.colors.label, this.bg, this.lang()].join('|');
    if (key === this.floorKey) return false;
    this.floorKey = key;
    const span = Math.max(f.width, f.height) + 2 * MARGIN;
    this.px = Math.max(2, Math.min(5, Math.floor(MAX_TEX / span)));
    const TW = Math.round((f.width + 2 * MARGIN) * this.px), TH = Math.round((f.height + 2 * MARGIN) * this.px);
    if (!this.floorCanvas || this.floorCanvas.width !== TW || this.floorCanvas.height !== TH) {
      this.floorCanvas = document.createElement('canvas');
      this.floorCanvas.width = TW;
      this.floorCanvas.height = TH;
      if (this.floorTex) this.floorTex.dispose();
      this.floorTex = canvasTexture(this.floorCanvas, this.renderer);
      if (this.floor) { this.scene.remove(this.floor); this.floor.geometry.dispose(); this.floor.material.dispose(); }
      const geo = new PlaneGeometry(f.width + 2 * MARGIN, f.height + 2 * MARGIN);
      geo.rotateX(-Math.PI / 2);
      this.floor = new Mesh(geo, new MeshBasicMaterial({ map: this.floorTex, toneMapped: false }));
      this.floor.position.set(f.width / 2, 0, -f.height / 2);
      this.scene.add(this.floor);
      if (this.shadowCatcher) { this.shadowCatcher.scale.set(f.width + 2 * MARGIN, f.height + 2 * MARGIN, 1); this.shadowCatcher.position.x = f.width / 2; this.shadowCatcher.position.z = -f.height / 2; }
    }
    this.paintFloorBase();
    this.trailRef = null;
    this.trailDrawn = 0;
    this.paintTrail();
    return true;
  }

  // gốc (0, 0) của sân trên ảnh mặt sân (px)
  floorOrigin() { return [MARGIN * this.px, this.floorCanvas.height - MARGIN * this.px]; }

  paintFloorBase() {
    const f = this.world.field, p = this.painter, px = this.px;
    const ctx = this.floorCanvas.getContext('2d');
    const [ox, oy] = this.floorOrigin();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = shade(this.bg, -0.06);
    ctx.fillRect(0, 0, this.floorCanvas.width, this.floorCanvas.height);
    ctx.fillStyle = f.background;
    ctx.fillRect(ox, oy - f.height * px, f.width * px, f.height * px);
    ctx.setTransform(px, 0, 0, -px, ox, oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, f.width, f.height);
    ctx.clip();
    p.drawZones(ctx, f);
    p.drawLines(ctx, f);
    if (p.showGrid && f.grid) p.drawGrid(ctx, f, px * 0.55);
    p.drawGuides(ctx, f, px * 0.6);
    ctx.restore();
    // chữ (tên vùng, số trên trục): vẽ như sân 2D ở tỉ lệ ~2,2 px/cm rồi phóng lên, để chữ to tương đối như trên sân 2D
    const s2 = 2.2, k = px / s2;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const toTex = (x, y) => [(ox + x * px) / k, (oy - y * px) / k];
    if (p.showGrid && f.grid && f.grid.labels) p.drawAxisLabels(ctx, f, s2, toTex);
    p.drawZoneLabels(ctx, f, s2, toTex);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // nét bút: vẽ thêm các nét mới (nét cuối có thể đang dài thêm nên vẽ lại nét cuối lần trước)
  paintTrail() {
    const w = this.world, trail = w.trail;
    const ctx = this.floorCanvas.getContext('2d');
    if (this.trailRef !== trail || trail.length < this.trailDrawn) {
      if (this.trailRef) this.paintFloorBase();
      this.trailRef = trail;
      this.trailDrawn = 0;
    }
    const from = Math.max(0, this.trailDrawn - 1);
    if (trail.length > from) {
      const [ox, oy] = this.floorOrigin();
      ctx.setTransform(this.px, 0, 0, -this.px, ox, oy);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w.field.width, w.field.height);
      ctx.clip();
      this.painter.strokeSegments(ctx, trail.slice(from));
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    this.trailDrawn = trail.length;
    this.trailVersion = w.trailVersion;
    this.floorTex.needsUpdate = true;
    this.lastTrailPaint = performance.now();
  }

  ensureSolids() {
    const f = this.world.field;
    const key = [f.id, f.version, f.seed, f.width, f.height, (f.walls || []).length, (f.boxes || []).length, this.painter.colors.wall].join('|');
    if (key === this.solidsKey) return;
    this.solidsKey = key;
    for (const m of this.solids.children.slice()) { this.solids.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    for (const s of fieldSolids(f, this.painter.colors.wall)) {
      const geo = new BoxGeometry(s.w, s.h, s.d);
      const m = new Mesh(geo, lambert(s.color));
      const edges = new LineSegments(new EdgesGeometry(geo), new LineBasicMaterial({ color: shade(s.color, -0.45), transparent: true, opacity: 0.55 }));
      m.add(edges);
      m.position.set(s.x, s.h / 2, s.z);
      m.rotation.y = s.yaw;
      this.solids.add(m);
    }
  }

  syncObjects() {
    const w = this.world;
    if (this.objRef !== w.objects || this.objects.children.length !== w.objects.length) {
      for (const m of this.objects.children.slice()) { this.objects.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
      for (const o of w.objects) this.objects.add(buildObject(o));
      this.objRef = w.objects;
    }
    w.objects.forEach((o, i) => {
      const pose = objectPose(o, w.robot);
      const g = this.objects.children[i];
      g.position.set(pose.x, pose.y, pose.z);
      // bóng mờ (phần tử cuối) luôn nằm trên mặt sân, kể cả khi vật được nhấc lên
      g.children[g.children.length - 1].position.y = 0.08 - pose.y;
    });
  }

  lang() { return this.opts.getLang ? this.opts.getLang() : 'vi'; }

  // ------------------------------------------------------------ vẽ
  // Gọi mỗi khung hình. active = mô phỏng đang chạy. Trả về true nếu vừa vẽ lại.
  frame(now, dt, running) {
    if (!this.active || !this.world) return false;
    const w = this.world, r = w.robot;
    if (this.mode === 'chase' || this.mode === 'eye') {
      const k = this.mode === 'eye' ? 1 : 1 - Math.exp(-(dt || 16) / 1000 * 7);
      if (this.rig.follow(this.viewFor(this.mode), k)) this.dirty = true;
    } else {
      if (this.rig.update(now)) this.dirty = true;
      if (this.mode === 'close' && this.followClose()) this.dirty = true;
      if (this.mode === 'orbit' && this.followOrbit(now, dt)) this.dirty = true;
      if (this.controls.update()) this.dirty = true;
    }
    if (this.effects.length) {
      for (const e of this.effects.slice()) {
        const k = (now - e.t) / 500;
        if (k >= 1) { this.scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.material.dispose(); this.effects.splice(this.effects.indexOf(e), 1); continue; }
        e.mesh.scale.setScalar(1 + 2.2 * k);
        e.mesh.material.opacity = 1 - k;
      }
      this.dirty = true;
    }
    const sig = `${r.x}|${r.y}|${r.heading}|${w.trailVersion}|${r.sayText}|${r.led}|${r.penDown}|${r.penColor}|${r.lastBlocked}|${r.armPos}|${r.clawPos}|${w.objectsVersion}|${w.objects.length}|${w.screen ? w.screen.version : 0}`;   // đổi nội dung màn hình bộ não cũng phải vẽ lại
    if (sig !== this.lastSig) { this.lastSig = sig; this.dirty = true; }
    const floorNew = this.ensureFloor();
    // nét bút mới: cập nhật ảnh mặt sân tối đa ~15 lần mỗi giây (ảnh lớn, gửi lên card đồ họa tốn thời gian)
    let trailPending = false;
    if (!floorNew && (w.trail !== this.trailRef || w.trailVersion !== this.trailVersion)) {
      if (!running || now - (this.lastTrailPaint || 0) > 66) { this.paintTrail(); this.dirty = true; } else trailPending = true;
    }
    if (!this.dirty) return false;
    this.dirty = trailPending;
    this.ensureSolids();
    this.syncObjects();
    updateRobot(this.robot, robotPose(r), !this.custom && !!(w.objects.length || r.holding !== null), w.screen);
    if (this.custom) for (const [m, base] of this.customLed) { const c = r.led || base; if (m.userData.c !== c) { m.userData.c = c; m.color.set(c); m.emissive.set(r.led || '#000000'); m.emissiveIntensity = r.led ? 0.8 : 0; } }
    if (this.sun.castShadow) {
      // đèn chính đi theo robot (cùng hướng chiếu) để khung bóng đổ nhỏ mà nét
      const gp = this.robot.group.position;
      this.sun.position.set(gp.x - 60, 160, gp.z + 90); this.sun.target.position.set(gp.x, 0, gp.z); this.sun.target.updateMatrixWorld();
    }
    // mắt robot: ẩn thân robot để không che tầm nhìn
    this.robot.group.visible = this.mode !== 'eye';
    this.renderer.render(this.scene, this.camera);
    this.renders++;
    this.drawOverlay();
    return true;
  }

  drawOverlay() {
    const ctx = prepareOverlay(this.overlay, this.W, this.H);
    const r = this.world.robot;
    if (!r.sayText || this.mode === 'eye') return;
    const v = new Vector3(r.x, 17, -r.y).project(this.camera);
    if (v.z > 1) return;
    drawBubble(ctx, r.sayText, (v.x + 1) / 2 * this.W, (1 - v.y) / 2 * this.H, this.W, this.H);
  }

  // ------------------------------------------------------------ cho kiểm thử
  stats() {
    const g = this.robot.group;
    return {
      custom: this.custom ? this.custom.children.length : 0,
      mode: this.mode, renders: this.renders,
      robot: { x: +g.position.x.toFixed(2), z: +g.position.z.toFixed(2), yaw: +g.rotation.y.toFixed(4), visible: g.visible },
      camera: this.camera.position.toArray().map((v) => +v.toFixed(1)),
      target: this.controls.target.toArray().map((v) => +v.toFixed(1)),
      fov: +this.camera.fov.toFixed(1),
      solids: this.solids.children.length, objects: this.objects.children.length,
      floor: this.floorCanvas ? [this.floorCanvas.width, this.floorCanvas.height, this.px] : null,
      trailDrawn: this.trailDrawn || 0,
      wheels: (this.robot.parts.wheels || []).map((w) => ({ side: w.side, angle: +w.angle.toFixed(3), rx: +w.wheel.rotation.x.toFixed(3) })),
    };
  }

  // robot em lắp trong Xưởng (bản 2.21.0-beta.29): khối hộp / trụ theo hình chiếu (cm) — null = robot chuẩn.
  // Trong khung robot: x phải, y lên, phía trước là −z.
  setBuildShape(shape) {
    const list = shape && shape.length ? shape : null;
    const key = list ? JSON.stringify(list.map((p) => [p.id, p.x, p.y, p.z, p.w, p.l, p.h, p.color])) : '';
    if (key === (this.customKey || '')) return;
    this.customKey = key;
    const g = this.robot.group;
    if (this.custom) {
      g.remove(this.custom);
      this.custom.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      this.custom = null;
    }
    if (!this.stdKids) this.stdKids = g.children.slice();
    for (const c of this.stdKids) c.visible = !list && !(c === this.robot.parts.blob && this.shadowCatcher);
    this.customLed = [];
    if (list) {
      const cg = new Group();
      for (const p of list) {
        const mat = new MeshStandardMaterial({ color: p.color, roughness: 0.5, metalness: 0.05 });
        let geo;
        const dims = [p.w, p.h, p.l];
        if (p.round) {
          const thin = dims.indexOf(Math.min(...dims));
          const rad = Math.max(...dims.filter((_, i) => i !== thin)) / 2;
          geo = new CylinderGeometry(rad, rad, dims[thin], this.cad ? 28 : 14);
          if (thin === 0) geo.rotateZ(Math.PI / 2); else if (thin === 2) geo.rotateX(Math.PI / 2);
        } else geo = this.cad ? new RoundedBoxGeometry(p.w, p.h, p.l, 2, Math.min(0.25, Math.min(...dims) * 0.2)) : new BoxGeometry(p.w, p.h, p.l);
        const m = new Mesh(geo, mat);
        m.position.set(p.x, p.z + p.h / 2, -p.y);
        if (this.cad) m.castShadow = true;
        if (p.type === 'touchled') this.customLed.push([mat, p.color]);
        cg.add(m);
      }
      this.custom = cg;
      g.add(cg);
    }
    this.dirty = true;
  }

  snapshot() {
    this.renderer.render(this.scene, this.camera);
    return measureCanvas(this.canvas, this.bg);
  }

  destroy() {
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.overlay.remove();
  }
}
