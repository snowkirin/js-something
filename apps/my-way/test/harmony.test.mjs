import assert from 'node:assert/strict';
import test from 'node:test';
import { attributes, backup, bytes, direction, harmony, load, measure, note, plain, score } from './support.mjs';

const SPB = 60 / 110;
const close = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1e-9, `${what}: ${actual} is not ${expected}`);

async function chartPerformance() {
  return plain(await load(['chart.js', 'harmony.js'], 'WayHarmony.perform(WayChart.score)'));
}

/** Reads a MusicXML string and performs it, the way the page handles a loaded file. */
async function perform(xml) {
  const [WayScore, WayHarmony] = await load(['score.js', 'harmony.js'], '[WayScore, WayHarmony]');
  return plain(WayHarmony.perform(await WayScore.read(bytes(xml), 'test.musicxml')));
}

test('the built-in accompaniment fits the chart and keeps each part in its range', async () => {
  const { score: chart } = await load(['chart.js'], 'WayChart');
  const perf = await chartPerformance();
  assert.equal(perf.title, 'My Way');
  close(perf.duration, 196 * SPB, 'duration');
  assert.equal(perf.fadeOutFrom, null);
  assert.deepEqual(new Set(perf.notes.map((n) => n.part)), new Set(['lead', 'harmony', 'bass']));
  const range = { lead: [64, 79], harmony: [48, 72], bass: [36, 59] };
  let prev = 0;
  for (const n of perf.notes) {
    assert.ok(n.t >= prev, 'sorted by t');
    prev = n.t;
    assert.ok(n.t >= 0 && n.d > 0 && n.t + n.d <= perf.duration + 1e-9, `note at ${n.t} for ${n.d} leaves [0, duration]`);
    assert.ok(n.vel > 0 && n.vel <= 1, `velocity ${n.vel}`);
    const [lo, hi] = range[n.part];
    assert.ok(n.midi >= lo && n.midi <= hi, `${n.part} note ${n.midi} outside ${lo}..${hi}`);
  }
  for (const n of perf.notes.filter((x) => x.part === 'lead')) {
    const span = chart.chords.findLast((s) => s.beat * SPB <= n.t + 1e-9);
    assert.ok(span.chord.tones.includes(n.midi % 12), `lead ${n.midi} at ${n.t} is not in ${span.chord.symbol}`);
  }
});

test('the bridge plays louder than the first verse', async () => {
  const perf = await chartPerformance();
  const at = (label) => perf.sections.find((s) => s.label === label).t;
  const meanVel = (from, to) => {
    const vels = perf.notes.filter((n) => n.part === 'lead' && n.t >= from && n.t < to).map((n) => n.vel);
    return vels.reduce((a, b) => a + b, 0) / vels.length;
  };
  assert.ok(meanVel(at('브리지'), at('코다')) > meanVel(0, at('2절')));
});

test('the built-in accompaniment marks chord changes and section starts in seconds', async () => {
  const perf = await chartPerformance();
  assert.deepEqual(
    perf.chords.slice(0, 3).map((c) => c.label),
    ['F', 'Am', 'Cm'],
  );
  perf.chords.slice(0, 3).forEach((c, i) => close(c.t, [0, 8, 12][i] * SPB, c.label));
  perf.chords.forEach((c, i) => i && assert.notEqual(c.label, perf.chords[i - 1].label, `repeated chord marker at ${c.t}`));
  assert.deepEqual(
    perf.sections.map((s) => s.label),
    ['1절', '2절', '브리지', '코다'],
  );
  perf.sections.forEach((s, i) => close(s.t, [0, 68, 132, 180][i] * SPB, s.label));
});

test('a lead sheet gets an accompaniment from its chord symbols under its own melody', async () => {
  const perf = await perform(
    score([
      [
        measure(1, attributes(), direction([], '<sound tempo="120"/>'), harmony('C', 'major'), note('E4', 2), note('G4', 2)),
        measure(2, note('C5', 4)),
        measure(3, harmony('G', 'dominant'), note('B4', 2), harmony('C', 'none'), note('D5', 2)),
      ],
    ]),
  );
  assert.deepEqual(
    perf.notes.filter((n) => n.part === 'lead').map((n) => [n.t, n.d, n.midi]),
    [
      [0, 1, 64],
      [1, 1, 67],
      [2, 2, 72],
      [4, 1, 71],
      [5, 1, 74],
    ],
    'the lead is the melody, and no top line is added',
  );
  assert.ok(perf.notes.some((n) => n.part === 'harmony'), 'a broken chord is added');
  assert.deepEqual(
    perf.notes.filter((n) => n.part === 'bass' && [0, 2, 4].includes(n.t)).map((n) => [n.t, n.midi]),
    [
      [0, 36],
      [2, 36],
      [4, 43],
    ],
    'the C held over two measures strikes its bass again at the bar line',
  );
  assert.ok(perf.notes.every((n) => n.part === 'lead' || n.t < 5), 'nothing is added under N.C.');
  assert.deepEqual(plain(perf.chords), [
    { t: 0, label: 'C' },
    { t: 4, label: 'G7' },
    { t: 5, label: 'N.C.' },
  ]);
  assert.equal(perf.duration, 6);
  assert.equal(perf.subtitle, '불러온 악보 · 마디 3개 · 음표 5개 · 코드 기호로 만든 반주');
});

test('a score with its accompaniment written out plays only what is written', async () => {
  const perf = await perform(
    score([
      [
        measure(
          1,
          attributes({ staves: 2 }),
          harmony('C', 'major'),
          note('E5', 4, { staff: 1 }),
          backup(4),
          note('C3', 4, { voice: 2, staff: 2 }),
        ),
      ],
    ]),
  );
  assert.deepEqual(
    perf.notes.map((n) => [n.t, n.d, n.midi, n.part]),
    [
      [0, 2, 48, 'harmony'],
      [0, 2, 76, 'lead'],
    ],
  );
  assert.equal(perf.subtitle, '불러온 악보 · 마디 1개 · 음표 2개');
});

test('beats turn into seconds through every tempo change', async () => {
  const WayHarmony = await load(['harmony.js'], 'WayHarmony');
  const twoTempos = {
    title: 'Two tempos',
    subtitle: '',
    beats: 8,
    tempo: [
      { beat: 0, bpm: 60 },
      { beat: 4, bpm: 120 },
    ],
    bars: [
      { beat: 0, beats: 4, measure: '1' },
      { beat: 4, beats: 4, measure: '2' },
    ],
    notes: [
      { beat: 2, beats: 4, midi: 60, vel: 0.7, part: 'lead' },
      { beat: 6, beats: 2, midi: 62, vel: 0.7, part: 'lead' },
    ],
    chords: [],
    sections: [{ beat: 4, label: 'B' }],
  };
  const perf = plain(WayHarmony.perform(twoTempos));
  assert.deepEqual(
    perf.notes.map((n) => [n.t, n.d]),
    [
      [2, 3],
      [5, 1],
    ],
  );
  assert.equal(perf.duration, 6);
  assert.deepEqual(perf.sections, [{ t: 4, label: 'B' }]);
});
