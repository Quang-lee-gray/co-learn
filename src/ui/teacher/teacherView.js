// Bảng quản lý (admin / giáo viên). Thẻ theo vai trò:
//   Học sinh, Lớp học, Giáo viên (admin), Tiến độ, Nhật ký (admin) — dữ liệu trên máy chủ, quyền kiểm tra ở máy chủ;
//   Bài học (xem lời giải, soạn bài, gói bài học), Sân (trình chỉnh sân), Cài đặt (mật khẩu của tôi, trình chiếu, máy chủ).
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast, confirmDialog, promptDialog } from '../dialogs.js';
import { fieldThumb } from '../fieldThumb.js';
import { getLessons, getChapters, lessonNumber, builtinLessonDef, builtinStageDef, customLessonDefs, TRACKS, levelOfTrack, trackOfChapter } from '../../data/lessonRegistry.js';
import { levelChip } from '../chips.js';
import { listFields, isCustomField, fieldDefById, customFieldDefs } from '../../data/registry.js';
import { buildPack, parsePack, mergeById, fieldsUsedBy } from '../../lessons/pack.js';
import { downloadJson, readJsonFile } from '../project.js';
import { LessonEditor, blankLessonDef } from './lessonEditor.js';
import { StageLessonEditor, blankStageLessonDef } from './stageLessonEditor.js';
import { normalizeStageLesson } from '../../studio/lessonModel.js';
import { FieldEditor, blankFieldDef } from './fieldEditor.js';
import { newId } from './teacherStore.js';
import { expandBlocks } from '../../lessons/compactBlocks.js';
import { apiGet, apiPut, apiErrorText } from '../api.js';
import { normalizeSettings, EYE_EVERY, MOVE_EVERY, DAILY_LIMIT } from '../../health/healthCore.js';
import { PASSWORD_MIN } from '../../accounts/rules.js';
import { CITIES, normalizeWeatherSettings } from '../../fx/weatherCore.js';
import { OCCASIONS } from '../../fx/occasions.js';
import { previewFx, refreshWeather } from '../fx/fxController.js';
import { StudentsTab, TeachersTab } from '../admin/peopleTab.js';
import { ClassesTab } from '../admin/classesTab.js';
import { ProgressTab } from '../admin/progressTab.js';
import { OverviewTab } from '../admin/overviewTab.js';
import { AuditTab } from '../admin/auditTab.js';
import { ReplayTab } from '../admin/replayTab.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const TAB_ICONS = { overview: 'gauge', students: 'users', classes: 'school', teachers: 'shield', progress: 'chart', replay: 'play', audit: 'history', lessons: 'flag', fields: 'grid', settings: 'gear' };
const ADMIN_TABS = ['overview', 'students', 'classes', 'teachers', 'progress', 'replay', 'audit', 'lessons', 'fields', 'settings'];
const TEACHER_TABS = ['overview', 'students', 'classes', 'progress', 'replay', 'lessons', 'fields', 'settings'];

function pickFiles(multiple) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.multiple = !!multiple;
    input.addEventListener('change', () => resolve([...(input.files || [])]));
    input.click();
  });
}

export class TeacherView {
  // deps: user(), openSolution, saveLessons, saveFields, editCode, testDraft, testField, editStageCode, testStageDraft,
  //       setPresenting, isPresenting, changePassword(cur, next), exit, leaderboard
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.tab = 'overview';
    this.editor = null;
    this.loadError = null;
    this.tabs = { overview: new OverviewTab(this), students: new StudentsTab(this), teachers: new TeachersTab(this), classes: new ClassesTab(this), progress: new ProgressTab(this), replay: new ReplayTab(this), audit: new AuditTab(this) };
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('input', (e) => { const tab = this.tabs[this.tab]; if (!this.editor && tab && tab.onInput) tab.onInput(e); });
    root.addEventListener('change', (e) => this.onChange(e));
    this.bindSettings();
  }

  // đổi tài khoản: bỏ mọi lựa chọn / bộ lọc / dữ liệu của người dùng trước
  resetState() {
    this.closeEditor();
    this.tab = 'overview';
    this.loadError = null;
    this.serverInfo = null;
    this.tabs = { overview: new OverviewTab(this), students: new StudentsTab(this), teachers: new TeachersTab(this), classes: new ClassesTab(this), progress: new ProgressTab(this), replay: new ReplayTab(this), audit: new AuditTab(this) };
    this.root.innerHTML = '';
  }

  tabList() { return this.deps.user() && this.deps.user().role === 'admin' ? ADMIN_TABS : TEACHER_TABS; }

  async show(tab) {
    if (tab) this.tab = tab;
    if (!this.tabList().includes(this.tab)) this.tab = this.tabList()[0];
    this.closeEditor();
    this.loadError = null;
    const mod = this.tabs[this.tab];
    if (mod) {
      this.root.innerHTML = `<div class="tv"><p class="tv-loading">${icon('reset', 20)}${escapeHtml(t('adm.loading'))}</p></div>`;
      try { await mod.load(); } catch (e) { this.loadError = e; }
    } else if (this.tab === 'settings') {
      try { this.serverInfo = await apiGet('status'); } catch (_) { this.serverInfo = null; }
      try { this.healthSettings = normalizeSettings((await apiGet('health/settings')).settings); } catch (_) { this.healthSettings = null; }
      try { this.weatherSettings = normalizeWeatherSettings((await apiGet('weather/settings')).settings); } catch (_) { this.weatherSettings = null; }
    }
    this.render();
  }

  showStudentsOfClass(id) {
    this.tabs.students.filterClass(id);
    this.show('students');
  }

  // tài khoản đang đăng nhập vừa đổi (hình đại diện, tên): cập nhật dòng của mình trong các danh sách đã tải rồi vẽ lại ngay
  onUserChanged(u) {
    if (!u) return;
    const fix = (x) => { if (x && typeof x === 'object' && (x.id === u.id || x.userId === u.id)) { x.avatar = u.avatar; x.displayName = u.displayName; } };
    for (const tab of Object.values(this.tabs || {})) {
      for (const arr of [tab.users, tab.rows]) if (Array.isArray(arr)) arr.forEach((r) => { fix(r); fix(r && r.user); });
      if (tab.data && typeof tab.data === 'object') for (const arr of Object.values(tab.data)) if (Array.isArray(arr)) arr.forEach((r) => { fix(r); fix(r && r.user); });
    }
    if (!this.editor && !this.root.hidden && this.root.innerHTML) this.render();
  }

  closeEditor() {
    if (this.editor && this.editor.destroy) this.editor.destroy();
    this.editor = null;
  }

  render() {
    const lang = getLang();
    const u = this.deps.user();
    this.root.innerHTML = `<div class="tv">
      <header class="tv-head">
        <div class="tv-title">${icon(u && u.role === 'admin' ? 'shield' : 'school', 24)}<div><h1>${escapeHtml(t(u && u.role === 'admin' ? 'tv.titleAdmin' : 'tv.title'))}</h1><p>${escapeHtml(t('tv.subtitleUser', { name: u ? u.displayName : '', role: u ? t('role.' + u.role) : '' }))}</p></div></div>
        <div class="tv-head-actions">
          <button class="btn btn-toggle" data-act="leaderboard">${icon('trophy', 18)}<span>${escapeHtml(t('tv.leaderboard'))}</span></button>
          <button class="btn btn-toggle" data-act="present" aria-pressed="${this.deps.isPresenting()}">${icon('fit', 18)}<span>${escapeHtml(t('tv.present'))}</span></button>
          <button class="btn btn-ghost" data-act="exit">${icon('home', 18)}<span>${escapeHtml(t('tv.toApp'))}</span></button>
        </div>
      </header>
      <nav class="tv-tabs" role="tablist">${this.tabList().map((id) => `<button role="tab" data-tab="${id}" aria-selected="${id === this.tab}" title="${escapeHtml(t('adm.tab.' + id))}">${icon(TAB_ICONS[id], 18)}<span>${escapeHtml(t('adm.tab.' + id))}</span></button>`).join('')}</nav>
      <div class="tv-body">${this.tabHtml(lang)}</div>
    </div>`;
  }

  tabHtml(lang) {
    const mod = this.tabs[this.tab];
    if (mod) {
      if (this.loadError) {
        return `<p class="tv-empty">${icon('cloudOff', 28)}<span>${escapeHtml(this.loadError.code === 'offline' ? t('adm.offline') : apiErrorText(this.loadError))}</span></p>
          <p class="adm-more"><button class="btn btn-toggle" data-act="retryTab">${icon('reset', 16)}<span>${escapeHtml(t('auth.retry'))}</span></button></p>`;
      }
      return mod.html();
    }
    if (this.tab === 'lessons') return this.lessonsHtml(lang);
    if (this.tab === 'fields') return this.fieldsHtml(lang);
    return this.settingsHtml();
  }

  // ------------------------------------------------------------ bài học
  lessonsHtml(lang) {
    const lessons = getLessons();
    // mỗi level một lộ trình riêng: Level 1 – Robotics, Level 2 – Scratch, Level 3 – Python
    const groups = TRACKS.map((track) => {
      const n = levelOfTrack(track);
      const chapters = getChapters(track).map((lv, ci) => {
        const ls = lessons.filter((l) => l.level === lv.level);
        return `<section class="tv-group" style="--lv:${escapeHtml(lv.color)}"><h3>${icon(lv.icon, 18)}${escapeHtml(t('home.level', { n: ci + 1 }))} · ${escapeHtml(pick(lv.title, lang))}</h3>
        <div class="tv-list">${ls.map((l) => `<div class="tv-item" data-id="${escapeHtml(l.id)}">
          <span class="tv-num">${ci + 1}.${lessonNumber(l)}</span>
          <div class="tv-item-main"><b>${escapeHtml(pick(l.title, lang))}</b>
            <small>${l.custom ? `<span class="tv-tag custom">${escapeHtml(t('tv.custom'))}</span>` : `<span class="tv-tag">${escapeHtml(t('tv.builtin'))}</span>`} ${escapeHtml(t('tv.modes.' + (l.kind === 'stage' ? 'stage' : (l.modes.length === 2 ? 'both' : l.modes[0]))))} · ${escapeHtml(t('tv.checksCount', { n: l.pass.length + l.stars2.length + l.stars3.length }))}${l.variants.length > 1 ? ' · ' + escapeHtml(t('tv.variantsCount', { n: l.variants.length })) : ''}</small></div>
          <div class="tv-item-actions">
            <button class="btn btn-sm btn-toggle" data-act="solution">${icon('eye', 16)}<span>${escapeHtml(t('tv.viewSolution'))}</span></button>
            ${l.kind === 'py' ? '' : l.custom
                ? `<button class="btn btn-sm btn-toggle" data-act="editLesson">${icon('edit', 16)}<span>${escapeHtml(t('tv.edit'))}</span></button>
                 <button class="btn btn-icon btn-sm btn-ghost" data-act="deleteLesson" title="${escapeHtml(t('tv.delete'))}" aria-label="${escapeHtml(t('tv.delete'))}">${icon('trash', 16)}</button>`
                : `<button class="btn btn-sm btn-ghost" data-act="copyLesson">${icon('copy', 16)}<span>${escapeHtml(t('tv.copyToEdit'))}</span></button>`}
          </div></div>`).join('') || `<p class="tv-empty-line">${escapeHtml(t('tv.noLessons'))}</p>`}</div></section>`;
      }).join('');
      return `<div class="tv-track" data-track="${track}">
        <h2 class="tv-track-head">${levelChip(n)}<small>${escapeHtml(t('tv.trackLessons', { n: lessons.filter((l) => trackOfChapter(l.level) === track).length }))}</small></h2>
        ${chapters}</div>`;
    }).join('');
    return `<div class="tv-toolbar">
        <button class="btn btn-primary" data-act="newLesson">${icon('plus', 18)}<span>${escapeHtml(t('tv.newLesson'))}</span></button>
        <button class="btn btn-primary" data-act="newStageLesson">${icon('sparkle', 18)}<span>${escapeHtml(t('tv.newStageLesson'))}</span></button>
        <button class="btn btn-toggle" data-act="exportPack">${icon('download', 18)}<span>${escapeHtml(t('tv.exportPack'))}</span></button>
        <button class="btn btn-toggle" data-act="importPack">${icon('upload', 18)}<span>${escapeHtml(t('tv.importPack'))}</span></button>
      </div>
      <p class="tv-tip">${escapeHtml(t('tv.lessonsTip'))}</p>${groups}`;
  }

  // ------------------------------------------------------------ sân
  fieldsHtml(lang) {
    const items = listFields().map((f) => {
      const custom = isCustomField(f.id);
      return `<div class="tv-field" data-id="${escapeHtml(f.id)}">
        <div class="tv-field-thumb">${fieldThumb(f)}</div>
        <b>${escapeHtml(pick(f.name, lang) || f.id)}</b>
        <small>${custom ? `<span class="tv-tag custom">${escapeHtml(t('tv.custom'))}</span>` : `<span class="tv-tag">${escapeHtml(t('tv.builtin'))}</span>`} ${f.width} × ${f.height} cm</small>
        <div class="tv-item-actions">
          ${custom
            ? `<button class="btn btn-sm btn-toggle" data-act="editField">${icon('edit', 16)}<span>${escapeHtml(t('tv.edit'))}</span></button>
               <button class="btn btn-icon btn-sm btn-ghost" data-act="deleteField" title="${escapeHtml(t('tv.delete'))}" aria-label="${escapeHtml(t('tv.delete'))}">${icon('trash', 16)}</button>`
            : `<button class="btn btn-sm btn-ghost" data-act="copyField" ${f.generator ? 'disabled' : ''}>${icon('copy', 16)}<span>${escapeHtml(t('tv.copyToEdit'))}</span></button>`}
        </div></div>`;
    }).join('');
    return `<div class="tv-toolbar"><button class="btn btn-primary" data-act="newField">${icon('plus', 18)}<span>${escapeHtml(t('tv.newField'))}</span></button></div>
      <p class="tv-tip">${escapeHtml(t('tv.fieldsTip'))}</p><div class="tv-fields">${items}</div>`;
  }

  // ------------------------------------------------------------ cài đặt
  settingsHtml() {
    const u = this.deps.user();
    const min = PASSWORD_MIN[u.role] || 8;
    const info = this.serverInfo;
    const dbText = info ? t('tv.dbMysql') : '—';
    return `<div class="tv-settings">
      <section class="le-card"><h3>${icon('key', 18)}${escapeHtml(t('tv.myAccount'))}</h3>
        <p class="tv-tip">${escapeHtml(t('tv.myAccountLine', { name: u.displayName, user: u.username, role: t('role.' + u.role) }))}</p>
        <form class="tv-pin" data-form="password">
          <label class="le-row"><span>${escapeHtml(t('acct.currentPw'))}</span><input type="password" autocomplete="current-password" name="current" maxlength="128"></label>
          <label class="le-row"><span>${escapeHtml(t('acct.newPw', { n: min }))}</span><input type="password" autocomplete="new-password" name="next" maxlength="128"></label>
          <label class="le-row"><span>${escapeHtml(t('auth.passwordAgain'))}</span><input type="password" autocomplete="new-password" name="again" maxlength="128"></label>
          <button class="btn btn-primary btn-sm" type="submit">${escapeHtml(t('acct.savePw'))}</button>
        </form>
      </section>
      <section class="le-card"><h3>${icon('fit', 18)}${escapeHtml(t('tv.present'))}</h3>
        <p class="tv-tip">${escapeHtml(t('tv.presentTip'))}</p>
        <button class="btn btn-toggle btn-sm" data-act="present" aria-pressed="${this.deps.isPresenting()}">${escapeHtml(t(this.deps.isPresenting() ? 'tv.presentOff' : 'tv.presentOn'))}</button>
      </section>
      <section class="le-card"><h3>${icon('flag', 18)}${escapeHtml(t('tv.students'))}</h3>
        <p class="tv-tip">${escapeHtml(t('tv.unlockMoved'))}</p>
      </section>
      ${this.healthHtml()}
      ${this.weatherHtml()}
      ${u.role === 'admin' ? `<section class="le-card"><h3>${icon('shield', 18)}${escapeHtml(t('tv.server'))}</h3>
        <p class="tv-tip">${escapeHtml(t('tv.serverLine', { version: info ? info.version : '—', db: dbText }))}</p>
        <p class="tv-tip">${escapeHtml(t('tv.backupMysql'))}</p>
      </section>` : ''}
    </div>`;
  }

  // Góc sức khỏe: cài đặt nhắc nghỉ cho toàn trung tâm (thầy cô và quản trị đều chỉnh được)
  healthHtml() {
    const h = this.healthSettings;
    if (!h) return `<section class="le-card"><h3>${icon('heart', 18)}${escapeHtml(t('tv.health'))}</h3><p class="tv-tip">${escapeHtml(t('adm.offline'))}</p></section>`;
    const sel = (name, list, val) => `<select name="${name}">${list.map((n) => `<option value="${n}" ${n === val ? 'selected' : ''}>${escapeHtml(t('tv.h.min', { n }))}</option>`).join('')}</select>`;
    const row = (name, label, extra = '') => `<label class="tv-h-row"><input type="checkbox" name="${name}" ${h[name] ? 'checked' : ''}><span>${escapeHtml(t(label))}</span>${extra}</label>`;
    return `<section class="le-card tv-health"><h3>${icon('heart', 18)}${escapeHtml(t('tv.health'))}</h3>
      <p class="tv-tip">${escapeHtml(t('tv.healthTip'))}</p>
      <form data-form="health">
        ${row('eyeOn', 'tv.h.eyeOn', `<span class="tv-h-every">${escapeHtml(t('tv.h.every'))} ${sel('eyeEvery', EYE_EVERY, h.eyeEvery)}</span>`)}
        ${row('moveOn', 'tv.h.moveOn', `<span class="tv-h-every">${escapeHtml(t('tv.h.every'))} ${sel('moveEvery', MOVE_EVERY, h.moveEvery)}</span>`)}
        ${row('checkinOn', 'tv.h.checkinOn')}
        ${row('limitOn', 'tv.h.limitOn', `<span class="tv-h-every">${sel('dailyLimit', DAILY_LIMIT, h.dailyLimit)}</span>`)}
        <p class="tv-tip">${escapeHtml(t('tv.h.limitHint'))}</p>
        <button class="btn btn-primary btn-sm" type="submit">${escapeHtml(t('tv.h.save'))}</button>
      </form>
    </section>`;
  }

  // Thời tiết & dịp lễ (bản 2.21.0-beta.19): thành phố mặc định khi máy không cho lấy vị trí + xem thử hiệu ứng trên máy này
  weatherHtml() {
    const vi = getLang() !== 'en';
    const w = this.weatherSettings;
    const L = vi
      ? { h: 'Thời tiết & dịp lễ', tip: 'Mỗi máy tự lấy thời tiết nơi máy đang ở (trình duyệt hỏi quyền vị trí). Máy không cho, hoặc vào bằng http trong mạng trung tâm, thì dùng thành phố dưới đây. Ngày lễ (Tết, Trung Thu, 2/9, 20/11, Giáng sinh…) tự đổi hiệu ứng và logo, hết dịp tự về như cũ.', city: 'Thành phố mặc định', save: 'Lưu', prev: 'Xem thử trên máy này', none: '— Như hôm nay —', noOcc: 'Ngày thường (không lễ)', wx: 'Thời tiết', off: 'Không có mạng' }
      : { h: 'Weather & holidays', tip: 'Each device uses its own location (the browser asks for permission). Devices that refuse, or open the app over plain http, use the city below. Holidays change the effects and logo automatically and revert afterwards.', city: 'Default city', save: 'Save', prev: 'Preview on this device', none: '— As today —', noOcc: 'Ordinary day', wx: 'Weather', off: 'Offline' };
    const occ = [`<option value="">${escapeHtml(L.none)}</option>`, `<option value="none">${escapeHtml(L.noOcc)}</option>`]
      .concat(OCCASIONS.map((o) => `<option value="${o.id}">${escapeHtml(o.name[vi ? 'vi' : 'en'])}</option>`)).join('');
    const kinds = vi ? [['', '— Thật —'], ['clear', 'Nắng'], ['partly', 'Có mây'], ['cloudy', 'Nhiều mây'], ['drizzle', 'Mưa phùn'], ['rain', 'Mưa'], ['storm', 'Dông'], ['fog', 'Sương mù'], ['cold', 'Rét'], ['hot', 'Nắng nóng']]
      : [['', '— Real —'], ['clear', 'Sunny'], ['partly', 'Partly cloudy'], ['cloudy', 'Cloudy'], ['drizzle', 'Drizzle'], ['rain', 'Rain'], ['storm', 'Storm'], ['fog', 'Fog'], ['cold', 'Cold'], ['hot', 'Hot']];
    return `<section class="le-card tv-weather"><h3>${icon('sun', 18)}${escapeHtml(L.h)}</h3>
      <p class="tv-tip">${escapeHtml(L.tip)}</p>
      ${w ? `<form data-form="weather" class="tv-wx-form"><label class="tv-h-row"><span>${escapeHtml(L.city)}</span>
        <select name="city">${CITIES.map((c) => `<option value="${c.id}" ${c.id === w.city ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select></label>
        <button class="btn btn-primary btn-sm" type="submit">${escapeHtml(L.save)}</button></form>` : `<p class="tv-tip">${escapeHtml(t('adm.offline'))}</p>`}
      <div class="tv-wx-prev"><b>${escapeHtml(L.prev)}</b>
        <select data-fx-prev="occasion" aria-label="${escapeHtml(L.prev)}">${occ}</select>
        <select data-fx-prev="weather" aria-label="${escapeHtml(L.wx)}">${kinds.map(([v, n]) => `<option value="${v}">${escapeHtml(n)}</option>`).join('')}</select></div>
    </section>`;
  }

  // ------------------------------------------------------------ trình soạn bài / chỉnh sân
  openLessonEditor(def, isNew) {
    this.closeEditor();
    this.root.innerHTML = '<div class="tv-editor"></div>';
    const host = this.root.querySelector('.tv-editor');
    this.editor = new LessonEditor(host, { draft: def, isNew }, {
      cancel: () => this.show('lessons'),
      save: async (d) => {
        const list = mergeById(customLessonDefs(), [d]).list;
        await this.deps.saveLessons(list);
        toast(t('tv.lessonSaved'), 'success');
        this.show('lessons');
      },
      remove: (id) => this.deleteLesson(id),
      editCode: (d, slot) => this.deps.editCode(d, slot, isNew),
      test: (d) => this.deps.testDraft(d),
    });
    this.root.scrollTop = 0;
  }

  openFieldEditor(def, isNew) {
    this.closeEditor();
    this.root.innerHTML = '<div class="tv-editor tv-fe"></div>';
    const host = this.root.querySelector('.tv-editor');
    this.editor = new FieldEditor(host, {
      def,
      onCancel: () => this.show('fields'),
      onSave: async (d) => {
        const list = mergeById(customFieldDefs(), [d]).list;
        await this.deps.saveFields(list);
        toast(t('tv.fieldSaved'), 'success');
        this.show('fields');
      },
      onTest: (d) => this.deps.testField(d, isNew),
    });
    this.fieldDraftNew = isNew;
  }

  openStageLessonEditor(def, isNew) {
    this.closeEditor();
    this.root.innerHTML = '<div class="tv-editor"></div>';
    const host = this.root.querySelector('.tv-editor');
    this.editor = new StageLessonEditor(host, { draft: def, isNew }, {
      cancel: () => this.show('lessons'),
      save: async (d) => {
        const list = mergeById(customLessonDefs(), [d]).list;
        await this.deps.saveLessons(list);
        toast(t('tv.lessonSaved'), 'success');
        this.show('lessons');
      },
      remove: (id) => this.deleteLesson(id),
      editCode: (d, slot) => this.deps.editStageCode(d, slot, isNew),
      test: (d) => this.deps.testStageDraft(d),
    });
    this.root.scrollTop = 0;
  }

  // mở lại trình soạn với bản nháp (sau khi soạn code / thử sân trong khu lập trình)
  resumeLesson(def, isNew) { this.tab = 'lessons'; this.openLessonEditor(def, isNew); }
  resumeStageLesson(def, isNew) { this.tab = 'lessons'; this.openStageLessonEditor(def, isNew); }
  resumeField(def, isNew) { this.tab = 'fields'; this.openFieldEditor(def, isNew); }

  async deleteLesson(id) {
    const def = customLessonDefs().find((d) => d.id === id);
    if (!def) return;
    const ok = await confirmDialog(t('tv.deleteLessonTitle'), t('tv.deleteLessonBody', { name: pick(def.title, getLang()) }));
    if (!ok) return;
    await this.deps.saveLessons(customLessonDefs().filter((d) => d.id !== id));
    toast(t('tv.deleted'), 'success');
    this.show('lessons');
  }

  // ------------------------------------------------------------ sự kiện
  onChange(e) {
    if (this.editor) return;
    const mod = this.tabs[this.tab];
    if (mod && mod.onChange) mod.onChange(e);
  }

  async onClick(e) {
    if (this.editor) return; // trình soạn tự xử lý sự kiện của nó
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { this.show(tabBtn.dataset.tab); return; }
    const b = e.target.closest('[data-act]');
    const mod = this.tabs[this.tab];
    if (!b) {
      // bấm vào một dòng của bảng học sinh / giáo viên: mở hộp sửa
      const row = e.target.closest('tr[data-id]');
      if (row && mod && this.root.contains(row) && !e.target.closest('input, a, label')) await mod.onClick('rowOpen', row, e);
      return;
    }
    if (!this.root.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'exit') { this.deps.exit(); return; }
    if (act === 'leaderboard') { if (this.deps.leaderboard) this.deps.leaderboard(); return; }
    if (act === 'present') { this.deps.setPresenting(!this.deps.isPresenting()); this.render(); return; }
    if (act === 'retryTab') { this.show(); return; }
    if (mod && await mod.onClick(act, b, e)) return;
    const item = b.closest('[data-id]');
    const id = item && item.dataset.id;
    const lang = getLang();
    try {
      switch (act) {
        case 'solution': this.deps.openSolution(id); return;
        case 'newLesson': this.openLessonEditor(blankLessonDef(newId('gv'), 1), true); return;
        case 'newStageLesson': this.openStageLessonEditor(blankStageLessonDef(newId('gv')), true); return;
        case 'editLesson': {
          const d = customLessonDefs().find((x) => x.id === id);
          if (d && d.kind === 'stage') this.openStageLessonEditor(JSON.parse(JSON.stringify(d)), false);
          else if (d) this.openLessonEditor(JSON.parse(JSON.stringify(d)), false);
          return;
        }
        case 'copyLesson': {
          const stageSrc = builtinStageDef(id);
          if (stageSrc) {
            // bài sân khấu có sẵn: dự án viết gọn -> dự án đầy đủ để soạn tiếp trên sân khấu
            const l = normalizeStageLesson(stageSrc);
            const d = JSON.parse(JSON.stringify(stageSrc));
            Object.assign(d, { kind: 'stage', id: newId('gv'), order: 100, starter: l.starter, solution: l.solution, run: { time: l.run.time, inputs: l.run.inputs } });
            d.title = { vi: t('proj.copyName', { name: pick(stageSrc.title, 'vi') }), en: `${pick(stageSrc.title, 'en')} (copy)` };
            this.openStageLessonEditor(d, true);
            return;
          }
          const src = builtinLessonDef(id);
          if (!src) return;
          const d = JSON.parse(JSON.stringify(src));
          d.id = newId('gv');
          d.order = 100;
          // khối viết gọn trong file bài -> trạng thái Blockly đầy đủ (để soạn tiếp trong khu lập trình)
          for (const slot of ['starter', 'solution']) {
            if (!d[slot]) d[slot] = { blocks: null, python: '' };
            d[slot].blocks = expandBlocks(d[slot].blocks) || null;
          }
          d.title = { vi: t('proj.copyName', { name: pick(src.title, 'vi') }), en: `${pick(src.title, 'en')} (copy)` };
          this.openLessonEditor(d, true);
          return;
        }
        case 'deleteLesson': this.deleteLesson(id); return;
        case 'exportPack': {
          const lessons = customLessonDefs();
          const fields = customFieldDefs();
          if (!lessons.length && !fields.length) { toast(t('tv.nothingToExport'), 'info'); return; }
          const name = await promptDialog(t('tv.packName'), t('tv.packDefault'));
          if (name === null) return;
          const pack = buildPack({ name, lessons, fields: [...fieldsUsedBy(lessons, fields), ...fields.filter((f) => !fieldsUsedBy(lessons, fields).includes(f))] });
          downloadJson(pack, `${(name || 'goi-bai-hoc').replace(/[\\/:*?"<>|]+/g, '').trim() || 'goi-bai-hoc'}.json`);
          toast(t('tv.packExported', { n: lessons.length }), 'success');
          return;
        }
        case 'importPack': {
          const [file] = await pickFiles(false);
          if (!file) return;
          let pack;
          try { pack = parsePack(await readJsonFile(file)); } catch (err) { toast(t('tv.packBad'), 'error'); return; }
          const ok = await confirmDialog(t('tv.importTitle'), t('tv.importBody', { name: pack.name || file.name, lessons: pack.lessons.length, fields: pack.fields.length }));
          if (!ok) return;
          if (pack.fields.length) await this.deps.saveFields(mergeById(customFieldDefs(), pack.fields).list);
          if (pack.lessons.length) await this.deps.saveLessons(mergeById(customLessonDefs(), pack.lessons).list);
          toast(t('tv.packImported', { lessons: pack.lessons.length, fields: pack.fields.length }), 'success');
          this.show('lessons');
          return;
        }
        case 'newField': this.openFieldEditor(blankFieldDef(newId('gv-san'), t('fe.untitled')), true); return;
        case 'editField': { const d = customFieldDefs().find((x) => x.id === id); if (d) this.openFieldEditor(JSON.parse(JSON.stringify(d)), false); return; }
        case 'copyField': {
          const src = fieldDefById(id);
          if (!src) return;
          const d = JSON.parse(JSON.stringify(src));
          d.id = newId('gv-san');
          d.name = { vi: t('proj.copyName', { name: pick(src.name, 'vi') }), en: `${pick(src.name, 'en')} (copy)` };
          this.openFieldEditor(d, true);
          return;
        }
        case 'deleteField': {
          const d = customFieldDefs().find((x) => x.id === id);
          if (!d) return;
          const used = customLessonDefs().filter((l) => (typeof l.field === 'string' ? l.field : l.field && l.field.base) === id);
          const ok = await confirmDialog(t('tv.deleteFieldTitle'), used.length ? t('tv.deleteFieldUsed', { name: pick(d.name, lang), n: used.length }) : t('tv.deleteFieldBody', { name: pick(d.name, lang) }));
          if (!ok) return;
          await this.deps.saveFields(customFieldDefs().filter((x) => x.id !== id));
          toast(t('tv.deleted'), 'success');
          this.show('fields');
          return;
        }
        default:
      }
    } catch (err) {
      toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error');
    }
  }

  // đổi mật khẩu của mình (thẻ Cài đặt)
  bindSettings() {
    this.root.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-fx-prev]');
      if (!sel) return;
      const box = sel.closest('.tv-wx-prev');
      const o = box.querySelector('[data-fx-prev="occasion"]').value;
      const w = box.querySelector('[data-fx-prev="weather"]').value;
      const p = { occasion: o || null };
      if (w === 'cold') Object.assign(p, { weather: 'cloudy', temp: 12 });
      else if (w === 'hot') Object.assign(p, { weather: 'clear', temp: 36 });
      else if (w) Object.assign(p, { weather: w, temp: 26 });
      previewFx(p.occasion || p.weather ? p : null);
    });
    this.root.addEventListener('submit', async (e) => {
      const wf = e.target.closest('[data-form="weather"]');
      if (wf) {
        e.preventDefault();
        try {
          const r = await apiPut('weather/settings', { settings: { city: new FormData(wf).get('city') } });
          this.weatherSettings = normalizeWeatherSettings(r.settings);
          refreshWeather();
          toast(getLang() === 'en' ? 'Saved' : 'Đã lưu', 'success');
        } catch (err) {
          toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error');
        }
        return;
      }
      const hf = e.target.closest('[data-form="health"]');
      if (hf) {
        e.preventDefault();
        const fd = new FormData(hf);
        const raw = { eyeOn: fd.has('eyeOn'), moveOn: fd.has('moveOn'), checkinOn: fd.has('checkinOn'), limitOn: fd.has('limitOn'),
          eyeEvery: Number(fd.get('eyeEvery')), moveEvery: Number(fd.get('moveEvery')), dailyLimit: Number(fd.get('dailyLimit')) };
        try {
          const r = await apiPut('health/settings', { settings: raw });
          this.healthSettings = normalizeSettings(r.settings);
          if (this.deps.healthChanged) this.deps.healthChanged();
          toast(t('tv.h.saved'), 'success');
        } catch (err) {
          toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error');
        }
        return;
      }
      const form = e.target.closest('[data-form="password"]');
      if (!form) return;
      e.preventDefault();
      const fd = new FormData(form);
      const cur = String(fd.get('current') || ''), next = String(fd.get('next') || ''), again = String(fd.get('again') || '');
      const min = PASSWORD_MIN[this.deps.user().role] || 8;
      if (!cur || !next) { toast(t('auth.needAll'), 'error'); return; }
      if (next.length < min) { toast(t('api.err.passwordShort'), 'error'); return; }
      if (next !== again) { toast(t('auth.mismatch'), 'error'); return; }
      try {
        await this.deps.changePassword(cur, next);
        form.reset();
        toast(t('acct.pwChanged'), 'success');
      } catch (err) {
        toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error');
      }
    });
  }
}
