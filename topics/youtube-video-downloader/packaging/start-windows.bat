@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js가 필요합니다. 다운로드 페이지를 엽니다...
  start https://nodejs.org
  echo 설치 후 이 창을 닫고 start-windows.bat를 다시 실행하세요.
  pause
  exit /b 1
)
if not exist bin\yt-dlp.exe (
  echo yt-dlp가 없어 셋업을 먼저 실행합니다...
  node setup.mjs
  if errorlevel 1 exit /b 1
)
set YVD_BIN_DIR=%~dp0bin
echo 서버 시작 — 이 창을 닫으면 다운로더 서버도 종료됩니다.
node server.mjs
pause
