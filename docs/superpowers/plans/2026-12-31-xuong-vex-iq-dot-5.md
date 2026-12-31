# Xưởng VEX IQ tự do – đợt 5 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đủ khoảng 100 loại linh kiện (thêm bánh răng 24 / 48 / 72, nhông + xích, bánh xích, bánh đa hướng, khối nối, bàn xoay, bi lăn…), mẫu "Xe bánh xích", tối ưu máy yếu, dọn mã phần hướng dẫn 21 bước cũ; phát hành 2.21.0-beta.31.

**Architecture:** Linh kiện mới chỉ là mục mới trong `CATALOG` (src/robot/parts.js) + hình trong `makeGeos` (src/ui/view3d/partGeos.js). Xích / bánh xích là **liên kết giữa hai nhông** lưu trong robot như dây (`robot.chains: [{ a, b, kind: 'chain' | 'tread' }]`); `analyzeRobot` truyền chuyển động qua xích (cùng chiều, tỉ số theo số răng) và coi vòng bánh xích chạm đất như bánh xe. Máy yếu: robot trên sân gộp hình theo vật liệu; bàn lắp đã dùng InstancedMesh.

**Tech Stack:** JS thuần ES modules, Three.js 0.170 (BufferGeometryUtils.mergeGeometries), Playwright e2e, tests/lib/assert.mjs.

**Spec:** docs/superpowers/specs/2026-12-30-xuong-vex-iq-tu-do-design.md (mục 5.1 linh kiện, 5.4 truyền động, 5.7 mẫu sẵn, mục 7 đợt 5).

## Global Constraints

- Tự dựng theo kích thước; không dùng file CAD / ảnh / logo / tên thương mại của VEX.
- 1 đơn vị = 1 bước lỗ = 12,7 mm; tối đa 400 chi tiết / robot, 5 robot / em.
- Robot cũ (beta.27–30) mở được nguyên vẹn; thiếu `chains` = `[]`.
- Chạy toàn bộ `npm test` trước khi phát hành; soát mật khẩu MySQL và email trước khi đẩy GitHub.
- Không sửa src khi đang chạy toàn bộ `npm test` nền.

## Review Focus

1. Xoá một nhông đang có xích → xích của nó mất, hoàn tác thì xích quay lại (như dây).
2. Hai nhông không cùng mặt phẳng / không song song → không cho nối xích, ô chọn không liệt kê.
3. Robot chỉ có bánh xích (không bánh xe) → "Kiểm tra robot" báo chạy được, tốc độ theo nhông.
4. Máy mức Thấp với robot 300 chi tiết → số lệnh vẽ (draw calls) của bàn lắp không tăng theo số chi tiết.
5. Robot lưu từ bản cũ có `wires` nhưng không có `chains` → mở bình thường, đồng bộ không mất dây.

---

### Task 1: ~100 loại linh kiện

**Files:** Modify `src/robot/parts.js`, `src/ui/view3d/partGeos.js`, `src/ui/i18n.js` (nhóm mới), `src/ui/build/freeBuildView.js` (ảnh nhỏ thư viện cho nhóm mới); Test `tests/parts.test.mjs` (mới), đăng ký trong `tests/run-all.mjs`.

**Interfaces — Produces:** `GROUPS` thêm `'sprocket'`, `'connector'`; `func.sprocket = { teeth, pitch: 0.5 }` (bước xích 0,5 lỗ); bánh đa hướng `func.wheel = { diameter, travel, omni: true }`.

Danh sách thêm (tên vi / en trong `name`):
- Dầm: 1×1, 1×7, 1×9, 1×11, 1×14; 2×2, 2×6, 2×10, 2×20.
- Tấm: 2×2, 2×4, 2×6, 2×8, 2×10, 2×12, 4×6, 4×10, 4×16, 6×6, 6×8, 6×16.
- Ke góc 2×3, 2×6, 2×8; nhóm `connector`: khối nối góc 1×1 (lỗ 3 trục), khối nối chữ T, khớp nối trục (lỗ vuông dọc z, dài 2), bàn xoay (4×4, lỗ vuông giữa + 8 lỗ tròn).
- Chốt dài 3; cột chống 5, 6, 8; vòng đệm (lỗ tròn, dày 0,25).
- Trục dài 1, 5, 8, 10, 12; vòng chặn cao su.
- Bánh răng 24, 48, 72 răng.
- Nhóm `sprocket`: nhông 8, 16, 24, 32, 40 răng (hộp bao đường kính `teeth * 0.5 / π`, lỗ vuông giữa).
- Bánh xe: nhỏ nhất 100 mm, bánh xe to nhất 320 mm; bánh đa hướng 200 mm, 250 mm.
- Bi lăn (đỡ thân, không kéo); cảm biến con quay (`sensor: 'gyro'`).

- [ ] **Step 1: Viết test** `tests/parts.test.mjs`: `PART_TYPES.length >= 95`; mọi loại có `name.vi`, `name.en`, `group ∈ GROUPS`; mọi lỗ nằm trong hộp bao ± 0.01; mọi loại (trừ chốt / trục) gắn được vào lỗ 0 của `beam1x8` đặt trên bàn với một `anchor` nào đó (`planAttach(...).ok`); `makeGeos(false)(type)` và `makeGeos(true)(type)` trả mảng lớp không rỗng cho mọi loại (import partGeos trong Node).
- [ ] **Step 2:** Chạy `node tests/parts.test.mjs` → FAIL (thiếu loại).
- [ ] **Step 3:** Thêm các loại vào `parts.js`, hình trong `makeGeos` (nhông: bánh răng răng thưa + màu đen; đa hướng: lốp + con lăn nhỏ quanh vành; bàn xoay: đĩa 2 lớp; khối nối: hộp có lỗ 3 mặt; bi lăn: chỏm cầu kim loại), nhãn nhóm `fb.group.sprocket` "Nhông & xích" / "Sprockets & chain", `fb.group.connector` "Khối nối" / "Connectors".
- [ ] **Step 4:** `node tests/parts.test.mjs` PASS; `node tests/assembly.test.mjs`, `node tests/templates.test.mjs` PASS.
- [ ] **Step 5:** Commit.

### Task 2: Xích và bánh xích trong mô hình robot

**Files:** Modify `src/robot/garage.js`, `src/robot/analysis.js`, `src/robot/profile.js`; Test `tests/garage.test.mjs`, `tests/analysis.test.mjs`.

**Interfaces — Produces:**
- `robot.chains: [{ a: partId, b: partId, kind: 'chain'|'tread' }]`; `normalizeChains(list, parts)` bỏ mục trỏ tới chi tiết không còn / không phải nhông / trùng cặp.
- `setChains(garage, robotId, chains, now)`; `canChain(pa, pb)` trong `src/robot/assembly.js`: cùng hướng trục, lệch dọc trục < 0.3, khoảng cách tâm > tổng bán kính.
- `analyzeRobot({ parts, wires, chains })`: xích nối hai cụm quay, tỉ số `teethA / teethB` (cùng chiều). Vòng `tread` chạm đất (đáy nhông thấp hơn − 0,25 ≤ mặt đất + 0,05) coi như bánh xe với `travel = teeth * 6.35` mm của nhông được kéo; `motors[i].wheels` gồm cả id nhông kéo bánh xích; cảnh báo mới `chainGap` khi hai nhông có xích không còn `canChain`.

- [ ] **Step 1:** Test garage: robot cũ không có `chains` → `[]`; xoá nhông → xích mất; merge giữ `chains` của bản mới hơn.
- [ ] **Step 2:** Test analysis: động cơ → nhông 8 — xích — nhông 24 → bánh vừa: tỉ số 1 : 3, tốc độ = 40/3; hai bên dùng bánh xích (nhông 24, `tread`), không bánh xe → `drive.speedL == speedR > 0`, không cảnh báo `noDrive`.
- [ ] **Step 3:** Chạy → FAIL. **Step 4:** Cài đặt. **Step 5:** PASS (garage, analysis, profile, world-build, templates). **Step 6:** Commit.

### Task 3: Nối xích trong xưởng + vẽ xích 3D

**Files:** Modify `src/ui/build/freeBuildView.js` (mục "Xích" trong cột Kiểm tra robot: mỗi nhông một ô "Nối xích tới" liệt kê nhông `canChain` + ô "Xích / Bánh xích"; lịch sử hoàn tác gồm `chains`), `src/ui/view3d/freeBuild3d.js` + `src/ui/view3d/robotView.js` (vòng xích: đường bao hai vòng tròn + hai tiếp tuyến trong mặt phẳng nhông; xích = ống mảnh xám đậm, bánh xích = dải mắt hộp đen InstancedMesh), `src/robot/profile.js` (bánh xích có hình chiếu 2D), `src/ui/stage.js`; Test e2e.

- [ ] **Step 1:** e2e `xưởng tự do: nối xích hai nhông, Kiểm tra robot đổi tỉ số; xoá nhông thì xích mất, hoàn tác thì xích về; bánh xích hiện trong 3D` — dựng bằng `fbSet` (parts + wires + chains), chọn ô nối xích, kiểm `__robonhi.build.free().analysis` và `view3d.stats.chains`.
- [ ] **Step 2:** FAIL. **Step 3:** Cài đặt. **Step 4:** PASS + hồi quy `TEST_ONLY="xưởng"`. **Step 5:** Commit.

### Task 4: Mẫu "Xe bánh xích"

**Files:** Modify `src/robot/templates.js` (`TEMPLATE_IDS` thêm `'track'`, tên "Xe bánh xích" / "Tracked robot"); Test `tests/templates.test.mjs`.

- [ ] **Step 1:** Test: mẫu `track` không chi tiết lỏng, có 2 vòng `tread`, `drive.speedL == speedR > 0`, không cảnh báo, các bước phủ mọi chi tiết.
- [ ] **Step 2:** FAIL. **Step 3:** Dựng: khung xe như `driveBase` nhưng trục ra động cơ mang nhông 24, nhông 24 thứ hai trên trục tự do ở phía trước (dầm đứng hai bên làm giá trục), `chains` kiểu `tread`. `buildTemplate` trả thêm `chains`; `robotFromTemplate` lưu `chains`.
- [ ] **Step 4:** PASS (templates, garage). **Step 5:** Commit.

### Task 5: Tối ưu máy yếu

**Files:** Modify `src/ui/view3d/robotView.js` (mức Thấp: gộp mọi lớp không phải bánh / màn hình / Touch LED theo vật liệu bằng `mergeGeometries`), `src/ui/view3d/freeBuild3d.js` (`stats().calls` = `renderer.info.render.calls` của khung gần nhất); Test e2e.

- [ ] **Step 1:** e2e `xưởng máy yếu: 300 chi tiết ở mức Thấp, số lệnh vẽ bàn lắp ≤ 80; robot chuẩn trên sân mức Thấp ≤ 25 lệnh vẽ`.
- [ ] **Step 2:** FAIL (robot sân chưa gộp). **Step 3:** Cài đặt. **Step 4:** PASS. **Step 5:** Commit.

### Task 6: Dọn mã cũ + phát hành beta.31

**Files:** Delete `src/ui/view3d/buildView3d.js` (nếu chỉ phần hướng dẫn cũ dùng); Modify `src/ui/buildView.js` (bỏ `renderOldGuide`), `src/ui/view3d/robotView.js` (bỏ `buildRobot` kiểu VEX GO), `src/ui/stage.js` (bỏ phần vẽ VEX GO sau `return` sớm), `src/ui/view3d/index.js`; giữ `src/robot/build.js` phần `simEffects` / `wheelTravel` mà sân tự do và xuất IQ còn dùng. README, package.json, package-lock.json → 2.21.0-beta.31.

- [ ] **Step 1:** `grep` xác nhận không còn chỗ gọi; build; `TEST_ONLY="xưởng|robot|3D|sân"` PASS.
- [ ] **Step 2:** Toàn bộ `npm test` PASS (bài hiệu năng đỏ thì đo lại ≥ 3 lần + A/B đổi thứ tự).
- [ ] **Step 3:** Soát mật khẩu MySQL / email = 0; commit "Cố Learn 2.21.0-beta.31: Xưởng VEX IQ tự do (đợt 5)"; push; khởi động lại máy chủ local.
