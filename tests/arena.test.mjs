// Kiểm thử game vượt ải "Đấu trường Code" (bản 2.21.0-beta.22): luật trận đấu (tháp, năng lượng, thả quân, đánh, thắng / thua,
// sao), máy địch + cân bằng ải 1, câu hỏi Python chương 1 tự sinh (đáp án lấy từ chạy thật). Chạy: node tests/arena.test.mjs
import { test, eq, ok, near, run } from './lib/assert.mjs';
import {
  UNITS, TOWERS, TOWER_POS, DECK1, PLAYER_UNIT_IDS,
} from '../src/arena/units.js';
import {
  createBattle, stepBattle, deploy, addEnergy, endState, starsFor, drainEvents, advanceClock,
} from '../src/arena/battle.js';
import { enemyPlan } from '../src/arena/enemy.js';
import { mulberry32 } from '../src/engine/generators.js';
import { PY1_TEMPLATES, makePy1Question } from '../src/arena/questions/python1.js';
import { createQuiz, diffForStage } from '../src/arena/quiz.js';
import { runOnce, normalizeOutput } from '../src/pylab/grade.js';

const steps = (b, sec) => { for (let i = 0; i < Math.round(sec / 0.1); i++) stepBattle(b, 0.1); };
const quiet = (seed = 1) => createBattle({ seed, enemy: false });

test('trận mới: 3:00, mỗi bên 2 tháp canh + 1 lâu đài, năng lượng 5, trên tay 4 thẻ + thẻ tiếp', () => {
  const b = quiet();
  eq(b.duration, 180);
  eq(b.towers.length, 6);
  eq(b.towers.filter((t) => t.side === 0).map((t) => t.key).sort(), ['castle', 'left', 'right']);
  eq(b.energy, [5, 5]);
  eq(b.hand, DECK1.slice(0, 4));
  eq(b.next, DECK1[4]);
  const castle = b.towers.find((t) => t.side === 1 && t.key === 'castle');
  eq(castle.hp, TOWERS.castle.hp);
  near(castle.y, 32 - TOWER_POS.find((p) => p.key === 'castle').y);
});

test('tự hồi +1 mỗi 6 s, phút cuối +1 mỗi 3 s, không quá 10', () => {
  const b = quiet();
  steps(b, 6);
  near(b.energy[0], 6, 1e-6);
  b.time = 120;
  const e = b.energy[0];
  steps(b, 3);
  near(b.energy[0], e + 1, 1e-6);
  addEnergy(b, 0, 99);
  eq(b.energy[0], 10);
});

test('thả quân: trừ năng lượng, thẻ dùng rồi đổi bằng thẻ tiếp, thẻ cũ xuống cuối hàng chờ', () => {
  const b = quiet();
  const k = b.hand[0], nx = b.next;
  const r = deploy(b, 0, 0, 9, 5);
  ok(r.ok, JSON.stringify(r));
  near(b.energy[0], 5 - UNITS[k].cost);
  eq(b.hand[0], nx);
  // thẻ vừa dùng quay lại sau khi đi hết hàng chờ (6 thẻ: 4 trên tay + thẻ tiếp + 1 chờ)
  addEnergy(b, 0, 10);
  deploy(b, 0, 0, 9, 5);
  eq(b.next, k);
});

test('không đủ năng lượng / ngoài nửa sân của mình / trận đã xong thì không thả, năng lượng không bao giờ âm', () => {
  const b = quiet();
  b.energy[0] = 1;
  eq(deploy(b, 0, 0, 9, 5), { ok: false, reason: 'energy' });
  addEnergy(b, 0, 10);
  eq(deploy(b, 0, 0, 9, 20), { ok: false, reason: 'zone' });
  eq(deploy(b, 0, 0, -1, 5), { ok: false, reason: 'zone' });
  const c = quiet();
  let okN = 0;
  for (let i = 0; i < 5; i++) if (deploy(c, 0, 0, 9, 5).ok) okN++;
  eq(okN, 1);
  ok(c.energy[0] >= 0);
  const d = quiet();
  d.towers.find((t) => t.side === 1 && t.key === 'castle').hp = 0;
  steps(d, 0.1);
  eq(deploy(d, 0, 0, 9, 5), { ok: false, reason: 'over' });
});

test('Bầy Pixel ra 6 con, Cung thủ ra 2', () => {
  const b = quiet();
  addEnergy(b, 0, 10);
  b.hand = ['pixels', 'archer', 'knight', 'mage'];
  deploy(b, 0, 0, 9, 5);
  deploy(b, 0, 1, 9, 5);
  eq(b.units.filter((u) => u.kind === 'pixels').length, 6);
  eq(b.units.filter((u) => u.kind === 'archer').length, 2);
});

test('quân qua sông bằng cầu gần nhất rồi đánh tháp cùng làn', () => {
  const b = quiet();
  b.hand = ['knight', 'archer', 'pixels', 'mage'];
  deploy(b, 0, 0, 3.5, 10);
  const u = b.units[0];
  let hitLeft = false, badCross = false;
  for (let i = 0; i < 400; i++) {
    stepBattle(b, 0.1);
    if (u.y > 15.5 && u.y < 16.5 && (u.x < 2.5 || u.x > 4.5)) badCross = true;
    for (const e of drainEvents(b)) if (e.t === 'hit' && e.target === 'tower' && e.key === 'left' && e.side === 1) hitLeft = true;
  }
  ok(hitLeft, 'không đánh tháp trái của địch');
  ok(!badCross, 'qua sông ngoài cầu');
  // thả ở giữa (x = 9): đi cầu gần hơn, không lội sông
  const c = quiet();
  c.hand = ['knight', 'archer', 'pixels', 'mage'];
  deploy(c, 0, 0, 11, 10);
  const v = c.units[0];
  for (let i = 0; i < 300; i++) {
    stepBattle(c, 0.1);
    if (v.y > 15.5 && v.y < 16.5) ok(v.x >= 13.5 && v.x <= 15.5, `qua sông ở x=${v.x}`);
  }
});

test('Robot Khiên và Xe Lệnh chỉ nhắm tháp, bỏ qua quân', () => {
  for (const kind of ['shield', 'cart']) {
    const b = quiet();
    addEnergy(b, 0, 10);
    b.hand = [kind, 'archer', 'pixels', 'mage'];
    deploy(b, 0, 0, 14.5, 12);
    // một quân địch đứng sát đường đi
    b.energy[1] = 10;
    b.enemy.hand = ['knight', 'archer', 'pixels', 'mage'];
    deploy(b, 1, 0, 14.5, 19);
    const enemyUid = b.units.find((u) => u.side === 1).uid;
    let hitUnit = false, hitTower = false;
    for (let i = 0; i < 500; i++) {
      stepBattle(b, 0.1);
      for (const e of drainEvents(b)) {
        if (e.t !== 'hit' || e.side !== 1 || e.by !== kind) continue;
        if (e.target === 'unit' && e.uid === enemyUid) hitUnit = true;
        if (e.target === 'tower') hitTower = true;
      }
    }
    ok(!hitUnit, kind + ' đánh quân');
    ok(hitTower, kind + ' không đánh tháp');
  }
});

test('phá lâu đài là thắng ngay; hết giờ thì so vương miện (tháp canh 1, lâu đài 3); bằng nhau là hoà', () => {
  const b = quiet();
  eq(endState(b), null);
  b.towers.find((t) => t.side === 1 && t.key === 'castle').hp = 0;
  stepBattle(b, 0.1);
  const e = endState(b);
  eq(e.result, 'win');
  eq(e.crowns, [3, 0]);
  const c = quiet();
  c.towers.find((t) => t.side === 0 && t.key === 'left').hp = 0;
  c.time = 179.95;
  stepBattle(c, 0.1);
  eq(endState(c).result, 'lose');
  eq(endState(c).crowns, [0, 1]);
  const d = quiet();
  d.time = 179.95;
  stepBattle(d, 0.1);
  eq(endState(d).result, 'draw');
  eq(endState(d).stars, 0);
});

test('sao: ★1 thắng, ★2 ≥ 70% đúng, ★3 ≥ 85% đúng và không mất tháp; thua là 0; chưa hỏi câu nào thì tính 0%', () => {
  eq(starsFor({ win: true, asked: 10, correct: 7, towersLost: 1 }), 2);
  eq(starsFor({ win: true, asked: 10, correct: 6, towersLost: 0 }), 1);
  eq(starsFor({ win: true, asked: 10, correct: 9, towersLost: 0 }), 3);
  eq(starsFor({ win: true, asked: 10, correct: 9, towersLost: 1 }), 2);
  eq(starsFor({ win: false, asked: 10, correct: 10, towersLost: 0 }), 0);
  eq(starsFor({ win: true, asked: 0, correct: 0, towersLost: 0 }), 1);
});

test('cùng hạt giống thì trận giống hệt', () => {
  const play = () => {
    const b = createBattle({ seed: 42 });
    for (let i = 0; i < 900; i++) {
      if (i % 50 === 0) { addEnergy(b, 0, 3); deploy(b, 0, 0, i % 100 ? 3.5 : 14.5, 10); }
      stepBattle(b, 0.1);
    }
    return JSON.stringify({ u: b.units, t: b.towers, e: b.energy });
  };
  eq(play(), play());
});

test('đồng hồ: tab ẩn 60 s quay lại không chạy bù quá 3 bước', () => {
  ok(advanceClock(0, 60).steps <= 3);
  const r = advanceClock(0.05, 0.07);
  eq(r.steps, 1);
  near(r.acc, 0.02, 1e-9);
  eq(advanceClock(0, -5).steps, 0);
});

// người chơi giả: cứ 8 giây trả lời một câu (đúng với xác suất rate), có tiền là thả thẻ rẻ nhất, xen kẽ hai làn
function botPlay(stage, rate, seed) {
  const b = createBattle({ seed, stage });
  const r = mulberry32(seed * 7 + 3);
  let streak = 0, lane = 0;
  for (let i = 0; !b.over && i < 4000; i++) {
    if (i % 80 === 40) {
      b.stats.asked++;
      if (r() < rate) { streak++; b.stats.correct++; addEnergy(b, 0, streak >= 3 ? 5 : streak === 2 ? 4 : 3); } else streak = 0;
    }
    let best = -1;
    b.hand.forEach((k, j) => { if (best < 0 || UNITS[k].cost < UNITS[b.hand[best]].cost) best = j; });
    if (b.energy[0] >= UNITS[b.hand[best]].cost) { deploy(b, 0, best, lane ? 14.5 : 3.5, 12); lane = 1 - lane; }
    stepBattle(b, 0.1);
  }
  return endState(b);
}

test('ải 1: máy địch thả quân đầu tiên sau firstAt giây và không thả khi thiếu năng lượng', () => {
  const plan = enemyPlan(1);
  ok(plan.firstAt > 0);
  const b = createBattle({ seed: 5, stage: 1 });
  let first = null, minE = 10;
  for (let i = 0; i < 600; i++) {
    stepBattle(b, 0.1);
    minE = Math.min(minE, b.energy[1]);
    for (const e of drainEvents(b)) if (e.t === 'spawn' && e.side === 1 && first === null) first = b.time;
  }
  ok(first !== null, 'địch không thả quân nào trong 60 s');
  ok(first >= plan.firstAt - 1e-6, 'thả sớm hơn firstAt: ' + first);
  ok(minE >= 0, 'năng lượng địch âm');
  // hết tiền: không thả
  const c = createBattle({ seed: 5, stage: 1 });
  c.enemy.regen = 1e-9;
  c.energy[1] = 0;
  let n = 0;
  for (let i = 0; i < 300; i++) { stepBattle(c, 0.1); for (const e of drainEvents(c)) if (e.t === 'spawn' && e.side === 1) n++; }
  eq(n, 0);
});

test('máy địch phòng thủ: quân em sang nửa sân địch thì địch thả quân gần đó (trong defendRange ô)', () => {
  const plan = enemyPlan(1);
  const b = createBattle({ seed: 9, stage: 1 });
  b.hand = ['knight', 'archer', 'pixels', 'mage'];
  deploy(b, 0, 0, 14.5, 14);
  b.enemy.think = 999; // chưa cho địch tấn công
  let near_ = false;
  for (let i = 0; i < 300 && !near_; i++) {
    const u = b.units.find((x) => x.side === 0);
    if (u && u.y > 16.5 && b.enemy.think > 50) { b.enemy.think = 0; b.energy[1] = 10; }
    stepBattle(b, 0.1);
    for (const e of drainEvents(b)) {
      if (e.t === 'spawn' && e.side === 1 && u) near_ = near_ || Math.hypot(e.x - u.x, e.y - u.y) <= plan.defendRange;
    }
  }
  ok(near_, 'địch không phòng thủ');
});

test('cân bằng ải 1: người chơi đúng 60% câu thắng ≥ 8/10 hạt giống; đúng 20% thắng ≤ 3/10', () => {
  let w60 = 0, w20 = 0;
  for (let s = 1; s <= 10; s++) {
    if (botPlay(1, 0.6, s).result === 'win') w60++;
    if (botPlay(1, 0.2, s).result === 'win') w20++;
  }
  ok(w60 >= 8, 'đúng 60% mà chỉ thắng ' + w60 + '/10');
  ok(w20 <= 3, 'đúng 20% mà vẫn thắng ' + w20 + '/10');
});

test('ải càng cao địch càng mạnh: enemyPlan(10) hồi nhanh và nghĩ nhanh hơn enemyPlan(1)', () => {
  ok(enemyPlan(10).regen > enemyPlan(1).regen);
  ok(enemyPlan(10).think < enemyPlan(1).think);
});

test('câu Python chương 1: đáp án đúng chính là kết quả chạy thật (300 hạt giống × 3 độ khó)', () => {
  for (const diff of [1, 2, 3]) {
    for (let seed = 1; seed <= 300; seed++) {
      const q = makePy1Question(mulberry32(seed * 31 + diff), diff);
      const r = runOnce(q.code);
      ok(!r.error && !r.timedOut, 'code lỗi: ' + q.code + ' → ' + (r.error && r.error.message));
      eq(q.choices[q.answer], normalizeOutput(r.output), 'sai đáp án cho ' + q.code);
    }
  }
});

test('4 lựa chọn khác nhau, không rỗng, đáp án đúng nằm ở vị trí ngẫu nhiên (cả 4 vị trí đều xuất hiện)', () => {
  const pos = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const q = makePy1Question(mulberry32(seed), 1 + (seed % 3));
    eq(q.choices.length, 4);
    eq(new Set(q.choices).size, 4, 'trùng lựa chọn: ' + JSON.stringify(q.choices));
    ok(q.choices.every((c) => typeof c === 'string' && c.trim() !== ''), 'lựa chọn rỗng');
    ok(q.prompt.vi && q.prompt.en && q.explain.vi && q.explain.en, 'thiếu chữ vi/en');
    pos.add(q.answer);
  }
  eq([...pos].sort(), [0, 1, 2, 3]);
});

test('mỗi mẫu đều được dùng; độ khó 1 không có // và %', () => {
  const used = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const diff = 1 + (seed % 3);
    const q = makePy1Question(mulberry32(seed * 13), diff);
    used.add(q.id.split(':')[0]);
    if (diff === 1) ok(!/\/\/|%/.test(q.code), 'độ khó 1 có // hoặc %: ' + q.code);
  }
  eq([...used].sort(), PY1_TEMPLATES.map((t) => t.id).sort());
});

test('thời gian câu 10–30 s, tăng theo độ khó', () => {
  const t = [1, 2, 3].map((d) => makePy1Question(mulberry32(7), d).time);
  ok(t.every((x) => x >= 10 && x <= 30), JSON.stringify(t));
  ok(t[0] < t[1] && t[1] < t[2], JSON.stringify(t));
  eq([1, 2, 3, 4, 7, 8, 10].map(diffForStage), [1, 1, 1, 2, 2, 3, 3]);
});

test('trong một trận không lặp câu y hệt (60 câu liên tiếp, id khác nhau)', () => {
  const quiz = createQuiz({ seed: 3, diff: 2 });
  const ids = new Set();
  let now = 0;
  for (let i = 0; i < 60; i++) {
    ok(!ids.has(quiz.current.id), 'lặp câu ' + quiz.current.id);
    ids.add(quiz.current.id);
    quiz.answer(quiz.current.answer, now);
    now += 1;
    quiz.tick(now);
  }
});

test('chuỗi đúng: +3, +4, +5, +5; sai về 0 và khoá 2 s, bấm trong lúc khoá bị bỏ qua, hết khoá hiện câu mới', () => {
  const quiz = createQuiz({ seed: 11, diff: 1 });
  const gains = [];
  let now = 10;
  for (let i = 0; i < 4; i++) { gains.push(quiz.answer(quiz.current.answer, now).gain); quiz.tick(now); now += 1; }
  eq(gains, [3, 4, 5, 5]);
  eq(quiz.streak, 4);
  const q = quiz.current;
  const wrong = (q.answer + 1) % 4;
  const r = quiz.answer(wrong, now);
  eq({ correct: r.correct, gain: r.gain, streak: r.streak }, { correct: false, gain: 0, streak: 0 });
  ok(quiz.reveal && quiz.reveal.answer === q.answer && quiz.reveal.explain.vi, 'không hiện đáp án đúng');
  eq(quiz.answer(q.answer, now + 1), null, 'bấm lúc khoá vẫn được tính');
  quiz.tick(now + 1.5);
  eq(quiz.current.id, q.id, 'đổi câu trước khi hết khoá');
  quiz.tick(now + 2.01);
  ok(quiz.current.id !== q.id, 'hết khoá mà không đổi câu');
  eq(quiz.reveal, null);
  eq(quiz.asked, 5);
  eq(quiz.correct, 4);
});

test('hết giờ câu: đổi câu, không thưởng, tính vào số câu đã hỏi', () => {
  const quiz = createQuiz({ seed: 4, diff: 1 });
  quiz.answer(quiz.current.answer, 0);
  quiz.tick(0);
  eq(quiz.streak, 1);
  const q = quiz.current;
  quiz.tick(q.time + 0.5);
  ok(quiz.current.id !== q.id, 'hết giờ mà không đổi câu');
  eq(quiz.streak, 0);
  eq(quiz.asked, 2);
  eq(quiz.correct, 1);
});

// ---------- đợt 3 (bản 2.21.0-beta.24): ải trùm, cung thủ trên tháp ----------
test('ải trùm: ải 5 trùm nhỏ (Bọ Khổng lồ lúc 45 s), ải 10 trùm lớn (Bọ Khổng lồ 70 s + Vua Bọ Lỗi 140 s), ải thường không có', () => {
  eq(enemyPlan(5).kind, 'mini');
  eq(enemyPlan(10).kind, 'boss');
  eq(enemyPlan(3).kind, 'normal');
  eq(enemyPlan(5).bossWaves, [{ at: 45, unit: 'bigbug' }]);
  eq(enemyPlan(10).bossWaves.map((w) => w.unit), ['bigbug', 'kingbug']);
  eq(enemyPlan(3).bossWaves, []);
  ok(enemyPlan(5).regen > enemyPlan(4).regen * 1.06, 'ải trùm phải hồi năng lượng nhanh hơn hẳn ải liền trước');
  eq(UNITS.kingbug.name.vi, 'Vua Bọ Lỗi');
  eq(UNITS.bigbug.name.vi, 'Bọ Khổng lồ');
});

test('ải 10: quân trùm ra đúng giờ, mỗi con đúng một lần, ở nửa sân địch', () => {
  const b = createBattle({ seed: 3, stage: 10 });
  for (const t of b.towers) if (t.side === 0) { t.hp = 1e9; t.maxHp = 1e9; } // trận chưa được kết thúc trước giây 140
  const boss = [];
  for (let i = 0; i < 1450 && !b.over; i++) {
    stepBattle(b, 0.1);
    for (const e of drainEvents(b)) if (e.t === 'boss') boss.push({ unit: e.unit, t: b.time, side: e.side });
  }
  eq(boss.map((x) => x.unit), ['bigbug', 'kingbug']);
  ok(boss[0].t >= 70 && boss[0].t < 71, 'Bọ Khổng lồ ra lúc ' + boss[0].t);
  ok(boss[1].t >= 140 && boss[1].t < 141, 'Vua Bọ Lỗi ra lúc ' + boss[1].t);
  ok(boss.every((x) => x.side === 1));
});

test('quân trùm chỉ địch có: bộ bài của em không bao giờ có', () => {
  ok(!PLAYER_UNIT_IDS.includes('bigbug') && !PLAYER_UNIT_IDS.includes('kingbug'));
  ok(UNITS.bigbug.enemyOnly && UNITS.kingbug.enemyOnly);
  const b = createBattle({ seed: 1, stage: 10 });
  ok([...b.hand, b.next, ...b.queue].every((k) => PLAYER_UNIT_IDS.includes(k)));
});

test('cân bằng ải trùm: ải 10 đúng 85% thắng ≥ 7/10, đúng 60% thắng ≤ 3/10; ải 5 đúng 75% thắng ≥ 6/10', () => {
  let w85 = 0, w60 = 0, w75 = 0;
  for (let s = 1; s <= 10; s++) {
    if (botPlay(10, 0.85, s).result === 'win') w85++;
    if (botPlay(10, 0.6, s).result === 'win') w60++;
    if (botPlay(5, 0.75, s).result === 'win') w75++;
  }
  ok(w85 >= 7, 'ải 10 đúng 85% chỉ thắng ' + w85 + '/10');
  ok(w60 <= 3, 'ải 10 đúng 60% vẫn thắng ' + w60 + '/10');
  ok(w75 >= 6, 'ải 5 đúng 75% chỉ thắng ' + w75 + '/10');
});

test('tháp bắn: mỗi phát có sự kiện shot (tháp nào, bắn vào đâu) để cung thủ trên tháp quay và bắn tên', () => {
  const b = createBattle({ seed: 2, stage: 1, enemy: false });
  b.energy[1] = 10;
  b.enemy.hand = ['knight', 'knight', 'knight', 'knight'];
  ok(deploy(b, 1, 0, 3.5, 18).ok, "không thả được quân địch"); // quân địch đi xuống làn trái
  let shot = null;
  for (let i = 0; i < 600 && !shot; i++) {
    stepBattle(b, 0.1);
    for (const e of drainEvents(b)) if (e.t === 'shot' && e.side === 0) shot = e;
  }
  ok(shot, 'tháp em không bắn');
  ok(['left', 'right', 'castle'].includes(shot.key));
  ok(Number.isFinite(shot.x) && Number.isFinite(shot.y));
});

run('Game vượt ải: trận đấu, câu hỏi');
