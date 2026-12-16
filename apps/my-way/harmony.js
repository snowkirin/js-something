/**
 * Turns a Score into the notes the player schedules. Where the score has no written
 * accompaniment, an original piano part is made from its chord symbols: a held bass, a rolling
 * eighth-note broken chord, and a voice-led top line that stands in for a melody the score lacks.
 * Pure: Score in, PerformanceData out.
 */
const WayHarmony = (() => {
  const ENERGY = /** @type {Record<string, number | undefined>} */ ({ '1절': 0.5, '2절': 0.6, 브리지: 0.8, 코다: 0.9 });
  const DEFAULT_ENERGY = 0.6;
  const PAD_ENERGY = 0.85;
  const BASS_LOW = 36;
  const VOICING_LOW = 48;
  const VOICES = 4;
  const LEAD_RANGE = [64, 79];
  const ROLL = [0, 1, 2, 3, 2, 1];
  const START_VOICING = [52, 55, 60, 64];
  const START_LEAD = 72;
  const EPS = 1e-9;

  /** @param {TempoMark[]} tempo @returns {(beat: number) => number} */
  function beatClock(tempo) {
    let sec = 0;
    const marks = tempo.map((m, i) => {
      if (i) sec += ((m.beat - tempo[i - 1].beat) * 60) / tempo[i - 1].bpm;
      return { ...m, sec };
    });
    return (beat) => {
      const m = marks.findLast((x) => x.beat <= beat) ?? marks[0];
      return m.sec + ((beat - m.beat) * 60) / m.bpm;
    };
  }

  /**
   * Four tones to voice: a richer chord drops its fifth and then its highest tones, and a thinner
   * one doubles its tones an octave up.
   * @param {Chord} chord
   */
  function voicings(chord) {
    const t = chord.tones;
    const tones = t.length > VOICES ? [t[0], t[1], ...t.slice(3)].slice(0, VOICES) : t;
    return tones.map((_, k) => {
      const order = [...tones.slice(k), ...tones.slice(0, k)];
      /** @type {number[]} */
      const notes = [];
      for (const pc of order) {
        let m = notes.length ? notes[notes.length - 1] + 1 : VOICING_LOW;
        while (m % 12 !== pc) m++;
        notes.push(m);
      }
      while (notes.length < VOICES) notes.push(notes[notes.length - order.length] + 12);
      return notes;
    });
  }

  /** @param {Chord} chord @param {number[]} prev */
  function voiceLead(chord, prev) {
    const cost = (/** @type {number[]} */ v) => v.reduce((sum, m, i) => sum + Math.abs(m - prev[i]), 0);
    return voicings(chord).reduce((best, v) => (cost(v) < cost(best) ? v : best));
  }

  /** @param {Chord} chord @param {number} prev */
  function leadNote(chord, prev) {
    let best = -1;
    for (let m = LEAD_RANGE[0]; m <= LEAD_RANGE[1]; m++) {
      if (chord.tones.includes(m % 12) && (best < 0 || Math.abs(m - prev) <= Math.abs(best - prev))) best = m;
    }
    return best;
  }

  /** Cuts each chord span at the bar lines, so a chord held over several measures restrikes on each. @param {Score} score */
  function perBar(score) {
    return score.chords.flatMap((span) =>
      score.bars.flatMap((bar) => {
        const beat = Math.max(span.beat, bar.beat);
        const end = Math.min(span.beat + span.beats, bar.beat + bar.beats);
        return end - beat > EPS ? [{ beat, beats: end - beat, chord: span.chord }] : [];
      }),
    );
  }

  /** @param {Score} score @returns {PerformanceData} */
  function perform(score) {
    const sec = beatClock(score.tempo);
    const written = new Set(score.notes.map((n) => n.part));
    const accompany = !written.has('bass') && !written.has('harmony');
    const topLine = !written.has('lead');
    /** @param {number} beat */
    const energyAt = (beat) => ENERGY[score.sections.findLast((s) => s.beat <= beat + EPS)?.label ?? ''] ?? DEFAULT_ENERGY;

    /** @type {NoteEvent[]} */
    const notes = score.notes.map((n) => ({ t: sec(n.beat), d: sec(n.beat + n.beats) - sec(n.beat), midi: n.midi, vel: n.vel, part: n.part }));
    let voicing = START_VOICING;
    let lead = START_LEAD;
    for (const { beat, beats, chord } of accompany || topLine ? perBar(score) : []) {
      const energy = energyAt(beat);
      const t = sec(beat);
      const end = sec(beat + beats);

      if (accompany) {
        const bass = BASS_LOW + chord.bass;
        notes.push({ t, d: end - t, midi: bass, vel: 0.75 * energy, part: 'bass' });
        if (Math.abs(beats - 4) < EPS) {
          const fifth = bass + 7 > BASS_LOW + 11 ? bass - 5 : bass + 7;
          const extra = chord.tones.includes((chord.bass + 7) % 12) ? fifth : bass + 12;
          const at = sec(beat + 2.5);
          notes.push({ t: at, d: end - at, midi: extra, vel: 0.42 * energy, part: 'bass' });
        }

        voicing = voiceLead(chord, voicing);
        for (let i = 0; i < beats * 2; i++) {
          const at = sec(beat + i / 2);
          const vel = (i % 2 ? 0.34 : 0.42) * energy;
          notes.push({ t: at, d: Math.min(sec(beat + i / 2 + 1.5), end) - at, midi: voicing[ROLL[i % ROLL.length]], vel, part: 'harmony' });
        }
        if (energy >= PAD_ENERGY) {
          for (const midi of voicing) notes.push({ t, d: end - t, midi, vel: 0.16 * energy, part: 'harmony' });
        }
      }

      if (topLine) {
        lead = leadNote(chord, lead);
        notes.push({ t, d: end - t, midi: lead, vel: 0.62 * energy, part: 'lead' });
      }
    }
    notes.sort((a, b) => a.t - b.t || a.midi - b.midi);

    /** @type {Marker[]} */
    const chords = [];
    let heldUntil = 0;
    for (const { beat, beats, chord } of score.chords) {
      if (beat > heldUntil + EPS && chords.length) chords.push({ t: sec(heldUntil), label: 'N.C.' });
      if (chords[chords.length - 1]?.label !== chord.symbol) chords.push({ t: sec(beat), label: chord.symbol });
      heldUntil = beat + beats;
    }
    if (chords.length && heldUntil < score.beats - EPS) chords.push({ t: sec(heldUntil), label: 'N.C.' });

    return {
      title: score.title,
      subtitle: accompany && score.notes.length && score.chords.length ? `${score.subtitle} · 코드 기호로 만든 반주` : score.subtitle,
      duration: sec(score.beats),
      notes,
      chords,
      sections: score.sections.map(({ beat, label }) => ({ t: sec(beat), label })),
      fadeOutFrom: null,
    };
  }

  return { perform };
})();
