// Đọc ảnh tải lên / ảnh vẽ để dùng làm trang phục hoặc phông nền: thu nhỏ, cắt viền trong suốt, nén (WebP, không được thì PNG / JPEG).
import { ASSET_LIMITS } from '../../studio/assets.js';

export const COSTUME_MAX = 240;   // cạnh dài nhất của trang phục trên sân khấu (cỡ 100%)
const FILE_MAX = 10 * 1024 * 1024;

export class ImageError extends Error {
  constructor(code) { super(code); this.code = code; }
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new ImageError('read'));
    r.readAsDataURL(file);
  });
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageError('decode'));
    img.src = url;
  });
}

// nén canvas: ảnh có nền trong suốt -> WebP (hoặc PNG); phông nền -> WebP (hoặc JPEG)
export function encodeCanvas(canvas, { opaque = false, quality = 0.88 } = {}) {
  let url = '';
  try { url = canvas.toDataURL('image/webp', quality); } catch (_) { url = ''; }
  if (!url.startsWith('data:image/webp')) url = opaque ? canvas.toDataURL('image/jpeg', quality) : canvas.toDataURL('image/png');
  return url;
}

// khung bao phần có màu (alpha > 8); null nếu trống
export function opaqueBounds(canvas) {
  const { width: w, height: h } = canvas;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[row + x * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// canvas (ảnh vẽ ở tỉ lệ `scale` điểm ảnh / đơn vị sân khấu) -> trang phục { src, w, h, cx, cy } đã cắt viền trong suốt;
// center: tâm xoay (điểm ảnh của canvas), mặc định giữa canvas
export function canvasToCostume(canvas, scale = 2, center = null) {
  const b = opaqueBounds(canvas);
  if (!b) throw new ImageError('empty');
  const pad = 2;
  const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad);
  const w = Math.min(canvas.width - x, b.w + pad * 2), h = Math.min(canvas.height - y, b.h + pad * 2);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h);
  const c = center || { x: canvas.width / 2, y: canvas.height / 2 };
  const r = fit({ canvas: out, w: w / scale, h: h / scale });
  return { ...r, cx: Math.round(((c.x - x) / scale) * 10) / 10, cy: Math.round(((c.y - y) / scale) * 10) / 10 };
}

// giữ ảnh dưới giới hạn dung lượng: giảm chất lượng rồi giảm cỡ điểm ảnh nếu cần
function fit({ canvas, w, h }, opaque = false) {
  let c = canvas;
  for (let q = 0.88, i = 0; i < 6; i++) {
    const src = encodeCanvas(c, { opaque, quality: q });
    if (src.length <= ASSET_LIMITS.imageBytes) return { src, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 };
    if (q > 0.6) { q -= 0.14; continue; }
    const s = document.createElement('canvas');
    s.width = Math.max(1, Math.round(c.width * 0.75));
    s.height = Math.max(1, Math.round(c.height * 0.75));
    s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
    c = s;
  }
  throw new ImageError('tooBig');
}

// file ảnh -> trang phục (cạnh dài tối đa 240 trên sân khấu, lưu điểm ảnh gấp đôi cho nét) hoặc phông nền 480 × 360 (phủ kín, cắt giữa)
export async function readImageFile(file, kind = 'costume') {
  if (!file || !/^image\//.test(file.type || '')) throw new ImageError('notImage');
  if (file.size > FILE_MAX) throw new ImageError('fileTooBig');
  const img = await loadImage(await fileToDataUrl(file));
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
  if (!nw || !nh) throw new ImageError('decode');
  if (kind === 'backdrop') {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 360;
    const k = Math.max(480 / nw, 360 / nh);
    const dw = nw * k, dh = nh * k;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 480, 360);
    ctx.drawImage(img, (480 - dw) / 2, (360 - dh) / 2, dw, dh);
    return fit({ canvas: c, w: 480, h: 360 }, true);
  }
  const k = Math.min(1, COSTUME_MAX / Math.max(nw, nh));
  const w = nw * k, h = nh * k;
  const px = Math.min(2, Math.max(nw / w, 1));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * px));
  c.height = Math.max(1, Math.round(h * px));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return fit({ canvas: c, w, h });
}

// tên gợi ý từ tên file (bỏ đuôi)
export const baseName = (file) => String((file && file.name) || '').replace(/\.[^.]+$/, '').trim().slice(0, 30);
