# Đấu trường Code — đợt 2: câu hỏi tự sinh cho cả 3 môn Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi chương của cả 3 môn (Robotics 1–4, Scratch 21–23, Python 31–35) có bộ mẫu câu hỏi nhanh tự sinh, có 3 mức độ khó, đáp án lấy từ chạy thật; trận đấu dùng câu hỏi của đúng chương đang chơi.

**Architecture:** `src/arena/questions/` gồm một file mẫu câu hỏi cho mỗi môn và một `index.js` tra theo chương. Mỗi mẫu là hàm thuần `(rand, diff, env) → câu hỏi`. Câu hỏi có thêm trường `view`, để ô câu hỏi biết vẽ code Python, khối VEXcode GO, khối Scratch hay lưới sân robot. Chuyển khối → Python cho robot đi qua `env.goPython` (giao diện truyền `pythonFromState`, kiểm thử tự dựng Blockly không màn hình), để `src/arena` không phải import Blockly.

**Tech Stack:** JS thuần + esbuild; Blockly (đã có trong bundle chính); bộ chạy `Runner` (src/runtime/runner.js), `StageRuntime` (src/studio/runtime.js), `runOnce` (src/pylab/grade.js); Playwright e2e.

**Spec:** docs/superpowers/specs/2026-12-30-game-vuot-ai-design.md (§5.5, §5.8 đợt 2)

## Global Constraints

- Câu hỏi có đáp án sai là điều cấm: đáp án đúng luôn lấy từ việc **chạy thật** bằng bộ chạy của app; đúng 1 trong 4 lựa chọn khớp kết quả chạy.
- 4 đáp án gồm 1 đúng và 3 sai "hợp lý" (lệch 1, nhầm trái / phải, nhánh kia của `if`…), không trùng nhau.
- Một dòng giải thích song ngữ cho mỗi câu (`explain: {vi, en}`), câu hỏi song ngữ (`prompt: {vi, en}`).
- Chỉ dùng kiến thức của chương đó; độ khó tăng theo ải: chương trình dài hơn, số lớn hơn, lồng vòng lặp (`diffForStage`: ải 1–3 → 1, 4–7 → 2, 8–10 → 3).
- Khối lệnh hiện bằng khung Blockly chỉ xem, đúng giao diện các em đang học (VEXcode GO cho Robotics, khối Scratch cho Level 2). Code Python hiện bằng khung code tô màu sẵn có.
- Không lặp lại câu y hệt trong một trận (đã có trong `createQuiz`, giữ nguyên).
- Thời gian câu 10–30 giây tuỳ độ khó.
- Game không làm chậm phần học: mọi mã mới chỉ chạy khi mở "Vượt ải".
- Song ngữ Việt / Anh; không tải tài nguyên ngoài; không dùng tên / hình của Clash Royale.
- Kho GitHub công khai: không ghi email hay thông tin cá nhân của người dùng vào bất kỳ file nào.

## Review Focus

1. Sinh câu hỏi giữa trận làm giật khung hình (robot / Scratch chạy mô phỏng ngầm, dựng Blockly) — sinh câu kế tiếp ngay sau khi hiện câu hiện tại, không đợi lúc em bấm; mỗi câu sinh dưới 50 ms trên máy này. Kiểm thử: đo thời gian sinh 30 câu mỗi chương.
2. Kết quả in dạng số thực (`90.0`, `2.5`) — đáp án sai phải cùng định dạng với đáp án đúng, không để lộ đáp án đúng vì khác kiểu chữ. Kiểm thử: mọi lựa chọn của câu có kết quả số thực đều có dấu chấm.
3. Chương trình robot / Scratch chạy quá lâu hoặc đi ra ngoài sân — mẫu phải tự giữ trong sân; nếu bộ chạy báo lỗi / chưa chạy xong thì sinh lại (tối đa 10 lần), không bao giờ trả câu có đáp án rỗng. Kiểm thử: 200 hạt giống × 3 độ khó mỗi chương đều cho câu hợp lệ.
4. Đổi ngôn ngữ giữa trận khi đang hiện khối lệnh — khung khối vẽ lại theo ngôn ngữ mới. Kiểm thử e2e: đổi VI/EN khi đang hiện câu Robotics.
5. Thoát trận / đổi câu liên tục — khung Blockly chỉ xem cũ được giải phóng (không rò bộ nhớ, không còn nhiều `.injectionDiv`). Kiểm thử e2e: trả lời 15 câu Robotics, chỉ còn đúng 1 khung khối.

---

### Task 1: Hợp đồng câu hỏi, sổ tra theo chương, Python chương 32–35

**Files:**
- Create: `src/arena/questions/index.js`, `src/arena/questions/python.js`
- Modify: `src/arena/questions/python1.js` (thêm `view`), `src/arena/quiz.js` (nhận `chapter`, `env`)
- Test: `tests/arena.test.mjs`

**Interfaces:**
- Produces: câu hỏi `{ id, kind, prompt{vi,en}, view, choices[4], answer, explain{vi,en}, time }`.
  - `view` là một trong:
    - `{ type: 'code', code, input? }` (Python; `input` là các dòng nhập, hiện dưới code);
    - `{ type: 'go', state }` (trạng thái Blockly của VEXcode GO);
    - `{ type: 'scratch', state, sprite }` (trạng thái Blockly của một nhân vật Scratch + tên nhân vật);
    - `{ type: 'grid', cols, rows, cell, start: {c, r, heading}, marks: [{c, r, label}] }` (lưới sân robot, kèm `go` qua `view.blocks`).
  - `kind` vẫn giữ để thống kê: `'py-output' | 'go-grid' | 'go-output' | 'go-shape' | 'sc-pos' | 'sc-say' | 'sc-var' | 'sc-shape'`.
- Produces: `QUESTION_CHAPTERS` (mảng 12 số chương), `makeQuestion(chapter, rand, diff, env = {}) → câu hỏi`, `templatesFor(chapter) → [{ id, make }]` trong `index.js`.
- Produces: `createQuiz({ seed, diff, chapter = 31, env = {}, make, now })`. `make` mặc định là `(rand, diff) => makeQuestion(chapter, rand, diff, env)`.
- Produces: `PY_TEMPLATES = { 31: [...], 32: [...], 33: [...], 34: [...], 35: [...] }` trong `python.js`; chương 31 dùng lại `PY1_TEMPLATES`.

- [ ] **Step 1: Viết kiểm thử chung cho mọi chương** (chạy lại được cho Task 2, 3):
  - `test('câu hỏi chương <c>: 200 hạt giống × 3 độ khó đều hợp lệ')` cho mỗi chương có trong `QUESTION_CHAPTERS`:
    - 4 lựa chọn là chuỗi khác rỗng, khác nhau đôi một; `0 ≤ answer < 4`;
    - `10 ≤ time ≤ 30`; `prompt.vi`, `prompt.en`, `explain.vi`, `explain.en` khác rỗng;
    - `view.type` thuộc 4 kiểu trên;
    - lựa chọn đúng có dấu chấm thập phân thì cả 4 lựa chọn đều có (Review Focus 2).
  - `test('câu hỏi Python chương <c>: chạy lại code cho đúng lựa chọn đã đánh dấu')`: `normalizeOutput(runOnce(view.code, input).output) === choices[answer]`, và không lựa chọn nào khác trùng kết quả đó.
  - `test('mỗi chương có ít nhất 3 mẫu, độ khó 3 cho code dài hơn độ khó 1')`: số dòng code / số khối trung bình ở diff 3 > diff 1 (trên 50 hạt giống).
  - `test('sinh câu nhanh: 30 câu mỗi chương dưới 1,5 giây')` (Review Focus 1).
- [ ] **Step 2: Chạy `node tests/arena.test.mjs`**. Expected: FAIL, "Cannot find module …/questions/index.js".
- [ ] **Step 3: Viết `python.js` + `index.js`, sửa `quiz.js`.** Mẫu (đáp án luôn từ `runOnce`, dùng chung `pickChoices(truth, wrongs, rand)` để gộp, khử trùng lặp và bù lựa chọn):
  - 32 Điều kiện: `branch` (`if x > b: x = x - c` / `else: x = x + c`, sai = nhánh kia, x, ±1); `grade` (điểm → Giỏi / Khá / Trung bình / Yếu, 4 lựa chọn tự nhiên); `andor` (`if a > b and c > d … elif … else`, in 1–4); `fizz` (n → Fizz / Buzz / FizzBuzz / n).
  - 33 Vòng lặp: `rangesum` (`range(a, b[, bước])`, diff 3 có bước); `whilecount` (đếm số lần chia đôi / trừ dần); `lastline` (dòng cuối của vòng `print(i * k)`); `stars` (tổng số dấu `*` của tam giác n dòng; diff 3 lồng hai vòng).
  - 34 Danh sách & chuỗi: `index` (chỉ số âm ở diff ≥ 2); `slice` (`s[i:j]`, sai = lệch 1 đầu / cuối); `maxmin` (`max - min`, `sum`, `len`); `sorted` (`sorted(a)[k]`, diff 3 `reverse=True`); `reverse` (`s[::-1]`, `s.upper()`…).
  - 35 Rùa: `heading` (`import turtle`, lặp `forward` + `left/right`, `print(turtle.heading())` — sai cùng định dạng số thực); `shape` ("Rùa vẽ hình gì?" — số đoạn thẳng đếm từ `runOnce(...).world.items` loại `t === 'line'`, tên hình theo 3–8 cạnh); `distance` (tổng quãng đường bút vẽ = cộng độ dài các `line`).
  - Độ khó: diff 1 chương trình 2–4 dòng, số < 20; diff 2 có thêm một biến / một nhánh, số < 50; diff 3 lồng vòng lặp hoặc 2 điều kiện, số < 100.
  - `time = 12 + 6 × (diff − 1)` cho Python (giữ như chương 31).
- [ ] **Step 4: Chạy `node tests/arena.test.mjs`**. Expected: PASS (các kiểm thử chương 31–35; kiểm thử cũ 22 vẫn đạt).
- [ ] **Step 5: Commit** `git add src/arena tests/arena.test.mjs && git commit -m "Đấu trường Code: câu hỏi Python chương 32–35, sổ tra câu hỏi theo chương"`

### Task 2: Câu hỏi Robotics chương 1–4 (khối VEXcode GO, chạy bằng Runner)

**Files:**
- Create: `src/arena/questions/robotics.js`
- Modify: `src/arena/questions/index.js`
- Test: `tests/arena.test.mjs` (thêm phần dựng Blockly không màn hình như `tests/go.test.mjs`: `Blockly.defineBlocksWithJsonArray(BLOCK_DEFS)`, `setupGenerators()`, `env.goPython = (state) => generatePython(ws).code`)

**Interfaces:**
- Consumes: `expandBlocks(compact)` (src/lessons/compactBlocks.js), `Runner(normalizeField(field), { onOutput })` + `runHeadless(src, maxTicks)` + `world.robot {x, y}` + `world.snapshot()`, `env.goPython(state) → string`.
- Produces: `GO_TEMPLATES = { 1: [...], 2: [...], 3: [...], 4: [...] }`.

- [ ] **Step 1: Thêm kiểm thử**: chương 1–4 vào vòng kiểm thử chung của Task 1, cộng thêm `test('câu hỏi Robotics: chạy lại khối cho đúng lựa chọn đã đánh dấu')`. Với `go-grid`, ô cuối của robot = ô có nhãn `choices[answer]`. Với `go-output`, kết quả in = `choices[answer]`. Với `go-shape`, số nét bút = số cạnh của tên hình đúng.
- [ ] **Step 2: Chạy `node tests/arena.test.mjs`**. Expected: FAIL, "không có mẫu câu hỏi cho chương 1".
- [ ] **Step 3: Viết `robotics.js`.**
  - Sân câu hỏi chung: lưới 6 × 6 ô, mỗi ô 30 cm (sân 180 × 180, không tường trừ khi mẫu cần); robot xuất phát giữa một ô, hướng lên.
  - Ô cuối = `floor(x / 30), floor(y / 30)`.
  - Chương trình viết bằng dạng gọn của bài học (`[['go_drive_for','forward',60,'cm'], ['go_turn_for','right',90], ['rb_repeat', n, [...]]]`), qua `expandBlocks` → `view.blocks` (trạng thái hiển thị) và `env.goPython` → `Runner`.
  - Mẫu:
    - 1 Làm quen: `walk` (đi / rẽ, "robot dừng ở ô nào?", 4 ô đánh dấu A–D trên lưới — sai: nhầm rẽ trái / phải, thiếu một bước, đi lố một ô); `repeatwalk` (lặp n lần đi + rẽ); `shape` ("robot vẽ hình gì?" — `go_pen` hạ bút, lặp n lần với góc 360/n, đếm nét từ bản ghi bút của `world`).
    - 2 Cảm biến & điều kiện: `colorbranch` (ô màu giữa sân là `zones` có màu; `rb_if_else` với `go_eye_detects` → robot rẽ trái / phải, hỏi ô cuối; màu ô ngẫu nhiên); `bumpwall` (tường ở hàng trên cùng; đi tới khi chạm rồi lùi n cm, hỏi ô cuối).
    - 3 Biến & hàm: `counter` (`set` / `change` trong `rb_repeat`, `go_print` biến → hỏi bảng in gì; sai: lệch một vòng, quên giá trị đầu); `spiral` (đoạn dài thêm `k` mỗi vòng, hỏi đoạn cuối dài bao nhiêu cm, in ra bằng `go_print`); `myblock` (`def` "hình vuông (cạnh)" gọi 2–3 lần, hỏi tổng quãng đường bút vẽ — in bằng biến cộng dồn).
    - 4 Dò line đen: `countmarks` (robot đi thẳng qua các vạch màu trên sân, đếm vạch đỏ bằng biến khi `go_eye_detects` đỏ chuyển từ sai sang đúng, in số đếm; vạch là `zones` hẹp đặt ngẫu nhiên); `stopat` (đi tới khi thấy vạch màu X thì dừng — hỏi dừng ở ô nào).
  - `time = 15 + 6 × (diff − 1)`.
  - Bộ chạy báo lỗi, không ở trạng thái `done`, hoặc robot ra khỏi sân → sinh lại (tối đa 10 lần, rồi dùng mẫu `walk` diff 1 làm dự phòng).
  - Nhãn ô trên lưới: A–D; lựa chọn là `A` / `B` / `C` / `D` kèm mô tả ngắn song ngữ ("ô A").
- [ ] **Step 4: Chạy `node tests/arena.test.mjs`**. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Đấu trường Code: câu hỏi Robotics chương 1–4 (khối VEXcode GO chạy thật)"`

### Task 3: Câu hỏi Scratch chương 21–23 (StageRuntime)

**Files:**
- Create: `src/arena/questions/scratch.js`
- Modify: `src/arena/questions/index.js`
- Test: `tests/arena.test.mjs`

**Interfaces:**
- Consumes: `expandProject(compact)` (src/studio/compact.js) → dự án có `sprites[i].blocks`; `new StageRuntime(project, { seed })`, `rt.step()`, `rt.running`, `rt.frame`, `rt.keyDown/keyUp`, `rt.sprites` (`x, y, dir`), `rt.rec.says`, `rt.vars`, `rt.penLines`.
- Produces: `SC_TEMPLATES = { 21: [...], 22: [...], 23: [...] }`; `view = { type: 'scratch', state: project.sprites[0].blocks, sprite: tên }`.

- [ ] **Step 1: Thêm kiểm thử**: chương 21–23 vào vòng kiểm thử chung, cộng thêm `test('câu hỏi Scratch: chạy lại dự án cho đúng lựa chọn đã đánh dấu')`, mô phỏng lại cùng sự kiện (cờ xanh, các phím bấm ghi trong `q.sim`).
- [ ] **Step 2: Chạy kiểm thử**. Expected: FAIL.
- [ ] **Step 3: Viết `scratch.js`.**
  - Chạy tới khi `!rt.running` hoặc `rt.frame ≥ 1800`.
  - Mẫu:
    - 21 Hoạt hình: `move` (đi + quay + lặp, "cuối cùng x bằng bao nhiêu?"; sai: quên quay, lệch một vòng, đổi dấu); `dir` (hướng cuối sau các lệnh quay); `say` (nói theo thứ tự với `wait`, "câu cuối nói gì?"); `penshape` (hạ bút, lặp n lần đi + quay 360/n → tên hình).
    - 22 Sự kiện: `keys` (kịch bản "khi bấm phím →/←" đổi x; câu hỏi nêu dãy phím, mô phỏng bằng `keyDown`/`keyUp`, hỏi x cuối — ghi dãy phím vào `q.sim.keys`); `broadcast` (A nói rồi phát tin, B nhận tin rồi nói — "ai nói sau cùng / nói gì?").
    - 23 Trò chơi: `score` (biến điểm: đặt, đổi trong lặp có `if`, hỏi giá trị cuối); `countdown` (thời gian giảm tới 0, hỏi số lần nói / giá trị khi dừng).
  - `time = 15 + 6 × (diff − 1)`.
  - Lỗi / không dừng → sinh lại như Task 2.
- [ ] **Step 4: Chạy kiểm thử**. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Đấu trường Code: câu hỏi Scratch chương 21–23 (sân khấu chạy thật)"`

### Task 4: Ô câu hỏi vẽ khối / lưới; chọn môn và chương

**Files:**
- Create: `src/ui/arena/questionView.js`
- Modify: `src/ui/arena/arenaView.js`, `src/ui/blocks/editor.js` (xuất `renderProgramPreview`), `src/ui/studio/editor.js` hoặc file Blockly của studio (xuất `renderStudioPreview`), `src/ui/home.js` (nút "Vượt ải" cho cả 3 môn), `src/ui/main.js` (`showArena({track, chapter})`, `__robonhi.arena.question()`), `src/ui/i18n.js`, `src/ui/styles.css`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: câu hỏi của Task 1–3; `pythonFromState` (src/ui/blocks/editor.js) làm `env.goPython`.
- Produces:
  - `renderProgramPreview(container, state, { theme, lang }) → { dispose() }`: như `renderBlockPreview`, nhưng nạp cả chương trình, vừa khung, chỉ xem.
  - `renderStudioPreview(container, state, { theme, lang }) → { dispose() }`: tương tự cho khối Scratch.
  - `QuestionView(el).show(q, lang)` / `.dispose()`: vẽ `view` (code tô màu + dòng nhập; khối GO; khối Scratch; lưới canvas với robot ở ô xuất phát, mũi tên hướng, nhãn A–D).
  - `ArenaView.open({ track, chapter, stage, seed })` dùng `createQuiz({ chapter, env })`.
  - `__robonhi.arena.question() → { kind, viewType, choices, answer }`.

- [ ] **Step 1: Viết e2e** (trước "danh hiệu cạnh tên"):
  - `vượt ải Robotics: câu hỏi có khối VEXcode GO chỉ xem và lưới sân; đổi VI/EN vẽ lại khối`;
  - `vượt ải Scratch: câu hỏi hiện khối Scratch chỉ xem`;
  - `vượt ải: trả lời 15 câu Robotics vẫn chỉ còn 1 khung khối` (Review Focus 5);
  - `vượt ải: chọn chương trong trận đổi bộ câu hỏi`.
- [ ] **Step 2: Chạy `TEST_ONLY="vượt ải" node tests/e2e.test.mjs`**. Expected: FAIL (chưa có khung khối / chưa có nút trên Level 1, 2).
- [ ] **Step 3: Làm giao diện.**
  - Nút "Vượt ải" ở trang chủ cả 3 môn. Mở chương mới nhất em đã có ít nhất 1 sao, nếu chưa có thì chương đầu.
  - Ô chọn chương nhỏ trên đầu trận (tạm, đợt 3 thay bằng bản đồ ải), đổi chương thì bắt đầu trận mới.
  - Khung khối cao tối đa 220 px (cuộn nếu dài), lưới 180 px.
  - Câu kế tiếp sinh trước bằng `setTimeout(…, 0)` ngay sau khi hiện câu hiện tại (Review Focus 1): sửa `createQuiz` cho phép `prefetch()` giữ sẵn câu kế tiếp, `next()` lấy câu giữ sẵn.
  - Đổi ngôn ngữ → `QuestionView.show(q, lang)` vẽ lại.
  - Mức đồ hoạ Thấp: khung khối vẫn hiện (không phải 3D).
- [ ] **Step 4: Chạy `TEST_ONLY="vượt ải" node tests/e2e.test.mjs`**. Expected: PASS (7 bài cũ + 4 bài mới).
- [ ] **Step 5: Commit** `git commit -m "Đấu trường Code: ô câu hỏi vẽ khối GO / Scratch / lưới sân, vượt ải cho cả 3 môn"`

### Task 5: Phát hành 2.21.0-beta.23

**Files:** `package.json`, `package-lock.json` (dòng 3, 9), `README.md`.

- [ ] **Step 1:** Nâng phiên bản 2.21.0-beta.23; README thêm mục beta.23 (tiếng Việt: câu hỏi cả 3 môn, mọi chương, chọn chương tạm trong trận).
- [ ] **Step 2:** `node build.mjs` rồi chạy toàn bộ `npm test`, ghi ra file. Expected: mọi nhóm đạt. Nếu bài đo hiệu năng trượt thì đo lại ≥ 3 lần và so A/B với bản trước khi làm đợt 2.
- [ ] **Step 3:** Soát trước khi đẩy: mật khẩu MySQL xuất hiện 0 lần; không có email cá nhân của người dùng; không có `data/`, `.env`, `dist/` trong commit.
- [ ] **Step 4: Commit + push** `git commit -m "Cố Learn 2.21.0-beta.23: Vượt ải – câu hỏi tự sinh cho cả 3 môn (đợt 2)"`, `git push origin main`, kiểm tra `git ls-remote origin main` = HEAD.
- [ ] **Step 5:** Khởi động lại máy chủ local.
