# Xưởng VEX IQ tự do – đợt 1: thư viện linh kiện, bàn lắp 3D bấm vào lỗ, chốt cố định, hoàn tác, lưu v2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Các em lắp robot tự do trong 3D bằng khoảng 40 loại linh kiện kiểu VEX IQ thế hệ 2: chọn linh kiện, bấm vào một lỗ để gắn, xoay / lật / đổi lỗ bám, cắm chốt / trục để cố định, hoàn tác / làm lại, xoá; robot lưu vào tiến độ dạng mới (tối đa 5 robot).

**Architecture:** Phần tính toán thuần (không DOM, kiểm thử bằng Node): danh mục linh kiện `src/robot/parts.js`, hình học lắp ghép `src/robot/assembly.js` (24 hướng xoay rời rạc, lỗ trong toạ độ thế giới, tính chỗ gắn, va chạm, chốt cố định), kho robot `src/robot/garage.js` (lưu v2, chuyển bản cũ, gộp hai máy, lịch sử hoàn tác). Giao diện: màn mới `src/ui/build/freeBuildView.js` + cảnh 3D `src/ui/view3d/freeBuild3d.js` (trong gói view3d). Xưởng có hai thẻ: **Lắp tự do** (mới) và **Lắp theo hướng dẫn** (21 bước cũ, giữ nguyên tới đợt 4).

**Tech Stack:** JS ES modules, Three.js 0.170 (InstancedMesh, Raycaster, OrbitControls), Playwright e2e, `tests/lib/assert.mjs`.

**Spec:** docs/superpowers/specs/2026-12-30-xuong-vex-iq-tu-do-design.md (§5.1 thư viện, §5.2 cách lắp, §5.7 lưu, §5.8 hiệu năng, §5.9 đợt 1)

## Global Constraints

- Đơn vị: 1 = một bước lỗ = 12,7 mm. Trục: x sang phải, y về phía sau (y âm = phía trước robot), z hướng lên (giống `src/robot/build.js`).
- Mọi linh kiện tự dựng bằng code; không dùng file CAD, ảnh, logo của VEX (spec §2).
- Hai chi tiết chỉ **nối chắc** khi có chốt hoặc trục xuyên qua lỗ của cả hai; chi tiết chưa cố định có viền cam và dòng nhắc "chưa cắm chốt" (spec §5.2). Không có linh kiện "lơ lửng" mà vẫn tính là gắn chắc.
- Không cho đặt chồng lên chi tiết khác (va chạm hộp bao) (spec §5.2).
- Giới hạn: **400 chi tiết mỗi robot, 5 robot** (spec §5.7). Toạ độ làm tròn theo **1/8 lỗ** (ruling: tấm dày 1/4 lỗ nên nửa lỗ không đủ).
- `progress.robot` (Level 1) đổi sang `{ v: 2, robots: [{ id, name, parts: [{ id, type, pos: [x,y,z], rot, color }], wires: {}, updatedAt }], active, guide }`; bản cũ (không có `v`) giữ nguyên tiến độ lắp theo hướng dẫn trong `guide`; gộp hai máy: mỗi robot theo `updatedAt` mới hơn (spec §5.7).
- Robot tự lắp **không** ảnh hưởng chấm bài (spec §2); đợt này robot tự lắp chưa chạy trên sân (đợt 3).
- Máy yếu (mức Thấp): vật liệu thường, không bóng, không vẽ lỗ nhưng **vẫn bấm được lỗ**, tối đa 30 khung hình/giây (spec §5.2, §5.8). Mỗi loại linh kiện cùng màu vẽ bằng một `InstancedMesh`.
- Mỗi thay đổi: toàn bộ `npm test`; README mục beta mới tiếng Việt; bump `package.json` + `package-lock.json`; soát mật khẩu / email trước khi đẩy GitHub; khởi động lại máy chủ local (code máy chủ dùng `mergeProgress`).

## Review Focus

- Em đã lắp dở / lắp xong theo hướng dẫn ở bản cũ: mở bản mới không mất bước nào, robot đã lắp vẫn dùng cho sân tự do và nút VEX IQ như cũ — test Task 2.
- Hai máy cùng tài khoản sửa hai robot khác nhau (hoặc cùng một robot): gộp không mất robot, robot sửa sau thắng — test Task 2 (unit + máy chủ).
- Máy mức Thấp không vẽ lỗ: rê chuột và bấm vào chỗ có lỗ vẫn gắn được — test Task 3.
- Đã đủ 400 chi tiết: gắn thêm bị từ chối kèm thông báo, không lưu vượt giới hạn — test Task 1 + Task 3.
- Chỗ gắn bị chồng lên chi tiết khác: hình mờ đỏ, bấm không gắn, có thông báo — test Task 1 + Task 3.

---

### Task 1: Danh mục linh kiện + hình học lắp ghép (thuần)

**Files:**
- Create: `src/robot/parts.js`, `src/robot/assembly.js`
- Test: `tests/assembly.test.mjs` (mới, thêm vào `tests/run-all.mjs` với nhãn `Xưởng VEX IQ: linh kiện + lắp ghép`)

**Interfaces — Produces:**
- `parts.js`:
  - `CATALOG: { [type]: { type, group, size: [w, l, h], color, holes: [{ p: [x,y,z], axis: 'x'|'y'|'z', out: 0|1|-1, shape: 'round'|'square', d }], fastener?: { kind: 'pin'|'axle', len }, round?: true, func?: {...} } }` — `out`: 0 = lỗ xuyên (bám được cả hai mặt), ±1 = chỉ mặt phía +trục / −trục; `d` = chiều sâu lỗ.
  - `GROUPS = ['beam', 'plate', 'angle', 'pin', 'axle', 'gear', 'wheel', 'electronics']`, `PART_TYPES` (thứ tự hiện trong thư viện), `PALETTE` (màu nhựa), `MAX_PARTS = 400`.
  - Danh mục 43 loại (kích thước `[w, l, h]` khi rot = 0):
    - `beam1x{2,3,4,5,6,8,10,12,16,20}`: `[1, N, 0.5]`, N lỗ trục z dọc theo y, xuyên, `d 0.5`.
    - `beam2x{4,8,12,16}`: `[2, N, 0.5]`, 2 hàng lỗ ở x = ±0.5.
    - `plate4x4`, `plate4x8`, `plate4x12`, `plate6x12`: `[w, l, 0.25]`, lưới lỗ trục z, `d 0.25`.
    - `angle2x2`, `angle2x4` (N = 2 / 4): `[1, N, 2.5]`; cánh nằm: N lỗ trục z ở z = −1; cánh đứng ở y = N/2 − 0.25: 2 lỗ trục y ở z = 0 và 1.
    - `pin1`, `pin2`: chốt dài 1 / 2, `fastener { kind: 'pin', len }`, size `[0.4, 0.4, len]`.
    - `standoff{1,2,3,4}`: `[0.6, 0.6, len]`, lỗ hai đầu trục z (`out +1` ở trên, `−1` ở dưới, `d 0.5`).
    - `axle{2,3,4,6}`: `fastener { kind: 'axle', len }`, size `[0.3, 0.3, len]`; `collar`: `[1, 1, 0.5]`, lỗ vuông giữa.
    - `gear12`, `gear36`, `gear60`: bán kính = số răng / 24, size `[2r, 2r, 0.5]`, lỗ vuông giữa, `round: true`, `func.gear.teeth`.
    - `wheelS` (Ø 4, `travel 160`), `wheelM` (Ø 5, 200), `wheelL` (Ø 6.3, 250): size `[Ø, Ø, 1]`, lỗ vuông giữa trục z, `d 1`, `round: true`, `func.wheel`.
    - `motor`: `[2, 3, 2]`, 6 lỗ hai bên (x = ±0.75, `out ±1`, y ∈ {−1, 0, 1}), lỗ vuông trục ra phía trước (y = −1.25, trục y, `out −1`), `func.motor`.
    - `brain`: `[4, 6, 1.5]`, 8 lỗ dưới đáy (`out −1`); `battery`: `[2, 4, 1]`, 2 lỗ đáy; `optical` `[1, 2, 0.75]`, `distance` `[2, 1, 1]`, `bumper` `[2, 1, 1]`, `touchled` `[2, 2, 1]` (lỗ trục z), `func.sensor` theo tên.
- `assembly.js`:
  - `ROTS` (24 ma trận xoay nguyên, chỉ số 0 = không xoay), `rotApply(rot, v)`, `rotMul(a, b)`.
  - `partBox(part) -> { min, max }`, `worldHoles(part) -> [{ index, p, axis: [x,y,z], out, shape, d }]`.
  - `planAttach(parts, type, { partId, hole }, { anchor = 0, spin = 0, flip = false, side = 1 }) -> { ok, reason?, part: { type, pos, rot } }` — reason: `'full' | 'collide' | 'shape' | 'badHole'`.
    - Lỗ đích ở P, trục thế giới A (đổi dấu theo `side`, mặt đang rê chuột). Mặt lỗ đích ở P + A·dT/2.
    - Chi tiết thường: lỗ bám `anchor` có hướng ra quay về −A (lật: +A); tâm lỗ bám đặt ở P + A·(dT/2 + dN/2); `spin` chọn 1 trong 4 hướng quanh A (thứ tự cố định).
    - Chốt / trục: trục chốt theo A, đáy chốt bằng mặt sau của chi tiết đích: tâm = P − A·dT/2 + A·len/2. Chốt vào lỗ vuông → `'shape'`; trục vào lỗ tròn được (quay tự do).
  - `planFloor(parts, type, x, y, { spin = 0 }) -> { ok, reason?, part }` — chỉ khi bàn trống (ngược lại `'notEmpty'`); đáy chi tiết chạm z = 0, x / y làm tròn 0,5.
  - `collides(parts, part) -> partId | null` — hộp bao (thu nhỏ 0,02); chốt / trục không tính; chi tiết `round` dùng bán kính bước răng nên hai bánh răng ăn khớp không bị coi là chồng.
  - `fixation(parts) -> { loose: string[], links: [a, b][] }` — chốt / trục xuyên lỗ (song song, lệch tâm < 0,05, đoạn chồng ≥ một nửa chiều sâu lỗ) nối các chi tiết; chi tiết thường không nối với chi tiết thường nào khác (khi có ≥ 2 chi tiết thường) và chốt xuyên < 2 chi tiết đều là `loose`.
  - `snap(v) -> number` (làm tròn 1/8).

- [ ] **Step 1: Viết test trượt** `tests/assembly.test.mjs`:
  - `test('danh mục: 43 loại, đủ 8 nhóm, lỗ nằm trong hộp bao, chốt / trục có độ dài')` — `PART_TYPES.length === 43`; mọi `group` thuộc `GROUPS`; mọi lỗ |p| ≤ size/2; `pin1.fastener.len === 1`.
  - `test('24 hướng xoay khác nhau, đều là phép quay (định thức 1)')`.
  - `test('đặt chi tiết đầu tiên lên bàn: đáy chạm sàn; bàn đã có chi tiết thì không đặt lên sàn nữa')` — `planFloor([], 'beam1x8', 0.3, 0.2)` → `pos [0.5, 0, 0.25]`; lần hai → `'notEmpty'`.
  - `test('gắn dầm lên lỗ dầm: chồng mặt trên, lỗ trùng nhau; xoay 4 hướng quanh trục lỗ')` — dầm 1×8 trên sàn, gắn dầm 1×4 vào lỗ 0 → lỗ bám trùng (x, y) với lỗ 0, z = 0.75; `spin` 0..3 cho 4 `rot` khác nhau.
  - `test('cắm chốt: chưa cắm thì cả hai dầm lỏng; chốt xuyên cả hai thì nối chắc')` — `fixation` trước: `loose` có cả 2 dầm; gắn `pin1` vào lỗ chung → `loose` rỗng, `links` có cặp hai dầm.
  - `test('chồng lên chi tiết khác thì từ chối (collide); chốt vào lỗ vuông thì từ chối (shape)')`.
  - `test('hai bánh răng 12 và 36 răng cách tâm 2 lỗ không bị coi là chồng')`.
  - `test('đủ 400 chi tiết thì không gắn thêm (full)')`.
  - `test('trục xuyên lỗ vuông trục ra của động cơ và lỗ giữa bánh xe thì bánh nối chắc với động cơ')`.
- [ ] **Step 2: Chạy** `node tests/assembly.test.mjs` — Expected: trượt (chưa có module).
- [ ] **Step 3: Cài đặt** `parts.js` + `assembly.js` theo Interfaces.
- [ ] **Step 4: Chạy lại** — Expected: tất cả đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: danh mục 43 linh kiện, hình học gắn vào lỗ, chốt cố định, va chạm"`

### Task 2: Kho robot v2 + chuyển bản cũ + gộp + lịch sử hoàn tác

**Files:**
- Create: `src/robot/garage.js`
- Modify: `src/robot/build.js` (`normalizeBuild` nhận cả kho v2 → đọc `.guide`), `src/lessons/progress.js` (robot dùng `normalizeGarage` / `mergeGarage`), `src/ui/main.js` (`onSave` của hướng dẫn ghi vào `garage.guide`; chỗ đọc `app.progress.robot.done` dùng `normalizeBuild`)
- Test: `tests/garage.test.mjs` (mới, thêm vào run-all `Xưởng VEX IQ: kho robot`), `tests/server.test.mjs`

**Interfaces — Produces:**
- `emptyGarage()`, `normalizeGarage(x)`, `mergeGarage(a, b)`, `MAX_ROBOTS = 5`.
- `newRobot(garage, name, now) -> garage` (tên mặc định "Robot N"; đủ 5 thì trả lại nguyên), `deleteRobot(garage, id, now)`, `renameRobot(garage, id, name, now)` (≤ 30 ký tự), `activeRobot(garage) -> robot | null`, `setParts(garage, id, parts, now) -> garage` (cắt ở `MAX_PARTS`).
- `createHistory(limit = 60) -> { push(parts), undo() -> parts | null, redo() -> parts | null, canUndo, canRedo }`.
- Chuẩn hoá: bỏ chi tiết có `type` lạ, `rot` ngoài 0..23, toạ độ không phải số hoặc |toạ độ| > 60; `id` ≤ 12 ký tự, trùng thì bỏ; `color` không thuộc `PALETTE` → màu mặc định của loại.

- [ ] **Step 1: Viết test trượt** `tests/garage.test.mjs`:
  - `test('bản cũ (lắp theo hướng dẫn) chuyển sang v2: giữ nguyên bước, cỡ bánh, dây; chưa có robot tự lắp')` — `normalizeGarage({ step: 9, wheel: 'wheelL', updatedAt: 5 })` → `v 2`, `robots []`, `guide.step 9`, `guide.wheel 'wheelL'`; `normalizeBuild(garage)` trả đúng `guide`; `simEffects` / `wheelTravel` / `iqPortsOf` cho kết quả như bản cũ.
  - `test('chuẩn hoá: bỏ chi tiết lạ / toạ độ hỏng, cắt 400 chi tiết, 5 robot, toạ độ làm tròn 1/8')`.
  - `test('gộp hai máy: mỗi robot theo bản sửa sau; robot chỉ có ở một máy vẫn giữ; hướng dẫn theo mergeBuild')`.
  - `test('thêm / xoá / đổi tên robot; robot thứ 6 không thêm được')`.
  - `test('lịch sử: hoàn tác / làm lại; thao tác mới xoá nhánh làm lại; giữ tối đa 60 bước')`.
  - Trong `tests/server.test.mjs`: `test('Xưởng VEX IQ: robot tự lắp lưu qua máy chủ và gộp theo từng robot')` — hai lần `POST /data/sync` (máy A sửa robot r1, máy B thêm robot r2 với `updatedAt` lớn hơn) → `GET /data/state` có cả r1 và r2.
- [ ] **Step 2: Chạy** `node tests/garage.test.mjs` — Expected: trượt.
- [ ] **Step 3: Cài đặt** `garage.js`; nối vào `progress.js`, `build.js`, `main.js`.
- [ ] **Step 4: Chạy** `node tests/garage.test.mjs && node tests/build.test.mjs && node tests/server.test.mjs && node tests/lessons.test.mjs` — Expected: đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: kho robot v2 (5 robot × 400 chi tiết), chuyển bản cũ, gộp hai máy, hoàn tác"`

### Task 3: Bàn lắp 3D tự do

**Files:**
- Create: `src/ui/build/freeBuildView.js` (thư viện + thanh công cụ + bảng trạng thái), `src/ui/view3d/freeBuild3d.js` (cảnh 3D; export qua `src/ui/view3d/index.js`)
- Modify: `src/ui/buildView.js` (hai thẻ **Lắp tự do** / **Lắp theo hướng dẫn**; mặc định thẻ Lắp tự do, nhớ thẻ đã chọn trong `settings.buildMode`), `src/ui/main.js` (truyền `getGarage` / `saveGarage`; hook kiểm thử), `src/ui/i18n.js` (tên 43 linh kiện, 8 nhóm, nút, thông báo — VI + EN), `src/ui/styles.css`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`CATALOG`, `planAttach`, `planFloor`, `fixation`, `worldHoles`), Task 2 (`activeRobot`, `setParts`, `newRobot`, `deleteRobot`, `createHistory`).
- `FreeBuild3D(host, { onHover(target|null), onPick(target), onFloor({ x, y }), onSelect(partId|null) })`:
  - `setParts(parts, { loose })` — dựng lại InstancedMesh theo (loại, màu); chi tiết `loose` có viền cam.
  - `setGhost(part | null, ok)` — hình mờ xanh lá khi gắn được, đỏ khi không.
  - `target` = `{ partId, hole, side }`: tia chuột trúng chi tiết → mặt bị trúng → lỗ gần nhất của chi tiết đó trên mặt ấy (không bắn tia vào từng lỗ; mức Thấp không vẽ lỗ vẫn tìm được).
  - `holeScreenPos(partId, hole) -> { x, y }` (cho kiểm thử), `stats() -> { tier, instances, drawCalls, holesDrawn }`, `destroy()`.
- `FreeBuildView(el, { getGarage(), saveGarage(g), load3D(), webgl })`:
  - Thư viện: ô tìm kiếm (theo tên VI / EN), nút nhóm, mỗi loại một ô có hình thu nhỏ (SVG đơn giản theo nhóm; đợt sau mới chụp từ mô hình 3D — ruling để máy yếu không phải dựng 43 cảnh lúc mở).
  - Thanh công cụ: Xoay (R), Lật (F), Đổi lỗ bám (H), Xoá (Delete), Hoàn tác (Ctrl+Z), Làm lại (Ctrl+Y), đếm "N / 400"; chọn robot + "Robot mới" + xoá robot.
  - Bảng trạng thái: gợi ý thao tác, cảnh báo "N chi tiết chưa cắm chốt", lý do không gắn được (`collide`, `shape`, `full`, `notEmpty`).
  - Lưu sau mỗi thao tác (gắn, xoá, hoàn tác, làm lại) qua `saveGarage`.
  - Không có WebGL: thẻ Lắp tự do báo cần WebGL; thẻ Lắp theo hướng dẫn vẫn dùng bản vẽ 2D.
- Hook kiểm thử `__robonhi.build`: `garage()`, `arm(type)`, `attach(partId, hole, opts)` (đi đúng đường `planAttach` + lưu), `floor(x, y)`, `holePos(partId, hole)`, `state()` (`{ armed, selected, parts, loose, ghostOk, stats }`).

- [ ] **Step 1: Viết test trượt** trong `tests/e2e.test.mjs`:
  - `test('xưởng tự do: chọn dầm đặt lên bàn, gắn dầm thứ hai bằng cách bấm vào lỗ, cảnh báo chưa cắm chốt, cắm chốt thì hết')` — mở xưởng (thẻ Lắp tự do mặc định), tìm "dầm" trong thư viện, bấm `beam1x8`, bấm sàn → 1 chi tiết; bấm `beam1x4`, rê chuột tới `holePos(p1, 2)` → hình mờ xanh, bấm → 2 chi tiết, `.fb-warn` ghi "2 chi tiết chưa cắm chốt"; gắn `pin1` vào lỗ chung → hết cảnh báo; chụp ảnh.
  - `test('xưởng tự do: xoay / lật / đổi lỗ bám đổi hình mờ; chỗ chồng lên chi tiết khác thì đỏ và không gắn')`.
  - `test('xưởng tự do: hoàn tác / làm lại / xoá bằng phím; tải lại trang vẫn còn robot')` — Ctrl+Z, Ctrl+Y, chọn chi tiết + Delete; reload → `garage().robots[0].parts.length` giữ nguyên.
  - `test('xưởng tự do: tối đa 5 robot; đổi robot thì bàn lắp đổi theo')`.
  - `test('xưởng tự do: máy yếu không vẽ lỗ nhưng bấm vào lỗ vẫn gắn được')` — `rn.gfx = 'low'`: `stats().holesDrawn === 0`, gắn bằng chuột vẫn thành công.
  - `test('xưởng: thẻ Lắp theo hướng dẫn vẫn như cũ')` — bài kiểm thử cũ của xưởng (2.21.0-beta.15) bấm thẻ Lắp theo hướng dẫn trước, phần còn lại giữ nguyên và vẫn đạt.
- [ ] **Step 2: Chạy** `node build.mjs && TEST_ONLY="xưởng tự do|xưởng: thẻ Lắp theo hướng dẫn|xưởng lắp ráp robot" node tests/e2e.test.mjs` — Expected: trượt.
- [ ] **Step 3: Cài đặt** theo Interfaces; CSS: thư viện cột trái (ô tìm kiếm + nút nhóm + lưới ô), bàn 3D giữa, thanh công cụ trên bàn, bảng trạng thái dưới; chế độ tối; màn hẹp: thư viện thành hàng cuộn ngang.
- [ ] **Step 4: Chạy lại** + `TEST_ONLY="xưởng|Xưởng|lắp ráp"` — Expected: đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: bàn lắp 3D tự do – thư viện, bấm vào lỗ để gắn, xoay / lật, chốt, hoàn tác, 5 robot"`

### Task 4: Phát hành 2.21.0-beta.27

- [ ] README mục beta.27 + dòng trạng thái; bump `package.json`, `package-lock.json`.
- [ ] `node build.mjs`; `npm test` — Expected: mọi nhóm đạt; bài hiệu năng đỏ thì đo lại ≥ 3 lần + A/B xen kẽ với beta.26.
- [ ] Soát mật khẩu MySQL = 0, không email người dùng, không `/data/`, `.env`, `/dist/`.
- [ ] Commit "Cố Learn 2.21.0-beta.27: Xưởng VEX IQ tự do (đợt 1)", push, khởi động lại máy chủ local.
