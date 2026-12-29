// Bộ khối lệnh của Level 1 theo đúng VEXcode GO (bản 2.21) — robot "Super Code Base 2.0": Drivetrain, Magnet, Looks (LED
// Bumper), Sensing (Eye Sensor, LED Bumper, Inertial, Timer), Console, Events, Control, Operators, Variables (số, đúng/sai,
// danh sách, danh sách 2 chiều), My Blocks, Comments. Không thêm khối tự chế; quãng đường dùng cm (theo yêu cầu trung tâm)
// thay cho mm. Khối cũ (rb_forward, bút vẽ, tay gắp…) vẫn được đăng ký để mở dự án cũ, nhưng không còn trong bảng lệnh.
import * as BlocklyNS from 'blockly/core';
import { ICON_NAMES } from '../../engine/robotScreen.js';

const Blockly = BlocklyNS.Names ? BlocklyNS : Reflect.get(BlocklyNS, 'default');

const num = (name) => ({ type: 'input_value', name, check: 'Number' });
const any = (name) => ({ type: 'input_value', name });
const bool = (name) => ({ type: 'input_value', name, check: 'Boolean' });
const dd = (name, keys) => ({ type: 'field_dropdown', name, options: keys.map(([k, v]) => [`%{BKY_${k}}`, v]) });
const DIR_DRIVE = [['GO_FORWARD', 'forward'], ['GO_REVERSE', 'reverse']];
const DIR_TURN = [['GO_RIGHT', 'right'], ['GO_LEFT', 'left']];
const UNITS = [['GO_CM', 'cm'], ['GO_INCHES', 'inches']];

function stmt(type, key, style, args = [], extra = {}) {
  return Object.assign({ type, message0: `%{BKY_${key}}`, args0: args, previousStatement: null, nextStatement: null, style, tooltip: `%{BKY_${key}_TIP}`, inputsInline: true }, extra);
}
function reporter(type, key, style, output, args = [], extra = {}) {
  return Object.assign({ type, message0: `%{BKY_${key}}`, args0: args, output, style, tooltip: `%{BKY_${key}_TIP}`, inputsInline: true }, extra);
}
function hat(type, key, args = []) {
  return { type, message0: `%{BKY_${key}}`, args0: args, nextStatement: null, style: 'event_blocks', tooltip: `%{BKY_${key}_TIP}`, inputsInline: true };
}

// ô chọn tên tin nhắn (sự kiện): các tên đang dùng trong khu lập trình + "tin mới…"
export function messageMenu() {
  const M = Blockly.Msg;
  const names = new Set(['message1']);
  let ws = null;
  try { ws = this && this.getSourceBlock && this.getSourceBlock() ? this.getSourceBlock().workspace : null; } catch (_) { ws = null; }
  const main = ws && ws.isFlyout && ws.targetWorkspace ? ws.targetWorkspace : ws;
  if (main) for (const b of main.getAllBlocks(false)) if (b.getField && b.getField('MSG')) names.add(b.getFieldValue('MSG'));
  let cur = null;
  try { cur = this && this.getValue ? this.getValue() : null; } catch (_) { cur = null; }
  if (cur && cur !== '__new__') names.add(cur);
  return [...names].filter(Boolean).sort().map((n) => [n, n]).concat([[M.GO_NEW_MESSAGE || 'new message…', '__new__']]);
}
// ô tên tin: như ô chọn nhưng nhận cả tên chưa có trong danh sách (khi nạp chương trình đã lưu, trước khi các khối khác có mặt)
class FieldGoMessage extends Blockly.FieldDropdown {
  static fromJson(o) { return new FieldGoMessage(messageMenu, undefined, o); }
  doClassValidation_(v) { return typeof v === 'string' && v.trim() ? v : null; }
}
let msgFieldReady = false;
function registerMessageField() {
  if (msgFieldReady) return;
  msgFieldReady = true;
  Blockly.fieldRegistry.register('field_go_message', FieldGoMessage);
}
const msgField = () => ({ type: 'field_go_message', name: 'MSG' });

export const GO_BLOCK_DEFS = [
  // ---- Drivetrain
  stmt('go_drive', 'GO_DRIVE', 'motion_blocks', [dd('DIR', DIR_DRIVE)]),
  stmt('go_drive_for', 'GO_DRIVE_FOR', 'motion_blocks', [dd('DIR', DIR_DRIVE), num('DIST'), dd('UNIT', UNITS)], { mutator: 'go_nowait' }),
  stmt('go_drive_until', 'GO_DRIVE_UNTIL', 'motion_blocks', [dd('DIR', DIR_DRIVE), dd('UNTIL', [['GO_UNTIL_OBJECT', 'object'], ['GO_UNTIL_CRASH', 'crash']])], { mutator: 'go_nowait' }),
  stmt('go_turn', 'GO_TURN', 'motion_blocks', [dd('DIR', DIR_TURN)]),
  stmt('go_turn_for', 'GO_TURN_FOR', 'motion_blocks', [dd('DIR', DIR_TURN), num('DEG')], { mutator: 'go_nowait' }),
  stmt('go_turn_to_heading', 'GO_TURN_TO_HEADING', 'motion_blocks', [num('DEG')], { mutator: 'go_nowait' }),
  stmt('go_turn_to_rotation', 'GO_TURN_TO_ROTATION', 'motion_blocks', [num('DEG')], { mutator: 'go_nowait' }),
  stmt('go_stop_driving', 'GO_STOP_DRIVING', 'motion_blocks'),
  stmt('go_set_drive_velocity', 'GO_SET_DRIVE_VELOCITY', 'motion_blocks', [num('PCT')]),
  stmt('go_set_turn_velocity', 'GO_SET_TURN_VELOCITY', 'motion_blocks', [num('PCT')]),
  stmt('go_set_drive_stopping', 'GO_SET_DRIVE_STOPPING', 'motion_blocks', [dd('MODE', [['GO_BRAKE', 'brake'], ['GO_COAST', 'coast'], ['GO_HOLD', 'hold']])]),
  stmt('go_set_drive_timeout', 'GO_SET_DRIVE_TIMEOUT', 'motion_blocks', [num('SECS')]),
  stmt('go_set_drive_heading', 'GO_SET_DRIVE_HEADING', 'motion_blocks', [num('DEG')]),
  stmt('go_set_drive_rotation', 'GO_SET_DRIVE_ROTATION', 'motion_blocks', [num('DEG')]),
  reporter('go_drive_is_done', 'GO_DRIVE_IS_DONE', 'motion_blocks', 'Boolean'),
  reporter('go_drive_heading', 'GO_DRIVE_HEADING', 'motion_blocks', 'Number'),
  reporter('go_drive_rotation', 'GO_DRIVE_ROTATION', 'motion_blocks', 'Number'),
  reporter('go_drive_velocity', 'GO_DRIVE_VELOCITY', 'motion_blocks', 'Number'),
  // ---- Magnet
  stmt('go_energize', 'GO_ENERGIZE', 'gripper_blocks', [dd('DEV', [['GO_MAGNET', 'magnet']]), dd('MODE', [['GO_BOOST', 'boost'], ['GO_DROP', 'drop']])]),
  // ---- Looks (LED Bumper)
  stmt('go_set_bumper_color', 'GO_SET_BUMPER_COLOR', 'looks_blocks', [dd('DEV', [['GO_BUMPER', 'bumper']]), dd('COLOR', [['GO_RED', 'red'], ['GO_GREEN', 'green'], ['GO_OFF', 'off']])]),
  stmt('go_set_bumper_brightness', 'GO_SET_BUMPER_BRIGHTNESS', 'looks_blocks', [dd('DEV', [['GO_BUMPER', 'bumper']]), num('PCT')]),
  // màn hình bộ não (như VEX IQ thế hệ 2): chữ theo dòng / cột, vẽ điểm / đoạn thẳng / hình chữ nhật / hình tròn
  stmt('go_screen_set_cursor', 'GO_SCREEN_SET_CURSOR', 'looks_blocks', [num('ROW'), num('COL')]),
  stmt('go_screen_clear_row', 'GO_SCREEN_CLEAR_ROW', 'looks_blocks', [num('ROW')]),
  stmt('go_screen_clear', 'GO_SCREEN_CLEAR', 'looks_blocks'),
  stmt('go_screen_set_font', 'GO_SCREEN_SET_FONT', 'looks_blocks', [dd('SIZE', [['GO_FONT_SMALL', 'small'], ['GO_FONT_MEDIUM', 'medium'], ['GO_FONT_LARGE', 'large']])]),
  stmt('go_screen_pen_color', 'GO_SCREEN_PEN_COLOR', 'looks_blocks', [dd('COLOR', ['red', 'green', 'blue', 'black', 'white', 'yellow', 'orange', 'purple', 'cyan'].map((c) => [`GO_C_${c.toUpperCase()}`, c]))]),
  stmt('go_screen_fill_color', 'GO_SCREEN_FILL_COLOR', 'looks_blocks', [dd('COLOR', [['GO_C_NONE', 'none'], ...['red', 'green', 'blue', 'black', 'white', 'yellow', 'orange', 'purple', 'cyan'].map((c) => [`GO_C_${c.toUpperCase()}`, c])])]),
  stmt('go_screen_pen_width', 'GO_SCREEN_PEN_WIDTH', 'looks_blocks', [num('W')]),
  stmt('go_screen_pixel', 'GO_SCREEN_PIXEL', 'looks_blocks', [num('X'), num('Y')]),
  stmt('go_screen_line', 'GO_SCREEN_LINE', 'looks_blocks', [num('X1'), num('Y1'), num('X2'), num('Y2')]),
  stmt('go_screen_rect', 'GO_SCREEN_RECT', 'looks_blocks', [num('X'), num('Y'), num('W'), num('H')]),
  stmt('go_screen_circle', 'GO_SCREEN_CIRCLE', 'looks_blocks', [num('X'), num('Y'), num('R')]),
  // ---- Sensing: Eye
  stmt('go_set_eye_light', 'GO_SET_EYE_LIGHT', 'sensor_blocks', [dd('STATE', [['GO_ON', 'on'], ['GO_OFF', 'off']])]),
  stmt('go_set_eye_range', 'GO_SET_EYE_RANGE', 'sensor_blocks', [dd('RANGE', [['GO_FAR', 'far'], ['GO_NEAR', 'near']])]),
  stmt('go_set_eye_power', 'GO_SET_EYE_POWER', 'sensor_blocks', [num('PCT')]),
  reporter('go_eye_found_object', 'GO_EYE_FOUND_OBJECT', 'sensor_blocks', 'Boolean'),
  reporter('go_eye_detects', 'GO_EYE_DETECTS', 'sensor_blocks', 'Boolean', [dd('COLOR', [['GO_RED', 'red'], ['GO_GREEN', 'green'], ['GO_BLUE', 'blue'], ['GO_NONE', 'none']])]),
  reporter('go_eye_brightness', 'GO_EYE_BRIGHTNESS', 'sensor_blocks', 'Number'),
  reporter('go_eye_hue', 'GO_EYE_HUE', 'sensor_blocks', 'Number'),
  // ---- Sensing: LED Bumper, Inertial, Timer
  reporter('go_bumper_pressed', 'GO_BUMPER_PRESSED', 'sensor_blocks', 'Boolean', [dd('DEV', [['GO_BUMPER', 'bumper']])]),
  stmt('go_calibrate_gyro', 'GO_CALIBRATE_GYRO', 'sensor_blocks'),
  stmt('go_set_heading', 'GO_SET_HEADING', 'sensor_blocks', [num('DEG')]),
  stmt('go_set_rotation', 'GO_SET_ROTATION', 'sensor_blocks', [num('DEG')]),
  reporter('go_heading', 'GO_HEADING', 'sensor_blocks', 'Number'),
  reporter('go_rotation', 'GO_ROTATION', 'sensor_blocks', 'Number'),
  reporter('go_detected_crash', 'GO_DETECTED_CRASH', 'sensor_blocks', 'Boolean'),
  reporter('go_acceleration', 'GO_ACCELERATION', 'sensor_blocks', 'Number', [dd('AXIS', [['GO_AXIS_X', 'x'], ['GO_AXIS_Y', 'y'], ['GO_AXIS_Z', 'z']])]),
  stmt('go_reset_timer', 'GO_RESET_TIMER', 'sensor_blocks'),
  reporter('go_timer', 'GO_TIMER', 'sensor_blocks', 'Number'),
  // ---- Console
  stmt('go_print', 'GO_PRINT', 'pen_blocks', [any('VALUE')], { mutator: 'go_nextrow' }),
  stmt('go_set_print_precision', 'GO_SET_PRINT_PRECISION', 'pen_blocks', [dd('PREC', [['GO_PREC_1', '1'], ['GO_PREC_01', '0.1'], ['GO_PREC_001', '0.01'], ['GO_PREC_0001', '0.001'], ['GO_PREC_ALL', 'all']])]),
  stmt('go_clear_all_rows', 'GO_CLEAR_ALL_ROWS', 'pen_blocks'),
  stmt('go_next_row', 'GO_NEXT_ROW', 'pen_blocks'),
  stmt('go_set_font_color', 'GO_SET_FONT_COLOR', 'pen_blocks', [dd('COLOR', ['red', 'green', 'blue', 'black', 'white', 'yellow', 'orange', 'purple', 'cyan'].map((c) => [`GO_C_${c.toUpperCase()}`, c]))]),
  // màn hình bộ não (thêm cho robot có màn hình như VEX IQ thế hệ 2)
  stmt('go_show_image', 'GO_SHOW_IMAGE', 'looks_blocks', [dd('IMAGE', ICON_NAMES.map((n) => [`GO_IMG_${n.toUpperCase()}`, n]))]),
  stmt('go_ask', 'GO_ASK', 'pen_blocks', [any('TEXT')]),
  reporter('go_answer', 'GO_ANSWER', 'pen_blocks', 'String'),
  // ---- Events
  hat('go_when_receive', 'GO_WHEN_RECEIVE', [msgField()]),
  stmt('go_broadcast', 'GO_BROADCAST', 'event_blocks', [msgField()]),
  stmt('go_broadcast_wait', 'GO_BROADCAST_WAIT', 'event_blocks', [msgField()]),
  hat('go_when_timer', 'GO_WHEN_TIMER', [num('SECS')]),
  // ---- Control (các khối giống VEXcode GO mà bản cũ chưa có)
  {
    type: 'go_if_elseif', message0: '%{BKY_RB_IF}', args0: [bool('IF0')], message1: '%1', args1: [{ type: 'input_statement', name: 'DO0' }],
    previousStatement: null, nextStatement: null, style: 'control_blocks', tooltip: '%{BKY_GO_IF_ELSEIF_TIP}', inputsInline: true, mutator: 'go_elseif_mutator',
  },
  stmt('go_stop_project', 'GO_STOP_PROJECT', 'control_blocks'),
  // ---- Operators
  {
    type: 'go_compare', message0: '%1 %2 %3', args0: [any('A'), { type: 'field_dropdown', name: 'OP', options: [['=', 'EQ'], ['<', 'LT'], ['≤', 'LTE'], ['>', 'GT'], ['≥', 'GTE']] }, any('B')],
    inputsInline: true, output: 'Boolean', style: 'operator_blocks', tooltip: '%{BKY_RB_COMPARE_TIP}',
  },
  {
    type: 'go_range', message0: '%1 %2 %3 %4 %5',
    args0: [num('A'), { type: 'field_dropdown', name: 'OP1', options: [['<', 'LT'], ['≤', 'LTE'], ['>', 'GT'], ['≥', 'GTE']] }, num('B'), { type: 'field_dropdown', name: 'OP2', options: [['<', 'LT'], ['≤', 'LTE'], ['>', 'GT'], ['≥', 'GTE']] }, num('C')],
    inputsInline: true, output: 'Boolean', style: 'operator_blocks', tooltip: '%{BKY_GO_RANGE_TIP}',
  },
  reporter('go_round', 'GO_ROUND', 'operator_blocks', 'Number', [num('A'), num('PLACES')]),
  reporter('go_math_fn', 'GO_MATH_FN', 'operator_blocks', 'Number', [
    { type: 'field_dropdown', name: 'FN', options: ['abs', 'floor', 'ceiling', 'sqrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'e^', '10^', 'negative'].map((f) => [`%{BKY_GO_FN_${f.replace('^', 'POW').toUpperCase()}}`, f]) },
    num('A'),
  ]),
  reporter('go_remainder', 'GO_REMAINDER', 'operator_blocks', 'Number', [num('A'), num('B')]),
  reporter('go_letter', 'GO_LETTER', 'operator_blocks', 'String', [num('INDEX'), any('TEXT')]),
  reporter('go_length', 'GO_LENGTH', 'operator_blocks', 'Number', [any('TEXT')]),
  reporter('go_contains', 'GO_CONTAINS', 'operator_blocks', 'Boolean', [any('TEXT'), any('PART')]),
  reporter('go_convert', 'GO_CONVERT', 'operator_blocks', null, [any('VALUE'), dd('TO', [['GO_TO_TEXT', 'text'], ['GO_TO_NUMBER', 'number']])]),
  // ---- Variables: đúng / sai, danh sách, danh sách 2 chiều
  reporter('go_bool_get', 'GO_VAR_GET', 'variable_blocks', 'Boolean', [{ type: 'field_variable', name: 'VAR', variable: 'myBoolean', variableTypes: ['Boolean'], defaultType: 'Boolean' }]),
  stmt('go_bool_set', 'GO_BOOL_SET', 'variable_blocks', [{ type: 'field_variable', name: 'VAR', variable: 'myBoolean', variableTypes: ['Boolean'], defaultType: 'Boolean' }, dd('VALUE', [['GO_TRUE', 'true'], ['GO_FALSE', 'false']])]),
  reporter('go_list_item', 'GO_LIST_ITEM', 'list_blocks', null, [num('INDEX'), { type: 'field_variable', name: 'LIST', variable: 'myList', variableTypes: ['List'], defaultType: 'List' }]),
  stmt('go_list_replace', 'GO_LIST_REPLACE', 'list_blocks', [num('INDEX'), { type: 'field_variable', name: 'LIST', variable: 'myList', variableTypes: ['List'], defaultType: 'List' }, any('VALUE')]),
  stmt('go_list_set', 'GO_LIST_SET', 'list_blocks', [{ type: 'field_variable', name: 'LIST', variable: 'myList', variableTypes: ['List'], defaultType: 'List' }], { mutator: 'go_items_mutator' }),
  reporter('go_list_length', 'GO_LIST_LENGTH', 'list_blocks', 'Number', [{ type: 'field_variable', name: 'LIST', variable: 'myList', variableTypes: ['List'], defaultType: 'List' }]),
  reporter('go_list2_item', 'GO_LIST2_ITEM', 'list_blocks', null, [num('ROW'), num('COL'), { type: 'field_variable', name: 'LIST', variable: 'my2DList', variableTypes: ['2DList'], defaultType: '2DList' }]),
  stmt('go_list2_replace', 'GO_LIST2_REPLACE', 'list_blocks', [num('ROW'), num('COL'), { type: 'field_variable', name: 'LIST', variable: 'my2DList', variableTypes: ['2DList'], defaultType: '2DList' }, any('VALUE')]),
  stmt('go_list2_set', 'GO_LIST2_SET', 'list_blocks', [{ type: 'field_variable', name: 'LIST', variable: 'my2DList', variableTypes: ['2DList'], defaultType: '2DList' }], { mutator: 'go_grid_mutator' }),
  reporter('go_list2_length', 'GO_LIST2_LENGTH', 'list_blocks', 'Number', [{ type: 'field_variable', name: 'LIST', variable: 'my2DList', variableTypes: ['2DList'], defaultType: '2DList' }, dd('WHAT', [['GO_ROWS', 'rows'], ['GO_COLUMNS', 'columns']])]),
  // ---- Comments
  stmt('go_comment', 'GO_COMMENT', 'comment_blocks', [{ type: 'field_input', name: 'TEXT', text: '' }]),
];

export const GO_HAT_TYPES = new Set(['rb_start', 'go_when_receive', 'go_when_timer']);

// ---------------------------------------------------------------- nút mở rộng ▸ / +  − (khối co giãn như VEXcode GO)
const svgUri = (body) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">${body}</svg>`);
const ARROW_R = svgUri('<path d="M5 3l6 5-6 5z" fill="#fff"/>');
const ARROW_L = svgUri('<path d="M11 3l-6 5 6 5z" fill="#fff"/>');
const PLUS = svgUri('<circle cx="8" cy="8" r="7" fill="rgba(255,255,255,.25)"/><path d="M8 4v8M4 8h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>');
const MINUS = svgUri('<circle cx="8" cy="8" r="7" fill="rgba(255,255,255,.25)"/><path d="M4 8h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>');

function changeShape(block, fn) {
  if (!block || block.isInFlyout || (block.workspace && block.workspace.isFlyout)) return;
  const before = JSON.stringify(block.saveExtraState ? block.saveExtraState() : null);
  Blockly.Events.setGroup(true);
  try {
    fn();
    const after = JSON.stringify(block.saveExtraState ? block.saveExtraState() : null);
    if (before !== after) Blockly.Events.fire(new (Blockly.Events.get(Blockly.Events.BLOCK_CHANGE))(block, 'mutation', null, before, after));
  } finally { Blockly.Events.setGroup(false); }
}

// ▸ "và không chờ" (khối đi / rẽ) và ▸ "và xuống dòng" (khối in): bấm mũi tên để mở / thu
function expander(name, labelKey) {
  Blockly.Extensions.registerMutator(name, {
    saveExtraState() { return this.expanded_ ? { expanded: true } : null; },
    loadExtraState(s) { this.setExpanded_(!!(s && s.expanded)); },
    setExpanded_(on) {
      this.expanded_ = !!on;
      if (this.getInput('EXTRA')) this.removeInput('EXTRA');
      if (this.expanded_) {
        this.appendDummyInput('EXTRA').appendField(Blockly.Msg[labelKey] || labelKey);
        if (this.getInput('ARROW')) this.moveInputBefore('EXTRA', 'ARROW');
      }
      const f = this.getField('ARROW_IMG');
      if (f) f.setValue(this.expanded_ ? ARROW_L : ARROW_R);
    },
  }, function init() {
    this.expanded_ = false;
    this.appendDummyInput('ARROW').appendField(new Blockly.FieldImage(ARROW_R, 14, 14, '▸', (field) => {
      const b = field.getSourceBlock();
      changeShape(b, () => b.setExpanded_(!b.expanded_));
    }), 'ARROW_IMG');
  });
}

// nếu … thì / nếu không thì nếu … thì / nếu không thì — dấu + / − thêm bớt nhánh "nếu không thì nếu"
function elseIfMutator() {
  Blockly.Extensions.registerMutator('go_elseif_mutator', {
    saveExtraState() { return { elseIf: this.elseIf_ || 0 }; },
    loadExtraState(s) { this.setElseIf_((s && s.elseIf) || 0); },
    setElseIf_(n) {
      n = Math.max(0, Math.min(10, n | 0));
      // giữ khối đang gắn trong các nhánh
      const saved = {};
      for (let i = 1; i <= (this.elseIf_ || 0); i++) {
        const c = this.getInput('IF' + i) && this.getInput('IF' + i).connection.targetConnection;
        const d = this.getInput('DO' + i) && this.getInput('DO' + i).connection.targetConnection;
        saved[i] = [c, d];
        this.removeInput('IF' + i);
        this.removeInput('DO' + i);
      }
      const elseConn = this.getInput('ELSE') && this.getInput('ELSE').connection.targetConnection;
      if (this.getInput('ELSE_LABEL')) this.removeInput('ELSE_LABEL');
      if (this.getInput('ELSE')) this.removeInput('ELSE');
      this.elseIf_ = n;
      for (let i = 1; i <= n; i++) {
        this.appendValueInput('IF' + i).setCheck('Boolean').appendField(Blockly.Msg.GO_ELSE_IF || 'else if');
        this.appendStatementInput('DO' + i);
        if (saved[i]) { if (saved[i][0]) this.getInput('IF' + i).connection.connect(saved[i][0]); if (saved[i][1]) this.getInput('DO' + i).connection.connect(saved[i][1]); }
      }
      const lbl = this.appendDummyInput('ELSE_LABEL').appendField(Blockly.Msg.RB_ELSE || 'else');
      lbl.appendField(new Blockly.FieldImage(MINUS, 16, 16, '−', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setElseIf_(b.elseIf_ - 1)); }));
      lbl.appendField(new Blockly.FieldImage(PLUS, 16, 16, '+', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setElseIf_(b.elseIf_ + 1)); }));
      this.appendStatementInput('ELSE');
      if (elseConn) this.getInput('ELSE').connection.connect(elseConn);
    },
  }, function init() { this.elseIf_ = 0; this.setElseIf_(1); });
}

// "set [myList] to (0) (0) (0)" — dấu + / − thêm bớt phần tử
function itemsMutator() {
  Blockly.Extensions.registerMutator('go_items_mutator', {
    saveExtraState() { return { items: this.items_ }; },
    loadExtraState(s) { this.setItems_((s && s.items) || 0); },
    setItems_(n) {
      n = Math.max(1, Math.min(30, n | 0));
      for (let i = n; i < (this.items_ || 0); i++) if (this.getInput('ADD' + i)) this.removeInput('ADD' + i);
      if (this.getInput('PM')) this.removeInput('PM');
      for (let i = this.items_ || 0; i < n; i++) {
        if (this.getInput('ADD' + i)) continue;
        const inp = this.appendValueInput('ADD' + i);
        if (!this.isInsertionMarker() && !(this.workspace && this.workspace.isFlyout && false)) {
          const sh = this.workspace.newBlock('math_number');
          sh.setShadow(true);
          sh.setFieldValue(0, 'NUM');
          if (this.rendered && sh.initSvg) { sh.initSvg(); sh.render(); }
          inp.connection.connect(sh.outputConnection);
        }
      }
      this.items_ = n;
      const pm = this.appendDummyInput('PM');
      pm.appendField(new Blockly.FieldImage(MINUS, 16, 16, '−', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setItems_(b.items_ - 1)); }));
      pm.appendField(new Blockly.FieldImage(PLUS, 16, 16, '+', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setItems_(b.items_ + 1)); }));
    },
  }, function init() { this.items_ = 0; this.setItems_(3); });
}

// "set [my2DList] to ([0][0]) ([0][0])" — thêm bớt hàng / cột
function gridMutator() {
  Blockly.Extensions.registerMutator('go_grid_mutator', {
    saveExtraState() { return { rows: this.rows_, cols: this.cols_ }; },
    loadExtraState(s) { this.setGrid_((s && s.rows) || 2, (s && s.cols) || 2); },
    setGrid_(rows, cols) {
      rows = Math.max(1, Math.min(10, rows | 0));
      cols = Math.max(1, Math.min(10, cols | 0));
      const keep = {};
      for (let r = 0; r < (this.rows_ || 0); r++) {
        for (let c = 0; c < (this.cols_ || 0); c++) {
          const inp = this.getInput(`R${r}C${c}`);
          if (inp && inp.connection.targetBlock()) keep[`R${r}C${c}`] = inp.connection.targetBlock().getFieldValue && inp.connection.targetBlock().getFieldValue('NUM');
          if (inp) this.removeInput(`R${r}C${c}`);
        }
        if (this.getInput('ROW' + r)) this.removeInput('ROW' + r);
      }
      if (this.getInput('PM')) this.removeInput('PM');
      this.rows_ = rows; this.cols_ = cols;
      for (let r = 0; r < rows; r++) {
        this.appendDummyInput('ROW' + r).appendField(r === 0 ? '' : ' ');
        for (let c = 0; c < cols; c++) {
          const inp = this.appendValueInput(`R${r}C${c}`);
          if (!this.isInsertionMarker()) {
            const sh = this.workspace.newBlock('math_number');
            sh.setShadow(true);
            sh.setFieldValue(keep[`R${r}C${c}`] !== undefined && keep[`R${r}C${c}`] !== null ? keep[`R${r}C${c}`] : 0, 'NUM');
            if (this.rendered && sh.initSvg) { sh.initSvg(); sh.render(); }
            inp.connection.connect(sh.outputConnection);
          }
        }
      }
      const pm = this.appendDummyInput('PM');
      pm.appendField(Blockly.Msg.GO_ROWS || 'rows');
      pm.appendField(new Blockly.FieldImage(MINUS, 16, 16, '−', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setGrid_(b.rows_ - 1, b.cols_)); }));
      pm.appendField(new Blockly.FieldImage(PLUS, 16, 16, '+', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setGrid_(b.rows_ + 1, b.cols_)); }));
      pm.appendField(Blockly.Msg.GO_COLUMNS || 'columns');
      pm.appendField(new Blockly.FieldImage(MINUS, 16, 16, '−', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setGrid_(b.rows_, b.cols_ - 1)); }));
      pm.appendField(new Blockly.FieldImage(PLUS, 16, 16, '+', (f) => { const b = f.getSourceBlock(); changeShape(b, () => b.setGrid_(b.rows_, b.cols_ + 1)); }));
    },
  }, function init() { this.rows_ = 0; this.cols_ = 0; this.setGrid_(2, 2); this.setInputsInline(true); });
}

let extensionsReady = false;
export function registerGoExtensions() {
  if (extensionsReady) return;
  extensionsReady = true;
  registerMessageField();
  expander('go_nowait', 'GO_AND_DONT_WAIT');
  expander('go_nextrow', 'GO_AND_NEXT_ROW');
  elseIfMutator();
  itemsMutator();
  gridMutator();
  // chọn "tin mới…": hỏi tên rồi đặt vào ô
  Blockly.Extensions.register('go_msg_validator', function () {});
}

// ---------------------------------------------------------------- hộp công cụ (đúng thứ tự nhóm của VEXcode GO)
const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const tx = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });
export const GO_CATEGORIES = [
  {
    id: 'drivetrain', name: '%{BKY_GO_CAT_DRIVETRAIN}', style: 'motion_category', icon: 'arrowUp',
    blocks: [
      { type: 'go_drive', fields: { DIR: 'forward' } },
      { type: 'go_drive_for', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: n(20) } },
      { type: 'go_drive_until', fields: { DIR: 'forward', UNTIL: 'object' } },
      { type: 'go_turn', fields: { DIR: 'right' } },
      { type: 'go_turn_for', fields: { DIR: 'right' }, inputs: { DEG: n(90) } },
      { type: 'go_turn_to_heading', inputs: { DEG: n(90) } },
      { type: 'go_turn_to_rotation', inputs: { DEG: n(90) } },
      { type: 'go_stop_driving' },
      { type: 'go_set_drive_velocity', inputs: { PCT: n(50) } },
      { type: 'go_set_turn_velocity', inputs: { PCT: n(50) } },
      { type: 'go_set_drive_stopping', fields: { MODE: 'brake' } },
      { type: 'go_set_drive_timeout', inputs: { SECS: n(1) } },
      { type: 'go_set_drive_heading', inputs: { DEG: n(0) } },
      { type: 'go_set_drive_rotation', inputs: { DEG: n(0) } },
      { type: 'go_drive_is_done' }, { type: 'go_drive_heading' }, { type: 'go_drive_rotation' }, { type: 'go_drive_velocity' },
    ],
  },
  { id: 'magnet', name: '%{BKY_GO_CAT_MAGNET}', style: 'gripper_category', icon: 'grip', blocks: [{ type: 'go_energize', fields: { MODE: 'boost' } }] },
  {
    id: 'looks', name: '%{BKY_GO_CAT_LOOKS}', style: 'looks_category', icon: 'bulb',
    blocks: [{ type: 'go_set_bumper_color', fields: { COLOR: 'green' } }, { type: 'go_set_bumper_brightness', inputs: { PCT: n(50) } },
      { type: 'go_screen_set_cursor', inputs: { ROW: n(1), COL: n(1) } }, { type: 'go_screen_clear_row', inputs: { ROW: n(1) } }, { type: 'go_screen_clear' },
      { type: 'go_screen_set_font', fields: { SIZE: 'medium' } }, { type: 'go_screen_pen_color', fields: { COLOR: 'yellow' } },
      { type: 'go_screen_fill_color', fields: { COLOR: 'blue' } }, { type: 'go_screen_pen_width', inputs: { W: n(2) } },
      { type: 'go_screen_pixel', inputs: { X: n(80), Y: n(54) } },
      { type: 'go_screen_line', inputs: { X1: n(0), Y1: n(0), X2: n(159), Y2: n(107) } },
      { type: 'go_screen_rect', inputs: { X: n(20), Y: n(20), W: n(60), H: n(40) } },
      { type: 'go_screen_circle', inputs: { X: n(80), Y: n(54), R: n(30) } },
      { type: 'go_show_image', fields: { IMAGE: 'smile' } }],
  },
  {
    id: 'sensing', name: '%{BKY_GO_CAT_SENSING}', style: 'sensors_category', icon: 'eye',
    blocks: [
      { type: 'go_set_eye_light', fields: { STATE: 'on' } }, { type: 'go_set_eye_range', fields: { RANGE: 'far' } },
      { type: 'go_set_eye_power', inputs: { PCT: n(50) } }, { type: 'go_eye_found_object' },
      { type: 'go_eye_detects', fields: { COLOR: 'red' } }, { type: 'go_eye_brightness' }, { type: 'go_eye_hue' },
      { type: 'go_bumper_pressed' },
      { type: 'go_calibrate_gyro' }, { type: 'go_set_heading', inputs: { DEG: n(0) } }, { type: 'go_set_rotation', inputs: { DEG: n(0) } },
      { type: 'go_heading' }, { type: 'go_rotation' }, { type: 'go_detected_crash' }, { type: 'go_acceleration', fields: { AXIS: 'x' } },
      { type: 'go_reset_timer' }, { type: 'go_timer' },
    ],
  },
  {
    id: 'console', name: '%{BKY_GO_CAT_CONSOLE}', style: 'pen_category', icon: 'terminal',
    blocks: [
      { type: 'go_print', inputs: { VALUE: tx('VEXcode') } },
      { type: 'go_set_print_precision', fields: { PREC: '0.1' } },
      { type: 'go_clear_all_rows' }, { type: 'go_next_row' },
      { type: 'go_set_font_color', fields: { COLOR: 'red' } },
      { type: 'go_ask', inputs: { TEXT: tx('%{BKY_GO_ASK_DEFAULT}') } }, { type: 'go_answer' },
    ],
  },
  {
    id: 'events', name: '%{BKY_RB_CAT_EVENTS}', style: 'events_category', icon: 'flag',
    blocks: [{ type: 'rb_start' }, { type: 'go_when_receive' }, { type: 'go_broadcast' }, { type: 'go_broadcast_wait' }, { type: 'go_when_timer', inputs: { SECS: n(1) } }],
  },
  {
    id: 'control', name: '%{BKY_RB_CAT_CONTROL}', style: 'control_category', icon: 'loop',
    blocks: [
      { type: 'rb_wait', inputs: { SECS: n(1) } }, { type: 'rb_wait_until' },
      { type: 'rb_repeat', inputs: { TIMES: n(10) } }, { type: 'rb_forever' }, { type: 'rb_repeat_until' }, { type: 'rb_while' },
      { type: 'rb_if' }, { type: 'rb_if_else' }, { type: 'go_if_elseif' }, { type: 'rb_break' }, { type: 'go_stop_project' },
    ],
  },
  {
    id: 'operators', name: '%{BKY_RB_CAT_OPERATORS}', style: 'operator_category', icon: 'calc',
    blocks: [
      { type: 'rb_arith', fields: { OP: 'ADD' }, inputs: { A: n(0), B: n(0) } },
      { type: 'go_compare', fields: { OP: 'EQ' }, inputs: { A: n(0), B: n(0) } },
      { type: 'rb_logic', fields: { OP: 'AND' } },
      { type: 'rb_not' },
      { type: 'go_range', fields: { OP1: 'LT', OP2: 'LT' }, inputs: { A: n(0), B: n(0), C: n(0) } },
      { type: 'rb_random', inputs: { FROM: n(1), TO: n(10) } },
      { type: 'go_round', inputs: { A: n(0), PLACES: n(0) } },
      { type: 'go_math_fn', fields: { FN: 'abs' }, inputs: { A: n(0) } },
      { type: 'go_remainder', inputs: { A: n(0), B: n(0) } },
      { type: 'rb_join', inputs: { A: tx('apple'), B: tx('banana') } },
      { type: 'go_letter', inputs: { INDEX: n(1), TEXT: tx('apple') } },
      { type: 'go_length', inputs: { TEXT: tx('apple') } },
      { type: 'go_contains', inputs: { TEXT: tx('apple'), PART: tx('a') } },
      { type: 'go_convert', fields: { TO: 'text' }, inputs: { VALUE: n(0) } },
    ],
  },
  { id: 'variables', name: '%{BKY_RB_CAT_VARIABLES}', style: 'variable_category', icon: 'box', custom: 'GO_VARIABLE' },
  { id: 'functions', name: '%{BKY_GO_CAT_MYBLOCKS}', style: 'procedure_category', icon: 'puzzle', custom: 'PROCEDURE' },
  { id: 'comments', name: '%{BKY_GO_CAT_COMMENTS}', style: 'comment_category', icon: 'bubble', blocks: [{ type: 'go_comment' }] },
];

// Khay "Biến" kiểu VEXcode GO: nút tạo biến số / biến đúng–sai / danh sách / danh sách 2 chiều + khối của từng loại
export function goVariableFlyout(ws) {
  const M = Blockly.Msg;
  const map = ws.getVariableMap();
  const ofType = (t) => map.getVariablesOfType(t).slice().sort((a, b) => a.getName().localeCompare(b.getName(), 'vi'));
  const items = [{ kind: 'button', text: M.GO_MAKE_VARIABLE, callbackkey: 'GO_MAKE_VAR' }];
  const nums = ofType('');
  for (const v of nums) items.push({ kind: 'block', type: 'variables_get', fields: { VAR: { id: v.getId() } } });
  if (nums.length) {
    const v = nums[0];
    items.push({ kind: 'block', type: 'variables_set', fields: { VAR: { id: v.getId() } }, inputs: { VALUE: n(1) } });
    items.push({ kind: 'block', type: 'math_change', fields: { VAR: { id: v.getId() } }, inputs: { DELTA: n(1) } });
  }
  items.push({ kind: 'button', text: M.GO_MAKE_BOOLEAN, callbackkey: 'GO_MAKE_BOOL' });
  const bools = ofType('Boolean');
  for (const v of bools) items.push({ kind: 'block', type: 'go_bool_get', fields: { VAR: { id: v.getId() } } });
  if (bools.length) items.push({ kind: 'block', type: 'go_bool_set', fields: { VAR: { id: bools[0].getId() }, VALUE: 'true' } });
  items.push({ kind: 'button', text: M.GO_MAKE_LIST, callbackkey: 'GO_MAKE_LIST' });
  const lists = ofType('List');
  if (lists.length) {
    const id = lists[0].getId();
    items.push({ kind: 'block', type: 'go_list_item', fields: { LIST: { id } }, inputs: { INDEX: n(1) } });
    items.push({ kind: 'block', type: 'go_list_replace', fields: { LIST: { id } }, inputs: { INDEX: n(1), VALUE: n(1) } });
    items.push({ kind: 'block', type: 'go_list_set', fields: { LIST: { id } }, extraState: { items: 3 } });
    items.push({ kind: 'block', type: 'go_list_length', fields: { LIST: { id } } });
  }
  items.push({ kind: 'button', text: M.GO_MAKE_2DLIST, callbackkey: 'GO_MAKE_2DLIST' });
  const grids = ofType('2DList');
  if (grids.length) {
    const id = grids[0].getId();
    items.push({ kind: 'block', type: 'go_list2_item', fields: { LIST: { id } }, inputs: { ROW: n(1), COL: n(1) } });
    items.push({ kind: 'block', type: 'go_list2_replace', fields: { LIST: { id } }, inputs: { ROW: n(1), COL: n(1), VALUE: n(1) } });
    items.push({ kind: 'block', type: 'go_list2_set', fields: { LIST: { id } }, extraState: { rows: 2, cols: 2 } });
    items.push({ kind: 'block', type: 'go_list2_length', fields: { LIST: { id }, WHAT: 'rows' } });
  }
  return items;
}

export function registerGoVariableButtons(ws, notePrompt) {
  const make = (type) => (btn) => { if (notePrompt) notePrompt(); Blockly.Variables.createVariableButtonHandler(btn.getTargetWorkspace(), null, type); };
  ws.registerButtonCallback('GO_MAKE_VAR', make(''));
  ws.registerButtonCallback('GO_MAKE_BOOL', make('Boolean'));
  ws.registerButtonCallback('GO_MAKE_LIST', make('List'));
  ws.registerButtonCallback('GO_MAKE_2DLIST', make('2DList'));
  ws.registerToolboxCategoryCallback('GO_VARIABLE', goVariableFlyout);
}

// chọn "tin mới…" trong ô tin nhắn: hỏi tên tin rồi đặt vào ô (gắn một lần cho mỗi khu lập trình)
export function watchNewMessage(ws) {
  ws.addChangeListener((e) => {
    if (e.type !== Blockly.Events.BLOCK_CHANGE || e.element !== 'field' || e.name !== 'MSG' || e.newValue !== '__new__') return;
    const b = ws.getBlockById(e.blockId);
    if (!b) return;
    const back = e.oldValue && e.oldValue !== '__new__' ? e.oldValue : 'message1';
    Blockly.dialog.prompt(Blockly.Msg.GO_NEW_MESSAGE_TITLE || 'New message name:', '', (name) => {
      const v = String(name || '').trim().slice(0, 40);
      Blockly.Events.disable();
      try { b.getField('MSG').setValue(v || back); } finally { Blockly.Events.enable(); }
    });
  });
}

// ---------------------------------------------------------------- sinh Python
// h: { g, Order, val, call, sensor, body, varName, quote }
export function setupGoGenerators(h) {
  const { g, Order, val, call, sensor, body, quote } = h;
  const wait = (b) => (b.expanded_ ? ', wait=False' : '');
  const varOf = (b, f) => g.getVariableName(b.getFieldValue(f));
  const num1 = (b, name) => val(b, name, '1');

  g.forBlock['go_drive'] = (b) => call('drive', quote(b.getFieldValue('DIR')));
  g.forBlock['go_drive_for'] = (b) => `robot.drive_for(${quote(b.getFieldValue('DIR'))}, ${val(b, 'DIST')}, ${quote(b.getFieldValue('UNIT'))}${wait(b)})\n`;
  g.forBlock['go_drive_until'] = (b) => `robot.drive_until(${quote(b.getFieldValue('DIR'))}, ${quote(b.getFieldValue('UNTIL'))}${wait(b)})\n`;
  g.forBlock['go_turn'] = (b) => call('turn', quote(b.getFieldValue('DIR')));
  g.forBlock['go_turn_for'] = (b) => `robot.turn_for(${quote(b.getFieldValue('DIR'))}, ${val(b, 'DEG')}${wait(b)})\n`;
  g.forBlock['go_turn_to_heading'] = (b) => `robot.turn_to_heading(${val(b, 'DEG')}${wait(b)})\n`;
  g.forBlock['go_turn_to_rotation'] = (b) => `robot.turn_to_rotation(${val(b, 'DEG')}${wait(b)})\n`;
  g.forBlock['go_stop_driving'] = () => call('stop_driving');
  g.forBlock['go_set_drive_velocity'] = (b) => call('set_drive_velocity', val(b, 'PCT', '50'));
  g.forBlock['go_set_turn_velocity'] = (b) => call('set_turn_velocity', val(b, 'PCT', '50'));
  g.forBlock['go_set_drive_stopping'] = (b) => call('set_drive_stopping', quote(b.getFieldValue('MODE')));
  g.forBlock['go_set_drive_timeout'] = (b) => call('set_drive_timeout', val(b, 'SECS', '1'));
  g.forBlock['go_set_drive_heading'] = (b) => call('set_drive_heading', val(b, 'DEG'));
  g.forBlock['go_set_drive_rotation'] = (b) => call('set_drive_rotation', val(b, 'DEG'));
  g.forBlock['go_drive_is_done'] = () => sensor('drive_is_done');
  g.forBlock['go_drive_heading'] = () => sensor('drive_heading');
  g.forBlock['go_drive_rotation'] = () => sensor('drive_rotation');
  g.forBlock['go_drive_velocity'] = () => sensor('drive_velocity');
  g.forBlock['go_energize'] = (b) => call('energize', quote(b.getFieldValue('MODE')));
  g.forBlock['go_set_bumper_color'] = (b) => call('set_bumper_color', quote(b.getFieldValue('COLOR')));
  g.forBlock['go_set_bumper_brightness'] = (b) => call('set_bumper_brightness', val(b, 'PCT', '50'));
  g.forBlock['go_set_eye_light'] = (b) => call('set_eye_light', quote(b.getFieldValue('STATE')));
  g.forBlock['go_set_eye_range'] = (b) => call('set_eye_range', quote(b.getFieldValue('RANGE')));
  g.forBlock['go_set_eye_power'] = (b) => call('set_eye_light_power', val(b, 'PCT', '50'));
  g.forBlock['go_eye_found_object'] = () => sensor('eye_found_object');
  g.forBlock['go_eye_detects'] = (b) => [`robot.eye_detects(${quote(b.getFieldValue('COLOR'))})`, Order.FUNCTION_CALL];
  g.forBlock['go_eye_brightness'] = () => sensor('eye_brightness');
  g.forBlock['go_eye_hue'] = () => sensor('eye_hue');
  g.forBlock['go_bumper_pressed'] = () => sensor('bumper_pressed');
  g.forBlock['go_calibrate_gyro'] = () => call('calibrate_gyro');
  g.forBlock['go_set_heading'] = (b) => call('set_heading', val(b, 'DEG'));
  g.forBlock['go_set_rotation'] = (b) => call('set_rotation', val(b, 'DEG'));
  g.forBlock['go_heading'] = () => sensor('heading');
  g.forBlock['go_rotation'] = () => sensor('rotation');
  g.forBlock['go_detected_crash'] = () => sensor('detected_crash');
  g.forBlock['go_acceleration'] = (b) => [`robot.acceleration(${quote(b.getFieldValue('AXIS'))})`, Order.FUNCTION_CALL];
  g.forBlock['go_reset_timer'] = () => call('reset_timer');
  g.forBlock['go_timer'] = () => sensor('timer');
  g.forBlock['go_print'] = (b) => `robot.print(${val(b, 'VALUE', "''")}${b.expanded_ ? ', next_row=True' : ''})\n`;
  g.forBlock['go_set_print_precision'] = (b) => call('set_print_precision', quote(b.getFieldValue('PREC')));
  g.forBlock['go_clear_all_rows'] = () => call('clear_all_rows');
  g.forBlock['go_next_row'] = () => call('next_row');
  g.forBlock['go_set_font_color'] = (b) => call('set_font_color', quote(b.getFieldValue('COLOR')));
  g.forBlock['go_show_image'] = (b) => call('show_image', quote(b.getFieldValue('IMAGE')));
  g.forBlock['go_screen_set_cursor'] = (b) => call('screen_set_cursor', val(b, 'ROW', '1'), val(b, 'COL', '1'));
  g.forBlock['go_screen_clear_row'] = (b) => call('screen_clear_row', val(b, 'ROW', '1'));
  g.forBlock['go_screen_clear'] = () => call('screen_clear');
  g.forBlock['go_screen_set_font'] = (b) => call('screen_set_font', quote(b.getFieldValue('SIZE')));
  g.forBlock['go_screen_pen_color'] = (b) => call('screen_set_pen_color', quote(b.getFieldValue('COLOR')));
  g.forBlock['go_screen_fill_color'] = (b) => call('screen_set_fill_color', quote(b.getFieldValue('COLOR')));
  g.forBlock['go_screen_pen_width'] = (b) => call('screen_set_pen_width', val(b, 'W', '1'));
  g.forBlock['go_screen_pixel'] = (b) => call('screen_draw_pixel', val(b, 'X'), val(b, 'Y'));
  g.forBlock['go_screen_line'] = (b) => call('screen_draw_line', val(b, 'X1'), val(b, 'Y1'), val(b, 'X2'), val(b, 'Y2'));
  g.forBlock['go_screen_rect'] = (b) => call('screen_draw_rectangle', val(b, 'X'), val(b, 'Y'), val(b, 'W'), val(b, 'H'));
  g.forBlock['go_screen_circle'] = (b) => call('screen_draw_circle', val(b, 'X'), val(b, 'Y'), val(b, 'R'));
  g.forBlock['go_ask'] = (b) => call('ask', val(b, 'TEXT', "''"));
  g.forBlock['go_answer'] = () => sensor('answer');
  g.forBlock['go_broadcast'] = (b) => call('broadcast', quote(b.getFieldValue('MSG')));
  g.forBlock['go_broadcast_wait'] = (b) => call('broadcast_and_wait', quote(b.getFieldValue('MSG')));
  g.forBlock['go_stop_project'] = () => call('stop_project');
  g.forBlock['go_if_elseif'] = (b) => {
    let code = `if ${val(b, 'IF0', 'False')}:\n${body(b, 'DO0')}`;
    for (let i = 1; i <= (b.elseIf_ || 0); i++) code += `elif ${val(b, 'IF' + i, 'False')}:\n${body(b, 'DO' + i)}`;
    const els = g.statementToCode(b, 'ELSE');
    if (els) code += `else:\n${els}`;
    return code;
  };
  const CMP = { EQ: '==', LT: '<', LTE: '<=', GT: '>', GTE: '>=' };
  g.forBlock['go_compare'] = (b) => [`${val(b, 'A', '0', Order.RELATIONAL)} ${CMP[b.getFieldValue('OP')]} ${val(b, 'B', '0', Order.RELATIONAL)}`, Order.RELATIONAL];
  g.forBlock['go_range'] = (b) => [`${val(b, 'A', '0', Order.RELATIONAL)} ${CMP[b.getFieldValue('OP1')]} ${val(b, 'B', '0', Order.RELATIONAL)} ${CMP[b.getFieldValue('OP2')]} ${val(b, 'C', '0', Order.RELATIONAL)}`, Order.RELATIONAL];
  g.forBlock['go_round'] = (b) => [`round(${val(b, 'A')}, int(${val(b, 'PLACES')}))`, Order.FUNCTION_CALL];
  const FN = {
    abs: (a) => `abs(${a})`, floor: (a) => `math.floor(${a})`, ceiling: (a) => `math.ceil(${a})`, sqrt: (a) => `math.sqrt(${a})`,
    sin: (a) => `math.sin(math.radians(${a}))`, cos: (a) => `math.cos(math.radians(${a}))`, tan: (a) => `math.tan(math.radians(${a}))`,
    asin: (a) => `math.degrees(math.asin(${a}))`, acos: (a) => `math.degrees(math.acos(${a}))`, atan: (a) => `math.degrees(math.atan(${a}))`,
    ln: (a) => `math.log(${a})`, log: (a) => `math.log10(${a})`, 'e^': (a) => `math.exp(${a})`, '10^': (a) => `10 ** ${a}`, negative: (a) => `-(${a})`,
  };
  g.forBlock['go_math_fn'] = (b) => {
    const f = b.getFieldValue('FN');
    if (!['abs', 'negative', '10^'].includes(f)) g.definitions_['import_math'] = 'import math';
    return [FN[f](val(b, 'A')), Order.FUNCTION_CALL];
  };
  g.forBlock['go_remainder'] = (b) => [`${val(b, 'A', '0', Order.MULTIPLICATIVE)} % ${val(b, 'B', '1', Order.MULTIPLICATIVE)}`, Order.MULTIPLICATIVE];
  g.forBlock['go_letter'] = (b) => [`str(${val(b, 'TEXT', "''")})[int(${num1(b, 'INDEX')}) - 1]`, Order.MEMBER];
  g.forBlock['go_length'] = (b) => [`len(str(${val(b, 'TEXT', "''")}))`, Order.FUNCTION_CALL];
  g.forBlock['go_contains'] = (b) => [`str(${val(b, 'PART', "''")}) in str(${val(b, 'TEXT', "''")})`, Order.RELATIONAL];
  g.forBlock['go_convert'] = (b) => [b.getFieldValue('TO') === 'text' ? `str(${val(b, 'VALUE')})` : `float(${val(b, 'VALUE')})`, Order.FUNCTION_CALL];
  g.forBlock['go_bool_get'] = (b) => [varOf(b, 'VAR'), Order.ATOMIC];
  g.forBlock['go_bool_set'] = (b) => `${varOf(b, 'VAR')} = ${b.getFieldValue('VALUE') === 'true' ? 'True' : 'False'}\n`;
  g.forBlock['go_list_item'] = (b) => [`${varOf(b, 'LIST')}[int(${num1(b, 'INDEX')}) - 1]`, Order.MEMBER];
  g.forBlock['go_list_replace'] = (b) => `${varOf(b, 'LIST')}[int(${num1(b, 'INDEX')}) - 1] = ${val(b, 'VALUE')}\n`;
  g.forBlock['go_list_set'] = (b) => {
    const items = [];
    for (let i = 0; i < (b.items_ || 0); i++) items.push(val(b, 'ADD' + i));
    return `${varOf(b, 'LIST')} = [${items.join(', ')}]\n`;
  };
  g.forBlock['go_list_length'] = (b) => [`len(${varOf(b, 'LIST')})`, Order.FUNCTION_CALL];
  g.forBlock['go_list2_item'] = (b) => [`${varOf(b, 'LIST')}[int(${num1(b, 'ROW')}) - 1][int(${num1(b, 'COL')}) - 1]`, Order.MEMBER];
  g.forBlock['go_list2_replace'] = (b) => `${varOf(b, 'LIST')}[int(${num1(b, 'ROW')}) - 1][int(${num1(b, 'COL')}) - 1] = ${val(b, 'VALUE')}\n`;
  g.forBlock['go_list2_set'] = (b) => {
    const rows = [];
    for (let r = 0; r < (b.rows_ || 0); r++) {
      const row = [];
      for (let c = 0; c < (b.cols_ || 0); c++) row.push(val(b, `R${r}C${c}`));
      rows.push(`[${row.join(', ')}]`);
    }
    return `${varOf(b, 'LIST')} = [${rows.join(', ')}]\n`;
  };
  g.forBlock['go_list2_length'] = (b) => [b.getFieldValue('WHAT') === 'rows' ? `len(${varOf(b, 'LIST')})` : `len(${varOf(b, 'LIST')}[0])`, Order.FUNCTION_CALL];
  g.forBlock['go_comment'] = (b) => `# ${String(b.getFieldValue('TEXT') || '').replace(/\n/g, ' ')}\n`;

  // ---- sự kiện: mỗi kịch bản (trừ "khi bắt đầu" đầu tiên) thành một hàm, đăng ký với robot ở đầu chương trình
  const hatFn = (b, name, register) => {
    const ws = b.workspace;
    const vars = (Blockly.Variables.allUsedVarModels(ws) || []).map((v) => g.getVariableName(v.getId()));
    const next = b.getNextBlock();
    let inner = next ? g.blockToCode(next) : '';
    if (Array.isArray(inner)) inner = inner[0];
    inner = inner ? g.prefixLines(inner, g.INDENT) : g.PASS;
    const glob = vars.length ? `${g.INDENT}global ${vars.join(', ')}\n` : '';
    const fname = g.nameDB_.getDistinctName(name, Blockly.Names.NameType.PROCEDURE);
    g.definitions_['%hat_' + b.id] = `def ${fname}():\n${glob}${inner}${register(fname)}`;
    return '';
  };
  const firstStart = (b) => {
    const starts = b.workspace.getTopBlocks(true).filter((x) => x.type === 'rb_start' && x.isEnabled());
    return starts[0] && starts[0].id === b.id;
  };
  g.forBlock['rb_start'] = (b) => {
    if (firstStart(b)) return '';
    hatFn(b, 'when_started', (f) => `robot.on_start(${f})`);
    return '';
  };
  g.forBlock['go_when_receive'] = (b) => hatFn(b, 'when_I_receive_' + String(b.getFieldValue('MSG') || 'message'), (f) => `robot.on_event(${quote(b.getFieldValue('MSG'))}, ${f})`);
  g.forBlock['go_when_timer'] = (b) => hatFn(b, 'when_timer', (f) => `robot.on_timer(${val(b, 'SECS', '1')}, ${f})`);
}

// đăng ký ngay khi nạp module: mọi nơi định nghĩa khối (trình soạn, chấm bài, kiểm thử) đều có các phần mở rộng
registerGoExtensions();
