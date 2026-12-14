# YouTube 영상 다운로더 — 설치 안내

YouTube 영상을 화질 프리셋(최고/1080p/720p/480p)으로 내려받는 도구입니다.
Chrome 확장 프로그램과 이 폴더의 로컬 서버가 함께 동작합니다.

## 준비물 (한 번만)

- **Node.js 22 이상** — <https://nodejs.org> 에서 설치 (LTS 버전 권장)

## 설치 3단계

### 1. 셋업 — yt-dlp / ffmpeg 받기

- **macOS**: 터미널을 열고 이 폴더에서 `node setup.mjs` 실행
  (또는 `start-mac.command` 더블클릭 — 첫 실행이면 자동으로 셋업까지 진행)
- **Windows**: `start-windows.bat` 더블클릭 (첫 실행이면 자동으로 셋업까지 진행)

### 2. 서버 실행

- **macOS**: `start-mac.command` 더블클릭
- **Windows**: `start-windows.bat` 더블클릭

"서버 시작" 메시지가 보이면 OK. 이 창을 닫으면 서버도 꺼집니다.

### 3. Chrome에 확장 프로그램 등록

1. Chrome 주소창에 `chrome://extensions` 입력
2. 우측 상단 **개발자 모드** 켜기
3. **압축해제된 확장 프로그램을 로드** 클릭 → 이 폴더의 `extension` 폴더 선택

## 사용법

1. YouTube에서 영상을 시청한다
2. Chrome 툴바의 확장 아이콘(퍼즐) → "YouTube Video Downloader" 클릭
3. 화질 프리셋을 고르고 **다운로드** 클릭
4. 진행률 확인 후 완료 — 파일은 **다운로드 폴더(~/Downloads)**에 저장됨

팝업을 닫아도 다운로드는 계속됩니다.

## 문제 해결

| 증상 | 해결 |
|---|---|
| 팝업에 "서버가 꺼져 있습니다" | 런처를 다시 실행하세요 |
| "구성요소가 부족합니다" | 터미널에서 `node setup.mjs` 실행 후 서버 재시작 |
| 다운로드가 갑자기 실패 | `node setup.mjs` 재실행으로 yt-dlp를 업데이트하세요 (YouTube 대응 업데이트가 잦음) |
| 포트 충돌 메시지 | 터미널에서 `YVD_PORT=8900 node server.mjs`로 다른 포트 사용 |

자세한 트러블슈팅은 `AGENTS.md`를 참고하세요 (AI 에이전트에게 물어봐도 됩니다).
