// Xuất chương trình khối Level 1 sang Python của VEX IQ (thế hệ 2) — bản 2.21.0-beta.14.
// Khối của Level 1 giống VEXcode GO; trung tâm dùng robot VEX IQ thế hệ 2 thật. Bộ sinh này dùng lại toàn bộ phần điều
// khiển / biến / khối của tôi của bộ sinh Python, chỉ thay các lệnh robot bằng API VEX IQ (theo tài liệu api.vex.com/iq2):
//   đi / rẽ           -> drivetrain = SmartDrive(động cơ trái, động cơ phải, con quay trong bộ não, 200)  (cm -> MM)
//   Eye Sensor (GO)    -> Optical Sensor (IQ): độ sáng, sắc độ, màu, thấy vật gần
//   LED Bumper (GO)    -> Touch LED (đổi màu) + Bumper Switch (bị nhấn)
//   Inertial, đồng hồ  -> brain_inertial, brain.timer;  Bảng in -> màn hình bộ não (brain.screen)
// Lệnh không có trên VEX IQ (nam châm, hỏi – đáp, khi đồng hồ >…) được ghi chú ngay tại dòng đó để thầy cô sửa tay.
// Code tự khai báo thiết bị (cổng chỉnh được) — dán vào một dự án Python mới của VEXcode IQ rồi nạp vào robot.
import { pythonGenerator, Order } from 'blockly/python';
import { setupGenerators } from './generators.js';
import { ICONS, ICON_IQ_COLORS, SCREEN_FONTS } from '../../engine/robotScreen.js';

export const IQ_DEFAULT_PORTS = { left: 1, right: 6, optical: 3, distance: 7, touchled: 2, bumper: 8, claw: 4 };
export const IQ_PORT_KEYS = ['left', 'right', 'optical', 'distance', 'touchled', 'bumper', 'claw'];

const DIR = { forward: 'FORWARD', reverse: 'REVERSE' };
const TURN = { right: 'RIGHT', left: 'LEFT' };
const COLOR = { red: 'Color.RED', green: 'Color.GREEN', blue: 'Color.BLUE', none: 'Color.TRANSPARENT' };
const BUMPER_COLOR = { red: 'Color.RED', green: 'Color.GREEN', blue: 'Color.BLUE', yellow: 'Color.YELLOW', orange: 'Color.ORANGE', purple: 'Color.PURPLE', white: 'Color.WHITE', off: 'Color.BLACK', none: 'Color.BLACK' };
const STOPPING = { brake: 'BRAKE', coast: 'COAST', hold: 'HOLD' };
const AXIS = { x: 'XAXIS', y: 'YAXIS', z: 'ZAXIS' };

// cm -> mm: số viết sẵn thì nhân luôn, biểu thức thì "(…) * 10"
function toMM(code) {
  if (/^-?\d+(\.\d+)?$/.test(code)) { const v = Math.round(Number(code) * 100) / 10; return String(v); }
  return `(${code}) * 10`;
}

export function generateIQ(workspace, ports = IQ_DEFAULT_PORTS, lang = 'vi', { wheelTravel = 200 } = {}) {
  setupGenerators();
  const g = pythonGenerator;
  const P = { ...IQ_DEFAULT_PORTS, ...(ports || {}) };
  const used = new Set();
  const notes = [];
  const T = lang === 'en' ? EN : VI;
  const val = (b, name, fallback = '0', order = Order.NONE) => g.valueToCode(b, name, order) || fallback;
  const f = (b, name) => b.getFieldValue(name);
  const wait = (b) => (b.expanded_ ? ', wait=False' : '');
  const note = (b, key) => { const msg = T[key] || key; notes.push({ block: b.type, msg }); return `# ⚠ ${msg}\n`; };
  const dev = (name) => { used.add(name); return name; };

  const S = {};   // câu lệnh
  const R = {};   // khối báo giá trị: [code, order]
  // ---- Truyền động
  S.go_drive = (b) => `${dev('drivetrain')}.drive(${DIR[f(b, 'DIR')]})\n`;
  S.go_drive_for = (b) => {
    const u = f(b, 'UNIT') === 'inches' ? [val(b, 'DIST'), 'INCHES'] : [toMM(val(b, 'DIST')), 'MM'];
    return `${dev('drivetrain')}.drive_for(${DIR[f(b, 'DIR')]}, ${u[0]}, ${u[1]}${wait(b)})\n`;
  };
  S.go_drive_until = (b) => {
    const until = f(b, 'UNTIL');
    const cond = until === 'crash' ? `${dev('bumper_1')}.pressing()` : `${dev('optical_1')}.is_near_object()`;
    return `${dev('drivetrain')}.drive(${DIR[f(b, 'DIR')]})\nwhile not ${cond}:\n${g.INDENT}wait(20, MSEC)\ndrivetrain.stop()\n`;
  };
  S.go_turn = (b) => `${dev('drivetrain')}.turn(${TURN[f(b, 'DIR')]})\n`;
  S.go_turn_for = (b) => `${dev('drivetrain')}.turn_for(${TURN[f(b, 'DIR')]}, ${val(b, 'DEG')}, DEGREES${wait(b)})\n`;
  S.go_turn_to_heading = (b) => `${dev('drivetrain')}.turn_to_heading(${val(b, 'DEG')}, DEGREES${wait(b)})\n`;
  S.go_turn_to_rotation = (b) => `${dev('drivetrain')}.turn_to_rotation(${val(b, 'DEG')}, DEGREES${wait(b)})\n`;
  S.go_stop_driving = () => `${dev('drivetrain')}.stop()\n`;
  S.go_set_drive_velocity = (b) => `${dev('drivetrain')}.set_drive_velocity(${val(b, 'PCT', '50')}, PERCENT)\n`;
  S.go_set_turn_velocity = (b) => `${dev('drivetrain')}.set_turn_velocity(${val(b, 'PCT', '50')}, PERCENT)\n`;
  S.go_set_drive_stopping = (b) => `${dev('drivetrain')}.set_stopping(${STOPPING[f(b, 'MODE')] || 'BRAKE'})\n`;
  S.go_set_drive_timeout = (b) => `${dev('drivetrain')}.set_timeout(${val(b, 'SECS', '1')}, SECONDS)\n`;
  S.go_set_drive_heading = (b) => `${dev('drivetrain')}.set_heading(${val(b, 'DEG')}, DEGREES)\n`;
  S.go_set_drive_rotation = (b) => `${dev('drivetrain')}.set_rotation(${val(b, 'DEG')}, DEGREES)\n`;
  R.go_drive_is_done = () => [`${dev('drivetrain')}.is_done()`, Order.FUNCTION_CALL];
  R.go_drive_heading = () => [`${dev('drivetrain')}.heading(DEGREES)`, Order.FUNCTION_CALL];
  R.go_drive_rotation = () => [`${dev('drivetrain')}.rotation(DEGREES)`, Order.FUNCTION_CALL];
  R.go_drive_velocity = () => [`${dev('drivetrain')}.velocity(PERCENT)`, Order.FUNCTION_CALL];
  // ---- Nam châm (VEX GO) -> IQ không có nam châm: dùng động cơ tay gắp
  S.go_energize = (b) => `${note(b, 'magnet')}${dev('claw_motor')}.spin_for(${f(b, 'MODE') === 'boost' ? 'REVERSE' : 'FORWARD'}, 90, DEGREES)\n`;
  // ---- Hiển thị: LED Bumper -> Touch LED
  S.go_set_bumper_color = (b) => `${dev('touchled_1')}.set_color(${BUMPER_COLOR[f(b, 'COLOR')] || 'Color.RED'})\n`;
  S.go_set_bumper_brightness = (b) => `${dev('touchled_1')}.set_brightness(${val(b, 'PCT', '50')})\n`;
  // ---- Cảm biến: Eye Sensor -> Optical Sensor
  S.go_set_eye_light = (b) => `${dev('optical_1')}.set_light(${f(b, 'STATE') === 'off' ? 'LedStateType.OFF' : 'LedStateType.ON'})\n`;
  S.go_set_eye_range = (b) => note(b, 'eyeRange');
  S.go_set_eye_power = (b) => `${dev('optical_1')}.set_light_power(${val(b, 'PCT', '50')})\n`;
  R.go_eye_found_object = () => [`${dev('optical_1')}.is_near_object()`, Order.FUNCTION_CALL];
  R.go_eye_detects = (b) => [`${dev('optical_1')}.color() == ${COLOR[f(b, 'COLOR')] || 'Color.RED'}`, Order.RELATIONAL];
  R.go_eye_brightness = () => [`${dev('optical_1')}.brightness()`, Order.FUNCTION_CALL];
  R.go_eye_hue = () => [`${dev('optical_1')}.hue()`, Order.FUNCTION_CALL];
  R.go_bumper_pressed = () => [`${dev('bumper_1')}.pressing()`, Order.FUNCTION_CALL];
  S.go_calibrate_gyro = () => `${dev('brain_inertial')}.calibrate()\nwhile brain_inertial.is_calibrating():\n${g.INDENT}wait(50, MSEC)\n`;
  S.go_set_heading = (b) => `${dev('brain_inertial')}.set_heading(${val(b, 'DEG')}, DEGREES)\n`;
  S.go_set_rotation = (b) => `${dev('brain_inertial')}.set_rotation(${val(b, 'DEG')}, DEGREES)\n`;
  R.go_heading = () => [`${dev('brain_inertial')}.heading(DEGREES)`, Order.FUNCTION_CALL];
  R.go_rotation = () => [`${dev('brain_inertial')}.rotation(DEGREES)`, Order.FUNCTION_CALL];
  R.go_acceleration = (b) => [`${dev('brain_inertial')}.acceleration(${AXIS[f(b, 'AXIS')] || 'XAXIS'})`, Order.FUNCTION_CALL];
  R.go_detected_crash = (b) => { note(b, 'crash'); return [`${dev('bumper_1')}.pressing()`, Order.FUNCTION_CALL]; };
  S.go_reset_timer = () => 'brain.timer.clear()\n';
  R.go_timer = () => ['brain.timer.time(SECONDS)', Order.FUNCTION_CALL];
  // ---- Bảng in -> màn hình bộ não
  S.go_print = (b) => `brain.screen.print(${val(b, 'VALUE', "''")})\n${b.expanded_ ? 'brain.screen.next_row()\n' : ''}`;
  S.go_set_print_precision = (b) => note(b, 'precision');
  S.go_clear_all_rows = () => 'brain.screen.clear_screen()\nbrain.screen.set_cursor(1, 1)\n';
  S.go_next_row = () => 'brain.screen.next_row()\n';
  S.go_set_font_color = (b) => note(b, 'fontColor');
  // hình 8×8 vẽ bằng các ô vuông 10×10 giữa màn hình 160×108 (hàm draw_icon thêm vào đầu chương trình)
  const IQC = (c) => (c === 'none' ? 'Color.TRANSPARENT' : 'Color.' + String(c).toUpperCase());
  S.go_screen_set_cursor = (b) => `brain.screen.set_cursor(${val(b, 'ROW', '1')}, ${val(b, 'COL', '1')})\n`;
  S.go_screen_clear_row = (b) => `brain.screen.clear_row(${val(b, 'ROW', '1')})\n`;
  S.go_screen_clear = () => 'brain.screen.clear_screen()\nbrain.screen.set_cursor(1, 1)\n';
  S.go_screen_set_font = (b) => `brain.screen.set_font(FontType.${(SCREEN_FONTS[f(b, 'SIZE')] || SCREEN_FONTS.medium).iq})\n`;
  S.go_screen_pen_color = (b) => `brain.screen.set_pen_color(${IQC(f(b, 'COLOR'))})\n`;
  S.go_screen_fill_color = (b) => `brain.screen.set_fill_color(${IQC(f(b, 'COLOR'))})\n`;
  S.go_screen_pen_width = (b) => `brain.screen.set_pen_width(${val(b, 'W', '1')})\n`;
  S.go_screen_pixel = (b) => `brain.screen.draw_pixel(${val(b, 'X')}, ${val(b, 'Y')})\n`;
  S.go_screen_line = (b) => `brain.screen.draw_line(${val(b, 'X1')}, ${val(b, 'Y1')}, ${val(b, 'X2')}, ${val(b, 'Y2')})\n`;
  S.go_screen_rect = (b) => `brain.screen.draw_rectangle(${val(b, 'X')}, ${val(b, 'Y')}, ${val(b, 'W')}, ${val(b, 'H')})\n`;
  S.go_screen_circle = (b) => `brain.screen.draw_circle(${val(b, 'X')}, ${val(b, 'Y')}, ${val(b, 'R')})\n`;
  S.go_show_image = (b) => { used.add('draw_icon'); return `draw_icon(${JSON.stringify(ICONS[f(b, 'IMAGE')] || ICONS.smile).replace(/,/g, ', ')})\n`; };
  S.go_ask = (b) => note(b, 'ask');
  R.go_answer = (b) => { note(b, 'ask'); return ["''", Order.ATOMIC]; };
  S.rb_wait = (b) => `wait(${val(b, 'SECS')}, SECONDS)\n`;
  S.rb_wait_until = (b) => `while not ${val(b, 'COND', 'False', Order.LOGICAL_NOT)}:\n${g.INDENT}wait(20, MSEC)\n`;
  // ---- Sự kiện: IQ không có "phát tin" như VEX GO -> gọi thẳng hàm của kịch bản nhận tin (chạy xong mới đi tiếp)
  const recvName = (msg) => g.nameDB_.getName('when_I_receive_' + String(msg || 'message'), 'PROCEDURE');
  S.go_broadcast = (b) => `${note(b, 'broadcast')}${recvName(f(b, 'MSG'))}()\n`;
  S.go_broadcast_wait = (b) => `${recvName(f(b, 'MSG'))}()\n`;
  S.go_stop_project = () => `${dev('drivetrain')}.stop()\nraise SystemExit\n`;
  const hat = (b, name, extra) => {
    const next = b.getNextBlock();
    let inner = next ? g.blockToCode(next) : '';
    if (Array.isArray(inner)) inner = inner[0];
    inner = inner ? g.prefixLines(inner, g.INDENT) : g.PASS;
    g.definitions_['%iqhat_' + b.id] = `${extra || ''}def ${name}():\n${inner}`;
    return '';
  };
  const origStart = g.forBlock.rb_start;
  S.go_when_receive = (b) => hat(b, recvName(f(b, 'MSG')));
  S.go_when_timer = (b) => hat(b, g.nameDB_.getDistinctName('when_timer', 'PROCEDURE'), `# ⚠ ${T.timer}\n`);

  // ---- khối của bộ cũ (dự án cũ)
  S.rb_forward = (b) => `${dev('drivetrain')}.drive_for(FORWARD, ${toMM(val(b, 'CM'))}, MM)\n`;
  S.rb_backward = (b) => `${dev('drivetrain')}.drive_for(REVERSE, ${toMM(val(b, 'CM'))}, MM)\n`;
  S.rb_turn_right = (b) => `${dev('drivetrain')}.turn_for(RIGHT, ${val(b, 'DEG')}, DEGREES)\n`;
  S.rb_turn_left = (b) => `${dev('drivetrain')}.turn_for(LEFT, ${val(b, 'DEG')}, DEGREES)\n`;
  S.rb_turn_to = (b) => `${dev('drivetrain')}.turn_to_heading(${val(b, 'HEADING')}, DEGREES)\n`;
  S.rb_stop = () => `${dev('drivetrain')}.stop()\n`;
  S.rb_set_speed = (b) => `${dev('drivetrain')}.set_drive_velocity(${val(b, 'SPEED')}, PERCENT)\n`;
  S.rb_drive = (b) => `${dev('drivetrain')}.drive(FORWARD, ${val(b, 'SPEED')}, PERCENT)\n`;
  S.rb_say = (b) => `brain.screen.print(${val(b, 'TEXT', "''")})\nbrain.screen.next_row()\n`;
  S.rb_led = (b) => `${dev('touchled_1')}.set_color(${BUMPER_COLOR[f(b, 'COLOR')] || 'Color.RED'})\n`;
  for (const t of ['rb_pen_down', 'rb_pen_up', 'rb_pen_color', 'rb_pen_width', 'rb_clear_drawing']) S[t] = (b) => note(b, 'pen');
  S.rb_beep = (b) => note(b, 'beep');
  for (const t of ['rb_arm_down', 'rb_arm_up', 'rb_grab', 'rb_release']) S[t] = (b) => `${note(b, 'arm')}${dev('claw_motor')}.spin_for(${t === 'rb_grab' || t === 'rb_arm_down' ? 'REVERSE' : 'FORWARD'}, 90, DEGREES)\n`;
  R.rb_distance = () => [`${dev('distance_1')}.object_distance(MM) / 10`, Order.MULTIPLICATIVE];
  R.rb_brightness = () => [`${dev('optical_1')}.brightness()`, Order.FUNCTION_CALL];
  R.rb_bumped = () => [`${dev('bumper_1')}.pressing()`, Order.FUNCTION_CALL];
  R.rb_heading = () => [`${dev('brain_inertial')}.heading(DEGREES)`, Order.FUNCTION_CALL];
  R.rb_holding = (b) => { note(b, 'arm'); return ['False', Order.ATOMIC]; };
  for (const t of ['rb_pos_x', 'rb_pos_y']) R[t] = (b) => { note(b, 'position'); return ['0', Order.ATOMIC]; };
  for (const t of ['rb_floor_color', 'rb_object_color']) R[t] = (b) => { note(b, 'colorName'); return [`${dev('optical_1')}.color()`, Order.FUNCTION_CALL]; };

  // thay tạm bộ sinh của các khối robot, sinh code, rồi trả lại như cũ
  const saved = {};
  for (const [type, fn] of Object.entries(S)) { saved[type] = g.forBlock[type]; g.forBlock[type] = fn; }
  for (const [type, fn] of Object.entries(R)) { saved[type] = g.forBlock[type]; g.forBlock[type] = fn; }
  saved.rb_start = origStart;
  g.forBlock.rb_start = (b) => {
    const starts = b.workspace.getTopBlocks(true).filter((x) => x.type === 'rb_start' && x.isEnabled());
    if (starts[0] && starts[0].id === b.id) return '';
    return hat(b, g.nameDB_.getDistinctName('when_started', 'PROCEDURE'), `# ⚠ ${T.extraStart}\n`);
  };
  const prefix = g.STATEMENT_PREFIX;
  let raw;
  try {
    g.STATEMENT_PREFIX = null;
    raw = g.workspaceToCode(workspace);
  } finally {
    for (const [type, fn] of Object.entries(saved)) { if (fn) g.forBlock[type] = fn; else delete g.forBlock[type]; }
    g.STATEMENT_PREFIX = prefix;
  }
  // gọn dòng trống
  const body = raw.split('\n').filter((l, i, a) => !(l.trim() === '' && (i === 0 || a[i - 1].trim() === ''))).join('\n').trim();
  if (/\bdrivetrain\b/.test(body)) used.add('drivetrain');
  const header = [
    `# ${T.title}`,
    `# ${T.howto}`,
    `# ${T.ports}`,
    'from vex import *',
    '',
    'brain = Brain()',
    'brain_inertial = Inertial()',
  ];
  if (used.has('drivetrain')) {
    header.push(`left_motor = Motor(Ports.PORT${P.left}, 1.0, False)`, `right_motor = Motor(Ports.PORT${P.right}, 1.0, True)`, `drivetrain = SmartDrive(left_motor, right_motor, brain_inertial, ${wheelTravel})`);
  }
  if (used.has('optical_1')) header.push(`optical_1 = Optical(Ports.PORT${P.optical})`);
  if (used.has('distance_1')) header.push(`distance_1 = Distance(Ports.PORT${P.distance})`);
  if (used.has('touchled_1')) header.push(`touchled_1 = Touchled(Ports.PORT${P.touchled})`);
  if (used.has('bumper_1')) header.push(`bumper_1 = Bumper(Ports.PORT${P.bumper})`);
  if (used.has('claw_motor')) header.push(`claw_motor = Motor(Ports.PORT${P.claw}, 1.0, False)`);
  if (used.has('draw_icon')) {
    header.push('', `ICON_COLORS = {${Object.entries(ICON_IQ_COLORS).map(([k, c]) => `"${k}": Color.${c}`).join(', ')}}`, '',
      'def draw_icon(rows):',
      '    for r in range(len(rows)):',
      '        for c in range(len(rows[r])):',
      '            ch = rows[r][c]',
      '            if ch != ".":',
      '                brain.screen.set_pen_color(ICON_COLORS[ch])',
      '                brain.screen.set_fill_color(ICON_COLORS[ch])',
      '                brain.screen.draw_rectangle(40 + c * 10, 14 + r * 10, 10, 10)');
  }
  header.push('', `# ${T.calibrate}`, 'wait(2, SECONDS)', '');
  return { code: header.join('\n') + '\n' + (body ? body + '\n' : ''), notes, devices: [...used].filter((d) => d !== 'draw_icon') };
}

const VI = {
  title: 'Chương trình xuất từ Cố Learn cho robot VEX IQ (thế hệ 2).',
  howto: 'Mở VEXcode IQ > Python > dự án mới, xóa hết code có sẵn, dán toàn bộ đoạn này rồi bấm Download / Run.',
  ports: 'Cổng thiết bị khai báo ngay bên dưới — sửa số cổng nếu robot của em lắp khác.',
  calibrate: 'Để robot đứng yên 2 giây cho con quay trong bộ não tự hiệu chỉnh.',
  magnet: 'VEX IQ không có nam châm: dùng động cơ tay gắp (claw_motor) — chỉnh góc quay cho vừa tay gắp.',
  eyeRange: 'Cảm biến Optical của VEX IQ không chỉnh tầm gần / xa như Eye Sensor của VEX GO — bỏ qua lệnh này.',
  crash: 'VEX IQ không có lệnh "phát hiện va chạm" — dùng nút chạm (Bumper) để thay.',
  precision: 'Màn hình VEX IQ không có lệnh đặt số chữ số thập phân — dùng round() nếu cần.',
  fontColor: 'Lệnh đổi màu chữ không chuyển sang VEX IQ — bỏ qua.',
  ask: 'Robot thật không hỏi – đáp được qua bàn phím — sửa phần này bằng tay.',
  pen: 'Robot thật không có bút vẽ — bỏ qua lệnh này.',
  beep: 'Lệnh kêu "bíp" chưa chuyển sang VEX IQ — bỏ qua.',
  arm: 'Tay gắp của bộ cũ được đổi thành động cơ tay gắp (claw_motor) — chỉnh góc quay cho vừa.',
  position: 'Robot thật không biết toạ độ x / y trên sân — giá trị 0 chỉ để chạy được.',
  colorName: 'Màu của cảm biến Optical trả về Color.RED / Color.GREEN… (không phải chữ \'red\') — kiểm tra lại phép so sánh.',
  broadcast: '"Phát tin" (không chờ) được đổi thành gọi thẳng kịch bản nhận tin — kịch bản chạy xong mới đi tiếp.',
  timer: '"Khi đồng hồ > …" chưa tự chạy trên VEX IQ — hãy gọi hàm này ở chỗ thích hợp.',
  extraStart: 'Thêm một kịch bản "khi bắt đầu": trên VEX IQ hãy gọi hàm này ở chương trình chính.',
};
const EN = {
  title: 'Program exported from Co Learn for the VEX IQ (2nd gen) robot.',
  howto: 'Open VEXcode IQ > Python > new project, delete the template code, paste all of this, then Download / Run.',
  ports: 'Device ports are declared right below — change the port numbers if your robot is built differently.',
  calibrate: 'Keep the robot still for 2 seconds while the brain gyro calibrates.',
  magnet: 'VEX IQ has no electromagnet: uses the claw motor (claw_motor) instead — adjust the angle for your claw.',
  eyeRange: 'The VEX IQ Optical Sensor has no near / far range like the VEX GO Eye Sensor — this command is skipped.',
  crash: 'VEX IQ has no "detected crash" — the Bumper switch is used instead.',
  precision: 'The VEX IQ screen has no print precision setting — use round() if needed.',
  fontColor: 'Font colour is not exported to VEX IQ — skipped.',
  ask: 'The real robot cannot ask and read keyboard answers — edit this part by hand.',
  pen: 'The real robot has no pen — this command is skipped.',
  beep: 'Beep is not exported to VEX IQ — skipped.',
  arm: 'The old gripper becomes the claw motor (claw_motor) — adjust the angle.',
  position: 'The real robot does not know its x / y on the field — 0 is used only so the program runs.',
  colorName: 'The Optical sensor returns Color.RED / Color.GREEN… (not the text \'red\') — check the comparison.',
  broadcast: '"Broadcast" (no wait) becomes a direct call to the receiving script — it finishes before the program continues.',
  timer: '"When timer > …" does not start by itself on VEX IQ — call this function where it fits.',
  extraStart: 'An extra "when started" script: on VEX IQ call this function from the main program.',
};
