# Ảnh Docker của RoboNhí: đóng gói giao diện rồi chạy máy chủ (Node 24 LTS — còn được vá lỗi bảo mật tới 04/2028).
# Dùng kèm docker-compose.yml (MySQL + Caddy https + sao lưu) — xem DEPLOY.md.
# Dữ liệu KHÔNG nằm trong ảnh: MySQL (DATABASE_URL) lưu trên volume riêng; /data là volume cho thư mục phụ.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data HTTPS_PORT=0
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
COPY src ./src
# chạy bằng tài khoản thường (không phải root); /data thuộc tài khoản này
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "server/main.mjs"]
