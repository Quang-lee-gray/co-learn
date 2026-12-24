// Phụ kiện gắn lên logo theo dịp lễ / thời tiết (bản 2.21.0-beta.19). Vẽ trên một lớp SVG riêng phủ lên logo (toạ độ 120×120
// giống mocEmblem, đĩa tâm (60, 60) bán kính 50), nên logo gốc không đổi; hết dịp thì lớp này tự biến mất. Tất cả là hình tự vẽ.

const f = (v) => Math.round(v * 10) / 10;
// ngôi sao 5 cánh: tâm (cx, cy), bán kính ngoài R, trong r, xoay a độ
export function starPath(cx, cy, R, r = R * 0.4, a = 0) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = ((a - 90 + i * 36) * Math.PI) / 180;
    const rad = i % 2 ? r : R;
    pts.push(`${f(cx + rad * Math.cos(ang))} ${f(cy + rad * Math.sin(ang))}`);
  }
  return 'M' + pts.join(' L') + ' Z';
}
const flower = (cx, cy, r, petal, core = '#FDE047', n = 5) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    s += `<ellipse cx="${cx}" cy="${f(cy - r)}" rx="${f(r * 0.62)}" ry="${f(r)}" fill="${petal}" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${f(r * 0.45)}" fill="${core}"/>`;
};
const balloon = (cx, cy, r, c) => `<path d="M${cx} ${f(cy + r)} C${f(cx - 2)} ${f(cy + r + 8)} ${f(cx + 3)} ${f(cy + r + 14)} ${f(cx - 1)} ${f(cy + r + 22)}" stroke="#64748B" stroke-width="1.2" fill="none"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${f(r * 0.86)}" ry="${r}" fill="${c}"/><path d="M${f(cx - 2.5)} ${f(cy + r + 3)} L${cx} ${f(cy + r - 1)} L${f(cx + 2.5)} ${f(cy + r + 3)} Z" fill="${c}"/>
  <ellipse cx="${f(cx - r * 0.32)}" cy="${f(cy - r * 0.38)}" rx="${f(r * 0.2)}" ry="${f(r * 0.32)}" fill="#fff" opacity=".55" transform="rotate(-20 ${f(cx - r * 0.32)} ${f(cy - r * 0.38)})"/>`;
const burst = (cx, cy, r, c) => {
  let s = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * 36 * Math.PI) / 180;
    s += `<path d="M${f(cx + Math.cos(a) * r * 0.35)} ${f(cy + Math.sin(a) * r * 0.35)} L${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="2.4" fill="#fff"/>`;
};
const cloud = (x, y, s, c = '#F8FAFC', edge = '#94A3B8') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14 6 C-22 6 -22 -6 -13 -6 C-12 -14 0 -16 4 -9 C10 -14 20 -9 17 -1 C24 0 23 10 15 10 L-12 10 C-15 10 -16 8 -14 6 Z" fill="${c}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/></g>`;

const DECO = {
  // mũ Noel nghiêng trên đỉnh logo + bông tuyết
  santa: () => `<path d="M30 30 C40 6 74 -2 96 12 C104 18 108 26 110 36 L100 38 C94 26 84 20 72 20 C56 20 44 28 38 38 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M44 22 C58 12 80 10 96 14" stroke="#FCA5A5" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>
    <rect x="22" y="28" width="52" height="13" rx="6.5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.4" transform="rotate(-14 48 34)"/>
    <circle cx="108" cy="40" r="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.4"/>
    <path d="${starPath(16, 96, 5, 2)}" fill="#E0F2FE"/><path d="${starPath(106, 100, 4, 1.6)}" fill="#E0F2FE"/>`,
  // cành mai / đào + phong bao lì xì
  blossom: () => `<path d="M2 26 C20 20 34 22 48 8" stroke="#7C2D12" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M22 22 C24 14 30 10 34 4" stroke="#7C2D12" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${flower(12, 22, 6, '#FACC15', '#B45309')}${flower(32, 8, 5, '#F9A8D4', '#BE185D')}${flower(46, 10, 5.5, '#FACC15', '#B45309')}${flower(26, 22, 4, '#F9A8D4', '#BE185D')}
    <g transform="rotate(12 100 96)"><rect x="88" y="80" width="24" height="32" rx="3" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.4"/>
    <path d="M88 86 L100 95 L112 86" fill="none" stroke="#FBBF24" stroke-width="1.6"/><circle cx="100" cy="102" r="4.5" fill="#FBBF24"/></g>`,
  firework: () => `${burst(16, 18, 14, '#F472B6')}${burst(104, 16, 12, '#FBBF24')}${burst(108, 98, 10, '#60A5FA')}${burst(12, 100, 9, '#A78BFA')}`,
  // lá cờ đỏ sao vàng nhỏ (5 cánh, đúng tỉ lệ 2:3) cắm bên phải logo
  flag: () => `<path d="M96 8 L96 70" stroke="#78350F" stroke-width="2.4" stroke-linecap="round"/><circle cx="96" cy="7" r="2.4" fill="#FBBF24"/>
    <path d="M97 10 C104 8 110 12 118 10 L118 34 C110 36 104 32 97 34 Z" fill="#DA251D"/>
    <path d="${starPath(107.5, 22, 6, 2.4)}" fill="#FFCD00"/>`,
  balloons: () => `${balloon(14, 24, 10, '#F472B6')}${balloon(104, 20, 11, '#38BDF8')}${balloon(112, 50, 8, '#FBBF24')}`,
  flowers: () => `${flower(14, 18, 8, '#F472B6')}${flower(104, 16, 7, '#FB7185')}${flower(108, 102, 6, '#F9A8D4')}${flower(12, 102, 6, '#FDA4AF')}
    <path d="M20 26 L28 36 M100 24 L94 32" stroke="#16A34A" stroke-width="2" stroke-linecap="round"/>`,
  fruit: () => `<circle cx="16" cy="102" r="9" fill="#F97316"/><path d="M16 93 C18 88 22 86 26 88" stroke="#15803D" stroke-width="2" fill="none"/>
    <circle cx="104" cy="104" r="6" fill="#DC2626"/><circle cx="112" cy="98" r="6" fill="#B91C1C"/><path d="M108 92 L106 86 M108 92 L112 86" stroke="#15803D" stroke-width="1.6"/>`,
  // đèn ông sao Trung Thu treo trên que
  lantern: () => `<path d="M118 0 C110 6 102 10 96 14" stroke="#92400E" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M96 14 L96 20" stroke="#92400E" stroke-width="1.2"/>
    <path d="${starPath(96, 34, 15, 7)}" fill="#EF4444" stroke="#991B1B" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="${starPath(96, 34, 6, 2.6)}" fill="#FDE68A" opacity=".9"/>
    <path d="M92 48 L90 58 M96 49 L96 60 M100 48 L102 58" stroke="#FBBF24" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="16" cy="18" r="9" fill="#FEF3C7" stroke="#FCD34D" stroke-width="1.2"/>`,
  book: () => `<g transform="rotate(-10 104 100)"><path d="M90 92 L104 96 L118 92 L118 112 L104 116 L90 112 Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M104 96 L104 116" stroke="#BFDBFE" stroke-width="1.4"/><path d="M93 98 L101 100 M93 103 L101 105 M107 100 L115 98 M107 105 L115 103" stroke="#DBEAFE" stroke-width="1"/></g>
    ${flower(16, 16, 7, '#F472B6')}`,
  // vòng hoa văn trống đồng quanh logo
  drum: () => {
    let s = '<circle cx="60" cy="60" r="57" fill="none" stroke="#B45309" stroke-width="2.4" stroke-dasharray="3 3" opacity=".8"/>';
    for (let i = 0; i < 14; i++) {
      const a = (i * 360) / 14;
      s += `<path d="M60 1 L63 6 L57 6 Z" fill="#D97706" transform="rotate(${a} 60 60)"/>`;
    }
    return s;
  },
  pumpkin: () => `<g transform="translate(102 102)"><ellipse rx="13" ry="10" fill="#F97316" stroke="#9A3412" stroke-width="1.4"/><path d="M-4 -9 C-6 -2 -6 4 -4 9 M4 -9 C6 -2 6 4 4 9" stroke="#C2410C" stroke-width="1.2" fill="none"/>
    <path d="M0 -10 L1 -15" stroke="#15803D" stroke-width="2.4" stroke-linecap="round"/><path d="M-6 -2 L-3 -4 L-3 0 Z M6 -2 L3 -4 L3 0 Z M-5 4 L5 4 L0 7 Z" fill="#422006"/></g>
    <path d="M8 18 C12 12 16 12 18 16 C20 12 24 12 28 18 C24 16 20 20 18 22 C16 20 12 16 8 18 Z" fill="#334155"/>`,
  // thời tiết (ngày thường)
  sun: () => `<g transform="translate(104 16)">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0 -15 L0 -11" stroke="#F59E0B" stroke-width="2.4" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}<circle r="8" fill="#FBBF24" stroke="#D97706" stroke-width="1.2"/></g>`,
  moon: () => `<path d="M110 8 A12 12 0 1 0 116 28 A9 9 0 1 1 110 8 Z" fill="#FDE68A" stroke="#D97706" stroke-width="1"/>`,
  partly: () => `${DECO.sun()}${cloud(100, 24, 0.7)}`,
  cloud: () => cloud(102, 18, 0.8),
  fog: () => `<path d="M88 14 L116 14 M92 20 L118 20 M88 26 L112 26" stroke="#94A3B8" stroke-width="2.4" stroke-linecap="round"/>`,
  rain: () => `${cloud(102, 16, 0.8, '#E2E8F0', '#64748B')}<path d="M94 30 L91 37 M102 30 L99 37 M110 30 L107 37" stroke="#3B82F6" stroke-width="2" stroke-linecap="round"/>`,
  storm: () => `${cloud(102, 16, 0.8, '#CBD5E1', '#475569')}<path d="M103 26 L97 36 L102 36 L98 44 L108 32 L103 32 L106 26 Z" fill="#FACC15" stroke="#A16207" stroke-width=".8"/>`,
  snow: () => `${cloud(102, 16, 0.8)}<path d="${starPath(96, 34, 3, 1.4)}" fill="#BAE6FD"/><path d="${starPath(108, 36, 3, 1.4)}" fill="#BAE6FD"/>`,
  // khăn len quàng dưới logo khi trời rét
  scarf: () => `<path d="M24 96 C40 108 80 108 96 96 L98 104 C80 116 40 116 22 104 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.2"/>
    <path d="M84 104 L90 120 L98 118 L94 102 Z" fill="#B91C1C" stroke="#7F1D1D" stroke-width="1.2"/><path d="M34 102 L34 110 M48 106 L48 113 M62 107 L62 114 M76 106 L76 113" stroke="#FCA5A5" stroke-width="1.4"/>`,
};
export const DECO_IDS = Object.keys(DECO);

export function decoSvg(id) {
  const fn = DECO[id];
  if (!fn) return '';
  return `<svg class="logo-deco-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${fn()}</svg>`;
}

// gắn / thay / gỡ lớp phụ kiện trên một khung logo (.brand-logo, .auth-emblem)
export function applyLogoDeco(host, id) {
  if (!host) return;
  let layer = host.querySelector(':scope > .logo-deco');
  if (!id || !DECO[id]) { if (layer) layer.remove(); host.removeAttribute('data-deco'); return; }
  if (layer && layer.dataset.id === id) return;
  if (!layer) { layer = document.createElement('span'); layer.className = 'logo-deco'; host.appendChild(layer); }
  layer.dataset.id = id;
  layer.innerHTML = decoSvg(id);
  host.dataset.deco = id;
  layer.classList.remove('pop'); void layer.offsetWidth; layer.classList.add('pop');
}
