#!/usr/bin/env bash
# Cài đặt / cập nhật RoboNhí trên VPS chỉ bằng một lệnh, chạy bằng root. Chạy lại bao nhiêu lần cũng được.
#   sudo bash deploy/vps/setup.sh                                   (chạy trong thư mục dự án trên VPS)
#   sudo bash /opt/robonhi.new/deploy/vps/setup.sh --install-to /opt/robonhi   (deploy/upload-to-vps.sh gọi kiểu này)
#   DOMAIN=hoc.trungtam.vn sudo -E bash deploy/vps/setup.sh        (đặt / đổi tên miền -> https)
# Các bước:
#   1. Máy chủ: thêm swap nếu RAM < 2 GB (để build không thiếu bộ nhớ), cài Docker nếu chưa có, mở cổng 80/443 nếu tường lửa đang bật.
#   2. Đặt mã mới vào chỗ: giữ nguyên .env, bản mã trước để ở <thư mục>.prev.
#   3. Chưa có .env: tạo mới với mật khẩu ngẫu nhiên (cơ sở dữ liệu + quản trị viên).
#   4. Chạy deploy/vps/deploy.sh: sao lưu trước khi cập nhật, build, khởi động, chờ /api/health.
# Dữ liệu không nằm trong thư mục mã: MySQL ở volume Docker "robonhi_mysqldata", bản sao lưu ở BACKUP_DIR.
set -euo pipefail
SRC=$(cd "$(dirname "$0")/../.." && pwd)
# shellcheck source=deploy/vps/lib.sh
. "$SRC/deploy/vps/lib.sh"

DEST=$SRC
while [ $# -gt 0 ]; do
  case "$1" in
    --install-to) DEST=${2:-}; shift 2 || die "Thiếu thư mục sau --install-to" ;;
    *) die "Tham số không hiểu: $1" ;;
  esac
done
DEST=${DEST%/}
# chỉ nhận một thư mục riêng (ít nhất hai cấp, vd /opt/robonhi); thư mục đã có dữ liệu khác thì bước 2 từ chối
case "$DEST" in /*/*) ;; *) die "Thư mục cài đặt không hợp lệ: '$DEST' (ví dụ đúng: /opt/robonhi)" ;; esac
case "$DEST" in /var/lib|/usr/*|/etc/*|/proc/*|/sys/*|/dev/*|/boot/*|/tmp/*|/var/tmp/*) die "Không cài vào $DEST — hãy dùng một thư mục riêng, ví dụ /opt/robonhi" ;; esac
if [ -n "${DOMAIN:-}" ]; then DOMAIN=$(clean_domain "$DOMAIN") || die "Tên miền không hợp lệ: ${DOMAIN} (ví dụ đúng: hoc.trungtam.vn; chưa có tên miền thì bỏ trống)"; fi
# địa chỉ IP của VPS (upload-to-vps.sh truyền vào): luôn vào được http://IP, kể cả khi đã có tên miền
if [ -n "${PUBLIC_IP:-}" ] && ! is_ipv4 "$PUBLIC_IP"; then PUBLIC_IP=''; fi
[ "$(id -u)" -eq 0 ] || die "Cần chạy bằng root: sudo bash $0 --install-to $DEST"

# ------------------------------------------------------------------ 1. Máy chủ
mem_mb=$(awk '/^MemTotal:/ {print int($2 / 1024)}' /proc/meminfo 2>/dev/null || echo 0)
swap_mb=$(awk '/^SwapTotal:/ {print int($2 / 1024)}' /proc/meminfo 2>/dev/null || echo 0)
# RAM < 2 GB và swap < 1,5 GB: thêm một tệp swap riêng 2 GB (không đụng tới swap sẵn có của nhà cung cấp)
SWAP_FILE=/swapfile-robonhi
if [ "${mem_mb:-0}" -gt 0 ] && [ "$mem_mb" -lt 1900 ] && [ "${swap_mb:-0}" -lt 1536 ] && [ ! -e "$SWAP_FILE" ]; then
  say "RAM ${mem_mb} MB, swap ${swap_mb} MB: thêm 2 GB swap ($SWAP_FILE) để build không bị thiếu bộ nhớ..."
  if { fallocate -l 2G "$SWAP_FILE" 2>/dev/null || dd if=/dev/zero of="$SWAP_FILE" bs=1M count=2048 status=none; } \
     && chmod 600 "$SWAP_FILE" && mkswap "$SWAP_FILE" >/dev/null && swapon "$SWAP_FILE"; then
    grep -q "^$SWAP_FILE " /etc/fstab || echo "$SWAP_FILE none swap sw 0 0" >> /etc/fstab
  else
    swapoff "$SWAP_FILE" 2>/dev/null || true
    rm -f "$SWAP_FILE"
    echo "    (máy này không cho thêm swap — bỏ qua)"
  fi
fi

pkg_install() {
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "$@" >/dev/null
  elif command -v dnf >/dev/null 2>&1; then dnf install -y -q "$@"
  elif command -v yum >/dev/null 2>&1; then yum install -y -q "$@"
  else return 1; fi
}
command -v curl >/dev/null 2>&1 || { say "Cài curl..."; pkg_install curl ca-certificates || die "Không cài được curl — hãy cài rồi chạy lại."; }

if ! command -v docker >/dev/null 2>&1; then
  say "Cài Docker (bộ cài chính thức get.docker.com, mất vài phút)..."
  installer=$(mktemp)
  curl -fsSL https://get.docker.com -o "$installer" || die "Không tải được bộ cài Docker (kiểm tra mạng của VPS)."
  sh "$installer" || { rm -f "$installer"; die "Cài Docker không thành công — xem thông báo ở trên (hệ điều hành nên là Ubuntu / Debian)."; }
  rm -f "$installer"
fi
if command -v systemctl >/dev/null 2>&1; then systemctl enable --now docker >/dev/null 2>&1 || true; fi
docker info >/dev/null 2>&1 || { service docker start >/dev/null 2>&1 || true; sleep 3; }
docker info >/dev/null 2>&1 || die "Docker đã cài nhưng chưa chạy (thử: systemctl status docker)."
if ! docker compose version >/dev/null 2>&1; then
  say "Cài plugin docker compose..."
  pkg_install docker-compose-plugin || pkg_install docker-compose-v2 || true
  docker compose version >/dev/null 2>&1 || die "Thiếu 'docker compose' — cài theo https://docs.docker.com/compose/install/linux/"
fi

if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
  say "Tường lửa ufw đang bật: mở cổng 80, 443..."
  ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null
fi
if command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  say "Tường lửa firewalld đang bật: mở http, https..."
  firewall-cmd --permanent --add-service=http --add-service=https >/dev/null && firewall-cmd --reload >/dev/null
fi

# ------------------------------------------------------------------ 2. Đặt mã mới vào chỗ
if [ "$SRC" != "$DEST" ]; then
  [ -f "$SRC/docker-compose.yml" ] || die "Không thấy docker-compose.yml trong $SRC"
  if [ -d "$DEST" ] && [ -n "$(ls -A "$DEST" 2>/dev/null)" ] && [ ! -f "$DEST/docker-compose.yml" ]; then
    die "$DEST đã có dữ liệu khác (không phải RoboNhí) — không ghi đè. Hãy chọn thư mục khác."
  fi
  say "Đặt mã mới vào $DEST (bản trước để ở $DEST.prev)..."
  if [ -f "$DEST/.env" ] && [ ! -f "$SRC/.env" ]; then cp -p "$DEST/.env" "$SRC/.env"; fi
  if [ -d "$DEST" ]; then rm -rf "$DEST.prev"; mv "$DEST" "$DEST.prev"; fi
  mkdir -p "$(dirname "$DEST")"
  mv "$SRC" "$DEST"
fi
cd "$DEST"

# ------------------------------------------------------------------ 3. Cấu hình .env
NEW_ADMIN=''
# mật khẩu quản trị vừa tạo luôn được in ra khi kết thúc, kể cả khi bước triển khai bên dưới lỗi
show_admin() {
  [ -n "$NEW_ADMIN" ] || return 0
  echo
  echo "Tài khoản quản trị đầu tiên:  $(envget ADMIN_USERNAME)  /  $NEW_ADMIN"
  echo "(lưu trong $DEST/.env, chỉ root đọc được — nên đổi mật khẩu sau lần đăng nhập đầu)"
}
trap show_admin EXIT
if [ ! -f .env ]; then
  [ -f .env.example ] || die "Thiếu .env.example"
  say "Tạo .env với mật khẩu ngẫu nhiên (chỉ root đọc được)..."
  (umask 077 && cp .env.example .env)
  set_env DB_PASSWORD "$(rand_hex 24)"
  NEW_ADMIN=$(rand_word)
  set_env ADMIN_PASSWORD "$NEW_ADMIN"
fi
chmod 600 .env
[ -z "${DOMAIN:-}" ] || set_env DOMAIN "$DOMAIN"
[ -z "${PUBLIC_IP:-}" ] || set_env PUBLIC_IP "$PUBLIC_IP"

dom=$(envget DOMAIN)
if [ -n "$dom" ] && [ "$dom" != ":80" ]; then
  ips=$(getent ahostsv4 "$dom" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
  mine=" $(hostname -I 2>/dev/null || true) "
  if [ -z "$ips" ]; then
    echo "    CẢNH BÁO: tên miền $dom chưa có bản ghi DNS — https chỉ hoạt động khi tên miền trỏ về IP của VPS này."
  else
    match=no
    for ip in $ips; do case "$mine" in *" $ip "*) match=yes ;; esac; done
    [ "$match" = yes ] || echo "    Lưu ý: $dom đang trỏ về $ips; máy này có địa chỉ$mine— nếu đó không phải VPS này, https sẽ chưa lấy được chứng chỉ."
  fi
fi

# ------------------------------------------------------------------ 4. Triển khai
bash deploy/vps/deploy.sh
