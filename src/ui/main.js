// Khởi động ứng dụng: nối giao diện với bộ thực thi, động cơ mô phỏng, bài học, tài khoản và đồng bộ với máy chủ.
import { CONFIG } from '../config.js';
import { t, setLang, getLang, applyDom, fmtNum, STRINGS } from './i18n.js';
import { applyIcons, icon } from './icons.js';
import { initCodeLang, codeLang, codeLangToggle, refreshCodeLangToggles } from './codeLang.js';
import { Runner } from '../runtime/runner.js';
import { BlackBox, compactPath } from '../runtime/blackbox.js';
import { GhostStore, GHOST_COLORS, GHOST_POINTS } from './ghosts.js';
import { friendlyError, friendlyDiagnostic, tracebackContext } from '../lang/friendly.js';
import { lintPython } from '../lang/lint.js';
import { Stage } from './stage.js';
import { BlocksEditor, setBlocklyDialogs, pythonFromState, blockCountFromState, describeBlock, optionLabel } from './blocks/editor.js';
import { pyToBlocks, blockTypesOf } from '../lang/pyToBlocks.js';
import { generateIQ, IQ_DEFAULT_PORTS, IQ_PORT_KEYS } from './blocks/iqExport.js';
import { lookFromSettings } from './blocks/blockLook.js';
import { DrivePanel } from './drivePanel.js';
import { RobotScreenView } from './robotScreenView.js';
import { DEFAULT_WORKSPACE, BLOCK_DEFS } from './blocks/definitions.js';
import { blockInfo, makeCursedAsync, curseCount, rushSeconds, solutionHash, assignIds } from '../lessons/curse.js';
import CURSES from '../data/curses.generated.js';
import { openNotebook } from './notebookView.js';
import { BuildView } from './buildView.js';
import { mountComments, closeLive } from './commentsView.js';
import { startClock } from './clock.js';
import { startFx, refreshLogoDeco } from './fx/fxController.js';
import { applyGfx, startPerfProbe, gfxTier, gfxSetting, setGfxSetting, gfxReason, deviceProfile } from './perf.js';
import { simEffects, wheelTravel, normalizeBuild, GUIDE as BUILD_GUIDE } from '../robot/build.js';
import { normalizeGarage } from '../robot/garage.js';
import { profileOf } from '../robot/profile.js';
import { analyzeRobot } from '../robot/analysis.js';
import { PyEditor } from './pyeditor.js';
import { openHelp } from './help/help.js';
import { ConsolePanel } from './consolePanel.js';
import { SensorsPanel } from './sensorsPanel.js';
import { CodeView } from './codeview.js';
import { makeSplitter } from './layout.js';
import { local } from './storage.js';
import { newProject, normalizeProject, safeFileName, downloadJson, readJsonFile } from './project.js';
import { unlockAudio, playBeep, playBump, setSoundEnabled, playNote, playDrum, stopAllSounds } from './audio.js';
import { confirmDialog, infoDialog, promptDialog, toast, escapeHtml, richText, openModal } from './dialogs.js';
import { mocEmblem } from './emblem.js';
import { listFields, getField, setCustomFields } from '../data/registry.js';
import { getLesson, getBadges, fieldDefs, lessonNumber, setCustomLessons, getTrackLessons, trackOfUserLevel, trackOfChapter, chapterNumber, TRACKS, TRACK_MODES } from '../data/lessonRegistry.js';
import { StudioView } from './studio/studioView.js';
import { PyLabView, PY_PROJECT_STARTER } from './pylab/pylabView.js';
import { renderProjectThumb } from './studio/stageCanvas.js';
import { listStages, loadStage, saveStage, saveStageSync, STAGE_STORE, stageMeta } from './studio/studioStore.js';
import { newStageProject, normalizeStageProject } from '../studio/model.js';
import { normalizeStageLesson } from '../studio/lessonModel.js';
import { expandProject } from '../studio/compact.js';
import { gradeStage } from '../studio/grader.js';
import { stageCheckLabel } from '../studio/messages.js';
import { playStageSound, playDataSound } from './audio.js';
import { lessonField, normalizeLesson } from '../lessons/lessonModel.js';
import { normalizeField } from '../engine/field.js';
import { TeacherView } from './teacher/teacherView.js';
import { loadCustomLessons, loadCustomFields, cacheCustomLessons, cacheCustomFields } from './teacher/teacherStore.js';
import { startTour } from './tour.js';
import { attachGrading, combineResults } from '../lessons/grader.js';
import { env as lessonEnv, runVariantAsync, computeReference, guidesFromReference, needsReference, solutionSource } from '../lessons/runLesson.js';
import { codeInfo } from '../lessons/metrics.js';
import { checkLabel, checkDetail } from '../lessons/messages.js';
import { recordAttempt, awardBadges, isUnlocked, nextAfter, noteHint, entryOf, starsOf, BADGE_XP, recordRush, wearTitle, xpOf } from '../lessons/progress.js';
import { loadProgress, saveProgress, saveProgressSync } from './progressStore.js';
import { listProjects, loadProject as loadStoredProject, saveProject, saveProjectSync } from './projectStore.js';
import { renderHome, starsHtml } from './home.js';
import { load3D, webglSupported } from './view3d/loader.js';
import { ArenaView, chaptersOf } from './arena/arenaView.js';
import { ArenaMapView } from './arena/mapView.js';
import { DeckView } from './arena/deckView.js';
import { chestFor, canGetChest, rollChest, applyChest, upgradeCard, deckOf, setDeck, levelsOf, START_CARDS, CHEST_ONLY } from '../arena/rewards.js';
import { localDay } from '../health/healthCore.js';
import { mapState, recordStage, nextStage } from '../arena/map.js';
import { LessonPanel } from './lessonPanel.js';
import { showWin } from './celebrate.js';
import { openLeaderboard, fetchLeaderboard, monthShort } from './leaderboard.js';
import { EnglishView } from './english/englishView.js';
import { openProjectsDialog, PY_STORE } from './projectsDialog.js';
import { openAccountDialog } from './accountDialog.js';
import { openAuth, openForcedPasswordChange } from './login.js';
import { fetchMe, cachedUser, cacheUser, clearCachedUser, logout as apiLogout, changePassword as apiChangePassword, setAvatar as apiSetAvatar, isStaffUser, spaceId } from './session.js';
import { SyncEngine, pullContent, pushContent } from './sync.js';
import { HealthCoach } from './health/coach.js';
import { avatarSvg, avatarWithSymbol } from './avatars.js';

const SETTINGS_KEY = 'rn.settings';
const SPEEDS = [0.5, 1, 2, 4];
const FONT_MIN = 11, FONT_MAX = 28;

const $ = (sel) => document.querySelector(sel);
const pick = (o) => (o && (o[getLang()] || o.vi)) || '';

function loadSettings() {
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const s = Object.assign({
    theme: prefersDark ? 'dark' : 'light',
    lang: 'vi',
    speed: 1,
    grid: true,
    follow: false,
    sound: true,
    showPython: false,
    splitMain: 0.56,
    splitStage: 0.63,
    splitPreview: 0.6,
    codeFontSize: 15,
    cbColors: false,
    blockScheme: '',     // Giao diện khối: '' (theo cbColors) | standard | pastel | contrast | cb
    blockIcons: false,   // biểu tượng ở đầu khối
    view3d: false,       // sân robot: góc nhìn 3D
    cam3d: 'orbit',      // góc quay 3D: orbit | top | chase | eye | close (ngắm robot)
    stage3d: false,      // sân khấu Level 2: góc nhìn 3D
    stageCam3d: 'front', // front | side | top | focus (ngắm nhân vật đang chọn)
  }, local.get(SETTINGS_KEY, {}) || {});
  if (!SPEEDS.includes(s.speed)) s.speed = 1;
  s.codeFontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, Number(s.codeFontSize) || 15));
  return s;
}

const app = {
  settings: null,
  project: null,       // tài liệu đang mở trong khu lập trình (dự án, hoặc bài làm của một bài học)
  field: null,
  runner: null,
  stage: null,
  editor: null,
  pyEditor: null,
  console: null,
  sensors: null,
  codeView: null,
  lineMap: [null],
  activeLine: 0,
  saveTimer: 0,
  previewTimer: 0,
  saveState: 'saved',
  storageWarned: false,
  lastSensor: 0,
  sensorsDirty: true,
  currentSource: '',
  runMode: 'blocks',
  backToBlocksNoted: false,
  // GĐ4
  view: 'home',        // 'home' | 'workspace'
  ctx: { kind: 'none' }, // { kind: 'project', id } | { kind: 'lesson', id }
  user: null,          // tài khoản đang đăng nhập (từ máy chủ)
  sync: null,          // bộ đồng bộ dữ liệu với máy chủ
  offline: false,      // đang mất kết nối máy chủ
  profile: null,       // { id: không gian lưu "<tài khoản>.<level>", name, avatar }
  progress: null,
  projectList: [],
  lesson: null,
  variant: 0,
  refs: new Map(),
  solPaths: new Map(),   // đường đúng của bài (lời giải mẫu), theo bài + biến thể sân
  ghosts: new GhostStore(),
  blackbox: null,       // hộp đen của lần chạy hiện tại
  lastSummary: null,    // nhật ký hộp đen của lần chạy vừa xong
  lastRunPath: null,    // vệt lần chạy trước { key, points }
  failedLessons: new Set(), // bài (biến thể) em đã làm sai trong buổi này: mở "đường đúng"
  classGhosts: null,
  grading: null,
  gradingJob: null,
  lessonPanel: null,
  // GĐ5
  teacher: false,      // tài khoản giáo viên / admin
  teacherView: null,
  health: null,         // Góc sức khỏe (nhắc nghỉ, bài vận động, kiểm tra mắt)
  preview: false,      // giáo viên đang xem lời giải mẫu (không lưu vào bài làm)
  presenting: false,   // chế độ trình chiếu
  author: null,        // { purpose: 'starter' | 'solution' | 'field', draft, fieldDef, isNew }
  authorLesson: null,
  // Tách 3 level
  track: 'robotics',   // chương trình đang học: 'robotics' (Level 1) | 'scratch' (Level 2) | 'python' (Level 3)
  studio: null,        // giao diện sân khấu của Level 2
  stageList: [],       // dự án sân khấu của em
  stageTimer: 0,
  monthChip: null,     // điểm thi đua tháng này của em (dòng ở trang chủ), nhớ ngắn hạn
};

function saveSettings() { local.set(SETTINGS_KEY, app.settings); }
const isPython = () => app.project && app.project.mode === 'python';
const inLesson = () => app.ctx.kind === 'lesson' && !!app.lesson;
const inAuthor = () => app.ctx.kind === 'author' && !!app.author;
// đang ở giao diện sân khấu (Level 2): dự án sân khấu hoặc bài học sân khấu
const inStudioCtx = () => app.ctx.kind === 'stage' || app.ctx.kind === 'stageLesson' || app.ctx.kind === 'stageAuthor';
// Level 3 (Python thuần): khu lập trình riêng
const inPylabCtx = () => app.ctx.kind === 'pyProject' || app.ctx.kind === 'pyLesson';
// đang soạn bài (khu lập trình robot hoặc sân khấu): không ghi vào dữ liệu học tập
const authoring = () => app.ctx.kind === 'author' || app.ctx.kind === 'stageAuthor';
// bài đang được chấm: bài học đang mở, hoặc bài giáo viên đang soạn
const gradeLesson = () => (inLesson() ? app.lesson : (inAuthor() ? app.authorLesson : null));
// giáo viên / admin thấy mọi bài; học sinh: lớp được bật "mở hết bài", hoặc chỉ những bài thầy cô đã mở cho lớp
// (máy chủ cũng kiểm tra: bài chưa mở thì không ghi sao, không tính điểm)
const unlockOpts = () => {
  if (app.teacher) return { unlockAll: true };
  const u = app.user;
  if (!u || u.role !== 'student') return {};
  if (u.unlockAll) return { unlockAll: true };
  // tài khoản nhớ trên máy từ bản cũ (chưa có danh sách bài được mở): mở dần theo thứ tự như trước
  return Array.isArray(u.unlocked) ? { unlocked: new Set(u.unlocked) } : {};
};
const lockedText = () => t(unlockOpts().unlocked ? 'home.lockedTeacher' : 'home.locked');
const starterCode = () => t('code.starter');

// ------------------------------------------------------------------ giao diện chung
function applyTheme() {
  document.documentElement.dataset.theme = app.settings.theme;
  const btn = $('#btnTheme');
  if (btn) btn.innerHTML = icon(app.settings.theme === 'dark' ? 'sun' : 'moon');
  if (app.editor) app.editor.setTheme(app.settings.theme);
  if (app.studio) app.studio.setTheme(app.settings.theme, lookFromSettings(app.settings));
  if (app.stage) app.stage.readTheme();
  if (app.view3d) app.view3d.readTheme();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', app.settings.theme === 'dark' ? '#0F1522' : '#FFFFFF');
}

function applyBrand() {
  document.documentElement.style.setProperty('--brand', CONFIG.brandColor);
  document.querySelectorAll('.brand-logo').forEach((el, i) => { el.innerHTML = mocEmblem(40, 'tb' + i); });
  refreshLogoDeco();
  document.title = `${CONFIG.appName} — ${t('app.tagline')}`;
  document.querySelectorAll('[data-app-name]').forEach((el) => { el.textContent = CONFIG.appName; });
}

function setSaveState(s) {
  app.saveState = s;
  document.querySelectorAll('#saveStatus, .st-save').forEach((el) => {
    el.dataset.state = s;
    el.textContent = t('save.' + s);
  });
}

function fieldName(f) {
  return (f.name && (f.name[getLang()] || f.name.vi)) || f.id;
}

function renderFieldOptions() {
  const sel = $('#fieldSelect');
  sel.innerHTML = listFields().map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(fieldName(f))}</option>`).join('');
  if (app.field && listFields().some((f) => f.id === app.field.id)) sel.value = app.field.id;
  sel.title = (app.field && app.field.description && (app.field.description[getLang()] || app.field.description.vi)) || '';
}

// Bảng "Xem Python" bên cạnh khối: chỉ khi giáo viên soạn bài (Level 1 học sinh chỉ làm việc với khối lệnh)
const previewOn = () => app.settings.showPython && previewAllowed();

function renderPreview() {
  if (!previewOn()) return;
  const { code } = app.editor.generate();
  if (syncMode()) { syncShowCode(code); return; }
  app.codeView.setCode(code, t('code.empty'));
}

// ------------------------------------------------------------------ Khối <-> Python hai chiều (2.21.0-beta.12)
// Kéo khối -> Python cập nhật; sửa Python -> (ngừng gõ 0,7 giây) đổi sang khối và nạp lại khu soạn. Python chưa đổi được
// (sai cú pháp, lệnh không có khối…) thì báo đúng dòng, khối giữ nguyên. Đang gõ thì không ghi đè chữ của em.
function ensureSyncEditor() {
  if (app.syncEditor) return app.syncEditor;
  app.syncEditor = new PyEditor($('#pySync'), {
    doc: '', lang: codeLang(), ariaLabel: t('sync.label'),
    onChange: () => onSyncEdit(),
    onDiagnostics: () => {},
  });
  app.syncEditor.view.contentDOM.addEventListener('blur', () => {
    // rời ô soạn: nếu Python đã khớp khối thì viết lại cho gọn (đúng như Python sinh từ khối)
    setTimeout(() => { if (!app.syncDirty && app.syncEditor && !app.syncEditor.view.hasFocus) renderPreview(); }, 0);
  });
  return app.syncEditor;
}

function syncShowCode(code) {
  const ed = ensureSyncEditor();
  $('#codeBody .preview').classList.add('is-sync');
  if (ed.view.hasFocus) return;
  // Python đang có chỗ chưa đổi được sang khối: chỉ viết lại khi em sửa khối (khối thành bản chính)
  if (app.syncDirty && !app.blocksChanged) return;
  const dropped = app.syncDirty, fromBlocks = app.blocksChanged;
  app.blocksChanged = false;
  app.syncDirty = false;
  clearTimeout(app.syncTimer);
  ed.setErrorLine(0);
  if (ed.getDoc() !== code) ed.setDoc(code);
  if (dropped || fromBlocks || !app.syncStatusSet) setSyncStatus('hint');
}

function setSyncStatus(state, text, line) {
  const el = $('#pySyncStatus');
  if (!el) return;
  app.syncStatusSet = state !== 'hint';
  el.dataset.state = state;
  const ico = state === 'error' ? 'alert' : state === 'ok' ? 'check' : state === 'typing' ? 'edit' : 'info';
  const msg = text || t(state === 'ok' ? 'sync.ok' : state === 'typing' ? 'sync.typing' : 'sync.hint');
  el.innerHTML = `${icon(ico, 15)}<span>${escapeHtml(msg)}${line ? ` <button class="link" data-line="${line}">${escapeHtml(t('sync.goLine', { line }))}</button>` : ''}</span>`;
  const b = el.querySelector('[data-line]');
  if (b) b.addEventListener('click', () => app.syncEditor && app.syncEditor.focusLine(Number(b.dataset.line)));
}

function onSyncEdit() {
  app.syncDirty = true;
  setSyncStatus('typing');
  clearTimeout(app.syncTimer);
  app.syncTimer = setTimeout(applySyncPython, 700);
}

const SYNC_ALWAYS = new Set(['rb_start', 'math_number', 'text']);
const SYNC_VAR = new Set(['variables_get', 'variables_set', 'math_change', 'go_bool_get', 'go_bool_set', 'go_list_set', 'go_list_item', 'go_list_replace', 'go_list_length', 'go_list2_set', 'go_list2_item', 'go_list2_replace', 'go_list2_length', 'rb_list_new']);
const SYNC_FN = new Set(['procedures_defnoreturn', 'procedures_defreturn', 'procedures_callnoreturn', 'procedures_callreturn']);

function applySyncPython() {
  if (!app.syncEditor || !syncMode()) return;
  const src = app.syncEditor.getDoc();
  const ws = app.editor.workspace;
  const variables = ws.getVariableMap().getAllVariables().map((v) => ({ name: v.name, id: v.getId(), type: v.type || '' }));
  const procedures = ws.getTopBlocks(false).filter((b) => /^procedures_def/.test(b.type)).map((b) => ({ name: b.getFieldValue('NAME') }));
  const r = pyToBlocks(src, { defs: BLOCK_DEFS, variables, procedures });
  if (!r.ok) {
    const e = r.errors[0];
    const key = 'sync.err.' + e.code;
    const msg = STRINGS.vi[key] ? t(key, { ...e.params, line: e.line }) : t('sync.err.generic', { line: e.line });
    setSyncStatus('error', msg, e.line || 0);
    app.syncEditor.setErrorLine(e.line || 0);
    return;
  }
  // bài học chỉ cho dùng một số khối
  const lesson = gradeLesson();
  if (lesson && lesson.allowed) {
    const allow = new Set(lesson.allowed);
    const bad = [...blockTypesOf(r.state)].filter((x) => !SYNC_ALWAYS.has(x) && !allow.has(x) && !(SYNC_VAR.has(x) && allow.has('variables')) && !(SYNC_FN.has(x) && allow.has('functions')));
    if (bad.length) {
      setSyncStatus('error', t('sync.notAllowed', { list: [...new Set(bad.map((x) => describeBlock({ type: x }, { lang: getLang() }).text.replace(/[?▸▾]/g, ' ').replace(/\s+/g, ' ').trim()))].join(', ') }));
      return;
    }
  }
  app.syncEditor.setErrorLine(0);
  app.editor.load(r.state);
  app.syncDirty = false;
  setSyncStatus('ok');
  scheduleSave();
}

function schedulePreview() {
  if (!previewOn()) return;
  clearTimeout(app.previewTimer);
  app.previewTimer = setTimeout(renderPreview, 120);
}

function updatePythonToggle() {
  const on = previewOn();
  $('#codeBody .preview').classList.toggle('is-sync', on && syncMode());
  if (!syncMode()) $('#codeBody .preview').classList.remove('is-sync');
  $('#codeBody').classList.toggle('with-preview', on);
  const btn = $('#btnShowPython');
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.classList.toggle('active', on);
  if (on) renderPreview();
  setTimeout(() => app.editor && app.editor.resize(), 0);
}

// ------------------------------------------------------------------ chế độ Khối / Python
function ensurePyEditor() {
  if (app.pyEditor) return app.pyEditor;
  app.pyEditor = new PyEditor($('#pyEditor'), {
    doc: (app.project && app.project.python) || starterCode(),
    lang: codeLang(),
    ariaLabel: t('code.pyLabel'),
    onChange: () => { app.project.python = app.pyEditor.getDoc(); scheduleSave(); },
    onDiagnostics: (list) => updatePyStatus(list),
  });
  // trạng thái ban đầu ngay lập tức (trình soạn chỉ kiểm tra lại sau khi học sinh ngừng gõ một chút)
  try { app.pyEditor.lastDiagnostics = lintPython(app.pyEditor.getDoc()); } catch (_) { app.pyEditor.lastDiagnostics = []; }
  updatePyStatus(app.pyEditor.lastDiagnostics);
  applyFontSize();
  return app.pyEditor;
}

function applyFontSize() {
  const size = app.presenting ? Math.max(22, app.settings.codeFontSize) : app.settings.codeFontSize;
  $('#pyEditor').style.setProperty('--code-size', size + 'px');
  if (app.pyEditor) app.pyEditor.refreshLayout();
}

function changeFontSize(delta) {
  app.settings.codeFontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, app.settings.codeFontSize + delta));
  applyFontSize();
  saveSettings();
}

// Chế độ lập trình được dùng: theo bài đang làm và theo level — Level 1 (Robotics) chỉ khối lệnh, Level 3 (Python)
// chỉ Python. Giáo viên soạn bài (code khởi đầu / lời giải) thì không giới hạn theo level.
function allowedModes() {
  const l = gradeLesson();
  const base = l ? l.modes : ['blocks', 'python'];
  if (inAuthor()) return base;
  const tr = TRACK_MODES[app.track] || ['blocks', 'python'];
  const both = base.filter((m) => tr.includes(m));
  return both.length ? both : base;
}
const modeAllowed = (mode) => allowedModes().includes(mode);
// Python sinh từ khối (rỗng nếu không có khối)
function blocksToPy(state) { try { return state ? pythonFromState(state) : ''; } catch (_) { return ''; } }
// Đưa tài liệu (dự án / bài làm) về đúng chế độ của level: sang Level 3 thì khối được đổi thành code Python
function fitDocToTrack(p) {
  if (modeAllowed(p.mode)) return p;
  if (modeAllowed('python')) {
    if (!p.python || !p.python.trim() || isStarter(p.python)) {
      const code = blocksToPy(p.blocks);
      p.python = code.trim() ? code : (p.python || starterCode());
      p.pythonGenerated = code;
    }
    p.mode = 'python';
  } else p.mode = 'blocks';
  return p;
}
// bảng Python bên cạnh khối: giáo viên soạn bài, và Level 1 (bản 2.21.0-beta.12: Python sửa được, khối đổi theo)
const previewAllowed = () => inAuthor() || app.track === 'robotics';
// Level 1 (không phải soạn bài): Python trong bảng sửa được, sửa xong khối đổi theo
const syncMode = () => app.track === 'robotics' && !inAuthor();

function applyModeUI() {
  const py = isPython();
  document.body.dataset.mode = py ? 'python' : 'blocks';
  for (const [id, mode] of [['#modeBlocks', 'blocks'], ['#modePython', 'python']]) {
    const b = $(id);
    const on = mode === (py ? 'python' : 'blocks');
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
    const allowed = modeAllowed(mode);
    b.classList.toggle('mode-locked', !allowed);
    b.title = allowed ? t(mode === 'blocks' ? 'mode.blocksTip' : 'mode.pythonTip') : t(mode === 'blocks' ? 'lesson.modeOnlyPython' : 'lesson.modeOnlyBlocks');
  }
  // bài chỉ làm bằng khối: ẩn nút chuyển sang Python (vẫn xem được Python sinh ra)
  $('#btnToPython').hidden = !modeAllowed('python');
  $('#btnFromBlocks').hidden = !modeAllowed('blocks');
  const titleIcon = document.querySelector('#codePane .pane-title > svg');
  if (titleIcon) titleIcon.outerHTML = icon(py ? 'python' : 'puzzle', 18);
  if (py) { ensurePyEditor(); app.pyEditor.refreshLayout(); }
  else setTimeout(() => app.editor && app.editor.resize(), 0);
}

// Code mẫu ban đầu (so sánh với cả hai ngôn ngữ để biết học sinh chưa viết gì)
const isStarter = (code) => code === STRINGS.vi['code.starter'] || code === STRINGS.en['code.starter'];

// Chuyển chế độ. Khi sang Python: nếu học sinh chưa tự sửa code thì tự lấy code sinh từ khối;
// convert = true (nút "Viết tiếp bằng Python" / "Lấy code từ khối"): lấy code từ khối, hỏi trước nếu sẽ mất code tự viết.
// Python không tự đổi ngược lại thành khối (code tự viết có thể không có khối tương ứng).
async function setMode(mode, opts = {}) {
  const p = app.project;
  if (!modeAllowed(mode)) { toast(t(mode === 'python' ? 'lesson.modeOnlyBlocks' : 'lesson.modeOnlyPython'), 'info'); return; }
  if (mode === p.mode && !opts.convert) return;
  if (mode === 'python') {
    ensurePyEditor();
    const { code } = app.editor.generate();
    const fromBlocks = code.trim() ? code : '';
    const current = app.pyEditor.getDoc();
    const untouched = !current.trim() || current === p.pythonGenerated || isStarter(current) || (inLesson() && current === app.lesson.starter.python);
    if (opts.convert && !fromBlocks) {
      toast(t('toast.noBlocks'), 'info');
      if (p.mode === 'python') return;
    } else if (fromBlocks && (opts.convert || untouched)) {
      if (current !== fromBlocks) {
        if (!untouched) {
          const okGo = await confirmDialog(t('dialog.replaceCodeTitle'), t('dialog.replaceCodeBody'));
          if (!okGo) return;
        }
        app.pyEditor.setDoc(fromBlocks);
        toast(t('toast.converted'), 'success');
      }
      p.python = fromBlocks;
      p.pythonGenerated = fromBlocks;
    } else {
      p.python = current;
    }
  } else if (app.pyEditor && !isStarter(app.pyEditor.getDoc()) && app.pyEditor.getDoc() !== p.pythonGenerated && !app.backToBlocksNoted) {
    app.backToBlocksNoted = true;
    toast(t('toast.backToBlocks'), 'info');
  }
  if (app.runner.isActive()) app.runner.stop();
  p.mode = mode;
  applyModeUI();
  if (mode === 'python') app.pyEditor.focus();
  scheduleSave();
}

function updatePyStatus(list) {
  const el = $('#pyStatus');
  if (!el) return;
  const errors = list.filter((d) => d.severity === 'error');
  const warns = list.filter((d) => d.severity === 'warning');
  if (!list.length) {
    el.dataset.state = 'ok';
    el.innerHTML = `${icon('check', 15)}<span class="py-status-text">${escapeHtml(t('py.ok'))}</span>`;
    el.title = '';
    delete el.dataset.line;
    return;
  }
  const d = errors[0] || warns[0];
  const fe = friendlyDiagnostic(d, codeLang());
  const where = t('console.lineLink', { line: d.line });
  el.dataset.state = errors.length ? 'error' : 'warning';
  el.dataset.line = d.line;
  el.dataset.col = d.col;
  el.title = `${where}: ${fe.message} ${fe.hint || ''}`.replace(/`/g, '').trim();
  el.innerHTML = `${icon('alert', 15)}<span class="py-status-text"><b>${escapeHtml(where)}:</b> ${richText(fe.message)}${fe.hint ? ' ' + richText(fe.hint) : ''}</span>` +
    (list.length > 1 ? `<span class="py-more">${escapeHtml(t('py.more', { n: list.length - 1 }))}</span>` : '');
}

// ------------------------------------------------------------------ chạy chương trình
function updateRunUI() {
  const s = app.runner.state;
  const active = s === 'running' || s === 'paused';
  $('#btnPause').disabled = !active;
  $('#btnStop').disabled = !active;
  const pauseBtn = $('#btnPause');
  pauseBtn.innerHTML = icon(s === 'paused' ? 'play' : 'pause') + `<span class="btn-label">${escapeHtml(t(s === 'paused' ? 'run.resume' : 'run.pause'))}</span>`;
  pauseBtn.classList.toggle('is-resume', s === 'paused');
  const chip = $('#statusChip');
  chip.dataset.state = s;
  chip.querySelector('span').textContent = t('status.' + s);
  document.body.dataset.runState = s;
  if (!active) {
    app.activeLine = 0;
    app.editor.highlight(null);
    app.codeView.setActive(0);
    if (app.pyEditor) app.pyEditor.setRunLine(0);
    app.console.cancelInput();
  }
  app.sensorsDirty = true;
}

function showError(err) {
  const lang = getLang();
  const fe = friendlyError(err, lang);
  if (app.runMode === 'python') {
    const lines = app.currentSource.split('\n');
    const snippet = fe.line ? { line: fe.line, text: lines[fe.line - 1] || '', col: err.isPySyntaxError ? fe.col : null } : null;
    app.console.error(fe, { line: fe.line, snippet, context: tracebackContext(err, lang) });
    if (fe.line && app.pyEditor) app.pyEditor.setErrorLine(fe.line);
    return;
  }
  const blockId = fe.line ? app.lineMap[fe.line] || null : null;
  const block = blockId ? app.editor.workspace.getBlockById(blockId) : null;
  const blockLabel = block ? block.toString(48) : '';
  app.console.error(fe, { line: fe.line, blockId, blockLabel });
  if (blockId) {
    const plain = (s) => s.replace(/`/g, '');
    app.editor.showError(blockId, `${fe.title}: ${plain(fe.message)}${fe.hint ? '\n' + plain(fe.hint) : ''}`);
  }
  if (app.settings.showPython) app.codeView.setError(fe.line);
}

function cancelGrading() {
  if (app.grading) { app.grading.ctl.detach(); app.grading = null; }
  if (app.gradingJob) { app.gradingJob.cancel(); app.gradingJob = null; }
  app.runner.tickHook = null;
}

// Bài học: gắn bộ chấm vào lần chạy (theo dõi từng nhịp, dừng khi về đích / hết giờ)
function beginGrading(src, mode) {
  cancelGrading();
  const lesson = gradeLesson();
  if (!lesson) return;
  const info = codeInfo(src, mode, mode === 'blocks' ? app.editor.programBlockCount() : null);
  const v = app.variant;
  app.grading = { lesson, variant: v, info, source: src, sabotage: app.runSabotage || null, ctl: attachGrading(app.runner, lesson, { info, reference: refFor(v), variant: v }) };
}

// Bấm vào khối trên khu soạn (như VEXcode GO / Scratch): robot làm ngay khối đó từ chỗ đang đứng, không cần "khi bắt đầu".
// Khối báo giá trị (cảm biến…): in giá trị ra Bảng thông báo. Bấm lại khi đang chạy thì dừng.
function runClickedBlock(json, kind) {
  if (app.view !== 'workspace' || isPython() || !json) return;
  unlockAudio();
  if (app.runner.isActive()) {
    const wasClick = app.clickRun;
    app.runner.stop();
    app.clickRun = false;
    if (wasClick) return;
  }
  cancelGrading();
  const HATS = new Set(['rb_start', 'go_when_started']);
  let body;
  if (kind === 'reporter') body = { type: 'go_print', inputs: { VALUE: { block: json } } };
  else if (HATS.has(json.type) || /^go_when_|^rb_when_|^rb_on_/.test(json.type)) body = json.next && json.next.block;
  else body = json;
  if (!body) return;
  const vars = (app.editor.save() || {}).variables || [];
  const state = { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 0, y: 0, next: { block: body } }] }, variables: vars };
  let src;
  try { src = pythonFromState(state); } catch (_) { return; }
  if (!src || !src.trim()) return;
  app.clickRun = true;
  app.runMode = 'blocks';
  app.lineMap = [null];
  app.warned = new Set();
  applyPlayRobot();
  app.runner.start(src, { keepWorld: true });
  if (app.runner.isActive()) boxStart('click');
  app.stage.dirty = true;
  app.sensorsDirty = true;
}

function startProgram(src, mode) {
  app.clickRun = false;
  applyTraps();
  const prof = applyPlayRobot();
  const eff = !prof && !gradeLesson() && app.progress ? simEffects(app.progress.robot) : null;
  app.runner.world.speedK = eff ? eff.speedK : 1;
  beginGrading(src, mode);
  app.runner.start(src);
  if (app.runner.isActive()) boxStart('run');
  app.stage.dirty = true;
}

// ------------------------------------------------------------------ hộp đen + vệt đường đi + bóng ma (2.21.0-beta.10)
// Mỗi lần bấm Chạy: ghi "hộp đen" (đường đi, biến đổi giá trị, va chạm, vì sao dừng) -> thẻ nhật ký ở Bảng thông báo,
// vệt lần trước trên sân, bóng ma (lần trước / lần tốt nhất / bạn cùng lớp) chạy cùng nhịp với robot.
const GHOST_DEFAULTS = { prev: true, correct: false, last: false, best: true, class: false };
const ghostOpts = () => ({ ...GHOST_DEFAULTS, ...(app.settings.ghost || {}) });
function ghostKey() {
  const lesson = gradeLesson();
  if (lesson) return `${inAuthor() ? 'author:' : ''}${lesson.id}:${app.variant}`;
  return app.field ? `free:${app.field.id}` : '';
}

function boxStart(kind) {
  if (app.blackbox) app.blackbox.detach();
  app.blackbox = new BlackBox().attach(app.runner);
  app.blackbox.kind = kind;
  app.blackbox.key = ghostKey();
}

function boxEnd(state) {
  const box = app.blackbox;
  if (!box) return null;
  app.blackbox = null;
  let reason = state === 'done' ? 'finished' : state;
  if (state === 'done' && app.grading && app.grading.ctl.finishedBy) reason = app.grading.ctl.finishedBy;   // 'goal' | 'time'
  const w = app.runner.world;
  if (reason === 'finished' && w.robot.lastBlocked) reason = 'blocked';
  const sum = box.finish(reason);
  if (box.kind === 'click') return null;          // bấm thử một khối: không ghi nhật ký
  sum.key = box.key;
  sum.traps = app.runSabotage ? TRAP_KEYS.filter((k) => app.runSabotage[k]) : [];
  app.lastSummary = sum;
  // vệt lần trước: chỉ khi robot không vẽ bằng bút (nét bút đã cho thấy đường đi, vệt mờ đè lên chỉ làm rối)
  app.lastRunPath = sum.key === ghostKey() && sum.path.length > 1 && !w.trail.length ? { key: sum.key, points: sum.path.map((p) => [p[1], p[2]]) } : null;
  // chạy tự do (không phải bài học): nhớ làm bóng ma "lần trước"
  if (!app.grading && !gradeLesson() && app.profile) app.ghosts.record(app.profile.id, sum.key, { path: sum.path, seconds: sum.seconds });
  setTimeout(() => showBoxCard(sum), 0);           // sau thông báo "Hoàn thành" / lỗi
  refreshOverlay();
  return sum;
}

function showBoxCard(sum) {
  const lessonTime = gradeLesson() ? gradeLesson().timeLimit : 0;
  const stats = t('bbox.line', { sec: fmtNum(sum.seconds, 1), cmd: sum.commands, dist: sum.distance, turn: sum.turned });
  const coll = sum.collisions ? `<span class="bbox-bad">${escapeHtml(t('bbox.collisions', { n: sum.collisions }))}</span>` : escapeHtml(t('bbox.noCollision'));
  const end = sum.end && sum.end.reason;
  const endKey = ['finished', 'goal', 'time', 'error', 'stopped', 'blocked'].includes(end) ? end : 'finished';
  const vars = sum.vars.length
    ? `<ul class="bbox-vars">${sum.vars.slice(0, 12).map((v) => {
      const vals = v.values.length > 9 ? [...v.values.slice(0, 4), '…', ...v.values.slice(-4)] : v.values;
      return `<li><code>${escapeHtml(v.name)}</code>: <span class="bbox-seq">${vals.map((x) => escapeHtml(x)).join('<span class="arrow">→</span>')}</span> <small>(${escapeHtml(t('bbox.times', { n: v.times }))})</small></li>`;
    }).join('')}</ul>`
    : `<div>${escapeHtml(t('bbox.noVars'))}</div>`;
  const html = `<details><summary><span class="bbox-title">${escapeHtml(t('bbox.title'))}</span><span class="bbox-stats">${escapeHtml(stats)} · ${coll}</span></summary>
    <div class="bbox-body">
      <div><h4>${escapeHtml(t('bbox.why'))}</h4>${escapeHtml(t('bbox.end.' + endKey, { sec: lessonTime }))}${sum.lineLost ? ` <span class="bbox-bad">${escapeHtml(t('bbox.lineLost', { n: sum.lineLost }))}</span>` : ''}${sum.dropped ? ` <span class="bbox-bad">${escapeHtml(t('bbox.dropped', { n: sum.dropped }))}</span>` : ''}</div>
      <div><h4>${escapeHtml(t('bbox.vars'))}</h4>${vars}</div>
      ${sum.traps && sum.traps.length ? `<div><h4>${escapeHtml(t('trap.menu'))}</h4>${escapeHtml(sum.traps.map((k) => t('trap.' + k)).join(' · '))}</div>` : ''}
    </div></details>`;
  app.console.addMessage('blackbox', 'history', html);
}

// dấu hiệu lỗi của một lần làm sai (để gom các bài sai giống nhau): các yêu cầu chưa đạt
function failSignature(combined) {
  if (!combined || combined.passed) return '';
  const all = [...(combined.extra || []), ...((combined.items && combined.items.pass) || [])];
  return all.filter((x) => !x.ok).map((x) => (x.check && (x.check.id || x.check.type)) || '?').sort().join(',').slice(0, 120);
}

// lần chạy bài đã được chấm: nhớ trên máy (bóng ma) + gửi lên máy chủ (bạn cùng lớp, thầy cô xem lại)
function recordLessonRun(g, combined) {
  const sum = app.lastSummary;
  if (!sum || !g || app.preview || inAuthor()) return;
  const key = `${g.lesson.id}:${g.variant}`;
  if (sum.key !== key) return;
  const passed = !!(combined && combined.passed), stars = (combined && combined.stars) || 0;
  if (app.profile) app.ghosts.record(app.profile.id, key, { path: sum.path, seconds: sum.seconds, stars, passed });
  if (!passed) app.failedLessons.add(key);
  if (app.user && app.user.role === 'student') {
    app.ghosts.upload({
      lesson: g.lesson.id, level: 1, variant: g.variant, mode: app.runMode === 'python' ? 'python' : 'blocks',
      passed, stars, durationDs: Math.round(sum.seconds * 10), commands: sum.commands, collisions: sum.collisions,
      signature: failSignature(combined), code: String(g.source || '').slice(0, 20000),
      path: compactPath(sum.path, GHOST_POINTS),
      summary: { end: sum.end, distance: sum.distance, turned: sum.turned, lineLost: sum.lineLost, traps: sum.traps || [],
        vars: sum.vars.slice(0, 10).map((v) => ({ name: v.name.slice(0, 40), values: v.values.slice(-8), times: v.times })) },
    });
  }
  refreshOverlay();
}

function correctPath(lesson, v) {
  const k = `${inAuthor() ? 'author:' : ''}${lesson.id}:${v}`;
  if (!app.solPaths.has(k)) {
    let pts = null;
    try { const ref = computeReference(lesson, v, fieldDefs(), solutionSource(lesson)); pts = ref && ref.ok ? ref.path : null; } catch (_) { pts = null; }
    app.solPaths.set(k, pts);
  }
  return app.solPaths.get(k);
}

// đường đúng: chỉ mở sau khi em đã làm thử bài (sai) ít nhất một lần, hoặc đã đạt bài; thầy cô luôn xem được
function correctAllowed(lesson) {
  if (!lesson || app.rush) return false;
  if (app.teacher || app.preview || inAuthor()) return true;
  return app.failedLessons.has(`${lesson.id}:${app.variant}`) || starsOf(app.progress, lesson.id) > 0;
}

let classGhostReq = 0;
function refreshOverlay() {
  if (!app.stage) return;
  const o = ghostOpts();
  const key = ghostKey();
  const lesson = gradeLesson();
  const paths = [], ghosts = [];
  if (app.rush) { app.stage.setOverlay(null); updateGhostMenu(''); return; }
  if (lesson && o.correct && correctAllowed(lesson)) {
    const pts = correctPath(lesson, app.variant);
    if (pts && pts.length > 1) paths.push({ points: pts, color: '#059669', width: 3, dash: true, alpha: 0.75, label: true });
  }
  if (o.prev && app.lastRunPath && app.lastRunPath.key === key) paths.push({ points: app.lastRunPath.points, color: '#94A3B8', width: 4, alpha: 0.55 });
  const mine = app.profile ? app.ghosts.get(app.profile.id, key) : {};
  if (o.last && mine.last) ghosts.push({ path: mine.last.path, color: GHOST_COLORS.last, label: t('ghost.label.last') });
  if (lesson && o.best && mine.best) ghosts.push({ path: mine.best.path, color: GHOST_COLORS.best, label: `${t('ghost.label.best')} · ${fmtNum(mine.best.seconds, 1)}s` });
  let note = '';
  if (lesson && o.class && !inAuthor()) {
    const cache = app.classGhosts && app.classGhosts.key === key ? app.classGhosts : null;
    if (cache && cache.data) {
      cache.data.classmates.forEach((c, i) => {
        const first = String(c.name || '').trim().split(/\s+/).pop();
        ghosts.push({ path: c.path, color: GHOST_COLORS.class[i % GHOST_COLORS.class.length], label: `${first} · ${fmtNum(c.durationDs / 10, 1)}s` });
      });
      if (!cache.data.classmates.length) note = t('ghost.classNone');
    } else if (cache && cache.failed) note = t('ghost.classOffline');
    if (!cache || Date.now() - cache.at > 60_000) {
      const req = ++classGhostReq;
      const v = app.variant;
      app.classGhosts = { key, at: Date.now(), data: cache ? cache.data : null, failed: false };
      app.ghosts.classmates(lesson.id, v).then((data) => {
        if (req !== classGhostReq || ghostKey() !== key) return;
        app.classGhosts = { key, at: Date.now(), data, failed: !data };
        refreshOverlay();
      });
    }
  }
  if (!note && ghosts.length) note = t('ghost.hint');
  app.stage.setOverlay({ paths, ghosts });
  updateGhostMenu(note);
}

function updateGhostMenu(note) {
  const menu = $('#ghostMenu');
  if (!menu) return;
  const o = ghostOpts();
  const lesson = gradeLesson();
  for (const inp of menu.querySelectorAll('input[data-ghost]')) inp.checked = !!o[inp.dataset.ghost];
  for (const el of menu.querySelectorAll('[data-ghost-lesson]')) el.hidden = !lesson;
  for (const el of menu.querySelectorAll('[data-ghost-online]')) el.hidden = !lesson || !app.user || inAuthor();
  const corr = menu.querySelector('input[data-ghost="correct"]');
  const locked = lesson && !correctAllowed(lesson);
  corr.disabled = !!locked;
  corr.closest('.ghost-opt').classList.toggle('is-locked', !!locked);
  corr.closest('.ghost-opt').title = locked ? t('ghost.correctLocked') : '';
  if (note !== undefined) $('#ghostNote').textContent = locked && o.correct ? t('ghost.correctLocked') : note;
  const any = Object.entries(o).some(([k, val]) => val && k !== 'prev');
  $('#btnGhost').setAttribute('aria-pressed', String(any));
}


// ------------------------------------------------------------------ Debug Rush – sửa "code bị nguyền" (2.21.0-beta.10)
// Bài em đã qua: lời giải mẫu bị cài 1–3 lời nguyền (đổi số, đổi lựa chọn, mất khối, đổi chỗ). Sửa cho đạt bài trong
// thời gian giới hạn để nhận huy hiệu. Chạy như chế độ xem lời giải: không ghi đè bài làm của em, không tính lượt làm bài.
const CURSE_INFO = blockInfo(BLOCK_DEFS);
const HINT_PENALTY = 20;

function rushLessons() {
  return lessonsList().filter((l) => l.kind !== 'stage' && l.kind !== 'py' && l.solution && l.solution.blocks && starsOf(app.progress, l.id) > 0);
}

function showRushPicker() {
  const list = rushLessons();
  const row = (l) => {
    const r = app.progress.rush[l.id];
    const rec = r && r.best !== null ? t('rush.best', { s: fmtNum(r.best, 1), n: r.wins }) : t('rush.notYet');
    return `<button class="rush-row" data-act="rush" data-id="${escapeHtml(l.id)}">${icon('bug', 20)}<span class="rush-name"><b>${escapeHtml(pick(l.title))}</b><small>${escapeHtml(rec)}</small></span>${icon('play', 18)}</button>`;
  };
  const html = list.length
    ? `<p class="rush-intro">${escapeHtml(t('rush.intro'))}</p><div class="rush-list">${list.map(row).join('')}</div>`
    : `<div class="nb-empty">${icon('bug', 40)}<p>${escapeHtml(t('rush.none'))}</p></div>`;
  openModal({
    title: t('rush.title'), html, cls: 'rush-modal', buttons: [{ text: t('help.close'), value: false }],
    onOpen: (root, close) => root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act="rush"]');
      if (b) { close(false); startRush(b.dataset.id); }
    }),
  });
}

// bản bị nguyền: lấy từ dữ liệu tạo sẵn (đổi bản mỗi lần thắng); bài thầy cô tự soạn: tạo lúc chạy, chấm từng phần nhỏ
async function cursedFor(lesson) {
  const pre = CURSES[lesson.id];
  const wins = (app.progress.rush[lesson.id] || {}).wins || 0;
  if (pre && pre.hash === solutionHash(lesson.solution.blocks) && pre.list.length) {
    const c = pre.list[(wins + Math.floor(Math.random() * pre.list.length)) % pre.list.length];
    return { state: JSON.parse(JSON.stringify(c.state)), bugs: c.bugs };
  }
  toast(t('rush.preparing'), 'info');
  const count = curseCount(lesson.solution.blocks, CURSE_INFO);
  const fails = async (state) => {
    const src = pythonFromState(state);
    const info = codeInfo(src, 'blocks', blockCountFromState(state));
    for (let v = 0; v < lesson.variants.length; v++) {
      const job = runVariantAsync(lesson, v, src, { info, reference: refFor(v), fieldDefs: fieldDefs() });
      const r = await job.promise;
      if (!r) return null;
      if (r.error || r.timedOut || !r.items.pass.every((x) => x.ok)) return true;
    }
    return false;
  };
  return makeCursedAsync(lesson.solution.blocks, { info: CURSE_INFO, seed: wins + 1 + Math.floor(Math.random() * 1000), count, fails, tries: 8 });
}

async function startRush(id) {
  const lesson = getLesson(id);
  if (!lesson || !lesson.solution || !lesson.solution.blocks) return;
  if (!app.lesson || app.lesson.id !== id || !inLesson()) await openLesson(id, { expand: false });
  if (!inLesson() || app.lesson.id !== id) return;
  await saveNow(false);
  endRush(false);
  const c = await cursedFor(lesson);
  if (!c || !inLesson() || app.lesson.id !== id) { if (!c) toast(t('rush.failed'), 'error'); return; }
  if (app.runner.isActive()) app.runner.stop();
  reset();
  app.preview = true;    // không lưu vào bài làm của em
  app.rush = { lessonId: id, original: assignIds(JSON.parse(JSON.stringify(lesson.solution.blocks))), bugs: c.bugs, start: performance.now(), limit: rushSeconds(c.bugs.length), penalty: 0, hints: 0, over: false, won: false, timer: 0 };
  loadDocument({ ...app.project, mode: 'blocks', blocks: c.state }, app.field);
  app.lastRunPath = null;
  app.console.clear();
  app.console.addMessage('rush', 'bug', `<div class="msg-title">${escapeHtml(t('rush.started', { n: c.bugs.length }))}</div><div class="msg-body">${richText(t('rush.rules', { s: app.rush.limit, p: HINT_PENALTY }))}</div>`);
  renderRushChip();
  app.rush.timer = setInterval(renderRushChip, 250);
  updateLessonPanel();
  refreshOverlay();
}

const rushElapsed = () => (app.rush ? (performance.now() - app.rush.start) / 1000 + app.rush.penalty : 0);

function renderRushChip() {
  let chip = $('#rushChip');
  const r = app.rush;
  if (!r) { if (chip) chip.remove(); return; }
  if (!chip) {
    chip = document.createElement('div');
    chip.id = 'rushChip';
    chip.className = 'rush-chip';
    chip.setAttribute('role', 'timer');
    chip.innerHTML = `<span class="rush-ico">${icon('bug', 18)}</span><b class="rush-time"></b><span class="rush-left"></span>
      <button class="btn btn-sm rush-hint" data-rush="hint">${icon('bulb', 15)}<span>${escapeHtml(t('rush.hint', { p: HINT_PENALTY }))}</span></button>
      <button class="btn btn-sm btn-ghost rush-quit" data-rush="quit" aria-label="${escapeHtml(t('rush.quit'))}" title="${escapeHtml(t('rush.quit'))}">${icon('close', 15)}</button>`;
    chip.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rush]');
      if (!b) return;
      if (b.dataset.rush === 'hint') rushHint();
      else endRush(true);
    });
    $('.stage-body').appendChild(chip);
  }
  const left = r.limit - rushElapsed();
  if (!r.over && !r.won && left <= 0) {
    r.over = true;
    app.console.warn(t('rush.timeUp'));
  }
  const s = Math.max(0, Math.ceil(left));
  chip.querySelector('.rush-time').textContent = r.won ? t('rush.wonChip') : (r.over ? t('rush.overChip') : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  chip.querySelector('.rush-left').textContent = r.won || r.over ? '' : t('rush.curses', { n: r.bugs.length });
  chip.classList.toggle('is-low', !r.over && !r.won && left <= 20);
  chip.classList.toggle('is-over', r.over && !r.won);
  chip.classList.toggle('is-won', r.won);
  chip.querySelector('.rush-hint').disabled = r.won || r.hints >= r.bugs.length;
}

// gợi ý: chỉ ra khối có lời nguyền (tô sáng) + kiểu lời nguyền — thêm 20 giây vào thời gian
function rushHint() {
  const r = app.rush;
  if (!r || r.won || r.hints >= r.bugs.length) return;
  const bug = r.bugs[r.hints++];
  r.penalty += HINT_PENALTY;
  const target = bug.kind === 'drop' ? bug.parentId : bug.id;
  if (target) app.editor.focusBlock(target);
  app.console.info(t('rush.hint.' + bug.kind, { block: blockName(bug.block, bug.id) }));
  renderRushChip();
}

// chữ trên khối (lấy khối trong lời giải gốc theo id nếu có, để hiện đúng số / lựa chọn), bỏ ký hiệu ô trống "?" và nút "▸"
function findBlock(state, id) {
  let hit = null;
  const visit = (b) => { if (!b || hit) return; if (b.id === id) { hit = b; return; } for (const i of Object.values(b.inputs || {})) visit(i.block); if (b.next) visit(b.next.block); };
  for (const b of (state && state.blocks && state.blocks.blocks) || []) visit(b);
  return hit;
}
function blockName(type, id) {
  const orig = id && app.rush && app.rush.original ? findBlock(app.rush.original, id) : null;
  const block = orig ? (({ next, ...rest }) => rest)(orig) : { type };
  const text = describeBlock(block, { variables: (app.rush && app.rush.original && app.rush.original.variables) || [], lang: getLang() }).text;
  return text.replace(/[?▸▾]/g, ' ').replace(/\s+/g, ' ').trim() || type;
}
const numText = (x) => fmtNum(Number(x), Number.isInteger(Number(x)) ? 0 : 1);

function bugText(b) {
  const lang = getLang();
  if (b.kind === 'num') return t('rush.bug.num', { block: blockName(b.block, b.id), from: numText(b.from), to: numText(b.to) });
  if (b.kind === 'pick') return t('rush.bug.pick', { block: blockName(b.block, b.id), from: optionLabel(b.block, b.field, b.from, lang), to: optionLabel(b.block, b.field, b.to, lang) });
  if (b.kind === 'drop') return t('rush.bug.drop', { block: blockName(b.block, b.id) });
  return t('rush.bug.swap', { block: blockName(b.block, b.id), other: blockName(b.other, b.otherId) });
}

async function rushResult(lesson, combined) {
  const r = app.rush;
  app.console.addMessage('result ' + (combined.passed ? 'pass' : 'fail'), combined.passed ? 'starFill' : 'target', resultHtml(lesson, combined));
  if (!combined.passed || r.won) return;
  if (r.over) { app.console.info(t('rush.passedLate')); return; }
  r.won = true;
  const secs = Math.round(rushElapsed() * 10) / 10;
  clearInterval(r.timer);
  renderRushChip();
  const rec = recordRush(app.progress, lesson.id, secs);
  const badges = app.teacher ? [] : awardBadges(app.progress, lessonsList(), getBadges(app.track), { projects: projectCount() });
  if (!app.teacher) saveProgress(app.profile.id, app.progress);
  const html = `<div class="rush-win">
      <div class="rush-win-time">${icon('bolt', 30)}<b>${escapeHtml(fmtNum(secs, 1))}</b><span>${escapeHtml(t('rush.seconds'))}</span></div>
      <p>${escapeHtml(t(rec.best === secs && rec.wins > 1 ? 'rush.newBest' : 'rush.wonBody', { best: fmtNum(rec.best, 1) }))}</p>
      <h4>${escapeHtml(t('rush.brokeTitle'))}</h4>
      <ul class="rush-bugs">${r.bugs.map((b) => `<li>${icon('check', 15)}${escapeHtml(bugText(b))}</li>`).join('')}</ul>
      ${badges.length ? `<div class="rush-badges">${badges.map((b) => `<span class="badge-chip" style="--c:${escapeHtml(b.color)}">${icon(b.icon, 18)}${escapeHtml(pick(b.name))}</span>`).join('')}</div>` : ''}
    </div>`;
  const choice = await openModal({
    title: t('rush.wonTitle'), html, cls: 'rush-modal',
    buttons: [{ text: t('rush.backLesson'), value: 'back' }, { text: t('rush.again'), value: 'again', primary: true, act: 'again' }],
  });
  if (!app.rush || app.rush !== r) return;
  if (choice === 'again') startRush(lesson.id);
  else endRush(true);
}

// kết thúc Debug Rush; restore: nạp lại bài làm của em
function endRush(restore) {
  const r = app.rush;
  if (!r) return;
  clearInterval(r.timer);
  app.rush = null;
  renderRushChip();
  refreshOverlay();
  if (restore && inLesson()) {
    if (app.runner.isActive()) app.runner.stop();
    app.preview = false;
    const doc = lessonDoc(app.lesson);
    loadDocument(doc, app.field);
    app.console.clear();
    updateLessonPanel();
  } else app.preview = false;
}

function showNotebook() {
  openNotebook({
    progress: app.progress, lessons: lessonsList(), statements: CURSE_INFO.statements,
    extra: [], lessonTitle: (id) => { const l = getLesson(id); return l ? pick(l.title) : id; },
    theme: app.settings.theme, cb: lookFromSettings(app.settings),
    onSave: (p) => saveProgress(app.profile.id, p),
  }).then(() => { if (app.view === 'home') renderHomeView(); });
}

// ------------------------------------------------------------------ Sân bẫy (2.21.0-beta.13)
// Cảm biến nhiễu, sàn trơn, pin yếu, va chạm làm rơi đồ — để em viết chương trình chịu được sai lệch như robot thật.
// Mỗi lần bấm Chạy dùng một seed mới (mỗi lần chạy khác nhau một chút); các sân thử phụ của bài được chấm cùng bẫy đó.
const TRAP_KEYS = ['noise', 'slip', 'battery', 'drop'];
const trapOpts = () => ({ noise: false, slip: false, battery: false, drop: false, level: 0.7, ...(app.settings.trap || {}) });
const trapsOn = () => { const o = trapOpts(); return TRAP_KEYS.some((k) => o[k]); };
// cấu hình bẫy cho một lần chạy (null = sân bình thường)
function trapConfig() {
  if (!trapsOn()) return null;
  const o = trapOpts();
  return { noise: o.noise ? o.level : 0, slip: o.slip ? o.level : 0, battery: o.battery ? o.level : 0, drop: !!o.drop, seed: 1 + Math.floor(Math.random() * 1e9) };
}
function applyTraps() {
  app.runSabotage = trapConfig();
  app.runner.setSabotage(app.runSabotage);
}
function updateTrapUI() {
  const o = trapOpts();
  const menu = $('#trapMenu');
  if (!menu) return;
  for (const inp of menu.querySelectorAll('input[data-trap]')) inp.checked = !!o[inp.dataset.trap];
  for (const b of menu.querySelectorAll('[data-level]')) b.setAttribute('aria-checked', String(Number(b.dataset.level) === o.level));
  const on = TRAP_KEYS.filter((k) => o[k]);
  $('#btnTrap').setAttribute('aria-pressed', String(on.length > 0));
  const chip = $('#trapChip');
  chip.hidden = !on.length;
  if (on.length) chip.innerHTML = `${icon('alert', 15)}<span>${escapeHtml(t('trap.chip', { list: on.map((k) => t('trap.' + k)).join(' · ') }))}</span>`;
}
function bindTrapMenu() {
  const btn = $('#btnTrap'), menu = $('#trapMenu');
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    $('#ghostMenu').hidden = true;
    menu.hidden = !menu.hidden;
    btn.setAttribute('aria-expanded', String(!menu.hidden));
  });
  menu.addEventListener('change', (e) => {
    const k = e.target && e.target.dataset && e.target.dataset.trap;
    if (!k) return;
    app.settings.trap = { ...trapOpts(), [k]: e.target.checked };
    saveSettings();
    updateTrapUI();
  });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]');
    if (!b) return;
    app.settings.trap = { ...trapOpts(), level: Number(b.dataset.level) };
    saveSettings();
    updateTrapUI();
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) close(); });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); btn.focus(); } });
  updateTrapUI();
}

// ------------------------------------------------------------------ Xuất sang VEX IQ thế hệ 2 (2.21.0-beta.14)
// Chương trình khối Level 1 -> Python của VEX IQ (tự khai báo thiết bị, cổng chỉnh được) để nạp vào robot thật bằng VEXcode IQ.
const iqPorts = () => ({ ...IQ_DEFAULT_PORTS, ...(app.settings.iqPorts || {}) });

// ------------------------------------------------------------------ robot trên sân Dự án (bản 2.21.0-beta.29)
// settings.playRobot = 'std' hoặc id một robot trong Xưởng lắp ráp. Robot em lắp chỉ chạy ở sân Dự án Level 1;
// bài học (và bài thầy cô đang soạn) luôn dùng robot chuẩn để chấm công bằng.
const playRobotOf = () => {
  const id = app.settings.playRobot;
  if (!id || id === 'std' || !app.progress) return null;
  return normalizeGarage(app.progress.robot).robots.find((r) => r.id === id && r.parts.length) || null;
};
const playAllowed = () => app.track === 'robotics' && !gradeLesson();
function playProfile() {
  if (!playAllowed()) return null;
  const r = playRobotOf();
  return r ? profileOf(app.progress.robot, r.id) : null;
}
function applyPlayRobot() {
  if (playAllowed() && app.settings.playRobot && app.settings.playRobot !== 'std' && !playRobotOf()) {
    app.settings.playRobot = 'std';
    saveSettings();
    toast(t('play.gone'), 'info');
  }
  const p = playProfile();
  if (app.runner && app.runner.world) app.runner.world.setBuild(p);
  if (app.stage) { app.stage.setBuildShape(p ? p.shape : null); app.stage.dirty = true; }
  if (app.view3d) { const rb = p ? playRobotOf() : null; app.view3d.setRobotParts(rb ? rb.parts : null, rb ? rb.chains || [] : []); }
  renderRobotPick();
  return p;
}
function renderRobotPick() {
  const sel = $('#robotPick');
  if (!sel) return;
  const robots = app.progress ? normalizeGarage(app.progress.robot).robots.filter((r) => r.parts.length) : [];
  sel.closest('label').hidden = !robots.length;
  const cur = robots.some((r) => r.id === app.settings.playRobot) ? app.settings.playRobot : 'std';
  sel.innerHTML = [`<option value="std">${escapeHtml(t('play.std'))}</option>`, ...robots.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`)].join('');
  sel.value = cur;
}
// cổng + quãng đường mỗi vòng bánh của robot em lắp (để xuất VEX IQ đúng như robot thật)
function builtIQ() {
  if (!playProfile()) return null;
  const r = playRobotOf(), a = analyzeRobot({ parts: r.parts, wires: r.wires, chains: r.chains });
  const port = (id) => (id && r.wires[id]) || null;
  const firstWired = (ids) => ids.find((id) => port(id)) || null;
  const left = firstWired(a.drive.left), right = firstWired(a.drive.right);
  const ports = { ...iqPorts() };
  for (const [k, id] of [['left', left], ['right', right], ['optical', a.go.eye], ['distance', a.go.distance], ['touchled', a.go.ledBumper], ['bumper', a.go.bumper], ['claw', a.go.claw]]) if (port(id)) ports[k] = port(id);
  const m = a.motors.find((x) => x.id === left);
  const travel = m && m.travel ? Math.round(m.travel * m.ratio.num / m.ratio.den) : 200;
  return { ports, travel };
}
function showExportIQ() {
  if (!app.editor) return;
  const lang = getLang();
  const portSel = (k, used) => `<label class="${used ? '' : 'iq-unused'}">${escapeHtml(t('iq.port.' + k))}<select data-port="${k}">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${iqPorts()[k] === i + 1 ? ' selected' : ''}>${escapeHtml(t('iq.portN', { n: i + 1 }))}</option>`).join('')}</select></label>`;
  const html = `<ol class="iq-steps">${[1, 2, 3, 4].map((i) => `<li>${richText(t('iq.step' + i))}</li>`).join('')}</ol>
    <div class="iq-ports" data-slot="ports"></div>
    <pre class="iq-code" data-slot="code" tabindex="0"></pre>
    <ul class="iq-notes" data-slot="notes"></ul>
    <p class="iq-warn">${escapeHtml(t('iq.warn'))}</p>`;
  let current = null;
  const name = () => String((app.project && app.project.name) || (app.lesson && pick(app.lesson.title)) || 'co-learn').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase() || 'co_learn';
  return openModal({
    title: t('iq.title'), html, cls: 'iq-modal',
    buttons: [{ text: t('help.close'), value: false }, { text: t('iq.download'), value: 'download', icon: 'download', act: 'download' }, { text: t('iq.copy'), value: 'copy', primary: true, icon: 'copy', act: 'copy' }],
    onOpen: (root) => {
      const render = () => {
        const built = builtIQ();
        current = generateIQ(app.editor.workspace, built ? built.ports : iqPorts(), lang, { wheelTravel: built ? built.travel : (app.progress && normalizeBuild(app.progress.robot).done ? wheelTravel(app.progress.robot) : 200) });
        const used = new Set(current.devices);
        const map = { left: 'drivetrain', right: 'drivetrain', optical: 'optical_1', distance: 'distance_1', touchled: 'touchled_1', bumper: 'bumper_1', claw: 'claw_motor' };
        root.querySelector('[data-slot="ports"]').innerHTML = IQ_PORT_KEYS.map((k) => portSel(k, used.has(map[k]))).join('');
        if (built) { for (const el of root.querySelectorAll('[data-slot="ports"] select')) { el.value = String(built.ports[el.dataset.port]); el.disabled = true; } }
        root.querySelector('[data-slot="code"]').textContent = current.code;
        // hai thiết bị đang dùng cùng một cổng
        const ports = built ? built.ports : iqPorts(), taken = new Map(), dup = [];
        for (const k of IQ_PORT_KEYS) { if (!used.has(map[k])) continue; const n = ports[k]; if (taken.has(n)) dup.push(t('iq.dupPort', { n, a: t('iq.port.' + taken.get(n)), b: t('iq.port.' + k) })); else taken.set(n, k); }
        root.querySelector('[data-slot="notes"]').innerHTML = [...(built ? [t('iq.fromBuild')] : []), ...dup, ...new Set(current.notes.map((n) => n.msg))].map((m) => `<li>${escapeHtml(m)}</li>`).join('');
      };
      root.addEventListener('change', (e) => {
        const k = e.target && e.target.dataset && e.target.dataset.port;
        if (!k) return;
        app.settings.iqPorts = { ...iqPorts(), [k]: Number(e.target.value) };
        saveSettings();
        render();
      });
      // các nút ở chân hộp thoại: sao chép / tải về mà không đóng hộp thoại
      for (const act of ['copy', 'download']) {
        const btn = root.querySelector(`.modal-foot [data-act="${act}"]`);
        if (!btn) continue;
        const clone = btn.cloneNode(true);
        btn.replaceWith(clone);
        clone.addEventListener('click', async () => {
          if (!current) return;
          if (act === 'copy') {
            try { await navigator.clipboard.writeText(current.code); toast(t('iq.copied'), 'success'); } catch (_) {
              const ta = document.createElement('textarea'); ta.value = current.code; document.body.appendChild(ta); ta.select();
              try { document.execCommand('copy'); toast(t('iq.copied'), 'success'); } catch (__) { /* bỏ qua */ }
              ta.remove();
            }
          } else {
            const blob = new Blob([current.code], { type: 'text/x-python' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = name() + '.py';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }
        });
      }
      render();
    },
  });
}

function bindGhostMenu() {
  const btn = $('#btnGhost'), menu = $('#ghostMenu');
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    $('#trapMenu').hidden = true;
    menu.hidden = !menu.hidden;
    btn.setAttribute('aria-expanded', String(!menu.hidden));
    if (!menu.hidden) refreshOverlay();
  });
  menu.addEventListener('change', (e) => {
    const k = e.target && e.target.dataset && e.target.dataset.ghost;
    if (!k) return;
    app.settings.ghost = { ...ghostOpts(), [k]: e.target.checked };
    saveSettings();
    refreshOverlay();
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); btn.focus(); } });
}

function run() {
  if (app.view !== 'workspace') return;
  unlockAudio();
  if (app.runner.isActive()) app.runner.stop();
  cancelGrading();
  app.console.clear();
  app.warned = new Set();
  app.editor.clearErrors();
  if (isPython()) {
    const src = app.pyEditor.getDoc();
    app.runMode = 'python';
    app.currentSource = src;
    app.lineMap = [null];
    app.pyEditor.setErrorLine(0);
    if (!src.trim()) {
      app.console.info(t('console.emptyPython'));
      app.runner.reset();
      return;
    }
    app.console.info(t('console.started', { field: fieldName(app.field) }));
    // các lưu ý (không chặn việc chạy), ví dụ quên () sau lệnh robot
    let notes = [];
    try { notes = lintPython(src).filter((d) => d.severity === 'warning').slice(0, 3); } catch (_) { notes = []; }
    for (const d of notes) {
      const fe = friendlyDiagnostic(d, codeLang());
      app.console.note(fe.message, d.line);
    }
    startProgram(src, 'python');
    return;
  }
  app.runMode = 'blocks';
  const { code, lineMap } = app.editor.generate();
  app.lineMap = lineMap;
  app.currentSource = code;
  if (app.settings.showPython) { app.codeView.setCode(code, t('code.empty')); }
  if (!app.editor.hasStartBlock()) {
    app.console.warn(t('console.noStart'));
    app.runner.reset();
    return;
  }
  if (!code.trim()) {
    app.console.info(t('console.emptyProgram'));
    app.runner.reset();
    return;
  }
  app.console.info(t('console.started', { field: fieldName(app.field) }));
  startProgram(code, 'blocks');
}

function togglePause() {
  const r = app.runner;
  if (r.state === 'running') r.pause();
  else if (r.state === 'paused') r.resume();
}

function stop() {
  if (!app.runner.isActive()) return;
  app.runner.stop();
  app.console.info(t('console.stopped'));
}

function reset() {
  cancelGrading();
  app.runner.reset();
  app.editor.clearErrors();
  if (app.settings.showPython) app.codeView.setError(0);
  if (app.pyEditor) app.pyEditor.setErrorLine(0);
  app.stage.effects = [];
  app.stage.dirty = true;
  app.sensorsDirty = true;
}

function doUndo() { if (isPython()) ensurePyEditor().undo(); else app.editor.undo(); }
function doRedo() { if (isPython()) ensurePyEditor().redo(); else app.editor.redo(); }

// ------------------------------------------------------------------ sân
function setField(f) {
  if (app.runner.isActive()) app.runner.stop();
  cancelGrading();
  app.field = f;
  app.runner.setField(f);
  app.stage.setWorld(app.runner.world);
  if (app.view3d) app.view3d.setWorld(app.runner.world);
  applyPlayRobot();
  updateRunUI();
  refreshOverlay();
}

function fieldSeed(id) {
  const seeds = app.project && app.project.fieldSeeds;
  return seeds && seeds[id] !== undefined ? seeds[id] : undefined;
}

function changeField(id) {
  if (inLesson()) return;
  const f = getField(id, fieldSeed(id));
  if (!f) return;
  setField(f);
  app.project.fieldId = f.id;
  $('#btnNewMaze').hidden = !f.generator;
  renderFieldOptions();
  scheduleSave();
}

// Mê cung mới: hạt giống ngẫu nhiên, lưu vào dự án để lần chạy sau vẫn là mê cung này
function newMaze() {
  if (!app.field.generator || inLesson()) return;
  if (!app.project.fieldSeeds) app.project.fieldSeeds = {};
  app.project.fieldSeeds[app.field.id] = Math.floor(Math.random() * 1e9);
  changeField(app.field.id);
  toast(t('toast.newMaze'), 'success');
}

// ------------------------------------------------------------------ lưu trữ
function collectProject() {
  if (!app.project) return;
  app.project.blocks = app.editor.save();
  if (app.pyEditor) app.project.python = app.pyEditor.getDoc();
  if (app.ctx.kind === 'project') {
    app.project.name = $('#projectName').value.trim() || t('project.defaultName');
    app.project.fieldId = app.field.id;
  }
}

function scheduleSave() {
  if (app.ctx.kind === 'none' || authoring() || app.preview || !app.profile) return;
  setSaveState('unsaved');
  clearTimeout(app.saveTimer);
  app.saveTimer = setTimeout(() => saveNow(false), 700);
}

// Bài làm của bài học được lưu trong tiến độ của hồ sơ
function lessonCodeOf(p) {
  return { mode: p.mode, blocks: p.blocks, python: p.python || '', pythonGenerated: p.pythonGenerated || '' };
}

// Bản mới của ứng dụng: bộ nhớ đệm (service worker) trả bản cũ cho lần mở này và cài bản mới ở chế độ nền; cài xong thì
// service worker mới nắm quyền (controllerchange). Vừa mở trang, chưa bấm / gõ gì: tải lại ngay. Đang làm: hiện thông báo
// có nút "Tải lại" (lưu bài trước) — không tự tải lại để không cắt ngang. Lần đầu cài (chưa có bản cũ) thì không cần.
function watchAppUpdate() {
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller;
  const openedAt = performance.now();
  let touched = false, handled = false;
  const mark = () => { touched = true; };
  window.addEventListener('pointerdown', mark, { once: true, capture: true });
  window.addEventListener('keydown', mark, { once: true, capture: true });
  const reload = async () => {
    try { if (app.runner && app.runner.state !== 'running') await saveNow(false); else saveSync(); } catch (_) { /* vẫn tải lại */ }
    location.reload();
  };
  sw.addEventListener('controllerchange', () => {
    if (!hadController || handled) return;
    handled = true;
    if (!touched && performance.now() - openedAt < 20000) reload();
    else toast(t('toast.newVersion'), 'info', { sticky: true, action: { label: t('toast.reload'), onClick: reload } });
  });
  sw.register('sw.js').catch(() => {});
}

async function saveNow(showToast) {
  clearTimeout(app.saveTimer);
  // xem lời giải mẫu / đang soạn bài: không ghi vào bài làm hay dự án của học sinh
  if (!app.profile || app.ctx.kind === 'none' || authoring() || app.preview) { if (showToast) toast(t('toast.saved'), 'success'); return; }
  setSaveState('saving');
  let ok;
  if (inStudioCtx()) {
    ok = await saveStudioDoc();
  } else if (inPylabCtx()) {
    ok = await savePylabDoc();
  } else if (app.ctx.kind === 'lesson') {
    collectProject();
    const e = entryOf(app.progress, app.ctx.id);
    e.code = lessonCodeOf(app.project);
    e.updatedAt = Date.now();
    ok = await saveProgress(app.profile.id, app.progress);
  } else {
    collectProject();
    ok = await saveProject(app.profile.id, app.project);
    rememberProjectMeta(app.project);
  }
  setSaveState(ok ? 'saved' : 'failed');
  if (!ok && !app.storageWarned) { app.storageWarned = true; toast(t('toast.storageWarn'), 'error'); }
  if (ok && showToast) toast(t('toast.saved'), 'success');
}

function saveSync() {
  if (!app.profile) return;
  try {
    if (app.preview || authoring()) {
      saveProgressSync(app.profile.id, app.progress);
    } else if (app.ctx.kind === 'stageLesson') {
      app.studio.collect();
      const e = entryOf(app.progress, app.ctx.id);
      e.code = stageCodeOf(app.studio.project);
      e.updatedAt = Date.now();
      saveProgressSync(app.profile.id, app.progress);
    } else if (app.ctx.kind === 'stage') {
      app.studio.collect();
      saveStageSync(app.profile.id, app.studio.project);
      saveProgressSync(app.profile.id, app.progress);
    } else if (app.ctx.kind === 'pyLesson') {
      const e = entryOf(app.progress, app.ctx.id);
      e.code = { mode: 'python', python: app.pylab.code() };
      e.updatedAt = Date.now();
      saveProgressSync(app.profile.id, app.progress);
    } else if (app.ctx.kind === 'pyProject') {
      app.pylab.collect();
      saveProjectSync(app.profile.id, app.pylab.project);
      saveProgressSync(app.profile.id, app.progress);
    } else if (app.ctx.kind === 'lesson') {
      collectProject();
      entryOf(app.progress, app.ctx.id).code = lessonCodeOf(app.project);
      saveProgressSync(app.profile.id, app.progress);
    } else if (app.ctx.kind === 'project') {
      collectProject();
      saveProjectSync(app.profile.id, app.project);
      saveProgressSync(app.profile.id, app.progress);
    } else {
      saveProgressSync(app.profile.id, app.progress);
    }
  } catch (_) { /* bỏ qua */ }
}

function rememberProjectMeta(p) {
  const i = app.projectList.findIndex((m) => m.id === p.id);
  const meta = { id: p.id, name: p.name, fieldId: p.fieldId, mode: p.mode, createdAt: p.createdAt, updatedAt: p.updatedAt };
  if (i >= 0) app.projectList[i] = meta; else app.projectList.unshift(meta);
}

function setLast(view, id) {
  if (!app.progress) return;
  app.progress.last = { view, id: id || null };
  app.progress.updatedAt = Date.now();
}

// ------------------------------------------------------------------ khung nhìn: trang chủ / khu làm việc
// Nút "quay lại" của trình duyệt: mỗi lần chuyển sang một trang khác trang chủ (bài học / dự án, sân khấu, Python,
// trang quản lý) thì ghi một bước vào lịch sử; bấm quay lại -> về trang trước trong ứng dụng (trang quản lý nếu đi từ đó,
// còn lại là trang chủ) thay vì rời khỏi ứng dụng. Đang mở hộp thoại / khung nhắc nghỉ: quay lại chỉ đóng khung đó.
// Bấm logo về trang chủ: bỏ các bước đã ghi (lần quay lại sau không lặp lại trang cũ).
const nav = { depth: 0, ignore: 0, busy: false, teacherAt: 0 };
function trackNav(prev, view) {
  if (nav.busy || !prev || prev === view || typeof history === 'undefined') return;
  if (view === 'home') {
    if (nav.depth > 0) { nav.ignore++; history.go(-nav.depth); }
    nav.depth = 0; nav.teacherAt = 0;
    return;
  }
  history.pushState({ rn: view }, '');
  nav.depth++;
  if (view === 'teacher') nav.teacherAt = nav.depth;
}
async function onBrowserBack() {
  if (nav.ignore > 0) { nav.ignore--; return; }
  nav.depth = Math.max(0, nav.depth - 1);
  if (!app.profile || document.querySelector('.auth-screen')) return;
  // hộp thoại / khung đang mở: đóng nó và ở lại trang hiện tại
  const modal = [...document.querySelectorAll('.modal-backdrop:not(.closing)')].pop();
  const hl = document.querySelector('.hl-overlay');
  if (modal || hl) {
    if (hl && app.health) app.health.dismiss();
    else if (modal) { const x = modal.querySelector('.modal-x'); if (x) x.click(); }
    if (app.view !== 'home') { history.pushState({ rn: app.view }, ''); nav.depth++; }
    return;
  }
  if (app.view === 'home') return;
  // đang trong trận / màn Bộ bài: quay lại về bản đồ ải (lần nữa mới về trang chủ)
  if (app.view === 'arena' && app.arena && (!$('#arenaBattle').hidden || !$('#arenaDeck').hidden)) {
    history.pushState({ rn: 'arena' }, '');
    nav.depth++;
    nav.busy = true;
    try { await showArena({ chapter: app.arena.cfg && app.arena.cfg.chapter }); } finally { nav.busy = false; }
    return;
  }
  nav.busy = true;
  try {
    if (nav.teacherAt && nav.depth >= nav.teacherAt && app.view !== 'teacher') await showTeacher();
    else { nav.teacherAt = 0; nav.depth = 0; await showHome(); }
  } finally { nav.busy = false; }
}

function setView(view) {
  trackNav(app.view, view);
  app.view = view;
  document.body.dataset.view = view;
  $('#home').hidden = view !== 'home';
  $('#teacher').hidden = view !== 'teacher';
  $('#english').hidden = view !== 'english';
  $('#build').hidden = view !== 'build';
  $('#arena').hidden = view !== 'arena';
  if (app.arena && view !== 'arena') app.arena.leave();
  if (app.arenaMap && view !== 'arena') app.arenaMap.hide();
  setTimeout(updatePageComments, 0);
  if (view !== 'workspace' && view !== 'studio' && view !== 'pylab') { const a = $('#app'); if (a) a.scrollTop = 0; }
  if (app.buildView) { if (view === 'build') app.buildView.enter(); else app.buildView.leave(); }
  $('#workspace').hidden = view !== 'workspace';
  $('#studio').hidden = view !== 'studio';
  $('#pylab').hidden = view !== 'pylab';
  if (view === 'pylab' && app.pylab) setTimeout(() => app.pylab.resize(), 0);
  if (view === 'workspace') {
    applyPlayRobot();
    setTimeout(() => { app.editor.resize(); app.stage.resize(); if (app.pyEditor) app.pyEditor.refreshLayout(); }, 0);
  } else if (view === 'studio' && app.studio) {
    setTimeout(() => app.studio.resize(), 0);
  }
}

function setCtx(ctx) {
  const was = app.ctx && app.ctx.kind;
  app.ctx = ctx;
  document.body.dataset.ctx = ctx.kind;
  if (app.editor && (was === 'author') !== (ctx.kind === 'author')) updatePythonToggle();
  updatePageComments();
}

// Bình luận ở CUỐI TRANG (bản 2.21.0-beta.17, như dưới video YouTube): phần học vẫn vừa một màn hình, cuộn xuống là tới
// khu bình luận của bài đang làm (cả 3 môn). Không hiện khi chưa đăng nhập, khi thầy cô soạn bài / xem lời giải.
const LESSON_VIEWS = { lesson: 'workspace', stageLesson: 'studio', pyLesson: 'pylab' };
function updatePageComments() {
  const box = $('#pageComments');
  if (!box) return;
  const kind = app.ctx && app.ctx.kind;
  const id = app.ctx && app.ctx.id;
  const on = !!(LESSON_VIEWS[kind] && app.view === LESSON_VIEWS[kind] && id && app.user && !app.preview);
  document.body.classList.toggle('has-page-comments', on);
  box.hidden = !on;
  if (!on) { closeLive(); delete box.dataset.lesson; return; }
  if (box.dataset.lesson !== id) {
    box.dataset.lesson = id;
    box.innerHTML = `<div class="pc-inner"><section data-comments-host="${escapeHtml(id)}"></section></div>`;
  }
  const topbar = document.querySelector('.topbar');
  if (topbar) document.documentElement.style.setProperty('--topbar-h', topbar.offsetHeight + 'px');
}

// Level (chương trình học) đang dùng. Học sinh: theo level được giao; giáo viên / admin: tự chọn để xem thử.
const staffTrackKey = (u) => `rn.staffTrack.${u.id}`;
function setTrack(track, { remember = true } = {}) {
  app.track = TRACKS.includes(track) ? track : 'robotics';
  document.body.dataset.track = app.track;
  if (remember && app.user && app.teacher) local.set(staffTrackKey(app.user), app.track);
}
function trackForUser(u) {
  if (!isStaffUser(u)) return trackOfUserLevel(Number(u.level));
  const saved = local.get(staffTrackKey(u), 'robotics');
  return TRACKS.includes(saved) ? saved : 'robotics';
}
// học sinh chỉ mở được bài thuộc level của em; giáo viên mở bài level nào thì chuyển sang level đó
function lessonTrackOk(lesson) {
  const tr = trackOfChapter(lesson.level);
  if (tr === app.track) return true;
  if (!app.teacher) return false;
  setTrack(tr);
  return true;
}
const projectCount = () => (app.track === 'scratch' ? app.stageList.length : app.projectList.length);

// Mở một tài liệu (dự án hoặc bài làm) vào khu lập trình
function loadDocument(p, field) {
  if (app.runner.isActive()) app.runner.stop();
  cancelGrading();
  app.project = p;
  app.backToBlocksNoted = false;
  app.editor.load(p.blocks);
  app.syncDirty = false;
  clearTimeout(app.syncTimer);
  if (app.syncEditor) app.syncEditor.setErrorLine(0);
  schedulePreview();
  if (app.pyEditor) app.pyEditor.setDoc(p.python || (inLesson() ? '' : starterCode()));
  applyModeUI();
  setField(field);
  app.runner.reset();
  app.console.clear();
  renderPreview();
  setSaveState('saved');
}

async function leaveWorkspace() {
  if (app.runner.isActive()) app.runner.stop();
  cancelGrading();
  if (app.studio && inStudioCtx()) app.studio.leave();
  if (app.pylab && inPylabCtx()) app.pylab.leave();
  if (app.ctx.kind !== 'none') await saveNow(false);
  endRush(false);
  app.preview = false;
  if (app.ctx.kind === 'author') { app.author = null; app.authorLesson = null; app.refs.clear(); }
  if (app.ctx.kind === 'stageAuthor') app.stageAuthor = null;
}

// ------------------------------------------------------------------ dự án của em
// dự án robot mới: Level 3 (Python) bắt đầu bằng code Python, các level khác bằng khối lệnh
function newRobotProject(name, fieldId = 'grid') {
  const p = newProject(name, fieldId);
  if (app.track === 'python') { p.mode = 'python'; p.python = PY_PROJECT_STARTER[getLang()] || PY_PROJECT_STARTER.vi; }
  return p;
}

async function openProject(id) {
  if (app.track === 'scratch') { await openStage(id); return; }
  if (app.track === 'python') { await openPyProject(id); return; }
  await leaveWorkspace();
  let p = id ? await loadStoredProject(app.profile.id, id) : null;
  if (!p) {
    p = newRobotProject(t('project.defaultName'), 'grid');
    await saveProject(app.profile.id, p);
    rememberProjectMeta(p);
  }
  app.lesson = null;
  setCtx({ kind: 'project', id: p.id });
  fitDocToTrack(p);
  app.editor.setAllowed(null);
  $('#projectName').value = p.name;
  const f = getField(p.fieldId || 'grid', p.fieldSeeds && p.fieldSeeds[p.fieldId]);
  loadDocument(p, f);
  $('#btnNewMaze').hidden = !f.generator;
  renderFieldOptions();
  setView('workspace');
  setLast('project', p.id);
  saveProgress(app.profile.id, app.progress);
  maybeTour();
}

async function openFreePlay() {
  const list = await listProjects(app.profile.id);
  app.projectList = list;
  await openProject(list.length ? list[0].id : null);
}

async function newProjectAction() {
  const n = app.projectList.length + 1;
  const name = await promptDialog(t('dialog.newTitle'), n > 1 ? t('project.defaultNameN', { n }) : t('project.defaultName'));
  if (name === null) return;
  await leaveWorkspace();
  const fieldId = app.field && listFields().some((f) => f.id === app.field.id) ? app.field.id : 'grid';
  const p = newRobotProject((name || '').trim().slice(0, 80) || t(app.track === 'python' ? 'pl.defaultName' : 'project.defaultName'), fieldId);
  await saveProject(app.profile.id, p);
  rememberProjectMeta(p);
  await openProject(p.id);
  toast(t('toast.newProject'), 'success');
  checkBadges();
}

function exportAction() {
  collectProject();
  const file = safeFileName(app.project.name);
  downloadJson(app.project, file);
  toast(t('toast.exported', { file }), 'success');
}

// Mở file dự án: thêm vào "Dự án của em" (không ghi đè dự án đang có) rồi mở ra
async function openFileAction(file) {
  let raw = null;
  try { raw = await readJsonFile(file); } catch (_) { raw = null; }
  if (app.track === 'scratch') { await importStageFile(raw); return; }
  let p;
  try {
    p = normalizeProject(raw);
  } catch (_) {
    toast(t(raw && raw.kind === 'stage' ? 'st.fileIsStage' : 'dialog.badFile', { app: CONFIG.appName }), 'error');
    return;
  }
  const okGo = await confirmDialog(t('dialog.openTitle'), t('dialog.openBody', { name: p.name }));
  if (!okGo) return;
  if (app.projectList.some((m) => m.id === p.id)) p.id = newProject(p.name).id;
  await saveProject(app.profile.id, p);
  rememberProjectMeta(p);
  await openProject(p.id);
  toast(t('toast.opened', { name: p.name }), 'success');
  checkBadges();
}

async function showProjects() {
  const cur = app.ctx.kind === 'project' || app.ctx.kind === 'pyProject';
  if (cur) await saveNow(false);
  openProjectsDialog({ pid: app.profile.id, currentId: cur ? app.ctx.id : null, ...(app.track === 'python' ? { store: PY_STORE, title: t('pl.projectsTitle') } : {}) }, {
    open: (id) => openProject(id),
    create: () => newProjectAction(),
    importFile: () => { const fi = $('#fileInput'); fi.value = ''; fi.click(); },
    changed: async (id, deleted) => {
      app.projectList = await listProjects(app.profile.id);
      checkBadges();
      if ((app.ctx.kind !== 'project' && app.ctx.kind !== 'pyProject') || id !== app.ctx.id) return;
      if (deleted) { setCtx({ kind: 'none' }); await openFreePlay(); return; }
      const p = await loadStoredProject(app.profile.id, id);
      if (p && app.ctx.kind === 'pyProject') { app.pylab.project.name = p.name; const n = $('#pylab .pl-name'); if (n) n.value = p.name; }
      else if (p) { app.project.name = p.name; $('#projectName').value = p.name; }
    },
  });
}

// ------------------------------------------------------------------ bài học
function refFor(v) {
  const lesson = gradeLesson();
  if (!lesson || !needsReference(lesson)) return null;
  const key = `${inAuthor() ? 'author:' : ''}${lesson.id}:${v}`;
  if (!app.refs.has(key)) {
    let ref = null;
    try { ref = computeReference(lesson, v, fieldDefs(), solutionSource(lesson)); } catch (_) { ref = null; }
    app.refs.set(key, ref);
  }
  return app.refs.get(key);
}

function lessonVariantField(v) {
  const lesson = gradeLesson();
  const hasShape = [...lesson.pass, ...lesson.stars2, ...lesson.stars3].some((c) => c.type === 'drawShape');
  const ref = hasShape ? refFor(v) : null;
  return lessonField(lesson, v, fieldDefs(), ref ? { guides: guidesFromReference(ref) } : undefined);
}

function lessonDoc(lesson) {
  const e = app.progress.lessons[lesson.id];
  const saved = e && e.code;
  if (saved && (saved.blocks || saved.python)) {
    const doc = {
      id: 'lesson:' + lesson.id, name: pick(lesson.title), mode: modeAllowed(saved.mode) ? saved.mode : preferredMode(lesson),
      blocks: saved.blocks || JSON.parse(JSON.stringify(DEFAULT_WORKSPACE)), python: saved.python || lesson.starter.python || '',
      pythonGenerated: saved.pythonGenerated || '', fieldId: 'lesson', fieldSeeds: {},
    };
    if (doc.mode === 'python' && !doc.python.trim()) doc.python = blocksToPy(saved.blocks);
    return doc;
  }
  return starterDoc(lesson);
}

// chế độ mở bài: chế độ mặc định của bài nếu level cho phép, không thì chế độ của level
function preferredMode(lesson) { return modeAllowed(lesson.defaultMode) ? lesson.defaultMode : allowedModes()[0]; }

function starterDoc(lesson) {
  const doc = {
    id: 'lesson:' + lesson.id, name: pick(lesson.title), mode: preferredMode(lesson),
    blocks: JSON.parse(JSON.stringify(lesson.starter.blocks || DEFAULT_WORKSPACE)),
    python: lesson.starter.python || '', pythonGenerated: '', fieldId: 'lesson', fieldSeeds: {},
  };
  if (doc.mode === 'python' && !doc.python.trim() && lesson.starter.blocks) doc.python = blocksToPy(lesson.starter.blocks);
  return doc;
}

// lộ trình của level đang học (mỗi level một lộ trình riêng)
function lessonsList() { return getTrackLessons(app.track); }

async function openLesson(id, opts = {}) {
  const lesson = getLesson(id);
  if (!lesson) return;
  if (!lessonTrackOk(lesson)) {
    toast(t('home.otherLevel'), 'info');
    return;
  }
  if (!isUnlocked(app.progress, lessonsList(), id, unlockOpts())) {
    // thầy cô có thể vừa mở bài này: hỏi lại máy chủ một lần
    if (unlockOpts().unlocked) await refreshUser();
    if (!isUnlocked(app.progress, lessonsList(), id, unlockOpts())) {
      toast(lockedText(), 'info');
      return;
    }
  }
  if (lesson.kind === 'stage') { await openStageLesson(lesson, opts); return; }
  if (lesson.kind === 'py') { await openPyLesson(lesson, opts); return; }
  await leaveWorkspace();
  if (lesson.custom) app.refs.clear(); // bài tự soạn có thể vừa được sửa
  app.lesson = lesson;
  app.variant = 0;
  setCtx({ kind: 'lesson', id: lesson.id });
  app.editor.setAllowed(lesson.allowed);
  loadDocument(lessonDoc(lesson), lessonVariantField(0));
  $('#btnNewMaze').hidden = true;
  renderLessonChrome();
  if (opts.expand !== false) app.lessonPanel.collapse(false);
  setView('workspace');
  setLast('lesson', lesson.id);
  saveProgress(app.profile.id, app.progress);
  if (opts.solution && app.teacher) showSolutionPreview();
  else maybeTour();
}

// Giáo viên xem lời giải mẫu ngay trong bài (không ghi đè bài làm của học sinh)
function showSolutionPreview() {
  if (!inLesson() || !app.teacher) return;
  const l = app.lesson;
  const doc = {
    ...app.project,
    mode: l.solution.blocks ? 'blocks' : 'python',
    blocks: l.solution.blocks ? JSON.parse(JSON.stringify(l.solution.blocks)) : JSON.parse(JSON.stringify(DEFAULT_WORKSPACE)),
    python: l.solution.python || '',
  };
  saveNow(false).then(() => {
    app.preview = true;
    loadDocument(doc, app.field);
    if (app.pyEditor) app.pyEditor.setDoc(doc.python || '');
    app.lessonPanel.collapse(false);
    updateLessonPanel();
    app.console.info(t('lesson.previewNote'));
  });
}

function exitPreview() {
  if (!app.preview || !inLesson()) return;
  app.preview = false;
  const doc = lessonDoc(app.lesson);
  loadDocument(doc, app.field);
  if (app.pyEditor) app.pyEditor.setDoc(doc.python || '');
  updateLessonPanel();
}

function renderLessonChrome() {
  const lesson = app.lesson;
  if (!lesson) return;
  const n = lessonNumber(lesson);
  $('#lessonTitle').innerHTML = `<span class="lt-level">${escapeHtml(t('lesson.badge', { level: chapterNumber(lesson.level), n }))}</span><span class="lt-name">${escapeHtml(pick(lesson.title))}</span>`;
  $('#lessonTitle').title = pick(lesson.goal);
  $('#lessonField span').textContent = fieldName(app.field);
  updateLessonPanel();
}

function updateLessonPanel() {
  const lesson = app.lesson;
  if (!lesson) return;
  refreshOverlay();
  const lessons = lessonsList();
  const next = nextAfter(lessons, lesson.id);
  const ref = lesson.illustration.path ? refFor(app.variant) : null;
  const e = app.progress.lessons[lesson.id];
  app.lessonPanel.show(lesson, {
    stars: starsOf(app.progress, lesson.id),
    hints: e ? e.hints : 0,
    variant: app.variant,
    field: app.field,
    path: ref ? ref.path : null,
    next,
    nextOpen: next ? isUnlocked(app.progress, lessons, next.id, unlockOpts()) : false,
    teacher: app.teacher,
    preview: app.preview && !app.rush,
  });
}

function selectVariant(v) {
  if (!inLesson() || v === app.variant || v < 0 || v >= app.lesson.variants.length) return;
  app.variant = v;
  setField(lessonVariantField(v));
  app.console.clear();
  app.console.info(t('lesson.variantShown', { n: v + 1 }));
  updateLessonPanel();
}

async function restartLesson() {
  if (!inLesson()) return;
  const okGo = await confirmDialog(t('lesson.restartTitle'), t('lesson.restartBody'));
  if (!okGo) return;
  const doc = starterDoc(app.lesson);
  loadDocument(doc, app.field);
  if (app.pyEditor) app.pyEditor.setDoc(doc.python || '');
  await saveNow(false);
}

// Chương trình chạy xong trên sân đang xem -> chấm các sân thử còn lại (không hiển thị) -> kết quả
async function finishGrading() {
  const g = app.grading;
  if (!g) return;
  app.grading = null;
  const r0 = g.ctl.evaluate();
  g.ctl.detach();
  const lesson = g.lesson;
  const results = [r0];
  const ok = (r) => !r.error && !r.timedOut && r.items.pass.every((x) => x.ok);
  if (ok(r0) && lesson.variants.length > 1) {
    const others = lesson.variants.map((_, i) => i).filter((i) => i !== g.variant);
    app.console.info(t('grade.checking'));
    for (const v of others) {
      const job = runVariantAsync(lesson, v, g.source, { info: g.info, reference: refFor(v), fieldDefs: fieldDefs(), sabotage: g.sabotage || null });
      app.gradingJob = job;
      const res = await job.promise;
      if (app.gradingJob !== job || !res) return;
      app.gradingJob = null;
      results.push(res);
      if (!ok(res)) break;
    }
  }
  if (gradeLesson() !== lesson) return;
  results.sort((a, b) => a.variant - b.variant);
  const combined = combineResults(lesson, results);
  recordLessonRun(g, combined);
  presentResult(lesson, combined);
}

function resultHtml(lesson, combined) {
  const lang = getLang();
  const field = app.field;
  const nv = lesson.variants.length;
  const row = (x) => `<li class="${x.ok ? 'ok' : 'bad'}">${icon(x.ok ? 'check' : 'close', 15)}<span>${richText(checkLabel(x.check, lang, field))}${x.ok ? '' : `<small>${richText(checkDetail(x, lang, field, nv))}</small>`}</span></li>`;
  const head = combined.passed
    ? `<div class="msg-title res-title">${escapeHtml(t('grade.passed', { stars: combined.stars }))} <span class="res-stars">${starsHtml(combined.stars, 16)}</span></div>`
    : `<div class="msg-title res-title">${escapeHtml(t('grade.failed'))}</div>`;
  const must = [...combined.extra, ...combined.items.pass];
  let html = `${head}<ul class="res-list">${must.map(row).join('')}</ul>`;
  const more = [...combined.items.stars2, ...combined.items.stars3];
  if (combined.passed && combined.stars < 3) html += `<div class="res-more">${escapeHtml(t('grade.moreStars'))}</div><ul class="res-list">${more.map(row).join('')}</ul>`;
  if (!combined.passed) html += `<div class="msg-hint">${escapeHtml(t('grade.tryHint'))}</div>`;
  return html;
}

function checkBadges() {
  if (!app.progress) return [];
  const earned = awardBadges(app.progress, lessonsList(), getBadges(app.track), { projects: projectCount() });
  if (earned.length) {
    saveProgress(app.profile.id, app.progress);
    for (const b of earned) toast(t('toast.badge', { name: pick(b.name) }), 'success');
    updateProfileButton();
  }
  return earned;
}

async function presentResult(lesson, combined) {
  if (app.rush && app.rush.lessonId === lesson.id) { rushResult(lesson, combined); return; }
  // giáo viên xem lời giải / đang soạn bài: chỉ hiện kết quả, không ghi vào tiến độ của học sinh
  if (app.preview || inAuthor()) {
    app.console.addMessage('result ' + (combined.passed ? 'pass' : 'fail'), combined.passed ? 'starFill' : 'target', resultHtml(lesson, combined));
    return;
  }
  const rec = recordAttempt(app.progress, lesson, combined);
  const badges = combined.passed ? awardBadges(app.progress, lessonsList(), getBadges(app.track), { projects: projectCount() }) : [];
  entryOf(app.progress, lesson.id).code = lessonCodeOf((collectProject(), app.project));
  saveProgress(app.profile.id, app.progress);
  app.console.addMessage('result ' + (combined.passed ? 'pass' : 'fail'), combined.passed ? 'starFill' : 'target', resultHtml(lesson, combined));
  updateLessonPanel();
  updateProfileButton();
  if (!combined.passed) return;
  const next = nextAfter(lessonsList(), lesson.id);
  const choice = await showWin({ result: combined, record: rec, badges, next, ...(await winInfo(next, rec, badges)) });
  if (app.lesson !== lesson) return;
  if (choice === 'next' && next) openLesson(next.id);
  else if (choice === 'retry') reset();
  else if (choice === 'home') showHome();
}

function gradingStoppedEarly(kind) {
  const g = app.grading;
  if (!g) return;
  cancelGrading();
  if (kind === 'error' && (app.preview || inAuthor())) return;
  if (kind === 'error') {
    recordLessonRun(g, { passed: false, stars: 0, extra: [{ ok: false, check: { type: 'noError' } }] });
    recordAttempt(app.progress, g.lesson, { passed: false, stars: 0 });
    saveProgress(app.profile.id, app.progress);
    // hiện sau thông báo lỗi (bộ thực thi báo trạng thái trước rồi mới báo lỗi)
    setTimeout(() => app.console.info(t('grade.errorNoGrade')), 0);
  } else if (kind === 'stopped') {
    app.console.info(t('grade.stoppedNoGrade'));
  }
}

// ------------------------------------------------------------------ Level 3 – Python thuần (thuật toán + rùa vẽ)
function ensurePylab() {
  if (app.pylab) return app.pylab;
  app.pylab = new PyLabView($('#pylab'), {
    onChange: () => scheduleSave(),
    onRun: () => unlockAudio(),
    onGraded: (lesson, res, src) => presentPyResult(lesson, res, src),
    onHint: (lesson, n) => { noteHint(app.progress, lesson.id, n); saveProgress(app.profile.id, app.progress); },
    teacher: () => app.teacher,
    projects: () => showProjects(),
    solution: () => showPySolution(),
    exitPreview: () => exitPySolution(),
    codeFontSize: () => (app.presenting ? Math.max(22, app.settings.codeFontSize) : app.settings.codeFontSize),
    fontSize: (d) => { app.settings.codeFontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, app.settings.codeFontSize + d)); saveSettings(); },
  });
  return app.pylab;
}

async function savePylabDoc() {
  const pl = app.pylab;
  if (!pl) return true;
  if (app.ctx.kind === 'pyLesson') {
    const e = entryOf(app.progress, app.ctx.id);
    e.code = { mode: 'python', python: pl.code() };
    e.updatedAt = Date.now();
    return saveProgress(app.profile.id, app.progress);
  }
  pl.collect();
  const p = pl.project;
  if (!p.name.trim()) p.name = t('pl.defaultName');
  p.mode = 'python';
  const ok = await saveProject(app.profile.id, p);
  rememberProjectMeta(p);
  return ok;
}

// dự án Level 3: dùng chung kho "Dự án của em" (dự án kiểu Python; dự án cũ của Level 3 mở được — lấy phần code Python)
async function openPyProject(id) {
  await leaveWorkspace();
  let p = id ? await loadStoredProject(app.profile.id, id) : null;
  if (!p) {
    p = newRobotProject(t('pl.defaultName'), 'grid');
    await saveProject(app.profile.id, p);
    rememberProjectMeta(p);
  }
  app.lesson = null;
  app.preview = false;
  setCtx({ kind: 'pyProject', id: p.id });
  setView('pylab');
  ensurePylab().openProject(p);
  setSaveState('saved');
  setLast('project', p.id);
  saveProgress(app.profile.id, app.progress);
}

const pyWorkOf = (lesson) => { const e = app.progress.lessons[lesson.id]; return e && e.code && typeof e.code.python === 'string' && e.code.python.trim() ? e.code.python : null; };

async function openPyLesson(lesson, opts = {}) {
  await leaveWorkspace();
  app.lesson = null;
  app.preview = false;
  setCtx({ kind: 'pyLesson', id: lesson.id });
  setView('pylab');
  const e = app.progress.lessons[lesson.id];
  ensurePylab().openLesson(lesson, pyWorkOf(lesson), { stars: starsOf(app.progress, lesson.id), hints: e ? e.hints : 0 });
  setSaveState('saved');
  setLast('lesson', lesson.id);
  saveProgress(app.profile.id, app.progress);
  if (opts.solution && app.teacher) await showPySolution();
}

async function showPySolution() {
  const pl = app.pylab;
  if (!pl || app.ctx.kind !== 'pyLesson' || !app.teacher || app.preview) return;
  await saveNow(false);
  app.preview = true;
  const e = app.progress.lessons[pl.lesson.id];
  pl.openLesson(pl.lesson, null, { preview: true, stars: starsOf(app.progress, pl.lesson.id), hints: e ? e.hints : 0 });
  pl.console.info(t('lesson.previewNote'));
}

function exitPySolution() {
  const pl = app.pylab;
  if (!pl || !app.preview || app.ctx.kind !== 'pyLesson') return;
  app.preview = false;
  const l = pl.lesson;
  const e = app.progress.lessons[l.id];
  pl.openLesson(l, pyWorkOf(l), { stars: starsOf(app.progress, l.id), hints: e ? e.hints : 0 });
}

async function presentPyResult(lesson, res, src) {
  if (app.preview || app.ctx.kind !== 'pyLesson') return;
  const rec = recordAttempt(app.progress, lesson, res);
  const badges = res.passed ? awardBadges(app.progress, lessonsList(), getBadges(app.track), { projects: projectCount() }) : [];
  const e = entryOf(app.progress, lesson.id);
  e.code = { mode: 'python', python: src };
  e.updatedAt = Date.now();
  saveProgress(app.profile.id, app.progress);
  setSaveState('saved');
  updateProfileButton();
  app.pylab.renderBest(starsOf(app.progress, lesson.id));
  if (!res.passed) return;
  const next = nextAfter(lessonsList(), lesson.id);
  const choice = await showWin({ result: res, record: rec, badges, next, ...(await winInfo(next, rec, badges)) });
  if (app.ctx.kind !== 'pyLesson' || app.pylab.lesson !== lesson) return;
  if (choice === 'next' && next) openLesson(next.id);
  else if (choice === 'home') showHome();
}

// ------------------------------------------------------------------ Level 2 – Scratch: sân khấu
function ensureStudio() {
  if (app.studio) return app.studio;
  app.studio = new StudioView($('#studio'), {
    settings: () => app.settings,
    saveSettings: () => saveSettings(),
    onChange: () => scheduleSave(),
    onGraded: (lesson, res) => presentStageResult(lesson, res),
    // âm thanh thư viện hoặc âm thanh tự ghi / tải lên (info.src)
    sound: (name, info, fx) => { if (!app.settings.sound) return; if (info && info.src) playDataSound(info.src, false, fx); else playStageSound(name, false, fx); },
    note: (note, secs, inst, fx) => { if (app.settings.sound) playNote(note, secs, inst, fx); },
    drum: (n, fx) => { if (app.settings.sound) playDrum(n, fx); },
    stopSounds: () => stopAllSounds(),
    username: () => (app.profile ? app.profile.name : ''),
    onRun: () => unlockAudio(),
    authorDone: (save, project) => stageAuthorFinish(save, project),
    soundOn: () => app.settings.sound,
    toggleSound: () => { app.settings.sound = !app.settings.sound; setSoundEnabled(app.settings.sound); updateSoundUI(); saveSettings(); return app.settings.sound; },
    teacher: () => app.teacher,
    next: (lesson) => nextAfter(lessonsList(), lesson.id),
    nextOpen: (lesson) => { const nx = nextAfter(lessonsList(), lesson.id); return !!nx && isUnlocked(app.progress, lessonsList(), nx.id, unlockOpts()); },
    openLesson: (id) => openLesson(id),
    onHint: (lesson, n) => { noteHint(app.progress, lesson.id, n); saveProgress(app.profile.id, app.progress); },
    projects: () => showStageProjects(),
    // thanh menu kiểu Scratch (Cài đặt · Tập tin · Chỉnh sửa)
    saveNow: () => saveNow(true),
    toggleTheme: () => toggleTheme(),
    switchLang: () => switchLang(),
    isDark: () => app.settings.theme === 'dark',
    solution: () => showStageSolution(),
    exitPreview: () => exitStagePreview(),
  });
  return app.studio;
}

// bài làm sân khấu được lưu trong tiến độ (giống bài làm robot)
const stageCodeOf = (project) => ({ stage: JSON.parse(JSON.stringify(project)) });

function stageWorkOf(lesson) {
  const e = app.progress.lessons[lesson.id];
  const w = e && e.code && e.code.stage;
  if (!w) return null;
  try { return normalizeStageProject(w); } catch (_) { return null; }
}

async function saveStudioDoc() {
  const st = app.studio;
  if (!st || !st.project) return true;
  st.collect();
  if (app.ctx.kind === 'stageLesson') {
    const e = entryOf(app.progress, app.ctx.id);
    e.code = stageCodeOf(st.project);
    e.updatedAt = Date.now();
    return saveProgress(app.profile.id, app.progress);
  }
  const p = st.project;
  if (!p.name.trim()) p.name = t('st.defaultName');
  try { p.thumb = renderProjectThumb(p); } catch (_) { /* không vẽ được ảnh thu nhỏ: giữ ảnh cũ */ }
  const ok = await saveStage(app.profile.id, p);
  rememberStageMeta(p);
  return ok;
}

function rememberStageMeta(p) {
  const i = app.stageList.findIndex((m) => m.id === p.id);
  const meta = stageMeta(p);
  if (i >= 0) app.stageList[i] = meta; else app.stageList.unshift(meta);
}

async function openStage(id) {
  await leaveWorkspace();
  let p = id ? await loadStage(app.profile.id, id) : null;
  if (!p) {
    p = newStageProject(t('st.defaultName'), getLang());
    await saveStage(app.profile.id, p);
    rememberStageMeta(p);
  }
  app.lesson = null;
  setCtx({ kind: 'stage', id: p.id });
  setView('studio');
  ensureStudio().openProject(p);
  setSaveState('saved');
  setLast('stage', p.id);
  saveProgress(app.profile.id, app.progress);
}

async function openFreeStage() {
  app.stageList = await listStages(app.profile.id);
  await openStage(app.stageList.length ? app.stageList[0].id : null);
}

async function newStageAction() {
  const n = app.stageList.length + 1;
  const name = await promptDialog(t('st.newTitle'), n > 1 ? t('st.defaultNameN', { n }) : t('st.defaultName'));
  if (name === null) return;
  await leaveWorkspace();
  const p = newStageProject((name || '').trim().slice(0, 80) || t('st.defaultName'), getLang());
  await saveStage(app.profile.id, p);
  rememberStageMeta(p);
  await openStage(p.id);
  toast(t('toast.newProject'), 'success');
  checkBadges();
}

async function importStageFile(raw) {
  let p;
  try {
    if (!raw || raw.kind !== 'stage') throw new Error('bad');
    p = normalizeStageProject(raw);
  } catch (_) {
    toast(t(raw && raw.format === 'robonhi-project' ? 'st.fileIsRobot' : 'st.badFile'), 'error');
    return;
  }
  const okGo = await confirmDialog(t('dialog.openTitle'), t('dialog.openBody', { name: p.name || t('st.defaultName') }));
  if (!okGo) return;
  if (!p.name.trim()) p.name = t('st.defaultName');
  if (app.stageList.some((m) => m.id === p.id)) p.id = newStageProject().id;
  p.updatedAt = Date.now();
  await saveStage(app.profile.id, p);
  rememberStageMeta(p);
  await openStage(p.id);
  toast(t('toast.opened', { name: p.name }), 'success');
  checkBadges();
}

async function showStageProjects() {
  if (app.ctx.kind === 'stage') await saveNow(false);
  openProjectsDialog({ pid: app.profile.id, currentId: app.ctx.kind === 'stage' ? app.ctx.id : null, store: STAGE_STORE }, {
    open: (id) => openStage(id),
    create: () => newStageAction(),
    importFile: () => { const fi = $('#fileInput'); fi.value = ''; fi.click(); },
    changed: async (id, deleted) => {
      app.stageList = await listStages(app.profile.id);
      checkBadges();
      if (app.ctx.kind !== 'stage' || id !== app.ctx.id) return;
      if (deleted) { setCtx({ kind: 'none' }); await openFreeStage(); return; }
      const p = await loadStage(app.profile.id, id);
      if (p && app.studio && app.studio.project) { app.studio.project.name = p.name; app.studio.renderTitle(); }
    },
  });
}

async function openStageLesson(lesson, opts = {}) {
  await leaveWorkspace();
  app.lesson = null;
  setCtx({ kind: 'stageLesson', id: lesson.id });
  setView('studio');
  const e = app.progress.lessons[lesson.id];
  ensureStudio().openLesson(lesson, stageWorkOf(lesson), { stars: starsOf(app.progress, lesson.id), hints: e ? e.hints : 0 });
  setSaveState('saved');
  setLast('lesson', lesson.id);
  saveProgress(app.profile.id, app.progress);
  if (opts.solution && app.teacher) await showStageSolution();
}

// giáo viên xem lời giải mẫu của bài sân khấu (không ghi vào bài làm)
async function showStageSolution() {
  const st = app.studio;
  if (!st || app.ctx.kind !== 'stageLesson' || !app.teacher || app.preview) return;
  await saveNow(false);
  app.preview = true;
  const e = app.progress.lessons[st.lesson.id];
  st.openLesson(st.lesson, null, { preview: true, stars: starsOf(app.progress, st.lesson.id), hints: e ? e.hints : 0 });
}

function exitStagePreview() {
  const st = app.studio;
  if (!st || !app.preview || app.ctx.kind !== 'stageLesson') return;
  app.preview = false;
  const l = st.lesson;
  const e = app.progress.lessons[l.id];
  st.openLesson(l, stageWorkOf(l), { stars: starsOf(app.progress, l.id), hints: e ? e.hints : 0 });
}

async function presentStageResult(lesson, res) {
  if (app.preview || app.ctx.kind !== 'stageLesson') return;
  const rec = recordAttempt(app.progress, lesson, res);
  const badges = res.passed ? awardBadges(app.progress, lessonsList(), getBadges(app.track), { projects: projectCount() }) : [];
  const e = entryOf(app.progress, lesson.id);
  e.code = stageCodeOf(app.studio.project);
  e.updatedAt = Date.now();
  saveProgress(app.profile.id, app.progress);
  setSaveState('saved');
  updateProfileButton();
  app.studio.best = starsOf(app.progress, lesson.id);
  app.studio.renderLesson();
  if (!res.passed) return;
  const next = nextAfter(lessonsList(), lesson.id);
  const choice = await showWin({ result: res, record: rec, badges, next, ...(await winInfo(next, rec, badges)) });
  if (app.ctx.kind !== 'stageLesson' || app.studio.lesson !== lesson) return;
  if (choice === 'next' && next) openLesson(next.id);
  else if (choice === 'retry') app.studio.resetView();
  else if (choice === 'home') showHome();
}

// ------------------------------------------------------------------ giáo viên soạn bài sân khấu
async function openStageAuthor({ purpose, draft, isNew }) {
  await leaveWorkspace();
  app.lesson = null;
  app.stageAuthor = { purpose, draft, isNew };
  setCtx({ kind: 'stageAuthor', purpose });
  setView('studio');
  let lesson = null;
  try { lesson = normalizeStageLesson(draft); } catch (_) { lesson = null; }
  // lời giải chưa có: bắt đầu từ dự án khởi đầu; dự án khởi đầu chưa có: dự án mới (Rô-bô + khối "khi bấm Chạy")
  let project = null;
  try { project = expandProject(draft[purpose] || (purpose === 'solution' ? draft.starter : null)); } catch (_) { project = null; }
  if (!project) project = newStageProject('', getLang());
  ensureStudio().openAuthor(project, { lesson, purpose, title: pick(draft.title) });
}

async function stageAuthorFinish(save, project) {
  const a = app.stageAuthor;
  if (!a) return;
  if (save) {
    const p = JSON.parse(JSON.stringify(project));
    delete p.updatedAt;
    a.draft[a.purpose] = p;
    toast(t('sle.saved'), 'success');
  }
  app.stageAuthor = null;
  await showTeacherRaw();
  app.teacherView.resumeStageLesson(a.draft, a.isNew);
}

// chạy thử bài đang soạn: lời giải mẫu phải đạt 3 sao, dự án khởi đầu chưa được sao nào
async function testStageDraft(draft) {
  const lesson = normalizeStageLesson(draft);
  const lang = getLang();
  const sol = gradeStage(lesson, lesson.solution);
  const st = gradeStage(lesson, lesson.starter);
  const failed = [...sol.items.pass, ...sol.items.stars2, ...sol.items.stars3].filter((x) => !x.ok).slice(0, 3)
    .map((x) => stageCheckLabel(x.check, lang).replace(/\*\*/g, ''));
  return { solutionStars: sol.stars, solutionDetail: failed.join(' · '), starterStars: st.stars };
}

// ------------------------------------------------------------------ trang chủ, tài khoản
function updateProfileButton() {
  const b = $('#btnProfile');
  if (!app.profile) { b.hidden = true; return; }
  b.hidden = false;
  b.querySelector('.profile-avatar').innerHTML = avatarWithSymbol(app.profile.avatar, 30, 15);
  b.querySelector('.profile-name').textContent = app.profile.name;
}

// Hộp chúc mừng: bài tiếp theo em đã làm được chưa (thầy cô có thể vừa mở: hỏi lại máy chủ, chờ tối đa 1,5 giây),
// bài có mở dần theo thứ tự không, và điểm thi đua vừa được cộng (học sinh: 10 mỗi sao mới, 20 mỗi huy hiệu mới)
async function winInfo(next, rec, badges) {
  if (next && unlockOpts().unlocked && !isUnlocked(app.progress, lessonsList(), next.id, unlockOpts())) {
    await Promise.race([refreshUser(), new Promise((r) => setTimeout(r, 1500))]);
  }
  const o = unlockOpts();
  const student = !!app.user && app.user.role === 'student';
  const points = student ? rec.xpGained + badges.length * BADGE_XP : 0;
  if (points > 0) app.monthChip = null;
  return { nextOpen: next ? isUnlocked(app.progress, lessonsList(), next.id, o) : false, chained: !o.unlockAll && !o.unlocked, points };
}

// Thầy cô vừa mở / khóa bài cho lớp: lấy lại thông tin tài khoản (bài được mở, lớp) rồi vẽ lại nếu có thay đổi.
// Gọi khi về trang chủ, khi quay lại cửa sổ, định kỳ khi đang ở trang chủ, và khi em bấm vào bài đang khóa.
let userRefresh = null;
function refreshUser() {
  if (!app.user || app.user.role !== 'student' || app.offline) return Promise.resolve(false);
  if (!userRefresh) {
    userRefresh = fetchMe().then((u) => {
      if (!u || !app.user || u.id !== app.user.id) return false;
      const key = (x) => JSON.stringify([!!x.unlockAll, Array.isArray(x.unlocked) ? x.unlocked : null, x.className || '', x.arenaOn !== false]);
      if (key(u) === key(app.user)) return false;
      app.user.unlockAll = u.unlockAll;
      app.user.unlocked = u.unlocked;
      app.user.className = u.className;
      app.user.arenaOn = u.arenaOn;
      cacheUser(app.user);
      if (app.view === 'home') renderHomeView();
      else if (inLesson()) updateLessonPanel();
      return true;
    }).catch(() => false).finally(() => { userRefresh = null; });
  }
  return userRefresh;
}

function showLeaderboard() {
  if (!app.user) return;
  if (app.offline) { toast(t('lb.offline'), 'info'); return; }
  openLeaderboard({ user: app.user });
}

// dòng "Thi đua tháng …: hạng …" ở trang chủ (học sinh); nhớ 30 giây để không hỏi máy chủ mỗi lần vẽ lại
async function fillMonthChip() {
  if (!app.user || app.user.role !== 'student' || app.offline || !$('#home [data-slot="month"]')) return;
  const userId = app.user.id;
  try {
    if (!app.monthChip || app.monthChip.userId !== userId || Date.now() - app.monthChip.at > 30_000) {
      app.monthChip = { userId, at: Date.now(), data: await fetchLeaderboard({ limit: 1 }) };
    }
  } catch (_) { return; /* mất mạng: không hiện */ }
  const slot = $('#home [data-slot="month"]');
  if (!slot || !app.user || app.user.id !== userId) return;
  const d = app.monthChip.data;
  const month = monthShort(d.month);
  slot.innerHTML = `${icon('trophy', 16)}<span>${escapeHtml(d.me && d.me.rank ? t('home.monthRank', { month, rank: d.me.rank, points: d.me.points }) : t('home.monthNone', { month }))}</span>`;
  slot.hidden = false;
}

function renderHomeView() {
  if (!app.profile) return;
  renderHome($('#home'), { profile: app.profile, user: app.user, progress: app.progress, unlock: unlockOpts(), track: app.track, staff: app.teacher }, {
    lesson: (id) => openLesson(id),
    // bài đang khóa: openLesson hỏi lại máy chủ (thầy cô có thể vừa mở) rồi mới báo
    locked: (id) => openLesson(id),
    leaderboard: () => showLeaderboard(),
    free: () => (app.track === 'scratch' ? openFreeStage() : openFreePlay()),
    projects: () => (app.track === 'scratch' ? showStageProjects() : showProjects()),
    track: (tr) => { if (!app.teacher || tr === app.track) return; setTrack(tr); app.refs.clear(); renderHomeView(); },
    profile: () => showAccount(),
    manage: () => requestTeacher(),
    english: () => showEnglish(),
    rush: () => showRushPicker(),
    build: () => showBuild(),
    arena: (chapter) => showArena({ chapter }),
    // đeo một huy hiệu đã đạt làm danh hiệu cạnh tên
    wear: (id) => {
      if (!wearTitle(app.progress, app.track, id)) return;
      saveProgress(app.profile.id, app.progress);
      renderHomeView();
      const b = getBadges(app.track).find((x) => x.id === id);
      if (b) toast(t('title.wearing', { name: pick(b.name) }), 'success');
    },
    notebook: () => showNotebook(),
  });
  if (app.health) app.health.renderHomeCard($('#home [data-slot="health"]'));
  fillMonthChip();
}

// Mục "Học tiếng Anh" (bản 2.20): từ vựng theo buổi = theo bài của lộ trình level đang học. id: mở thẳng một buổi.
async function showEnglish(id) {
  if (!app.profile) return;
  await leaveWorkspace();
  app.lesson = null;
  setCtx({ kind: 'none' });
  const opts = {
    track: app.track, progress: app.progress, unlock: unlockOpts(),
    onHome: () => showHome(),
    onSave: (p) => saveProgress(app.profile.id, p),
    // buổi đang khóa: hỏi lại máy chủ (thầy cô có thể vừa mở bài) rồi mới báo
    onLocked: async (lid) => {
      if (unlockOpts().unlocked) await refreshUser();
      if (isUnlocked(app.progress, lessonsList(), lid, unlockOpts())) { app.english.update({ unlock: unlockOpts() }); app.english.open(lid); } else toast(lockedText(), 'info');
    },
  };
  if (!app.english) app.english = new EnglishView($('#english'), opts); else app.english.update(opts);
  if (id) app.english.open(id); else app.english.showList();
  setView('english');
}

// Xưởng lắp ráp robot ảo (bản 2.21.0-beta.15): lắp theo hướng dẫn từng bước; robot lắp xong dùng cho sân tự do và nút "VEX IQ"
async function showBuild() {
  if (!app.profile) return;
  await leaveWorkspace();
  app.lesson = null;
  setCtx({ kind: 'none' });
  if (!app.buildView) {
    app.buildView = new BuildView($('#build'), {
      getBuild: () => app.progress.robot,
      onSave: (b) => { app.progress.robot = { ...normalizeGarage(app.progress.robot), guide: normalizeBuild(b) }; app.progress.updatedAt = Date.now(); saveProgress(app.profile.id, app.progress); },
      onHome: () => showHome(),
      onTry: () => { app.settings.playRobot = 'std'; saveSettings(); openFreePlay(); },
      onTryFree: (id) => { app.settings.playRobot = id; saveSettings(); openFreePlay(); },
      load3D: () => (webglSupported() ? load3D() : Promise.reject(new Error('webgl'))),
      webgl: webglSupported(),
      // xưởng tự do (bản 2.21.0-beta.27): kho robot v2 trong progress.robot; nhớ thẻ đang chọn
      getGarage: () => app.progress.robot,
      saveGarage: (g) => { app.progress.robot = g; app.progress.updatedAt = Date.now(); saveProgress(app.profile.id, app.progress); },
      getMode: () => app.settings.buildMode,
      setMode: (m) => { app.settings.buildMode = m; saveSettings(); },
    });
  }
  app.buildView.open();
  setView('build');
}

// Vượt ải – Đấu trường Code (bản 2.21.0-beta.22): trận đấu tháp 3D, giải câu hỏi nhanh để có năng lượng thả quân.
// Đợt 2 (2.21.0-beta.23): cả 3 môn. Đợt 3 (2.21.0-beta.24): bản đồ ải — mỗi chương 10 ải, mở lần lượt, sao lưu trong
// tiến độ (progress.arena.stages); thầy cô tắt game cho lớp thì học sinh lớp đó không vào được.
const arenaOff = () => !!(app.user && app.user.role === 'student' && app.user.arenaOn === false);

function arenaMapState() {
  const done = {};
  for (const l of lessonsList()) { const p = app.progress.lessons[l.id]; if (p && p.done) done[l.level] = (done[l.level] || 0) + 1; }
  const stars = (app.progress.arena && app.progress.arena.stages) || {};
  return mapState({ chapters: chaptersOf(app.track), stars, lessonsDone: done, staff: !!app.teacher });
}

function ensureArena() {
  const host = $('#arena');
  if (!app.arena) {
    host.innerHTML = '<div class="arena-map" id="arenaMap" hidden></div><div class="arena-deck" id="arenaDeck" hidden></div><div class="arena-battle" id="arenaBattle" hidden></div>';
    app.arenaMap = new ArenaMapView($('#arenaMap'), { onPlay: (ch, st) => playStage(ch, st), onHome: () => showHome(), onDeck: () => showDeck() });
    app.arenaDeck = new DeckView($('#arenaDeck'), {
      getArena: () => arenaData(),
      onDeck: (deck) => { saveArena(setDeck(arenaData(), deck, Date.now())); },
      onUpgrade: (id) => { const r = upgradeCard(arenaData(), id); if (r.ok) saveArena(r.arena); return r.ok; },
      onBack: () => showArena(),
    });
    app.arena = new ArenaView($('#arenaBattle'), {
      onHome: () => showHome(),
      onMap: () => showArena({ chapter: app.arena.cfg && app.arena.cfg.chapter }),
      onFinish: (r) => finishStage(r),
      battleSetup: () => ({ deck: deckOf(arenaData()), levels: levelsOf(arenaData()) }),
      load3D: () => (webglSupported() ? load3D() : Promise.reject(new Error('webgl'))),
      webgl: webglSupported(),
      isHealthOpen: () => !!(app.health && app.health.overlay),
      env: { goPython: (state) => pythonFromState(state) },
      theme: () => app.settings.theme,
      look: () => lookFromSettings(app.settings),
      sound: {
        on: () => app.settings.sound,
        toggle: () => { app.settings.sound = !app.settings.sound; setSoundEnabled(app.settings.sound); updateSoundUI(); saveSettings(); return app.settings.sound; },
      },
    });
  }
}

async function enterArenaView() {
  await leaveWorkspace();
  app.lesson = null;
  setCtx({ kind: 'none' });
  ensureArena();
  setView('arena');
}

// mở bản đồ ải (chọn sẵn đấu trường của bài đang học)
async function showArena({ chapter } = {}) {
  if (!app.profile) return;
  if (arenaOff()) { toast(t('arena.offForClass'), 'info'); return; }
  await enterArenaView();
  app.arena.leave();
  $('#arenaBattle').hidden = true;
  app.arenaDeck.hide();
  const justOpened = app.justOpened || null;
  app.justOpened = null;
  app.arenaMap.show(arenaMapState(), { focusChapter: chapter, justOpened });
}

// phần game trong tiến độ (thẻ, bộ bài, rương). Tài khoản thầy cô: đủ 10 thẻ cấp 1, không lưu gì.
function arenaData() {
  const a = (app.progress && app.progress.arena) || {};
  if (!app.teacher) return a;
  if (!app.staffArena) app.staffArena = { ...a, cards: Object.fromEntries([...START_CARDS, ...CHEST_ONLY].map((id) => [id, { level: 1, shards: 0 }])) };
  return app.staffArena;
}
function saveArena(arena) {
  if (app.teacher) { app.staffArena = arena; return; }
  app.progress.arena = { ...arena, stages: app.progress.arena.stages };
  app.progress.xp = xpOf(app.progress);
  app.progress.updatedAt = Date.now();
  saveProgress(app.profile.id, app.progress);
}

async function showDeck() {
  if (!app.profile || arenaOff()) return;
  if (app.view !== 'arena' || !app.arena) await enterArenaView();
  app.arena.leave();
  $('#arenaBattle').hidden = true;
  app.arenaMap.hide();
  app.arenaDeck.show();
}

// vào một ải; force: bỏ qua khoá (chỉ cho kiểm thử)
async function playStage(chapter, stage, { force = false } = {}) {
  if (!app.profile || arenaOff()) return;
  const chs = chaptersOf(app.track);
  const ch = chs.includes(chapter) ? chapter : chs[0];
  if (!force) {
    const a = arenaMapState().find((x) => x.chapter === ch);
    const st = a && a.stages[stage - 1];
    if (!st || !st.open) return;
  }
  if (app.view !== 'arena' || !app.arena) await enterArenaView();
  app.justOpened = null;
  app.arenaMap.hide();
  app.arenaDeck.hide();
  $('#arenaBattle').hidden = false;
  app.arena.open({ track: app.track, chapter: ch, stage });
}

// trận kết thúc (gọi một lần): thắng thì ghi sao (thầy cô chạy thử không lưu), trả về ải tiếp + chương cần học để mở đấu trường sau
// Thắng: rương được tính và lưu ngay tại đây (màn mở rương chỉ là hiệu ứng) — bấm hai lần hay tải lại không có rương thứ hai.
function finishStage({ chapter, stage, result, stars }) {
  let chest = null;
  const xpBefore = app.progress ? xpOf(app.progress) : 0;
  const openBefore = new Set(arenaMapState().flatMap((a) => a.stages.filter((s) => s.open).map((s) => `${a.chapter}-${s.stage}`)));
  if (result === 'win' && stars > 0) {
    const rec = recordStage(app.progress, chapter, stage, stars);
    const key = `${chapter}-${stage}`, day = localDay();
    const arena = arenaData();
    if (canGetChest(arena, key, day)) {
      chest = rollChest(chestFor({ stage, improved: rec.improved }), arena, Math.random);
      saveArena(applyChest(arena, chest, key, day));
    } else if (!app.teacher) saveProgress(app.profile.id, app.progress);
  }
  const arenas = arenaMapState();
  const next = nextStage(arenas, chapter, stage);
  // ải vừa mở nhờ trận này: bản đồ ăn mừng một lần (đường sáng + ổ khoá vỡ)
  app.justOpened = next && !openBefore.has(`${next.chapter}-${next.stage}`) ? { chapter: next.chapter, stage: next.stage } : null;
  let needLesson = null;
  const i = arenas.findIndex((a) => a.chapter === chapter);
  if (!next && result === 'win' && stage === 10 && arenas[i + 1] && arenas[i + 1].lock === 'lesson') needLesson = arenas[i + 1].chapter;
  return { next, needLesson, chest, xp: { before: xpBefore, after: app.progress ? xpOf(app.progress) : 0 } };
}

function attachComments(host) {
  const id = host.dataset.commentsHost;
  const lesson = getLesson(id) || (app.lesson && app.lesson.id === id ? app.lesson : null);
  if (!lesson || !app.user) { host.hidden = true; host.dataset.mounted = '1'; return; }
  const track = lesson.kind === 'stage' ? 'scratch' : lesson.kind === 'py' ? 'python' : trackOfChapter(lesson.level);
  // huy hiệu của em đọc lại mỗi lần vẽ (vừa đạt huy hiệu là bình luận của em hiện ngay)
  const me = () => {
    const p = app.progress || {};
    const mine = Object.entries(p.badges || {}).sort((a, b) => b[1] - a[1]).map(([x]) => x);
    return { avatar: (app.user && app.user.avatar) || 0, badges: mine, titles: p.titles || {}, title: p.title || null };
  };
  mountComments(host, { lesson, track, badgeDefs: getBadges(track), me });
}

async function showHome() {
  await leaveWorkspace();
  app.lesson = null;
  setCtx({ kind: 'none' });
  renderHomeView();
  setView('home');
  $('#home').scrollTop = 0;
  if (app.progress) { setLast('home'); saveProgress(app.profile.id, app.progress); }
  refreshUser();
}

function setNetStatus(offline) {
  app.offline = !!offline;
  const el = $('#netStatus');
  if (el) el.hidden = !app.offline;
}

// Vào ứng dụng bằng tài khoản: kéo bài giáo viên soạn + dữ liệu học tập từ máy chủ rồi mở đúng chỗ đang học.
async function enterAccount(user, { restore = true, offline = false, password = null } = {}) {
  if (app.profile) await leaveWorkspace();
  // giáo viên mới / vừa được đặt lại mật khẩu: đặt mật khẩu mới trước khi vào
  if (user.mustChangePassword && !offline) user = await openForcedPasswordChange({ user, current: password });
  if (!app.user || app.user.id !== user.id) app.teacherView.resetState();
  app.user = user;
  app.staffArena = null;
  cacheUser(user);
  setTeacher(isStaffUser(user));
  setTrack(trackForUser(user), { remember: false });
  document.body.dataset.role = user.role;
  app.profile = { id: spaceId(user), name: user.displayName, avatar: user.avatar };
  if (app.sync) app.sync.uninstall();
  app.sync = new SyncEngine(user, {
    onStatus: (st) => setNetStatus(st === 'offline'),
    onAuthLost: () => sessionExpired(),
    // tiến độ mới đã lên máy chủ: điểm thi đua ở trang chủ tính lại
    onSent: (batch) => { if (batch.some((o) => o.t === 'progress')) { app.monthChip = null; if (app.view === 'home') fillMonthChip(); } },
  });
  app.sync.install();
  if (!offline) {
    try {
      const c = await pullContent();
      setCustomFields(c.fields);
      setCustomLessons(c.lessons);
      cacheCustomFields(c.fields);
      cacheCustomLessons(c.lessons);
      renderFieldOptions();
    } catch (e) { if (e.code === 'offline') offline = true; }
  }
  if (!offline) {
    try { await app.sync.pull(); } catch (e) {
      if (e.code === 'offline') offline = true;
      else if (e.status === 401) { sessionExpired(); return; }
    }
  }
  setNetStatus(offline);
  app.progress = await loadProgress(app.profile.id);
  app.projectList = await listProjects(app.profile.id);
  app.stageList = await listStages(app.profile.id);
  app.refs.clear();
  updateProfileButton();
  // Góc sức khỏe: đếm thời gian học, nhắc nghỉ (học sinh), hỏi thăm đầu buổi
  app.health.start(user);
  // mở lại chỗ đang học (chỉ khi thuộc level hiện tại)
  const last = restore ? app.progress.last : null;
  const lastLesson = last && last.view === 'lesson' && last.id ? getLesson(last.id) : null;
  if (lastLesson && trackOfChapter(lastLesson.level) === app.track && isUnlocked(app.progress, lessonsList(), last.id, unlockOpts())) {
    await openLesson(last.id, { expand: false });
  } else if (last && last.view === 'project' && app.track !== 'scratch') {
    const exists = last.id && app.projectList.some((m) => m.id === last.id);
    await openProject(exists ? last.id : (app.projectList[0] ? app.projectList[0].id : null));
  } else if (last && last.view === 'stage' && app.track === 'scratch') {
    const exists = last.id && app.stageList.some((m) => m.id === last.id);
    await openStage(exists ? last.id : (app.stageList[0] ? app.stageList[0].id : null));
  } else if (app.teacher) {
    await showTeacher();
  } else {
    await showHome();
  }
}

// Mở ứng dụng: đã đăng nhập thì vào thẳng; mất mạng thì dùng tài khoản đã nhớ trên máy (dữ liệu gửi sau)
async function startSession() {
  let user = null, offline = false;
  try { user = await fetchMe(); } catch (_) { offline = true; }
  if (!user && offline) user = cachedUser();
  if (user) { await enterAccount(user, { restore: true, offline }); return; }
  if (!offline) clearCachedUser();
  showLogin();
}

// Màn đăng nhập (không có tự đăng ký). notice: lời nhắn (vd phiên đã hết hạn)
async function showLogin(notice = '') {
  setCtx({ kind: 'none' });
  setView('home');
  $('#home').innerHTML = '';
  updateProfileButton();
  const r = await openAuth({ notice, onLang: () => switchLang(), onTheme: () => toggleTheme() });
  if (r.setup) toast(t('auth.setupDone'), 'success');
  await enterAccount(r.user, { restore: !isStaffUser(r.user), password: r.password });
  toast(t('auth.welcome', { name: r.user.displayName }), 'success');
}

// Phiên hết hạn / bị đăng xuất từ máy khác (khóa tài khoản, đổi mật khẩu): đăng nhập lại, dữ liệu chưa gửi vẫn giữ
let reauthing = false;
async function sessionExpired() {
  if (reauthing || !app.user) return;
  reauthing = true;
  const prevId = app.user.id;
  try {
    if (app.health) app.health.stop();
    await leaveWorkspace();
    if (app.sync) { app.sync.uninstall(); app.sync = null; }
    clearCachedUser();
    const r = await openAuth({ notice: t('auth.expired'), onLang: () => switchLang(), onTheme: () => toggleTheme() });
    await enterAccount(r.user, { restore: r.user.id === prevId || !isStaffUser(r.user), password: r.password });
  } finally { reauthing = false; }
}

async function logoutAction() {
  if (app.health) app.health.stop();
  await leaveWorkspace();
  const sync = app.sync;
  if (sync && sync.pending()) await sync.flush().catch(() => false);
  if (sync && sync.pending()) {
    const ok = await confirmDialog(t('acct.logoutPendingTitle'), t('acct.logoutPendingBody'));
    if (!ok) return;
  }
  try { await apiLogout(); } catch (_) { /* mất mạng: phiên tự hết hạn trên máy chủ */ }
  if (sync) { await sync.clearLocal(); sync.uninstall(); }
  app.sync = null;
  clearCachedUser();
  if (app.presenting) setPresenting(false);
  setTeacher(false);
  delete document.body.dataset.role;
  app.user = null;
  app.profile = null;
  app.progress = null;
  app.projectList = [];
  app.stageList = [];
  app.lesson = null;
  app.teacherView.resetState();
  document.querySelectorAll('.toast').forEach((el) => el.remove());
  setNetStatus(false);
  await showLogin();
}

function applyUser(u) {
  app.user = u;
  cacheUser(u);
  app.profile.name = u.displayName;
  app.profile.avatar = u.avatar;
  updateProfileButton();
  if (app.view === 'home') renderHomeView();
  if (app.teacherView) app.teacherView.onUserChanged(u);   // trang Giáo viên: dòng của mình đổi hình ngay, không cần tải lại
}

function showAccount() {
  if (!app.user) return;
  openAccountDialog({ user: app.user, progress: app.progress, cb: app.settings.cbColors, offline: app.offline, track: app.track }, {
    setAvatar: async (i) => applyUser(await apiSetAvatar(i)),
    changePassword: async (cur, next) => applyUser(await apiChangePassword(cur, next)),
    setCb: (on) => setCbColors(on),
    logout: () => logoutAction(),
    manage: () => requestTeacher(),
  });
}

function showHelp(tab) {
  openHelp({
    lang: getLang(),
    tab,
    canInsert: (isPython() && app.view === 'workspace') || (app.view === 'pylab' && !!app.pylab),
    onInsert: (code) => (app.view === 'pylab' && app.pylab ? app.pylab.editor.insert(code) : ensurePyEditor().insert(code)),
    // trợ giúp theo level (giáo viên đang soạn bài: đầy đủ)
    track: inAuthor() ? null : (inStudioCtx() ? 'scratch' : app.track),
    onTour: app.view === 'workspace' ? () => runTour() : null,
    about: t('footer.about', { app: CONFIG.appName, version: CONFIG.version + ' (' + CONFIG.build + ')' }),
  });
}

// ------------------------------------------------------------------ Bảng quản lý (giáo viên / admin)
async function requestTeacher(tab) {
  if (!app.teacher) return;
  showTeacher(tab);
}

function setTeacher(on) {
  app.teacher = on;
  document.body.classList.toggle('teacher-on', on);
  if (!on && app.presenting) setPresenting(false);
  if (inLesson()) { if (!on && app.preview) exitPreview(); updateLessonPanel(); }
}

async function showTeacher(tab) {
  await leaveWorkspace();
  app.lesson = null;
  setCtx({ kind: 'none' });
  setView('teacher');
  $('#teacher').scrollTop = 0;
  await app.teacherView.show(tab);
}

async function exitTeacher() {
  if (app.profile) await showHome();
}

// Mở khu lập trình để giáo viên soạn code khởi đầu / lời giải mẫu, hoặc chạy thử sân vừa vẽ
async function openAuthor({ purpose, draft, fieldDef, isNew }) {
  await leaveWorkspace();
  app.refs.clear();
  app.lesson = null;
  app.author = { purpose, draft, fieldDef, isNew };
  setCtx({ kind: 'author', purpose });
  if (purpose === 'field') {
    app.authorLesson = null;
    app.editor.setAllowed(null);
    let f;
    try { f = normalizeField({ ...fieldDef, id: `author:${fieldDef.id}:${Date.now()}` }); } catch (_) { f = getField('grid'); }
    loadDocument(newProject('', 'grid'), f);
  } else {
    const lesson = normalizeLesson(draft);
    app.authorLesson = lesson;
    app.editor.setAllowed(lesson.allowed);
    const slot = draft[purpose] || {};
    const mode = slot.python && !slot.blocks ? 'python' : (slot.blocks ? 'blocks' : lesson.defaultMode);
    // gói bài học có thể ghi khối ở dạng viết gọn -> đổi sang trạng thái Blockly
    const slotBlocks = lesson[purpose] && lesson[purpose].blocks;
    const doc = {
      id: 'author', name: '', mode,
      blocks: slotBlocks ? JSON.parse(JSON.stringify(slotBlocks)) : JSON.parse(JSON.stringify(DEFAULT_WORKSPACE)),
      python: slot.python || '', pythonGenerated: '', fieldId: 'author', fieldSeeds: {},
    };
    app.variant = 0;
    loadDocument(doc, lessonVariantField(0));
    if (app.pyEditor) app.pyEditor.setDoc(doc.python || '');
  }
  $('#btnNewMaze').hidden = true;
  renderAuthorBar();
  setView('workspace');
}

function renderAuthorBar() {
  const a = app.author;
  if (!a) return;
  const name = a.purpose === 'field' ? pick(a.fieldDef.name) : (pick(a.draft.title) || t('le.untitled'));
  const title = t('ab.' + a.purpose);
  $('#lessonTitle').innerHTML = `<span class="lt-level">${escapeHtml(title)}</span><span class="lt-name">${escapeHtml(name)}</span>`;
  $('#lessonField span').textContent = fieldName(app.field);
  $('#authorBar').innerHTML = `<div class="ab-text">${icon(a.purpose === 'field' ? 'grid' : 'edit', 18)}<div><b>${escapeHtml(title)}: ${escapeHtml(name)}</b><small>${escapeHtml(t('ab.tip.' + a.purpose))}</small></div></div>
    <div class="ab-actions">${a.purpose === 'field'
      ? `<button class="btn btn-primary btn-sm" data-act="back">${icon('chevronLeft', 16)}<span>${escapeHtml(t('ab.backField'))}</span></button>`
      : `<button class="btn btn-ghost btn-sm" data-act="cancel">${escapeHtml(t('dialog.cancel'))}</button><button class="btn btn-primary btn-sm" data-act="save">${icon('save', 16)}<span>${escapeHtml(t('ab.save'))}</span></button>`}</div>`;
}

async function authorFinish(save) {
  const a = app.author;
  if (!a) return;
  if (app.runner.isActive()) app.runner.stop();
  if (save && a.purpose !== 'field') {
    collectProject();
    const p = app.project;
    a.draft[a.purpose] = p.mode === 'python' ? { blocks: null, python: p.python || '' } : { blocks: p.blocks, python: '' };
    toast(t('ab.saved'), 'success');
  }
  const { purpose, draft, fieldDef, isNew } = a;
  await showTeacherRaw();
  if (purpose === 'field') app.teacherView.resumeField(fieldDef, isNew);
  else app.teacherView.resumeLesson(draft, isNew);
}

// về Bảng giáo viên nhưng không vẽ lại danh sách (trình soạn sẽ mở lại bản nháp)
async function showTeacherRaw() {
  await leaveWorkspace();
  setCtx({ kind: 'none' });
  setView('teacher');
}

function explainResult(lesson, combined) {
  const lang = getLang();
  const f = lessonField(lesson, 0, fieldDefs());
  return [...combined.extra, ...combined.items.pass, ...combined.items.stars2, ...combined.items.stars3]
    .filter((x) => !x.ok).slice(0, 3)
    .map((x) => `${checkLabel(x.check, lang, f).replace(/\*\*/g, '')}: ${checkDetail(x, lang, f, lesson.variants.length).replace(/\*\*/g, '')}`).join(' · ');
}

// Trình soạn bài: chạy lời giải và code khởi đầu trên mọi sân thử (không hiển thị)
async function testDraft(draft) {
  const lesson = normalizeLesson(draft);
  const run = async (slot) => {
    const isBlocks = !!(slot && slot.blocks && !(slot.python && slot.python.trim()));
    const src = isBlocks ? pythonFromState(slot.blocks) : ((slot && slot.python) || '');
    if (!src.trim()) return null;
    const info = codeInfo(src, isBlocks ? 'blocks' : 'python', isBlocks ? blockCountFromState(slot.blocks) : null);
    const solSrc = lesson.solution.blocks && !(lesson.solution.python || '').trim() ? pythonFromState(lesson.solution.blocks) : (lesson.solution.python || '');
    const results = [];
    for (let v = 0; v < lesson.variants.length; v++) {
      const ref = needsReference(lesson) ? computeReference(lesson, v, fieldDefs(), solSrc) : null;
      const res = await runVariantAsync(lesson, v, src, { info, reference: ref, fieldDefs: fieldDefs() }).promise;
      if (!res) return null;
      results.push(res);
    }
    return combineResults(lesson, results);
  };
  const sol = await run(lesson.solution);
  const st = await run(lesson.starter);
  return {
    solutionStars: sol ? sol.stars : 0,
    solutionDetail: sol ? (sol.stars < 3 ? explainResult(lesson, sol) : '') : t('le.err.solution'),
    starterStars: st ? st.stars : 0,
    time: sol ? Math.round(sol.time * 10) / 10 : undefined,
  };
}

// Chế độ trình chiếu: chữ to, khối to, ẩn bảng cảm biến — để giảng trên máy chiếu
function setPresenting(on) {
  app.presenting = !!on;
  document.body.classList.toggle('presenting', app.presenting);
  $('#btnPresent').setAttribute('aria-pressed', String(app.presenting));
  const ws = app.editor && app.editor.workspace;
  if (ws) {
    if (app.presenting) { app.prevScale = ws.scale; ws.setScale(Math.min(2, Math.max(1.1, ws.scale * 1.35))); } else if (app.prevScale) ws.setScale(app.prevScale);
  }
  applyFontSize();
  setTimeout(() => { app.editor.resize(); app.stage.resize(); if (app.pyEditor) app.pyEditor.refreshLayout(); }, 60);
}

// Hướng dẫn 5 bước: lần đầu mỗi học sinh vào khu lập trình
function tourSteps() {
  const lesson = app.ctx.kind === 'lesson';
  return [
    lesson ? { target: '#lessonCard', title: t('tour.1.title'), text: t('tour.1.text') } : { target: '#projectName', title: t('tour.1p.title'), text: t('tour.1p.text') },
    { target: '#codeBody:not([hidden]) .blockly-wrap, #pyWrap', title: t('tour.2.title'), text: t('tour.2.text') },
    { target: '.run-controls', title: t('tour.3.title'), text: t('tour.3.text') },
    { target: '#stagePane .stage-body', title: t('tour.4.title'), text: t('tour.4.text') },
    { target: '#stagePane .bottom', title: t('tour.5.title'), text: t('tour.5.text') },
  ].map((s) => ({ ...s, target: s.target.split(', ').find((sel) => { const el = document.querySelector(sel); return el && el.offsetParent; }) || s.target.split(', ')[0] }));
}

function runTour() {
  if (app.view !== 'workspace') return;
  startTour(tourSteps());
}

function maybeTour() {
  if (!app.progress || app.progress.flags.tour || app.view !== 'workspace') return;
  app.progress.flags.tour = true;
  saveProgress(app.profile.id, app.progress);
  setTimeout(() => { if (!document.querySelector('.auth-screen, .modal-backdrop, .tour')) runTour(); }, 450);
}

function setCbColors(on) {
  app.settings.cbColors = !!on;
  app.settings.blockScheme = on ? 'cb' : 'standard';
  applyBlockLook();
}

// Giao diện khối (bộ màu + biểu tượng trên khối) — đổi từ nút ở góc khu soạn hoặc ô "Màu dễ phân biệt" trong Tài khoản
function applyBlockLook() {
  const look = lookFromSettings(app.settings);
  app.settings.cbColors = look.scheme === 'cb';
  saveSettings();
  document.documentElement.dataset.cb = app.settings.cbColors ? '1' : '';
  if (app.editor) app.editor.setTheme(app.settings.theme, look);
  if (app.studio) app.studio.setTheme(app.settings.theme, look);
}
window.addEventListener('rb-block-look', (e) => {
  const d = e.detail || {};
  if (d.scheme) app.settings.blockScheme = d.scheme;
  app.settings.blockIcons = !!d.icons;
  applyBlockLook();
});

// bật / tắt bảng Lái robot (thay chỗ khu soạn khối; sân robot vẫn hiện bên phải)
function setDriving(on) {
  app.driving = !!on;
  const pane = $('#codePane');
  pane.classList.toggle('driving', app.driving);
  $('#drivePanel').hidden = !app.driving;
  const b = $('#btnDrive');
  b.setAttribute('aria-pressed', String(app.driving));
  app.drive.setActive(app.driving);
  if (!app.driving) setTimeout(() => { if (app.editor) app.editor.resize(); }, 0);
  app.stage.dirty = true;
}

// ------------------------------------------------------------------ vòng lặp khung hình
let lastFrame = 0;
function frame(now) {
  const dt = lastFrame ? now - lastFrame : 16;
  lastFrame = now;
  const r = app.runner;
  try {
    if (app.view === 'workspace') {
      let ticks = 0;
      if (r.state === 'running') ticks = r.advance(dt, app.settings.speed);
      else if (app.driving && app.drive.advance(dt)) { app.stage.dirty = true; app.sensorsDirty = true; }
      if (ticks > 0) app.stage.dirty = true; // vẽ cả nhịp cuối cùng khi chương trình vừa kết thúc
      const evs = r.world.events;
      if (evs.length) {
        for (const e of evs) {
          if (e.type === 'grab_miss') {
            // mỗi lần chạy chỉ nhắc một lần cho mỗi loại lỗi gắp
            if (!app.warned) app.warned = new Set();
            if (!app.warned.has(e.reason)) { app.warned.add(e.reason); app.console.warn(t('warn.grab_' + e.reason)); }
          }
          if (e.type === 'line_lost' && !(app.warned && app.warned.has('line_lost'))) {
            if (!app.warned) app.warned = new Set();
            app.warned.add('line_lost');
            app.console.warn(t('warn.line_lost'));
          }
          if (e.type === 'beep') playBeep();
          else if (e.type === 'collision') { playBump(); app.stage.addEffect(e, now); if (app.view3d) app.view3d.addEffect(e, now); }
        }
        evs.length = 0;
      }
      const line = r.currentLine();
      if (line !== app.activeLine) {
        app.activeLine = line;
        if (app.runMode === 'python') { if (app.pyEditor) app.pyEditor.setRunLine(line); }
        else {
          app.editor.highlight(line ? app.lineMap[line] || null : null);
          if (app.settings.showPython) app.codeView.setActive(line);
        }
      }
      app.console.flush();
      if (app.rscreen) app.rscreen.sync(r.world);
      if ((r.state === 'running' && now - app.lastSensor > 100) || app.sensorsDirty) {
        app.sensors.update(r.world);
        app.lastSensor = now;
        app.sensorsDirty = false;
        const tsec = r.world.time;
        const m = Math.floor(tsec / 60), sec = tsec - m * 60;
        const txt = `${String(m).padStart(2, '0')}:${fmtNum(sec, 1).padStart(4, '0')}`;
        if (txt !== app.timerText) {
          app.timerText = txt;
          if (!app.timerEl) app.timerEl = $('#timer span');
          app.timerEl.textContent = txt;
        }
      }
      if (is3d()) app.view3d.frame(now, dt, r.state === 'running');
      else app.stage.frame(now, dt, r.state === 'running');
    }
  } catch (e) {
    // không để một lỗi giao diện làm dừng vòng lặp
    if (window.console && console.warn) console.warn(e);
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ ngôn ngữ lập trình (khối lệnh + thông báo Python)
function renderCodeLangSlot() {
  const slot = $('#codeLangSlot');
  if (slot) slot.innerHTML = codeLangToggle();
}

// đổi ngôn ngữ lập trình: mọi khu lập trình (robot, sân khấu, Python thuần) đổi theo; giao diện giữ nguyên
function setCodeLang(lang) {
  if (lang !== 'vi' && lang !== 'en') return;
  app.settings.codeLang = lang;
  saveSettings();
  if (app.editor) app.editor.setLang(codeLang());
  if (app.pyEditor) { app.pyEditor.setLang(codeLang()); updatePyStatus(app.pyEditor.lastDiagnostics); }
  if (app.studio) app.studio.refreshCodeLang();
  if (app.pylab) app.pylab.refreshCodeLang();
  refreshCodeLangToggles();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-code-lang]');
  if (b) setCodeLang(b.dataset.codeLang);
});

// ------------------------------------------------------------------ gắn sự kiện
function toggleTheme() {
  app.settings.theme = app.settings.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  saveSettings();
}

function switchLang() {
  app.settings.lang = getLang() === 'vi' ? 'en' : 'vi';
  saveSettings();
  setLang(app.settings.lang);
  $('#btnLang .lang-code').textContent = app.settings.lang.toUpperCase();
  app.editor.setLang(codeLang());
  if (app.pyEditor) { app.pyEditor.setLang(codeLang()); updatePyStatus(app.pyEditor.lastDiagnostics); }
  renderCodeLangSlot();
  app.console.refreshLang();
  app.sensors.refreshLang();
  if (app.drive) app.drive.render();
  renderFieldOptions();
  applyBrand();
  updateRunUI();
  applyModeUI();
  setSaveState(app.saveState);
  renderPreview();
  if (inLesson()) renderLessonChrome();
  if (inAuthor()) renderAuthorBar();
  if (app.studio) app.studio.refreshLang();
  if (app.pylab && app.view === 'pylab') app.pylab.setLang();
  if (app.view === 'home') renderHomeView();
  if (app.view === 'english' && app.english) app.english.render();
  if (app.view === 'teacher') { if (app.teacherView.editor) app.teacherView.editor.render(); else app.teacherView.render(); }
  app.stage.dirty = true;
  if (app.view3d) app.view3d.invalidateFloor();
  app.sensorsDirty = true;
}

function bindUI() {
  $('#btnRun').addEventListener('click', run);
  $('#btnPause').addEventListener('click', togglePause);
  $('#btnStop').addEventListener('click', stop);
  $('#btnReset').addEventListener('click', reset);
  $('#btnHome').addEventListener('click', () => { if (app.profile) showHome(); });
  window.addEventListener('popstate', () => { onBrowserBack(); });
  $('#btnProfile').addEventListener('click', showAccount);
  $('#btnTeacher').addEventListener('click', () => requestTeacher());
  $('#btnPresent').addEventListener('click', () => setPresenting(!app.presenting));

  const nameInput = $('#projectName');
  nameInput.addEventListener('input', () => { app.project.name = nameInput.value; scheduleSave(); });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameInput.blur(); });

  // chế độ Khối / Python
  $('#modeBlocks').addEventListener('click', () => setMode('blocks'));
  $('#modePython').addEventListener('click', () => setMode('python'));
  $('#btnToPython').addEventListener('click', () => setMode('python', { convert: true }));
  $('#btnFromBlocks').addEventListener('click', () => setMode('python', { convert: true }));
  $('#btnFontDown').addEventListener('click', () => changeFontSize(-1));
  $('#btnFontUp').addEventListener('click', () => changeFontSize(1));
  $('#pyStatus').addEventListener('click', () => {
    const el = $('#pyStatus');
    if (el.dataset.line) ensurePyEditor().focusLine(parseInt(el.dataset.line, 10), parseInt(el.dataset.col || '0', 10));
    else ensurePyEditor().focus();
  });

  // menu Dự án
  const menuBtn = $('#btnFile');
  const menu = $('#fileMenu');
  const closeMenu = () => { menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); };
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menu.hidden;
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) menu.querySelector('button').focus();
  });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(); menuBtn.focus(); } });
  const fileInput = $('#fileInput');
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    closeMenu();
    switch (b.dataset.act) {
      case 'projects': showProjects(); break;
      case 'new': newProjectAction(); break;
      case 'open': fileInput.value = ''; fileInput.click(); break;
      case 'export': exportAction(); break;
      case 'save': saveNow(true); break;
    }
  });
  fileInput.addEventListener('change', () => { if (fileInput.files && fileInput.files[0]) openFileAction(fileInput.files[0]); });

  $('#btnTheme').addEventListener('click', toggleTheme);
  startClock($('#topClock'));
  applyGfx();
  startPerfProbe();
  app.fx = startFx({ chip: $('#topWeather') });
  $('#btnLang').addEventListener('click', switchLang);
  $('#btnNewMaze').addEventListener('click', newMaze);
  $('#btnHelp').addEventListener('click', () => showHelp());

  // khu lập trình
  $('#btnUndo').addEventListener('click', doUndo);
  $('#btnRedo').addEventListener('click', doRedo);
  $('#btnCleanup').addEventListener('click', () => app.editor.cleanUp());
  $('#btnExportIQ').addEventListener('click', () => showExportIQ());
  // Bình luận trong bài tập (bản 2.21.0-beta.16): khung bình luận ngay dưới đề bài của cả 3 level — gắn mỗi khi thẻ bài vẽ lại
  const mountAllComments = () => { for (const h of document.querySelectorAll('[data-comments-host]:not([data-mounted])')) attachComments(h); };
  new MutationObserver(mountAllComments).observe(document.body, { childList: true, subtree: true });
  // nút "Bình luận ↓" trên thẻ bài: trượt xuống khu bình luận cuối trang
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-scroll-comments], #pageComments .cmx-h')) return;
    updatePageComments();
    const box = $('#pageComments');
    if (box && !box.hidden) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { const ta = box.querySelector('textarea'); if (ta) ta.focus({ preventScroll: true }); }, 450); }
  });
  $('#btnShowPython').addEventListener('click', () => {
    app.settings.showPython = !app.settings.showPython;
    saveSettings();
    updatePythonToggle();
  });
  $('#btnCopyCode').addEventListener('click', async () => {
    const { code } = app.editor.generate();
    try {
      await navigator.clipboard.writeText(code);
      toast(t('code.copied'), 'success');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = code; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(t('code.copied'), 'success'); } catch (__) { /* bỏ qua */ }
      ta.remove();
    }
  });

  // sân
  $('#fieldSelect').addEventListener('change', (e) => changeField(e.target.value));
  $('#robotPick').addEventListener('change', (e) => {
    if (app.runner.isActive()) app.runner.stop();
    app.settings.playRobot = e.target.value;
    saveSettings();
    applyPlayRobot();
  });
  document.querySelectorAll('#speedGroup button').forEach((b) => {
    b.addEventListener('click', () => {
      app.settings.speed = parseFloat(b.dataset.speed);
      saveSettings();
      updateSpeedUI();
    });
  });
  $('#btnZoomIn').addEventListener('click', () => (is3d() ? app.view3d.zoomBy(1.25) : app.stage.zoomBy(1.25)));
  $('#btnZoomOut').addEventListener('click', () => (is3d() ? app.view3d.zoomBy(0.8) : app.stage.zoomBy(0.8)));
  $('#btnFit').addEventListener('click', () => { if (is3d()) { app.view3d.resetCamera(); return; } app.stage.fit(); setFollow(false); });
  $('#btn3d').addEventListener('click', () => setView3d(!app.settings.view3d));
  $('#cam3d').addEventListener('click', (e) => { const b = e.target.closest('[data-cam]'); if (b) setCam3d(b.dataset.cam); });
  $('#btnFollow').addEventListener('click', () => setFollow(!app.settings.follow));
  bindGhostMenu();
  bindTrapMenu();
  $('#btnGrid').addEventListener('click', () => {
    app.settings.grid = !app.settings.grid;
    app.stage.setGrid(app.settings.grid);
    if (app.view3d) app.view3d.invalidateFloor();
    $('#btnGrid').setAttribute('aria-pressed', String(app.settings.grid));
    saveSettings();
  });
  $('#btnSound').addEventListener('click', () => {
    app.settings.sound = !app.settings.sound;
    setSoundEnabled(app.settings.sound);
    updateSoundUI();
    saveSettings();
  });
  $('#btnClearConsole').addEventListener('click', () => app.console.clear());

  // phím tắt (pha capture: chạy trước Blockly và trình soạn Python; hoàn tác/làm lại do ứng dụng
  // xử lý ở mọi nơi để luôn đúng 1 bước, trừ khi đang gõ chữ — trình soạn Python tự xử lý)
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const target = e.target;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    const modal = document.querySelector('.modal-backdrop, .help-backdrop, .auth-screen, .print-sheet, .tour');
    const key = (e.key || '').toLowerCase();
    const ws = app.view === 'workspace';
    const studio = app.view === 'studio' && app.studio;
    const pylab = app.view === 'pylab' && app.pylab;
    // Ctrl+Enter trong ô chữ của hộp thoại / ô bình luận: để ô đó tự xử lý (gửi), không chạy chương trình
    if (mod && e.key === 'Enter' && typing && (modal || target.closest('.cmx'))) return;
    if (mod && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!modal && ws) run(); else if (!modal && studio) studio.run(); else if (!modal && pylab) pylab.run(); return; }
    if (e.key === 'Escape' && pylab && pylab.isRunning() && !modal) { pylab.stop(); return; }
    if (e.key === 'Escape' && app.runner.isActive() && !modal) { stop(); return; }
    if (e.key === 'Escape' && studio && studio.live && !modal) { studio.stop(); return; }
    if (mod && key === 's') { e.preventDefault(); e.stopPropagation(); saveNow(true); return; }
    if (e.key === 'F1') { e.preventDefault(); if (!modal) showHelp(); return; }
    if (app.view === 'english' && app.english && !modal && app.english.onKey(e)) { e.preventDefault(); e.stopPropagation(); return; }
    if (typing || modal || !mod || !ws) return;
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); doUndo(); }
    else if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); e.stopPropagation(); doRedo(); }
  }, true);

  // trang sắp đóng / bị ẩn: lưu ngay trên máy và gửi nốt lên máy chủ
  const flushOut = () => { saveSync(); if (app.sync) app.sync.flush({ keepalive: true }).catch(() => {}); };
  window.addEventListener('pagehide', flushOut);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushOut();
    else if (app.view === 'home') refreshUser();
  });
  // đang ở trang chủ: 30 giây hỏi lại một lần xem thầy cô đã mở thêm bài chưa
  setInterval(() => { if (app.view === 'home' && document.visibilityState === 'visible') refreshUser(); }, 30_000);

  // thanh kéo
  const ws = $('#workspace');
  const stacked = () => window.matchMedia('(max-width: 900px)').matches;
  makeSplitter($('#splitMain'), {
    container: ws, varName: '--split-main', axis: () => (stacked() ? 'y' : 'x'), min: 0.25, max: 0.78,
    measure: (axis, rect) => {
      // vùng chia bắt đầu ở mép khung code (cột đề bài bài học nằm trước nó, không tính vào tỉ lệ ngang)
      const cs = getComputedStyle(ws);
      const code = $('#codePane').getBoundingClientRect();
      if (axis === 'x') {
        const pad = parseFloat(cs.paddingRight) || 0;
        return { start: code.left, size: rect.right - pad - code.left };
      }
      const pad = parseFloat(cs.paddingTop) || 0;
      return { start: code.top, size: rect.height - 2 * pad };
    },
    get: () => app.settings.splitMain, set: (r) => { app.settings.splitMain = r; }, onEnd: saveSettings,
  });
  makeSplitter($('#splitStage'), {
    container: $('#stagePane'), varName: '--split-stage', axis: 'y', min: 0.3, max: 0.85,
    measure: (axis, rect) => {
      const head = $('#stagePane .stage-head').getBoundingClientRect().height;
      return { start: rect.top + head, size: rect.height };
    },
    get: () => app.settings.splitStage, set: (r) => { app.settings.splitStage = r; }, onEnd: saveSettings,
  });
  makeSplitter($('#splitPreview'), {
    container: $('#codeBody'), varName: '--split-preview', axis: 'x', min: 0.3, max: 0.8,
    get: () => app.settings.splitPreview, set: (r) => { app.settings.splitPreview = r; }, onEnd: saveSettings,
  });
}

// ------------------------------------------------------------------ góc nhìn 3D của sân robot (Three.js, tải khi bật lần đầu)
const is3d = () => !!(app.view3d && app.view3d.active);

async function setView3d(on) {
  if (on && !webglSupported()) { toast(t('view3d.noWebgl'), 'info'); on = false; }
  app.settings.view3d = on;
  saveSettings();
  if (on && !app.view3d) {
    const btn = $('#btn3d');
    btn.classList.add('loading');
    try {
      const lib = await load3D();
      if (!app.view3d) {
        app.view3d = new lib.RobotView3D($('#stage').parentElement, {
          painter: app.stage,
          brandColor: CONFIG.brandColor,
          getLang: () => getLang(),
          onHover: (pt) => showStageCoords(pt),
          onModeChange: (m) => { app.settings.cam3d = m; saveSettings(); updateCam3dUI(); },
        });
        app.view3d.setWorld(app.runner.world);
        app.view3d.setMode(app.settings.cam3d, true);
        applyPlayRobot();
      }
    } catch (_) {
      toast(t('view3d.loadFail'), 'error');
      app.settings.view3d = false;
      saveSettings();
    } finally { btn.classList.remove('loading'); }
  }
  applyView3dUI();
}

function applyView3dUI() {
  const on = !!(app.settings.view3d && app.view3d);
  if (app.view3d) app.view3d.setActive(on);
  $('#stage').hidden = on;
  $('#stagePane').classList.toggle('is-3d', on);
  $('#btn3d').setAttribute('aria-pressed', String(on));
  $('#cam3d').hidden = !on;
  if (!on) app.stage.dirty = true;
  updateCam3dUI();
}

function setCam3d(mode) {
  app.settings.cam3d = mode;
  saveSettings();
  if (app.view3d) app.view3d.setMode(mode);
  updateCam3dUI();
}

function updateCam3dUI() {
  document.querySelectorAll('#cam3d [data-cam]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cam === app.settings.cam3d)));
}

function showStageCoords(pt) {
  const el = $('#stageCoords');
  if (!pt) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = t('stage.coords', { x: Math.round(pt[0]), y: Math.round(pt[1]) });
}

function setFollow(on) {
  app.settings.follow = on;
  app.stage.setFollow(on);
  $('#btnFollow').setAttribute('aria-pressed', String(on));
  saveSettings();
}

function updateSpeedUI() {
  document.querySelectorAll('#speedGroup button').forEach((b) => {
    const on = parseFloat(b.dataset.speed) === app.settings.speed;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function updateSoundUI() {
  const b = $('#btnSound');
  b.innerHTML = icon(app.settings.sound ? 'sound' : 'mute');
  b.setAttribute('aria-pressed', String(app.settings.sound));
}

// ------------------------------------------------------------------ khởi động
async function main() {
  app.settings = loadSettings();
  setLang(app.settings.lang);
  applyBrand();
  applyIcons(document);
  applyDom(document);
  $('#btnLang .lang-code').textContent = app.settings.lang.toUpperCase();
  document.documentElement.dataset.theme = app.settings.theme;
  setView('home');
  setCtx({ kind: 'none' });

  // chờ phông chữ để khối lệnh đo chữ chính xác (tối đa 1,5 giây)
  if (document.fonts && document.fonts.load) {
    await Promise.race([
      Promise.all(['700 12px Nunito', '800 12px Nunito', '400 12px "JetBrains Mono"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => {});
  }

  // bài / sân giáo viên soạn: bản sao trên máy (bản mới nhất được kéo từ máy chủ sau khi đăng nhập)
  try { setCustomFields(await loadCustomFields()); setCustomLessons(await loadCustomLessons()); } catch (_) { /* bỏ qua */ }
  app.project = newProject(t('project.defaultName'), 'grid');
  app.field = getField('grid');
  $('#projectName').value = app.project.name;
  $('#btnNewMaze').hidden = true;

  app.runner = new Runner(app.field, {
    seed: CONFIG.randomSeed,
    onOutput: (text) => {
      app.console.write(text);
      if (app.grading) app.grading.ctl.recorder.output += text;
    },
    onEcho: (text) => {
      app.console.echoInput(text);
      if (app.grading) app.grading.ctl.recorder.output += text + '\n';
    },
    onClearConsole: () => app.console.clear(),
    onFontColor: (c) => app.console.setFontColor(c),
    onError: (err) => showError(err),
    onState: (s) => {
      updateRunUI();
      if (app.stage) app.stage.dirty = true;
      if (s === 'done') app.console.success(t('console.finished', { time: fmtNum(app.runner.world.time, 1) }));
      if (s === 'done' || s === 'error' || s === 'stopped') boxEnd(s);
      else if (s === 'idle' && app.blackbox) { app.blackbox.detach(); app.blackbox = null; }
      if (app.grading) {
        if (s === 'done') finishGrading();
        else if (s === 'error') gradingStoppedEarly('error');
        else if (s === 'stopped') gradingStoppedEarly('stopped');
        else if (s === 'idle') cancelGrading();
      }
    },
    onWarn: (code) => app.console.warn(t('warn.' + code)),
    onInput: () => app.console.requestInput((text) => app.runner.provideInput(text)),
  });

  app.stage = new Stage($('#stage'), {
    brandColor: CONFIG.brandColor,
    getLang: () => getLang(),
    onHover: (pt) => showStageCoords(pt),
    onFollowChange: (on) => { app.settings.follow = on; $('#btnFollow').setAttribute('aria-pressed', String(on)); saveSettings(); },
  });
  app.stage.setWorld(app.runner.world);
  app.stage.setGrid(app.settings.grid);
  if (app.settings.follow) app.stage.setFollow(true);
  if (app.settings.view3d) setView3d(true);

  app.console = new ConsolePanel($('#consoleList'), {
    onLink: (target) => {
      if (target.blockId) {
        if (isPython()) { setMode('blocks'); setTimeout(() => app.editor.focusBlock(target.blockId), 40); }
        else app.editor.focusBlock(target.blockId);
      } else if (target.line && app.runMode === 'python') {
        // lỗi của code Python đã chạy: mở lại trình soạn Python (không tự đổi code)
        if (!isPython()) { app.project.mode = 'python'; applyModeUI(); scheduleSave(); }
        ensurePyEditor().focusLine(target.line);
      }
      else if (target.line && !app.settings.showPython && previewAllowed()) { app.settings.showPython = true; updatePythonToggle(); }
    },
  });
  app.sensors = new SensorsPanel($('#sensorList'));
  // bảng "Lái robot" (như thẻ Drive của VEXcode GO): lái robot bằng cần điều khiển, xem số đo cảm biến trực tiếp
  app.rscreen = new RobotScreenView($('#robotScreen'), $('#btnScreen'));
  app.drive = new DrivePanel($('#drivePanel'), { getWorld: () => app.runner && app.runner.world, onChange: () => { app.stage.dirty = true; app.sensorsDirty = true; } });
  app.drive.render();
  $('#btnDrive').addEventListener('click', () => setDriving(!app.driving));
  const codeViewRO = new CodeView($('#pyPreview'));
  app.codeView = {
    setCode: (code, empty) => { if (syncMode()) syncShowCode(code); else { $('#codeBody .preview').classList.remove('is-sync'); codeViewRO.setCode(code, empty); } },
    setActive: (n) => { if (syncMode()) { if (app.syncEditor) app.syncEditor.setRunLine(n); } else codeViewRO.setActive(n); },
    setError: (n) => { if (syncMode()) { if (app.syncEditor) app.syncEditor.setErrorLine(n); } else codeViewRO.setError(n); },
  };
  app.lessonPanel = new LessonPanel($('#lessonCard'), {
    hint: (n) => { if (inLesson()) { noteHint(app.progress, app.lesson.id, n); saveProgress(app.profile.id, app.progress); } },
    variant: (v) => selectVariant(v),
    restart: () => restartLesson(),
    solution: () => showSolutionPreview(),
    exitPreview: () => exitPreview(),
    next: () => { const nx = inLesson() && nextAfter(lessonsList(), app.lesson.id); if (nx) openLesson(nx.id); },
    layout: () => setTimeout(() => { app.editor.resize(); if (app.pyEditor) app.pyEditor.refreshLayout(); }, 0),
  });

  setBlocklyDialogs({
    prompt: (message, def) => promptDialog(message, def).then((v) => { if (v !== null && app.editor) app.editor.notePrompt(); return v; }),
    confirm: (message) => confirmDialog(t('dialog.confirmTitle'), message),
    alert: (message) => infoDialog(t('dialog.noticeTitle'), `<p>${escapeHtml(message)}</p>`),
  });
  document.documentElement.dataset.cb = app.settings.cbColors ? '1' : '';
  initCodeLang(() => app.settings);
  renderCodeLangSlot();
  app.editor = new BlocksEditor($('#blocklyDiv'), {
    lang: codeLang(),
    theme: app.settings.theme,
    cb: lookFromSettings(app.settings),
    lookHost: $('#blockLookSlot'),
    onRunBlock: (json, kind) => runClickedBlock(json, kind),
    onChange: () => { app.blocksChanged = true; scheduleSave(); schedulePreview(); },
  });
  // khu khối phải hiện khi khởi tạo Blockly (để đo kích thước chữ); trang chủ hiện ra sau đó
  $('#workspace').hidden = false;
  app.editor.init(app.project.blocks);
  lessonEnv.blocksToPython = (state) => pythonFromState(state);
  lessonEnv.blockCount = (state) => blockCountFromState(state);

  // Bảng quản lý (admin / giáo viên)
  app.teacherView = new TeacherView($('#teacher'), {
    user: () => app.user,
    healthChanged: () => { if (app.health) app.health.refreshSettings(); },
    openSolution: (id) => openLesson(id, { solution: true }),
    saveLessons: async (list) => { await pushContent({ lessons: list }); await cacheCustomLessons(list); setCustomLessons(list); app.refs.clear(); },
    saveFields: async (list) => { await pushContent({ fields: list }); await cacheCustomFields(list); setCustomFields(list); renderFieldOptions(); },
    editCode: (draft, slot, isNew) => openAuthor({ purpose: slot, draft, isNew }),
    testDraft: (draft) => testDraft(draft),
    testField: (def, isNew) => openAuthor({ purpose: 'field', fieldDef: def, isNew }),
    editStageCode: (draft, slot, isNew) => openStageAuthor({ purpose: slot, draft, isNew }),
    testStageDraft: (draft) => testStageDraft(draft),
    setPresenting: (on) => setPresenting(on),
    isPresenting: () => app.presenting,
    changePassword: async (cur, next) => applyUser(await apiChangePassword(cur, next)),
    exit: () => exitTeacher(),
    leaderboard: () => showLeaderboard(),
  });
  $('#authorBar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) authorFinish(b.dataset.act === 'save');
  });

  setSoundEnabled(app.settings.sound);
  renderFieldOptions();
  bindUI();
  applyTheme();
  updateSpeedUI();
  updateSoundUI();
  $('#btnGrid').setAttribute('aria-pressed', String(app.settings.grid));
  $('#btnFollow').setAttribute('aria-pressed', String(app.settings.follow));
  updatePythonToggle();
  applyModeUI();
  updateRunUI();
  setSaveState('saved');
  updateProfileButton();

  app.health = new HealthCoach({
    // robot / sân khấu / Python đang chạy: không chen lời nhắc nghỉ vào giữa
    isBusy: () => !!((app.runner && app.runner.isActive()) || (app.studio && app.studio.running()) || (app.pylab && app.pylab.isRunning())),
  });
  await startSession();

  document.body.classList.add('ready');
  requestAnimationFrame(frame);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) watchAppUpdate();

  // giao diện cho kiểm thử tự động
  window.__robonhi = {
    app,
    // Góc sức khỏe: tua nhanh thời gian học, xem trạng thái, rút ngắn thời gian đếm ngược
    health: {
      advance: (sec) => app.health.advance(sec),
      state: () => app.health.debug(),
      durations: (d) => Object.assign(app.health.durations, d),
      checkin: () => app.health.checkin(),
      menu: () => app.health.openMenu(),
      // ghi đè cài đặt trên máy này (chỉ dùng trong kiểm thử)
      settings: (s) => { app.health.pinned = { ...(app.health.pinned || {}), ...s }; app.health.settings = { ...app.health.settings, ...s }; app.health.clock.setSettings(app.health.settings); },
    },
    // Vượt ải: trạng thái trận, trả lời đúng / sai, tua nhanh, chỉnh trận, toạ độ màn hình của một ô sân
    arena: {
      state: () => (app.arena ? app.arena.debug() : null),
      answerRight: () => app.arena && app.arena.answer(app.arena.quiz.current.answer),
      answerWrong: () => app.arena && app.arena.answer((app.arena.quiz.current.answer + 1) % 4),
      advance: (sec) => app.arena && app.arena.debugAdvance(sec),
      set: (o) => app.arena && app.arena.debugSet(o),
      screenOf: (x, y) => (app.arena ? app.arena.screenOf(x, y) : null),
      running: () => !!(app.arena && app.arena.running),
      question: () => (app.arena ? app.arena.debugQuestion() : null),
      map: () => arenaMapState(),
      openMap: (chapter) => showArena({ chapter }),
      play: (chapter, stage = 1) => playStage(chapter, stage, { force: true }),
      deck: () => showDeck(),
      sfx: () => (app.arena ? app.arena.debugSfx() : null),
    },
    view3d: () => ({ on: is3d(), cam: app.settings.cam3d, stats: app.view3d ? app.view3d.stats() : null }),
    setView3d: (on) => setView3d(on),
    setCam3d: (m) => setCam3d(m),
    snapshot3d: () => (app.view3d ? app.view3d.snapshot() : null),
    run,
    stop,
    reset,
    togglePause,
    setMode,
    loadBlocks: (state) => app.editor.load(state),
    buildGuide: () => JSON.parse(JSON.stringify(BUILD_GUIDE)),
    renderHome: () => renderHomeView(),
    buildGhostPos: () => (app.buildView && app.buildView.view3d ? app.buildView.view3d.ghostScreenPos(0) : null),
    // xưởng tự do (bản 2.21.0-beta.27)
    build: {
      state: () => (app.buildView ? app.buildView.free.testHooks().state() : null),
      guide: () => (app.buildView ? app.buildView.guide.state() : null),
      garage: () => (app.buildView ? app.buildView.free.testHooks().garage() : null),
      add: (type, at, att) => app.buildView.free.testHooks().add(type, at, att),
      holePos: (id, hole, side) => app.buildView.free.testHooks().holePos(id, hole, side),
      floorPos: (x, y) => app.buildView.free.testHooks().floorPos(x, y),
      setParts: (parts) => app.buildView.free.testHooks().setParts(parts),
      analysis: () => app.buildView.free.testHooks().analysis(),
    },
    generate: () => app.editor.generate(),
    // ở khu Level 3 (Python thuần) các hàm này làm việc với trình soạn / bộ chạy của khu đó
    getPython: () => (app.view === 'pylab' && app.pylab ? app.pylab.code() : ensurePyEditor().getDoc()),
    setPython: (code) => {
      if (app.view === 'pylab' && app.pylab) { app.pylab.editor.setDoc(code); app.pylab.collect(); scheduleSave(); return; }
      ensurePyEditor().setDoc(code); app.project.python = code; scheduleSave();
    },
    world: () => (app.view === 'pylab' && app.pylab ? app.pylab.runner.world : app.runner.world),
    state: () => (app.view === 'pylab' && app.pylab ? app.pylab.runner.state : app.runner.state),
    pylab: () => app.pylab,
    setSpeed: (s) => { if (SPEEDS.includes(s)) { app.settings.speed = s; updateSpeedUI(); } },
    // GĐ4
    showHome,
    openLesson,
    openProject,
    lessons: () => lessonsList().map((l) => ({ id: l.id, level: l.level, modes: l.modes, variants: l.variants.length })),
    progress: () => JSON.parse(JSON.stringify(app.progress)),
    view: () => app.view,
    playRobot: () => { const p = playProfile(); return { id: p ? app.settings.playRobot : 'std', profile: p }; },
    fxPreview: (p) => app.fx && app.fx.preview(p),
    fxState: () => app.fx && app.fx.state(),
    gfx: () => ({ tier: gfxTier(), mode: gfxSetting(), reason: gfxReason(), device: deviceProfile().device, gpu: deviceProfile().gpu, gpuName: deviceProfile().gpuName, cores: deviceProfile().cores, mem: deviceProfile().mem, score: deviceProfile().score }),
    setGfx: (v) => setGfxSetting(v),
    ctx: () => ({ ...app.ctx }),
    // nạp lời giải mẫu của bài đang mở (dùng cho kiểm thử)
    // GĐ5
    teacher: () => app.teacher,
    // tách 3 level
    track: () => app.track,
    setTrack: (tr) => { setTrack(tr); if (app.view === 'home') renderHomeView(); },
    openEnglish: (id) => showEnglish(id),
    english: () => app.english,
    studio: () => app.studio,
    openStage: (id) => openStage(id),
    // mở khu soạn code của giáo viên cho một bài (giống nút "Soạn code" trong trình soạn bài)
    openAuthor: (draft, purpose = 'starter') => openAuthor({ purpose, draft: JSON.parse(JSON.stringify(draft)), isNew: true }),
    // nạp lời giải mẫu của bài sân khấu đang mở vào bài làm (dùng cho kiểm thử)
    loadStageSolution: () => {
      const st = app.studio;
      if (!st || app.ctx.kind !== 'stageLesson') return false;
      st.resetView();
      st.project = normalizeStageProject(JSON.parse(JSON.stringify(st.lesson.solution)));
      st.selected = st.project.sprites[0] && st.project.sprites[0].id;
      st.loadSelected();
      st.renderAll();
      scheduleSave();
      return true;
    },
    stages: () => (app.profile ? listStages(app.profile.id) : Promise.resolve([])),
    user: () => (app.user ? { ...app.user } : null),
    pending: () => (app.sync ? app.sync.pending() : 0),
    flush: () => (app.sync ? app.sync.flush() : Promise.resolve(true)),
    logout: () => logoutAction(),
    offline: () => app.offline,
    showTeacher: (tab) => showTeacher(tab),
    presenting: () => app.presenting,
    loadLessonSolution: () => {
      if (!inLesson()) return false;
      const l = app.lesson;
      if (l.solution.blocks) { if (isPython()) { app.project.mode = 'blocks'; applyModeUI(); } app.editor.load(l.solution.blocks); }
      else { if (!isPython()) { app.project.mode = 'python'; applyModeUI(); } ensurePyEditor().setDoc(l.solution.python); app.project.python = l.solution.python; }
      return true;
    },
  };
}

main().catch((e) => {
  const box = document.getElementById('bootError');
  if (box) { box.hidden = false; box.textContent = 'Không khởi động được ứng dụng: ' + (e && e.message); }
  if (window.console) console.warn(e);
});
