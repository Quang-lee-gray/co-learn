// Đấu trường Code (đợt 2, bản 2.21.0-beta.23): câu hỏi nhanh tự sinh cho cả 3 môn, mọi chương.
// Mỗi câu phải: 4 lựa chọn khác nhau, đúng 1 lựa chọn khớp kết quả CHẠY THẬT, có chữ vi/en, thời gian 10–30 s.
import Blockly from 'blockly/core';
import 'blockly/blocks';
import { test, eq, ok, run } from './lib/assert.mjs';
import { BLOCK_DEFS } from '../src/ui/blocks/definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from '../src/ui/blocks/messages.js';
import { setupGenerators, generatePython } from '../src/ui/blocks/generators.js';
import { Runner } from '../src/runtime/runner.js';
import { CELL } from '../src/arena/questions/robotics.js';
import { shapeName } from '../src/arena/questions/python.js';
import { runStageQuestion, readStage } from '../src/arena/questions/scratch.js';
import { mulberry32 } from '../src/engine/generators.js';
import { QUESTION_CHAPTERS, makeQuestion, templatesFor } from '../src/arena/questions/index.js';
import { createQuiz } from '../src/arena/quiz.js';
import { runOnce, normalizeOutput } from '../src/pylab/grade.js';

Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES.vi, BLOCK_MSGS.vi);
Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
setupGenerators();
const goPython = (state) => { const ws = new Blockly.Workspace(); try { Blockly.serialization.workspaces.load(state, ws); return generatePython(ws).code; } finally { ws.dispose(); } };

const PY_CHAPTERS = [31, 32, 33, 34, 35];
const GO_CHAPTERS = [1, 2, 3, 4];
const SC_CHAPTERS = [21, 22, 23];
const ALL_CHAPTERS = [...GO_CHAPTERS, ...SC_CHAPTERS, ...PY_CHAPTERS];
const ENV = { goPython };
const VIEW_TYPES = ['code', 'go', 'scratch', 'grid'];
const keyOf = (c) => (typeof c === 'string' ? c : c && c.vi);
const SEEDS = Number(process.env.ARENA_SEEDS || 200);

// kiểm tra lại đáp án bằng cách chạy lại (độc lập với bộ sinh câu)
function truthOf(q) {
  if (q.view.type === 'code') {
    const r = runOnce(q.view.code, (q.view.input || []).join('\n'));
    if (q.check) return q.check(r);
    return normalizeOutput(r.output);
  }
  if (q.view.type === 'go' || (q.view.type === 'grid' && q.view.blocks)) {
    let out = '';
    const r = new Runner(q.sim.field, { onOutput: (t) => { out += t; } });
    r.runHeadless(goPython(q.view.blocks || q.view.state), 60 * 90);
    if (q.kind === 'go-grid') {
      const c = Math.floor(r.world.robot.x / CELL), rr = Math.floor(r.world.robot.y / CELL);
      const m = q.view.marks.find((k) => k.c === c && k.r === rr);
      return m ? m.label : 'robot ở ô (' + c + ',' + rr + ') không có nhãn';
    }
    if (q.kind === 'go-shape') return shapeName(r.world.trail.length).vi;
    return out.trim();
  }
  if (q.view.type === 'scratch') {
    const t = readStage(runStageQuestion(q.sim.project, q.sim.keys), q.sim.read, q.sim.sprite);
    return typeof t === 'string' ? t : t.vi;
  }
  return null;
}

test('đủ các chương của cả 3 môn trong sổ tra câu hỏi', () => {
  for (const c of ALL_CHAPTERS) ok(QUESTION_CHAPTERS.includes(c), 'thiếu chương ' + c);
});

for (const c of ALL_CHAPTERS) {
  test(`câu hỏi chương ${c}: ${SEEDS} hạt giống × 3 độ khó đều hợp lệ`, () => {
    const pos = new Set();
    for (const diff of [1, 2, 3]) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const q = makeQuestion(c, mulberry32(seed * 97 + diff * 7 + c), diff, ENV);
        ok(VIEW_TYPES.includes(q.view && q.view.type), 'kiểu hiển thị lạ: ' + JSON.stringify(q.view && q.view.type));
        eq(q.choices.length, 4);
        const keys = q.choices.map(keyOf);
        ok(keys.every((k) => typeof k === 'string' && k.trim() !== ''), 'lựa chọn rỗng: ' + JSON.stringify(q.choices));
        eq(new Set(keys).size, 4, 'trùng lựa chọn: ' + JSON.stringify(q.choices) + ' ← ' + q.id);
        ok(q.choices.every((x) => typeof x === 'string' || (x.vi && x.en)), 'lựa chọn thiếu vi/en');
        ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, 'answer ' + q.answer);
        ok(q.time >= 10 && q.time <= 30, 'time ' + q.time);
        ok(q.prompt.vi && q.prompt.en && q.explain.vi && q.explain.en, 'thiếu chữ vi/en ở ' + q.id);
        // số thực: nếu đáp án đúng có dấu chấm thì mọi lựa chọn đều có (không lộ đáp án)
        const right = keys[q.answer];
        if (/^-?\d+\.\d+$/.test(right)) ok(keys.every((k) => /^-?\d+\.\d+$/.test(k)), 'lộ đáp án số thực: ' + JSON.stringify(keys));
        pos.add(q.answer);
      }
    }
    eq([...pos].sort(), [0, 1, 2, 3], 'đáp án đúng phải nằm được ở cả 4 vị trí');
  });
}

for (const c of ALL_CHAPTERS) {
  test(`câu hỏi chương ${c}: chạy lại code cho đúng lựa chọn đã đánh dấu, không lựa chọn nào khác trùng`, () => {
    for (const diff of [1, 2, 3]) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const q = makeQuestion(c, mulberry32(seed * 31 + diff + c * 1000), diff, ENV);
        const t = keyOf(truthOf(q));
        const keys = q.choices.map(keyOf);
        eq(keys[q.answer], t, 'sai đáp án: ' + q.id);
        eq(keys.filter((k) => k === t).length, 1, 'hai lựa chọn cùng đúng: ' + q.id);
      }
    }
  });
}

test('mỗi chương có ít nhất 3 mẫu, và mọi mẫu đều được dùng', () => {
  for (const c of ALL_CHAPTERS) {
    const tpls = templatesFor(c);
    ok(tpls.length >= 3, `chương ${c} chỉ có ${tpls.length} mẫu`);
    const used = new Set();
    for (let seed = 1; seed <= 300; seed++) used.add(makeQuestion(c, mulberry32(seed * 13 + c), 1 + (seed % 3), ENV).id.split(':')[0]);
    eq([...used].sort(), tpls.map((t) => t.id).sort(), 'chương ' + c);
  }
});

test('độ khó 3 cho chương trình dài hơn độ khó 1', () => {
  const size = (q) => (q.view.type === 'code' ? q.view.code.split('\n').length : JSON.stringify(q.view.state || q.view.blocks || q.view.scripts).length);
  for (const c of ALL_CHAPTERS) {
    const avg = (d) => { let s = 0; for (let seed = 1; seed <= 50; seed++) s += size(makeQuestion(c, mulberry32(seed + d * 500), d, ENV)); return s / 50; };
    ok(avg(3) > avg(1), `chương ${c}: độ khó 3 (${avg(3)}) không dài hơn độ khó 1 (${avg(1)})`);
  }
});

test('sinh câu nhanh: 30 câu mỗi chương dưới 1,5 giây', () => {
  for (const c of ALL_CHAPTERS) {
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) makeQuestion(c, mulberry32(i + 1), 1 + (i % 3), ENV);
    const ms = performance.now() - t0;
    ok(ms < 1500, `chương ${c}: ${Math.round(ms)} ms`);
  }
});

test('trận dùng câu hỏi của đúng chương', () => {
  const quiz = createQuiz({ seed: 5, diff: 2, chapter: 33, env: ENV });
  for (let i = 0; i < 5; i++) {
    ok(templatesFor(33).some((t) => quiz.current.id.startsWith(t.id + ':')), 'không phải câu chương 33: ' + quiz.current.id);
    quiz.answer(quiz.current.answer, i * 3);
  }
});

test('sinh sẵn câu tiếp theo: prefetch() rồi trả lời thì câu mới chính là câu đã sinh sẵn', () => {
  const quiz = createQuiz({ seed: 9, diff: 1, chapter: 2, env: ENV });
  quiz.prefetch();
  const ready = quiz.pending;
  ok(ready && ready.id && ready.id !== quiz.current.id, 'chưa sinh sẵn câu');
  quiz.answer(quiz.current.answer, 1);
  eq(quiz.current, ready);
  eq(quiz.pending, null);
});

test('câu Scratch có danh sách biến cho khung khối chỉ xem', () => {
  const r = mulberry32(3);
  let hit = 0;
  for (let i = 0; i < 40; i++) {
    const q = makeQuestion(23, r, 2, ENV);
    for (const sc of q.view.scripts) { ok(Array.isArray(sc.variables), 'thiếu variables'); if (sc.variables.length) hit++; }
  }
  ok(hit > 0, 'chương 23 phải có câu dùng biến');
});

test('câu hỏi hình vẽ (Robotics chương 1, Python chương 35): 4 lựa chọn đều là tên hình thật, không có lựa chọn độn "?"', () => {
  for (const ch of [1, 35]) {
    const r = mulberry32(11 + ch);
    let n = 0;
    for (let i = 0; i < 400 && n < 40; i++) {
      const q = makeQuestion(ch, r, 1 + (i % 3), ENV);
      if (q.kind !== 'go-shape' && !q.id.startsWith('shape:')) continue;
      n++;
      for (const c of q.choices) ok(!/\?/.test(typeof c === 'string' ? c : c.vi), 'lựa chọn độn: ' + JSON.stringify(q.choices));
    }
    ok(n > 0, 'chương ' + ch + ' không sinh được câu hình vẽ');
  }
});

run('Game vượt ải: câu hỏi cả 3 môn');
