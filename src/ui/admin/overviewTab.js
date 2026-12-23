// Thẻ "Tổng quan" (admin: toàn trung tâm; giáo viên: học sinh các lớp mình): số bài học, lượt làm bài, học sinh;
// biểu đồ lượt làm bài 15 ngày qua (giờ Việt Nam); lượt làm gần đây; bài được làm nhiều nhất.
// Lượt làm bài được máy chủ ghi từ bản 2.5 (bảng lesson_attempts) — trước đó chưa có số liệu theo ngày.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml } from '../dialogs.js';
import { apiGet } from '../api.js';
import { avatarSvg } from '../avatars.js';
import { getLessons, getLesson, customLessonDefs, getChapters, TRACKS } from '../../data/lessonRegistry.js';
import { fmtDateTime } from './common.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const fmtNum = (n) => Number(n || 0).toLocaleString(getLang() === 'en' ? 'en-US' : 'vi-VN');

// màu + biểu tượng của chương chứa bài (để danh sách dễ nhìn); bài không còn: màu xám
function lessonInfo(id, lang) {
  const l = getLesson(id);
  if (!l) return { title: id, color: 'var(--muted)', icon: 'flag' };
  for (const track of TRACKS) {
    const ch = getChapters(track).find((c) => c.level === l.level);
    if (ch) return { title: pick(l.title, lang), color: ch.color, icon: ch.icon };
  }
  return { title: pick(l.title, lang), color: 'var(--brand)', icon: 'flag' };
}

function starsHtml(n) {
  let s = '';
  for (let i = 0; i < 3; i++) s += icon(i < n ? 'starFill' : 'star', 14);
  return `<span class="ov-stars" aria-label="${escapeHtml(t('ov.starsOf', { n }))}">${s}</span>`;
}

export class OverviewTab {
  constructor(view) {
    this.view = view;
    this.data = null;
  }

  async load() {
    this.data = await apiGet('reports/overview');
  }

  async onClick(act) {
    if (act === 'refresh') { await this.view.show(); return true; }
    return false;
  }

  html() {
    const d = this.data;
    const lang = getLang();
    const lessons = getLessons();
    const custom = customLessonDefs().length;
    const card = (cls, ic, label, value, sub) => `<div class="ov-card ${cls}">
        <span class="ov-card-icon">${icon(ic, 22)}</span>
        <span class="ov-card-label">${escapeHtml(label)}</span>
        <b class="ov-card-value">${escapeHtml(fmtNum(value))}</b>
        <span class="ov-card-sub">${escapeHtml(sub)}</span>
      </div>`;
    return `<div class="ov">
      <div class="ov-head">
        <h2>${escapeHtml(t('ov.title'))}</h2>
        <button class="btn btn-icon btn-ghost" data-act="refresh" title="${escapeHtml(t('adm.refresh'))}" aria-label="${escapeHtml(t('adm.refresh'))}">${icon('reset', 18)}</button>
      </div>
      <div class="ov-cards">
        ${card('c-lessons', 'flag', t('ov.lessons'), lessons.length, t('ov.lessonsSub', { n: custom }))}
        ${card('c-attempts', 'play', t('ov.attempts'), d.attempts.total, t('ov.attemptsSub', { n: fmtNum(d.attempts.today) }))}
        ${card('c-students', 'users', t('ov.students'), d.students.total, t('ov.studentsSub', { n: fmtNum(d.students.activeWeek) }))}
      </div>
      ${this.chartHtml()}
      ${this.healthHtml()}
      <div class="ov-grid">
        <section class="ov-panel">
          <div class="ov-panel-head"><h3>${escapeHtml(t('ov.recent'))}</h3><button class="link-btn" data-tab="progress">${escapeHtml(t('ov.seeAll'))} ${icon('chevronRight', 14)}</button></div>
          ${d.recent.length ? `<ul class="ov-list">${d.recent.map((x) => {
            const li = lessonInfo(x.lesson, lang);
            return `<li>
              <span class="ov-av">${avatarSvg(x.user.avatar, 34)}</span>
              <span class="ov-main"><b>${escapeHtml(x.user.displayName)}</b><small>${escapeHtml(li.title)}</small></span>
              <span class="ov-side">${starsHtml(x.stars)}<small>${escapeHtml(x.attempts > 1 ? t('ov.nTimes', { n: x.attempts }) + ' · ' : '')}${escapeHtml(fmtDateTime(x.at))}</small></span>
            </li>`;
          }).join('')}</ul>` : `<p class="ov-empty">${escapeHtml(t('ov.noAttempts'))}</p>`}
        </section>
        <section class="ov-panel">
          <div class="ov-panel-head"><h3>${escapeHtml(t('ov.top'))}</h3></div>
          ${d.top.length ? `<ul class="ov-list">${d.top.map((x) => {
            const li = lessonInfo(x.lesson, lang);
            return `<li>
              <span class="ov-lesson-icon" style="--lv:${escapeHtml(li.color)}">${icon(li.icon, 18)}</span>
              <span class="ov-main"><b>${escapeHtml(li.title)}</b><small>${escapeHtml(t('ov.learners', { n: fmtNum(x.learners) }))}</small></span>
              <span class="ov-side"><b>${escapeHtml(t('ov.nAttempts', { n: fmtNum(x.attempts) }))}</b></span>
            </li>`;
          }).join('')}</ul>` : `<p class="ov-empty">${escapeHtml(t('ov.noAttempts'))}</p>`}
        </section>
      </div>
    </div>`;
  }

  // Góc sức khỏe (bản 2.8): tỉ lệ hoàn thành giờ nghỉ, thời gian học trung bình mỗi buổi — số liệu chung 15 ngày qua
  healthHtml() {
    const h = this.data.health;
    if (!h) return '';
    const none = escapeHtml(t('ov.noHealth'));
    const box = (cls, ic, label, value, sub) => `<div class="ov-card ${cls}"><span class="ov-card-icon">${icon(ic, 22)}</span>
        <span class="ov-card-label">${escapeHtml(label)}</span><b class="ov-card-value">${value}</b><span class="ov-card-sub">${sub}</span></div>`;
    const rate = h.breakRate === null ? '—' : escapeHtml(h.breakRate + '%');
    const rateSub = h.breaksOffered ? escapeHtml(t('ov.breakRateSub', { done: fmtNum(h.breaksDone), offered: fmtNum(h.breaksOffered) })) : none;
    const avg = h.sessions ? escapeHtml(t('ov.minutes', { n: fmtNum(Math.round(h.avgSessionSec / 60)) })) : '—';
    const avgSub = h.sessions ? escapeHtml(t('ov.avgSessionSub', { n: fmtNum(h.learners) })) : none;
    return `<section class="ov-health"><h3>${icon('heart', 18)}<span>${escapeHtml(t('ov.health'))}</span></h3>
      <div class="ov-cards ov-cards-2">${box('c-breaks', 'heart', t('ov.breakRate'), rate, rateSub)}${box('c-session', 'clock', t('ov.avgSession'), avg, avgSub)}</div>
    </section>`;
  }

  // Biểu đồ cột một chuỗi số liệu (không cần chú thích — tiêu đề đã gọi tên): cột mảnh bo 4px ở đầu, cách nhau 2px+,
  // số hiện khi rê chuột / chạm (và ở cột cao nhất, cột hôm nay); bảng số liệu ẩn cho trình đọc màn hình.
  chartHtml() {
    const days = this.data.daily;
    const max = Math.max(1, ...days.map((x) => x.attempts));
    const peak = days.reduce((b, x, i) => (x.attempts > days[b].attempts ? i : b), 0);
    const label = (date) => { const [, m, dd] = date.split('-'); return `${Number(dd)}/${Number(m)}`; };
    const bars = days.map((x, i) => {
      const h = x.attempts ? Math.max(3, Math.round((x.attempts / max) * 100)) : 0;
      const showVal = x.attempts > 0 && (i === peak || i === days.length - 1);
      const tip = t('ov.barTip', { d: label(x.date), n: fmtNum(x.attempts) });
      return `<div class="ov-col${i === days.length - 1 ? ' today' : ''}" tabindex="0" data-tip="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">
          <span class="ov-bar-wrap"><span class="ov-val${showVal ? ' on' : ''}">${escapeHtml(fmtNum(x.attempts))}</span><span class="ov-bar" style="height:${h}%"></span></span>
          <span class="ov-x">${escapeHtml(label(x.date))}</span>
        </div>`;
    }).join('');
    return `<section class="ov-panel ov-chart">
        <div class="ov-panel-head"><h3>${escapeHtml(t('ov.chart'))}</h3></div>
        <div class="ov-bars" role="img" aria-label="${escapeHtml(t('ov.chart'))}">${bars}</div>
        <table class="sr-only"><caption>${escapeHtml(t('ov.chart'))}</caption><tbody>${days.map((x) => `<tr><th>${escapeHtml(x.date)}</th><td>${x.attempts}</td></tr>`).join('')}</tbody></table>
      </section>`;
  }
}
