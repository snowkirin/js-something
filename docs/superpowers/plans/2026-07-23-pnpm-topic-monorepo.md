# pnpm 주제형 모노레포 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 각 `topics/*` 폴더가 독립적으로 실행되는 pnpm 기반 TypeScript 모노레포와 검증 가능한 샘플 주제를 만든다.

**Architecture:** 루트는 워크스페이스 검색, 재귀 명령, 사용법 문서만 담당한다. 각 주제는 자체 `package.json`, TypeScript 설정, 소스, 테스트, 도구 의존성을 소유하며 다른 주제나 공유 설정 패키지에 의존하지 않는다.

**Tech Stack:** Node.js 22 이상, pnpm 10.x, TypeScript, ESM, tsx, Node.js `node:test`

## Global Constraints

- Node.js 버전은 22 이상이어야 한다.
- pnpm 버전은 10.x여야 한다.
- 모든 주제는 TypeScript strict 모드와 ESM을 사용한다.
- 워크스페이스 검색 범위는 `topics/*`로 제한한다.
- 각 주제는 자체 의존성과 설정을 소유하고 서로 의존하지 않는다.
- 공통 설정 패키지와 Turborepo를 추가하지 않는다.
- 새 의존성은 샘플 실행에 필요한 `typescript`, `tsx`, `@types/node`로 제한한다.
- `@types/node`는 최소 런타임과 일치하는 22.x를 사용한다.
- `esbuild` 설치 스크립트는 실행하지 않고 `ignoredBuiltDependencies`로 의도를 명시한다.
- 모든 커밋은 Lore Commit Protocol 형식을 사용한다.

---

## 파일 구조와 책임

| 경로 | 책임 |
| --- | --- |
| `package.json` | 루트 도구 버전과 전체 워크스페이스 명령 정의 |
| `pnpm-workspace.yaml` | `topics/*` 패키지 탐색 |
| `.npmrc` | pnpm 엔진, 정확 버전 저장, 워크스페이스 동작 설정 |
| `.gitignore` | 의존성, 빌드 결과, 로그, 로컬 임시 파일 제외 |
| `test/monorepo-structure.test.mjs` | 루트 워크스페이스 계약과 README 회귀 검증 |
| `topics/hello-typescript/package.json` | 샘플 주제의 독립 명령과 도구 의존성 정의 |
| `topics/hello-typescript/tsconfig.json` | 샘플 주제의 strict ESM 컴파일 설정 |
| `topics/hello-typescript/src/index.ts` | `greet` API와 직접 실행 CLI 제공 |
| `topics/hello-typescript/test/index.test.ts` | `greet` 동작 검증 |
| `README.md` | 설치, 전체/단일 실행, 새 주제 추가 규칙 문서화 |
| `pnpm-lock.yaml` | 재현 가능한 의존성 해석 고정 |

---

### Task 1: 루트 워크스페이스 계약

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `.npmrc`
- Create: `.gitignore`
- Create: `test/monorepo-structure.test.mjs`

**Interfaces:**
- Consumes: 없음
- Produces: `topics/*` 워크스페이스 검색, 루트 `build`/`test`/`typecheck`/`clean` 명령, Node.js 및 pnpm 버전 계약

- [ ] **Step 1: 루트 계약의 실패 테스트 작성**

`test/monorepo-structure.test.mjs`를 다음 내용으로 생성한다.

```javascript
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

test('워크스페이스는 topics의 직접 하위 폴더만 검색한다', async () => {
  assert.equal(
    await readText('pnpm-workspace.yaml'),
    "packages:\n  - 'topics/*'\n\nignoredBuiltDependencies:\n  - esbuild\n",
  );
});

test('생성물과 로컬 전용 파일을 Git에서 제외한다', async () => {
  const gitignore = await readText('.gitignore');
  const ignoredPatterns = gitignore.split(/\r?\n/);

  for (const pattern of ['node_modules/', 'dist/', 'coverage/', '*.log', '.DS_Store']) {
    assert.ok(ignoredPatterns.includes(pattern), `missing ignore pattern: ${pattern}`);
  }
});
```

- [ ] **Step 2: 테스트가 누락된 루트 구성 때문에 실패하는지 확인**

Run:

```bash
node --test test/monorepo-structure.test.mjs
```

Expected: FAIL. 첫 테스트가 `package.json`을 찾지 못해 `ENOENT`를 출력한다.

- [ ] **Step 3: 최소 루트 워크스페이스 구성 작성**

`package.json`:

```json
{
  "name": "js-something",
  "version": "0.0.0",
  "private": true,
  "description": "Independent TypeScript topics in a pnpm workspace",
  "packageManager": "pnpm@10.27.0",
  "engines": {
    "node": ">=22",
    "pnpm": ">=10 <11"
  },
  "scripts": {
    "build": "pnpm --recursive --if-present run build",
    "test": "node --test test/*.test.mjs && pnpm --recursive --if-present run test",
    "typecheck": "pnpm --recursive --if-present run typecheck",
    "clean": "pnpm --recursive --if-present run clean"
  }
}
```

`pnpm-workspace.yaml`:

```yaml
packages:
  - 'topics/*'

ignoredBuiltDependencies:
  - esbuild
```

`.npmrc`:

```ini
engine-strict=true
prefer-workspace-packages=true
save-exact=true
shared-workspace-lockfile=true
```

`.gitignore`:

```gitignore
node_modules/
dist/
coverage/
*.log
.DS_Store
.env
.env.*
!.env.example
.idea/
.vscode/
```

- [ ] **Step 4: 루트 계약 테스트 통과 확인**

Run:

```bash
node --test test/monorepo-structure.test.mjs
```

Expected: PASS, 3 tests, 0 failures.

- [ ] **Step 5: 루트 계약 커밋**

```bash
git add package.json pnpm-workspace.yaml .npmrc .gitignore test/monorepo-structure.test.mjs
git commit \
  -m "주제 추가가 루트 변경을 요구하지 않게 한다" \
  -m "루트 책임을 topics 탐색과 재귀 명령으로 제한하고 지원 도구 버전을 고정한다." \
  -m "Constraint: pnpm 10.x와 Node.js 22 이상" \
  -m "Rejected: 공통 설정 패키지와 별도 작업 실행기 | 독립 실행형 주제에 불필요한 결합을 만든다" \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Tested: node --test test/monorepo-structure.test.mjs" \
  -m "Not-tested: 아직 주제 패키지가 없어 재귀 명령의 실제 위임은 다음 작업에서 검증"
```

---

### Task 2: 독립 실행형 TypeScript 샘플

**Files:**
- Create: `topics/hello-typescript/package.json`
- Create: `topics/hello-typescript/tsconfig.json`
- Create: `topics/hello-typescript/test/index.test.ts`
- Create: `topics/hello-typescript/src/index.ts`
- Create: `pnpm-lock.yaml`

**Interfaces:**
- Consumes: 루트의 `topics/*` 탐색 규칙과 재귀 명령 계약
- Produces: `greet(name: string): string`, `@js-something/hello-typescript` 패키지, `dev`/`build`/`start`/`test`/`typecheck`/`clean` 명령

- [ ] **Step 1: 샘플 패키지 설정과 실패 테스트 작성**

`topics/hello-typescript/package.json`:

```json
{
  "name": "@js-something/hello-typescript",
  "version": "0.0.0",
  "private": true,
  "description": "A minimal independently runnable TypeScript topic",
  "type": "module",
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/src/index.js",
    "test": "tsx --test test/*.test.ts",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "clean": "node --input-type=module --eval \"import { rm } from 'node:fs/promises'; await rm('dist', { recursive: true, force: true });\""
  }
}
```

`topics/hello-typescript/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": ".",
    "outDir": "dist",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true,
    "declaration": true,
    "sourceMap": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`topics/hello-typescript/test/index.test.ts`:

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';

import { greet } from '../src/index.js';

test('전달한 이름으로 인사한다', () => {
  assert.equal(greet('TypeScript'), 'Hello, TypeScript!');
});
```

샘플 패키지에 필요한 도구를 정확 버전으로 추가하고 잠금 파일을 생성한다.

```bash
pnpm --filter @js-something/hello-typescript add --save-dev --save-exact typescript tsx @types/node@22
```

- [ ] **Step 2: 테스트가 누락된 구현 때문에 실패하는지 확인**

Run:

```bash
pnpm --filter @js-something/hello-typescript test
```

Expected: FAIL. `../src/index.js`에 대응하는 모듈이 없어 `ERR_MODULE_NOT_FOUND`를 출력한다.

- [ ] **Step 3: 최소 샘플 구현 작성**

`topics/hello-typescript/src/index.ts`:

```typescript
import { pathToFileURL } from 'node:url';

export function greet(name: string): string {
  return `Hello, ${name}!`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(greet('TypeScript'));
}
```

- [ ] **Step 4: 샘플 테스트와 정적 검증 통과 확인**

Run:

```bash
pnpm --filter @js-something/hello-typescript test
pnpm --filter @js-something/hello-typescript typecheck
pnpm --filter @js-something/hello-typescript build
pnpm --filter @js-something/hello-typescript start
```

Expected:

- 테스트: PASS, 1 test, 0 failures
- 타입 검사: exit 0
- 빌드: exit 0, `topics/hello-typescript/dist/src/index.js` 생성
- 실행: `Hello, TypeScript!` 출력

- [ ] **Step 5: 샘플 패키지 커밋**

```bash
git add topics/hello-typescript pnpm-lock.yaml
git commit \
  -m "각 주제가 스스로 실행되고 검증되게 한다" \
  -m "첫 TypeScript 주제가 자체 의존성, 설정, 테스트, 빌드 결과를 소유하도록 구성한다." \
  -m "Constraint: TypeScript strict ESM과 Node.js 내장 테스트 러너" \
  -m "Rejected: 루트 공유 설정 | 샘플의 독립 실행 계약을 약화한다" \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Directive: 새 주제도 동일한 스크립트 이름을 유지하되 의존성과 tsconfig는 자체 소유한다" \
  -m "Tested: sample test, typecheck, build, start" \
  -m "Not-tested: 다른 주제와의 연동은 독립성 원칙상 범위 밖"
```

---

### Task 3: 사용법 문서와 전체 워크스페이스 검증

**Files:**
- Modify: `test/monorepo-structure.test.mjs`
- Modify: `README.md`

**Interfaces:**
- Consumes: 루트 재귀 명령과 `@js-something/hello-typescript` 명령
- Produces: 설치, 전체 실행, 단일 주제 실행, 새 주제 추가 규칙에 대한 사용자 계약

- [ ] **Step 1: README 계약의 실패 테스트 추가**

`test/monorepo-structure.test.mjs` 전체 내용을 다음으로 교체한다.

```javascript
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

test('워크스페이스는 topics의 직접 하위 폴더만 검색한다', async () => {
  assert.equal(
    await readText('pnpm-workspace.yaml'),
    "packages:\n  - 'topics/*'\n\nignoredBuiltDependencies:\n  - esbuild\n",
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
```

- [ ] **Step 2: 테스트가 빈 README 때문에 실패하는지 확인**

Run:

```bash
node --test test/monorepo-structure.test.mjs
```

Expected: FAIL. README 테스트가 `pnpm install`을 찾지 못했다고 출력한다.

- [ ] **Step 3: 루트 README 작성**

`README.md`:

````markdown
# js-something

서로 독립적으로 실행되는 TypeScript 주제를 모은 pnpm 모노레포입니다. 각 주제는 `topics/` 아래에서 자체 의존성, 설정, 소스, 테스트를 관리합니다.

## 요구 사항

- Node.js 22 이상
- pnpm 10.x

## 설치

```bash
pnpm install
```

## 전체 워크스페이스 명령

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm clean
```

각 명령은 해당 스크립트를 제공하는 모든 주제에서 실행됩니다.

## 특정 주제 실행

샘플 주제를 개발 모드로 실행합니다.

```bash
pnpm --filter @js-something/hello-typescript dev
```

빌드 결과를 실행하려면 다음 명령을 사용합니다.

```bash
pnpm --filter @js-something/hello-typescript build
pnpm --filter @js-something/hello-typescript start
```

## 새 주제 추가

1. `topics/<kebab-case-name>` 폴더를 만듭니다.
2. 패키지 이름을 `@js-something/<kebab-case-name>`으로 지정합니다.
3. 폴더 안에 독립된 `package.json`, `tsconfig.json`, `src/`, `test/`를 둡니다.
4. 필요에 따라 `dev`, `build`, `start`, `test`, `typecheck`, `clean` 스크립트를 제공합니다.
5. 해당 주제의 의존성은 그 주제의 `package.json`에 직접 선언합니다.

루트 설정이나 다른 주제에 의존하지 않으면 새 폴더는 `pnpm-workspace.yaml`의 `topics/*` 규칙에 의해 자동으로 포함됩니다.

## 현재 주제

- [`hello-typescript`](topics/hello-typescript): TypeScript 함수, 직접 실행, 테스트, 빌드의 최소 예제
````

- [ ] **Step 4: 문서 계약과 전체 워크스페이스 검증**

Run:

```bash
node --test test/monorepo-structure.test.mjs
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm clean
pnpm build
pnpm --filter @js-something/hello-typescript start
git diff --check
git status --short
```

Expected:

- 루트 계약: PASS, 4 tests, 0 failures
- 잠금 파일 설치: exit 0, lockfile 변경 없음
- 전체 타입 검사와 테스트: exit 0
- 정리 후 빌드: exit 0
- 샘플 실행: `Hello, TypeScript!` 출력
- `git diff --check`: 출력 없음
- `git status --short`: README와 루트 테스트만 수정된 상태이며 `node_modules/`와 `dist/`는 표시되지 않음

- [ ] **Step 5: 문서와 최종 계약 커밋**

```bash
git add README.md test/monorepo-structure.test.mjs
git commit \
  -m "처음 온 개발자가 주제를 독립적으로 다루게 한다" \
  -m "설치부터 전체 검증, 단일 주제 실행, 새 주제 추가까지 루트 문서에 하나의 흐름으로 기록한다." \
  -m "Constraint: 각 주제는 자체 의존성과 설정을 소유한다" \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Directive: 새 루트 명령을 추가할 때 README 계약 테스트도 함께 갱신한다" \
  -m "Tested: frozen install, root contract, workspace typecheck, test, clean, build, sample start, git diff --check" \
  -m "Not-tested: CI와 배포는 초기 범위 밖"
```

---

## 완료 확인

모든 작업 후 다음을 새로 실행하고 결과를 기록한다.

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm clean
pnpm build
pnpm --filter @js-something/hello-typescript start
git diff --check
git status --short --branch
```

완료 조건:

- 모든 명령이 exit 0이다.
- 샘플 실행 결과가 `Hello, TypeScript!`이다.
- 루트 계약 테스트 4개와 샘플 동작 테스트 1개가 통과한다.
- `node_modules/`, `dist/`, 로그, 로컬 편집기 파일이 Git 상태에 나타나지 않는다.
- 구현 관련 변경이 모두 Lore 형식 커밋에 포함된다.
