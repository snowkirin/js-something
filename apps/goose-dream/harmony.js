/**
 * Original piano accompaniment written from the chord chart (GooseChart.song): a held bass, a
 * rolling eighth-note broken chord, and a voice-led top line that the goose follows. Nothing here
 * comes from the sheet's melody or left-hand part. Pure: song in, PerformanceData out.
 */
const GooseHarmony = (() => {
  /** Velocity scale per section. */
  const ENERGY = /** @type {Record<SectionLabel, number>} */ ({
    '1절': 0.5,
    '2절': 0.6,
    프리코러스: 0.7,
    후렴: 0.9,
    '후렴 반복': 0.9,
    간주: 0.7,
    코다: 0.9,
  });
  /** Sections at or above this energy add a soft sustained pad under the broken chord. */
  const PAD_ENERGY = 0.85;
  const BASS_LOW = 36; // C2; the bass note sits in 36..47
  const VOICING_LOW = 48; // C3; voicings start in 48..59 and stay under 72
  const LEAD_RANGE = [64, 79];
  /** Which of the four voicing notes each eighth plays: up, then back down. */
  const ROLL = [0, 1, 2, 3, 2, 1];
  /** A voicing to lead into the first chord from. */
  const START_VOICING = [52, 55, 60, 64];
  const START_LEAD = 72;

  /**
   * Four notes in close position for each inversion: a triad doubles its lowest note an octave up.
   * @param {Chord} chord
   */
  function voicings(chord) {
    return chord.tones.map((_, k) => {
      const order = [...chord.tones.slice(k), ...chord.tones.slice(0, k)];
      /** @type {number[]} */
      const notes = [];
      for (const pc of order) {
        let m = notes.length ? notes[notes.length - 1] + 1 : VOICING_LOW;
        while (m % 12 !== pc) m++;
        notes.push(m);
      }
      if (notes.length === 3) notes.push(notes[0] + 12);
      return notes;
    });
  }

  /** The inversion that moves least from the previous voicing. @param {Chord} chord @param {number[]} prev */
  function voiceLead(chord, prev) {
    const cost = (/** @type {number[]} */ v) => v.reduce((sum, m, i) => sum + Math.abs(m - prev[i]), 0);
    return voicings(chord).reduce((best, v) => (cost(v) < cost(best) ? v : best));
  }

  /** The chord tone in the lead range nearest to prev; a tie goes up. @param {Chord} chord @param {number} prev */
  function leadNote(chord, prev) {
    let best = -1;
    for (let m = LEAD_RANGE[0]; m <= LEAD_RANGE[1]; m++) {
      if (chord.tones.includes(m % 12) && (best < 0 || Math.abs(m - prev) <= Math.abs(best - prev))) best = m;
    }
    return best;
  }

  /** @param {Song} song @returns {PerformanceData} */
  function arrange(song) {
    const spb = 60 / song.bpm;
    /** @type {NoteEvent[]} */
    const notes = [];
    let voicing = START_VOICING;
    let lead = START_LEAD;
    for (const { beat, beats, chord, section } of song.spans) {
      const energy = ENERGY[section];
      const t = beat * spb;
      const end = (beat + beats) * spb;

      const bass = BASS_LOW + chord.bass;
      notes.push({ t, d: end - t, midi: bass, vel: 0.75 * energy, part: 'bass' });
      if (beats === 4) {
        const fifth = bass + 7 > BASS_LOW + 11 ? bass - 5 : bass + 7;
        const extra = chord.tones.includes((chord.bass + 7) % 12) ? fifth : bass + 12;
        const at = t + 2.5 * spb;
        notes.push({ t: at, d: end - at, midi: extra, vel: 0.42 * energy, part: 'bass' });
      }

      voicing = voiceLead(chord, voicing);
      for (let i = 0; i < beats * 2; i++) {
        const at = t + (i * spb) / 2;
        const vel = (i % 2 ? 0.34 : 0.42) * energy;
        notes.push({ t: at, d: Math.min(1.5 * spb, end - at), midi: voicing[ROLL[i % ROLL.length]], vel, part: 'harmony' });
      }
      if (energy >= PAD_ENERGY) {
        for (const midi of voicing) notes.push({ t, d: end - t, midi, vel: 0.16 * energy, part: 'harmony' });
      }

      lead = leadNote(chord, lead);
      notes.push({ t, d: end - t, midi: lead, vel: 0.62 * energy, part: 'lead' });
    }
    notes.sort((a, b) => a.t - b.t || a.midi - b.midi);

    /** @type {Marker[]} */
    const chords = [];
    for (const { beat, chord } of song.spans) {
      if (chords[chords.length - 1]?.label !== chord.symbol) chords.push({ t: beat * spb, label: chord.symbol });
    }

    return {
      title: '거위의 꿈',
      subtitle: '원곡 카니발 · 악보의 코드 진행으로 만든 피아노 반주',
      duration: song.beats * spb,
      notes,
      chords,
      sections: song.sections.map(({ beat, label }) => ({ t: beat * spb, label })),
      // The sheet ends F.O.: fade over the last four measures played.
      fadeOutFrom: song.bars[song.bars.length - 4].beat * spb,
    };
  }

  return { arrange };
})();
