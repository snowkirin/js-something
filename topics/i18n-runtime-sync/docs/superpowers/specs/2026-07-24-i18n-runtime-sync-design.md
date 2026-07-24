# Runtime i18n Sync Design

## Goal

Provide a Next.js and `next-intl` boilerplate where translators edit a private Google Sheet, GitHub Actions converts the sheet to versioned JSON, and a single running Node.js server reloads the committed catalogs without Redis, Kubernetes, or a redeploy.

## Success Criteria

- Human edits to the configured translation sheet trigger a GitHub Actions workflow through a standalone Google Apps Script project.
- The workflow reads the sheet with a read-only Google service account, validates every catalog, writes `topics/i18n-runtime-sync/messages/<locale>.json`, and commits only real changes.
- The running Node.js process receives a signed GitHub push webhook, fetches the exact committed catalogs by commit SHA, validates all locales, and swaps them atomically in memory.
- A reload failure never replaces the last known-good catalog.
- Next.js revalidates rendered routes after a successful reload so a new request sees the new copy.
- The Docker image contains bundled catalogs as a startup and outage fallback.
- The project includes tests, local commands, Docker configuration, Apps Script source, GitHub Actions workflows, and operator documentation.

## Boundaries

- Deployment target: one Node.js process, optionally packaged as one Docker container.
- No Redis, database, Kubernetes, shared filesystem, or translation management dependency.
- An already rendered browser view is not pushed new text; refresh or navigation is required.
- Production deployment itself is platform-specific. The boilerplate builds a standalone Docker image but does not authenticate to a particular hosting provider.
- GitHub remains the durable catalog history. Process memory is only the hot runtime copy.

## Architecture

```text
Google Sheet edit
  -> standalone Apps Script installable onEdit trigger
  -> GitHub workflow_dispatch
  -> sync-i18n workflow
  -> Google Sheets API read
  -> validate and write topics/i18n-runtime-sync/messages/*.json
  -> bot commit to the configured branch
  -> GitHub signed push webhook
  -> POST /api/internal/i18n/reload
  -> fetch topics/i18n-runtime-sync/messages/*.json from GitHub Contents API at payload.after
  -> validate every locale
  -> atomic in-memory catalog swap
  -> revalidatePath('/', 'layout')
```

On server startup, bundled JSON is installed first. When runtime mode is enabled, the server then attempts to load the configured GitHub ref. A remote failure is logged and the bundled catalogs remain active.

## Sheet Contract

The first row is a header row.

| key | description | en | ko |
| --- | --- | --- | --- |
| Home.title | Main heading | Runtime translations | 런타임 번역 |

- `key` uses dot-separated object paths.
- `description` is ignored by the generated catalogs.
- The default locale value is required.
- A blank non-default locale falls back to the default locale.
- Duplicate keys, object/leaf path conflicts, invalid locale headers, non-string leaves, and invalid ICU messages fail the workflow.

## Runtime Catalog Store

The store exposes focused operations:

```ts
type Catalog = Record<string, unknown>;

getCatalog(locale: AppLocale): Catalog;
installCatalogs(catalogs: CatalogMap, metadata: CatalogMetadata): void;
initializeCatalogs(): Promise<void>;
reloadCatalogsFromGitHub(ref: string): Promise<CatalogMetadata>;
```

`installCatalogs` validates a complete candidate map before replacing the module-level state. Callers can therefore never observe a partially updated locale set.

## Runtime Reload Authentication

GitHub sends the raw request body with `X-Hub-Signature-256`. The endpoint computes an HMAC-SHA256 using `I18N_GITHUB_WEBHOOK_SECRET`, compares equal-length buffers with `timingSafeEqual`, requires the `push` event, and uses the push payload's `after` SHA. The GitHub API token stays server-only and needs repository Contents read permission.

## Sheet Authentication

GitHub Actions stores a Google service-account JSON document in `GOOGLE_SERVICE_ACCOUNT_JSON`. The sheet is shared read-only with the service account email. The sync script requests only `https://www.googleapis.com/auth/spreadsheets.readonly`.

The Apps Script trigger token is stored in Script Properties, not source code or a sheet cell. The production script is standalone and access-restricted so sheet editors cannot inspect the GitHub Actions token.

## Caching and Rendering

`next-intl` receives messages from the runtime store through `i18n/request.ts`. Localized pages may be prerendered, so the webhook route invokes `revalidatePath('/', 'layout')` after a successful catalog swap. The next request regenerates affected output with the new in-memory messages.

The application never calls GitHub per user request. It calls GitHub only during server initialization, signed reload events, and explicit operational recovery.

## Failure Handling

- Google Sheet read or validation failure: do not write or commit catalogs.
- No generated diff: exit the workflow successfully without a commit.
- GitHub remote load failure during startup: retain bundled catalogs.
- GitHub remote load or validation failure during webhook handling: retain the current catalogs and return a non-2xx response.
- Invalid or missing webhook signature: return `401` without fetching catalogs.
- Unsupported GitHub event or malformed payload: return `400`.

## Testing

- Sheet conversion: nested keys, locale fallback, duplicate keys, path conflicts, missing default messages, and ICU syntax.
- Catalog validation and store: complete installs and last-known-good preservation.
- GitHub source: exact ref and authorization headers, non-2xx responses, and malformed JSON.
- Webhook verification: valid signature, invalid signature, and malformed push payload.
- Project verification: unit tests, ESLint, TypeScript, production Next.js build, and standalone Docker build context checks.

## Operational Model

The installable edit trigger starts a workflow for each relevant human edit. GitHub Actions concurrency groups cancel superseded runs. A scheduled workflow provides reconciliation because Apps Script edit triggers do not fire for changes made by another API or script. Git history provides auditing and rollback; reverting a translation commit emits another push event and reloads the reverted catalogs.
