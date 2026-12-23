// Chấm bài sân khấu: chạy chương trình không hiển thị (có thể kèm thao tác giả lập: bấm phím, bấm chuột),
// ghi lại những gì xảy ra rồi đối chiếu với điều kiện của bài. Kết quả luôn giống nhau mỗi lần chấm.
import { StageRuntime, toStr, toNum } from './runtime.js';
import { FPS, HATS, BUILTIN_TYPES } from './spec.js';
import { countBlocks, blockTypes } from './compact.js';
import { stripDiacritics } from '../accounts/rules.js';

export const STAGE_CHECKS = [
  'said', 'costumeChanges', 'moved', 'reached', 'endIn', 'axisMoved', 'soundPlayed', 'broadcast', 'received', 'touched',
  'varEquals', 'varAtLeast', 'clones', 'penLength', 'backdropChanged', 'sizeChanged', 'uses', 'usesAny', 'maxBlocks', 'noErrors',
];

const BUILTIN = new Set(Object.values(BUILTIN_TYPES).flat());
const ALIAS = { set_var: 'variables_set', change_var: 'math_change', random: 'math_random_int', var: 'variables_get', compare: 'logic_compare', and: 'logic_operation', or: 'logic_operation', not: 'logic_negate', arithmetic: 'math_arithmetic' };
// tên ngắn trong file bài -> loại khối
export function blockTypeOf(name) {
  if (ALIAS[name]) return ALIAS[name];
  if (HATS[name]) return HATS[name].type;
  if (name.startsWith('st_') || BUILTIN.has(name) || name.includes('_') && /^(math|logic|text|variables)_/.test(name)) return name;
  return 'st_' + name;
}

const norm = (s) => stripDiacritics(String(s == null ? '' : s)).toLowerCase().replace(/\s+/g, ' ').trim();
const inWindow = (t, c) => (c.from === undefined || t >= c.from - 1e-9) && (c.to === undefined || t <= c.to + 1e-9);
const inRegion = (p, c) => (c.x1 === undefined || p.x >= c.x1) && (c.x2 === undefined || p.x <= c.x2) && (c.y1 === undefined || p.y >= c.y1) && (c.y2 === undefined || p.y <= c.y2);

// inputs: [{ t, key, dur } | { t, click: "tên nhân vật" } | { t, clickAt: [x, y] }]
export function runStage(project, { time = 6, inputs = [], seed = 1, watch = [] } = {}) {
  const rt = new StageRuntime(project, { seed, watch });
  rt.start();
  const frames = Math.round(time * FPS);
  const actions = new Map();
  const add = (frame, fn) => { const k = Math.max(0, Math.round(frame)); if (!actions.has(k)) actions.set(k, []); actions.get(k).push(fn); };
  let last = 0;
  for (const inp of inputs) {
    const f0 = inp.t * FPS;
    if (inp.key) {
      const f1 = (inp.t + (inp.dur || 0.1)) * FPS;
      add(f0, () => rt.keyDown(inp.key));
      // giữ phím lâu: bàn phím tự lặp lại sau 0,5 giây, mỗi 0,1 giây một lần
      for (let t = inp.t + 0.5; t < inp.t + (inp.dur || 0.1) - 1e-9; t += 0.1) add(t * FPS, () => rt.keyRepeat(inp.key));
      add(f1, () => rt.keyUp(inp.key));
      last = Math.max(last, f1);
    } else if (inp.click) {
      add(f0, () => { const s = rt.sprites.find((x) => x.name === inp.click && x.visible); if (s) rt.click(s.x, s.y); });
      last = Math.max(last, f0);
    } else if (inp.clickAt) {
      add(f0, () => rt.click(inp.clickAt[0], inp.clickAt[1]));
      last = Math.max(last, f0);
    }
  }
  for (let f = 0; f < frames; f++) {
    for (const fn of actions.get(f) || []) fn();
    rt.step();
    if (!rt.running && f > last) break;
  }
  return rt;
}

function posAt(track, t) {
  let p = track[0];
  for (const q of track) { if (q.t > t + 1e-9) break; p = q; }
  return p;
}

export function evalStageCheck(c, rt, project) {
  const rec = rt.rec;
  const track = c.sprite ? rec.track[c.sprite] || [] : [];
  switch (c.type) {
    case 'said': return rec.says.some((s) => (!c.sprite || s.sprite === c.sprite) && (!c.text || norm(s.text).includes(norm(c.text))) && inWindow(s.t, c));
    case 'costumeChanges': return (rec.costumes[c.sprite] || 0) >= (c.min || 1);
    case 'moved': {
      const s = rec.startAt[c.sprite];
      return !!s && track.some((p) => Math.hypot(p.x - s.x, p.y - s.y) >= (c.min || 1));
    }
    case 'reached': return track.some((p) => inRegion(p, c) && inWindow(p.t, c));
    case 'endIn': return track.length > 0 && inRegion(track[track.length - 1], c);
    case 'axisMoved': {
      if (!track.length) return false;
      const a = posAt(track, c.from || 0), b = posAt(track, c.to === undefined ? Infinity : c.to);
      const d = c.axis === 'y' ? b.y - a.y : b.x - a.x;
      return c.min >= 0 ? d >= c.min : d <= c.min;
    }
    case 'soundPlayed': return rec.sounds.filter((s) => !c.sound || s.name === c.sound).length >= (c.min || 1);
    case 'broadcast': return rec.broadcasts.some((b) => !c.msg || norm(b.msg) === norm(c.msg));
    case 'received': return (rec.received[c.sprite] || 0) >= (c.min || 1);
    case 'touched': return rec.touches[`${c.sprite}|${c.target}`] !== undefined;
    case 'varEquals': return toStr(rt.vars.get(c.name)) === toStr(c.value) || (typeof c.value === 'number' && toNum(rt.vars.get(c.name)) === c.value);
    case 'varAtLeast': return toNum(rt.vars.get(c.name)) >= c.min;
    case 'clones': return rec.clones >= (c.min || 1);
    case 'penLength': return rec.penLength >= (c.min || 1);
    case 'backdropChanged': return rec.backdrops.length >= (c.min || 1);
    case 'sizeChanged': { const s = rec.startAt[c.sprite]; return !!s && track.some((p) => p.size !== s.size); }
    case 'uses': { const types = blockTypes(project); return (c.blocks || []).every((b) => types.has(blockTypeOf(b))); }
    case 'usesAny': { const types = blockTypes(project); return (c.blocks || []).some((b) => types.has(blockTypeOf(b))); }
    case 'maxBlocks': return countBlocks(project) <= c.count;
    case 'noErrors': return rt.errors.length === 0;
    default: return false;
  }
}

// Chấm một dự án theo bài. Trả về { passed, stars, items: { pass, stars2, stars3 }, blocks, rt }
export function gradeStage(lesson, project) {
  const all = [...lesson.pass, ...lesson.stars2, ...lesson.stars3];
  const watch = all.filter((c) => c.type === 'touched').map((c) => [c.sprite, c.target]);
  const rt = runStage(project, { time: lesson.run.time, inputs: lesson.run.inputs, seed: lesson.run.seed, watch });
  const evalList = (list) => list.map((c) => ({ check: c, ok: evalStageCheck(c, rt, project) }));
  const items = { pass: evalList(lesson.pass), stars2: evalList(lesson.stars2), stars3: evalList(lesson.stars3) };
  const okAll = (l) => l.every((x) => x.ok);
  const passed = okAll(items.pass);
  const stars = passed ? (okAll(items.stars2) ? (okAll(items.stars3) ? 3 : 2) : 1) : 0;
  return { passed, stars, items, blocks: countBlocks(project), rt, time: rt.time };
}
