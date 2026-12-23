// Khung vẽ của rùa (Level 3): vẽ world.items lên canvas — tờ giấy 400 × 400 (gốc giữa, y hướng lên), lưới mờ + trục,
// hình mẫu mờ phía sau (bài vẽ), các con rùa (tam giác chỉ hướng).
import { PAPER } from '../../pylab/turtle.js';

export class TurtleView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = null;
    this.ghost = null;      // world của lời giải (hình mẫu)
    this.showGhost = true;
    this.lastVersion = -1;
    this.dirty = true;
  }

  setWorld(w) { this.world = w; this.dirty = true; }
  setGhost(w) { this.ghost = w; this.dirty = true; }

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.max(120, Math.floor(Math.min(r.width, r.height)));
    this.canvas.style.width = size + 'px';
    this.canvas.style.height = size + 'px';
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.dirty = true;
  }

  // điểm trên canvas (CSS px) -> tọa độ của rùa
  toWorld(px, py) {
    const s = this.canvas.clientWidth / PAPER;
    return { x: Math.round(px / s - PAPER / 2), y: Math.round(PAPER / 2 - py / s) };
  }

  frame() {
    const w = this.world;
    if (!this.dirty && w && w.version === this.lastVersion) return;
    this.lastVersion = w ? w.version : -1;
    this.dirty = false;
    this.draw();
  }

  draw() {
    const { ctx, canvas } = this;
    const w = this.world;
    const S = canvas.width / PAPER;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = (w && w.bg) || '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // tọa độ rùa -> điểm ảnh: gốc giữa, y lên
    ctx.setTransform(S, 0, 0, -S, canvas.width / 2, canvas.height / 2);
    this.grid();
    if (this.ghost && this.showGhost) this.items(this.ghost.items, 0.22, true);
    if (w) {
      this.items(w.items, 1, false);
      for (const p of w.pens) if (p.visible) this.turtle(p);
    }
  }

  grid() {
    const { ctx } = this;
    const S = this.canvas.width / PAPER;
    ctx.lineWidth = 1 / S;
    for (let v = -PAPER / 2; v <= PAPER / 2; v += 25) {
      ctx.strokeStyle = v === 0 ? 'rgba(31,35,51,.28)' : (v % 100 === 0 ? 'rgba(31,35,51,.12)' : 'rgba(31,35,51,.05)');
      ctx.beginPath(); ctx.moveTo(v, -PAPER / 2); ctx.lineTo(v, PAPER / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-PAPER / 2, v); ctx.lineTo(PAPER / 2, v); ctx.stroke();
    }
  }

  items(list, alpha, ghost) {
    const { ctx } = this;
    const S = this.canvas.width / PAPER;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const it of list) {
      if (it.t === 'fill') {
        ctx.fillStyle = ghost ? '#868E96' : it.color;
        ctx.beginPath();
        it.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
      } else if (it.t === 'line') {
        ctx.strokeStyle = ghost ? '#495057' : it.color;
        ctx.lineWidth = ghost ? Math.max(it.width, 3) : it.width;
        if (ghost) ctx.setLineDash([6 / 1, 5 / 1]); else ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      } else if (it.t === 'dot') {
        ctx.fillStyle = ghost ? '#495057' : it.color;
        ctx.beginPath(); ctx.arc(it.x, it.y, Math.max(0.5, it.r), 0, Math.PI * 2); ctx.fill();
      } else if (it.t === 'text') {
        ctx.save();
        ctx.scale(1, -1);
        ctx.fillStyle = ghost ? '#495057' : it.color;
        ctx.font = `700 ${it.size}px Nunito, sans-serif`;
        ctx.textAlign = it.align === 'center' ? 'center' : it.align === 'right' ? 'right' : 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(it.text, it.x, -it.y);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
    void S;
  }

  turtle(p) {
    const { ctx } = this;
    const a = (p.heading * Math.PI) / 180;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(11, 0); ctx.lineTo(-7, 7); ctx.lineTo(-3, 0); ctx.lineTo(-7, -7); ctx.closePath();
    ctx.fillStyle = p.color === '#FFFFFF' ? '#1F2333' : p.color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  toDataURL() { try { return this.canvas.toDataURL('image/png'); } catch (_) { return null; } }
}
