// Đấu trường Code (bản 2.21.0-beta.23): câu hỏi nhanh Scratch (Level 2) chương 21–23.
// Dự án viết bằng dạng gọn của bài học → expandProject (khối Scratch để hiện) → StageRuntime chạy ngầm (cờ xanh + các phím bấm).
// ĐÁP ÁN ĐÚNG luôn lấy từ chạy thật: vị trí / hướng cuối, câu nói, giá trị biến, số nét bút.
import { expandProject } from '../../studio/compact.js';
import { StageRuntime } from '../../studio/runtime.js';
import { int, pick, shuffle, buildChoices } from './common.js';
import { shapeName } from './python.js';

const ASK = {
  x: { vi: 'Cuối cùng, x của {s} bằng bao nhiêu?', en: 'In the end, what is the x of {s}?' },
  y: { vi: 'Cuối cùng, y của {s} bằng bao nhiêu?', en: 'In the end, what is the y of {s}?' },
  dir: { vi: 'Cuối cùng, {s} quay về hướng bao nhiêu độ?', en: 'In the end, which direction (degrees) does {s} point?' },
  lastsay: { vi: 'Câu cuối cùng {s} nói là gì?', en: 'What is the last thing {s} says?' },
  saycount: { vi: '{s} nói tất cả bao nhiêu câu?', en: 'How many times does {s} speak in total?' },
  shape: { vi: 'Bút của {s} vẽ ra hình gì?', en: "What shape does {s}'s pen draw?" },
  lastsayer: { vi: 'Ai là người nói câu cuối cùng?', en: 'Who speaks last?' },
  var: { vi: 'Cuối cùng, biến "{v}" bằng bao nhiêu?', en: 'In the end, what is the variable "{v}"?' },
};
const KEY_GLYPH = { 'right arrow': '→', 'left arrow': '←', 'up arrow': '↑', 'down arrow': '↓', space: '␣' };
const fill = (t, o) => t.replace('{s}', o.s || '').replace('{v}', o.v || '');
const ask = (kind, o, pre) => ({ vi: (pre ? pre.vi + ' ' : '') + fill(ASK[kind].vi, o), en: (pre ? pre.en + ' ' : '') + fill(ASK[kind].en, o) });

// chạy dự án: cờ xanh, rồi lần lượt bấm các phím (mỗi phím: nhấn 1 khung, thả, chờ 5 khung), tới khi dừng
export function runStageQuestion(project, keys = []) {
  const rt = new StageRuntime(project, { seed: 1 });
  rt.start();
  for (const k of keys) { rt.keyDown(k); rt.step(); rt.keyUp(k); for (let i = 0; i < 5; i++) rt.step(); }
  while (rt.running && rt.frame < 1800) rt.step();
  return rt;
}

// đọc kết quả từ lần chạy: read = 'x' | 'y' | 'dir' | 'lastsay' | 'saycount' | 'shape' | 'lastsayer' | 'var:<tên>'
export function readStage(rt, read, sprite) {
  const sp = rt.sprites.find((s) => s.name === sprite && !s.isClone);
  const says = rt.rec.says.filter((s) => s.kind === 'say' && s.text !== '');
  if (read === 'x') return String(Math.round(sp.x));
  if (read === 'y') return String(Math.round(sp.y));
  if (read === 'dir') return String(Math.round(sp.dir));
  if (read === 'lastsay') { const m = says.filter((s) => s.sprite === sprite); return m.length ? String(m[m.length - 1].text) : ''; }
  if (read === 'saycount') return String(says.filter((s) => s.sprite === sprite).length);
  if (read === 'lastsayer') return says.length ? says[says.length - 1].sprite : '';
  if (read === 'shape') return shapeName(rt.penLines.filter((l) => !l.stamp && Math.hypot(l.x2 - l.x1, l.y2 - l.y1) > 0.5).length);
  if (read.startsWith('var:')) return String(rt.vars.get(read.slice(4)));
  return '';
}

const SAY_T = 0.2;
const nam = (scripts, extra = {}) => ({ name: 'Nam', lib: 'kidNam', x: 0, y: 0, dir: 90, scripts, ...extra });

const CH21 = [
  {
    id: 'move', minDiff: 1,
    make(rand, diff) {
      const x0 = pick(rand, [-60, -40, 0, 20]), n = int(rand, 2, diff === 1 ? 3 : 4), k = pick(rand, [10, 15, 20]);
      const body = [['move', k]];
      let wrong = [x0 + k * (n - 1), x0 + k * (n + 1), x0 - k * n, k * n];
      if (diff >= 2) {
        const m = pick(rand, [10, 20, 30]);
        body.push(['turn_right', 180], ['move', m], ['turn_right', 180]);
        wrong = [x0 + (k + m) * n, x0 + k * n, x0 - (k - m) * n, x0 + (k - m) * (n - 1)];
      }
      const project = expandProject({ backdrop: 'blank', sprites: [nam([{ hat: 'flag', do: [['set_x', x0], ['repeat', n, body]] }])] });
      return { read: 'x', s: 'Nam', project, wrong, explain: { vi: 'Hướng 90° là sang phải: "đi" cộng vào x; quay 180° thì "đi" trừ khỏi x.', en: 'Direction 90° is right: "move" adds to x; after a 180° turn "move" takes away from x.' } };
    },
  },
  {
    id: 'dir', minDiff: 1,
    make(rand, diff) {
      const steps = [];
      const n = diff === 1 ? 2 : diff === 2 ? 3 : 4;
      for (let i = 0; i < n; i++) steps.push([pick(rand, ['turn_right', 'turn_left']), pick(rand, diff === 1 ? [90] : [15, 30, 45, 90])]);
      const norm = (d) => { let v = ((d % 360) + 360) % 360; if (v > 180) v -= 360; return v; };
      const sum = (flip) => steps.reduce((d, [k, a]) => d + ((k === 'turn_right') !== flip ? a : -a), 90);
      const project = expandProject({ backdrop: 'blank', sprites: [nam([{ hat: 'flag', do: [['point_dir', 90], ...steps] }])] });
      return { read: 'dir', s: 'Nam', project, wrong: [norm(sum(true)), norm(sum(false) + 90), norm(sum(false) - steps[0][1] * (steps[0][0] === 'turn_right' ? 1 : -1)), norm(sum(false) + 180)],
        explain: { vi: 'Quay phải làm số độ tăng, quay trái làm giảm; bắt đầu từ 90°.', en: 'Turning right adds degrees, turning left takes them away; it starts at 90°.' } };
    },
  },
  {
    id: 'say', minDiff: 1,
    make(rand, diff) {
      const W = ['Xin chào', 'Tạm biệt', 'Hay quá', 'Đi thôi', 'Chạy nào', 'Vui ghê'];
      const w = shuffle(rand, W);
      if (diff === 1) {
        const project = expandProject({ backdrop: 'blank', sprites: [nam([{ hat: 'flag', do: [['say_secs', w[0], SAY_T], ['say_secs', w[1], SAY_T], ['say_secs', w[2], SAY_T]] }])] });
        return { read: 'lastsay', s: 'Nam', project, wrong: [w[0], w[1], w[3]], explain: { vi: 'Các khối chạy từ trên xuống, câu ở khối cuối được nói sau cùng.', en: 'Blocks run top to bottom, so the bottom one is said last.' } };
      }
      const n = int(rand, 2, diff === 2 ? 3 : 4), inner = diff === 3 ? 2 : 1;
      const body = [['say_secs', w[0], SAY_T]];
      if (inner === 2) body.push(['say_secs', w[1], SAY_T]);
      const project = expandProject({ backdrop: 'blank', sprites: [nam([{ hat: 'flag', do: [['repeat', n, body], ['say_secs', w[2], SAY_T]] }])] });
      const t = n * inner + 1;
      return { read: 'saycount', s: 'Nam', project, wrong: [n * inner, n + inner, t + inner], explain: { vi: `Trong "lặp lại ${n}" có ${inner} câu, cộng thêm 1 câu sau vòng lặp.`, en: `"repeat ${n}" holds ${inner} line(s), plus one more after the loop.` } };
    },
  },
  {
    id: 'penshape', minDiff: 1,
    make(rand, diff) {
      const n = pick(rand, diff === 1 ? [3, 4] : diff === 2 ? [3, 4, 5, 6] : [5, 6, 8]);
      const project = expandProject({ backdrop: 'blank', sprites: [nam([{ hat: 'flag', do: [['pen_down'], ['repeat', n, [['move', 50], ['turn_right', 360 / n]]], ['pen_up']] }])] });
      return { read: 'shape', s: 'Nam', project, wrong: [shapeName(n + 1), shapeName(n - 1 >= 3 ? n - 1 : n + 2), shapeName(n === 4 ? 6 : 4), shapeName(n + 2)],
        explain: { vi: `Lặp ${n} lần, mỗi lần vẽ một nét rồi quay ${360 / n}°: ${n} cạnh.`, en: `${n} loops, each draws one line and turns ${360 / n}°: ${n} sides.` } };
    },
  },
];

const CH22 = [
  {
    id: 'keys', minDiff: 1,
    make(rand, diff) {
      const k = pick(rand, [10, 20, 30]), x0 = pick(rand, [-40, 0, 40]);
      const pool = diff === 1 ? ['right arrow', 'left arrow'] : ['right arrow', 'left arrow', 'space'];
      const keys = Array.from({ length: diff === 1 ? 3 : diff === 2 ? 4 : 5 }, () => pick(rand, pool));
      const scripts = [{ hat: 'flag', do: [['set_x', x0]] }, { hat: 'key', key: 'right arrow', do: [['change_x', k]] }, { hat: 'key', key: 'left arrow', do: [['change_x', -k]] }];
      if (diff >= 2) scripts.push({ hat: 'key', key: 'space', do: [['set_x', 0]] });
      const project = expandProject({ backdrop: 'blank', sprites: [nam(scripts)] });
      const r = keys.filter((x) => x === 'right arrow').length, l = keys.filter((x) => x === 'left arrow').length;
      const seq = keys.map((x) => KEY_GLYPH[x]).join(' ');
      return { read: 'x', s: 'Nam', project, keys, pre: { vi: `Bấm cờ xanh, rồi bấm lần lượt: ${seq}.`, en: `Click the green flag, then press: ${seq}.` },
        wrong: [x0 + k * (r + l), x0 + k * (l - r), x0 + k * (r - l) + k, k * (r - l)],
        explain: { vi: `Mỗi → cộng ${k} vào x, mỗi ← trừ ${k}${diff >= 2 ? ', phím cách đặt x về 0' : ''}.`, en: `Each → adds ${k} to x, each ← takes ${k} away${diff >= 2 ? ', space sets x back to 0' : ''}.` } };
    },
  },
  {
    id: 'spin', minDiff: 1,
    make(rand, diff) {
      const d = pick(rand, diff === 1 ? [90] : [30, 45, 60, 90]), n = int(rand, 1, diff === 1 ? 3 : 5);
      const keys = Array.from({ length: n }, () => 'space');
      const project = expandProject({ backdrop: 'blank', sprites: [nam([{ hat: 'flag', do: [['point_dir', 90]] }, { hat: 'key', key: 'space', do: [['turn_right', d]] }])] });
      const norm = (v) => { v = ((v % 360) + 360) % 360; return v > 180 ? v - 360 : v; };
      return { read: 'dir', s: 'Nam', project, keys, pre: { vi: `Bấm cờ xanh, rồi bấm phím cách ${n} lần.`, en: `Click the green flag, then press space ${n} times.` },
        wrong: [norm(90 + d * (n - 1)), norm(90 + d * (n + 1)), norm(90 - d * n), norm(d * n)],
        explain: { vi: `Mỗi lần bấm phím cách, Nam quay phải ${d}°, bắt đầu từ 90°.`, en: `Each space press turns Nam right ${d}°, starting from 90°.` } };
    },
  },
  {
    id: 'broadcast', minDiff: 1,
    make(rand, diff) {
      const m1 = pick(rand, ['đi', 'chạy', 'nhảy']);
      const sprites = [nam([{ hat: 'flag', do: [['say_secs', 'Chào', SAY_T], ['broadcast_wait', m1], ['say_secs', 'Xong', SAY_T]] }]),
        { name: 'Cún', lib: 'puppy', x: 80, y: 0, scripts: [{ hat: 'receive', msg: m1, do: [['wait', 2 * SAY_T], ['say_secs', 'Gâu', SAY_T]] }] }];
      let read = 'lastsayer';
      if (diff >= 2) {
        // broadcast (không chờ): Nam nói ngay, Cún nói sau → ai nói cuối phụ thuộc chờ / không chờ
        sprites[0].scripts[0].do[1] = [pick(rand, ['broadcast', 'broadcast_wait']), m1];
        if (diff === 3) {
          sprites[1].scripts[0].do.push(['broadcast', 'mèo']);
          sprites.push({ name: 'Mèo', lib: 'cat', x: -80, y: 0, scripts: [{ hat: 'receive', msg: 'mèo', do: [['wait', SAY_T], ['say_secs', 'Meo', SAY_T]] }] });
        }
      }
      const project = expandProject({ backdrop: 'blank', sprites });
      const names = sprites.map((s) => s.name);
      return { read, s: 'Nam', project, scripts: names, wrong: [...names, 'Không ai', 'Cả hai cùng lúc'],
        explain: { vi: '"phát tin và chờ" đợi các bạn nhận tin làm xong mới chạy tiếp; "phát tin" thì chạy tiếp ngay.', en: '"broadcast and wait" waits for the receivers to finish; "broadcast" carries on at once.' } };
    },
  },
];

const CH23 = [
  {
    id: 'score', minDiff: 1,
    make(rand, diff) {
      const a = int(rand, 0, 5), k = int(rand, 2, 5), n = int(rand, 3, diff === 1 ? 4 : 6);
      let body = [['change_var', 'điểm', k]], wrong = [a + k * (n - 1), k * n, a + k * (n + 1), a + k];
      if (diff >= 2) {
        body = [['change_var', 'lượt', 1], ['if', ['eq', ['mod', ['var', 'lượt'], 2], 0], [['change_var', 'điểm', k]]]];
        const c = Math.floor(n / 2);
        wrong = [a + k * n, a + k * (c + 1), a + k * Math.max(0, c - 1), a + c];
      }
      const project = expandProject({ backdrop: 'blank', variables: ['điểm', 'lượt'], sprites: [nam([{ hat: 'flag', do: [['set_var', 'điểm', a], ['set_var', 'lượt', 0], ['repeat', n, body]] }])] });
      return { read: 'var:điểm', v: 'điểm', s: 'Nam', project, wrong,
        explain: diff >= 2 ? { vi: 'Chỉ cộng điểm ở lượt chẵn (lượt chia 2 dư 0).', en: 'Points are added only on even turns (turn mod 2 = 0).' } : { vi: `Bắt đầu ${a}, mỗi vòng cộng ${k}.`, en: `Starts at ${a}, adds ${k} each loop.` } };
    },
  },
  {
    id: 'countdown', minDiff: 1,
    make(rand, diff) {
      const t0 = int(rand, 4, diff === 1 ? 6 : 12), k = diff === 1 ? 1 : int(rand, 2, 3);
      const project = expandProject({ backdrop: 'blank', variables: ['thời gian', 'lần'], sprites: [nam([{ hat: 'flag', do: [['set_var', 'thời gian', t0], ['set_var', 'lần', 0], ['repeat_until', ['lt', ['var', 'thời gian'], 1], [['change_var', 'thời gian', -k], ['change_var', 'lần', 1]]]] }])] });
      const c = Math.ceil(t0 / k);
      return { read: 'var:lần', v: 'lần', s: 'Nam', project, wrong: [c + 1, c - 1, t0, Math.floor(t0 / k) === c ? c + 2 : Math.floor(t0 / k)],
        explain: { vi: `Mỗi vòng thời gian giảm ${k}; vòng lặp dừng khi thời gian nhỏ hơn 1.`, en: `Time drops by ${k} each loop; it stops once time is below 1.` } };
    },
  },
  {
    id: 'result', minDiff: 1,
    make(rand, diff) {
      const goal = pick(rand, [10, 12, 15]), k = int(rand, 2, 4), n = int(rand, 2, 6);
      const tail = diff === 1
        ? [['if_else', ['gt', ['var', 'điểm'], goal - 1], [['say_secs', 'Thắng', SAY_T]], [['say_secs', 'Thua', SAY_T]]]]
        : [['if_else', ['gt', ['var', 'điểm'], goal], [['say_secs', 'Thắng', SAY_T]], [['if_else', ['eq', ['var', 'điểm'], goal], [['say_secs', 'Hòa', SAY_T]], [['say_secs', 'Thua', SAY_T]]]]]];
      const project = expandProject({ backdrop: 'blank', variables: ['điểm'], sprites: [nam([{ hat: 'flag', do: [['set_var', 'điểm', 0], ['repeat', n, [['change_var', 'điểm', k]]], ...tail] }])] });
      return { read: 'lastsay', s: 'Nam', project, wrong: ['Thắng', 'Thua', 'Hòa', 'Không nói gì'],
        explain: { vi: `Điểm cuối là ${n} × ${k} = ${n * k}, so với ${goal}.`, en: `The final score is ${n} × ${k} = ${n * k}, compared with ${goal}.` } };
    },
  },
];

export const SC_TEMPLATES = { 21: CH21, 22: CH22, 23: CH23 };

export function makeScratchQuestion(chapter, rand, diff = 1) {
  const d = Math.max(1, Math.min(3, diff | 0));
  const pool = (SC_TEMPLATES[chapter] || []).filter((t) => t.minDiff <= d);
  for (let attempt = 0; attempt < 10; attempt++) {
    const tpl = pool[Math.floor(rand() * pool.length)];
    const m = tpl.make(rand, d);
    if (!m) continue;
    const rt = runStageQuestion(m.project, m.keys || []);
    if (rt.running || rt.errors.length) continue;
    const truth = readStage(rt, m.read, m.s);
    const tk = typeof truth === 'string' ? truth : truth.vi;
    if (!tk || tk === 'undefined') continue;
    const { choices, answer } = buildChoices(truth, m.wrong, rand);
    const kind = m.read === 'shape' ? 'sc-shape' : m.read.startsWith('var:') ? 'sc-var' : m.read === 'x' || m.read === 'y' || m.read === 'dir' ? 'sc-pos' : 'sc-say';
    const order = m.scripts || [m.s];
    const scripts = order.map((name) => { const sp = m.project.sprites.find((s) => s.name === name); return { sprite: name, lib: sp.lib, state: sp.blocks, variables: m.project.variables || [] }; });
    return {
      id: `${tpl.id}:${JSON.stringify(scripts.map((s) => s.state))}|${(m.keys || []).join(',')}`,
      kind, prompt: ask(m.read.startsWith('var:') ? 'var' : m.read, { s: m.s, v: m.v }, m.pre),
      view: { type: 'scratch', scripts, sprite: m.s },
      sim: { project: m.project, keys: m.keys || [], read: m.read, sprite: m.s },
      choices, answer, explain: m.explain, time: 15 + 6 * (d - 1),
    };
  }
  throw new Error('không sinh được câu hỏi Scratch chương ' + chapter);
}
