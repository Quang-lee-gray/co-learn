// Kiểm thử game vượt ải "Đấu trường Code" (bản 2.21.0-beta.22): luật trận đấu (tháp, năng lượng, thả quân, đánh, thắng / thua,
// sao), máy địch + cân bằng ải 1, câu hỏi Python chương 1 tự sinh (đáp án lấy từ chạy thật). Chạy: node tests/arena.test.mjs
import { test, eq, ok, near, run } from './lib/assert.mjs';
import {
  UNITS, TOWERS, TOWER_POS, DECK1,
} from '../src/arena/units.js';
import {
  createBattle, stepBattle, deploy, addEnergy, endState, starsFor, drainEvents, advanceClock,
} from '../src/arena/battle.js';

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

run('Game vượt ải: trận đấu, câu hỏi');
