#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js가 필요합니다. 다운로드 페이지를 엽니다..."
  open "https://nodejs.org"
  echo "설치 후 이 창을 닫고 start-mac.command를 다시 더블클릭하세요."
  exit 1
fi
if [ ! -f bin/yt-dlp ]; then
  echo "yt-dlp가 없어 셋업을 먼저 실행합니다..."
  node setup.mjs || exit 1
fi
export YVD_BIN_DIR="$(pwd)/bin"
echo "서버 시작 — 이 창을 닫으면 다운로더 서버도 종료됩니다."
exec node server.mjs
