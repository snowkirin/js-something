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
