# Google Apps Script Setup

Apps Script is the event bridge between a human Google Sheet edit and the GitHub Actions sync workflow. It does not convert translations itself.

## Why use a standalone project

A script created through **Extensions → Apps Script** is bound to the sheet and shares access with sheet editors. This starter stores a GitHub Actions token in Script Properties, so production should use a standalone project whose access list is restricted to the automation owners.

## Create the project

1. Sign in to the automation Google account that can edit the translation sheet.
2. Open [script.google.com](https://script.google.com).
3. Create a new project named `i18n-github-dispatch`.
4. Copy `topics/i18n-runtime-sync/apps-script/Code.gs` into the editor.
5. In Project Settings, enable display of `appsscript.json` and copy `topics/i18n-runtime-sync/apps-script/appsscript.json`.

The manifest grants spreadsheet trigger management, external HTTP request, and trigger-installation scopes.

## Create the GitHub dispatch token

Create a fine-grained GitHub personal access token for the automation account:

- Repository access: the target repository only
- Actions: read and write

This token starts the named workflow but is not used by the running application to read catalogs. Prefer a GitHub App installation token when the organization already operates a token broker or requires centrally managed expiration.

## Add Script Properties

Open **Project Settings → Script Properties** and add:

| Property | Example |
| --- | --- |
| `SHEET_ID` | `1AbCdEf...` |
| `SHEET_NAME` | `translations` |
| `GITHUB_OWNER` | `example-org` |
| `GITHUB_REPO` | `example-app` |
| `GITHUB_WORKFLOW` | `sync-i18n.yml` |
| `GITHUB_REF` | `main` |
| `GITHUB_TOKEN` | fine-grained Actions-write token |

Do not put `GITHUB_TOKEN` in source code or a Sheet cell. Anyone allowed to edit the standalone Apps Script project can execute code under its trigger identity, so keep the project access list restricted.

`GITHUB_REF` selects the branch that the workflow checks out and updates. It must match the Node server's `I18N_GITHUB_REF`; otherwise the runtime webhook intentionally ignores the resulting push. The workflow file must still exist on the repository default branch because GitHub resolves `workflow_dispatch` there.

## Authorize and install

Run functions from the editor in this order:

1. Select `testDispatch` and click **Run**.
2. Approve the Google authorization prompt.
3. Confirm the **Sync i18n catalogs** workflow appears in GitHub Actions.
4. Select `installEditTrigger` and click **Run**.
5. Open **Triggers** and confirm `handleSheetEdit` is configured for **From spreadsheet → On edit**.
6. Edit one value in the configured sheet tab and inspect **Executions**.

`installEditTrigger` deletes only previous triggers for the same handler before creating one, making repeated installation safe.

## Event behavior

- Only edits in `SHEET_NAME` dispatch the workflow.
- Each relevant human edit can dispatch a workflow.
- GitHub Actions `concurrency.cancel-in-progress` cancels superseded sync runs.
- Edits made by another API or script do not reliably fire an edit trigger.
- The scheduled GitHub workflow reconciles missed events every 15 minutes.
- Installable triggers execute as the account that created the trigger.

Apps Script trigger failures appear in the Apps Script **Executions** view and may also send failure email to the trigger owner.

## Rotate the token

1. Create a replacement fine-grained token.
2. Update only the `GITHUB_TOKEN` Script Property.
3. Run `testDispatch`.
4. Revoke the previous token after the workflow appears.

The edit trigger does not need to be reinstalled for a token rotation.
