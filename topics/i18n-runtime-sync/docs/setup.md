# End-to-end Setup

This guide configures the complete flow for one Node.js or Docker deployment.
Run all shell commands from the monorepo root unless stated otherwise.

이 문서는 현재 모노레포의 경로와 package 이름을 그대로 사용하는 실행 가이드입니다. 다른 Next.js 저장소에 구조를 옮기는 경우에는 먼저 [`adoption-guide.md`](adoption-guide.md)의 파일 매핑과 단일 저장소/모노레포 차이를 확인합니다.

## 1. Prepare the repository

```bash
pnpm install --frozen-lockfile
cp topics/i18n-runtime-sync/.env.example topics/i18n-runtime-sync/.env.local
pnpm --filter @js-something/i18n-runtime-sync test
pnpm --filter @js-something/i18n-runtime-sync i18n:validate
pnpm --filter @js-something/i18n-runtime-sync build
```

The committed starter catalogs are located at:

```text
topics/i18n-runtime-sync/messages/en.json
topics/i18n-runtime-sync/messages/ko.json
```

They are bundled into the Docker image and remain the final fallback.

## 2. Create the Google Sheet

Create a sheet tab named `translations` with this header and shape:

| key | description | en | ko |
| --- | --- | --- | --- |
| Home.title | Main heading | Runtime translations | 런타임 번역 |
| Home.description | Main body | Edit the sheet | Sheet를 편집하세요 |

Rules enforced by `pnpm --filter @js-something/i18n-runtime-sync i18n:sync`:

- `key`, `en`, and `ko` columns are required.
- `key` is a unique dot-separated object path.
- `en` is the configured default locale and cannot be blank.
- A blank `ko` cell falls back to the `en` value.
- A namespace cannot also be a message. `Home` and `Home.title` conflict.
- `__proto__`, `constructor`, and `prototype` path segments are rejected.
- Every generated string must have valid ICU message syntax.
- Sheet keys must exactly match the committed `messages/*.json` schema. Adding or removing an application key requires a code-reviewed catalog change first.

## 3. Create the Google service account

1. Create or select a Google Cloud project.
2. Enable **Google Sheets API**.
3. Create a service account dedicated to translation sync.
4. Create a JSON key for that service account.
5. Share the translation sheet with the service account email as **Viewer**.

The workflow requests only this OAuth scope:

```text
https://www.googleapis.com/auth/spreadsheets.readonly
```

Do not commit the JSON key.

## 4. Configure GitHub Actions

Repository **Settings → Secrets and variables → Actions**:

### Secret

| Name | Value |
| --- | --- |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Entire service-account JSON document |

### Variables

| Name | Example |
| --- | --- |
| `GOOGLE_SHEET_ID` | ID between `/d/` and `/edit` in the Sheet URL |
| `GOOGLE_SHEET_RANGE` | `translations!A1:Z` |

Repository **Settings → Actions → General → Workflow permissions** must allow the sync workflow to write repository contents. The workflow itself narrows its token to:

```yaml
permissions:
  contents: write
```

`.github/workflows/sync-i18n.yml` runs from:

- Apps Script `workflow_dispatch`
- a 15-minute reconciliation schedule

It exits without a commit when the generated JSON is unchanged. The workflow checks out and commits to the branch selected by the dispatch or schedule event. Keep the Apps Script `GITHUB_REF` and the server's `I18N_GITHUB_REF` identical. The workflow file itself must exist on the repository default branch for GitHub's dispatch API to find it. Repositories with branch protection should grant a dedicated GitHub App bypass or change the workflow to open an approved pull request.

## 5. Configure Apps Script

Follow [`google-apps-script.md`](google-apps-script.md). The final trigger flow is:

```text
human edit in translations tab
  -> handleSheetEdit
  -> sync-i18n.yml workflow_dispatch
```

## 6. Configure runtime GitHub access

For a private repository, create a second read-only fine-grained token:

- Repository access: this repository only
- Contents: read

Do not reuse the Apps Script Actions-write token.

Set the Node server environment:

```env
I18N_RUNTIME_ENABLED=true
I18N_GITHUB_OWNER=your-organization
I18N_GITHUB_REPO=your-repository
I18N_GITHUB_REF=main
I18N_GITHUB_TOKEN=github_pat_read_only
I18N_GITHUB_WEBHOOK_SECRET=a-long-random-secret
```

`I18N_GITHUB_TOKEN` may be empty for a public repository. The webhook secret is always required for reload requests.

## 7. Configure the GitHub push webhook

Follow [`runtime-reload.md`](runtime-reload.md) to create a push webhook pointing to:

```text
https://your-app.example.com/api/internal/i18n/reload
```

Use the same secret as `I18N_GITHUB_WEBHOOK_SECRET`.

## 8. Run with Docker

```bash
docker build --file topics/i18n-runtime-sync/Dockerfile --tag next-intl-runtime-sync .

docker run --rm \
  --name next-intl-runtime-sync \
  -p 3000:3000 \
  --env-file topics/i18n-runtime-sync/.env.local \
  next-intl-runtime-sync
```

The server installs bundled catalogs first and then fetches `I18N_GITHUB_REF` when runtime mode is enabled. A GitHub startup failure is logged without preventing the server from starting.

Google Sheets와 GitHub에 접근할 수 없는 환경에서는 runtime 설정을 그대로 적용하지 않습니다. [`air-gapped-build.md`](air-gapped-build.md)에 따라 외부 구간에서 검증된 `messages/*.json`을 반입하고, `I18N_RUNTIME_ENABLED=false`와 미설정된 `I18N_GITHUB_*` 환경으로 빌드·실행합니다.

## 9. Verify the full flow

1. Edit a value in the `translations` tab.
2. Confirm the standalone Apps Script execution succeeded.
3. Confirm **Sync i18n catalogs** completed in GitHub Actions.
4. Confirm the bot committed changed `topics/i18n-runtime-sync/messages/*.json` files.
5. Confirm the repository push webhook received a `2xx` response.
6. Refresh `/en` or `/ko` and confirm the new copy is rendered.

If one stage fails, use [`operations.md`](operations.md) to locate the responsible boundary without modifying downstream systems.

## Adding a locale

Adding a locale is intentionally a code-reviewed change:

1. Add the locale to `topics/i18n-runtime-sync/src/i18n/config.ts`.
2. Add its bundled `topics/i18n-runtime-sync/messages/<locale>.json`.
3. Import it into `topics/i18n-runtime-sync/src/i18n/runtime/catalog-store.ts` and add it to `bundledCatalogs`.
4. Add the locale column to the Google Sheet.
5. Add/update converter and runtime tests.
6. Run the complete verification suite.
