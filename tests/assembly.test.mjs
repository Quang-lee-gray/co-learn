// Xưởng VEX IQ tự do: danh mục linh kiện + hình học lắp ghép (thuần, không DOM).
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { CATALOG, GROUPS, PART_TYPES, PALETTE, MAX_PARTS } from '../src/robot/parts.js';
import { ROTS, rotApply, partBox, worldHoles, planAttach, planFloor, collides, fixation, snap } from '../src/robot/assembly.js';

const at = (type, pos, rot = 0, id) => ({ id, type, pos, rot, color: CATALOG[type].color });
const withId = (r, id) => ({ id, ...r.part, color: CATALOG[r.part.type].color });

test('danh mục: 97 loại, đủ 10 nhóm, lỗ nằm trong hộp bao, chốt / trục có độ dài', () => {
  eq(PART_TYPES.length, 97, 'số loại');
  eq(new Set(PART_TYPES).size, 97, 'không trùng');
  for (const g of GROUPS) ok(PART_TYPES.some((t) => CATALOG[t].group === g), 'nhóm ' + g + ' có linh kiện');
  for (const t of PART_TYPES) {
    const c = CATALOG[t];
    ok(GROUPS.includes(c.group), t + ' nhóm hợp lệ');
    ok(PALETTE[c.color], t + ' màu thuộc bảng màu');
    ok(c.name && c.name.vi && c.name.en, t + ' có tên VI / EN');
    for (const h of c.holes) for (let i = 0; i < 3; i++) ok(Math.abs(h.p[i]) <= c.size[i] / 2 + 1e-9, t + ' lỗ trong hộp');
  }
  eq(CATALOG.pin1.fastener, { kind: 'pin', len: 1 });
  eq(CATALOG.axle6.fastener, { kind: 'axle', len: 6 });
  eq(MAX_PARTS, 400);
});

test('24 hướng xoay khác nhau, đều là phép quay (định thức 1)', () => {
  eq(ROTS.length, 24);
  eq(new Set(ROTS.map((m) => JSON.stringify(m))).size, 24);
  eq(ROTS[0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 'chỉ số 0 = không xoay');
  for (const m of ROTS) {
    const d = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    eq(d, 1);
  }
  eq(rotApply(0, [1, 2, 3]), [1, 2, 3]);
  eq(snap(0.33), 0.375);
});

test('đặt chi tiết đầu tiên lên bàn: đáy chạm sàn; bàn đã có chi tiết thì không đặt lên sàn nữa', () => {
  const r = planFloor([], 'beam1x8', 0.3, 0.2);
  ok(r.ok);
  eq(r.part.pos, [0.5, 0, 0.25]);
  eq(partBox(r.part).min[2], 0);
  const r2 = planFloor([withId(r, 'a')], 'beam1x4', 3, 3);
  eq([r2.ok, r2.reason], [false, 'notEmpty']);
});

test('gắn dầm lên lỗ dầm: chồng mặt trên, lỗ trùng nhau; xoay 4 hướng quanh trục lỗ', () => {
  const a = at('beam1x8', [0.5, 0, 0.25], 0, 'a');
  const P = worldHoles(a)[0].p;
  eq(P, [0.5, -3.5, 0.25]);
  const rots = new Set();
  for (let spin = 0; spin < 4; spin++) {
    const r = planAttach([a], 'beam1x4', { partId: 'a', hole: 0 }, { spin });
    ok(r.ok, 'gắn được, spin ' + spin);
    eq(worldHoles(r.part)[0].p, [0.5, -3.5, 0.75], 'lỗ bám nằm ngay trên lỗ đích');
    eq(partBox(r.part).min[2], 0.5, 'nằm sát mặt trên');
    rots.add(r.part.rot);
  }
  eq(rots.size, 4, '4 hướng khác nhau');
  const under = planAttach([a], 'beam1x4', { partId: 'a', hole: 0 }, { side: -1 });
  ok(under.ok);
  eq(partBox(under.part).max[2], 0, 'mặt dưới: gắn phía dưới');
});

test('cắm chốt: chưa cắm thì cả hai dầm lỏng; chốt xuyên cả hai thì nối chắc', () => {
  const a = at('beam1x8', [0.5, 0, 0.25], 0, 'a');
  const b = withId(planAttach([a], 'beam1x4', { partId: 'a', hole: 0 }, {}), 'b');
  let f = fixation([a, b]);
  eq(f.loose.sort(), ['a', 'b']);
  const top = worldHoles(b)[0].axis[2] > 0 ? 1 : -1; // mặt trên của dầm b (b bị úp nên trục lỗ có thể hướng xuống)
  const pin = planAttach([a, b], 'pin1', { partId: 'b', hole: 0 }, { side: top });
  ok(pin.ok, 'cắm chốt được');
  const parts = [a, b, withId(pin, 'c')];
  f = fixation(parts);
  eq(f.loose, [], 'hết lỏng');
  ok(f.links.some(([x, y]) => [x, y].sort().join() === 'a,b'), 'a nối b');
  const out = planAttach([a], 'pin1', { partId: 'a', hole: 1 }, { flip: true });
  ok(out.ok);
  eq(partBox(out.part).min[2], 0, 'lật: chốt chìa ra khỏi mặt được bấm');
  eq(fixation([a, withId(out, 'p')]).loose, ['p'], 'chốt chỉ xuyên một chi tiết thì còn lỏng');
});

test('chồng lên chi tiết khác thì từ chối (collide); chốt vào lỗ vuông thì từ chối (shape)', () => {
  const a = at('beam1x8', [0.5, 0, 0.25], 0, 'a');
  const b = withId(planAttach([a], 'beam1x8', { partId: 'a', hole: 0 }, { spin: 0 }), 'b');
  const busy = [a, b];
  const stacked = at('beam1x8', b.pos, b.rot);
  eq(collides(busy, stacked), 'b');
  const bad = planAttach(busy, 'beam1x8', { partId: 'a', hole: 0 }, { spin: 0 });
  eq([bad.ok, bad.reason], [false, 'collide']);
  const g = at('gear36', [0, 0, 0.25], 0, 'g');
  eq(planAttach([g], 'pin1', { partId: 'g', hole: 0 }, {}).reason, 'shape');
  ok(planAttach([g], 'axle2', { partId: 'g', hole: 0 }, {}).ok, 'trục vào lỗ vuông được');
});

test('hai bánh răng 12 và 36 răng cách tâm 2 lỗ không bị coi là chồng', () => {
  const g1 = at('gear12', [0, 0, 0.25], 0, 'g1');
  eq(collides([g1], at('gear36', [2, 0, 0.25])), null);
  eq(collides([g1], at('gear36', [1.5, 0, 0.25])), 'g1');
});

test('đủ 400 chi tiết thì không gắn thêm (full)', () => {
  const parts = [];
  for (let i = 0; i < MAX_PARTS; i++) parts.push(at('pin1', [i, 0, 0], 0, 'p' + i));
  parts[0] = at('beam1x8', [0.5, 0, 0.25], 0, 'p0');
  eq(planAttach(parts, 'pin1', { partId: 'p0', hole: 0 }, {}).reason, 'full');
});

test('trục xuyên lỗ vuông trục ra của động cơ và lỗ giữa bánh xe thì bánh nối chắc với động cơ', () => {
  const m = at('motor', [0, 0, 1], 0, 'm');
  const out = worldHoles(m).findIndex((h) => h.shape === 'square');
  ok(out >= 0, 'động cơ có lỗ vuông trục ra');
  const w = planAttach([m], 'wheelM', { partId: 'm', hole: out }, {});
  ok(w.ok, 'bánh gắn vào trục ra');
  near(worldHoles(w.part)[0].p[1], -2, 1e-9, 'bánh sát mặt trước động cơ');
  const ax = planAttach([m, withId(w, 'w')], 'axle4', { partId: 'm', hole: out }, {});
  ok(ax.ok, 'cắm trục');
  const f = fixation([m, withId(w, 'w'), withId(ax, 'x')]);
  eq(f.loose, []);
  ok(f.links.some(([x, y]) => [x, y].sort().join() === 'm,w'));
});

await run('Xưởng VEX IQ: linh kiện + lắp ghép');
