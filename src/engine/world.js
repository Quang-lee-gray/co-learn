// Thế giới mô phỏng: sân + robot 2 bánh vi sai + nét bút + tay gắp + vật đẩy được + cảm biến.
// Bản 2.21: thiết bị của robot VEX GO "Super Code Base 2.0" — Drivetrain (tốc độ đi / rẽ riêng, đi đến khi gặp vật /
// va chạm, giới hạn thời gian lệnh), Inertial (heading, rotation, va chạm, gia tốc), Eye Sensor nhìn xuống (màu, độ sáng,
// sắc độ, thấy vật), LED Bumper (màu, độ sáng, bấm), Electromagnet (hút / thả đĩa), đồng hồ hẹn giờ (timer).
// Bước thời gian cố định DT = 1/60 giây. Mọi phép tính tất định (cùng đầu vào -> cùng kết quả).
import {
  sinDeg, cosDeg, normAngle, angleDiff, distPointSegment, distPointBox, pointInBox, pointInPolygon,
  raySegment, rayBox, rayInsideRect, rayCircle, round1,
} from './geometry.js';
import { brightnessOf, classifyColor } from './colors.js';
import { RobotScreen } from './robotScreen.js';

export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;

// khoảng cách hai bánh của robot em lắp khi tính đi cong (cm)
const TRACK_CM = 20;

export const ROBOT = {
  radius: 11,          // bán kính va chạm (cm)
  bodySize: 19,        // kích thước thân khi vẽ (cm)
  maxSpeed: 60,        // cm/s ở 100%
  maxTurnSpeed: 180,   // độ/s ở 100%
  sensorOffset: 8,     // cảm biến màu mặt sân nằm trước tâm robot (cm)
  distanceRange: 300,  // tầm xa cảm biến khoảng cách (cm)
  blockedTicks: 15,    // bị chặn quá 0,25 s thì lệnh đi kết thúc
  gripOffset: 15.5,    // điểm kẹp của tay gắp, tính từ tâm robot (cm)
  gripReach: 4,        // vật cách điểm kẹp tối đa bao nhiêu thì gắp được (cm, cộng bán kính vật)
  armTicks: 36,        // thời gian nâng/hạ tay gắp (0,6 s)
  clawTicks: 24,       // thời gian kẹp/nhả (0,4 s)
  objectSight: 12,     // object_color(): nhìn thấy vật cách mũi robot tối đa (cm)
  eyeNear: 6,          // Eye Sensor: tầm "near" / "far" (cm) — VEX GO thật 18 / 40 mm, phóng to cho cân với sân mô phỏng (ô mê cung 50 cm)
  eyeFar: 15,
  magnetReach: 5,      // nam châm hút được đĩa cách điểm hút tối đa (cm, cộng bán kính đĩa)
};

// "Sân bẫy" (bản 2.21.0-beta.13): vật lý thật hơn để em viết chương trình chịu được sai lệch.
//   noise   cảm biến nhiễu: khoảng cách / độ sáng / sắc độ đọc được lệch ngẫu nhiên một chút (mạnh: 0..1)
//   slip    sàn trơn: bánh xe trượt — robot đi ngắn hơn lệnh, rẽ lệch, hơi chệch hướng khi đi (0..1)
//   battery pin yếu: động cơ chậm hơn (đi / rẽ / dò line đều chậm), bảng Lái robot báo pin thấp
//   drop    va chạm làm rơi vật đang hút / gắp
// Bộ đếm vòng bánh (quãng đã đi theo lệnh) vẫn đủ, nhưng vị trí thật thì lệch; con quay (heading) đo đúng hướng thật —
// như robot thật, dùng cảm biến để sửa sai. Tất định theo seed (cùng chương trình + cùng seed -> cùng kết quả).
export const SABOTAGE_KEYS = ['noise', 'slip', 'battery', 'drop'];
export function normalizeSabotage(s) {
  if (!s || typeof s !== 'object') return null;
  const lv = (v) => (v === true ? 1 : Math.max(0, Math.min(1, Number(v) || 0)));
  const out = { noise: lv(s.noise), slip: lv(s.slip), battery: lv(s.battery), drop: !!s.drop, seed: (Number(s.seed) >>> 0) || 1 };
  return out.noise || out.slip || out.battery || out.drop ? out : null;
}
function sabRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// sắc độ (0..359), độ bão hòa, độ sáng (0..1) của một màu hex
export function hsvOf(hex) {
  const h = String(hex || '#ffffff').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16) || 0;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let hue = 0;
  if (d > 1e-9) {
    if (max === r) hue = 60 * (((g - b) / d) % 6);
    else if (max === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
  }
  if (hue < 0) hue += 360;
  return { h: Math.round(hue) % 360, s: max ? d / max : 0, v: max };
}

// Eye Sensor "detects [red / green / blue]": theo khoảng sắc độ của VEX GO (đỏ 340–20, xanh lá 75–154, xanh dương 160–254);
// màu nhạt / tối (trắng, đen, xám) -> "none"
export function eyeColorOf(hex) {
  const { h, s, v } = hsvOf(hex);
  if (s < 0.3 || v < 0.2) return 'none';
  if (h >= 340 || h <= 20) return 'red';
  if (h >= 75 && h <= 154) return 'green';
  if (h >= 160 && h <= 254) return 'blue';
  return 'none';
}

// dò line: khoảng cách (cm) từ điểm cảm biến tới mỗi điểm đo hai bên (vạch rộng ~3 cm: đi giữa vạch thì cả hai ở ngoài)
export const FOLLOW_SPREAD = 1.6;
// mắt robot phát hiện ngã rẽ: điểm đo xa hai bên (cm) — ngoài vạch đang đi, trong nhánh rẽ
export const JUNCTION_SPREAD = 5.5;

export class World {
  constructor(field) {
    this.field = field;
    this.sabotage = null;
    this.speedK = 1;   // xưởng lắp ráp (bản 2.21.0-beta.15): bánh to đi nhanh hơn, bánh nhỏ chậm hơn
    this.build = null; // robot em lắp (bản 2.21.0-beta.29): hồ sơ từ src/robot/profile.js; null = robot chuẩn
    this.reset();
  }

  // Robot em lắp (bản 2.21.0-beta.29): { kL, kR, drive, eye, bumper, ledBumper, claw } — giữ qua reset.
  // Hai bánh vi sai: mỗi bên chạy theo hệ số của bên đó (robot chuẩn = 1); lệch thì đi cong, một bên thì đi vòng,
  // không có động cơ kéo bánh thì đứng yên (lệnh đi / quay kết thúc ngay, sự kiện "no_drive").
  setBuild(p) { this.build = p || null; }
  sideK() { const b = this.build; return b ? [b.kL || 0, b.kR || 0] : [1, 1]; }
  turnK() { const [l, r] = this.sideK(); return (l + r) / 2; }
  noDrive() { return !!(this.build && this.build.drive === 'none'); }
  // đi một đoạn theo hai bánh: v = vận tốc lệnh (có dấu, cm / nhịp); trả về [tiến (có dấu), quay (độ)]
  diffStep(v) {
    const [kl, kr] = this.sideK();
    const vl = v * kl, vr = v * kr;
    return [(vl + vr) / 2, ((vl - vr) / TRACK_CM) * (180 / Math.PI)];
  }

  // bật / tắt bẫy (giữ qua reset; mỗi lần reset bắt đầu lại dãy số ngẫu nhiên từ seed)
  setSabotage(s) {
    this.sabotage = normalizeSabotage(s);
    this.rand = this.sabotage ? sabRng(this.sabotage.seed) : null;
  }
  // số ngẫu nhiên phân bố chuẩn (Box–Muller), trung bình 0, độ lệch 1
  gauss() {
    const u = Math.max(1e-9, this.rand()), v = this.rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  // hệ số công suất động cơ: pin yếu -> chậm hơn (mạnh nhất còn 45%)
  powerK() { return this.sabotage && this.sabotage.battery ? 1 - 0.55 * this.sabotage.battery : 1; }
  // tốc độ đi thẳng: pin x cỡ bánh xe
  driveK() { return this.powerK() * (this.speedK || 1); }
  // pin còn bao nhiêu % (bảng Lái robot)
  batteryPct() { return this.sabotage && this.sabotage.battery ? Math.round(100 - 85 * this.sabotage.battery) : 100; }
  // sàn trơn: phần quãng đường thật sự đi được của một nhịp (bánh trượt)
  slipK() { const s = this.sabotage && this.sabotage.slip; return s ? 1 - s * (0.12 + 0.3 * this.rand()) : 1; }
  // giá trị cảm biến mà chương trình đọc được (có nhiễu nếu bật bẫy "cảm biến nhiễu")
  sensed(kind, v) {
    const n = this.sabotage && this.sabotage.noise;
    if (!n || typeof v !== 'number') return v;
    if (kind === 'distance') return v >= ROBOT.distanceRange ? v : Math.max(0, round1(v + this.gauss() * n * (1.2 + v * 0.04)));
    if (kind === 'brightness') return Math.max(0, Math.min(100, Math.round(v + this.gauss() * n * 7)));
    if (kind === 'hue') return Math.round(((v + this.gauss() * n * 10) % 360 + 360) % 360);
    return v;
  }

  reset() {
    const f = this.field;
    if (this.sabotage) this.rand = sabRng(this.sabotage.seed);
    this.tick = 0;
    this.cmdSeq = 0;
    this.doneId = 0;
    this.events = [];
    this.trail = [];
    this.trailVersion = 0;
    this.collisions = 0;
    this.beeps = 0;
    this.objects = (f.objects || []).map((o) => ({ ...o, held: false }));
    this.objectsVersion = 0;
    this.robot = {
      x: f.start.x,
      y: f.start.y,
      heading: normAngle(f.start.heading),
      speedPct: 50,
      motion: null,
      penDown: !!f.penDown,
      penColor: '#1F2430',
      penWidth: 2,
      led: null,
      sayText: '',
      bumpedTick: -1,
      lastBlocked: false,
      prevBlocked: false,
      distanceTravelled: 0,
      arm: 'up',        // 'up' | 'down'
      claw: 'open',     // 'open' | 'closed'
      armPos: 0,        // 0 = nâng, 1 = hạ (dùng để vẽ chuyển động)
      clawPos: 0,       // 0 = mở, 1 = kẹp
      holding: null,    // id vật đang gắp
      velPct: 0,        // tốc độ đi hiện tại (−100…100 %), cho "drive velocity in %"
    };
    // màn hình trên bộ não (chữ của lệnh in + hình)
    this.screen = new RobotScreen();
    // thiết bị VEX GO
    this.go = {
      turnPct: 50, stopping: 'brake', timeout: 0,
      headingOffset: 0, rotation: 0, rotationOffset: 0,
      eyeLight: true, eyeRange: 'far', eyePower: 50,
      ledBrightness: 100, timerStart: 0, crashTick: -1e9, accel: 0, prevV: 0,
    };
  }

  get time() { return this.tick * DT; }

  // ------------------------------------------------------------ lệnh
  nextCmd() { this.preempt(); return ++this.cmdSeq; }

  // một lệnh di chuyển mới thay lệnh đang chạy: lệnh cũ coi như đã xong (kịch bản đang chờ nó được chạy tiếp)
  preempt() {
    const m = this.robot.motion;
    if (m && m.id) this.doneId = Math.max(this.doneId, m.id);
  }

  // hạn chót của lệnh theo "set drive timeout" (0 = không giới hạn)
  deadline() { return this.go.timeout > 0 ? this.tick + Math.round(this.go.timeout * TICK_HZ) : 0; }

  isDone(id) { return this.doneId >= id; }

  finishMotion(result) {
    const m = this.robot.motion;
    if (m && m.id) this.doneId = Math.max(this.doneId, m.id);
    this.robot.motion = null;
    if (result === 'blocked') this.events.push({ type: 'blocked', tick: this.tick });
  }

  cmdMove(distance) {
    const r = this.robot;
    const id = this.nextCmd();
    if (distance === 0) { this.doneId = id; r.motion = null; return id; }
    const dir = distance > 0 ? 1 : -1;
    const d = Math.abs(distance);
    r.motion = {
      type: 'move', id, dir, remaining: d,
      tx: r.x + sinDeg(r.heading) * distance,
      ty: r.y + cosDeg(r.heading) * distance,
      blocked: 0, wasBlocked: false,
    };
    return id;
  }

  cmdTurn(degrees) {
    const r = this.robot;
    const id = this.nextCmd();
    if (degrees === 0) { this.doneId = id; r.motion = null; return id; }
    r.motion = { type: 'turn', id, dir: degrees > 0 ? 1 : -1, remaining: Math.abs(degrees), target: normAngle(r.heading + degrees) };
    return id;
  }

  // Dò line (bản 2.19): bám theo vạch đen / trắng một quãng (cm). Hai điểm đo hai bên điểm cảm biến (như hai cảm biến
  // màu dưới gầm robot): vạch lệch sang bên nào thì lái về bên đó; mất vạch thì quay về phía thấy vạch lần cuối để tìm lại,
  // quay đủ một vòng vẫn không thấy thì dừng (báo "mất vạch").
  cmdFollowLine(color, distance) {
    const r = this.robot;
    const id = this.nextCmd();
    const d = Math.abs(distance);
    if (d === 0) { this.doneId = id; r.motion = null; return id; }
    r.motion = { type: 'follow', id, white: color === 'white', remaining: d, blocked: 0, side: 0, searched: 0 };
    return id;
  }

  // điểm (x, y) có nằm trên vạch không: vạch đen = tối (độ sáng < 50), vạch trắng = sáng (độ sáng ≥ 50)
  onLineAt(x, y, white) {
    const b = brightnessOf(this.floorColorAt(x, y));
    return white ? b >= 50 : b < 50;
  }

  // Mắt robot phát hiện ngã rẽ (bản 2.19, kiểu dãy cảm biến dò line): hai điểm đo xa hai bên điểm cảm biến (ngoài vạch
  // đang đi). Chỉ bên trái có vạch -> "left" (ngã rẽ trái), chỉ bên phải -> "right" (ngã rẽ phải), cả hai bên -> "t"
  // (ngã ba / ngã tư), không bên nào -> "none".
  junction(white) {
    const r = this.robot;
    const hx = sinDeg(r.heading), hy = cosDeg(r.heading);
    const rx = hy, ry = -hx;
    const fx = r.x + hx * ROBOT.sensorOffset, fy = r.y + hy * ROBOT.sensorOffset;
    const S = JUNCTION_SPREAD;
    const L = this.onLineAt(fx - rx * S, fy - ry * S, white);
    const R = this.onLineAt(fx + rx * S, fy + ry * S, white);
    return L && R ? 't' : L ? 'left' : R ? 'right' : 'none';
  }

  cmdTurnTo(heading) {
    return this.cmdTurn(angleDiff(this.robot.heading, heading));
  }

  cmdDrive(speedPct) {
    const r = this.robot;
    this.preempt();
    const s = Math.max(-100, Math.min(100, speedPct));
    if (s === 0) { r.motion = null; return 0; }
    r.motion = { type: 'drive', id: 0, speedPct: s, blocked: 0 };
    return 0;
  }

  cmdStop() { this.preempt(); this.robot.motion = null; }

  // ------------------------------------------------------------ VEX GO: Drivetrain
  goDrive(dir) { this.cmdDrive(dir * this.robot.speedPct); }
  goDriveFor(dir, cm) {
    const id = this.cmdMove(dir * Math.abs(cm));
    if (this.robot.motion) this.robot.motion.deadline = this.deadline();
    return id;
  }
  goDriveUntil(dir, until) {
    const r = this.robot;
    const id = this.nextCmd();
    r.motion = { type: 'drive', id, speedPct: dir * r.speedPct, blocked: 0, until, deadline: this.deadline() };
    return id;
  }
  goTurn(dir) { this.preempt(); this.robot.motion = { type: 'spin', id: 0, dir }; }
  // Lái tay (bảng Lái robot, bản 2.21.0-beta.8): tốc độ bánh trái / phải −100…100 (%), như chế độ Tank Drive của VEXcode GO
  driveTank(leftPct, rightPct) {
    const l = Math.max(-100, Math.min(100, Math.round(leftPct))), r = Math.max(-100, Math.min(100, Math.round(rightPct)));
    this.preempt();
    this.robot.motion = l || r ? { type: 'tank', id: 0, l, r, blocked: 0 } : null;
  }
  goTurnFor(dir, deg) {
    const id = this.cmdTurn(dir * Math.abs(deg));
    if (this.robot.motion) { this.robot.motion.pct = this.go.turnPct; this.robot.motion.deadline = this.deadline(); }
    return id;
  }
  goTurnToHeading(h) { return this.goTurnBy(angleDiff(this.inertialHeading(), normAngle(h))); }
  goTurnToRotation(rot) { return this.goTurnBy(rot - this.inertialRotation()); }
  goTurnBy(delta) {
    const id = this.cmdTurn(delta);
    if (this.robot.motion) { this.robot.motion.pct = this.go.turnPct; this.robot.motion.deadline = this.deadline(); }
    return id;
  }
  setTurnSpeed(pct) { this.go.turnPct = Math.max(0, Math.min(100, pct)); }
  driveIsDone() { return !this.robot.motion; }
  // Inertial (dùng chung cho "drive heading" / "heading"): góc 0…359 và góc quay cộng dồn (rẽ trái là âm)
  inertialHeading() { return Math.round(normAngle(this.robot.heading + this.go.headingOffset)) % 360; }
  inertialRotation() { return Math.round((this.go.rotation + this.go.rotationOffset) * 10) / 10; }
  setInertialHeading(h) { this.go.headingOffset = normAngle(h) - this.robot.heading; }
  setInertialRotation(v) { this.go.rotationOffset = v - this.go.rotation; }
  detectedCrash() { return this.tick - this.go.crashTick <= 6; }

  // ------------------------------------------------------------ VEX GO: Eye Sensor (nhìn xuống, ở điểm cảm biến)
  eyeHue() { const [x, y] = this.sensorPoint(); return hsvOf(this.floorColorAt(x, y)).h; }
  eyeBrightness() {
    const [x, y] = this.sensorPoint();
    const b = brightnessOf(this.floorColorAt(x, y));
    return this.go.eyeLight ? b : Math.round(b * 0.25);
  }
  eyeDetects(color) {
    if (color === 'none') return !this.eyeFoundObject() && this.eyeColor() === 'none';
    return this.eyeColor() === color;
  }
  eyeColor() {
    const held = this.heldObject();
    if (held) return eyeColorOf(held.color);
    const o = this.eyeObject();
    if (o) return eyeColorOf(o.color || o.colorHex || '#888888');
    const [x, y] = this.sensorPoint();
    return eyeColorOf(this.floorColorAt(x, y));
  }
  // vật (đĩa, khối) ngay dưới / trước mắt trong tầm near / far
  eyeObject() {
    const range = this.go.eyeRange === 'near' ? ROBOT.eyeNear : ROBOT.eyeFar;
    const [x, y] = this.sensorPoint();
    for (const o of this.objects) if (!o.held && Math.hypot(o.x - x, o.y - y) <= o.r + range) return o;
    return null;
  }
  eyeFoundObject() {
    if (this.eyeObject()) return true;
    const range = this.go.eyeRange === 'near' ? ROBOT.eyeNear : ROBOT.eyeFar;
    return this.distance() <= range;
  }

  // ------------------------------------------------------------ VEX GO: Electromagnet
  // boost: hút đĩa gần điểm hút nhất (nếu có); drop: thả đĩa đang hút
  energize(mode) {
    const r = this.robot;
    if (mode === 'boost') {
      if (r.holding !== null) return;
      const [gx, gy] = this.gripPoint();
      let best = null, bestD = Infinity;
      for (const o of this.objects) {
        if (o.held || !o.grabbable) continue;
        const d = Math.hypot(o.x - gx, o.y - gy);
        if (d <= o.r + ROBOT.magnetReach && d < bestD) { best = o; bestD = d; }
      }
      if (!best) { this.events.push({ type: 'grab_miss', reason: 'nothing', tick: this.tick }); return; }
      best.held = true;
      r.holding = best.id;
      best.x = gx; best.y = gy;
      this.objectsVersion++;
      this.events.push({ type: 'grab', id: best.id, tick: this.tick });
    } else {
      const o = this.heldObject();
      if (!o) return;
      this.dropObject(o);
      this.events.push({ type: 'release', id: o.id, tick: this.tick });
    }
  }

  // ------------------------------------------------------------ VEX GO: LED Bumper, Timer
  setLedBrightness(pct) { this.go.ledBrightness = Math.max(0, Math.min(100, pct)); }
  bumperPressed() { return this.isBumped(); }
  resetTimer() { this.go.timerStart = this.tick; }
  timerValue() { return Math.round((this.tick - this.go.timerStart) * DT * 1000) / 1000; }

  // Nâng (down = false) / hạ (down = true) tay gắp
  cmdArm(down) {
    const r = this.robot;
    const id = this.nextCmd();
    const target = down ? 1 : 0;
    if (r.armPos === target) { r.arm = down ? 'down' : 'up'; this.doneId = id; r.motion = null; return id; }
    r.motion = { type: 'arm', id, target };
    return id;
  }

  // Kẹp (close = true) / nhả (close = false)
  cmdClaw(close) {
    const r = this.robot;
    const id = this.nextCmd();
    const target = close ? 1 : 0;
    if (r.clawPos === target) {
      // đã ở trạng thái đó: vẫn thử gắp/nhả để học sinh thấy kết quả
      this.applyClaw(close);
      this.doneId = id; r.motion = null; return id;
    }
    r.motion = { type: 'claw', id, target };
    return id;
  }

  setSpeed(pct) { this.robot.speedPct = Math.max(1, Math.min(100, pct)); }

  setPenDown(down) { this.robot.penDown = down; }
  setPenColor(hex) { this.robot.penColor = hex; }
  setPenWidth(w) { this.robot.penWidth = Math.max(1, Math.min(20, w)); }
  clearDrawing() { this.trail = []; this.trailVersion++; }
  setLed(hex) { this.robot.led = hex; }
  say(text) { this.robot.sayText = text; }
  beep() { this.beeps++; this.events.push({ type: 'beep', tick: this.tick }); }

  // ------------------------------------------------------------ tay gắp
  gripPoint() {
    const r = this.robot;
    return [r.x + sinDeg(r.heading) * ROBOT.gripOffset, r.y + cosDeg(r.heading) * ROBOT.gripOffset];
  }

  heldObject() {
    const id = this.robot.holding;
    return id === null ? null : this.objects.find((o) => o.id === id) || null;
  }

  applyClaw(close) {
    const r = this.robot;
    r.claw = close ? 'closed' : 'open';
    if (close) {
      if (r.holding !== null) return;
      if (r.arm !== 'down') { this.events.push({ type: 'grab_miss', reason: 'arm_up', tick: this.tick }); return; }
      const [gx, gy] = this.gripPoint();
      let best = null, bestD = Infinity;
      for (const o of this.objects) {
        if (o.held || !o.grabbable) continue;
        const d = Math.hypot(o.x - gx, o.y - gy);
        if (d <= o.r + ROBOT.gripReach && d < bestD) { best = o; bestD = d; }
      }
      if (!best) { this.events.push({ type: 'grab_miss', reason: 'nothing', tick: this.tick }); return; }
      best.held = true;
      r.holding = best.id;
      best.x = gx; best.y = gy;
      this.objectsVersion++;
      this.events.push({ type: 'grab', id: best.id, tick: this.tick });
    } else {
      const o = this.heldObject();
      if (!o) return;
      this.dropObject(o);
      this.events.push({ type: 'release', id: o.id, tick: this.tick });
    }
  }

  // Đặt vật xuống ở điểm kẹp; nếu chỗ đó vướng (tường, vật khác) thì tìm chỗ trống gần nhất
  // phía trước hoặc hai bên — không bao giờ đè lên thân robot.
  dropObject(o) {
    const r = this.robot;
    const hx = sinDeg(r.heading), hy = cosDeg(r.heading);
    const lx = hy, ly = -hx; // phía bên phải robot
    const [gx, gy] = this.gripPoint();
    o.held = false;
    r.holding = null;
    const cands = [[0, 0]];
    for (let k = 1; k <= 14; k++) cands.push([k, 0]);
    for (let s = 2; s <= 14; s += 2) cands.push([0, s], [0, -s], [s / 2, s], [s / 2, -s]);
    for (const [fwd, side] of cands) {
      const x = gx + hx * fwd + lx * side, y = gy + hy * fwd + ly * side;
      if (Math.hypot(x - r.x, y - r.y) < ROBOT.radius + o.r - 1e-6) continue;
      if (this.objPenetration(o, x, y) <= 1e-9) { o.x = x; o.y = y; this.objectsVersion++; return; }
    }
    o.x = gx; o.y = gy;
    this.objectsVersion++;
  }

  // ------------------------------------------------------------ va chạm
  // Độ lún sâu nhất của hình tròn robot vào vật cản cố định (<= 0 nghĩa là không chạm)
  penetration(x, y) {
    const f = this.field;
    const R = ROBOT.radius;
    let p = -Infinity;
    if (f.border) {
      p = Math.max(p, R - x, R - y, x - (f.width - R), y - (f.height - R));
    }
    for (const w of f.walls) {
      const d = distPointSegment(x, y, w.x1, w.y1, w.x2, w.y2);
      const q = R + w.t / 2 - d;
      if (q > p) p = q;
    }
    for (const b of f.boxes) {
      const d = pointInBox(x, y, b) ? 0 : distPointBox(x, y, b);
      const q = R - d;
      if (q > p) p = q;
    }
    for (const o of this.objects) {
      if (o.held || o.movable) continue;
      const q = R + o.r - Math.hypot(x - o.x, y - o.y);
      if (q > p) p = q;
    }
    return p;
  }

  // Độ lún của một vật (tròn, bán kính o.r) ở vị trí (x, y) vào tường, khối cố định và vật khác
  objPenetration(o, x, y) {
    const f = this.field;
    const R = o.r;
    let p = -Infinity;
    if (f.border) p = Math.max(p, R - x, R - y, x - (f.width - R), y - (f.height - R));
    for (const w of f.walls) {
      const q = R + w.t / 2 - distPointSegment(x, y, w.x1, w.y1, w.x2, w.y2);
      if (q > p) p = q;
    }
    for (const b of f.boxes) {
      const q = R - (pointInBox(x, y, b) ? 0 : distPointBox(x, y, b));
      if (q > p) p = q;
    }
    for (const other of this.objects) {
      if (other === o || other.held) continue;
      const q = R + other.r - Math.hypot(x - other.x, y - other.y);
      if (q > p) p = q;
    }
    return p;
  }

  // Thử đặt robot ở (nx, ny): trả về danh sách vật bị đẩy [vật, x, y], hoặc null nếu không được
  planMove(nx, ny, p0, dirX, dirY) {
    if (this.penetration(nx, ny) > p0 + 1e-9) return null;
    const pushes = [];
    const R = ROBOT.radius;
    const cx = this.robot.x, cy = this.robot.y;
    for (const o of this.objects) {
      if (o.held || !o.movable) continue;
      const ox = o.x - nx, oy = o.y - ny;
      const d = Math.hypot(ox, oy);
      const minD = R + o.r;
      if (d >= minD - 1e-9) continue;
      // robot đang rời xa vật (đã chạm sẵn) thì không cần đẩy
      if (d >= Math.hypot(o.x - cx, o.y - cy) - 1e-9) continue;
      let ux, uy;
      if (d > 1e-9) { ux = ox / d; uy = oy / d; } else { ux = dirX; uy = dirY; }
      const push = minD - d;
      const tx = o.x + ux * push, ty = o.y + uy * push;
      if (this.objPenetration(o, tx, ty) > Math.max(0, this.objPenetration(o, o.x, o.y)) + 1e-9) return null;
      pushes.push([o, tx, ty]);
    }
    return pushes;
  }

  // Di chuyển tâm robot một đoạn (có dấu) theo hướng hiện tại; đẩy vật nhẹ, dừng khi chạm vật cản.
  // Trả về quãng đường thực sự đi được (>= 0).
  tryMove(dist) {
    const r = this.robot;
    const hx = sinDeg(r.heading), hy = cosDeg(r.heading);
    const dx = hx * dist, dy = hy * dist;
    const sgn = dist >= 0 ? 1 : -1;
    const p0 = Math.max(0, this.penetration(r.x, r.y));
    let frac = 1;
    let plan = this.planMove(r.x + dx, r.y + dy, p0, hx * sgn, hy * sgn);
    if (!plan) {
      let lo = 0, hi = 1;
      let loPlan = [];
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        const p = this.planMove(r.x + dx * mid, r.y + dy * mid, p0, hx * sgn, hy * sgn);
        if (p) { lo = mid; loPlan = p; } else hi = mid;
      }
      frac = lo;
      plan = loPlan;
    }
    if (frac > 0) {
      this.moveTo(r.x + dx * frac, r.y + dy * frac);
      for (const [o, x, y] of plan) { o.x = x; o.y = y; }
      if (plan.length) this.objectsVersion++;
    }
    return Math.abs(dist) * frac;
  }

  moveTo(nx, ny) {
    const r = this.robot;
    const ox = r.x, oy = r.y;
    r.x = nx; r.y = ny;
    const d = Math.hypot(nx - ox, ny - oy);
    r.distanceTravelled += d;
    if (r.penDown && d > 0) this.addTrail(ox, oy, nx, ny);
  }

  addTrail(x1, y1, x2, y2) {
    const r = this.robot;
    const last = this.trail[this.trail.length - 1];
    if (last && last.color === r.penColor && last.width === r.penWidth &&
        Math.abs(last.x2 - x1) < 1e-6 && Math.abs(last.y2 - y1) < 1e-6) {
      // nối dài nét cũ nếu thẳng hàng
      const ax = last.x2 - last.x1, ay = last.y2 - last.y1;
      const bx = x2 - x1, by = y2 - y1;
      const cross = ax * by - ay * bx;
      const dot = ax * bx + ay * by;
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (dot > 0 && Math.abs(cross) <= 1e-6 * la * lb) {
        last.x2 = x2; last.y2 = y2;
        this.trailVersion++;
        return;
      }
    }
    this.trail.push({ x1, y1, x2, y2, color: r.penColor, width: r.penWidth });
    this.trailVersion++;
  }

  // ------------------------------------------------------------ bước mô phỏng
  step() {
    const r = this.robot;
    const m = r.motion;
    r.prevBlocked = r.lastBlocked;
    r.lastBlocked = false;
    const h0 = r.heading, x0 = r.x, y0 = r.y;
    if (m && m.deadline && this.tick >= m.deadline) this.finishMotion('timeout');
    else if (m && this.noDrive() && ['move', 'turn', 'follow', 'drive', 'tank', 'spin'].includes(m.type)) {
      this.events.push({ type: 'no_drive', tick: this.tick });
      this.finishMotion('noDrive');
    } else if (m) {
      if (m.type === 'move') {
        let v = ROBOT.maxSpeed * (m.pct || r.speedPct) / 100 * DT * this.driveK();
        if (this.build) {
          // robot em lắp: tiến theo trung bình hai bên, quay theo hiệu hai bên (phần quay tỉ lệ với quãng đi trong nhịp)
          const [fwd, rot] = this.diffStep(v);
          const k = fwd > 1e-12 ? Math.min(1, m.remaining / fwd) : 0;
          if (rot) r.heading = normAngle(r.heading + m.dir * rot * (k || 1));
          if (rot) m.curved = true;
          v = fwd;
        }
        const want = Math.min(v, m.remaining);
        // sàn trơn: bánh quay đủ "want" (bộ đếm vòng bánh) nhưng robot chỉ đi được một phần, hướng hơi chệch
        const k = this.slipK();
        if (k < 1) { m.slipped = true; r.heading = normAngle(r.heading + this.gauss() * 0.35 * this.sabotage.slip); }
        const real = want * k;
        const moved = this.tryMove(m.dir * real);
        if (moved < real - 1e-9) {
          m.remaining -= moved;
          m.blocked++;
          m.wasBlocked = true;
          this.onBlocked(m.dir);
          if (m.blocked >= ROBOT.blockedTicks) this.finishMotion('blocked');
        } else {
          m.remaining -= m.slipped ? want : moved;   // trượt: bộ đếm vòng bánh tính đủ quãng của lệnh
          m.blocked = 0;
          if (m.remaining <= 1e-9) {
            if (!m.wasBlocked && !m.slipped && !m.curved && this.penetration(m.tx, m.ty) <= 1e-9) this.snapTo(m.tx, m.ty);
            this.finishMotion('done');
          }
        }
      } else if (m.type === 'turn') {
        const w = ROBOT.maxTurnSpeed * (m.pct || r.speedPct) / 100 * DT * this.powerK() * this.turnK();
        const a = Math.min(w, m.remaining);
        // sàn trơn: quay hụt hoặc quá một chút mỗi nhịp
        const s = this.sabotage && this.sabotage.slip;
        const real = s ? a * (1 + s * (0.18 * this.gauss() - 0.08)) : a;
        if (s) m.slipped = true;
        r.heading = normAngle(r.heading + m.dir * real);
        m.remaining -= a;
        if (m.remaining <= 1e-9) {
          if (!m.slipped) r.heading = m.target;
          this.finishMotion('done');
        }
      } else if (m.type === 'follow') {
        const hx = sinDeg(r.heading), hy = cosDeg(r.heading);
        const rx = hy, ry = -hx;   // phía bên phải robot
        const fx = r.x + hx * ROBOT.sensorOffset, fy = r.y + hy * ROBOT.sensorOffset;
        const S = FOLLOW_SPREAD;
        const L = this.onLineAt(fx - rx * S, fy - ry * S, m.white);
        const R = this.onLineAt(fx + rx * S, fy + ry * S, m.white);
        const C = this.onLineAt(fx, fy, m.white);
        const w = ROBOT.maxTurnSpeed * r.speedPct / 100 * DT * this.powerK() * this.turnK();
        const v = ROBOT.maxSpeed * r.speedPct / 100 * DT * this.driveK() * this.slipK() * this.turnK();
        let turn = 0, fwd = 0;
        // ô màu đánh dấu (xanh, đỏ, vàng… — không phải nền, không phải vạch): đi thẳng qua, không quay tìm vạch,
        // để chương trình kịp đọc cảm biến màu (vd "dò line cho đến khi màu là xanh lá")
        const mark = !(L || R || C) && !['white', 'black'].includes(classifyColor(this.floorColorAt(fx, fy)));
        if (L && !R) { turn = -w; fwd = v * 0.35; m.side = -1; }
        else if (R && !L) { turn = w; fwd = v * 0.35; m.side = 1; }
        else if (L || R || C || mark) fwd = v;
        else { turn = (m.side || 1) * w; m.searched += w; }   // mất vạch: quay tìm về phía thấy vạch lần cuối
        if (L || R || C || mark) m.searched = 0;
        if (turn) r.heading = normAngle(r.heading + turn);
        if (m.searched >= 360) {
          this.events.push({ type: 'line_lost', tick: this.tick });
          this.finishMotion('lost');
        } else if (fwd > 0) {
          const want = Math.min(fwd, m.remaining);
          const moved = this.tryMove(want);
          m.remaining -= moved;
          if (moved < want - 1e-9) {
            m.blocked++;
            this.onBlocked(1);
            if (m.blocked >= ROBOT.blockedTicks) this.finishMotion('blocked');
          } else {
            m.blocked = 0;
            if (m.remaining <= 1e-9) this.finishMotion('done');
          }
        }
      } else if (m.type === 'drive') {
        let v = ROBOT.maxSpeed * Math.abs(m.speedPct) / 100 * DT * this.driveK() * this.slipK();
        if (this.sabotage && this.sabotage.slip) r.heading = normAngle(r.heading + this.gauss() * 0.35 * this.sabotage.slip);
        const dir = m.speedPct > 0 ? 1 : -1;
        if (this.build) { const [fwd, rot] = this.diffStep(v); if (rot) r.heading = normAngle(r.heading + dir * rot); v = fwd; }
        const moved = this.tryMove(dir * v);
        if (moved < v - 1e-9) { m.blocked++; this.onBlocked(dir); } else m.blocked = 0;
        if (m.until === 'crash' && m.blocked > 0) this.finishMotion('done');
        else if (m.until === 'object' && this.eyeFoundObject()) this.finishMotion('done');
      } else if (m.type === 'tank') {
        // hai bánh: tiến = trung bình hai bánh, quay = hiệu hai bánh (bánh trái nhanh hơn -> quay sang phải)
        const [kl, kr] = this.sideK();
        const L = m.l * kl, Rr = m.r * kr;
        const w = ROBOT.maxTurnSpeed * (L - Rr) / 200 * DT * this.powerK();
        if (w) r.heading = normAngle(r.heading + w);
        const v = ROBOT.maxSpeed * (L + Rr) / 200 * DT * this.driveK() * this.slipK();
        if (Math.abs(v) > 1e-9) {
          const dir = v > 0 ? 1 : -1;
          const moved = this.tryMove(v);
          if (moved < Math.abs(v) - 1e-9) { m.blocked++; this.onBlocked(dir); } else m.blocked = 0;
        }
      } else if (m.type === 'spin') {
        r.heading = normAngle(r.heading + m.dir * ROBOT.maxTurnSpeed * this.go.turnPct / 100 * DT * this.powerK() * this.turnK());
      } else if (m.type === 'arm') {
        const stepA = 1 / ROBOT.armTicks;
        r.armPos = m.target > r.armPos ? Math.min(m.target, r.armPos + stepA) : Math.max(m.target, r.armPos - stepA);
        if (Math.abs(r.armPos - m.target) < 1e-9) {
          r.armPos = m.target;
          r.arm = m.target === 1 ? 'down' : 'up';
          this.finishMotion('done');
        }
      } else if (m.type === 'claw') {
        const stepC = 1 / ROBOT.clawTicks;
        r.clawPos = m.target > r.clawPos ? Math.min(m.target, r.clawPos + stepC) : Math.max(m.target, r.clawPos - stepC);
        if (Math.abs(r.clawPos - m.target) < 1e-9) {
          r.clawPos = m.target;
          this.applyClaw(m.target === 1);
          this.finishMotion('done');
        }
      }
    }
    // Inertial: góc quay cộng dồn; tốc độ đi hiện tại; gia tốc (g)
    this.go.rotation += angleDiff(h0, r.heading);
    const fwd = (r.x - x0) * sinDeg(r.heading) + (r.y - y0) * cosDeg(r.heading);
    r.velPct = Math.round(fwd / DT / ROBOT.maxSpeed * 100);
    const vNow = fwd / DT;
    this.go.accel = Math.round((vNow - this.go.prevV) / DT / 981 * 100) / 100;
    this.go.prevV = vNow;
    // vật đang gắp đi theo tay gắp
    const held = this.heldObject();
    if (held) {
      const [gx, gy] = this.gripPoint();
      if (held.x !== gx || held.y !== gy) { held.x = gx; held.y = gy; this.objectsVersion++; }
    }
    this.tick++;
  }

  // Đặt robot đúng vị trí đích (bỏ sai số làm tròn) và nối nét bút cho khớp.
  snapTo(x, y) {
    const r = this.robot;
    if (Math.abs(r.x - x) < 1e-6 && Math.abs(r.y - y) < 1e-6) {
      const last = this.trail[this.trail.length - 1];
      if (r.penDown && last && Math.abs(last.x2 - r.x) < 1e-9 && Math.abs(last.y2 - r.y) < 1e-9) {
        last.x2 = x; last.y2 = y;
      }
      r.x = x; r.y = y;
    }
  }

  onBlocked(dir) {
    const r = this.robot;
    r.lastBlocked = true;
    if (dir > 0) r.bumpedTick = this.tick;
    if (!r.prevBlocked) {
      // một lần va chạm mới (không đếm lặp khi robot cứ ép vào tường)
      this.collisions++;
      this.go.crashTick = this.tick;
      this.events.push({ type: 'collision', tick: this.tick, x: r.x + sinDeg(r.heading) * ROBOT.radius * dir, y: r.y + cosDeg(r.heading) * ROBOT.radius * dir });
      // bẫy "va chạm làm rơi đồ": vật đang hút / gắp rơi xuống
      const held = this.sabotage && this.sabotage.drop ? this.heldObject() : null;
      if (held) {
        this.dropObject(held);
        if (r.claw === 'closed') { r.claw = 'open'; r.clawPos = 0; }
        this.events.push({ type: 'dropped', id: held.id, tick: this.tick });
      }
    }
  }

  // ------------------------------------------------------------ cảm biến
  // Robot có đang chạm vật cản (kể cả vật đẩy được) ở phía trước không (công tắc ở mũi robot)
  isBumped() {
    const r = this.robot;
    const probe = 0.6;
    const hx = sinDeg(r.heading), hy = cosDeg(r.heading);
    const p0 = this.penetration(r.x, r.y);
    const p1 = this.penetration(r.x + hx * probe, r.y + hy * probe);
    if (p1 > Math.max(p0, -1e-6) + 1e-9 && p1 > -1e-6) return true;
    const px = r.x + hx * probe, py = r.y + hy * probe;
    for (const o of this.objects) {
      if (o.held || !o.movable) continue;
      const front = (o.x - r.x) * hx + (o.y - r.y) * hy;
      if (front > 0 && Math.hypot(o.x - px, o.y - py) < ROBOT.radius + o.r) return true;
    }
    return false;
  }

  // Khoảng cách tia từ tâm robot theo hướng nhìn tới vật cản gần nhất (đơn vị: lần vector hướng)
  rayHit(includeStatic) {
    const r = this.robot;
    const f = this.field;
    const dx = sinDeg(r.heading), dy = cosDeg(r.heading);
    let t = Infinity, obj = null;
    if (includeStatic) {
      if (f.border) t = rayInsideRect(r.x, r.y, dx, dy, f.width, f.height);
      for (const w of f.walls) {
        // tường dày: lấy 2 cạnh song song + 2 đầu
        const lx = w.x2 - w.x1, ly = w.y2 - w.y1;
        const len = Math.hypot(lx, ly) || 1;
        const nx = -ly / len * w.t / 2, ny = lx / len * w.t / 2;
        const ex = lx / len * w.t / 2, ey = ly / len * w.t / 2;
        const ax = w.x1 - ex, ay = w.y1 - ey, bx = w.x2 + ex, by = w.y2 + ey;
        t = Math.min(t,
          raySegment(r.x, r.y, dx, dy, ax + nx, ay + ny, bx + nx, by + ny),
          raySegment(r.x, r.y, dx, dy, ax - nx, ay - ny, bx - nx, by - ny),
          raySegment(r.x, r.y, dx, dy, ax + nx, ay + ny, ax - nx, ay - ny),
          raySegment(r.x, r.y, dx, dy, bx + nx, by + ny, bx - nx, by - ny));
      }
      for (const b of f.boxes) t = Math.min(t, rayBox(r.x, r.y, dx, dy, b));
    }
    for (const o of this.objects) {
      if (o.held) continue;
      const to = rayCircle(r.x, r.y, dx, dy, o.x, o.y, o.r);
      if (to < t) { t = to; obj = o; }
    }
    return { t, obj };
  }

  // Khoảng cách (cm) từ mặt trước robot tới vật cản gần nhất phía trước
  distance() {
    const d = this.rayHit(true).t - ROBOT.radius;
    if (!Number.isFinite(d) || d > ROBOT.distanceRange) return ROBOT.distanceRange;
    return Math.max(0, round1(d));
  }

  // Màu của vật ngay trước mũi robot (hoặc vật đang gắp); 'none' nếu không có
  objectColor() {
    const held = this.heldObject();
    if (held) return held.colorName;
    const { t, obj } = this.rayHit(true);
    if (obj && t - ROBOT.radius <= ROBOT.objectSight) return obj.colorName;
    return 'none';
  }

  // Màu mặt sân tại một điểm (hex)
  floorColorAt(x, y) {
    const f = this.field;
    let c = f.background;
    for (const z of f.zones) {
      if (z.hidden) continue;
      let inside = false;
      if (z.shape === 'circle') inside = (x - z.x) ** 2 + (y - z.y) ** 2 <= z.r * z.r;
      else if (z.shape === 'polygon' && z.points) inside = pointInPolygon(x, y, z.points);
      else inside = x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
      if (inside && !z.outline) c = z.color;
    }
    for (const ln of f.lines) {
      const pts = ln.points;
      const n = ln.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (distPointSegment(x, y, a[0], a[1], b[0], b[1]) <= ln.width / 2) { c = ln.color; break; }
      }
    }
    return c;
  }

  sensorPoint() {
    const r = this.robot;
    const e = this.build && this.build.eye;
    if (e) {
      // mắt ở chỗ gắn thật: fwd cm phía trước tâm, side cm sang phải
      const hx = sinDeg(r.heading), hy = cosDeg(r.heading);
      return [r.x + hx * e.fwd + hy * e.side, r.y + hy * e.fwd - hx * e.side];
    }
    return [r.x + sinDeg(r.heading) * ROBOT.sensorOffset, r.y + cosDeg(r.heading) * ROBOT.sensorOffset];
  }

  color() {
    const [x, y] = this.sensorPoint();
    return classifyColor(this.floorColorAt(x, y));
  }

  brightness() {
    const [x, y] = this.sensorPoint();
    return brightnessOf(this.floorColorAt(x, y));
  }

  // Vùng (zone) có id cho trước có chứa điểm (x, y) không — dùng để chấm bài
  zoneContains(id, x, y) {
    const z = this.field.zones.find((q) => q.id === id);
    if (!z) return false;
    if (z.shape === 'circle') return (x - z.x) ** 2 + (y - z.y) ** 2 <= z.r * z.r;
    if (z.shape === 'polygon' && z.points) return pointInPolygon(x, y, z.points);
    return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
  }

  // Ảnh chụp trạng thái (để kiểm thử tính tất định)
  snapshot() {
    const r = this.robot;
    return {
      tick: this.tick,
      x: r.x, y: r.y, heading: r.heading,
      penDown: r.penDown, trail: this.trail.map((s) => [s.x1, s.y1, s.x2, s.y2, s.color, s.width]),
      collisions: this.collisions,
      arm: r.arm, claw: r.claw, holding: r.holding,
      objects: this.objects.map((o) => [o.id, o.x, o.y, o.held]),
    };
  }
}
