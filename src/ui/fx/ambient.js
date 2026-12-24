// Lớp hạt hiệu ứng theo thời tiết / dịp lễ (bản 2.21.0-beta.19): tuyết, mưa, dông, hoa mai đào rơi, lá thu, pháo hoa, bóng bay,
// đèn lồng, hoa giấy… vẽ trên một canvas phủ toàn màn hình, không bắt chuột. Nhẹ máy: tối đa ~70 hạt, 30 khung hình/giây,
// không nhân mật độ điểm ảnh; dừng hẳn khi trang ẩn hoặc khi đang ở khu lập trình (bộ điều khiển gọi stop()).

import { sprite } from './sprites.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// mỗi kiểu: n = số hạt (màn 1366 px), spawn(p, w, h, fresh) đặt lại hạt, step(p, dt, w, h) -> false thì đặt lại, draw(ctx, p)
const KINDS = {
  // tuyết thật hơn: bông mềm toả mờ + tinh thể 6 cánh, có chiều sâu (xa: nhỏ, mờ, chậm; gần: to, rõ, nhanh), đung đưa theo gió.
  // Hình vẽ sẵn một lần (snowSprites) rồi chỉ dán lại -> nhẹ máy.
  snow: {
    n: 70,
    spawn(p, w, h, fresh) {
      p.z = Math.pow(Math.random(), 1.6) * 0.75 + 0.25;  // độ gần: phần lớn bông ở xa
      p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-30, -8);
      p.crystal = p.z > 0.55 && Math.random() < 0.35;
      p.size = p.crystal ? 9 + p.z * 12 : 3 + p.z * 9;
      p.vy = 14 + p.z * 46; p.ph = rnd(0, TAU); p.amp = 8 + p.z * 22; p.fr = rnd(0.6, 1.4);
      p.rot = rnd(0, TAU); p.vr = rnd(-0.8, 0.8); p.o = 0.45 + p.z * 0.5;
    },
    step(p, dt, w, h) { p.ph += dt * p.fr; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * p.amp + 6) * dt; p.rot += p.vr * dt; return p.y < h + 30 && p.x < w + 30; },
    draw(c, p) {
      const sp = snowSprites();
      c.globalAlpha = p.o;
      if (p.crystal) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.drawImage(sp.crystal, -p.size / 2, -p.size / 2, p.size, p.size); c.restore(); }
      else c.drawImage(sp.soft, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    },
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
  // cánh hoa đơn giản (8/3, 20/10, 20/11 dùng lại; lá thu / hoa quả mượn phần rơi)
  petal: {
    n: 34,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-30, -8); p.s = rnd(4, 7.5); p.vy = rnd(26, 52); p.ph = rnd(0, TAU); p.rot = rnd(0, TAU); p.vr = rnd(-1.6, 1.6); p.c = pick(['#FACC15', '#FDE047', '#F9A8D4', '#F472B6', '#FBCFE8']); p.o = rnd(0.7, 0.95); },
    step(p, dt, w, h) { p.ph += dt; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 22 + 10) * dt; p.rot += p.vr * dt; return p.y < h + 12 && p.x < w + 20; },
    draw(c, p) { c.globalAlpha = p.o; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, TAU); c.fill(); c.restore(); },
  },
  // Tết / mùa xuân: bông mai vàng, bông đào hồng và cánh rời, có chiều sâu (xa: nhỏ, mờ, chậm), lật nghiêng khi rơi như hoa thật
  blossom: {
    n: 40,
    spawn(p, w, h, fresh) {
      p.z = Math.pow(Math.random(), 1.4) * 0.7 + 0.3;
      p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-40, -12);
      p.t = pick(['mai', 'dao', 'mai', 'dao', 'maiP', 'daoP', 'maiP', 'daoP', 'daoP']);
      const whole = p.t === 'mai' || p.t === 'dao';
      // cùng cỡ: bông đào / cánh đào / lì xì nhỏ ngang bông mai
      p.size = p.t === 'mai' ? 14 + p.z * 16 : p.t === 'dao' ? 10 + p.z * 9 : p.t === 'maiP' ? 8 + p.z * 8 : 5 + p.z * 5;
      p.vy = 20 + p.z * 38; p.ph = rnd(0, TAU); p.amp = 14 + p.z * 22; p.fr = rnd(0.5, 1.1);
      p.rot = rnd(0, TAU); p.vr = rnd(-1.3, 1.3); p.flip = rnd(0, TAU); p.vf = whole ? rnd(0.8, 1.8) : rnd(1.6, 3.2); p.o = 0.62 + p.z * 0.38;
    },
    step(p, dt, w, h) { p.ph += dt * p.fr; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * p.amp + 12) * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; return p.y < h + 34 && p.x < w + 34; },
    draw(c, p) {
      const img = sprite(p.t), sw = p.size * (img.width / img.height > 1 ? 1 : img.width / img.height);
      c.globalAlpha = p.o; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(p.flip)));
      c.drawImage(img, -sw / 2, -p.size / 2, sw, p.size); c.restore();
    },
  },
  // bao lì xì đỏ rơi chậm, đung đưa và lật
  lixi: {
    n: 12,
    spawn(p, w, h, fresh) {
      p.z = rnd(0.45, 1); p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-70, -30);
      p.size = 10 + p.z * 8; p.vy = 30 + p.z * 34; p.ph = rnd(0, TAU); p.amp = 18 + p.z * 16;
      p.rot = rnd(-0.5, 0.5); p.flip = rnd(0, TAU); p.vf = rnd(1.4, 2.6); p.o = 0.75 + p.z * 0.25;
    },
    step(p, dt, w, h) { p.ph += dt * 0.9; p.y += p.vy * dt; p.x += Math.sin(p.ph) * p.amp * dt; p.flip += p.vf * dt; return p.y < h + 50; },
    draw(c, p) {
      const img = sprite('lixi'), sw = p.size * 0.75;
      c.globalAlpha = p.o; c.save(); c.translate(p.x, p.y); c.rotate(p.rot + Math.sin(p.ph) * 0.35); c.scale(0.25 + 0.75 * Math.abs(Math.cos(p.flip)), 1);
      c.drawImage(img, -sw / 2, -p.size / 2, sw, p.size); c.restore();
    },
  },
  // cờ đỏ sao vàng nhỏ bay phấp phới (Quốc khánh, 30/4)
  vnflag: {
    n: 26,
    spawn(p, w, h, fresh) {
      p.z = Math.pow(Math.random(), 1.3) * 0.65 + 0.35; p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-40, -16);
      p.size = 12 + p.z * 11; p.vy = 26 + p.z * 40; p.ph = rnd(0, TAU); p.amp = 16 + p.z * 18;
      p.rot = rnd(-0.4, 0.4); p.vr = rnd(-0.6, 0.6); p.flip = rnd(0, TAU); p.vf = rnd(3, 5.5); p.o = 0.7 + p.z * 0.3;
    },
    step(p, dt, w, h) { p.ph += dt; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * p.amp + 8) * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; return p.y < h + 30 && p.x < w + 40; },
    draw(c, p) {
      const k = Math.cos(p.flip), fh = p.size * 2 / 3;
      c.globalAlpha = p.o; c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      c.transform(0.55 + 0.45 * Math.abs(k), k * 0.14, 0, 1, 0, 0); // phấp phới: co ngang + xiên nhẹ
      c.drawImage(sprite('vnflag'), -p.size / 2, -fh / 2, p.size, fh); c.restore();
    },
  },
  // 20/11: sách mở và bút rơi xoay chậm (cỡ nhỏ như hoa mai)
  stationery: {
    n: 22,
    spawn(p, w, h, fresh) {
      p.z = Math.pow(Math.random(), 1.3) * 0.6 + 0.4; p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : rnd(-50, -20);
      p.t = pick(['book', 'bookR', 'book', 'pen', 'pencil', 'pencil']);
      p.size = p.t.startsWith('book') ? 15 + p.z * 12 : 17 + p.z * 12; // cạnh dài nhất
      p.vy = 26 + p.z * 34; p.ph = rnd(0, TAU); p.amp = 12 + p.z * 16;
      p.rot = rnd(0, TAU); p.vr = rnd(-1.1, 1.1); p.flip = rnd(0, TAU); p.vf = rnd(0.9, 2); p.o = 0.7 + p.z * 0.3;
    },
    step(p, dt, w, h) { p.ph += dt; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * p.amp + 6) * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; return p.y < h + 34 && p.x < w + 34; },
    draw(c, p) {
      const img = sprite(p.t), k = p.size / Math.max(img.width, img.height), iw = img.width * k, ih = img.height * k;
      c.globalAlpha = p.o; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(p.flip)));
      c.drawImage(img, -iw / 2, -ih / 2, iw, ih); c.restore();
    },
  },
  // Halloween: bí ngô rơi xoay chậm, bóng ma bay lên lượn lờ
  spooky: {
    n: 10,
    spawn(p, w, h, fresh) {
      p.ghost = Math.random() < 0.5; p.z = rnd(0.5, 1); p.x = rnd(0, w);
      p.size = (p.ghost ? 15 : 13) + p.z * 9; p.ph = rnd(0, TAU); p.o = p.ghost ? 0.82 : 0.95;
      if (p.ghost) { p.y = fresh ? rnd(0, h) : h + rnd(30, 90); p.vy = -rnd(22, 40); } else { p.y = fresh ? rnd(0, h) : rnd(-80, -40); p.vy = rnd(28, 46); }
      p.rot = rnd(-0.3, 0.3); p.vr = p.ghost ? 0 : rnd(-0.7, 0.7);
    },
    step(p, dt, w, h) { p.ph += dt * 1.3; p.y += p.vy * dt; p.x += Math.sin(p.ph) * (p.ghost ? 26 : 12) * dt; p.rot += p.vr * dt; return p.ghost ? p.y > -p.size * 1.5 : p.y < h + p.size; },
    draw(c, p) {
      const img = sprite(p.ghost ? 'ghost' : 'pumpkin'), sw = p.size * img.width / img.height;
      c.globalAlpha = p.ghost ? p.o * (0.8 + Math.sin(p.ph * 1.7) * 0.2) : p.o;
      c.save(); c.translate(p.x, p.y); c.rotate(p.ghost ? Math.sin(p.ph) * 0.18 : p.rot);
      c.drawImage(img, -sw / 2, -p.size / 2, sw, p.size); c.restore();
    },
  },
  leaves: {
    n: 22,
    spawn(p, w, h, fresh) { KINDS.petal.spawn(p, w, h, fresh); p.s = rnd(6, 10); p.c = pick(['#D97706', '#EA580C', '#B45309', '#CA8A04', '#DC2626']); },
    step(p, dt, w, h) { return KINDS.petal.step(p, dt, w, h); },
    draw(c, p) { c.globalAlpha = p.o; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.moveTo(-p.s, 0); c.quadraticCurveTo(0, -p.s * 0.8, p.s, 0); c.quadraticCurveTo(0, p.s * 0.8, -p.s, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, 0); c.stroke(); c.restore(); },
  },
  fruit: {
    n: 18,
    spawn(p, w, h, fresh) { KINDS.petal.spawn(p, w, h, fresh); p.s = rnd(5, 8); p.c = pick(['#16A34A', '#22C55E', '#F97316', '#DC2626']); },
    step(p, dt, w, h) { return KINDS.petal.step(p, dt, w, h); },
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
    spawn(p, w, h, fresh) { KINDS.petal.spawn(p, w, h, fresh); p.c = pick(['#F472B6', '#FB7185', '#F9A8D4', '#E879F9', '#FDA4AF']); },
    step(p, dt, w, h) { return KINDS.petal.step(p, dt, w, h); },
    draw(c, p) { KINDS.petal.draw(c, p); },
  },
  // bóng bay bay lên
  balloons: {
    n: 14,
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : h + rnd(20, 80); p.r = rnd(6, 10); p.vy = -rnd(30, 55); p.ph = rnd(0, TAU); p.c = pick(['#F472B6', '#38BDF8', '#FBBF24', '#34D399', '#A78BFA', '#FB7185']); p.o = rnd(0.55, 0.8); },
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
    spawn(p, w, h, fresh) { p.x = rnd(0, w); p.y = fresh ? rnd(0, h) : h + rnd(20, 60); p.s = rnd(4.5, 7.5); p.vy = -rnd(18, 34); p.ph = rnd(0, TAU); p.o = rnd(0.6, 0.9); },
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
    n: 14,
    spawn(p, w, h, fresh) { p.x = fresh ? rnd(0, w) : -40; p.y = rnd(h * 0.06, h * 0.7); p.vx = rnd(60, 120); p.ph = rnd(0, TAU); p.s = rnd(12, 22); },
    step(p, dt, w) { p.ph += dt * 9; p.x += p.vx * dt; p.y += Math.sin(p.ph * 0.25) * 12 * dt; return p.x < w + 40; },
    draw(c, p) {
      // dơi có thân, tai và cánh dày (mép dưới lượn sóng) -> lúc nào cũng thấy rõ hình con dơi, kể cả khi cánh duỗi ngang
      const s = p.s, x = p.x, y = p.y, fl = Math.sin(p.ph) * s * 0.55;
      c.globalAlpha = 0.95; c.fillStyle = '#1E1B2E';
      for (const d of [-1, 1]) {
        c.beginPath(); c.moveTo(x, y - s * 0.12);
        c.quadraticCurveTo(x + d * s * 0.6, y - fl - s * 0.35, x + d * s * 1.3, y - fl);
        c.quadraticCurveTo(x + d * s * 1.05, y - fl * 0.45 + s * 0.22, x + d * s * 0.82, y - fl * 0.35 + s * 0.14);
        c.quadraticCurveTo(x + d * s * 0.62, y - fl * 0.2 + s * 0.36, x + d * s * 0.4, y - fl * 0.1 + s * 0.2);
        c.quadraticCurveTo(x + d * s * 0.22, y + s * 0.34, x, y + s * 0.22);
        c.closePath(); c.fill();
      }
      c.beginPath(); c.ellipse(x, y + s * 0.05, s * 0.2, s * 0.3, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - s * 0.17, y - s * 0.12); c.lineTo(x - s * 0.12, y - s * 0.42); c.lineTo(x - s * 0.02, y - s * 0.18);
      c.lineTo(x + s * 0.02, y - s * 0.18); c.lineTo(x + s * 0.12, y - s * 0.42); c.lineTo(x + s * 0.17, y - s * 0.12); c.closePath(); c.fill();
      c.globalAlpha = 1; c.fillStyle = '#FBBF24'; c.beginPath(); c.arc(x - s * 0.08, y - s * 0.04, Math.max(1, s * 0.055), 0, TAU); c.arc(x + s * 0.08, y - s * 0.04, Math.max(1, s * 0.055), 0, TAU); c.fill();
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

// hình bông tuyết vẽ sẵn (64 px, thu nhỏ khi dán)
let SPRITES = null;
function snowSprites() {
  if (SPRITES) return SPRITES;
  const mk = (fn) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; fn(cv.getContext('2d')); return cv; };
  const soft = mk((c) => {
    // quầng xám-xanh rất nhẹ ở mép để nhìn thấy trên nền sáng, lõi trắng toả mờ
    let g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.95)');
    g.addColorStop(0.62, 'rgba(226,236,246,.55)'); g.addColorStop(0.82, 'rgba(148,170,196,.18)'); g.addColorStop(1, 'rgba(148,170,196,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const crystal = mk((c) => {
    c.translate(32, 32); c.lineCap = 'round';
    const arm = (w, col) => {
      c.strokeStyle = col; c.lineWidth = w;
      for (let i = 0; i < 6; i++) {
        c.save(); c.rotate((i * Math.PI) / 3);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -27);
        c.moveTo(0, -11); c.lineTo(-7, -17); c.moveTo(0, -11); c.lineTo(7, -17);
        c.moveTo(0, -19); c.lineTo(-5, -24); c.moveTo(0, -19); c.lineTo(5, -24);
        c.stroke(); c.restore();
      }
    };
    arm(5.5, 'rgba(120,146,176,.35)');   // viền mờ cho nền sáng
    arm(2.6, 'rgba(255,255,255,.98)');
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 3.2, 0, TAU); c.fill();
  });
  SPRITES = { soft, crystal };
  return SPRITES;
}

// Halloween: viền tím tối quanh màn hình + trăng tròn mờ ở góc phải trên -> không khí ma mị mà chữ ở giữa vẫn dễ đọc
function dusk(c, w, h) {
  const g = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(46,16,101,0)'); g.addColorStop(1, 'rgba(46,16,101,.34)');
  c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, w, h);
  const mx = w - 120, my = 150, mr = 46;
  const halo = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.4);
  halo.addColorStop(0, 'rgba(254,243,199,.45)'); halo.addColorStop(1, 'rgba(254,243,199,0)');
  c.fillStyle = halo; c.beginPath(); c.arc(mx, my, mr * 2.4, 0, TAU); c.fill();
  c.globalAlpha = 0.85; c.fillStyle = '#FEF3C7'; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
  c.fillStyle = 'rgba(217,119,6,.18)';
  for (const [dx, dy, r] of [[-14, -10, 9], [12, 8, 7], [-4, 18, 5]]) { c.beginPath(); c.arc(mx + dx, my + dy, r, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}

export class Ambient {
  constructor() {
    this.cv = null; this.kinds = []; this.parts = []; this.raf = 0; this.last = 0; this.flash = 0; this.storm = false; this.running = false; this.density = 1; this.frameMs = 31;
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
    this.dusk = list.includes('spooky'); // Halloween: trời chạng vạng tím + trăng tròn
    this.kinds = list.filter((k) => KINDS[k]);
    this.parts = [];
    if (!this.cv) return;
    this.seed();
  }
  // mật độ: 1 = trang chủ; khu lập trình dùng ít hạt hơn (vẫn rơi liên tục nhưng không rối mắt)
  setDensity(d) {
    if (d === this.density) return;
    this.density = d;
    if (!this.cv || !this.parts.length) return;
    // thêm / bớt hạt theo từng kiểu, không vẽ lại từ đầu (tuyết không bị giật)
    const keep = [];
    for (const k of this.kinds) {
      const want = this.countOf(k), have = this.parts.filter((p) => p.k === k);
      keep.push(...have.slice(0, want));
      for (let i = have.length; i < want; i++) { const p = { k }; KINDS[k].spawn(p, this.w, this.h, true); keep.push(p); }
    }
    this.parts = keep;
  }
  countOf(k) {
    const scale = Math.max(0.5, Math.min(1.4, (this.w * this.h) / (1366 * 768)));
    return Math.max(2, Math.round(KINDS[k].n * scale * this.density));
  }
  seed() {
    this.parts = [];
    for (const k of this.kinds) {
      const K = KINDS[k];
      const n = this.countOf(k);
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
    if (this.last && t - this.last < this.frameMs) return; // ~30 khung hình/giây là đủ mượt cho hạt rơi
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0.016;
    this.last = t;
    const c = this.c, w = this.w, h = this.h;
    c.clearRect(0, 0, w, h);
    if (this.dusk) dusk(c, w, h);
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
