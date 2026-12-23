// Giao diện sân khấu (Level 2 – Scratch): khu soạn khối của nhân vật đang chọn (thẻ Kịch bản / Trang phục / Âm thanh),
// sân khấu (chạy / dừng, bấm chuột, bấm phím, kéo nhân vật), bảng nhân vật, phông nền, thẻ bài học + máy chấm.
// Chế độ: 'project' (dự án của em), 'lesson' (bài học), 'author' (giáo viên soạn dự án khởi đầu / lời giải của bài).
import { t, getLang } from '../i18n.js';
import { lookFromSettings } from '../blocks/blockLook.js';
import { codeLang, codeLangToggle } from '../codeLang.js';
import { icon } from '../icons.js';
import { escapeHtml, richText, openModal, toast, confirmDialog } from '../dialogs.js';
import { starsHtml } from '../home.js';
import { StudioEditor } from './editor.js';
import { StageCanvas, spriteThumb, spriteThumbOf, backdropThumb, costumeImageOf, backdropImage, entryUrl } from './stageCanvas.js';
import { load3D, webglSupported } from '../view3d/loader.js';
import { AssetPanels } from './assetsUi.js';
import { StageRuntime, boundsOf } from '../../studio/runtime.js';
import { gradeStage } from '../../studio/grader.js';
import { stageCheckLabel } from '../../studio/messages.js';
import { newSprite, normalizeStageProject, replaceFieldValues, SPRITE_MAX } from '../../studio/model.js';
import { SPRITES, SPRITE_IDS, BACKDROPS, BACKDROP_IDS } from '../../studio/library.js';
import { fabHtml } from './fab.js';
import { openExtensionLibrary } from './extensions.js';
import { VideoSensor, speak, stopSpeaking } from './media.js';
import { costumeList, backdropInfo, customBackdrops, customSounds } from '../../studio/assets.js';
import { FPS, STAGE_W, STAGE_H } from '../../studio/spec.js';
import { getLevel, lessonNumber, chapterNumber } from '../../data/lessonRegistry.js';
import { preloadDataSounds } from '../audio.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const KEYMAP = { ' ': 'space', Spacebar: 'space', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const clone = (o) => JSON.parse(JSON.stringify(o));
const TABS = [['code', 'puzzle', 'st.tab.code'], ['costumes', 'sparkle', 'st.tab.costumes'], ['sounds', 'sound', 'st.tab.sounds']];

export class StudioView {
  // deps: settings(), onChange(project, kind), onGraded(lesson, result), sound(name, info), soundOn(), toggleSound(), teacher(),
  //       next(lesson), nextOpen(lesson), openLesson(id), onHint(lesson, n), projects(), solution(lesson), exitPreview(lesson),
  //       authorDone(save, project), saveSettings()
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.project = null;
    this.mode = 'project';
    this.lesson = null;
    this.preview = false;
    this.rt = null;
    this.selected = null;
    this.hints = 0;
    this.result = null;
    this.collapsed = false;
    this.built = false;
    this.tab = 'code';
    this.author = null; // { purpose, title }
    this.assetsUi = new AssetPanels(this);
  }

  build() {
    if (this.built) return;
    this.built = true;
    this.root.innerHTML = `
      <div class="st-bar sc-menubar">
        <nav class="sc-menus" aria-label="Menu">
          <span class="sc-menu"><button type="button" class="sc-menu-btn" data-menu="settings" aria-haspopup="menu" aria-expanded="false">${icon('gear', 18)}<span data-label="scm.settings"></span>${icon('chevronDown', 14)}</button><div class="sc-drop" role="menu" hidden></div></span>
          <span class="sc-menu"><button type="button" class="sc-menu-btn" data-menu="file" aria-haspopup="menu" aria-expanded="false">${icon('filePlus', 18)}<span data-label="scm.file"></span>${icon('chevronDown', 14)}</button><div class="sc-drop" role="menu" hidden></div></span>
          <span class="sc-menu"><button type="button" class="sc-menu-btn" data-menu="edit" aria-haspopup="menu" aria-expanded="false">${icon('edit', 18)}<span data-label="scm.edit"></span>${icon('chevronDown', 14)}</button><div class="sc-drop" role="menu" hidden></div></span>
        </nav>
        <div class="st-title"></div>
        <span class="save-status st-save" data-state="saved" aria-live="polite"></span>
        <div class="st-author st-only-author">
          <button class="btn btn-sm btn-ghost" data-act="authorCancel" data-label="dialog.cancel"></button>
          <button class="btn btn-sm btn-primary" data-act="authorSave">${icon('save', 16)}<span data-label="ab.save"></span></button>
        </div>
        <button class="btn btn-check st-only-lesson" data-act="check" data-tip="st.checkTip">${icon('check', 18)}<span class="btn-label" data-label="st.check"></span></button>
        <span class="sc-spacer"></span>
        <button type="button" class="sc-bar-btn st-sound" data-act="sound" data-tip="stage.sound"></button>
        <button type="button" class="sc-bar-btn st-only-project" data-act="projects" data-tip="st.projectsTip">${icon('folder', 20)}<span data-label="menu.projects"></span></button>
      </div>
      <div class="st-main">
        <section class="st-lesson lesson-card lesson-col" hidden></section>
        <section class="st-code">
          <div class="st-tabbar"><nav class="st-tabs" role="tablist">${TABS.map(([id, ic, label]) => `<button role="tab" class="st-tab" data-act="tab" data-tab="${id}" aria-selected="${id === 'code'}">${icon(ic, 17)}<span data-label="${label}"></span></button>`).join('')}</nav><span class="st-look-slot"></span><span class="st-code-lang-slot"></span></div>
          <div class="st-blockly"></div>
          <div class="st-costumes-panel st-asset-panel" hidden></div>
          <div class="st-sounds-panel st-asset-panel" hidden></div>
        </section>
        <section class="st-side">
          <div class="st-stagebar">
            <button type="button" class="st-go" data-act="run" data-tip="st.runTip"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6.5 3.8l13 7.4a.9.9 0 0 1 0 1.6l-13 7.4A.9.9 0 0 1 5 19.4V4.6a.9.9 0 0 1 1.5-.8z" fill="#4CBF56" stroke="#45993D" stroke-width="1.6" stroke-linejoin="round"/></svg></button>
            <button type="button" class="st-halt" data-act="stop" disabled data-tip="st.stopTip"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M8.2 2.5h7.6l5.7 5.7v7.6l-5.7 5.7H8.2l-5.7-5.7V8.2z" fill="#EC5959" stroke="#B84848" stroke-width="1.4" stroke-linejoin="round"/></svg></button>
            <span class="sc-spacer"></span>
            <span class="st-sizes" role="group">
              <button type="button" class="st-size-btn" data-act="stageSize" data-size="small" data-tip="st.stageSmall"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="8" width="5" height="8" rx="1" fill="currentColor"/></svg></button>
              <button type="button" class="st-size-btn" data-act="stageSize" data-size="normal" data-tip="st.stageNormal"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="10" y="8" width="8" height="8" rx="1" fill="currentColor"/></svg></button>
            </span>
            <button type="button" class="st-size-btn st-full-btn" data-act="stageFull" data-tip="st.stageFull">${icon('fit', 20)}</button>
          </div>
          <div class="st-stage"><canvas class="st-canvas" tabindex="0" data-tip="st.stage"></canvas>
            <div class="st-view3d" role="group">
              <button class="st-v3d-btn st-3d-toggle" data-act="stage3d" aria-pressed="false" data-tip="st3d.toggle"><span>3D</span></button>
              <div class="st-cam3d" role="group" hidden>
                <button class="st-v3d-btn" data-act="stageCam" data-cam="front" data-tip="st3d.front">${icon('viewFront', 16)}</button>
                <button class="st-v3d-btn" data-act="stageCam" data-cam="side" data-tip="st3d.side">${icon('viewSide', 16)}</button>
                <button class="st-v3d-btn" data-act="stageCam" data-cam="top" data-tip="st3d.top">${icon('viewTop', 16)}</button>
                <button class="st-v3d-btn" data-act="stageCam" data-cam="focus" data-tip="st3d.focus">${icon('target', 16)}</button>
                <span class="st-v3d-sep" aria-hidden="true"></span>
                <button class="st-v3d-btn" data-act="stageSpin" data-dir="-1" data-tip="st3d.spinL">${icon('rotateCcw', 16)}</button>
                <button class="st-v3d-btn" data-act="stageSpin" data-dir="1" data-tip="st3d.spinR">${icon('rotateCw', 16)}</button>
                <button class="st-v3d-btn" data-act="stageTour" aria-pressed="false" data-tip="st3d.tour">${icon('loop', 16)}</button>
              </div>
            </div>
          </div>
          <div class="st-stage-info"><span class="st-coords"></span><span class="st-state"></span></div>
          <div class="st-panel">
            <div class="st-spritepane"><div class="st-props"></div><div class="st-sprites"></div><div class="st-sprite-fab"></div></div>
            <div class="st-stagepane"></div>
          </div>
        </section>
      </div>
      <input type="file" class="st-file-image" accept="image/*" hidden>
      <input type="file" class="st-file-sound" accept="audio/*" hidden>`;
    this.el = (sel) => this.root.querySelector(sel);
    this.applyTexts();
    const s = this.deps.settings();
    this.editor = new StudioEditor(this.el('.st-blockly'), { lang: codeLang(), theme: s.theme, cb: lookFromSettings(s), lookHost: this.el('.st-look-slot'), onChange: () => this.changed('blocks'), onExtensions: () => this.extensionDialog(), onRunBlock: (json, kind, root) => this.clickBlock(json, kind, root) });
    this.video = new VideoSensor();
    this.el('.st-code-lang-slot').innerHTML = codeLangToggle();
    this.editor.init();
    this.canvas = new StageCanvas(this.el('.st-canvas'));
    this.canvas.underlay = (c) => this.video.draw(c);   // camera (Cảm biến Video) sau nhân vật
    this.bind();
    this.renderView3d();
    if (s.stage3d) this.setStage3d(true);
    this.setStageSize(s.stageSize === 'small' ? 'small' : 'normal');
    document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 50));
    const loop = () => { this.frame(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------------ mở dự án / bài học / soạn bài
  prepare(project) {
    this.build();
    this.resetView();
    this.assetsUi.cancelPaint();
    this.result = null;
    this.project = normalizeStageProject(project);
    this.selected = this.project.selected || (this.project.sprites[0] && this.project.sprites[0].id);
    const sounds = customSounds(this.project.assets).map((x) => x.src);
    if (sounds.length) preloadDataSounds(sounds);
    if (!(this.project.extensions || []).includes('video')) this.video.stop();
    this.editor.setExtensions(this.project.extensions || []);
  }

  // ------------------------------------------------------------------ phần mở rộng (như Scratch)
  extensionDialog() {
    const have = this.project.extensions || [];
    openExtensionLibrary(have, (id) => {
      if (!have.includes(id)) { this.project.extensions = [...have, id]; this.changed('meta'); }
      this.setTab('code');
      this.editor.setExtensions(this.project.extensions, id);
      if (id === 'video') this.startVideo();
    });
  }

  async startVideo(state = 'on') {
    const ok = await this.video.start(state);
    if (!ok) toast(t('ext.noCamera'), 'error');
    this.canvas.dirty = true;
    return ok;
  }

  openProject(project) {
    this.mode = 'project';
    this.lesson = null;
    this.preview = false;
    this.author = null;
    this.prepare(project);
    this.editor.setAllowed(null);
    this.loadSelected();
    this.setTab('code');
    this.renderAll();
  }

  // work: dự án đang làm dở của bài (hoặc null -> code khởi đầu)
  openLesson(lesson, work, { preview = false, stars = 0, hints = 0 } = {}) {
    this.mode = 'lesson';
    this.lesson = lesson;
    this.preview = preview;
    this.author = null;
    this.best = stars;
    this.hints = hints;
    this.collapsed = false;
    this.prepare(clone(preview ? lesson.solution : (work || lesson.starter)));
    this.selected = this.project.sprites[0] && this.project.sprites[0].id;
    this.editor.setAllowed(lesson.allowed);
    this.loadSelected();
    this.setTab('code');
    this.renderAll();
  }

  // giáo viên soạn dự án khởi đầu / lời giải mẫu của bài sân khấu. lesson: bài đang soạn (để hiện điều kiện chấm và chấm thử)
  openAuthor(project, { lesson, purpose, title }) {
    this.mode = 'author';
    this.lesson = lesson;
    this.preview = false;
    this.author = { purpose, title };
    this.best = 0;
    this.hints = 0;
    this.collapsed = true;
    this.prepare(clone(project));
    this.editor.setAllowed(null);
    this.loadSelected();
    this.setTab('code');
    this.renderAll();
  }

  leave() {
    if (!this.built) return;
    this.resetView();
    this.assetsUi.cancelPaint();
    this.collect();
  }

  sprite(id = this.selected) { return this.project && this.project.sprites.find((s) => s.id === id); }

  loadSelected() { this.editor.load(this.project, this.sprite()); }

  // ghi kịch bản đang soạn vào dự án
  collect() { if (this.project && this.built) this.editor.save(this.project, this.sprite()); }

  changed(kind) {
    if (!this.project) return;
    if (kind !== 'blocks' && this.rt && !this.live) this.resetView();
    this.collect();
    if (this.mode === 'author' || (this.mode === 'lesson' && this.preview)) return;
    this.deps.onChange(this.project, this.mode === 'lesson' ? 'lesson' : 'project');
  }

  // trang phục vừa đổi (chọn, thêm, sửa, xóa)
  // keepPaint: tự lưu từ trình vẽ — chỉ vẽ lại danh sách trang phục, giữ trình vẽ đang mở
  afterCostumeChange({ keepPaint = false } = {}) {
    this.canvas.dirty = true;
    this.renderSprites();
    this.renderProps();
    if (this.tab === 'costumes') { if (keepPaint) this.assetsUi.renderCostumeList(); else this.assetsUi.renderCostumes(); }
    this.changed('props');
  }

  setTab(tab) {
    if (!this.built) return;
    const next = TABS.some((x) => x[0] === tab) ? tab : 'code';
    if (this.tab === 'costumes' && next !== 'costumes') this.assetsUi.cancelPaint(true);   // rời thẻ Trang phục: ghi nốt bản vẽ
    this.tab = next;
    this.root.querySelectorAll('.st-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === this.tab)));
    this.el('.st-blockly').hidden = this.tab !== 'code';
    this.el('.st-look-slot').hidden = this.tab !== 'code';   // nút Giao diện khối chỉ ở tab Kịch bản
    this.el('.st-costumes-panel').hidden = this.tab !== 'costumes';
    this.el('.st-sounds-panel').hidden = this.tab !== 'sounds';
    if (this.tab === 'code') setTimeout(() => this.editor.resize(), 0);
    else if (this.tab === 'costumes') this.assetsUi.renderCostumes();
    else this.assetsUi.renderSounds();
  }

  // ------------------------------------------------------------------ chạy
  // Bấm Chạy: chạy lại từ đầu (vị trí ban đầu của dự án). Sân khấu "đang chạy" tới khi bấm Dừng; dự án không có
  // kịch bản "khi bấm phím / khi bấm vào" thì tự dừng khi mọi kịch bản đã chạy xong.
  run() {
    this.collect();
    this.stop(true);
    this.result = null;
    if (this.deps.onRun) this.deps.onRun();
    this.makeRuntime();
    this.rt.start();
    this.goLive();
  }

  // Bấm vào khối (như Scratch): chạy ngay chồng khối trên nhân vật đang chọn, tiếp từ trạng thái sân khấu đang hiện
  // (chưa chạy: từ vị trí ban đầu). Khối báo giá trị: hiện giá trị trong bong bóng cạnh khối.
  clickBlock(json, kind, root) {
    if (!this.project || !this.sprite()) return;
    this.collect();
    if (!this.rt) { this.makeRuntime(); this.rt.timerStart = this.rt.time; }
    if (kind === 'reporter') { this.showReport(root, this.rt.clickEval(this.selected, json)); return; }
    if (this.deps.onRun) this.deps.onRun();
    this.rt.clickRun(this.selected, json);
    this.goLive();
  }

  showReport(root, value) {
    document.querySelectorAll('.st-report').forEach((x) => x.remove());
    let r;
    try { r = root.getSvgRoot().getBoundingClientRect(); } catch (_) { return; }
    const tip = document.createElement('div');
    tip.className = 'st-report';
    tip.setAttribute('role', 'status');
    tip.textContent = typeof value === 'boolean' ? t(value ? 'st.true' : 'st.false') : String(value);
    tip.style.left = Math.round(r.left + r.width / 2) + 'px';
    tip.style.top = Math.round(r.bottom + 8) + 'px';
    document.body.appendChild(tip);
    const off = () => { tip.remove(); document.removeEventListener('pointerdown', off, true); };
    setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
    setTimeout(off, 3500);
  }

  goLive() {
    this.inputHats = this.rt.sprites.some((sp) => sp.scripts.some((sc) => ['key', 'click', 'makey_key', 'makey_seq', 'video_motion'].includes(sc.hat)));
    this.live = true;
    this.endState = null;
    this.acc = 0;
    this.last = performance.now();
    this.canvas.dirty = true;
    this.updateRunUI();
  }

  makeRuntime() {
    this.rt = new StageRuntime(this.project, {
      seed: (Date.now() % 100000) + 1,
      onSound: (n, info, fx) => this.deps.sound(n, info, fx),
      onNote: (note, secs, inst, fx) => this.deps.note && this.deps.note(note, secs, inst, fx),
      onDrum: (n, fx) => this.deps.drum && this.deps.drum(n, fx),
      onStopSounds: () => this.deps.stopSounds && this.deps.stopSounds(),
      onAsk: (q) => this.showAsk(q),
      onSpeak: (text, o, done) => speak(text, o, done),
      onVideo: (state, tr) => { this.video.set(state, tr).then((ok) => { if (!ok && state !== 'off') toast(t('ext.noCamera'), 'error'); }); this.canvas.dirty = true; },
      video: { motion: (r) => this.video.motion(r), direction: (r) => this.video.direction(r) },
      videoState: this.video.active ? this.video.state : 'off',
      videoTransparency: this.video.transparency,
      username: this.deps.username ? this.deps.username() : '',
    });
    // dự án có Cảm biến Video mà camera chưa bật: bật camera (như Scratch bật khi mở dự án)
    if ((this.project.extensions || []).includes('video') && !this.video.active) this.startVideo().then((ok) => { if (ok && this.rt) this.rt.video.state = this.video.state; });
    this.el('.st-canvas').focus({ preventScroll: true });
  }

  // khối "hỏi … và đợi": ô nhập ở chân sân khấu như Scratch (Enter hoặc bấm ✓ để trả lời)
  showAsk(question) {
    const host = this.el('.st-stage');
    let box = host.querySelector('.st-ask');
    if (!box) {
      box = document.createElement('form');
      box.className = 'st-ask';
      box.innerHTML = '<input class="st-ask-input" autocomplete="off" spellcheck="false"><button type="submit" class="st-ask-ok" aria-label="OK">✓</button>';
      box.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = box.querySelector('input');
        const v = inp.value;
        inp.value = '';
        box.hidden = true;
        if (this.rt) this.rt.provideAnswer(v);
        this.el('.st-canvas').focus({ preventScroll: true });
        this.canvas.dirty = true;
      });
      host.appendChild(box);
    }
    const inp = box.querySelector('input');
    inp.setAttribute('aria-label', question || '?');
    inp.placeholder = '';
    box.hidden = false;
    setTimeout(() => inp.focus(), 0);
  }

  hideAsk() {
    const box = this.root.querySelector('.st-ask');
    if (box) box.hidden = true;
  }

  stop(silent) {
    const was = this.live;
    this.hideAsk();
    if (this.deps.stopSounds) this.deps.stopSounds();
    stopSpeaking();
    if (this.rt) this.rt.stopAll();
    this.live = false;
    if (was) this.endState = silent === 'done' ? 'done' : 'stopped';
    this.canvas.dirty = true;
    this.updateRunUI();
  }

  // về vị trí ban đầu (bỏ trạng thái của lần chạy trước)
  resetView() {
    if (this.live) this.stop(true);
    this.rt = null;
    this.endState = null;
    if (this.canvas) this.canvas.dirty = true;
    this.updateRunUI();
  }

  frame() {
    if (!this.built || this.root.hidden) return;
    const now = performance.now();
    if (this.live && this.rt) {
      this.acc += Math.min(250, now - this.last) * (this.turbo ? 4 : 1);
      const dt = 1000 / FPS;
      let n = 0;
      while (this.acc >= dt && n < (this.turbo ? 20 : 5)) { this.rt.step(); this.acc -= dt; n++; }
      if (n) this.canvas.dirty = true;
      if (this.video.active) this.canvas.dirty = true;
      const busy = this.rt.running;
      if (busy !== this.busy) this.updateRunUI();
      if (!busy && !this.inputHats) this.stop('done');
    }
    this.last = now;
    if (this.canvas.dirty && this.project) {
      const sc = this.scene();
      this.canvas.setScene(sc);
      // sân khấu 3D: nét bút vẫn vẽ trên lớp bút của sân khấu 2D rồi dán lên phông nền 3D
      if (this.is3d()) { this.canvas.syncPen(sc.penLines || []); this.view3d.setScene(sc); this.canvas.dirty = false; }
    }
    if (this.is3d()) this.view3d.draw(); else this.canvas.draw();
  }

  // ------------------------------------------------------------------ sân khấu 3D (Three.js, tải khi bật lần đầu)
  is3d() { return !!(this.view3d && this.view3d.active); }

  async setStage3d(on) {
    const s = this.deps.settings();
    if (on && !webglSupported()) { toast(t('view3d.noWebgl'), 'info'); on = false; }
    s.stage3d = on;
    if (this.deps.saveSettings) this.deps.saveSettings();
    if (on && !this.view3d) {
      const btn = this.el('.st-3d-toggle');
      btn.classList.add('loading');
      try {
        const lib = await load3D();
        if (!this.view3d) {
          this.view3d = new lib.StageView3D(this.el('.st-stage'), {
            costumeImage: (sp, onload) => costumeImageOf(sp, onload),
            backdropImage: (id, onload, assets) => backdropImage(id, onload, assets),
            penCanvas: () => this.canvas.pen,
            onModeChange: (m) => { s.stageCam3d = m; if (this.deps.saveSettings) this.deps.saveSettings(); this.renderView3d(); },
            onTourChange: () => this.renderView3d(),
          });
          this.view3d.setMode(s.stageCam3d || 'front', true);
        }
      } catch (_) {
        toast(t('view3d.loadFail'), 'error');
        s.stage3d = false;
        if (this.deps.saveSettings) this.deps.saveSettings();
      } finally { btn.classList.remove('loading'); }
    }
    const active = !!(s.stage3d && this.view3d);
    if (this.view3d) this.view3d.setActive(active);
    this.el('.st-stage').classList.toggle('is-3d', active);
    this.canvas.dirty = true;
    this.renderView3d();
  }

  setStageCam(mode) {
    const s = this.deps.settings();
    s.stageCam3d = mode;
    if (this.deps.saveSettings) this.deps.saveSettings();
    if (this.view3d) this.view3d.setMode(mode);
    this.renderView3d();
  }

  renderView3d() {
    const on = this.is3d();
    const cam = this.deps.settings().stageCam3d || 'front';
    this.el('.st-3d-toggle').setAttribute('aria-pressed', String(on));
    this.el('.st-3d-toggle').setAttribute('aria-label', t('st3d.toggle'));
    this.el('.st-cam3d').hidden = !on;
    this.root.querySelectorAll('[data-act="stageCam"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.cam === cam));
      b.setAttribute('aria-label', t('st3d.' + b.dataset.cam));
    });
    this.root.querySelectorAll('[data-act="stageSpin"]').forEach((b) => b.setAttribute('aria-label', t(b.dataset.dir === '-1' ? 'st3d.spinL' : 'st3d.spinR')));
    const tour = this.el('[data-act="stageTour"]');
    tour.setAttribute('aria-pressed', String(!!(this.view3d && this.view3d.tour)));
    tour.setAttribute('aria-label', t('st3d.tour'));
    const stage = this.el('.st-stage');
    if (on) stage.title = t('st3d.tip'); else stage.removeAttribute('title');
  }

  // nhân vật của dự án kèm danh sách trang phục đã tra (để vẽ, để bấm chọn)
  withCostumes(s, i) { return { ...s, layer: i, say: null, cos: costumeList(s, this.project.assets) }; }

  scene() {
    const assets = this.project.assets;
    // focus: nhân vật đang chọn — sân khấu 3D ngắm nhân vật này ở góc "Ngắm nhân vật"
    if (this.rt) {
      return { backdrop: this.rt.backdrop, assets, sprites: this.rt.sprites, penLines: this.rt.penLines, monitors: this.rt.monitorList(), focus: this.selected };
    }
    return { backdrop: this.project.backdrop, assets, sprites: this.project.sprites.map((s, i) => this.withCostumes(s, i)), penLines: [], monitors: [], selected: this.selected, focus: this.selected, editing: true };
  }

  updateRunUI() {
    if (!this.built) return;
    const live = !!this.live;
    this.busy = !!(live && this.rt && this.rt.running);
    this.el('[data-act="stop"]').disabled = !live;
    this.el('[data-act="run"]').classList.toggle('running', this.busy);
    this.root.classList.toggle('st-running', live);
    const st = this.el('.st-state');
    const state = live ? (this.busy ? 'running' : 'waiting') : (this.rt ? (this.endState || 'stopped') : 'editing');
    st.dataset.state = state;
    st.innerHTML = `<i></i><span>${escapeHtml(t('st.state.' + state))}</span>${!live && this.rt ? `<button class="link-btn st-reset" data-act="resetStage">${icon('reset', 14)}${escapeHtml(t('st.resetStage'))}</button>` : ''}`;
  }

  // ------------------------------------------------------------------ sự kiện
  bind() {
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('change', (e) => this.onInput(e, true));
    this.root.addEventListener('input', (e) => this.onInput(e, false));
    this.el('.st-file-image').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) this.assetsUi.onImageFile(f); });
    this.el('.st-file-sound').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) this.assetsUi.onSoundFile(f); });
    const cv = this.el('.st-stage');
    let drag = null;
    // 2D: điểm trên sân khấu; 3D: điểm trên phông nền (z = 0) hoặc trên mặt phẳng của tấm bìa đang kéo
    const point = (e, z = 0) => (this.is3d() ? this.view3d.toStage(e.clientX, e.clientY, z) : this.canvas.toStage(e.clientX, e.clientY));
    // bắt sự kiện ở pha "capture": ở sân khấu 3D, bấm vào nhân vật / đang chạy thì không để bộ xoay camera nhận
    cv.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.st-view3d')) return;
      const in3d = this.is3d();
      if (in3d && e.button !== 0) return; // chuột phải / giữa: dời, phóng camera
      let p = point(e);
      const pick = in3d ? this.view3d.pick(e.clientX, e.clientY) : null;
      if (pick) p = { x: pick.x, y: pick.y };
      if (this.live && this.rt) {
        if (in3d) e.stopPropagation();
        this.rt.mouse.down = true;
        this.rt.click(p.x, p.y);
        return;
      }
      const hitIn = (list) => (in3d ? (pick ? list.find((s) => s.id === pick.id && s.visible) : null) : list.slice().sort((a, b) => (b.layer || 0) - (a.layer || 0)).find((s) => {
        if (!s.visible) return false;
        const b = boundsOf(s);
        return p.x >= b.l && p.x <= b.r && p.y >= b.b && p.y <= b.t;
      }));
      // 3D: bấm chỗ trống để xoay camera
      if (in3d && !pick) return;
      // vừa chạy xong (sân khấu đang hiện vị trí cuối): bấm vào thì về vị trí ban đầu, chọn nhân vật vừa bấm
      if (this.rt) {
        if (in3d) e.stopPropagation();
        const shown = hitIn(this.rt.sprites);
        this.resetView();
        if (shown && this.sprite(shown.id)) this.select(shown.id);
        return;
      }
      // chưa chạy: chọn và kéo nhân vật để đặt chỗ đứng ban đầu (nhân vật đứng sau trong danh sách nằm trên)
      const hit = hitIn(this.project.sprites.map((s, i) => this.withCostumes(s, i)));
      if (hit) {
        if (in3d) e.stopPropagation();
        this.select(hit.id);
        drag = { id: hit.id, dx: hit.x - p.x, dy: hit.y - p.y, z: pick ? pick.z : 0 };
        cv.setPointerCapture(e.pointerId);
      }
    }, true);
    cv.addEventListener('pointermove', (e) => {
      const p = drag ? point(e, drag.z) : point(e);
      this.el('.st-coords').textContent = t('st.coords', { x: p.x, y: p.y });
      if (this.rt) this.rt.setMouse(p.x, p.y);
      if (drag) {
        const s = this.sprite(drag.id);
        s.x = Math.max(-STAGE_W / 2, Math.min(STAGE_W / 2, Math.round(p.x + drag.dx)));
        s.y = Math.max(-STAGE_H / 2, Math.min(STAGE_H / 2, Math.round(p.y + drag.dy)));
        this.canvas.dirty = true;
        this.renderProps();
      }
    });
    const up = () => {
      if (this.rt) this.rt.mouse.down = false;
      if (drag) { drag = null; this.changed('props'); }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    // bàn phím: chỉ khi đang chạy và không gõ vào ô nhập
    this.onKey = (e) => {
      if (this.root.hidden || !this.live || !this.rt) return;
      const tg = e.target;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
      if (document.querySelector('.modal-backdrop')) return;
      const k = KEYMAP[e.key] || (e.key && e.key.length === 1 ? e.key.toLowerCase() : null);
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.type === 'keydown') {
        if (e.repeat) this.rt.keyRepeat(k); else this.rt.keyDown(k);
        if (['space', 'left', 'right', 'up', 'down'].includes(k)) e.preventDefault();
      } else this.rt.keyUp(k);
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  // ------------------------------------------------------------------ thanh menu kiểu Scratch
  menuItems(id) {
    const s = this.deps.settings();
    const it = (act, ic, key, on) => `<button type="button" role="menuitem" class="sc-item ${on ? 'on' : ''}" data-act="${act}">${icon(ic, 18)}<span>${escapeHtml(t(key))}</span>${on ? `<span class="sc-check">${icon('check', 16)}</span>` : ''}</button>`;
    if (id === 'settings') {
      const vi = getLang() === 'vi';
      return `<div class="sc-sub">${escapeHtml(t('scm.language'))}</div>${it('langVi', 'globe', 'scm.vi', vi)}${it('langEn', 'globe', 'scm.en', !vi)}
        <div class="sc-sub">${escapeHtml(t('scm.theme'))}</div>${it('themeLight', 'sun', 'scm.light', !this.deps.isDark())}${it('themeDark', 'moon', 'scm.dark', this.deps.isDark())}
        <div class="sc-sub">${escapeHtml(t('scm.sound'))}</div>${it('sound', this.deps.soundOn() ? 'sound' : 'mute', this.deps.soundOn() ? 'scm.soundOn' : 'scm.soundOff', false)}`;
    }
    if (id === 'file') {
      return (this.mode === 'project' ? it('projects', 'folder', 'scm.open', false) + it('saveNow', 'save', 'scm.saveNow', false) : '')
        + (this.mode === 'lesson' ? it('saveNow', 'save', 'scm.saveNow', false) + it('restart', 'reset', 'lesson.restart', false) : '')
        + (this.mode === 'author' ? it('authorSave', 'save', 'ab.save', false) : '');
    }
    return it('undo', 'undo', 'st.undo', false) + it('redo', 'redo', 'st.redo', false) + it('cleanup', 'tidy', 'scm.cleanup', false)
      + it('turbo', 'gauge', this.turbo ? 'scm.turboOff' : 'scm.turboOn', !!this.turbo);
  }

  toggleMenu(btn) {
    const wrap = btn.closest('.sc-menu');
    const drop = wrap.querySelector('.sc-drop');
    const open = drop.hidden;
    this.closeMenus();
    if (!open) return;
    drop.innerHTML = this.menuItems(btn.dataset.menu);
    drop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    const first = drop.querySelector('.sc-item');
    if (first) first.focus();
    this.menuOff = (ev) => { if (!wrap.contains(ev.target)) this.closeMenus(); };
    this.menuKey = (ev) => { if (ev.key === 'Escape') { this.closeMenus(); btn.focus(); } };
    setTimeout(() => { document.addEventListener('pointerdown', this.menuOff, true); document.addEventListener('keydown', this.menuKey, true); }, 0);
  }

  closeMenus() {
    this.root.querySelectorAll('.sc-drop').forEach((d) => { d.hidden = true; });
    this.root.querySelectorAll('.sc-menu-btn').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (this.menuOff) document.removeEventListener('pointerdown', this.menuOff, true);
    if (this.menuKey) document.removeEventListener('keydown', this.menuKey, true);
    this.menuOff = this.menuKey = null;
  }

  // cỡ sân khấu như Scratch: nhỏ (khu lập trình rộng hơn) / bình thường; toàn màn hình
  setStageSize(size) {
    this.root.dataset.stageSize = size;
    this.root.querySelectorAll('[data-act="stageSize"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
    const s = this.deps.settings();
    s.stageSize = size;
    if (this.deps.saveSettings) this.deps.saveSettings();
    setTimeout(() => this.resize(), 0);
  }

  async onClick(e) {
    const dirIn = e.target.closest('input[data-prop="dir"]');
    if (dirIn && this.root.contains(dirIn)) { this.openDial(dirIn); return; }
    const mb = e.target.closest('.sc-menu-btn');
    if (mb && this.root.contains(mb)) { this.toggleMenu(mb); return; }
    if (e.target.closest('.sc-item')) setTimeout(() => this.closeMenus(), 0);
    const sa = e.target.closest('[data-sa]');
    if (sa && this.root.contains(sa) && !sa.disabled) { await this.assetsUi.onClick(sa); return; }
    const b = e.target.closest('[data-act]');
    if (!b || !this.root.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    switch (act) {
      case 'run': this.run(); return;
      case 'stop': this.stop(); return;
      case 'resetStage': this.resetView(); return;
      case 'stage3d': this.setStage3d(!this.is3d()); return;
      case 'stageCam': this.setStageCam(b.dataset.cam); return;
      case 'stageSpin': if (this.view3d) this.view3d.spin(Number(b.dataset.dir)); return;
      case 'stageTour': if (this.view3d) this.view3d.setTour(!this.view3d.tour); return;
      case 'sound': this.deps.toggleSound(); this.renderSound(); return;
      case 'langVi': if (getLang() !== 'vi') this.deps.switchLang(); return;
      case 'langEn': if (getLang() !== 'en') this.deps.switchLang(); return;
      case 'themeLight': if (this.deps.isDark()) this.deps.toggleTheme(); return;
      case 'themeDark': if (!this.deps.isDark()) this.deps.toggleTheme(); return;
      case 'saveNow': this.collect(); this.changed('meta'); this.deps.saveNow(); return;
      case 'cleanup': if (this.tab !== 'code') this.setTab('code'); this.editor.workspace.cleanUp(); return;
      case 'turbo': this.turbo = !this.turbo; toast(t(this.turbo ? 'scm.turboOnToast' : 'scm.turboOffToast'), 'info'); return;
      case 'stageSize': this.setStageSize(b.dataset.size); return;
      case 'stageFull': {
        const st = this.el('.st-stage');
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (st.requestFullscreen) st.requestFullscreen().catch(() => {});
        return;
      }
      case 'undo': this.editor.undo(); return;
      case 'redo': this.editor.redo(); return;
      case 'projects': this.deps.projects(); return;
      case 'tab': this.setTab(b.dataset.tab); return;
      case 'select': this.select(b.closest('[data-id]').dataset.id); return;
      case 'addSprite': this.addSpriteDialog(); return;
      case 'spriteUpload': this.assetsUi.pickImage('newSprite'); return;
      case 'spriteSurprise': this.addLibSprite(SPRITE_IDS[Math.floor(Math.random() * SPRITE_IDS.length)]); return;
      case 'spritePaint': this.assetsUi.paintNewSprite(); return;
      case 'visible': { const sp = this.sprite(); if (sp) { sp.visible = b.dataset.v === '1'; if (this.rt && !this.live) { this.rt = null; this.endState = null; this.updateRunUI(); } this.canvas.dirty = true; this.renderProps(); this.changed('props'); } return; }
      case 'backdropUpload': this.assetsUi.pickImage('backdrop'); return;
      case 'backdropSurprise': { const ids = BACKDROP_IDS.filter((x) => x !== this.project.backdrop && x !== 'blank' && x !== 'grid'); this.setBackdrop(ids[Math.floor(Math.random() * ids.length)]); return; }
      case 'backdropPaint': this.assetsUi.paintBackdrop(); return;
      case 'deleteSprite': this.deleteSprite(); return;
      case 'backdrop': this.backdropDialog(); return;
      case 'toggle': this.collapsed = !this.collapsed; this.renderLesson(); setTimeout(() => this.editor.resize(), 0); return;
      case 'hint': {
        const n = Number(b.dataset.n);
        if (n === this.hints + 1) { this.hints = n; this.renderLesson(); this.deps.onHint(this.lesson, n); }
        return;
      }
      case 'check': this.check(); return;
      case 'restart': {
        if (!(await confirmDialog(t('lesson.restartTitle'), t('lesson.restartBody')))) return;
        this.resetView();
        this.result = null;
        this.assetsUi.cancelPaint();
        this.project = normalizeStageProject(clone(this.lesson.starter));
        this.selected = this.project.sprites[0] && this.project.sprites[0].id;
        this.loadSelected();
        this.renderAll();
        if (this.tab !== 'code') this.setTab(this.tab);
        this.changed('blocks');
        return;
      }
      case 'solution': this.deps.solution(this.lesson); return;
      case 'exitPreview': this.deps.exitPreview(this.lesson); return;
      case 'next': { const nx = this.deps.next(this.lesson); if (nx) this.deps.openLesson(nx.id); return; }
      case 'authorSave': case 'authorCancel': {
        this.leave();
        this.deps.authorDone(act === 'authorSave', this.project);
        return;
      }
      default:
    }
  }

  onInput(e, commit) {
    const el = e.target;
    const prop = el.dataset && el.dataset.prop;
    if (prop === 'name' && el.closest('.st-title')) {
      this.project.name = el.value.slice(0, 80);
      if (commit) this.changed('meta');
      return;
    }
    const s = this.sprite();
    if (!prop || !s) return;
    if (prop === 'spriteName') {
      if (!commit) return;
      this.renameSprite(s, el.value, el);
      return;
    }
    if (prop === 'visible') { s.visible = el.checked; }
    else {
      const v = Number(el.value);
      if (!Number.isFinite(v)) return;
      if (prop === 'x') s.x = Math.max(-240, Math.min(240, Math.round(v)));
      else if (prop === 'y') s.y = Math.max(-180, Math.min(180, Math.round(v)));
      else if (prop === 'size') s.size = Math.max(5, Math.min(500, Math.round(v)));
      else if (prop === 'dir') { s.dir = Math.max(-180, Math.min(180, Math.round(v))); if (this.dial) this.dial.draw(); }
    }
    if (this.rt && !this.live) { this.rt = null; this.endState = null; this.updateRunUI(); }
    this.canvas.dirty = true;
    if (commit) { this.renderProps(); this.changed('props'); }
  }

  // đổi tên nhân vật: các khối chọn nhân vật này (chạm, đi tới, tạo bản sao...) trong mọi kịch bản đổi theo
  renameSprite(s, value, input) {
    const name = String(value || '').trim().slice(0, 30);
    if (name === s.name) return;
    if (!name || this.project.sprites.some((x) => x !== s && x.name.toLowerCase() === name.toLowerCase())) {
      if (input) input.value = s.name;
      toast(t('st.nameTaken'), 'error');
      return;
    }
    this.collect();
    const old = s.name;
    s.name = name;
    const n = replaceFieldValues(this.project, 'target', old, name);
    this.loadSelected();
    this.renderSprites();
    if (this.tab === 'costumes') this.assetsUi.renderCostumes();
    this.changed('props');
    if (n) toast(t('st.renamedRefs', { n }), 'info');
  }

  select(id) {
    if (id === this.selected) return;
    this.assetsUi.cancelPaint(true);
    this.collect();
    this.selected = id;
    this.project.selected = id;
    this.loadSelected();
    this.canvas.dirty = true;
    this.renderSprites();
    this.renderProps();
    if (this.tab === 'costumes') this.assetsUi.renderCostumes();
  }

  // Thư viện kiểu Scratch: thanh tiêu đề tím (← Trở về · Chọn một Nhân vật), ô tìm kiếm, nút nhóm, lưới thẻ; rê chuột lên
  // nhân vật nhiều trang phục thì nhân vật chuyển động
  libraryShell({ title, cats, cards, tools = '' }) {
    const L = (k) => escapeHtml(t(k));
    return `<div class="stl">
      <header class="stl-head"><button type="button" class="stl-back" data-stl-back>${icon('chevronLeft', 20)}<span>${L('stl.back')}</span></button>
        <h2>${escapeHtml(title)}</h2><div class="stl-tools">${tools}</div></header>
      <div class="stl-bar">
        <label class="stl-search">${icon('search', 18)}<input type="search" data-stl-search placeholder="${L('stl.search')}" aria-label="${L('stl.search')}"></label>
        <span class="stl-sep" aria-hidden="true"></span>
        <div class="stl-cats" role="group">${cats.map(([id, label], i) => `<button type="button" class="stl-cat ${i === 0 ? 'on' : ''}" data-stl-cat="${id}" aria-pressed="${i === 0}">${escapeHtml(label)}</button>`).join('')}</div>
      </div>
      <div class="stl-grid">${cards}</div>
      <p class="stl-empty" hidden>${L('stl.empty')}</p>
    </div>`;
  }

  // lọc theo nhóm + ô tìm kiếm (không phân biệt dấu, tìm cả tên tiếng Việt và tiếng Anh)
  wireLibrary(back) {
    const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    let cat = 'all', q = '';
    const apply = () => {
      let shown = 0;
      for (const card of back.querySelectorAll('.stl-card')) {
        const okCat = cat === 'all' || (card.dataset.cat || '').split(' ').includes(cat);
        const okQ = !q || norm(card.dataset.search).includes(q);
        card.hidden = !(okCat && okQ);
        if (!card.hidden) shown++;
      }
      back.querySelector('.stl-empty').hidden = shown > 0;
    };
    back.addEventListener('input', (e) => { if (e.target.matches('[data-stl-search]')) { q = norm(e.target.value.trim()); apply(); } });
    back.addEventListener('click', (e) => {
      const c = e.target.closest('[data-stl-cat]');
      if (!c) return;
      cat = c.dataset.stlCat;
      for (const b of back.querySelectorAll('[data-stl-cat]')) { b.classList.toggle('on', b === c); b.setAttribute('aria-pressed', String(b === c)); }
      apply();
    });
    // rê chuột: lần lượt các trang phục (như Scratch)
    let timer = null;
    back.addEventListener('pointerover', (e) => {
      const card = e.target.closest('.stl-card[data-frames]');
      if (!card || card.contains(e.relatedTarget)) return;
      const frames = JSON.parse(card.dataset.frames);
      const img = card.querySelector('img');
      let k = 0;
      clearInterval(timer);
      timer = setInterval(() => { k = (k + 1) % frames.length; img.src = frames[k]; }, 260);
      card.addEventListener('pointerleave', () => { clearInterval(timer); img.src = frames[0]; }, { once: true });
    });
    setTimeout(() => { const s = back.querySelector('[data-stl-search]'); if (s) s.focus({ preventScroll: true }); }, 30);
  }

  // purpose: 'sprite' (Chọn một Nhân vật) | 'costume' (Chọn một Trang phục — lấy trang phục của nhân vật thư viện)
  addSpriteDialog(purpose = 'sprite') {
    const forCostume = purpose === 'costume';
    if (!forCostume && this.project.sprites.length >= SPRITE_MAX) { toast(t('st.tooManySprites', { n: SPRITE_MAX }), 'error'); return; }
    const lang = getLang();
    const ids = SPRITE_IDS.slice().sort((a, b) => pick(SPRITES[a].name, lang).localeCompare(pick(SPRITES[b].name, lang), lang));
    const cards = ids.map((id) => {
      const sp = SPRITES[id];
      const frames = sp.costumes.length > 1 ? sp.costumes.slice(0, 16).map((c) => entryUrl(c)) : null;
      return `<button type="button" class="st-lib-item stl-card" data-lib="${id}" data-cat="${sp.cat || ''}" data-search="${escapeHtml(sp.name.vi + ' ' + sp.name.en)}" ${frames ? `data-frames='${escapeHtml(JSON.stringify(frames))}'` : ''}>
        <span class="stl-img">${spriteThumb(id, 92)}</span><span class="stl-name">${escapeHtml(pick(sp.name, lang))}</span></button>`;
    }).join('');
    const cats = ['all', 'animals', 'people', 'fantasy', 'dance', 'music', 'sports', 'food', 'fashion', 'letters'].map((c) => [c, t('stl.cat.' + c)]);
    const tools = forCostume ? '' : `<button type="button" class="stl-tool" data-new="paint">${icon('brush', 18)}<span>${escapeHtml(t('st.paintSprite'))}</span></button>
      <button type="button" class="stl-tool" data-new="upload">${icon('image', 18)}<span>${escapeHtml(t('st.uploadSprite'))}</span></button>`;
    const title = t(forCostume ? 'stl.chooseCostume' : 'stl.chooseSprite');
    openModal({
      title, cls: 'modal-library',
      html: this.libraryShell({ title, cats, cards, tools }),
      buttons: [],
      onOpen: (back, close) => { this.wireLibrary(back); back.addEventListener('click', (e) => {
        if (e.target.closest('[data-stl-back]')) { close(false); return; }
        const nw = e.target.closest('[data-new]');
        if (nw) {
          close(true);
          if (nw.dataset.new === 'paint') this.assetsUi.startPaint('newSprite');
          else this.assetsUi.pickImage('newSprite');
          return;
        }
        const it = e.target.closest('[data-lib]');
        if (!it) return;
        close(true);
        if (forCostume) this.assetsUi.addLibCostume(it.dataset.lib, 0);
        else this.addLibSprite(it.dataset.lib);
      }); },
    });
  }

  // thêm nhân vật của thư viện (Chọn / Bất ngờ)
  addLibSprite(lib) {
    if (!SPRITES[lib]) return;
    if (this.project.sprites.length >= SPRITE_MAX) { toast(t('st.tooManySprites', { n: SPRITE_MAX }), 'error'); return; }
    this.assetsUi.cancelPaint(true);
    this.collect();
    const taken = new Set(this.project.sprites.map((s) => s.name.toLowerCase()));
    const n = this.project.sprites.length;
    const s = newSprite(lib, { lang: getLang(), taken, x: ((n * 60) % 300) - 150, y: 0 });
    this.project.sprites.push(s);
    this.selected = s.id;
    this.project.selected = s.id;
    this.loadSelected();
    this.resetView();
    this.renderAll();
    if (this.tab === 'costumes') this.assetsUi.renderCostumes();
    this.changed('props');
  }

  setBackdrop(id) {
    if (!id) return;
    this.project.backdrop = id;
    this.resetView();
    this.renderSprites();
    this.changed('props');
  }

  async deleteSprite() {
    const s = this.sprite();
    if (!s) return;
    if (!(await confirmDialog(t('st.deleteSpriteTitle'), t('st.deleteSpriteBody', { name: s.name })))) return;
    this.assetsUi.cancelPaint();
    this.project.sprites = this.project.sprites.filter((x) => x !== s);
    for (const r of s.costumes || []) if (r.img) this.assetsUi.dropUnusedImage(r.img);
    this.selected = this.project.sprites[0] ? this.project.sprites[0].id : null;
    this.project.selected = this.selected;
    this.loadSelected();
    this.resetView();
    this.renderAll();
    if (this.tab === 'costumes') this.assetsUi.renderCostumes();
    this.changed('props');
  }

  backdropDialog() {
    const lang = getLang();
    const assets = this.project.assets;
    // nhóm phông nền như Scratch
    const BD_CAT = { sky: 'outdoors', park: 'outdoors', forest: 'outdoors', beach: 'outdoors', desert: 'outdoors', snow: 'outdoors', city: 'outdoors', stadium: 'outdoors sports',
      classroom: 'indoors', castle: 'fantasy outdoors', space: 'space', night: 'space outdoors', sea: 'underwater', grid: 'patterns', blank: 'patterns' };
    const tile = (id, name, own) => `<div class="st-lib-cell stl-card" data-cat="${own ? 'mine' : (BD_CAT[id] || (BACKDROPS[id] && BACKDROPS[id].cat) || '')}" data-search="${escapeHtml(name + ' ' + id)}"><button class="st-lib-item ${id === this.project.backdrop ? 'on' : ''}" data-bd="${escapeHtml(id)}"><span class="stl-img bd">${backdropThumb(id, 150, assets)}</span><span class="stl-name">${escapeHtml(name)}</span></button>${own ? `<button class="btn btn-icon btn-xs st-lib-del" data-delbd="${escapeHtml(id)}" title="${escapeHtml(t('st.deleteBackdrop'))}" aria-label="${escapeHtml(t('st.deleteBackdrop'))}">${icon('trash', 14)}</button>` : ''}</div>`;
    // sắp theo tên như Scratch (phông tải lên của em đứng đầu)
    const lib = BACKDROP_IDS.map((id) => [id, pick(backdropInfo(id, assets).name, lang)]).sort((a, b) => a[1].localeCompare(b[1], lang));
    const cards = [...customBackdrops(assets).map((b) => tile(b.id, b.name, true)), ...lib.map(([id, name]) => tile(id, name, false))].join('');
    const cats = ['all', 'fantasy', 'music', 'sports', 'outdoors', 'indoors', 'space', 'underwater', 'patterns'].map((c) => [c, t('stl.bd.' + c)]);
    const tools = `<button type="button" class="stl-tool" data-upbd>${icon('image', 18)}<span>${escapeHtml(t('st.uploadBackdrop'))}</span></button>`;
    openModal({
      title: t('stl.chooseBackdrop'), cls: 'modal-library',
      html: this.libraryShell({ title: t('stl.chooseBackdrop'), cats, cards, tools }),
      buttons: [],
      onOpen: (back, close) => { this.wireLibrary(back); back.addEventListener('click', async (e) => {
        if (e.target.closest('[data-stl-back]')) { close(false); return; }
        if (e.target.closest('[data-upbd]')) { close(true); this.assetsUi.pickImage('backdrop'); return; }
        const del = e.target.closest('[data-delbd]');
        if (del) {
          close(true);
          if (await confirmDialog(t('st.deleteBackdropTitle'), t('st.deleteBackdropBody'))) this.assetsUi.deleteBackdrop(del.dataset.delbd);
          return;
        }
        const it = e.target.closest('[data-bd]');
        if (!it) return;
        close(true);
        this.setBackdrop(it.dataset.bd);
      }); },
    });
  }

  // ------------------------------------------------------------------ chấm bài
  async check() {
    if (!this.lesson) return;
    this.collect();
    const res = gradeStage(this.lesson, this.project);
    this.result = res;
    if (this.mode === 'lesson' && !this.preview && res.passed && res.stars > (this.best || 0)) this.best = res.stars;
    // mở thẻ bài học để em thấy điều kiện nào đạt / chưa đạt
    const wasCollapsed = this.collapsed;
    this.collapsed = false;
    this.renderLesson();
    if (wasCollapsed) setTimeout(() => this.editor.resize(), 0);
    const r = this.el('.st-result');
    if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' });
    if (this.preview || this.mode !== 'lesson') return;
    await this.deps.onGraded(this.lesson, res);
  }

  // ------------------------------------------------------------------ vẽ giao diện
  // chữ cố định trên thanh công cụ (đổi theo ngôn ngữ)
  applyTexts() {
    this.root.querySelectorAll('[data-tip]').forEach((el) => {
      const v = t(el.dataset.tip);
      el.title = v;
      if (el.classList.contains('btn-icon') || el.tagName === 'CANVAS' || !el.textContent.trim()) el.setAttribute('aria-label', v);
    });
    this.root.querySelectorAll('[data-label]').forEach((el) => { el.textContent = t(el.dataset.label); });
  }

  renderSound() {
    const b = this.el('.st-sound');
    const on = this.deps.soundOn();
    b.innerHTML = icon(on ? 'sound' : 'mute', 18);
    b.setAttribute('aria-pressed', String(on));
  }

  renderAll() {
    this.renderSound();
    this.renderTitle();
    this.renderLesson();
    this.renderSprites();
    this.renderProps();
    this.updateRunUI();
    this.canvas.dirty = true;
    setTimeout(() => { this.editor.resize(); this.canvas.resize(); }, 0);
  }

  renderTitle() {
    const lang = getLang();
    const box = this.el('.st-title');
    this.root.dataset.mode = this.mode;
    if (this.mode === 'lesson') {
      const lv = getLevel(this.lesson.level);
      box.innerHTML = `<span class="lesson-title"><span class="lt-level">${escapeHtml(t('lesson.badge', { level: chapterNumber(lv.level), n: lessonNumber(this.lesson) }))}</span><span class="lt-name">${escapeHtml(pick(this.lesson.title, lang))}</span></span>`;
    } else if (this.mode === 'author') {
      box.innerHTML = `<span class="lesson-title"><span class="lt-level">${escapeHtml(t('ab.' + this.author.purpose))}</span><span class="lt-name">${escapeHtml(this.author.title || t('le.untitled'))}</span></span>`;
    } else {
      box.innerHTML = `<input class="project-name st-name" data-prop="name" maxlength="80" spellcheck="false" autocomplete="off" value="${escapeHtml(this.project.name)}" aria-label="${escapeHtml(t('project.nameLabel'))}">`;
    }
  }

  renderLesson() {
    const box = this.el('.st-lesson');
    const l = this.lesson;
    const author = this.mode === 'author';
    box.hidden = !(this.mode === 'lesson' || author) || !l;
    const main = box.parentElement;
    main.classList.toggle('has-lesson', !box.hidden);
    main.classList.toggle('lc-collapsed', !box.hidden && !!this.collapsed);
    if (box.hidden) { box.innerHTML = ''; return; }
    const lang = getLang();
    const lv = getLevel(l.level);
    const crit = [...l.pass.map((c) => [c, 1]), ...l.stars2.map((c) => [c, 2]), ...l.stars3.map((c) => [c, 3])];
    const res = this.result;
    const okOf = (c) => {
      if (!res) return null;
      const all = [...res.items.pass, ...res.items.stars2, ...res.items.stars3];
      const it = all.find((x) => x.check === c);
      return it ? it.ok : null;
    };
    const hintBtns = l.hints.map((_, i) => {
      const n = i + 1;
      const open = n <= this.hints, can = n === this.hints + 1;
      return `<button class="btn btn-sm lc-hint-btn ${open ? 'open' : ''}" data-act="hint" data-n="${n}" ${open || can ? '' : 'disabled'}>${icon(open || can ? 'bulb' : 'lock', 16)}<span>${escapeHtml(t('lesson.hint', { n }))}</span></button>`;
    }).join('');
    const hintBody = l.hints.slice(0, this.hints).map((h, i) => `<div class="lc-hint"><b>${escapeHtml(t('lesson.hint', { n: i + 1 }))}</b><p>${richText(pick(h, lang))}</p></div>`).join('');
    const next = author ? null : this.deps.next(l);
    const badge = author ? t('ab.' + this.author.purpose) : t('lesson.badge', { level: chapterNumber(lv.level), n: lessonNumber(l) });
    box.classList.toggle('collapsed', this.collapsed);
    box.style.setProperty('--lv', lv.color);
    box.innerHTML = `
      <div class="lc-head">
        <span class="lc-level">${icon(lv.icon, 15)}${escapeHtml(badge)}</span>
        <h3 class="lc-title">${escapeHtml(pick(l.title, lang) || t('le.untitled'))}</h3>
        ${author ? '' : `<span class="lc-best" title="${escapeHtml(t('lesson.best'))}">${starsHtml(this.best || 0, 16)}</span>`}
        <button class="btn btn-icon btn-ghost btn-sm lc-toggle" data-act="toggle" aria-expanded="${!this.collapsed}" aria-label="${escapeHtml(t(this.collapsed ? 'lesson.expand' : 'lesson.collapse'))}">${icon('chevronDown', 18)}</button>
      </div>
      <p class="lc-goal">${icon(author ? 'edit' : 'target', 16)}<span>${author ? escapeHtml(t('sle.authorTip.' + this.author.purpose)) : `<b>${escapeHtml(t('lesson.goal'))}</b> ${richText(pick(l.goal, lang))}`}</span></p>
      <div class="lc-body">
        ${author ? '' : `<div class="lc-intro"><p>${richText(pick(l.intro, lang))}</p></div>
        <div class="lc-hints"><div class="lc-hint-row">${hintBtns}</div>${hintBody}</div>`}
        <div class="lc-criteria"><h4>${escapeHtml(t('lesson.criteria'))}</h4><ul>${crit.map(([c, n]) => {
          const ok = okOf(c);
          return `<li class="${ok === true ? 'ok' : (ok === false ? 'bad' : '')}"><span class="lc-st">${ok === null ? starsHtml(n, 12) : icon(ok ? 'check' : 'close', 14)}</span><span>${richText(stageCheckLabel(c, lang))}</span></li>`;
        }).join('') || `<li>${escapeHtml(t('sle.noChecks'))}</li>`}</ul></div>
        ${res ? `<p class="st-result ${res.passed ? 'pass' : 'fail'}">${res.passed ? `${starsHtml(res.stars, 16)}<span>${escapeHtml(t('grade.passed', { stars: res.stars }))}</span>` : `${icon('alert', 16)}<span>${escapeHtml(t('st.notYet'))}</span>`}</p>` : ''}
        ${this.preview ? `<div class="lc-preview">${icon('eye', 16)}<span>${escapeHtml(t('lesson.previewNote'))}</span><button class="btn btn-sm btn-primary" data-act="exitPreview">${escapeHtml(t('lesson.previewExit'))}</button></div>` : ''}
        ${author ? '' : `<div class="lc-actions">
          <button class="btn btn-sm btn-ghost" data-act="restart" ${this.preview ? 'disabled' : ''}>${icon('reset', 16)}<span>${escapeHtml(t('lesson.restart'))}</span></button>
          ${this.preview ? '' : `<button type="button" class="btn btn-sm btn-ghost lc-jump-comments" data-scroll-comments>${icon('bubble', 16)}<span>${escapeHtml(t('cm.jump'))}</span></button>`}
          ${this.deps.teacher() && !this.preview ? `<button class="btn btn-sm btn-toggle lc-teacher" data-act="solution">${icon('eye', 16)}<span>${escapeHtml(t('lesson.viewSolution'))}</span></button>` : ''}
          ${next ? `<button class="btn btn-sm ${this.best ? 'btn-primary' : 'btn-ghost'}" data-act="next" ${this.deps.nextOpen(l) ? '' : 'disabled'}><span>${escapeHtml(t('lesson.next'))}</span>${icon('chevronRight', 16)}</button>` : ''}
        </div>`}
      </div>`;
  }

  // Khung nhân vật và Sân khấu như Scratch (bản 2.21.0-beta.8): lưới thẻ nhân vật (thẻ đang chọn viền tím, tên trên nền tím,
  // nút xóa ở góc), nút tròn "Chọn một Nhân vật" bung menu Tải lên · Bất ngờ · Vẽ · Chọn; cột Sân khấu: hình phông nền,
  // tên phông, nút tròn "Chọn một Phông nền" bung menu tương tự
  renderSprites() {
    const lang = getLang();
    const p = this.project;
    const L = (k) => t(k);
    const del = (s) => (s.id === this.selected ? `<button type="button" class="st-sprite-del" data-act="deleteSprite" title="${escapeHtml(t('st.deleteSprite'))}" aria-label="${escapeHtml(t('st.deleteSprite'))}">${icon('trash', 14)}</button>` : '');
    this.el('.st-sprites').innerHTML = `<div class="st-sprite-list">${p.sprites.map((s) => `<div class="st-sprite-cell ${s.id === this.selected ? 'on' : ''}" data-id="${escapeHtml(s.id)}">
        <button type="button" class="st-sprite ${s.id === this.selected ? 'on' : ''}" data-act="select" title="${escapeHtml(s.name)}" aria-pressed="${s.id === this.selected}">${spriteThumbOf(s, p.assets, 52)}<span>${escapeHtml(s.name)}</span></button>${del(s)}</div>`).join('')}</div>`;
    const fab = this.el('.st-sprite-fab');
    if (!fab.firstChild || fab.dataset.lang !== lang) {
      fab.dataset.lang = lang;
      fab.innerHTML = fabHtml({ kind: 'sprite', attr: 'data-act', main: ['addSprite', 'catPlus', L('fab.chooseSprite')],
        items: [['spriteUpload', 'upload', L('fab.uploadSprite')], ['spriteSurprise', 'sparkle', L('fab.surprise')], ['spritePaint', 'brush', L('fab.paint')], ['addSprite', 'search', L('fab.chooseSprite')]] });
    }
    this.el('.st-stagepane').innerHTML = `<h3 class="st-stagepane-title">${escapeHtml(t('st.stageTitle'))}</h3>
      <button type="button" class="st-backdrop" data-act="backdrop" title="${escapeHtml(t('st.chooseBackdrop'))}">${backdropThumb(p.backdrop, 96, p.assets)}<small>${escapeHtml(t('st.backdrop'))}</small><b>${escapeHtml(pick(backdropInfo(p.backdrop, p.assets).name, lang))}</b></button>
      ${fabHtml({ kind: 'backdrop', attr: 'data-act', main: ['backdrop', 'imagePlus', L('fab.chooseBackdrop')],
        items: [['backdropUpload', 'upload', L('fab.uploadBackdrop')], ['backdropSurprise', 'sparkle', L('fab.surprise')], ['backdropPaint', 'brush', L('fab.paint')], ['backdrop', 'search', L('fab.chooseBackdrop')]] })}`;
  }

  // Khung thông tin nhân vật đúng bố cục Scratch: "Nhân vật / Xuất hiện / Kích thước / Hướng di chuyển" nhãn ở trên ô,
  // x / y nhãn bên cạnh; bấm ô Hướng di chuyển thì hiện vòng xoay hướng + 3 kiểu xoay
  renderProps() {
    const box = this.el('.st-props');
    const s = this.sprite();
    this.closeDial();
    if (!s) { box.innerHTML = `<p class="st-empty">${escapeHtml(t('st.noSprites'))}</p>`; return; }
    // trong bài học, tên nhân vật được giữ nguyên (máy chấm dựa vào tên)
    const lockName = this.mode === 'lesson';
    const L = (k) => escapeHtml(t(k));
    const num = (prop, v) => `<input type="number" class="sc-input" data-prop="${prop}" value="${Math.round(v)}" step="1" aria-label="${prop}">`;
    box.innerHTML = `<div class="sc-props">
      <label class="sc-cell sc-top sc-namecell"><span class="sc-lab">${L('st.spriteLabel')}</span><input type="text" class="sc-input sc-name-input" data-prop="spriteName" maxlength="30" value="${escapeHtml(s.name)}" spellcheck="false" autocomplete="off" ${lockName ? `readonly title="${L('st.nameLocked')}"` : ''}></label>
      <label class="sc-cell sc-side"><span class="sc-lab">${icon('arrowsH', 20)}x</span>${num('x', s.x)}</label>
      <label class="sc-cell sc-side"><span class="sc-lab">${icon('arrowsV', 20)}y</span>${num('y', s.y)}</label>
      <div class="sc-cell sc-top"><span class="sc-lab">${L('st.showLabel')}</span><span class="st-seg" role="group" aria-label="${L('st.showLabel')}">
        <button type="button" class="${s.visible ? 'on' : ''}" data-act="visible" data-v="1" aria-pressed="${s.visible}" title="${L('st.showSprite')}" aria-label="${L('st.showSprite')}">${icon('eye', 18)}</button><button type="button" class="${s.visible ? '' : 'on'}" data-act="visible" data-v="0" aria-pressed="${!s.visible}" title="${L('st.hideSprite')}" aria-label="${L('st.hideSprite')}">${icon('eyeOff', 18)}</button></span></div>
      <label class="sc-cell sc-top"><span class="sc-lab">${L('st.sizeLabel')}</span>${num('size', s.size)}</label>
      <label class="sc-cell sc-top sc-dircell"><span class="sc-lab">${L('st.dirLabel')}</span>${num('dir', s.dir)}</label>
    </div>`;
  }

  // ---- vòng chọn hướng (như Scratch): kéo mũi tên quanh vòng tròn; 0 = lên, 90 = sang phải; 3 kiểu xoay
  openDial(input) {
    const s = this.sprite();
    if (!s || this.dial) return;
    const pop = document.createElement('div');
    pop.className = 'sc-dial';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', t('st.dirLabel'));
    const L = (k) => escapeHtml(t(k));
    const rot = [['all', 'rotateCw', 'st.rotAll'], ['left-right', 'flipH', 'st.rotLR'], ['none', 'close', 'st.rotNone']];
    pop.innerHTML = `<svg class="sc-dial-face" viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r="66" class="sc-dial-bg"/>
        ${Array.from({ length: 24 }, (_, i) => { const a = (i * 15 * Math.PI) / 180; const r1 = i % 6 ? 58 : 54; return `<line x1="${80 + Math.sin(a) * r1}" y1="${80 - Math.cos(a) * r1}" x2="${80 + Math.sin(a) * 62}" y2="${80 - Math.cos(a) * 62}" class="sc-dial-tick"/>`; }).join('')}
        <path class="sc-dial-wedge"/><line x1="80" y1="80" class="sc-dial-hand"/>
        <g class="sc-dial-knob"><circle r="14"/><path d="M-6 0h11M1-5l5 5-5 5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
      </svg>
      <div class="sc-dial-rot" role="group">${rot.map(([v, ic, k]) => `<button type="button" data-rot="${v}" class="${s.rotation === v ? 'on' : ''}" aria-pressed="${s.rotation === v}" title="${L(k)}" aria-label="${L(k)}">${icon(ic, 18)}</button>`).join('')}</div>`;
    document.body.appendChild(pop);
    const r = input.getBoundingClientRect();
    const pw = 200, ph = 230;
    pop.style.left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)) + 'px';
    pop.style.top = Math.max(8, r.top - ph - 10) + 'px';
    const draw = () => {
      const d = ((s.dir % 360) + 360) % 360;
      const a = (d * Math.PI) / 180, R = 66;
      const x = 80 + Math.sin(a) * R, y = 80 - Math.cos(a) * R;
      pop.querySelector('.sc-dial-wedge').setAttribute('d', d === 0 ? '' : `M80 80L80 14A66 66 0 ${d > 180 ? 1 : 0} 1 ${x} ${y}Z`);
      const hand = pop.querySelector('.sc-dial-hand');
      hand.setAttribute('x2', x); hand.setAttribute('y2', y);
      pop.querySelector('.sc-dial-knob').setAttribute('transform', `translate(${x} ${y}) rotate(${d - 90})`);
    };
    const face = pop.querySelector('.sc-dial-face');
    const setFrom = (ev) => {
      const fr = face.getBoundingClientRect();
      const dx = ev.clientX - (fr.left + fr.width / 2), dy = ev.clientY - (fr.top + fr.height / 2);
      let d = Math.round((Math.atan2(dx, -dy) * 180) / Math.PI);
      if (d > 180) d -= 360;
      s.dir = d;
      input.value = String(d);
      if (this.rt && !this.live) { this.rt = null; this.endState = null; this.updateRunUI(); }
      this.canvas.dirty = true;
      draw();
    };
    face.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      face.setPointerCapture(ev.pointerId);
      setFrom(ev);
      face.onpointermove = setFrom;
      face.onpointerup = () => { face.onpointermove = null; this.changed('props'); };
    });
    pop.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-rot]');
      if (!b) return;
      s.rotation = b.dataset.rot;
      pop.querySelectorAll('[data-rot]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      this.canvas.dirty = true;
      this.changed('props');
    });
    draw();
    this.dial = { pop, input, draw };
    this.dialOff = (ev) => { if (!pop.contains(ev.target) && ev.target !== input) this.closeDial(); };
    this.dialKey = (ev) => { if (ev.key === 'Escape') this.closeDial(); };
    setTimeout(() => { document.addEventListener('pointerdown', this.dialOff, true); document.addEventListener('keydown', this.dialKey, true); }, 0);
  }

  closeDial() {
    if (!this.dial) return;
    this.dial.pop.remove();
    this.dial = null;
    document.removeEventListener('pointerdown', this.dialOff, true);
    document.removeEventListener('keydown', this.dialKey, true);
  }

  // ngôn ngữ lập trình đổi (nút VI / EN): chỉ dịch lại khối lệnh, giao diện giữ nguyên
  refreshCodeLang() {
    if (!this.built) return;
    this.collect();
    this.editor.setLang(codeLang(), this.project, this.sprite());
  }

  refreshLang() {
    if (!this.built) return;
    this.collect();
    this.editor.setLang(codeLang(), this.project, this.sprite());
    this.el('.st-code-lang-slot').innerHTML = codeLangToggle();
    this.applyTexts();
    this.renderView3d();
    this.updateRunUI();
    if (this.project) {
      this.renderAll();
      if (this.tab === 'costumes' && !this.assetsUi.painting) this.assetsUi.renderCostumes();
      if (this.tab === 'sounds') this.assetsUi.renderSounds();
    }
  }

  setTheme(mode, cb) { if (this.built) this.editor.setTheme(mode, cb); }
  resize() { if (this.built) { this.editor.resize(); this.canvas.resize(); } }
  running() { return !!(this.rt && this.rt.running); }
}
