// Trình vẽ của sân khấu Level 2, bố cục như trình vẽ của Scratch (bản 2.21.0-beta.8):
// hàng trên: tên trang phục, hoàn tác / làm lại; hàng dưới: Tô, Viền, cỡ nét, sao chép / dán / xóa, lật ngang / dọc;
// cột công cụ 2 cột bên trái (chọn, tâm xoay, bút, tẩy, đổ màu, chữ, đường thẳng, hình tròn, hình chữ nhật);
// khung vẽ ô caro, phóng to / thu nhỏ; bảng chọn màu Màu / Độ bão hòa / Độ sáng như Scratch.
// Trang phục: khung 480 × 480 điểm ảnh = 240 × 240 trên sân khấu, tự lưu sau mỗi nét (on.change); lưu thì cắt viền trong suốt
// và ghi lại tâm xoay. Phông nền: khung 960 × 720 = sân khấu 480 × 360, có nút Lưu / Hủy (opts.modal).
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast, promptDialog } from '../dialogs.js';
import { canvasToCostume, loadImage } from './imageTools.js';
import { entryUrl } from './stageCanvas.js';

const SCALE = 2; // điểm ảnh / đơn vị sân khấu
const COLORS = ['#000000', '#FFFFFF', '#868E96', '#FA5252', '#FF8C1A', '#FFBF00', '#82C91E', '#40C057', '#15AABF', '#4C97FF', '#4C6EF5', '#9966FF', '#CF63CF', '#F06595', '#8D5524', '#FFC9A3'];
const TOOLS = [['select', 'cursor'], ['center', 'target'], ['brush', 'brush'], ['eraser', 'eraser'], ['fill', 'bucket'], ['text', 'textT'], ['line', 'line'], ['ellipse', 'circle'], ['rect', 'square']];
const UNDO_MAX = 25;
const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3];

// ── màu: hex <-> HSV (thang 0–100 như Scratch)
function hexToHsv(hex) {
  const n = parseInt(String(hex || '#000000').slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round(((h * 60 + 360) % 360) / 3.6), s: Math.round(mx ? (d / mx) * 100 : 0), v: Math.round(mx * 100) };
}
function hsvToHex({ h, s, v }) {
  const H = (h * 3.6) / 60, S = s / 100, V = v / 100, C = V * S, X = C * (1 - Math.abs((H % 2) - 1)), m = V - C;
  const [r, g, b] = H < 1 ? [C, X, 0] : H < 2 ? [X, C, 0] : H < 3 ? [0, C, X] : H < 4 ? [0, X, C] : H < 5 ? [X, 0, C] : [C, 0, X];
  return '#' + [r, g, b].map((x) => Math.round((x + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export class PaintEditor {
  // on: { change() (đã vẽ thêm — để tự lưu), rename(name), save(costume), cancel() }
  // opts: { w, h (điểm ảnh của khung), modal (có nút Lưu / Hủy), backdrop (lưu cả khung, không cắt viền), nameLabel }
  constructor(root, on, opts = {}) {
    this.root = root;
    this.on = on;
    this.W = opts.w || 480;
    this.H = opts.h || 480;
    this.opts = opts;
    this.tool = 'brush';
    this.fill = '#9966FF';
    this.stroke = '#000000';
    this.size = 8;
    this.undo = [];
    this.redo = [];
    this.sel = null;                          // vùng chọn { x, y, w, h, lifted, img, base }
    this.clip = null;                         // phần đã sao chép
    this.center = { x: this.W / 2, y: this.H / 2 };
    this.px = SCALE;
    this.zoom = 1;
  }

  // entry: trang phục để sửa ({ src } hoặc { svg }, kèm w, h, cx, cy) hoặc null = khung trống
  async open(entry, name) {
    this.name = name || '';
    this.render();
    this.ctx.clearRect(0, 0, this.W, this.H);
    this.undo = [];
    this.redo = [];
    this.sel = null;
    this.center = { x: this.W / 2, y: this.H / 2 };
    this.px = SCALE;
    if (entry) {
      try {
        const img = await loadImage(entryUrl(entry));
        if (this.opts.backdrop) this.ctx.drawImage(img, 0, 0, this.W, this.H);
        else {
          // tâm xoay của trang phục nằm đúng giữa khung; hình quá lớn thì thu nhỏ cho vừa (lưu lại vẫn đúng cỡ cũ)
          const ecx = (entry.cx === undefined ? entry.w / 2 : entry.cx) * SCALE, ecy = (entry.cy === undefined ? entry.h / 2 : entry.cy) * SCALE;
          const iw = entry.w * SCALE, ih = entry.h * SCALE;
          const reach = Math.max(ecx, iw - ecx, ecy, ih - ecy, 1);
          const k = Math.min(1, (Math.min(this.W, this.H) / 2 - 4) / reach);
          this.px = SCALE * k;
          this.ctx.drawImage(img, this.W / 2 - ecx * k, this.H / 2 - ecy * k, iw * k, ih * k);
        }
      } catch (_) { /* ảnh hỏng: vẽ lại từ đầu */ }
    }
    this.updateButtons();
    this.drawOverlay();
    this.applyZoom();
  }

  render() {
    const L = (k) => escapeHtml(t(k));
    const btn = (pt, ic, key, extra = '') => `<button type="button" class="pt-btn" data-pt="${pt}" title="${L(key)}" aria-label="${L(key)}" ${extra}>${icon(ic, 18)}<span>${L(key)}</span></button>`;
    this.root.innerHTML = `<div class="pt ${this.opts.backdrop ? 'pt-bd' : ''}">
      <div class="pt-top">
        <div class="pt-row">
          ${this.opts.modal ? `<b class="pt-title">${escapeHtml(this.opts.title || '')}</b>` : `<label class="pt-namebox"><span>${escapeHtml(this.opts.nameLabel || t('pt.costume'))}</span><input class="pt-name" data-pt-name maxlength="30" spellcheck="false" autocomplete="off" value="${escapeHtml(this.name)}"></label>`}
          <span class="pt-group pt-icon-only">${btn('undo', 'undo', 'st.undo')}${btn('redo', 'redo', 'st.redo')}</span>
          <span class="pt-group">${btn('clear', 'trash', 'pt.clear')}</span>
          ${this.opts.modal ? `<span class="pt-head-actions"><button class="btn btn-sm btn-ghost" data-pt="cancel">${L('dialog.cancel')}</button>
            <button class="btn btn-sm btn-primary" data-pt="save">${icon('check', 16)}<span>${L('pt.save')}</span></button></span>` : ''}
        </div>
        <div class="pt-row">
          <span class="pt-field"><span>${L('pt.fill')}</span><button type="button" class="pt-swatch" data-pt="pickFill" aria-haspopup="dialog" aria-label="${L('pt.fill')}"><i></i>${icon('chevronDown', 14)}</button></span>
          <span class="pt-field"><span>${L('pt.outline')}</span><button type="button" class="pt-swatch pt-swatch-ol" data-pt="pickStroke" aria-haspopup="dialog" aria-label="${L('pt.outline')}"><i></i>${icon('chevronDown', 14)}</button></span>
          <input type="number" class="pt-width" data-pt="width" min="1" max="80" step="1" value="${this.size}" aria-label="${L('pt.size')}" title="${L('pt.size')}">
          <span class="pt-sep" aria-hidden="true"></span>
          <span class="pt-group">${btn('copy', 'copy', 'pt.copy')}${btn('paste', 'filePlus', 'pt.paste')}</span>
          <span class="pt-sep" aria-hidden="true"></span>
          ${btn('delSel', 'trash', 'pt.deleteSelection')}
          <span class="pt-sep" aria-hidden="true"></span>
          <span class="pt-group">${btn('flipH', 'flipH', 'pt.flipH')}${btn('flipV', 'flipV', 'pt.flipV')}</span>
        </div>
      </div>
      <div class="pt-body">
        <div class="pt-tools" role="toolbar" aria-label="${L('pt.tools')}">
          ${TOOLS.map(([id, ic]) => `<button type="button" class="pt-tool ${id === this.tool ? 'on' : ''}" data-tool="${id}" title="${L('pt.tool.' + id)}" aria-label="${L('pt.tool.' + id)}" aria-pressed="${id === this.tool}">${icon(ic, 22)}</button>`).join('')}
        </div>
        <div class="pt-stagewrap">
          <div class="pt-scroll"><div class="pt-canvas-wrap" style="aspect-ratio:${this.W} / ${this.H}"><canvas class="pt-canvas" width="${this.W}" height="${this.H}" tabindex="0" aria-label="${L('pt.canvas')}"></canvas>
            <canvas class="pt-overlay" width="${this.W}" height="${this.H}" aria-hidden="true"></canvas>${this.opts.backdrop ? '' : '<span class="pt-center" aria-hidden="true"></span>'}</div></div>
          <div class="pt-foot"><p class="pt-tip">${L('pt.toolTip.' + this.tool)}</p>
            <span class="pt-zoom">${btn('zoomOut', 'zoomOut', 'pt.zoomOut')}${btn('zoomReset', 'fit', 'pt.zoomReset')}${btn('zoomIn', 'zoomIn', 'pt.zoomIn')}</span></div>
        </div>
      </div>
      <div class="pt-pop" role="dialog" hidden></div>
    </div>`;
    this.canvas = this.root.querySelector('.pt-canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.overlay = this.root.querySelector('.pt-overlay').getContext('2d');
    if (this.opts.backdrop) { this.ctx.fillStyle = '#FFFFFF'; }
    this.canvas.dataset.tool = this.tool;
    this.refreshTools();
    this.bind();
  }

  // ── bảng chọn màu (Tô / Viền) như Scratch: Màu, Độ bão hòa, Độ sáng + ô màu nhanh + không màu
  openPicker(which, anchor) {
    const pop = this.root.querySelector('.pt-pop');
    if (!pop.hidden && pop.dataset.which === which) { this.closePicker(); return; }
    pop.dataset.which = which;
    const cur = this[which];
    const hsv = hexToHsv(cur || '#9966FF');
    const L = (k) => escapeHtml(t(k));
    const slider = (k, label, v) => `<label class="pt-sl"><span>${L(label)}</span><b data-v="${k}">${v}</b><input type="range" min="0" max="100" value="${v}" data-hsv="${k}" aria-label="${L(label)}"></label>`;
    pop.innerHTML = `${slider('h', 'pt.hue', hsv.h)}${slider('s', 'pt.saturation', hsv.s)}${slider('v', 'pt.brightness', hsv.v)}
      <div class="pt-quick">${COLORS.map((c) => `<button type="button" class="pt-qc" data-qc="${c}" style="--c:${c}" aria-label="${escapeHtml(c)}"></button>`).join('')}
        <button type="button" class="pt-qc pt-none" data-qc="none" title="${L('pt.noColor')}" aria-label="${L('pt.noColor')}"></button></div>`;
    const r = anchor.getBoundingClientRect(), rr = this.root.querySelector('.pt').getBoundingClientRect();
    pop.style.left = Math.max(4, r.left - rr.left) + 'px';
    pop.style.top = (r.bottom - rr.top + 6) + 'px';
    pop.hidden = false;
    this.paintSliders();
  }

  closePicker() { const pop = this.root.querySelector('.pt-pop'); if (pop) pop.hidden = true; }

  paintSliders() {
    const pop = this.root.querySelector('.pt-pop');
    if (!pop || pop.hidden) return;
    const v = Object.fromEntries([...pop.querySelectorAll('[data-hsv]')].map((i) => [i.dataset.hsv, Number(i.value)]));
    const hue = [0, 17, 33, 50, 67, 83, 100].map((h) => hsvToHex({ h, s: v.s, v: v.v }));
    pop.querySelector('[data-hsv="h"]').style.background = `linear-gradient(90deg, ${hue.join(',')})`;
    pop.querySelector('[data-hsv="s"]').style.background = `linear-gradient(90deg, ${hsvToHex({ h: v.h, s: 0, v: v.v })}, ${hsvToHex({ h: v.h, s: 100, v: v.v })})`;
    pop.querySelector('[data-hsv="v"]').style.background = `linear-gradient(90deg, #000000, ${hsvToHex({ h: v.h, s: v.s, v: 100 })})`;
    for (const k of ['h', 's', 'v']) pop.querySelector(`[data-v="${k}"]`).textContent = v[k];
  }

  bind() {
    this.root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || !this.root.contains(b)) return;
      if (b.dataset.tool) { this.setTool(b.dataset.tool); return; }
      if (b.dataset.qc) {
        const which = this.root.querySelector('.pt-pop').dataset.which;
        this[which] = b.dataset.qc === 'none' ? null : b.dataset.qc;
        this.refreshTools();
        if (b.dataset.qc !== 'none') { const hsv = hexToHsv(b.dataset.qc); for (const k of ['h', 's', 'v']) this.root.querySelector(`[data-hsv="${k}"]`).value = hsv[k]; this.paintSliders(); }
        return;
      }
      const act = b.dataset.pt;
      if (act === 'pickFill' || act === 'pickStroke') { this.openPicker(act === 'pickFill' ? 'fill' : 'stroke', b); return; }
      this.closePicker();
      if (act === 'undo') this.step(this.undo, this.redo);
      else if (act === 'redo') this.step(this.redo, this.undo);
      else if (act === 'clear') { this.dropSelection(); this.snapshot(); this.ctx.clearRect(0, 0, this.W, this.H); this.changed(); }
      else if (act === 'delSel') this.deleteSelection();
      else if (act === 'copy') this.copySel();
      else if (act === 'paste') this.paste();
      else if (act === 'flipH' || act === 'flipV') this.flip(act === 'flipH');
      else if (act === 'zoomIn') this.setZoom(1);
      else if (act === 'zoomOut') this.setZoom(-1);
      else if (act === 'zoomReset') { this.zoom = 1; this.applyZoom(); }
      else if (act === 'cancel') this.on.cancel();
      else if (act === 'save') this.save();
    };
    this.root.oninput = (e) => {
      const el = e.target;
      if (el.dataset.hsv) {
        const pop = this.root.querySelector('.pt-pop');
        const v = Object.fromEntries([...pop.querySelectorAll('[data-hsv]')].map((i) => [i.dataset.hsv, Number(i.value)]));
        this[pop.dataset.which] = hsvToHex(v);
        this.refreshTools();
        this.paintSliders();
      } else if (el.dataset.pt === 'width') {
        const n = Number(el.value);
        if (Number.isFinite(n) && n >= 1) this.size = Math.min(80, Math.round(n));
      }
    };
    this.root.onchange = (e) => {
      if (e.target.matches('[data-pt-name]') && this.on.rename) this.on.rename(e.target.value);
    };
    this.root.onkeydown = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.target.tagName === 'INPUT') { if (e.key === 'Enter' && e.target.matches('[data-pt-name]')) e.target.blur(); return; }
      if (e.key === 'Escape' && !this.root.querySelector('.pt-pop').hidden) { e.preventDefault(); e.stopPropagation(); this.closePicker(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) { e.preventDefault(); this.deleteSelection(); }
      else if (e.key === 'Escape' && this.sel) { e.preventDefault(); e.stopPropagation(); this.dropSelection(); }
      else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); this.step(this.undo, this.redo); }
      else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); e.stopPropagation(); this.step(this.redo, this.undo); }
      else if (mod && e.key.toLowerCase() === 'c' && this.sel) { e.preventDefault(); this.copySel(); }
      else if (mod && e.key.toLowerCase() === 'v' && this.clip) { e.preventDefault(); this.paste(); }
    };
    const cv = this.canvas;
    let drag = null;
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: Math.max(0, Math.min(this.W, ((e.clientX - r.left) / r.width) * this.W)), y: Math.max(0, Math.min(this.H, ((e.clientY - r.top) / r.height) * this.H)) };
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      this.closePicker();
      cv.focus({ preventScroll: true });
      const p = pt(e);
      if (this.tool === 'center') { if (!this.opts.backdrop) { this.center = { x: Math.round(p.x), y: Math.round(p.y) }; this.drawOverlay(); this.changed(); } return; }
      if (this.tool === 'text') { this.addText(p); return; }
      if (this.tool === 'select') {
        if (this.sel && this.inside(this.sel, p)) {
          this.lift();
          drag = { mode: 'move', start: p, ox: this.sel.x, oy: this.sel.y };
        } else {
          this.dropSelection();
          drag = { mode: 'select', start: p };
        }
        cv.setPointerCapture(e.pointerId);
        return;
      }
      this.snapshot();
      if (this.tool === 'fill') { if (this.fill) this.flood(Math.floor(p.x), Math.floor(p.y), this.fill); this.changed(); return; }
      drag = { start: p, last: p, base: this.ctx.getImageData(0, 0, this.W, this.H) };
      cv.setPointerCapture(e.pointerId);
      if (this.tool === 'brush' || this.tool === 'eraser') this.strokeTo(p, p);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = pt(e);
      if (drag.mode === 'select') {
        const x = Math.min(drag.start.x, p.x), y = Math.min(drag.start.y, p.y);
        this.sel = { x: Math.round(x), y: Math.round(y), w: Math.round(Math.abs(p.x - drag.start.x)), h: Math.round(Math.abs(p.y - drag.start.y)), lifted: false };
        this.drawOverlay();
        return;
      }
      if (drag.mode === 'move') {
        this.sel.x = Math.round(drag.ox + p.x - drag.start.x);
        this.sel.y = Math.round(drag.oy + p.y - drag.start.y);
        this.ctx.putImageData(this.sel.base, 0, 0);
        this.ctx.drawImage(this.sel.img, this.sel.x, this.sel.y);
        this.drawOverlay();
        return;
      }
      if (this.tool === 'brush' || this.tool === 'eraser') { this.strokeTo(drag.last, p); drag.last = p; return; }
      this.ctx.putImageData(drag.base, 0, 0);
      this.shape(drag.start, p);
    });
    const end = () => {
      if (drag && drag.mode === 'select' && this.sel && (this.sel.w < 3 || this.sel.h < 3)) this.dropSelection();
      const changed = drag && drag.mode !== 'select';
      drag = null;
      this.updateButtons();
      if (changed) this.changed();
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }

  changed() { if (this.on.change) this.on.change(); }

  setTool(tool) {
    if (tool !== 'select') this.dropSelection();
    this.tool = tool;
    this.refreshTools();
    const tip = this.root.querySelector('.pt-tip');
    if (tip) tip.textContent = t('pt.toolTip.' + tool);
    this.canvas.dataset.tool = tool;
  }

  refreshTools() {
    this.root.querySelectorAll('[data-tool]').forEach((b) => { const on = b.dataset.tool === this.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const sw = (sel, c) => { const b = this.root.querySelector(sel); if (b) { b.classList.toggle('none', !c); b.style.setProperty('--c', c || 'transparent'); } };
    sw('[data-pt="pickFill"]', this.fill);
    sw('[data-pt="pickStroke"]', this.stroke);
  }

  // ── phóng to / thu nhỏ khung vẽ
  setZoom(d) {
    const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(this.zoom) + d));
    this.zoom = ZOOMS[i];
    this.applyZoom();
  }

  applyZoom() {
    const wrap = this.root.querySelector('.pt-canvas-wrap');
    if (wrap) wrap.style.setProperty('--z', String(this.zoom));
  }

  // ---------------------------------------------------------------- vùng chọn
  inside(s, p) { return p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h; }

  // nhấc phần đã chọn lên (để di chuyển); chỗ cũ thành trong suốt
  lift() {
    const s = this.sel;
    if (s.lifted) return;
    this.snapshot();
    const img = document.createElement('canvas');
    img.width = Math.max(1, s.w);
    img.height = Math.max(1, s.h);
    img.getContext('2d').drawImage(this.canvas, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
    this.ctx.clearRect(s.x, s.y, s.w, s.h);
    s.base = this.ctx.getImageData(0, 0, this.W, this.H);
    this.ctx.drawImage(img, s.x, s.y);
    s.img = img;
    s.lifted = true;
  }

  dropSelection() {
    if (!this.sel) return;
    this.sel = null;
    this.drawOverlay();
  }

  deleteSelection() {
    const s = this.sel;
    if (!s) return;
    if (s.lifted) { this.snapshot(); this.ctx.putImageData(s.base, 0, 0); } else { this.snapshot(); this.ctx.clearRect(s.x, s.y, s.w, s.h); }
    this.sel = null;
    this.drawOverlay();
    this.changed();
  }

  copySel() {
    const s = this.sel;
    if (!s) { toast(t('pt.selectFirst'), 'info'); return; }
    const c = document.createElement('canvas');
    c.width = Math.max(1, s.w);
    c.height = Math.max(1, s.h);
    if (s.lifted) c.getContext('2d').drawImage(s.img, 0, 0);
    else c.getContext('2d').drawImage(this.canvas, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
    this.clip = { img: c, x: s.x, y: s.y };
    this.updateButtons();
  }

  // dán: phần đã sao chép thành vùng chọn mới (lệch 20 điểm ảnh) — kéo để đặt chỗ
  paste() {
    if (!this.clip) return;
    this.dropSelection();
    this.snapshot();
    const img = document.createElement('canvas');
    img.width = this.clip.img.width;
    img.height = this.clip.img.height;
    img.getContext('2d').drawImage(this.clip.img, 0, 0);
    const x = Math.min(this.W - 10, this.clip.x + 20), y = Math.min(this.H - 10, this.clip.y + 20);
    const base = this.ctx.getImageData(0, 0, this.W, this.H);
    this.ctx.drawImage(img, x, y);
    this.clip = { ...this.clip, x, y };
    this.setTool('select');
    this.sel = { x, y, w: img.width, h: img.height, lifted: true, img, base };
    this.drawOverlay();
    this.changed();
  }

  // lật vùng chọn (hoặc cả hình khi chưa chọn)
  flip(horizontal) {
    const mirror = (src) => {
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const g = c.getContext('2d');
      g.translate(horizontal ? c.width : 0, horizontal ? 0 : c.height);
      g.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
      g.drawImage(src, 0, 0);
      return c;
    };
    if (this.sel) {
      this.lift();
      const s = this.sel;
      s.img = mirror(s.img);
      this.ctx.putImageData(s.base, 0, 0);
      this.ctx.drawImage(s.img, s.x, s.y);
    } else {
      this.snapshot();
      const m = mirror(this.canvas);
      this.ctx.clearRect(0, 0, this.W, this.H);
      this.ctx.drawImage(m, 0, 0);
    }
    this.drawOverlay();
    this.changed();
  }

  // khung chọn nét đứt + dấu tâm xoay
  drawOverlay() {
    const o = this.overlay;
    if (!o) return;
    o.clearRect(0, 0, this.W, this.H);
    const s = this.sel;
    if (s && s.w > 0 && s.h > 0) {
      o.save();
      o.lineWidth = 3;
      o.strokeStyle = '#FFFFFF';
      o.strokeRect(s.x + 0.5, s.y + 0.5, s.w, s.h);
      o.setLineDash([10, 7]);
      o.lineWidth = 2;
      o.strokeStyle = '#855CD6';
      o.strokeRect(s.x + 0.5, s.y + 0.5, s.w, s.h);
      o.restore();
    }
    const m = this.root.querySelector('.pt-center');
    if (m) { m.style.left = `${(this.center.x / this.W) * 100}%`; m.style.top = `${(this.center.y / this.H) * 100}%`; }
    this.updateButtons();
  }

  // ---------------------------------------------------------------- vẽ
  snapshot() {
    this.undo.push(this.ctx.getImageData(0, 0, this.W, this.H));
    if (this.undo.length > UNDO_MAX) this.undo.shift();
    this.redo = [];
    this.updateButtons();
  }

  step(from, to) {
    if (!from.length) return;
    this.dropSelection();
    to.push(this.ctx.getImageData(0, 0, this.W, this.H));
    this.ctx.putImageData(from.pop(), 0, 0);
    this.updateButtons();
    this.changed();
  }

  updateButtons() {
    const set = (pt, off) => { const b = this.root.querySelector(`[data-pt="${pt}"]`); if (b) b.disabled = off; };
    set('undo', !this.undo.length);
    set('redo', !this.redo.length);
    set('delSel', !this.sel);
    set('copy', !this.sel);
    set('paste', !this.clip);
  }

  async addText(p) {
    const text = await promptDialog(t('pt.textPrompt'), '');
    if (!text || !text.trim()) return;
    this.snapshot();
    const c = this.ctx;
    c.save();
    c.fillStyle = this.fill || this.stroke || '#000000';
    c.font = `800 ${Math.max(24, this.size * 4)}px Nunito, "Segoe UI", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text.trim().slice(0, 40), p.x, p.y);
    c.restore();
    this.updateButtons();
    this.changed();
  }

  // bút: màu Tô (như Scratch); tẩy: xóa
  strokeTo(a, b) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = this.tool === 'eraser' ? 'destination-out' : 'source-over';
    c.strokeStyle = this.fill || this.stroke || '#000000';
    c.lineWidth = this.tool === 'eraser' ? Math.max(8, this.size * 2) : this.size;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x + (a.x === b.x && a.y === b.y ? 0.01 : 0), b.y);
    c.stroke();
    c.restore();
  }

  // đường thẳng: màu Viền; hình tròn / chữ nhật: tô màu Tô, viền màu Viền với cỡ nét
  shape(a, b) {
    const c = this.ctx;
    c.save();
    c.lineWidth = this.size;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    if (this.tool === 'line') {
      c.strokeStyle = this.stroke || this.fill || '#000000';
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    } else {
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
      if (this.tool === 'rect') c.rect(x, y, w, h);
      else c.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
      if (this.fill) { c.fillStyle = this.fill; c.fill(); }
      if (this.stroke) { c.strokeStyle = this.stroke; c.stroke(); }
      if (!this.fill && !this.stroke) { c.strokeStyle = '#000000'; c.stroke(); }
    }
    c.restore();
  }

  // đổ màu vùng liền kề cùng màu (dung sai nhỏ)
  flood(x0, y0, color) {
    const W = this.W, H = this.H;
    if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
    const img = this.ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const at = (x, y) => (y * W + x) * 4;
    const i0 = at(x0, y0);
    const target = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
    const hex = color.replace('#', '');
    const fill = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 255];
    const same = (i) => Math.abs(d[i] - target[0]) + Math.abs(d[i + 1] - target[1]) + Math.abs(d[i + 2] - target[2]) + Math.abs(d[i + 3] - target[3]) <= 48;
    if (target.every((v, k) => Math.abs(v - fill[k]) < 2)) return;
    const seen = new Uint8Array(W * H);
    const stack = [[x0, y0]];
    while (stack.length) {
      const [x, y] = stack.pop();
      let xl = x;
      while (xl >= 0 && !seen[y * W + xl] && same(at(xl, y))) xl--;
      xl++;
      let up = false, down = false;
      for (let xx = xl; xx < W && !seen[y * W + xx] && same(at(xx, y)); xx++) {
        const i = at(xx, y);
        seen[y * W + xx] = 1;
        d[i] = fill[0]; d[i + 1] = fill[1]; d[i + 2] = fill[2]; d[i + 3] = fill[3];
        if (y > 0) { const ok = !seen[(y - 1) * W + xx] && same(at(xx, y - 1)); if (ok && !up) stack.push([xx, y - 1]); up = ok; }
        if (y < H - 1) { const ok = !seen[(y + 1) * W + xx] && same(at(xx, y + 1)); if (ok && !down) stack.push([xx, y + 1]); down = ok; }
      }
    }
    this.ctx.putImageData(img, 0, 0);
  }

  // ảnh hiện tại thành trang phục (cắt viền trong suốt) hoặc phông nền (cả khung, nền trắng); null nếu khung trống
  export() {
    if (this.opts.backdrop) {
      const c = document.createElement('canvas');
      c.width = this.W / SCALE;
      c.height = this.H / SCALE;
      const g = c.getContext('2d');
      g.fillStyle = '#FFFFFF';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(this.canvas, 0, 0, c.width, c.height);
      return { src: c.toDataURL('image/jpeg', 0.9), w: c.width, h: c.height };
    }
    try { return canvasToCostume(this.canvas, this.px, this.center); } catch (e) { if (e.code === 'empty') return null; throw e; }
  }

  save() {
    this.dropSelection();
    let costume;
    try { costume = this.export(); } catch (_) { toast(t('st.imgErr.tooBig'), 'error'); return; }
    if (!costume) { toast(t('pt.empty'), 'error'); return; }
    this.on.save(costume);
  }
}
