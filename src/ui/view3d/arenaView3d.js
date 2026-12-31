// Đấu trường Code (bản 2.21.0-beta.22): cảnh 3D trận đấu — trong gói 3D (dist/view3d.js), chỉ tải khi bấm "Vượt ải".
// Tự dựng bằng code (low-poly hoạt hình, không tải tài nguyên ngoài, không lấy hình của game nào):
//   sân cỏ hai tông có đường mạch điện, sông + 2 cầu gỗ, tháp canh / lâu đài màu đội (em xanh lá, địch tím),
//   quân đầu to thân chắc — đội em là "Hiệp sĩ Code"…, đội địch là "Bọ Lỗi" (cùng dáng, có râu + mắt đỏ).
// Mỗi loại quân của mỗi đội là một InstancedMesh (ít lệnh vẽ). Thanh máu + số sát thương vẽ trên lớp phủ 2D.
// Mức đồ hoạ (gfx3d): Cao = bóng mềm; Vừa = bóng đơn giản (máy cảm ứng không bóng); Thấp = không bóng, tối đa 12 quân mỗi bên.
import {
  Scene, PerspectiveCamera, Color, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, BoxGeometry, CylinderGeometry,
  SphereGeometry, ConeGeometry, TorusGeometry, PlaneGeometry, HemisphereLight, DirectionalLight, Vector3, Vector2, Raycaster,
  Plane, InstancedMesh, Object3D, PCFSoftShadowMap, BasicShadowMap, CanvasTexture, SRGBColorSpace, Fog, Float32BufferAttribute,
  RepeatWrapping, DynamicDrawUsage,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeRenderer, gfx3d, prepareOverlay } from './common.js';
import { fieldToWorld, worldToField, arenaCamera, TOWER_TOP } from '../../view3d/arenaScene.js';
import { UNITS, UNIT_IDS, FIELD } from '../../arena/units.js';

const TEAM = [
  { main: 0x059669, dark: 0x065F46, light: 0x6EE7B7, flag: 0x10B981 },
  { main: 0x7C3AED, dark: 0x4C1D95, light: 0xC4B5FD, flag: 0x8B5CF6 },
];
const MAX_PER_KIND = 40;
const LOW_CAP = 12;
// hạt hiệu ứng (bụi tháp đổ, pháo giấy) nhân theo mức đồ hoạ; mức Thấp tối thiểu 4 hạt
export const PARTICLES = { high: 1, medium: 0.5, low: 0.15 };
const DUST_BASE = 40, CONFETTI_BASE = 160, MIN_PARTICLES = 4;
const CONFETTI_COLORS = ['#34D399', '#FBBF24', '#F472B6', '#60A5FA', '#A78BFA', '#F87171'];
const noMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const countFor = (tier, base) => Math.max(MIN_PARTICLES, Math.round(base * (PARTICLES[tier] || 1)));

// ---------- dựng hình quân bằng các khối có màu đỉnh (gộp thành một geometry) ----------
function part(geo, color, [x, y, z] = [0, 0, 0], { rx = 0, ry = 0, rz = 0, s = null } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (s) g.scale(...s);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  const c = new Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const SKIN = 0xFCD9B8, EYE = 0x1F2937, WHITE = 0xF8FAFC, WOOD = 0xA16207, STEEL = 0xCBD5E1;

// hình một quân (cao khoảng 1–2 ô), chân ở y = 0, mặt nhìn về +Z cục bộ (xoay theo hướng đi khi vẽ).
// Bản 2.21.0-beta.24 vẽ lại kiểu "chibi": đầu tròn to, mắt có lòng trắng + con ngươi + đốm sáng, má hồng, tay chân tròn,
// đồ nghề rõ. Đội địch (Bọ Lỗi) là bọ cánh cứng: mai tròn có đường giữa, 6 chân, râu đầu hồng, mắt trắng con ngươi đỏ.
const BLUSH = 0xFDA4AF, PUPIL = 0x111827, GOLD = 0xFBBF24, BOOT = 0x334155;
function unitGeometry(kind, side) {
  const t = TEAM[side];
  const P = [];
  const add = (geo, color, pos, o) => P.push(part(geo, color, pos, o));
  const sph = (r, color, pos, o) => add(new SphereGeometry(r, 14, 10), color, pos, o);
  // mắt to: lòng trắng + con ngươi + đốm sáng (nhìn về +Z)
  const eyes = (y, z, gap, r, pupil = PUPIL) => {
    for (const sx of [-1, 1]) {
      sph(r, WHITE, [sx * gap, y, z]);
      sph(r * 0.58, pupil, [sx * gap, y - r * 0.08, z + r * 0.55]);
      sph(r * 0.2, WHITE, [sx * gap + r * 0.22, y + r * 0.18, z + r * 0.92]);
    }
  };
  const cheeks = (y, z, gap, r) => { for (const sx of [-1, 1]) sph(r, BLUSH, [sx * gap, y, z], { s: [1, 0.6, 0.5] }); };
  // ----- bạn nhỏ đội Cố Learn -----
  const kid = (s, outfit) => {
    for (const sx of [-1, 1]) { add(new CylinderGeometry(0.09 * s, 0.1 * s, 0.24 * s, 8), outfit, [sx * 0.13 * s, 0.14 * s, 0]); sph(0.12 * s, BOOT, [sx * 0.13 * s, 0.05 * s, 0.03 * s], { s: [1, 0.6, 1.3] }); }
    add(new CylinderGeometry(0.22 * s, 0.27 * s, 0.42 * s, 12), outfit, [0, 0.45 * s, 0]);
    sph(0.27 * s, outfit, [0, 0.27 * s, 0], { s: [1, 0.5, 1] });
    for (const sx of [-1, 1]) sph(0.09 * s, SKIN, [sx * 0.3 * s, 0.42 * s, 0.04 * s]);
    sph(0.38 * s, SKIN, [0, 0.98 * s, 0]);
    eyes(1.0 * s, 0.31 * s, 0.13 * s, 0.085 * s);
    cheeks(0.9 * s, 0.33 * s, 0.22 * s, 0.06 * s);
    return { headY: 0.98 * s, s };
  };
  // ----- Bọ Lỗi -----
  const beetle = (s, shell = t.main) => {
    for (const sx of [-1, 1]) for (const k of [-1, 0, 1]) add(new CylinderGeometry(0.03 * s, 0.03 * s, 0.38 * s, 5), t.dark, [sx * 0.3 * s, 0.13 * s, k * 0.2 * s], { rz: sx * 0.9 });
    sph(0.42 * s, shell, [0, 0.42 * s, -0.05 * s], { s: [1, 0.85, 1.15] });
    add(new BoxGeometry(0.03 * s, 0.5 * s, 0.9 * s), t.dark, [0, 0.62 * s, -0.08 * s]);
    sph(0.07 * s, t.light, [0.2 * s, 0.7 * s, -0.25 * s]); sph(0.05 * s, t.light, [-0.18 * s, 0.62 * s, 0.05 * s]);
    sph(0.3 * s, t.light, [0, 0.62 * s, 0.38 * s]);
    eyes(0.7 * s, 0.6 * s, 0.12 * s, 0.09 * s, 0xDC2626);
    for (const sx of [-1, 1]) {
      add(new CylinderGeometry(0.018 * s, 0.018 * s, 0.4 * s, 5), t.dark, [sx * 0.1 * s, 0.98 * s, 0.4 * s], { rz: -sx * 0.45 });
      sph(0.06 * s, 0xF472B6, [sx * 0.19 * s, 1.16 * s, 0.4 * s]);
      add(new ConeGeometry(0.04 * s, 0.16 * s, 6), t.dark, [sx * 0.09 * s, 0.48 * s, 0.62 * s], { rx: Math.PI / 2 });
    }
    return { topY: 0.85 * s, s };
  };
  const bug = side === 1;
  switch (kind) {
    case 'knight':
      if (!bug) {
        kid(1, t.main);
        add(new CylinderGeometry(0.4, 0.4, 0.24, 14, 1, false, 0, Math.PI * 2), STEEL, [0, 1.2, -0.02]);
        add(new BoxGeometry(0.08, 0.26, 0.08), t.light, [0, 1.42, -0.02]);
        add(new BoxGeometry(0.07, 0.62, 0.05), STEEL, [0.36, 0.62, 0.16], { rx: 0.35 });
        add(new BoxGeometry(0.22, 0.05, 0.08), GOLD, [0.36, 0.36, 0.08], { rx: 0.35 });
        add(new CylinderGeometry(0.26, 0.26, 0.06, 14), t.light, [-0.36, 0.48, 0.1], { rz: Math.PI / 2 });
        sph(0.07, GOLD, [-0.4, 0.48, 0.1]);
      } else {
        beetle(1);
        add(new ConeGeometry(0.06, 0.55, 6), STEEL, [0.38, 0.62, 0.5], { rx: 1.1 });
      }
      break;
    case 'archer':
      if (!bug) {
        kid(0.92, t.main);
        add(new ConeGeometry(0.4, 0.5, 12), t.dark, [0, 1.25, -0.03]);
        add(new BoxGeometry(0.06, 0.2, 0.06), GOLD, [0.08, 1.48, -0.1], { rz: -0.5 });
        add(new TorusGeometry(0.3, 0.025, 6, 16, Math.PI), WOOD, [0.34, 0.55, 0.12], { ry: Math.PI / 2 });
        add(new CylinderGeometry(0.1, 0.1, 0.45, 8), WOOD, [-0.18, 0.62, -0.25], { rx: 0.3 });
      } else {
        beetle(0.85);
        add(new ConeGeometry(0.07, 0.35, 6), t.dark, [0, 0.95, 0.4], { rx: 0.6 });
      }
      break;
    case 'shield':
      if (!bug) {
        // rô-bốt khiên: thân hộp bo, mắt màn hình, bánh xích
        for (const sx of [-1, 1]) add(new BoxGeometry(0.3, 0.32, 0.95), BOOT, [sx * 0.45, 0.18, 0]);
        add(new BoxGeometry(0.95, 0.75, 0.8), 0x94A3B8, [0, 0.72, 0]);
        sph(0.5, 0x94A3B8, [0, 1.15, 0], { s: [1, 0.55, 0.85] });
        add(new BoxGeometry(0.6, 0.26, 0.05), 0x0F172A, [0, 1.18, 0.4]);
        for (const sx of [-1, 1]) sph(0.07, 0x6EE7B7, [sx * 0.14, 1.18, 0.43]);
        add(new BoxGeometry(1.2, 1.0, 0.12), t.main, [0, 0.78, 0.52]);
        add(new BoxGeometry(0.5, 0.14, 0.04), WHITE, [0, 0.95, 0.6]);
        add(new BoxGeometry(0.14, 0.5, 0.04), WHITE, [0, 0.78, 0.6]);
      } else {
        beetle(1.35, t.dark);
        add(new BoxGeometry(1.0, 0.7, 0.1), t.main, [0, 0.7, 0.85]);
      }
      break;
    case 'mage':
      if (!bug) {
        kid(1, t.main);
        add(new ConeGeometry(0.45, 0.55, 12), t.main, [0, 0.35, 0]);
        add(new ConeGeometry(0.36, 0.7, 12), t.dark, [0, 1.48, -0.02], { rx: -0.15 });
        add(new TorusGeometry(0.4, 0.04, 6, 18), GOLD, [0, 1.17, 0], { rx: Math.PI / 2 });
        add(new CylinderGeometry(0.03, 0.03, 1.15, 6), WOOD, [0.4, 0.62, 0.08]);
        sph(0.11, GOLD, [0.4, 1.24, 0.08]);
        add(new TorusGeometry(0.16, 0.03, 6, 14), 0xFDE68A, [0.4, 1.24, 0.08]);
      } else {
        beetle(1);
        sph(0.12, GOLD, [0, 1.25, 0.4]);
      }
      break;
    case 'pixels':
      if (!bug) {
        // bé pixel: khối vuông có mắt, chân ngắn
        for (const sx of [-1, 1]) add(new BoxGeometry(0.1, 0.12, 0.12), t.dark, [sx * 0.1, 0.06, 0]);
        add(new BoxGeometry(0.42, 0.42, 0.42), t.main, [0, 0.33, 0]);
        add(new BoxGeometry(0.44, 0.08, 0.44), t.light, [0, 0.52, 0]);
        eyes(0.36, 0.21, 0.09, 0.06);
        cheeks(0.27, 0.22, 0.15, 0.035);
      } else {
        beetle(0.5);
      }
      break;
    case 'cart':
      if (!bug) {
        add(new BoxGeometry(0.9, 0.42, 1.2), WOOD, [0, 0.45, 0]);
        add(new BoxGeometry(0.96, 0.08, 1.26), t.main, [0, 0.68, 0]);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          add(new CylinderGeometry(0.22, 0.22, 0.12, 14), 0x1F2937, [sx * 0.5, 0.22, sz * 0.4], { rz: Math.PI / 2 });
          add(new CylinderGeometry(0.1, 0.1, 0.13, 10), GOLD, [sx * 0.5, 0.22, sz * 0.4], { rz: Math.PI / 2 });
        }
        add(new ConeGeometry(0.3, 0.5, 4), t.main, [0, 0.5, 0.82], { rx: Math.PI / 2 });
        // bạn lái xe nhỏ ngồi sau
        sph(0.26, SKIN, [0, 1.0, -0.2]);
        eyes(1.02, 0.02, 0.09, 0.06);
        add(new CylinderGeometry(0.28, 0.28, 0.12, 12), t.dark, [0, 1.2, -0.2]);
      } else {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new CylinderGeometry(0.2, 0.2, 0.12, 12), 0x1F2937, [sx * 0.45, 0.2, sz * 0.38], { rz: Math.PI / 2 });
        beetle(1.05);
      }
      break;
    // thẻ mới (bản 2.21.0-beta.25)
    case 'medic':
      if (!bug) {
        kid(1, WHITE);
        add(new CylinderGeometry(0.4, 0.4, 0.2, 14), t.main, [0, 1.24, -0.02]);
        add(new BoxGeometry(0.08, 0.26, 0.06), 0x10B981, [0, 1.25, 0.37]); add(new BoxGeometry(0.26, 0.08, 0.06), 0x10B981, [0, 1.25, 0.37]);
        add(new BoxGeometry(0.06, 0.5, 0.06), STEEL, [0.36, 0.55, 0.14], { rz: -0.3 });
        add(new TorusGeometry(0.1, 0.035, 6, 12), STEEL, [0.44, 0.82, 0.14]);
        add(new BoxGeometry(0.3, 0.22, 0.18), t.main, [-0.34, 0.42, 0.06]);
      } else {
        beetle(0.95, WHITE);
        add(new BoxGeometry(0.06, 0.22, 0.04), 0xDC2626, [0, 0.95, 0.1]); add(new BoxGeometry(0.22, 0.06, 0.04), 0xDC2626, [0, 0.95, 0.1]);
      }
      break;
    case 'dragon': {
      // rồng bay: thân tròn, đầu to, mắt to, sừng vàng, hai cánh, đuôi — vẽ ở độ cao bay (sync nâng lên)
      const body = bug ? t.dark : t.main, belly = t.light;
      sph(0.42, body, [0, 0.45, -0.05], { s: [1, 0.9, 1.25] });
      sph(0.3, belly, [0, 0.38, 0.18], { s: [0.9, 0.8, 0.8] });
      sph(0.34, body, [0, 0.85, 0.42]);
      eyes(0.92, 0.7, 0.13, 0.085, bug ? 0xDC2626 : PUPIL);
      for (const sx of [-1, 1]) {
        add(new ConeGeometry(0.06, 0.24, 6), GOLD, [sx * 0.14, 1.18, 0.38], { rz: -sx * 0.3 });
        add(new BoxGeometry(0.75, 0.04, 0.45), belly, [sx * 0.6, 0.62, -0.1], { rz: sx * 0.35 });
        add(new ConeGeometry(0.22, 0.5, 4), body, [sx * 0.92, 0.75, -0.1], { rz: sx * 1.9 });
      }
      add(new ConeGeometry(0.14, 0.7, 8), body, [0, 0.4, -0.65], { rx: -Math.PI / 2 - 0.3 });
      break;
    }
    case 'bigbug': {
      // trùm nhỏ: bọ khổng lồ có sừng
      beetle(1.9, t.dark);
      for (const sx of [-1, 1]) add(new ConeGeometry(0.12, 0.6, 8), 0xF5F5F4, [sx * 0.32, 1.45, 0.75], { rx: 0.4, rz: -sx * 0.5 });
      break;
    }
    case 'kingbug': {
      // trùm lớn: Vua Bọ Lỗi — mai tím đậm, áo choàng, vương miện vàng
      add(new ConeGeometry(1.0, 1.6, 12, 1, true), 0x991B1B, [0, 0.9, -0.45], { rx: -0.25 });
      beetle(2.3, t.dark);
      add(new CylinderGeometry(0.42, 0.42, 0.26, 10, 1, true), GOLD, [0, 1.95, 0.85]);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(new ConeGeometry(0.08, 0.26, 5), GOLD, [Math.cos(a) * 0.42, 2.2, 0.85 + Math.sin(a) * 0.42]); }
      sph(0.08, 0xEF4444, [0, 1.95, 1.28]);
      break;
    }
    default:
      add(new BoxGeometry(0.5, 0.8, 0.5), t.main, [0, 0.4, 0]);
  }
  return mergeGeometries(P, false);
}

// ---------- tháp ----------
function towerGroup(key, side) {
  const t = TEAM[side];
  const g = new Group();
  const stone = new MeshLambertMaterial({ color: 0xE2E8F0 });
  const trim = new MeshLambertMaterial({ color: t.main });
  const dark = new MeshLambertMaterial({ color: t.dark });
  const castle = key === 'castle';
  const r = castle ? 1.6 : 1.15;
  const h = castle ? 3.0 : 2.4;
  const base = new Mesh(new CylinderGeometry(r, r * 1.12, h, castle ? 8 : 6), stone);
  base.position.y = h / 2;
  g.add(base);
  const band = new Mesh(new CylinderGeometry(r * 1.04, r * 1.04, 0.22, castle ? 8 : 6), trim);
  band.position.y = h * 0.62;
  g.add(band);
  for (let i = 0; i < (castle ? 8 : 6); i++) {
    const a = (i / (castle ? 8 : 6)) * Math.PI * 2;
    const m = new Mesh(new BoxGeometry(0.38, 0.4, 0.38), stone);
    m.position.set(Math.cos(a) * r * 0.86, h + 0.2, Math.sin(a) * r * 0.86);
    g.add(m);
  }
  // sàn đứng trên đỉnh tháp
  const floor = new Mesh(new CylinderGeometry(r * 0.92, r * 0.92, 0.12, castle ? 8 : 6), dark);
  floor.position.y = h + 0.02;
  g.add(floor);
  // mặt trước (hướng về phía địch): đội em nhìn về −Z, đội địch về +Z
  const front = side ? 1 : -1;
  let roof = null;
  if (castle) {
    roof = new Mesh(new ConeGeometry(r * 0.5, 1.1, 8), dark);
    roof.position.set(0, h + 0.62, -front * r * 0.45);
    g.add(roof);
  }
  // cung thủ phòng ngự đứng trên tháp (cùng hình quân cung thủ của đội)
  const archer = new Mesh(unitGeometry('archer', side), new MeshLambertMaterial({ vertexColors: true }));
  archer.scale.setScalar(castle ? 1.25 : 1.15);
  archer.position.set(0, h + 0.08, castle ? front * r * 0.4 : 0);
  archer.rotation.y = side ? 0 : Math.PI;
  g.add(archer);
  const pole = new Mesh(new CylinderGeometry(0.04, 0.04, 1.0, 5), new MeshLambertMaterial({ color: 0x475569 }));
  pole.position.set(0, TOWER_TOP[castle ? 'castle' : 'guard'] + 0.1, castle ? -(side ? 1 : -1) * r * 0.45 : -(side ? 1 : -1) * r * 0.6);
  if (castle) pole.position.y += 0.6;
  g.add(pole);
  const flag = new Mesh(new BoxGeometry(0.5, 0.3, 0.03), new MeshLambertMaterial({ color: t.flag }));
  flag.position.set(0.27, pole.position.y + 0.32, pole.position.z);
  g.add(flag);
  // "mắt" cổng: ô tối kiểu dấu <> của code
  const door = new Mesh(new BoxGeometry(0.6, 0.8, 0.05), new MeshLambertMaterial({ color: 0x334155 }));
  door.position.set(0, 0.4, (side ? -1 : 1) * r * 1.05);
  g.add(door);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { flag, roof, archer };
  return g;
}

// ---------- sân ----------
function fieldTexture() {
  const c = document.createElement('canvas');
  c.width = 288; c.height = 512;
  const x = c.getContext('2d');
  for (let j = 0; j < 32; j++) {
    for (let i = 0; i < 18; i++) {
      x.fillStyle = (i + j) % 2 ? '#7BC96F' : '#6DBE63';
      x.fillRect(i * 16, j * 16, 16, 16);
    }
  }
  // đường mạch điện mảnh (chủ đề lập trình)
  x.strokeStyle = 'rgba(236, 253, 245, 0.55)';
  x.lineWidth = 1.5;
  const lines = [[[40, 30], [40, 120], [90, 120]], [[248, 40], [248, 140], [200, 140]], [[144, 70], [144, 200]], [[40, 482], [40, 392], [90, 392]], [[248, 472], [248, 372], [200, 372]], [[144, 442], [144, 312]]];
  for (const l of lines) {
    x.beginPath();
    l.forEach(([px, py], k) => (k ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.stroke();
    const [ex, ey] = l[l.length - 1];
    x.fillStyle = 'rgba(236, 253, 245, 0.8)';
    x.beginPath(); x.arc(ex, ey, 3, 0, Math.PI * 2); x.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const dummy = new Object3D();

export class ArenaView3D {
  constructor(canvas, overlay) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.gfx = gfx3d();
    this.renderer = makeRenderer(canvas);
    const r = this.renderer;
    if (this.gfx.shadows) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = this.gfx.tier === 'high' ? PCFSoftShadowMap : BasicShadowMap;
    }
    this.scene = new Scene();
    this.scene.background = new Color(0xBFE7F5);
    this.scene.fog = new Fog(0xBFE7F5, 70, 140);
    this.camera = new PerspectiveCamera(42, 1, 0.5, 300);
    this.scene.add(new HemisphereLight(0xffffff, 0x6B8F5E, 2.0));
    const sun = new DirectionalLight(0xffffff, 1.7);
    sun.position.set(-14, 30, 18);
    if (this.gfx.shadows) {
      sun.castShadow = true;
      const s = this.gfx.tier === 'high' ? 2048 : 1024;
      sun.shadow.mapSize.set(s, s);
      Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 22, bottom: -22, near: 1, far: 80 });
      sun.shadow.bias = -0.0006;
    }
    this.scene.add(sun);
    this.buildField();
    this.towers = new Map();
    this.arrowsFired = 0;
    this.arrows = [];
    const shaftMat = new MeshLambertMaterial({ color: 0x92400E });
    const tipMat = new MeshLambertMaterial({ color: 0xE2E8F0 });
    const shaftGeo = new CylinderGeometry(0.03, 0.03, 0.8, 5).rotateX(Math.PI / 2);
    const tipGeo = new ConeGeometry(0.07, 0.2, 6).rotateX(Math.PI / 2).translate(0, 0, 0.48);
    const featherGeo = new BoxGeometry(0.16, 0.02, 0.16).translate(0, 0, -0.36);
    for (let i = 0; i < 18; i++) {
      const a = new Group();
      a.add(new Mesh(shaftGeo, shaftMat), new Mesh(tipGeo, tipMat), new Mesh(featherGeo, new MeshLambertMaterial({ color: i % 2 ? 0x6EE7B7 : 0xC4B5FD })));
      a.visible = false;
      this.scene.add(a);
      this.arrows.push({ g: a, on: false, t0: 0, from: new Vector3(), to: new Vector3() });
    }
    this.units = [];
    for (const side of [0, 1]) {
      this.units[side] = {};
      for (const kind of UNIT_IDS) {
        const mesh = new InstancedMesh(unitGeometry(kind, side), new MeshLambertMaterial({ vertexColors: true }), MAX_PER_KIND);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.count = 0;
        mesh.castShadow = this.gfx.shadows;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        this.units[side][kind] = mesh;
      }
    }
    this.floaters = [];   // số sát thương bay lên
    this.spells = [];     // vòng phép đang hiện (sấm 0,6 s, khiên 4 s)
    this.shake = 0;
    this.vt = performance.now() / 1000;   // đồng hồ hiệu ứng (chạy chậm ×0,3 lúc quay chậm đòn cuối)
    this.timeScale = 1;
    this.particles = [];  // bụi + vương miện khi tháp đổ (toạ độ sân)
    this.confettiList = [];  // pháo giấy (toạ độ màn hình)
    this.crownPops = 0;
    this.slow = null;     // quay chậm: { t0, dur, from, to, look0, look1 }
    this.lastBattle = null;
    this.ray = new Raycaster();
    this.ground = new Plane(new Vector3(0, 1, 0), 0);
    this.resize();
  }

  buildField() {
    const grass = new Mesh(new PlaneGeometry(FIELD.W, FIELD.L), new MeshLambertMaterial({ map: fieldTexture() }));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);
    const outer = new Mesh(new PlaneGeometry(160, 160), new MeshLambertMaterial({ color: 0x4D9A55 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.05;
    outer.receiveShadow = true;
    this.scene.add(outer);
    // viền sân thấp
    const rim = new MeshLambertMaterial({ color: 0xF5E9D0 });
    for (const [w, d, x, z] of [[FIELD.W + 0.6, 0.3, 0, -FIELD.L / 2 - 0.15], [FIELD.W + 0.6, 0.3, 0, FIELD.L / 2 + 0.15], [0.3, FIELD.L, -FIELD.W / 2 - 0.15, 0], [0.3, FIELD.L, FIELD.W / 2 + 0.15, 0]]) {
      const m = new Mesh(new BoxGeometry(w, 0.3, d), rim);
      m.position.set(x, 0.15, z);
      m.receiveShadow = true;
      this.scene.add(m);
    }
    // sông
    const water = new Mesh(new PlaneGeometry(FIELD.W + 0.6, FIELD.riverY1 - FIELD.riverY0 + 0.4), new MeshLambertMaterial({ color: 0x38BDF8 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.02;
    this.scene.add(water);
    this.water = water;
    // cầu gỗ
    const plank = new MeshLambertMaterial({ color: 0xB7791F });
    for (const bx of FIELD.bridges) {
      const w = fieldToWorld(bx, 16);
      const deck = new Mesh(new BoxGeometry(FIELD.bridgeHalf * 2, 0.18, 2.4), plank);
      deck.position.set(w.x, 0.12, 0);
      deck.castShadow = true; deck.receiveShadow = true;
      this.scene.add(deck);
      for (const sx of [-1, 1]) {
        const rail = new Mesh(new BoxGeometry(0.12, 0.3, 2.4), new MeshLambertMaterial({ color: 0x7C4A12 }));
        rail.position.set(w.x + sx * FIELD.bridgeHalf, 0.32, 0);
        this.scene.add(rail);
      }
    }
    // vùng thả quân (hiện khi đang cầm thẻ)
    const z0 = fieldToWorld(0, 0.5).z, z1 = fieldToWorld(0, FIELD.riverY0 - 1).z;
    this.zone = new Mesh(new PlaneGeometry(FIELD.W - 1, z0 - z1), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
    this.zone.rotation.x = -Math.PI / 2;
    this.zone.position.set(0, 0.04, (z0 + z1) / 2);
    this.zone.visible = false;
    this.scene.add(this.zone);
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(w, h, false);
    this.aspect = w / h;
    const v = arenaCamera(this.aspect);
    this.camera.fov = v.fov;
    this.camera.aspect = this.aspect;
    this.camera.position.set(...v.pos);
    this.camera.lookAt(...v.target);
    this.camera.updateProjectionMatrix();
    this.camBase = v.pos;
    this.camTarget = v.target;
    this.size = { w, h };
  }

  // all: thẻ phép — thả được cả sân, không hiện vùng nửa sân
  showZone(on, all = false) { this.zone.visible = !!on && !all; }

  // events: sự kiện của trận (drainEvents) để vẽ số sát thương / rung màn hình
  sync(b, events = []) {
    this.lastBattle = b;
    for (const t of b.towers) {
      const id = t.side + t.key;
      let g = this.towers.get(id);
      if (!g) {
        g = towerGroup(t.key, t.side);
        const w = fieldToWorld(t.x, t.y);
        g.position.set(w.x, 0, w.z);
        this.scene.add(g);
        this.towers.set(id, g);
      }
      if (!t.alive && !g.userData.down) {
        // tháp đổ: lún xuống, nghiêng, mái rơi
        g.userData.down = true;
        g.userData.downAt = this.vt;
        if (g.userData.roof) g.userData.roof.visible = false;
        g.userData.flag.visible = false;
        g.userData.archer.visible = false;
      }
    }
    const tnow = performance.now() / 1000, vt = this.vt;
    for (const side of [0, 1]) {
      let list = b.units.filter((u) => u.side === side);
      if (this.gfx.tier === 'low' && list.length > LOW_CAP) {
        list = list.slice().sort((p, q) => Math.abs(p.y - 16) - Math.abs(q.y - 16)).slice(0, LOW_CAP);
      }
      const count = {};
      for (const kind of UNIT_IDS) count[kind] = 0;
      for (const u of list) {
        const mesh = this.units[side][u.kind];
        const i = count[u.kind]++;
        if (i >= MAX_PER_KIND) continue;
        const w = fieldToWorld(u.x, u.y);
        const bob = u.state === 'walk' ? Math.abs(Math.sin(tnow * 9 + u.uid)) * 0.08 : 0;
        const lunge = u.state === 'attack' ? Math.max(0, Math.sin(tnow * 7 + u.uid)) * 0.12 : 0;
        const fly = UNITS[u.kind].flying ? 1.5 + Math.sin(tnow * 3 + u.uid) * 0.12 : 0;
        dummy.position.set(w.x + Math.sin(u.facing) * lunge, fly + bob + (u.wait > 0 ? -0.3 * u.wait : 0), w.z - Math.cos(u.facing) * lunge);
        // hướng sân: facing = atan2(dx, dy) với y đi xa khỏi em = −Z
        dummy.rotation.set(0, Math.PI - u.facing, 0);
        dummy.scale.setScalar((u.wait > 0 ? 1 - 0.5 * u.wait : 1) * (u.kind === 'dragon' ? 1.35 : 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      for (const kind of UNIT_IDS) {
        const mesh = this.units[side][kind];
        mesh.count = Math.min(MAX_PER_KIND, count[kind]);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    for (const e of events) {
      if (e.t === 'hit' && e.target === 'tower') {
        this.floaters.push({ x: e.x, y: e.y, h: 3, text: '-' + Math.round(e.dmg), side: e.side, born: vt });
        if (e.dmg >= 100) this.addShake(0.15);
      } else if (e.t === 'hit' && e.dmg >= 100) this.floaters.push({ x: e.x, y: e.y, h: 1.6, text: '-' + Math.round(e.dmg), side: e.side, born: vt });
      if (e.t === 'towerDown') { this.addShake(0.5); this.burstDust(e, vt); }
      if (e.t === 'shot') this.fireArrow(e, tnow);
      if (e.t === 'heal') this.floaters.push({ x: e.x, y: e.y, h: 1.6, text: '+' + Math.round(e.n), heal: true, born: vt });
      if (e.t === 'spell') this.spells.push({ x: e.x, y: e.y, r: e.r, kind: e.kind, born: vt, life: e.kind === 'zap' ? 0.6 : 4 });
    }
    if (this.floaters.length > 40) this.floaters.splice(0, this.floaters.length - 40);
  }

  // rung màn hình — bỏ khi máy yếu hoặc em bật "giảm chuyển động"
  addShake(s) { if (this.gfx.tier !== 'low' && !noMotion()) this.shake = Math.max(this.shake, s); }

  // tháp đổ: bụi tung quanh chân tháp + vương miện bật lên (toạ độ sân, vẽ trên lớp phủ)
  burstDust(e, vt) {
    const n = countFor(this.gfx.tier, DUST_BASE);
    const big = e.key === 'castle';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, sp = (big ? 2.2 : 1.6) * (0.5 + Math.random());
      this.particles.push({ kind: 'dust', x: e.x, y: e.y, h: 0.3 + Math.random() * 1.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vh: 0.6 + Math.random() * 1.4, born: vt, life: 0.9 + Math.random() * 0.6, r: (big ? 9 : 7) * (0.6 + Math.random() * 0.8), shade: 150 + Math.floor(Math.random() * 60) });
    }
    this.particles.push({ kind: 'crown', x: e.x, y: e.y, h: TOWER_TOP[big ? 'castle' : 'guard'], vx: 0, vy: 0, vh: 2.2, born: vt, life: 1.4, side: e.side });
    this.crownPops++;
    if (this.particles.length > 200) this.particles.splice(0, this.particles.length - 200);
  }

  // pháo giấy rơi từ trên xuống cả màn (gọi khi thắng)
  confetti() {
    const n = countFor(this.gfx.tier, CONFETTI_BASE), { w } = this.size, vt = this.vt;
    for (let i = 0; i < n; i++) {
      this.confettiList.push({ x: Math.random() * w, y: -20 - Math.random() * 160, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 160, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, s: 5 + Math.random() * 6, c: CONFETTI_COLORS[i % CONFETTI_COLORS.length], born: vt, life: 2.6 + Math.random() * 1.2 });
    }
  }

  // quay chậm đòn cuối: camera tiến về lâu đài của bên side trong sec giây, hiệu ứng chạy chậm ×0,3
  focusCastle(side, sec = 1.2) {
    const castle = this.lastBattle && this.lastBattle.towers.find((x) => x.side === side && x.key === 'castle');
    if (!castle) return;
    const c = fieldToWorld(castle.x, castle.y);
    const from = new Vector3(...this.camBase);
    const to = new Vector3(c.x * 0.6, Math.max(8, from.y * 0.55), c.z + (side ? 12 : -12));
    this.slow = { t0: performance.now() / 1000, dur: sec, from, to, look0: new Vector3(...this.camTarget), look1: new Vector3(c.x, 2, c.z) };
    this.timeScale = 0.3;
  }

  slowActive() { return !!this.slow && performance.now() / 1000 - this.slow.t0 < this.slow.dur; }

  // còn gì đang chuyển động (vẽ lại khi tạm dừng / ở màn kết quả chỉ khi cần)
  busy() {
    return this.shake > 0 || this.slowActive() || this.particles.length > 0 || this.confettiList.length > 0 || this.floaters.length > 0 || this.spells.length > 0 || this.arrows.some((a) => a.on);
  }

  // cung thủ trên tháp quay về phía mục tiêu và bắn một mũi tên bay vòng cung (~0,28 giây)
  fireArrow(e, tnow) {
    const g = this.towers.get(e.side + e.key);
    const t = this.lastBattle && this.lastBattle.towers.find((q) => q.side === e.side && q.key === e.key);
    if (!g || !t || g.userData.down) return;
    const archer = g.userData.archer;
    archer.rotation.y = Math.PI - Math.atan2(e.x - t.x, e.y - t.y);
    const a = this.arrows.find((q) => !q.on) || this.arrows.reduce((p, q) => (q.t0 < p.t0 ? q : p));
    archer.getWorldPosition(a.from);
    a.from.y += 0.75;
    const w = fieldToWorld(e.x, e.y);
    a.to.set(w.x, 0.7, w.z);
    a.on = true;
    a.t0 = tnow;
    a.g.visible = true;
    this.arrowsFired++;
  }

  stepArrows() {
    const now = performance.now() / 1000;
    const pos = new Vector3(), ahead = new Vector3();
    for (const a of this.arrows) {
      if (!a.on) continue;
      const k = (now - a.t0) / 0.28;
      if (k >= 1) { a.on = false; a.g.visible = false; continue; }
      const arc = (q) => Math.sin(Math.PI * q) * 1.2;
      pos.lerpVectors(a.from, a.to, k); pos.y += arc(k);
      const k2 = Math.min(1, k + 0.05);
      ahead.lerpVectors(a.from, a.to, k2); ahead.y += arc(k2);
      a.g.position.copy(pos);
      a.g.lookAt(ahead);
    }
  }

  render(dt = 1 / 60) {
    if (this.slow && !this.slowActive()) this.timeScale = 1;
    this.vt += Math.min(0.1, dt) * this.timeScale;
    this.stepArrows();
    if (this.water) this.water.material.color.setHSL(0.55, 0.85, 0.58 + Math.sin(performance.now() / 700) * 0.02);
    // tháp đổ: lún xuống, nghiêng dần trong 0,6 giây
    for (const g of this.towers.values()) {
      if (!g.userData.down || g.userData.fallen) continue;
      const k = Math.min(1, (this.vt - g.userData.downAt) / 0.6), e = 1 - (1 - k) * (1 - k);
      g.scale.set(1 + 0.1 * e, 1 - 0.65 * e, 1 + 0.1 * e);
      g.rotation.z = 0.12 * e;
      if (k >= 1) g.userData.fallen = true;
    }
    if (this.slow) {
      const s = this.slow, k = Math.min(1, (performance.now() / 1000 - s.t0) / s.dur), e = k * k * (3 - 2 * k);
      this.camera.position.lerpVectors(s.from, s.to, e);
      this.camera.lookAt(new Vector3().lerpVectors(s.look0, s.look1, e));
    } else if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const k = this.shake * 0.5;
      this.camera.position.set(this.camBase[0] + (Math.random() - 0.5) * k, this.camBase[1] + (Math.random() - 0.5) * k, this.camBase[2]);
    } else this.camera.position.set(...this.camBase);
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay();
  }

  // thanh máu tháp (luôn hiện) và quân (khi bị thương), số sát thương bay lên
  drawOverlay() {
    const b = this.lastBattle;
    if (!this.overlay || !b) return;
    const { w, h } = this.size;
    const ctx = prepareOverlay(this.overlay, w, h);
    const bar = (x, y, wid, frac, side) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fillRect(x - wid / 2 - 1, y - 1, wid + 2, 7);
      ctx.fillStyle = side ? '#A78BFA' : '#34D399';
      ctx.fillRect(x - wid / 2, y, wid * Math.max(0, frac), 5);
    };
    for (const t of b.towers) {
      if (!t.alive) continue;
      const p = this.project(t.x, t.y, TOWER_TOP[t.key === 'castle' ? 'castle' : 'guard'] + 1.2);
      bar(p.x, p.y, t.key === 'castle' ? 64 : 48, t.hp / t.maxHp, t.side);
    }
    for (const u of b.units) {
      if (u.hp >= u.maxHp) continue;
      const p = this.project(u.x, u.y, (u.kind === 'shield' ? 2.1 : 1.7) + (UNITS[u.kind].flying ? 1.5 : 0));
      bar(p.x, p.y, 26, u.hp / u.maxHp, u.side);
    }
    const now = this.vt;
    // vòng phép: sấm — vòng vàng loé rồi mờ + tia sét; khiên — vòng xanh nét đứt quanh đồng đội
    this.spells = this.spells.filter((sp) => now - sp.born < sp.life);
    for (const sp of this.spells) {
      const k = (now - sp.born) / sp.life;
      const c = this.project(sp.x, sp.y, 0.1), ex = this.project(sp.x + sp.r, sp.y, 0.1), ey = this.project(sp.x, sp.y + sp.r, 0.1);
      const rx = Math.abs(ex.x - c.x), ry = Math.max(4, Math.abs(ey.y - c.y));
      ctx.save();
      if (sp.kind === 'zap') {
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * (0.6 + 0.4 * k), ry * (0.6 + 0.4 * k), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#FEF9C3'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(c.x + 6, c.y - 120); ctx.lineTo(c.x - 8, c.y - 60); ctx.lineTo(c.x + 6, c.y - 55); ctx.lineTo(c.x - 4, c.y); ctx.stroke();
      } else {
        ctx.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 0.9;
        ctx.fillStyle = 'rgba(96, 165, 250, 0.18)';
        ctx.strokeStyle = '#60A5FA'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -now * 30;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.font = '800 16px "Baloo 2", Nunito, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    this.floaters = this.floaters.filter((f) => now - f.born < 0.9);
    for (const f of this.floaters) {
      const k = (now - f.born) / 0.9;
      const p = this.project(f.x, f.y, f.h + k * 1.4);
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0F172A';
      ctx.strokeText(f.text, p.x, p.y);
      ctx.fillStyle = f.heal ? '#86EFAC' : f.side ? '#FDE68A' : '#FCA5A5';
      ctx.fillText(f.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    this.drawParticles(ctx, now);
  }

  drawParticles(ctx, now) {
    this.particles = this.particles.filter((q) => now - q.born < q.life);
    for (const q of this.particles) {
      const a = now - q.born, k = a / q.life;
      if (q.kind === 'dust') {
        const p = this.project(q.x + q.vx * a, q.y + q.vy * a, q.h + q.vh * a);
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.fillStyle = `rgb(${q.shade}, ${q.shade - 18}, ${q.shade - 40})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, q.r * (1 + k * 1.6), 0, Math.PI * 2); ctx.fill();
      } else {
        const p = this.project(q.x, q.y, q.h + q.vh * a - 1.2 * a * a);
        const sc = 1 + 0.4 * Math.sin(Math.min(1, a * 3) * Math.PI);
        ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(sc, sc);
        ctx.fillStyle = '#FBBF24'; ctx.strokeStyle = '#92400E'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(-16, -8); ctx.lineTo(-7, 0); ctx.lineTo(0, -12); ctx.lineTo(7, 0); ctx.lineTo(16, -8); ctx.lineTo(14, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = q.side ? '#A78BFA' : '#34D399';
        ctx.beginPath(); ctx.arc(0, 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    this.confettiList = this.confettiList.filter((q) => now - q.born < q.life && q.y - 40 < this.size.h);
    for (const q of this.confettiList) {
      const a = now - q.born;
      const x = q.x + q.vx * a + Math.sin(a * 3 + q.rot) * 14, y = q.y + q.vy * a;
      ctx.globalAlpha = Math.min(1, (q.life - a) / 0.5);
      ctx.save(); ctx.translate(x, y); ctx.rotate(q.rot + q.vr * a);
      ctx.fillStyle = q.c; ctx.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // toạ độ sân + độ cao -> điểm ảnh trong canvas
  project(x, y, height = 0) {
    const w = fieldToWorld(x, y);
    const v = new Vector3(w.x, height, w.z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.size.w, y: (1 - v.y) / 2 * this.size.h };
  }

  // điểm chạm trên màn hình -> toạ độ sân (null nếu không trúng mặt đất)
  pickField(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = new Vector3();
    if (!this.ray.ray.intersectPlane(this.ground, hit)) return null;
    return worldToField(hit.x, hit.z);
  }

  screenOf(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const p = this.project(x, y, 0);
    return { clientX: r.left + p.x, clientY: r.top + p.y };
  }

  stats() {
    const info = this.renderer.info.render;
    let units = 0;
    for (const side of [0, 1]) for (const k of UNIT_IDS) units += this.units[side][k].count;
    let archers = 0;
    for (const g of this.towers.values()) if (g.userData.archer.visible) archers++;
    return { tier: this.gfx.tier, shadows: !!this.renderer.shadowMap.enabled, pixelRatio: this.renderer.getPixelRatio(), units, drawCalls: info.calls, archers, arrows: this.arrowsFired,
      particles: this.particles.length, crowns: this.crownPops, confetti: this.confettiList.length, slowmo: this.slowActive() };
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); }
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.lastBattle = null;
  }
}
