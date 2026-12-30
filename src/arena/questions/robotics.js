// Đấu trường Code (bản 2.21.0-beta.23): câu hỏi nhanh Robotics chương 1–4 bằng khối VEXcode GO.
// Chương trình viết bằng dạng gọn của bài học → expandBlocks (khối để hiện) → env.goPython (mã Python) → Runner chạy ngầm.
// ĐÁP ÁN ĐÚNG luôn lấy từ chạy thật: ô robot dừng, bảng in, hoặc số nét bút vẽ.
// Sân câu hỏi: lưới 6 × 6 ô, mỗi ô 30 cm; hướng 0 là đi lên, rẽ phải sang +x (như sân 2D của bài học).
import { expandBlocks } from '../../lessons/compactBlocks.js';
import { Runner } from '../../runtime/runner.js';
import { normalizeField } from '../../engine/field.js';
import { int, pick, shuffle, buildChoices } from './common.js';
import { shapeName } from './python.js';

export const CELL = 30;
export const COLS = 6;
const COLORS = { green: '#2DA44E', red: '#E03131', blue: '#1C7ED6' };
const COLOR_NAME = { green: { vi: 'xanh lá', en: 'green' }, red: { vi: 'đỏ', en: 'red' }, blue: { vi: 'xanh dương', en: 'blue' } };
const WHERE = { vi: 'Robot dừng ở ô nào?', en: 'Which cell does the robot stop on?' };
const PRINTS = { vi: 'Bảng thông báo in ra gì?', en: 'What does the Print Console show?' };
const DRAWS = { vi: 'Robot vẽ ra hình gì?', en: 'What shape does the robot draw?' };
const LABELS = ['A', 'B', 'C', 'D'];

const fwd = (cells) => ['go_drive_for', 'forward', cells * CELL, 'cm'];
const back = (cells) => ['go_drive_for', 'reverse', cells * CELL, 'cm'];
const turn = (dir, deg = 90) => ['go_turn_for', dir, deg];
const zoneAt = (c, r, color) => ({ id: `z${c}_${r}`, shape: 'rect', x: c * CELL, y: r * CELL, w: CELL, h: CELL, color: COLORS[color] });

function gridField(c0, zones = [], extra = {}) {
  return normalizeField({ id: 'arena-q', width: COLS * CELL, height: COLS * CELL, background: '#FFFFFF', border: true, grid: false, start: { x: c0 * CELL + CELL / 2, y: CELL / 2, heading: 0 }, zones, ...extra });
}

// chạy chương trình (dạng gọn) trên sân → { ok, out, cell:{c,r}, trail, world }
export function runGo(compact, field, env) {
  const state = expandBlocks(compact);
  const src = env.goPython(state);
  let out = '';
  const r = new Runner(field, { onOutput: (t) => { out += t; } });
  const st = r.runHeadless(src, 60 * 90);
  const w = r.world;
  const cell = { c: Math.floor(w.robot.x / CELL), r: Math.floor(w.robot.y / CELL) };
  const inside = w.robot.x > 0 && w.robot.y > 0 && w.robot.x < field.width && w.robot.y < field.height;
  return { ok: st === 'done' && !r.error && inside, out: String(out).trim(), cell, trail: w.trail.length, state, field };
}

// đi trên lưới bằng phép tính (chỉ để tạo đáp án SAI hợp lý): moves [['f', n] | ['b', n] | ['r'] | ['l']]
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // lên, phải, xuống, trái
function gridWalk(c0, moves) {
  let c = c0, r = 0, d = 0;
  for (const [k, n] of moves) {
    if (k === 'r') d = (d + 1) % 4;
    else if (k === 'l') d = (d + 3) % 4;
    else { const s = k === 'f' ? n : -n; c += DIRS[d][0] * s; r += DIRS[d][1] * s; }
  }
  return { c, r };
}
const inGrid = (p) => p.c >= 0 && p.r >= 0 && p.c < COLS && p.r < COLS;
const toBlocks = (moves) => moves.map(([k, n]) => (k === 'f' ? fwd(n) : k === 'b' ? back(n) : turn(k === 'r' ? 'right' : 'left')));
const flipTurns = (moves, onlyFirst) => { let done = false; return moves.map((m) => { if ((m[0] === 'r' || m[0] === 'l') && !(onlyFirst && done)) { done = true; return [m[0] === 'r' ? 'l' : 'r']; } return m; }); };

// lưới có 4 ô đánh dấu A–D: ô đúng + 3 ô sai (khác nhau, trong sân)
function gridChoices(truth, wrongs, rand, c0) {
  const key = (p) => p.c + ',' + p.r;
  const cells = [truth];
  const add = (p) => { if (p && inGrid(p) && !cells.some((q) => key(q) === key(p))) cells.push(p); };
  for (const w of wrongs) { if (cells.length >= 4) break; add(w); }
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [0, 2]]) { if (cells.length >= 4) break; add({ c: truth.c + dc, r: truth.r + dr }); }
  for (let i = 0; cells.length < 4 && i < 36; i++) add({ c: i % COLS, r: Math.floor(i / COLS) });
  const order = shuffle(rand, cells.slice(0, 4));
  const answer = order.findIndex((p) => key(p) === key(truth));
  const marks = order.map((p, i) => ({ c: p.c, r: p.r, label: LABELS[i] }));
  return { marks, choices: LABELS.slice(), answer, start: { c: c0, r: 0, heading: 0 } };
}

function gridQuestion(id, compact, run, wrongs, rand, c0, explain, zones = []) {
  const g = gridChoices(run.cell, wrongs, rand, c0);
  return {
    id, kind: 'go-grid', prompt: WHERE, choices: g.choices, answer: g.answer, explain,
    view: { type: 'grid', cols: COLS, rows: COLS, cell: CELL, start: g.start, marks: g.marks, zones: zones.map((z) => ({ c: z.x / CELL, r: z.y / CELL, color: z.color })), blocks: run.state },
    sim: { field: run.field },
  };
}

// đường đi ngẫu nhiên nằm trong sân
function randomMoves(rand, c0, count, allowBack) {
  for (let tries = 0; tries < 30; tries++) {
    const moves = [];
    for (let i = 0; i < count; i++) {
      if (i % 2 === 1) moves.push([pick(rand, ['r', 'l'])]);
      else moves.push([allowBack && i > 0 && rand() < 0.3 ? 'b' : 'f', int(rand, 1, 3)]);
    }
    let ok = true;
    for (let i = 1; i <= moves.length && ok; i++) ok = inGrid(gridWalk(c0, moves.slice(0, i)));
    if (ok) return moves;
  }
  return [['f', 2], ['r'], ['f', 1]];
}

const CH1 = [
  {
    id: 'walk', minDiff: 1,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4);
      const moves = randomMoves(rand, c0, diff === 1 ? 3 : 5, diff === 3);
      const compact = toBlocks(moves);
      const run = runGo(compact, gridField(c0), env);
      if (!run.ok) return null;
      const last = moves[moves.length - 1];
      const wrongs = [gridWalk(c0, flipTurns(moves, true)), gridWalk(c0, flipTurns(moves, false)), gridWalk(c0, moves.slice(0, -1)), gridWalk(c0, [...moves.slice(0, -1), [last[0], last[1] + 1]])];
      return gridQuestion('walk:' + JSON.stringify(moves) + c0, compact, run, wrongs, rand, c0,
        { vi: 'Mỗi lần đi 30 cm là đi 1 ô; rẽ phải là quay theo chiều kim đồng hồ.', en: 'Every 30 cm is one cell; turning right is clockwise.' });
    },
  },
  {
    id: 'repeatwalk', minDiff: 1,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4), n = int(rand, 2, diff === 1 ? 2 : 3), k = int(rand, 1, 2), dir = pick(rand, ['right', 'left']);
      const body = [fwd(k), turn(dir)];
      if (diff === 3) body.push(fwd(1));
      const compact = [['rb_repeat', n, body]];
      const one = [['f', k], [dir === 'right' ? 'r' : 'l'], ...(diff === 3 ? [['f', 1]] : [])];
      const moves = Array.from({ length: n }, () => one).flat();
      if (!inGrid(gridWalk(c0, moves))) return null;
      const run = runGo(compact, gridField(c0), env);
      if (!run.ok) return null;
      const more = Array.from({ length: n + 1 }, () => one).flat(), less = Array.from({ length: n - 1 }, () => one).flat();
      return gridQuestion('repeatwalk:' + JSON.stringify(compact) + c0, compact, run, [gridWalk(c0, flipTurns(moves, false)), gridWalk(c0, less), gridWalk(c0, more), gridWalk(c0, one)], rand, c0,
        { vi: `Khối "lặp lại ${n}" chạy phần bên trong ${n} lần liền.`, en: `"repeat ${n}" runs the blocks inside ${n} times in a row.` });
    },
  },
  {
    id: 'shape', minDiff: 1,
    make(rand, diff, env) {
      const n = pick(rand, diff === 1 ? [3, 4] : diff === 2 ? [3, 4, 5, 6] : [5, 6, 8]);
      const side = n >= 6 ? 30 : 40;
      const compact = [['rb_repeat', n, [['go_drive_for', 'forward', side, 'cm'], turn('right', 360 / n)]]];
      const run = runGo(compact, normalizeField({ id: 'arena-pen', width: 300, height: 300, border: false, grid: false, penDown: true, start: { x: 150, y: 80, heading: 0 } }), env);
      if (!run.ok || run.trail < 3) return null;
      const truth = shapeName(run.trail);
      const { choices, answer } = buildChoices(truth, [shapeName(n + 1), shapeName(n - 1 >= 3 ? n - 1 : n + 2), shapeName(n === 4 ? 6 : 4), shapeName(n + 2)], rand);
      return {
        id: 'shape:' + n + ':' + side, kind: 'go-shape', prompt: DRAWS, choices, answer, view: { type: 'go', state: run.state }, sim: { field: run.field },
        explain: { vi: `Lặp ${n} lần, mỗi lần vẽ một cạnh rồi rẽ ${360 / n}°: ${n} cạnh.`, en: `${n} loops, each draws one side and turns ${360 / n}°: ${n} sides.` },
      };
    },
  },
];

const CH2 = [
  {
    id: 'colorbranch', minDiff: 1,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4), k = int(rand, 1, 3), m = int(rand, 1, 2);
      const tile = pick(rand, ['green', 'red', 'blue']), test = pick(rand, ['green', 'red', 'blue']);
      const zones = [zoneAt(c0, k, tile)];
      const yes = [turn('right'), fwd(m)], no = [turn('left'), fwd(m)];
      let compact;
      if (diff === 3) {
        const test2 = pick(rand, ['green', 'red', 'blue'].filter((c) => c !== test));
        compact = [fwd(k), ['rb_if_else', ['go_eye_detects', test], yes, [['rb_if_else', ['go_eye_detects', test2], no, [fwd(m)]]]]];
      } else compact = [fwd(k), ['rb_if_else', ['go_eye_detects', test], yes, no]];
      const run = runGo(compact, gridField(c0, zones), env);
      if (!run.ok) return null;
      const at = { c: c0, r: k };
      const wrongs = [{ c: c0 + m, r: k }, { c: c0 - m, r: k }, { c: c0, r: k + m }, at];
      return gridQuestion('colorbranch:' + JSON.stringify(compact) + tile + c0, compact, run, wrongs, rand, c0,
        { vi: `Ô dưới robot màu ${COLOR_NAME[tile].vi}; "nếu" chỉ chạy nhánh đầu khi điều kiện đúng.`, en: `The tile under the robot is ${COLOR_NAME[tile].en}; "if" runs the first branch only when the condition is true.` }, zones);
    },
  },
  {
    id: 'bumpwall', minDiff: 1,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4), k = int(rand, 1, 3);
      const compact = [['go_drive_until', 'forward', 'crash'], back(k)];
      if (diff >= 2) compact.push(turn(pick(rand, ['right', 'left'])), fwd(int(rand, 1, 2)));
      const run = runGo(compact, gridField(c0), env);
      if (!run.ok) return null;
      const top = { c: c0, r: COLS - 1 };
      const wrongs = [top, { c: c0, r: COLS - 1 - k - 1 }, { c: run.cell.c, r: run.cell.r + 1 }, { c: 2 * c0 - run.cell.c, r: run.cell.r }];
      return gridQuestion('bumpwall:' + JSON.stringify(compact) + c0, compact, run, wrongs, rand, c0,
        { vi: 'Robot chạy tới khi chạm tường trên cùng (hàng cuối), rồi mới lùi lại.', en: 'The robot drives until it bumps the top wall (last row), then backs up.' });
    },
  },
  {
    id: 'colorstop', minDiff: 2,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4), color = pick(rand, ['red', 'blue', 'green']);
      const rows = shuffle(rand, [1, 2, 3, 4]).slice(0, 2).sort((a, b) => a - b);
      const other = pick(rand, ['red', 'blue', 'green'].filter((c) => c !== color));
      const zones = [zoneAt(c0, rows[0], diff === 3 ? other : color), zoneAt(c0, rows[1], color)];
      const compact = [['rb_repeat', 5, [fwd(1), ['rb_if', ['go_eye_detects', color], [['go_stop_project']]]]]];
      const run = runGo(compact, gridField(c0, zones), env);
      if (!run.ok) return null;
      const wrongs = [{ c: c0, r: rows[0] }, { c: c0, r: rows[1] }, { c: c0, r: 5 }, { c: c0, r: run.cell.r + 1 }];
      return gridQuestion('colorstop:' + JSON.stringify(zones.map((z) => z.y + z.color)) + c0, compact, run, wrongs, rand, c0,
        { vi: `Mỗi bước đi 1 ô rồi kiểm tra: thấy màu ${COLOR_NAME[color].vi} thì dừng chương trình.`, en: `Each step moves one cell, then checks: on ${COLOR_NAME[color].en} the project stops.` }, zones);
    },
  },
];

const CH3 = [
  {
    id: 'counter', minDiff: 1,
    make(rand, diff, env) {
      const a = int(rand, 0, 5), k = int(rand, 2, diff === 1 ? 3 : 6), n = int(rand, 2, diff === 1 ? 4 : 6);
      let compact, wrong;
      if (diff === 3) {
        const b = int(rand, 1, 3);
        compact = [['set', 'đếm', a], ['set', 'bước', b], ['rb_repeat', n, [['change', 'đếm', ['get', 'bước']], ['change', 'bước', 1]]], ['go_print', ['get', 'đếm']]];
        wrong = [a + b * n, a + n * (b + n), a + (n - 1) * b, a + b];
      } else {
        compact = [['set', 'đếm', a], ['rb_repeat', n, [['change', 'đếm', k]]], ['go_print', ['get', 'đếm']]];
        wrong = [a + k * (n - 1), k * n, a + k * (n + 1), a + k];
      }
      const run = runGo(compact, gridField(2), env);
      if (!run.ok || !run.out) return null;
      const { choices, answer } = buildChoices(run.out, wrong, rand);
      return { id: 'counter:' + JSON.stringify(compact), kind: 'go-output', prompt: PRINTS, choices, answer, view: { type: 'go', state: run.state }, sim: { field: run.field },
        explain: { vi: 'Biến bắt đầu từ giá trị "đặt", mỗi vòng "đổi" cộng thêm vào giá trị đang có.', en: 'The variable starts at the "set" value; each "change" adds to what it already holds.' } };
    },
  },
  {
    id: 'spiral', minDiff: 1,
    make(rand, diff, env) {
      const d0 = pick(rand, [10, 20]), k = pick(rand, [10, 20]), n = int(rand, 2, diff === 1 ? 3 : 4);
      const body = [['go_drive_for', 'forward', ['get', 'độ dài'], 'cm'], turn('right'), ['change', 'độ dài', k]];
      const compact = [['set', 'độ dài', d0], ['rb_repeat', n, body], ['go_print', ['get', 'độ dài']]];
      if (diff === 3) compact.splice(1, 0, ['set', 'tổng', 0]), body.splice(1, 0, ['change', 'tổng', ['get', 'độ dài']]), compact[compact.length - 1] = ['go_print', ['get', 'tổng']];
      const run = runGo(compact, normalizeField({ id: 'arena-sp', width: 300, height: 300, border: false, grid: false, start: { x: 150, y: 150, heading: 0 } }), env);
      if (!run.ok || !run.out) return null;
      const last = d0 + n * k, tot = n * d0 + (k * n * (n - 1)) / 2;
      const wrong = diff === 3 ? [tot + n * k, tot - d0, last, tot + k] : [last - k, last + k, d0 * n, d0 + k];
      const { choices, answer } = buildChoices(run.out, wrong, rand);
      return { id: 'spiral:' + JSON.stringify(compact), kind: 'go-output', prompt: PRINTS, choices, answer, view: { type: 'go', state: run.state }, sim: { field: run.field },
        explain: diff === 3
          ? { vi: '"tổng" cộng độ dài từng đoạn TRƯỚC khi độ dài được tăng thêm.', en: '"tổng" adds each length BEFORE the length grows.' }
          : { vi: `Sau mỗi đoạn, độ dài tăng ${k}: ${d0} + ${n} × ${k}.`, en: `After every segment the length grows by ${k}: ${d0} + ${n} × ${k}.` } };
    },
  },
  {
    id: 'myblock', minDiff: 1,
    make(rand, diff, env) {
      const a = pick(rand, [20, 30, 40]), b = pick(rand, [20, 30, 50].filter((x) => x !== a));
      const calls = diff === 1 ? [a] : diff === 2 ? [a, b] : [a, b, a];
      const compact = [
        ['def', 'hình vuông', ['cạnh'], [['rb_repeat', 4, [['go_drive_for', 'forward', ['get', 'cạnh'], 'cm'], turn('right')]], ['change', 'quãng đường', ['arith', ['get', 'cạnh'], 'MUL', 4]]]],
        ['set', 'quãng đường', 0], ...calls.map((c) => ['call', 'hình vuông', c]), ['go_print', ['get', 'quãng đường']],
      ];
      const run = runGo(compact, normalizeField({ id: 'arena-mb', width: 300, height: 300, border: false, grid: false, start: { x: 150, y: 150, heading: 0 } }), env);
      if (!run.ok || !run.out) return null;
      const s = calls.reduce((x, y) => x + y, 0);
      const { choices, answer } = buildChoices(run.out, [s, 4 * calls[0], 4 * s + 4 * a, 2 * s], rand);
      return { id: 'myblock:' + calls.join(','), kind: 'go-output', prompt: PRINTS, choices, answer, view: { type: 'go', state: run.state }, sim: { field: run.field },
        explain: { vi: 'Mỗi lần gọi khối "hình vuông", robot đi 4 cạnh và cộng 4 × cạnh vào quãng đường.', en: 'Each call of "hình vuông" drives 4 sides and adds 4 × side to the distance.' } };
    },
  },
];

const CH4 = [
  {
    id: 'countmarks', minDiff: 1,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4), steps = diff === 1 ? 4 : 5, color = pick(rand, ['red', 'blue']);
      const rows = shuffle(rand, [1, 2, 3, 4, 5].slice(0, steps));
      const nMark = int(rand, 1, 3), nOther = diff === 1 ? 0 : int(rand, 1, 2);
      const zones = [...rows.slice(0, nMark).map((r) => zoneAt(c0, r, color)), ...rows.slice(nMark, nMark + nOther).map((r) => zoneAt(c0, r, color === 'red' ? 'blue' : 'red'))];
      const compact = [['set', 'đếm', 0], ['rb_repeat', steps, [fwd(1), ['rb_if', ['go_eye_detects', color], [['change', 'đếm', 1]]]]], ['go_print', ['get', 'đếm']]];
      const run = runGo(compact, gridField(c0, zones), env);
      if (!run.ok || !run.out) return null;
      const { choices, answer } = buildChoices(run.out, [nMark + nOther, nMark + 1, nMark - 1 >= 0 ? nMark - 1 : nMark + 2, steps], rand);
      return { id: 'countmarks:' + JSON.stringify(zones.map((z) => z.y + z.color)) + c0, kind: 'go-output', prompt: PRINTS, choices, answer,
        view: { type: 'grid', cols: COLS, rows: COLS, cell: CELL, start: { c: c0, r: 0, heading: 0 }, marks: [], zones: zones.map((z) => ({ c: z.x / CELL, r: z.y / CELL, color: z.color })), blocks: run.state }, sim: { field: run.field },
        explain: { vi: `Chỉ đếm khi mắt thấy màu ${COLOR_NAME[color].vi}; vạch màu khác bị bỏ qua.`, en: `It only counts when the eye sees ${COLOR_NAME[color].en}; other colours are skipped.` } };
    },
  },
  {
    id: 'turnatmark', minDiff: 1,
    make(rand, diff, env) {
      const c0 = int(rand, 1, 4), r1 = int(rand, 1, 3), dir = pick(rand, ['right', 'left']), steps = r1 + int(rand, 1, 2);
      const zones = [zoneAt(c0, r1, 'blue')];
      const body = [fwd(1), ['rb_if', ['go_eye_detects', 'blue'], [turn(dir)]]];
      const compact = [['rb_repeat', steps, body]];
      const run = runGo(compact, gridField(c0, zones), env);
      if (!run.ok) return null;
      const s = dir === 'right' ? 1 : -1, after = steps - r1;
      const wrongs = [{ c: c0 - s * after, r: r1 }, { c: c0, r: steps }, { c: c0 + s * (after + 1), r: r1 }, { c: c0 + s * after, r: r1 + 1 }];
      return gridQuestion('turnatmark:' + JSON.stringify(compact) + r1 + c0, compact, run, wrongs, rand, c0,
        { vi: `Tới vạch xanh dương thì rẽ ${dir === 'right' ? 'phải' : 'trái'}, các bước còn lại đi theo hướng mới.`, en: `At the blue mark it turns ${dir}, the remaining steps follow the new direction.` }, zones);
    },
  },
  {
    id: 'colorstop', minDiff: 1,
    make(rand, diff, env) { return CH2[2].make(rand, Math.max(2, diff), env); },
  },
];

export const GO_TEMPLATES = { 1: CH1, 2: CH2, 3: CH3, 4: CH4 };

export function makeGoQuestion(chapter, rand, diff = 1, env = {}) {
  if (!env || typeof env.goPython !== 'function') throw new Error('câu hỏi Robotics cần env.goPython');
  const d = Math.max(1, Math.min(3, diff | 0));
  const pool = (GO_TEMPLATES[chapter] || []).filter((t) => t.minDiff <= d);
  for (let attempt = 0; attempt < 10; attempt++) {
    const tpl = pool[Math.floor(rand() * pool.length)];
    const q = tpl.make(rand, d, env);
    if (!q) continue;
    if (!q.id.startsWith(tpl.id + ':')) q.id = tpl.id + ':' + q.id;
    q.time = 15 + 6 * (d - 1);
    return q;
  }
  // dự phòng: câu đi thẳng đơn giản (luôn chạy được)
  return CH1[0].make(() => 0.5, 1, env);
}
