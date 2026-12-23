// Định nghĩa khối lệnh (JSON) và hộp công cụ.
import { iconDataUri } from '../icons.js';
import { GO_BLOCK_DEFS, GO_CATEGORIES } from './goBlocks.js';

const img = (name) => ({ type: 'field_image', src: iconDataUri(name, '#ffffff'), width: 18, height: 18, alt: '' });
const num = (name) => ({ type: 'input_value', name, check: 'Number' });
const any = (name) => ({ type: 'input_value', name });
const bool = (name) => ({ type: 'input_value', name, check: 'Boolean' });
const stmtInput = (name) => ({ type: 'input_statement', name });
const varField = (name, def) => ({ type: 'field_variable', name, variable: def });

const COLOR_LIST = ['black', 'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'brown', 'gray', 'white'];
const COLOR_OPTIONS = COLOR_LIST.map((c) => [`%{BKY_RB_COLOR_${c.toUpperCase()}}`, c]);
const OBJECT_COLOR_OPTIONS = [...COLOR_LIST.filter((c) => !['black', 'white', 'gray', 'brown', 'cyan', 'pink'].includes(c))
  .map((c) => [`%{BKY_RB_COLOR_${c.toUpperCase()}}`, c]), ['%{BKY_RB_COLOR_NONE}', 'none']];

function stmt(type, msgKey, style, args = [], extra = {}) {
  return Object.assign({
    type,
    message0: `%1 %{BKY_${msgKey}}`,
    args0: args,
    previousStatement: null,
    nextStatement: null,
    style,
    tooltip: `%{BKY_${msgKey}_TIP}`,
    inputsInline: true,
  }, extra);
}

function value(type, msgKey, style, output, args = [], extra = {}) {
  return Object.assign({
    type,
    message0: `%{BKY_${msgKey}}`,
    args0: args,
    output,
    style,
    tooltip: `%{BKY_${msgKey}_TIP}`,
    inputsInline: true,
  }, extra);
}

function cBlock(type, msgKey, args, extra = {}) {
  return Object.assign({
    type,
    message0: `%{BKY_${msgKey}}`,
    args0: args,
    message1: '%1',
    args1: [stmtInput('DO')],
    previousStatement: null,
    nextStatement: null,
    style: 'control_blocks',
    tooltip: `%{BKY_${msgKey}_TIP}`,
    inputsInline: true,
  }, extra);
}

const LEGACY_BLOCK_DEFS = [
  {
    type: 'rb_start',
    message0: '%{BKY_RB_START}',
    args0: [],
    nextStatement: null,
    style: 'event_blocks',
    tooltip: '%{BKY_RB_START_TIP}',
  },
  // ---- Di chuyển
  stmt('rb_forward', 'RB_FORWARD', 'motion_blocks', [img('arrowUp'), num('CM')]),
  stmt('rb_backward', 'RB_BACKWARD', 'motion_blocks', [img('arrowDown'), num('CM')]),
  stmt('rb_turn_right', 'RB_TURN_RIGHT', 'motion_blocks', [img('rotateCw'), num('DEG')]),
  stmt('rb_turn_left', 'RB_TURN_LEFT', 'motion_blocks', [img('rotateCcw'), num('DEG')]),
  stmt('rb_turn_to', 'RB_TURN_TO', 'motion_blocks', [img('compass'), num('HEADING')]),
  stmt('rb_follow_line', 'RB_FOLLOW_LINE', 'motion_blocks', [img('line'), { type: 'field_dropdown', name: 'COLOR', options: [['%{BKY_RB_COLOR_BLACK}', 'black'], ['%{BKY_RB_COLOR_WHITE}', 'white']] }, num('CM')]),
  stmt('rb_drive', 'RB_DRIVE', 'motion_blocks', [img('gauge'), num('SPEED')]),
  stmt('rb_stop', 'RB_STOP', 'motion_blocks', [img('stop')]),
  stmt('rb_set_speed', 'RB_SET_SPEED', 'motion_blocks', [img('gauge'), num('SPEED')]),
  // ---- Cảm biến
  value('rb_distance', 'RB_DISTANCE', 'sensor_blocks', 'Number'),
  value('rb_floor_color', 'RB_FLOOR_COLOR', 'sensor_blocks', 'String'),
  value('rb_color_is', 'RB_COLOR_IS', 'sensor_blocks', 'Boolean', [{ type: 'field_dropdown', name: 'COLOR', options: COLOR_OPTIONS }]),
  value('rb_junction_is', 'RB_JUNCTION_IS', 'sensor_blocks', 'Boolean', [
    { type: 'field_dropdown', name: 'KIND', options: [['%{BKY_RB_JUNCTION_T}', 't'], ['%{BKY_RB_JUNCTION_LEFT}', 'left'], ['%{BKY_RB_JUNCTION_RIGHT}', 'right']] },
    { type: 'field_dropdown', name: 'COLOR', options: [['%{BKY_RB_COLOR_BLACK}', 'black'], ['%{BKY_RB_COLOR_WHITE}', 'white']] },
  ]),
  value('rb_brightness', 'RB_BRIGHTNESS', 'sensor_blocks', 'Number'),
  value('rb_bumped', 'RB_BUMPED', 'sensor_blocks', 'Boolean'),
  value('rb_heading', 'RB_HEADING', 'sensor_blocks', 'Number'),
  value('rb_pos_x', 'RB_POS_X', 'sensor_blocks', 'Number'),
  value('rb_pos_y', 'RB_POS_Y', 'sensor_blocks', 'Number'),
  value('rb_object_color', 'RB_OBJECT_COLOR', 'sensor_blocks', 'String'),
  value('rb_object_color_is', 'RB_OBJECT_COLOR_IS', 'sensor_blocks', 'Boolean', [{ type: 'field_dropdown', name: 'COLOR', options: OBJECT_COLOR_OPTIONS }]),
  // ---- Bút vẽ
  stmt('rb_pen_down', 'RB_PEN_DOWN', 'pen_blocks', [img('pen')]),
  stmt('rb_pen_up', 'RB_PEN_UP', 'pen_blocks', [img('penUp')]),
  stmt('rb_pen_color', 'RB_PEN_COLOR', 'pen_blocks', [img('palette'), { type: 'field_dropdown', name: 'COLOR', options: COLOR_OPTIONS }]),
  stmt('rb_pen_width', 'RB_PEN_WIDTH', 'pen_blocks', [img('lineWidth'), num('WIDTH')]),
  stmt('rb_clear_drawing', 'RB_CLEAR_DRAWING', 'pen_blocks', [img('eraser')]),
  // ---- Tay gắp
  stmt('rb_arm_down', 'RB_ARM_DOWN', 'gripper_blocks', [img('arrowDown')]),
  stmt('rb_arm_up', 'RB_ARM_UP', 'gripper_blocks', [img('arrowUp')]),
  stmt('rb_grab', 'RB_GRAB', 'gripper_blocks', [img('grip')]),
  stmt('rb_release', 'RB_RELEASE', 'gripper_blocks', [img('gripOpen')]),
  value('rb_holding', 'RB_HOLDING', 'gripper_blocks', 'Boolean'),
  // ---- Hiển thị & Âm thanh
  stmt('rb_say', 'RB_SAY', 'looks_blocks', [img('bubble'), any('TEXT')]),
  stmt('rb_led', 'RB_LED', 'looks_blocks', [img('bulb'), {
    type: 'field_dropdown', name: 'COLOR',
    options: [...COLOR_OPTIONS.filter(([, v]) => !['black', 'brown', 'gray'].includes(v)), ['%{BKY_RB_COLOR_OFF}', 'off']],
  }]),
  stmt('rb_beep', 'RB_BEEP', 'looks_blocks', [img('sound')]),
  stmt('rb_print', 'RB_PRINT', 'looks_blocks', [img('terminal'), any('VALUE')]),
  // ---- Điều khiển
  {
    type: 'rb_repeat',
    message0: '%{BKY_GO_REPEAT}',
    args0: [num('TIMES')],
    message1: '%1',
    args1: [stmtInput('DO')],
    previousStatement: null,
    nextStatement: null,
    style: 'control_blocks',
    tooltip: '%{BKY_RB_REPEAT_TIP}',
    inputsInline: true,
  },
  {
    type: 'rb_forever',
    message0: '%{BKY_RB_FOREVER}',
    args0: [],
    message1: '%1',
    args1: [stmtInput('DO')],
    previousStatement: null,
    style: 'control_blocks',
    tooltip: '%{BKY_RB_FOREVER_TIP}',
  },
  Object.assign(stmt('rb_wait', 'RB_WAIT', 'control_blocks', [num('SECS')]), { message0: '%{BKY_GO_WAIT}' }),
  cBlock('rb_if', 'RB_IF', [bool('COND')]),
  {
    type: 'rb_if_else',
    message0: '%{BKY_RB_IF}',
    args0: [bool('COND')],
    message1: '%1',
    args1: [stmtInput('DO')],
    message2: '%{BKY_RB_ELSE}',
    message3: '%1',
    args3: [stmtInput('ELSE')],
    previousStatement: null,
    nextStatement: null,
    style: 'control_blocks',
    tooltip: '%{BKY_RB_IF_ELSE_TIP}',
    inputsInline: true,
  },
  cBlock('rb_repeat_until', 'RB_REPEAT_UNTIL', [bool('COND')]),
  cBlock('rb_while', 'RB_WHILE', [bool('COND')]),
  Object.assign(stmt('rb_wait_until', 'RB_WAIT_UNTIL', 'control_blocks', [bool('COND')]), { message0: '%{BKY_GO_WAIT_UNTIL}' }),
  cBlock('rb_for_range', 'RB_FOR_RANGE', [varField('VAR', 'i'), num('FROM'), num('TO')]),
  {
    type: 'rb_break',
    message0: '%{BKY_RB_BREAK}',
    previousStatement: null,
    style: 'control_blocks',
    tooltip: '%{BKY_RB_BREAK_TIP}',
  },
  // ---- Toán tử
  {
    type: 'rb_arith',
    message0: '%1 %2 %3',
    args0: [
      { type: 'input_value', name: 'A', check: 'Number' },
      { type: 'field_dropdown', name: 'OP', options: [['+', 'ADD'], ['−', 'SUB'], ['×', 'MUL'], ['÷', 'DIV']] },
      { type: 'input_value', name: 'B', check: 'Number' },
    ],
    inputsInline: true,
    output: 'Number',
    style: 'operator_blocks',
    tooltip: '%{BKY_RB_ARITH_TIP}',
  },
  value('rb_random', 'RB_RANDOM', 'operator_blocks', 'Number', [num('FROM'), num('TO')]),
  {
    type: 'rb_compare',
    message0: '%1 %2 %3',
    args0: [any('A'), { type: 'field_dropdown', name: 'OP', options: [['=', 'EQ'], ['≠', 'NEQ'], ['<', 'LT'], ['≤', 'LTE'], ['>', 'GT'], ['≥', 'GTE']] }, any('B')],
    inputsInline: true,
    output: 'Boolean',
    style: 'operator_blocks',
    tooltip: '%{BKY_RB_COMPARE_TIP}',
  },
  {
    type: 'rb_logic',
    message0: '%1 %2 %3',
    args0: [bool('A'), { type: 'field_dropdown', name: 'OP', options: [['%{BKY_RB_AND}', 'AND'], ['%{BKY_RB_OR}', 'OR']] }, bool('B')],
    inputsInline: true,
    output: 'Boolean',
    style: 'operator_blocks',
    tooltip: '%{BKY_RB_LOGIC_TIP}',
  },
  value('rb_not', 'RB_NOT', 'operator_blocks', 'Boolean', [bool('A')]),
  value('rb_bool', 'RB_BOOL', 'operator_blocks', 'Boolean', [{ type: 'field_dropdown', name: 'VALUE', options: [['%{BKY_RB_TRUE}', 'TRUE'], ['%{BKY_RB_FALSE}', 'FALSE']] }]),
  value('rb_mod', 'RB_MOD', 'operator_blocks', 'Number', [num('A'), num('B')]),
  value('rb_math_fn', 'RB_MATH_FN', 'operator_blocks', 'Number', [
    { type: 'field_dropdown', name: 'FN', options: [['%{BKY_RB_FN_ROUND}', 'ROUND'], ['%{BKY_RB_FN_ABS}', 'ABS'], ['%{BKY_RB_FN_SQRT}', 'SQRT'], ['%{BKY_RB_FN_FLOOR}', 'FLOOR'], ['%{BKY_RB_FN_CEIL}', 'CEIL']] },
    num('A'),
  ]),
  value('rb_join', 'RB_JOIN', 'operator_blocks', 'String', [any('A'), any('B')]),
  // ---- Danh sách
  stmt('rb_list_new', 'RB_LIST_NEW', 'list_blocks', [img('list'), varField('LIST', '%{BKY_RB_LIST_DEFAULT}')]),
  stmt('rb_list_append', 'RB_LIST_APPEND', 'list_blocks', [img('list'), any('ITEM'), varField('LIST', '%{BKY_RB_LIST_DEFAULT}')]),
  value('rb_list_get', 'RB_LIST_GET', 'list_blocks', null, [num('INDEX'), varField('LIST', '%{BKY_RB_LIST_DEFAULT}')]),
  stmt('rb_list_set', 'RB_LIST_SET', 'list_blocks', [img('list'), num('INDEX'), varField('LIST', '%{BKY_RB_LIST_DEFAULT}'), any('ITEM')]),
  stmt('rb_list_remove', 'RB_LIST_REMOVE', 'list_blocks', [img('list'), num('INDEX'), varField('LIST', '%{BKY_RB_LIST_DEFAULT}')]),
  value('rb_list_len', 'RB_LIST_LEN', 'list_blocks', 'Number', [varField('LIST', '%{BKY_RB_LIST_DEFAULT}')]),
  value('rb_list_contains', 'RB_LIST_CONTAINS', 'list_blocks', 'Boolean', [varField('LIST', '%{BKY_RB_LIST_DEFAULT}'), any('ITEM')]),
  Object.assign(cBlock('rb_for_each', 'RB_FOR_EACH', [varField('VAR', '%{BKY_RB_ITEM_DEFAULT}'), varField('LIST', '%{BKY_RB_LIST_DEFAULT}')]), { style: 'list_blocks' }),
];

// khối cũ (trước bản 2.21) vẫn đăng ký để mở được dự án / bài làm cũ; bảng lệnh chỉ có khối VEXcode GO
export const BLOCK_DEFS = [...LEGACY_BLOCK_DEFS, ...GO_BLOCK_DEFS];

const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const tx = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });

// Hộp công cụ cũ (trước bản 2.21) — chỉ còn dùng để tra nhóm khối cũ ("@pen"…) trong bài giáo viên soạn trước đây.
const LEGACY_CATEGORIES = [
  { id: 'events', name: '%{BKY_RB_CAT_EVENTS}', style: 'events_category', icon: 'flag', blocks: [{ type: 'rb_start' }] },
  {
    id: 'motion', name: '%{BKY_RB_CAT_MOTION}', style: 'motion_category', icon: 'arrowUp',
    blocks: [
      { type: 'rb_forward', inputs: { CM: n(50) } },
      { type: 'rb_backward', inputs: { CM: n(50) } },
      { type: 'rb_turn_right', inputs: { DEG: n(90) } },
      { type: 'rb_turn_left', inputs: { DEG: n(90) } },
      { type: 'rb_turn_to', inputs: { HEADING: n(0) } },
      { type: 'rb_follow_line', fields: { COLOR: 'black' }, inputs: { CM: n(100) } },
      { type: 'rb_drive', inputs: { SPEED: n(50) } },
      { type: 'rb_stop' },
      { type: 'rb_set_speed', inputs: { SPEED: n(50) } },
    ],
  },
  {
    id: 'sensors', name: '%{BKY_RB_CAT_SENSORS}', style: 'sensors_category', icon: 'eye',
    blocks: [
      { type: 'rb_distance' }, { type: 'rb_bumped' }, { type: 'rb_floor_color' },
      { type: 'rb_color_is', fields: { COLOR: 'black' } }, { type: 'rb_brightness' },
      { type: 'rb_junction_is', fields: { KIND: 't', COLOR: 'black' } },
      { type: 'rb_object_color' }, { type: 'rb_object_color_is', fields: { COLOR: 'red' } },
      { type: 'rb_heading' }, { type: 'rb_pos_x' }, { type: 'rb_pos_y' },
    ],
  },
  {
    id: 'pen', name: '%{BKY_RB_CAT_PEN}', style: 'pen_category', icon: 'pen',
    blocks: [
      { type: 'rb_pen_down' },
      { type: 'rb_pen_up' },
      { type: 'rb_pen_color', fields: { COLOR: 'red' } },
      { type: 'rb_pen_width', inputs: { WIDTH: n(2) } },
      { type: 'rb_clear_drawing' },
    ],
  },
  {
    id: 'gripper', name: '%{BKY_RB_CAT_GRIPPER}', style: 'gripper_category', icon: 'grip',
    blocks: [{ type: 'rb_arm_down' }, { type: 'rb_grab' }, { type: 'rb_arm_up' }, { type: 'rb_release' }, { type: 'rb_holding' }],
  },
  {
    id: 'looks', name: '%{BKY_RB_CAT_LOOKS}', style: 'looks_category', icon: 'bubble',
    blocks: [
      { type: 'rb_say', inputs: { TEXT: tx('%{BKY_RB_SAY_DEFAULT}') } },
      { type: 'rb_led', fields: { COLOR: 'green' } },
      { type: 'rb_beep' },
      { type: 'rb_print', inputs: { VALUE: tx('%{BKY_RB_SAY_DEFAULT}') } },
    ],
  },
  {
    id: 'control', name: '%{BKY_RB_CAT_CONTROL}', style: 'control_category', icon: 'loop',
    blocks: [
      { type: 'rb_repeat', inputs: { TIMES: n(4) } },
      { type: 'rb_forever' },
      { type: 'rb_wait', inputs: { SECS: n(1) } },
      { type: 'rb_if' },
      { type: 'rb_if_else' },
      { type: 'rb_repeat_until' },
      { type: 'rb_wait_until' },
      { type: 'rb_while' },
      { type: 'rb_for_range', inputs: { FROM: n(1), TO: n(10) } },
      { type: 'rb_break' },
    ],
  },
  {
    id: 'operators', name: '%{BKY_RB_CAT_OPERATORS}', style: 'operator_category', icon: 'calc',
    blocks: [
      { type: 'rb_arith', inputs: { A: n(1), B: n(1) } },
      { type: 'rb_random', inputs: { FROM: n(1), TO: n(10) } },
      { type: 'rb_compare', inputs: { A: n(0), B: n(10) }, fields: { OP: 'LT' } },
      { type: 'rb_logic' },
      { type: 'rb_not' },
      { type: 'rb_bool' },
      { type: 'rb_mod', inputs: { A: n(10), B: n(3) } },
      { type: 'rb_math_fn', inputs: { A: n(2.5) } },
      { type: 'rb_join', inputs: { A: tx('%{BKY_RB_JOIN_A}'), B: n(10) } },
      { type: 'math_number', fields: { NUM: 0 } },
      { type: 'text', fields: { TEXT: '' } },
    ],
  },
  { id: 'variables', name: '%{BKY_RB_CAT_VARIABLES}', style: 'variable_category', icon: 'box', custom: 'VARIABLE' },
  {
    id: 'lists', name: '%{BKY_RB_CAT_LISTS}', style: 'list_category', icon: 'list',
    blocks: [
      { type: 'rb_list_new' },
      { type: 'rb_list_append', inputs: { ITEM: n(5) } },
      { type: 'rb_list_get', inputs: { INDEX: n(0) } },
      { type: 'rb_list_set', inputs: { INDEX: n(0), ITEM: n(1) } },
      { type: 'rb_list_remove', inputs: { INDEX: n(0) } },
      { type: 'rb_list_len' },
      { type: 'rb_list_contains', inputs: { ITEM: n(5) } },
      { type: 'rb_for_each' },
      { type: 'lists_create_with', extraState: { itemCount: 3 }, inputs: { ADD0: n(10), ADD1: n(20), ADD2: n(30) } },
    ],
  },
  { id: 'functions', name: '%{BKY_RB_CAT_FUNCTIONS}', style: 'procedure_category', icon: 'puzzle', custom: 'PROCEDURE' },
];

// Hộp công cụ: đúng các nhóm khối của VEXcode GO. custom: danh mục động của Blockly (biến, khối của tôi).
export const TOOLBOX_CATEGORIES = GO_CATEGORIES;

// Danh sách loại khối của từng nhóm (để bài học giới hạn khối): nhóm cũ + nhóm VEXcode GO (trùng tên thì lấy nhóm mới)
export const BLOCK_TYPES_BY_CATEGORY = Object.fromEntries([...LEGACY_CATEGORIES, ...GO_CATEGORIES].map((c) => [c.id, (c.blocks || []).map((b) => b.type)]));

export function buildToolbox(allowed, texts) {
  const allow = allowed ? new Set(allowed) : null;
  const fill = (s) => s.replace('%{BKY_RB_SAY_DEFAULT}', texts.say).replace('%{BKY_RB_JOIN_A}', texts.join).replace('%{BKY_GO_ASK_DEFAULT}', texts.ask || '');
  return {
    kind: 'categoryToolbox',
    contents: TOOLBOX_CATEGORIES.map((cat) => {
      if (cat.custom) {
        if (allow && !allow.has(cat.id)) return null;
        return { kind: 'category', name: cat.name, categorystyle: cat.style, toolboxitemid: cat.id, custom: cat.custom };
      }
      const blocks = cat.blocks.filter((b) => !allow || allow.has(b.type)).map((b) => {
        const def = { kind: 'block', type: b.type };
        if (b.fields) def.fields = b.fields;
        if (b.extraState) def.extraState = b.extraState;
        if (b.inputs) def.inputs = JSON.parse(fill(JSON.stringify(b.inputs)));
        return def;
      });
      if (!blocks.length) return null;
      return { kind: 'category', name: cat.name, categorystyle: cat.style, toolboxitemid: cat.id, contents: blocks };
    }).filter(Boolean),
  };
}

export const DEFAULT_WORKSPACE = {
  blocks: {
    languageVersion: 0,
    blocks: [{ type: 'rb_start', id: 'start', x: 40, y: 40, deletable: true }],
  },
};
