# AGENTS.md — AI 에이전트용 가이드

이 폴더는 Chrome 확장 프로그램 + 로컬 yt-dlp 서버로 YouTube 영상을 다운로드하는 도구다.
사용자의 설치·실행·문제 해결을 이 문서만으로 수행할 수 있도록 작성되었다.

## 아키텍처

| 구성요소 | 역할 |
|---|---|
| `extension/` | Chrome MV3 확장. popup이 현재 탭 URL 인식 → 프리셋 선택 → 서버 호출 → 진행률 표시 |
| `server.mjs` | 번들된 로컬 서버(Node). `127.0.0.1:8765`에서 HTTP API 제공, yt-dlp를 자식 프로세스로 실행, SSE로 진행률 전달 |
| `bin/` | `setup.mjs`가 설치한 yt-dlp/ffmpeg 실행 파일 |
| `setup.mjs` | yt-dlp + ffmpeg를 `bin/`에 다운로드·검증 (macOS/Windows) |
| `start-mac.command` / `start-windows.bat` | 더블클릭용 런처. Node 미설치 안내 + 자동 셋업 + 서버 시작 |

확장 프로그램 ↔ 서버 통신: `GET /api/health`, `POST /api/info`, `POST /api/download`, `GET /api/jobs/:id`, `GET /api/jobs/:id/events`(SSE).

## 설치 절차 (각 단계마다 검증)

### 단계 0 — Node 확인

```bash
node --version
```
기대 출력: `v22.x` 이상. 그 외: <https://nodejs.org> 설치 후 재시도.

### 단계 1 — 셋업

```bash
node setup.mjs
```
기대 출력: `✓ yt-dlp: 20xx...` 와 `✓ ffmpeg: ...` 그리고 "셋업이 완료되었습니다".

검증:
```bash
bin/yt-dlp --version && bin/ffmpeg -version
```

### 단계 2 — 서버 실행

```bash
YVD_BIN_DIR="$(pwd)/bin" node server.mjs
```
기대 출력: `youtube-video-downloader 서버 시작 — http://127.0.0.1:8765` + yt-dlp/ffmpeg 경로.

검증:
```bash
curl -s http://127.0.0.1:8765/api/health
```
기대 출력: `{"ok":true,"ytdlp":true,"ffmpeg":true,"downloadDir":"..."}` 형태의 JSON.

### 단계 3 — Chrome 확장 등록

`chrome://extensions` → 개발자 모드 → "압축해제된 확장 프로그램을 로드" → `extension/` 폴더.
검증: 확장 목록에 "YouTube Video Downloader" 표시, 오류 없음.

## 명령 레퍼런스

| 명령 | 용도 |
|---|---|
| `node setup.mjs` | yt-dlp/ffmpeg 설치·업데이트 (재실행 = 업데이트) |
| `node server.mjs` | 서버 실행 (기본 포트 8765) |
| `YVD_PORT=8900 node server.mjs` | 포트 변경 |
| `YVD_DOWNLOAD_DIR=/path node server.mjs` | 저장 위치 변경 |
| `YVD_BIN_DIR=/path node server.mjs` | yt-dlp/ffmpeg 위치 지정 |

## 트러블슈팅

| 오류/증상 | 원인 | 해결 |
|---|---|---|
| 팝업 "서버가 꺼져 있습니다" | 서버 미실행 | 단계 2 실행. `curl http://127.0.0.1:8765/api/health`로 확인 |
| `/api/health`에서 `ytdlp:false` | bin에 yt-dlp 없음 | `node setup.mjs` 실행 |
| 다운로드 실패 + "bot_check" | YouTube의 봇 차단 (yt-dlp 구버전) | `node setup.mjs` 재실행(업데이트). 재발 시 `bin/yt-dlp -U` 후 재시도 |
| 다운로드 실패 + "login_required" | 비공개/연령제한 영상 | 이 도구는 로그인 다운로드를 지원하지 않음. 지원 불가를 사용자에게 안내 |
| "port already in use" (EADDRINUSE) | 8765 포트 점유 | `YVD_PORT`로 다른 포트 사용. 단, 확장 프로그램은 8765만 바라보므로 포트 변경 시 extension/src/shared/api.ts의 `SERVER_BASE`도 수정 후 `pnpm --filter @js-something/youtube-video-downloader-extension build` 필요 |
| Windows에서 스크립트 실행 안 됨 | PowerShell 실행 정책 | `.bat`을 더블클릭으로 실행 (PowerShell에서 `.\start-windows.bat`도 가능) |
| macOS에서 ".command를 열 수 없음" | Gatekeeper | 시스템 설정 → 개인정보 보호 및 보안 → "확인 없이 열기" 허용, 또는 `chmod +x start-mac.command` |

## FAQ

- **여러 영상을 동시에 받을 수 있나요?** 아니요. 한 번에 하나씩입니다. 이전 다운로드가 끝나면 다음 요청이 가능합니다.
- **음원(mp3) 추출이나 자막도 되나요?** 지원하지 않습니다. 영상(비디오+오디오 병합 mp4)만 지원합니다.
- **다운로드한 파일은 어디에 있나요?** 사용자의 `다운로드` 폴더 (`~/Downloads`). 파일명 형식은 `제목 [영상ID].mp4`입니다.
- **Chrome Web Store에 있나요?** 없습니다. 이 도구는 비공개 공유용이며 스토어 정책상 게재할 수 없습니다.
- **yt-dlp는 왜 필요한가요?** YouTube의 스트리밍 서명이 주기적으로 바뀌기 때문에, 이를 추적하는 yt-dlp가 실제 다운로드를 담당합니다. 다운로드가 실패하면 대부분 yt-dlp 업데이트로 해결됩니다.

## 제약 (에이전트가 임의로 시도하지 말 것)

- Chrome Web Store 배포·게재를 시도하지 않는다
- YouTube 로그인 쿠키 연동(비공개/연령제한 영상 우회)을 구현하지 않는다
- 동시 다운로드 큐·병렬화를 추가하지 않는다 (설계상 1개 제한)
- 서버를 127.0.0.1 이외 주소에 바인딩하지 않는다
- YouTube 이용약관상 다운로드는 제한되므로, 이 도구의 사용 목적은 소규모 비공개 개인 이용으로 한정된다
