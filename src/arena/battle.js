// Đấu trường Code (bản 2.21.0-beta.22): luật trận đấu — hàm thuần, bước thời gian cố định, tất định theo hạt giống
// (số ngẫu nhiên lưu trong trận nên chụp / so trạng thái được). Phần vẽ 3D và giao diện chỉ đọc trạng thái này.
//   b.units: quân hai bên · b.towers: 6 tháp · b.energy: [em, địch] 0–10 · b.events: sự kiện cho hiệu ứng (drainEvents)
//   b.stats: { asked, correct } do ô câu hỏi cập nhật — dùng để tính sao khi hết trận
import { UNITS, TOWERS, TOWER_POS, DECK1, FIELD, levelMul } from './units.js';
import { enemyPlan, enemyStep } from './enemy.js';

export const STEP = 0.1;
export const MAX_ENERGY = 10;
const SIGHT = 5.5;              // tầm nhìn của quân (ô)
const LAST_MINUTE = 120;        // từ giây 120 (phút cuối): năng lượng hồi gấp đôi
const DEPLOY_WAIT = 1;          // quân mới thả đứng 1 giây rồi mới đi

// số ngẫu nhiên mulberry32, trạng thái là một số nguyên lưu trong trận
export function rand(b) {
  b.rng = (b.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(b.rng ^ (b.rng >>> 15), 1 | b.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const cardsOf = (deck) => ({ hand: deck.slice(0, 4), next: deck[4] || deck[0], queue: deck.slice(5) });

export function createBattle({ seed = 1, stage = 1, deck = DECK1, enemy = true, levels = {} } = {}) {
  const towers = [];
  for (const side of [0, 1]) {
    for (const p of TOWER_POS) {
      const def = p.key === 'castle' ? TOWERS.castle : TOWERS.guard;
      towers.push({ key: p.key, side, x: p.x, y: side ? FIELD.L - p.y : p.y, hp: def.hp, maxHp: def.hp, alive: true, cd: 0, radius: def.radius });
    }
  }
  const b = {
    seed, stage, time: 0, duration: 180,
    energy: [5, 5],
    ...cardsOf(deck),
    units: [], towers, events: [],
    rng: (seed * 2654435761) | 0,
    uid: 0, over: false, result: null, lastMinute: false,
    stats: { asked: 0, correct: 0 },
    levels: { ...levels },   // cấp thẻ của em (đợt 4) — quân địch luôn cấp 1
    enemy: null,
  };
  const plan = enemyPlan(stage);
  b.enemy = { on: !!enemy, ...cardsOf(plan.deck), plan, think: plan.firstAt, regen: plan.regen };
  return b;
}

// vùng thả quân của mỗi bên: nửa sân của mình
export function inZone(side, x, y) {
  if (!(x >= 0.5 && x <= FIELD.W - 0.5)) return false;
  return side === 0 ? y >= 0.5 && y <= FIELD.riverY0 - 1 : y >= FIELD.riverY1 + 1 && y <= FIELD.L - 0.5;
}

export function addEnergy(b, side, n) {
  b.energy[side] = Math.max(0, Math.min(MAX_ENERGY, b.energy[side] + n));
}

// thả thẻ thứ handIndex của bên side tại (x, y)
export function deploy(b, side, handIndex, x, y) {
  if (b.over) return { ok: false, reason: 'over' };
  const holder = side === 0 ? b : b.enemy;
  const kind = holder.hand[handIndex];
  const def = UNITS[kind];
  if (!def) return { ok: false, reason: 'card' };
  // phép thả được mọi nơi trên sân; quân chỉ thả ở nửa sân mình
  if (def.spell ? !(x >= 0 && x <= FIELD.W && y >= 0 && y <= FIELD.L) : !inZone(side, x, y)) return { ok: false, reason: 'zone' };
  if (b.energy[side] + 1e-9 < def.cost) return { ok: false, reason: 'energy' };
  b.energy[side] = Math.max(0, b.energy[side] - def.cost);
  holder.hand[handIndex] = holder.next;
  holder.next = holder.queue.length ? holder.queue.shift() : kind;
  if (holder.next !== kind) holder.queue.push(kind);
  if (def.spell) { castSpell(b, side, kind, x, y); return { ok: true, kind }; }
  spawnUnits(b, side, kind, x, y);
  b.events.push({ t: 'spawn', side, kind, x, y, n: def.count });
  return { ok: true, kind };
}

const mulOf = (b, side, kind) => (side === 0 ? levelMul(b.levels[kind]) : 1);

// phép (đợt 4): sấm — sát thương vùng (tháp nhận towerPct); khiên — đồng đội trong vùng giảm sát thương trong dur giây
function castSpell(b, side, kind, x, y) {
  const sp = UNITS[kind].spell;
  b.events.push({ t: 'spell', side, kind, x, y, r: sp.radius });
  if (sp.guard) {
    for (const u of b.units) if (u.side === side && u.hp > 0 && Math.hypot(u.x - x, u.y - y) <= sp.radius) { u.guard = sp.guard; u.guardUntil = b.time + sp.dur; }
    return;
  }
  const dmg = UNITS[kind].dmg * mulOf(b, side, kind);
  for (const v of b.units) if (v.side !== side && v.hp > 0 && Math.hypot(v.x - x, v.y - y) <= sp.radius) damageUnit(b, v, dmg, kind);
  for (const t of b.towers) {
    if (t.side !== side && t.alive && Math.hypot(t.x - x, t.y - y) <= sp.radius + t.radius) damageTower(b, t, dmg * sp.towerPct, kind);
  }
}

function spawnUnits(b, side, kind, x, y) {
  const def = UNITS[kind];
  const mul = mulOf(b, side, kind);
  const hp = Math.round(def.hp * mul);
  for (let i = 0; i < def.count; i++) {
    // đàn nhiều con: xếp vòng tròn nhỏ quanh điểm thả
    const a = (i / def.count) * Math.PI * 2;
    const r = def.count > 1 ? 0.35 + 0.15 * (i % 2) : 0;
    const ux = Math.max(0.3, Math.min(FIELD.W - 0.3, x + Math.cos(a) * r));
    const uy = y + Math.sin(a) * r;
    b.units.push({ uid: ++b.uid, kind, side, x: ux, y: uy, hp, maxHp: hp, dmgMul: mul, state: 'wait', target: null, cd: 0, wait: DEPLOY_WAIT, facing: side ? Math.PI : 0 });
  }
}

// đợt trùm của ải 5 / ải 10: tới giờ thì quân trùm xuất hiện giữa nửa sân địch (không tốn năng lượng)
function bossStep(b) {
  const waves = b.enemy.plan.bossWaves || [];
  while ((b.enemy.bossDone || 0) < waves.length && b.time >= waves[b.enemy.bossDone || 0].at) {
    const w = waves[b.enemy.bossDone || 0];
    b.enemy.bossDone = (b.enemy.bossDone || 0) + 1;
    spawnUnits(b, 1, w.unit, FIELD.W / 2, 26);
    b.events.push({ t: 'boss', side: 1, unit: w.unit, x: FIELD.W / 2, y: 26 });
  }
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const edgeDist = (u, t) => dist(u, t) - (t.radius || UNITS[t.kind].radius);

function towerOf(b, side, key) { return b.towers.find((t) => t.side === side && t.key === key); }

// mục tiêu của một quân: địch gần nhất trong tầm nhìn (quân "chỉ đánh tháp" chỉ xét tháp); không có thì tháp cùng làn
function pickTarget(b, u) {
  const def = UNITS[u.kind];
  const foe = 1 - u.side;
  let best = null, bestD = SIGHT;
  if (def.targets === 'allies') {
    // thợ sửa lỗi: bám theo đồng đội gần nhất (ưu tiên quân đang mất máu); không có đồng đội thì đứng sau tháp nhà
    let hurt = null, hd = SIGHT * 2, any = null, ad = SIGHT * 2;
    for (const v of b.units) {
      if (v.side !== u.side || v === u || v.hp <= 0 || UNITS[v.kind].heal) continue;
      const d = dist(u, v);
      if (v.hp < v.maxHp && d < hd) { hd = d; hurt = v; }
      if (d < ad) { ad = d; any = v; }
    }
    const v = hurt || any;
    if (v) return { type: 'ally', ref: v };
    return null;
  }
  if (def.targets === 'any') {
    for (const v of b.units) {
      if (v.side !== foe || v.hp <= 0) continue;
      if (UNITS[v.kind].flying && !def.hitsAir) continue;
      const d = edgeDist(u, v);
      if (d < bestD) { bestD = d; best = { type: 'unit', ref: v }; }
    }
  }
  for (const t of b.towers) {
    if (t.side !== foe || !t.alive) continue;
    const d = edgeDist(u, t);
    if (d < bestD) { bestD = d; best = { type: 'tower', ref: t }; }
  }
  if (best) return best;
  const lane = u.x < FIELD.W / 2 ? 'left' : 'right';
  const g = towerOf(b, foe, lane);
  if (g && g.alive) return { type: 'tower', ref: g };
  return { type: 'tower', ref: towerOf(b, foe, 'castle') };
}

// điểm đi tới: nếu phải qua sông thì đi qua cầu gần nhất (đang ở trên cầu thì đi tiếp cho hết cầu)
function waypoint(u, target) {
  const mid = (FIELD.riverY0 + FIELD.riverY1) / 2;
  const inRiver = u.y > FIELD.riverY0 - 0.05 && u.y < FIELD.riverY1 + 0.05;
  const cross = (u.y < mid) !== (target.y < mid);
  if (!cross && !inRiver) return target;
  const bx = FIELD.bridges.reduce((p, c) => (Math.abs(c - u.x) < Math.abs(p - u.x) ? c : p));
  const north = target.y > u.y;
  const exit = north ? FIELD.riverY1 + 0.5 : FIELD.riverY0 - 0.5;
  if (inRiver) return { x: bx, y: exit };
  const entry = north ? FIELD.riverY0 - 0.5 : FIELD.riverY1 + 0.5;
  if (Math.abs(u.x - bx) > FIELD.bridgeHalf - 0.1) return { x: bx, y: entry };
  return { x: bx, y: exit };
}

function hit(b, attacker, kind, target, dmg) {
  const def = attacker && UNITS[kind];
  if (def && def.splash > 0) {
    const cx = target.ref.x, cy = target.ref.y;
    for (const v of b.units) {
      if (v.side === target.ref.side && v.hp > 0 && Math.hypot(v.x - cx, v.y - cy) <= def.splash && (def.hitsAir || !UNITS[v.kind].flying)) damageUnit(b, v, dmg, kind);
    }
    if (target.type === 'tower') damageTower(b, target.ref, dmg, kind);
    return;
  }
  if (target.type === 'unit') damageUnit(b, target.ref, dmg, kind);
  else damageTower(b, target.ref, dmg, kind);
}
function damageUnit(b, v, dmg, by) {
  if (v.guardUntil > b.time) dmg *= 1 - v.guard;
  v.hp -= dmg;
  b.events.push({ t: 'hit', target: 'unit', uid: v.uid, side: v.side, by, dmg, x: v.x, y: v.y });
}
function damageTower(b, t, dmg, by) {
  if (!t.alive) return;
  t.hp -= dmg;
  b.events.push({ t: 'hit', target: 'tower', key: t.key, side: t.side, by, dmg, x: t.x, y: t.y });
}

// thợ sửa lỗi: mỗi heal.rate giây hồi heal.amount cho mọi đồng đội trong bán kính (không quá máu tối đa)
function healStep(b, u, heal, dt) {
  u.healCd = (u.healCd || 0) - dt;
  if (u.healCd > 1e-9) return;
  u.healCd = heal.rate;
  const n = heal.amount * (u.dmgMul || 1);
  for (const v of b.units) {
    if (v.side !== u.side || v.hp <= 0 || v.hp >= v.maxHp || Math.hypot(v.x - u.x, v.y - u.y) > heal.radius) continue;
    const add = Math.min(n, v.maxHp - v.hp);
    v.hp += add;
    b.events.push({ t: 'heal', side: v.side, uid: v.uid, n: add, x: v.x, y: v.y });
  }
}

// hồi năng lượng tự động: +1 mỗi 6 giây, phút cuối +1 mỗi 3 giây (bên địch: theo nhịp của ải nếu có)
function regen(b, dt) {
  const k = b.time >= LAST_MINUTE ? 2 : 1;
  addEnergy(b, 0, (dt / 6) * k);
  const er = b.enemy.regen || 1 / 6;
  addEnergy(b, 1, dt * er * k);
}


export function stepBattle(b, dt = STEP) {
  if (b.over) return;
  regen(b, dt);
  if (b.enemy.on) { enemyStep(b, dt, () => rand(b), (side, i, x, y) => deploy(b, side, i, x, y)); bossStep(b); }
  // quân
  for (const u of b.units) {
    if (u.hp <= 0) continue;
    const def = UNITS[u.kind];
    if (u.wait > 0) { u.wait -= dt; continue; }
    if (def.heal) healStep(b, u, def.heal, dt);
    const tg = pickTarget(b, u);
    u.target = tg ? (tg.type === 'unit' ? { type: 'unit', uid: tg.ref.uid } : { type: 'tower', side: tg.ref.side, key: tg.ref.key }) : null;
    if (!tg) { u.state = 'idle'; continue; }
    u.cd = Math.max(0, u.cd - dt);
    if (tg.type === 'ally' && dist(u, tg.ref) <= def.range) { u.state = 'idle'; continue; }
    if (tg.type !== 'ally' && edgeDist(u, tg.ref) <= def.range) {
      u.state = 'attack';
      u.facing = Math.atan2(tg.ref.x - u.x, tg.ref.y - u.y);
      if (u.cd <= 0) { hit(b, u, u.kind, tg, def.dmg * (u.dmgMul || 1)); u.cd = def.rate; }
    } else {
      u.state = 'walk';
      // quân bay đi thẳng, không cần cầu
      const w = def.flying ? tg.ref : waypoint(u, tg.ref);
      const dx = w.x - u.x, dy = w.y - u.y, d = Math.hypot(dx, dy) || 1;
      const s = Math.min(def.speed * dt, d);
      u.x += (dx / d) * s;
      u.y += (dy / d) * s;
      u.facing = Math.atan2(dx, dy);
    }
  }
  // tháp bắn quân địch gần nhất trong tầm
  for (const t of b.towers) {
    if (!t.alive) continue;
    const def = t.key === 'castle' ? TOWERS.castle : TOWERS.guard;
    t.cd = Math.max(0, t.cd - dt);
    if (t.cd > 0) continue;
    let best = null, bestD = def.range;
    for (const v of b.units) {
      if (v.side === t.side || v.hp <= 0 || v.wait > 0) continue;
      const d = dist(t, v);
      if (d <= bestD) { bestD = d; best = v; }
    }
    if (best) {
      // cung thủ trên tháp quay về phía mục tiêu và bắn tên (chỉ để vẽ)
      b.events.push({ t: 'shot', side: t.side, key: t.key, x: best.x, y: best.y });
      damageUnit(b, best, def.dmg, 'tower');
      t.cd = def.rate;
    }
  }
  // dọn quân chết, tháp đổ
  const alive = [];
  for (const u of b.units) {
    if (u.hp > 0) alive.push(u);
    else b.events.push({ t: 'death', uid: u.uid, side: u.side, kind: u.kind, x: u.x, y: u.y });
  }
  b.units = alive;
  for (const t of b.towers) {
    if (t.alive && t.hp <= 0) { t.alive = false; t.hp = 0; b.events.push({ t: 'towerDown', side: t.side, key: t.key, x: t.x, y: t.y }); }
  }
  b.time += dt;
  if (!b.lastMinute && b.time >= LAST_MINUTE) { b.lastMinute = true; b.events.push({ t: 'lastMinute' }); }
  // hết trận
  const castleDown = [0, 1].map((s) => !towerOf(b, s, 'castle').alive);
  if (castleDown[0] || castleDown[1] || b.time >= b.duration - 1e-9) {
    b.over = true;
    const cr = crowns(b);
    b.result = castleDown[1] && !castleDown[0] ? 'win' : castleDown[0] && !castleDown[1] ? 'lose'
      : cr[0] > cr[1] ? 'win' : cr[0] < cr[1] ? 'lose' : 'draw';
  }
}

// vương miện của mỗi bên: số tháp canh đối phương đã phá, phá lâu đài là đủ 3
export function crowns(b) {
  return [0, 1].map((s) => {
    const foe = 1 - s;
    if (!towerOf(b, foe, 'castle').alive) return 3;
    return b.towers.filter((t) => t.side === foe && t.key !== 'castle' && !t.alive).length;
  });
}

export function starsFor({ win, asked, correct, towersLost }) {
  if (!win) return 0;
  const acc = asked > 0 ? correct / asked : 0;
  if (acc >= 0.85 && towersLost === 0) return 3;
  if (acc >= 0.7) return 2;
  return 1;
}

export function endState(b) {
  if (!b.over) return null;
  const towersLost = b.towers.filter((t) => t.side === 0 && !t.alive).length;
  return {
    result: b.result,
    crowns: crowns(b),
    stars: starsFor({ win: b.result === 'win', asked: b.stats.asked, correct: b.stats.correct, towersLost }),
    towersLost,
  };
}

export function drainEvents(b) {
  const e = b.events;
  b.events = [];
  return e;
}

// đồng hồ trận: cộng dồn thời gian thật, trả về số bước cần chạy. Một lần tối đa 0,3 giây (tab ẩn lâu quay lại không chạy bù)
export function advanceClock(acc, realDt, step = STEP) {
  const dt = Math.max(0, Math.min(0.3, Number(realDt) || 0));
  let a = acc + dt;
  let steps = 0;
  while (a >= step - 1e-9) { a -= step; steps++; }
  return { steps, acc: Math.max(0, a) };
}
