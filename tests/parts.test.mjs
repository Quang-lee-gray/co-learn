// Xưởng VEX IQ tự do, đợt 5: đủ khoảng 100 loại linh kiện — tên, nhóm, lỗ trong hộp bao, gắn được, có hình 3D.
import { test, eq, ok, run } from './lib/assert.mjs';
import { CATALOG, GROUPS, PART_TYPES } from '../src/robot/parts.js';
import { planAttach, planFloor } from '../src/robot/assembly.js';
import { makeGeos } from '../src/ui/view3d/partGeos.js';

test('đủ khoảng 100 loại, có nhóm Nhông & xích và Khối nối', () => {
  ok(PART_TYPES.length >= 95, 'số loại: ' + PART_TYPES.length);
  eq(new Set(PART_TYPES).size, PART_TYPES.length, 'không trùng');
  ok(GROUPS.includes('sprocket') && GROUPS.includes('connector'), 'nhóm mới');
  for (const g of GROUPS) ok(PART_TYPES.some((t) => CATALOG[t].group === g), 'nhóm ' + g + ' có linh kiện');
  for (const t of ['gear24', 'gear48', 'gear72', 'sprocket8', 'sprocket16', 'sprocket24', 'sprocket32', 'sprocket40', 'omniM', 'omniL', 'wheelXS', 'wheelXL', 'turntable', 'corner', 'tee', 'coupler', 'caster', 'gyro', 'washer', 'rubberCollar'])
    ok(CATALOG[t], 'có ' + t);
});

test('mọi loại có tên vi / en, nhóm hợp lệ, lỗ nằm trong hộp bao', () => {
  for (const t of PART_TYPES) {
    const c = CATALOG[t];
    ok(c.name && c.name.vi && c.name.en, 'tên ' + t);
    ok(GROUPS.includes(c.group), 'nhóm ' + t);
    for (const h of c.holes) for (let i = 0; i < 3; i++) ok(Math.abs(h.p[i]) <= c.size[i] / 2 + 0.01, `lỗ ${t} trục ${i}`);
  }
  for (const t of PART_TYPES.filter((x) => CATALOG[x].group === 'sprocket')) {
    const s = CATALOG[t].func.sprocket;
    ok(s && s.teeth > 0 && s.pitch === 0.5, 'nhông ' + t);
    eq(CATALOG[t].holes[0].shape, 'square', 'nhông có lỗ vuông ' + t);
  }
  ok(CATALOG.omniM.func.wheel.omni && CATALOG.omniM.func.wheel.travel === 200, 'đa hướng 200 mm');
});

test('mọi loại (trừ chốt / trục) gắn được vào dầm 1×8 trên bàn', () => {
  const base = planFloor([], 'beam1x8', 0, 0);
  const parts = [{ id: 'b', ...base.part, color: 'gray' }];
  for (const t of PART_TYPES) {
    if (CATALOG[t].fastener) continue;
    let done = false;
    const n = Math.min(CATALOG[t].holes.length, 40);
    for (let anchor = 0; anchor < n && !done; anchor++) for (const side of [1, -1]) for (const flip of [false, true]) for (let spin = 0; spin < 4 && !done; spin++)
      if (planAttach(parts, t, { partId: 'b', hole: 0 }, { anchor, side, flip, spin }).ok) done = true;
    ok(done, 'gắn được ' + t);
  }
});

test('mọi loại có hình 3D ở cả mức đẹp và mức nhẹ', () => {
  const hi = makeGeos(false), lo = makeGeos(true);
  for (const t of PART_TYPES) {
    ok(hi(t).length > 0, 'hình đẹp ' + t);
    ok(lo(t).length > 0 && lo(t).every((l) => !l.hole), 'hình nhẹ ' + t);
  }
});

run('Xưởng VEX IQ: đủ loại linh kiện');
