// Hàm dùng chung cho Bảng quản lý (admin / giáo viên).
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml } from '../dialogs.js';
import { avatarSvg } from '../avatars.js';
import { stripDiacritics, LEVELS, levelLabel } from '../../accounts/rules.js';
import { levelChip } from '../chips.js';

export { levelChip };

// tìm kiếm không cần gõ dấu, không phân biệt hoa thường
export const searchKey = (s) => stripDiacritics(String(s || '')).toLowerCase();
export const matches = (q, ...fields) => !q || fields.some((f) => searchKey(f).includes(q));

const locale = () => (getLang() === 'en' ? 'en-GB' : 'vi-VN');
export function fmtDate(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}
export function fmtDateTime(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
// "hôm nay", "hôm qua", "3 ngày trước"...
export function fmtAgo(ms) {
  if (!ms) return t('adm.never');
  const day = 86400000;
  const start = new Date(); start.setHours(0, 0, 0, 0);
  if (ms >= start.getTime()) return t('adm.today');
  if (ms >= start.getTime() - day) return t('adm.yesterday');
  const d = Math.floor((start.getTime() - ms) / day) + 1;
  if (d < 31) return t('adm.daysAgo', { n: d });
  return fmtDate(ms);
}

export function personCell(u, { sub } = {}) {
  return `<span class="adm-person">${avatarSvg(u.avatar || 0, 30)}<span><b>${escapeHtml(u.displayName)}</b><small>${escapeHtml(sub !== undefined ? sub : u.username)}</small></span></span>`;
}

export function statusChip(locked) {
  return locked
    ? `<span class="adm-status off">${icon('lock', 13)}${escapeHtml(t('adm.locked'))}</span>`
    : `<span class="adm-status on">${escapeHtml(t('adm.active'))}</span>`;
}

export function levelOptions(selected, { any = false, anyLabel } = {}) {
  return (any ? `<option value="">${escapeHtml(anyLabel || t('adm.allLevels'))}</option>` : '')
    + LEVELS.map((n) => `<option value="${n}" ${Number(selected) === n ? 'selected' : ''}>${escapeHtml(levelLabel(n))}</option>`).join('');
}

export function classOptions(classes, selected, { any = false, anyLabel, none = false, noneLabel } = {}) {
  return (any ? `<option value="">${escapeHtml(anyLabel || t('adm.allClasses'))}</option>` : '')
    + (none ? `<option value="none" ${selected === 'none' ? 'selected' : ''}>${escapeHtml(noneLabel || t('adm.noClass'))}</option>` : '')
    + classes.map((c) => `<option value="${c.id}" ${Number(selected) === c.id ? 'selected' : ''}>${escapeHtml(c.name)} · L${c.level}</option>`).join('');
}

export function downloadBytes(bytes, filename, type) {
  const blob = new Blob([bytes], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const fileStamp = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const safeName = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, '').trim() || 'robonhi';

// Hiện lỗi dưới một ô trong biểu mẫu (field = name của ô)
export function showFieldError(form, field, msg) {
  form.querySelectorAll('.f-err').forEach((x) => x.remove());
  form.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  if (!msg) return;
  const input = field && form.querySelector(`[name="${field}"]`);
  const p = document.createElement('p');
  p.className = 'f-err';
  p.setAttribute('role', 'alert');
  p.textContent = msg;
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    (input.closest('.f-row') || input.parentElement).appendChild(p);
    input.focus();
  } else {
    form.querySelector('.f-actions').before(p);
  }
}

export function field(label, control, hint = '') {
  return `<label class="f-row"><span class="f-label">${escapeHtml(label)}</span>${control}${hint ? `<small class="f-hint">${escapeHtml(hint)}</small>` : ''}</label>`;
}
