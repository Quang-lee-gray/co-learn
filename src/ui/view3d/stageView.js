// Sân khấu 3D của Level 2 (Scratch) — bản 2.16 "thế giới mặt đất", như đang xem phim hoạt hình: sân khấu trải thành
// khoảng sân trên mặt đất (x: trái / phải, y: phía trước / phía sau — src/view3d/stageScene.js), quanh là thế giới 3D theo
// phông (src/ui/view3d/stageWorld.js), ảnh phông thành tranh toàn cảnh bao quanh ở xa. Mỗi nhân vật là một khối 3D "phồng"
// dựng từ chính ảnh trang phục (src/view3d/inflate.js), đứng trên mặt đất, luôn quay mặt về camera (xoay góc nào cũng không
// mỏng như tờ giấy), đổ bóng thật xuống đất. Bấm / kéo nhân vật, cảm biến chuột dùng điểm trên mặt đất đổi ra toạ độ sân khấu.
// Ảnh không đọc được điểm ảnh (hiếm) thì nhân vật hiện thành tấm bìa phẳng.
// Cùng giao diện với StageCanvas: setScene, draw, dirty, toStage. Kéo trên chỗ trống để xoay góc quay, lăn chuột để phóng to.
// Góc "ngắm nhân vật": camera tới sát nhân vật đang chọn (hoặc nhân vật vừa nhấp đúp), xoay được trọn vòng quanh nhân vật,
// khi chương trình chạy thì camera đi theo nhân vật.
import {
  Scene, PerspectiveCamera, Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
  BufferGeometry, BufferAttribute, Vector3, Vector2, Raycaster, Plane, MOUSE, TOUCH,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { spriteCards, stageCamera, focusCamera, faceYaw, groundToStage, STAGE_CAMERAS, STAGE_W, STAGE_H } from '../../view3d/stageScene.js';
import { inflateMask, inflateGrid } from '../../view3d/inflate.js';
import { makeRenderer, canvasTexture, CameraRig, drawBubble, prepareOverlay, measureCanvas, roundRectPath } from './common.js';
import { StageWorld } from './stageWorld.js';
import { buildMascot, setMascotPose, setMascotMotion, setMascotId, MASCOT_LIB, MASCOT_HALF_DEPTH } from './mascot3d.js';

const BG = '#D9E0EC';
// trang phục đang mặc: { lib, i } (trang phục thư viện) hoặc { img } (ảnh tự vẽ / tải lên) — như costumeRefs của studio/assets.js
function currentCostume(sp) {
  const list = Array.isArray(sp.costumes) && sp.costumes.length ? sp.costumes : null;
  if (!list) return { lib: sp.lib, i: sp.costume || 0 };
  return list[Math.max(0, Math.min(list.length - 1, sp.costume || 0))] || null;
}
const unitPlane = new PlaneGeometry(1, 1);
const emptyGeo = new BufferGeometry();
const CACHE_MAX = 150;
const AMBIENT_MS = 33;   // chỉ có hiệu ứng không khí / nhân vật thở: vẽ tối đa ~30 hình mỗi giây (máy yếu vẫn nhẹ)

// mã số ngắn cho mỗi ảnh (ảnh tự vẽ / tải lên có địa chỉ dữ liệu rất dài — không ghép vào khoá mỗi khung hình)
const imgIds = new WeakMap();
let nextImgId = 1;
function imgId(img) {
  let id = imgIds.get(img);
  if (!id) { id = nextImgId++; imgIds.set(img, id); }
  return id;
}

// lưới độ trong suốt của ảnh trang phục tại các đỉnh lưới (điểm ảnh (i, j) của canvas có tâm ở đỉnh (i, j))
function sampleAlpha(img, cos, grid) {
  const W = grid.nx + 1, H = grid.ny + 1;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, grid.pad + 0.5, grid.pad + 0.5, cos.w / grid.step, cos.h / grid.step);
  const d = ctx.getImageData(0, 0, W, H).data;
  const a = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) a[k] = d[k * 4 + 3] / 255;
  return a;
}

export class StageView3D {
  // opts: costumeImage(sprite, onload) -> { img, cos } | null; backdropImage(id, onload, assets) -> img;
  //       penCanvas() -> canvas nét bút (960 × 720) của sân khấu 2D; onModeChange(mode)
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = opts;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'st-canvas3d';
    this.canvas.tabIndex = 0;
    this.overlay = document.createElement('canvas');
    this.overlay.className = 'st-overlay3d';
    container.prepend(this.canvas, this.overlay);   // nằm dưới các nút nổi trên sân
    this.renderer = makeRenderer(this.canvas);
    this.scene = new Scene();
    this.scene.background = new Color(BG);
    this.camera = new PerspectiveCamera(30, STAGE_W / STAGE_H, 1, 6000);
    // phông nền + nét bút
    this.bdCanvas = document.createElement('canvas');
    this.bdCanvas.width = STAGE_W * 2;
    this.bdCanvas.height = STAGE_H * 2;
    this.bdTex = canvasTexture(this.bdCanvas, this.renderer);
    // thế giới quanh sân khấu: trời, đất tới chân trời, phông soi gương hai bên, ánh sáng phim + bóng đổ, hạt không khí
    this.world = new StageWorld(this.scene, this.renderer, this.bdTex);
    this.lastFrame = 0;
    this.cardsGroup = new Group();
    this.scene.add(this.cardsGroup);
    this.cards = new Map();
    this.texCache = new Map();
    this.solidCache = new Map();
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minPolarAngle = 0.5;   // cao nhất ~60° — nhân vật đứng thẳng vẫn thấy rõ
    this.controls.maxPolarAngle = 1.45;   // không chui xuống dưới mặt đất
    this.controls.maxDistance = 2500;     // vẫn ở trong bức tranh toàn cảnh
    this.controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
    this.controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('start', () => { if (this.tour) this.setTour(false); });   // chạm vào là dừng tự xoay
    this.tour = false;
    this.rig = new CameraRig(this.camera, this.controls);
    this.mode = 'front';
    this.applyLimits();
    this.focusId = null;
    this.focusPending = false;
    this.focusPos = null;
    this.raycaster = new Raycaster();
    this.active = false;
    this.dirty = true;
    this.renders = 0;
    this.redraw = () => { this.dirty = true; };
    // nhấp đúp vào nhân vật: ngắm nhân vật đó; nhấp đúp chỗ trống: về góc phía trước. Nghe ở khung sân khấu (không phải
    // canvas): bấm vào nhân vật thì sân khấu giữ con trỏ để kéo, sự kiện nhấp đúp khi đó đến thẳng khung sân khấu.
    container.addEventListener('dblclick', (e) => {
      if (!this.active || (e.target.closest && e.target.closest('.st-view3d'))) return;
      const hit = this.pick(e.clientX, e.clientY);
      this.setMode(hit ? 'focus' : 'front', false, hit ? hit.id : null);
      if (this.opts.onModeChange) this.opts.onModeChange(this.mode);
    });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.rig.jump(stageCamera('front', this.aspect()));
  }

  aspect() { return this.W / this.H; }

  resize() {
    const r = this.container.getBoundingClientRect();
    this.W = Math.max(80, r.width);
    this.H = Math.max(60, r.height);
    this.renderer.setSize(this.W, this.H, false);
    for (const el of [this.canvas, this.overlay]) { el.style.width = this.W + 'px'; el.style.height = this.H + 'px'; }
    this.camera.aspect = this.aspect();
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  setActive(on) {
    this.active = on;
    this.canvas.hidden = !on;
    this.overlay.hidden = !on;
    if (on) { this.resize(); this.dirty = true; }
  }

  // giới hạn xoay: góc thường không đi ra sau phông nền; ngắm nhân vật thì xoay trọn vòng, lại gần được
  applyLimits() {
    const focus = this.mode === 'focus';
    // thế giới bao quanh: xoay trọn vòng ở mọi góc quay
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minDistance = focus ? 40 : 150;
  }

  // mode: front | side | top | focus. focus: ngắm nhân vật focusId (mặc định: nhân vật đang chọn)
  setMode(mode, instant = false, focusId = null) {
    this.mode = STAGE_CAMERAS.includes(mode) ? mode : 'front';
    this.applyLimits();
    if (this.mode === 'focus') {
      this.focusId = focusId || (this.scene0 && this.scene0.focus) || this.focusId;
      // camera tới chỗ nhân vật ở lần vẽ tới (lúc đó vị trí nhân vật đã cập nhật)
      this.focusPending = instant ? 'jump' : 'glide';
    } else {
      this.focusPending = false;
      const v = stageCamera(this.mode, this.aspect());
      if (instant) this.rig.jump(v); else this.rig.glide(v);
    }
    this.dirty = true;
  }

  setScene(scene) {
    // đang ngắm nhân vật mà chọn nhân vật khác: camera chuyển sang nhân vật mới
    if (scene && scene.editing && scene.focus && scene.focus !== this.lastSelected) {
      if (this.mode === 'focus' && this.lastSelected !== undefined && scene.focus !== this.focusId) {
        this.focusId = scene.focus;
        this.focusPending = 'glide';
      }
      this.lastSelected = scene.focus;
    }
    this.scene0 = scene;
    this.dirty = true;
  }

  // ------------------------------------------------------------ xoay quanh bản đồ
  // xoay camera quanh điểm đang nhìn một góc 45° (dir = -1: sang trái, 1: sang phải), lướt êm
  spin(dir) {
    if (this.tour) this.setTour(false);
    const t = this.controls.target, off = this.camera.position.clone().sub(t);
    const a = (dir < 0 ? -1 : 1) * Math.PI / 4;
    const x = off.x * Math.cos(a) + off.z * Math.sin(a), z = -off.x * Math.sin(a) + off.z * Math.cos(a);
    this.rig.glide({ pos: [t.x + x, t.y + off.y, t.z + z], target: [t.x, t.y, t.z], fov: this.camera.fov }, 700);
    this.dirty = true;
  }

  // tự xoay vòng quanh toàn cảnh như cảnh quay phim (chạm / kéo vào sân khấu là dừng)
  setTour(on) {
    this.tour = !!on;
    this.controls.autoRotate = this.tour;
    this.controls.autoRotateSpeed = 1.4;
    this.dirty = true;
    if (this.opts.onTourChange) this.opts.onTourChange(this.tour);
  }

  // ------------------------------------------------------------ chọn bằng chuột
  ray(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.ray;
  }

  // điểm trên mặt phẳng nằm ngang ở độ cao h (mặt đất: h = 0) -> toạ độ sân khấu (giữ trong khung sân khấu).
  // Kéo nhân vật: dùng độ cao của điểm bấm trên nhân vật (pick().z) — nhân vật đi theo con trỏ, không bị giật.
  toStage(clientX, clientY, h = 0) {
    const hit = new Vector3();
    if (!this.ray(clientX, clientY).intersectPlane(new Plane(new Vector3(0, 1, 0), -h), hit)) return { x: 0, y: 0 };
    const p = groundToStage(hit.x, hit.z);
    return {
      x: Math.round(Math.max(-STAGE_W / 2, Math.min(STAGE_W / 2, p.x))),
      y: Math.round(Math.max(-STAGE_H / 2, Math.min(STAGE_H / 2, p.y))),
    };
  }

  // nhân vật gần nhất dưới con trỏ: { id, x, y, z } — x, y = toạ độ sân khấu của điểm bấm (chiếu xuống mặt đất),
  // z = độ cao của điểm bấm (để toStage kéo nhân vật trên mặt phẳng nằm ngang đi qua điểm đó)
  pick(clientX, clientY) {
    this.ray(clientX, clientY);
    const meshes = [];
    for (const c of this.cards.values()) {
      if (c.model && c.model.visible) meshes.push(c.model);
      else if (c.solid.visible) meshes.push(c.solid);
      else if (c.front.visible) meshes.push(c.front);
    }
    const hit = this.raycaster.intersectObjects(meshes, true)[0];
    if (!hit) return null;
    const g = groundToStage(hit.point.x, hit.point.z);
    return { id: hit.object.userData.id, x: Math.round(g.x), y: Math.round(g.y), z: hit.point.y };
  }

  // ------------------------------------------------------------ đồng bộ cảnh
  syncBackdrop(s) {
    const lines = s.penLines || [];
    const bdChanged = !this.bdReady || s.backdrop !== this.bdId || s.assets !== this.bdAssets;
    const penChanged = lines !== this.bdLines || lines.length !== this.bdCount;
    if (!bdChanged && !penChanged) return;
    const now = performance.now();
    // đang vẽ bằng bút: cập nhật vệt bút trên mặt đất tối đa ~20 lần mỗi giây (ảnh lớn, gửi lên card đồ họa tốn thời gian)
    if (!bdChanged && now - (this.bdAt || 0) < 50) { this.dirty = true; return; }
    this.world.setPen(this.opts.penCanvas ? this.opts.penCanvas() : null, lines.length > 0);
    this.bdLines = lines;
    this.bdCount = lines.length;
    this.bdAt = now;
    if (!bdChanged) return;
    const bg = this.opts.backdropImage(s.backdrop, this.redraw, s.assets);
    const ready = !!(bg && bg.complete && bg.naturalWidth);
    const ctx = this.bdCanvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, this.bdCanvas.width, this.bdCanvas.height);
    if (ready) ctx.drawImage(bg, 0, 0, this.bdCanvas.width, this.bdCanvas.height);
    if (ready) this.world.setTheme(s.backdrop, this.bdCanvas);   // trời / đất / cảnh vật / hiệu ứng theo phông mới
    this.bdTex.needsUpdate = true;
    this.bdId = s.backdrop;
    this.bdAssets = s.assets;
    this.bdReady = ready;   // ảnh phông chưa tải xong: lần vẽ sau (khi ảnh tải xong) vẽ lại
  }

  // nhớ tối đa CACHE_MAX mục (dùng gần nhất giữ lại); mục bị bỏ mà không nhân vật nào dùng thì giải phóng
  remember(cache, key, value, inUse, dispose) {
    cache.set(key, value);
    if (cache.size > CACHE_MAX) {
      const [oldKey, old] = cache.entries().next().value;
      cache.delete(oldKey);
      if (old && !inUse(old)) dispose(old);
    }
    return value;
  }

  static touch(cache, key) {
    const v = cache.get(key);
    cache.delete(key);
    cache.set(key, v);
    return v;
  }

  // ảnh trang phục -> texture (vẽ lại ở độ phân giải gấp đôi cho nét khi phóng to)
  textureFor(img, cos) {
    const key = img.src;
    if (this.texCache.has(key)) return StageView3D.touch(this.texCache, key);
    const k = Math.max(1, Math.min(3, 768 / Math.max(cos.w, cos.h, 1)));
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(cos.w * k));
    c.height = Math.max(2, Math.round(cos.h * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return this.remember(this.texCache, key, canvasTexture(c, this.renderer),
      (t) => [...this.cards.values()].some((x) => x.solid.material.map === t || x.front.material.map === t), (t) => t.dispose());
  }

  // ảnh trang phục -> khối 3D { geometry, halfDepth, triangles } (null: không đọc được điểm ảnh -> dùng tấm bìa)
  solidFor(img, cos) {
    const c = { w: cos.w, h: cos.h, cx: cos.cx === undefined ? cos.w / 2 : cos.cx, cy: cos.cy === undefined ? cos.h / 2 : cos.cy };
    const key = `${imgId(img)}|${c.w}|${c.h}|${c.cx}|${c.cy}`;
    if (this.solidCache.has(key)) return StageView3D.touch(this.solidCache, key);
    let out = null;
    try {
      const grid = inflateGrid(c);
      const m = inflateMask(sampleAlpha(img, c, grid), grid, c, { depthRatio: 0.95, capRatio: 0.45 });   // dày, tròn như thú bông
      if (m) {
        const geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(m.positions, 3));
        geo.setAttribute('normal', new BufferAttribute(m.normals, 3));
        geo.setAttribute('uv', new BufferAttribute(m.uvs, 2));
        geo.setIndex(new BufferAttribute(m.indices, 1));
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        out = { geometry: geo, halfDepth: m.halfDepth, triangles: m.triangles };
      }
    } catch (_) {
      out = null;   // ảnh từ nguồn ngoài không cho đọc điểm ảnh: dùng tấm bìa phẳng
    }
    return this.remember(this.solidCache, key, out,
      (o) => [...this.cards.values()].some((x) => x.solid.geometry === o.geometry), (o) => o.geometry.dispose());
  }

  makeCard(id) {
    const pivot = new Group();
    pivot.rotation.order = 'YXZ';   // quay trong mặt phẳng nhân vật -> ngả về camera -> quay mặt về camera
    // khối 3D (mặt trước + mặt sau + mép bo tròn): bỏ phần trong suốt của ảnh, mép ảnh hoà trộn với phía sau (viền mịn
    // như ảnh gốc); vẫn ghi độ sâu để các phần của khối che nhau đúng
    const solid = new Mesh(emptyGeo, new MeshLambertMaterial({ transparent: true, alphaTest: 0.02, depthWrite: true }));
    solid.userData.id = id;
    solid.castShadow = true;   // bóng thật đổ xuống đất và lên phông (bỏ phần trong suốt của ảnh)
    // dự phòng: tấm bìa phẳng (mặt sau hơi lùi lại, tối màu)
    const front = new Mesh(unitPlane, new MeshBasicMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02 }));
    const back = new Mesh(unitPlane, new MeshBasicMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02, color: '#59627A' }));
    back.position.z = -1.6;
    front.userData.id = id;
    front.castShadow = true;
    // pivot: vị trí / hướng / lật đúng như sân khấu; anim: thở, nhún nhảy, nghiêng người khi di chuyển (chỉ để nhìn)
    const anim = new Group();
    anim.add(solid, back, front);
    pivot.add(anim);
    this.cardsGroup.add(pivot);
    return { pivot, anim, solid, front, back, model: null, key: null, solidInfo: null, phase: Math.random() * 10, lean: 0, move: 0, vx: 0, px: null, py: null };
  }

  syncCards(s) {
    const prep = new Map();
    for (const sp of s.sprites || []) {
      if (!sp.visible) continue;
      const info = this.opts.costumeImage(sp, this.redraw);
      const ready = !!(info && info.img.complete && info.img.naturalWidth);
      prep.set(sp, { info, ready, solid: ready ? this.solidFor(info.img, info.cos) : null });
    }
    const pv = (sp) => prep.get(sp) || {};
    const cards = spriteCards(s.sprites || [], (sp) => (pv(sp).info ? pv(sp).info.cos : null), (sp) => (pv(sp).solid ? pv(sp).solid.halfDepth : 0));
    const seen = new Set();
    cards.forEach((c, i) => {
      let e = this.cards.get(c.id);
      if (!e) { e = this.makeCard(c.id); this.cards.set(c.id, e); }
      seen.add(c.id);
      const { info, ready, solid } = pv(c.sprite);
      const key = ready ? info.img.src : null;
      if (key !== e.key) {
        e.key = key;
        const tex = ready ? this.textureFor(info.img, info.cos) : null;
        for (const m of [e.solid, e.front, e.back]) { m.material.map = tex; m.material.needsUpdate = true; }
      }
      if (e.solidInfo !== solid) {
        e.solidInfo = solid;
        e.solid.geometry = solid ? solid.geometry : emptyGeo;
      }
      // nhân vật đang mặc trang phục của Qung: dùng mô hình 3D thật thay cho ảnh phồng
      const ref = currentCostume(c.sprite);
      const useModel = !!(ref && ref.lib === MASCOT_LIB);
      if (useModel && !e.model) { e.model = buildMascot(this.world.toon); setMascotId(e.model, c.id); e.anim.add(e.model); }
      if (e.model) {
        e.model.visible = useModel;
        if (useModel) { e.modelPose = ref.i || 0; setMascotPose(e.model, e.modelPose); e.model.scale.setScalar(Math.max(0.01, c.k)); }
      }
      e.solid.visible = !!(ready && solid && !useModel);
      e.front.visible = e.back.visible = !!(ready && !solid && !useModel);
      e.pivot.position.set(c.x, c.up, c.z);   // chân chạm mặt đất
      // nhân vật 3D thật luôn đứng thẳng (hướng đi thể hiện bằng quay người, không nghiêng cả người như ảnh 2D)
      e.pivot.rotation.z = useModel ? 0 : c.rot;
      e.pivot.scale.x = c.flip ? -1 : 1;
      // khối 3D dựng quanh tâm xoay: chỉ cần phóng theo cỡ; tấm bìa (và bóng) dời theo tâm xoay như sân khấu 2D
      e.solid.scale.setScalar(Math.max(0.01, c.k));
      for (const m of [e.front, e.back]) { m.scale.set(Math.max(0.01, c.w), Math.max(0.01, c.h), 1); m.position.x = c.ox; m.position.y = c.oy; }
      e.front.userData.z = c.z;
      e.back.renderOrder = i * 2 + 1;
      e.front.renderOrder = i * 2 + 2;
      e.card = c;
    });
    for (const [id, e] of this.cards) {
      if (seen.has(id)) continue;
      this.cardsGroup.remove(e.pivot);
      for (const m of [e.solid, e.front, e.back]) m.material.dispose();
      this.cards.delete(id);
    }
    this.cardList = cards;
  }

  // ------------------------------------------------------------ ngắm nhân vật
  // tâm khối nhân vật (toạ độ 3D) và cạnh dài (đã nhân cỡ); null nếu nhân vật không có trên sân khấu
  focusTarget(id) {
    const e = id && this.cards.get(id);
    if (!e || !e.card || !this.shown(e)) return null;
    e.pivot.updateMatrixWorld(true);
    const box = this.localBox(e);
    const center = new Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2).applyMatrix4(this.meshOf(e).matrixWorld);
    return { center: [center.x, center.y, center.z], size: Math.max(e.card.w, e.card.h) };
  }

  modelShown(e) { return !!(e.model && e.model.visible); }
  shown(e) { return this.modelShown(e) || e.solid.visible || e.front.visible; }
  meshOf(e) { return this.modelShown(e) ? e.model : e.solid.visible ? e.solid : e.front; }

  // khung bao của nhân vật trong toạ độ của khối / tấm bìa / mô hình
  localBox(e) {
    if (this.modelShown(e)) return e.model.userData.box;
    if (e.solid.visible && e.solid.geometry.boundingBox) return e.solid.geometry.boundingBox;
    return { min: { x: -0.5, y: -0.5, z: 0 }, max: { x: 0.5, y: 0.5, z: 0 } };
  }

  // camera ngắm nhân vật: lần đầu bay tới, sau đó (khi đang chạy) đi theo nhân vật, giữ nguyên góc nhìn người dùng xoay
  updateFocus(s) {
    if (this.mode !== 'focus') return false;
    let id = this.focusId;
    if (!this.cards.has(id)) id = (this.cardList && this.cardList.length) ? this.cardList[this.cardList.length - 1].id : null;
    const f = this.focusTarget(id);
    if (!f) return false;
    if (this.focusPending) {
      const v = focusCamera(f.center, f.size, this.aspect());
      if (this.focusPending === 'jump') this.rig.jump(v); else this.rig.glide(v);
      this.focusPending = false;
      this.focusPos = f.center;
      this.focusShown = id;
      return true;
    }
    if (this.rig.anim || (s && s.editing) || !this.focusPos) { this.focusPos = f.center; return false; }
    const d = [f.center[0] - this.focusPos[0], f.center[1] - this.focusPos[1], f.center[2] - this.focusPos[2]];
    this.focusPos = f.center;
    if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 1e-3) return false;
    this.camera.position.add(new Vector3(...d));
    this.controls.target.add(new Vector3(...d));
    this.camera.lookAt(this.controls.target);
    return true;
  }

  // ------------------------------------------------------------ vẽ (gọi mỗi khung hình)
  draw() {
    if (!this.active) return;
    const now = performance.now();
    let changed = this.dirty;
    if (this.rig.update(now)) changed = true;
    if (this.controls.update()) changed = true;
    // hiệu ứng không khí + nhân vật thở: vẽ tiếp dù không có gì đổi, nhưng thưa hơn (~30 hình/giây)
    if (!changed && !(this.world.animated && now - this.lastFrame >= AMBIENT_MS)) return;
    const dt = Math.min(0.1, this.lastFrame ? (now - this.lastFrame) / 1000 : 0);
    this.lastFrame = now;
    this.dirty = false;
    const s = this.scene0;
    if (s) {
      this.syncBackdrop(s);
      this.syncCards(s);
      if (this.updateFocus(s)) this.dirty = true;
    }
    this.world.update(dt);
    this.animateCards(dt, now / 1000);
    this.renderer.render(this.scene, this.camera);
    this.renders++;
    this.drawOverlay(s);
  }

  // nhân vật "sống": đứng yên thì thở nhẹ; đang di chuyển thì bước đi theo nhịp quãng đường.
  // - Qung (3D thật): hai chân bước luân phiên, tay vung ngược chiều chân, người nhún theo bước, quay người theo hướng đi
  //   (đứng lại thì quay mặt về camera);
  // - nhân vật ảnh (phồng): lắc lư trái / phải theo bước, nhún nhảy, nghiêng người theo hướng đi.
  // Chỉ đổi nhóm anim / hướng quay (không đổi vị trí thật) — toạ độ, va chạm, bấm chọn vẫn đúng như sân khấu 2D.
  animateCards(dt, t) {
    const calm = !this.world.animated;
    const cam = this.camera.position;
    const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (const e of this.cards.values()) {
      const c = e.card;
      if (!c) continue;
      const model = this.modelShown(e);
      if (e.px === null || dt <= 0) { e.px = c.x; e.py = c.y; }
      const dx = c.x - e.px, dy = c.y - e.py;
      e.px = c.x; e.py = c.y;
      const jump = Math.abs(dx) + Math.abs(dy) > 120;   // dịch chuyển tức thời (đi tới vị trí): không bước
      const dist = jump ? 0 : Math.hypot(dx, dy);
      const speed = dt > 0 ? dist / dt : 0;
      const vx = dt > 0 && !jump ? dx / dt : 0;
      const k = Math.min(1, dt * 8);
      e.move += ((calm ? 0 : Math.min(1, speed / 60)) - e.move) * k;
      e.vx += (vx - e.vx) * k;
      // pha bước tăng theo quãng đường (mỗi bước ~ 1/5 chiều cao nhân vật): đi nhanh thì bước nhanh
      if (!calm && dist > 0) e.walk = (e.walk || 0) + (dist / Math.max(8, c.h * 0.2)) * Math.PI;
      const walk = e.walk || 0;
      // hướng quay: mặt về camera; Qung đang đi thì quay người theo hướng đi (trên mặt đất: dX = dx, dZ = -dy · DEPTH_K)
      const camYaw = faceYaw(c.x, c.z, cam.x, cam.z);
      if (model && dist > 0.3) e.travelYaw = Math.atan2(dx, -dy * 1.25);
      const yaw = model && e.travelYaw !== undefined ? camYaw + wrapA(e.travelYaw - camYaw) * Math.min(1, e.move * 1.4) : camYaw;
      e.pivot.rotation.y = yaw;
      const elev = Math.atan2(cam.y - c.up, Math.hypot(cam.x - c.x, cam.z - c.z));
      e.pivot.rotation.x = model ? 0 : -Math.max(0, Math.min(0.22, elev * 0.25));
      const breath = calm ? 0 : Math.sin(t * 2.4 + e.phase) * 0.014 * (1 - e.move);
      const step = Math.abs(Math.sin(walk));   // 0 lúc chân chạm đất, 1 giữa bước
      if (model) {
        setMascotMotion(e.model, e.modelPose || 0, walk, e.move);
        e.anim.position.y = e.move * step * 2.6 * Math.max(0.6, c.k);
        e.anim.rotation.z = 0;
        e.anim.scale.set(1 - breath * 0.5, 1 + breath, 1);
        continue;
      }
      const flip = c.flip ? -1 : 1;
      const targetLean = calm ? 0 : Math.max(-0.16, Math.min(0.16, -e.vx * 0.0011)) * flip;
      e.lean += (targetLean - e.lean) * k;
      const waddle = Math.sin(walk) * 0.09 * e.move;   // lắc lư trái / phải theo từng bước
      e.anim.position.y = e.move * step * 4 * Math.max(0.6, c.k);
      e.anim.rotation.z = e.lean + waddle;
      const squash = e.move * (step < 0.25 ? 0.05 * (1 - step * 4) : 0);
      e.anim.scale.set(1 - breath * 0.5 + squash, 1 + breath - squash, 1);
    }
  }

  // khung bao trên màn hình của một nhân vật (px CSS)
  screenBox(e) {
    e.pivot.updateMatrixWorld(true);
    const mesh = this.meshOf(e);
    const b = this.localBox(e);
    const xs = [], ys = [];
    for (const x of [b.min.x, b.max.x]) {
      for (const y of [b.min.y, b.max.y]) {
        for (const z of [b.min.z, b.max.z]) {
          const p = new Vector3(x, y, z).applyMatrix4(mesh.matrixWorld).project(this.camera);
          xs.push((p.x + 1) / 2 * this.W);
          ys.push((1 - p.y) / 2 * this.H);
        }
      }
    }
    return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
  }

  drawOverlay(s) {
    const ctx = prepareOverlay(this.overlay, this.W, this.H);
    if (!s) return;
    if (s.editing && s.selected && this.cards.has(s.selected) && this.mode !== 'focus') {
      const b = this.screenBox(this.cards.get(s.selected));
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.l - 3, b.t - 3, b.r - b.l + 6, b.b - b.t + 6);
      ctx.restore();
    }
    const k = Math.max(0.75, Math.min(1.3, this.W / STAGE_W));
    for (const c of this.cardList || []) {
      const sp = c.sprite;
      if (!sp.say || !this.cards.has(c.id)) continue;
      const b = this.screenBox(this.cards.get(c.id));
      if (b.r < 0 || b.l > this.W || b.b < 0 || b.t > this.H) continue;
      drawBubble(ctx, sp.say.text, Math.min(this.W - 20, b.r - 6), b.t, this.W, this.H, { think: sp.say.kind === 'think', font: `700 ${Math.round(13 * k)}px Nunito, "Segoe UI", sans-serif`, maxW: 160 * k, lh: 16 * k });
    }
    this.drawMonitors(ctx, s.monitors || [], k);
  }

  drawMonitors(ctx, list, k) {
    ctx.save();
    ctx.font = `800 ${Math.round(12 * k)}px Nunito, "Segoe UI", sans-serif`;
    ctx.textBaseline = 'middle';
    let y = 6;
    const hgt = 24 * k;
    for (const m of list) {
      const nameW = ctx.measureText(m.name).width;
      const valW = Math.max(24 * k, ctx.measureText(m.value).width + 12);
      const w = nameW + valW + 18;
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.strokeStyle = '#C7D0DD';
      roundRectPath(ctx, 6, y, w, hgt, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#344054';
      ctx.fillText(m.name, 12, y + hgt / 2);
      ctx.fillStyle = '#D6336C';
      roundRectPath(ctx, 14 + nameW, y + 4, valW, hgt - 8, 5);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(m.value, 14 + nameW + 6, y + hgt / 2);
      y += hgt + 6;
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ cho kiểm thử
  // vị trí trên màn hình (px của trang) của tâm khối nhân vật
  screenPointOf(id) {
    const f = this.focusTarget(id);
    if (!f) return null;
    const p = new Vector3(...f.center).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }

  stats() {
    const round = (v) => +v.toFixed(1);
    return {
      mode: this.mode, renders: this.renders, focus: this.mode === 'focus' ? (this.focusShown || this.focusId) : null,
      cards: [...this.cards.entries()].map(([id, e]) => ({
        id, x: round(e.pivot.position.x), y: round(e.pivot.position.y), z: round(e.pivot.position.z),
        visible: this.shown(e), solid: e.solid.visible || this.modelShown(e), model: this.modelShown(e), feet: e.card ? round(e.pivot.position.y - e.card.up) : null,
        depth: !e.card ? 0 : this.modelShown(e) ? round(MASCOT_HALF_DEPTH * e.card.k) : e.solidInfo ? round(e.solidInfo.halfDepth * e.card.k) : 0,
        triangles: this.modelShown(e) ? e.model.userData.triangles : e.solidInfo ? e.solidInfo.triangles : 0,
      })),
      camera: this.camera.position.toArray().map(round),
      target: this.controls.target.toArray().map(round),
      world: this.world.stats(),
    };
  }

  snapshot() {
    this.renderer.render(this.scene, this.camera);
    return measureCanvas(this.canvas, BG);   // BG: màu nền cũ — chỉ để đếm điểm ảnh có nội dung
  }

  destroy() {
    this.ro.disconnect();
    this.controls.dispose();
    for (const t of this.texCache.values()) t.dispose();
    for (const o of this.solidCache.values()) if (o) o.geometry.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.overlay.remove();
  }
}
