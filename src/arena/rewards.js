// Đấu trường Code — đợt 4 (bản 2.21.0-beta.25): rương báu, mảnh thẻ, nâng cấp, bộ bài. Hàm thuần, không đụng DOM.
// Phần "arena" trong tiến độ học sinh:
//   { stages: {"<chương>-<ải>": 1..3}, cards: {id: {level 1..5, shards 0..999}}, deck: [id…], deckAt, chestsToday: {day, counts}, xp }
// Rương mở ngay, không hẹn giờ, không mua. Chơi lại ải: tối đa 3 rương mỗi ải mỗi ngày (giờ máy).
import { PLAYER_UNIT_IDS } from './units.js';
import { stageKind } from './map.js';

export const START_CARDS = ['knight', 'archer', 'pixels', 'mage', 'cart', 'shield', 'medic', 'zap'];
export const CHEST_ONLY = ['dragon', 'shieldspell'];
export const DECK_SIZE = 8;
export const MAX_LEVEL = 5;
export const SHARDS_TO_NEXT = [10, 20, 40, 80];   // mảnh cần để lên cấp 2, 3, 4, 5
export const CHEST_CAP_PER_DAY = 3;
export const MAX_SHARDS = 999;
export const MAX_ARENA_XP = 100000;
// newPct: % ra thẻ mới khi em còn thẻ chưa có (con số này hiện trên rương)
export const CHESTS = {
  wood: { xp: 20, shards: [6, 10], newPct: 5 },
  silver: { xp: 50, shards: [14, 22], newPct: 25 },
  gold: { xp: 100, shards: [30, 45], newPct: 100 },
};

const STAGE_KEY = /^\d{1,2}-(10|[1-9])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));

export function emptyArena() {
  return { stages: {}, cards: {}, deck: [], deckAt: 0, chestsToday: { day: '', counts: {} }, xp: 0 };
}

export function normalizeArena(raw) {
  const out = emptyArena();
  if (!isObj(raw)) return out;
  if (isObj(raw.stages)) {
    for (const [k, v] of Object.entries(raw.stages)) { const n = int(v, 0, 3); if (STAGE_KEY.test(k) && n >= 1) out.stages[k] = n; }
  }
  if (isObj(raw.cards)) {
    for (const [id, c] of Object.entries(raw.cards)) {
      if (!PLAYER_UNIT_IDS.includes(id) || !isObj(c)) continue;
      out.cards[id] = { level: int(c.level, 1, MAX_LEVEL), shards: int(c.shards, 0, MAX_SHARDS) };
    }
  }
  if (Array.isArray(raw.deck)) {
    for (const id of raw.deck) if (PLAYER_UNIT_IDS.includes(id) && !out.deck.includes(id) && out.deck.length < DECK_SIZE) out.deck.push(id);
  }
  out.deckAt = Math.max(0, Number(raw.deckAt) || 0);
  const ct = raw.chestsToday;
  if (isObj(ct) && typeof ct.day === 'string' && DAY.test(ct.day)) {
    out.chestsToday.day = ct.day;
    if (isObj(ct.counts)) for (const [k, v] of Object.entries(ct.counts)) { const n = int(v, 0, CHEST_CAP_PER_DAY); if (STAGE_KEY.test(k) && n > 0) out.chestsToday.counts[k] = n; }
  }
  out.xp = int(raw.xp, 0, MAX_ARENA_XP);
  return out;
}

const better = (p, q) => (!p ? q : !q ? p : (q.level > p.level || (q.level === p.level && q.shards > p.shards)) ? q : p);

// gộp hai máy: sao lớn hơn; thẻ cấp (rồi mảnh) lớn hơn; bộ bài theo deckAt mới hơn; xp lớn hơn; bộ đếm rương theo ngày mới hơn
export function mergeArena(a, b) {
  const x = normalizeArena(a), y = normalizeArena(b), out = emptyArena();
  for (const [k, v] of [...Object.entries(x.stages), ...Object.entries(y.stages)]) out.stages[k] = Math.max(out.stages[k] || 0, v);
  for (const id of new Set([...Object.keys(x.cards), ...Object.keys(y.cards)])) out.cards[id] = { ...better(x.cards[id], y.cards[id]) };
  const d = y.deckAt > x.deckAt ? y : x;
  out.deck = [...d.deck]; out.deckAt = d.deckAt;
  out.xp = Math.max(x.xp, y.xp);
  const cx = x.chestsToday, cy = y.chestsToday;
  if (cx.day === cy.day) {
    out.chestsToday.day = cx.day;
    for (const [k, v] of [...Object.entries(cx.counts), ...Object.entries(cy.counts)]) out.chestsToday.counts[k] = Math.max(out.chestsToday.counts[k] || 0, v);
  } else {
    const c = cy.day > cx.day ? cy : cx;
    out.chestsToday = { day: c.day, counts: { ...c.counts } };
  }
  return out;
}

// thẻ em đang có: 8 thẻ khởi đầu luôn có (ít nhất cấp 1) + thẻ đã mở trong rương
export function ownedCards(arena) {
  const cards = (arena && arena.cards) || {};
  const out = {};
  for (const id of START_CARDS) out[id] = cards[id] ? { ...cards[id] } : { level: 1, shards: 0 };
  for (const id of CHEST_ONLY) if (cards[id]) out[id] = { ...cards[id] };
  return out;
}

export function levelsOf(arena) {
  const out = {};
  for (const [id, c] of Object.entries(ownedCards(arena))) out[id] = c.level;
  return out;
}

export function chestFor({ stage, improved }) {
  if (!improved) return 'wood';
  const k = stageKind(stage);
  return k === 'boss' ? 'gold' : k === 'mini' ? 'silver' : 'wood';
}

export function canGetChest(arena, key, day) {
  const ct = (arena && arena.chestsToday) || { day: '', counts: {} };
  return (ct.day === day ? ct.counts[key] || 0 : 0) < CHEST_CAP_PER_DAY;
}

// rng(): số ngẫu nhiên [0, 1). Hai món: món 1 có thể là thẻ mới (newPct %), món 2 luôn là mảnh. Thẻ cấp 5 không nhận mảnh.
export function rollChest(kind, arena, rng) {
  const spec = CHESTS[kind] || CHESTS.wood;
  const own = ownedCards(arena);
  const missing = CHEST_ONLY.filter((id) => !own[id]);
  const items = [];
  const shardItem = () => {
    const can = Object.keys(own).filter((id) => own[id].level < MAX_LEVEL);
    if (!can.length) return;
    const id = can[Math.floor(rng() * can.length)];
    const [lo, hi] = spec.shards;
    items.push({ id, shards: lo + Math.floor(rng() * (hi - lo + 1)) });
  };
  if (missing.length && rng() * 100 < spec.newPct) items.push({ id: missing[Math.floor(rng() * missing.length)], isNew: true });
  else shardItem();
  shardItem();
  return { kind: CHESTS[kind] ? kind : 'wood', xp: spec.xp, items };
}

export function applyChest(arena, chest, key, day) {
  const a = normalizeArena(arena);
  const own = ownedCards(a);
  for (const it of chest.items || []) {
    if (!PLAYER_UNIT_IDS.includes(it.id)) continue;
    if (it.isNew) { if (!own[it.id]) a.cards[it.id] = own[it.id] = { level: 1, shards: 0 }; continue; }
    const c = a.cards[it.id] || { ...own[it.id] };
    if (!c || c.level === undefined) continue;
    c.shards = Math.min(MAX_SHARDS, c.shards + int(it.shards, 0, MAX_SHARDS));
    a.cards[it.id] = c;
  }
  a.xp = Math.min(MAX_ARENA_XP, a.xp + int(chest.xp, 0, MAX_ARENA_XP));
  if (a.chestsToday.day !== day) a.chestsToday = { day, counts: {} };
  a.chestsToday.counts[key] = Math.min(CHEST_CAP_PER_DAY, (a.chestsToday.counts[key] || 0) + 1);
  return a;
}

export function upgradeCard(arena, id) {
  const own = ownedCards(arena);
  const c = own[id];
  if (!c) return { ok: false, reason: 'missing' };
  if (c.level >= MAX_LEVEL) return { ok: false, reason: 'max' };
  const need = SHARDS_TO_NEXT[c.level - 1];
  if (c.shards < need) return { ok: false, reason: 'shards' };
  const a = normalizeArena(arena);
  a.cards[id] = { level: c.level + 1, shards: c.shards - need };
  return { ok: true, arena: a };
}

// bộ bài 8 thẻ hợp lệ: thẻ em đã có, không trùng; thiếu thì bù theo thứ tự thẻ khởi đầu rồi thẻ rương
export function deckOf(arena) {
  const own = ownedCards(arena);
  const out = [];
  for (const id of (arena && arena.deck) || []) if (own[id] && !out.includes(id) && out.length < DECK_SIZE) out.push(id);
  for (const id of [...START_CARDS, ...CHEST_ONLY]) if (out.length < DECK_SIZE && own[id] && !out.includes(id)) out.push(id);
  return out;
}

export function setDeck(arena, deck, now) {
  const a = normalizeArena(arena);
  a.deck = deckOf({ ...a, deck: Array.isArray(deck) ? deck : [] });
  a.deckAt = Number(now) || Date.now();
  return a;
}
