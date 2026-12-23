// Góc nhìn 3D của Xưởng lắp ráp (bản 2.21.0-beta.15) — trong gói 3D (dist/view3d.js), chỉ tải khi mở xưởng.
// Dựng robot từ các chi tiết đã lắp (thanh dầm có lỗ, tấm, chốt, cột chống, trục, bánh xe, động cơ, bộ não, cảm biến)
// và hình mờ màu cam (nhấp nháy) của bước hiện tại; bấm vào hình mờ để lắp. Dây nối là ống màu từ thiết bị tới cổng.
// Đơn vị = bước lỗ VEX IQ. Toạ độ chi tiết (x, y, z) -> Three.js (x, z_lên, y).
import {
  Scene, PerspectiveCamera, Color, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, BoxGeometry, CylinderGeometry, SphereGeometry,
  AmbientLight, DirectionalLight, Vector3, Vector2, Raycaster, CatmullRomCurve3, TubeGeometry, CircleGeometry, InstancedMesh, Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeRenderer } from './common.js';
import { PARTS, isWheel } from '../../robot/build.js';

const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, new MeshLambertMaterial({ color: c })); return mats.get(c); };
const HOLE_PARTS = new Set(['beam15', 'beam11', 'plate11x15', 'plate6x8']);

function boxMesh(w, h, d, color) { return new Mesh(new BoxGeometry(w, h, d), typeof color === 'string' ? mat(color) : color); }
function cyl(r, h, color, seg = 20) { return new Mesh(new CylinderGeometry(r, r, h, seg), typeof color === 'string' ? mat(color) : color); }

// một chi tiết -> nhóm Three.js đặt đúng chỗ. ghostMat: vật liệu trong suốt (hình mờ)
function partMesh(it, ghostMat) {
  const p = PARTS[it.part];
  const b = it.box;
  const g = new Group();
  const M = (c) => ghostMat || c;
  if (HOLE_PARTS.has(it.part)) {
    g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
    if (!ghostMat) {
      // lỗ trên mặt: đĩa tối, vẽ hàng loạt
      const n = b.w * b.l;
      const holes = new InstancedMesh(new CircleGeometry(0.2, 10), mat('#6C757D'), n);
      const o = new Object3D();
      let k = 0;
      for (let i = 0; i < b.w; i++) for (let j = 0; j < b.l; j++) {
        o.position.set(-b.w / 2 + i + 0.5, b.h / 2 + 0.01, -b.l / 2 + j + 0.5);
        o.rotation.set(-Math.PI / 2, 0, 0);
        o.updateMatrix();
        holes.setMatrixAt(k++, o.matrix);
      }
      g.add(holes);
    }
  } else if (it.part === 'pin') g.add(cyl(0.25, b.h, M(p.color), 12));
  else if (it.part === 'standoff') g.add(cyl(0.3, b.h, M(p.color), 6));
  else if (it.part === 'caster') { const s = new Mesh(new SphereGeometry(b.w / 2, 16, 12), M(p.color)); g.add(s); }
  else if (it.part === 'axle') g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
  else if (isWheel(it.part)) {
    const r = b.h / 2;
    const tire = cyl(r, b.w, M('#212529'), 28);
    tire.rotation.z = Math.PI / 2;
    g.add(tire);
    if (!ghostMat) { const hub = cyl(r * 0.5, b.w + 0.05, '#ADB5BD', 20); hub.rotation.z = Math.PI / 2; g.add(hub); }
  } else if (it.part === 'motor') {
    g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
    if (!ghostMat) { const s = boxMesh(b.w - 0.3, 0.12, 0.5, '#2F9E44'); s.position.set(0, b.h / 2 + 0.06, -b.l / 2 + 0.45); g.add(s); }
  } else if (it.part === 'brain') {
    g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
    if (!ghostMat) {
      const scr = boxMesh(b.w - 1, 0.08, b.l * 0.4, '#1B2733'); scr.position.set(0, b.h / 2 + 0.04, -b.l / 2 + 0.5 + b.l * 0.2); g.add(scr);
      const btn = cyl(0.45, 0.2, '#2F9E44'); btn.position.set(0, b.h / 2 + 0.1, b.l / 2 - 1); g.add(btn);
    }
  } else if (it.part === 'touchled') {
    g.add(boxMesh(b.w, b.h * 0.5, b.l, M('#495057')));
    const d = new Mesh(new SphereGeometry(0.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#FFD43B'));
    d.position.y = b.h * 0.25;
    g.add(d);
  } else if (it.part === 'bumper') {
    g.add(boxMesh(b.w, b.h, b.l, M('#343A40')));
    const f = boxMesh(b.w - 0.3, b.h - 0.2, 0.3, M('#E03131')); f.position.z = -b.l / 2 - 0.1; g.add(f);
  } else if (it.part === 'claw') {
    const body = boxMesh(b.w - 1, b.h, b.l / 2, M('#343A40')); body.position.z = b.l / 4; g.add(body);
    for (const sx of [-1, 1]) { const f = boxMesh(0.35, b.h * 0.7, b.l * 0.75, M('#868E96')); f.position.set(sx * (b.w / 2 - 0.3), 0, -b.l / 8); g.add(f); }
  } else if (it.part === 'optical') {
    g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
    if (!ghostMat) { const lens = cyl(0.3, 0.1, '#F8F9FA', 14); lens.position.y = -b.h / 2 - 0.05; g.add(lens); }
  } else g.add(boxMesh(b.w, b.h, b.l, M(p.color)));
  g.position.set(b.x, b.z, b.y);
  return g;
}

export class BuildView3D {
  // opts: { onPickGhost() }
  constructor(host, opts = {}) {
    this.opts = opts;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'bd-3d-gl';
    host.appendChild(this.canvas);
    this.renderer = makeRenderer(this.canvas);
    this.scene = new Scene();
    this.scene.background = new Color('#EEF6F1');
    this.camera = new PerspectiveCamera(38, 1, 0.5, 400);
    this.camera.position.set(17, 15, 21);
    this.scene.add(new AmbientLight(0xffffff, 1.55));
    const sun = new DirectionalLight(0xffffff, 2.1);
    sun.position.set(-15, 30, 18);
    this.scene.add(sun);
    const floor = new Mesh(new CircleGeometry(19, 48), mat('#DDEFE4'));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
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
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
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
      this.wires.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([a, mid, b]), 24, 0.13, 6, false), mat(w.color)));
    }
  }

  destroy() {
    this.active = false;
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
