import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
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

test('index.html loads every script of the page, each after the scripts it uses', async () => {
  const html = await readFile(new URL('index.html', appRoot), 'utf8');
  const loaded = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const scripts = (await readdir(appRoot)).filter((f) => f.endsWith('.js'));
  assert.deepEqual([...loaded].sort(), scripts.sort(), 'index.html loads exactly the scripts in the app folder');
  // Each script reads the globals of these at run time or when the page starts.
  const uses = {'harmony.js': ['chart.js'], 'audio.js': ['instruments.js'], 'app.js': ['chart.js', 'harmony.js', 'midi.js', 'instruments.js', 'audio.js', 'visual.js']};
  for (const [file, deps] of Object.entries(uses)) {
    for (const dep of deps) assert.ok(loaded.indexOf(dep) < loaded.indexOf(file), `${dep} loads before ${file}`);
  }
});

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

test('the accompaniment fits the song and keeps each part in its range', async () => {
  const {song} = await load(['chart.js'], 'GooseChart');
  const perf = await load(['chart.js', 'harmony.js'], 'GooseHarmony.arrange(GooseChart.song)');
  assert.equal(perf.title, '거위의 꿈');
  assert.ok(Math.abs(perf.duration - (350 * 60) / 72) < 1e-9, `duration ${perf.duration}`);
  assert.ok(Math.abs(perf.fadeOutFrom - (350 - 16) * (60 / 72)) < 1e-9, 'the fade starts with the last 4 measures played');
  assert.deepEqual(new Set(perf.notes.map((n) => n.part)), new Set(['lead', 'harmony', 'bass']));
  const range = {lead: [64, 79], harmony: [48, 72], bass: [36, 59]};
  let prev = 0;
  for (const n of perf.notes) {
    assert.ok(n.t >= prev, 'sorted by t');
    prev = n.t;
    assert.ok(n.t >= 0 && n.d > 0 && n.t + n.d <= perf.duration + 1e-9, `note at ${n.t} for ${n.d} leaves [0, duration]`);
    assert.ok(n.vel > 0 && n.vel <= 1, `velocity ${n.vel}`);
    const [lo, hi] = range[n.part];
    assert.ok(n.midi >= lo && n.midi <= hi, `${n.part} note ${n.midi} outside ${lo}..${hi}`);
  }
  // The lead plays a tone of the chord sounding when it starts.
  const spb = 60 / 72;
  for (const n of perf.notes.filter((x) => x.part === 'lead')) {
    const span = song.spans.findLast((s) => s.beat * spb <= n.t + 1e-9);
    assert.ok(span.chord.tones.includes(n.midi % 12), `lead ${n.midi} at ${n.t} is not in ${span.chord.symbol}`);
  }
});

test('the chorus plays louder than the first verse', async () => {
  const perf = await load(['chart.js', 'harmony.js'], 'GooseHarmony.arrange(GooseChart.song)');
  const at = (label) => perf.sections.find((s) => s.label === label).t;
  const meanVel = (from, to) => {
    const vels = perf.notes.filter((n) => n.part === 'lead' && n.t >= from && n.t < to).map((n) => n.vel);
    return vels.reduce((a, b) => a + b, 0) / vels.length;
  };
  assert.ok(meanVel(at('후렴'), at('후렴 반복')) > meanVel(0, at('2절')));
});

test('the accompaniment marks chord changes and section starts in seconds', async () => {
  const perf = await load(['chart.js', 'harmony.js'], 'GooseHarmony.arrange(GooseChart.song)');
  assert.deepEqual(plain(perf.chords.slice(0, 3)), [{t: 0, label: 'C'}, {t: 4 * (60 / 72), label: 'Em/B'}, {t: 8 * (60 / 72), label: 'Edim7/B♭'}]);
  perf.chords.forEach((c, i) => i && assert.notEqual(c.label, perf.chords[i - 1].label, `repeated chord marker at ${c.t}`));
  assert.deepEqual(plain(perf.sections.find((s) => s.label === '후렴')), {t: 80, label: '후렴'});
});

const vlq = (n) => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
};
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => [...Buffer.from(s, 'utf8')];
const chunk = (tag, data) => [...ascii(tag), ...u32(data.length), ...data];
/** A Standard MIDI File from a header (format, division) and raw track bytes. */
const smf = (format, division, tracks) =>
  new Uint8Array([...chunk('MThd', [0, format, 0, tracks.length, division >> 8, division & 255]), ...tracks.flatMap((t) => chunk('MTrk', t))]).buffer;

// PPQ 480. Conductor: 120 BPM, then 60 BPM from tick 960 (1 s), with a marker there.
const conductor = [
  0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, // tempo 500000 µs per quarter
  0x00, 0xff, 0x03, 0x04, ...ascii('Test'), // track name, ignored
  ...vlq(960), 0xff, 0x51, 0x03, 0x0f, 0x42, 0x40, // tempo 1000000 µs per quarter
  0x00, 0xff, 0x06, ascii('후렴').length, ...ascii('후렴'), // marker
  0x00, 0xff, 0x2f, 0x00,
];
const piano = [
  0x00, 0xf0, 0x05, 0x7e, 0x7f, 0x09, 0x01, 0xf7, // sysex (GM reset), skipped
  0x00, 0x90, 0x3c, 0x64, // C4 on
  0x00, 0x40, 0x50, // running status: E4 on
  0x00, 0x30, 0x46, // C3 on
  0x00, 0x24, 0x5a, // C2 on
  ...vlq(480), 0x80, 0x40, 0x40, // tick 480: E4 note-off
  0x00, 0x90, 0x3c, 0x00, // C4 note-on with velocity 0, a note-off
  0x00, 0x43, 0x64, // running status: G4 on
  0x00, 0x99, 0x26, 0x64, // drum on channel 10, ignored
  0x00, 0x89, 0x26, 0x00,
  ...vlq(480), 0x90, 0x43, 0x50, // tick 960: G4 on again while the first G4 sounds
  ...vlq(480), 0x43, 0x00, // tick 1440: ends the first G4
  ...vlq(480), 0x43, 0x00, // tick 1920: ends the second G4
  0x00, 0x30, 0x00, 0x00, 0x24, 0x00, // C3 and C2 off
  0x00, 0xff, 0x2f, 0x00,
];

test('a format 1 MIDI file reads into seconds and parts', async () => {
  const GooseMidi = await load(['midi.js'], 'GooseMidi');
  const perf = GooseMidi.parse(smf(1, 480, [conductor, piano]), 'test.mid');
  const notes = perf.notes.map((n) => [n.t, n.d, n.midi, Math.round(n.vel * 127), n.part]);
  assert.deepEqual(plain(notes), [
    [0, 3, 36, 90, 'bass'],
    [0, 3, 48, 70, 'harmony'],
    [0, 0.5, 60, 100, 'harmony'],
    [0, 0.5, 64, 80, 'lead'],
    [0.5, 1.5, 67, 100, 'lead'],
    [1, 2, 67, 80, 'lead'],
  ]);
  assert.equal(perf.duration, 3);
  assert.deepEqual(plain(perf.sections), [{t: 1, label: '후렴'}]);
  assert.deepEqual(plain(perf.chords), []);
  assert.equal(perf.title, 'test.mid');
  assert.equal(perf.fadeOutFrom, null);
});

test('MIDI files the reader cannot play are refused with a reason', async () => {
  const {parse, MidiError} = await load(['midi.js'], 'GooseMidi');
  const refused = (reason) => (e) => e instanceof MidiError && e.reason === reason;
  assert.throws(() => parse(smf(1, 0xe728, [conductor, piano]), 'smpte.mid'), refused('smpte'));
  assert.throws(() => parse(new TextEncoder().encode('not a midi file at all').buffer, 'a.txt'), refused('not-midi'));
  const cut = smf(0, 480, [piano]).slice(0, 30);
  assert.throws(() => parse(cut, 'cut.mid'), refused('truncated'));
  assert.throws(() => parse(smf(1, 480, [conductor]), 'tempo-only.mid'), refused('empty'));
});

test('the player offers three instruments, in the order keys 1, 2 and 3 choose them', async () => {
  const {list, byId} = await load(['instruments.js'], 'GooseInstruments');
  assert.deepEqual(plain(list.map((i) => [i.id, i.label])), [['synth', 'MIDI 신스'], ['chip', '8비트'], ['piano', '실제 피아노']]);
  for (const instrument of list) {
    assert.equal(byId[instrument.id], instrument);
    assert.ok(instrument.reverb >= 0 && instrument.reverb <= 1, `${instrument.id} reverb ${instrument.reverb}`);
  }
});

test('every piano key from A0 to C8 plays the nearest Salamander sample, tuned to its pitch', async () => {
  const {sampleFor} = await load(['instruments.js'], 'GooseInstruments');
  // Sampled every minor third from A0 to C8, spelled the way the files are named.
  const names = ['A0', ...[1, 2, 3, 4, 5, 6, 7].flatMap((o) => [`C${o}`, `Ds${o}`, `Fs${o}`, `A${o}`]), 'C8'];
  const step = {C: 0, Ds: 3, Fs: 6, A: 9};
  const midiOf = (name) => step[name.slice(0, -1)] + 12 * (Number(name.at(-1)) + 1);
  const urls = new Set();
  for (let midi = 21; midi <= 108; midi++) {
    const {url, rate} = sampleFor(midi);
    const name = url.match(/^https:\/\/tonejs\.github\.io\/audio\/salamander\/([A-Za-z]+\d)\.mp3$/)?.[1];
    assert.ok(names.includes(name), `MIDI ${midi} plays ${url}`);
    const shift = 12 * Math.log2(rate);
    assert.ok(Math.abs(midiOf(name) + shift - midi) < 1e-9, `MIDI ${midi} plays ${name} shifted ${shift} semitones`);
    assert.ok(Math.abs(shift) <= 1 + 1e-9, `MIDI ${midi} is ${shift} semitones from ${name}`);
    urls.add(url);
  }
  assert.equal(urls.size, 30, 'all 30 samples are used');
});

test('the 8-bit lead and harmony channels are 25% and 12.5% pulse waves', async () => {
  const {pulse} = await load(['instruments.js'], 'GooseInstruments');
  for (const duty of [0.25, 0.125]) {
    const {real, imag} = pulse(duty, 64);
    // One period summed from the series: the share of it above zero is the duty cycle.
    const steps = 4096;
    let high = 0;
    for (let i = 0; i < steps; i++) {
      const theta = (2 * Math.PI * (i + 0.5)) / steps;
      let x = 0;
      for (let n = 1; n < real.length; n++) x += real[n] * Math.cos(n * theta) + imag[n] * Math.sin(n * theta);
      if (x > 0) high++;
    }
    assert.ok(Math.abs(high / steps - duty) < 0.01, `duty ${duty}: high for ${high / steps} of the period`);
  }
});
