# Cố Learn — học lập trình: robot ảo, sân khấu, Python

> Tên cũ: **RoboNhí** (đổi ở bản 2.7.1). Mã nội bộ vẫn dùng `robonhi` (cơ sở dữ liệu, Docker, khóa lưu trữ trên máy) — không đổi để giữ nguyên dữ liệu và cách triển khai.

Ứng dụng web cho học sinh 8–15 tuổi, chia theo **3 level** của trung tâm: **Level 1 – Robotics** (lập trình robot ảo bằng khối lệnh), **Level 2 – Scratch** (sân khấu, nhân vật: làm hoạt hình và trò chơi), **Level 3 – Python** (lập trình Python thuần: thuật toán và đồ họa rùa vẽ — từ bản 2.5). Chạy trên trình duyệt, không cần cài đặt, dùng được offline sau lần đăng nhập đầu.

> Tên ứng dụng, tên trung tâm và màu chính hiện là giá trị tạm. Đổi trong `src/config.js` (và `public/manifest.webmanifest`, `public/icons/icon.svg`, rồi chạy `npm run icons`).

**Trạng thái:** bản dùng thử 2.21.0-beta.31 (Xưởng VEX IQ tự do đợt 5: 97 loại linh kiện, nhông xích, bánh đa hướng, cảm biến con quay, nối xích / bánh xích giữa hai nhông, mẫu Xe bánh xích, robot trên sân nhẹ hơn trên máy yếu, màn đăng nhập hiện robot VEX IQ; Xưởng VEX IQ tự do đợt 4: mẫu robot dựng sẵn — Robot chuẩn, Khung xe 2 bánh, Xe có tay nâng —, ô Mẫu sẵn tạo robot mới từ mẫu, Lắp theo hướng dẫn mới bằng hình mờ 3D từng bước rồi lưu thành robot của em, robot chuẩn trong bài học vẽ lại kiểu VEX IQ ở 2D và 3D, robot em lắp hiện đúng từng chi tiết trong 3D; Xưởng VEX IQ tự do đợt 3: nút Chạy thử đem robot em lắp ra sân Dự án, ô chọn robot ở đầu sân, robot chạy theo cấu tạo — tốc độ từng bên, đi cong, quay vòng, cảm biến ở chỗ gắn thật, báo khi thiếu thiết bị —, hình robot 2D / 3D theo robot em lắp, xuất VEX IQ theo cổng đã cắm; Xưởng VEX IQ tự do đợt 2: cột Kiểm tra robot — thân robot, động cơ trái / phải, tỉ số truyền qua bánh răng, tốc độ, cảm biến, khối lệnh dùng được, cảnh báo —, nối dây vào cổng 1–12 trên bộ não, dây 3D, hoàn tác cả dây; Vượt ải dễ hơn: câu dễ tới ải 4, thêm 3 giây mỗi câu, địch yếu hơn; Xưởng VEX IQ tự do đợt 1: thẻ Lắp tự do / Lắp theo hướng dẫn, 44 linh kiện kiểu VEX IQ thế hệ 2, lắp 3D bằng cách bấm vào lỗ, hình mờ xanh / đỏ, xoay / lật / đổi lỗ bám, chốt và trục nối chắc + viền cam khi chưa cắm chốt, hoàn tác / làm lại, 5 robot đồng bộ giữa các máy; Vượt ải đợt 5: âm thanh tự tạo, nhịp trống phút cuối, tháp đổ có bụi + vương miện, đòn cuối quay chậm, pháo giấy, sao đập xuống từng cái, thanh XP chạy, bản đồ sáng đường + vỡ ổ khoá, nút quay lại về bản đồ, đỡ tốn pin khi tạm dừng; Vượt ải đợt 4: rương báu sau mỗi trận thắng, 4 thẻ mới — Thợ Sửa lỗi, Rồng Trình dịch bay, Phép Sấm Debug, Phép Khiên Biên dịch —, nâng cấp thẻ bằng mảnh, màn Bộ bài chọn 8 thẻ, thẻ / bộ bài / XP rương lưu và đồng bộ; Vượt ải đợt 3: bản đồ ải — mỗi chương một đấu trường 10 ải, mở lần lượt, sao lưu vào tiến độ, ải 5 / 10 có trùm Bọ Khổng lồ / Vua Bọ Lỗi, cung thủ phòng ngự trên tháp, quân vẽ lại kiểu chibi, thầy cô bật / tắt Vượt ải cho từng lớp; Vượt ải đợt 2: câu hỏi tự sinh cho cả 3 môn, khối VEXcode GO / Scratch chỉ xem + lưới sân; Vượt ải – Đấu trường Code đợt 1: trận đấu tháp 3D ở môn Python, giải câu hỏi Python chương 1 tự sinh để có năng lượng thả quân, 6 quân tự vẽ, máy địch lũ Bọ Lỗi, sao theo số câu đúng, tự điều chỉnh theo mức đồ hoạ; màn đăng nhập chia đôi: giới thiệu + robot 3D tự xoay bên trái, ô đăng nhập bên phải; Xưởng lắp ráp 3D và robot trong bài tập vẽ lại kiểu bản vẽ CAD: nhựa bóng, kim loại, cao su, lỗ xuyên thật, ánh sáng studio, bóng đổ mềm; nút Chạy / Dừng thu nhỏ, chuyển vào khung sân robot; màn hình trên bộ não robot hiện chữ của lệnh in, lệnh mới vẽ điểm / đoạn thẳng / hình chữ nhật / hình tròn, viết chữ ở dòng / cột và hiện hình; logo chữ "Cố Learn" đổi theo dịp lễ: chữ viền vàng / kem, tuyết phủ, nhân vật Qung đội mũ, cầm quà ngồi cạnh chữ; tự nhận biết máy tính / máy tính bảng / điện thoại và cấu hình mạnh / yếu để chọn mức đồ hoạ Cao / Vừa / Thấp; giao diện đổi theo thời tiết thật và theo ngày lễ: hiệu ứng tuyết / mưa / hoa / pháo hoa…, logo đội mũ Noel, cắm cờ, treo đèn ông sao…, tự về như cũ khi hết dịp; đồng hồ thời gian thực trên thanh trên cùng; bình luận xoá hẳn + hiện / biến mất ngay; bình luận che từ tục tĩu / khiếm nhã bằng dấu *; đề bài + gợi ý thành cột dọc bên trái, ngang hàng khu code và sân; thầy cô xem quá trình giải bài + gom lỗi giống nhau; bình luận ngay dưới đề bài ở cả 3 môn; danh hiệu phát sáng cạnh tên; Xưởng lắp ráp robot ảo theo hướng dẫn từng bước + xem 3D; xuất chương trình sang Python VEX IQ thế hệ 2 để chạy trên robot thật; Sân bẫy: cảm biến nhiễu, sàn trơn, pin yếu, va chạm rơi đồ; Khối ↔ Python hai chiều ở Level 1; Debug Rush – sửa code bị nguyền; Sổ tay khối lệnh; input() hiện câu trả lời ngay sau câu hỏi; hộp đen sau mỗi lần chạy; vệt lần trước, đường đúng, bóng ma của em và bạn cùng lớp; huy hiệu phát sáng không còn khung vuông; bấm khối là chạy; thanh menu, nút chạy tam giác xanh như Scratch; vẽ lại các bạn nhỏ; khung nhân vật / Trang phục / trình vẽ / Phần mở rộng như Scratch; bảng Lái robot như VEXcode GO; phông cũ vẽ lại cùng phong cách; thư viện phông nền giống Scratch: 56 phông, 9 nhóm có Âm nhạc; nút Giao diện khối: màu khối Chuẩn / Nhạt / Tương phản cao / Dễ phân biệt màu + biểu tượng trên khối; nhân vật có tay chân, chữ cái / chữ số thành nhân vật; thư viện nhân vật giống Scratch với nhân vật toàn thân, tìm kiếm và nhóm; giao diện khối lệnh giống hệt Scratch / VEXcode GO, khối chữ C bao bọc, nhân vật của hoạ sĩ thay hình tự vẽ, robot kiểu VEX GO Code Base; bộ khối giống hệt VEXcode GO ở Level 1 và Scratch 3 + Bút vẽ + Âm nhạc ở Level 2, viết lại bài tập theo khối mới; học từ vựng tiếng Anh theo buổi; kéo – thả khối dính như Scratch) — trên nền bản 2.19.0 đã xác nhận, chưa triển khai lên VPS vì VPS ngoại tuyến (chương bài tập "Dò line đen" 6 bài; camera 3D sân robot đi theo robot; nhân vật do hoạ sĩ vẽ từ OpenGameArt — Kenney CC0; nhân vật cũ theo phong cách Scratch; nút ngôn ngữ lập trình VI / EN; lệnh dò line và mắt robot phát hiện ngã rẽ) — trên nền bản 2.18.0 đã xác nhận, đã triển khai lên VPS cùng bản 2.19.0 (bảng lệnh liên tục kiểu Scratch / VEXcode GO, nút thu gọn bảng lệnh, khối không bị che) — trên nền bản 2.17.0 đã xác nhận, đã triển khai lên VPS (nhân vật 3D bước đi tay chân chuyển động như thật) — trên nền bản 2.16.0 đã xác nhận, đã triển khai lên VPS (sân khấu 3D Level 2 thành thế giới 3D toàn cảnh; Qung là nhân vật hoạt hình 3D thật; nút xoay bản đồ và tự xoay vòng) — trên nền bản 2.15.0 đã xác nhận, đã triển khai lên VPS (sân khấu 3D Level 2 như phim hoạt hình; tên nhân vật đại diện là "Qung") — trên nền bản 2.14.0 đã xác nhận, đã triển khai lên VPS (kiểm tra mắt: bấm chọn hàng để kiểm tra; nhân vật đại diện mới "Qung" thay Cáo Lua) — trên nền bản 2.13.0 đã xác nhận, đã triển khai lên VPS (robot lắp ráp như bộ kit thật: động cơ, bộ não, pin, bánh xe) — trên nền bản 2.12.0 đã xác nhận, đã triển khai lên VPS (trang Tổng quan theo dõi 15 ngày qua) — trên nền bản 2.11.0 đã xác nhận (robot "Tứ Linh Xa": thần thú hòa vào kết cấu xe, bánh Phong Hỏa Luân quay khi xe chạy; tiêu đề tab "Lập trình thật vui") — trên nền bản 2.10.0 đã xác nhận, đã triển khai lên VPS (robot 3D chất liệu thật + linh thú phát sáng + pháp trận bát quái) — trên nền bản 2.9.0 đã xác nhận, đã triển khai lên VPS (tứ đại thần thú trên robot) — trên nền bản 2.8.1 đã xác nhận (quốc kỳ Việt Nam trên robot) — trên nền bản 2.8.0 đã xác nhận, đã triển khai lên VPS (Góc sức khỏe cho các bé, robot kiểu cổ trang tu tiên, nút quay lại của trình duyệt, biểu đồ 10 ngày, bỏ rô-bô khỏi thư viện Level 2) — trên nền bản 2.7.1 đã xác nhận, đã triển khai lên VPS (đổi tên thành Cố Learn; huy hiệu linh lực ở màn đăng nhập, thanh trên cùng, thẻ đăng nhập và biểu tượng ứng dụng) — trên nền bản 2.7.0 đã xác nhận (tông màu mới xanh lá ngọc lục bảo + vàng nắng thay hồng – trắng; huy hiệu "Linh Mộc" ở màn đăng nhập) — trên nền bản 2.6.0 đã xác nhận (hình đại diện phong cách 2D tối: mặt nạ kim loại, mắt rực lửa; nhân vật Level 2 kiểu cute: động vật, xe cộ, đồ vật, vũ khí đồ chơi) — trên nền bản 2.5.0 đã xác nhận (trang Tổng quan, Cáo Lua và nhân vật / phông nền mới ở Level 2, tự cập nhật bản mới, Level 3 thành Python thuần: thuật toán + rùa vẽ) — trên nền bản 2.4.0 đã xác nhận (giao diện hồng nhạt / trắng tách mảng, font mới), bản 2.3.1 (MySQL, đang chạy trên VPS; triển khai: [DEPLOY.md](DEPLOY.md)), bản 2.3.0 đã xác nhận (cơ sở dữ liệu MySQL) và bản 2.2.0 — **giao diện mới trắng – hồng nhạt, tối giản sang trọng** trên nền bản 2.1.0 — gồm bản 2.0.0 (đủ 5 giai đoạn đầu và toàn bộ **bản cập nhật tài khoản**: bước 1 (đăng nhập, phân quyền, trang quản trị, máy chủ + cơ sở dữ liệu), bước 2 (tách giao diện theo 3 level, mỗi level một lộ trình riêng) và phần bổ sung sau bước 2 (tải ảnh, vẽ nhân vật, ghi âm; giáo viên soạn bài sân khấu) và các phần của bản 2.1: ghi âm trong mạng nội bộ, khóa bài theo lớp + thi đua tháng, góc nhìn 3D + nhân vật 3D, lưu trữ bền vững + triển khai VPS, đặt lại mật khẩu theo ý mình. Trung tâm đã xác nhận từng bước — xem cuối tài liệu.

---

## 1. Dùng thử ngay

Từ bản 2.0, ứng dụng có **máy chủ** để lưu tài khoản và tiến độ của học sinh, nên phải chạy qua máy chủ:

| Cách | Làm gì | Ghi chú |
|---|---|---|
| Thử trên máy này | Nhấp đúp `chay-thu.cmd` (hoặc `npm start`) | Cần Node.js 18 trở lên; trình duyệt tự mở `http://localhost:8080`; dữ liệu lưu trong thư mục `data/` |
| Cho cả trung tâm / học ở nhà | Xem **[HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md)** | Một máy ở trung tâm, máy chủ đám mây (Render) hoặc Docker |

Mở thẳng `dist/index.html` (file://) nay chỉ hiện lời nhắc "Cần mở ứng dụng qua máy chủ".

### Lần đầu sử dụng
1. Cửa sổ máy chủ (màu đen) in **mã thiết lập** gồm 6 chữ số. Trang web hiện màn **Thiết lập lần đầu**: nhập mã và tạo tài khoản **quản trị** (admin).
2. **Bảng quản lý → Lớp học**: tạo lớp, gắn level (1 Robotics / 2 Scratch / 3 Python), gán giáo viên phụ trách.
3. **Giáo viên**: thêm giáo viên. Lần đầu đăng nhập, giáo viên phải đặt mật khẩu mới.
4. **Học sinh**: thêm từng em, hoặc **Nhập từ Excel / CSV** cả lớp, rồi **In thẻ đăng nhập**.
5. Học sinh đăng nhập bằng tên đăng nhập và mật khẩu trên thẻ (không cần email, không tự đăng ký được), rồi vào thẳng chỗ đang học.

### Ba loại tài khoản
| | Học sinh | Giáo viên | Quản trị viên (admin) |
|---|---|---|---|
| Ai tạo | giáo viên hoặc admin | admin | admin (người đầu tiên: dùng mã thiết lập) |
| Học, làm bài, dự án | ✔ (theo level của em) | ✔ (mọi bài mở sẵn, để chuẩn bị bài) | ✔ |
| Học sinh | — | chỉ học sinh các lớp mình phụ trách: tạo, sửa, đổi level, chuyển giữa các lớp của mình, khóa, đặt lại mật khẩu, in thẻ, nhập Excel | mọi học sinh, thêm quyền **xóa** |
| Lớp học | — | xem lớp của mình, **mở / khóa từng bài** (hoặc bật "mở hết bài") cho lớp mình | tạo / sửa / xóa lớp, gắn level, gán giáo viên; mở / khóa bài cho mọi lớp |
| Bảng xếp hạng thi đua (theo tháng) | ✔ cả trung tâm / cùng level / lớp của em | ✔ mọi level, mọi lớp | ✔ |
| Quản lý giáo viên, xem nhật ký | — | — | ✔ |
| Tiến độ, báo cáo | — | học sinh của mình | toàn trung tâm; xuất Excel / CSV |
| Soạn bài, vẽ sân, gói bài học, trình chiếu, xem lời giải mẫu | — | ✔ | ✔ |

### Ba level, ba giao diện
Học sinh đăng nhập là vào thẳng giao diện và lộ trình của level mình; không mở được bài hay giao diện của level khác.

| | Level 1 – Robotics | Level 2 – Scratch | Level 3 – Python |
|---|---|---|---|
| Giao diện | Robot ảo trên sân + **khối lệnh** (không có Python) | **Sân khấu** 480 × 360 + nhân vật + phông nền + khối lệnh kiểu Scratch | **Khu lập trình Python riêng** (không robot): đề bài + ví dụ, trình soạn, bảng kết quả (có ô nhập cho `input()`), khung vẽ của rùa |
| Lộ trình | 3 chương, 20 bài: Làm quen · Cảm biến & điều kiện · Biến & hàm | 3 chương, 12 bài: Hoạt hình · Sự kiện & tương tác · Làm trò chơi | 5 chương, 30 bài: Nhập, xuất & biến · Điều kiện · Vòng lặp · Danh sách, chuỗi & thuật toán · Đồ họa với rùa |
| Tự do sáng tạo | Sân tự do + Dự án của em (khối) | Sân khấu tự do + Dự án sân khấu | Lập trình tự do + Dự án của em (Python) |

- Đổi level của học sinh (Bảng quản lý → Học sinh, hoặc đổi level cả lớp): lần đăng nhập sau em vào giao diện level mới với tiến độ riêng; tiến độ, dự án ở level cũ vẫn giữ nguyên (đổi lại là thấy).
- Giáo viên / admin chọn level ngay trên trang chủ (**Xem giao diện học sinh: Level 1 / 2 / 3**) để chuẩn bị bài; mọi bài đều mở sẵn.
- Máy chủ chỉ nhận dữ liệu học tập của học sinh ở **level hiện tại** của em (hoặc level em đã từng học — bài làm lúc mất mạng ngay trước khi được đổi level), không chỉ dựa vào việc ẩn giao diện.
- **Bài học do thầy cô mở:** học sinh chỉ làm được những bài thầy cô (hoặc admin) đã mở cho lớp (**Bảng quản lý → Lớp học → Mở / khóa bài**), hoặc mọi bài khi lớp bật "Mở hết bài". Máy chủ cũng kiểm tra: bài chưa mở thì không ghi sao, không tính điểm.
- **Thi đua hằng tháng:** mỗi sao mới +10 điểm, mỗi huy hiệu mới +20 điểm; nút **Bảng xếp hạng** trên trang chủ (và trong Bảng quản lý) cho mọi người xem bảng của cả trung tâm, cùng level hoặc theo lớp, xem lại được các tháng trước.

Mọi quyền được kiểm tra **ở máy chủ** (giao diện chỉ ẩn nút cho gọn). Mật khẩu được băm bằng scrypt; phiên đăng nhập dùng cookie HttpOnly; nhập sai nhiều lần thì bị chặn tạm. Bảo mật, sao lưu, quên mật khẩu: xem [HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md).

> Nếu Excel trên máy dùng dấu `;` để ngăn cột, file CSV sẽ bị dồn vào một cột. Khi đó hãy dùng nút **Xuất Excel** (file .xlsx).

## 2. Phát triển

```bash
npm install          # một lần
npm run build        # đóng gói vào dist/
npm run dev          # tự đóng gói lại khi sửa code
npm start            # chạy máy chủ (giao diện + API) tại http://localhost:8080 và mở trình duyệt
npm run server       # chạy máy chủ, không mở trình duyệt
npm test             # toàn bộ kiểm thử (cần Edge hoặc Chrome trên máy)
npm run test:quick   # bỏ qua kiểm thử trình duyệt
```

## 3. Kiến trúc

```
src/
  engine/    (1) Động cơ mô phỏng — không phụ thuộc giao diện, chạy được trong Node
             world.js: robot 2 bánh vi sai, va chạm, bút vẽ, cảm biến; bước cố định 60 Hz
  lang/      (2a) Trình thông dịch Python: lexer → parser → compiler → bytecode → máy ảo
             friendly.js: thông báo lỗi thân thiện tiếng Việt / tiếng Anh
             lint.js: kiểm tra code khi đang gõ (dùng chung parser với máy ảo)
  runtime/   (2b) Bộ thực thi: nối máy ảo với thế giới mô phỏng (module `robot`, Runner)
             robotDocs.js: mô tả tiếng Việt / tiếng Anh + ví dụ của mọi lệnh robot
  lessons/   (2c) Bài học: đọc bài (lessonModel), bộ chấm (grader), phân tích code (metrics),
             chạy chấm không hiển thị (runLesson), tiến độ / XP / huy hiệu (progress) — chạy được cả trong Node
  studio/    (2d) Sân khấu Level 2: bộ chạy kịch bản 30 khung hình/giây, tất định (runtime.js), máy chấm có giả lập
             bấm phím / bấm chuột (grader.js), thư viện nhân vật / phông nền / âm thanh vẽ bằng SVG (library.js),
             định nghĩa khối (spec.js), bài học viết gọn (compact.js, lessonModel.js) — chạy được cả trong Node
  ui/        (3) Giao diện: Blockly (blocks/), trình soạn Python (pyeditor.js), Trợ giúp (help/), sân khấu Level 2 (studio/),
             sân Canvas (stage.js), góc nhìn 3D (view3d/: sân robot và sân khấu, Three.js, gói riêng tải khi bật), trang chủ (home.js), thẻ bài học (lessonPanel.js), hồ sơ, dự án,
             hướng dẫn lần đầu (tour.js), đăng nhập (login.js), tài khoản (accountDialog.js), đồng bộ (sync.js),
             Bảng quản lý (teacher/teacherView.js + admin/: học sinh, giáo viên, lớp, tiến độ, nhật ký, nhập Excel, in thẻ),
             trình soạn bài, trình chỉnh sân (teacher/)
  data/      (4) Dữ liệu dạng JSON: fields/*.json (mỗi sân một file), lessons/*.json (bài robot: Level 1 và Level 3),
             stage-lessons/*.json (bài sân khấu Level 2), levels.json (các chương, mỗi chương thuộc một level),
             badges.json (huy hiệu, theo level), lessonRegistry.js (lộ trình riêng của từng level)
  view3d/    Dựng cảnh 3D không phụ thuộc WebGL (khối tường / chướng ngại, tư thế robot, các góc quay; tấm bìa nhân vật
             theo lớp trên sân khấu 3D) — dùng chung cho trình vẽ 3D và kiểm thử
  accounts/  Quy tắc tài khoản dùng chung cho máy chủ và giao diện (tên đăng nhập, level, mật khẩu),
             đọc / ghi Excel .xlsx + CSV (sheet.js), đọc danh sách học sinh (importRows.js)
server/      Máy chủ Node (không framework): main.mjs khởi động; config.mjs kết nối MySQL (DATABASE_URL / data/mysql.env);
             app.mjs định tuyến, phiên đăng nhập, kiểm tra quyền; db.mjs MySQL 8 (mysql2), giao dịch + thử lại lỗi tạm thời;
             schema.mjs chạy migration (migrations/*.sql, chạy lại được, khóa GET_LOCK); backup.mjs + sqldump.mjs sao lưu .sql.gz;
             convert-to-mysql.mjs chuyển dữ liệu của bản PostgreSQL cũ sang MySQL (npm run convert); migrate.mjs;
             security.mjs băm scrypt, giới hạn đăng nhập sai; api/ (đăng nhập, tài khoản, lớp, dữ liệu học sinh, báo cáo);
             reset-password.mjs đặt lại mật khẩu khi quản trị viên quên; create-admin.mjs tạo thêm tài khoản quản trị từ máy chủ
public/      index.html, biểu tượng, manifest
tests/       kiểm thử tự động
deploy/      VPS bằng Docker: upload-to-vps.sh (một lệnh từ máy này: gửi mã + cài đặt / cập nhật), vps/setup.sh (cài Docker,
             tạo .env), vps/deploy.sh, vps/restore.sh, vps/backup.sh (pg_dump hằng ngày), vps/Caddyfile (https), vps/lib.sh
tools/       tạo biểu tượng, đo hiệu năng
```

**Dữ liệu học sinh lưu trên máy chủ.** Mỗi lần lưu, bài làm vẫn được ghi ngay trên máy (IndexedDB) rồi xếp vào hàng đợi gửi lên máy chủ; mất mạng thì hàng đợi được giữ lại và tự gửi khi có mạng. Khi đăng nhập, dữ liệu trên máy chủ được kéo về và gộp: tiến độ giữ thành tích cao nhất (không bao giờ mất sao hay huy hiệu vì một máy gửi bản cũ); bài làm, dự án lấy bản sửa sau cùng. Mỗi level có không gian dữ liệu riêng, nên đổi level không làm mất tiến độ ở level cũ. Bài học và sân do giáo viên soạn cũng lưu trên máy chủ, dùng chung cả trung tâm.

**Một bộ thực thi duy nhất.** Khối lệnh được dịch thành Python rồi chạy trên cùng máy ảo với Python gõ tay, nên robot hành xử giống hệt ở hai chế độ (có kiểm thử chứng minh).

**Mỗi nhịp mô phỏng (1/60 giây):** chương trình chạy tới khi phải chờ robot (đi, rẽ, chờ) hoặc hết 10 000 lệnh, rồi thế giới tiến một bước. Vì vậy:
- kết quả luôn giống nhau mỗi lần chạy, ở mọi tốc độ (0,5×–4×) và trên mọi máy; `random` có hạt giống cố định;
- `while True` không bao giờ làm treo trình duyệt, và nút Dừng / phím Esc dừng ngay lập tức.

### Vì sao tự viết trình thông dịch Python thay vì Skulpt / Pyodide?
- **Tất định và dừng được ở bất kỳ lệnh nào:** máy ảo chạy theo "ngân sách lệnh" gắn với nhịp 60 Hz. Skulpt nhường quyền theo thời gian thực (không tất định); Pyodide (~10 MB) cần Web Worker + SharedArrayBuffer để dừng vòng lặp vô hạn, phức tạp khi triển khai và nặng cho Chromebook.
- **Nhẹ:** toàn bộ ứng dụng (gồm Blockly) ~1 MB JS, tải nhanh, chạy tốt trên máy yếu.
- **Lỗi thân thiện, đúng dòng, đúng khối:** mỗi lỗi có mã riêng nên dịch được sang tiếng Việt kèm gợi ý sửa.
- Độ chính xác được kiểm chứng bằng cách so kết quả với CPython 3.13 thật (44 chương trình mẫu + các lỗi thường gặp: cùng output, cùng loại lỗi, cùng số dòng).
- Hỗ trợ: biến, số nguyên lớn, số thực (in giống Python), chuỗi/f-string/format, list/tuple/dict/set, comprehension, hàm (mặc định, `*args`, `**kwargs`, closure, `global`/`nonlocal`, đệ quy, lambda, decorator), `if/elif/else`, `for/while/else`, `break/continue`, `try/except/else/finally`, `raise`, `assert`, `import math/random/time`. Chưa hỗ trợ: `class`, `with`, `yield`.

### Thư viện khác
- **Three.js 0.170.0** (góc nhìn 3D, như đặc tả gợi ý) — đóng thành gói riêng `dist/view3d.js` (~530 KB), chỉ tải khi em bấm nút 3D lần đầu, nên ứng dụng vẫn mở nhanh như cũ trên máy yếu; sau lần đầu được lưu cho chế độ ngoại tuyến.
- **Blockly 12.5.1** (khối lệnh) — renderer bo tròn, bảng màu và biểu tượng riêng; các chuỗi giao diện của Blockly được dịch lại vì bản dịch tiếng Việt có sẵn đã cũ và còn sót tiếng Anh.
- **CodeMirror 6** (trình soạn Python) — chọn bản 6 vì gõ tốt trên máy tính bảng / bàn phím ảo, có sẵn tự thụt lề, gợi ý và gạch chân lỗi; phần gợi ý lệnh và báo lỗi dùng chính parser của máy ảo nên luôn khớp với lúc chạy thật.
- **Canvas 2D** cho sân: phần tĩnh và nét vẽ đã xong được vẽ sẵn vào lớp đệm, mỗi khung hình chỉ dán ảnh + vẽ robot.
- **esbuild** đóng gói; phông **Plus Jakarta Sans** (chữ giao diện), **Baloo 2** (tiêu đề), **Nunito** (chữ trên khối lệnh, sân, sân khấu) và **JetBrains Mono** (code) — đều đủ dấu tiếng Việt — được nhúng vào CSS để chạy được cả khi mở file trực tiếp và khi offline.

## 4. Thêm sân mới (không sửa code)

Tạo file `src/data/fields/<ten>.json` rồi `npm run build`. Đơn vị cm, gốc tọa độ ở góc dưới bên trái, hướng 0° = lên trên, tăng theo chiều kim đồng hồ.

```json
{
  "id": "vi-du", "order": 3,
  "name": { "vi": "Sân ví dụ", "en": "Example" },
  "description": { "vi": "…", "en": "…" },
  "width": 200, "height": 200, "border": true, "background": "#F6F3EA",
  "grid": { "minor": 10, "major": 50, "labels": true, "axes": true, "style": "lines" },
  "start": { "x": 100, "y": 30, "heading": 0 },
  "zones":  [{ "shape": "rect", "x": 150, "y": 150, "w": 40, "h": 40, "color": "green", "label": "Đích" }],
  "lines":  [{ "points": [[20, 20], [180, 20], [180, 180]], "width": 2.5, "color": "black" }],
  "walls":  [{ "x1": 60, "y1": 0, "x2": 60, "y2": 120, "t": 3 }],
  "boxes":  [{ "x": 120, "y": 60, "w": 20, "h": 20, "color": "gray" }],
  "objects": [{ "type": "cube", "x": 50, "y": 100, "color": "red" }]
}
```

- `objects`: vật đẩy được / gắp được — `cube` (khối vuông), `ball` (bóng), `can` (lon), `person` (người cần giải cứu); thêm `"movable": false` nếu không đẩy được, `"grabbable": false` nếu không gắp được.
- `lines[].curve: true` làm mượt đường (dùng cho đường dò line), `closed: true` để khép kín.
- `zones[].label` là chuỗi hoặc `{ "vi": "Đích", "en": "Goal" }`; `"labelPos": "top"` đặt nhãn ở mép trên vùng.
- Mê cung sinh tự động: `"generator": { "type": "maze", "cols": 6, "rows": 6, "cell": 40, "seed": 7 }` — tường, điểm xuất phát và ô Đích (id `goal`) được tạo sẵn; nút **Mê cung mới** đổi hạt giống và lưu vào dự án.

**12 sân có sẵn:** Sân lưới tọa độ, Bảng vẽ, Mê cung dễ / vừa / khó, Đường dò line, Đếm vạch, Phân loại màu, Vượt chướng ngại, Đẩy khối / Sumo, Giải cứu, Sân tự do. Mỗi sân (trừ sân tự do) đều có lời giải mẫu bằng Python trong `tests/fields.test.mjs`, sẽ dùng làm lời giải bài học ở GĐ4.

## 4b. Thêm bài học mới (không sửa code)

Tạo file `src/data/lessons/<id>.json` (tên file trùng `id`) rồi `npm run build`. Bài tự hiện trên bản đồ theo `level` (mã chương trong `levels.json`: 1–3 thuộc Level 1 – Robotics; 31–35 thuộc Level 3 – Python) và `order`. Bài Level 3 có `"kind": "py"` — xem mô tả định dạng ở đầu `src/pylab/lessonModel.js` (đề bài, ví dụ vào / ra, bộ test ẩn chỉ cần dữ liệu vào — kết quả đúng lấy từ lời giải mẫu; bài vẽ `"graphics": true` chấm bằng cách so hình với lời giải).

```json
{
  "id": "1-4-hinh-vuong", "level": 1, "order": 4, "tags": ["draw"],
  "title": { "vi": "Vẽ hình vuông", "en": "Draw a square" },
  "goal":  { "vi": "Vẽ hình vuông cạnh 100 cm…", "en": "…" },
  "intro": { "vi": "Hướng dẫn ngắn, dùng **đậm** và `code`…", "en": "…" },
  "hints": [{ "vi": "Gợi ý 1", "en": "…" }, { "vi": "Gợi ý 2", "en": "…" }, { "vi": "Gợi ý 3", "en": "…" }],
  "modes": ["blocks"],
  "blocks": ["forward", "turn_right", "pen_down", "repeat", "@pen", "variables"],
  "starter":  { "blocks": [["pen_down"]] },
  "solution": { "blocks": [["pen_down"], ["repeat", 4, [["forward", 100], ["turn_right", 90]]]] },
  "field": { "base": "canvas", "start": { "x": 60, "y": 60, "heading": 0 } },
  "variants": [],
  "end": "program", "timeLimit": 40,
  "pass":   [{ "type": "drawShape", "tolerance": 4 }],
  "stars2": [{ "type": "mustUse", "feature": "loop" }],
  "stars3": [{ "type": "maxBlocks", "count": 4 }]
}
```

- **Khối lệnh viết gọn:** mỗi câu lệnh là `[tên khối bỏ "rb_", các ô theo thứ tự]`, ví dụ `["if_else", ["color_is", "green"], [...], [...]]`, `["set", "đếm", 0]`, `["change", "đếm", 1]`, `["get", "đếm"]`, `["def", "hình vuông", ["cạnh"], [...]]`, `["call", "hình vuông", 50]`. Cũng có thể ghi thẳng trạng thái Blockly. Bài Python dùng `"python": "…"`.
- **`blocks`:** khối được phép (tên viết tắt, `@nhóm` = cả nhóm, `variables` / `functions` = nhóm Biến / Khối của em); `"all"` = mọi khối.
- **`field`:** id sân có sẵn, hoặc `{ "base": id, ...thay đổi }`. **`variants`:** các sân thử thêm (mỗi phần tử ghi đè một số khóa của sân, ví dụ `walls`, `zones`, `start`, `generator.seed`) — chương trình phải đạt trên **mọi** sân thử nên không thể "học thuộc" quãng đường.
- **`end`:** `"program"` (chấm khi chương trình chạy xong) hoặc `"goal"` (dừng và chấm ngay khi đạt mọi điều kiện `pass` — dùng cho bài có vòng lặp mãi mãi như dò line, mê cung). **`timeLimit`:** giây theo đồng hồ mô phỏng.
- **Điều kiện chấm** (`pass` = 1 sao, thêm `stars2` = 2 sao, thêm `stars3` = 3 sao): `reachZone` (về vùng), `visitZones` (đi qua các điểm theo thứ tự — có thể dùng vùng ẩn `"hidden": true`), `stayInZone`, `drawShape` (vẽ giống hình của lời giải, có dung sai, chấp nhận hình lật / xoay / dời chỗ), `objectsInZone`, `objectsOutOfZone`, `noCollision`, `touch`, `maxTime`, `maxBlocks`, `maxLines`, `mustUse` (`loop`, `nested_loop`, `for`, `while`, `if`, `function`, `variable`, `list`, `sensor`), `requireMode`, `output` (`matchSolution: true` = in ra giống lời giải trên từng sân thử), `sensorRange`, `floorColor`, `beep`, `pose`, `say`.
- `npm test` tự chạy lời giải mẫu của mọi bài trên mọi sân thử và báo lỗi nếu chưa đạt 3 sao, hoặc nếu code khởi đầu đã đạt sẵn. `node tests/lessons.test.mjs --times` in thời gian chạy của lời giải để chọn mức `maxTime`.

## 4c. Thêm bài sân khấu Level 2 (không sửa code)

Cách dễ nhất: **Bảng quản lý → Bài học → Bài sân khấu mới**. Bài có sẵn của ứng dụng thì thêm bằng file như dưới đây.

Tạo file `src/data/stage-lessons/<id>.json` rồi `npm run build`. `level` là 21, 22 hoặc 23 (ba chương của Level 2).

```json
{
  "id": "sc-2-1-phim-mui-ten", "level": 22, "order": 1,
  "title": { "vi": "Điều khiển bằng phím mũi tên", "en": "…" }, "goal": { … }, "intro": { … }, "hints": [{ … }, { … }, { … }],
  "blocks": ["@events", "change_x", "change_y"],
  "starter":  { "backdrop": "park", "sprites": [{ "name": "Rô-bô", "lib": "robo", "x": 0, "y": 0, "scripts": [] }] },
  "solution": { "scripts": { "Rô-bô": [{ "hat": "key", "key": "right", "do": [["change_x", 10]] }] } },
  "run": { "time": 3, "inputs": [{ "t": 0.5, "key": "right" }, { "t": 1.5, "click": "Rô-bô" }] },
  "pass":   [{ "type": "axisMoved", "sprite": "Rô-bô", "axis": "x", "min": 10 }],
  "stars2": [{ "type": "uses", "blocks": ["when_key"] }],
  "stars3": [{ "type": "maxBlocks", "count": 8 }]
}
```

- **Kịch bản viết gọn:** `{ "hat": "flag" | "key" | "click" | "receive" | "clone", "key": "space", "msg": "tin 1", "do": [câu lệnh…] }`; câu lệnh là `[tên khối, các ô…]` (vd `["move", 10]`, `["say_secs", "Xin chào!", 2]`, `["repeat", 4, [...]]`, `["if", ["touching", "Táo"], [...]]`, `["set_var", "điểm", 0]`, `["change_var", "điểm", 1]`); biểu thức: `["var", "điểm"]`, `["random", 1, 10]`, `["+", a, b]`, `["=", a, b]`…
- **`run`:** máy chấm chạy chương trình `time` giây (đồng hồ mô phỏng 30 khung hình/giây, kết quả luôn giống nhau) và tự bấm phím / giữ phím (`dur`) / bấm vào nhân vật theo `inputs`.
- **Điều kiện chấm:** `said`, `costumeChanges`, `moved`, `reached`, `endIn`, `axisMoved`, `soundPlayed`, `broadcast`, `received`, `touched`, `varEquals`, `varAtLeast`, `clones`, `penLength`, `backdropChanged`, `sizeChanged`, `uses`, `usesAny`, `maxBlocks`, `noErrors`.
- `npm test` kiểm tra mọi bài sân khấu: lời giải mẫu đạt 3 sao, chỉ dùng khối được phép, code khởi đầu chưa đạt.

## 5. Lệnh robot (Python)

| Nhóm | Lệnh |
|---|---|
| Di chuyển | `robot.forward(cm)`, `robot.backward(cm)`, `robot.turn_left(deg)`, `robot.turn_right(deg)`, `robot.turn_to(heading)`, `robot.drive(speed)`, `robot.stop()`, `robot.set_speed(percent)` |
| Thời gian | `robot.wait(seconds)` |
| Cảm biến | `robot.distance()`, `robot.color()`, `robot.brightness()`, `robot.is_bumped()`, `robot.heading()`, `robot.x()`, `robot.y()` |
| Bút vẽ | `robot.pen_down()`, `robot.pen_up()`, `robot.pen_color(name)`, `robot.pen_width(size)`, `robot.clear_drawing()` |
| Tay gắp | `robot.arm_down()`, `robot.arm_up()`, `robot.grab()`, `robot.release()`, `robot.is_holding()` |
| Nhận biết vật | `robot.object_color()` — màu của vật ngay trước mũi robot (hoặc vật đang gắp), `"none"` nếu không có |
| Hiển thị & âm thanh | `robot.led(color)`, `robot.say(text)`, `robot.beep()` |

Màu nhận cả tên tiếng Anh (`"red"`), tiếng Việt (`"đỏ"`, có hoặc không dấu) và mã `"#ff0000"`.

Ngoài ra dùng được `print()`, `input()` (học sinh gõ câu trả lời ngay trong Bảng thông báo) và các thư viện `math`, `random`, `time`. Mô tả đầy đủ từng lệnh kèm ví dụ có trong trang **Trợ giúp** (nút **?** hoặc phím F1) và hiện ngay khi gõ `robot.`.

## 6. Giả định đã chọn (có thể đổi nếu trung tâm muốn khác)

- Tên ứng dụng **Cố Learn** (`CONFIG.appName` trong `src/config.js`; tên cũ RoboNhí), màu chính xanh lá ngọc lục bảo `#047857` (bản 2.7; trước đó hồng). Tên + màu đổi ở `src/config.js`; tên trong `public/index.html` và `public/manifest.webmanifest` sửa tay cho khớp. Các màu còn lại của giao diện là biến CSS ở đầu `src/ui/styles.css`.
- Sân lưới **200 × 200 cm**, gốc (0, 0) ở góc dưới trái để học sinh nhỏ chỉ dùng số dương; bảng vẽ 240 × 240 cm.
- Robot: thân ~19 cm, va chạm dạng tròn bán kính 11 cm (quay tại chỗ không bao giờ kẹt tường). Tốc độ mặc định 50% = 30 cm/s và 90°/giây; `set_speed` áp dụng cho cả đi và rẽ.
- Đi thẳng / rẽ chính xác tuyệt đối (không mô phỏng trượt bánh) để dễ chấm bài "vẽ đúng hình".
- Bấm **Chạy** luôn đặt lại sân trước khi chạy (để mỗi lần chạy giống nhau, phục vụ chấm bài).
- Khi robot bị tường chặn quá 0,25 giây, lệnh đi kết thúc và chương trình chạy tiếp; `robot.is_bumped()` cho biết đang chạm.
- `robot.drive()` không chờ; nếu chương trình hết lệnh mà robot còn chạy thì robot chạy tiếp tới khi bị chặn 1 giây (hoặc bấm Dừng).
- Chỉ các khối gắn dưới khối **khi bấm Chạy** mới chạy; khối rời bị tô xám.
- Bổ sung so với danh sách API: `robot.pen_width(size)` (1–20) và `robot.clear_drawing()`.
- Phím Tab trong Python được tính là 4 dấu cách.
- **GĐ2 — tay gắp:** muốn gắp được, tay gắp phải đang hạ và vật phải chạm mũi robot (cách điểm kẹp ≤ 4 cm); gắp hụt thì Bảng thông báo nhắc cách sửa (mỗi lần chạy nhắc một lần). Vật đang gắp đi theo robot và không va chạm. Nâng/hạ tay mất 0,6 s, kẹp/nhả 0,4 s.
- Robot đẩy được vật nhẹ; vật bị kẹt vào tường thì robot cũng dừng (không đi xuyên vật).
- Bổ sung 2 lệnh ngoài danh sách API để làm được bài phân loại màu và giải cứu: `robot.object_color()` và `robot.is_holding()`. Cảm biến `robot.color()` vẫn chỉ đọc màu **mặt sân** như đặc tả.
- Khối danh sách đánh số vị trí **từ 0** giống Python (chú thích trên khối ghi rõ), để lên cấp 4 chuyển sang Python không phải học lại.
- Tên biến và tên "Khối của em" giữ nguyên tiếng Việt có dấu trong Python (`số bước` → `số_bước`), vì Python 3 cho phép.
- Khối "chờ đến khi" sinh `while not …: pass`; khối "đếm i từ a đến b" tính cả số cuối (`range(a, b + 1)`).
- Đường dò line được thiết kế với bán kính cong đủ lớn để thuật toán bám mép đơn giản (1 cảm biến, quay 5° – tiến 1,5 cm) đi trọn vòng.
- **GĐ3 — chuyển chế độ:** dự án giữ cả khối lệnh lẫn code Python. Bấm thẻ **Python** lần đầu (hoặc khi em chưa tự sửa code) thì code được sinh từ khối; nếu em đã tự viết code thì giữ nguyên code của em. Nút **Viết tiếp bằng Python** / **Lấy code từ khối** lấy lại code từ khối, và hỏi trước nếu sẽ thay code em đã viết (Ctrl+Z lấy lại được). Python **không** tự chuyển ngược thành khối, vì code tự viết thường không có khối tương ứng.
- Code sinh từ khối thụt lề 4 dấu cách (chuẩn Python), giống trình soạn, để viết tiếp không bị lỗi thụt lề.
- Lỗi khi gõ: lỗi (đỏ) chặn chạy giống Python thật; lưu ý (vàng, ví dụ quên `()` sau lệnh robot, tên biến chưa có, tên màu tiếng Việt khi so sánh với `robot.color()`) không chặn chạy, chỉ hiện trong Bảng thông báo khi bấm Chạy.
- Trong lúc chờ học sinh trả lời `input()`, đồng hồ mô phỏng đứng yên (robot không đi thêm), để kết quả không phụ thuộc học sinh gõ nhanh hay chậm.
- Cỡ chữ code 11–28 px (mặc định 15), lưu theo máy.
- **GĐ4 — hồ sơ** (từ bản 2.0 thay bằng tài khoản, xem cuối mục này): mỗi học sinh có hình đại diện là 1 trong 12 robot; tiến độ, huy hiệu và dự án tách riêng từng em. Mở lại trang thì vào đúng chỗ đang học (bài học hoặc dự án).
- **Mở khóa (từ bản 2.1):** bài học do thầy cô mở cho từng lớp — **Bảng quản lý → Lớp học → Mở / khóa bài**, chọn từng bài hoặc cả chương; hoặc đánh dấu "Mở hết bài cho học sinh lớp này". Lớp mới chưa mở bài nào; học sinh chưa vào lớp nào thì chưa có bài nào được mở. Bài đang khóa vẫn hiện trên lộ trình (có ổ khóa, vẫn thấy số sao đã đạt nếu bị khóa lại sau khi làm). Khóa lại một bài thì sao đã đạt vẫn giữ, chỉ không làm tiếp được. Học sinh đang ở trang chủ tự thấy bài vừa mở (máy hỏi lại máy chủ mỗi 30 giây, khi quay lại cửa sổ và khi em bấm vào bài đang khóa). Giáo viên và admin luôn thấy mọi bài. Tài khoản đã nhớ trên máy từ bản cũ, mở khi mất mạng: tạm mở dần theo thứ tự như trước cho tới lần có mạng.
- **Điểm thi đua và bảng xếp hạng:** điểm do máy chủ tính, ghi theo giờ máy chủ: mỗi sao mới +10 (1 sao lên 3 sao: +20), mỗi huy hiệu mới +20; làm lại không có sao mới thì không cộng. Bảng tính theo tháng dương lịch, giờ Việt Nam (UTC+7), mỗi tháng bắt đầu lại từ 0. Bằng điểm: ai đạt số điểm đó trước xếp trên. Chỉ tính học sinh; tài khoản đang bị khóa không hiện. Bảng hiện họ tên, hình robot, lớp, số điểm / sao / huy hiệu của tháng (không hiện tên đăng nhập). Hiện 100 bạn đứng đầu; em ở ngoài top 100 vẫn thấy hạng của mình.
- **Sao và XP:** đạt điều kiện bắt buộc = 1 sao; thêm điều kiện "tối ưu" (ít khối hơn, dùng vòng lặp/hàm, nhanh hơn, không va chạm…) = 2–3 sao. Mỗi sao 10 XP, chỉ cộng phần tăng thêm; mỗi huy hiệu +20 XP; 6 cấp bậc từ "Tập sự" tới "Bậc thầy robot".
- **Chấm bài:** lần chạy học sinh nhìn thấy được chấm trực tiếp; nếu đạt, các sân thử còn lại được chạy ngầm từng phần nhỏ (trang không bị đứng) rồi mới công bố kết quả. Bấm Dừng thì không chấm; chương trình lỗi tính là một lần thử chưa đạt.
- **Bước 2 — 3 level:** Level 1 chỉ dùng khối lệnh (không có nút chuyển sang Python, không có khung "Xem Python"); Level 3 chỉ dùng Python (dự án làm bằng khối, nếu có, được mở thành code Python sinh từ khối). Nút chuyển Khối / Python và khung "Xem Python" chỉ còn khi giáo viên soạn code cho bài. Số chương đánh lại trong từng level ("Chương 1 · Bài 2").
- Bài Level 3 chương 1–2 là bản Python của các bài robot cơ bản (cùng sân, cùng cách chấm, lời giải viết bằng Python, sao thứ 3 tính theo số dòng code).
- **Sân khấu Level 2:** bấm **Chạy** luôn chạy lại từ vị trí ban đầu (vị trí đặt sẵn của nhân vật không bị thay đổi khi chạy); sân khấu "đang chạy" tới khi bấm **Dừng** để còn nhận phím / chuột; dự án không có kịch bản "khi bấm phím / khi bấm vào" thì tự dừng khi chạy xong. Khi đang chạy, mỗi lần chạy có số ngẫu nhiên khác nhau; máy chấm dùng hạt giống cố định. Mỗi dự án tối đa 30 nhân vật, 300 bản sao. Biến dùng chung cho mọi nhân vật.
- **Kiểm tra bài** ở Level 2 là nút riêng (máy chấm chạy thử chương trình trong nền, tự bấm phím / bấm chuột nếu bài cần), vì nút Chạy dùng để chơi thử.
- Lời giải mẫu nằm trong dữ liệu bài nhưng không hiện ở giao diện học sinh; tài khoản giáo viên / admin xem được.
- **GĐ5 — giáo viên:** bài và sân giáo viên tự soạn lưu trên máy chủ, dùng chung cả trung tâm; gói bài học dùng để chép sang trung tâm / máy chủ khác. Bài tự soạn mặc định đứng sau các bài có sẵn của cùng chương (đổi bằng "Thứ tự trong cấp") và cũng phải được thầy cô mở cho lớp như mọi bài khác. Giáo viên soạn bài robot cho Level 1 (khối lệnh) hoặc Level 3 (Python): chọn chương nào thì chế độ theo level của chương đó. Bài sân khấu Level 2: **Bảng quản lý → Bài học → Bài sân khấu mới** (hoặc "Nhân bản để sửa" một bài có sẵn); dự án khởi đầu và lời giải mẫu soạn ngay trên sân khấu, có nút "Kiểm tra bài" để chấm thử. Vẫn thêm được bằng file JSON (mục 4c).
- Bài có sẵn không sửa trực tiếp (để bản cập nhật sau không ghi đè công sức của trung tâm) — dùng "Nhân bản để sửa".
- Trình chỉnh sân bắt dính lưới 5 cm (giữ Alt để đặt tự do); tối đa 600 × 600 cm. Sân mê cung tự sinh không nhân bản để sửa được (tường do máy sinh); bài trên sân mê cung có tùy chọn "Số mê cung thử".
- **Trình chiếu** chỉ có với tài khoản giáo viên / admin; không lưu lại sau khi tải trang.
- **Hướng dẫn 5 bước** hiện một lần cho mỗi tài khoản, lần đầu vào khu lập trình; xem lại ở Trợ giúp → Bắt đầu.
- **Màu dễ phân biệt** (Tài khoản → Hiển thị) đổi bảng màu các nhóm khối sang bảng màu dựa trên Okabe–Ito; mọi thông tin màu sắc khác đều đã có chữ hoặc biểu tượng đi kèm (tên vùng trên sân, tên màu trong bảng cảm biến, biểu tượng trên nút).

**Tài khoản (bản 2.0, bước 1):**
- Không có tự đăng ký. Admin đầu tiên được tạo bằng **mã thiết lập** in ở cửa sổ máy chủ (hoặc biến `ADMIN_USERNAME` / `ADMIN_PASSWORD` khi chạy trên đám mây). Admin có thể tạo thêm admin khác. Hệ thống luôn giữ ít nhất một admin đang hoạt động; không ai tự xóa, tự khóa hay tự hạ quyền mình được.
- **Xóa tài khoản chỉ admin làm được.** Giáo viên dùng **Khóa** để tạm ngừng (tiến độ vẫn còn). Giáo viên không đổi được tên đăng nhập, không tạo hay sửa lớp; họ chỉ mở / khóa bài (hoặc bật "mở hết bài") cho lớp mình.
- Tên đăng nhập là chữ thường không dấu, có thể kèm số, `.` `_` `-`, dài 3–32 ký tự. Để trống thì máy tự đặt theo kiểu quen thuộc ở Việt Nam: tên + chữ cái đầu của họ và tên đệm ("Nguyễn Minh Anh" → `anhnm`; trùng thì thêm số: `anhnm2`).
- Mật khẩu tự tạo cho học sinh dễ đọc, dễ gõ (ví dụ `bina472`, không có chữ dễ nhầm như l / 0 / 1). Học sinh: tối thiểu 6 ký tự; giáo viên / admin: tối thiểu 8. Giáo viên mới hoặc vừa được đặt lại mật khẩu phải đặt mật khẩu của riêng mình khi đăng nhập. Học sinh không bị bắt đổi, để thẻ đăng nhập luôn đúng.
- Mật khẩu chỉ hiện **một lần**, ngay khi tạo hoặc đặt lại (vì được lưu dạng băm). "In thẻ" cho học sinh cũ có hai lựa chọn: tạo mật khẩu mới rồi in, hoặc in thẻ để trống mật khẩu cho giáo viên điền tay.
- Mỗi học sinh thuộc tối đa một lớp; mỗi lớp có một level và có thể có nhiều giáo viên phụ trách. Thêm học sinh vào lớp thì em nhận level của lớp (vẫn đổi riêng được). Đổi level của lớp thì hỏi có đổi luôn level của học sinh trong lớp không. Không xóa được lớp còn học sinh.
- **Tạo hàng loạt:** tối đa 500 dòng mỗi lần. Có dòng lỗi thì **không tạo dòng nào** (tránh tạo dở dang) và báo lỗi từng dòng. Đọc được `.xlsx` và `.csv` (dấu `,` `;` hoặc tab; UTF-8 hoặc bảng mã Windows tiếng Việt); file `.xls` cũ phải lưu lại thành `.xlsx`.
- Phiên đăng nhập kết thúc khi đóng trình duyệt (tối đa 12 giờ không dùng). Chọn "Ghi nhớ trên máy này" thì giữ 30 ngày. Khóa tài khoản, đổi quyền hoặc đặt lại mật khẩu thì tài khoản đó bị đăng xuất khỏi mọi máy. Sai mật khẩu 5 lần thì bị chặn 1 phút, lần sau lâu gấp đôi.
- Đăng xuất thì xóa dữ liệu của tài khoản đó trên máy (chỉ giữ phần chưa kịp gửi lên máy chủ, để gửi khi đăng nhập lại). Máy dùng chung vì vậy không lộ bài của bạn khác.
- Mất mạng sau khi đã đăng nhập: ứng dụng vẫn mở được (qua localhost hoặc HTTPS), vẫn làm bài và lưu trên máy, rồi tự gửi khi có mạng. Đăng nhập mới thì cần mạng.
- Mỗi level có giao diện và lộ trình riêng (bước 2); dữ liệu học tập cũng tách theo level.
- Tiến độ do máy học sinh chấm rồi gửi lên. Máy chủ đảm bảo mỗi em chỉ ghi được dữ liệu của chính mình, chỉ nhận sao của bài có thật thuộc level của em và đã được mở cho lớp, chỉ nhận huy hiệu có thật của level đó; điểm thi đua do máy chủ tính. (Máy chủ không tự chạy lại bài để chấm, nên một học sinh rành kỹ thuật vẫn có thể tự gửi số sao cho bài **đã mở** mà không làm — nhưng không thể vượt quá 3 sao mỗi bài đã mở và số huy hiệu có thật.)

## 7. Kiểm thử tự động

| Bộ kiểm thử | Nội dung | Kết quả |
|---|---|---|
| `tests/python-diff.test.mjs` | So với CPython 3.13: 7 chương trình tổng hợp + 37 lỗi điển hình | 44/44 |
| `tests/sim.test.mjs` | Quãng đường, góc quay, hình khép kín, va tường, cảm biến, tất định, `while True` + Dừng, tạm dừng, tốc độ | 24/24 |
| `tests/blocks.test.mjs` | Python sinh từ khối; cùng chương trình bằng khối và bằng Python cho trạng thái mô phỏng giống hệt (cả điều kiện, biến tiếng Việt, danh sách, khối của em, tay gắp) | 22/22 |
| `tests/fields.test.mjs` | 12 sân hợp lệ; mê cung tất định và luôn có đường; đẩy vật, tay gắp; lời giải mẫu Python: mê cung (3 mức × 4 hạt giống), dò line, đếm vạch, phân loại màu, sumo, vượt chướng ngại, giải cứu | 13/13 |
| `tests/lint.test.mjs` | Kiểm tra khi gõ: sai tên lệnh robot (gợi ý tên đúng), sai số giá trị, quên `()`, tên màu, biến chưa có, thiếu `import`; thông báo lỗi trong hàm; mọi thông báo đều có tiếng Việt | 10/10 |
| `tests/lessons.test.mjs` | 42 bài robot (Level 1 + Level 3): dữ liệu hợp lệ, đủ song ngữ, khối dùng đúng giới hạn, lộ trình riêng từng level (Level 1 chỉ khối, Level 3 có Python); **lời giải mẫu của từng bài đạt 3 sao trên mọi sân thử**, code khởi đầu chưa đạt; so khớp hình vẽ; phân tích code; gộp kết quả nhiều sân thử; hết giờ; XP, mở khóa (theo thứ tự / theo bài thầy cô mở), huy hiệu | 52/52 |
| `tests/studio.test.mjs` | Sân khấu Level 2: thư viện nhân vật, chuyển động / thời gian (30 khung hình/giây), lặp mãi + bật lại + bút vẽ, phím / bấm chuột, gửi tin, bản sao + chạm, biến + số ngẫu nhiên tất định, máy chấm có giả lập bấm phím; mọi khối đều chạy được; **12 bài sân khấu: lời giải đạt 3 sao, đúng khối được phép, code khởi đầu chưa đạt**; ảnh / âm thanh tự tạo (chuẩn hóa, bỏ dữ liệu lạ, trang phục từ ảnh, phông nền tải lên, âm thanh tự ghi được máy chấm nhận), đổi tên nhân vật thì các khối đổi theo, tâm xoay của trang phục (khung bao, lật, xoay theo tâm), bài sân khấu giáo viên soạn + gói bài học | 16/16 |
| `tests/teacher.test.mjs` | Gói bài học (tạo / đọc / báo lỗi / gộp), bài giáo viên soạn trên sân tự vẽ được chấm đúng | 2/2 |
| `tests/view3d.test.mjs` | Dựng cảnh 3D: đổi toạ độ sân sang 3D, hướng robot khớp với mô phỏng ở mọi góc, tường (kể cả xiên) / chướng ngại / viền sân, vật được tay gắp nhấc lên, 5 góc quay (nghiêng, từ trên thấy hết sân, theo sau robot, mắt robot, ngắm robot — sát robot, thấy mặt robot ở mọi hướng); sân khấu 3D: xoay / lật / tâm xoay, bỏ nhân vật ẩn, góc phía trước vừa khít như sân khấu 2D; **nhân vật 3D**: biến đổi khoảng cách, hình tròn phồng thành khối (giữa dày nhất, hai mặt khép kín ở mép, đối xứng, chiều tam giác, pháp tuyến, toạ độ ảnh), phần mảnh mỏng hơn phần to, tâm xoay lệch, ảnh trong suốt không dựng, lưới tối đa 96 ô; các lớp giãn theo bề dày; góc ngắm nhân vật vừa khung | 11/11 |
| `tests/server.test.mjs` | Máy chủ thật + MySQL (cơ sở dữ liệu tạm cho mỗi bài, xóa sau khi xong; cần `TEST_DATABASE_URL` hoặc `data/mysql.env`): thiết lập lần đầu (mã đúng / sai, chỉ một lần), tạo admin từ biến môi trường, đăng nhập / đăng xuất, mật khẩu chỉ lưu dạng băm, cookie HttpOnly / ghi nhớ 30 ngày, giáo viên chỉ thấy và sửa học sinh lớp mình (gọi thẳng API cũng bị chặn), học sinh không gọi được API quản lý, khóa tài khoản (đăng xuất mọi máy), đặt lại mật khẩu (một / nhiều; tự chọn — quá ngắn bị từ chối, bỏ dấu cách hai đầu — hoặc để máy tạo), đổi mật khẩu của mình, đổi level giữ tiến độ cũ, đồng bộ hai máy không mất sao, dự án giữ bản sửa sau cùng, tạo hàng loạt (tự đặt tên đăng nhập, lỗi từng dòng, không tạo dở dang), lớp học, admin cuối cùng, nhật ký (không chứa mật khẩu), chặn đăng nhập sai nhiều lần, nội dung giáo viên soạn, báo cáo tiến độ, file tĩnh (gzip, ETag, chặn đường dẫn lạ), quên mật khẩu admin, chạy qua thư viện pg (giao thức PostgreSQL); dự án sân khấu Level 2 đồng bộ, học sinh không ghi được dữ liệu vào level khác; https trong mạng nội bộ (chứng chỉ gốc chỉ cho mạng nội bộ — chứng chỉ ghi tên ngoài bị từ chối, đổi IP tự cấp lại, cookie Secure, tải chứng chỉ không lộ khóa); **khóa bài theo lớp** (chỉ admin / giáo viên của lớp mở được, học sinh gửi thẳng sao của bài chưa mở / bài không có thật / huy hiệu không có thật đều bị bỏ, khóa lại vẫn giữ sao cũ, bài giáo viên vừa soạn được tính, nhật ký mở / khóa), **điểm thi đua + bảng xếp hạng tháng** (chỉ tính phần sao tăng thêm, gửi lại không cộng, bằng điểm ai trước xếp trên, cả trung tâm / level / lớp, học sinh không xem được lớp khác, ranh giới tháng theo giờ Việt Nam, tài khoản khóa không hiện), nâng cấp dữ liệu cũ (điểm tính lại từ tiến độ đã có, lớp cũ giữ mở bài đã làm xong) ; **lưu trữ + toàn vẹn**: cấu hình lưu trữ bền vững (từ chối production thiếu nơi lưu, từ chối thư mục tạm), migration (đánh số liên tục, quét lệnh xóa dữ liệu, file lỗi giữa chừng thì không thay đổi gì, nhận cơ sở dữ liệu bản cũ, không chạy lại, cảnh báo file bị sửa, chặn cơ sở dữ liệu mới hơn), sao lưu dữ liệu nhúng khôi phục được, thử lại lỗi tạm thời, `/api/health`, lỗi tạm thời trả 503, hai máy gửi cùng lúc không cộng điểm hai lần | 31/31 |
| `tests/deploy.test.mjs` | Bộ triển khai VPS: ảnh MySQL 8.0 tự dựng trên Ubuntu LTS (không dùng ảnh mysql:* cần CPU x86-64-v2) cho cả máy chủ và mysqldump, root mật khẩu ngẫu nhiên, không khởi tạo lại / không xóa thư mục dữ liệu đã có tệp, volume riêng gắn đúng chỗ (không dùng lại volume PostgreSQL cũ); `pg-to-mysql.sh`: kiểm tra trước khi đổi, sao lưu -> xuất -> nạp vào MySQL trống, đối chiếu số dòng, lỗi thì quay về bản cũ, không xóa dữ liệu (dữ liệu không nằm trong lớp tạm của container), cơ sở dữ liệu không mở cổng, Node LTS còn hỗ trợ, cổng ứng dụng chỉ mở cho chính VPS, không gửi `data/` / `.env` lên VPS hay vào ảnh Docker, xuống dòng LF / CRLF đúng chỗ; chạy thật bằng bash: mật khẩu ngẫu nhiên, sửa `.env` không mất dòng khác, tên miền sai / chèn lệnh bị từ chối, `setup.sh` từ chối thư mục nguy hiểm, VPS chưa nhận khóa thì in khóa công khai | 9/9 |
| `tests/accounts.test.mjs` | Đọc / ghi CSV (dấu `;` `,` tab, dấu nháy, BOM, chặn chèn công thức), bảng mã Windows tiếng Việt, Excel .xlsx ghi rồi đọc lại, đọc file nén như Excel lưu, nhận dòng tiêu đề, kiểm tra từng dòng khi nhập danh sách | 6/6 |
| `tests/e2e.test.mjs` | Trên Edge thật: không lỗi console, chạy/dừng/tạm dừng/đặt lại, lỗi thân thiện, đổi ngôn ngữ, không sót tiếng Anh, tự lưu khi tải lại, xuất/nhập file, phím tắt, mất mạng vẫn làm bài, file:// báo cần máy chủ, máy tính bảng, hiệu năng; GĐ2: mọi sân, mê cung mới, tạo biến, khối của em, chương trình cảm biến + tay gắp; GĐ3: chạy Python cho kết quả giống hệt khối, gõ code (thụt lề, gợi ý, tô màu), gạch chân lỗi + sửa nhanh, tô dòng đang chạy / dòng lỗi, `while True` + Esc, `input()`, lưu chế độ + code + cỡ chữ, chuyển Khối ↔ Python, phím tắt trong trình soạn, trang Trợ giúp, máy tính bảng, giao diện tối; GĐ4: bài khóa, làm bài → 3 sao → chúc mừng → mở khóa + XP + huy hiệu, kết quả chưa đạt chỉ rõ sân thử, gợi ý mở dần, đổi sân thử, bài Python, lưu bài làm khi tải lại, Dự án của em (tạo / đổi tên / nhân bản / xóa / mở lại), chấm mê cung 3 sân thử không đứng trang, tiếng Việt / tiếng Anh, máy tính bảng, giao diện tối; GĐ5: xem lời giải mẫu không ghi vào tiến độ, vẽ sân bằng chuột (vùng đích, tường, hoàn tác / làm lại) + soạn bài mới + soạn lời giải trong khu lập trình + kiểm tra 3 sao + học sinh máy khác làm bài mới, xuất gói bài học rồi nhập trên máy chủ khác, chế độ trình chiếu, hướng dẫn 5 bước, màu dễ phân biệt; **tài khoản**: đăng nhập (không tự đăng ký, sai mật khẩu, tải lại vẫn đăng nhập, đăng xuất), tiến độ lấy từ máy chủ khi đăng nhập máy khác, hai học sinh dùng chung máy, Bảng quản lý theo vai trò (gọi thẳng API cũng bị chặn), admin tạo lớp / giáo viên / học sinh, nhập Excel, in thẻ, tải danh sách, tìm không dấu, đặt lại mật khẩu, khóa, nhật ký; giáo viên lần đầu phải đổi mật khẩu, chỉ thấy lớp mình; tiến độ toàn trung tâm + xuất Excel / CSV; đổi level giữ tiến độ; thiết lập lần đầu trên máy chủ mới; mất mạng vẫn làm bài rồi tự gửi; màn đăng nhập và Bảng quản lý không sót tiếng Anh; **3 level**: Level 1 chỉ khối, Level 3 chỉ Python (dự án khối mở thành Python, chạy giống hệt), không mở được bài level khác, sân khấu Level 2 (thêm nhân vật, kéo đặt chỗ, phông nền, phím mũi tên, bấm vào nhân vật, dự án đồng bộ máy khác, máy tính bảng), bài sân khấu chấm sao + chúc mừng + mở bài tiếp, giáo viên chọn level để xem, xem lời giải bài sân khấu không ghi tiến độ, giáo viên soạn bài chuyển Khối ↔ Python; **tự tạo ở Level 2**: vẽ trang phục, tải ảnh làm nhân vật / phông nền, ghi âm (micro giả lập) rồi phát bằng khối, đổi tên nhân vật thì khối đổi theo, dữ liệu còn nguyên ở máy khác; giáo viên soạn bài sân khấu (dự án khởi đầu + lời giải trên sân khấu, chấm thử 3 sao) và học sinh làm được bài mới; trợ giúp Level 1 không có Python; khung vẽ: viết chữ, chọn và di chuyển vùng (hoàn tác / làm lại), đặt tâm xoay, ảnh thu nhỏ dự án có nhân vật tự vẽ; **khóa bài theo lớp + thi đua**: lớp chưa mở bài nào thì báo rõ, máy chủ từ chối sao gửi thẳng, giáo viên mở bài trong hộp "Mở / khóa bài" và học sinh bấm vào là mở được ngay, làm xong được cộng điểm thi đua, bài tiếp theo chưa mở thì không có nút sang bài, dòng "thi đua tháng" ở trang chủ, bảng xếp hạng của lớp (học sinh và giáo viên); **góc nhìn 3D**: sân robot 3D (robot 3D đi đúng như mô phỏng, nét bút trên mặt sân, kéo chuột để xoay, hiện toạ độ, 5 góc quay, nhớ sau khi tải lại, làm bài học vẫn chấm 3 sao, về 2D), sân khấu 3D (nhân vật là khối 3D có bề dày, không đâm vào nhau, kéo nhân vật, kéo chỗ trống để xoay, ngắm nhân vật bằng nút và nhấp đúp, xoay trọn vòng quanh nhân vật, bấm vào nhân vật khi đang chạy, các góc quay, nhớ sau khi tải lại, về 2D); ngắm robot (sát robot, xoay quanh robot, đi theo khi robot chạy); máy chủ lỗi tạm thời (500 / 503) thì giữ dữ liệu chờ gửi và tự gửi lại | 74/74 |

Hiệu năng đo trên Edge: 60 khung hình/giây, luồng chính chỉ bận ~10–20% khi đang chạy. Khi giả lập CPU chậm 6 lần (headless, vẽ bằng phần mềm, không GPU) đạt khoảng 20–45 fps tùy lần đo — để đối chiếu, một canvas tối giản trên trang trống trong cùng điều kiện đạt 46–59 fps. Khi máy chạy pin ở chế độ tiết kiệm năng lượng, trình duyệt tự giới hạn 30 fps; kiểm thử hiệu năng tự đo mức trần này và so sánh theo nó. Cần thử trên một Chromebook thật của trung tâm.

---

## Tiến độ

### Giai đoạn 1 — đã xong
- Khung ứng dụng: thanh trên (tên dự án, Khối/Python, Chạy/Tạm dừng/Dừng/Đặt lại), khu lập trình bên trái, sân bên phải, bảng thông báo và cảm biến bên dưới; kéo đổi kích thước các khung; giao diện sáng/tối; tiếng Việt / tiếng Anh; hiển thị tốt từ 1366×768 và trên máy tính bảng (kể cả màn hình dọc).
- Mô phỏng 2D: robot 2 bánh vi sai, va chạm tường, bút vẽ (màu, độ dày), đèn LED, bong bóng lời nói, tiếng bíp; cảm biến vị trí, hướng, khoảng cách, màu, độ sáng, công tắc va chạm (bảng cảm biến thời gian thực kèm tên lệnh Python).
- Điều khiển: tốc độ 0,5×/1×/2×/4×, phóng to/thu nhỏ (chuột, véo 2 ngón), kéo sân, camera bám robot, bật/tắt lưới, đồng hồ, tọa độ dưới con trỏ.
- Sân: Sân lưới tọa độ (có điểm mốc A–D), Bảng vẽ.
- Khối lệnh: Sự kiện, Di chuyển, Bút vẽ, Hiển thị & Âm thanh, Điều khiển (lặp N lần, lặp mãi mãi, chờ), Toán tử (+ − × ÷, số ngẫu nhiên); khối đang chạy được tô sáng; khối lỗi được đánh dấu; hoàn tác/làm lại, dọn gọn; khung **Xem Python** tô màu cú pháp, tô sáng dòng đang chạy.
- Trình thông dịch Python đầy đủ và thông báo lỗi thân thiện (đã dùng cho lỗi khi chạy khối).
- Tự động lưu, xuất/nhập file .json, phím tắt (Ctrl+Enter, Esc, Ctrl+S, Ctrl+Z, Ctrl+Y), chạy offline (service worker).

### Giai đoạn 2 — đã xong
- Khối mới: **Cảm biến** (khoảng cách, chạm vật cản, màu / độ sáng mặt sân, "màu mặt sân là…?", màu vật phía trước, hướng, x, y), **Tay gắp** (hạ, kẹp, nâng, nhả, đang gắp?), **Điều khiển** (nếu–thì, nếu–thì–không thì, lặp đến khi, lặp khi, chờ đến khi, đếm từ…đến…, thoát vòng lặp), **Toán tử** (so sánh, và/hoặc/không, đúng/sai, chia lấy dư, làm tròn / trị tuyệt đối / căn / làm tròn lên-xuống, nối chữ), **Biến**, **Danh sách**, **Khối của em** (có tham số và giá trị trả về), khối "in ra bảng thông báo".
- Động cơ: vật đẩy được, tay gắp nhặt / mang / thả vật, cảm biến khoảng cách nhìn thấy vật, công tắc va chạm nhận cả vật.
- 10 sân mới (tổng 12): 3 mức mê cung + nút **Mê cung mới**, dò line, đếm vạch, phân loại màu, vượt chướng ngại, sumo, giải cứu, sân tự do; vẽ khối / bóng / lon / người và tay gắp trên robot.
- Hộp thoại tạo biến / đổi tên dùng giao diện của ứng dụng; tạo biến xong tự mở lại nhóm Biến với khối "đặt … thành 0"; bảng cảm biến thêm "màu vật phía trước" và "tay gắp".
- Chữ của các khối có sẵn trong Blockly (biến, hàm, danh sách) được dịch lại sang tiếng Việt chuẩn.

### Giai đoạn 3 — đã xong
- **Chế độ Python:** trình soạn có tô màu cú pháp, số dòng, tự thụt lề sau `:`, Tab = 4 dấu cách, tự đóng ngoặc, nút phóng to / thu nhỏ chữ; gõ `robot.` hiện danh sách lệnh kèm mô tả tiếng Việt và ví dụ (cả `math.`, `random.`, `time.`, các mẫu `for`/`while`/`if`/`def`).
- **Báo lỗi ngay khi gõ:** gạch chân chỗ sai, rê chuột để đọc giải thích tiếng Việt, nút **Sửa thành…** cho các lỗi hay gặp (`robot.foward` → `robot.forward`, quên `:`, `=` thay cho `==`, quên `()`, thiếu `import math`…); dải trạng thái dưới trình soạn tóm tắt lỗi, bấm vào để nhảy tới dòng.
- **Chạy Python:** tô sáng dòng đang chạy; lỗi khi chạy tô đỏ đúng dòng, Bảng thông báo hiện đoạn code bị lỗi (dấu ^ chỉ vị trí với lỗi cú pháp), giải thích, gợi ý sửa và cho biết lỗi xảy ra trong hàm nào, được gọi ở dòng nào; bấm "Dòng N" để nhảy tới.
- **`input()`:** câu hỏi và ô trả lời hiện trong Bảng thông báo; chương trình chờ học sinh nhập rồi chạy tiếp.
- **Khối → Python:** nút **Viết tiếp bằng Python** trong khung Xem Python, nút **Lấy code từ khối** trong chế độ Python; chạy cùng một chương trình bằng khối hay bằng Python cho kết quả giống hệt (có kiểm thử).
- **Trang Trợ giúp** (nút **?** / F1): Bắt đầu, Lệnh robot (30 lệnh, mô tả + ví dụ + khối tương ứng), Khối lệnh (hình từng khối + Python tương ứng), Python cơ bản, Lỗi thường gặp (viết sai / viết đúng), Phím tắt; tìm kiếm không cần gõ dấu; nút Sao chép và **Chèn vào code**.
- Lưu chế độ đang dùng, code Python và cỡ chữ (tự lưu + file .json); phím tắt Ctrl+Enter / Esc / Ctrl+S / Ctrl+Z / Ctrl+Y hoạt động cả khi đang gõ trong trình soạn.

### Giai đoạn 4 — đã xong
- **31 bài học, 5 cấp:** Làm quen (8 bài: đi thẳng, rẽ, zích zắc, hình vuông, vòng lặp, tam giác, lục giác, ngôi sao), Cảm biến & điều kiện (6: dừng trước tường, chạm rồi lùi, ngã rẽ màu, dừng ở vạch đỏ, gặp tường thì rẽ, thoát mê cung bám tường), Biến & hàm (6: đếm bước, dò line, đếm vạch, phân loại màu, Khối của em, xoắn ốc), Python (6: từ khối sang Python, vòng lặp lồng nhau, danh sách, tọa độ, tìm đường trong mê cung, biểu đồ cột), Thử thách tổng hợp (5: giải cứu, sumo, đua dò line, mê cung siêu khó, đường đua chướng ngại).
- **Mỗi bài:** mục tiêu, hướng dẫn ngắn kèm hình minh họa (sân thu nhỏ + đường đi / hình mẫu), code khởi đầu, gợi ý mở dần 3 mức, bảng "cách chấm điểm" cho từng mức sao, chỉ hiện các khối cần dùng, sân thử khác nhau (bấm để xem), làm lại từ đầu, sang bài tiếp theo; hình cần vẽ hiện bằng nét đứt trên sân.
- **Chấm tự động:** về đúng vùng, đi qua các điểm theo thứ tự, vẽ đúng hình (có dung sai), đưa đủ vật vào vùng / đẩy vật ra ngoài, không va chạm, trong thời gian cho phép, không quá N khối / N dòng, bắt buộc dùng vòng lặp / nếu / hàm / biến / danh sách / cảm biến, in đúng kết quả, dừng đúng khoảng cách / đúng màu… Kết quả hiện trong Bảng thông báo: điều kiện nào đạt, điều kiện nào chưa và vì sao (ví dụ "Ở sân thử 2: Robot đã va chạm 1 lần").
- **1–3 sao + chúc mừng:** pháo giấy, sao nảy lên, +XP, huy hiệu mới, mở khóa bài tiếp theo.
- **Hồ sơ học sinh:** màn "Ai đang học vậy?", tạo hồ sơ (tên + 12 robot tự vẽ), đổi tên / hình, nhiều hồ sơ trên một máy, xóa hồ sơ; XP, 6 cấp bậc, 17 huy hiệu; lưu tiến độ ra file cho giáo viên.
- **Trang chủ:** lời chào, cấp bậc + thanh XP, số sao / huy hiệu / bài đã xong, nút **Học tiếp** (đúng bài nên học), **Sân tự do**, **Dự án của em**, bản đồ lộ trình 5 cấp (sao từng bài, bài khóa, bài học tiếp) và bảng huy hiệu.
- **Dự án của em:** nhiều dự án mỗi hồ sơ — tạo (đặt tên), mở, đổi tên, nhân bản, xóa, lưu ra file, mở file; hình thu nhỏ của sân và thời điểm sửa cuối.

### Giai đoạn 5 — đã xong
- **Chế độ giáo viên** khóa bằng mã PIN, Bảng giáo viên 4 thẻ: Bài học, Sân, Tiến độ lớp, Cài đặt. *(Bản 2.0: thay bằng tài khoản giáo viên / admin và Bảng quản lý.)*
- **Xem lời giải mẫu** của mọi bài ngay trên sân, chạy thử được, không ghi vào tiến độ và không ghi đè bài làm.
- **Trình soạn bài:** thông tin song ngữ (tiếng Anh không bắt buộc), cấp và thứ tự, sân, chế độ (khối / Python / cả hai), khi nào chấm, thời gian tối đa, số mê cung thử, khối được phép (theo nhóm hoặc từng khối), 19 loại điều kiện chấm cho 1–3 sao, soạn code khởi đầu + lời giải trong khu lập trình (chạy thử thấy ngay số sao), nút "Chạy thử lời giải" trên mọi sân thử.
- **Trình chỉnh sân** kéo thả bằng SVG (chuột và cảm ứng): tường, khối cố định, vùng chữ nhật / tròn (mã vùng, chữ, màu, chỉ viền, ẩn), đường line (mượt, khép kín), vật, điểm xuất phát + hướng; bắt dính lưới, hoàn tác / làm lại, cảnh báo robot kẹt tường / vật chồng nhau / trùng mã vùng; thử chạy robot trên sân.
- **Gói bài học** `.json`: xuất mọi bài + sân tự soạn, nhập trên máy khác (trùng mã thì thay bản mới).
- **Tiến độ lớp:** nhập nhiều file tiến độ cùng lúc + hồ sơ trên máy → bảng (XP, sao, bài xong, huy hiệu, sao từng bài) → xuất CSV.
- **Chế độ trình chiếu:** chữ to, nút to, khối to, chữ code to, ẩn bảng cảm biến.
- **Hướng dẫn 5 bước** khi mở lần đầu (làm tối màn hình, chiếu sáng từng khu vực), xem lại từ Trợ giúp.
- **Màu dễ phân biệt** cho khối lệnh, bật trong Hồ sơ.
- Kiểm thử tổng thể: 7 bộ kiểm thử, chạy lại toàn bộ sau mỗi thay đổi (xem mục 7).

### Bản cập nhật tài khoản — bước 1: đăng nhập, phân quyền, trang quản trị (đã xong)
- **Máy chủ Node + MySQL 8** (`DATABASE_URL`; máy ở trung tâm: `data/mysql.env`). Có hướng dẫn triển khai từng bước (máy ở trung tâm, dịch vụ MySQL có sẵn, VPS Docker), `Dockerfile`, `docker-compose.yml`.
- **Đăng nhập** bằng tên đăng nhập + mật khẩu; không có tự đăng ký. Thiết lập lần đầu bằng mã in ở cửa sổ máy chủ. Giáo viên mới phải đặt mật khẩu khi đăng nhập lần đầu.
- **3 vai trò** admin / giáo viên / học sinh, kiểm tra ở máy chủ. Mật khẩu băm scrypt, cookie HttpOnly, chặn đăng nhập sai nhiều lần, chống gửi yêu cầu giả từ trang khác.
- **Bảng quản lý**: Học sinh (thêm, sửa, đổi level, chuyển lớp, khóa, xóa, đặt lại mật khẩu, chọn nhiều em; tìm không dấu; lọc theo level / lớp / giáo viên / trạng thái), Lớp học, Giáo viên, Tiến độ (toàn trung tâm, theo lớp, từng học sinh, xuất Excel / CSV), Nhật ký; kèm Bài học, Sân, Cài đặt như cũ.
- **Nhập danh sách từ Excel / CSV** (có file mẫu, xem trước, kiểm tra từng dòng), **in thẻ đăng nhập** (A4, 8 thẻ một trang), tải danh sách tài khoản.
- **Level** (1 Robotics / 2 Scratch / 3 Python) gán cho học sinh và lớp. Dữ liệu tách theo level, đổi level vẫn giữ tiến độ cũ.
- **Dữ liệu học sinh lưu trên máy chủ**, đồng bộ hai chiều, vẫn làm được bài khi mất mạng. Bài học và sân giáo viên soạn lưu trên máy chủ.
- Bỏ: mã PIN, hồ sơ nhiều người trên một máy, file tiến độ và thẻ "Tiến độ lớp" nhập file (thay bằng tiến độ trên máy chủ).

### Bản cập nhật tài khoản — bước 2: tách giao diện theo 3 level (đã xong)
- **Level 1 – Robotics:** robot ảo + khối lệnh, không còn Python; lộ trình 3 chương / 20 bài.
- **Level 2 – Scratch:** giao diện sân khấu mới — sân khấu 480 × 360, 15 nhân vật và 7 phông nền vẽ sẵn, 6 âm thanh, kéo nhân vật để đặt chỗ, sửa tên / tọa độ / cỡ / hướng / trang phục; 9 nhóm khối kiểu Scratch (chuyển động, hiển thị, âm thanh, sự kiện, điều khiển, cảm biến, phép toán, biến, bút vẽ); khi bấm Chạy / khi bấm phím / khi bấm vào nhân vật / khi nhận tin, bản sao, biến hiện trên sân khấu; Dự án sân khấu (lưu, đồng bộ máy chủ, xuất / mở file); lộ trình 3 chương / 12 bài với máy chấm tự bấm phím, bấm chuột; huy hiệu riêng.
- **Level 3 – Python:** trình soạn Python + bảng thông báo, chỉ Python; lộ trình 4 chương / 22 bài (11 bài Python mới cho chương 1–2, chương Python nâng cao và Thử thách tổng hợp).
- Mỗi level có trang chủ, lộ trình, huy hiệu riêng; học sinh không mở được bài / giao diện level khác; máy chủ từ chối dữ liệu ghi vào level khác.
- Giáo viên / admin: chọn level để xem giao diện học sinh; thẻ Bài học chia theo 3 level; thẻ Tiến độ có sao từng bài khi chọn một level; trình soạn bài chọn chương theo level.

### Bổ sung sau bước 2 (đã xong)
- **Sân khấu Level 2 có thêm thẻ "Trang phục" và "Âm thanh"** bên cạnh "Kịch bản":
  - **Khung vẽ**: bút, tẩy, đổ màu, đường thẳng, hình chữ nhật, hình tròn; 16 màu + chọn màu khác, 4 cỡ nét, tô kín / chỉ viền, hoàn tác / làm lại, xóa hết. Vẽ trang phục mới, vẽ nhân vật mới, hoặc sửa (vẽ thêm lên) trang phục có sẵn.
  - **Tải ảnh lên** làm nhân vật, làm trang phục, hoặc làm phông nền (ảnh tự thu nhỏ: trang phục cạnh dài tối đa 240, phông nền phủ kín 480 × 360).
  - **Ghi âm** bằng micro (tối đa 10 giây, nghe lại, đặt tên) hoặc **tải file âm thanh**; khối "phát âm thanh" chọn được âm thanh của em.
  - Ảnh và âm thanh lưu ngay trong dự án / bài làm, đồng bộ lên máy chủ như phần khác. Giới hạn mỗi dự án: 40 ảnh, 20 âm thanh, tổng khoảng 1,6 MB (máy chủ nhận tối đa 2 MB mỗi dự án).
- **Đổi tên nhân vật**: các khối chọn nhân vật đó (chạm, đi tới, hướng về, tạo bản sao…) trong mọi kịch bản tự đổi theo. Trong bài học, tên nhân vật được giữ nguyên để máy chấm nhận ra.
- **Giáo viên soạn bài sân khấu ngay trong ứng dụng**: thông tin song ngữ, chương, khối được phép (theo nhóm hoặc từng khối), dự án khởi đầu và lời giải mẫu soạn trên sân khấu (có nút "Kiểm tra bài" chấm thử), cách máy chấm chạy thử (thời gian, bấm phím / giữ phím / bấm vào nhân vật đúng lúc), 20 loại điều kiện chấm cho 1–3 sao, nút "Chạy thử lời giải". "Nhân bản để sửa" được cả bài sân khấu có sẵn; gói bài học xuất / nhập được bài sân khấu.
- **Trợ giúp theo level**: Level 1 chỉ có Bắt đầu, Khối lệnh, Phím tắt (không còn tên lệnh và code Python); Level 2 có hướng dẫn sân khấu riêng; Level 3 đầy đủ phần Python.
- Máy chủ cho phép trang của ứng dụng dùng micro (tiêu đề Permissions-Policy: microphone=(self)).

### Bản 2.1 — ghi âm trong mạng nội bộ, khung vẽ đầy đủ hơn, ảnh thu nhỏ dự án (đã xác nhận — bản 2.1.0)
- **https trong mạng nội bộ:** máy chủ ở trung tâm mở thêm cổng `8443` với chứng chỉ do chính máy chủ tạo (`server/tls.mjs`, không cần thư viện ngoài). Chứng chỉ gốc của trung tâm có ràng buộc tên: chỉ hiệu lực cho địa chỉ mạng nội bộ và `localhost`. Đổi IP thì tự cấp lại chứng chỉ máy chủ. Tải chứng chỉ gốc ở `/chung-chi-robonhi.crt`; cách cài cho Windows, Chromebook, Android, iPad, macOS trong [HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md) (mục A3b). Máy học sinh dùng địa chỉ https thì ghi âm được và dùng được khi rớt mạng.
- **Khung vẽ:** thêm **viết chữ**, **chọn vùng** (kéo để di chuyển, Delete để xóa, Esc bỏ chọn), **đặt tâm xoay**; Ctrl+Z / Ctrl+Y ngay trong khung vẽ. Trang phục lưu tâm xoay: nhân vật quay quanh tâm này và đứng đúng tọa độ x, y tại tâm này (bộ chạy, khung va chạm và cách vẽ đều theo tâm xoay).
- **Danh sách dự án sân khấu** hiện ảnh thu nhỏ vẽ từ chính sân khấu (có cả nhân vật, phông nền tự vẽ / tải lên); ảnh lưu kèm dự án nên máy khác cũng thấy.

### Bản 2.1 (tiếp) — khóa bài theo lớp, điểm thi đua, bảng xếp hạng tháng (đã xác nhận — bản 2.1.0)
- **Bài học do thầy cô mở:** **Bảng quản lý → Lớp học → Mở / khóa bài** — chọn từng bài hoặc cả chương (có "Mở tất cả" / "Khóa tất cả"), hoặc bật "Mở hết bài". Thẻ lớp hiện "Đã mở n/tổng bài". Hộp này mở sẵn lộ trình của level lớp; thẻ level khác dùng khi trong lớp có học sinh được đổi level riêng. Admin mở được cho mọi lớp, giáo viên chỉ cho lớp mình; học sinh không tự mở được. **Máy chủ kiểm tra**: học sinh gửi thẳng tiến độ (kể cả khi sửa giao diện) thì sao của bài chưa mở, bài không có thật hoặc bài của level khác bị bỏ; huy hiệu không có thật bị bỏ. Nhật ký ghi ai mở / khóa bài nào cho lớp nào.
- **Phía học sinh:** bài khóa có ổ khóa; bấm vào thì nhắc "thầy cô chưa mở" (máy hỏi lại máy chủ trước, nên bài vừa được mở thì vào được ngay, không cần tải lại trang). Lớp chưa mở bài nào: trang chủ báo rõ, không có nút "Học tiếp". Hộp chúc mừng không còn ghi "Đã mở khóa"; nếu bài tiếp theo chưa mở thì báo "thầy cô chưa mở" và chỉ có nút về bản đồ.
- **Điểm thi đua:** máy chủ ghi mỗi lần em có sao mới (+10 điểm / sao) hoặc huy hiệu mới (+20 điểm), kèm giờ máy chủ (bảng `score_events`). Hộp chúc mừng ghi "+n điểm thi đua tháng này"; trang chủ có dòng "Thi đua tháng 11: hạng 3 · 120 điểm".
- **Bảng xếp hạng tháng:** nút **Bảng xếp hạng** ở trang chủ (mọi tài khoản) và ở đầu Bảng quản lý. Ba bảng: cả trung tâm, cùng level, theo lớp; ‹ › để xem lại các tháng trước. Ba bạn đứng đầu đứng trên bục, em được tô đậm, có mục "Cách tính điểm".
- **Nâng cấp từ bản cũ:** máy chủ tự thêm cột / bảng mới khi khởi động. Điểm thi đua của tiến độ đã có được tính lại theo thời điểm ghi trong tiến độ. Lớp đã có giữ mở những bài học sinh trong lớp đã làm xong; các bài khác thầy cô mở thêm (lớp đang bật "Mở hết bài" thì không đổi).

### Bản 2.1 (tiếp) — góc nhìn 3D cho robot và nhân vật (đã xác nhận — bản 2.1.0)
- **Sân robot (Level 1, Level 3):** nút **3D** trên sân (cạnh nút phóng to). Mặt sân được vẽ lại bằng chính trình vẽ 2D (vùng màu, đường line, lưới, nét mẫu của bài, nét bút, tên vùng, số trên trục); tường, chướng ngại, viền sân, vật thể (khối vuông, bóng, lon, người) và robot là khối 3D. Robot 3D có bánh xe, cản trước đổi màu khi va chạm, 2 "mắt" cảm biến, đèn LED, bút (hạ bút thì thấy bút hạ xuống và đổi màu), tay gắp nâng / hạ / kẹp, bong bóng lời nói. Bốn **góc quay**: *Xoay tự do* (kéo chuột để xoay, lăn chuột để phóng to, chuột phải để dời, nhấp đúp để về góc ban đầu; trên máy tính bảng dùng 1 / 2 ngón), *Từ trên*, *Theo robot* (camera đi sau lưng robot), *Mắt robot*. Chạy chương trình, làm bài học, chấm sao đều như sân 2D (3D chỉ là cách nhìn).
- **Sân khấu (Level 2):** nút **3D** ở góc trên bên phải sân khấu. Phông nền (kèm nét bút) dựng đứng phía sau, mỗi nhân vật là một tấm bìa đứng trước phông theo thứ tự lớp (nhân vật ở lớp trên gần người xem hơn), có bóng in lên phông và bục sân khấu bên dưới. Ba góc quay: *Phía trước* (giống sân khấu 2D), *Nghiêng*, *Từ trên*; kéo chỗ trống để xoay, lăn chuột để phóng to. Bấm vào nhân vật khi đang chạy, kéo nhân vật để đặt chỗ, vị trí chuột... vẫn đúng như 2D.
- Lựa chọn 2D / 3D và góc quay được nhớ trên máy. Máy không hỗ trợ đồ họa 3D (WebGL) thì ứng dụng báo và giữ sân 2D. Phần 3D chỉ vẽ lại khi có thay đổi, để nhẹ cho máy yếu.

### Bản 2.1 (tiếp) — lưu trữ bền vững, toàn vẹn dữ liệu, migration, triển khai VPS (đã xác nhận — bản 2.1.0)
- **Lưu trữ bền vững:** nơi lưu dữ liệu đặt qua biến môi trường (`DATABASE_URL` hoặc `DATA_DIR`, `server/config.mjs`). Khi chạy production hoặc trên nền tảng có ổ đĩa tạm mà thiếu cả hai, hoặc khi `DATA_DIR` nằm trong thư mục tạm, máy chủ từ chối chạy. Ảnh / âm thanh tải lên nằm trong cơ sở dữ liệu, không ghi ra ổ đĩa.
- **Toàn vẹn:** mọi thao tác ghi nhiều bước trong giao dịch (thêm: tự đổi mật khẩu, tạo / đặt lại admin lúc khởi động, công cụ đặt lại mật khẩu). Lỗi tạm thời của PostgreSQL thì chạy lại giao dịch. Khóa theo học sinh khi gộp tiến độ (không cộng điểm hai lần). Cơ sở dữ liệu tạm lỗi thì trả 503, và máy học sinh **giữ** hàng đợi để gửi lại (trước đây lỗi 500 làm bỏ lô dữ liệu). Thêm `/api/health` và tắt máy chủ êm (chờ yêu cầu đang chạy).
- **Migration:** chuyển sang file `server/migrations/*.sql` + bảng `schema_migrations`. Mỗi file một giao dịch, có khóa, tự sao lưu dữ liệu nhúng trước khi nâng cấp, nhận đúng cơ sở dữ liệu của bản cũ, có `npm run migrate`. Kiểm thử chặn lệnh xóa dữ liệu trong migration.
- **VPS Docker:** `docker-compose.yml` (PostgreSQL 18, ứng dụng Node 24 chạy không phải root + kiểm tra sức khỏe, Caddy https, dịch vụ sao lưu hằng ngày, nhật ký có giới hạn) và các kịch bản `deploy/`. **Một lệnh** từ máy này cho cả lần đầu lẫn cập nhật: `trien-khai-vps.cmd` / `bash deploy/upload-to-vps.sh root@IP_VPS`. Lệnh tự cài Docker, tạo `.env` với mật khẩu ngẫu nhiên, sao lưu trước khi cập nhật, kiểm tra dữ liệu nằm trên volume bền vững. Hướng dẫn ngắn: [DEPLOY.md](DEPLOY.md).

### Bản 2.1 (tiếp) — đặt lại mật khẩu theo ý mình (đã xác nhận — bản 2.1.0)
- Nút **Đặt lại mật khẩu** (hình chìa khóa) ở tab Học sinh / Giáo viên mở hộp thoại có ô **Mật khẩu mới**: gõ mật khẩu admin / giáo viên muốn, hoặc để trống để máy tạo mật khẩu dễ đọc như trước. Quá ngắn (học sinh dưới 6, giáo viên dưới 8 ký tự) thì báo lỗi ngay trong hộp thoại; máy chủ kiểm tra lại độ dài và quyền (giáo viên chỉ đặt cho học sinh lớp mình).
- Đặt xong: mật khẩu cũ hết tác dụng, học sinh bị đăng xuất khỏi mọi máy, tiến độ / sao / dự án giữ nguyên. Học sinh không bị bắt đổi mật khẩu; giáo viên phải đặt mật khẩu mới của riêng mình ở lần đăng nhập sau. Nhật ký ghi lại việc đặt lại (không ghi mật khẩu).
- Đặt lại cho nhiều học sinh cùng lúc (In thẻ đăng nhập → Tạo mật khẩu mới rồi in) vẫn luôn tạo mật khẩu riêng cho từng em.

### Bản 2.1 (tiếp) — nhân vật 3D (đã xác nhận — bản 2.1.0)
- **Sân khấu Level 2:** nhân vật không còn là tấm bìa phẳng mà là **khối 3D phồng tròn** (như thú bông), dựng tự động từ chính ảnh trang phục — nhân vật có sẵn, tự vẽ hay ảnh tải lên đều được (`src/view3d/inflate.js`: khoảng cách tới mép → độ phồng, làm mịn, mặt trước là ảnh, mặt sau là ảnh soi gương, hai mặt khép kín ở mép; viền giữ đúng như ảnh gốc). Xoay, lật, đổi cỡ, đổi trang phục, bản sao (clone), kéo / bấm nhân vật, bong bóng lời nói, bóng trên phông vẫn như trước. Các lớp tự giãn ra theo bề dày (nhân vật không đâm vào nhau, không chạm phông nền); bục sân khấu dài ra theo.
- Góc quay mới **Ngắm nhân vật** (nút hình tâm ngắm, hoặc **nhấp đúp vào nhân vật**): camera tới sát nhân vật đang chọn, kéo chuột để xoay trọn vòng quanh nhân vật (kể cả phía sau), lăn chuột để lại gần; khi chương trình chạy, camera đi theo nhân vật. Chọn nhân vật khác thì camera chuyển sang nhân vật đó. Được nhớ sau khi tải lại.
- **Sân robot:** góc quay mới **Ngắm robot** — camera ở sát robot (thấy mặt robot), kéo chuột để xoay quanh robot, lăn chuột để lại gần / ra xa; robot chạy thì camera đi theo. Sân hẹp thì thanh góc quay chỉ hiện biểu tượng.
- Ảnh không đọc được điểm ảnh (hiếm) thì nhân vật hiện thành tấm bìa như trước.

### Bản 2.2 — giao diện mới: trắng – hồng nhạt, tối giản sang trọng (đã xác nhận — bản 2.2.0)
Làm lại toàn bộ phần nhìn của ứng dụng, không đổi cách dùng: mọi nút, màn hình, phím tắt, dữ liệu vẫn như cũ.
- **Màu:** nền trắng ấm, điểm nhấn **hồng hoa hồng** `#B83A6B` + **vàng ánh kim** (sao, huy hiệu, thi đua). Mọi cặp chữ / nền đạt chuẩn tương phản WCAG AA (≥ 4,5 : 1). Robot trên sân, nét mẫu bài học, khung chọn trên trình chỉnh sân, biểu tượng ứng dụng đổi theo màu mới.
- **Chữ:** tiêu đề dùng **Playfair Display** (chữ có chân, sang trọng); chữ giao diện dùng **Be Vietnam Pro** (thiết kế riêng cho dấu tiếng Việt), nét nhẹ hơn trước. Chữ trên khối lệnh và trên sân / sân khấu vẫn là Nunito tròn, thân thiện.
- **Bố cục tối giản:** nhiều khoảng trắng hơn, viền mảnh, bóng đổ mềm thay cho bóng "nổi khối"; nút bo tròn dạng viên thuốc ở trang chủ / đăng nhập; trang chủ có khung chào kiểu "trang sách" với số liệu lớn; chương học có đường màu mảnh thay cho viền dày.
- **Màu level và chương** dịu lại cùng một tông: Level 1 đất nung, Level 2 tím hoa cà, Level 3 xanh lam ngọc; các chương lấy màu cũ nhưng trầm hơn. **Màu nhóm khối lệnh giữ nguyên** (để các em dễ nhận ra nhóm, và vẫn có chế độ màu dễ phân biệt).
- **Nút Chạy vẫn màu xanh** (quen như lá cờ xanh của Scratch); nút hành động chính ngoài khu lập trình (Bắt đầu học, Đăng nhập) dùng màu hồng chủ đạo.
- **Giao diện tối** đổi sang tông mận – hồng đêm, cùng hệ màu.
- Sửa thêm: trên điện thoại, nút "Bắt đầu học / Học tiếp" ở trang chủ trước đây bị thu thành nút tròn nhỏ che chữ — nay giữ đủ chữ, các nút trang chủ trải hết bề ngang cho dễ bấm.
- Thiết kế theo bộ quy tắc UI/UX Pro Max (phong cách *Minimalism*, bảng màu *Romantic pink + elegant gold*, cặp phông *Classic Elegant*), có tôn trọng chế độ giảm chuyển động của máy.

### Bản 2.3 — cơ sở dữ liệu MySQL (đã xác nhận — bản 2.3.0)
- **Máy chủ dùng MySQL 8** thay cho PostgreSQL: lớp kết nối `server/db.mjs` (thư viện `mysql2`; giờ UTC, đúng / sai, JSON đọc đúng kiểu; giao dịch, thử lại khi khóa chết / mất kết nối); toàn bộ câu truy vấn viết lại theo cú pháp MySQL (`ON DUPLICATE KEY UPDATE`, `JSON_ARRAYAGG`, khóa dòng `FOR UPDATE` khi gộp tiến độ...). Chữ `utf8mb4`, so sánh không phân biệt hoa / thường nhưng **có phân biệt dấu** (tên lớp "Lớp Bà" khác "Lớp Ba").
- **Kết nối mặc định:** `DATABASE_URL`; máy ở trung tâm không đặt thì đọc `data/mysql.env`, không có thì `mysql://root@127.0.0.1:3306/robonhi`. Máy chạy thử của trung tâm dùng tài khoản MySQL riêng `robonhi` (không dùng root), cơ sở dữ liệu `robonhi`.
- **Chuyển dữ liệu:** `npm run convert` đọc dữ liệu PostgreSQL cũ (`data/db` hoặc `--from-url`), ghi **tệp `.sql` chuẩn MySQL** (`data/robonhi-mysql.sql`), `--import` nạp vào MySQL trong một giao dịch, chỉ vào cơ sở dữ liệu còn trống. Dữ liệu chạy thử của trung tâm đã được chuyển (giữ id, mật khẩu, phiên đăng nhập, thời gian, JSON).
- **Migration MySQL** (`server/migrations/0001_initial.sql` gồm toàn bộ cấu trúc), chạy lại được an toàn, khóa `GET_LOCK`; sao lưu `.sql.gz` trước khi nâng cấp cấu trúc (`server/backup.mjs`).
- **VPS Docker:** `docker-compose.yml` chuyển sang MySQL (volume mới `robonhi_mysqldata` — volume PostgreSQL cũ không bị đụng tới), sao lưu `mysqldump` hằng ngày (`.sql.gz`), `restore.sh` nạp `.sql.gz`; Bỏ `render.yaml` (Render không có MySQL).

### Bản 2.3.1 — MySQL trên VPS có CPU đời cũ (đã xác nhận — bản 2.3.1, đã triển khai lên VPS)
- Lần triển khai 2.3.0 lên VPS dừng lại vì CPU ảo của VPS ("Common KVM processor", không có SSE4.2 / POPCNT) không chạy được ảnh `mysql:8.4` chính thức (cần x86-64-v2); VPS đã được đưa về bản 2.2.0 ngay, dữ liệu không mất.
- **Ảnh MySQL tự dựng** `deploy/vps/mysql` (MySQL 8.0.46 của Ubuntu 24.04 — cùng bản với máy ở trung tâm), dùng cho cả dịch vụ `db` và `backup`: tự tạo cơ sở dữ liệu + tài khoản `robonhi`, root mật khẩu ngẫu nhiên, không bao giờ khởi tạo lại / xóa thư mục dữ liệu đã có tệp. Tắt performance_schema và X Protocol (MySQL chỉ dùng ~150 MB RAM trên VPS 1 GB).
- **Tự chuyển dữ liệu PostgreSQL -> MySQL khi cập nhật** (`deploy/vps/pg-to-mysql.sh`, `deploy.sh` tự gọi): sao lưu `pg_dump`, xuất tệp `.sql`, nạp vào MySQL trống, đối chiếu số dòng từng bảng; lỗi thì tự quay về bản cũ. Volume PostgreSQL cũ được giữ làm bản dự phòng.

### Bản 2.4 — giao diện: hồng nhạt và trắng tách mảng, font mới (đã xác nhận — bản 2.4.0)
- **Màu theo mảng, không pha trộn** (làm lại bằng skill UI UX Pro Max): nền trang **hồng nhạt đặc** (`#FCE8F0`), thẻ / khung / thanh trên cùng **trắng đặc** với viền xám trung tính; bỏ mọi dải màu hồng loang sang trắng (khối chào mừng, trang đăng nhập, logo, thanh XP, thẻ bài học) và các nền "trắng ngả hồng". Chữ phụ, viền, nền phụ chuyển sang **xám trung tính** (trước ngả hồng nâu).
- **Màu chính hồng tươi** `#DB2777` (chữ hồng `#BE185D`), cùng các **màu phụ**: vàng nắng (sao, ô "Sao"), tím (huy hiệu, Level 2), xanh lá (nút Chạy, hoàn thành), xanh dương (thông tin, vùng bôi đen trong trình soạn code). Ô thống kê ở trang chủ là khối màu vàng / tím / xanh lá. Màu từng chương và từng level đậm, tươi hơn (chữ trắng trên nền màu đạt AA). Vùng quanh sân đổi sang xám xanh trung tính để sân nổi rõ.
- **Font mới:** chữ giao diện **Plus Jakarta Sans** (sans hiện đại, dễ đọc ở cỡ nhỏ), tiêu đề **Baloo 2** (bo tròn, thân thiện) — cả hai đủ dấu tiếng Việt, nhúng sẵn (chạy được khi không có mạng); app.css nhẹ hơn (529 KB -> 441 KB). Chữ trên khối lệnh (Nunito) và code (JetBrains Mono) giữ nguyên.
- **Giao diện tối** đồng bộ: nền xám xanh đậm trung tính, điểm nhấn hồng sáng; chữ màu chương được pha sáng (trước đây số thứ tự bài màu đậm khó đọc trên nền tối). Khu lập trình Blockly, robot, nét đường mẫu, trình soạn sân, pháo giấy, biểu tượng ứng dụng (`icon.svg` + PNG) đổi theo màu mới.

### Bản 2.5 — bước 1: Tổng quan, huy hiệu, Level 2 (đã xác nhận — bản 2.5.0)
- **Trang Tổng quan** (thẻ đầu tiên của bảng quản lý; admin: toàn trung tâm, giáo viên: học sinh lớp mình — kiểm tra ở máy chủ): số bài học (kèm số bài thầy cô soạn), lượt làm bài (tổng, hôm nay), học sinh (số em vào học trong 7 ngày); **biểu đồ cột lượt làm bài 14 ngày qua** (giờ Việt Nam, rê chuột / chạm để xem số, có bảng số liệu cho trình đọc màn hình); lượt làm bài gần đây (học sinh, bài, số sao, giờ); bài được làm nhiều nhất. API `GET /api/reports/overview`.
- **Ghi lượt làm bài:** bảng mới `lesson_attempts` (migration `0002_lesson_attempts.sql`, chỉ thêm bảng, chạy lại an toàn). Mỗi lần đồng bộ tiến độ, máy chủ ghi số lượt làm **tăng thêm** của từng bài (gửi lại bản cũ không tính thêm; bài chưa mở / không có thật không ghi), cùng giao dịch với tiến độ. Số liệu bắt đầu có từ bản này.
- **Huy hiệu + logo mới (thiết kế riêng của RoboNhí):** 12 hình đại diện kiểu huy hiệu phẳng, nét đậm — lửa, cánh, sói, rồng, sao, sét, sóng, lá, trăng, bánh răng, tên lửa, vi mạch (học sinh đang dùng hình số n vẫn giữ số n). Logo hình khiên có mặt robot và ăng-ten ngôi sao ở thanh trên cùng, màn đăng nhập, biểu tượng ứng dụng.
- **Level 2 — nhân vật chính mới Cáo Lua** (2 trang phục): dự án sân khấu mới và các bài sân khấu dùng Cáo Lua thay Rô-bô (mọi lời giải mẫu vẫn đạt 3 sao). **Thêm 11 nhân vật** (Cáo Lua, Mèo Mun, Khủng long, Rồng con, Cánh cụt, Ếch xanh, Cú mèo, Ong vàng, Bạch tuộc, Bé Tí, Bé Na — phần lớn 2 trang phục để làm hoạt hình) và **8 phông nền** (Rừng cây, Bãi biển, Sa mạc, Xứ tuyết, Lâu đài, Lớp học, Đêm trăng, Sân bóng). Nhân vật cũ (Rô-bô, Cún máy...) vẫn còn — dự án đã lưu mở bình thường.
- **Tự cập nhật bản mới:** sau khi trung tâm cập nhật máy chủ, lần mở đầu trình duyệt vẫn chạy bản cũ trong bộ nhớ đệm (ví dụ thẻ Cài đặt từng hiện "PostgreSQL nhúng"). Nay bản mới cài xong thì: vừa mở trang, chưa thao tác — tự tải lại; đang làm — hiện thông báo có nút **Tải lại** (lưu bài trước).
- Công cụ `server/create-admin.mjs`: tạo thêm tài khoản quản trị từ máy chủ (xem HUONG-DAN-TRIEN-KHAI.md).

### Bản 2.5 — bước 2: Level 3 thành lập trình Python thuần (đã xác nhận — bản 2.5.0)
- **Không còn robot ở Level 3.** Khu lập trình riêng (`src/ui/pylab/`): cột đề bài (đề, ví dụ vào / ra, phần "Kiến thức cần biết", cách tính sao, gợi ý mở dần), trình soạn Python, bảng kết quả (`input()` hỏi ngay trong bảng), khung vẽ của rùa (hiện khi dùng `turtle`; bài vẽ có **hình mẫu mờ** phía sau; rê chuột xem tọa độ).
- **Chạy thử** với dữ liệu vào của từng ví dụ ("Chạy với ví dụ 1", so luôn với kết quả đúng) hoặc tự gõ; **Nộp bài** chấm bằng **bộ test ẩn** (như thi lập trình: đúng mọi bộ test = 1 sao; 2 – 3 sao theo yêu cầu của bài: dùng vòng lặp / hàm, viết gọn…). Bộ test sai hiện dữ liệu vào, kết quả đúng và kết quả em in ra; vòng lặp vô hạn được dừng sau vài giây.
- **Thư viện rùa vẽ `turtle`** (`src/pylab/turtle.js`) giống Python thật: `forward / left / right / goto / setheading / circle / dot / penup / pendown / color / begin_fill / end_fill / write / speed / bgcolor…`, `turtle.Turtle()` (nhiều rùa), `turtle.Screen()`; rùa đi có hoạt hình, `speed(0)` vẽ ngay. Bài vẽ chấm bằng cách so hình với lời giải (vẽ từ góc khác / chia nét khác vẫn đúng; bài yêu cầu thì so cả màu).
- **Lộ trình mới 5 chương, 30 bài** (`src/data/lessons/p*.json`): Nhập, xuất & biến · Điều kiện · Vòng lặp · Danh sách, chuỗi & thuật toán (tìm lớn nhất, đếm, đối xứng, số nguyên tố, sắp xếp nổi bọt, Euclid) · Đồ họa với rùa (hình vuông, đa giác, ngôi sao, bông hoa, ngôi nhà tô màu, xoắn ốc). Mọi lời giải mẫu đạt 3 sao, code khởi đầu chưa đạt (kiểm thử `tests/pylab.test.mjs`).
- 22 bài Level 3 cũ (Python điều khiển robot) được **chuyển vào `archive/lessons-python-robot-2.4/`** (không xóa); sao / tiến độ cũ của học sinh vẫn còn trong cơ sở dữ liệu. Huy hiệu Python giữ mã cũ (em đã có vẫn thấy), gắn sang 5 chương mới.
- Kiểm tra khi gõ theo Level 3: biết thư viện `turtle`, gõ `robot.…` thì nhắc "Ở Level 3 không có robot"; gợi ý lệnh `turtle.` kèm mô tả tiếng Việt; lỗi mới `EOFError` (đọc `input()` nhiều hơn dữ liệu vào) có lời báo thân thiện. **Trợ giúp (F1) riêng cho Level 3:** cách làm bài, Python cơ bản, rùa vẽ, lỗi thường gặp, phím tắt.
- "Sân tự do" của Level 3 thành **Lập trình tự do** (dự án Python lưu trong Dự án của em; dự án Python cũ mở được — lấy phần code).
- Giáo viên: xem lời giải bài Python ngay trong bài (không ghi tiến độ). Trình soạn bài của giáo viên hiện dành cho bài robot (Level 1); soạn bài Python mới cho Level 3 sẽ làm sau.

### Bản 2.6 — hình đại diện phong cách 2D tối đeo mặt nạ + nhân vật Level 2 kiểu cute (đã xác nhận — bản 2.6.0)
- **Bộ vẽ phong cách 2D tối tự thiết kế** (`src/art/dark.js`): nền tối có tàn lửa bay, nhân vật đeo **mặt nạ kim loại chạm khắc** (bạc / vàng / ngọc / sắt / hồng kim, có bóng đổ và viên đá giữa trán), **mắt rực lửa** màu năng lượng riêng của từng nhân vật (quầng sáng nhòe + lưỡi lửa bốc sang một bên), tóc lọn nhọn hai tông có viền sáng. Bản 2.6.0-beta.1 (kiểu anime mắt to) được thay hoàn toàn. Nhân vật và mặt nạ là thiết kế riêng của RoboNhí — chỉ lấy cảm hứng phong cách, không sao chép nhân vật / mặt nạ có sẵn nào.
- **12 hình đại diện** (`src/art/heroes.js`, bảng `DARK`), mỗi hình một kiểu mặt nạ: Phong (cánh chim, bạc), Hỏa (quỷ có sừng, sắt), Băng (vương miện, bạc), Lôi (tia sét, sắt), Hồ Ly (cáo, bạc), Miêu (mèo, hồng kim), Long (rồng có sừng, ngọc), Ảnh (băng che mắt + khăn che miệng), Nguyệt (trăng khuyết, bạc), Kim (vương miện, vàng), Mộc (lá, ngọc), Cơ Giáp (kính cơ khí, sắt). Học sinh đang dùng hình số n vẫn giữ số n.
- **Level 2 — nhân vật kiểu cute** (`src/studio/cuteArt.js`, thay cho nhân vật hiệp khách của bản beta.2 – beta.3): nét viền đậm bo tròn, màu tươi, mắt to có đốm sáng, má hồng — hợp lứa tuổi. Mỗi hình 2 trang phục để làm hoạt hình (chớp mắt / cười, vẫy đuôi, bánh xe quay, cánh quạt quay, ngọn nến lay, đèn bật sáng…). Thư viện "Thêm nhân vật" xếp theo nhóm:
  - **Nhân vật chính Cáo Lua** — cáo con khăn đỏ (vẽ lại kiểu cute, mã `fox` giữ nguyên nên mọi bài sân khấu và dự án cũ vẫn dùng được).
  - **Động vật:** Cún con, Thỏ trắng, Gấu nâu, Gấu trúc, Heo hồng, Gà con, Voi con, Rùa con (mới) cùng Mèo Mun, Cánh cụt, Ếch, Cú mèo, Ong, Bạch tuộc, Khủng long, Rồng con, Chim, Cá, Bướm.
  - **Xe cộ:** Xe buýt, Máy bay, Trực thăng, Tàu hỏa, Thuyền buồm, Xe đạp (mới) cùng Xe và Tên lửa.
  - **Đồ vật quen thuộc:** Cặp sách, Bút chì, Đồng hồ báo thức, Cái ô, Bóng đèn, Bánh kem, Hộp sữa, Hộp quà (mới) cùng Táo, Bóng, Đồng xu, Ngôi sao, Trái tim, Đám mây, Thiên thạch.
  - **Vũ khí đồ chơi:** Kiếm đồ chơi, Khiên, Cung, Mũi tên (đầu hút cao su), Đũa phép, Búa đồ chơi, Boomerang.
  - Rô-bô, Rô-bô Xanh lá, Cún máy giữ nguyên. Bé Tí / Bé Na (bản 2.5) vẽ lại kiểu cute và không hiện trong thư viện nữa — dự án cũ có hai nhân vật này vẫn mở đúng. Nhân vật hiệp khách của bản dùng thử (Phong, Băng, Ảnh, Long Kỵ, Hỏa Quyền, Miêu Nữ) chưa từng phát hành nên được bỏ hẳn.

### Bản 2.7 — tông màu xanh lá ngọc lục bảo + vàng nắng, huy hiệu Linh Mộc (đã xác nhận — bản 2.7.0)
- Bỏ phối hồng – trắng. Màu chính mới là **xanh lá ngọc lục bảo (emerald)**: nút và nền màu thương hiệu `#047857` (chữ trắng đạt tương phản 5.5:1), chữ màu thương hiệu `#065F46`, khối nhạt `#D1FAE5`; đồ họa (robot, vệt đường, logo ứng dụng, khung chọn, biểu đồ) dùng tông tươi hơn `#059669`. **Vàng nắng** giữ cho sao / điểm nhấn vui. Nền trang xám ngả xanh rất nhạt (`#F1F7F4`), thẻ trắng, chữ và viền xám ngả xanh nhẹ. Giao diện tối: nền xanh rừng đêm (`#0C1612`), chữ thương hiệu xanh bạc hà sáng (`#6EE7B7`). Mọi cặp chữ / nền đạt tương phản WCAG AA. (Bản 2.7.0-beta.1 thử tông chàm, được thay bằng xanh lá theo yêu cầu.)
- Đổi đồng bộ: nút, tab, ô nhập (viền sáng khi chọn), logo khiên + biểu tượng ứng dụng (`public/icons`, tạo lại bằng `node tools/make-icons.mjs`), màu trình duyệt (manifest), robot và vệt đường đi ở Level 1 (2D + 3D), khung chọn nhân vật ở sân khấu, con trỏ khối lệnh, biểu đồ trang Tổng quan, pháo giấy khi hoàn thành bài.
- Giữ nguyên: màu riêng từng Level / chương, màu khối lệnh, hình đại diện và nhân vật.
- **Màn đăng nhập: huy hiệu "Linh Mộc"** (`src/ui/emblem.js`, beta.3) thay hình robot — chủ đề mệnh Mộc, hơi hướng phim hoạt hình tu tiên: ngọc bội tròn màu ngọc bích viền vàng, ô cửa trăng nhìn ra cây linh thụ phát sáng (quả linh, núi xa, mây mù), mầm lá non trên đỉnh, mây tường vân hai bên, phi kiếm ngọc lướt chéo phía sau, lá bay và đốm linh quang, tua ngọc bội. Tự thiết kế, không lấy từ phim nào. Logo khiên nhỏ ở thanh trên cùng và biểu tượng ứng dụng giữ nguyên.

### Bản 2.7.1 — tên mới Cố Learn + huy hiệu linh lực (đã xác nhận — bản 2.7.1)
- **Đổi tên hiển thị RoboNhí → Cố Learn:** thanh trên cùng, tiêu đề tab, màn đăng nhập ("Chào mừng em đến với Cố Learn!"), tên ứng dụng khi cài (manifest), thông báo có bản mới, chân trang, thẻ đăng nhập in cho học sinh, dòng chào khi máy chủ chạy; bài Python đầu tiên in "Xin chào, Cố Learn!" (sao cũ của học sinh vẫn giữ). Mã nội bộ `robonhi` không đổi.
- **Huy hiệu linh lực** (`src/ui/emblem.js`, thiết kế riêng — chỉ lấy cảm hứng phong cách phim tu tiên): trên nền trời đêm xanh rừng, "cây linh lực" bùng lên từ các tầng lưỡi lửa năng lượng xòe rộng (mép nhiều chóp, viền sáng trắng, vệt chuyển động như nét cọ, trong mờ nhiều lớp ngọc bích / xanh ngọc / xanh nõn), lõi là **thanh phi kiếm** lơ lửng, gốc là luồng sáng chói tỏa tia, **người tu tiên nhỏ** quay lưng (búi tóc, tay áo + dải lụa bay theo gió) đứng trước luồng sáng — **kiếm và người vẽ theo phong cách thủy mặc** (nét mực tàu đậm nhạt, mép xơ cọ khô, mực loang, chấm mực văng) trên một cột sáng trắng như khoảng giấy trắng của tranh, mây mù, mảnh tinh thể bay quanh.
- Dùng ở **màn đăng nhập** (100 px), **thanh trên cùng** (40 px), **thẻ đăng nhập in** và **biểu tượng ứng dụng** (`public/icons/icon.svg` nền xanh rừng đêm bo góc; PNG tạo lại bằng `node tools/make-icons.mjs`). Logo khiên robot cũ (`src/ui/logo.js`) đã gỡ.
- **Bỏ dòng "Trung tâm Robotics"** ở cuối màn đăng nhập, trên thẻ đăng nhập in và ở chân trang (chân trang còn "Cố Learn · phiên bản …"); bỏ luôn `centerName` trong `src/config.js`.
- Trang quản lý: tab **Cài đặt** dùng biểu tượng **bánh răng** (`gear` trong `src/ui/icons.js`) thay cây bút.

### Bản 2.8 — Góc sức khỏe, robot cổ trang tu tiên, nút quay lại (đã xác nhận — bản 2.8.0)
**Góc sức khỏe cho các bé** — vừa học vừa giữ sức khỏe (nhắc nhở, rèn thói quen; KHÔNG phải công cụ chẩn đoán y khoa):
- **Nhắc nghỉ tự động** (chỉ với học sinh; chỉ đếm thời gian *đang học* — cửa sổ đang mở, có thao tác trong 2 phút gần nhất hoặc chương trình đang chạy):
  - **Giờ nghỉ mắt** sau mỗi 20 phút học (quy tắc 20-20-20): nhìn ra xa ~6 m trong 20 giây, có đồng hồ đếm ngược, Cáo Lua và tranh "nhìn ra xa".
  - **Giờ nghỉ vận động** sau 50 phút học: 3–4 động tác chọn ngẫu nhiên mỗi lần (xoay cổ, nhún vai, xoay cổ tay, vươn vai, hít thở sâu với quả bóng phình / xẹp), mỗi động tác 40 giây có đồng hồ đếm, lời hướng dẫn và **Cáo Lua làm mẫu có hoạt hình** (`src/ui/health/lua.js`; máy bật "giảm chuyển động" thì đứng yên). Nghỉ vận động xong cũng tính là đã nghỉ mắt; xong thì nhắc uống nước.
  - **Không bao giờ chen ngang** khi robot / sân khấu / Python đang chạy hoặc đang có hộp thoại — chạy xong mới nhắc.
  - Mỗi lời nhắc có **"Để sau 5 phút"** (tối đa 2 lần) và **"Từ chối"** (đếm lại từ đầu).
  - **Giới hạn thời gian học mỗi ngày** (tùy chọn, thầy cô bật): đủ giờ thì nhắc nghỉ ngơi, học thêm thì 10 phút sau nhắc lại.
- **Câu hỏi đầu buổi** (một lần mỗi ngày, không bắt buộc, bấm hình; lời dẫn: "để thầy cô nhắc em nghỉ cho phù hợp"): em thấy thế nào? mắt có mỏi không? đã uống nước chưa? Em mệt / mỏi mắt thì hôm đó nhắc nghỉ **sớm hơn 25%**; chưa uống nước thì nhắc uống. Câu trả lời **chỉ lưu trên máy em**.
- **Góc sức khỏe ở trang chủ:** hôm nay em đã học bao lâu, nghỉ mấy lần; nút **"Rèn luyện sức khỏe"** (nghỉ mắt 20 giây, bài vận động, kiểm tra mắt, tư thế ngồi) mở được bất cứ lúc nào.
- **Tư thế ngồi đúng:** tranh minh họa (khoảng cách mắt – màn hình 50–70 cm) + 6 điều tự kiểm tra.
- **Kiểm tra mắt sơ bộ** (bảng thị lực chữ cái, như bảng treo ở phòng khám — thay chữ E xoay từ beta.2): chỉnh cỡ theo màn hình bằng thẻ ngân hàng / thẻ học sinh, đứng cách 3 m (hoặc 2 m), che từng mắt; bảng 10 hàng chữ cái từ 1/10 (2 chữ to) đến 10/10 (10 chữ nhỏ), cỡ chữ đúng công thức 5 phút cung, chữ xáo ngẫu nhiên mỗi lần; em đọc to hàng có mũi tên từ trên xuống, người giúp bấm "Đọc được" / "Không đọc được"; kết quả là hàng nhỏ nhất đọc được của từng mắt; thấp hơn 8/10 hoặc hai mắt lệch từ 2 hàng thì khuyên báo bố mẹ đưa đi khám. Ghi rõ không thay thế khám bác sĩ; kết quả **chỉ lưu trên máy này**.
- **Cài đặt cho thầy cô / quản trị** (tab Cài đặt → "Sức khỏe học sinh", áp dụng cả trung tâm): bật / tắt nhắc nghỉ mắt (15 / 20 / 30 phút), nghỉ vận động (45 / 50 / 60 phút), hỏi thăm đầu buổi, giới hạn mỗi ngày (60 / 90 / 120 / 180 phút). Lưu trong bảng `content` (`kind = 'health'`), có ghi nhật ký.
- **Trang Tổng quan:** số liệu chung 10 ngày qua — tỉ lệ hoàn thành giờ nghỉ, thời gian học trung bình mỗi buổi (giáo viên chỉ thấy lớp mình). Không xem được từng em.
- **Dữ liệu:** migration `0003_health_daily.sql` (chỉ thêm bảng `health_daily`: số giây học, số lần được nhắc / đã nghỉ, số động tác theo ngày). Máy em gửi số **cộng dồn** trong ngày, máy chủ giữ **giá trị lớn nhất** (gửi lại / mất mạng gửi sau không bị cộng trùng), chỉ nhận ngày gần đây, chỉ học sinh mới được ghi; kiểm quyền phía máy chủ. Mã: `src/health/healthCore.js` (lịch nhắc, động tác, phép tính thị lực — kiểm thử `tests/health.test.mjs`), `src/ui/health/coach.js`, `server/api/health.mjs`.

**Robot kiểu cổ trang tu tiên — "Cơ quan xa"** (Level 1, cả 2D và 3D): cỗ xe cơ quan thuật bằng gỗ, mui sơn son, mái cong lợp ngói ngọc bích có đầu đao vàng, đèn lồng đỏ ở góc mái, bánh xe gỗ có nan + trục đồng, 2 viên **linh thạch** phát sáng làm "mắt" cảm biến, **linh châu** trước mái làm đèn LED, **bút lông** ở tâm, tấm gỗ chạm phía trước làm cản (va chạm thì đỏ), quốc kỳ Việt Nam phía sau (từ bản 2.8.1), tay gắp bằng đồng. Kích thước chạm sân và mọi chức năng giữ nguyên.

**Khác:**
- **Nút "quay lại" của trình duyệt** về trang trước trong ứng dụng (bài học / dự án / sân khấu / Python → trang chủ; thử bài từ trang quản lý → trang quản lý) thay vì rời khỏi ứng dụng; đang mở hộp thoại thì quay lại chỉ đóng hộp thoại.
- Trang Tổng quan: biểu đồ lượt làm bài **10 ngày qua** (trước là 14).
- Nhãn "Chương … · Bài …" ở thẻ bài học: **chữ trắng trên nền màu chương** (trước bị quy tắc của thẻ đăng nhập in đè thành chữ tối); các lớp của thẻ đăng nhập in giờ chỉ áp dụng bên trong thẻ in.
- Sao lưu tích hợp của máy chủ (`server/sqldump.mjs`) nay gồm cả bảng `lesson_attempts` (thiếu từ bản 2.5) và `health_daily`; cột ngày (DATE) đọc dạng chuỗi `YYYY-MM-DD`.
- (bản 2.7.2-beta.1) "Rô-bô" và "Rô-bô Xanh lá" không còn trong hộp "Thêm nhân vật" của sân khấu (đánh dấu `hidden` trong `src/studio/library.js`, như Bé Tí / Bé Na). Dự án cũ có hai nhân vật này vẫn mở đúng; mã `robo` vẫn là hình dự phòng nội bộ. Cún máy giữ nguyên.

### Bản 2.8.1 — quốc kỳ Việt Nam trên robot (đã xác nhận — bản 2.8.1)
- Lá cờ nhỏ phía sau robot "Cơ quan xa" (3D) trước là nền vàng sọc đỏ — dễ bị nhầm với lá cờ cũ — nay là **quốc kỳ Việt Nam**: nền đỏ, sao vàng năm cánh ở giữa, tỉ lệ 2 : 3, bán kính sao bằng 1/5 chiều dài cờ, sao hiện ở cả hai mặt cờ.

### Bản 2.9 — tứ đại thần thú trên robot "Cơ quan xa" (đã xác nhận — bản 2.9.0)
- Đặt theo phương vị cổ **"tả Thanh Long, hữu Bạch Hổ, tiền Chu Tước, hậu Huyền Vũ"** (`src/ui/view3d/robotView.js` — `addFourBeasts`; robot 2D trong `src/ui/stage.js`):
  - **Chu Tước** (phía trước): chim lửa đỏ cam dang rộng cánh làm tượng mũi xe, ức vàng, mào + mỏ vàng, mắt sáng, 3 lông đuôi dài.
  - **Thanh Long** (bên trái): rồng xanh ngọc uốn lượn dọc mép mái trái, bụng vàng, vây lưng vàng, sừng, râu, mắt phát sáng.
  - **Bạch Hổ** (bên phải): hổ trắng vằn đen phục trên mép mái phải, mắt xanh băng phát sáng, đuôi cong.
  - **Huyền Vũ** (phía sau): rùa mai đen viền vàng có tấm mai xanh, rắn xanh quấn quanh mai, mắt rắn đỏ.
  - **Vòng linh quang 4 màu** dưới chân xe theo 4 thần thú (trước đỏ, trái xanh ngọc, phải bạc, sau chàm) + viền vàng.
- Robot 2D nhìn từ trên xuống có vòng linh quang 4 màu và dấu hiệu 4 thần thú ở 4 phía. Camera "mắt robot" không bị che; kích thước chạm sân và chức năng giữ nguyên.

### Bản 2.10 — robot 3D bớt "nhựa": chất liệu thật, linh thú phát sáng, pháp trận (đã xác nhận — bản 2.10.0)
- **Chất liệu có phản chiếu** (môi trường phản chiếu tạo một lần, máy yếu vẫn chạy): **vàng kim loại bóng** (viền, cột, đầu đao, khung linh thạch), **gỗ sẫm có vân** (sàn xe, bánh xe), tấm cản **gỗ chạm vân sáng** (va chạm thì nhuộm đỏ), **mái ngói xanh ngọc có rãnh ngói**, **vách sơn mài đỏ sẫm có hoa văn mây vàng**, **linh thạch trong suốt phát sáng** có quầng sáng, đèn lồng phát sáng, linh châu ngọc trai bóng. Vân / ngói / hoa văn vẽ bằng chương trình (không cần tệp ảnh).
- **Tứ đại thần thú thành linh thú năng lượng**: phát sáng, trong mờ, có quầng sáng màu riêng (Chu Tước lửa cam, Thanh Long xanh ngọc, Bạch Hổ trắng băng vằn chàm, Huyền Vũ chàm + rắn xanh).
- **Pháp trận phù văn** dưới chân xe thay vòng màu phẳng: vòng vàng phát sáng, vạch chia, **8 quẻ bát quái**, sao 8 cánh, 4 cung màu của tứ đại thần thú.
- Mã: `robotLook()` + `addFourBeasts()` trong `src/ui/view3d/robotView.js`. Kích thước chạm sân và chức năng giữ nguyên.

### Bản 2.11 — "Tứ Linh Xa": thần thú hòa vào thân xe, bánh quay khi chạy (đã xác nhận — bản 2.11.0)
- Bỏ các tượng thần thú gắn rời trên mái; **chính chiếc xe mang hình tứ linh**:
  - **Mũi xe là Chu Tước**: đầu phượng đỏ son mỏ vàng, mào lửa, hai cánh vàng ôm dọc mạn trước.
  - **Thân xe dáng thuyền nhọn hai đầu** (gỗ sẫm, viền vàng); mạn trái khảm **phù điêu Thanh Long**, mạn phải khảm **phù điêu Bạch Hổ**.
  - **Đuôi xe là Huyền Vũ**: khiên mai rùa, rắn xanh quấn quanh.
  - **Bốn mặt mái** mang bốn huy hiệu phát sáng đúng phương vị (trước Chu Tước, trái Thanh Long, phải Bạch Hổ, sau Huyền Vũ); đầu đao mái hình ngọn lửa.
- **Bánh xe thành Phong Hỏa Luân** (vành vàng, lõi phù văn, nan hoa, lửa quanh vành) và **quay theo quãng đường xe đi**: tiến thì quay tới, lùi thì quay ngược, rẽ thì bánh trong và bánh ngoài quay ngược chiều nhau như xe thật.
- Robot 2D đổi theo: thân thuyền, bánh lửa, đầu phượng ở mũi, khiên mai ở đuôi, huy hiệu tứ linh trên mái.
- Tiêu đề tab trình duyệt đổi thành **"Cố Learn — Lập trình thật vui"** (bỏ "Lập trình robot ảo").
- Mã: `buildRobot()` + `spinWheels()` trong `src/ui/view3d/robotView.js`; robot 2D trong `src/ui/stage.js`. Kích thước chạm sân và chức năng giữ nguyên.

### Bản 2.12 — trang Tổng quan theo dõi 15 ngày (đã xác nhận — bản 2.12.0)
- Biểu đồ **"Lượt làm bài 15 ngày qua"** (trước là 10 ngày); 15 cột trải kín chiều ngang khung (trước bị trống 1/3 bên phải).
- Thẻ **"Sức khỏe (15 ngày qua)"** cũng tính số liệu 15 ngày.
- Mã: `OVERVIEW_DAYS` (server/api/reports.mjs), `HEALTH_DAYS` (server/api/health.mjs). Không đổi cơ sở dữ liệu.

### Bản 2.13 — robot lắp ráp như bộ kit thật (đã xác nhận — bản 2.13.0)
- Thay cỗ xe tu tiên bằng **robot giáo dục lắp ráp**, đủ các bộ phận để các bé nhận biết, phối màu theo màu chủ đạo của ứng dụng (không dùng màu cam – xám):
  - **Khung kim loại** xám than có lỗ bắt vít (tấm đáy, 2 tấm thành bên, sàn trên).
  - **4 động cơ** màu xanh lục bảo, có nhãn **M1–M4**, trục kim loại nối ra bánh.
  - **Bộ não** màu trắng: màn hình hiện đôi mắt xanh + chữ "Cố Learn" + biểu tượng pin, 3 nút bấm, cổng cắm hai bên; **đèn LED** trên nóc (đổi màu theo lệnh).
  - **Pin** vàng nắng có chữ PIN và 4 vạch báo pin.
  - **4 bánh cao su có gai**, mâm vàng có 5 lỗ — **quay khi xe chạy** (rẽ thì bánh trong / ngoài quay khác nhau). Ở sân 2D, gai bánh cũng chạy theo quãng đường bánh lăn.
  - **Cảm biến khoảng cách "đôi mắt"** phía trước, **2 cảm biến màu** dưới gầm, **tấm cản va chạm** (đỏ khi va).
  - **Dây cáp** nối bộ não với từng động cơ; **bút dạ** cắm qua vòng kẹp vàng ở tâm (đầu bút đổi theo màu bút khi hạ).
  - Quốc kỳ Việt Nam trên ăng-ten, bay dọc về phía sau (không che màn hình khi nhìn theo sau robot).
- Kích thước chạm sân, cảm biến và chức năng giữ nguyên. Mã: `buildRobot()` trong `src/ui/view3d/robotView.js`, `drawRobot()` trong `src/ui/stage.js`.

### Bản 2.14 — kiểm tra mắt: chọn hàng để kiểm tra (đã xác nhận — bản 2.14.0)
- Trên bảng thị lực chữ cái, **bấm vào hàng nào thì kiểm tra hàng đó** (không phải đọc lần lượt từ hàng đầu). Ví dụ em đọc tốt có thể bắt đầu luôn ở 6/10.
- "Đọc được" -> sang hàng nhỏ hơn; "Không đọc được" -> **lùi lên hàng to hơn**. Xong khi biết rõ hàng nhỏ nhất em đọc được (ngay trên một hàng không đọc được), hoặc đọc được 10/10, hoặc không đọc được 1/10.
- Hàng đọc được có dấu ✓, hàng không đọc được có dấu ✗ đỏ, hàng đang kiểm tra có mũi tên và nền xanh nhạt. Kết quả vẫn chỉ lưu trên máy này.
- Mã: `ChartTest.select()` trong `src/health/healthCore.js`, bảng chữ trong `src/ui/health/coach.js`.

**Nhân vật đại diện mới "Qung" (đã xác nhận — bản 2.14.0)**
- Thay Cáo Lua bằng **Qung** — cậu bé hoạt hình vẽ theo ảnh của tác giả phần mềm: tóc đen ngắn, mái lởm chởm rủ trán, áo thun tối màu có chấm xanh Cố Learn, quần jean, giày trắng; cùng phong cách cute (nét viền đậm, mắt to, má hồng).
- **Góc sức khỏe**: Qung làm mẫu các động tác (xoay cổ, nhún vai, xoay cổ tay, vươn người, hít thở, nhìn xa, nhảy mừng); lời nhắc đổi thành "Tập cùng Qung…".
- **Scratch (Level 2)**: Qung là nhân vật chính của dự án mới, đứng đầu thư viện; 2 trang phục (chân trái trước / chân phải trước + vẫy tay, mắt cười) để làm hoạt hình bước đi. Các bài học sân khấu gọi nhân vật là Qung.
- Cáo Lua được ẩn khỏi thư viện nhưng vẫn giữ trong mã — dự án đã lưu có Cáo Lua vẫn mở được bình thường. Bản tiếng Anh của 2 bài học ghi nhầm "Lua-dog" đã sửa thành "Robo-dog" (Cún máy).
- Mã: `mascotFigure()` trong `src/ui/health/lua.js`, `quang()` trong `src/studio/cuteArt.js`, `MAIN_SPRITE = 'quang'` trong `src/studio/library.js`.

### Bản 2.14.1 — tên nhân vật đại diện là "Qung" (đã xác nhận — gộp vào bản 2.15.0)
- Bản 2.14.0 ghi nhầm tên nhân vật là "Quang"; tên đúng là **Qung**. Đã sửa ở góc sức khỏe, thư viện nhân vật Scratch, dự án mới và các bài học sân khấu. Mã nội bộ của nhân vật (`quang`) giữ nguyên để dự án đã tạo bằng bản 2.14.0 vẫn mở được.

### Bản 2.15 — sân khấu 3D Level 2 như đang xem phim hoạt hình (đã xác nhận — bản 2.15.0)
- **Không gian mở thay cho "cái hộp" xám**: vòm trời và mặt đất trải tới chân trời, màu lấy từ chính phông nền (mép trên -> trời, mép dưới -> đất, có vân lấm tấm), sương mờ xa tạo chiều sâu. Hai bên phông có ảnh phông soi gương nối liền như một bức toàn cảnh — xoay camera không còn thấy khoảng trống.
- **Ánh sáng như phim**: nắng chính đổ **bóng thật** của nhân vật xuống mặt đất và lên phông (đúng hình dáng nhân vật), ánh trời / đất dịu, viền sáng phía sau cho nhân vật nổi khối. Phông đêm trăng / vũ trụ dùng ánh trăng xanh. Phông vẫn giữ đúng màu như 2D (bóng in qua một tấm hứng bóng trong suốt).
- **Nhân vật "sống"**: đứng yên thì thở nhẹ; đang di chuyển thì nhún nhảy theo bước và nghiêng người theo hướng đi. Chỉ là hoạt hình để nhìn — toạ độ, va chạm, bấm / kéo nhân vật vẫn đúng như sân khấu 2D.
- **Hiệu ứng không khí theo phông**: Xứ tuyết — tuyết rơi; Đáy biển — bong bóng nổi lên; Đêm trăng / Vũ trụ — sao lấp lánh; Sa mạc — bụi cát bay; các phông khác — hạt sáng lơ lửng.
- **Nhẹ máy, tôn trọng người dùng**: chỉ nhân vật đổ bóng (đèn chính duy nhất có bóng); khi chỉ có hiệu ứng không khí thì vẽ tối đa ~30 hình/giây; máy bật "giảm chuyển động" thì hiệu ứng và nhân vật đứng yên, chỉ vẽ lại khi có thay đổi (theo hướng dẫn ui-ux-pro-max: bóng đổ chọn lọc, hạn chế chuyển động, prefers-reduced-motion).
- Mã: `src/ui/view3d/stageWorld.js` (thế giới, ánh sáng, hạt), `animateCards()` trong `src/ui/view3d/stageView.js`.

### Bản 2.16 — sân khấu 3D thành thế giới 3D toàn cảnh như phim hoạt hình (đã xác nhận — bản 2.16.0)
- **Thế giới mặt đất**: sân khấu 480 × 360 trải thành một khoảng sân trên mặt đất (viền mờ ở 4 góc). Trong 3D, **x là trái / phải, y là phía trước / phía sau** (y tăng -> nhân vật đi lùi ra xa; nhìn từ góc phía trước vẫn thấy như đi lên trên màn hình). Sân khấu 2D, máy chấm và chương trình của học sinh vẫn dùng toạ độ như cũ.
- **Nhân vật đứng trên mặt đất** (chân chạm đất, bóng thật dưới chân), **luôn quay mặt về camera** — xoay camera góc nào cũng không còn mỏng như tờ giấy; camera ở cao thì nhân vật ngả nhẹ về phía camera.
- **Cảnh vật 3D kiểu hoạt hình theo từng phông** (tô bóng cel shading): đồng cỏ (cây, bụi hoa, hoa, đá, nấm), rừng (thông + cây tán tròn, nấm đỏ), bãi biển (dừa, đá, vỏ sò), sa mạc (xương rồng, đồi cát), xứ tuyết (thông phủ tuyết, người tuyết, ụ tuyết), đáy biển (san hô, rong biển đung đưa, vỏ sò), thành phố / đêm trăng (nhà có cửa sổ sáng đèn, đèn đường), vũ trụ (hố thiên thạch, đá), lớp học (bàn, giá sách, chậu cây), phông trắng / lưới (khối đồ chơi). Mây 3D trôi trên trời ở cảnh ngoài trời.
- **Ảnh phông thành tranh toàn cảnh** cong bao quanh 360° ở xa (như cảnh nền vẽ tay trong phim); vòm trời và mặt đất lấy màu từ phông; sương xa; camera xoay trọn vòng ở mọi góc, không chui xuống đất.
- **Góc quay như máy quay phim**: phía trước / nghiêng thấp, thấy cả bầu trời và chân trời; từ trên cao; ngắm nhân vật. Khoảng cách camera tự tính để cả khoảng sân (kể cả nhân vật đứng ở 4 góc) vừa khít khung với mọi tỉ lệ màn hình.
- **Nét bút vẽ thành vệt trên mặt đất**. Bấm / kéo nhân vật, cảm biến chuột dùng điểm trên mặt đất đổi ra toạ độ sân khấu.
- Giữ từ bản 2.15: bóng đổ chọn lọc, nhân vật thở / nhún nhảy / nghiêng người, hiệu ứng không khí theo phông, ~30 hình/giây khi chỉ có chuyển động nền, tôn trọng "giảm chuyển động". Cảnh vật cùng màu được gộp thành một khối (ít lệnh vẽ).
- **Qung là nhân vật hoạt hình 3D thật** (beta.2) khi đang mặc trang phục của Qung: đầu tròn, tóc đen mái lởm chởm, mắt to có đốm sáng, lông mày, má hồng, miệng cười, tai; áo có chấm xanh Cố Learn, tay, quần jean, giày trắng; tô bóng hoạt hình + viền mực đen như phim hoạt hình. Trang phục 1 / 2 thành cử động chân (bước đi), trang phục 2 vẫy tay, mắt cười. Nhân vật khác (ảnh 2D) phồng dày, tròn hơn như thú bông; nhân vật luôn đứng thẳng (không còn ngả ra như đang nằm); camera không chúi thẳng từ trên xuống.
- **Xoay quanh bản đồ** (beta.2): nút **xoay trái / xoay phải** (mỗi lần 45°, lướt êm) và nút **tự xoay vòng** quanh toàn cảnh như cảnh quay phim (chạm / kéo vào sân khấu là dừng); vẫn kéo chuột để xoay tự do, lăn chuột để phóng to.
- Mã: `src/view3d/stageScene.js` (toạ độ mặt đất, góc quay), `src/ui/view3d/stageWorld.js` (thế giới, cảnh vật), `src/ui/view3d/mascot3d.js` (Qung 3D), `src/ui/view3d/stageView.js`.

### Bản 2.17 — nhân vật 3D bước đi tay chân chuyển động như thật (đã xác nhận — bản 2.17.0)
- **Qung (3D thật) có chu kỳ bước đi**: hai chân bước luân phiên, tay vung ngược chiều chân, đầu lắc nhẹ, người nhún theo từng bước; nhịp bước tính theo quãng đường đi được (đi nhanh thì bước nhanh, dừng lại thì về tư thế đứng theo trang phục — trộn mượt, không giật).
- **Quay người theo hướng đi**: đang đi thì Qung quay mặt về phía mình đi tới (trái / phải / vào trong / ra ngoài), đứng lại thì quay mặt về camera. Qung luôn đứng thẳng — đổi hướng / xoay hướng không còn làm nhân vật nghiêng nằm ra.
- **Nhân vật ảnh 2D** (mèo, chó…): đi thì lắc lư trái / phải theo từng bước, nhún nhảy và nghiêng người theo hướng đi.
- Dịch chuyển tức thời (đi tới vị trí) thì không bước; máy bật "giảm chuyển động" thì không có hoạt hình bước.
- Mã: `setMascotMotion()` trong `src/ui/view3d/mascot3d.js`, `animateCards()` trong `src/ui/view3d/stageView.js`.

### Bản 2.18 — bảng lệnh liên tục kiểu Scratch / VEXcode GO (đã xác nhận — bản 2.18.0)
- **Bảng lệnh luôn mở, cuộn liên tục** (Level 1 robot và sân khấu Level 2): mọi nhóm khối nối tiếp nhau trong một khay, mỗi nhóm có tiêu đề; bấm tên nhóm thì khay cuộn tới nhóm đó, cuộn khay thì nhóm tương ứng sáng lên (plugin chính thức của Blockly `@blockly/continuous-toolbox` 7.0.9).
- **Khối không còn bị khay che**: khu soạn bắt đầu ngay sau khay (trước đây khay mở đè lên khu soạn, khối ở sát mép bị che mất). Thả khối mà một phần còn lấn dưới khay / sát mép trên thì khối **tự trượt ra** chỗ nhìn thấy. Kéo khối thả vào khay là xoá khối (như Scratch).
- **Nút thu gọn / mở bảng lệnh** ở chân cột nhóm (như VEXcode GO): thu gọn để khu soạn rộng hết cỡ; bấm vào một nhóm bất kỳ là khay mở lại. Nút có nhãn đọc màn hình, đổi theo trạng thái.
- Mã: `CONTINUOUS_PLUGINS`, `attachPaletteTools()` trong `src/ui/blocks/editor.js` (dùng cho cả `src/ui/studio/editor.js`).

### Bản 2.19 — nhân vật sân khấu, ngôn ngữ lập trình VI / EN, dò line, chương "Dò line đen", camera 3D theo robot (đã xác nhận — bản 2.19.0)

**Nhân vật sân khấu vẽ theo phong cách Scratch (bản dùng thử 2.19.0-beta.1)**
- Toàn bộ thư viện nhân vật Level 2 đổi sang **lối vẽ vector phẳng của Scratch** (tự vẽ, không sao chép hình của Scratch — Mèo Scratch và thư viện hình của Scratch là tài sản có bản quyền / nhãn hiệu của MIT): theo hướng dẫn "flat design" của ui-ux-pro-max — màu phẳng, không đổ bóng / chuyển màu, nét mảnh, mỗi hình ít màu.
  - **Viền theo màu**: mỗi mảng màu có viền là chính màu đó đậm hơn (đỏ viền đỏ sẫm, vàng viền vàng đất, trắng viền xám nhạt) — thay cho một viền xanh đen dày 3 px dùng chung (nguyên nhân chính khiến hình trông "đúc khuôn", "AI").
  - **Mắt kiểu Scratch**: lòng trắng có viền, con ngươi tối nhìn về phía trước, đốm sáng nhỏ (thay mắt chấm đen to kiểu kawaii).
  - **Đồ vật, xe cộ không có mặt** (cặp, bút chì, bóng đèn, bánh, hộp sữa, hộp quà, ngôi sao, xe buýt, thuyền, trực thăng); **bỏ má hồng, hạt lấp lánh, vệt bóng** trang trí (riêng đũa phép giữ lấp lánh của phép thuật).
- Áp dụng ở một chỗ (`costume()` trong `src/studio/library.js` gọi `restyle()` của `src/studio/scratchStyle.js`) — nhân vật thêm sau cũng tự theo phong cách này. Mã nhân vật, kích thước, trang phục giữ nguyên: dự án / bài học cũ mở như thường.

**Nút ngôn ngữ lập trình VI / EN (bản dùng thử 2.19.0-beta.2)**
- Nút riêng trên thanh của mỗi khu lập trình (robot Level 1, sân khấu Level 2, Python thuần Level 3): đổi **chữ trên khối lệnh** và **thông báo lỗi / gợi ý của trình soạn Python** giữa Tiếng Việt và English — **không đổi ngôn ngữ giao diện**. Một cài đặt chung (nhớ trên máy): bấm ở khu nào thì mọi khu đổi theo; chưa chọn thì theo ngôn ngữ giao diện.
- Sửa lỗi của bản 2.18: đổi ngôn ngữ thì khối trong bảng lệnh liên tục vẫn còn chữ cũ (khay dùng lại khối cũ) — nay khay dựng lại khối mỗi lần đổi.

**Lệnh dò line và mắt robot phát hiện ngã rẽ (bản dùng thử 2.19.0-beta.2)**
- Khối mới (nhóm Di chuyển) **"dò line [đen / trắng] đi … cm"** — Python `robot.follow_line("black", 100)`: robot bám theo vạch bằng hai điểm đo hai bên mắt robot (như hai cảm biến màu dưới gầm): vạch lệch bên nào thì lái về bên đó (tự rẽ theo khúc cua); mất vạch thì quay tìm về phía thấy vạch lần cuối, quay đủ một vòng vẫn không thấy thì dừng và nhắc trên Bảng thông báo.
- Khối mới (nhóm Cảm biến, tham khảo RoboSim) **"mắt robot thấy [ngã ba / chỗ rẽ trái / chỗ rẽ phải] trên vạch [đen / trắng]?"** — Python `robot.junction("black")` trả về `"t"` (ngã ba / ngã tư — vạch ở cả hai bên), `"left"`, `"right"` hoặc `"none"`. Ví dụ: `while robot.junction("black") == "none": robot.follow_line("black", 2)`.
- Có trong gợi ý lệnh của trình soạn Python, trang Trợ giúp, cả hai ngôn ngữ; kiểm thử trên sân "Đường dò line" (đi 400 cm qua các khúc cua, mắt robot luôn cách vạch dưới 4 cm) và trên sân có ngã rẽ trái / phải / chữ T.
- Mã: `cmdFollowLine()`, `junction()` trong `src/engine/world.js`; `src/runtime/robotApi.js`, `robotDocs.js`; khối `rb_follow_line`, `rb_junction_is`.

**Nhân vật do hoạ sĩ vẽ — lấy từ OpenGameArt (bản dùng thử 2.19.0-beta.3)**
- Thư viện sân khấu có thêm **24 nhân vật của Kenney** (www.kenney.nl), tải từ OpenGameArt.org, **giấy phép CC0** (dùng tự do kể cả thương mại, không bắt buộc ghi tên — vẫn ghi để minh bạch): bạn trai, bạn gái, nhà thám hiểm nam / nữ, rô-bốt, zombie vui nhộn (mỗi nhân vật 14 trang phục: đứng, **8 khung bước đi**, nhảy, cổ vũ ×2, nói, nghĩ), 5 người hành tinh (11 trang phục: đứng, đi, nhảy, cúi, leo, bơi…), ong, bọ rùa, ếch, chuột, ốc sên, cá, thạch nhầy, sâu (2–6 trang phục chuyển động), đồng xu, viên ngọc, chìa khoá, ngôi sao, lá cờ phấp phới. Đứng đầu thư viện ngay sau Qung.
- Ảnh được cắt viền trong suốt theo **một khung chung cho mọi trang phục của một nhân vật** (đổi trang phục không bị giật), thu cỡ cho cân đối, con vật được lật để **quay mặt sang phải** (hướng 90° như Scratch). Trang phục thư viện nay nhận cả ảnh PNG (`src`) bên cạnh SVG; ảnh nằm ở `public/sprites/kenney/` (1,8 MB, có trong bộ nhớ offline), kèm `LICENSE-Kenney-CC0.txt`; danh sách sinh tự động ở `src/studio/kenneyLibrary.js`.
- Hình tự vẽ trùng loại (ong, cá, ếch, ngôi sao, đồng xu) được ẩn khỏi thư viện — dự án / bài học cũ dùng chúng vẫn mở như thường.
- itch.io và CraftPix cần đăng nhập / bấm tải bằng trình duyệt: khi có bộ hình tải về từ hai trang này (bản miễn phí cho phép dùng thương mại), bỏ vào một thư mục trong dự án là có thể nhập thêm bằng cùng công cụ (kiểm tra giấy phép từng bộ).

**Chương bài tập "Dò line đen" + camera 3D đi theo robot (bản dùng thử 2.19.0-beta.4)**
- Lộ trình Robotics (Level 1) có thêm **chương 4 "Dò line đen"** gồm 6 bài, dùng khối **dò line** và **mắt robot phát hiện ngã rẽ**; mỗi bài có lời giải mẫu đạt 3 sao trên mọi sân thử (tự kiểm thử):
  1. **Bám vạch đen** — một khối dò line chạy hết đường uốn lượn tới Đích.
  2. **Dừng ở ô xanh** — dò từng đoạn ngắn cho tới khi cảm biến màu thấy xanh lá, dừng và kêu bíp (3 sân, đường dài ngắn khác nhau).
  3. **Tìm ngã ba** — dò tới khi mắt robot thấy ngã ba thì dừng và nói "Ngã ba!" (3 sân, ngã ba ở chỗ khác nhau).
  4. **Rẽ phải ở ngã rẽ** — tới chỗ rẽ phải thì tiến 8 cm, quay phải 90°, đi tiếp tới Đích (đi thẳng là vào ngõ cụt đỏ).
  5. **Chọn đúng nhánh** — nhánh khi bên trái khi bên phải: dùng *nếu – không thì* hỏi mắt robot (2 sân).
  6. **Ngã tư thứ ba** — đếm ngã tư bằng vòng lặp / biến, dừng ngay ở ngã tư thứ ba (3 sân, khoảng cách khác nhau).
- Sân mới **"Ngã rẽ vạch đen"** (ngã ba, rẽ trái, rẽ phải, cua vuông) để chạy tự do; huy hiệu mới **"Bậc thầy dò line"** khi xong cả chương.
- Dò line chắc tay hơn: cua gắt thì robot chậm lại để không văng khỏi vạch; gặp **ô màu đánh dấu** (xanh, đỏ…) ở cuối vạch thì đi thẳng qua thay vì quay tìm vạch, để chương trình kịp đọc cảm biến màu. Điều kiện "có dùng cảm biến" tính cả mắt robot.
- **Góc nhìn 3D sân robot — "Xoay tự do": robot chạy thì camera trượt theo**, giữ robot ở giữa màn hình mà vẫn giữ góc xoay và độ gần em đã chọn; robot dừng thì camera đứng yên để em tự kéo xoay. Đang kéo chuột thì camera không bị giành.

### Bản 2.20 — học từ vựng tiếng Anh theo buổi (bản dùng thử 2.20.0-beta.1)

**Học từ vựng tiếng Anh**
- Trang chủ có nút **"Học tiếng Anh"**. Mỗi bài trong lộ trình của level là **một buổi**: Buổi 1 = bài đầu tiên ("Tiến lên!"), Buổi 2 = "Rẽ góc"… (Level 1: 26 buổi, Level 2: 12 buổi, Level 3: 30 buổi), xếp theo chương giống lộ trình. Buổi mở khi bài tương ứng mở — thầy cô mở bài cho lớp thì từ vựng buổi đó cũng mở.
- Mỗi buổi **6 từ gắn đúng nội dung bài** (bài "Rẽ góc": turn, right, left, angle, degree, corner; bài "Tìm ngã ba": junction, T-junction, eye, both…), mỗi từ có **phiên âm, nghĩa tiếng Việt, câu ví dụ** tiếng Anh + nghĩa. Dữ liệu ở `src/data/vocab.js` (68 buổi, 408 từ).
- **Thẻ từ:** bấm vào thẻ để lật xem nghĩa và câu ví dụ, nút loa **đọc từ / câu ví dụ** bằng giọng tiếng Anh của máy, chuyển thẻ bằng nút hoặc phím ← →, danh sách cả 6 từ bên dưới.
- **Luyện tập:** 10 câu xen kẽ 4 kiểu — chọn nghĩa, chọn từ tiếng Anh, **nghe rồi chọn từ**, **gõ từ** (có gợi ý chữ cái đầu). Trả lời xong thấy ngay đúng / sai và đáp án; chọn bằng phím 1–4, Enter sang câu tiếp. Kết quả chấm **1–3 sao** (≥ 90% 3 sao, ≥ 70% 2 sao, ≥ 50% 1 sao) kèm danh sách **từ cần ôn lại**.
- Sao từ vựng (cao nhất mỗi buổi) lưu trong tiến độ học và **đồng bộ lên máy chủ** như sao bài học; không cộng XP / điểm thi đua. Máy không đọc được tiếng Anh thì bỏ kiểu câu "nghe".

**Kéo – thả khối dính như Scratch / VEXcode GO** (Level 1 và sân khấu Level 2)
- Trước đây khối chỉ dính khi thả cách chỗ nối dưới ~20 px, thả lệch hơn là không dính và còn bị Blockly **đẩy văng** ra xa. Nay khối "hít" vào chỗ nối trong bán kính **48 px** (giữ chỗ nối đang xem trước trong 68 px) — như Scratch — kể cả vào **miệng khối nếu / lặp**; thả xa thì khối **nằm yên đúng chỗ thả**, không bị đẩy văng.

### Bản 2.21 — bộ khối giống hệt VEXcode GO và Scratch 3 (bản dùng thử 2.21.0-beta.1)

**Level 1 – Robotics: khối lệnh của VEXcode GO (robot "Super Code Base 2.0")**
- Bảng lệnh nay đúng các nhóm và khối của VEXcode GO, không thêm bớt: **Truyền động** (đi tiến / lùi, đi … cm / inch, đi cho đến khi gặp vật / va chạm, rẽ, rẽ … độ, rẽ tới hướng, rẽ tới góc quay, dừng lại, tốc độ đi, tốc độ rẽ, kiểu dừng, giới hạn thời gian lệnh, đặt hướng / góc quay, xe đã đi xong?, hướng / góc quay / tốc độ xe), **Nam châm** (hút / thả), **Hiển thị** (màu và độ sáng LED Bumper), **Cảm biến** (Eye Sensor: đèn, tầm gần / xa, thấy vật?, thấy màu đỏ / xanh lá / xanh dương?, độ sáng, sắc màu; nút đệm được bấm?; Inertial: hiệu chỉnh, đặt hướng / góc quay, hướng, góc quay, phát hiện va chạm?, gia tốc; đồng hồ), **Bảng in** (in, độ chính xác, xóa mọi dòng, xuống dòng, màu chữ, hỏi và chờ, câu trả lời), **Sự kiện** (khi bắt đầu, khi nhận tin, phát tin, phát tin và chờ, khi đồng hồ >), **Điều khiển** (chờ, chờ đến khi, lặp lại, mãi mãi, lặp cho đến khi, lặp khi, nếu, nếu – nếu không, nếu – nếu không thì nếu (+/−), thoát vòng lặp, dừng chương trình), **Toán tử** (+ − * /, so sánh, và / hoặc, không, khoảng, ngẫu nhiên, làm tròn, hàm toán học, số dư, nối, chữ thứ, độ dài, chứa, chuyển thành), **Biến** (biến số, biến đúng/sai, danh sách, danh sách 2 chiều), **Khối của tôi**, **Ghi chú**. Khối có mũi tên ▸ ("và không chờ", "và xuống dòng") và dấu + / − như VEXcode GO.
- Giữ đơn vị **cm** (theo yêu cầu trung tâm; VEXcode GO dùng mm). Tầm nhìn của Eye Sensor trong mô phỏng là 6 cm / 15 cm cho cân với kích thước sân.
- Chương trình chạy **nhiều kịch bản song song** (khi nhận tin, khi đồng hồ >, thêm khối khi bắt đầu), mô phỏng Eye Sensor nhìn xuống, LED Bumper, nam châm hút đĩa, cảm biến quán tính, đồng hồ, Bảng in.
- Khối cũ (tiến, bút vẽ, tay gắp, dò line, mắt phát hiện ngã rẽ, cảm biến khoảng cách, nói, bíp…) không còn trong bảng lệnh nhưng vẫn mở và chạy được trong dự án / bài làm cũ; bài giáo viên soạn trước đây tự có thêm khối VEX GO tương ứng.
- **Viết lại cả 26 bài tập robot** theo khối VEX GO (lời giải mẫu đạt 3 sao trên mọi sân thử): bài vẽ hình nay là "đi theo nét đứt" (robot để lại vệt đường đi), dừng trước tường dùng "đi cho đến khi gặp vật", vạch đỏ bật đèn LED Bumper đỏ, phân loại khối dùng nam châm + mắt thấy màu, dò line dùng độ sáng của mắt; **chương 4 "Dò line đen"** làm mới: bám mép vạch, dừng ở vạch đỏ, rẽ ở vạch xanh dương, chọn nhánh theo màu, đếm vạch đỏ, đua dò line.

**Level 2 – Scratch: khối giống hệt Scratch 3 + tiện ích Bút vẽ + Âm nhạc**
- Thêm các khối Scratch còn thiếu: đổi trang phục theo ô chọn, hiệu ứng đồ họa (màu, mắt cá, xoáy, pixel hóa, khảm, độ sáng, bóng ma), đi tới lớp trên / dưới, đi lên / xuống … lớp, số / tên trang phục, số / tên phông nền; ngừng mọi âm thanh, hiệu ứng cao độ / trái–phải, âm lượng; khi phông nền chuyển thành, khi độ ồn / đồng hồ >; dừng kịch bản khác; hỏi và đợi + câu trả lời (ô trả lời ở chân sân khấu), chế độ kéo, chạm màu, màu chạm màu, độ ồn, … của …, hiện tại, số ngày từ 2000, tên đăng nhập; phép toán đúng dạng Scratch (+ − * / riêng, > < =, và, hoặc, không, ký tự, độ dài, chứa, chia lấy dư, làm tròn, hàm toán học); **danh sách** (thêm, xóa, xóa tất cả, chèn, thay, phần tử, vị trí, độ dài, chứa, hiện / ẩn); **Khối của tôi**; Bút vẽ: đóng dấu, đổi / đặt màu – độ bão hòa – độ sáng – độ trong suốt của bút, đổi cỡ bút; **Âm nhạc**: chơi trống (18 loại), nghỉ, chơi nốt, đặt nhạc cụ (21 loại), đặt / đổi nhịp độ, nhịp độ.
- Khối cũ không có trong Scratch được ẩn khỏi bảng lệnh (vẫn chạy trong dự án cũ); bài tập Scratch hiện có vẫn đạt 3 sao, lời giải hiện bằng khối đúng dạng Scratch.

**Giao diện giống Scratch / VEXcode GO, khối chữ C bao bọc, nhân vật và robot mới (bản dùng thử 2.21.0-beta.2)** — phụ huynh phản ánh giao diện lập trình và nhân vật "trông như AI"
- **Khối chữ C bao bọc như Scratch:** thả khối lặp lại / mãi mãi / nếu… (miệng còn trống) vào giữa chồng lệnh thì các khối bên dưới chui vào trong miệng (bóng xem trước màu xám cũng hiện như vậy); thả lên đỉnh một chồng lệnh rời cũng bao trọn. Khối "mãi mãi" (không có chỗ nối dưới) nay chèn được vào giữa chồng lệnh. Không mất khối nào.
- **Khối lệnh như Scratch / VEXcode GO:** bảng màu chuẩn của Scratch 3 (Chuyển động xanh #4C97FF, Hiển thị tím, Âm thanh hồng, Sự kiện vàng, Điều khiển cam, Cảm biến xanh lơ, Phép toán xanh lá, Biến cam, Khối của tôi hồng, tiện ích xanh ngọc), phông Helvetica, khu soạn nền xám nhạt; bỏ các biểu tượng tự thêm trên khối (khi bắt đầu, chờ, lặp lại, mãi mãi); nhóm khối là chấm tròn màu trơn với tên nhỏ bên dưới như Scratch; khối "khi bấm vào ⚑" có lá cờ xanh.
- **Chữ trên khối Level 2 theo đúng Scratch tiếng Việt:** "di chuyển 10 bước", "đi tới điểm x: y:", "bật lại nếu chạm cạnh", "hướng về phía đối tượng", "đặt kiểu xoay", "liên tục", "đợi … giây", "lặp lại", "nếu … thì / nếu không thì", "khi nhận được", "phát tin", "đặt bút / nhấc bút"…
- **Nhân vật Scratch:** thư viện chỉ còn nhân vật do hoạ sĩ vẽ (Kenney, CC0) — thêm **29 con vật** (chó, thỏ, heo, gấu trúc, gấu, khỉ, voi, hươu cao cổ, ngựa vằn, ngựa, bò, trâu, dê, gà, vịt, cú, vẹt, cánh cụt, cá voi, cá sấu, hà mã, tê giác…) và **2 kiểu xe** (5 màu) từ "Animal Pack Redux" và "Racing Pack"; nhân vật mặc định là **Bạn trai**. Qung và hình tự vẽ ẩn khỏi thư viện (dự án cũ vẫn mở được). 12 bài Scratch đổi sang nhân vật mới (Qung → bạn Nam, cá, xe đua, chó con, đồng xu, ngôi sao) và vẫn đạt 3 sao.
- **Robot trên sân Level 1 (2D + 3D) kiểu VEX GO Code Base:** tấm nền nhựa xám có lỗ, thanh dầm và chốt màu, 2 bánh lớn + 2 động cơ, bi lăn trước, bộ não màu than có 4 cổng và nút tròn vòng đèn xanh, LED Bumper ở mũi phát màu đỏ / xanh lá theo lệnh, Eye Sensor, nam châm điện đỏ khi sân có đĩa / khối. Bỏ kiểu robot cũ (màn hình mắt, pin vàng, 4 động cơ, cờ, bút).

**Thư viện nhân vật giống "Chọn một Nhân vật" của Scratch, nhân vật toàn thân (bản dùng thử 2.21.0-beta.3)** — phản ánh "của mình có mỗi cái đầu"
- **Màn chọn nhân vật / phông nền toàn màn hình như Scratch:** thanh tím với nút **Trở về**, tiêu đề "Chọn một Nhân vật" / "Chọn một Phông nền", nút **Vẽ nhân vật mới** và **Tải ảnh lên** ở góc phải; ô **Tìm kiếm** (gõ không dấu cũng được, ví dụ "meo" ra Mèo, Cú mèo) và các nút lọc **Tất cả · Động vật · Con người · Tưởng tượng · Khiêu vũ · Âm nhạc · Thể thao · Đồ ăn · Thời trang · Ký tự**; thẻ trắng xếp lưới, tên dưới hình, sắp theo bảng chữ cái; rê chuột lên thẻ thì nhân vật đổi trang phục như Scratch. Phông nền lọc theo Tưởng tượng / Thể thao / Ngoài trời / Trong nhà / Vũ trụ / Dưới nước / Mẫu.
- **Bỏ các con vật chỉ có cái đầu** (29 hình đầu thú của bộ Animal Pack, bọ rùa bị cắt) — thay bằng **187 nhân vật toàn thân** vẽ phẳng kiểu hoạt hình từ bộ **Noto Emoji của Google** (giấy phép Apache 2.0, ghi công trong `public/sprites/noto/LICENSE-Noto-Emoji-Apache-2.0.txt`): 60+ con vật cả thân (chó, mèo, khủng long, bạch tuộc, cá heo, báo, cú…), người toàn thân (đi bộ, chạy, quỳ, ngồi thiền, leo núi, nhào lộn, ngồi xe lăn…), nhân vật tưởng tượng (tiên, người cá, thần đèn, ninja, siêu anh hùng, rồng…), vũ công, nhạc cụ, vận động viên (bơi, đạp xe, lướt sóng, trượt tuyết…), đồ ăn, quần áo, xe cộ, đồ vật. Nhiều nhân vật có 2 trang phục.
- **Nhóm Ký tự:** 36 nhân vật chữ cái A–Z và số 0–9 (từ bản beta.4 có tay chân, xem dưới).
- Bài Scratch dùng chó con nay dùng chó toàn thân mới, vẫn đạt 3 sao.

**Nhân vật có tay chân, chữ cái / chữ số thành nhân vật (bản dùng thử 2.21.0-beta.4)** — phản ánh "chân tay nhân vật đâu, nhân vật chữ số, chữ cái đâu"
- **12 bạn nhỏ mới có tay chân thật** (nhóm Con người): Nam, Hoa, Minh, Lan, Bảo, Mai, An, Vy, Khoa, Linh, Tuấn, Ngọc — tỉ lệ thiếu nhi như nhân vật người của Scratch, tô màu phẳng, viền cùng tông; tay có vai – khuỷu – bàn tay, chân có hông – gối – giày; nhiều màu da, kiểu tóc (ngắn, dựng, xoăn, đuôi ngựa, dài, tóc bob, búi, hai bím, đội mũ lưỡi trai), áo / quần / váy / đầm khác nhau. Mỗi bạn **9 trang phục**: đứng, **4 nhịp đi bộ** (tay vung, chân bước, người nhún), vẫy tay, nhảy, reo hò, suy nghĩ. Tự vẽ bằng SVG (`src/studio/peopleArt.js`), không sao chép nhân vật của Scratch.
- **Nhân vật mặc định là bạn Nam**; các bài Scratch dùng nhân vật người đổi sang bạn Nam, vẫn đạt 3 sao. Nhân vật người Kenney kiểu đầu to – thân lùn (gần như không thấy tay chân) được ẩn khỏi thư viện (dự án cũ vẫn mở được).
- **Chữ cái A–Z và chữ số 0–9 thành nhân vật** (nhóm Ký tự): mỗi ký tự có mắt, miệng, tay, chân và giày, 8 trang phục (đứng, 4 nhịp đi, vẫy tay, nhảy, reo hò).
- Nếu máy vẫn thấy thư viện cũ: tải lại trang (Ctrl + F5) để trình duyệt nhận bản mới.

**Giao diện khối: chọn màu khối lệnh và bật biểu tượng trên khối (bản dùng thử 2.21.0-beta.5)**
- Nút **"Giao diện khối"** (hình bảng màu) trên thanh tiêu đề khu lập trình — Level 1 cạnh nút VI / EN, Level 2 ở tab Kịch bản — mở bảng chọn:
  - **Màu khối lệnh**, mỗi lựa chọn có hình xem trước: **Chuẩn** (màu gốc của Scratch), **Nhạt** (màu dịu, chữ đậm), **Tương phản cao** (khối sáng, viền đậm, chữ đen — như chủ đề High Contrast của Scratch), **Dễ phân biệt màu** (cho bạn khó nhận biết đỏ – xanh lá; trùng với ô "Màu dễ phân biệt" trong hộp Tài khoản).
  - **Biểu tượng ở đầu khối**: mỗi khối có hình nhỏ theo nhóm và vạch ngăn như khối tiện ích của Scratch — Chuyển động mũi tên, Hiển thị con mắt, Âm thanh loa, Sự kiện lá cờ, Điều khiển vòng lặp, Cảm biến bàn tay, Phép toán máy tính, Biến hộp, Khối của tôi mảnh ghép, Bút vẽ cây bút, Âm nhạc nốt nhạc; Level 1: Truyền động rô-bốt, Nam châm, Hiển thị bóng đèn, Cảm biến mắt, Bảng in màn hình…
- Đổi là thấy ngay trên khu soạn và bảng lệnh, nhớ trên máy (cả sau khi tải lại trang), không làm thay đổi chương trình đã lưu.
- Trước đây khối Level 2 trông "tối màu" là do máy đang bật **Màu dễ phân biệt** — nay chọn lại **Chuẩn** hoặc **Nhạt** ngay trong bảng này.

**Thư viện phông nền giống Scratch (bản dùng thử 2.21.0-beta.6)** — phản ánh "phần phông nền cũng phải giống Scratch"
- Màn **"Chọn một Phông nền"** đủ 9 nhóm như Scratch: Tất cả · Tưởng tượng · **Âm nhạc** (mới) · Thể thao · Ngoài trời · Trong nhà · Vũ trụ · Dưới nước · Mẫu; phông xếp theo tên (phông em tải lên đứng đầu); ô tìm kiếm gõ không dấu.
- Từ 15 lên **56 phông nền**:
  - **16 cảnh vẽ phẳng ghép từ bộ "Background Elements Redux" của Kenney** (CC0, tải từ OpenGameArt, ghi công trong `public/backdrops/kenney/LICENSE-Kenney-CC0.txt`): Đồng cỏ, Rừng thông, Mùa thu, Kim tự tháp, Làng quê, Nông trại, Núi cao, Mùa đông, Hoàng hôn, Ốc đảo, Lâu đài xanh, Lâu đài đỏ, Lâu đài băng, Rừng Maya, Rừng ma, Làng đêm. Ghép bằng công cụ `tools/backdrop-import.mjs`, ảnh WebP 960 × 720 (tổng ≈ 210 KB, có trong bộ nhớ offline).
  - **25 cảnh tự vẽ** (SVG, `src/studio/sceneBackdrops.js`) cho các nhóm bộ Kenney không có: Âm nhạc (Sân khấu ca nhạc, Phòng âm nhạc, Bữa tiệc, Ánh đèn sân khấu, Sàn nhảy), Trong nhà (Phòng ngủ, Nhà bếp, Thư viện, Phòng khách), Thể thao (Sân bóng rổ, Bể bơi, Sân bóng chày, Sân chơi, Sân quần vợt), Vũ trụ (Mặt Trăng, Thiên hà, Tàu vũ trụ, Hành tinh lạ), Dưới nước (Rạn san hô, Biển sâu), Mẫu (Sọc cầu vồng, Chấm bi, Trái tim, Tia nắng, Ô vuông). Không sao chép phông nền của Scratch.
- Góc nhìn 3D của sân khấu dựng cảnh vật hợp với từng phông mới (rừng, sa mạc, tuyết, đêm, vũ trụ, dưới nước, trong nhà). Phông cũ vẫn còn (bài học và dự án cũ không đổi).

**Vẽ lại các phông nền cũ cùng phong cách (bản dùng thử 2.21.0-beta.7)**
- 13 phông cũ được vẽ lại cho đồng bộ với thư viện mới, **giữ nguyên mã và tên phông** nên bài học, dự án đã lưu và khối "đổi phông nền thành …" không phải sửa:
  - Ghép từ bộ Kenney (CC0, công cụ `tools/backdrop-import.mjs`): **Bầu trời**, **Công viên** (lối đi, hàng rào, cây), **Rừng cây**, **Bãi biển** (sóng biển, dừa, ô che nắng), **Sa mạc** (xương rồng, kim tự tháp xa), **Xứ tuyết** (người tuyết, thông phủ tuyết), **Lâu đài**, **Đêm trăng** (trăng tròn, nhà sáng đèn).
  - Vẽ lại bằng SVG: **Đáy biển** (tia nắng, rong biển, sao biển, vỏ sò), **Vũ trụ** (hành tinh có vành đai, Trái Đất, sao chổi), **Thành phố** (nhà cao tầng sáng đèn, đường phố, đèn đường), **Lớp học** (bảng, dây chữ cái, bàn học, kệ sách, cửa sổ), **Sân bóng** (khán đài nhiều tầng, đèn sân, khung thành có lưới).
- "Trắng" và "Lưới tọa độ" giữ nguyên (phông dùng để học tọa độ).

**Khung nhân vật, Trang phục, trình vẽ, Phần mở rộng như Scratch; bảng Lái robot như VEXcode GO (bản dùng thử 2.21.0-beta.8)**
- **Khung nhân vật như Scratch:** hai hàng "Nhân vật [tên] · ↔ x · ↕ y" và "Xuất hiện [hiện | ẩn] · Kích thước · Hướng di chuyển"; lưới thẻ nhân vật (thẻ đang chọn viền tím, tên trên nền tím, nút xóa tròn ở góc). Cột **Sân khấu** bên phải: hình phông nền và tên phông.
- **Nút tròn thêm như Scratch** (rê chuột để bung menu, có nhãn xanh ngọc): nhân vật — Tải lên · Bất ngờ (nhân vật ngẫu nhiên) · Vẽ · Chọn một Nhân vật; phông nền — Tải lên · Bất ngờ · **Vẽ phông nền mới** (trình vẽ 480 × 360) · Chọn một Phông nền.
- **Thẻ Trang phục như Scratch:** cột trái là danh sách trang phục (số, hình, tên, cỡ; nút xóa ở trang phục đang chọn) với nút tròn Tải lên · Bất ngờ · Vẽ · Chọn một Trang phục (lấy trang phục của nhân vật trong thư viện); bên phải là **trình vẽ luôn mở, vẽ tới đâu tự lưu tới đó** (không còn nút Lưu); ô tên trang phục đổi tên được.
- **Trình vẽ bố cục Scratch:** hoàn tác / làm lại; **Tô** và **Viền** chọn màu bằng thanh trượt Màu / Độ bão hòa / Độ sáng (có ô màu nhanh, "Không màu"); cỡ nét; **Sao chép, Dán, Xóa, Lật ngang, Lật dọc**; cột công cụ 2 cột (chọn, tâm xoay, bút, tẩy, đổ màu, chữ, đường thẳng, hình tròn, hình chữ nhật); khung vẽ ô caro, phóng to / thu nhỏ.
- **Phần mở rộng như Scratch:** nút tím "Thêm phần mở rộng" ở góc dưới bảng lệnh mở hộp **"Chọn Phần mở rộng"** (thẻ có hình minh họa tự vẽ, biểu tượng, mô tả, Yêu cầu / Cộng tác với). Dự án mới chỉ có khối lõi; thêm phần mở rộng thì nhóm khối hiện ở cuối bảng lệnh và dự án nhớ lại. Dự án cũ có khối Bút vẽ / Âm nhạc tự có sẵn phần mở rộng đó; bài học vẫn hiện đủ khối bài cần.
  - **Âm nhạc**, **Bút vẽ** (như trước).
  - **Văn bản thành Tiếng nói (mới):** "nói …" (đọc xong mới chạy tiếp), "đặt giọng thành …" (nữ trầm, nam cao, chút chít, khổng lồ, mèo con), "đặt ngôn ngữ thành …" (10 ngôn ngữ) — dùng giọng đọc có sẵn của trình duyệt.
  - **Cảm biến Video (mới):** camera hiện mờ sau nhân vật; "khi chuyển động video > …", "video [chuyển động / hướng] trên [nhân vật / sân khấu]", "đặt video [tắt / bật / bật lật ngang]", "đặt độ trong suốt video thành …".
  - **Makey Makey (mới):** "khi bấm phím …", "khi bấm ← ↑ → … theo thứ tự", "phím … được bấm?".
  - Chưa làm: Cảm biến khuôn mặt, Dịch, micro:bit (cần dịch vụ Internet của hãng khác hoặc thiết bị Bluetooth).
- **Level 1 – bảng "Lái robot" như thẻ Drive của VEXcode GO** (nút "Lái robot" trên thanh khu lập trình): bảng số đo trực tiếp Bộ não (pin, gia tốc X/Y/Z), Truyền động (tốc độ, hướng, góc quay), LED Bumper (đang bị nhấn?), Mắt cảm biến (thấy vật, thấy đỏ / xanh dương / xanh lá, độ sáng, sắc độ); **4 chế độ lái** (hai cần Tank, một cần trái, một cần phải, tách hai cần) với **hai cần điều khiển** kéo bằng chuột / chạm (hoặc phím mũi tên); mũi tên **Cổng 2** (LED Bumper xanh lá / đỏ, hoặc Động cơ) và **Cổng 3** (Nam châm điện hút / thả, hoặc Động cơ); đồng hồ Bắt đầu / Dừng / Đặt lại. Robot trên sân chạy theo cần điều khiển, không cần viết chương trình.
- Bảng xếp hạng: nút "Cả trung tâm" đổi thành **"Tất cả các bạn"**.

**Bấm khối là chạy, thanh menu kiểu Scratch, vẽ lại các bạn nhỏ (bản dùng thử 2.21.0-beta.9)**
- **Bấm vào khối là chạy ngay** (như Scratch / VEXcode GO), không cần khối bắt đầu: bấm một khối hoặc một chồng khối — trên khu soạn hay ngay trong bảng lệnh — thì nhân vật (Level 2) / robot (Level 1) làm luôn từ chỗ đang đứng; bấm lại khi đang chạy thì dừng. Bấm khối báo giá trị (x, kích thước, độ sáng…) thì Level 2 hiện **bong bóng kết quả** cạnh khối, Level 1 in giá trị ra Bảng thông báo. Level 2 không còn gạch chéo / làm mờ khối rời (giống Scratch).
- **Thanh menu tím kiểu Scratch** ở sân khấu Level 2: **Cài đặt** (ngôn ngữ, giao diện sáng / tối, âm thanh), **Tập tin** (mở dự án của em, **Lưu ngay**, làm lại bài từ đầu), **Chỉnh sửa** (hoàn tác, làm lại, sắp xếp lại các khối, **chế độ Tăng tốc**), ô tên dự án, trạng thái "Đã lưu", nút Dự án của em.
- **Trên sân khấu như Scratch:** nút **Chạy hình tam giác xanh** (thay lá cờ — khối "khi bấm vào ▶" cũng đổi theo) và nút **Dừng bát giác đỏ**; nút **sân khấu nhỏ / bình thường** và **toàn màn hình**.
- **Khung thông tin nhân vật gọn như Scratch:** nhãn một dòng, ô nhập nhỏ, hai hàng thẳng.
- **Hình đại diện là 20 huy hiệu tròn** (thay bộ mặt nạ cũ): viền trắng như nhãn dán, vòng màu đậm, nền tối, biểu tượng phát sáng — mỗi nhân vật một huy hiệu: xoáy gió (Phong), ngọn lửa (Hỏa), bông tuyết (Băng), tia sét đôi (Lôi), quạt chín đuôi (Hồ Ly), dấu chân mèo (Miêu), mắt rồng (Long), đôi mắt trong bóng tối (Ảnh), trăng khuyết (Nguyệt), mặt trời (Kim), chiếc lá (Mộc), bánh răng (Cơ Giáp) và 8 huy hiệu mới: đai ốc (Thép), bình thuốc (Độc Dược), mây giông (Sấm Sét), ngọn sóng (Hải Vệ), đèn lồng lửa ma (Cốt Ảnh), lông vũ lửa (Phượng), sao chổi (Sao Băng), ngọn núi nứt (Thạch Nhân). Ai đã chọn hình cũ thì tự chuyển sang huy hiệu của đúng nhân vật đó. Tự thiết kế (src/art/badges.js) — không dùng logo siêu anh hùng / phim có bản quyền.
- **Biểu tượng đính kèm ở góc hình đại diện:** chính biểu tượng của huy hiệu đang chọn đứng riêng (vd chọn huy hiệu ngọn lửa thì góc hình có một ngọn lửa), cắt viền trắng như nhãn dán — hiện ở hộp Tài khoản, hình lớn ở trang chủ và hình nhỏ trên thanh trên cùng. **Hiệu ứng theo đúng chủ đề:** Sấm Sét đánh tia sét xuống, Lôi lóe sét, Phong có gió thổi qua, Hỏa lửa bập bùng và tàn lửa bay lên, Băng xoay và tuyết rơi, Mộc lá đung đưa và rơi, Cơ Giáp bánh răng quay, Thép vặn đai ốc và lóe ánh kim, Hải Vệ sóng cuộn bọt bắn, Độc Dược sủi bong bóng, Long chớp mắt, Ảnh mắt rực và khói, Nguyệt sao lấp lánh, Kim tia nắng xoay, Hồ Ly đuôi phe phẩy, Miêu in dấu chân, Cốt Ảnh lửa ma, Phượng lông vũ bay, Sao Băng vụt qua, Thạch Nhân dung nham sáng và đá lăn (tắt khi máy bật giảm chuyển động).
- Trang Giáo viên / Quản trị: đổi hình đại diện thì dòng của mình trong danh sách đổi ngay, không cần tải lại trang.
- **Huy hiệu tròn cũng chuyển động theo chủ đề, mạnh và sống động** (ở mọi chỗ hiện hình đại diện, cả lưới chọn): cùng hiệu ứng như biểu tượng góc với biên độ lớn, nhịp nhanh, gấp đôi hạt (gió, tàn lửa, tuyết, bong bóng, bọt sóng, khói, lửa ma, sao, đá), sấm sét đánh hai tia; mọi biểu tượng phát sáng phập phồng theo màu riêng, vệt sáng chạy quanh viền và quầng sáng phía sau.
- **Đổi tên dự án Docker trên VPS thành `laptrinhvui`** (dòng name: trong docker-compose.yml). Lần triển khai đầu với tên mới, deploy/vps/migrate-project.sh tự **sao lưu CSDL**, dừng bản cũ (không xóa volume), **sao chép** các volume robonhi_* (MySQL, thư mục ứng dụng, chứng chỉ https) sang laptrinhvui_* và **đối chiếu** số tệp + dung lượng; sai lệch thì hoàn tác và bật lại bản cũ. Volume cũ robonhi_* được giữ nguyên làm dự phòng (không bao giờ tự xóa). deploy.sh kiểm tra dữ liệu MySQL nằm trên volume <tên dự án>_mysqldata.
- **12 bạn nhỏ vẽ lại theo phong cách Scratch** (phản ánh "AI quá"): dáng nghiêng 3/4 nhìn sang phải, tay chân thon dần (không còn kiểu que), bàn tay hình găng, ống tay áo / ống quần phồng, chi phía sau tối hơn, viền đậm cùng tông, tóc có khối và vệt bóng, mắt to, bạn gái có lông mi; dáng nhảy co chân tự nhiên.

**Hộp đen sau mỗi lần chạy, vệt đường đi, bóng ma (bản dùng thử 2.21.0-beta.10)**
- **Hộp đen (Level 1):** sau mỗi lần bấm Chạy, Bảng thông báo có thẻ **"Hộp đen"**: thời gian, số lệnh, quãng đường (cm), tổng góc quay, số lần va chạm; bấm mở ra xem **Vì sao dừng** (chạy hết lệnh / đạt yêu cầu bài nên dừng sớm / hết giờ bài / có lỗi / em bấm Dừng / robot bị kẹt vào vật cản), số lần mất vạch, và **chuỗi giá trị của từng biến** (vd `dem`: 1 → 2 → 3, 3 lần). Bấm thử một khối thì không ghi hộp đen.
- **Nút "Vệt & bóng ma"** (biểu tượng con ma, cột nút bên phải sân):
  - **Vệt lần chạy trước** (bật sẵn): đường robot vừa đi, màu xám mờ — so với lần chạy mới để thấy mình sửa đúng chưa.
  - **Đường đúng** (bài học): đường đi của lời giải mẫu, nét đứt xanh lá. Chỉ mở sau khi em **đã làm thử bài (sai) một lần** hoặc đã đạt bài; thầy cô luôn xem được.
  - **Bóng ma lần trước / lần tốt nhất của em:** robot mờ chạy **cùng nhịp** với robot thật khi bấm Chạy — đua với chính mình. Lần tốt nhất = đạt bài, nhiều sao hơn, rồi nhanh hơn; nhớ trên máy theo từng bài và từng sân thử.
  - **Bóng ma các bạn cùng lớp:** lần tốt nhất của tối đa 6 bạn **cùng lớp** (nhãn tên + thời gian). Máy chủ chỉ trả về bạn cùng lớp; tài khoản bị khóa không hiện.
- **Máy chủ lưu mỗi lần chạy bài được chấm** (bảng mới `lesson_runs`, migration 0004 chỉ thêm bảng): đường đi đã thu gọn, thời gian, số lệnh, va chạm, kết quả, code đã chạy, nhật ký hộp đen. Có mã chống ghi trùng khi gửi lại, hàng đợi trên máy (mất mạng thì gửi sau), mỗi em tối đa 150 lần / bài, kiểm tra dữ liệu và phân quyền ở máy chủ; thầy cô chạy thử không bị ghi. Dữ liệu này dùng tiếp cho phần "thầy cô xem lại quá trình giải bài" và "gom các bài sai giống nhau".
- **Huy hiệu góc phát sáng không còn khung vuông:** quầng sáng trước đây dùng bóng đổ của CSS nên bị cắt thành ô vuông (rõ nhất ở mắt đỏ của huy hiệu Bóng tối, dung nham của Đá). Giờ quầng sáng được vẽ bằng SVG, ôm theo đúng hình biểu tượng, sáng lên rồi dịu xuống mềm mại.

**Debug Rush – phá giải "code bị nguyền", Sổ tay khối lệnh, input() hiện câu trả lời ngay sau câu hỏi (bản dùng thử 2.21.0-beta.11)**
- **Debug Rush (Level 1, nút mới ở trang chủ):** chọn một bài em đã qua → lời giải đúng của bài bị **yểm 1–3 lời nguyền** — đổi một con số, đổi lựa chọn (tiến ↔ lùi, phải ↔ trái, < ↔ >, màu…), mất một khối, hai khối đổi chỗ. Em sửa cho robot **đạt bài** trong thời gian giới hạn (90 giây + 45 giây mỗi lời nguyền, tối đa 5 phút):
  - Đồng hồ đếm ngược trên sân (đỏ nhấp nháy khi còn 20 giây); nút **Gợi ý** tô sáng khối bị nguyền và nói kiểu lỗi (cộng 20 giây); nút ✕ để thoát.
  - Thắng: hộp chúc mừng ghi thời gian, kỷ lục của bài, **danh sách lời nguyền em đã phá** (vd "đi tiến 130 cm": số 130 bị đổi thành 65); "Chơi lại" cho lời nguyền khác. Hết giờ vẫn sửa tiếp được để luyện tập nhưng không nhận huy hiệu.
  - **Bài làm thật của em được giữ nguyên** (code bị nguyền không ghi đè, không tính lượt làm bài); không hiện vệt / đường đúng / bóng ma trong lúc chơi (sẽ lộ đáp án).
  - 3 huy hiệu mới: **Phá giải lời nguyền** (thắng lần đầu), **Thợ săn lỗi** (thắng ở 5 bài), **Tia chớp gỡ lỗi** (thắng trong 60 giây).
  - Mỗi bài có sẵn 3 bản bị nguyền, **đã được bộ chấm kiểm tra là thật sự chưa đạt** (tạo bằng `node tools/build-curses.mjs`, chạy lại khi sửa lời giải mẫu — kiểm thử báo nếu dữ liệu đã cũ). Bài thầy cô tự soạn: tạo lúc chơi, chấm từng phần nhỏ nên trang không bị đứng.
- **Sổ tay khối lệnh (nút mới ở trang chủ Level 1):** mỗi loại khối em **đã dùng trong bài làm của mình** thành một thẻ ghi nhớ. Mặt trước là chính khối đó (vẽ như trên khu lập trình, có số em đã đặt) + câu hỏi "Khối này làm gì?"; bấm để lật: khối làm gì, em dùng lần đầu ở bài nào, đã dùng bao nhiêu lần. **Nhớ rồi** → thẻ lên hộp (ôn lại sau 1, 2, 4, 8, 16 ngày); **Chưa nhớ** → ôn lại sau 10 phút. Thẻ cần ôn được xếp lên trước.
- Kết quả Debug Rush và trạng thái thẻ nằm trong tiến độ của em, đồng bộ lên máy chủ như sao; gộp hai máy giữ lần nhanh nhất / số lần thắng lớn nhất / lần ôn sau cùng.
- **Sửa: `input()` hiện 2 lần số em gõ** (vd `a = int(input("Nhap a"))` rồi `print(a)` ra hai dòng 23): câu trả lời em gõ giờ hiện **ngay sau câu hỏi, cùng dòng, tô màu riêng** ("Nhap a **23**"); khung kết quả chỉ còn đúng một dòng 23 do `print` in ra. Áp dụng cho Level 3 (Python thuần) và Level 1.

**Khối ↔ Python hai chiều ở Level 1 (bản dùng thử 2.21.0-beta.12)**
- **Nút "Python" trên khu lập trình Level 1** (bài học và sân tự do) mở khung Python bên cạnh khối — cầu nối sang Level 3:
  - **Kéo / sửa khối → Python đổi theo** ngay.
  - **Sửa Python → khối đổi theo**: ngừng gõ khoảng 0,7 giây là khu khối được dựng lại đúng như Python (giữ tên biến có dấu cách, vd "số bước" ↔ `số_bước`, giữ khối của em, danh sách, biến đúng / sai). Đang gõ thì Python của em không bị ghi đè; rời ô soạn thì Python được viết lại cho gọn.
  - **Chỗ chưa đổi được sang khối** (sai cú pháp, robot không có lệnh đó, lựa chọn không có trong khối, thiếu / thừa giá trị, dùng biến đếm của "lặp lại", phép tính chưa có khối…) → báo **đúng dòng + lý do** dễ hiểu, nút "Tới dòng …", **khối giữ nguyên**. Sửa khối khi Python đang lỗi thì khối là bản chính, Python được viết lại từ khối.
  - Bài học chỉ cho dùng một số khối: Python dùng khối chưa được phép thì báo tên khối, không nạp.
  - Dòng đang chạy / dòng lỗi được tô ngay trong khung Python.
- **Bộ chuyển Python → khối** (src/lang/pyToBlocks.js) dùng chính bộ phân tích Python của ứng dụng; nhận mọi khối VEXcode GO của Level 1 (truyền động, nam châm, hiển thị, cảm biến, bảng in, sự kiện, điều khiển, toán tử, biến, danh sách 1 – 2 chiều, khối của tôi có tham số / trả về, chú thích, "và không chờ", "rồi xuống dòng"). Kiểm thử "khứ hồi": **mọi khối trong bảng lệnh, mọi lời giải mẫu và code khởi đầu** đổi khối → Python → khối → Python ra đúng từng ký tự.

**Sân bẫy – vật lý thật hơn ở Level 1 (bản dùng thử 2.21.0-beta.13)**
- **Nút "Sân bẫy"** (biểu tượng tam giác cảnh báo, cột nút bên phải sân) bật từng bẫy, chọn **mức Nhẹ / Vừa / Mạnh**; bẫy đang bật hiện ở nhãn cam góc dưới sân:
  - **Cảm biến nhiễu:** khoảng cách, độ sáng, sắc độ mà chương trình đọc được lệch ngẫu nhiên một chút mỗi lần đo (lệch nhiều hơn khi vật ở xa) — trung bình vẫn đúng.
  - **Sàn trơn:** bánh xe trượt — robot đi **ngắn hơn lệnh**, rẽ **lệch**, hơi chệch hướng khi đi. Bộ đếm vòng bánh vẫn tính đủ quãng (như robot thật) còn **con quay đo đúng hướng thật**, nên "rẽ tới hướng …" sửa được sai lệch.
  - **Pin yếu:** động cơ chậm hẳn (đi, rẽ, dò line); chương trình dựa vào thời gian sẽ sai; bảng **Lái robot báo pin thấp** (vd 15%).
  - **Va chạm làm rơi đồ:** đâm vào tường / vật cản thì vật nam châm đang hút rơi xuống.
- Mỗi lần bấm Chạy, bẫy ngẫu nhiên khác nhau một chút; các sân thử phụ của bài được chấm **cùng bẫy** với lần chạy đó. Tắt bẫy thì mô phỏng chính xác như cũ.
- Hộp đen ghi bẫy đang bật và số lần rơi đồ; lần chạy gửi lên máy chủ cũng ghi bẫy (để thầy cô xem).

**Chạy trên robot VEX IQ thật – xuất sang Python VEX IQ thế hệ 2 (bản dùng thử 2.21.0-beta.14)**
- Trung tâm dùng **VEX IQ thế hệ 2** trên laptop Windows. Nút **"VEX IQ"** trên khu lập trình Level 1 mở hộp **"Chạy trên robot VEX IQ thật"**: chương trình khối của em được chuyển sang **Python của VEX IQ** (theo tài liệu api.vex.com/iq2), kèm 4 bước: chọn cổng → **Sao chép code** / **Tải file .py** → mở VEXcode IQ (Python, dự án mới, dán vào) → cắm USB, Download, Run.
- Code tự khai báo thiết bị: `Brain()`, con quay trong bộ não `Inertial()`, hai động cơ + `SmartDrive(…, brain_inertial, 200)`, và chỉ những cảm biến chương trình dùng. **Chọn cổng** cho động cơ trái / phải, cảm biến Optical, cảm biến khoảng cách, Touch LED, nút chạm, động cơ tay gắp (máy nhớ cho lần sau); hai thiết bị trùng cổng thì cảnh báo.
- Cách chuyển: đi / rẽ / tốc độ / dừng / giới hạn thời gian / hướng → `drivetrain.…` (cm đổi sang **MM**, "và không chờ" → `wait=False`); Eye Sensor của VEX GO → **cảm biến Optical** (độ sáng, sắc độ, màu `Color.RED…`, thấy vật gần); LED Bumper → **Touch LED** (màu) + **Bumper** (bị nhấn); con quay, đồng hồ, Bảng in → `brain_inertial`, `brain.timer`, màn hình bộ não; khối của bộ cũ (đi tiến, rẽ phải…) cũng được chuyển.
- Lệnh **không có trên VEX IQ** (nam châm → đổi thành động cơ tay gắp, hỏi – đáp, chỉnh tầm mắt, khi đồng hồ >, bút vẽ…) được **ghi chú ⚠ ngay tại dòng đó** và liệt kê trong hộp thoại để thầy cô sửa tay.
- **Lưu ý:** chưa thử trên robot thật — cổng mặc định (trái 1, phải 6 đảo chiều, Optical 3, Touch LED 2, Bumper 8, tay gắp 4, khoảng cách 7) cần chỉnh theo robot của trung tâm. Chạy trực tiếp từ trình duyệt qua cáp USB chưa làm: VEX chưa công bố cách cho chương trình trên bộ não IQ nhận lệnh từ máy tính.

**Xưởng lắp ráp robot ảo – linh kiện cơ khí kiểu VEX IQ, lắp ở cả 3D và bản vẽ 2D (bản dùng thử 2.21.0-beta.15)**
- **Nút "Lắp robot" ở trang chủ Level 1** mở **Xưởng lắp ráp robot**: lắp "Robot Cố Learn IQ" bằng **linh kiện cơ khí trên lưới lỗ 12,7 mm** như bộ VEX IQ thật — thanh dầm 1×15 / 1×11 (có lỗ), chốt nối, tấm đế 11×15, cột chống, tấm đỡ 6×8, động cơ, trục, bánh xe nhỏ 160 mm / vừa 200 mm / lớn 250 mm, bánh đuôi, bộ não, cảm biến Optical, nút chạm, Touch LED, tay gắp (hình vẽ linh kiện và thiết kế robot là của Cố Learn).
- **21 bước theo hướng dẫn** như sách lắp: mỗi bước hiện **hình mờ màu cam nhấp nháy** đúng chỗ cần lắp (bước có nhiều chi tiết giống nhau — 4 chốt, 2 bánh, 4 cột chống — lắp cùng lúc). Chọn linh kiện ở khay (linh kiện cần dùng được tô vàng) rồi **bấm vào hình mờ** — hoặc **kéo thả** vào hình mờ.
- **Hai góc nhìn, lắp được ở cả hai:** **3D** (kéo để xoay, cuộn để phóng to) và **Bản vẽ 2D** nhìn từ trên xuống (thấy rõ lỗ, chi tiết theo từng lớp).
- **Nối dây:** chọn thiết bị (động cơ trái / phải, Optical, Touch LED, nút chạm, tay gắp) rồi chọn **cổng 1–12 trên sơ đồ bộ não**; dây màu hiện ở cả 3D và 2D.
- Lắp sai thì báo dễ hiểu ("Bước này cần Thanh dầm 1×11", "Cổng 1 đã có dây rồi"…) và bàn lắp rung nhẹ; có thanh tiến độ, nút "Lắp lại từ đầu".
- **Robot lắp xong được dùng luôn:** "Chạy thử trên sân" mở sân tự do với robot của em — **bánh lớn đi nhanh hơn, bánh nhỏ chậm hơn** (quãng đường vẫn đúng; bài học vẫn dùng robot chuẩn để chấm công bằng); nút **"VEX IQ"** dùng **cỡ bánh** em lắp (`SmartDrive(…, 250)`).
- Robot lắp ráp lưu trong tiến độ của em, đồng bộ lên máy chủ; lắp trên hai máy thì giữ bản sửa sau cùng.

**Danh hiệu cạnh tên (bản dùng thử 2.21.0-beta.16)**
- Đạt huy hiệu thành tích thì ngay **dưới tên "Chào …!" ở trang chủ** hiện **danh hiệu dạng dải băng phát sáng** (viền vàng, chữ phát sáng, vệt sáng lướt qua, màu theo huy hiệu) kèm **hàng huy hiệu nhỏ phát sáng** em đã đạt (hiện 10 cái, bấm nút **"+N"** để xem hết, bấm lại để thu gọn).
- Mặc định đeo **huy hiệu mới đạt gần nhất**; bấm một huy hiệu nhỏ — hoặc một huy hiệu đã đạt trong lưới "Huy hiệu" — để **đổi danh hiệu đang đeo** (lưới đánh dấu "Đang đeo"). **Mỗi level nhớ danh hiệu riêng** (tài khoản thầy cô chuyển Level 1 / 2 / 3 không bị đổi danh hiệu của level kia). Lựa chọn lưu trong tiến độ, đồng bộ lên máy chủ; chỉ đeo được huy hiệu đã đạt.
- **Bình luận trong mỗi bài tập** (cả 3 môn — Robotics, Scratch, Python): **nằm ở cuối trang** như dưới video YouTube — phần học (khu lập trình + sân) vẫn vừa đúng một màn hình, **cuộn xuống** là tới khu bình luận rộng; nút **"Bình luận ↓"** trên thẻ bài trượt xuống ngay. Ô viết bình luận luôn sẵn, bên dưới là bình luận mới nhất (5 bình luận, "Xem thêm"); chữ đang gõ dở không mất khi chạy chương trình; mỗi bạn bình luận bằng tài khoản của mình; cạnh tên hiện **hình đại diện, danh hiệu đang đeo và đầy đủ huy hiệu** của bạn đó ở level của bài, nhãn "Giáo viên / Quản trị viên" cho thầy cô, thời gian ("5 phút trước"). Tối đa 500 ký tự (đếm ký tự), **Ctrl+Enter** để gửi; mỗi bạn 1 bình luận / 15 giây, tối đa 40 bình luận / ngày. Em xoá được bình luận của mình; thầy cô **ẩn** được mọi bình luận (ghi nhật ký) và vẫn xem được bình luận đã ẩn. Nội dung hiện dạng chữ thuần (không chèn mã). Máy chủ: bảng mới `lesson_comments` (migration 0005, chỉ thêm bảng), phân quyền kiểm tra ở máy chủ, không xoá hẳn.

**Thầy cô xem quá trình giải bài + gom lỗi giống nhau (bản dùng thử 2.21.0-beta.17)**
- **Thẻ "Quá trình giải"** trong Bảng quản lý (giáo viên: lớp mình phụ trách; quản trị: mọi lớp): chọn **bài Level 1** và **lớp** →
  - **Tổng quan:** bao nhiêu em đã thử, đã đạt, trung bình mấy lần chạy / em, trung bình đạt ở lần thứ mấy.
  - **Lỗi thường gặp:** các lần chạy **chưa đạt được gom theo yêu cầu chưa đạt** (ghi bằng chữ dễ hiểu, vd "Dừng cách vật cản phía trước 1–20 cm") và có / không **đâm tường** — nhóm nhiều em nhất lên trước, kèm tên các em; nút **"Xem ví dụ"** mở ngay một lần chạy của nhóm đó.
  - **Từng học sinh:** số lần chạy, **đạt ở lần thứ mấy**, sao tốt nhất, số lần sai, lần chạy cuối.
- **Xem lại từng em:** dòng thời gian các lần chạy (xanh = đạt, đỏ = chưa; mũi tên ← → để chuyển); mỗi lần: **robot chạy lại đúng đường đi** trên sân của bài (nút Phát lại, thanh tua), vì sao chưa đạt, thời gian, số lệnh, va chạm, vì sao dừng, bẫy đang bật, biến đã đổi, và **code của lần đó — tô xanh / đỏ những dòng khác so với lần trước** để thấy em đã sửa gì.
- Dữ liệu là các lần chạy bài được chấm mà máy học sinh đã gửi lên từ bản 2.21.0-beta.10 (bảng `lesson_runs`); máy chủ kiểm tra quyền (học sinh không xem được, giáo viên chỉ lớp mình).

### Có thể làm thêm sau này
- Thêm loại sân / bài học theo giáo trình của trung tâm, mã QR trên thẻ đăng nhập, công cụ chuyển dữ liệu giữa máy chủ tại chỗ và máy chủ đám mây.

**Xưởng VEX IQ tự do, đợt 5: đủ linh kiện, xích và bánh xích, mẫu xe bánh xích, chạy nhẹ trên máy yếu (bản dùng thử 2.21.0-beta.31)**
- **97 loại linh kiện** (trước 44), tự dựng theo kích thước thật trên lưới lỗ 12,7 mm — không dùng file CAD hay logo của VEX:
  - thanh dầm 1×1 đến 1×20 và 2×2 đến 2×20; 16 cỡ tấm; ke góc 2×2 đến 2×8; khối nối góc, khối nối chữ T, khớp nối trục, bàn xoay;
  - chốt dài 1–3; cột chống 1–6 và 8; trục 1–12; vòng chặn trục, vòng chặn cao su, vòng đệm;
  - bánh răng 12, 24, 36, 48, 60, 72 răng; **nhông xích** 8, 16, 24, 32, 40 răng;
  - bánh xe 5 cỡ, **bánh đa hướng** 2 cỡ, bi lăn; **cảm biến con quay**.
  - Thư viện có thêm nhóm "Nhông xích" và "Khối nối".
- **Xích và bánh xích:** trong cột Kiểm tra robot, mục **"Xích & bánh xích"** chọn hai nhông để nối (hai nhông phải song song, cùng mặt phẳng, không chạm nhau), chọn loại **xích** hoặc **bánh xích**.
  - Xích truyền chuyển động **cùng chiều**, theo tỉ số răng (nhông 8 → nhông 24 chạy chậm 3 lần).
  - **Vòng bánh xích chạm đất kéo robot đi** như bánh xe; mỗi vòng nhông đi được số răng × 6,35 mm.
  - Hai nhông xa nhau quá hoặc lệch mặt phẳng thì có cảnh báo; mỗi nhông một vòng xích.
  - Xích và bánh xích vẽ 3D ở bàn lắp và trên sân; hình 2D trên sân có dải bánh xích.
- **Mẫu "Xe bánh xích"** trong ô Mẫu sẵn và trong Lắp theo hướng dẫn: nhông 24 trên trục ra động cơ, nhông dẫn hướng trên giá phía trước, 2 vòng bánh xích.
- **Máy yếu:** robot trên sân gộp hình theo màu (robot chuẩn từ 36 xuống 6 khối vẽ); bàn lắp 300 chi tiết chỉ 14 lệnh vẽ.
- **Màn đăng nhập** hiện robot mẫu "Xe có tay nâng" kiểu VEX IQ tự xoay (thay robot cũ).
- Bỏ hẳn mã của phần hướng dẫn 21 bước cũ và hình robot kiểu VEX GO cũ (đã không còn hiện từ bản beta.30); tiến độ cũ vẫn giữ trong dữ liệu.

**Xưởng VEX IQ tự do, đợt 4: mẫu robot dựng sẵn, Lắp theo hướng dẫn mới, robot chuẩn kiểu VEX IQ (bản dùng thử 2.21.0-beta.30)**
- **3 mẫu robot dựng sẵn** bằng đúng linh kiện của xưởng, nối chốt chắc, cắm dây sẵn, "Kiểm tra robot" báo **Robot sẵn sàng!**:
  - **Robot chuẩn:** tấm 6×12, bộ não, 2 động cơ + 2 bánh 200 mm (cổng 1 / 6), cảm biến màu dưới mũi (cổng 3), Touch LED (cổng 2), nút đệm (cổng 8).
  - **Khung xe 2 bánh:** tấm, bộ não, 2 động cơ + 2 bánh — khung gọn để em tự lắp thêm.
  - **Xe có tay nâng:** khung xe + động cơ thứ ba (cổng 4) quay một thanh dầm làm tay nâng — dùng được khối tay kẹp.
- **Ô "Mẫu sẵn"** trên thanh Lắp tự do: chọn một mẫu là có ngay robot mới (đủ chi tiết, đủ dây) để sửa tiếp. Đủ 5 robot thì ô này tắt.
- **Lắp theo hướng dẫn mới:** chọn mẫu, mỗi bước hiện **hình mờ 3D** của chi tiết (kèm chốt / trục của bước đó) đúng chỗ cần gắn, bấm **"Gắn bước này"**. Có danh sách bước, nút lùi bước, làm lại từ đầu; tải lại trang vẫn nhớ đang ở bước nào. Xong thì **lưu thành robot của em** rồi **Chạy thử** trên sân, hoặc **mở trong Lắp tự do** để sửa tiếp. (Phần hướng dẫn 21 bước cũ được thay bằng phần này.)
- **Robot chuẩn trong bài học vẽ lại kiểu VEX IQ** — chính là mẫu "Robot chuẩn" của xưởng: nhìn từ trên xuống ở 2D (màn hình bộ não hiện chữ / hình, Touch LED sáng theo lệnh, nam châm đỏ ở mũi khi sân có đĩa / khối), mô hình từng chi tiết ở 3D (bánh quay theo quãng đường, màn hình bộ não, Touch LED phát sáng). Kích thước, tốc độ và cách chấm điểm giữ nguyên nên 108 bài vẫn chấm như cũ.
- **Robot em lắp hiện đúng từng chi tiết trong 3D** khi Chạy thử (trước là các khối hộp), bánh xe quay theo đúng cỡ bánh.

**Xưởng VEX IQ tự do, đợt 3: đem robot em lắp ra sân chạy thử (bản dùng thử 2.21.0-beta.29)**
- **Nút "Chạy thử"** trên thanh Lắp tự do: mở sân **Dự án** với chính robot em vừa lắp. Đầu sân có thêm ô **chọn robot** ("Robot chuẩn" hoặc tên các robot trong xưởng); app nhớ lựa chọn.
- **Robot chạy theo cấu tạo thật:**
  - **Tốc độ mỗi bên** lấy từ động cơ đã cắm dây, cỡ bánh và tỉ số bánh răng (robot chuẩn = 40 cm/s). Bánh to chạy nhanh, bánh răng 12 → 36 chạy chậm 3 lần.
  - **Hai bên lệch tốc độ thì đi cong**; chỉ một bên có động cơ thì **quay vòng tại chỗ**; chưa cắm động cơ nào thì robot đứng yên và chương trình dừng ngay (không treo).
  - **Cảm biến màu đọc màu ở đúng chỗ em gắn** trên robot.
  - Robot thiếu thiết bị mà chạy khối của thiết bị đó (Eye Sensor, Bumper, LED Bumper, tay kẹp) thì báo dễ hiểu: "Robot của em chưa có cảm biến màu (hoặc chưa cắm dây)", kèm gợi ý vào Xưởng hoặc chọn Robot chuẩn.
- **Hình robot trên sân đổi theo robot em lắp**, cả 2D (nhìn từ trên xuống, màu từng chi tiết, màn hình bộ não hiện chữ / hình) và 3D (khối hộp / bánh tròn, Touch LED sáng theo lệnh).
- **Nút "VEX IQ"** với robot em lắp: **cổng lấy theo dây đã cắm** trong Xưởng (động cơ trái / phải, cảm biến, tay kẹp) và **quãng đường mỗi vòng động cơ** tính cả bánh răng, để chương trình chạy đúng trên robot thật.
- **Bài học luôn dùng Robot chuẩn** (để chấm công bằng) và ẩn ô chọn robot; robot em chọn bị xoá thì sân tự quay về Robot chuẩn kèm lời nhắc. Nút "Chạy thử" của phần Lắp theo hướng dẫn vẫn dùng robot chuẩn với cỡ bánh em chọn như trước.

**Xưởng VEX IQ tự do, đợt 2: Kiểm tra robot + nối dây; Vượt ải dễ hơn (bản dùng thử 2.21.0-beta.28)**
- **Cột "Kiểm tra robot"** bên phải bàn lắp (màn hẹp thì xuống dưới): app tự đọc cấu tạo robot em lắp và cập nhật ngay mỗi lần gắn / xoá chi tiết.
  - **Thân robot:** số chi tiết đã nối chắc vào bộ não; **tốc độ tối đa** bên trái / bên phải (cm/s).
  - **Từng động cơ:** đứng **bên trái / phải**, bánh bao nhiêu mm, **tỉ số truyền** (qua trục và bánh răng ăn khớp, ví dụ bánh răng 12 → 36 răng là 1 : 3, chạy chậm 3 lần), tốc độ. Động cơ không kéo bánh nào chạm đất thì ghi "không nối bánh — dùng làm tay kẹp".
  - **Từng cảm biến:** cảm biến màu, cảm biến khoảng cách, nút đệm, Touch LED.
  - **Khối lệnh dùng được:** Lái, Eye Sensor, Bumper, LED Bumper, Tay kẹp — có / chưa có (chỉ tính thiết bị đã cắm dây).
  - **Cần sửa:** chi tiết chưa cắm chốt, chi tiết nằm rời, chưa có bộ não, động cơ / cảm biến chưa cắm dây, chỉ một bên có động cơ (robot sẽ quay vòng), hai bên lệch tốc độ (robot sẽ đi cong), bánh không chạm đất, bánh xe đặt sát động cơ mà chưa có trục. Ổn hết thì hiện "Robot sẵn sàng!".
- **Nối dây:** mỗi động cơ / cảm biến có ô chọn **Cổng 1–12** trên bộ não. Cắm vào cổng đang có thiết bị khác thì thiết bị kia bị rút dây. Dây hiện thành **ống cong nhiều màu** trong 3D, từ thiết bị tới cổng (1–6 cạnh trái, 7–12 cạnh phải bộ não). Chưa có bộ não thì không cắm được và có dòng "Gắn bộ não để cắm dây". Bấm tên thiết bị để chọn nó trong 3D.
- **Hoàn tác / làm lại gồm cả dây:** xoá một động cơ thì dây của nó mất; hoàn tác thì động cơ quay lại với dây cũ. Dây lưu trong robot và đồng bộ giữa các máy.
- **Vượt ải – Đấu trường Code dễ hơn:**
  - Câu hỏi **dễ kéo dài tới ải 4** (trước: ải 3), câu vừa ở ải 5–8, câu khó chỉ ở ải 9–10.
  - **Mỗi câu thêm 3 giây** (câu Python dễ 15 giây, câu khối 18 giây).
  - **Lũ Bọ Lỗi hồi năng lượng chậm hơn 20%** và **mạnh lên chậm hơn qua từng ải** (mỗi ải +3%, trước +6%); ải 5 có Bọ Khổng lồ bớt dồn dập hơn.
  - Năng lượng tự hồi của em giữ nguyên, nên **phải trả lời đúng mới thắng**, đoán bừa vẫn hiếm khi thắng. Thử máy: với bộ 8 thẻ ban đầu, ải 1 đúng 50% câu thắng 10/10 trận (đoán bừa 2/10); ải 10 đúng khoảng 70% câu thắng phần lớn (trước cần khoảng 80%).

**Xưởng VEX IQ tự do, đợt 1: lắp robot theo ý mình trong 3D (bản dùng thử 2.21.0-beta.27)**
- **Hai thẻ trong Xưởng lắp ráp:** **Lắp tự do** (mới, mặc định) và **Lắp theo hướng dẫn** (21 bước như cũ). App nhớ thẻ em chọn lần trước. Tiến độ lắp theo hướng dẫn của bản cũ giữ nguyên; robot lắp theo hướng dẫn vẫn dùng cho sân tự do và nút "VEX IQ".
- **Thư viện 44 loại linh kiện kiểu VEX IQ thế hệ 2** (tự dựng theo kích thước, lưới lỗ 12,7 mm; không dùng file CAD / ảnh / logo của VEX): dầm 1×2 … 1×20 và dầm 2 hàng lỗ, tấm 4×4 … 6×12, ke góc, chốt dài 1 / 2, cột chống 1 … 4, trục 2 … 6 + vòng chặn, bánh răng 12 / 36 / 60 răng, bánh xe nhỏ / vừa / to, động cơ, bộ não, pin, cảm biến màu, cảm biến khoảng cách, nút đệm, Touch LED. Có ô tìm kiếm (gõ có dấu hay không dấu đều được) và nút lọc theo nhóm.
- **Lắp bằng cách bấm vào lỗ:** chọn linh kiện → chi tiết đầu tiên đặt lên bàn; các chi tiết sau rê chuột tới một lỗ của chi tiết đã có — **hình mờ xanh** là gắn được, **đỏ** là bị chồng lên chi tiết khác (kèm lý do) — bấm để gắn. **R** xoay, **F** lật, **H** đổi lỗ bám, **Esc** bỏ chọn; có nút cho từng việc.
- **Chốt mới làm chi tiết dính chắc:** hai chi tiết chỉ nối chắc khi có **chốt hoặc trục xuyên qua lỗ của cả hai**; chi tiết chưa cố định có **viền cam** và dòng "N chi tiết chưa cắm chốt". Chốt cắm vào lỗ xuyên thì đầu chốt bằng mặt được bấm và đi vào trong; cắm vào ổ (trục ra động cơ, đầu cột chống) thì chìa ra ngoài; F đảo lại. Chốt không vào được lỗ vuông (dành cho trục).
- **Sửa robot:** bấm một chi tiết để chọn (viền xanh dương) rồi **Delete** để xoá; **Ctrl+Z / Ctrl+Y** hoàn tác / làm lại (60 bước).
- **Lưu tối đa 5 robot**, mỗi robot tối đa 400 chi tiết; chọn robot, thêm robot mới, xoá robot. Robot lưu trong tiến độ và **đồng bộ giữa các máy**: sửa trên hai máy thì mỗi robot giữ bản sửa sau; robot đã xoá không sống lại khi máy khác gửi bản cũ.
- **Máy yếu (mức đồ hoạ Thấp):** vật liệu đơn giản, không bóng đổ, không vẽ lỗ (vẫn bấm vào lỗ để gắn được), tối đa 30 khung hình/giây; chỉ vẽ lại khi có thay đổi. Máy không có WebGL: thẻ Lắp tự do báo cần 3D, thẻ Lắp theo hướng dẫn vẫn dùng bản vẽ 2D.
- Đợt này robot tự lắp **chưa ra sân chạy thử** — việc đó ở đợt 3, sau khi đợt 2 thêm nối dây vào cổng và bảng "Kiểm tra robot". Robot tự lắp không ảnh hưởng chấm bài.

**Vượt ải – Đấu trường Code, đợt 5: âm thanh, quay chậm, pháo giấy, bản đồ ăn mừng (bản dùng thử 2.21.0-beta.26)**
- **Âm thanh tự tạo** (tổng hợp ngay trong trình duyệt, không dùng file âm thanh của game nào): thả quân, quân địch ra sân, đánh trúng tháp, tháp đổ, phép sấm, phép khiên, hồi máu, trùm xuất hiện, trả lời đúng / sai, từng sao, thắng / thua, mở rương, ra thẻ, lên cấp. Nhiều quân đánh cùng lúc thì mỗi loại tiếng chỉ kêu tối đa một lần trong 0,12 giây cho đỡ ầm ĩ.
- **Phút cuối có nhịp trống dồn dập**, nhanh dần từ 2 lên 3 nhịp mỗi giây; tạm dừng thì im.
- **Nút loa** trên đầu trận, dùng chung với nút âm thanh của app: tắt là im ngay, kể cả nhịp trống; bật lại giữa phút cuối thì nhịp trống chạy tiếp.
- **Tháp đổ:** lún xuống, nghiêng dần, bụi tung quanh chân tháp và **vương miện bật lên**. Tháp trúng đòn mạnh (từ 100 sát thương) thì màn hình rung nhẹ.
- **Khoảnh khắc thắng (khoảng 3 giây):** đòn cuối **quay chậm**, camera tiến về lâu đài địch đang sụp → **pháo giấy** bung ra cùng thẻ kết quả → **từng sao đập xuống**, mỗi sao một tiếng, tiếng sau cao hơn → **thanh XP chạy đầy**, lên bậc thì hiện "Lên cấp: …!" → rồi mới hiện **rương**. Bấm "Thử lại" hay "Bản đồ" giữa chừng thì hiệu ứng dừng ngay, không đè lên trận mới.
- **Thua / hoà:** không quay chậm, không pháo giấy, không sao; chỉ có tiếng thua nhẹ và nút "Thử lại".
- **Về bản đồ sau khi mở ải mới:** đoạn đường tới ải đó **sáng lên**, **ổ khoá vỡ** thành mảnh, ải nảy lên. Chỉ ăn mừng một lần.
- **Nút quay lại của trình duyệt:** đang trong trận hoặc ở màn Bộ bài thì về bản đồ ải; bấm lần nữa mới về trang chủ.
- **Màn Bộ bài dùng được bằng bàn phím:** Tab tới thẻ, Enter hoặc phím cách để chọn.
- **Máy yếu:** bụi và pháo giấy nhân theo mức đồ hoạ (Cao đầy đủ, Vừa một nửa, Thấp khoảng 15%). Máy mức Thấp hoặc máy bật "giảm chuyển động" thì **bỏ quay chậm và rung**, hiện thẳng kết quả. Khi tạm dừng hoặc đã xem xong kết quả, cảnh 3D **thôi vẽ lại liên tục** cho đỡ tốn pin. Đo ở mức Thấp với 20 quân mỗi bên: đúng 30 khung hình / giây, chỉ vẽ tối đa 12 quân mỗi bên, không bóng đổ, độ nét 1×.

**Vượt ải – Đấu trường Code, đợt 4: rương báu, thẻ mới, nâng cấp, bộ bài (bản dùng thử 2.21.0-beta.25)**
- **4 thẻ mới** (tự vẽ, tự đặt tên): **Thợ Sửa lỗi** (3 năng lượng) không đánh mà đi theo đồng đội và hồi 55 máu mỗi giây cho quân trong bán kính 2,5 ô; **Rồng Trình dịch** (5) bay — hiệp sĩ, khiên, xe, bầy pixel không với tới, chỉ cung thủ, pháp sư, rồng và tháp bắn được; **Phép Sấm Debug** (3) đánh 260 vào mọi quân địch trong vùng, tháp chỉ mất 35%; **Phép Khiên Biên dịch** (2) cho đồng đội trong vùng chỉ chịu nửa sát thương trong 4 giây. Thẻ phép **thả được mọi nơi trên sân**, kể cả nửa sân địch, có vòng sét / vòng khiên trên sân 3D.
- Em bắt đầu với **8 thẻ** (6 thẻ cũ + Thợ Sửa lỗi + Phép Sấm). **Rồng** và **Phép Khiên** chỉ mở được bằng rương.
- **Rương báu khi thắng:** thắng lần đầu hoặc thêm sao thì nhận rương theo ải — **gỗ** (ải thường), **bạc** (trùm nhỏ), **vàng** (trùm lớn); chơi lại không thêm sao vẫn được rương gỗ, **tối đa 3 rương mỗi ải mỗi ngày**. Thua không có rương. Không hẹn giờ, không mua bán.
- Mỗi rương có 2 món (thẻ mới hoặc mảnh thẻ) + XP (gỗ 20, bạc 50, vàng 100 — cộng vào XP chung). Tỉ lệ ra thẻ mới **ghi trên rương**: gỗ 5%, bạc 25%, vàng luôn có thẻ mới nếu em còn thiếu.
- **Mở rương:** bấm vào là rương rung, nắp bật, từng món bay ra, thẻ mới phát sáng lâu hơn. Máy yếu / tắt chuyển động: hiện thẳng kết quả. Rương được **tính và lưu ngay khi thắng** — bấm hai lần hay tải lại trang cũng không được thêm.
- **Nâng cấp thẻ:** đủ mảnh thì bấm **"Nâng cấp"** (10 / 20 / 40 / 80 mảnh để lên cấp 2 / 3 / 4 / 5). Mỗi cấp **+10% máu và sát thương** (phép sấm và thợ sửa lỗi cũng mạnh lên). Quân địch không đổi. Thẻ trên tay hiện số cấp.
- **Màn "Bộ bài"** (nút trên bản đồ ải): 8 ô bộ bài mang vào trận + cả 10 thẻ có cấp, thanh mảnh, nút Nâng cấp; thẻ chưa có hiện xám "Mở trong rương". Bấm một ô rồi bấm một thẻ để đổi.
- **Lưu và đồng bộ:** thẻ, bộ bài, bộ đếm rương, XP rương lưu vào tiến độ. Gộp hai máy: thẻ lấy cấp / mảnh lớn hơn, thẻ đã mở không mất, bộ bài theo lần sửa sau cùng. Dữ liệu cũ (bản beta.24) mở ra đúng 8 thẻ khởi đầu. Tài khoản thầy cô có đủ 10 thẻ để thử, không lưu.
- **Cân bằng:** với bộ 8 thẻ khởi đầu, ải 1 vẫn thắng khi đúng khoảng 60% câu, ải 10 cần khoảng 85%. Thợ Sửa lỗi giá 3 (thay vì 4 như kế hoạch) để bộ bài mới không yếu hơn bộ 6 thẻ cũ ở ải trùm.

**Vượt ải – Đấu trường Code, đợt 3: bản đồ ải, ải trùm, bật / tắt theo lớp (bản dùng thử 2.21.0-beta.24)**
- Bấm **"Vượt ải"** giờ mở **bản đồ ải**: mỗi chương là một **đấu trường 10 ải** (Robotics 4 đấu trường, Scratch 3, Python 5) trên con đường uốn khúc. Ải đã qua hiện số sao, **ải kế tiếp nhấp nháy**, ải chưa mở có ổ khoá. Màn hẹp (điện thoại dọc) thì đường đi chạy dọc. Ô chọn chương tạm thời của đợt 2 đã bỏ.
- **Mở khoá:** ải mở lần lượt. Đấu trường của một chương mở khi em đã **qua ải 10 của đấu trường trước** và đã **học xong ít nhất 1 bài** của chương đó (đấu trường đầu tiên chỉ cần điều kiện bài học). Đấu trường đang khoá ghi rõ lý do. Tài khoản thầy cô mở được mọi ải để xem thử.
- **Sao được lưu** vào tiến độ và đồng bộ giữa các máy; chơi lại được ít sao hơn thì vẫn giữ số sao cũ. Thầy cô chạy thử không lưu.
- **Hết trận:** nút **"Ải tiếp"** (khi ải sau đã mở), **"Thử lại"**, **"Bản đồ"**. Thắng ải 10 mà đấu trường sau còn khoá vì chưa học bài thì app nhắc học chương nào.
- **Ải trùm:** ải 5 có **Bọ Khổng lồ** (trùm nhỏ, ra ở giây 45), ải 10 có **Bọ Khổng lồ** ở giây 70 và **Vua Bọ Lỗi** đội vương miện, khoác áo choàng ở giây 140. Vào ải trùm có băng rôn "Ải trùm!", trùm ra thì có băng rôn "… xuất hiện!". Cân bằng bằng kiểm thử tự chơi: ải 10 cần trả lời đúng khoảng 85% (thắng 7/10 trận), đúng 60% thì gần như không thắng; ải 5 đúng 75% thắng 6/10 trở lên; ải 1 vẫn dễ như cũ.
- **Cung thủ phòng ngự trên mỗi tháp:** quay về phía quân địch, tháp bắn là có mũi tên bay vòng cung. Tháp đổ thì cung thủ biến mất.
- **Quân vẽ lại kiểu chibi:** đầu tròn to, mắt có lòng trắng và đốm sáng, má hồng, đồ nghề rõ (mũ sắt, kiếm, khiên, cung, mũ pháp sư, xe có người lái). Lũ Bọ Lỗi thành bọ cánh cứng có mai, 6 chân, râu đầu hồng, mắt đỏ. Tất cả tự vẽ bằng code, không lấy hình của game nào.
- **Thầy cô bật / tắt Vượt ải cho từng lớp:** mỗi thẻ lớp trong Bảng quản lý có ô **"Cho chơi Vượt ải"** (mặc định bật; giáo viên đổi được cho lớp mình, có ghi nhật ký). Lớp tắt thì học sinh không thấy nút Vượt ải. Máy chủ thêm cột `classes.arena_on` (migration 0007, tự sao lưu trước khi chạy).
- Nút "Tạm dừng" và nút góc trái đầu trận đổi nhãn đọc màn hình đúng theo VI / EN.

**Vượt ải – Đấu trường Code, đợt 2: câu hỏi cho cả 3 môn (bản dùng thử 2.21.0-beta.23)**
- Nút **"Vượt ải"** có ở trang chủ **cả 3 môn**. Trận mở đúng chương của bài em đang học; trên đầu trận có **ô chọn chương** (tạm thời, đợt sau thay bằng bản đồ ải) để thử mọi chương — đổi chương chỉ đổi bộ câu hỏi, trận vẫn tiếp tục.
- **Câu hỏi máy tự sinh cho mọi chương, đáp án luôn lấy từ chạy thật:**
  - **Robotics (chương 1–4):** khung **khối VEXcode GO chỉ xem** (đổi VI / EN thì chữ trên khối đổi theo) và **lưới sân nhỏ** có 4 ô A–D: "Robot dừng ở ô nào?". Có câu "robot vẽ ra hình gì?", ô màu + câu "nếu", tường chặn, biến đếm, khối tự tạo, đếm vạch màu. Đáp án lấy bằng cách cho robot chạy ngầm trên sân của app.
  - **Scratch (chương 21–23):** khung **khối Scratch chỉ xem** của từng nhân vật: nhân vật đi tới x bao nhiêu, quay hướng nào, nói gì cuối cùng, vẽ hình gì, bấm một dãy phím thì ở đâu, phát tin thì ai nói sau, biến điểm / đếm ngược còn bao nhiêu. Đáp án lấy bằng cách chạy ngầm sân khấu.
  - **Python (chương 1–5):** đoán kết quả `print` với câu điều kiện, vòng lặp, danh sách, chuỗi; chương rùa hỏi rùa vẽ hình gì, cuối cùng quay về hướng nào.
- **3 mức khó** tăng theo ải; câu chỉ dùng kiến thức của chương đó. Câu tiếp theo được sinh sẵn lúc em đang đọc câu hiện tại nên bấm trả lời không bị khựng.
- Câu "vẽ ra hình gì" luôn có 4 tên hình thật khác nhau để chọn.

**Vượt ải – Đấu trường Code, đợt 1 (bản dùng thử 2.21.0-beta.22)**
- Trang chủ môn **Python** có nút **"Vượt ải"**: trận đấu tháp 3D 3 phút với máy. Sân dọc, sông có 2 cầu, mỗi bên 2 tháp canh + 1 lâu đài có thanh máu. Hình, quân, tháp đều tự vẽ bằng code theo chủ đề lập trình (không lấy hình của game nào): đội em màu xanh lá, đội địch là lũ **Bọ Lỗi** màu tím có râu.
- **Giải câu hỏi để có năng lượng:** ô bên phải sân hỏi "Chương trình này in ra gì?" với một đoạn Python chương 1 (phép tính, biến, nối / nhân chuỗi, `sep`, `//` và `%`). Câu hỏi máy tự sinh, **đáp án đúng lấy từ chạy thật** bằng bộ chạy Python của Level 3. Đúng: +3 năng lượng, đúng 2 câu liền +4, từ 3 câu liền +5, viền sân rực lên theo chuỗi. Sai: khoá 2 giây, hiện đáp án đúng + một dòng giải thích. Hết giờ câu thì đổi câu mới. Năng lượng cũng tự hồi chậm; phút cuối hồi gấp đôi.
- **6 quân:** Hiệp sĩ Code, Cung thủ Bit, Bầy Pixel, Pháp sư Vòng lặp (đánh lan), Xe Lệnh và Robot Khiên (chỉ nhắm tháp). Bấm thẻ rồi chạm nửa sân của mình, hoặc kéo thẻ thả lên sân; phím 1–4 chọn thẻ, A–D trả lời. Quân tự qua cầu, đánh quân địch gần nhất rồi đánh tháp cùng làn.
- **Thắng** khi phá lâu đài địch, hoặc hết giờ mà phá nhiều tháp hơn; hoà / thua thì "Thử lại", không mất gì. **Sao:** ★ thắng, ★★ thắng và đúng ≥ 70% số câu, ★★★ thắng, đúng ≥ 85% và không mất tháp nào.
- Ải 1 được cân bằng bằng kiểm thử tự chơi: trả lời đúng khoảng 60% câu là thắng được (9/10 trận), chỉ đoán bừa (đúng 20%) thì gần như không thắng.
- **Tự điều chỉnh theo máy:** mức Cao có bóng đổ mềm, mức Vừa bóng đơn giản, mức Thấp không bóng, tối đa 12 quân mỗi bên, tối đa 30 khung hình/giây; đang chơi mà giật thì tự hạ một bậc. Máy không có WebGL thì báo "Máy này chưa chơi được Vượt ải". Phần 3D chỉ tải khi bấm "Vượt ải", không làm chậm phần học.
- Trận tự dừng khi chuyển tab hoặc khi Góc sức khỏe nhắc nghỉ; nút II để tạm dừng. Đổi VI / EN giữa trận không mất trận.
- **Chưa có ở đợt này:** câu hỏi Robotics và Scratch, bản đồ nhiều ải, ải trùm, rương, thẻ mới, nâng cấp, lưu sao vào tiến độ. Các phần này làm ở các đợt sau (xem docs/superpowers/specs/2026-12-30-game-vuot-ai-design.md).

**Màn đăng nhập chia đôi + Xưởng lắp ráp 3D kiểu CAD (bản dùng thử 2.21.0-beta.21)**
- **Xưởng lắp ráp 3D vẽ lại kiểu bản vẽ CAD** (mô hình vẫn tự vẽ, không dùng file CAD của hãng): nhựa bóng có lớp phủ, trục / cột chống bằng kim loại, lốp cao su có gai + mâm nan hoa, cạnh bo tròn, lỗ xuyên tối trên thanh dầm / tấm, bộ não có màn kính + hàng cổng cắm, động cơ có trục ra; ánh sáng studio (phòng sáng phản chiếu + đèn chính + đèn viền), bóng đổ mềm trên nền trắng có lưới mảnh như bàn vẽ kỹ thuật. Mức đồ hoạ Thấp: vật liệu đơn giản, không bóng đổ.
- **Màn đăng nhập chia đôi:** bên trái nền xanh lá đậm kẻ ô như bản vẽ kỹ thuật, tiêu đề lớn "Lắp robot, viết code thật vui", 3 điểm nổi bật, thẻ **robot 3D lắp đủ tự xoay** (kéo để xoay) và thẻ nhân vật Qung; bên phải là ô đăng nhập. Máy ở mức đồ hoạ Thấp / không có WebGL: thẻ robot là hình vẽ 2D. Màn hẹp (≤ 900 px): chỉ còn ô đăng nhập như cũ.
- **Robot 3D trong bài tập cũng kiểu CAD:** tấm nền và thanh dầm có lỗ xuyên thật (trước chỉ là hình vẽ dán lên), nhựa bóng có lớp phủ, chốt có mũ, mâm bánh có viền, ánh sáng studio; mức đồ hoạ Cao / Vừa có bóng đổ thật đi theo robot. Mức Thấp giữ như cũ. Màu mặt sân giữ y như bản 2D.
- **Nút Chạy / Tạm dừng / Dừng / Đặt lại chuyển vào hàng đầu khung sân robot** (cạnh chọn sân và đồng hồ bấm giờ), cỡ nhỏ: nút Chạy có chữ, ba nút còn lại chỉ biểu tượng (rê chuột xem chú thích). Thanh trên cùng gọn hơn.
- **Màn hình trên bộ não robot** (như bộ não VEX IQ thế hệ 2):
  - Robot 2D và 3D có màn hình ở nửa trước bộ não, nút tròn có vòng đèn xanh lùi về sau.
  - Lệnh **in**, **xuống dòng**, **xóa mọi dòng**, **đặt màu chữ** vừa in ra Bảng in như cũ vừa hiện lên màn hình robot (5 dòng, hết chỗ thì cuộn lên; dòng dài bị cắt vừa màn hình).
  - Lệnh mới **"hiện hình … lên màn hình"** (nhóm Bảng in; Python `robot.show_image("heart")`): 11 hình điểm ảnh tự vẽ: mặt cười, mặt buồn, trái tim, ngôi sao, dấu tích, dấu X, 4 mũi tên, robot. Chỉ có hình thì hình to giữa màn hình; có cả chữ thì hình nhỏ ở góc dưới bên phải. "Xóa mọi dòng" xóa cả hình.
  - **Lệnh vẽ / viết chữ lên màn hình** (nhóm **Hiển thị**, đúng bộ lệnh màn hình bộ não VEX IQ thế hệ 2): đặt con trỏ ở dòng / cột, xóa một dòng, xóa màn hình, cỡ chữ nhỏ / vừa / to (8 / 5 / 3 dòng), màu bút (chữ + nét), màu tô (hoặc không tô), độ dày bút, vẽ điểm, đoạn thẳng, hình chữ nhật, hình tròn. Màn hình rộng 160, cao 108 điểm ảnh, góc trên bên trái là (0, 0). Python: `robot.screen_set_cursor`, `robot.screen_draw_rectangle`, `robot.screen_draw_circle`… Vẽ mãi trong vòng lặp chỉ giữ 600 nét gần nhất cho khỏi nặng máy.
  - Khung **"Màn hình robot"** phóng to ở góc dưới bên trái sân để đọc rõ: tự mở khi chương trình dùng màn hình; nút × để ẩn, nút màn hình trên cột công cụ bên phải để mở lại (máy nhớ lựa chọn). Trình đọc màn hình đọc được chữ trên đó.
  - Xuất sang VEX IQ: các lệnh vẽ thành đúng lệnh `brain.screen.set_cursor / clear_row / set_font / set_pen_color / set_fill_color / set_pen_width / draw_pixel / draw_line / draw_rectangle / draw_circle`; "hiện hình" thành lệnh vẽ các ô vuông màu trên màn hình bộ não thật (`brain.screen.draw_rectangle`), thêm hàm `draw_icon` một lần ở đầu chương trình.
- **Bảng Lái robot:** ô đồng hồ "00:00.0" không còn tràn ra khỏi cột: thành màn số tối chữ xanh, cao bằng các nút, chữ tự co theo bề rộng cột.

**Logo chữ theo dịp lễ + mức đồ hoạ tự động (bản dùng thử 2.21.0-beta.20)**
- **Logo chữ "Cố Learn" theo dịp lễ** (thanh trên cùng): chữ tô màu chuyển, viền kem + viền đậm bên ngoài, trang trí theo dịp, và nhân vật **Qung ngồi cạnh chữ** đội mũ / cầm đồ của dịp đó. Tất cả tự vẽ (`src/ui/fx/wordmark.js`); hết dịp hoặc tắt hiệu ứng trang trí thì chữ trở lại như thường.
  - Giáng sinh: chữ xanh ngọc, **tuyết phủ trên đầu từng chữ cái**, cành nhựa ruồi; Qung đội mũ Noel, cầm hộp quà.
  - Tết: chữ đỏ viền vàng, cành mai; Qung cầm bao lì xì. Năm mới: chữ tím, lấp lánh; Qung đội mũ tiệc, cầm que pháo sáng.
  - Trung Thu: chữ cam, trăng tròn; Qung cầm đèn ông sao. Halloween: chữ cam viền tím than, dơi; Qung đội mũ phù thuỷ, ôm bí ngô.
  - 2/9, 30/4, Giỗ Tổ: chữ đỏ viền vàng, sao vàng; Qung cầm cờ đỏ sao vàng. 20/11, Khai giảng: chữ xanh dương; Qung cầm sách và bút.
  - 8/3, 20/10: chữ hồng, hoa; Qung cầm hoa. 1/6: Qung đội mũ tiệc, cầm bóng bay. Tết Đoan Ngọ: Qung cầm trái cây.
  - Chữ thật vẫn giữ (ẩn) cho trình đọc màn hình; màn hẹp (≤ 1100 px) ẩn tên app như trước.
- **Mức đồ hoạ tự động** (thay "chế độ máy yếu" bật / tắt của beta.19):
  - App tự nhận biết **máy tính / máy tính bảng / điện thoại** (cả iPad giả làm máy Mac), **số nhân CPU, RAM, card đồ hoạ** (tên lấy từ WebGL: RTX / Iris Xe / Apple M… là mạnh; Intel HD đời cũ, Mali / Adreno đời cũ là yếu; không có tăng tốc phần cứng là rất yếu), độ phân giải màn hình (2K / 4K tốn sức hơn) và chế độ tiết kiệm dữ liệu, rồi chọn **Cao / Vừa / Thấp**.
  - Điện thoại, máy tính bảng tối đa mức **Vừa** cho đỡ nóng máy, tốn pin.
  - **Cao:** hiệu ứng đầy đủ, 3D khử răng cưa + bóng đổ, độ nét tới 2×. **Vừa:** hiệu ứng thưa hơn (khu lập trình còn ~60% hạt rơi), 3D độ nét tối đa 1,5×, máy cảm ứng bỏ bóng đổ và làm mờ nền. **Thấp:** như chế độ máy yếu cũ (khu lập trình không có hạt rơi, dừng hoạt ảnh trang trí, 3D độ nét 1×).
  - Đang dùng mà máy bị giật (đo 20 khung hình mỗi 15 giây, hai lần liền dưới 30 khung/giây ở mức Cao hoặc dưới 20 ở mức Vừa) thì **tự hạ một bậc** trong phiên đó.
  - Bảng thời tiết có dòng **Đồ hoạ**: Tự động (kèm mức đang dùng) / Cao / Vừa / Thấp, và dòng cho biết máy này là máy gì (vd "Máy tính · 8 nhân · 16 GB RAM · card đồ hoạ yếu"). Máy nhớ lựa chọn; lựa chọn "luôn bật / tắt" của beta.19 được chuyển sang Thấp / Cao.

**Giao diện theo trời & theo ngày (bản dùng thử 2.21.0-beta.19)**
- **Thời tiết thật của từng máy:** ô thời tiết trên thanh trên cùng (biểu tượng + nhiệt độ). Trình duyệt hỏi quyền vị trí một lần; máy không cho, hoặc vào bằng http trong mạng trung tâm (trình duyệt chỉ cho lấy vị trí trên https / localhost), thì dùng **thành phố mặc định của trung tâm** (thầy cô đổi trong Cài đặt → "Thời tiết & dịp lễ"). Máy chủ hỏi hộ Open-Meteo (miễn phí, không cần khoá) bằng **toạ độ đã làm tròn ~11 km**, giữ bộ nhớ đệm 15 phút; mất mạng ra ngoài thì vẫn chạy bình thường, chỉ không có số đo. Trung tâm không có Internet: đặt `WEATHER=off`.
- **Hiệu ứng theo trời:** mưa / mưa phùn / dông có chớp, sương mù, trời rét có tuyết và logo quàng khăn len, nắng nóng có hạt nắng bốc lên; ngày thường theo mùa (thu lá rơi, xuân hoa rơi ở miền Bắc). Logo có biểu tượng nắng / mây / mưa / trăng theo trời.
- **Dịp lễ lớn nhỏ (dương lịch + âm lịch Việt Nam):** Tết Nguyên Đán (23 tháng Chạp – mùng 7: cánh mai đào rơi, logo có cành mai + lì xì), Tết Dương lịch (pháo hoa), Giỗ Tổ 10/3 âm (vòng hoa văn trống đồng), 8/3 và 20/10 (hoa), 30/4 – 1/5 và 2/9 (cờ đỏ sao vàng, pháo hoa), 1/6 (bóng bay), Đoan Ngọ 5/5 âm, khai giảng 5/9, Trung Thu 10–15/8 âm (đèn lồng bay, logo treo đèn ông sao), Halloween, 20/11 (hoa + sách), Giáng sinh 24–25/12 (tuyết, logo đội mũ Noel). Có **lời chúc** ở trang chủ (đóng được trong ngày) và viền màu dịp lễ dưới thanh trên cùng. Qua ngày là **tự đổi lại**.
- Hiệu ứng **rơi / bay liên tục ở mọi màn**: trang chủ, đăng nhập, Bảng quản lý dùng lớp canvas đầy đủ; khu lập trình dùng ~24 hạt nhẹ chạy bằng hoạt ảnh CSS (đo cùng một trang: robot chạy chỉ kém 3–5 khung hình/giây so với không có hạt). Dừng khi tab ẩn và khi máy bật "giảm chuyển động".
- **Bông tuyết thật hơn:** bông mềm toả mờ + tinh thể 6 cánh xoay chậm, có chiều sâu (xa: nhỏ, mờ, chậm; gần: to, rõ, nhanh), đung đưa theo gió.
- Chế độ tối: ô thời tiết / bảng chi tiết / lời chúc nền tối chữ sáng.
- Bảng quản lý: thanh 10 thẻ co giãn vừa một hàng, không còn thanh cuộn ngang (màn ≤ 1280 px chỉ còn biểu tượng, thẻ đang mở vẫn có chữ). Bấm ô thời tiết để xem chi tiết (nơi đo, cảm giác nhiệt, gió, mùa, dịp lễ) và **bật / tắt hiệu ứng** trên máy đó.
- Thầy cô **xem thử** mọi dịp lễ / kiểu trời trên máy mình trong Cài đặt. Hình vẽ (mũ Noel, cành mai, đèn ông sao, lá cờ…) đều tự vẽ bằng SVG.
- **Thêm 40 bài học: chương 1–3 của cả 3 môn đều đủ 10 bài.** Robotics +10 (hình chữ nhật, bát giác, đỗ xe ô xanh, gặp tường thì rẽ vào đích, ngã tư ba màu, đi rồi quay về, cầu thang lớn dần, khối của em: tam giác, đo chu vi, bông hoa hình vuông). Scratch +18 (bay lên mặt trăng, thổi bóng bay, mèo nhảy cao, kể chuyện, vẽ ngôi sao; nhảy bằng phím cách, bấm cho hoa nở, hiệu lệnh xuất phát, đàn phím mũi tên, đi biển thôi, đập chuột chũi; đồng hồ đếm ngược, ăn sao, bóng nảy, bắn tia laze, trụ vững 3 giây, mèo bắt bướm, đua xe về đích). Python +12 (mua vở, chia kẹo, chuỗi f, đổi chỗ hai số; âm dương, Fizz Buzz, mật khẩu, giá vé; đếm ngược, tổng số chẵn, tam giác ngôi sao, tìm ước). Mọi lời giải mẫu đạt 3 sao, code khởi đầu chưa đạt; dữ liệu Debug Rush tạo lại cho bài Robotics mới.
- **Chế độ máy yếu** (src/ui/perf.js): tự bật khi máy ≤ 4 nhân CPU / ≤ 4 GB RAM / bật tiết kiệm dữ liệu, hoặc khi đo thấy khung hình tụt dưới 20 khung/giây hai lần liền; chọn được *Tự động / Luôn bật / Tắt* trong bảng thời tiết. Khi bật: hiệu ứng trang chủ thưa hơn và 20 khung/giây, khu lập trình không có hạt rơi, dừng hoạt ảnh trang trí chạy liên tục (huy hiệu, avatar, linh vật, dải danh hiệu), bỏ làm mờ nền, góc nhìn 3D không khử răng cưa, độ nét 1× và không bóng đổ.
- Vệt sáng trên dải danh hiệu chạy bằng transform thay vì đổi vị trí `left` (trước đây trình duyệt phải tính lại bố cục trang mỗi khung hình, trên mọi máy).
- Thành phố mặc định cho thời tiết (khi máy không cho lấy vị trí) là **Thanh Hóa**; quản trị vẫn đổi được trong Cài đặt.
- **Hiệu ứng từng dịp lễ rõ hơn:** Tết có bông hoa mai vàng, hoa đào hồng và cánh hoa rơi lật nghiêng như hoa thật, cùng bao lì xì đỏ (không pháo hoa); Quốc khánh 2/9 và 30/4 có lá cờ đỏ sao vàng nhỏ bay phấp phới (Quốc khánh thêm pháo hoa); Halloween có trời chạng vạng tím, trăng tròn, dơi rõ hình, bí ngô và bóng ma. Ngày Nhà giáo 20/11 có sách mở, bút máy và bút chì rơi. Hoa đào, lì xì, cờ, đèn lồng, bóng bay, bí ngô, bóng ma đều cỡ nhỏ, ngang bông mai. Hình đều tự vẽ (src/ui/fx/sprites.js), khu lập trình dùng chung bộ hình.
- Bảng thời tiết không còn ghi chữ "Open-Meteo"; nguồn dữ liệu vẫn được ghi công trong chú thích khi rê chuột vào dòng "Cập nhật" (giấy phép CC BY 4.0 của Open-Meteo yêu cầu ghi nguồn).
- **Khu bình luận ló lên ở đáy màn hình** ở cả 3 môn (Robotics, Scratch, Python): phần làm bài chừa một dải ~64 px để tiêu đề "Bình luận" luôn thấy được ngay khi mở bài; bấm tiêu đề (hoặc nút "Bình luận ↓") là trượt xuống.
- **Sửa bình luận:** bấm biểu tượng bút trên bình luận của mình → sửa ngay tại chỗ, **Ctrl+Enter** để lưu, **Esc** để huỷ; bình luận đã sửa có nhãn "· đã sửa"; người khác đang mở cùng bài thấy nội dung mới ngay. Chỉ người viết được sửa (thầy cô vẫn xoá được); vẫn che từ tục, giới hạn 500 ký tự, sửa cách nhau ít nhất 3 giây. Máy chủ: `PATCH /api/comments/:id`, migration `0006_comment_edited_at.sql` thêm cột `edited_at` (chỉ thêm, có sao lưu trước).
- **Level 2 – sân khấu nhỏ:** bấm nút "sân khấu nhỏ" trước đây làm vỡ bố cục (đề bài trải ngang phía trên, sân rơi xuống dưới khu code) — giờ vẫn giữ 3 cột **đề bài | code | sân** như Level 1.
- **Cột đề bài gọn hơn** (Level 1, 2): rộng ~16,5% màn hình (228–300 px, trước 270–360 px) để khu code và sân rộng ra; nhãn bài, sao và nút thu gọn chung một hàng.

**Đề bài + gợi ý thành cột dọc (bản dùng thử 2.21.0-beta.18)**
- Ở **Level 1 (Robotics)** và **Level 2 (Scratch)**, thẻ đề bài — mục tiêu, hình sân, giới thiệu, nút **Gợi ý**, cách chấm điểm, Làm lại / Bình luận ↓ / Bài tiếp theo — giờ là **một cột dọc bên trái**, nằm **ngang hàng khu lập trình và sân chạy** (giống Level 3 vốn đã có cột đề bài). Khu code không còn bị thẻ đề bài đè lên phía trên, phần học gọn trong một màn hình, khu **bình luận ở cuối trang** lộ rõ hơn.
- Nút mũi tên trên cột **thu gọn cột thành dải hẹp** (chỉ còn nhãn "Chương · Bài" dọc) để khu code và sân rộng ra; bấm lại để mở.
- Level 1: thanh kéo giữa khu code và sân vẫn chia phần còn lại sau cột đề bài; trên màn 1101–1800 px các nút Lái robot / Giao diện khối / VEX IQ / Python chỉ hiện biểu tượng (rê chuột để xem chú thích) cho vừa.
- Màn hẹp (≤ 1100 px) thẻ đề bài vẫn nằm trên như cũ.
- **Bình luận che từ tục tĩu / khiếm nhã bằng dấu \***: ví dụ "Bài này khó vcl" hiện thành "Bài này khó \*\*\*", kèm ghi chú nhỏ "Đã che từ không phù hợp"; người gửi được nhắc "Mình nói lời hay nhé!". Danh sách gồm từ tục, chửi thề, lời lăng mạ (tiếng Việt có dấu, không dấu / viết tắt như dm, vcl, và tiếng Anh). Bắt được cả kiểu lách: VIẾT HOA, kéo dài chữ ("đụuuu"), chèn dấu chấm / sao ("đ.m", "f*ck"). Không che nhầm từ thường trùng chữ khi bỏ dấu ("đi ngủ", "du lịch", "đeo huy hiệu", "các bạn", "buổi học", "lon nước"). Riêng **"lon" / "cac" viết không dấu đứng một mình thì không che** vì trùng "các bạn", "lớn", "lon nước" khi gõ không dấu; dạng có dấu ("lồn", "cặc"), dạng lách ("l0n", "c4c", "kặc", "cak"…) và cụm tục rõ ràng ("vai lon", "con cac"…) thì che.
  - Máy chủ che khi trả bình luận về, nên bình luận cũ cũng được che ngay. Ai xem cũng chỉ thấy bản đã che, kể cả thầy cô.
- **Xoá bình luận là xoá hẳn** khỏi cơ sở dữ liệu (trước đây chỉ ẩn đi), không khôi phục được. Học sinh xoá bình luận của mình; thầy cô / quản trị xoá được mọi bình luận (ghi nhật ký: ai xoá bình luận của ai, ở bài nào — không lưu nội dung).
- **Bình luận trực tiếp:** mọi người đang mở cùng một bài thấy **bình luận mới hiện ngay** và **bình luận bị xoá biến mất ngay**, không cần tải lại trang. Máy chủ đẩy sự kiện qua một kết nối giữ mở (`GET /api/comments/live`, text/event-stream; tối đa 6 kết nối / tài khoản); rớt mạng thì tự nối lại và tải lại danh sách để không sót.
- **Đồng hồ thời gian thực** ở thanh trên cùng, cạnh nút ngôn ngữ — hiện ở mọi màn (trang chủ, làm bài cả 3 level, Bảng quản lý): **mặt đồng hồ kim nhỏ** (kim giây màu vàng nhảy từng giây có độ nảy, kim phút / kim giờ trôi đều), giờ:phút lớn với **chữ số lăn lên khi đổi**, dấu hai chấm nhấp nháy theo giây, dòng nhỏ "Thứ Ba, 22/12". Hiệu ứng: **bật vào** khi mở trang (mặt đồng hồ xoay vào), **nổi lên + vệt sáng lướt qua** khi rê chuột, **phát sáng một nhịp lúc tròn giờ**; **bấm vào để bật / tắt hiện giây** (nhớ trên máy). Rê chuột xem đủ ngày tháng năm và giây. Máy bật "giảm chuyển động" thì tắt hiệu ứng. Theo giờ của máy, đổi theo ngôn ngữ VI / EN. Màn ≤ 1280 px chỉ hiện giờ:phút, màn điện thoại (≤ 760 px) ẩn đồng hồ cho đỡ chật.
