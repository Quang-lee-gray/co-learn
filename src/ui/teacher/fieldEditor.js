// Trình chỉnh sân (giáo viên): kéo thả tường, khối cố định, vùng màu, đường line, vật, điểm xuất phát.
// Vẽ bằng SVG (trục y của sân hướng lên -> lật hình); tọa độ bắt dính lưới 5 cm (giữ Alt để đặt tự do).
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { COLORS, COLOR_NAMES, resolveColor } from '../../engine/colors.js';
import { normalizeField } from '../../engine/field.js';
import { catmullRom } from '../../engine/generators.js';
import { World, ROBOT } from '../../engine/world.js';

const SNAP = 5;
const BACKGROUNDS = ['#F6F3EA', '#FFFFFF', '#EEF2E6', '#E7F5FF', '#FFF9DB', '#CED4DA'];
const KINDS = ['cube', 'ball', 'can', 'person'];
const TOOLS = [
  ['select', 'cursor'], ['wall', 'lineWidth'], ['box', 'box'], ['zoneRect', 'grid'], ['zoneCircle', 'target'],
  ['line', 'pen'], ['object', 'grip'], ['start', 'robot'], ['erase', 'eraser'],
];

const hexOf = (c, d) => { const r = resolveColor(c); return r ? r.hex : d; };
const r1 = (v) => Math.round(v * 10) / 10;
const clone = (o) => JSON.parse(JSON.stringify(o));

export function blankFieldDef(id, name) {
  return {
    id, version: 1, order: 0,
    name: { vi: name, en: name }, description: { vi: '', en: '' },
    width: 200, height: 200, border: true, background: '#F6F3EA',
    grid: { minor: 10, major: 50, labels: true, axes: true, style: 'lines' },
    start: { x: 30, y: 30, heading: 0 },
    zones: [], lines: [], walls: [], boxes: [], objects: [],
  };
}

export class FieldEditor {
  constructor(root, { def, onSave, onCancel, onTest }) {
    this.root = root;
    this.def = clone(def);
    for (const k of ['zones', 'lines', 'walls', 'boxes', 'objects']) if (!Array.isArray(this.def[k])) this.def[k] = [];
    if (!this.def.start) this.def.start = { x: 30, y: 30, heading: 0 };
    delete this.def.generator;
    this.on = { onSave, onCancel, onTest };
    this.tool = 'select';
    this.sel = null;
    this.drag = null;
    this.linePts = null;
    this.snap = true;
    this.undoStack = [];
    this.redoStack = [];
    this.newKind = 'cube';
    this.newColor = 'red';
    this.zoneColor = 'green';
    this.mount();
  }

  // ------------------------------------------------------------ khung
  mount() {
    const toolBtns = TOOLS.map(([id, ic]) => `<button class="fe-tool" data-tool="${id}" title="${escapeHtml(t('fe.tool.' + id))}" aria-label="${escapeHtml(t('fe.tool.' + id))}">${icon(ic, 20)}<span>${escapeHtml(t('fe.tool.' + id))}</span></button>`).join('');
    this.root.innerHTML = `<div class="fe">
      <div class="fe-tools" role="toolbar">${toolBtns}
        <span class="fe-sep"></span>
        <button class="fe-tool" data-act="undo" title="${escapeHtml(t('code.undo'))}">${icon('undo', 20)}<span>${escapeHtml(t('fe.undo'))}</span></button>
        <button class="fe-tool" data-act="redo" title="${escapeHtml(t('code.redo'))}">${icon('redo', 20)}<span>${escapeHtml(t('fe.redo'))}</span></button>
        <label class="fe-snap"><input type="checkbox" data-act="snap" checked> ${escapeHtml(t('fe.snap'))}</label>
      </div>
      <div class="fe-canvas"><svg class="fe-svg" tabindex="0" aria-label="${escapeHtml(t('fe.canvasLabel'))}"></svg><div class="fe-hint"></div></div>
      <aside class="fe-props"></aside>
    </div>`;
    this.svg = this.root.querySelector('.fe-svg');
    this.props = this.root.querySelector('.fe-props');
    this.hint = this.root.querySelector('.fe-hint');
    this.root.querySelector('.fe-tools').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) this.setTool(b.dataset.tool);
      else if (b.dataset.act === 'undo') this.undo();
      else if (b.dataset.act === 'redo') this.redo();
    });
    this.root.querySelector('[data-act="snap"]').addEventListener('change', (e) => { this.snap = e.target.checked; });
    this.svg.addEventListener('pointerdown', (e) => this.down(e));
    this.svg.addEventListener('pointermove', (e) => this.move(e));
    this.svg.addEventListener('pointerup', (e) => this.up(e));
    this.svg.addEventListener('dblclick', () => this.finishLine());
    this.onKey = (e) => {
      if (!document.body.contains(this.root)) { document.removeEventListener('keydown', this.onKey); return; }
      // đang ẩn (ví dụ giáo viên đang thử chạy robot trên sân): không nhận phím
      if (!this.root.offsetParent) return;
      const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
      if (typing || document.querySelector('.modal-backdrop')) return;
      const mod = e.ctrlKey || e.metaKey;
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) { e.preventDefault(); this.deleteSel(); }
      else if (e.key === 'Escape') { this.linePts = null; this.sel = null; this.setTool('select'); }
      else if (e.key === 'Enter') this.finishLine();
      else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); }
      else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); this.redo(); }
    };
    document.addEventListener('keydown', this.onKey);
    this.setTool('select');
  }

  destroy() { document.removeEventListener('keydown', this.onKey); }

  setTool(tool) {
    if (this.linePts && tool !== 'line') this.finishLine();
    this.tool = tool;
    this.root.querySelectorAll('.fe-tool[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === tool));
    this.hint.textContent = t('fe.hint.' + tool);
    this.render();
  }

  // ------------------------------------------------------------ lịch sử
  snapshot() { return JSON.stringify(this.def); }
  pushUndo(before) {
    if (before === this.snapshot()) return;
    this.undoStack.push(before);
    if (this.undoStack.length > 80) this.undoStack.shift();
    this.redoStack = [];
  }
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.snapshot());
    this.def = JSON.parse(this.undoStack.pop());
    this.sel = null;
    this.render();
  }
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.snapshot());
    this.def = JSON.parse(this.redoStack.pop());
    this.sel = null;
    this.render();
  }
  change(fn) {
    const before = this.snapshot();
    fn();
    this.pushUndo(before);
    this.render();
  }

  // ------------------------------------------------------------ tọa độ
  point(e, free) {
    const g = this.svg.querySelector('.fe-root');
    const pt = this.svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(g.getScreenCTM().inverse());
    const W = this.def.width, H = this.def.height;
    let x = Math.max(0, Math.min(W, p.x)), y = Math.max(0, Math.min(H, p.y));
    if (this.snap && !free && !e.altKey) { x = Math.round(x / SNAP) * SNAP; y = Math.round(y / SNAP) * SNAP; }
    return [r1(x), r1(y)];
  }

  // ------------------------------------------------------------ vẽ
  render() {
    const d = this.def;
    const W = d.width, H = d.height;
    const pad = Math.max(W, H) * 0.04;
    const sw = Math.max(W, H) / 400; // nét mảnh theo kích thước sân
    const el = [];
    el.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${escapeHtml(hexOf(d.background, '#F6F3EA'))}" data-kind="bg"/>`);
    if (d.grid && d.grid.style !== 'none') {
      let p = '';
      for (let x = 10; x < W; x += 10) p += `M${x} 0V${H}`;
      for (let y = 10; y < H; y += 10) p += `M0 ${y}H${W}`;
      el.push(`<path d="${p}" stroke="#1E293B" stroke-opacity=".08" stroke-width="${sw}" fill="none" pointer-events="none"/>`);
      let q = '';
      for (let x = 50; x < W; x += 50) q += `M${x} 0V${H}`;
      for (let y = 50; y < H; y += 50) q += `M0 ${y}H${W}`;
      el.push(`<path d="${q}" stroke="#1E293B" stroke-opacity=".2" stroke-width="${sw * 1.4}" fill="none" pointer-events="none"/>`);
    }
    d.zones.forEach((z, i) => {
      const c = hexOf(z.color, '#2DA44E');
      const attrs = z.outline || z.hidden ? `fill="${z.hidden ? 'transparent' : 'none'}" stroke="${z.hidden ? '#868E96' : c}" stroke-width="${sw * 3}" stroke-dasharray="${sw * 8} ${sw * 5}"` : `fill="${c}"`;
      if ((z.shape || 'rect') === 'circle') el.push(`<circle cx="${z.x}" cy="${z.y}" r="${z.r}" ${attrs} data-kind="zone" data-i="${i}" pointer-events="all"/>`);
      else if (z.shape === 'polygon' && z.points) el.push(`<polygon points="${z.points.map((p) => p.join(',')).join(' ')}" ${attrs} data-kind="zone" data-i="${i}" pointer-events="all"/>`);
      else el.push(`<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" ${attrs} data-kind="zone" data-i="${i}" pointer-events="all"/>`);
    });
    d.lines.forEach((ln, i) => {
      const pts = (ln.curve ? catmullRom(ln.points, !!ln.closed, 2) : ln.points);
      if (pts.length < 2) return;
      const p = pts.map((q, k) => `${k ? 'L' : 'M'}${q[0]} ${q[1]}`).join('') + (ln.closed ? 'Z' : '');
      el.push(`<path d="${p}" fill="none" stroke="${escapeHtml(hexOf(ln.color, '#1F2430'))}" stroke-width="${ln.width || 3}" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`);
      el.push(`<path d="${p}" fill="none" stroke="transparent" stroke-width="14" vector-effect="non-scaling-stroke" data-kind="line" data-i="${i}" pointer-events="stroke"/>`);
    });
    d.boxes.forEach((b, i) => el.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${escapeHtml(hexOf(b.color, '#8A94A6'))}" data-kind="box" data-i="${i}"/>`));
    d.walls.forEach((w, i) => {
      el.push(`<path d="M${w.x1} ${w.y1}L${w.x2} ${w.y2}" stroke="#5B6475" stroke-width="${w.t || 3}" stroke-linecap="square" pointer-events="none"/>`);
      el.push(`<path d="M${w.x1} ${w.y1}L${w.x2} ${w.y2}" stroke="transparent" stroke-width="16" vector-effect="non-scaling-stroke" data-kind="wall" data-i="${i}" pointer-events="stroke"/>`);
    });
    d.objects.forEach((o, i) => {
      const size = o.type === 'can' || o.type === 'person' ? 9 : 8;
      const c = escapeHtml(hexOf(o.color, o.type === 'can' ? '#8A94A6' : o.type === 'person' ? '#F77F00' : '#E5383B'));
      if ((o.type || 'cube') === 'cube') el.push(`<rect x="${o.x - size / 2}" y="${o.y - size / 2}" width="${size}" height="${size}" rx="1.5" fill="${c}" stroke="#1F2430" stroke-width="${sw}" data-kind="object" data-i="${i}"/>`);
      else el.push(`<circle cx="${o.x}" cy="${o.y}" r="${size / 2}" fill="${c}" stroke="#1F2430" stroke-width="${sw}" data-kind="object" data-i="${i}"/>`);
    });
    // robot ở chỗ xuất phát
    const s = d.start;
    const rad = (s.heading * Math.PI) / 180;
    const tip = [s.x + Math.sin(rad) * 8.5, s.y + Math.cos(rad) * 8.5];
    const lft = [s.x + Math.sin(rad + 2.4) * 6, s.y + Math.cos(rad + 2.4) * 6];
    const rgt = [s.x + Math.sin(rad - 2.4) * 6, s.y + Math.cos(rad - 2.4) * 6];
    el.push(`<g data-kind="start"><circle cx="${s.x}" cy="${s.y}" r="${ROBOT.radius}" fill="#059669" fill-opacity=".85" stroke="#fff" stroke-width="${sw * 2}" data-kind="start"/><polygon points="${[tip, lft, rgt].map((p) => p.map(r1).join(',')).join(' ')}" fill="#fff" data-kind="start"/></g>`);
    // đường line đang vẽ dở
    if (this.linePts && this.linePts.length) {
      const p = this.linePts.map((q, k) => `${k ? 'L' : 'M'}${q[0]} ${q[1]}`).join('');
      el.push(`<path d="${p}" fill="none" stroke="#059669" stroke-width="3" stroke-dasharray="4 3" pointer-events="none"/>`);
      for (const q of this.linePts) el.push(`<circle cx="${q[0]}" cy="${q[1]}" r="${sw * 4}" fill="#059669" pointer-events="none"/>`);
    }
    if (this.preview) el.push(this.preview);
    // khung chọn + tay nắm
    el.push(this.selectionSvg(sw));
    const frame = d.border !== false ? `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#4B5565" stroke-width="${sw * 5}" pointer-events="none"/>` : '';
    this.svg.setAttribute('viewBox', `${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`);
    this.svg.innerHTML = `<g class="fe-root" transform="translate(0 ${H}) scale(1 -1)">${el.join('')}${frame}</g>`;
    this.renderProps();
  }

  handle(x, y, id, sw) {
    return `<circle cx="${x}" cy="${y}" r="${sw * 6}" fill="#fff" stroke="#059669" stroke-width="${sw * 2.5}" data-handle="${id}" class="fe-handle"/>`;
  }

  selectionSvg(sw) {
    const s = this.sel;
    if (!s) return '';
    const d = this.def;
    const box = (x, y, w, h) => `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="#059669" stroke-width="${sw * 2}" stroke-dasharray="${sw * 6} ${sw * 4}" pointer-events="none"/>`;
    if (s.kind === 'zone') {
      const z = d.zones[s.i];
      if (!z) return '';
      if (z.shape === 'circle') return `<circle cx="${z.x}" cy="${z.y}" r="${z.r + 2}" fill="none" stroke="#059669" stroke-width="${sw * 2}" stroke-dasharray="${sw * 6} ${sw * 4}" pointer-events="none"/>${this.handle(z.x + z.r, z.y, 'r', sw)}`;
      if (z.shape === 'polygon') return '';
      return box(z.x, z.y, z.w, z.h) + this.handle(z.x + z.w, z.y + z.h, 'corner', sw);
    }
    if (s.kind === 'box') {
      const b = d.boxes[s.i];
      return b ? box(b.x, b.y, b.w, b.h) + this.handle(b.x + b.w, b.y + b.h, 'corner', sw) : '';
    }
    if (s.kind === 'wall') {
      const w = d.walls[s.i];
      return w ? this.handle(w.x1, w.y1, 'p1', sw) + this.handle(w.x2, w.y2, 'p2', sw) : '';
    }
    if (s.kind === 'line') {
      const ln = d.lines[s.i];
      return ln ? ln.points.map((p, k) => this.handle(p[0], p[1], 'pt' + k, sw)).join('') : '';
    }
    if (s.kind === 'object') {
      const o = d.objects[s.i];
      return o ? `<circle cx="${o.x}" cy="${o.y}" r="9" fill="none" stroke="#059669" stroke-width="${sw * 2}" pointer-events="none"/>` : '';
    }
    if (s.kind === 'start') {
      const st = d.start;
      const rad = (st.heading * Math.PI) / 180;
      return this.handle(st.x + Math.sin(rad) * 24, st.y + Math.cos(rad) * 24, 'heading', sw);
    }
    return '';
  }

  // ------------------------------------------------------------ chuột / cảm ứng
  down(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const p = this.point(e);
    const target = e.target;
    const kind = target.dataset && target.dataset.kind;
    const i = target.dataset && target.dataset.i !== undefined ? parseInt(target.dataset.i, 10) : -1;
    const hnd = target.dataset && target.dataset.handle;
    this.svg.setPointerCapture(e.pointerId);
    const before = this.snapshot();
    const d = this.def;
    switch (this.tool) {
      case 'select':
        if (hnd) { this.drag = { type: 'handle', hnd, before }; return; }
        if (kind && kind !== 'bg') {
          this.sel = { kind, i };
          this.drag = { type: 'move', last: p, before };
        } else this.sel = null;
        this.render();
        return;
      case 'erase':
        if (kind && kind !== 'bg' && kind !== 'start') { this.sel = { kind, i }; this.deleteSel(); }
        return;
      case 'wall': this.drag = { type: 'new', from: p, before }; return;
      case 'box': case 'zoneRect': case 'zoneCircle': this.drag = { type: 'new', from: p, before }; return;
      case 'line':
        if (!this.linePts) this.linePts = [];
        this.linePts.push(p);
        this.render();
        return;
      case 'object':
        this.change(() => {
          d.objects.push({ type: this.newKind, x: p[0], y: p[1], color: this.newColor });
          this.sel = { kind: 'object', i: d.objects.length - 1 };
        });
        return;
      case 'start':
        this.change(() => { d.start.x = p[0]; d.start.y = p[1]; this.sel = { kind: 'start', i: 0 }; });
        return;
      default:
    }
  }

  move(e) {
    if (!this.drag) return;
    const p = this.point(e);
    const d = this.def;
    const g = this.drag;
    if (g.type === 'move') {
      const dx = p[0] - g.last[0], dy = p[1] - g.last[1];
      if (!dx && !dy) return;
      g.last = p;
      this.moveSel(dx, dy);
      this.render();
    } else if (g.type === 'handle') {
      this.dragHandle(g.hnd, p);
      this.render();
    } else if (g.type === 'new') {
      const [x0, y0] = g.from;
      const x = Math.min(x0, p[0]), y = Math.min(y0, p[1]), w = Math.abs(p[0] - x0), h = Math.abs(p[1] - y0);
      if (this.tool === 'wall') this.preview = `<path d="M${x0} ${y0}L${p[0]} ${p[1]}" stroke="#5B6475" stroke-width="3" stroke-dasharray="4 3"/>`;
      else if (this.tool === 'zoneCircle') this.preview = `<circle cx="${x0}" cy="${y0}" r="${Math.hypot(p[0] - x0, p[1] - y0)}" fill="${hexOf(this.zoneColor, '#2DA44E')}" fill-opacity=".5"/>`;
      else this.preview = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${this.tool === 'box' ? '#8A94A6' : hexOf(this.zoneColor, '#2DA44E')}" fill-opacity=".55"/>`;
      g.to = p;
      this.render();
    }
    void d;
  }

  up() {
    const g = this.drag;
    this.drag = null;
    this.preview = null;
    if (!g) return;
    const d = this.def;
    if (g.type === 'new' && g.to) {
      const [x0, y0] = g.from, [x1, y1] = g.to;
      const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
      if (this.tool === 'wall' && Math.hypot(x1 - x0, y1 - y0) >= 5) {
        d.walls.push({ x1: x0, y1: y0, x2: x1, y2: y1, t: 3 });
        this.sel = { kind: 'wall', i: d.walls.length - 1 };
      } else if (this.tool === 'box' && w >= 4 && h >= 4) {
        d.boxes.push({ x, y, w, h, color: 'gray' });
        this.sel = { kind: 'box', i: d.boxes.length - 1 };
      } else if (this.tool === 'zoneRect' && w >= 4 && h >= 4) {
        d.zones.push({ id: this.nextZoneId(), shape: 'rect', x, y, w, h, color: this.zoneColor, label: '' });
        this.sel = { kind: 'zone', i: d.zones.length - 1 };
      } else if (this.tool === 'zoneCircle') {
        const r = r1(Math.hypot(x1 - x0, y1 - y0));
        if (r >= 3) { d.zones.push({ id: this.nextZoneId(), shape: 'circle', x: x0, y: y0, r, color: this.zoneColor, label: '' }); this.sel = { kind: 'zone', i: d.zones.length - 1 }; }
      }
    }
    this.pushUndo(g.before);
    this.render();
  }

  nextZoneId() {
    let n = 1;
    while (this.def.zones.some((z) => z.id === 'z' + n)) n++;
    return 'z' + n;
  }

  finishLine() {
    if (!this.linePts) return;
    const pts = this.linePts;
    this.linePts = null;
    if (pts.length >= 2) {
      this.change(() => {
        this.def.lines.push({ points: pts, width: 3, color: 'black', closed: false, curve: false });
        this.sel = { kind: 'line', i: this.def.lines.length - 1 };
      });
    } else this.render();
  }

  moveSel(dx, dy) {
    const s = this.sel, d = this.def;
    if (!s) return;
    if (s.kind === 'zone') {
      const z = d.zones[s.i];
      if (z.shape === 'polygon' && z.points) z.points = z.points.map((p) => [r1(p[0] + dx), r1(p[1] + dy)]);
      else { z.x = r1(z.x + dx); z.y = r1(z.y + dy); }
    } else if (s.kind === 'box') { const b = d.boxes[s.i]; b.x = r1(b.x + dx); b.y = r1(b.y + dy); }
    else if (s.kind === 'wall') { const w = d.walls[s.i]; w.x1 = r1(w.x1 + dx); w.y1 = r1(w.y1 + dy); w.x2 = r1(w.x2 + dx); w.y2 = r1(w.y2 + dy); }
    else if (s.kind === 'object') { const o = d.objects[s.i]; o.x = r1(o.x + dx); o.y = r1(o.y + dy); }
    else if (s.kind === 'line') { const ln = d.lines[s.i]; ln.points = ln.points.map((p) => [r1(p[0] + dx), r1(p[1] + dy)]); }
    else if (s.kind === 'start') { d.start.x = r1(d.start.x + dx); d.start.y = r1(d.start.y + dy); }
  }

  dragHandle(h, p) {
    const s = this.sel, d = this.def;
    if (!s) return;
    if (s.kind === 'zone' || s.kind === 'box') {
      const it = s.kind === 'zone' ? d.zones[s.i] : d.boxes[s.i];
      if (h === 'r') it.r = Math.max(2, r1(Math.hypot(p[0] - it.x, p[1] - it.y)));
      else if (h === 'corner') { it.w = Math.max(2, r1(p[0] - it.x)); it.h = Math.max(2, r1(p[1] - it.y)); }
    } else if (s.kind === 'wall') {
      const w = d.walls[s.i];
      if (h === 'p1') { w.x1 = p[0]; w.y1 = p[1]; } else { w.x2 = p[0]; w.y2 = p[1]; }
    } else if (s.kind === 'line' && h.startsWith('pt')) {
      d.lines[s.i].points[parseInt(h.slice(2), 10)] = p;
    } else if (s.kind === 'start' && h === 'heading') {
      const a = (Math.atan2(p[0] - d.start.x, p[1] - d.start.y) * 180) / Math.PI;
      d.start.heading = ((Math.round(a / 15) * 15) % 360 + 360) % 360;
    }
  }

  deleteSel() {
    const s = this.sel;
    if (!s || s.kind === 'start') return;
    const key = { zone: 'zones', box: 'boxes', wall: 'walls', object: 'objects', line: 'lines' }[s.kind];
    if (!key) return;
    this.change(() => { this.def[key].splice(s.i, 1); this.sel = null; });
  }

  // ------------------------------------------------------------ bảng thuộc tính
  colorSelect(name, value, withNone) {
    const cur = resolveColor(String(value || '')) || null;
    const opts = COLOR_NAMES.map((c) => `<option value="${c}" ${cur && cur.name === c ? 'selected' : ''}>${escapeHtml(getLang() === 'vi' ? COLORS[c].vi : c)}</option>`).join('');
    return `<select data-prop="${name}">${withNone ? `<option value="">—</option>` : ''}${opts}</select>`;
  }

  numberInput(name, value, min, max, step = 1) {
    return `<input type="number" data-prop="${name}" value="${value}" min="${min}" max="${max}" step="${step}">`;
  }

  renderProps() {
    const s = this.sel, d = this.def;
    const lang = getLang();
    let body = '';
    const row = (label, ctl) => `<label class="fe-row"><span>${escapeHtml(label)}</span>${ctl}</label>`;
    if (!s) {
      body = `<h3>${escapeHtml(t('fe.fieldProps'))}</h3>
        ${row(t('fe.name'), `<input type="text" data-prop="name" maxlength="40" value="${escapeHtml((d.name && (d.name.vi || d.name.en)) || '')}">`)}
        ${row(t('fe.width'), this.numberInput('width', d.width, 100, 600, 10))}
        ${row(t('fe.height'), this.numberInput('height', d.height, 100, 600, 10))}
        ${row(t('fe.background'), `<select data-prop="background">${BACKGROUNDS.map((b) => `<option value="${b}" ${b === d.background ? 'selected' : ''}>${escapeHtml(t('fe.bg.' + b.slice(1)))}</option>`).join('')}</select>`)}
        ${row(t('fe.grid'), `<select data-prop="grid">${['lines', 'dots', 'none'].map((g) => `<option value="${g}" ${(d.grid ? d.grid.style : 'none') === g ? 'selected' : ''}>${escapeHtml(t('fe.grid.' + g))}</option>`).join('')}</select>`)}
        <label class="fe-check"><input type="checkbox" data-prop="border" ${d.border !== false ? 'checked' : ''}> ${escapeHtml(t('fe.border'))}</label>
        <h3>${escapeHtml(t('fe.newItems'))}</h3>
        ${row(t('fe.zoneColor'), this.colorSelect('zoneColorDefault', this.zoneColor))}
        ${row(t('fe.objKind'), `<select data-prop="newKind">${KINDS.map((k) => `<option value="${k}" ${k === this.newKind ? 'selected' : ''}>${escapeHtml(t('fe.kind.' + k))}</option>`).join('')}</select>`)}
        ${row(t('fe.objColor'), this.colorSelect('newColor', this.newColor))}
        <p class="fe-tip">${escapeHtml(t('fe.tip'))}</p>`;
    } else if (s.kind === 'zone') {
      const z = d.zones[s.i];
      const label = typeof z.label === 'object' ? (z.label[lang] || z.label.vi || '') : (z.label || '');
      body = `<h3>${escapeHtml(t('fe.zone'))}</h3>
        ${row(t('fe.zoneLabel'), `<input type="text" data-prop="label" maxlength="20" value="${escapeHtml(label)}">`)}
        ${row(t('fe.zoneId'), `<input type="text" data-prop="id" maxlength="20" value="${escapeHtml(z.id || '')}">`)}
        <p class="fe-tip">${escapeHtml(t('fe.zoneIdTip'))}</p>
        ${row(t('fe.color'), this.colorSelect('color', z.color))}
        <label class="fe-check"><input type="checkbox" data-prop="outline" ${z.outline ? 'checked' : ''}> ${escapeHtml(t('fe.outline'))}</label>
        <label class="fe-check"><input type="checkbox" data-prop="hidden" ${z.hidden ? 'checked' : ''}> ${escapeHtml(t('fe.hidden'))}</label>
        ${z.shape === 'circle' ? row(t('fe.radius'), this.numberInput('r', z.r, 2, 300)) : (z.shape !== 'polygon' ? row(t('fe.width'), this.numberInput('w', z.w, 2, 600)) + row(t('fe.height'), this.numberInput('h', z.h, 2, 600)) : '')}`;
    } else if (s.kind === 'wall') {
      const w = d.walls[s.i];
      body = `<h3>${escapeHtml(t('fe.wall'))}</h3>${row(t('fe.thickness'), this.numberInput('t', w.t || 3, 1, 20))}
        <p class="fe-tip">${escapeHtml(t('fe.wallTip'))}</p>`;
    } else if (s.kind === 'box') {
      const b = d.boxes[s.i];
      body = `<h3>${escapeHtml(t('fe.box'))}</h3>${row(t('fe.color'), this.colorSelect('color', b.color))}
        ${row(t('fe.width'), this.numberInput('w', b.w, 2, 600))}${row(t('fe.height'), this.numberInput('h', b.h, 2, 600))}`;
    } else if (s.kind === 'object') {
      const o = d.objects[s.i];
      body = `<h3>${escapeHtml(t('fe.object'))}</h3>
        ${row(t('fe.objKind'), `<select data-prop="type">${KINDS.map((k) => `<option value="${k}" ${k === (o.type || 'cube') ? 'selected' : ''}>${escapeHtml(t('fe.kind.' + k))}</option>`).join('')}</select>`)}
        ${row(t('fe.color'), this.colorSelect('color', o.color, true))}
        <label class="fe-check"><input type="checkbox" data-prop="movable" ${o.movable !== false ? 'checked' : ''}> ${escapeHtml(t('fe.movable'))}</label>
        <label class="fe-check"><input type="checkbox" data-prop="grabbable" ${o.grabbable !== false ? 'checked' : ''}> ${escapeHtml(t('fe.grabbable'))}</label>`;
    } else if (s.kind === 'line') {
      const ln = d.lines[s.i];
      body = `<h3>${escapeHtml(t('fe.line'))}</h3>${row(t('fe.color'), this.colorSelect('color', ln.color))}
        ${row(t('fe.thickness'), this.numberInput('width', ln.width || 3, 1, 12))}
        <label class="fe-check"><input type="checkbox" data-prop="curve" ${ln.curve ? 'checked' : ''}> ${escapeHtml(t('fe.curve'))}</label>
        <label class="fe-check"><input type="checkbox" data-prop="closed" ${ln.closed ? 'checked' : ''}> ${escapeHtml(t('fe.closed'))}</label>`;
    } else if (s.kind === 'start') {
      body = `<h3>${escapeHtml(t('fe.start'))}</h3>
        ${row(t('fe.heading'), `<select data-prop="heading">${[0, 45, 90, 135, 180, 225, 270, 315].map((h) => `<option value="${h}" ${h === d.start.heading ? 'selected' : ''}>${h}°</option>`).join('')}${[0, 45, 90, 135, 180, 225, 270, 315].includes(d.start.heading) ? '' : `<option selected>${d.start.heading}</option>`}</select>`)}
        <p class="fe-tip">${escapeHtml(t('fe.startTip'))}</p>`;
    }
    const del = s && s.kind !== 'start' ? `<button class="btn btn-ghost btn-sm fe-del" data-act="delete">${icon('trash', 16)}<span>${escapeHtml(t('fe.delete'))}</span></button>` : '';
    const warn = this.problems().map((m) => `<p class="fe-warn">${icon('alert', 15)}${escapeHtml(m)}</p>`).join('');
    this.props.innerHTML = `<div class="fe-props-body">${body}${del}</div>${warn}
      <div class="fe-actions">
        <button class="btn btn-primary" data-act="save">${icon('save', 18)}<span>${escapeHtml(t('fe.save'))}</span></button>
        <button class="btn btn-toggle" data-act="test">${icon('play', 18)}<span>${escapeHtml(t('fe.test'))}</span></button>
        <button class="btn btn-ghost" data-act="cancel">${escapeHtml(t('dialog.cancel'))}</button>
      </div>`;
    this.props.querySelectorAll('[data-prop]').forEach((elm) => elm.addEventListener('change', () => this.setProp(elm.dataset.prop, elm)));
    this.props.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'delete') this.deleteSel();
      else if (a === 'save') this.save();
      else if (a === 'test') { this.finishLine(); this.on.onTest(this.result()); }
      else if (a === 'cancel') this.on.onCancel();
    }));
  }

  setProp(name, elm) {
    const v = elm.type === 'checkbox' ? elm.checked : elm.value;
    const s = this.sel, d = this.def;
    const num = (x, min, max) => Math.max(min, Math.min(max, Number(x) || min));
    if (name === 'zoneColorDefault') { this.zoneColor = v; return; }
    if (name === 'newKind') { this.newKind = v; return; }
    if (name === 'newColor') { this.newColor = v; return; }
    this.change(() => {
      if (!s) {
        if (name === 'name') d.name = { vi: String(v).trim(), en: String(v).trim() };
        else if (name === 'width') d.width = Math.round(num(v, 100, 600));
        else if (name === 'height') d.height = Math.round(num(v, 100, 600));
        else if (name === 'background') d.background = v;
        else if (name === 'grid') d.grid = v === 'none' ? false : { minor: 10, major: 50, labels: true, axes: true, style: v };
        else if (name === 'border') d.border = v;
        return;
      }
      if (s.kind === 'start') { if (name === 'heading') d.start.heading = Number(v) || 0; return; }
      const it = { zone: d.zones, box: d.boxes, wall: d.walls, object: d.objects, line: d.lines }[s.kind][s.i];
      if (!it) return;
      if (['w', 'h', 'r'].includes(name)) it[name] = num(v, 2, 600);
      else if (name === 't') it.t = num(v, 1, 20);
      else if (name === 'width') it.width = num(v, 1, 12);
      else if (name === 'label') it.label = String(v).trim();
      else if (name === 'id') it.id = String(v).trim().replace(/[^\p{L}\p{N}_-]/gu, '_');
      else if (name === 'color') { if (v) it.color = v; else delete it.color; }
      else it[name] = v;
    });
  }

  problems() {
    const out = [];
    let f;
    try { f = normalizeField(this.result()); } catch (_) { return [t('fe.warn.invalid')]; }
    const w = new World(f);
    if (w.penetration(w.robot.x, w.robot.y) > 0) out.push(t('fe.warn.start'));
    for (const o of w.objects) if (w.objPenetration(o, o.x, o.y) > 0) { out.push(t('fe.warn.object')); break; }
    const ids = this.def.zones.map((z) => z.id).filter(Boolean);
    if (new Set(ids).size !== ids.length) out.push(t('fe.warn.zoneIds'));
    return out;
  }

  result() {
    const d = clone(this.def);
    if (!d.name || !d.name.vi) d.name = { vi: t('fe.untitled'), en: t('fe.untitled') };
    return d;
  }

  save() {
    this.finishLine();
    const d = this.result();
    if (this.problems().includes(t('fe.warn.invalid'))) { toast(t('fe.warn.invalid'), 'error'); return; }
    this.on.onSave(d);
  }
}
