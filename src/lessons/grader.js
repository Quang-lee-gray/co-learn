// Bộ chấm bài: theo dõi lần chạy (Recorder), kiểm tra từng điều kiện, gộp kết quả các sân thử -> số sao.
// Không phụ thuộc giao diện: chạy được trên trình duyệt (lần chạy học sinh xem) và trong Node (tự kiểm thử lời giải).
import { distPointSegment, angleDiff } from '../engine/geometry.js';
import { classifyColor } from '../engine/colors.js';

const GOAL_CHECK_EVERY = 6; // bài "về đích": cứ 0,1 giây kiểm tra một lần

// ------------------------------------------------------------------ theo dõi lần chạy
export class Recorder {
  constructor(lesson) {
    this.output = '';
    this.timedOut = false;
    this.visits = [];
    this.inside = new Set();
    this.left = new Set();
    this.watchVisit = [];
    this.watchStay = [];
    this.watchTouch = false;
    this.touched = false;
    for (const c of [...lesson.pass, ...lesson.stars2, ...lesson.stars3]) {
      if (c.type === 'visitZones') for (const z of c.zones || []) if (!this.watchVisit.includes(z)) this.watchVisit.push(z);
      if (c.type === 'stayInZone' && !this.watchStay.includes(c.zone)) this.watchStay.push(c.zone);
      if (c.type === 'touch') this.watchTouch = true;
    }
  }

  onTick(world) {
    const r = world.robot;
    if (this.watchTouch && !this.touched && world.isBumped()) this.touched = true;
    for (const id of this.watchVisit) {
      const inside = world.zoneContains(id, r.x, r.y);
      if (inside && !this.inside.has(id)) { this.inside.add(id); this.visits.push(id); } else if (!inside) this.inside.delete(id);
    }
    for (const id of this.watchStay) if (!world.zoneContains(id, r.x, r.y)) this.left.add(id);
  }
}

// ------------------------------------------------------------------ so khớp hình vẽ
function segmentsOf(trail) {
  return trail.map((s) => (Array.isArray(s) ? s : [s.x1, s.y1, s.x2, s.y2])).filter((s) => Math.hypot(s[2] - s[0], s[3] - s[1]) > 1e-6);
}

function samplePoints(segs, step) {
  const pts = [];
  for (const [x1, y1, x2, y2] of segs) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 0; i <= n; i++) pts.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]);
  }
  return pts;
}

function nearFraction(pts, segs, tol) {
  if (!pts.length) return 0;
  let ok = 0;
  for (const [x, y] of pts) {
    for (const s of segs) {
      if (distPointSegment(x, y, s[0], s[1], s[2], s[3]) <= tol) { ok++; break; }
    }
  }
  return ok / pts.length;
}

// Hình học sinh vẽ (drawn) có giống hình mẫu (target) không, cho phép lệch tol cm.
// Mặc định chấp nhận hình ở chỗ khác / xoay / lật (rẽ trái thay vì rẽ phải); fixed = true: phải đúng vị trí.
export function matchShape(drawnTrail, targetTrail, opts = {}) {
  const tol = opts.tolerance || 4;
  const D = segmentsOf(drawnTrail);
  const T0 = segmentsOf(targetTrail);
  if (!D.length) return { ok: false, coverage: 0, precision: 0, empty: true };
  if (!T0.length) return { ok: true, coverage: 1, precision: 1 };
  const dPts = samplePoints(D, 2);
  const evalT = (T) => {
    const coverage = nearFraction(samplePoints(T, 2), D, tol);
    const precision = nearFraction(dPts, T, tol);
    return { coverage, precision, score: Math.min(coverage, precision) };
  };
  let best = evalT(T0);
  if (!opts.fixed && best.score < 0.999) {
    const [ax, ay] = [T0[0][0], T0[0][1]];
    const [bx, by] = [D[0][0], D[0][1]];
    const dAngle = Math.atan2(D[0][3] - D[0][1], D[0][2] - D[0][0]);
    for (const mirror of [false, true]) {
      const m = (x, y) => (mirror ? [-(x - ax), y - ay] : [x - ax, y - ay]);
      const f0 = m(T0[0][2], T0[0][3]);
      const tAngle = Math.atan2(f0[1], f0[0]);
      const angles = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2, dAngle - tAngle];
      for (const th of angles) {
        const c = Math.cos(th), s = Math.sin(th);
        const tr = (x, y) => { const [u, v] = m(x, y); return [bx + u * c - v * s, by + u * s + v * c]; };
        const T = T0.map(([x1, y1, x2, y2]) => [...tr(x1, y1), ...tr(x2, y2)]);
        const r = evalT(T);
        if (r.score > best.score) best = r;
        if (best.score >= 0.999) break;
      }
      if (best.score >= 0.999) break;
    }
  }
  const need = opts.minScore || 0.96;
  return { ok: best.coverage >= need && best.precision >= need, coverage: best.coverage, precision: best.precision };
}

// ------------------------------------------------------------------ từng điều kiện
function zoneOf(field, id) { return field.zones.find((z) => z.id === id) || null; }

function distToZone(z, x, y) {
  if (!z) return Infinity;
  if (z.shape === 'circle') return Math.max(0, Math.hypot(x - z.x, y - z.y) - z.r);
  if (z.shape === 'polygon' && z.points) {
    let d = Infinity;
    const p = z.points;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; d = Math.min(d, distPointSegment(x, y, a[0], a[1], b[0], b[1])); }
    return d;
  }
  const dx = Math.max(z.x - x, 0, x - (z.x + z.w));
  const dy = Math.max(z.y - y, 0, y - (z.y + z.h));
  return Math.hypot(dx, dy);
}

export function objectMatches(o, filter) {
  if (!filter) return true;
  if (filter.kind && o.kind !== filter.kind) return false;
  if (filter.color && o.colorName !== filter.color) return false;
  return true;
}

const r1 = (v) => Math.round(v * 10) / 10;
const norm = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

// ctx = { world, field, recorder, info (codeInfo), reference: { trail, output } }
export function evaluateCheck(check, ctx) {
  const { world, recorder, info } = ctx;
  const r = world.robot;
  switch (check.type) {
    case 'reachZone': {
      const [x, y] = check.sensor ? world.sensorPoint() : [r.x, r.y];
      const ok = world.zoneContains(check.zone, x, y);
      return { ok, params: { dist: ok ? 0 : r1(distToZone(zoneOf(world.field, check.zone), x, y)) } };
    }
    case 'visitZones': {
      const want = check.zones || [];
      if (check.ordered === false) {
        const missing = want.filter((z) => !recorder.visits.includes(z));
        return { ok: !missing.length, params: { missing: missing[0] || null } };
      }
      let k = 0;
      for (const v of recorder.visits) if (v === want[k]) k++;
      return { ok: k >= want.length, params: { missing: k < want.length ? want[k] : null, reached: k } };
    }
    case 'stayInZone':
      return { ok: !recorder.left.has(check.zone), params: {} };
    case 'drawShape': {
      const target = (ctx.reference && ctx.reference.trail) || [];
      const m = matchShape(world.trail, target, { tolerance: check.tolerance, fixed: check.fixed });
      let ok = m.ok;
      let wrongColor = false;
      if (ok && check.color) {
        wrongColor = world.trail.some((s) => classifyColor(s.color) !== check.color);
        ok = !wrongColor;
      }
      return { ok, params: { percent: Math.round(Math.min(m.coverage, m.precision) * 100), missing: m.coverage < 0.96, extra: m.precision < 0.96, empty: !!m.empty, wrongColor } };
    }
    case 'objectsInZone': {
      const objs = world.objects.filter((o) => objectMatches(o, check.filter));
      const inside = objs.filter((o) => !o.held && world.zoneContains(check.zone, o.x, o.y)).length;
      const need = check.count === undefined || check.count === 'all' ? objs.length : Math.min(objs.length, Number(check.count));
      return { ok: inside >= need, params: { got: inside, need } };
    }
    case 'objectsOutOfZone': {
      const objs = world.objects.filter((o) => objectMatches(o, check.filter));
      const outside = objs.filter((o) => !world.zoneContains(check.zone, o.x, o.y)).length;
      const need = check.count === undefined || check.count === 'all' ? objs.length : Math.min(objs.length, Number(check.count));
      return { ok: outside >= need, params: { got: outside, need, left: objs.length - outside } };
    }
    case 'noCollision':
      return { ok: world.collisions === 0, params: { count: world.collisions } };
    case 'touch':
      return { ok: recorder.touched || world.collisions > 0, params: {} };
    case 'maxTime':
      return { ok: world.time <= Number(check.seconds) + 1e-9, params: { time: r1(world.time) } };
    case 'maxBlocks':
      if (info.mode !== 'blocks' || info.blockCount === null) return { ok: true, params: { na: true } };
      return { ok: info.blockCount <= Number(check.count), params: { got: info.blockCount } };
    case 'maxLines':
      if (info.mode !== 'python') return { ok: true, params: { na: true } };
      return { ok: info.lines <= Number(check.count), params: { got: info.lines } };
    case 'mustUse':
      return { ok: !!info.features[check.feature], params: {} };
    case 'requireMode':
      return { ok: info.mode === check.mode, params: {} };
    case 'output': {
      const got = norm(recorder.output);
      const want = check.matchSolution ? norm((ctx.reference && ctx.reference.output) || '') : norm(check.equals || '');
      const ok = check.contains ? got.includes(norm(check.contains)) : got === want;
      const last = got.split('\n').pop();
      return { ok, params: { got: last.length > 40 ? last.slice(0, 40) + '…' : last, empty: !got } };
    }
    case 'sensorRange': {
      const v = check.sensor === 'brightness' ? world.brightness() : world.distance();
      const min = check.min === undefined ? -Infinity : Number(check.min);
      const max = check.max === undefined ? Infinity : Number(check.max);
      return { ok: v >= min && v <= max, params: { value: v } };
    }
    case 'floorColor': {
      const c = world.color();
      return { ok: c === check.color, params: { got: c } };
    }
    case 'beep':
      return { ok: world.beeps > 0, params: {} };
    // đèn LED Bumper (VEX GO): màu hiện tại của đèn ('off' = tắt)
    case 'led': {
      const hex = world.robot.led;
      const got = !hex ? 'off' : (classifyColor(hex) === 'red' ? 'red' : (classifyColor(hex) === 'green' ? 'green' : classifyColor(hex)));
      return { ok: got === (check.color || 'red'), params: { got } };
    }
    case 'pose': {
      const d = Math.hypot(r.x - Number(check.x), r.y - Number(check.y));
      let ok = d <= (Number(check.tolerance) || 3);
      let headingOff = 0;
      if (ok && check.heading !== undefined) {
        headingOff = Math.abs(angleDiff(r.heading, Number(check.heading)));
        ok = headingOff <= (Number(check.headingTolerance) || 5);
      }
      return { ok, params: { dist: r1(d), x: Math.round(r.x), y: Math.round(r.y), heading: Math.round(r.heading), headingOff: Math.round(headingOff) } };
    }
    case 'say': {
      const said = String(r.sayText || '');
      const ok = check.text ? said.toLowerCase().includes(String(check.text).toLowerCase()) : !!said;
      return { ok, params: { got: said } };
    }
    default:
      return { ok: true, params: {} };
  }
}

export function evaluateGroup(checks, ctx) {
  return checks.map((check) => ({ check, ...evaluateCheck(check, ctx) }));
}

export function evaluateVariant(lesson, ctx) {
  return {
    pass: evaluateGroup(lesson.pass, ctx),
    stars2: evaluateGroup(lesson.stars2, ctx),
    stars3: evaluateGroup(lesson.stars3, ctx),
  };
}

// ------------------------------------------------------------------ gắn bộ chấm vào một lần chạy
// Trả về bộ điều khiển: theo dõi từng nhịp, dừng sớm khi về đích (bài "goal") hoặc hết giờ.
export function attachGrading(runner, lesson, { info, reference, variant = 0 }) {
  const recorder = new Recorder(lesson);
  const ctl = { lesson, variant, recorder, info, reference, finishedBy: null, ticks: 0 };
  runner.tickHook = (world, rn) => {
    ctl.ticks++;
    recorder.onTick(world);
    if (rn.state !== 'running') return;
    if (world.time >= lesson.timeLimit - 1e-9) {
      recorder.timedOut = true;
      ctl.finishedBy = 'time';
      rn.finishEarly();
      return;
    }
    if (lesson.end === 'goal' && ctl.ticks % GOAL_CHECK_EVERY === 0) {
      const ctx = { world, field: world.field, recorder, info, reference };
      if (lesson.pass.every((c) => evaluateCheck(c, ctx).ok)) { ctl.finishedBy = 'goal'; rn.finishEarly(); }
    }
  };
  ctl.detach = () => { if (runner.tickHook) runner.tickHook = null; };
  ctl.evaluate = () => {
    const world = runner.world;
    const ctx = { world, field: world.field, recorder, info, reference };
    return {
      variant,
      items: evaluateVariant(lesson, ctx),
      timedOut: recorder.timedOut,
      error: runner.state === 'error' ? (runner.error || true) : null,
      time: world.time,
    };
  };
  return ctl;
}

// Gộp kết quả các sân thử -> số sao. Một điều kiện chỉ đạt khi đạt trên mọi sân thử.
export function combineResults(lesson, variantResults) {
  const items = {};
  for (const g of ['pass', 'stars2', 'stars3']) {
    items[g] = lesson[g].map((check, i) => {
      const per = variantResults.map((v) => v.items[g][i]);
      const fail = per.findIndex((x) => !x.ok);
      return {
        check,
        ok: fail < 0,
        params: per[fail < 0 ? 0 : fail].params,
        variant: fail < 0 ? null : variantResults[fail].variant,
      };
    });
  }
  const errorAt = variantResults.find((v) => v.error);
  const timeoutAt = variantResults.find((v) => v.timedOut);
  const extra = [];
  if (errorAt) extra.push({ check: { type: 'noError' }, ok: false, params: {}, variant: errorAt.variant });
  if (timeoutAt) extra.push({ check: { type: 'finished' }, ok: false, params: { seconds: lesson.timeLimit }, variant: timeoutAt.variant });
  const passOk = !extra.length && items.pass.every((x) => x.ok);
  let stars = 0;
  if (passOk) {
    stars = 1;
    if (items.stars2.every((x) => x.ok)) {
      stars = 2;
      if (items.stars3.every((x) => x.ok)) stars = 3;
    }
  }
  return {
    stars,
    passed: stars > 0,
    items,
    extra,
    time: Math.max(...variantResults.map((v) => v.time || 0)),
    variants: variantResults.length,
  };
}
