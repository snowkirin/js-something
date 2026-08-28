import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

async function readText(path) {
  return readFile(new URL(path, root), 'utf8');
}

async function readJson(path) {
  return JSON.parse(await readText(path));
}

test('루트 패키지가 도구 버전과 재귀 명령을 고정한다', async () => {
  const packageJson = await readJson('package.json');

  assert.equal(packageJson.private, true);
  assert.equal(packageJson.packageManager, 'pnpm@10.27.0');
  assert.deepEqual(packageJson.engines, {
    node: '>=22',
    pnpm: '>=10 <11',
  });
  assert.deepEqual(packageJson.scripts, {
    build: 'pnpm --recursive --if-present run build',
    test: 'node --test test/*.test.mjs && pnpm --recursive --if-present run test',
    typecheck: 'pnpm --recursive --if-present run typecheck',
    clean: 'pnpm --recursive --if-present run clean',
  });
});

test('워크스페이스는 topics 하위 패키지와 중첩 server·extension을 검색한다', async () => {
  assert.equal(
    await readText('pnpm-workspace.yaml'),
    "packages:\n  - 'topics/*'\n  - 'topics/*/server'\n  - 'topics/*/extension'\n\nignoredBuiltDependencies:\n  - esbuild\n",
  );
});

test('생성물과 로컬 전용 파일을 Git에서 제외한다', async () => {
  const gitignore = await readText('.gitignore');
  const ignoredPatterns = gitignore.split(/\r?\n/);

  for (const pattern of ['node_modules/', 'dist/', 'coverage/', '*.log', '.DS_Store']) {
    assert.ok(ignoredPatterns.includes(pattern), `missing ignore pattern: ${pattern}`);
  }
});

test('README가 설치와 주제 실행 및 추가 방법을 설명한다', async () => {
  const readme = await readText('README.md');

  for (const requiredText of [
    'pnpm install',
    'pnpm typecheck',
    'pnpm test',
    'pnpm build',
    'pnpm --filter @js-something/hello-typescript dev',
    'topics/<kebab-case-name>',
  ]) {
    assert.ok(readme.includes(requiredText), `README is missing: ${requiredText}`);
  }
});
