# Xưởng VEX IQ tự do – đợt 4: robot chuẩn kiểu VEX IQ + mẫu sẵn + hướng dẫn lắp mới

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Robot trong bài tập (2D + 3D) đổi sang hình VEX IQ dựng bằng chính thư viện linh kiện của xưởng; xưởng có mẫu sẵn và phần "Lắp theo hướng dẫn" dùng linh kiện + bàn lắp 3D mới.

**Architecture:** Mẫu robot là danh sách chi tiết dựng bằng `planFloor` / `planAttach` (thuần, `src/robot/templates.js`), có các bước lắp. Sân 2D vẽ robot chuẩn bằng hình chiếu (`buildProfile(...).shape`) của mẫu "Robot chuẩn"; sân 3D dựng robot từ hình 3D của từng linh kiện (dùng chung với bàn lắp). Mô phỏng của robot chuẩn không đổi (`world.build = null`).

**Tech Stack:** JS thuần, Three.js 0.170, esbuild, Playwright.

**Spec:** docs/superpowers/specs/2026-12-30-xuong-vex-iq-tu-do-design.md (mục 5.5, 5.6)

## Global Constraints
- Kích thước va chạm và con số mô phỏng của robot chuẩn giữ nguyên: 108 bài + lời giải mẫu vẫn chấm đúng.
- Không dùng file CAD / ảnh / logo của VEX; tự dựng.
- Mức đồ hoạ Thấp: vật liệu thường, không bóng, không vẽ lỗ.
- Mỗi em tối đa 5 robot, 400 chi tiết mỗi robot.
- Chạy đủ `npm test` trước khi phát hành; soát mật khẩu / email trước khi đẩy.

## Review Focus
- Mở bài học sau khi xem robot em lắp: robot chuẩn phải hiện lại đúng hình VEX IQ (không còn hình robot em lắp).
- Sân có vật (đĩa / khối): robot chuẩn vẫn có tay kẹp / nam châm thấy được.
- Kho đã đủ 5 robot mà bấm "Mẫu sẵn" / hoàn thành hướng dẫn: báo đầy, không mất dữ liệu.
- Máy yếu (mức Thấp): robot chuẩn 3D vẫn vẽ được, nhẹ.
- Dữ liệu hướng dẫn cũ (21 bước, `progress.robot.guide`) vẫn đọc được, không làm hỏng kho.

---

### Task 1: Mẫu robot (thuần)
**Files:** Create `src/robot/builder.js` (chuyển `makeBuilder` + `attachFacing` từ `tests/lib/robotFixtures.mjs`), `src/robot/templates.js`; Modify `tests/lib/robotFixtures.mjs` (dùng lại builder); Test `tests/templates.test.mjs`.
**Interfaces:**
- `TEMPLATE_IDS = ['std', 'drive', 'lift']`; `templateName(id, lang)`.
- `buildTemplate(id)` → `{ parts, wires, steps: [[partId…]…] }` (mỗi bước = 1 chi tiết chính + chốt / trục của nó; nối các bước lại = đủ chi tiết, đúng thứ tự gắn được).
- `std`: tấm 6×12, bộ não, 2 động cơ + 2 bánh vừa, cảm biến màu ở mũi (mặt dưới), nút đệm ở mũi, Touch LED trên thân; dây: trái 1, phải 6, màu 3, Touch LED 2, nút đệm 8 (khớp `IQ_DEFAULT_PORTS`).
- `drive`: khung xe 2 bánh (tấm + bộ não + 2 động cơ + 2 bánh), dây 1 / 6.
- `lift`: `drive` + động cơ thứ ba trên thân, trục + thanh dầm làm tay nâng; dây động cơ tay 4.
- [ ] Test trượt: mỗi mẫu không có chi tiết rời / chưa chốt, có bộ não, hai bên cùng 40 cm/s; `std` có `go.eye`, `go.bumper`, `go.ledBumper`, hồ sơ `eye.fwd > 0`; `lift` có `go.claw`; bước lắp phủ đủ chi tiết, không trùng; hình chiếu `std` nằm trong vòng tròn bán kính 11 cm.
- [ ] Cài đặt; test đạt; `tests/analysis|profile|garage|world-build` vẫn đạt; commit.

### Task 2: Mẫu sẵn + hướng dẫn lắp mới trong xưởng
**Files:** Modify `src/ui/build/freeBuildView.js`, `src/ui/buildView.js`, `src/robot/garage.js` (`guide2`), `src/ui/main.js`, `src/ui/i18n.js`, `src/ui/styles.css`, `src/ui/view3d/freeBuild3d.js` (hình mờ nhiều chi tiết); Test `tests/garage.test.mjs`, `tests/e2e.test.mjs`.
**Interfaces:**
- Thanh Lắp tự do có ô "Mẫu sẵn" (`select.fb-template`): chọn mẫu → robot mới mang tên mẫu (đủ 5 robot thì nút tắt + lời nhắc).
- Thẻ "Lắp theo hướng dẫn" thay bằng hướng dẫn mới trên bàn lắp 3D: chọn mẫu, mỗi bước hiện hình mờ xanh của các chi tiết của bước, nút "Gắn bước này" (hoặc bấm vào hình mờ), Lùi bước; tiến độ `garage.guide2 = { template, step }` (gộp hai máy: bước lớn hơn). Xong: "Lưu thành robot của em" → robot mới trong kho + "Chạy thử".
- Dữ liệu cũ `garage.guide` giữ nguyên (không còn giao diện); `simEffects` cũ chỉ còn áp khi đã xong hướng dẫn cũ.
- [ ] Test trượt (garage `guide2` normalize / merge; e2e "mẫu sẵn tạo robot", "hướng dẫn mới lắp Robot chuẩn từng bước rồi lưu + Chạy thử"); thay bài e2e hướng dẫn 21 bước cũ.
- [ ] Cài đặt; test đạt; commit.

### Task 3: Robot chuẩn kiểu VEX IQ trên sân 2D / 3D
**Files:** Create `src/ui/view3d/partGeos.js` (chuyển `makeGeos`, `partMatrix` từ `freeBuild3d.js`, thêm `robotModel(parts, {low, env})`); Modify `src/ui/view3d/freeBuild3d.js`, `src/ui/view3d/robotView.js`, `src/ui/stage.js`, `src/ui/main.js`; Test `tests/e2e.test.mjs`.
**Interfaces:**
- 2D: `stage.stdShape` = hình chiếu mẫu `std`; robot chuẩn vẽ bằng `drawBuilt` + màn hình + LED (Touch LED) + nam châm khi sân có vật.
- 3D: robot chuẩn = linh kiện của mẫu `std` (bánh quay theo quãng đường, màn hình bộ não hiện chữ / hình, Touch LED sáng theo lệnh, tay kẹp khi sân có vật); robot em lắp cũng dựng bằng linh kiện thật thay cho khối hộp. `stats().model` = `'std'` | `'custom'`, `stats().parts`.
- [ ] Test trượt (e2e: bài học → `stats().model === 'std'` và `parts` = số chi tiết mẫu; sân 2D `stdShape`; robot em lắp → `'custom'`).
- [ ] Cài đặt; chạy `TEST_ONLY="robot|3D|sân|bài học|xưởng"`; commit.

### Task 4: Phát hành 2.21.0-beta.30
- [ ] README mục beta.30 + dòng trạng thái; bump version; `node build.mjs`; `npm test` (hiệu năng đỏ → đo lại ≥ 3 lần + A/B).
- [ ] Soát mật khẩu MySQL = 0, không email, không `/data/`, `.env`, `/dist/`; commit "Cố Learn 2.21.0-beta.30: Xưởng VEX IQ tự do (đợt 4)"; push; khởi động lại máy chủ local.
