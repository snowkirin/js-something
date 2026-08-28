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
  await new Promise<void>((resolve) => {
    if (server.listening) resolve();
    else server.once('listening', () => resolve());
  });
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

test('chrome-extension이 아닌 Origin은 403으로 거부된다', async () => {
  const app = createApp({ ytdlpPath: null, ffmpegPath: null, downloadDir: '/tmp/yvd-test' });
  const res = await app.request('/api/health', { headers: { origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('Host가 127.0.0.1/localhost가 아니면 403으로 거부된다', async () => {
  const app = createApp({ ytdlpPath: null, ffmpegPath: null, downloadDir: '/tmp/yvd-test' });
  const res = await app.request('/api/health', { headers: { host: 'attacker.example:8765' } });
  assert.equal(res.status, 403);
});

test('Origin 없는 요청(curl)은 통과한다', async () => {
  const app = createApp({ ytdlpPath: null, ffmpegPath: null, downloadDir: '/tmp/yvd-test' });
  const res = await app.request('/api/health');
  assert.equal(res.status, 200);
});
