// Data contracts shared by the page's classic scripts. The browser never loads this file:
// `pnpm typecheck` checks every script of the page against it.

// ---- Chord chart (chart.js) ----

type SectionLabel = '1절' | '2절' | '프리코러스' | '후렴' | '후렴 반복' | '간주' | '코다';

/** A chord symbol read into pitch classes (0 = C ... 11 = B). */
interface Chord {
  /** as written on the sheet, e.g. Bm7(♭5) or Edim7/B♭ */
  symbol: string;
  root: number;
  /** the slash note, else the root */
  bass: number;
  /** chord tones in interval order, root first */
  tones: number[];
}

/** One measure of the chart: its length and its chord changes, beats counted from 0. */
interface ChartMeasure {
  beats: number;
  chords: { beat: number; chord: Chord }[];
}

/** A run of measures in the resolved road map; a missing label continues the previous section. */
type FormSegment = [from: number, to: number, section?: SectionLabel];

/** One played measure. beat is where it starts in the song, counting every beat played before it. */
interface Bar {
  measure: number;
  beat: number;
  beats: number;
  section: SectionLabel;
}

/** One chord as played: from beat, for beats. */
interface ChordSpan {
  beat: number;
  beats: number;
  chord: Chord;
  section: SectionLabel;
}

/** The chart laid out along the form, in beats. */
interface Song {
  bpm: number;
  beats: number;
  bars: Bar[];
  spans: ChordSpan[];
  sections: { beat: number; label: SectionLabel }[];
}

// ---- Performance: what audio, visual and the seek bar read ----

type Part = 'lead' | 'harmony' | 'bass';

/** t and d in seconds at playback rate 1, vel 0..1. */
interface NoteEvent {
  t: number;
  d: number;
  midi: number;
  vel: number;
  part: Part;
}

interface Marker {
  t: number;
  label: string;
}

// ---- Instruments (instruments.js) ----

type InstrumentId = 'synth' | 'chip' | 'piano';

/** One struck note. */
interface Voice {
  /**
   * Fades the note out within a few tens of milliseconds, without a click, for pause, seek and a
   * change of instrument. at is audio-clock seconds; a voice released before it starts never sounds.
   */
  release(at: number): void;
}

interface Instrument {
  id: InstrumentId;
  /** Korean name shown in the instrument picker */
  label: string;
  /** reverb send level, 0..1 */
  reverb: number;
  /**
   * Fetches and decodes what the instrument needs; resolves at once when it needs nothing. Rejects
   * when its files cannot be fetched, and calling it again then retries.
   */
  load(ctx: BaseAudioContext, onProgress?: (done: number, total: number) => void): Promise<void>;
  /** Plays note into out from at for dur, both audio-clock seconds; the note's release follows dur. */
  strike(ctx: BaseAudioContext, out: AudioNode, note: NoteEvent, at: number, dur: number): Voice;
}

/** Why a MIDI file was refused; each has a Korean message for the UI. */
type MidiErrorReason = 'not-midi' | 'truncated' | 'smpte' | 'format' | 'empty';

/**
 * One playable piece: the built-in accompaniment or a loaded MIDI file. Not named Performance,
 * because a global interface of that name would merge into the DOM's window.performance type.
 */
interface PerformanceData {
  title: string;
  subtitle: string;
  /** seconds */
  duration: number;
  /** sorted by t */
  notes: NoteEvent[];
  /** chord symbol changes, empty for MIDI */
  chords: Marker[];
  /** section starts */
  sections: Marker[];
  /** seconds; the master gain fades to 0 from here to duration */
  fadeOutFrom: number | null;
}
