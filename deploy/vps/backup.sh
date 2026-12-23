#!/bin/sh
# Sao lưu MySQL định kỳ (chạy trong dịch vụ "backup" của docker-compose.yml).
# - mysqldump (giao dịch nhất quán, không khóa bảng) nén gzip -> robonhi-NGAY-GIO.sql.gz; ghi vào tệp .tmp rồi mới đổi tên:
#   không có bản dở dang. Khôi phục bằng deploy/vps/restore.sh.
# - Ghi trạng thái: last-success.txt / last-failure.txt; lỗi thì thử lại sau 5 phút.
# - Xóa bản cũ hơn BACKUP_KEEP_DAYS ngày (chỉ các tệp robonhi-*.sql.gz do chính dịch vụ này tạo).
# Biến môi trường: MYSQL_HOST, MYSQL_USER, MYSQL_PWD, MYSQL_DATABASE (docker-compose.yml đặt sẵn).
set -u
# bản sao lưu chứa dữ liệu học sinh: chỉ root đọc được (thư mục 700, tệp 600)
umask 077
DIR=/backups
KEEP=${BACKUP_KEEP_DAYS:-14}
EVERY=$(( ${BACKUP_INTERVAL_HOURS:-24} * 3600 ))
mkdir -p "$DIR"
chmod 700 "$DIR" 2>/dev/null || true
chmod 600 "$DIR"/robonhi-*.sql.gz 2>/dev/null || true

dump() {
  # --single-transaction: ảnh chụp nhất quán (InnoDB) mà không khóa bảng; --no-tablespaces: không cần quyền PROCESS
  mysqldump -h "$MYSQL_HOST" -u "$MYSQL_USER" --single-transaction --quick --no-tablespaces \
    --default-character-set=utf8mb4 --set-gtid-purged=OFF "$MYSQL_DATABASE"
}

echo "[backup] sao lưu mỗi ${BACKUP_INTERVAL_HOURS:-24} giờ vào $DIR, giữ $KEEP ngày"
while true; do
  STAMP=$(date -u +%Y%m%d-%H%M%S)
  FILE="$DIR/robonhi-$STAMP.sql.gz"
  # pipefail không có trong sh: kiểm tra mysqldump qua tệp trạng thái riêng
  if { dump || echo fail > "$FILE.err"; } | gzip > "$FILE.tmp" && [ ! -e "$FILE.err" ] && [ -s "$FILE.tmp" ]; then
    mv "$FILE.tmp" "$FILE"
    echo "$STAMP $FILE" > "$DIR/last-success.txt"
    find "$DIR" -maxdepth 1 -name 'robonhi-*.sql.gz' -mtime +"$KEEP" -delete
    echo "[backup] xong: $FILE ($(du -h "$FILE" | cut -f1))"
    sleep "$EVERY"
  else
    rm -f "$FILE.tmp" "$FILE.err"
    echo "$STAMP" > "$DIR/last-failure.txt"
    echo "[backup] LỖI sao lưu — thử lại sau 5 phút" >&2
    sleep 300
  fi
done
