# 다른 Next.js 프로젝트에 적용하는 방법

이 문서는 이 저장소의 `i18n-runtime-sync` 구현을 다른 Next.js App Router 프로젝트로 옮기는 방법을 설명합니다. 예시는 `pnpm`, `next-intl`, GitHub Actions, Google Sheets, Google Apps Script, 단일 Node.js 서버를 기준으로 합니다.

## 먼저 이해할 핵심

Google Sheet나 GitHub의 JSON 파일이 바뀌었다고 실행 중인 Next.js 서버가 자동으로 그 내용을 알게 되는 것은 아닙니다. 이 구현은 다음 두 저장소를 구분합니다.

- **GitHub의 JSON**: 번역 이력, 코드 리뷰, 롤백을 담당하는 영구 저장소
- **Node.js 프로세스 메모리**: 실제 사용자 요청에서 읽는 빠른 런타임 저장소

전체 흐름은 다음과 같습니다.

```text
번역 담당자가 Google Sheet 수정
  -> Google Apps Script 설치형 onEdit 트리거
  -> GitHub Actions workflow_dispatch
  -> Google Sheets API로 전체 표 읽기
  -> JSON 변환 및 schema/ICU 검증
  -> GitHub에 JSON commit
  -> GitHub push webhook
  -> 실행 중인 Node 서버의 reload API
  -> webhook payload의 정확한 commit SHA로 JSON 조회
  -> 전체 locale 검증 후 메모리 catalog 원자적 교체
  -> Next.js route revalidation
  -> 다음 새 요청 또는 브라우저 새로고침에 반영
```

따라서 **GitHub 저장만으로는 즉시 반영되지 않으며**, push webhook과 실행 중인 서버의 reload endpoint가 함께 있어야 합니다.

## 이 방식이 맞는 배포 환경

| 배포 형태 | 적합 여부 | 이유 |
| --- | --- | --- |
| 단일 `next start` Node 프로세스 | 적합 | 하나의 메모리 catalog만 갱신하면 됨 |
| 단일 Docker 컨테이너 | 적합 | 컨테이너 안에서 하나의 Node 프로세스가 실행됨 |
| PM2 cluster 또는 여러 Node 프로세스 | 추가 설계 필요 | webhook을 받은 프로세스만 갱신될 수 있음 |
| 여러 Kubernetes replica | 추가 설계 필요 | 모든 replica에 fan-out하거나 공유 저장소가 필요함 |
| Vercel 같은 serverless/edge 함수 | 부적합 | 프로세스 메모리의 수명과 인스턴스 일관성을 보장할 수 없음 |
| 정적 export | 부적합 | reload endpoint와 서버 메모리가 없음 |
| 폐쇄망의 단일 Node/Docker 배포 | bundled 모드로 적합 | 검증된 `messages/*.json`을 빌드에 포함하고 runtime reload를 비활성화함 |

단일 프로세스라면 Redis는 필요하지 않습니다. 여러 프로세스나 여러 replica로 확장할 때 Redis pub/sub, 외부 KV, 각 replica fan-out, 짧은 주기의 pull 같은 조정 방식을 추가합니다.

## 구성요소별 책임

| 구성요소 | 책임 | 비밀정보 |
| --- | --- | --- |
| Google Sheet | 사람이 번역을 편집하는 UI | 없음 |
| Apps Script | 편집 이벤트를 GitHub workflow 호출로 변환 | Actions-write GitHub token |
| GitHub Actions | Sheet 조회, 검증, JSON commit | Google service-account JSON |
| GitHub repository | 승인된 JSON 이력과 webhook 발생 | 없음 |
| Next.js Node 서버 | exact-SHA JSON 조회, 검증, 메모리 교체 | Contents-read token, webhook secret |

Apps Script는 번역 JSON을 직접 만들지 않습니다. 변환과 검증은 버전 관리되는 Node 스크립트와 GitHub Actions에서만 수행하여 로컬, CI, 운영이 같은 규칙을 사용하게 합니다.

## 가져와야 할 파일

현재 예제에서 파일별 역할은 다음과 같습니다.

| 파일 | 역할 | 다른 프로젝트에서 수정할 부분 |
| --- | --- | --- |
| `src/i18n/config.ts` | locale 목록과 기본 locale | 프로젝트 locale로 변경 |
| `src/i18n/catalog.ts` | catalog, locale key, ICU, 승인 schema 검증 | 보통 그대로 사용 |
| `src/i18n/sheet-values.ts` | Sheet 행을 nested JSON으로 변환 | header 또는 fallback 정책 변경 시 수정 |
| `src/i18n/google-sheets.ts` | Sheets Values API URL/응답 처리 | 보통 그대로 사용 |
| `src/i18n/runtime/catalog-store.ts` | bundled fallback과 메모리 catalog 관리 | locale JSON import 추가/변경 |
| `src/i18n/runtime/github-source.ts` | GitHub Contents API로 exact-SHA catalog 조회 | `catalogDirectory` 변경 |
| `src/i18n/runtime/github-webhook.ts` | HMAC 서명과 push payload 검증 | 보통 그대로 사용 |
| `src/app/api/internal/i18n/reload/route.ts` | GitHub webhook endpoint | import alias/route 위치 조정 |
| `src/i18n/request.ts` | `next-intl`에 메모리 catalog 공급 | 기존 request config와 병합 |
| `src/instrumentation.ts` | Node 시작 시 원격 catalog 초기화 | 기존 instrumentation과 병합 |
| `scripts/sync-i18n.ts` | Sheet 조회, 변환, schema 검증, JSON 저장 | 메시지 경로 변경 |
| `scripts/validate-i18n.ts` | 저장된 JSON 검증 | 메시지 경로 변경 |
| `.github/workflows/sync-i18n.yml` | 자동 동기화와 commit | package filter와 파일 경로 변경 |
| `apps-script/Code.gs` | edit trigger와 workflow dispatch | Script Properties로 설정 |
| `apps-script/appsscript.json` | Apps Script OAuth scope | 보통 그대로 사용 |

테스트 파일도 함께 옮겨야 합니다. 특히 webhook 서명, exact-SHA 조회, schema mismatch, invalid ICU, 중복 key, namespace 충돌 테스트는 운영 중 잘못된 번역이 현재 catalog를 덮어쓰지 못하게 하는 안전장치입니다.

## 단일 저장소와 모노레포 경로 차이

이 예제는 pnpm 모노레포이므로 애플리케이션 경로가 `topics/i18n-runtime-sync`입니다. 일반적인 단일 Next.js 저장소에서는 다음처럼 치환합니다.

| 이 예제 | 단일 Next.js 저장소 |
| --- | --- |
| `topics/i18n-runtime-sync/messages` | `messages` |
| `topics/i18n-runtime-sync/src` | `src` |
| `pnpm --filter @js-something/i18n-runtime-sync <script>` | `pnpm <script>` |
| `git add topics/i18n-runtime-sync/messages/` | `git add messages/` |
| `catalogDirectory = 'topics/i18n-runtime-sync/messages'` | `catalogDirectory = 'messages'` |
| `outputFileTracingRoot` 설정 | 일반적으로 제거 가능 |

모노레포의 `pnpm --filter`에는 폴더명이 아니라 대상 `package.json`의 정확한 `name`을 사용합니다. 이 예제에서는 `i18n-runtime-sync`가 아니라 `@js-something/i18n-runtime-sync`입니다.

### 이식 전에 반드시 바꿀 값

- [ ] `src/i18n/config.ts`: `locales`, `defaultLocale`
- [ ] `catalog-store.ts`: locale별 bundled JSON import와 `bundledCatalogs`
- [ ] `github-source.ts`: repository 안의 `catalogDirectory`
- [ ] `sync-i18n.ts`, `validate-i18n.ts`: 로컬 `messages` 경로
- [ ] `sync-i18n.yml`: package filter, Node/pnpm 버전, `git add` 경로
- [ ] Apps Script Properties: Sheet, repository, workflow, branch, token
- [ ] GitHub Actions: `GOOGLE_SHEET_ID`, `GOOGLE_SHEET_RANGE`, service-account secret
- [ ] Node 환경변수: owner, repository 이름, branch, read token, webhook secret
- [ ] `next.config.ts`: 단일 저장소라면 monorepo 전용 `outputFileTracingRoot` 제거
- [ ] 배포 topology: 하나의 장기 실행 Node 프로세스인지 확인

## 1. Next.js와 next-intl 기준선 준비

기존 프로젝트가 이미 `next-intl`을 사용한다면 현재 routing과 provider 구성을 유지하고 catalog를 불러오는 부분만 메모리 store로 교체합니다. 새 프로젝트라면 먼저 공식 App Router 가이드대로 `next-intl`의 request config, plugin, locale routing을 구성합니다.

필요한 런타임 패키지는 다음과 같습니다. 프로젝트의 기존 Next.js/React 버전은 이 예제 버전으로 강제 변경하지 않습니다.

```bash
pnpm add next-intl google-auth-library @formatjs/icu-messageformat-parser
pnpm add --save-dev tsx vitest
```

다음 script를 애플리케이션 `package.json`에 추가합니다.

```json
{
  "scripts": {
    "i18n:sync": "tsx scripts/sync-i18n.ts",
    "i18n:validate": "tsx scripts/validate-i18n.ts"
  }
}
```

`next.config.ts`에는 `next-intl` plugin을 연결합니다. Docker standalone 출력이 필요할 때만 `output: 'standalone'`을 사용합니다.

## 2. 프로젝트에 맞게 catalog 설정 변경

최소한 다음 세 곳을 확인합니다.

1. `src/i18n/config.ts`의 `locales`와 `defaultLocale`
2. `src/i18n/runtime/catalog-store.ts`의 bundled JSON import와 `bundledCatalogs`
3. `src/i18n/runtime/github-source.ts`의 `catalogDirectory`

커밋된 `messages/<locale>.json`은 단순 예제가 아니라 **애플리케이션이 허용하는 message key schema**입니다. Sheet에 새로운 key를 추가하려면 먼저 코드 변경으로 모든 locale JSON과 사용하는 컴포넌트를 추가하고 리뷰해야 합니다. 반대로 Sheet에서 애플리케이션 필수 key를 삭제하면 sync가 실패합니다.

이 순서는 오타나 미완성 Sheet가 운영 catalog 전체를 대체하는 일을 방지합니다.

## 3. Google Sheet 작성

첫 번째 행에 header를 작성하고 두 번째 행부터 번역을 입력합니다.

| A | B | C | D |
| --- | --- | --- | --- |
| `key` | `description` | `en` | `ko` |
| `Home.title` | 메인 제목 | `Hello` | `안녕하세요` |
| `Home.description` | 메인 설명 | `Edit the sheet` | `Sheet를 편집하세요` |

규칙:

- `key`와 모든 locale header가 필요합니다.
- `description`은 선택적인 작업자 설명이며 JSON에 포함되지 않습니다.
- key는 `Home.title` 같은 고유한 dot path입니다.
- 기본 locale 값은 비워 둘 수 없습니다.
- 다른 locale이 비어 있으면 이 구현은 기본 locale 문구를 사용합니다.
- 모든 locale의 key 집합은 같아야 합니다.
- ICU message 문법이 잘못되면 workflow가 실패합니다.
- `Home`과 `Home.title`처럼 message와 namespace가 겹치면 실패합니다.

즉, `A1`, `B1`, `C1`, `D1`에 header를 먼저 작성하고 실제 번역은 그 아래 행부터 입력합니다.

## 4. Google Sheets API 인증 준비

단순 API key가 아니라 읽기 전용 service account를 사용합니다.

1. Google Cloud 프로젝트를 생성하거나 선택합니다.
2. Google Sheets API를 활성화합니다.
3. 번역 sync 전용 service account를 생성합니다.
4. service-account JSON key를 생성합니다.
5. Sheet를 service-account 이메일에 **Viewer**로 공유합니다.

Google Cloud의 IAM 역할만으로는 개별 Sheet 접근 권한이 생기지 않습니다. 반드시 Sheet 자체를 service-account 이메일에 공유해야 합니다.

## 5. GitHub Actions 설정

이 workflow는 특정 GitHub Environment를 선언하지 않으므로 **Repository secrets와 Repository variables**를 사용합니다.

Repository **Settings → Secrets and variables → Actions**에 다음 값을 설정합니다.

### Repository secret

| 이름 | 값 |
| --- | --- |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | service-account JSON 문서 전체 |

### Repository variables

| 이름 | 예시 |
| --- | --- |
| `GOOGLE_SHEET_ID` | Sheet URL의 `/d/`와 `/edit` 사이 값 |
| `GOOGLE_SHEET_RANGE` | `translations!A1:Z` |

예를 들어 URL이 다음과 같다면:

```text
https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMn/edit
```

`GOOGLE_SHEET_ID`는 `1AbCdEfGhIjKlMn`입니다.

Repository **Settings → Actions → General → Workflow permissions**에서 Actions가 repository contents를 쓸 수 있게 설정합니다. Workflow도 다음처럼 최소 권한을 선언해야 합니다.

```yaml
permissions:
  contents: write
```

`.github/workflows/sync-i18n.yml`을 복사한 뒤 다음 값을 프로젝트에 맞게 바꿉니다.

- `pnpm --filter ...` package 이름
- `git add .../messages/` 경로
- Node.js와 pnpm 버전
- 필요하다면 동기화 대상 branch

Branch protection이 Actions의 직접 push를 막는 저장소라면 예외 권한이 있는 GitHub App을 사용하거나 workflow가 Pull Request를 생성하도록 변경합니다.

## 6. Google Apps Script 연결

Apps Script는 Sheet 편집을 감지해 GitHub Actions를 호출하는 작은 event bridge입니다.

### 프로젝트 만들기

1. `script.google.com`에서 standalone 프로젝트를 만듭니다.
2. `apps-script/Code.gs` 내용을 `Code.gs`에 복사합니다.
3. Project Settings에서 manifest 표시를 켭니다.
4. `apps-script/appsscript.json` 내용을 manifest에 복사합니다.

GitHub token을 Script Properties에 저장하므로 Sheet에 바인딩된 script보다 접근자를 제한할 수 있는 standalone project를 권장합니다.

### GitHub dispatch token

Fine-grained personal access token 기준:

- Repository access: 대상 repository만
- Repository permissions: **Actions - Read and write**

`403 Resource not accessible by personal access token`이 발생하면 대개 Actions write 권한 또는 대상 repository 선택이 빠진 것입니다.

### Script Properties

Apps Script **Project Settings → Script Properties**에 설정합니다.

| 이름 | 예시 |
| --- | --- |
| `SHEET_ID` | `1AbCdEfGhIjKlMn` |
| `SHEET_NAME` | `translations` |
| `GITHUB_OWNER` | `example-org` |
| `GITHUB_REPO` | `example-app` |
| `GITHUB_WORKFLOW` | `sync-i18n.yml` |
| `GITHUB_REF` | `main` |
| `GITHUB_TOKEN` | Actions-write fine-grained token |

`GITHUB_REPO`에는 URL이 아니라 repository 이름만 입력합니다.

### 승인과 trigger 설치

Apps Script editor에서 다음 순서로 한 번씩 실행합니다.

1. `testDispatch` 실행 및 Google 권한 승인
2. GitHub Actions에 workflow run이 생겼는지 확인
3. `installEditTrigger` 실행
4. 왼쪽 **Triggers**에서 `handleSheetEdit` / From spreadsheet / On edit 확인
5. 대상 Sheet의 번역 셀을 직접 수정하고 **Executions** 확인

이 방식은 Apps Script를 Web App으로 공개하는 방식이 아니므로 **Deploy 버튼을 누를 필요가 없습니다**. 설치형 trigger만 생성하면 됩니다.

사람이 Sheet UI에서 값을 수정하면 edit trigger가 실행됩니다. API나 다른 script가 셀을 수정한 경우에는 edit trigger가 실행되지 않을 수 있으므로 GitHub Actions의 주기 실행을 복구 경로로 유지합니다.

## 7. Node 서버 환경변수 설정

로컬에서는 Next.js 애플리케이션 package 루트의 `.env.local`에 입력합니다. 운영에서는 배포 플랫폼의 secret/environment 설정에 입력하고, Docker 이미지 안에 secret을 복사하지 않습니다.

```env
I18N_RUNTIME_ENABLED=true
I18N_GITHUB_OWNER=example-org
I18N_GITHUB_REPO=example-app
I18N_GITHUB_REF=main
I18N_GITHUB_TOKEN=replace-with-read-only-token
I18N_GITHUB_WEBHOOK_SECRET=replace-with-a-long-random-secret
```

주의사항:

- `I18N_GITHUB_REPO`는 `https://github.com/...`가 아니라 repository 이름입니다.
- public repository는 `I18N_GITHUB_TOKEN`을 비워 둘 수 있습니다.
- private repository token은 대상 repository의 **Contents - Read**만 부여합니다.
- Apps Script의 Actions-write token과 서버의 Contents-read token을 분리합니다.
- `I18N_GITHUB_REF`, Apps Script의 `GITHUB_REF`, workflow가 commit하는 branch는 같아야 합니다.
- `NEXT_PUBLIC_` prefix를 붙이지 않습니다. 모든 값은 서버 전용입니다.

`GOOGLE_SHEET_ID`, `GOOGLE_SHEET_RANGE`, `GOOGLE_SERVICE_ACCOUNT_JSON`은 GitHub Actions 또는 로컬 변환 스크립트에만 필요하며 운영 Node 서버에는 필요하지 않습니다. 로컬 `.env.local`의 Google 값을 사용해 변환 스크립트만 실행하려면 애플리케이션 package 루트에서 Node가 env 파일을 명시적으로 읽게 합니다.

```bash
node --env-file=.env.local --import tsx scripts/sync-i18n.ts
```

`tsx scripts/sync-i18n.ts`만 직접 실행하면 Next.js와 달리 `.env.local`을 자동으로 읽지 않습니다.

단일 Next.js 저장소의 Node 배포:

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

pnpm 모노레포의 Node 배포:

```bash
pnpm install --frozen-lockfile
pnpm --filter @your-scope/your-next-app build
pnpm --filter @your-scope/your-next-app start
```

두 경우 모두 명령은 실제 Next.js package의 `build`와 `start` script를 실행해야 합니다.

Docker 배포:

```bash
docker build --tag next-intl-runtime-sync --file Dockerfile .
docker run --rm -p 3000:3000 --env-file .env.local next-intl-runtime-sync
```

Docker는 실시간 번역 기능의 필수 조건이 아닙니다. 동일한 빌드 결과와 Node 버전을 배포 환경마다 재현하고 싶을 때 사용하는 packaging 수단입니다.

### 폐쇄망과 빌드 타임 catalog

폐쇄망에서는 `I18N_RUNTIME_ENABLED=false`로 설정하고 검증된 `messages/*.json`을 빌드에 포함합니다. `build` script는 `i18n:sync`를 자동 실행하지 않으므로, 외부 접근이 허용된 구간에서 catalog를 먼저 동기화한 뒤 승인된 commit 또는 source bundle을 반입해야 합니다. 번역 변경은 실행 중 reload가 아니라 새 빌드와 배포로 반영됩니다.

현재 구현의 구체적인 반입 순서, webhook 비활성화 조건, Docker/npm dependency의 오프라인 준비 방법은 [`air-gapped-build.md`](air-gapped-build.md)를 따릅니다.

## 8. GitHub push webhook 생성

Repository **Settings → Webhooks → Add webhook**에서 설정합니다.

| 항목 | 값 |
| --- | --- |
| Payload URL | `https://your-app.example.com/api/internal/i18n/reload` |
| Content type | `application/json` |
| Secret | `I18N_GITHUB_WEBHOOK_SECRET`와 같은 값 |
| Events | Just the push event |
| Active | 활성화 |

Endpoint는 원본 request body와 `X-Hub-Signature-256`을 HMAC-SHA256으로 검증합니다. Reverse proxy가 body를 변경하지 않도록 하고 endpoint는 public HTTPS로 노출하되 secret 검증을 제거하지 않습니다.

Webhook payload에 포함된 `after` commit SHA로 catalog를 읽는 이유는 branch 최신값을 읽는 동안 다음 commit이 들어오는 race를 막기 위해서입니다.

## 9. localhost에서 전체 흐름 테스트

GitHub은 `localhost`로 webhook을 보낼 수 없으므로 Smee 같은 임시 relay를 사용합니다.

1. `https://smee.io`에서 테스트 channel을 만듭니다.
2. GitHub webhook의 Payload URL을 Smee URL로 설정합니다.
3. Next.js 서버를 실행합니다.
4. 별도 terminal에서 Smee client를 실행합니다.

```bash
pnpm dev

# 별도 terminal
pnpm dlx smee-client \
  --url https://smee.io/YOUR_CHANNEL \
  --path /api/internal/i18n/reload \
  --port 3000
```

모노레포에서는 다음처럼 정확한 package 이름을 사용합니다.

```bash
pnpm --filter @your-scope/your-next-app dev
```

Smee는 로컬 검증용 relay입니다. 운영에서는 배포 서버의 실제 HTTPS 주소를 GitHub webhook에 직접 등록합니다.

## 10. 단계별 검증 순서

문제가 생겼을 때 한 번에 전체 경로를 수정하지 말고 다음 순서로 경계를 확인합니다.

### A. 정적 catalog

```bash
pnpm i18n:validate
pnpm test
pnpm typecheck
pnpm build
```

`I18N_RUNTIME_ENABLED=false`로 실행해 bundled JSON만으로 화면이 정상 렌더링되는지 확인합니다.

### B. Google Sheets 변환

GitHub Actions에서 `Sync i18n catalogs`를 수동 실행합니다.

확인할 결과:

- Sheet를 읽을 수 있음
- JSON 검증 성공
- 변경이 있으면 catalog commit 생성
- 변경이 없으면 `No translation changes`

### C. Apps Script dispatch

`testDispatch`를 실행하고 workflow run이 생성되는지 확인합니다. 이 단계는 Sheet trigger와 무관하게 GitHub token과 Script Properties만 검사합니다.

### D. 설치형 edit trigger

Sheet 번역 셀을 직접 수정한 후 다음을 확인합니다.

1. Apps Script **Executions** 성공
2. GitHub Actions 성공
3. catalog commit 생성
4. GitHub webhook delivery `2xx`
5. Node 로그의 reload 성공
6. `/en`, `/ko` 새 요청 또는 새로고침에서 변경 문구 확인

### E. 재시작 복구

Node 서버를 재시작하고 최신 configured branch의 catalog를 다시 불러오는지 확인합니다. GitHub 조회가 실패하면 bundled catalog로 기동하고 오류를 로그에 남겨야 합니다.

## 런타임 안전장치

정상적인 Sheet sync 경로는 다음 조건을 확인한 뒤에만 catalog commit을 만들고 현재 catalog를 교체합니다.

- 모든 설정 locale 파일을 가져옴
- 모든 locale의 key 집합이 일치함
- GitHub Actions에서 application이 승인한 key schema와 일치함
- 모든 leaf 값이 문자열임
- 모든 message가 유효한 ICU 문법임
- webhook signature와 branch가 일치함

Node reload endpoint는 원격 catalog의 locale key 일치와 ICU 문법을 다시 확인한 뒤 한 번에 교체합니다. 중간에 한 locale이라도 실패하면 기존 last-known-good catalog를 유지합니다.

Workflow를 거치지 않고 사람이 JSON을 직접 commit하면 승인 schema 검사를 우회할 수 있습니다. 생성된 `messages/*.json`은 직접 편집하지 말고, branch protection과 필수 CI로 `i18n:validate` 및 애플리케이션 테스트를 강제합니다.

## 자주 발생하는 오류

| 증상 | 확인할 곳 |
| --- | --- |
| `workflow dispatch failed: 403` | Apps Script token의 Actions write 권한과 repository 선택 |
| workflow가 Sheet를 읽을 때 `403` | Sheet가 service-account 이메일에 Viewer로 공유됐는지 확인 |
| workflow를 찾지 못함 | `GITHUB_WORKFLOW` 파일명과 default branch에 workflow 존재 여부 |
| `Missing required key` | Sheet가 committed catalog schema의 모든 key를 포함하는지 확인 |
| webhook `401` | GitHub secret과 Node env가 같은지, raw body가 변경되지 않았는지 확인 |
| webhook `202` | push branch와 `I18N_GITHUB_REF`가 같은지 확인 |
| webhook `502` | Contents-read token, owner/repo, commit 안의 locale 파일, catalog 검증 오류 |
| workflow 성공 후 화면이 그대로임 | webhook delivery, Node reload 로그, 브라우저 refresh 순서로 확인 |
| 서버 재시작 후 bundled 문구로 돌아감 | startup GitHub 조회 설정과 token 확인 |
| 일부 서버만 새 문구를 표시함 | 여러 프로세스/replica가 실행 중인지 확인 |

## 운영 확장 시 결정할 항목

### 이미 열린 브라우저도 자동 갱신

현재 구현은 새 요청과 refresh에 반영됩니다. 열린 React 화면까지 자동 갱신하려면 별도의 SSE/WebSocket 알림과 `router.refresh()`를 추가합니다.

### 여러 서버로 확장

다음 중 하나를 선택해야 합니다.

- webhook을 모든 replica에 전달하고 실패를 재시도
- Redis 같은 shared store/pub-sub 도입
- object storage/CDN을 source로 사용하고 짧은 TTL로 pull
- 각 replica가 주기적으로 GitHub ref를 비교해 reconciliation

어떤 방식을 사용하든 새 catalog 전체 검증과 last-known-good 보존 원칙은 유지합니다.

### 별도 번역 repository 사용

가능하지만 다음을 함께 변경해야 합니다.

- sync workflow가 실행되고 JSON을 commit할 repository
- push webhook을 생성할 repository
- Node의 `I18N_GITHUB_OWNER`, `I18N_GITHUB_REPO`, read token
- `github-source.ts`의 catalog 경로

애플리케이션 schema와 번역 repository가 분리되면 schema version 전달 방식도 추가해야 하므로 처음에는 같은 repository를 권장합니다.

## 배포 전 체크리스트

- [ ] 모든 locale과 bundled JSON이 코드 리뷰됨
- [ ] `i18n:validate`, test, typecheck, build 성공
- [ ] service account는 Sheet Viewer 권한만 보유
- [ ] Actions-write token과 Contents-read token이 분리됨
- [ ] secret은 Repository secrets, Script Properties, 배포 환경에만 저장됨
- [ ] GitHub webhook은 `application/json`, push only, HMAC secret 사용
- [ ] 운영 Node 서버는 단일 프로세스임
- [ ] startup remote fetch 실패 시 bundled catalog로 정상 기동함
- [ ] 잘못된 Sheet가 commit되지 않고 기존 화면을 유지함
- [ ] Sheet 직접 수정부터 화면 새로고침까지 end-to-end 검증함
- [ ] Git revert로 이전 번역을 복구하는 절차를 확인함

## 이 저장소에서 바로 실행할 때

이 예제를 그대로 실행하는 명령과 실제 설정값 위치는 다음 문서를 사용합니다.

- [End-to-end setup](setup.md)
- [Google Apps Script setup](google-apps-script.md)
- [Runtime reload and GitHub webhook](runtime-reload.md)
- [Operations and troubleshooting](operations.md)

## 공식 참고 자료

- [next-intl: Next.js App Router 시작하기](https://next-intl.dev/docs/getting-started/app-router)
- [next-intl: request configuration과 remote messages](https://next-intl.dev/docs/usage/configuration)
- [Google: Apps Script installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)
- [Google: service-account credentials](https://developers.google.com/workspace/guides/create-credentials)
- [Google: Sheets API 개념과 spreadsheet ID](https://developers.google.com/workspace/sheets/api/guides/concepts)
- [GitHub: workflow dispatch REST API](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)
- [GitHub: repository contents REST API](https://docs.github.com/en/rest/repos/contents#get-repository-content)
- [GitHub: webhook signature 검증](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries)
- [GitHub: Smee를 사용한 webhook 전달 테스트](https://docs.github.com/en/webhooks/using-webhooks/handling-webhook-deliveries)
