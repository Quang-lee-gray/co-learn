// Thẻ bài học ở đầu khu lập trình: mục tiêu, hướng dẫn + hình minh họa, cách chấm sao,
// gợi ý mở dần 3 mức, chọn sân thử, làm lại từ đầu, sang bài tiếp theo.
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml, richText } from './dialogs.js';
import { highlightPython } from './codeview.js';
import { fieldThumb } from './fieldThumb.js';
import { starsHtml } from './home.js';
import { checkLabel } from '../lessons/messages.js';
import { getLevel, lessonNumber, chapterNumber } from '../data/lessonRegistry.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';

// Gợi ý có nhiều dòng -> hiện như đoạn code
function hintHtml(text) {
  if (text.includes('\n')) return `<pre class="lc-code">${text.split('\n').map((l) => highlightPython(l) || ' ').join('\n')}</pre>`;
  return `<p>${richText(text)}</p>`;
}

export class LessonPanel {
  constructor(root, on) {
    this.root = root;
    this.on = on;
    this.lesson = null;
    this.collapsed = false;
    this.hints = 0;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || !root.contains(b) || b.disabled) return;
      const act = b.dataset.act;
      if (act === 'toggle') { this.collapsed = !this.collapsed; this.render(); if (this.on.layout) this.on.layout(); }
      else if (act === 'hint') {
        const n = parseInt(b.dataset.n, 10);
        if (n === this.hints + 1) { this.hints = n; this.render(); if (this.on.hint) this.on.hint(n); }
      } else if (act === 'variant') { if (this.on.variant) this.on.variant(parseInt(b.dataset.v, 10)); }
      else if (this.on[act]) this.on[act]();
    });
  }

  // state: { stars, hints, variant, field, path, next }
  show(lesson, state) {
    const changed = !this.lesson || this.lesson.id !== lesson.id;
    this.lesson = lesson;
    this.state = state;
    if (changed) { this.hints = state.hints || 0; this.collapsed = false; }
    this.render();
  }

  update(patch) {
    Object.assign(this.state, patch);
    this.render();
  }

  collapse(on) { this.collapsed = on; this.render(); }

  render() {
    const l = this.lesson;
    if (!l) { this.root.innerHTML = ''; return; }
    const s = this.state;
    const lang = getLang();
    const lv = getLevel(l.level);
    const field = s.field;
    const criteria = [
      ...l.pass.map((c) => ({ c, n: 1 })), ...l.stars2.map((c) => ({ c, n: 2 })), ...l.stars3.map((c) => ({ c, n: 3 })),
    ].map(({ c, n }) => `<li><span class="lc-st" title="${escapeHtml(t('lesson.starsFor', { n }))}">${starsHtml(n, 12)}</span><span>${richText(checkLabel(c, lang, field))}</span></li>`).join('');
    const hintBtns = l.hints.map((_, i) => {
      const n = i + 1;
      const open = n <= this.hints;
      const can = n === this.hints + 1;
      return `<button class="btn btn-sm lc-hint-btn ${open ? 'open' : ''}" data-act="hint" data-n="${n}" ${open || can ? '' : 'disabled'} title="${escapeHtml(can || open ? '' : t('lesson.hintLocked', { n: n - 1 }))}">${icon(open ? 'bulb' : (can ? 'bulb' : 'lock'), 16)}<span>${escapeHtml(t('lesson.hint', { n }))}</span></button>`;
    }).join('');
    const hintBody = l.hints.slice(0, this.hints).map((h, i) => `<div class="lc-hint"><b>${escapeHtml(t('lesson.hint', { n: i + 1 }))}</b>${hintHtml(pick(h, lang))}</div>`).join('');
    const variants = l.variants.length > 1
      ? `<div class="lc-variants"><span>${escapeHtml(t('lesson.variants'))}</span>${l.variants.map((_, v) => `<button class="seg-btn ${v === s.variant ? 'active' : ''}" data-act="variant" data-v="${v}" aria-pressed="${v === s.variant}">${escapeHtml(t('lesson.variant', { n: v + 1 }))}</button>`).join('')}<span class="lc-vnote" title="${escapeHtml(t('lesson.variantTip'))}">${icon('info', 15)}</span></div>`
      : '';
    this.root.classList.toggle('collapsed', this.collapsed);
    // bố cục cột đề bài: báo cho khung #workspace (không dùng :has() — đắt khi trang đổi liên tục lúc robot chạy)
    if (this.root.parentElement) this.root.parentElement.classList.toggle('lc-collapsed', this.collapsed);
    this.root.style.setProperty('--lv', lv.color);
    this.root.innerHTML = `
      <div class="lc-head">
        <span class="lc-level">${icon(lv.icon, 15)}${escapeHtml(t('lesson.badge', { level: chapterNumber(l.level), n: lessonNumber(l) }))}</span>
        <h3 class="lc-title">${escapeHtml(pick(l.title, lang))}</h3>
        <span class="lc-best" title="${escapeHtml(t('lesson.best'))}">${starsHtml(s.stars || 0, 16)}</span>
        <button class="btn btn-icon btn-ghost btn-sm lc-toggle" data-act="toggle" aria-expanded="${!this.collapsed}" title="${escapeHtml(t(this.collapsed ? 'lesson.expand' : 'lesson.collapse'))}" aria-label="${escapeHtml(t(this.collapsed ? 'lesson.expand' : 'lesson.collapse'))}">${icon('chevronDown', 18)}</button>
      </div>
      <p class="lc-goal">${icon('target', 16)}<span><b>${escapeHtml(t('lesson.goal'))}</b> ${richText(pick(l.goal, lang))}</span></p>
      <div class="lc-body">
        <div class="lc-main">
          ${field ? `<div class="lc-thumb">${fieldThumb(field, { path: s.path })}</div>` : ''}
          <div class="lc-intro"><p>${richText(pick(l.intro, lang))}</p></div>
        </div>
        <div class="lc-hints"><div class="lc-hint-row">${hintBtns}</div>${hintBody}</div>
        ${variants}
        <div class="lc-criteria"><h4>${escapeHtml(t('lesson.criteria'))}</h4><ul>${criteria}</ul></div>
        ${s.preview ? `<div class="lc-preview">${icon('eye', 16)}<span>${escapeHtml(t('lesson.previewNote'))}</span><button class="btn btn-sm btn-primary" data-act="exitPreview">${escapeHtml(t('lesson.previewExit'))}</button></div>` : ''}
        <div class="lc-actions">
          <button class="btn btn-sm btn-ghost" data-act="restart" ${s.preview ? 'disabled' : ''}>${icon('reset', 16)}<span>${escapeHtml(t('lesson.restart'))}</span></button>
          ${s.preview ? '' : `<button type="button" class="btn btn-sm btn-ghost lc-jump-comments" data-scroll-comments>${icon('bubble', 16)}<span>${escapeHtml(t('cm.jump'))}</span></button>`}
          ${s.teacher && !s.preview ? `<button class="btn btn-sm btn-toggle lc-teacher" data-act="solution">${icon('eye', 16)}<span>${escapeHtml(t('lesson.viewSolution'))}</span></button>` : ''}
          ${s.next ? `<button class="btn btn-sm ${s.stars ? 'btn-primary' : 'btn-ghost'}" data-act="next" ${s.nextOpen ? '' : 'disabled'} title="${escapeHtml(s.nextOpen ? pick(s.next.title, lang) : t('home.locked'))}"><span>${escapeHtml(t('lesson.next'))}</span>${icon('chevronRight', 16)}</button>` : ''}
        </div>

      </div>`;
  }
}
