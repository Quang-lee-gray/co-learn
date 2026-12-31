# Xưởng VEX IQ tự do – đợt 3: robot em lắp ra sân chạy thử — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Robot em lắp trong Xưởng tự do chạy được trên sân Dự án theo đúng cấu tạo (tốc độ từng bên, đi cong, quay vòng, đứng yên, cảm biến ở chỗ gắn thật, có / không tay kẹp), lái bằng bảng Lái robot hoặc chương trình khối, hiện đúng hình robot em lắp (2D chiếu từ trên xuống, 3D bằng hộp đơn giản), và nút "VEX IQ" lấy cổng / bánh / tỉ số từ robot đó.

**Architecture:** `src/robot/profile.js` (thuần) đổi kết quả `analyzeRobot` thành "hồ sơ chạy" `{ kL, kR, drive, eye, bumper, ledBumper, claw, shape }`. `World.setBuild(profile)` dùng hồ sơ trong `step()` (mô hình hai bánh vi sai) và `sensorPoint()`; `robotApi` báo lỗi dễ hiểu khi thiếu thiết bị. Giao diện: nút "Chạy thử" trong xưởng mở Dự án với robot em lắp; ô chọn robot ở đầu sân (chỉ ở Dự án Level 1); sân 2D / 3D vẽ hình robot từ `shape`. Bài học (`gradeLesson()`) luôn dùng robot chuẩn.

**Tech Stack:** JS thuần, Three.js (gói view3d), Playwright e2e.

**Spec:** docs/superpowers/specs/2026-12-30-xuong-vex-iq-tu-do-design.md (§5.3, §5.4)

## Global Constraints
- Bài học được chấm (`gradeLesson()`) **luôn** dùng robot chuẩn: không đổi tốc độ, cảm biến, hình.
- Robot chuẩn = bánh 200 mm, tỉ số 1 : 1 = 40 cm/s ⇒ hệ số 1 (giữ đúng `ROBOT.maxSpeed` hiện có).
- Chỉ thiết bị **đã cắm dây** mới hoạt động (động cơ chưa cắm dây không quay).
- Câu báo lỗi tiếng Việt / Anh qua i18n; không dùng tên / ảnh / logo của VEX ngoài tên khối VEXcode GO đã có.
- Máy yếu: hình 3D robot em lắp ≤ 1 lần gọi vẽ cho mỗi màu (InstancedMesh hoặc gộp hình).
- Không đổi định dạng dự án / tiến độ (chọn robot lưu trong `settings`).

## Review Focus
1. Robot không có động cơ kéo bánh nào (hoặc chưa cắm dây) mà chạy "lái tới 50 cm" → robot đứng yên, lệnh kết thúc ngay kèm thông báo, chương trình không treo.
2. Chỉ một bên có động cơ → "lái tới" làm robot đi vòng tròn; "quay 90°" vẫn quay được (chậm hơn).
3. Em đang ở bài học thì không có ô chọn robot và robot vẫn là robot chuẩn kể cả khi `settings.playRobot` đang trỏ robot em lắp.
4. Robot em lắp bị xoá trong xưởng trong khi `settings.playRobot` vẫn trỏ tới nó → Dự án quay về robot chuẩn, không lỗi.
5. Hai bên lệch tốc độ, "lái tới 50 cm" → quãng đi được theo trung bình hai bên ≈ 50 cm (lệnh kết thúc), hướng cuối lệch về bên chậm.

---

### Task 1: Hồ sơ chạy từ cấu tạo (thuần)

**Files:**
- Create: `src/robot/profile.js`
- Test: `tests/profile.test.mjs` (thêm vào `tests/run-all.mjs`: `Xưởng VEX IQ: hồ sơ chạy thử`)

**Interfaces — Produces:**
- `STD_SPEED = 40` (cm/s của robot chuẩn), `UNIT_CM = 1.27`.
- `buildProfile({ parts, wires }) -> { kL, kR, drive: 'both' | 'left' | 'right' | 'none', eye: { fwd, side } | null, bumper: bool, ledBumper: bool, claw: bool, shape: [{ x, y, w, l, z, h, color, round }] }`
  - `kL / kR` = trung bình tốc độ các động cơ kéo bánh **đã cắm dây** bên đó / 40; không có thì 0.
  - `eye` từ cảm biến màu đã cắm dây đầu tiên: `fwd` = (tâm y thân − y cảm biến) × 1,27 cm (phía trước là −y), `side` = (x cảm biến − tâm x thân) × 1,27 cm (phải là dương). Tâm thân = tâm hộp bao các chi tiết thân.
  - `shape`: mỗi chi tiết thường của thân → hộp chiếu (cm, so với tâm thân; x phải, y **trước**), `color` hex từ PALETTE, `round` cho bánh / bánh răng.
- `profileOf(garage, robotId) -> profile | null` (null khi robot không có hoặc không có chi tiết).

- [ ] **Step 1: Test trượt** `tests/profile.test.mjs`:
  - `test('robot mẫu cắm dây đủ: kL = kR = 1, drive both, chưa có cảm biến màu')`
  - `test('bánh răng 12 → 36 bên phải: kR ≈ 0,33, kL = 1')`
  - `test('chưa cắm dây động cơ phải → drive left, kR = 0; không cắm gì → none')`
  - `test('cảm biến màu gắn ở mũi tấm: eye.fwd > 0 và gần giữa; Touch LED cắm dây → ledBumper')`
  - `test('shape: mỗi chi tiết thân một hộp, toạ độ quanh 0, bánh xe round')`
- [ ] **Step 2:** `node tests/profile.test.mjs` → trượt (chưa có module).
- [ ] **Step 3:** Cài đặt `profile.js` (dùng `analyzeRobot`, `partBox`, `PALETTE`).
- [ ] **Step 4:** chạy lại → đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: hồ sơ chạy thử từ cấu tạo robot"`

### Task 2: Sân mô phỏng chạy theo hồ sơ + lỗi thiếu thiết bị

**Files:**
- Modify: `src/engine/world.js` (`setBuild`, `step`, `sensorPoint`), `src/runtime/robotApi.js` (lỗi thiếu thiết bị), `src/ui/i18n.js`
- Test: `tests/world-build.test.mjs` (thêm vào run-all: `Xưởng VEX IQ: sân chạy theo cấu tạo`)

**Interfaces:**
- `World.setBuild(profile | null)` — giữ qua `reset()`; `world.build` đọc được.
- Mô hình hai bánh (khi có hồ sơ): vận tốc mỗi bên = vận tốc lệnh × k bên đó; tiến = trung bình; quay (độ / nhịp) = (vL − vR) / TRACK_CM × 180/π, `TRACK_CM = 20`. Áp cho `move`, `drive`, `tank`, `follow`. `turn` / `spin`: tốc độ quay × (kL + kR) / 2. `drive === 'none'`: lệnh đi / quay kết thúc ngay với kết quả `'noDrive'` và sự kiện `{ type: 'no_drive' }`. Đi cong thì không "snap" về điểm đích.
- `sensorPoint()` dùng `eye.fwd / eye.side` khi có hồ sơ.
- `robotApi`: khi có hồ sơ mà thiếu thiết bị → ném lỗi khoá i18n `err.noEye` / `err.noBumper` / `err.noClaw` ("Robot của em chưa có cảm biến màu (hoặc chưa cắm dây)"…).

- [ ] **Step 1: Test trượt** `tests/world-build.test.mjs`:
  - `test('không hồ sơ: đi 50 cm như cũ (robot chuẩn)')`
  - `test('hồ sơ kL = kR = 0,5: đi 50 cm vẫn tới nơi nhưng mất gấp đôi số nhịp')`
  - `test('kL = 1, kR = 0,5: đi 50 cm thì hướng lệch sang phải (bên chậm), lệnh vẫn kết thúc')`
  - `test('chỉ bên trái (kR = 0): lái liên tục thì robot đi vòng tròn, quay 90° vẫn xong')`
  - `test('drive none: lệnh đi kết thúc ngay, robot đứng yên, có sự kiện no_drive')`
  - `test('cảm biến màu ở hông phải: sensorPoint lệch phải so với tâm')`
  - `test('robotApi: thiếu cảm biến màu / tay kẹp thì báo lỗi dễ hiểu')`
- [ ] **Step 2:** chạy → trượt.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** chạy lại + `node tests/world.test.mjs` (hoặc nhóm sân hiện có) → đạt, không đổi hành vi robot chuẩn.
- [ ] **Step 5: Commit** `"Sân robot: chạy theo cấu tạo robot em lắp – tốc độ từng bên, đi cong, quay vòng, cảm biến ở chỗ gắn thật"`

### Task 3: Chạy thử trong Dự án + hình robot em lắp + xuất VEX IQ

**Files:**
- Modify: `src/ui/build/freeBuildView.js` (nút `data-fb="try"`), `src/ui/buildView.js` (truyền `onTryFree`), `src/ui/main.js` (chọn robot, áp hồ sơ khi `!gradeLesson()`, xuất IQ), `src/ui/stage.js` (vẽ `shape` 2D), `src/ui/view3d/robotView.js` (hình 3D từ `shape`), `public/index.html` (ô `#robotPick`), `src/ui/i18n.js`, `src/ui/styles.css`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- `settings.playRobot`: `'std'` (mặc định) hoặc id robot trong kho. Hồ sơ dùng khi: Level 1, không phải bài học, robot còn tồn tại và có chi tiết.
- `#robotPick` (select, cạnh ô chọn sân, ẩn trong bài học): "Robot chuẩn" + tên các robot trong kho.
- Nút "Chạy thử" trong thanh xưởng tự do: đặt `playRobot` = robot đang mở rồi `openFreePlay()`.
- `stage.setBuildShape(shape | null)`; `RobotView.setBuildShape(shape | null)`.
- Xuất IQ: robot em lắp (có bộ não) → cổng từ dây (`left` = động cơ kéo trái đầu tiên, `right`, `optical`, `touchled`, `bumper`, `claw` = động cơ phụ), `wheelTravel` = travel × num / den của động cơ trái (làm tròn).
- Hook `__robonhi.playRobot()` → `{ id, profile }`.

- [ ] **Step 1: Test trượt** (e2e):
  - `test('xưởng tự do: Chạy thử mở Dự án với robot em lắp; bánh răng 1 : 3 bên phải thì lái tới đi cong; bài học vẫn dùng robot chuẩn')`
  - `test('xưởng tự do: robot thiếu cảm biến màu chạy khối Eye thì báo "chưa có cảm biến màu"; xuất VEX IQ dùng cổng đã cắm')`
- [ ] **Step 2:** `node build.mjs && TEST_ONLY="xưởng tự do" node tests/e2e.test.mjs` → 2 bài mới trượt.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** chạy lại `TEST_ONLY="xưởng|sân robot|Lái robot"` → đạt.
- [ ] **Step 5: Commit** `"Xưởng VEX IQ: Chạy thử robot em lắp trên sân Dự án, hình 2D / 3D theo robot, xuất VEX IQ theo cổng đã cắm"`

### Task 4: Phát hành 2.21.0-beta.29
- [ ] README mục beta.29 + dòng trạng thái; bump version.
- [ ] `node build.mjs`; `npm test` — mọi nhóm đạt (hiệu năng đỏ → đo lại ≥ 3 lần + A/B).
- [ ] Soát mật khẩu MySQL = 0, không email người dùng, không `/data/`, `.env`, `/dist/`.
- [ ] Commit "Cố Learn 2.21.0-beta.29: Xưởng VEX IQ tự do (đợt 3)", push, khởi động lại máy chủ local.
