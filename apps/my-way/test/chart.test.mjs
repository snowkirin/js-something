import assert from 'node:assert/strict';
import test from 'node:test';
import { load, plain } from './support.mjs';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (name) => (PC[name[0]] + ({ '♯': 1, '♭': -1 }[name[1]] ?? 0) + 12) % 12;
const pcs = (names) => names.split(' ').map(pc);

test('the form unfolds to 49 measures and 196 beats: verse 1, verse 2 through the second ending, bridge, coda', async () => {
  const { score } = await load(['chart.js'], 'WayChart');
  const run = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
  assert.deepEqual(plain(score.bars.map((b) => b.measure)), [...run(1, 17), ...run(2, 16), '18', ...run(19, 34)]);
  assert.equal(score.bars.length, 49);
  assert.equal(score.beats, 196);
  assert.ok(score.bars.every((b, i) => b.beats === 4 && b.beat === 4 * i));
  assert.deepEqual(plain(score.sections.map((s) => [s.beat, s.label])), [[0, '1절'], [68, '2절'], [132, '브리지'], [180, '코다']]);
  assert.deepEqual(plain(score.tempo), [{ beat: 0, bpm: 110 }]);
  assert.deepEqual(plain(score.notes), [], 'the chart holds no melody');
  assert.equal(score.title, 'My Way');
});

test('chord spans tile the chart with no gap or overlap', async () => {
  const { score } = await load(['chart.js'], 'WayChart');
  let beat = 0;
  for (const span of score.chords) {
    assert.equal(span.beat, beat);
    assert.ok(span.beats > 0);
    beat += span.beats;
  }
  assert.equal(beat, 196);
});

test('every chart symbol parses to its pitch classes, with the root in the bass', async () => {
  const { score, parseChord } = await load(['chart.js'], 'WayChart');
  const expected = {
    F: 'F A C',
    Am: 'A C E',
    Cm: 'C E♭ G',
    D7: 'D F♯ A C',
    Gm: 'G B♭ D',
    C7: 'C E G B♭',
    F7: 'F A C E♭',
    'B♭': 'B♭ D F',
    'B♭m': 'B♭ D♭ F',
    Gm7: 'G B♭ D F',
    Dm: 'D F A',
  };
  const inChart = new Set(score.chords.map((span) => span.chord.symbol));
  assert.deepEqual([...inChart].sort(), Object.keys(expected).sort(), 'the table covers every symbol in the chart');
  for (const [symbol, tones] of Object.entries(expected)) {
    const chord = parseChord(symbol);
    assert.deepEqual(plain(chord.tones), pcs(tones), symbol);
    assert.equal(chord.root, pc(tones), symbol);
    assert.equal(chord.bass, chord.root, symbol);
  }
});

test('an unknown chord symbol throws', async () => {
  const { parseChord } = await load(['chart.js'], 'WayChart');
  for (const symbol of ['', 'H', 'Cmaj7', 'Csus4', 'C♭♭', 'C/H', 'C/D/E', 'X7']) {
    assert.throws(() => parseChord(symbol), /Unknown chord symbol/, JSON.stringify(symbol));
  }
});
