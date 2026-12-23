// Bộ chạy chương trình sân khấu (Level 2). Chạy thẳng từ trạng thái khối (JSON), không phụ thuộc giao diện.
// - 30 khung hình / giây, đồng hồ mô phỏng (kết quả giống hệt nhau mỗi lần chạy — dùng để chấm bài).
// - Mỗi kịch bản là một "luồng" (generator): chạy tới khi phải chờ, hoặc hết một vòng lặp, rồi nhường lượt.
//   Vì vòng lặp nào cũng nhường lượt sau mỗi vòng, chương trình không bao giờ làm treo trang.
// - Tọa độ: tâm sân khấu là (0, 0), x từ -240 đến 240, y từ -180 đến 180; hướng 90° = sang phải, 0° = lên trên.
import { STAGE_W, STAGE_H, FPS, T_RANDOM, T_MOUSE, T_EDGE, T_MYSELF, T_STAGE, PEN_HEX, BY_TYPE, TTS_VOICES, TTS_LANGS } from './spec.js';
import { SOUNDS, costumeOf } from './library.js';
import { costumeList, costumeAt, backdropIds, soundInfo, emptyAssets } from './assets.js';

const HW = STAGE_W / 2, HH = STAGE_H / 2;
const rad = (d) => (d * Math.PI) / 180;
const STOP = { stop: true };
const CLONE_MAX = 300;

// khung bao của nhân vật (đã tính kích thước, xoay) trên tọa độ sân khấu
export function boundsOf(sp) {
  // sp.cos: danh sách trang phục đã tra (kể cả ảnh tự tạo); không có thì dùng trang phục thư viện
  const c = sp.cos ? costumeAt(sp.cos, sp.costume) : costumeOf(sp.lib, sp.costume);
  const k = sp.size / 100;
  // tâm xoay (mặc định giữa hình); toạ độ trên màn hình quanh tâm, trục y hướng xuống
  const cx = (c.cx === undefined ? c.w / 2 : c.cx) * k, cy = (c.cy === undefined ? c.h / 2 : c.cy) * k;
  let l = -cx, r = c.w * k - cx, t = -cy, b = c.h * k - cy;
  if (sp.rotation === 'left-right' && sp.dir < 0) [l, r] = [-r, -l];
  if (sp.rotation === 'all' && sp.dir !== 90) {
    const a = rad(sp.dir - 90), cs = Math.cos(a), sn = Math.sin(a);
    const xs = [l * cs - t * sn, r * cs - t * sn, l * cs - b * sn, r * cs - b * sn];
    const ys = [l * sn + t * cs, r * sn + t * cs, l * sn + b * cs, r * sn + b * cs];
    l = Math.min(...xs); r = Math.max(...xs); t = Math.min(...ys); b = Math.max(...ys);
  }
  return { l: sp.x + l, r: sp.x + r, b: sp.y - b, t: sp.y - t, w: r - l, h: b - t };
}

export function normDir(d) {
  let x = ((((d + 180) % 360) + 360) % 360) - 180;
  if (x === -180) x = 180;
  return Math.round(x * 1e6) / 1e6;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function toNum(v) {
  if (typeof v === 'number') return Number.isNaN(v) ? 0 : v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const s = String(v == null ? '' : v).trim();
  const n = Number(s);
  return s !== '' && Number.isFinite(n) ? n : 0;
}

export function toStr(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return v > 0 ? 'Infinity' : (v < 0 ? '-Infinity' : '0');
    return String(Math.round(v * 1e6) / 1e6);
  }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return String(v == null ? '' : v);
}

const numeric = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));
function compare(a, b) {
  if (numeric(a) && numeric(b)) return toNum(a) - toNum(b);
  const x = toStr(a).toLowerCase(), y = toStr(b).toLowerCase();
  return x < y ? -1 : (x > y ? 1 : 0);
}
const truthy = (v) => v === true || (typeof v === 'number' && v !== 0) || (typeof v === 'string' && v !== '' && v !== '0' && v.toLowerCase() !== 'false');
export const normMsg = (s) => String(s == null ? '' : s).trim().toLowerCase();
const round6 = (v) => Math.round(v * 1e6) / 1e6;

function compileScripts(blocks) {
  const out = [];
  for (const top of (blocks && blocks.blocks) || []) {
    const s = BY_TYPE[top.type];
    if (!s || s.kind !== 'hat') continue;
    const n = top.inputs && top.inputs.N && (top.inputs.N.block || top.inputs.N.shadow);
    out.push({
      id: top.id || `h${out.length}`,
      hat: s.op,
      key: top.fields && top.fields.KEY,
      msg: top.fields && top.fields.MSG,
      backdrop: top.fields && top.fields.BACKDROP,
      what: top.fields && top.fields.WHAT,
      seq: top.fields && top.fields.SEQ,
      nBlock: n || null,
      first: top.next && top.next.block,
    });
  }
  return out;
}

// "Khối của tôi": tên khối -> { tham số, thân }
function compileProcs(blocks) {
  const out = new Map();
  for (const top of (blocks && blocks.blocks) || []) {
    if (top.type !== 'procedures_defnoreturn') continue;
    const name = top.fields && top.fields.NAME;
    const params = ((top.extraState && top.extraState.params) || []).map((x) => x.name);
    out.set(String(name), { params, body: top.inputs && top.inputs.STACK && top.inputs.STACK.block });
  }
  return out;
}

const EFFECT_RANGE = { ghost: [0, 100], brightness: [-100, 100] };
const clampEffect = (e, v) => (e === 'color' ? ((v % 200) + 200) % 200 : (EFFECT_RANGE[e] ? Math.max(EFFECT_RANGE[e][0], Math.min(EFFECT_RANGE[e][1], v)) : Math.max(0, v)));
// màu bút (thang 0–100 như Scratch) -> hex
function penHex(pc) {
  const h = (((pc.color % 100) + 100) % 100) / 100 * 360, sat = Math.max(0, Math.min(100, pc.saturation)) / 100, v = Math.max(0, Math.min(100, pc.brightness)) / 100;
  const c = v * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((q) => Math.round((q + m) * 255).toString(16).padStart(2, '0')).join('');
}
function hexToPen(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = ((h * 60) + 360) % 360;
  return { color: h / 360 * 100, saturation: max ? d / max * 100 : 0, brightness: max * 100, transparency: 0 };
}

export class StageRuntime {
  // opts: seed, onSound(name), watch: [[tên nhân vật, tên nhân vật | "_edge_"], ...] (để chấm "đã chạm")
  constructor(project, opts = {}) {
    this.project = project;
    this.opts = opts;
    this.random = rng(opts.seed == null ? 1 : opts.seed);
    this.time = 0;
    this.frame = 0;
    this.timerStart = 0;
    this.threads = [];
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.penLines = [];
    this.penClears = 0;
    this.assets = project.assets || emptyAssets();
    this.backdrop = project.backdrop;
    this.varNames = new Map((project.variables || []).map((v) => [v.id, v.name]));
    this.vars = new Map((project.variables || []).filter((v) => v.type !== 'list').map((v) => [v.name, 0]));
    this.lists = new Map((project.variables || []).filter((v) => v.type === 'list').map((v) => [v.name, []]));
    this.monitors = new Set();
    this.listMonitors = new Set();
    this.answer = '';
    this.asking = null;
    this.tempo = 60;
    this.ttsLang = 'vi';      // Văn bản thành Tiếng nói: ngôn ngữ chung của dự án
    this.keySeq = [];         // Makey Makey: các phím mũi tên vừa bấm (để nhận "bấm … theo thứ tự")
    this.video = { state: opts.videoState || 'off', transparency: opts.videoTransparency ?? 50 };   // camera đang bật sẵn (phần mở rộng Cảm biến Video)
    this.gtState = new Map();
    this.layerTop = 0;
    this.nextId = 1;
    this.errors = [];
    this.watchKeys = opts.watch && opts.watch.length ? new Set(opts.watch.map(([a, b]) => a + '|' + b)) : null;
    this.sprites = (project.sprites || []).map((d) => this.instance(d));
    this.rec = { says: [], costumes: {}, sounds: [], broadcasts: [], received: {}, clones: 0, backdrops: [], track: {}, touches: {}, penLength: 0, sizes: {}, startAt: {} };
    for (const sp of this.sprites) {
      this.rec.track[sp.name] = [];
      this.rec.costumes[sp.name] = 0;
      this.rec.startAt[sp.name] = { x: sp.x, y: sp.y, size: sp.size };
    }
    this.record();
  }

  instance(d) {
    const cos = costumeList(d, this.assets);
    const n = cos.length;
    return {
      id: d.id, name: d.name, lib: d.lib, cos, ncost: n, costume: ((d.costume % n) + n) % n,
      x: d.x, y: d.y, dir: normDir(d.dir), size: d.size, visible: d.visible, rotation: d.rotation,
      layer: ++this.layerTop, say: null, penDown: false, penColor: PEN_HEX.blue, penSize: 1, pen: { color: 66.67, saturation: 100, brightness: 100, transparency: 0 },
      effects: {}, volume: 100, soundFx: { pitch: 0, pan: 0 }, instrument: 1, ttsVoice: 'alto', draggable: true,
      isClone: false, alive: true, scripts: compileScripts(d.blocks), procs: compileProcs(d.blocks),
    };
  }

  // ------------------------------------------------------------------ điều khiển
  start() {
    this.timerStart = this.time;
    for (const sp of this.sprites.slice()) for (const sc of sp.scripts) if (sc.hat === 'flag') this.startThread(sp, sc, true);
  }

  get running() { return this.threads.some((t) => !t.done); }

  // Bấm vào khối (như Scratch): chạy ngay chồng khối đó trên nhân vật (không cần khối bắt đầu). top: khối trên cùng (JSON),
  // khối mũ thì chạy phần thân. Bấm lại khi chồng khối đang chạy thì dừng nó. Trả về true nếu bắt đầu chạy.
  clickRun(spriteId, top) {
    const sp = this.sprites.find((x) => x.id === spriteId && !x.isClone) || this.sprites.find((x) => !x.isClone);
    if (!sp || !top) return false;
    const key = 'click:' + (top.id || 'stack');
    const existing = this.threads.find((t) => !t.done && t.sprite === sp && t.script.id === key);
    if (existing) { existing.done = true; return false; }
    const s = BY_TYPE[top.type];
    const first = s && s.kind === 'hat' ? (top.next && top.next.block) : top;
    if (!first) return false;
    const sc = { id: key, hat: 'click-run', first };
    const th = { sprite: sp, script: sc, done: false };
    th.gen = this.runStack(sp, first, th);
    this.threads.push(th);
    return true;
  }

  // Bấm vào khối báo giá trị (như Scratch): tính giá trị ngay trên nhân vật
  clickEval(spriteId, block) {
    const sp = this.sprites.find((x) => x.id === spriteId && !x.isClone) || this.sprites.find((x) => !x.isClone);
    if (!sp || !block) return '';
    try { return this.evalBlock(sp, block); } catch (e) { return ''; }
  }

  stopAll() {
    for (const t of this.threads) t.done = true;
    this.threads = [];
    this.sprites = this.sprites.filter((s) => !s.isClone);
  }

  step() {
    for (const sp of this.sprites.slice()) {
      for (const sc of sp.scripts) {
        if (sc.hat !== 'greater' && sc.hat !== 'video_motion') continue;
        const v = sc.hat === 'video_motion' ? this.videoMotion(null) : sc.what === 'loudness' ? this.loudness() : this.time - this.timerStart;
        const over = v > toNum(sc.nBlock ? this.evalBlock(sp, sc.nBlock) : 10);
        const key = sp.id + '|' + sc.id;
        if (over && !this.gtState.get(key)) this.startThread(sp, sc, false);
        this.gtState.set(key, over);
      }
    }
    for (let i = 0; i < this.threads.length; i++) {
      const th = this.threads[i];
      if (th.done) continue;
      this.cur = th;
      try {
        const r = th.gen.next();
        if (r.done) th.done = true;
      } catch (e) {
        th.done = true;
        if (e !== STOP) this.errors.push(e && e.message ? e.message : String(e));
      }
    }
    this.cur = null;
    if (this.threads.some((t) => t.done)) this.threads = this.threads.filter((t) => !t.done);
    this.frame++;
    this.time = round6(this.frame / FPS);
    this.record();
  }

  startThread(sp, sc, restart) {
    const existing = this.threads.find((t) => !t.done && t.sprite === sp && t.script === sc);
    if (existing) {
      if (!restart) return existing;
      existing.done = true;
    }
    const th = { sprite: sp, script: sc, done: false };
    th.gen = this.runStack(sp, sc.first, th);
    this.threads.push(th);
    if (sc.hat === 'receive') this.rec.received[sp.name] = (this.rec.received[sp.name] || 0) + 1;
    return th;
  }

  keyDown(key) {
    const k = String(key).toLowerCase();
    if (this.keys.has(k)) return;
    this.keys.add(k);
    for (const sp of this.sprites.slice()) for (const sc of sp.scripts) if ((sc.hat === 'key' || sc.hat === 'makey_key') && String(sc.key).toLowerCase() === k) this.startThread(sp, sc, false);
    // Makey Makey: "khi bấm … theo thứ tự" — so khớp đuôi chuỗi phím vừa bấm
    this.keySeq.push(k);
    if (this.keySeq.length > 12) this.keySeq.shift();
    const tail = this.keySeq.join(' ');
    for (const sp of this.sprites.slice()) for (const sc of sp.scripts) {
      if (sc.hat === 'makey_seq' && sc.seq && (tail === sc.seq || tail.endsWith(' ' + sc.seq))) this.startThread(sp, sc, false);
    }
  }

  // giữ phím: bàn phím tự lặp lại -> chạy lại các kịch bản 'khi bấm phím' (nếu đã chạy xong)
  keyRepeat(key) {
    const k = String(key).toLowerCase();
    if (!this.keys.has(k)) return;
    for (const sp of this.sprites.slice()) for (const sc of sp.scripts) if (sc.hat === 'key' && String(sc.key).toLowerCase() === k) this.startThread(sp, sc, false);
  }

  keyUp(key) { this.keys.delete(String(key).toLowerCase()); }

  setMouse(x, y) { this.mouse.x = x; this.mouse.y = y; }

  loudness() { return this.opts.loudness ? Math.round(this.opts.loudness()) : 0; }
  // Cảm biến Video: độ chuyển động (0–100) trên cả sân khấu (sp = null) hoặc trên nhân vật; hướng chuyển động (độ, 90 = sang phải)
  videoMotion(sp) { return this.video.state !== 'off' && this.opts.video ? Math.round(this.opts.video.motion(sp ? this.boundsFor(sp) : null)) : 0; }
  videoDirection(sp) { return this.video.state !== 'off' && this.opts.video ? Math.round(this.opts.video.direction(sp ? this.boundsFor(sp) : null)) : 90; }
  boundsFor(sp) { try { return boundsOf(sp); } catch (_) { return null; } }

  // câu trả lời cho khối "hỏi … và đợi"
  provideAnswer(text) {
    if (!this.asking) return;
    this.answer = String(text == null ? '' : text);
    this.asking.done = true;
    this.asking = null;
  }

  setBackdrop(id) {
    if (id === this.backdrop) return;
    this.backdrop = id;
    this.rec.backdrops.push({ t: this.time, id });
    for (const sp of this.sprites.slice()) for (const sc of sp.scripts) if (sc.hat === 'backdrop_switch' && sc.backdrop === id) this.startThread(sp, sc, true);
  }

  layerList() { return this.sprites.filter((x) => x.alive).sort((a, b) => a.layer - b.layer); }

  listOf(b) {
    const f = b.fields && b.fields.LIST;
    const id = f && typeof f === 'object' ? f.id : f;
    const name = this.varNames.get(id) || (f && f.name) || String(id || '');
    if (!this.lists.has(name)) this.lists.set(name, []);
    return { name, list: this.lists.get(name) };
  }

  // biến / tham số: tham số của "khối của tôi" đang chạy được ưu tiên
  localValue(name) {
    const th = this.cur;
    const fr = th && th.frames && th.frames[th.frames.length - 1];
    return fr && fr.has(name) ? { v: fr.get(name) } : null;
  }

  // chạm màu: nét bút / dấu đóng có màu này nằm trong khung nhân vật
  touchingColor(sp, color) {
    const hex = PEN_HEX[color] || color;
    const b = this.bounds(sp);
    return this.penLines.some((l) => !l.stamp && l.color === hex && Math.max(l.x1, l.x2) >= b.l && Math.min(l.x1, l.x2) <= b.r && Math.max(l.y1, l.y2) >= b.b && Math.min(l.y1, l.y2) <= b.t);
  }

  // bấm chuột lên sân khấu: nhân vật trên cùng ở chỗ bấm nhận sự kiện "khi bấm vào nhân vật này"
  click(x, y) {
    this.setMouse(x, y);
    const hit = this.spriteAt(x, y);
    if (hit) for (const sc of hit.scripts) if (sc.hat === 'click') this.startThread(hit, sc, false);
    return hit;
  }

  spriteAt(x, y) {
    const list = this.sprites.filter((s) => s.alive && s.visible).sort((a, b) => b.layer - a.layer);
    for (const s of list) {
      const b = this.bounds(s);
      if (x >= b.l && x <= b.r && y >= b.b && y <= b.t) return s;
    }
    return null;
  }

  // ------------------------------------------------------------------ hình học
  bounds(sp) { return boundsOf(sp); }

  touching(sp, target) {
    const r = this.touchTest(sp, target);
    // va chạm do chính chương trình phát hiện cũng được ghi lại (kể cả khi ngay sau đó nhân vật bị dời đi)
    if (r && this.watchKeys) this.noteTouch(sp.name, target);
    if (r && this.watchKeys && typeof target === 'string') { /* chiều ngược lại: B chạm A */ if (this.watchKeys.has(target + '|' + sp.name)) this.noteTouch(target, sp.name); }
    return r;
  }

  noteTouch(a, b) {
    const key = a + '|' + b;
    if (this.watchKeys.has(key) && this.rec.touches[key] === undefined) this.rec.touches[key] = this.time;
  }

  touchTest(sp, target) {
    if (!sp.visible || !sp.alive) return false;
    const b = this.bounds(sp);
    if (target === T_EDGE) return b.l < -HW || b.r > HW || b.b < -HH || b.t > HH;
    if (target === T_MOUSE) return this.mouse.x >= b.l && this.mouse.x <= b.r && this.mouse.y >= b.b && this.mouse.y <= b.t;
    const shrink = (r) => ({ l: r.l + r.w * 0.1, r: r.r - r.w * 0.1, b: r.b + r.h * 0.1, t: r.t - r.h * 0.1 });
    const a = shrink(b);
    for (const o of this.sprites) {
      if (o === sp || !o.alive || !o.visible || o.name !== target) continue;
      const c = shrink(this.bounds(o));
      if (a.l < c.r && a.r > c.l && a.b < c.t && a.t > c.b) return true;
    }
    return false;
  }

  // giữ nhân vật luôn còn một phần trên sân khấu
  fence(sp) {
    const b = this.bounds(sp);
    const inset = Math.min(15, Math.floor(Math.min(b.w, b.h) / 2));
    sp.x = Math.max(-HW + inset - b.w / 2, Math.min(HW - inset + b.w / 2, sp.x));
    sp.y = Math.max(-HH + inset - b.h / 2, Math.min(HH - inset + b.h / 2, sp.y));
  }

  moveTo(sp, x, y) {
    const x0 = sp.x, y0 = sp.y;
    sp.x = round6(x);
    sp.y = round6(y);
    this.fence(sp);
    if (sp.penDown && (sp.x !== x0 || sp.y !== y0)) this.penLine(sp, x0, y0, sp.x, sp.y);
  }

  penLine(sp, x1, y1, x2, y2) {
    this.penLines.push({ x1, y1, x2, y2, color: sp.penColor, size: sp.penSize, alpha: sp.penAlpha === undefined ? 1 : sp.penAlpha });
    this.rec.penLength += Math.hypot(x2 - x1, y2 - y1);
  }

  targetPoint(sp, target) {
    if (target === T_RANDOM) return [Math.round(this.random() * STAGE_W - HW), Math.round(this.random() * STAGE_H - HH)];
    if (target === T_MOUSE) return [this.mouse.x, this.mouse.y];
    const o = this.sprites.find((s) => s.alive && !s.isClone && s.name === target);
    return o ? [o.x, o.y] : null;
  }

  bounce(sp) {
    const b = this.bounds(sp);
    let dx = Math.sin(rad(sp.dir)), dy = Math.cos(rad(sp.dir));
    let hit = false;
    if (b.l < -HW) { dx = Math.abs(dx); sp.x += -HW - b.l; hit = true; } else if (b.r > HW) { dx = -Math.abs(dx); sp.x -= b.r - HW; hit = true; }
    if (b.b < -HH) { dy = Math.abs(dy); sp.y += -HH - b.b; hit = true; } else if (b.t > HH) { dy = -Math.abs(dy); sp.y -= b.t - HH; hit = true; }
    if (hit) sp.dir = normDir((Math.atan2(dx, dy) * 180) / Math.PI);
  }

  // ------------------------------------------------------------------ giá trị
  val(sp, inp) {
    if (!inp) return 0;
    const b = inp.block || inp.shadow;
    return b ? this.evalBlock(sp, b) : 0;
  }
  num(sp, b, name) { return toNum(this.val(sp, b.inputs && b.inputs[name])); }
  str(sp, b, name) { return toStr(this.val(sp, b.inputs && b.inputs[name])); }
  cond(sp, b, name) {
    const inp = b.inputs && b.inputs[name];
    return !!(inp && inp.block && truthy(this.evalBlock(sp, inp.block)));
  }
  varName(b) {
    const f = b.fields && b.fields.VAR;
    const id = f && typeof f === 'object' ? f.id : f;
    return this.varNames.get(id) || (f && f.name) || String(id || '');
  }

  evalBlock(sp, b) {
    const f = b.fields || {};
    switch (b.type) {
      case 'math_number': return toNum(f.NUM);
      case 'text': return String(f.TEXT == null ? '' : f.TEXT);
      case 'logic_boolean': return f.BOOL === 'TRUE';
      case 'math_arithmetic': {
        const a = this.num(sp, b, 'A'), c = this.num(sp, b, 'B');
        switch (f.OP) {
          case 'MINUS': return a - c;
          case 'MULTIPLY': return a * c;
          case 'DIVIDE': return c === 0 ? (a === 0 ? 0 : (a > 0 ? Infinity : -Infinity)) : a / c;
          case 'POWER': return a ** c;
          default: return a + c;
        }
      }
      case 'math_random_int': {
        let lo = this.num(sp, b, 'FROM'), hi = this.num(sp, b, 'TO');
        if (lo > hi) [lo, hi] = [hi, lo];
        if (Number.isInteger(lo) && Number.isInteger(hi)) return lo + Math.floor(this.random() * (hi - lo + 1));
        return round6(lo + this.random() * (hi - lo));
      }
      case 'math_modulo': {
        const a = this.num(sp, b, 'DIVIDEND'), d = this.num(sp, b, 'DIVISOR');
        return d === 0 ? 0 : ((a % d) + d) % d;
      }
      case 'math_round': {
        const v = this.num(sp, b, 'NUM');
        return f.OP === 'ROUNDUP' ? Math.ceil(v) : (f.OP === 'ROUNDDOWN' ? Math.floor(v) : Math.round(v));
      }
      case 'logic_compare': {
        const c = compare(this.val(sp, b.inputs && b.inputs.A), this.val(sp, b.inputs && b.inputs.B));
        switch (f.OP) {
          case 'NEQ': return c !== 0;
          case 'LT': return c < 0;
          case 'LTE': return c <= 0;
          case 'GT': return c > 0;
          case 'GTE': return c >= 0;
          default: return c === 0;
        }
      }
      case 'logic_operation': return f.OP === 'OR' ? this.cond(sp, b, 'A') || this.cond(sp, b, 'B') : this.cond(sp, b, 'A') && this.cond(sp, b, 'B');
      case 'logic_negate': return !this.cond(sp, b, 'BOOL');
      case 'variables_get': { const n = this.varName(b); const loc = this.localValue(n); if (loc) return loc.v; return this.vars.has(n) ? this.vars.get(n) : 0; }
      case 'st_join': return this.str(sp, b, 'A') + this.str(sp, b, 'B');
      case 'text_join': {
        let s = '';
        for (let i = 0; b.inputs && b.inputs['ADD' + i] !== undefined; i++) s += toStr(this.val(sp, b.inputs['ADD' + i]));
        return s;
      }
      case 'st_x': return round6(sp.x);
      case 'st_y': return round6(sp.y);
      case 'st_direction': return sp.dir;
      case 'st_costume_number': return sp.costume + 1;
      case 'st_size': return Math.round(sp.size);
      case 'st_touching': return this.touching(sp, f.TARGET);
      case 'st_key_pressed': return this.keys.has(String(f.KEY).toLowerCase());
      case 'st_mouse_down': return this.mouse.down;
      case 'st_mouse_x': return Math.round(this.mouse.x);
      case 'st_mouse_y': return Math.round(this.mouse.y);
      case 'st_distance_to': {
        const p = this.targetPoint(sp, f.TARGET === T_RANDOM ? T_MOUSE : f.TARGET);
        return p ? round6(Math.hypot(p[0] - sp.x, p[1] - sp.y)) : 10000;
      }
      case 'st_timer': return round6(this.time - this.timerStart);
      // ---- Scratch 3 (bản 2.21)
      case 'st_costume_of': return f.WHAT === 'name' ? String((sp.cos && sp.cos[sp.costume] && (sp.cos[sp.costume].name || sp.cos[sp.costume].key)) || sp.costume + 1) : sp.costume + 1;
      case 'st_backdrop_of': { const ids = backdropIds(this.assets); return f.WHAT === 'name' ? String(this.backdrop) : ids.indexOf(this.backdrop) + 1; }
      case 'st_volume': return sp.volume;
      case 'st_touching_color': return this.touchingColor(sp, f.COLOR);
      case 'st_color_touching': return this.touchingColor(sp, f.COLOR2);
      case 'st_answer': return this.answer;
      case 'st_loudness': return this.loudness();
      case 'st_of': {
        const prop = f.PROP;
        if (f.TARGET === T_STAGE || !f.TARGET) {
          const ids = backdropIds(this.assets);
          return prop === 'backdrop #' ? ids.indexOf(this.backdrop) + 1 : prop === 'backdrop name' ? String(this.backdrop) : prop === 'volume' ? 100 : 0;
        }
        const o = this.sprites.find((x) => x.alive && !x.isClone && x.name === f.TARGET);
        if (!o) return 0;
        return { 'x position': round6(o.x), 'y position': round6(o.y), direction: o.dir, 'costume #': o.costume + 1, 'costume name': String((o.cos && o.cos[o.costume] && (o.cos[o.costume].name || o.cos[o.costume].key)) || o.costume + 1), size: Math.round(o.size), volume: o.volume }[prop] ?? 0;
      }
      case 'st_current': {
        const d = new Date();
        return { year: d.getFullYear(), month: d.getMonth() + 1, date: d.getDate(), dayofweek: d.getDay() + 1, hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() }[f.WHAT] ?? 0;
      }
      case 'st_days_since': return round6((Date.now() - Date.UTC(2000, 0, 1)) / 86400000);
      case 'st_username': return String(this.opts.username || '');
      case 'st_add': return this.num(sp, b, 'A') + this.num(sp, b, 'B');
      case 'st_sub': return this.num(sp, b, 'A') - this.num(sp, b, 'B');
      case 'st_mul': return this.num(sp, b, 'A') * this.num(sp, b, 'B');
      case 'st_div': { const a = this.num(sp, b, 'A'), c = this.num(sp, b, 'B'); return c === 0 ? (a === 0 ? 0 : (a > 0 ? Infinity : -Infinity)) : a / c; }
      case 'st_random': {
        const a = this.num(sp, b, 'FROM'), c = this.num(sp, b, 'TO');
        const lo = Math.min(a, c), hi = Math.max(a, c);
        const ints = Number.isInteger(a) && Number.isInteger(c);
        return ints ? lo + Math.floor(this.random() * (hi - lo + 1)) : round6(lo + this.random() * (hi - lo));
      }
      case 'st_gt': return compare(this.val(sp, b.inputs && b.inputs.A), this.val(sp, b.inputs && b.inputs.B)) > 0;
      case 'st_lt': return compare(this.val(sp, b.inputs && b.inputs.A), this.val(sp, b.inputs && b.inputs.B)) < 0;
      case 'st_eq': return compare(this.val(sp, b.inputs && b.inputs.A), this.val(sp, b.inputs && b.inputs.B)) === 0;
      case 'st_and': return this.cond(sp, b, 'A') && this.cond(sp, b, 'B');
      case 'st_or': return this.cond(sp, b, 'A') || this.cond(sp, b, 'B');
      case 'st_not': return !this.cond(sp, b, 'A');
      case 'st_letter': { const t = this.str(sp, b, 'TEXT'); const i = Math.floor(this.num(sp, b, 'N')); return i >= 1 && i <= t.length ? t[i - 1] : ''; }
      case 'st_length': return this.str(sp, b, 'TEXT').length;
      case 'st_contains': return this.str(sp, b, 'TEXT').toLowerCase().includes(this.str(sp, b, 'PART').toLowerCase());
      case 'st_mod': { const a = this.num(sp, b, 'A'), c = this.num(sp, b, 'B'); return c === 0 ? NaN : a - c * Math.floor(a / c); }
      case 'st_round': return Math.round(this.num(sp, b, 'A'));
      case 'st_mathop': {
        const a = this.num(sp, b, 'A');
        const r = { abs: Math.abs(a), floor: Math.floor(a), ceiling: Math.ceil(a), sqrt: Math.sqrt(a), sin: Math.sin(rad(a)), cos: Math.cos(rad(a)), tan: Math.tan(rad(a)),
          asin: Math.asin(a) * 180 / Math.PI, acos: Math.acos(a) * 180 / Math.PI, atan: Math.atan(a) * 180 / Math.PI, ln: Math.log(a), log: Math.log10(a), 'e ^': Math.exp(a), '10 ^': 10 ** a }[f.FN];
        return r === undefined ? 0 : round6(r);
      }
      case 'st_list_item': { const { list } = this.listOf(b); const i = Math.floor(this.num(sp, b, 'N')); return i >= 1 && i <= list.length ? list[i - 1] : ''; }
      case 'st_list_index': { const { list } = this.listOf(b); const v = this.str(sp, b, 'ITEM').toLowerCase(); return list.findIndex((x) => toStr(x).toLowerCase() === v) + 1; }
      case 'st_list_length': return this.listOf(b).list.length;
      case 'st_list_contains': { const { list } = this.listOf(b); const v = this.str(sp, b, 'ITEM').toLowerCase(); return list.some((x) => toStr(x).toLowerCase() === v); }
      case 'st_list_get': return this.listOf(b).list.map(toStr).join(' ');
      case 'st_tempo': return this.tempo;
      case 'st_video_sense': {
        const target = f.SUBJECT === 'stage' ? null : sp;
        return f.ATTR === 'direction' ? this.videoDirection(target) : this.videoMotion(target);
      }
      case 'st_makey_pressed': return this.keys.has(String(f.KEY).toLowerCase());
      default: return 0;
    }
  }

  // ------------------------------------------------------------------ lệnh
  * runStack(sp, block, th) {
    let b = block;
    while (b) {
      yield* this.exec(sp, b, th);
      b = b.next && b.next.block;
    }
  }

  stmtInput(b, name) { const i = b.inputs && b.inputs[name]; return i && i.block; }

  * waitSecs(secs) {
    const end = this.time + Math.max(0, secs);
    do { yield; } while (this.time < end - 1e-9);
  }

  setCostume(sp, idx) {
    const n = sp.ncost;
    const c = ((Math.round(idx) % n) + n) % n;
    if (c !== sp.costume) {
      sp.costume = c;
      if (!sp.isClone) this.rec.costumes[sp.name] = (this.rec.costumes[sp.name] || 0) + 1;
      this.fence(sp);
    }
  }

  say(sp, text, kind) {
    const t = toStr(text);
    sp.say = t === '' ? null : { text: t, kind };
    if (t !== '') this.rec.says.push({ t: this.time, sprite: sp.name, text: t, kind });
    return sp.say;
  }

  * exec(sp, b, th) {
    const f = b.fields || {};
    switch (b.type) {
      // ---- chuyển động
      case 'st_move': {
        const n = this.num(sp, b, 'STEPS');
        this.moveTo(sp, sp.x + n * Math.sin(rad(sp.dir)), sp.y + n * Math.cos(rad(sp.dir)));
        return;
      }
      case 'st_turn_right': sp.dir = normDir(sp.dir + this.num(sp, b, 'DEG')); return;
      case 'st_turn_left': sp.dir = normDir(sp.dir - this.num(sp, b, 'DEG')); return;
      case 'st_goto_xy': this.moveTo(sp, this.num(sp, b, 'X'), this.num(sp, b, 'Y')); return;
      case 'st_goto': { const p = this.targetPoint(sp, f.TARGET); if (p) this.moveTo(sp, p[0], p[1]); return; }
      case 'st_glide_xy': case 'st_glide_to': {
        const secs = this.num(sp, b, 'SECS');
        const p = b.type === 'st_glide_xy' ? [this.num(sp, b, 'X'), this.num(sp, b, 'Y')] : this.targetPoint(sp, f.TARGET);
        if (!p) return;
        const x0 = sp.x, y0 = sp.y;
        const frames = Math.max(1, Math.round(secs * FPS));
        for (let i = 1; i <= frames; i++) {
          yield;
          this.moveTo(sp, x0 + ((p[0] - x0) * i) / frames, y0 + ((p[1] - y0) * i) / frames);
        }
        return;
      }
      case 'st_point_dir': sp.dir = normDir(this.num(sp, b, 'DIR')); return;
      case 'st_point_towards': {
        const p = this.targetPoint(sp, f.TARGET === T_RANDOM ? T_MOUSE : f.TARGET);
        if (p && (p[0] !== sp.x || p[1] !== sp.y)) sp.dir = normDir((Math.atan2(p[0] - sp.x, p[1] - sp.y) * 180) / Math.PI);
        return;
      }
      case 'st_change_x': this.moveTo(sp, sp.x + this.num(sp, b, 'N'), sp.y); return;
      case 'st_set_x': this.moveTo(sp, this.num(sp, b, 'N'), sp.y); return;
      case 'st_change_y': this.moveTo(sp, sp.x, sp.y + this.num(sp, b, 'N')); return;
      case 'st_set_y': this.moveTo(sp, sp.x, this.num(sp, b, 'N')); return;
      case 'st_bounce': this.bounce(sp); return;
      case 'st_rotation_style': sp.rotation = ['all', 'left-right', 'none'].includes(f.STYLE) ? f.STYLE : 'all'; return;

      // ---- hiển thị
      case 'st_say_secs': case 'st_think_secs': {
        const bubble = this.say(sp, this.val(sp, b.inputs && b.inputs.TEXT), b.type === 'st_say_secs' ? 'say' : 'think');
        yield* this.waitSecs(this.num(sp, b, 'SECS'));
        if (sp.say === bubble) sp.say = null;
        return;
      }
      case 'st_say': this.say(sp, this.val(sp, b.inputs && b.inputs.TEXT), 'say'); return;
      case 'st_think': this.say(sp, this.val(sp, b.inputs && b.inputs.TEXT), 'think'); return;
      case 'st_costume': this.setCostume(sp, this.num(sp, b, 'N') - 1); return;
      case 'st_next_costume': this.setCostume(sp, sp.costume + 1); return;
      case 'st_backdrop': if (backdropIds(this.assets).includes(f.BACKDROP)) this.setBackdrop(f.BACKDROP); return;
      case 'st_next_backdrop': {
        const ids = backdropIds(this.assets);
        this.setBackdrop(ids[(ids.indexOf(this.backdrop) + 1) % ids.length]);
        return;
      }
      case 'st_change_size': sp.size = Math.max(5, Math.min(500, sp.size + this.num(sp, b, 'N'))); this.fence(sp); return;
      case 'st_set_size': sp.size = Math.max(5, Math.min(500, this.num(sp, b, 'N'))); this.fence(sp); return;
      case 'st_show': sp.visible = true; return;
      case 'st_hide': sp.visible = false; return;
      case 'st_front': sp.layer = ++this.layerTop; return;
      case 'st_switch_costume': {
        const v = String(f.COSTUME == null ? '1' : f.COSTUME);
        const byName = (sp.cos || []).findIndex((c) => c && (c.name === v || c.key === v));
        this.setCostume(sp, byName >= 0 ? byName : toNum(v) - 1);
        return;
      }
      case 'st_effect_change': { const e = f.EFFECT; sp.effects = { ...sp.effects, [e]: clampEffect(e, (sp.effects[e] || 0) + this.num(sp, b, 'N')) }; return; }
      case 'st_effect_set': { const e = f.EFFECT; sp.effects = { ...sp.effects, [e]: clampEffect(e, this.num(sp, b, 'N')) }; return; }
      case 'st_effect_clear': sp.effects = {}; return;
      case 'st_layer_go':
        if (f.WHERE === 'back') sp.layer = Math.min(...this.layerList().map((x) => x.layer)) - 1;
        else sp.layer = ++this.layerTop;
        return;
      case 'st_layer_move': {
        const list = this.layerList();
        const i = list.indexOf(sp);
        const n = Math.round(this.num(sp, b, 'N')) * (f.DIR === 'backward' ? -1 : 1);
        const j = Math.max(0, Math.min(list.length - 1, i + n));
        list.splice(i, 1);
        list.splice(j, 0, sp);
        list.forEach((x, k) => { x.layer = k + 1; });
        this.layerTop = list.length;
        return;
      }

      // ---- âm thanh
      case 'st_play': case 'st_play_wait': {
        // âm thanh thư viện hoặc âm thanh tự ghi ("snd:<mã>")
        const info = soundInfo(f.SOUND, this.assets);
        const name = info ? f.SOUND : 'pop';
        this.rec.sounds.push({ t: this.time, sprite: sp.name, name });
        if (this.opts.onSound) this.opts.onSound(name, info && info.src ? info : null, { volume: sp.volume, pitch: sp.soundFx.pitch, pan: sp.soundFx.pan });
        if (b.type === 'st_play_wait') yield* this.waitSecs((info || SOUNDS.pop).dur);
        return;
      }

      case 'st_stop_sounds': if (this.opts.onStopSounds) this.opts.onStopSounds(); return;
      case 'st_sound_effect_change': { const e = f.EFFECT === 'pan' ? 'pan' : 'pitch'; const lim = e === 'pan' ? 100 : 360; sp.soundFx = { ...sp.soundFx, [e]: Math.max(-lim, Math.min(lim, sp.soundFx[e] + this.num(sp, b, 'N'))) }; return; }
      case 'st_sound_effect_set': { const e = f.EFFECT === 'pan' ? 'pan' : 'pitch'; const lim = e === 'pan' ? 100 : 360; sp.soundFx = { ...sp.soundFx, [e]: Math.max(-lim, Math.min(lim, this.num(sp, b, 'N'))) }; return; }
      case 'st_sound_effects_clear': sp.soundFx = { pitch: 0, pan: 0 }; return;
      case 'st_volume_change': sp.volume = Math.max(0, Math.min(100, sp.volume + this.num(sp, b, 'N'))); return;
      case 'st_volume_set': sp.volume = Math.max(0, Math.min(100, this.num(sp, b, 'N'))); return;

      // ---- âm nhạc (tiện ích Music)
      case 'st_drum': {
        const beats = Math.max(0, this.num(sp, b, 'BEATS'));
        if (this.opts.onDrum) this.opts.onDrum(Math.max(1, Math.min(18, Math.round(toNum(f.DRUM)))), { volume: sp.volume });
        this.rec.sounds.push({ t: this.time, sprite: sp.name, name: 'drum:' + f.DRUM });
        yield* this.waitSecs(beats * 60 / this.tempo);
        return;
      }
      case 'st_rest': yield* this.waitSecs(Math.max(0, this.num(sp, b, 'BEATS')) * 60 / this.tempo); return;
      case 'st_note': {
        const secs = Math.max(0, this.num(sp, b, 'BEATS')) * 60 / this.tempo;
        const note = Math.max(0, Math.min(130, this.num(sp, b, 'NOTE')));
        if (this.opts.onNote) this.opts.onNote(note, secs, sp.instrument, { volume: sp.volume });
        this.rec.sounds.push({ t: this.time, sprite: sp.name, name: 'note:' + note });
        yield* this.waitSecs(secs);
        return;
      }
      case 'st_instrument': sp.instrument = Math.max(1, Math.min(21, Math.round(toNum(f.INST)))); return;
      case 'st_tempo_set': this.tempo = Math.max(20, Math.min(500, this.num(sp, b, 'N'))); return;
      case 'st_tempo_change': this.tempo = Math.max(20, Math.min(500, this.tempo + this.num(sp, b, 'N'))); return;

      // ---- Văn bản thành Tiếng nói: đọc to rồi mới chạy khối tiếp theo
      case 'st_tts_speak': {
        const text = this.str(sp, b, 'TEXT').slice(0, 200);
        this.rec.sounds.push({ t: this.time, sprite: sp.name, name: 'tts:' + text });
        if (!text.trim()) return;
        if (this.opts.onSpeak) {
          const req = { done: false };
          this.opts.onSpeak(text, { voice: sp.ttsVoice, lang: this.ttsLang }, () => { req.done = true; });
          const until = this.time + 20;   // phòng khi trình duyệt không báo đọc xong
          while (!req.done && this.time < until) yield;
        } else yield* this.waitSecs(Math.min(8, 0.4 + text.length * 0.07));
        return;
      }
      case 'st_tts_voice': sp.ttsVoice = TTS_VOICES.includes(f.VOICE) ? f.VOICE : 'alto'; return;
      case 'st_tts_lang': this.ttsLang = TTS_LANGS.includes(f.LANG) ? f.LANG : 'vi'; return;
      // ---- Cảm biến Video
      case 'st_video_toggle': {
        this.video.state = ['off', 'on', 'flipped'].includes(f.STATE) ? f.STATE : 'on';
        if (this.opts.onVideo) this.opts.onVideo(this.video.state, this.video.transparency);
        return;
      }
      case 'st_video_transparency': {
        this.video.transparency = Math.max(0, Math.min(100, this.num(sp, b, 'N')));
        if (this.opts.onVideo) this.opts.onVideo(this.video.state, this.video.transparency);
        return;
      }

      // ---- khối của tôi
      case 'procedures_callnoreturn': {
        const name = b.extraState && b.extraState.name;
        const def = sp.procs && sp.procs.get(String(name));
        if (!def || !def.body) return;
        const frame = new Map();
        def.params.forEach((pn, i) => frame.set(pn, this.val(sp, b.inputs && b.inputs['ARG' + i])));
        (th.frames || (th.frames = [])).push(frame);
        if (th.frames.length > 200) { th.frames.pop(); return; }
        try { yield* this.runStack(sp, def.body, th); } finally { th.frames.pop(); }
        return;
      }

      // ---- sự kiện
      case 'st_broadcast': case 'st_broadcast_wait': {
        const key = normMsg(f.MSG);
        this.rec.broadcasts.push({ t: this.time, sprite: sp.name, msg: String(f.MSG || '') });
        const started = [];
        for (const o of this.sprites.slice()) for (const sc of o.scripts) if (sc.hat === 'receive' && normMsg(sc.msg) === key) started.push(this.startThread(o, sc, true));
        if (b.type === 'st_broadcast_wait') { do { yield; } while (started.some((t) => !t.done)); }
        return;
      }

      // ---- điều khiển
      case 'st_wait': yield* this.waitSecs(this.num(sp, b, 'SECS')); return;
      case 'st_repeat': {
        const n = Math.round(this.num(sp, b, 'TIMES'));
        for (let i = 0; i < n; i++) { yield* this.runStack(sp, this.stmtInput(b, 'DO'), th); yield; }
        return;
      }
      case 'st_forever': for (;;) { yield* this.runStack(sp, this.stmtInput(b, 'DO'), th); yield; }
      case 'st_if': if (this.cond(sp, b, 'COND')) yield* this.runStack(sp, this.stmtInput(b, 'DO'), th); return;
      case 'st_if_else': yield* this.runStack(sp, this.stmtInput(b, this.cond(sp, b, 'COND') ? 'DO' : 'ELSE'), th); return;
      case 'st_wait_until': while (!this.cond(sp, b, 'COND')) yield; return;
      case 'st_repeat_until': while (!this.cond(sp, b, 'COND')) { yield* this.runStack(sp, this.stmtInput(b, 'DO'), th); yield; } return;
      case 'st_stop':
        if (f.WHAT === 'this') throw STOP;
        if (f.WHAT === 'other') { for (const t of this.threads) if (t.sprite === sp && t !== th) t.done = true; return; }
        this.stopAll();
        throw STOP;
      case 'st_create_clone': this.createClone(sp, f.TARGET); return;
      case 'st_delete_clone':
        if (sp.isClone) { this.deleteClone(sp); throw STOP; }
        return;

      // ---- cảm biến
      case 'st_reset_timer': this.timerStart = this.time; return;
      case 'st_ask': {
        const q = this.str(sp, b, 'TEXT');
        while (this.asking) yield;          // mỗi lần chỉ một câu hỏi
        const req = { done: false, sprite: sp.name, text: q };
        this.asking = req;
        if (q) this.say(sp, q, 'say');
        if (this.opts.onAsk) this.opts.onAsk(q, sp.name);
        else if (this.opts.autoAnswer !== undefined) this.provideAnswer(this.opts.autoAnswer);
        while (!req.done) yield;
        if (q && sp.say && sp.say.text === q) sp.say = null;
        return;
      }
      case 'st_set_drag': sp.draggable = f.MODE !== 'not draggable'; return;

      // ---- biến
      case 'variables_set': this.vars.set(this.varName(b), this.val(sp, b.inputs && b.inputs.VALUE)); return;
      case 'math_change': { const n = this.varName(b); this.vars.set(n, toNum(this.vars.get(n)) + this.num(sp, b, 'DELTA')); return; }
      case 'st_show_var': this.monitors.add(this.varName(b)); return;
      case 'st_hide_var': this.monitors.delete(this.varName(b)); return;
      case 'st_list_add': { const { list } = this.listOf(b); if (list.length < 200000) list.push(this.val(sp, b.inputs && b.inputs.ITEM)); return; }
      case 'st_list_delete': { const { list } = this.listOf(b); const i = Math.floor(this.num(sp, b, 'N')); if (i >= 1 && i <= list.length) list.splice(i - 1, 1); return; }
      case 'st_list_clear': this.listOf(b).list.length = 0; return;
      case 'st_list_insert': { const { list } = this.listOf(b); const i = Math.floor(this.num(sp, b, 'N')); if (i >= 1 && i <= list.length + 1) list.splice(i - 1, 0, this.val(sp, b.inputs && b.inputs.ITEM)); return; }
      case 'st_list_replace': { const { list } = this.listOf(b); const i = Math.floor(this.num(sp, b, 'N')); if (i >= 1 && i <= list.length) list[i - 1] = this.val(sp, b.inputs && b.inputs.ITEM); return; }
      case 'st_list_show': this.listMonitors.add(this.listOf(b).name); return;
      case 'st_list_hide': this.listMonitors.delete(this.listOf(b).name); return;

      // ---- bút vẽ
      case 'st_pen_down': sp.penDown = true; this.penLine(sp, sp.x, sp.y, sp.x, sp.y); return;
      case 'st_pen_up': sp.penDown = false; return;
      case 'st_pen_color': sp.penColor = PEN_HEX[f.COLOR] || PEN_HEX.blue; sp.pen = hexToPen(sp.penColor); return;
      case 'st_pen_param_change': case 'st_pen_param_set': {
        const k = ['color', 'saturation', 'brightness', 'transparency'].includes(f.PARAM) ? f.PARAM : 'color';
        const v = this.num(sp, b, 'N');
        const pen = { ...(sp.pen || hexToPen(sp.penColor)) };
        pen[k] = b.type === 'st_pen_param_change' ? pen[k] + v : v;
        if (k !== 'color') pen[k] = Math.max(0, Math.min(100, pen[k]));
        sp.pen = pen;
        sp.penColor = penHex(pen);
        sp.penAlpha = 1 - pen.transparency / 100;
        return;
      }
      case 'st_pen_size_change': sp.penSize = Math.max(1, Math.min(1200, sp.penSize + this.num(sp, b, 'N'))); return;
      case 'st_stamp': {
        const c = sp.cos ? sp.cos[sp.costume] : null;
        this.penLines.push({ stamp: true, lib: sp.lib, costume: sp.costume, cosKey: c && c.key, x: sp.x, y: sp.y, dir: sp.dir, size: sp.size, rotation: sp.rotation, effects: { ...sp.effects }, spriteId: sp.id });
        return;
      }
      case 'st_pen_size': sp.penSize = Math.max(1, Math.min(1200, this.num(sp, b, 'N'))); return;
      case 'st_pen_clear': this.penLines = []; this.penClears++; return;
      default:
    }
  }

  createClone(src, target) {
    if (this.sprites.filter((s) => s.isClone).length >= CLONE_MAX) return;
    const base = !target || target === T_MYSELF ? src : this.sprites.find((s) => s.alive && !s.isClone && s.name === target);
    if (!base) return;
    const c = { ...base, id: `${base.id}~${this.nextId++}`, isClone: true, alive: true, say: null, layer: base.layer - 0.001, effects: { ...base.effects }, soundFx: { ...base.soundFx }, pen: { ...base.pen } };
    this.sprites.push(c);
    this.rec.clones++;
    for (const sc of c.scripts) if (sc.hat === 'clone') this.startThread(c, sc, false);
  }

  deleteClone(sp) {
    sp.alive = false;
    for (const t of this.threads) if (t.sprite === sp) t.done = true;
    this.sprites = this.sprites.filter((s) => s !== sp);
  }

  // ------------------------------------------------------------------ ghi lại (để chấm bài)
  record() {
    for (const sp of this.sprites) {
      if (sp.isClone) continue;
      const tr = this.rec.track[sp.name];
      if (tr) tr.push({ t: this.time, x: sp.x, y: sp.y, size: sp.size, visible: sp.visible });
    }
    for (const [a, b] of this.opts.watch || []) {
      const key = `${a}|${b}`;
      if (this.rec.touches[key] !== undefined) continue;
      const list = this.sprites.filter((s) => s.name === a);
      if (list.some((s) => this.touchTest(s, b))) this.rec.touches[key] = this.time;
    }
  }

  // trạng thái để vẽ
  monitorList() {
    return [...[...this.monitors].map((n) => ({ name: n, value: toStr(this.vars.has(n) ? this.vars.get(n) : 0) })),
      ...[...this.listMonitors].map((n) => ({ name: n, list: (this.lists.get(n) || []).map(toStr) }))];
  }
}
