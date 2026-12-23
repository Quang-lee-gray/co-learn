// In thẻ đăng nhập cho học sinh: xem trước trên màn hình rồi in (khổ A4, 8 thẻ một trang).
// Mật khẩu chỉ có khi vừa tạo / vừa đặt lại; không có thì để dòng trống cho giáo viên điền tay.
import { t } from '../i18n.js';
import { mocEmblem } from '../emblem.js';
import { icon } from '../icons.js';
import { escapeHtml } from '../dialogs.js';
import { CONFIG } from '../../config.js';
import { levelLabel, LEVEL_INFO } from '../../accounts/rules.js';

export function appAddress() {
  return location.origin + location.pathname.replace(/[^/]*$/, '');
}

// items: [{ user, password? }]
export function printCards(items) {
  const old = document.querySelector('.print-sheet');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'print-sheet';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', t('cards.title', { n: items.length }));
  const addr = appAddress();
  const cards = items.map(({ user, password }, idx) => {
    const color = user.level && LEVEL_INFO[user.level] ? LEVEL_INFO[user.level].color : CONFIG.brandColor;
    return `<article class="login-card" style="--lc:${color}">
      <header><span class="lc-logo">${mocEmblem(38, 'lc' + idx)}</span><span class="lc-app"><b>${escapeHtml(CONFIG.appName)}</b></span>${user.level ? `<span class="lc-level">${escapeHtml(levelLabel(user.level))}</span>` : ''}</header>
      <h3>${escapeHtml(user.displayName)}</h3>
      ${user.className ? `<p class="lc-class">${escapeHtml(t('cards.class'))}: ${escapeHtml(user.className)}</p>` : ''}
      <dl>
        <div><dt>${escapeHtml(t('auth.username'))}</dt><dd>${escapeHtml(user.username)}</dd></div>
        <div><dt>${escapeHtml(t('auth.password'))}</dt><dd>${password ? escapeHtml(password) : '<span class="lc-blank"></span>'}</dd></div>
      </dl>
      <footer><span class="lc-url">${escapeHtml(addr)}</span><span>${escapeHtml(t('cards.keep'))}</span></footer>
    </article>`;
  }).join('');
  el.innerHTML = `<div class="ps-bar">
      <div class="ps-text"><b>${escapeHtml(t('cards.title', { n: items.length }))}</b><span>${escapeHtml(t('cards.tip'))}</span></div>
      <button class="btn btn-primary" data-act="print">${icon('printer', 18)}<span>${escapeHtml(t('cards.print'))}</span></button>
      <button class="btn btn-ghost" data-act="close">${icon('close', 18)}<span>${escapeHtml(t('help.close'))}</span></button>
    </div>
    <div class="ps-cards">${cards}</div>`;
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    el.remove();
    document.body.classList.remove('printing-cards');
  };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'print') window.print();
    else close();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.classList.add('printing-cards');
  document.body.appendChild(el);
  setTimeout(() => el.querySelector('[data-act="print"]').focus(), 30);
  return { close };
}
