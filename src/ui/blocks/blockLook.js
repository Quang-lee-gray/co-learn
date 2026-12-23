// "Giao diện khối" (bản 2.21.0-beta.5): chọn bộ màu khối lệnh (Chuẩn Scratch / Nhạt / Tương phản cao / Dễ phân biệt màu)
// và bật biểu tượng ở đầu mỗi khối (như khối tiện ích Bút vẽ / Âm nhạc của Scratch). Dùng chung cho Level 1 và Level 2.
// Lựa chọn lưu trong cài đặt của máy (rn.settings: blockScheme, blockIcons); nút mở bảng chọn nằm ở góc trên bên phải khu soạn.
import * as Blockly from 'blockly/core';
import { icon, iconBody } from '../icons.js';
import { CATEGORY_COLORS, CATEGORY_COLORS_PASTEL, CATEGORY_COLORS_CONTRAST, CATEGORY_COLORS_CB, schemeOf } from './theme.js';

export const SCHEMES = ['standard', 'pastel', 'contrast', 'cb'];
const DARK_TEXT = new Set(['pastel', 'contrast']);   // bộ màu sáng: chữ trên khối màu đậm

// cài đặt → { scheme, icons }
export function lookFromSettings(s) {
  const scheme = s && SCHEMES.includes(s.blockScheme) ? s.blockScheme : (s && s.cbColors ? 'cb' : 'standard');
  return { scheme, icons: !!(s && s.blockIcons) };
}

// ── biểu tượng trên khối
let current = { scheme: 'standard', icons: false };
const ICON_CAT = new Map();   // loại khối → nhóm (đăng ký từ định nghĩa khối của từng level)
export function registerIconCategory(type, cat) { ICON_CAT.set(type, cat); }
const BY_STYLE = {
  event_blocks: 'events', motion_blocks: 'motion', looks_blocks: 'looks', sound_blocks: 'sound', control_blocks: 'control', loop_blocks: 'control',
  sensor_blocks: 'sensing', operator_blocks: 'operators', math_blocks: 'operators', logic_blocks: 'operators', text_blocks: 'operators',
  variable_blocks: 'variables', list_blocks: 'lists', procedure_blocks: 'myblocks', pen_blocks: 'pen', gripper_blocks: 'magnet', comment_blocks: 'comments',
};
export const CAT_ICON = {
  events: 'flag', motion: 'compass', drivetrain: 'robot', looks: 'eye', sound: 'sound', control: 'loop', sensing: 'hand', sensors: 'target',
  operators: 'calc', variables: 'box', lists: 'list', myblocks: 'puzzle', functions: 'puzzle', pen: 'pen', music: 'note', magnet: 'grip',
  console: 'terminal', comments: 'bubble', led: 'bulb', tts: 'bubble', video: 'image', makey: 'key',
};
// hình riêng cho vài nhóm (dễ nhận ra ở cỡ nhỏ)
const GLYPH = { motion: '<path d="M3.5 12h14M12.5 6.5l5.5 5.5-5.5 5.5"/>' };
const iconCache = new Map();
function blockIconUri(cat, dark) {
  const key = cat + (dark ? ':d' : '');
  if (!iconCache.has(key)) {
    const c = dark ? '#2E3140' : '#FFFFFF';
    const body = (GLYPH[cat] || iconBody(CAT_ICON[cat] || 'puzzle')).replace(/currentColor/g, c);
    // biểu tượng + vạch ngăn mảnh bên phải (như khối tiện ích của Scratch)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="26" viewBox="0 0 34 26"><g transform="translate(1 1)" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</g><path d="M32 1V25" stroke="${c}" stroke-opacity=".45" stroke-width="1.4"/></svg>`;
    iconCache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  return iconCache.get(key);
}
function addIcon(block) {
  if (!current.icons || block.outputConnection || block.isShadow() || !block.inputList.length) return;
  if (block.workspace && block.workspace.isMutator) return;
  const cat = ICON_CAT.get(block.type) || BY_STYLE[block.getStyleName && block.getStyleName()];
  if (!cat) return;
  const f = new Blockly.FieldImage(blockIconUri(cat, DARK_TEXT.has(current.scheme)), 31, 24, '');
  try { block.inputList[0].insertFieldAt(0, f); } catch (_) { /* khối đặc biệt: bỏ qua */ }
}
let installed = false;
export function installBlockIcons() {
  if (installed) return;
  installed = true;
  const proto = Blockly.Block.prototype;
  const orig = proto.doInit_;
  if (typeof orig !== 'function') return;
  proto.doInit_ = function patchedDoInit() {
    const init = this.init;
    if (typeof init === 'function' && current.icons) {
      this.init = function initWithIcon() { init.call(this); addIcon(this); };
      try { return orig.call(this); } finally { this.init = init; }
    }
    return orig.call(this);
  };
}

// áp dụng lên một khu soạn: lớp CSS chữ đậm + vẽ lại khối / khay nếu biểu tượng trên khối phải đổi
// ws: khu soạn; container: phần tử chứa; toolboxDef: () => định nghĩa hộp công cụ; mute: (bool) => tạm tắt báo thay đổi
const RENDERED = new WeakMap();   // khu soạn → khối đang vẽ với biểu tượng kiểu nào
const iconSig = (l) => (l.icons ? (DARK_TEXT.has(l.scheme) ? 'dark' : 'light') : 'none');
const norm = (look) => ({ scheme: schemeOf(look), icons: !!(look && typeof look === 'object' && look.icons) });
export const toLook = norm;
export function setCurrentLook(look) { current = norm(look); }
export function markRendered(ws, container) {
  RENDERED.set(ws, iconSig(current));
  if (container) container.classList.toggle('bl-dark-text', DARK_TEXT.has(current.scheme));
}
export function applyLook(ws, container, look, { toolboxDef, mute } = {}) {
  current = norm(look);
  if (container) container.classList.toggle('bl-dark-text', DARK_TEXT.has(current.scheme));
  if (!ws) return;
  const sig = iconSig(current);
  if (RENDERED.get(ws) === sig) return;
  RENDERED.set(ws, sig);
  reloadBlocks(ws, toolboxDef, mute);
}

function reloadBlocks(ws, toolboxDef, mute) {
  const metrics = ws.getMetrics();
  const state = Blockly.serialization.workspaces.save(ws);
  if (mute) mute(true);
  Blockly.Events.disable();
  try {
    ws.clear();
    Blockly.serialization.workspaces.load(state, ws, { recordUndo: false });
  } finally {
    Blockly.Events.enable();
    if (mute) mute(false);
  }
  try { if (metrics) ws.scroll(-metrics.viewLeft + metrics.absoluteLeft, -metrics.viewTop + metrics.absoluteTop); } catch (_) { /* bỏ qua */ }
  if (toolboxDef) {
    try { ws.updateToolbox(toolboxDef()); ws.getToolbox().refreshSelection(); } catch (_) { /* bỏ qua */ }
  }
}

// ── nút "Giao diện khối" + bảng chọn
const TXT = {
  vi: { btn: 'Giao diện khối', title: 'Giao diện khối lệnh', colors: 'Màu khối lệnh', icons: 'Biểu tượng ở đầu khối', iconsHint: 'Mỗi khối có hình nhỏ theo nhóm: cờ, vòng lặp, bút, nốt nhạc…',
    standard: 'Chuẩn', standardHint: 'Màu gốc của Scratch', pastel: 'Nhạt', pastelHint: 'Màu dịu, chữ đậm', contrast: 'Tương phản cao', contrastHint: 'Khối sáng, viền đậm, chữ đen', cb: 'Dễ phân biệt màu', cbHint: 'Cho bạn khó nhận biết đỏ – xanh lá', close: 'Đóng' },
  en: { btn: 'Block theme', title: 'Block theme', colors: 'Block colours', icons: 'Icons at the start of blocks', iconsHint: 'Each block shows a small picture for its group: flag, loop, pen, note…',
    standard: 'Original', standardHint: 'Scratch colours', pastel: 'Pastel', pastelHint: 'Soft colours, dark text', contrast: 'High contrast', contrastHint: 'Light blocks, dark outline, black text', cb: 'Colour-blind friendly', cbHint: 'For red–green colour blindness', close: 'Close' },
};
const PALETTES = { standard: CATEGORY_COLORS, pastel: CATEGORY_COLORS_PASTEL, contrast: CATEGORY_COLORS_CONTRAST, cb: CATEGORY_COLORS_CB };
const PREVIEW = [['motion', 'compass', 62], ['looks', 'eye', 48], ['events', 'flag', 56], ['control', 'loop', 40]];

function swatch(scheme, icons) {
  const C = PALETTES[scheme];
  const dark = DARK_TEXT.has(scheme);
  return `<span class="bl-sw" aria-hidden="true">${PREVIEW.map(([cat, ic, w]) => `<span class="bl-sw-b" style="background:${C[cat]};border-color:${scheme === 'contrast' ? '#3A3A3A' : 'rgba(0,0,0,.15)'};color:${dark ? '#2E3140' : '#fff'};width:${w + (icons ? 18 : 0)}px">${icons ? icon(ic, 12) : ''}<i></i></span>`).join('')}</span>`;
}

// gắn nút vào khu soạn; getLook(): lựa chọn hiện tại; lang: 'vi' | 'en'
// host: chỗ đặt nút trên thanh tiêu đề khu soạn (không có: nút nổi ở góc khu soạn)
export function attachLookButton(container, getLook, lang, host) {
  const T = () => TXT[lang === 'en' ? 'en' : 'vi'];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = host ? 'bl-look-btn in-bar' : 'bl-look-btn';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = `${icon('palette', 16)}<span>${T().btn}</span>`;
  (host || container).appendChild(btn);
  let pop = null;
  const close = () => {
    if (!pop) return;
    pop.remove(); pop = null;
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey, true);
  };
  const outside = (e) => { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); } };
  const render = () => {
    const look = getLook();
    const t = T();
    pop.innerHTML = `<div class="bl-pop-head"><b>${t.title}</b><button type="button" class="bl-pop-x" data-bl-close aria-label="${t.close}">${icon('close', 16)}</button></div>`
      + `<div class="bl-pop-sec">${t.colors}</div><div class="bl-schemes" role="radiogroup" aria-label="${t.colors}">`
      + SCHEMES.map((s) => `<button type="button" role="radio" class="bl-scheme${look.scheme === s ? ' on' : ''}" aria-checked="${look.scheme === s}" data-bl-scheme="${s}">${swatch(s, look.icons)}<span class="bl-scheme-t"><b>${t[s]}</b><small>${t[s + 'Hint']}</small></span>${look.scheme === s ? `<span class="bl-check">${icon('check', 14)}</span>` : ''}</button>`).join('')
      + `</div><label class="bl-switch"><input type="checkbox" data-bl-icons ${look.icons ? 'checked' : ''}><span class="bl-switch-ui" aria-hidden="true"></span><span class="bl-switch-t"><b>${t.icons}</b><small>${t.iconsHint}</small></span></label>`;
  };
  const emit = (look) => window.dispatchEvent(new CustomEvent('rb-block-look', { detail: look }));
  btn.addEventListener('click', () => {
    if (pop) { close(); return; }
    pop = document.createElement('div');
    pop.className = 'bl-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', T().title);
    container.appendChild(pop);
    render();
    btn.setAttribute('aria-expanded', 'true');
    pop.addEventListener('click', (e) => {
      const s = e.target.closest('[data-bl-scheme]');
      if (s) { emit({ ...getLook(), scheme: s.dataset.blScheme }); render(); pop.querySelector(`[data-bl-scheme="${s.dataset.blScheme}"]`).focus(); return; }
      if (e.target.closest('[data-bl-close]')) { close(); btn.focus(); }
    });
    pop.addEventListener('change', (e) => {
      if (e.target.matches('[data-bl-icons]')) { emit({ ...getLook(), icons: e.target.checked }); render(); pop.querySelector('[data-bl-icons]').focus(); }
    });
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey, true);
    const first = pop.querySelector('.bl-scheme.on') || pop.querySelector('.bl-scheme');
    if (first) first.focus();
  });
  return {
    setLang: (l) => { lang = l; btn.innerHTML = `${icon('palette', 16)}<span>${T().btn}</span>`; if (pop) render(); },
    refresh: () => { if (pop) render(); },
    dispose: () => { close(); btn.remove(); },
  };
}
