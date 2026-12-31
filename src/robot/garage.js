// Kho robot của xưởng VEX IQ tự do (lưu trong progress.robot của Level 1), bản 2:
// { v: 2, robots: [{ id, name, parts: [{ id, type, pos: [x,y,z], rot, color }], wires: {}, chains: [{ a, b, kind }], updatedAt }], active, guide, deleted }
// - guide: tiến độ "Lắp theo hướng dẫn" (bản cũ không có v → chuyển hết vào đây, không mất bước nào)
// - guide2: tiến độ hướng dẫn lắp mới theo mẫu (bản 2.21.0-beta.30): { template, step, updatedAt }
// - deleted: { id: thời điểm xoá } để máy khác gửi bản cũ lên không làm robot đã xoá sống lại
import { CATALOG, PALETTE, MAX_PARTS } from './parts.js';
import { snap } from './assembly.js';
import { emptyBuild, normalizeBuild, mergeBuild } from './build.js';
import { TEMPLATE_IDS, buildTemplate } from './templates.js';

export const MAX_ROBOTS = 5;
const MAX_TOMBSTONES = 20;
const ID_RE = /^[A-Za-z0-9_-]{1,12}$/;
const NAME_MAX = 30;

export function emptyGarage() { return { v: 2, robots: [], active: null, guide: emptyBuild(), guide2: emptyGuide2(), deleted: {} }; }
const emptyGuide2 = () => ({ template: 'std', step: 0, updatedAt: 0 });
function normalizeGuide2(x) {
  if (!x || typeof x !== 'object') return emptyGuide2();
  const template = TEMPLATE_IDS.includes(x.template) ? x.template : 'std';
  const n = buildTemplate(template).steps.length;
  const step = Math.max(0, Math.min(n, Math.floor(Number(x.step) || 0)));
  return { template, step, updatedAt: Number(x.updatedAt) || 0 };
}

function normalizePart(p) {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !ID_RE.test(p.id)) return null;
  const c = CATALOG[p.type];
  if (!c) return null;
  if (!Array.isArray(p.pos) || p.pos.length !== 3 || !p.pos.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 60)) return null;
  if (!Number.isInteger(p.rot) || p.rot < 0 || p.rot > 23) return null;
  return { id: p.id, type: p.type, pos: p.pos.map((v) => snap(v) + 0), rot: p.rot, color: PALETTE[p.color] ? p.color : c.color };
}

export function normalizeParts(list) {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    if (out.length >= MAX_PARTS) break;
    const p = normalizePart(raw);
    if (!p || seen.has(p.id)) continue;
    seen.add(p.id); out.push(p);
  }
  return out;
}

// Dây: chỉ thiết bị (động cơ / cảm biến) có trong robot, cổng 1–12; trùng cổng thì giữ thiết bị có id nhỏ hơn
const isDevice = (type) => { const f = CATALOG[type]?.func; return !!(f && (f.motor || f.sensor)); };
function normalizeWires(w, parts) {
  const devices = new Set(parts.filter((p) => isDevice(p.type)).map((p) => p.id));
  const ents = w && typeof w === 'object'
    ? Object.entries(w).filter(([k, v]) => devices.has(k) && Number.isInteger(v) && v >= 1 && v <= 12).sort((a, b) => (a[0] < b[0] ? -1 : 1))
    : [];
  const out = {}, used = new Set();
  for (const [k, v] of ents) if (!used.has(v)) { used.add(v); out[k] = v; }
  return out;
}

// Xích / bánh xích: cặp nhông có trong robot (a < b), mỗi cặp một lần, tối đa 40
const MAX_CHAINS = 40;
function normalizeChains(list, parts) {
  const spr = new Set(parts.filter((p) => CATALOG[p.type].func?.sprocket).map((p) => p.id));
  const out = [], seen = new Set();
  for (const c of Array.isArray(list) ? list : []) {
    if (out.length >= MAX_CHAINS) break;
    if (!c || typeof c !== 'object' || !spr.has(c.a) || !spr.has(c.b) || c.a === c.b) continue;
    const [a, b] = c.a < c.b ? [c.a, c.b] : [c.b, c.a];
    if (seen.has(a + '|' + b)) continue;
    seen.add(a + '|' + b);
    out.push({ a, b, kind: c.kind === 'tread' ? 'tread' : 'chain' });
  }
  return out;
}

const cleanName = (s) => (typeof s === 'string' ? s.trim().slice(0, NAME_MAX) : '');

export function normalizeGarage(x) {
  if (!x || typeof x !== 'object') return emptyGarage();
  if (x.v !== 2) return { ...emptyGarage(), guide: normalizeBuild(x) };
  const g = emptyGarage();
  g.guide = normalizeBuild(x.guide);
  g.guide2 = normalizeGuide2(x.guide2);
  if (x.deleted && typeof x.deleted === 'object') {
    const ents = Object.entries(x.deleted).filter(([k, v]) => ID_RE.test(k) && Number.isFinite(v)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, MAX_TOMBSTONES);
    for (const [k, v] of ents) g.deleted[k] = v;
  }
  const seen = new Set();
  for (const r of Array.isArray(x.robots) ? x.robots : []) {
    if (g.robots.length >= MAX_ROBOTS) break;
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !ID_RE.test(r.id) || seen.has(r.id)) continue;
    const updatedAt = Number(r.updatedAt) || 0;
    if (g.deleted[r.id] !== undefined && g.deleted[r.id] >= updatedAt) continue;
    seen.add(r.id);
    const parts = normalizeParts(r.parts);
    g.robots.push({ id: r.id, name: cleanName(r.name) || `Robot ${g.robots.length + 1}`, parts, wires: normalizeWires(r.wires, parts), chains: normalizeChains(r.chains, parts), updatedAt });
  }
  g.active = g.robots.some((r) => r.id === x.active) ? x.active : g.robots[0]?.id ?? null;
  return g;
}

// Gộp hai máy: mỗi robot theo bản sửa sau (bằng nhau thì theo nội dung để gộp theo thứ tự nào cũng như nhau)
export function mergeGarage(a, b) {
  const x = normalizeGarage(a), y = normalizeGarage(b);
  const deleted = { ...x.deleted };
  for (const [k, v] of Object.entries(y.deleted)) deleted[k] = Math.max(deleted[k] ?? -Infinity, v);
  const byId = new Map();
  for (const r of [...x.robots, ...y.robots]) {
    const cur = byId.get(r.id);
    if (!cur || r.updatedAt > cur.updatedAt || (r.updatedAt === cur.updatedAt && JSON.stringify(r) > JSON.stringify(cur))) byId.set(r.id, r);
  }
  const robots = [...byId.values()]
    .filter((r) => !(deleted[r.id] !== undefined && deleted[r.id] >= r.updatedAt))
    .sort((p, q) => q.updatedAt - p.updatedAt || (p.id < q.id ? -1 : 1)).slice(0, MAX_ROBOTS)
    .sort((p, q) => (p.id < q.id ? -1 : 1));
  const cand = [x.active, y.active].map((id) => robots.find((r) => r.id === id)).filter(Boolean)
    .sort((p, q) => q.updatedAt - p.updatedAt || (p.id < q.id ? -1 : 1));
  const gx = x.guide, gy = y.guide;
  const guide = gx.updatedAt === gy.updatedAt ? (JSON.stringify(gx) >= JSON.stringify(gy) ? gx : gy) : mergeBuild(gx, gy);
  // hướng dẫn mới: cùng mẫu thì lấy bước lớn hơn; khác mẫu thì bản sửa sau (bằng nhau: theo nội dung)
  const hx = x.guide2, hy = y.guide2;
  const guide2 = hx.template === hy.template
    ? { template: hx.template, step: Math.max(hx.step, hy.step), updatedAt: Math.max(hx.updatedAt, hy.updatedAt) }
    : (hx.updatedAt !== hy.updatedAt ? (hx.updatedAt > hy.updatedAt ? hx : hy) : (JSON.stringify(hx) > JSON.stringify(hy) ? hx : hy));
  return normalizeGarage({ v: 2, robots, active: cand[0]?.id ?? robots[0]?.id ?? null, guide, guide2, deleted });
}

export function activeRobot(g) {
  return g?.robots?.find((r) => r.id === g.active) || null;
}

function newId(g, now) {
  const used = new Set([...g.robots.map((r) => r.id), ...Object.keys(g.deleted)]);
  const base = 'r' + Math.max(0, Math.floor(now)).toString(36).slice(-8);
  for (let i = 0; ; i++) { const id = i ? base + i.toString(36) : base; if (!used.has(id)) return id; }
}

export function newRobot(garage, name, now = Date.now()) {
  const g = normalizeGarage(garage);
  if (g.robots.length >= MAX_ROBOTS) return g;
  let n = g.robots.length + 1;
  while (g.robots.some((r) => r.name === `Robot ${n}`)) n++;
  const id = newId(g, now);
  g.robots.push({ id, name: cleanName(name) || `Robot ${n}`, parts: [], wires: {}, chains: [], updatedAt: now });
  g.active = id;
  return g;
}

export function deleteRobot(garage, id, now = Date.now()) {
  const g = normalizeGarage(garage);
  if (!g.robots.some((r) => r.id === id)) return g;
  g.robots = g.robots.filter((r) => r.id !== id);
  g.deleted[id] = now;
  if (g.active === id) g.active = g.robots[0]?.id ?? null;
  return normalizeGarage(g);
}

const editRobot = (garage, id, fn, now) => {
  const g = normalizeGarage(garage);
  const r = g.robots.find((q) => q.id === id);
  if (!r) return g;
  fn(r); r.updatedAt = now;
  return normalizeGarage(g);
};
export const renameRobot = (garage, id, name, now = Date.now()) => editRobot(garage, id, (r) => { r.name = cleanName(name) || r.name; }, now);
export const setParts = (garage, id, parts, now = Date.now()) => editRobot(garage, id, (r) => { r.parts = normalizeParts(parts); }, now);
export const setWires = (garage, id, wires, now = Date.now()) => editRobot(garage, id, (r) => { r.wires = { ...(wires || {}) }; }, now);
export const setChains = (garage, id, chains, now = Date.now()) => editRobot(garage, id, (r) => { r.chains = Array.isArray(chains) ? chains.map((c) => ({ ...c })) : []; }, now);
// Cắm một thiết bị vào cổng (null = rút dây); cổng đang có thiết bị khác thì thiết bị đó bị rút
export const setWire = (garage, id, partId, port, now = Date.now()) => editRobot(garage, id, (r) => {
  const w = {};
  for (const [k, v] of Object.entries(r.wires)) if (k !== partId && v !== port) w[k] = v;
  if (port !== null && port !== undefined) w[partId] = port;
  r.wires = w;
}, now);
export const selectRobot = (garage, id) => { const g = normalizeGarage(garage); if (g.robots.some((r) => r.id === id)) g.active = id; return g; };

// Lịch sử hoàn tác / làm lại (giữ tối đa `limit` trạng thái)
export function createHistory(limit = 60) {
  let states = [], i = -1;
  const copy = (v) => JSON.parse(JSON.stringify(v));
  return {
    push(parts) {
      states = states.slice(0, i + 1);
      states.push(copy(parts));
      if (states.length > limit) states.shift();
      i = states.length - 1;
    },
    undo() { if (i <= 0) return null; i--; return copy(states[i]); },
    redo() { if (i >= states.length - 1) return null; i++; return copy(states[i]); },
    reset(parts) { states = [copy(parts)]; i = 0; },
    get canUndo() { return i > 0; },
    get canRedo() { return i < states.length - 1; },
  };
}

// Hướng dẫn lắp mới (bản 2.21.0-beta.30): đổi mẫu / bước
export function setGuide2(garage, template, step, now = Date.now()) {
  const g = normalizeGarage(garage);
  g.guide2 = normalizeGuide2({ template, step, updatedAt: now });
  return g;
}

// Robot mới từ mẫu sẵn (đủ 5 robot thì giữ nguyên)
export function robotFromTemplate(garage, template, name, now = Date.now()) {
  const g0 = normalizeGarage(garage);
  if (g0.robots.length >= MAX_ROBOTS) return g0;
  const t = buildTemplate(template);
  let g = newRobot(g0, name, now);
  g = setParts(g, g.active, t.parts, now);
  g = setChains(g, g.active, t.chains || [], now);
  return setWires(g, g.active, t.wires, now);
}
