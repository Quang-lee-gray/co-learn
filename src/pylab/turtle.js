// Thư viện `turtle` (rùa vẽ) cho Level 3 — giống cách gọi của Python thật:
//   import turtle / from turtle import *  -> turtle.forward(100), left(90)...
//   t = turtle.Turtle()                    -> nhiều rùa, mỗi rùa một bút riêng (vẽ chung một tờ giấy)
//   s = turtle.Screen()                    -> s.bgcolor("lightblue"), s.exitonclick() (không làm gì)...
// Hệ tọa độ như Python: gốc (0, 0) ở giữa, trục y hướng lên, hướng 0° = sang phải, left() = ngược chiều kim đồng hồ.
// Tờ giấy mặc định 400 × 400 (từ -200 đến 200). Mọi lệnh vẽ xếp vào một hàng đợi; hoạt hình mỗi nhịp 60 Hz
// (animate = false: làm ngay — dùng khi chấm bài). Hình đã vẽ nằm trong world.items (đường, chấm, vùng tô, chữ).
import { PyModule, PyBuiltin, PyFloat, PyTuple, isNumber, toJsNumber, pyStr, typeName } from '../lang/objects.js';
import { pyErr, TypeError_, ValueError } from '../lang/types.js';
import { Suspension } from '../lang/vm.js';

export const TURTLE_HZ = 60;
export const PAPER = 400;

// màu theo tên (dễ nhìn trên nền trắng) — chấm bài so sánh sau khi đã đổi về mã này nên hai bên luôn khớp
export const TURTLE_COLORS = {
  black: '#1F2333', white: '#FFFFFF', red: '#E03131', orange: '#F76707', yellow: '#FCC419', green: '#2F9E44',
  blue: '#1C7ED6', purple: '#7048E8', pink: '#E64980', brown: '#8D5524', gray: '#868E96', grey: '#868E96',
  cyan: '#15AABF', magenta: '#D6336C', gold: '#F59F00', navy: '#1B2A78', lime: '#82C91E', teal: '#0B7285',
  violet: '#9C36B5', skyblue: '#74C0FC', lightblue: '#A5D8FF', lightgreen: '#B2F2BB', darkgreen: '#2B8A3E',
  darkblue: '#1864AB', darkred: '#A61E4D', salmon: '#FF8787', beige: '#F5E6C8', silver: '#CED4DA', turquoise: '#3BC9DB',
};
const COLOR_NAMES = Object.keys(TURTLE_COLORS).filter((n) => n !== 'grey').slice(0, 14).map((n) => `"${n}"`).join(', ');

const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
// đổi giá trị màu của Python (tên, "#rgb", "#rrggbb", (r, g, b) 0..1 hoặc 0..255) -> "#RRGGBB"
export function turtleColor(v) {
  const bad = () => pyErr(ValueError, `bad color string: ${pyStr(v)}`, 'turtle_color', { value: pyStr(v), names: COLOR_NAMES });
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase().replace(/\s+/g, '');
    if (TURTLE_COLORS[s]) return TURTLE_COLORS[s];
    let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
    if (m) return ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
    m = /^#[0-9a-f]{6}$/.exec(s);
    if (m) return s.toUpperCase();
    throw bad();
  }
  if (v instanceof PyTuple && v.items.length === 3 && v.items.every(isNumber)) {
    const n = v.items.map(toJsNumber);
    const scale = n.every((x) => x <= 1) ? 255 : 1;
    return '#' + n.map((x) => hex2(x * scale)).join('');
  }
  throw bad();
}

const rad = (d) => (d * Math.PI) / 180;
const r2 = (x) => Math.round(x * 100) / 100;

function newPen(id) {
  return { id, x: 0, y: 0, heading: 0, down: true, color: TURTLE_COLORS.black, fill: TURTLE_COLORS.black, width: 2, speed: 6, visible: true, fillPts: null, fillAt: 0 };
}

export class TurtleWorld {
  constructor({ animate = true } = {}) {
    this.animate = animate;
    this.reset();
  }

  reset() {
    this.pens = [];
    this.items = [];          // { t: 'line', x1, y1, x2, y2, color, width } | { t: 'dot', x, y, r, color } | { t: 'fill', pts, color } | { t: 'text', ... }
    this.queue = [];          // các bước đang chờ hoạt hình
    this.cur = null;          // bước đang chạy
    this.nextId = 1;
    this.doneId = 0;          // mọi bước có id <= doneId đã xong
    this.tick = 0;
    this.bg = '#FFFFFF';
    this.used = false;        // chương trình đã dùng rùa (giao diện mới hiện khung vẽ)
    this.version = 0;         // tăng mỗi khi hình thay đổi (để vẽ lại)
  }

  pen(i = 0) {
    this.used = true;
    while (this.pens.length <= i) this.pens.push(newPen(this.pens.length));
    return this.pens[i];
  }

  newTurtle() { this.used = true; const p = newPen(this.pens.length); this.pens.push(p); return p; }

  isBusy() { return !!this.cur || this.queue.length > 0; }
  isDone(id) { return id <= this.doneId; }

  // xếp một bước vào hàng đợi; không hoạt hình (hoặc tốc độ 0): làm ngay. Trả về id của bước.
  push(op) {
    op.id = this.nextId++;
    // không hoạt hình, tốc độ 0, hoặc lệnh tức thời (nhấc bút, đổi màu...) khi không còn bước nào đang chờ: làm ngay
    if (!this.animate || op.pen.speed === 0 || (op.k === 'fn' && !this.cur && !this.queue.length)) {
      // phải làm hết các bước đang chờ trước (giữ đúng thứ tự)
      this.flush();
      this.apply(op, 1);
      this.cur = null;
      this.doneId = op.id;
      return op.id;
    }
    this.queue.push(op);
    return op.id;
  }

  flush() {
    while (this.cur || this.queue.length) {
      if (!this.cur) this.begin(this.queue.shift());
      this.apply(this.cur, 1);
      this.doneId = this.cur.id;
      this.cur = null;
    }
  }

  begin(op) {
    const p = op.pen;
    op.x0 = p.x; op.y0 = p.y; op.h0 = p.heading;
    if (op.k === 'move') { op.x1 = p.x + op.dist * Math.cos(rad(p.heading)); op.y1 = p.y + op.dist * Math.sin(rad(p.heading)); }
    // setx / sety: tọa độ còn lại giữ nguyên (null)
    if (op.k === 'goto') { op.x1 = op.x === null ? p.x : op.x; op.y1 = op.y === null ? p.y : op.y; }
    if (op.k === 'move' || op.k === 'goto') {
      op.len = Math.hypot(op.x1 - op.x0, op.y1 - op.y0);
      if (p.down && op.len > 0) { op.line = { t: 'line', x1: r2(op.x0), y1: r2(op.y0), x2: r2(op.x0), y2: r2(op.y0), color: p.color, width: p.width }; this.items.push(op.line); }
    }
    if (op.k === 'turn') op.len = Math.abs(op.deg);
    op.done = 0;
    this.cur = op;
  }

  // đưa bước tới tỉ lệ f (0..1)
  apply(op, f) {
    if (!this.cur || this.cur !== op) this.begin(op);
    const p = op.pen;
    if (op.k === 'move' || op.k === 'goto') {
      p.x = op.x0 + (op.x1 - op.x0) * f;
      p.y = op.y0 + (op.y1 - op.y0) * f;
      if (op.line) { op.line.x2 = r2(p.x); op.line.y2 = r2(p.y); }
      if (f >= 1) {
        p.x = op.x1; p.y = op.y1;
        if (op.line) { op.line.x2 = r2(op.x1); op.line.y2 = r2(op.y1); }
        if (p.fillPts) p.fillPts.push([r2(p.x), r2(p.y)]);
      }
    } else if (op.k === 'turn') {
      p.heading = op.h0 + op.deg * f;
      if (f >= 1) p.heading = ((op.h0 + op.deg) % 360 + 360) % 360;
    } else if (op.k === 'fn') {
      if (f >= 1) op.fn(p, this);
    }
    this.version++;
  }

  // một nhịp hoạt hình: tốc độ 1 = chậm … 10 = nhanh (bước dài nhiều điểm ảnh mỗi nhịp); quay nhanh gấp 4
  step() {
    this.tick++;
    let budget = 1; // tỉ lệ thời gian của nhịp còn lại
    let guard = 0;
    while (budget > 1e-9 && guard++ < 400) {
      if (!this.cur) {
        if (!this.queue.length) return;
        this.begin(this.queue.shift());
      }
      const op = this.cur;
      const sp = op.pen.speed || 10;
      const rate = op.k === 'turn' ? sp * 8 : op.k === 'fn' ? Infinity : sp * 2.4; // đơn vị mỗi nhịp
      const remain = (op.len || 0) - op.done;
      const can = rate * budget;
      if (can >= remain) {
        budget -= rate === Infinity || remain <= 0 ? 0 : remain / rate;
        op.done = op.len || 0;
        this.apply(op, 1);
        this.doneId = op.id;
        this.cur = null;
        if (rate === Infinity && budget <= 0) budget = 1e-6; // lệnh tức thời không tốn nhịp
      } else {
        op.done += can;
        this.apply(op, op.len ? op.done / op.len : 1);
        budget = 0;
      }
    }
  }

  // ---------------- lệnh (trả về id của bước cuối)
  move(p, dist) { return this.push({ k: 'move', pen: p, dist }); }
  turn(p, deg) { return this.push({ k: 'turn', pen: p, deg }); }
  goto(p, x, y) { return this.push({ k: 'goto', pen: p, x, y }); }
  fn(p, fn) { return this.push({ k: 'fn', pen: p, fn }); }

  // giống thuật toán của Python: đa giác nhiều cạnh xấp xỉ cung tròn
  circle(p, radius, extent = 360, steps = null) {
    const frac = Math.abs(extent) / 360;
    const n = steps || 1 + Math.floor(Math.min(11 + Math.abs(radius) / 6, 59) * frac);
    let w = extent / n, w2 = w / 2, l = 2 * radius * Math.sin(rad(w2));
    if (radius < 0) { l = -l; w = -w; w2 = -w2; }
    this.turn(p, w2);
    for (let i = 0; i < n; i++) { this.move(p, l); this.turn(p, w); }
    return this.turn(p, -w2);
  }
}

// ------------------------------------------------------------------ module Python
const num = (name, v) => {
  if (!isNumber(v)) throw pyErr(TypeError_, `${name}() argument must be a number, not '${typeName(v)}'`, 'turtle_arg', { func: name, type: typeName(v) });
  const n = toJsNumber(v);
  if (!Number.isFinite(n)) throw pyErr(ValueError, `${name}() argument must be finite`, 'turtle_arg', { func: name, type: 'float' });
  return n;
};
const argCount = (name, args, min, max) => {
  if (args.length < min || args.length > max) {
    throw pyErr(TypeError_, `${name}() takes ${min === max ? min : `${min} to ${max}`} arguments (${args.length} given)`, 'arg_count', { func: name, min, max, given: args.length });
  }
};
// làm tròn sai số (vd 99.99999999 -> 100.0) và bỏ "-0.0"
const f = (x) => new PyFloat(Math.round(x * 1e6) / 1e6 + 0);

// các lệnh của một rùa (dùng cho cả mức module — rùa số 0 — và đối tượng Turtle())
function penFunctions(world, getPen, onMotion) {
  const d = new Map();
  const motion = (id) => onMotion(id);
  const def = (names, fn) => { for (const n of names.split(' ')) d.set(n, new PyBuiltin(n, (args, kwargs) => fn(args, kwargs || new Map(), n))); };
  def('forward fd', (a, k, n) => { argCount(n, a, 1, 1); return motion(world.move(getPen(), num(n, a[0]))); });
  def('backward bk back', (a, k, n) => { argCount(n, a, 1, 1); return motion(world.move(getPen(), -num(n, a[0]))); });
  def('left lt', (a, k, n) => { argCount(n, a, 1, 1); return motion(world.turn(getPen(), num(n, a[0]))); });
  def('right rt', (a, k, n) => { argCount(n, a, 1, 1); return motion(world.turn(getPen(), -num(n, a[0]))); });
  def('goto setpos setposition', (a, k, n) => {
    let x, y;
    if (a.length === 1 && a[0] instanceof PyTuple && a[0].items.length === 2) [x, y] = a[0].items.map((v) => num(n, v));
    else { argCount(n, a, 2, 2); x = num(n, a[0]); y = num(n, a[1]); }
    return motion(world.goto(getPen(), x, y));
  });
  def('setx', (a, k, n) => { argCount(n, a, 1, 1); const p = getPen(); return motion(world.goto(p, num(n, a[0]), null)); });
  def('sety', (a, k, n) => { argCount(n, a, 1, 1); const p = getPen(); return motion(world.goto(p, null, num(n, a[0]))); });
  def('setheading seth', (a, k, n) => {
    argCount(n, a, 1, 1);
    const p = getPen();
    return motion(world.fn(p, (pp) => { pp.heading = ((num(n, a[0]) % 360) + 360) % 360; }));
  });
  def('home', (a, k, n) => { argCount(n, a, 0, 0); const p = getPen(); world.goto(p, 0, 0); return motion(world.fn(p, (pp) => { pp.heading = 0; })); });
  def('circle', (a, k, n) => {
    if (k.has('extent')) a = [a[0], k.get('extent'), ...a.slice(2)];
    if (k.has('steps')) a = [a[0], a[1] === undefined ? 360 : a[1], k.get('steps')];
    argCount(n, a, 1, 3);
    const r = num(n, a[0]);
    const ext = a[1] === undefined || a[1] === null ? 360 : num(n, a[1]);
    const steps = a[2] === undefined || a[2] === null ? null : Math.max(1, Math.min(360, Math.round(num(n, a[2]))));
    return motion(world.circle(getPen(), r, ext, steps));
  });
  def('dot', (a, k, n) => {
    argCount(n, a, 0, 2);
    const p = getPen();
    let size = null, color = null;
    for (const v of a) { if (isNumber(v)) size = num(n, v); else color = turtleColor(v); }
    return motion(world.fn(p, (pp, w) => { w.items.push({ t: 'dot', x: r2(pp.x), y: r2(pp.y), r: r2((size === null ? Math.max(pp.width + 4, pp.width * 2) : size) / 2), color: color || pp.color }); }));
  });
  def('write', (a, k, n) => {
    argCount(n, a, 1, 3);
    const text = pyStr(a[0]);
    const align = k.has('align') ? pyStr(k.get('align')) : 'left';
    let size = 14;
    if (k.has('font') && k.get('font') instanceof PyTuple && isNumber(k.get('font').items[1])) size = Math.max(6, Math.min(72, toJsNumber(k.get('font').items[1])));
    return motion(world.fn(getPen(), (pp, w) => { w.items.push({ t: 'text', x: r2(pp.x), y: r2(pp.y), text: text.slice(0, 200), color: pp.color, size, align }); }));
  });
  def('penup pu up', (a, k, n) => { argCount(n, a, 0, 0); return motion(world.fn(getPen(), (pp) => { pp.down = false; })); });
  def('pendown pd down', (a, k, n) => { argCount(n, a, 0, 0); return motion(world.fn(getPen(), (pp) => { pp.down = true; })); });
  def('isdown', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); return getPen().down; });
  def('pensize width', (a, k, n) => {
    argCount(n, a, 0, 1);
    if (!a.length) return getPen().width;
    const w = Math.max(1, Math.min(40, num(n, a[0])));
    return motion(world.fn(getPen(), (pp) => { pp.width = w; }));
  });
  def('pencolor', (a, k, n) => {
    if (!a.length) return getPen().color;
    const c = a.length === 3 ? turtleColor(new PyTuple(a)) : (argCount(n, a, 1, 1), turtleColor(a[0]));
    return motion(world.fn(getPen(), (pp) => { pp.color = c; }));
  });
  def('fillcolor', (a, k, n) => {
    if (!a.length) return getPen().fill;
    const c = a.length === 3 ? turtleColor(new PyTuple(a)) : (argCount(n, a, 1, 1), turtleColor(a[0]));
    return motion(world.fn(getPen(), (pp) => { pp.fill = c; }));
  });
  def('color', (a, k, n) => {
    argCount(n, a, 0, 3);
    if (!a.length) return new PyTuple([getPen().color, getPen().fill]);
    let pc, fc;
    if (a.length === 3) pc = fc = turtleColor(new PyTuple(a));
    else { pc = turtleColor(a[0]); fc = a.length === 2 ? turtleColor(a[1]) : pc; }
    return motion(world.fn(getPen(), (pp) => { pp.color = pc; pp.fill = fc; }));
  });
  def('begin_fill', (a, k, n) => {
    argCount(n, a, 0, 0);
    return motion(world.fn(getPen(), (pp, w) => { pp.fillPts = [[r2(pp.x), r2(pp.y)]]; pp.fillAt = w.items.length; }));
  });
  def('end_fill', (a, k, n) => {
    argCount(n, a, 0, 0);
    return motion(world.fn(getPen(), (pp, w) => {
      if (pp.fillPts && pp.fillPts.length >= 3) w.items.splice(pp.fillAt, 0, { t: 'fill', pts: pp.fillPts, color: pp.fill });
      pp.fillPts = null;
    }));
  });
  def('speed', (a, k, n) => {
    argCount(n, a, 0, 1);
    if (!a.length) return getPen().speed;
    let s = a[0];
    if (typeof s === 'string') s = { fastest: 0, fast: 10, normal: 6, slow: 3, slowest: 1 }[s.toLowerCase()] ?? 6;
    const v = Math.max(0, Math.min(10, Math.round(num(n, s))));
    getPen().speed = v; // có hiệu lực ngay với các bước xếp hàng sau
    return null;
  });
  def('hideturtle ht', (a, k, n) => { argCount(n, a, 0, 0); return motion(world.fn(getPen(), (pp) => { pp.visible = false; })); });
  def('showturtle st', (a, k, n) => { argCount(n, a, 0, 0); return motion(world.fn(getPen(), (pp) => { pp.visible = true; })); });
  def('isvisible', (a, k, n) => { argCount(n, a, 0, 0); return getPen().visible; });
  // đọc vị trí: chờ rùa đi xong mới trả lời (giống Python — lệnh chạy lần lượt)
  def('position pos', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); const p = getPen(); return new PyTuple([f(p.x), f(p.y)]); });
  def('xcor', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); return f(getPen().x); });
  def('ycor', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); return f(getPen().y); });
  def('heading', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); return f(getPen().heading); });
  def('distance', (a, k, n) => {
    world.flush();
    const p = getPen();
    let x, y;
    if (a.length === 1 && a[0] instanceof PyTuple) [x, y] = a[0].items.map((v) => num(n, v));
    else { argCount(n, a, 2, 2); x = num(n, a[0]); y = num(n, a[1]); }
    return f(Math.hypot(x - p.x, y - p.y));
  });
  def('shape', () => null);
  def('stamp', () => null);
  return d;
}

// cả tờ giấy (mức module và đối tượng Screen)
function screenFunctions(world) {
  const d = new Map();
  const def = (names, fn) => { for (const n of names.split(' ')) d.set(n, new PyBuiltin(n, (args, kwargs) => fn(args, kwargs || new Map(), n))); };
  def('bgcolor', (a, k, n) => {
    argCount(n, a, 0, 3);
    if (!a.length) return world.bg;
    world.bg = a.length === 3 ? turtleColor(new PyTuple(a)) : turtleColor(a[0]);
    world.used = true;
    world.version++;
    return null;
  });
  def('clear', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); world.items = []; world.version++; return null; });
  def('reset', (a, k, n) => { argCount(n, a, 0, 0); world.flush(); world.items = []; for (const p of world.pens) Object.assign(p, newPen(p.id)); world.version++; return null; });
  // không làm gì (có trong Python thật để giữ cửa sổ mở)
  for (const n of ['done', 'mainloop', 'exitonclick', 'bye', 'tracer', 'update', 'setup', 'title', 'colormode', 'listen', 'onkey', 'onclick']) def(n, () => null);
  return d;
}

// Module `turtle` gắn với một tờ giấy (world). onMotion(id): trả Suspension khi bước chưa xong (để chương trình chờ rùa đi).
export function makeTurtleModule(world) {
  const onMotion = (id) => (world.isDone(id) ? null : new Suspension('motion', { id }));
  const d = new Map([...penFunctions(world, () => world.pen(0), onMotion), ...screenFunctions(world)]);
  d.set('Turtle', new PyBuiltin('Turtle', (args) => {
    argCount('Turtle', args, 0, 0);
    const p = world.newTurtle();
    return new PyModule('Turtle', penFunctions(world, () => p, onMotion));
  }));
  d.set('Pen', d.get('Turtle'));
  d.set('Screen', new PyBuiltin('Screen', () => new PyModule('Screen', screenFunctions(world))));
  return new PyModule('turtle', d);
}

// Danh sách lệnh (cho gợi ý khi gõ và trang Trợ giúp)
export const TURTLE_API = [
  { name: 'forward', sig: 'forward(n)', vi: 'Đi tới n bước (vẽ nếu bút đang hạ)', en: 'Move forward n steps (draws if the pen is down)', example: 'turtle.forward(100)' },
  { name: 'backward', sig: 'backward(n)', vi: 'Đi lùi n bước', en: 'Move backward n steps', example: 'turtle.backward(50)' },
  { name: 'left', sig: 'left(độ)', vi: 'Quay trái (ngược chiều kim đồng hồ)', en: 'Turn left (counter-clockwise)', example: 'turtle.left(90)' },
  { name: 'right', sig: 'right(độ)', vi: 'Quay phải', en: 'Turn right', example: 'turtle.right(90)' },
  { name: 'goto', sig: 'goto(x, y)', vi: 'Đi thẳng tới điểm (x, y) — gốc (0, 0) ở giữa', en: 'Go to point (x, y) — (0, 0) is the centre', example: 'turtle.goto(50, -20)' },
  { name: 'setheading', sig: 'setheading(độ)', vi: 'Quay về hướng: 0 = phải, 90 = lên, 180 = trái, 270 = xuống', en: 'Face a direction: 0 = right, 90 = up, 180 = left, 270 = down', example: 'turtle.setheading(90)' },
  { name: 'circle', sig: 'circle(bán_kính, góc=360)', vi: 'Vẽ đường tròn (hoặc cung tròn) — tâm nằm bên trái rùa', en: 'Draw a circle (or an arc) — the centre is on the turtle\'s left', example: 'turtle.circle(50)' },
  { name: 'dot', sig: 'dot(cỡ, màu)', vi: 'Chấm một chấm tròn', en: 'Draw a round dot', example: 'turtle.dot(20, "red")' },
  { name: 'penup', sig: 'penup()', vi: 'Nhấc bút (đi mà không vẽ)', en: 'Lift the pen (move without drawing)', example: 'turtle.penup()' },
  { name: 'pendown', sig: 'pendown()', vi: 'Hạ bút (đi là vẽ)', en: 'Put the pen down (draw when moving)', example: 'turtle.pendown()' },
  { name: 'pensize', sig: 'pensize(n)', vi: 'Độ dày nét vẽ', en: 'Line thickness', example: 'turtle.pensize(4)' },
  { name: 'color', sig: 'color(màu_bút, màu_tô)', vi: 'Đổi màu bút (và màu tô)', en: 'Set the pen (and fill) colour', example: 'turtle.color("blue", "yellow")' },
  { name: 'pencolor', sig: 'pencolor(màu)', vi: 'Đổi màu bút', en: 'Set the pen colour', example: 'turtle.pencolor("red")' },
  { name: 'fillcolor', sig: 'fillcolor(màu)', vi: 'Đổi màu tô', en: 'Set the fill colour', example: 'turtle.fillcolor("gold")' },
  { name: 'begin_fill', sig: 'begin_fill()', vi: 'Bắt đầu tô màu hình sắp vẽ', en: 'Start filling the shape you are about to draw', example: 'turtle.begin_fill()' },
  { name: 'end_fill', sig: 'end_fill()', vi: 'Tô màu hình vừa vẽ', en: 'Fill the shape you just drew', example: 'turtle.end_fill()' },
  { name: 'speed', sig: 'speed(n)', vi: 'Tốc độ rùa: 1 (chậm) … 10 (nhanh), 0 = vẽ ngay', en: 'Turtle speed: 1 (slow) … 10 (fast), 0 = instant', example: 'turtle.speed(0)' },
  { name: 'write', sig: 'write(chữ)', vi: 'Viết chữ tại chỗ rùa đứng', en: 'Write text where the turtle is', example: 'turtle.write("Xin chào")' },
  { name: 'home', sig: 'home()', vi: 'Về giữa tờ giấy, quay sang phải', en: 'Go back to the centre, facing right', example: 'turtle.home()' },
  { name: 'hideturtle', sig: 'hideturtle()', vi: 'Giấu rùa đi', en: 'Hide the turtle', example: 'turtle.hideturtle()' },
  { name: 'bgcolor', sig: 'bgcolor(màu)', vi: 'Đổi màu nền tờ giấy', en: 'Set the paper colour', example: 'turtle.bgcolor("lightblue")' },
  { name: 'position', sig: 'position()', vi: 'Vị trí (x, y) của rùa', en: 'The turtle\'s (x, y) position', example: 'x, y = turtle.position()' },
  { name: 'heading', sig: 'heading()', vi: 'Hướng hiện tại của rùa (độ)', en: 'The turtle\'s current heading (degrees)', example: 'h = turtle.heading()' },
  { name: 'Turtle', sig: 'Turtle()', vi: 'Tạo thêm một rùa mới (có bút riêng)', en: 'Make another turtle (with its own pen)', example: 't = turtle.Turtle()' },
];
