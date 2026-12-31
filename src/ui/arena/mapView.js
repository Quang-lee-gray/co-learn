// Đấu trường Code (bản 2.21.0-beta.24): màn bản đồ ải. Mỗi chương là một đấu trường 10 ải trên con đường uốn khúc;
// ải đã qua hiện sao, ải kế tiếp nhấp nháy, ải chưa mở có ổ khoá; ải 5 (trùm nhỏ) và 10 (trùm lớn) to hơn.
// Dữ liệu lấy từ mapState (src/arena/map.js) — ở đây chỉ vẽ và nhận bấm.
// Màn rộng: đường ngang lượn sóng; màn hẹp (≤ 700 px): đường dọc (CSS chọn toạ độ --x/--y hay --vx/--vy).
import { t, onLangChange } from '../i18n.js';
import { escapeHtml } from '../dialogs.js';
import { icon } from '../icons.js';
import { STAGES } from '../../arena/map.js';

// toạ độ (phần trăm) của 10 ô trên đường ngang và đường dọc
const WIDE = Array.from({ length: STAGES }, (_, i) => ({ x: 7 + i * (86 / (STAGES - 1)), y: 50 - Math.sin(i * 1.05) * 30 }));
const TALL = Array.from({ length: STAGES }, (_, i) => ({ x: 50 + Math.sin(i * 1.05) * 30, y: 5 + i * (90 / (STAGES - 1)) }));
const pathD = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');

export class ArenaMapView {
  // opts: { onPlay(chapter, stage), onHome(), onDeck() (màn Bộ bài, đợt 4) }
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.arenas = [];
    this.chapter = null;
    this.offLang = null;
    root.addEventListener('click', (e) => this.onClick(e));
  }

  // arenas: kết quả mapState; focusChapter: đấu trường chọn sẵn (thường là chương của bài đang học);
  // justOpened: { chapter, stage } — ải vừa mở sau trận thắng: đường sáng dần tới ải đó, ổ khoá vỡ (chạy một lần)
  show(arenas, { focusChapter, justOpened = null } = {}) {
    this.arenas = arenas;
    clearTimeout(this.celebT);
    this.just = justOpened;
    if (justOpened) focusChapter = justOpened.chapter;
    const has = (c) => arenas.some((a) => a.chapter === c);
    if (has(focusChapter)) this.chapter = focusChapter;
    else if (!has(this.chapter)) {
      // chưa chọn: đấu trường có ải kế tiếp, không có thì đấu trường đầu
      const withNext = arenas.find((a) => a.stages.some((s) => s.next));
      this.chapter = (withNext || arenas[0] || {}).chapter;
    }
    if (!this.offLang) this.offLang = onLangChange(() => this.render());
    this.root.hidden = false;
    this.render();
    if (this.just) this.celebT = setTimeout(() => this.endCelebration(), 1400);
  }

  endCelebration() {
    this.just = null;
    this.root.querySelectorAll('.am-stage.just-opened').forEach((el) => el.classList.remove('just-opened'));
    this.root.querySelectorAll('.am-lockbreak, .am-road-lit').forEach((el) => el.remove());
  }

  hide() {
    this.root.hidden = true;
    clearTimeout(this.celebT);
    this.just = null;
    if (this.offLang) { this.offLang(); this.offLang = null; }
  }

  current() { return this.arenas.find((a) => a.chapter === this.chapter) || null; }

  render() {
    const a = this.current();
    if (!a) { this.root.innerHTML = ''; return; }
    const lockText = (x) => (x.lock === 'prev' ? t('arena.lockPrev') : x.lock === 'lesson' ? t('arena.lockLesson') : '');
    const tabs = this.arenas.map((x) => `<button class="am-arena${x.chapter === a.chapter ? ' on' : ''}${x.open ? '' : ' locked'}" data-am-chapter="${x.chapter}" aria-pressed="${x.chapter === a.chapter}">
        <b>${escapeHtml(t('arena.chapter.' + x.chapter))}</b>
        <span class="am-arena-stars">${x.open ? `${icon('starFill', 14)}${x.stars}/${STAGES * 3}` : `${icon('lock', 14)}${escapeHtml(lockText(x))}`}</span>
      </button>`).join('');
    const just = this.just && this.just.chapter === a.chapter ? this.just.stage : 0;
    const shards = [[-14, -18, -40], [16, -14, 35], [-16, 12, -25], [14, 16, 50]];
    const lockBreak = `<span class="am-lockbreak" aria-hidden="true">${shards.map(([x, y, r]) => `<i style="--dx:${x}px;--dy:${y}px;--r:${r}deg">${icon('lock', 12)}</i>`).join('')}</span>`;
    const lit = just > 1 ? [WIDE, TALL].map((pts, k) => `<svg class="am-road-lit ${k ? 'tall' : 'wide'}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${pathD([pts[just - 2], pts[just - 1]])}"/></svg>`).join('') : '';
    const nodes = a.stages.map((s, i) => {
      const w = WIDE[i], v = TALL[i];
      const stars = [0, 1, 2].map((k) => `<i class="${k < s.stars ? 'on' : ''}">${icon(k < s.stars ? 'starFill' : 'star', 12)}</i>`).join('');
      const label = s.open ? t('arena.stageLabel', { n: s.stage, s: s.stars }) + (s.kind === 'normal' ? '' : ' · ' + t('arena.kind.' + s.kind)) : t('arena.stageLocked', { n: s.stage });
      return `<button class="am-stage ${s.kind}${s.open ? '' : ' locked'}${s.next ? ' next' : ''}${s.stars ? ' done' : ''}${s.stage === just ? ' just-opened' : ''}" data-stage="${s.stage}" style="--x:${w.x}%;--y:${w.y}%;--vx:${v.x}%;--vy:${v.y}%" ${s.open ? '' : 'disabled'} aria-label="${escapeHtml(label)}">
          ${s.kind === 'normal' ? '' : `<span class="am-boss" aria-hidden="true">${icon('bug', s.kind === 'boss' ? 22 : 18)}</span>`}
          <b>${s.open ? s.stage : icon('lock', 18)}</b>
          <span class="am-stars" aria-hidden="true">${stars}</span>
          ${s.stage === just ? lockBreak : ''}
        </button>`;
    }).join('');
    this.root.innerHTML = `<div class="am">
      <header class="am-top">
        <button class="btn am-home" data-am="home">${icon('chevronLeft', 18)}<span>${escapeHtml(t('arena.home'))}</span></button>
        <div class="am-title"><b>${escapeHtml(t('arena.title'))}</b><small>${escapeHtml(t('arena.mapHint'))}</small></div>
        ${this.opts.onDeck ? `<button class="btn am-deck" data-am="deck">${icon('box', 18)}<span>${escapeHtml(t('arena.deck.title'))}</span></button>` : ''}
      </header>
      <nav class="am-arenas" aria-label="${escapeHtml(t('arena.title'))}">${tabs}</nav>
      ${a.open ? '' : `<p class="am-lockmsg">${icon('lock', 18)}<span>${escapeHtml(lockText(a))}</span></p>`}
      <section class="am-path${a.open ? '' : ' locked'}">
        <svg class="am-road wide" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${pathD(WIDE)}"/></svg>
        <svg class="am-road tall" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${pathD(TALL)}"/></svg>
        ${lit}
        ${nodes}
      </section>
    </div>`;
  }

  onClick(e) {
    const home = e.target.closest('[data-am="home"]');
    if (home) { this.opts.onHome(); return; }
    if (e.target.closest('[data-am="deck"]')) { this.opts.onDeck(); return; }
    const tab = e.target.closest('[data-am-chapter]');
    if (tab) { this.chapter = Number(tab.dataset.amChapter); this.render(); return; }
    const st = e.target.closest('.am-stage');
    if (st && !st.disabled) this.opts.onPlay(this.chapter, Number(st.dataset.stage));
  }

  dispose() { this.hide(); this.root.innerHTML = ''; }
}
