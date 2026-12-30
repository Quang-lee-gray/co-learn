// Thẻ "Nhật ký" (chỉ admin): ai đã tạo / sửa / khóa / đặt lại mật khẩu / xóa tài khoản nào, lớp học, bài học.
import { t, getLang } from '../i18n.js';
import { getLesson } from '../../data/lessonRegistry.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { apiGet, apiErrorText } from '../api.js';
import { levelLabel } from '../../accounts/rules.js';
import { toCsv } from '../../accounts/sheet.js';
import { fmtDateTime, downloadBytes, fileStamp } from './common.js';

const ACTIONS = ['user.create', 'user.update', 'user.lock', 'user.unlock', 'user.resetPassword', 'user.passwordChange', 'user.delete', 'class.', 'class.unlocks', 'content.update', 'auth.setup'];

export class AuditTab {
  constructor(view) {
    this.view = view;
    this.entries = [];
    this.more = false;
    this.q = '';
    this.action = '';
    this.classes = new Map();
    this.people = new Map();
  }

  query(before) {
    const p = new URLSearchParams({ limit: '100' });
    if (this.action) p.set('action', this.action);
    if (this.q.trim()) p.set('q', this.q.trim());
    if (before) p.set('before', String(before));
    return 'audit?' + p.toString();
  }

  async load() {
    const [r, c, a, b] = await Promise.all([apiGet(this.query()), apiGet('classes'), apiGet('users?role=teacher'), apiGet('users?role=admin')]);
    this.entries = r.entries;
    this.more = r.more;
    this.classes = new Map(c.classes.map((x) => [x.id, x.name]));
    this.people = new Map([...a.users, ...b.users].map((u) => [u.id, u.displayName]));
  }

  className(id) { return id === null || id === undefined ? t('adm.noClass') : (this.classes.get(id) || `#${id}`); }

  // mô tả chi tiết thay đổi bằng lời
  detail(e) {
    const d = e.details || {};
    const parts = [];
    const val = (field, x) => {
      if (field === 'level') return x ? levelLabel(x) : '—';
      if (field === 'classId') return this.className(x);
      if (field === 'locked' || field === 'unlockAll' || field === 'arenaOn') return t(x ? 'adm.yes' : 'adm.no');
      if (field === 'role') return t('role.' + x);
      if (field === 'classIds') return (x || []).map((id) => this.className(id)).join(', ') || '—';
      if (field === 'teacherIds') return (x || []).map((id) => this.people.get(id) || `#${id}`).join(', ') || '—';
      return x === '' || x === null || x === undefined ? '—' : String(x);
    };
    if (d.changes) {
      for (const [field, [from, to]] of Object.entries(d.changes)) {
        if (field === 'avatar') continue;
        parts.push(`${t('audit.f.' + field)}: ${val(field, from)} → ${val(field, to)}`);
      }
    }
    if (d.role && e.action !== 'user.update') parts.push(`${t('audit.f.role')}: ${t('role.' + d.role)}`);
    if (d.level) parts.push(levelLabel(d.level));
    if (d.className) parts.push(`${t('audit.f.classId')}: ${d.className}`);
    if (d.studentsLevelChanged) parts.push(t('audit.studentsLevel', { n: d.studentsLevelChanged }));
    if (e.action === 'content.update') {
      if (d.lessons !== undefined) parts.push(t('audit.lessons', { n: d.lessons }));
      if (d.fields !== undefined) parts.push(t('audit.fields', { n: d.fields }));
    }
    if (e.action === 'class.unlocks') {
      // tên bài (bài đã bị xóa: giữ mã bài)
      const names = (ids) => ids.slice(0, 8).map((id) => { const l = getLesson(id); return l ? (l.title[getLang()] || l.title.vi) : id; }).join(', ') + (ids.length > 8 ? '…' : '');
      if (Array.isArray(d.opened) && d.opened.length) parts.push(t('audit.opened', { n: d.opened.length, list: names(d.opened) }));
      if (Array.isArray(d.closed) && d.closed.length) parts.push(t('audit.closed', { n: d.closed.length, list: names(d.closed) }));
    }
    if (d.bulk) parts.push(t('audit.bulk'));
    if (d.fromEnv) parts.push(t('audit.fromEnv'));
    return parts.join(' · ');
  }

  html() {
    return `<div class="adm-toolbar">
        <label class="adm-search">${icon('search', 18)}<input type="search" data-input="q" value="${escapeHtml(this.q)}" placeholder="${escapeHtml(t('adm.searchAudit'))}" aria-label="${escapeHtml(t('adm.searchAudit'))}"></label>
        <select data-filter="action" aria-label="${escapeHtml(t('adm.col.action'))}"><option value="">${escapeHtml(t('adm.allActions'))}</option>${ACTIONS.map((a) => `<option value="${a}" ${this.action === a ? 'selected' : ''}>${escapeHtml(t('audit.a.' + a))}</option>`).join('')}</select>
        <span class="adm-spacer"></span>
        <button class="btn btn-ghost" data-act="exportCsv">${icon('download', 18)}<span>CSV</span></button>
      </div>
      <p class="tv-tip">${escapeHtml(t('adm.auditTip'))}</p>
      <div class="adm-list">${this.listHtml()}</div>`;
  }

  listHtml() {
    if (!this.entries.length) return `<p class="tv-empty">${icon('history', 28)}<span>${escapeHtml(t('adm.noAudit'))}</span></p>`;
    const rows = this.entries.map((e) => `<tr><td class="c-muted c-time">${escapeHtml(fmtDateTime(e.at))}</td><td>${escapeHtml(e.actorName || t('adm.system'))}</td>
        <td><span class="audit-act a-${escapeHtml(e.action.split('.')[1] || '')}">${escapeHtml(t('audit.a.' + e.action) === 'audit.a.' + e.action ? e.action : t('audit.a.' + e.action))}</span></td>
        <td><b>${escapeHtml(e.targetName || '—')}</b></td><td class="c-detail">${escapeHtml(this.detail(e))}</td></tr>`).join('');
    return `<div class="adm-table-wrap"><table class="adm-table audit-table"><thead><tr><th>${escapeHtml(t('adm.col.time'))}</th><th>${escapeHtml(t('adm.col.actor'))}</th><th>${escapeHtml(t('adm.col.action'))}</th><th>${escapeHtml(t('adm.col.target'))}</th><th>${escapeHtml(t('adm.col.detail'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${this.more ? `<p class="adm-more"><button class="btn btn-toggle" data-act="more">${escapeHtml(t('adm.more'))}</button></p>` : ''}`;
  }

  refreshList() {
    const host = this.view.root.querySelector('.adm-list');
    if (host) host.innerHTML = this.listHtml();
  }

  async reloadEntries() {
    try {
      const r = await apiGet(this.query());
      this.entries = r.entries;
      this.more = r.more;
      this.refreshList();
    } catch (e) { toast(e.code === 'offline' ? t('acct.needOnline') : apiErrorText(e), 'error'); }
  }

  onInput(e) {
    if (e.target.dataset.input !== 'q') return;
    this.q = e.target.value;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.reloadEntries(), 350);
  }

  onChange(e) {
    if (e.target.dataset.filter !== 'action') return false;
    this.action = e.target.value;
    this.reloadEntries();
    return true;
  }

  async onClick(act) {
    if (act === 'more') {
      try {
        const r = await apiGet(this.query(this.entries[this.entries.length - 1].id));
        this.entries.push(...r.entries);
        this.more = r.more;
        this.refreshList();
      } catch (e) { toast(e.code === 'offline' ? t('acct.needOnline') : apiErrorText(e), 'error'); }
      return true;
    }
    if (act === 'exportCsv') {
      const rows = [[t('adm.col.time'), t('adm.col.actor'), t('adm.col.action'), t('adm.col.target'), t('adm.col.detail')]];
      for (const e of this.entries) rows.push([fmtDateTime(e.at), e.actorName, t('audit.a.' + e.action), e.targetName, this.detail(e)]);
      downloadBytes(new TextEncoder().encode(toCsv(rows)), `${t('adm.fileAudit')}-${fileStamp()}.csv`, 'text/csv;charset=utf-8');
      toast(t('adm.downloaded'), 'success');
      return true;
    }
    return false;
  }
}
