-- Góc sức khỏe (bản 2.8): số liệu học – nghỉ của mỗi học sinh theo ngày (ngày trên máy em, YYYY-MM-DD).
-- Chỉ lưu số đếm để làm thống kê chung ở trang Tổng quan; câu trả lời "em thấy thế nào" và kết quả kiểm tra mắt
-- chỉ lưu trên máy của em, không gửi lên đây.
-- learned_sec: số giây đang học; breaks_offered / breaks_done: số lần được nhắc nghỉ / đã nghỉ theo lời nhắc;
-- exercises_done: số lần tự mở "Rèn luyện sức khỏe" / làm động tác. Máy em gửi số cộng dồn trong ngày,
-- máy chủ giữ giá trị lớn nhất (gửi lại nhiều lần không bị cộng trùng).
-- Chỉ thêm bảng mới, không đụng dữ liệu đang có; chạy lại an toàn (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS health_daily (
  user_id INT NOT NULL,
  day DATE NOT NULL,
  learned_sec INT NOT NULL DEFAULT 0,
  breaks_offered SMALLINT NOT NULL DEFAULT 0,
  breaks_done SMALLINT NOT NULL DEFAULT 0,
  exercises_done SMALLINT NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, day),
  KEY health_daily_day_idx (day),
  CONSTRAINT health_daily_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
