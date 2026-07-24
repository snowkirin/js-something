# Operations and Troubleshooting

## Health boundaries

The pipeline has four independent boundaries:

1. Apps Script dispatch
2. Google Sheet conversion and validation
3. Git commit and GitHub push delivery
4. Node catalog reload and Next.js revalidation

Inspect them in that order. A downstream retry cannot correct an upstream validation failure.

## Apps Script does not start a workflow

Check:

- the edit occurred in the configured `SHEET_NAME` tab;
- `handleSheetEdit` is an installed **On edit** trigger;
- the Apps Script **Executions** record;
- the fine-grained token expiration and Actions write permission;
- `GITHUB_WORKFLOW=sync-i18n.yml` and `GITHUB_REF=<configured runtime branch>` (for example, `main`);
- the workflow file exists on the repository default branch.

Run `testDispatch` to isolate GitHub dispatch from the spreadsheet event.

## Sync workflow fails

### Google authentication

Confirm:

- Google Sheets API is enabled;
- `GOOGLE_SERVICE_ACCOUNT_JSON` contains the complete valid JSON key;
- the Sheet is shared with the service-account email;
- `GOOGLE_SHEET_ID` and `GOOGLE_SHEET_RANGE` identify the expected file and tab.

### Catalog validation

The error identifies a row, locale, or message key. Missing or unexpected application keys are rejected against the committed catalog schema. Correct the sheet rather than editing generated JSON manually. The active runtime catalog remains unchanged because no commit is created.

### Push rejected

The workflow requires repository contents write permission. Protected branches may reject the bot push even when workflow permissions are correct. Use a dedicated GitHub App with an explicit bypass or change the workflow to create a reviewed pull request.

## Webhook returns 401

- Confirm the GitHub webhook secret exactly matches `I18N_GITHUB_WEBHOOK_SECRET`.
- Confirm the webhook content type is `application/json`.
- Do not put a proxy in front of the route that modifies the raw request body.
- Redeliver the webhook from GitHub after correcting the secret.

## Webhook returns 502

The previous catalog remains active. Inspect server logs for:

- expired `I18N_GITHUB_TOKEN`;
- incorrect owner or repository;
- GitHub Contents read permission;
- a commit SHA that does not contain every locale file;
- mismatched locale keys or invalid ICU syntax.

After correcting the problem, use GitHub's webhook redelivery or push a corrected catalog commit.

## Rollback

Use Git to revert the generated translation commit:

```bash
git revert <translation-commit-sha>
git push origin main
```

The revert push triggers the same signed webhook. The server fetches the revert commit by exact SHA and installs those validated catalogs.

Do not manually edit runtime process memory or container files; those changes have no durable audit history and disappear on restart.

## Missed edits and reconciliation

The sync workflow runs every 15 minutes in addition to Apps Script events. It reads the entire sheet, so a missed or collapsed edit event is eventually reconciled. When no generated JSON changes, the workflow exits without a commit or runtime reload.

## Secret rotation

### Apps Script dispatch token

Update the `GITHUB_TOKEN` Script Property, run `testDispatch`, then revoke the old token.

### Runtime GitHub read token

Update `I18N_GITHUB_TOKEN` and restart the Node process. A public repository does not require this token.

### Webhook secret

Update GitHub and the Node environment in one maintenance window, restart Node, then use webhook redelivery to verify. Requests signed with the old secret receive `401`.

### Google service-account key

Create a new key, update `GOOGLE_SERVICE_ACCOUNT_JSON`, manually run the sync workflow, then delete the previous key.

## Deployment limitation

This implementation assumes one Node.js process. Do not run multiple replicas behind a load balancer without adding a coordination design. A GitHub webhook can reach only one replica, leaving another replica's process memory stale.

## Verification commands

Run before release:

```bash
pnpm install --frozen-lockfile
pnpm audit --audit-level high
pnpm test
pnpm --filter @js-something/i18n-runtime-sync lint
pnpm typecheck
pnpm --filter @js-something/i18n-runtime-sync i18n:validate
pnpm build
docker build --tag next-intl-runtime-sync:test --file topics/i18n-runtime-sync/Dockerfile .
```
