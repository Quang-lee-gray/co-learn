# Xưởng VEX IQ tự do – đợt 2: phân tích cấu tạo, bảng "Kiểm tra robot", nối dây — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Máy hiểu robot em lắp (thân robot, chi tiết rời, động cơ nào kéo bánh nào, tỉ số truyền, bên trái / phải, tốc độ, cảm biến), em cắm dây từng thiết bị vào cổng 1–12 của bộ não, và bảng "Kiểm tra robot" liệt kê tất cả kèm cảnh báo.

**Architecture:** Phân tích thuần trong `src/robot/analysis.js` (dùng `fixation` / `worldHoles` của đợt 1): đồ thị nối → thân robot; lần truyền động từ trục ra động cơ qua trục (lỗ vuông) và cặp bánh răng ăn khớp tới bánh xe; ánh xạ sang thiết bị khối GO. Dây lưu ở `robot.wires` của kho v2 (`src/robot/garage.js`). Giao diện: cột phải mới trong `src/ui/build/freeBuildView.js` + ống dây trong `src/ui/view3d/freeBuild3d.js`.

**Tech Stack:** JS ES modules, Three.js 0.170 (TubeGeometry), Playwright e2e, `tests/lib/assert.mjs`.

**Spec:** docs/superpowers/specs/2026-12-30-xuong-vex-iq-tu-do-design.md (§5.3 máy hiểu robot, §5.7 lưu, §5.9 đợt 2)

## Global Constraints

- Đồ thị nối: chi tiết là đỉnh, chốt / trục xuyên qua lỗ trùng là cạnh; khối chứa bộ não là "thân robot", phần không nối vào thân thì báo "rời ra" (spec §5.3).
- Truyền động: từ trục ra động cơ qua trục và cặp bánh răng ăn khớp (khoảng cách tâm khớp số răng) tới bánh xe → tỉ số truyền + đường kính bánh; bánh bên trái / phải tâm robot quyết định bên của động cơ (spec §5.3). Nhông xích để đợt 5 (chưa có linh kiện).
- Bảng "Kiểm tra robot": số động cơ, cổng, bên trái / phải, tỉ số, cỡ bánh, tốc độ tối đa (cm/s) = vòng quay động cơ × tỉ số × chu vi bánh, cảm biến + cổng; cảnh báo: chi tiết chưa cố định, động cơ chưa cắm dây, thiếu động cơ một bên, hai bên lệch tốc độ, robot không có bánh chạm đất (spec §5.3).
- Ánh xạ khối GO: hai bên động cơ → hệ truyền động; cảm biến màu → Eye Sensor; nút đệm / Touch LED → Bumper / LED Bumper; động cơ thêm (không nối bánh) → tay kẹp (spec §5.3). Đợt này chỉ hiện ra; đợt 3 mới dùng khi chạy.
- `robot.wires = { partId: port }`, cổng 1–12, mỗi cổng một thiết bị (spec §5.7). Động cơ VEX IQ: 120 vòng/phút (ruling: số liệu công khai của Smart Motor; spec §6 để người làm chọn).
- Robot tự lắp không ảnh hưởng chấm bài; thẻ Lắp theo hướng dẫn không đổi (spec §2).
- Mỗi thay đổi: toàn bộ `npm test`; README mục beta mới; bump `package.json` + `package-lock.json`; soát mật khẩu / email trước khi đẩy GitHub; khởi động lại máy chủ local (code máy chủ dùng `normalizeGarage`).

## Review Focus

- Em xoá một động cơ đã cắm dây rồi bấm hoàn tác: động cơ quay lại **cùng dây cũ** — test Task 2 (lịch sử lưu cả dây).
- Hai máy cắm hai thiết bị khác nhau vào cùng một cổng rồi đồng bộ: sau gộp mỗi cổng chỉ còn một thiết bị, không lỗi — test Task 2.
- Robot chưa có bộ não: bảng không cho cắm dây, ghi "Gắn bộ não để cắm dây" — test Task 3.
- Robot 400 chi tiết: phân tích xong dưới 200 ms để rê chuột không giật — test Task 1.
- Bánh xe gắn thẳng vào trục ra động cơ mà **không có trục**: không tính là được kéo (động cơ thành "không nối bánh") và có cảnh báo dễ hiểu — test Task 1.

---

### Task 1: Phân tích cấu tạo (thuần) + bộ robot mẫu cho kiểm thử

**Files:**
- Create: `src/robot/analysis.js`, `tests/lib/robotFixtures.mjs`
- Test: `tests/analysis.test.mjs` (mới, thêm vào `tests/run-all.mjs`: `Xưởng VEX IQ: phân tích cấu tạo`)

**Interfaces — Produces:**
- `MOTOR_RPM = 120`.
- `analyzeRobot({ parts, wires }) -> {`
  - `brain: id | null`, `body: id[]` (chi tiết thường thuộc thân), `detached: id[]` (chi tiết thường nối với nhau nhưng không nối vào thân), `loose: id[]` (từ `fixation`),
  - `motors: [{ id, n, port, role: 'drive' | 'aux', side: 'left' | 'right' | null, wheels: id[], diameter, travel, ratio: { num, den }, speed }]` — `n` = số thứ tự động cơ (1, 2, … theo thứ tự trong `parts`), `speed` cm/s làm tròn 1 chữ số,
  - `sensors: [{ id, kind: 'optical' | 'distance' | 'bumper' | 'touchled', port }]`,
  - `drive: { left: id[], right: id[], speedL, speedR }`,
  - `go: { drive: bool, eye: id | null, bumper: id | null, ledBumper: id | null, distance: id | null, claw: id | null }` (chỉ tính thiết bị đã cắm dây),
  - `warnings: [{ code, ids?: id[], n? }]` — code: `'loose' | 'detached' | 'noBrain' | 'motorNoWire' | 'sensorNoWire' | 'noDrive' | 'oneSide' | 'speedMismatch' | 'noGround' | 'wheelNoShaft'` `}`.
- Quy tắc:
  - Trục ăn khớp quay: trục (`fastener.kind === 'axle'`) xuyên **lỗ vuông** của chi tiết nào thì chi tiết đó quay cùng trục (động cơ: lỗ trục ra; bánh xe, bánh răng, vòng chặn).
  - Hai bánh răng ăn khớp: trục song song, lệch dọc trục < 0,3, khoảng cách tâm = (răng₁ + răng₂) / 24 ± 0,1. Tỉ số nhân thêm răng chủ động / răng bị động.
  - Bánh xe chạm đất: đáy hộp bao cách điểm thấp nhất của thân < 0,05.
  - Bên: tâm x các bánh của động cơ so với tâm x hộp bao của thân; lệch < 0,25 → `null`.
  - `speedMismatch` khi hai bên lệch > 10 %. `wheelNoShaft`: bánh xe chạm lỗ trục ra động cơ nhưng không có trục xuyên cả hai.
- `tests/lib/robotFixtures.mjs`: `driveBot({ wheel = 'wheelM', gears = false } = {}) -> { parts, ids: { brain, plate, motorL, motorR, wheelL, wheelR } }` — dựng **chỉ bằng `planFloor` / `planAttach`** (tấm 6×12 trên bàn, bộ não + 2 động cơ ghim bằng chốt từ mặt dưới tấm, trục + bánh ở trục ra hướng ra hai bên); `gears: true` thêm cặp bánh răng 12 → 36 cho bên phải.

- [ ] **Step 1: Viết test trượt** `tests/analysis.test.mjs`:
  - `test('robot 2 động cơ: thân đủ, mỗi bên một động cơ kéo bánh 200 mm, tỉ số 1 : 1, 40 cm/s')` — `driveBot()`; `body.length === số chi tiết thường`, `detached []`, `loose []`; motorL `side 'left'`, motorR `'right'`; `ratio {num:1,den:1}`, `travel 200`, `speed 40`; cảnh báo chỉ có `motorNoWire` (2 id).
  - `test('cắm dây: hết cảnh báo, khối GO có hệ truyền động; chưa có cảm biến màu thì eye = null')`.
  - `test('bánh răng 12 → 36: tỉ số 1 : 3, tốc độ 13,3 cm/s, hai bên lệch tốc độ')`.
  - `test('chỉ một bên có động cơ kéo bánh → oneSide; động cơ không nối bánh là tay kẹp')`.
  - `test('bánh xe không chạm đất → noGround; bánh đặt sát trục ra mà không có trục → wheelNoShaft')`.
  - `test('cụm chi tiết ghim với nhau nhưng không nối vào thân → detached; không có bộ não → noBrain')`.
  - `test('cảm biến màu + Touch LED cắm dây → eye / ledBumper; chưa cắm → sensorNoWire')`.
  - `test('robot 400 chi tiết phân tích dưới 200 ms')`.
- [ ] **Step 2: Chạy** `node tests/analysis.test.mjs` — Expected: trượt (chưa có module).
- [ ] **Step 3: Cài đặt** `analysis.js` + `robotFixtures.mjs`.
- [ ] **Step 4: Chạy lại** + `node tests/assembly.test.mjs` — Expected: đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: phân tích cấu tạo – thân robot, truyền động qua trục và bánh răng, bên trái / phải, tốc độ, cảnh báo"`

### Task 2: Dây trong kho robot + lịch sử lưu cả dây

**Files:**
- Modify: `src/robot/garage.js`
- Test: `tests/garage.test.mjs`

**Interfaces — Produces:**
- `setWires(garage, id, wires, now) -> garage`; `setWire(garage, id, partId, port | null, now) -> garage` — cắm vào cổng đang có thiết bị khác thì thiết bị kia bị rút dây.
- Chuẩn hoá robot: chỉ giữ dây của chi tiết **có trong robot và là thiết bị** (`func.motor` hoặc `func.sensor`); trùng cổng thì giữ thiết bị có id nhỏ hơn (theo thứ tự chuỗi).
- `createHistory` không đổi; FreeBuildView đẩy `{ parts, wires }` (Task 3).

- [ ] **Step 1: Viết test trượt** trong `tests/garage.test.mjs`:
  - `test('dây: chỉ thiết bị có trong robot, mỗi cổng một thiết bị; cắm cổng đã dùng thì thiết bị cũ bị rút')`.
  - `test('xoá động cơ thì dây của nó mất; gộp hai máy cắm trùng cổng còn một thiết bị')`.
- [ ] **Step 2: Chạy** `node tests/garage.test.mjs` — Expected: trượt.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy** `node tests/garage.test.mjs && node tests/server.test.mjs` — Expected: đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: dây cắm vào cổng bộ não trong kho robot"`

### Task 3: Bảng "Kiểm tra robot" + nối dây + ống dây 3D

**Files:**
- Modify: `src/ui/build/freeBuildView.js` (cột phải `.fb-side`), `src/ui/view3d/freeBuild3d.js` (`setWires`), `src/ui/i18n.js`, `src/ui/styles.css`, `src/ui/main.js` (hook `build.setParts`)
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: Task 1 `analyzeRobot`, Task 2 `setWire`.
- Cột phải `.fb-side` (màn hẹp: xuống dưới bàn lắp):
  - `.fb-check-sum`: "Thân robot: N chi tiết", tốc độ tối đa trái / phải.
  - `.fb-dev` mỗi thiết bị một dòng (`data-part`): tên ("Động cơ 1", "Cảm biến màu"…), với động cơ thêm bên / bánh / tỉ số / tốc độ hoặc "không nối bánh — dùng làm tay kẹp"; `<select class="fb-port" data-part>` "Chưa cắm" + Cổng 1–12. Bấm dòng → chọn chi tiết đó trong 3D.
  - `.fb-go`: khối lệnh dùng được — Lái, Eye Sensor, Bumper, LED Bumper, Tay kẹp (có / chưa có).
  - `.fb-warns`: mỗi cảnh báo một dòng.
  - Không có bộ não: các ô cổng bị tắt, dòng "Gắn bộ não để cắm dây".
- `FreeBuild3D.setWires([{ from: [x,y,z], to: [x,y,z], color }])` — ống cong từ thiết bị tới cổng trên bộ não (cổng 1–6 cạnh trái, 7–12 cạnh phải của bộ não); `stats().wires`.
- Lịch sử đẩy `{ parts, wires }`; hoàn tác trả cả hai.
- Hook `__robonhi.build.setParts(parts)` (đi qua `commit`, cho kiểm thử dựng nhanh robot mẫu).

- [ ] **Step 1: Viết test trượt** trong `tests/e2e.test.mjs` (robot mẫu tính bằng `driveBot()` ở Node rồi đưa vào trang):
  - `test('xưởng tự do: bảng Kiểm tra robot – 2 động cơ trái / phải, cắm dây hết cảnh báo, ống dây 3D, tải lại còn dây')` — trước khi cắm: `.fb-warns` có "chưa cắm dây"; chọn cổng 1 / 6; `.fb-warns` không còn dòng động cơ; `.fb-check-sum` có "40 cm/s"; `stats().wires === 2`; cắm động cơ phải vào cổng 1 → động cơ trái thành "Chưa cắm"; reload → dây còn; chụp ảnh.
  - `test('xưởng tự do: xoá bánh bên phải → thiếu động cơ một bên; hoàn tác thì động cơ quay lại với dây cũ')`.
  - `test('xưởng tự do: chưa có bộ não thì không cắm dây được')`.
- [ ] **Step 2: Chạy** `node build.mjs && TEST_ONLY="xưởng tự do" node tests/e2e.test.mjs` — Expected: 3 bài mới trượt, 5 bài cũ đạt.
- [ ] **Step 3: Cài đặt** theo Interfaces.
- [ ] **Step 4: Chạy lại** `TEST_ONLY="xưởng" node tests/e2e.test.mjs` — Expected: đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: bảng Kiểm tra robot, nối dây vào cổng, ống dây 3D"`

### Task 4: Phát hành 2.21.0-beta.28

- [ ] README mục beta.28 + dòng trạng thái; bump `package.json`, `package-lock.json`.
- [ ] `node build.mjs`; `npm test` — Expected: mọi nhóm đạt; bài hiệu năng đỏ thì đo lại ≥ 3 lần + A/B xen kẽ với beta.27.
- [ ] Soát mật khẩu MySQL = 0, không email người dùng, không `/data/`, `.env`, `/dist/`.
- [ ] Commit "Cố Learn 2.21.0-beta.28: Xưởng VEX IQ tự do (đợt 2)", push, khởi động lại máy chủ local.
