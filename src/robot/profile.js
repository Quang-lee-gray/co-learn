// Xưởng VEX IQ tự do (bản 2.21.0-beta.29): "hồ sơ chạy thử" — đổi cấu tạo robot em lắp (analyzeRobot) thành con số cho
// sân mô phỏng: hệ số tốc độ mỗi bên (robot chuẩn = 40 cm/s = 1), có hệ truyền động không, mắt (Eye Sensor) gắn ở đâu,
// có Bumper / LED Bumper / tay kẹp không, và hình chiếu từ trên xuống để vẽ robot trên sân.
// Chỉ thiết bị đã cắm dây mới hoạt động. Thuần — không đụng giao diện.
import { CATALOG, PALETTE } from './parts.js';
import { partBox } from './assembly.js';
import { analyzeRobot } from './analysis.js';
import { normalizeGarage } from './garage.js';

export const STD_SPEED = 40;   // cm/s của robot chuẩn (bánh 200 mm, tỉ số 1 : 1)
export const UNIT_CM = 1.27;   // một bước lỗ

const round3 = (v) => Math.round(v * 1000) / 1000;

export function buildProfile({ parts = [], wires = {}, chains = [] } = {}) {
  const a = analyzeRobot({ parts, wires, chains });
  const byId = new Map(parts.map((p) => [p.id, p]));
  const side = (list) => {
    const ms = list.map((id) => a.motors.find((m) => m.id === id)).filter((m) => m && m.port);
    return ms.length ? round3(ms.reduce((s, m) => s + m.speed, 0) / ms.length / STD_SPEED) : 0;
  };
  const kL = side(a.drive.left), kR = side(a.drive.right);
  const drive = kL && kR ? 'both' : kL ? 'left' : kR ? 'right' : 'none';

  // tâm thân robot (hộp bao các chi tiết thân); không có thân thì lấy mọi chi tiết thường
  const bodyIds = a.body.length ? a.body : parts.filter((p) => !CATALOG[p.type].fastener).map((p) => p.id);
  const boxes = bodyIds.map((id) => [id, partBox(byId.get(id))]);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const [, b] of boxes) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b.min[i]); hi[i] = Math.max(hi[i], b.max[i]); }
  const cx = boxes.length ? (lo[0] + hi[0]) / 2 : 0, cy = boxes.length ? (lo[1] + hi[1]) / 2 : 0, z0 = boxes.length ? lo[2] : 0;

  // mắt: cảm biến màu đã cắm dây; phía trước robot là −y của xưởng
  let eye = null;
  if (a.go.eye) {
    const b = partBox(byId.get(a.go.eye));
    eye = { fwd: round3((cy - (b.min[1] + b.max[1]) / 2) * UNIT_CM), side: round3(((b.min[0] + b.max[0]) / 2 - cx) * UNIT_CM) };
  }

  // hình chiếu: cm, so với tâm thân; x phải, y TRƯỚC (đảo dấu y của xưởng), z từ đáy robot
  const shape = boxes.map(([id, b]) => {
    const p = byId.get(id), c = CATALOG[p.type];
    return {
      id, type: p.type,
      x: round3(((b.min[0] + b.max[0]) / 2 - cx) * UNIT_CM), y: round3((cy - (b.min[1] + b.max[1]) / 2) * UNIT_CM),
      w: round3((b.max[0] - b.min[0]) * UNIT_CM), l: round3((b.max[1] - b.min[1]) * UNIT_CM),
      z: round3((b.min[2] - z0) * UNIT_CM), h: round3((b.max[2] - b.min[2]) * UNIT_CM),
      color: PALETTE[p.color] || PALETTE[c.color], round: !!(c.func && (c.func.wheel || c.func.gear || c.func.sprocket)),
    };
  });
  // bánh xích: dải cao su đen ôm hai nhông (hình chiếu từ trên xuống)
  for (const ch of chains) {
    if (ch.kind !== 'tread') continue;
    const pa = byId.get(ch.a), pb = byId.get(ch.b);
    if (!pa || !pb) continue;
    const ba = partBox(pa), bb = partBox(pb);
    const mn = [0, 1, 2].map((i) => Math.min(ba.min[i], bb.min[i])), mx = [0, 1, 2].map((i) => Math.max(ba.max[i], bb.max[i]));
    const xc = (mn[0] + mx[0]) / 2;
    shape.push({ id: 'tread:' + pa.id, type: 'tread', x: round3((xc - cx) * UNIT_CM), y: round3((cy - (mn[1] + mx[1]) / 2) * UNIT_CM),
      w: round3(1 * UNIT_CM), l: round3((mx[1] - mn[1] + 0.4) * UNIT_CM), z: round3((mn[2] - 0.25 - z0) * UNIT_CM), h: round3((mx[2] - mn[2] + 0.5) * UNIT_CM), color: '#22262C', round: false });
  }
  shape.sort((s, t) => s.z + s.h - (t.z + t.h));

  return { kL, kR, drive, eye, bumper: !!a.go.bumper, ledBumper: !!a.go.ledBumper, claw: !!a.go.claw, shape };
}

// Hồ sơ của một robot trong kho (null nếu không có hoặc chưa có chi tiết nào)
export function profileOf(garage, robotId) {
  if (!garage) return null;
  const r = normalizeGarage(garage).robots.find((x) => x.id === robotId);
  if (!r || !r.parts.length) return null;
  return buildProfile({ parts: r.parts, wires: r.wires, chains: r.chains });
}
