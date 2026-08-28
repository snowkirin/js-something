# YouTube 영상 다운로더 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** YouTube 영상을 화질 프리셋(최고/1080p/720p/480p)으로 다운로드하는 Chrome 확장 프로그램(MV3) + 로컬 yt-dlp 서버를 만들고, 비개발자도 설치할 수 있는 배포 zip(README + AGENTS.md 포함)을 생성한다.

**Architecture:** 확장 프로그램 popup이 현재 탭의 YouTube URL을 인식해 프리셋을 받고, 로컬 서버(`127.0.0.1:8765`)에 HTTP로 요청한다. 서버는 yt-dlp를 자식 프로세스로 실행하고 진행률을 SSE로 스트리밍한다. 팝업을 닫아도 서버가 다운로드를 계속하며, 재오픈 시 jobId로 상태를 복구한다.

**Tech Stack:** Node 22 + TypeScript(strict) + Hono(+@hono/node-server), yt-dlp(자식 프로세스), Chrome MV3 + Vite, esbuild(서버 단일 번들), node --test(테스트), pnpm 모노레포.

**Spec:** `docs/superpowers/specs/2026-08-28-youtube-video-downloader-design.md`

## Global Constraints

- Node.js >= 22, pnpm 10.x. 패키지 이름: `@js-something/youtube-video-downloader`(루트), `@js-something/youtube-video-downloader-extension`, `@js-something/youtube-video-downloader-server`
- tsconfig는 `topics/hello-typescript/tsconfig.json`과 동일한 옵션 (ES2022, NodeNext, strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes, verbatimModuleSyntax)
- 테스트: `tsx --test test/*.test.ts` (hello-typescript 관례와 동일). 테스트 실행 환경은 macOS 기준 — Windows 지원은 코드 레벨에서만 보장하고, 테스트는 mac에서 실행한다
- 서버는 `127.0.0.1` 바인딩만 허용, 기본 포트 8765 (`YVD_PORT` 환경변수로 변경)
- yt-dlp/ffmpeg 탐색 순서: `YVD_BIN_DIR` → `$(cwd)/bin` → `PATH`
- 저장 위치 기본 `~/Downloads` (`YVD_DOWNLOAD_DIR` 환경변수로 변경)
- 진행률 템플릿 prefix는 `@@P@@|` 고정 (yt-dlp `--progress-template`)
- 동시 다운로드 1개 — 진행 중 신규 요청은 HTTP 409로 거부 (BusyError)
- 확장 프로그램 권한: `activeTab`, `storage` / `host_permissions: ["http://127.0.0.1:8765/*"]`. background worker 없음(popup 전용)
- yt-dlp 다운로드 공통 옵션: `--merge-output-format mp4 --no-playlist --newline --progress-template … --print after_move:filepath`
- 의존성 버전: typescript@7.0.2, tsx@4.23.1, @types/node@22.20.1 (hello-typescript와 동일 고정), hono/@hono/node-server/vite/esbuild는 설치 시점의 최신 안정 버전
- 커밋은 태스크마다 1회, `feat:`/`test:`/`docs:`/`chore:` 접두사
- 서버 응답의 모든 사용자 노출 메시지는 한국어

---

### Task 1: 서버 스캐폴드 + 프리셋 매핑

**Files:**
- Create: `topics/youtube-video-downloader/server/package.json`
- Create: `topics/youtube-video-downloader/server/tsconfig.json`
- Create: `topics/youtube-video-downloader/server/src/presets.ts`
- Test: `topics/youtube-video-downloader/server/test/presets.test.ts`
- Modify: `README.md`(루트 — "현재 주제" 목록에 한 줄 추가)

**Interfaces:**
- Consumes: 없음 (첫 태스크)
- Produces: `type PresetId = 'best' | '1080p' | '720p' | '480p'`, `PRESET_IDS: readonly PresetId[]`, `isPresetId(value: unknown): value is PresetId`, `presetSortArgs(preset: PresetId): string[]` — Task 5/6이 import

- [ ] **Step 1: 스캐폴드 생성**

`server/package.json`:

```json
{
  "name": "@js-something/youtube-video-downloader-server",
  "version": "0.0.0",
  "private": true,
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

`server/tsconfig.json`:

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

의존성 설치 (repo 루트에서):

```bash
pnpm --filter @js-something/youtube-video-downloader-server add hono @hono/node-server
pnpm --filter @js-something/youtube-video-downloader-server add -D typescript@7.0.2 tsx@4.23.1 @types/node@22.20.1
```

- [ ] **Step 2: 실패하는 테스트 작성**

`server/test/presets.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_IDS, isPresetId, presetSortArgs } from '../src/presets.js';

test('PRESET_IDS는 4개 프리셋을 포함한다', () => {
  assert.deepEqual([...PRESET_IDS], ['best', '1080p', '720p', '480p']);
});

test('isPresetId는 올바른 값만 통과시킨다', () => {
  assert.equal(isPresetId('720p'), true);
  assert.equal(isPresetId('4k'), false);
  assert.equal(isPresetId(null), false);
  assert.equal(isPresetId(undefined), false);
});

test('presetSortArgs는 -S 정렬 옵션을 반환한다', () => {
  assert.deepEqual(presetSortArgs('best'), ['-S', 'res,ext:mp4:m4a']);
  assert.deepEqual(presetSortArgs('1080p'), ['-S', 'res:1080,ext:mp4:m4a']);
  assert.deepEqual(presetSortArgs('720p'), ['-S', 'res:720,ext:mp4:m4a']);
  assert.deepEqual(presetSortArgs('480p'), ['-S', 'res:480,ext:mp4:m4a']);
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: FAIL — `Cannot find module '../src/presets.js'`

- [ ] **Step 4: 최소 구현**

`server/src/presets.ts`:

```ts
export type PresetId = 'best' | '1080p' | '720p' | '480p';

export const PRESET_IDS = ['best', '1080p', '720p', '480p'] as const;

const SORTS: Record<PresetId, string> = {
  best: 'res,ext:mp4:m4a',
  '1080p': 'res:1080,ext:mp4:m4a',
  '720p': 'res:720,ext:mp4:m4a',
  '480p': 'res:480,ext:mp4:m4a',
};

export function isPresetId(value: unknown): value is PresetId {
  return typeof value === 'string' && (PRESET_IDS as readonly string[]).includes(value);
}

export function presetSortArgs(preset: PresetId): string[] {
  return ['-S', SORTS[preset]];
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: PASS (3 tests)

- [ ] **Step 6: 루트 README에 주제 추가**

루트 `README.md`의 "현재 주제" 목록 끝에 추가:

```markdown
- [`youtube-video-downloader`](topics/youtube-video-downloader): Chrome 확장 프로그램 + 로컬 yt-dlp 서버로 YouTube 영상을 화질 프리셋으로 다운로드하는 도구
```

- [ ] **Step 7: 커밋**

```bash
git add topics/youtube-video-downloader README.md pnpm-lock.yaml
git commit -m "feat: youtube downloader server scaffold and preset mapping"
```

---

### Task 2: yt-dlp 출력 파서 (순수 함수 3종)

**Files:**
- Create: `topics/youtube-video-downloader/server/src/ytdlp.ts` (파서 부분만)
- Test: `topics/youtube-video-downloader/server/test/ytdlp-parse.test.ts`

**Interfaces:**
- Consumes: 없음
- Produces: `PROGRESS_PREFIX = '@@P@@|'`, `parseProgressLine(line: string): ProgressSample | null`, `parseInfoJson(raw: string): VideoInfo`, `classifyError(stderr: string): ClassifiedError`, `YtdlpError(code: ErrorCode, message: string, detail: string)`, 타입 `VideoInfo { id, title, duration, thumbnail, uploader }`, `ProgressSample { downloadedBytes, totalBytes, speedBytesPerSec, etaSeconds }`(모두 `number | null`), `ClassifiedError { code, message, detail }`, `ErrorCode = 'login_required' | 'private' | 'bot_check' | 'unavailable' | 'unknown'` — Task 5/6이 import

- [ ] **Step 1: 실패하는 테스트 작성**

`server/test/ytdlp-parse.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRESS_PREFIX, parseProgressLine, parseInfoJson, classifyError } from '../src/ytdlp.js';

test('parseProgressLine은 진행률 라인을 파싱한다', () => {
  const s = parseProgressLine('@@P@@|1000|4000|512000|6');
  assert.deepEqual(s, { downloadedBytes: 1000, totalBytes: 4000, speedBytesPerSec: 512000, etaSeconds: 6 });
});

test('parseProgressLine은 NA 값을 null로 바꾼다', () => {
  const s = parseProgressLine('@@P@@|NA|NA|NA|NA');
  assert.deepEqual(s, { downloadedBytes: null, totalBytes: null, speedBytesPerSec: null, etaSeconds: null });
});

test('parseProgressLine은 진행률 라인이 아니면 null을 반환한다', () => {
  assert.equal(parseProgressLine('[download] Destination: x.mp4'), null);
  assert.equal(parseProgressLine(''), null);
});

test('parseInfoJson은 yt-dlp -J 출력을 파싱한다', () => {
  const raw = JSON.stringify({ id: 'abc', title: '제목', duration: 212, thumbnail: 'https://t.jpg', uploader: '채널', live_broadcast_content: 'none' });
  assert.deepEqual(parseInfoJson(raw), { id: 'abc', title: '제목', duration: 212, thumbnail: 'https://t.jpg', uploader: '채널' });
});

test('parseInfoJson은 누락 필드를 안전하게 처리한다', () => {
  const info = parseInfoJson('{"id":"abc"}');
  assert.equal(info.title, '제목 없음');
  assert.equal(info.duration, null);
});

test('classifyError는 봇 차단을 감지한다', () => {
  const e = classifyError('ERROR: Sign in to confirm you are not a bot.');
  assert.equal(e.code, 'bot_check');
});

test('classifyError는 비공개 영상을 감지한다', () => {
  assert.equal(classifyError('ERROR: Private video. Sign in if you have been granted access.').code, 'private');
});

test('classifyError는 로그인 필요 영상을 감지한다', () => {
  assert.equal(classifyError('ERROR: This video is age restricted').code, 'login_required');
});

test('classifyError는 삭제된 영상을 감지한다', () => {
  assert.equal(classifyError('ERROR: Video unavailable').code, 'unavailable');
});

test('classifyError는 알 수 없는 오류를 분류한다', () => {
  const e = classifyError('ERROR: something else');
  assert.equal(e.code, 'unknown');
  assert.ok(e.message.includes('yt-dlp'));
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: FAIL — `PROGRESS_PREFIX` 등이 export되지 않음

- [ ] **Step 3: 파서 구현**

`server/src/ytdlp.ts` (이 태스크에서는 아래 내용만 작성):

```ts
export type ErrorCode = 'login_required' | 'private' | 'bot_check' | 'unavailable' | 'unknown';

export interface VideoInfo {
  id: string;
  title: string;
  duration: number | null;
  thumbnail: string | null;
  uploader: string | null;
}

export interface ProgressSample {
  downloadedBytes: number | null;
  totalBytes: number | null;
  speedBytesPerSec: number | null;
  etaSeconds: number | null;
}

export interface ClassifiedError {
  code: ErrorCode;
  message: string;
  detail: string;
}

export const PROGRESS_PREFIX = '@@P@@|';

const PROGRESS_TEMPLATE = `download:${PROGRESS_PREFIX}%(progress.downloaded_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s`;

export { PROGRESS_TEMPLATE };

function toNumberOrNull(raw: string | undefined): number | null {
  if (!raw || raw === 'NA' || raw === 'None') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function parseProgressLine(line: string): ProgressSample | null {
  if (!line.startsWith(PROGRESS_PREFIX)) return null;
  const parts = line.split('|');
  return {
    downloadedBytes: toNumberOrNull(parts[1]),
    totalBytes: toNumberOrNull(parts[2]),
    speedBytesPerSec: toNumberOrNull(parts[3]),
    etaSeconds: toNumberOrNull(parts[4]),
  };
}

export function parseInfoJson(raw: string): VideoInfo {
  const json = JSON.parse(raw) as Record<string, unknown>;
  return {
    id: String(json['id'] ?? ''),
    title: typeof json['title'] === 'string' ? json['title'] : '제목 없음',
    duration: typeof json['duration'] === 'number' ? json['duration'] : null,
    thumbnail: typeof json['thumbnail'] === 'string' ? json['thumbnail'] : null,
    uploader: typeof json['uploader'] === 'string' ? json['uploader'] : null,
  };
}

export function classifyError(stderr: string): ClassifiedError {
  const text = stderr.toLowerCase();
  const detail = stderr.trim().split('\n').slice(-5).join('\n');
  if (text.includes('sign in to confirm')) {
    return { code: 'bot_check', message: 'YouTube가 요청을 차단했습니다. yt-dlp를 업데이트하세요(setup.mjs 재실행).', detail };
  }
  if (text.includes('private video')) {
    return { code: 'private', message: '비공개 영상입니다.', detail };
  }
  if (text.includes('sign in') || text.includes('age')) {
    return { code: 'login_required', message: '로그인이 필요한 영상입니다. 이 도구는 로그인 다운로드를 지원하지 않습니다.', detail };
  }
  if (text.includes('video unavailable')) {
    return { code: 'unavailable', message: '영상을 사용할 수 없습니다.', detail };
  }
  return { code: 'unknown', message: '다운로드에 실패했습니다. yt-dlp 업데이트(setup.mjs 재실행)로 해결되는 경우가 많습니다.', detail };
}

export class YtdlpError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public detail: string,
  ) {
    super(message);
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: PASS (기존 presets 테스트 포함 전부)

- [ ] **Step 5: 커밋**

```bash
git add topics/youtube-video-downloader/server
git commit -m "feat: yt-dlp output parsers for progress, info and errors"
```

---

### Task 3: 바이너리 탐색 (bins.ts)

**Files:**
- Create: `topics/youtube-video-downloader/server/src/bins.ts`
- Test: `topics/youtube-video-downloader/server/test/bins.test.ts`

**Interfaces:**
- Consumes: 없음
- Produces: `type BinaryName = 'ytdlp' | 'ffmpeg'`, `defaultBinDir(): string` (`YVD_BIN_DIR` → `$(cwd)/bin`), `findBinary(name: BinaryName, binDir: string): Promise<string | null>` — Task 6(index.ts)이 import

- [ ] **Step 1: 실패하는 테스트 작성**

`server/test/bins.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defaultBinDir, findBinary } from '../src/bins.js';

async function makeTempDir(): Promise<string> {
  return await rm(path.join(tmpdir(), `yvd-bins-${Date.now()}`), { recursive: true, force: true }).then(() =>
    mkdir(path.join(tmpdir(), `yvd-bins-${Date.now()}`), { recursive: true }).then((d) => d!),
  );
}

test('defaultBinDir은 YVD_BIN_DIR을 우선한다', () => {
  const prev = process.env.YVD_BIN_DIR;
  process.env.YVD_BIN_DIR = '/custom/bin';
  assert.equal(defaultBinDir(), '/custom/bin');
  delete process.env.YVD_BIN_DIR;
  assert.ok(defaultBinDir().endsWith('bin'));
  if (prev !== undefined) process.env.YVD_BIN_DIR = prev;
});

test('findBinary는 binDir의 실행 파일을 찾는다', async () => {
  const dir = await makeTempDir();
  const p = path.join(dir, 'yt-dlp');
  await writeFile(p, '#!/bin/sh\n');
  await chmod(p, 0o755);
  assert.equal(await findBinary('ytdlp', dir), p);
  await rm(dir, { recursive: true, force: true });
});

test('findBinary는 없으면 null을 반환한다', async () => {
  const prev = process.env.PATH;
  process.env.PATH = '';
  const dir = await makeTempDir();
  assert.equal(await findBinary('ffmpeg', dir), null);
  await rm(dir, { recursive: true, force: true });
  process.env.PATH = prev!;
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: FAIL — `Cannot find module '../src/bins.js'`

- [ ] **Step 3: 구현**

`server/src/bins.ts`:

```ts
import { access, constants } from 'node:fs/promises';
import path from 'node:path';

const NAMES = process.platform === 'win32'
  ? { ytdlp: 'yt-dlp.exe', ffmpeg: 'ffmpeg.exe' }
  : { ytdlp: 'yt-dlp', ffmpeg: 'ffmpeg' };

export type BinaryName = keyof typeof NAMES;

export function defaultBinDir(): string {
  return process.env.YVD_BIN_DIR ?? path.join(process.cwd(), 'bin');
}

async function isExecutable(p: string): Promise<boolean> {
  try {
    await access(p, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function findBinary(name: BinaryName, binDir: string): Promise<string | null> {
  const filename = NAMES[name];
  const local = path.join(binDir, filename);
  if (await isExecutable(local)) return local;
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    const candidate = path.join(dir, filename);
    if (await isExecutable(candidate)) return candidate;
  }
  return null;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: PASS

- [ ] **Step 5: 커밋**

```bash
git add topics/youtube-video-downloader/server
git commit -m "feat: yt-dlp and ffmpeg binary resolution"
```

---

### Task 4: 다운로드 작업 관리 (jobs.ts)

**Files:**
- Create: `topics/youtube-video-downloader/server/src/jobs.ts`
- Test: `topics/youtube-video-downloader/server/test/jobs.test.ts`

**Interfaces:**
- Consumes: `PresetId`(Task 1), `ErrorCode`(Task 2)
- Produces: `JobState { id, url, preset, status, percent, speedBytesPerSec, etaSeconds, filename, error, errorCode, errorDetail }`, `JobStatus = 'downloading' | 'done' | 'error'`, `BusyError(activeJobId)`, `class JobRunner { get(id), get current, create(url, preset), update(id, patch) }` — Task 5(app.ts)가 import

- [ ] **Step 1: 실패하는 테스트 작성**

`server/test/jobs.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { BusyError, JobRunner } from '../src/jobs.js';

test('create는 downloading 상태의 job을 만든다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', '720p');
  assert.equal(job.status, 'downloading');
  assert.equal(job.preset, '720p');
  assert.equal(job.percent, 0);
  assert.equal(runner.get(job.id)?.id, job.id);
});

test('다운로드 중에 create하면 BusyError를 던진다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', 'best');
  assert.throws(() => runner.create('https://example.com/w', 'best'), (err: unknown) => {
    assert.ok(err instanceof BusyError);
    assert.equal((err as BusyError).activeJobId, job.id);
    return true;
  });
});

test('완료 후에는 새 job을 만들 수 있다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', 'best');
  runner.update(job.id, { status: 'done', percent: 100 });
  const next = runner.create('https://example.com/w', '480p');
  assert.equal(next.status, 'downloading');
});

test('update는 지정한 필드만 바꾼다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', 'best');
  runner.update(job.id, { percent: 42, speedBytesPerSec: 1024 });
  const updated = runner.get(job.id)!;
  assert.equal(updated.percent, 42);
  assert.equal(updated.speedBytesPerSec, 1024);
  assert.equal(updated.filename, null);
  assert.equal(updated.url, 'https://example.com/v');
});

test('존재하지 않는 id의 get은 null을 반환한다', () => {
  const runner = new JobRunner();
  assert.equal(runner.get('nope'), null);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: FAIL — `Cannot find module '../src/jobs.js'`

- [ ] **Step 3: 구현**

`server/src/jobs.ts`:

```ts
import { randomUUID } from 'node:crypto';
import type { PresetId } from './presets.js';
import type { ErrorCode } from './ytdlp.js';

export type JobStatus = 'downloading' | 'done' | 'error';

export interface JobState {
  id: string;
  url: string;
  preset: PresetId;
  status: JobStatus;
  percent: number;
  speedBytesPerSec: number | null;
  etaSeconds: number | null;
  filename: string | null;
  error: string | null;
  errorCode: ErrorCode | null;
  errorDetail: string | null;
}

export class BusyError extends Error {
  constructor(public activeJobId: string) {
    super('이미 다운로드가 진행 중입니다.');
  }
}

type JobPatch = Partial<Omit<JobState, 'id' | 'url' | 'preset'>>;

export class JobRunner {
  private jobs = new Map<string, JobState>();
  private activeId: string | null = null;

  get(id: string): JobState | null {
    return this.jobs.get(id) ?? null;
  }

  get current(): JobState | null {
    return this.activeId ? (this.jobs.get(this.activeId) ?? null) : null;
  }

  create(url: string, preset: PresetId): JobState {
    const active = this.current;
    if (active?.status === 'downloading') throw new BusyError(active.id);
    const job: JobState = {
      id: randomUUID(),
      url,
      preset,
      status: 'downloading',
      percent: 0,
      speedBytesPerSec: null,
      etaSeconds: null,
      filename: null,
      error: null,
      errorCode: null,
      errorDetail: null,
    };
    this.jobs.set(job.id, job);
    this.activeId = job.id;
    return job;
  }

  update(id: string, patch: JobPatch): void {
    const job = this.jobs.get(id);
    if (!job) return;
    Object.assign(job, patch);
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: PASS

- [ ] **Step 5: 커밋**

```bash
git add topics/youtube-video-downloader/server
git commit -m "feat: single-concurrency download job runner"
```

---

### Task 5: yt-dlp 실행부 + 스텁 스크립트 테스트

**Files:**
- Modify: `topics/youtube-video-downloader/server/src/ytdlp.ts` (실행부 추가)
- Create: `topics/youtube-video-downloader/server/test/fixtures/yt-dlp-info-stub`
- Create: `topics/youtube-video-downloader/server/test/fixtures/yt-dlp-download-stub`
- Create: `topics/youtube-video-downloader/server/test/fixtures/yt-dlp-slow-stub`
- Create: `topics/youtube-video-downloader/server/test/fixtures/yt-dlp-fail-stub`
- Test: `topics/youtube-video-downloader/server/test/ytdlp-run.test.ts`

**Interfaces:**
- Consumes: `presetSortArgs`(Task 1), `parseProgressLine/parseInfoJson/classifyError/PROGRESS_PREFIX`(Task 2)
- Produces: `buildDownloadArgs(preset: PresetId, outputTemplate: string): string[]`, `runInfo(ytdlpPath: string, url: string): Promise<VideoInfo>`(실패 시 `YtdlpError` throw), `runDownload(ytdlpPath: string, url: string, preset: PresetId, downloadDir: string, cb: { onProgress(sample), onFilename(name) }): Promise<{ ok: boolean; error: ClassifiedError | null }>` — Task 6(app.ts)가 import

- [ ] **Step 1: 스텁 실행 파일 4종 작성**

`server/test/fixtures/yt-dlp-info-stub`:

```sh
#!/bin/sh
echo '{"id":"stub123","title":"스텁 영상","duration":212,"thumbnail":"https://i.ytimg.com/vi/stub123/hqdefault.jpg","uploader":"스텁 채널"}'
```

`server/test/fixtures/yt-dlp-download-stub`:

```sh
#!/bin/sh
echo '@@P@@|1000|4000|512000|6'
echo '@@P@@|2500|4000|512000|3'
echo '@@P@@|4000|4000|512000|0'
echo '/tmp/yvd-stub/스텁 영상 [stub123].mp4'
```

`server/test/fixtures/yt-dlp-slow-stub`:

```sh
#!/bin/sh
sleep 2
echo '@@P@@|1|1|1|0'
echo '/tmp/yvd-stub/slow.mp4'
```

`server/test/fixtures/yt-dlp-fail-stub`:

```sh
#!/bin/sh
echo 'ERROR: Sign in to confirm you are not a bot.' >&2
exit 1
```

실행 권한 부여:

```bash
chmod +x topics/youtube-video-downloader/server/test/fixtures/*
```

- [ ] **Step 2: 실패하는 테스트 작성**

`server/test/ytdlp-run.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDownloadArgs, runInfo, runDownload } from '../src/ytdlp.js';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

test('buildDownloadArgs는 병합·출력·진행률 옵션을 포함한다', () => {
  const args = buildDownloadArgs('720p', '~/Downloads/%(title)s.%(ext)s');
  assert.deepEqual(args.slice(0, 2), ['-S', 'res:720,ext:mp4:m4a']);
  assert.ok(args.includes('--merge-output-format'));
  assert.ok(args.includes('mp4'));
  assert.ok(args.includes('--no-playlist'));
  assert.ok(args.includes('--print'));
  assert.ok(args.includes('after_move:filepath'));
});

test('runInfo는 메타데이터를 반환한다', async () => {
  const info = await runInfo(path.join(fixtures, 'yt-dlp-info-stub'), 'https://example.com/watch?v=stub123');
  assert.equal(info.id, 'stub123');
  assert.equal(info.title, '스텁 영상');
  assert.equal(info.duration, 212);
});

test('runInfo는 실패 시 YtdlpError를 던진다', async () => {
  await assert.rejects(
    () => runInfo(path.join(fixtures, 'yt-dlp-fail-stub'), 'https://example.com/watch?v=x'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.ok('code' in err && (err as { code: string }).code === 'bot_check');
      return true;
    },
  );
});

test('runDownload는 진행률과 파일명을 콜백으로 전달하고 완료된다', async () => {
  const progress: number[] = [];
  let filename: string | null = null;
  const result = await runDownload(path.join(fixtures, 'yt-dlp-download-stub'), 'https://example.com/watch?v=stub123', 'best', '/tmp/yvd-stub', {
    onProgress: (s) => progress.push(s.totalBytes ?? -1),
    onFilename: (name) => { filename = name; },
  });
  assert.equal(result.ok, true);
  assert.equal(result.error, null);
  assert.deepEqual(progress, [4000, 4000, 4000]);
  assert.equal(filename, '/tmp/yvd-stub/스텁 영상 [stub123].mp4');
});

test('runDownload는 실패를 분류해서 반환한다', async () => {
  const result = await runDownload(path.join(fixtures, 'yt-dlp-fail-stub'), 'https://example.com/watch?v=x', 'best', '/tmp', {
    onProgress: () => {},
    onFilename: () => {},
  });
  assert.equal(result.ok, false);
  assert.equal(result.error?.code, 'bot_check');
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: FAIL — `buildDownloadArgs`가 export되지 않음

- [ ] **Step 4: 실행부 구현**

`server/src/ytdlp.ts`에 추가:

```ts
import { spawn } from 'node:child_process';
import type { PresetId } from './presets.js';
import { presetSortArgs } from './presets.js';

export function buildDownloadArgs(preset: PresetId, outputTemplate: string): string[] {
  return [
    ...presetSortArgs(preset),
    '--merge-output-format', 'mp4',
    '-o', outputTemplate,
    '--no-playlist',
    '--newline',
    '--progress-template', PROGRESS_TEMPLATE,
    '--print', 'after_move:filepath',
  ];
}

async function execCapture(bin: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += String(chunk); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += String(chunk); });
  const code = await new Promise<number | null>((resolve) => child.on('close', resolve));
  return { code, stdout, stderr };
}

export async function runInfo(ytdlpPath: string, url: string): Promise<VideoInfo> {
  const { code, stdout, stderr } = await execCapture(ytdlpPath, ['-J', '--no-playlist', url]);
  if (code !== 0) {
    const classified = classifyError(stderr);
    throw new YtdlpError(classified.code, classified.message, classified.detail);
  }
  return parseInfoJson(stdout);
}

export interface DownloadCallbacks {
  onProgress(sample: ProgressSample): void;
  onFilename(filename: string): void;
}

export interface DownloadResult {
  ok: boolean;
  error: ClassifiedError | null;
}

export async function runDownload(
  ytdlpPath: string,
  url: string,
  preset: PresetId,
  downloadDir: string,
  callbacks: DownloadCallbacks,
): Promise<DownloadResult> {
  const args = buildDownloadArgs(preset, `${downloadDir}/%(title)s [%(id)s].%(ext)s`);
  const child = spawn(ytdlpPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  let stdoutBuf = '';
  child.stderr.on('data', (chunk: Buffer) => { stderr += String(chunk); });
  child.stdout.on('data', (chunk: Buffer) => {
    stdoutBuf += String(chunk);
    let newlineIdx = stdoutBuf.indexOf('\n');
    while (newlineIdx !== -1) {
      const line = stdoutBuf.slice(0, newlineIdx);
      stdoutBuf = stdoutBuf.slice(newlineIdx + 1);
      newlineIdx = stdoutBuf.indexOf('\n');
      const sample = parseProgressLine(line);
      if (sample) {
        callbacks.onProgress(sample);
        continue;
      }
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('[') && !trimmed.startsWith(PROGRESS_PREFIX.trim())) {
        callbacks.onFilename(trimmed);
      }
    }
  });
  const code = await new Promise<number | null>((resolve) => child.on('close', resolve));
  if (code === 0) return { ok: true, error: null };
  return { ok: false, error: classifyError(stderr) };
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: PASS

- [ ] **Step 6: 커밋**

```bash
git add topics/youtube-video-downloader/server
git commit -m "feat: yt-dlp process execution with progress and error handling"
```

---

### Task 6: HTTP API (app.ts) + 서버 진입점 (index.ts)

**Files:**
- Create: `topics/youtube-video-downloader/server/src/app.ts`
- Create: `topics/youtube-video-downloader/server/src/index.ts`
- Test: `topics/youtube-video-downloader/server/test/api.test.ts`

**Interfaces:**
- Consumes: `createApp`이 사용하는 전부 — `isPresetId`(Task 1), `JobRunner/BusyError/JobState`(Task 4), `runInfo/YtdlpError/runDownload`(Task 5), `defaultBinDir/findBinary`(Task 3)
- Produces: `AppContext { ytdlpPath: string | null; ffmpegPath: string | null; downloadDir: string }`, `createApp(ctx: AppContext): Hono` — API 스펙:
  - `GET /api/health` → `{ ok: true, ytdlp: boolean, ffmpeg: boolean, downloadDir: string }`
  - `POST /api/info` `{ url }` → 200 `VideoInfo` / 400 `{error:'invalid_url'}` / 503 `{error:'ytdlp_missing'}` / 502 `{error, message, detail}`
  - `POST /api/download` `{ url, preset }` → 200 `{ jobId }` / 400 `{error}` / 409 `{error:'busy', jobId}` / 503
  - `GET /api/jobs/:id` → 200 `JobState` / 404
  - `GET /api/jobs/:id/events` → SSE `data: <JobState JSON>` 500ms 간격, done/error 이벤트 후 종료
  - 진입점: `YVD_PORT`(기본 8765), `YVD_DOWNLOAD_DIR`(기본 `~/Downloads`), `YVD_BIN_DIR`

- [ ] **Step 1: 실패하는 통합 테스트 작성**

`server/test/api.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, rm, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface TestServer { url: string; close: () => Promise<void>; }

async function start(ytdlp: string): Promise<TestServer> {
  const downloadDir = await mkdtemp(path.join(tmpdir(), 'yvd-downloads-'));
  const server = serve({ fetch: createApp({ ytdlpPath: ytdlp, ffmpegPath: null, downloadDir }).fetch, port: 0, hostname: '127.0.0.1' });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => (server as Server).close(() => resolve())),
  };
}

test('health는 구성요소 상태를 보고한다', async () => {
  const t = await start(path.join(fixtures, 'yt-dlp-info-stub'));
  const res = await fetch(`${t.url}/api/health`);
  const body = await res.json() as Record<string, unknown>;
  assert.equal(res.status, 200);
  assert.equal(body['ok'], true);
  assert.equal(body['ytdlp'], true);
  assert.equal(body['ffmpeg'], false);
  assert.equal(typeof body['downloadDir'], 'string');
  await t.close();
});

test('info는 영상 메타데이터를 반환한다', async () => {
  const t = await start(path.join(fixtures, 'yt-dlp-info-stub'));
  const res = await fetch(`${t.url}/api/info`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=stub123' }) });
  const body = await res.json() as Record<string, unknown>;
  assert.equal(res.status, 200);
  assert.equal(body['title'], '스텁 영상');
  await t.close();
});

test('info는 잘못된 URL을 400으로 거부한다', async () => {
  const t = await start(path.join(fixtures, 'yt-dlp-info-stub'));
  const res = await fetch(`${t.url}/api/info`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'javascript:alert(1)' }) });
  assert.equal(res.status, 400);
  await t.close();
});

test('info는 yt-dlp 실패를 502로 변환한다', async () => {
  const t = await start(path.join(fixtures, 'yt-dlp-fail-stub'));
  const res = await fetch(`${t.url}/api/info`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=x' }) });
  const body = await res.json() as Record<string, unknown>;
  assert.equal(res.status, 502);
  assert.equal(body['error'], 'bot_check');
  await t.close();
});

test('download는 jobId를 반환하고 SSE로 진행률을 보낸다', async () => {
  const t = await start(path.join(fixtures, 'yt-dlp-download-stub'));
  const res = await fetch(`${t.url}/api/download`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=stub123', preset: '720p' }) });
  const { jobId } = await res.json() as { jobId: string };
  assert.equal(res.status, 200);
  assert.ok(jobId.length > 10);

  const controller = new AbortController();
  const sse = await fetch(`${t.url}/api/jobs/${jobId}/events`, { signal: controller.signal });
  assert.equal(sse.headers.get('content-type')?.includes('text/event-stream'), true);
  const reader = sse.body!.getReader();
  const decoder = new TextDecoder();
  let sawDone = false;
  let sawFilename = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const text = decoder.decode(value);
    for (const line of text.split('\n')) {
      if (!line.startsWith('data:')) continue;
      const job = JSON.parse(line.slice(5)) as Record<string, unknown>;
      if (job['status'] === 'done') { sawDone = true; sawFilename = String(job['filename']).includes('.mp4'); }
    }
    if (sawDone) break;
  }
  controller.abort();
  assert.equal(sawDone, true);
  assert.equal(sawFilename, true);
  await t.close();
});

test('download는 진행 중 요청을 409로 거부한다', async () => {
  const t = await start(path.join(fixtures, 'yt-dlp-slow-stub'));
  const first = await fetch(`${t.url}/api/download`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=slow', preset: 'best' }) });
  const { jobId } = await first.json() as { jobId: string };
  const second = await fetch(`${t.url}/api/download`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=other', preset: 'best' }) });
  assert.equal(second.status, 409);
  const body = await second.json() as Record<string, unknown>;
  assert.equal(body['error'], 'busy');
  assert.equal(body['jobId'], jobId);
  // 첫 작업 종료 대기 (스텁이 2초 후 완료)
  for (let i = 0; i < 40; i++) {
    const state = await (await fetch(`${t.url}/api/jobs/${jobId}`)).json() as Record<string, unknown>;
    if (state['status'] === 'done') break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  await t.close();
});

test('download와 info는 서버에 yt-dlp가 없으면 503을 반환한다', async () => {
  const t = await start('');
  const info = await fetch(`${t.url}/api/info`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=x' }) });
  assert.equal(info.status, 503);
  const download = await fetch(`${t.url}/api/download`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com/watch?v=x', preset: 'best' }) });
  assert.equal(download.status, 503);
  await t.close();
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: FAIL — `Cannot find module '../src/app.js'`

- [ ] **Step 3: app.ts 구현**

`server/src/app.ts`:

```ts
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { isPresetId } from './presets.js';
import { BusyError, JobRunner, type JobState } from './jobs.js';
import { runDownload, runInfo, type ClassifiedError } from './ytdlp.js';

export interface AppContext {
  ytdlpPath: string | null;
  ffmpegPath: string | null;
  downloadDir: string;
}

export function createApp(ctx: AppContext): Hono {
  const app = new Hono();
  const runner = new JobRunner();

  app.get('/api/health', (c) =>
    c.json({ ok: true, ytdlp: ctx.ytdlpPath !== null, ffmpeg: ctx.ffmpegPath !== null, downloadDir: ctx.downloadDir }),
  );

  app.post('/api/info', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { url?: unknown } | null;
    const url = typeof body?.url === 'string' && /^https?:\/\//.test(body.url) ? body.url : null;
    if (!url) return c.json({ error: 'invalid_url' }, 400);
    if (!ctx.ytdlpPath) return c.json({ error: 'ytdlp_missing' }, 503);
    try {
      return c.json(await runInfo(ctx.ytdlpPath, url));
    } catch (err) {
      if (err instanceof Error && 'code' in err) {
        const e = err as { code: string; message: string; detail: string };
        return c.json({ error: e.code, message: e.message, detail: e.detail }, 502);
      }
      const detail = err instanceof Error ? err.message : String(err);
      return c.json({ error: 'unknown', message: '메타데이터 조회에 실패했습니다.', detail }, 502);
    }
  });

  app.post('/api/download', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { url?: unknown; preset?: unknown } | null;
    const url = typeof body?.url === 'string' && /^https?:\/\//.test(body.url) ? body.url : null;
    if (!url) return c.json({ error: 'invalid_url' }, 400);
    if (!isPresetId(body?.preset)) return c.json({ error: 'invalid_preset' }, 400);
    if (!ctx.ytdlpPath) return c.json({ error: 'ytdlp_missing' }, 503);
    const preset = body?.preset;
    if (!isPresetId(preset)) return c.json({ error: 'invalid_preset' }, 400);
    let job: JobState;
    try {
      job = runner.create(url, preset);
    } catch (err) {
      if (err instanceof BusyError) return c.json({ error: 'busy', jobId: err.activeJobId }, 409);
      throw err;
    }
    void runDownload(ctx.ytdlpPath, url, preset, ctx.downloadDir, {
      onProgress: (sample) => {
        runner.update(job.id, {
          percent: sample.totalBytes !== null && sample.totalBytes > 0
            ? Math.min(100, Math.round(((sample.downloadedBytes ?? 0) / sample.totalBytes) * 100))
            : job.percent,
          speedBytesPerSec: sample.speedBytesPerSec,
          etaSeconds: sample.etaSeconds,
        });
      },
      onFilename: (filename) => runner.update(job.id, { filename }),
    }).then((result: { ok: boolean; error: ClassifiedError | null }) => {
      if (result.ok) {
        runner.update(job.id, { status: 'done', percent: 100 });
      } else {
        runner.update(job.id, {
          status: 'error',
          error: result.error?.message ?? '다운로드에 실패했습니다.',
          errorCode: result.error?.code ?? 'unknown',
          errorDetail: result.error?.detail ?? null,
        });
      }
    });
    return c.json({ jobId: job.id });
  });

  app.get('/api/jobs/:id', (c) => {
    const job = runner.get(c.req.param('id'));
    return job ? c.json(job) : c.json({ error: 'not_found' }, 404);
  });

  app.get('/api/jobs/:id/events', (c) => {
    const id = c.req.param('id');
    return streamSSE(c, async (stream) => {
      for (;;) {
        const job = runner.get(id);
        if (!job) {
          await stream.writeSSE({ data: JSON.stringify({ error: 'not_found' }) });
          break;
        }
        await stream.writeSSE({ data: JSON.stringify(job) });
        if (job.status !== 'downloading') break;
        await stream.sleep(500);
      }
    });
  });

  return app;
}
```

- [ ] **Step 4: index.ts 구현**

`server/src/index.ts`:

```ts
import os from 'node:os';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { defaultBinDir, findBinary } from './bins.js';

const port = Number(process.env.YVD_PORT ?? 8765);
const downloadDir = process.env.YVD_DOWNLOAD_DIR ?? path.join(os.homedir(), 'Downloads');
const binDir = defaultBinDir();
const ytdlpPath = await findBinary('ytdlp', binDir);
const ffmpegPath = await findBinary('ffmpeg', binDir);

console.log(`youtube-video-downloader 서버 시작 — http://127.0.0.1:${port}`);
console.log(`  yt-dlp: ${ytdlpPath ?? '미설치 (setup.mjs 실행 필요)'}`);
console.log(`  ffmpeg: ${ffmpegPath ?? '미설치 (setup.mjs 실행 필요)'}`);
console.log(`  저장 위치: ${downloadDir}`);

serve({ fetch: createApp({ ytdlpPath, ffmpegPath, downloadDir }).fetch, port, hostname: '127.0.0.1' });
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-server test`
Expected: PASS (API 통합 테스트 포함 전부)

- [ ] **Step 6: 수동 실행 확인**

```bash
cd topics/youtube-video-downloader/server && timeout 3 pnpm dev || true
```
Expected: 서버 시작 로그 3줄 출력(미설치 표시 포함) 후 종료

- [ ] **Step 7: 커밋**

```bash
git add topics/youtube-video-downloader/server
git commit -m "feat: downloader http api with sse progress and server entrypoint"
```

---

### Task 7: 확장 프로그램 스캔폴드 + YouTube URL 판별

**Files:**
- Create: `topics/youtube-video-downloader/extension/package.json`
- Create: `topics/youtube-video-downloader/extension/tsconfig.json`
- Create: `topics/youtube-video-downloader/extension/vite.config.ts`
- Create: `topics/youtube-video-downloader/extension/manifest.json`
- Create: `topics/youtube-video-downloader/extension/scripts/postbuild.mjs`
- Create: `topics/youtube-video-downloader/extension/src/shared/youtube-url.ts`
- Create: `topics/youtube-video-downloader/extension/src/shared/presets.ts`
- Test: `topics/youtube-video-downloader/extension/test/youtube-url.test.ts`

**Interfaces:**
- Consumes: 없음
- Produces: `parseYouTubeUrl(raw: string): { videoId: string; kind: 'watch' | 'shorts'; canonicalUrl: string } | null`, `PRESETS: readonly { id: PresetId; label: string }[]`, `type PresetId = 'best' | '1080p' | '720p' | '480p'` — Task 8/9가 import

- [ ] **Step 1: 스캔폴드 생성**

`extension/package.json`:

```json
{
  "name": "@js-something/youtube-video-downloader-extension",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "build": "vite build && node scripts/postbuild.mjs",
    "dev": "vite build --watch",
    "test": "tsx --test test/*.test.ts",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "clean": "node --input-type=module --eval \"import { rm } from 'node:fs/promises'; await rm('dist', { recursive: true, force: true });\""
  }
}
```

`extension/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

의존성 설치 (repo 루트에서):

```bash
pnpm --filter @js-something/youtube-video-downloader-extension add -D vite typescript@7.0.2 tsx@4.23.1 @types/node@22.20.1
```

`extension/vite.config.ts`:

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: { popup: 'src/popup/index.html' },
    },
  },
});
```

`extension/manifest.json`:

```json
{
  "manifest_version": 3,
  "name": "YouTube Video Downloader",
  "version": "0.1.0",
  "description": "로컬 yt-dlp 서버로 YouTube 영상을 화질 프리셋으로 다운로드합니다.",
  "minimum_chrome_version": "116",
  "permissions": ["activeTab", "storage"],
  "host_permissions": ["http://127.0.0.1:8765/*"],
  "action": {
    "default_popup": "popup/index.html",
    "default_title": "YouTube 다운로드"
  }
}
```

`extension/scripts/postbuild.mjs`:

```js
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
await mkdir(path.join(root, 'dist'), { recursive: true });
await copyFile(path.join(root, 'manifest.json'), path.join(root, 'dist', 'manifest.json'));
console.log('manifest.json → dist/ 복사 완료');
```

- [ ] **Step 2: 실패하는 테스트 작성**

`extension/test/youtube-url.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYouTubeUrl } from '../src/shared/youtube-url.js';

test('watch URL을 파싱한다', () => {
  const p = parseYouTubeUrl('https://www.youtube.com/watch?v=abc123&list=PL1');
  assert.deepEqual(p, { videoId: 'abc123', kind: 'watch', canonicalUrl: 'https://www.youtube.com/watch?v=abc123' });
});

test('shorts URL을 파싱한다', () => {
  const p = parseYouTubeUrl('https://www.youtube.com/shorts/xyz789');
  assert.deepEqual(p, { videoId: 'xyz789', kind: 'shorts', canonicalUrl: 'https://www.youtube.com/watch?v=xyz789' });
});

test('youtu.be 단축 URL을 파싱한다', () => {
  const p = parseYouTubeUrl('https://youtu.be/abc123?t=10');
  assert.deepEqual(p, { videoId: 'abc123', kind: 'watch', canonicalUrl: 'https://www.youtube.com/watch?v=abc123' });
});

test('music.youtube.com도 처리한다', () => {
  assert.equal(parseYouTubeUrl('https://music.youtube.com/watch?v=abc123')?.videoId, 'abc123');
});

test('YouTube가 아닌 URL은 null을 반환한다', () => {
  assert.equal(parseYouTubeUrl('https://vimeo.com/12345'), null);
  assert.equal(parseYouTubeUrl('https://youtube.com/feed/subscriptions'), null);
});

test('잘못된 문자열은 null을 반환한다', () => {
  assert.equal(parseYouTubeUrl('not a url'), null);
  assert.equal(parseYouTubeUrl(''), null);
});

test('javascript: 프로토콜은 null을 반환한다', () => {
  assert.equal(parseYouTubeUrl('javascript:alert(1)'), null);
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-extension test`
Expected: FAIL — `Cannot find module '../src/shared/youtube-url.js'`

- [ ] **Step 4: 구현**

`extension/src/shared/youtube-url.ts`:

```ts
export interface ParsedYouTubeUrl {
  videoId: string;
  kind: 'watch' | 'shorts';
  canonicalUrl: string;
}

export function parseYouTubeUrl(raw: string): ParsedYouTubeUrl | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const videoId = url.pathname.slice(1).split('/')[0] ?? '';
    if (!videoId) return null;
    return { videoId, kind: 'watch', canonicalUrl: `https://www.youtube.com/watch?v=${videoId}` };
  }
  if (!host.endsWith('youtube.com')) return null;
  if (url.pathname === '/watch') {
    const videoId = url.searchParams.get('v');
    if (!videoId) return null;
    return { videoId, kind: 'watch', canonicalUrl: `https://www.youtube.com/watch?v=${videoId}` };
  }
  const shorts = url.pathname.match(/^\/shorts\/([^/]+)/);
  if (shorts?.[1]) {
    return { videoId: shorts[1], kind: 'shorts', canonicalUrl: `https://www.youtube.com/watch?v=${shorts[1]}` };
  }
  return null;
}
```

`extension/src/shared/presets.ts`:

```ts
export const PRESETS = [
  { id: 'best', label: '최고 화질' },
  { id: '1080p', label: '1080p' },
  { id: '720p', label: '720p' },
  { id: '480p', label: '480p' },
] as const;

export type PresetId = (typeof PRESETS)[number]['id'];
```

- [ ] **Step 5: 테스트 통과 + 빌드 확인**

```bash
pnpm --filter @js-something/youtube-video-downloader-extension test
pnpm --filter @js-something/youtube-video-downloader-extension build
```
Expected: 테스트 PASS, `dist/`에 popup + manifest.json 생성

- [ ] **Step 6: 커밋**

```bash
git add topics/youtube-video-downloader/extension pnpm-lock.yaml
git commit -m "feat: extension scaffold with youtube url parsing"
```

---

### Task 8: 확장 API 클라이언트 + 포맷 유틸

**Files:**
- Create: `topics/youtube-video-downloader/extension/src/shared/api.ts`
- Create: `topics/youtube-video-downloader/extension/src/shared/format.ts`
- Test: `topics/youtube-video-downloader/extension/test/api.test.ts`
- Test: `topics/youtube-video-downloader/extension/test/format.test.ts`

**Interfaces:**
- Consumes: `PresetId`(Task 7)
- Produces:
  - `SERVER_BASE = 'http://127.0.0.1:8765'`, `ServerUnavailableError`, `ApiError(status, message)`, `getHealth(fetchFn?): Promise<HealthResponse>`, `postInfo(url, fetchFn?): Promise<InfoResponse>`, `postDownload(url, preset, fetchFn?): Promise<{ jobId: string }>`, `getJob(id, fetchFn?): Promise<JobResponse>`, `subscribeJobEvents(id, onJob): () => void`
  - 타입 `HealthResponse { ok: boolean; ytdlp: boolean; ffmpeg: boolean; downloadDir: string }`, `InfoResponse { id, title, duration, thumbnail, uploader }`, `JobResponse { id, status, percent, speedBytesPerSec, etaSeconds, filename, error, errorCode, errorDetail }`
  - `formatDuration(sec: number | null): string | null`, `formatSpeed(bytesPerSec: number | null): string | null`, `formatEta(sec: number | null): string | null`
- Task 9(popup main.ts)가 전부 import

- [ ] **Step 1: 실패하는 테스트 작성**

`extension/test/api.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { SERVER_BASE, ApiError, ServerUnavailableError, getHealth, postInfo, postDownload, getJob } from '../src/shared/api.js';

function fakeFetch(status: number, body: unknown) {
  return (async (_input: RequestInfo | URL, _init?: RequestInit) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })) as typeof fetch;
}

test('getHealth는 /api/health를 호출한다', async () => {
  let called = '';
  const fetchFn = (async (input: RequestInfo | URL) => {
    called = String(input);
    return new Response(JSON.stringify({ ok: true, ytdlp: true, ffmpeg: false, downloadDir: '/x' }), { status: 200 });
  }) as typeof fetch;
  const health = await getHealth(fetchFn);
  assert.equal(called, `${SERVER_BASE}/api/health`);
  assert.equal(health.ytdlp, true);
});

test('postDownload는 url과 preset을 POST한다', async () => {
  let captured: RequestInit | undefined;
  const fetchFn = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    captured = init;
    return new Response(JSON.stringify({ jobId: 'job-1' }), { status: 200 });
  }) as typeof fetch;
  const res = await postDownload('https://www.youtube.com/watch?v=abc', '720p', fetchFn);
  assert.equal(res.jobId, 'job-1');
  assert.equal(captured?.method, 'POST');
  assert.equal(String(captured?.body), JSON.stringify({ url: 'https://www.youtube.com/watch?v=abc', preset: '720p' }));
});

test('409 응답은 ApiError로 변환된다', async () => {
  await assert.rejects(
    () => postDownload('https://x', 'best', fakeFetch(409, { error: 'busy', jobId: 'job-0' })),
    (err: unknown) => err instanceof ApiError && err.status === 409,
  );
});

test('네트워크 실패는 ServerUnavailableError로 변환된다', async () => {
  const failing = (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch;
  await assert.rejects(() => getHealth(failing), (err: unknown) => err instanceof ServerUnavailableError);
});

test('getJob은 jobId로 상태를 조회한다', async () => {
  let called = '';
  const fetchFn = (async (input: RequestInfo | URL) => {
    called = String(input);
    return new Response(JSON.stringify({ id: 'job-1', status: 'done', percent: 100, speedBytesPerSec: null, etaSeconds: null, filename: 'a.mp4', error: null, errorCode: null, errorDetail: null }), { status: 200 });
  }) as typeof fetch;
  const job = await getJob('job-1', fetchFn);
  assert.equal(called, `${SERVER_BASE}/api/jobs/job-1`);
  assert.equal(job.status, 'done');
});
```

`extension/test/format.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration, formatSpeed, formatEta } from '../src/shared/format.js';

test('formatDuration은 초를 m:ss로 바꾼다', () => {
  assert.equal(formatDuration(212), '3:32');
  assert.equal(formatDuration(61), '1:01');
  assert.equal(formatDuration(3671), '1:01:11');
});

test('formatDuration은 null과 0 이하를 처리한다', () => {
  assert.equal(formatDuration(null), null);
  assert.equal(formatDuration(0), null);
});

test('formatSpeed는 바이트/초를 표시한다', () => {
  assert.equal(formatSpeed(512000), '0.5 MB/s');
  assert.equal(formatSpeed(null), null);
});

test('formatEta는 초를 m:ss로 바꾼다', () => {
  assert.equal(formatEta(95), '1:35');
  assert.equal(formatEta(null), null);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-extension test`
Expected: FAIL — 모듈 없음

- [ ] **Step 3: api.ts 구현**

`extension/src/shared/api.ts`:

```ts
import type { PresetId } from './presets.js';

export const SERVER_BASE = 'http://127.0.0.1:8765';

export interface HealthResponse {
  ok: boolean;
  ytdlp: boolean;
  ffmpeg: boolean;
  downloadDir: string;
}

export interface InfoResponse {
  id: string;
  title: string;
  duration: number | null;
  thumbnail: string | null;
  uploader: string | null;
}

export interface JobResponse {
  id: string;
  status: 'downloading' | 'done' | 'error';
  percent: number;
  speedBytesPerSec: number | null;
  etaSeconds: number | null;
  filename: string | null;
  error: string | null;
  errorCode: string | null;
  errorDetail: string | null;
}

export class ServerUnavailableError extends Error {
  constructor() {
    super('로컬 서버에 연결할 수 없습니다.');
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: Record<string, unknown>,
  ) {
    super(typeof body['error'] === 'string' ? body['error'] : `HTTP ${status}`);
  }
}

async function request<T>(path: string, init: RequestInit | undefined, fetchFn: typeof fetch): Promise<T> {
  let res: Response;
  try {
    res = await fetchFn(`${SERVER_BASE}${path}`, init);
  } catch {
    throw new ServerUnavailableError();
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new ApiError(res.status, body);
  }
  return (await res.json()) as T;
}

const JSON_POST = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function getHealth(fetchFn: typeof fetch = fetch): Promise<HealthResponse> {
  return request<HealthResponse>('/api/health', undefined, fetchFn);
}

export function postInfo(url: string, fetchFn: typeof fetch = fetch): Promise<InfoResponse> {
  return request<InfoResponse>('/api/info', JSON_POST({ url }), fetchFn);
}

export function postDownload(url: string, preset: PresetId, fetchFn: typeof fetch = fetch): Promise<{ jobId: string }> {
  return request<{ jobId: string }>('/api/download', JSON_POST({ url, preset }), fetchFn);
}

export function getJob(id: string, fetchFn: typeof fetch = fetch): Promise<JobResponse> {
  return request<JobResponse>(`/api/jobs/${encodeURIComponent(id)}`, undefined, fetchFn);
}

export function subscribeJobEvents(id: string, onJob: (job: JobResponse) => void): () => void {
  const source = new EventSource(`${SERVER_BASE}/api/jobs/${encodeURIComponent(id)}/events`);
  source.onmessage = (event) => {
    try {
      onJob(JSON.parse(event.data) as JobResponse);
    } catch {
      // 잘못된 SSE 페이로드는 무시한다
    }
  };
  return () => source.close();
}
```

- [ ] **Step 4: format.ts 구현**

`extension/src/shared/format.ts`:

```ts
export function formatDuration(totalSeconds: number | null): string | null {
  if (totalSeconds === null || totalSeconds <= 0) return null;
  const seconds = Math.round(totalSeconds);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatSpeed(bytesPerSec: number | null): string | null {
  if (bytesPerSec === null || bytesPerSec <= 0) return null;
  return `${(bytesPerSec / 1_000_000).toFixed(1)} MB/s`;
}

export function formatEta(etaSeconds: number | null): string | null {
  if (etaSeconds === null || etaSeconds < 0) return null;
  return formatDuration(etaSeconds);
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader-extension test`
Expected: PASS

- [ ] **Step 6: 커밋**

```bash
git add topics/youtube-video-downloader/extension
git commit -m "feat: extension api client and format utilities"
```

---

### Task 9: 팝업 UI

**Files:**
- Create: `topics/youtube-video-downloader/extension/src/popup/index.html`
- Create: `topics/youtube-video-downloader/extension/src/popup/popup.css`
- Create: `topics/youtube-video-downloader/extension/src/popup/main.ts`

**Interfaces:**
- Consumes: `parseYouTubeUrl`(Task 7), `PRESETS/PresetId`(Task 7), `getHealth/postInfo/postDownload/getJob/subscribeJobEvents/ServerUnavailableError/ApiError/JobResponse/InfoResponse/HealthResponse`(Task 8), `formatDuration/formatSpeed/formatEta`(Task 8)
- Produces: 완성된 확장 프로그램 popup. `pnpm --filter @js-something/youtube-video-downloader-extension build` 산출물이 Chrome에 로드 가능

- [ ] **Step 1: popup HTML 작성**

`extension/src/popup/index.html`:

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <title>YouTube 다운로드</title>
    <link rel="stylesheet" href="./popup.css" />
  </head>
  <body>
    <main id="app">
      <section id="screen-checking" class="screen">
        <p class="muted">확인 중…</p>
      </section>

      <section id="screen-server-off" class="screen hidden">
        <h1>서버가 꺼져 있습니다</h1>
        <p>배포 폴더의 런처를 실행하세요.</p>
        <ul class="plain">
          <li>macOS: <code>start-mac.command</code> 더블클릭</li>
          <li>Windows: <code>start-windows.bat</code> 더블클릭</li>
        </ul>
        <div class="row">
          <button id="btn-retry" class="primary">다시 확인</button>
          <button id="btn-copy-cmd">명령어 복사</button>
        </div>
      </section>

      <section id="screen-setup" class="screen hidden">
        <h1>구성요소가 부족합니다</h1>
        <p id="setup-detail" class="muted"></p>
        <p>배포 폴더에서 <code>node setup.mjs</code>를 실행한 뒤 서버를 다시 시작하세요.</p>
        <button id="btn-retry-setup" class="primary">다시 확인</button>
      </section>

      <section id="screen-ready" class="screen hidden">
        <img id="thumb" class="thumb hidden" alt="" />
        <h1 id="video-title" class="title"></h1>
        <p id="video-meta" class="muted"></p>
        <div id="url-row" class="hidden">
          <input id="url-input" type="url" placeholder="YouTube 링크를 붙여넣으세요" />
          <button id="btn-load-url" class="primary">가져오기</button>
        </div>
        <div id="preset-list" class="presets"></div>
        <button id="btn-download" class="primary wide" disabled>다운로드</button>
        <p id="ready-error" class="error hidden"></p>
      </section>

      <section id="screen-progress" class="screen hidden">
        <h1>다운로드 중…</h1>
        <div class="bar"><div id="bar-fill" class="bar-fill"></div></div>
        <p id="progress-text" class="muted"></p>
        <p class="muted small">팝업을 닫아도 다운로드는 계속됩니다.</p>
      </section>

      <section id="screen-done" class="screen hidden">
        <h1>다운로드 완료</h1>
        <p id="done-filename" class="filename"></p>
        <p class="muted">파일은 다운로드 폴더에 저장되었습니다.</p>
      </section>

      <section id="screen-error" class="screen hidden">
        <h1>다운로드 실패</h1>
        <p id="error-message"></p>
        <details class="hidden" id="error-detail-box">
          <summary>자세히</summary>
          <pre id="error-detail"></pre>
        </details>
      </section>
    </main>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

- [ ] **Step 2: popup CSS 작성**

`extension/src/popup/popup.css`:

```css
:root {
  color-scheme: light;
  --accent: #cc0000;
  --bg: #ffffff;
  --fg: #1a1a1a;
  --muted: #6b7280;
  --border: #e5e7eb;
}

* { box-sizing: border-box; }

body {
  width: 340px;
  margin: 0;
  font: 14px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: var(--fg);
  background: var(--bg);
}

main { padding: 16px; }

h1 { font-size: 16px; margin: 0 0 8px; }

.muted { color: var(--muted); margin: 4px 0; }
.small { font-size: 12px; }
.plain { margin: 8px 0; padding-left: 18px; }

.hidden { display: none !important; }

.title {
  font-size: 15px;
  margin: 8px 0 4px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.thumb { width: 100%; border-radius: 6px; border: 1px solid var(--border); }

.row { display: flex; gap: 8px; margin-top: 12px; }

button {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
}

button.primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
button:disabled { opacity: 0.5; cursor: default; }
button.wide { width: 100%; margin-top: 12px; }

input[type='url'] {
  width: 100%;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  margin-top: 8px;
  font-size: 13px;
}

.presets { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
.presets button.selected { outline: 2px solid var(--accent); outline-offset: -2px; }

.bar { height: 8px; background: var(--border); border-radius: 4px; overflow: hidden; margin: 12px 0 8px; }
.bar-fill { height: 100%; width: 0%; background: var(--accent); transition: width 0.3s; }

.filename { word-break: break-all; font-weight: 600; }

.error { color: var(--accent); margin-top: 8px; }

pre {
  background: #f3f4f6;
  padding: 8px;
  border-radius: 6px;
  font-size: 11px;
  max-height: 140px;
  overflow: auto;
  white-space: pre-wrap;
}
```

- [ ] **Step 3: popup main.ts 작성**

`extension/src/popup/main.ts`:

```ts
import { parseYouTubeUrl } from '../shared/youtube-url.js';
import { PRESETS, type PresetId } from '../shared/presets.js';
import {
  getHealth,
  postInfo,
  postDownload,
  getJob,
  subscribeJobEvents,
  ServerUnavailableError,
  ApiError,
  type JobResponse,
} from '../shared/api.js';
import { formatDuration, formatSpeed, formatEta } from '../shared/format.js';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const screens = ['checking', 'server-off', 'setup', 'ready', 'progress', 'done', 'error'] as const;
type ScreenId = (typeof screens)[number];

function show(screen: ScreenId): void {
  for (const id of screens) {
    $(`screen-${id}`).classList.toggle('hidden', id !== screen);
  }
}

const COPY_COMMAND = 'node server.mjs';

let currentUrl: string | null = null;
let selectedPreset: PresetId = 'best';
let unsubscribe: (() => void) | null = null;

function stopEvents(): void {
  unsubscribe?.();
  unsubscribe = null;
}

async function checkSetupAndProceed(healthYtdlp: boolean, healthFfmpeg: boolean): Promise<void> {
  if (healthYtdlp && healthFfmpeg) {
    show('ready');
    return;
  }
  $('setup-detail').textContent = `yt-dlp: ${healthYtdlp ? '설치됨' : '미설치'} · ffmpeg: ${healthFfmpeg ? '설치됨' : '미설치'}`;
  show('setup');
}

async function loadCurrentTabUrl(): Promise<string | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return typeof tab?.url === 'string' ? tab.url : null;
}

async function enterReadyScreenWith(rawUrl: string | null): Promise<void> {
  show('ready');
  const parsed = rawUrl ? parseYouTubeUrl(rawUrl) : null;
  $('url-row').classList.toggle('hidden', parsed !== null);
  if (parsed) {
    await loadVideoInfo(parsed.canonicalUrl);
  } else {
    $('video-title').textContent = 'YouTube 링크를 붙여넣으세요';
  }
}

async function loadVideoInfo(url: string): Promise<void> {
  currentUrl = url;
  $('ready-error').classList.add('hidden');
  $('btn-download').disabled = true;
  $('video-title').textContent = '불러오는 중…';
  try {
    const info = await postInfo(url);
    $('video-title').textContent = info.title;
    $('video-meta').textContent = [info.uploader, formatDuration(info.duration)].filter(Boolean).join(' · ');
    if (info.thumbnail) {
      $('thumb').src = info.thumbnail;
      $('thumb').classList.remove('hidden');
    }
    $('btn-download').disabled = false;
  } catch (err) {
    $('video-title').textContent = '영상 정보를 가져올 수 없습니다';
    $('ready-error').textContent = err instanceof Error ? err.message : String(err);
    $('ready-error').classList.remove('hidden');
  }
}

function renderJob(job: JobResponse): void {
  if (job.status === 'done') {
    stopEvents();
    $('done-filename').textContent = job.filename ?? '파일명을 확인할 수 없습니다';
    show('done');
    return;
  }
  if (job.status === 'error') {
    stopEvents();
    $('error-message').textContent = job.error ?? '다운로드에 실패했습니다.';
    if (job.errorDetail) {
      $('error-detail').textContent = job.errorDetail;
      $('error-detail-box').classList.remove('hidden');
    }
    show('error');
    return;
  }
  $('bar-fill').style.width = `${job.percent}%`;
  $('progress-text').textContent = [
    `${job.percent}%`,
    formatSpeed(job.speedBytesPerSec),
    job.etaSeconds !== null ? `남은 시간 ${formatEta(job.etaSeconds)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

async function startDownload(): Promise<void> {
  if (!currentUrl) return;
  $('ready-error').classList.add('hidden');
  try {
    const { jobId } = await postDownload(currentUrl, selectedPreset);
    await chrome.storage.session.set({ lastJobId: jobId });
    stopEvents();
    unsubscribe = subscribeJobEvents(jobId, renderJob);
    show('progress');
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      const busyId = typeof err.body['jobId'] === 'string' ? err.body['jobId'] : null;
      if (busyId) {
        await chrome.storage.session.set({ lastJobId: busyId });
        stopEvents();
        unsubscribe = subscribeJobEvents(busyId, renderJob);
        show('progress');
        return;
      }
    }
    $('ready-error').textContent = err instanceof Error ? err.message : String(err);
    $('ready-error').classList.remove('hidden');
  }
}

async function resumeOngoingJob(): Promise<boolean> {
  const { lastJobId } = await chrome.storage.session.get('lastJobId');
  if (typeof lastJobId !== 'string') return false;
  try {
    const job = await getJob(lastJobId);
    if (job.status === 'done') {
      $('done-filename').textContent = job.filename ?? '파일명을 확인할 수 없습니다';
      show('done');
      return true;
    }
    if (job.status === 'error') {
      await chrome.storage.session.remove('lastJobId');
      return false;
    }
    stopEvents();
    unsubscribe = subscribeJobEvents(job.id, renderJob);
    show('progress');
    return true;
  } catch {
    await chrome.storage.session.remove('lastJobId');
    return false;
  }
}

async function boot(): Promise<void> {
  show('checking');
  try {
    const health = await getHealth();
    if (await resumeOngoingJob()) return;
    if (!health.ytdlp || !health.ffmpeg) {
      await checkSetupAndProceed(health.ytdlp, health.ffmpeg);
      return;
    }
    const tabUrl = await loadCurrentTabUrl();
    const parsed = tabUrl ? parseYouTubeUrl(tabUrl) : null;
    await enterReadyScreenWith(parsed ? tabUrl : null);
  } catch (err) {
    if (err instanceof ServerUnavailableError) {
      show('server-off');
      return;
    }
    $('error-message').textContent = err instanceof Error ? err.message : String(err);
    show('error');
  }
}

for (const preset of PRESETS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = preset.label;
  if (preset.id === selectedPreset) button.classList.add('selected');
  button.addEventListener('click', () => {
    selectedPreset = preset.id;
    for (const child of $('preset-list').children) child.classList.remove('selected');
    button.classList.add('selected');
  });
  $('preset-list').append(button);
}

$('btn-download').addEventListener('click', () => void startDownload());
$('btn-load-url').addEventListener('click', () => {
  const value = $('url-input').value.trim();
  const parsed = parseYouTubeUrl(value);
  if (parsed) void loadVideoInfo(parsed.canonicalUrl);
  else {
    $('ready-error').textContent = '유효한 YouTube 링크가 아닙니다.';
    $('ready-error').classList.remove('hidden');
  }
});
$('btn-retry').addEventListener('click', () => void boot());
$('btn-retry-setup').addEventListener('click', () => void boot());
$('btn-copy-cmd').addEventListener('click', async () => {
  await navigator.clipboard.writeText(COPY_COMMAND);
  $('btn-copy-cmd').textContent = '복사됨';
  setTimeout(() => { $('btn-copy-cmd').textContent = '명령어 복사'; }, 1500);
});

void boot();
```

- [ ] **Step 4: 타입 체크 + 빌드 + 수동 체크리스트**

```bash
pnpm --filter @js-something/youtube-video-downloader-extension typecheck
pnpm --filter @js-something/youtube-video-downloader-extension test
pnpm --filter @js-something/youtube-video-downloader-extension build
```
Expected: 모두 통과. `dist/`에 `manifest.json`, `popup/index.html`, assets 생성.

수동 체크리스트 (서버 실행 상태에서):
1. `cd server && pnpm dev` 실행
2. Chrome → `chrome://extensions` → 개발자 모드 → "압축해제된 확장 프로그램을 로드" → `extension/dist` 선택
3. YouTube 영상 페이지에서 아이콘 클릭 → 제목·썸네일 표시 확인
4. 프리셋 선택 → 다운로드 → 진행률 바 동작 확인 (실제 다운로드는 Task 13에서)
5. 다른 탭에서 아이콘 클릭 → URL 입력 필드 표시 확인
6. 서버 종료 후 아이콘 클릭 → "서버가 꺼져 있습니다" 안내 확인

- [ ] **Step 5: 커밋**

```bash
git add topics/youtube-video-downloader/extension
git commit -m "feat: extension popup with preset selection and progress"
```

---

### Task 10: 수신자용 셋업 스크립트 (packaging/setup.mjs)

**Files:**
- Create: `topics/youtube-video-downloader/packaging/setup.mjs`
- Create: `topics/youtube-video-downloader/package.json`
- Test: `topics/youtube-video-downloader/packaging/test/setup-config.test.mjs`

**Interfaces:**
- Consumes: 없음 (독립 실행 스크립트)
- Produces: `node setup.mjs` 실행 시 `<zip 루트>/bin/`에 yt-dlp + ffmpeg 설치, 검증 후 요약 출력. `selectDownloadPlan(platform)` 함수 export(테스트용)

- [ ] **Step 1: 주제 루트 package.json 생성**

`topics/youtube-video-downloader/package.json`:

```json
{
  "name": "@js-something/youtube-video-downloader",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "package": "node packaging/build-dist.mjs",
    "test": "node --test packaging/test/*.test.mjs"
  },
  "devDependencies": {}
}
```

esbuild 설치 (서버 번들용 — 주제 루트에 위치):

```bash
pnpm --filter @js-something/youtube-video-downloader add -D esbuild
```

- [ ] **Step 2: 실패하는 테스트 작성**

`packaging/test/setup-config.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDownloadPlan } from '../setup.mjs';

test('darwin 계획은 yt-dlp_macos와 ffmpeg zip을 가리킨다', () => {
  const plan = selectDownloadPlan('darwin');
  assert.equal(plan['bin/yt-dlp'].url, 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos');
  assert.equal(plan['bin/yt-dlp'].exec, true);
  assert.equal(plan['bin/ffmpeg'].zip, true);
});

test('win32 계획은 exe 다운로드를 가리킨다', () => {
  const plan = selectDownloadPlan('win32');
  assert.equal(plan['bin/yt-dlp.exe'].url, 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe');
  assert.equal(plan['bin/ffmpeg.exe'].zip, true);
});

test('미지원 플랫폼은 null을 반환한다', () => {
  assert.equal(selectDownloadPlan('linux'), null);
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader test`
Expected: FAIL — `selectDownloadPlan`이 없음

- [ ] **Step 4: setup.mjs 구현**

`packaging/setup.mjs`:

```js
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { access, chmod, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';

const YTDLP_URLS = {
  darwin: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos',
  win32: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
};

const FFMPEG_URLS = {
  darwin: 'https://evermeet.cx/ffmpeg/getrelease/zip',
  win32: 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip',
};

export function selectDownloadPlan(platform) {
  if (platform !== 'darwin' && platform !== 'win32') return null;
  const isWin = platform === 'win32';
  return {
    'bin/yt-dlp.exe': isWin
      ? { url: YTDLP_URLS.win32, exec: true }
      : undefined,
    'bin/yt-dlp': isWin ? undefined : { url: YTDLP_URLS.darwin, exec: true },
    'bin/ffmpeg.exe': isWin ? { url: FFMPEG_URLS.win32, zip: true, member: 'ffmpeg.exe' } : undefined,
    'bin/ffmpeg': isWin ? undefined : { url: FFMPEG_URLS.darwin, zip: true, member: 'ffmpeg' },
  };
}

function run(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: options.capture ? 'pipe' : 'inherit', ...options });
    let stdout = '';
    if (options.capture) child.stdout.on('data', (c) => { stdout += String(c); });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(`${cmd} 종료 코드 ${code}`))));
  });
}

async function download(url, dest) {
  console.log(`  다운로드: ${url}`);
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`다운로드 실패 (HTTP ${res.status}): ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

async function extractZip(zipPath, extractDir, member, dest) {
  if (process.platform === 'win32') {
    await run('powershell', ['-NoProfile', '-Command', `Expand-Archive -Force -Path '${zipPath}' -DestinationPath '${extractDir}'`]);
    const found = await findFile(extractDir, member);
    if (!found) throw new Error(`압축 해제 결과에서 ${member}를 찾지 못했습니다.`);
    await rename(found, dest);
  } else {
    await run('unzip', ['-o', zipPath, '-d', extractDir]);
    const found = await findFile(extractDir, member);
    if (!found) throw new Error(`압축 해제 결과에서 ${member}를 찾지 못했습니다.`);
    await rename(found, dest);
vic  }
}

async function findFile(dir, filename) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name === filename) return path.join(entry.parentPath, entry.name);
  }
  return null;
}

async function verify(label, args) {
  const out = await run(args[0], args.slice(1), { capture: true }).catch(() => null);
  if (out === null) {
    console.log(`  ✗ ${label} 검증 실패`);
    return false;
  }
  console.log(`  ✓ ${label}: ${out.trim().split('\n')[0]}`);
  return true;
}

async function main() {
  const root = path.dirname(fileURLToPath(import.meta.url));
  const plan = selectDownloadPlan(process.platform);
  if (!plan) {
    console.error(`지원하지 않는 플랫폼입니다: ${process.platform} (macOS/Windows만 지원)`);
    process.exit(1);
  }
  await mkdir(path.join(root, 'bin'), { recursive: true });
  const temp = await mkdtemp(path.join(os.tmpdir(), 'yvd-setup-'));

  for (const [destRel, spec] of Object.entries(plan)) {
    if (!spec) continue;
    const dest = path.join(root, destRel);
    try {
      await access(dest);
      console.log(`건너뜀(이미 있음): ${destRel}`);
      continue;
    } catch {
      // 없으면 진행
    }
    if (spec.zip) {
      const zipPath = path.join(temp, path.basename(destRel) + '.zip');
      await download(spec.url, zipPath);
      await extractZip(zipPath, path.join(temp, 'extract'), spec.member, dest);
    } else {
      await download(spec.url, dest);
    }
    if (spec.exec && process.platform !== 'win32') await chmod(dest, 0o755);
  }

  await rm(temp, { recursive: true, force: true });

  console.log('\n검증:');
  const ytdlpOk = await verify('yt-dlp', [path.join(root, 'bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'), '--version']);
  const ffmpegOk = await verify('ffmpeg', [path.join(root, 'bin', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'), '-version']);
  console.log('\n셋업이 ' + (ytdlpOk && ffmpegOk ? '완료되었습니다. 런처로 서버를 시작하세요.' : '끝나지 않았습니다. 위 오류를 확인하세요.'));
  if (!ytdlpOk || !ffmpegOk) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(`셋업 실패: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
```

주의: 없음 — 위 import 블록이 최종본이다 (`access` 포함).

- [ ] **Step 5: 테스트 통과 확인**

Run: `pnpm --filter @js-something/youtube-video-downloader test`
Expected: PASS (3 tests)

- [ ] **Step 6: 실제 다운로드 수동 검증**

```bash
cd topics/youtube-video-downloader/packaging
node setup.mjs
./bin/yt-dlp --version && ./bin/ffmpeg -version | head -1
rm -rf bin
```
Expected: yt-dlp 버전 + ffmpeg 버전 출력. URL이 404라면 ffmpeg.org 다운로드 페이지의 현재 배포처(evermeet.cx / gyan.dev)에서 최신 URL로 교체 후 재검증.

- [ ] **Step 7: 커밋**

```bash
git add topics/youtube-video-downloader
git commit -m "feat: recipient setup script downloading yt-dlp and ffmpeg"
```

---

### Task 11: 배포 패키징 (런처 + build-dist.mjs + zip)

**Files:**
- Create: `topics/youtube-video-downloader/packaging/start-mac.command`
- Create: `topics/youtube-video-downloader/packaging/start-windows.bat`
- Create: `topics/youtube-video-downloader/packaging/build-dist.mjs`

**Interfaces:**
- Consumes: 확장 빌드 결과(Task 9), server 소스(Task 6), setup.mjs(태스크 10), docs(태스크 12에서 생성 — build-dist는 존재하면 복사, 없으면 경고)
- Produces: `pnpm --filter @js-something/youtube-video-downloader package` → `topics/youtube-video-downloader/dist/youtube-video-downloader.zip`

- [ ] **Step 1: 런처 작성**

`packaging/start-mac.command`:

```bash
#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js가 필요합니다. 다운로드 페이지를 엽니다..."
  open "https://nodejs.org"
  echo "설치 후 이 창을 닫고 start-mac.command를 다시 더블클릭하세요."
  exit 1
fi
if [ ! -f bin/yt-dlp ]; then
  echo "yt-dlp가 없어 셋업을 먼저 실행합니다..."
  node setup.mjs || exit 1
fi
export YVD_BIN_DIR="$(pwd)/bin"
echo "서버 시작 — 이 창을 닫으면 다운로더 서버도 종료됩니다."
exec node server.mjs
```

`packaging/start-windows.bat`:

```bat
@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js가 필요합니다. 다운로드 페이지를 엽니다...
  start https://nodejs.org
  echo 설치 후 이 창을 닫고 start-windows.bat를 다시 실행하세요.
  pause
  exit /b 1
)
if not exist bin\yt-dlp.exe (
  echo yt-dlp가 없어 셋업을 먼저 실행합니다...
  node setup.mjs
  if errorlevel 1 exit /b 1
)
set YVD_BIN_DIR=%~dp0bin
echo 서버 시작 — 이 창을 닫으면 다운로더 서버도 종료됩니다.
node server.mjs
pause
```

- [ ] **Step 2: build-dist.mjs 작성**

`packaging/build-dist.mjs`:

```js
import { execSync } from 'node:child_process';
import { access, chmod, cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const stage = path.join(root, 'dist', 'youtube-video-downloader');
const zipPath = path.join(root, 'dist', 'youtube-video-downloader.zip');

console.log('1) 확장 프로그램 빌드');
execSync('pnpm --filter @js-something/youtube-video-downloader-extension build', { stdio: 'inherit', cwd: root });

console.log('2) 서버 단일 번들');
execSync('pnpm --filter @js-something/youtube-video-downloader exec esbuild server/src/index.ts --bundle --platform=node --format=esm --outfile=' + JSON.stringify(path.join(stage, 'server.mjs')), { stdio: 'inherit', cwd: root });

console.log('3) 스테이징 구성');
await rm(stage, { recursive: true, force: true });
await mkdir(path.join(stage, 'extension'), { recursive: true });
await cp(path.join(root, 'extension', 'dist'), path.join(stage, 'extension'), { recursive: true });
await cp(path.join(root, 'packaging', 'setup.mjs'), path.join(stage, 'setup.mjs'));
await cp(path.join(root, 'packaging', 'start-mac.command'), path.join(stage, 'start-mac.command'));
await cp(path.join(root, 'packaging', 'start-windows.bat'), path.join(stage, 'start-windows.bat'));
await cp(path.join(root, 'server'), path.join(stage, 'server'), { recursive: true });
await rm(path.join(stage, 'server', 'node_modules'), { recursive: true, force: true });
await rm(path.join(stage, 'server', 'dist'), { recursive: true, force: true });
try {
  await cp(path.join(root, 'docs', 'README.md'), path.join(stage, 'README.md'));
  await cp(path.join(root, 'docs', 'AGENTS.md'), path.join(stage, 'AGENTS.md'));
} catch {
  console.warn('경고: docs/README.md 또는 docs/AGENTS.md가 없습니다. Task 12 완료 후 다시 package 하세요.');
}

console.log('4) 실행 권한 부여');
if (process.platform !== 'win32') {
  await chmod(path.join(stage, 'start-mac.command'), 0o755);
  await chmod(path.join(stage, 'setup.mjs'), 0o755);
}

console.log('5) 필수 파일 검증');
const required = ['server.mjs', 'setup.mjs', 'start-mac.command', 'start-windows.bat', 'extension/manifest.json'];
for (const rel of required) {
  await access(path.join(stage, rel)).catch(() => {
    throw new Error(`필수 파일 누락: ${rel}`);
  });
}

console.log('6) zip 생성');
await rm(zipPath, { force: true });
execSync(`ditto -c -k --keepParent ${JSON.stringify(stage)} ${JSON.stringify(zipPath)}`, { stdio: 'inherit', cwd: root });

console.log(`완료: ${zipPath}`);
```

- [ ] **Step 3: 패키징 실행**

```bash
pnpm --filter @js-something/youtube-video-downloader package
```
Expected: 경고(docs 없음) 1개 + `dist/youtube-video-downloader.zip` 생성

- [ ] **Step 4: zip 구조 확인**

```bash
ditto -x -k topics/youtube-video-downloader/dist/youtube-video-downloader.zip /tmp/yvd-zip-check && ls -la /tmp/yvd-zip-check/youtube-video-downloader && rm -rf /tmp/yvd-zip-check
```
Expected: `server.mjs`, `setup.mjs`, `start-mac.command`, `start-windows.bat`, `extension/`, `server/` 존재

- [ ] **Step 5: 스테이징 서버 동작 확인**

```bash
cd topics/youtube-video-downloader/dist/youtube-video-downloader
YVD_PORT=8790 timeout 3 node server.mjs || true
```
Expected: 서버 시작 로그 (번들에 hono 포함, 의존성 설치 없이 실행)

- [ ] **Step 6: 커밋**

```bash
git add topics/youtube-video-downloader
git commit -m "feat: distribution packaging with launchers and zip build"
```

---

### Task 12: 사용자용·에이전트용 문서

**Files:**
- Create: `topics/youtube-video-downloader/docs/README.md`
- Create: `topics/youtube-video-downloader/docs/AGENTS.md`

**Interfaces:**
- Consumes: 서버 API 스펙(Task 6), setup.mjs·런처 동작(태스크 10/11)
- Produces: zip에 포함되는 최종 문서. 이후 `pnpm --filter @js-something/youtube-video-downloader package` 재실행으로 zip 반영

- [ ] **Step 1: README.md 작성**

`docs/README.md`:

```markdown
# YouTube 영상 다운로더 — 설치 안내

YouTube 영상을 화질 프리셋(최고/1080p/720p/480p)으로 내려받는 도구입니다.
Chrome 확장 프로그램과 이 폴더의 로컬 서버가 함께 동작합니다.

## 준비물 (한 번만)

- **Node.js 22 이상** — <https://nodejs.org> 에서 설치 (LTS 버전 권장)

## 설치 3단계

### 1. 셋업 — yt-dlp / ffmpeg 받기

- **macOS**: 터미널을 열고 이 폴더에서 `node setup.mjs` 실행
  (또는 `start-mac.command` 더블클릭 — 첫 실행이면 자동으로 셋업까지 진행)
- **Windows**: `start-windows.bat` 더블클릭 (첫 실행이면 자동으로 셋업까지 진행)

### 2. 서버 실행

- **macOS**: `start-mac.command` 더블클릭
- **Windows**: `start-windows.bat` 더블클릭

"서버 시작" 메시지가 보이면 OK. 이 창을 닫으면 서버도 꺼집니다.

### 3. Chrome에 확장 프로그램 등록

1. Chrome 주소창에 `chrome://extensions` 입력
2. 우측 상단 **개발자 모드** 켜기
3. **압축해제된 확장 프로그램을 로드** 클릭 → 이 폴더의 `extension` 폴더 선택

## 사용법

1. YouTube에서 영상을 시청한다
2. Chrome 툴바의 확장 아이콘(퍼즐) → "YouTube Video Downloader" 클릭
3. 화질 프리셋을 고르고 **다운로드** 클릭
4. 진행률 확인 후 완료 — 파일은 **다운로드 폴더(~/Downloads)**에 저장됨

팝업을 닫아도 다운로드는 계속됩니다.

## 문제 해결

| 증상 | 해결 |
|---|---|
| 팝업에 "서버가 꺼져 있습니다" | 런처를 다시 실행하세요 |
| "구성요소가 부족합니다" | 터미널에서 `node setup.mjs` 실행 후 서버 재시작 |
| 다운로드가 갑자기 실패 | `node setup.mjs` 재실행으로 yt-dlp를 업데이트하세요 (YouTube 대응 업데이트가 잦음) |
| 포트 충돌 메시지 | 터미널에서 `YVD_PORT=8900 node server.mjs`로 다른 포트 사용 |

자세한 트러블슈팅은 `AGENTS.md`를 참고하세요 (AI 에이전트에게 물어봐도 됩니다).
```

- [ ] **Step 2: AGENTS.md 작성**

`docs/AGENTS.md`:

```markdown
# AGENTS.md — AI 에이전트용 가이드

이 폴더는 Chrome 확장 프로그램 + 로컬 yt-dlp 서버로 YouTube 영상을 다운로드하는 도구다.
사용자의 설치·실행·문제 해결을 이 문서만으로 수행할 수 있도록 작성되었다.

## 아키텍처

| 구성요소 | 역할 |
|---|---|
| `extension/` | Chrome MV3 확장. popup이 현재 탭 URL 인식 → 프리셋 선택 → 서버 호출 → 진행률 표시 |
| `server.mjs` | 번들된 로컬 서버(Node). `127.0.0.1:8765`에서 HTTP API 제공, yt-dlp를 자식 프로세스로 실행, SSE로 진행률 전달 |
| `bin/` | `setup.mjs`가 설치한 yt-dlp/ffmpeg 실행 파일 |
| `setup.mjs` | yt-dlp + ffmpeg를 `bin/`에 다운로드·검증 (macOS/Windows) |
| `start-mac.command` / `start-windows.bat` | 더블클릭용 런처. Node 미설치 안내 + 자동 셋업 + 서버 시작 |

확장 프로그램 ↔ 서버 통신: `GET /api/health`, `POST /api/info`, `POST /api/download`, `GET /api/jobs/:id`, `GET /api/jobs/:id/events`(SSE).

## 설치 절차 (각 단계마다 검증)

### 단계 0 — Node 확인

```bash
node --version
```
기대 출력: `v22.x` 이상. 그 외: <https://nodejs.org> 설치 후 재시도.

### 단계 1 — 셋업

```bash
node setup.mjs
```
기대 출력: `✓ yt-dlp: 20xx...` 와 `✓ ffmpeg: ...` 그리고 "셋업이 완료되었습니다".

검증:
```bash
bin/yt-dlp --version && bin/ffmpeg -version
```

### 단계 2 — 서버 실행

```bash
YVD_BIN_DIR="$(pwd)/bin" node server.mjs
```
기대 출력: `youtube-video-downloader 서버 시작 — http://127.0.0.1:8765` + yt-dlp/ffmpeg 경로.

검증:
```bash
curl -s http://127.0.0.1:8765/api/health
```
기대 출력: `{"ok":true,"ytdlp":true,"ffmpeg":true,"downloadDir":"..."}` 형태의 JSON.

### 단계 3 — Chrome 확장 등록

`chrome://extensions` → 개발자 모드 → "압축해제된 확장 프로그램을 로드" → `extension/` 폴더.
검증: 확장 목록에 "YouTube Video Downloader" 표시, 오류 없음.

## 명령 레퍼런스

| 명령 | 용도 |
|---|---|
| `node setup.mjs` | yt-dlp/ffmpeg 설치·업데이트 (재실행 = 업데이트) |
| `node server.mjs` | 서버 실행 (기본 포트 8765) |
| `YVD_PORT=8900 node server.mjs` | 포트 변경 |
| `YVD_DOWNLOAD_DIR=/path node server.mjs` | 저장 위치 변경 |
| `YVD_BIN_DIR=/path node server.mjs` | yt-dlp/ffmpeg 위치 지정 |

## 트러블슈팅

| 오류/증상 | 원인 | 해결 |
|---|---|---|
| 팝업 "서버가 꺼져 있습니다" | 서버 미실행 | 단계 2 실행. `curl http://127.0.0.1:8765/api/health`로 확인 |
| `/api/health`에서 `ytdlp:false` | bin에 yt-dlp 없음 | `node setup.mjs` 실행 |
| 다운로드 실패 + "bot_check" | YouTube의 봇 차단 (yt-dlp 구버전) | `node setup.mjs` 재실행(업데이트). 재발 시 `bin/yt-dlp -U` 후 재시도 |
| 다운로드 실패 + "login_required" | 비공개/연령제한 영상 | 이 도구는 로그인 다운로드를 지원하지 않음. 지원 불가를 사용자에게 안내 |
| "port already in use" (EADDRINUSE) | 8765 포트 점유 | `YVD_PORT`로 다른 포트 사용. 단, 확장 프로그램은 8765만 바라보므로 포트 변경 시 extension/src/shared/api.ts의 `SERVER_BASE`도 수정 후 `pnpm --filter @js-something/youtube-video-downloader-extension build` 필요 |
| Windows에서 스크립트 실행 안 됨 | PowerShell 실행 정책 | `.bat`을 더블클릭으로 실행 (PowerShell에서 `.\start-windows.bat`도 가능) |
| macOS에서 ".command를 열 수 없음" | Gatekeeper | 시스템 설정 → 개인정보 보호 및 보안 → "확인 없이 열기" 허용, 또는 `chmod +x start-mac.command` |

## FAQ

- **여러 영상을 동시에 받을 수 있나요?** 아니요. 한 번에 하나씩입니다. 이전 다운로드가 끝나면 다음 요청이 가능합니다.
- **음원(mp3) 추출이나 자막도 되나요?** 지원하지 않습니다. 영상(비디오+오디오 병합 mp4)만 지원합니다.
- **다운로드한 파일은 어디에 있나요?** 사용자의 `다운로드` 폴더 (`~/Downloads`). 파일명 형식은 `제목 [영상ID].mp4`입니다.
- **Chrome Web Store에 있나요?** 없습니다. 이 도구는 비공개 공유용이며 스토어 정책상 게재할 수 없습니다.
- **yt-dlp는 왜 필요한가요?** YouTube의 스트리밍 서명이 주기적으로 바뀌기 때문에, 이를 추적하는 yt-dlp가 실제 다운로드를 담당합니다. 다운로드가 실패하면 대부분 yt-dlp 업데이트로 해결됩니다.

## 제약 (에이전트가 임의로 시도하지 말 것)

- Chrome Web Store 배포·게재를 시도하지 않는다
- YouTube 로그인 쿠키 연동(비공개/연령제한 영상 우회)을 구현하지 않는다
- 동시 다운로드 큐·병렬화를 추가하지 않는다 (설계상 1개 제한)
- 서버를 127.0.0.1 이외 주소에 바인딩하지 않는다
- YouTube 이용약관상 다운로드는 제한되므로, 이 도구의 사용 목적은 소규모 비공개 개인 이용으로 한정된다
```

- [ ] **Step 3: zip 재생성**

```bash
pnpm --filter @js-something/youtube-video-downloader package
ditto -x -k topics/youtube-video-downloader/dist/youtube-video-downloader.zip /tmp/yvd-zip-check && ls /tmp/yvd-zip-check/youtube-video-downloader && rm -rf /tmp/yvd-zip-check
```
Expected: 경고 없이 zip 재생성, 목록에 README.md/AGENTS.md 포함

- [ ] **Step 4: 커밋**

```bash
git add topics/youtube-video-downloader/docs
git commit -m "docs: recipient readme and agent guide for distribution"
```

---

### Task 13: 전체 검증 + E2E 수동 테스트

**Files:**
- Modify: 없음 (검증 태스크)

**Interfaces:**
- Consumes: 전체 산출물
- Produces: 검증 완료된 배포 zip

- [ ] **Step 1: 전체 테스트·타입체크·빌드**

```bash
pnpm install
pnpm -r typecheck
pnpm -r test
pnpm -r --if-present build
```
Expected: 모두 통과

- [ ] **Step 2: 최종 zip 생성**

```bash
pnpm --filter @js-something/youtube-video-downloader package
```
Expected: 경고 없이 완료

- [ ] **Step 3: E2E 수동 테스트 (실제 YouTube)**

1. `cd topics/youtube-video-downloader/dist/youtube-video-downloader && ./start-mac.command` → 서버 시작 로그 확인
2. `curl -s http://127.0.0.1:8765/api/health` → `ytdlp:true, ffmpeg:true` 확인
3. Chrome에서 실제 공개 YouTube 영상 열기 → 확장 클릭 → 제목·썸네일 확인
4. 720p 선택 → 다운로드 → 진행률 상승 확인 → 완료 메시지 확인
5. `~/Downloads`에 `제목 [ID].mp4` 존재 + 재생 확인
6. 480p로 한 번 더 → 동일 확인
7. 팝업을 닫고 다시 열기 → 완료 화면(또는 진행 중 상태) 복구 확인
8. 서버 종료 → 확장 클릭 → "서버가 꺼져 있습니다" 확인

문제가 있으면 해당 태스크로 돌아가 수정 후 Step 1부터 재검증.

- [ ] **Step 4: 커밋 (변경이 있은 경우)**

```bash
git add -A topics/youtube-video-downloader
git commit -m "chore: final verification pass"
```

---

## 자체 검토 기록 (작성자 확인 완료)

- 스펙 커버리지: 프리셋 매핑(T1) / 파서·실행부(T2, T5) / bin 탐색(T3) / 1개 동시성(T4, T6) / API·SSE(T6) / URL 판별·프리셋·API 클라이언트(T7, T8) / 팝업·복구·안내 화면(T9) / setup·런처·zip(T10, T11) / README·AGENTS(T12) / 전체 검증·E2E(T13) — 스펙의 모든 섹션이 태스크로 대응됨
- 타입 일관성: `PresetId`는 server(T1)/extension(T7) 각각 정의하되 값 집합 동일('best'|'1080p'|'720p'|'480p'). `JobResponse`(확장)와 `JobState`(서버) 필드명 일치 확인
- 팝업은 service worker 없이 동작(스펙 개정 반영): `chrome.tabs.query`는 activeTab 부여 후 popup에서 직접 호출
