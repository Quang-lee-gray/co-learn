# MySQL 8.0 cho VPS — dựng trên Ubuntu 24.04 LTS, dùng gói mysql-server-core-8.0 của Ubuntu (Ubuntu vá bảo mật).
# Vì sao không dùng ảnh mysql:8.x chính thức: ảnh đó dựng trên Oracle Linux 9, đòi CPU hỗ trợ x86-64-v2 (SSE4.2, POPCNT).
# Nhiều VPS giá rẻ dùng CPU ảo "Common KVM processor" không có các lệnh này -> mysqld dừng ngay với
# "Fatal glibc error: CPU does not support x86-64-v2". Gói của Ubuntu chạy được trên mọi CPU x86-64.
# Dùng cho cả dịch vụ db (máy chủ) và backup (mysqldump cùng bản) trong docker-compose.yml.
FROM ubuntu:24.04
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends mysql-server-core-8.0 mysql-client-8.0 gzip \
 && rm -rf /var/lib/apt/lists/* \
 && (getent group mysql >/dev/null || groupadd -r mysql) \
 && (id -u mysql >/dev/null 2>&1 || useradd -r -g mysql -d /var/lib/mysql -s /usr/sbin/nologin mysql) \
 && mkdir -p /var/lib/mysql /var/lib/mysql-files /run/mysqld \
 && chown mysql:mysql /var/lib/mysql /var/lib/mysql-files /run/mysqld \
 && chmod 750 /var/lib/mysql && chmod 700 /var/lib/mysql-files
COPY entrypoint.sh /usr/local/bin/robonhi-mysql-entrypoint.sh
VOLUME /var/lib/mysql
EXPOSE 3306
ENTRYPOINT ["bash", "/usr/local/bin/robonhi-mysql-entrypoint.sh"]
CMD ["mysqld"]
