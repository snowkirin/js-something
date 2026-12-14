/**
 * Standard MIDI File reader: format 0 or 1 with a ticks-per-quarter division, into PerformanceData.
 * The tempo map turns ticks into seconds. Drums (channel 10) are dropped. Each note's part comes
 * from its pitch: below MIDI 48 it is bass, the highest note sounding at its onset is lead, and
 * the rest is harmony. Throws MidiError, whose message is Korean UI text.
 */
const GooseMidi = (() => {
  const MESSAGES = /** @type {Record<MidiErrorReason, string>} */ ({
    'not-midi': 'MIDI 파일(.mid)이 아닙니다.',
    truncated: '파일이 중간에 잘려 있습니다.',
    smpte: 'SMPTE 시간 단위를 쓰는 MIDI 파일은 지원하지 않습니다.',
    format: '형식 2 MIDI 파일은 지원하지 않습니다. 형식 0이나 1로 저장해 주세요.',
    empty: '연주할 음표가 없습니다.',
  });
  const DEFAULT_TEMPO = 500000; // microseconds per quarter note, 120 BPM
  const DRUM_CHANNEL = 9; // channel 10, counted from 0
  const BASS_BELOW = 48;

  class MidiError extends Error {
    /** @param {MidiErrorReason} reason */
    constructor(reason) {
      super(MESSAGES[reason]);
      this.name = 'MidiError';
      this.reason = reason;
    }
  }

  /** Bounds-checked big-endian reads over bytes[start, end). @param {Uint8Array} bytes @param {number} start @param {number} end */
  function reader(bytes, start, end) {
    let p = start;
    /** @param {number} n */
    const take = (n) => {
      if (p + n > end) throw new MidiError('truncated');
      p += n;
      return p - n;
    };
    return {
      pos: () => p,
      left: () => end - p,
      peek: () => {
        if (p >= end) throw new MidiError('truncated');
        return bytes[p];
      },
      u8: () => bytes[take(1)],
      u16: () => {
        const i = take(2);
        return (bytes[i] << 8) | bytes[i + 1];
      },
      u32: () => {
        const i = take(4);
        return bytes[i] * 2 ** 24 + ((bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]);
      },
      tag: () => {
        const i = take(4);
        return String.fromCharCode(...bytes.subarray(i, i + 4));
      },
      /** variable-length quantity, at most 4 bytes */
      vlq: () => {
        let value = 0;
        for (let k = 0; k < 4; k++) {
          const b = bytes[take(1)];
          value = value * 128 + (b & 0x7f);
          if (b < 0x80) return value;
        }
        throw new MidiError('not-midi');
      },
      /** @param {number} n */
      bytes: (n) => {
        const i = take(n);
        return bytes.subarray(i, i + n);
      },
      /** @param {number} n */
      skip: (n) => void take(n),
    };
  }

  /** Marker text: UTF-8, else EUC-KR, which older Korean files use. @param {Uint8Array} data */
  function text(data) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(data).trim();
    } catch {
      return new TextDecoder('euc-kr').decode(data).trim();
    }
  }

  /**
   * @typedef {{ on: number, off: number, midi: number, vel: number }} RawNote ticks and raw velocity
   * @typedef {{ tick: number, us: number }} TempoChange
   */

  /**
   * @param {ReturnType<typeof reader>} r one MTrk chunk
   * @param {{ notes: RawNote[], tempos: TempoChange[], markers: { tick: number, label: string }[] }} out
   */
  function readTrack(r, out) {
    let tick = 0;
    let status = 0;
    /** Note-ons waiting for their note-off, oldest first, by channel and key. @type {Map<number, { tick: number, vel: number }[]>} */
    const open = new Map();
    while (r.left() > 0) {
      tick += r.vlq();
      const first = r.peek();
      if (first === 0xff) {
        r.skip(1);
        const type = r.u8();
        const data = r.bytes(r.vlq());
        if (type === 0x2f) break;
        if (type === 0x51 && data.length === 3) out.tempos.push({ tick, us: (data[0] << 16) | (data[1] << 8) | data[2] });
        if (type === 0x06) {
          const label = text(data);
          if (label) out.markers.push({ tick, label });
        }
        continue;
      }
      if (first === 0xf0 || first === 0xf7) {
        r.skip(1);
        r.skip(r.vlq());
        continue;
      }
      if (first >= 0x80) {
        if (first > 0xef) throw new MidiError('not-midi');
        status = r.u8();
      } else if (!status) {
        throw new MidiError('not-midi'); // running status with no status before it
      }
      const kind = status & 0xf0;
      const channel = status & 0x0f;
      const key = r.u8();
      const value = kind === 0xc0 || kind === 0xd0 ? 0 : r.u8();
      if (channel === DRUM_CHANNEL || (kind !== 0x80 && kind !== 0x90)) continue;
      const id = channel * 128 + key;
      if (kind === 0x90 && value > 0) {
        const queue = open.get(id);
        if (queue) queue.push({ tick, vel: value });
        else open.set(id, [{ tick, vel: value }]);
        continue;
      }
      // A note-off, or a note-on with velocity 0, ends the oldest open note of that key.
      const on = open.get(id)?.shift();
      if (on) out.notes.push({ on: on.tick, off: tick, midi: key, vel: on.vel });
    }
    for (const [id, queue] of open) {
      for (const on of queue) out.notes.push({ on: on.tick, off: tick, midi: id % 128, vel: on.vel });
    }
  }

  /** Tick to seconds through the tempo map. @param {TempoChange[]} changes @param {number} division */
  function clock(changes, division) {
    const map = [{ tick: 0, sec: 0, us: DEFAULT_TEMPO }];
    for (const { tick, us } of [...changes].sort((a, b) => a.tick - b.tick)) {
      const last = map[map.length - 1];
      if (tick === last.tick) last.us = us;
      else map.push({ tick, sec: last.sec + ((tick - last.tick) * last.us) / 1e6 / division, us });
    }
    return (/** @type {number} */ tick) => {
      let lo = 0;
      let hi = map.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (map[mid].tick <= tick) lo = mid;
        else hi = mid - 1;
      }
      const seg = map[lo];
      return seg.sec + ((tick - seg.tick) * seg.us) / 1e6 / division;
    };
  }

  /** @param {ArrayBuffer} buffer @param {string} name the file name, which becomes the title @returns {PerformanceData} */
  function parse(buffer, name) {
    const bytes = new Uint8Array(buffer);
    const file = reader(bytes, 0, bytes.length);
    if (bytes.length < 14 || file.tag() !== 'MThd') throw new MidiError('not-midi');
    const headerLength = file.u32();
    if (headerLength < 6) throw new MidiError('not-midi');
    const format = file.u16();
    file.skip(2); // track count: chunks are read until the file ends instead
    const division = file.u16();
    file.skip(headerLength - 6);
    if (division & 0x8000) throw new MidiError('smpte');
    if (format > 1) throw new MidiError('format');
    if (division === 0) throw new MidiError('not-midi');

    /** @type {Parameters<typeof readTrack>[1]} */
    const out = { notes: [], tempos: [], markers: [] };
    let tracks = 0;
    while (file.left() >= 8) {
      const tag = file.tag();
      const length = file.u32();
      const start = file.pos();
      file.skip(length);
      if (tag !== 'MTrk') continue; // unknown chunks are skipped, as the spec asks
      readTrack(reader(bytes, start, start + length), out);
      tracks++;
    }
    if (!out.notes.length) throw new MidiError('empty');

    const seconds = clock(out.tempos, division);
    const raw = out.notes.sort((a, b) => a.on - b.on || a.midi - b.midi);
    /** @type {NoteEvent[]} */
    const notes = [];
    /** @type {{ midi: number, end: number }[]} */
    let sounding = [];
    for (let i = 0; i < raw.length; ) {
      const tick = raw[i].on;
      let j = i;
      while (j < raw.length && raw[j].on === tick) j++;
      const onset = raw.slice(i, j);
      sounding = sounding.filter((n) => n.end > tick).concat(onset.map((n) => ({ midi: n.midi, end: n.off })));
      const top = Math.max(...sounding.map((n) => n.midi));
      const t = seconds(tick);
      for (const n of onset) {
        /** @type {Part} */
        const part = n.midi < BASS_BELOW ? 'bass' : n.midi === top ? 'lead' : 'harmony';
        notes.push({ t, d: seconds(n.off) - t, midi: n.midi, vel: n.vel / 127, part });
      }
      i = j;
    }

    return {
      title: name,
      subtitle: `불러온 MIDI · 트랙 ${tracks}개 · 음표 ${notes.length}개`,
      duration: notes.reduce((end, n) => Math.max(end, n.t + n.d), 0),
      notes,
      chords: [],
      sections: out.markers.sort((a, b) => a.tick - b.tick).map((m) => ({ t: seconds(m.tick), label: m.label })),
      fadeOutFrom: null,
    };
  }

  return { parse, MidiError };
})();
