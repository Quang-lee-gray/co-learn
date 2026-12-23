// Hướng dẫn nhanh khi mở lần đầu: làm tối màn hình, chiếu sáng từng khu vực kèm lời giải thích (5 bước).
import { t } from './i18n.js';
import { escapeHtml, richText } from './dialogs.js';

// steps: [{ target: 'css selector', title, text }]
export function startTour(steps, { onDone } = {}) {
  const list = steps.filter((s) => document.querySelector(s.target));
  if (!list.length) { if (onDone) onDone(); return null; }
  const el = document.createElement('div');
  el.className = 'tour';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = '<div class="tour-spot"></div><div class="tour-pop" role="document"></div>';
  const spot = el.querySelector('.tour-spot');
  const pop = el.querySelector('.tour-pop');
  let i = 0;
  const finish = () => {
    window.removeEventListener('resize', place);
    document.removeEventListener('keydown', onKey, true);
    el.remove();
    if (onDone) onDone();
  };
  const place = () => {
    const target = document.querySelector(list[i].target);
    if (!target) return;
    const r = target.getBoundingClientRect();
    const pad = 6;
    Object.assign(spot.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    const W = window.innerWidth, H = window.innerHeight;
    const pw = Math.min(340, W - 24);
    pop.style.width = pw + 'px';
    const ph = pop.offsetHeight || 160;
    // đặt khung lời giải thích ở bên có nhiều chỗ trống nhất
    let left, top;
    if (r.right + pw + 24 < W) { left = r.right + 14; top = r.top; }
    else if (r.left - pw - 24 > 0) { left = r.left - pw - 14; top = r.top; }
    else if (r.bottom + ph + 24 < H) { left = r.left; top = r.bottom + 14; }
    else { left = r.left; top = r.top - ph - 14; }
    left = Math.max(12, Math.min(W - pw - 12, left));
    top = Math.max(12, Math.min(H - ph - 12, top));
    Object.assign(pop.style, { left: `${left}px`, top: `${top}px` });
  };
  const render = () => {
    const s = list[i];
    const last = i === list.length - 1;
    pop.innerHTML = `<div class="tour-step">${escapeHtml(t('tour.step', { n: i + 1, total: list.length }))}</div>
      <h3>${escapeHtml(s.title)}</h3><p>${richText(s.text)}</p>
      <div class="tour-actions">
        <button class="btn btn-ghost btn-sm" data-act="skip">${escapeHtml(t('tour.skip'))}</button>
        <span class="tour-dots">${list.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
        ${i > 0 ? `<button class="btn btn-ghost btn-sm" data-act="prev">${escapeHtml(t('tour.prev'))}</button>` : ''}
        <button class="btn btn-primary btn-sm" data-act="next">${escapeHtml(t(last ? 'tour.done' : 'tour.next'))}</button>
      </div>`;
    place();
    requestAnimationFrame(place);
    const nb = pop.querySelector('[data-act="next"]');
    if (nb) nb.focus();
  };
  const go = (d) => {
    i += d;
    if (i >= list.length) { finish(); return; }
    if (i < 0) i = 0;
    render();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1); }
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'skip') finish();
    else if (b.dataset.act === 'next') go(1);
    else if (b.dataset.act === 'prev') go(-1);
  });
  window.addEventListener('resize', place);
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(el);
  render();
  return { close: finish };
}
