// Lớp hạt hiệu ứng theo thời tiết / dịp lễ (bản 2.21.0-beta.19): tuyết, mưa, dông, hoa mai đào rơi, lá thu, pháo hoa, bóng bay,
// đèn lồng, hoa giấy… vẽ trên một canvas phủ toàn màn hình, không bắt chuột. Nhẹ máy: tối đa ~70 hạt, 30 khung hình/giây,
// không nhân mật độ điểm ảnh; dừng hẳn khi trang ẩn hoặc khi đang ở khu lập trình (bộ điều khiển gọi stop()).

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// mỗi kiểu: n = số hạt (màn 1366 px), spawn(p, w, h, fresh) đặt lại hạt, step(p, dt, w, h) -> false thì đặt lại, draw(ctx, p)
const KINDS = {
  snow: {
    n: 60,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-20, -4); p.r = rnd(1.4, 3.6); p.vy = rnd(18, 42) * (p.r / 3); p.ph = rnd(0, TAU); p.o = rnd(0.55, 0.95); },
    step(p, dt, w, h) { p.ph += dt * 1.3; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 14 * dt; return p.y < h + 8; },
    // nền trang sáng: bông tuyết trắng có viền xanh nhạt cho nhìn thấy được
    draw(c, p) { c.globalAlpha = p.o; c.fillStyle = '#F0F9FF'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); c.globalAlpha = p.o * 0.75; c.strokeStyle = '#7DD3FC'; c.lineWidth = 1.2; c.stroke(); },
  },
  rain: {
    n: 70,
    spawn(p, w, h, fresh) { p.x = rnd(-40, w); p.y = fresh ? rnd(0, h) : rnd(-60, -10); p.l = rnd(10, 20); p.vy = rnd(520, 760); p.o = rnd(0.25, 0.5); },
    step(p, dt, w, h) { p.y += p.vy * dt; p.x += p.vy * 0.12 * dt; return p.y < h + 20; },
    draw(c, p) { c.globalAlpha = p.o; c.strokeStyle = '#60A5FA'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.l * 0.12, p.y + p.l); c.stroke(); },
  },
  drizzle: {
    n: 40,
    spawn(p, w, h, fresh) { KINDS.rain.spawn(p, w, h, fresh); p.l = rnd(5, 9); p.vy = rnd(260, 380); p.o = rnd(0.2, 0.38); },
    step(p, dt, w, h) { return KINDS.rain.step(p, dt, w, h); },
    draw(c, p) { KINDS.rain.draw(c, p); },
  },
  // cánh hoa mai (vàng) / đào (hồng) rơi xoay
  blossom: {
    n: 34,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-30, -8); p.s = rnd(4, 7.5); p.vy = rnd(26, 52); p.ph = rnd(0, TAU); p.rot = rnd(0, TAU); p.vr = rnd(-1.6, 1.6); p.c = pick(['#FACC15', '#FDE047', '#F9A8D4', '#F472B6', '#FBCFE8']); p.o = rnd(0.7, 0.95); },
    step(p, dt, w, h) { p.ph += dt; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 22 + 10) * dt; p.rot += p.vr * dt; return p.y < h + 12 && p.x < w + 20; },
    draw(c, p) { c.globalAlpha = p.o; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, TAU); c.fill(); c.restore(); },
  },
  leaves: {
    n: 22,
    spawn(p, w, h, fresh) { KINDS.blossom.spawn(p, w, h, fresh); p.s = rnd(6, 10); p.c = pick(['#D97706', '#EA580C', '#B45309', '#CA8A04', '#DC2626']); },
    step(p, dt, w, h) { return KINDS.blossom.step(p, dt, w, h); },
    draw(c, p) { c.globalAlpha = p.o; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.moveTo(-p.s, 0); c.quadraticCurveTo(0, -p.s * 0.8, p.s, 0); c.quadraticCurveTo(0, p.s * 0.8, -p.s, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, 0); c.stroke(); c.restore(); },
  },
  fruit: {
    n: 18,
    spawn(p, w, h, fresh) { KINDS.blossom.spawn(p, w, h, fresh); p.s = rnd(5, 8); p.c = pick(['#16A34A', '#22C55E', '#F97316', '#DC2626']); },
    step(p, dt, w, h) { return KINDS.blossom.step(p, dt, w, h); },
    draw(c, p) { KINDS.leaves.draw(c, p); },
  },
  // hoa giấy rơi (khai giảng, Thống nhất: đỏ – vàng)
  confetti: {
    n: 46,
    colors: ['#F43F5E', '#F59E0B', '#10B981', '#3B82F6', '#A855F7', '#EAB308'],
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-30, -6); p.s = rnd(4, 7); p.vy = rnd(40, 80); p.ph = rnd(0, TAU); p.rot = rnd(0, TAU); p.vr = rnd(-5, 5); p.c = pick(this.colors); p.o = 0.9; },
    step(p, dt, w, h) { p.ph += dt * 2; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 26 * dt; p.rot += p.vr * dt; return p.y < h + 10; },
    draw(c, p) { c.globalAlpha = p.o; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.s / 2, -p.s * 0.3, p.s, p.s * 0.6 * Math.abs(Math.cos(p.ph))); c.restore(); },
  },
  flags: {
    n: 40,
    spawn(p, w, h, fresh) { KINDS.confetti.spawn.call({ colors: ['#DA251D', '#DA251D', '#FFCD00'] }, p, w, h, fresh); },
    step(p, dt, w, h) { return KINDS.confetti.step(p, dt, w, h); },
    draw(c, p) { KINDS.confetti.draw(c, p); },
  },
  flowers: {
    n: 30,
    spawn(p, w, h, fresh) { KINDS.blossom.spawn(p, w, h, fresh); p.c = pick(['#F472B6', '#FB7185', '#F9A8D4', '#E879F9', '#FDA4AF']); },
    step(p, dt, w, h) { return KINDS.blossom.step(p, dt, w, h); },
    draw(c, p) { KINDS.blossom.draw(c, p); },
  },
  // bóng bay bay lên
  balloons: {
    n: 14,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : h + rnd(20, 80); p.r = rnd(12, 20); p.vy = -rnd(30, 55); p.ph = rnd(0, TAU); p.c = pick(['#F472B6', '#38BDF8', '#FBBF24', '#34D399', '#A78BFA', '#FB7185']); p.o = rnd(0.55, 0.8); },
    step(p, dt, w, h) { p.ph += dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 10 * dt; return p.y > -p.r * 3; },
    draw(c, p) {
      c.globalAlpha = p.o; c.strokeStyle = 'rgba(100,116,139,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.x, p.y + p.r); c.quadraticCurveTo(p.x - 4, p.y + p.r * 1.8, p.x + 2, p.y + p.r * 2.6); c.stroke();
      c.fillStyle = p.c; c.beginPath(); c.ellipse(p.x, p.y, p.r * 0.85, p.r, 0, 0, TAU); c.fill();
      c.globalAlpha = p.o * 0.6; c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.18, p.r * 0.3, -0.4, 0, TAU); c.fill();
    },
  },
  // đèn lồng Trung Thu bay lên, toả sáng
  lanterns: {
    n: 12,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : h + rnd(20, 60); p.s = rnd(9, 15); p.vy = -rnd(18, 34); p.ph = rnd(0, TAU); p.o = rnd(0.6, 0.9); },
    step(p, dt, w, h) { p.ph += dt * 1.4; p.y += p.vy * dt; p.x += Math.sin(p.ph * 0.6) * 8 * dt; return p.y > -40; },
    draw(c, p) {
      const g = 0.7 + Math.sin(p.ph * 2) * 0.15;
      c.globalAlpha = p.o * 0.25 * g; c.fillStyle = '#FBBF24'; c.beginPath(); c.arc(p.x, p.y, p.s * 1.9, 0, TAU); c.fill();
      c.globalAlpha = p.o; c.fillStyle = '#EF4444'; c.beginPath(); c.ellipse(p.x, p.y, p.s * 0.8, p.s, 0, 0, TAU); c.fill();
      c.fillStyle = '#FDE68A'; c.globalAlpha = p.o * g; c.beginPath(); c.ellipse(p.x, p.y, p.s * 0.32, p.s * 0.6, 0, 0, TAU); c.fill();
      c.globalAlpha = p.o; c.fillStyle = '#92400E'; c.fillRect(p.x - p.s * 0.45, p.y - p.s - 2, p.s * 0.9, 3); c.fillRect(p.x - p.s * 0.45, p.y + p.s - 1, p.s * 0.9, 3);
    },
  },
  // pháo hoa: mỗi hạt là một chùm nổ, đặt lại khi tàn
  fireworks: {
    n: 4,
    spawn(p, w, h) { p.x = rnd(w * 0.1, w * 0.9); p.y = rnd(h * 0.12, h * 0.5); p.t = -rnd(0, 1.6); p.life = rnd(1.4, 2); p.c = pick(['#F472B6', '#FBBF24', '#60A5FA', '#34D399', '#A78BFA', '#F87171']); p.nk = (rnd(14, 22)) | 0; p.R = rnd(60, 110); },
    step(p, dt) { p.t += dt; return p.t < p.life; },
    draw(c, p) {
      if (p.t < 0) return;
      const k = p.t / p.life, r = p.R * (1 - Math.pow(1 - k, 3));
      c.globalAlpha = Math.max(0, 1 - k) * 0.9; c.fillStyle = p.c;
      for (let i = 0; i < p.nk; i++) { const a = (i / p.nk) * TAU; c.beginPath(); c.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r + k * k * 30, 2.2 * (1 - k * 0.6), 0, TAU); c.fill(); }
    },
  },
  bats: {
    n: 7,
    spawn(p, w, h, fresh) { p.x = fresh ? rnd(0, w) : -30; p.y = rnd(h * 0.08, h * 0.55); p.vx = rnd(50, 90); p.ph = rnd(0, TAU); p.s = rnd(8, 13); },
    step(p, dt, w) { p.ph += dt * 9; p.x += p.vx * dt; p.y += Math.sin(p.ph * 0.25) * 12 * dt; return p.x < w + 40; },
    draw(c, p) {
      const fl = Math.sin(p.ph) * p.s * 0.6;
      c.globalAlpha = 0.75; c.fillStyle = '#334155'; c.beginPath(); c.moveTo(p.x, p.y);
      c.quadraticCurveTo(p.x - p.s * 0.6, p.y - fl - 3, p.x - p.s * 1.3, p.y - fl); c.quadraticCurveTo(p.x - p.s * 0.7, p.y + 1, p.x, p.y + 3);
      c.quadraticCurveTo(p.x + p.s * 0.7, p.y + 1, p.x + p.s * 1.3, p.y - fl); c.quadraticCurveTo(p.x + p.s * 0.6, p.y - fl - 3, p.x, p.y); c.fill();
    },
  },
  // nắng nóng: hạt sáng lơ lửng bốc lên
  heat: {
    n: 22,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : h + 10; p.r = rnd(2, 4.5); p.vy = -rnd(12, 26); p.ph = rnd(0, TAU); },
    step(p, dt) { p.ph += dt * 2; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 6 * dt; return p.y > -10; },
    draw(c, p) { c.globalAlpha = 0.22 + Math.sin(p.ph) * 0.1; c.fillStyle = '#FBBF24'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); },
  },
  // sương mù: mảng mờ trôi ngang
  fog: {
    n: 7,
    spawn(p, w, h, fresh) { p.x = fresh ? rnd(-200, w) : -320; p.y = rnd(h * 0.1, h * 0.95); p.r = rnd(120, 220); p.vx = rnd(8, 18); },
    step(p, dt, w) { p.x += p.vx * dt; return p.x < w + 320; },
    draw(c, p) { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, 'rgba(226,232,240,.22)'); g.addColorStop(1, 'rgba(226,232,240,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); },
  },
};
export const AMBIENT_KINDS = Object.keys(KINDS);

export class Ambient {
  constructor() {
    this.cv = null; this.kinds = []; this.parts = []; this.raf = 0; this.last = 0; this.flash = 0; this.storm = false; this.running = false;
    this._loop = (t) => this.loop(t);
    this._resize = () => this.resize();
  }
  ensureCanvas() {
    if (this.cv) return;
    const cv = document.createElement('canvas');
    cv.className = 'fx-ambient'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    this.cv = cv; this.c = cv.getContext('2d');
    window.addEventListener('resize', this._resize);
    this.resize();
  }
  resize() {
    if (!this.cv) return;
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.cv.width = this.w; this.cv.height = this.h; // không nhân devicePixelRatio: hạt mờ nhỏ, nét không cần sắc
  }
  // kinds: danh sách kiểu, vd ['snow'] hoặc ['rain', 'storm']
  set(kinds) {
    const list = (kinds || []).filter((k) => k === 'storm' || KINDS[k]);
    const key = list.join(',');
    if (key === this.key) return;
    this.key = key;
    this.storm = list.includes('storm');
    this.kinds = list.filter((k) => KINDS[k]);
    this.parts = [];
    if (!this.cv) return;
    this.seed();
  }
  seed() {
    const scale = Math.max(0.5, Math.min(1.4, (this.w * this.h) / (1366 * 768)));
    this.parts = [];
    for (const k of this.kinds) {
      const K = KINDS[k];
      const n = Math.max(2, Math.round(K.n * scale));
      for (let i = 0; i < n; i++) { const p = { k }; K.spawn(p, this.w, this.h, true); this.parts.push(p); }
    }
  }
  start() {
    if (!this.kinds.length && !this.storm) { this.stop(); return; }
    this.ensureCanvas();
    if (!this.parts.length) this.seed();
    this.cv.hidden = false;
    if (this.running) return;
    this.running = true; this.last = 0;
    this.raf = requestAnimationFrame(this._loop);
  }
  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.cv) { this.cv.hidden = true; this.c.clearRect(0, 0, this.w, this.h); }
  }
  loop(t) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._loop);
    if (this.last && t - this.last < 31) return; // ~30 khung hình/giây là đủ mượt cho hạt rơi
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0.016;
    this.last = t;
    const c = this.c, w = this.w, h = this.h;
    c.clearRect(0, 0, w, h);
    for (const p of this.parts) {
      const K = KINDS[p.k];
      if (!K.step(p, dt, w, h)) K.spawn(p, w, h, false);
      K.draw(c, p);
    }
    if (this.storm) {
      if (this.flash <= 0 && Math.random() < dt / 7) this.flash = 0.35; // trung bình 7 giây một tia chớp
      if (this.flash > 0) { c.globalAlpha = Math.min(0.28, this.flash); c.fillStyle = '#F8FAFC'; c.fillRect(0, 0, w, h); this.flash -= dt; }
    }
    c.globalAlpha = 1;
  }
}
