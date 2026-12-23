// Vẽ sân khấu lên canvas: phông nền, nét bút, nhân vật (xoay / lật), bong bóng lời nói, ô hiện biến.
// Tọa độ logic 480 × 360, tâm (0, 0); tự co giãn theo khung và độ nét màn hình.
import { SPRITES, BACKDROPS, costumeOf } from '../../studio/library.js';
import { costumeAt, costumeList, backdropInfo } from '../../studio/assets.js';
import { STAGE_W, STAGE_H } from '../../studio/spec.js';
import { boundsOf } from '../../studio/runtime.js';

export const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
// ảnh của một trang phục / phông nền: hình SVG của thư viện hoặc ảnh tự tạo (data:)
export const entryUrl = (e) => (e.src ? e.src : svgUrl(e.svg));

const imgCache = new Map();
function imageUrl(url, onload) {
  let img = imgCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    imgCache.set(url, img);
    if (imgCache.size > 300) imgCache.delete(imgCache.keys().next().value);
  }
  if (!img.complete && onload) img.addEventListener('load', onload, { once: true });
  return img;
}

export function costumeImage(lib, idx, onload) { return imageUrl(entryUrl(costumeOf(lib, idx)), onload); }
export function backdropImage(id, onload, assets) { return imageUrl(entryUrl(backdropInfo(id, assets)), onload); }

function wrapText(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 6);
}

// trang phục đang mặc của một nhân vật (đã có sp.cos hoặc dùng thư viện) và ảnh của nó — dùng cả cho sân khấu 3D
export function costumeImageOf(sp, onload) {
  const cos = sp.cos ? costumeAt(sp.cos, sp.costume) : costumeOf(sp.lib, sp.costume);
  return cos ? { cos, img: imageUrl(entryUrl(cos), onload) } : null;
}

// Hiệu ứng đồ họa của Scratch (bản 2.21): màu, độ sáng, bóng ma bằng bộ lọc của canvas; pixel hóa, khảm, mắt cá, xoáy
// bằng cách vẽ lại hình trên một canvas phụ.
let fxCanvas = null;
function effectImage(img, w, h, fx) {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  if (!fxCanvas) fxCanvas = document.createElement('canvas');
  fxCanvas.width = W; fxCanvas.height = H;
  const c = fxCanvas.getContext('2d');
  c.clearRect(0, 0, W, H);
  const pix = Math.abs(fx.pixelate || 0);
  if (pix > 0) {
    const k = Math.max(1, Math.round(pix / 10 + 1));
    const tw = Math.max(1, Math.round(W / k)), th = Math.max(1, Math.round(H / k));
    c.imageSmoothingEnabled = true;
    c.drawImage(img, 0, 0, tw, th);
    c.imageSmoothingEnabled = false;
    c.drawImage(fxCanvas, 0, 0, tw, th, 0, 0, W, H);
  } else c.drawImage(img, 0, 0, W, H);
  const mos = Math.round(Math.abs(fx.mosaic || 0) / 10) + 1;
  if (mos > 1) {
    const tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    tmp.getContext('2d').drawImage(fxCanvas, 0, 0);
    c.clearRect(0, 0, W, H);
    for (let i = 0; i < mos; i++) for (let j = 0; j < mos; j++) c.drawImage(tmp, i * W / mos, j * H / mos, W / mos, H / mos);
  }
  const fish = fx.fisheye || 0, whirl = fx.whirl || 0;
  if ((fish || whirl) && W * H <= 400 * 400) {
    const src = c.getImageData(0, 0, W, H), out = c.createImageData(W, H);
    const cx = W / 2, cy = H / 2, R = Math.min(cx, cy);
    const power = Math.max(0, (fish + 100) / 100);
    const ang = (whirl * Math.PI) / 180;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let dx = (x - cx) / R, dy = (y - cy) / R;
        let r = Math.hypot(dx, dy);
        if (r < 1) {
          if (fish) { const nr = r ** power; dx = r ? dx / r * nr : 0; dy = r ? dy / r * nr : 0; r = nr; }
          if (whirl) { const a = ang * (1 - r) * (1 - r); const cs = Math.cos(a), sn = Math.sin(a); [dx, dy] = [dx * cs - dy * sn, dx * sn + dy * cs]; }
        }
        const sx = Math.round(cx + dx * R), sy = Math.round(cy + dy * R);
        const o = (y * W + x) * 4;
        if (sx >= 0 && sy >= 0 && sx < W && sy < H) { const s = (sy * W + sx) * 4; out.data[o] = src.data[s]; out.data[o + 1] = src.data[s + 1]; out.data[o + 2] = src.data[s + 2]; out.data[o + 3] = src.data[s + 3]; }
      }
    }
    c.putImageData(out, 0, 0);
  }
  return fxCanvas;
}
function hasShapeFx(fx) { return fx && (fx.pixelate || fx.mosaic || fx.fisheye || fx.whirl); }

// vẽ một nhân vật quanh tâm xoay của trang phục
function drawSpriteOn(c, sp, onload) {
  const info = costumeImageOf(sp, onload);
  if (!info) return;
  const { cos, img } = info;
  if (!img.complete || !img.naturalWidth) return;
  const k = sp.size / 100;
  const cx = cos.cx === undefined ? cos.w / 2 : cos.cx, cy = cos.cy === undefined ? cos.h / 2 : cos.cy;
  const fx = sp.effects || {};
  c.save();
  c.translate(sp.x + STAGE_W / 2, STAGE_H / 2 - sp.y);
  if (sp.rotation === 'all') c.rotate(((sp.dir - 90) * Math.PI) / 180);
  else if (sp.rotation === 'left-right' && sp.dir < 0) c.scale(-1, 1);
  if (fx.ghost) c.globalAlpha = Math.max(0, 1 - fx.ghost / 100);
  const filters = [];
  if (fx.color) filters.push(`hue-rotate(${(fx.color / 200) * 360}deg)`);
  if (fx.brightness) filters.push(`brightness(${Math.max(0, 1 + fx.brightness / 100)})`);
  if (filters.length && 'filter' in c) c.filter = filters.join(' ');
  const src = hasShapeFx(fx) ? effectImage(img, cos.w * k, cos.h * k, fx) : img;
  c.drawImage(src, -cx * k, -cy * k, cos.w * k, cos.h * k);
  c.restore();
}

export class StageCanvas {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts;
    this.scene = null;
    this.pen = document.createElement('canvas');
    this.pen.width = STAGE_W * 2;
    this.pen.height = STAGE_H * 2;
    this.penCtx = this.pen.getContext('2d');
    this.penDrawn = 0;
    this.penLines = null;
    this.dirty = true;
    this.redraw = () => { this.dirty = true; };
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement);
    this.resize();
  }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    let w = box.width, h = box.width * (STAGE_H / STAGE_W);
    if (h > box.height && box.height > 50) { h = box.height; w = h * (STAGE_W / STAGE_H); }
    w = Math.max(160, Math.floor(w));
    h = Math.floor(w * (STAGE_H / STAGE_W));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cssW = w;
    this.cssH = h;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.scale = (w / STAGE_W) * dpr;
    this.dirty = true;
  }

  // điểm trên màn hình -> tọa độ sân khấu
  toStage(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * STAGE_W - STAGE_W / 2;
    const y = STAGE_H / 2 - ((clientY - r.top) / r.height) * STAGE_H;
    return { x: Math.round(x), y: Math.round(y) };
  }

  // scene: { backdrop, sprites, penLines, monitors, selected, editing }
  setScene(scene) {
    this.scene = scene;
    this.dirty = true;
  }

  syncPen(lines) {
    const p = this.penCtx;
    if (lines !== this.penLines || lines.length < this.penDrawn) {
      p.clearRect(0, 0, this.pen.width, this.pen.height);
      this.penDrawn = 0;
      this.penLines = lines;
    }
    p.lineCap = 'round';
    p.lineJoin = 'round';
    for (let i = this.penDrawn; i < lines.length; i++) {
      const l = lines[i];
      if (l.stamp) {
        // khối "đóng dấu": in hình nhân vật vào lớp nét vẽ
        const sp = (this.scene && (this.scene.sprites || []).find((x) => x.id === l.spriteId)) || null;
        p.save();
        p.scale(2, 2);
        drawSpriteOn(p, { ...(sp || {}), lib: l.lib, costume: l.costume, x: l.x, y: l.y, dir: l.dir, size: l.size, rotation: l.rotation, effects: l.effects }, this.redraw);
        p.restore();
        continue;
      }
      p.globalAlpha = l.alpha === undefined ? 1 : l.alpha;
      p.strokeStyle = l.color;
      p.lineWidth = l.size * 2;
      p.beginPath();
      p.moveTo((l.x1 + STAGE_W / 2) * 2, (STAGE_H / 2 - l.y1) * 2);
      p.lineTo((l.x2 + STAGE_W / 2) * 2 + (l.x1 === l.x2 && l.y1 === l.y2 ? 0.01 : 0), (STAGE_H / 2 - l.y2) * 2);
      p.stroke();
      p.globalAlpha = 1;
    }
    this.penDrawn = lines.length;
  }

  draw() {
    if (!this.dirty || !this.scene) return;
    this.dirty = false;
    const c = this.ctx;
    const s = this.scene;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.clearRect(0, 0, STAGE_W, STAGE_H);
    const bg = backdropImage(s.backdrop, this.redraw, s.assets);
    if (bg.complete) c.drawImage(bg, 0, 0, STAGE_W, STAGE_H);
    else { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, STAGE_W, STAGE_H); }
    if (this.underlay) this.underlay(c);   // camera của phần mở rộng Cảm biến Video
    this.syncPen(s.penLines || []);
    c.drawImage(this.pen, 0, 0, STAGE_W, STAGE_H);
    const sprites = (s.sprites || []).filter((sp) => sp.visible).sort((a, b) => a.layer - b.layer);
    for (const sp of sprites) this.drawSprite(sp);
    if (s.editing && s.selected) {
      const sel = (s.sprites || []).find((sp) => sp.id === s.selected);
      if (sel) {
        const b = boundsOf(sel);
        c.save();
        c.setLineDash([5, 4]);
        c.strokeStyle = '#059669';
        c.lineWidth = 2;
        c.strokeRect(b.l + STAGE_W / 2 - 3, STAGE_H / 2 - b.t - 3, b.w + 6, b.h + 6);
        c.restore();
      }
    }
    for (const sp of sprites) if (sp.say) this.drawBubble(sp);
    this.drawMonitors(s.monitors || []);
  }

  drawSprite(sp) { drawSpriteOn(this.ctx, sp, this.redraw); }

  drawBubble(sp) {
    const c = this.ctx;
    const b = boundsOf(sp);
    c.save();
    c.font = '700 13px Nunito, "Segoe UI", sans-serif';
    const lines = wrapText(c, sp.say.text, 150);
    const w = Math.max(40, Math.min(170, Math.max(...lines.map((l) => c.measureText(l).width)) + 20));
    const h = lines.length * 16 + 14;
    let x = b.r + STAGE_W / 2 - 10, y = STAGE_H / 2 - b.t - h - 12;
    if (x + w > STAGE_W - 2) x = Math.max(2, b.l + STAGE_W / 2 - w + 10);
    if (y < 2) y = 2;
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#8C9BB5';
    c.lineWidth = 1.5;
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, 10); else c.rect(x, y, w, h);
    c.fill();
    c.stroke();
    if (sp.say.kind === 'think') {
      for (const [dx, dy, r] of [[10, h + 6, 4], [4, h + 13, 2.5]]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, Math.PI * 2); c.fill(); c.stroke(); }
    } else {
      c.beginPath();
      c.moveTo(x + 12, y + h - 1);
      c.lineTo(x + 6, y + h + 10);
      c.lineTo(x + 24, y + h - 1);
      c.fill();
      c.stroke();
      c.fillRect(x + 11, y + h - 3, 14, 3);
    }
    c.fillStyle = '#1E2633';
    c.textBaseline = 'top';
    lines.forEach((l, i) => c.fillText(l, x + 10, y + 7 + i * 16));
    c.restore();
  }

  drawMonitors(list) {
    const c = this.ctx;
    c.save();
    c.font = '800 12px Nunito, "Segoe UI", sans-serif';
    c.textBaseline = 'middle';
    let y = 6;
    for (const m of list) {
      if (m.list) {
        // danh sách (khối "hiện danh sách"): khung có tên, các phần tử đánh số, độ dài
        const items = m.list.slice(-12);
        const w = 130, h = 28 + Math.max(1, items.length) * 18 + 18;
        const x = STAGE_W - w - 6;
        c.fillStyle = 'rgba(255,255,255,.95)';
        c.strokeStyle = '#C7D0DD';
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, h, 6); else c.rect(x, y, w, h);
        c.fill(); c.stroke();
        c.fillStyle = '#344054';
        c.fillText(m.name, x + 8, y + 12);
        items.forEach((it, i) => {
          c.fillStyle = '#868E96';
          c.fillText(String(m.list.length - items.length + i + 1), x + 8, y + 32 + i * 18);
          c.fillStyle = '#E8590C';
          c.beginPath();
          if (c.roundRect) c.roundRect(x + 28, y + 24 + i * 18, w - 36, 16, 4); else c.rect(x + 28, y + 24 + i * 18, w - 36, 16);
          c.fill();
          c.fillStyle = '#FFFFFF';
          c.fillText(String(it).slice(0, 14), x + 32, y + 32 + i * 18);
        });
        c.fillStyle = '#344054';
        c.fillText(`= ${m.list.length}`, x + 8, y + h - 9);
        y += h + 6;
        continue;
      }
      const nameW = c.measureText(m.name).width;
      const valW = Math.max(24, c.measureText(m.value).width + 12);
      const w = nameW + valW + 18;
      c.fillStyle = 'rgba(255,255,255,.92)';
      c.strokeStyle = '#C7D0DD';
      c.beginPath();
      if (c.roundRect) c.roundRect(6, y, w, 24, 6); else c.rect(6, y, w, 24);
      c.fill();
      c.stroke();
      c.fillStyle = '#344054';
      c.fillText(m.name, 12, y + 12);
      c.fillStyle = '#D6336C';
      c.beginPath();
      if (c.roundRect) c.roundRect(14 + nameW, y + 4, valW, 16, 5); else c.rect(14 + nameW, y + 4, valW, 16);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.fillText(m.value, 14 + nameW + 6, y + 12);
      y += 30;
    }
    c.restore();
  }

  destroy() { this.ro.disconnect(); }
}

export function spriteThumb(lib, size = 40) {
  const c = costumeOf(lib, 0);
  return `<img class="st-thumb-img" src="${entryUrl(c)}" width="${size}" height="${size}" alt="" draggable="false">`;
}

// hình thu nhỏ của một trang phục (thư viện hoặc ảnh tự tạo)
export function costumeThumb(entry, size = 40) {
  return `<img class="st-thumb-img" src="${entryUrl(entry)}" width="${size}" height="${size}" alt="" draggable="false">`;
}

// hình thu nhỏ của nhân vật theo trang phục đang mặc
export function spriteThumbOf(sprite, assets, size = 40) {
  return costumeThumb(costumeAt(costumeList(sprite, assets), sprite.costume || 0), size);
}

export function backdropThumb(id, w = 64, assets) {
  const b = backdropInfo(id, assets);
  return `<img class="st-thumb-img st-bd-img" src="${entryUrl(b)}" width="${w}" height="${Math.round(w * 0.75)}" alt="" draggable="false">`;
}

// hình thu nhỏ của cả dự án (phông nền + nhân vật) — dùng trong danh sách dự án
export function stageProjectThumb(project, w = 160) {
  const h = Math.round(w * 0.75);
  const parts = [`<image href="${entryUrl(BACKDROPS[project.backdrop] || BACKDROPS.blank)}" width="480" height="360"/>`];
  for (const sp of project.sprites || []) {
    if (!sp.visible) continue;
    const k = sp.size / 100;
    // nhân vật dùng ảnh tự tạo: danh sách dự án không lưu ảnh (cho nhẹ) -> vẽ ô thay thế
    if (sp.custom) { parts.push(`<rect x="${sp.x + 240 - 30 * k}" y="${180 - sp.y - 30 * k}" width="${60 * k}" height="${60 * k}" rx="${12 * k}" fill="#B197FC" opacity=".85"/>`); continue; }
    if (!SPRITES[sp.lib]) continue;
    const c = costumeOf(sp.lib, sp.costume);
    parts.push(`<image href="${entryUrl(c)}" x="${sp.x + 240 - (c.w * k) / 2}" y="${180 - sp.y - (c.h * k) / 2}" width="${c.w * k}" height="${c.h * k}"/>`);
  }
  return `<svg class="field-thumb" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" width="${w}" height="${h}">${parts.join('')}</svg>`;
}

// ảnh thu nhỏ của dự án (vị trí ban đầu, có cả ảnh tự tạo) — lưu kèm dự án để danh sách dự án hiện đúng hình.
// Ảnh nào chưa tải xong thì bỏ qua (lần lưu sau sẽ đủ).
export function renderProjectThumb(project, w = 160) {
  const h = Math.round(w * 0.75);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  const k = w / STAGE_W;
  c.setTransform(k, 0, 0, k, 0, 0);
  const bg = backdropImage(project.backdrop, null, project.assets);
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, STAGE_W, STAGE_H);
  if (bg.complete && bg.naturalWidth) c.drawImage(bg, 0, 0, STAGE_W, STAGE_H);
  for (const sp of project.sprites || []) if (sp.visible) drawSpriteOn(c, { ...sp, cos: costumeList(sp, project.assets) }, null);
  let url = '';
  try { url = cv.toDataURL('image/webp', 0.72); } catch (_) { url = ''; }
  if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', 0.75);
  return url;
}
