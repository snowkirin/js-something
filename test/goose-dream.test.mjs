import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const appRoot = new URL('../apps/goose-dream/', import.meta.url);

/** Runs files as classic scripts in one context, the way index.html does, and returns a global. */
async function load(files, name) {
  const ctx = vm.createContext({TextDecoder});
  for (const file of files) vm.runInContext(await readFile(new URL(file, appRoot), 'utf8'), ctx, {filename: file});
  return vm.runInContext(name, ctx);
}

/** Copies a value out of the vm realm, so deepEqual compares content and not prototypes. */
const plain = (value) => JSON.parse(JSON.stringify(value));

const PC = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
/** 'B♭' → 10, from the note name alone. */
const pc = (name) => (PC[name[0]] + ({'♯': 1, '♭': -1}[name[1]] ?? 0) + 12) % 12;
const pcs = (names) => names.split(' ').map(pc);

test('the form expands to 88 measures and 350 beats in the road-map order', async () => {
  const {song} = await load(['chart.js'], 'GooseChart');
  const roadMap = [[1, 8], [9, 16], [17, 24], [25, 32], [25, 29], [33, 36], [37, 45], [17, 24], [25, 32], [25, 29], [33, 34], [46, 60]];
  const expected = roadMap.flatMap(([from, to]) => Array.from({length: to - from + 1}, (_, i) => from + i));
  assert.deepEqual(plain(song.bars.map((b) => b.measure)), expected);
  assert.equal(song.bars.length, 88);
  assert.equal(song.beats, 350);
  assert.deepEqual(
    plain(song.sections.map((s) => [s.beat, s.label])),
    [[0, '1절'], [32, '2절'], [64, '프리코러스'], [96, '후렴'], [128, '후렴 반복'], [164, '간주'], [200, '프리코러스'], [232, '후렴'], [264, '후렴 반복'], [292, '코다']],
  );
  assert.equal(song.bars.find((b) => b.measure === 48).beats, 2, 'measure 48 is 2/4');
});

test('chord spans tile the song with no gap or overlap', async () => {
  const {song} = await load(['chart.js'], 'GooseChart');
  let beat = 0;
  for (const span of song.spans) {
    assert.equal(span.beat, beat);
    assert.ok(span.beats > 0);
    beat += span.beats;
  }
  assert.equal(beat, 350);
});

test('every chart symbol parses to its pitch classes and bass', async () => {
  const {measures, parseChord} = await load(['chart.js'], 'GooseChart');
  // [chord tones root first, bass] spelled from the symbol by hand
  const expected = {
    C: ['C E G', 'C'],
    'Em/B': ['E G B', 'B'],
    'Edim7/B♭': ['E G B♭ D♭', 'B♭'],
    A: ['A C♯ E', 'A'],
    Dm: ['D F A', 'D'],
    'Dm(maj7)': ['D F A C♯', 'D'],
    Dm7: ['D F A C', 'D'],
    'Bm7(♭5)': ['B D F A', 'B'],
    E: ['E G♯ B', 'E'],
    Am: ['A C E', 'A'],
    'Am(maj7)': ['A C E G♯', 'A'],
    'C/D': ['C E G', 'D'],
    D: ['D F♯ A', 'D'],
    Gsus4: ['G C D', 'G'],
    G: ['G B D', 'G'],
    C7: ['C E G B♭', 'C'],
    Fmaj7: ['F A C E', 'F'],
    'B♭': ['B♭ D F', 'B♭'],
    Cmaj7: ['C E G B', 'C'],
    'E/B': ['E G♯ B', 'B'],
    Am7: ['A C E G', 'A'],
    'Edim/B♭': ['E G B♭', 'B♭'],
    F: ['F A C', 'F'],
    Fm: ['F A♭ C', 'F'],
    'C/E': ['C E G', 'E'],
    'D♯4': ['D G♯ A', 'D'],
    'F/G': ['F A C', 'G'],
    'C(add2)/E': ['C D E G', 'E'],
    Dsus4: ['D G A', 'D'],
    'G/F': ['G B D', 'F'],
  };
  const inChart = new Set([...measures.values()].flatMap((m) => m.chords.map((c) => c.chord.symbol)));
  assert.deepEqual([...inChart].sort(), Object.keys(expected).sort(), 'the table covers every symbol in the chart');
  for (const [symbol, [tones, bass]] of Object.entries(expected)) {
    const chord = parseChord(symbol);
    assert.deepEqual(plain(chord.tones), pcs(tones), symbol);
    assert.equal(chord.bass, pc(bass), symbol);
    assert.equal(chord.root, pc(tones.split(' ')[0]), symbol);
  }
});

test('an unknown chord symbol throws', async () => {
  const {parseChord} = await load(['chart.js'], 'GooseChart');
  for (const symbol of ['', 'H', 'Cm9', 'Csus2', 'C♭♭', 'C/H', 'C/D/E', 'X7']) {
    assert.throws(() => parseChord(symbol), /Unknown chord symbol/, JSON.stringify(symbol));
  }
});
