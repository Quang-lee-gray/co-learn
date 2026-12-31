// Vẽ sân mô phỏng bằng Canvas 2D + camera (phóng to, kéo, véo 2 ngón, bám theo robot).
// Chỉ vẽ lại khi có thay đổi để tiết kiệm pin/CPU trên máy yếu.
import { drawRobotScreen } from '../engine/robotScreen.js';
import { ROBOT } from '../engine/world.js';
import { brightnessOf } from '../engine/colors.js';
import { labelText } from '../engine/field.js';
import { ghostAt } from '../runtime/blackbox.js';
import { buildTemplate } from '../robot/templates.js';
import { buildProfile } from '../robot/profile.js';

const DEG = Math.PI / 180;

const shadeCache = new Map();
function shade(hex, amt) {
  const key = hex + amt;
  let r = shadeCache.get(key);
  if (r) return r;
  const h = (hex || '#059669').replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const out = c.map((v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  r = '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
  shadeCache.set(key, r);
  return r;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export class Stage {
  constructor(canvas, opts) {
    this.canvas = canvas;
    // canvas không trong suốt: trình duyệt không cần pha trộn với nền -> ghép lớp nhanh hơn
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.opts = opts;
    this.world = null;
    this.view = { scale: 2, cx: 100, cy: 100 };
    this.fitMode = true;
    this.follow = false;
    this.showGrid = true;
    this.dirty = true;
    this.dpr = 1;
    this.W = 300; this.H = 300;
    this.effects = [];
    this.overlay = null;   // vệt lần trước / đường đúng / bóng ma (bản 2.21.0-beta.10)
    this.layers = null;
    this.pointers = new Map();
    this.pinch = null;
    this.colors = {};
    this.brand = opts.brandColor || '#059669';
    this.readTheme();
    this.bindEvents();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement);
    this.resize();
  }

  readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    this.colors = {
      stageBg: v('--stage-bg', '#E6EBF3'),
      label: v('--muted', '#667085'),
      wall: v('--field-wall', '#4B5565'),
      text: v('--text', '#1E2633'),
    };
    this.dirty = true;
  }

  setWorld(world) {
    this.world = world;
    this.effects = [];
    this.fit();
  }

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.W = Math.max(50, r.width);
    this.H = Math.max(50, r.height);
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    if (this.fitMode) this.applyFit();
    this.dirty = true;
  }

  // Lề khi "xem toàn sân": chừa chỗ cho nhãn trạng thái (trên), nút nổi (phải), nhãn trục (trái, dưới)
  fitPads() { return { top: 48, bottom: 28, left: 34, right: 56 }; }

  fitScale() {
    if (!this.world) return 1;
    const f = this.world.field;
    const p = this.fitPads();
    return Math.max(0.2, Math.min((this.W - p.left - p.right) / (f.width + 6), (this.H - p.top - p.bottom) / (f.height + 6)));
  }

  applyFit() {
    if (!this.world) return;
    const f = this.world.field;
    const p = this.fitPads();
    const s = this.fitScale();
    this.view.scale = s;
    // tâm sân nằm giữa vùng còn lại sau khi trừ lề
    this.view.cx = f.width / 2 - (p.left - p.right) / 2 / s;
    this.view.cy = f.height / 2 + (p.top - p.bottom) / 2 / s;
  }

  fit() {
    this.fitMode = true;
    this.applyFit();
    this.dirty = true;
  }

  zoomBy(factor, sx, sy) {
    const v = this.view;
    const fs = this.fitScale();
    const ns = Math.max(fs * 0.5, Math.min(fs * 10, v.scale * factor));
    if (sx === undefined) { sx = this.W / 2; sy = this.H / 2; }
    const [fx, fy] = this.toField(sx, sy);
    v.scale = ns;
    if (!this.follow) {
      v.cx = fx - (sx - this.W / 2) / ns;
      v.cy = fy + (sy - this.H / 2) / ns;
    }
    this.fitMode = false;
    this.dirty = true;
  }

  setFollow(on) {
    this.follow = on;
    if (on && this.fitMode) {
      this.fitMode = false;
      this.view.scale = this.fitScale() * 1.8;
    }
    this.dirty = true;
  }

  setGrid(on) { this.showGrid = on; this.dirty = true; }

  toScreen(x, y) {
    const v = this.view;
    return [this.W / 2 + (x - v.cx) * v.scale, this.H / 2 - (y - v.cy) * v.scale];
  }

  toField(sx, sy) {
    const v = this.view;
    return [v.cx + (sx - this.W / 2) / v.scale, v.cy - (sy - this.H / 2) / v.scale];
  }

  addEffect(ev, now) {
    this.effects.push({ x: ev.x, y: ev.y, t: now });
    this.dirty = true;
  }

  // ------------------------------------------------------------ tương tác
  bindEvents() {
    const c = this.canvas;
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      this.zoomBy(f, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), scale: this.view.scale };
      }
    });
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const p = this.pointers.get(e.pointerId);
      if (p) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;
        if (this.pointers.size === 1 && (Math.abs(dx) + Math.abs(dy) > 0)) {
          this.view.cx -= dx / this.view.scale;
          this.view.cy += dy / this.view.scale;
          this.fitMode = false;
          if (this.follow) { this.follow = false; if (this.opts.onFollowChange) this.opts.onFollowChange(false); }
          this.dirty = true;
        } else if (this.pointers.size === 2 && this.pinch) {
          const [a, b] = [...this.pointers.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          const target = this.pinch.scale * d / this.pinch.d;
          this.zoomBy(target / this.view.scale, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        }
      }
      if (this.opts.onHover && this.world) {
        const [fx, fy] = this.toField(e.clientX - r.left, e.clientY - r.top);
        const f = this.world.field;
        this.opts.onHover(fx >= 0 && fy >= 0 && fx <= f.width && fy <= f.height ? [fx, fy] : null);
      }
    });
    const up = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => { if (this.opts.onHover) this.opts.onHover(null); });
    c.addEventListener('dblclick', () => this.fit());
    c.addEventListener('keydown', (e) => {
      const step = 40 / this.view.scale;
      let handled = true;
      switch (e.key) {
        case '+': case '=': this.zoomBy(1.25); break;
        case '-': case '_': this.zoomBy(0.8); break;
        case '0': this.fit(); break;
        case 'ArrowLeft': this.view.cx -= step; this.fitMode = false; break;
        case 'ArrowRight': this.view.cx += step; this.fitMode = false; break;
        case 'ArrowUp': this.view.cy += step; this.fitMode = false; break;
        case 'ArrowDown': this.view.cy -= step; this.fitMode = false; break;
        default: handled = false;
      }
      if (handled) { e.preventDefault(); this.dirty = true; }
    });
  }

  // ------------------------------------------------------------ vẽ
  // Gọi mỗi khung hình. active = mô phỏng đang chạy (cần vẽ lại liên tục)
  frame(now, dt, active) {
    if (this.follow && this.world) {
      const r = this.world.robot;
      const k = Math.min(1, dt / 1000 * 8);
      const dx = r.x - this.view.cx, dy = r.y - this.view.cy;
      if (Math.abs(dx) + Math.abs(dy) > 0.05) {
        this.view.cx += dx * k;
        this.view.cy += dy * k;
        this.dirty = true;
      }
    }
    this.effects = this.effects.filter((e) => now - e.t < 500);
    if (this.effects.length) this.dirty = true;
    if (active && this.world) {
      // chỉ vẽ lại khi có gì đó nhìn thấy được thay đổi (robot đứng chờ thì không cần vẽ)
      const r = this.world.robot;
      const sig = `${r.x}|${r.y}|${r.heading}|${this.world.trailVersion}|${r.sayText}|${r.led}|${r.penDown}|${r.penColor}|${r.lastBlocked}|${r.armPos}|${r.clawPos}|${this.world.objectsVersion}|${this.overlay && this.overlay.ghosts && this.overlay.ghosts.length ? this.world.tick : ''}`;
      if (sig !== this.lastSig) { this.lastSig = sig; this.dirty = true; }
    }
    if (!this.dirty) return false;
    this.dirty = false;
    this.render(now);
    return true;
  }

  render(now) {
    const ctx = this.ctx, dpr = this.dpr, W = this.W, H = this.H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.colors.stageBg;
    ctx.fillRect(0, 0, W, H);
    const world = this.world;
    if (!world) return;
    const s = this.view.scale;

    // Phần tĩnh (nền sân, lưới, nhãn, tường) và các nét bút đã xong được vẽ sẵn vào lớp đệm
    // theo tỉ lệ hiện tại; mỗi khung hình chỉ cần "dán" lớp đệm -> nhẹ cho máy yếu.
    if (this.ensureLayers(world)) {
      const [ox, oy] = this.toScreen(0, 0);
      const L = this.layers;
      // vị trí dán lớp đệm làm tròn theo điểm ảnh thiết bị để hình luôn sắc nét
      const bx = Math.round((ox - L.padL) * dpr), by = Math.round((oy - L.fieldH - L.padT) * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(L.static, bx, by);
      if (this.overlay) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.drawOverlayPaths(ctx, s); ctx.setTransform(1, 0, 0, 1, 0, 0); }
      this.updateTrailLayer(world);
      ctx.drawImage(L.trail, bx, by);
      // nét đang vẽ dở (nét cuối) vẽ trực tiếp, cùng gốc tọa độ với lớp đệm
      const last = world.trail.length ? world.trail[world.trail.length - 1] : null;
      if (last) {
        ctx.setTransform(dpr * s, 0, 0, -dpr * s, bx + L.padL * dpr, by + (L.padT + L.fieldH) * dpr);
        this.strokeSegments(ctx, [last], world.field);
      }
    } else {
      this.drawStatic(ctx, world, W / 2 - this.view.cx * s, H / 2 + this.view.cy * s, dpr, true);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.drawOverlayPaths(ctx, s);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawOverlayGhosts(ctx, world, s);
    this.drawObjects(ctx, world, s, false);
    this.drawRobot(ctx, world, s, now);
    this.drawObjects(ctx, world, s, true);
    this.drawEffects(ctx, now);
    this.drawBubble(ctx, world, s);
  }

  // Vẽ phần tĩnh của sân lên ctx (gốc sân ở (ox, oy) theo px CSS). withTrail: vẽ luôn nét bút (chế độ không đệm).
  drawStatic(ctx, world, ox, oy, dpr, withTrail) {
    const f = world.field;
    const s = this.view.scale;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = f.background;
    ctx.fillRect(ox, oy - f.height * s, f.width * s, f.height * s);
    ctx.restore();
    ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * ox, dpr * oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, f.width, f.height);
    ctx.clip();
    this.drawZones(ctx, f);
    this.drawLines(ctx, f);
    if (this.showGrid && f.grid) this.drawGrid(ctx, f, s);
    this.drawGuides(ctx, f, s);
    if (withTrail) this.strokeSegments(ctx, world.trail, f);
    ctx.restore();
    this.drawObstacles(ctx, f);
    if (f.border) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this.colors.wall;
      ctx.lineWidth = 3;
      ctx.strokeRect(-1.5, -1.5, f.width + 3, f.height + 3);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const toScreen = (x, y) => [ox + x * s, oy - y * s];
    if (this.showGrid && f.grid && f.grid.labels) this.drawAxisLabels(ctx, f, s, toScreen);
    this.drawZoneLabels(ctx, f, s, toScreen);
  }

  // Tạo/cập nhật lớp đệm. Trả về false nếu lớp đệm quá lớn (phóng to rất nhiều) -> vẽ trực tiếp.
  ensureLayers(world) {
    const f = world.field;
    const s = this.view.scale, dpr = this.dpr;
    const padL = 40, padR = 24, padT = 24, padB = 34;
    const fieldW = f.width * s, fieldH = f.height * s;
    const wPx = Math.ceil((fieldW + padL + padR) * dpr), hPx = Math.ceil((fieldH + padT + padB) * dpr);
    if (wPx > 4096 || hPx > 4096) { this.layers = null; return false; }
    const key = [f.id, f.version, f.seed, (f.guides || []).length, wPx, hPx, s, dpr, this.showGrid, this.colors.wall, this.colors.label, this.lang()].join('|');
    if (this.layers && this.layers.key === key) return true;
    const mk = () => { const c = document.createElement('canvas'); c.width = wPx; c.height = hPx; return c; };
    const L = this.layers && this.layers.static.width === wPx && this.layers.static.height === hPx
      ? this.layers : { static: mk(), trail: mk() };
    L.key = key; L.padL = padL; L.padT = padT; L.fieldW = fieldW; L.fieldH = fieldH;
    const sctx = L.static.getContext('2d');
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, wPx, hPx);
    this.drawStatic(sctx, world, padL, padT + fieldH, dpr, false);
    L.trailRef = null;
    L.trailCount = 0;
    this.layers = L;
    return true;
  }

  // Vẽ thêm các nét bút đã hoàn tất vào lớp đệm (nét cuối vẫn có thể dài thêm nên vẽ trực tiếp)
  updateTrailLayer(world) {
    const L = this.layers;
    const trail = world.trail;
    const tctx = L.trail.getContext('2d');
    const dpr = this.dpr, s = this.view.scale;
    if (L.trailRef !== trail || trail.length - 1 < L.trailCount) {
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.clearRect(0, 0, L.trail.width, L.trail.height);
      L.trailRef = trail;
      L.trailCount = 0;
    }
    const done = trail.length - 1;
    if (done > L.trailCount) {
      tctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * L.padL, dpr * (L.padT + L.fieldH));
      tctx.save();
      tctx.beginPath();
      tctx.rect(0, 0, world.field.width, world.field.height);
      tctx.clip();
      this.strokeSegments(tctx, trail.slice(L.trailCount, done), world.field);
      tctx.restore();
      L.trailCount = done;
    }
  }

  invalidateLayers() { this.layers = null; this.dirty = true; }

  drawZones(ctx, f) {
    for (const z of f.zones) {
      if (z.hidden) continue;
      ctx.fillStyle = z.color;
      ctx.strokeStyle = z.color;
      ctx.beginPath();
      if (z.shape === 'circle') ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      else if (z.shape === 'polygon' && z.points) {
        z.points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
      } else ctx.rect(z.x, z.y, z.w, z.h);
      if (z.outline) { ctx.lineWidth = 1.5; ctx.setLineDash([3, 2]); ctx.stroke(); ctx.setLineDash([]); } else ctx.fill();
    }
  }

  // Nét mẫu của bài học: đường đứt đoạn mờ để học sinh vẽ theo
  drawGuides(ctx, f, s) {
    if (!f.guides || !f.guides.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([7 / s, 6 / s]);
    for (const g of f.guides) {
      ctx.strokeStyle = g.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = Math.max(g.width, 2.4 / s);
      ctx.beginPath();
      g.points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (g.closed) ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLines(ctx, f) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const ln of f.lines) {
      if (ln.points.length < 2) continue;
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = ln.width;
      ctx.beginPath();
      ln.points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (ln.closed) ctx.closePath();
      ctx.stroke();
    }
  }

  drawGrid(ctx, f, s) {
    const g = f.grid;
    const dark = brightnessOf(f.background) < 45;
    const ink = dark ? '255,255,255' : '30,41,59';
    const minor = g.minor > 0 ? g.minor : 10;
    const major = g.major > 0 ? g.major : minor * 5;
    if (g.style === 'dots') {
      ctx.fillStyle = `rgba(${ink},0.28)`;
      const r = Math.max(0.35, 1.3 / s);
      for (let x = minor; x < f.width; x += minor) {
        for (let y = minor; y < f.height; y += minor) {
          const isMajor = Math.abs(x % major) < 1e-6 && Math.abs(y % major) < 1e-6;
          ctx.beginPath();
          ctx.arc(x, y, isMajor ? r * 1.8 : r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }
    const drawSet = (step, skipMajor, alpha, width) => {
      ctx.beginPath();
      for (let x = step; x < f.width - 1e-6; x += step) {
        if (skipMajor && Math.abs(x / major - Math.round(x / major)) < 1e-6) continue;
        ctx.moveTo(x, 0); ctx.lineTo(x, f.height);
      }
      for (let y = step; y < f.height - 1e-6; y += step) {
        if (skipMajor && Math.abs(y / major - Math.round(y / major)) < 1e-6) continue;
        ctx.moveTo(0, y); ctx.lineTo(f.width, y);
      }
      ctx.strokeStyle = `rgba(${ink},${alpha})`;
      ctx.lineWidth = width / s;
      ctx.stroke();
    };
    if (minor * s >= 5) drawSet(minor, true, 0.09, 1);
    drawSet(major, false, 0.2, 1.2);
    if (g.axes) {
      ctx.strokeStyle = `rgba(${ink},0.45)`;
      ctx.lineWidth = 2.2 / s;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(f.width, 0);
      ctx.moveTo(0, 0); ctx.lineTo(0, f.height);
      ctx.stroke();
    }
  }

  drawAxisLabels(ctx, f, s, toScreen) {
    const g = f.grid;
    const major = g.major || 50;
    const minor = g.minor || 10;
    const step = minor * s >= 34 ? minor : major;
    ctx.fillStyle = this.colors.label;
    ctx.font = '700 11px Nunito, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = 0; x <= f.width + 1e-6; x += step) {
      const [sx, sy] = toScreen(x, 0);
      ctx.fillText(String(Math.round(x)), sx, sy + 6);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = step; y <= f.height + 1e-6; y += step) {
      const [sx, sy] = toScreen(0, y);
      ctx.fillText(String(Math.round(y)), sx - 6, sy);
    }
  }

  drawZoneLabels(ctx, f, s, toScreen) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const z of f.zones) {
      if (z.hidden) continue;
      const text = labelText(z.label, this.lang());
      if (!text) continue;
      let cx = z.x, cy = z.y, size = z.r * 2, width = z.r * 2;
      if (z.shape === 'rect') {
        cx = z.x + z.w / 2; cy = z.y + z.h / 2; size = Math.min(z.w, z.h); width = z.w;
        // nhãn ở mép trên (khi robot thường đứng giữa vùng, ví dụ Căn cứ)
        if (z.labelPos === 'top') { size = Math.min(size, 22); cy = z.y + z.h - size / 2 - 2; }
      }
      const [sx, sy] = toScreen(cx, cy);
      let px = Math.max(9, Math.min(24, size * s * 0.55));
      ctx.font = `800 ${px}px Nunito, "Segoe UI", sans-serif`;
      // thu nhỏ chữ cho vừa bề ngang vùng
      const tw = ctx.measureText(text).width;
      if (tw > width * s * 0.88) {
        px = Math.max(8, px * (width * s * 0.88) / tw);
        ctx.font = `800 ${px}px Nunito, "Segoe UI", sans-serif`;
      }
      // vùng chỉ có viền (không tô màu): chữ cùng màu viền
      ctx.fillStyle = z.outline ? z.color : (brightnessOf(z.color) > 60 ? '#1F2430' : '#FFFFFF');
      ctx.fillText(text, sx, sy + 1);
    }
  }

  lang() { return this.opts.getLang ? this.opts.getLang() : 'vi'; }

  // Vật thể: khối vuông, bóng, lon, người. heldOnly: chỉ vẽ vật đang gắp (vẽ trên robot)
  drawObjects(ctx, world, s, heldOnly) {
    const r = world.robot;
    for (const o of world.objects) {
      if (!!o.held !== heldOnly) continue;
      const [sx, sy] = this.toScreen(o.x, o.y);
      const lifted = o.held ? 1 - r.armPos : 0;
      const scale = s * (1 + 0.18 * lifted);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);
      // bóng đổ (xa hơn khi được nhấc lên)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(0.5 + lifted * 1.5, 0.8 + lifted * 2.5, o.size / 2 + 0.3, 0, Math.PI * 2);
      ctx.fill();
      const half = o.size / 2;
      if (o.kind === 'cube') {
        ctx.fillStyle = o.color;
        roundRect(ctx, -half, -half, o.size, o.size, 1.4);
        ctx.fill();
        ctx.strokeStyle = shade(o.color, -0.35);
        ctx.lineWidth = 0.6;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        roundRect(ctx, -half + 1, -half + 1, o.size - 2, o.size * 0.38, 1);
        ctx.fill();
      } else if (o.kind === 'ball') {
        const g = ctx.createRadialGradient(-half * 0.35, -half * 0.35, 0.5, 0, 0, half);
        g.addColorStop(0, shade(o.color, 0.55));
        g.addColorStop(1, o.color);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, half, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = shade(o.color, -0.35);
        ctx.lineWidth = 0.5;
        ctx.stroke();
      } else if (o.kind === 'can') {
        ctx.fillStyle = shade(o.color, -0.25);
        ctx.beginPath(); ctx.arc(0, 0, half, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = o.color;
        ctx.beginPath(); ctx.arc(0, 0, half * 0.78, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 0.45;
        ctx.beginPath(); ctx.arc(0, 0, half * 0.5, 0, Math.PI * 2); ctx.stroke();
      } else {
        // người cần giải cứu: đầu tròn có khuôn mặt
        ctx.fillStyle = o.color;
        ctx.beginPath(); ctx.arc(0, 0, half, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = shade(o.color, -0.4);
        ctx.lineWidth = 0.5;
        ctx.stroke();
        ctx.fillStyle = '#FFE8CC';
        ctx.beginPath(); ctx.arc(0, 0.2, half * 0.62, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1F2430';
        ctx.beginPath(); ctx.arc(-1, -0.5, 0.45, 0, Math.PI * 2); ctx.arc(1, -0.5, 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1F2430';
        ctx.lineWidth = 0.35;
        ctx.beginPath(); ctx.arc(0, 0.6, 1.1, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawObstacles(ctx, f) {
    for (const b of f.boxes) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
    ctx.lineCap = 'round';
    for (const w of f.walls) {
      ctx.strokeStyle = w.color;
      ctx.lineWidth = w.t;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }
  }

  strokeSegments(ctx, trail) {
    if (!trail.length) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let style = null, width = 0;
    let lx = NaN, ly = NaN;
    ctx.beginPath();
    for (const seg of trail) {
      if (seg.color !== style || seg.width !== width) {
        if (style !== null) ctx.stroke();
        style = seg.color; width = seg.width;
        ctx.strokeStyle = style;
        ctx.lineWidth = width * 0.5;
        ctx.beginPath();
        lx = NaN;
      }
      if (seg.x1 !== lx || seg.y1 !== ly) ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      lx = seg.x2; ly = seg.y2;
    }
    ctx.stroke();
  }

  // { paths: [{ points: [[x, y]...], color, width, dash, alpha, label }], ghosts: [{ path: [[nhịp, x, y, hướng]...], color, label }] }
  setOverlay(o) {
    this.overlay = o && ((o.paths && o.paths.length) || (o.ghosts && o.ghosts.length)) ? o : null;
    this.dirty = true;
  }

  // Vệt đường đi (lần trước mờ, đường đúng nét đứt) + robot "bóng ma" chạy theo cùng nhịp với lần chạy hiện tại
  drawOverlayPaths(ctx, s) {
    const o = this.overlay;
    if (!o || !o.paths || !o.paths.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const p of o.paths) {
      if (!p.points || p.points.length < 2) continue;
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = p.alpha ?? 0.5;
      ctx.lineWidth = Math.max(2, (p.width || 3) * Math.min(1.6, s / 2));
      ctx.setLineDash(p.dash ? [9, 7] : []);
      ctx.beginPath();
      p.points.forEach((pt, i) => { const [x, y] = this.toScreen(pt[0], pt[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
      if (p.label) {
        const end = p.points[p.points.length - 1];
        const [ex, ey] = this.toScreen(end[0], end[1]);
        ctx.setLineDash([]);
        ctx.globalAlpha = Math.min(1, (p.alpha ?? 0.5) + 0.35);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  drawOverlayGhosts(ctx, world, s) {
    const o = this.overlay;
    if (!o || !o.ghosts || !o.ghosts.length) return;
    ctx.save();
    const R = ROBOT.radius * s;
    for (const g of o.ghosts) {
      const at = ghostAt(g.path, world.tick);
      if (!at) continue;
      const [gx, gy] = this.toScreen(at.x, at.y);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.globalAlpha = at.done ? 0.32 : 0.5;
      ctx.rotate(at.h * Math.PI / 180);
      ctx.fillStyle = g.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // mũi chỉ hướng
      ctx.globalAlpha = at.done ? 0.45 : 0.85;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.moveTo(0, -R * 0.78); ctx.lineTo(R * 0.34, -R * 0.2); ctx.lineTo(-R * 0.34, -R * 0.2); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (g.label) {
        ctx.globalAlpha = at.done ? 0.6 : 0.95;
        ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
        const tw = ctx.measureText(g.label).width;
        const lx = gx - tw / 2 - 6, ly = gy - R - 22;
        ctx.fillStyle = g.color;
        ctx.beginPath(); ctx.roundRect(lx, ly, tw + 12, 17, 8); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(g.label, lx + 6, ly + 12.5);
      }
    }
    ctx.restore();
  }

  // ảnh màn hình bộ não (vẽ lại khi nội dung đổi)
  screenCanvas(screen) {
    if (!this.scr) { this.scr = document.createElement('canvas'); this.scr.width = 160; this.scr.height = 108; this.scrVer = -1; }
    const v = screen ? screen.version : 0;
    if (v !== this.scrVer) { this.scrVer = v; drawRobotScreen(this.scr.getContext('2d'), screen, 160, 108); }
    return this.scr;
  }

  // robot em lắp trong Xưởng (bản 2.21.0-beta.29): hình chiếu từ trên xuống (cm, x phải, y trước) — null = robot chuẩn
  setBuildShape(shape) {
    this.buildShape = shape && shape.length ? shape : null;
    this.dirty = true;
  }

  // robot chuẩn kiểu VEX IQ (bản 2.21.0-beta.30): hình chiếu của mẫu "Robot chuẩn" trong Xưởng
  get stdShape() {
    if (!Stage.stdShapeCache) Stage.stdShapeCache = buildProfile(buildTemplate('std')).shape;
    return Stage.stdShapeCache;
  }

  drawBuilt(ctx, world, r, sh = this.buildShape) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of sh) { x0 = Math.min(x0, p.x - p.w / 2); x1 = Math.max(x1, p.x + p.w / 2); y0 = Math.min(y0, -p.y - p.l / 2); y1 = Math.max(y1, -p.y + p.l / 2); }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    roundRect(ctx, x0 + 0.6, y0 + 1.0, x1 - x0, y1 - y0, 1.5);
    ctx.fill();
    // chi tiết thấp vẽ trước, cao vẽ sau (shape đã xếp theo đỉnh)
    for (const p of sh) {
      const x = p.x - p.w / 2, y = -p.y - p.l / 2, m = Math.min(p.w, p.l);
      const col = p.type === 'touchled' && r.led ? r.led : p.color;
      if (p.type === 'touchled' && r.led) {
        const gl = ctx.createRadialGradient(p.x, -p.y, 0.4, p.x, -p.y, 5.5);
        gl.addColorStop(0, r.led); gl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, -p.y, 5.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = col;
      roundRect(ctx, x, y, p.w, p.l, p.round ? m * 0.45 : Math.min(0.5, m * 0.3));
      ctx.fill();
      ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = 0.3; ctx.stroke();
      if (p.type === 'brain') {
        let w = p.w * 0.78, h = w * 108 / 160;
        if (h > p.l * 0.6) { h = p.l * 0.6; w = h * 160 / 108; }
        const cx = p.x, cy = -p.y - p.l * 0.12;
        ctx.fillStyle = '#15181D';
        roundRect(ctx, cx - w / 2 - 0.3, cy - h / 2 - 0.3, w + 0.6, h + 0.6, 0.4); ctx.fill();
        ctx.drawImage(this.screenCanvas(world.screen), cx - w / 2, cy - h / 2, w, h);
      }
    }
    // mũi tên nhỏ chỉ phía trước robot
    ctx.fillStyle = 'rgba(5, 150, 105, 0.85)';
    ctx.beginPath(); ctx.moveTo(0, y0 - 2.4); ctx.lineTo(-1.4, y0 - 0.8); ctx.lineTo(1.4, y0 - 0.8); ctx.closePath(); ctx.fill();
    return y0;
  }

  drawRobot(ctx, world, s, now) {
    const r = world.robot;
    const [sx, sy] = this.toScreen(r.x, r.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(r.heading * DEG);
    ctx.scale(s, s);
    if (this.buildShape) { this.drawBuilt(ctx, world, r); ctx.restore(); return; }
    {
      // robot chuẩn = mẫu "Robot chuẩn" của Xưởng VEX IQ; nam châm điện (đỏ) ở mũi khi sân có đĩa / khối để hút
      const y0 = this.drawBuilt(ctx, world, r, this.stdShape);
      if (world.objects.length || r.holding !== null) {
        ctx.fillStyle = '#868E96'; ctx.fillRect(-0.5, y0 - 1.4, 1.0, 1.4);
        ctx.fillStyle = '#C92A2A'; ctx.beginPath(); ctx.arc(0, y0 - 2.6, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }
    // bóng đổ
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.arc(0.5, 1.2, ROBOT.radius - 0.6, 0, Math.PI * 2);
    ctx.fill();
    // Robot kiểu VEX GO Code Base nhìn từ trên xuống (bản 2.21): tấm nền nhựa xám có lỗ, thanh dầm hai bên, chốt màu,
    // 2 bánh lớn + 2 động cơ, bộ não màu than có nút tròn và vòng đèn, LED Bumper ở mũi (đổi màu theo lệnh), Eye Sensor,
    // nam châm (khi sân có đĩa / khối). Mũi robot ở phía -y.
    const PLATE = '#C5CBD3', HOLE = '#8E97A3', BEAM = '#5A626D', DARK = '#2A2E35', TIRE = '#22262C', HUB = '#D9DEE4';
    // quãng đường mỗi bánh đã lăn (để gai bánh chạy)
    const tr = this.tread || (this.tread = { x: r.x, y: r.y, h: r.heading, l: 0, r: 0 });
    {
      const dx = r.x - tr.x, dy = r.y - tr.y;
      if (Math.hypot(dx, dy) < 60) {
        const d = dx * Math.sin(tr.h * DEG) + dy * Math.cos(tr.h * DEG);
        let dh = r.heading - tr.h; dh = ((dh + 540) % 360) - 180;
        const turn = dh * DEG * 9.2;
        tr.l += d + turn; tr.r += d - turn;
      }
      tr.x = r.x; tr.y = r.y; tr.h = r.heading;
    }
    // 2 bánh lớn (giữa thân, hơi lùi về sau) có gai chạy theo quãng đường
    for (const side of [-1, 1]) {
      const off = ((side < 0 ? tr.l : tr.r) % 1.4 + 1.4) % 1.4;
      const x = side * 9.3, wy = 1.6;
      ctx.fillStyle = TIRE;
      roundRect(ctx, x - 1.5, wy - 4.6, 3.0, 9.2, 1.1);
      ctx.fill();
      ctx.strokeStyle = '#3D434C'; ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (let k = -4; k <= 4; k++) { const yy = wy + k * 1.4 + off - 0.7; if (yy > wy - 4.2 && yy < wy + 4.2) { ctx.moveTo(x - 1.3, yy); ctx.lineTo(x + 1.3, yy); } }
      ctx.stroke();
      ctx.fillStyle = HUB;
      ctx.fillRect(x + side * 1.0 - 0.35, wy - 2.2, 0.7, 4.4);
    }
    // tấm nền có lưới lỗ
    ctx.fillStyle = PLATE;
    roundRect(ctx, -6.6, -8.4, 13.2, 16.8, 1.0);
    ctx.fill();
    ctx.strokeStyle = '#A9B1BB'; ctx.lineWidth = 0.3; ctx.stroke();
    ctx.fillStyle = HOLE;
    ctx.beginPath();
    for (let hy = -7.2; hy <= 7.4; hy += 1.8) for (let hx = -5.4; hx <= 5.5; hx += 1.8) { ctx.moveTo(hx + 0.32, hy); ctx.arc(hx, hy, 0.32, 0, Math.PI * 2); }
    ctx.fill();
    // 2 động cơ cạnh bánh
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#3B4048';
      roundRect(ctx, side * 6.9 - 1.3, -0.6, 2.6, 4.4, 0.5);
      ctx.fill();
    }
    // thanh dầm hai bên + chốt màu
    for (const side of [-1, 1]) {
      ctx.fillStyle = BEAM;
      roundRect(ctx, side * 5.6 - 0.75, -8.0, 1.5, 16.0, 0.6);
      ctx.fill();
      ctx.fillStyle = '#7C8590';
      for (let hy = -7.0; hy <= 7.1; hy += 2.0) { ctx.beginPath(); ctx.arc(side * 5.6, hy, 0.3, 0, Math.PI * 2); ctx.fill(); }
      for (const [hy, c] of [[-7.0, '#E03131'], [7.0, '#2F9E44']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(side * 5.6, hy, 0.55, 0, Math.PI * 2); ctx.fill(); }
    }
    // bánh xe nhỏ (bi lăn) phía trước dưới gầm
    ctx.fillStyle = '#9AA2AD';
    ctx.beginPath(); ctx.arc(0, -6.6, 1.1, 0, Math.PI * 2); ctx.fill();
    // bộ não: vuông màu than, màn hình ở nửa trước (hiện chữ của lệnh in + hình), nút tròn có vòng đèn xanh phía sau,
    // 2 cổng ở góc sau (bản 2.21.0-beta.21: thêm màn hình như bộ não VEX IQ thế hệ 2)
    ctx.fillStyle = DARK;
    roundRect(ctx, -4.2, -3.4, 8.4, 8.4, 1.1);
    ctx.fill();
    ctx.fillStyle = '#4A505A';
    for (const [px, py] of [[-3.1, 3.9], [3.1, 3.9]]) { roundRect(ctx, px - 0.6, py - 0.45, 1.2, 0.9, 0.2); ctx.fill(); }
    ctx.fillStyle = '#15181D';
    roundRect(ctx, -3.6, -3.0, 7.2, 5.1, 0.5);
    ctx.fill();
    ctx.drawImage(this.screenCanvas(world.screen), -3.3, -2.7, 6.6, 4.5);
    ctx.fillStyle = '#3A3F47';
    ctx.beginPath(); ctx.arc(0, 3.6, 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#40C057'; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.arc(0, 3.6, 1.05, 0, Math.PI * 2); ctx.stroke();
    // Eye Sensor (khối tối có mắt kính) ngay sau tấm cản
    ctx.fillStyle = '#1D2026';
    roundRect(ctx, -1.6, -8.9, 3.2, 1.6, 0.4);
    ctx.fill();
    ctx.fillStyle = '#6FA8DC';
    ctx.beginPath(); ctx.arc(0, -8.1, 0.5, 0, Math.PI * 2); ctx.fill();
    // nam châm điện (đỏ) — chỉ khi sân có đĩa / khối để hút, hoặc đang hút
    if (world.objects.length || r.holding !== null) {
      ctx.fillStyle = '#C92A2A';
      ctx.beginPath(); ctx.arc(0, -12.4, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#868E96';
      ctx.fillRect(-0.5, -11.4, 1.0, 1.2);
    }
    // LED Bumper ở mũi: tắt thì trắng sữa, bật thì phát màu đỏ / xanh lá
    if (r.led) {
      const glow = ctx.createRadialGradient(0, -10.2, 0.5, 0, -10.2, 6.5);
      glow.addColorStop(0, r.led);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -10.2, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = r.led || '#EEF1F4';
    roundRect(ctx, -5.0, -11.0, 10.0, 1.8, 0.8);
    ctx.fill();
    ctx.strokeStyle = r.led ? shade(r.led, -0.3) : '#AEB6C0'; ctx.lineWidth = 0.35; ctx.stroke();
    ctx.restore();
  }

  drawEffects(ctx, now) {
    for (const e of this.effects) {
      const k = (now - e.t) / 500;
      const [sx, sy] = this.toScreen(e.x, e.y);
      const rad = 8 + 16 * k;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#F59F00';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.moveTo(sx + Math.cos(a) * rad * 0.45, sy + Math.sin(a) * rad * 0.45);
        ctx.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  drawBubble(ctx, world, s) {
    const text = world.robot.sayText;
    if (!text) return;
    const [rx, ry] = this.toScreen(world.robot.x, world.robot.y);
    ctx.font = '700 14px Nunito, "Segoe UI", sans-serif';
    const maxW = 220;
    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    if (lines.length > 4) { lines.length = 4; lines[3] += '…'; }
    const lh = 19;
    const w = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))) + 22;
    const h = lines.length * lh + 14;
    const bx = Math.max(6, Math.min(this.W - w - 6, rx - w / 2));
    const by = Math.max(6, ry - ROBOT.radius * s - 16 - h);
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.18)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, bx, by, w, h, 12);
    ctx.fill();
    ctx.restore();
    // đuôi bong bóng
    const tx = Math.max(bx + 14, Math.min(bx + w - 14, rx));
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(tx - 7, by + h - 1);
    ctx.lineTo(tx + 7, by + h - 1);
    ctx.lineTo(tx, by + h + 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    roundRect(ctx, bx, by, w, h, 12);
    ctx.stroke();
    ctx.fillStyle = '#1E2633';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, bx + 11, by + 8 + i * lh));
  }
}
