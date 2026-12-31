// Danh mục linh kiện kiểu VEX IQ thế hệ 2 cho xưởng lắp tự do — tự dựng theo kích thước, không dùng file CAD / ảnh / logo của VEX.
// Đơn vị: 1 = một bước lỗ = 12,7 mm. Toạ độ cục bộ quanh tâm hộp bao; x sang phải, y về phía sau, z hướng lên.
// Lỗ: p (tâm lỗ), axis ('x'|'y'|'z'), out (0 = xuyên, bám được hai mặt; ±1 = chỉ mặt phía ±trục), shape ('round'|'square'), d (chiều sâu).

export const MAX_PARTS = 400;
export const GROUPS = ['beam', 'plate', 'angle', 'pin', 'axle', 'gear', 'wheel', 'electronics'];

// Màu nhựa (khoá lưu trong robot; mã màu chỉ để vẽ)
export const PALETTE = {
  gray: '#C3C9D0', dark: '#3E4652', white: '#F3F4F2', black: '#22262C', green: '#16A34A',
  blue: '#2563EB', red: '#DC2626', orange: '#F97316', yellow: '#FACC15', purple: '#7C3AED', metal: '#9AA3AD',
};

export const CATALOG = {};
export const PART_TYPES = [];

const hole = (p, axis, opt = {}) => ({ p, axis, out: opt.out || 0, shape: opt.shape || 'round', d: opt.d ?? 0.5 });
const line = (n) => Array.from({ length: n }, (_, i) => -(n - 1) / 2 + i);

function add(type, def) {
  CATALOG[type] = { type, holes: [], ...def };
  PART_TYPES.push(type);
}

// Dầm 1×N, 2×N (dày 1/2 lỗ)
for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 16, 20]) {
  add('beam1x' + n, {
    group: 'beam', size: [1, n, 0.5], color: 'gray',
    name: { vi: `Dầm 1×${n}`, en: `Beam 1×${n}` },
    holes: line(n).map((y) => hole([0, y, 0], 'z')),
  });
}
for (const n of [4, 8, 12, 16]) {
  add('beam2x' + n, {
    group: 'beam', size: [2, n, 0.5], color: 'gray',
    name: { vi: `Dầm 2×${n}`, en: `Beam 2×${n}` },
    holes: line(n).flatMap((y) => [-0.5, 0.5].map((x) => hole([x, y, 0], 'z'))),
  });
}
// Tấm (dày 1/4 lỗ)
for (const [w, l] of [[4, 4], [4, 8], [4, 12], [6, 12]]) {
  add(`plate${w}x${l}`, {
    group: 'plate', size: [w, l, 0.25], color: 'gray',
    name: { vi: `Tấm ${w}×${l}`, en: `Plate ${w}×${l}` },
    holes: line(l).flatMap((y) => line(w).map((x) => hole([x, y, 0], 'z', { d: 0.25 }))),
  });
}
// Ke góc chữ L: cánh nằm N lỗ (trục z), cánh đứng phía sau 2 lỗ (trục y)
for (const n of [2, 4]) {
  const L = n + 0.5;
  add('angle2x' + n, {
    group: 'angle', size: [1, L, 2.5], color: 'gray',
    name: { vi: `Ke góc 2×${n}`, en: `Angle 2×${n}` },
    holes: [
      ...Array.from({ length: n }, (_, i) => hole([0, -L / 2 + 0.5 + i, -1], 'z')),
      hole([0, L / 2 - 0.25, 0], 'y'), hole([0, L / 2 - 0.25, 1], 'y'),
    ],
  });
}
// Chốt, cột chống
for (const len of [1, 2]) {
  add('pin' + len, { group: 'pin', size: [0.4, 0.4, len], color: len === 1 ? 'dark' : 'green', fastener: { kind: 'pin', len }, name: { vi: `Chốt dài ${len}`, en: `Pin ${len}-long` } });
}
for (const len of [1, 2, 3, 4]) {
  add('standoff' + len, {
    group: 'pin', size: [0.6, 0.6, len], color: 'dark',
    name: { vi: `Cột chống ${len}`, en: `Standoff ${len}` },
    holes: [hole([0, 0, len / 2 - 0.25], 'z', { out: 1 }), hole([0, 0, -len / 2 + 0.25], 'z', { out: -1 })],
  });
}
// Trục + vòng chặn
for (const len of [2, 3, 4, 6]) {
  add('axle' + len, { group: 'axle', size: [0.3, 0.3, len], color: 'metal', fastener: { kind: 'axle', len }, name: { vi: `Trục dài ${len}`, en: `Shaft ${len}` } });
}
add('collar', { group: 'axle', size: [1, 1, 0.5], color: 'dark', round: true, name: { vi: 'Vòng chặn trục', en: 'Shaft collar' }, holes: [hole([0, 0, 0], 'z', { shape: 'square' })] });
// Bánh răng: hộp bao theo đường kính vòng chia (số răng / 12) để hai bánh ăn khớp không bị coi là chồng
for (const [t, color] of [[12, 'white'], [36, 'white'], [60, 'white']]) {
  const D = t / 12;
  add('gear' + t, {
    group: 'gear', size: [D, D, 0.5], color, round: true, func: { gear: { teeth: t } },
    name: { vi: `Bánh răng ${t} răng`, en: `Gear ${t}T` },
    holes: [hole([0, 0, 0], 'z', { shape: 'square' })],
  });
}
// Bánh xe (quãng đường mỗi vòng, mm)
for (const [k, D, travel, vi, en] of [['S', 4, 160, 'nhỏ', 'small'], ['M', 5, 200, 'vừa', 'medium'], ['L', 6.3, 250, 'to', 'large']]) {
  add('wheel' + k, {
    group: 'wheel', size: [D, D, 1], color: 'black', round: true, func: { wheel: { diameter: D, travel } },
    name: { vi: `Bánh xe ${vi} ${travel} mm`, en: `Wheel ${en} ${travel} mm` },
    holes: [hole([0, 0, 0], 'z', { shape: 'square', d: 1 })],
  });
}
// Điện tử
add('motor', {
  group: 'electronics', size: [2, 3, 2], color: 'dark', func: { motor: true },
  name: { vi: 'Động cơ', en: 'Smart Motor' },
  holes: [
    ...[-1, 0, 1].flatMap((y) => [hole([-0.75, y, 0], 'x', { out: -1 }), hole([0.75, y, 0], 'x', { out: 1 })]),
    hole([0, -1.25, 0], 'y', { out: -1, shape: 'square' }),
  ],
});
add('brain', {
  group: 'electronics', size: [4, 6, 1.5], color: 'white', func: { brain: true },
  name: { vi: 'Bộ não', en: 'Brain' },
  holes: [-2.5, -1.5, 1.5, 2.5].flatMap((y) => [-1.5, 1.5].map((x) => hole([x, y, -0.5], 'z', { out: -1 }))),
});
add('battery', {
  group: 'electronics', size: [2, 4, 1], color: 'yellow', func: { battery: true },
  name: { vi: 'Pin', en: 'Battery' },
  holes: [hole([0, -1.5, -0.25], 'z', { out: -1 }), hole([0, 1.5, -0.25], 'z', { out: -1 })],
});
add('optical', { group: 'electronics', size: [1, 2, 0.75], color: 'dark', func: { sensor: 'optical' }, name: { vi: 'Cảm biến màu', en: 'Optical Sensor' }, holes: line(2).map((y) => hole([0, y, 0], 'z', { d: 0.75 })) });
add('distance', { group: 'electronics', size: [2, 1, 1], color: 'dark', func: { sensor: 'distance' }, name: { vi: 'Cảm biến khoảng cách', en: 'Distance Sensor' }, holes: line(2).map((x) => hole([x, 0, 0], 'z', { d: 1 })) });
add('bumper', { group: 'electronics', size: [2, 1, 1], color: 'red', func: { sensor: 'bumper' }, name: { vi: 'Nút đệm', en: 'Bumper Switch' }, holes: line(2).map((x) => hole([x, 0, 0], 'z', { d: 1 })) });
add('touchled', { group: 'electronics', size: [2, 2, 1], color: 'white', func: { sensor: 'touchled' }, name: { vi: 'Touch LED', en: 'Touch LED' }, holes: line(2).flatMap((y) => line(2).map((x) => hole([x, y, 0], 'z', { d: 1 }))) });
