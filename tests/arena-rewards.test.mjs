// Đấu trường Code — đợt 4 (bản 2.21.0-beta.25): rương, mảnh, nâng cấp thẻ, bộ bài; chuẩn hoá + gộp tiến độ game, XP rương.
// Chạy: node tests/arena-rewards.test.mjs
import { test, eq, ok, run } from './lib/assert.mjs';
import {
  START_CARDS, CHEST_ONLY, DECK_SIZE, MAX_LEVEL, SHARDS_TO_NEXT, CHESTS, CHEST_CAP_PER_DAY,
  ownedCards, chestFor, canGetChest, rollChest, applyChest, upgradeCard, deckOf, setDeck, levelsOf,
} from '../src/arena/rewards.js';
import { PLAYER_UNIT_IDS } from '../src/arena/units.js';
import { normalizeProgress, mergeProgress, emptyProgress, xpOf } from '../src/lessons/progress.js';
import { mulberry32 } from '../src/engine/generators.js';

const arenaOf = (a) => normalizeProgress({ arena: a }).arena;

test('hằng số đúng thiết kế: 8 thẻ khởi đầu + 2 thẻ chỉ có trong rương = 10 thẻ; tối đa cấp 5', () => {
  eq(START_CARDS, ['knight', 'archer', 'pixels', 'mage', 'cart', 'shield', 'medic', 'zap']);
  eq(CHEST_ONLY, ['dragon', 'shieldspell']);
  eq([...START_CARDS, ...CHEST_ONLY].sort(), [...PLAYER_UNIT_IDS].sort());
  eq([DECK_SIZE, MAX_LEVEL, CHEST_CAP_PER_DAY], [8, 5, 3]);
  eq(SHARDS_TO_NEXT, [10, 20, 40, 80]);
  eq([CHESTS.wood.newPct, CHESTS.silver.newPct, CHESTS.gold.newPct], [5, 25, 100]);
  eq([CHESTS.wood.xp, CHESTS.silver.xp, CHESTS.gold.xp], [20, 50, 100]);
});

test('tiến độ cũ chỉ có sao ải: có 8 thẻ khởi đầu cấp 1 và bộ bài mặc định', () => {
  const a = normalizeProgress({ arena: { stages: { '31-1': 2 } } }).arena;
  eq(a.stages['31-1'], 2);
  eq(deckOf(a), START_CARDS);
  const own = ownedCards(a);
  eq(Object.keys(own).sort(), [...START_CARDS].sort());
  ok(Object.values(own).every((c) => c.level === 1 && c.shards === 0));
  eq(levelsOf(a).knight, 1);
  eq(levelsOf(a).dragon, undefined, 'thẻ chưa có không có cấp');
});

test('rương theo loại ải; chơi lại không tăng sao thì là rương gỗ', () => {
  eq(chestFor({ stage: 1, improved: true }), 'wood');
  eq(chestFor({ stage: 5, improved: true }), 'silver');
  eq(chestFor({ stage: 10, improved: true }), 'gold');
  eq(chestFor({ stage: 10, improved: false }), 'wood');
  eq(chestFor({ stage: 5, improved: false }), 'wood');
});

test('tối đa 3 rương mỗi ải mỗi ngày, sang ngày mới đếm lại', () => {
  let a = arenaOf({});
  const rng = mulberry32(1);
  for (let i = 0; i < 3; i++) {
    ok(canGetChest(a, '31-1', '2026-12-30'), 'rương thứ ' + (i + 1));
    a = applyChest(a, rollChest('wood', a, rng), '31-1', '2026-12-30');
  }
  eq(canGetChest(a, '31-1', '2026-12-30'), false, 'rương thứ 4 trong ngày');
  ok(canGetChest(a, '31-2', '2026-12-30'), 'ải khác vẫn được');
  ok(canGetChest(a, '31-1', '2026-12-31'), 'sang ngày mới');
  a = applyChest(a, rollChest('wood', a, rng), '31-1', '2026-12-31');
  eq(a.chestsToday, { day: '2026-12-31', counts: { '31-1': 1 } });
});

test('rương vàng luôn có thẻ mới khi còn thẻ chưa có', () => {
  for (let s = 1; s <= 50; s++) {
    const c = rollChest('gold', arenaOf({}), mulberry32(s));
    ok(c.items.some((x) => x.isNew && CHEST_ONLY.includes(x.id)), 'hạt giống ' + s);
    eq(c.xp, 100);
  }
});

test('tỉ lệ thẻ mới rương gỗ gần 5%', () => {
  const rng = mulberry32(42), a = arenaOf({});
  let n = 0;
  for (let i = 0; i < 4000; i++) if (rollChest('wood', a, rng).items.some((x) => x.isNew)) n++;
  ok(n >= 120 && n <= 280, 'ra thẻ mới ' + n + '/4000');
});

test('rương: 2 món, mảnh trong khoảng của loại rương, không cho mảnh thẻ chưa có hoặc đã cấp 5', () => {
  const full = Object.fromEntries(START_CARDS.map((k) => [k, { level: k === 'knight' ? 1 : 5, shards: 0 }]));
  const a = arenaOf({ cards: full });
  for (let s = 1; s <= 200; s++) {
    const c = rollChest('silver', a, mulberry32(s));
    eq(c.items.length, 2);
    for (const it of c.items) {
      if (it.isNew) { ok(CHEST_ONLY.includes(it.id)); continue; }
      eq(it.id, 'knight', 'chỉ knight chưa cấp 5');
      ok(it.shards >= 14 && it.shards <= 22, 'mảnh ' + it.shards);
    }
  }
  const all5 = Object.fromEntries([...START_CARDS, ...CHEST_ONLY].map((k) => [k, { level: 5, shards: 0 }]));
  const c = rollChest('gold', arenaOf({ cards: all5 }), mulberry32(3));
  eq(c.items, []); eq(c.xp, 100);
});

test('mở rương: thẻ mới vào bộ sưu tập ở cấp 1, mảnh cộng dồn, XP cộng vào arena.xp; bản cũ không bị sửa', () => {
  const a = arenaOf({});
  const b = applyChest(a, { kind: 'gold', xp: 100, items: [{ id: 'dragon', isNew: true }, { id: 'knight', shards: 30 }] }, '31-10', '2026-12-30');
  eq(ownedCards(b).dragon, { level: 1, shards: 0 });
  eq(ownedCards(b).knight.shards, 30);
  eq(b.xp, 100);
  eq(ownedCards(a).dragon, undefined, 'applyChest sửa bản cũ');
  eq(a.xp, 0);
});

test('nâng cấp: đủ 10 mảnh thì lên cấp 2 và trừ mảnh; thiếu mảnh / chưa có / cấp 5 thì không', () => {
  let a = arenaOf({ cards: { knight: { level: 1, shards: 12 } } });
  const r = upgradeCard(a, 'knight');
  ok(r.ok); eq(ownedCards(r.arena).knight, { level: 2, shards: 2 });
  eq(upgradeCard(r.arena, 'knight'), { ok: false, reason: 'shards' });
  eq(upgradeCard(a, 'dragon'), { ok: false, reason: 'missing' });
  a = arenaOf({ cards: { mage: { level: 5, shards: 500 } } });
  eq(upgradeCard(a, 'mage'), { ok: false, reason: 'max' });
  a = arenaOf({ cards: { cart: { level: 4, shards: 80 } } });
  eq(ownedCards(upgradeCard(a, 'cart').arena).cart, { level: 5, shards: 0 });
});

test('chuẩn hoá chặn dữ liệu hỏng', () => {
  const a = arenaOf({
    cards: { knight: { level: 99, shards: -5 }, archer: { level: 2, shards: 5000 }, hack: { level: 3, shards: 1 }, bigbug: { level: 2 }, mage: 'x' },
    deck: ['knight', 'knight', 'hack', 'dragon'], deckAt: 'abc',
    chestsToday: { day: 'hôm qua', counts: { '31-1': 9 } },
    xp: -7,
  });
  eq(ownedCards(a).knight, { level: 5, shards: 0 });
  eq(ownedCards(a).archer, { level: 2, shards: 999 });
  eq(ownedCards(a).hack, undefined); eq(ownedCards(a).bigbug, undefined);
  eq(ownedCards(a).mage, { level: 1, shards: 0 }, 'thẻ khởi đầu hỏng vẫn có cấp 1');
  const d = deckOf(a);
  eq(d.length, 8); eq(new Set(d).size, 8); ok(!d.includes('dragon') && !d.includes('hack'));
  eq(d[0], 'knight');
  eq(a.deckAt, 0); eq(a.chestsToday, { day: '', counts: {} }); eq(a.xp, 0);
  eq(arenaOf({ xp: 5e9 }).xp, 100000);
  eq(arenaOf({ chestsToday: { day: '2026-12-30', counts: { '31-1': 9, bad: 1 } } }).chestsToday, { day: '2026-12-30', counts: { '31-1': 3 } });
});

test('gộp hai máy: thẻ lấy cấp/mảnh lớn hơn, thẻ đã mở không mất, bộ bài theo deckAt mới hơn, xp lấy lớn hơn, sao lấy cao nhất', () => {
  const deckA = ['dragon', 'archer', 'pixels', 'mage', 'cart', 'shield', 'medic', 'zap'];
  const p1 = { ...emptyProgress(), updatedAt: 10, arena: { stages: { '31-1': 3 }, cards: { dragon: { level: 1, shards: 0 }, knight: { level: 2, shards: 3 } }, deck: deckA, deckAt: 5, xp: 120 } };
  const p2 = { ...emptyProgress(), updatedAt: 20, arena: { stages: { '31-1': 1, '31-2': 2 }, cards: { knight: { level: 2, shards: 9 }, archer: { level: 3, shards: 0 } }, deck: START_CARDS, deckAt: 2, xp: 70 } };
  for (const m of [mergeProgress(p1, p2), mergeProgress(p2, p1)]) {
    const o = ownedCards(m.arena);
    eq(o.dragon, { level: 1, shards: 0 }); eq(o.knight, { level: 2, shards: 9 }); eq(o.archer, { level: 3, shards: 0 });
    eq(deckOf(m.arena), deckA, 'bộ bài theo deckAt mới hơn');
    eq(m.arena.xp, 120);
    eq(m.arena.stages, { '31-1': 3, '31-2': 2 });
  }
  // cấp cao hơn thắng dù ít mảnh hơn
  const m2 = mergeProgress({ arena: { cards: { mage: { level: 3, shards: 0 } } } }, { arena: { cards: { mage: { level: 2, shards: 30 } } } });
  eq(ownedCards(m2.arena).mage, { level: 3, shards: 0 });
});

test('XP rương cộng vào xp tổng và còn sau khi gộp', () => {
  const base = { ...emptyProgress(), lessons: { a: { stars: 2 } } };
  const x0 = xpOf(normalizeProgress(base));
  const withChest = normalizeProgress({ ...base, arena: { xp: 70 } });
  eq(xpOf(withChest), x0 + 70);
  eq(mergeProgress(withChest, base).xp, x0 + 70);
});

test('thẻ chưa mở không vào bộ bài được; bộ bài hợp lệ thì giữ đúng thứ tự', () => {
  let a = arenaOf({});
  a = setDeck(a, ['dragon', 'knight', 'archer', 'pixels', 'mage', 'cart', 'shield', 'medic'], 50);
  ok(!deckOf(a).includes('dragon'));
  eq(deckOf(a).length, 8);
  eq(a.deckAt, 50);
  a = applyChest(a, { kind: 'gold', xp: 100, items: [{ id: 'dragon', isNew: true }] }, '31-10', '2026-12-30');
  const want = ['dragon', 'zap', 'knight', 'archer', 'pixels', 'mage', 'cart', 'medic'];
  eq(deckOf(setDeck(a, want, 60)), want);
});

run('Game vượt ải: rương, thẻ, bộ bài');
