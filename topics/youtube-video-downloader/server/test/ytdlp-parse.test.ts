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

test('연령제한 안내 문구는 login_required로 분류된다', () => {
  assert.equal(classifyError('Sign in to confirm your age').code, 'login_required');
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

test('classifyError는 Usage 문구를 login_required로 오판하지 않는다', () => {
  const stderr = 'Usage: yt-dlp [OPTIONS] URL [URL...]\n\nyt-dlp: error: You must provide at least one URL.\nType yt-dlp --help to see a list of all options.';
  assert.equal(classifyError(stderr).code, 'unknown');
});
