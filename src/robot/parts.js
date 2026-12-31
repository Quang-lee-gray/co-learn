// Danh mục linh kiện kiểu VEX IQ thế hệ 2 cho xưởng lắp tự do — tự dựng theo kích thước, không dùng file CAD / ảnh / logo của VEX.
// Đơn vị: 1 = một bước lỗ = 12,7 mm. Toạ độ cục bộ quanh tâm hộp bao; x sang phải, y về phía sau, z hướng lên.
// Lỗ: p (tâm lỗ), axis ('x'|'y'|'z'), out (0 = xuyên, bám được hai mặt; ±1 = chỉ mặt phía ±trục), shape ('round'|'square'), d (chiều sâu).

export const MAX_PARTS = 400;
export const GROUPS = ['beam', 'plate', 'angle', 'connector', 'pin', 'axle', 'gear', 'sprocket', 'wheel', 'electronics'];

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
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20]) {
  add('beam1x' + n, {
    group: 'beam', size: [1, n, 0.5], color: 'gray',
    name: { vi: `Dầm 1×${n}`, en: `Beam 1×${n}` },
    holes: line(n).map((y) => hole([0, y, 0], 'z')),
  });
}
for (const n of [2, 4, 6, 8, 10, 12, 16, 20]) {
  add('beam2x' + n, {
    group: 'beam', size: [2, n, 0.5], color: 'gray',
    name: { vi: `Dầm 2×${n}`, en: `Beam 2×${n}` },
    holes: line(n).flatMap((y) => [-0.5, 0.5].map((x) => hole([x, y, 0], 'z'))),
  });
}
// Tấm (dày 1/4 lỗ)
for (const [w, l] of [[2, 2], [2, 4], [2, 6], [2, 8], [2, 10], [2, 12], [4, 4], [4, 6], [4, 8], [4, 10], [4, 12], [4, 16], [6, 6], [6, 8], [6, 12], [6, 16]]) {
  add(`plate${w}x${l}`, {
    group: 'plate', size: [w, l, 0.25], color: 'gray',
    name: { vi: `Tấm ${w}×${l}`, en: `Plate ${w}×${l}` },
    holes: line(l).flatMap((y) => line(w).map((x) => hole([x, y, 0], 'z', { d: 0.25 }))),
  });
}
// Ke góc chữ L: cánh nằm N lỗ (trục z), cánh đứng phía sau 2 lỗ (trục y)
for (const n of [2, 3, 4, 6, 8]) {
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
// Khối nối (bản 2.21.0-beta.31): góc 1×1 lỗ ba trục, chữ T, khớp nối trục, bàn xoay
add('corner', {
  group: 'connector', size: [1, 1, 1], color: 'gray', name: { vi: 'Khối nối góc 1×1', en: 'Corner connector 1×1' },
  holes: ['z', 'x', 'y'].map((a) => hole([0, 0, 0], a, { d: 1 })),
});
add('tee', {
  group: 'connector', size: [1, 3, 1], color: 'gray', name: { vi: 'Khối nối chữ T', en: 'Tee connector' },
  holes: [...line(3).map((y) => hole([0, y, 0], 'z', { d: 1 })), hole([0, 0, 0], 'x', { d: 1 })],
});
add('coupler', {
  group: 'connector', size: [0.6, 0.6, 2], color: 'dark', round: true, name: { vi: 'Khớp nối trục', en: 'Shaft coupler' },
  holes: [hole([0, 0, -0.5], 'z', { shape: 'square', d: 1 }), hole([0, 0, 0.5], 'z', { shape: 'square', d: 1 })],
});
add('turntable', {
  group: 'connector', size: [4, 4, 0.5], color: 'dark', round: true, name: { vi: 'Bàn xoay 4×4', en: 'Turntable 4×4' },
  holes: [hole([0, 0, 0], 'z', { shape: 'square' }), ...[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5], [-0.5, -1.5], [0.5, -1.5], [-0.5, 1.5], [0.5, 1.5]].map(([x, y]) => hole([x, y, 0], 'z'))],
});
// Chốt, cột chống
for (const len of [1, 2, 3]) {
  add('pin' + len, { group: 'pin', size: [0.4, 0.4, len], color: ['dark', 'green', 'blue'][len - 1], fastener: { kind: 'pin', len }, name: { vi: `Chốt dài ${len}`, en: `Pin ${len}-long` } });
}
for (const len of [1, 2, 3, 4, 5, 6, 8]) {
  add('standoff' + len, {
    group: 'pin', size: [0.6, 0.6, len], color: 'dark',
    name: { vi: `Cột chống ${len}`, en: `Standoff ${len}` },
    holes: [hole([0, 0, len / 2 - 0.25], 'z', { out: 1 }), hole([0, 0, -len / 2 + 0.25], 'z', { out: -1 })],
  });
}
// Trục + vòng chặn
for (const len of [1, 2, 3, 4, 5, 6, 8, 10, 12]) {
  add('axle' + len, { group: 'axle', size: [0.3, 0.3, len], color: 'metal', fastener: { kind: 'axle', len }, name: { vi: `Trục dài ${len}`, en: `Shaft ${len}` } });
}
add('collar', { group: 'axle', size: [1, 1, 0.5], color: 'dark', round: true, name: { vi: 'Vòng chặn trục', en: 'Shaft collar' }, holes: [hole([0, 0, 0], 'z', { shape: 'square' })] });
add('rubberCollar', { group: 'axle', size: [1, 1, 0.25], color: 'black', round: true, name: { vi: 'Vòng chặn cao su', en: 'Rubber shaft collar' }, holes: [hole([0, 0, 0], 'z', { shape: 'square', d: 0.25 })] });
add('washer', { group: 'axle', size: [1, 1, 0.25], color: 'white', round: true, name: { vi: 'Vòng đệm', en: 'Washer' }, holes: [hole([0, 0, 0], 'z', { d: 0.25 })] });
// Bánh răng: hộp bao theo đường kính vòng chia (số răng / 12) để hai bánh ăn khớp không bị coi là chồng
for (const [t, color] of [[12, 'white'], [24, 'white'], [36, 'white'], [48, 'white'], [60, 'white'], [72, 'white']]) {
  const D = t / 12;
  add('gear' + t, {
    group: 'gear', size: [D, D, 0.5], color, round: true, func: { gear: { teeth: t } },
    name: { vi: `Bánh răng ${t} răng`, en: `Gear ${t}T` },
    holes: [hole([0, 0, 0], 'z', { shape: 'square' })],
  });
}
// Nhông (xích / bánh xích): bước xích 0,5 lỗ, hộp bao theo đường kính vòng chia
for (const t of [8, 16, 24, 32, 40]) {
  const D = Math.round((t * 0.5 / Math.PI) * 100) / 100;
  add('sprocket' + t, {
    group: 'sprocket', size: [D, D, 0.25], color: 'dark', round: true, func: { sprocket: { teeth: t, pitch: 0.5 } },
    name: { vi: `Nhông ${t} răng`, en: `Sprocket ${t}T` },
    holes: [hole([0, 0, 0], 'z', { shape: 'square', d: 0.25 })],
  });
}
// Bánh xe (quãng đường mỗi vòng, mm)
for (const [k, D, travel, vi, en] of [['XS', 3.2, 100, 'rất nhỏ', 'extra small'], ['S', 4, 160, 'nhỏ', 'small'], ['M', 5, 200, 'vừa', 'medium'], ['L', 6.3, 250, 'to', 'large'], ['XL', 8, 320, 'rất to', 'extra large']]) {
  add('wheel' + k, {
    group: 'wheel', size: [D, D, 1], color: 'black', round: true, func: { wheel: { diameter: D, travel } },
    name: { vi: `Bánh xe ${vi} ${travel} mm`, en: `Wheel ${en} ${travel} mm` },
    holes: [hole([0, 0, 0], 'z', { shape: 'square', d: 1 })],
  });
}
// Bánh đa hướng (con lăn quanh vành: trượt ngang dễ)
for (const [k, D, travel, vi, en] of [['M', 5, 200, 'vừa', 'medium'], ['L', 6.3, 250, 'to', 'large']]) {
  add('omni' + k, {
    group: 'wheel', size: [D, D, 1], color: 'gray', round: true, func: { wheel: { diameter: D, travel, omni: true } },
    name: { vi: `Bánh đa hướng ${vi} ${travel} mm`, en: `Omni wheel ${en} ${travel} mm` },
    holes: [hole([0, 0, 0], 'z', { shape: 'square', d: 1 })],
  });
}
// Bi lăn: đỡ thân (không kéo); hai lỗ ở mặt trên
add('caster', { group: 'wheel', size: [1, 2, 1], color: 'dark', name: { vi: 'Bi lăn', en: 'Ball caster' }, holes: line(2).map((y) => hole([0, y, 0.25], 'z', { out: 1 })) });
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
add('gyro', { group: 'electronics', size: [2, 2, 1], color: 'dark', func: { sensor: 'gyro' }, name: { vi: 'Cảm biến con quay', en: 'Gyro Sensor' }, holes: line(2).map((x) => hole([x, 0, 0], 'z', { d: 1 })) });
add('touchled', { group: 'electronics', size: [2, 2, 1], color: 'white', func: { sensor: 'touchled' }, name: { vi: 'Touch LED', en: 'Touch LED' }, holes: line(2).flatMap((y) => line(2).map((x) => hole([x, y, 0], 'z', { d: 1 }))) });
