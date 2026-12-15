/**
 * The three sounds the player can use, as a registry: a synthesized piano like a General MIDI
 * module, an 8-bit chiptune voice, and a sampled grand piano. Each instrument strikes one
 * NoteEvent into an AudioNode and returns a Voice the player can release early. Nothing here knows
 * about the transport; audio.js picks the instrument and schedules the notes.
 */
const GooseInstruments = (() => {
  const MIN_NOTE = 0.08; // seconds; shorter notes still get their attack and release
  const CUT = 0.012; // time constant of Voice.release: silent in about 60 ms
  const SAMPLE_URL = 'https://tonejs.github.io/audio/salamander/';
  /** Salamander Grand Piano is sampled every minor third, A0 (MIDI 21) to C8 (MIDI 108). */
  const SAMPLED = Array.from({ length: 30 }, (_, k) => 21 + 3 * k);
  /** File-name spelling of the pitch classes the samples sit on. */
  const SAMPLE_NOTE = /** @type {Record<number, string>} */ ({ 0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A' });

  /** @param {number} midi */
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  /**
   * Gain automation: a linear attack to peak, an exponential decay toward sustain (a fraction of
   * peak), and from end an exponential release toward 0. decay and release are time constants.
   * Returns when the release has fallen below -60 dB.
   * @param {AudioParam} param @param {number} at @param {number} end
   * @param {{ peak: number, attack: number, decay: number, sustain: number, release: number }} e
   */
  function envelope(param, at, end, { peak, attack, decay, sustain, release }) {
    const top = at + attack;
    const floor = peak * sustain;
    param.setValueAtTime(0, at);
    param.linearRampToValueAtTime(peak, top);
    param.setTargetAtTime(floor, top, decay);
    param.setValueAtTime(floor + (peak - floor) * Math.exp(-(end - top) / decay), end);
    param.setTargetAtTime(0, end, release);
    return end + release * 7;
  }

  /**
   * The last stage of every voice: a gain that release() fades out before it stops the voice's
   * sources, all scheduled from at. It disconnects itself when the first source ends.
   * @param {BaseAudioContext} ctx @param {AudioNode} out @param {number} at
   * @param {AudioScheduledSourceNode[]} sources
   * @returns {{ input: GainNode, voice: Voice }}
   */
  function voice(ctx, out, at, sources) {
    const cut = new GainNode(ctx);
    cut.connect(out);
    sources[0].onended = () => cut.disconnect();
    return {
      input: cut,
      voice: {
        release(when) {
          const t = Math.max(when, ctx.currentTime);
          if (t <= at) {
            // Not started yet: it never sounds.
            for (const s of sources) s.stop(t);
            cut.disconnect();
            return;
          }
          cut.gain.setTargetAtTime(0, t, CUT);
          for (const s of sources) s.stop(t + CUT * 7);
        },
      },
    };
  }

  // ---- MIDI 신스: a soft synthesized piano ----

  /** Sine partials; the upper ones die away faster. */
  const PARTIALS = [
    { ratio: 1, level: 1 },
    { ratio: 2, level: 0.35 },
    { ratio: 3, level: 0.12 },
  ];

  /** @type {Instrument} */
  const synth = {
    id: 'synth',
    label: 'MIDI 신스',
    reverb: 0.25,
    load: () => Promise.resolve(),
    strike(ctx, out, note, at, dur) {
      const f = hz(note.midi);
      const tau = 1.8 * 2 ** (-(note.midi - 60) / 24); // low strings ring longer
      const end = at + Math.max(dur, MIN_NOTE);
      const env = new GainNode(ctx, { gain: 0 });
      const stopAt = envelope(env.gain, at, end, { peak: 0.11 * note.vel, attack: 0.006, decay: tau, sustain: 0, release: 0.07 });
      const filter = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.7 });
      filter.frequency.setValueAtTime(Math.min(f * (4 + 8 * note.vel), 18000), at);
      filter.frequency.setTargetAtTime(Math.min(f * 2, 18000), at, 0.3);
      const oscs = PARTIALS.map(({ ratio, level }, k) => {
        // Piano strings run slightly sharp in their upper partials.
        const osc = new OscillatorNode(ctx, { frequency: f * ratio * (1 + 0.0003 * ratio * ratio) });
        const partial = new GainNode(ctx, { gain: level });
        if (k) partial.gain.setTargetAtTime(0, at, tau / (ratio + 1));
        osc.connect(partial).connect(filter);
        osc.start(at);
        osc.stop(stopAt);
        return osc;
      });
      const v = voice(ctx, out, at, oscs);
      filter.connect(env).connect(v.input);
      return v.voice;
    },
  };

  // ---- 8비트: pulse and triangle channels of a game console ----

  /**
   * Fourier series of a pulse wave that is high for duty of each period: cosine terms in real,
   * sine terms in imag, harmonic n at index n.
   * @param {number} duty 0..1 @param {number} harmonics
   */
  function pulse(duty, harmonics) {
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    for (let n = 1; n <= harmonics; n++) {
      const phi = 2 * Math.PI * n * duty;
      real[n] = (2 * Math.sin(phi)) / (Math.PI * n);
      imag[n] = (2 * (1 - Math.cos(phi))) / (Math.PI * n);
    }
    return { real, imag };
  }

  /** Duty cycle of each part's channel; the bass plays the triangle channel. */
  const DUTY = /** @type {Record<Part, number | null>} */ ({ lead: 0.25, harmony: 0.125, bass: null });
  const CHIP_LEVEL = /** @type {Record<Part, number>} */ ({ lead: 0.15, harmony: 0.065, bass: 0.36 });
  /** PeriodicWaves belong to the context that made them. @type {WeakMap<BaseAudioContext, Map<number, PeriodicWave>>} */
  const waves = new WeakMap();

  /** @param {BaseAudioContext} ctx @param {number} duty */
  function pulseWave(ctx, duty) {
    let byDuty = waves.get(ctx);
    if (!byDuty) waves.set(ctx, (byDuty = new Map()));
    let wave = byDuty.get(duty);
    if (!wave) {
      const { real, imag } = pulse(duty, 64);
      byDuty.set(duty, (wave = ctx.createPeriodicWave(real, imag)));
    }
    return wave;
  }

  /** @type {Instrument} */
  const chip = {
    id: 'chip',
    label: '8비트',
    reverb: 0.06,
    load: () => Promise.resolve(),
    strike(ctx, out, note, at, dur) {
      const duty = DUTY[note.part];
      const osc = new OscillatorNode(ctx, { frequency: hz(note.midi) });
      if (duty === null) osc.type = 'triangle';
      else osc.setPeriodicWave(pulseWave(ctx, duty));
      const end = at + Math.max(dur, MIN_NOTE);
      const env = new GainNode(ctx, { gain: 0 });
      const peak = CHIP_LEVEL[note.part] * (0.4 + 0.6 * note.vel);
      const stopAt = envelope(env.gain, at, end, { peak, attack: 0.002, decay: 0.06, sustain: 0.6, release: 0.005 });
      osc.connect(env);
      osc.start(at);
      osc.stop(stopAt);
      /** @type {AudioScheduledSourceNode[]} */
      const sources = [osc];
      if (note.part === 'lead' && dur > 0.4) {
        // Delayed vibrato: none for the first quarter second, then up to ±20 cents at 5.5 Hz.
        const lfo = new OscillatorNode(ctx, { frequency: 5.5 });
        const depth = new GainNode(ctx, { gain: 0 });
        depth.gain.setValueAtTime(0, at + 0.25);
        depth.gain.linearRampToValueAtTime(20, at + 0.55);
        lfo.connect(depth).connect(osc.detune);
        lfo.start(at);
        lfo.stop(stopAt);
        sources.push(lfo);
      }
      const v = voice(ctx, out, at, sources);
      env.connect(v.input);
      return v.voice;
    },
  };

  // ---- 실제 피아노: Salamander Grand Piano samples ----

  /**
   * The sample that plays midi and the playback rate that tunes it: the nearest sampled key, so
   * no sample is shifted more than a semitone.
   * @param {number} midi
   */
  function sampleFor(midi) {
    const key = SAMPLED[Math.min(SAMPLED.length - 1, Math.max(0, Math.round((midi - SAMPLED[0]) / 3)))];
    return { key, url: `${SAMPLE_URL}${SAMPLE_NOTE[key % 12]}${Math.floor(key / 12) - 1}.mp3`, rate: 2 ** ((midi - key) / 12) };
  }

  /** Decoded samples by sampled key, once loaded. @type {Map<number, AudioBuffer> | null} */
  let buffers = null;
  /** The fetch in flight, shared by every load() until it settles. @type {{ done: Promise<void>, listeners: Set<(done: number, total: number) => void> } | null} */
  let attempt = null;

  /** @param {BaseAudioContext} ctx @param {(done: number, total: number) => void} progress */
  async function fetchSamples(ctx, progress) {
    let done = 0;
    const entries = await Promise.all(
      SAMPLED.map(async (key) => {
        const { url } = sampleFor(key);
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${response.status} ${url}`);
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        progress(++done, SAMPLED.length);
        return /** @type {const} */ ([key, buffer]);
      }),
    );
    return new Map(entries);
  }

  /** @type {Instrument} */
  const piano = {
    id: 'piano',
    label: '실제 피아노',
    reverb: 0.2,
    // AudioBuffers may be shared between contexts, so one decode serves every context the page
    // makes, including the OfflineAudioContext that decodes them before the first play.
    load(ctx, onProgress) {
      if (buffers) return Promise.resolve();
      if (!attempt) {
        /** @type {Set<(done: number, total: number) => void>} */
        const listeners = new Set();
        const done = fetchSamples(ctx, (n, total) => listeners.forEach((l) => l(n, total))).then(
          (map) => {
            buffers = map;
          },
          (err) => {
            attempt = null; // the next load() fetches again
            throw err;
          },
        );
        attempt = { done, listeners };
      }
      if (onProgress) attempt.listeners.add(onProgress);
      return attempt.done;
    },
    strike(ctx, out, note, at, dur) {
      const { key, rate } = sampleFor(note.midi);
      const buffer = buffers?.get(key);
      if (!buffer) throw new Error('Piano samples are not loaded');
      const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
      // Softer notes sound darker, as a real hammer does.
      const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900 + 15000 * note.vel ** 2, Q: 0.5 });
      const env = new GainNode(ctx, { gain: 0 });
      const end = at + Math.max(dur, MIN_NOTE);
      // The sample decays by itself; the envelope only lets the dampers fall at the note's end.
      const peak = 1.3 * note.vel ** 1.3;
      const stopAt = envelope(env.gain, at, end, { peak, attack: 0.003, decay: 1, sustain: 1, release: 0.075 });
      src.start(at);
      src.stop(stopAt);
      const v = voice(ctx, out, at, [src]);
      src.connect(filter).connect(env).connect(v.input);
      return v.voice;
    },
  };

  /** In picker order; keys 1, 2 and 3 choose them. */
  const list = [synth, chip, piano];
  const byId = /** @type {Record<InstrumentId, Instrument>} */ ({ synth, chip, piano });

  return { list, byId, pulse, sampleFor };
})();
