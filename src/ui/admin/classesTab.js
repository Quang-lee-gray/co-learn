// Thẻ "Lớp học": admin tạo / sửa / xóa lớp, gắn level, gán giáo viên phụ trách; giáo viên xem lớp của mình.
// Ai phụ trách lớp cũng mở / khóa được từng bài (hoặc bật "mở hết bài") cho lớp đó.
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast, confirmDialog } from '../dialogs.js';
import { apiGet, apiPatch, apiDelete, apiErrorText } from '../api.js';
import { LEVEL_INFO } from '../../accounts/rules.js';
import { levelChip } from './common.js';
import { openClassForm } from './forms.js';
import { openUnlockDialog, unlockCount } from './unlockDialog.js';

const byName = (a, b) => a.displayName.localeCompare(b.displayName, 'vi');

export class ClassesTab {
  constructor(view) {
    this.view = view;
    this.classes = [];
    this.teachers = [];
  }

  get isAdmin() { return this.view.deps.user().role === 'admin'; }

  async load() {
    this.classes = (await apiGet('classes')).classes;
    if (this.isAdmin) {
      const [a, b] = await Promise.all([apiGet('users?role=teacher'), apiGet('users?role=admin')]);
      this.teachers = [...a.users, ...b.users].filter((u) => !u.locked).sort(byName);
    }
  }

  html() {
    const cards = this.classes.map((c) => `<article class="cls-card" data-id="${c.id}" style="--lc:${LEVEL_INFO[c.level].color}">
        <header><h3>${escapeHtml(c.name)}</h3>${levelChip(c.level, true)}</header>
        <p class="cls-meta">${icon('users', 16)}<span>${escapeHtml(t('adm.nStudents', { n: c.studentCount }))}</span></p>
        <p class="cls-meta">${icon('school', 16)}<span>${c.teachers.length ? escapeHtml(c.teachers.map((x) => x.name).join(', ')) : `<em>${escapeHtml(t('adm.noTeacher'))}</em>`}</span></p>
        ${c.note ? `<p class="cls-note">${escapeHtml(c.note)}</p>` : ''}
        <p class="cls-meta cls-open">${icon(c.unlockAll ? 'check' : 'lock', 16)}<span>${escapeHtml(c.unlockAll ? t('adm.unlockCountAll') : t('adm.unlockCount', unlockCount(c)))}</span></p>
        <label class="fe-check cls-unlock"><input type="checkbox" data-unlock="${c.id}" ${c.unlockAll ? 'checked' : ''}> ${escapeHtml(t('adm.f.unlockAll'))}</label>
        <label class="fe-check cls-arena"><input type="checkbox" data-arena="${c.id}" ${c.arenaOn !== false ? 'checked' : ''}> ${escapeHtml(t('adm.f.arenaOn'))}</label>
        <div class="cls-actions">
          <button class="btn btn-sm btn-primary" data-act="unlockLessons">${icon('lock', 16)}<span>${escapeHtml(t('adm.unlockBtn'))}</span></button>
          <button class="btn btn-sm btn-toggle" data-act="viewStudents">${icon('users', 16)}<span>${escapeHtml(t('adm.viewStudents'))}</span></button>
          ${this.isAdmin ? `<button class="btn btn-sm btn-toggle" data-act="editClass">${icon('edit', 16)}<span>${escapeHtml(t('adm.edit'))}</span></button>
          <button class="btn btn-icon btn-sm btn-ghost" data-act="deleteClass" title="${escapeHtml(t('adm.delete'))}" aria-label="${escapeHtml(t('adm.delete'))}">${icon('trash', 16)}</button>` : ''}
        </div>
      </article>`).join('');
    return `<div class="adm-toolbar">
        ${this.isAdmin ? `<button class="btn btn-primary" data-act="newClass">${icon('plus', 18)}<span>${escapeHtml(t('adm.newClass'))}</span></button>` : ''}
      </div>
      <p class="tv-tip">${escapeHtml(t(this.isAdmin ? 'adm.classesTip' : 'adm.classesTipTeacher'))}</p>
      ${this.classes.length ? `<div class="cls-grid">${cards}</div>` : `<p class="tv-empty">${icon('school', 28)}<span>${escapeHtml(t(this.isAdmin ? 'adm.noClasses' : 'adm.noClassesTeacher'))}</span></p>`}`;
  }

  onInput() {}

  onChange(e) {
    const aid = e.target.dataset.arena;
    if (aid) {
      const on = e.target.checked;
      apiPatch(`classes/${aid}`, { arenaOn: on })
        .then((r) => { Object.assign(this.classes.find((c) => c.id === Number(aid)), r.class); toast(t(on ? 'adm.arenaOn' : 'adm.arenaOff', { name: r.class.name }), 'success'); this.view.render(); })
        .catch((err) => { e.target.checked = !on; toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error'); });
      return true;
    }
    const id = e.target.dataset.unlock;
    if (!id) return false;
    const on = e.target.checked;
    apiPatch(`classes/${id}`, { unlockAll: on })
      .then((r) => { Object.assign(this.classes.find((c) => c.id === Number(id)), r.class); toast(t(on ? 'adm.unlockOn' : 'adm.unlockOff', { name: r.class.name }), 'success'); this.view.render(); })
      .catch((err) => { e.target.checked = !on; toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error'); });
    return true;
  }

  async onClick(act, el) {
    const card = el.closest('[data-id]');
    const c = card ? this.classes.find((x) => x.id === Number(card.dataset.id)) : null;
    try {
      switch (act) {
        case 'newClass': {
          const r = await openClassForm({ teachers: this.teachers });
          if (r) { toast(t('adm.classCreated', { name: r.cls.name }), 'success'); await this.load(); this.view.render(); }
          return true;
        }
        case 'editClass': {
          const r = await openClassForm({ cls: c, teachers: this.teachers });
          if (r) { toast(t('adm.saved'), 'success'); await this.load(); this.view.render(); }
          return true;
        }
        case 'deleteClass': {
          if (c.studentCount > 0) { toast(t('api.err.classNotEmpty', { n: c.studentCount }), 'error'); return true; }
          if (!(await confirmDialog(t('adm.deleteClassTitle'), t('adm.deleteClassBody', { name: c.name })))) return true;
          await apiDelete(`classes/${c.id}`);
          toast(t('adm.deletedToast', { name: c.name }), 'success');
          await this.load();
          this.view.render();
          return true;
        }
        case 'viewStudents': this.view.showStudentsOfClass(c.id); return true;
        case 'unlockLessons': {
          const r = await openUnlockDialog(c);
          if (r) {
            Object.assign(c, r);
            const n = unlockCount(c);
            toast(r.unlockAll ? t('adm.unlockOn', { name: r.name }) : t('adm.unlockSaved', { name: r.name, n: n.n, total: n.total }), 'success');
            this.view.render();
          }
          return true;
        }
        default: return false;
      }
    } catch (err) {
      toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error');
      return true;
    }
  }
}
