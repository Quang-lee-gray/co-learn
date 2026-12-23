-- Bình luận trong bài tập (bản 2.21.0-beta.16): mỗi bạn bình luận bằng tài khoản của mình dưới mỗi bài (cả 3 level).
-- Không xoá hẳn: tác giả xoá / thầy cô ẩn thì đánh dấu hidden (giữ lại để thầy cô xem khi cần), hidden_by: ai ẩn.
-- Chỉ thêm bảng mới, không đụng dữ liệu đang có; chạy lại an toàn (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS lesson_comments (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  lesson VARCHAR(120) NOT NULL,
  user_id INT NOT NULL,
  body VARCHAR(1000) NOT NULL,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_by INT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY lesson_comments_lesson_idx (lesson, created_at),
  KEY lesson_comments_user_idx (user_id, created_at),
  CONSTRAINT lesson_comments_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
