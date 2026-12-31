// Đấu trường Code (bản 2.21.0-beta.22): màn trận đấu — đầu trang (đồng hồ, vương miện), sân 3D (gói view3d.js, nạp khi cần),
// hàng thẻ + thanh năng lượng, ô câu hỏi nhanh. Luật trận ở src/arena/ (hàm thuần); ở đây chỉ chạy vòng lặp khung hình,
// nhận thao tác (bấm / kéo thẻ, trả lời), tạm dừng (tab ẩn, lời nhắc nghỉ, nút II) và hiện kết quả.
import { t, getLang, onLangChange } from '../i18n.js';
import { escapeHtml } from '../dialogs.js';
import { icon } from '../icons.js';
import { QuestionView } from './questionView.js';
import { QUESTION_CHAPTERS } from '../../arena/questions/index.js';
import { gfxOpts, reportSlow, onGfxChange } from '../perf.js';
import { UNITS } from '../../arena/units.js';
import { createBattle, stepBattle, deploy, addEnergy, endState, drainEvents, advanceClock, STEP, MAX_ENERGY } from '../../arena/battle.js';
import { createQuiz, diffForStage } from '../../arena/quiz.js';
import { stageKind } from '../../arena/map.js';
import { CARD_ART } from './cardArt.js';
import { ChestView } from './chestView.js';
import { planSfx, createArenaSfx } from './arenaSfx.js';
import { rankOf } from '../../lessons/progress.js';

// chương có câu hỏi của từng môn (Robotics 1–4, Scratch 21–23, Python 31–35)
const TRACK_RANGE = { robotics: [1, 19], scratch: [21, 29], python: [31, 39] };
export const chaptersOf = (track) => { const [a, b] = TRACK_RANGE[track] || TRACK_RANGE.python; return QUESTION_CHAPTERS.filter((c) => c >= a && c <= b); };

// trình tự thắng (ms): quay chậm đòn cuối → thẻ kết quả + pháo giấy → từng sao → thanh XP → rương
export const WIN_SEQ = { slowmo: 1200, firstStar: 200, starGap: 350, xp: 800, chest: 250 };
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const pick = (o) => (o && (o[getLang()] || o.vi)) || '';
const LETTERS = ['A', 'B', 'C', 'D'];

const fmtTime = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

export class ArenaView {
  // opts: { onHome(), onMap() (về bản đồ ải), onFinish({ chapter, stage, result, stars }) -> { next, needLesson } (gọi đúng một lần
  //         khi trận kết thúc), load3D() -> Promise<{ArenaView3D}>, webgl: bool, isHealthOpen(): bool,
  //         battleSetup() -> { deck, levels } (bộ bài + cấp thẻ của em, đọc lại mỗi trận),
  //         env: { goPython(state) } (đổi khối GO sang Python cho câu hỏi Robotics), theme(), look() (màu khối),
  //         sound: { on(): bool, toggle(): bool } (nút âm thanh chung của app) }
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.view = null;
    this.raf = 0;
    this.running = false;
    this.sel = null;
    this.userPaused = false;
    this.offs = [];
    this.seqT = [];
    this.sfx = createArenaSfx({ enabled: () => this.soundOn(), active: () => this.running && !this.paused() });
  }

  soundOn() { return !!(this.opts.sound && this.opts.sound.on()); }

  open({ track = 'python', chapter = 31, stage = 1, seed = (Date.now() % 100000) + 1 } = {}) {
    this.leave();
    this.cfg = { track, chapter, stage, seed };
    const setup = (this.opts.battleSetup && this.opts.battleSetup()) || {};
    this.levels = setup.levels || {};
    this.b = createBattle({ seed, stage, ...(setup.deck ? { deck: setup.deck } : {}), levels: this.levels });
    if (this.chestView) { this.chestView.dispose(); this.chestView = null; }
    this.quiz = this.makeQuiz(chapter, seed);
    this.acc = 0;
    this.last = 0;
    this.sel = null;
    this.userPaused = false;
    this.lastTimedOut = 0;
    this.flash = null;
    this.gaps = [];
    this.lastSlow = 0;
    this.resultShown = false;
    this.finish = null;
    this.seq = null;
    this.renders = 0;
    this.renderTimes = [];
    this.needRender = true;
    this.sfxLast = {};
    this.renderShell();
    if (stageKind(stage) !== 'normal') this.banner(t('arena.bossStage'));
    this.running = true;
    this.offs.push(onLangChange(() => { this.renderText(); this.needRender = true; }));
    this.offs.push(onGfxChange(() => this.rebuild3D()));
    const onKey = (e) => this.onKey(e);
    document.addEventListener('keydown', onKey);
    this.offs.push(() => document.removeEventListener('keydown', onKey));
    const onUp = (e) => this.onPointerUp(e);
    document.addEventListener('pointerup', onUp);
    this.offs.push(() => document.removeEventListener('pointerup', onUp));
    const onResize = () => { if (this.view) this.view.resize(); this.needRender = true; };
    window.addEventListener('resize', onResize);
    this.offs.push(() => window.removeEventListener('resize', onResize));
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(onResize);
      ro.observe(this.$('.ar-stage'));
      this.offs.push(() => ro.disconnect());
    }
    this.start3D();
  }

  $(sel) { return this.root.querySelector(sel); }

  makeQuiz(chapter, seed) {
    return createQuiz({ seed: seed + 7, diff: diffForStage(this.cfg.stage), chapter, env: this.opts.env || {}, now: this.b ? this.b.time : 0 });
  }

  renderShell() {
    this.root.innerHTML = `
      <div class="ar">
        <header class="ar-top">
          <button class="btn ar-home" data-ar="${this.opts.onMap ? 'map' : 'home'}">${icon('chevronLeft', 18)}<span data-ar-text="back"></span></button>
          <div class="ar-title"><b data-ar-text="title"></b><small data-ar-text="sub"></small></div>
          <div class="ar-clock" aria-live="off">${icon('clock', 18)}<span data-ar="time">3:00</span></div>
          <div class="ar-crowns" aria-label="crowns"><span class="ar-cr me" data-ar="cr0">0</span>${icon('trophy', 18)}<span class="ar-cr foe" data-ar="cr1">0</span></div>
          <button class="btn ar-sound" data-ar="sound" aria-pressed="${this.soundOn()}">${icon(this.soundOn() ? 'sound' : 'mute', 18)}</button>
          <button class="btn ar-pause" data-ar="pause">${icon('pause', 18)}</button>
        </header>
        <div class="ar-main">
          <div class="ar-stage">
            <canvas class="ar-canvas" aria-label="${escapeHtml(t('arena.title'))}"></canvas>
            <canvas class="ar-overlay" aria-hidden="true"></canvas>
            <div class="ar-banner" data-ar="banner" hidden></div>
            <div class="ar-msg" data-ar="msg" hidden></div>
          </div>
          <aside class="ar-quiz" aria-live="polite">
            <div class="ar-q-head"><b data-ar-text="question"></b><span class="ar-streak" data-ar="streak"></span></div>
            <p class="ar-q-prompt" data-ar="prompt"></p>
            <div class="ar-q-view" data-ar="view"></div>
            <div class="ar-q-choices" data-ar="choices"></div>
            <div class="ar-q-timer"><i data-ar="qtime"></i></div>
            <p class="ar-q-explain" data-ar="explain" hidden></p>
          </aside>
        </div>
        <footer class="ar-deck">
          <div class="ar-cards" data-ar="cards"></div>
          <div class="ar-next"><small data-ar-text="next"></small><div class="ar-card mini" data-ar="next"></div></div>
          <div class="ar-energy" role="meter" aria-valuemin="0" aria-valuemax="10" data-ar="energyBox">
            <div class="ar-energy-bar"><i data-ar="energy"></i>${'<b></b>'.repeat(9)}</div>
            <span data-ar="energyNum">5</span>
          </div>
        </footer>
        <div class="ar-result" data-ar="result" hidden></div>
        <div class="ar-pausebox" data-ar="pausebox" hidden></div>
      </div>`;
    this.root.querySelector('.ar').addEventListener('click', (e) => this.onClick(e));
    this.root.querySelector('.ar-cards').addEventListener('pointerdown', (e) => this.onCardDown(e));
    const cv = this.$('.ar-canvas');
    cv.addEventListener('click', (e) => this.onStageClick(e));
    if (this.qv) this.qv.dispose();
    this.qv = new QuestionView(this.$('[data-ar="view"]'), { theme: this.opts.theme, look: this.opts.look, inputLabel: () => t('arena.input') });
    this.renderText();
    this.renderCards();
    this.renderQuestion();
  }

  // chữ phụ thuộc ngôn ngữ (đổi VI/EN giữa trận không reset trận)
  renderText() {
    if (!this.b) return;
    const set = (k, v) => { const el = this.root.querySelector(`[data-ar-text="${k}"]`); if (el) el.textContent = v; };
    set('title', t('arena.title'));
    set('sub', `${t('arena.stage', { n: this.cfg.stage })} · ${t('arena.chapter.' + this.cfg.chapter)}`);
    set('question', t('arena.question'));
    set('next', t('arena.next'));
    set('back', t(this.opts.onMap ? 'arena.map' : 'arena.home'));
    const pause = this.$('[data-ar="pause"]');
    if (pause) pause.setAttribute('aria-label', t('arena.pause'));
    const snd = this.$('[data-ar="sound"]');
    if (snd) snd.setAttribute('aria-label', t('arena.sound'));
    this.renderCards(true);
    this.renderQuestion(true);
    if (this.resultShown) this.showResult(true);
  }

  cardHtml(kind, i) {
    const u = UNITS[kind];
    const can = this.b.energy[0] + 1e-9 >= u.cost;
    const lv = (this.levels && this.levels[kind]) || 1;
    return `<button class="ar-card${this.sel === i ? ' sel' : ''}${can ? '' : ' poor'}${u.spell ? ' spell' : ''}" data-card="${i}" data-kind="${kind}" aria-label="${escapeHtml(pick(u.name))} – ${u.cost}${lv > 1 ? ' – ' + escapeHtml(t('arena.level', { n: lv })) : ''}" aria-pressed="${this.sel === i}">
      ${lv > 1 ? `<span class="ar-lv">${lv}</span>` : ''}
      <svg viewBox="0 0 48 44" aria-hidden="true">${CARD_ART[kind] || ''}</svg>
      <span class="ar-card-name">${escapeHtml(pick(u.name))}</span>
      <span class="ar-cost">${u.cost}</span>
      <kbd>${i + 1}</kbd>
    </button>`;
  }

  renderCards(force) {
    const key = this.b.hand.join() + '|' + this.b.next + '|' + this.sel + '|' + this.b.hand.map((k) => (this.b.energy[0] + 1e-9 >= UNITS[k].cost ? 1 : 0)).join('') + '|' + getLang();
    if (!force && key === this.cardKey) return;
    this.cardKey = key;
    this.$('[data-ar="cards"]').innerHTML = this.b.hand.map((k, i) => this.cardHtml(k, i)).join('');
    const nx = UNITS[this.b.next];
    this.$('[data-ar="next"]').innerHTML = `<svg viewBox="0 0 48 44" aria-hidden="true">${CARD_ART[this.b.next] || ''}</svg><span class="ar-cost">${nx.cost}</span>`;
    this.$('[data-ar="next"]').setAttribute('aria-label', pick(nx.name));
  }

  renderQuestion(force) {
    const q = this.quiz.current;
    const key = q.id + '|' + (this.quiz.reveal ? 'r' : '') + '|' + getLang();
    if (!force && key === this.qKey) return;
    this.qKey = key;
    this.$('[data-ar="prompt"]').textContent = pick(q.prompt);
    // vẽ lại phần đề khi đổi câu hoặc đổi ngôn ngữ (khối đổi chữ theo VI/EN); hiện đáp án thì giữ nguyên
    const viewKey = q.id + '|' + getLang();
    if (viewKey !== this.viewKey) { this.viewKey = viewKey; this.qv.show(q, getLang()); }
    const rv = this.quiz.reveal;
    this.$('[data-ar="choices"]').innerHTML = q.choices.map((c, i) => `<button class="ar-choice${rv && i === rv.answer ? ' right' : ''}" data-choice="${i}" ${rv ? 'disabled' : ''}><kbd>${LETTERS[i]}</kbd><code>${escapeHtml(this.choiceText(q, c))}</code></button>`).join('');
    const ex = this.$('[data-ar="explain"]');
    ex.hidden = !rv;
    if (rv) ex.innerHTML = `<b>${escapeHtml(t('arena.wrong', { a: this.choiceText(q, q.choices[rv.answer]) }))}</b><br>${escapeHtml(pick(rv.explain))}`;
    // sinh sẵn câu sau khi trình duyệt đã vẽ xong câu này
    clearTimeout(this.preT);
    this.preT = setTimeout(() => { if (this.running && this.quiz) this.quiz.prefetch(); }, 0);
  }

  choiceText(q, c) {
    const s = typeof c === 'string' ? c : pick(c);
    return q.kind === 'go-grid' ? t('arena.cell', { c: s }) : s;
  }

  // ---------- 3D ----------
  start3D() {
    if (!this.opts.webgl) { this.showNoWebgl(); return; }
    this.opts.load3D().then((lib) => {
      if (!this.running) return;
      this.make3D(lib);
      this.raf = requestAnimationFrame((ts) => this.frame(ts));
    }).catch(() => this.showNoWebgl());
  }

  make3D(lib) {
    this.lib = lib;
    try {
      this.view = new lib.ArenaView3D(this.$('.ar-canvas'), this.$('.ar-overlay'));
      this.view.sync(this.b);
    } catch (_) { this.view = null; this.showNoWebgl(); }
  }

  // đổi mức đồ hoạ giữa trận: dựng lại cảnh trên canvas mới (canvas cũ đã mất ngữ cảnh WebGL), trận vẫn giữ nguyên
  rebuild3D() {
    if (!this.view || !this.lib) return;
    this.view.dispose();
    const old = this.$('.ar-canvas');
    const cv = old.cloneNode(false);
    old.replaceWith(cv);
    cv.addEventListener('click', (e) => this.onStageClick(e));
    this.make3D(this.lib);
  }

  showNoWebgl() {
    this.running = false;
    this.root.innerHTML = `<div class="ar-nowebgl">${icon('monitor', 40)}<h2>${escapeHtml(t('arena.noWebgl'))}</h2><p>${escapeHtml(t('arena.noWebglHint'))}</p><button class="btn btn-run" data-ar="home">${icon('home', 18)}<span>${escapeHtml(t('arena.home'))}</span></button></div>`;
    this.root.querySelector('[data-ar="home"]').addEventListener('click', () => this.opts.onHome());
  }

  paused() {
    return !this.view || this.b.over || this.userPaused || document.hidden || !!(this.opts.isHealthOpen && this.opts.isHealthOpen());
  }

  frame(ts) {
    if (!this.running) return;
    this.raf = requestAnimationFrame((x) => this.frame(x));
    const g = gfxOpts();
    if (g.tier === 'low' && this.last && ts - this.last < 32) return;   // máy yếu: tối đa 30 khung hình/giây
    const realDt = this.last ? (ts - this.last) / 1000 : 0;
    if (this.last) this.trackSlow(ts - this.last, ts);
    this.last = ts;
    if (!this.paused()) {
      const c = advanceClock(this.acc, realDt);
      this.acc = c.acc;
      for (let i = 0; i < c.steps; i++) this.step();
    }
    // tạm dừng / đã xem xong kết quả mà không còn gì chuyển động: không vẽ lại cảnh 3D (đỡ tốn pin máy yếu)
    if (!this.paused() || this.needRender || this.view.busy()) {
      this.needRender = false;
      this.view.render(realDt);
      this.renders++;
      this.renderTimes.push(ts);
      if (this.renderTimes.length > 120) this.renderTimes.shift();
    }
    this.updateHud();
  }

  step() {
    stepBattle(this.b, STEP);
    this.quiz.tick(this.b.time);
    this.b.stats.asked = this.quiz.asked;
    this.b.stats.correct = this.quiz.correct;
    const ev = drainEvents(this.b);
    if (this.view) this.view.sync(this.b, ev);
    this.playEvents(ev);
    for (const e of ev) {
      if (e.t === 'lastMinute') this.banner(t('arena.lastMinute'));
      if (e.t === 'boss' && UNITS[e.unit]) this.banner(t('arena.bossAppears', { name: pick(UNITS[e.unit].name) }));
    }
    if ((this.quiz.timedOut || 0) > this.lastTimedOut) { this.lastTimedOut = this.quiz.timedOut; this.message(t('arena.timeout')); }
  }

  // tiếng của các sự kiện trận (phút cuối: bật nhịp trống)
  playEvents(ev) {
    const p = planSfx(ev, { now: performance.now(), last: this.sfxLast });
    this.sfxLast = p.last;
    for (const id of p.ids) {
      this.sfx.play(id);
      if (id === 'lastMinute' && !this.b.over) this.sfx.startBeat();
    }
  }

  toggleSound() {
    const on = this.opts.sound ? this.opts.sound.toggle() : false;
    const b = this.$('[data-ar="sound"]');
    if (b) { b.innerHTML = icon(on ? 'sound' : 'mute', 18); b.setAttribute('aria-pressed', String(on)); }
    if (!on) this.sfx.stopBeat();
    else if (this.b && this.b.lastMinute && !this.b.over) this.sfx.startBeat();
  }

  // đo khung hình: trung vị 60 khung > 50 ms thì hạ mức đồ hoạ (tối đa một lần mỗi 10 giây)
  trackSlow(gap, ts) {
    this.gaps.push(gap);
    if (this.gaps.length < 60) return;
    const s = this.gaps.slice().sort((a, b) => a - b);
    const med = s[30];
    this.gaps = [];
    if (med > 50 && ts - this.lastSlow > 10000 && !this.paused()) { this.lastSlow = ts; reportSlow(); }
  }

  updateHud() {
    const b = this.b;
    this.$('[data-ar="time"]').textContent = fmtTime(b.duration - b.time);
    this.root.querySelector('.ar-clock').classList.toggle('last', b.time >= 120);
    const e = endState(b) || { crowns: [0, 0] };
    const cr = e.crowns || [0, 0];
    this.$('[data-ar="cr0"]').textContent = cr[0];
    this.$('[data-ar="cr1"]').textContent = cr[1];
    const en = b.energy[0];
    this.$('[data-ar="energy"]').style.width = `${(en / MAX_ENERGY) * 100}%`;
    this.$('[data-ar="energyNum"]').textContent = Math.floor(en);
    this.$('[data-ar="energyBox"]').setAttribute('aria-valuenow', String(Math.floor(en)));
    const st = this.quiz.streak;
    this.$('[data-ar="streak"]').textContent = st >= 2 ? 'x' + Math.min(st, 3) : '';
    const ar = this.root.querySelector('.ar');
    ar.classList.toggle('streak-2', st === 2);
    ar.classList.toggle('streak-3', st >= 3);
    this.$('[data-ar="qtime"]').style.width = `${this.quiz.left(b.time) * 100}%`;
    this.renderCards();
    this.renderQuestion();
    const pb = this.$('[data-ar="pausebox"]');
    const showPause = this.userPaused && !b.over;
    if (pb.hidden === showPause) {
      pb.hidden = !showPause;
      if (showPause) pb.innerHTML = `<div><h2>${escapeHtml(t('arena.pause'))}</h2><button class="btn btn-run" data-ar="resume">${icon('play', 18)}<span>${escapeHtml(t('arena.resume'))}</span></button></div>`;
    }
    if (b.over && !this.resultShown) this.showResult();
  }

  banner(text) {
    const el = this.$('[data-ar="banner"]');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => { el.hidden = true; }, 2200);
  }

  message(text) {
    const el = this.$('[data-ar="msg"]');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.msgT);
    this.msgT = setTimeout(() => { el.hidden = true; }, 1400);
  }

  // máy yếu / em bật "giảm chuyển động": bỏ quay chậm, sao + XP + rương hiện ngay
  noMotion() { return gfxOpts().tier === 'low' || reducedMotion(); }

  later(ms, fn) {
    const id = setTimeout(() => { this.seqT = this.seqT.filter((x) => x !== id); if (this.running) fn(); }, ms);
    this.seqT.push(id);
  }

  clearSeq() { for (const id of this.seqT || []) clearTimeout(id); this.seqT = []; }

  // trận kết thúc (gọi một lần) — thắng: quay chậm đòn cuối rồi mới hiện thẻ kết quả; refresh: vẽ lại chữ (đổi VI/EN)
  showResult(refresh) {
    const e = endState(this.b);
    if (!e) return;
    if (refresh) { if (this.seq && this.seq.revealed) this.renderResult(false); return; }
    this.resultShown = true;
    if (this.sel !== null) { this.sel = null; if (this.view) this.view.showZone(false); }
    if (!this.finish) {
      const res = this.opts.onFinish ? this.opts.onFinish({ chapter: this.cfg.chapter, stage: this.cfg.stage, result: e.result, stars: e.result === 'win' ? e.stars : 0 }) : null;
      this.finish = res || { next: null, needLesson: null };
    }
    this.sfx.stopBeat();
    this.seq = { revealed: false, stars: 0, xpStarted: false, xpDone: false, chest: false };
    if (e.result === 'win' && this.view && !this.noMotion()) {
      this.view.focusCastle(1, WIN_SEQ.slowmo / 1000);
      this.later(WIN_SEQ.slowmo, () => this.reveal());
    } else this.reveal();
  }

  reveal() {
    const e = endState(this.b), sq = this.seq;
    const win = e.result === 'win';
    sq.revealed = true;
    this.sfx.play(win ? 'win' : 'lose');
    const xp = this.finish && this.finish.xp;
    const hasXp = !!(xp && xp.after > xp.before);
    if (!win || this.noMotion()) {
      Object.assign(sq, { stars: win ? e.stars : 0, xpStarted: hasXp, xpDone: true, chest: true });
      if (win && this.view && !reducedMotion()) this.view.confetti();
      this.renderResult(true);
      return;
    }
    if (this.view) this.view.confetti();
    this.renderResult(true);
    for (let i = 0; i < e.stars; i++) this.later(WIN_SEQ.firstStar + i * WIN_SEQ.starGap, () => this.landStar(i));
    const tStars = WIN_SEQ.firstStar + Math.max(0, e.stars - 1) * WIN_SEQ.starGap + WIN_SEQ.starGap;
    if (hasXp) this.later(tStars, () => this.runXp());
    this.later(tStars + (hasXp ? WIN_SEQ.xp : 0) + WIN_SEQ.chest, () => { sq.chest = true; this.renderResult(false); });
  }

  landStar(i) {
    this.seq.stars = Math.max(this.seq.stars, i + 1);
    const el = this.$(`.ar-star[data-i="${i}"]`);
    if (el) { el.classList.add('landed'); el.innerHTML = icon('starFill', 34); }
    this.sfx.play('star' + (i + 1));
  }

  runXp() {
    const sq = this.seq;
    sq.xpStarted = true;
    this.renderResult(false);
    const fill = this.$('.ar-xp-fill');
    const { before, after } = this.finish.xp;
    const up = rankOf(after).index > rankOf(before).index;
    // khung sau mới đặt chiều rộng đích để CSS chạy hiệu ứng thanh đầy dần
    requestAnimationFrame(() => requestAnimationFrame(() => { if (fill && fill.isConnected) fill.style.width = (up ? 100 : rankOf(after).fraction * 100) + '%'; }));
    this.later(WIN_SEQ.xp, () => {
      sq.xpDone = true;
      if (up) { this.sfx.play('levelUp'); this.renderResult(false); }
    });
  }

  xpHtml() {
    const xp = this.finish && this.finish.xp;
    if (!xp || !(xp.after > xp.before) || !this.seq.xpStarted) return '';
    const r0 = rankOf(xp.before), r1 = rankOf(xp.after);
    const up = r1.index > r0.index;
    const w = this.seq.xpDone ? (up ? 100 : r1.fraction * 100) : r0.fraction * 100;
    return `<div class="ar-xp" data-before="${xp.before}" data-after="${xp.after}">
      <div class="ar-xp-row"><b>${escapeHtml(t('arena.xpGain', { n: xp.after - xp.before }))}</b><small>${escapeHtml(pick(r0.name))}</small></div>
      <div class="ar-xp-bar"><i class="ar-xp-fill" style="width:${w}%"></i></div>
      ${up && this.seq.xpDone ? `<p class="ar-levelup">${icon('trophy', 18)}<span>${escapeHtml(t('arena.levelUp', { name: pick(r1.name) }))}</span></p>` : ''}
    </div>`;
  }

  renderResult(enter) {
    const e = endState(this.b);
    const fin = this.finish || {};
    const sq = this.seq;
    const win = e.result === 'win';
    const title = win ? t('arena.win') : e.result === 'lose' ? t('arena.lose') : t('arena.draw');
    const stars = win ? [0, 1, 2].map((i) => `<span class="ar-star${i < e.stars ? ' on' : ''}${i < sq.stars ? ' landed' : ''}" data-i="${i}">${icon(i < sq.stars ? 'starFill' : 'star', 34)}</span>`).join('') : '';
    const el = this.$('[data-ar="result"]');
    el.hidden = false;
    el.className = `ar-result ${e.result}${enter ? ' enter' : ''}`;
    el.innerHTML = `<div class="ar-result-card" role="dialog" aria-label="${escapeHtml(title)}">
      <h2>${escapeHtml(title)}</h2>
      ${win ? `<div class="ar-stars">${stars}</div>` : ''}
      <p>${escapeHtml(t('arena.accuracy', { c: this.quiz.correct, n: this.quiz.asked }))} · ${e.crowns[0]} : ${e.crowns[1]}</p>
      ${this.xpHtml()}
      ${fin.chest && sq.chest ? '<div class="ar-chest-box" data-ar-chest></div>' : ''}
      ${fin.needLesson ? `<p class="ar-needlesson">${icon('lock', 16)}<span>${escapeHtml(t('arena.needLesson', { ch: t('arena.chapter.' + fin.needLesson) }))}</span></p>` : ''}
      <div class="ar-result-btns">
        ${fin.next ? `<button class="btn btn-run" data-ar="nextStage">${icon('play', 18)}<span>${escapeHtml(t('arena.nextStage'))}</span></button>` : ''}
        <button class="btn${fin.next ? '' : ' btn-run'}" data-ar="retry">${icon('reset', 18)}<span>${escapeHtml(t('arena.retry'))}</span></button>
        ${this.opts.onMap ? `<button class="btn" data-ar="map">${icon('map', 18)}<span>${escapeHtml(t('arena.map'))}</span></button>`
          : `<button class="btn" data-ar="home">${icon('home', 18)}<span>${escapeHtml(t('arena.home'))}</span></button>`}
      </div></div>`;
    if (fin.chest && sq.chest) {
      if (!this.chestView) this.chestView = new ChestView(fin.chest, { lite: this.noMotion(), sound: (id) => this.sfx.play(id) });
      this.chestView.render(el.querySelector('[data-ar-chest]'));
    }
  }

  // ---------- thao tác ----------
  onClick(e) {
    const a = e.target.closest('[data-ar]');
    const act = a && a.dataset.ar;
    if (act === 'home') { this.opts.onHome(); return; }
    if (act === 'chest') { if (this.chestView) this.chestView.open(); return; }
    if (act === 'map') { this.opts.onMap(); return; }
    if (act === 'nextStage' && this.finish && this.finish.next) { const n = this.finish.next; this.open({ track: this.cfg.track, chapter: n.chapter, stage: n.stage }); return; }
    if (act === 'pause') { this.userPaused = !this.userPaused; return; }
    if (act === 'sound') { this.toggleSound(); return; }
    if (act === 'resume') { this.userPaused = false; return; }
    if (act === 'retry') { this.open({ ...this.cfg, seed: this.cfg.seed + 101 }); return; }
    const ch = e.target.closest('[data-choice]');
    if (ch) this.answer(Number(ch.dataset.choice));
  }

  answer(i) {
    if (this.paused()) return null;
    const r = this.quiz.answer(i, this.b.time);
    if (!r) return null;
    if (r.correct) addEnergy(this.b, 0, r.gain);
    this.sfx.play(r.correct ? 'correct' : 'wrong');
    this.b.stats.asked = this.quiz.asked;
    this.b.stats.correct = this.quiz.correct;
    this.renderQuestion();
    const box = this.root.querySelector('.ar-quiz');
    box.classList.remove('good', 'bad');
    void box.offsetWidth;
    box.classList.add(r.correct ? 'good' : 'bad');
    return r;
  }

  selectCard(i) {
    if (this.b.over) return;
    this.sel = this.sel === i ? null : i;
    if (this.view) this.view.showZone(this.sel !== null, this.sel !== null && !!UNITS[this.b.hand[this.sel]].spell);
    this.renderCards(true);
  }

  tryDeploy(x, y) {
    if (this.sel === null || this.paused()) return null;
    const i = this.sel;
    const r = deploy(this.b, 0, i, x, y);
    if (r.ok) {
      this.sel = null;
      const ev = drainEvents(this.b);
      if (this.view) { this.view.showZone(false); this.view.sync(this.b, ev); }
      this.playEvents(ev);
      this.renderCards(true);
    } else {
      this.message(r.reason === 'energy' ? t('arena.noEnergy') : r.reason === 'zone' ? t('arena.zone') : '');
      const card = this.root.querySelector(`[data-card="${i}"]`);
      if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
    }
    return r;
  }

  onStageClick(e) {
    if (!this.view || this.drag) return;
    const p = this.view.pickField(e.clientX, e.clientY);
    if (p) this.tryDeploy(p.x, p.y);
  }

  onCardDown(e) {
    const c = e.target.closest('[data-card]');
    if (!c) return;
    const i = Number(c.dataset.card);
    if (this.sel !== i) this.selectCard(i);
    this.drag = { x: e.clientX, y: e.clientY, moved: false, i };
    const move = (ev) => { if (this.drag && Math.hypot(ev.clientX - this.drag.x, ev.clientY - this.drag.y) > 12) this.drag.moved = true; };
    document.addEventListener('pointermove', move);
    this.dragOff = () => document.removeEventListener('pointermove', move);
  }

  // thả thẻ đang kéo lên sân
  onPointerUp(e) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (this.dragOff) { this.dragOff(); this.dragOff = null; }
    if (!d.moved || !this.view) return;
    const r = this.$('.ar-canvas').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const p = this.view.pickField(e.clientX, e.clientY);
    if (p) this.tryDeploy(p.x, p.y);
    // bấm "click" sau khi kéo không thả thêm lần nữa
    this.drag = { ghost: true };
    setTimeout(() => { if (this.drag && this.drag.ghost) this.drag = null; }, 0);
  }

  onKey(e) {
    if (!this.running || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '4') { this.selectCard(Number(k) - 1); e.preventDefault(); }
    else if (['a', 'b', 'c', 'd'].includes(k)) { this.answer(k.charCodeAt(0) - 97); e.preventDefault(); }
    else if (k === 'escape' && this.sel !== null) { this.selectCard(this.sel); e.preventDefault(); }
  }

  leave() {
    this.running = false;
    this.sfx.stopBeat();
    this.clearSeq();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const off of this.offs) { try { off(); } catch (_) { /* bỏ qua */ } }
    this.offs = [];
    if (this.dragOff) { this.dragOff(); this.dragOff = null; }
    if (this.view) { this.view.dispose(); this.view = null; }
    if (this.qv) { this.qv.dispose(); this.qv = null; }
    if (this.chestView) { this.chestView.dispose(); this.chestView = null; }
    this.viewKey = null;
    clearTimeout(this.preT);
    clearTimeout(this.bannerT);
    clearTimeout(this.msgT);
  }

  // ---------- cho kiểm thử ----------
  // câu đang hỏi: loại, kiểu đề, chương, số khung khối Blockly đang vẽ
  debugQuestion() {
    if (!this.quiz) return null;
    const q = this.quiz.current;
    return { id: q.id, kind: q.kind, viewType: (q.view && q.view.type) || 'code', chapter: this.cfg.chapter, choices: q.choices.map((c) => this.choiceText(q, c)), answer: q.answer, frames: this.qv ? this.qv.previews.length : 0, pending: !!this.quiz.pending };
  }

  debug() {
    const b = this.b;
    if (!b) return null;
    const s = this.view ? this.view.stats() : null;
    return {
      time: b.time, energy: b.energy.slice(), hand: b.hand.slice(), sel: this.sel,
      units: b.units.map((u) => ({ uid: u.uid, kind: u.kind, side: u.side, x: u.x, y: u.y })),
      towers: b.towers.map((x) => ({ side: x.side, key: x.key, hp: x.hp, alive: x.alive })),
      quiz: { answer: this.quiz.current.answer, locked: !!this.quiz.reveal, asked: this.quiz.asked, correct: this.quiz.correct, streak: this.quiz.streak, id: this.quiz.current.id },
      over: b.over, result: endState(b), paused: this.paused(), running: this.running,
      tier: s ? s.tier : null, shadows: s ? s.shadows : null, drawCalls: s ? s.drawCalls : null,
      archers: s ? s.archers : null, arrows: s ? s.arrows : null,
      renders: this.renders, medianGap: this.medianGap(), shown: s ? s.units : 0, pixelRatio: s ? s.pixelRatio : null,
      particles: s ? s.particles : 0, crowns: s ? s.crowns : 0, confetti: s ? s.confetti : 0, slowmo: s ? s.slowmo : false,
    };
  }

  medianGap() {
    const r = this.renderTimes.slice(-61);
    if (r.length < 3) return null;
    const g = r.slice(1).map((x, i) => x - r[i]).sort((a, b) => a - b);
    return Math.round(g[g.length >> 1]);
  }

  debugSfx() { return { log: this.sfx.log.slice(), beat: this.sfx.beating }; }

  debugAdvance(sec) {
    for (let i = 0; i < Math.round(sec / STEP) && !this.b.over; i++) this.step();
    this.updateHud();
  }

  debugSet({ enemy, hp, energy, foe, hand, swarm } = {}) {
    if (Array.isArray(hand)) { this.b.hand = hand.slice(0, 4); this.renderCards(true); }
    if (enemy !== undefined) this.b.enemy.on = !!enemy;
    if (hp) { const tw = this.b.towers.find((x) => x.side === hp.side && x.key === hp.key); if (tw) tw.hp = hp.hp; }
    if (energy !== undefined) this.b.energy[0] = energy;
    // thả một quân địch (để thử tháp bắn): foe = { kind, x, y }
    if (foe) { this.b.enemy.hand[0] = foe.kind; this.b.energy[1] = 10; deploy(this.b, 1, 0, foe.x, foe.y); }
    // thả swarm hiệp sĩ mỗi bên (đo hiệu năng)
    for (let i = 0; i < (swarm || 0); i++) {
      const x = 2 + (i % 8) * 2, dy = Math.floor(i / 8) * 2;
      this.b.hand[0] = 'knight'; this.b.energy[0] = 10; deploy(this.b, 0, 0, x, 4 + dy);
      this.b.enemy.hand[0] = 'knight'; this.b.energy[1] = 10; deploy(this.b, 1, 0, x, 28 - dy);
    }
    if (swarm) { const ev = drainEvents(this.b); if (this.view) this.view.sync(this.b, ev); this.renderCards(true); }
    this.updateHud();
  }

  screenOf(x, y) { return this.view ? this.view.screenOf(x, y) : null; }
}

