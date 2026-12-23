// Đọc và chuẩn hóa định nghĩa sân (JSON). Mọi đơn vị là cm.
// Định dạng:
// {
//   id, name: {vi, en}, description: {vi, en}, width, height, border: true,
//   background: "#hex", grid: { minor, major, labels, axes, style: "lines"|"dots" },
//   start: { x, y, heading },
//   zones:  [{ shape: "rect"|"circle"|"polygon", x, y, w, h, r, points, color, label, id, outline }],
//   lines:  [{ points: [[x,y],...], width, color, closed, curve }],   // curve: làm mượt (Catmull-Rom)
//   walls:  [{ x1, y1, x2, y2, t }]          // tường dày t (cm)
//   boxes:  [{ x, y, w, h, color }]          // khối cố định
//   objects: [{ type: "cube"|"ball"|"can"|"person", x, y, color, size, movable, grabbable }]
//   generator: { type: "maze", cols, rows, cell, wall, seed }   // sinh tường tự động
// }
// label có thể là chuỗi hoặc { vi, en }.
import { resolveColor, classifyColor } from './colors.js';
import { generateMaze, catmullRom } from './generators.js';

const DEFAULT_GRID = { minor: 10, major: 50, labels: true, axes: true, style: 'lines' };

const OBJECT_KINDS = {
  cube: { shape: 'square', size: 8, color: '#E5383B' },
  ball: { shape: 'circle', size: 8, color: '#2F6FEB' },
  can: { shape: 'circle', size: 9, color: '#8A94A6' },
  person: { shape: 'circle', size: 9, color: '#F77F00' },
};

function colorHex(c, fallback) {
  if (!c) return fallback;
  const r = resolveColor(c);
  return r ? r.hex : fallback;
}

function num(v, d) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

export function normalizeObject(o, i) {
  const kind = OBJECT_KINDS[o.type || o.kind] ? (o.type || o.kind) : 'cube';
  const base = OBJECT_KINDS[kind];
  const size = num(o.size, base.size);
  const hex = colorHex(o.color, base.color);
  return {
    id: o.id || `${kind}${i + 1}`,
    kind,
    shape: base.shape,
    x: num(o.x, 0),
    y: num(o.y, 0),
    size,
    // va chạm dạng tròn: khối vuông lấy bán kính hơi lớn hơn nửa cạnh
    r: base.shape === 'square' ? size * 0.56 : size / 2,
    color: hex,
    colorName: classifyColor(hex),
    movable: o.movable !== false,
    grabbable: o.grabbable !== false,
    held: false,
  };
}

// opts.seed: hạt giống cho sân sinh tự động (mê cung)
export function normalizeField(def, opts = {}) {
  if (!def || typeof def !== 'object') throw new Error('Định nghĩa sân không hợp lệ');
  let width = Number(def.width) || 200;
  let height = Number(def.height) || 200;
  const walls = [];
  const zones = [];
  let start = def.start || null;
  let generator = null;
  if (def.generator && def.generator.type === 'maze') {
    const g = def.generator;
    const cols = Math.max(2, Math.min(20, num(g.cols, 5)));
    const rows = Math.max(2, Math.min(20, num(g.rows, 5)));
    const cell = Math.max(28, num(g.cell, 40));
    const seed = opts.seed !== undefined && opts.seed !== null ? opts.seed : (g.seed !== undefined ? g.seed : 1);
    const m = generateMaze({ cols, rows, cell, wall: num(g.wall, 2.5), seed });
    width = cols * cell;
    height = rows * cell;
    walls.push(...m.walls);
    zones.push({ shape: 'rect', ...m.goal, color: g.goalColor || '#2DA44E', label: g.goalLabel || { vi: 'Đích', en: 'Goal' }, id: 'goal' });
    start = m.start;
    generator = { type: 'maze', cols, rows, cell, seed };
  }
  const f = {
    id: String(def.id || 'field'),
    version: def.version || 1,
    name: def.name || { vi: def.id, en: def.id },
    description: def.description || { vi: '', en: '' },
    width,
    height,
    border: def.border !== false,
    background: colorHex(def.background, '#F7F4EC'),
    grid: def.grid === false ? null : Object.assign({}, DEFAULT_GRID, def.grid || {}),
    start: {
      x: num(start && start.x, width / 2),
      y: num(start && start.y, height / 2),
      heading: num(start && start.heading, 0),
    },
    penDown: !!def.penDown,
    zones: [...(def.zones || []), ...zones].map((z) => ({
      shape: z.shape || 'rect',
      x: num(z.x, 0), y: num(z.y, 0), w: num(z.w, 0), h: num(z.h, 0), r: num(z.r, 0),
      points: z.points || null,
      color: colorHex(z.color, '#2DA44E'),
      label: z.label || '',
      labelPos: z.labelPos === 'top' ? 'top' : 'center',
      id: z.id || '',
      outline: !!z.outline,
      // vùng ẩn: không vẽ, không đổi màu mặt sân — dùng làm điểm kiểm tra khi chấm bài
      hidden: !!z.hidden,
    })),
    // nét mẫu (vẽ đứt đoạn, không ảnh hưởng cảm biến): hình mà bài học yêu cầu vẽ theo
    guides: (def.guides || []).map((g) => ({
      points: (g.points || []).map((p) => [num(p[0], 0), num(p[1], 0)]),
      closed: !!g.closed,
      color: colorHex(g.color, '#059669'),
      width: num(g.width, 2.5),
    })).filter((g) => g.points.length >= 2),
    lines: (def.lines || []).map((ln) => {
      const pts = (ln.points || []).map((p) => [num(p[0], 0), num(p[1], 0)]);
      return {
        points: ln.curve ? catmullRom(pts, !!ln.closed, 2) : pts,
        width: num(ln.width, 2.5),
        color: colorHex(ln.color, '#1F2430'),
        closed: !!ln.closed,
      };
    }),
    walls: [...(def.walls || []), ...walls].map((w) => ({
      x1: num(w.x1, 0), y1: num(w.y1, 0), x2: num(w.x2, 0), y2: num(w.y2, 0),
      t: num(w.t, 3), color: colorHex(w.color, '#5B6475'),
    })),
    boxes: (def.boxes || []).map((b) => ({
      x: num(b.x, 0), y: num(b.y, 0), w: num(b.w, 10), h: num(b.h, 10), color: colorHex(b.color, '#8A94A6'),
    })),
    objects: (def.objects || []).map(normalizeObject),
    generator,
    seed: generator ? generator.seed : (def.seed !== undefined ? def.seed : 1),
    tags: def.tags || [],
  };
  return f;
}

// Nhãn vùng theo ngôn ngữ
export function labelText(label, lang) {
  if (!label) return '';
  if (typeof label === 'string') return label;
  return label[lang] || label.vi || label.en || '';
}
