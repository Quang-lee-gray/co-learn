// Bảng mô tả khối lệnh của sân khấu (Level 2): tên khối, nhóm, các ô nhập. Dùng chung cho:
// định nghĩa khối (giao diện), dạng viết gọn của bài học (compact.js) và bộ chạy (runtime.js).
// Kiểu ô: num | text | bool | stmt | var | field:<danh sách> | target:<loại>
export const STAGE_W = 480;
export const STAGE_H = 360;
export const FPS = 30;

export const KEYS = ['space', 'left', 'right', 'up', 'down', ...'abcdefghijklmnopqrstuvwxyz'.split(''), ...'0123456789'.split('')];
export const PEN_COLORS = ['black', 'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'brown', 'gray', 'white'];
export const PEN_HEX = {
  black: '#212529', red: '#E03131', orange: '#F76707', yellow: '#FAB005', green: '#2F9E44', cyan: '#1098AD',
  blue: '#1C7ED6', purple: '#7048E8', pink: '#E64980', brown: '#8D5524', gray: '#868E96', white: '#FFFFFF',
};
export const ROTATION_STYLES = ['all', 'left-right', 'none'];
// giá trị đặc biệt của ô chọn nhân vật
export const T_RANDOM = '_random_', T_MOUSE = '_mouse_', T_EDGE = '_edge_', T_MYSELF = '_myself_';

// Bản 2.21: bộ khối giống hệt Scratch 3 — khối lõi + tiện ích Bút vẽ + Âm nhạc, đúng thứ tự trong bảng lệnh của Scratch.
// Khối cũ không có trong Scratch (hoặc đã đổi dạng) mang cờ hidden: vẫn chạy được trong dự án cũ nhưng không còn trong bảng lệnh.
export const EFFECTS = ['color', 'fisheye', 'whirl', 'pixelate', 'mosaic', 'brightness', 'ghost'];
export const SOUND_EFFECTS = ['pitch', 'pan'];
export const MATHOPS = ['abs', 'floor', 'ceiling', 'sqrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'e ^', '10 ^'];
export const PEN_PARAMS = ['color', 'saturation', 'brightness', 'transparency'];
export const CURRENT = ['year', 'month', 'date', 'dayofweek', 'hour', 'minute', 'second'];
export const OF_PROPS = ['x position', 'y position', 'direction', 'costume #', 'costume name', 'size', 'volume', 'backdrop #', 'backdrop name'];
export const DRUMS = 18;
export const INSTRUMENTS = 21;
export const T_STAGE = '_stage_';
// Phần mở rộng (bản 2.21.0-beta.8) — như Scratch: Âm nhạc, Bút vẽ, Văn bản thành Tiếng nói, Cảm biến Video, Makey Makey
export const EXTENSIONS = ['music', 'pen', 'tts', 'video', 'makey'];
export const TTS_VOICES = ['alto', 'tenor', 'squeak', 'giant', 'kitten'];
export const TTS_LANGS = ['vi', 'en', 'zh', 'ja', 'ko', 'fr', 'de', 'es', 'ru', 'th'];
export const MAKEY_KEYS = ['space', 'up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'f', 'g'];
export const MAKEY_SEQS = ['left up right', 'right up left', 'left right', 'right left', 'up down', 'down up', 'up right down left', 'up left down right', 'up up down down left right left right'];

// Khối mũ (bắt đầu một kịch bản)
export const HATS = {
  flag: { type: 'st_when_flag', cat: 'events', args: [] },
  key: { type: 'st_when_key', cat: 'events', args: [['KEY', 'field:key', 'space']] },
  click: { type: 'st_when_clicked', cat: 'events', args: [] },
  backdrop_switch: { type: 'st_when_backdrop', cat: 'events', args: [['BACKDROP', 'field:backdrop', 'sky']] },
  greater: { type: 'st_when_greater', cat: 'events', args: [['WHAT', 'field:gtwhat', 'timer'], ['N', 'num', 10]] },
  receive: { type: 'st_when_receive', cat: 'events', args: [['MSG', 'field:msg', 'tin 1']] },
  clone: { type: 'st_when_clone', cat: 'control', args: [] },
  video_motion: { type: 'st_when_video_motion', cat: 'video', args: [['N', 'num', 10]] },
  makey_key: { type: 'st_when_makey_key', cat: 'makey', args: [['KEY', 'field:makeykey', 'space']] },
  makey_seq: { type: 'st_when_makey_seq', cat: 'makey', args: [['SEQ', 'field:makeyseq', 'left up right']] },
};

// Khối lệnh
export const STMTS = {
  move: { cat: 'motion', args: [['STEPS', 'num', 10]] },
  turn_right: { cat: 'motion', args: [['DEG', 'num', 15]] },
  turn_left: { cat: 'motion', args: [['DEG', 'num', 15]] },
  goto: { cat: 'motion', args: [['TARGET', 'target:goto', T_RANDOM]] },
  goto_xy: { cat: 'motion', args: [['X', 'num', 0], ['Y', 'num', 0]] },
  glide_to: { cat: 'motion', args: [['SECS', 'num', 1], ['TARGET', 'target:goto', T_RANDOM]] },
  glide_xy: { cat: 'motion', args: [['SECS', 'num', 1], ['X', 'num', 0], ['Y', 'num', 0]] },
  point_dir: { cat: 'motion', args: [['DIR', 'num', 90]] },
  point_towards: { cat: 'motion', args: [['TARGET', 'target:towards', T_MOUSE]] },
  change_x: { cat: 'motion', args: [['N', 'num', 10]] },
  set_x: { cat: 'motion', args: [['N', 'num', 0]] },
  change_y: { cat: 'motion', args: [['N', 'num', 10]] },
  set_y: { cat: 'motion', args: [['N', 'num', 0]] },
  bounce: { cat: 'motion', args: [] },
  rotation_style: { cat: 'motion', args: [['STYLE', 'field:rotation', 'left-right']] },

  say_secs: { cat: 'looks', args: [['TEXT', 'text', 'Xin chào!'], ['SECS', 'num', 2]] },
  say: { cat: 'looks', args: [['TEXT', 'text', 'Xin chào!']] },
  think_secs: { cat: 'looks', args: [['TEXT', 'text', 'Hừm…'], ['SECS', 'num', 2]] },
  think: { cat: 'looks', args: [['TEXT', 'text', 'Hừm…']] },
  switch_costume: { cat: 'looks', args: [['COSTUME', 'field:costume', '1']] },
  costume: { cat: 'looks', args: [['N', 'num', 1]], hidden: true },
  next_costume: { cat: 'looks', args: [] },
  backdrop: { cat: 'looks', args: [['BACKDROP', 'field:backdrop', 'sky']] },
  next_backdrop: { cat: 'looks', args: [] },
  change_size: { cat: 'looks', args: [['N', 'num', 10]] },
  set_size: { cat: 'looks', args: [['N', 'num', 100]] },
  effect_change: { cat: 'looks', args: [['EFFECT', 'field:effect', 'color'], ['N', 'num', 25]] },
  effect_set: { cat: 'looks', args: [['EFFECT', 'field:effect', 'color'], ['N', 'num', 0]] },
  effect_clear: { cat: 'looks', args: [] },
  show: { cat: 'looks', args: [] },
  hide: { cat: 'looks', args: [] },
  layer_go: { cat: 'looks', args: [['WHERE', 'field:layer', 'front']] },
  front: { cat: 'looks', args: [], hidden: true },
  layer_move: { cat: 'looks', args: [['DIR', 'field:layerdir', 'forward'], ['N', 'num', 1]] },

  play_wait: { cat: 'sound', args: [['SOUND', 'field:sound', 'ding']] },
  play: { cat: 'sound', args: [['SOUND', 'field:sound', 'pop']] },
  stop_sounds: { cat: 'sound', args: [] },
  sound_effect_change: { cat: 'sound', args: [['EFFECT', 'field:soundfx', 'pitch'], ['N', 'num', 10]] },
  sound_effect_set: { cat: 'sound', args: [['EFFECT', 'field:soundfx', 'pitch'], ['N', 'num', 100]] },
  sound_effects_clear: { cat: 'sound', args: [] },
  volume_change: { cat: 'sound', args: [['N', 'num', -10]] },
  volume_set: { cat: 'sound', args: [['N', 'num', 100]] },

  broadcast: { cat: 'events', args: [['MSG', 'field:msg', 'tin 1']] },
  broadcast_wait: { cat: 'events', args: [['MSG', 'field:msg', 'tin 1']] },

  wait: { cat: 'control', args: [['SECS', 'num', 1]] },
  repeat: { cat: 'control', args: [['TIMES', 'num', 10], ['DO', 'stmt']] },
  forever: { cat: 'control', args: [['DO', 'stmt']], last: true },
  if: { cat: 'control', args: [['COND', 'bool'], ['DO', 'stmt']] },
  if_else: { cat: 'control', args: [['COND', 'bool'], ['DO', 'stmt'], ['ELSE', 'stmt']] },
  wait_until: { cat: 'control', args: [['COND', 'bool']] },
  repeat_until: { cat: 'control', args: [['COND', 'bool'], ['DO', 'stmt']] },
  stop: { cat: 'control', args: [['WHAT', 'field:stop', 'all']] },
  create_clone: { cat: 'control', args: [['TARGET', 'target:clone', T_MYSELF]] },
  delete_clone: { cat: 'control', args: [], last: true },

  ask: { cat: 'sensing', args: [['TEXT', 'text', 'Bạn tên là gì?']] },
  set_drag: { cat: 'sensing', args: [['MODE', 'field:drag', 'draggable']] },
  reset_timer: { cat: 'sensing', args: [] },

  show_var: { cat: 'variables', args: [['VAR', 'var']] },
  hide_var: { cat: 'variables', args: [['VAR', 'var']] },
  list_add: { cat: 'variables', args: [['ITEM', 'text', 'táo'], ['LIST', 'list']] },
  list_delete: { cat: 'variables', args: [['N', 'num', 1], ['LIST', 'list']] },
  list_clear: { cat: 'variables', args: [['LIST', 'list']] },
  list_insert: { cat: 'variables', args: [['ITEM', 'text', 'táo'], ['N', 'num', 1], ['LIST', 'list']] },
  list_replace: { cat: 'variables', args: [['N', 'num', 1], ['LIST', 'list'], ['ITEM', 'text', 'táo']] },
  list_show: { cat: 'variables', args: [['LIST', 'list']] },
  list_hide: { cat: 'variables', args: [['LIST', 'list']] },

  pen_clear: { cat: 'pen', args: [] },
  stamp: { cat: 'pen', args: [] },
  pen_down: { cat: 'pen', args: [] },
  pen_up: { cat: 'pen', args: [] },
  pen_color: { cat: 'pen', args: [['COLOR', 'field:color', 'blue']] },
  pen_param_change: { cat: 'pen', args: [['PARAM', 'field:penparam', 'color'], ['N', 'num', 10]] },
  pen_param_set: { cat: 'pen', args: [['PARAM', 'field:penparam', 'color'], ['N', 'num', 50]] },
  pen_size_change: { cat: 'pen', args: [['N', 'num', 1]] },
  pen_size: { cat: 'pen', args: [['N', 'num', 1]] },

  drum: { cat: 'music', args: [['DRUM', 'field:drum', '1'], ['BEATS', 'num', 0.25]] },
  rest: { cat: 'music', args: [['BEATS', 'num', 0.25]] },
  note: { cat: 'music', args: [['NOTE', 'num', 60], ['BEATS', 'num', 0.25]] },
  instrument: { cat: 'music', args: [['INST', 'field:instrument', '1']] },
  tempo_set: { cat: 'music', args: [['N', 'num', 60]] },
  tempo_change: { cat: 'music', args: [['N', 'num', 20]] },
  // ---- Văn bản thành Tiếng nói
  tts_speak: { cat: 'tts', args: [['TEXT', 'text', 'xin chào']] },
  tts_voice: { cat: 'tts', args: [['VOICE', 'field:ttsvoice', 'alto']] },
  tts_lang: { cat: 'tts', args: [['LANG', 'field:ttslang', 'vi']] },
  // ---- Cảm biến Video
  video_toggle: { cat: 'video', args: [['STATE', 'field:videostate', 'on']] },
  video_transparency: { cat: 'video', args: [['N', 'num', 50]] },
};

// Khối giá trị riêng của sân khấu
export const EXPRS = {
  x: { cat: 'motion', out: 'Number', args: [] },
  y: { cat: 'motion', out: 'Number', args: [] },
  direction: { cat: 'motion', out: 'Number', args: [] },
  costume_of: { cat: 'looks', out: null, args: [['WHAT', 'field:numname', 'number']] },
  costume_number: { cat: 'looks', out: 'Number', args: [], hidden: true },
  backdrop_of: { cat: 'looks', out: null, args: [['WHAT', 'field:numname', 'number']] },
  size: { cat: 'looks', out: 'Number', args: [] },
  volume: { cat: 'sound', out: 'Number', args: [] },
  touching: { cat: 'sensing', out: 'Boolean', args: [['TARGET', 'target:touch', T_EDGE]] },
  touching_color: { cat: 'sensing', out: 'Boolean', args: [['COLOR', 'field:color', 'red']] },
  color_touching: { cat: 'sensing', out: 'Boolean', args: [['COLOR', 'field:color', 'red'], ['COLOR2', 'field:color', 'blue']] },
  distance_to: { cat: 'sensing', out: 'Number', args: [['TARGET', 'target:towards', T_MOUSE]] },
  answer: { cat: 'sensing', out: null, args: [] },
  key_pressed: { cat: 'sensing', out: 'Boolean', args: [['KEY', 'field:key', 'space']] },
  mouse_down: { cat: 'sensing', out: 'Boolean', args: [] },
  mouse_x: { cat: 'sensing', out: 'Number', args: [] },
  mouse_y: { cat: 'sensing', out: 'Number', args: [] },
  loudness: { cat: 'sensing', out: 'Number', args: [] },
  timer: { cat: 'sensing', out: 'Number', args: [] },
  of: { cat: 'sensing', out: null, args: [['PROP', 'field:prop', 'x position'], ['TARGET', 'target:of', T_STAGE]] },
  current: { cat: 'sensing', out: 'Number', args: [['WHAT', 'field:current', 'year']] },
  days_since: { cat: 'sensing', out: 'Number', args: [] },
  username: { cat: 'sensing', out: null, args: [] },
  add: { cat: 'operators', out: 'Number', args: [['A', 'num', ''], ['B', 'num', '']] },
  sub: { cat: 'operators', out: 'Number', args: [['A', 'num', ''], ['B', 'num', '']] },
  mul: { cat: 'operators', out: 'Number', args: [['A', 'num', ''], ['B', 'num', '']] },
  div: { cat: 'operators', out: 'Number', args: [['A', 'num', ''], ['B', 'num', '']] },
  random: { cat: 'operators', out: 'Number', args: [['FROM', 'num', 1], ['TO', 'num', 10]] },
  gt: { cat: 'operators', out: 'Boolean', args: [['A', 'text', ''], ['B', 'text', '50']] },
  lt: { cat: 'operators', out: 'Boolean', args: [['A', 'text', ''], ['B', 'text', '50']] },
  eq: { cat: 'operators', out: 'Boolean', args: [['A', 'text', ''], ['B', 'text', '50']] },
  and: { cat: 'operators', out: 'Boolean', args: [['A', 'bool'], ['B', 'bool']] },
  or: { cat: 'operators', out: 'Boolean', args: [['A', 'bool'], ['B', 'bool']] },
  not: { cat: 'operators', out: 'Boolean', args: [['A', 'bool']] },
  join: { cat: 'operators', out: 'String', args: [['A', 'text', 'táo '], ['B', 'text', 'chuối']] },
  letter: { cat: 'operators', out: 'String', args: [['N', 'num', 1], ['TEXT', 'text', 'táo']] },
  length: { cat: 'operators', out: 'Number', args: [['TEXT', 'text', 'táo']] },
  contains: { cat: 'operators', out: 'Boolean', args: [['TEXT', 'text', 'táo'], ['PART', 'text', 'á']] },
  mod: { cat: 'operators', out: 'Number', args: [['A', 'num', ''], ['B', 'num', '']] },
  round: { cat: 'operators', out: 'Number', args: [['A', 'num', '']] },
  mathop: { cat: 'operators', out: 'Number', args: [['FN', 'field:mathop', 'abs'], ['A', 'num', '']] },
  list_item: { cat: 'variables', out: null, args: [['N', 'num', 1], ['LIST', 'list']] },
  list_index: { cat: 'variables', out: 'Number', args: [['ITEM', 'text', 'táo'], ['LIST', 'list']] },
  list_length: { cat: 'variables', out: 'Number', args: [['LIST', 'list']] },
  list_contains: { cat: 'variables', out: 'Boolean', args: [['LIST', 'list'], ['ITEM', 'text', 'táo']] },
  list_get: { cat: 'variables', out: null, args: [['LIST', 'list']], hidden: true },
  tempo: { cat: 'music', out: 'Number', args: [] },
  video_sense: { cat: 'video', out: 'Number', args: [['ATTR', 'field:videoattr', 'motion'], ['SUBJECT', 'field:videosubject', 'sprite']] },
  makey_pressed: { cat: 'makey', out: 'Boolean', args: [['KEY', 'field:makeykey', 'space']] },
};

export const typeOfStmt = (op) => 'st_' + op;
export const typeOfExpr = (op) => 'st_' + op;

// Tra ngược: loại khối -> mô tả
export const BY_TYPE = {};
for (const [op, s] of Object.entries(STMTS)) BY_TYPE[typeOfStmt(op)] = { op, kind: 'stmt', ...s };
for (const [op, s] of Object.entries(EXPRS)) BY_TYPE[typeOfExpr(op)] = { op, kind: 'expr', ...s };
for (const [op, s] of Object.entries(HATS)) BY_TYPE[s.type] = { op, kind: 'hat', ...s };

// Khối có sẵn của Blockly dùng trong sân khấu (phép toán, biến)
export const BUILTIN_TYPES = {
  operators: ['math_arithmetic', 'math_random_int', 'logic_compare', 'logic_operation', 'logic_negate', 'math_modulo', 'math_round', 'st_join'],
  variables: ['variables_set', 'math_change', 'st_show_var', 'st_hide_var'],
  myblocks: ['procedures_defnoreturn', 'procedures_callnoreturn'],
};

// Danh sách loại khối của từng nhóm (để bài học giới hạn khối)
export const CATEGORIES = ['motion', 'looks', 'sound', 'events', 'control', 'sensing', 'operators', 'variables', 'myblocks', 'pen', 'music', 'tts', 'video', 'makey'];
export function typesOfCategory(cat) {
  const out = [];
  for (const [type, s] of Object.entries(BY_TYPE)) if (s.cat === cat) out.push(type);
  for (const t of BUILTIN_TYPES[cat] || []) if (!out.includes(t)) out.push(t);
  return out;
}
