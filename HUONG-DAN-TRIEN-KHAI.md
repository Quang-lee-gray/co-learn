# Hướng dẫn triển khai RoboNhí

Tài liệu này dành cho người **không chuyên về kỹ thuật**: làm lần lượt từng bước là chạy được.

Laptrinhvui gồm hai phần:
- **Máy chủ**: lưu tài khoản, lớp học, tiến độ và bài làm của học sinh, đồng thời kiểm tra quyền.
- **Trang web**: học sinh và giáo viên mở bằng trình duyệt (Chrome, Edge, Cốc Cốc…). Không cần cài gì trên máy học sinh.

---

## Nên chọn cách nào?

| Cách | Hợp với | Cần chuẩn bị | Chi phí |
|---|---|---|---|
| **A. Một máy tính ở trung tâm** | Học sinh chỉ học tại trung tâm | 1 máy Windows bật trong giờ học | Miễn phí |
| **B. Dịch vụ MySQL có sẵn** | Đã có hosting / đám mây cung cấp MySQL | Chuỗi kết nối MySQL | Tùy nhà cung cấp |
| **C. Máy chủ riêng (VPS) dùng Docker** | Trung tâm có người biết kỹ thuật cơ bản | 1 VPS Linux | Tiền thuê VPS |

Nếu chưa chắc, hãy bắt đầu bằng **cách A** để dùng thử.

---

## A. Chạy trên một máy tính ở trung tâm

### A1. Cài đặt (làm một lần)
1. Vào **https://nodejs.org**, tải bản **LTS** rồi cài: bấm *Next* cho tới *Finish*.
2. Cài **MySQL 8** (https://dev.mysql.com/downloads/installer/ — chọn *Server only*, ghi nhớ mật khẩu root). Máy đã có MySQL thì bỏ qua.
3. Chép cả thư mục RoboNhí vào máy, ví dụ `D:\RoboNhi`. Tạo cơ sở dữ liệu `robonhi` và tài khoản riêng cho ứng dụng (nhờ người kỹ thuật, xem DEPLOY.md mục 1),
   rồi ghi chuỗi kết nối vào tệp `data\mysql.env`: `DATABASE_URL=mysql://robonhi:MATKHAU@127.0.0.1:3306/robonhi`.
4. Nhấp đúp file **`chay-thu.cmd`**. Lần đầu, máy tự cài thêm vài gói. Bước này cần Internet và mất khoảng 1 phút.

### A2. Thiết lập lần đầu
1. Một **cửa sổ màu đen** hiện ra. Đây là máy chủ. Trong cửa sổ có dòng:
   ```
   LẦN ĐẦU SỬ DỤNG — MÃ THIẾT LẬP:  482913
   ```
2. Trình duyệt tự mở `http://localhost:8080` với màn **Thiết lập lần đầu**.
3. Nhập **mã thiết lập**, họ tên, tên đăng nhập và mật khẩu (ít nhất 8 ký tự), rồi bấm **Tạo tài khoản quản trị**.
4. Bạn đang ở **Bảng quản lý**. Làm lần lượt:
   - **Lớp học → Tạo lớp**: đặt tên lớp và chọn level (1 – Robotics, 2 – Scratch, 3 – Python).
   - **Giáo viên → Thêm giáo viên**: đánh dấu các lớp người đó phụ trách. Đưa cho giáo viên tên đăng nhập và mật khẩu tạm; lần đầu đăng nhập, giáo viên sẽ được yêu cầu đặt mật khẩu mới.
   - **Học sinh → Thêm học sinh**, hoặc **Nhập từ Excel / CSV** để tạo cả lớp một lần, rồi **In thẻ đăng nhập**.
   - **Lớp học → Mở / khóa bài**: chọn những bài học sinh lớp đó được làm (lớp mới chưa mở bài nào). Giáo viên phụ trách lớp cũng tự làm được việc này, ví dụ mở thêm bài mỗi buổi học.
5. Học sinh đăng nhập là vào thẳng giao diện của level mình: Level 1 – Robotics (robot + khối lệnh), Level 2 – Scratch (sân khấu, nhân vật), Level 3 – Python (robot + code Python). Giáo viên và admin chọn level ngay trên trang chủ (**Xem giao diện học sinh**) để xem trước bài của từng level.

> Mã thiết lập chỉ dùng được một lần, cho tới khi tài khoản quản trị đầu tiên được tạo. Đừng gửi mã này cho người khác.

### A3. Hằng ngày
- Mở máy chủ: nhấp đúp `chay-thu.cmd`, rồi **giữ cửa sổ đen mở** trong giờ học. Đóng cửa sổ là tắt máy chủ.
- Máy học sinh cùng mạng (Wi-Fi hoặc mạng dây của trung tâm): mở trình duyệt và gõ địa chỉ ở dòng **"Máy khác cùng mạng"** trong cửa sổ đen, ví dụ `http://192.168.1.24:8080`.
- Lần đầu chạy, nếu Windows hỏi về **tường lửa**, hãy chọn **Cho phép** (mạng riêng / Private).
- Nên đặt **địa chỉ IP cố định** cho máy chủ để địa chỉ in trên thẻ không bị đổi. Nhờ người quản lý mạng, hoặc đặt trong cấu hình bộ phát Wi-Fi.
- Muốn máy chủ tự chạy khi bật máy: bấm `Win + R`, gõ `shell:startup`, rồi đặt một lối tắt (shortcut) tới `chay-thu.cmd` vào thư mục vừa mở.
- **Ghi âm ở Level 2 (Scratch):** trình duyệt chỉ cho dùng micro trên địa chỉ `https://` hoặc ngay trên máy chủ (`localhost`). Máy học sinh hãy dùng địa chỉ **https** ở mục A3b bên dưới. Mở bằng `http://192.168…:8080` thì vẫn học bình thường nhưng không ghi âm được (ứng dụng báo rõ, em vẫn tải file âm thanh lên được).

### A4. Sao lưu và khôi phục
Tài khoản, tiến độ, dự án nằm trong cơ sở dữ liệu **MySQL** `robonhi` trên máy. Thư mục **`data`** bên cạnh `chay-thu.cmd` giữ chuỗi kết nối (`mysql.env`), chứng chỉ https nội bộ và các bản sao lưu. Khi cập nhật bản mới, **chép đè** các file của ứng dụng và giữ nguyên thư mục `data`. Mỗi lần bản mới cần nâng cấp cơ sở dữ liệu, máy chủ tự sao lưu trước vào `data\backups` (tệp `.sql.gz`).
- **Sao lưu:** mở *MySQL Workbench* → *Server → Data Export* → chọn `robonhi` → *Export to Self-Contained File*; hoặc dòng lệnh `mysqldump -u robonhi -p robonhi > robonhi.sql`. Chép tệp đó cùng thư mục `data` sang USB / ổ khác. Nên làm mỗi tuần.
- **Khôi phục:** đóng máy chủ, nạp tệp sao lưu vào cơ sở dữ liệu `robonhi` (*Data Import* trong Workbench, hoặc `mysql -u robonhi -p robonhi < robonhi.sql`), rồi mở lại `chay-thu.cmd`.
- **Dữ liệu của bản cũ (trước khi chuyển sang MySQL):** chạy `npm run convert -- --import` trong thư mục RoboNhí — dữ liệu cũ trong `data\db` được chuyển vào MySQL (tệp `data\robonhi-mysql.sql` được giữ lại). Thư mục `data\db` không bị sửa.

### A3b. Địa chỉ https trong mạng nội bộ (để ghi âm, dùng được khi rớt mạng)
Máy chủ ở trung tâm mở thêm một địa chỉ **https**, in ở dòng **"Có ghi âm (https)"** trong cửa sổ đen, ví dụ `https://192.168.1.24:8443`. Trên địa chỉ này, máy học sinh **ghi âm được** (Level 2) và **vẫn làm bài khi rớt mạng** (chế độ ngoại tuyến).

Chứng chỉ của địa chỉ này do chính máy chủ tạo ra ("chứng chỉ gốc của trung tâm"), nên **lần đầu trình duyệt sẽ cảnh báo** "Kết nối không riêng tư". Có hai cách:

1. **Cài chứng chỉ của trung tâm một lần trên mỗi máy học sinh (nên làm).** Tải file ở dòng **"Chứng chỉ để cài"** trong cửa sổ đen, ví dụ `http://192.168.1.24:8080/chung-chi-robonhi.crt` (file này cũng nằm ở `data/tls/ca-cert.pem` trên máy chủ). Sau đó:
   - **Windows (Edge, Chrome):** nhấp đúp file → **Install Certificate…** (Cài đặt chứng chỉ) → chọn **Local Machine** → **Place all certificates in the following store** → **Browse** → **Trusted Root Certification Authorities** (Tổ chức cấp chứng chỉ gốc tin cậy) → Next → Finish. Đóng hẳn trình duyệt rồi mở lại.
   - **Chromebook:** Cài đặt → Quyền riêng tư và bảo mật → Bảo mật → **Quản lý chứng chỉ** → thẻ **Tổ chức phát hành** → **Nhập** → chọn file → đánh dấu **Tin cậy chứng chỉ này để nhận dạng trang web**. Chromebook do trường quản lý: nhờ người quản trị Google Admin đẩy chứng chỉ xuống cả lớp.
   - **Máy tính bảng Android:** Cài đặt → Bảo mật → Mã hóa và thông tin xác thực → **Cài đặt chứng chỉ** → **Chứng chỉ CA** → chọn file.
   - **iPad / iPhone:** mở link tải bằng Safari → Cài đặt → Cài đặt chung → **Quản lý VPN & thiết bị** → cài hồ sơ; rồi Cài đặt chung → Giới thiệu → **Cài đặt tin cậy chứng nhận** → bật tin cậy cho chứng chỉ RoboNhí.
   - **macOS:** nhấp đúp file → Keychain Access (Hệ thống) → mở chứng chỉ → mục Trust → **Always Trust**.
2. **Hoặc bỏ qua cảnh báo:** bấm **Nâng cao** → **Tiếp tục truy cập …** (mỗi trình duyệt làm một lần).

Những điều cần biết:
- Chứng chỉ của trung tâm **chỉ có hiệu lực cho địa chỉ mạng nội bộ** (10.x, 172.16–31.x, 192.168.x…) và `localhost`, nên không thể dùng để giả mạo bất kỳ trang web nào trên Internet, kể cả khi bị lộ.
- Thư mục `data/tls` chứa khóa riêng của chứng chỉ: đừng chia sẻ thư mục `data` cho người ngoài (nó cũng chứa tài khoản học sinh). Sao lưu `data` như bình thường là sao lưu cả chứng chỉ.
- Máy chủ đổi địa chỉ IP: lúc khởi động, máy chủ tự làm chứng chỉ mới cho địa chỉ mới; máy học sinh **không phải cài lại**. Chỉ khi xóa thư mục `data/tls` thì phải cài lại chứng chỉ mới.
- **In thẻ đăng nhập** khi đang mở bằng địa chỉ https thì thẻ ghi địa chỉ https.
- Tường lửa Windows hỏi lần đầu: chọn **Cho phép** (cổng 8443).
- Không cần https nội bộ: đặt biến `HTTPS_PORT=0` (hoặc thêm `--https-port 0` vào dòng `node server\main.mjs` trong `chay-thu.cmd`).

> Mở bằng địa chỉ `http://` (cổng 8080) thì trình duyệt **không bật chế độ ngoại tuyến** và không cho ghi âm; khi có mạng thì mọi phần khác vẫn dùng bình thường.

---

## B. Dùng dịch vụ MySQL có sẵn (hosting / đám mây)

Nếu đã có MySQL ở nhà cung cấp hosting hoặc đám mây: tạo cơ sở dữ liệu (bảng mã `utf8mb4`), chép **chuỗi kết nối** vào biến
`DATABASE_URL` dạng `mysql://user:matkhau@may:3306/tencsdl` (thêm `?ssl=true` nếu nhà cung cấp bắt buộc SSL) cho máy chủ Node
(`NODE_ENV=production`, `TRUST_PROXY=1` khi chạy sau https). Máy chủ tự tạo bảng ở lần chạy đầu. Chi tiết: [DEPLOY.md](DEPLOY.md).

---

## C. Máy chủ riêng (VPS Linux) dùng Docker

Bộ cấu hình có sẵn: MySQL 8.0 (dữ liệu ở volume riêng, không mất khi cập nhật), Caddy (tự có https khi có tên miền), sao lưu tự động mỗi ngày. Chi tiết kỹ thuật: [DEPLOY.md](DEPLOY.md).

1. **Thuê VPS:** Ubuntu 22.04 hoặc 24.04, RAM từ 1 GB (nên 2 GB), ổ từ 20 GB. Không cần cài gì thêm lên VPS. Nếu nhà cung cấp có tường lửa riêng, mở cổng 80 và 443.
2. (Nên có) **trỏ tên miền**, ví dụ `hoc.trungtam.vn`, về địa chỉ IP của VPS (bản ghi A). Có tên miền thì có https, và học sinh mới ghi âm được ở Level 2. Chưa có tên miền riêng thì dùng tên miễn phí `<IP, dấu chấm đổi thành gạch>.sslip.io` (ví dụ `203-0-113-10.sslip.io`): không cần đăng ký, nhập tên đó ở bước 3 là có https. Địa chỉ `http://IP` vẫn luôn vào được.
3. Trên máy có thư mục RoboNhí (cần [Git for Windows](https://git-scm.com/download/win)): **nhấp đúp `trien-khai-vps.cmd`**. Nhập `root@IP_VPS`, rồi tên miền (chưa có thì bấm Enter).
   - Lần đầu, nếu được hỏi mật khẩu, nhập mật khẩu VPS một lần để máy này được cấp quyền. Những lần sau không hỏi nữa.
   - Lệnh tự cài Docker lên VPS, tự tạo mật khẩu, chạy ứng dụng và sao lưu. Lần đầu mất khoảng 5–10 phút.
4. Cuối cùng màn hình hiện **địa chỉ truy cập** và **mật khẩu admin**. Mật khẩu chỉ hiện ở lần đầu; nó cũng được lưu trong `/opt/robonhi/.env` trên VPS. Đăng nhập rồi đổi mật khẩu.
5. **Cập nhật bản mới:** nhấp đúp `trien-khai-vps.cmd` lần nữa. Lệnh tự sao lưu dữ liệu trước khi cập nhật; sao lưu lỗi thì dừng, không đụng tới dữ liệu.
6. **Sao lưu:** tự động mỗi ngày vào `/var/backups/robonhi` trên VPS, giữ 14 ngày. Nên chép thư mục này về máy khác định kỳ. Khôi phục: `bash deploy/vps/restore.sh <tệp .dump>`.

> Đừng chạy `docker compose down -v` trên máy chủ thật: chữ `-v` xóa luôn dữ liệu.

---

## Biến môi trường (cấu hình)

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `PORT` | Cổng của máy chủ | `8080` |
| `HTTPS_PORT` | Cổng https trong mạng nội bộ (cách A, để ghi âm và dùng ngoại tuyến); `0` = tắt | `8443` |
| `DATABASE_URL` | Chuỗi kết nối MySQL `mysql://user:matkhau@may:3306/tencsdl` | máy ở trung tâm: `data/mysql.env`, không có thì `mysql://root@127.0.0.1:3306/robonhi` |
| `DATABASE_SSL` | `1` = kết nối MySQL qua SSL | tắt |
| `DATA_DIR` | Thư mục phụ (`mysql.env`, chứng chỉ https nội bộ, bản sao lưu). Không được là thư mục tạm | `./data` (máy ở trung tâm) |
| `NODE_ENV` | `production` = máy chủ thật: bắt buộc có `DATABASE_URL`, nếu không sẽ từ chối chạy | — |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Tạo sẵn tài khoản quản trị ở lần chạy đầu (thay cho mã thiết lập) | — |
| `SETUP_CODE` | Đặt sẵn mã thiết lập thay vì để máy tạo ngẫu nhiên | ngẫu nhiên |
| `ADMIN_RESET_PASSWORD` | Đặt lại mật khẩu cho `ADMIN_USERNAME` (xem phần Quên mật khẩu) | — |
| `TRUST_PROXY` | `1` khi chạy sau reverse proxy / dịch vụ đám mây có HTTPS | tắt |
| `COOKIE_SECURE` | `auto` / `always` / `never`: cookie đăng nhập chỉ gửi qua HTTPS | `auto` |

---

## Bảo mật: những điều nên làm
- Đổi mật khẩu quản trị ngay sau khi tạo. Mỗi giáo viên dùng tài khoản riêng.
- Đưa lên Internet thì **bắt buộc dùng HTTPS** (cách B tự có; cách C dùng Caddy hoặc Nginx).
- Học sinh nghỉ học: **Khóa** tài khoản thay vì xóa, để tiến độ vẫn còn. Xóa là mất vĩnh viễn.
- Mật khẩu được lưu dạng **băm** (scrypt), nên không ai đọc lại được, kể cả quản trị viên. Quên thì **đặt lại** và in thẻ mới.
- Mọi quyền được kiểm tra ở máy chủ: giáo viên không xem hay sửa được học sinh của lớp khác, kể cả khi cố gọi thẳng máy chủ.
- **Nhật ký** (Bảng quản lý → Nhật ký) ghi ai đã tạo, sửa, khóa, đặt lại mật khẩu hay xóa tài khoản nào, và ai đã mở / khóa bài nào cho lớp nào.
- Khóa bài được kiểm tra ở máy chủ: học sinh gửi thẳng kết quả của bài chưa mở thì máy chủ không ghi sao, không tính điểm.

---

## Câu hỏi thường gặp

**Học sinh không mở được bài học (thấy ổ khóa, nhắc "thầy cô chưa mở")?** Bài học do thầy cô mở cho từng lớp: vào **Bảng quản lý → Lớp học → Mở / khóa bài** của lớp đó, đánh dấu bài (hoặc cả chương), bấm **Lưu**. Học sinh đang mở trang chủ sẽ thấy bài sáng lên sau ít giây (hoặc bấm vào bài là vào được ngay). Muốn mở mọi bài: đánh dấu **Mở hết bài cho học sinh lớp này**. Học sinh chưa được xếp vào lớp nào thì chưa có bài nào được mở.

**Bảng xếp hạng tính điểm thế nào?** Mỗi sao mới +10 điểm, mỗi huy hiệu mới +20 điểm, tính trong từng tháng theo giờ Việt Nam; ngày 1 hằng tháng bảng bắt đầu lại từ 0, các tháng trước vẫn xem lại được. Bằng điểm thì bạn nào đạt trước xếp trên. Chỉ bài thầy cô đã mở mới được tính điểm. Tài khoản đang bị khóa không hiện trên bảng.

**Vừa cập nhật lên bản mới, học sinh thấy nhiều bài bị khóa?** Từ bản 2.1, bài học do thầy cô mở cho từng lớp (không còn tự mở dần). Khi nâng cấp, lớp đã có vẫn giữ mở những bài học sinh trong lớp đã làm xong; các bài tiếp theo thầy cô mở thêm ở **Lớp học → Mở / khóa bài**.

**Bấm nút 3D không được, hoặc 3D chạy giật?** Góc nhìn 3D cần trình duyệt hỗ trợ đồ họa 3D (WebGL) — Chrome, Edge, Chromebook và máy tính bảng đời mới đều có. Máy không hỗ trợ thì ứng dụng báo và giữ sân 2D. Lần đầu bấm 3D, máy tải thêm khoảng 0,5 MB (cần mạng); những lần sau dùng được cả khi mất mạng. Máy yếu bị giật: bấm lại nút **3D** để về sân 2D — bài làm, chấm sao không thay đổi. Ở sân khấu Level 2, nhân vật hiện thành khối 3D; muốn xem kỹ một nhân vật thì **nhấp đúp vào nhân vật** (hoặc bấm nút hình tâm ngắm) rồi kéo chuột để xoay quanh. Ở sân robot, góc **Ngắm robot** cho xem robot từ sát gần.

**Học sinh quên mật khẩu?** Giáo viên vào **Học sinh**, bấm nút chìa khóa (Đặt lại mật khẩu) rồi in thẻ mới.

**Giáo viên quên mật khẩu?** Quản trị viên vào **Giáo viên** và đặt lại. Giáo viên sẽ được yêu cầu đặt mật khẩu mới khi đăng nhập.

**Quản trị viên quên mật khẩu (và không còn quản trị viên nào khác)?**
- *Cách A:* đóng cửa sổ máy chủ. Mở cửa sổ lệnh trong thư mục RoboNhí (gõ `cmd` vào thanh địa chỉ của thư mục rồi Enter), rồi chạy:
  `node server/reset-password.mjs admin`
  (thay `admin` bằng tên đăng nhập của bạn). Lệnh in ra mật khẩu mới. Mở lại `chay-thu.cmd` rồi đăng nhập.
- *Cách B / C:* thêm biến `ADMIN_USERNAME=<tên đăng nhập>` và `ADMIN_RESET_PASSWORD=<mật khẩu tạm>`, rồi khởi động lại dịch vụ. Đăng nhập bằng mật khẩu tạm, đặt mật khẩu mới, rồi **xóa biến `ADMIN_RESET_PASSWORD`**.
- *VPS (cách C), không cần sửa `.env`:* đăng nhập VPS rồi chạy `cd /opt/robonhi && docker compose exec app node server/reset-password.mjs admin` (đặt lại mật khẩu).

**Cần thêm một tài khoản quản trị từ máy chủ?** Chạy `node server/create-admin.mjs <tên đăng nhập> "Tên hiển thị"` (máy ở trung tâm, trong thư mục RoboNhí),
hoặc trên VPS: `cd /opt/robonhi && docker compose exec app node server/create-admin.mjs <tên đăng nhập> "Tên hiển thị"`. Lệnh in ra mật khẩu
tạm (hoặc ghi mật khẩu vào cuối lệnh); lần đăng nhập đầu sẽ được yêu cầu đặt mật khẩu mới. Tên đăng nhập đã có thì lệnh từ chối, không ghi đè.

**Máy học sinh không vào được địa chỉ của máy chủ?**
- Hai máy phải cùng mạng.
- Cửa sổ đen của máy chủ phải đang mở.
- Tường lửa Windows phải cho phép Node.js.
- Địa chỉ IP của máy chủ có thể đã đổi: xem lại dòng "Máy khác cùng mạng" trong cửa sổ đen.

**Cửa sổ đen báo "Cổng 8080 đang bận"?** Máy chủ đã chạy ở một cửa sổ khác: dùng cửa sổ đó. Nếu muốn đổi cổng, mở `chay-thu.cmd` bằng Notepad và đổi dòng `node server\main.mjs --open` thành `node server\main.mjs --open --port 8090`.

**Chuyển dữ liệu từ máy ở trung tâm lên VPS / đám mây?** Xuất cơ sở dữ liệu `robonhi` ra tệp `.sql` (Workbench *Data Export* hoặc `mysqldump`), rồi nạp vào MySQL bên kia khi nó còn trống (xem DEPLOY.md).

**Cửa sổ đen báo "Access denied" hoặc "ECONNREFUSED"?** MySQL chưa chạy (mở *Services* của Windows, bật *MySQL80*) hoặc chuỗi kết nối trong `data\mysql.env` sai tài khoản / mật khẩu.
