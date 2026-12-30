-- Vượt ải theo lớp (bản 2.21.0-beta.24): thầy cô bật / tắt game "Đấu trường Code" cho từng lớp (mặc định bật). Chỉ thêm một cột.
ALTER TABLE classes ADD COLUMN arena_on BOOLEAN NOT NULL DEFAULT TRUE;
