// Bàn lắp 3D của xưởng VEX IQ tự do (bản 2.21.0-beta.27) — trong gói 3D (dist/view3d.js).
// Mỗi (loại linh kiện, màu, lớp hình) vẽ bằng một InstancedMesh. Bấm / rê chuột: tia trúng chi tiết → mặt bị trúng →
// lỗ gần nhất trên mặt đó (không bắn tia vào từng lỗ, nên mức Thấp không vẽ lỗ vẫn bấm được lỗ).
// Toạ độ xưởng (x phải, y sau, z lên; đơn vị = bước lỗ) → Three.js (x, z, y). Mô hình được nâng để điểm thấp nhất chạm bàn.
// Mức đồ hoạ Thấp: vật liệu Lambert, không bóng, không vẽ lỗ, tối đa 30 khung hình/giây.
import {
  Scene, PerspectiveCamera, Color, Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, MeshLambertMaterial, MeshBasicMaterial, BoxGeometry, PlaneGeometry, HemisphereLight, DirectionalLight, Vector3, Vector2, Raycaster, InstancedMesh, Matrix4, Matrix3, PMREMGenerator, ShadowMaterial, ACESFilmicToneMapping, PCFSoftShadowMap, BackSide, Fog, TubeGeometry, QuadraticBezierCurve3,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeRenderer, gfx3d } from './common.js';
import { studioBackdrop, gridTexture } from './studio.js';
import {
  PALETTE,
} from '../../robot/parts.js';
import { partBox, worldHoles, isFastener } from '../../robot/assembly.js';
import { makeGeos, partMatrix, toThree, chainObject } from './partGeos.js';

const toOurs = (v) => [v.x, v.z, v.y];

export class FreeBuild3D {
  // opts: { onPointer(kind: 'move'|'click', info) } — info: { partId, hole, side } | { partId } | { floor: {x, y} } | null
  constructor(host, opts = {}) {
    this.opts = opts;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fb-gl';
    host.appendChild(this.canvas);
    this.renderer = makeRenderer(this.canvas);
    const g3 = gfx3d();
    this.tier = g3.tier;
    this.low = g3.tier === 'low';
    this.geos = makeGeos(this.low);
    this.mats = new Map();
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(36, 1, 0.3, 400);
    this.camera.position.set(16, 14, 19);
    if (this.low) {
      this.scene.background = new Color('#F1F4F7');
      this.scene.add(new HemisphereLight(0xffffff, 0xC9D3DC, 2.6));
      const sun = new DirectionalLight(0xffffff, 1.6); sun.position.set(-15, 30, 18); this.scene.add(sun);
    } else {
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
        const sc = key.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 5; sc.far = 90;
        key.shadow.radius = 4; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
      }
      this.scene.add(key);
      const rim = new DirectionalLight(0xDCEBFF, 1.1); rim.position.set(16, 10, -20); this.scene.add(rim);
      this.scene.fog = new Fog('#F4F7FA', 55, 110);
    }
    this.floor = new Mesh(new PlaneGeometry(120, 120), this.low ? this.mat('#E3E9EE') : new ShadowMaterial({ opacity: 0.22 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    const grid = new Mesh(new PlaneGeometry(40, 40), new MeshBasicMaterial({ map: gridTexture(), transparent: true, depthWrite: false }));
    grid.rotation.x = -Math.PI / 2; grid.position.y = 0.005;
    this.scene.add(grid);
    this.model = new Group();
    this.ghost = new Group();
    this.marks = new Group();
    this.cables = new Group();
    this.chains = new Group();
    this.chainList = [];
    this.scene.add(this.model, this.ghost, this.marks, this.cables, this.chains);
    this.wireList = [];
    this.ghostOk = new MeshBasicMaterial({ color: '#22C55E', transparent: true, opacity: 0.5, depthWrite: false });
    this.ghostBad = new MeshBasicMaterial({ color: '#EF4444', transparent: true, opacity: 0.5, depthWrite: false });
    this.looseMat = new MeshBasicMaterial({ color: '#F97316', side: BackSide });
    this.selMat = new MeshBasicMaterial({ color: '#2563EB', side: BackSide });
    this.outlineGeo = new BoxGeometry(1, 1, 1);
    this.parts = [];
    this.lift = 0;
    this.lookup = [];
    this.holesDrawn = 0;
    this.instances = 0;
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 70;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(0, 1, 0);
    this.controls.addEventListener('change', () => { this.dirty = true; });
    // màn đăng nhập: robot mẫu tự xoay, không phóng to / thu nhỏ
    if (opts.showcase) { this.controls.autoRotate = true; this.controls.autoRotateSpeed = 1.4; this.controls.enableZoom = false; this.controls.enablePan = false; }
    this.raycaster = new Raycaster();
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      const click = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5;
      down = null;
      if (click && this.opts.onPointer) this.opts.onPointer('click', this.pick(e.clientX, e.clientY));
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (down) return;
      this.lastMove = { x: e.clientX, y: e.clientY };
      if (this.moveQueued) return;
      this.moveQueued = true;
      requestAnimationFrame(() => {
        this.moveQueued = false;
        if (this.lastMove && this.opts.onPointer) this.opts.onPointer('move', this.pick(this.lastMove.x, this.lastMove.y));
      });
    });
    this.canvas.addEventListener('pointerleave', () => { this.lastMove = null; if (this.opts.onPointer) this.opts.onPointer('move', null); });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.active = true;
    this.dirty = true;
    this.last = 0;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  mat(color, kind = 'plastic') {
    const key = kind + color;
    if (this.mats.has(key)) return this.mats.get(key);
    let m;
    if (this.low) m = new MeshLambertMaterial({ color });
    else if (kind === 'metal') m = new MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.32 });
    else if (kind === 'rubber') m = new MeshStandardMaterial({ color, roughness: 0.92, envMapIntensity: 0.4 });
    else if (kind === 'hole') m = new MeshStandardMaterial({ color, roughness: 0.85, envMapIntensity: 0.2 });
    else if (kind === 'glass') m = new MeshPhysicalMaterial({ color, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
    else m = new MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28, envMapIntensity: 0.95 });
    this.mats.set(key, m);
    return m;
  }

  resize() {
    const host = this.canvas.parentElement;
    if (!host) return;
    const w = Math.max(10, host.clientWidth), h = Math.max(10, host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  setActive(on) {
    const was = this.active;
    this.active = on;
    if (on && !was) { this.dirty = true; requestAnimationFrame(this.loop); }
  }

  loop(now) {
    if (!this.active || !this.canvas.isConnected) { this.active = false; return; }
    requestAnimationFrame(this.loop);
    this.controls.update();
    if (!this.dirty || (this.low && now - this.last < 33)) return;
    this.last = now;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }

  clearGroup(g) { for (const c of [...g.children]) { g.remove(c); if (c.isInstancedMesh) c.dispose(); } }

  // parts: chi tiết của robot; opts: { loose: string[], selected }
  // liftFrom: tính độ nâng theo danh sách khác (hướng dẫn lắp: theo cả robot mẫu, để mô hình không nhảy khi gắn bánh)
  setParts(parts, { loose = [], selected = null, liftFrom = null } = {}) {
    this.parts = parts;
    this.clearGroup(this.model);
    this.clearGroup(this.marks);
    let minZ = Infinity, max = [-Infinity, -Infinity, -Infinity], min = [Infinity, Infinity, Infinity];
    for (const p of parts) {
      const b = partBox(p);
      minZ = Math.min(minZ, b.min[2]);
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); }
    }
    if (liftFrom && liftFrom.length) {
      // khung nhìn + độ nâng theo cả robot mẫu
      min = [Infinity, Infinity, Infinity]; max = [-Infinity, -Infinity, -Infinity];
      for (const p of liftFrom) { const b = partBox(p); for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); } }
      minZ = min[2];
    }
    this.lift = parts.length || (liftFrom && liftFrom.length) ? -minZ : 0;
    this.liftFixed = !!(liftFrom && liftFrom.length);
    const buckets = new Map();
    for (const p of parts) {
      const key = p.type + '|' + p.color;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(p);
    }
    this.lookup = [];
    this.holesDrawn = 0;
    this.instances = 0;
    for (const list of buckets.values()) {
      const { type, color } = list[0];
      for (const layer of this.geos(type)) {
        const im = new InstancedMesh(layer.geo, this.mat(layer.color || PALETTE[color], layer.kind), list.length);
        list.forEach((p, i) => im.setMatrixAt(i, partMatrix(p, this.lift)));
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        if (!this.low) { im.castShadow = true; im.receiveShadow = true; }
        im.userData.parts = list;
        this.model.add(im);
        this.instances += list.length;
        if (layer.hole) this.holesDrawn += list.length;
      }
    }
    const outline = (ids, m, grow) => {
      const list = parts.filter((p) => ids.includes(p.id));
      if (!list.length) return;
      const im = new InstancedMesh(this.outlineGeo, m, list.length);
      list.forEach((p, i) => {
        const b = partBox(p);
        const s = [0, 1, 2].map((k) => b.max[k] - b.min[k] + grow);
        const c = [0, 1, 2].map((k) => (b.max[k] + b.min[k]) / 2);
        im.setMatrixAt(i, new Matrix4().makeScale(s[0], s[2], s[1]).setPosition(c[0], c[2] + this.lift, c[1]));
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.raycast = () => {};
      this.marks.add(im);
    };
    outline(loose, this.looseMat, 0.12);
    if (selected) outline([selected], this.selMat, 0.2);
    if (parts.length || this.liftFixed) {
      const c = toThree([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2 + this.lift]);
      if (!this.framed) {
        // lần đầu có chi tiết: nhìn vào giữa mô hình, đứng cách theo cỡ mô hình
        const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
        const dist = Math.min(60, Math.max(9, size * 2.6));
        this.controls.target.copy(c);
        this.camera.position.copy(c).add(new Vector3(16, 14, 19).normalize().multiplyScalar(dist));
        this.controls.update();
        this.framed = true;
      }
    } else this.framed = false;
    this.dirty = true;
  }

  // dây (bản 2.21.0-beta.28): [{ from: [x,y,z], to: [x,y,z], color }] theo toạ độ xưởng — ống cong vồng lên giữa thiết bị và cổng
  setWires(list = []) {
    for (const c of [...this.cables.children]) { this.cables.remove(c); c.geometry.dispose(); c.material.dispose(); }
    this.wireList = list;
    for (const w of list) {
      const a = toThree([w.from[0], w.from[1], w.from[2] + this.lift]);
      const b = toThree([w.to[0], w.to[1], w.to[2] + this.lift]);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y = Math.max(a.y, b.y) + 0.8 + a.distanceTo(b) * 0.2;
      const geo = new TubeGeometry(new QuadraticBezierCurve3(a, mid, b), this.low ? 10 : 24, 0.09, this.low ? 4 : 8, false);
      const m = new Mesh(geo, this.low ? new MeshLambertMaterial({ color: w.color }) : new MeshStandardMaterial({ color: w.color, roughness: 0.55 }));
      m.raycast = () => {};
      this.cables.add(m);
    }
    this.dirty = true;
  }

  // xích / bánh xích: list = [{ pa, pb, kind }] (chi tiết nhông, toạ độ xưởng)
  setChains(list = []) {
    for (const c of [...this.chains.children]) { this.chains.remove(c); c.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
    this.chainList = list;
    if (list.length) this.chains.add(chainObject(list, { low: this.low, lift: this.lift, mat: (c, k) => this.mat(c, k) }));
    this.dirty = true;
  }

  // hình mờ: part = { type, pos, rot } hoặc mảng nhiều chi tiết (null = ẩn), ok = xanh / đỏ
  setGhost(part, ok = true) {
    for (const c of [...this.ghost.children]) this.ghost.remove(c);
    const list = Array.isArray(part) ? part : part ? [part] : [];
    this.ghostState = list.length ? { ok, n: list.length } : null;
    const lift = this.parts.length || this.liftFixed ? this.lift : 0;
    for (const part of list) {
      for (const layer of this.geos(part.type)) {
        if (layer.hole) continue;
        const m = new Mesh(layer.geo, ok ? this.ghostOk : this.ghostBad);
        m.matrixAutoUpdate = false;
        m.matrix.copy(partMatrix(part, lift));
        m.raycast = () => {};
        this.ghost.add(m);
      }
    }
    this.dirty = true;
  }

  // tia chuột → { partId, hole, side } | { partId } | { floor: {x, y} } | null
  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const v = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const hits = this.raycaster.intersectObjects(this.model.children, false);
    let firstPart = null;
    for (const h of hits) {
      const part = h.object.userData.parts && h.object.userData.parts[h.instanceId];
      if (!part) continue;
      if (!firstPart) firstPart = part;
      if (isFastener(part)) continue;
      const target = this.holeAt(part, h);
      if (target) return target;
      return { partId: part.id };
    }
    if (firstPart) return { partId: firstPart.id };
    const f = this.raycaster.intersectObject(this.floor, false)[0];
    if (f) return { floor: { x: f.point.x, y: f.point.z } };
    return null;
  }

  holeAt(part, hit) {
    if (!hit.face) return null;
    const m = new Matrix4();
    hit.object.getMatrixAt(hit.instanceId, m);
    const n = hit.face.normal.clone().applyMatrix3(new Matrix3().setFromMatrix4(m)).normalize();
    const nw = toOurs(n);
    const pt = toOurs(hit.point.clone().sub(new Vector3(0, this.lift, 0)));
    let best = null;
    for (const h of worldHoles(part)) {
      const dn = h.axis[0] * nw[0] + h.axis[1] * nw[1] + h.axis[2] * nw[2];
      if (Math.abs(dn) < 0.9) continue;
      const side = dn > 0 ? 1 : -1;
      if (h.out && h.out !== side) continue;
      const rel = [pt[0] - h.p[0], pt[1] - h.p[1], pt[2] - h.p[2]];
      const along = rel[0] * h.axis[0] + rel[1] * h.axis[1] + rel[2] * h.axis[2];
      if (Math.abs(Math.abs(along) - h.d / 2) > 0.35) continue;
      const perp = Math.hypot(rel[0] - along * h.axis[0], rel[1] - along * h.axis[1], rel[2] - along * h.axis[2]);
      if (perp < 0.7 && (!best || perp < best.dist)) best = { partId: part.id, hole: h.index, side, dist: perp };
    }
    if (!best) return null;
    return { partId: best.partId, hole: best.hole, side: best.side };
  }

  // vị trí màn hình của miệng lỗ (mặt `side`) — kiểm thử / hướng dẫn
  holeScreenPos(partId, hole, side = 1) {
    const part = this.parts.find((p) => p.id === partId);
    const h = part && worldHoles(part)[hole];
    if (!h) return null;
    const s = h.out || side;
    const p = [h.p[0] + h.axis[0] * (h.d / 2) * s, h.p[1] + h.axis[1] * (h.d / 2) * s, h.p[2] + h.axis[2] * (h.d / 2) * s + this.lift];
    const v = toThree(p).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  floorScreenPos(x = 0, y = 0) {
    const v = new Vector3(x, 0, y).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  // nhìn thẳng vào một lỗ (kiểm thử: để miệng lỗ không bị chi tiết khác che)
  lookAt(dir = [1, -1, 1.2]) {
    const t = this.controls.target;
    const d = new Vector3(dir[0], dir[2], dir[1]).normalize().multiplyScalar(this.camera.position.distanceTo(t));
    this.camera.position.copy(t).add(d);
    this.controls.update();
    this.dirty = true;
  }

  stats() {
    return { tier: this.tier, instances: this.instances, drawCalls: this.renderer.info.render.calls, holesDrawn: this.holesDrawn, ghost: this.ghostState, wires: this.wireList.length, chains: this.chainList.length, treads: this.chainList.filter((c) => c.kind === 'tread').length };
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
