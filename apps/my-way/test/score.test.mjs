import assert from 'node:assert/strict';
import test from 'node:test';
import {
  arrayBuffer,
  attributes,
  backup,
  bytes,
  container,
  direction,
  endingEnd,
  endingStart,
  forward,
  harmony,
  load,
  measure,
  note,
  plain,
  repeatBackward,
  repeatForward,
  rest,
  score,
  zip,
} from './support.mjs';

async function read(source, name = 'test.musicxml') {
  const WayScore = await load(['score.js'], 'WayScore');
  return plain(await WayScore.read(typeof source === 'string' ? bytes(source) : source, name));
}

/** Rejects with a ScoreError carrying reason, the field the page branches on. */
async function refuses(source, reason) {
  const { read: readScore, ScoreError } = await load(['score.js'], 'WayScore');
  await assert.rejects(readScore(typeof source === 'string' ? bytes(source) : source, 'bad.musicxml'), (e) => e instanceof ScoreError && e.reason === reason);
}

const tuples = (s) => s.notes.map((n) => [n.beat, n.beats, n.midi, n.part]);
const order = (s) => s.bars.map((b) => b.measure);
/** One measure per letter: a whole note each, so the played order shows in the measure numbers. */
const tune = (...measures) => score([measures.map(([n, ...marks]) => measure(n, n === '1' ? attributes() : '', ...marks, note('C4', 4)))]);

test('notes land on quarter-note beats through chords, rests, backup and forward, and take their part from staff and pitch', async () => {
  const piano = [
    measure(
      1,
      attributes({ divisions: 2, staves: 2 }),
      note('C5', 4, { staff: 1 }),
      note('E5', 4, { chord: true, staff: 1 }),
      rest(4, { staff: 1 }),
      backup(8),
      forward(2),
      note('C3', 2, { voice: 2, staff: 2 }),
      note('G2', 4, { voice: 2, staff: 2 }),
    ),
  ];
  const strings = [measure(1, attributes({ divisions: 1 }), note('C4', 2), note('E2', 2))];
  const s = await read(score([piano, strings]));
  assert.deepEqual(tuples(s), [
    [0, 2, 60, 'harmony'],
    [0, 2, 72, 'lead'],
    [0, 2, 76, 'lead'],
    [1, 1, 48, 'harmony'],
    [2, 2, 40, 'bass'],
    [2, 2, 43, 'bass'],
  ]);
  assert.equal(s.beats, 4);
});

test('tied notes of the same pitch and voice join into one note', async () => {
  const s = await read(
    score([
      [
        measure(1, attributes(), note('C4', 2), note('G4', 2, { tie: 'start' }), backup(4), note('G4', 4, { voice: 2 })),
        measure(2, note('G4', 1, { tie: ['stop', 'start'] }), note('G4', 1, { tie: 'stop' }), note('E4', 2), backup(4), note('G4', 4, { voice: 2, tie: 'stop' })),
      ],
    ]),
  );
  assert.deepEqual(
    s.notes.map((n) => [n.beat, n.beats, n.midi]),
    [
      [0, 2, 60],
      [0, 4, 67],
      [2, 4, 67],
      [4, 4, 67],
      [6, 2, 64],
    ],
  );
});

test('grace, cue and unpitched notes make no sound, and cue and unpitched notes still take their time', async () => {
  const s = await read(
    score([
      [
        measure(
          1,
          attributes(),
          note('D4', 0, { grace: true }),
          note('C4', 1),
          note('E4', 1, { cue: true }),
          '<note><unpitched><display-step>E</display-step><display-octave>4</display-octave></unpitched><duration>1</duration></note>',
          note('G4', 1),
        ),
      ],
    ]),
  );
  assert.deepEqual(tuples(s), [
    [0, 1, 60, 'lead'],
    [3, 1, 67, 'lead'],
  ]);
});

test('a pickup measure lasts as long as its notes, an empty measure as long as its time signature, and divisions may change', async () => {
  const s = await read(
    score([
      [
        measure(0, attributes({ beats: 3 }), note('C4', 1)),
        measure(1, note('E4', 3)),
        measure(2),
        measure(3, attributes({ divisions: 2, beats: 6, beatType: 8 }), note('G4', 6)),
        measure(4),
      ],
    ]),
  );
  assert.deepEqual(plain(s.bars), [
    { beat: 0, beats: 1, measure: '0' },
    { beat: 1, beats: 3, measure: '1' },
    { beat: 4, beats: 3, measure: '2' },
    { beat: 7, beats: 3, measure: '3' },
    { beat: 10, beats: 3, measure: '4' },
  ]);
  assert.equal(s.beats, 13);
  assert.deepEqual(tuples(s), [
    [0, 1, 60, 'lead'],
    [1, 3, 64, 'lead'],
    [7, 3, 67, 'lead'],
  ]);
});

test('a transposing part sounds at concert pitch', async () => {
  const clarinet = [measure(1, attributes({ extra: '<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>' }), note('D5', 4))];
  const guitar = [measure(1, attributes({ extra: '<transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>' }), note('E4', 4))];
  const s = await read(score([clarinet, guitar]));
  assert.deepEqual(
    s.notes.map((n) => n.midi),
    [52, 72],
  );
});

test('velocity is 0.7 for the lead and 0.5 for the rest, scaled by sound dynamics in that part from then on', async () => {
  const melody = [
    measure(1, attributes(), note('C5', 2), direction(['<dynamics><p/></dynamics>'], '<sound dynamics="50"/>'), note('D5', 2)),
    measure(2, direction(['<dynamics><fff/></dynamics>'], '<sound dynamics="200"/>'), note('E5', 4)),
  ];
  const strings = [measure(1, attributes(), note('C4', 4)), measure(2, note('C4', 4))];
  const s = await read(score([melody, strings]));
  assert.deepEqual(
    s.notes.map((n) => [n.beat, n.midi, n.vel]),
    [
      [0, 60, 0.5],
      [0, 72, 0.7],
      [2, 74, 0.35],
      [4, 60, 0.5],
      [4, 76, 1],
    ],
  );
});

test('repeats unfold in the order they are played', async () => {
  const cases = [
    ['|: A B :| C', [['1', repeatForward], ['2', repeatBackward()], ['3']], ['1', '2', '1', '2', '3']],
    [
      '|: A [1. B :| [2. C',
      [['1', repeatForward], ['2', endingStart(1), endingEnd(1, 'stop', '<repeat direction="backward"/>')], ['3', endingStart(2), endingEnd(2, 'discontinue')], ['4']],
      ['1', '2', '1', '3', '4'],
    ],
    ['|: A :| three times, B', [['1', repeatForward, repeatBackward(3)], ['2']], ['1', '1', '1', '2']],
    ['|: A |: B C :| D goes back to the nearer forward repeat', [['1', repeatForward], ['2', repeatForward], ['3', repeatBackward()], ['4']], ['1', '2', '3', '2', '3', '4']],
    ['A B :| C with no forward repeat goes back to the start', [['1'], ['2', repeatBackward()], ['3']], ['1', '2', '1', '2', '3']],
    ['A :| B C :| D goes back to the measure after the last repeat', [['1', repeatBackward()], ['2'], ['3', repeatBackward()], ['4']], ['1', '1', '2', '3', '2', '3', '4']],
  ];
  for (const [name, measures, expected] of cases) {
    const s = await read(tune(...measures));
    assert.deepEqual(order(s), expected, name);
    assert.deepEqual(
      s.notes.map((n) => n.beat),
      expected.map((_, i) => 4 * i),
      `${name}: each pass plays its notes`,
    );
  }
});

test('tempo marks come from sound tempo, or else the metronome, on every pass', async () => {
  const s = await read(
    score([
      [
        measure(1, attributes(), direction(['<words>Moderato</words>'], '<sound tempo="90"/>'), note('C4', 4)),
        measure(2, note('C4', 2), direction(['<metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome>'], '<sound tempo="120"/>'), note('C4', 2)),
        measure(3, direction(['<metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>40</per-minute></metronome>']), note('C4', 4)),
        measure(4, direction(['<metronome><beat-unit>half</beat-unit><per-minute>100</per-minute></metronome>']), note('C4', 4)),
        measure(5, direction(['<metronome><beat-unit>quarter</beat-unit><per-minute>200</per-minute></metronome>'], '<sound tempo="100"/>'), note('C4', 4)),
      ],
    ]),
  );
  assert.deepEqual(plain(s.tempo), [
    { beat: 0, bpm: 90 },
    { beat: 6, bpm: 120 },
    { beat: 8, bpm: 60 },
    { beat: 12, bpm: 200 },
    { beat: 16, bpm: 100 },
  ]);

  const repeated = await read(tune(['1', repeatForward, '<sound tempo="100"/>'], ['2', '<sound tempo="80"/>', repeatBackward()]));
  assert.deepEqual(plain(repeated.tempo), [
    { beat: 0, bpm: 100 },
    { beat: 4, bpm: 80 },
    { beat: 8, bpm: 100 },
    { beat: 12, bpm: 80 },
  ]);

  assert.deepEqual(plain((await read(tune(['1']))).tempo), [{ beat: 0, bpm: 120 }], 'no mark means 120');
  const late = await read(score([[measure(1, attributes(), rest(2), direction([], '<sound tempo="110"/>'), note('C4', 2))]]));
  assert.deepEqual(plain(late.tempo), [{ beat: 0, bpm: 110 }], 'the first mark holds from the start');
});

test('chord symbols read their kind, bass, degrees and offset, and N.C. ends the chord before it', async () => {
  const s = await read(
    score([
      [
        measure(1, attributes(), harmony('C', 'major'), note('C4', 4)),
        measure(2, harmony('Bb', 'minor'), harmony('G', 'minor-seventh', { text: 'm7', offset: 2 }), note('C4', 4)),
        measure(3, harmony('C', 'dominant', { bass: 'E' }), note('C4', 2), harmony('C', 'none'), note('C4', 2)),
        measure(
          4,
          harmony('A', 'dominant', { text: '7', degrees: [[5, -1, 'alter'], [3, 0, 'subtract']] }),
          note('C4', 2),
          harmony('C', 'major', { degrees: [[9, 0, 'add']] }),
          note('C4', 2),
        ),
        measure(5, harmony('C', 'major', { degrees: [[7, 0, 'add']] }), note('C4', 2), harmony('D', 'pedal'), note('C4', 2)),
      ],
    ]),
  );
  const sorted = (tones) => [...tones].sort((a, b) => a - b);
  assert.deepEqual(
    s.chords.map((c) => [c.beat, c.beats, c.chord.symbol, c.chord.root, c.chord.bass, sorted(c.chord.tones)]),
    [
      [0, 4, 'C', 0, 0, [0, 4, 7]],
      [4, 2, 'B♭m', 10, 10, [1, 5, 10]],
      [6, 2, 'Gm7', 7, 7, [2, 5, 7, 10]],
      [8, 2, 'C7/E', 0, 4, [0, 4, 7, 10]],
      [12, 2, 'A7(♭5,no3)', 9, 9, [3, 7, 9]],
      [14, 2, 'C(add9)', 0, 0, [0, 2, 4, 7]],
      [16, 2, 'C(add7)', 0, 0, [0, 4, 7, 10]],
      [18, 2, 'D', 2, 2, [2, 6, 9]],
    ],
  );
});

test('rehearsal marks become sections', async () => {
  const s = await read(tune(['1', direction(['<rehearsal>A</rehearsal>'])], ['2'], ['3', direction(['<rehearsal>B</rehearsal>'])]));
  assert.deepEqual(plain(s.sections), [
    { beat: 0, label: 'A' },
    { beat: 8, label: 'B' },
  ]);
  assert.deepEqual(plain((await read(tune(['1']))).sections), []);
});

test('the title is the work title, else the movement title, else the file name', async () => {
  const body = [measure(1, attributes(), note('C4', 4))];
  const work = '<work><work-title>My   Song\n  Title</work-title></work>';
  const movement = '<movement-title>Movement</movement-title>';
  assert.equal((await read(score([body], work + movement))).title, 'My Song Title');
  assert.equal((await read(score([body], movement))).title, 'Movement');
  const untitled = await read(score([body]), 'my  tune.musicxml');
  assert.equal(untitled.title, 'my tune');
  assert.equal(untitled.subtitle, '불러온 악보 · 마디 1개 · 음표 1개');
});

const small = score([[measure(1, attributes(), note('C4', 2), note('E4', 2))]], '<work><work-title>Zipped</work-title></work>');

test('a compressed .mxl reads the score its container points to, deflated or stored', async () => {
  const deflated = zip([
    { name: 'mimetype', data: 'application/vnd.recordare.musicxml', method: 0 },
    { name: 'decoy.xml', data: score([[measure(1, note('B4', 4))]]), method: 8 },
    { name: 'META-INF/container.xml', data: container('scores/song.musicxml'), method: 8 },
    { name: 'scores/song.musicxml', data: small, method: 8 },
  ]);
  const s = await read(arrayBuffer(deflated), 'song.mxl');
  assert.equal(s.title, 'Zipped');
  assert.deepEqual(tuples(s), [
    [0, 2, 60, 'lead'],
    [2, 2, 64, 'lead'],
  ]);

  const stored = zip([
    { name: 'META-INF/other.xml', data: '<x/>', method: 0 },
    { name: 'song.xml', data: small, method: 0 },
  ]);
  assert.equal((await read(arrayBuffer(stored), 'song.mxl')).title, 'Zipped', 'without a container, the first score file outside META-INF');
});

test('a plain score file is read by its content, whatever its extension', async () => {
  assert.equal((await read(bytes(small), 'song.mxl')).title, 'Zipped');
});

test('a UTF-16 file with a byte order mark is decoded', async () => {
  const text = small.replace('encoding="UTF-8"', 'encoding="UTF-16"').replace('Zipped', '마이 웨이');
  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
  const be = Buffer.from(le).swap16();
  assert.equal((await read(arrayBuffer(le))).title, '마이 웨이');
  assert.equal((await read(arrayBuffer(be))).title, '마이 웨이');
});

test('files the reader cannot play are refused with a reason', async () => {
  await refuses('just some text', 'not-score');
  await refuses('<score-partwise><part id="P1">', 'not-score');
  await refuses('<?xml version="1.0"?><html><body/></html>', 'not-score');
  await refuses('<?xml version="1.0"?><score-timewise version="4.0"><measure number="1"><part id="P1"/></measure></score-timewise>', 'timewise');
  await refuses(score([[measure(1, attributes(), rest(4))]]), 'empty');
  await refuses(arrayBuffer(Buffer.from('PK\u0003\u0004 not really a zip archive')), 'zip');
  const unsupported = zip([{ name: 'song.xml', data: small, method: 0 }]);
  unsupported.writeUInt16LE(12, unsupported.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 10); // bzip2
  await refuses(arrayBuffer(unsupported), 'zip');
  const corrupt = zip([{ name: 'song.xml', data: small, method: 8 }]);
  corrupt.fill(0xff, 30 + 'song.xml'.length, 30 + 'song.xml'.length + 8);
  await refuses(arrayBuffer(corrupt), 'zip');
});
