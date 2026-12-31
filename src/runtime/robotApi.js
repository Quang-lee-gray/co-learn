// Module `robot` cho Python: mỗi lệnh gọi xuống thế giới mô phỏng.
// Lệnh di chuyển trả về Suspension để chương trình đứng chờ robot làm xong.
import { ICON_NAMES } from '../engine/robotScreen.js';
import { PyModule, PyBuiltin, PyFloat, typeName, pyStr, pyRepr } from '../lang/objects.js';
import { pyErr, TypeError_, ValueError } from '../lang/types.js';
import { Suspension } from '../lang/vm.js';
import { resolveColor, COLORS } from '../engine/colors.js';
import { TICK_HZ } from '../engine/world.js';
import { round1 } from '../engine/geometry.js';

// Mô tả API: tên, tham số, ví dụ (dùng cho kiểm tra đối số, gợi ý, trang Trợ giúp)
export const ROBOT_API = [
  { name: 'forward', params: ['cm'], example: 'robot.forward(50)', group: 'move' },
  { name: 'backward', params: ['cm'], example: 'robot.backward(30)', group: 'move' },
  { name: 'turn_left', params: ['degrees'], example: 'robot.turn_left(90)', group: 'move' },
  { name: 'turn_right', params: ['degrees'], example: 'robot.turn_right(90)', group: 'move' },
  { name: 'turn_to', params: ['heading'], example: 'robot.turn_to(180)', group: 'move' },
  { name: 'follow_line', params: ['color', 'cm'], example: 'robot.follow_line("black", 50)', group: 'move' },
  { name: 'drive', params: ['speed'], example: 'robot.drive(50)', group: 'move' },
  { name: 'stop', params: [], example: 'robot.stop()', group: 'move' },
  { name: 'set_speed', params: ['percent'], example: 'robot.set_speed(80)', group: 'move' },
  { name: 'wait', params: ['seconds'], example: 'robot.wait(1)', group: 'control' },
  { name: 'distance', params: [], example: 'd = robot.distance()', group: 'sensor' },
  { name: 'color', params: [], example: 'c = robot.color()', group: 'sensor' },
  { name: 'brightness', params: [], example: 'b = robot.brightness()', group: 'sensor' },
  { name: 'junction', params: ['color'], example: 'if robot.junction("black") == "left":', group: 'sensor' },
  { name: 'is_bumped', params: [], example: 'if robot.is_bumped():', group: 'sensor' },
  { name: 'heading', params: [], example: 'h = robot.heading()', group: 'sensor' },
  { name: 'x', params: [], example: 'x = robot.x()', group: 'sensor' },
  { name: 'y', params: [], example: 'y = robot.y()', group: 'sensor' },
  { name: 'pen_down', params: [], example: 'robot.pen_down()', group: 'pen' },
  { name: 'pen_up', params: [], example: 'robot.pen_up()', group: 'pen' },
  { name: 'pen_color', params: ['color'], example: 'robot.pen_color("red")', group: 'pen' },
  { name: 'pen_width', params: ['size'], example: 'robot.pen_width(3)', group: 'pen' },
  { name: 'clear_drawing', params: [], example: 'robot.clear_drawing()', group: 'pen' },
  { name: 'arm_up', params: [], example: 'robot.arm_up()', group: 'gripper' },
  { name: 'arm_down', params: [], example: 'robot.arm_down()', group: 'gripper' },
  { name: 'grab', params: [], example: 'robot.grab()', group: 'gripper' },
  { name: 'release', params: [], example: 'robot.release()', group: 'gripper' },
  { name: 'is_holding', params: [], example: 'if robot.is_holding():', group: 'gripper' },
  { name: 'object_color', params: [], example: 'c = robot.object_color()', group: 'sensor' },
  { name: 'led', params: ['color'], example: 'robot.led("green")', group: 'looks' },
  { name: 'say', params: ['text'], example: 'robot.say("Xin chào!")', group: 'looks' },
  { name: 'beep', params: [], example: 'robot.beep()', group: 'looks' },
  // ---- VEXcode GO (bản 2.21) — tham số "wait" / "next_row" là tùy chọn
  { name: 'drive_for', params: ['direction', 'distance', 'unit'], optional: ['wait'], example: 'robot.drive_for("forward", 20, "cm")', group: 'go' },
  { name: 'drive_until', params: ['direction', 'condition'], optional: ['wait'], example: 'robot.drive_until("forward", "object")', group: 'go' },
  { name: 'turn', params: ['direction'], example: 'robot.turn("right")', group: 'go' },
  { name: 'turn_for', params: ['direction', 'degrees'], optional: ['wait'], example: 'robot.turn_for("right", 90)', group: 'go' },
  { name: 'turn_to_heading', params: ['degrees'], optional: ['wait'], example: 'robot.turn_to_heading(90)', group: 'go' },
  { name: 'turn_to_rotation', params: ['degrees'], optional: ['wait'], example: 'robot.turn_to_rotation(90)', group: 'go' },
  { name: 'stop_driving', params: [], example: 'robot.stop_driving()', group: 'go' },
  { name: 'set_drive_velocity', params: ['percent'], example: 'robot.set_drive_velocity(50)', group: 'go' },
  { name: 'set_turn_velocity', params: ['percent'], example: 'robot.set_turn_velocity(50)', group: 'go' },
  { name: 'set_drive_stopping', params: ['mode'], example: 'robot.set_drive_stopping("brake")', group: 'go' },
  { name: 'set_drive_timeout', params: ['seconds'], example: 'robot.set_drive_timeout(1)', group: 'go' },
  { name: 'set_drive_heading', params: ['degrees'], example: 'robot.set_drive_heading(0)', group: 'go' },
  { name: 'set_drive_rotation', params: ['degrees'], example: 'robot.set_drive_rotation(0)', group: 'go' },
  { name: 'drive_is_done', params: [], example: 'if robot.drive_is_done():', group: 'go' },
  { name: 'drive_heading', params: [], example: 'h = robot.drive_heading()', group: 'go' },
  { name: 'drive_rotation', params: [], example: 'r = robot.drive_rotation()', group: 'go' },
  { name: 'drive_velocity', params: [], example: 'v = robot.drive_velocity()', group: 'go' },
  { name: 'energize', params: ['mode'], example: 'robot.energize("boost")', group: 'go' },
  { name: 'set_bumper_color', params: ['color'], example: 'robot.set_bumper_color("green")', group: 'go' },
  { name: 'set_bumper_brightness', params: ['percent'], example: 'robot.set_bumper_brightness(50)', group: 'go' },
  { name: 'set_eye_light', params: ['state'], example: 'robot.set_eye_light("on")', group: 'go' },
  { name: 'set_eye_range', params: ['range'], example: 'robot.set_eye_range("far")', group: 'go' },
  { name: 'set_eye_light_power', params: ['percent'], example: 'robot.set_eye_light_power(50)', group: 'go' },
  { name: 'eye_found_object', params: [], example: 'if robot.eye_found_object():', group: 'go' },
  { name: 'eye_detects', params: ['color'], example: 'if robot.eye_detects("red"):', group: 'go' },
  { name: 'eye_brightness', params: [], example: 'b = robot.eye_brightness()', group: 'go' },
  { name: 'eye_hue', params: [], example: 'h = robot.eye_hue()', group: 'go' },
  { name: 'bumper_pressed', params: [], example: 'if robot.bumper_pressed():', group: 'go' },
  { name: 'calibrate_gyro', params: [], example: 'robot.calibrate_gyro()', group: 'go' },
  { name: 'set_heading', params: ['degrees'], example: 'robot.set_heading(0)', group: 'go' },
  { name: 'set_rotation', params: ['degrees'], example: 'robot.set_rotation(0)', group: 'go' },
  { name: 'rotation', params: [], example: 'r = robot.rotation()', group: 'go' },
  { name: 'detected_crash', params: [], example: 'if robot.detected_crash():', group: 'go' },
  { name: 'acceleration', params: ['axis'], example: 'a = robot.acceleration("x")', group: 'go' },
  { name: 'reset_timer', params: [], example: 'robot.reset_timer()', group: 'go' },
  { name: 'timer', params: [], example: 't = robot.timer()', group: 'go' },
  { name: 'print', params: ['value'], optional: ['next_row'], example: 'robot.print("VEXcode")', group: 'go' },
  { name: 'set_print_precision', params: ['precision'], example: 'robot.set_print_precision("0.1")', group: 'go' },
  { name: 'clear_all_rows', params: [], example: 'robot.clear_all_rows()', group: 'go' },
  { name: 'next_row', params: [], example: 'robot.next_row()', group: 'go' },
  { name: 'set_font_color', params: ['color'], example: 'robot.set_font_color("red")', group: 'go' },
  { name: 'show_image', params: ['image'], example: 'robot.show_image("smile")', group: 'go' },
  // màn hình bộ não (như VEX IQ thế hệ 2): chữ theo dòng / cột, cỡ chữ, màu bút / tô, vẽ điểm / đoạn thẳng / hình
  { name: 'screen_set_cursor', params: ['row', 'column'], example: 'robot.screen_set_cursor(2, 1)', group: 'go' },
  { name: 'screen_clear_row', params: ['row'], example: 'robot.screen_clear_row(1)', group: 'go' },
  { name: 'screen_clear', params: [], example: 'robot.screen_clear()', group: 'go' },
  { name: 'screen_set_font', params: ['size'], example: 'robot.screen_set_font("large")', group: 'go' },
  { name: 'screen_set_pen_color', params: ['color'], example: 'robot.screen_set_pen_color("yellow")', group: 'go' },
  { name: 'screen_set_fill_color', params: ['color'], example: 'robot.screen_set_fill_color("blue")', group: 'go' },
  { name: 'screen_set_pen_width', params: ['width'], example: 'robot.screen_set_pen_width(3)', group: 'go' },
  { name: 'screen_draw_pixel', params: ['x', 'y'], example: 'robot.screen_draw_pixel(80, 54)', group: 'go' },
  { name: 'screen_draw_line', params: ['x1', 'y1', 'x2', 'y2'], example: 'robot.screen_draw_line(0, 0, 159, 107)', group: 'go' },
  { name: 'screen_draw_rectangle', params: ['x', 'y', 'width', 'height'], example: 'robot.screen_draw_rectangle(20, 20, 60, 40)', group: 'go' },
  { name: 'screen_draw_circle', params: ['x', 'y', 'radius'], example: 'robot.screen_draw_circle(80, 54, 30)', group: 'go' },
  { name: 'ask', params: ['question'], example: 'robot.ask("Bạn tên là gì?")', group: 'go' },
  { name: 'answer', params: [], example: 'a = robot.answer()', group: 'go' },
  { name: 'broadcast', params: ['message'], example: 'robot.broadcast("message1")', group: 'go' },
  { name: 'broadcast_and_wait', params: ['message'], example: 'robot.broadcast_and_wait("message1")', group: 'go' },
  { name: 'stop_project', params: [], example: 'robot.stop_project()', group: 'go' },
  { name: 'on_start', params: ['function'], example: 'robot.on_start(when_started)', group: 'go' },
  { name: 'on_event', params: ['message', 'function'], example: 'robot.on_event("message1", when_I_receive)', group: 'go' },
  { name: 'on_timer', params: ['seconds', 'function'], example: 'robot.on_timer(2, when_timer)', group: 'go' },
];

const API_BY_NAME = Object.fromEntries(ROBOT_API.map((a) => [a.name, a]));

function colorList() {
  return Object.keys(COLORS).map((c) => `"${c}"`).join(', ');
}

// Gom đối số vị trí + đối số tên theo khai báo
function getArgs(name, args, kwargs) {
  const spec = API_BY_NAME[name];
  const out = args.slice();
  if (kwargs && kwargs.size) {
    for (const [k, v] of kwargs) {
      const idx = spec.params.indexOf(k);
      if (idx < 0) {
        if ((spec.optional || []).includes(k)) continue;
        throw pyErr(TypeError_, `robot.${name}() got an unexpected keyword argument '${k}'`, 'unexpected_kwarg',
          { func: 'robot.' + name, name: k, suggestion: spec.params[0] || null });
      }
      out[idx] = v;
    }
  }
  const optional = spec.optional || [];
  if (kwargs && kwargs.size) {
    for (const [k, v] of kwargs) { const j = optional.indexOf(k); if (j >= 0) out[spec.params.length + j] = v; }
  }
  const n = spec.params.length;
  const extra = out.length - n;
  const given = out.slice(0, n).filter((v) => v !== undefined).length;
  if (given !== n || out.length < n || extra > optional.length) {
    throw pyErr(TypeError_, `robot.${name}() takes ${n} argument${n === 1 ? '' : 's'} (${given} given)`, 'robot_arg_count',
      { func: name, min: n, max: n, given, example: spec.example });
  }
  return out;
}

function needNum(name, v, limit) {
  let x;
  if (typeof v === 'number') x = v;
  else if (v instanceof PyFloat) x = v.v;
  else if (typeof v === 'bigint') x = Number(v);
  else {
    let shown = '';
    try { shown = pyRepr(v); } catch (_) { shown = ''; }
    if (shown.length > 24) shown = shown.slice(0, 21) + '...';
    throw pyErr(TypeError_, `robot.${name}() argument must be a number, not '${typeName(v)}'`, 'robot_need_number',
      { func: name, type: typeName(v), value: shown, example: API_BY_NAME[name].example });
  }
  if (!Number.isFinite(x) || (limit !== undefined && Math.abs(x) > limit)) {
    throw pyErr(ValueError, `robot.${name}() value out of range`, 'robot_bad_number',
      { func: name, value: String(x), range: limit !== undefined ? `-${limit} … ${limit}` : '' });
  }
  return x;
}

function needColor(name, v, allowOff) {
  if (allowOff && (v === null || v === false)) return null;
  if (typeof v !== 'string') {
    throw pyErr(TypeError_, `robot.${name}() argument must be a color name`, 'robot_need_str', { func: name });
  }
  if (allowOff && /^(off|tắt|tat|none)$/i.test(v.trim())) return null;
  const c = resolveColor(v);
  if (!c) throw pyErr(ValueError, `unknown color '${v}'`, 'robot_bad_color', { value: v, colors: colorList() });
  return c.hex;
}

// màu vạch cho dò line / phát hiện ngã rẽ: "black" / "white" (nhận cả "đen" / "trắng")
function lineColor(name, c) {
  const raw = typeof c === 'string' ? c.trim().toLowerCase() : '';
  const color = /^(black|đen|den)$/.test(raw) ? 'black' : /^(white|trắng|trang)$/.test(raw) ? 'white' : null;
  if (!color) throw pyErr(ValueError, `robot.${name}(): line color must be "black" or "white"`, 'robot_bad_color', { value: String(c), colors: '"black", "white"' });
  return color;
}

export function makeRobotModule(world, hooks = {}) {
  const d = new Map();
  const def = (name, fn) => d.set(name, new PyBuiltin(name, (args, kwargs, vm) => fn(getArgs(name, args, kwargs), vm)));
  // robot em lắp (bản 2.21.0-beta.29): thiếu thiết bị (hoặc chưa cắm dây) thì báo lỗi dễ hiểu; robot chuẩn có đủ
  const need = (device, name) => {
    const b = world.build;
    if (!b) return;
    const has = device === 'eye' ? !!b.eye : device === 'bumper' ? !!(b.bumper || b.ledBumper) : device === 'ledBumper' ? !!b.ledBumper : !!b.claw;
    if (!has) throw pyErr(ValueError, `robot.${name}(): your robot has no ${device}`, 'robot_no_device', { device, func: name });
  };
  const motion = (id) => (world.isDone(id) ? null : new Suspension('motion', { id }));

  def('forward', ([cm]) => motion(world.cmdMove(needNum('forward', cm, 100000))));
  def('backward', ([cm]) => motion(world.cmdMove(-needNum('backward', cm, 100000))));
  def('turn_left', ([deg]) => motion(world.cmdTurn(-needNum('turn_left', deg, 360000))));
  def('turn_right', ([deg]) => motion(world.cmdTurn(needNum('turn_right', deg, 360000))));
  def('turn_to', ([h]) => motion(world.cmdTurnTo(needNum('turn_to', h, 360000))));
  def('follow_line', ([c, cm]) => motion(world.cmdFollowLine(lineColor('follow_line', c), needNum('follow_line', cm, 100000))));
  def('drive', ([s]) => { world.cmdDrive(needNum('drive', s, 1e9)); return null; });
  def('stop', () => { world.cmdStop(); return null; });
  def('set_speed', ([p]) => {
    const v = needNum('set_speed', p, 1e9);
    if (v < 1 || v > 100) hooks.warn && hooks.warn('speed_range', { value: v });
    world.setSpeed(v);
    return null;
  });
  def('wait', ([s]) => {
    const sec = needNum('wait', s, 3600);
    if (sec < 0) throw pyErr(ValueError, 'wait time must be non-negative', 'negative_wait', {});
    const ticks = Math.round(sec * TICK_HZ);
    if (ticks <= 0) return null;
    return new Suspension('wait', { until: world.tick + ticks });
  });
  def('distance', () => new PyFloat(world.sensed('distance', world.distance())));
  def('color', () => world.color());
  def('brightness', () => world.sensed('brightness', world.brightness()));
  def('junction', ([c]) => world.junction(lineColor('junction', c) === 'white'));
  def('is_bumped', () => world.isBumped());
  def('heading', () => Math.round(world.robot.heading) % 360);
  def('x', () => new PyFloat(round1(world.robot.x)));
  def('y', () => new PyFloat(round1(world.robot.y)));
  def('pen_down', () => { world.setPenDown(true); return null; });
  def('pen_up', () => { world.setPenDown(false); return null; });
  def('pen_color', ([c]) => { world.setPenColor(needColor('pen_color', c, false)); return null; });
  def('pen_width', ([w]) => {
    const v = needNum('pen_width', w, 1e9);
    if (v < 1 || v > 20) throw pyErr(ValueError, 'pen width must be 1..20', 'robot_bad_number', { func: 'pen_width', value: String(v), range: '1 … 20' });
    world.setPenWidth(v);
    return null;
  });
  def('clear_drawing', () => { world.clearDrawing(); return null; });
  def('arm_up', () => motion(world.cmdArm(false)));
  def('arm_down', () => motion(world.cmdArm(true)));
  def('grab', () => motion(world.cmdClaw(true)));
  def('release', () => motion(world.cmdClaw(false)));
  def('is_holding', () => world.robot.holding !== null);
  def('object_color', () => world.objectColor());
  def('led', ([c]) => { world.setLed(needColor('led', c, true)); return null; });
  def('say', ([t]) => { world.say(t === null ? '' : pyStr(t).slice(0, 200)); return null; });
  def('beep', () => { world.beep(); return null; });

  // ---------------------------------------------------------------- VEXcode GO (bản 2.21)
  const pick = (fname, v, allowed) => {
    const x = typeof v === 'string' ? v.trim().toLowerCase() : '';
    if (!allowed.includes(x)) throw pyErr(ValueError, `robot.${fname}(): "${String(v)}" is not one of ${allowed.join(', ')}`, 'robot_bad_choice', { func: fname, value: String(v), choices: allowed.map((a) => `"${a}"`).join(', ') });
    return x;
  };
  const truthy = (v) => v === true || (typeof v === 'number' && v !== 0);
  const go = (id, waitArg) => (waitArg === undefined || truthy(waitArg) ? motion(id) : null);
  const dirSign = (fname, v) => (pick(fname, v, ['forward', 'reverse']) === 'forward' ? 1 : -1);
  const turnSign = (fname, v) => (pick(fname, v, ['right', 'left']) === 'right' ? 1 : -1);
  const pct = (fname, v) => Math.max(0, Math.min(100, needNum(fname, v, 1e9)));
  const toCm = (dist, unit) => (unit === 'inches' ? dist * 2.54 : unit === 'mm' ? dist / 10 : dist);
  // drive: VEXcode GO nhận hướng ("forward" / "reverse"); khối cũ truyền tốc độ (số)
  def('drive', ([dir]) => { if (typeof dir === 'string') world.goDrive(dirSign('drive', dir)); else world.cmdDrive(needNum('drive', dir, 1e9)); return null; });
  def('drive_for', ([dir, dist, unit, w]) => go(world.goDriveFor(dirSign('drive_for', dir), toCm(needNum('drive_for', dist, 100000), pick('drive_for', unit, ['cm', 'inches', 'mm']))), w));
  def('drive_until', ([dir, cond, w]) => go(world.goDriveUntil(dirSign('drive_until', dir), pick('drive_until', cond, ['object', 'crash'])), w));
  def('turn', ([dir]) => { world.goTurn(turnSign('turn', dir)); return null; });
  def('turn_for', ([dir, deg, w]) => go(world.goTurnFor(turnSign('turn_for', dir), needNum('turn_for', deg, 360000)), w));
  def('turn_to_heading', ([h, w]) => go(world.goTurnToHeading(needNum('turn_to_heading', h, 360000)), w));
  def('turn_to_rotation', ([r, w]) => go(world.goTurnToRotation(needNum('turn_to_rotation', r, 360000)), w));
  def('stop_driving', () => { world.cmdStop(); return null; });
  def('set_drive_velocity', ([v]) => { world.robot.speedPct = pct('set_drive_velocity', v); return null; });
  def('set_turn_velocity', ([v]) => { world.setTurnSpeed(pct('set_turn_velocity', v)); return null; });
  def('set_drive_stopping', ([m]) => { world.go.stopping = pick('set_drive_stopping', m, ['brake', 'coast', 'hold']); return null; });
  def('set_drive_timeout', ([sec]) => { world.go.timeout = Math.max(0, needNum('set_drive_timeout', sec, 3600)); return null; });
  def('set_drive_heading', ([h]) => { world.setInertialHeading(needNum('set_drive_heading', h, 1e9)); return null; });
  def('set_drive_rotation', ([r]) => { world.setInertialRotation(needNum('set_drive_rotation', r, 1e9)); return null; });
  def('drive_is_done', () => world.driveIsDone());
  def('drive_heading', () => world.inertialHeading());
  def('drive_rotation', () => new PyFloat(world.inertialRotation()));
  def('drive_velocity', () => world.robot.velPct);
  def('energize', ([m]) => { need('claw', 'energize'); world.energize(pick('energize', m, ['boost', 'drop'])); return null; });
  def('set_bumper_color', ([c]) => {
    need('ledBumper', 'set_bumper_color');
    const v = pick('set_bumper_color', c, ['red', 'green', 'off']);
    world.setLed(v === 'off' ? null : (v === 'red' ? '#E03131' : '#2F9E44'));
    return null;
  });
  def('set_bumper_brightness', ([v]) => { world.setLedBrightness(pct('set_bumper_brightness', v)); return null; });
  def('set_eye_light', ([st]) => { world.go.eyeLight = pick('set_eye_light', st, ['on', 'off']) === 'on'; return null; });
  def('set_eye_range', ([r]) => { world.go.eyeRange = pick('set_eye_range', r, ['near', 'far']); return null; });
  def('set_eye_light_power', ([v]) => { const x = pct('set_eye_light_power', v); world.go.eyePower = x; world.go.eyeLight = x > 0; return null; });
  def('eye_found_object', () => { need('eye', 'eye_found_object'); return world.eyeFoundObject(); });
  def('eye_detects', ([c]) => need('eye', 'eye_detects') || world.eyeDetects(pick('eye_detects', c, ['red', 'green', 'blue', 'none'])));
  def('eye_brightness', () => need('eye', 'eye_brightness') || world.sensed('brightness', world.eyeBrightness()));
  def('eye_hue', () => need('eye', 'eye_hue') || world.sensed('hue', world.eyeHue()));
  def('bumper_pressed', () => need('bumper', 'bumper_pressed') || world.bumperPressed());
  def('calibrate_gyro', () => new Suspension('wait', { until: world.tick + 2 * TICK_HZ }));
  def('set_heading', ([h]) => { world.setInertialHeading(needNum('set_heading', h, 1e9)); return null; });
  def('set_rotation', ([r]) => { world.setInertialRotation(needNum('set_rotation', r, 1e9)); return null; });
  // "heading" của VEXcode GO đọc cảm biến quán tính (bằng hướng robot nếu chưa đặt lại hướng)
  d.set('heading', new PyBuiltin('heading', (args, kwargs) => { getArgs('heading', args, kwargs); return world.inertialHeading(); }));
  def('rotation', () => new PyFloat(world.inertialRotation()));
  def('detected_crash', () => world.detectedCrash());
  def('acceleration', ([a]) => { const axis = pick('acceleration', a, ['x', 'y', 'z']); return new PyFloat(axis === 'y' ? world.go.accel : axis === 'z' ? 1 : 0); });
  def('reset_timer', () => { world.resetTimer(); hooks.timerReset && hooks.timerReset(); return null; });
  def('timer', () => new PyFloat(world.timerValue()));
  // Bảng in (Console)
  const con = { precision: '1', answer: '' };
  const fmt = (v) => {
    const x = typeof v === 'number' ? v : (v instanceof PyFloat ? v.v : (typeof v === 'bigint' ? Number(v) : null));
    if (x === null || typeof v === 'boolean') return pyStr(v);
    if (con.precision === 'all') return pyStr(v);
    const places = { 1: 0, '0.1': 1, '0.01': 2, '0.001': 3 }[con.precision];
    return x.toFixed(places);
  };
  // lệnh in vừa ra Bảng in vừa hiện lên màn hình bộ não (world.screen)
  def('print', ([v, nr]) => { const s = fmt(v), down = nr !== undefined && truthy(nr); world.screen.print(s); if (down) world.screen.nextRow(); hooks.write && hooks.write(s + (down ? '\n' : '')); return null; });
  def('set_print_precision', ([p]) => { con.precision = pick('set_print_precision', String(p), ['1', '0.1', '0.01', '0.001', 'all']); return null; });
  def('clear_all_rows', () => { world.screen.clear(); hooks.clearConsole && hooks.clearConsole(); return null; });
  def('next_row', () => { world.screen.nextRow(); hooks.write && hooks.write('\n'); return null; });
  def('set_font_color', ([c]) => { const col = pick('set_font_color', c, ['red', 'green', 'blue', 'black', 'white', 'yellow', 'orange', 'purple', 'cyan']); world.screen.setColor(col); hooks.fontColor && hooks.fontColor(col); return null; });
  def('show_image', ([im]) => { world.screen.showImage(pick('show_image', im, ICON_NAMES)); return null; });
  const SC_COLORS = ['red', 'green', 'blue', 'black', 'white', 'yellow', 'orange', 'purple', 'cyan'];
  const coord = (fname, v) => needNum(fname, v, 100000);
  def('screen_set_cursor', ([r, c]) => { world.screen.setCursor(coord('screen_set_cursor', r), coord('screen_set_cursor', c)); return null; });
  def('screen_clear_row', ([r]) => { world.screen.clearRow(coord('screen_clear_row', r)); return null; });
  def('screen_clear', () => { world.screen.clear(); return null; });
  def('screen_set_font', ([f]) => { world.screen.setFont(pick('screen_set_font', f, ['small', 'medium', 'large'])); return null; });
  def('screen_set_pen_color', ([c]) => { world.screen.setColor(pick('screen_set_pen_color', c, SC_COLORS)); return null; });
  def('screen_set_fill_color', ([c]) => { world.screen.setFill(pick('screen_set_fill_color', c, [...SC_COLORS, 'none'])); return null; });
  def('screen_set_pen_width', ([w]) => { world.screen.setPenWidth(coord('screen_set_pen_width', w)); return null; });
  def('screen_draw_pixel', ([x, y]) => { world.screen.pixel(coord('screen_draw_pixel', x), coord('screen_draw_pixel', y)); return null; });
  def('screen_draw_line', ([a, b, c, d]) => { const n = (v) => coord('screen_draw_line', v); world.screen.line(n(a), n(b), n(c), n(d)); return null; });
  def('screen_draw_rectangle', ([a, b, c, d]) => { const n = (v) => coord('screen_draw_rectangle', v); world.screen.rect(n(a), n(b), n(c), n(d)); return null; });
  def('screen_draw_circle', ([a, b, c]) => { const n = (v) => coord('screen_draw_circle', v); world.screen.circle(n(a), n(b), n(c)); return null; });
  def('ask', ([q]) => {
    if (!hooks.ask) return null;
    const susp = hooks.ask(q === null ? '' : pyStr(q));
    susp.data.onAnswer = (txt) => { con.answer = txt; };
    return susp;
  });
  def('answer', () => con.answer);
  // sự kiện / nhiều kịch bản
  def('broadcast', ([m]) => { hooks.broadcast && hooks.broadcast(pyStr(m), false); return null; });
  def('broadcast_and_wait', ([m]) => (hooks.broadcast ? hooks.broadcast(pyStr(m), true) : null));
  def('stop_project', () => (hooks.stopProject ? hooks.stopProject() : null));
  def('on_start', ([f]) => { hooks.spawn && hooks.spawn(f); return null; });
  def('on_event', ([m, f]) => { hooks.onEvent && hooks.onEvent(pyStr(m), f); return null; });
  def('on_timer', ([sec, f]) => { hooks.onTimer && hooks.onTimer(needNum('on_timer', sec, 1e9), f); return null; });
  return new PyModule('robot', d);
}
