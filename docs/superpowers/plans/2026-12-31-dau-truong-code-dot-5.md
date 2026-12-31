# Đấu trường Code – đợt 5: cảm giác "đã" (âm thanh, quay chậm, pháo giấy, sao, XP) + tối ưu máy yếu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm khoảnh khắc trong trận và lúc thắng thật "đã" (tiếng động, rung, bụi + vương miện khi tháp đổ, đòn cuối quay chậm, pháo giấy, sao đập xuống, thanh XP chạy, bản đồ sáng đường + vỡ ổ khoá), đồng thời giữ máy yếu mượt và đo hiệu năng.

**Architecture:** Âm thanh tự tạo bằng WebAudio trong module mới `src/ui/arena/arenaSfx.js` (một hàm thuần chọn tiếng từ sự kiện trận + bộ phát). Hiệu ứng 3D (bụi, vương miện, pháo giấy, camera quay chậm) ở `arenaView3d.js`, số hạt theo mức đồ hoạ. Trình tự thắng điều khiển ở `arenaView.js`. Bản đồ nhận thêm "ải vừa mở" để chạy hiệu ứng.

**Tech Stack:** JS ES modules, WebAudio, Three.js 0.170, CSS animation, Playwright e2e, `tests/lib/assert.mjs`.

**Spec:** docs/superpowers/specs/2026-12-30-game-vuot-ai-design.md (§5.2 phút cuối, §5.4 khoảnh khắc thưởng, §5.6 đồ hoạ theo máy, §9 đợt 5)

## Global Constraints

- Âm thanh, hình, hiệu ứng đều tự tạo; không dùng âm thanh / hình của Supercell hay game nào (spec §2).
- Theo mức đồ hoạ (spec §5.6): **Cao** hạt bụi / pháo giấy đầy đủ; **Vừa** hạt bớt một nửa; **Thấp** hạt tối thiểu, tối đa 12 quân mỗi bên, 30 khung hình/giây; tụt khung hình thì tự hạ một bậc (`reportSlow`).
- Trình tự thắng đúng thứ tự spec §5.4: quay chậm đòn cuối → pháo giấy → từng sao đập xuống kèm tiếng → XP chạy đầy thanh (có thể lên cấp) → rương → về bản đồ: đường sáng dần tới ải sau, ổ khoá vỡ.
- Phút cuối: nhạc dồn dập (spec §5.2).
- Âm thanh theo nút âm thanh chung của app (`app.settings.sound`); tắt là im hoàn toàn.
- Người dùng bật "giảm chuyển động" (`prefers-reduced-motion`) hoặc máy mức Thấp: bỏ quay chậm và rung màn hình, hiện thẳng kết quả.
- Mỗi thay đổi: toàn bộ `npm test`; README mục beta mới tiếng Việt; bump `package.json` + `package-lock.json`; soát mật khẩu / email trước khi đẩy GitHub.

## Review Focus

- Bấm "Thử lại" / "Bản đồ" ngay trong lúc quay chậm hay lúc sao đang rơi: không được hiện kết quả trận cũ đè lên trận mới, không còn tiếng của trận cũ — test trong Task 2.
- Tắt âm thanh giữa trận: tiếng phút cuối dừng ngay — test trong Task 1.
- Nhiều sự kiện cùng lúc (bầy pixel 6 con đánh tháp): tiếng không chồng chất ầm ĩ — test planner Task 1.
- Thua hoặc hoà: không quay chậm, không pháo giấy, không sao — test Task 2.
- Đang tạm dừng / đang ở màn kết quả: cảnh 3D không vẽ lại liên tục (đỡ tốn pin máy yếu) — test Task 3.

---

### Task 1: Âm thanh trận đấu

**Files:**
- Create: `src/ui/arena/arenaSfx.js`
- Modify: `src/ui/arena/arenaView.js` (gọi âm thanh trong `step()`, `answer()`, `tryDeploy()`; nút loa trên đầu trận), `src/ui/main.js` (truyền `sound: { on(), toggle() }` vào `ArenaView`), `src/ui/i18n.js`
- Test: `tests/arena-sfx.test.mjs` (mới, thêm vào `tests/run-all.mjs`), `tests/e2e.test.mjs`

**Interfaces:**
- Produces:
  - `planSfx(events, { now, last }) => { ids: string[], last }` — hàm thuần: đổi sự kiện trận (`spawn`, `hit` tháp, `towerDown`, `spell`, `heal`, `boss`, `lastMinute`) thành mã tiếng. Mỗi mã tối đa 1 lần mỗi 120 ms (`last` = {id: thời điểm}); `hit` chỉ tính khi trúng **tháp**; `spawn` / `spell` chỉ của bên em (side 0) và tiếng địch thả quân là `enemySpawn` nhỏ hơn.
  - Mã tiếng: `deploy`, `enemySpawn`, `towerHit`, `towerDown`, `zap`, `shield`, `heal`, `boss`, `lastMinute`, `correct`, `wrong`, `star`, `win`, `lose`, `chest`, `card`, `levelUp`.
  - `createArenaSfx({ enabled: () => bool }) => { play(id), startBeat(), stopBeat(), log: string[], dispose() }` — tiếng tổng hợp bằng WebAudio (dùng chung `AudioContext` qua `unlockAudio` của `src/ui/audio.js`; thêm export `audioCtx()` ở đó). `startBeat()`: nhịp trống phút cuối, nhanh dần từ 2 lên 3 nhịp/giây. `log` ghi mọi id đã gọi `play` (kể cả khi tắt tiếng thì ghi `muted:<id>`) để kiểm thử.

- [ ] **Step 1: Viết test trượt** `tests/arena-sfx.test.mjs`:
  - `test('mỗi loại sự kiện ra đúng mã tiếng; quân địch thả là enemySpawn')`.
  - `test('trúng quân không có tiếng, trúng tháp có towerHit')`.
  - `test('6 cú đánh tháp trong cùng một khung chỉ ra 1 tiếng; sau 120 ms lại kêu')`.
  - `test('phép sấm ra zap, phép khiên ra shield; hồi máu ra heal tối đa 1 lần / 120 ms')`.
  - Trong `tests/e2e.test.mjs`: `test('vượt ải: âm thanh – thả quân, trả lời đúng/sai, phút cuối có nhịp trống; tắt loa thì im và dừng nhịp')` — dùng hook `__robonhi.arena.sfx()` trả `{ log, beat }`; thả quân → log có `deploy`; `answerRight` → `correct`; `answerWrong` → `wrong`; `advance(121)` → `beat === true`; bấm `.ar-sound` → `app.settings.sound` false, `beat === false`, `play` tiếp theo ghi `muted:`.
- [ ] **Step 2: Chạy** `node tests/arena-sfx.test.mjs` — Expected: trượt vì chưa có module.
- [ ] **Step 3: Cài đặt** module + nối vào `ArenaView` (`opts.sound`), nút `.ar-sound` (biểu tượng `sound` / `mute`, `aria-pressed`), dừng nhịp trong `leave()` và khi tắt tiếng.
- [ ] **Step 4: Chạy** `node tests/arena-sfx.test.mjs && node build.mjs && TEST_ONLY="âm thanh" node tests/e2e.test.mjs` — Expected: đạt.
- [ ] **Step 5: Commit** `"Đấu trường Code: âm thanh trận đấu tự tạo, nhịp trống phút cuối, nút loa"`

### Task 2: Hiệu ứng trong trận + trình tự thắng

**Files:**
- Modify: `src/ui/view3d/arenaView3d.js` (bụi + vương miện khi tháp đổ; rung nhẹ khi tháp trúng đòn ≥ 100; pháo giấy; `focusCastle(side, sec)` cho quay chậm; `stats()` thêm `particles`, `confetti`, `slowmo`)
- Modify: `src/ui/arena/arenaView.js` (`showResult` chạy trình tự; `resultSeq` có thể huỷ), `src/ui/styles.css`, `src/ui/i18n.js`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: `planSfx` / `createArenaSfx` (Task 1); `rankOf(xp)` từ `src/lessons/progress.js`; `finishStage` trả thêm `xp: { before, after }` (main.js).
- Hạt theo mức: `PARTICLES = { high: 1, medium: 0.5, low: 0.15 }` nhân với số gốc (bụi tháp 40, pháo giấy 160); mức Thấp tối thiểu 4 hạt.
- Trình tự thắng (tổng ~3 s; các mốc ghi thành hằng số `WIN_SEQ` export để test đọc):
  1. 0 → 1,2 s: camera tiến về lâu đài địch, cảnh chạy chậm ×0,3 (chỉ vẽ, trận đã dừng), lâu đài sụp có bụi. Bỏ qua khi máy Thấp / giảm chuyển động.
  2. 1,2 s: pháo giấy + thẻ kết quả hiện.
  3. Từ 1,4 s: mỗi sao đập xuống cách 0,35 s, mỗi sao một tiếng `star` cao dần.
  4. Sau sao: thanh XP `.ar-xp` chạy từ `before` tới `after` trong 0,8 s, lên bậc thì hiện "Lên cấp: <tên bậc>!" + tiếng `levelUp`.
  5. Rồi rương hiện (đợt 4).
  - Thua / hoà: thẻ kết quả hiện ngay, tiếng `lose`, không pháo giấy, không sao, không quay chậm.
  - `open()` / `leave()` huỷ mọi hẹn giờ của trình tự cũ.

- [ ] **Step 1: Viết test trượt** trong `tests/e2e.test.mjs`:
  - `test('vượt ải: tháp đổ có bụi và vương miện; số hạt theo mức đồ hoạ')` — đặt tháp canh địch 1 máu, thả quân, chờ `towerDown`; `debug().particles > 0`; ép mức Thấp (`__robonhi.setGfx('low')` nếu có, không thì `localStorage` + reload theo cách test đồ hoạ cũ) → số hạt ≤ 6.
  - `test('vượt ải: thắng – quay chậm, pháo giấy, sao đập xuống từng cái, thanh XP chạy, rồi rương')` — dùng `winStageNow`; ngay sau khi trận kết thúc `debug().slowmo === true` và `.ar-result` chưa hiện; sau ~1,3 s `.ar-result` hiện và `debug().confetti > 0`; số `.ar-star.on.landed` tăng dần tới 3; `.ar-xp` có `data-after` lớn hơn `data-before`; `.ar-chest` hiện sau cùng.
  - `test('vượt ải: thua không quay chậm, không pháo giấy, không sao')` — đặt lâu đài em 1 máu, cho địch thắng.
  - `test('vượt ải: bấm Thử lại giữa trình tự thắng không để lại kết quả cũ')` — thắng, chờ `.ar-result`, bấm Thử lại ngay khi sao đang rơi; trận mới `over === false`, không có `.ar-result` hiện, sau 2 s vẫn không có.
  - `test('vượt ải: máy yếu / giảm chuyển động bỏ quay chậm, hiện thẳng kết quả')` — `page.emulateMedia({ reducedMotion: 'reduce' })`.
- [ ] **Step 2: Chạy** `node build.mjs && TEST_ONLY="tháp đổ có bụi|thắng – quay chậm|thua không quay|Thử lại giữa|giảm chuyển động" node tests/e2e.test.mjs` — Expected: trượt.
- [ ] **Step 3: Cài đặt** hiệu ứng 3D, trình tự thắng, CSS (sao `landed` có animation đập + nảy; `.ar-xp` thanh chạy; chữ "Lên cấp" ; tôn trọng reduced-motion), i18n `arena.levelUp`, `arena.xpGain`.
- [ ] **Step 4: Chạy lại** lệnh Step 2 + `TEST_ONLY="vượt ải|Vượt ải"` — Expected: tất cả đạt.
- [ ] **Step 5: Commit** `"Đấu trường Code: bụi + vương miện khi tháp đổ, quay chậm đòn cuối, pháo giấy, sao đập xuống, thanh XP"`

### Task 3: Bản đồ ăn mừng, nút quay lại, máy yếu, đo hiệu năng

**Files:**
- Modify: `src/ui/arena/mapView.js` (`show(arenas, { focusChapter, justOpened })` — `justOpened: { chapter, stage }` chạy hiệu ứng: đoạn đường tới ải đó sáng dần 0,8 s, ổ khoá vỡ thành mảnh, ải nhấp nháy)
- Modify: `src/ui/main.js` (nhớ ải vừa mở từ `finishStage`; nút quay lại của trình duyệt khi đang trong trận → về bản đồ, lần nữa → trang chủ)
- Modify: `src/ui/arena/deckView.js` (Enter / Space chọn thẻ — sửa việc nhỏ của đợt 4)
- Modify: `src/ui/arena/arenaView.js` (đang tạm dừng hoặc thẻ kết quả đã hiện xong trình tự: không gọi `view.render` mỗi khung — chỉ vẽ lại khi có thay đổi (đổi cỡ, đổi ngôn ngữ, pháo giấy còn bay); đếm số lần vẽ trong `debug().renders`)
- Test: `tests/e2e.test.mjs`

- [ ] **Step 1: Viết test trượt:**
  - `test('vượt ải: thắng rồi về bản đồ – đường sáng tới ải sau, ổ khoá vỡ')` — thắng ải 1, bấm "Bản đồ"; `.am-stage[data-stage="2"]` có class `just-opened`, có `.am-lockbreak`; sau 1,5 s class được gỡ.
  - `test('vượt ải: nút quay lại của trình duyệt – trong trận về bản đồ, lần nữa về trang chủ')`.
  - `test('vượt ải: màn Bộ bài dùng được bằng bàn phím')` — Tab tới thẻ, Enter chọn, Tab tới ô, Enter → bộ bài đổi.
  - `test('vượt ải: tạm dừng thì cảnh 3D không vẽ lại liên tục')` — tạm dừng, đọc `renders`, chờ 1 s, tăng ≤ 3.
  - `test('vượt ải: hiệu năng mức Thấp – tối đa 30 khung/giây, ≤ 12 quân mỗi bên, không bóng đổ, độ nét 1×')` — ép mức Thấp, thả 20 quân mỗi bên qua `debugSet`, đo 3 s: trung vị khoảng cách khung ≥ 30 ms, `units ≤ 24`, `shadows === false`, `pixelRatio === 1`; in số khung/giây và draw calls ra log.
- [ ] **Step 2: Chạy** các test trên — Expected: trượt.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy lại** + `TEST_ONLY="vượt ải|Vượt ải"` — Expected: đạt.
- [ ] **Step 5: Commit** `"Đấu trường Code: bản đồ sáng đường + vỡ ổ khoá, nút quay lại về bản đồ, bàn phím ở Bộ bài, đỡ tốn pin khi tạm dừng"`

### Task 4: Phát hành 2.21.0-beta.26

- [ ] README mục beta.26 + dòng trạng thái; bump `package.json`, `package-lock.json`.
- [ ] `node build.mjs`; `npm test` — Expected: mọi nhóm đạt; bài hiệu năng đỏ thì đo lại ≥ 3 lần + A/B xen kẽ với beta.25.
- [ ] Soát mật khẩu MySQL = 0, không email người dùng, không `/data/`, `.env`, `/dist/`.
- [ ] Commit "Cố Learn 2.21.0-beta.26: Vượt ải – âm thanh, quay chậm, pháo giấy, bản đồ ăn mừng (đợt 5)", push, khởi động lại máy chủ local.
