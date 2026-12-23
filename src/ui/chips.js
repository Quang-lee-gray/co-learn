// Nhãn nhỏ dùng nhiều nơi: level của chương trình học, vai trò tài khoản.
import { t } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml } from './dialogs.js';
import { levelLabel, LEVEL_INFO } from '../accounts/rules.js';

export function levelChip(level, small = false) {
  const info = LEVEL_INFO[level];
  if (!info) return '';
  return `<span class="lv-chip ${small ? 'sm' : ''}" style="--lc:${info.color}">${icon(info.icon, small ? 14 : 16)}<span>${escapeHtml(levelLabel(level))}</span></span>`;
}

export const roleLabel = (role) => t('role.' + role);

export function roleChip(role) {
  return `<span class="adm-role ${role}">${icon(role === 'admin' ? 'shield' : role === 'teacher' ? 'school' : 'user', 14)}${escapeHtml(roleLabel(role))}</span>`;
}
