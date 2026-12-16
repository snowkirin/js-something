/**
 * Reads a MusicXML score (score-partwise, compressed .mxl or plain XML) into a Score: the notes
 * in the order they are played with repeats and endings unfolded, the tempo marks, the chord
 * symbols and the rehearsal marks. The file never leaves the browser.
 *
 * This is where outside data enters the page, so every check and every error lives here. It uses
 * only the DOM Core calls that both the browser's DOMParser and @xmldom/xmldom (in the tests) offer.
 */
const WayScore = (() => {
  const MESSAGES = /** @type {Record<ScoreErrorReason, string>} */ ({
    'not-score': 'MusicXML 악보(.mxl, .musicxml)가 아닙니다.',
    timewise: '마디 단위(score-timewise)로 저장한 MusicXML은 지원하지 않습니다. 파트 단위(score-partwise)로 저장해 주세요.',
    zip: '압축 파일이 손상되었거나 지원하지 않는 방식으로 압축되어 있습니다.',
    empty: '연주할 음표가 없습니다.',
  });
  const DEFAULT_BPM = 120;
  const LEAD_VEL = 0.7;
  const OTHER_VEL = 0.5;
  const BASS_BELOW = 48;
  const DEFAULT_TIMES = 2;
  const MAX_TIMES = 8;
  const EPS = 1e-6;

  const STEPS = /** @type {Record<string, number | undefined>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
  /** Quarter notes in each metronome beat-unit. */
  const UNITS = /** @type {Record<string, number | undefined>} */ ({
    long: 16,
    breve: 8,
    whole: 4,
    half: 2,
    quarter: 1,
    eighth: 0.5,
    '16th': 0.25,
    '32nd': 0.125,
  });
  /** Symbol suffix and chord tones of each MusicXML harmony kind, as degrees of the major scale. */
  const KINDS = /** @type {Record<string, [suffix: string, formula: string]>} */ ({
    major: ['', '1 3 5'],
    minor: ['m', '1 b3 5'],
    augmented: ['+', '1 3 #5'],
    diminished: ['dim', '1 b3 b5'],
    dominant: ['7', '1 3 5 b7'],
    'major-seventh': ['maj7', '1 3 5 7'],
    'minor-seventh': ['m7', '1 b3 5 b7'],
    'diminished-seventh': ['dim7', '1 b3 b5 bb7'],
    'augmented-seventh': ['+7', '1 3 #5 b7'],
    'half-diminished': ['m7(♭5)', '1 b3 b5 b7'],
    'major-minor': ['m(maj7)', '1 b3 5 7'],
    'major-sixth': ['6', '1 3 5 6'],
    'minor-sixth': ['m6', '1 b3 5 6'],
    'dominant-ninth': ['9', '1 3 5 b7 9'],
    'major-ninth': ['maj9', '1 3 5 7 9'],
    'minor-ninth': ['m9', '1 b3 5 b7 9'],
    'dominant-11th': ['11', '1 3 5 b7 9 11'],
    'major-11th': ['maj11', '1 3 5 7 9 11'],
    'minor-11th': ['m11', '1 b3 5 b7 9 11'],
    'dominant-13th': ['13', '1 3 5 b7 9 11 13'],
    'major-13th': ['maj13', '1 3 5 7 9 11 13'],
    'minor-13th': ['m13', '1 b3 5 b7 9 11 13'],
    'suspended-second': ['sus2', '1 2 5'],
    'suspended-fourth': ['sus4', '1 4 5'],
    power: ['5', '1 5'],
  });
  const SCALE = [0, 2, 4, 5, 7, 9, 11];

  class ScoreError extends Error {
    /** @param {ScoreErrorReason} reason */
    constructor(reason) {
      super(MESSAGES[reason]);
      this.name = 'ScoreError';
      this.reason = reason;
    }
  }

  /** @param {number} n */
  const pc = (n) => ((n % 12) + 12) % 12;

  /** @param {Element | null} el @param {string} [name] @returns {Element[]} */
  const children = (el, name) =>
    el ? Array.from(el.childNodes).filter((n) => n.nodeType === 1 && (name === undefined || n.nodeName === name)).map((n) => /** @type {Element} */ (n)) : [];
  /** @param {Element | null} el @param {string} name */
  const child = (el, name) => children(el, name)[0] ?? null;
  /** @param {Element | null} el */
  const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  /** @param {Element | null} el @param {number} [fallback] */
  const number = (el, fallback = 0) => {
    const n = parseFloat(text(el));
    return Number.isFinite(n) ? n : fallback;
  };
  /** @param {number} alter */
  const accidental = (alter) => (alter > 0 ? '♯' : '♭').repeat(Math.abs(Math.round(alter)));

  /** @param {Uint8Array} bytes */
  function decode(bytes) {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    return new TextDecoder(encoding).decode(bytes);
  }

  /** @param {string} source @returns {Document | null} */
  function xml(source) {
    try {
      const doc = new DOMParser().parseFromString(source, 'application/xml');
      return doc.getElementsByTagName('parsererror').length ? null : doc;
    } catch {
      return null; // xmldom throws where a browser returns a document holding <parsererror>
    }
  }

  /** @param {Uint8Array<ArrayBuffer>} data */
  async function inflate(data) {
    try {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
      throw new ScoreError('zip');
    }
  }

  /**
   * Lists the files of a ZIP archive from its central directory.
   * @param {Uint8Array<ArrayBuffer>} bytes @returns {Map<string, () => Promise<Uint8Array<ArrayBuffer>>>}
   */
  function unzip(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    /** @param {number} p @param {number} size */
    const at = (p, size) => {
      if (p < 0 || p + size > bytes.length) throw new ScoreError('zip');
      return p;
    };
    /** @param {number} p */
    const u16 = (p) => view.getUint16(at(p, 2), true);
    /** @param {number} p */
    const u32 = (p) => view.getUint32(at(p, 4), true);

    let end = bytes.length - 22;
    const earliest = Math.max(0, end - 0xffff);
    while (end >= earliest && u32(end) !== 0x06054b50) end--;
    if (end < earliest) throw new ScoreError('zip');

    /** @type {Map<string, () => Promise<Uint8Array<ArrayBuffer>>>} */
    const files = new Map();
    let p = u32(end + 16);
    for (let count = u16(end + 10); count > 0; count--) {
      if (u32(p) !== 0x02014b50) throw new ScoreError('zip');
      const method = u16(p + 10);
      const size = u32(p + 20);
      const local = u32(p + 42);
      const nameLength = u16(p + 28);
      const name = new TextDecoder().decode(bytes.subarray(at(p + 46, nameLength), p + 46 + nameLength));
      files.set(name, async () => {
        if (u32(local) !== 0x04034b50) throw new ScoreError('zip');
        const start = local + 30 + u16(local + 26) + u16(local + 28);
        const data = bytes.subarray(at(start, size), start + size);
        if (method === 0) return data;
        if (method === 8) return inflate(data);
        throw new ScoreError('zip');
      });
      p += 46 + nameLength + u16(p + 30) + u16(p + 32);
    }
    return files;
  }

  /** The score file's bytes: the file itself, or the score inside a compressed .mxl. @param {Uint8Array<ArrayBuffer>} bytes */
  async function unpack(bytes) {
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return bytes; // "PK" opens every ZIP archive
    const files = unzip(bytes);
    const container = files.get('META-INF/container.xml');
    const manifest = container && xml(decode(await container()));
    const path = manifest?.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');
    const score = (path && files.get(path)) || [...files].find(([name]) => !name.startsWith('META-INF/') && /\.(musicxml|xml)$/i.test(name))?.[1];
    if (!score) throw new ScoreError('not-score');
    return score();
  }

  /** Semitones above the root of a chord degree, 9 meaning the 2 an octave up. @param {number} degree */
  const semitones = (degree) => SCALE[(degree - 1) % 7] + 12 * Math.floor((degree - 1) / 7);

  /**
   * A chord symbol, null for N.C., or undefined for a harmony this reader cannot spell (no root).
   * @param {Element} harmony @returns {Chord | null | undefined}
   */
  function chordOf(harmony) {
    const kindEl = child(harmony, 'kind');
    const kind = text(kindEl);
    if (kind === 'none') return null;
    const root = child(harmony, 'root');
    const rootStep = text(child(root, 'root-step'));
    const step = STEPS[rootStep];
    if (step === undefined) return undefined;
    const rootAlter = number(child(root, 'root-alter'));
    const rootPc = pc(step + Math.round(rootAlter));
    const [suffix, tones] = Object.hasOwn(KINDS, kind) ? KINDS[kind] : KINDS.major;

    /** @type {Map<number, number>} */
    const degrees = new Map();
    for (const token of tones.split(' ')) {
      const degree = Number(token.replace(/[b#]/g, ''));
      degrees.set(degree, semitones(degree) + (token.match(/#/g)?.length ?? 0) - (token.match(/b/g)?.length ?? 0));
    }
    /** @type {string[]} */
    const marks = [];
    for (const d of children(harmony, 'degree')) {
      const degree = Math.round(number(child(d, 'degree-value')));
      if (degree < 1) continue;
      const alter = Math.round(number(child(d, 'degree-alter')));
      const typeEl = child(d, 'degree-type');
      const type = text(typeEl);
      const base = degrees.get(degree);
      if (type === 'subtract') degrees.delete(degree);
      else if (type === 'alter' && base !== undefined) degrees.set(degree, base + alter);
      // An added degree's alteration counts from a dominant chord, whose 7th is minor.
      else degrees.set(degree, semitones(degree) - (degree % 7 === 0 ? 1 : 0) + alter);
      const prefix = typeEl?.hasAttribute('text') ? typeEl.getAttribute('text') : { add: 'add', subtract: 'no' }[type] ?? '';
      marks.push(`${prefix}${accidental(alter)}${degree}`);
    }

    const bassEl = child(harmony, 'bass');
    const bassName = text(child(bassEl, 'bass-step'));
    const bassStep = STEPS[bassName];
    const bassAlter = Math.round(number(child(bassEl, 'bass-alter')));
    const quality = kindEl?.hasAttribute('text') ? kindEl.getAttribute('text') : suffix;
    const symbol =
      `${rootStep}${accidental(rootAlter)}${quality}${marks.length ? `(${marks.join(',')})` : ''}` +
      (bassStep === undefined ? '' : `/${bassName}${accidental(bassAlter)}`);
    return {
      symbol,
      root: rootPc,
      bass: bassStep === undefined ? rootPc : pc(bassStep + bassAlter),
      tones: [...new Set([...degrees.values()].map((s) => pc(rootPc + s)))],
    };
  }

  /** @param {Element} metronome */
  function metronomeBpm(metronome) {
    const unit = UNITS[text(child(metronome, 'beat-unit'))];
    const perMinute = parseFloat(text(child(metronome, 'per-minute')).match(/\d+(\.\d+)?/)?.[0] ?? '');
    if (!unit || !(perMinute > 0)) return 0;
    const dots = children(metronome, 'beat-unit-dot').length;
    return perMinute * unit * (2 - 0.5 ** dots);
  }

  /** @param {Element | null} sound */
  const soundTempo = (sound) => {
    const bpm = parseFloat(sound?.getAttribute('tempo') ?? '');
    return bpm > 0 ? bpm : 0;
  };

  /** @param {Element} time */
  function meterOf(time) {
    const beats = children(time, 'beats').map((b) => text(b).split('+').reduce((sum, n) => sum + (parseFloat(n) || 0), 0));
    const types = children(time, 'beat-type').map((t) => number(t));
    return beats.reduce((sum, b, i) => sum + (types[i] > 0 ? (b * 4) / types[i] : 0), 0);
  }

  /**
   * @typedef {{ at: number, beats: number, midi: number, vel: number, part: Part, voice: string, tieStart: boolean, tieStop: boolean }} WrittenNote
   * @typedef {{ forward: boolean, times: number, ending: number[] | null, endingEnds: boolean }} Repeats
   * @typedef {{
   *   number: string, reach: number, meter: number, repeats: Repeats, notes: WrittenNote[],
   *   chords: { at: number, chord: Chord | null }[], tempo: { at: number, bpm: number }[], rehearsals: { at: number, label: string }[]
   * }} WrittenMeasure
   */

  /** @param {Element} measure @returns {Repeats} */
  function repeatsOf(measure) {
    /** @type {Repeats} */
    const r = { forward: false, times: 0, ending: null, endingEnds: false };
    for (const barline of children(measure, 'barline')) {
      const repeat = child(barline, 'repeat');
      if (repeat?.getAttribute('direction') === 'forward') r.forward = true;
      if (repeat?.getAttribute('direction') === 'backward') {
        r.times = Math.min(MAX_TIMES, Math.max(1, parseInt(repeat.getAttribute('times') ?? '', 10) || DEFAULT_TIMES));
      }
      for (const ending of children(barline, 'ending')) {
        const type = ending.getAttribute('type');
        if (type === 'start') r.ending = (ending.getAttribute('number') ?? '').split(',').map(Number).filter((n) => n > 0);
        else if (type === 'stop' || type === 'discontinue') r.endingEnds = true;
      }
    }
    return r;
  }

  /**
   * Reads one part's measures in written order, each with its notes and marks placed in quarter
   * notes from the start of the measure.
   * @param {Element} part @param {{ lead: boolean, marks: boolean, chords: boolean }} reads
   * @returns {WrittenMeasure[]}
   */
  function readPart(part, reads) {
    let divisions = 1;
    let transpose = 0;
    let meter = 4;
    let loudness = 1;
    return children(part, 'measure').map((measure) => {
      /** @type {WrittenMeasure} */
      const m = { number: measure.getAttribute('number') ?? '', reach: 0, meter, repeats: repeatsOf(measure), notes: [], chords: [], tempo: [], rehearsals: [] };
      let cursor = 0;
      let lastStart = 0;
      /** @param {Element} el */
      const duration = (el) => number(child(el, 'duration')) / divisions;
      /** @param {number} beats */
      const move = (beats) => {
        cursor = Math.max(0, cursor + beats);
        m.reach = Math.max(m.reach, cursor);
      };
      /** @param {number} bpm */
      const tempo = (bpm) => {
        if (reads.marks && bpm) m.tempo.push({ at: cursor, bpm });
      };
      /** @param {Element | null} sound */
      const dynamics = (sound) => {
        const value = parseFloat(sound?.getAttribute('dynamics') ?? '');
        if (value >= 0) loudness = value / 100;
      };

      for (const el of children(measure)) {
        if (el.nodeName === 'attributes') {
          divisions = number(child(el, 'divisions'), divisions) || divisions;
          const shift = child(el, 'transpose');
          if (shift) transpose = Math.round(number(child(shift, 'chromatic')) + 12 * number(child(shift, 'octave-change')));
          const time = child(el, 'time');
          if (time) meter = meterOf(time) || meter;
          m.meter = meter;
        } else if (el.nodeName === 'note') {
          if (child(el, 'grace')) continue;
          const beats = duration(el);
          const inChord = !!child(el, 'chord');
          const at = inChord ? lastStart : cursor;
          if (!inChord) {
            lastStart = cursor;
            move(beats);
          }
          m.reach = Math.max(m.reach, at + beats);
          const pitch = child(el, 'pitch');
          const step = STEPS[text(child(pitch, 'step'))];
          if (!pitch || step === undefined || child(el, 'cue') || beats <= 0) continue;
          const midi = 12 * (number(child(pitch, 'octave')) + 1) + step + Math.round(number(child(pitch, 'alter'))) + transpose;
          /** @type {Part} */
          const role = reads.lead && (text(child(el, 'staff')) || '1') === '1' ? 'lead' : midi < BASS_BELOW ? 'bass' : 'harmony';
          const ties = children(el, 'tie').map((t) => t.getAttribute('type'));
          m.notes.push({
            at,
            beats,
            midi,
            vel: Math.min(1, (role === 'lead' ? LEAD_VEL : OTHER_VEL) * loudness),
            part: role,
            voice: text(child(el, 'voice')) || '1',
            tieStart: ties.includes('start'),
            tieStop: ties.includes('stop'),
          });
        } else if (el.nodeName === 'backup') {
          move(-duration(el));
        } else if (el.nodeName === 'forward') {
          move(duration(el));
        } else if (el.nodeName === 'harmony') {
          const chord = reads.chords ? chordOf(el) : undefined;
          if (chord !== undefined) m.chords.push({ at: cursor + number(child(el, 'offset')) / divisions, chord });
        } else if (el.nodeName === 'direction') {
          const sound = child(el, 'sound');
          const types = children(el, 'direction-type');
          tempo(soundTempo(sound) || types.flatMap((t) => children(t, 'metronome')).map(metronomeBpm).find(Boolean) || 0);
          dynamics(sound);
          for (const label of types.flatMap((t) => children(t, 'rehearsal')).map(text)) {
            if (reads.marks && label) m.rehearsals.push({ at: cursor, label });
          }
        } else if (el.nodeName === 'sound') {
          tempo(soundTempo(el));
          dynamics(el);
        }
      }
      return m;
    });
  }

  /**
   * The measure indexes in the order they are played: repeats taken as many times as they say
   * (twice by default), each ending played on the passes it is numbered for. A backward repeat goes
   * back to the nearest forward repeat before it, or else to the measure after the last finished
   * repeat (the start of the piece at first).
   * @param {Repeats[]} measures @returns {number[]}
   */
  function unfold(measures) {
    /** @type {number[]} */
    const order = [];
    let from = 0;
    let pass = 1;
    for (let i = 0; i < measures.length; ) {
      const m = measures[i];
      if (m.forward && i !== from) {
        from = i;
        pass = 1;
      }
      if (m.ending && !m.ending.includes(pass)) {
        while (i < measures.length - 1 && !measures[i].endingEnds) i++;
        i++;
        continue;
      }
      order.push(i);
      if (m.times && pass < m.times) {
        pass++;
        i = from;
        continue;
      }
      if (m.times || m.endingEnds) {
        from = i + 1;
        pass = 1;
      }
      i++;
    }
    return order;
  }

  /** @param {Element} root @param {string} name @returns {Score} */
  function layout(root, name) {
    const parts = children(root, 'part');
    const chordPart = parts.find((p) => p.getElementsByTagName('harmony').length > 0);
    const written = parts.map((p, k) => readPart(p, { lead: k === 0, marks: k === 0, chords: p === chordPart }));
    const first = written[0] ?? [];
    const chordMeasures = chordPart ? written[parts.indexOf(chordPart)] : [];
    const lengths = first.map((m, i) => {
      const reach = Math.max(...written.map((ms) => ms[i]?.reach ?? 0));
      return reach > EPS ? reach : m.meter;
    });

    /** @type {Score['bars']} */
    const bars = [];
    /** @type {ScoreNote[]} */
    const notes = [];
    /** @type {TempoMark[]} */
    const marks = [];
    /** @type {Score['sections']} */
    const sections = [];
    /** @type {{ beat: number, chord: Chord | null }[]} */
    const changes = [];
    /** @type {Map<string, ScoreNote>} */
    const tied = new Map();
    let beat = 0;
    for (const i of unfold(first.map((m) => m.repeats))) {
      bars.push({ beat, beats: lengths[i], measure: first[i].number });
      for (const t of first[i].tempo) marks.push({ beat: beat + t.at, bpm: t.bpm });
      for (const r of first[i].rehearsals) sections.push({ beat: beat + r.at, label: r.label });
      for (const c of chordMeasures[i]?.chords ?? []) changes.push({ beat: beat + c.at, chord: c.chord });
      written.forEach((ms, k) => {
        for (const n of ms[i]?.notes ?? []) {
          const key = `${k} ${n.voice} ${n.midi}`;
          const start = beat + n.at;
          let note = n.tieStop ? tied.get(key) : undefined;
          if (note && Math.abs(note.beat + note.beats - start) < EPS) note.beats += n.beats;
          else notes.push((note = { beat: start, beats: n.beats, midi: n.midi, vel: n.vel, part: n.part }));
          if (n.tieStart) tied.set(key, note);
          else tied.delete(key);
        }
      });
      beat += lengths[i];
    }
    if (!notes.length) throw new ScoreError('empty');

    // The first tempo mark holds from the start, even when it is written after an opening rest.
    /** @type {TempoMark[]} */
    const tempo = [];
    for (const m of marks.sort((a, b) => a.beat - b.beat)) {
      const last = tempo[tempo.length - 1];
      if (last && m.beat - last.beat < EPS) last.bpm = m.bpm;
      else if (last?.bpm !== m.bpm) tempo.push({ ...m });
    }
    if (tempo.length) tempo[0].beat = 0;
    else tempo.push({ beat: 0, bpm: DEFAULT_BPM });

    changes.sort((a, b) => a.beat - b.beat);
    /** @type {ChordSpan[]} */
    const chords = [];
    changes.forEach(({ beat: at, chord }, k) => {
      const end = changes[k + 1]?.beat ?? beat;
      if (chord && end - at > EPS) chords.push({ beat: at, beats: end - at, chord });
    });

    const fileName = name.replace(/\.[^.]*$/, '').replace(/\s+/g, ' ').trim();
    const title = text(child(child(root, 'work'), 'work-title')) || text(child(root, 'movement-title')) || fileName;
    return {
      title,
      subtitle: `불러온 악보 · 마디 ${bars.length}개 · 음표 ${notes.length}개`,
      beats: beat,
      tempo,
      bars,
      notes: notes.sort((a, b) => a.beat - b.beat || a.midi - b.midi),
      chords,
      sections: sections.sort((a, b) => a.beat - b.beat),
    };
  }

  /** @param {ArrayBuffer} bytes @param {string} name @returns {Promise<Score>} */
  async function read(bytes, name) {
    const root = xml(decode(await unpack(new Uint8Array(bytes))))?.documentElement;
    if (root?.nodeName === 'score-timewise') throw new ScoreError('timewise');
    if (root?.nodeName !== 'score-partwise') throw new ScoreError('not-score');
    return layout(root, name);
  }

  return { read, ScoreError };
})();
