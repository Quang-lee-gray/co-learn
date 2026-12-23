// Tạo sẵn "code bị nguyền" cho Debug Rush (bản 2.21.0-beta.10): mỗi bài Level 1 có lời giải khối -> 3 bản bị nguyền
// (seed 1..3), mỗi bản đã được bộ chấm kiểm tra là CHƯA ĐẠT trên ít nhất một sân thử. Ghi ra src/data/curses.generated.js.
// Chạy lại khi sửa lời giải mẫu của bài (kiểm thử tests/lessons.test.mjs báo nếu dữ liệu đã cũ):
//   node tools/build-curses.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import Blockly from 'blockly/core';
import 'blockly/blocks';
import { BLOCK_DEFS } from '../src/ui/blocks/definitions.js';
import { BLOCK_MSGS, BLOCKLY_OVERRIDES } from '../src/ui/blocks/messages.js';
import { setupGenerators, generatePython, programBlockCount } from '../src/ui/blocks/generators.js';
import { normalizeLesson, sortLessons, resolveLessonDefs } from '../src/lessons/lessonModel.js';
import { env, runVariantSync, computeReference, needsReference } from '../src/lessons/runLesson.js';
import { codeInfo } from '../src/lessons/metrics.js';
import { blockInfo, makeCursed, curseCount, solutionHash } from '../src/lessons/curse.js';

Object.assign(Blockly.Msg, BLOCKLY_OVERRIDES.vi, BLOCK_MSGS.vi);
Blockly.defineBlocksWithJsonArray(BLOCK_DEFS);
setupGenerators();
const withWs = (state, fn) => { const ws = new Blockly.Workspace(); try { Blockly.serialization.workspaces.load(state, ws); return fn(ws); } finally { ws.dispose(); } };
env.blocksToPython = (state) => withWs(state, (ws) => generatePython(ws).code);
env.blockCount = (state) => withWs(state, (ws) => programBlockCount(ws));

const readDir = (rel) => { const dir = new URL(rel, import.meta.url); return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))); };
const fieldDefs = Object.fromEntries(readDir('../src/data/fields/').map((d) => [d.id, d]));
const lessons = sortLessons(resolveLessonDefs(readDir('../src/data/lessons/').filter((d) => d.kind !== 'py')).map(normalizeLesson), () => 0)
  .filter((l) => l.solution.blocks);

export function failsOf(lesson) {
  const refs = lesson.variants.map((_, v) => (needsReference(lesson) ? computeReference(lesson, v, fieldDefs) : null));
  return (state) => {
    const source = env.blocksToPython(state);
    const info = codeInfo(source, 'blocks', env.blockCount(state));
    return lesson.variants.some((_, v) => {
      const r = runVariantSync(lesson, v, source, { info, reference: refs[v], fieldDefs }).result;
      return r.error || r.timedOut || !r.items.pass.every((x) => x.ok);
    });
  };
}

const info = blockInfo(BLOCK_DEFS);
const out = {};
const t0 = Date.now();
for (const lesson of lessons) {
  const count = curseCount(lesson.solution.blocks, info);
  const fails = failsOf(lesson);
  const list = [];
  for (let seed = 1; list.length < 3 && seed <= 8; seed++) {
    const c = makeCursed(lesson.solution.blocks, { info, seed, count, fails });
    if (c && !list.some((x) => JSON.stringify(x.state) === JSON.stringify(c.state))) list.push({ seed, state: c.state, bugs: c.bugs });
  }
  if (!list.length) { console.error('Không tạo được bản bị nguyền cho bài', lesson.id); process.exit(1); }
  out[lesson.id] = { hash: solutionHash(lesson.solution.blocks), count, list };
  console.log(`  ${lesson.id}: ${list.length} bản, ${count} lời nguyền`);
}
const file = new URL('../src/data/curses.generated.js', import.meta.url);
writeFileSync(file, `// TỆP TỰ SINH bởi tools/build-curses.mjs — không sửa tay. Code bị nguyền (Debug Rush) của từng bài Level 1.\nexport default ${JSON.stringify(out)};\n`);
console.log(`Xong: ${Object.keys(out).length} bài, ${((Date.now() - t0) / 1000).toFixed(0)} giây.`);
