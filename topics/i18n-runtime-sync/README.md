# Next.js Runtime i18n Sync Starter

Google Sheet에서 관리하는 번역을 GitHub에 JSON으로 기록하고, 단일 Next.js Node 서버가 Redis나 재배포 없이 새 catalog를 reload하는 보일러플레이트입니다.

## Data flow

```text
Google Sheet edit
  -> standalone Google Apps Script
  -> GitHub Actions workflow_dispatch
  -> Google Sheets API
  -> topics/i18n-runtime-sync/messages/en.json + topics/i18n-runtime-sync/messages/ko.json
  -> validated bot commit
  -> signed GitHub push webhook
  -> POST /api/internal/i18n/reload
  -> exact commit loaded from GitHub Contents API
  -> atomic in-memory catalog swap
  -> Next.js route revalidation
```

GitHub은 번역 이력과 복구를 위한 durable source이고, Node 프로세스 메모리는 사용자 요청에서 읽는 hot copy입니다. GitHub API를 사용자 요청마다 호출하지 않습니다.

## Monorepo placement

애플리케이션 코드, 의존성, Dockerfile, Apps Script, 번역 JSON과 운영 문서는 모두 이 topic이 소유합니다. 저장소 루트에는 pnpm workspace/lockfile과 GitHub가 요구하는 `.github/workflows`만 둡니다. 런타임 loader는 같은 저장소의 `topics/i18n-runtime-sync/messages` 경로를 정확한 커밋 SHA로 조회합니다.

## Included

- Next.js 16 App Router, React 19, `next-intl` 4
- 영어/한국어 locale routing
- Google Sheet 행을 nested JSON으로 변환하는 Node 스크립트
- 코드로 승인된 key schema, locale key 일치, 중복 key, namespace 충돌, prototype pollution, ICU 문법 검증
- last-known-good를 보존하는 원자적 runtime catalog store
- GitHub Contents API exact-SHA loader
- HMAC-SHA256 GitHub webhook endpoint
- standalone Google Apps Script와 installable edit trigger
- catalog sync 및 CI GitHub Actions workflows
- standalone Next.js Docker image
- Vitest 단위 테스트와 운영 문서

## Quick start

Requirements:

- Node.js 22 이상
- pnpm 10.27.0

다음 명령은 저장소 루트에서 실행합니다.

```bash
pnpm install --frozen-lockfile
cp topics/i18n-runtime-sync/.env.example topics/i18n-runtime-sync/.env.local
pnpm --filter @js-something/i18n-runtime-sync test
pnpm --filter @js-something/i18n-runtime-sync dev
```

Open `http://localhost:3000`. `next-intl` proxy가 기본 locale 경로로 redirect합니다.

Runtime reload를 사용하지 않으면 `messages/*.json`만 사용합니다.

```env
I18N_RUNTIME_ENABLED=false
```

폐쇄망에서는 외부 구간에서 catalog를 동기화·검증한 뒤 `messages/*.json`을 빌드에 포함하고, runtime GitHub 설정 없이 새 빌드를 배포합니다. 전체 절차와 오프라인 dependency 준비 조건은 [`docs/air-gapped-build.md`](docs/air-gapped-build.md)를 참고합니다.

이 저장소에서 전체 자동화를 사용하려면 [`docs/setup.md`](docs/setup.md)의 순서를 따릅니다. 다른 Next.js 프로젝트로 이 구조를 옮기려면 먼저 [`docs/adoption-guide.md`](docs/adoption-guide.md)를 읽습니다.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm --filter @js-something/i18n-runtime-sync dev` | Local Next.js development server |
| `pnpm --filter @js-something/i18n-runtime-sync build` | Production standalone build |
| `pnpm --filter @js-something/i18n-runtime-sync start` | Start the built Next.js server |
| `pnpm --filter @js-something/i18n-runtime-sync test` | Run unit tests |
| `pnpm --filter @js-something/i18n-runtime-sync lint` | Run ESLint |
| `pnpm --filter @js-something/i18n-runtime-sync typecheck` | Run TypeScript without emitting files |
| `pnpm --filter @js-something/i18n-runtime-sync i18n:sync` | Read the Google Sheet and replace `messages/*.json` |
| `pnpm --filter @js-something/i18n-runtime-sync i18n:validate` | Validate committed locale catalogs |

Docker는 저장소 루트를 build context로 사용합니다.

```bash
docker build --file topics/i18n-runtime-sync/Dockerfile --tag next-intl-runtime-sync .
```

## Documentation

- [Portable adoption guide for other Next.js projects](docs/adoption-guide.md)
- [Air-gapped and build-time catalog deployment](docs/air-gapped-build.md)
- [End-to-end setup](docs/setup.md)
- [Google Apps Script](docs/google-apps-script.md)
- [Runtime reload and GitHub webhook](docs/runtime-reload.md)
- [Operations, rollback, and troubleshooting](docs/operations.md)
- [Approved architecture](docs/superpowers/specs/2026-07-24-i18n-runtime-sync-design.md)
- [Original standalone implementation plan (historical)](docs/superpowers/plans/2026-07-24-i18n-runtime-sync.md)

## Scope

This starter intentionally targets **one Node.js process**. Multiple replicas can each hold a different in-memory catalog if a webhook delivery fails. Before horizontal scaling, replace the in-memory store with a coordinated shared store or guarantee fan-out and reconciliation for every process.

An already rendered browser screen does not live-update. New navigation, refresh, or a newly revalidated request uses the latest catalog.
