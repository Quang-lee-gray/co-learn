// Thẻ "Học sinh" (admin: mọi học sinh; giáo viên: học sinh lớp mình) và "Giáo viên" (chỉ admin).
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast, confirmDialog, openModal } from '../dialogs.js';
import { apiGet, apiPost, apiPatch, apiDelete, apiErrorText } from '../api.js';
import { levelLabel } from '../../accounts/rules.js';
import { searchKey, matches, fmtAgo, personCell, statusChip, levelChip, levelOptions, classOptions } from './common.js';
import { openStudentForm, openTeacherForm, openCredentialsDialog, openResetPasswordForm } from './forms.js';
import { openImportDialog } from './importDialog.js';
import { printCards } from './cards.js';

const byName = (a, b) => a.displayName.localeCompare(b.displayName, 'vi') || a.username.localeCompare(b.username);
const btn = (act, ic, label, extra = '') => `<button class="btn btn-icon btn-sm btn-ghost" data-act="${act}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" ${extra}>${icon(ic, 16)}</button>`;

function errToast(e) { toast(e.code === 'offline' ? t('acct.needOnline') : apiErrorText(e), 'error'); }

// ================================================================== học sinh
export class StudentsTab {
  constructor(view) {
    this.view = view;
    this.users = [];
    this.classes = [];
    this.q = '';
    this.f = { level: '', classId: '', teacherId: '', status: '' };
    this.selected = new Set();
  }

  get actor() { return this.view.deps.user(); }
  get isAdmin() { return this.actor.role === 'admin'; }

  async load() {
    const [u, c] = await Promise.all([apiGet('users?role=student'), apiGet('classes')]);
    this.users = u.users.sort(byName);
    this.classes = c.classes;
    const ids = new Set(this.users.map((x) => x.id));
    for (const id of [...this.selected]) if (!ids.has(id)) this.selected.delete(id);
  }

  // mở thẻ với bộ lọc lớp sẵn (từ thẻ Lớp học)
  filterClass(id) { this.f = { level: '', classId: String(id), teacherId: '', status: '' }; this.q = ''; }

  teacherList() {
    const m = new Map();
    for (const c of this.classes) for (const x of c.teachers) m.set(x.id, x);
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  filtered() {
    const q = searchKey(this.q.trim());
    const f = this.f;
    return this.users.filter((u) => matches(q, u.displayName, u.username)
      && (!f.level || u.level === Number(f.level))
      && (!f.classId || (f.classId === 'none' ? !u.classId : u.classId === Number(f.classId)))
      && (!f.teacherId || u.teachers.some((x) => x.id === Number(f.teacherId)))
      && (!f.status || (f.status === 'locked') === u.locked));
  }

  html() {
    const f = this.f;
    return `<div class="adm-toolbar">
        <button class="btn btn-primary" data-act="newStudent">${icon('userPlus', 18)}<span>${escapeHtml(t('adm.newStudent'))}</span></button>
        <button class="btn btn-toggle" data-act="import">${icon('sheet', 18)}<span>${escapeHtml(t('adm.import'))}</span></button>
        <span class="adm-spacer"></span>
        <label class="adm-search">${icon('search', 18)}<input type="search" data-input="q" value="${escapeHtml(this.q)}" placeholder="${escapeHtml(t('adm.searchStudents'))}" aria-label="${escapeHtml(t('adm.searchStudents'))}"></label>
      </div>
      <div class="adm-filters">
        <select data-filter="level" aria-label="${escapeHtml(t('adm.col.level'))}">${levelOptions(f.level, { any: true })}</select>
        <select data-filter="classId" aria-label="${escapeHtml(t('adm.col.class'))}">${classOptions(this.classes, f.classId === 'none' ? 'none' : f.classId, { any: true, none: this.isAdmin })}</select>
        ${this.isAdmin ? `<select data-filter="teacherId" aria-label="${escapeHtml(t('adm.col.teacher'))}"><option value="">${escapeHtml(t('adm.allTeachers'))}</option>${this.teacherList().map((x) => `<option value="${x.id}" ${Number(f.teacherId) === x.id ? 'selected' : ''}>${escapeHtml(x.name)}</option>`).join('')}</select>` : ''}
        <select data-filter="status" aria-label="${escapeHtml(t('adm.col.status'))}"><option value="">${escapeHtml(t('adm.allStatus'))}</option><option value="active" ${f.status === 'active' ? 'selected' : ''}>${escapeHtml(t('adm.active'))}</option><option value="locked" ${f.status === 'locked' ? 'selected' : ''}>${escapeHtml(t('adm.locked'))}</option></select>
      </div>
      <div class="adm-list">${this.listHtml()}</div>`;
  }

  listHtml() {
    const list = this.filtered();
    const sel = [...this.selected].filter((id) => list.some((u) => u.id === id));
    if (!this.users.length) {
      return `<p class="tv-empty">${icon('users', 28)}<span>${escapeHtml(t(this.classes.length || this.isAdmin ? 'adm.noStudents' : 'adm.noClassesTeacher'))}</span></p>`;
    }
    const allOn = list.length > 0 && list.every((u) => this.selected.has(u.id));
    const rows = list.map((u) => `<tr data-id="${u.id}" class="${u.locked ? 'is-locked' : ''}">
        <td class="c-sel"><input type="checkbox" data-sel="${u.id}" ${this.selected.has(u.id) ? 'checked' : ''} aria-label="${escapeHtml(t('adm.select', { name: u.displayName }))}"></td>
        <td>${personCell(u)}</td>
        <td>${levelChip(u.level, true)}</td>
        <td>${escapeHtml(u.className || '—')}</td>
        ${this.isAdmin ? `<td class="c-teachers">${escapeHtml(u.teachers.map((x) => x.name).join(', ') || '—')}</td>` : ''}
        <td class="c-muted">${escapeHtml(fmtAgo(u.lastLoginAt))}</td>
        <td>${statusChip(u.locked)}</td>
        <td class="adm-actions">${btn('edit', 'edit', t('adm.edit'))}${btn('reset', 'key', t('adm.resetPw'))}${u.locked ? btn('unlock', 'unlock', t('adm.unlock')) : btn('lock', 'lock', t('adm.lock'))}${this.isAdmin ? btn('delete', 'trash', t('adm.delete')) : ''}</td>
      </tr>`).join('');
    return `<div class="adm-bulkbar" ${sel.length ? '' : 'hidden'}>
        <b>${escapeHtml(t('adm.selected', { n: sel.length }))}</b>
        <button class="btn btn-sm btn-toggle" data-act="bulkPrint">${icon('printer', 16)}<span>${escapeHtml(t('adm.printCards'))}</span></button>
        <button class="btn btn-sm btn-toggle" data-act="bulkLevel">${escapeHtml(t('adm.bulkLevel'))}</button>
        <button class="btn btn-sm btn-toggle" data-act="bulkClass">${escapeHtml(t('adm.bulkClass'))}</button>
        <button class="btn btn-sm btn-toggle" data-act="bulkLock">${icon('lock', 16)}<span>${escapeHtml(t('adm.lock'))}</span></button>
        <button class="btn btn-sm btn-toggle" data-act="bulkUnlock">${icon('unlock', 16)}<span>${escapeHtml(t('adm.unlock'))}</span></button>
        <button class="btn btn-sm btn-ghost" data-act="clearSel">${escapeHtml(t('adm.clearSel'))}</button>
      </div>
      <p class="adm-count">${escapeHtml(t('adm.countStudents', { n: list.length, total: this.users.length }))}</p>
      ${list.length ? `<div class="adm-table-wrap"><table class="adm-table">
        <thead><tr><th class="c-sel"><input type="checkbox" data-sel="all" ${allOn ? 'checked' : ''} aria-label="${escapeHtml(t('adm.selectAll'))}"></th><th>${escapeHtml(t('adm.col.student'))}</th><th>${escapeHtml(t('adm.col.level'))}</th><th>${escapeHtml(t('adm.col.class'))}</th>${this.isAdmin ? `<th>${escapeHtml(t('adm.col.teacher'))}</th>` : ''}<th>${escapeHtml(t('adm.col.lastLogin'))}</th><th>${escapeHtml(t('adm.col.status'))}</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table></div>` : `<p class="tv-empty">${icon('search', 24)}<span>${escapeHtml(t('adm.noMatch'))}</span></p>`}`;
  }

  refreshList() {
    const host = this.view.root.querySelector('.adm-list');
    if (host) host.innerHTML = this.listHtml();
  }

  async reload() { await this.load(); this.view.render(); }

  onInput(e) {
    if (e.target.dataset.input === 'q') { this.q = e.target.value; this.refreshList(); }
  }

  onChange(e) {
    const el = e.target;
    if (el.dataset.filter) { this.f[el.dataset.filter] = el.value; this.refreshList(); return true; }
    if (el.dataset.sel) {
      if (el.dataset.sel === 'all') { for (const u of this.filtered()) { if (el.checked) this.selected.add(u.id); else this.selected.delete(u.id); } }
      else { const id = Number(el.dataset.sel); if (el.checked) this.selected.add(id); else this.selected.delete(id); }
      this.refreshList();
      return true;
    }
    return false;
  }

  async onClick(act, el) {
    const row = el.closest('tr[data-id]');
    const u = row ? this.users.find((x) => x.id === Number(row.dataset.id)) : null;
    try {
      switch (act) {
        case 'newStudent': {
          if (!this.isAdmin && !this.classes.length) { toast(t('adm.noClassesTeacher'), 'info'); return true; }
          const r = await openStudentForm({ classes: this.classes, actor: this.actor });
          if (r && r.created) {
            await this.reload();
            await openCredentialsDialog({ title: t('adm.createdTitle'), intro: t('adm.createdOne', { name: r.user.displayName }), items: [{ user: r.user, password: r.password }] });
          }
          return true;
        }
        case 'edit': {
          const r = await openStudentForm({ user: u, classes: this.classes, actor: this.actor });
          if (r) { toast(t('adm.saved'), 'success'); await this.reload(); }
          return true;
        }
        case 'rowOpen': {
          const r = await openStudentForm({ user: u, classes: this.classes, actor: this.actor });
          if (r) { toast(t('adm.saved'), 'success'); await this.reload(); }
          return true;
        }
        case 'reset': {
          const r = await openResetPasswordForm({ user: u });
          if (!r) return true;
          await openCredentialsDialog({ title: t('adm.resetDone'), intro: t('adm.resetDoneBody', { name: u.displayName }), items: [{ user: u, password: r.password }] });
          return true;
        }
        case 'lock': case 'unlock':
          await apiPatch(`users/${u.id}`, { locked: act === 'lock' });
          toast(t(act === 'lock' ? 'adm.lockedToast' : 'adm.unlockedToast', { name: u.displayName }), 'success');
          await this.reload();
          return true;
        case 'delete': {
          if (!(await confirmDialog(t('adm.deleteTitle'), t('adm.deleteStudentBody', { name: u.displayName, user: u.username })))) return true;
          await apiDelete(`users/${u.id}`);
          this.selected.delete(u.id);
          toast(t('adm.deletedToast', { name: u.displayName }), 'success');
          await this.reload();
          return true;
        }
        case 'import': {
          const r = await openImportDialog({ classes: this.classes, actor: this.actor, defaultClassId: this.f.classId && this.f.classId !== 'none' ? Number(this.f.classId) : null });
          if (r && r.length) {
            await this.reload();
            await openCredentialsDialog({ title: t('adm.createdTitle'), intro: t('adm.createdMany', { n: r.length }), items: r });
          }
          return true;
        }
        case 'clearSel': this.selected.clear(); this.refreshList(); return true;
        case 'bulkPrint': return this.bulkPrint();
        case 'bulkLock': case 'bulkUnlock': return this.bulkPatch(() => ({ locked: act === 'bulkLock' }));
        case 'bulkLevel': {
          const level = await this.pickDialog(t('adm.bulkLevel'), `<select class="modal-input" name="pick">${levelOptions(1)}</select>`);
          if (level) await this.bulkPatch(() => ({ level: Number(level) }));
          return true;
        }
        case 'bulkClass': {
          if (!this.classes.length) return true;
          const html = `<select class="modal-input" name="pick">${classOptions(this.classes, this.classes[0].id)}</select>
            <label class="fe-check"><input type="checkbox" name="follow" checked> ${escapeHtml(t('adm.followClassLevel'))}</label>`;
          const res = await this.pickDialog(t('adm.bulkClass'), html, true);
          if (res) {
            const c = this.classes.find((x) => x.id === Number(res.value));
            await this.bulkPatch(() => (res.follow && c ? { classId: c.id, level: c.level } : { classId: c.id }));
          }
          return true;
        }
        default: return false;
      }
    } catch (e) {
      errToast(e);
      return true;
    }
  }

  selectedUsers() { return this.users.filter((u) => this.selected.has(u.id)); }

  pickDialog(title, html, withFollow = false) {
    let root;
    return openModal({
      title,
      html: `<div class="adm-pick">${html}</div>`,
      buttons: [{ text: t('dialog.cancel'), value: false }, { text: t('adm.apply'), value: true, primary: true }],
      onOpen: (back) => { root = back; },
    }).then((ok) => {
      if (!ok) return null;
      const value = root.querySelector('[name="pick"]').value;
      return withFollow ? { value, follow: root.querySelector('[name="follow"]').checked } : value;
    });
  }

  async bulkPatch(bodyFor) {
    const list = this.selectedUsers();
    let ok = 0, fail = 0;
    for (const u of list) {
      try { await apiPatch(`users/${u.id}`, bodyFor(u)); ok++; } catch (e) { fail++; if (e.code === 'offline') break; }
    }
    toast(fail ? t('adm.bulkSome', { ok, fail }) : t('adm.bulkDone', { n: ok }), fail ? 'error' : 'success');
    await this.reload();
    return true;
  }

  async bulkPrint() {
    const list = this.selectedUsers();
    if (!list.length) return true;
    const choice = await openModal({
      title: t('adm.printTitle', { n: list.length }),
      html: `<p>${escapeHtml(t('adm.printBody'))}</p>`,
      buttons: [{ text: t('dialog.cancel'), value: false }, { text: t('adm.printBlank'), value: 'blank' }, { text: t('adm.printReset'), value: 'reset', primary: true }],
    });
    if (choice === 'blank') printCards(list.map((user) => ({ user, password: '' })));
    else if (choice === 'reset') {
      const r = await apiPost('users/reset-passwords', { ids: list.map((u) => u.id) });
      await openCredentialsDialog({ title: t('adm.resetDone'), intro: t('adm.resetManyBody', { n: r.users.length }), items: r.users });
    }
    return true;
  }
}

// ================================================================== giáo viên (chỉ admin)
export class TeachersTab {
  constructor(view) {
    this.view = view;
    this.users = [];
    this.classes = [];
    this.q = '';
  }

  get actor() { return this.view.deps.user(); }

  async load() {
    const [a, b, c] = await Promise.all([apiGet('users?role=teacher'), apiGet('users?role=admin'), apiGet('classes')]);
    this.users = [...a.users, ...b.users].sort(byName);
    this.classes = c.classes;
  }

  html() {
    return `<div class="adm-toolbar">
        <button class="btn btn-primary" data-act="newTeacher">${icon('userPlus', 18)}<span>${escapeHtml(t('adm.newTeacher'))}</span></button>
        <span class="adm-spacer"></span>
        <label class="adm-search">${icon('search', 18)}<input type="search" data-input="q" value="${escapeHtml(this.q)}" placeholder="${escapeHtml(t('adm.searchTeachers'))}" aria-label="${escapeHtml(t('adm.searchTeachers'))}"></label>
      </div>
      <p class="tv-tip">${escapeHtml(t('adm.teachersTip'))}</p>
      <div class="adm-list">${this.listHtml()}</div>`;
  }

  listHtml() {
    const q = searchKey(this.q.trim());
    const list = this.users.filter((u) => matches(q, u.displayName, u.username));
    const meId = this.actor.id;
    const students = (u) => u.classes.reduce((s, c) => s + ((this.classes.find((x) => x.id === c.id) || {}).studentCount || 0), 0);
    const rows = list.map((u) => `<tr data-id="${u.id}" class="${u.locked ? 'is-locked' : ''}">
        <td>${personCell(u, { sub: u.username + (u.id === meId ? ' · ' + t('adm.you') : '') })}</td>
        <td><span class="adm-role ${u.role}">${icon(u.role === 'admin' ? 'shield' : 'school', 14)}${escapeHtml(t('role.' + u.role))}</span></td>
        <td class="c-classes">${u.classes.length ? u.classes.map((c) => `<span class="adm-tag">${escapeHtml(c.name)}</span>`).join('') : '<span class="c-muted">—</span>'}</td>
        <td>${students(u)}</td>
        <td class="c-muted">${escapeHtml(fmtAgo(u.lastLoginAt))}</td>
        <td>${statusChip(u.locked)}</td>
        <td class="adm-actions">${btn('edit', 'edit', t('adm.edit'))}${u.id === meId ? '' : btn('reset', 'key', t('adm.resetPw')) + (u.locked ? btn('unlock', 'unlock', t('adm.unlock')) : btn('lock', 'lock', t('adm.lock'))) + btn('delete', 'trash', t('adm.delete'))}</td>
      </tr>`).join('');
    return list.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>${escapeHtml(t('adm.col.teacherName'))}</th><th>${escapeHtml(t('adm.col.role'))}</th><th>${escapeHtml(t('adm.col.classes'))}</th><th>${escapeHtml(t('adm.col.students'))}</th><th>${escapeHtml(t('adm.col.lastLogin'))}</th><th>${escapeHtml(t('adm.col.status'))}</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : `<p class="tv-empty">${icon('search', 24)}<span>${escapeHtml(t('adm.noMatch'))}</span></p>`;
  }

  async reload() { await this.load(); this.view.render(); }

  onInput(e) {
    if (e.target.dataset.input === 'q') {
      this.q = e.target.value;
      const host = this.view.root.querySelector('.adm-list');
      if (host) host.innerHTML = this.listHtml();
    }
  }

  onChange() { return false; }

  async onClick(act, el) {
    const row = el.closest('tr[data-id]');
    const u = row ? this.users.find((x) => x.id === Number(row.dataset.id)) : null;
    try {
      switch (act) {
        case 'newTeacher': {
          const r = await openTeacherForm({ classes: this.classes });
          if (r && r.created) {
            await this.reload();
            await openCredentialsDialog({ title: t('adm.createdTitle'), intro: t('adm.createdTeacher', { name: r.user.displayName }), items: [{ user: r.user, password: r.password }] });
          }
          return true;
        }
        case 'edit': case 'rowOpen': {
          const r = await openTeacherForm({ user: u, classes: this.classes });
          if (r) { toast(t('adm.saved'), 'success'); await this.reload(); }
          return true;
        }
        case 'reset': {
          const r = await openResetPasswordForm({ user: u });
          if (!r) return true;
          await openCredentialsDialog({ title: t('adm.resetDone'), intro: t('adm.resetDoneStaff', { name: u.displayName }), items: [{ user: u, password: r.password }] });
          return true;
        }
        case 'lock': case 'unlock':
          await apiPatch(`users/${u.id}`, { locked: act === 'lock' });
          toast(t(act === 'lock' ? 'adm.lockedToast' : 'adm.unlockedToast', { name: u.displayName }), 'success');
          await this.reload();
          return true;
        case 'delete': {
          if (!(await confirmDialog(t('adm.deleteTitle'), t('adm.deleteTeacherBody', { name: u.displayName, user: u.username })))) return true;
          await apiDelete(`users/${u.id}`);
          toast(t('adm.deletedToast', { name: u.displayName }), 'success');
          await this.reload();
          return true;
        }
        default: return false;
      }
    } catch (e) {
      errToast(e);
      return true;
    }
  }
}

export { levelLabel };
