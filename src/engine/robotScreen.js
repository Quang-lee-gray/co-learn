// Màn hình trên bộ não robot (bản 2.21.0-beta.21) — giống màn hình bộ não VEX IQ thế hệ 2.
// Lệnh "in", "xuống dòng", "xóa mọi dòng", "đặt màu chữ" vừa in lên Bảng in vừa hiện lên màn hình này;
// lệnh "hiện hình" vẽ một hình điểm ảnh (mặt cười, trái tim, mũi tên…) ở giữa màn hình.
// Thuần JS (không DOM): dùng chung cho máy chạy chương trình, khung sân 2D, robot 3D và bộ xuất VEX IQ.

export const SCREEN_ROWS = 5;
export const SCREEN_COLS = 18;
export const SCREEN_W = 160;   // điểm ảnh logic của màn hình IQ thế hệ 2
export const SCREEN_H = 108;

// màu chữ trên nền màn hình tối ("đen" hiện xám để vẫn đọc được)
export const SCREEN_COLORS = {
  white: '#F1F5F9', red: '#FF6B6B', green: '#51CF66', blue: '#5AA9FF', black: '#8A94A3',
  yellow: '#FFD43B', orange: '#FF922B', purple: '#C084FC', cyan: '#3BC9DB',
};

// hình 8×8: '.' = trong suốt; chữ cái = màu trong ICON_PALETTE
export const ICON_PALETTE = { Y: '#FACC15', K: '#1F2430', R: '#EF4444', G: '#22C55E', B: '#3B82F6', W: '#E5E7EB' };
// màu tương ứng trên VEX IQ (Color.*) khi xuất chương trình
export const ICON_IQ_COLORS = { Y: 'YELLOW', K: 'BLACK', R: 'RED', G: 'GREEN', B: 'BLUE', W: 'WHITE' };

const UP = ['...BB...', '..BBBB..', '.BBBBBB.', 'BBBBBBBB', '...BB...', '...BB...', '...BB...', '...BB...'];
const transpose = (rows) => rows[0].split('').map((_, c) => rows.map((r) => r[c]).join(''));
export const ICONS = {
  smile: ['..YYYY..', '.YYYYYY.', 'YYKYYKYY', 'YYYYYYYY', 'YKYYYYKY', 'YYKKKKYY', '.YYYYYY.', '..YYYY..'],
  sad: ['..YYYY..', '.YYYYYY.', 'YYKYYKYY', 'YYYYYYYY', 'YYKKKKYY', 'YKYYYYKY', '.YYYYYY.', '..YYYY..'],
  heart: ['........', '.RR..RR.', 'RRRRRRRR', 'RRRRRRRR', '.RRRRRR.', '..RRRR..', '...RR...', '........'],
  star: ['...YY...', '...YY...', 'YYYYYYYY', '.YYYYYY.', '..YYYY..', '.YYYYYY.', '.YY..YY.', 'Y......Y'],
  check: ['........', '.......G', '......GG', 'G....GG.', 'GG..GG..', '.GGGG...', '..GG....', '........'],
  cross: ['R......R', 'RR....RR', '.RR..RR.', '..RRRR..', '..RRRR..', '.RR..RR.', 'RR....RR', 'R......R'],
  up: UP,
  down: [...UP].reverse(),
  left: transpose(UP),
  right: transpose(UP).map((r) => r.split('').reverse().join('')),
  robot: ['...WW...', '.WWWWWW.', '.WGWWGW.', '.WWWWWW.', '.WKKKKW.', 'WWWWWWWW', 'W.WWWW.W', '..W..W..'],
};
export const ICON_NAMES = Object.keys(ICONS);

let seq = 0;   // mỗi lần thay đổi tăng số phiên bản (toàn cục: màn hình mới không trùng số với màn hình cũ)

// cỡ chữ như VEX IQ (Mono 15 / 20 / 30), quy về màn hình 160 × 108
export const SCREEN_FONTS = {
  small: { px: 10, iq: 'MONO15' },
  medium: { px: 14, iq: 'MONO20' },
  large: { px: 22, iq: 'MONO30' },
};
const fontBox = (f) => {
  const px = (SCREEN_FONTS[f] || SCREEN_FONTS.medium).px;
  const cw = px * 0.6, rh = px * 1.35;
  return { px, cw, rh, rows: Math.floor(SCREEN_H / rh), cols: Math.floor((SCREEN_W - 4) / cw) };
};
const MAX_OPS = 600;   // vòng lặp vẽ mãi: chỉ giữ các nét gần nhất

// Màn hình kiểu "vẽ theo lệnh": mỗi lệnh thêm một nét (chữ, điểm, đoạn thẳng, hình chữ nhật, hình tròn, hình ảnh,
// xóa một dòng) vào danh sách; vẽ lại = vẽ lần lượt các nét. Con trỏ chữ tính theo dòng / cột (đánh số từ 1).
export class RobotScreen {
  constructor() {
    this.ops = [];
    this.row = 1; this.col = 1;
    this.font = 'medium';
    this.color = 'white';      // màu bút = màu chữ trên màn hình (như VEX IQ "set pen / font color")
    this.fill = 'none';
    this.penWidth = 1;
    this.used = false;         // chương trình đã dùng màn hình chưa (để tự mở khung xem)
    this.version = ++seq;
  }
  touch() {
    this.used = true; this.version = ++seq;
    if (this.ops.length > MAX_OPS) this.ops.splice(0, this.ops.length - MAX_OPS);
  }
  push(op) { this.ops.push(op); }
  get image() { for (let i = this.ops.length - 1; i >= 0; i--) if (this.ops[i].t === 'img') return this.ops[i].name; return null; }

  // ---- chữ
  print(text) {
    String(text).split('\n').forEach((part, i) => {
      if (i > 0) this.newRow();
      if (!part) return;
      this.scrollIfNeeded();
      const fb = fontBox(this.font);
      const left = fb.cols - (this.col - 1);
      if (left <= 0) return;
      const sv = [...part].slice(0, left).join('');
      this.push({ t: 'text', x: 2 + (this.col - 1) * fb.cw, y: (this.row - 1) * fb.rh + fb.rh / 2, s: sv, c: this.color, bg: this.fill, f: this.font });
      this.col += [...sv].length;
    });
    this.touch();
  }
  newRow() { this.row += 1; this.col = 1; }
  nextRow() { this.newRow(); this.scrollIfNeeded(); this.touch(); }
  // hết chỗ: đẩy mọi nét lên một dòng (như Bảng in cuộn), bỏ chữ đã trôi khỏi mép trên
  scrollIfNeeded() {
    const fb = fontBox(this.font);
    while (this.row > fb.rows) {
      const d = fb.rh;
      for (const o of this.ops) {
        if (o.t === 'img') continue;
        if ('y' in o) o.y -= d;
        if ('y1' in o) { o.y1 -= d; o.y2 -= d; }
        if ('y0' in o) { o.y0 -= d; o.y3 -= d; }
      }
      this.ops = this.ops.filter((o) => !(o.t === 'text' && o.y < 0) && !(o.t === 'clearRow' && o.y3 < 0));
      this.row -= 1;
    }
  }
  setCursor(row, col) {
    const fb = fontBox(this.font);
    this.row = Math.max(1, Math.min(fb.rows, Math.round(row) || 1));
    this.col = Math.max(1, Math.min(fb.cols, Math.round(col) || 1));
  }
  clearRow(row) {
    const fb = fontBox(this.font);
    const r = Math.max(1, Math.min(fb.rows, Math.round(row) || 1));
    const y0 = (r - 1) * fb.rh, y3 = r * fb.rh;
    this.ops = this.ops.filter((o) => !(o.t === 'text' && o.y > y0 && o.y < y3));
    this.push({ t: 'clearRow', y0, y3 });
    if (r === this.row) this.col = 1;
    this.touch();
  }
  clear() { this.ops = []; this.row = 1; this.col = 1; this.touch(); }
  setFont(f) { if (SCREEN_FONTS[f]) { this.font = f; this.setCursor(this.row, this.col); } }
  setColor(c) { if (SCREEN_COLORS[c]) this.color = c; }
  setFill(c) { if (c === 'none' || SCREEN_COLORS[c]) this.fill = c; }
  setPenWidth(w) { this.penWidth = Math.max(1, Math.min(20, Math.round(w) || 1)); }

  // ---- vẽ (toạ độ điểm ảnh: góc trên bên trái là (0, 0), màn hình rộng 160, cao 108)
  pixel(x, y) { this.push({ t: 'pixel', x: Math.round(x), y: Math.round(y), c: this.color }); this.touch(); }
  line(x1, y1, x2, y2) { this.push({ t: 'line', x: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2), c: this.color, w: this.penWidth }); this.touch(); }
  rect(x, y, w, h) { this.push({ t: 'rect', x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), c: this.color, fill: this.fill, pw: this.penWidth }); this.touch(); }
  circle(x, y, r) { this.push({ t: 'circle', x: Math.round(x), y: Math.round(y), r: Math.max(0, Math.round(r)), c: this.color, fill: this.fill, pw: this.penWidth }); this.touch(); }
  showImage(name) {
    this.ops = this.ops.filter((o) => o.t !== 'img');
    if (ICONS[name]) this.push({ t: 'img', name });
    this.touch();
  }

  // các dòng chữ đang hiện (theo thứ tự trên → dưới, trái → phải): dùng cho trình đọc màn hình và kiểm thử
  rows() {
    const texts = this.ops.filter((o) => o.t === 'text').sort((a, b) => a.y - b.y || a.x - b.x);
    const out = [];
    let lastY = null;
    for (const o of texts) {
      if (lastY === null || Math.abs(o.y - lastY) > 3) { out.push([]); lastY = o.y; }
      out[out.length - 1].push({ s: o.s, c: o.c });
    }
    return out;
  }
  text() { return this.rows().map((r) => r.map((g) => g.s).join('')).join('\n'); }
}

const col = (c) => SCREEN_COLORS[c] || SCREEN_COLORS.white;

// Vẽ màn hình lên canvas 2D (khung xem lớn, robot 2D, mặt robot 3D). w × h là kích thước điểm ảnh của canvas.
export function drawRobotScreen(ctx, screen, w, h) {
  const BG = '#0D1522';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);
  if (!screen) return;
  const k = Math.min(w / SCREEN_W, h / SCREEN_H);
  ctx.save();
  ctx.scale(k, k);
  ctx.beginPath(); ctx.rect(0, 0, SCREEN_W, SCREEN_H); ctx.clip();
  const hasText = screen.ops.some((o) => o.t === 'text');
  const hasDraw = screen.ops.some((o) => o.t !== 'text' && o.t !== 'img' && o.t !== 'clearRow');
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const o of screen.ops) {
    if (o.t === 'clearRow') { ctx.fillStyle = BG; ctx.fillRect(0, o.y0, SCREEN_W, o.y3 - o.y0); }
    else if (o.t === 'pixel') { ctx.fillStyle = col(o.c); ctx.fillRect(o.x, o.y, 1.2, 1.2); }
    else if (o.t === 'line') { ctx.strokeStyle = col(o.c); ctx.lineWidth = o.w; ctx.beginPath(); ctx.moveTo(o.x, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke(); }
    else if (o.t === 'rect' || o.t === 'circle') {
      ctx.beginPath();
      if (o.t === 'rect') ctx.rect(o.x, o.y, o.w, o.h); else ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      if (o.fill !== 'none') { ctx.fillStyle = col(o.fill); ctx.fill(); }
      ctx.strokeStyle = col(o.c); ctx.lineWidth = o.pw; ctx.stroke();
    } else if (o.t === 'img' && ICONS[o.name]) {
      const bmp = ICONS[o.name];
      // chỉ có hình: to, giữa màn hình; có cả chữ / hình vẽ: nhỏ hơn, góc dưới bên phải để không đè lên
      const small = hasText || hasDraw;
      const px = Math.floor(Math.min(SCREEN_W, SCREEN_H) * (small ? 0.56 : 0.8) / 8);
      const ox = small ? SCREEN_W - px * 8 - 6 : Math.round((SCREEN_W - px * 8) / 2);
      const oy = small ? SCREEN_H - px * 8 - 6 : Math.round((SCREEN_H - px * 8) / 2);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const ch = bmp[r][c];
        if (ch === '.') continue;
        ctx.fillStyle = ICON_PALETTE[ch];
        ctx.fillRect(ox + c * px, oy + r * px, px, px);
      }
    } else if (o.t === 'text') {
      const fb = fontBox(o.f);
      ctx.font = `700 ${fb.px}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
      ctx.textBaseline = 'middle';
      // như VEX IQ: chữ in có nền là màu tô (nếu đang đặt màu tô)
      if (o.bg && o.bg !== 'none') { ctx.fillStyle = col(o.bg); ctx.fillRect(o.x - 1, o.y - fb.rh / 2, [...o.s].length * fb.cw + 2, fb.rh); }
      ctx.lineWidth = Math.max(2, fb.px * 0.25);
      ctx.strokeStyle = 'rgba(10, 17, 28, .9)';   // viền tối quanh chữ cho dễ đọc khi nằm trên hình
      ctx.strokeText(o.s, o.x, o.y);
      ctx.fillStyle = col(o.c);
      ctx.fillText(o.s, o.x, o.y);
    }
  }
  ctx.restore();
}
