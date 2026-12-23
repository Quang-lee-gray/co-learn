#!/usr/bin/env bash
# Chuyển VPS đang chạy bản cũ (PostgreSQL) sang MySQL — deploy.sh tự gọi khi thấy dịch vụ db còn là postgres.
# Chạy trong thư mục mã MỚI; mã cũ phải nằm ở <thư mục>.prev (setup.sh / upload-to-vps.sh tự để như vậy).
#   1. Kiểm tra trước (chưa đổi gì): mã cũ ở .prev là bản PostgreSQL, có DB_PASSWORD, đủ chỗ trống trên ổ đĩa.
#   2. Build ảnh mới trong khi bản cũ vẫn chạy (ảnh cũ được giữ lại với tên robonhi:truoc-mysql).
#   3. Dừng ứng dụng (không còn ghi dữ liệu), sao lưu PostgreSQL (pg_dump), đếm số dòng từng bảng.
#   4. Xuất dữ liệu sang tệp .sql chuẩn MySQL (server/convert-to-mysql.mjs của bản mới; PostgreSQL chỉ bị đọc).
#   5. Dừng PostgreSQL, bật MySQL (volume mới robonhi_mysqldata), nạp tệp (toàn bộ dữ liệu trong một giao dịch),
#      đối chiếu số dòng từng bảng với PostgreSQL.
# Lỗi ở bước 3–5: tự quay về bản cũ (mã cũ, PostgreSQL, ứng dụng cũ) — volume PostgreSQL robonhi_dbdata KHÔNG bao giờ
# bị xóa hay sửa, kể cả khi chuyển thành công (giữ làm bản dự phòng; xóa bằng tay khi chắc chắn không cần nữa).
set -Eeuo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=deploy/vps/lib.sh
. deploy/vps/lib.sh

DEST=$(pwd)
PREV="$DEST.prev"
TS=$(date -u +%Y%m%d-%H%M%S)
B=$(envget BACKUP_DIR); B=${B:-/var/backups/robonhi}
PW=$(envget DB_PASSWORD)
TABLES="users classes class_teachers sessions user_docs content audit_log score_events"

# ------------------------------------------------------------------ 1. Kiểm tra trước — chưa đổi gì
[ -n "$PW" ] || die "Thiếu DB_PASSWORD trong .env."
printf '%s' "$PW" | grep -Eq '^[A-Za-z0-9._~-]+$' || die "DB_PASSWORD chỉ được gồm chữ, số và . _ ~ - (dùng trong chuỗi kết nối)."
[ -f "$PREV/docker-compose.yml" ] && grep -Eq '^\s+image:\s*postgres' "$PREV/docker-compose.yml" \
  || die "Không thấy mã của bản PostgreSQL cũ ở $PREV (cần để quay lại nếu lỗi) — chưa đổi gì. Hãy cập nhật bằng deploy/upload-to-vps.sh."
pgc=$(docker compose ps -q --status running db)
[ -n "$pgc" ] || die "PostgreSQL của bản cũ không chạy — chưa đổi gì."
case "$(docker inspect -f '{{.Config.Image}}' "$pgc")" in postgres*) ;; *) die "Dịch vụ db không phải PostgreSQL — không cần chuyển." ;; esac
NET=$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$pgc" | awk '{print $1}')
free_mb=$(df -Pm "$B" | awk 'NR==2 {print $4}')
[ "${free_mb:-0}" -ge 2048 ] || die "Ổ đĩa còn ${free_mb} MB — cần ít nhất 2 GB trống để chuyển (ảnh MySQL + sao lưu)."
mkdir -p "$B"; chmod 700 "$B" 2>/dev/null || true
umask 077

say "Chuyển cơ sở dữ liệu PostgreSQL -> MySQL (bản cũ ở $PREV)"
say "Build ảnh mới (bản cũ vẫn chạy)..."
old_img=$(docker inspect -f '{{.Image}}' "$(docker compose ps -q app)" 2>/dev/null || true)
[ -z "$old_img" ] || docker tag "$old_img" robonhi:truoc-mysql
docker compose build --pull app db

# ------------------------------------------------------------------ quay lại bản cũ khi lỗi
rollback() {
  local code=$?
  trap - ERR INT TERM
  echo >&2
  echo "LỖI khi chuyển sang MySQL (mã $code) — quay về bản cũ (PostgreSQL)..." >&2
  docker compose stop app backup db >/dev/null 2>&1 || true
  [ -z "$old_img" ] || docker tag robonhi:truoc-mysql robonhi:latest || true
  # mã cũ về lại chỗ cũ; đổi tên không được thì vẫn khởi động từ thư mục mã cũ (không bao giờ từ mã mới)
  mv "$DEST" "$DEST.loi-mysql-$TS" && mv "$PREV" "$DEST" || true
  if [ -d "$PREV" ]; then cd "$PREV"; else cd "$DEST"; fi
  if grep -Eq '^\s+image:\s*postgres' docker-compose.yml && docker compose up -d >&2; then
    echo "Đã quay về bản cũ: mã ở $DEST, mã mới (lỗi) để ở $DEST.loi-mysql-$TS. Dữ liệu PostgreSQL không bị thay đổi." >&2
  else
    echo "KHÔNG tự quay lại được — chạy tay: cd $DEST && docker compose up -d   (dữ liệu PostgreSQL vẫn nguyên)" >&2
  fi
  exit 1
}
trap rollback ERR INT TERM

# ------------------------------------------------------------------ 3. Dừng ứng dụng, sao lưu, đếm
say "Dừng ứng dụng (không còn ghi dữ liệu)..."
docker compose stop app
say "Sao lưu PostgreSQL..."
dump="$B/truoc-mysql-$TS.dump"
docker exec "$pgc" pg_dump -U robonhi -Fc robonhi > "$dump.tmp"
[ -s "$dump.tmp" ]
mv "$dump.tmp" "$dump"
echo "    $dump"
pg_counts=''
for t in $TABLES; do
  n=$(docker exec "$pgc" psql -U robonhi -d robonhi -At -c "SELECT count(*) FROM $t" 2>/dev/null || echo 0)
  pg_counts="$pg_counts $t=$n"
done
echo "    PostgreSQL:$pg_counts"

# ------------------------------------------------------------------ 4. Xuất sang tệp MySQL
say "Xuất dữ liệu sang tệp MySQL..."
sql="$B/robonhi-mysql-$TS.sql"
docker run --rm --user root --network "$NET" -v "$B:/out" robonhi:latest \
  node server/convert-to-mysql.mjs --from-url "postgres://robonhi:$PW@db:5432/robonhi" --out "/out/$(basename "$sql")"
chmod 600 "$sql"
[ -s "$sql" ]

# ------------------------------------------------------------------ 5. MySQL: bật, nạp, đối chiếu
say "Dừng PostgreSQL (volume robonhi_dbdata giữ nguyên), bật MySQL..."
docker compose stop backup db
docker compose up -d db
myc=$(docker compose ps -q db)
st=starting
for _ in $(seq 1 120); do
  st=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$myc" 2>/dev/null || echo starting)
  [ "$st" = healthy ] && break
  sleep 2
done
if [ "$st" != healthy ]; then docker logs --tail 30 "$myc" >&2 || true; echo "MySQL chưa sẵn sàng (trạng thái: $st)" >&2; false; fi
my() { docker exec -i "$myc" sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -u "$MYSQL_USER" --default-character-set=utf8mb4 "$MYSQL_DATABASE" "$@"' sh "$@"; }
# hai câu riêng: MySQL kiểm tra tên bảng khi đọc câu lệnh, nên "SELECT ... FROM users" lỗi ngay khi bảng chưa có
has_users=$(my -N -s -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users'" || echo loi)
existing=$has_users
[ "$has_users" != 1 ] || existing=$(my -N -s -e "SELECT COUNT(*) FROM users" || echo loi)
if [ "$existing" != 0 ]; then echo "MySQL mới không trống (tài khoản: $existing) — không nạp để tránh trộn dữ liệu." >&2; false; fi
say "Nạp dữ liệu vào MySQL..."
my < "$sql"
my_counts=''
for t in $TABLES; do
  n=$(my -N -s -e "SELECT count(*) FROM $t")
  my_counts="$my_counts $t=$n"
done
echo "    MySQL:     $my_counts"
if [ "$pg_counts" != "$my_counts" ]; then echo "Số dòng không khớp giữa PostgreSQL và MySQL." >&2; false; fi

trap - ERR INT TERM
say "Đã chuyển xong sang MySQL. Sao lưu PostgreSQL: $dump ; tệp MySQL: $sql"
echo "    Volume PostgreSQL cũ robonhi_dbdata vẫn giữ nguyên (dự phòng)."
