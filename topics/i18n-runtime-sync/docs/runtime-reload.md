# Runtime Reload and GitHub Webhook

## Runtime behavior

At startup, `src/i18n/runtime/catalog-store.ts` installs bundled JSON. When `I18N_RUNTIME_ENABLED=true`, startup instrumentation attempts to fetch all locale catalogs from the configured GitHub ref.

Every user request reads the in-memory store. It does not call Google Sheets or GitHub.

After the sync workflow commits generated JSON, GitHub sends a signed push webhook. The application:

1. reads the exact raw request body;
2. verifies `X-Hub-Signature-256` with HMAC-SHA256;
3. requires a `push` event on `refs/heads/<I18N_GITHUB_REF>`;
4. fetches each `topics/i18n-runtime-sync/messages/<locale>.json` using `payload.after` as the exact Git commit ref;
5. validates the complete locale map;
6. swaps the in-memory map once;
7. calls `revalidatePath('/', 'layout')`.

If any fetch or validation fails, the active map is not modified.

## Create the GitHub webhook

Repository **Settings → Webhooks → Add webhook**:

| Setting | Value |
| --- | --- |
| Payload URL | `https://your-app.example.com/api/internal/i18n/reload` |
| Content type | `application/json` |
| Secret | same value as `I18N_GITHUB_WEBHOOK_SECRET` |
| Events | Just the push event |
| Active | enabled |

The endpoint responses are:

| Status | Meaning |
| --- | --- |
| `200` | Catalogs loaded, installed, and routes invalidated |
| `202` | Push was for a branch other than `I18N_GITHUB_REF` |
| `400` | Unsupported event or malformed push body |
| `401` | Missing or invalid GitHub signature |
| `502` | GitHub fetch or catalog validation failed; previous catalog remains active |
| `503` | `I18N_GITHUB_WEBHOOK_SECRET` is not configured |

## Runtime GitHub credentials

For a private repository, `I18N_GITHUB_TOKEN` needs only **Contents: read** for the configured repository. The loader sends:

```http
Accept: application/vnd.github.raw+json
Authorization: Bearer <read-only-token>
X-GitHub-Api-Version: 2026-03-10
```

The token is never serialized to the browser.

## Local signature test

Use a real commit SHA that contains both locale files:

```bash
export WEBHOOK_SECRET='local-test-secret'
export COMMIT_SHA="$(git rev-parse HEAD)"

node <<'NODE' > /tmp/i18n-webhook.txt
const crypto = require('node:crypto');
const body = JSON.stringify({
  after: process.env.COMMIT_SHA,
  ref: 'refs/heads/main'
});
const signature = `sha256=${crypto
  .createHmac('sha256', process.env.WEBHOOK_SECRET)
  .update(body)
  .digest('hex')}`;
process.stdout.write(`${signature}\n${body}`);
NODE

SIGNATURE="$(head -n 1 /tmp/i18n-webhook.txt)"
BODY="$(tail -n +2 /tmp/i18n-webhook.txt)"

curl --fail-with-body \
  -X POST http://localhost:3000/api/internal/i18n/reload \
  -H 'content-type: application/json' \
  -H 'x-github-event: push' \
  -H "x-hub-signature-256: ${SIGNATURE}" \
  --data "${BODY}"
```

The running server must use the matching environment:

```env
I18N_RUNTIME_ENABLED=true
I18N_GITHUB_REF=main
I18N_GITHUB_WEBHOOK_SECRET=local-test-secret
```

For a private repository it also needs owner, repository, and a read-only token.

## Rendering semantics

The starter prerenders `/en` and `/ko`. A successful reload invalidates the root layout so the next page visit regenerates output from the updated in-memory catalog. A browser that already displays a page continues displaying its current React tree until refresh or navigation.

For live updates inside an already mounted browser, add a separate SSE or WebSocket channel that calls `router.refresh()`. That behavior is intentionally outside this boilerplate.
