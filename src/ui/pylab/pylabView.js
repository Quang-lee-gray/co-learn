// Khu lập trình Level 3 (Python thuần — thuật toán + rùa vẽ). Hai chế độ:
//   dự án tự do (openProject): trình soạn + bảng kết quả (+ khung vẽ khi dùng turtle)
//   bài học (openLesson): thêm cột đề bài (ví dụ, gợi ý, tiêu chí sao), nút Nộp bài (chấm bằng bộ test / so hình)
// Chạy thử: chọn "Ví dụ n" để chạy với dữ liệu vào của ví dụ (so luôn với kết quả đúng), hoặc "Tự gõ" để nhập khi chương trình hỏi.
import { t, getLang, fmtNum } from '../i18n.js';
import { icon } from '../icons.js';
import { codeLang, codeLangToggle } from '../codeLang.js';
import { escapeHtml, richText, toast, confirmDialog } from '../dialogs.js';
import { PyEditor } from '../pyeditor.js';
import { ConsolePanel } from '../consolePanel.js';
import { TurtleView } from './turtleView.js';
import { PyRunner } from '../../pylab/pyRunner.js';
import { gradePy, lessonCases, normalizeOutput } from '../../pylab/grade.js';
import { friendlyError, friendlyDiagnostic, tracebackContext } from '../../lang/friendly.js';
import { lintPython } from '../../lang/lint.js';
import { lessonNumber, chapterNumber } from '../../data/lessonRegistry.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const starsHtml = (n, size = 16) => [1, 2, 3].map((i) => icon(i <= n ? 'starFill' : 'star', size)).join('');
export const PY_PROJECT_STARTER = { vi: '# Chương trình Python của em\nten = input("Em tên là gì? ")\nprint("Xin chào, " + ten + "!")\n', en: '# Your Python program\nname = input("What is your name? ")\nprint("Hello, " + name + "!")\n' };

export class PyLabView {
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.lesson = null;
    this.project = null;
    this.preview = false;
    this.inputSel = 'type';  // 'type' (tự gõ) | số thứ tự ví dụ
    this.hintsShown = 0;
    this.best = 0;
    this.raf = 0;
    this.runner = null;
    this.lastT = 0;
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('change', (e) => this.onChange(e));
    root.addEventListener('input', (e) => { if (e.target.matches('.pl-name')) { this.project.name = e.target.value.slice(0, 80); this.deps.onChange(); } });
  }

  // ------------------------------------------------------------ mở
  openProject(p) {
    this.lesson = null;
    this.preview = false;
    this.project = p;
    this.mount(p.python && p.python.trim() ? p.python : PY_PROJECT_STARTER[getLang()] || PY_PROJECT_STARTER.vi);
  }

  // work: code đã lưu (hoặc null). opts: { stars, hints, preview }
  openLesson(lesson, work, opts = {}) {
    this.lesson = lesson;
    this.project = null;
    this.preview = !!opts.preview;
    this.best = opts.stars || 0;
    this.hintsShown = Math.min(lesson.hints.length, opts.hints || 0);
    const hasInput = lesson.examples.some((e) => e.input);
    this.inputSel = hasInput ? '0' : 'type';
    const code = this.preview ? lesson.solution.python : (work !== null && work !== undefined ? work : lesson.starter.python);
    this.mount(code);
  }

  mount(code) {
    this.stopRun();
    const lang = getLang();
    const L = this.lesson;
    this.root.innerHTML = `<div class="pl${L ? ' pl-lesson' : ''}">
      <div class="pl-bar">${this.barHtml(lang)}</div>
      <div class="pl-body">
        ${L ? `<aside class="pl-task" aria-label="${escapeHtml(t('pl.task'))}">${this.taskHtml(lang)}</aside>` : ''}
        <section class="pl-code">
          <div class="pane-title">${icon('python', 18)}<span>${escapeHtml(t('pl.code'))}</span>
            <span class="pane-actions">${codeLangToggle()}<button class="btn btn-icon btn-ghost btn-sm" data-act="fontDown" title="${escapeHtml(t('code.fontDown'))}" aria-label="${escapeHtml(t('code.fontDown'))}">A−</button><button class="btn btn-icon btn-ghost btn-sm" data-act="fontUp" title="${escapeHtml(t('code.fontUp'))}" aria-label="${escapeHtml(t('code.fontUp'))}">A+</button></span></div>
          <div class="pl-editor"></div>
          <div class="py-status pl-status" data-state="ok"></div>
        </section>
        <section class="pl-out">
          <div class="pl-canvas-wrap" hidden>
            <div class="pane-title">${icon('pen', 18)}<span>${escapeHtml(t('pl.canvas'))}</span>
              ${L && L.graphics ? `<label class="pl-ghost"><input type="checkbox" data-act="ghost" checked> ${escapeHtml(t('pl.showTarget'))}</label>` : ''}
              <span class="pl-coords" aria-live="off"></span></div>
            <div class="pl-canvas-box"><canvas class="pl-canvas" aria-label="${escapeHtml(t('pl.canvas'))}"></canvas></div>
          </div>
          <div class="pl-console">
            <div class="pane-title">${icon('terminal', 18)}<span>${escapeHtml(t('pl.output'))}</span>
              <span class="pane-actions"><button class="btn btn-icon btn-ghost btn-sm" data-act="clear" title="${escapeHtml(t('console.clear'))}" aria-label="${escapeHtml(t('console.clear'))}">${icon('trash', 16)}</button></span></div>
            <div class="console-list pl-console-list" role="log" aria-live="polite"></div>
          </div>
        </section>
      </div>
    </div>`;
    this.editor = new PyEditor(this.root.querySelector('.pl-editor'), {
      doc: code, lang: codeLang(), pylab: true, ariaLabel: t('code.pyLabel'),
      onChange: () => { if (this.project) this.project.python = this.editor.getDoc(); if (!this.preview) this.deps.onChange(); },
      onDiagnostics: (list) => this.updateStatus(list),
    });
    try { this.updateStatus(lintPython(code, { pylab: true })); } catch (_) { /* bỏ qua */ }
    this.applyFont();
    this.console = new ConsolePanel(this.root.querySelector('.pl-console-list'), { onLink: (target) => { if (target.line) this.editor.focusLine(target.line, 0); } });
    this.view = new TurtleView(this.root.querySelector('.pl-canvas'));
    const canvas = this.root.querySelector('.pl-canvas');
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      const p = this.view.toWorld(e.clientX - r.left, e.clientY - r.top);
      this.root.querySelector('.pl-coords').textContent = `x ${p.x}, y ${p.y}`;
    });
    canvas.addEventListener('pointerleave', () => { this.root.querySelector('.pl-coords').textContent = ''; });
    this.runner = this.newRunner(null);
    this.view.setWorld(this.runner.world);
    if (L && L.graphics) {
      try { const c = lessonCases(L)[0]; this.view.setGhost(c && c.refWorld); } catch (_) { this.view.setGhost(null); }
      this.showCanvas(true);
    } else this.showCanvas(/\bturtle\b/.test(code));
    this.updateRunUI();
    this.loop();
    setTimeout(() => this.resize(), 0);
  }

  barHtml(lang) {
    const L = this.lesson;
    const title = L
      ? `<div class="pl-title"><span class="lt-level">${escapeHtml(t('lesson.badge', { level: chapterNumber(L.level), n: lessonNumber(L) }))}</span><span class="lt-name">${escapeHtml(pick(L.title, lang))}</span><span class="pl-best" title="${escapeHtml(t('pl.best'))}">${starsHtml(this.best, 15)}</span></div>`
      : `<div class="pl-title"><input class="pl-name project-name" value="${escapeHtml(this.project.name || '')}" maxlength="80" aria-label="${escapeHtml(t('project.nameLabel'))}"></div>`;
    const ex = L ? L.examples.filter((e) => e.input) : [];
    const sel = ex.length ? `<label class="pl-input-sel">${icon('terminal', 16)}<select data-act="inputSel" aria-label="${escapeHtml(t('pl.inputFrom'))}">
        ${ex.map((e, i) => `<option value="${i}" ${String(i) === this.inputSel ? 'selected' : ''}>${escapeHtml(t('pl.runExample', { n: i + 1 }))}</option>`).join('')}
        <option value="type" ${this.inputSel === 'type' ? 'selected' : ''}>${escapeHtml(t('pl.runTyped'))}</option></select></label>` : '';
    return `${title}
      <div class="pl-actions">
        ${sel}
        <button class="btn btn-run" data-act="run" title="${escapeHtml(t('run.runTip'))}">${icon('play')}<span class="btn-label">${escapeHtml(t('run.run'))}</span></button>
        <button class="btn btn-stop" data-act="stop" disabled>${icon('stop')}<span class="btn-label">${escapeHtml(t('run.stop'))}</span></button>
        ${L ? `<button class="btn btn-primary pl-submit" data-act="submit">${icon('check')}<span class="btn-label">${escapeHtml(t('pl.submit'))}</span></button>` : ''}
        ${!L ? `<button class="btn btn-ghost" data-act="projects">${icon('folder', 18)}<span class="btn-label">${escapeHtml(t('home.projects'))}</span></button>` : ''}
        ${L && this.preview ? `<button class="btn btn-toggle active" data-act="exitPreview">${icon('eyeOff', 18)}<span class="btn-label">${escapeHtml(t('lesson.previewExit'))}</span></button>` : ''}
        ${L && !this.preview && this.deps.teacher() ? `<button class="btn btn-ghost" data-act="solution">${icon('eye', 18)}<span class="btn-label">${escapeHtml(t('tv.viewSolution'))}</span></button>` : ''}
        ${L && !this.preview ? `<button class="btn btn-icon btn-ghost" data-act="restart" title="${escapeHtml(t('lesson.restart'))}" aria-label="${escapeHtml(t('lesson.restart'))}">${icon('reset', 18)}</button>` : ''}
      </div>`;
  }

  taskHtml(lang) {
    const L = this.lesson;
    let cases = [];
    try { cases = lessonCases(L); } catch (_) { cases = []; }
    const examples = L.graphics ? '' : L.examples.map((e, i) => {
      const out = e.output !== null ? e.output : ((cases[i] && cases[i].output) || '');
      return `<div class="pl-ex"><div class="pl-ex-h">${escapeHtml(t('pl.example', { n: i + 1 }))}</div>
        <div class="pl-ex-grid"><div><small>${escapeHtml(t('pl.input'))}</small><pre>${escapeHtml(e.input || t('pl.noInput'))}</pre></div>
        <div><small>${escapeHtml(t('pl.expected'))}</small><pre>${escapeHtml(normalizeOutput(out))}</pre></div></div></div>`;
    }).join('');
    const crit = (n, list) => list.map((c) => `<li>${starsHtml(n, 13)}<span>${richText(this.checkLabel(c, lang))}</span></li>`).join('');
    const hints = L.hints.map((h, i) => (i < this.hintsShown
      ? `<li class="pl-hint open"><b>${escapeHtml(t('lesson.hint', { n: i + 1 }))}</b> ${richText(pick(h, lang))}</li>` : '')).join('');
    const more = this.hintsShown < L.hints.length ? `<button class="btn btn-sm btn-toggle" data-act="hint">${icon('bulb', 16)}<span>${escapeHtml(t('lesson.hint', { n: this.hintsShown + 1 }))}</span></button>` : '';
    return `<div class="pl-task-in">
      <h3 class="pl-h">${escapeHtml(t('pl.goal'))}</h3>
      <div class="pl-goal">${richText(pick(L.goal, lang))}</div>
      ${examples}
      <details class="pl-intro" open><summary>${icon('bulb', 16)}${escapeHtml(t('pl.learn'))}</summary><div>${richText(pick(L.intro, lang))}</div></details>
      <h3 class="pl-h">${escapeHtml(t('pl.criteria'))}</h3>
      <ul class="pl-crit">
        <li>${starsHtml(1, 13)}<span>${escapeHtml(t(L.graphics ? 'pl.critDrawing' : 'pl.critTests', { n: (cases.length || 1) }))}</span></li>
        ${crit(2, L.stars2)}${crit(3, L.stars3)}
      </ul>
      <h3 class="pl-h">${escapeHtml(t('pl.hints'))}</h3>
      <ul class="pl-hints">${hints}</ul>${more}
      <div class="pl-comments"><button type="button" class="btn btn-sm btn-ghost lc-jump-comments" data-scroll-comments>${icon('bubble', 16)}<span>${escapeHtml(t('cm.jump'))}</span></button></div>
    </div>`;
  }

  checkLabel(c, lang) {
    if (c.type === 'mustUse') return t('pl.critUse', { what: c.features.map((f) => '`' + ({ loop: 'for / while', function: 'def', list: 'list', variable: t('pl.feature.variable'), nested_loop: t('pl.feature.nested') }[f] || f) + '`').join(', ') });
    if (c.type === 'maxLines') return t('pl.critLines', { n: c.count });
    if (c.type === 'mustCall') return t('pl.critCall', { name: '`' + c.name + '()`' });
    void lang;
    return c.type;
  }

  // ------------------------------------------------------------ chạy
  newRunner(stdin) {
    return new PyRunner({
      stdin, animate: true,
      onOutput: (text) => this.console.write(text),
      onEcho: (text) => this.console.echoInput(text),
      onInput: () => this.console.requestInput((v) => this.runner.provideInput(v)),
      onError: (err) => this.showError(err),
      onState: () => this.updateRunUI(),
      onFinish: () => this.onFinish(),
    });
  }

  run() {
    if (!this.editor) return;
    this.deps.onRun && this.deps.onRun();
    this.stopRun();
    const src = this.editor.getDoc();
    this.source = src;
    this.console.clear();
    this.editor.setErrorLine(0);
    if (!src.trim()) { this.console.info(t('console.emptyPython')); return; }
    const L = this.lesson;
    const ex = L && this.inputSel !== 'type' ? L.examples.filter((e) => e.input)[Number(this.inputSel)] : null;
    this.example = ex || null;
    this.runner = this.newRunner(ex ? ex.input.replace(/\n$/, '').split('\n') : null);
    this.view.setWorld(this.runner.world);
    this.console.info(ex ? t('pl.runningExample', { n: Number(this.inputSel) + 1 }) : t('pl.running'));
    for (const d of (() => { try { return lintPython(src, { pylab: true }).filter((x) => x.severity === 'warning').slice(0, 2); } catch (_) { return []; } })()) {
      this.console.note(friendlyDiagnostic(d, codeLang()).message, d.line);
    }
    this.runner.start(src);
    this.lastT = performance.now();
    this.updateRunUI();
  }

  stopRun() {
    if (this.runner && this.runner.isActive()) this.runner.stop();
    if (this.console) this.console.cancelInput();
  }

  onFinish() {
    const ex = this.example;
    if (ex && this.lesson && !this.lesson.graphics) {
      let expected = ex.output;
      if (expected === null) { try { expected = lessonCases(this.lesson).find((c) => c.input === ex.input).output; } catch (_) { expected = ''; } }
      const ok = normalizeOutput(this.runner.output) === normalizeOutput(expected);
      this.console.addMessage(ok ? 'success' : 'warn', ok ? 'check' : 'alert', ok
        ? richText(t('pl.exampleOk'))
        : `${escapeHtml(t('pl.exampleBad'))}<pre class="pl-diff-pre">${escapeHtml(normalizeOutput(expected))}</pre>`);
    } else this.console.success(t('console.finished', { time: fmtNum(this.runner.world.tick / 60, 1) }));
  }

  showError(err) {
    const lang = getLang();
    const fe = friendlyError(err, lang);
    const lines = (this.source || '').split('\n');
    const snippet = fe.line ? { line: fe.line, text: lines[fe.line - 1] || '', col: err.isPySyntaxError ? fe.col : null } : null;
    this.console.error(fe, { line: fe.line, snippet, context: tracebackContext(err, lang) });
    if (fe.line) this.editor.setErrorLine(fe.line);
  }

  updateRunUI() {
    if (!this.root.querySelector('.pl-bar')) return;
    const r = this.runner;
    const active = r && r.isActive();
    this.root.querySelector('[data-act="stop"]').disabled = !active;
    this.root.querySelector('.pl').dataset.run = r ? r.state : 'idle';
    if (!active && this.editor) this.editor.setRunLine(0);
    // hết chạy (xong / lỗi / dừng): bỏ ô nhập đang chờ
    if (!active && this.console) this.console.cancelInput();
  }

  updateStatus(list) {
    const el = this.root.querySelector('.pl-status');
    if (!el) return;
    const errors = list.filter((d) => d.severity === 'error');
    const d = errors[0] || list[0];
    if (!d) { el.dataset.state = 'ok'; el.innerHTML = `${icon('check', 15)}<span class="py-status-text">${escapeHtml(t('py.ok'))}</span>`; delete el.dataset.line; return; }
    const fe = friendlyDiagnostic(d, codeLang());
    el.dataset.state = errors.length ? 'error' : 'warning';
    el.dataset.line = d.line;
    el.innerHTML = `${icon('alert', 15)}<span class="py-status-text"><b>${escapeHtml(t('console.lineLink', { line: d.line }))}:</b> ${richText(fe.message)}${fe.hint ? ' ' + richText(fe.hint) : ''}</span>`;
  }

  showCanvas(on) {
    const wrap = this.root.querySelector('.pl-canvas-wrap');
    if (!wrap || wrap.hidden === !on) return;
    wrap.hidden = !on;
    this.root.querySelector('.pl-out').classList.toggle('with-canvas', on);
    setTimeout(() => this.resize(), 0);
  }

  loop() {
    cancelAnimationFrame(this.raf);
    const step = (now) => {
      if (!this.root.isConnected || !this.editor) return;
      const dt = now - (this.lastT || now);
      this.lastT = now;
      const r = this.runner;
      if (r && r.state === 'running') {
        r.advance(dt, 1);
        const line = r.currentLine();
        if (line !== this.runLine) { this.runLine = line; this.editor.setRunLine(line); }
      }
      if (r && r.world.used) this.showCanvas(true);
      this.console.flush();
      this.view.frame();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  // ------------------------------------------------------------ chấm bài
  submit() {
    const L = this.lesson;
    if (!L) return;
    this.stopRun();
    const src = this.editor.getDoc();
    this.source = src;
    this.console.clear();
    const busy = this.console.info(t('pl.grading'));
    const btn = this.root.querySelector('[data-act="submit"]');
    btn.disabled = true;
    // nhường một khung hình cho giao diện hiện "Đang chấm…"
    setTimeout(() => {
      let res;
      try { res = gradePy(L, src); } catch (e) { res = null; this.console.warn(String(e && e.message || e)); }
      btn.disabled = false;
      busy.remove();
      if (!res) return;
      this.showResult(res);
      if (L.graphics) {
        const last = res.cases[res.cases.length - 1];
        if (last && last.world) { this.runner = this.newRunner(null); this.runner.world = last.world; this.view.setWorld(last.world); this.showCanvas(true); }
      }
      this.deps.onGraded(L, res, src);
    }, 30);
  }

  showResult(res) {
    const L = this.lesson;
    const lang = getLang();
    const row = (c, i) => {
      const label = t(c.hidden ? 'pl.testHidden' : 'pl.testN', { n: i + 1 });
      if (c.ok) return `<li class="ok">${icon('check', 15)}<span>${escapeHtml(label)}</span></li>`;
      let why = '';
      if (c.timedOut) why = t('pl.whyTimeout', { s: L.timeLimit });
      else if (c.error) { const fe = friendlyError(c.error, lang); why = `${fe.title}: ${fe.message}`; }
      else if (L.graphics) why = t('pl.whyDrawing');
      else why = t('pl.whyWrong');
      const detail = L.graphics ? '' : `<div class="pl-diff">
          <div><small>${escapeHtml(t('pl.input'))}</small><pre>${escapeHtml(c.input || t('pl.noInput'))}</pre></div>
          <div><small>${escapeHtml(t('pl.expected'))}</small><pre>${escapeHtml(normalizeOutput(c.expected))}</pre></div>
          <div><small>${escapeHtml(t('pl.got'))}</small><pre>${escapeHtml(normalizeOutput(c.got) || '—')}</pre></div></div>`;
      return `<li class="bad">${icon('close', 15)}<span>${escapeHtml(label)}<small>${richText(why)}</small>${detail}</span></li>`;
    };
    const head = res.passed
      ? `<div class="msg-title res-title">${escapeHtml(t('grade.passed', { stars: res.stars }))} <span class="res-stars">${starsHtml(res.stars)}</span></div>`
      : `<div class="msg-title res-title">${escapeHtml(t('grade.failed'))}</div>`;
    let html = `${head}<ul class="res-list pl-res">${res.cases.map(row).join('')}${res.cases.length < res.total ? `<li class="skip">${icon('lock', 15)}<span>${escapeHtml(t('pl.testsLeft', { n: res.total - res.cases.length }))}</span></li>` : ''}</ul>`;
    if (res.passed && res.stars < 3) {
      const more = [...res.items.stars2, ...res.items.stars3];
      html += `<div class="res-more">${escapeHtml(t('grade.moreStars'))}</div><ul class="res-list">${more.map((x) => `<li class="${x.ok ? 'ok' : 'bad'}">${icon(x.ok ? 'check' : 'close', 15)}<span>${richText(this.checkLabel(x.check, lang))}</span></li>`).join('')}</ul>`;
    }
    if (!res.passed) html += `<div class="msg-hint">${escapeHtml(t('grade.tryHint'))}</div>`;
    this.console.addMessage('result ' + (res.passed ? 'pass' : 'fail'), res.passed ? 'starFill' : 'target', html);
    if (res.cases.some((c) => c.error && c.error.line)) {
      const e = res.cases.find((c) => c.error && c.error.line).error;
      this.editor.setErrorLine(e.line);
    }
  }

  renderBest(stars) {
    this.best = stars;
    const el = this.root.querySelector('.pl-best');
    if (el) el.innerHTML = starsHtml(stars, 15);
  }

  // ------------------------------------------------------------ sự kiện
  async onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || !this.root.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    switch (act) {
      case 'run': this.run(); break;
      case 'stop': if (this.runner && this.runner.isActive()) { this.runner.stop(); this.console.info(t('console.stopped')); } break;
      case 'submit': this.submit(); break;
      case 'clear': this.console.clear(); break;
      case 'fontUp': this.deps.fontSize(+1); this.applyFont(); break;
      case 'fontDown': this.deps.fontSize(-1); this.applyFont(); break;
      case 'projects': this.deps.projects(); break;
      case 'solution': this.deps.solution(); break;
      case 'exitPreview': this.deps.exitPreview(); break;
      case 'hint': {
        this.hintsShown = Math.min(this.lesson.hints.length, this.hintsShown + 1);
        this.deps.onHint(this.lesson, this.hintsShown);
        this.root.querySelector('.pl-task').innerHTML = this.taskHtml(getLang());
        break;
      }
      case 'restart': {
        const okGo = await confirmDialog(t('lesson.restartTitle'), t('lesson.restartBody'));
        if (!okGo) return;
        this.editor.setDoc(this.lesson.starter.python);
        this.deps.onChange();
        break;
      }
      case 'ghost': break;
      default: break;
    }
  }

  onChange(e) {
    if (e.target.matches('[data-act="inputSel"]')) this.inputSel = e.target.value;
    if (e.target.matches('[data-act="ghost"]')) { this.view.showGhost = e.target.checked; this.view.dirty = true; }
  }

  applyFont() {
    const el = this.root.querySelector('.pl-editor');
    if (el) el.style.setProperty('--code-size', this.deps.codeFontSize() + 'px');
    if (this.editor) this.editor.refreshLayout();
  }

  // ------------------------------------------------------------ dùng chung với main.js
  code() { return this.editor ? this.editor.getDoc() : ''; }
  collect() { if (this.project && this.editor) this.project.python = this.editor.getDoc(); }
  resize() { if (this.view && !this.root.querySelector('.pl-canvas-wrap').hidden) this.view.resize(); if (this.editor) this.editor.refreshLayout(); }
  leave() { this.stopRun(); cancelAnimationFrame(this.raf); }
  isRunning() { return !!(this.runner && this.runner.isActive()); }
  stop() { if (this.isRunning()) { this.runner.stop(); this.console.info(t('console.stopped')); } }
  // ngôn ngữ lập trình đổi (nút VI / EN): thông báo lỗi / gợi ý của trình soạn đổi theo, bài đang làm giữ nguyên
  refreshCodeLang() {
    if (this.editor) this.editor.setLang(codeLang());
  }

  setLang() { if (this.lesson) this.openLesson(this.lesson, this.code(), { stars: this.best, hints: this.hintsShown, preview: this.preview }); else if (this.project) { this.collect(); this.openProject(this.project); } }
  thumb() { return this.view && this.runner && this.runner.world.used ? this.view.toDataURL() : null; }
  toast(msg, kind) { toast(msg, kind); }
}
