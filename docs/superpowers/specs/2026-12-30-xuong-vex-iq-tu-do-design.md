# Xưởng lắp ráp VEX IQ tự do + robot VEX IQ — bản thiết kế

Ngày: 30/12/2026 · Bản app lúc viết: 2.21.0-beta.21 · Trạng thái: đã duyệt (30/12/2026)

## 1. Mục đích

Trung tâm dạy bằng bộ **VEX IQ thế hệ 2**. Người dùng muốn xưởng lắp ráp ảo có **đủ các loại linh kiện như bộ kit thật** (ảnh bộ Competition Kit: thanh dầm, tấm, góc nối, chốt, trục, bánh răng, nhông xích, xích, bánh xích, bánh đa hướng, lốp, động cơ, bộ não, tay cầm, pin, cảm biến, dây cáp…). Các em được **lắp robot tự do theo ý mình**, lắp xong thì **cho robot chạy thử**. Robot trong bài tập cũng đổi sang kiểu **VEX IQ** thay cho kiểu VEX GO Code Base.

## 2. Mục tiêu / không làm / điều cấm

**Mục tiêu**
- Thư viện linh kiện VEX IQ thế hệ 2 đầy đủ các loại (khoảng 100 loại), dựng 3D đúng kích thước thật trên lưới lỗ 12,7 mm.
- Lắp tự do trong 3D bằng cách **bấm vào lỗ để gắn**.
- Máy tự hiểu robot vừa lắp (động cơ, cổng, bánh, tỉ số bánh răng, cảm biến) và **chạy thử theo cấu tạo** trên sân thử, lái bằng bảng Lái robot hoặc bằng chương trình khối.
- Robot trong bài tập (2D và 3D) vẽ theo kiểu VEX IQ.

**Không làm**
- Mô phỏng vật lý thật: va đập, rơi, lật, trọng lượng, chi tiết lỏng rời ra (người dùng đã chọn "chạy theo cấu tạo").
- Đổi bộ khối lệnh: Level 1 **giữ khối VEXcode GO** (người dùng chọn A). 108 bài, Debug Rush, Sổ tay khối lệnh giữ nguyên.
- Dùng file CAD, ảnh, logo của VEX.

**Điều cấm**
- Linh kiện "lơ lửng" mà máy vẫn tính như đã gắn chắc vào robot.
- Robot các em lắp làm thay đổi kết quả chấm bài học (bài học phải công bằng cho mọi em).
- Xưởng làm máy yếu của trung tâm giật đến mức không lắp được.

## 3. Ràng buộc
- Xưởng hiện có:
  - `src/robot/build.js`: 17 loại linh kiện, hướng dẫn 21 bước, `simEffects` (cỡ bánh → `world.speedK`, chỉ ở sân tự do), `wheelTravel` / cổng cho nút "Xuất sang VEX IQ".
  - `src/ui/buildView.js` (thẻ 2D / 3D).
  - `BuildView3D` trong `src/ui/view3d/buildView3d.js` (kiểu CAD từ bản beta.21).
  - Lưu ở `progress.robot` của Level 1.
- Three.js 0.170, mức đồ hoạ Cao / Vừa / Thấp (`gfx3d()`), máy Intel HD 530 ở trung tâm.
- Khối GO điều khiển: hệ truyền động (trái / phải), nam châm, LED Bumper, Eye Sensor, Bumper, con quay. Robot tự lắp phải ánh xạ được vào các thiết bị này.
- Tiến độ là JSON trong `user_docs`: thêm khoá không cần migration, nhưng phải có `normalizeProgress` / `mergeProgress` và giới hạn kích thước.

## 4. Các cách đã cân nhắc

| Quyết định | Các cách | Đã chọn | Vì sao |
|---|---|---|---|
| Chạy thử thật đến mức nào | 1. chạy theo cấu tạo · 2. mô phỏng vật lý thật | **1** (người dùng chọn) | đủ để thấy bánh to nhanh hơn, thiếu động cơ thì quay vòng, chưa cắm cảm biến thì không đọc được; máy yếu vẫn chạy |
| Cách lắp | 1. lắp trong 3D, bấm vào lỗ để gắn · 2. lắp 2D theo từng tầng · 3. kéo thả 3D không bám lỗ | **1** (người dùng chọn) | lắp được mọi kiểu robot, đúng như lắp thật, máy biết chi tiết nào nối chi tiết nào |
| Khối lệnh Level 1 | A. giữ khối GO · B. đổi sang khối VEXcode IQ · C. A trước, B sau | **A** (người dùng chọn) | ít việc nhất; nút xuất VEX IQ vẫn có |

## 5. Thiết kế

### 5.1 Thư viện linh kiện
- Mỗi loại linh kiện là một định nghĩa dữ liệu, gồm:
  - kích thước (đơn vị = 1 lỗ = 12,7 mm), màu mặc định;
  - **danh sách lỗ**: vị trí, hướng trục lỗ, kiểu lỗ tròn (cho chốt) / vuông (cho trục);
  - hình dựng 3D (hàm tạo mesh dùng chung theo họ linh kiện);
  - thuộc tính chức năng: động cơ, cảm biến, bánh (đường kính), bánh răng (số răng), nhông, bộ não (12 cổng)…
- Nhóm trong thư viện:
  - Thanh dầm (1×2 … 2×20).
  - Tấm (4×4 … 6×12).
  - Góc nối / thanh chữ L / chữ T.
  - Chốt nối (các cỡ), cột chống (các cỡ).
  - Trục (các cỡ), bạc chặn.
  - Bánh răng (12 / 36 / 60 răng…), nhông và xích, bánh xích.
  - Bánh xe: các cỡ lốp và bánh đa hướng.
  - Điện tử: động cơ thông minh, bộ não, pin, tay cầm, cảm biến khoảng cách / màu (optical) / Touch LED / nút đệm (bumper) / con quay.
  - Dây chun, dây cáp.
- Có ô tìm kiếm và lọc theo nhóm. Mỗi loại hiện hình thu nhỏ dựng từ chính mô hình 3D.
- Màu nhựa đổi được theo bảng màu của bộ kit.
- **Làm theo đợt**:
  - Đợt 1: khoảng 40 loại hay dùng nhất, đủ lắp robot chạy được, có tay nâng / kẹp.
  - Các đợt sau: thêm cho đủ khoảng 100 loại.

### 5.2 Cách lắp (3D, bấm vào lỗ để gắn)
- Xoay, phóng to, kéo khung nhìn như hiện tại. Robot nằm trên bàn lắp có lưới.
- Bắt đầu với bàn trống, hoặc chọn **mẫu sẵn** làm khung (xem 5.6).
- **Gắn chi tiết**:
  1. Chọn chi tiết trong thư viện.
  2. Rê chuột lên một lỗ của chi tiết đã có: lỗ sáng lên, chi tiết mới hiện mờ ở chỗ sẽ gắn.
  3. Bấm để đặt.
  4. Nút **Xoay** (quanh trục lỗ, mỗi lần 90°), **Lật** (đổi mặt), **Đổi lỗ bám** (lỗ nào của chi tiết mới trùng với lỗ được chọn).
  5. Chi tiết đầu tiên đặt thẳng lên bàn.
- **Cố định**: hai chi tiết chỉ được coi là **nối chắc** khi có chốt hoặc trục xuyên qua lỗ trùng nhau của cả hai. Gắn chốt / trục cũng bằng cách bấm vào lỗ. Chi tiết chưa được cố định thì có viền cam và một dòng nhắc "chưa cắm chốt".
- Không cho đặt chồng lên chi tiết khác: kiểm tra va chạm bằng hộp bao, đơn giản.
- Có hoàn tác / làm lại (Ctrl+Z / Ctrl+Y), xoá, nhân đôi, di chuyển lại (chọn chi tiết rồi gắn sang lỗ khác), và đổi màu.
- **Nối dây**: bấm vào động cơ / cảm biến rồi bấm cổng 1–12 trên bộ não, như bước nối dây hiện có. Dây hiện bằng đường cong màu.
- Giới hạn khoảng 400 chi tiết mỗi robot.
- Máy yếu: hình đơn giản, không bóng, không vẽ lỗ chi tiết (vẫn bấm được lỗ).

### 5.3 Máy hiểu robot (phân tích cấu tạo)
- Dựng **đồ thị nối**: chi tiết là đỉnh, chốt / trục xuyên qua lỗ trùng là cạnh. Khối lớn nhất có chứa bộ não là "thân robot"; phần không nối vào thân thì báo "rời ra".
- **Truyền động**: lần theo trục từ trục ra của mỗi động cơ, qua các cặp bánh răng ăn khớp (khoảng cách tâm khớp số răng) và nhông xích, tới bánh xe.
  - Ra **tỉ số truyền** và **đường kính bánh**.
  - Bánh nằm bên trái hay bên phải tâm robot quyết định động cơ đó thuộc bên trái hay bên phải hệ truyền động.
- **Bảng "Kiểm tra robot"**:
  - số động cơ, cổng cắm, bên trái / phải, tỉ số, cỡ bánh;
  - tốc độ tối đa (cm/s) tính từ vòng quay động cơ × tỉ số × chu vi bánh;
  - cảm biến nào có và cắm cổng nào;
  - cảnh báo: chi tiết chưa cố định, động cơ chưa cắm dây, thiếu động cơ một bên, hai bên lệch tốc độ, robot không có bánh chạm đất.
- Kết quả ánh xạ sang thiết bị khối GO:
  - hai bên động cơ thành hệ truyền động;
  - cảm biến màu (optical) thành Eye Sensor;
  - nút đệm hoặc Touch LED thành Bumper / LED Bumper;
  - động cơ thêm (không nối bánh) thành "nam châm / tay kẹp" (khối "kích hoạt").
  - Thiếu thiết bị nào thì khối tương ứng báo lỗi dễ hiểu kiểu "Robot của em chưa có cảm biến màu".

### 5.4 Chạy thử theo cấu tạo
- Nút **"Chạy thử"** trong xưởng mở **sân thử** (sân lưới tự do), với robot em vừa lắp hiện bằng chính mô hình 3D đó (2D thì vẽ hình chiếu từ trên xuống).
- Lái bằng bảng Lái robot hiện có, hoặc chạy chương trình khối của dự án.
- Mô phỏng dùng lại `World`, thêm các hệ số lấy từ phân tích cấu tạo:
  - tốc độ mỗi bên (thay `speedK` một số);
  - lệch giữa hai bên làm robot đi cong;
  - chỉ có một bên thì quay vòng;
  - không có động cơ nối bánh thì robot đứng yên;
  - vị trí cảm biến lấy theo chỗ gắn thật trên robot (Eye Sensor ở mũi hay ở hông);
  - có tay kẹp / nam châm hay không.
- Robot em lắp **chỉ dùng ở sân thử và ở Dự án (sân tự do)**. **Bài học luôn dùng robot chuẩn** để chấm công bằng.
- Nút "Xuất sang VEX IQ" lấy cổng và cỡ bánh, tỉ số từ robot em lắp (nếu đã lắp) như hiện nay.

### 5.5 Robot chuẩn trong bài tập: kiểu VEX IQ
- Thay hình robot kiểu VEX GO Code Base (2D trong `stage.js`, 3D trong `robotView.js`) bằng **robot chuẩn kiểu VEX IQ** do Cố Learn dựng, gồm:
  - khung thanh dầm IQ, 2 động cơ IQ, bộ não IQ có màn hình (giữ màn hình robot của bản beta.21);
  - 4 bánh; cảm biến màu ở mũi, nút đệm phía trước, Touch LED;
  - tay kẹp khi sân có vật.
- Kích thước va chạm và các con số mô phỏng của robot chuẩn **giữ nguyên** để 108 bài và lời giải mẫu vẫn chấm đúng. Chỉ đổi hình.
- Robot chuẩn được dựng bằng chính thư viện linh kiện mới. Nó cũng là "mẫu sẵn" đầu tiên trong xưởng.

### 5.6 Mẫu sẵn và hướng dẫn
- Hướng dẫn lắp từng bước hiện có (21 bước) chuyển sang linh kiện và cách lắp mới, thành mẫu **"Robot chuẩn"**: mỗi bước hiện hình mờ đúng lỗ cần gắn.
- Thêm vài mẫu sẵn để các em sửa tiếp: khung xe 4 bánh, xe có tay nâng, xe bánh xích. *(đề xuất của Claude — để em mới không phải bắt đầu từ bàn trống)*

### 5.7 Lưu
- `progress.robot` (Level 1) đổi sang dạng mới:
  `{ v: 2, robots: [{ id, name, parts: [{ id, type, pos, rot, color }], wires: { partId: port }, updatedAt }] (tối đa 5 robot), active: id, guide: {...} }`
- Bản cũ (`v` không có) tự chuyển sang robot chuẩn kèm cỡ bánh em đã chọn.
- Giới hạn: 400 chi tiết mỗi robot, 5 robot. Toạ độ làm tròn theo nửa lỗ.
- Gộp hai máy: mỗi robot theo `updatedAt` mới hơn.

### 5.8 Hiệu năng
- Mỗi loại linh kiện dùng chung một hình. Chi tiết cùng loại cùng màu vẽ bằng `InstancedMesh`. Lỗ vẽ bằng instancing như bản beta.21.
- Chọn lỗ khi rê chuột: dùng bảng tra không gian theo ô lưới, không bắn tia vào từng lỗ.
- Mức Thấp: vật liệu thường, không bóng, không vẽ lỗ, giới hạn 30 khung hình/giây.

### 5.9 Làm theo đợt (mỗi đợt kiểm thử đầy đủ, đẩy lên GitHub)
1. Định nghĩa linh kiện + lỗ cho khoảng 40 loại; dựng 3D; bàn lắp với bấm vào lỗ để gắn, xoay / lật, chốt cố định, hoàn tác, xoá; lưu `v: 2`.
2. Phân tích cấu tạo + bảng Kiểm tra robot + nối dây.
3. Sân thử chạy theo cấu tạo, lái và chạy chương trình; xuất VEX IQ theo robot em lắp.
4. Robot chuẩn kiểu VEX IQ cho bài tập (2D + 3D) + hướng dẫn lắp mẫu chuẩn + các mẫu sẵn.
5. Bổ sung đủ khoảng 100 loại linh kiện (bánh răng các cỡ, nhông xích, bánh xích, omni, tay cầm…), tối ưu máy yếu.

## 6. Để người làm tự quyết
- Danh sách chính xác ~100 loại linh kiện và kích thước từng loại, theo số đo công khai của bộ VEX IQ thế hệ 2 (bước lỗ 12,7 mm), dựng lại bằng code.
- Hệ số tốc độ động cơ (vòng/phút) và cách quy đổi sang tốc độ mô phỏng, miễn robot chuẩn chạy y như hiện nay.
- Bố cục thư viện, nút xoay / lật, cách hiện lỗ sáng.
- Tên các mẫu sẵn.
