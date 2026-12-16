/**
 * Chord chart and form of My Way, read from the sheet: the chord symbols of each measure and the
 * repeat with its first and second endings, already unfolded into the order the measures are
 * played. It holds no melody, no accompaniment and no lyrics.
 *
 * Classic script, like every file of this page: Chrome will not load module scripts from file://.
 * It declares one global const and touches no DOM, so the tests run it in node:vm.
 */
const WayChart = (() => {
  const BPM = 110;
  const BEATS_PER_MEASURE = 4;

  // The sheet leaves measure 1 without a chord (it is rests and a pickup note), so the
  // accompaniment plays it as one measure of F.
  const CHART = `
    1 F | 2 F | 3 Am | 4 Cm | 5 D7 | 6 Gm | 7 Gm | 8 C7
    9 F | 10 F | 11 F7 | 12 B♭ | 13 B♭m | 14 F | 15 C7 | 16 B♭
    17 F | 18 F | 19 F | 20 Am | 21 B♭ | 22 B♭ | 23 Gm7 | 24 C7
    25 Am | 26 Dm | 27 Gm7 | 28 C7 | 29 B♭ | 30 F | 31 F | 32 C7
    33 B♭ | 34 F
  `;

  const QUALITIES = /** @type {Record<string, number[]>} */ ({
    '': [0, 4, 7],
    m: [0, 3, 7],
    '7': [0, 4, 7, 10],
    m7: [0, 3, 7, 10],
  });

  // Measure 17 is the first ending and 18 the second, so the second verse skips 17.
  /** @type {FormSegment[]} */
  const FORM = [
    [1, 17, '1절'],
    [2, 16, '2절'],
    [18, 18],
    [19, 30, '브리지'],
    [31, 34, '코다'],
  ];

  const LETTERS = /** @type {Record<string, number | undefined>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
  const ACCIDENTALS = /** @type {Record<string, number | undefined>} */ ({ '♯': 1, '♭': -1 });

  /** @param {number} n */
  const pc = (n) => ((n % 12) + 12) % 12;

  /** @param {string} name */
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
      const chords = match[2].split(',').map((item) => {
        const [symbol, at = '0'] = item.trim().split('@');
        return { beat: Number(at), chord: parseChord(symbol) };
      });
      const ordered = chords.every(({ beat }, i) => (i === 0 ? beat === 0 : beat > chords[i - 1].beat && beat < BEATS_PER_MEASURE));
      if (!ordered || measures.has(n)) throw new Error(`Bad chart cell: ${cell}`);
      measures.set(n, { beats: BEATS_PER_MEASURE, chords });
    }
    return measures;
  }

  /** @param {Map<number, ChartMeasure>} measures @returns {Score} */
  function layout(measures) {
    /** @type {Score} */
    const score = {
      title: 'My Way',
      subtitle: '원곡 프랭크 시나트라 · 악보의 코드 진행으로 만든 피아노 반주',
      beats: 0,
      tempo: [{ beat: 0, bpm: BPM }],
      bars: [],
      notes: [],
      chords: [],
      sections: [],
    };
    for (const [from, to, label] of FORM) {
      if (label) score.sections.push({ beat: score.beats, label });
      for (let n = from; n <= to; n++) {
        const m = measures.get(n);
        if (!m) throw new Error(`The chart has no measure ${n}`);
        score.bars.push({ beat: score.beats, beats: m.beats, measure: String(n) });
        m.chords.forEach(({ beat, chord }, i) => {
          const end = i + 1 < m.chords.length ? m.chords[i + 1].beat : m.beats;
          score.chords.push({ beat: score.beats + beat, beats: end - beat, chord });
        });
        score.beats += m.beats;
      }
    }
    return score;
  }

  return { parseChord, score: layout(parseChart(CHART)) };
})();
