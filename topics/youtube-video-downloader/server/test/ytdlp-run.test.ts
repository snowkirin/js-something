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

test('runInfo는 존재하지 않는 바이너리에서 reject한다 (크래시 아님)', async () => {
  await assert.rejects(() => runInfo('/nonexistent/yt-dlp-path', 'https://example.com/watch?v=x'));
});

test('runDownload는 존재하지 않는 바이너리에서 ok:false를 반환한다 (크래시 아님)', async () => {
  const result = await runDownload('/nonexistent/yt-dlp-path', 'https://example.com/watch?v=x', 'best', '/tmp', {
    onProgress: () => {},
    onFilename: () => {},
  });
  assert.equal(result.ok, false);
  assert.equal(result.error?.code, 'unknown');
});
