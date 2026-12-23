// Chủ đề màu cho khối lệnh (sáng / tối). Màu từng nhóm được chọn để dễ phân biệt,
// kể cả với người mù màu (mỗi khối còn có biểu tượng + chữ).
import * as Blockly from 'blockly/core';

// Màu nhóm khối đúng như Scratch 3 / VEXcode GO (bản 2.21)
export const CATEGORY_COLORS = {
  events: '#FFBF00',
  motion: '#4C97FF',
  sensors: '#5CB1D6',
  pen: '#0FBD8C',
  gripper: '#CF63CF',
  looks: '#9966FF',
  sound: '#CF63CF',
  control: '#FFAB19',
  operators: '#59C059',
  variables: '#FF8C1A',
  lists: '#FF661A',
  functions: '#FF6680',
  comments: '#A5A5A5',
};
// màu phụ (ô nhập, khối đang kéo) và màu viền của từng màu chính — lấy theo scratch-blocks
const SCRATCH_SHADES = {
  '#FFBF00': ['#E6AC00', '#CC9900'], '#4C97FF': ['#4280D7', '#3373CC'], '#5CB1D6': ['#47A8D1', '#2E8EB8'],
  '#0FBD8C': ['#0DA57A', '#0B8E69'], '#9966FF': ['#855CD6', '#774DCB'], '#CF63CF': ['#C94FC9', '#BD42BD'],
  '#FFAB19': ['#EC9C13', '#CF8B17'], '#59C059': ['#46B946', '#389438'], '#FF8C1A': ['#FF8000', '#DB6E00'],
  '#FF661A': ['#FF5500', '#E64D00'], '#FF6680': ['#FF4D6A', '#FF3355'], '#A5A5A5': ['#999999', '#808080'],
};

// Bảng màu dễ phân biệt (dựa trên bảng Okabe–Ito, chỉnh độ đậm để chữ trắng dễ đọc)
export const CATEGORY_COLORS_CB = {
  events: '#A86F00',
  motion: '#0072B2',
  sensors: '#3D8FC7',
  pen: '#007A5A',
  gripper: '#7A4E14',
  looks: '#AA4499',
  sound: '#A8508A',
  control: '#D55E00',
  operators: '#4B5563',
  variables: '#882255',
  lists: '#6F4E9C',
  functions: '#117733',
  comments: '#4B5563',
};

export function shade(hex, amt) {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const out = c.map((v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// bộ màu "Nhạt" (pastel, chữ đậm) và "Tương phản cao" (như chủ đề High Contrast của Scratch: khối sáng, viền đậm, chữ đen)
export const CATEGORY_COLORS_PASTEL = Object.fromEntries(Object.entries(CATEGORY_COLORS).map(([k, v]) => [k, shade(v, 0.5)]));
export const CATEGORY_COLORS_CONTRAST = {
  events: '#FFD966', motion: '#80B5FF', sensors: '#85C4E0', pen: '#13ECAF', gripper: '#E19DE1', looks: '#CCB3FF', sound: '#E19DE1',
  control: '#FFBE4C', operators: '#7ECE7E', variables: '#FFA54C', lists: '#FF9966', functions: '#FF99AA', comments: '#CCCCCC',
};
// viền / màu phụ theo từng bộ màu
const EDGE = { standard: null, cb: null, pastel: [0.45, -0.12], contrast: [0.5, -0.55] };
let edgeMode = null;

function blockStyle(hex, hat) {
  const sh = edgeMode ? null : SCRATCH_SHADES[hex];
  const s = edgeMode
    ? { colourPrimary: hex, colourSecondary: shade(hex, edgeMode[0]), colourTertiary: shade(hex, edgeMode[1]) }
    : { colourPrimary: hex, colourSecondary: sh ? sh[0] : shade(hex, 0.35), colourTertiary: sh ? sh[1] : shade(hex, -0.22) };
  if (hat) s.hat = 'cap';
  return s;
}

function stylesFor(C) {
  return {
    blockStyles: {
      event_blocks: blockStyle(C.events, true),
      motion_blocks: blockStyle(C.motion),
      sensor_blocks: blockStyle(C.sensors),
      pen_blocks: blockStyle(C.pen),
      gripper_blocks: blockStyle(C.gripper),
      looks_blocks: blockStyle(C.looks),
      sound_blocks: blockStyle(C.sound),
      control_blocks: blockStyle(C.control),
      operator_blocks: blockStyle(C.operators),
      variable_blocks: blockStyle(C.variables),
      list_blocks: blockStyle(C.lists),
      procedure_blocks: blockStyle(C.functions),
      comment_blocks: blockStyle(C.comments || '#6B7280'),
      // khối có sẵn của Blockly (số, chữ...)
      math_blocks: blockStyle(C.operators),
      text_blocks: blockStyle(C.operators),
      logic_blocks: blockStyle(C.operators),
      loop_blocks: blockStyle(C.control),
    },
    categoryStyles: {
      events_category: { colour: C.events },
      motion_category: { colour: C.motion },
      sensors_category: { colour: C.sensors },
      pen_category: { colour: C.pen },
      gripper_category: { colour: C.gripper },
      looks_category: { colour: C.looks },
      sound_category: { colour: C.sound },
      control_category: { colour: C.control },
      operator_category: { colour: C.operators },
      variable_category: { colour: C.variables },
      list_category: { colour: C.lists },
      procedure_category: { colour: C.functions },
      comment_category: { colour: C.comments || '#6B7280' },
    },
  };
}

// phông chữ của khối giống Scratch / VEXcode GO
const fontStyle = { family: '"Helvetica Neue", Helvetica, Arial, sans-serif', weight: '500', size: 12 };

const COMPONENTS = {
  light: {
    workspaceBackgroundColour: '#F9F9F9',
    toolboxBackgroundColour: '#FFFFFF',
    toolboxForegroundColour: '#575E75',
    flyoutBackgroundColour: '#F9F9F9',
    flyoutForegroundColour: '#575E75',
    flyoutOpacity: 1,
    scrollbarColour: '#CECDCE',
    scrollbarOpacity: 0.8,
    insertionMarkerColour: '#000000',
    insertionMarkerOpacity: 0.2,
    cursorColour: '#4C97FF',
  },
  dark: {
    workspaceBackgroundColour: '#161820',
    toolboxBackgroundColour: '#1B1D26',
    toolboxForegroundColour: '#ECEEF3',
    flyoutBackgroundColour: '#232631',
    flyoutForegroundColour: '#ECEEF3',
    flyoutOpacity: 0.97,
    scrollbarColour: '#3D4252',
    scrollbarOpacity: 0.8,
    insertionMarkerColour: '#FFFFFF',
    insertionMarkerOpacity: 0.3,
    cursorColour: '#6EE7B7',
  },
};

const themes = {};
const SCHEME_COLORS = { standard: CATEGORY_COLORS, cb: CATEGORY_COLORS_CB, pastel: CATEGORY_COLORS_PASTEL, contrast: CATEGORY_COLORS_CONTRAST };
// bộ màu của khối: true/false (bản cũ: bảng màu dễ phân biệt) hoặc { scheme: 'standard' | 'pastel' | 'contrast' | 'cb' }
export function schemeOf(look) {
  if (look && typeof look === 'object') return SCHEME_COLORS[look.scheme] ? look.scheme : 'standard';
  return look ? 'cb' : 'standard';
}
// mode: 'light' | 'dark'; look: bộ màu khối (xem schemeOf)
export function getBlockTheme(mode, look) {
  const m = mode === 'dark' ? 'dark' : 'light';
  const scheme = schemeOf(look);
  const key = m + (scheme === 'standard' ? '' : '-' + scheme);
  if (!themes[key]) {
    edgeMode = EDGE[scheme];
    const st = stylesFor(SCHEME_COLORS[scheme]);
    edgeMode = null;
    themes[key] = Blockly.Theme.defineTheme('rb-' + key, {
      name: 'rb-' + key,
      base: Blockly.Themes.Classic,
      blockStyles: st.blockStyles,
      categoryStyles: st.categoryStyles,
      fontStyle,
      componentStyles: COMPONENTS[m],
    });
  }
  return themes[key];
}

export function categoryColors(cb) { return cb ? CATEGORY_COLORS_CB : CATEGORY_COLORS; }
