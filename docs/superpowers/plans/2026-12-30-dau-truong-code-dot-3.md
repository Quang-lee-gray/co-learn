# Đấu trường Code — đợt 3: bản đồ ải, mở khoá, ải trùm, bật / tắt theo lớp — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi chương thành một đấu trường 10 ải trên bản đồ đường uốn khúc; ải mở lần lượt, sao được lưu và đồng bộ; ải 5 / 10 là ải trùm có quân trùm; thầy cô / quản trị bật hoặc tắt game cho từng lớp.

**Architecture:** Luật bản đồ là hàm thuần trong `src/arena/map.js`, đọc sao từ khoá mới `progress.arena.stages` (normalize / merge trong `src/lessons/progress.js`, máy chủ gộp tiến độ như cũ). Quân trùm là 2 loại quân chỉ địch có, máy địch thả theo "đợt trùm" giờ cố định. Màn bản đồ `src/ui/arena/mapView.js` dùng chung khung `#arena` với màn trận; trận báo kết quả qua `opts.onFinish` để `main.js` ghi sao và lưu. Cờ lớp là cột mới `classes.arena_on` (migration 0007), đi theo `GET /me` như `unlockAll`.

**Tech Stack:** JS thuần + esbuild, Three.js 0.170 (gói view3d), Node test runner riêng (`tests/lib/assert.mjs`), Playwright e2e, MySQL / bộ nhớ (máy chủ).

**Spec:** docs/superpowers/specs/2026-12-30-game-vuot-ai-design.md (§5.1, §5.2, §5.3, §5.7, §5.8 mục 3, §6)

## Global Constraints

- Mỗi chương là một đấu trường gồm 10 ải: Robotics 4 đấu trường (chương 1–4), Scratch 3 (21–23), Python 5 (31–35).
- Ải 5 là ải trùm nhỏ, ải 10 là ải trùm lớn: máy địch mạnh hơn và có quân trùm. Trùm lớn tên **Vua Bọ Lỗi**.
- Bản đồ là một con đường uốn khúc. Ải đã qua hiện số sao; ải kế tiếp nhấp nháy; ải chưa mở có ổ khoá.
- Ải mở lần lượt. Đấu trường của chương N mở khi đã qua ải 10 của đấu trường trước **và** đã hoàn thành ít nhất 1 bài học của chương N.
- Thầy cô / quản trị bật hoặc tắt game cho từng lớp. Mặc định bật; tắt thì thẻ "Vượt ải" ẩn với học sinh lớp đó.
- Sao: ★1 thắng; ★2 thắng và đúng ≥ 70%; ★3 thắng, đúng ≥ 85% và không mất tháp (đã có `starsFor`).
- Cân chỉnh: ải 1 dễ thắng (giữ test "cân bằng ải 1"), ải trùm cần ≥ 75% câu đúng.
- Lưu: khoá `arena` trong tài liệu `progress` của mỗi level; `normalizeProgress` lọc giá trị lạ; `mergeProgress` lấy số sao lớn hơn.
- Hình, tên quân trùm tự nghĩ, khác hẳn Clash Royale. Không chép tên / hình / âm thanh của game nào.
- Migration chỉ thêm: một `ALTER TABLE … ADD` mỗi file. Quyền kiểm ở máy chủ.
- Mọi chữ hiện ra có cả tiếng Việt và tiếng Anh (`src/ui/i18n.js`).
- Chạy toàn bộ `npm test` sau khi xong; soát mật khẩu MySQL và email cá nhân trước mỗi lần đẩy GitHub (kho công khai).

## Review Focus

1. Hai máy cùng chơi rồi đồng bộ (hoặc máy chủ gộp bản cũ hơn): sao một ải không bao giờ giảm → test merge ở Task 1 + test máy chủ ở Task 3.
2. Chơi lại ải đã 3 sao mà chỉ được 1 sao / thua: sao giữ nguyên, không khoá lại ải sau → test `recordStage` ở Task 1.
3. Tài liệu tiến độ cũ chưa có khoá `arena`, hoặc có khoá rác (`"99-0": 7`, chuỗi, mảng): mở app không lỗi, rác bị bỏ → test normalize ở Task 1.
4. Thầy cô tắt game khi em đang ở trang chủ: lần làm mới thông tin tài khoản kế tiếp thì nút ẩn; gọi mở game (phím tắt / lịch sử trình duyệt) cũng không vào được → e2e ở Task 4.
5. Đổi VI / EN khi đang ở bản đồ: nhãn đấu trường, lý do khoá, nhãn trợ năng của ô ải đổi theo; ô khoá là nút bị vô hiệu có `aria-label` → e2e ở Task 4.

---

### Task 1: Luật bản đồ + lưu sao ải

**Files:**
- Create: `src/arena/map.js`
- Modify: `src/lessons/progress.js` (emptyProgress, normalizeProgress, mergeProgress)
- Create: `tests/arena-map.test.mjs`; Modify: `tests/run-all.mjs` (thêm `'Game vượt ải: bản đồ ải'` sau nhóm câu hỏi)

**Interfaces:**
- Produces (`src/arena/map.js`):
  - `STAGES = 10`
  - `stageKind(stage: number) -> 'normal' | 'mini' | 'boss'` (5 → mini, 10 → boss)
  - `stageKey(chapter, stage) -> "<chapter>-<stage>"`
  - `mapState({ chapters: number[], stars: {[key]: 0..3}, lessonsDone: {[chapter]: number}, staff = false }) -> Arena[]`,
    `Arena = { chapter, open: bool, lock: null | 'prev' | 'lesson', stars: tổng sao, stages: [{ stage, kind, stars, open, next: bool }] }`.
    `next` = ải mở đầu tiên chưa có sao (chỉ một ải trên toàn bản đồ). `staff` = tài khoản thầy cô: mọi đấu trường / ải mở.
    Đấu trường đầu tiên cũng cần ≥ 1 bài của chương đó (lock `'lesson'`).
  - `recordStage(progress, chapter, stage, stars) -> { stars: sao sau khi ghi, improved: bool, firstClear: bool }` — giữ số lớn hơn, `stars <= 0` không ghi gì, đặt `progress.updatedAt`.
  - `nextStage(arenas, chapter, stage) -> { chapter, stage } | null` — ải ngay sau nếu đã mở (ải 10 → ải 1 đấu trường sau nếu mở).
- Produces (`progress`): `progress.arena = { stages: { "<ch>-<st>": 1..3 } }`. Khoá hợp lệ `/^\d{1,2}-(10|[1-9])$/`, sao số nguyên 1..3; mọi thứ khác bị bỏ.

- [ ] **Step 1: Viết test** trong `tests/arena-map.test.mjs`:
  - `stageKind`: `[1,4,5,6,9,10].map(stageKind)` → `['normal','normal','mini','normal','normal','boss']`.
  - `mapState({ chapters: [31,32], stars: {}, lessonsDone: {} })` → đấu trường 31 `open:false, lock:'lesson'`; 32 `lock:'prev'`.
  - `lessonsDone: {31: 1}` → 31 mở, chỉ ải 1 mở và `next`; ải 2..10 đóng.
  - `stars: {'31-1': 2}` → ải 2 mở và là `next`; tổng sao đấu trường 31 = 2.
  - Đủ 10 ải chương 31 có sao, `lessonsDone: {31: 1}` → 32 vẫn `lock:'lesson'`; thêm `32: 1` → 32 mở.
  - `staff: true`, không sao không bài → mọi ải mở, không `next` khoá.
  - `recordStage` (Review Focus 2): ghi 3 rồi 1 → còn 3, `improved:false`; ghi 0 → không có khoá; lần đầu → `firstClear:true`.
  - `nextStage`: (31,3) → (31,4); (31,10) khi 32 khoá → `null`; khi 32 mở → (32,1).
  - normalize (Review Focus 3): `normalizeProgress({ xp: 0 })` có `arena.stages = {}`; `{ arena: { stages: { '31-1': 2, '99-0': 7, 'x': 1, '32-2': 9, '33-3': '2', '34-1': 0 } } }` → `{ '31-1': 2, '32-2': 3, '33-3': 2 }` (sao kẹp vào 1..3, chuỗi số được nhận, khoá sai và sao 0 bị bỏ); `{ arena: [] }` → `stages = {}`.
  - merge (Review Focus 1): `mergeProgress({arena:{stages:{'31-1':3,'31-2':1}}}, {arena:{stages:{'31-1':1,'31-3':2}}})` → `{ '31-1':3, '31-2':1, '31-3':2 }`.
- [ ] **Step 2:** `node tests/arena-map.test.mjs` → FAIL (chưa có `src/arena/map.js`).
- [ ] **Step 3:** Viết `src/arena/map.js` và phần `arena` trong progress.js theo Interfaces.
- [ ] **Step 4:** `node tests/arena-map.test.mjs` → đạt hết; `node tests/lessons.test.mjs` và `node tests/server.test.mjs` vẫn đạt (normalize dùng chung).
- [ ] **Step 5: Commit** `Đấu trường Code: luật bản đồ 10 ải mỗi chương, lưu và gộp sao ải`.

### Task 2: Ải trùm và quân trùm

**Files:**
- Modify: `src/arena/units.js`, `src/arena/enemy.js`, `src/arena/battle.js`, `src/ui/view3d/arenaView3d.js` (`unitGeometry`)
- Test: `tests/arena.test.mjs`

**Interfaces:**
- Produces (`units.js`): 2 quân chỉ địch có, `enemyOnly: true`, có `name` + `bug` như quân khác:
  - `bigbug` — **Bọ Khổng lồ** / *Giant Bug* (trùm nhỏ): to, chậm, cận chiến, đánh mọi mục tiêu.
  - `kingbug` — **Vua Bọ Lỗi** / *Bug King* (trùm lớn): to nhất, đánh lan.
  - `PLAYER_UNIT_IDS = UNIT_IDS.filter((k) => !UNITS[k].enemyOnly)`; bộ bài / thẻ của em chỉ lấy từ đây.
- Produces (`enemy.js`): `enemyPlan(stage)` thêm `kind: stageKind(stage)` và `bossWaves: [{ at: giây, unit }]`
  — mini: `[{ at: 45, unit: 'bigbug' }]`; boss: `[{ at: 30, unit: 'bigbug' }, { at: 110, unit: 'kingbug' }]`; thường: `[]`.
  Ải trùm hồi năng lượng nhanh hơn ải thường cùng số thứ tự (hệ số do người làm cân chỉnh).
- Produces (`battle.js`): tới giờ `at`, địch thả quân trùm miễn phí ở giữa nửa sân địch (x = 9, y = 26) và đẩy sự kiện `{ t: 'boss', unit, side: 1 }` qua `drainEvents`.
- Chỉ số cụ thể (máu, sát thương, tốc độ, hệ số hồi): người làm chọn sao cho các test cân bằng bên dưới đạt; ghi số đã chọn vào ghi chú đầu `units.js`.

- [ ] **Step 1: Viết test** trong `tests/arena.test.mjs` (dùng `botPlay(stage, rate, seed)` đã có):
  - `enemyPlan(5).kind === 'mini'`, `enemyPlan(10).bossWaves.map((w) => w.unit)` = `['bigbug','kingbug']`, `enemyPlan(3).bossWaves` = `[]`.
  - Ải 10, chạy tới giây 111 (địch bật): có sự kiện `boss` cho `bigbug` sau giây 30 và `kingbug` sau giây 110, mỗi cái đúng một lần.
  - `PLAYER_UNIT_IDS` không chứa `bigbug` / `kingbug`; `createBattle({stage:10}).hand` không chứa chúng.
  - **Cân bằng ải trùm** (10 hạt giống): ải 10 đúng 85% thắng ≥ 7/10; đúng 60% thắng ≤ 3/10. Ải 5 đúng 75% thắng ≥ 6/10.
  - Giữ nguyên test "cân bằng ải 1" (đúng 60% thắng ≥ 8/10, đúng 20% thắng ≤ 3/10).
- [ ] **Step 2:** `node tests/arena.test.mjs` → FAIL ở các test mới.
- [ ] **Step 3:** Thêm quân trùm, đợt trùm, sự kiện `boss`; hình 3D của 2 quân trùm trong `unitGeometry` (khối bọ to, râu, vương miện cho Vua Bọ Lỗi; màu tím đội địch). Cân chỉnh tới khi các test cân bằng đạt.
- [ ] **Step 4:** `node tests/arena.test.mjs` → đạt hết; `TEST_ONLY="vượt ải" node tests/e2e.test.mjs` vẫn đạt (sau `node build.mjs`).
- [ ] **Step 5: Commit** `Đấu trường Code: ải trùm nhỏ / trùm lớn với Bọ Khổng lồ và Vua Bọ Lỗi`.

### Task 3: Bật / tắt game theo lớp (máy chủ)

**Files:**
- Create: `server/migrations/0007_class_arena_on.sql` — `ALTER TABLE classes ADD COLUMN arena_on BOOLEAN NOT NULL DEFAULT TRUE;` (+ một dòng chú thích bản 2.21.0-beta.24)
- Modify: `server/api/classes.mjs` (`classRow`, `POST /classes`, `PATCH /classes/:id`), `server/api/auth.mjs` (`meInfo`)
- Test: `tests/server.test.mjs`

**Interfaces:**
- Produces: lớp có `arenaOn: boolean` trong `classRow`; `POST /classes` nhận `arenaOn` (mặc định `true`); `PATCH` nhận `arenaOn` — giáo viên được đổi cho lớp mình (thêm vào danh sách khoá được phép cạnh `unlockAll` / `unlocked`).
- Produces: `GET /me` của học sinh có `arenaOn` (`true` khi chưa vào lớp nào).

- [ ] **Step 1: Viết test** trong `tests/server.test.mjs`:
  - Lớp mới: `arenaOn === true`; học sinh lớp đó `GET /me` → `arenaOn === true`.
  - Giáo viên phụ trách `PATCH { arenaOn: false }` → 200, `class.arenaOn === false`; học sinh `GET /me` → `false`.
  - Giáo viên không phụ trách → 404; học sinh `PATCH` → 403.
  - Học sinh chưa vào lớp: `arenaOn === true`.
  - (Review Focus 1) Học sinh gửi tiến độ có `arena.stages {'31-1': 3}`, rồi gửi bản cũ hơn `{'31-1': 1}` → tiến độ trên máy chủ vẫn `3`.
- [ ] **Step 2:** `node tests/server.test.mjs` → FAIL.
- [ ] **Step 3:** Migration + API theo Interfaces; nhật ký thay đổi lớp ghi trường `arenaOn` như `unlockAll`.
- [ ] **Step 4:** `node tests/server.test.mjs` → đạt hết (cả test migration hiện có).
- [ ] **Step 5: Commit** `Máy chủ: thầy cô bật / tắt Vượt ải cho từng lớp (classes.arena_on)`.

### Task 4: Màn bản đồ, luồng chơi, nút bật / tắt cho thầy cô

**Files:**
- Create: `src/ui/arena/mapView.js`
- Modify: `src/ui/arena/arenaView.js`, `src/ui/main.js`, `src/ui/home.js`, `src/ui/admin/classesTab.js`, `src/ui/admin/auditTab.js`, `src/ui/i18n.js`, `src/ui/styles.css`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: `mapState`, `recordStage`, `nextStage`, `stageKind` (Task 1); sự kiện `boss` (Task 2); `arenaOn` trên `app.user` (Task 3).
- Produces (`mapView.js`): `class ArenaMapView { constructor(root, { onPlay(chapter, stage), onHome() }); show(arenas, { lang, focusChapter }); dispose() }`.
  - Hàng chọn đấu trường (tên chương + tổng sao /30, ổ khoá + lý do nếu khoá: "Qua ải 10 đấu trường trước" / "Học xong 1 bài của chương này").
  - Đường uốn khúc SVG 10 ô; mỗi ô là `<button class="am-stage" data-stage>`: số ải, 0–3 sao, ổ khoá (nút `disabled` + `aria-label` có "đã khoá"), ô `next` nhấp nháy; ô 5 / 10 to hơn có biểu tượng trùm.
- Produces (`arenaView.js`): bỏ ô chọn chương tạm thời (đợt 2); `opts.onFinish({ chapter, stage, result, stars }) -> { next: {chapter, stage} | null, needLesson: number | null }` gọi **đúng một lần** khi trận kết thúc; thẻ kết quả có nút "Ải tiếp" (khi `next`), "Thử lại", "Bản đồ"; nút góc trái đầu trận về bản đồ (`opts.onMap`). Ải trùm: băng rôn "Ải trùm!" lúc vào trận và "<tên trùm> xuất hiện!" khi có sự kiện `boss`.
- Produces (`main.js`): `showArena({ chapter })` mở **bản đồ** (chọn sẵn đấu trường của bài đang học); `playStage(chapter, stage)`; ghi sao bằng `recordStage` rồi `saveProgress` (thầy cô không lưu); không vào được khi `app.user.role === 'student' && app.user.arenaOn === false`; `refreshUser` so sánh thêm `arenaOn`. Hook kiểm thử: `__robonhi.arena.map()` → `mapState` hiện tại, `__robonhi.arena.play(chapter, stage)` mở thẳng trận (bỏ qua khoá, chỉ để kiểm thử).
- Produces (`home.js`): nút "Vượt ải" ẩn khi học sinh có `arenaOn === false`.
- Produces (`classesTab.js`): mỗi thẻ lớp có ô "Cho chơi Vượt ải" (`data-arena="<id>"`) → `PATCH { arenaOn }`, báo toast.

- [ ] **Step 1: Viết e2e** (thay test "chọn chương trong trận" của đợt 2; helper `openArena` chuyển sang `__robonhi.arena.play(chapter, 1)` để các test trận cũ không phụ thuộc khoá):
  - `vượt ải: bản đồ — học sinh mới thấy đấu trường khoá vì chưa học bài; học xong bài 1 thì ải 1 mở và nhấp nháy` — bấm `.hero-arena` → `.am-stage[data-stage="1"]` `disabled`; giải bài đầu (`solveCurrentLesson`) → về trang chủ → vào lại: ải 1 bấm được và có lớp `next`, ải 2 `disabled`.
  - `vượt ải: thắng ải 1 thì lưu sao, ải 2 mở; tải lại trang vẫn còn` — `play(31,1)`, `set({ energy: 10, hp: { side: 1, key: 'castle', hp: 1 } })`, thả quân tới khi thắng → thẻ kết quả có "Ải tiếp"; `__robonhi.progress().arena.stages['31-1'] >= 1`; tải lại → `map()` cho ải 2 `open`.
  - `vượt ải: ải trùm hiện băng rôn trùm` — `play(31,10)`, `advance(31)` → `.ar-banner` có tên "Bọ Khổng lồ".
  - `vượt ải: thầy cô tắt game cho lớp thì nút Vượt ải ẩn` (Review Focus 4) — học sinh trong lớp đang ở trang chủ thấy `.hero-arena`; giáo viên `PATCH { arenaOn: false }`; em vào một bài rồi về trang chủ (làm mới tài khoản) → không còn `.hero-arena`; `__robonhi.arena.state()` sau khi gọi `showArena` vẫn không ở màn arena.
  - `vượt ải: đổi VI / EN ở bản đồ đổi nhãn` (Review Focus 5) — nhãn `.am-arena` và `aria-label` của ô khoá đổi sang tiếng Anh.
  - `quản trị: thẻ lớp có ô "Cho chơi Vượt ải"` — bỏ chọn → toast thành công, `GET /classes` trả `arenaOn:false`.
- [ ] **Step 2:** `node build.mjs && TEST_ONLY="vượt ải|Cho chơi Vượt ải" node tests/e2e.test.mjs` → FAIL ở các test mới.
- [ ] **Step 3:** Viết `mapView.js`, sửa ArenaView / main / home / classesTab / auditTab / i18n (vi + en) / CSS theo Interfaces. Bản đồ hợp màn hẹp (đường dọc khi ≤ 700 px).
- [ ] **Step 4:** Chạy lại lệnh Step 2 → mọi test "vượt ải" (cũ + mới) và test lớp đạt.
- [ ] **Step 5: Commit** `Đấu trường Code: bản đồ ải, ải tiếp / thử lại / bản đồ, thầy cô bật tắt theo lớp`.

### Task 5: Phát hành 2.21.0-beta.24

**Files:** `package.json`, `package-lock.json` (dòng 3, 9), `README.md`.

- [ ] **Step 1:** Nâng phiên bản 2.21.0-beta.24; README thêm mục beta.24 (tiếng Việt: bản đồ ải, mở khoá, ải trùm, bật / tắt theo lớp; bỏ ô chọn chương tạm) và sửa dòng **Trạng thái**.
- [ ] **Step 2:** `node build.mjs`, chạy toàn bộ `npm test` ra file. Expected: mọi nhóm đạt. Bài đo hiệu năng trượt → đo lại ≥ 3 lần xen kẽ với bản beta.23 (`1cb191c`) trong worktree có junction `node_modules` + `data`.
- [ ] **Step 3:** Soát: mật khẩu MySQL 0 lần; không có email cá nhân; không có `data/`, `.env`, `dist/`.
- [ ] **Step 4:** Commit `Cố Learn 2.21.0-beta.24: Vượt ải – bản đồ ải, ải trùm, bật tắt theo lớp (đợt 3)`, `git push origin main`, `git ls-remote origin main` = HEAD.
- [ ] **Step 5:** Khởi động lại máy chủ local (migration 0007 chạy khi khởi động, có sao lưu trước).
