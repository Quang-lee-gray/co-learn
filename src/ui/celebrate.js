// Hiệu ứng chúc mừng khi hoàn thành bài: pháo giấy (nhẹ, tự tắt) + hộp thoại sao / XP / huy hiệu mới.
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml, openModal } from './dialogs.js';
import { badgeHtml } from './home.js';

const COLORS = ['#059669', '#34D399', '#F59E0B', '#FCD34D', '#06B6D4', '#7C3AED', '#A3E635', '#F472B6'];

// Trả về hàm dừng sớm (khi học sinh đóng hộp chúc mừng)
export function confetti(duration = 1700) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const parts = [];
  for (let i = 0; i < 130; i++) {
    const fromLeft = i % 2 === 0;
    parts.push({
      x: fromLeft ? W * 0.15 : W * 0.85, y: H * 0.72,
      vx: (fromLeft ? 1 : -1) * (2 + Math.random() * 7), vy: -(9 + Math.random() * 9),
      r: 4 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4,
      color: COLORS[i % COLORS.length], round: Math.random() < 0.35,
    });
  }
  const t0 = performance.now();
  let stopped = false;
  const frame = (now) => {
    if (stopped) { c.remove(); return; }
    const k = (now - t0) / duration;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.38; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.65) / 0.35);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.fillStyle = p.color;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
  return () => { stopped = true; };
}

// next: bài tiếp theo của lộ trình; nextOpen: em đã làm được bài đó chưa (thầy cô đã mở / bài trước xong);
// chained: bài mở dần theo thứ tự (xong bài này thì mở bài sau); points: điểm thi đua vừa được cộng (học sinh)
// -> Promise<'next' | 'retry' | 'stay' | 'home' | false>
export function showWin({ result, record, badges, next, nextOpen = true, chained = true, points = 0 }) {
  const lang = getLang();
  const stars = result.stars;
  const stopConfetti = confetti();
  const starRow = [1, 2, 3].map((i) => `<span class="win-star ${i <= stars ? 'on' : ''}" style="--d:${(i - 1) * 0.18}s">${icon(i <= stars ? 'starFill' : 'star', 46)}</span>`).join('');
  const xpLine = record.xpGained > 0
    ? `<div class="win-xp">${icon('sparkle', 20)}<b>${escapeHtml(t('win.xp', { xp: record.xpGained }))}</b></div>`
    : (record.before > stars ? `<div class="win-note">${escapeHtml(t('win.best', { stars: record.before }))}</div>` : '');
  const badgeLine = badges.length
    ? `<div class="win-badges"><h3>${escapeHtml(t('win.newBadge'))}</h3><div class="badge-grid small">${badges.map((b) => badgeHtml(b, Date.now(), lang)).join('')}</div></div>`
    : '';
  const canNext = !!next && nextOpen;
  const nextTitle = next ? (next.title[lang] || next.title.vi) : '';
  const pointsLine = points > 0 ? `<div class="win-points">${icon('trophy', 18)}<span>${escapeHtml(t('win.points', { n: points }))}</span></div>` : '';
  const unlock = record.firstDone && canNext && chained ? `<div class="win-note">${icon('chevronRight', 16)}${escapeHtml(t('win.unlocked', { title: nextTitle }))}</div>` : '';
  const waiting = next && !nextOpen ? `<div class="win-note win-locked">${icon('lock', 16)}${escapeHtml(t('win.nextLocked', { title: nextTitle }))}</div>` : '';
  const last = !next ? `<div class="win-note">${escapeHtml(t('win.allDone'))}</div>` : '';
  const buttons = [];
  if (stars < 3) buttons.push({ text: t('win.retry'), value: 'retry', icon: 'reset', act: 'retry' });
  else buttons.push({ text: t('win.stay'), value: 'stay', act: 'stay' });
  if (canNext) buttons.push({ text: t('win.next'), value: 'next', primary: true, icon: 'chevronRight', act: 'next' });
  else buttons.push({ text: t('win.home'), value: 'home', primary: true, icon: 'home', act: 'home' });
  return openModal({
    title: t(`win.title${stars}`),
    cls: 'win-modal',
    html: `<div class="win-stars" aria-label="${escapeHtml(t('grade.passed', { stars }))}">${starRow}</div>${xpLine}${pointsLine}${unlock}${waiting}${last}${badgeLine}`,
    buttons,
  }).then((choice) => { stopConfetti(); return choice; });
}
