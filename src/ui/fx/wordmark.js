// Logo chữ "Cố Learn" theo dịp lễ (bản 2.21.0-beta.20): chữ tô màu chuyển + viền kem + viền đậm bên ngoài, trang trí theo
// dịp (tuyết phủ trên đầu chữ dịp Giáng sinh, cành mai dịp Tết…), và nhân vật Qung ngồi cạnh chữ đội mũ / cầm đồ của dịp
// đó. Tất cả tự vẽ bằng SVG (không dùng hình của ai). Hết dịp thì chữ trở lại như thường.
// Vẽ hai bước: đặt chữ SVG vào trang để đo độ rộng từng chữ cái (getExtentOfChar), rồi mới đặt đồ trang trí lên đúng chỗ.
import { mascotFigure } from '../health/lua.js';
import { starPath } from './logoDeco.js';

const f = (v) => Math.round(v * 10) / 10;
const NS = 'http://www.w3.org/2000/svg';
const FS = 30;          // cỡ chữ (đơn vị SVG)
const BASE = 36;        // đường chân chữ
const XH = FS * 0.5;    // chiều cao chữ thường (Baloo 2)
const CAPH = FS * 0.68; // chiều cao chữ hoa
const QS = 0.36;        // cỡ nhân vật Qung so với hình gốc 120×140

// màu chữ từng dịp: [đầu chuyển màu, cuối chuyển màu, viền trong (kem), viền ngoài (đậm)]
const THEMES = {
  christmas: { fill: ['#10B981', '#047857'], mid: '#FFF8E7', edge: '#064E3B', hat: 'santa', prop: 'gift', caps: 'snow', extra: 'holly' },
  tet: { fill: ['#F43F5E', '#B91C1C'], mid: '#FDE68A', edge: '#7F1D1D', prop: 'lixi', extra: 'mai' },
  newyear: { fill: ['#A78BFA', '#6D28D9'], mid: '#FEF3C7', edge: '#3B0764', hat: 'party', prop: 'sparkler', extra: 'sparkles' },
  midautumn: { fill: ['#FBBF24', '#EA580C'], mid: '#FFF7ED', edge: '#7C2D12', prop: 'lantern', extra: 'moon' },
  halloween: { fill: ['#FB923C', '#EA580C'], mid: '#FFEDD5', edge: '#2E1065', hat: 'witch', prop: 'pumpkin', extra: 'bats' },
  national: { fill: ['#EF4444', '#B91C1C'], mid: '#FFDA00', edge: '#7F1D1D', prop: 'flag', extra: 'stars' },
  reunification: { fill: ['#EF4444', '#B91C1C'], mid: '#FFDA00', edge: '#7F1D1D', prop: 'flag', extra: 'stars' },
  teachers: { fill: ['#38BDF8', '#1D4ED8'], mid: '#F0F9FF', edge: '#1E3A8A', prop: 'book', extra: 'flowers' },
  womensday: { fill: ['#F472B6', '#BE185D'], mid: '#FFF1F2', edge: '#831843', prop: 'flower', extra: 'flowers' },
  vnwomen: { fill: ['#F472B6', '#BE185D'], mid: '#FFF1F2', edge: '#831843', prop: 'flower', extra: 'flowers' },
  children: { fill: ['#38BDF8', '#0EA5E9'], mid: '#FEFCE8', edge: '#0C4A6E', hat: 'party', prop: 'balloon', extra: 'sparkles' },
  school: { fill: ['#60A5FA', '#2563EB'], mid: '#F0F9FF', edge: '#1E3A8A', prop: 'book', extra: 'stars' },
  hungkings: { fill: ['#F59E0B', '#B45309'], mid: '#FEF3C7', edge: '#78350F', prop: 'flag', extra: 'stars' },
  doanngo: { fill: ['#34D399', '#15803D'], mid: '#F7FEE7', edge: '#14532D', prop: 'fruit', extra: 'sparkles' },
};
export const WORDMARK_THEMES = Object.keys(THEMES);
export const themeFor = (occasionId) => THEMES[occasionId] || null;

// ---------- đồ trang trí (toạ độ chữ: chân chữ y = 36) ----------
const flower = (cx, cy, r, petal, core = '#FDE047', n = 5) => {
  let s = '';
  for (let i = 0; i < n; i++) s += `<ellipse cx="${f(cx)}" cy="${f(cy - r)}" rx="${f(r * 0.62)}" ry="${f(r)}" fill="${petal}" transform="rotate(${(i * 360) / n} ${f(cx)} ${f(cy)})"/>`;
  return s + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.45)}" fill="${core}"/>`;
};
// lớp tuyết phủ trên đầu một chữ cái: mép dưới lượn sóng có giọt tuyết rủ xuống
function snowCap(x0, x1, top) {
  const w = x1 - x0, y = top - 1.2;
  const d1 = x0 + w * 0.28, d2 = x0 + w * 0.7;
  return `<path d="M${f(x0 - 1)} ${f(y + 1.6)} C${f(x0 - 1)} ${f(y - 3)} ${f(x0 + w * 0.3)} ${f(y - 4.2)} ${f(x0 + w * 0.5)} ${f(y - 3.6)} C${f(x1 - w * 0.2)} ${f(y - 4.4)} ${f(x1 + 1.4)} ${f(y - 2.6)} ${f(x1 + 1)} ${f(y + 1.4)}
    C${f(x1)} ${f(y + 3)} ${f(d2 + 2)} ${f(y + 2.4)} ${f(d2 + 1.4)} ${f(y + 4.6)} C${f(d2 + 1)} ${f(y + 6.4)} ${f(d2 - 1.4)} ${f(y + 6.4)} ${f(d2 - 1.6)} ${f(y + 4.4)}
    C${f(d2 - 2)} ${f(y + 2.6)} ${f(d1 + 2.4)} ${f(y + 3.2)} ${f(d1 + 1.6)} ${f(y + 3.6)} C${f(d1 + 1.2)} ${f(y + 7.4)} ${f(d1 - 1.8)} ${f(y + 7.4)} ${f(d1 - 1.8)} ${f(y + 3.8)}
    C${f(x0 + 2)} ${f(y + 3.4)} ${f(x0 - 1)} ${f(y + 3.4)} ${f(x0 - 1)} ${f(y + 1.6)} Z" fill="#FFFFFF" stroke="#BFDBFE" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M${f(x0 + w * 0.2)} ${f(y - 2)} Q${f(x0 + w * 0.45)} ${f(y - 3.2)} ${f(x0 + w * 0.62)} ${f(y - 2.4)}" stroke="#E0F2FE" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
}
const holly = (x, y) => `<g transform="translate(${f(x)} ${f(y)}) rotate(-18)">
  <path d="M0 0 C-3 -3 -8 -2 -10 -5 C-9 -1 -11 1 -10 3 C-7 1 -4 2 0 0 Z" fill="#15803D" stroke="#14532D" stroke-width=".8"/>
  <path d="M0 0 C3 -3 8 -2 10 -5 C9 -1 11 1 10 3 C7 1 4 2 0 0 Z" fill="#16A34A" stroke="#14532D" stroke-width=".8"/>
  <circle cx="-1.6" cy="-1.4" r="2" fill="#DC2626"/><circle cx="1.6" cy="-1.6" r="2" fill="#EF4444"/><circle cx="0" cy="0.8" r="2" fill="#B91C1C"/></g>`;
const sparkle = (x, y, r, c = '#FDE047') => `<path d="M${f(x)} ${f(y - r)} Q${f(x + r * 0.18)} ${f(y - r * 0.18)} ${f(x + r)} ${f(y)} Q${f(x + r * 0.18)} ${f(y + r * 0.18)} ${f(x)} ${f(y + r)} Q${f(x - r * 0.18)} ${f(y + r * 0.18)} ${f(x - r)} ${f(y)} Q${f(x - r * 0.18)} ${f(y - r * 0.18)} ${f(x)} ${f(y - r)} Z" fill="${c}"/>`;
const bat = (x, y, s) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s})"><path d="M0 0 C-3 -4 -7 -4 -10 -2 C-8 -1 -8 1 -9 2 C-6 1 -4 2 -2 3 L0 1.6 L2 3 C4 2 6 1 9 2 C8 1 8 -1 10 -2 C7 -4 3 -4 0 0 Z" fill="#1E1B2E"/><circle cx="-1" cy="-0.4" r=".55" fill="#FDE047"/><circle cx="1" cy="-0.4" r=".55" fill="#FDE047"/></g>`;
const maiBranch = (x, y) => `<g transform="translate(${f(x)} ${f(y)})"><path d="M0 4 C10 0 20 2 32 -6" stroke="#7C2D12" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M14 1 C16 -4 20 -7 23 -10" stroke="#7C2D12" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  ${flower(6, 2, 3.6, '#FACC15', '#B45309')}${flower(22, -9, 3.2, '#FACC15', '#B45309')}${flower(31, -6, 3.4, '#FBBF24', '#B45309')}${flower(16, 1, 2.4, '#FDE047', '#B45309')}</g>`;
const moon = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="#FEF3C7" stroke="#FCD34D" stroke-width="1"/><circle cx="${f(x - 3)}" cy="${f(y - 2)}" r="1.8" fill="#FDE68A"/><circle cx="${f(x + 2.6)}" cy="${f(y + 3)}" r="1.3" fill="#FDE68A"/>`;

// ---------- mũ và đồ cầm tay của Qung (toạ độ của nhân vật 120×140: tâm đầu (60, 60), bán kính 27; tay phải ở (85, 115)) ----------
const HATS = {
  santa: `<path d="M30 44 C34 14 70 4 96 18 C104 24 106 32 104 40 L94 40 C92 30 84 24 72 24 C56 24 42 32 38 44 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M44 26 C58 16 80 14 94 20" stroke="#FCA5A5" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
    <rect x="26" y="38" width="68" height="13" rx="6.5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2" transform="rotate(-6 60 44)"/>
    <circle cx="103" cy="44" r="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>`,
  witch: `<ellipse cx="60" cy="38" rx="44" ry="8" fill="#4C1D95" stroke="#1E1B4B" stroke-width="2.4"/>
    <path d="M36 38 C44 26 50 6 64 -6 C66 4 74 10 84 12 C76 16 80 28 84 38 Z" fill="#6D28D9" stroke="#1E1B4B" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M40 33 C54 36 70 36 82 33 L83 37 C70 40 54 40 39 37 Z" fill="#F97316"/>`,
  party: `<path d="M42 38 L62 -2 L80 38 Z" fill="#FBBF24" stroke="#92400E" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M50 22 L74 26 M46 31 L78 34 M56 10 L68 14" stroke="#EC4899" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="62" cy="-3" r="5" fill="#EC4899" stroke="#9D174D" stroke-width="1.6"/>`,
};
const PROPS = {
  gift: `<g transform="translate(88 112) rotate(8)"><rect x="-12" y="-11" width="24" height="20" rx="3" fill="#DC2626" stroke="#7F1D1D" stroke-width="2"/>
    <rect x="-2.6" y="-11" width="5.2" height="20" fill="#FDE047"/><rect x="-12" y="-4" width="24" height="5" fill="#FDE047"/>
    <path d="M0 -11 C-6 -20 -12 -14 -4 -11 M0 -11 C6 -20 12 -14 4 -11" stroke="#FDE047" stroke-width="3" fill="none" stroke-linecap="round"/></g>`,
  lixi: `<g transform="translate(90 108) rotate(12)"><rect x="-9" y="-13" width="18" height="25" rx="2.4" fill="#DC2626" stroke="#7F1D1D" stroke-width="2"/>
    <path d="M-9 -8 L0 -1 L9 -8" fill="none" stroke="#FBBF24" stroke-width="2"/><circle cx="0" cy="4" r="3.6" fill="#FBBF24"/></g>`,
  sparkler: `<path d="M86 116 L100 84" stroke="#78716C" stroke-width="2.6" stroke-linecap="round"/>${sparkle(101, 82, 9)}${sparkle(110, 74, 4, '#F472B6')}${sparkle(94, 72, 3.4, '#60A5FA')}`,
  lantern: `<path d="M86 116 L106 70" stroke="#92400E" stroke-width="2.6" stroke-linecap="round"/><path d="M106 70 L106 76" stroke="#92400E" stroke-width="1.4"/>
    <path d="${starPath(106, 90, 15, 7)}" fill="#EF4444" stroke="#991B1B" stroke-width="2" stroke-linejoin="round"/><path d="${starPath(106, 90, 6, 2.6)}" fill="#FDE68A"/>
    <path d="M102 104 L100 114 M106 105 L106 116 M110 104 L112 114" stroke="#FBBF24" stroke-width="1.8" stroke-linecap="round"/>`,
  pumpkin: `<g transform="translate(90 116)"><ellipse rx="14" ry="11" fill="#F97316" stroke="#9A3412" stroke-width="2"/><path d="M-5 -10 C-7 -3 -7 4 -5 10 M5 -10 C7 -3 7 4 5 10" stroke="#C2410C" stroke-width="1.6" fill="none"/>
    <path d="M0 -11 L1 -16" stroke="#15803D" stroke-width="3" stroke-linecap="round"/><path d="M-7 -2 L-3 -5 L-3 0 Z M7 -2 L3 -5 L3 0 Z M-6 4 L6 4 L0 8 Z" fill="#422006"/></g>`,
  flag: `<path d="M86 118 L86 62" stroke="#78350F" stroke-width="3" stroke-linecap="round"/><circle cx="86" cy="61" r="2.8" fill="#FBBF24"/>
    <path d="M87 64 C96 61 104 66 114 63 L114 88 C104 91 96 86 87 89 Z" fill="#DA251D" stroke="#7F1D1D" stroke-width="1.2"/>
    <path d="${starPath(100.5, 76, 7, 2.8)}" fill="#FFDA00"/>`,
  book: `<g transform="translate(90 112) rotate(-10)"><path d="M-14 -9 L0 -5 L14 -9 L14 11 L0 15 L-14 11 Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="2" stroke-linejoin="round"/>
    <path d="M0 -5 L0 15" stroke="#BFDBFE" stroke-width="1.6"/><path d="M-11 -2 L-3 0 M-11 3 L-3 5 M3 0 L11 -2 M3 5 L11 3" stroke="#DBEAFE" stroke-width="1.2"/></g>
    <path d="M100 98 L112 70" stroke="#F59E0B" stroke-width="3.4" stroke-linecap="round"/><path d="M112 70 L114 64 L109 68 Z" fill="#422006"/>`,
  flower: `<path d="M86 116 C90 104 94 96 98 86" stroke="#15803D" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M92 102 C98 100 100 96 100 94" stroke="#16A34A" stroke-width="2.4" fill="none"/>
    ${flower(98, 82, 7, '#F472B6', '#FDE047', 6)}`,
  balloon: `<path d="M86 116 C92 100 88 86 98 66" stroke="#64748B" stroke-width="1.6" fill="none"/><ellipse cx="100" cy="54" rx="11" ry="13" fill="#38BDF8" stroke="#0369A1" stroke-width="1.6"/>
    <path d="M97 67 L100 64 L103 67 Z" fill="#38BDF8"/><ellipse cx="96" cy="49" rx="2.6" ry="4" fill="#fff" opacity=".6"/>`,
  fruit: `<circle cx="90" cy="112" r="9" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.8"/><circle cx="100" cy="106" r="7" fill="#F97316" stroke="#9A3412" stroke-width="1.8"/>
    <path d="M90 103 L88 97 M100 99 L102 94" stroke="#15803D" stroke-width="2.2" stroke-linecap="round"/>`,
};

// Qung ngồi cạnh chữ: thu nhỏ còn cao ~44 đơn vị, hơi nghiêng như đang tựa vào chữ cuối
function mascot(theme, x) {
  const svg = mascotFigure('idle', { size: 120 });
  const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
  const s = QS;
  return `<g class="wm-qung" transform="translate(${f(x)} ${f(BASE + 5 - 140 * s)}) scale(${s}) rotate(-6 60 120)">${inner}${theme.hat ? HATS[theme.hat] : ''}${theme.prop ? PROPS[theme.prop] : ''}</g>`;
}

// tạo khung SVG chữ (chưa có đồ trang trí); gọi decorate() sau khi đã gắn vào trang
export function wordmarkSvg(name, theme, id) {
  const gid = 'wmg-' + id;
  return `<svg class="wm-svg" xmlns="${NS}" viewBox="0 0 200 48" height="48" aria-hidden="true" focusable="false" overflow="visible">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${theme.fill[0]}"/><stop offset="1" stop-color="${theme.fill[1]}"/></linearGradient></defs>
    <g class="wm-back"></g>
    <text class="wm-t wm-edge" x="4" y="${BASE}" stroke="${theme.edge}" stroke-width="9" fill="${theme.edge}">${esc(name)}</text>
    <text class="wm-t wm-mid" x="4" y="${BASE}" stroke="${theme.mid}" stroke-width="4.6" fill="${theme.mid}">${esc(name)}</text>
    <text class="wm-t wm-fill" x="4" y="${BASE}" fill="url(#${gid})">${esc(name)}</text>
    <g class="wm-front"></g>
  </svg>`;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// đặt đồ trang trí theo vị trí thật của từng chữ cái; trả về độ rộng đã dùng
export function decorate(svg, theme) {
  const t = svg.querySelector('.wm-fill');
  if (!t || typeof t.getComputedTextLength !== 'function') return;
  const name = t.textContent;
  let w = 0;
  try { const bb = t.getBBox(); w = bb.width; } catch (_) { w = 0; }
  if (!w) return false; // chưa hiện (đang ẩn): để lần sau
  const ext = (i) => { try { return t.getExtentOfChar(i); } catch (_) { return null; } };
  const back = [], front = [];
  const x0 = 4, x1 = 4 + w;
  // tuyết phủ trên đầu từng chữ (bỏ khoảng trắng và chữ có dấu phía trên)
  if (theme.caps === 'snow') {
    for (let i = 0; i < name.length; i++) {
      const ch = name[i];
      if (/\s/.test(ch) || ch.normalize('NFD').length > 1) continue; // chữ có dấu (ố…): dấu nằm trên, không phủ tuyết
      const e = ext(i);
      if (!e) continue;
      const upper = ch !== ch.toLowerCase() || /[bdfhklt]/.test(ch);
      const top = BASE - (upper ? CAPH : XH);
      front.push(snowCap(e.x + e.width * 0.08, e.x + e.width * 0.92, top));
    }
  }
  if (theme.extra === 'holly') front.push(holly(x0 + 6, BASE - CAPH - 3));
  if (theme.extra === 'mai') back.push(maiBranch(x0 - 4, BASE - CAPH - 4));
  if (theme.extra === 'moon') back.push(moon(x0 + 2, BASE - CAPH - 6));
  if (theme.extra === 'bats') front.push(bat(x0 + w * 0.42, 3, 0.9), bat(x0 + w * 0.62, -2, 0.7));
  if (theme.extra === 'sparkles') front.push(sparkle(x0 + w * 0.35, 2, 3.4), sparkle(x0 + w * 0.7, -1, 2.6, '#F472B6'), sparkle(x0 - 2, 10, 2.4, '#60A5FA'));
  if (theme.extra === 'stars') front.push(`<path d="${starPath(x0 + w * 0.4, 1, 3.6, 1.5)}" fill="#FFDA00"/>`, `<path d="${starPath(x0 + w * 0.72, -1, 2.8, 1.2)}" fill="#FFDA00"/>`);
  if (theme.extra === 'flowers') front.push(flower(x0 + w * 0.38, 2, 3, '#F9A8D4'), flower(x0 + w * 0.7, 0, 2.4, '#FDA4AF'));
  // Qung ngồi bên phải chữ
  const mx = x1 - 22; // chồng lên chữ cuối một chút như đang tựa vào
  front.push(mascot(theme, mx));
  svg.querySelector('.wm-back').innerHTML = back.join('');
  svg.querySelector('.wm-front').innerHTML = front.join('');
  const total = mx + 120 * QS + 2;
  svg.setAttribute('viewBox', `0 0 ${f(total)} 48`);
  svg.setAttribute('width', f(total));
  return true;
}

// gắn / gỡ logo chữ dịp lễ vào một chỗ ghi tên app (.brand-name)
let seq = 0;
export function applyWordmark(host, occasionId) {
  if (!host) return;
  const theme = themeFor(occasionId);
  let wm = host.querySelector(':scope > .brand-wm');
  if (!theme) { if (wm) wm.remove(); host.classList.remove('has-wm'); return; }
  const name = (host.querySelector(':scope > .brand-txt') || host).textContent.trim() || 'Cố Learn';
  if (!host.querySelector(':scope > .brand-txt')) { host.innerHTML = `<span class="brand-txt">${esc(name)}</span>`; }
  if (wm && wm.dataset.occ === occasionId && wm.dataset.ok === '1') return;
  if (!wm) { wm = document.createElement('span'); wm.className = 'brand-wm'; host.appendChild(wm); }
  wm.dataset.occ = occasionId;
  wm.innerHTML = wordmarkSvg(name, theme, ++seq);
  host.classList.add('has-wm');
  const svg = wm.firstElementChild;
  const run = () => { wm.dataset.ok = decorate(svg, theme) ? '1' : '0'; };
  run();
  // phông Baloo 2 tải xong thì chữ rộng ra -> đo lại
  // phông Baloo 2 (đậm 800) tải xong thì chữ đổi độ rộng -> đo lại
  if (document.fonts && document.fonts.load) document.fonts.load('800 30px "Baloo 2"', name).then(run).catch(() => {});
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run).catch(() => {});
}
