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
