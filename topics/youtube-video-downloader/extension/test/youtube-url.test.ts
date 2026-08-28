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
