// Bảng xếp hạng thi đua theo tháng (số liệu do máy chủ tính): cả trung tâm / cùng level / lớp.
// Điểm: mỗi sao mới +10, mỗi huy hiệu mới +20, tính trong tháng theo giờ Việt Nam. Mọi tài khoản đều xem được;
// giáo viên / admin chọn level hoặc lớp bất kỳ để xem.
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml, openModal } from './dialogs.js';
import { avatarSvg } from './avatars.js';
import { apiGet, apiErrorText } from './api.js';
import { levelChip } from './chips.js';
import { levelLabel } from '../accounts/rules.js';

export async function fetchLeaderboard(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  const q = qs.toString();
  return apiGet('leaderboard' + (q ? '?' + q : ''), { timeout: 10000 });
}

// 'YYYY-MM' -> "Tháng 11/2026"
export function monthLabel(month) {
  const [y, m] = String(month).split('-');
  return t('lb.monthLabel', { m: Number(m), y });
}

// tên tháng ngắn cho dòng "thi đua tháng …" ở trang chủ: tiếng Việt là số tháng, tiếng Anh là tên tháng
export function monthShort(month) {
  const [y, m] = String(month).split('-').map(Number);
  if (getLang() === 'vi') return String(m);
  try { return new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 15))); } catch (_) { return String(m); }
}

function podiumHtml(rows) {
  // thứ tự hiển thị: hạng 2 - hạng 1 - hạng 3
  const order = [rows[1], rows[0], rows[2]].filter(Boolean);
  return `<ol class="lb-podium">${order.map((r) => `<li class="lb-pod r${r.rank} ${r.me ? 'me' : ''}">
      <span class="lb-pod-avatar">${avatarSvg(r.avatar, r.rank === 1 ? 64 : 52)}<span class="lb-medal">${r.rank}</span></span>
      <span class="lb-pod-name">${escapeHtml(r.name)}${r.me ? ` <em>(${escapeHtml(t('lb.you'))})</em>` : ''}</span>
      <span class="lb-pod-class">${escapeHtml(r.className || levelLabel(r.level))}</span>
      <b class="lb-pod-pts">${escapeHtml(t('lb.points', { n: r.points }))}</b>
      <span class="lb-pod-bar"></span>
    </li>`).join('')}</ol>`;
}

function rowHtml(r) {
  return `<li class="lb-row ${r.me ? 'me' : ''}">
      <span class="lb-rank">${r.rank}</span>
      <span class="lb-avatar">${avatarSvg(r.avatar, 34)}</span>
      <span class="lb-who"><b>${escapeHtml(r.name)}${r.me ? ` <em>(${escapeHtml(t('lb.you'))})</em>` : ''}</b><small>${escapeHtml(r.className || '')}${r.level ? ` ${levelChip(r.level, true)}` : ''}</small></span>
      <span class="lb-stats">${escapeHtml(t('lb.stats', { stars: r.stars, badges: r.badges }))}</span>
      <b class="lb-pts">${escapeHtml(t('lb.points', { n: r.points }))}</b>
    </li>`;
}

// user: tài khoản đang đăng nhập (học sinh: level + lớp của em; giáo viên / admin: chọn level / lớp)
export function openLeaderboard({ user }) {
  const staff = user.role !== 'student';
  const st = {
    scope: 'center',
    month: '',
    level: staff ? 1 : Number(user.level) || 1,
    classId: null,
    classes: null,      // danh sách lớp (giáo viên / admin), tải khi chọn "Theo lớp"
    data: null,
    error: null,
    loading: true,
  };
  let seq = 0;
  return openModal({
    title: t('lb.title'),
    cls: 'lb-modal',
    html: '<div class="lb"></div>',
    buttons: [{ text: t('help.close'), value: true, primary: true }],
    onOpen: (back) => {
      const root = back.querySelector('.lb');

      const load = async () => {
        const my = ++seq;
        st.loading = true;
        render();
        try {
          if (staff && st.scope === 'class' && !st.classes) {
            st.classes = (await apiGet('classes')).classes || [];
            if (!st.classId && st.classes.length) st.classId = st.classes[0].id;
          }
          const params = { scope: st.scope, month: st.month || undefined };
          if (staff && st.scope === 'level') params.level = st.level;
          if (staff && st.scope === 'class') params.classId = st.classId;
          const data = staff && st.scope === 'class' && !st.classId ? null : await fetchLeaderboard(params);
          if (my !== seq) return;
          st.data = data;
          if (data) st.month = data.month;
          st.error = null;
        } catch (e) {
          if (my !== seq) return;
          st.error = e;
          st.data = null;
        }
        st.loading = false;
        render();
      };

      const scopeTabs = () => ['center', 'level', 'class'].map((s) => {
        const label = s === 'class' && staff ? t('lb.scope.classStaff') : (s === 'level' && !staff ? levelLabel(st.level) : t('lb.scope.' + s));
        return `<button role="tab" class="lb-tab" data-scope="${s}" aria-selected="${st.scope === s}">${escapeHtml(label)}</button>`;
      }).join('');

      const pickers = () => {
        if (!staff) return '';
        if (st.scope === 'level') {
          return `<label class="lb-pick">${escapeHtml(t('lb.pickLevel'))}<select data-pick="level">${[1, 2, 3].map((n) => `<option value="${n}" ${st.level === n ? 'selected' : ''}>${escapeHtml(levelLabel(n))}</option>`).join('')}</select></label>`;
        }
        if (st.scope === 'class' && st.classes && st.classes.length) {
          return `<label class="lb-pick">${escapeHtml(t('lb.pickClass'))}<select data-pick="class">${st.classes.map((c) => `<option value="${c.id}" ${st.classId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select></label>`;
        }
        return '';
      };

      const monthNav = () => {
        const d = st.data;
        const months = d ? d.months : [];
        const i = months.indexOf(st.month);
        const older = i >= 0 && i + 1 < months.length ? months[i + 1] : '';
        const newer = i > 0 ? months[i - 1] : '';
        const label = st.month ? monthLabel(st.month) + (d && st.month === d.current ? ` (${t('lb.thisMonth')})` : '') : '';
        return `<div class="lb-month">
            <button class="btn btn-icon btn-ghost" data-month="${older}" ${older ? '' : 'disabled'} aria-label="${escapeHtml(t('lb.prev'))}" title="${escapeHtml(t('lb.prev'))}">${icon('chevronLeft', 18)}</button>
            <b class="lb-month-label">${escapeHtml(label)}</b>
            <button class="btn btn-icon btn-ghost" data-month="${newer}" ${newer ? '' : 'disabled'} aria-label="${escapeHtml(t('lb.next'))}" title="${escapeHtml(t('lb.next'))}">${icon('chevronRight', 18)}</button>
          </div>`;
      };

      const bodyHtml = () => {
        if (st.loading && !st.data) return `<p class="lb-loading">${icon('reset', 18)}${escapeHtml(t('adm.loading'))}</p>`;
        if (st.error) return `<p class="lb-empty">${icon('cloudOff', 26)}<span>${escapeHtml(st.error.code === 'offline' ? t('lb.offline') : apiErrorText(st.error))}</span></p>`;
        const d = st.data;
        if (!d && staff && st.scope === 'class' && st.classes && !st.classes.length) return `<p class="lb-empty">${icon('school', 26)}<span>${escapeHtml(t('lb.noClasses'))}</span></p>`;
        if (!d) return '';
        if (d.noClass) return `<p class="lb-empty">${icon('school', 26)}<span>${escapeHtml(t('lb.noClass'))}</span></p>`;
        const past = d.month !== d.current;
        let me = '';
        if (d.me) {
          if (d.me.rank) me = `<p class="lb-me">${icon('trophy', 18)}<span>${escapeHtml(t('lb.meRank', { rank: d.me.rank, points: d.me.points }))}</span></p>`;
          else if (!past) me = `<p class="lb-me none">${icon('sparkle', 18)}<span>${escapeHtml(t('lb.meNone'))}</span></p>`;
        }
        if (!d.rows.length) return `${me}<p class="lb-empty">${icon('trophy', 26)}<span>${escapeHtml(t(past ? 'lb.emptyPast' : 'lb.empty'))}</span></p>`;
        const rest = d.rows.slice(3);
        return `${me}${podiumHtml(d.rows)}${rest.length ? `<ol class="lb-list" start="4">${rest.map(rowHtml).join('')}</ol>` : ''}
          ${d.total > d.rows.length ? `<p class="lb-more">${escapeHtml(t('lb.more', { shown: d.rows.length, total: d.total }))}</p>` : ''}`;
      };

      const render = () => {
        const how = root.querySelector('.lb-how');
        const howOpen = how ? how.open : false;
        root.innerHTML = `<div class="lb-top">
            <div class="lb-tabs" role="tablist" aria-label="${escapeHtml(t('lb.title'))}">${scopeTabs()}</div>
            ${pickers()}
          </div>
          ${monthNav()}
          <div class="lb-body ${st.loading ? 'busy' : ''}" aria-live="polite">${bodyHtml()}</div>
          <details class="lb-how" ${howOpen ? 'open' : ''}><summary>${icon('help', 16)}${escapeHtml(t('lb.how'))}</summary>
            <ul>${[1, 2, 3, 4, 5].map((i) => `<li>${escapeHtml(t('lb.how' + i))}</li>`).join('')}</ul></details>`;
      };

      root.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-scope]');
        if (tab && tab.dataset.scope !== st.scope) { st.scope = tab.dataset.scope; load(); return; }
        const mb = e.target.closest('[data-month]');
        if (mb && mb.dataset.month && !mb.disabled) { st.month = mb.dataset.month; load(); }
      });
      root.addEventListener('change', (e) => {
        const pick = e.target.dataset && e.target.dataset.pick;
        if (pick === 'level') { st.level = Number(e.target.value); load(); }
        else if (pick === 'class') { st.classId = Number(e.target.value); load(); }
      });
      load();
    },
  });
}
