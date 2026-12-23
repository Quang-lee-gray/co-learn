// Hộp thoại "Tài khoản của em": hình robot, tên đăng nhập, vai trò / level / lớp, cấp bậc + tiến độ + huy hiệu (học sinh),
// đổi mật khẩu, hiển thị (màu dễ phân biệt), đăng xuất.
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml, openModal, toast } from './dialogs.js';
import { avatarSvg, avatarWithSymbol, AVATAR_COUNT } from './avatars.js';
import { badgeHtml, starsHtml } from './home.js';
import { getTrackLessons, getChapters, getBadges, trackOfUserLevel } from '../data/lessonRegistry.js';
import { summary, rankOf } from '../lessons/progress.js';
import { PASSWORD_MIN } from '../accounts/rules.js';
import { levelChip, roleLabel } from './chips.js';

export { levelChip, roleLabel };
import { apiErrorText } from './api.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';

export function avatarPicker(selected) {
  const cur = Math.abs(Math.floor(Number(selected) || 0)) % AVATAR_COUNT;
  return `<div class="avatar-grid" role="radiogroup" aria-label="${escapeHtml(t('who.avatar'))}">${Array.from({ length: AVATAR_COUNT }, (_, i) =>
    `<button type="button" class="avatar-opt ${i === cur ? 'on' : ''}" role="radio" aria-checked="${i === cur}" data-av="${i}">${avatarSvg(i, 84)}</button>`).join('')}</div>`;
}



// on: { setAvatar(i) -> Promise<user>, changePassword(cur, next) -> Promise, setCb(on), logout(), manage() }
export function openAccountDialog({ user, progress, cb, offline, track }, on) {
  const lang = getLang();
  const student = user.role === 'student';
  let avatar = user.avatar;
  let progressHtml = '';
  if (student && progress) {
    const tr = track || trackOfUserLevel(Number(user.level));
    const lessons = getTrackLessons(tr);
    const sum = summary(progress, lessons);
    const rank = rankOf(progress.xp);
    const badges = getBadges(tr);
    const earned = badges.filter((b) => progress.badges[b.id]).length;
    const levels = getChapters(tr).map((lv, ci) => {
      const p = sum.perLevel[lv.level] || { done: 0, total: 0, stars: 0, max: 0 };
      if (!p.total) return '';
      return `<div class="me-level" style="--lv:${escapeHtml(lv.color)}"><span class="me-lv-name">${escapeHtml(t('home.level', { n: ci + 1 }))} · ${escapeHtml(pick(lv.title, lang))}</span>
        <span class="mini-bar"><i style="width:${p.total ? Math.round(p.done / p.total * 100) : 0}%"></i></span>
        <span class="me-lv-num">${p.done}/${p.total} · ${starsHtml(p.max ? Math.round(p.stars / p.max * 3) : 0, 12)}</span></div>`;
    }).join('');
    progressHtml = `<div class="hero-rank me-rank">${icon('trophy', 18)}<b>${escapeHtml(pick(rank.name, lang))}</b><span class="dot">·</span><span>${progress.xp} XP</span><span class="dot">·</span><span>${sum.stars} ${escapeHtml(t('home.statStars'))}</span></div>
      <div class="xp-bar"><i style="width:${Math.round(rank.fraction * 100)}%"></i></div>
      <h3 class="me-h3">${escapeHtml(t('me.levels'))}</h3><div class="me-levels">${levels}</div>
      <h3 class="me-h3">${escapeHtml(t('me.badges', { n: earned, total: badges.length }))}</h3>
      <div class="badge-grid small">${badges.map((b) => badgeHtml(b, progress.badges[b.id], lang)).join('')}</div>`;
  }
  const facts = [
    [t('acct.username'), `<code>${escapeHtml(user.username)}</code>`],
    [t('acct.role'), escapeHtml(roleLabel(user.role))],
  ];
  if (student) {
    facts.push([t('acct.level'), levelChip(user.level)]);
    facts.push([t('acct.class'), escapeHtml(user.className || t('acct.noClass'))]);
  } else if (user.classes && user.classes.length) {
    facts.push([t('acct.classes'), user.classes.map((c) => escapeHtml(c.name)).join(', ')]);
  }
  const min = PASSWORD_MIN[user.role] || 8;
  const html = `<div class="me-top">
      <div class="me-avatar">${avatarWithSymbol(avatar, 96)}</div>
      <div class="me-info">
        <h3 class="me-name">${escapeHtml(user.displayName)}</h3>
        <dl class="me-facts">${facts.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
      </div>
    </div>
    ${offline ? `<p class="fe-warn">${icon('cloudOff', 15)}${escapeHtml(t('acct.offlineNote'))}</p>` : ''}
    <details class="me-avatars"><summary>${escapeHtml(t('me.changeAvatar'))}</summary>${avatarPicker(avatar)}</details>
    ${progressHtml}
    <details class="me-pw"><summary>${icon('key', 16)}${escapeHtml(t('acct.changePw'))}</summary>
      <form class="me-pw-form" novalidate>
        <label class="le-row"><span>${escapeHtml(t('acct.currentPw'))}</span><input type="password" name="current" autocomplete="current-password" maxlength="128"></label>
        <label class="le-row"><span>${escapeHtml(t('acct.newPw', { n: min }))}</span><input type="password" name="next" autocomplete="new-password" maxlength="128"></label>
        <label class="le-row"><span>${escapeHtml(t('auth.passwordAgain'))}</span><input type="password" name="again" autocomplete="new-password" maxlength="128"></label>
        <p class="auth-err" role="alert" hidden></p>
        <button class="btn btn-primary btn-sm" type="submit">${escapeHtml(t('acct.savePw'))}</button>
      </form>
    </details>
    <h3 class="me-h3">${escapeHtml(t('me.display'))}</h3>
    <label class="fe-check me-cb"><input type="checkbox" data-act="cb" ${cb ? 'checked' : ''}> ${escapeHtml(t('me.cb'))}</label>
    <div class="me-actions">
      ${student ? '' : `<button class="btn btn-toggle" data-act="manage">${icon('school', 18)}<span>${escapeHtml(t('tv.title'))}</span></button>`}
      <button class="btn btn-logout" data-act="logout">${icon('logout', 18)}<span>${escapeHtml(t('acct.logout'))}</span></button>
    </div>`;
  return openModal({
    title: t(student ? 'me.title' : 'acct.titleStaff'), cls: 'modal-wide me-modal', html, buttons: [],
    onOpen: (back, close) => {
      back.querySelectorAll('.avatar-opt').forEach((b) => b.addEventListener('click', async () => {
        const i = parseInt(b.dataset.av, 10);
        if (i === avatar) return;
        try {
          await on.setAvatar(i);
          avatar = i;
          back.querySelectorAll('.avatar-opt').forEach((x) => { const sel = x === b; x.classList.toggle('on', sel); x.setAttribute('aria-checked', String(sel)); });
          back.querySelector('.me-avatar').innerHTML = avatarWithSymbol(i, 96);
        } catch (e) {
          toast(e.code === 'offline' ? t('acct.needOnline') : apiErrorText(e), 'error');
        }
      }));
      const cbBox = back.querySelector('[data-act="cb"]');
      cbBox.addEventListener('change', () => on.setCb(cbBox.checked));
      const form = back.querySelector('.me-pw-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(form);
        const err = form.querySelector('.auth-err');
        const show = (m) => { err.textContent = m; err.hidden = !m; };
        const cur = String(f.get('current') || ''), next = String(f.get('next') || ''), again = String(f.get('again') || '');
        if (!cur || !next) { show(t('auth.needAll')); return; }
        if (next.length < min) { show(t('api.err.passwordShort')); return; }
        if (next !== again) { show(t('auth.mismatch')); return; }
        show('');
        try {
          await on.changePassword(cur, next);
          form.reset();
          back.querySelector('.me-pw').open = false;
          toast(t('acct.pwChanged'), 'success');
        } catch (ex) {
          show(ex.code === 'offline' ? t('acct.needOnline') : apiErrorText(ex));
        }
      });
      back.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b || b.dataset.act === 'cb') return;
        if (b.dataset.act === 'logout') { close(false); on.logout(); }
        else if (b.dataset.act === 'manage') { close(false); on.manage(); }
      });
    },
  });
}
