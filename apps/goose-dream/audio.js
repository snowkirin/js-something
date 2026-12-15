/**
 * Web Audio player for PerformanceData through one of GooseInstruments: a generated reverb with a
 * send level per instrument, a compressor, master volume and the fade-out. A lookahead scheduler
 * strikes notes a little ahead of the audio clock, and position() reports song time for the visual.
 * Pause, seek and a change of instrument release the sounding voices and start again from the
 * song position, so they all take the same path.
 */
const GooseAudio = (() => {
  const TICK_MS = 25;
  const LOOKAHEAD = 0.15; // seconds of notes scheduled ahead of the audio clock
  const HIDDEN_LOOKAHEAD = 1.5; // background tabs run timers about once a second
  const START_DELAY = 0.05; // play and seek start the song clock this far ahead, so no note starts late
  const LATE = 0.05; // a note later than this (the timer stalled) is dropped, not played off the beat
  const TAIL = 1; // seconds a voice may still sound after its note ends; covers every release
  const MAX_VOICES = 64;
  const CHASE_MIN = 0.3; // after a seek, notes that still sound at least this long are struck again
  const CHASE_GAIN = 0.6;
  /** Instruments load their files here, so loading needs no user gesture. */
  const DECODE_RATE = 44100;

  /** Index of the first note that starts after t. @param {NoteEvent[]} notes @param {number} t */
  function firstAfter(notes, t) {
    let lo = 0;
    let hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].t > t) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  /** Stereo noise with an exponential decay, darkened by a one-pole low-pass. @param {AudioContext} ctx */
  function impulse(ctx, seconds = 2.6) {
    const length = Math.round(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < length; i++) {
        low += 0.35 * (Math.random() * 2 - 1 - low);
        data[i] = low * Math.exp((-6.9 * i) / length); // -60 dB at the end
      }
    }
    return buffer;
  }

  /** @param {number} level master volume 0..1 @returns {AudioGraph} */
  function build(level) {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const input = new GainNode(ctx, { gain: 0.6 });
    const send = new GainNode(ctx, { gain: 0 });
    const reverb = new ConvolverNode(ctx, { buffer: impulse(ctx) });
    const comp = new DynamicsCompressorNode(ctx, { threshold: -16, knee: 10, ratio: 3, attack: 0.008, release: 0.3 });
    const fade = new GainNode(ctx);
    const volume = new GainNode(ctx, { gain: level * level });
    input.connect(comp);
    input.connect(send).connect(reverb).connect(comp);
    comp.connect(fade).connect(volume).connect(ctx.destination);
    return { ctx, input, send, fade, volume };
  }

  /**
   * @param {PerformanceData} first
   * @param {() => void} onChange called after every change of transport or sound
   */
  function create(first, onChange) {
    let perf = first;
    let longest = 0;
    /** @type {Transport} */
    let state = { kind: 'paused', at: 0 };
    /** @type {Sound} */
    let sound = { kind: 'ready', id: 'synth' };
    /** @type {AudioGraph | null} */
    let graph = null;
    /** @type {OfflineAudioContext | null} */
    let decoder = null;
    let rate = 1;
    let volume = 0.8;
    /** Voices struck and maybe still sounding, oldest first. @type {{ voice: Voice, at: number, end: number }[]} */
    let voices = [];
    let timer = 0;

    /** @param {PerformanceData} p */
    function setPerformance(p) {
      perf = p;
      longest = p.notes.reduce((max, n) => Math.max(max, n.d), 0);
    }
    setPerformance(first);

    /** @param {Transport} next */
    function setState(next) {
      state = next;
      onChange();
    }

    /** The instrument heard now: the chosen one, or while it loads the one before it. */
    const sounding = () => GooseInstruments.byId[sound.kind === 'ready' ? sound.id : sound.from];

    /** @param {Extract<Transport, { kind: 'playing' }>} s @param {number} now */
    const songTime = (s, now) => Math.min(perf.duration, s.songAt + Math.max(0, now - s.ctxAt) * rate);

    function position() {
      switch (state.kind) {
        case 'paused':
        case 'waiting':
          return state.at;
        case 'ended':
          return perf.duration;
        case 'playing':
          return songTime(state, state.graph.ctx.currentTime);
      }
    }

    /** @param {AudioGraph} g */
    function releaseAll(g) {
      for (const v of voices) v.voice.release(g.ctx.currentTime);
      voices = [];
    }

    /** @param {AudioGraph} g @param {NoteEvent} n @param {number} at audio-clock start @param {number} dur seconds of audio time */
    function strike(g, n, at, dur) {
      if (voices.length >= MAX_VOICES) voices.shift()?.voice.release(g.ctx.currentTime);
      voices.push({ voice: sounding().strike(g.ctx, g.input, n, at, dur), at, end: at + dur + TAIL });
    }

    /** Fade gain for the song position, then its ramp to 0 at the end. @param {Extract<Transport, { kind: 'playing' }>} s */
    function scheduleFade(s) {
      const param = s.graph.fade.gain;
      const now = s.graph.ctx.currentTime;
      const from = perf.fadeOutFrom;
      param.cancelScheduledValues(now);
      if (from === null) {
        param.setValueAtTime(1, now);
        return;
      }
      const pos = songTime(s, now);
      const ctxTime = (/** @type {number} */ t) => s.ctxAt + (t - s.songAt) / rate;
      param.setValueAtTime(pos <= from ? 1 : (perf.duration - pos) / (perf.duration - from), now);
      if (pos < from) param.setValueAtTime(1, ctxTime(from));
      param.linearRampToValueAtTime(0, ctxTime(perf.duration));
    }

    function tick() {
      if (state.kind !== 'playing') return;
      const s = state;
      const now = s.graph.ctx.currentTime;
      voices = voices.filter((v) => v.end > now);
      if (songTime(s, now) >= perf.duration) {
        stopClock();
        setState({ kind: 'ended' });
        return;
      }
      const horizon = now + (document.hidden ? HIDDEN_LOOKAHEAD : LOOKAHEAD);
      const { notes } = perf;
      while (s.next < notes.length) {
        const n = notes[s.next];
        const at = s.ctxAt + (n.t - s.songAt) / rate;
        if (at > horizon) break;
        s.next++;
        if (at >= now - LATE) strike(s.graph, n, Math.max(at, now), n.d / rate);
      }
    }

    function stopClock() {
      clearInterval(timer);
      timer = 0;
    }

    /** Starts the song clock at song time from, with the sounding instrument. @param {AudioGraph} g @param {number} from */
    function begin(g, from) {
      releaseAll(g);
      const now = g.ctx.currentTime;
      g.send.gain.setTargetAtTime(sounding().reverb, now, 0.05);
      /** @type {Extract<Transport, { kind: 'playing' }>} */
      const s = { kind: 'playing', graph: g, ctxAt: now + START_DELAY, songAt: from, next: firstAfter(perf.notes, from - 1e-6) };
      // Strike again the notes that started before from and still sound, so a seek lands mid-chord.
      const { notes } = perf;
      for (let i = s.next - 1; i >= 0 && notes[i].t > from - longest; i--) {
        const left = notes[i].t + notes[i].d - from;
        if (left >= CHASE_MIN) strike(g, { ...notes[i], vel: notes[i].vel * CHASE_GAIN }, s.ctxAt, left / rate);
      }
      scheduleFade(s);
      setState(s);
      stopClock();
      timer = setInterval(tick, TICK_MS);
      tick();
    }

    /** Starts from at now, or once the chosen instrument is ready. Needs graph. @param {number} at */
    function start(at) {
      if (!graph) throw new Error('start() before the audio graph exists');
      if (sound.kind === 'loading') setState({ kind: 'waiting', at });
      else begin(graph, at);
    }

    function play() {
      if (state.kind === 'playing' || state.kind === 'waiting') return;
      graph ??= build(volume);
      void graph.ctx.resume();
      start(state.kind === 'paused' ? state.at : 0);
    }

    function pause() {
      if (state.kind === 'playing') releaseAll(state.graph);
      if (state.kind === 'playing' || state.kind === 'waiting') {
        stopClock();
        setState({ kind: 'paused', at: position() });
      }
    }

    /** @param {number} t song seconds */
    function seek(t) {
      const to = Math.min(Math.max(t, 0), perf.duration);
      if (state.kind === 'playing') begin(state.graph, to);
      else setState({ kind: state.kind === 'waiting' ? 'waiting' : 'paused', at: to });
    }

    /** Sounding notes keep ringing; notes scheduled ahead are dropped and rescheduled. @param {number} r */
    function setRate(r) {
      if (state.kind !== 'playing') {
        rate = r;
        return;
      }
      const s = state;
      const now = s.graph.ctx.currentTime;
      const pos = songTime(s, now);
      for (const v of voices) if (v.at > now) v.voice.release(now);
      voices = voices.filter((v) => v.at <= now);
      rate = r;
      // Before the clock starts (just after play or seek), the note at pos is still ahead of it.
      const waiting = s.ctxAt > now;
      s.ctxAt = Math.max(now, s.ctxAt);
      s.songAt = pos;
      s.next = firstAfter(perf.notes, waiting ? pos - 1e-6 : pos);
      scheduleFade(s);
    }

    /** @param {number} v 0..1, heard on a square curve */
    function setVolume(v) {
      volume = v;
      if (graph) graph.volume.gain.setTargetAtTime(v * v, graph.ctx.currentTime, 0.03);
    }

    /** Puts p in the player from its start, playing on if the player was playing. @param {PerformanceData} p */
    function load(p) {
      const running = state.kind === 'playing' || state.kind === 'waiting';
      if (state.kind === 'playing') releaseAll(state.graph);
      stopClock();
      setPerformance(p);
      if (running) start(0);
      else setState({ kind: 'paused', at: 0 });
    }

    /** @param {InstrumentId} id now ready to sound */
    function ready(id) {
      const before = sounding();
      sound = { kind: 'ready', id };
      if (state.kind === 'waiting') start(state.at);
      else if (state.kind === 'playing' && sounding() !== before) begin(state.graph, position());
      else onChange();
    }

    /**
     * Chooses the instrument. A loading one sounds once its files arrive; until then the previous
     * one plays on, or play waits for it. Rejects when the files cannot be fetched, after falling
     * back to the previous instrument; choosing it again retries. A choice that another choice
     * replaced before it was ready resolves without effect.
     * @param {InstrumentId} id
     */
    async function select(id) {
      if (sound.id === id) return;
      sound = { kind: 'loading', id, from: sounding().id, progress: 0 };
      onChange();
      decoder ??= new OfflineAudioContext(2, 1, DECODE_RATE);
      try {
        await GooseInstruments.byId[id].load(decoder, (done, total) => {
          if (sound.kind !== 'loading' || sound.id !== id) return;
          sound = { ...sound, progress: done / total };
          onChange();
        });
      } catch (err) {
        if (sound.kind !== 'loading' || sound.id !== id) return;
        ready(sound.from);
        throw err;
      }
      if (sound.kind === 'loading' && sound.id === id) ready(id);
    }

    return {
      load,
      play,
      pause,
      seek,
      setRate,
      setVolume,
      select,
      position,
      transport: () => state.kind,
      sound: () => sound,
    };
  }

  return { create };
})();
