@echo off
chcp 65001 >nul
rem Cai dat / cap nhat RoboNhi tren VPS Linux (Docker) tu may nay. Can Git for Windows (Git Bash).
rem Dung: nhay dup file nay roi nhap dia chi VPS, hoac:  trien-khai-vps.cmd root@IP_VPS [ten-mien]
rem Lan dau: neu VPS chua nhan khoa SSH cua may nay, se hoi mat khau VPS mot lan.
rem Xem them: DEPLOY.md
cd /d "%~dp0"
setlocal
set "GITBASH=%ProgramFiles%\Git\bin\bash.exe"
if not exist "%GITBASH%" set "GITBASH=%ProgramW6432%\Git\bin\bash.exe"
if not exist "%GITBASH%" set "GITBASH=%LocalAppData%\Programs\Git\bin\bash.exe"
if not exist "%GITBASH%" (
  echo.
  echo Can cai Git for Windows: https://git-scm.com/download/win  roi chay lai file nay.
  echo.
  pause
  exit /b 1
)
set "TARGET=%~1"
if "%TARGET%"=="" set /p "TARGET=Dia chi IP cua VPS (vi du 203.0.113.10): "
if "%TARGET%"=="" exit /b 1
set "DOMAIN=%~2"
if "%DOMAIN%"=="" set /p "DOMAIN=Ten mien da tro ve VPS (Enter neu chua co): "
"%GITBASH%" deploy/upload-to-vps.sh "%TARGET%"
echo.
pause
