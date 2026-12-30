// Trình soạn khối của sân khấu: một khu soạn Blockly dùng chung, nạp kịch bản của nhân vật đang chọn.
// Biến dùng chung cho mọi nhân vật (lưu ở dự án).
import * as Blockly from 'blockly/core';
import { ensureBlocklySetup, applyBlockLocale, CATEGORY_ICONS, EXTRA_BLOCK_MSGS, CONTINUOUS_PLUGINS, attachPaletteTools, renderStatePreview } from '../blocks/editor.js';
import { getBlockTheme } from '../blocks/theme.js';
import { icon } from '../icons.js';
import { installBlockIcons, setCurrentLook, markRendered, applyLook, attachLookButton, registerIconCategory, toLook } from '../blocks/blockLook.js';
import { STUDIO_BLOCK_DEFS, STUDIO_MSGS, STUDIO_CATEGORIES, buildStudioToolbox, studioTexts, studioCtx } from './blocks.js';
import { customSounds, customBackdrops, costumeList } from '../../studio/assets.js';
const costumeCount = (sprite, assets) => { try { return costumeList(sprite, assets).length || 1; } catch (_) { return 1; } };
import { BY_TYPE } from '../../studio/spec.js';

// giá trị các ô chọn (nhân vật / âm thanh / phông nền) có trong kịch bản sắp nạp — để ô chọn chấp nhận cả giá trị
// không còn trong danh sách (vd nhân vật đã bị xóa) thay vì báo lỗi
function fieldValues(blocks) {
  const out = { target: new Set(), sound: new Set(), backdrop: new Set() };
  const visit = (b) => {
    if (!b || typeof b !== 'object') return;
    const spec = BY_TYPE[b.type];
    for (const [name, kind] of (spec && spec.args) || []) {
      const v = b.fields && b.fields[name];
      if (typeof v !== 'string') continue;
      if (kind.startsWith('target:')) out.target.add(v);
      else if (kind === 'field:sound') out.sound.add(v);
      else if (kind === 'field:backdrop') out.backdrop.add(v);
    }
    for (const inp of Object.values(b.inputs || {})) if (inp) { visit(inp.block); visit(inp.shadow); }
    if (b.next) visit(b.next.block);
  };
  for (const top of (blocks && blocks.blocks) || []) visit(top);
  return out;
}

let defined = false;
function defineOnce() {
  if (defined) return;
  defined = true;
  for (const c of STUDIO_CATEGORIES) CATEGORY_ICONS['st-' + c.id] = c.icon;
  EXTRA_BLOCK_MSGS.push(STUDIO_MSGS);
}

// Vẽ kịch bản Scratch của một nhân vật (chỉ xem) — ô câu hỏi của Vượt ải (bản 2.21.0-beta.23)
let studioDefined = false;
export function renderStudioPreview(container, state, opts = {}) {
  ensureBlocklySetup();
  defineOnce();
  applyBlockLocale(opts.lang || 'vi');
  if (!studioDefined) { Blockly.defineBlocksWithJsonArray(STUDIO_BLOCK_DEFS); studioDefined = true; }
  return renderStatePreview(container, state, opts);
}

export class StudioEditor {
  constructor(container, opts) {
    this.container = container;
    this.opts = opts;
    this.lang = opts.lang;
    this.allowed = null;
    this.extensions = [];   // phần mở rộng đã thêm (Bút vẽ, Âm nhạc, …)
    this.suppress = false;
  }

  init() {
    ensureBlocklySetup();
    defineOnce();
    applyBlockLocale(this.lang);
    Blockly.defineBlocksWithJsonArray(STUDIO_BLOCK_DEFS);
    // biểu tượng ở đầu khối (Giao diện khối): nhóm của từng khối Scratch (Âm nhạc khác Bút vẽ dù cùng màu)
    for (const [type, spec] of Object.entries(BY_TYPE)) if (spec && spec.cat) registerIconCategory(type, spec.cat);
    installBlockIcons();
    setCurrentLook(this.opts.cb);
    this.workspace = Blockly.inject(this.container, {
      toolbox: buildStudioToolbox(this.allowed, studioTexts(this.lang), this.extensions),
      theme: getBlockTheme(this.opts.theme, this.opts.cb),
      renderer: 'zelos',
      media: './media/',
      sounds: false,
      trashcan: true,
      zoom: { controls: true, wheel: false, startScale: 0.75, maxScale: 2, minScale: 0.35, scaleSpeed: 1.15, pinch: true },
      move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 28, length: 2, colour: this.opts.theme === 'dark' ? '#25304A' : '#DDE3EE', snap: false },
      plugins: CONTINUOUS_PLUGINS,   // bảng lệnh liên tục kiểu Scratch (khu soạn bắt đầu sau khay — khối không bị che)
    });
    const ws = this.workspace;
    ws.registerButtonCallback('ST_CREATE_VARIABLE', (btn) => Blockly.Variables.createVariableButtonHandler(btn.getTargetWorkspace()));
    ws.registerButtonCallback('ST_CREATE_LIST', (btn) => Blockly.Variables.createVariableButtonHandler(btn.getTargetWorkspace(), null, 'list'));
    ws.registerToolboxCategoryCallback('ST_VARIABLE', (w) => this.variableFlyout(w));
    // như Scratch: khối rời không bị làm mờ / gạch chéo (chỉ kịch bản có khối mũ mới chạy khi bấm cờ xanh)
    ws.addChangeListener((e) => this.onBlockClick(e, ws));
    ws.addChangeListener((e) => this.onEvent(e));
    markRendered(ws, this.container);
    this.lookBtn = attachLookButton(this.container, () => toLook(this.opts.cb), this.lang, this.opts.lookHost);
    // nút "Thêm phần mở rộng" ở góc dưới bên trái bảng lệnh (như Scratch)
    this.extBtn = document.createElement('button');
    this.extBtn.type = 'button';
    this.extBtn.className = 'st-ext-btn';
    this.extBtn.innerHTML = icon('puzzlePlus', 24);
    this.extBtn.addEventListener('click', () => { if (this.opts.onExtensions) this.opts.onExtensions(); });
    this.container.appendChild(this.extBtn);
    this.labelExtBtn();
    this.watchFlyoutClicks();
    this.palette = attachPaletteTools(ws, this.container, this.lang);   // nút thu gọn / mở bảng lệnh + tự đẩy khối ra khỏi mép
    this.ro = new ResizeObserver(() => Blockly.svgResize(ws));
    this.ro.observe(this.container);
  }

  // khay Biến như Scratch: biến (tạo biến, đặt, thay đổi, hiện, ẩn) rồi danh sách (tạo danh sách + các khối danh sách)
  variableFlyout(w) {
    const items = this.numberVarItems(w);
    const lists = w.getVariableMap().getVariablesOfType('list');
    const allow = this.allowed ? new Set(this.allowed) : null;
    const ok = (t) => !allow || allow.has(t);
    if (!ok('st_list_add')) return items;
    items.push({ kind: 'button', text: Blockly.Msg.ST_NEW_LIST || 'Make a List', callbackkey: 'ST_CREATE_LIST' });
    if (!lists.length) return items;
    const L = { LIST: { id: lists[lists.length - 1].getId() } };
    const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
    const tx = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });
    for (const v of lists) items.push({ kind: 'block', type: 'st_list_get', fields: { LIST: { id: v.getId() } } });
    items.push({ kind: 'block', type: 'st_list_add', fields: L, inputs: { ITEM: tx(this.lang === 'en' ? 'thing' : 'táo') } });
    items.push({ kind: 'block', type: 'st_list_delete', fields: L, inputs: { N: n(1) } });
    items.push({ kind: 'block', type: 'st_list_clear', fields: L });
    items.push({ kind: 'block', type: 'st_list_insert', fields: L, inputs: { ITEM: tx(this.lang === 'en' ? 'thing' : 'táo'), N: n(1) } });
    items.push({ kind: 'block', type: 'st_list_replace', fields: L, inputs: { N: n(1), ITEM: tx(this.lang === 'en' ? 'thing' : 'táo') } });
    items.push({ kind: 'block', type: 'st_list_item', fields: L, inputs: { N: n(1) } });
    items.push({ kind: 'block', type: 'st_list_index', fields: L, inputs: { ITEM: tx(this.lang === 'en' ? 'thing' : 'táo') } });
    items.push({ kind: 'block', type: 'st_list_length', fields: L });
    items.push({ kind: 'block', type: 'st_list_contains', fields: L, inputs: { ITEM: tx(this.lang === 'en' ? 'thing' : 'táo') } });
    items.push({ kind: 'block', type: 'st_list_show', fields: L });
    items.push({ kind: 'block', type: 'st_list_hide', fields: L });
    return items;
  }

  numberVarItems(w) {
    const vars = w.getVariableMap().getVariablesOfType('');
    const items = [{ kind: 'button', text: Blockly.Msg.ST_NEW_VARIABLE || Blockly.Msg.NEW_VARIABLE, callbackkey: 'ST_CREATE_VARIABLE' }];
    if (!vars.length) return items;
    const allow = this.allowed ? new Set(this.allowed) : null;
    const ok = (t) => !allow || allow.has(t);
    const newest = vars[vars.length - 1];
    const field = { VAR: { name: newest.getName(), type: '' } };
    if (ok('variables_set')) items.push({ kind: 'block', type: 'variables_set', fields: field, inputs: { VALUE: { shadow: { type: 'math_number', fields: { NUM: 0 } } } } });
    if (ok('math_change')) items.push({ kind: 'block', type: 'math_change', fields: field, inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } } });
    if (ok('st_show_var')) items.push({ kind: 'block', type: 'st_show_var', fields: field });
    if (ok('st_hide_var')) items.push({ kind: 'block', type: 'st_hide_var', fields: field });
    for (const v of vars) items.push({ kind: 'block', type: 'variables_get', fields: { VAR: { name: v.getName(), type: '' } } });
    return items;
  }

  // Bấm vào một khối (không kéo) trên khu soạn hoặc trong bảng lệnh: chạy ngay khối / chồng khối đó (như Scratch)
  onBlockClick(e, ws) {
    if (e.type !== Blockly.Events.CLICK || e.targetType !== 'block' || !e.blockId || !this.opts.onRunBlock) return;
    const b = ws.getBlockById(e.blockId);
    if (!b) return;
    const root = b.getRootBlock();
    let json;
    try { json = Blockly.serialization.blocks.save(root, { addCoordinates: false, addInputBlocks: true, addNextBlocks: true, doFullSerialization: false }); } catch (_) { return; }
    if (!json) return;
    this.opts.onRunBlock(json, root.outputConnection ? 'reporter' : 'stack', root);
  }

  // bảng lệnh (khay liên tục) là một khu soạn riêng: gắn thêm để bấm khối trong bảng lệnh cũng chạy
  watchFlyoutClicks() {
    try {
      const fl = this.workspace.getToolbox() && this.workspace.getToolbox().getFlyout();
      const fws = fl && fl.getWorkspace();
      if (fws && !fws.__rbClick) { fws.__rbClick = true; fws.addChangeListener((e) => this.onBlockClick(e, fws)); }
    } catch (_) { /* bỏ qua */ }
  }

  onEvent(e) {
    if (e.type === Blockly.Events.VAR_CREATE || e.type === Blockly.Events.VAR_RENAME || e.type === Blockly.Events.VAR_DELETE) {
      setTimeout(() => { try { this.workspace.refreshToolboxSelection(); } catch (_) { /* bỏ qua */ } }, 0);
    }
    if (this.suppress || e.isUiEvent || e.type === Blockly.Events.FINISHED_LOADING) return;
    if (this.opts.onChange) this.opts.onChange(e);
  }

  // nạp kịch bản của một nhân vật (kèm biến của dự án)
  load(project, sprite) {
    studioCtx.sprites = () => project.sprites.map((s) => s.name);
    studioCtx.current = () => (sprite ? sprite.name : null);
    studioCtx.sounds = () => customSounds(project.assets).map((x) => [x.name, x.id]);
    studioCtx.backdrops = () => customBackdrops(project.assets).map((x) => [x.name, x.id]);
    studioCtx.costumes = () => (sprite ? costumeCount(sprite, project.assets) : 1);
    const known = fieldValues(sprite && sprite.blocks);
    studioCtx.known = (kind) => known[kind] || new Set();
    this.suppress = true;
    try {
      this.workspace.clear();
      const state = { blocks: sprite ? sprite.blocks : { languageVersion: 0, blocks: [] }, variables: project.variables || [] };
      try { Blockly.serialization.workspaces.load(state, this.workspace); } catch (_) { this.workspace.clear(); }
      for (const b of this.workspace.getAllBlocks(false)) { try { if (b.hasDisabledReason && b.hasDisabledReason('ORPHANED_BLOCK')) b.setDisabledReason(false, 'ORPHANED_BLOCK'); } catch (_) { /* bỏ qua */ } }
      this.workspace.clearUndo();
    } finally {
      this.suppress = false;
    }
  }

  // ghi kịch bản đang soạn vào nhân vật + biến vào dự án
  save(project, sprite) {
    const st = Blockly.serialization.workspaces.save(this.workspace);
    if (sprite) sprite.blocks = st.blocks || { languageVersion: 0, blocks: [] };
    project.variables = (st.variables || []).map((v) => (v.type === 'list' ? { name: v.name, id: v.id, type: 'list' } : { name: v.name, id: v.id }));
  }

  labelExtBtn() {
    const label = this.lang === 'en' ? 'Add Extension' : 'Thêm phần mở rộng';
    this.extBtn.title = label;
    this.extBtn.setAttribute('aria-label', label);
  }

  // đổi danh sách phần mở rộng: dựng lại bảng lệnh; focus: nhảy tới nhóm vừa thêm
  setExtensions(list, focus) {
    const next = [...new Set(list || [])];
    if (next.join(',') !== this.extensions.join(',')) {
      this.extensions = next;
      if (this.workspace) { this.workspace.updateToolbox(buildStudioToolbox(this.allowed, studioTexts(this.lang), this.extensions)); this.workspace.getToolbox().refreshSelection(); this.watchFlyoutClicks(); }
    }
    if (focus && this.workspace) {
      // đợi bảng lệnh dựng xong rồi mới nhảy tới nhóm vừa thêm
      setTimeout(() => { try { const tb = this.workspace.getToolbox(); const item = tb.getToolboxItemById('st-' + focus); if (item) tb.setSelectedItem(item); } catch (_) { /* bỏ qua */ } }, 120);
    }
  }

  setAllowed(types) {
    const key = types ? types.join(',') : '';
    if (key === (this.allowed ? this.allowed.join(',') : '')) return;
    this.allowed = types;
    this.workspace.updateToolbox(buildStudioToolbox(types, studioTexts(this.lang), this.extensions));
    this.workspace.getToolbox().refreshSelection(); this.watchFlyoutClicks();
  }

  setLang(lang, project, sprite) {
    if (lang === this.lang) return;
    if (project) this.save(project, sprite);
    this.lang = lang;
    applyBlockLocale(lang);
    this.workspace.updateToolbox(buildStudioToolbox(this.allowed, studioTexts(lang), this.extensions));
    this.workspace.getToolbox().refreshSelection(); this.watchFlyoutClicks();
    if (this.palette) { this.palette.dispose(); this.palette = attachPaletteTools(this.workspace, this.container, lang); }
    if (this.lookBtn) this.lookBtn.setLang(lang);
    if (this.extBtn) this.labelExtBtn();
    if (project) this.load(project, sprite);
  }

  setTheme(mode, cb) {
    this.opts.theme = mode;
    this.opts.cb = toLook(cb);
    this.workspace.setTheme(getBlockTheme(mode, this.opts.cb));
    applyLook(this.workspace, this.container, this.opts.cb, { toolboxDef: () => buildStudioToolbox(this.allowed, studioTexts(this.lang), this.extensions), mute: (m) => { this.suppress = m; } });
    if (this.lookBtn) this.lookBtn.refresh();
  }

  highlight(id) { try { this.workspace.highlightBlock(id || null); } catch (_) { /* bỏ qua */ } }
  undo() { this.workspace.undo(false); }
  redo() { this.workspace.undo(true); }
  resize() { Blockly.svgResize(this.workspace); }
}
