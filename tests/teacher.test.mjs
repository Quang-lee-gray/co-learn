// Kiểm thử phần giáo viên chạy trong Node: gói bài học, và một bài do giáo viên soạn (trên sân tự vẽ) được chấm đúng.
// (Tài khoản, lớp, tiến độ cả trung tâm: tests/server.test.mjs)
import { readFileSync, readdirSync } from 'node:fs';
import Blockly from 'blockly/core';
import 'blockly/blocks';
import { test, eq, ok, run } from './lib/assert.mjs';
import { BLOCK_DEFS } from '../src/ui/blocks/definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from '../src/ui/blocks/messages.js';
import { setupGenerators, generatePython, programBlockCount } from '../src/ui/blocks/generators.js';
import { buildPack, parsePack, mergeById, fieldsUsedBy, PACK_FORMAT } from '../src/lessons/pack.js';
import { normalizeLesson, lessonField, expandAllowed } from '../src/lessons/lessonModel.js';
import { env, runVariantSync, computeReference, needsReference } from '../src/lessons/runLesson.js';
import { combineResults } from '../src/lessons/grader.js';
import { codeInfo } from '../src/lessons/metrics.js';

Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES.vi, BLOCK_MSGS.vi);
Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
setupGenerators();
const withWs = (state, fn) => { const ws = new Blockly.Workspace(); try { Blockly.serialization.workspaces.load(state, ws); return fn(ws); } finally { ws.dispose(); } };
env.blocksToPython = (s) => withWs(s, (ws) => generatePython(ws).code);
env.blockCount = (s) => withWs(s, (ws) => programBlockCount(ws));

const dir = new URL('../src/data/fields/', import.meta.url);
const builtinFields = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => { const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); return [d.id, d]; }));

// sân giáo viên vẽ: tường ngang + ô đích ở góc trên bên trái
const CUSTOM_FIELD = {
  id: 'gv-san-thu', version: 1, name: { vi: 'Sân của cô', en: 'Teacher field' }, description: { vi: '', en: '' },
  width: 200, height: 200, border: true, background: '#F6F3EA', grid: { minor: 10, major: 50, labels: true, axes: true, style: 'lines' },
  start: { x: 30, y: 30, heading: 0 },
  zones: [{ id: 'goal', shape: 'rect', x: 10, y: 150, w: 50, h: 40, color: 'green', label: 'Đích' }],
  walls: [{ x1: 80, y1: 100, x2: 180, y2: 100, t: 3 }], lines: [], boxes: [], objects: [{ type: 'cube', x: 130, y: 60, color: 'red' }],
};
// bài giáo viên soạn (giống hệt dữ liệu trình soạn bài tạo ra: khối được phép ghi bằng tên đầy đủ)
const CUSTOM_LESSON = {
  id: 'gv-bai-thu', level: 1, order: 100,
  title: { vi: 'Tới ô đích của cô', en: '' }, goal: { vi: 'Đi thẳng tới ô Đích.', en: '' }, intro: { vi: 'Đi thẳng lên.', en: '' },
  hints: [{ vi: 'Đi lên', en: '' }, { vi: 'Khối tiến', en: '' }, { vi: 'tiến 140', en: '' }],
  modes: ['blocks'], defaultMode: 'blocks', blocks: ['rb_forward', 'rb_turn_right', 'rb_turn_left'],
  starter: { blocks: null, python: '' },
  solution: { blocks: { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 40, y: 40, next: { block: { type: 'rb_forward', inputs: { CM: { shadow: { type: 'math_number', fields: { NUM: 140 } } } } } } }] } }, python: '' },
  field: 'gv-san-thu', variants: [], end: 'program', timeLimit: 60,
  pass: [{ type: 'reachZone', zone: 'goal' }], stars2: [{ type: 'noCollision' }], stars3: [{ type: 'maxBlocks', count: 2 }],
};

test('gói bài học: tạo → đọc lại giống hệt; báo lỗi gói hỏng; gộp theo mã; tìm sân bài dùng', () => {
  const pack = buildPack({ name: 'Gói thử', lessons: [CUSTOM_LESSON], fields: [CUSTOM_FIELD] });
  eq(pack.format, PACK_FORMAT);
  const back = parsePack(JSON.parse(JSON.stringify(pack)));
  eq(back.lessons[0].id, 'gv-bai-thu');
  eq(back.fields[0].id, 'gv-san-thu');
  for (const bad of [null, {}, { format: 'x' }, { format: PACK_FORMAT, lessons: [], fields: [] }, { format: PACK_FORMAT, lessons: [{ title: 'không có id' }] }]) {
    let code = null;
    try { parsePack(bad); } catch (e) { code = e.code; }
    ok(code, 'gói hỏng phải bị từ chối: ' + JSON.stringify(bad));
  }
  const m = mergeById([{ id: 'a', v: 1 }, { id: 'b', v: 1 }], [{ id: 'b', v: 2 }, { id: 'c', v: 1 }]);
  eq([m.added, m.replaced, m.list.map((x) => x.id + x.v).join(',')], [1, 1, 'a1,b2,c1']);
  eq(fieldsUsedBy([CUSTOM_LESSON], [CUSTOM_FIELD, { id: 'khac' }]).map((f) => f.id), ['gv-san-thu']);
});

test('bài giáo viên soạn trên sân tự vẽ: chuẩn hóa được, lời giải đạt 3 sao, khối được phép đúng', () => {
  const fieldDefs = { ...builtinFields, [CUSTOM_FIELD.id]: CUSTOM_FIELD };
  const lesson = normalizeLesson(CUSTOM_LESSON);
  ok(lesson.allowed.includes('rb_forward') && lesson.allowed.includes('rb_start') && !lesson.allowed.includes('rb_rb_forward'), lesson.allowed.join(','));
  eq(expandAllowed(['forward', 'rb_turn_left', '@pen', 'variables']).filter((x) => x === 'rb_forward' || x === 'rb_turn_left' || x === 'rb_pen_down' || x === 'variables').length, 4);
  const f = lessonField(lesson, 0, fieldDefs);
  eq(f.zones[0].id, 'goal');
  const src = env.blocksToPython(lesson.solution.blocks);
  eq(src, 'robot.forward(140)\n');
  const info = codeInfo(src, 'blocks', env.blockCount(lesson.solution.blocks));
  const ref = needsReference(lesson) ? computeReference(lesson, 0, fieldDefs, src) : null;
  const res = runVariantSync(lesson, 0, src, { info, reference: ref, fieldDefs }).result;
  eq(combineResults(lesson, [res]).stars, 3);
  // đi quá đà: va tường bao -> chỉ 1 sao (vẫn ở ô đích? không) -> 0 sao
  const wrong = 'robot.forward(60)\n';
  const res2 = runVariantSync(lesson, 0, wrong, { info: codeInfo(wrong, 'python'), reference: ref, fieldDefs }).result;
  eq(combineResults(lesson, [res2]).stars, 0);
});

await run('Giáo viên: gói bài học, bài tự soạn');
