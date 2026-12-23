# Hàm dùng chung cho các kịch bản trên VPS (setup.sh, deploy.sh). Dùng: . deploy/vps/lib.sh
# Được kiểm thử tự động trong tests/deploy.test.mjs (chạy được cả trên Git Bash của Windows).

die() { echo "LỖI: $*" >&2; exit 1; }
say() { echo "==> $*"; }

# đọc một giá trị trong .env (không "source" vì giá trị có thể chứa dấu cách, vd ADMIN_NAME); dòng cuối cùng được dùng
envget() { grep -E "^$1=" "${ENV_FILE:-.env}" 2>/dev/null | tail -n 1 | cut -d= -f2- | sed -e 's/^"\(.*\)"$/\1/' || true; }

# đặt KEY=VALUE trong .env: thay dòng cũ (bỏ các dòng trùng phía sau) hoặc thêm vào cuối. Ghi tệp tạm rồi đổi tên.
set_env() {
  local k=$1 v=$2 f=${ENV_FILE:-.env} tmp
  tmp=$(mktemp "$f.XXXXXX")
  awk -v k="$k" -v v="$v" '
    index($0, k "=") == 1 { if (!done) print k "=" v; done = 1; next }
    { print }
    END { if (!done) print k "=" v }' "$f" > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$f"
}

# chuỗi hex ngẫu nhiên từ /dev/urandom: rand_hex 24 -> 48 ký tự (dùng cho mật khẩu cơ sở dữ liệu, an toàn trong URL)
rand_hex() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }

# mật khẩu dễ đọc, dễ gõ: xxxx-xxxx-xxxx, bỏ các ký tự dễ nhầm (0 o 1 l i); 31 ký tự, lấy mẫu không lệch
rand_word() {
  local abc=abcdefghjkmnpqrstuvwxyz23456789 out='' b
  while [ ${#out} -lt 12 ]; do
    for b in $(od -An -N32 -tu1 /dev/urandom); do
      [ "$b" -lt 248 ] || continue
      out="$out${abc:$((b % 31)):1}"
      [ ${#out} -lt 12 ] || break
    done
  done
  echo "${out:0:4}-${out:4:4}-${out:8:4}"
}

# địa chỉ IPv4 dạng a.b.c.d (mỗi phần 0..255)
is_ipv4() {
  printf '%s' "$1" | grep -Eq '^([0-9]{1,3}\.){3}[0-9]{1,3}$' || return 1
  local IFS=. p
  for p in $1; do [ "$p" -le 255 ] || return 1; done
}

# chuẩn hóa tên miền người dùng nhập: "https://Hoc.TrungTam.vn/" -> "hoc.trungtam.vn"; ":80" (không tên miền) giữ nguyên.
# In ra kết quả; tên miền không hợp lệ (kể cả địa chỉ IP) thì trả mã lỗi 1.
clean_domain() {
  local d
  d=$(printf '%s' "$1" | tr 'A-Z' 'a-z')
  d=${d#http://}; d=${d#https://}; d=${d%%/*}
  if [ "$d" = ":80" ]; then echo ":80"; return 0; fi
  printf '%s' "$d" | grep -Eq '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?$' || return 1
  echo "$d"
}

# tên dự án Docker Compose (dòng "name:" đầu tệp docker-compose.yml) — quyết định tên volume: <tên>_mysqldata…
compose_project() { sed -n 's/^name:[[:space:]]*\([A-Za-z0-9_-]*\)[[:space:]]*$/\1/p' "${COMPOSE_FILE_PATH:-docker-compose.yml}" 2>/dev/null | head -n 1; }
