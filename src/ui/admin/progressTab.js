// Thẻ "Tiến độ": admin xem toàn trung tâm, giáo viên xem học sinh của mình. Số liệu chung, bảng theo lớp,
// bảng từng học sinh (chọn một level thì có thêm sao từng bài của lộ trình level đó), xuất báo cáo Excel / CSV.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { apiGet } from '../api.js';
import { levelLabel } from '../../accounts/rules.js';
import { getTrackLessons, trackOfUserLevel, lessonNumber, chapterNumber } from '../../data/lessonRegistry.js';
import { writeXlsx, toCsv } from '../../accounts/sheet.js';
import { searchKey, matches, fmtAgo, fmtDateTime, personCell, levelChip, levelOptions, classOptions, downloadBytes, XLSX_TYPE, fileStamp } from './common.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const WEEK = 7 * 86400000;
const avg = (sum, n) => (n ? Math.round((sum / n) * 10) / 10 : 0);

export class ProgressTab {
  constructor(view) {
    this.view = view;
    this.rows = [];
    this.classes = [];
    this.q = '';
    this.f = { level: '', classId: '', teacherId: '' };
  }

  get isAdmin() { return this.view.deps.user().role === 'admin'; }

  async load() {
    const [r, c] = await Promise.all([apiGet('reports/progress'), apiGet('classes')]);
    this.rows = r.rows;
    this.generatedAt = r.generatedAt;
    this.classes = c.classes;
  }

  teacherList() {
    const m = new Map();
    for (const c of this.classes) for (const x of c.teachers) m.set(x.id, x);
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  // các bài của lộ trình level đang lọc (mỗi level một lộ trình riêng); chưa chọn level: không có cột từng bài
  lessonCols() { return this.f.level ? getTrackLessons(trackOfUserLevel(Number(this.f.level))) : []; }

  filtered() {
    const q = searchKey(this.q.trim());
    const f = this.f;
    return this.rows.filter((r) => matches(q, r.displayName, r.username)
      && (!f.level || r.level === Number(f.level))
      && (!f.classId || (f.classId === 'none' ? !r.classId : r.classId === Number(f.classId)))
      && (!f.teacherId || r.teachers.some((x) => x.id === Number(f.teacherId))));
  }

  html() {
    const f = this.f;
    return `<div class="adm-toolbar">
        <select data-filter="level" aria-label="${escapeHtml(t('adm.col.level'))}">${levelOptions(f.level, { any: true })}</select>
        <select data-filter="classId" aria-label="${escapeHtml(t('adm.col.class'))}">${classOptions(this.classes, f.classId === 'none' ? 'none' : f.classId, { any: true, none: this.isAdmin })}</select>
        ${this.isAdmin ? `<select data-filter="teacherId" aria-label="${escapeHtml(t('adm.col.teacher'))}"><option value="">${escapeHtml(t('adm.allTeachers'))}</option>${this.teacherList().map((x) => `<option value="${x.id}" ${Number(f.teacherId) === x.id ? 'selected' : ''}>${escapeHtml(x.name)}</option>`).join('')}</select>` : ''}
        <label class="adm-search">${icon('search', 18)}<input type="search" data-input="q" value="${escapeHtml(this.q)}" placeholder="${escapeHtml(t('adm.searchStudents'))}" aria-label="${escapeHtml(t('adm.searchStudents'))}"></label>
        <span class="adm-spacer"></span>
        <button class="btn btn-toggle" data-act="exportXlsx">${icon('sheet', 18)}<span>${escapeHtml(t('adm.exportXlsx'))}</span></button>
        <button class="btn btn-ghost" data-act="exportCsv">${icon('download', 18)}<span>CSV</span></button>
        <button class="btn btn-icon btn-ghost" data-act="refresh" title="${escapeHtml(t('adm.refresh'))}" aria-label="${escapeHtml(t('adm.refresh'))}">${icon('reset', 18)}</button>
      </div>
      <div class="adm-list">${this.listHtml()}</div>`;
  }

  listHtml() {
    const lang = getLang();
    const list = this.filtered();
    const now = Date.now();
    const active = list.filter((r) => Math.max(r.activeAt || 0, r.lastLoginAt || 0) > now - WEEK).length;
    const sum = (k) => list.reduce((s, r) => s + (r[k] || 0), 0);
    const stats = `<div class="adm-stats">
        <div class="stat">${icon('users', 22)}<b>${list.length}</b><span>${escapeHtml(t('adm.st.students'))}</span></div>
        <div class="stat">${icon('clock', 22)}<b>${active}</b><span>${escapeHtml(t('adm.st.active'))}</span></div>
        <div class="stat">${icon('check', 22)}<b>${avg(sum('done'), list.length)}</b><span>${escapeHtml(t('adm.st.avgDone'))}</span></div>
        <div class="stat">${icon('starFill', 22)}<b>${sum('stars')}</b><span>${escapeHtml(t('adm.st.stars'))}</span></div>
        <div class="stat">${icon('trophy', 22)}<b>${avg(sum('xp'), list.length)}</b><span>${escapeHtml(t('adm.st.avgXp'))}</span></div>
      </div>`;
    if (!list.length) return `${stats}<p class="tv-empty">${icon('chart', 28)}<span>${escapeHtml(t(this.rows.length ? 'adm.noMatch' : 'adm.noProgress'))}</span></p>`;
    // theo lớp
    const groups = new Map();
    for (const r of list) {
      const k = r.classId || 0;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    const classRows = [...groups.entries()].map(([id, rs]) => {
      const c = this.classes.find((x) => x.id === id);
      const act = rs.filter((r) => Math.max(r.activeAt || 0, r.lastLoginAt || 0) > now - WEEK).length;
      return `<tr><td><b>${escapeHtml(c ? c.name : t('adm.noClass'))}</b></td><td>${c ? levelChip(c.level, true) : '—'}</td><td class="c-teachers">${escapeHtml(c ? c.teachers.map((x) => x.name).join(', ') || '—' : '—')}</td>
        <td>${rs.length}</td><td>${act}</td><td>${avg(rs.reduce((s, r) => s + r.done, 0), rs.length)}</td><td>${avg(rs.reduce((s, r) => s + r.stars, 0), rs.length)}</td></tr>`;
    }).join('');
    const lessons = this.lessonCols();
    const stu = list.map((r) => `<tr><td class="sticky">${personCell(r)}</td><td>${escapeHtml(r.className || '—')}</td><td>L${r.level}</td>
        <td>${r.xp}</td><td>${r.stars}</td><td>${r.done}</td><td>${r.badges}</td><td class="c-muted">${escapeHtml(fmtAgo(r.activeAt))}</td>
        ${lessons.map((l) => { const s = r.lessons[l.id] || 0; return `<td class="tv-s s${s}" title="${escapeHtml(pick(l.title, lang))}">${s ? '★'.repeat(s) : '·'}</td>`; }).join('')}</tr>`).join('');
    return `${stats}
      <h3 class="adm-h3">${escapeHtml(t('adm.byClass'))}</h3>
      <div class="adm-table-wrap small"><table class="adm-table"><thead><tr><th>${escapeHtml(t('adm.col.class'))}</th><th>${escapeHtml(t('adm.col.level'))}</th><th>${escapeHtml(t('adm.col.teacher'))}</th><th>${escapeHtml(t('adm.col.students'))}</th><th>${escapeHtml(t('adm.col.active7'))}</th><th>${escapeHtml(t('adm.col.avgDone'))}</th><th>${escapeHtml(t('adm.col.avgStars'))}</th></tr></thead><tbody>${classRows}</tbody></table></div>
      <h3 class="adm-h3">${escapeHtml(t('adm.byStudent'))}</h3>
      <div class="adm-table-wrap tv-table-wrap"><table class="adm-table tv-table"><thead><tr><th class="sticky">${escapeHtml(t('adm.col.student'))}</th><th>${escapeHtml(t('adm.col.class'))}</th><th>${escapeHtml(t('adm.col.level'))}</th><th>XP</th><th>${escapeHtml(t('home.statStars'))}</th><th>${escapeHtml(t('tv.done'))}</th><th>${escapeHtml(t('home.statBadges'))}</th><th>${escapeHtml(t('adm.col.lastActive'))}</th>
        ${lessons.map((l) => `<th class="tv-l" title="${escapeHtml(pick(l.title, lang))}">${chapterNumber(l.level)}.${lessonNumber(l)}</th>`).join('')}</tr></thead><tbody>${stu}</tbody></table></div>
      ${lessons.length ? '' : `<p class="tv-tip">${icon('bulb', 15)} ${escapeHtml(t('adm.pickLevelForLessons'))}</p>`}
      <p class="tv-tip">${escapeHtml(t('adm.progressNote', { time: fmtDateTime(this.generatedAt) }))}</p>`;
  }

  exportRows() {
    const lang = getLang();
    const lessons = this.lessonCols();
    const head = [t('adm.col.name'), t('adm.col.username'), t('adm.col.class'), t('adm.col.level'), t('adm.col.teacher'), 'XP', t('home.statStars'), t('tv.done'), t('home.statBadges'), t('adm.col.lastLogin'), t('adm.col.lastActive'),
      ...lessons.map((l) => `${chapterNumber(l.level)}.${lessonNumber(l)} ${pick(l.title, lang)}`)];
    const rows = [head];
    for (const r of this.filtered()) {
      rows.push([r.displayName, r.username, r.className || '', levelLabel(r.level), r.teachers.map((x) => x.name).join(', '), r.xp, r.stars, r.done, r.badges,
        r.lastLoginAt ? fmtDateTime(r.lastLoginAt) : '', r.activeAt ? fmtDateTime(r.activeAt) : '', ...lessons.map((l) => r.lessons[l.id] || 0)]);
    }
    return rows;
  }

  refreshList() {
    const host = this.view.root.querySelector('.adm-list');
    if (host) host.innerHTML = this.listHtml();
  }

  onInput(e) { if (e.target.dataset.input === 'q') { this.q = e.target.value; this.refreshList(); } }

  onChange(e) {
    if (!e.target.dataset.filter) return false;
    this.f[e.target.dataset.filter] = e.target.value;
    this.refreshList();
    return true;
  }

  async onClick(act) {
    if (act === 'exportXlsx' || act === 'exportCsv') {
      const rows = this.exportRows();
      if (rows.length < 2) { toast(t('adm.nothingToExport'), 'info'); return true; }
      const name = `${t('adm.fileProgress')}-${fileStamp()}`;
      if (act === 'exportXlsx') downloadBytes(writeXlsx(rows, { sheetName: t('adm.tab.progress'), widths: [26, 16, 16, 20, 22, 8, 8, 10, 10, 18, 18] }), `${name}.xlsx`, XLSX_TYPE);
      else downloadBytes(new TextEncoder().encode(toCsv(rows)), `${name}.csv`, 'text/csv;charset=utf-8');
      toast(t('adm.downloaded'), 'success');
      return true;
    }
    if (act === 'refresh') { await this.load(); this.view.render(); return true; }
    return false;
  }
}
