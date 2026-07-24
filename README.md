# Next.js Runtime i18n Sync Starter

Google Sheet에서 관리하는 번역을 GitHub에 JSON으로 기록하고, 단일 Next.js Node 서버가 Redis나 재배포 없이 새 catalog를 reload하는 보일러플레이트입니다.

## Data flow

```text
Google Sheet edit
  -> standalone Google Apps Script
  -> GitHub Actions workflow_dispatch
  -> Google Sheets API
  -> messages/en.json + messages/ko.json
  -> validated bot commit
  -> signed GitHub push webhook
  -> POST /api/internal/i18n/reload
  -> exact commit loaded from GitHub Contents API
  -> atomic in-memory catalog swap
  -> Next.js route revalidation
```

GitHub은 번역 이력과 복구를 위한 durable source이고, Node 프로세스 메모리는 사용자 요청에서 읽는 hot copy입니다. GitHub API를 사용자 요청마다 호출하지 않습니다.

## Included

- Next.js 16 App Router, React 19, `next-intl` 4
- 영어/한국어 locale routing
- Google Sheet 행을 nested JSON으로 변환하는 Node 스크립트
- locale key 일치, 중복 key, namespace 충돌, prototype pollution, ICU 문법 검증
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
- npm 10.9.8

```bash
npm ci
cp .env.example .env.local
npm test
npm run dev
```

Open `http://localhost:3000`. `next-intl` proxy가 기본 locale 경로로 redirect합니다.

Runtime reload를 사용하지 않으면 `messages/*.json`만 사용합니다.

```env
I18N_RUNTIME_ENABLED=false
```

전체 자동화를 사용하려면 [`docs/setup.md`](docs/setup.md)의 순서를 따릅니다.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local Next.js development server |
| `npm run build` | Production standalone build |
| `npm run start` | Start the built Next.js server |
| `npm test` | Run unit tests |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm run i18n:sync` | Read the Google Sheet and replace `messages/*.json` |
| `npm run i18n:validate` | Validate committed locale catalogs |

## Documentation

- [End-to-end setup](docs/setup.md)
- [Google Apps Script](docs/google-apps-script.md)
- [Runtime reload and GitHub webhook](docs/runtime-reload.md)
- [Operations, rollback, and troubleshooting](docs/operations.md)
- [Approved architecture](docs/superpowers/specs/2026-07-24-i18n-runtime-sync-design.md)
- [Implementation plan](docs/superpowers/plans/2026-07-24-i18n-runtime-sync.md)

## Scope

This starter intentionally targets **one Node.js process**. Multiple replicas can each hold a different in-memory catalog if a webhook delivery fails. Before horizontal scaling, replace the in-memory store with a coordinated shared store or guarantee fan-out and reconciliation for every process.

An already rendered browser screen does not live-update. New navigation, refresh, or a newly revalidated request uses the latest catalog.
