// Kiểm thử hệ thống bài học (GĐ4): dữ liệu bài hợp lệ, lời giải mẫu của MỌI bài đạt 3 sao trên mọi sân thử,
// code khởi đầu chưa đạt, bộ chấm (so khớp hình vẽ, điều kiện), tiến độ / XP / huy hiệu.
// Chạy: node tests/lessons.test.mjs [--times]  (--times: in thời gian chạy của lời giải để chỉnh mức sao)
import { readFileSync, readdirSync } from 'node:fs';
import Blockly from 'blockly/core';
import 'blockly/blocks';
import { test, eq, ok, run } from './lib/assert.mjs';
import { BLOCK_DEFS } from '../src/ui/blocks/definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from '../src/ui/blocks/messages.js';
import { setupGenerators, generatePython, programBlockCount } from '../src/ui/blocks/generators.js';
import { normalizeLesson, lessonField, sortLessons, resolveLessonDefs, CHECK_TYPES, FEATURES } from '../src/lessons/lessonModel.js';
import { env, runVariantSync, computeReference, solutionSource, needsReference, solutionMode } from '../src/lessons/runLesson.js';
import { combineResults, matchShape } from '../src/lessons/grader.js';
import { codeInfo } from '../src/lessons/metrics.js';
import { checkLabel, checkDetail } from '../src/lessons/messages.js';
import {
  emptyProgress, recordAttempt, isUnlocked, nextLessonId, awardBadges, rankOf, summary, noteHint, normalizeProgress, recordRush, mergeProgress, wornTitle, wearTitle,
} from '../src/lessons/progress.js';
import { World } from '../src/engine/world.js';
import { blockInfo, makeCursed, curseCandidates, applyCurse, assignIds, rng, rushSeconds, solutionHash } from '../src/lessons/curse.js';
import CURSES from '../src/data/curses.generated.js';
import { usedBlocks, deck, dueCount, reviewCard } from '../src/lessons/notebook.js';

const SHOW_TIMES = process.argv.includes('--times');

Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES.vi, BLOCK_MSGS.vi);
Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
setupGenerators();

function withWorkspace(state, fn) {
  const ws = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(state, ws);
    return fn(ws);
  } finally { ws.dispose(); }
}
env.blocksToPython = (state) => withWorkspace(state, (ws) => generatePython(ws).code);
env.blockCount = (state) => withWorkspace(state, (ws) => programBlockCount(ws));

const readDir = (rel) => {
  const dir = new URL(rel, import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => ({ file: f, def: JSON.parse(readFileSync(new URL(f, dir), 'utf8')) }));
};
const fieldDefs = Object.fromEntries(readDir('../src/data/fields/').map(({ def }) => [def.id, def]));
// bài robot (Level 1); bài Python thuần của Level 3 ("kind": "py") có kiểm thử riêng: tests/pylab.test.mjs
const lessonFiles = readDir('../src/data/lessons/').filter(({ def }) => def.kind !== 'py');
const levels = JSON.parse(readFileSync(new URL('../src/data/levels.json', import.meta.url), 'utf8'));
const chapterRank = (lv) => { const c = levels.find((x) => x.level === lv); return c ? ['robotics', 'scratch', 'python'].indexOf(c.track) * 100 + c.order : 999; };
const lessons = sortLessons(resolveLessonDefs(lessonFiles.map(({ def }) => def)).map(normalizeLesson), chapterRank);
const badges = JSON.parse(readFileSync(new URL('../src/data/badges.json', import.meta.url), 'utf8'));

const blockTypes = (state) => {
  const out = [];
  const walk = (b) => {
    if (!b) return;
    out.push(b.type);
    for (const inp of Object.values(b.inputs || {})) { if (inp.block) walk(inp.block); }
    if (b.next && b.next.block) walk(b.next.block);
  };
  for (const b of (state.blocks && state.blocks.blocks) || []) walk(b);
  return out;
};
const ALWAYS_OK = new Set(['rb_start', 'math_number', 'text']);
const VAR_BLOCKS = new Set(['variables_get', 'variables_set', 'math_change']);
const FN_BLOCKS = new Set(['procedures_defnoreturn', 'procedures_defreturn', 'procedures_callnoreturn', 'procedures_callreturn', 'procedures_ifreturn']);
function usesOnlyAllowed(lesson, state) {
  if (!lesson.allowed || !state) return [];
  const allow = new Set(lesson.allowed);
  return blockTypes(state).filter((t) => !ALWAYS_OK.has(t) && !allow.has(t) &&
    !(VAR_BLOCKS.has(t) && allow.has('variables')) && !(FN_BLOCKS.has(t) && allow.has('functions')));
}

// Chấm một chương trình (khối hoặc Python) trên mọi sân thử của bài
const refCache = new Map();
function referenceOf(lesson, v) {
  const key = lesson.id + ':' + v;
  if (!refCache.has(key)) refCache.set(key, needsReference(lesson) ? computeReference(lesson, v, fieldDefs) : null);
  return refCache.get(key);
}
function grade(lesson, { blocks, python }) {
  const mode = blocks ? 'blocks' : 'python';
  const source = blocks ? env.blocksToPython(blocks) : python;
  const info = codeInfo(source, mode, blocks ? env.blockCount(blocks) : null);
  const results = lesson.variants.map((_, v) => runVariantSync(lesson, v, source, { info, reference: referenceOf(lesson, v), fieldDefs }).result);
  return { combined: combineResults(lesson, results), results, info, source };
}
const explain = (lesson, combined) => {
  const field = lessonField(lesson, 0, fieldDefs);
  const all = [...combined.extra, ...combined.items.pass, ...combined.items.stars2, ...combined.items.stars3];
  return all.filter((x) => !x.ok).map((x) => `${checkLabel(x.check, 'vi', field)} — ${checkDetail(x, 'vi', field, lesson.variants.length)}`).join(' | ');
};

// ------------------------------------------------------------------ dữ liệu bài học
test('lộ trình Robotics (khối) mỗi chương ít nhất 4 bài; bài robot chỉ ở Level 1 (Level 3 là Python thuần, từ bản 2.5); bài kế thừa có bài gốc; id và thứ tự không trùng', () => {
  ok(lessons.length >= 20, 'số bài: ' + lessons.length);
  const robotChapters = levels.filter((c) => c.track === 'robotics').map((c) => c.level);
  eq(robotChapters, [1, 2, 3, 4]);
  for (const lv of robotChapters) ok(lessons.filter((l) => l.level === lv).length >= 4, `chương ${lv} có ít bài`);
  for (const l of lessons) ok(robotChapters.includes(l.level), `${l.id}: chương ${l.level} không thuộc Robotics`);
  for (const l of lessons.filter((x) => levels.find((c) => c.level === x.level).track === 'robotics')) eq(l.modes, ['blocks'], `${l.id}: Robotics chỉ dùng khối`);
  for (const { def } of lessonFiles) if (def.from) ok(lessonFiles.some((x) => x.def.id === def.from), `${def.id}: không có bài gốc ${def.from}`);
  eq(new Set(lessons.map((l) => l.id)).size, lessons.length, 'trùng id');
  for (const lv of robotChapters) {
    const orders = lessons.filter((l) => l.level === lv).map((l) => l.order);
    eq(new Set(orders).size, orders.length, `trùng thứ tự ở cấp ${lv}`);
  }
  for (const { file, def } of lessonFiles) eq(file, def.id + '.json', 'tên file phải trùng id');
});

test('mỗi bài đủ nội dung song ngữ, 3 gợi ý, lời giải, điều kiện chấm hợp lệ, sân dựng được', () => {
  for (const { def } of lessonFiles) {
    for (const c of [...(def.pass || []), ...(def.stars2 || []), ...(def.stars3 || [])]) ok(CHECK_TYPES.includes(c.type), `${def.id}: điều kiện lạ "${c.type}"`);
  }
  for (const l of lessons) {
    for (const k of ['title', 'goal', 'intro']) ok(l[k].vi && l[k].en, `${l.id}: thiếu ${k}`);
    eq(l.hints.length, 3, `${l.id}: cần 3 gợi ý`);
    for (const h of l.hints) ok(h.vi && h.en, `${l.id}: gợi ý thiếu ngôn ngữ`);
    ok(l.solution.blocks || l.solution.python, `${l.id}: thiếu lời giải`);
    ok(l.pass.length >= 1, `${l.id}: cần ít nhất 1 điều kiện đạt`);
    ok(l.stars2.length >= 1 && l.stars3.length >= 1, `${l.id}: cần điều kiện cho 2 và 3 sao`);
    if (l.modes.includes('blocks') && l.modes.length === 1) ok(l.solution.blocks, `${l.id}: bài khối cần lời giải bằng khối`);
    for (const c of [...l.pass, ...l.stars2, ...l.stars3]) {
      if (c.type === 'mustUse') ok(FEATURES.includes(c.feature), `${l.id}: tính năng lạ ${c.feature}`);
    }
    for (let v = 0; v < l.variants.length; v++) {
      const f = lessonField(l, v, fieldDefs);
      const w = new World(f);
      ok(w.penetration(w.robot.x, w.robot.y) <= 0, `${l.id} sân ${v + 1}: robot kẹt lúc xuất phát`);
      for (const c of [...l.pass, ...l.stars2, ...l.stars3]) {
        const zones = c.zones || (c.zone ? [c.zone] : []);
        for (const z of zones) ok(f.zones.some((q) => q.id === z), `${l.id} sân ${v + 1}: không có vùng "${z}"`);
      }
    }
    for (const state of [l.starter.blocks, l.solution.blocks]) {
      const bad = usesOnlyAllowed(l, state);
      eq(bad, [], `${l.id}: dùng khối không được phép`);
    }
  }
});

test('nhãn điều kiện có đủ tiếng Việt và tiếng Anh', () => {
  for (const l of lessons) {
    const f = lessonField(l, 0, fieldDefs);
    for (const c of [...l.pass, ...l.stars2, ...l.stars3]) {
      const vi = checkLabel(c, 'vi', f), en = checkLabel(c, 'en', f);
      ok(vi && en && vi !== c.type && vi !== en, `${l.id}: nhãn của ${c.type}`);
    }
  }
});

// ------------------------------------------------------------------ lời giải mẫu: 3 sao trên mọi sân thử
for (const lesson of lessons) {
  test(`lời giải mẫu đạt 3 sao, code khởi đầu chưa đạt: ${lesson.id}`, () => {
    const sol = lesson.solution.blocks ? { blocks: lesson.solution.blocks } : { python: lesson.solution.python };
    const g = grade(lesson, sol);
    if (SHOW_TIMES) console.log(`      ${lesson.id}: ${g.results.map((r) => r.time.toFixed(1) + 's').join(' / ')}${g.info.blockCount !== null ? ' · ' + g.info.blockCount + ' khối' : ''} · ${g.info.lines} dòng`);
    eq(g.combined.stars, 3, `${lesson.id}: lời giải chỉ đạt ${g.combined.stars} sao — ${explain(lesson, g.combined)}`);
    // python của lời giải (dùng khi học sinh chuyển sang Python) cũng đạt 3 sao nếu bài cho phép Python
    if (lesson.solution.blocks && lesson.modes.includes('python')) {
      const gp = grade(lesson, { python: g.source });
      ok(gp.combined.passed, `${lesson.id}: Python sinh từ lời giải không đạt`);
    }
    // code khởi đầu không được đạt sẵn
    const st = lesson.defaultMode === 'python' ? { python: lesson.starter.python || '' } : { blocks: lesson.starter.blocks || { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 40, y: 40 }] } } };
    const gs = grade(lesson, st);
    eq(gs.combined.stars, 0, `${lesson.id}: code khởi đầu đã đạt ${gs.combined.stars} sao`);
  });
}

test('lời giải mẫu chạy trên đúng chế độ của bài', () => {
  for (const l of lessons) ok(l.modes.includes(solutionMode(l)), `${l.id}: lời giải ở chế độ ${solutionMode(l)}`);
});

// ------------------------------------------------------------------ bộ chấm
const seg = (pts) => pts.slice(1).map((p, i) => ({ x1: pts[i][0], y1: pts[i][1], x2: p[0], y2: p[1] }));
const SQUARE = seg([[60, 60], [60, 160], [160, 160], [160, 60], [60, 60]]);

test('so khớp hình vẽ: đúng, lật (rẽ trái), xoay, dời chỗ đều đạt; thiếu cạnh / thừa nét / sai kích thước thì không', () => {
  ok(matchShape(SQUARE, SQUARE).ok, 'giống hệt');
  ok(matchShape(seg([[60, 60], [60, 160], [-40, 160], [-40, 60], [60, 60]]), SQUARE).ok, 'hình lật (rẽ trái)');
  ok(matchShape(seg([[60, 60], [160, 60], [160, -40], [60, -40], [60, 60]]), SQUARE).ok, 'hình xoay 90°');
  ok(matchShape(seg([[10, 20], [10, 120], [110, 120], [110, 20], [10, 20]]), SQUARE).ok, 'hình ở chỗ khác');
  ok(matchShape(seg([[60, 60], [61.5, 160], [160, 161], [159, 60], [60, 60]]), SQUARE).ok, 'lệch chút ít (trong sai số)');
  ok(!matchShape(seg([[60, 60], [60, 160], [160, 160], [160, 60]]), SQUARE).ok, 'thiếu một cạnh');
  ok(!matchShape([...SQUARE, ...seg([[60, 60], [20, 20]])], SQUARE).ok, 'thừa nét');
  ok(!matchShape(seg([[60, 60], [60, 140], [140, 140], [140, 60], [60, 60]]), SQUARE).ok, 'hình nhỏ hơn');
  ok(matchShape([], SQUARE).empty, 'chưa vẽ gì');
  ok(!matchShape(seg([[10, 20], [10, 120], [110, 120], [110, 20], [10, 20]]), SQUARE, { fixed: true }).ok, 'fixed: phải đúng chỗ');
});

test('phân tích code: vòng lặp, lồng nhau, nếu, hàm (phải được gọi), biến, danh sách, cảm biến, số dòng', () => {
  const a = codeInfo('for i in range(3):\n    for j in range(2):\n        robot.forward(10)\n', 'python');
  ok(a.features.loop && a.features.nested_loop && a.features.for && !a.features.while, 'vòng lặp');
  const b = codeInfo('def ve(n):\n    robot.forward(n)\n\nx = [1, 2]\nif robot.distance() < 5:\n    ve(3)\n', 'python');
  ok(b.features.function && b.features.list && b.features.if && b.features.sensor && b.features.variable, JSON.stringify(b.features));
  const c = codeInfo('def ve(n):\n    robot.forward(n)\n', 'python');
  ok(!c.features.function, 'định nghĩa mà không gọi thì chưa tính');
  eq(codeInfo('# chú thích\n\nrobot.forward(1)\nrobot.beep()\n', 'python').lines, 2);
  ok(!codeInfo('for i in\n', 'python').parsed, 'lỗi cú pháp');
});

test('kết quả gộp: một sân thử chưa đạt thì cả bài chưa đạt và chỉ rõ sân nào', () => {
  const lesson = lessons.find((l) => l.id === '2-1-dung-truoc-tuong');
  ok(lesson && lesson.variants.length >= 2, 'bài có nhiều sân thử');
  // đi một quãng cố định: đúng ở sân 1 nhưng sai ở sân khác
  const g = grade(lesson, { blocks: { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 0, y: 0, next: { block: { type: 'rb_forward', inputs: { CM: { shadow: { type: 'math_number', fields: { NUM: 95 } } } } } } }] } } });
  eq(g.combined.stars, 0);
  const failed = [...g.combined.items.pass, ...g.combined.extra].find((x) => !x.ok);
  ok(failed && failed.variant > 0, 'phải chỉ ra sân thử khác sân 1');
  const msg = checkDetail(failed, 'vi', lessonField(lesson, failed.variant, fieldDefs), lesson.variants.length);
  ok(msg.startsWith('Ở sân thử'), msg);
});

test('bài "về đích" dừng ngay khi đạt; hết giờ thì báo hết giờ', () => {
  const maze = lessons.find((l) => l.end === 'goal');
  ok(maze, 'có bài về đích');
  const g = grade(maze, { python: 'while True:\n    robot.turn_left(90)\n' });
  ok(g.combined.extra.some((x) => x.check.type === 'finished'), 'báo hết giờ');
  eq(g.combined.stars, 0);
});

// ------------------------------------------------------------------ tiến độ, XP, huy hiệu
test('tiến độ: mở khóa lần lượt, XP theo sao (chỉ cộng phần tăng), cấp bậc', () => {
  const p = emptyProgress();
  ok(isUnlocked(p, lessons, lessons[0].id) && !isUnlocked(p, lessons, lessons[1].id), 'chỉ bài đầu mở');
  eq(nextLessonId(p, lessons), lessons[0].id);
  const r1 = recordAttempt(p, lessons[0], { passed: true, stars: 2, time: 5 });
  eq([r1.xpGained, r1.firstDone, p.xp], [20, true, 20]);
  ok(isUnlocked(p, lessons, lessons[1].id), 'bài 2 mở sau khi xong bài 1');
  const r2 = recordAttempt(p, lessons[0], { passed: true, stars: 1, time: 4 });
  eq([r2.xpGained, p.lessons[lessons[0].id].stars], [0, 2], 'không giảm sao, không cộng XP');
  const r3 = recordAttempt(p, lessons[0], { passed: true, stars: 3, time: 6 });
  eq([r3.xpGained, p.xp, p.lessons[lessons[0].id].bestTime], [10, 30, 4]);
  recordAttempt(p, lessons[1], { passed: false, stars: 0 });
  eq(p.lessons[lessons[1].id].attempts, 1);
  eq(nextLessonId(p, lessons), lessons[1].id);
  ok(isUnlocked(p, lessons, lessons[5].id, { unlockAll: true }), 'mở hết (chế độ giáo viên)');
  // tài khoản học sinh: chỉ bài thầy cô đã mở cho lớp (không theo thứ tự, bài đã xong mà bị khóa lại thì cũng khóa)
  const opened = { unlocked: new Set([lessons[3].id, lessons[5].id, 'khong-co-that']) };
  eq(lessons.slice(0, 7).map((l) => isUnlocked(p, lessons, l.id, opened)), [false, false, false, true, false, true, false]);
  ok(!isUnlocked(p, lessons, 'khong-co-that', opened), 'mã không có trong lộ trình');
  eq(nextLessonId(p, lessons, opened), lessons[3].id);
  eq(nextLessonId(p, lessons, { unlocked: new Set() }), null, 'chưa mở bài nào');
  eq(rankOf(0).index, 0);
  ok(rankOf(200).index >= 2 && rankOf(200).fraction > 0 && rankOf(200).fraction < 1);
  const s = summary(p, lessons);
  eq([s.stars, s.done, s.three], [3, 1, 1]);
  const again = normalizeProgress(JSON.parse(JSON.stringify(p)));
  eq(again.xp, p.xp, 'lưu / đọc lại tiến độ');
});

test('huy hiệu: bước đầu tiên, không bỏ cuộc, tự lực, nhà sáng tạo; mỗi huy hiệu chỉ nhận một lần (+20 XP)', () => {
  const p = emptyProgress();
  eq(awardBadges(p, lessons, badges).length, 0);
  for (let i = 0; i < 4; i++) recordAttempt(p, lessons[0], { passed: false, stars: 0 });
  recordAttempt(p, lessons[0], { passed: true, stars: 3, time: 3 });
  const got = awardBadges(p, lessons, badges).map((b) => b.id);
  ok(got.includes('first-step') && got.includes('never-give-up'), got.join(','));
  eq(p.xp, 30 + 20 * got.length);
  eq(awardBadges(p, lessons, badges).length, 0, 'không nhận lại');
  const l3 = lessons.find((l) => l.level === 3);
  recordAttempt(p, l3, { passed: true, stars: 3 });
  ok(awardBadges(p, lessons, badges).some((b) => b.id === 'self-made'), 'tự lực (không xem gợi ý)');
  const p2 = emptyProgress();
  noteHint(p2, l3.id, 2);
  recordAttempt(p2, l3, { passed: true, stars: 3 });
  ok(!awardBadges(p2, lessons, badges).some((b) => b.id === 'self-made'), 'đã xem gợi ý thì không được huy hiệu tự lực');
  ok(awardBadges(emptyProgress(), lessons, badges, { projects: 3 }).some((b) => b.id === 'creator'));
  for (const b of badges) ok(b.name.vi && b.name.en && b.desc.vi && b.desc.en && b.icon, `huy hiệu ${b.id} thiếu nội dung`);
});

// ------------------------------------------------------------------ code bị nguyền – Debug Rush (2.21.0-beta.10)
test('code bị nguyền: dữ liệu tạo sẵn (tools/build-curses.mjs) đủ mọi bài Level 1, khớp lời giải hiện tại, bản bị nguyền THẬT SỰ chưa đạt', () => {
  const info = blockInfo(BLOCK_DEFS);
  const robo = lessons.filter((l) => l.solution.blocks && l.kind !== 'py');
  ok(robo.length >= 20, 'số bài ' + robo.length);
  // chưa đạt = sai ở ít nhất một sân thử; dừng ở sân sai đầu tiên
  const failsOf = (lesson) => (state) => {
    const source = env.blocksToPython(state);
    const info2 = codeInfo(source, 'blocks', env.blockCount(state));
    return lesson.variants.some((_, v) => { const r = runVariantSync(lesson, v, source, { info: info2, reference: referenceOf(lesson, v), fieldDefs }).result; return r.error || r.timedOut || !r.items.pass.every((x) => x.ok); });
  };
  for (const lesson of robo) {
    const e = CURSES[lesson.id];
    ok(e, `${lesson.id}: chưa có code bị nguyền — chạy node tools/build-curses.mjs`);
    eq(e.hash, solutionHash(lesson.solution.blocks), `${lesson.id}: lời giải đã đổi — chạy lại node tools/build-curses.mjs`);
    ok(e.list.length >= 1 && e.list.every((c) => c.bugs.length >= 1 && c.bugs.length <= 3), lesson.id);
    ok(failsOf(lesson)(e.list[0].state), `${lesson.id}: bản bị nguyền phải chưa đạt`);
    ok(typeof env.blocksToPython(e.list[e.list.length - 1].state) === 'string');
  }
  // tạo lúc chạy (bài thầy cô tự soạn): tất định theo seed
  const l5 = lessons.find((l) => l.id === '1-5-vong-lap');
  const mk = (seed) => JSON.stringify(makeCursed(l5.solution.blocks, { info, seed, count: 2, fails: failsOf(l5) }).state);
  eq(mk(3), mk(3), 'tất định');
  ok(new Set([1, 2, 3, 4, 5].map(mk)).size >= 2, 'seed khác cho bản khác');
});

test('code bị nguyền: từng kiểu lỗi (đổi số, đổi lựa chọn, xóa khối, đổi chỗ) sửa đúng chỗ', () => {
  const info = blockInfo(BLOCK_DEFS);
  const sol = lessons.find((l) => l.id === '1-5-vong-lap').solution.blocks;
  const base = assignIds(JSON.parse(JSON.stringify(sol)));
  const cands = curseCandidates(base, info);
  const kinds = new Set(cands.map((c) => c.kind));
  ok(['num', 'pick', 'drop', 'swap'].every((k) => kinds.has(k)), [...kinds].join(','));
  const r = rng(7);
  const run1 = (kind, pred = () => true) => { const s = JSON.parse(JSON.stringify(base)); const c = curseCandidates(s, info).find((x) => x.kind === kind && pred(x)); return { s, bug: applyCurse(s, c, r) }; };
  const turn = run1('pick', (c) => c.block === 'go_turn_for');
  eq([turn.bug.from, turn.bug.to], ['right', 'left'], 'rẽ phải -> rẽ trái');
  const sw = run1('swap');
  ok(env.blocksToPython(sw.s).indexOf('turn') < env.blocksToPython(sw.s).indexOf('drive'), 'đổi chỗ: rẽ trước, đi sau');
  const dr = run1('drop', (c) => c.block === 'go_turn_for');
  ok(!env.blocksToPython(dr.s).includes('turn'), 'xóa khối rẽ');
  eq(dr.bug.parentId !== null, true);
  const nm = run1('num', (c) => c.block === 'rb_repeat');
  ok(nm.bug.from === 4 && nm.bug.to !== 4 && nm.bug.to >= 1, JSON.stringify(nm.bug));
  // bài chỉ có một lệnh: không xóa khối
  const one = lessons.find((l) => l.id === '1-1-tien-len').solution.blocks;
  ok(!curseCandidates(assignIds(JSON.parse(JSON.stringify(one))), info).some((c) => c.kind === 'drop'));
  eq(rushSeconds(1), 135); eq(rushSeconds(3), 225);
});

test('Debug Rush trong tiến độ: lần nhanh nhất, số lần thắng, gộp hai máy không mất thành tích, huy hiệu Phá giải / Thợ săn lỗi / Tia chớp', () => {
  const p = emptyProgress();
  recordRush(p, '1-5-vong-lap', 95.24);
  recordRush(p, '1-5-vong-lap', 120);
  eq(p.rush['1-5-vong-lap'].best, 95.2);
  eq(p.rush['1-5-vong-lap'].wins, 2);
  const ids = (list) => list.map((b) => b.id);
  let got = ids(awardBadges(p, lessons, badges));
  ok(got.includes('curse-breaker') && !got.includes('lightning-fix') && !got.includes('bug-hunter'), got.join(','));
  recordRush(p, '1-4-hinh-vuong', 48);
  for (const id of ['1-1-tien-len', '1-2-re-goc', '1-3-zich-zac']) recordRush(p, id, 100);
  got = ids(awardBadges(p, lessons, badges));
  ok(got.includes('lightning-fix') && got.includes('bug-hunter'), got.join(','));
  const q = emptyProgress();
  recordRush(q, '1-5-vong-lap', 70);
  const m = mergeProgress(p, q);
  eq([m.rush['1-5-vong-lap'].best, m.rush['1-5-vong-lap'].wins], [70, 2]);
  eq(Object.keys(m.rush).length, 5);
  // dữ liệu lạ bị bỏ / làm sạch
  const n = normalizeProgress({ rush: { a: { best: -3, wins: 'x' }, b: 'z' }, cards: { 'go_drive_for': { box: 9, due: 5 }, 'bad key!': { box: 1 } } });
  eq(n.rush.a, { best: null, wins: 0, updatedAt: 0 });
  ok(!n.rush.b);
  eq(n.cards.go_drive_for.box, 5);
  ok(!n.cards['bad key!']);
});

test('sổ tay khối lệnh: thẻ từ khối em đã dùng (lấy số em đặt), thứ tự ôn, hộp Leitner, gộp theo lần ôn sau cùng', () => {
  const info = blockInfo(BLOCK_DEFS);
  const p = emptyProgress();
  const code = (lessonId) => ({ mode: 'blocks', blocks: lessons.find((l) => l.id === lessonId).solution.blocks });
  p.lessons['1-5-vong-lap'] = { ...normalizeProgress({ lessons: { x: {} } }).lessons.x, code: code('1-5-vong-lap') };
  p.lessons['1-1-tien-len'] = { ...normalizeProgress({ lessons: { x: {} } }).lessons.x, code: code('1-1-tien-len') };
  const used = usedBlocks(p, lessons, { statements: info.statements });
  eq([...used.keys()].sort(), ['go_drive_for', 'go_turn_for', 'rb_repeat']);
  const drive = used.get('go_drive_for');
  eq([drive.count, drive.firstLesson, drive.lessons.length], [2, '1-1-tien-len', 2]);
  eq(drive.sample.inputs.DIST.shadow.fields.NUM, 130, 'khối mẫu lấy từ bài làm đầu tiên');
  ok(!used.get('rb_repeat').sample.inputs.DO && !used.get('rb_repeat').sample.next, 'khối mẫu bỏ phần bên trong / phía dưới');
  const now = 1_000_000_000_000;
  eq(dueCount(used, p.cards, now), 3, 'thẻ mới đều cần ôn');
  reviewCard(p, 'go_drive_for', true, now);
  eq([p.cards.go_drive_for.box, p.cards.go_drive_for.due], [1, now + 86400_000]);
  reviewCard(p, 'go_turn_for', false, now);
  eq(p.cards.go_turn_for.box, 0);
  eq(dueCount(used, p.cards, now), 1);
  eq(deck(used, p.cards, now + 11 * 60_000).map((x) => x.type), ['go_turn_for', 'rb_repeat', 'go_drive_for'], 'đến hạn -> mới -> chưa đến hạn');
  for (let i = 0; i < 9; i++) reviewCard(p, 'go_drive_for', true, now);
  eq(p.cards.go_drive_for.box, 5);
  const other = emptyProgress();
  other.cards.go_drive_for = { box: 0, due: 1, seen: 1, updatedAt: now + 5 };
  eq(mergeProgress(p, other).cards.go_drive_for.box, 0, 'lần ôn sau cùng thắng');
  eq(mergeProgress(p, other).cards.go_turn_for.box, 0);
});

test('danh hiệu cạnh tên: mặc định huy hiệu mới đạt gần nhất, đeo được huy hiệu đã đạt, không đeo được huy hiệu chưa đạt, gộp theo bản sau cùng', () => {
  const p = emptyProgress();
  eq(wornTitle(p, badges), null, 'chưa có huy hiệu');
  p.badges['first-step'] = 100;
  p.badges['star-collector'] = 200;
  eq(wornTitle(p, badges).id, 'star-collector', 'mới đạt gần nhất');
  p.title = 'first-step';
  eq(wornTitle(p, badges).id, 'first-step', 'đang đeo');
  eq(normalizeProgress({ ...p, title: 'champion' }).title, null, 'chưa đạt thì không đeo được');
  eq(normalizeProgress({ ...p, title: 'Bad id!' }).title, null);
  eq(normalizeProgress(p).title, 'first-step');
  const a = normalizeProgress({ ...p, updatedAt: 5 }), b = normalizeProgress({ ...p, title: 'star-collector', updatedAt: 9 });
  eq(mergeProgress(a, b).title, 'star-collector');
  // mỗi level nhớ danh hiệu riêng (tài khoản thầy cô chuyển qua lại các level)
  const q = emptyProgress();
  for (const id of ['first-step', 'star-collector', 'animator', 'py-start']) q.badges[id] = 1;
  ok(wearTitle(q, 'robotics', 'first-step') && wearTitle(q, 'scratch', 'animator'));
  ok(!wearTitle(q, 'python', 'champion'), 'chưa đạt');
  ok(!wearTitle(q, 'xyz', 'first-step'), 'level lạ');
  eq(wornTitle(q, badges, 'robotics').id, 'first-step', 'đổi ở level 2 không ảnh hưởng level 1');
  eq(wornTitle(q, badges, 'scratch').id, 'animator');
  const back = normalizeProgress(JSON.parse(JSON.stringify(q)));
  eq(back.titles, { robotics: 'first-step', scratch: 'animator' });
  eq(normalizeProgress({ ...q, titles: { robotics: 'champion', bad: 'first-step' } }).titles, {}, 'bỏ huy hiệu chưa đạt / level lạ');
  const older = normalizeProgress({ ...q, updatedAt: 1 }), newer = normalizeProgress({ ...q, titles: { python: 'py-start' }, updatedAt: 2 });
  eq(mergeProgress(older, newer).titles, { robotics: 'first-step', scratch: 'animator', python: 'py-start' }, 'gộp giữ lựa chọn của từng level');
});

await run('Bài học + chấm tự động');
