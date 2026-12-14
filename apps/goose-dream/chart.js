/**
 * Chord chart and form of 거위의 꿈 (Carnival), read from the sheet: the chord symbols of each
 * measure and the D.S. / coda road map, already resolved into the order the measures are played.
 * It holds no melody, no bass line and no lyrics.
 *
 * Classic script, like every file of this page: Chrome will not load module scripts from file://.
 * It declares one global const and touches no DOM, so the tests run it in node:vm.
 */
const GooseChart = (() => {
  const BPM = 72;
  const BEATS_PER_MEASURE = 4;
  /** Measures that are not 4/4, by number. */
  const SHORT_MEASURES = new Map([[48, 2]]);

  // `measure symbol[@beat], ...` with cells split by | or line breaks; beats count from 0.
  const CHART = `
    1 C | 2 Em/B | 3 Edim7/B♭, A@2 | 4 Dm, Dm(maj7)@2, Dm7@3 | 5 Bm7(♭5), E@2 | 6 Am, Am(maj7)@2 | 7 C/D, D@2 | 8 Gsus4
    9 C | 10 Em/B | 11 Edim7/B♭, A@2 | 12 Dm, Dm(maj7)@2, Dm7@3 | 13 Bm7(♭5), E@2 | 14 Am, Am(maj7)@2 | 15 C/D, D@2 | 16 Gsus4, G@2
    17 C, C7@2 | 18 Fmaj7 | 19 B♭ | 20 Cmaj7 | 21 E/B, E@2 | 22 Am, Am(maj7)@2, Am7@3 | 23 C/D, D@2 | 24 G
    25 C | 26 Em/B | 27 Edim/B♭, A@2 | 28 D | 29 F, Fm@2 | 30 C/E, Am@2 | 31 D, D♯4@2 | 32 F/G
    33 C(add2)/E, Am@2 | 34 Dm | 35 G | 36 C | 37 Gsus4, G@2 | 38 C | 39 Em/B | 40 Edim/B♭, A@2
    41 Dm, Dm(maj7)@2, Dm7@3 | 42 Bm7(♭5), E@2 | 43 Am, Am(maj7)@2, Am7@3 | 44 Dsus4, D@2 | 45 Gsus4, G/F@2
    46 G, F/G@2 | 47 F/G | 48 G | 49 C | 50 Em/B | 51 Edim/B♭, A@2 | 52 D | 53 F, Fm@2 | 54 C/E, Am@2
    55 D | 56 G | 57 C | 58 Em/B | 59 Edim/B♭, A@2 | 60 D
  `;

  /** Chord quality as written after the root, to semitones above the root. */
  const QUALITIES = /** @type {Record<string, number[]>} */ ({
    '': [0, 4, 7],
    m: [0, 3, 7],
    dim: [0, 3, 6],
    dim7: [0, 3, 6, 9],
    '7': [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    'm(maj7)': [0, 3, 7, 11],
    'm7(♭5)': [0, 3, 6, 10],
    sus4: [0, 5, 7],
    '(add2)': [0, 2, 4, 7],
    '♯4': [0, 6, 7],
  });

  /** @type {FormSegment[]} */
  const FORM = [
    [1, 8, '1절'],
    [9, 16, '2절'],
    [17, 24, '프리코러스'],
    [25, 32, '후렴'],
    [25, 29, '후렴 반복'],
    [33, 36],
    [37, 45, '간주'],
    [17, 24, '프리코러스'],
    [25, 32, '후렴'],
    [25, 29, '후렴 반복'],
    [33, 34],
    [46, 60, '코다'],
  ];

  const LETTERS = /** @type {Record<string, number | undefined>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
  const ACCIDENTALS = /** @type {Record<string, number | undefined>} */ ({ '♯': 1, '♭': -1 });

  /** @param {number} n */
  const pc = (n) => ((n % 12) + 12) % 12;

  /** @param {string} name a note name such as B♭; null when it is not one */
  function noteName(name) {
    const letter = LETTERS[name[0]];
    const acc = name.length === 1 ? 0 : name.length === 2 ? ACCIDENTALS[name[1]] : undefined;
    return letter === undefined || acc === undefined ? null : pc(letter + acc);
  }

  /** @param {string} symbol @returns {Chord} */
  function parseChord(symbol) {
    const unknown = () => new Error(`Unknown chord symbol: ${symbol}`);
    const [head, bassName, ...extra] = symbol.split('/');
    const letter = LETTERS[head[0]];
    if (letter === undefined || extra.length) throw unknown();
    // A quality may start with ♯ itself (D♯4 is D with a raised fourth), so the root takes the
    // accidental only when what follows it is a known quality.
    const acc = ACCIDENTALS[head[1]];
    /** @type {[number, string][]} */
    const readings = acc === undefined ? [] : [[letter + acc, head.slice(2)]];
    readings.push([letter, head.slice(1)]);
    const reading = readings.find(([, quality]) => Object.hasOwn(QUALITIES, quality));
    if (!reading) throw unknown();
    const root = pc(reading[0]);
    const bass = bassName === undefined ? root : noteName(bassName);
    if (bass === null) throw unknown();
    return { symbol, root, bass, tones: QUALITIES[reading[1]].map((i) => pc(root + i)) };
  }

  /** @param {string} text @returns {Map<number, ChartMeasure>} */
  function parseChart(text) {
    /** @type {Map<number, ChartMeasure>} */
    const measures = new Map();
    for (const cell of text.split(/[|\n]/).map((c) => c.trim()).filter(Boolean)) {
      const match = cell.match(/^(\d+) (.+)$/);
      if (!match) throw new Error(`Bad chart cell: ${cell}`);
      const n = Number(match[1]);
      const beats = SHORT_MEASURES.get(n) ?? BEATS_PER_MEASURE;
      const chords = match[2].split(',').map((item) => {
        const [symbol, at = '0'] = item.trim().split('@');
        return { beat: Number(at), chord: parseChord(symbol) };
      });
      const ordered = chords.every(({ beat }, i) => (i === 0 ? beat === 0 : beat > chords[i - 1].beat && beat < beats));
      if (!ordered || measures.has(n)) throw new Error(`Bad chart cell: ${cell}`);
      measures.set(n, { beats, chords });
    }
    return measures;
  }

  /** Lays the chart out along the form. @param {Map<number, ChartMeasure>} measures @returns {Song} */
  function layout(measures) {
    /** @type {Song} */
    const song = { bpm: BPM, beats: 0, bars: [], spans: [], sections: [] };
    const opening = FORM[0][2];
    if (!opening) throw new Error('The form must open with a section label');
    let section = opening;
    for (const [from, to, label] of FORM) {
      if (label) {
        section = label;
        song.sections.push({ beat: song.beats, label });
      }
      for (let n = from; n <= to; n++) {
        const m = measures.get(n);
        if (!m) throw new Error(`The chart has no measure ${n}`);
        song.bars.push({ measure: n, beat: song.beats, beats: m.beats, section });
        m.chords.forEach(({ beat, chord }, i) => {
          const end = i + 1 < m.chords.length ? m.chords[i + 1].beat : m.beats;
          song.spans.push({ beat: song.beats + beat, beats: end - beat, chord, section });
        });
        song.beats += m.beats;
      }
    }
    return song;
  }

  const measures = parseChart(CHART);

  return { BPM, QUALITIES, FORM, measures, parseChord, song: layout(measures) };
})();
