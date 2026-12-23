// Nhân vật đại diện "Qung" làm mẫu động tác (Góc sức khỏe, bản 2.14 — thay Cáo Lua): cậu bé hoạt hình vẽ theo ảnh của
// tác giả phần mềm (tóc đen ngắn, mái lởm chởm rủ trán, áo thun tối màu có chấm xanh Cố Learn), cùng phong cách cute với
// nhân vật sân khấu (src/studio/cuteArt.js). Tách riêng đầu / tay / thân để CSS làm hoạt hình từng động tác (lớp .ex-<động tác>
// trên thẻ svg; tên lớp lua-* giữ nguyên từ bản trước). Hoạt hình nằm trong styles.css; máy bật "giảm chuyển động" thì đứng yên.
const O = '#26324A';
const SKIN = '#F6CFA8', HAIR = '#17181C', SHIRT = '#263244', JEANS = '#3B4A63';
const eye = (x, y, r = 5) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="${O}" stroke="none"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.42}" r="${r * 0.4}" fill="#fff" stroke="none"/><circle cx="${x - r * 0.38}" cy="${y + r * 0.45}" r="${r * 0.17}" fill="#fff" stroke="none"/>`;
const arm = (cls, d, hx, hy) => `<g class="lua-arm ${cls}"><path d="${d}" fill="none" stroke="${O}" stroke-width="11"/><path d="${d}" fill="none" stroke="${SHIRT}" stroke-width="7.5"/><circle cx="${hx}" cy="${hy}" r="5.4" fill="${SKIN}"/></g>`;

export function mascotFigure(ex = 'idle', { size = 150, label = '' } = {}) {
  return `<svg class="lua ex-${ex}" width="${size}" height="${Math.round(size * 140 / 120)}" viewBox="0 0 120 140" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} focusable="false">
<g stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <g class="lua-body">
    <rect x="48" y="114" width="10" height="17" rx="4" fill="${JEANS}"/><rect x="62" y="114" width="10" height="17" rx="4" fill="${JEANS}"/>
    <ellipse cx="52" cy="133" rx="8" ry="4" fill="#F8FAFC"/><ellipse cx="68" cy="133" rx="8" ry="4" fill="#F8FAFC"/>
    <path d="M42 98 Q42 88 52 87 L68 87 Q78 88 78 98 L78 116 Q60 121 42 116 Z" fill="${SHIRT}"/>
    <path d="M53 87 Q60 93 67 87" fill="none" stroke="#475569" stroke-width="2.4"/>
    <circle cx="68" cy="101" r="3.6" fill="#34D399" stroke-width="2"/>
  </g>
  ${arm('lua-arm-l', 'M45 92 Q37 102 35 113', 35, 115)}
  ${arm('lua-arm-r', 'M75 92 Q83 102 85 113', 85, 115)}
  <g class="lua-wrist-fx" fill="none" stroke="#34D399" stroke-width="2.2">
    <g class="lua-spin" style="transform-origin: 35px 115px"><path d="M27 115 A8 8 0 1 1 35 123"/><path d="M33 120 L35 123 L32 125"/></g>
    <g class="lua-spin" style="transform-origin: 85px 115px"><path d="M93 115 A8 8 0 1 0 85 123"/><path d="M87 120 L85 123 L88 125"/></g>
  </g>
  <g class="lua-head">
    <rect x="55" y="80" width="10" height="9" rx="3" fill="${SKIN}"/>
    <ellipse cx="33.5" cy="63" rx="5" ry="7" fill="${SKIN}"/><ellipse cx="86.5" cy="63" rx="5" ry="7" fill="${SKIN}"/>
    <ellipse cx="60" cy="60" rx="27" ry="26" fill="${SKIN}"/>
    <path d="M31 62 Q27 29 60 27 Q93 29 89 62 Q88 52 84 47 L79 50 L76 43 L69 48 L64 41 L57 47 L51 41 L45 47 L40 43 Q35 48 33 56 Z" fill="${HAIR}"/>
    <path d="M44 34 Q52 30 62 31" fill="none" stroke="#5B6474" stroke-width="2.4" opacity=".8"/>
    <path d="M42 53 Q47 50.5 53 52.5 M67 52.5 Q73 50.5 78 53" fill="none" stroke="${HAIR}" stroke-width="2.6"/>
    <g class="lua-eyes">${eye(48, 62)}${eye(72, 62)}</g>
    <path d="M59 69 Q60 71 61.5 69" fill="none" stroke="#C9926A" stroke-width="2"/>
    <path d="M53 74 Q60 80 67 74" fill="#FFFFFF" stroke-width="2.4"/>
    <ellipse cx="40" cy="71" rx="4.4" ry="2.6" fill="#FF8FAB" opacity=".7" stroke="none"/><ellipse cx="80" cy="71" rx="4.4" ry="2.6" fill="#FF8FAB" opacity=".7" stroke="none"/>
  </g>
</g>
</svg>`;
}

// vòng đếm ngược (SVG): set(frac, text) cập nhật phần còn lại (1 -> 0)
export const RING_R = 34;
export const RING_LEN = 2 * Math.PI * RING_R;
export function ringSvg(size = 96) {
  return `<svg class="hl-ring" width="${size}" height="${size}" viewBox="0 0 80 80" aria-hidden="true" focusable="false">
    <circle cx="40" cy="40" r="${RING_R}" fill="none" stroke="var(--border)" stroke-width="6"/>
    <circle class="hl-ring-arc" cx="40" cy="40" r="${RING_R}" fill="none" stroke="var(--brand)" stroke-width="6" stroke-linecap="round"
      stroke-dasharray="${RING_LEN.toFixed(1)}" stroke-dashoffset="0" transform="rotate(-90 40 40)"/>
  </svg>`;
}

// tranh nhỏ "nhìn ra xa" cho giờ nghỉ mắt: khung cửa sổ, đồi, cây xanh, mây
export function farViewSvg() {
  return `<svg class="hl-far" width="150" height="110" viewBox="0 0 150 110" aria-hidden="true" focusable="false">
    <g stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <rect x="6" y="6" width="138" height="98" rx="10" fill="#BFE8FF"/>
      <path d="M8 74 Q40 56 76 70 Q110 54 142 68 L142 102 L8 102 Z" fill="#8CE99A"/>
      <path d="M8 88 Q60 76 142 90 L142 102 L8 102 Z" fill="#51CF66"/>
      <circle cx="116" cy="28" r="10" fill="#FFE066"/>
      <path d="M30 32 Q30 24 38 24 Q42 16 50 20 Q58 18 58 26 Q64 28 60 34 L32 34 Q28 34 30 32 Z" fill="#fff"/>
      <rect x="96" y="60" width="5" height="14" fill="#8D5524" stroke-width="2"/><circle cx="98.5" cy="54" r="10" fill="#2F9E44"/>
      <path d="M75 6 L75 104 M6 55 L144 55" stroke-width="3" opacity=".5"/>
    </g>
  </svg>`;
}
