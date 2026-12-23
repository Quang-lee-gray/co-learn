@echo off
chcp 65001 >nul
rem Chay ung dung tren may nay (can Node.js 18 tro len va MySQL 8). Mo trinh duyet tai http://localhost:8080
rem Du lieu (tai khoan, tien do) luu trong MySQL. Chuoi ket noi: bien DATABASE_URL, hoac tep data\mysql.env
rem (dong DATABASE_URL=mysql://user:matkhau@127.0.0.1:3306/robonhi), khong co thi dung mysql://root@127.0.0.1:3306/robonhi
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Chua cai Node.js. Hay tai ban LTS tai https://nodejs.org roi chay lai file nay.
  echo.
  pause
  exit /b 1
)
if not exist "node_modules\mysql2\package.json" (
  echo Dang cai dat lan dau, can mang Internet...
  call npm install --omit=dev --no-audit --no-fund
)
node server\main.mjs --open
pause
