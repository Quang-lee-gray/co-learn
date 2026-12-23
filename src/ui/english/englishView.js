// Mục "Học tiếng Anh" (bản 2.20): từ vựng theo buổi — mỗi bài trong lộ trình của level là một buổi (Buổi 1 = bài đầu
// tiên…). Buổi mở khi bài tương ứng mở (thầy cô mở bài cho lớp thì từ vựng buổi đó cũng mở).
// Trong một buổi: Thẻ từ (từ, phiên âm, nghe đọc, nghĩa, câu ví dụ) và Luyện tập (chọn nghĩa, chọn từ, nghe chọn từ,
// ghép chữ) — chấm 1–3 sao, lưu sao cao nhất vào tiến độ (đồng bộ lên máy chủ, không cộng XP).
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml } from '../dialogs.js';
import { getTrackLessons, getChapters } from '../../data/lessonRegistry.js';
import { isUnlocked, nextLessonId } from '../../lessons/progress.js';
import { vocabFor, hasVocab, buildQuiz, checkAnswer, starsFor, recordVocab, vocabStars } from '../../english/vocabCore.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const stars = (n, size = 14) => [1, 2, 3].map((i) => `<span class="star ${i <= n ? 'on' : ''}">${icon(i <= n ? 'starFill' : 'star', size)}</span>`).join('');

// ---------------------------------------------------------------- đọc tiếng Anh (giọng của trình duyệt / hệ điều hành)
export const speech = {
  ok: () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function',
  voice() {
    const vs = window.speechSynthesis.getVoices() || [];
    return vs.find((v) => /^en[-_]US/i.test(v.lang) && /natural|online/i.test(v.name)) || vs.find((v) => /^en[-_]US/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  },
  say(text, rate = 0.85) {
    if (!speech.ok() || !text) return false;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = rate;
      const v = speech.voice();
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
      speech.last = text;
      return true;
    } catch (_) { return false; }
  },
  last: '',
};

const sayBtn = (text, label, cls = '') => `<button type="button" class="voc-say ${cls}" data-say="${escapeHtml(text)}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${icon('sound', 18)}</button>`;

// Buổi của một level: bài theo thứ tự lộ trình, đánh số liên tục 1..n
export function sessionsOf(track) {
  return getTrackLessons(track).map((l, i) => ({ no: i + 1, lesson: l }));
}

export class EnglishView {
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;          // { track, progress, unlock, onHome, onSave(progress), onLocked(id) }
    this.state = { screen: 'list', id: null, tab: 'cards', card: 0, flipped: false, quiz: null };
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('submit', (e) => { e.preventDefault(); if (this.state.quiz && this.state.quiz.answered) this.nextQuestion(); else this.submitSpell(); });
  }

  update(opts) { Object.assign(this.opts, opts); }

  showList() { this.state = { screen: 'list', id: null, tab: 'cards', card: 0, flipped: false, quiz: null }; this.render(); }

  open(id, tab = 'cards') {
    const lesson = getTrackLessons(this.opts.track).find((l) => l.id === id);
    if (!lesson) { this.showList(); return; }
    if (!this.unlocked(id)) { if (this.opts.onLocked) this.opts.onLocked(id); return; }
    this.state = { screen: 'session', id, tab, card: 0, flipped: false, quiz: null };
    if (tab === 'quiz') this.newQuiz();
    this.render();
  }

  unlocked(id) { return isUnlocked(this.opts.progress, getTrackLessons(this.opts.track), id, this.opts.unlock || {}); }

  render() {
    if (this.state.screen === 'session') this.renderSession(); else this.renderList();
    this.root.scrollTop = 0;
  }

  // ---------------------------------------------------------------- danh sách buổi
  renderList() {
    const lang = getLang();
    const { track, progress } = this.opts;
    const lessons = getTrackLessons(track);
    const sessions = sessionsOf(track);
    const nextId = nextLessonId(progress, lessons, this.opts.unlock || {});
    const withVocab = sessions.filter((s) => hasVocab(s.lesson.id));
    const practiced = withVocab.filter((s) => vocabStars(progress, s.lesson.id) > 0).length;
    const totalStars = withVocab.reduce((n, s) => n + vocabStars(progress, s.lesson.id), 0);
    const blocks = getChapters(track).map((ch) => {
      const list = sessions.filter((s) => s.lesson.level === ch.level);
      if (!list.length) return '';
      const cards = list.map(({ no, lesson }) => {
        const id = lesson.id;
        const open = this.unlocked(id);
        const words = vocabFor(id);
        const st = vocabStars(progress, id);
        const cls = !open ? 'locked' : !words.length ? 'empty' : id === nextId ? 'current' : st ? 'done' : 'open';
        const preview = words.length ? words.slice(0, 3).map((w) => w.en).join(' · ') + (words.length > 3 ? ' …' : '') : t('voc.noWords');
        return `<button type="button" class="voc-session ${cls}" data-act="session" data-id="${escapeHtml(id)}" ${open && words.length ? '' : 'aria-disabled="true"'}>
          <span class="voc-no"><small>${escapeHtml(t('voc.session'))}</small><b>${open ? no : icon('lock', 16)}</b></span>
          <span class="voc-sbody"><span class="voc-stitle">${escapeHtml(pick(lesson.title, lang))}</span>
            <span class="voc-preview" lang="en">${escapeHtml(open ? preview : t('voc.locked'))}</span>
            <span class="voc-smeta">${open && words.length ? `${stars(st)}<span class="voc-count">${escapeHtml(t('voc.words', { n: words.length }))}</span>` : ''}${cls === 'current' ? `<span class="ln-new">${escapeHtml(t('voc.now'))}</span>` : ''}</span></span>
        </button>`;
      }).join('');
      return `<section class="level-block voc-chapter" style="--lv:${escapeHtml(ch.color)}">
        <div class="level-head"><span class="level-badge">${icon(ch.icon, 22)}</span>
          <div class="level-text"><h3>${escapeHtml(pick(ch.title, lang))}</h3><p>${escapeHtml(t('voc.chapterRange', { a: list[0].no, b: list[list.length - 1].no }))}</p></div></div>
        <div class="voc-sessions">${cards}</div>
      </section>`;
    }).join('');
    this.root.innerHTML = `<div class="home-inner voc-inner">
      <div class="voc-top">
        <button type="button" class="btn voc-back" data-act="home">${icon('chevronLeft', 18)}<span>${escapeHtml(t('voc.home'))}</span></button>
      </div>
      <section class="voc-hero">
        <span class="voc-hero-icon">${icon('globe', 30)}</span>
        <div class="voc-hero-text"><h1>${escapeHtml(t('voc.title'))}</h1><p>${escapeHtml(t('voc.intro'))}</p></div>
        <div class="voc-hero-stats">
          <div class="stat">${icon('check', 20)}<b>${practiced}/${withVocab.length}</b><span>${escapeHtml(t('voc.statDone'))}</span></div>
          <div class="stat">${icon('starFill', 20)}<b>${totalStars}</b><span>${escapeHtml(t('voc.statStars'))}</span></div>
        </div>
      </section>
      ${blocks}
    </div>`;
  }

  // ---------------------------------------------------------------- một buổi
  sessionInfo() {
    const s = sessionsOf(this.opts.track).find((x) => x.lesson.id === this.state.id);
    return { no: s ? s.no : 0, lesson: s ? s.lesson : null, words: vocabFor(this.state.id) };
  }

  renderSession() {
    const lang = getLang();
    const { no, lesson, words } = this.sessionInfo();
    const tab = this.state.tab;
    const tabBtn = (k, ic) => `<button type="button" role="tab" class="voc-tab ${tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}" aria-selected="${tab === k}">${icon(ic, 18)}<span>${escapeHtml(t('voc.tab.' + k))}</span></button>`;
    this.root.innerHTML = `<div class="home-inner voc-inner">
      <div class="voc-top">
        <button type="button" class="btn voc-back" data-act="list">${icon('chevronLeft', 18)}<span>${escapeHtml(t('voc.allSessions'))}</span></button>
      </div>
      <header class="voc-shead">
        <span class="voc-no big"><small>${escapeHtml(t('voc.session'))}</small><b>${no}</b></span>
        <div><h1>${escapeHtml(pick(lesson.title, lang))}</h1><p>${escapeHtml(pick(lesson.goal, lang))}</p></div>
        <span class="voc-sstars" aria-label="${escapeHtml(t('voc.best', { n: vocabStars(this.opts.progress, lesson.id) }))}">${stars(vocabStars(this.opts.progress, lesson.id), 20)}</span>
      </header>
      <div class="voc-tabs" role="tablist">${tabBtn('cards', 'list')}${tabBtn('quiz', 'target')}</div>
      <div class="voc-panel">${tab === 'quiz' ? this.quizHtml() : this.cardsHtml(words)}</div>
    </div>`;
    if (tab === 'quiz') this.focusQuiz();
  }

  cardsHtml(words) {
    const i = Math.max(0, Math.min(words.length - 1, this.state.card));
    const w = words[i];
    const flipped = this.state.flipped;
    const exHtml = (s, word) => escapeHtml(s).replace(new RegExp(`(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'i'), '<mark>$1</mark>');
    const dots = words.map((_, k) => `<button type="button" class="voc-dot ${k === i ? 'on' : ''}" data-act="card" data-i="${k}" aria-label="${escapeHtml(t('voc.cardN', { n: k + 1 }))}"></button>`).join('');
    const list = words.map((x, k) => `<li class="${k === i ? 'on' : ''}"><button type="button" class="voc-li" data-act="card" data-i="${k}"><b lang="en">${escapeHtml(x.en)}</b><span>${escapeHtml(x.vi)}</span></button>${speech.ok() ? sayBtn(x.en, t('voc.listen')) : ''}</li>`).join('');
    return `<div class="voc-cardwrap">
      <div class="voc-card ${flipped ? 'flipped' : ''}" data-act="flip" role="button" tabindex="0" aria-label="${escapeHtml(t('voc.flip'))}">
        <div class="voc-face">
          <span class="voc-cardno">${i + 1}/${words.length}</span>
          <b class="voc-word" lang="en">${escapeHtml(w.en)}</b>
          ${w.ipa ? `<span class="voc-ipa">/${escapeHtml(w.ipa)}/</span>` : ''}
          ${flipped ? `<span class="voc-mean">${escapeHtml(w.vi)}</span>
            ${w.exEn ? `<span class="voc-ex"><span lang="en">${exHtml(w.exEn, w.en)}</span>${speech.ok() ? sayBtn(w.exEn, t('voc.listenEx'), 'small') : ''}</span><span class="voc-exvi">${escapeHtml(w.exVi)}</span>` : ''}`
            : `<span class="voc-tap">${icon('hand', 16)}${escapeHtml(t('voc.tapToFlip'))}</span>`}
        </div>
        ${speech.ok() ? sayBtn(w.en, t('voc.listen'), 'big') : ''}
      </div>
      <div class="voc-cardnav">
        <button type="button" class="btn btn-lg" data-act="prev" ${i === 0 ? 'disabled' : ''}>${icon('chevronLeft', 18)}<span>${escapeHtml(t('voc.prev'))}</span></button>
        <div class="voc-dots">${dots}</div>
        ${i < words.length - 1
          ? `<button type="button" class="btn btn-lg btn-primary" data-act="next">${escapeHtml(t('voc.next'))}${icon('chevronRight', 18)}</button>`
          : `<button type="button" class="btn btn-lg btn-primary" data-act="tab" data-tab="quiz">${icon('target', 18)}<span>${escapeHtml(t('voc.toQuiz'))}</span></button>`}
      </div>
      <ul class="voc-list">${list}</ul>
    </div>`;
  }

  // ---------------------------------------------------------------- luyện tập
  newQuiz() {
    const words = vocabFor(this.state.id);
    const pool = sessionsOf(this.opts.track).filter((s) => s.lesson.id !== this.state.id).flatMap((s) => vocabFor(s.lesson.id));
    const qs = buildQuiz(words, { listen: speech.ok(), pool, rand: this.opts.rand });
    this.state.quiz = { qs, i: 0, correct: 0, answered: null, done: false, result: null };
  }

  quizHtml() {
    const qz = this.state.quiz;
    if (!qz) return '';
    if (qz.done) {
      const { correct, total, stars: st, improved } = qz.result;
      return `<div class="voc-result" role="status">
        <div class="voc-rstars">${stars(st, 40)}</div>
        <h2>${escapeHtml(t(st === 3 ? 'voc.r3' : st === 2 ? 'voc.r2' : st === 1 ? 'voc.r1' : 'voc.r0'))}</h2>
        <p>${escapeHtml(t('voc.score', { c: correct, n: total }))}${improved ? ` · ${escapeHtml(t('voc.newBest'))}` : ''}</p>
        ${qz.wrong.length ? `<div class="voc-review"><h3>${escapeHtml(t('voc.review'))}</h3><ul>${qz.wrong.map((w) => `<li><b lang="en">${escapeHtml(w.en)}</b><span>${escapeHtml(w.vi)}</span>${speech.ok() ? sayBtn(w.en, t('voc.listen')) : ''}</li>`).join('')}</ul></div>` : ''}
        <div class="voc-ractions">
          <button type="button" class="btn btn-lg btn-primary" data-act="retry">${icon('reset', 18)}<span>${escapeHtml(t('voc.retry'))}</span></button>
          <button type="button" class="btn btn-lg" data-act="tab" data-tab="cards">${icon('list', 18)}<span>${escapeHtml(t('voc.backCards'))}</span></button>
          <button type="button" class="btn btn-lg" data-act="list">${icon('chevronLeft', 18)}<span>${escapeHtml(t('voc.allSessions'))}</span></button>
        </div>
      </div>`;
    }
    const q = qz.qs[qz.i];
    const ans = qz.answered;
    const head = `<div class="voc-qhead"><span>${escapeHtml(t('voc.qOf', { i: qz.i + 1, n: qz.qs.length }))}</span>
      <span class="voc-qbar" role="progressbar" aria-valuemin="0" aria-valuemax="${qz.qs.length}" aria-valuenow="${qz.i}"><i style="width:${Math.round(qz.i / qz.qs.length * 100)}%"></i></span>
      <span class="voc-qscore">${icon('check', 16)}${qz.correct}</span></div>`;
    let ask = '';
    if (q.type === 'meaning') ask = `<p class="voc-qtext">${escapeHtml(t('voc.q.meaning'))}</p><div class="voc-qword"><b lang="en">${escapeHtml(q.prompt)}</b>${speech.ok() ? sayBtn(q.prompt, t('voc.listen')) : ''}</div>`;
    else if (q.type === 'word') ask = `<p class="voc-qtext">${escapeHtml(t('voc.q.word'))}</p><div class="voc-qword vi"><b>${escapeHtml(q.prompt)}</b></div>`;
    else if (q.type === 'listen') ask = `<p class="voc-qtext">${escapeHtml(t('voc.q.listen'))}</p><div class="voc-qword"><button type="button" class="btn btn-lg voc-listen" data-say="${escapeHtml(q.prompt)}">${icon('sound', 22)}<span>${escapeHtml(t('voc.playAgain'))}</span></button></div>`;
    else ask = `<p class="voc-qtext">${escapeHtml(t('voc.q.spell'))}</p><div class="voc-qword vi"><b>${escapeHtml(q.prompt)}</b></div><p class="voc-hint" lang="en" aria-label="${escapeHtml(t('voc.hint'))}">${escapeHtml(q.hint)}</p>`;
    let body;
    if (q.type === 'spell') {
      const state = ans ? (ans.ok ? 'ok' : 'bad') : '';
      body = `<form class="voc-spell ${state}" autocomplete="off">
        <input class="voc-input" lang="en" spellcheck="false" autocapitalize="off" aria-label="${escapeHtml(t('voc.typeHere'))}" placeholder="${escapeHtml(t('voc.typeHere'))}" value="${escapeHtml(ans ? ans.given : '')}" ${ans ? 'readonly' : ''}>
        ${ans ? '' : `<button type="submit" class="btn btn-lg btn-primary">${icon('check', 18)}<span>${escapeHtml(t('voc.check'))}</span></button>`}
      </form>`;
    } else {
      body = `<div class="voc-choices">${q.choices.map((c, k) => {
        const cls = ans ? (c === q.answer ? 'ok' : (c === ans.given ? 'bad' : 'dim')) : '';
        return `<button type="button" class="voc-choice ${cls}" data-act="choose" data-k="${k}" ${ans ? 'disabled' : ''} ${q.type === 'meaning' ? '' : 'lang="en"'}><span class="voc-key">${k + 1}</span><span>${escapeHtml(c)}</span></button>`;
      }).join('')}</div>`;
    }
    const fb = ans ? `<div class="voc-feedback ${ans.ok ? 'ok' : 'bad'}" role="status">${icon(ans.ok ? 'check' : 'alert', 20)}
      <span>${ans.ok ? escapeHtml(t('voc.right')) : `${escapeHtml(t('voc.wrong'))} <b lang="en">${escapeHtml(q.word.en)}</b> = ${escapeHtml(q.word.vi)}`}</span>
      <button type="button" class="btn btn-lg btn-primary voc-go" data-act="nextq">${escapeHtml(t(qz.i + 1 < qz.qs.length ? 'voc.nextQ' : 'voc.finish'))}${icon('chevronRight', 18)}</button></div>` : '';
    return `<div class="voc-quiz" data-type="${q.type}">${head}<div class="voc-qcard">${ask}${body}</div>${fb}</div>`;
  }

  focusQuiz() {
    const qz = this.state.quiz;
    if (!qz || qz.done) return;
    const q = qz.qs[qz.i];
    if (qz.answered) { const b = this.root.querySelector('.voc-go'); if (b) b.focus(); return; }
    if (q.type === 'spell') { const inp = this.root.querySelector('.voc-input'); if (inp) inp.focus(); }
    if (q.type === 'listen' && !qz.spoken) { qz.spoken = true; setTimeout(() => speech.say(q.prompt), 250); }
  }

  answer(given) {
    const qz = this.state.quiz;
    if (!qz || qz.answered || qz.done) return;
    const q = qz.qs[qz.i];
    const ok = checkAnswer(q, given);
    if (ok) qz.correct++;
    else if (!(qz.wrong || (qz.wrong = [])).includes(q.word)) qz.wrong.push(q.word);
    qz.answered = { given, ok };
    if (q.type !== 'meaning' && speech.ok()) speech.say(q.word.en);
    this.render();
  }

  submitSpell() {
    const inp = this.root.querySelector('.voc-input');
    if (!inp || !inp.value.trim()) { if (inp) inp.focus(); return; }
    this.answer(inp.value);
  }

  nextQuestion() {
    const qz = this.state.quiz;
    if (!qz || !qz.answered) return;
    qz.wrong = qz.wrong || [];
    if (qz.i + 1 < qz.qs.length) { qz.i++; qz.answered = null; qz.spoken = false; this.render(); return; }
    const total = qz.qs.length;
    const res = recordVocab(this.opts.progress, this.state.id, { correct: qz.correct, total, seen: true });
    qz.done = true;
    qz.result = { correct: qz.correct, total, stars: starsFor(qz.correct, total), improved: res.improved };
    if (this.opts.onSave) this.opts.onSave(this.opts.progress, { id: this.state.id, stars: qz.result.stars });
    this.render();
  }

  // ---------------------------------------------------------------- sự kiện
  onClick(e) {
    const say = e.target.closest('[data-say]');
    if (say && this.root.contains(say)) { e.stopPropagation(); speech.say(say.dataset.say); return; }
    const b = e.target.closest('[data-act]');
    if (!b || !this.root.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    const words = this.state.id ? vocabFor(this.state.id) : [];
    if (act === 'home') { if (this.opts.onHome) this.opts.onHome(); }
    else if (act === 'list') this.showList();
    else if (act === 'session') { if (b.getAttribute('aria-disabled') === 'true') { if (!this.unlocked(b.dataset.id) && this.opts.onLocked) this.opts.onLocked(b.dataset.id); return; } this.open(b.dataset.id); }
    else if (act === 'tab') { this.state.tab = b.dataset.tab; if (b.dataset.tab === 'quiz') this.newQuiz(); else this.markSeen(); this.render(); }
    else if (act === 'flip') { this.state.flipped = !this.state.flipped; this.render(); }
    else if (act === 'card') { this.state.card = Number(b.dataset.i) || 0; this.state.flipped = false; this.render(); }
    else if (act === 'prev') { this.state.card = Math.max(0, this.state.card - 1); this.state.flipped = false; this.render(); }
    else if (act === 'next') { this.state.card = Math.min(words.length - 1, this.state.card + 1); this.state.flipped = false; if (this.state.card === words.length - 1) this.markSeen(); this.render(); }
    else if (act === 'choose') { const qz = this.state.quiz; this.answer(qz.qs[qz.i].choices[Number(b.dataset.k)]); }
    else if (act === 'nextq') this.nextQuestion();
    else if (act === 'retry') { this.newQuiz(); this.render(); }
  }

  // phím tắt: ← → lật thẻ / chuyển thẻ, phím cách lật thẻ, 1–4 chọn đáp án, Enter câu tiếp
  onKey(e) {
    if (this.state.screen !== 'session' || e.ctrlKey || e.metaKey || e.altKey) return false;
    const typing = e.target && e.target.classList && e.target.classList.contains('voc-input');
    if (this.state.tab === 'cards') {
      const words = vocabFor(this.state.id);
      if (e.key === 'ArrowRight' && this.state.card < words.length - 1) { this.state.card++; this.state.flipped = false; if (this.state.card === words.length - 1) this.markSeen(); this.render(); return true; }
      if (e.key === 'ArrowLeft' && this.state.card > 0) { this.state.card--; this.state.flipped = false; this.render(); return true; }
      if ((e.key === ' ' || e.key === 'Enter') && e.target.closest && e.target.closest('.voc-card')) { this.state.flipped = !this.state.flipped; this.render(); const c = this.root.querySelector('.voc-card'); if (c) c.focus(); return true; }
      return false;
    }
    const qz = this.state.quiz;
    if (!qz || qz.done || typing) return false;
    if (qz.answered && e.key === 'Enter') { this.nextQuestion(); return true; }
    const q = qz.qs[qz.i];
    if (!qz.answered && q.choices && /^[1-4]$/.test(e.key)) { const c = q.choices[Number(e.key) - 1]; if (c !== undefined) { this.answer(c); return true; } }
    return false;
  }

  markSeen() {
    if (!this.state.id) return;
    const v = this.opts.progress.vocab && this.opts.progress.vocab[this.state.id];
    if (v && v.seen) return;
    recordVocab(this.opts.progress, this.state.id, { seen: true });
    if (this.opts.onSave) this.opts.onSave(this.opts.progress, { id: this.state.id });
  }
}
