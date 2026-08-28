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
