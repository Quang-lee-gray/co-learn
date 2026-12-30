// Trình soạn khối lệnh (bao Blockly): khởi tạo, lưu/nạp, sinh Python, tô sáng khối đang chạy.
import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as BlocklyVi from 'blockly/msg/vi';
import * as BlocklyEn from 'blockly/msg/en';
import { BLOCK_DEFS, buildToolbox, DEFAULT_WORKSPACE, TOOLBOX_CATEGORIES, BLOCK_TYPES_BY_CATEGORY } from './definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from './messages.js';
import { setupGenerators, generatePython, programBlockCount } from './generators.js';
import { getBlockTheme } from './theme.js';
import { installBlockIcons, setCurrentLook, markRendered, applyLook, attachLookButton, registerIconCategory, toLook } from './blockLook.js';
import { registerGoExtensions, registerGoVariableButtons, watchNewMessage } from './goBlocks.js';
import { icon } from '../icons.js';
// Bảng lệnh liên tục kiểu Scratch / VEXcode GO (plugin chính thức của Blockly): khay khối luôn mở, chứa mọi nhóm nối tiếp
// nhau (có tiêu đề nhóm); bấm tên nhóm thì khay cuộn tới nhóm đó, cuộn khay thì nhóm tương ứng sáng lên; khu soạn bắt đầu
// sau khay (khối không bị khay che). Bản dựng sẵn (dist) dùng chung một bản Blockly với ứng dụng (blockly_compressed.js).
import { ContinuousToolbox, ContinuousFlyout, ContinuousMetrics, RecyclableBlockFlyoutInflater } from '@blockly/continuous-toolbox/dist/index.js';

// Dịch lại các chuỗi giao diện của Blockly (bản dịch gốc đã cũ và còn sót tiếng Anh)
const BLOCKLY_UI_VI = {
  ADD_COMMENT: 'Thêm ghi chú', REMOVE_COMMENT: 'Xóa ghi chú', DUPLICATE_COMMENT: 'Nhân bản ghi chú',
  DUPLICATE_BLOCK: 'Nhân bản', DELETE_BLOCK: 'Xóa khối', DELETE_X_BLOCKS: 'Xóa %1 khối',
  DELETE_ALL_BLOCKS: 'Xóa tất cả %1 khối?', CLEAN_UP: 'Dọn gọn khối', UNDO: 'Hoàn tác', REDO: 'Làm lại',
  COLLAPSE_BLOCK: 'Thu gọn khối', EXPAND_BLOCK: 'Mở rộng khối', COLLAPSE_ALL: 'Thu gọn tất cả', EXPAND_ALL: 'Mở rộng tất cả',
  DISABLE_BLOCK: 'Tạm tắt khối', ENABLE_BLOCK: 'Bật lại khối', HELP: 'Trợ giúp',
  INLINE_INPUTS: 'Ô nhập cùng dòng', EXTERNAL_INPUTS: 'Ô nhập xuống dòng',
  CHANGE_VALUE_TITLE: 'Đổi giá trị:', CLOSE: 'Đóng', COLLAPSED_WARNINGS_WARNING: 'Các khối đang thu gọn có cảnh báo.',
  DIALOG_OK: 'Đồng ý', DIALOG_CANCEL: 'Hủy', EDIT_BLOCK_CONTENTS: 'Sửa nội dung khối',
  HELP_PROMPT: 'Nhấn %1 để xem cách dùng bàn phím',
  KEYBOARD_NAV_CONSTRAINED_MOVE_HINT: 'Dùng phím mũi tên để di chuyển, rồi nhấn %1 để đặt khối',
  KEYBOARD_NAV_COPIED_HINT: 'Đã sao chép. Nhấn %1 để dán.', KEYBOARD_NAV_CUT_HINT: 'Đã cắt. Nhấn %1 để dán.',
  KEYBOARD_NAV_UNCONSTRAINED_MOVE_HINT: 'Giữ %1 và dùng phím mũi tên để di chuyển tự do, rồi nhấn %2 để đặt khối',
  MOVE_BLOCK: 'Di chuyển khối', SHORTCUTS_CODE_NAVIGATION: 'Di chuyển trong code', SHORTCUTS_EDITING: 'Chỉnh sửa',
  SHORTCUTS_GENERAL: 'Chung', UNKNOWN: 'Không rõ', WORKSPACE_ARIA_LABEL: 'Khu lập trình khối lệnh',
  WORKSPACE_COMMENT_DEFAULT_TEXT: 'Viết ghi chú…', UNNAMED_KEY: 'chưa đặt tên',
  CUT_SHORTCUT: 'Cắt', COPY_SHORTCUT: 'Sao chép', PASTE_SHORTCUT: 'Dán',
  NEW_VARIABLE: 'Tạo biến…', NEW_VARIABLE_TITLE: 'Tên biến mới:', RENAME_VARIABLE: 'Đổi tên biến…',
  RENAME_VARIABLE_TITLE: 'Đổi tên tất cả biến "%1" thành:', DELETE_VARIABLE: 'Xóa biến "%1"',
  DELETE_VARIABLE_CONFIRMATION: 'Xóa %1 chỗ đang dùng biến "%2"?', VARIABLE_ALREADY_EXISTS: 'Đã có biến tên "%1".',
  TEXT_TEXT_TOOLTIP: 'Một chữ, một từ hoặc một câu.', MATH_NUMBER_TOOLTIP: 'Một con số.',
};

// Nhóm khối hiển thị dạng chấm màu + tên (dọc, dễ bấm trên màn hình cảm ứng)
class RbCategory extends Blockly.ToolboxCategory {
  addColourBorder_(colour) {
    if (this.rowDiv_) this.rowDiv_.style.setProperty('--cat-color', colour);
  }
  createIconDom_() {
    const el = document.createElement('span');
    el.className = 'rbCatDot';
    const id = this.toolboxItemDef_ && this.toolboxItemDef_.toolboxitemid;
    const cat = TOOLBOX_CATEGORIES.find((c) => c.id === id);
    return el;
  }
  setSelected(isSelected) {
    super.setSelected(isSelected);
    if (this.rowDiv_) this.rowDiv_.style.backgroundColor = '';
  }
}

// Bảng lệnh: khi khay đang thu gọn (nút ở chân cột nhóm) thì khu soạn chiếm luôn chỗ của khay
class RbMetrics extends ContinuousMetrics {
  getFlyoutMetrics(own) {
    const m = super.getFlyoutMetrics(own);
    const f = this.workspace_.getFlyout(own);
    return !own && f && !f.isVisible() ? { ...m, width: 0, height: 0 } : m;
  }
}
// bấm vào một nhóm khi khay đang thu gọn: khay mở lại (báo cho nút thu gọn cập nhật)
class RbToolbox extends ContinuousToolbox {
  // Dựng khay chậm một nhịp: các nhóm khối động ("Biến"…) đăng ký hàm tạo khối ngay sau Blockly.inject — dựng sớm sẽ lỗi
  init() {
    Blockly.Toolbox.prototype.init.call(this);
    // không tái sử dụng khối cũ trong khay: đổi ngôn ngữ / bộ khối thì khối trong khay phải dựng lại đúng chữ mới
    this.getFlyout().setRecyclingEnabled(false);
    this.getWorkspace().addChangeListener((e) => {
      if (e.type === Blockly.Events.BLOCK_CREATE || e.type === Blockly.Events.BLOCK_DELETE || e.type === Blockly.Events.BLOCK_CHANGE) this.refreshSelection();
    });
    queueMicrotask(() => {
      if (this.getWorkspace().isDisposed && this.getWorkspace().isDisposed()) return;
      this.getFlyout().show(this.getInitialFlyoutContents());
      if (this.onPaletteShown) this.onPaletteShown();
    });
  }

  // nhóm khối động ("Biến", "Khối của em"): Blockly chèn khối từ { custom } rồi còn tìm bộ dựng cho loại "category"
  // (không có — báo cảnh báo). Đổi loại thành vạch ngăn rỗng: vẫn chèn đủ khối, không còn cảnh báo.
  convertToolboxItemToFlyoutItems(item) {
    return ContinuousToolbox.prototype.convertToolboxItemToFlyoutItems.call(null, item)
      .map((it) => (it && it.custom && String(it.kind).toLowerCase() === 'category' ? { ...it, kind: 'sep', gap: 0 } : it));
  }

  updateFlyout_(oldItem, newItem) {
    const was = this.getFlyout().isVisible();
    super.updateFlyout_(oldItem, newItem);
    if (!was && this.getFlyout().isVisible() && this.onPaletteShown) this.onPaletteShown();
  }
}

let registered = false;
// Cảm giác kéo – thả như Scratch / VEXcode GO (bản 2.19): khối "hít" vào chỗ nối từ xa hơn (Blockly mặc định chỉ 28 —
// thả lệch hơn ~20 px là không dính), đã hiện bóng xem trước thì giữ chỗ nối đó trong vùng rộng hơn; và KHÔNG tự đẩy
// văng khối thả gần mà chưa nối (Scratch để yên khối ở chỗ em thả). Dùng chung cho Level 1 và sân khấu Level 2.
export const SNAP_RADIUS = 48;
export const CONNECTING_SNAP_RADIUS = 68;
export function configureDragFeel() {
  Blockly.config.snapRadius = SNAP_RADIUS;
  Blockly.config.connectingSnapRadius = CONNECTING_SNAP_RADIUS;
  Blockly.BlockSvg.prototype.bumpNeighbours = function bumpNeighboursOff() { /* như Scratch: không đẩy văng khối */ };
  // Khối chữ C bao bọc (bản 2.21, như Scratch): thả khối lặp lại / mãi mãi / nếu… (miệng còn trống) vào giữa chồng lệnh
  // thì các khối phía dưới chui vào TRONG miệng khối C — thay vì nối xuống dưới khối C (Blockly mặc định), hay bị đẩy
  // văng ra với khối không có chỗ nối dưới như "mãi mãi". Bóng xem trước khi kéo cũng hiện đúng như vậy.
  const orig = Blockly.Connection.getConnectionForOrphanedConnection;
  if (!orig.__rbWrap) {
    const wrapped = function getConnectionForOrphanedConnection(startBlock, orphanConnection) {
      if (orphanConnection && orphanConnection.type === Blockly.ConnectionType.PREVIOUS_STATEMENT && startBlock && !startBlock.getNextBlock()) {
        const mouth = cMouth(startBlock);
        if (mouth && orphanConnection.getConnectionChecker().canConnect(orphanConnection, mouth, false)) return mouth;
      }
      return orig.call(this, startBlock, orphanConnection);
    };
    wrapped.__rbWrap = true;
    Blockly.Connection.getConnectionForOrphanedConnection = wrapped;
  }
  // khối chữ C không có chỗ nối dưới ("mãi mãi") cũng được chèn vào giữa chồng lệnh khi miệng còn trống (để bao bọc)
  const CC = Blockly.ConnectionChecker.prototype;
  if (!CC.__rbWrap) {
    const origDrag = CC.doDragChecks;
    CC.doDragChecks = function doDragChecks(a, b, distance) {
      if (b.type === Blockly.ConnectionType.NEXT_STATEMENT && b.isConnected() && a.type === Blockly.ConnectionType.PREVIOUS_STATEMENT &&
        !a.getSourceBlock().nextConnection && cMouth(a.getSourceBlock()) && !b.getSourceBlock().isInsertionMarker() &&
        a.distanceFrom(b) <= distance && b.targetBlock().isMovable()) return true;
      return origDrag.call(this, a, b, distance);
    };
    CC.__rbWrap = true;
  }
  // bóng xem trước (khối mờ) đang ôm các khối phía dưới trong miệng: khi bóng biến mất, trả các khối đó về chỗ cũ
  // (Blockly mặc định xóa luôn cùng với bóng)
  const IMP = Blockly.InsertionMarkerPreviewer && Blockly.InsertionMarkerPreviewer.prototype;
  if (IMP && !IMP.__rbWrap) {
    const origHide = IMP.hideInsertionMarker;
    IMP.hideInsertionMarker = function hideInsertionMarker(markerConn) {
      const m = markerConn.getSourceBlock();
      const inp = m.inputList.find((i) => i.type === Blockly.inputs.inputTypes.STATEMENT && i.connection);
      const inner = inp && inp.connection.targetBlock();
      if (!inner || m.getNextBlock()) return origHide.call(this, markerConn);
      const parent = m.previousConnection && m.previousConnection.targetConnection;
      inp.connection.disconnect();
      origHide.call(this, markerConn);
      if (parent && !parent.targetBlock() && inner.previousConnection) parent.connect(inner.previousConnection);
    };
    IMP.__rbWrap = true;
  }
}

// miệng đầu tiên còn trống của khối chữ C (null nếu không phải khối chữ C hoặc miệng đã có khối)
export function cMouth(block) {
  const inp = block.inputList.find((i) => i.type === Blockly.inputs.inputTypes.STATEMENT && i.connection);
  return inp && !inp.connection.targetBlock() ? inp.connection : null;
}

function registerOnce() {
  if (registered) return;
  registered = true;
  configureDragFeel();
  registerGoExtensions();
  Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, Blockly.ToolboxCategory.registrationName, RbCategory, true);
  // khay khối liên tục cần bộ dựng khối tái sử dụng được (thay bộ mặc định — dùng cho mọi khay, kể cả thùng rác)
  Blockly.registry.register(Blockly.registry.Type.FLYOUT_INFLATER, 'block', RecyclableBlockFlyoutInflater, true);
  setupGenerators();
}

// Tuỳ chọn Blockly.inject cho bảng lệnh liên tục (dùng chung cho Level 1 và sân khấu Level 2)
export const CONTINUOUS_PLUGINS = { toolbox: RbToolbox, flyoutsVerticalToolbox: ContinuousFlyout, metricsManager: RbMetrics };

// Nút thu gọn / mở bảng lệnh ở chân cột nhóm (như VEXcode GO) + tự đẩy khối ra khỏi mép (như Scratch).
// lang: 'vi' | 'en'. Trả về { setOpen(open), isOpen(), dispose() }.
export function attachPaletteTools(workspace, container, lang) {
  const tb = workspace.getToolbox();
  const flyout = tb && tb.getFlyout();
  const label = (open) => (lang === 'en' ? (open ? 'Hide blocks palette' : 'Show blocks palette') : (open ? 'Thu gọn bảng lệnh' : 'Mở bảng lệnh'));
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rb-palette-toggle';
  container.appendChild(btn);
  const render = () => {
    const open = !!(flyout && flyout.isVisible());
    btn.innerHTML = `${icon('puzzle', 16)}${icon(open ? 'chevronLeft' : 'chevronRight', 14)}`;
    btn.setAttribute('aria-label', label(open));
    btn.title = label(open);
    btn.setAttribute('aria-expanded', String(open));
    const w = tb && tb.getWidth ? tb.getWidth() : 0;
    if (w) btn.style.width = Math.max(44, w - 12) + 'px';
  };
  const relayout = () => { Blockly.svgResize(workspace); workspace.resize(); render(); };
  const setOpen = (open) => {
    if (!flyout || open === flyout.isVisible()) return;
    if (open) { flyout.setVisible(true); tb.refreshSelection(); } else flyout.setVisible(false);
    relayout();
  };
  btn.addEventListener('click', () => setOpen(!(flyout && flyout.isVisible())));
  if (tb) tb.onPaletteShown = relayout;
  // thả khối mà một phần nằm lấn dưới khay / sát mép trên: tự đẩy khối ra chỗ nhìn thấy (không bị che)
  const PAD = 12;
  const bump = (e) => {
    if (e.type !== Blockly.Events.BLOCK_DRAG || e.isStart) return;
    const b = workspace.getBlockById(e.blockId);
    if (!b || b.getParent() || b.isDeadOrDying()) return;
    const view = workspace.getMetricsManager().getViewMetrics(true);
    const r = b.getBoundingRectangle();
    const dx = r.left < view.left + PAD ? view.left + PAD - r.left : 0;
    const dy = r.top < view.top + PAD ? view.top + PAD - r.top : 0;
    if (dx || dy) b.moveBy(dx, dy, ['bump']);
  };
  workspace.addChangeListener(bump);
  render();
  return {
    setOpen, isOpen: () => !!(flyout && flyout.isVisible()), render,
    dispose: () => { workspace.removeChangeListener(bump); btn.remove(); },
  };
}

// biểu tượng nhóm khối của các hộp công cụ khác (sân khấu Level 2): mã nhóm -> tên biểu tượng
export const CATEGORY_ICONS = {};
export const EXTRA_BLOCK_MSGS = [];

export function applyBlockLocale(lang) {
  const base = lang === 'en' ? BlocklyEn : BlocklyVi;
  Blockly.setLocale(base.default || base);
  if (lang !== 'en') Object.assign(Blockly.Msg, BLOCKLY_UI_VI);
  Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES[lang === 'en' ? 'en' : 'vi']);
  Object.assign(Blockly.Msg, BLOCK_MSGS[lang === 'en' ? 'en' : 'vi']);
  for (const m of EXTRA_BLOCK_MSGS) Object.assign(Blockly.Msg, m[lang === 'en' ? 'en' : 'vi']);
}

// Dịch một trạng thái khối (JSON) sang Python / đếm khối mà không cần hiển thị (lời giải mẫu của bài học)
function withHeadless(state, fn) {
  registerOnce();
  const ws = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(state, ws);
    return fn(ws);
  } finally { ws.dispose(); }
}
export function pythonFromState(state) { return withHeadless(state, (ws) => generatePython(ws).code); }
export function blockCountFromState(state) { return withHeadless(state, (ws) => programBlockCount(ws)); }

// Hộp thoại của Blockly (tạo biến, đổi tên, xác nhận xóa) dùng giao diện của ứng dụng
export function setBlocklyDialogs({ prompt, confirm, alert }) {
  if (prompt) Blockly.dialog.setPrompt((message, def, cb) => { prompt(message, def).then(cb); });
  if (confirm) Blockly.dialog.setConfirm((message, cb) => { confirm(message).then(cb); });
  if (alert) Blockly.dialog.setAlert((message, cb) => { alert(message).then(() => cb && cb()); });
}

export class BlocksEditor {
  constructor(container, opts) {
    this.container = container;
    this.opts = opts;
    this.lang = opts.lang;
    this.allowed = opts.allowed || null;
    this.highlighted = null;
    this.suppressChange = false;
  }

  init(state) {
    registerOnce();
    applyBlockLocale(this.lang);
    Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
    // biểu tượng ở đầu khối (Giao diện khối): nhóm của từng loại khối Level 1
    const L1_ICON = { sensing: 'sensors', looks: 'led' };
    for (const [cat, types] of Object.entries(BLOCK_TYPES_BY_CATEGORY)) for (const t of types) registerIconCategory(t, L1_ICON[cat] || cat);
    installBlockIcons();
    setCurrentLook(this.opts.cb);
    this.workspace = Blockly.inject(this.container, {
      toolbox: buildToolbox(this.allowed, this.toolboxTexts()),
      theme: getBlockTheme(this.opts.theme, this.opts.cb),
      renderer: 'zelos',
      media: './media/',
      sounds: false,
      trashcan: true,
      maxInstances: { rb_start: 1 },
      zoom: { controls: true, wheel: false, startScale: 0.8, maxScale: 2, minScale: 0.35, scaleSpeed: 1.15, pinch: true },
      move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 28, length: 2, colour: this.opts.theme === 'dark' ? '#25304A' : '#DDE3EE', snap: false },
      plugins: CONTINUOUS_PLUGINS,
    });
    this.registerVariableFlyout();
    registerGoVariableButtons(this.workspace, () => this.notePrompt());
    watchNewMessage(this.workspace);
    this.palette = attachPaletteTools(this.workspace, this.container, this.lang);
    this.workspace.addChangeListener(Blockly.Events.disableOrphans);
    this.workspace.addChangeListener((e) => this.onEvent(e));
    this.workspace.addChangeListener((e) => this.onBlockClick(e, this.workspace));
    this.watchFlyoutClicks();
    this.load(state);
    markRendered(this.workspace, this.container);
    this.lookBtn = attachLookButton(this.container, () => toLook(this.opts.cb), this.lang, this.opts.lookHost);
    this.resizeObserver = new ResizeObserver(() => Blockly.svgResize(this.workspace));
    this.resizeObserver.observe(this.container);
  }

  notePrompt() { this.promptAt = Date.now(); }

  // Bấm vào một khối (không kéo) trên khu soạn hoặc trong bảng lệnh: robot làm ngay khối / chồng khối đó
  onBlockClick(e, ws) {
    if (e.type !== Blockly.Events.CLICK || e.targetType !== 'block' || !e.blockId || !this.opts.onRunBlock) return;
    const b = ws.getBlockById(e.blockId);
    if (!b) return;
    const root = b.getRootBlock();
    let json;
    try { json = Blockly.serialization.blocks.save(root, { addCoordinates: false, addInputBlocks: true, addNextBlocks: true }); } catch (_) { return; }
    // khối rời bị làm mờ (không thuộc chương trình chính) vẫn chạy được khi bấm vào
    const wake = (x) => {
      if (!x || typeof x !== 'object') return;
      delete x.enabled;
      delete x.disabledReasons;
      for (const v of Object.values(x.inputs || {})) { wake(v && v.block); wake(v && v.shadow); }
      if (x.next) wake(x.next.block);
    };
    wake(json);
    this.opts.onRunBlock(json, root.outputConnection ? 'reporter' : 'stack');
  }

  watchFlyoutClicks() {
    try {
      const fl = this.workspace.getToolbox() && this.workspace.getToolbox().getFlyout();
      const fws = fl && fl.getWorkspace();
      if (fws && !fws.__rbClick) { fws.__rbClick = true; fws.addChangeListener((ev) => this.onBlockClick(ev, fws)); }
    } catch (_) { /* bỏ qua */ }
  }

  // Khay "Biến": nút Tạo biến, khối "đặt … thành 0", "tăng … thêm 1" (dùng biến mới nhất) và khối lấy giá trị
  registerVariableFlyout() {
    const ws = this.workspace;
    ws.registerButtonCallback('RB_CREATE_VARIABLE', (btn) => Blockly.Variables.createVariableButtonHandler(btn.getTargetWorkspace()));
    ws.registerToolboxCategoryCallback('VARIABLE', (w) => {
      const vars = w.getVariableMap().getAllVariables();
      const items = [{ kind: 'button', text: Blockly.Msg.NEW_VARIABLE, callbackkey: 'RB_CREATE_VARIABLE' }];
      if (!vars.length) return items;
      const newest = vars[vars.length - 1];
      items.push({ kind: 'block', type: 'variables_set', fields: { VAR: { id: newest.getId() } }, inputs: { VALUE: { shadow: { type: 'math_number', fields: { NUM: 0 } } } } });
      items.push({ kind: 'block', type: 'math_change', fields: { VAR: { id: newest.getId() } }, inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } } });
      const sorted = vars.slice().sort((a, b) => a.getName().localeCompare(b.getName(), 'vi'));
      for (const v of sorted) items.push({ kind: 'block', type: 'variables_get', fields: { VAR: { id: v.getId() } } });
      return items;
    });
  }

  toolboxTexts() { return this.lang === 'en' ? { say: 'Hello!', join: 'Score: ', ask: "What's your name?" } : { say: 'Xin chào!', join: 'Điểm: ', ask: 'Bạn tên là gì?' }; }

  onEvent(e) {
    // tạo/đổi tên/xóa biến: làm mới khay khối đang mở để hiện ngay các khối của biến
    if (e.type === Blockly.Events.VAR_CREATE || e.type === Blockly.Events.VAR_RENAME || e.type === Blockly.Events.VAR_DELETE) {
      // vừa tạo biến bằng nút "Tạo biến…": mở lại nhóm Biến để thấy ngay khối của biến mới
      const reopen = e.type === Blockly.Events.VAR_CREATE && Date.now() - (this.promptAt || 0) < 3000;
      setTimeout(() => {
        try {
          const tb = this.workspace.getToolbox();
          const item = tb && tb.getToolboxItemById('variables');
          if (reopen && item) tb.setSelectedItem(item);
          else this.workspace.refreshToolboxSelection();
        } catch (_) { /* bỏ qua */ }
      }, 0);
    }
    if (this.suppressChange) return;
    if (e.isUiEvent) return;
    if (e.type === Blockly.Events.FINISHED_LOADING) return;
    if (this.opts.onChange) this.opts.onChange(e);
  }

  load(state) {
    this.suppressChange = true;
    try {
      this.workspace.clear();
      const s = state && state.blocks ? state : DEFAULT_WORKSPACE;
      try {
        Blockly.serialization.workspaces.load(s, this.workspace);
      } catch (err) {
        Blockly.serialization.workspaces.load(DEFAULT_WORKSPACE, this.workspace);
      }
      this.workspace.clearUndo();
    } finally {
      this.suppressChange = false;
    }
  }

  save() { return Blockly.serialization.workspaces.save(this.workspace); }

  generate() { return generatePython(this.workspace); }

  hasStartBlock() { return this.workspace.getBlocksByType('rb_start', false).length > 0; }

  blockCount() { return this.workspace.getAllBlocks(false).filter((b) => !b.isShadow()).length; }

  programBlockCount() { return programBlockCount(this.workspace); }

  // ---- tô sáng khi chạy
  highlight(id) {
    if (id === this.highlighted) return;
    this.highlighted = id;
    try { this.workspace.highlightBlock(id || null); } catch (_) { /* khối đã bị xóa */ }
  }

  showError(id, text) {
    const b = id && this.workspace.getBlockById(id);
    if (!b) return false;
    b.setWarningText(text);
    try { b.select(); } catch (_) { /* bỏ qua */ }
    this.workspace.centerOnBlock(id, true);
    return true;
  }

  focusBlock(id) {
    const b = id && this.workspace.getBlockById(id);
    if (!b) return;
    this.workspace.centerOnBlock(id, true);
    try { b.select(); } catch (_) { /* bỏ qua */ }
  }

  hasWarning(id) {
    const b = this.workspace.getBlockById(id);
    return !!b && b.hasIcon(Blockly.icons.IconType.WARNING);
  }

  clearErrors() {
    for (const b of this.workspace.getAllBlocks(false)) {
      if (b.hasIcon(Blockly.icons.IconType.WARNING)) b.setWarningText(null);
    }
  }

  undo() { this.workspace.undo(false); }
  redo() { this.workspace.undo(true); }
  cleanUp() { this.workspace.cleanUp(); }
  resize() { Blockly.svgResize(this.workspace); }

  // cb: bảng màu dễ phân biệt cho học sinh khó nhận biết màu
  // cb: bộ màu khối — true/false (bản cũ) hoặc { scheme, icons } (Giao diện khối)
  setTheme(mode, cb = this.opts.cb) {
    this.opts.theme = mode;
    this.opts.cb = toLook(cb);
    this.workspace.setTheme(getBlockTheme(mode, this.opts.cb));
    applyLook(this.workspace, this.container, this.opts.cb, { toolboxDef: () => buildToolbox(this.allowed, this.toolboxTexts()), mute: (m) => { this.suppressChange = m; } });
    if (this.lookBtn) this.lookBtn.refresh();
    const grid = this.workspace.getGrid && this.workspace.getGrid();
    if (grid && grid.pattern) {
      const line = grid.pattern.querySelector('line');
      if (line) line.setAttribute('stroke', mode === 'dark' ? '#25304A' : '#DDE3EE');
    }
  }

  setLang(lang) {
    if (lang === this.lang) return;
    this.lang = lang;
    const state = this.save();
    applyBlockLocale(lang);
    this.workspace.updateToolbox(buildToolbox(this.allowed, this.toolboxTexts()));
    this.workspace.getToolbox().refreshSelection();   // khay liên tục: dựng lại toàn bộ nội dung
    this.watchFlyoutClicks();
    if (this.palette) { this.palette.dispose(); this.palette = attachPaletteTools(this.workspace, this.container, lang); }
    if (this.lookBtn) this.lookBtn.setLang(lang);
    this.load(state);
  }

  setAllowed(allowed) {
    const next = allowed || null;
    if (JSON.stringify(next) === JSON.stringify(this.allowed)) return;
    this.allowed = next;
    this.workspace.updateToolbox(buildToolbox(this.allowed, this.toolboxTexts()));
    this.workspace.getToolbox().refreshSelection();   // khay liên tục: dựng lại toàn bộ nội dung
    this.watchFlyoutClicks();
  }
}
export { registerOnce as ensureBlocklySetup };

// Vẽ MỘT khối (chỉ để xem, không kéo / sửa được) — thẻ của Sổ tay khối lệnh (bản 2.21.0-beta.10).
// block: JSON một khối; variables: biến mà khối dùng. Trả về { dispose() }.
export function renderBlockPreview(container, block, { variables = [], theme = 'light', cb = null, lang = 'vi' } = {}) {
  registerOnce();
  applyBlockLocale(lang);
  if (!Blockly.Blocks.go_drive_for) Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
  const ws = Blockly.inject(container, {
    readOnly: true, renderer: 'zelos', theme: getBlockTheme(theme, cb), media: './media/', sounds: false,
    trashcan: false, scrollbars: false, zoom: { controls: false, wheel: false, startScale: 1 }, move: { scrollbars: false, drag: false, wheel: false },
  });
  try {
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [{ ...block, x: 0, y: 0 }] }, variables }, ws);
  } catch (_) { /* khối lạ: để trống */ }
  // vừa khung: phóng to tối đa 1.6 lần, căn giữa
  const fit = () => {
    const box = ws.getBlocksBoundingBox();
    const w = box.right - box.left, h = box.bottom - box.top;
    if (!w || !h) return;
    const s = Math.max(0.4, Math.min(1.6, (container.clientWidth - 24) / w, (container.clientHeight - 24) / h));
    ws.setScale(s);
    // khu vẽ không cuộn được (chỉ xem): dịch thẳng để khối nằm giữa khung
    ws.translate((container.clientWidth - w * s) / 2 - box.left * s, (container.clientHeight - h * s) / 2 - box.top * s);
  };
  Blockly.svgResize(ws);
  fit();
  return { dispose: () => { try { ws.dispose(); } catch (_) { /* bỏ qua */ } } };
}

// Vẽ CẢ một chương trình (chỉ xem) vừa bề ngang khung; khung tự cao theo chương trình, tối đa maxHeight (dài hơn thì thu nhỏ,
// nhỏ nhất 0.45 rồi cuộn) — ô câu hỏi của Vượt ải (bản 2.21.0-beta.23). Trả về { dispose() }.
export function renderStatePreview(container, state, { theme = 'light', cb = null, lang = 'vi', maxScale = 0.9, maxHeight = 240 } = {}) {
  registerOnce();
  applyBlockLocale(lang);
  if (!Blockly.Blocks.go_drive_for) Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
  container.style.height = maxHeight + 'px';
  const ws = Blockly.inject(container, {
    readOnly: true, renderer: 'zelos', theme: getBlockTheme(theme, cb), media: './media/', sounds: false,
    trashcan: false, scrollbars: false, zoom: { controls: false, wheel: false, startScale: maxScale }, move: { scrollbars: false, drag: false, wheel: false },
  });
  try { Blockly.serialization.workspaces.load(state, ws); } catch (_) { /* khối lạ: để trống */ }
  const box = ws.getBlocksBoundingBox();
  const w = box.right - box.left, h = box.bottom - box.top;
  if (w && h) {
    const W = Math.max(120, container.clientWidth);
    const s = Math.max(0.45, Math.min(maxScale, (W - 16) / w, (maxHeight - 16) / h));
    container.style.height = Math.min(maxHeight, Math.ceil(h * s + 16)) + 'px';
    Blockly.svgResize(ws);
    ws.setScale(s);
    ws.translate(8 - box.left * s, 8 - box.top * s);
  }
  return { ws, dispose: () => { try { ws.dispose(); } catch (_) { /* bỏ qua */ } } };
}

// Chữ trên khối + chú thích (khối làm gì) — mặt sau thẻ Sổ tay
export function describeBlock(block, { variables = [], lang = 'vi' } = {}) {
  registerOnce();
  applyBlockLocale(lang);
  if (!Blockly.Blocks.go_drive_for) Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
  const ws = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [{ ...block, x: 0, y: 0 }] }, variables }, ws);
    const b = ws.getTopBlocks(false)[0];
    if (!b) return { text: block.type, tip: '' };
    let tip = b.tooltip;
    while (typeof tip === 'function') tip = tip.call(b);
    if (tip && typeof tip === 'object' && tip.tooltip) tip = tip.tooltip;
    return { text: b.toString(), tip: typeof tip === 'string' ? Blockly.utils.parsing.replaceMessageReferences(tip) : '' };
  } catch (_) {
    return { text: block.type, tip: '' };
  } finally { ws.dispose(); }
}

// Chữ hiển thị của một lựa chọn trong ô thả xuống (vd 'right' -> "phải") — mô tả lời nguyền của Debug Rush
export function optionLabel(type, field, value, lang = 'vi') {
  applyBlockLocale(lang);
  const def = BLOCK_DEFS.find((d) => d.type === type);
  for (let i = 0; def && i < 4; i++) {
    const a = (def['args' + i] || []).find((x) => x.name === field && Array.isArray(x.options));
    const o = a && a.options.find((x) => x[1] === value);
    if (o && typeof o[0] === 'string') return Blockly.utils.parsing.replaceMessageReferences(o[0]);
  }
  return String(value);
}
