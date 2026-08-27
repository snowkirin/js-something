import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('../scripts/kst_data.json', import.meta.url)));

const VOICES = ['melody', 'pianoRH', 'pianoLH', 'bass', 'guitar', 'choir', 'strings'];
const SECTION_NAMES = ['intro', 'verse1', 'chorus1', 'interlude', 'verse2', 'chorus2', 'build', 'chorus3', 'outro'];

test('meta: bpm 76, 147 bars, source present, no lyrics key', () => {
  assert.equal(DATA.meta.bpm, 76);
  assert.equal(DATA.meta.bars, 147);
  assert.equal(DATA.meta.beatsPerBar, 4);
  assert.equal(typeof DATA.meta.source, 'string');
  assert.ok(DATA.meta.source.length > 0);
  assert.ok(!('lyrics' in DATA));
});

test('sections: 9 sections, exact names in order, contiguous cover 1..147', () => {
  assert.equal(DATA.sections.length, 9);
  assert.deepEqual(DATA.sections.map(s => s.name), SECTION_NAMES);
  let expect = 1;
  for (const s of DATA.sections)
    for (const [b0, b1] of s.bars) {
      assert.equal(b0, expect, `${s.name} starts at ${b0}, expected ${expect}`);
      for (let b = b0; b <= b1; b++) assert.ok(b >= 1 && b <= 147, `bar ${b} out of range`);
      expect = b1 + 1;
    }
  assert.equal(expect, 148, 'sections must cover exactly 1..147');
});

test('bars: 147 entries, every bar has >=1 chord and all 7 voices', () => {
  assert.equal(DATA.bars.length, 147);
  for (const b of DATA.bars) {
    assert.ok(b.chords.length >= 1, `bar ${b.bar} chords empty`);
    assert.deepEqual(Object.keys(b.voices).sort(), [...VOICES].sort(), `bar ${b.bar} voice keys`);
    for (const v of VOICES) assert.ok(Array.isArray(b.voices[v]), `bar ${b.bar} ${v} not array`);
    assert.ok(!('lyrics' in b), `bar ${b.bar} has lyrics key`);
  }
});

test('all notes: [onset,dur,midi], onset in [0,4), dur in [0.25,4], midi in [21,108]', () => {
  for (const b of DATA.bars)
    for (const v of VOICES)
      for (const n of b.voices[v]) {
        assert.equal(n.length, 3, `bar ${b.bar} ${v} note shape`);
        assert.ok(n[0] >= 0 && n[0] < 4, `bar ${b.bar} ${v} onset ${n[0]}`);
        assert.ok(n[1] >= 0.25 && n[1] <= 4, `bar ${b.bar} ${v} dur ${n[1]}`);
        assert.ok(n[2] >= 21 && n[2] <= 108, `bar ${b.bar} ${v} midi ${n[2]}`);
      }
});

test('melody enters at bar 17 (intro bars 1-16 are instrumental)', () => {
  for (let i = 0; i < 16; i++) assert.equal(DATA.bars[i].voices.melody.length, 0, `bar ${i + 1} should have no melody`);
  assert.ok(DATA.bars[16].voices.melody.length > 0, 'bar 17 must open the vocal line');
});

test('bar 1 and 147 have all voices empty', () => {
  for (const i of [0, 146])
    for (const v of VOICES) assert.equal(DATA.bars[i].voices[v].length, 0, `bar ${i + 1} ${v} must be empty`);
});
