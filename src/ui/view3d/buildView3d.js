// Góc nhìn 3D của Xưởng lắp ráp (bản 2.21.0-beta.15; vẽ lại kiểu bản vẽ CAD ở bản 2.21.0-beta.21) — trong gói 3D
// (dist/view3d.js), chỉ tải khi mở xưởng. Dựng robot từ các chi tiết đã lắp (thanh dầm có lỗ, tấm, chốt, cột chống, trục,
// bánh xe, động cơ, bộ não, cảm biến) và hình mờ màu cam (nhấp nháy) của bước hiện tại; bấm vào hình mờ để lắp.
// Dây nối là ống màu từ thiết bị tới cổng. Đơn vị = bước lỗ VEX IQ. Toạ độ chi tiết (x, y, z) -> Three.js (x, z_lên, y).
// Kiểu CAD (tự vẽ, không dùng file CAD của hãng): nhựa bóng có lớp phủ (clearcoat), kim loại cho trục / cột, cao su cho lốp,
// cạnh bo tròn, lỗ xuyên thật, bánh có gai + mâm nan hoa; ánh sáng studio (phòng sáng phản chiếu + đèn chính + đèn viền),
// bóng đổ mềm xuống nền. Mức đồ hoạ Thấp (src/ui/perf.js): vật liệu đơn giản, không bóng đổ.
import {
  Scene, PerspectiveCamera, Color, Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, MeshLambertMaterial, MeshBasicMaterial,
  BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, HemisphereLight, DirectionalLight, Vector3, Vector2, Raycaster,
  CatmullRomCurve3, TubeGeometry, CircleGeometry, InstancedMesh, Object3D, PMREMGenerator, ShadowMaterial, ACESFilmicToneMapping,
  PCFSoftShadowMap, CanvasTexture, SRGBColorSpace, Fog,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeRenderer, gfx3d } from './common.js';
import { PARTS, isWheel } from '../../robot/build.js';

// ---------- vật liệu ----------
let LOW = false; // mức đồ hoạ Thấp: vật liệu Lambert rẻ
const mats = new Map();
function mat(c, kind = 'plastic') {
  const key = kind + c + (LOW ? 'L' : '');
  if (mats.has(key)) return mats.get(key);
  let m;
  if (LOW) m = new MeshLambertMaterial({ color: c });
  else if (kind === 'metal') m = new MeshStandardMaterial({ color: c, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.1 });
  else if (kind === 'rubber') m = new MeshStandardMaterial({ color: c, metalness: 0, roughness: 0.92, envMapIntensity: 0.4 });
  else if (kind === 'glass') m = new MeshPhysicalMaterial({ color: c, metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  else if (kind === 'hole') m = new MeshStandardMaterial({ color: c, metalness: 0, roughness: 0.85, envMapIntensity: 0.2 });
  else m = new MeshPhysicalMaterial({ color: c, metalness: 0, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28, envMapIntensity: 0.95 });
  mats.set(key, m);
  return m;
}
const HOLE_PARTS = new Set(['beam15', 'beam11', 'plate11x15', 'plate6x8']);
const HOLE_DARK = '#2A2F36';

// hộp bo cạnh (bán kính theo cạnh ngắn nhất) — mức Thấp dùng hộp thường
const geoCache = new Map();
function rbox(w, h, d, r) {
  const key = [w, h, d, r].join(',') + (LOW ? 'L' : '');
  if (!geoCache.has(key)) geoCache.set(key, LOW ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)));
  return geoCache.get(key);
}
const keep = (m) => { m.userData.shared = true; return m; }; // hình dùng chung: không giải phóng khi dựng lại
function boxMesh(w, h, d, color, kind, r = 0.12) { const m = new Mesh(rbox(w, h, d, r), typeof color === 'string' ? mat(color, kind) : color); keep(m); return m; }
function cyl(r, h, color, seg = 20, kind) { return new Mesh(new CylinderGeometry(r, r, h, LOW ? Math.min(seg, 12) : seg), typeof color === 'string' ? mat(color, kind) : color); }

// lỗ xuyên: ống tối thấp hơn mặt chi tiết một chút + viền sáng quanh miệng lỗ
function holes(b, horizontal = false) {
  const g = new Group();
  const n = b.w * b.l;
  const tube = new InstancedMesh(new CylinderGeometry(0.24, 0.24, b.h + 0.04, LOW ? 8 : 16), mat(HOLE_DARK, 'hole'), n);
  const o = new Object3D();
  let k = 0;
  for (let i = 0; i < b.w; i++) for (let j = 0; j < b.l; j++) {
    o.position.set(-b.w / 2 + i + 0.5, 0, -b.l / 2 + j + 0.5);
    o.rotation.set(horizontal ? Math.PI / 2 : 0, 0, 0);
    o.updateMatrix();
    tube.setMatrixAt(k++, o.matrix);
  }
  g.add(tube);
  if (!LOW) {
    const rim = new InstancedMesh(new CylinderGeometry(0.3, 0.3, b.h + 0.02, 16, 1, true), mat('#E9ECEF'), n);
    for (let i = 0; i < n; i++) { const m = new Object3D(); tube.getMatrixAt(i, m.matrix); rim.setMatrixAt(i, m.matrix); }
    rim.material = mat('#000000', 'hole'); rim.material.transparent = true; rim.material.opacity = 0.18;
    g.add(rim);
  }
  return g;
}

// bánh xe: lốp cao su có gai + mâm nan hoa sáng màu
function wheel(b, ghostMat) {
  const g = new Group();
  const r = b.h / 2, w = b.w;
  const tire = cyl(r * 0.92, w, ghostMat || mat('#1F2328', 'rubber'), 36);
  tire.rotation.z = Math.PI / 2;
  g.add(tire);
  if (ghostMat) return g;
  const lugs = Math.round(r * 9);
  const lug = new InstancedMesh(new BoxGeometry(w * 0.92, 0.22, 0.34), mat('#15181C', 'rubber'), lugs);
  const o = new Object3D();
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2;
    o.position.set(0, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    o.rotation.set(a, 0, 0);
    o.updateMatrix();
    lug.setMatrixAt(i, o.matrix);
  }
  g.add(lug);
  for (const sx of [-1, 1]) {
    const hub = cyl(r * 0.6, 0.12, '#F1F3F5', 28); hub.rotation.z = Math.PI / 2; hub.position.x = sx * (w / 2 + 0.03); g.add(hub);
    const cap = cyl(r * 0.18, 0.16, '#2F9E44', 16); cap.rotation.z = Math.PI / 2; cap.position.x = sx * (w / 2 + 0.08); g.add(cap);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = boxMesh(0.1, r * 0.42, 0.22, '#CED4DA', 'plastic', 0.04);
      sp.position.set(sx * (w / 2 + 0.1), Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
      sp.rotation.x = a;
      g.add(sp);
    }
  }
  return g;
}

// một chi tiết -> nhóm Three.js đặt đúng chỗ. ghostMat: vật liệu trong suốt (hình mờ)
function partMesh(it, ghostMat) {
  const p = PARTS[it.part];
  const b = it.box;
  const g = new Group();
  const M = (c, kind) => ghostMat || mat(c, kind);
  if (HOLE_PARTS.has(it.part)) {
    g.add(boxMesh(b.w, b.h, b.l, M(p.color), null, Math.min(0.2, b.h * 0.45)));
    if (!ghostMat) g.add(holes(b));
  } else if (it.part === 'pin') {
    g.add(cyl(0.22, b.h, M(p.color), 14));
    if (!ghostMat) { const cap = cyl(0.3, 0.12, M(p.color), 14); cap.position.y = b.h / 2 - 0.06; g.add(cap); }
  } else if (it.part === 'standoff') g.add(cyl(0.3, b.h, M(p.color, 'metal'), 6));
  else if (it.part === 'caster') { g.add(new Mesh(new SphereGeometry(b.w / 2, 24, 16), M('#ADB5BD', 'metal'))); }
  else if (it.part === 'axle') g.add(boxMesh(b.w, b.h, b.l, M('#B8BEC6', 'metal'), null, 0.04));
  else if (isWheel(it.part)) g.add(wheel(b, ghostMat));
  else if (it.part === 'motor') {
    g.add(boxMesh(b.w, b.h, b.l, M('#2B3036'), null, 0.28));
    if (!ghostMat) {
      const s = boxMesh(b.w - 0.4, 0.1, 0.55, '#2F9E44', null, 0.04); s.position.set(0, b.h / 2 + 0.04, -b.l / 2 + 0.5); g.add(s);
      const shaft = cyl(0.32, 0.14, '#F1F3F5', 20); shaft.rotation.z = Math.PI / 2; shaft.position.set(b.w / 2 + 0.06, 0, b.l / 2 - 0.8); g.add(shaft);
      const hex = cyl(0.12, 0.18, HOLE_DARK, 6, 'hole'); hex.rotation.z = Math.PI / 2; hex.position.set(b.w / 2 + 0.08, 0, b.l / 2 - 0.8); g.add(hex);
    }
  } else if (it.part === 'brain') {
    g.add(boxMesh(b.w, b.h, b.l, M('#F4F6F8'), null, 0.35));
    if (!ghostMat) {
      const scr = boxMesh(b.w - 1.1, 0.08, b.l * 0.36, '#0F1720', 'glass', 0.04); scr.position.set(0, b.h / 2 + 0.03, -b.l / 2 + 0.6 + b.l * 0.18); g.add(scr);
      const btn = cyl(0.5, 0.18, '#2F9E44', 24); btn.position.set(0, b.h / 2 + 0.08, b.l / 2 - 1.1); g.add(btn);
      for (const sx of [-1, 1]) { const k = cyl(0.26, 0.14, '#ADB5BD', 18); k.position.set(sx * 1.1, b.h / 2 + 0.06, b.l / 2 - 1.1); g.add(k); }
      // hàng cổng cắm hai bên
      for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
        const port = boxMesh(0.08, 0.36, 0.55, HOLE_DARK, 'hole', 0.03); port.position.set(sx * (b.w / 2 + 0.01), 0, -b.l / 2 + 0.6 + i * 0.95); g.add(port);
      }
    }
  } else if (it.part === 'touchled') {
    g.add(boxMesh(b.w, b.h * 0.5, b.l, M('#3B4148'), null, 0.2));
    const d = new Mesh(new SphereGeometry(0.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#FFD43B', 'glass'));
    d.position.y = b.h * 0.25;
    g.add(d);
  } else if (it.part === 'bumper') {
    g.add(boxMesh(b.w, b.h, b.l, M('#30353B'), null, 0.18));
    const f = boxMesh(b.w - 0.3, b.h - 0.2, 0.3, M('#E03131'), null, 0.1); f.position.z = -b.l / 2 - 0.1; g.add(f);
  } else if (it.part === 'claw') {
    const body = boxMesh(b.w - 1, b.h, b.l / 2, M('#30353B'), null, 0.18); body.position.z = b.l / 4; g.add(body);
    for (const sx of [-1, 1]) { const f = boxMesh(0.35, b.h * 0.7, b.l * 0.75, M('#9AA2AB', 'metal'), null, 0.08); f.position.set(sx * (b.w / 2 - 0.3), 0, -b.l / 8); g.add(f); }
  } else if (it.part === 'optical') {
    g.add(boxMesh(b.w, b.h, b.l, M(p.color), null, 0.16));
    if (!ghostMat) { const lens = cyl(0.3, 0.1, '#0F1720', 18, 'glass'); lens.position.y = -b.h / 2 - 0.05; g.add(lens); }
  } else g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
  g.position.set(b.x, b.z, b.y);
  if (!ghostMat && !LOW) g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// nền studio: trắng ở giữa, xám xanh rất nhạt ra rìa (như ảnh chụp sản phẩm)
export function studioBackdrop() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#E8EEF3'); gr.addColorStop(0.55, '#FBFCFD'); gr.addColorStop(1, '#EEF2F5');
  x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

// lưới mảnh (mỗi ô = 1 lỗ, đậm hơn mỗi 5 ô), mờ dần ra rìa
export function gridTexture() {
  const N = 40, px = 1024, c = document.createElement('canvas'); c.width = c.height = px;
  const x = c.getContext('2d');
  for (let i = 0; i <= N; i++) {
    const v = Math.round((i / N) * px) + 0.5;
    x.strokeStyle = i % 5 === 0 ? 'rgba(71,103,138,.28)' : 'rgba(71,103,138,.12)';
    x.lineWidth = i % 5 === 0 ? 2 : 1;
    x.beginPath(); x.moveTo(v, 0); x.lineTo(v, px); x.moveTo(0, v); x.lineTo(px, v); x.stroke();
  }
  x.globalCompositeOperation = 'destination-in';
  const rg = x.createRadialGradient(px / 2, px / 2, px * 0.12, px / 2, px / 2, px / 2);
  rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = rg; x.fillRect(0, 0, px, px);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class BuildView3D {
  // opts: { onPickGhost() }
  constructor(host, opts = {}) {
    this.opts = opts;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'bd-3d-gl';
    host.appendChild(this.canvas);
    this.renderer = makeRenderer(this.canvas);
    const g3 = gfx3d();
    LOW = g3.tier === 'low';
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(36, 1, 0.5, 400);
    this.camera.position.set(17, 15, 21);
    if (LOW) {
      this.scene.background = new Color('#F1F4F7');
      this.scene.add(new HemisphereLight(0xffffff, 0xC9D3DC, 2.6));
      const sun = new DirectionalLight(0xffffff, 1.6); sun.position.set(-15, 30, 18); this.scene.add(sun);
    } else {
      // ánh sáng studio: phòng sáng phản chiếu (PMREM, tạo một lần) + đèn chính có bóng đổ + đèn viền phía sau
      const r = this.renderer;
      r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      const pm = new PMREMGenerator(r);
      this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
      this.scene.environment = this.env;
      this.scene.background = studioBackdrop();
      this.scene.add(new HemisphereLight(0xffffff, 0xDDE3EA, 0.55));
      const key = new DirectionalLight(0xffffff, 2.2);
      key.position.set(-14, 28, 16);
      if (g3.shadows) {
        r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap;
        key.castShadow = true;
        key.shadow.mapSize.set(g3.tier === 'high' ? 2048 : 1024, g3.tier === 'high' ? 2048 : 1024);
        const sc = key.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 5; sc.far = 80;
        key.shadow.radius = 4; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
      }
      this.scene.add(key);
      const rim = new DirectionalLight(0xDCEBFF, 1.1); rim.position.set(16, 10, -20); this.scene.add(rim);
    }
    // nền: bóng đổ mềm trên nền trắng + lưới mảnh như bàn vẽ kỹ thuật
    const floor = new Mesh(new PlaneGeometry(80, 80), LOW ? mat('#E3E9EE') : new ShadowMaterial({ opacity: 0.22 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    const grid = new Mesh(new PlaneGeometry(40, 40), new MeshBasicMaterial({ map: gridTexture(), transparent: true, depthWrite: false }));
    grid.rotation.x = -Math.PI / 2; grid.position.y = 0.005;
    this.scene.add(grid);
    if (!LOW) this.scene.fog = new Fog('#F4F7FA', 45, 95);
    this.robot = new Group();
    this.ghosts = new Group();
    this.wires = new Group();
    this.scene.add(this.robot, this.ghosts, this.wires);
    this.ghostMat = new MeshBasicMaterial({ color: '#FD7E14', transparent: true, opacity: 0.45, depthWrite: false });
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 55;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(0, 2.5, 0);
    // thẻ trưng bày (màn đăng nhập): tự xoay chậm, không phóng to, vẫn kéo xoay được
    if (opts.showcase) {
      this.controls.autoRotate = true; this.controls.autoRotateSpeed = 1.4;
      this.controls.enableZoom = false;
      this.camera.position.set(15, 11, 17);
      this.controls.target.set(0, 2.2, 0);
    }
    this.raycaster = new Raycaster();
    // bấm (không kéo) vào hình mờ -> lắp
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down = null; return; }
      down = null;
      if (this.pickGhost(e.clientX, e.clientY) >= 0 && this.opts.onPickGhost) this.opts.onPickGhost();
    });
    this.canvas.addEventListener('pointermove', (e) => { this.canvas.style.cursor = this.pickGhost(e.clientX, e.clientY) >= 0 ? 'pointer' : 'grab'; });
    this.active = true;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  resize() {
    const host = this.canvas.parentElement;
    if (!host) return;
    const w = Math.max(10, host.clientWidth), h = Math.max(10, host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setActive(on) {
    const was = this.active;
    this.active = on;
    if (on && !was) requestAnimationFrame(this.loop);
  }

  loop(now) {
    if (!this.active || !this.canvas.isConnected) { this.active = false; return; }
    this.ghostMat.opacity = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin((now || 0) / 260));
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.loop);
  }

  // chỉ số hình mờ dưới con trỏ (-1 nếu không có)
  pickGhost(clientX, clientY) {
    if (!this.ghosts.children.length) return -1;
    const r = this.canvas.getBoundingClientRect();
    const v = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const hit = this.raycaster.intersectObjects(this.ghosts.children, true)[0];
    if (!hit) return -1;
    let o = hit.object;
    while (o && o.parent !== this.ghosts) o = o.parent;
    return o ? this.ghosts.children.indexOf(o) : -1;
  }

  // vị trí màn hình của tâm một hình mờ (kiểm thử / hướng dẫn)
  ghostScreenPos(i = 0) {
    const g = this.ghosts.children[i];
    if (!g) return null;
    const v = g.position.clone().project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  clear(group) {
    for (const c of [...group.children]) {
      group.remove(c);
      c.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    }
  }

  // sc: { placed: [...], ghosts: [...], wires: [{ from, to, color }] }
  update(sc) {
    this.clear(this.robot);
    this.clear(this.ghosts);
    this.clear(this.wires);
    for (const it of sc.placed) this.robot.add(partMesh(it));
    for (const it of sc.ghosts) this.ghosts.add(partMesh(it, this.ghostMat));
    for (const w of sc.wires) {
      const a = new Vector3(w.from.x, w.from.z + w.from.h / 2, w.from.y);
      const b = new Vector3(w.to.x, w.to.z + 0.4, w.to.y);
      const mid = new Vector3((a.x + b.x) / 2 + (b.x < 0 ? -1.5 : 1.5), Math.max(a.y, b.y) + 2.2, (a.z + b.z) / 2);
      this.wires.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([a, mid, b]), 24, 0.13, LOW ? 6 : 10, false), mat(w.color)));
    }
  }

  destroy() {
    this.active = false;
    this.ro.disconnect();
    this.controls.dispose();
    if (this.env) this.env.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
