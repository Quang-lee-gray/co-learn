// Đấu trường Code — đợt 3 (bản 2.21.0-beta.24): luật bản đồ 10 ải mỗi chương, mở khoá, lưu và gộp sao ải.
// Chạy: node tests/arena-map.test.mjs
import { test, eq, ok, run } from './lib/assert.mjs';
import { STAGES, stageKind, stageKey, mapState, recordStage, nextStage } from '../src/arena/map.js';
import { normalizeProgress, mergeProgress, emptyProgress } from '../src/lessons/progress.js';

const full = (ch, n = 10, s = 1) => Object.fromEntries(Array.from({ length: n }, (_, i) => [stageKey(ch, i + 1), s]));

test('mỗi đấu trường 10 ải; ải 5 trùm nhỏ, ải 10 trùm lớn', () => {
  eq(STAGES, 10);
  eq([1, 4, 5, 6, 9, 10].map(stageKind), ['normal', 'normal', 'mini', 'normal', 'normal', 'boss']);
  eq(stageKey(31, 10), '31-10');
});

test('chưa học bài nào: đấu trường đầu khoá vì bài, đấu trường sau khoá vì ải trước', () => {
  const a = mapState({ chapters: [31, 32], stars: {}, lessonsDone: {} });
  eq(a.map((x) => [x.chapter, x.open, x.lock]), [[31, false, 'lesson'], [32, false, 'prev']]);
  ok(a[0].stages.every((s) => !s.open && !s.next));
});

test('học xong 1 bài chương đầu: chỉ ải 1 mở và nhấp nháy', () => {
  const a = mapState({ chapters: [31, 32], stars: {}, lessonsDone: { 31: 1 } });
  eq(a[0].open, true);
  eq(a[0].stages.filter((s) => s.open).map((s) => s.stage), [1]);
  eq(a[0].stages[0].next, true);
  eq(a[0].stages.length, 10);
});

test('qua ải 1 được 2 sao: ải 2 mở và là ải kế tiếp; tổng sao đấu trường = 2', () => {
  const a = mapState({ chapters: [31, 32], stars: { '31-1': 2 }, lessonsDone: { 31: 1 } });
  eq(a[0].stages[0].stars, 2);
  eq(a[0].stages[1].open, true);
  eq(a[0].stages.filter((s) => s.next).map((s) => s.stage), [2]);
  eq(a[0].stars, 2);
});

test('qua đủ 10 ải: đấu trường sau vẫn khoá tới khi học 1 bài chương đó', () => {
  const stars = full(31);
  eq(mapState({ chapters: [31, 32], stars, lessonsDone: { 31: 1 } })[1].lock, 'lesson');
  const b = mapState({ chapters: [31, 32], stars, lessonsDone: { 31: 1, 32: 1 } });
  eq([b[1].open, b[1].lock], [true, null]);
  eq(b[1].stages[0].next, true);
  // chỉ một ải nhấp nháy trên cả bản đồ
  eq(b.flatMap((x) => x.stages).filter((s) => s.next).length, 1);
});

test('tài khoản thầy cô: mọi đấu trường, mọi ải đều mở', () => {
  const a = mapState({ chapters: [1, 2, 3, 4], stars: {}, lessonsDone: {}, staff: true });
  ok(a.every((x) => x.open && x.lock === null && x.stages.every((s) => s.open)));
});

test('ghi sao: giữ số lớn hơn, sao 0 không ghi, lần đầu qua ải là firstClear', () => {
  const p = emptyProgress();
  eq(recordStage(p, 31, 1, 0), { stars: 0, improved: false, firstClear: false });
  eq(p.arena.stages, {});
  eq(recordStage(p, 31, 1, 3), { stars: 3, improved: true, firstClear: true });
  ok(p.updatedAt > 0);
  eq(recordStage(p, 31, 1, 1), { stars: 3, improved: false, firstClear: false });
  eq(p.arena.stages['31-1'], 3);
  eq(recordStage(p, 31, 2, 2).firstClear, true);
});

test('ải tiếp theo: trong đấu trường, sang đấu trường sau khi đã mở, không có thì null', () => {
  const locked = mapState({ chapters: [31, 32], stars: full(31), lessonsDone: { 31: 1 } });
  eq(nextStage(locked, 31, 3), { chapter: 31, stage: 4 });
  eq(nextStage(locked, 31, 10), null);
  const open = mapState({ chapters: [31, 32], stars: full(31), lessonsDone: { 31: 1, 32: 1 } });
  eq(nextStage(open, 31, 10), { chapter: 32, stage: 1 });
  eq(nextStage(open, 32, 10), null);
});

test('tiến độ cũ / rác: không lỗi, chỉ giữ sao hợp lệ 1..3', () => {
  eq(normalizeProgress({ xp: 0 }).arena, { stages: {} });
  eq(normalizeProgress({ arena: [] }).arena, { stages: {} });
  eq(normalizeProgress({ arena: { stages: 'x' } }).arena, { stages: {} });
  const n = normalizeProgress({ arena: { stages: { '31-1': 2, '99-0': 7, x: 1, '32-2': 9, '33-3': '2', '34-1': 0, '35-11': 1 } } });
  eq(n.arena.stages, { '31-1': 2, '32-2': 3, '33-3': 2 });
});

test('gộp hai máy: sao từng ải lấy số lớn hơn, không mất ải nào', () => {
  const m = mergeProgress({ arena: { stages: { '31-1': 3, '31-2': 1 } } }, { arena: { stages: { '31-1': 1, '31-3': 2 } } });
  eq(m.arena.stages, { '31-1': 3, '31-2': 1, '31-3': 2 });
  eq(mergeProgress(null, null).arena, { stages: {} });
});

run('Game vượt ải: bản đồ ải');
