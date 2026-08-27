import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('../scripts/kst_data.json', import.meta.url)));

test('meta: tempo and key', () => {
  assert.equal(DATA.meta.bpm, 76);
  assert.equal(DATA.meta.key, 'Bb');
  assert.equal(DATA.meta.beatsPerBar, 4);
});

test('bars: 70~74 bars, all have chords and voices', () => {
  assert.ok(DATA.bars.length >= 70 && DATA.bars.length <= 74, `bars=${DATA.bars.length}`);
  for (const b of DATA.bars) {
    assert.ok(b.chords.length >= 1, `bar ${b.bar} chords empty`);
    for (const v of ['melody', 'pianoRH', 'pianoLH']) {
      assert.ok(Array.isArray(b.voices[v]), `bar ${b.bar} missing ${v}`);
      for (const n of b.voices[v]) {
        assert.equal(n.length, 3);
        assert.ok(n[0] >= 0 && n[0] <= 4, `onset ${n[0]}`);
        assert.ok(n[1] >= 0.25 && n[1] <= 4, `dur ${n[1]}`);
        assert.ok(n[2] >= 21 && n[2] <= 108, `midi ${n[2]}`);
      }
    }
  }
});

test('melody enters at bar 9 (intro is instrumental)', () => {
  const b9 = DATA.bars.find(b => b.bar === 9);
  assert.ok(b9 && b9.voices.melody.length > 0, 'melody should start at bar 9');
  const b1 = DATA.bars.find(b => b.bar === 1);
  assert.equal(b1.voices.melody.length, 0);
});

test('sections: linearized play order within 1..72, includes coda', () => {
  const names = DATA.sections.map(s => s.name);
  assert.ok(names.includes('coda'));
  const flat = DATA.sections.flatMap(s => s.bars).flat();
  for (const b of flat) assert.ok(b >= 1 && b <= DATA.bars.length);
});

test('lyrics present in verse and chorus', () => {
  const withLyrics = DATA.bars.filter(b => b.lyrics && b.lyrics.length > 0);
  assert.ok(withLyrics.length >= 20, `lyric bars=${withLyrics.length}`);
  const some = withLyrics[0].lyrics[0].text;
  assert.equal(typeof some, 'string');
});
