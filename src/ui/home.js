// Trang chủ: lời chào + cấp bậc + XP, nút Học tiếp / Sân tự do (sân khấu tự do ở Level 2) / Dự án của em,
// lộ trình riêng của level đang học (các chương, sao, khóa, bài nên học tiếp) và bảng huy hiệu của level đó.
// Giáo viên / admin có thêm nút chọn level để xem thử giao diện của học sinh từng level.
// Học sinh: chỉ làm được bài thầy cô đã mở cho lớp (unlock.unlocked) hoặc mọi bài khi lớp được "mở hết bài";
// nút Bảng xếp hạng và dòng "thi đua tháng này" (main.js điền vào ô data-slot="month").
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml } from './dialogs.js';
import { avatarSvg, avatarWithSymbol } from './avatars.js';
import { getTrackLessons, getChapters, getBadges, levelOfTrack, TRACKS } from '../data/lessonRegistry.js';
import { LEVEL_INFO, levelLabel } from '../accounts/rules.js';
import { isUnlocked, isDone, starsOf, summary, rankOf, nextLessonId, wornTitle } from '../lessons/progress.js';
import { levelChip, roleChip } from './chips.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';

export function starsHtml(n, size = 16) {
  return [1, 2, 3].map((i) => `<span class="star ${i <= n ? 'on' : ''}">${icon(i <= n ? 'starFill' : 'star', size)}</span>`).join('');
}

export function badgeHtml(b, earnedAt, lang, worn = false) {
  const on = !!earnedAt;
  const desc = pick(b.desc, lang);
  // huy hiệu đã đạt: bấm để đeo làm danh hiệu cạnh tên
  const tag = on ? 'button' : 'div';
  return `<${tag} class="badge ${on ? 'on' : 'off'} ${worn ? 'worn' : ''}" style="--bc:${escapeHtml(b.color || '#868E96')}" title="${escapeHtml(on ? t('title.wearTip', { name: pick(b.name, lang) }) : desc)}"${on ? ` data-act="wear" data-id="${escapeHtml(b.id)}" aria-pressed="${worn}"` : ''}>
    <span class="badge-medal">${icon(on ? b.icon : 'lock', 24)}</span>
    <span class="badge-name">${escapeHtml(pick(b.name, lang))}</span>
    <span class="badge-desc">${escapeHtml(desc)}</span>
    ${worn ? `<span class="badge-worn">${escapeHtml(t('title.worn'))}</span>` : ''}
  </${tag}>`;
}

// Danh hiệu cạnh tên (bản 2.21.0-beta.16): dải băng phát sáng của huy hiệu đang đeo + hàng huy hiệu nhỏ đã đạt
export function titleHtml(progress, badges, lang, track) {
  const worn = wornTitle(progress, badges, track);
  if (!worn) return '';
  const have = badges.filter((b) => progress.badges[b.id]).sort((a, b) => progress.badges[b.id] - progress.badges[a.id]);
  const MAX = 10;
  // huy hiệu thứ 11 trở đi ẩn sẵn; nút "+N" mở ra / thu gọn
  const medals = have.map((b, i) => `<button class="title-medal ${b.id === worn.id ? 'on' : ''} ${i >= MAX ? 'extra' : ''}" style="--bc:${escapeHtml(b.color || '#868E96')}" data-act="wear" data-id="${escapeHtml(b.id)}" title="${escapeHtml(t('title.wearTip', { name: pick(b.name, lang) }))}" aria-label="${escapeHtml(t('title.wearTip', { name: pick(b.name, lang) }))}" aria-pressed="${b.id === worn.id}">${icon(b.icon, 15)}</button>`).join('');
  const more = have.length > MAX ? `<button class="title-more" data-act="titlesMore" aria-expanded="false" data-more="+${have.length - MAX}" data-less="${escapeHtml(t('title.less'))}" title="${escapeHtml(t('title.more'))}">+${have.length - MAX}</button>` : '';
  return `<div class="hero-titles">
    <span class="title-ribbon" style="--bc:${escapeHtml(worn.color || '#868E96')}" title="${escapeHtml(pick(worn.desc, lang))}"><span class="title-ribbon-medal">${icon(worn.icon, 16)}</span><span class="title-ribbon-text">${escapeHtml(pick(worn.name, lang))}</span></span>
    <span class="title-medals" role="group" aria-label="${escapeHtml(t('title.medals'))}">${medals}${more}</span>
  </div>`;
}

// nút chọn level (chỉ giáo viên / admin): xem lộ trình và giao diện như học sinh của level đó
function trackSwitch(track) {
  return `<div class="track-switch" role="group" aria-label="${escapeHtml(t('home.trackSwitch'))}"><span class="track-switch-label">${escapeHtml(t('home.trackSwitch'))}</span>${TRACKS.map((tr) => {
    const n = levelOfTrack(tr);
    const info = LEVEL_INFO[n];
    const on = tr === track;
    return `<button class="track-opt ${on ? 'on' : ''}" data-act="track" data-track="${tr}" aria-pressed="${on}" style="--lv:${info.color}">${icon(info.icon, 18)}<span>${escapeHtml(levelLabel(n))}</span></button>`;
  }).join('')}</div>`;
}

export function renderHome(root, { profile, user, progress, unlock = {}, track = 'robotics', staff = false }, on) {
  const lang = getLang();
  const lessons = getTrackLessons(track);
  const levels = getChapters(track);
  const badges = getBadges(track);
  const levelNo = levelOfTrack(track);
  const info = LEVEL_INFO[levelNo];
  const scratch = track === 'scratch';
  const opts = unlock;
  // bài do thầy cô mở cho lớp (không mở dần theo thứ tự)
  const teacherLocks = !!opts.unlocked && !opts.unlockAll;
  const student = !!user && user.role === 'student';
  const sum = summary(progress, lessons);
  const rank = rankOf(progress.xp);
  const nextId = nextLessonId(progress, lessons, opts);
  const next = lessons.find((l) => l.id === nextId);
  const earned = badges.filter((b) => progress.badges[b.id]).length;
  const started = sum.done > 0 || Object.keys(progress.lessons).length > 0;
  const rankLine = rank.next !== null
    ? t('home.rankNext', { n: rank.next - progress.xp, rank: pick(rank.nextName, lang) })
    : t('home.rankMax');

  const levelHtml = levels.map((lv, ci) => {
    const ls = lessons.filter((l) => l.level === lv.level);
    if (!ls.length) return '';
    const p = sum.perLevel[lv.level] || { done: 0, total: ls.length, stars: 0, max: ls.length * 3 };
    const nodes = ls.map((l, i) => {
      const open = isUnlocked(progress, lessons, l.id, opts);
      const done = isDone(progress, l.id);
      const cls = l.id === nextId && open ? 'current' : !open ? 'locked' : done ? 'done' : 'open';
      const s = starsOf(progress, l.id);
      return `<button class="lesson-node ${cls}" data-act="lesson" data-id="${escapeHtml(l.id)}" ${open ? '' : 'aria-disabled="true"'} title="${escapeHtml(open ? pick(l.goal, lang) : t(teacherLocks ? 'home.lockedTeacher' : 'home.locked'))}">
        <span class="ln-num">${open ? i + 1 : icon('lock', 16)}</span>
        <span class="ln-body"><span class="ln-title">${escapeHtml(pick(l.title, lang))}</span>
        <span class="ln-stars">${open || s > 0 ? starsHtml(s, 14) : ''}${cls === 'current' ? `<span class="ln-new">${escapeHtml(t(started ? 'home.next' : 'home.new'))}</span>` : ''}</span></span>
      </button>`;
    }).join('');
    return `<section class="level-block" style="--lv:${escapeHtml(lv.color)}">
      <div class="level-head">
        <span class="level-badge">${icon(lv.icon, 22)}</span>
        <div class="level-text"><h3>${escapeHtml(t('home.level', { n: ci + 1 }))} · ${escapeHtml(pick(lv.title, lang))}</h3><p>${escapeHtml(pick(lv.desc, lang))}</p></div>
        <div class="level-meta"><span>${escapeHtml(t('home.levelProgress', { done: p.done, total: p.total, stars: p.stars, max: p.max }))}</span>
          <span class="mini-bar"><i style="width:${p.total ? Math.round(p.done / p.total * 100) : 0}%"></i></span></div>
      </div>
      <div class="level-lessons">${nodes}</div>
    </section>`;
  }).join('');

  const noneOpen = teacherLocks && !lessons.some((l) => isUnlocked(progress, lessons, l.id, opts));
  const notice = noneOpen ? `<div class="home-notice" role="status">${icon('lock', 20)}<span>${escapeHtml(t(user && user.className ? 'home.noneOpen' : 'home.noneOpenNoClass'))}</span></div>` : '';

  root.innerHTML = `<div class="home-inner">
    <section class="home-hero">
      <button class="hero-avatar" data-act="profile" title="${escapeHtml(t('profile.button'))}">${avatarWithSymbol(profile.avatar, 88)}</button>
      <div class="hero-info">
        <h1>${escapeHtml(t('home.hello', { name: profile.name }))}</h1>
        ${titleHtml(progress, badges, lang, track)}
        <div class="hero-rank">${icon('trophy', 18)}<b>${escapeHtml(pick(rank.name, lang))}</b><span class="dot">·</span><span>${progress.xp} XP</span></div>
        <div class="xp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(rank.fraction * 100)}"><i style="width:${Math.round(rank.fraction * 100)}%"></i></div>
        <div class="hero-sub">${escapeHtml(rankLine)}</div>
        ${student ? '<div class="hero-month" data-slot="month" hidden></div>' : ''}
        <div class="hero-account">${user && user.role === 'student' ? `${levelChip(user.level)}${user.className ? `<span class="hero-class">${icon('school', 16)}${escapeHtml(user.className)}</span>` : ''}` : (user ? `${roleChip(user.role)}${levelChip(levelNo)}<span class="hero-class">${escapeHtml(t('home.staffPreview'))}</span>` : '')}</div>
      </div>
      <div class="hero-stats">
        <div class="stat">${icon('starFill', 22)}<b>${sum.stars}</b><span>${escapeHtml(t('home.statStars'))}</span></div>
        <div class="stat">${icon('sparkle', 22)}<b>${earned}</b><span>${escapeHtml(t('home.statBadges'))}</span></div>
        <div class="stat">${icon('check', 22)}<b>${sum.done}/${sum.total}</b><span>${escapeHtml(t('home.statLessons'))}</span></div>
      </div>
      <div class="hero-actions">
        ${next ? `<button class="btn btn-run btn-lg hero-go" data-act="lesson" data-id="${escapeHtml(next.id)}">${icon('play', 22)}<span class="go-text"><b>${escapeHtml(t(started ? 'home.continue' : 'home.start'))}</b><small>${escapeHtml(pick(next.title, lang))}</small></span></button>` : ''}
        <button class="btn btn-lg" data-act="free">${icon(scratch ? 'sparkle' : (track === 'python' ? 'python' : 'puzzle'), 20)}<span>${escapeHtml(t(scratch ? 'home.freeStage' : (track === 'python' ? 'home.freePython' : 'home.freePlay')))}</span></button>
        <button class="btn btn-lg" data-act="projects">${icon('folder', 20)}<span>${escapeHtml(t('home.projects'))}</span></button>
        ${user && user.role === 'student' && user.arenaOn === false ? '' : `<button class="btn btn-lg hero-arena" data-act="arena" data-chapter="${next ? next.level : ''}">${icon('trophy', 20)}<span>${escapeHtml(t('home.arena'))}</span></button>`}
        ${track === 'robotics' ? `<button class="btn btn-lg hero-build" data-act="build">${icon('gear', 20)}<span>${escapeHtml(t('home.build'))}</span></button>` : ''}
        ${track === 'robotics' ? `<button class="btn btn-lg hero-rush" data-act="rush">${icon('bug', 20)}<span>${escapeHtml(t('home.rush'))}</span></button>
        <button class="btn btn-lg hero-notebook" data-act="notebook">${icon('book', 20)}<span>${escapeHtml(t('home.notebook'))}</span></button>` : ''}
        <button class="btn btn-lg hero-english" data-act="english">${icon('globe', 20)}<span>${escapeHtml(t('home.english'))}</span></button>
        <button class="btn btn-lg hero-lb" data-act="leaderboard">${icon('trophy', 20)}<span>${escapeHtml(t('home.leaderboard'))}</span></button>
      </div>
    </section>
    <section class="home-health" data-slot="health" hidden></section>
    ${staff ? trackSwitch(track) : ''}
    <h2 class="home-h2 home-track" style="--lv:${info.color}">${icon(info.icon, 22)}<span>${escapeHtml(t('home.pathOf', { level: levelLabel(levelNo) }))}</span></h2>
    <p class="home-track-desc">${escapeHtml(t('home.trackDesc.' + track))}</p>
    ${notice}
    ${levelHtml}
    <h2 class="home-h2">${icon('sparkle', 22)}<span>${escapeHtml(t('home.badges'))}</span><small>${earned}/${badges.length}</small></h2>
    <div class="badge-grid">${badges.map((b) => badgeHtml(b, progress.badges[b.id], lang, !!(wornTitle(progress, badges, track) && wornTitle(progress, badges, track).id === b.id))).join('')}</div>
    <footer class="home-foot">
      ${user && user.role !== 'student' ? `<button class="link-btn" data-act="manage">${icon('school', 15)}${escapeHtml(t('tv.title'))}</button>` : ''}
      <span>${escapeHtml(t('home.about'))}</span>
    </footer>
  </div>`;

  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || !root.contains(b)) return;
    const act = b.dataset.act;
    if (act === 'track') { if (on.track) on.track(b.dataset.track); return; }
    if (act === 'wear') { if (on.wear) on.wear(b.dataset.id); return; }
    if (act === 'titlesMore') {
      const box = b.closest('.title-medals');
      const open = !box.classList.contains('open');
      box.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? b.dataset.less : b.dataset.more;
      return;
    }
    if (act === 'lesson') {
      if (b.getAttribute('aria-disabled') === 'true') on.locked && on.locked(b.dataset.id);
      else on.lesson && on.lesson(b.dataset.id);
    } else if (act === 'arena') { if (on.arena) on.arena(Number(b.dataset.chapter) || undefined); } else if (on[act]) on[act]();
  };
}
