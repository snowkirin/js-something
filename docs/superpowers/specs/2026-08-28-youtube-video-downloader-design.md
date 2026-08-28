# YouTube 영상 다운로더 — Chrome 확장 프로그램 + 로컬 yt-dlp 서버 설계 문서

## 개요

YouTube 영상 링크를 화질 프리셋으로 다운로드하는 도구. Chrome 확장 프로그램(MV3)이 UI를 담당하고,
로컬에서 실행되는 yt-dlp 래퍼 서버가 실제 다운로드를 수행한다.

- **배포 방식**: 소규모 비공개 배포. 배포 zip을 친구/동료에게 전달하고, Chrome Web Store에는 게재하지 않는다.
- **수신자 프로필**: 개발자와 비개발자 혼합, macOS + Windows.
- **비개발자도 설치할 수 있어야 하고**, 수신자는 AI 에이전트에게 설치·문제 해결을 맡길 수 있어야 하므로 `AGENTS.md`가 1급 산출물이다.
- **확장 프로그램 단독 구현이 불가능한 이유**: MV3 환경은 네이티브 프로그램(yt-dlp) 실행이 불가능하고, YouTube의 DASH 서명 난독화는 주기적으로 변경된다. yt-dlp가 이 변화를 흡수하는 검증된 구조를 따른다.

## 사용 시나리오

1. 사용자가 Chrome에서 YouTube 영상을 시청한다.
2. 확장 아이콘을 클릭하면 팝업이 현재 탭의 영상 URL을 자동 인식해 제목·썸네일을 표시한다.
3. 프리셋(최고 / 1080p / 720p / 480p) 중 하나를 골라 다운로드한다.
4. 팝업에서 진행률을 확인한다. 팝업을 닫아도 서버가 다운로드를 계속하고, 재오픈 시 상태가 복구된다.
5. 완료된 파일은 수신자 머신의 `~/Downloads`에 저장된다.

범위: 영상(비디오+오디오 병합 mp4)만. 오디오 추출·자막은 범위 외(YAGNI).

## 아키텍처

```
┌─────────────────┐   fetch (HTTP)    ┌──────────────────────┐   spawn    ┌────────┐
│ Chrome 확장 MV3  │ ────────────────▶ │ 로컬 서버 server.mjs  │ ─────────▶ │ yt-dlp │
│ popup + worker  │ ◀──── SSE 진행률 ── │ (127.0.0.1:8765)     │            └────────┘
└─────────────────┘                   └──────────────────────┘
```

### 모노레포 구조 (기존 관례: `topics/*` 자동 포함)

```
topics/youtube-video-downloader/
├── extension/            # Chrome 확장 프로그램 (MV3, Vite 빌드 → dist/)
│   ├── manifest.json
│   ├── src/
│   │   ├── popup/        # 팝업 UI (프리셋 선택, 진행률, 안내 화면) — background worker 없이 popup이 모든 로직 수행
│   │   └── shared/       # YouTube URL 판별, 프리셋 목록, 서버 API 클라이언트
│   └── package.json      # @js-something/youtube-video-downloader-extension
├── server/               # yt-dlp 래퍼 서버 (Node 22 + TypeScript + Hono)
│   └── src/
│       ├── index.ts      # HTTP 서버 (127.0.0.1:8765 바인딩)
│       ├── ytdlp.ts      # yt-dlp 자식 프로세스 실행·진행률·에러 파싱
│       ├── presets.ts    # 프리셋 → yt-dlp 옵션 매핑
│       ├── jobs.ts       # 다운로드 작업 상태 관리 (메모리 보관)
│       └── bin.ts        # yt-dlp/ffmpeg 경로 탐색 (./bin 우선, PATH 보조)
│   └── package.json      # @js-something/youtube-video-downloader-server
├── packaging/            # 배포 스크립트 (esbuild 번들, zip 생성, 런처 템플릿)
├── docs/                 # 사용자용·에이전트용 문서 원본
└── package.json          # @js-something/youtube-video-downloader
```

### 핵심 기술 선택

| 항목 | 선택 | 이유 |
|---|---|---|
| 확장 UI | TypeScript + Vite, 프레임워크 없음 | 개인/소규모 확장에 리액트는 과함 |
| 서버 프레임워크 | Hono | 가볍고 TS 네이티브, SSE 지원 |
| 화질 지정 | yt-dlp `-S` 정렬 옵션 | 최신 권장 방식, 요청 화질 이하 최적 조합 자동 선택 |
| yt-dlp/ffmpeg 설치 | 독립 실행 파일을 `bin/`에 자동 다운로드 | brew/winget 없이 비개발자도 설치 가능 |
| 서버 배포 형태 | esbuild 단일 번들 `server.mjs` | 실행 파일 3종 빌드(mac/win/arm) 대비 zip 크기·유지보수 이득. 수신자는 Node만 설치 |
| 권한 | `activeTab` + `host_permissions: http://127.0.0.1:8765/*` | 최소 권한 원칙 |

## 배포 패키지

`pnpm --filter @js-something/youtube-video-downloader package` 한 번으로 생성:

```
youtube-video-downloader/
├── README.md               # 사람용 빠른 시작 (macOS/Windows 각 3단계)
├── AGENTS.md               # AI 에이전트용 가이드 (아래 문서 절 참고)
├── extension/              # 미리 빌드된 확장 프로그램 — 수신자는 "압축해제된 확장 프로그램 로드"만 수행
├── server.mjs              # 번들된 단일 파일 서버
├── setup.mjs               # 크로스플랫폼 셋업 스크립트: yt-dlp + ffmpeg를 ./bin에 다운로드, 구성요소 검증
├── start-mac.command       # 더블클릭 실행 런처 (Node 미설치 시 다운로드 페이지 안내)
├── start-windows.bat       # 더블클릭 실행 런처 (Windows)
└── server/                 # 개발자용 소스
```

- 저장 위치: 수신자별 `~/Downloads` (서버 `--out-dir` 옵션으로 변경 가능)
- 다운로드 소스: yt-dlp 공식 릴리스(`yt-dlp_macos`, `yt-dlp.exe`), ffmpeg 공식 배포본(macOS/Windows 빌드) — setup.mjs에 플랫폼별 URL 명시

## 서버 API

모두 `http://127.0.0.1:8765` (localhost 바인딩만 허용).

| 엔드포인트 | 용도 |
|---|---|
| `GET /api/health` | `{ ok, server, ytdlp, ffmpeg, downloadDir }` — 누락 구성요소 정확히 리포트 |
| `POST /api/info` | `{ url }` → yt-dlp `-J` 메타데이터 조회 → `{ id, title, duration, thumbnail, uploader }` |
| `POST /api/download` | `{ url, preset }` → `{ jobId }`, yt-dlp 백그라운드 실행 |
| `GET /api/jobs/:id` | 작업 상태 조회 (팝업 재오픈 복구용) |
| `GET /api/jobs/:id/events` | SSE 진행률 스트리밍 (`percent, speed, eta, status, filename`) |

## 프리셋 → yt-dlp 옵션 매핑

| 프리셋 | yt-dlp 옵션 |
|---|---|
| best | `-S "res,ext:mp4:m4a"` |
| 1080p | `-S "res:1080,ext:mp4:m4a"` |
| 720p | `-S "res:720,ext:mp4:m4a"` |
| 480p | `-S "res:480,ext:mp4:m4a"` |

공통 옵션: `--merge-output-format mp4 -o "<downloadDir>/%(title)s [%(id)s].%(ext)s" --newline --progress-template`(진행률 파싱용)

## 데이터 흐름

1. YouTube 시청 중 아이콘 클릭 → 팝업이 `chrome.tabs.query`로 현재 탭 URL 조회 (`activeTab`)
2. `youtube.com/watch`·`/shorts` 판별 → 자동 인식, 실패 시 팝업에 직접 입력 필드
3. 팝업 → `GET /api/health` → 서버 꺼짐이면 안내 화면(런처 실행 방법 + 명령어 복사 버튼)
4. `POST /api/info` → 제목·썸네일·길이 표시
5. 프리셋 선택 → 다운로드 → jobId 발급 → SSE 진행률 바 갱신
6. 팝업 닫아도 서버가 계속 실행. 팝업은 마지막 jobId를 `chrome.storage.session`에 저장, 재오픈 시 `GET /api/jobs/:id`로 복구
7. 완료 → "다운로드 완료: 파일명" 표시

동시성 규칙: 동시 다운로드 1개만 허용. 진행 중 신규 요청은 "이미 다운로드 중입니다"로 거부. 큐·병렬 처리는 범위 외.

## 오류 처리

| 상황 | 처리 |
|---|---|
| 서버 미실행 | 팝업 안내 화면: 플랫폼별 런처 실행 방법 + `node server.mjs` 명령어 복사 버튼 |
| yt-dlp/ffmpeg 미설치 | `setup.mjs` 실행 안내. `/api/health`가 누락 구성요소를 리포트 |
| yt-dlp 다운로드 실패 (서명 변경·지역 차단) | stderr 분류 → "yt-dlp 업데이트 필요 (`setup.mjs` 재실행)" 등 의미 있는 메시지 + 접이식 원본 에러 |
| 비공개·연령제한 영상 | "로그인이 필요한 영상입니다" 안내. 쿠키 연동은 범위 외 |
| 이미 진행 중인 다운로드 | 거부 + 현재 진행률 표시 |
| 포트 8765 충돌 | 시작 시 명확한 에러 메시지, 포트는 옵션으로 변경 가능 |
| Node 미설치 (수신자) | 런처가 감지해 Node 다운로드 페이지를 연다 |

## 테스트 (모노레포 관례: `node --test`)

- 단위: `presets.ts` 매핑, YouTube URL 판별(확장·서버 공용 로직), yt-dlp 진행률/에러 파싱
- 통합: 가짜 yt-dlp 실행 파일(스텁)로 health/info/download/SSE 진행률 검증
- 확장 프로그램: URL 판별 단위 테스트, UI는 수동 체크리스트로 문서화
- 배포 검증: packaging 스크립트가 생성한 zip 구조 무결성 체크

## 문서 (배포 zip 포함)

### README.md (사람용)

- 사전 요구: Node.js 설치 (macOS/Windows 각 설치 링크)
- 빠른 시작 3단계: ① `setup.mjs` 실행 ② 런처 실행 ③ Chrome 개발자 모드에서 확장 로드
- 사용법 스크린샷 수준 설명

### AGENTS.md (AI 에이전트용 — 핵심 산출물)

1. 아키텍처 개요와 구성요소 역할 표
2. 설치 절차: 각 단계마다 검증 명령과 기대 출력을 명시해 에이전트가 스스로 성공/실패를 판정
3. 명령 레퍼런스: setup / start / 포트 변경 / 저장 위치 변경
4. 트러블슈팅 표: 오류 메시지 → 원인 → 해결 절차
5. FAQ: 자주 예상되는 질문과 답
6. 제약 사항: Chrome Web Store 게재 금지, 쿠키 연동 없음, 동시 다운로드 1개 등 "에이전트가 임의로 시도하지 말아야 할 것"

`topics/youtube-video-downloader/docs/`에 원본을 유지하고, packaging 스크립트가 배포 zip에 복사한다.

## 법적·정책적 유의사항

- YouTube 이용약관상 콘텐츠 다운로드는 원칙적으로 금지. 본 도구는 소규모 비공개 개인 이용 목적으로만 배포하며, 공개 배포나 상업적 이용을 지원하지 않는다.
- Chrome Web Store 정책상 이런 기능의 확장 프로그램 게재는 불가하므로 스토어 게재 경로를 만들지 않는다.
