# Portable Runtime i18n Adoption Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the runtime i18n implementation understandable and portable to another Next.js/next-intl repository, then merge the verified documentation into `main`.

**Architecture:** Keep the existing implementation unchanged and add one portable adoption guide as the primary conceptual and migration entry point. Reuse the existing setup, Apps Script, runtime, and operations documents for repository-specific details instead of duplicating them.

**Tech Stack:** Markdown, Next.js App Router, next-intl, pnpm, Google Sheets API, Google Apps Script, GitHub Actions, GitHub webhooks

## Global Constraints

- Preserve all runtime behavior and production configuration.
- Explain both a single Next.js repository and a pnpm monorepo.
- Target one long-lived Node.js process; explain why Redis is optional and where horizontal scaling changes the design.
- Never include live credentials, webhook secrets, service-account keys, or Smee channel values.
- Use official upstream documentation for externally defined permissions and trigger behavior.

---

### Task 1: Write the portable adoption guide

**Files:**
- Create: `topics/i18n-runtime-sync/docs/adoption-guide.md`

**Interfaces:**
- Consumes: the implemented data flow and existing detailed setup documents
- Produces: one end-to-end guide that another project can follow without prior conversation context

- [x] **Step 1: Document the durable GitHub catalog and in-memory hot catalog boundary**
- [x] **Step 2: Map every implementation file to its portable responsibility**
- [x] **Step 3: Document single-repository and pnpm-monorepo path substitutions**
- [x] **Step 4: Document Sheet, service account, Actions, Apps Script, Node, webhook, and Smee setup in dependency order**
- [x] **Step 5: Document validation, security, scaling limitations, rollback, and troubleshooting**
- [x] **Step 6: Add links to official next-intl, Google, and GitHub references**

### Task 2: Connect the documentation entry points

**Files:**
- Modify: `README.md`
- Modify: `topics/i18n-runtime-sync/README.md`
- Modify: `topics/i18n-runtime-sync/docs/setup.md`

**Interfaces:**
- Consumes: `topics/i18n-runtime-sync/docs/adoption-guide.md`
- Produces: discoverable links for both repository users and adopters from other projects

- [x] **Step 1: Add the portable guide to the topic documentation index**
- [x] **Step 2: Distinguish the repository-specific setup guide from the portable adoption guide**
- [x] **Step 3: Add a direct portable-guide link to the root topic list**

### Task 3: Verify documentation and repository behavior

**Files:**
- Verify: all modified Markdown files
- Verify: `topics/i18n-runtime-sync` package

**Interfaces:**
- Consumes: completed documentation changes
- Produces: evidence that links, commands, formatting, and existing application behavior remain valid

- [x] **Step 1: Scan Markdown links and placeholder/secret patterns**

Run:

```bash
node --input-type=module < /tmp/check-i18n-doc-links.mjs
rg -n 'TODO|TBD|145fn|nn2O6' README.md topics/i18n-runtime-sync/docs/adoption-guide.md topics/i18n-runtime-sync/README.md
```

Expected: all relative file links resolve and no live test values occur in the new guide.

- [x] **Step 2: Run package verification**

Run:

```bash
pnpm --filter @js-something/i18n-runtime-sync test
pnpm --filter @js-something/i18n-runtime-sync lint
pnpm --filter @js-something/i18n-runtime-sync typecheck
pnpm --filter @js-something/i18n-runtime-sync build
```

Expected: every command exits with code `0`.

- [x] **Step 3: Review the staged diff**

Run:

```bash
git diff --check
git diff --stat
git diff -- README.md topics/i18n-runtime-sync/README.md topics/i18n-runtime-sync/docs
```

Expected: documentation-only changes, no whitespace errors, and no generated build files.

### Task 4: Deliver through GitHub

**Files:**
- Commit: all documentation files from Tasks 1-3

**Interfaces:**
- Consumes: verified documentation diff
- Produces: a reviewed and merged `main` commit

- [ ] **Step 1: Create one Lore-compliant documentation commit**
- [ ] **Step 2: Push the documentation branch and open a Pull Request against `main`**
- [ ] **Step 3: Confirm required GitHub Actions checks pass**
- [ ] **Step 4: Merge the Pull Request and verify `origin/main` contains the documentation**
