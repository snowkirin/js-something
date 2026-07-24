import assert from 'node:assert/strict';
import {access, readFile} from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const topicRoot = new URL('../topics/i18n-runtime-sync/', import.meta.url);

async function readJson(url) {
  return JSON.parse(await readFile(url, 'utf8'));
}

test('runtime i18n is an independently owned workspace topic', async () => {
  const rootPackage = await readJson(new URL('package.json', root));
  const topicPackage = await readJson(new URL('package.json', topicRoot));

  assert.equal(topicPackage.name, '@js-something/i18n-runtime-sync');
  assert.equal(topicPackage.private, true);
  assert.equal(topicPackage.packageManager, undefined);
  assert.equal(rootPackage.dependencies, undefined);
  assert.equal(rootPackage.devDependencies, undefined);

  for (const dependency of ['next', 'next-intl', 'react', 'react-dom']) {
    assert.ok(topicPackage.dependencies[dependency], `missing topic dependency: ${dependency}`);
  }
});

test('runtime i18n keeps application and operator assets inside its topic', async () => {
  for (const path of [
    'Dockerfile',
    'README.md',
    'apps-script/Code.gs',
    'docs/setup.md',
    'messages/en.json',
    'scripts/sync-i18n.ts',
    'src/i18n/runtime/catalog-store.ts',
  ]) {
    await access(new URL(path, topicRoot));
  }

  const gitignore = await readFile(new URL('.gitignore', root), 'utf8');
  assert.match(gitignore, /^\*\*\/messages\/\*\.tmp$/m);
});

test('repository workflows use the pinned pnpm workspace commands', async () => {
  const ci = await readFile(new URL('.github/workflows/ci.yml', root), 'utf8');
  const sync = await readFile(new URL('.github/workflows/sync-i18n.yml', root), 'utf8');

  for (const workflow of [ci, sync]) {
    assert.match(workflow, /pnpm\/action-setup@v4/);
    assert.match(workflow, /pnpm install --frozen-lockfile/);
  }

  assert.match(sync, /topics\/i18n-runtime-sync\/messages\//);
  assert.match(sync, /--filter @js-something\/i18n-runtime-sync/);
});
