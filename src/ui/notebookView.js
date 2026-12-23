// Sổ tay khối lệnh (bản 2.21.0-beta.10): hộp thoại thẻ ghi nhớ tự tạo từ các khối em đã dùng.
// Mặt trước: chính khối đó (vẽ bằng Blockly, lấy số / lựa chọn em đã đặt). Bấm thẻ để lật: khối làm gì, em dùng lần đầu ở
// bài nào, bao nhiêu lần. "Nhớ rồi" -> thẻ lên hộp (ôn lại sau 1, 2, 4, 8, 16 ngày); "Chưa nhớ" -> ôn lại sau 10 phút.
import { t, getLang } from './i18n.js';
import { openModal, escapeHtml } from './dialogs.js';
import { icon } from './icons.js';
import { usedBlocks, deck, dueCount, reviewCard, BOX_DAYS } from '../lessons/notebook.js';
import { renderBlockPreview, describeBlock } from './blocks/editor.js';

// opts: { progress, lessons, statements, extra (dự án tự do), lessonTitle(id), theme, cb, onSave(progress) }
export function openNotebook(opts) {
  const lang = getLang();
  const used = usedBlocks(opts.progress, opts.lessons, { statements: opts.statements, extra: opts.extra || [] });
  let list = deck(used, opts.progress.cards);
  let i = 0, flipped = false, preview = null, reviewed = 0;
  const html = `<div class="nb">
      <p class="nb-sub" data-slot="sub"></p>
      <div class="nb-stage" data-slot="stage"></div>
      <div class="nb-actions" data-slot="actions"></div>
      <div class="nb-chips" data-slot="chips" role="list"></div>
    </div>`;
  return openModal({
    title: t('nb.title'), html, cls: 'nb-modal', buttons: [{ text: t('help.close'), value: true }],
    onOpen: (root) => {
      const $ = (s) => root.querySelector(`[data-slot="${s}"]`);
      const render = () => {
        if (preview) { preview.dispose(); preview = null; }
        const due = dueCount(used, opts.progress.cards);
        $('sub').textContent = used.size ? t('nb.sub', { n: used.size, due }) : '';
        if (!list.length) {
          $('stage').innerHTML = `<div class="nb-empty">${icon('book', 40)}<p>${escapeHtml(t('nb.empty'))}</p></div>`;
          $('actions').innerHTML = '';
          $('chips').innerHTML = '';
          return;
        }
        const c = list[i];
        const card = opts.progress.cards[c.type];
        const box = card ? card.box : 0;
        const isDue = !card || card.due <= Date.now();
        const desc = describeBlock(c.sample, { variables: c.vars, lang });
        const first = c.firstLesson ? opts.lessonTitle(c.firstLesson) : t('nb.freePlay');
        $('stage').innerHTML = `
          <div class="nb-card ${flipped ? 'flipped' : ''}" data-act="flip" role="button" tabindex="0" aria-label="${escapeHtml(t('nb.flip'))}">
            <div class="nb-face nb-front" ${flipped ? 'hidden' : ''}>
              <div class="nb-block" data-slot="block"></div>
              <p class="nb-ask">${escapeHtml(t('nb.ask'))}</p>
              <span class="nb-tap">${icon('rotateCw', 15)}${escapeHtml(t('nb.flip'))}</span>
            </div>
            <div class="nb-face nb-back" ${flipped ? '' : 'hidden'}>
              <h3 class="nb-name">${escapeHtml(desc.text)}</h3>
              <p class="nb-tip">${escapeHtml(desc.tip || t('nb.noTip'))}</p>
              <dl class="nb-facts">
                <dt>${escapeHtml(t('nb.firstUsed'))}</dt><dd>${escapeHtml(first)}</dd>
                <dt>${escapeHtml(t('nb.usedTimes'))}</dt><dd>${escapeHtml(t('nb.usedCount', { n: c.count, k: Math.max(1, c.lessons.length) }))}</dd>
              </dl>
            </div>
            <div class="nb-box" title="${escapeHtml(t('nb.boxTip'))}">${BOX_DAYS.slice(1).map((_, k) => `<i class="${k < box ? 'on' : ''}"></i>`).join('')}</div>
            ${isDue ? `<span class="nb-due">${escapeHtml(t(card ? 'nb.dueReview' : 'nb.new'))}</span>` : ''}
          </div>`;
        $('actions').innerHTML = flipped
          ? `<button class="btn nb-again" data-act="again">${icon('reset', 18)}${escapeHtml(t('nb.again'))}</button>
             <button class="btn btn-primary nb-know" data-act="know">${icon('check', 18)}${escapeHtml(t('nb.know'))}</button>`
          : `<button class="btn btn-ghost" data-act="prev" ${i === 0 ? 'disabled' : ''} aria-label="${escapeHtml(t('nb.prev'))}">${icon('chevronLeft', 18)}</button>
             <span class="nb-count">${i + 1} / ${list.length}</span>
             <button class="btn btn-ghost" data-act="next" ${i >= list.length - 1 ? 'disabled' : ''} aria-label="${escapeHtml(t('nb.next'))}">${icon('chevronRight', 18)}</button>`;
        $('chips').innerHTML = list.map((x, k) => {
          const cd = opts.progress.cards[x.type];
          const d = !cd || cd.due <= Date.now();
          return `<button class="nb-chip ${k === i ? 'on' : ''} ${d ? 'due' : ''}" role="listitem" data-act="go" data-i="${k}" title="${escapeHtml(describeBlock(x.sample, { variables: x.vars, lang }).text)}">${k + 1}</button>`;
        }).join('');
        if (!flipped) {
          const slot = root.querySelector('[data-slot="block"]');
          requestAnimationFrame(() => { if (slot.isConnected) preview = renderBlockPreview(slot, c.sample, { variables: c.vars, theme: opts.theme, cb: opts.cb, lang }); });
        }
      };
      const review = (remembered) => {
        const c = list[i];
        reviewCard(opts.progress, c.type, remembered);
        reviewed++;
        opts.onSave(opts.progress);
        flipped = false;
        if (i < list.length - 1) i++;
        render();
      };
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b || !root.contains(b)) return;
        const act = b.dataset.act;
        if (act === 'flip') { flipped = !flipped; render(); }
        else if (act === 'know') review(true);
        else if (act === 'again') review(false);
        else if (act === 'prev') { i = Math.max(0, i - 1); flipped = false; render(); }
        else if (act === 'next') { i = Math.min(list.length - 1, i + 1); flipped = false; render(); }
        else if (act === 'go') { i = Number(b.dataset.i) || 0; flipped = false; render(); }
      });
      root.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-act="flip"]')) { e.preventDefault(); flipped = !flipped; render(); }
      });
      // đóng hộp thoại: dọn khu vẽ khối
      const obs = new MutationObserver(() => { if (!root.isConnected) { if (preview) preview.dispose(); obs.disconnect(); } });
      obs.observe(document.body, { childList: true });
      render();
    },
  }).then(() => reviewed);
}
