# Migration cơ sở dữ liệu (MySQL 8)

Mỗi file `NNNN_ten.sql` là một bước nâng cấp cấu trúc, chạy **theo thứ tự số** khi máy chủ khởi động (hoặc bằng `npm run migrate`).

Cách chạy (`server/schema.mjs`):
- MySQL **tự kết thúc giao dịch** khi gặp lệnh đổi cấu trúc (`CREATE TABLE`, `ALTER TABLE`...), nên một file không thể "hủy toàn bộ" như giao dịch thường. Thay vào đó, mỗi file phải **chạy lại được an toàn**: lỗi giữa chừng thì file đó **không được ghi nhận** vào bảng `schema_migrations`, lần khởi động sau chạy lại cả file, phần đã tạo được bỏ qua.
- Có khóa (`GET_LOCK('robonhi_migrate')`): hai máy chủ cùng khởi động không chạy migration cùng lúc.
- Có thư mục phụ (`DATA_DIR`, máy ở trung tâm là `data/`): trước khi chạy migration mới trên dữ liệu đã có, máy chủ tự sao lưu toàn bộ (`.sql.gz`) vào `DATA_DIR/backups/`. VPS chạy Docker: `deploy/vps/deploy.sh` sao lưu bằng `mysqldump` trước mỗi lần cập nhật.
- Cơ sở dữ liệu thuộc phiên bản mới hơn ứng dụng (có migration mà ứng dụng không biết) thì máy chủ dừng, không ghi gì.
- File đã chạy mà bị sửa nội dung: máy chủ cảnh báo trong nhật ký (không chạy lại).

Quy tắc khi viết migration mới (kiểm thử `tests/server.test.mjs` tự kiểm tra một phần):
1. **Không sửa file đã phát hành** — muốn thay đổi thì thêm file mới với số tiếp theo.
2. **Chỉ thêm, không xóa:** `CREATE TABLE IF NOT EXISTS ...` (khai báo luôn chỉ mục trong `CREATE TABLE`). Không `DROP`, `TRUNCATE`, `DELETE`, `RENAME`; không `MODIFY` / `CHANGE COLUMN` làm mất dữ liệu.
3. **Thêm cột / chỉ mục vào bảng đã có:** MySQL không có `ADD COLUMN IF NOT EXISTS`, nên mỗi lệnh `ALTER TABLE ... ADD ...` nằm **riêng một file** (chỉ một câu lệnh, có `DEFAULT`): lỗi thì không đổi gì, chạy xong thì được ghi nhận ngay.
4. Đổi tên / đổi cấu trúc: thêm cột mới → điền dữ liệu từ cột cũ → để ứng dụng dùng cột mới; cột cũ giữ lại (dọn sau, khi đã chắc chắn).
5. Câu lệnh điền dữ liệu (`UPDATE` / `INSERT ... SELECT`) chỉ ghi vào cột / bảng vừa thêm và có điều kiện để **chạy lại không ghi đè, không nhân đôi**.
6. Bảng mới: `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci`; thời gian `DATETIME(3)` (giờ UTC); cột tên `key` phải viết trong dấu `` ` ``.
7. Chạy thử trên bản sao dữ liệu thật trước khi triển khai (xem DEPLOY.md — sao lưu / khôi phục).

Dữ liệu của bản cũ dùng PostgreSQL: chuyển sang bằng `npm run convert` (xem DEPLOY.md).
