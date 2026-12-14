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
