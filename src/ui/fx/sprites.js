// Hình vẽ sẵn cho hiệu ứng dịp lễ (bản 2.21.0-beta.19): hoa mai, hoa đào (cả bông + cánh rời), bao lì xì, cờ Việt Nam nhỏ,
// bí ngô và bóng ma Halloween, sách mở + bút máy + bút chì (20/11). Vẽ một lần lên canvas nhỏ rồi dán lại (ambient.js) hoặc đổi sang ảnh cho hạt CSS (cssFx.js),
// nên trang chủ và khu lập trình dùng chung một bộ hình. Tự vẽ hoàn toàn, không dùng ảnh ngoài.

const TAU = Math.PI * 2;
const cache = {};
const urls = {};

function mk(w, h, fn) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  fn(cv.getContext('2d'), w, h);
  return cv;
}

// cánh hoa hướng lên từ gốc (0,0), dài L; notch = cánh đào có khía ở đầu
function petalPath(c, L, notch) {
  c.beginPath();
  c.moveTo(0, 0);
  if (notch) {
    c.bezierCurveTo(-L * 0.62, -L * 0.3, -L * 0.58, -L * 1.02, -L * 0.15, -L);
    c.quadraticCurveTo(0, -L * 0.86, L * 0.15, -L);
    c.bezierCurveTo(L * 0.58, -L * 1.02, L * 0.62, -L * 0.3, 0, 0);
  } else {
    c.bezierCurveTo(-L * 0.6, -L * 0.28, -L * 0.52, -L * 1.04, 0, -L);
    c.bezierCurveTo(L * 0.52, -L * 1.04, L * 0.6, -L * 0.28, 0, 0);
  }
  c.closePath();
}

function petal(c, L, notch, base, tip, edge) {
  const g = c.createLinearGradient(0, 0, 0, -L);
  g.addColorStop(0, base); g.addColorStop(0.55, tip); g.addColorStop(1, tip);
  petalPath(c, L, notch);
  c.fillStyle = g; c.fill();
  c.lineWidth = 1; c.strokeStyle = edge; c.stroke();
  // gân giữa cánh rất nhẹ
  c.beginPath(); c.moveTo(0, -L * 0.12); c.lineTo(0, -L * 0.62);
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.9; c.stroke();
}

// nhị hoa: sợi mảnh toả ra, đầu là chấm phấn
function stamens(c, n, r, line, dot) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2, rr = r * (0.75 + ((i * 7) % 5) / 16);
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y); c.strokeStyle = line; c.lineWidth = 0.9; c.stroke();
    c.beginPath(); c.arc(x, y, 1.5, 0, TAU); c.fillStyle = dot; c.fill();
  }
}

function flower(c, w, h, notch, col) {
  c.translate(w / 2, h / 2);
  for (let i = 0; i < 5; i++) {
    c.save(); c.rotate((i * TAU) / 5 + (i % 2 ? 0.05 : -0.04));
    petal(c, 27, notch, col.base, col.tip, col.edge);
    c.restore();
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 8);
  g.addColorStop(0, col.heart); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill();
  stamens(c, 12, 11, col.stamen, col.pollen);
  c.beginPath(); c.arc(0, 0, 3, 0, TAU); c.fillStyle = col.core; c.fill();
}

const MAI = { base: '#F59E0B', tip: '#FDE047', edge: 'rgba(180,83,9,.55)', heart: 'rgba(234,88,12,.85)', stamen: '#B45309', pollen: '#92400E', core: '#65A30D' };
const DAO = { base: '#DB2777', tip: '#F9A8D4', edge: 'rgba(190,24,93,.45)', heart: 'rgba(190,24,93,.9)', stamen: '#FDF2F8', pollen: '#FACC15', core: '#9D174D' };

function star(c, cx, cy, R) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? R * 0.382 : R, a = -Math.PI / 2 + (i * Math.PI) / 5;
    c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  c.closePath();
}

const DRAW = {
  mai: () => mk(64, 64, (c, w, h) => flower(c, w, h, false, MAI)),
  dao: () => mk(64, 64, (c, w, h) => flower(c, w, h, true, DAO)),
  maiP: () => mk(32, 48, (c) => { c.translate(16, 44); petal(c, 40, false, MAI.base, MAI.tip, MAI.edge); }),
  daoP: () => mk(32, 48, (c) => { c.translate(16, 44); petal(c, 40, true, DAO.base, DAO.tip, DAO.edge); }),
  // bao lì xì đỏ viền vàng, nắp gập, đồng xu vàng có hoa mai
  lixi: () => mk(48, 64, (c) => {
    const r = 5, x = 4, y = 4, W = 40, H = 56;
    c.beginPath(); c.roundRect(x, y, W, H, r);
    const g = c.createLinearGradient(x, 0, x + W, 0);
    g.addColorStop(0, '#B91C1C'); g.addColorStop(0.45, '#EF4444'); g.addColorStop(1, '#B91C1C');
    c.fillStyle = g; c.fill();
    c.lineWidth = 1.2; c.strokeStyle = '#7F1D1D'; c.stroke();
    c.beginPath(); c.roundRect(x + 3.5, y + 3.5, W - 7, H - 7, 3); c.strokeStyle = '#FACC15'; c.lineWidth = 1.4; c.stroke();
    // nắp gập
    c.beginPath(); c.moveTo(x, y + 6); c.quadraticCurveTo(x + W / 2, y + 30, x + W, y + 6);
    c.lineTo(x + W, y + r); c.quadraticCurveTo(x + W, y, x + W - r, y); c.lineTo(x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.closePath();
    c.fillStyle = '#991B1B'; c.fill();
    c.beginPath(); c.moveTo(x + 1, y + 7); c.quadraticCurveTo(x + W / 2, y + 30, x + W - 1, y + 7); c.strokeStyle = '#FACC15'; c.lineWidth = 1.2; c.stroke();
    // đồng xu vàng
    const cx = x + W / 2, cy = y + 20;
    const gg = c.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 8);
    gg.addColorStop(0, '#FEF08A'); gg.addColorStop(1, '#D97706');
    c.beginPath(); c.arc(cx, cy, 7.5, 0, TAU); c.fillStyle = gg; c.fill(); c.strokeStyle = '#92400E'; c.lineWidth = 0.8; c.stroke();
    c.save(); c.translate(cx, cy);
    for (let i = 0; i < 5; i++) { c.save(); c.rotate((i * TAU) / 5); c.beginPath(); c.ellipse(0, -2.6, 1.6, 2.6, 0, 0, TAU); c.fillStyle = '#B91C1C'; c.fill(); c.restore(); }
    c.restore();
    // hoạ tiết hoa nhỏ phía dưới
    for (const [px, py] of [[cx - 9, y + 42], [cx + 9, y + 46], [cx, y + 50]]) {
      c.save(); c.translate(px, py);
      for (let i = 0; i < 5; i++) { c.save(); c.rotate((i * TAU) / 5); c.beginPath(); c.ellipse(0, -1.8, 1.1, 1.8, 0, 0, TAU); c.fillStyle = '#FCD34D'; c.fill(); c.restore(); }
      c.restore();
    }
  }),
  // cờ đỏ sao vàng: tỉ lệ 2:3, bán kính sao = 1/5 chiều dài; có nếp vải mờ cho giống cờ thật đang bay
  vnflag: () => mk(60, 40, (c, w, h) => {
    c.fillStyle = '#DA251D'; c.fillRect(0, 0, w, h);
    star(c, w / 2, h / 2 + 0.6, w / 5); c.fillStyle = '#FFDA00'; c.fill();
    const g = c.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 2 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.12)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(127,29,29,.6)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, w - 1, h - 1);
  }),
  book: () => bookSprite('#1D4ED8'),
  bookR: () => bookSprite('#B91C1C'),
  // bút máy: thân xanh đậm, kẹp + khâu vàng, ngòi vàng có khe
  pen: () => mk(16, 64, (c) => {
    const g = c.createLinearGradient(3, 0, 13, 0); g.addColorStop(0, '#1E3A8A'); g.addColorStop(0.45, '#3B82F6'); g.addColorStop(1, '#1E3A8A');
    c.fillStyle = g; c.beginPath(); c.roundRect(3, 2, 10, 46, 4); c.fill();
    c.fillStyle = '#FACC15'; c.fillRect(3, 20, 10, 2.5);
    c.fillStyle = '#EAB308'; c.beginPath(); c.roundRect(11.5, 4, 2.5, 15, 1.2); c.fill();
    c.fillStyle = '#334155'; c.beginPath(); c.moveTo(4, 47); c.lineTo(12, 47); c.lineTo(11, 51); c.lineTo(5, 51); c.closePath(); c.fill();
    c.fillStyle = '#FBBF24'; c.beginPath(); c.moveTo(5, 51); c.lineTo(11, 51); c.lineTo(8, 62); c.closePath(); c.fill();
    c.strokeStyle = '#92400E'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(8, 54); c.lineTo(8, 61); c.stroke();
    c.fillStyle = '#92400E'; c.beginPath(); c.arc(8, 54, 1, 0, TAU); c.fill();
  }),
  // bút chì vàng: tẩy hồng, đai bạc, đầu gỗ + ruột chì
  pencil: () => mk(16, 64, (c) => {
    c.fillStyle = '#F9A8D4'; c.beginPath(); c.roundRect(3, 1, 10, 7, 3); c.fill();
    c.fillStyle = '#CBD5E1'; c.fillRect(3, 7, 10, 5); c.fillStyle = '#94A3B8'; c.fillRect(3, 9, 10, 1);
    const g = c.createLinearGradient(3, 0, 13, 0); g.addColorStop(0, '#EAB308'); g.addColorStop(0.5, '#FDE047'); g.addColorStop(1, '#CA8A04');
    c.fillStyle = g; c.fillRect(3, 12, 10, 38);
    c.fillStyle = '#FCD9A8'; c.beginPath(); c.moveTo(3, 50); c.lineTo(13, 50); c.lineTo(8, 61); c.closePath(); c.fill();
    c.fillStyle = '#334155'; c.beginPath(); c.moveTo(6.4, 57.5); c.lineTo(9.6, 57.5); c.lineTo(8, 62); c.closePath(); c.fill();
  }),
  // bí ngô khắc mặt cười, mắt miệng sáng vàng
  pumpkin: () => mk(64, 64, (c) => {
    c.translate(32, 36);
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, 30);
    glow.addColorStop(0, 'rgba(251,146,60,.45)'); glow.addColorStop(1, 'rgba(251,146,60,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
    for (const [dx, rx, col] of [[-11, 12, '#EA580C'], [11, 12, '#EA580C'], [0, 13, '#F97316']]) {
      c.beginPath(); c.ellipse(dx, 0, rx, 19, 0, 0, TAU); c.fillStyle = col; c.fill();
      c.strokeStyle = 'rgba(124,45,18,.55)'; c.lineWidth = 1.2; c.stroke();
    }
    c.fillStyle = '#4D7C0F'; c.beginPath(); c.roundRect(-3, -25, 6, 9, 2); c.fill();
    c.fillStyle = '#FDE047';
    c.beginPath(); c.moveTo(-12, -4); c.lineTo(-4, -4); c.lineTo(-8, -11); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(12, -4); c.lineTo(4, -4); c.lineTo(8, -11); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-13, 4);
    for (let i = 0; i <= 6; i++) c.lineTo(-13 + i * (26 / 6), i % 2 ? 9 : 5);
    c.lineTo(13, 4); c.quadraticCurveTo(0, 15, -13, 4); c.fill();
  }),
  // bóng ma tấm khăn trắng, viền xám nhẹ để thấy trên nền sáng
  ghost: () => mk(56, 64, (c) => {
    c.translate(28, 6);
    c.beginPath(); c.moveTo(-20, 22); c.bezierCurveTo(-20, -6, 20, -6, 20, 22); c.lineTo(20, 50);
    for (let i = 0; i < 4; i++) { const x0 = 20 - i * 10; c.quadraticCurveTo(x0 - 2.5, 57, x0 - 5, 50); c.quadraticCurveTo(x0 - 7.5, 43, x0 - 10, 50); }
    c.closePath();
    const g = c.createLinearGradient(0, 0, 0, 56); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E2E8F0');
    c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(71,85,105,.55)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#1E293B';
    c.beginPath(); c.ellipse(-7, 20, 3.2, 4.4, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(7, 20, 3.2, 4.4, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, 31, 3.6, 4.6, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(244,114,182,.5)';
    c.beginPath(); c.ellipse(-13, 27, 3, 1.8, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(13, 27, 3, 1.8, 0, 0, TAU); c.fill();
  }),
};

function bookSprite(cover) {
  return mk(64, 48, (c) => {
    // bìa phía sau, hơi lộ ra quanh trang
    c.fillStyle = cover;
    c.beginPath(); c.moveTo(32, 46); c.quadraticCurveTo(16, 40, 2, 43); c.lineTo(2, 9); c.quadraticCurveTo(16, 6, 32, 12);
    c.quadraticCurveTo(48, 6, 62, 9); c.lineTo(62, 43); c.quadraticCurveTo(48, 40, 32, 46); c.closePath(); c.fill();
    // hai trang giấy cong
    for (const d of [-1, 1]) {
      c.beginPath(); c.moveTo(32, 42); c.quadraticCurveTo(32 + d * 15, 35, 32 + d * 27, 38); c.lineTo(32 + d * 27, 6);
      c.quadraticCurveTo(32 + d * 15, 3, 32, 9); c.closePath();
      const g = c.createLinearGradient(32, 0, 32 + d * 27, 0); g.addColorStop(0, '#E2E8F0'); g.addColorStop(0.25, '#FFFFFF'); g.addColorStop(1, '#F8FAFC');
      c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(71,85,105,.45)'; c.lineWidth = 1; c.stroke();
      c.strokeStyle = 'rgba(100,116,139,.45)'; c.lineWidth = 1.1;
      for (let i = 0; i < 5; i++) { const y = 13 + i * 5.2; c.beginPath(); c.moveTo(32 + d * 5, y + 1.2); c.quadraticCurveTo(32 + d * 14, y - 1.6, 32 + d * 23, y); c.stroke(); }
    }
    c.beginPath(); c.moveTo(32, 9); c.lineTo(32, 42); c.strokeStyle = 'rgba(71,85,105,.6)'; c.lineWidth = 1.2; c.stroke();
  });
}

export const SPRITE_NAMES = Object.keys(DRAW);

export function sprite(name) {
  if (!cache[name]) cache[name] = DRAW[name]();
  return cache[name];
}

export function spriteUrl(name) {
  if (!urls[name]) urls[name] = sprite(name).toDataURL('image/png');
  return urls[name];
}
