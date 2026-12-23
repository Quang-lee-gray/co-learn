// Khối lệnh của sân khấu (Level 2): định nghĩa khối (từ bảng mô tả src/studio/spec.js), chữ trên khối, hộp công cụ.
import { HATS, STMTS, EXPRS, KEYS, PEN_COLORS, T_RANDOM, T_MOUSE, T_EDGE, T_MYSELF, T_STAGE, typeOfStmt, typeOfExpr, BUILTIN_TYPES, BY_TYPE, EFFECTS, MATHOPS, PEN_PARAMS, CURRENT, OF_PROPS, DRUMS, INSTRUMENTS, MAKEY_KEYS, MAKEY_SEQS, TTS_VOICES, TTS_LANGS, typesOfCategory } from '../../studio/spec.js';
import { setStageBlockNamer } from '../../studio/messages.js';
import { BACKDROP_IDS, SOUND_IDS } from '../../studio/library.js';
import * as Blockly from 'blockly/core';

// Ngữ cảnh để ô chọn nhân vật biết các nhân vật hiện có (trình soạn cập nhật khi đổi dự án / nhân vật)
export const studioCtx = { sprites: () => [], current: () => null, sounds: () => [], backdrops: () => [], costumes: () => 1, known: () => new Set() };

const KEY_LABEL = (k) => (k.length === 1 ? k.toUpperCase() : `%{BKY_ST_KEY_${k.toUpperCase()}}`);
const STYLE = { motion: 'motion_blocks', looks: 'looks_blocks', sound: 'sound_blocks', events: 'event_blocks', control: 'control_blocks', sensing: 'sensor_blocks', operators: 'operator_blocks', variables: 'variable_blocks', pen: 'pen_blocks', music: 'pen_blocks', tts: 'pen_blocks', video: 'pen_blocks', makey: 'pen_blocks' };
// phần mở rộng: khối mũ mang màu của phần mở rộng (như Scratch)
const EXT_CATS = new Set(['pen', 'music', 'tts', 'video', 'makey']);
const ARROW = { left: '←', up: '↑', right: '→', down: '↓' };
const msgDD = (name, prefix, values) => ({ type: 'field_dropdown', name, options: values.map((v) => [`%{BKY_${prefix}_${String(v).toUpperCase().replace(/[^A-Z0-9]/g, '_')}}`, String(v)]) });
// ô chọn trang phục của nhân vật đang soạn (Scratch: "đổi sang trang phục [trang phục 2 ▾]")
function costumeMenu() {
  const n = Math.max(1, studioCtx.costumes() || 1);
  const M = Blockly.Msg;
  const opts = [];
  for (let i = 1; i <= n; i++) opts.push([`${M.ST_COSTUME_N || 'costume'} ${i}`, String(i)]);
  let v = null;
  try { v = this && this.getValue ? this.getValue() : null; } catch (_) { v = null; }
  if (v && !opts.some((o) => o[1] === v)) opts.push([v, v]);
  return opts;
}
function ofTargetMenu() {
  const M = Blockly.Msg;
  return [[M.ST_T_STAGE || 'Stage', T_STAGE], ...studioCtx.sprites().map((x) => [x, x])];
}

function targetMenu(kind) {
  return function menu() {
    const M = Blockly.Msg;
    const special = {
      goto: [[M.ST_T_RANDOM || 'random', T_RANDOM], [M.ST_T_MOUSE || 'mouse', T_MOUSE]],
      towards: [[M.ST_T_MOUSE || 'mouse', T_MOUSE]],
      touch: [[M.ST_T_MOUSE || 'mouse', T_MOUSE], [M.ST_T_EDGE || 'edge', T_EDGE]],
      clone: [[M.ST_T_MYSELF || 'myself', T_MYSELF]],
    }[kind] || [];
    const me = studioCtx.current();
    const others = studioCtx.sprites().filter((n) => kind === 'clone' || n !== me).map((n) => [n, n]);
    const opts = [...special, ...others];
    for (const k of studioCtx.known('target')) if (!opts.some((o) => o[1] === k)) opts.push([k, k]);
    let v = null;
    try { v = this && this.getValue ? this.getValue() : null; } catch (_) { v = null; }
    if (v && !opts.some((o) => o[1] === v)) opts.push([v, v]);
    return opts;
  };
}

// ô chọn âm thanh / phông nền: của thư viện + âm thanh tự ghi, ảnh phông nền tải lên của dự án đang mở
function assetMenu(kind) {
  return function menu() {
    const M = Blockly.Msg;
    const opts = kind === 'sound'
      ? [...SOUND_IDS.map((id) => [M[`ST_SOUND_${id.toUpperCase()}`] || id, id]), ...studioCtx.sounds()]
      : [...BACKDROP_IDS.map((id) => [M[`ST_BG_${id.toUpperCase()}`] || id, id]), ...studioCtx.backdrops()];
    for (const k of studioCtx.known(kind)) if (!opts.some((o) => o[1] === k)) opts.push(['?', k]);
    let v = null;
    try { v = this && this.getValue ? this.getValue() : null; } catch (_) { v = null; }
    if (v && !opts.some((o) => o[1] === v)) opts.push([v, v]);
    return opts;
  };
}

function argJson([name, kind, def]) {
  if (kind === 'num') return { type: 'input_value', name, check: 'Number' };
  if (kind === 'text') return { type: 'input_value', name };
  if (kind === 'bool') return { type: 'input_value', name, check: 'Boolean' };
  if (kind === 'var') return { type: 'field_variable', name, variable: null };
  if (kind === 'field:key') return { type: 'field_dropdown', name, options: KEYS.map((k) => [KEY_LABEL(k), k]) };
  if (kind === 'field:backdrop') return { type: 'field_dropdown', name, options: assetMenu('backdrop') };
  if (kind === 'field:sound') return { type: 'field_dropdown', name, options: assetMenu('sound') };
  if (kind === 'field:rotation') return { type: 'field_dropdown', name, options: [['%{BKY_ST_ROT_LR}', 'left-right'], ['%{BKY_ST_ROT_ALL}', 'all'], ['%{BKY_ST_ROT_NONE}', 'none']] };
  if (kind === 'field:stop') return { type: 'field_dropdown', name, options: [['%{BKY_ST_STOP_ALL}', 'all'], ['%{BKY_ST_STOP_THIS}', 'this'], ['%{BKY_ST_STOP_OTHER}', 'other']] };
  if (kind === 'field:costume') return { type: 'field_dropdown', name, options: costumeMenu };
  if (kind === 'field:effect') return msgDD(name, 'ST_FX', EFFECTS);
  if (kind === 'field:layer') return msgDD(name, 'ST_LAYER', ['front', 'back']);
  if (kind === 'field:layerdir') return msgDD(name, 'ST_LAYER', ['forward', 'backward']);
  if (kind === 'field:numname') return msgDD(name, 'ST_NN', ['number', 'name']);
  if (kind === 'field:soundfx') return msgDD(name, 'ST_SFX', ['pitch', 'pan']);
  if (kind === 'field:gtwhat') return msgDD(name, 'ST_GT', ['loudness', 'timer']);
  if (kind === 'field:drag') return msgDD(name, 'ST_DRAG', ['draggable', 'not draggable']);
  if (kind === 'field:prop') return msgDD(name, 'ST_PROP', OF_PROPS);
  if (kind === 'field:current') return msgDD(name, 'ST_CUR', CURRENT);
  if (kind === 'field:mathop') return msgDD(name, 'ST_MOP', MATHOPS);
  if (kind === 'field:penparam') return msgDD(name, 'ST_PP', PEN_PARAMS);
  if (kind === 'field:makeykey') return { type: 'field_dropdown', name, options: MAKEY_KEYS.map((k) => [KEY_LABEL(k), k]) };
  if (kind === 'field:makeyseq') return { type: 'field_dropdown', name, options: MAKEY_SEQS.map((q) => [q.split(' ').map((w) => ARROW[w] || w).join(' '), q]) };
  if (kind === 'field:ttsvoice') return msgDD(name, 'ST_TTSV', TTS_VOICES);
  if (kind === 'field:ttslang') return msgDD(name, 'ST_TTSL', TTS_LANGS);
  if (kind === 'field:videostate') return msgDD(name, 'ST_VSTATE', ['off', 'on', 'flipped']);
  if (kind === 'field:videoattr') return msgDD(name, 'ST_VATTR', ['motion', 'direction']);
  if (kind === 'field:videosubject') return msgDD(name, 'ST_VSUB', ['sprite', 'stage']);
  if (kind === 'field:drum') return msgDD(name, 'ST_DRUM', Array.from({ length: DRUMS }, (_, i) => i + 1));
  if (kind === 'field:instrument') return msgDD(name, 'ST_INST', Array.from({ length: INSTRUMENTS }, (_, i) => i + 1));
  if (kind === 'target:of') return { type: 'field_dropdown', name, options: ofTargetMenu };
  if (kind === 'list') return { type: 'field_variable', name, variable: null, variableTypes: ['list'], defaultType: 'list' };
  if (kind === 'field:color') return { type: 'field_dropdown', name, options: PEN_COLORS.map((c) => [`%{BKY_RB_COLOR_${c.toUpperCase()}}`, c]) };
  if (kind === 'field:msg') return { type: 'field_input', name, text: def || 'tin 1' };
  if (kind.startsWith('target:')) return { type: 'field_dropdown', name, options: targetMenu(kind.slice(7)) };
  return { type: 'input_dummy' };
}

function defineFromSpec(type, key, spec, shape) {
  const inline = spec.args.filter((a) => a[1] !== 'stmt');
  const stmts = spec.args.filter((a) => a[1] === 'stmt');
  const def = { type, style: shape === 'hat' && !EXT_CATS.has(spec.cat) ? 'event_blocks' : STYLE[spec.cat], tooltip: `%{BKY_${key}_TIP}`, inputsInline: true };
  def.message0 = `%{BKY_${key}}`;
  def.args0 = inline.map(argJson);
  // khối chữ C: mỗi ô lệnh một dòng; khối nếu–không thì có thêm dòng chữ "nếu không" giữa hai ô
  stmts.forEach((s, i) => {
    const idx = i * 2 + 1;
    if (i > 0) { def[`message${idx - 1}`] = `%{BKY_${key}_ELSE}`; def[`args${idx - 1}`] = []; }
    def[`message${idx}`] = '%1';
    def[`args${idx}`] = [{ type: 'input_statement', name: s[0] }];
  });
  if (shape === 'hat') def.nextStatement = null;
  else if (shape === 'stmt') { def.previousStatement = null; if (!spec.last) def.nextStatement = null; }
  else def.output = spec.out === 'Boolean' ? 'Boolean' : (spec.out === 'Number' ? 'Number' : null);
  return def;
}

// nút chạy tam giác xanh (thay lá cờ — như nút Chạy trên sân khấu)
const GREEN_FLAG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M6.5 3.8l13 7.4a.9.9 0 0 1 0 1.6l-13 7.4A.9.9 0 0 1 5 19.4V4.6a.9.9 0 0 1 1.5-.8z" fill="#4CBF56" stroke="#45993D" stroke-width="1.6" stroke-linejoin="round"/></svg>');
export const STUDIO_BLOCK_DEFS = [
  ...Object.entries(HATS).map(([op, s]) => {
    const d = defineFromSpec(s.type, `ST_HAT_${op.toUpperCase()}`, s, 'hat');
    if (op === 'flag') d.args0 = [{ type: 'field_image', src: GREEN_FLAG, width: 24, height: 24, alt: '▶' }];
    return d;
  }),
  ...Object.entries(STMTS).map(([op, s]) => defineFromSpec(typeOfStmt(op), `ST_${op.toUpperCase()}`, s, 'stmt')),
  ...Object.entries(EXPRS).map(([op, s]) => defineFromSpec(typeOfExpr(op), `ST_E_${op.toUpperCase()}`, s, 'expr')),
];

// ---------------------------------------------------------------- hộp công cụ
const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const txt = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });
function defaultsFor(args, texts) {
  const inputs = {};
  for (const [name, kind, def] of args) {
    if (kind === 'num') inputs[name] = n(def);
    else if (kind === 'text') inputs[name] = txt(name === 'TEXT' && texts[def] ? texts[def] : (texts[def] || def));
  }
  return Object.keys(inputs).length ? inputs : undefined;
}

export const STUDIO_CATEGORIES = [
  { id: 'motion', icon: 'arrowUp' }, { id: 'looks', icon: 'sparkle' }, { id: 'sound', icon: 'sound' }, { id: 'events', icon: 'flag' },
  { id: 'control', icon: 'loop' }, { id: 'sensing', icon: 'eye' }, { id: 'operators', icon: 'calc' }, { id: 'variables', icon: 'box' },
  { id: 'myblocks', icon: 'puzzle' }, { id: 'pen', icon: 'pen' }, { id: 'music', icon: 'sound' },
  { id: 'tts', icon: 'bubble' }, { id: 'video', icon: 'image' }, { id: 'makey', icon: 'key' },
];
const CAT_STYLE = { motion: 'motion_category', looks: 'looks_category', sound: 'sound_category', events: 'events_category', control: 'control_category', sensing: 'sensors_category', operators: 'operator_category', variables: 'variable_category', myblocks: 'procedure_category', pen: 'pen_category', music: 'pen_category', tts: 'pen_category', video: 'pen_category', makey: 'pen_category' };

// allowed: danh sách loại khối được phép (bài học) hoặc null; texts: chữ mặc định theo ngôn ngữ
// extensions: các phần mở rộng đã thêm vào dự án (Bút vẽ, Âm nhạc… như Scratch) — chỉ hiện nhóm của phần mở rộng đã thêm,
// hoặc nhóm có khối mà bài học cho phép
export function buildStudioToolbox(allowed, texts, extensions = null) {
  const allow = allowed ? new Set(allowed) : null;
  const ok = (type) => !allow || allow.has(type);
  const ext = new Set(extensions || []);
  const contents = [];
  for (const cat of STUDIO_CATEGORIES) {
    if (EXT_CATS.has(cat.id) && !ext.has(cat.id) && !(allow && typesOfCategory(cat.id).some((t) => allow.has(t)))) continue;
    if (cat.id === 'variables') {
      if (!allow || BUILTIN_TYPES.variables.some((t) => allow.has(t))) contents.push({ kind: 'category', name: `%{BKY_ST_CAT_VARIABLES}`, categorystyle: CAT_STYLE.variables, toolboxitemid: 'st-variables', custom: 'ST_VARIABLE' });
      continue;
    }
    if (cat.id === 'myblocks') {
      if (!allow || BUILTIN_TYPES.myblocks.some((t) => allow.has(t))) contents.push({ kind: 'category', name: `%{BKY_ST_CAT_MYBLOCKS}`, categorystyle: CAT_STYLE.myblocks, toolboxitemid: 'st-myblocks', custom: 'PROCEDURE' });
      continue;
    }
    const blocks = [];
    for (const [op, s] of Object.entries(HATS)) if (s.cat === cat.id && ok(s.type)) blocks.push({ kind: 'block', type: s.type, inputs: defaultsFor(s.args, texts) });
    for (const [op, s] of Object.entries(STMTS)) {
      if (s.cat !== cat.id || s.hidden || ['show_var', 'hide_var'].includes(op) || op.startsWith('list_') || !ok(typeOfStmt(op))) continue;
      blocks.push({ kind: 'block', type: typeOfStmt(op), inputs: defaultsFor(s.args, texts) });
    }
    for (const [op, s] of Object.entries(EXPRS)) {
      if (s.cat !== cat.id || s.hidden || op.startsWith('list_') || !ok(typeOfExpr(op))) continue;
      blocks.push({ kind: 'block', type: typeOfExpr(op), inputs: defaultsFor(s.args, texts) });
    }
    if (cat.id === 'operators_legacy') {
      const ops = [
        { type: 'math_arithmetic', fields: { OP: 'ADD' }, inputs: { A: n(1), B: n(1) } },
        { type: 'math_arithmetic', fields: { OP: 'MINUS' }, inputs: { A: n(5), B: n(2) } },
        { type: 'math_arithmetic', fields: { OP: 'MULTIPLY' }, inputs: { A: n(2), B: n(3) } },
        { type: 'math_arithmetic', fields: { OP: 'DIVIDE' }, inputs: { A: n(6), B: n(2) } },
        { type: 'math_random_int', inputs: { FROM: n(1), TO: n(10) } },
        { type: 'logic_compare', fields: { OP: 'LT' }, inputs: { B: n(50) } },
        { type: 'logic_compare', fields: { OP: 'EQ' }, inputs: { B: n(50) } },
        { type: 'logic_compare', fields: { OP: 'GT' }, inputs: { B: n(50) } },
        { type: 'logic_operation', fields: { OP: 'AND' } },
        { type: 'logic_operation', fields: { OP: 'OR' } },
        { type: 'logic_negate' },
        { type: 'math_modulo', inputs: { DIVIDEND: n(10), DIVISOR: n(3) } },
        { type: 'math_round', inputs: { NUM: n(3.6) } },
      ];
      for (const b of ops) if (ok(b.type)) blocks.push({ kind: 'block', ...b });
    }
    if (blocks.length) contents.push({ kind: 'category', name: `%{BKY_ST_CAT_${cat.id.toUpperCase()}}`, categorystyle: CAT_STYLE[cat.id], toolboxitemid: 'st-' + cat.id, contents: blocks });
  }
  return { kind: 'categoryToolbox', contents };
}

// ---------------------------------------------------------------- chữ trên khối
export const STUDIO_MSGS = {
  vi: {
    ST_CAT_MOTION: 'Chuyển động', ST_CAT_LOOKS: 'Hiển thị', ST_CAT_SOUND: 'Âm thanh', ST_CAT_EVENTS: 'Sự kiện', ST_CAT_CONTROL: 'Điều khiển',
    ST_CAT_SENSING: 'Cảm biến', ST_CAT_OPERATORS: 'Phép toán', ST_CAT_VARIABLES: 'Biến', ST_CAT_PEN: 'Bút vẽ',
    ST_VAR_DEFAULT: 'điểm', ST_NEW_VARIABLE: 'Tạo biến',
    ST_T_RANDOM: 'vị trí ngẫu nhiên', ST_T_MOUSE: 'con trỏ chuột', ST_T_EDGE: 'cạnh', ST_T_MYSELF: 'bản thân tôi',
    ST_KEY_SPACE: 'phím cách', ST_KEY_LEFT: 'mũi tên trái', ST_KEY_RIGHT: 'mũi tên phải', ST_KEY_UP: 'mũi tên lên', ST_KEY_DOWN: 'mũi tên xuống',
    ST_BG_BLANK: 'Trắng', ST_BG_GRID: 'Lưới tọa độ', ST_BG_SKY: 'Bầu trời', ST_BG_PARK: 'Công viên', ST_BG_SEA: 'Đáy biển', ST_BG_SPACE: 'Vũ trụ', ST_BG_CITY: 'Thành phố',
    ST_BG_FOREST: 'Rừng cây', ST_BG_BEACH: 'Bãi biển', ST_BG_DESERT: 'Sa mạc', ST_BG_SNOW: 'Xứ tuyết', ST_BG_CASTLE: 'Lâu đài', ST_BG_CLASSROOM: 'Lớp học', ST_BG_NIGHT: 'Đêm trăng', ST_BG_STADIUM: 'Sân bóng',
    ST_SOUND_POP: 'Bụp', ST_SOUND_DING: 'Đinh', ST_SOUND_BOING: 'Boong', ST_SOUND_DRUM: 'Trống', ST_SOUND_LASER: 'Tia la-de', ST_SOUND_WIN: 'Chiến thắng',
    ST_ROT_LR: 'trái - phải', ST_ROT_ALL: 'xoay mọi hướng', ST_ROT_NONE: 'không xoay',
    ST_STOP_ALL: 'tất cả', ST_STOP_THIS: 'kịch bản này',
    ST_HAT_FLAG: 'khi bấm vào %1', ST_HAT_FLAG_TIP: 'Kịch bản bắt đầu khi bấm nút Chạy.',
    ST_HAT_KEY: 'khi bấm phím %1', ST_HAT_KEY_TIP: 'Kịch bản bắt đầu mỗi lần bấm phím này.',
    ST_HAT_CLICK: 'khi bấm vào nhân vật này', ST_HAT_CLICK_TIP: 'Kịch bản bắt đầu khi bấm chuột (hoặc chạm tay) lên nhân vật.',
    ST_HAT_RECEIVE: 'khi nhận được %1', ST_HAT_RECEIVE_TIP: 'Kịch bản bắt đầu khi có nhân vật gửi tin cùng tên.',
    ST_HAT_CLONE: 'khi tôi bắt đầu là một bản sao', ST_HAT_CLONE_TIP: 'Mỗi bản sao vừa được tạo sẽ chạy kịch bản này.',
    ST_MOVE: 'di chuyển %1 bước', ST_MOVE_TIP: 'Đi theo hướng đang nhìn.',
    ST_TURN_RIGHT: 'xoay ↻ %1 độ', ST_TURN_RIGHT_TIP: 'Quay theo chiều kim đồng hồ.',
    ST_TURN_LEFT: 'xoay ↺ %1 độ', ST_TURN_LEFT_TIP: 'Quay ngược chiều kim đồng hồ.',
    ST_GOTO_XY: 'đi tới điểm x: %1 y: %2', ST_GOTO_XY_TIP: 'Nhảy tới một điểm. Tâm sân khấu là x: 0 y: 0.',
    ST_GOTO: 'đi tới %1', ST_GOTO_TIP: 'Nhảy tới chỗ ngẫu nhiên, con trỏ chuột hoặc một nhân vật khác.',
    ST_GLIDE_XY: 'lướt trong %1 giây tới điểm x: %2 y: %3', ST_GLIDE_XY_TIP: 'Trượt đều tới một điểm trong khoảng thời gian đã chọn.',
    ST_GLIDE_TO: 'lướt trong %1 giây tới %2', ST_GLIDE_TO_TIP: 'Trượt đều tới chỗ ngẫu nhiên, con trỏ chuột hoặc một nhân vật.',
    ST_POINT_DIR: 'hướng về %1 độ', ST_POINT_DIR_TIP: '90 = sang phải, -90 = sang trái, 0 = lên trên, 180 = xuống dưới.',
    ST_POINT_TOWARDS: 'hướng về phía đối tượng %1', ST_POINT_TOWARDS_TIP: 'Quay mặt về con trỏ chuột hoặc một nhân vật.',
    ST_CHANGE_X: 'thay đổi hoành độ một lượng %1', ST_CHANGE_X_TIP: 'Số dương sang phải, số âm sang trái.',
    ST_SET_X: 'đặt hoành độ tới %1', ST_SET_X_TIP: 'Đặt vị trí ngang (từ -240 đến 240).',
    ST_CHANGE_Y: 'thay đổi tung độ một lượng %1', ST_CHANGE_Y_TIP: 'Số dương đi lên, số âm đi xuống.',
    ST_SET_Y: 'đặt tung độ tới %1', ST_SET_Y_TIP: 'Đặt vị trí dọc (từ -180 đến 180).',
    ST_BOUNCE: 'bật lại nếu chạm cạnh', ST_BOUNCE_TIP: 'Chạm mép sân khấu thì quay đầu.',
    ST_ROTATION_STYLE: 'đặt kiểu xoay %1', ST_ROTATION_STYLE_TIP: '"trái – phải": nhân vật chỉ lật ngang, không bị lộn ngược.',
    ST_E_X: 'hoành độ x', ST_E_X_TIP: 'Vị trí ngang của nhân vật.',
    ST_E_Y: 'tung độ y', ST_E_Y_TIP: 'Vị trí dọc của nhân vật.',
    ST_E_DIRECTION: 'hướng', ST_E_DIRECTION_TIP: 'Hướng nhân vật đang nhìn (độ).',
    ST_SAY_SECS: 'nói %1 trong %2 giây', ST_SAY_SECS_TIP: 'Hiện bong bóng lời nói, hết giờ thì tắt.',
    ST_SAY: 'nói %1', ST_SAY_TIP: 'Hiện bong bóng lời nói (nói chữ trống để tắt).',
    ST_THINK_SECS: 'nghĩ %1 trong %2 giây', ST_THINK_SECS_TIP: 'Hiện bong bóng suy nghĩ, hết giờ thì tắt.',
    ST_THINK: 'nghĩ %1', ST_THINK_TIP: 'Hiện bong bóng suy nghĩ.',
    ST_COSTUME: 'đổi sang trang phục số %1', ST_COSTUME_TIP: 'Mỗi nhân vật có một hoặc vài trang phục.',
    ST_NEXT_COSTUME: 'trang phục kế tiếp', ST_NEXT_COSTUME_TIP: 'Đổi sang trang phục sau — đổi liên tục thành hoạt hình.',
    ST_BACKDROP: 'đổi phông nền thành %1', ST_BACKDROP_TIP: 'Đổi hình nền của sân khấu.',
    ST_NEXT_BACKDROP: 'phông nền kế tiếp', ST_NEXT_BACKDROP_TIP: 'Đổi sang phông nền kế tiếp.',
    ST_CHANGE_SIZE: 'đổi kích thước một lượng %1', ST_CHANGE_SIZE_TIP: 'Số dương phóng to, số âm thu nhỏ.',
    ST_SET_SIZE: 'đặt kích thước thành %1 %%', ST_SET_SIZE_TIP: '100% là kích thước gốc.',
    ST_SHOW: 'hiện', ST_SHOW_TIP: 'Cho nhân vật hiện ra.',
    ST_HIDE: 'ẩn', ST_HIDE_TIP: 'Giấu nhân vật đi.',
    ST_FRONT: 'lên lớp trên cùng', ST_FRONT_TIP: 'Vẽ nhân vật đè lên các nhân vật khác.',
    ST_E_COSTUME_NUMBER: 'số trang phục', ST_E_COSTUME_NUMBER_TIP: 'Trang phục đang dùng là số mấy.',
    ST_E_SIZE: 'kích thước', ST_E_SIZE_TIP: 'Kích thước hiện tại (%).',
    ST_PLAY: 'bắt đầu âm thanh %1', ST_PLAY_TIP: 'Phát âm thanh rồi chạy tiếp ngay.',
    ST_PLAY_WAIT: 'phát âm thanh %1 đến hết', ST_PLAY_WAIT_TIP: 'Phát âm thanh, đợi hết rồi mới chạy tiếp.',
    ST_BROADCAST: 'phát tin %1', ST_BROADCAST_TIP: 'Mọi kịch bản "khi nhận tin" cùng tên sẽ bắt đầu.',
    ST_BROADCAST_WAIT: 'phát tin %1 và đợi', ST_BROADCAST_WAIT_TIP: 'Gửi tin rồi đợi các kịch bản nhận tin chạy xong.',
    ST_WAIT: 'đợi %1 giây', ST_WAIT_TIP: 'Dừng lại một lúc rồi chạy tiếp.',
    ST_REPEAT: 'lặp lại %1', ST_REPEAT_TIP: 'Chạy các khối bên trong nhiều lần.',
    ST_FOREVER: 'liên tục', ST_FOREVER_TIP: 'Chạy các khối bên trong mãi cho tới khi bấm Dừng.',
    ST_IF: 'nếu %1 thì', ST_IF_TIP: 'Chỉ chạy các khối bên trong khi điều kiện đúng.',
    ST_IF_ELSE: 'nếu %1 thì', ST_IF_ELSE_ELSE: 'nếu không thì', ST_IF_ELSE_TIP: 'Điều kiện đúng thì chạy phần trên, sai thì chạy phần dưới.',
    ST_WAIT_UNTIL: 'đợi đến khi %1', ST_WAIT_UNTIL_TIP: 'Đợi cho tới khi điều kiện đúng.',
    ST_REPEAT_UNTIL: 'lặp lại cho đến khi %1', ST_REPEAT_UNTIL_TIP: 'Lặp lại cho tới khi điều kiện đúng.',
    ST_STOP: 'dừng lại %1', ST_STOP_TIP: 'Dừng tất cả, hoặc chỉ dừng kịch bản này.',
    ST_CREATE_CLONE: 'tạo bản sao của %1', ST_CREATE_CLONE_TIP: 'Tạo một nhân vật giống hệt.',
    ST_DELETE_CLONE: 'xóa bản sao này', ST_DELETE_CLONE_TIP: 'Xóa bản sao đang chạy kịch bản này.',
    ST_E_TOUCHING: 'đang chạm %1 ?', ST_E_TOUCHING_TIP: 'Đúng khi nhân vật chạm con trỏ chuột, cạnh sân khấu hoặc nhân vật khác.',
    ST_E_KEY_PRESSED: 'phím %1 được bấm?', ST_E_KEY_PRESSED_TIP: 'Đúng khi phím đang được giữ.',
    ST_E_MOUSE_DOWN: 'chuột được nhấn?', ST_E_MOUSE_DOWN_TIP: 'Đúng khi đang bấm chuột trên sân khấu.',
    ST_E_MOUSE_X: 'tọa độ x chuột', ST_E_MOUSE_X_TIP: 'Vị trí ngang của con trỏ chuột.',
    ST_E_MOUSE_Y: 'tọa độ y chuột', ST_E_MOUSE_Y_TIP: 'Vị trí dọc của con trỏ chuột.',
    ST_E_DISTANCE_TO: 'khoảng cách đến %1', ST_E_DISTANCE_TO_TIP: 'Cách con trỏ chuột / nhân vật bao nhiêu bước.',
    ST_E_TIMER: 'đồng hồ bấm giờ', ST_E_TIMER_TIP: 'Số giây kể từ khi bấm Chạy (hoặc đặt lại đồng hồ).',
    ST_RESET_TIMER: 'đặt lại đồng hồ bấm giờ', ST_RESET_TIMER_TIP: 'Đồng hồ bấm giờ đếm lại từ 0.',
    ST_E_JOIN: 'kết hợp %1 %2', ST_E_JOIN_TIP: 'Ghép hai đoạn chữ (hoặc số) thành một.',
    ST_SHOW_VAR: 'hiện biến %1', ST_SHOW_VAR_TIP: 'Hiện giá trị của biến ở góc sân khấu.',
    ST_HIDE_VAR: 'ẩn biến %1', ST_HIDE_VAR_TIP: 'Ẩn ô hiện giá trị của biến.',
    ST_PEN_DOWN: 'đặt bút', ST_PEN_DOWN_TIP: 'Từ giờ đi đến đâu vẽ đến đó.',
    ST_PEN_UP: 'nhấc bút', ST_PEN_UP_TIP: 'Thôi vẽ khi di chuyển.',
    ST_PEN_COLOR: 'đặt màu bút thành %1', ST_PEN_COLOR_TIP: 'Chọn màu nét vẽ.',
    ST_PEN_SIZE: 'đặt kích thước bút thành %1', ST_PEN_SIZE_TIP: 'Độ to của nét vẽ.',
    ST_PEN_CLEAR: 'xóa tất cả', ST_PEN_CLEAR_TIP: 'Xóa mọi nét vẽ trên sân khấu.',
    ST_CAT_MYBLOCKS: 'Khối của tôi', ST_CAT_MUSIC: 'Âm nhạc', ST_STOP_OTHER: 'các kịch bản khác trong nhân vật', ST_T_STAGE: 'Sân khấu', ST_COSTUME_N: 'trang phục',
    // phần mở rộng (bản 2.21.0-beta.8)
    ST_CAT_TTS: 'Văn bản thành Tiếng nói', ST_CAT_VIDEO: 'Cảm biến Video', ST_CAT_MAKEY: 'Makey Makey',
    ST_HAT_VIDEO_MOTION: 'khi chuyển động video > %1', ST_HAT_VIDEO_MOTION_TIP: 'Chạy khi camera thấy chuyển động nhiều hơn số này (0–100).',
    ST_HAT_MAKEY_KEY: 'khi bấm phím %1', ST_HAT_MAKEY_KEY_TIP: 'Chạy khi bấm phím (hoặc chạm vào dây nối của bo mạch Makey Makey).',
    ST_HAT_MAKEY_SEQ: 'khi bấm %1 theo thứ tự', ST_HAT_MAKEY_SEQ_TIP: 'Chạy khi bấm các phím mũi tên đúng theo thứ tự này.',
    ST_TTS_SPEAK: 'nói %1', ST_TTS_SPEAK_TIP: 'Máy đọc to câu này, đọc xong mới chạy khối tiếp theo.',
    ST_TTS_VOICE: 'đặt giọng thành %1', ST_TTS_VOICE_TIP: 'Chọn giọng đọc.',
    ST_TTS_LANG: 'đặt ngôn ngữ thành %1', ST_TTS_LANG_TIP: 'Chọn ngôn ngữ để đọc.',
    ST_TTSV_ALTO: 'nữ trầm', ST_TTSV_TENOR: 'nam cao', ST_TTSV_SQUEAK: 'chút chít', ST_TTSV_GIANT: 'khổng lồ', ST_TTSV_KITTEN: 'mèo con',
    ST_TTSL_VI: 'Tiếng Việt', ST_TTSL_EN: 'Tiếng Anh', ST_TTSL_ZH: 'Tiếng Trung', ST_TTSL_JA: 'Tiếng Nhật', ST_TTSL_KO: 'Tiếng Hàn', ST_TTSL_FR: 'Tiếng Pháp', ST_TTSL_DE: 'Tiếng Đức', ST_TTSL_ES: 'Tiếng Tây Ban Nha', ST_TTSL_RU: 'Tiếng Nga', ST_TTSL_TH: 'Tiếng Thái',
    ST_VIDEO_TOGGLE: 'đặt video %1', ST_VIDEO_TOGGLE_TIP: 'Bật / tắt camera hiện trên sân khấu.',
    ST_VIDEO_TRANSPARENCY: 'đặt độ trong suốt video thành %1', ST_VIDEO_TRANSPARENCY_TIP: '0 = rõ nhất, 100 = trong suốt hẳn.',
    ST_VSTATE_OFF: 'tắt', ST_VSTATE_ON: 'bật', ST_VSTATE_FLIPPED: 'bật lật ngang',
    ST_E_VIDEO_SENSE: 'video %1 trên %2', ST_E_VIDEO_SENSE_TIP: 'Độ chuyển động (0–100) hoặc hướng chuyển động mà camera thấy.',
    ST_VATTR_MOTION: 'chuyển động', ST_VATTR_DIRECTION: 'hướng', ST_VSUB_SPRITE: 'nhân vật', ST_VSUB_STAGE: 'sân khấu',
    ST_E_MAKEY_PRESSED: 'phím %1 được bấm?', ST_E_MAKEY_PRESSED_TIP: 'Đúng khi phím này đang được bấm.',
    ST_LIST_DEFAULT: 'danh sách', ST_NEW_LIST: 'Tạo danh sách',
    ST_FX_COLOR: 'màu', ST_FX_FISHEYE: 'mắt cá', ST_FX_WHIRL: 'xoáy', ST_FX_PIXELATE: 'pixel hóa', ST_FX_MOSAIC: 'khảm', ST_FX_BRIGHTNESS: 'độ sáng', ST_FX_GHOST: 'bóng ma',
    ST_LAYER_FRONT: 'trên cùng', ST_LAYER_BACK: 'dưới cùng', ST_LAYER_FORWARD: 'lên trên', ST_LAYER_BACKWARD: 'xuống dưới',
    ST_NN_NUMBER: 'số', ST_NN_NAME: 'tên', ST_SFX_PITCH: 'cao độ', ST_SFX_PAN: 'trái – phải', ST_GT_LOUDNESS: 'độ ồn', ST_GT_TIMER: 'đồng hồ bấm giờ',
    ST_DRAG_DRAGGABLE: 'kéo được', ST_DRAG_NOT_DRAGGABLE: 'không kéo được',
    ST_PROP_X_POSITION: 'tọa độ x', ST_PROP_Y_POSITION: 'tọa độ y', ST_PROP_DIRECTION: 'hướng', ST_PROP_COSTUME__: 'số trang phục', ST_PROP_COSTUME_NAME: 'tên trang phục', ST_PROP_SIZE: 'kích thước', ST_PROP_VOLUME: 'âm lượng', ST_PROP_BACKDROP__: 'số phông nền', ST_PROP_BACKDROP_NAME: 'tên phông nền',
    ST_CUR_YEAR: 'năm', ST_CUR_MONTH: 'tháng', ST_CUR_DATE: 'ngày', ST_CUR_DAYOFWEEK: 'thứ trong tuần', ST_CUR_HOUR: 'giờ', ST_CUR_MINUTE: 'phút', ST_CUR_SECOND: 'giây',
    ST_MOP_ABS: 'giá trị tuyệt đối', ST_MOP_FLOOR: 'làm tròn xuống', ST_MOP_CEILING: 'làm tròn lên', ST_MOP_SQRT: 'căn bậc hai', ST_MOP_SIN: 'sin', ST_MOP_COS: 'cos', ST_MOP_TAN: 'tan', ST_MOP_ASIN: 'asin', ST_MOP_ACOS: 'acos', ST_MOP_ATAN: 'atan', ST_MOP_LN: 'ln', ST_MOP_LOG: 'log', ST_MOP_E__: 'e ^', ST_MOP_10__: '10 ^',
    ST_PP_COLOR: 'màu', ST_PP_SATURATION: 'độ bão hòa', ST_PP_BRIGHTNESS: 'độ sáng', ST_PP_TRANSPARENCY: 'độ trong suốt',
    ST_DRUM_1: '(1) Trống lẫy', ST_DRUM_2: '(2) Trống bass', ST_DRUM_3: '(3) Que gõ', ST_DRUM_4: '(4) Chũm chọe', ST_DRUM_5: '(5) Hi-hat mở', ST_DRUM_6: '(6) Hi-hat đóng', ST_DRUM_7: '(7) Trống lắc tay', ST_DRUM_8: '(8) Vỗ tay', ST_DRUM_9: '(9) Phách gỗ', ST_DRUM_10: '(10) Chuông bò', ST_DRUM_11: '(11) Tam giác', ST_DRUM_12: '(12) Trống bongo', ST_DRUM_13: '(13) Trống conga', ST_DRUM_14: '(14) Trống cabasa', ST_DRUM_15: '(15) Ống guiro', ST_DRUM_16: '(16) Máy rung', ST_DRUM_17: '(17) Trống cuíca', ST_DRUM_18: '(18) Âm trống dội',
    ST_INST_1: '(1) Piano', ST_INST_2: '(2) Piano điện', ST_INST_3: '(3) Đàn organ', ST_INST_4: '(4) Ghi-ta', ST_INST_5: '(5) Ghi-ta điện', ST_INST_6: '(6) Đàn bass', ST_INST_7: '(7) Pizzicato', ST_INST_8: '(8) Đàn cello', ST_INST_9: '(9) Kèn trombone', ST_INST_10: '(10) Kèn clarinet', ST_INST_11: '(11) Kèn saxophone', ST_INST_12: '(12) Sáo', ST_INST_13: '(13) Sáo gỗ', ST_INST_14: '(14) Kèn bassoon', ST_INST_15: '(15) Hợp xướng', ST_INST_16: '(16) Đàn rung', ST_INST_17: '(17) Hộp nhạc', ST_INST_18: '(18) Trống thép', ST_INST_19: '(19) Đàn marimba', ST_INST_20: '(20) Synth chính', ST_INST_21: '(21) Synth đệm',
    ST_HAT_BACKDROP_SWITCH: 'khi phông nền chuyển thành %1', ST_HAT_BACKDROP_SWITCH_TIP: 'Kịch bản bắt đầu khi sân khấu đổi sang phông nền này.',
    ST_HAT_GREATER: 'khi %1 > %2', ST_HAT_GREATER_TIP: 'Kịch bản bắt đầu khi độ ồn hoặc đồng hồ bấm giờ vượt quá số này.',
    ST_SWITCH_COSTUME: 'đổi trang phục thành %1', ST_SWITCH_COSTUME_TIP: 'Đổi sang một trang phục của nhân vật.',
    ST_EFFECT_CHANGE: 'thay đổi hiệu ứng %1 một lượng %2', ST_EFFECT_CHANGE_TIP: 'Màu, mắt cá, xoáy, pixel hóa, khảm, độ sáng, bóng ma.',
    ST_EFFECT_SET: 'đặt hiệu ứng %1 thành %2', ST_EFFECT_SET_TIP: 'Đặt mức của một hiệu ứng hình ảnh.',
    ST_EFFECT_CLEAR: 'bỏ các hiệu ứng đồ họa', ST_EFFECT_CLEAR_TIP: 'Nhân vật trở lại hình gốc.',
    ST_LAYER_GO: 'đi tới lớp %1', ST_LAYER_GO_TIP: 'Đưa nhân vật lên trên cùng hoặc xuống dưới cùng.',
    ST_LAYER_MOVE: 'đi %1 %2 lớp', ST_LAYER_MOVE_TIP: 'Đưa nhân vật lên trên / xuống dưới một số lớp.',
    ST_E_COSTUME_OF: '%1 trang phục', ST_E_COSTUME_OF_TIP: 'Số hoặc tên trang phục đang dùng.',
    ST_E_BACKDROP_OF: '%1 phông nền', ST_E_BACKDROP_OF_TIP: 'Số hoặc tên phông nền đang dùng.',
    ST_STOP_SOUNDS: 'dừng mọi âm thanh', ST_STOP_SOUNDS_TIP: 'Tắt hết âm thanh đang phát.',
    ST_SOUND_EFFECT_CHANGE: 'thay đổi hiệu ứng %1 một lượng %2', ST_SOUND_EFFECT_CHANGE_TIP: 'Cao độ (trầm / bổng) hoặc trái – phải.',
    ST_SOUND_EFFECT_SET: 'đặt hiệu ứng %1 thành %2', ST_SOUND_EFFECT_SET_TIP: 'Đặt mức hiệu ứng âm thanh.',
    ST_SOUND_EFFECTS_CLEAR: 'xóa hiệu ứng âm thanh', ST_SOUND_EFFECTS_CLEAR_TIP: 'Âm thanh trở lại bình thường.',
    ST_VOLUME_CHANGE: 'thay đổi âm lượng một lượng %1', ST_VOLUME_CHANGE_TIP: 'Số dương to hơn, số âm nhỏ hơn.',
    ST_VOLUME_SET: 'đặt âm lượng %1 %%', ST_VOLUME_SET_TIP: 'Âm lượng từ 0% đến 100%.',
    ST_E_VOLUME: 'âm lượng', ST_E_VOLUME_TIP: 'Âm lượng của nhân vật (%).',
    ST_ASK: 'hỏi %1 và đợi', ST_ASK_TIP: 'Hỏi một câu, đợi em gõ câu trả lời.',
    ST_E_ANSWER: 'trả lời', ST_E_ANSWER_TIP: 'Câu trả lời vừa gõ.',
    ST_SET_DRAG: 'đặt chế độ kéo %1', ST_SET_DRAG_TIP: 'Cho phép hay không cho phép kéo nhân vật khi chạy.',
    ST_E_TOUCHING_COLOR: 'đang chạm màu %1 ?', ST_E_TOUCHING_COLOR_TIP: 'Đúng khi nhân vật chạm nét vẽ có màu này.',
    ST_E_COLOR_TOUCHING: 'màu %1 đang chạm %2 ?', ST_E_COLOR_TOUCHING_TIP: 'Đúng khi phần màu này của nhân vật chạm màu kia.',
    ST_E_LOUDNESS: 'độ ồn', ST_E_LOUDNESS_TIP: 'Độ ồn thu được từ micrô (0 nếu không có micrô).',
    ST_E_OF: '%1 của %2', ST_E_OF_TIP: 'Một thông tin của nhân vật khác hoặc của sân khấu.',
    ST_E_CURRENT: '%1 hiện tại', ST_E_CURRENT_TIP: 'Năm, tháng, ngày, giờ… theo đồng hồ máy tính.',
    ST_E_DAYS_SINCE: 'số ngày từ năm 2000', ST_E_DAYS_SINCE_TIP: 'Số ngày kể từ 1/1/2000.',
    ST_E_USERNAME: 'tên đăng nhập', ST_E_USERNAME_TIP: 'Tên của em trong ứng dụng.',
    ST_E_ADD: '%1 + %2', ST_E_ADD_TIP: 'Cộng hai số.', ST_E_SUB: '%1 - %2', ST_E_SUB_TIP: 'Trừ hai số.', ST_E_MUL: '%1 * %2', ST_E_MUL_TIP: 'Nhân hai số.', ST_E_DIV: '%1 / %2', ST_E_DIV_TIP: 'Chia hai số.',
    ST_E_RANDOM: 'lấy ngẫu nhiên từ %1 đến %2', ST_E_RANDOM_TIP: 'Một số ngẫu nhiên trong khoảng.',
    ST_E_GT: '%1 > %2', ST_E_GT_TIP: 'Đúng khi số trước lớn hơn.', ST_E_LT: '%1 < %2', ST_E_LT_TIP: 'Đúng khi số trước nhỏ hơn.', ST_E_EQ: '%1 = %2', ST_E_EQ_TIP: 'Đúng khi hai giá trị bằng nhau.',
    ST_E_AND: '%1 và %2', ST_E_AND_TIP: 'Đúng khi cả hai điều kiện đúng.', ST_E_OR: '%1 hoặc %2', ST_E_OR_TIP: 'Đúng khi có ít nhất một điều kiện đúng.', ST_E_NOT: 'không phải %1', ST_E_NOT_TIP: 'Đảo đúng thành sai và ngược lại.',
    ST_E_LETTER: 'ký tự thứ %1 của %2', ST_E_LETTER_TIP: 'Một chữ cái của chuỗi (bắt đầu từ 1).',
    ST_E_LENGTH: 'độ dài của %1', ST_E_LENGTH_TIP: 'Số chữ cái của chuỗi.',
    ST_E_CONTAINS: '%1 chứa %2 ?', ST_E_CONTAINS_TIP: 'Đúng khi chuỗi có chứa phần chữ này.',
    ST_E_MOD: '%1 chia lấy dư %2', ST_E_MOD_TIP: 'Số dư của phép chia.',
    ST_E_ROUND: 'làm tròn %1', ST_E_ROUND_TIP: 'Làm tròn tới số nguyên gần nhất.',
    ST_E_MATHOP: '%1 của %2', ST_E_MATHOP_TIP: 'Hàm toán học (góc tính bằng độ).',
    ST_LIST_ADD: 'thêm %1 vào %2', ST_LIST_ADD_TIP: 'Thêm một phần tử vào cuối danh sách.',
    ST_LIST_DELETE: 'xóa %1 của %2', ST_LIST_DELETE_TIP: 'Xóa phần tử ở vị trí này.',
    ST_LIST_CLEAR: 'xóa tất cả của %1', ST_LIST_CLEAR_TIP: 'Làm danh sách trống.',
    ST_LIST_INSERT: 'chèn %1 tại %2 của %3', ST_LIST_INSERT_TIP: 'Chèn phần tử vào vị trí này.',
    ST_LIST_REPLACE: 'thay thế mục %1 của %2 bằng %3', ST_LIST_REPLACE_TIP: 'Thay một phần tử.',
    ST_LIST_SHOW: 'hiện danh sách %1', ST_LIST_SHOW_TIP: 'Hiện danh sách trên sân khấu.',
    ST_LIST_HIDE: 'ẩn danh sách %1', ST_LIST_HIDE_TIP: 'Ẩn danh sách.',
    ST_E_LIST_ITEM: 'mục %1 của %2', ST_E_LIST_ITEM_TIP: 'Lấy phần tử ở vị trí này (bắt đầu từ 1).',
    ST_E_LIST_INDEX: 'mục # của %1 trong %2', ST_E_LIST_INDEX_TIP: 'Vị trí đầu tiên của phần tử (0 nếu không có).',
    ST_E_LIST_LENGTH: 'độ dài của %1', ST_E_LIST_LENGTH_TIP: 'Số phần tử của danh sách.',
    ST_E_LIST_CONTAINS: '%1 chứa %2 ?', ST_E_LIST_CONTAINS_TIP: 'Đúng khi danh sách có phần tử này.',
    ST_E_LIST_GET: '%1', ST_E_LIST_GET_TIP: 'Mọi phần tử của danh sách.',
    ST_STAMP: 'đóng dấu', ST_STAMP_TIP: 'In hình nhân vật lên sân khấu (như nét vẽ).',
    ST_PEN_PARAM_CHANGE: 'thay đổi %1 của bút một lượng %2', ST_PEN_PARAM_CHANGE_TIP: 'Màu, độ bão hòa, độ sáng, độ trong suốt của nét bút.',
    ST_PEN_PARAM_SET: 'đặt %1 của bút thành %2', ST_PEN_PARAM_SET_TIP: 'Đặt màu, độ bão hòa, độ sáng, độ trong suốt (0–100).',
    ST_PEN_SIZE_CHANGE: 'thay đổi kích thước bút một lượng %1', ST_PEN_SIZE_CHANGE_TIP: 'Nét to hơn hoặc nhỏ hơn.',
    ST_DRUM: 'chơi trống %1 trong %2 nhịp', ST_DRUM_TIP: 'Chơi một tiếng trống.',
    ST_REST: 'nghỉ trong %1 nhịp', ST_REST_TIP: 'Im lặng một lúc.',
    ST_NOTE: 'chơi nốt %1 trong %2 nhịp', ST_NOTE_TIP: 'Chơi một nốt nhạc (60 = Đô giữa).',
    ST_INSTRUMENT: 'đặt nhạc cụ là %1', ST_INSTRUMENT_TIP: 'Chọn nhạc cụ cho các nốt sau.',
    ST_TEMPO_SET: 'đặt nhịp độ là %1', ST_TEMPO_SET_TIP: 'Số nhịp mỗi phút.',
    ST_TEMPO_CHANGE: 'thay đổi nhịp độ một lượng %1', ST_TEMPO_CHANGE_TIP: 'Nhanh hơn hoặc chậm hơn.',
    ST_E_TEMPO: 'nhịp độ', ST_E_TEMPO_TIP: 'Số nhịp mỗi phút.',
  },
  en: {
    ST_CAT_MOTION: 'Motion', ST_CAT_LOOKS: 'Looks', ST_CAT_SOUND: 'Sound', ST_CAT_EVENTS: 'Events', ST_CAT_CONTROL: 'Control',
    ST_CAT_SENSING: 'Sensing', ST_CAT_OPERATORS: 'Operators', ST_CAT_VARIABLES: 'Variables', ST_CAT_PEN: 'Pen',
    ST_VAR_DEFAULT: 'score', ST_NEW_VARIABLE: 'Make a variable',
    ST_T_RANDOM: 'random position', ST_T_MOUSE: 'mouse pointer', ST_T_EDGE: 'stage edge', ST_T_MYSELF: 'myself',
    ST_KEY_SPACE: 'space', ST_KEY_LEFT: 'left arrow', ST_KEY_RIGHT: 'right arrow', ST_KEY_UP: 'up arrow', ST_KEY_DOWN: 'down arrow',
    ST_BG_BLANK: 'Blank', ST_BG_GRID: 'Coordinate grid', ST_BG_SKY: 'Sky', ST_BG_PARK: 'Park', ST_BG_SEA: 'Under the sea', ST_BG_SPACE: 'Space', ST_BG_CITY: 'City',
    ST_BG_FOREST: 'Forest', ST_BG_BEACH: 'Beach', ST_BG_DESERT: 'Desert', ST_BG_SNOW: 'Snowland', ST_BG_CASTLE: 'Castle', ST_BG_CLASSROOM: 'Classroom', ST_BG_NIGHT: 'Moonlit night', ST_BG_STADIUM: 'Football field',
    ST_SOUND_POP: 'Pop', ST_SOUND_DING: 'Ding', ST_SOUND_BOING: 'Boing', ST_SOUND_DRUM: 'Drum', ST_SOUND_LASER: 'Laser', ST_SOUND_WIN: 'Victory',
    ST_ROT_LR: 'left–right', ST_ROT_ALL: 'all around', ST_ROT_NONE: "don't rotate",
    ST_STOP_ALL: 'all', ST_STOP_THIS: 'this script',
    ST_HAT_FLAG: 'when %1 clicked', ST_HAT_FLAG_TIP: 'The script starts when you press Run.',
    ST_HAT_KEY: 'when %1 pressed', ST_HAT_KEY_TIP: 'The script starts each time this key is pressed.',
    ST_HAT_CLICK: 'when this character clicked', ST_HAT_CLICK_TIP: 'The script starts when you click (or tap) the character.',
    ST_HAT_RECEIVE: 'when I receive %1', ST_HAT_RECEIVE_TIP: 'The script starts when a message with this name is broadcast.',
    ST_HAT_CLONE: 'when I start as a clone', ST_HAT_CLONE_TIP: 'Each new clone runs this script.',
    ST_MOVE: 'move %1 steps', ST_MOVE_TIP: 'Move the way the character faces.',
    ST_TURN_RIGHT: 'turn ↻ %1 degrees', ST_TURN_RIGHT_TIP: 'Turn clockwise.',
    ST_TURN_LEFT: 'turn ↺ %1 degrees', ST_TURN_LEFT_TIP: 'Turn anticlockwise.',
    ST_GOTO_XY: 'go to x: %1 y: %2', ST_GOTO_XY_TIP: 'Jump to a point. The centre of the stage is x: 0 y: 0.',
    ST_GOTO: 'go to %1', ST_GOTO_TIP: 'Jump to a random position, the mouse pointer or another character.',
    ST_GLIDE_XY: 'glide %1 secs to x: %2 y: %3', ST_GLIDE_XY_TIP: 'Slide smoothly to a point.',
    ST_GLIDE_TO: 'glide %1 secs to %2', ST_GLIDE_TO_TIP: 'Slide smoothly to a random position, the mouse or a character.',
    ST_POINT_DIR: 'point in direction %1', ST_POINT_DIR_TIP: '90 = right, -90 = left, 0 = up, 180 = down.',
    ST_POINT_TOWARDS: 'point towards %1', ST_POINT_TOWARDS_TIP: 'Face the mouse pointer or a character.',
    ST_CHANGE_X: 'change x by %1', ST_CHANGE_X_TIP: 'Positive goes right, negative goes left.',
    ST_SET_X: 'set x to %1', ST_SET_X_TIP: 'Set the horizontal position (-240 to 240).',
    ST_CHANGE_Y: 'change y by %1', ST_CHANGE_Y_TIP: 'Positive goes up, negative goes down.',
    ST_SET_Y: 'set y to %1', ST_SET_Y_TIP: 'Set the vertical position (-180 to 180).',
    ST_BOUNCE: 'if on edge, bounce', ST_BOUNCE_TIP: 'Turn around when touching the edge of the stage.',
    ST_ROTATION_STYLE: 'set rotation style %1', ST_ROTATION_STYLE_TIP: '"left–right": the character only flips sideways, never upside down.',
    ST_E_X: 'x position', ST_E_X_TIP: 'Horizontal position.',
    ST_E_Y: 'y position', ST_E_Y_TIP: 'Vertical position.',
    ST_E_DIRECTION: 'direction', ST_E_DIRECTION_TIP: 'The direction the character faces (degrees).',
    ST_SAY_SECS: 'say %1 for %2 seconds', ST_SAY_SECS_TIP: 'Show a speech bubble, then hide it.',
    ST_SAY: 'say %1', ST_SAY_TIP: 'Show a speech bubble (say nothing to hide it).',
    ST_THINK_SECS: 'think %1 for %2 seconds', ST_THINK_SECS_TIP: 'Show a thought bubble, then hide it.',
    ST_THINK: 'think %1', ST_THINK_TIP: 'Show a thought bubble.',
    ST_COSTUME: 'switch to costume number %1', ST_COSTUME_TIP: 'Each character has one or more costumes.',
    ST_NEXT_COSTUME: 'next costume', ST_NEXT_COSTUME_TIP: 'Switch to the next costume — keep switching to animate.',
    ST_BACKDROP: 'switch backdrop to %1', ST_BACKDROP_TIP: 'Change the stage background.',
    ST_NEXT_BACKDROP: 'next backdrop', ST_NEXT_BACKDROP_TIP: 'Switch to the next backdrop.',
    ST_CHANGE_SIZE: 'change size by %1', ST_CHANGE_SIZE_TIP: 'Positive grows, negative shrinks.',
    ST_SET_SIZE: 'set size to %1 %%', ST_SET_SIZE_TIP: '100% is the original size.',
    ST_SHOW: 'show', ST_SHOW_TIP: 'Make the character visible.',
    ST_HIDE: 'hide', ST_HIDE_TIP: 'Hide the character.',
    ST_FRONT: 'go to front layer', ST_FRONT_TIP: 'Draw the character on top of the others.',
    ST_E_COSTUME_NUMBER: 'costume number', ST_E_COSTUME_NUMBER_TIP: 'The number of the current costume.',
    ST_E_SIZE: 'size', ST_E_SIZE_TIP: 'Current size (%).',
    ST_PLAY: 'play sound %1', ST_PLAY_TIP: 'Start a sound and keep going.',
    ST_PLAY_WAIT: 'play sound %1 until done', ST_PLAY_WAIT_TIP: 'Play a sound and wait until it ends.',
    ST_BROADCAST: 'broadcast %1', ST_BROADCAST_TIP: 'Every "when I receive" script with this name starts.',
    ST_BROADCAST_WAIT: 'broadcast %1 and wait', ST_BROADCAST_WAIT_TIP: 'Broadcast, then wait until the receiving scripts finish.',
    ST_WAIT: 'wait %1 seconds', ST_WAIT_TIP: 'Pause for a while, then go on.',
    ST_REPEAT: 'repeat %1', ST_REPEAT_TIP: 'Run the blocks inside several times.',
    ST_FOREVER: 'forever', ST_FOREVER_TIP: 'Run the blocks inside until Stop is pressed.',
    ST_IF: 'if %1 then', ST_IF_TIP: 'Run the blocks inside only when the condition is true.',
    ST_IF_ELSE: 'if %1 then', ST_IF_ELSE_ELSE: 'else', ST_IF_ELSE_TIP: 'True runs the top part, false runs the bottom part.',
    ST_WAIT_UNTIL: 'wait until %1', ST_WAIT_UNTIL_TIP: 'Wait until the condition is true.',
    ST_REPEAT_UNTIL: 'repeat until %1', ST_REPEAT_UNTIL_TIP: 'Repeat until the condition is true.',
    ST_STOP: 'stop %1', ST_STOP_TIP: 'Stop everything, or only this script.',
    ST_CREATE_CLONE: 'create clone of %1', ST_CREATE_CLONE_TIP: 'Make an identical copy of a character.',
    ST_DELETE_CLONE: 'delete this clone', ST_DELETE_CLONE_TIP: 'Delete the clone running this script.',
    ST_E_TOUCHING: 'touching %1?', ST_E_TOUCHING_TIP: 'True when touching the mouse pointer, the stage edge or another character.',
    ST_E_KEY_PRESSED: 'key %1 pressed?', ST_E_KEY_PRESSED_TIP: 'True while the key is held down.',
    ST_E_MOUSE_DOWN: 'mouse down?', ST_E_MOUSE_DOWN_TIP: 'True while the mouse is pressed on the stage.',
    ST_E_MOUSE_X: 'mouse x', ST_E_MOUSE_X_TIP: 'Horizontal position of the mouse pointer.',
    ST_E_MOUSE_Y: 'mouse y', ST_E_MOUSE_Y_TIP: 'Vertical position of the mouse pointer.',
    ST_E_DISTANCE_TO: 'distance to %1', ST_E_DISTANCE_TO_TIP: 'How many steps to the mouse pointer / a character.',
    ST_E_TIMER: 'timer', ST_E_TIMER_TIP: 'Seconds since Run was pressed (or the timer was reset).',
    ST_RESET_TIMER: 'reset timer', ST_RESET_TIMER_TIP: 'The timer counts again from 0.',
    ST_E_JOIN: 'join %1 %2', ST_E_JOIN_TIP: 'Put two pieces of text (or numbers) together.',
    ST_SHOW_VAR: 'show variable %1', ST_SHOW_VAR_TIP: 'Show the variable value in the corner of the stage.',
    ST_HIDE_VAR: 'hide variable %1', ST_HIDE_VAR_TIP: 'Hide the variable display.',
    ST_PEN_DOWN: 'pen down', ST_PEN_DOWN_TIP: 'Draw wherever the character moves.',
    ST_PEN_UP: 'pen up', ST_PEN_UP_TIP: 'Stop drawing while moving.',
    ST_PEN_COLOR: 'set pen colour to %1', ST_PEN_COLOR_TIP: 'Choose the line colour.',
    ST_PEN_SIZE: 'set pen size to %1', ST_PEN_SIZE_TIP: 'How thick the line is.',
    ST_PEN_CLEAR: 'erase all', ST_PEN_CLEAR_TIP: 'Erase every pen line on the stage.',
    ST_CAT_MYBLOCKS: 'My Blocks', ST_CAT_MUSIC: 'Music', ST_STOP_OTHER: 'other scripts in sprite', ST_T_STAGE: 'Stage', ST_COSTUME_N: 'costume',
    // extensions
    ST_CAT_TTS: 'Text to Speech', ST_CAT_VIDEO: 'Video Sensing', ST_CAT_MAKEY: 'Makey Makey',
    ST_HAT_VIDEO_MOTION: 'when video motion > %1', ST_HAT_VIDEO_MOTION_TIP: 'Runs when the camera sees more motion than this (0–100).',
    ST_HAT_MAKEY_KEY: 'when %1 key pressed', ST_HAT_MAKEY_KEY_TIP: 'Runs when the key is pressed (or a Makey Makey wire is touched).',
    ST_HAT_MAKEY_SEQ: 'when %1 pressed in order', ST_HAT_MAKEY_SEQ_TIP: 'Runs when the arrow keys are pressed in this order.',
    ST_TTS_SPEAK: 'speak %1', ST_TTS_SPEAK_TIP: 'Reads the text aloud, then continues.',
    ST_TTS_VOICE: 'set voice to %1', ST_TTS_VOICE_TIP: 'Chooses the voice.',
    ST_TTS_LANG: 'set language to %1', ST_TTS_LANG_TIP: 'Chooses the language to speak.',
    ST_TTSV_ALTO: 'alto', ST_TTSV_TENOR: 'tenor', ST_TTSV_SQUEAK: 'squeak', ST_TTSV_GIANT: 'giant', ST_TTSV_KITTEN: 'kitten',
    ST_TTSL_VI: 'Vietnamese', ST_TTSL_EN: 'English', ST_TTSL_ZH: 'Chinese', ST_TTSL_JA: 'Japanese', ST_TTSL_KO: 'Korean', ST_TTSL_FR: 'French', ST_TTSL_DE: 'German', ST_TTSL_ES: 'Spanish', ST_TTSL_RU: 'Russian', ST_TTSL_TH: 'Thai',
    ST_VIDEO_TOGGLE: 'turn video %1', ST_VIDEO_TOGGLE_TIP: 'Turns the camera picture on the stage on or off.',
    ST_VIDEO_TRANSPARENCY: 'set video transparency to %1', ST_VIDEO_TRANSPARENCY_TIP: '0 = clearest, 100 = invisible.',
    ST_VSTATE_OFF: 'off', ST_VSTATE_ON: 'on', ST_VSTATE_FLIPPED: 'on flipped',
    ST_E_VIDEO_SENSE: 'video %1 on %2', ST_E_VIDEO_SENSE_TIP: 'How much motion (0–100) or which direction the camera sees.',
    ST_VATTR_MOTION: 'motion', ST_VATTR_DIRECTION: 'direction', ST_VSUB_SPRITE: 'sprite', ST_VSUB_STAGE: 'stage',
    ST_E_MAKEY_PRESSED: '%1 key pressed?', ST_E_MAKEY_PRESSED_TIP: 'True while this key is pressed.',
    ST_LIST_DEFAULT: 'list', ST_NEW_LIST: 'Make a List',
    ST_FX_COLOR: 'color', ST_FX_FISHEYE: 'fisheye', ST_FX_WHIRL: 'whirl', ST_FX_PIXELATE: 'pixelate', ST_FX_MOSAIC: 'mosaic', ST_FX_BRIGHTNESS: 'brightness', ST_FX_GHOST: 'ghost',
    ST_LAYER_FRONT: 'front', ST_LAYER_BACK: 'back', ST_LAYER_FORWARD: 'forward', ST_LAYER_BACKWARD: 'backward',
    ST_NN_NUMBER: 'number', ST_NN_NAME: 'name', ST_SFX_PITCH: 'pitch', ST_SFX_PAN: 'pan left/right', ST_GT_LOUDNESS: 'loudness', ST_GT_TIMER: 'timer',
    ST_DRAG_DRAGGABLE: 'draggable', ST_DRAG_NOT_DRAGGABLE: 'not draggable',
    ST_PROP_X_POSITION: 'x position', ST_PROP_Y_POSITION: 'y position', ST_PROP_DIRECTION: 'direction', ST_PROP_COSTUME__: 'costume #', ST_PROP_COSTUME_NAME: 'costume name', ST_PROP_SIZE: 'size', ST_PROP_VOLUME: 'volume', ST_PROP_BACKDROP__: 'backdrop #', ST_PROP_BACKDROP_NAME: 'backdrop name',
    ST_CUR_YEAR: 'year', ST_CUR_MONTH: 'month', ST_CUR_DATE: 'date', ST_CUR_DAYOFWEEK: 'day of week', ST_CUR_HOUR: 'hour', ST_CUR_MINUTE: 'minute', ST_CUR_SECOND: 'second',
    ST_MOP_ABS: 'abs', ST_MOP_FLOOR: 'floor', ST_MOP_CEILING: 'ceiling', ST_MOP_SQRT: 'sqrt', ST_MOP_SIN: 'sin', ST_MOP_COS: 'cos', ST_MOP_TAN: 'tan', ST_MOP_ASIN: 'asin', ST_MOP_ACOS: 'acos', ST_MOP_ATAN: 'atan', ST_MOP_LN: 'ln', ST_MOP_LOG: 'log', ST_MOP_E__: 'e ^', ST_MOP_10__: '10 ^',
    ST_PP_COLOR: 'color', ST_PP_SATURATION: 'saturation', ST_PP_BRIGHTNESS: 'brightness', ST_PP_TRANSPARENCY: 'transparency',
    ST_DRUM_1: '(1) Snare Drum', ST_DRUM_2: '(2) Bass Drum', ST_DRUM_3: '(3) Side Stick', ST_DRUM_4: '(4) Crash Cymbal', ST_DRUM_5: '(5) Open Hi-Hat', ST_DRUM_6: '(6) Closed Hi-Hat', ST_DRUM_7: '(7) Tambourine', ST_DRUM_8: '(8) Hand Clap', ST_DRUM_9: '(9) Claves', ST_DRUM_10: '(10) Wood Block', ST_DRUM_11: '(11) Cowbell', ST_DRUM_12: '(12) Triangle', ST_DRUM_13: '(13) Bongo', ST_DRUM_14: '(14) Conga', ST_DRUM_15: '(15) Cabasa', ST_DRUM_16: '(16) Guiro', ST_DRUM_17: '(17) Vibraslap', ST_DRUM_18: '(18) Cuica',
    ST_INST_1: '(1) Piano', ST_INST_2: '(2) Electric Piano', ST_INST_3: '(3) Organ', ST_INST_4: '(4) Guitar', ST_INST_5: '(5) Electric Guitar', ST_INST_6: '(6) Bass', ST_INST_7: '(7) Pizzicato', ST_INST_8: '(8) Cello', ST_INST_9: '(9) Trombone', ST_INST_10: '(10) Clarinet', ST_INST_11: '(11) Saxophone', ST_INST_12: '(12) Flute', ST_INST_13: '(13) Wooden Flute', ST_INST_14: '(14) Bassoon', ST_INST_15: '(15) Choir', ST_INST_16: '(16) Vibraphone', ST_INST_17: '(17) Music Box', ST_INST_18: '(18) Steel Drum', ST_INST_19: '(19) Marimba', ST_INST_20: '(20) Synth Lead', ST_INST_21: '(21) Synth Pad',
    ST_HAT_BACKDROP_SWITCH: 'when backdrop switches to %1', ST_HAT_BACKDROP_SWITCH_TIP: 'Runs when the stage switches to this backdrop.',
    ST_HAT_GREATER: 'when %1 > %2', ST_HAT_GREATER_TIP: 'Runs when the loudness or the timer goes above this value.',
    ST_SWITCH_COSTUME: 'switch costume to %1', ST_SWITCH_COSTUME_TIP: 'Switches to one of the sprite costumes.',
    ST_EFFECT_CHANGE: 'change %1 effect by %2', ST_EFFECT_CHANGE_TIP: 'color, fisheye, whirl, pixelate, mosaic, brightness, ghost.',
    ST_EFFECT_SET: 'set %1 effect to %2', ST_EFFECT_SET_TIP: 'Sets a graphic effect.',
    ST_EFFECT_CLEAR: 'clear graphic effects', ST_EFFECT_CLEAR_TIP: 'Back to the normal look.',
    ST_LAYER_GO: 'go to %1 layer', ST_LAYER_GO_TIP: 'Moves the sprite to the front or back.',
    ST_LAYER_MOVE: 'go %1 %2 layers', ST_LAYER_MOVE_TIP: 'Moves the sprite forward or backward some layers.',
    ST_E_COSTUME_OF: 'costume %1', ST_E_COSTUME_OF_TIP: 'The current costume number or name.',
    ST_E_BACKDROP_OF: 'backdrop %1', ST_E_BACKDROP_OF_TIP: 'The current backdrop number or name.',
    ST_STOP_SOUNDS: 'stop all sounds', ST_STOP_SOUNDS_TIP: 'Stops every sound.',
    ST_SOUND_EFFECT_CHANGE: 'change %1 effect by %2', ST_SOUND_EFFECT_CHANGE_TIP: 'Pitch or pan left/right.',
    ST_SOUND_EFFECT_SET: 'set %1 effect to %2', ST_SOUND_EFFECT_SET_TIP: 'Sets a sound effect.',
    ST_SOUND_EFFECTS_CLEAR: 'clear sound effects', ST_SOUND_EFFECTS_CLEAR_TIP: 'Sounds go back to normal.',
    ST_VOLUME_CHANGE: 'change volume by %1', ST_VOLUME_CHANGE_TIP: 'Positive is louder, negative is quieter.',
    ST_VOLUME_SET: 'set volume to %1 %%', ST_VOLUME_SET_TIP: 'Volume from 0% to 100%.',
    ST_E_VOLUME: 'volume', ST_E_VOLUME_TIP: 'The sprite volume (%).',
    ST_ASK: 'ask %1 and wait', ST_ASK_TIP: 'Asks a question and waits for the typed answer.',
    ST_E_ANSWER: 'answer', ST_E_ANSWER_TIP: 'The latest answer.',
    ST_SET_DRAG: 'set drag mode %1', ST_SET_DRAG_TIP: 'Allow or forbid dragging the sprite while running.',
    ST_E_TOUCHING_COLOR: 'touching color %1 ?', ST_E_TOUCHING_COLOR_TIP: 'True when the sprite touches pen lines of this color.',
    ST_E_COLOR_TOUCHING: 'color %1 is touching %2 ?', ST_E_COLOR_TOUCHING_TIP: 'True when this color of the sprite touches the other color.',
    ST_E_LOUDNESS: 'loudness', ST_E_LOUDNESS_TIP: 'Loudness from the microphone (0 without a microphone).',
    ST_E_OF: '%1 of %2', ST_E_OF_TIP: 'A value of another sprite or of the stage.',
    ST_E_CURRENT: 'current %1', ST_E_CURRENT_TIP: 'Year, month, date, hour… from the computer clock.',
    ST_E_DAYS_SINCE: 'days since 2000', ST_E_DAYS_SINCE_TIP: 'Days since 1 January 2000.',
    ST_E_USERNAME: 'username', ST_E_USERNAME_TIP: 'Your name in the app.',
    ST_E_ADD: '%1 + %2', ST_E_ADD_TIP: 'Adds two numbers.', ST_E_SUB: '%1 - %2', ST_E_SUB_TIP: 'Subtracts.', ST_E_MUL: '%1 * %2', ST_E_MUL_TIP: 'Multiplies.', ST_E_DIV: '%1 / %2', ST_E_DIV_TIP: 'Divides.',
    ST_E_RANDOM: 'pick random %1 to %2', ST_E_RANDOM_TIP: 'A random number in the range.',
    ST_E_GT: '%1 > %2', ST_E_GT_TIP: 'True when the first is greater.', ST_E_LT: '%1 < %2', ST_E_LT_TIP: 'True when the first is less.', ST_E_EQ: '%1 = %2', ST_E_EQ_TIP: 'True when both are equal.',
    ST_E_AND: '%1 and %2', ST_E_AND_TIP: 'True when both are true.', ST_E_OR: '%1 or %2', ST_E_OR_TIP: 'True when at least one is true.', ST_E_NOT: 'not %1', ST_E_NOT_TIP: 'Turns true into false and back.',
    ST_E_LETTER: 'letter %1 of %2', ST_E_LETTER_TIP: 'A letter of the text (starting at 1).',
    ST_E_LENGTH: 'length of %1', ST_E_LENGTH_TIP: 'Number of letters.',
    ST_E_CONTAINS: '%1 contains %2 ?', ST_E_CONTAINS_TIP: 'True when the text contains this part.',
    ST_E_MOD: '%1 mod %2', ST_E_MOD_TIP: 'The remainder of a division.',
    ST_E_ROUND: 'round %1', ST_E_ROUND_TIP: 'Rounds to the nearest whole number.',
    ST_E_MATHOP: '%1 of %2', ST_E_MATHOP_TIP: 'Math function (angles in degrees).',
    ST_LIST_ADD: 'add %1 to %2', ST_LIST_ADD_TIP: 'Adds an item to the end of the list.',
    ST_LIST_DELETE: 'delete %1 of %2', ST_LIST_DELETE_TIP: 'Deletes the item at this position.',
    ST_LIST_CLEAR: 'delete all of %1', ST_LIST_CLEAR_TIP: 'Empties the list.',
    ST_LIST_INSERT: 'insert %1 at %2 of %3', ST_LIST_INSERT_TIP: 'Inserts an item at this position.',
    ST_LIST_REPLACE: 'replace item %1 of %2 with %3', ST_LIST_REPLACE_TIP: 'Replaces an item.',
    ST_LIST_SHOW: 'show list %1', ST_LIST_SHOW_TIP: 'Shows the list on the stage.',
    ST_LIST_HIDE: 'hide list %1', ST_LIST_HIDE_TIP: 'Hides the list.',
    ST_E_LIST_ITEM: 'item %1 of %2', ST_E_LIST_ITEM_TIP: 'The item at this position (starting at 1).',
    ST_E_LIST_INDEX: 'item # of %1 in %2', ST_E_LIST_INDEX_TIP: 'The first position of the item (0 if missing).',
    ST_E_LIST_LENGTH: 'length of %1', ST_E_LIST_LENGTH_TIP: 'Number of items.',
    ST_E_LIST_CONTAINS: '%1 contains %2 ?', ST_E_LIST_CONTAINS_TIP: 'True when the list has this item.',
    ST_E_LIST_GET: '%1', ST_E_LIST_GET_TIP: 'All items of the list.',
    ST_STAMP: 'stamp', ST_STAMP_TIP: 'Prints the sprite picture on the stage.',
    ST_PEN_PARAM_CHANGE: 'change pen %1 by %2', ST_PEN_PARAM_CHANGE_TIP: 'Color, saturation, brightness or transparency of the pen.',
    ST_PEN_PARAM_SET: 'set pen %1 to %2', ST_PEN_PARAM_SET_TIP: 'Sets color, saturation, brightness or transparency (0–100).',
    ST_PEN_SIZE_CHANGE: 'change pen size by %1', ST_PEN_SIZE_CHANGE_TIP: 'Thicker or thinner lines.',
    ST_DRUM: 'play drum %1 for %2 beats', ST_DRUM_TIP: 'Plays a drum sound.',
    ST_REST: 'rest for %1 beats', ST_REST_TIP: 'Silence for a while.',
    ST_NOTE: 'play note %1 for %2 beats', ST_NOTE_TIP: 'Plays a note (60 = middle C).',
    ST_INSTRUMENT: 'set instrument to %1', ST_INSTRUMENT_TIP: 'Chooses the instrument for the next notes.',
    ST_TEMPO_SET: 'set tempo to %1', ST_TEMPO_SET_TIP: 'Beats per minute.',
    ST_TEMPO_CHANGE: 'change tempo by %1', ST_TEMPO_CHANGE_TIP: 'Faster or slower.',
    ST_E_TEMPO: 'tempo', ST_E_TEMPO_TIP: 'Beats per minute.',
  },
};

// chữ mặc định trong ô nhập của khối mẫu (theo ngôn ngữ)
export function studioTexts(lang) {
  return lang === 'en'
    ? { 'Xin chào!': 'Hello!', 'Hừm…': 'Hmm…', 'xin ': 'hello ', 'chào': 'there' }
    : { 'Xin chào!': 'Xin chào!', 'Hừm…': 'Hừm…', 'xin ': 'xin ', 'chào': 'chào' };
}

// ---------------------------------------------------------------- tên khối (trình soạn bài, điều kiện chấm)
const BUILTIN_LABELS = {
  vi: { math_arithmetic: 'phép tính + − × ÷', math_random_int: 'số ngẫu nhiên', logic_compare: 'so sánh', logic_operation: 'và / hoặc', logic_negate: 'không phải', math_modulo: 'chia lấy dư', math_round: 'làm tròn', variables_set: 'đặt biến', math_change: 'thay đổi biến', variables_get: 'giá trị biến', math_number: 'ô số', text: 'ô chữ', logic_boolean: 'đúng / sai' },
  en: { math_arithmetic: 'arithmetic + − × ÷', math_random_int: 'pick random', logic_compare: 'compare', logic_operation: 'and / or', logic_negate: 'not', math_modulo: 'remainder', math_round: 'round', variables_set: 'set variable', math_change: 'change variable', variables_get: 'variable value', math_number: 'number', text: 'text', logic_boolean: 'true / false' },
};
export function studioBlockLabel(type, lang = 'vi') {
  const M = STUDIO_MSGS[lang] || STUDIO_MSGS.vi;
  const spec = BY_TYPE[type];
  if (spec) {
    const key = spec.kind === 'hat' ? `ST_HAT_${spec.op.toUpperCase()}` : (spec.kind === 'expr' ? `ST_E_${spec.op.toUpperCase()}` : `ST_${spec.op.toUpperCase()}`);
    if (M[key]) return M[key].replace(/%\d+/g, '…').replace(/\s+/g, ' ').trim();
  }
  return (BUILTIN_LABELS[lang] || BUILTIN_LABELS.vi)[type] || type;
}
setStageBlockNamer(studioBlockLabel);
