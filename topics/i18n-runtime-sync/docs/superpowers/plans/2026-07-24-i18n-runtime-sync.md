# Runtime i18n Sync Implementation Plan

> Historical note: this plan records the original standalone npm implementation.
> The completed starter now lives at `topics/i18n-runtime-sync` in the pnpm
> workspace. Use the topic README and operational guides for current commands.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a tested Next.js/next-intl starter that turns Google Sheet edits into committed catalogs and hot-reloads those catalogs in one running Node.js process.

**Architecture:** GitHub is the durable translation history and a module-level validated catalog store is the Node runtime cache. Google Apps Script triggers a GitHub workflow; the workflow converts and commits JSON; a signed GitHub push webhook reloads the exact commit and revalidates Next.js output.

**Tech Stack:** Node.js 22, Next.js 16, React 19, next-intl 4, TypeScript, Vitest, Google Sheets API, Google Auth Library, FormatJS ICU parser, GitHub Actions, Docker.

## Global Constraints

- Run as one Node.js process or one Docker container.
- Do not add Redis, Kubernetes, a database, or a shared filesystem.
- Never fetch GitHub catalogs on a user request after initialization.
- Install a complete validated locale set atomically and retain the last known-good set on failure.
- Keep Google and GitHub credentials server-only.
- Every automated translation commit follows the Lore commit protocol.

---

### Task 1: Project and next-intl foundation

**Files:**
- Create: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`
- Create: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/globals.css`, `src/i18n/config.ts`, `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/proxy.ts`
- Create: `messages/en.json`, `messages/ko.json`

**Interfaces:**
- Produces: `locales`, `defaultLocale`, `AppLocale`, and a `next-intl` request configuration used by all later tasks.

- [ ] **Step 1: Create package and tool configuration**

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

- [ ] **Step 2: Install the current compatible runtime and development dependencies**

Run: `npm install next@16 next-intl@4 react@19 react-dom@19 @formatjs/icu-messageformat-parser google-auth-library`

Run: `npm install -D typescript@5 @types/node @types/react @types/react-dom eslint eslint-config-next vitest tsx`

Expected: `package-lock.json` is generated and `npm ls` exits successfully.

- [ ] **Step 3: Add the locale routing and starter page**

```ts
export const locales = ['en', 'ko'] as const;
export type AppLocale = (typeof locales)[number];
export const defaultLocale: AppLocale = 'en';
```

- [ ] **Step 4: Run foundation checks**

Run: `npm run typecheck && npm run lint`

Expected: both commands exit `0`.

### Task 2: Sheet conversion and catalog validation

**Files:**
- Create: `src/i18n/catalog.ts`
- Create: `src/i18n/sheet-values.ts`
- Create: `src/i18n/catalog.test.ts`
- Create: `src/i18n/sheet-values.test.ts`
- Create: `scripts/sync-i18n.ts`
- Create: `scripts/validate-i18n.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `AppLocale`, `locales`, and `defaultLocale` from `src/i18n/config.ts`.
- Produces: `validateCatalogMap`, `convertSheetValues`, `serializeCatalog`, `npm run i18n:sync`, and `npm run i18n:validate`.

- [ ] **Step 1: Write failing converter tests**

```ts
it('converts dotted sheet keys and falls back to the default locale', () => {
  const result = convertSheetValues([
    ['key', 'description', 'en', 'ko'],
    ['Home.title', 'heading', 'Hello', '']
  ]);
  expect(result.ko).toEqual({Home: {title: 'Hello'}});
});
```

- [ ] **Step 2: Verify the converter tests fail because the implementation is missing**

Run: `npm test -- src/i18n/sheet-values.test.ts`

Expected: FAIL identifying missing exports or unimplemented conversion.

- [ ] **Step 3: Implement conversion, path-conflict checks, and ICU validation**

```ts
export function convertSheetValues(values: string[][]): CatalogMap {
  // Parse the header, validate every row, insert dotted paths, then validate all catalogs.
}
```

- [ ] **Step 4: Verify converter and validation tests pass**

Run: `npm test -- src/i18n/sheet-values.test.ts src/i18n/catalog.test.ts`

Expected: all converter and catalog tests pass.

- [ ] **Step 5: Implement the Google Sheets sync and repository validation commands**

```ts
const auth = new GoogleAuth({
  credentials,
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
});
```

- [ ] **Step 6: Verify generated bundled catalogs**

Run: `npm run i18n:validate`

Expected: both bundled locale catalogs pass shape and ICU validation.

### Task 3: Atomic runtime catalog loading

**Files:**
- Create: `src/i18n/runtime/catalog-store.ts`
- Create: `src/i18n/runtime/catalog-store.test.ts`
- Create: `src/i18n/runtime/github-source.ts`
- Create: `src/i18n/runtime/github-source.test.ts`
- Create: `src/instrumentation.ts`
- Modify: `src/i18n/request.ts`

**Interfaces:**
- Consumes: validated `CatalogMap` and bundled catalogs.
- Produces: `initializeCatalogs`, `getCatalog`, `reloadCatalogsFromGitHub`, and `getCatalogMetadata`.

- [ ] **Step 1: Write failing atomic-store tests**

```ts
it('keeps the previous catalogs when a candidate locale is invalid', () => {
  installCatalogs(validCatalogs, bundledMetadata);
  expect(() => installCatalogs(invalidCatalogs, remoteMetadata)).toThrow();
  expect(getCatalog('en')).toEqual(validCatalogs.en);
});
```

- [ ] **Step 2: Verify store tests fail for the expected missing behavior**

Run: `npm test -- src/i18n/runtime/catalog-store.test.ts`

Expected: FAIL because the store API is not implemented.

- [ ] **Step 3: Implement bundled initialization and atomic store replacement**

```ts
let state: CatalogState = createBundledState();

export function installCatalogs(candidate: CatalogMap, metadata: CatalogMetadata) {
  validateCatalogMap(candidate);
  state = {catalogs: candidate, metadata};
}
```

- [ ] **Step 4: Write and verify failing GitHub source tests**

Run: `npm test -- src/i18n/runtime/github-source.test.ts`

Expected: FAIL until exact-ref raw Contents API loading is implemented.

- [ ] **Step 5: Implement GitHub Contents API loading and startup initialization**

```ts
await fetch(`${baseUrl}/contents/messages/${locale}.json?ref=${encodeURIComponent(ref)}`, {
  headers: {Accept: 'application/vnd.github.raw+json'}
});
```

- [ ] **Step 6: Verify runtime tests**

Run: `npm test -- src/i18n/runtime`

Expected: all runtime catalog tests pass.

### Task 4: Signed webhook and automation assets

**Files:**
- Create: `src/i18n/runtime/github-webhook.ts`
- Create: `src/i18n/runtime/github-webhook.test.ts`
- Create: `src/app/api/internal/i18n/reload/route.ts`
- Create: `apps-script/Code.gs`, `apps-script/appsscript.json`
- Create: `.github/workflows/sync-i18n.yml`, `.github/workflows/ci.yml`
- Create: `Dockerfile`, `.dockerignore`

**Interfaces:**
- Consumes: `reloadCatalogsFromGitHub` and GitHub push payloads.
- Produces: signed `POST /api/internal/i18n/reload`, standalone Apps Script trigger installation, automated catalog commits, CI checks, and a standalone Docker image.

- [ ] **Step 1: Write failing webhook signature tests**

```ts
it('accepts the matching sha256 signature and rejects a changed body', () => {
  const signature = signGitHubBody(body, secret);
  expect(verifyGitHubSignature(body, signature, secret)).toBe(true);
  expect(verifyGitHubSignature(`${body}x`, signature, secret)).toBe(false);
});
```

- [ ] **Step 2: Verify the signature tests fail**

Run: `npm test -- src/i18n/runtime/github-webhook.test.ts`

Expected: FAIL because signature verification is missing.

- [ ] **Step 3: Implement constant-time verification and push payload parsing**

```ts
const expected = createHmac('sha256', secret).update(body).digest();
return received.length === expected.length && timingSafeEqual(received, expected);
```

- [ ] **Step 4: Implement the reload route and revalidation**

```ts
const metadata = await reloadCatalogsFromGitHub(payload.after);
revalidatePath('/', 'layout');
return Response.json({reloaded: true, metadata});
```

- [ ] **Step 5: Add Apps Script, workflows, and Docker packaging**

The Apps Script calls only the configured workflow dispatch endpoint. The workflow uses `concurrency: {group: sync-i18n, cancel-in-progress: true}`, validates before committing, and uses a Lore-format bot commit message.

- [ ] **Step 6: Verify automation syntax and webhook tests**

Run: `npm test -- src/i18n/runtime/github-webhook.test.ts && npm run typecheck`

Expected: tests and typecheck exit `0`.

### Task 5: User and operator documentation

**Files:**
- Modify: `README.md`
- Create: `docs/setup.md`
- Create: `docs/google-apps-script.md`
- Create: `docs/runtime-reload.md`
- Create: `docs/operations.md`

**Interfaces:**
- Consumes: all environment variables, scripts, endpoints, and workflows created above.
- Produces: a reproducible setup from Google Cloud and GitHub through Docker runtime and rollback.

- [ ] **Step 1: Document local setup and sheet schema**

Include exact commands: `npm ci`, `cp .env.example .env.local`, `npm run dev`, `npm run i18n:validate`, and `npm run build`.

- [ ] **Step 2: Document Google service account, Apps Script properties, and trigger installation**

List every Script Property and the one-time execution order `testDispatch` then `installEditTrigger`.

- [ ] **Step 3: Document GitHub secrets, workflow permissions, webhook URL, content type, and secret**

Specify the endpoint `/api/internal/i18n/reload`, `application/json`, push events only, and an identical `I18N_GITHUB_WEBHOOK_SECRET` value on the Node server.

- [ ] **Step 4: Document startup fallback, reload failure behavior, rollback, and reconciliation**

Explain that reverting a catalog commit reloads that commit and that bundled catalogs remain the final fallback.

- [ ] **Step 5: Run complete verification**

Run: `npm test && npm run lint && npm run typecheck && npm run i18n:validate && npm run build`

Expected: every command exits `0` with no test failures, lint errors, type errors, catalog errors, or build errors.
