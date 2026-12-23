// Phần mở rộng "Cảm biến Video" và "Văn bản thành Tiếng nói" của sân khấu Level 2 (bản 2.21.0-beta.8).
// Video: camera của máy (getUserMedia) vẽ mờ sau các nhân vật; mỗi 1/15 giây so sánh hai khung hình thu nhỏ 96 × 72 để đo
// độ chuyển động (0–100) và hướng chuyển động (luồng quang học đơn giản) trên cả sân khấu hoặc trong khung của một nhân vật.
// Tiếng nói: giọng đọc có sẵn của trình duyệt (speechSynthesis) — không cần Internet nếu máy có sẵn giọng.
import { STAGE_W, STAGE_H } from '../../studio/spec.js';

const GW = 96, GH = 72;

export class VideoSensor {
  constructor() {
    this.state = 'off';          // off | on (lật như gương) | flipped
    this.transparency = 50;
    this.video = null;
    this.stream = null;
    this.prev = null;
    this.cur = null;
    this.diff = null;
    this.timer = 0;
    this.canvas = null;
  }

  get active() { return this.state !== 'off' && !!this.stream; }

  // bật camera; trả về false nếu máy không cho dùng camera
  async start(state = 'on') {
    this.state = state === 'off' ? 'on' : state;
    if (this.stream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { this.state = 'off'; return false; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user' }, audio: false });
    } catch (_) { this.state = 'off'; return false; }
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.srcObject = this.stream;
    try { await v.play(); } catch (_) { /* tự chạy khi có khung hình */ }
    this.video = v;
    this.canvas = document.createElement('canvas');
    this.canvas.width = GW;
    this.canvas.height = GH;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    clearInterval(this.timer);
    this.timer = setInterval(() => this.sample(), 66);
    return true;
  }

  stop() {
    this.state = 'off';
    clearInterval(this.timer);
    this.timer = 0;
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null;
    this.video = null;
    this.prev = this.cur = this.diff = null;
  }

  async set(state, transparency) {
    if (transparency !== undefined) this.transparency = Math.max(0, Math.min(100, transparency));
    if (state === 'off') { this.stop(); return true; }
    if (state) return this.start(state);
    return true;
  }

  sample() {
    const v = this.video;
    if (!v || v.readyState < 2) return;
    const g = this.ctx;
    g.save();
    if (this.state === 'on') { g.translate(GW, 0); g.scale(-1, 1); }   // "bật": như soi gương (giống Scratch)
    g.drawImage(v, 0, 0, GW, GH);
    g.restore();
    const d = g.getImageData(0, 0, GW, GH).data;
    const gray = new Float32Array(GW * GH);
    for (let i = 0; i < GW * GH; i++) gray[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    this.prev = this.cur;
    this.cur = gray;
  }

  // vùng (theo tọa độ sân khấu { l, r, t, b }) -> ô lưới
  region(rect) {
    if (!rect) return { x0: 0, x1: GW, y0: 0, y1: GH };
    const cx = (x) => Math.round(((x + STAGE_W / 2) / STAGE_W) * GW), cy = (y) => Math.round(((STAGE_H / 2 - y) / STAGE_H) * GH);
    const x0 = Math.max(0, Math.min(GW, cx(rect.l))), x1 = Math.max(0, Math.min(GW, cx(rect.r)));
    const y0 = Math.max(0, Math.min(GH, cy(rect.t))), y1 = Math.max(0, Math.min(GH, cy(rect.b)));
    return { x0, x1: Math.max(x1, x0 + 1), y0, y1: Math.max(y1, y0 + 1) };
  }

  // độ chuyển động 0–100: tỉ lệ điểm ảnh đổi rõ giữa hai khung hình
  motion(rect) {
    if (!this.active || !this.prev || !this.cur) return 0;
    const { x0, x1, y0, y1 } = this.region(rect);
    let n = 0, all = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * GW + x; all++; if (Math.abs(this.cur[i] - this.prev[i]) > 24) n++; }
    return all ? Math.min(100, (n / all) * 300) : 0;
  }

  // hướng chuyển động (độ, 0 = lên, 90 = sang phải) theo luồng quang học Lucas–Kanade trên cả vùng
  direction(rect) {
    if (!this.active || !this.prev || !this.cur) return 90;
    const { x0, x1, y0, y1 } = this.region(rect);
    const a = this.prev, b = this.cur;
    let sxx = 0, syy = 0, sxy = 0, sxt = 0, syt = 0;
    for (let y = Math.max(1, y0); y < Math.min(GH - 1, y1); y++) {
      for (let x = Math.max(1, x0); x < Math.min(GW - 1, x1); x++) {
        const i = y * GW + x;
        const ix = (b[i + 1] - b[i - 1]) / 2, iy = (b[i + GW] - b[i - GW]) / 2, it = b[i] - a[i];
        sxx += ix * ix; syy += iy * iy; sxy += ix * iy; sxt += ix * it; syt += iy * it;
      }
    }
    const det = sxx * syy - sxy * sxy;
    if (Math.abs(det) < 1e-3) return 90;
    const u = (-syy * sxt + sxy * syt) / det, v = (sxy * sxt - sxx * syt) / det;
    if (Math.hypot(u, v) < 0.05) return 90;
    return Math.round((Math.atan2(u, -v) * 180) / Math.PI);
  }

  // vẽ hình camera sau nhân vật, trên phông nền
  draw(c) {
    if (!this.active || !this.video || this.video.readyState < 2) return;
    c.save();
    c.globalAlpha = 1 - this.transparency / 100;
    if (this.state === 'on') { c.translate(STAGE_W, 0); c.scale(-1, 1); }
    c.drawImage(this.video, 0, 0, STAGE_W, STAGE_H);
    c.restore();
  }
}

// ---------------------------------------------------------------- Văn bản thành Tiếng nói
const LANG_CODE = { vi: 'vi-VN', en: 'en-US', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', ru: 'ru-RU', th: 'th-TH' };
const VOICE_TUNE = { alto: { pitch: 1, rate: 1 }, tenor: { pitch: 0.6, rate: 0.95 }, squeak: { pitch: 2, rate: 1.25 }, giant: { pitch: 0.1, rate: 0.75 }, kitten: { pitch: 1.8, rate: 1.1 } };

// đọc to; done() khi đọc xong (hoặc khi máy không đọc được)
export function speak(text, { voice = 'alto', lang = 'vi' } = {}, done = () => {}) {
  let finished = false;
  const end = () => { if (!finished) { finished = true; done(); } };
  const est = Math.min(15000, 600 + text.length * 90);
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') { setTimeout(end, est); return; }
  // giọng "mèo con": mỗi từ thành một tiếng meo như Scratch
  const words = voice === 'kitten' ? text.split(/\s+/).filter(Boolean).map(() => (lang === 'vi' ? 'meo' : 'meow')).join(' ') : text;
  const u = new SpeechSynthesisUtterance(words);
  u.lang = LANG_CODE[lang] || 'vi-VN';
  const pick = synth.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith((LANG_CODE[lang] || 'vi').slice(0, 2)));
  if (pick) u.voice = pick;
  const tune = VOICE_TUNE[voice] || VOICE_TUNE.alto;
  u.pitch = tune.pitch;
  u.rate = tune.rate;
  u.onend = end;
  u.onerror = end;
  setTimeout(end, est + 4000);   // phòng khi trình duyệt không báo đọc xong
  try { synth.speak(u); } catch (_) { setTimeout(end, est); }
}

export function stopSpeaking() {
  try { if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) { /* bỏ qua */ }
}
