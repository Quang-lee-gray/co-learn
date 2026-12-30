# Đấu trường Code – đợt 4: rương, thẻ, nâng cấp, bộ bài — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm 4 thẻ quân mới (bay, chữa, 2 phép), rương báu sau mỗi trận thắng, nâng cấp thẻ bằng mảnh, chọn bộ bài 8 thẻ, và lưu + đồng bộ tất cả vào tiến độ học sinh.

**Architecture:** Luật trận đấu (`src/arena/battle.js`, `units.js`) học thêm phép, quân bay, quân chữa, cấp thẻ. Một module thuần mới `src/arena/rewards.js` lo rương / mảnh / cấp / bộ bài, không đụng DOM. Tiến độ (`src/lessons/progress.js`) chuẩn hoá + gộp phần `arena` mới; XP rương đi qua `xpOf`. Giao diện: màn mở rương trên thẻ kết quả, màn "Bộ bài" mở từ bản đồ.

**Tech Stack:** JS ES modules, esbuild, Three.js 0.170 (view3d bundle), Playwright e2e, test runner riêng `tests/lib/assert.mjs`.

**Spec:** docs/superpowers/specs/2026-12-30-game-vuot-ai-design.md (§5.3 quân & thẻ, §5.4 phần thưởng, §5.7 lưu trữ, §9 đợt 4)

## Global Constraints

- Nhân vật, tên, hình đều tự vẽ / tự đặt; không dùng tên, nhân vật, hình, âm thanh của Clash Royale (spec §2).
- 10 thẻ quân của người chơi; bắt đầu có 8, 2 thẻ còn lại mở bằng rương (spec §5.3).
- Rương: gỗ (ải thường), bạc (trùm nhỏ), vàng (trùm lớn); mở ngay, không hẹn giờ, không mua (spec §5.4).
- Trong rương: thẻ (mở thẻ mới hoặc mảnh nâng cấp) + XP; tỉ lệ thẻ hiếm ghi rõ trên rương (spec §5.4).
- Nâng cấp: đủ mảnh thì lên cấp, mỗi cấp +10% máu và sát thương, tối đa cấp 5 (spec §5.4).
- Chơi lại ải đã 3 sao vẫn được rương gỗ, tối đa 3 rương mỗi ải mỗi ngày (spec §5.4).
- Lưu: `arena: { stages, cards: {id:{level,shards}}, deck: [8 id], chestsToday, updatedAt }`; gộp: sao lấy cao nhất, thẻ lấy cấp / mảnh lớn hơn, bộ bài theo bản sửa sau cùng; XP đi qua đường cộng XP hiện có (spec §5.7).
- Mỗi thay đổi: chạy toàn bộ `npm test`; README có mục beta mới bằng tiếng Việt; bump `package.json` + `package-lock.json`.
- Không lưu tiến độ cho tài khoản thầy cô (giữ như đợt 3).
- Máy yếu (`perfTier() === 'low'`): hiệu ứng mở rương rút gọn, không thêm vật thể 3D nặng.
- Trước mỗi lần đẩy GitHub: soát mật khẩu MySQL thật = 0 lần, không có email người dùng.

## Review Focus

- Dữ liệu tiến độ cũ (beta.24, chỉ có `arena.stages`) phải mở ra đúng: 8 thẻ khởi đầu cấp 1, bộ bài mặc định — test trong Task 2.
- Tiến độ bị sửa tay / hỏng (cấp 99, mảnh âm, bộ bài có id lạ hoặc trùng, bộ bài 3 thẻ) phải bị chuẩn hoá về hợp lệ, không làm trận lỗi — test trong Task 2.
- Hai máy cùng mở rương rồi đồng bộ: không mất cấp / thẻ đã mở, không tụt XP dưới bên lớn hơn — test trong Task 2.
- Bấm "Mở rương" hai lần nhanh / tải lại trang giữa chừng không được nhận rương hai lần — test trong Task 3.
- Đổi ngày (qua 0 giờ) thì bộ đếm rương mỗi ải về 0 — test trong Task 2.

---

### Task 1: Thẻ quân mới trong luật trận đấu

**Files:**
- Modify: `src/arena/units.js` (thêm 4 quân, trường `flying`, `hitsAir`, `heal`, `spell`)
- Modify: `src/arena/battle.js` (`deploy`, `spawnUnits`, `pickTarget`, `hit`, `damageUnit`, `createBattle`)
- Test: `tests/arena.test.mjs`

**Interfaces:**
- Produces: `UNITS.medic | dragon | zap | shieldspell`; `PLAYER_UNIT_IDS` gồm 10 id; `createBattle({ seed, stage, deck, enemy, levels })` với `levels: {[id]: 1..5}` (mặc định 1); hằng `LEVEL_BONUS = 0.1` export từ `units.js`; `levelMul(level) => 1 + LEVEL_BONUS*(level-1)`.
- Event mới: `{ t:'spell', side, kind, x, y, r }`, `{ t:'heal', side, uid, n }`.

Giá trị (mình chốt, ghi vào ledger nếu chỉnh khi cân bằng):

| id | tên | cost | hp | dmg | ghi chú |
|---|---|---|---|---|---|
| medic | Thợ Sửa lỗi | 4 | 560 | 0 | `heal: { amount: 55, rate: 1, radius: 2.5 }`, đi theo đồng đội gần nhất, không đánh |
| dragon | Rồng Trình dịch | 5 | 800 | 105 | `flying: true, hitsAir: true`, range 3, splash 1, speed như mage |
| zap | Phép Sấm Debug | 3 | – | 260 | `spell: { radius: 2.5, towerPct: 0.35 }` |
| shieldspell | Phép Khiên Biên dịch | 2 | – | – | `spell: { radius: 3, guard: 0.5, dur: 4 }` (đồng đội trong vùng nhận −50% sát thương 4 giây) |

`hitsAir: true` thêm cho archer, mage, dragon; tháp luôn bắn được quân bay. Quân không có `hitsAir` bỏ qua mục tiêu `flying`.

- [ ] **Step 1: Viết test trượt** trong `tests/arena.test.mjs`:
  - `test('phép thả được mọi nơi trên sân, không sinh quân, trừ năng lượng')` — deploy `zap` ở (9, 26) bên địch: `ok === true`, số quân không đổi, năng lượng giảm 3, có event `spell`.
  - `test('Phép Sấm Debug: quân địch trong vùng mất 260 máu, tháp chỉ mất 35%')` — đặt một knight địch và tháp guard trong vùng, so máu trước / sau (`near(..., 260)`, `near(..., 91)`).
  - `test('Phép Khiên Biên dịch: đồng đội trong vùng chịu nửa sát thương trong 4 giây')` — hai knight ta, một trong vùng một ngoài, cùng bị đánh 1 đòn: mất 50% vs 100%; sau 4,1 giây hết khiên.
  - `test('Rồng bay: knight không đánh được, archer và tháp đánh được')`.
  - `test('Thợ Sửa lỗi hồi máu đồng đội trong bán kính 2,5, không vượt maxHp')`.
  - `test('cấp thẻ: cấp 3 có máu và sát thương ×1,2')` — `createBattle({ levels: { knight: 3 } })`, thả knight, `maxHp === round(UNITS.knight.hp*1.2)`.
  - `test('quân địch không bị ảnh hưởng bởi cấp thẻ của người chơi')`.
  - Mở rộng test cân bằng có sẵn: chạy mô phỏng ải 1 và ải 10 với bộ bài 8 thẻ khởi đầu (`START_DECK` ở Task 2 — ở task này dùng mảng literal `['knight','archer','pixels','mage','cart','shield','medic','zap']`); giữ nguyên ngưỡng thắng / thua của đợt 3.
- [ ] **Step 2: Chạy** `node tests/arena.test.mjs` — Expected: các test mới trượt (`UNITS.zap` undefined…), test cũ vẫn đạt.
- [ ] **Step 3: Cài đặt** trong `units.js` + `battle.js`:
  - `deploy`: nếu `def.spell` thì chỉ kiểm tra trong sân (`0..W`, `0..L`), không dùng `inZone`; gọi `castSpell(b, side, kind, x, y)` thay `spawnUnits`.
  - Khiên: lưu `u.guardUntil = b.time + dur`, `damageUnit` nhân `(1 - guard)` khi `b.time < u.guardUntil`.
  - Cấp: `createBattle` giữ `b.levels`, `spawnUnits` nhân `hp` và đặt `u.dmgMul` cho side 0; `hit` dùng `def.dmg * (u.dmgMul || 1)`; phép sấm cũng nhân theo cấp.
  - Quân chữa: trong vòng cập nhật quân, `heal` đồng đội có `hp < maxHp` trong bán kính, theo `rate`.
- [ ] **Step 4: Chạy** `node tests/arena.test.mjs` — Expected: tất cả đạt, gồm cân bằng.
- [ ] **Step 5: Commit** `git add src/arena tests/arena.test.mjs && git commit -m "Đấu trường Code: 4 thẻ mới (rồng bay, thợ sửa lỗi, phép sấm, phép khiên) + cấp thẻ"`

### Task 2: Rương, mảnh, nâng cấp, bộ bài + lưu tiến độ

**Files:**
- Create: `src/arena/rewards.js`
- Modify: `src/lessons/progress.js` (`emptyProgress`, `normalizeProgress`, `mergeProgress`, `xpOf`)
- Test: `tests/arena-rewards.test.mjs` (mới, thêm vào `tests/run-all.mjs` sau "Game vượt ải: bản đồ")
- Test: `tests/server.test.mjs` (một test round-trip)

**Interfaces:**
- Consumes: `PLAYER_UNIT_IDS`, `stageKind(stage)` (map.js).
- Produces (`rewards.js`):
  - `START_CARDS` = `['knight','archer','pixels','mage','cart','shield','medic','zap']`; `CHEST_ONLY = ['dragon','shieldspell']`; `DECK_SIZE = 8`; `MAX_LEVEL = 5`; `SHARDS_TO_NEXT = [10, 20, 40, 80]` (cấp 1→2 cần 10 …); `CHEST_CAP_PER_DAY = 3`.
  - `CHESTS = { wood: { xp: 20, shards: [6, 10], newPct: 5 }, silver: { xp: 50, shards: [14, 22], newPct: 25 }, gold: { xp: 100, shards: [30, 45], newPct: 100 } }` — `newPct` là % ra thẻ mới khi còn thẻ chưa có; con số này hiện trên rương.
  - `ownedCards(arena) => {[id]: {level, shards}}` (luôn có 8 thẻ khởi đầu, ít nhất cấp 1).
  - `chestFor({ stage, improved }) => 'wood'|'silver'|'gold'` — `improved` (lần đầu đạt số sao cao hơn) thì theo `stageKind`: normal→wood, mini→silver, boss→gold; không thì wood.
  - `canGetChest(arena, key, day) => boolean`, `day` là chuỗi `YYYY-MM-DD` giờ máy.
  - `rollChest(kind, arena, rng) => { kind, xp, items: [{ id, shards } | { id, isNew: true }] }` — 2 món: món 1 là thẻ mới với xác suất `newPct` (khi còn thẻ chưa có), không thì mảnh cho một thẻ đã có (chưa cấp 5); món 2 luôn là mảnh. Thẻ cấp 5 không nhận mảnh; nếu mọi thẻ đã cấp 5 thì chỉ có XP.
  - `applyChest(arena, chest, key, day) => arena` (trả bản mới, không sửa bản cũ), cộng `arena.xp`, tăng `chestsToday`.
  - `upgradeCard(arena, id) => { ok: true, arena } | { ok: false, reason: 'missing'|'max'|'shards' }`.
  - `deckOf(arena) => string[8]` (bộ bài hợp lệ; thiếu / lạ / trùng thì bù bằng thẻ đã có theo thứ tự `START_CARDS`).
  - `setDeck(arena, deck, now) => arena` (đặt `deck`, `deckAt = now`).
  - `levelsOf(arena) => {[id]: level}` (đưa vào `createBattle({ levels })`).
- Produces (`progress.js`): `emptyProgress().arena = { stages:{}, cards:{}, deck:[], deckAt:0, chestsToday:{ day:'', counts:{} }, xp:0 }`; `xpOf` cộng thêm `arena.xp`.

- [ ] **Step 1: Viết test trượt** `tests/arena-rewards.test.mjs`:
  - `test('tiến độ cũ chỉ có sao ải: có 8 thẻ khởi đầu cấp 1 và bộ bài mặc định')` — `deckOf(normalizeProgress({ arena:{ stages:{'31-1':2} } }).arena)` bằng `START_CARDS`.
  - `test('rương theo loại ải; chơi lại không tăng sao thì là rương gỗ')` — `chestFor({stage:10, improved:true}) === 'gold'`, `chestFor({stage:5, improved:true}) === 'silver'`, `chestFor({stage:10, improved:false}) === 'wood'`.
  - `test('tối đa 3 rương mỗi ải mỗi ngày, sang ngày mới đếm lại')`.
  - `test('rương vàng luôn có thẻ mới khi còn thẻ chưa có')` — 50 seed, đều có `isNew`.
  - `test('tỉ lệ thẻ mới rương gỗ gần 5%')` — 4000 lần, trong khoảng 3–7%.
  - `test('nâng cấp: đủ 10 mảnh thì lên cấp 2 và trừ mảnh; tối đa cấp 5')`.
  - `test('chuẩn hoá chặn dữ liệu hỏng')` — cấp 99 → 5, mảnh âm → 0, mảnh > 999 → 999, id lạ bị bỏ, bộ bài trùng / thiếu → 8 thẻ hợp lệ, `xp` âm → 0, `xp` > 100000 → 100000.
  - `test('gộp hai máy: thẻ lấy cấp/mảnh lớn hơn, thẻ đã mở không mất, bộ bài theo deckAt mới hơn, xp lấy lớn hơn, sao lấy cao nhất')`.
  - `test('XP rương cộng vào xp tổng và còn sau khi gộp')` — `xpOf` của tiến độ có `arena.xp = 70` tăng đúng 70.
  - `test('thẻ chưa mở không vào bộ bài được')` — `setDeck` với `dragon` khi chưa có → `deckOf` không chứa `dragon`.
  - Trong `tests/server.test.mjs`: `test('Vượt ải: thẻ, bộ bài, XP rương lưu qua máy chủ và gộp đúng')` — PUT tiến độ có `arena.cards.knight = {level:3, shards:4}`, `arena.xp = 120`; GET lại: còn nguyên, `xp` tổng tính cả 120.
- [ ] **Step 2: Chạy** `node tests/arena-rewards.test.mjs` — Expected: trượt vì chưa có `src/arena/rewards.js`.
- [ ] **Step 3: Cài đặt** `rewards.js` và phần `arena` trong `progress.js` (chuẩn hoá dùng chung các hàm của `rewards.js`; key thẻ phải thuộc `PLAYER_UNIT_IDS`; `chestsToday.day` dạng `^\d{4}-\d{2}-\d{2}$`, `counts` key theo `STAGE_KEY`, giá trị 0..3).
- [ ] **Step 4: Chạy** `node tests/arena-rewards.test.mjs; node tests/arena-map.test.mjs; node tests/server.test.mjs` — Expected: tất cả đạt.
- [ ] **Step 5: Commit** `git commit -m "Đấu trường Code: rương, mảnh, nâng cấp, bộ bài; lưu và gộp tiến độ game"`

### Task 3: Giao diện mở rương, màn Bộ bài, hình 3D thẻ mới

**Files:**
- Create: `src/ui/arena/chestView.js` (màn mở rương, trong thẻ kết quả)
- Create: `src/ui/arena/deckView.js` (màn Bộ bài)
- Modify: `src/ui/arena/arenaView.js` (biểu tượng 4 thẻ mới cạnh `knight` ở dòng ~24; phép: con trỏ vòng tròn khi chọn thẻ phép; thả phép được cả nửa sân địch; nút rương ở kết quả)
- Modify: `src/ui/arena/mapView.js` (nút "Bộ bài" trên đầu bản đồ)
- Modify: `src/ui/main.js` (`finishStage` trả thêm `chest`; mở rương ghi `applyChest` + `saveProgress` ngay khi rương được tạo, trước khi chạy hiệu ứng; `playStage` truyền `deck: deckOf(...)`, `levels: levelsOf(...)`; hook `__robonhi.arena.deck()`, `__robonhi.arena.state()` có `cards`, `deck`, `xp`)
- Modify: `src/ui/view3d/arenaView3d.js` (hình chibi `medic`, `dragon` bay cao ~1,6, hiệu ứng `spell`: vòng sét / bong bóng khiên; event `heal`: dấu + xanh bay lên)
- Modify: `src/ui/i18n.js` (vi + en), `src/ui/styles.css` (khối "Đấu trường Code – rương & bộ bài", có reduced-motion và chế độ tối)
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: mọi hàm `rewards.js` ở Task 2; `createBattle({ levels })` ở Task 1.
- `ChestView(root, { chest, onDone })` — hiện rương (tên loại + "Thẻ mới: X%"), bấm → rung 0,6 s, nắp bật, từng món bay ra cách 0,35 s, thẻ mới phát sáng 1,2 s; máy yếu / reduced-motion: hiện thẳng kết quả.
- `DeckView(root, { arena, onSave, onBack })` — lưới 10 thẻ (thẻ chưa có: xám, "Mở trong rương"), mỗi thẻ có cấp, thanh mảnh `x/cần`, nút "Nâng cấp" khi đủ; hàng 8 ô bộ bài: bấm một ô rồi bấm thẻ để thay; lưu bằng `setDeck`.

Luật ghi rương (mình chốt): rương được **tính và lưu ngay khi trận thắng kết thúc** (trong `finishStage`), màn mở rương chỉ là hiệu ứng. Nhờ vậy bấm hai lần hay tải lại trang giữa chừng không được rương thứ hai. Thua thì không có rương. Tài khoản thầy cô: có hiệu ứng rương để xem thử, không lưu; có sẵn 10 thẻ cấp 1.

- [ ] **Step 1: Viết test trượt** trong `tests/e2e.test.mjs`:
  - `test('Vượt ải: thắng ải lần đầu có rương, mở ra nhận thẻ/mảnh và XP, tải lại vẫn còn')` — học sinh Python, thắng ải 1 (cách làm như test lưu sao của đợt 3), thấy `.ar-chest`, bấm, đợi `.ar-chest-item`, `state().xp` tăng 20, reload: `arena.cards` vẫn có mảnh vừa nhận.
  - `test('Vượt ải: bấm mở rương hai lần chỉ nhận một rương')` — bấm nhanh 2 lần, `chestsToday.counts['31-1'] === 1`.
  - `test('Vượt ải: màn Bộ bài – đổi thẻ, nâng cấp khi đủ mảnh, thẻ chưa có bị khoá')` — seed tiến độ `knight` 10 mảnh, mở Bộ bài từ bản đồ, bấm Nâng cấp → cấp 2; `dragon` có class `locked`; thay ô 1 bằng `zap` rồi `play(31,1)`: tay bài trận có `zap`.
  - `test('Vượt ải: thả phép trên nửa sân địch')` — debug đặt `zap` vào tay, đủ năng lượng, `clickField` ở nửa địch → có event spell, không báo "ngoài vùng".
  - `test('Vượt ải: rồng bay và thợ sửa lỗi hiện trên sân 3D')` — debug thả `dragon`, `medic`; `debug().units` có 2 kind; ảnh chụp vào thư mục argv[2].
  - Mở rộng test VI/EN của bản đồ: chữ nút "Bộ bài"/"Deck" đổi theo ngôn ngữ.
- [ ] **Step 2: Chạy** `node build.mjs && TEST_ONLY="Vượt ải" node tests/e2e.test.mjs` — Expected: các test mới trượt, test đợt 1–3 vẫn đạt.
- [ ] **Step 3: Cài đặt** các file trên.
- [ ] **Step 4: Chạy lại** lệnh Step 2 — Expected: tất cả "Vượt ải" đạt; xem ảnh chụp rồng / thợ sửa lỗi.
- [ ] **Step 5: Commit** `git commit -m "Đấu trường Code: mở rương, màn Bộ bài, rồng bay và thợ sửa lỗi 3D"`

### Task 4: Phát hành 2.21.0-beta.25

**Files:** `README.md`, `package.json`, `package-lock.json` (dòng 3 và 9)

- [ ] **Step 1:** README mục beta.25 tiếng Việt (rương, 4 thẻ mới, nâng cấp, bộ bài; số liệu cân bằng); dòng trạng thái đầu README.
- [ ] **Step 2:** `node build.mjs` rồi `npm test > <workspace>/npmtest.log 2>&1` — Expected: mọi nhóm đạt; nếu bài hiệu năng đỏ thì đo lại ≥3 lần + A/B xen kẽ với beta.24 trước khi kết luận.
- [ ] **Step 3:** Soát: mật khẩu MySQL thật xuất hiện 0 lần; không có email người dùng; không có `/data/`, `.env`, `/dist/`.
- [ ] **Step 4:** Commit "Cố Learn 2.21.0-beta.25: Vượt ải – rương, thẻ mới, nâng cấp, bộ bài (đợt 4)", push, khởi động lại máy chủ local.
