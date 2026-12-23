#!/usr/bin/env bash
# Khôi phục cơ sở dữ liệu MySQL từ một bản sao lưu (.sql.gz của dịch vụ backup / deploy.sh, hoặc .sql). Chạy trong thư mục dự án:
#   bash deploy/vps/restore.sh /var/backups/robonhi/robonhi-20261120-020000.sql.gz
# Trước khi khôi phục, dữ liệu hiện tại được sao lưu thêm một bản (robonhi-truoc-khoi-phuc-*.sql.gz).
set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=deploy/vps/lib.sh
. deploy/vps/lib.sh
FILE=${1:?Dùng: bash deploy/vps/restore.sh <tệp .sql.gz hoặc .sql>}
[ -s "$FILE" ] || die "Không thấy tệp $FILE"

echo "Toàn bộ dữ liệu hiện tại sẽ được thay bằng: $FILE"
read -r -p "Gõ KHOIPHUC để tiếp tục: " ans
[ "$ans" = KHOIPHUC ] || { echo "Đã hủy."; exit 1; }
APP_PORT=$(envget APP_PORT); APP_PORT=${APP_PORT:-8080}

docker compose up -d db backup
echo "==> Sao lưu dữ liệu hiện tại..."
docker compose exec -T backup sh -c 'umask 077; f=/backups/robonhi-truoc-khoi-phuc-$(date -u +%Y%m%d-%H%M%S).sql.gz; mysqldump -h "$MYSQL_HOST" -u "$MYSQL_USER" --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE" | gzip > "$f.tmp" && [ -s "$f.tmp" ] && mv "$f.tmp" "$f" && echo "    $f"' \
  || die "Không sao lưu được dữ liệu hiện tại — dừng, chưa khôi phục gì."
echo "==> Dừng ứng dụng, khôi phục..."
docker compose stop app
# tệp sao lưu có DROP TABLE + CREATE TABLE cho từng bảng: nạp vào là thay toàn bộ dữ liệu
case "$FILE" in
  *.gz) gzip -dc "$FILE" ;;
  *) cat "$FILE" ;;
esac | docker compose exec -T backup sh -c 'mysql -h "$MYSQL_HOST" -u "$MYSQL_USER" --default-character-set=utf8mb4 "$MYSQL_DATABASE"'
docker compose start app
echo "==> Chờ ứng dụng khởi động..."
if curl -fsS --retry 30 --retry-delay 2 --retry-all-errors "http://127.0.0.1:${APP_PORT}/api/health"; then echo; echo "Xong."
else die "Ứng dụng chưa trả lời — xem: docker compose logs app"; fi
