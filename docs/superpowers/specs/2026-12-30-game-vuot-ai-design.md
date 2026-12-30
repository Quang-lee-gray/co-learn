# Game vượt ải "Đấu trường Code" — bản thiết kế

Ngày: 30/12/2026 · Bản app lúc viết: 2.21.0-beta.21 · Trạng thái: đã duyệt (30/12/2026)

## 1. Mục đích

Thêm vào cả 3 môn (Robotics – khối VEXcode GO, Scratch, Python) một chế độ **game vượt ải** kiểu đấu tháp, lấy cảm hứng từ thể loại của Clash Royale. Muốn qua ải thì phải **giải đúng các câu hỏi lập trình ngắn**. Mỗi câu đúng cho năng lượng để thả quân phá tháp địch.

Điều người dùng muốn nhất: **qua mỗi ải các em phải thấy "đã", thật phấn khích (dopamine lên cao)** và muốn chơi tiếp, đồng thời vẫn đang luyện đúng kiến thức của chương mình học.

## 2. Mục tiêu / không làm / điều cấm

**Mục tiêu**
- Mỗi môn có một bản đồ ải riêng. Câu hỏi dùng đúng kiến thức các chương của môn đó.
- Trận đấu 3D ngắn (khoảng 3 phút), có cảm giác thưởng dồn dập trong trận và bùng nổ khi thắng.
- Chạy được trên máy yếu của trung tâm nhờ tự điều chỉnh theo mức đồ hoạ Cao / Vừa / Thấp đã có.

**Không làm ở bản đầu**
- Đấu với bạn cùng lúc (cách B/C). Có thể làm sau, khi VPS có máy chủ truyền dữ liệu tức thời.
- Bảng xếp hạng cúp riêng cho game.
- Soạn tay kho câu hỏi.

**Điều cấm (làm vậy là hỏng, dù chạy được)**
- Sao chép Clash Royale: không dùng tên game, tên / hình / dáng nhân vật, tháp, sân, biểu tượng, âm thanh của Supercell. Chỉ giữ bố cục chung của thể loại: sân dọc, sông có cầu, 3 tháp mỗi bên, hàng thẻ, thanh năng lượng.
- Cơ chế giống cờ bạc: không mua rương, không quảng cáo, không hẹn giờ chờ mở rương, không phạt mất tiến độ khi thua. Tỉ lệ ra thẻ hiếm được công khai.
- Câu hỏi có đáp án sai.
- Game làm robot / sân học chính chạy chậm đi, hoặc máy yếu giật đến mức không chơi được.

## 3. Ràng buộc

- Dự án hiện có: JS thuần + esbuild, Three.js 0.170 trong bundle riêng `view3d.js` (nạp khi cần qua `load3D()`), Playwright e2e, máy chủ Node + MySQL.
- Tiến độ mỗi môn lưu trong tài liệu `progress` theo level (bảng `user_docs`), có `normalizeProgress` / `mergeProgress`. Thêm khoá mới vào tài liệu này thì **không cần migration**.
- Mức đồ hoạ: `src/ui/perf.js` (`gfxTier`, `gfxOpts`, `reportSlow`) và `gfx3d()` trong `src/ui/view3d/common.js`.
- Bộ chạy dùng để tự sinh câu hỏi:
  - Robotics: `Runner.runHeadless` (src/runtime/runner.js).
  - Python: `runOnce` (src/pylab/grade.js).
  - Scratch: bộ chạy sân khấu (src/studio/runtime.js).
- Góc sức khoẻ nhắc nghỉ phải dừng được game.
- Song ngữ Việt / Anh như toàn app.
- Hình, quân, tháp đều tự dựng bằng code (low-poly hoạt hình), không tải tài nguyên ngoài.

## 4. Các cách đã cân nhắc

| Quyết định | Các cách | Đã chọn | Vì sao |
|---|---|---|---|
| Đấu với ai | A. đấu với máy theo bản đồ ải · B. đấu bạn cùng lúc · C. A trước, B sau | **A** (người dùng chọn) | em nào cũng chơi được theo sức mình, không cần máy chủ thời gian thực |
| Bài tập nằm ở đâu | 1. câu nhanh để có năng lượng · 2. giải bài thật trước khi vào trận · 3. kết hợp, có ải trùm | **1** (người dùng chọn) | học và chơi liền mạch trong trận |
| Câu hỏi lấy từ đâu | máy tự sinh bằng bộ chạy của app · soạn tay ~300 câu · kết hợp | **máy tự sinh** (đề xuất, người dùng chưa phản đối) | không bao giờ hết câu, đáp án luôn đúng vì chạy thật, độ khó tăng theo ải |
| Vẽ sân đấu | 2D canvas · 3D Three.js | **3D Three.js, tối ưu theo từng máy** (người dùng chọn) | đẹp, có chiều sâu; máy yếu dùng bản nhẹ |

## 5. Thiết kế

### 5.1 Vào game và bản đồ ải
- Trang chủ của mỗi level có thẻ lớn **"Vượt ải"**, cạnh Debug Rush / Lắp robot.
- **Mỗi chương là một đấu trường gồm 10 ải**: Robotics 4 đấu trường, Scratch 3, Python 5.
  - Ải 5 là ải **trùm nhỏ**, ải 10 là ải **trùm lớn**: máy địch mạnh hơn và có quân trùm.
- Bản đồ là một con đường uốn khúc. Ải đã qua hiện số sao; ải kế tiếp nhấp nháy; ải chưa mở có ổ khoá.
- Mở khoá:
  - Ải mở lần lượt.
  - Đấu trường của chương N mở khi em đã qua ải 10 của đấu trường trước **và** đã hoàn thành ít nhất 1 bài học của chương N, để chắc em đã gặp kiến thức đó. *(đề xuất của Claude)*
- Thầy cô / quản trị bật hoặc tắt game cho từng lớp. Mặc định bật; tắt thì thẻ "Vượt ải" ẩn với học sinh lớp đó. *(đề xuất của Claude — để giờ học trên lớp không thành giờ chơi)*

### 5.2 Trận đấu
- **Sân dọc**: nửa dưới của em, nửa trên của địch, giữa là sông có 2 cầu. Mỗi bên có 2 tháp canh và 1 lâu đài chính, tháp nào cũng có thanh máu.
- **Thời gian**: 3:00. Phút cuối thì năng lượng hồi nhanh gấp đôi và nhạc dồn dập.
- **Thắng**: phá lâu đài chính, hoặc hết giờ mà em phá được nhiều tháp hơn. Hoà hoặc thua thì hiện "Thử lại", không mất gì.
- **Năng lượng** (0–10):
  - Câu đúng được +3; chuỗi đúng liên tiếp x2 được +4; từ x3 trở lên được +5.
  - Năng lượng cũng tự hồi chậm 1 điểm mỗi 6 giây, để em đang bí không bị đứng im.
  - Câu sai không cộng gì, khoá ô câu hỏi 2 giây, rồi hiện đáp án đúng kèm một dòng giải thích.
- **Thẻ**: em mang theo bộ 8 thẻ, trên tay luôn có 4 thẻ, kèm "thẻ tiếp theo". Bấm hoặc kéo thẻ rồi chạm vào nửa sân của mình để thả quân. Mỗi thẻ có giá năng lượng.
- **Ô câu hỏi**: màn rộng thì nằm bên phải sân, màn hẹp thì nằm dưới hàng thẻ. Hết thời gian câu (10–30 giây tuỳ độ khó) thì đổi câu mới, không thưởng.
- **Máy địch**: thả quân theo nhịp đã định của từng ải. Ải càng cao thì nhịp càng nhanh, quân càng mạnh. Ở ải đầu, máy địch chơi chậm đủ để em thắng nếu trả lời đúng khoảng 60% số câu.
- **Sao của ải**:
  - ★1: thắng.
  - ★2: thắng và đúng ≥ 70% số câu.
  - ★3: thắng, đúng ≥ 85% số câu và không mất tháp nào.

### 5.3 Quân (tự vẽ, chủ đề lập trình)
Quân ta có 10 thẻ. Khởi đầu có 8, 2 thẻ còn lại lấy từ rương:
- Hiệp sĩ Code (cận chiến)
- Cung thủ Bit (bắn xa)
- Robot Khiên (to, chậm, chỉ nhắm tháp)
- Pháp sư Vòng lặp (đánh lan)
- Bầy Pixel (đàn nhỏ, đông)
- Xe Lệnh (lao thẳng vào tháp)
- Rồng Trình dịch (bay)
- Thợ Sửa lỗi (hồi máu quân quanh mình)
- Phép Sấm Debug (sát thương một vùng)
- Phép Khiên Biên dịch (giảm sát thương trong 4 giây)

Quân địch là **lũ Bọ Lỗi**: Bọ Cú pháp, Bọ Vòng lặp vô tận, Bọ Chia cho 0… và trùm **Vua Bọ Lỗi**.

*Tên, chỉ số và cách đánh chi tiết do người làm cân chỉnh. Hình dáng phải khác hẳn nhân vật Clash Royale.*

### 5.4 Khoảnh khắc thưởng (trọng tâm "dopamine")
- **Trong trận**:
  - Thả quân có tiếng hô; trúng tháp thì có số sát thương nảy lên và màn hình rung nhẹ.
  - Viền màn hình rực lên theo chuỗi đúng, có số x2 / x3 to.
  - Tháp đổ thì sụp có bụi, nổ một vương miện.
- **Khi thắng**:
  1. Đòn cuối quay chậm, lâu đài địch sụp.
  2. Pháo giấy.
  3. Từng sao đập xuống kèm tiếng.
  4. XP chạy đầy thanh, có thể lên cấp.
  5. Rương xuất hiện → bấm để mở: rương rung, nắp bật, thẻ bay ra; thẻ hiếm thì phát sáng lâu hơn.
  6. Về bản đồ: đường sáng dần tới ải sau, ổ khoá vỡ tung.
- **Rương**:
  - Thắng ải thường được rương gỗ; ải trùm nhỏ được rương bạc; ải trùm lớn được rương vàng.
  - Mở ngay, không phải chờ.
  - Bên trong có thẻ (thẻ mới hoặc mảnh nâng cấp) và XP. Tỉ lệ hiếm ghi rõ trên rương.
- **Nâng cấp thẻ**: đủ mảnh thì thẻ lên cấp, mỗi cấp +10% máu và sát thương, tối đa cấp 5.
- Chơi lại ải đã 3 sao vẫn được rương gỗ, nhưng mỗi ngày chỉ 3 rương / ải. *(đề xuất của Claude — chống "cày" một ải dễ)*

### 5.5 Câu hỏi nhanh tự sinh
- Mỗi môn × mỗi chương có vài **mẫu câu hỏi**. Mỗi mẫu là một hàm thuần: nhận hạt giống ngẫu nhiên và độ khó, trả về:
  - câu hỏi;
  - phần hiển thị (khối lệnh / code / hình sân);
  - 4 đáp án gồm 1 đúng và 3 sai "hợp lý", ví dụ lệch 1, nhầm trái / phải;
  - một dòng giải thích.
  - Đáp án đúng luôn lấy từ việc **chạy thật** bằng bộ chạy của app.
- Ví dụ mẫu:
  - **Robotics**:
    - Chương 1: robot đi / rẽ trên lưới, hỏi "dừng ở ô nào?". Đáp án là 4 ô trên một hình lưới nhỏ.
    - Chương 2: cảm biến màu / va chạm và câu "nếu".
    - Chương 3: vòng lặp, biến.
    - Chương 4: dò line.
  - **Scratch**: nhân vật đi bao nhiêu bước, quay bao nhiêu độ, lặp mấy lần, cuối cùng ở đâu / nói gì / vẽ hình gì.
  - **Python**: đoán kết quả `print`, chọn dòng sửa lỗi, điền số để vòng lặp in đúng.
- Khối lệnh hiện bằng một khung Blockly chỉ xem, đúng giao diện các em đang học. Code Python hiện bằng khung code tô màu sẵn có.
- Độ khó tăng theo số ải: chương trình dài hơn, số lớn hơn, lồng vòng lặp.
- Không lặp lại câu y hệt trong một trận.

### 5.6 Đồ hoạ 3D và tối ưu theo máy
- Three.js, góc camera chéo từ phía sau nửa sân của em. Quân, tháp, sân dựng low-poly hoạt hình bằng code, quân cùng loại dùng `InstancedMesh`. Game nạp riêng khi bấm "Vượt ải" để không làm chậm phần học.
- Theo mức đồ hoạ:
  - **Cao**: bóng đổ mềm, hạt bụi / pháo giấy đầy đủ, khử răng cưa, độ nét tới 2×.
  - **Vừa**: bóng đơn giản, hạt bớt một nửa, độ nét 1,5×.
  - **Thấp**: không bóng đổ, hạt tối thiểu, độ nét 1×, tối đa 12 quân mỗi bên, giới hạn 30 khung hình/giây.
  - Đang chơi mà tụt khung hình thì tự hạ một bậc (dùng `reportSlow`).
- Máy không có WebGL thì báo "Máy này chưa chơi được Vượt ải" và gợi ý dùng Debug Rush.
- Âm thanh tạo bằng WebAudio như các tiếng bíp hiện có, nút tắt tiếng riêng.

### 5.7 Lưu tiến độ
- Thêm khoá `arena` vào tài liệu `progress` của mỗi level:
  `{ stages: { "<chương>-<ải>": sao }, cards: { <id>: { level, shards } }, deck: [8 id], chestsToday: { ngày, đếm }, updatedAt }`
- `normalizeProgress` lọc giá trị lạ. `mergeProgress` khi gộp hai máy:
  - lấy số sao lớn hơn;
  - lấy cấp thẻ cao hơn và số mảnh lớn hơn;
  - bộ bài theo bản sửa sau cùng.
- Phần thưởng XP đi qua đường cộng XP hiện có, nên XP và danh hiệu đồng bộ như cũ.

### 5.8 Làm theo đợt (mỗi đợt kiểm thử đầy đủ, đẩy lên GitHub)
1. Trận đấu chơi được: sân 3D, tháp, 6 quân, máy địch, năng lượng, câu hỏi Python chương 1, thắng / thua, theo mức đồ hoạ.
2. Câu hỏi tự sinh cho cả 3 môn, mọi chương, có độ khó.
3. Bản đồ ải đủ các đấu trường, sao, mở khoá, ải trùm, bật / tắt theo lớp.
4. Rương, thẻ, nâng cấp, bộ bài; lưu và đồng bộ tiến độ.
5. Hoàn thiện cảm giác "đã": hiệu ứng thắng, âm thanh, rung, quay chậm. Tối ưu máy yếu và đo hiệu năng.

## 6. Để người làm tự quyết
- Chỉ số từng quân (máu, sát thương, tốc độ, giá năng lượng) và nhịp máy địch từng ải. Cân chỉnh bằng chơi thử sao cho ải 1 dễ thắng, ải trùm cần ≥ 75% câu đúng.
- Bố cục chi tiết bản đồ, màu sắc, hình dáng từng quân (miễn khác hẳn Clash Royale và hợp phong cách Cố Learn).
- Danh sách mẫu câu hỏi cụ thể cho từng chương, miễn đúng kiến thức chương và đáp án lấy từ chạy thật.
- Tên chính thức của game. Tạm gọi "Đấu trường Code"; người dùng có thể đổi.
