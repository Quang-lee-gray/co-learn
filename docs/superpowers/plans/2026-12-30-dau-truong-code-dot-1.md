# Đấu trường Code – Đợt 1: trận đấu chơi được — Kế hoạch làm

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Học sinh Level 3 (Python) bấm "Vượt ải" ở trang chủ, chơi một trận đấu tháp 3D 3 phút với máy: giải câu Python chương 1 để có năng lượng, thả 6 loại quân, thắng / thua / hoà, có sao, tự điều chỉnh theo mức đồ hoạ.

**Architecture:** Luật trận đấu là các hàm thuần trong `src/arena/` (bước thời gian cố định 0,1 s, tất định theo hạt giống) nên kiểm thử bằng Node như các phần khác. Câu hỏi tự sinh từ mẫu và lấy đáp án bằng `runOnce` (bộ chạy Python thật của Level 3). Phần vẽ 3D nằm trong gói `view3d.js` nạp khi cần (`ArenaView3D`). Phần khung trang, thẻ, ô câu hỏi, vòng lặp khung hình nằm trong gói chính (`src/ui/arena/arenaView.js`).

**Tech Stack:** JS thuần + esbuild, Three.js 0.170 (gói `view3d.js`), Playwright e2e, bộ kiểm thử `tests/lib/assert.mjs`.

**Spec:** [docs/superpowers/specs/2026-12-30-game-vuot-ai-design.md](../specs/2026-12-30-game-vuot-ai-design.md) — đợt 1 của §5.8.

## Global Constraints

- Không sao chép Clash Royale: không tên game, tên / hình / dáng nhân vật, tháp, sân, biểu tượng, âm thanh của Supercell. Chỉ giữ bố cục thể loại: sân dọc, sông có 2 cầu, 3 tháp mỗi bên, hàng thẻ, thanh năng lượng.
- Không mua, không quảng cáo, không hẹn giờ chờ, không phạt mất tiến độ khi thua ("Thử lại", không mất gì).
- Câu hỏi không bao giờ có đáp án sai: đáp án đúng luôn lấy từ chạy thật bằng `runOnce`.
- Game không làm phần học chính chậm đi: Three.js chỉ trong `view3d.js`, nạp khi bấm "Vượt ải".
- Mức đồ hoạ: Cao = bóng đổ mềm, độ nét tới 2×, khử răng cưa; Vừa = bóng đơn giản, độ nét 1,5×; Thấp = không bóng, độ nét 1×, tối đa 12 quân mỗi bên, giới hạn 30 khung hình/giây; đang chơi mà giật thì gọi `reportSlow()`.
- Không có WebGL: báo "Máy này chưa chơi được Vượt ải" kèm gợi ý.
- Góc sức khỏe nhắc nghỉ phải dừng được trận.
- Song ngữ vi / en cho mọi chữ hiện lên.
- Hình, quân, tháp dựng bằng code (low-poly hoạt hình), không tải tài nguyên ngoài.
- Thời gian trận 3:00; năng lượng 0–10; câu đúng +3, chuỗi x2 +4, từ x3 +5; tự hồi +1 mỗi 6 s, phút cuối gấp đôi (+1 mỗi 3 s); câu sai không cộng, khoá ô câu hỏi 2 s rồi hiện đáp án đúng + một dòng giải thích; câu hết giờ (10–30 s) thì đổi câu, không thưởng.
- Sao: ★1 thắng; ★2 thắng và đúng ≥ 70% số câu; ★3 thắng, đúng ≥ 85% và không mất tháp nào.
- Ải 1: máy địch chậm đủ để em thắng khi đúng khoảng 60% số câu.
- Quy trình dự án: bản `2.21.0-beta.22` + nhật ký thay đổi tiếng Việt trong README; chạy **toàn bộ** `npm test` (không build / sửa src khi nó đang chạy); soát mật khẩu + thông tin cá nhân rồi commit + push lên GitHub; chưa đưa lên VPS.

## Review Focus

1. **Rời trận giữa chừng** (nút Về, nút back của trình duyệt, đổi môn, đăng xuất) rồi vào lại nhiều lần: vòng lặp dừng, WebGL được giải phóng (trình duyệt chỉ cho ~16 ngữ cảnh), vào lại vẫn chạy. → e2e ở Task 6 (vào / ra 5 lần).
2. **Tab bị ẩn hoặc lời nhắc nghỉ bật lên giữa trận:** đồng hồ trận đứng yên; quay lại không "chạy bù" một lèo hàng trăm bước. → test `advanceClock` ở Task 1 + e2e lời nhắc nghỉ ở Task 6.
3. **Bấm thả quân dồn dập khi thiếu năng lượng / bấm đáp án khi ô đang khoá:** năng lượng không âm, thẻ xoay vòng đúng, đáp án bị bỏ qua khi khoá. → test ở Task 1 và Task 3.
4. **Đổi cỡ cửa sổ / xoay điện thoại giữa trận:** sân vẽ lại đúng tỉ lệ, chạm vào đâu quân rơi đúng chỗ đó. → e2e ở Task 6 (đổi viewport rồi thả quân theo `screenOf`).
5. **Đổi ngôn ngữ VI/EN giữa trận:** câu hỏi, tên thẻ đổi chữ mà trận không bị reset. → e2e ở Task 6.

---

## Cấu trúc file

| File | Việc |
|---|---|
| `src/arena/units.js` (mới) | Chỉ số 6 quân + tháp, tên vi/en của quân ta và Bọ Lỗi |
| `src/arena/battle.js` (mới) | Luật trận: sân, tháp, năng lượng, thả quân, di chuyển, đánh, thắng/thua, sao, sự kiện |
| `src/arena/enemy.js` (mới) | Máy địch: nhịp và cách thả quân theo số ải |
| `src/arena/quiz.js` (mới) | Điều khiển câu hỏi: chuỗi đúng, khoá 2 s, hết giờ, không lặp câu |
| `src/arena/questions/python1.js` (mới) | Mẫu câu hỏi Python chương 1, đáp án bằng `runOnce` |
| `src/view3d/arenaScene.js` (mới) | Toán thuần: toạ độ sân → 3D, khung camera |
| `src/ui/view3d/arenaView3d.js` (mới) | Vẽ 3D bằng Three.js; đăng ký trong `src/ui/view3d/index.js` |
| `src/ui/arena/arenaView.js` (mới) | Khung trang, thẻ, ô câu hỏi, vòng lặp, tạm dừng, kết quả |
| `public/index.html`, `src/ui/main.js`, `src/ui/home.js`, `src/ui/i18n.js`, `src/ui/styles.css` | Gắn vào app |
| `tests/arena.test.mjs` (mới), `tests/view3d.test.mjs`, `tests/e2e.test.mjs`, `tests/run-all.mjs`, `tests/lib/browser.mjs` | Kiểm thử |

Toạ độ sân dùng chung mọi task: **ô** (tile), `x` 0–18 từ trái sang phải, `y` 0–32 từ sau lưng em tới sau lưng địch. Sông `y ∈ [15.5, 16.5]`; cầu trái `x ∈ [2.5, 4.5]`, cầu phải `x ∈ [13.5, 15.5]`. Bên em `side = 0`, địch `side = 1`; điểm của địch là ảnh gương `y' = 32 − y`.

---

### Task 1: Luật trận đấu (`units.js`, `battle.js`)

**Files:**
- Create: `src/arena/units.js`, `src/arena/battle.js`
- Test: `tests/arena.test.mjs` (mới); thêm `['Game vượt ải: trận đấu, câu hỏi', ['tests/arena.test.mjs']]` vào `tests/run-all.mjs` ngay sau "Xưởng lắp ráp robot"

**Interfaces:**
- Produces:
  - `UNITS: Record<UnitId, UnitDef>` với `UnitId = 'knight'|'archer'|'shield'|'mage'|'pixels'|'cart'`; `UnitDef = { id, cost, count, hp, dmg, rate, range, speed, splash, targets: 'any'|'towers', radius, name: {vi,en}, bug: {vi,en} }`.
  - `TOWERS = { guard: { hp, dmg, rate, range, radius }, castle: {…} }`, `TOWER_POS = [{ key: 'left'|'right'|'castle', x, y }]` (bên em; địch là gương).
  - `DECK1 = ['knight','archer','pixels','mage','cart','shield']`.
  - `createBattle({ seed, stage = 1, deck = DECK1 }) -> Battle`.
  - `stepBattle(b, dt = 0.1)`; `deploy(b, side, handIndex, x, y) -> { ok, reason?: 'energy'|'zone'|'over' }` (bên địch gọi với `handIndex` là chỉ số trong `b.enemy.hand`).
  - `addEnergy(b, side, n)`; `endState(b) -> null | { result: 'win'|'lose'|'draw', crowns: [c0, c1], stars }`; `starsFor({ win, asked, correct, towersLost }) -> 0..3`.
  - `drainEvents(b) -> Event[]`, `Event = { t: 'spawn'|'hit'|'death'|'towerDown'|'lastMinute', … }`.
  - `advanceClock(acc, realDt, step = 0.1) -> { steps, acc }`.
  - `Battle = { time, duration: 180, energy: [e0, e1], hand: [4 UnitId], next: UnitId, units: Unit[], towers: Tower[], events, rngState, enemy, over }`; `Unit = { uid, kind, side, x, y, hp, maxHp, state: 'walk'|'attack', target, cd }`; `Tower = { key, side, x, y, hp, maxHp, alive }`.

- [ ] **Step 1: Viết test hỏng** trong `tests/arena.test.mjs` (dùng `test / eq / ok / near / run`):
  - `'trận mới: 3:00, mỗi bên 2 tháp canh + 1 lâu đài, năng lượng 5, trên tay 4 thẻ + thẻ tiếp'` — `b.duration === 180`, `b.towers.length === 6`, `b.energy` là `[5, 5]`, `b.hand.length === 4`, `b.next` là thẻ thứ 5 của bộ.
  - `'tự hồi +1 mỗi 6 s, phút cuối +1 mỗi 3 s, không quá 10'` — bước 60 lần × 0,1 s thì `b.energy[0]` từ 5 lên 6; đặt `b.time = 120` rồi bước 30 lần thì +1; `addEnergy(b, 0, 99)` thì còn 10.
  - `'thả quân: trừ năng lượng, thẻ dùng rồi đổi bằng thẻ tiếp, thẻ cũ xuống cuối hàng chờ'` — `deploy(b, 0, 0, 9, 5)` ok, năng lượng giảm đúng `UNITS[k].cost`, `b.hand[0]` bằng `next` cũ.
  - `'không đủ năng lượng / ngoài nửa sân của mình / trận đã xong thì không thả, năng lượng không bao giờ âm'` — `reason` lần lượt `'energy'`, `'zone'` (y = 20), `'over'`; thả 5 lần liền với năng lượng 5 thì chỉ lần đầu ok và `b.energy[0] >= 0`.
  - `'Bầy Pixel ra 6 con, Cung thủ ra 2'` — đếm `b.units` theo `kind`.
  - `'quân qua sông bằng cầu gần nhất rồi đánh tháp cùng làn'` — một `knight` thả ở (3.5, 10), không có địch chặn: sau 40 s có sự kiện `hit` vào tháp `left` của địch, và mọi vị trí đã đi qua với `15.5 < y < 16.5` đều có `x ∈ [2.5, 4.5]`.
  - `'Robot Khiên và Xe Lệnh chỉ nhắm tháp, bỏ qua quân'`.
  - `'phá lâu đài là thắng ngay; hết giờ thì so vương miện (tháp canh 1, lâu đài 3); bằng nhau là hoà'` — đặt `hp` tháp trực tiếp rồi gọi `endState`.
  - `'sao: ★1 thắng, ★2 ≥ 70% đúng, ★3 ≥ 85% đúng và không mất tháp; thua là 0; chưa hỏi câu nào thì tính 0%'` — `starsFor({win:true, asked:10, correct:7, towersLost:1}) === 2`; `(…correct:9, towersLost:0) === 3`; `(…correct:9, towersLost:1) === 2`; `(asked:0) === 1`.
  - `'cùng hạt giống thì trận giống hệt'` — hai trận cùng `seed`, cùng lệnh, sau 90 s `JSON.stringify(units)` bằng nhau.
  - `'đồng hồ: tab ẩn 60 s quay lại không chạy bù quá 3 bước'` — `advanceClock(0, 60).steps <= 3`; `advanceClock(0.05, 0.07)` cho `steps === 1`, `acc ≈ 0.02`.

- [ ] **Step 2: Chạy test để thấy hỏng**
  Run: `node tests/arena.test.mjs` · Expected: FAIL, lỗi không tìm thấy module `../src/arena/battle.js`.

- [ ] **Step 3: Viết `src/arena/units.js`** với chỉ số khởi điểm sau (cân lại ở Task 2):

  | id | tên ta / Bọ Lỗi | cost | count | hp | dmg | rate s | range ô | speed ô/s | khác |
  |---|---|---|---|---|---|---|---|---|---|
  | knight | Hiệp sĩ Code / Bọ Cú pháp | 3 | 1 | 700 | 75 | 1.1 | 0.8 | 1.0 | |
  | archer | Cung thủ Bit / Bọ Chia cho 0 | 3 | 2 | 250 | 45 | 1.0 | 5 | 1.1 | |
  | shield | Robot Khiên / Bọ Tràn bộ nhớ | 5 | 1 | 2000 | 120 | 1.5 | 0.8 | 0.6 | targets towers |
  | mage | Pháp sư Vòng lặp / Bọ Lặp vô tận | 4 | 1 | 450 | 110 | 1.4 | 5 | 1.0 | splash 1.5 |
  | pixels | Bầy Pixel / Bầy Bọ Lỗi chính tả | 2 | 6 | 60 | 35 | 0.8 | 0.6 | 1.6 | |
  | cart | Xe Lệnh / Bọ Treo máy | 4 | 1 | 900 | 200 | 1.2 | 0.8 | 1.8 | targets towers |

  Tháp canh: hp 1400, dmg 60, rate 0.8, range 7, radius 1.2. Lâu đài: hp 2400, dmg 80, rate 1.0, range 7, radius 1.6. Vị trí bên em: `left (3.5, 6)`, `right (14.5, 6)`, `castle (9, 2.5)`.

- [ ] **Step 4: Viết `src/arena/battle.js`.** RNG dùng `mulberry32` của `src/engine/generators.js`. Mỗi bước:
  1. hồi năng lượng;
  2. mỗi quân chọn mục tiêu: địch gần nhất trong tầm nhìn 5,5 ô, quân `targets: 'towers'` thì chỉ xét tháp; không có thì nhắm tháp canh còn sống cùng làn (`x < 9` là làn trái), làn đó mất tháp thì nhắm lâu đài;
  3. đi thẳng tới mục tiêu, nhưng nếu phải qua sông thì đi tới giữa cầu gần nhất trước;
  4. đánh khi trong tầm: `cd` đếm ngược theo `rate`, `splash` trúng mọi địch trong bán kính;
  5. tháp bắn quân địch gần nhất trong tầm;
  6. dọn quân chết, đánh dấu tháp đổ, đẩy sự kiện;
  7. `time += dt`; khi `time` vượt 120 thì đẩy `lastMinute` một lần.

  Chuỗi thẻ xoay vòng: thẻ vừa dùng xuống cuối hàng chờ, `next` lên tay đúng vị trí vừa trống.

- [ ] **Step 5: Chạy test để thấy đạt**
  Run: `node tests/arena.test.mjs` · Expected: mọi test của Task 1 đạt.

- [ ] **Step 6: Commit** — `git add src/arena tests/arena.test.mjs tests/run-all.mjs` rồi commit `"Đấu trường Code: luật trận đấu (tháp, năng lượng, quân, sao)"` (kèm dòng Co-Authored-By).

---

### Task 2: Máy địch và cân bằng ải 1 (`enemy.js`)

**Files:**
- Create: `src/arena/enemy.js`
- Modify: `src/arena/battle.js` (gọi `enemyStep` trong `stepBattle`), `src/arena/units.js` (chỉnh chỉ số nếu cần)
- Test: `tests/arena.test.mjs`

**Interfaces:**
- Consumes: `createBattle`, `stepBattle`, `deploy`, `addEnergy`, `endState` (Task 1).
- Produces: `enemyPlan(stage) -> { regen, firstAt, pool: UnitId[], think, defendRange }`; `enemyStep(b, dt)` (gọi bên trong `stepBattle` cho `side = 1`); `createBattle({ …, enemy: false })` tắt máy địch (dùng cho test và hook e2e).

- [ ] **Step 1: Viết test hỏng**
  - `'ải 1: máy địch thả quân đầu tiên sau firstAt giây và không thả khi thiếu năng lượng'`.
  - `'máy địch phòng thủ: quân em sang nửa sân địch thì địch thả quân gần đó (trong defendRange ô)'`.
  - `'cân bằng ải 1: người chơi đúng 60% câu thắng ≥ 8/10 hạt giống; đúng 20% thắng ≤ 3/10'`. Viết một hàm `botPlay(b, rate, seed)` ngay trong file test:
    - cứ 8 giây trả lời một câu: đúng với xác suất `rate` thì gọi `addEnergy` theo chuỗi +3/+4/+5, sai thì chuỗi về 0;
    - có năng lượng ≥ giá thẻ rẻ nhất trên tay thì thả thẻ đó ở (3.5 hoặc 14.5, 12) xen kẽ hai làn;
    - chạy tới khi `endState(b)` khác null.
  - `'ải càng cao địch càng mạnh: enemyPlan(10).regen > enemyPlan(1).regen'`.

- [ ] **Step 2: Chạy test để thấy hỏng** — `node tests/arena.test.mjs`, Expected: FAIL ở `enemyPlan is not a function`.

- [ ] **Step 3: Viết `enemy.js`.** Năng lượng địch hồi theo `regen` (ải 1: +1 mỗi 3,2 s, không cộng theo câu hỏi). Mỗi `think` giây (ải 1: 2,5 s) làm một trong hai việc:
  - có quân em ở `y > 16` thì thả quân rẻ nhất đủ tiền, cách quân đó 2 ô về phía địch;
  - không thì đủ tiền cho thẻ bốc ngẫu nhiên từ `pool` thì thả ở `y = 26`, làn ngẫu nhiên.

  Hàm đi lên theo ải: `regen` +6% mỗi ải, `think` −0,12 s mỗi ải. Ải 1 `pool = ['knight', 'archer', 'pixels']`.

- [ ] **Step 4: Chạy test, cân chỉnh tới khi đạt.** Chỉ chỉnh `units.js` và `enemyPlan(1)`. Ghi chỉ số cuối cùng vào bảng ở đầu `units.js`.
  Run: `node tests/arena.test.mjs` · Expected: mọi test đạt; tổng thời gian file < 20 s.

- [ ] **Step 5: Commit** `"Đấu trường Code: máy địch + cân bằng ải 1"`.

---

### Task 3: Câu hỏi Python chương 1 (`quiz.js`, `questions/python1.js`)

**Files:**
- Create: `src/arena/questions/python1.js`, `src/arena/quiz.js`
- Test: `tests/arena.test.mjs`

**Interfaces:**
- Consumes: `runOnce(source, input, opts) -> { output, error, timedOut }` và `normalizeOutput(s)` từ `src/pylab/grade.js`.
- Produces:
  - `Question = { id: string, kind: 'py-output', prompt: {vi,en}, code: string, choices: [string, string, string, string], answer: 0..3, explain: {vi,en}, time: number }`.
  - `PY1_TEMPLATES: Array<{ id, minDiff, make(rand, diff) -> { code, wrong: string[], explain } }>`; `makePy1Question(rand, diff) -> Question`.
  - `createQuiz({ seed, diff, make = makePy1Question }) -> Quiz`.
    - `Quiz = { current: Question, streak, asked, correct, lockedUntil, reveal: null|{ answer, explain } }`.
    - `quiz.answer(i, now) -> null | { correct, gain, streak }`: `gain` = 3 / 4 / 5 theo chuỗi, sai thì 0; khi `now < lockedUntil` trả `null`.
    - `quiz.tick(now)`: hết `time` thì đổi câu, `asked++`, chuỗi về 0, không thưởng; hết khoá 2 s sau câu sai thì đổi câu.
  - `diffForStage(stage) -> 1|2|3` (ải 1–3 → 1, 4–7 → 2, 8–10 → 3).

- [ ] **Step 1: Viết test hỏng**
  - `'câu Python chương 1: đáp án đúng chính là kết quả chạy thật (300 hạt giống × 3 độ khó)'` — với mỗi câu: `runOnce(q.code).error` rỗng, không `timedOut`, `normalizeOutput(output) === q.choices[q.answer]`.
  - `'4 lựa chọn khác nhau, không rỗng, đáp án đúng nằm ở vị trí ngẫu nhiên (cả 4 vị trí đều xuất hiện)'`.
  - `'mỗi mẫu đều được dùng; độ khó 1 không có // và %'`.
  - `'thời gian câu 10–30 s, tăng theo độ khó'`.
  - `'trong một trận không lặp câu y hệt (60 câu liên tiếp, id khác nhau)'`.
  - `'chuỗi đúng: +3, +4, +5, +5; sai về 0 và khoá 2 s, bấm trong lúc khoá bị bỏ qua, hết khoá hiện câu mới'`.
  - `'hết giờ câu: đổi câu, không thưởng, tính vào số câu đã hỏi'`.

- [ ] **Step 2: Chạy test để thấy hỏng** — Expected: FAIL ở import `quiz.js`.

- [ ] **Step 3: Viết `python1.js`** với 6 mẫu. Mỗi mẫu có `explain` vi/en một dòng.
  1. `print(a + b * c)` (nhân trước cộng). Đáp án sai: `(a+b)*c`, `a+b+c`, đáp án đúng ± 1.
  2. Gán lại biến: `x = a` / `x = x + b` / `print(x)`. Đáp án sai: `a`, `b`, `x + b` tính hai lần.
  3. Nối và nhân chuỗi: `print("ab" * n)`, `print("Xin" + " " + ten)`. Đáp án sai: thiếu hoặc thừa một lần lặp, không có dấu cách.
  4. Chuỗi số và số: `print("3" + "4")` / `print(3 + 4)`. Đáp án sai: chéo nhau, `"3 4"`.
  5. `print(a, b, sep="-")` hoặc `print(a, b)`. Đáp án sai: không dấu cách, dấu phẩy.
  6. `print(a // b, a % b)`, chỉ từ độ khó 2. Đáp án sai: đổi chỗ, chia thường.

  Số lớn dần theo độ khó: độ khó 1 trong 1–9, độ khó 2 trong 2–20, độ khó 3 có 3 dòng gán. Đáp án sai trùng đáp án đúng thì bỏ, thiếu thì bù bằng đáp án đúng ± k. `time = 12 + 6 × (diff − 1)`.

- [ ] **Step 4: Viết `quiz.js`** đúng interface trên. Hàng `seen` lưu `id` các câu đã hỏi; sinh lại tối đa 20 lần nếu trùng.

- [ ] **Step 5: Chạy test để thấy đạt** — `node tests/arena.test.mjs`, Expected: đạt hết.

- [ ] **Step 6: Commit** `"Đấu trường Code: câu hỏi Python chương 1 tự sinh, chuỗi đúng, khoá khi sai"`.

---

### Task 4: Cảnh 3D (`arenaScene.js`, `arenaView3d.js`)

**Files:**
- Create: `src/view3d/arenaScene.js`, `src/ui/view3d/arenaView3d.js`
- Modify: `src/ui/view3d/index.js` (thêm `ArenaView3D` vào `window.RoboNhi3D`)
- Test: `tests/view3d.test.mjs`

**Interfaces:**
- Consumes: `TOWER_POS`, `UNITS`, kiểu `Battle` / `Unit` / `Tower` (Task 1); `gfx3d()`, `makeRenderer()`, `prepareOverlay()` từ `src/ui/view3d/common.js`.
- Produces:
  - `fieldToWorld(x, y) -> { x: x − 9, z: −(y − 16) }`, `worldToField(X, Z)`.
  - `arenaCamera(aspect) -> { pos: [x,y,z], target: [x,y,z], fov }`: cả sân 18 × 32 nằm trong khung với mọi `aspect` từ 0,45 (điện thoại dọc) tới 2,2.
  - `class ArenaView3D`:
    - `constructor(canvas, overlay)`;
    - `sync(battle)`: cập nhật vị trí quân / tháp, không tạo vật thể mới mỗi khung;
    - `render()`; `resize()`;
    - `pickField(clientX, clientY) -> { x, y } | null`;
    - `screenOf(x, y) -> { clientX, clientY }`;
    - `showZone(on)`: tô sáng nửa sân của em khi đang cầm thẻ;
    - `stats() -> { tier, shadows, pixelRatio, units, drawCalls }`;
    - `dispose()`: gỡ renderer, `forceContextLoss()`, giải phóng geometry / material.

- [ ] **Step 1: Viết test hỏng** trong `tests/view3d.test.mjs`:
  - `'đấu trường 3D: (9,16) là gốc, đi xa khỏi em là −Z, đổi qua lại không lệch'`.
  - `'đấu trường 3D: camera nhìn thấy cả 4 góc sân và 6 tháp với aspect 0,45 / 1 / 1,78 / 2,2'`. Chiếu 4 góc sân và các tháp bằng `projectPoint` có sẵn trong `stageScene.js` (hoặc ma trận tương đương trong `arenaScene.js`); toạ độ chuẩn hoá phải nằm trong [−1, 1].

- [ ] **Step 2: Chạy** `node tests/view3d.test.mjs` · Expected: FAIL ở import `arenaScene.js`.

- [ ] **Step 3: Viết `arenaScene.js`** cho test đạt.

- [ ] **Step 4: Viết `arenaView3d.js`.**
  - **Sân:** cỏ hai tông màu xanh lá Cố Learn, có đường mạch điện mảnh; sông xanh, 2 cầu gỗ. Mỗi tháp low-poly gồm thân trụ, mái nhọn và lá cờ màu đội: em xanh lá `#059669`, địch tím `#7C3AED`. Hình dáng tháp, quân phải khác hẳn Clash Royale.
  - **Quân:** mỗi loại một `InstancedMesh` (khối đầu to, thân chắc, viền đậm bằng material tối hơn) cho cả hai bên. `instanceColor` phân biệt đội; Bọ Lỗi có thêm râu và mắt. Số instance tối đa mỗi loại là 40. Mức Thấp chỉ vẽ 12 quân gần nhất mỗi bên.
  - **Thanh máu và số sát thương:** vẽ trên lớp phủ 2D (`overlay`), không vẽ bằng 3D.
  - **Theo `gfx3d()`:** mức Cao bật `PCFSoftShadowMap`; mức Vừa bật `BasicShadowMap` khi `shadows`; mức Thấp không có bóng. `pixelRatio` lấy theo `gfx3d()`.

- [ ] **Step 5: Chạy** `node tests/view3d.test.mjs` và `node build.mjs` · Expected: test đạt; build in ra kích thước `view3d.js`, `app.js` không lớn thêm quá 60 KB.

- [ ] **Step 6: Commit** `"Đấu trường Code: cảnh 3D sân, tháp, quân theo mức đồ hoạ"`.

---

### Task 5: Màn trận đấu trong app (`arenaView.js` + gắn vào trang chủ)

**Files:**
- Create: `src/ui/arena/arenaView.js`
- Modify:
  - `public/index.html`: thêm `<main id="arena" class="arena" hidden></main>` sau `#build`.
  - `src/ui/main.js`:
    - `setView` ẩn / hiện `#arena`, gọi `app.arena.leave()` khi rời;
    - hàm mới `showArena()` theo mẫu `showBuild()`;
    - thêm `arena: () => showArena()` vào các hàm của `renderHome`;
    - thêm hook `window.__robonhi.arena` (Step 3).
  - `src/ui/home.js`: nút `data-act="arena"`, class `hero-arena`, icon `trophy`, **chỉ ở môn Python trong đợt này**.
  - `src/ui/i18n.js`, `src/ui/styles.css`.

**Interfaces:**
- Consumes: Task 1–4; `load3D()`, `webglSupported()` từ `src/ui/view3d/loader.js`; `gfxOpts()`, `reportSlow()`, `onGfxChange()` từ `src/ui/perf.js`; `highlightPython(line)` từ `src/ui/codeview.js`; `app.health.overlay` (khác `null` là đang có lời nhắc nghỉ); `t()`, `getLang()`.
- Produces:
  - `class ArenaView`:
    - `constructor(root, { onHome, load3D, webgl })`;
    - `open({ track: 'python', chapter: 31, stage: 1, seed })`; `leave()`;
    - `paused() -> boolean`;
    - `debug() -> { time, energy, hand, units, towers, quiz: { answer, locked, asked, correct, streak }, over, result, tier, shadows }`.
  - Hook kiểm thử `window.__robonhi.arena`:
    - `state()` = `debug()`;
    - `answerRight()`, `answerWrong()`;
    - `advance(sec)`: bước luật, bỏ qua tạm dừng;
    - `set({ enemy: false, hp: { side, key, hp }, energy })`;
    - `screenOf(x, y)`;
    - `running()`.

- [ ] **Step 1: Viết khung HTML do `ArenaView` dựng:**
  ```
  [← Về]  Ải 1 · Python chương 1          ⏱ 2:41     👑 0 : 0      [II]
  ┌──────────── canvas 3D + lớp phủ ────────────┐  ┌──── Câu hỏi ────┐
  │                                              │  │ code tô màu      │
  │                                              │  │ [A] [B] [C] [D]  │
  └──────────────────────────────────────────────┘  │ ▓▓▓▓▓░░ thời gian│
  [thẻ][thẻ][thẻ][thẻ]   Tiếp: [thẻ]                 │ giải thích (sai) │
  [██████▒▒░░] 6/10   x2                             └──────────────────┘
  ```
  - Màn hẹp (≤ 900 px) thì ô câu hỏi xuống dưới hàng thẻ.
  - Thẻ ghi tên quân, giá năng lượng, hình quân vẽ bằng SVG nhỏ tự vẽ; thẻ không đủ năng lượng thì mờ đi.
  - Phím tắt: 1–4 chọn thẻ, A–D trả lời, Esc bỏ chọn thẻ.
  - Mọi nút đều có `aria-label`.

- [ ] **Step 2: Viết vòng lặp và tương tác.**
  - Mỗi `requestAnimationFrame` gọi `advanceClock` (Task 1) với khoảng thời gian thật, rồi `stepBattle` đủ số bước, `quiz.tick(now)`, `view.sync` và `view.render`. Mức Thấp bỏ khung để tối đa 30 khung hình/giây.
  - Tạm dừng khi `document.hidden`, khi `app.health.overlay` khác `null`, khi bấm nút II, hoặc khi trận đã xong.
  - Trả lời đúng thì gọi `addEnergy(b, 0, gain)` và viền màn hình rực theo chuỗi (class `streak-2` / `streak-3`). Trả lời sai thì hiện đáp án đúng và `explain`, khoá 2 s.
  - Thả quân bằng cách bấm thẻ rồi chạm sân, hoặc kéo thẻ thả lên sân (pointer events). Thả trượt (lý do `energy` hoặc `zone`) thì thẻ rung nhẹ, hiện chữ ngắn.
  - Đo khung hình: trung vị 60 khung gần nhất > 50 ms thì gọi `reportSlow()`, tối đa một lần mỗi 10 s. Khi `onGfxChange` báo đổi mức thì `dispose` cảnh 3D cũ rồi dựng lại, trận vẫn giữ nguyên.
  - Hết trận (`endState`) thì hiện bảng kết quả: Chiến thắng / Thua rồi / Hoà, số sao, "Đúng c/n câu", và các nút "Thử lại" (trận mới, hạt giống mới), "Về trang chủ". Thua không mất gì.
  - Không có WebGL (`!webgl` hoặc `load3D` lỗi) thì hiện "Máy này chưa chơi được Vượt ải" kèm gợi ý "Thử Debug Rush ở Level 1 hoặc làm bài trong lộ trình nhé" và nút về trang chủ.
  - `leave()` huỷ `requestAnimationFrame`, gọi `view.dispose()`, gỡ các listener.
  - Đổi ngôn ngữ thì vẽ lại chữ của câu hỏi và thẻ; trận vẫn giữ nguyên.

- [ ] **Step 3: Thêm hook `__robonhi.arena`** và chữ i18n (vi / en):

  | Khoá | vi | en |
  |---|---|---|
  | `home.arena` | Vượt ải | Arena |
  | `arena.title` | Đấu trường Code | Code Arena |
  | `arena.stage` | Ải {n} | Stage {n} |
  | `arena.chapter.31` | Python chương 1 | Python chapter 1 |
  | `arena.question` | Câu hỏi | Question |
  | `arena.wrong` | Chưa đúng — đáp án: {a} | Not quite — answer: {a} |
  | `arena.timeout` | Hết giờ! Câu mới nhé | Time's up! New question |
  | `arena.next` | Tiếp | Next |
  | `arena.energy` | Năng lượng | Energy |
  | `arena.noEnergy` | Chưa đủ năng lượng | Not enough energy |
  | `arena.zone` | Thả quân ở nửa sân của em | Deploy on your half |
  | `arena.lastMinute` | Phút cuối! Năng lượng x2 | Last minute! Energy x2 |
  | `arena.win` | Chiến thắng! | Victory! |
  | `arena.lose` | Thua rồi | Defeat |
  | `arena.draw` | Hoà | Draw |
  | `arena.accuracy` | Đúng {c}/{n} câu | {c}/{n} correct |
  | `arena.retry` | Thử lại | Try again |
  | `arena.home` | Về trang chủ | Home |
  | `arena.pause` | Tạm dừng | Pause |
  | `arena.resume` | Chơi tiếp | Resume |
  | `arena.noWebgl` | Máy này chưa chơi được Vượt ải | This device can't play the Arena yet |
  | `arena.noWebglHint` | Thử Debug Rush ở Level 1 hoặc làm bài trong lộ trình nhé | Try Debug Rush in Level 1 or the lessons |
  | `arena.cmdPrompt` | Chương trình này in ra gì? | What does this program print? |

- [ ] **Step 4: Viết CSS.** Màu theo app: xanh lá `#047857` / `#059669`, vàng mặt trời. Có chế độ tối. Dùng `prefers-reduced-motion` thì tắt rung và nhấp nháy. Không dùng nền vàng sọc đỏ.

- [ ] **Step 5: Build và xem tay.** `node build.mjs`, khởi động lại máy chủ local (dừng tác vụ server mình đã bật rồi `npm run server`). Đăng nhập học sinh Level 3 và chơi một trận: thắng được khi trả lời phần lớn câu đúng.

- [ ] **Step 6: Commit** `"Đấu trường Code: màn trận đấu, thẻ, ô câu hỏi, tạm dừng, kết quả"`.

---

### Task 6: Kiểm thử trên trình duyệt

**Files:**
- Modify: `tests/lib/browser.mjs`: trong `openApp`, thêm `if (opts.init) await context.addInitScript(opts.init);` trước `context.newPage()`.
- Modify: `tests/e2e.test.mjs`: thêm các test dưới đây, đặt sau các test của xưởng lắp ráp.

**Interfaces:**
- Consumes: hook `window.__robonhi.arena` (Task 5); `withApp(fn, viewport, opts)`, `shot()`; học sinh Level 3 tạo bằng `opts.level = 3`, `opts.seed = { view: 'home', id: null }`.

- [ ] **Step 1: Viết các test**
  - `'vượt ải: vào trận, trả lời đúng có năng lượng, thả quân, phá lâu đài là thắng 3 sao'`:
    - bấm `.hero-arena`, chờ `state().time > 0`;
    - `answerRight()` 3 lần thì năng lượng tăng 3 + 4 + 5 (tối đa 10);
    - bấm thẻ đầu rồi bấm vào `screenOf(9, 8)` thì `units` có quân của em;
    - `set({ enemy: false, hp: { side: 1, key: 'castle', hp: 1 } })`, thả `cart` ở làn phải, `advance(40)`;
    - kết quả hiện "Chiến thắng!" và ★3; chụp ảnh `arena-win.png`.
  - `'vượt ải: trả lời sai bị khoá 2 giây, hiện đáp án và giải thích'`.
  - `'vượt ải: lời nhắc nghỉ bật lên thì trận dừng'`:
    - mở với `{ health: true }`, rút ngắn thời gian bằng `health.durations(...)`, gọi `health.advance(...)` tới khi `health.state().open`;
    - `state().time` không đổi sau 1,5 s thật.
  - `'vượt ải: đổi cỡ cửa sổ giữa trận vẫn thả đúng chỗ; đổi VI/EN không reset trận'`:
    - đổi viewport 1366 × 768 → 820 × 1180;
    - thả quân theo `screenOf(14.5, 9)` thì quân mới cách điểm đó < 1 ô;
    - bấm nút ngôn ngữ thì chữ câu hỏi đổi, `state().time` không về 0.
  - `'vượt ải: vào ra 5 lần không rò WebGL, không lỗi console'`: mỗi vòng vào trận rồi bấm Về; cuối cùng `running() === false` và `problems` rỗng.
  - `'vượt ải: máy yếu không bóng đổ, máy không có WebGL thì báo'`:
    - mở với `rn.gfx = 'low'` (initScript) thì `state().shadows === false`, `state().tier === 'low'`;
    - mở với `opts.init = () => { delete window.WebGLRenderingContext; delete window.WebGL2RenderingContext; }` thì thấy chữ "Máy này chưa chơi được Vượt ải".
  - `'vượt ải: chỉ có ở môn Python trong đợt này'`: học sinh Level 1 không có `.hero-arena`.

- [ ] **Step 2: Chạy riêng** `node build.mjs && TEST_ONLY="vượt ải" node tests/e2e.test.mjs "<scratchpad>/shots"` · Expected: 7/7 đạt.

- [ ] **Step 3: Sửa tới khi đạt**, rồi commit `"Đấu trường Code: kiểm thử trên trình duyệt"`.

---

### Task 7: Phát hành bản thử, kiểm thử toàn bộ, đẩy lên GitHub

**Files:**
- Modify: `package.json` (`"version": "2.21.0-beta.22"`), `README.md` (nhật ký thay đổi tiếng Việt của beta.22, dòng trạng thái)

- [ ] **Step 1: Ghi README.** Mục "Vượt ải – Đấu trường Code (đợt 1)": cách chơi, năng lượng, 6 quân, sao, theo mức đồ hoạ, hiện chỉ có ở Python chương 1; đợt sau thêm Robotics, Scratch, bản đồ ải và rương.

- [ ] **Step 2: Build rồi chạy toàn bộ** `npm test > <scratchpad>/npmtest-arena.log 2>&1` ở chạy nền. Trong lúc chạy **không** build, không sửa `src`. Expected: mọi nhóm đạt, gồm cả nhóm mới "Game vượt ải". Bài đo hiệu năng trượt thì đo lại ≥ 3 lần và so A/B trước khi kết luận.

- [ ] **Step 3: Soát trước khi đẩy:**
  - mật khẩu MySQL thật (đọc trong `data/mysql.env`) xuất hiện 0 lần trong `git diff --cached`;
  - không có địa chỉ email cá nhân của người dùng (chỉ dùng email ẩn danh noreply của GitHub);
  - không có file trong `data/`, `.env`, `dist/`.

- [ ] **Step 4: Commit và đẩy.** Commit `"Cố Learn 2.21.0-beta.22: Vượt ải – Đấu trường Code (đợt 1, Python chương 1)"` rồi `git push origin main`. Kiểm tra `git ls-remote origin main` trùng với `git rev-parse HEAD`.

- [ ] **Step 5: Khởi động lại máy chủ local** và báo người dùng địa chỉ http://localhost:8080/ cùng cách vào game: đăng nhập học sinh Level 3 → trang chủ → "Vượt ải".
