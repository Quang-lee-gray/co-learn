#!/usr/bin/env bash
# Triển khai / cập nhật RoboNhí trên VPS. Chạy trong thư mục dự án:  bash deploy/vps/deploy.sh
# (deploy/vps/setup.sh gọi lệnh này sau khi cài Docker và tạo .env; có thể chạy riêng khi chỉ sửa .env.)
# 1. Kiểm tra Docker, file .env.  2. Đang chạy rồi: sao lưu CSDL trước (lỗi thì dừng, dữ liệu chưa bị đụng tới).
# 3. Build ảnh mới, khởi động lại (migration tự chạy khi ứng dụng khởi động, mỗi bước một giao dịch).
# 4. Kiểm tra dữ liệu MySQL nằm trên volume bền vững; chờ ứng dụng báo khỏe (/api/health); thử vào qua Caddy.
set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=deploy/vps/lib.sh
. deploy/vps/lib.sh

command -v docker >/dev/null 2>&1 || die "Chưa cài Docker. Chạy: sudo bash deploy/vps/setup.sh (tự cài)."
docker compose version >/dev/null 2>&1 || die "Thiếu 'docker compose' (plugin compose của Docker)."
[ -f .env ] || die "Thiếu file .env — chạy: sudo bash deploy/vps/setup.sh (tự tạo), hoặc cp .env.example .env rồi điền."
grep -Eq '^DB_PASSWORD=.{12,}' .env || die "DB_PASSWORD trong .env phải có ít nhất 12 ký tự."

BACKUP_DIR=$(envget BACKUP_DIR); BACKUP_DIR=${BACKUP_DIR:-/var/backups/robonhi}
APP_PORT=$(envget APP_PORT); APP_PORT=${APP_PORT:-8080}
DOMAIN=$(envget DOMAIN); DOMAIN=${DOMAIN:-:80}
PUBLIC_IP=$(envget PUBLIC_IP)
mkdir -p "$BACKUP_DIR" 2>/dev/null || sudo mkdir -p "$BACKUP_DIR"
PROJECT=$(compose_project); [ -n "$PROJECT" ] || die "Thiếu dòng name: trong docker-compose.yml."

# Đổi tên dự án (vd robonhi -> laptrinhvui): chép dữ liệu sang volume mới trước (sao lưu, đối chiếu; lỗi thì hoàn tác)
bash deploy/vps/migrate-project.sh robonhi || die "Chưa chuyển được dữ liệu sang tên dự án mới — xem thông báo phía trên."

UPDATING=no
running_db=$(docker compose ps -q --status running db 2>/dev/null || true)
if [ -n "$running_db" ]; then
  # VPS đang chạy bản PostgreSQL cũ: chuyển dữ liệu sang MySQL trước (sao lưu, đối chiếu; lỗi thì tự quay về bản cũ)
  case "$(docker inspect -f '{{.Config.Image}}' "$running_db")" in
    postgres*) bash deploy/vps/pg-to-mysql.sh || die "Chưa chuyển được sang MySQL — xem thông báo phía trên." ;;
  esac
  UPDATING=yes
  say "Sao lưu cơ sở dữ liệu trước khi cập nhật..."
  docker compose up -d backup >/dev/null
  docker compose exec -T backup sh -c 'umask 077; f=/backups/robonhi-truoc-cap-nhat-$(date -u +%Y%m%d-%H%M%S).sql.gz; mysqldump -h "$MYSQL_HOST" -u "$MYSQL_USER" --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE" | gzip > "$f.tmp" && [ -s "$f.tmp" ] && gzip -t "$f.tmp" && mv "$f.tmp" "$f" && echo "    $f"' \
    || die "Sao lưu thất bại — dừng cập nhật, dữ liệu chưa bị thay đổi."
fi

say "Build ảnh ứng dụng..."
docker compose build --pull app db
# cấu hình Caddy (Caddyfile + tên miền trong .env) sai thì dừng ở đây — Caddy đang chạy vẫn phục vụ như cũ
say "Kiểm tra cấu hình Caddy..."
if ! caddy_check=$(docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile 2>&1); then
  printf '%s\n' "$caddy_check" | tail -n 15 >&2
  die "Cấu hình Caddy có lỗi (deploy/vps/Caddyfile hoặc DOMAIN trong .env) — chưa khởi động lại gì."
fi
say "Khởi động (db, app, caddy, backup)..."
docker compose up -d --remove-orphans

# Dữ liệu MySQL phải nằm trên volume có tên (${PROJECT}_mysqldata) — không phải lớp tạm của container,
# nơi dữ liệu mất khi container bị tạo lại.
dbc=$(docker compose ps -q db)
datadir=$(docker exec "$dbc" sh -c 'mysql -h 127.0.0.1 -u robonhi -p"$MYSQL_PASSWORD" -N -s -e "SELECT @@datadir" 2>/dev/null' || true)
vol=$(docker inspect -f "{{range .Mounts}}{{if eq .Name \"${PROJECT}_mysqldata\"}}{{.Destination}}{{end}}{{end}}" "$dbc")
case "${datadir%/}/" in
  "${vol:-/khong-co-volume}"/*) echo "    Dữ liệu MySQL: ${datadir%/} (volume ${PROJECT}_mysqldata)" ;;
  *) docker compose stop app >/dev/null 2>&1 || true
     die "Dữ liệu MySQL (${datadir:-không đọc được}) không nằm trên volume ${PROJECT}_mysqldata (${vol:-chưa gắn}) — đã dừng ứng dụng để tránh mất dữ liệu. Kiểm tra mục 'volumes' của dịch vụ db trong docker-compose.yml." ;;
esac

say "Chờ ứng dụng sẵn sàng..."
cid=$(docker compose ps -q app)
status=starting
for _ in $(seq 1 90); do
  status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$cid" 2>/dev/null || echo starting)
  [ "$status" = healthy ] && break
  [ "$status" = unhealthy ] && break
  sleep 2
done
docker compose logs --tail=30 app
[ "$status" = healthy ] || die "Ứng dụng chưa khỏe (trạng thái: $status). Xem nhật ký: docker compose logs app"

# Caddyfile / backup.sh được gắn từ thư mục mã: khi cập nhật, tạo lại hai dịch vụ này để chúng dùng tệp mới
if [ "$UPDATING" = yes ]; then docker compose up -d --no-deps --force-recreate caddy backup >/dev/null; fi

say "Thử vào qua Caddy..."
if [ "$DOMAIN" = ":80" ]; then
  if curl -fsS -o /dev/null --retry 10 --retry-delay 2 --retry-connrefused http://127.0.0.1/api/health; then
    echo "    Cổng 80: OK"
  else
    echo "    CẢNH BÁO: chưa vào được qua cổng 80 — xem: docker compose logs caddy"
  fi
else
  # lần đầu Caddy cần vài chục giây để lấy chứng chỉ https (tên miền phải trỏ về VPS, cổng 80 + 443 phải mở)
  if curl -fsS -o /dev/null --retry 15 --retry-delay 4 --retry-all-errors --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/api/health"; then
    echo "    https://$DOMAIN: OK"
  else
    echo "    CẢNH BÁO: https cho $DOMAIN chưa sẵn sàng. Kiểm tra tên miền đã trỏ về IP của VPS và cổng 80, 443 đã mở"
    echo "    (tường lửa của nhà cung cấp VPS), rồi xem: docker compose logs caddy. Caddy tự thử lại, không cần chạy lại lệnh."
  fi
  # đường dự phòng: http://IP vẫn vào được
  if [ -n "$PUBLIC_IP" ]; then
    if curl -fsS -o /dev/null --retry 5 --retry-delay 2 --retry-all-errors -H "Host: $PUBLIC_IP" http://127.0.0.1/api/health; then
      echo "    Dự phòng http://$PUBLIC_IP: OK"
    else
      echo "    CẢNH BÁO: chưa vào được http://$PUBLIC_IP — xem: docker compose logs caddy"
    fi
  fi
fi

# dọn ảnh cũ không còn dùng (chỉ ảnh không có tên, bộ nhớ đệm build quá 30 ngày) — không đụng tới volume dữ liệu
docker image prune -f >/dev/null 2>&1 || true
docker builder prune -f --filter until=720h >/dev/null 2>&1 || true

echo
echo "Đã triển khai xong: $(curl -fsS "http://127.0.0.1:${APP_PORT}/api/health" 2>/dev/null || echo '(kiểm tra /api/health)')"
if [ "$DOMAIN" = ":80" ]; then
  echo "Mở: http://${PUBLIC_IP:-<địa chỉ IP của VPS>}/   (đặt DOMAIN trong .env để có https)"
else
  echo "Mở: https://$DOMAIN/${PUBLIC_IP:+   (dự phòng: http://$PUBLIC_IP/)}"
fi
echo "Sao lưu hằng ngày: $BACKUP_DIR  (khôi phục: bash deploy/vps/restore.sh <tệp .sql.gz>)"
