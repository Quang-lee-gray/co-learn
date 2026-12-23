-- Lượt làm bài (bản 2.5): mỗi lần học sinh bấm Chạy / kiểm tra một bài học được ghi một dòng (gộp theo mỗi lần đồng bộ),
-- giờ của máy chủ — dùng cho trang Tổng quan (lượt làm bài theo ngày, lượt làm gần đây, bài được làm nhiều nhất).
-- attempts: số lượt mới trong lần đồng bộ này; stars / passed: kết quả tốt nhất của bài tới thời điểm đó.
-- Chỉ thêm bảng mới, không đụng dữ liệu đang có; chạy lại an toàn (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS lesson_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  level TINYINT NOT NULL,
  lesson VARCHAR(120) NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 1,
  stars TINYINT NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY lesson_attempts_at_idx (at),
  KEY lesson_attempts_user_idx (user_id, at),
  KEY lesson_attempts_lesson_idx (lesson, at),
  CONSTRAINT lesson_attempts_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
