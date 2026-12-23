-- Cấu trúc cơ sở dữ liệu PostgreSQL của bản 2.2 (trước khi chuyển sang MySQL) — dùng để kiểm thử công cụ chuyển dữ liệu
-- (tests/server.test.mjs). Gộp từ hai migration PostgreSQL cũ 0001_initial.sql + 0002_lesson_locks_and_scores.sql.
-- 0001 — Cấu trúc ban đầu: lớp học, tài khoản, giáo viên phụ trách lớp, phiên đăng nhập, dữ liệu học sinh
-- (tiến độ, bài làm, dự án — kể cả ảnh / âm thanh tự tạo, lưu dạng data URL), nội dung giáo viên soạn, nhật ký.
-- Chỉ tạo mới (IF NOT EXISTS): chạy trên cơ sở dữ liệu đã có không làm mất hay ghi đè dữ liệu.
CREATE TABLE IF NOT EXISTS classes (
  id serial PRIMARY KEY,
  name text NOT NULL,
  level smallint NOT NULL CHECK (level BETWEEN 1 AND 3),
  note text NOT NULL DEFAULT '',
  unlock_all boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS classes_name_key ON classes (lower(name));

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  username text NOT NULL,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  password_hash text NOT NULL,
  level smallint CHECK (level BETWEEN 1 AND 3),
  class_id integer REFERENCES classes(id) ON DELETE SET NULL,
  avatar smallint NOT NULL DEFAULT 0,
  locked boolean NOT NULL DEFAULT false,
  must_change_password boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  created_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (lower(username));
CREATE INDEX IF NOT EXISTS users_class_idx ON users (class_id);
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);

CREATE TABLE IF NOT EXISTS class_teachers (
  class_id integer NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (class_id, teacher_id)
);
CREATE INDEX IF NOT EXISTS class_teachers_teacher_idx ON class_teachers (teacher_id);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  remember boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS user_docs (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level smallint NOT NULL,
  kind text NOT NULL,
  key text NOT NULL,
  data jsonb NOT NULL,
  client_at double precision NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, level, kind, key)
);

CREATE TABLE IF NOT EXISTS content (
  kind text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by integer REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id serial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor_id integer,
  actor_name text NOT NULL DEFAULT '',
  actor_role text NOT NULL DEFAULT '',
  action text NOT NULL,
  target_type text NOT NULL DEFAULT '',
  target_id integer,
  target_name text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS audit_at_idx ON audit_log (at DESC, id DESC);

-- 0002 — Giáo viên mở / khóa từng bài cho lớp; điểm thi đua (mỗi lần được thêm sao / huy hiệu) để xếp hạng theo tháng.
-- An toàn với dữ liệu cũ: chỉ thêm cột / bảng mới; các câu điền dữ liệu chỉ ghi vào cột / bảng vừa tạo và có điều kiện
-- để chạy lại cũng không ghi đè hay nhân đôi.

ALTER TABLE classes ADD COLUMN IF NOT EXISTS unlocked_lessons jsonb NOT NULL DEFAULT '[]'::jsonb;

-- lớp đã có trước khi nâng cấp: bài nào học sinh trong lớp đã hoàn thành thì vẫn mở (bài mới thầy cô mở thêm).
-- Chỉ điền cho lớp còn danh sách trống (không bao giờ ghi đè lựa chọn của giáo viên).
UPDATE classes c SET unlocked_lessons = COALESCE((
  SELECT jsonb_agg(DISTINCT l.key)
  FROM users u
  JOIN user_docs d ON d.user_id = u.id AND d.level = u.level AND d.kind = 'progress' AND d.key = ''
  CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(d.data->'lessons') = 'object' THEN d.data->'lessons' ELSE '{}'::jsonb END) l
  WHERE u.class_id = c.id AND u.role = 'student' AND jsonb_typeof(l.value) = 'object' AND l.value->>'done' = 'true'
), '[]'::jsonb)
WHERE NOT c.unlock_all AND c.unlocked_lessons = '[]'::jsonb;

CREATE TABLE IF NOT EXISTS score_events (
  id bigserial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level smallint NOT NULL,
  kind text NOT NULL CHECK (kind IN ('lesson', 'badge')),
  key text NOT NULL,
  points integer NOT NULL,
  stars smallint NOT NULL DEFAULT 0,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS score_events_at_idx ON score_events (at);
CREATE INDEX IF NOT EXISTS score_events_user_idx ON score_events (user_id, at);

-- điểm đã có trước khi nâng cấp (sao: 10 điểm, huy hiệu: 20 điểm), tính theo thời điểm ghi trong tiến độ.
-- Một câu lệnh duy nhất: điều kiện "bảng điểm còn trống" xét trên cùng một trạng thái cho cả sao lẫn huy hiệu.
INSERT INTO score_events (user_id, level, kind, key, points, stars, at)
SELECT d.user_id, d.level, 'lesson', l.key, (l.value->>'stars')::int * 10, (l.value->>'stars')::int,
  CASE WHEN COALESCE(l.value->>'updatedAt', '') ~ '^[0-9]{10,13}([.][0-9]+)?$' THEN LEAST(now(), to_timestamp((l.value->>'updatedAt')::double precision / 1000)) ELSE now() END
FROM user_docs d
JOIN users u ON u.id = d.user_id AND u.role = 'student'
CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(d.data->'lessons') = 'object' THEN d.data->'lessons' ELSE '{}'::jsonb END) l
WHERE d.kind = 'progress' AND jsonb_typeof(l.value) = 'object' AND COALESCE(l.value->>'stars', '') ~ '^[1-3]$'
  AND NOT EXISTS (SELECT 1 FROM score_events)
UNION ALL
SELECT d.user_id, d.level, 'badge', b.key, 20, 0,
  CASE WHEN b.value ~ '^[0-9]{10,13}([.][0-9]+)?$' THEN LEAST(now(), to_timestamp(b.value::double precision / 1000)) ELSE now() END
FROM user_docs d
JOIN users u ON u.id = d.user_id AND u.role = 'student'
CROSS JOIN LATERAL jsonb_each_text(CASE WHEN jsonb_typeof(d.data->'badges') = 'object' THEN d.data->'badges' ELSE '{}'::jsonb END) b
WHERE d.kind = 'progress'
  AND NOT EXISTS (SELECT 1 FROM score_events);

CREATE TABLE IF NOT EXISTS meta (key text PRIMARY KEY, value text NOT NULL);
