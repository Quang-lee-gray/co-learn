// Hạt rơi khắp màn hình cho khu lập trình (bản 2.21.0-beta.19): ~24 hạt nhỏ chạy bằng hoạt ảnh CSS (transform), trình duyệt tự dịch chuyển
// bằng card đồ hoạ — không vẽ lại cả màn hình như canvas, nên robot / sân khấu vẫn chạy mượt. Trang chủ dùng canvas đầy đủ (ambient.js).
import { sprite, spriteUrl, SPRITE_NAMES } from './sprites.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// kiểu canvas -> kiểu hạt CSS
const MAP = {
  snow: { cls: 'snow', n: 26, colors: ['#FFFFFF'], s: [4, 10], d: [9, 16], crystal: 0.3 },
  rain: { cls: 'rain', n: 28, colors: ['#60A5FA'], s: [10, 18], d: [0.9, 1.5] },
  drizzle: { cls: 'rain', n: 18, colors: ['#93C5FD'], s: [6, 10], d: [1.6, 2.4] },
  // img: dùng hình vẽ sẵn (sprites.js); flip: lật nghiêng như hoa thật; flut: phấp phới như cờ
  blossom: [{ img: ['mai'], n: 4, s: [15, 24], d: [11, 18], flip: 1 }, { img: ['dao'], n: 4, s: [10, 15], d: [11, 18], flip: 1 }, { img: ['maiP'], n: 5, s: [10, 15], d: [9, 15], flip: 1 }, { img: ['daoP'], n: 7, s: [7, 10], d: [9, 15], flip: 1 }],
  lixi: { img: ['lixi'], n: 6, s: [11, 17], d: [10, 16], flipx: 1, r: 40 },
  vnflag: { img: ['vnflag'], n: 14, s: [9, 14], d: [9, 15], flut: 1, r: 60 },
  stationery: [{ img: ['book', 'bookR'], n: 6, s: [12, 17], d: [10, 16], flip: 1, r: 200 }, { img: ['pen', 'pencil'], n: 7, s: [17, 24], d: [10, 16], r: 300 }],
  spooky: [{ img: ['pumpkin'], n: 4, s: [13, 19], d: [14, 20], r: 120 }, { img: ['ghost'], up: true, n: 4, s: [15, 21], d: [16, 24], r: 0 }],
  flowers: { cls: 'petal', n: 18, colors: ['#F472B6', '#FB7185', '#F9A8D4', '#E879F9'], s: [7, 12], d: [10, 17] },
  leaves: { cls: 'leaf', n: 12, colors: ['#D97706', '#EA580C', '#B45309', '#CA8A04'], s: [10, 15], d: [10, 16] },
  fruit: { cls: 'leaf', n: 10, colors: ['#16A34A', '#22C55E', '#F97316'], s: [9, 13], d: [10, 16] },
  confetti: { cls: 'confetti', n: 22, colors: ['#F43F5E', '#F59E0B', '#10B981', '#3B82F6', '#A855F7'], s: [6, 9], d: [7, 12] },
  flags: { cls: 'confetti', n: 22, colors: ['#DA251D', '#DA251D', '#FFCD00'], s: [6, 9], d: [7, 12] },
  balloons: { cls: 'balloon', up: true, n: 8, colors: ['#F472B6', '#38BDF8', '#FBBF24', '#34D399', '#A78BFA'], s: [8, 12], d: [14, 22] },
  lanterns: { cls: 'lantern', up: true, n: 8, colors: ['#EF4444'], s: [6, 9], d: [16, 24] },
  heat: { cls: 'heat', up: true, n: 12, colors: ['#FBBF24'], s: [4, 7], d: [12, 20] },
  fireworks: { cls: 'spark', twinkle: true, n: 16, colors: ['#F472B6', '#FBBF24', '#60A5FA', '#34D399', '#A78BFA'], s: [6, 10], d: [2.2, 3.6] },
  bats: { cls: 'bat', across: true, n: 9, colors: ['#1E1B2E'], s: [20, 30], d: [10, 17] },
  fog: { cls: 'fog', across: true, n: 4, colors: ['#E2E8F0'], s: [220, 320], d: [40, 60] },
};

// ảnh của các hình vẽ sẵn: gắn một lần vào <head> dưới dạng lớp CSS, không lặp lại ảnh trong từng hạt
let injected = false;
function injectSprites() {
  if (injected) return;
  injected = true;
  const css = SPRITE_NAMES.map((n) => `.fxp-i-${n}::before{background-image:url(${spriteUrl(n)})}`).join('');
  const st = document.createElement('style'); st.id = 'fxSprites'; st.textContent = css; document.head.appendChild(st);
}

export class CssFx {
  constructor() { this.box = null; this.key = ''; }
  // scale: mức đồ hoạ Vừa dùng ít hạt hơn (0..1)
  start(kinds, scale = 1) {
    const list = (kinds || []).filter((k) => MAP[k]);
    const key = list.join(',') + '@' + scale;
    if (this.box && this.key === key) { this.box.hidden = false; return; }
    this.stop(true);
    if (!list.length) return;
    this.key = key;
    const box = document.createElement('div');
    box.className = 'fx-css'; box.setAttribute('aria-hidden', 'true');
    let html = '';
    injectSprites();
    for (const k of list) for (const m of [].concat(MAP[k])) {
      const cnt = Math.max(2, Math.round(m.n * scale));
      for (let i = 0; i < cnt; i++) {
        const d = rnd(m.d[0], m.d[1]);
        if (m.img) {
          const name = pick(m.img), cv = sprite(name), hgt = rnd(m.s[0], m.s[1]), wid = hgt * cv.width / cv.height, rr = m.r == null ? 540 : m.r;
          const pos = `left:${rnd(-2, 100).toFixed(1)}%`;
          const fx = m.flip ? ' flip' : m.flipx ? ' flipx' : m.flut ? ' flut' : '';
          html += `<i class="fxp fxp-img fxp-i-${name}${fx}${m.up ? ' up' : ''}" style="${pos};width:${wid.toFixed(1)}px;height:${hgt.toFixed(1)}px;--d:${d.toFixed(2)}s;--dl:${(-rnd(0, d)).toFixed(2)}s;--sw:${rnd(-60, 60).toFixed(0)}px;--r:${rnd(-rr, rr).toFixed(0)}deg;--fd:${rnd(0.7, 1.6).toFixed(2)}s"></i>`;
          continue;
        }
        const cry = m.crystal && Math.random() < m.crystal; // một phần bông tuyết là tinh thể 6 cánh, to hơn
        const pos = m.across ? `top:${rnd(5, 85).toFixed(1)}%` : m.twinkle ? `left:${rnd(2, 98).toFixed(1)}%;top:${rnd(4, 60).toFixed(1)}%` : `left:${rnd(-2, 100).toFixed(1)}%`;
        html += `<i class="fxp fxp-${cry ? 'crystal' : m.cls}${m.up ? ' up' : ''}${m.across ? ' across' : ''}${m.twinkle ? ' tw' : ''}" style="${pos};--s:${(cry ? rnd(12, 20) : rnd(m.s[0], m.s[1])).toFixed(1)}px;--c:${pick(m.colors)};--d:${d.toFixed(2)}s;--dl:${(-rnd(0, d)).toFixed(2)}s;--sw:${rnd(-60, 60).toFixed(0)}px;--r:${rnd(-540, 540).toFixed(0)}deg"></i>`;
      }
    }
    box.innerHTML = html;
    document.body.appendChild(box);
    this.box = box;
  }
  stop(remove = false) {
    if (!this.box) return;
    if (remove) { this.box.remove(); this.box = null; this.key = ''; } else this.box.hidden = true;
  }
  get running() { return !!(this.box && !this.box.hidden); }
}
