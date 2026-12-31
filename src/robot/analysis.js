// Xưởng VEX IQ tự do – đọc cấu tạo robot em lắp: thân robot, động cơ nào kéo bánh nào (qua trục và bánh răng),
// bên trái / phải, tỉ số truyền, tốc độ, cảm biến, thiết bị nào dùng được cho khối VEXcode GO, và các cảnh báo.
// Thuần: không đụng giao diện; chạy được trên máy chủ và trong kiểm thử.
import { CATALOG } from './parts.js';
import { isFastener, partBox, worldHoles, piercings, rotApply, canChain } from './assembly.js';

export const MOTOR_RPM = 120;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const parallel = (a, b) => Math.abs(Math.abs(dot(a, b)) - 1) < 1e-9;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const round1 = (v) => Math.round(v * 10) / 10;
const boxHit = (a, b, eps = 0.05) => [0, 1, 2].every((i) => a.min[i] - eps <= b.max[i] && b.min[i] - eps <= a.max[i]);

function unionFind(keys) {
  const root = new Map(keys.map((k) => [k, k]));
  const find = (x) => { while (root.get(x) !== x) { root.set(x, root.get(root.get(x))); x = root.get(x); } return x; };
  const join = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) root.set(rb, ra); };
  return { find, join };
}

const funcOf = (p) => CATALOG[p.type].func || {};

export const LINK_MM = 6.35; // bước xích / bánh xích (0,5 lỗ)

export function analyzeRobot({ parts = [], wires = {}, chains = [] } = {}) {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const solids = parts.filter((p) => !isFastener(p));
  const fasts = parts.filter(isFastener);
  const holes = new Map(solids.map((p) => [p.id, worldHoles(p)]));
  const boxes = new Map(parts.map((p) => [p.id, partBox(p)]));

  // 1. Chốt / trục xuyên chi tiết nào (lọc nhanh bằng hộp bao)
  const pierce = new Map(); // fastId -> [{ part, holes }]
  for (const f of fasts) {
    const fb = boxes.get(f.id);
    const hit = [];
    for (const s of solids) {
      if (!boxHit(fb, boxes.get(s.id))) continue;
      const hs = piercings(f, s, holes.get(s.id));
      if (hs.length) hit.push({ part: s, holes: hs });
    }
    pierce.set(f.id, hit);
  }

  // 2. Liên kết cứng: giống fixation() – chi tiết lẻ loi và chốt xuyên < 2 chi tiết là "chưa cố định"
  const uf = unionFind(solids.map((p) => p.id));
  const loose = [];
  for (const f of fasts) {
    const hit = pierce.get(f.id);
    if (hit.length < 2) loose.push(f.id);
    for (let i = 1; i < hit.length; i++) uf.join(hit[i - 1].part.id, hit[i].part.id);
  }
  const groups = new Map();
  for (const p of solids) {
    const r = uf.find(p.id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(p.id);
  }
  if (solids.length >= 2) for (const g of groups.values()) if (g.length < 2) loose.push(...g);

  const brainPart = solids.find((p) => funcOf(p).brain);
  const brain = brainPart ? brainPart.id : null;
  let bodyRoot = brain ? uf.find(brain) : null;
  if (!bodyRoot) {
    let best = null;
    for (const [r, g] of groups) if (g.length >= 2 && (!best || g.length > groups.get(best).length)) best = r;
    bodyRoot = best;
  }
  const body = bodyRoot ? groups.get(bodyRoot).slice() : [];
  const detached = [];
  for (const [r, g] of groups) if (r !== bodyRoot && g.length >= 2) detached.push(...g);

  // 3. Cụm quay: trục xuyên lỗ vuông thì quay cùng; động cơ chỉ quay ở lỗ trục ra (nút "m:id")
  const spinKey = (p) => (funcOf(p).motor ? 'm:' + p.id : p.id);
  const spinKeys = [...solids.filter((p) => holes.get(p.id).some((h) => h.shape === 'square')).map(spinKey), ...fasts.filter((f) => CATALOG[f.type].fastener.kind === 'axle').map((f) => f.id)];
  const spin = unionFind(spinKeys);
  for (const f of fasts) {
    if (CATALOG[f.type].fastener.kind !== 'axle') continue;
    for (const { part, holes: hs } of pierce.get(f.id)) if (hs.some((h) => h.shape === 'square')) spin.join(f.id, spinKey(part));
  }

  // 4. Bánh răng ăn khớp giữa các cụm quay
  const gears = solids.filter((p) => funcOf(p).gear).map((p) => ({ p, teeth: funcOf(p).gear.teeth, axis: holes.get(p.id)[0].axis }));
  const mesh = new Map(); // spinRoot -> [{ to, a: răng phía này, b: răng phía kia }]
  const addMesh = (x, y, a, b) => { if (!mesh.has(x)) mesh.set(x, []); mesh.get(x).push({ to: y, a, b }); };
  for (let i = 0; i < gears.length; i++) for (let j = i + 1; j < gears.length; j++) {
    const g = gears[i], h = gears[j];
    if (!parallel(g.axis, h.axis)) continue;
    const d = sub(h.p.pos, g.p.pos);
    const axial = dot(d, g.axis);
    if (Math.abs(axial) >= 0.3) continue;
    const radial = Math.sqrt(Math.max(0, dot(d, d) - axial * axial));
    if (Math.abs(radial - (g.teeth + h.teeth) / 24) > 0.1) continue;
    const rg = spin.find(g.p.id), rh = spin.find(h.p.id);
    if (rg === rh) continue;
    addMesh(rg, rh, g.teeth, h.teeth);
    addMesh(rh, rg, h.teeth, g.teeth);
  }

  // 4b. Xích / bánh xích: nối hai cụm quay cùng chiều, tỉ số theo số răng; hai nhông không còn thẳng hàng → chainGap
  const chainGap = [];
  const treads = [];
  for (const c of Array.isArray(chains) ? chains : []) {
    const pa = byId.get(c.a), pb = byId.get(c.b);
    if (!pa || !pb || !funcOf(pa).sprocket || !funcOf(pb).sprocket) continue;
    if (!canChain(pa, pb)) { chainGap.push(pa.id, pb.id); continue; }
    const ta = funcOf(pa).sprocket.teeth, tb = funcOf(pb).sprocket.teeth;
    const ra = spin.find(pa.id), rb = spin.find(pb.id);
    if (ra !== rb) { addMesh(ra, rb, ta, tb); addMesh(rb, ra, tb, ta); }
    if (c.kind === 'tread') {
      const bottom = Math.min(boxes.get(pa.id).min[2], boxes.get(pb.id).min[2]) - 0.25;
      treads.push({ id: pa.id, parts: [pa, pb], x: (pa.pos[0] + pb.pos[0]) / 2, bottom });
    }
  }

  // 5. Động cơ: lan từ trục ra qua bánh răng / xích, gom bánh xe / bánh xích và tỉ số
  const solidMinZ = Math.min(solids.length ? Math.min(...solids.map((p) => boxes.get(p.id).min[2])) : 0, ...treads.map((t) => t.bottom));
  const bodyBox = body.length ? body.reduce((acc, id) => {
    const b = boxes.get(id);
    return { min: Math.min(acc.min, b.min[0]), max: Math.max(acc.max, b.max[0]) };
  }, { min: Infinity, max: -Infinity }) : { min: 0, max: 0 };
  const bodyCx = (bodyBox.min + bodyBox.max) / 2;
  const wheels = solids.filter((p) => funcOf(p).wheel);
  // "con lăn" chạm đất: bánh xe (quãng đường mỗi vòng = travel) hoặc vòng bánh xích (mỗi vòng nhông = số răng × 6,35 mm)
  const rollers = [
    ...wheels.map((w) => ({ id: w.id, x: w.pos[0], bottom: boxes.get(w.id).min[2], via: [{ part: w, travel: funcOf(w).wheel.travel, diameter: funcOf(w).wheel.diameter }] })),
    ...treads.map((t) => ({ id: t.id, x: t.x, bottom: t.bottom, via: t.parts.map((q) => ({ part: q, travel: Math.round(funcOf(q).sprocket.teeth * LINK_MM * 10) / 10, diameter: CATALOG[q.type].size[0] })) })),
  ];
  const grounded = (w) => w.bottom - solidMinZ < 0.05;
  const noGround = [];

  const motors = solids.filter((p) => funcOf(p).motor).map((m, k) => {
    const start = spin.find('m:' + m.id);
    const ratioOf = new Map([[start, { num: 1, den: 1 }]]);
    const queue = [start];
    while (queue.length) {
      const r = queue.shift();
      const cur = ratioOf.get(r);
      for (const e of mesh.get(r) || []) {
        if (ratioOf.has(e.to)) continue;
        const num = cur.num * e.a, den = cur.den * e.b, g = gcd(num, den);
        ratioOf.set(e.to, { num: num / g, den: den / g });
        queue.push(e.to);
      }
    }
    const reach = (r) => r.via.find((v) => ratioOf.has(spin.find(v.part.id))) || null;
    const driven = rollers.filter((r) => reach(r));
    const onGround = driven.filter(grounded);
    if (driven.length && !onGround.length) noGround.push(m.id);
    const main = onGround[0] || driven[0] || null;
    const mv = main ? reach(main) : null;
    const ratio = mv ? ratioOf.get(spin.find(mv.part.id)) : { num: 1, den: 1 };
    const wf = mv ? { travel: mv.travel, diameter: mv.diameter } : null;
    const role = onGround.length ? 'drive' : 'aux';
    let side = null;
    if (role === 'drive') {
      const cx = onGround.reduce((s, w) => s + w.x, 0) / onGround.length;
      if (cx - bodyCx <= -0.25) side = 'left';
      else if (cx - bodyCx >= 0.25) side = 'right';
    }
    const speed = wf ? round1((MOTOR_RPM / 60) * (ratio.num / ratio.den) * (wf.travel / 10)) : 0;
    return {
      id: m.id, n: k + 1, port: wires[m.id] || null, role, side,
      wheels: driven.map((r) => reach(r).part.id), diameter: wf ? wf.diameter : null, travel: wf ? wf.travel : null, ratio, speed,
    };
  });

  // 6. Bánh xe sát trục ra động cơ mà không có trục xuyên cả hai
  const wheelNoShaft = [];
  for (const w of wheels) {
    const wh = holes.get(w.id)[0];
    for (const m of solids.filter((p) => funcOf(p).motor)) {
      const mh = holes.get(m.id).find((h) => h.shape === 'square');
      if (!mh || !parallel(wh.axis, mh.axis)) continue;
      const v = sub(wh.p, mh.p);
      const t = dot(v, mh.axis);
      if (Math.sqrt(Math.max(0, dot(v, v) - t * t)) >= 0.05) continue;
      if (Math.abs(t) > wh.d / 2 + mh.d / 2 + 0.05) continue;
      if (spin.find(w.id) !== spin.find('m:' + m.id)) { wheelNoShaft.push(w.id); break; }
    }
  }

  const sensors = solids.filter((p) => funcOf(p).sensor).map((p) => ({ id: p.id, kind: funcOf(p).sensor, port: wires[p.id] || null }));
  const driveL = motors.filter((m) => m.role === 'drive' && m.side === 'left');
  const driveR = motors.filter((m) => m.role === 'drive' && m.side === 'right');
  const avg = (ms) => (ms.length ? round1(ms.reduce((s, m) => s + m.speed, 0) / ms.length) : 0);
  const drive = { left: driveL.map((m) => m.id), right: driveR.map((m) => m.id), speedL: avg(driveL), speedR: avg(driveR) };
  const firstWired = (list) => (list.find((x) => x.port) || {}).id || null;
  const go = {
    drive: driveL.some((m) => m.port) && driveR.some((m) => m.port),
    eye: firstWired(sensors.filter((s) => s.kind === 'optical')),
    bumper: firstWired(sensors.filter((s) => s.kind === 'bumper')),
    ledBumper: firstWired(sensors.filter((s) => s.kind === 'touchled')),
    distance: firstWired(sensors.filter((s) => s.kind === 'distance')),
    claw: firstWired(motors.filter((m) => m.role === 'aux')),
  };

  const warnings = [];
  const push = (code, ids) => { if (ids.length) warnings.push({ code, ids, n: ids.length }); };
  push('loose', loose);
  push('detached', detached);
  if (!brain) warnings.push({ code: 'noBrain' });
  if (brain) {
    push('motorNoWire', motors.filter((m) => !m.port).map((m) => m.id));
    push('sensorNoWire', sensors.filter((s) => !s.port).map((s) => s.id));
  }
  const anyDrive = driveL.length + driveR.length > 0;
  if (!anyDrive && !motors.some((m) => m.role === 'drive')) warnings.push({ code: 'noDrive' });
  else if (!driveL.length || !driveR.length) warnings.push({ code: 'oneSide' });
  else if (Math.abs(drive.speedL - drive.speedR) > 0.1 * Math.max(drive.speedL, drive.speedR)) warnings.push({ code: 'speedMismatch' });
  push('noGround', noGround);
  push('wheelNoShaft', wheelNoShaft);
  push('chainGap', [...new Set(chainGap)]);

  return { brain, body, detached, loose, motors, sensors, drive, go, warnings };
}

// Vị trí cổng trên bộ não (toạ độ xưởng): cổng 1–6 dọc cạnh trái, 7–12 dọc cạnh phải, ngay dưới mặt trên
export function brainPortPos(brain, port) {
  const c = CATALOG[brain.type];
  const [w, l, h] = c.size;
  const k = (port - 1) % 6;
  const local = [port <= 6 ? -w / 2 : w / 2, -l / 2 + (l / 6) * (k + 0.5), h / 2 - 0.25];
  return add3(brain.pos, rotApply(brain.rot, local));
}
// Điểm nối dây trên thiết bị: giữa mặt trên của hộp bao
export function deviceWirePos(part) {
  const b = partBox(part);
  return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.max[2]];
}
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
