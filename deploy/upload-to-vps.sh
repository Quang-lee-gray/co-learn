#!/usr/bin/env bash
# Cài / cập nhật RoboNhí trên VPS từ máy có mã nguồn — một lệnh cho cả lần đầu lẫn các lần sau:
#   bash deploy/upload-to-vps.sh root@IP_VPS [/opt/robonhi]
#   DOMAIN=hoc.trungtam.vn bash deploy/upload-to-vps.sh root@IP_VPS     (đặt / đổi tên miền -> https)
# Windows: nhấp đúp trien-khai-vps.cmd (gọi lệnh này bằng Git Bash).
# Các bước:
#   1. Đăng nhập SSH bằng khóa riêng ~/.ssh/robonhi_vps_ed25519 (chưa có thì tạo). VPS chưa nhận khóa: hỏi mật khẩu VPS
#      một lần để thêm khóa (cần chạy trong cửa sổ dòng lệnh); lần sau không hỏi nữa.
#   2. Gửi mã nguồn vào <thư mục>.new trên VPS. KHÔNG gửi: data/ (dữ liệu chạy thử, khóa chứng chỉ của máy này), .env,
#      node_modules, dist, .git, .claude, nhật ký.
#   3. Chạy deploy/vps/setup.sh trên VPS: cài Docker nếu thiếu, đặt mã mới vào chỗ (giữ .env), tạo .env với mật khẩu
#      ngẫu nhiên nếu chưa có, sao lưu cơ sở dữ liệu rồi mới cập nhật, chờ /api/health.
set -euo pipefail
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'   # Git Bash trên Windows: không đổi "/opt/..." thành đường dẫn Windows

cd "$(dirname "$0")/.."
# shellcheck source=deploy/vps/lib.sh
. deploy/vps/lib.sh

# gói mã nguồn gửi lên VPS (không có dữ liệu riêng của máy này)
pack() {
  tar czf - --exclude=./node_modules --exclude=./dist --exclude=./data --exclude=./.env --exclude=./.git \
    --exclude=./.claude --exclude=./backups --exclude='*.log' .
}
# bash deploy/upload-to-vps.sh --list : chỉ liệt kê những tệp sẽ được gửi, không kết nối đi đâu
if [ "${1:-}" = "--list" ]; then pack | tar tzf -; exit 0; fi

TARGET=${1:?Dùng: bash deploy/upload-to-vps.sh user@dia-chi-vps [thư mục trên VPS]   (xem trước tệp sẽ gửi: --list)}
DIR=${2:-/opt/robonhi}
DIR=${DIR%/}
KEY=${SSH_KEY:-$HOME/.ssh/robonhi_vps_ed25519}

case "$DIR" in /*/*) ;; *) die "Thư mục trên VPS phải là đường dẫn tuyệt đối hai cấp, ví dụ /opt/robonhi" ;; esac
printf '%s' "$DIR" | grep -Eq '^[A-Za-z0-9/._-]+$' || die "Thư mục trên VPS chỉ được dùng chữ, số, / . _ -"
printf '%s' "$TARGET" | grep -Eq '^([A-Za-z0-9._-]+@)?[A-Za-z0-9.:-]+$' || die "Địa chỉ VPS không hợp lệ: $TARGET (ví dụ: root@203.0.113.10)"
case "$TARGET" in *@*) ;; *) TARGET="root@$TARGET" ;; esac   # chỉ nhập IP: đăng nhập bằng root (mặc định của hầu hết VPS)
if [ -n "${DOMAIN:-}" ]; then DOMAIN=$(clean_domain "$DOMAIN") || die "Tên miền không hợp lệ: $DOMAIN (ví dụ: hoc.trungtam.vn)"; fi

# ------------------------------------------------------------------ 1. Đăng nhập SSH bằng khóa
if [ ! -f "$KEY" ]; then
  say "Tạo khóa SSH riêng cho việc triển khai: $KEY"
  mkdir -p "$(dirname "$KEY")"
  chmod 700 "$(dirname "$KEY")" 2>/dev/null || true
  ssh-keygen -q -t ed25519 -N '' -C robonhi-deploy -f "$KEY"
fi
SSH_OPTS=(-i "$KEY" -o ConnectTimeout=15 -o ServerAliveInterval=30 -o ServerAliveCountMax=10 -o StrictHostKeyChecking=accept-new)
[ -z "${SSH_PORT:-}" ] || SSH_OPTS+=(-p "$SSH_PORT")   # VPS dùng cổng SSH khác 22: SSH_PORT=2222 bash deploy/upload-to-vps.sh ...
# vps: chạy lệnh trên VPS, đọc dữ liệu từ đầu vào (dùng cho tar); vpsrun: như vps nhưng không đọc đầu vào (không bao giờ treo chờ gõ phím)
vps() { ssh "${SSH_OPTS[@]}" -o BatchMode=yes "$TARGET" "$@"; }
vpsrun() { ssh -n "${SSH_OPTS[@]}" -o BatchMode=yes "$TARGET" "$@"; }

say "Kiểm tra đăng nhập $TARGET ..."
if ! vpsrun true 2>/dev/null; then
  if [ -t 0 ] && [ -t 1 ]; then
    echo "VPS chưa nhận khóa SSH của máy này. Nhập mật khẩu của $TARGET một lần để thêm khóa (lần sau không cần):"
    # thêm khóa vào cuối authorized_keys (thêm xuống dòng trước nếu dòng cuối chưa có)
    ssh "${SSH_OPTS[@]}" -o PubkeyAuthentication=no "$TARGET" \
      'umask 077; mkdir -p ~/.ssh && f=~/.ssh/authorized_keys && { [ ! -s "$f" ] || [ -z "$(tail -c 1 "$f")" ] || echo >> "$f"; } && cat >> "$f"' \
      < "$KEY.pub" || true
  fi
  if ! vpsrun true; then
    echo >&2
    echo "Chưa đăng nhập được vào $TARGET bằng khóa SSH. Thêm dòng sau vào VPS (ô \"SSH key\" khi tạo VPS," >&2
    echo "hoặc một dòng mới trong ~/.ssh/authorized_keys trên VPS), rồi chạy lại lệnh này:" >&2
    echo >&2
    cat "$KEY.pub" >&2
    exit 1
  fi
fi
SUDO=$(vpsrun 'if [ "$(id -u)" -eq 0 ]; then echo; elif sudo -n true 2>/dev/null; then echo "sudo -n"; else echo KHONG; fi')
[ "$SUDO" != KHONG ] || die "Tài khoản $TARGET không phải root và không dùng được sudo không cần mật khẩu — hãy dùng root@..."

# ------------------------------------------------------------------ 2. Gửi mã nguồn
say "Gửi mã nguồn lên $TARGET:$DIR.new ..."
pack | vps "$SUDO rm -rf '$DIR.new' && $SUDO mkdir -p '$DIR.new' && $SUDO tar xzf - --no-same-owner -C '$DIR.new'"

# ------------------------------------------------------------------ 3. Cài đặt / cập nhật trên VPS
say "Cài đặt / cập nhật trên VPS (lần đầu mất khoảng 5-10 phút)..."
host=${TARGET#*@}
PUBLIC_IP=''
if is_ipv4 "$host"; then PUBLIC_IP=$host; fi
vpsrun "$SUDO env DOMAIN='${DOMAIN:-}' PUBLIC_IP='$PUBLIC_IP' bash '$DIR.new/deploy/vps/setup.sh' --install-to '$DIR'"

dom=${DOMAIN:-$(vpsrun "$SUDO sh -c \"grep -E '^DOMAIN=' '$DIR/.env' | tail -n 1 | cut -d= -f2-\"" 2>/dev/null || true)}
echo
if [ -z "$dom" ] || [ "$dom" = ":80" ]; then echo "Địa chỉ học sinh vào: http://$host/"
else echo "Địa chỉ học sinh vào: https://$dom/   (dự phòng: http://$host/)"; fi
