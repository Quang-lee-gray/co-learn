// Phong cách "huyền ảo – tối" 2D (tự thiết kế cho RoboNhí): chân dung cận mặt trên nền tối, mặt nạ kim loại chạm khắc,
// một mắt rực sáng có lửa năng lượng bốc ra, ánh sáng chiếu nghiêng, tóc tối có viền sáng màu. Mỗi nhân vật một mặt nạ riêng.
// Khung 100 × 100. o: { aura, metal ('silver' | 'gold' | 'jade' | 'iron' | 'rose'), mask, hair, skin, female, flame: 'L' | 'R', mouthCover }
// pha sáng (amt > 0, về phía trắng) / pha tối (amt < 0) một màu #RRGGBB
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  r = f(r); g = f(g); b = f(b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase();
}

const METAL = {
  silver: ['#F4F6FA', '#A7AFBD', '#3A4150', '#0F1218'],
  gold: ['#FFF3C4', '#E2B74A', '#7A5512', '#2A1A04'],
  jade: ['#DDFBF1', '#5FC9A8', '#1D5A4C', '#06201A'],
  iron: ['#C9CED8', '#5E6574', '#222733', '#08090D'],
  rose: ['#FFE4EE', '#E79AB8', '#7A2E4E', '#2A0A18'],
};

// nửa phải của mặt nạ: từ đỉnh giữa (x = 50) đi vòng xuống điểm giữa phía dưới
const MASKS = {
  wing: [[50, 24], [57, 30], [70, 27], [91, 20], [84, 33], [93, 40], [76, 47], [70, 57], [60, 55], [54, 61], [50, 66]],
  demon: [[50, 25], [56, 30], [65, 28], [72, 9], [77, 30], [89, 36], [80, 47], [70, 56], [58, 56], [50, 64]],
  fox: [[50, 27], [58, 30], [69, 14], [75, 32], [88, 40], [77, 50], [66, 58], [56, 58], [50, 71]],
  cat: [[50, 28], [58, 30], [71, 17], [75, 32], [86, 40], [75, 50], [62, 56], [50, 58]],
  dragon: [[50, 21], [56, 30], [63, 22], [72, 15], [78, 28], [92, 29], [84, 40], [90, 48], [74, 52], [64, 58], [56, 58], [50, 65]],
  moon: [[50, 30], [60, 31], [76, 29], [88, 22], [85, 38], [74, 52], [60, 56], [50, 58]],
  crown: [[50, 14], [54, 26], [60, 19], [64, 30], [75, 27], [86, 36], [79, 48], [66, 56], [56, 56], [50, 61]],
  bolt: [[50, 25], [56, 32], [64, 25], [67, 34], [78, 27], [83, 38], [95, 35], [82, 46], [72, 54], [60, 56], [56, 63], [50, 60]],
  leaf: [[50, 27], [60, 30], [75, 25], [91, 29], [81, 41], [88, 50], [70, 54], [58, 58], [50, 62]],
  visor: [[50, 33], [87, 32], [90, 39], [85, 50], [62, 52], [50, 51]],
  band: [[50, 34], [82, 32], [86, 42], [77, 50], [50, 50]],
};
const mirror = (pts) => pts.map(([x, y]) => [100 - x, y]);
const pathOf = (half) => {
  const left = mirror(half.slice(1, -1)).reverse();
  return 'M' + [...half, ...left].map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';
};

function defs(id, o) {
  const m = METAL[o.metal] || METAL.silver;
  const skin = o.skin || '#E9C9B6';
  return `<defs>
    <radialGradient id="${id}bg" cx="${o.flame === 'R' ? '.72' : '.28'}" cy=".42" r=".75"><stop offset="0" stop-color="${shade(o.aura, -0.35)}"/><stop offset=".45" stop-color="${shade(o.aura, -0.8)}"/><stop offset="1" stop-color="#030305"/></radialGradient>
    <linearGradient id="${id}sk" x1="${o.flame === 'R' ? '1' : '0'}" y1="0" x2="${o.flame === 'R' ? '0' : '1'}" y2=".3"><stop offset="0" stop-color="${shade(skin, 0.12)}"/><stop offset=".5" stop-color="${shade(skin, -0.22)}"/><stop offset="1" stop-color="${shade(skin, -0.72)}"/></linearGradient>
    <linearGradient id="${id}mt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".35" stop-color="${m[1]}"/><stop offset=".75" stop-color="${m[2]}"/><stop offset="1" stop-color="${m[3]}"/></linearGradient>
    <linearGradient id="${id}fl" x1="${o.flame === 'R' ? '0' : '1'}" y1="0" x2="${o.flame === 'R' ? '1' : '0'}" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset=".25" stop-color="${shade(o.aura, 0.35)}" stop-opacity=".9"/><stop offset="1" stop-color="${o.aura}" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}gl"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".3" stop-color="${shade(o.aura, 0.3)}"/><stop offset="1" stop-color="${o.aura}" stop-opacity="0"/></radialGradient>
    <filter id="${id}bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="${id}bs" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1"/></filter>
    <linearGradient id="${id}hr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(o.hair, 0.12)}"/><stop offset="1" stop-color="${shade(o.hair, -0.6)}"/></linearGradient>
  </defs>`;
}

function background(id, o) {
  let s = `<rect width="100" height="100" fill="url(#${id}bg)"/>`;
  // nét mực mờ phía sau (không phải chữ)
  s += `<path d="M${o.flame === 'R' ? '6 88 C18 70 22 52 14 30' : '94 88 C82 70 78 52 86 30'}" fill="none" stroke="${shade(o.aura, -0.4)}" stroke-width="5" stroke-linecap="round" opacity=".35"/>`;
  // tàn lửa bay
  const ember = [[12, 20, 1.1, .9], [20, 70, .8, .7], [86, 14, .9, .8], [90, 64, 1.2, .6], [8, 52, .7, .7], [78, 86, .8, .5], [30, 8, .6, .7], [68, 6, .7, .6]];
  s += ember.map(([x, y, r, a]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${shade(o.aura, 0.5)}" opacity="${a}"/>`).join('');
  return s;
}

const jawOf = (o) => (o.female
    ? 'M22 30 C22 16 35 9 50 9 C65 9 78 16 78 30 L78 56 C78 72 70 85 61 92 C57 95.5 53.5 97 50 97 C46.5 97 43 95.5 39 92 C30 85 22 72 22 56 Z'
    : 'M20 30 C20 16 34 8 50 8 C66 8 80 16 80 30 L80 55 C80 71 73 84 63 92 C58 96 54 98 50 98 C46 98 42 96 37 92 C27 84 20 71 20 55 Z');
function face(id, o) {
  const jaw = jawOf(o);
  const rimX = o.flame === 'R' ? 'M78 40 C80 58 76 76 64 90' : 'M22 40 C20 58 24 76 36 90';
  let s = `<path d="${jaw}" fill="url(#${id}sk)"/>`;
  s += `<path d="${rimX}" fill="none" stroke="${shade(o.aura, 0.3)}" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>`;
  // bóng dưới mặt nạ, sống mũi, cánh mũi, môi
  const dk = o.flame === 'R' ? 'M34 60 C30 70 34 82 42 90 L36 92 C26 84 20 70 20 56 Z' : 'M66 60 C70 70 66 82 58 90 L64 92 C74 84 80 70 80 56 Z';
  const lt = o.flame === 'R' ? 'M70 62 C72 68 71 74 68 79' : 'M30 62 C28 68 29 74 32 79';
  s += `<path d="${dk}" fill="#000" opacity=".28"/><path d="${lt}" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity=".18"/>`;
  s += `<path d="M52 56 C53.5 62 55 66 54.5 70 C53 72.5 50 72.8 47.5 71.6" fill="none" stroke="${shade(o.skin || '#E9C9B6', -0.7)}" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`;
  s += `<path d="M45 71 Q46.5 72.6 48 71.6 M52 71.6 Q53.5 72.6 55 71" fill="none" stroke="#000" stroke-width="1" opacity=".45"/>`;
  if (!o.mouthCover) {
    const lip = o.female ? shade('#B5525F', -0.1) : '#6B3B3B';
    s += `<path d="M41 81 Q46 79.4 50 80.4 Q54 79.4 59 81 Q54 82.6 50 82.2 Q46 82.6 41 81 Z" fill="${lip}" opacity=".9"/>
      <path d="M43.5 83.4 Q50 87 56.5 83.4" fill="none" stroke="${shade(lip, 0.35)}" stroke-width="1" opacity=".5"/>`;
  } else {
    // khăn / mặt nạ che nửa dưới
    s += `<path d="M20 60 Q50 54 80 60 L80 74 C78 84 66 94 50 98 C34 94 22 84 20 74 Z" fill="#141826"/>
      <path d="M24 64 Q50 58 76 64 M28 72 Q50 67 72 72" fill="none" stroke="#2B3250" stroke-width="1"/>
      <path d="M20 60 Q50 54 80 60" fill="none" stroke="${shade(o.aura, 0.2)}" stroke-width=".9" opacity=".7"/>`;
  }
  return s;
}

function mask(id, o) {
  const half = MASKS[o.mask] || MASKS.wing;
  const d = pathOf(half);
  const m = METAL[o.metal] || METAL.silver;
  // lỗ mắt (góc ngoài xếch lên)
  const holeR = 'M55.5 45.5 Q63 39.6 74 40.6 Q68 48.4 57 47.6 Z';
  const holeL = 'M44.5 45.5 Q37 39.6 26 40.6 Q32 48.4 43 47.6 Z';
  // hoa văn chạm khắc: đường giữa, vòng xoắn quanh mắt, gân cánh
  const top = half[0][1], bottom = half[half.length - 1][1];
  const fil = `M50 ${top + 3} L50 ${bottom - 4} M50 ${top + 8} C56 ${top + 12} 60 36 72 33 M50 ${top + 8} C44 ${top + 12} 40 36 28 33
    M53 52 C58 56 66 54 72 49 M47 52 C42 56 34 54 28 49 M60 37 C66 35 76 34 84 31 M40 37 C34 35 24 34 16 31`;
  const gem = o.mask === 'visor' || o.mask === 'band' ? '' : `<path d="M50 ${top + 5} L52.6 ${top + 9} L50 ${top + 13} L47.4 ${top + 9} Z" fill="${o.aura}" stroke="${m[0]}" stroke-width=".5"/><circle cx="50" cy="${top + 9}" r="4" fill="${o.aura}" opacity=".35"/>`;
  return `<path d="${d}" fill="#000" opacity=".45" transform="translate(0 3.2)" filter="url(#${id}bs)"/>
    <path d="${d}" fill="url(#${id}mt)" stroke="${m[3]}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="${fil}" fill="none" stroke="${m[3]}" stroke-width=".85" stroke-linecap="round" opacity=".75"/>
    <path d="${fil}" fill="none" stroke="${m[0]}" stroke-width=".4" stroke-linecap="round" opacity=".6" transform="translate(-.4 -.4)"/>
    <path d="${d}" fill="none" stroke="${m[0]}" stroke-width=".5" opacity=".7" transform="translate(-.3 -.5) scale(1)"/>
    <path d="${holeR}" fill="#05050A"/><path d="${holeL}" fill="#05050A"/>${gem}`;
}

// mắt rực sáng sau lỗ mặt nạ + lửa bốc ra ở một mắt
function eyes(id, o) {
  const eye = (cx, strong) => `<circle cx="${cx}" cy="44.4" r="${strong ? 11 : 6.5}" fill="url(#${id}gl)" opacity="${strong ? 1 : .85}" filter="url(#${id}bs)"/>
    <ellipse cx="${cx}" cy="44.4" rx="2.6" ry="2.1" fill="${shade(o.aura, 0.45)}"/><ellipse cx="${cx}" cy="44.4" rx="1.1" ry="1.5" fill="#FFFFFF"/>`;
  const right = o.flame === 'R';
  let s = eye(35.5, !right) + eye(64.5, right);
  // lửa: các lưỡi lửa kéo dài ra phía ngoài mặt
  const k = right ? 1 : -1;
  const X = (x) => (right ? 64.5 + x : 35.5 - x);
  const tongues = [
    [`M${X(1)} 42 C${X(14)} 33 ${X(28)} 38 ${X(52)} 26 C${X(36)} 42 ${X(20)} 47 ${X(2)} 47 Z`, 1],
    [`M${X(2)} 43.5 C${X(18)} 43 ${X(32)} 52 ${X(56)} 47 C${X(34)} 56 ${X(16)} 52 ${X(2)} 47.5 Z`, .9],
    [`M${X(3)} 41 C${X(12)} 31 ${X(20)} 24 ${X(36)} 12 C${X(28)} 28 ${X(18)} 38 ${X(4)} 44 Z`, .75],
    [`M${X(4)} 46 C${X(16)} 50 ${X(22)} 58 ${X(40)} 64 C${X(24)} 62 ${X(14)} 56 ${X(3)} 48 Z`, .55],
  ];
  s += `<g filter="url(#${id}bl)" opacity=".9">${tongues.map(([d]) => `<path d="${d}" fill="${o.aura}"/>`).join('')}</g>`;
  s += tongues.map(([d, a]) => `<path d="${d}" fill="url(#${id}fl)" opacity="${a}"/>`).join('');
  s += `<path d="M${X(6)} 44 C${X(18)} 40 ${X(30)} 41 ${X(40)} 36" fill="none" stroke="#FFFFFF" stroke-width=".7" opacity=".85"/>`;
  void k;
  return s;
}

// tóc: các lọn nhọn rủ xuống trán và hai bên, vài lọn vắt qua mặt nạ; viền sáng màu năng lượng
function hair(id, o) {
  const f = `url(#${id}hr)`;
  const rim = shade(o.aura, 0.25);
  void f;
  // mảng tóc tràn mép trên (mép ảnh che)
  let s = `<path d="M4 0 L96 0 L96 26 C82 21 66 19 50 19 C34 19 18 21 4 26 Z" fill="${shade(o.hair, -0.55)}"/>`;
  // lọn mái: [x, độ dài, độ nghiêng]
  const locks = [[10, 34, -3], [18, 30, -2], [26, 40, -2], [34, 26, -1], [41, 32, 0], [49, 24, 0], [56, 30, 1], [63, 38, 1], [71, 28, 2], [79, 36, 2], [88, 30, 3]];
  locks.forEach(([x, len, k], i) => {
    const c = i % 2 ? shade(o.hair, -0.35) : o.hair;
    s += `<path d="M${x - 7} 4 Q${x - 3 + k} ${len * 0.55} ${x + k * 2} ${len + 4} Q${x + 3 + k} ${len * 0.55} ${x + 7} 4 Z" fill="${c}" stroke="${shade(o.hair, -0.7)}" stroke-width=".5"/>`;
    if (i % 3 === 0) s += `<path d="M${x - 3} 8 Q${x - 1 + k} ${len * 0.55} ${x + k * 2} ${len + 2}" fill="none" stroke="${rim}" stroke-width=".7" opacity=".7"/>`;
  });
  // lọn hai bên (dài hơn nếu là nữ)
  const len = o.female ? 100 : 78;
  s += `<path d="M8 22 C5 46 8 ${len - 20} 14 ${len} C16 ${len - 22} 18 50 21 34 Z" fill="${f}"/><path d="M92 22 C95 46 92 ${len - 20} 86 ${len} C84 ${len - 22} 82 50 79 34 Z" fill="${f}"/>`;
  s += `<path d="M21 34 C18 50 17 ${len - 24} 14 ${len - 4} M84 18 C88 28 90 40 90 52" fill="none" stroke="${rim}" stroke-width=".8" opacity=".75" stroke-linecap="round"/>`;
  if (o.horns) s += `<path d="M24 14 C16 8 12 0 14 -6 C20 2 26 6 32 10 Z M76 14 C84 8 88 0 86 -6 C80 2 74 6 68 10 Z" fill="#14141C" stroke="${rim}" stroke-width=".7"/>`;
  return s;
}

// vài lọn tóc phía trước vắt qua mặt nạ (vẽ sau mặt nạ — giữ chiều sâu mà không che hình dáng riêng của mặt nạ)
function frontLocks(id, o) {
  const f = `url(#${id}hr)`;
  const rim = shade(o.aura, 0.25);
  return `<path d="M60 14 C64 30 67 44 65 62 C62 48 58 34 54 18 Z" fill="${f}" stroke="${shade(o.hair, -0.7)}" stroke-width=".4"/>
    <path d="M36 12 C34 26 30 36 24 46 C28 34 30 24 31 13 Z" fill="${f}" stroke="${shade(o.hair, -0.7)}" stroke-width=".4"/>
    <path d="M60 16 C64 30 66 44 65 58" fill="none" stroke="${rim}" stroke-width=".8" opacity=".8" stroke-linecap="round"/>`;
}

const BIG = 'translate(50 44) scale(1.24) translate(-50 -44)';
export function darkPortrait(id, o) {
  // thứ tự: nền → mặt → tóc nền → mặt nạ + mắt rực lửa → vài lọn tóc phía trước → viền khung
  return defs(id, o) + background(id, o) + face(id, o) + hair(id, o) + `<g transform="${BIG}">${mask(id, o)}${eyes(id, o)}</g>` + frontLocks(id, o)
    + `<rect width="100" height="100" fill="none" stroke="${shade(o.aura, -0.2)}" stroke-width="2.4" opacity=".55"/>`;
}
