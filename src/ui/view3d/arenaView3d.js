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

// hình một quân (cao khoảng 1–2 ô), chân ở y = 0, mặt nhìn về +Z cục bộ (xoay theo hướng đi khi vẽ)
function unitGeometry(kind, side) {
  const t = TEAM[side];
  const bug = side === 1;
  const head = bug ? t.light : SKIN;
  const eye = bug ? 0xEF4444 : EYE;
  const P = [];
  const eyes = (y, z, gap = 0.12, r = 0.06) => {
    P.push(part(new SphereGeometry(r, 8, 6), eye, [-gap, y, z]), part(new SphereGeometry(r, 8, 6), eye, [gap, y, z]));
  };
  const antennae = (y, s = 1) => {
    if (!bug) return;
    for (const sx of [-1, 1]) {
      P.push(part(new CylinderGeometry(0.025 * s, 0.025 * s, 0.35 * s, 5), t.dark, [sx * 0.12 * s, y + 0.16 * s, 0], { rz: -sx * 0.4 }));
      P.push(part(new SphereGeometry(0.06 * s, 8, 6), 0xF472B6, [sx * 0.2 * s, y + 0.32 * s, 0]));
    }
  };
  switch (kind) {
    case 'knight':
      P.push(part(new BoxGeometry(0.62, 0.55, 0.42), t.main, [0, 0.42, 0]));
      P.push(part(new BoxGeometry(0.18, 0.28, 0.2), t.dark, [-0.17, 0.12, 0]), part(new BoxGeometry(0.18, 0.28, 0.2), t.dark, [0.17, 0.12, 0]));
      P.push(part(new SphereGeometry(0.34, 14, 10), head, [0, 0.98, 0]));
      if (!bug) P.push(part(new BoxGeometry(0.72, 0.2, 0.72), STEEL, [0, 1.2, 0]), part(new BoxGeometry(0.1, 0.24, 0.1), t.light, [0, 1.38, 0]));
      eyes(0.98, 0.3);
      P.push(part(new BoxGeometry(0.08, 0.7, 0.08), STEEL, [0.42, 0.6, 0.16], { rx: 0.5 }));
      P.push(part(new BoxGeometry(0.32, 0.42, 0.07), t.light, [-0.4, 0.48, 0.12]));
      antennae(1.2);
      break;
    case 'archer':
      P.push(part(new CylinderGeometry(0.22, 0.3, 0.6, 10), t.main, [0, 0.36, 0]));
      P.push(part(new SphereGeometry(0.28, 14, 10), head, [0, 0.86, 0]));
      if (!bug) P.push(part(new ConeGeometry(0.34, 0.42, 10), t.dark, [0, 1.12, -0.02]));
      eyes(0.86, 0.25, 0.1, 0.05);
      P.push(part(new TorusGeometry(0.34, 0.03, 6, 14, Math.PI), WOOD, [0.36, 0.56, 0.1], { ry: Math.PI / 2 }));
      antennae(1.06, 0.8);
      break;
    case 'shield':
      P.push(part(new BoxGeometry(1.05, 0.9, 0.85), bug ? t.dark : 0x94A3B8, [0, 0.72, 0]));
      P.push(part(new BoxGeometry(0.3, 0.32, 1.0), 0x334155, [-0.46, 0.18, 0]), part(new BoxGeometry(0.3, 0.32, 1.0), 0x334155, [0.46, 0.18, 0]));
      P.push(part(new BoxGeometry(1.25, 1.05, 0.12), t.main, [0, 0.8, 0.5]));
      P.push(part(new BoxGeometry(0.5, 0.18, 0.04), WHITE, [0, 1.05, 0.57]));
      P.push(part(new BoxGeometry(0.55, 0.35, 0.5), t.light, [0, 1.35, -0.05]));
      eyes(1.38, 0.2, 0.13, 0.07);
      antennae(1.5, 1.2);
      break;
    case 'mage':
      P.push(part(new ConeGeometry(0.42, 0.95, 12), t.main, [0, 0.47, 0]));
      P.push(part(new SphereGeometry(0.3, 14, 10), head, [0, 1.02, 0]));
      if (!bug) P.push(part(new ConeGeometry(0.32, 0.6, 12), t.dark, [0, 1.48, 0]));
      eyes(1.02, 0.27, 0.11, 0.055);
      P.push(part(new TorusGeometry(0.22, 0.05, 8, 18), 0xFBBF24, [0, bug ? 1.45 : 1.9, 0], { rx: Math.PI / 2 }));
      P.push(part(new CylinderGeometry(0.03, 0.03, 1.1, 5), WOOD, [0.38, 0.6, 0.05]));
      antennae(1.25, 0.9);
      break;
    case 'pixels':
      P.push(part(new BoxGeometry(0.42, 0.42, 0.42), t.main, [0, 0.24, 0]));
      P.push(part(new BoxGeometry(0.2, 0.2, 0.06), WHITE, [0, 0.3, 0.22]));
      eyes(0.32, 0.25, 0.08, 0.04);
      antennae(0.45, 0.6);
      break;
    case 'cart':
      P.push(part(new BoxGeometry(0.9, 0.42, 1.25), bug ? t.dark : WOOD, [0, 0.42, 0]));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(new CylinderGeometry(0.22, 0.22, 0.12, 12), 0x1F2937, [sx * 0.5, 0.22, sz * 0.4], { rz: Math.PI / 2 }));
      P.push(part(new ConeGeometry(0.32, 0.55, 4), t.main, [0, 0.5, 0.85], { rx: Math.PI / 2 }));
      P.push(part(new BoxGeometry(0.5, 0.36, 0.45), t.light, [0, 0.8, -0.25]));
      eyes(0.84, -0.02, 0.12, 0.06);
      antennae(1.0, 0.9);
      break;
    default:
      P.push(part(new BoxGeometry(0.5, 0.8, 0.5), t.main, [0, 0.4, 0]));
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
  const roof = new Mesh(new ConeGeometry(r * 0.78, castle ? 1.4 : 1.0, castle ? 8 : 6), dark);
  roof.position.y = h + (castle ? 0.9 : 0.7);
  g.add(roof);
  const pole = new Mesh(new CylinderGeometry(0.04, 0.04, 1.0, 5), new MeshLambertMaterial({ color: 0x475569 }));
  pole.position.y = TOWER_TOP[castle ? 'castle' : 'guard'] + 0.1;
  g.add(pole);
  const flag = new Mesh(new BoxGeometry(0.5, 0.3, 0.03), new MeshLambertMaterial({ color: t.flag }));
  flag.position.set(0.27, pole.position.y + 0.32, 0);
  g.add(flag);
  // "mắt" cổng: ô tối kiểu dấu <> của code
  const door = new Mesh(new BoxGeometry(0.6, 0.8, 0.05), new MeshLambertMaterial({ color: 0x334155 }));
  door.position.set(0, 0.4, (side ? -1 : 1) * r * 1.05);
  g.add(door);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { flag, roof };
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
    this.shake = 0;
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
    this.size = { w, h };
  }

  showZone(on) { this.zone.visible = !!on; }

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
        g.scale.set(1.1, 0.35, 1.1);
        g.rotation.z = 0.12;
        g.userData.roof.visible = false;
        g.userData.flag.visible = false;
      }
    }
    const tnow = performance.now() / 1000;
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
        dummy.position.set(w.x + Math.sin(u.facing) * lunge, bob + (u.wait > 0 ? -0.3 * u.wait : 0), w.z - Math.cos(u.facing) * lunge);
        // hướng sân: facing = atan2(dx, dy) với y đi xa khỏi em = −Z
        dummy.rotation.set(0, Math.PI - u.facing, 0);
        dummy.scale.setScalar(u.wait > 0 ? 1 - 0.5 * u.wait : 1);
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
      if (e.t === 'hit' && e.target === 'tower') this.floaters.push({ x: e.x, y: e.y, h: 3, text: '-' + Math.round(e.dmg), side: e.side, born: tnow });
      else if (e.t === 'hit' && e.dmg >= 100) this.floaters.push({ x: e.x, y: e.y, h: 1.6, text: '-' + Math.round(e.dmg), side: e.side, born: tnow });
      if (e.t === 'towerDown') this.shake = 0.5;
    }
    if (this.floaters.length > 40) this.floaters.splice(0, this.floaters.length - 40);
  }

  render(dt = 1 / 60) {
    if (this.water) this.water.material.color.setHSL(0.55, 0.85, 0.58 + Math.sin(performance.now() / 700) * 0.02);
    if (this.shake > 0) {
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
      const p = this.project(u.x, u.y, u.kind === 'shield' ? 2.1 : 1.7);
      bar(p.x, p.y, 26, u.hp / u.maxHp, u.side);
    }
    const now = performance.now() / 1000;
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
      ctx.fillStyle = f.side ? '#FDE68A' : '#FCA5A5';
      ctx.fillText(f.text, p.x, p.y);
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
    return { tier: this.gfx.tier, shadows: !!this.renderer.shadowMap.enabled, pixelRatio: this.renderer.getPixelRatio(), units, drawCalls: info.calls };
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
