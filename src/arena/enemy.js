// Đấu trường Code (bản 2.21.0-beta.22): máy địch (lũ Bọ Lỗi). Không trả lời câu hỏi — chỉ tự hồi năng lượng theo nhịp của ải.
// Cứ `think` giây quyết định một lần: có quân em sang nửa sân địch thì thả quân chặn gần đó, không thì tấn công một làn.
// Ải 1 chậm đủ để em thắng khi đúng khoảng 50% câu, đoán bừa thì hiếm khi thắng (tests/arena.test.mjs "cân bằng ải 1").
import { UNITS, FIELD } from './units.js';
import { stageKind } from './map.js';

// ải trùm (bản 2.21.0-beta.24): quân trùm ra theo giờ cố định; máy địch hồi năng lượng nhanh hơn
const BOSS_WAVES = { normal: [], mini: [{ at: 45, unit: 'bigbug' }], boss: [{ at: 70, unit: 'bigbug' }, { at: 140, unit: 'kingbug' }] };
const BOSS_REGEN = { normal: 1, mini: 1.06, boss: 1.1 };   // bản 2.21.0-beta.28: ải 5 trước 1,12

export function enemyPlan(stage = 1) {
  const n = Math.max(1, Math.min(10, Math.round(stage))) - 1;
  const kind = stageKind(n + 1);
  const pool = n < 3 ? ['knight', 'archer', 'pixels'] : n < 6 ? ['knight', 'archer', 'pixels', 'mage'] : ['knight', 'archer', 'pixels', 'mage', 'cart', 'shield'];
  return {
    kind,
    bossWaves: BOSS_WAVES[kind].map((w) => ({ ...w })),
    // bản 2.21.0-beta.28 (game dễ hơn): chậm hơn 20% (trước 1 / 4.5), mỗi ải chỉ mạnh thêm 3% (trước 6%)
    regen: (0.8 / 4.5) * Math.pow(1.03, n) * BOSS_REGEN[kind],   // năng lượng / giây (phút cuối gấp đôi như bên em)
    think: Math.max(1.2, 2.5 - 0.12 * n),   // giây giữa hai lần quyết định
    firstAt: Math.max(4, 8 - 0.4 * n),      // giây đầu trận chưa thả quân
    defendRange: 3,
    pool,
    deck: [...pool, ...pool].slice(0, 6),
  };
}

// rnd(): số ngẫu nhiên của trận; deploy(side, handIndex, x, y)
export function enemyStep(b, dt, rnd, deploy) {
  const e = b.enemy;
  if (!e.plan) e.plan = enemyPlan(b.stage);
  e.think -= dt;
  if (e.think > 0) return;
  e.think = e.plan.think;
  const energy = b.energy[1];
  const affordable = e.hand.map((k, i) => ({ k, i })).filter((c) => UNITS[c.k].cost <= energy + 1e-9);
  if (!affordable.length) return;
  // phòng thủ: quân em đi xa nhất bên nửa sân địch
  let intruder = null;
  for (const u of b.units) if (u.side === 0 && u.y > FIELD.riverY1 && (!intruder || u.y > intruder.y)) intruder = u;
  if (intruder) {
    const c = affordable.reduce((p, q) => (UNITS[q.k].cost < UNITS[p.k].cost ? q : p));
    const x = Math.max(0.5, Math.min(FIELD.W - 0.5, intruder.x));
    const y = Math.max(FIELD.riverY1 + 1, Math.min(FIELD.L - 0.5, intruder.y + 2));
    deploy(1, c.i, x, y);
    return;
  }
  // tấn công: thẻ ngẫu nhiên đủ tiền, làn ngẫu nhiên, thả sau tháp canh
  const c = affordable[Math.floor(rnd() * affordable.length)];
  const lane = rnd() < 0.5 ? FIELD.bridges[0] : FIELD.bridges[1];
  deploy(1, c.i, lane + (rnd() - 0.5), 26);
}
