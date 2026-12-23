// Huy hiệu "Linh Mộc" cho màn đăng nhập (bản 2.7.1) — tự thiết kế, chủ đề mệnh Mộc, phong cách bùng nổ linh lực của phim tu tiên:
// trên nền trời đêm xanh rừng, một "cây linh lực" bùng lên từ các tầng cánh năng lượng tỏa như ngọn lửa (mép viền sáng, nét như vẽ cọ),
// lõi là thanh phi kiếm vẽ kiểu thủy mặc (nét mực tàu) trên cột sáng trắng như khoảng giấy trắng, lơ lửng trên đầu người tu tiên nhỏ (cũng vẽ kiểu thủy mặc, tay áo + dải lụa bay) đứng trước luồng sáng dưới gốc, mảnh tinh thể bay quanh, mây mù.
// Tông xanh lá: ngọc bích, xanh ngọc, xanh nõn. Dùng ở màn đăng nhập (100 px) và thanh trên cùng (40 px).
// p: tiền tố id gradient (mỗi chỗ dùng một tiền tố riêng để không trùng id trong trang).
export function mocEmblem(size = 100, p = 'lm') {
  const f1 = (v) => Math.round(v * 10) / 10;
  // cánh năng lượng: gốc (60, 96), hướng theo góc a (độ, 0 = thẳng lên), dài L, rộng w; g = gradient tô
  const petal = (a, L, w, g, op = 0.82) => {
    const P = (x, y) => `${f1(x * w)} ${f1(-y * L)}`;
    const d = `M0 0 C${P(-0.6, 0.3)} ${P(-0.95, 0.56)} ${P(-0.72, 0.82)} L${P(-0.5, 0.74)} C${P(-0.46, 0.86)} ${P(-0.3, 0.94)} ${P(-0.16, 1.06)}`
      + ` L${P(0, 0.88)} C${P(0.12, 0.97)} ${P(0.28, 1.0)} ${P(0.4, 1.02)} L${P(0.38, 0.84)} C${P(0.62, 0.8)} ${P(0.82, 0.66)} ${P(0.86, 0.5)} C${P(0.75, 0.3)} ${P(0.45, 0.14)} 0 0 Z`;
    const rim = `M${P(-0.72, 0.82)} L${P(-0.5, 0.74)} C${P(-0.46, 0.86)} ${P(-0.3, 0.94)} ${P(-0.16, 1.06)} L${P(0, 0.88)} C${P(0.12, 0.97)} ${P(0.28, 1.0)} ${P(0.4, 1.02)} L${P(0.38, 0.84)} C${P(0.62, 0.8)} ${P(0.82, 0.66)} ${P(0.86, 0.5)}`;
    const streak = `M${P(-0.12, 0.12)} C${P(-0.45, 0.4)} ${P(-0.5, 0.6)} ${P(-0.42, 0.84)} M${P(0.02, 0.1)} C${P(-0.1, 0.45)} ${P(-0.12, 0.7)} ${P(-0.12, 0.96)}`
      + ` M${P(0.12, 0.12)} C${P(0.3, 0.42)} ${P(0.3, 0.68)} ${P(0.3, 0.94)} M${P(0.2, 0.1)} C${P(0.55, 0.35)} ${P(0.65, 0.5)} ${P(0.66, 0.66)}`;
    return `<g transform="translate(60 98) rotate(${a})"><path d="${d}" fill="url(#${p}-${g})" opacity="${op}"/>
      <path d="${streak}" fill="none" stroke="#ECFDF5" stroke-width=".6" stroke-linecap="round" opacity=".5"/>
      <path d="${rim}" fill="none" stroke="#34D399" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity=".6" filter="url(#${p}-soft)"/>
      <path d="${rim}" fill="none" stroke="#F0FDF4" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  };
  const shard = (x, y, r, s, c = '#ECFDF5') => `<path d="M0 -3 L2.2 -0.4 L0.6 3 L-2 0.6 Z" transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${c}"/>`;
  const spark = (x, y, s = 1, c = '#FEF9C3') => `<path d="M${x} ${y - 4 * s} Q${x + 0.8 * s} ${y - 0.8 * s} ${x + 4 * s} ${y} Q${x + 0.8 * s} ${y + 0.8 * s} ${x} ${y + 4 * s} Q${x - 0.8 * s} ${y + 0.8 * s} ${x - 4 * s} ${y} Q${x - 0.8 * s} ${y - 0.8 * s} ${x} ${y - 4 * s} Z" fill="${c}"/>`;
  const svg = `<svg class="moc-emblem" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
<defs>
  <radialGradient id="${p}-halo"><stop offset="0" stop-color="#34D399" stop-opacity=".5"/><stop offset=".65" stop-color="#10B981" stop-opacity=".16"/><stop offset="1" stop-color="#10B981" stop-opacity="0"/></radialGradient>
  <radialGradient id="${p}-sky" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#0A4D3A"/><stop offset=".55" stop-color="#03281E"/><stop offset="1" stop-color="#010D08"/></radialGradient>
  <radialGradient id="${p}-burst" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset=".35" stop-color="#A7F3D0" stop-opacity=".6"/><stop offset="1" stop-color="#34D399" stop-opacity="0"/></radialGradient>
  <linearGradient id="${p}-jade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#065F46"/><stop offset=".45" stop-color="#10B981"/><stop offset="1" stop-color="#A7F3D0"/></linearGradient>
  <linearGradient id="${p}-teal" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#0F766E"/><stop offset=".5" stop-color="#2DD4BF"/><stop offset="1" stop-color="#CCFBF1"/></linearGradient>
  <linearGradient id="${p}-lime" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#166534"/><stop offset=".5" stop-color="#4ADE80"/><stop offset="1" stop-color="#ECFCCB"/></linearGradient>
  <linearGradient id="${p}-deep" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#022C22"/><stop offset=".55" stop-color="#047857"/><stop offset="1" stop-color="#6EE7B7"/></linearGradient>
  <linearGradient id="${p}-blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#ECFDF5"/><stop offset="1" stop-color="#86EFAC"/></linearGradient>
  <linearGradient id="${p}-core" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".35" stop-color="#FEF3C7"/><stop offset=".75" stop-color="#FBBF24"/><stop offset="1" stop-color="#D97706"/></linearGradient>
  <filter id="${p}-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="${p}-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter>
  <linearGradient id="${p}-inkv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E3A30" stop-opacity=".55"/><stop offset=".35" stop-color="#0F2A21" stop-opacity=".85"/><stop offset="1" stop-color="#08130F"/></linearGradient>
  <linearGradient id="${p}-inkf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#08130F"/><stop offset=".7" stop-color="#0F2A21"/><stop offset="1" stop-color="#1E3A30" stop-opacity=".7"/></linearGradient>
  <filter id="${p}-ink" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale=".9" xChannelSelector="R" yChannelSelector="G"/></filter>
  <filter id="${p}-bleed" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.3"/></filter>
  <clipPath id="${p}-disc"><circle cx="60" cy="60" r="50"/></clipPath>
</defs>
<circle cx="60" cy="60" r="60" fill="url(#${p}-halo)"/>
<circle cx="60" cy="60" r="50" fill="url(#${p}-sky)"/>
<g clip-path="url(#${p}-disc)">
  <path d="M60 100 C30 90 12 70 4 40 M60 100 C90 90 108 70 116 40 M60 100 C40 80 34 50 40 18 M60 100 C80 80 86 50 80 18" fill="none" stroke="#10B981" stroke-width="7" stroke-linecap="round" opacity=".25"/>
  <path d="M60 96 C44 70 30 52 14 40 M60 96 C76 70 90 52 106 40 M60 96 C52 64 48 40 50 14 M60 96 C68 64 72 40 70 14 M60 96 C38 82 22 74 6 72 M60 96 C82 82 98 74 114 72" fill="none" stroke="#A7F3D0" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
  <circle cx="60" cy="80" r="46" fill="url(#${p}-burst)" opacity=".7"/>
  ${petal(-70, 50, 28, 'deep', 0.8)}${petal(70, 50, 28, 'deep', 0.8)}${petal(-46, 58, 28, 'deep', 0.85)}${petal(46, 58, 28, 'deep', 0.85)}${petal(-22, 64, 26, 'teal', 0.8)}${petal(22, 64, 26, 'jade', 0.8)}
  ${petal(-58, 38, 22, 'teal', 0.8)}${petal(58, 38, 22, 'jade', 0.8)}${petal(-32, 46, 22, 'jade', 0.82)}${petal(32, 46, 22, 'lime', 0.82)}
  <path d="M60 -2 C72 24 74 62 78 98 L42 98 C46 62 48 24 60 -2 Z" fill="#F0FDF4" opacity=".7" filter="url(#${p}-blur)"/>
  <path d="M60 4 C64 24 65 60 66 96 L54 96 C55 60 56 24 60 4 Z" fill="#FFFFFF" opacity=".55" filter="url(#${p}-blur)"/>
  <g filter="url(#${p}-ink)">
    <path d="M60 4 C61.9 12 63 30 62.8 53 L57.2 53 C57 30 58.1 12 60 4 Z" fill="#08130F" opacity=".35" filter="url(#${p}-bleed)"/>
    <path d="M60 3 C62.6 12 64 30 63.6 53 L56.4 53 C56 30 57.4 12 60 3 Z" fill="#1E3A30" opacity=".38"/>
    <path d="M60 5 C61.5 13 62.2 30 62 53 L58 53 C57.8 30 58.5 13 60 5 Z" fill="url(#${p}-inkv)"/>
    <path d="M60.6 12 C61.2 24 61.3 38 61 52" stroke="#08130F" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M48 53.6 C50 55.6 54 55.6 60 54.4 C66 53.2 69.5 52.4 72.4 54.4 C70.6 54.6 69.6 56.6 66 57.4 C63 58 61.6 58.2 60 58.4 C56 58.8 50.6 57.8 48 53.6 Z" fill="#08130F"/><path d="M51 55.6 C55 56.6 58 56 60 55.8" stroke="#F0FDF4" stroke-width=".45" opacity=".6"/>
    <path d="M58.6 57.4 L61.4 57.4 L61.1 66 L58.9 66 Z" fill="#08130F"/><circle cx="60" cy="67.6" r="1.8" fill="#08130F"/>
    <path d="M60 69.2 C62.4 70.6 61.6 72.6 64.6 73.6 C63 74.2 61.4 73.4 60.6 72.2" fill="#08130F" opacity=".75"/>
    <circle cx="63.6" cy="11" r=".7" fill="#08130F"/><circle cx="55.8" cy="19" r=".9" fill="#08130F" opacity=".8"/><circle cx="65" cy="27" r=".55" fill="#08130F"/><circle cx="54.6" cy="40" r=".6" fill="#08130F" opacity=".7"/><circle cx="72" cy="52" r=".7" fill="#08130F" opacity=".8"/>
  </g>
  <path d="M59.1 14 C58.8 26 58.7 40 58.8 51" stroke="#F0FDF4" stroke-width=".7" stroke-linecap="round" opacity=".75"/>
  ${petal(-44, 28, 17, 'lime', 0.88)}${petal(44, 28, 17, 'teal', 0.88)}
  <path d="M60 96 L14 66 M60 96 L106 66 M60 96 L30 46 M60 96 L90 46 M60 96 L46 30 M60 96 L74 30" stroke="#ECFDF5" stroke-width="1.8" stroke-linecap="round" opacity=".5" filter="url(#${p}-soft)"/>
  <ellipse cx="60" cy="90" rx="36" ry="13" fill="#ECFDF5" opacity=".8" filter="url(#${p}-blur)"/><ellipse cx="60" cy="92" rx="18" ry="6" fill="#FFFFFF" opacity=".95"/>
  <path d="M6 100 Q22 88 36 96 Q48 86 60 94 Q72 86 84 96 Q98 88 114 100 L114 112 L6 112 Z" fill="#D1FAE5" opacity=".85"/>
  <path d="M14 101 Q26 94 36 99 M50 96 Q60 90 70 96 M84 99 Q96 93 106 101" fill="none" stroke="#FFFFFF" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M6 106 Q30 98 60 104 Q90 98 114 106 L114 120 L6 120 Z" fill="#6EE7B7" opacity=".55"/>
  <ellipse cx="60" cy="98.5" rx="13" ry="2.2" fill="#08130F" opacity=".28" filter="url(#${p}-bleed)"/>
  <g transform="translate(60 96) scale(1.12)" filter="url(#${p}-ink)">
    <path d="M-1.6 -17.5 C-3.2 -17.5 -3.6 -15 -3 -13.6 C-3.6 -13 -4.4 -11 -4.6 -8.5 L-6.2 -2 C-8 -0.6 -11 0.4 -13 0.2 C-10.5 1.4 -7 1.6 -4.2 0.6 L-3.4 3 L-1.4 3 L-0.6 0.6 L0.8 0.6 L1.6 3 L3.6 3 L3.8 0.4 C6 0.8 8.6 0.2 10.4 -1.4 C8 -0.8 5.8 -1.2 4.6 -2.4 L4.2 -8.5 C4 -11 3.2 -13 2.6 -13.6 C3.2 -15 2.4 -17.5 0.6 -17.5 Z" fill="#08130F" opacity=".35" transform="scale(1.08)" filter="url(#${p}-bleed)"/>
    <path d="M-1.6 -17.5 C-3.2 -17.5 -3.6 -15 -3 -13.6 C-3.6 -13 -4.4 -11 -4.6 -8.5 L-6.2 -2 C-8 -0.6 -11 0.4 -13 0.2 C-10.5 1.4 -7 1.6 -4.2 0.6 L-3.4 3 L-1.4 3 L-0.6 0.6 L0.8 0.6 L1.6 3 L3.6 3 L3.8 0.4 C6 0.8 8.6 0.2 10.4 -1.4 C8 -0.8 5.8 -1.2 4.6 -2.4 L4.2 -8.5 C4 -11 3.2 -13 2.6 -13.6 C3.2 -15 2.4 -17.5 0.6 -17.5 Z" fill="url(#${p}-inkf)"/>
    <circle cx="-0.5" cy="-18.8" r="1.8" fill="#08130F"/><path d="M-3.4 -19.8 L2.6 -18.1" stroke="#08130F" stroke-width=".7" stroke-linecap="round"/>
    <path d="M-4.4 -9.4 C-6.6 -6.4 -8.8 -3.8 -11.8 -2.6 C-8.8 -4.4 -6.8 -6.2 -4.8 -6.4 Z M4 -9.4 C6.2 -6.6 8.4 -4.2 11.4 -3 C8.4 -4.6 6.4 -6.4 4.4 -6.6 Z" fill="#08130F"/>
    <path d="M-2.6 -12 C-7.4 -10.6 -10.4 -6 -16.4 -4.4 C-11 -7.4 -7.6 -9.6 -2.8 -10.6 Z" fill="#08130F" opacity=".6"/>
    <path d="M2.4 -11.6 C7 -10.4 10.2 -6.4 15.6 -5.2 C10.6 -7.6 7.4 -9.4 2.6 -10.2 Z" fill="#08130F" opacity=".5"/>
    <path d="M-3 -13.6 C-3.6 -11 -4 -9 -4.6 -8.5" fill="none" stroke="#F0FDF4" stroke-width=".45" opacity=".85"/>
  </g>
  <circle cx="44" cy="92" r=".7" fill="#08130F" opacity=".6"/><circle cx="77" cy="93" r=".6" fill="#08130F" opacity=".55"/><circle cx="71" cy="80" r=".5" fill="#08130F" opacity=".5"/>
  ${shard(30, 30, 20, 1.3)}${shard(52, 6, -20, 0.8, '#FDE68A')}${shard(14, 74, 30, 0.9, '#D1FAE5')}${shard(106, 76, -40, 0.8, '#ECFDF5')}${shard(88, 26, -30, 1.1)}${shard(44, 16, 40, 0.9, '#D9F99D')}${shard(78, 12, 10, 0.8)}${shard(22, 52, -15, 0.9, '#A7F3D0')}${shard(98, 50, 30, 1)}
  ${spark(40, 40, 0.7)}${spark(82, 40, 0.8, '#ECFDF5')}
</g>
<circle cx="60" cy="60" r="50" fill="none" stroke="#6EE7B7" stroke-width="1.4" opacity=".7"/>
<circle cx="60" cy="60" r="53" fill="none" stroke="#34D399" stroke-width=".8" opacity=".35"/>
${shard(10, 30, 25, 1.1, '#A7F3D0')}${shard(112, 22, -20, 1, '#D1FAE5')}${shard(104, 92, 40, 0.9, '#A7F3D0')}${spark(16, 14, 0.9)}${spark(108, 70, 0.7, '#D9F99D')}
</svg>`;
  // cỡ nhỏ (thanh trên cùng 40 px): bỏ bộ lọc mực (nét xơ cọ không nhìn thấy ở cỡ này) cho nhẹ máy
  return size < 60 ? svg.replace(/ filter="url\(#[^"]+-(?:ink|bleed)\)"/g, '') : svg;
}
