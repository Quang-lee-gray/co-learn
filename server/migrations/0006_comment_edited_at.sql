-- Sửa bình luận (bản 2.21.0-beta.19): thời điểm sửa gần nhất (NULL = chưa sửa). Chỉ thêm một cột, không đụng dữ liệu đang có.
ALTER TABLE lesson_comments ADD COLUMN edited_at DATETIME(3) NULL DEFAULT NULL;
