// Phần dùng chung của hai góc nhìn 3D (sân robot, sân khấu Level 2): tạo trình vẽ WebGL, camera chuyển góc êm,
// bong bóng lời nói vẽ trên lớp phủ 2D, đo ảnh (cho kiểm thử).
import { WebGLRenderer, Vector3, SRGBColorSpace, CanvasTexture, LinearMipmapLinearFilter, LinearFilter } from 'three';

// mức đồ hoạ do src/ui/perf.js gắn lên <html data-gfx data-device> (gói 3D tách riêng nên đọc thuộc tính, không import):
//   high: khử răng cưa, độ nét tới 2×, bóng đổ; medium: độ nét tới 1,5×, máy cảm ứng bỏ bóng đổ; low: độ nét 1×, không gì thêm
export function gfx3d() {
  const d = document.documentElement.dataset;
  const tier = d.gfx || (document.documentElement.hasAttribute('data-lite') ? 'low' : 'high');
  const touch = d.device === 'phone' || d.device === 'tablet';
  if (tier === 'low') return { tier, antialias: false, pixelRatio: 1, shadows: false };
  if (tier === 'medium') return { tier, antialias: (window.devicePixelRatio || 1) < 1.5, pixelRatio: 1.5, shadows: !touch };
  return { tier, antialias: true, pixelRatio: 2, shadows: true };
}

export function makeRenderer(canvas) {
  const g = gfx3d();
  const renderer = new WebGLRenderer({ canvas, antialias: g.antialias, alpha: false, powerPreference: g.tier === 'high' ? 'default' : 'low-power' });
  renderer.setPixelRatio(Math.min(g.pixelRatio, window.devicePixelRatio || 1));
  renderer.outputColorSpace = SRGBColorSpace;
  return renderer;
}

export function canvasTexture(canvas, renderer) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

// Camera chuyển êm giữa các góc quay. view: { pos: [x, y, z], target: [x, y, z], fov }
export class CameraRig {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.anim = null;
  }

  jump(view) {
    this.anim = null;
    this.camera.position.set(...view.pos);
    this.controls.target.set(...view.target);
    if (view.fov && view.fov !== this.camera.fov) { this.camera.fov = view.fov; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(this.controls.target);
  }

  glide(view, ms = 520) {
    this.anim = {
      t0: performance.now(), ms,
      fromPos: this.camera.position.clone(), fromTarget: this.controls.target.clone(), fromFov: this.camera.fov,
      toPos: new Vector3(...view.pos), toTarget: new Vector3(...view.target), toFov: view.fov || this.camera.fov,
    };
  }

  // gọi mỗi khung hình; trả về true nếu camera vừa đổi
  update(now) {
    const a = this.anim;
    if (!a) return false;
    const k = Math.min(1, (now - a.t0) / a.ms);
    const e = ease(k);
    this.camera.position.lerpVectors(a.fromPos, a.toPos, e);
    this.controls.target.lerpVectors(a.fromTarget, a.toTarget, e);
    const fov = a.fromFov + (a.toFov - a.fromFov) * e;
    if (Math.abs(fov - this.camera.fov) > 1e-6) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(this.controls.target);
    if (k >= 1) this.anim = null;
    return true;
  }

  // đi theo (camera bám robot): tiến dần tới góc mong muốn, k = phần đi được trong khung hình này
  follow(view, k) {
    if (this.anim) return this.update(performance.now());
    const p = new Vector3(...view.pos), t = new Vector3(...view.target);
    const moved = p.distanceToSquared(this.camera.position) + t.distanceToSquared(this.controls.target) > 1e-6;
    this.camera.position.lerp(p, k);
    this.controls.target.lerp(t, k);
    if (view.fov && Math.abs(view.fov - this.camera.fov) > 0.01) { this.camera.fov += (view.fov - this.camera.fov) * k; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(this.controls.target);
    return moved;
  }
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function wrapLines(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += '…'; }
  return lines;
}

// Bong bóng lời nói (hoặc suy nghĩ) có đuôi chỉ xuống điểm (ax, ay) — toạ độ px CSS của lớp phủ
export function drawBubble(ctx, text, ax, ay, W, H, { think = false, font = '700 14px Nunito, "Segoe UI", sans-serif', maxW = 200, lh = 19 } = {}) {
  ctx.save();
  ctx.font = font;
  const lines = wrapLines(ctx, text, maxW, 4);
  const w = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))) + 22;
  const h = lines.length * lh + 14;
  const bx = Math.max(6, Math.min(W - w - 6, ax - w / 2));
  const by = Math.max(6, Math.min(H - h - 12, ay - h - 12));
  ctx.shadowColor = 'rgba(15,23,42,0.18)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, bx, by, w, h, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#B8C2D3';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const tx = Math.max(bx + 14, Math.min(bx + w - 14, ax));
  ctx.fillStyle = '#FFFFFF';
  if (think) {
    for (const [dy, r] of [[7, 4], [14, 2.6]]) { ctx.beginPath(); ctx.arc(tx, by + h + dy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  } else {
    ctx.beginPath();
    ctx.moveTo(tx - 7, by + h - 1);
    ctx.lineTo(tx, by + h + 9);
    ctx.lineTo(tx + 7, by + h - 1);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(tx - 8, by + h - 3, 16, 3);
  }
  ctx.fillStyle = '#1E2633';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, bx + 11, by + 8 + i * lh));
  ctx.restore();
}

// Lớp phủ 2D phía trên khung WebGL: khớp kích thước, xóa sạch, trả về ctx đã nhân tỉ lệ màn hình
export function prepareOverlay(overlay, W, H) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (overlay.width !== pw || overlay.height !== ph) { overlay.width = pw; overlay.height = ph; }
  const ctx = overlay.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pw, ph);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// Đo ảnh vừa vẽ (cho kiểm thử): số màu khác nhau (gộp gần đúng) và tỉ lệ điểm ảnh khác màu nền
export function measureCanvas(canvas, bgHex) {
  const c = document.createElement('canvas');
  c.width = 96; c.height = 72;
  const ctx = c.getContext('2d');
  ctx.drawImage(canvas, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const bg = bgHex ? [1, 3, 5].map((i) => parseInt(bgHex.slice(i, i + 2), 16)) : null;
  const colors = new Set();
  let other = 0;
  for (let i = 0; i < d.length; i += 4) {
    colors.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
    if (bg && Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 24) other++;
  }
  return { distinct: colors.size, nonBg: bg ? other / (d.length / 4) : null };
}
