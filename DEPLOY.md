# Triển khai RoboNhí (ngắn gọn cho người kỹ thuật)

Hướng dẫn từng bước cho người không chuyên: [HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md).

## 1. Dữ liệu nằm ở đâu

Mọi dữ liệu quan trọng nằm trong **cơ sở dữ liệu MySQL 8**: tài khoản (mật khẩu đã băm scrypt), lớp, tiến độ, điểm thi đua, dự án,
**ảnh / âm thanh học sinh tải lên** (lưu dạng data URL trong dự án), bài và sân giáo viên soạn, nhật ký. Ứng dụng
không ghi file tải lên ra ổ đĩa. Ảnh Docker và thư mục ứng dụng không chứa dữ liệu. Có thể xóa hoặc build lại tùy ý.

| Biến | Ý nghĩa | Ghi chú |
|---|---|---|
| `DATABASE_URL` | Chuỗi kết nối MySQL: `mysql://user:matkhau@may:3306/tencsdl` | VPS: Docker Compose tự đặt, dữ liệu ở volume `robonhi_mysqldata`. Máy ở trung tâm: không đặt thì đọc `data/mysql.env`, không có thì dùng `mysql://root@127.0.0.1:3306/robonhi`. |
| `DATA_DIR` | Thư mục phụ | Bản sao lưu trước khi nâng cấp cấu trúc (`DATA_DIR/backups`), chứng chỉ https nội bộ (`DATA_DIR/tls`), `mysql.env`. Máy ở trung tâm mặc định `data/`. Phải nằm trên ổ bền vững, không phải thư mục tạm. |

Máy chủ **từ chối khởi động** khi `NODE_ENV=production` (hoặc chạy trên Heroku / Cloud Run / Railway / Fly...) mà
thiếu `DATABASE_URL`, khi `DATABASE_URL` không phải chuỗi MySQL, hoặc khi `DATA_DIR` nằm trong thư mục tạm (`server/config.mjs`).
Các biến khác: xem [.env.example](.env.example).

**Máy ở trung tâm (Windows, MySQL đã cài sẵn):** ứng dụng dùng tài khoản MySQL riêng `robonhi` (chỉ có quyền trên các cơ sở
dữ liệu tên bắt đầu bằng `robonhi`), chuỗi kết nối nằm trong `data/mysql.env` — không dùng tài khoản root. Tạo cơ sở dữ liệu
cho máy mới: `CREATE DATABASE robonhi CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;` + tạo tài khoản, cấp quyền
`GRANT ALL ON \`robonhi%\`.* TO 'robonhi'@'localhost'` (máy chủ tự tạo bảng khi khởi động).

## 1b. Chuyển dữ liệu từ bản cũ (PostgreSQL) sang MySQL

`npm run convert` đọc dữ liệu cũ, ghi **một tệp `.sql` chuẩn MySQL** (cấu trúc + toàn bộ dữ liệu; mở / nạp được bằng MySQL
Workbench hoặc `mysql -u USER -p TENCSDL < tep.sql`). Thêm `--import` để nạp luôn vào MySQL của `DATABASE_URL`.
```bash
npm run convert                                   # nguồn: PostgreSQL nhúng ở data/db -> data/robonhi-mysql.sql
npm run convert -- --import                       # ... rồi nạp vào MySQL (data/mysql.env)
npm run convert -- --from-url postgres://robonhi:MATKHAU@127.0.0.1:5432/robonhi --out robonhi.sql   # PostgreSQL thật
```
- Nguồn chỉ được đọc, không bị sửa. Toàn bộ dữ liệu được nạp trong **một giao dịch** (lỗi thì không nạp dòng nào).
- Chỉ nạp vào cơ sở dữ liệu **chưa có tài khoản nào** — không bao giờ trộn hay ghi đè dữ liệu đang có.
- Giữ nguyên mọi thứ: id, mật khẩu (đã băm — đăng nhập như cũ), phiên đăng nhập, thời gian (UTC, đến mili giây), JSON
  (tiến độ, dự án, ảnh / âm thanh), nhật ký, điểm thi đua.

## 2. VPS Linux bằng Docker (cách đang dùng)

Cần: VPS Ubuntu 22.04 / 24.04 hoặc Debian 12, RAM từ 1 GB (nên 2 GB), vào được bằng `root` (hoặc tài khoản có sudo không
mật khẩu); cổng 80, 443 mở ở tường lửa của nhà cung cấp. Tên miền trỏ về IP của VPS nếu muốn có https (ghi âm ở Level 2 cần https).
Không cần cài gì trước trên VPS.

**Một lệnh cho cả lần đầu lẫn mỗi lần cập nhật** — chạy từ máy có mã nguồn (Windows: nhấp đúp `trien-khai-vps.cmd`, hoặc Git Bash):
```bash
bash deploy/upload-to-vps.sh root@IP_VPS                          # chưa có tên miền: http://IP_VPS
DOMAIN=hoc.trungtam.vn bash deploy/upload-to-vps.sh root@IP_VPS   # có tên miền: https tự động (đặt một lần là nhớ)
bash deploy/upload-to-vps.sh --list                               # xem trước những tệp sẽ gửi (không kết nối)
```
Lệnh làm gì:
1. Đăng nhập bằng khóa SSH riêng `~/.ssh/robonhi_vps_ed25519` (chưa có thì tạo). VPS chưa nhận khóa: hỏi mật khẩu VPS
   **một lần** để thêm khóa. Cách khác: dán tệp `.pub` vào ô "SSH key" khi tạo VPS. VPS dùng cổng SSH khác: `SSH_PORT=2222 ...`.
2. Gửi mã nguồn vào `/opt/robonhi.new`. **Không** gửi `data/` (dữ liệu chạy thử, khóa chứng chỉ của máy này), `.env`,
   `node_modules`, `dist`.
3. Chạy `deploy/vps/setup.sh` trên VPS (chạy lại bao nhiêu lần cũng được):
   - Thêm 2 GB swap nếu RAM < 2 GB, để build không thiếu bộ nhớ.
   - Cài Docker nếu chưa có (bộ cài chính thức get.docker.com).
   - Mở cổng 80/443 nếu ufw / firewalld đang bật.
   - Đặt mã mới vào `/opt/robonhi` (bản trước để ở `/opt/robonhi.prev`), giữ nguyên `.env`.
   - Lần đầu: tạo `.env` với `DB_PASSWORD` và `ADMIN_PASSWORD` ngẫu nhiên (chỉ root đọc được), **in mật khẩu admin ra màn hình**.
4. Chạy `deploy/vps/deploy.sh`:
   - Đang chạy bản cũ: sao lưu cơ sở dữ liệu trước. Sao lưu lỗi thì dừng, không đụng tới dữ liệu.
   - Build ảnh, khởi động `db` (MySQL 8.0, ảnh tự dựng ở `deploy/vps/mysql`), `app` (Node 24), `caddy` (https tự động), `backup` (mysqldump hằng ngày).
   - Kiểm tra dữ liệu MySQL nằm trên volume `robonhi_mysqldata`. Không đúng thì dừng ứng dụng, để không mất dữ liệu.
   - VPS còn chạy PostgreSQL của bản cũ: tự chuyển dữ liệu sang MySQL trước (`deploy/vps/pg-to-mysql.sh` — mục dưới).
   - Chờ `/api/health` báo khỏe, thử vào qua Caddy (cổng 80 hoặc https), rồi in địa chỉ truy cập.

Sửa cấu hình sau này (tên miền, sao lưu...): `nano /opt/robonhi/.env` trên VPS, rồi `cd /opt/robonhi && bash deploy/vps/deploy.sh`.

**Tên miền và https.** Chạy `DOMAIN=ten.mien bash deploy/upload-to-vps.sh root@IP_VPS` (đặt một lần, `.env` nhớ). Caddy tự xin
chứng chỉ Let's Encrypt và tự gia hạn; `deploy.sh` kiểm tra cấu hình Caddy trước khi khởi động lại, nên cấu hình sai không làm
hỏng trang đang chạy. Địa chỉ `http://IP_VPS` luôn vào được (biến `PUBLIC_IP`, `upload-to-vps.sh` tự điền), kể cả khi chứng
chỉ đang chờ cấp. Có https thì ghi âm ở Level 2 và chế độ ngoại tuyến (service worker) mới chạy.
- Chưa có tên miền riêng: tên miễn phí `<IP, dấu chấm đổi thành gạch>.sslip.io` (vd `203-0-113-10.sslip.io`) tự trỏ về IP,
  không cần đăng ký. sslip.io không nằm trong Public Suffix List nên mọi người dùng chung hạn mức cấp chứng chỉ của Let's
  Encrypt: lần xin đầu có thể phải chờ (Caddy tự thử lại); gia hạn thì không bị giới hạn này. Tên ở duckdns.org (miễn phí,
  có trong danh sách, cần đăng nhập để tạo) hoặc tên miền riêng thì không gặp vấn đề này.
- Tên miền riêng: tạo bản ghi **A** trỏ về IP của VPS ở nơi quản lý tên miền, đợi vài phút, rồi chạy lại lệnh trên với tên mới.

**Kiểm tra:** `curl http://127.0.0.1:8080/api/health` (trên VPS) · `docker compose ps` · `docker compose logs -f app`

**Sao lưu / khôi phục**
- Tự động: thư mục `BACKUP_DIR` trên VPS (mặc định `/var/backups/robonhi`), giữ `BACKUP_KEEP_DAYS` ngày. `last-success.txt` / `last-failure.txt` cho biết lần chạy gần nhất.
- Nên chép thêm thư mục này sang nơi khác (máy khác, dịch vụ lưu trữ) định kỳ.
- Khôi phục: `bash deploy/vps/restore.sh /var/backups/robonhi/robonhi-....sql.gz`. Lệnh này sao lưu dữ liệu hiện tại trước, rồi mới thay bằng bản cũ.
- **Không** chạy `docker compose down -v`, vì lệnh này xóa volume dữ liệu.

**Vì sao MySQL trên VPS là ảnh tự dựng (`deploy/vps/mysql`).** Ảnh `mysql:8.x` chính thức dựng trên Oracle Linux 9, đòi CPU
hỗ trợ x86-64-v2 (SSE4.2, POPCNT). Nhiều VPS giá rẻ dùng CPU ảo "Common KVM processor" không có các lệnh này: MySQL dừng ngay với
`Fatal glibc error: CPU does not support x86-64-v2`. Ảnh tự dựng dùng MySQL 8.0 của Ubuntu 24.04 (chạy trên mọi CPU x86-64,
Ubuntu vá bảo mật; build lại khi cập nhật). Lần đầu, ảnh tự tạo cơ sở dữ liệu `robonhi`, tài khoản `robonhi` (mật khẩu
`DB_PASSWORD`) và mật khẩu root ngẫu nhiên. Thư mục dữ liệu đã có tệp mà chưa khởi tạo xong (lần đầu bị ngắt) thì MySQL dừng
và báo lỗi, **không** tự xóa: nếu chắc volume `robonhi_mysqldata` không có dữ liệu cần giữ, nhờ người kỹ thuật xử lý bằng tay.

**Chuyển VPS đang chạy bản PostgreSQL sang MySQL** — tự động, chỉ cần chạy lệnh cập nhật thường lệ
`bash deploy/upload-to-vps.sh root@IP_VPS`. `deploy.sh` thấy dịch vụ db còn là PostgreSQL thì gọi `deploy/vps/pg-to-mysql.sh`:
1. Kiểm tra trước (chưa đổi gì): mã của bản cũ ở `/opt/robonhi.prev`, có `DB_PASSWORD`, ổ đĩa còn ≥ 2 GB.
2. Build ảnh mới trong khi bản cũ vẫn chạy (ảnh ứng dụng cũ giữ lại với tên `robonhi:truoc-mysql`).
3. Dừng ứng dụng, sao lưu PostgreSQL (`BACKUP_DIR/truoc-mysql-NGAY-GIO.dump`, định dạng `pg_dump -Fc`), đếm số dòng từng bảng.
4. Xuất dữ liệu sang tệp MySQL `BACKUP_DIR/robonhi-mysql-NGAY-GIO.sql` (`server/convert-to-mysql.mjs`, PostgreSQL chỉ bị đọc).
5. Dừng PostgreSQL, bật MySQL (volume mới `robonhi_mysqldata`, phải còn trống), nạp tệp (toàn bộ dữ liệu trong một giao
   dịch), đối chiếu số dòng từng bảng. Sau đó `deploy.sh` chạy tiếp như mọi lần cập nhật.

Lỗi ở bước 3–5: tự quay về bản cũ (mã cũ về lại `/opt/robonhi`, mã mới để ở `/opt/robonhi.loi-mysql-NGAY-GIO`, PostgreSQL và
ứng dụng cũ chạy lại). Volume PostgreSQL `robonhi_dbdata` **không bao giờ** bị xóa hay sửa — kể cả khi chuyển thành công — để làm
bản dự phòng. Quay lại bằng tay sau khi đã chuyển: `cd /opt/robonhi.prev && docker compose up -d` (PostgreSQL với dữ liệu tại
thời điểm chuyển). Khi chắc không cần nữa mới xóa: `docker volume rm robonhi_dbdata`.

## 3. Migration (thay đổi cấu trúc cơ sở dữ liệu)

- File `server/migrations/NNNN_ten.sql` (cú pháp MySQL), chạy tự động khi máy chủ khởi động, theo thứ tự. MySQL tự kết thúc
  giao dịch khi đổi cấu trúc, nên mỗi file phải chạy lại được an toàn (`IF NOT EXISTS`); lỗi giữa chừng thì file không được ghi
  nhận vào `schema_migrations` và lần sau chạy lại. Có khóa (`GET_LOCK`) để nhiều máy chủ không chạy trùng.
- Chạy riêng / xem trạng thái: `npm run migrate`, `npm run migrate -- --status`. Với Docker: `docker compose run --rm app npm run migrate -- --status`.
- Có `DATA_DIR` (máy ở trung tâm: `data/`): tự sao lưu (`.sql.gz`) vào `DATA_DIR/backups` trước khi chạy migration mới.
- Quy tắc viết migration an toàn (chỉ thêm, không xóa / ghi đè): [server/migrations/README.md](server/migrations/README.md).
  Kiểm thử tự động chặn các lệnh `DROP` / `TRUNCATE` / `DELETE` trong file migration.

## 4. Toàn vẹn dữ liệu khi chạy

- Ghi nhiều bước (tạo tài khoản hàng loạt, đổi mật khẩu + đăng xuất các máy, gộp tiến độ + cộng điểm, sửa lớp...) đều trong
  một giao dịch. Lỗi tạm thời của MySQL (mất kết nối, khởi động lại, khóa chết, chờ khóa quá lâu) thì cả giao dịch được chạy
  lại tối đa 3 lần.
- Gộp tiến độ khóa dòng tài khoản (`SELECT ... FOR UPDATE`): hai máy gửi cùng lúc không mất sao, không cộng điểm hai lần.
- Cơ sở dữ liệu tạm thời không trả lời thì API trả `503`. Máy học sinh giữ hàng đợi thay đổi trong trình duyệt và tự gửi lại (chờ tăng dần, tối đa 1 phút). Dữ liệu bị máy chủ từ chối hẳn được cất lại trên máy (`rn.rejected.*`), không âm thầm mất.
- Tắt máy chủ (`docker compose stop`, SIGTERM): ngừng nhận yêu cầu mới, chờ yêu cầu đang chạy (tối đa 10 giây) rồi mới đóng cơ sở dữ liệu.

## 5. Cách khác

- **Máy ở trung tâm (Windows):** `chay-thu.cmd` — cần Node.js và MySQL 8 trên máy. Chuỗi kết nối trong `data/mysql.env`.
  Khi cập nhật bản mới, đừng xóa thư mục `data/` (chứa `mysql.env`, chứng chỉ https nội bộ, bản sao lưu).
- Dịch vụ MySQL có sẵn (nhà cung cấp hosting / đám mây): đặt `DATABASE_URL=mysql://...` (thêm `?ssl=true` nếu bắt buộc SSL).
