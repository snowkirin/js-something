# Air-gapped and Build-time Catalog Deployment

이 가이드는 Google Sheets와 GitHub에 접근할 수 없는 폐쇄망에서 현재 애플리케이션을 실행하는 방법을 설명합니다. 이 모드는 실행 중 catalog reload 대신 빌드 입력으로 제공된 `messages/*.json`을 사용합니다.

## 지원 범위

| 항목 | Runtime reload 모드 | 폐쇄망 bundled 모드 |
| --- | --- | --- |
| 서버가 사용하는 catalog | 시작 시 또는 webhook 수신 시 GitHub에서 조회한 JSON | 빌드 입력의 `messages/*.json` |
| 번역 반영 시점 | 실행 중인 Node 프로세스의 catalog 교체 후 | 새 애플리케이션 빌드와 배포 후 |
| 실행 환경의 외부 연결 | GitHub Contents API와 inbound webhook 필요 | 번역 기능에는 필요 없음 |
| `I18N_RUNTIME_ENABLED` | `true` | `false` 또는 미설정 |

폐쇄망 bundled 모드는 **빌드 타임 catalog snapshot**을 사용하는 방식입니다. Next.js `output: 'export'`를 사용하는 정적 사이트 배포는 아닙니다. 현재 프로젝트는 `output: 'standalone'`인 Node 서버를 실행하되 번역 데이터만 빌드 산출물에 포함합니다.

## 빌드에 포함되는 번역

`src/i18n/runtime/catalog-store.ts`는 다음 파일을 직접 import하고 초기 catalog로 설치합니다.

```text
messages/en.json
messages/ko.json
```

`pnpm --filter @js-something/i18n-runtime-sync build`는 `next build`만 실행합니다. 이 명령은 Google Sheet를 읽거나 `i18n:sync`를 자동 실행하지 않습니다. 따라서 빌드에 포함되는 번역은 **빌드를 시작할 때 작업 트리에 존재하는 `messages/*.json`의 snapshot**입니다.

## 권장 반입 흐름

외부 서비스 접근이 허용된 준비 구간에서 catalog를 먼저 생성하고 검증합니다.

```bash
pnpm --filter @js-something/i18n-runtime-sync i18n:sync
pnpm --filter @js-something/i18n-runtime-sync i18n:validate
git diff -- topics/i18n-runtime-sync/messages/
```

검토된 catalog commit 또는 승인된 소스 bundle을 조직의 반입 절차에 따라 폐쇄망으로 전달합니다. Google service-account JSON과 GitHub token은 전달하지 않습니다. `i18n:sync`는 Google 인증과 Sheets API 연결이 필요하므로 폐쇄망 내부 빌드 단계에서 실행하지 않습니다.

폐쇄망에서는 반입된 catalog를 다시 검증한 다음 빌드합니다.

```bash
pnpm --filter @js-something/i18n-runtime-sync i18n:validate
pnpm --filter @js-something/i18n-runtime-sync test
pnpm --filter @js-something/i18n-runtime-sync typecheck
I18N_RUNTIME_ENABLED=false pnpm --filter @js-something/i18n-runtime-sync build
```

번역을 변경하려면 동일한 반입, 검증, 빌드, 배포 절차를 반복합니다. 실행 중인 서버는 외부 catalog 변경을 감지하지 않으며 기존 빌드의 번역을 계속 사용합니다.

## 폐쇄망 런타임 설정

빌드와 실행 환경 모두 runtime reload를 비활성화합니다.

```env
I18N_RUNTIME_ENABLED=false
```

다음 값은 bundled 모드에 필요하지 않으므로 설정하지 않습니다.

```text
I18N_GITHUB_OWNER
I18N_GITHUB_REPO
I18N_GITHUB_REF
I18N_GITHUB_TOKEN
I18N_GITHUB_WEBHOOK_SECRET
```

`I18N_RUNTIME_ENABLED=false`는 시작 시 GitHub catalog 조회를 건너뛰지만 reload API route 자체를 제거하지는 않습니다. `I18N_GITHUB_WEBHOOK_SECRET`을 설정하지 않으면 `/api/internal/i18n/reload`는 원격 조회 전에 `503`을 반환합니다. 폐쇄망 경계에서도 해당 경로로 외부 요청이 들어오지 않도록 ingress 정책을 적용합니다.

`.env.example`을 그대로 운영 환경에 사용하지 마십시오. 예제의 GitHub 값과 webhook secret placeholder 대신 위 값들을 모두 제거한 폐쇄망 전용 환경 설정을 사용합니다.

## 완전 오프라인 빌드 준비

번역 기능이 외부 연결을 요구하지 않는 것과 전체 애플리케이션을 완전 오프라인으로 빌드할 수 있는 것은 별개입니다. 현재 Dockerfile의 다음 단계는 기본적으로 외부 artifact를 가져올 수 있습니다.

- `FROM node:22-alpine`의 base image 조회
- `corepack prepare pnpm@10.27.0 --activate`의 pnpm 준비
- `pnpm install --frozen-lockfile`의 npm package 설치

완전한 에어갭 안에서 빌드하려면 조직 정책에 맞게 다음 중 하나를 준비합니다.

1. 외부 준비 구간에서 검증·서명한 최종 Docker image를 만들고 image archive로 반입
2. 폐쇄망 내부 container registry와 npm registry mirror 사용
3. 승인된 base image, pnpm 실행 파일, pnpm store를 사전 반입하고 offline install 사용

어떤 방식을 사용하든 lockfile을 유지하고 반입 artifact의 checksum, provenance, 취약점 검사 결과를 함께 보존합니다.

## 검증 체크리스트

- [ ] 반입한 `messages/*.json`이 코드 리뷰 또는 승인 절차를 통과함
- [ ] `i18n:validate`, test, typecheck, build가 폐쇄망 입력만으로 성공함
- [ ] 빌드와 실행 환경에서 `I18N_RUNTIME_ENABLED=false`임
- [ ] 모든 `I18N_GITHUB_*` 값, 특히 webhook secret이 설정되지 않음
- [ ] `/en`과 `/ko`가 외부 연결 없이 bundled 문구를 렌더링함
- [ ] `/api/internal/i18n/reload`가 외부 ingress에 노출되지 않음
- [ ] 번역 변경 시 새 catalog snapshot과 새 배포 artifact가 생성됨
