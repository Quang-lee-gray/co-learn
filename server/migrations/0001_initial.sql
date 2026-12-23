-- 0001 — Cấu trúc ban đầu (MySQL 8): lớp học (kèm danh sách bài được mở), tài khoản, giáo viên phụ trách lớp, phiên đăng
-- nhập, dữ liệu học sinh (tiến độ, bài làm, dự án — kể cả ảnh / âm thanh tự tạo, lưu dạng data URL), nội dung giáo viên
-- soạn, nhật ký, điểm thi đua.
-- Chỉ tạo mới (IF NOT EXISTS): chạy trên cơ sở dữ liệu đã có không làm mất hay ghi đè dữ liệu.
-- Chữ: utf8mb4, so sánh không phân biệt hoa / thường nhưng có phân biệt dấu (utf8mb4_0900_as_ci): "lop a" trùng
-- "Lop A" nhưng "Lớp Bà" khác "Lớp Ba". Thời gian: DATETIME(3) theo giờ UTC (máy chủ đặt time_zone = '+00:00').
CREATE TABLE IF NOT EXISTS classes (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  level TINYINT NOT NULL,
  note TEXT NOT NULL DEFAULT (''),
  unlock_all BOOLEAN NOT NULL DEFAULT FALSE,
  unlocked_lessons JSON NOT NULL DEFAULT (JSON_ARRAY()),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY classes_name_key (name),
  CONSTRAINT classes_level_check CHECK (level BETWEEN 1 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL,
  display_name VARCHAR(190) NOT NULL,
  role VARCHAR(10) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  level TINYINT NULL,
  class_id INT NULL,
  avatar SMALLINT NOT NULL DEFAULT 0,
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT NOT NULL DEFAULT (''),
  created_by INT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_login_at DATETIME(3) NULL,
  UNIQUE KEY users_username_key (username),
  KEY users_class_idx (class_id),
  KEY users_role_idx (role),
  CONSTRAINT users_role_check CHECK (role IN ('admin', 'teacher', 'student')),
  CONSTRAINT users_level_check CHECK (level BETWEEN 1 AND 3),
  CONSTRAINT users_class_fk FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE SET NULL,
  CONSTRAINT users_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS class_teachers (
  class_id INT NOT NULL,
  teacher_id INT NOT NULL,
  PRIMARY KEY (class_id, teacher_id),
  KEY class_teachers_teacher_idx (teacher_id),
  CONSTRAINT class_teachers_class_fk FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE CASCADE,
  CONSTRAINT class_teachers_teacher_fk FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id INT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  last_seen_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  remember BOOLEAN NOT NULL DEFAULT FALSE,
  KEY sessions_user_idx (user_id),
  KEY sessions_expires_idx (expires_at),
  CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS user_docs (
  user_id INT NOT NULL,
  level TINYINT NOT NULL,
  kind VARCHAR(20) NOT NULL,
  `key` VARCHAR(120) NOT NULL,
  data JSON NOT NULL,
  client_at DOUBLE NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, level, kind, `key`),
  CONSTRAINT user_docs_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS content (
  kind VARCHAR(20) NOT NULL PRIMARY KEY,
  data JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_by INT NULL,
  CONSTRAINT content_updated_by_fk FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actor_id INT NULL,
  actor_name VARCHAR(255) NOT NULL DEFAULT '',
  actor_role VARCHAR(10) NOT NULL DEFAULT '',
  action VARCHAR(60) NOT NULL,
  target_type VARCHAR(20) NOT NULL DEFAULT '',
  target_id INT NULL,
  target_name VARCHAR(255) NOT NULL DEFAULT '',
  details JSON NOT NULL DEFAULT (JSON_OBJECT()),
  KEY audit_at_idx (at DESC, id DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS score_events (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  level TINYINT NOT NULL,
  kind VARCHAR(10) NOT NULL,
  `key` VARCHAR(120) NOT NULL,
  points INT NOT NULL,
  stars SMALLINT NOT NULL DEFAULT 0,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY score_events_at_idx (at),
  KEY score_events_user_idx (user_id, at),
  CONSTRAINT score_events_kind_check CHECK (kind IN ('lesson', 'badge')),
  CONSTRAINT score_events_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
