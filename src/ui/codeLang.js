// Ngôn ngữ lập trình (bản 2.19): chữ trên khối lệnh (robot Level 1, sân khấu Level 2) và thông báo / gợi ý của trình
// soạn Python (robot, Python thuần Level 3) — Tiếng Việt hoặc English, tách khỏi ngôn ngữ giao diện. Chưa chọn thì theo
// ngôn ngữ giao diện. Một cài đặt chung: bấm nút ở khu nào thì mọi khu lập trình đổi theo.
import { getLang, t } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml } from './dialogs.js';

let settingsOf = () => ({});
export function initCodeLang(fn) { settingsOf = fn; }

export function codeLang() {
  const s = settingsOf() || {};
  return s.codeLang === 'en' || s.codeLang === 'vi' ? s.codeLang : getLang();
}

// nút chuyển VI / EN (bấm được ở mọi nơi nhờ trình nghe chung trong main.js: [data-code-lang])
export function codeLangToggle(extra = '') {
  const cur = codeLang();
  const label = escapeHtml(t('codeLang.label'));
  return `<div class="code-lang ${extra}" role="group" aria-label="${label}" title="${escapeHtml(t('codeLang.tip'))}">
    <span class="code-lang-ic" aria-hidden="true">${icon('code', 14)}</span>${['vi', 'en'].map((l) => `<button type="button" class="code-lang-btn" data-code-lang="${l}" aria-pressed="${cur === l}" aria-label="${label}: ${l === 'vi' ? 'Tiếng Việt' : 'English'}">${l.toUpperCase()}</button>`).join('')}</div>`;
}

export function refreshCodeLangToggles(root = document) {
  const cur = codeLang();
  root.querySelectorAll('[data-code-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.codeLang === cur)));
}
