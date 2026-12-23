#!/usr/bin/env bash
# Khởi động MySQL của RoboNhí (ảnh deploy/vps/mysql).
# - Lần đầu (thư mục dữ liệu trống): khởi tạo, đặt mật khẩu root ngẫu nhiên (không lưu ở đâu — ứng dụng và sao lưu
#   dùng tài khoản riêng), tạo cơ sở dữ liệu MYSQL_DATABASE + tài khoản MYSQL_USER / MYSQL_PASSWORD chỉ có quyền trên nó.
#   Xong thì ghi tệp đánh dấu; trong lúc khởi tạo, máy chủ tạm không nhận kết nối mạng (kiểm tra sức khỏe chưa đạt).
# - Các lần sau: chạy thẳng mysqld trên dữ liệu có sẵn.
# - KHÔNG BAO GIỜ xóa hay khởi tạo lại một thư mục dữ liệu đã có tệp: lần khởi tạo trước bị ngắt giữa chừng thì dừng
#   và báo, để người quản trị xem xét (không tự xóa dữ liệu).
# Tham số (command trong docker-compose.yml, vd --character-set-server=...) được chuyển cho mysqld.
set -euo pipefail
DATADIR=/var/lib/mysql
MARK="$DATADIR/.robonhi-khoi-tao-xong"
log() { echo "[robonhi-mysql] $*"; }
die() { echo "[robonhi-mysql] LỖI: $*" >&2; exit 1; }

# lệnh khác (vd "mysqldump ...", "sh"): chạy thẳng
if [ "$#" -gt 0 ] && [ "$1" != mysqld ] && [ "${1#-}" = "$1" ]; then exec "$@"; fi
[ "${1:-}" != mysqld ] || shift

mkdir -p /run/mysqld
chown mysql:mysql /run/mysqld "$DATADIR"

if [ ! -f "$MARK" ]; then
  if [ -n "$(ls -A "$DATADIR" 2>/dev/null)" ]; then
    die "$DATADIR đã có tệp nhưng chưa khởi tạo xong (lần khởi tạo trước bị ngắt?). Không tự xóa để tránh mất dữ liệu — kiểm tra volume, xem DEPLOY.md."
  fi
  : "${MYSQL_DATABASE:?thiếu MYSQL_DATABASE}" "${MYSQL_USER:?thiếu MYSQL_USER}" "${MYSQL_PASSWORD:?thiếu MYSQL_PASSWORD}"
  # tên chỉ gồm chữ, số, gạch dưới (đưa thẳng vào câu lệnh SQL); mật khẩu được thoát ký tự
  printf '%s' "$MYSQL_DATABASE" | grep -Eq '^[A-Za-z0-9_]{1,64}$' || die "MYSQL_DATABASE không hợp lệ"
  printf '%s' "$MYSQL_USER" | grep -Eq '^[A-Za-z0-9_]{1,32}$' || die "MYSQL_USER không hợp lệ"
  pw=$(printf '%s' "$MYSQL_PASSWORD" | sed -e 's/\\/\\\\/g' -e "s/'/''/g")
  root_pw=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')

  log "Khởi tạo thư mục dữ liệu lần đầu..."
  mysqld --initialize-insecure --user=mysql --datadir="$DATADIR" "$@"
  sock=/run/mysqld/khoi-tao.sock
  mysqld --user=mysql --datadir="$DATADIR" --skip-networking --socket="$sock" "$@" &
  pid=$!
  for _ in $(seq 1 120); do
    mysqladmin --socket="$sock" -uroot ping --silent >/dev/null 2>&1 && break
    kill -0 "$pid" 2>/dev/null || die "mysqld tạm dừng bất thường khi khởi tạo"
    sleep 1
  done
  mysqladmin --socket="$sock" -uroot ping --silent >/dev/null 2>&1 || die "mysqld tạm không trả lời khi khởi tạo"
  mysql --socket="$sock" -uroot <<SQL
CREATE DATABASE IF NOT EXISTS \`$MYSQL_DATABASE\`;
CREATE USER '$MYSQL_USER'@'%' IDENTIFIED BY '$pw';
GRANT ALL PRIVILEGES ON \`$MYSQL_DATABASE\`.* TO '$MYSQL_USER'@'%';
ALTER USER 'root'@'localhost' IDENTIFIED BY '$root_pw';
FLUSH PRIVILEGES;
SQL
  MYSQL_PWD="$root_pw" mysqladmin --socket="$sock" -uroot shutdown
  wait "$pid" || true
  touch "$MARK"
  chown mysql:mysql "$MARK"
  log "Khởi tạo xong: cơ sở dữ liệu $MYSQL_DATABASE, tài khoản $MYSQL_USER."
fi

exec mysqld --user=mysql --datadir="$DATADIR" "$@"
