interface Chord {
  symbol: string;
  root: number;
  bass: number;
  tones: number[];
}

interface ChartMeasure {
  beats: number;
  chords: { beat: number; chord: Chord }[];
}

type FormSegment = [from: number, to: number, section?: string];

/** Beats count quarter notes throughout a Score. */
interface TempoMark {
  beat: number;
  bpm: number;
}

interface ScoreNote {
  beat: number;
  beats: number;
  midi: number;
  vel: number;
  part: Part;
}

interface ChordSpan {
  beat: number;
  beats: number;
  chord: Chord;
}

/**
 * A piece in the order it is played, repeats unfolded. The built-in chart and a loaded MusicXML
 * score both read into this shape; the chart has no notes.
 */
interface Score {
  title: string;
  subtitle: string;
  beats: number;
  /** Sorted by beat; the first mark is at beat 0. */
  tempo: TempoMark[];
  bars: { beat: number; beats: number; measure: string }[];
  notes: ScoreNote[];
  chords: ChordSpan[];
  sections: { beat: number; label: string }[];
}

type ScoreErrorReason = 'not-score' | 'timewise' | 'zip' | 'empty';

type Part = 'lead' | 'harmony' | 'bass';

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

type InstrumentId = 'synth' | 'chip' | 'piano';

interface Voice {
  release(at: number): void;
}

interface Instrument {
  id: InstrumentId;
  label: string;
  reverb: number;
  load(ctx: BaseAudioContext, onProgress?: (done: number, total: number) => void): Promise<void>;
  strike(ctx: BaseAudioContext, out: AudioNode, note: NoteEvent, at: number, dur: number): Voice;
}

/** The Web Audio nodes every voice feeds; built on the first play, inside a user gesture. */
interface AudioGraph {
  ctx: AudioContext;
  input: GainNode;
  send: GainNode;
  fade: GainNode;
  volume: GainNode;
}

type Transport =
  | { kind: 'paused'; at: number }
  | { kind: 'waiting'; at: number }
  | { kind: 'playing'; graph: AudioGraph; ctxAt: number; songAt: number; next: number }
  | { kind: 'ended' };

type TransportKind = Transport['kind'];

type Sound =
  | { kind: 'ready'; id: InstrumentId }
  | { kind: 'loading'; id: InstrumentId; from: InstrumentId; progress: number };

/**
 * Not named Performance, because a global interface of that name would merge into the DOM's
 * window.performance type.
 */
interface PerformanceData {
  title: string;
  subtitle: string;
  duration: number;
  notes: NoteEvent[];
  chords: Marker[];
  sections: Marker[];
  fadeOutFrom: number | null;
}
