// Đấu trường Code (bản 2.21.0-beta.23): phần "đề" của ô câu hỏi nhanh — vẽ theo q.view:
//   code    → khung code Python tô màu (+ các dòng nhập nếu có)
//   go      → khối VEXcode GO chỉ xem
//   scratch → khối Scratch chỉ xem của 1–3 nhân vật
//   grid    → lưới sân robot (ô màu, robot ở ô xuất phát, 4 ô đánh dấu A–D) + khối VEXcode GO
// Mỗi lần show() giải phóng khung khối cũ (không để sót vùng vẽ Blockly).
import { escapeHtml } from '../dialogs.js';
import { highlightPython } from '../codeview.js';
import { renderStatePreview } from '../blocks/editor.js';
import { renderStudioPreview } from '../studio/editor.js';
import { SPRITES } from '../../studio/library.js';

const pickL = (o, lang) => (o && (o[lang] || o.vi)) || '';

export class QuestionView {
  constructor(el, opts = {}) {
    this.el = el;
    this.opts = opts;      // { theme(): 'light'|'dark', look(): khối màu, inputLabel(lang) }
    this.previews = [];
  }

  dispose() {
    for (const p of this.previews) p.dispose();
    this.previews = [];
    this.el.innerHTML = '';
  }

  show(q, lang) {
    this.dispose();
    const v = q.view || { type: 'code', code: q.code };
    this.el.dataset.view = v.type;
    const theme = this.opts.theme ? this.opts.theme() : 'light';
    const cb = this.opts.look ? this.opts.look() : null;
    const blocks = (host, state, studio) => {
      try { this.previews.push((studio ? renderStudioPreview : renderStatePreview)(host, state, { theme, cb, lang })); } catch (_) { host.textContent = '…'; }
    };
    if (v.type === 'code') {
      const input = v.input && v.input.length ? `<div class="ar-q-input"><small>${escapeHtml(this.opts.inputLabel ? this.opts.inputLabel(lang) : 'input')}</small><code>${v.input.map(escapeHtml).join('<br>')}</code></div>` : '';
      this.el.innerHTML = `<pre class="ar-q-code">${v.code.split('\n').map((l) => highlightPython(l)).join('\n')}</pre>${input}`;
      return;
    }
    if (v.type === 'go') {
      this.el.innerHTML = '<div class="ar-q-blocks"></div>';
      blocks(this.el.firstChild, v.state, false);
      return;
    }
    if (v.type === 'scratch') {
      this.el.innerHTML = v.scripts.map((s, i) => `<div class="ar-q-sprite"><span class="ar-q-who">${escapeHtml(spriteName(s, lang))}</span><div class="ar-q-blocks" data-i="${i}"></div></div>`).join('');
      v.scripts.forEach((s, i) => blocks(this.el.querySelector(`.ar-q-blocks[data-i="${i}"]`), { blocks: s.state, variables: s.variables || [] }, true));
      return;
    }
    if (v.type === 'grid') {
      this.el.innerHTML = '<div class="ar-q-gridwrap"><canvas class="ar-q-grid" width="160" height="160" aria-hidden="true"></canvas><div class="ar-q-blocks"></div></div>';
      drawGrid(this.el.querySelector('canvas'), v, theme);
      if (v.blocks) blocks(this.el.querySelector('.ar-q-blocks'), v.blocks, false);
    }
  }
}

function spriteName(s, lang) {
  const lib = SPRITES[s.lib];
  return s.sprite || pickL(lib && lib.name, lang);
}

// lưới sân robot: hàng 0 ở DƯỚI (y hướng lên như sân 2D), robot là mũi tên ở ô xuất phát
export function drawGrid(cv, v, theme = 'light') {
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const size = 160;
  cv.width = size * dpr; cv.height = size * dpr;
  cv.style.width = size + 'px'; cv.style.height = size + 'px';
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = v.cols, s = size / n;
  const dark = theme === 'dark';
  g.fillStyle = dark ? '#111827' : '#FFFFFF';
  g.fillRect(0, 0, size, size);
  const at = (c, r) => [c * s, (n - 1 - r) * s];
  for (const z of v.zones || []) { const [x, y] = at(z.c, z.r); g.fillStyle = z.color; g.fillRect(x + 1, y + 1, s - 2, s - 2); }
  g.strokeStyle = dark ? '#334155' : '#CBD5E1';
  g.lineWidth = 1;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s + 0.5, 0); g.lineTo(i * s + 0.5, size); g.stroke(); g.beginPath(); g.moveTo(0, i * s + 0.5); g.lineTo(size, i * s + 0.5); g.stroke(); }
  for (const m of v.marks || []) {
    const [x, y] = at(m.c, m.r);
    g.fillStyle = 'rgba(251,191,36,.95)';
    g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.36, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1F2937';
    g.font = `700 ${Math.round(s * 0.42)}px "Plus Jakarta Sans", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(m.label, x + s / 2, y + s / 2 + 1);
  }
  // robot (mũi tên xanh) ở ô xuất phát
  const st = v.start;
  const [rx, ry] = at(st.c, st.r);
  g.save();
  g.translate(rx + s / 2, ry + s / 2);
  g.rotate(((st.heading || 0) * Math.PI) / 180);
  g.fillStyle = '#059669';
  g.beginPath(); g.moveTo(0, -s * 0.38); g.lineTo(s * 0.3, s * 0.3); g.lineTo(0, s * 0.14); g.lineTo(-s * 0.3, s * 0.3); g.closePath(); g.fill();
  g.restore();
}
