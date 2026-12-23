-- Lần chạy bài học (bản 2.21.0-beta.10): mỗi lần học sinh bấm Chạy một bài Level 1 và được chấm, máy em gửi một dòng —
-- đường đi của robot (đã thu gọn), thời gian, số lệnh, va chạm, kết quả, code đã chạy, nhật ký "hộp đen".
-- Dùng cho: "bóng ma" (đua với lần tốt nhất của mình / của bạn cùng lớp), thầy cô xem lại quá trình giải bài,
-- gom các bài sai giống nhau. client_id do máy em tạo: gửi lại (mất mạng, bấm lại) không bị ghi trùng.
-- duration_ds: thời gian chạy tính bằng phần mười giây. signature: dấu hiệu lỗi (để gom bài sai giống nhau).
-- Chỉ thêm bảng mới, không đụng dữ liệu đang có; chạy lại an toàn (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS lesson_runs (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  client_id VARCHAR(40) NOT NULL,
  level TINYINT NOT NULL,
  lesson VARCHAR(120) NOT NULL,
  variant TINYINT NOT NULL DEFAULT 0,
  mode VARCHAR(10) NOT NULL DEFAULT 'blocks',
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  stars TINYINT NOT NULL DEFAULT 0,
  duration_ds INT NOT NULL DEFAULT 0,
  commands INT NOT NULL DEFAULT 0,
  collisions SMALLINT NOT NULL DEFAULT 0,
  signature VARCHAR(120) NOT NULL DEFAULT '',
  code MEDIUMTEXT NOT NULL,
  path JSON NOT NULL,
  summary JSON NOT NULL,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY lesson_runs_client_uk (user_id, client_id),
  KEY lesson_runs_user_lesson_idx (user_id, lesson, at),
  KEY lesson_runs_lesson_idx (lesson, variant, passed, duration_ds),
  CONSTRAINT lesson_runs_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
