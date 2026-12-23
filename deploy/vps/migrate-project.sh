#!/usr/bin/env bash
# Chuyển dữ liệu khi đổi tên dự án Docker Compose (dòng "name:" trong docker-compose.yml), vd robonhi -> laptrinhvui.
# Tên dự án quyết định tên volume (<tên>_mysqldata…): đổi tên mà không chuyển thì ứng dụng mới chạy trên volume TRỐNG.
# deploy.sh gọi kịch bản này trước khi build. Chỉ làm việc khi volume cũ có dữ liệu và volume mới chưa có:
#   1. Sao lưu CSDL đang chạy ra tệp .sql.gz (lỗi -> dừng, chưa đụng gì).
#   2. Dừng dự án cũ (docker compose down — KHÔNG xóa volume).
#   3. Sao chép từng volume cũ sang volume mới (cp -a, giữ quyền / chủ sở hữu), đối chiếu số tệp + dung lượng.
#   4. Sai lệch -> xóa volume MỚI vừa tạo, bật lại dự án cũ, báo lỗi. Volume cũ không bao giờ bị xóa hay sửa (dự phòng).
# Chạy riêng được: bash deploy/vps/migrate-project.sh [tên-cũ]   (mặc định tên cũ: robonhi)
set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=deploy/vps/lib.sh
. deploy/vps/lib.sh

OLD=${1:-robonhi}
NEW=$(compose_project)
[ -n "$NEW" ] || die "Không đọc được tên dự án (dòng 'name:') trong docker-compose.yml."
[ "$OLD" != "$NEW" ] || exit 0
vol_exists() { docker volume inspect "$1" >/dev/null 2>&1; }
vol_exists "${OLD}_mysqldata" || exit 0          # chưa từng chạy với tên cũ: không có gì để chuyển
if vol_exists "${NEW}_mysqldata"; then exit 0; fi  # đã chuyển rồi (hoặc đã chạy tên mới): không làm lại

say "Đổi tên dự án $OLD -> $NEW: chuyển dữ liệu sang volume ${NEW}_* (volume ${OLD}_* giữ nguyên làm dự phòng)..."
BACKUP_DIR=$(envget BACKUP_DIR); BACKUP_DIR=${BACKUP_DIR:-/var/backups/robonhi}
mkdir -p "$BACKUP_DIR" 2>/dev/null || sudo mkdir -p "$BACKUP_DIR"

# 1. sao lưu (dự án cũ đang chạy)
old_db=$(docker compose -p "$OLD" ps -q --status running db 2>/dev/null || true)
if [ -n "$old_db" ]; then
  say "Sao lưu cơ sở dữ liệu trước khi chuyển..."
  docker compose -p "$OLD" up -d backup >/dev/null
  docker compose -p "$OLD" exec -T backup sh -c 'umask 077; f=/backups/robonhi-truoc-doi-ten-$(date -u +%Y%m%d-%H%M%S).sql.gz; mysqldump -h "$MYSQL_HOST" -u "$MYSQL_USER" --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE" | gzip > "$f.tmp" && [ -s "$f.tmp" ] && gzip -t "$f.tmp" && mv "$f.tmp" "$f" && echo "    $f"' \
    || die "Sao lưu thất bại — chưa chuyển gì, dự án cũ vẫn chạy."
fi
# ảnh dùng để sao chép: ảnh của CSDL cũ (đã có sẵn trên máy, không cần tải), dự phòng alpine
img=''
if [ -n "$old_db" ]; then img=$(docker inspect -f '{{.Config.Image}}' "$old_db" 2>/dev/null || true); fi
img=${img:-alpine:3.20}

# 2. dừng dự án cũ (giữ volume)
say "Dừng dự án cũ $OLD (không xóa volume)..."
docker compose -p "$OLD" down --remove-orphans

restore_old() {
  echo "    Hoàn tác: xóa volume mới vừa tạo, bật lại dự án cũ $OLD..." >&2
  for v in "${created[@]:-}"; do [ -n "$v" ] && docker volume rm "$v" >/dev/null 2>&1 || true; done
  docker compose -p "$OLD" up -d >/dev/null 2>&1 || true
}

# 3. sao chép + đối chiếu từng volume
created=()
for v in mysqldata appdata caddy_data caddy_config; do
  vol_exists "${OLD}_$v" || continue
  if vol_exists "${NEW}_$v"; then restore_old; die "Volume ${NEW}_$v đã tồn tại — dừng để không ghi đè. Kiểm tra bằng tay."; fi
  docker volume create --label "com.docker.compose.project=$NEW" --label "com.docker.compose.volume=$v" "${NEW}_$v" >/dev/null
  created+=("${NEW}_$v")
  if ! out=$(docker run --rm --entrypoint sh -v "${OLD}_$v:/from:ro" -v "${NEW}_$v:/to" "$img" -c \
      'cp -a /from/. /to/ && a=$(cd /from && find . | wc -l) && b=$(cd /to && find . | wc -l) && x=$(du -s /from | cut -f1) && y=$(du -s /to | cut -f1) && echo "$a $b $x $y" && [ "$a" = "$b" ] && [ "$x" = "$y" ]' 2>&1); then
    printf '%s\n' "$out" | tail -n 5 >&2
    restore_old
    die "Sao chép volume ${OLD}_$v -> ${NEW}_$v không khớp — đã hoàn tác, dữ liệu cũ nguyên vẹn."
  fi
  echo "    ${OLD}_$v -> ${NEW}_$v: $(echo "$out" | tail -n 1 | awk '{print $2 " tệp, " $4 " KB"}')"
done

echo "    Xong. Volume cũ ${OLD}_* vẫn còn (dự phòng). Khi chắc chắn không cần nữa mới xóa bằng tay:"
echo "    docker volume rm ${OLD}_mysqldata ${OLD}_appdata ${OLD}_caddy_data ${OLD}_caddy_config"
