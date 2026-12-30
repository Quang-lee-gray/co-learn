// Đấu trường Code (bản 2.21.0-beta.23): sổ tra câu hỏi nhanh theo chương của cả 3 môn.
//   Robotics 1–4 · Scratch 21–23 · Python 31–35
// makeQuestion(chapter, rand, diff, env): env.goPython(state) → mã Python của khối VEXcode GO (giao diện / kiểm thử truyền vào,
// để phần game không phải tự nạp Blockly).
import { PY_TEMPLATES, makePyQuestion } from './python.js';
import { GO_TEMPLATES, makeGoQuestion } from './robotics.js';
import { SC_TEMPLATES, makeScratchQuestion } from './scratch.js';

const SETS = {};
for (const c of [1, 2, 3, 4]) SETS[c] = { templates: GO_TEMPLATES[c], make: (rand, diff, env) => makeGoQuestion(c, rand, diff, env) };
for (const c of [21, 22, 23]) SETS[c] = { templates: SC_TEMPLATES[c], make: (rand, diff) => makeScratchQuestion(c, rand, diff) };
for (const c of [31, 32, 33, 34, 35]) SETS[c] = { templates: PY_TEMPLATES[c], make: (rand, diff) => makePyQuestion(c, rand, diff) };

export const QUESTION_CHAPTERS = Object.keys(SETS).map(Number).sort((a, b) => a - b);

export function templatesFor(chapter) {
  return (SETS[chapter] && SETS[chapter].templates) || [];
}

export function makeQuestion(chapter, rand, diff = 1, env = {}) {
  const set = SETS[chapter];
  if (!set) throw new Error('không có câu hỏi cho chương ' + chapter);
  return set.make(rand, diff, env);
}

