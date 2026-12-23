// Biểu mẫu của Bảng quản lý: học sinh, giáo viên, lớp học; hộp thoại hiện mật khẩu vừa tạo (in thẻ / tải danh sách).
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, openModal, toast } from '../dialogs.js';
import { apiPost, apiPatch, apiGet, apiErrorText } from '../api.js';
import { levelLabel, LEVEL_INFO, NAME_MAX, USERNAME_MAX, NOTE_MAX, CLASS_NAME_MAX, PASSWORD_MIN, suggestUsername } from '../../accounts/rules.js';
import { writeXlsx } from '../../accounts/sheet.js';
import { field, levelOptions, classOptions, showFieldError, downloadBytes, XLSX_TYPE, fileStamp, levelChip } from './common.js';
import { printCards } from './cards.js';

const v = (form, name) => { const el = form.querySelector(`[name="${name}"]`); return el ? el.value : ''; };

function formModal({ title, html, submitText, onSubmit, onReady, cls = '' }) {
  return openModal({
    title,
    cls: 'modal-form ' + cls,
    html: `<form class="adm-form" novalidate>${html}
      <div class="f-actions"><button type="button" class="btn btn-ghost" data-act="cancel">${escapeHtml(t('dialog.cancel'))}</button>
      <button type="submit" class="btn btn-primary">${escapeHtml(submitText)}</button></div></form>`,
    buttons: [],
    onOpen: (back, close) => {
      const form = back.querySelector('form');
      back.querySelector('[data-act="cancel"]').addEventListener('click', () => close(null));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type="submit"]');
        btn.disabled = true;
        try {
          const out = await onSubmit(form);
          if (out !== undefined) close(out);
        } catch (err) {
          showFieldError(form, err.data && err.data.field, err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err));
        } finally { btn.disabled = false; }
      });
      if (onReady) onReady(form, back);
      setTimeout(() => { const i = form.querySelector('input:not([disabled]), select'); if (i && !form.contains(document.activeElement)) i.focus(); }, 40);
    },
  });
}

// ------------------------------------------------------------------ học sinh
export async function openStudentForm({ user = null, classes, actor }) {
  const isAdmin = actor.role === 'admin';
  const editing = !!user;
  let detail = null;
  if (editing) { try { detail = await apiGet(`users/${user.id}`); } catch (_) { detail = null; } }
  const defaultClass = editing ? user.classId : (classes.length === 1 ? classes[0].id : null);
  const startLevel = editing ? user.level : (defaultClass ? classes.find((c) => c.id === defaultClass).level : 1);
  let progressHtml = '';
  if (detail && detail.progress && detail.progress.length) {
    progressHtml = `<div class="f-row"><span class="f-label">${escapeHtml(t('adm.savedProgress'))}</span><ul class="adm-lvprog">${detail.progress.map((p) => `<li>${levelChip(p.level, true)}<span>${escapeHtml(t('adm.progressLine', { done: p.done, stars: p.stars, xp: p.xp }))}</span>${p.level === user.level ? `<em>${escapeHtml(t('adm.current'))}</em>` : ''}</li>`).join('')}</ul><small class="f-hint">${escapeHtml(t('adm.keepProgressHint'))}</small></div>`;
  }
  const html = `
    ${field(t('adm.f.name'), `<input name="displayName" maxlength="${NAME_MAX}" value="${escapeHtml(editing ? user.displayName : '')}" autocomplete="off" required>`)}
    ${field(t('adm.f.username'), `<input name="username" maxlength="${USERNAME_MAX}" value="${escapeHtml(editing ? user.username : '')}" autocomplete="off" spellcheck="false" autocapitalize="none" ${editing && !isAdmin ? 'disabled' : ''} placeholder="${escapeHtml(editing ? '' : t('adm.f.usernameAuto'))}">`, editing ? (isAdmin ? '' : t('adm.f.usernameAdminOnly')) : t('adm.f.usernameHint'))}
    ${editing ? '' : field(t('adm.f.password'), `<input name="password" maxlength="128" autocomplete="new-password" spellcheck="false" placeholder="${escapeHtml(t('adm.f.passwordAuto'))}">`, t('adm.f.passwordHint', { n: PASSWORD_MIN.student }))}
    <div class="f-2">
      ${field(t('adm.f.class'), `<select name="classId">${classOptions(classes, defaultClass === null && editing ? 'none' : defaultClass, { none: isAdmin })}</select>`)}
      ${field(t('adm.f.level'), `<select name="level">${levelOptions(startLevel)}</select>`)}
    </div>
    ${field(t('adm.f.note'), `<input name="note" maxlength="${NOTE_MAX}" value="${escapeHtml(editing ? user.note : '')}" autocomplete="off">`)}
    ${progressHtml}`;
  return formModal({
    title: editing ? t('adm.editStudent') : t('adm.newStudent'),
    html,
    submitText: editing ? t('adm.save') : t('adm.create'),
    onReady: (form) => {
      const cls = form.querySelector('[name="classId"]');
      const lv = form.querySelector('[name="level"]');
      const name = form.querySelector('[name="displayName"]');
      const un = form.querySelector('[name="username"]');
      cls.addEventListener('change', () => { const c = classes.find((x) => String(x.id) === cls.value); if (c) lv.value = String(c.level); });
      if (!editing) name.addEventListener('input', () => { un.placeholder = name.value.trim() ? t('adm.f.usernameWillBe', { u: suggestUsername(name.value) }) : t('adm.f.usernameAuto'); });
    },
    onSubmit: async (form) => {
      const classVal = v(form, 'classId');
      const body = {
        displayName: v(form, 'displayName'),
        classId: classVal === 'none' || classVal === '' ? null : Number(classVal),
        level: Number(v(form, 'level')),
        note: v(form, 'note'),
      };
      if (editing) {
        if (isAdmin) body.username = v(form, 'username');
        const r = await apiPatch(`users/${user.id}`, body);
        return { user: r.user };
      }
      const r = await apiPost('users', { role: 'student', ...body, username: v(form, 'username'), password: v(form, 'password') });
      return { user: r.user, password: r.password, created: true };
    },
  });
}

// ------------------------------------------------------------------ giáo viên (chỉ admin)
export function openTeacherForm({ user = null, classes }) {
  const editing = !!user;
  const mine = new Set(editing ? user.classes.map((c) => c.id) : []);
  const html = `
    ${field(t('adm.f.name'), `<input name="displayName" maxlength="${NAME_MAX}" value="${escapeHtml(editing ? user.displayName : '')}" autocomplete="off" required>`)}
    <div class="f-2">
      ${field(t('adm.f.username'), `<input name="username" maxlength="${USERNAME_MAX}" value="${escapeHtml(editing ? user.username : '')}" autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="${escapeHtml(editing ? '' : t('adm.f.usernameAuto'))}">`)}
      ${field(t('adm.f.role'), `<select name="role"><option value="teacher" ${!editing || user.role === 'teacher' ? 'selected' : ''}>${escapeHtml(t('role.teacher'))}</option><option value="admin" ${editing && user.role === 'admin' ? 'selected' : ''}>${escapeHtml(t('role.admin'))}</option></select>`)}
    </div>
    ${editing ? '' : field(t('adm.f.password'), `<input name="password" maxlength="128" autocomplete="new-password" spellcheck="false" placeholder="${escapeHtml(t('adm.f.passwordAuto'))}">`, t('adm.f.passwordStaffHint', { n: PASSWORD_MIN.teacher }))}
    <div class="f-row"><span class="f-label">${escapeHtml(t('adm.f.teachClasses'))}</span>
      ${classes.length ? `<div class="f-checks">${classes.map((c) => `<label class="fe-check"><input type="checkbox" name="classIds" value="${c.id}" ${mine.has(c.id) ? 'checked' : ''}> ${escapeHtml(c.name)} <small>${escapeHtml(levelLabel(c.level))}</small></label>`).join('')}</div>` : `<small class="f-hint">${escapeHtml(t('adm.f.noClassesYet'))}</small>`}
    </div>
    ${field(t('adm.f.note'), `<input name="note" maxlength="${NOTE_MAX}" value="${escapeHtml(editing ? user.note : '')}" autocomplete="off">`)}`;
  return formModal({
    title: editing ? t('adm.editTeacher') : t('adm.newTeacher'),
    html,
    submitText: editing ? t('adm.save') : t('adm.create'),
    onSubmit: async (form) => {
      const classIds = [...form.querySelectorAll('[name="classIds"]:checked')].map((x) => Number(x.value));
      const body = { displayName: v(form, 'displayName'), username: v(form, 'username'), note: v(form, 'note'), classIds, role: v(form, 'role') };
      if (editing) return { user: (await apiPatch(`users/${user.id}`, body)).user };
      const r = await apiPost('users', { ...body, password: v(form, 'password') });
      return { user: r.user, password: r.password, created: true };
    },
  });
}

// ------------------------------------------------------------------ lớp học (chỉ admin)
export function openClassForm({ cls = null, teachers }) {
  const editing = !!cls;
  const mine = new Set(editing ? cls.teachers.map((x) => x.id) : []);
  const html = `
    <div class="f-2">
      ${field(t('adm.f.className'), `<input name="name" maxlength="${CLASS_NAME_MAX}" value="${escapeHtml(editing ? cls.name : '')}" autocomplete="off" required placeholder="${escapeHtml(t('adm.f.classNameEg'))}">`)}
      ${field(t('adm.f.level'), `<select name="level">${levelOptions(editing ? cls.level : 1)}</select>`)}
    </div>
    <div class="f-row"><span class="f-label">${escapeHtml(t('adm.f.classTeachers'))}</span>
      ${teachers.length ? `<div class="f-checks">${teachers.map((u) => `<label class="fe-check"><input type="checkbox" name="teacherIds" value="${u.id}" ${mine.has(u.id) ? 'checked' : ''}> ${escapeHtml(u.displayName)} <small>${escapeHtml(u.username)}</small></label>`).join('')}</div>` : `<small class="f-hint">${escapeHtml(t('adm.f.noTeachersYet'))}</small>`}
    </div>
    <label class="fe-check f-row"><input type="checkbox" name="unlockAll" ${editing && cls.unlockAll ? 'checked' : ''}> ${escapeHtml(t('adm.f.unlockAll'))}</label>
    ${field(t('adm.f.note'), `<input name="note" maxlength="${NOTE_MAX}" value="${escapeHtml(editing ? cls.note : '')}" autocomplete="off">`)}`;
  return formModal({
    title: editing ? t('adm.editClass') : t('adm.newClass'),
    html,
    submitText: editing ? t('adm.save') : t('adm.create'),
    onSubmit: async (form) => {
      const body = {
        name: v(form, 'name'),
        level: Number(v(form, 'level')),
        note: v(form, 'note'),
        unlockAll: form.querySelector('[name="unlockAll"]').checked,
        teacherIds: [...form.querySelectorAll('[name="teacherIds"]:checked')].map((x) => Number(x.value)),
      };
      if (!editing) return { cls: (await apiPost('classes', body)).class };
      if (body.level !== cls.level && cls.studentCount > 0) {
        const choice = await openModal({
          title: t('adm.classLevelTitle'),
          html: `<p>${escapeHtml(t('adm.classLevelBody', { n: cls.studentCount, level: levelLabel(body.level) }))}</p>`,
          buttons: [{ text: t('dialog.cancel'), value: false }, { text: t('adm.classLevelOnly'), value: 'class' }, { text: t('adm.classLevelAll'), value: 'all', primary: true }],
        });
        if (!choice) return undefined;
        body.applyLevelToStudents = choice === 'all';
      }
      return { cls: (await apiPatch(`classes/${cls.id}`, body)).class };
    },
  });
}

// ------------------------------------------------------------------ đặt lại mật khẩu (một tài khoản)
// Admin / giáo viên gõ mật khẩu mới theo ý mình, hoặc để trống để máy tạo mật khẩu dễ đọc.
// Máy chủ kiểm tra lại độ dài theo vai trò và quyền quản lý tài khoản đó. Trả về { password, generated } hoặc null (hủy).
export function openResetPasswordForm({ user }) {
  const staff = user.role !== 'student';
  const min = PASSWORD_MIN[user.role] || PASSWORD_MIN.student;
  const html = `
    <p class="f-intro">${escapeHtml(t(staff ? 'adm.resetFormStaff' : 'adm.resetFormBody', { name: user.displayName }))}</p>
    ${field(t('adm.f.newPassword'), `<input name="password" maxlength="128" autocomplete="new-password" spellcheck="false" autocapitalize="none" placeholder="${escapeHtml(t('adm.f.passwordAuto'))}">`, t('adm.f.minChars', { n: min }))}`;
  return formModal({
    title: t('adm.resetPw'),
    cls: 'modal-narrow',
    html,
    submitText: t('adm.resetPw'),
    onSubmit: async (form) => {
      const password = v(form, 'password').trim();
      if (password && password.length < min) { showFieldError(form, 'password', t('adm.f.tooShort', { n: min })); return undefined; }
      const r = await apiPost(`users/${user.id}/reset-password`, password ? { password } : {});
      return { password: r.password, generated: r.generated };
    },
  });
}

// ------------------------------------------------------------------ mật khẩu vừa tạo / đặt lại
// items: [{ user, password }]. Mật khẩu chỉ hiện một lần — in thẻ hoặc tải danh sách ngay.
export function openCredentialsDialog({ title, intro, items }) {
  const rows = items.map(({ user, password }) => `<tr><td>${escapeHtml(user.displayName)}</td><td><code>${escapeHtml(user.username)}</code></td><td><code class="adm-pw">${escapeHtml(password)}</code></td><td>${escapeHtml(user.className || (user.role === 'student' ? '—' : t('role.' + user.role)))}</td><td>${user.level ? escapeHtml(`L${user.level} ${LEVEL_INFO[user.level].name}`) : ''}</td></tr>`).join('');
  return openModal({
    title,
    cls: 'modal-wide',
    html: `<p>${escapeHtml(intro)}</p>
      <p class="fe-warn">${icon('alert', 15)}${escapeHtml(t('adm.pwOnce'))}</p>
      <div class="adm-table-wrap small"><table class="adm-table"><thead><tr><th>${escapeHtml(t('adm.col.name'))}</th><th>${escapeHtml(t('adm.col.username'))}</th><th>${escapeHtml(t('adm.col.password'))}</th><th>${escapeHtml(t('adm.col.class'))}</th><th>${escapeHtml(t('adm.col.level'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`,
    buttons: [
      { text: t('adm.downloadList'), value: 'download', icon: 'sheet', cls: 'btn-toggle', act: 'download' },
      { text: t('adm.printCards'), value: 'print', icon: 'printer', cls: 'btn-toggle', act: 'print' },
      { text: t('adm.done'), value: true, primary: true },
    ],
    onOpen: (back) => {
      // hai nút In / Tải không đóng hộp thoại (chặn trước khi hộp thoại xử lý nút)
      back.querySelector('[data-act="download"]').addEventListener('click', (e) => { e.stopImmediatePropagation(); downloadCredentials(items); }, true);
      back.querySelector('[data-act="print"]').addEventListener('click', (e) => { e.stopImmediatePropagation(); printCards(items); }, true);
      setTimeout(() => { const p = back.querySelector('.btn-primary'); if (p) p.focus(); }, 40);
    },
  });
}

export function downloadCredentials(items) {
  const rows = [[t('adm.col.name'), t('adm.col.username'), t('adm.col.password'), t('adm.col.class'), t('adm.col.level')]];
  for (const { user, password } of items) rows.push([user.displayName, user.username, password, user.className || '', user.level ? levelLabel(user.level) : t('role.' + user.role)]);
  downloadBytes(writeXlsx(rows, { sheetName: t('adm.sheetAccounts'), widths: [28, 18, 14, 18, 22] }), `${t('adm.fileAccounts')}-${fileStamp()}.xlsx`, XLSX_TYPE);
  toast(t('adm.downloaded'), 'success');
}
