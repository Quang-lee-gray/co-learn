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

// chương có câu hỏi của từng môn (Robotics 1–4, Scratch 21–23, Python 31–35)
const TRACK_RANGE = { robotics: [1, 19], scratch: [21, 29], python: [31, 39] };
export const chaptersOf = (track) => { const [a, b] = TRACK_RANGE[track] || TRACK_RANGE.python; return QUESTION_CHAPTERS.filter((c) => c >= a && c <= b); };

const pick = (o) => (o && (o[getLang()] || o.vi)) || '';
const LETTERS = ['A', 'B', 'C', 'D'];

// hình nhỏ trên thẻ (tự vẽ): đầu tròn + thân + đồ nghề của từng quân
const CARD_ART = {
  knight: '<rect x="14" y="22" width="20" height="16" rx="3" fill="#059669"/><circle cx="24" cy="15" r="9" fill="#FCD9B8"/><rect x="13" y="6" width="22" height="6" rx="2" fill="#CBD5E1"/><rect x="36" y="12" width="3" height="22" rx="1" fill="#94A3B8" transform="rotate(20 37 23)"/><rect x="6" y="22" width="8" height="12" rx="2" fill="#6EE7B7"/>',
  archer: '<path d="M16 38 L19 22 H29 L32 38 Z" fill="#059669"/><circle cx="24" cy="16" r="8" fill="#FCD9B8"/><path d="M14 13 L24 2 L34 13 Z" fill="#065F46"/><path d="M36 10 Q44 22 36 34" stroke="#A16207" stroke-width="3" fill="none"/>',
  shield: '<rect x="9" y="14" width="30" height="22" rx="4" fill="#94A3B8"/><rect x="7" y="16" width="34" height="18" rx="3" fill="#059669"/><rect x="16" y="20" width="16" height="4" rx="2" fill="#F8FAFC"/><rect x="15" y="5" width="18" height="10" rx="3" fill="#6EE7B7"/><rect x="8" y="36" width="10" height="5" fill="#334155"/><rect x="30" y="36" width="10" height="5" fill="#334155"/>',
  mage: '<path d="M12 40 L24 20 L36 40 Z" fill="#059669"/><circle cx="24" cy="18" r="8" fill="#FCD9B8"/><path d="M16 12 L24 0 L32 12 Z" fill="#065F46"/><ellipse cx="24" cy="4" rx="9" ry="3" fill="none" stroke="#FBBF24" stroke-width="2.5"/>',
  pixels: '<rect x="6" y="20" width="12" height="12" rx="2" fill="#059669"/><rect x="20" y="12" width="12" height="12" rx="2" fill="#10B981"/><rect x="30" y="26" width="12" height="12" rx="2" fill="#059669"/><circle cx="10" cy="25" r="1.6" fill="#1F2937"/><circle cx="14" cy="25" r="1.6" fill="#1F2937"/><circle cx="24" cy="17" r="1.6" fill="#1F2937"/><circle cx="28" cy="17" r="1.6" fill="#1F2937"/>',
  cart: '<rect x="8" y="18" width="26" height="14" rx="3" fill="#A16207"/><path d="M34 18 L44 25 L34 32 Z" fill="#059669"/><rect x="12" y="10" width="14" height="9" rx="2" fill="#6EE7B7"/><circle cx="14" cy="35" r="5" fill="#1F2937"/><circle cx="29" cy="35" r="5" fill="#1F2937"/>',
};

const fmtTime = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

export class ArenaView {
  // opts: { onHome(), onMap() (về bản đồ ải), onFinish({ chapter, stage, result, stars }) -> { next, needLesson } (gọi đúng một lần
  //         khi trận kết thúc), load3D() -> Promise<{ArenaView3D}>, webgl: bool, isHealthOpen(): bool,
  //         env: { goPython(state) } (đổi khối GO sang Python cho câu hỏi Robotics), theme(), look() (màu khối) }
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.view = null;
    this.raf = 0;
    this.running = false;
    this.sel = null;
    this.userPaused = false;
    this.offs = [];
  }

  open({ track = 'python', chapter = 31, stage = 1, seed = (Date.now() % 100000) + 1 } = {}) {
    this.leave();
    this.cfg = { track, chapter, stage, seed };
    this.b = createBattle({ seed, stage });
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
    this.renderShell();
    if (stageKind(stage) !== 'normal') this.banner(t('arena.bossStage'));
    this.running = true;
    this.offs.push(onLangChange(() => this.renderText()));
    this.offs.push(onGfxChange(() => this.rebuild3D()));
    const onKey = (e) => this.onKey(e);
    document.addEventListener('keydown', onKey);
    this.offs.push(() => document.removeEventListener('keydown', onKey));
    const onUp = (e) => this.onPointerUp(e);
    document.addEventListener('pointerup', onUp);
    this.offs.push(() => document.removeEventListener('pointerup', onUp));
    const onResize = () => { if (this.view) this.view.resize(); };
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
    this.renderCards(true);
    this.renderQuestion(true);
    if (this.resultShown) this.showResult(true);
  }

  cardHtml(kind, i) {
    const u = UNITS[kind];
    const can = this.b.energy[0] + 1e-9 >= u.cost;
    return `<button class="ar-card${this.sel === i ? ' sel' : ''}${can ? '' : ' poor'}" data-card="${i}" data-kind="${kind}" aria-label="${escapeHtml(pick(u.name))} – ${u.cost}" aria-pressed="${this.sel === i}">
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
    this.view.render(realDt);
    this.updateHud();
  }

  step() {
    stepBattle(this.b, STEP);
    this.quiz.tick(this.b.time);
    this.b.stats.asked = this.quiz.asked;
    this.b.stats.correct = this.quiz.correct;
    const ev = drainEvents(this.b);
    if (this.view) this.view.sync(this.b, ev);
    for (const e of ev) {
      if (e.t === 'lastMinute') this.banner(t('arena.lastMinute'));
      if (e.t === 'boss' && UNITS[e.unit]) this.banner(t('arena.bossAppears', { name: pick(UNITS[e.unit].name) }));
    }
    if ((this.quiz.timedOut || 0) > this.lastTimedOut) { this.lastTimedOut = this.quiz.timedOut; this.message(t('arena.timeout')); }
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

  showResult(refresh) {
    const e = endState(this.b);
    if (!e) return;
    this.resultShown = true;
    if (this.sel !== null) { this.sel = null; if (this.view) this.view.showZone(false); }
    if (!refresh && !this.finish) {
      const res = this.opts.onFinish ? this.opts.onFinish({ chapter: this.cfg.chapter, stage: this.cfg.stage, result: e.result, stars: e.result === 'win' ? e.stars : 0 }) : null;
      this.finish = res || { next: null, needLesson: null };
    }
    const fin = this.finish || {};
    const title = e.result === 'win' ? t('arena.win') : e.result === 'lose' ? t('arena.lose') : t('arena.draw');
    const stars = [0, 1, 2].map((i) => `<span class="ar-star${i < e.stars ? ' on' : ''}">${icon(i < e.stars ? 'starFill' : 'star', 34)}</span>`).join('');
    const el = this.$('[data-ar="result"]');
    el.hidden = false;
    el.className = `ar-result ${e.result}${refresh ? '' : ' enter'}`;
    el.innerHTML = `<div class="ar-result-card" role="dialog" aria-label="${escapeHtml(title)}">
      <h2>${escapeHtml(title)}</h2>
      <div class="ar-stars">${stars}</div>
      <p>${escapeHtml(t('arena.accuracy', { c: this.quiz.correct, n: this.quiz.asked }))} · ${e.crowns[0]} : ${e.crowns[1]}</p>
      ${fin.needLesson ? `<p class="ar-needlesson">${icon('lock', 16)}<span>${escapeHtml(t('arena.needLesson', { ch: t('arena.chapter.' + fin.needLesson) }))}</span></p>` : ''}
      <div class="ar-result-btns">
        ${fin.next ? `<button class="btn btn-run" data-ar="nextStage">${icon('play', 18)}<span>${escapeHtml(t('arena.nextStage'))}</span></button>` : ''}
        <button class="btn${fin.next ? '' : ' btn-run'}" data-ar="retry">${icon('reset', 18)}<span>${escapeHtml(t('arena.retry'))}</span></button>
        ${this.opts.onMap ? `<button class="btn" data-ar="map">${icon('map', 18)}<span>${escapeHtml(t('arena.map'))}</span></button>`
          : `<button class="btn" data-ar="home">${icon('home', 18)}<span>${escapeHtml(t('arena.home'))}</span></button>`}
      </div></div>`;
  }

  // ---------- thao tác ----------
  onClick(e) {
    const a = e.target.closest('[data-ar]');
    const act = a && a.dataset.ar;
    if (act === 'home') { this.opts.onHome(); return; }
    if (act === 'map') { this.opts.onMap(); return; }
    if (act === 'nextStage' && this.finish && this.finish.next) { const n = this.finish.next; this.open({ track: this.cfg.track, chapter: n.chapter, stage: n.stage }); return; }
    if (act === 'pause') { this.userPaused = !this.userPaused; return; }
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
    if (this.view) this.view.showZone(this.sel !== null);
    this.renderCards(true);
  }

  tryDeploy(x, y) {
    if (this.sel === null || this.paused()) return null;
    const i = this.sel;
    const r = deploy(this.b, 0, i, x, y);
    if (r.ok) {
      this.sel = null;
      if (this.view) { this.view.showZone(false); this.view.sync(this.b, drainEvents(this.b)); }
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
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const off of this.offs) { try { off(); } catch (_) { /* bỏ qua */ } }
    this.offs = [];
    if (this.dragOff) { this.dragOff(); this.dragOff = null; }
    if (this.view) { this.view.dispose(); this.view = null; }
    if (this.qv) { this.qv.dispose(); this.qv = null; }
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
    };
  }

  debugAdvance(sec) {
    for (let i = 0; i < Math.round(sec / STEP) && !this.b.over; i++) this.step();
    this.updateHud();
  }

  debugSet({ enemy, hp, energy, foe } = {}) {
    if (enemy !== undefined) this.b.enemy.on = !!enemy;
    if (hp) { const tw = this.b.towers.find((x) => x.side === hp.side && x.key === hp.key); if (tw) tw.hp = hp.hp; }
    if (energy !== undefined) this.b.energy[0] = energy;
    // thả một quân địch (để thử tháp bắn): foe = { kind, x, y }
    if (foe) { this.b.enemy.hand[0] = foe.kind; this.b.energy[1] = 10; deploy(this.b, 1, 0, foe.x, foe.y); }
    this.updateHud();
  }

  screenOf(x, y) { return this.view ? this.view.screenOf(x, y) : null; }
}

