// Huy hiệu tròn (bản 2.21.0-beta.9) — dùng làm hình đại diện, mỗi huy hiệu ứng với một nhân vật của Cố Learn.
// Tự thiết kế hoàn toàn (không dùng logo / biểu tượng có bản quyền hay nhãn hiệu nào): vòng viền màu năng lượng, nền tối,
// biểu tượng đơn giản dễ nhận ra ở cỡ nhỏ, vệt bóng phía trên, viền trắng như nhãn dán. Khung 100 × 100.
import { shade } from './dark.js';

// biểu tượng (vẽ quanh tâm 50, 50, trong bán kính ~26): c = màu chính, h = màu sáng
const SYMBOL = {
  phong: (c, h) => `<g fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"><path d="M28 40 H58 C66 40 68 30 61 28 C56 27 53 32 56 35"/><path d="M24 52 H68 C76 52 78 64 70 66 C64 67 61 61 65 58"/><path d="M32 64 H50"/></g><path d="M28 40 H58" stroke="${h}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`,
  hoa: (c, h) => `<path d="M50 22 C56 34 68 38 66 54 C65 66 58 74 50 76 C42 74 35 66 34 54 C34 46 40 42 42 34 C45 40 46 44 50 46 C52 38 50 30 50 22 Z" fill="${c}"/><path d="M50 50 C54 56 58 58 57 64 C56 70 53 72 50 72 C47 72 44 70 43 65 C43 60 47 58 50 50 Z" fill="${h}"/>`,
  bang: (c, h) => { let s = ''; for (let i = 0; i < 6; i++) { const a = i * 60; s += `<g transform="rotate(${a} 50 50)"><path d="M50 50 V24 M50 32 L44 27 M50 32 L56 27 M50 40 L45 36 M50 40 L55 36" stroke="${c}" stroke-width="4" stroke-linecap="round" fill="none"/></g>`; } return s + `<circle cx="50" cy="50" r="5" fill="${h}"/>`; },
  loi: (c, h) => `<path d="M40 20 L30 50 H40 L34 80 L52 44 H42 L50 20 Z" fill="${c}"/><path d="M60 24 L52 50 H61 L56 76 L71 46 H62 L68 24 Z" fill="${h}"/>`,
  ho: (c, h) => `${[-60, -40, -20, 0, 20, 40, 60].map((a) => `<path d="M50 70 C44 56 42 40 50 26 C58 40 56 56 50 70 Z" fill="${a % 40 === 0 ? c : shade(c, -0.25)}" transform="rotate(${a} 50 70)"/>`).join('')}<circle cx="50" cy="70" r="6" fill="${h}"/>`,
  mieu: (c, h) => `<ellipse cx="50" cy="60" rx="13" ry="11" fill="${c}"/>${[[34, 44, -20], [44, 36, -6], [56, 36, 6], [66, 44, 20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="7.5" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('')}<ellipse cx="46" cy="57" rx="4" ry="2.6" fill="${h}" opacity=".7"/>`,
  long: (c, h) => `<path d="M22 50 C32 34 68 34 78 50 C68 66 32 66 22 50 Z" fill="${shade(c, -0.55)}" stroke="${c}" stroke-width="4"/><circle cx="50" cy="50" r="12" fill="${c}"/><path d="M50 38 C46 44 46 56 50 62 C54 56 54 44 50 38 Z" fill="#05060A"/><circle cx="45" cy="45" r="2.6" fill="${h}"/>`,
  anh: (c, h) => `<path d="M24 46 C34 30 66 30 76 46 L76 56 C66 66 34 66 24 56 Z" fill="#05060A" stroke="${shade(c, -0.3)}" stroke-width="2"/><path d="M32 48 L46 52 L45 56 L33 53 Z M68 48 L54 52 L55 56 L67 53 Z" fill="${c}"/><path d="M35 50 L44 52.6" stroke="${h}" stroke-width="1.4" stroke-linecap="round"/>`,
  nguyet: (c, h) => `<path d="M58 24 C42 24 30 36 30 52 C30 66 42 76 56 76 C46 70 40 62 40 50 C40 38 48 28 58 24 Z" fill="${c}"/>${[[62, 40, 4], [70, 54, 3], [58, 62, 2.6]].map(([x, y, r]) => `<path d="M${x} ${y - r * 1.8} L${x + r * 0.6} ${y - r * 0.6} L${x + r * 1.8} ${y} L${x + r * 0.6} ${y + r * 0.6} L${x} ${y + r * 1.8} L${x - r * 0.6} ${y + r * 0.6} L${x - r * 1.8} ${y} L${x - r * 0.6} ${y - r * 0.6} Z" fill="${h}"/>`).join('')}`,
  kim: (c, h) => `${Array.from({ length: 12 }, (_, i) => `<path d="M50 20 L54 32 L46 32 Z" fill="${c}" transform="rotate(${i * 30} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="14" fill="${c}"/><circle cx="46" cy="46" r="5" fill="${h}" opacity=".8"/>`,
  moc: (c, h) => `<path d="M50 22 C68 30 74 50 64 66 C58 74 46 76 38 72 C32 58 34 36 50 22 Z" fill="${c}"/><path d="M40 72 C46 58 50 44 52 30 M46 58 L58 52 M44 50 L54 42 M48 64 L36 58" stroke="${h}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`,
  co: (c, h) => `${Array.from({ length: 8 }, (_, i) => `<rect x="46" y="20" width="8" height="10" rx="1.5" fill="${c}" transform="rotate(${i * 45} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="19" fill="${c}"/><circle cx="50" cy="50" r="8" fill="#05060A"/><circle cx="50" cy="50" r="3.4" fill="${h}"/>`,
  thep: (c, h) => `<path d="M50 22 L74 36 V64 L50 78 L26 64 V36 Z" fill="${c}" stroke="${shade(c, -0.4)}" stroke-width="2"/><circle cx="50" cy="50" r="11" fill="#05060A" stroke="${h}" stroke-width="2.4"/><path d="M30 38 L50 26 L70 38" stroke="${h}" stroke-width="2" fill="none" opacity=".7"/>`,
  doc: (c, h) => `<path d="M44 24 H56 V40 L70 66 C72 72 68 76 62 76 H38 C32 76 28 72 30 66 L44 40 Z" fill="${shade(c, -0.6)}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M36 60 H64 L68 68 C69 71 67 73 63 73 H37 C33 73 31 71 32 68 Z" fill="${c}"/><rect x="41" y="20" width="18" height="6" rx="2" fill="${h}"/>${[[46, 52, 3], [55, 46, 2.2], [52, 38, 1.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${h}"/>`).join('')}`,
  samset: (c, h) => `<path d="M30 50 C24 50 22 40 30 38 C30 30 40 26 46 32 C50 24 64 26 64 36 C72 34 78 42 72 50 Z" fill="${shade(c, -0.45)}" stroke="${h}" stroke-width="2"/><path d="M50 48 L42 64 H50 L46 78 L60 58 H52 L56 48 Z" fill="${c}"/>`,
  hai: (c, h) => `<path d="M22 64 C30 64 32 54 38 46 C46 36 60 34 66 42 C58 40 52 44 52 52 C52 60 60 64 70 60 C74 58 78 60 78 64 V72 H22 Z" fill="${c}"/><path d="M40 48 C46 40 56 38 62 42" stroke="${h}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M24 76 C34 72 44 80 54 76 C64 72 72 78 78 76" stroke="${shade(c, 0.4)}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  cot: (c, h) => `<path d="M42 26 H58 L60 32 H40 Z" fill="${shade(c, -0.3)}"/><path d="M38 32 H62 V68 C62 72 58 74 54 74 H46 C42 74 38 72 38 68 Z" fill="none" stroke="${shade(c, -0.2)}" stroke-width="3"/><path d="M50 66 C42 60 44 50 50 40 C52 48 58 50 56 58 C55 62 53 64 50 66 Z" fill="${c}"/><path d="M50 62 C47 58 48 54 50 50 C52 54 53 58 50 62 Z" fill="${h}"/><path d="M38 44 H62 M38 58 H62" stroke="${shade(c, -0.2)}" stroke-width="2"/>`,
  phuong: (c, h) => `<path d="M60 22 C44 30 34 46 36 64 L40 78 L46 70 C50 60 58 50 66 44 C58 46 50 52 46 58 C48 46 54 34 60 22 Z" fill="${c}"/><path d="M58 30 C50 38 44 48 42 60" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M40 78 L36 64" stroke="${h}" stroke-width="2" stroke-linecap="round"/>`,
  sao: (c, h) => `<path d="M24 74 C36 60 48 50 62 40" stroke="${shade(c, -0.2)}" stroke-width="10" stroke-linecap="round" opacity=".55"/><path d="M30 70 C40 60 50 52 62 42" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M64 26 L68 36 L78 38 L70 44 L72 54 L64 48 L56 54 L58 44 L50 38 L60 36 Z" fill="${h}"/>`,
  thach: (c, h) => `<path d="M20 72 L40 36 L48 48 L58 30 L80 72 Z" fill="${shade(c, -0.55)}" stroke="${shade(c, -0.2)}" stroke-width="2" stroke-linejoin="round"/><path d="M58 30 L54 46 L60 54 L54 66" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M58 30 L64 40 L58 42 Z M40 36 L44 44 L38 44 Z" fill="${h}" opacity=".9"/>`,
};

export const BADGE_KEYS = Object.keys(SYMBOL);

export function badgePortrait(id, key, aura) {
  const c = aura, h = shade(aura, 0.62), dark = shade(aura, -0.78);
  const sym = (SYMBOL[key] || SYMBOL.kim)(c, h);
  return `<defs>
      <radialGradient id="${id}f" cx=".42" cy=".35" r=".75"><stop offset="0" stop-color="${shade(aura, -0.55)}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
      <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(aura, 0.25)}"/><stop offset="1" stop-color="${shade(aura, -0.35)}"/></linearGradient>
      <filter id="${id}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <clipPath id="${id}c"><circle cx="50" cy="50" r="34"/></clipPath>
    </defs>
    <circle cx="50" cy="50" r="49" fill="#FFFFFF"/>
    <circle cx="50" cy="50" r="45.5" fill="#05060A"/>
    <circle cx="50" cy="50" r="43" fill="url(#${id}r)"/>
    <circle cx="50" cy="50" r="35" fill="url(#${id}f)" stroke="#05060A" stroke-width="2.4"/>
    <circle cx="50" cy="50" r="31" fill="none" stroke="${c}" stroke-width=".8" opacity=".5"/>
    <circle class="av-ring-slow" cx="50" cy="50" r="39" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="22 223" opacity=".85"/>
    <g clip-path="url(#${id}c)"><circle class="av-aura-slow" cx="50" cy="50" r="24" fill="${c}"/><g filter="url(#${id}g)">${sym}</g></g>
    <path d="M18 38 C24 22 38 13 52 13 C64 13 74 18 80 26 C70 21 60 19 50 19 C38 19 26 26 18 38 Z" fill="#FFFFFF" opacity=".28"/>`;
}

// Biểu tượng đứng riêng (bản 2.21.0-beta.9) — gắn ở góc hình đại diện: chỉ biểu tượng của huy hiệu (vd ngọn lửa),
// không có vòng tròn, cắt viền trắng như nhãn dán + viền tối, phát sáng. Khung cắt sát quanh biểu tượng.
export function badgeSymbol(id, key, aura) {
  const c = aura, h = shade(aura, 0.62);
  const fx = badgeFx(key, aura);
  const sym = (SYMBOL[key] || SYMBOL.kim)(c, h);
  return `<defs>
      <filter id="${id}o" x="-35%" y="-35%" width="170%" height="170%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="5.5" result="w"/><feFlood flood-color="#FFFFFF"/><feComposite in2="w" operator="in" result="white"/>
        <feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="k"/><feFlood flood-color="#05060A"/><feComposite in2="k" operator="in" result="dark"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="glow"/>
        <feMerge><feMergeNode in="white"/><feMergeNode in="dark"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="${id}h" filterUnits="userSpaceOnUse" x="-60" y="-60" width="220" height="220">
        <feMorphology in="SourceAlpha" operator="dilate" radius="7" result="d"/><feGaussianBlur in="d" stdDeviation="6" result="b"/>
        <feFlood flood-color="${glowColor(key, c)}"/><feComposite in2="b" operator="in"/>
      </filter>
    </defs>
    <g class="fx-halo ${fx.halo || ''}" filter="url(#${id}h)" aria-hidden="true"><g class="fx-s ${fx.sym}">${sym}</g></g>
    ${fx.under || ''}<g class="fx-pop"><g filter="url(#${id}o)"><g class="fx-s ${fx.sym}">${sym}</g></g></g>${fx.over || ''}`;
}

// màu quầng sáng: theo chủ đề (mắt bóng tối sáng đỏ, đá dung nham sáng cam), còn lại theo màu huy hiệu
function glowColor(key, c) { return key === 'anh' ? '#FF2A4A' : key === 'thach' ? '#FF7A1A' : c; }

// Hiệu ứng theo chủ đề cho biểu tượng góc (bản 2.21.0-beta.9): sấm sét đánh xuống, gió thổi qua, lửa bập bùng, tuyết rơi…
// sym: lớp CSS chuyển động cho chính biểu tượng; under / over: hình phụ vẽ dưới / trên biểu tượng (không viền nhãn dán).
// Chuyển động khai báo trong styles.css (.fx-…), tắt khi máy bật "giảm chuyển động".
const SPARK = (c, x, y, r, cls, delay) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="${c}" style="animation-delay:${delay}s"/>`;
const BOLT = (c, h, cls) => `<g class="${cls}"><path d="M54 -6 L40 30 H50 L38 66 L64 22 H53 L62 -6 Z" fill="${h}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/></g>`;
const ECHO = new Set(['phong', 'hoa', 'bang', 'doc', 'hai', 'phuong', 'thach', 'anh', 'cot', 'nguyet']);
// thêm hạt (bản sao lật ngang, lệch nhịp nhờ lớp fx-echo) để hiệu ứng dày, sống động hơn
function richer(key, fx) {
  if (!ECHO.has(key) || !fx.over) return fx;
  return { ...fx, over: fx.over + '<g class="fx-echo" transform="translate(100 0) scale(-1 1)">' + fx.over + '</g>' };
}
export function badgeFx(key, aura) { return richer(key, baseFx(key, aura)); }
function baseFx(key, aura) {
  const c = aura, h = shade(aura, 0.7), w = '#FFFFFF';
  switch (key) {
    case 'phong': return { sym: 'fx-sway', over: [26, 48, 70].map((y, i) => `<path class="fx-gust" d="M-10 ${y} C10 ${y - 6} 30 ${y + 6} 52 ${y}" stroke="${i === 1 ? w : h}" stroke-width="3" fill="none" stroke-linecap="round" style="animation-delay:${i * 0.45}s"/>`).join('') };
    case 'hoa': return { sym: 'fx-flicker', over: [[44, 30, 2.6, 0], [56, 26, 2, 0.6], [50, 34, 1.8, 1.1], [60, 32, 2.2, 1.6]].map(([x, y, r, d]) => SPARK('#FFD08A', x, y, r, 'fx-ember', d)).join('') };
    case 'bang': return { sym: 'fx-spin-slow', over: [[20, 10, 2.4, 0], [78, 0, 2, 1], [60, 6, 1.6, 2], [36, -2, 1.8, 2.8]].map(([x, y, r, d]) => SPARK(w, x, y, r, 'fx-snow', d)).join('') };
    case 'loi': return { sym: 'fx-zap', under: `<circle class="fx-flash" cx="50" cy="50" r="40" fill="${h}"/>`, over: BOLT(c, w, 'fx-strike') };
    case 'ho': return { sym: 'fx-fan' };
    case 'mieu': return { sym: 'fx-tap', over: [[18, 86, 0], [34, 94, 0.5], [12, 104, 1]].map(([x, y, d]) => `<g class="fx-print" style="animation-delay:${d}s"><ellipse cx="${x}" cy="${y}" rx="4" ry="3.4" fill="${h}"/>${[[-4, -5], [0, -7], [4, -5]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="1.6" fill="${h}"/>`).join('')}</g>`).join('') };
    case 'long': return { sym: 'fx-blink' };
    case 'anh': return { sym: 'fx-glare', halo: 'halo-fast', over: [[38, 26, 0], [58, 20, 1.2], [48, 30, 2.2]].map(([x, y, d]) => `<path class="fx-smoke" d="M${x} ${y} C${x - 4} ${y - 6} ${x + 4} ${y - 10} ${x} ${y - 16}" stroke="${shade(c, -0.3)}" stroke-width="3" fill="none" stroke-linecap="round" style="animation-delay:${d}s"/>`).join('') };
    case 'nguyet': return { sym: 'fx-sway-slow', over: [[82, 18, 0], [16, 30, 0.8], [86, 70, 1.6]].map(([x, y, d]) => `<path class="fx-twinkle" d="M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6} Z" fill="${w}" style="animation-delay:${d}s"/>`).join('') };
    case 'kim': return { sym: 'fx-spin', under: `<circle class="fx-pulse" cx="50" cy="50" r="30" fill="${c}"/>` };
    case 'moc': return { sym: 'fx-sway', over: `<path class="fx-leaf" d="M70 20 C78 22 80 30 74 34 C68 32 66 24 70 20 Z" fill="${h}"/>` };
    case 'co': return { sym: 'fx-spin' };
    case 'thep': return { sym: 'fx-ratchet', over: `<path class="fx-glint" d="M30 20 L44 20 L70 80 L56 80 Z" fill="${w}"/>` };
    case 'doc': return { sym: 'fx-wobble', over: [[46, 16, 2.6, 0], [54, 12, 2, 0.7], [50, 18, 1.6, 1.4], [44, 14, 1.8, 2]].map(([x, y, r, d]) => SPARK(h, x, y, r, 'fx-bubble', d)).join('') };
    case 'samset': return { sym: 'fx-rumble', under: `<circle class="fx-flash" cx="50" cy="56" r="42" fill="${h}"/>`, over: `<g class="fx-strike-down"><path d="M52 44 L42 66 H50 L44 92 L62 60 H53 L58 44 Z" fill="${w}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/></g><g class="fx-strike-down fx-late"><path d="M36 46 L30 60 H36 L32 76 L44 56 H38 L42 46 Z" fill="${w}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/></g>` };
    case 'hai': return { sym: 'fx-roll', over: [[70, 40, 2.4, 0], [76, 34, 1.8, 0.3], [64, 34, 1.6, 0.6]].map(([x, y, r, d]) => SPARK(w, x, y, r, 'fx-spray', d)).join('') };
    case 'cot': return { sym: 'fx-flicker', over: [[50, 30, 0], [44, 34, 1.4]].map(([x, y, d]) => `<path class="fx-wisp" d="M${x} ${y} C${x - 5} ${y - 6} ${x + 5} ${y - 10} ${x} ${y - 18}" stroke="${h}" stroke-width="2.6" fill="none" stroke-linecap="round" style="animation-delay:${d}s"/>`).join('') };
    case 'phuong': return { sym: 'fx-float', over: [[40, 80, 2.4, 0], [34, 72, 1.8, 0.5], [46, 88, 1.6, 1]].map(([x, y, r, d]) => SPARK('#FFD08A', x, y, r, 'fx-ember', d)).join('') };
    case 'sao': return { sym: 'fx-dash', over: `<path class="fx-streak" d="M-6 96 L40 52" stroke="${h}" stroke-width="4" stroke-linecap="round"/>` };
    case 'thach': return { sym: 'fx-lava', halo: 'halo-fast', over: [[30, 70, 3, 0], [72, 74, 2.4, 0.9]].map(([x, y, r, d]) => `<rect class="fx-rock" x="${x}" y="${y}" width="${r * 2}" height="${r * 2}" rx="1" fill="${shade(c, -0.3)}" style="animation-delay:${d}s"/>`).join('') };
    default: return { sym: '' };
  }
}
