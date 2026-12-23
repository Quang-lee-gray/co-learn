// Hộp thoại xác nhận và thông báo nổi (toast).
import { t } from './i18n.js';
import { icon } from './icons.js';

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Đoạn văn có `code` và **đậm** -> HTML an toàn
export function richText(s) {
  return escapeHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}

// cls: lớp CSS thêm cho hộp thoại (ví dụ hộp thoại rộng); buttons: [{ text, value, primary }]
export function openModal({ title, html, buttons, onOpen, cls }) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = `
      <div class="modal ${cls || ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <h2 id="modal-title">${escapeHtml(title)}</h2>
          <button class="btn btn-icon btn-ghost modal-x" aria-label="${escapeHtml(t('help.close'))}">${icon('close')}</button>
        </div>
        <div class="modal-body">${html}</div>
        <div class="modal-foot"></div>
      </div>`;
    const foot = back.querySelector('.modal-foot');
    const prevFocus = document.activeElement;
    const close = (value) => {
      document.removeEventListener('keydown', onKey, true);
      back.classList.add('closing');
      setTimeout(() => back.remove(), 120);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      // nhiều hộp thoại chồng nhau: Esc chỉ đóng hộp trên cùng
      const open = document.querySelectorAll('.modal-backdrop:not(.closing)');
      if (open[open.length - 1] !== back) return;
      e.stopPropagation(); e.preventDefault(); close(false);
    };
    buttons.forEach((b, i) => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.cls || (b.primary ? 'btn-primary' : 'btn-ghost'));
      if (b.icon) el.innerHTML = icon(b.icon, 18);
      el.appendChild(document.createTextNode(b.text));
      if (b.act) el.dataset.act = b.act;
      el.addEventListener('click', () => close(b.value));
      foot.appendChild(el);
      if (!onOpen && (b.primary || i === buttons.length - 1)) setTimeout(() => el.focus(), 30);
    });
    if (!buttons.length) foot.remove();
    back.querySelector('.modal-x').addEventListener('click', () => close(false));
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(false); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    if (onOpen) onOpen(back, close);
  });
}

export function confirmDialog(title, body) {
  return openModal({
    title,
    html: `<p>${richText(body)}</p>`,
    buttons: [{ text: t('dialog.cancel'), value: false }, { text: t('dialog.ok'), value: true, primary: true }],
  });
}

export function infoDialog(title, html) {
  return openModal({ title, html, buttons: [{ text: t('help.close'), value: true, primary: true }] });
}

// Hộp thoại nhập chữ. Trả về chuỗi đã nhập, hoặc null nếu bấm Hủy.
export function promptDialog(title, defaultValue = '') {
  let input;
  const p = openModal({
    title,
    html: `<input class="modal-input" type="text" maxlength="60" spellcheck="false" autocomplete="off" value="${escapeHtml(defaultValue)}">`,
    buttons: [{ text: t('dialog.cancel'), value: false }, { text: t('dialog.ok'), value: true, primary: true }],
    onOpen: (root) => {
      input = root.querySelector('.modal-input');
      setTimeout(() => { input.focus(); input.select(); }, 40);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); root.querySelector('.btn-primary').click(); }
      });
    },
  });
  return p.then((ok) => (ok ? input.value : null));
}

let toastHost = null;
export function toast(message, kind = 'info', opts = {}) {
  if (!toastHost) {
    toastHost = document.createElement('div');
    toastHost.className = 'toast-host';
    toastHost.setAttribute('role', 'status');
    toastHost.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastHost);
  }
  const el = document.createElement('div');
  el.className = 'toast toast-' + kind;
  el.innerHTML = icon(kind === 'error' ? 'alert' : kind === 'success' ? 'check' : 'info', 18) + `<span>${escapeHtml(message)}</span>`;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  if (opts.action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-action';
    b.textContent = opts.action.label;
    b.addEventListener('click', () => { close(); opts.action.onClick(); });
    el.appendChild(b);
  }
  toastHost.appendChild(el);
  if (!opts.sticky) setTimeout(close, kind === 'error' ? 5000 : 2600);
}
